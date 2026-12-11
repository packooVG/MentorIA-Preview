import {getEntry,VERSION} from './curriculum.mjs';
import {reviewScan} from './scanner.mjs';
import {evaluate,instrument} from './evaluation.mjs';
import {Document,Packer,Paragraph,HeadingLevel,Table,TableRow,TableCell,WidthType} from 'docx';
export const REV='classroom-v1.0.0';
const fail=()=>{throw Error('Registro QA inválido')};
const check=(ok)=>{if(!ok)fail()};
const code=v=>typeof v==='string'&&/^QA-[A-Za-z0-9_-]{1,12}$/.test(v);
const key=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,24}$/.test(v);
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const short=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n&&!/[\u0000-\u001f\uFFFE\uFFFF]/.test(v);
const list=(a,max)=>{check(Array.isArray(a)&&a.length<=max);return a};
const unique=(rows,fn)=>{check(new Set(rows.map(fn)).size===rows.length)};
const round=n=>Math.round(n*100)/100;
const phases={'1':'3','2':'3','3':'4','4':'4','5':'5','6':'5'};
const validGrade=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=10&&Math.abs(v*100-Math.round(v*100))<1e-7;
export function validateGroup(raw){
 check(raw&&code(raw.id)&&typeof raw.grade==='string'&&Object.hasOwn(phases,raw.grade));
 const students=list(raw.students,60);check(students.every(code));unique(students,x=>x);
 const periods=list(raw.periods,6).map(p=>{check(p&&key(p.id)&&short(p.label,50)&&date(p.start)&&date(p.end)&&p.start<=p.end);const categories=list(p.categories,8).map(c=>{check(c&&key(c.id)&&short(c.label,50)&&Number.isInteger(c.weight)&&c.weight>0&&c.weight<=100);return {id:c.id,label:c.label,weight:c.weight}});check(categories.length>0&&categories.reduce((a,c)=>a+c.weight,0)===100);unique(categories,c=>c.id);return {id:p.id,label:p.label,start:p.start,end:p.end,categories}});
 unique(periods,p=>p.id);for(let i=0;i<periods.length;i++)for(let j=i+1;j<periods.length;j++)check(periods[i].end<periods[j].start||periods[j].end<periods[i].start);
 const period=id=>periods.find(p=>p.id===id);
 const belongs=(r)=>r&&students.includes(r.code)&&period(r.periodId);
 const attendance=list(raw.attendance,12000).map(r=>{check(belongs(r)&&date(r.date)&&r.date>=period(r.periodId).start&&r.date<=period(r.periodId).end&&['P','A','R','J'].includes(r.status));return {periodId:r.periodId,code:r.code,date:r.date,status:r.status}});
 unique(attendance,r=>[r.periodId,r.code,r.date].join('|'));
 const grades=list(raw.grades,2880).map(r=>{check(belongs(r)&&period(r.periodId).categories.some(c=>c.id===r.categoryId)&&validGrade(r.value));return {periodId:r.periodId,code:r.code,categoryId:r.categoryId,value:r.value}});
 unique(grades,r=>[r.periodId,r.code,r.categoryId].join('|'));
 const evidence=list(raw.evidence,1200).map(r=>{check(belongs(r)&&key(r.id)&&date(r.date)&&r.date>=period(r.periodId).start&&r.date<=period(r.periodId).end&&['observacion','producto','evaluacion'].includes(r.kind)&&short(r.note,400));const e=getEntry(r.entryId);check(e&&e.phase===phases[raw.grade]&&e.grade===raw.grade);let assessment=null;if(r.kind==='evaluacion'){check(r.assessment&&e.academic&&r.assessment.resourceId===e.academic.id&&r.assessment.code===r.code);const result=evaluate(r.assessment);assessment={resourceId:result.resourceId,mode:result.mode,revision:result.revision,code:result.code,scores:result.scores};if(r.assessment.omr){const o=r.assessment.omr,validated=reviewScan({...assessment,kind:o.kind,token:o.token,confirmed:o.confirmed,rows:o.rows.map(x=>({...x,reviewed:true}))});check(JSON.stringify(validated.result.scores)===JSON.stringify(assessment.scores));assessment.omr=validated.omr;}}else check(!r.assessment);return {id:r.id,periodId:r.periodId,code:r.code,date:r.date,kind:r.kind,note:r.note,entryId:e.id,assessment}});
 unique(evidence,r=>r.id);
 const plans=list(raw.plans,600).map(r=>{check(belongs(r)&&key(r.id)&&short(r.action,500)&&date(r.due)&&r.due>=period(r.periodId).start&&r.due<=period(r.periodId).end&&['pendiente','en_proceso','cerrado'].includes(r.status));const e=evidence.find(e=>e.id===r.evidenceId);check(e&&e.code===r.code&&e.periodId===r.periodId);return {id:r.id,periodId:r.periodId,code:r.code,evidenceId:r.evidenceId,action:r.action,due:r.due,status:r.status}});
 unique(plans,r=>r.id);
 return {id:raw.id,grade:raw.grade,students:[...students],periods,attendance,grades,evidence,plans};
}
export function summary(raw,periodId){
 const g=validateGroup(raw),p=g.periods.find(p=>p.id===periodId);check(p);
 const dates=[...new Set(g.attendance.filter(a=>a.periodId===p.id).map(a=>a.date))].sort();
 const rows=g.students.map(code=>{
  const a=g.attendance.filter(a=>a.periodId===p.id&&a.code===code),counts=Object.fromEntries(['P','A','R','J'].map(k=>[k,a.filter(x=>x.status===k).length]));
  const vals=p.categories.map(c=>({id:c.id,value:g.grades.find(x=>x.periodId===p.id&&x.code===code&&x.categoryId===c.id)?.value??null,weight:c.weight}));
  const complete=vals.every(v=>v.value!==null),ev=g.evidence.filter(e=>e.periodId===p.id&&e.code===code),plans=g.plans.filter(r=>r.periodId===p.id&&r.code===code);
  return {code,attendance:{...counts,observed:a.length,pending:dates.length-a.length,rate:a.length?round((counts.P+counts.R)/a.length*100):null},grades:vals,complete,weighted:complete?round(vals.reduce((n,v)=>n+v.value*v.weight/100,0)):null,evidence:ev.length,plans:plans.length,openPlans:plans.filter(x=>x.status!=='cerrado').length};
 });
 const complete=rows.filter(r=>r.complete),observed=rows.reduce((n,r)=>n+r.attendance.observed,0);
 return {groupId:g.id,grade:g.grade,period:p,dates,rows,count:rows.length,complete:complete.length,mean:complete.length?round(complete.reduce((n,r)=>n+r.weighted,0)/complete.length):null,attendanceRate:observed?round(rows.reduce((n,r)=>n+r.attendance.P+r.attendance.R,0)/observed*100):null,attendanceObserved:observed,attendancePending:rows.length*dates.length-observed,note:'Promedio ponderado solo con categorías completas. Asistencia = presentes y retardos / registros observados; justificaciones se muestran aparte. No es boleta oficial.'};
}
export function reinforce(raw,evidenceId){
 const g=validateGroup(raw),e=g.evidence.find(e=>e.id===evidenceId);check(e);
 if(!e.assessment)return {action:'Revisar la evidencia y acordar una actividad de apoyo con el docente.',criteria:[]};
 const result=evaluate(e.assessment),criteria=result.matrix.filter(c=>!c.complete||c.percent<100).map(c=>({skill:c.skill,label:c.label,feedback:c.feedback,next:c.next}));
 return {action:criteria.length?criteria.map(c=>c.label+': '+c.next).join(' ').slice(0,500):'Proponer un reto de transferencia y recoger nueva evidencia.',criteria};
}
export function evalImport(raw,periodId,dateValue,record){
 const g=validateGroup(raw),ins=instrument(record.resourceId,record.mode);
 check(g.students.includes(record.code)&&ins.grade===g.grade&&record.revision===ins.revision);
 const result=evaluate(record);
 const e={id:'pending',periodId,code:record.code,date:dateValue,kind:'evaluacion',entryId:ins.entryId,note:'Valoración '+ins.mode+' importada; '+result.observed+'/'+result.total+' observaciones. No es calificación.'+(record.omr?' Origen: OMR revisado.':''),assessment:record};
 const existing=g.evidence.find(x=>x.periodId===periodId&&x.code===record.code&&x.assessment?.revision===record.revision);
 if(existing)e.id=existing.id;else{let n=g.evidence.length+1;while(g.evidence.some(x=>x.id==='import-'+n))n++;e.id='import-'+n}
 return validateGroup({...g,evidence:[...g.evidence.filter(x=>x.id!==e.id),e]});
}
const line=t=>new Paragraph({text:String(t),spacing:{after:100}});
const table=rows=>new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:rows.map((r,i)=>new TableRow({tableHeader:i===0,children:r.map(v=>new TableCell({children:[line(v??'—')]}))}))});
export async function report(raw,periodId){
 const g=validateGroup(raw),s=summary(g,periodId);
 const body=[line('MENTORIA · DOCENTE 360 · DATOS SINTÉTICOS'),new Paragraph({text:'Reporte de seguimiento · '+g.id,heading:HeadingLevel.TITLE}),line(s.period.label+' · '+s.period.start+' a '+s.period.end+' · Grado '+g.grade),line('Media completa: '+(s.mean??'—')+' / 10 · Asistencia observada: '+(s.attendanceRate??'—')+'%'),line(s.note),table([['Código','P','A','R','J','Pend.','Ponderado','Evidencias','Planes abiertos'],...s.rows.map(r=>[r.code,r.attendance.P,r.attendance.A,r.attendance.R,r.attendance.J,r.attendance.pending,r.weighted,r.evidence,r.openPlans])]),new Paragraph({text:'Ponderaciones',heading:HeadingLevel.HEADING_2}),...s.period.categories.map(c=>line(c.label+': '+c.weight+'%')),new Paragraph({text:'Evidencias y referencias curriculares',heading:HeadingLevel.HEADING_2})];
 for(const e of g.evidence.filter(e=>e.periodId===periodId)){const c=getEntry(e.entryId);body.push(line(e.code+' · '+e.date+' · '+e.kind+' · '+e.note),line(c.topic+' · '+c.source+' · '+VERSION+' · borrador'))}
 body.push(new Paragraph({text:'Planes de reforzamiento',heading:HeadingLevel.HEADING_2}));for(const p of g.plans.filter(p=>p.periodId===periodId))body.push(line(p.code+' · '+p.due+' · '+p.status+' · '+p.action));
 return Packer.toBuffer(new Document({creator:'MentorIA',sections:[{children:body}]}));
}
