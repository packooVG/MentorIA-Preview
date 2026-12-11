import {createHash} from 'node:crypto';
import {instrument,listInstruments,evaluate} from './evaluation.mjs';
import {REV,layout} from './omr-core.mjs';
const pilot='exc-math-g3';
const options=[['1 cuarto','2 cuartos','3 cuartos','4 cuartos'],['3 octavos','4 octavos','6 octavos','8 octavos'],['3/8','1/2','Son iguales','No se puede comparar']];
export function template(input){
 const i=instrument(input.resourceId,input.mode),kind=input.kind;
 if(!['ratings','answers'].includes(kind)||kind==='answers'&&i.resourceId!==pilot)throw Error('Formato no disponible');
 const token=createHash('sha256').update(JSON.stringify({REV,revision:i.revision,kind,options:kind==='answers'?options:null})).digest('hex').slice(0,6);
 return {...layout(token,kind),version:REV,resourceId:i.resourceId,mode:i.mode,revision:i.revision,title:i.title,source:i.source,items:i.items.map((x,j)=>({id:x.id,prompt:x.prompt,...(kind==='answers'?{options:options[j]}:{})})),stimulus:i.stimulus,note:'Hoja de laboratorio QA, no instrumento oficial. Código visual de versión de 24 bits, no firma de autenticidad.'}
}
export function reviewScan(input){
 const t=template(input);
 if(input.confirmed!==true||input.token!==t.token||input.revision!==t.revision||!Array.isArray(input.rows)||input.rows.length!==3||typeof input.code!=='string'||!/^QA-[A-Za-z0-9_-]{1,12}$/.test(input.code))throw Error('Revisión requerida');
 const rows=input.rows.map((r,j)=>{if(!r||r.id!==t.items[j].id||r.reviewed!==true||!(r.choice===null||t.choices.includes(r.choice))||!(r.score===null||[0,1,2].includes(r.score)))throw Error('Fila no revisada');if(t.kind==='ratings'&&r.score!==(r.choice===null?null:Number(r.choice)))throw Error('Valoración inconsistente');return {id:r.id,choice:r.choice,score:r.score}});
 const scores=rows.map(r=>({id:r.id,value:r.score})),result=evaluate({...input,scores});
 return {result,omr:{version:REV,token:t.token,kind:t.kind,revision:t.revision,rows,confirmed:true,note:'Revisión declarada por usuario QA; no autenticación ni prueba de imagen. Las puntuaciones de la variante de selección son asignadas explícitamente por docente.'}};
}
export {listInstruments};
