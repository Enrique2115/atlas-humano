import type {Atlas,Concept} from './anatomy';
/* fold() se repite acá a propósito: scripts/validate-interactions.mjs importa este módulo
 * desde Node, que solo saca los tipos y no resuelve imports sin extensión. Mantenerlo
 * sin imports de valor deja el contrato de las tools testeable sin bundler. */
const fold=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const matches=(concept:{name:string;nameEn:string;id:string},term:string)=>
 fold(concept.name).includes(term)||fold(concept.nameEn).includes(term)||fold(concept.id).includes(term);
type Tool={name:string;description:string;inputSchema:object;annotations:{readOnlyHint:boolean};execute:(input:unknown)=>unknown};
function record(input:unknown):Record<string,unknown>{if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Se esperaba un objeto.');return input as Record<string,unknown>;}
export function atlasTools(atlas:Atlas,inspect:(concept:Concept)=>void):Tool[]{return [
 {name:'find_anatomy',description:'Busca estructuras anatómicas de este atlas por nombre (en castellano o en inglés) o por identificador del atlas de origen.',inputSchema:{type:'object',properties:{query:{type:'string',minLength:1}},required:['query'],additionalProperties:false},annotations:{readOnlyHint:true},execute(input){const data=record(input);if(typeof data.query!=='string'||!data.query.trim())throw new Error('Hace falta una consulta no vacía.');const term=fold(data.query.trim());return atlas.concepts.filter(c=>matches(c,term)).slice(0,30).map(c=>({id:c.id,name:c.name,nameEn:c.nameEn,pieces:c.elements.length}));}},
 {name:'inspect_anatomical_structure',description:'Selecciona un concepto del atlas en la anatomía 3D y abre su panel de detalle.',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id'],additionalProperties:false},annotations:{readOnlyHint:false},execute(input){const data=record(input);if(typeof data.id!=='string')throw new Error('Hace falta un identificador del atlas.');const concept=atlas.concepts.find(c=>c.id===data.id);if(!concept)throw new Error('Esa estructura no está en este atlas.');inspect(concept);return {id:concept.id,name:concept.name,selectedPieces:concept.elements.length};}}
 ];}
export function registerAtlasTools(atlas:Atlas,inspect:(concept:Concept)=>void){
 const context=(document as Document&{modelContext?:{registerTool:(tool:Tool,options:{signal:AbortSignal})=>void|Promise<void>}}).modelContext;
 if(!context?.registerTool)return;const lifecycle=new AbortController();
 for(const tool of atlasTools(atlas,inspect)){try{void Promise.resolve(context.registerTool(tool,{signal:lifecycle.signal})).catch(()=>{});}catch{/* Capacidad opcional del navegador; la UI visible sigue disponible. */}}
 return()=>lifecycle.abort();
}
