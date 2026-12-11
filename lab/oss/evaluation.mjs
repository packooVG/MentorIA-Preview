import {createHash} from 'node:crypto';
import {resources} from './academic-excellence.mjs';
import {getEntry,VERSION} from './curriculum.mjs';
import {Document,Packer,Paragraph,HeadingLevel,Table,TableRow,TableCell,WidthType} from 'docx';
import {zipSync,strToU8} from 'fflate';
export const REV='evaluation-v1.0.0';
const kinds=['diagnostica','formativa'];
const readingSkills=[['literal','literal','inferencial'],['literal','inferencial','literal'],['literal','literal','inferencial'],['literal','literal','inferencial'],['literal','aplicacion','critica'],['literal','literal','critica']];
const mathSkills=[['calculo','comparacion','calculo'],['comparacion','representacion','representacion'],['equivalencia','equivalencia','comparacion'],['representacion','comparacion','calculo'],['comparacion','calculo','calculo'],['calculo','calculo','calculo']];
const labels={literal:'Localización de información',inferencial:'Inferencia sustentada',critica:'Valoración de evidencia',aplicacion:'Aplicación de información',calculo:'Cálculo y comprobación',comparacion:'Comparación razonada',representacion:'Representación',equivalencia:'Equivalencias'};
const bands=['Sin evidencia','Inicial','En desarrollo','Logrado'];
const round=n=>Math.round(n*100)/100;
const lookup=id=>{const r=resources.find(r=>r.id===id);if(!r)throw Error('Recurso inexistente');return r};
function validMode(mode){if(!kinds.includes(mode))throw Error('Modo inválido');return mode}
export function instrument(resourceId,mode){
 const r=lookup(resourceId);validMode(mode);const e=getEntry(r.entryId);
 const skills=(r.domain==='math'?mathSkills:readingSkills)[Number(r.grade)-1];
 const items=r.questions.map((q,i)=>({id:q.id,prompt:q.prompt,skill:skills[i],max:2,criterion:labels[skills[i]]}));
 const revision=createHash('sha256').update(JSON.stringify({REV,VERSION,mode,resource:r,skills})).digest('hex');
 const matrix=[...new Set(skills)].map(s=>({skill:s,label:labels[s],items:items.filter(i=>i.skill===s).map(i=>i.id),max:items.filter(i=>i.skill===s).length*2}));
 return {id:r.id+'-'+mode,resourceId:r.id,entryId:r.entryId,mode,revision,version:REV,curriculumVersion:VERSION,title:r.title,grade:r.grade,phase:r.phase,field:r.field,source:e.source,editorialState:'draft',stimulus:r.stimulus,items,matrix,rubric:r.rubric,product:r.product,instructions:mode==='diagnostica'?'Recuperar saberes previos sin calificación oficial. Registrar evidencia y apoyos necesarios.':'Valorar avances durante el aprendizaje y acordar un siguiente paso.',scale:[{value:0,label:'Sin evidencia observable'},{value:1,label:'Evidencia parcial'},{value:2,label:'Evidencia suficiente'}],note:'Mismos ejercicios de referencia en ambos modos; no son formas paralelas equivalentes. Valoración humana, no calificación automática de texto.'};
}
export function listInstruments(){return resources.map(r=>({id:r.id,title:r.title,grade:r.grade,domain:r.domain,entryId:r.entryId,source:r.source}))}
function parseScores(input,ins){
 if(!input||!Array.isArray(input.scores)||input.scores.length!==ins.items.length||input.revision!==ins.revision)throw Error('Versión o valoraciones inválidas');
 const map=new Map();
 for(const row of input.scores){if(!row||!ins.items.some(i=>i.id===row.id)||map.has(row.id)||!(row.value===null||[0,1,2].includes(row.value)))throw Error('Valoración inválida');map.set(row.id,row.value)}
 return ins.items.map(i=>({id:i.id,value:map.get(i.id)}));
}
export function evaluate(input){
 const ins=instrument(input.resourceId,input.mode),r=lookup(input.resourceId),scores=parseScores(input,ins);
 if(typeof input.code!=='string'||!/^QA-[A-Za-z0-9_-]{1,12}$/.test(input.code))throw Error('Solo códigos sintéticos QA');
 const matrix=ins.matrix.map(m=>{
  const observed=scores.filter(s=>m.items.includes(s.id)&&s.value!==null),earned=observed.reduce((a,s)=>a+s.value,0),maxObserved=observed.length*2,complete=observed.length===m.items.length;
  const percent=maxObserved?round(earned/maxObserved*100):null;
  return {...m,observed:observed.length,earned,maxObserved,percent,complete,feedback:!complete?'Completar la observación antes de interpretar el criterio.':percent===100?'Evidencia suficiente en los ejercicios observados; proponer un reto.':percent>=50?'Evidencia parcial: modelar una estrategia y comprobar nuevamente.':'Priorizar apoyo explícito y recoger nueva evidencia.',next:complete?(percent===100?r.challenge:r.support):'Registrar evidencia pendiente.'};
 });
 const observed=scores.filter(s=>s.value!==null),earned=observed.reduce((a,s)=>a+s.value,0),complete=observed.length===ins.items.length;
 return {code:input.code,resourceId:ins.resourceId,mode:ins.mode,revision:ins.revision,scores,complete,observed:observed.length,total:ins.items.length,earned,maxObserved:observed.length*2,percent:complete?round(earned/(ins.items.length*2)*100):null,matrix,note:'Resultado descriptivo de tres ejercicios; no diagnóstico clínico, acreditación ni decisión automática.'};
}
export function groupSummary(input){
 const ins=instrument(input.resourceId,input.mode);
 if(!Array.isArray(input.records)||input.records.length>60)throw Error('Máximo 60 registros QA');
 const seen=new Set(),records=input.records.map(r=>{if(!r||seen.has(r.code))throw Error('Código duplicado');seen.add(r.code);return evaluate({...r,resourceId:ins.resourceId,mode:ins.mode})});
 const complete=records.filter(r=>r.complete);
 return {revision:ins.revision,count:records.length,complete:complete.length,pending:records.length-complete.length,mean:complete.length?round(complete.reduce((a,r)=>a+r.percent,0)/complete.length):null,criteria:ins.matrix.map(m=>{
  const rows=records.map(r=>r.matrix.find(x=>x.skill===m.skill)).filter(r=>r.complete);return {skill:m.skill,label:m.label,complete:rows.length,mean:rows.length?round(rows.reduce((a,r)=>a+r.percent,0)/rows.length):null};}),records};
}
const line=t=>new Paragraph({text:t,spacing:{after:120}});
function doc(title,body){return Packer.toBuffer(new Document({creator:'MentorIA',title,sections:[{children:[new Paragraph({text:'MENTORIA · ADVANCED EVALUATION STUDIO',heading:HeadingLevel.HEADING_2}),new Paragraph({text:title,heading:HeadingLevel.TITLE}),...body]}]}))}
function table(rows){return new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:rows.map((row,i)=>new TableRow({tableHeader:i===0,children:row.map(t=>new TableCell({children:[line(String(t))]}))}))})}
export async function assessmentZip(input){
 const ins=instrument(input.resourceId,input.mode),r=lookup(ins.resourceId);
 const trace=[line('Grado '+ins.grade+' · '+ins.mode+' · '+ins.revision.slice(0,12)),line(ins.source),line('Material original en borrador. Referencia temática, sin aval SEP.')];
 const student=await doc('Instrumento · '+ins.title,[...trace,line(ins.instructions),line(ins.stimulus),...ins.items.flatMap((q,i)=>[line((i+1)+'. '+q.prompt),line('Respuesta: __________________________________________'),line('____________________________________________________')])]);
 const teacher=await doc('Guía docente · '+ins.title,[...trace,line('Clave docente — no entregar al alumnado'),...r.questions.flatMap((q,i)=>[line((i+1)+'. '+q.answer),line(q.reason),line('0: sin evidencia; 1: parcial; 2: suficiente. Valorar procedimiento y contexto.')]),line('Apoyo: '+r.support),line('Reto: '+r.challenge)]);
 const matrix=await doc('Matriz de especificaciones · '+ins.title,[...trace,table([['Criterio','Reactivos','Puntos posibles'],...ins.matrix.map(m=>[m.label,m.items.join(', '),m.max])]),line('Total: '+ins.items.length*2+' puntos posibles. No representa cobertura curricular exhaustiva.')]);
 const rubric=await doc('Rúbrica analítica · '+ins.title,[...trace,line(ins.product),table([['Criterio','Peso','4 · Autónomo','3 · Logrado','2 · En desarrollo','1 · Inicial'],...ins.rubric.map(c=>[c.label,c.weight+'%',...c.levels])]),line('Instrumento de valoración del producto, independiente de los puntos de las tres preguntas.')]);
 return zipSync({'01-instrumento.docx':new Uint8Array(student),'02-guia-docente.docx':new Uint8Array(teacher),'03-matriz.docx':new Uint8Array(matrix),'04-rubrica.docx':new Uint8Array(rubric),'00-manifiesto.json':strToU8(JSON.stringify(ins,null,2))},{level:0});
}
