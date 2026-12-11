import http from 'node:http';
import {proTemplate,event as proEvent,verifyChain} from './scanner-pro.mjs';
import {template,reviewScan} from './scanner.mjs';
import {classroomCatalog,resource,resourceZip} from './interactive-resources.mjs';
import {dashboard,dashboardReport} from './learning-intelligence.mjs';
import {pilot,buildPack,exportDoc,exportZip} from './lesson-pack.mjs';
import {validateGroup,summary as classSummary,reinforce,evalImport,report as classReport} from './classroom.mjs';
import {catalog,excellenceAudit} from './curriculum.mjs';
import {instrument,listInstruments,evaluate,groupSummary,assessmentZip} from './evaluation.mjs';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {Document,Packer,Paragraph,TextRun,HeadingLevel,Table,TableRow,TableCell,WidthType,AlignmentType} from 'docx';
import {createTable,getCoreRowModel,getSortedRowModel} from '@tanstack/react-table';
const base=new URL('./',import.meta.url);
const types=new Set(['Planeación','Rúbrica','Lista de cotejo','Actividad','Guía de evaluación','Informe','Comunicado']);
const clean=(v,max)=>{if(typeof v!=='string'||v.trim().length===0||v.length>max||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v))throw Error('Campo inválido');return v.trim()};
export async function word(input){
 const kind=clean(input.kind,40),title=clean(input.title,180),text=clean(input.text,20000);
 if(!types.has(kind))throw Error('Instrumento no admitido');
 const children=[new Paragraph({children:[new TextRun({text:'MENTORIA · DOCENTE 360',bold:true,color:'7139A4',size:20})]}),new Paragraph({text:title,heading:HeadingLevel.TITLE}),new Paragraph({text:kind,heading:HeadingLevel.HEADING_2})];
 if(kind==='Rúbrica'||kind==='Lista de cotejo'){
  const rows=text.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,100);const heads=kind==='Rúbrica'?['Criterio','4 · Autónomo','3 · Logrado','2 · En proceso','1 · Inicial']:['Indicador','Sí','En proceso','No observado'];
  const cell=t=>new TableCell({children:[new Paragraph({text:t})]});
  children.push(new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:[new TableRow({tableHeader:true,children:heads.map(cell)}),...rows.map(t=>new TableRow({children:[cell(t),...heads.slice(1).map(()=>cell(' '))]}))]}));
 }else for(const line of text.split('\n'))children.push(new Paragraph({text:line,spacing:{after:100}}));
 children.push(new Paragraph({text:'Material editable · Revisar pertinencia curricular y contexto antes de aplicar.',spacing:{before:240}}));
 return Packer.toBuffer(new Document({creator:'MentorIA',title,sections:[{properties:{page:{margin:{top:1000,bottom:1000,left:1000,right:1000}}},children}]}));
}
export function sortRows(input){
 if(!Array.isArray(input.rows)||input.rows.length>60||!['code','average'].includes(input.key)||typeof input.desc!=='boolean')throw Error('Solicitud inválida');
 const codes=new Set();const rows=input.rows.map(r=>{
  if(!r||typeof r.code!=='string'||!/^QA-[A-Za-z0-9_-]{1,12}$/.test(r.code)||codes.has(r.code)||!Array.isArray(r.scores)||r.scores.length!==3||r.scores.some(n=>n!==null&&(typeof n!=='number'||!Number.isFinite(n)||n<0||n>10)))throw Error('Solo registros ficticios QA válidos');
  codes.add(r.code);const s=r.scores.filter(n=>n!==null);return {code:r.code,scores:r.scores,average:s.length?Math.round(s.reduce((a,b)=>a+b,0)/s.length*100)/100:null};
 });
 const table=createTable({data:rows,columns:[{accessorKey:'code'},{accessorKey:'average',accessorFn:r=>r.average??undefined,sortUndefined:'last'}],state:{sorting:[{id:input.key,desc:input.desc}]},onStateChange:()=>{},renderFallbackValue:null,getCoreRowModel:getCoreRowModel(),getSortedRowModel:getSortedRowModel()});
 return table.getSortedRowModel().rows.map(r=>r.original);
}
async function body(req){if(!String(req.headers['content-type']).startsWith('application/json'))throw Error('JSON requerido');let chunks=[],n=0;for await(const c of req){n+=c.length;if(n>(req.url==='/pro-verify'?12000000:(req.url.startsWith('/class-')||req.url.startsWith('/learning-'))?3000000:64000))throw Error('Solicitud demasiado grande');chunks.push(c)}return JSON.parse(Buffer.concat(chunks).toString('utf8'))}
export function studioServer(){return http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
 const host=req.headers.host;if(!/^127\.0\.0\.1:\d+$/.test(host??'')){res.writeHead(403).end();return}
 try{
  const routes={'/':['studio.html','text/html; charset=utf-8'],'/app.mjs':['studio-client.mjs','text/javascript; charset=utf-8'],'/style.css':['studio.css','text/css'],'/dexie.js':['node_modules/dexie/dist/dexie.js','text/javascript; charset=utf-8'],'/pack':['pack.html','text/html; charset=utf-8'],'/pack-client.mjs':['pack-client.mjs','text/javascript; charset=utf-8'],'/evaluation':['evaluation.html','text/html; charset=utf-8'],'/evaluation-client.mjs':['evaluation-client.mjs','text/javascript; charset=utf-8'],'/classroom':['classroom.html','text/html; charset=utf-8'],'/classroom-client.mjs':['classroom-client.mjs','text/javascript; charset=utf-8'],'/learning':['learning.html','text/html; charset=utf-8'],'/learning-client.mjs':['learning-client.mjs','text/javascript; charset=utf-8'],'/interactive':['interactive.html','text/html; charset=utf-8'],'/interactive-client.mjs':['interactive-client.mjs','text/javascript; charset=utf-8'],'/interactive-games.mjs':['interactive-games.mjs','text/javascript; charset=utf-8'],'/scanner':['scanner.html','text/html; charset=utf-8'],'/scanner-client.mjs':['scanner-client.mjs','text/javascript; charset=utf-8'],'/omr-core.mjs':['omr-core.mjs','text/javascript; charset=utf-8'],'/scanner-pro':['scanner-pro.html','text/html; charset=utf-8'],'/scanner-pro-client.mjs':['scanner-pro-client.mjs','text/javascript; charset=utf-8'],'/scanner-pro-core.mjs':['scanner-pro-core.mjs','text/javascript; charset=utf-8'],'/offline/':['offline.html','text/html; charset=utf-8'],'/offline/client.mjs':['offline-client.mjs','text/javascript; charset=utf-8'],'/offline/core.mjs':['offline-core.mjs','text/javascript; charset=utf-8'],'/offline/style.css':['offline.css','text/css; charset=utf-8'],'/offline/manifest.webmanifest':['offline-manifest.webmanifest','application/manifest+json'],'/offline/icon.svg':['offline-icon.svg','image/svg+xml'],'/offline/sw.js':['offline-sw.js','text/javascript; charset=utf-8']};
  const routePath=req.url.split('?')[0];
  if(req.method==='GET'&&Object.hasOwn(routes,routePath)){const [file,mime]=routes[routePath];if(routePath.startsWith('/offline/')){res.setHeader('X-MentorIA-Public','1');res.setHeader('X-MentorIA-Offline-Version','offline-1.0.1');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");}res.writeHead(200,{'Content-Type':mime});res.end(await readFile(new URL(file,base)));return}
  if(req.method==='GET'&&req.url==='/interactive-catalog'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(classroomCatalog()));return;}
  if(req.method==='GET'&&req.url==='/eval-list'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(listInstruments()));return;}
  if(req.method==='GET'&&req.url==='/academic-audit'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(excellenceAudit));return;}
  if(req.method==='GET'&&req.url==='/curriculum'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(catalog()));return;}
  if(req.method==='GET'&&req.url==='/pack-pilot'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(pilot));return;}
  if(req.method==='POST'&&['/word','/sort','/pack-preview','/pack-doc','/pack-zip','/eval-instrument','/eval-score','/eval-group','/eval-zip','/class-validate','/class-summary','/class-reinforce','/class-import','/class-report','/learning-summary','/learning-report','/interactive-resource','/interactive-zip','/scan-template','/scan-review','/pro-template','/pro-event','/pro-verify'].includes(req.url)){
   if(req.headers.origin!=='http://'+host){res.writeHead(403).end();return}
   const input=await body(req);
   if(req.url.startsWith('/pro-')){const result=req.url==='/pro-template'?proTemplate(input):req.url==='/pro-event'?proEvent(input):verifyChain(input.events);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));}
   else if(req.url==='/scan-template'||req.url==='/scan-review'){const result=req.url==='/scan-template'?template(input):reviewScan(input);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));}
   else if(req.url==='/interactive-resource'){const result=resource(input);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));}
   else if(req.url==='/interactive-zip'){const bytes=await resourceZip(input);res.writeHead(200,{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="MentorIA-recursos.zip"'}).end(bytes);}
   else if(req.url==='/learning-summary'){const result=dashboard(input);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));}
   else if(req.url==='/learning-report'){const bytes=await dashboardReport(input);res.writeHead(200,{'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':'attachment; filename="MentorIA-learning-QA.docx"'}).end(bytes);}
   else if(req.url==='/class-report'){const bytes=await classReport(input.group,input.periodId);res.writeHead(200,{'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':'attachment; filename="MentorIA-classroom-QA.docx"'}).end(bytes);}
   else if(req.url.startsWith('/class-')){const result=req.url==='/class-validate'?validateGroup(input):req.url==='/class-summary'?classSummary(input.group,input.periodId):req.url==='/class-reinforce'?reinforce(input.group,input.evidenceId):evalImport(input.group,input.periodId,input.date,input.record);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));}
   else if(req.url==='/eval-instrument'||req.url==='/eval-score'||req.url==='/eval-group'){const result=req.url==='/eval-instrument'?instrument(input.resourceId,input.mode):req.url==='/eval-score'?evaluate(input):groupSummary(input);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));}
   else if(req.url==='/eval-zip'){const bytes=await assessmentZip(input);res.writeHead(200,{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="MentorIA-evaluacion.zip"'}).end(bytes);}
   else if(req.url==='/word'){const bytes=await word(input);res.writeHead(200,{'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':'attachment; filename="MentorIA-material.docx"'}).end(bytes)}
   else if(req.url==='/sort'){const result=sortRows(input);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));}
   else if(req.url==='/pack-preview'){const result=buildPack(input);res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result));}
   else if(req.url==='/pack-doc'){const p=buildPack(input.input),d=p.documents.find(x=>x.id===input.id);if(!d)throw Error('Documento inválido');const bytes=await exportDoc(p,d);res.writeHead(200,{'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':'attachment; filename="MentorIA-documento.docx"'}).end(bytes);}
   else if(req.url==='/pack-zip'){const bytes=await exportZip(input);res.writeHead(200,{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="MentorIA-lesson-pack.zip"'}).end(bytes);}
   return;
  }
  res.writeHead(404).end();
 }catch{if(!res.headersSent)res.writeHead(400,{'Content-Type':'application/json'});res.end('{"error":"Solicitud inválida o material no procesado"}')}
})}
if(process.argv[1]===fileURLToPath(import.meta.url)){studioServer().listen(4173,'127.0.0.1',()=>console.log('MentorIA Document Studio: http://127.0.0.1:4173'))}
