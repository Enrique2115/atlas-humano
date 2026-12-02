import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createExplosionLayout} from '../app/explosion-layout.ts';
import {layoutIsolatedLabels,MAX_ISOLATED_LABELS} from '../app/isolated-labels.ts';
import {PointerTap} from '../app/pointer-tap.ts';
import {atlasTools} from '../app/agent-tools.ts';

for (const file of ['atlas.json']) {
  const atlas=JSON.parse(await readFile(new URL(`../public/models/${file}`,import.meta.url)));
  const groups=[atlas.parts,...[...new Set(atlas.parts.map(p=>p.system))].map(system=>atlas.parts.filter(p=>p.system===system))];
  for(const group of groups) for(const aspect of [.46,1,1.7]) {
    const layout=createExplosionLayout(group,aspect),cells=[...layout.cells.values()];
    assert.equal(cells.length,group.length);
    for(let i=0;i<cells.length;i++) {
      const a=cells[i];
      assert.ok(Math.abs(a.x)+a.width/2<=layout.width/2+1e-8);
      assert.ok(Math.abs(a.y)+a.height/2<=layout.height/2+1e-8);
      for(let j=i+1;j<cells.length;j++) {
        const b=cells[j];
        assert.ok(Math.abs(a.x-b.x)>=(a.width+b.width)/2-1e-8 || Math.abs(a.y-b.y)>=(a.height+b.height)/2-1e-8,'Las piezas desarmadas se superponen');
      }
    }
  }
  let selected=null;
  const [find,inspect]=atlasTools(atlas,c=>{selected=c;});
  const results=find.execute({query:'femur'});
  assert.ok(results.length>0);
  // La búsqueda es bilingüe y no distingue acentos: los tres términos dan el mismo concepto.
  const byId=r=>r.map(x=>x.id).join(',');
  assert.equal(byId(find.execute({query:'fémur'})),byId(find.execute({query:'femur'})));
  const heart=find.execute({query:'heart'}),corazon=find.execute({query:'corazón'});
  assert.ok(heart.some(r=>r.name==='corazón'));
  assert.ok(corazon.some(r=>r.name==='corazón'));
  assert.ok(find.execute({query:'corazon'}).some(r=>r.name==='corazón'));
  inspect.execute({id:results[0].id});
  const previous=selected;
  assert.throws(()=>inspect.execute({id:'estructura-inexistente'}));
  assert.equal(selected,previous);
  assert.throws(()=>find.execute({query:' '}));
  console.log(`${file}: empaquetado en proporciones de escritorio y móvil, y contratos de búsqueda e inspección, OK.`);
}
const tap=new PointerTap();
tap.down(1,10,10,5);assert.equal(tap.up(1,12,11),true);
tap.down(1,10,10,5);tap.move(1,40,10);assert.equal(tap.up(1,10,10),false);
tap.down(1,10,10,12);tap.down(2,20,20,12);assert.equal(tap.up(2,20,20),false);assert.equal(tap.up(1,10,10),false);
tap.down(1,10,10,5);tap.cancel(1);assert.equal(tap.up(1,10,10),false);
tap.down(1,10,10,5);assert.equal(tap.up(1,10,10),true);
assert.equal(createExplosionLayout([]).cells.size,0);
console.log('Gestos de puntero y empaquetado vacío OK.');

// Validación de etiquetas flotantes para estructuras compuestas aisladas.
const atlasForLabels=JSON.parse(await readFile(new URL('../public/models/atlas.json',import.meta.url)));
const partsMap=new Map(atlasForLabels.parts.map(p=>[p.id,p]));
const rightHand=atlasForLabels.concepts.find(c=>c.id==='FMA9713');
assert.ok(rightHand&&rightHand.elements.length===19,'Debe existir mano derecha con 19 piezas');
const handInputs=rightHand.elements.map((id,idx)=>{
 const p=partsMap.get(id);
 const cx=(p.bounds[0][0]+p.bounds[1][0])/2,cy=(p.bounds[0][1]+p.bounds[1][1])/2;
 return {id:p.id,index:idx,name:p.name,nameEn:p.nameEn,anchorX:640+(cx+.3)*420,anchorY:450-(cy-.85)*600,depth:0,priority:1+idx*.01};
});
const handLayout=layoutIsolatedLabels(handInputs,{width:1280,height:800,safeLeft:300,safeRight:860,safeTop:108,safeBottom:612});
assert.equal(handLayout.totalCount,19);
assert.equal(handLayout.hiddenCount,0);
assert.equal(handLayout.labels.length,19);
for(const side of ['left','right']){
 const col=handLayout.labels.filter(l=>l.side===side).sort((a,b)=>a.y-b.y);
 for(let i=0;i<col.length;i++){
  assert.ok(col[i].x>=300&&col[i].x+col[i].width<=860,'Etiqueta fuera de los márgenes horizontales');
  assert.ok(col[i].y>=108&&col[i].y+col[i].height<=612,'Etiqueta fuera de los márgenes verticales');
  if(i>0)assert.ok(col[i].y>=col[i-1].y+col[i-1].height,'Las etiquetas en la misma columna se superponen');
 }
}
const manyInputs=atlasForLabels.parts.slice(0,60).map((p,idx)=>({
 id:p.id,index:idx,name:p.name,nameEn:p.nameEn,anchorX:500+(idx%10)*20,anchorY:200+Math.floor(idx/10)*40,depth:idx===0?1.5:0,priority:60-idx
}));
const cappedLayout=layoutIsolatedLabels(manyInputs,{width:1440,height:1400,safeLeft:300,safeRight:1040,safeTop:100,safeBottom:1200});
assert.equal(cappedLayout.totalCount,60);
assert.equal(cappedLayout.labels.length,MAX_ISOLATED_LABELS);
assert.equal(cappedLayout.hiddenCount,28);
assert.ok(!cappedLayout.labels.some(l=>l.index===0),'Debe filtrar puntos detrás de la cámara');
console.log('Distribución de etiquetas en estructuras compuestas aisladas OK.');
