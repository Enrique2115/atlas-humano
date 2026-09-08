import fs from 'node:fs';
import assert from 'node:assert/strict';
const filename=process.argv[2]??'atlas.json';
const base=new URL('../public/models/',import.meta.url),atlas=JSON.parse(fs.readFileSync(new URL(filename,base)));
assert.equal(atlas.parts.length,2234);assert.equal(atlas.concepts.length,3432);
const ids=new Set(atlas.parts.map(p=>p.id));assert.equal(ids.size,2234);
const files=atlas.chunks.map(c=>{const b=fs.readFileSync(new URL(c.url.split('/').pop(),base));assert.equal(b.length,c.bytes);return b;});
let tris=0;
for(const p of atlas.parts){assert.ok(p.name.trim()&&p.name!=='-'&&!p.name.includes('Bounds('));assert.ok(p.conceptId!=='-');assert.ok(p.system);const b=files[p.chunk];assert.ok(p.indices+p.indexCount*4<=b.length);const pos=new Float32Array(b.buffer,b.byteOffset+p.positions,p.vertexCount*3),indices=new Uint32Array(b.buffer,b.byteOffset+p.indices,p.indexCount);assert.ok(indices.length>=3);for(const i of indices)assert.ok(i<p.vertexCount,`${p.id}: vértice inválido`);for(const value of pos)assert.ok(Number.isFinite(value));tris+=p.indexCount/3;}
for(const c of atlas.concepts){assert.ok(c.elements.length);for(const id of c.elements)assert.ok(ids.has(id),`${c.id}: falta ${id}`);}
assert.equal(tris,atlas.triangles);

// La localización: cada pieza y cada concepto conserva el nombre original en inglés
// y tiene un nombre en castellano. El fallback al inglés es válido, pero se reporta.
const items=[...atlas.parts,...atlas.concepts];
for(const item of items){
 assert.ok(typeof item.nameEn==='string'&&item.nameEn.trim(),`${item.id}: falta nameEn`);
 assert.ok(typeof item.name==='string'&&item.name.trim(),`${item.id}: falta name`);
}
const spanish=items.filter(i=>i.name!==i.nameEn).length;
const coverage=spanish/items.length;
assert.ok(coverage>=.95,`Cobertura de traducción demasiado baja: ${(coverage*100).toFixed(1)} %`);
const heart=atlas.concepts.find(c=>c.nameEn.toLowerCase()==='heart');
assert.equal(heart?.name,'corazón');

console.log(`Verificadas ${ids.size.toLocaleString('es-AR')} mallas indexadas, ${atlas.concepts.length.toLocaleString('es-AR')} conceptos mapeados, ${tris.toLocaleString('es-AR')} triángulos y todos los buffers binarios.`);
console.log(`Nombres en castellano: ${spanish.toLocaleString('es-AR')} de ${items.length.toLocaleString('es-AR')} (${(coverage*100).toFixed(1)} %).`);
