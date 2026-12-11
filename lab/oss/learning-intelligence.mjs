import {validateGroup,summary} from './classroom.mjs';
import {evaluate} from './evaluation.mjs';
import {getEntry,VERSION} from './curriculum.mjs';
import {Document,Packer,Paragraph,HeadingLevel,Table,TableRow,TableCell,WidthType} from 'docx';
export const REV='learning-intelligence-v1.0.0';
const round=n=>Math.round(n*100)/100;
const mean=a=>a.length?round(a.reduce((s,v)=>s+v,0)/a.length):null;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const fail=()=>{throw Error('Contexto de seguimiento inválido')};
function compatible(a,b){return JSON.stringify(a.categories.map(c=>[c.id,c.label,c.weight]).sort((x,y)=>x[0].localeCompare(y[0])))===JSON.stringify(b.categories.map(c=>[c.id,c.label,c.weight]).sort((x,y)=>x[0].localeCompare(y[0])))}
export function dashboard(input){
 const g=validateGroup(input.group),p=g.periods.find(x=>x.id===input.periodId);
 if(!p||!date(input.asOf)||input.asOf<p.start)fail();
 const s=summary(g,p.id),ev=g.evidence.filter(e=>e.periodId===p.id),plans=g.plans.filter(x=>x.periodId===p.id);
 const assessments=ev.filter(e=>e.assessment).map(e=>({e,result:evaluate(e.assessment)}));
 const latest=new Map();for(const a of assessments){const k=a.e.code+'|'+a.result.revision;const old=latest.get(k);if(!old||a.e.date>old.e.date||(a.e.date===old.e.date&&a.e.id>old.e.id))latest.set(k,a);}
 const buckets=new Map();
 for(const {e,result:r} of latest.values()){
  const entry=getEntry(e.entryId);
  for(const c of r.matrix){
   const id=[r.revision,c.skill].join('|');
   if(!buckets.has(id))buckets.set(id,{id,entryId:e.entryId,topic:entry.topic,field:entry.field,source:entry.source,mode:r.mode,revision:r.revision,skill:c.skill,label:c.label,records:[]});
   buckets.get(id).records.push({code:e.code,complete:c.complete,percent:c.complete?c.percent:null,next:c.next});
  }
 }
 const criteria=[...buckets.values()].map(b=>{const complete=b.records.filter(r=>r.complete);return {...b,observed:b.records.length,complete:complete.length,pending:b.records.length-complete.length,withoutRecord:g.students.length-b.records.length,mean:mean(complete.map(r=>r.percent))}});
 const fields=[...new Set(ev.map(e=>getEntry(e.entryId).field))].map(field=>{const rows=ev.filter(e=>getEntry(e.entryId).field===field);return {field,evidence:rows.length,students:new Set(rows.map(e=>e.code)).size,topics:new Set(rows.map(e=>e.entryId)).size}});
 const interventions=plans.map(x=>({...x,overdue:x.status!=='cerrado'&&x.due<input.asOf}));
 const students=s.rows.map(r=>({...r,assessmentSnapshots:assessments.filter(a=>a.e.code===r.code).length,criteriaPending:criteria.filter(c=>c.records.some(x=>x.code===r.code&&!x.complete)).length,overduePlans:interventions.filter(x=>x.code===r.code&&x.overdue).length}));
 let comparison=null;
 if(input.comparePeriodId!==undefined&&input.comparePeriodId!==''){
  const prev=g.periods.find(x=>x.id===input.comparePeriodId);if(!prev||prev.end>=p.start)fail();
  const a=summary(g,prev.id),match=compatible(prev,p),pairs=match?s.rows.filter(r=>r.complete&&a.rows.find(x=>x.code===r.code)?.complete).map(r=>({code:r.code,before:a.rows.find(x=>x.code===r.code).weighted,after:r.weighted,delta:round(r.weighted-a.rows.find(x=>x.code===r.code).weighted)})):[];
  comparison={periodId:prev.id,label:prev.label,compatible:match,pairs,pairedCount:pairs.length,meanDelta:mean(pairs.map(r=>r.delta)),note:match?'Comparación descriptiva de notas completas de los mismos códigos y categorías/pesos iguales; no prueba progreso causal.':'Categorías o pesos diferentes: no se calcula variación de calificación.',previousAttendance:{rate:a.attendanceRate,observed:a.attendanceObserved,pending:a.attendancePending},currentAttendance:{rate:s.attendanceRate,observed:s.attendanceObserved,pending:s.attendancePending}};
 }
 return {version:REV,curriculumVersion:VERSION,groupId:g.id,grade:g.grade,period:p,asOf:input.asOf,students,criteria,fields,interventions,comparison,totals:{students:s.count,completeGrades:s.complete,meanGrade:s.mean,attendanceRate:s.attendanceRate,attendanceObserved:s.attendanceObserved,attendancePending:s.attendancePending,evidence:ev.length,assessments:assessments.length,withoutEvidence:students.filter(r=>!r.evidence).length,open:interventions.filter(x=>x.status!=='cerrado').length,closed:interventions.filter(x=>x.status==='cerrado').length,overdue:interventions.filter(x=>x.overdue).length},note:'Datos sintéticos. Fecha de referencia únicamente para vencimientos; todas las demás métricas usan los registros actuales del periodo, no una reconstrucción histórica. Una valoración por código y revisión: la de fecha más reciente, con desempate por ID. Padrón actual compartido entre periodos; no inferir altas/bajas históricas. Cada criterio se agrupa por revisión y modalidad, sin combinar instrumentos distintos. No es diagnóstico clínico, calificación oficial ni prueba de impacto.'};
}
const line=t=>new Paragraph({text:String(t),spacing:{after:100}});
const table=rows=>new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:rows.map((r,i)=>new TableRow({tableHeader:i===0,children:r.map(v=>new TableCell({children:[line(v??'—')]}))}))});
export async function dashboardReport(input){
 const d=dashboard(input),t=d.totals;
 const children=[line('MENTORIA · LEARNING INTELLIGENCE · DATOS QA'),new Paragraph({text:'Seguimiento de aprendizajes · '+d.groupId,heading:HeadingLevel.TITLE}),line(d.period.label+' · Corte '+d.asOf),line(d.note),line('Alumnos: '+t.students+' · Notas completas: '+t.completeGrades+' · Media: '+(t.meanGrade??'—')+' · Evidencias: '+t.evidence+' · Planes abiertos: '+t.open),new Paragraph({text:'Indicadores individuales',heading:HeadingLevel.HEADING_2}),table([['Código','Nota','Evidencias','Criterios pendientes','Planes abiertos','Vencidos'],...d.students.map(r=>[r.code,r.weighted,r.evidence,r.criteriaPending,r.openPlans,r.overduePlans])]),new Paragraph({text:'Indicadores curriculares',heading:HeadingLevel.HEADING_2})];
 for(const c of d.criteria)children.push(line(c.topic+' · '+c.mode+' · '+c.label+' · '+c.complete+'/'+c.observed+' completos · Media: '+(c.mean??'—')+'%'),line(c.source+' · '+c.revision));
 children.push(new Paragraph({text:'Intervenciones',heading:HeadingLevel.HEADING_2}),...d.interventions.map(x=>line(x.code+' · '+x.status+' · '+x.due+' · '+(x.overdue?'Vencido · ':'')+x.action)));
 if(d.comparison)children.push(line(d.comparison.note),line('Pares comparables: '+d.comparison.pairedCount+' · Diferencia media: '+(d.comparison.meanDelta??'—')));
 return Packer.toBuffer(new Document({creator:'MentorIA',sections:[{children}]}));
}
