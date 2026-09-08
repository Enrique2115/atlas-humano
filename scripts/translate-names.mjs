/**
 * Traduce los nombres anatómicos del atlas al castellano.
 *
 * No usa ningún servicio externo: la traducción es determinista y sale de
 * scripts/lexicon-es.json. Los nombres de BodyParts3D son composicionales
 * ("left common carotid artery"), así que alcanza con un léxico de tokens
 * más reglas de orden y concordancia del castellano.
 *
 * Idempotente: reusa nameEn si el atlas ya fue traducido.
 *
 *   node scripts/translate-names.mjs           escribe public/models/atlas.json
 *   node scripts/translate-names.mjs --dry-run solo reporta cobertura
 */
import {readFileSync,writeFileSync} from 'node:fs';

const lexiconUrl=new URL('./lexicon-es.json',import.meta.url);
const atlasUrl=new URL('../public/models/atlas.json',import.meta.url);
const lexicon=JSON.parse(readFileSync(lexiconUrl,'utf8'));

const unknown=new Map();
const note=token=>unknown.set(token,(unknown.get(token)??0)+1);

/** "arteria|f" -> {es:'arteria',gender:'f',plural:false} */
function noun(entry){
 const [es,tag='m']=entry.split('|');
 return {es,gender:tag[0]==='f'?'f':'m',plural:tag.length>1&&tag[1]==='p'};
}
/** "izquierdo|izquierda" o "superior" */
function adjective(entry){
 const [m,f=m]=entry.split('|');
 return {m,f};
}
function pluralize(word){
 if(/[aeiouáéíóú]$/.test(word))return `${word}s`;
 if(/z$/.test(word))return `${word.slice(0,-1)}ces`;
 return `${word}es`;
}
function agree(form,gender,plural){
 const word=gender==='f'?form.f:form.m;
 return plural?pluralize(word):word;
}
function article(gender,plural){
 return plural?(gender==='f'?'las':'los'):(gender==='f'?'la':'el');
}

/** Un segmento es un sintagma nominal sin preposiciones: "left common carotid artery". */
function segment(tokens){
 if(!tokens.length)return null;
 // Los compuestos (nombres latinos de músculos, pares fijos) se resuelven primero
 // y siempre incluyen la cabeza del sintagma, o sea el último token.
 for(let start=0;start<tokens.length;start++){
  const key=tokens.slice(start).join(' ');
  const entry=lexicon.compounds[key];
  if(entry)return build(noun(entry),tokens.slice(0,start),[]);
 }
 // La cabeza es el último sustantivo. Lo que viene después son adjetivos pospuestos
 // en inglés ("hepatic artery proper"), que en castellano quedan al final igual.
 let index=-1;
 for(let i=tokens.length-1;i>=0;i--)if(lexicon.nouns[tokens[i]]){index=i;break;}
 if(index>=0)return build(noun(lexicon.nouns[tokens[index]]),tokens.slice(0,index),tokens.slice(index+1));
 // Sin sustantivo: se nominaliza el último token ("left cervical rotator" -> "rotador cervical izquierdo").
 const last=tokens[tokens.length-1];
 const nominal=lexicon.adjectives[last]??lexicon.invariants[last];
 if(!nominal){note(last);return null;}
 return build({es:adjective(nominal).m,gender:'m',plural:false},tokens.slice(0,-1),[]);
}

/** Cabeza + modificadores. En castellano el orden de los adjetivos se invierte. */
function build(head,modifiers,trailing){
 const before=[],after=[];
 for(const token of modifiers){
  if(lexicon.ordinals[token]){
   before.push(agree(adjective(lexicon.ordinals[token]),head.gender,head.plural));
   continue;
  }
  if(lexicon.adjectives[token]){
   after.unshift(agree(adjective(lexicon.adjectives[token]),head.gender,head.plural));
   continue;
  }
  if(lexicon.invariants[token]){after.unshift(lexicon.invariants[token]);continue;}
  const asNoun=lexicon.nouns[token];
  if(asNoun){after.unshift(noun(asNoun).es);continue;}
  note(token);
  return null;
 }
 for(const token of trailing){
  const form=lexicon.adjectives[token];
  if(form){after.push(agree(adjective(form),head.gender,head.plural));continue;}
  if(lexicon.invariants[token]){after.push(lexicon.invariants[token]);continue;}
  note(token);
  return null;
 }
 return {text:[...before,head.es,...after].join(' '),gender:head.gender,plural:head.plural};
}

const CONNECTORS={of:'de',to:'para',with:'con'};

/** "wall of stomach" -> "pared del estómago". Asociativo a derecha. */
function phrase(tokens){
 for(let i=tokens.length-1;i>=0;i--){
  const connector=CONNECTORS[tokens[i]];
  if(!connector||i===0||i===tokens.length-1)continue;
  const left=phrase(tokens.slice(0,i)),right=phrase(tokens.slice(i+1));
  if(!left||!right)return null;
  const determiner=`${connector} ${article(right.gender,right.plural)}`;
  const joined=determiner==='de el'?'del':determiner==='para el'?'para el':determiner;
  return {...left,text:`${left.text} ${joined} ${right.text}`};
 }
 return segment(tokens);
}

function tokenize(name){
 return name
  .toLowerCase()
  .replace(/subdivisionof/g,'subdivision of') // typo del dataset original
  .replace(/[()]/g,' ')
  .split(/\s+/)
  .filter(Boolean);
}

export function translate(name){
 const direct=lexicon.names[name.toLowerCase()];
 if(direct)return direct;
 const result=phrase(tokenize(name));
 return result?result.text:null;
}

const atlas=JSON.parse(readFileSync(atlasUrl,'utf8'));
const dryRun=process.argv.includes('--dry-run');
let translated=0,total=0;
const pending=new Set();

for(const item of [...atlas.parts,...atlas.concepts]){
 const english=item.nameEn??item.name;
 const spanish=translate(english);
 total++;
 if(spanish){translated++;item.name=spanish;}
 else{item.name=english;pending.add(english);}
 item.nameEn=english;
}

if(!dryRun)writeFileSync(atlasUrl,JSON.stringify(atlas));

const percent=(translated/total*100).toFixed(1);
console.log(`${translated.toLocaleString('es-AR')} de ${total.toLocaleString('es-AR')} nombres traducidos (${percent} %).`);
if(unknown.size){
 const worst=[...unknown].sort((a,b)=>b[1]-a[1]);
 console.log(`\nTokens sin entrada en el léxico (${unknown.size}), por frecuencia:`);
 console.log(worst.map(([token,count])=>`${token}:${count}`).join(' '));
 console.log(`\nNombres sin traducir: ${pending.size}. Ejemplos:`);
 console.log([...pending].slice(0,15).map(n=>` - ${n}`).join('\n'));
}
