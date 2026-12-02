'use client';
import {useEffect,useRef} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createExplosionLayout} from './explosion-layout';
import {layoutIsolatedLabels,type IsolatedLabelInput} from './isolated-labels';
import {decodeModelResponse} from './model-download';
import {PointerTap} from './pointer-tap';
import {SYSTEMS,type Atlas,type SceneState} from './anatomy';
interface Props {atlas:Atlas;state:SceneState;onSelect:(id:string)=>void;onProgress:(n:number)=>void;onError:(s:string)=>void}
export default function AnatomyScene({atlas,state,onSelect,onProgress,onError}:Props){
 const host=useRef<HTMLDivElement>(null),latest=useRef(state),select=useRef(onSelect),progress=useRef(onProgress),fail=useRef(onError);
 // El bucle de animación vive fuera de React: lee los callbacks por ref para no
 // reconstruir la escena en cada render del panel.
 useEffect(()=>{latest.current=state;select.current=onSelect;progress.current=onProgress;fail.current=onError;});
 useEffect(()=>{
  const el=host.current!;let disposed=false,frame=0,dirty=true,ready=false,lastView='',lastReset=-1,lastIsolate='',layoutKey='',amount=0;
  let lastState:SceneState|null=null;
  const abort=new AbortController();
  let renderer:T.WebGLRenderer;
  try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch{fail.current('Este navegador no pudo iniciar el visor 3D. Probá con un navegador que tenga WebGL habilitado.');return;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<768?1.5:2));renderer.setClearColor('#f2f3f3');renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label','Anatomía humana interactiva. Arrastrá para orbitar, pellizcá o usá la rueda para hacer zoom, y tocá una estructura para inspeccionarla.');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.005,100),controls=new OrbitControls(camera,renderer.domElement);
  camera.position.set(1.4,1.05,3.6);controls.target.set(0,.85,0);controls.enableDamping=true;controls.dampingFactor=.085;controls.minDistance=.07;controls.maxDistance=40;controls.maxPolarAngle=Math.PI*.96;controls.addEventListener('change',()=>{dirty=true;});
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);scene.environment=env.texture;room.dispose();pmrem.dispose();
  scene.add(new T.HemisphereLight(0xffffff,0xa7acb2,1.05));
  const key=new T.DirectionalLight(0xfffaf4,2.3);key.position.set(-2,4,3);scene.add(key);
  const rim=new T.DirectionalLight(0xe9f0ff,1.8);rim.position.set(2,2,-3);scene.add(rim);
  const ground=new T.Mesh(new T.CircleGeometry(30,96),new T.MeshStandardMaterial({color:0xd5d9dc,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.019;scene.add(ground);
  const platform=new T.Mesh(new T.CylinderGeometry(.68,.7,.028,100),new T.MeshStandardMaterial({color:0xeeeeec,metalness:.12,roughness:.67}));platform.position.y=-.016;scene.add(platform);
  const ring=new T.Mesh(new T.RingGeometry(.63,.632,128),new T.MeshBasicMaterial({color:0x8c969f,transparent:true,opacity:.4,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.001;scene.add(ring);
  const innerRing=new T.Mesh(new T.RingGeometry(.55,.551,128),new T.MeshBasicMaterial({color:0xa4aeb8,transparent:true,opacity:.16,side:T.DoubleSide}));innerRing.rotation.x=-Math.PI/2;innerRing.position.y=.001;scene.add(innerRing);
  const width=T.MathUtils.ceilPowerOfTwo(atlas.parts.length),data=new Float32Array(width*4),partTexture=new T.DataTexture(data,width,1,T.RGBAFormat,T.FloatType);partTexture.needsUpdate=true;
  const selectedData=new Uint8Array(width*4),selectionTexture=new T.DataTexture(selectedData,width,1);selectionTexture.needsUpdate=true;
  const materials:T.Material[]=[],geometries:T.BufferGeometry[]=[],pickers:(T.Mesh|undefined)[]=[],centers=atlas.parts.map(p=>new T.Vector3().fromArray(p.bounds[0]).add(new T.Vector3().fromArray(p.bounds[1])).multiplyScalar(.5));
  const offsets:T.Vector3[]=[],bounds=atlas.parts.map(p=>new T.Box3(new T.Vector3().fromArray(p.bounds[0]),new T.Vector3().fromArray(p.bounds[1])));
  let packingWidth=1,packingHeight=1;
  const markerPositions=new Float32Array(atlas.parts.length*3),markerGeometry=new T.BufferGeometry();markerGeometry.setAttribute('position',new T.BufferAttribute(markerPositions,3));
  const markerMaterial=new T.PointsMaterial({color:0x64748b,size:5,sizeAttenuation:false,transparent:true,opacity:.72,depthTest:false});
  markerMaterial.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;');};
  const markers=new T.Points(markerGeometry,markerMaterial);markers.frustumCulled=false;markers.renderOrder=10;markers.visible=false;scene.add(markers);
  const hover=document.createElement('div');hover.className='part-hover';hover.setAttribute('role','tooltip');hover.hidden=true;
  const hoverTitle=document.createElement('span');hoverTitle.className='part-hover-title';
  const hoverSub=document.createElement('span');hoverSub.className='part-hover-en';
  hover.append(hoverTitle,hoverSub);el.appendChild(hover);
  const labelsLayer=document.createElement('div');labelsLayer.className='isolated-labels-layer';labelsLayer.hidden=true;
  const svgNs='http://www.w3.org/2000/svg';
  const labelsSvg=document.createElementNS(svgNs,'svg');labelsSvg.setAttribute('class','isolated-labels-svg');labelsSvg.setAttribute('aria-hidden','true');
  const labelsList=document.createElement('div');labelsList.className='isolated-labels-list';
  const labelsNote=document.createElement('div');labelsNote.className='isolated-labels-note';labelsNote.hidden=true;
  labelsLayer.append(labelsSvg,labelsList,labelsNote);el.appendChild(labelsLayer);
  const partIndexById=new Map(atlas.parts.map((p,i)=>[p.id,i]));
  let isolatedIndices:number[]=[],hoveredIndex=-1,lastLabelsKey='';
  const setHovered=(nextIndex:number)=>{
   if(hoveredIndex===nextIndex)return;
   if(hoveredIndex>=0){selectedData[hoveredIndex*4+1]=0;}
   hoveredIndex=nextIndex;
   if(hoveredIndex>=0){selectedData[hoveredIndex*4+1]=255;}
   selectionTexture.needsUpdate=true;dirty=true;
   labelsLayer.querySelectorAll<HTMLElement>('[data-part-index]').forEach(node=>{
    node.classList.toggle('is-hovered',Number(node.dataset.partIndex)===hoveredIndex);
   });
  };
  const showHoverAt=(index:number,x:number,y:number)=>{
   const part=atlas.parts[index];if(!part)return;
   hoverTitle.textContent=part.name;
   const showEn=part.nameEn&&part.nameEn.toLowerCase()!==part.name.toLowerCase();
   hoverSub.textContent=showEn?part.nameEn:'';hoverSub.hidden=!showEn;
   hover.hidden=false;
   hover.style.left=`${Math.max(8,Math.min(x+14,el.clientWidth-260))}px`;
   hover.style.top=`${Math.max(8,Math.min(y+18,el.clientHeight-72))}px`;
  };
  type Target={index:number;x:number;y:number;left:number;right:number;top:number;bottom:number};let targets:Target[]=[];
  const projected=new T.Vector3();
  const findTarget=(x:number,y:number,radius:number)=>{
   let best=-1,score=Infinity;
   for(const t of targets){const dx=Math.max(t.left-x,0,x-t.right),dy=Math.max(t.top-y,0,y-t.bottom),distance=Math.hypot(dx,dy);if(distance>radius)continue;const candidate=distance+Math.hypot(t.x-x,t.y-y)*.025;if(candidate<score){score=candidate;best=t.index;}}
   return best;
  };
  const materialFor=(system:string)=>{
   const m=new T.MeshStandardMaterial({color:SYSTEMS.find(s=>s.id===system)?.color??'#aebbb8',metalness:.08,roughness:.53,side:T.DoubleSide,transparent:system==='integumentary',opacity:system==='integumentary'?.1:1,depthWrite:system!=='integumentary'});
   m.onBeforeCompile=shader=>{
    shader.uniforms.partState={value:partTexture};shader.uniforms.selectionState={value:selectionTexture};shader.uniforms.stateWidth={value:width};
    shader.vertexShader='attribute float partIndex; uniform sampler2D partState; uniform sampler2D selectionState; uniform float stateWidth; varying float partVisible; varying float partSelected; varying float partHovered;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec2 stateUv = vec2((partIndex + 0.5) / stateWidth, 0.5); vec4 state = texture2D(partState, stateUv); vec4 sel = texture2D(selectionState, stateUv); transformed += state.xyz; partVisible = state.w; partSelected = sel.r; partHovered = sel.g;');
    shader.fragmentShader='varying float partVisible; varying float partSelected; varying float partHovered;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif (partVisible < 0.5) discard;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.85, 0.78), partSelected * 0.75);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.56, 0.52), partHovered * 0.72);');
   };materials.push(m);return m;
  };
  const mats=new Map(SYSTEMS.map(s=>[s.id,materialFor(s.id)]));
  let loaded=0;
  const loadChunk=async(ci:number)=>{
   const chunk=atlas.chunks[ci],compressed=!!chunk.gzip&&typeof DecompressionStream!=='undefined';const response=await fetch(compressed?chunk.gzip!:chunk.url,{signal:abort.signal});const buffer=await decodeModelResponse(response,chunk.bytes,compressed);if(disposed)return;
   const groups=new Map<string,T.BufferGeometry[]>();
   atlas.parts.forEach((p,i)=>{
    if(p.chunk!==ci)return;
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(buffer,p.positions,p.vertexCount*3),3));
    // GPU normalized signed-short normals keep the complete atlas compact in memory.
    g.setAttribute('normal',new T.BufferAttribute(new Int16Array(buffer,p.normals,p.vertexCount*3),3,true));g.setIndex(new T.BufferAttribute(new Uint32Array(buffer,p.indices,p.indexCount),1));
    g.boundingBox=bounds[i].clone();g.computeBoundingSphere();const pick=new T.Mesh(g);pick.matrixAutoUpdate=false;pickers[i]=pick;geometries.push(g);
    g.setAttribute('partIndex',new T.BufferAttribute(new Float32Array(p.vertexCount).fill(i),1));
    const list=groups.get(p.system)??[];list.push(g);groups.set(p.system,list);
   });
   groups.forEach((gs,system)=>{const geometry=mergeGeometries(gs,false);if(!geometry)throw new Error('No se pudo armar la geometría de la anatomía.');geometries.push(geometry);const mesh=new T.Mesh(geometry,mats.get(system as never));mesh.frustumCulled=false;scene.add(mesh);});
   lastState=null;loaded++;progress.current(Math.round(loaded/atlas.chunks.length*100));dirty=true;
  };
  (async()=>{try{let cursor=0;await Promise.all(Array.from({length:3},async()=>{while(cursor<atlas.chunks.length){const i=cursor++;await loadChunk(i);}}));if(!disposed){ready=true;dirty=true;}}catch(e){if(!disposed)fail.current(e instanceof Error?e.message:'No se pudo cargar la anatomía.');}})();
  const fit=(view:string,extent=0)=>{
   const mobile=el.clientWidth<768,normalDistance=mobile?Math.max(4.5,1.8*el.clientHeight/Math.max(160,el.clientHeight-350)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))):4;
   const reservedHeight=mobile?350:270;const availableAspect=Math.max(.35,(el.clientWidth-(mobile?40:340))/Math.max(160,el.clientHeight-reservedHeight));const atlasDistance=Math.max(packingHeight,packingWidth/availableAspect)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))*(el.clientHeight/Math.max(160,el.clientHeight-reservedHeight))*1.08;
   const distance=T.MathUtils.lerp(normalDistance,Math.max(.2,atlasDistance),extent);if(extent>.8)view='front';
   const direction=view==='front'?new T.Vector3(0,.02,1):view==='back'?new T.Vector3(0,.02,-1):view==='side'?new T.Vector3(1,.02,0):new T.Vector3(.35,.06,1).normalize();
   controls.target.set(extent>.1&&el.clientWidth>767?-packingWidth*.12:0,extent>.1||mobile?.85:.68,0);camera.position.copy(controls.target).addScaledVector(direction,distance);controls.update();dirty=true;
  };
  const resize=()=>{layoutKey='';lastState=null;renderer.setPixelRatio(Math.min(devicePixelRatio,el.clientWidth<768||el.clientHeight<600?1.5:2));camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight);fit(latest.current.view,amount);};const observer=new ResizeObserver(resize);observer.observe(el);
  const raycaster=new T.Raycaster(),pointer=new T.Vector2(),tap=new PointerTap(),worldBox=new T.Box3(),hitPoint=new T.Vector3();
  const down=(e:PointerEvent)=>{hover.hidden=true;setHovered(-1);tap.down(e.pointerId,e.clientX,e.clientY,e.pointerType==='touch'?12:5);};
  const move=(e:PointerEvent)=>{
   tap.move(e.pointerId,e.clientX,e.clientY);
   const s=latest.current;
   const isolatedCompositeHover=s.isolate&&isolatedIndices.length>1&&amount<.5&&ready;
   if(e.buttons||e.pointerType==='touch'||(amount<.5&&!isolatedCompositeHover)){hover.hidden=true;setHovered(-1);renderer.domElement.style.cursor='grab';return;}
   const rect=el.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
   if(isolatedCompositeHover){
    pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
    raycaster.setFromCamera(pointer,camera);
    let nearest=Infinity,found=-1;
    for(const i of isolatedIndices){
     const mesh=pickers[i];if(!mesh||data[i*4+3]<.5)continue;
     worldBox.copy(bounds[i]).translate(mesh.position);
     if(!raycaster.ray.intersectBox(worldBox,hitPoint))continue;
     const hits=raycaster.intersectObject(mesh,false);
     if(hits[0]&&hits[0].distance<nearest){nearest=hits[0].distance;found=i;}
    }
    setHovered(found);
    renderer.domElement.style.cursor=found<0?'grab':'pointer';
    if(found>=0){showHoverAt(found,x,y);}else{hover.hidden=true;}
    return;
   }
   const index=findTarget(x,y,12);
   setHovered(-1);
   hover.hidden=index<0;
   renderer.domElement.style.cursor=index<0?'grab':'pointer';
   if(index>=0){showHoverAt(index,x,y);}
  };
  const leave=()=>{hover.hidden=true;setHovered(-1);renderer.domElement.style.cursor='grab';};
  const cancel=(e:PointerEvent)=>tap.cancel(e.pointerId);
  const up=(e:PointerEvent)=>{
   const validTap=tap.up(e.pointerId,e.clientX,e.clientY);if(!validTap||!ready)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);
   let nearest=Infinity,found=-1;const hasSolid=atlas.parts.some((p,i)=>p.system!=='integumentary'&&data[i*4+3]>.5);
   pickers.forEach((mesh,i)=>{if(!mesh||data[i*4+3]<.5||(hasSolid&&atlas.parts[i].system==='integumentary'))return;worldBox.copy(bounds[i]).translate(mesh.position);if(!raycaster.ray.intersectBox(worldBox,hitPoint))return;const hits=raycaster.intersectObject(mesh,false);if(hits[0]&&hits[0].distance<nearest){nearest=hits[0].distance;found=i;}});
   if(found<0&&amount>.45)found=findTarget(e.clientX-rect.left,e.clientY-rect.top,e.pointerType==='touch'?24:16);if(found>=0){hover.hidden=true;setHovered(-1);select.current(atlas.parts[found].id);}
  };
  renderer.domElement.addEventListener('pointerdown',down);renderer.domElement.addEventListener('pointermove',move);renderer.domElement.addEventListener('pointerleave',leave);renderer.domElement.addEventListener('pointerup',up);renderer.domElement.addEventListener('pointercancel',cancel);
  const clock=new T.Clock();let lastExtent=-1;
  const animate=()=>{
   if(disposed)return;frame=requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05),s=latest.current;
   const changed=lastState?.visible!==s.visible||lastState?.selected!==s.selected||lastState?.isolate!==s.isolate||lastState?.showLabels!==s.showLabels||lastState?.inspectorOpen!==s.inspectorOpen;
   const moving=Math.abs(amount-s.explode)>.0001;
   if(moving){amount=T.MathUtils.damp(amount,s.explode,8,dt);dirty=true;}
   if(changed||moving||lastExtent<0){
    isolatedIndices=s.isolate?s.selected.map(id=>partIndexById.get(id)).filter((i):i is number=>i!==undefined):[];
    if(!s.isolate||isolatedIndices.length<=1){hover.hidden=true;setHovered(-1);}
    const visible=new Set(s.visible),selection=new Set(s.selected);
    const visibleParts=atlas.parts.filter(p=>s.isolate?selection.has(p.id):visible.has(p.system)||selection.has(p.id));
    const nextLayoutKey=visibleParts.map(p=>p.id).join(',')+':'+camera.aspect.toFixed(3);
    if(nextLayoutKey!==layoutKey){const layout=createExplosionLayout(visibleParts,camera.aspect);packingWidth=layout.width;packingHeight=layout.height;atlas.parts.forEach((p,i)=>{const cell=layout.cells.get(p.id);offsets[i]=cell?new T.Vector3(cell.x,cell.y+.85,0):centers[i].clone();});layoutKey=nextLayoutKey;if(amount>.05&&!s.isolate)fit(s.view,Math.max(0,(amount-.3)/.7));}

    atlas.parts.forEach((p,i)=>{
     const c=centers[i],destination=offsets[i];let dx=0,dy=0,dz=0;
     if(amount<=.45){const t=amount/.45;const group=SYSTEMS.findIndex(sys=>sys.id===p.system);const angle=group/SYSTEMS.length*Math.PI*2;dx=Math.sin(angle)*t*.48;dy=(c.y-.85)*t*.28;dz=Math.cos(angle)*t*.48;}
     else {const t=(amount-.45)/.55,group=SYSTEMS.findIndex(sys=>sys.id===p.system),angle=group/SYSTEMS.length*Math.PI*2;dx=T.MathUtils.lerp(Math.sin(angle)*.48,destination.x-c.x,t);dy=T.MathUtils.lerp((c.y-.85)*.28,destination.y-c.y,t);dz=T.MathUtils.lerp(Math.cos(angle)*.48,-c.z,t);}
     const selected=selection.has(p.id);data.set([dx,dy,dz,(s.isolate?selected:visible.has(p.system)||selected)?1:0],i*4);selectedData[i*4]=selected?255:0;
     markerPositions.set(data[i*4+3]>.5?[c.x+dx,c.y+dy,c.z+dz]:[10000,10000,10000],i*3);const mesh=pickers[i];if(mesh){mesh.position.set(dx,dy,dz);mesh.updateMatrix();mesh.updateMatrixWorld(true);}
    });partTexture.needsUpdate=true;selectionTexture.needsUpdate=true;markerGeometry.attributes.position.needsUpdate=true;lastState=s;lastExtent=amount;dirty=true;
   }
   if(s.view!==lastView||s.reset!==lastReset){fit(s.view,amount);lastView=s.view;lastReset=s.reset;}
   if(moving&&!s.isolate)fit(amount>.5?'front':s.view,Math.max(0,(amount-.3)/.7));
   const isolateKey=s.isolate?s.selected.join(',')+':'+s.reset+':'+s.inspectorOpen+':'+camera.aspect:'';
   if(isolateKey!==lastIsolate||(s.isolate&&moving)){
    if(s.isolate){const box=new T.Box3();atlas.parts.forEach((p,i)=>{if(s.selected.includes(p.id))box.union(bounds[i].clone().translate(new T.Vector3(data[i*4],data[i*4+1],data[i*4+2])));});
     if(!box.isEmpty()){const center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());const w=el.clientWidth,h=el.clientHeight,mobile=w<768,landscape=w>h&&h<=600;let left=20,right=w-20,top=mobile?175:110,bottom=h-170;if(s.inspectorOpen){if(landscape){right=w-335;top=100;bottom=h-125;}else if(mobile){const sheet=document.querySelector('.detail-sheet')?.getBoundingClientRect(),header=document.querySelector('.identity')?.getBoundingClientRect();top=(header?.bottom??94)+16;bottom=(sheet?.top??h*.58-139)-16;}else{right=w-370;left=w>1100?285:25;}}const availableWidth=Math.max(150,right-left),availableHeight=Math.max(40,bottom-top);camera.setViewOffset(w,h,w/2-(left+right)/2,h/2-(top+bottom)/2,w,h);const distance=Math.max(.07,Math.max(size.y*h/availableHeight,size.x*w/availableWidth/camera.aspect,size.z)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))*1.35);controls.maxDistance=Math.max(40,distance*2);controls.target.copy(center);camera.position.copy(center).add(new T.Vector3(.2,.1,1).normalize().multiplyScalar(distance));controls.update();dirty=true;}
    }else if(lastIsolate){camera.clearViewOffset();fit(s.view,amount);}
    lastIsolate=isolateKey;
   }
   controls.enableRotate=amount<.8;controls.mouseButtons.LEFT=amount<.8?T.MOUSE.ROTATE:T.MOUSE.PAN;controls.touches.ONE=amount<.8?T.TOUCH.ROTATE:T.TOUCH.PAN;ground.visible=platform.visible=ring.visible=innerRing.visible=amount<.5&&!s.isolate;markers.visible=amount>.75;controls.autoRotate=s.rotate&&!s.isolate&&amount<.4;controls.autoRotateSpeed=.65;controls.update();if(controls.autoRotate)dirty=true;
   if(dirty){
    renderer.render(scene,camera);targets=[];
    if(amount>.45){const hasSolid=atlas.parts.some((p,i)=>p.system!=='integumentary'&&data[i*4+3]>.5);atlas.parts.forEach((p,i)=>{if(data[i*4+3]<.5||(hasSolid&&p.system==='integumentary'))return;let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;for(let corner=0;corner<8;corner++){projected.set(p.bounds[(corner&1)?1:0][0]+data[i*4],p.bounds[(corner&2)?1:0][1]+data[i*4+1],p.bounds[(corner&4)?1:0][2]+data[i*4+2]).project(camera);const x=(projected.x+1)*el.clientWidth/2,y=(1-projected.y)*el.clientHeight/2;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}projected.copy(centers[i]).add(new T.Vector3(data[i*4],data[i*4+1],data[i*4+2])).project(camera);if(projected.z< -1||projected.z>1)return;targets.push({index:i,x:(projected.x+1)*el.clientWidth/2,y:(1-projected.y)*el.clientHeight/2,left,right,top,bottom});});}
    const showIsolatedLabels=s.isolate&&!!s.showLabels&&isolatedIndices.length>1&&amount<.5&&ready;
    if(showIsolatedLabels){
     const w=el.clientWidth,h=el.clientHeight,mobile=w<768,landscape=w>h&&h<=600;
     const safeLeft=mobile?12:w>1100?300:24;
     let safeRight=mobile?w-12:w-90,safeTop=mobile?154:108,safeBottom=h-(mobile?210:188);
     if(s.inspectorOpen){
      if(landscape){safeRight=w-332;safeTop=96;safeBottom=h-126;}
      else if(mobile){const sheet=document.querySelector('.detail-sheet')?.getBoundingClientRect();safeBottom=Math.min(safeBottom,(sheet?.top??h*.58)-14);}
      else{safeRight=w-420;}
     }
     const boxSize=new T.Vector3();
     const inputs:IsolatedLabelInput[]=isolatedIndices.map(i=>{
      const p=atlas.parts[i],worldCenter=centers[i].clone().add(new T.Vector3(data[i*4],data[i*4+1],data[i*4+2]));
      projected.copy(worldCenter).project(camera);
      bounds[i].getSize(boxSize);
      const dist=Math.max(.05,camera.position.distanceTo(worldCenter));
      const priority=boxSize.length()/dist;
      return {id:p.id,index:i,name:p.name,nameEn:p.nameEn,anchorX:(projected.x+1)*w/2,anchorY:(1-projected.y)*h/2,depth:projected.z,priority};
     });
     const layout=layoutIsolatedLabels(inputs,{width:w,height:h,safeLeft,safeRight,safeTop,safeBottom});
     const nextKey=layout.labels.map(l=>`${l.index}:${Math.round(l.x)}:${Math.round(l.y)}:${Math.round(l.anchorX)}:${Math.round(l.anchorY)}`).join('|')+`:${layout.hiddenCount}`;
     labelsLayer.hidden=layout.labels.length===0;
     if(nextKey!==lastLabelsKey){
      lastLabelsKey=nextKey;
      labelsSvg.setAttribute('viewBox',`0 0 ${w} ${h}`);
      labelsSvg.replaceChildren();
      labelsList.replaceChildren();
      for(const item of layout.labels){
       const line=document.createElementNS(svgNs,'line');
       line.setAttribute('class','isolated-label-line');
       line.setAttribute('data-part-index',String(item.index));
       line.setAttribute('x1',item.anchorX.toFixed(1));
       line.setAttribute('y1',item.anchorY.toFixed(1));
       line.setAttribute('x2',item.connectorX.toFixed(1));
       line.setAttribute('y2',item.connectorY.toFixed(1));
       if(item.index===hoveredIndex)line.classList.add('is-hovered');
       labelsSvg.appendChild(line);

       const dot=document.createElementNS(svgNs,'circle');
       dot.setAttribute('class','isolated-label-dot');
       dot.setAttribute('data-part-index',String(item.index));
       dot.setAttribute('cx',item.anchorX.toFixed(1));
       dot.setAttribute('cy',item.anchorY.toFixed(1));
       dot.setAttribute('r','3.2');
       if(item.index===hoveredIndex)dot.classList.add('is-hovered');
       labelsSvg.appendChild(dot);

       const btn=document.createElement('button');
       btn.type='button';
       btn.className=`isolated-label ${item.side==='left'?'is-left':'is-right'}`;
       if(item.index===hoveredIndex)btn.classList.add('is-hovered');
       btn.dataset.partIndex=String(item.index);
       btn.style.left=`${Math.round(item.x)}px`;
       btn.style.top=`${Math.round(item.y)}px`;
       btn.style.width=`${Math.round(item.width)}px`;
       btn.textContent=item.name;
       btn.title=item.nameEn&&item.nameEn.toLowerCase()!==item.name.toLowerCase()?`${item.name} (${item.nameEn})`:item.name;
       btn.addEventListener('pointerenter',()=>{setHovered(item.index);});
       btn.addEventListener('pointerleave',()=>{setHovered(-1);});
       btn.addEventListener('click',()=>{hover.hidden=true;setHovered(-1);select.current(item.id);});
       labelsList.appendChild(btn);
      }
      if(layout.hiddenCount>0){
       labelsNote.hidden=false;
       labelsNote.textContent=`Mostrando ${layout.labels.length} de ${layout.totalCount} piezas · pasá el cursor sobre cualquier pieza para identificarla`;
      }else{
       labelsNote.hidden=true;
       labelsNote.textContent='';
      }
     }
    }else if(!labelsLayer.hidden||lastLabelsKey!==''){
     labelsLayer.hidden=true;labelsNote.hidden=true;lastLabelsKey='';
     labelsSvg.replaceChildren();labelsList.replaceChildren();
    }
    dirty=false;
   }

  };animate();
  const contextLost=(e:Event)=>{e.preventDefault();fail.current('Tu dispositivo pausó la sesión 3D. Recargá la página para seguir.');};renderer.domElement.addEventListener('webglcontextlost',contextLost);
  return()=>{disposed=true;abort.abort();cancelAnimationFrame(frame);observer.disconnect();renderer.domElement.removeEventListener('pointerdown',down);renderer.domElement.removeEventListener('pointermove',move);renderer.domElement.removeEventListener('pointerleave',leave);renderer.domElement.removeEventListener('pointerup',up);renderer.domElement.removeEventListener('pointercancel',cancel);renderer.domElement.removeEventListener('webglcontextlost',contextLost);controls.dispose();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());scene.traverse(o=>{if(o instanceof T.Mesh&&!geometries.includes(o.geometry)){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});env.dispose();partTexture.dispose();selectionTexture.dispose();markerGeometry.dispose();markerMaterial.dispose();hover.remove();labelsLayer.remove();renderer.dispose();renderer.domElement.remove();};
 },[atlas]);
 return <div className="scene" ref={host}/>;
}
