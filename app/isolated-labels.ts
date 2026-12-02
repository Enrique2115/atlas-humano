export const MAX_ISOLATED_LABELS = 32;
export const MOBILE_MAX_ISOLATED_LABELS = 14;

export interface IsolatedLabelInput {
  id: string;
  index: number;
  name: string;
  nameEn: string;
  anchorX: number;
  anchorY: number;
  depth: number;
  priority: number;
}

export interface IsolatedLabelViewport {
  width: number;
  height: number;
  safeLeft: number;
  safeRight: number;
  safeTop: number;
  safeBottom: number;
  labelWidth?: number;
  labelHeight?: number;
  gap?: number;
  maxLabels?: number;
}

export interface PlacedIsolatedLabel extends IsolatedLabelInput {
  side: 'left' | 'right';
  x: number;
  y: number;
  width: number;
  height: number;
  connectorX: number;
  connectorY: number;
}

export interface IsolatedLabelLayoutResult {
  labels: PlacedIsolatedLabel[];
  totalCount: number;
  hiddenCount: number;
}

function clamp(value: number, min: number, max: number): number {
  if (max <= min) return min;
  return Math.max(min, Math.min(max, value));
}

function resolveColumnPositions(
  items: IsolatedLabelInput[],
  minY: number,
  maxY: number,
  labelHeight: number,
  step: number,
): number[] {
  if (items.length === 0) return [];
  if (items.length === 1) {
    return [clamp(items[0].anchorY - labelHeight / 2, minY, maxY)];
  }

  const positions = items.map((item) => clamp(item.anchorY - labelHeight / 2, minY, maxY));

  // Forward pass: push overlapping labels downward.
  for (let i = 1; i < positions.length; i++) {
    if (positions[i] < positions[i - 1] + step) {
      positions[i] = positions[i - 1] + step;
    }
  }

  // Clamp bottom and backward pass: pull upward if bottom overflowed.
  if (positions[positions.length - 1] > maxY) {
    positions[positions.length - 1] = maxY;
    for (let i = positions.length - 2; i >= 0; i--) {
      if (positions[i] > positions[i + 1] - step) {
        positions[i] = positions[i + 1] - step;
      }
    }
  }

  // Final safety clamp + forward nudge if top went below minY.
  if (positions[0] < minY) {
    positions[0] = minY;
    for (let i = 1; i < positions.length; i++) {
      if (positions[i] < positions[i - 1] + step) {
        positions[i] = positions[i - 1] + step;
      }
    }
  }

  return positions;
}

/**
 * Projects isolated composite part anchors into non-overlapping left/right
 * callout columns inside the viewport safe bounds.
 */
