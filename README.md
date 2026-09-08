# Atlas Humano

Explorador anatómico 3D en castellano: 2.234 mallas de BodyParts3D seleccionables una por una,
capas por sistema, búsqueda bilingüe y vista desarmada.

Es un port a **Next.js 16 (App Router)** de [Human Atlas](https://github.com/ashemag/human-atlas)
de Ashe Magalhaes, con la interfaz y los nombres anatómicos traducidos a español de Argentina.

## Cómo correrlo

```bash
npm install
npm run dev      # http://localhost:3000
```

Los modelos (~90 MB entre `.bin` y `.bin.gz`) están versionados en `public/models/`, así que
no hay que descargar nada aparte.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run check` | Tipos + lint + los dos validadores |
| `npm run translate` | Regenera los nombres en castellano de `public/models/atlas.json` |
| `npm run validate:atlas` | Verifica mallas, buffers, conceptos y cobertura de traducción |
| `npm run validate:interactions` | Verifica el empaquetado de la vista desarmada, los gestos y la búsqueda |

## La traducción

Los nombres de BodyParts3D son composicionales (`left common carotid artery`), así que la
traducción no necesita un servicio externo: `scripts/lexicon-es.json` tiene el léxico de los
833 tokens únicos del dataset (con género y categoría gramatical), más compuestos para los
nombres latinos de músculos, y `scripts/translate-names.mjs` aplica las reglas de orden y
concordancia del castellano.

```
left common carotid artery  →  arteria carótida común izquierda
head of right femur         →  cabeza del fémur derecho
flexor digiti minimi brevis →  flexor corto del dedo meñique
```

El resultado es determinista y reproducible: correr `npm run translate` dos veces da lo mismo.
Cada pieza y cada concepto guarda el nombre original en `nameEn`, que se muestra abajo del
título en el panel de detalle y también entra en la búsqueda, así que `corazón`, `corazon` y
`heart` traen los mismos resultados.

Cobertura actual: 5.656 de 5.666 nombres en castellano (99,8 %). Los 10 restantes se escriben
igual en los dos idiomas (`atlas`, `axis`, `putamen`, `iris`…).

Para agregar o corregir un nombre, editá `scripts/lexicon-es.json` y volvé a correr
`npm run translate`. Si un token no está en el léxico, el script lo reporta con su frecuencia.

## Atribución

- **Datos anatómicos**: BodyParts3D, © The Database Center for Life Science, licencia
  [CC Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).
  Detalle completo de las adaptaciones en [`public/ATTRIBUTION.md`](public/ATTRIBUTION.md).
- **Código original**: [Human Atlas](https://github.com/ashemag/human-atlas),
  © Ashe Magalhaes, licencia MIT.
- **Este port y la localización**: MIT. Ver [`LICENSE`](LICENSE).

Esta es una referencia anatómica educativa, no una herramienta de diagnóstico ni de cirugía.
