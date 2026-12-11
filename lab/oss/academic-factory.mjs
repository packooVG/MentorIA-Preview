import {createHash} from 'node:crypto';
import {reviewFingerprint} from './academic-excellence.mjs';
export const REVISION='nem-2022-ref-2024-v1.1.0';
// Original grade-specific tasks; sources are anchors, never verbatim PDA.
const primary={
 '1':{literacy:['Lectura de señales','Relacionar mensajes breves con su propósito y con las palabras escuchadas.','Leer con apoyo tres señales ficticias: “Agua aquí”, “Pasa despacio”, “Guarda el papel”. Asociar cada mensaje con un dibujo y explicar su uso.','Tres pares texto-dibujo explicados.',24],math:['Colecciones y números','Contar y comparar colecciones pequeñas utilizando objetos y registros escritos.','Organizar 8, 12 y 17 fichas de papel; dibujar cada colección, escribir su cantidad y ordenar las tres.','Registro de conteo y orden.',45]},
 '2':{literacy:['Lectura y conversación','Releer textos breves para explicar una decisión de un personaje.','Leer el relato original: “Nora encontró una caja de semillas. Guardó dos para su jardín y prestó las demás al grupo”. Explicar qué hizo Nora y localizar una frase que lo sustente.','Comentario con evidencia textual.',24],math:['Unidades, decenas y centenas','Representar y comparar números de tres cifras mediante agrupaciones.','Construir 138 y 183 con tarjetas de centenas, decenas y unidades; explicar qué cambia al intercambiar dos cifras.','Representaciones y comparación.',45]},
 '3':{literacy:['Narración causal','Organizar hechos y explicar qué provoca un cambio en una historia.','Crear una historia de tres escenas sobre un huerto ficticio que pierde agua y recibe una solución; señalar causa y consecuencia.','Relato con relación causal.',24],math:['Fracciones en repartos','Representar partes de una unidad mediante mitades, cuartos y octavos.','Recortar tres rectángulos iguales de papel y dividirlos en 2, 4 y 8 partes; mostrar dos formas de representar media unidad.','Modelos de fracciones y equivalencia.',48]},
 '4':{literacy:['Descripción de procesos','Explicar un proceso usando secuencia clara y vocabulario preciso.','Construir un molino de papel sin puntas ni herramientas peligrosas; redactar instrucciones que otra pareja pueda seguir.','Instrucciones revisadas.',24],math:['Medidas decimales','Representar y comparar décimos y centésimos usando cuadrículas.','Colorear 0.35 y 0.53 de dos cuadrículas de 100 celdas; explicar cuál es mayor y por qué.','Dos modelos y comparación.',48]},
 '5':{literacy:['Preguntas informativas','Seleccionar información pertinente para responder una pregunta.','Leer dos fichas originales sobre sombra y temperatura: una indica 28 °C al sol y otra 23 °C bajo sombra en un caso simulado; formular una pregunta y redactar un párrafo sin generalizar.','Párrafo con pregunta y datos.',24],math:['Fracciones equivalentes','Comparar fracciones por medio de equivalencias y modelos.','Diseñar tiras de igual longitud para 3/4 y 5/8; expresarlas con denominador común y justificar el orden.','Modelo, equivalencia y justificación.',49]},
 '6':{literacy:['Síntesis de fuentes','Relacionar datos de dos textos y registrar su procedencia.','Comparar dos fichas originales de una biblioteca ficticia: una registra 35 préstamos y otra describe una campaña de lectura; distinguir datos y propuestas y redactar una síntesis con etiquetas de fuente A y B.','Síntesis con procedencia.',24],math:['Decimales y operaciones','Resolver y comprobar sumas y restas de cantidades decimales.','En una feria ficticia, calcular cuánto queda de $100 después de gastar $23.75 y $18.50; comprobar el resultado con la operación inversa.','Cálculo, resultado y comprobación.',49]}
};
const steps=[
 ['explorar','Exploración','Identificar conocimientos previos','Antes de resolver, representa lo que sabes mediante un dibujo o ejemplo. Señala qué información necesitas.','Registro inicial con pregunta propia.'],
 ['modelar','Modelado','Representar una estrategia','Elabora un modelo visible, señala sus partes y explica cómo se relacionan con la tarea.','Modelo anotado y explicación.'],
 ['practicar','Práctica guiada','Aplicar una estrategia con apoyo','Resuelve una parte con el docente; completa otra de manera individual y explica un paso.','Solución parcial guiada y parte autónoma.'],
 ['comparar','Comparación','Contrastar estrategias y resultados','Produce dos posibles respuestas o representaciones; compara qué cambia y qué permanece.','Cuadro de semejanzas y diferencias.'],
 ['verificar','Verificación','Detectar y corregir errores','Revisa una primera respuesta, localiza una inconsistencia o un punto débil y justifica una corrección.','Borrador y versión corregida.'],
 ['transferir','Transferencia','Aplicar lo aprendido en otro contexto','Inventa un caso nuevo conservando el mismo propósito; resuélvelo y explica qué estrategia reutilizaste.','Caso original resuelto.'],
 ['comunicar','Comunicación','Explicar y argumentar el resultado','Prepara una explicación breve para otra pareja; escucha una pregunta y mejora tu respuesta.','Producto final y respuesta a una pregunta.']
];
const applications=[
 ['observacion','Observación dirigida','Registrar evidencia concreta','Observa dos ejemplos de la tarea; señala una característica relevante en cada uno y explica tu elección.','Registro de dos observaciones.'],
 ['clasificacion','Clasificación','Organizar información con un criterio','Construye tarjetas de ejemplos y no ejemplos de la tarea; agrúpalas y justifica la regla de clasificación.','Tarjetas clasificadas y criterio.'],
 ['decision','Decisión razonada','Elegir entre alternativas','Plantea dos maneras de abordar la tarea; elige una considerando recursos y propósito, y explica por qué.','Elección con argumento.'],
 ['revision','Revisión entre pares','Mejorar un producto a partir de evidencia','Intercambia un producto con otra pareja; identifica un logro y una mejora concreta, y revisa el producto.','Versión inicial y revisada.'],
 ['acuerdos','Acuerdos de trabajo','Planear un proceso cooperativo','Distribuye tres responsabilidades para resolver la tarea, registra un acuerdo y evalúa si se cumplió.','Plan de roles y registro de cumplimiento.'],
 ['registro','Registro de proceso','Documentar pasos y cambios','Registra tres momentos del trabajo mediante dibujos o frases; indica qué cambió entre ellos.','Bitácora de tres momentos.'],
 ['reflexion','Reflexión final','Formular un siguiente paso','Elige una evidencia de tu trabajo, explica qué muestra y diseña un reto breve para continuar.','Evidencia seleccionada y siguiente reto.']
];
const isPrimary=e=>['3','4','5'].includes(e.phase);
const stamp=e=>({...e,version:REVISION,editorial:{state:'draft',sourceScope:'reference-anchor',humanReview:false,notes:'Revisar correspondencia curricular, pertinencia y calidad antes de publicación.'}});
export function expand(base,fields){
 const roots=base.map(e=>stamp({...e,origin:'v1-anchor',familyId:e.id,progression:{track:'base',step:0,previousId:null}}));
 const additions=[],extraContents=[];
 for(const e of [...roots].sort((a,b)=>Number(isPrimary(b))-Number(isPrimary(a)))){
  const p=isPrimary(e),i=fields.indexOf(e.field);
  const add=(anchor,patterns,track)=>{
   let prev=e.id;
   for(let k=0;k<patterns.length;k++){
    const [slug,title,goal,task,evidence]=patterns[k],id=e.id+'-'+track+'-'+slug;
    additions.push(stamp({...anchor,id,origin:'generated-variant',familyId:e.id,topic:anchor.topic+' · '+title,goal:goal+'. Propósito de referencia: '+anchor.goal,task:anchor.task+' '+task,evidence:anchor.evidence+' '+evidence,progression:{track,step:k+1,previousId:prev},status:'Variante original generada; revisión pedagógica pendiente'}));prev=id;
   }
  };
  add(e,p?steps:steps.slice(0,4),'secuencia');
  if(p){
   let a=e;
   if(i===0||i===1){
    const [topic,goal,task,evidence,page]=primary[e.grade][i===0?'literacy':'math'];
    const contentId=e.id+'-focus';
    const url=e.source.split('#')[0]+'#page='+page;
    a={...e,contentId,topic,goal,task,evidence,page,source:url,discipline:i===1?'Matemáticas':'Lectoescritura',reference:'SEP, Programa Sintético Fase '+e.phase+' (2024), p. '+page+'. Referencia temática para propuesta propia; no transcripción oficial.'};
    extraContents.push({id:contentId,phase:e.phase,field:e.field,discipline:a.discipline,topic,page,sourceId:e.sourceId,url,status:'Tema original MentorIA; referencia de página'});
   }
   add(a,applications,'aplicacion');
  }
 }
 return {entries:[...roots,...additions],extraContents};
}
const normalize=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const digest=s=>createHash('sha256').update(s).digest('hex');
export const fingerprint=e=>digest([e.goal,e.task,e.evidence].map(normalize).join('|'));
export function duplicateReport(entries){
 const seen=new Map(),exact=[],near=[];const signatures=entries.map(e=>({e,words:new Set(normalize(e.task+' '+e.evidence).split(' ').filter(x=>x.length>3))}));
 for(const e of entries){const hash=fingerprint(e);if(seen.has(hash))exact.push([seen.get(hash),e.id]);else seen.set(hash,e.id)}
 for(let i=0;i<signatures.length;i++)for(let j=i+1;j<signatures.length;j++){
  const a=signatures[i],b=signatures[j];if(a.e.phase!==b.e.phase||a.e.grade!==b.e.grade||a.e.field!==b.e.field)continue;
  let overlap=0;for(const w of a.words)if(b.words.has(w))overlap++;const score=overlap/(a.words.size+b.words.size-overlap||1);if(score>=.78)near.push({a:a.e.id,b:b.e.id,score:Math.round(score*1000)/1000});
 }
 return {exact,near,threshold:.78,scope:'Exacta: catálogo completo. Similitud léxica: mismo grado y campo. No certifica originalidad semántica.'};
}
export function coverage(entries,phases,fields){
 return Object.entries(phases).flatMap(([phase,p])=>p.grades.map(grade=>({phase,grade,level:p.level,fields:fields.map(field=>{const rows=entries.filter(e=>e.phase===phase&&e.grade===grade&&e.field===field);return {field,total:rows.length,draft:rows.filter(e=>e.editorial.state==='draft').length,approved:rows.filter(e=>e.editorial.state==='approved').length}})})));
}
// Pure editorial transition; no public mutation endpoint. Approval requires a human reviewer and evidence.
// A new content revision invalidates any approval by binding it to the hash.
export function review(entry,decision){
 if(!['needs_revision','approved','rejected'].includes(decision?.state)||typeof decision.reviewer!=='string'||!decision.reviewer.trim()||decision.reviewer.length>100||typeof decision.notes!=='string'||decision.notes.trim().length<20||decision.notes.length>2000||decision.fingerprint!==reviewFingerprint(entry)||decision.humanConfirmed!==true)throw Error('Revisión inválida');
 if(decision.state==='approved'&&(decision.sourceChecked!==true||decision.pedagogyChecked!==true||decision.rightsChecked!==true))throw Error('Faltan controles de aprobación');
 return {...entry,editorial:{state:decision.state,reviewer:decision.reviewer,notes:decision.notes,fingerprint:decision.fingerprint,humanReview:true,sourceChecked:!!decision.sourceChecked,pedagogyChecked:!!decision.pedagogyChecked,rightsChecked:!!decision.rightsChecked}};
}