export function layoutIsolatedLabels(
  items: IsolatedLabelInput[],
  viewport: IsolatedLabelViewport,
): IsolatedLabelLayoutResult {
  const totalCount = items.length;
  const labelWidth = viewport.labelWidth ?? (viewport.width < 768 ? 148 : 204);
  const labelHeight = viewport.labelHeight ?? 28;
  const gap = viewport.gap ?? 6;
  const step = labelHeight + gap;

  const safeLeft = clamp(viewport.safeLeft, 8, Math.max(8, viewport.width - labelWidth - 8));
  const safeRight = clamp(
    viewport.safeRight,
    safeLeft + labelWidth,
    Math.max(safeLeft + labelWidth, viewport.width - 8),
  );
  const safeTop = clamp(viewport.safeTop, 8, Math.max(8, viewport.height - labelHeight - 8));
  const safeBottom = clamp(
    viewport.safeBottom,
    safeTop + labelHeight,
    Math.max(safeTop + labelHeight, viewport.height - 8),
  );

  const visibleCandidates = items.filter(
    (item) =>
      Number.isFinite(item.anchorX) &&
      Number.isFinite(item.anchorY) &&
      item.depth >= -1 &&
      item.depth <= 1 &&
      item.anchorX >= -120 &&
      item.anchorX <= viewport.width + 120 &&
      item.anchorY >= -120 &&
      item.anchorY <= viewport.height + 120,
  );

  const availableHeight = Math.max(labelHeight, safeBottom - safeTop);
  const slotsPerColumn = Math.max(1, Math.floor((availableHeight + gap) / step));
  const requestedCap =
    viewport.maxLabels ?? (viewport.width < 768 ? MOBILE_MAX_ISOLATED_LABELS : MAX_ISOLATED_LABELS);
  const effectiveCap = Math.min(requestedCap, slotsPerColumn * 2);

  const prioritized = [...visibleCandidates]
    .sort((a, b) => b.priority - a.priority || a.index - b.index)
    .slice(0, effectiveCap);

  if (prioritized.length === 0) {
    return { labels: [], totalCount, hiddenCount: totalCount };
  }

  const sortedX = [...prioritized].map((item) => item.anchorX).sort((a, b) => a - b);
  const mid = Math.floor(sortedX.length / 2);
  const medianX =
    sortedX.length % 2 === 0 ? (sortedX[mid - 1] + sortedX[mid]) / 2 : sortedX[mid];

  const minAnchorX = sortedX[0];
  const maxAnchorX = sortedX[sortedX.length - 1];

  const leftItems: IsolatedLabelInput[] = [];
  const rightItems: IsolatedLabelInput[] = [];

  // Assign left/right by horizontal position relative to median, balancing column capacity.
  const orderedByX = [...prioritized].sort(
    (a, b) => a.anchorX - b.anchorX || a.anchorY - b.anchorY || a.index - b.index,
  );

  for (const item of orderedByX) {
    const prefersLeft = item.anchorX <= medianX;
    if (prefersLeft && leftItems.length < slotsPerColumn) {
      leftItems.push(item);
    } else if (!prefersLeft && rightItems.length < slotsPerColumn) {
      rightItems.push(item);
    } else if (leftItems.length < slotsPerColumn) {
      leftItems.push(item);
    } else if (rightItems.length < slotsPerColumn) {
      rightItems.push(item);
    }
  }

  leftItems.sort((a, b) => a.anchorY - b.anchorY || a.index - b.index);
  rightItems.sort((a, b) => a.anchorY - b.anchorY || a.index - b.index);

  const minLabelY = safeTop;
  const maxLabelY = Math.max(safeTop, safeBottom - labelHeight);
  const leftYs = resolveColumnPositions(leftItems, minLabelY, maxLabelY, labelHeight, step);
  const rightYs = resolveColumnPositions(rightItems, minLabelY, maxLabelY, labelHeight, step);

  const usableWidth = safeRight - safeLeft;
  const canFitTwoColumns = usableWidth >= labelWidth * 2 + 28;

  const idealLeftX = minAnchorX - labelWidth - 36;
  const idealRightX = maxAnchorX + 36;

  const leftColumnX = clamp(
    idealLeftX,
    safeLeft,
    canFitTwoColumns
      ? Math.max(safeLeft, safeLeft + Math.floor((usableWidth - labelWidth * 2) / 3))
      : Math.max(safeLeft, safeRight - labelWidth),
  );

  const rightMinX = canFitTwoColumns
    ? Math.min(safeRight - labelWidth, leftColumnX + labelWidth + 16)
    : safeLeft;

  const rightColumnX = clamp(idealRightX, rightMinX, Math.max(rightMinX, safeRight - labelWidth));

  const labels: PlacedIsolatedLabel[] = [];

  leftItems.forEach((item, idx) => {
    const clampedY = clamp(leftYs[idx], minLabelY, maxLabelY);
    labels.push({
      ...item,
      side: 'left',
      x: leftColumnX,
      y: clampedY,
      width: labelWidth,
      height: labelHeight,
      connectorX: leftColumnX + labelWidth,
      connectorY: clampedY + labelHeight / 2,
    });
  });

  rightItems.forEach((item, idx) => {
    const clampedY = clamp(rightYs[idx], minLabelY, maxLabelY);
    labels.push({
      ...item,
      side: 'right',
      x: rightColumnX,
      y: clampedY,
      width: labelWidth,
      height: labelHeight,
      connectorX: rightColumnX,
      connectorY: clampedY + labelHeight / 2,
    });
  });

  return {
    labels,
    totalCount,
    hiddenCount: Math.max(0, totalCount - labels.length),
  };
}
