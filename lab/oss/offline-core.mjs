export const VERSION='offline-1.0.0';
export const resources=[
 ['r1','1','Lenguajes','Mensajes del aula','Escribe dos avisos breves que ayuden a cuidar los materiales.','Explica a quién va dirigido cada aviso.'],
 ['r2','2','Saberes y Pensamiento Científico','Agrupar fichas','Representa 34 fichas con grupos de diez y unidades sueltas.','Dibuja una segunda representación y comprueba el total.'],
 ['r3','3','Saberes y Pensamiento Científico','Tiras de papel','Divide dos tiras iguales en cuatro y ocho partes. Compara tres cuartos y seis octavos.','Explica la equivalencia sin cambiar la unidad.'],
 ['r4','4','Lenguajes','Instrucciones claras','Escribe instrucciones para construir una caja de papel.','Pide a una pareja que las siga y corrige un paso ambiguo.'],
 ['r5','5','Saberes y Pensamiento Científico','Registro de lluvia','Inventa tres mediciones de lluvia y represéntalas en una tabla.','Explica qué información se necesita para comparar semanas.'],
 ['r6','6','Lenguajes','Dos opiniones','Redacta dos opiniones diferentes sobre organizar una biblioteca de aula.','Distingue una razón de una afirmación y redacta una conclusión.']
].map(([id,grade,field,title,activity,evidence])=>({id,grade,field,title,activity,evidence,editorialState:'draft',source:'Propuesta original de laboratorio; referencia general al Plan de Estudio 2022, sin correspondencia PDA validada.'}));
export function validateDraft(v){
 if(!v||v.version!==1||!resources.some(r=>r.id===v.resourceId)||typeof v.title!=='string'||v.title.length>180||typeof v.notes!=='string'||v.notes.length>4000||!Number.isInteger(v.seconds)||v.seconds<1||v.seconds>3600||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v.title+v.notes))throw Error('Borrador inválido');
 return {version:1,resourceId:v.resourceId,title:v.title,notes:v.notes,seconds:v.seconds};
}
export const initial=()=>({version:1,resourceId:'r1',title:'',notes:'',seconds:60});
export function documentText(v){const d=validateDraft(v),r=resources.find(x=>x.id===d.resourceId);return ['MENTORIA · DOCENTE 360 · BORRADOR QA',d.title||r.title,'Primaria '+r.grade+'° · '+r.field,'Actividad: '+r.activity,'Evidencia: '+r.evidence,'Notas docentes: '+d.notes,r.source,'Versión: '+VERSION].join('\n\n')}
export function timerLeft(end,now){if(!Number.isFinite(end)||!Number.isFinite(now))throw Error('Tiempo inválido');return Math.max(0,Math.ceil((end-now)/1000))}
