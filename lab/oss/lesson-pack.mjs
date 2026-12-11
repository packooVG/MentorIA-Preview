import {Document,Packer,Paragraph,TextRun,HeadingLevel,Table,TableRow,TableCell,WidthType,AlignmentType,Header,Footer,PageNumber} from 'docx';
import {zipSync,strToU8} from 'fflate';
import {getEntry,validateAxes,VERSION} from './curriculum.mjs';
const SEP='https://educacionbasica.sep.gob.mx/wp-content/uploads/2024/06/Programa_Sintetico_Fase_3.pdf#page=24';
export const pilot=Object.freeze({id:'f3-leng-nombres',phase:'3',grade:'1',field:'Lenguajes',topic:'Mi nombre y las palabras del aula',goal:'Reconocer, escribir y comparar nombres en situaciones cotidianas del aula.',source:SEP,reference:'SEP, Programa Sintético Fase 3 (2024), p. 24. Objetivo propio de MentorIA inspirado en la referencia; no es transcripción oficial del PDA.',task:'Preparar etiquetas con nombres inventados, comparar sus letras y explicar una semejanza o diferencia.',evidence:'Etiqueta elaborada y comparación oral o escrita de dos nombres.',resources:'Tarjetas de cartulina, lápices y letras móviles.'});
const fields=['Lenguajes','Saberes y Pensamiento Científico','Ética, Naturaleza y Sociedades','De lo Humano y lo Comunitario'];
const grades={'2':['1','2','3'],'3':['1','2'],'4':['3','4'],'5':['5','6'],'6':['1','2','3']};
const methods=['Secuencia didáctica','Proyecto comunitario','Indagación','Aprendizaje basado en problemas'];
function txt(v,max,optional=false){if(typeof v!=='string'||v.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/.test(v)||(!optional&&!v.trim()))throw Error('Campo inválido');return v.trim()}
export function validate(raw){
 if(!raw||typeof raw!=='object')throw Error('Entrada inválida');
 const phase=txt(raw.phase,1),grade=txt(raw.grade,1),field=txt(raw.field,80),method=txt(raw.method,80);
 if(!grades[phase]?.includes(grade)||!fields.includes(field)||!methods.includes(method))throw Error('Combinación curricular inválida');
 if(typeof raw.minutes!=='number'||!Number.isInteger(raw.minutes)||raw.minutes<20||raw.minutes>180)throw Error('Duración: 20 a 180 minutos');
 const profile={phase,grade,field,method,minutes:raw.minutes,school:txt(raw.school??'',100,true),teacher:txt(raw.teacher??'',100,true),topic:txt(raw.topic,150),goal:txt(raw.goal,500),task:txt(raw.task,700),evidence:txt(raw.evidence,400),resources:txt(raw.resources??'',400,true),context:txt(raw.context??'',500,true)};
 if(raw.pilot===pilot.id){
  if(phase!==pilot.phase||grade!==pilot.grade||field!==pilot.field)throw Error('Referencia piloto no corresponde al grado');
  profile.source=SEP;profile.reference=pilot.reference;profile.sourceStatus=profile.goal===pilot.goal&&profile.topic===pilot.topic?'Referencia piloto contrastada; objetivo original':'Referencia piloto; adaptación docente no verificada';
 }else if(getEntry(raw.pilot)){
  const e=getEntry(raw.pilot);if(phase!==e.phase||grade!==e.grade||field!==e.field)throw Error('Referencia curricular incompatible');
  profile.source=e.source;profile.reference=e.reference;profile.curriculum={version:VERSION,entryId:e.id,contentId:e.contentId,sourceId:e.sourceId,page:e.page,discipline:e.discipline,origin:e.origin,progression:e.progression,editorialState:e.editorial.state,quality:e.quality?.tier??'base'};
  const unchanged=['topic','goal','task','evidence'].every(k=>profile[k]===e[k]);if(unchanged&&e.academic)profile.curriculum.resourceId=e.academic.id;
  profile.sourceStatus=unchanged?'Referencia de anclaje documental; borrador original pendiente de revisión pedagógica':'Referencia documental; adaptación docente no verificada';
 }else if(raw.pilot==='manual'){
  profile.source='';profile.reference=txt(raw.reference??'',400,true)||'Referencia curricular por completar';profile.sourceStatus='Referencia aportada por docente; sin verificación automática';
 }else throw Error('Selecciona el origen curricular');
 profile.axes=validateAxes(raw.axes??[]);
 if(!Array.isArray(raw.criteria)||raw.criteria.length<2||raw.criteria.length>6)throw Error('Se requieren 2 a 6 criterios');
 profile.criteria=raw.criteria.map(c=>{if(!c||!Number.isInteger(c.weight)||c.weight<1||c.weight>100)throw Error('Ponderación inválida');return {label:txt(c.label,160),weight:c.weight}});
 if(profile.criteria.reduce((s,c)=>s+c.weight,0)!==100||new Set(profile.criteria.map(c=>c.label.toLowerCase())).size!==profile.criteria.length)throw Error('Los criterios deben ser únicos y sumar 100%');
 return profile;
}
export function rubricScore(criteria,levels){if(!Array.isArray(levels)||levels.length!==criteria.length||levels.some(x=>!Number.isInteger(x)||x<1||x>4)||criteria.reduce((s,c)=>s+c.weight,0)!==100||criteria.some(c=>!Number.isInteger(c.weight)||c.weight<1))throw Error('Rúbrica inválida');return Math.round(criteria.reduce((s,c,i)=>s+c.weight*levels[i]/4,0)*100)/100}
const section=(heading,...lines)=>({heading,lines});
export function buildPack(raw){
 const p=validate(raw),a=Math.round(p.minutes*.2),z=a,d=p.minutes-a-z;
 const resource=p.curriculum?.resourceId?getEntry(p.curriculum.entryId).academic:null;
 const base=[section('Propósito',p.goal),section('Evidencia esperada',p.evidence)];
 const variants=[
 {id:'02-apoyos',title:'Actividad con apoyos',lines:['Preparar un modelo visible y leer las consignas en voz alta.','Dividir la tarea en pasos breves, con tarjetas o ejemplos concretos.',p.task,'Permitir una respuesta oral, escrita o manipulativa según necesidad; retirar gradualmente el apoyo.']},
 {id:'03-base',title:'Actividad de práctica',lines:['Recordar un ejemplo y acordar cómo registrar el resultado.',p.task,'Resolver en parejas y revisar el producto de forma individual.','Explicar una decisión y escuchar otra estrategia.']},
 {id:'04-reto',title:'Actividad de profundización',lines:['Resolver la tarea con mayor autonomía.',p.task,'Crear un ejemplo nuevo, justificarlo y contrastarlo con el de otra persona.','Revisar la evidencia e identificar qué podría mejorarse.']}
 ];
 const documents=[
 {id:'01-planeacion',title:'Planeación didáctica',sections:[...base,section('Contexto y recursos',p.context||'Contextualizar con el colectivo docente.',p.resources||'Seleccionar recursos disponibles.'),section('Inicio · '+a+' min','Explorar saberes previos mediante una situación cercana al grupo.'),section('Desarrollo · '+d+' min',p.task,'Observar el proceso y ofrecer apoyos ajustados.'),section('Cierre · '+z+' min','Compartir evidencias, contrastar respuestas y registrar una pregunta pendiente.'),section('Ejes y contextualización',p.axes.length?'Ejes seleccionados: '+p.axes.map(a=>a.label).join('; '):'Seleccionar ejes pertinentes en el contexto del grupo.','Explicitar cómo se relacionan con la tarea y evidencia; no son asociaciones obligatorias.'),section('Evaluación formativa',...p.criteria.map(c=>c.label+' ('+c.weight+'%)'),'Usar la rúbrica y registrar una acción de mejora.')]},
 ...variants.map(v=>({id:v.id,title:v.title,sections:[...base,section('Instrucciones',...v.lines),section('Recursos',p.resources||'Material disponible en el aula.'),section('Revisión',...p.criteria.map(c=>c.label))]})),
 {id:'05-rubrica',title:'Rúbrica ponderada',sections:[...base,section('Aplicación','Asignar un nivel de 1 a 4 por criterio. Resultado porcentual = suma de ponderación × nivel / 4. Los descriptores generales requieren adaptación docente.')],table:{heads:['Criterio','Peso','4 · Autónomo','3 · Logrado','2 · En desarrollo','1 · Inicial'],rows:p.criteria.map(c=>[c.label,c.weight+'%','Evidencia precisa y justificada, sin apoyo','Evidencia suficiente, con apoyo menor','Evidencia parcial, con guía','Evidencia incipiente, requiere acompañamiento'])}},
 {id:'06-cotejo',title:'Lista de cotejo',sections:[...base,section('Aplicación','Marcar una opción por indicador y anotar evidencia observable.')],table:{heads:['Indicador','Sí','En proceso','No observado','Observaciones'],rows:p.criteria.map(c=>[c.label,'☐','☐','☐',''])}},
 {id:'07-evaluacion',title:'Evaluación y retroalimentación',sections:[...base,section('Tarea de desempeño',p.task,'Explica una decisión tomada y revisa el resultado con un ejemplo.'),section('Criterios de valoración',...p.criteria.map(c=>c.label)),section('Retroalimentación','Fortaleza observada: __________________','Siguiente paso: __________________','Evidencia de avance: __________________')]},
 {id:'08-guia',title:'Guía docente y seguimiento',sections:[...base,section('Preparación',p.resources||'Preparar recursos pertinentes.','Confirmar la referencia curricular y adaptar las consignas.'),section('Durante la actividad','Usar apoyos según evidencia observada, sin etiquetar al alumnado.','Registrar observaciones con códigos ficticios únicamente en el laboratorio.'),section('Después de la actividad','Identificar criterios por reforzar y ajustar la próxima planeación.','Compartir retroalimentación descriptiva. No usar la puntuación como decisión automática.')]}
 ];
 if(resource){
  const find=id=>documents.find(d=>d.id===id);
  const worksheet=section(resource.domain==='math'?'Problema contextualizado':'Lectura original',resource.stimulus);
  const questions=section('Preguntas formativas',...resource.questions.map((q,i)=>(i+1)+'. '+q.prompt));
  for(const [id,extra] of [['02-apoyos',resource.support],['03-base',resource.product],['04-reto',resource.challenge]])find(id).sections.push(worksheet,questions,section('Actividad específica',extra));
  find('07-evaluacion').sections.push(worksheet,questions);
  find('08-guia').sections.push(section('Clave docente — no entregar al alumnado',...resource.questions.map((q,i)=>(i+1)+'. '+q.answer+' — '+q.reason)),section('Refuerzo y profundización',resource.support,resource.challenge));
  const rubric=find('05-rubrica');rubric.sections.push(section('Descriptores específicos','Se aplican a criterios originales coincidentes; criterios personalizados requieren adaptación.'));
  rubric.table.rows=rubric.table.rows.map(row=>{const c=resource.rubric.find(c=>c.label===row[0]);return c?[row[0],row[1],...c.levels]:row});
 }
 return {profile:p,documents,scoreExample:rubricScore(p.criteria,p.criteria.map(()=>4))};
}
function line(t){return new Paragraph({text:t,spacing:{after:120,line:280}})}
function table(spec){
 const cell=(t,head=false)=>new TableCell({shading:head?{fill:'321044'}:undefined,margins:{top:100,bottom:100,left:100,right:100},children:[new Paragraph({children:[new TextRun({text:t,bold:head,color:head?'FFFFFF':'321044',size:18})]})]});
 return new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:[new TableRow({tableHeader:true,children:spec.heads.map(t=>cell(t,true))}),...spec.rows.map(row=>new TableRow({children:row.map(t=>cell(t))}))]});
}
export async function exportDoc(pack,doc){
 const p=pack.profile,children=[new Paragraph({children:[new TextRun({text:'MENTORIA · DOCENTE 360',bold:true,color:'7139A4',size:20})]}),new Paragraph({text:doc.title,heading:HeadingLevel.TITLE}),new Paragraph({text:p.topic,heading:HeadingLevel.HEADING_2}),line('Fase '+p.phase+' · Grado '+p.grade+' · '+p.field),line('Metodología: '+p.method)];
 if(p.school)children.push(line('Escuela: '+p.school));if(p.teacher)children.push(line('Docente: '+p.teacher));
 for(const s of doc.sections){children.push(new Paragraph({text:s.heading,heading:HeadingLevel.HEADING_2,spacing:{before:220,after:100}}),...s.lines.map(line))}
 if(doc.table)children.push(table(doc.table));
 children.push(new Paragraph({text:'Trazabilidad curricular',heading:HeadingLevel.HEADING_2}),line(p.sourceStatus),line(p.reference));if(p.source)children.push(line(p.source));if(p.curriculum){children.push(line('Referencia MentorIA: '+p.curriculum.entryId+' · '+p.curriculum.version+(p.curriculum.discipline?' · '+p.curriculum.discipline:'')));children.push(line('Estado editorial: '+p.curriculum.editorialState+' · Secuencia '+p.curriculum.progression.track+' / paso '+p.curriculum.progression.step));}if(p.axes.length)children.push(line('Ejes seleccionados por el docente: '+p.axes.map(a=>a.label).join('; ')));
 children.push(line('Material original editable. Revisar pertinencia, accesibilidad y contexto antes de aplicar.'));
 return Packer.toBuffer(new Document({creator:'MentorIA',title:doc.title,sections:[{properties:{page:{margin:{top:1100,bottom:1000,left:1000,right:1000}}},headers:{default:new Header({children:[new Paragraph({alignment:AlignmentType.RIGHT,children:[new TextRun({text:'MentorIA | Material docente',color:'7139A4',size:18})]})]})},footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.RIGHT,children:[new TextRun({text:'Página ',size:18}),new TextRun({children:[PageNumber.CURRENT],size:18})]})]})},children}]}));
}
export async function exportZip(raw){
 const pack=buildPack(raw),files={};
 for(const doc of pack.documents)files[doc.id+'.docx']=new Uint8Array(await exportDoc(pack,doc));
 files['00-manifiesto.json']=strToU8(JSON.stringify({format:'mentoria-lesson-pack-v1',profile:pack.profile,documents:pack.documents.map(d=>({id:d.id,title:d.title,file:d.id+'.docx'})),rubric:{scale:[1,2,3,4],max:100},disclaimer:'Material original; verificar contexto y referencia. No documento oficial SEP.'},null,2));
 return zipSync(files,{level:0});
}
