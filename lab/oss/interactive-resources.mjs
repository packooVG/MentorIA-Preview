import {getEntry,entries,VERSION} from './curriculum.mjs';
import {REV,bingo,shuffle} from './interactive-games.mjs';
import {Document,Packer,Paragraph,HeadingLevel,Table,TableRow,TableCell,WidthType,TextRun} from 'docx';
import {zipSync,strToU8} from 'fflate';
const clean=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u001f\uFFFE\uFFFF]/.test(v))throw Error('Texto inválido');return v.trim()};
export function classroomCatalog(){return entries.map(e=>({id:e.id,topic:e.topic,phase:e.phase,grade:e.grade,field:e.field,specialized:!!e.academic}))}
export function resource(input){
 const e=getEntry(input?.entryId);if(!e)throw Error('Referencia inválida');
 const r=e.academic;
 let cards=r?r.questions.map((q,i)=>({id:'c'+(i+1),front:q.prompt,back:q.answer})): [{id:'c1',front:'¿Qué vamos a aprender?',back:e.goal},{id:'c2',front:'¿Qué actividad realizaremos?',back:e.task},{id:'c3',front:'¿Qué evidencia mostraremos?',back:e.evidence}];
 if(input.cards!==undefined){if(!Array.isArray(input.cards)||input.cards.length<2||input.cards.length>12)throw Error('2 a 12 tarjetas');cards=input.cards.map((c,i)=>({id:'c'+(i+1),front:clean(c.front,500),back:clean(c.back,700)}));if(new Set(cards.map(c=>c.front.toLowerCase())).size!==cards.length||new Set(cards.map(c=>c.back.toLowerCase())).size!==cards.length)throw Error('Tarjetas ambiguas');}
 return {version:REV,curriculumVersion:VERSION,entryId:e.id,topic:e.topic,phase:e.phase,grade:e.grade,field:e.field,source:e.source,goal:e.goal,task:e.task,evidence:e.evidence,stimulus:r?.stimulus??'',cards,custom:input.cards!==undefined,editorialState:'draft',note:'Material original de laboratorio; referencia temática, no aval SEP. Tarjetas personalizadas no verificadas. Revisar antes de usar.'}
}
const p=t=>new Paragraph({text:String(t),spacing:{after:120}});
const table=rows=>new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:rows.map(row=>new TableRow({children:row.map(t=>new TableCell({children:[p(t)]}))}))});
function doc(title,r,children){return Packer.toBuffer(new Document({creator:'MentorIA',title,sections:[{children:[new Paragraph({text:'MENTORIA · INTERACTIVE CLASSROOM',heading:HeadingLevel.HEADING_2}),new Paragraph({text:title,heading:HeadingLevel.TITLE}),p(r.topic+' · Fase '+r.phase+' · Grado '+r.grade),p(r.source),p(r.note),...children]}]}))}
export async function resourceZip(input){
 const r=resource(input),files={};
 files['01-actividad.docx']=new Uint8Array(await doc('Actividad de aprendizaje',r,[p(r.goal),p(r.stimulus),p(r.task),...r.cards.flatMap((c,i)=>[p((i+1)+'. '+c.front),p('Respuesta: __________________________________')]),p('Evidencia: '+r.evidence)]));
 files['02-tarjetas.docx']=new Uint8Array(await doc('Tarjetas recortables · preguntas',r,[p('Recorta las celdas. La clave se entrega por separado.'),table(r.cards.map(c=>[c.id,c.front]))]));
 files['03-clave-docente.docx']=new Uint8Array(await doc('Clave docente · no entregar al alumnado',r,[table(r.cards.map(c=>[c.id,c.front,c.back]))]));
 const boards=Array.from({length:4},()=>bingo());files['04-bingo.docx']=new Uint8Array(await doc('Bingo numérico · 1 a 25',r,[p('Marcar únicamente números anunciados. Gana una línea horizontal, vertical o diagonal.'),...boards.flatMap((b,i)=>[p('Tablero '+(i+1)),table([b.slice(0,3),b.slice(3,6),b.slice(6,9)])])]));
 files['05-fracciones.docx']=new Uint8Array(await doc('Tiras de fracciones · unidad constante',r,[p('Colorea la mitad de cada tira. Compara las representaciones. Actividad matemática general; verificar pertinencia al grado y tema.'),...[2,4,6,8,10,12].flatMap(d=>[p('1 unidad dividida en '+d+' partes iguales'),table([Array(d).fill('□')])])]));
 const {cards,...trace}=r;files['00-manifiesto.json']=strToU8(JSON.stringify({...trace,cardCount:cards.length,files:Object.keys(files),bingoBoards:boards},null,2));
 return zipSync(files,{level:0});
}
