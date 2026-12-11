import {createHash} from 'node:crypto';
import {REV,geometry,choices} from './scanner-pro-core.mjs';
const qa=v=>typeof v==='string'&&/^QA-[A-Za-z0-9_-]{1,12}$/.test(v);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function proTemplate(input){
 const {count,form,key}=input??{};geometry(count);
 if(!qa(form)||typeof key!=='string'||key.length!==count||!/^[ABCD]+$/.test(key))throw Error('Clave QA inválida');
 const revision=hash({version:REV,count,form,key});return {version:REV,count,form,key,revision,token:revision.slice(0,8)};
}
export function validateReview(input){
 const t=proTemplate(input.template);
 if(input.template.revision!==t.revision||input.template.token!==t.token||!qa(input.code)||input.confirmed!==true||!Array.isArray(input.rows)||input.rows.length!==t.count)throw Error('Revisión inválida');
 const rows=input.rows.map((r,i)=>{if(!r||r.row!==i+1||r.reviewed!==true||!Array.isArray(r.densities)||r.densities.length!==4||r.densities.some(v=>typeof v!=='number'||!Number.isFinite(v)||v<0||v>1)||!(r.final===null||choices.includes(r.final)))throw Error('Fila inválida');
 const strong=r.densities.map((v,i)=>v>=.65?i:-1).filter(i=>i>=0),weak=r.densities.some(v=>v>=.15&&v<.65),status=strong.length>1?'multiple':weak?'ambiguous':strong.length===1?'single':'blank',detected=status==='single'?choices[strong[0]]:null;
 if(r.status!==status||r.choice!==detected)throw Error('Detección inconsistente');
 const changed=status==='multiple'||status==='ambiguous'||r.final!==detected;
 if(changed&&(typeof r.reason!=='string'||r.reason.trim().length<3||r.reason.length>200))throw Error('Explica corrección');
 return {row:i+1,status,detected,densities:r.densities,final:r.final,reason:changed?r.reason.trim():''};
 });
 const answered=rows.filter(r=>r.final!==null).length,correct=rows.filter(r=>r.final===t.key[r.row-1]).length;
 return {template:t,code:input.code,rows,answered,correct,blank:t.count-answered,percent:Math.round(correct/t.count*10000)/100,confirmed:true,note:'Resultado de clave QA, no calificación escolar ni banco USICAMM. Revisión declarada, sin autenticación.'};
}
export function event(input){
 const review=validateReview(input.review),previous=input.previous;
 if(typeof previous!=='string'||!/^[a-f0-9]{64}$/.test(previous)||!Number.isInteger(input.sequence)||input.sequence<1||!['create','correction'].includes(input.action)||typeof input.at!=='string'||!Number.isFinite(Date.parse(input.at)))throw Error('Evento inválido');
 if(input.action==='correction'&&(typeof input.reason!=='string'||input.reason.trim().length<3||input.reason.length>200))throw Error('Motivo obligatorio');
 const payload={sequence:input.sequence,previous,at:input.at,action:input.action,reason:input.action==='correction'?input.reason.trim():'',review};return {...payload,hash:hash(payload)};
}
export function verifyChain(events){
 if(!Array.isArray(events)||events.length>500)throw Error('Historial inválido');let previous='0'.repeat(64);const seen=new Set();
 for(let i=0;i<events.length;i++){const {hash:h,...p}=events[i],id=p.review.template.revision+'|'+p.review.code;if(p.sequence!==i+1||p.previous!==previous||hash(p)!==h||(p.action==='create'?seen.has(id):!seen.has(id)))throw Error('Cadena inválida');seen.add(id);previous=h}
 return {count:events.length,head:previous};
}
