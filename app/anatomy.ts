export type SystemId = 'skeletal'|'muscular'|'arterial'|'venous'|'nervous'|'digestive'|'respiratory'|'urinary'|'reproductive'|'lymphatic'|'endocrine'|'integumentary'|'connective'|'sensory'|'cardiac';
export const SYSTEMS: {id:SystemId;name:string;color:string;description:string}[] = [
 {id:'skeletal',name:'Esqueleto',color:'#e2d9ba',description:'Los huesos forman el armazón que sostiene el cuerpo, protegen los órganos y dan puntos de anclaje a los músculos. Su tejido interno también almacena minerales y produce células sanguíneas.'},
 {id:'muscular',name:'Músculos',color:'#a85b50',description:'Los músculos esqueléticos generan movimiento tirando de sus inserciones. Junto con los tendones mueven las articulaciones, estabilizan la postura y producen calor.'},
 {id:'cardiac',name:'Corazón',color:'#b96760',description:'El corazón es una bomba muscular de cuatro cavidades. Sus válvulas dirigen la sangre hacia adelante por los circuitos pulmonar y sistémico.'},
 {id:'sensory',name:'Órganos de los sentidos',color:'#b0c8ce',description:'Estas estructuras participan en los sentidos especiales: la vista, el oído y el equilibrio. Sus tejidos especializados detectan estímulos y trabajan con el sistema nervioso para transmitir información.'},
 {id:'arterial',name:'Arterias',color:'#c05245',description:'El corazón impulsa la sangre por la circulación. Las arterias la llevan lejos del corazón para irrigar los tejidos o, en el circuito pulmonar, hacia los pulmones.'},
 {id:'venous',name:'Venas',color:'#527c9f',description:'Las venas devuelven la sangre hacia el corazón. Las redes superficiales y profundas recogen la sangre de los tejidos; las venas pulmonares traen sangre oxigenada desde los pulmones.'},
 {id:'nervous',name:'Sistema nervioso',color:'#d8b565',description:'El cerebro, la médula espinal y los nervios periféricos transportan y procesan señales. Sostienen la sensibilidad, el movimiento, la coordinación y la regulación automática de las funciones del cuerpo.'},
 {id:'respiratory',name:'Respiratorio',color:'#b98991',description:'Las vías aéreas conducen el aire hasta los pulmones, donde el oxígeno y el dióxido de carbono pasan entre el aire y la sangre. La respiración depende de los cambios de presión que producen los músculos respiratorios.'},
 {id:'digestive',name:'Digestivo',color:'#b8916b',description:'El tubo digestivo descompone los alimentos, absorbe nutrientes y agua, y hace avanzar los desechos. Los órganos accesorios aportan bilis y enzimas digestivas.'},
 {id:'urinary',name:'Urinario',color:'#b47961',description:'Los riñones filtran la sangre y regulan el equilibrio de líquidos, electrolitos y ácido-base. La orina viaja por los uréteres hasta la vejiga y sale por la uretra.'},
 {id:'lymphatic',name:'Linfático',color:'#879f7c',description:'Los vasos linfáticos devuelven a la circulación el líquido que sobra en los tejidos. Los ganglios y otros órganos linfoides sostienen la vigilancia y las respuestas inmunitarias.'},
 {id:'endocrine',name:'Endocrino',color:'#c5a09a',description:'Los órganos endocrinos liberan hormonas a la sangre para coordinar procesos como el metabolismo, el crecimiento, la respuesta al estrés y la reproducción.'},
 {id:'reproductive',name:'Reproductor',color:'#bda098',description:'Las estructuras reproductivas masculinas representadas acá participan en la producción, la maduración y el transporte de espermatozoides, y en la producción de hormonas sexuales.'},
 {id:'integumentary',name:'Superficie del cuerpo',color:'#ba9b7d',description:'La superficie del cuerpo da una referencia anatómica externa. El sistema tegumentario forma una barrera protectora y contribuye a la sensibilidad y a la regulación de la temperatura.'},
 {id:'connective',name:'Tejido conjuntivo',color:'#aec3bb',description:'El cartílago, los ligamentos y otros tejidos conjuntivos sostienen, conectan y separan estructuras. Entre sus funciones están estabilizar las articulaciones y distribuir cargas mecánicas.'},
];
export interface Part {id:string;name:string;nameEn:string;conceptId:string;system:SystemId;chunk:number;positions:number;normals:number;indices:number;vertexCount:number;indexCount:number;bounds:[number[],number[]]}
export interface Concept {id:string;name:string;nameEn:string;elements:string[]}
export interface Atlas {version:string;sex?:'male';source?:string;scope?:string;parts:Part[];concepts:Concept[];chunks:{url:string;bytes:number;gzip?:string;gzipBytes?:number}[];triangles:number}
export type View = 'three-quarter'|'front'|'back'|'side';
export interface SceneState {inspectorOpen?:boolean;explode:number;visible:SystemId[];selected:string[];isolate:boolean;showLabels?:boolean;view:View;rotate:boolean;reset:number}
export const DEFAULT_VISIBLE:SystemId[] = ['cardiac','sensory','skeletal','muscular','arterial','venous','nervous','respiratory','digestive','urinary','lymphatic','endocrine','reproductive','connective'];
export const EXPLANATIONS:Record<string,string> = {
 'corazón':'Una bomba muscular en el tórax. Su lado derecho manda sangre a los pulmones; el izquierdo la manda a la circulación sistémica.',
 'hígado':'Un órgano grande debajo del lado derecho del diafragma. Procesa los nutrientes absorbidos, produce bilis y sintetiza muchas de las proteínas que viajan por la sangre.',
 'cerebro':'El órgano central del sistema nervioso. Sus regiones interconectadas sostienen la percepción, el movimiento, la memoria, el lenguaje y la regulación de las funciones del cuerpo.',
 'estómago':'Una cámara muscular entre el esófago y el intestino delgado. Almacena y mezcla la comida con ácido y enzimas antes de liberarla al duodeno.',
 'bazo':'Un órgano linfoide en la parte superior izquierda del abdomen. Filtra la sangre, retira las células sanguíneas envejecidas y participa en las respuestas inmunitarias.',
 'páncreas':'Un órgano abdominal con funciones digestivas y endocrinas. Aporta enzimas al intestino delgado y libera hormonas como la insulina y el glucagón.',
 'vejiga urinaria':'Un reservorio muscular en la pelvis que almacena la orina que llega de los riñones por los uréteres.',
 'tráquea':'La vía aérea principal que conecta la laringe con los bronquios. Sus cartílagos mantienen la vía abierta durante la respiración.',
 'diafragma':'Un músculo ancho que separa el tórax del abdomen. Cuando se contrae aumenta el volumen del tórax y ayuda a que entre aire a los pulmones.',
};
export function explanation(name:string,system:SystemId){return EXPLANATIONS[name.toLowerCase()] ?? SYSTEMS.find(s=>s.id===system)?.description ?? '';}
/** Búsqueda sin acentos: "corazon" y "corazón" tienen que encontrar lo mismo. */
export function fold(text:string){return text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
/** Coincide contra el nombre en castellano, el original en inglés y el identificador FMA. */
export function matches(concept:{name:string;nameEn:string;id:string},term:string){
 return fold(concept.name).includes(term)||fold(concept.nameEn).includes(term)||fold(concept.id).includes(term);
}
/** Sugerencias iniciales del buscador, por nombre en castellano. */
export const SUGGESTIONS = ['corazón','cerebro','hígado','estómago','bazo','páncreas','vejiga urinaria','tráquea'];
