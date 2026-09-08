/** Un host estático puede servir el .gz como respuesta comprimida o como archivo gzip.
 * fetch ya decodifica Content-Encoding, así que se inspecciona el payload para no descomprimir dos veces.
 */
export async function decodeModelResponse(response:Response,expectedBytes:number,compressed:boolean):Promise<ArrayBuffer>{
 if(!response.ok)throw new Error('No se pudo cargar uno de los archivos de la anatomía.');
 const payload=await response.arrayBuffer(),signature=new Uint8Array(payload,0,Math.min(2,payload.byteLength));
 const gzip=compressed&&signature[0]===0x1f&&signature[1]===0x8b;
 const buffer=gzip?await new Response(new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():payload;
 if(buffer.byteLength!==expectedBytes)throw new Error('Un archivo de la anatomía llegó incompleto. Recargá el visor.');
 return buffer;
}
