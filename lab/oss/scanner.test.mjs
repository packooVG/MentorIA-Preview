import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {W,H,markers,rows,cols,bitX,inspect} from './omr-core.mjs';
import {template,reviewScan,listInstruments} from './scanner.mjs';
import {evalImport} from './classroom.mjs';
import {studioServer} from './studio-server.mjs';
const req={resourceId:'exc-math-g3',mode:'formativa',kind:'ratings'};
const t=template(req);
function raster(t,scale=1,marks=[[2],[0,1],[]],weak=false){
 const width=W*scale,height=H*scale,data=new Uint8ClampedArray(width*height*4).fill(255);
 const paint=(cx,cy,r,shape='rect',shade=0)=>{for(let y=Math.ceil((cy-r)*scale);y<=(cy+r)*scale;y++)for(let x=Math.ceil((cx-r)*scale);x<=(cx+r)*scale;x++){if(shape==='circle'&&(x/scale-cx)**2+(y/scale-cy)**2>r*r)continue;const p=(y*width+x)*4;data[p]=data[p+1]=data[p+2]=shade}};
 for(const [x,y] of markers)paint(x,y,14);t.bits.forEach((b,i)=>{if(b)paint(bitX(i),110,8)});marks.forEach((a,i)=>a.forEach(j=>paint(cols[j],rows[i],16,'circle')));if(weak)paint(cols[0],rows[2],6,'circle');
 return {width,height,data};
}
test('scanner: scaled raster, single, double, blank, weak marks and reject invalid geometry/version',()=>{
 for(const scale of [.5,1,2,3]){const a=inspect(raster(t,scale),t);assert.deepEqual(a.map(r=>r.status),['single','multiple','blank']);assert.equal(a[0].choice,'2');assert.equal(a[1].choice,null)}
 assert.equal(inspect(raster(t,1,[[2],[0,1],[]],true),t)[2].status,'ambiguous');
 const other=template({...req,mode:'diagnostica'});assert.notEqual(t.token,other.token);assert.throws(()=>inspect(raster(t),other));
 const bad=raster(t);bad.data.fill(255);assert.throws(()=>inspect(bad,t));assert.throws(()=>inspect({...raster(t),width:799,height:900},t));
});
const reviewed=(t,kind=t.kind)=>({...req,resourceId:t.resourceId,mode:t.mode,kind,token:t.token,revision:t.revision,code:'QA-A',confirmed:true,rows:t.items.map((q,j)=>({id:q.id,choice:kind==='ratings'?['2','1',null][j]:['B','C','B'][j],score:[2,1,null][j],reviewed:true}))});
test('scanner: 24 rating templates, separate answer pilot, mandatory review and version checks',()=>{
 const all=listInstruments().flatMap(r=>['diagnostica','formativa'].map(mode=>template({resourceId:r.id,mode,kind:'ratings'})));assert.equal(all.length,24);assert.equal(new Set(all.map(x=>x.token)).size,24);
 const a=template({...req,kind:'answers'});assert.equal(a.items[0].options.length,4);assert.notEqual(a.token,t.token);assert.throws(()=>template({...req,resourceId:'exc-math-g1',kind:'answers'}));
 const result=reviewScan(reviewed(t));assert.equal(result.result.percent,null);assert.equal(result.result.observed,2);assert.equal(result.omr.confirmed,true);
 assert.throws(()=>reviewScan({...reviewed(t),confirmed:false}));assert.throws(()=>reviewScan({...reviewed(t),token:'000000'}));assert.throws(()=>reviewScan({...reviewed(t),code:'Nombre real'}));
 const bad=reviewed(t);bad.rows[0].reviewed=false;assert.throws(()=>reviewScan(bad));bad.rows[0].reviewed=true;bad.rows[0].score=1;assert.throws(()=>reviewScan(bad));
 assert.equal(reviewScan(reviewed(a)).result.scores[1].value,1);
});
test('scanner: classroom transfer preserves provenance but never changes grades',()=>{
 const g={id:'QA-G1',grade:'3',students:['QA-A'],periods:[{id:'P1',label:'Periodo QA',start:'2026-12-01',end:'2026-12-31',categories:[{id:'c1',label:'Actividades',weight:100}]}],attendance:[],grades:[{periodId:'P1',code:'QA-A',categoryId:'c1',value:9}],evidence:[],plans:[]};
 const r=reviewScan(reviewed(t)),record={...r.result,omr:r.omr};const next=evalImport(g,'P1','2026-12-11',record);assert.deepEqual(next.grades,g.grades);assert.equal(next.evidence[0].assessment.omr.token,t.token);assert.match(next.evidence[0].note,/OMR revisado/);
 const bad=structuredClone(record);bad.omr.rows[0].score=1;assert.throws(()=>evalImport(g,'P1','2026-12-11',bad));
});
test('scanner browser: actual PNG, PDF, local recognition, correction, confirmation, persistence, no image upload and accessibility',async()=>{
 await fs.mkdir('reports',{recursive:true});const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{browser=await chromium.launch();const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const page=await context.newPage();const errors=[],posts=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST')posts.push({url:r.url(),body:r.postData()})});
 await page.goto(origin+'/scanner?resource=exc-math-g3&mode=formativa');await page.getByText('Scanner listo',{exact:true}).waitFor();await page.locator('#scan-template').click();await page.getByText('Plantilla lista',{exact:true}).waitFor();
 const png=page.waitForEvent('download');await page.locator('#scan-png').click();await(await png).saveAs('reports/scanner-blank.png');
 await page.emulateMedia({media:'print'});assert.equal(await page.locator('#scan-file').isVisible(),false);await page.pdf({path:'reports/scanner-sheet.pdf',format:'A4'});await page.emulateMedia({media:'screen'});
 const data=await page.evaluate(()=>{const canvas=document.querySelector('#sheet'),c=canvas.getContext('2d');for(const [x,y,r] of [[450,540,17],[250,660,17],[350,660,17],[250,780,6]]){c.fillStyle='#000';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}return canvas.toDataURL('image/png').split(',')[1]});
 const bytes=Buffer.from(data,'base64');await fs.writeFile('reports/scanner-marked.png',bytes);await page.locator('#scan-file').setInputFiles({name:'sheet.png',mimeType:'image/png',buffer:bytes});await page.locator('#scan-read').click();await page.getByText('Lectura lista; revisa las tres filas',{exact:true}).waitFor();assert.match(await page.locator('#scan-rows').innerText(),/multiple/);assert.match(await page.locator('#scan-rows').innerText(),/ambiguous/);assert.equal(await page.locator('[data-choice="0"]').inputValue(),'2');assert.equal(await page.locator('[data-choice="1"]').inputValue(),'');
 await page.locator('#scan-code').fill('QA-A');await page.locator('[data-choice="1"]').selectOption('1');await page.locator('[data-choice="2"]').selectOption('blank');await page.locator('#scan-save').click();await page.getByText('Solicitud rechazada',{exact:true}).waitFor();
 for(let j=0;j<3;j++)await page.locator('[data-reviewed="'+j+'"]').check();await page.locator('#scan-confirm').check();await page.locator('#scan-save').click();await page.getByText('Valoración revisada guardada en Evaluation Studio',{exact:true}).waitFor();
 await page.locator('#scan-save').click();await page.getByText('Ya existe una valoración; revisa en Evaluation Studio antes de sustituirla',{exact:true}).waitFor();
 const src=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(src);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/scanner-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))));assert.deepEqual(errors,[]);
 await page.screenshot({path:'reports/scanner-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/scanner-desktop.png',fullPage:true});
 const stored=await page.evaluate(async()=>{const db=new Dexie('MentorIA_DocumentStudio_QA_v1');await db.open();const r=await db.table('evaluations').toArray();db.close();return r});assert.equal(stored.length,1);assert.equal(stored[0].omr.token,t.token);assert.equal(stored[0].scores[2].value,null);assert.ok(!JSON.stringify(stored).includes('image/png'));await fs.writeFile('reports/scanner-reviewed.json',JSON.stringify(stored,null,2));assert.ok(posts.every(p=>p.body.length<10000&&!p.body.includes('image/png')&&!p.body.includes(data)));
 await page.goto(origin+'/evaluation?resource=exc-math-g3');await page.getByText('Instrumento listo',{exact:true}).waitFor();await page.locator('#mode').selectOption('formativa');await page.waitForFunction(()=>document.querySelector('#group-summary').textContent.startsWith('1 registros'));assert.match(await page.locator('#eval-records').innerText(),/QA-A/);await page.locator('#scanner-link').click();await page.getByText('Scanner listo',{exact:true}).waitFor();assert.equal(await page.locator('#scan-mode').inputValue(),'formativa');
 await page.locator('#scan-mode').selectOption('diagnostica');await page.locator('#scan-template').click();await page.getByText('Plantilla lista',{exact:true}).waitFor();await page.locator('#scan-file').setInputFiles({name:'sheet.png',mimeType:'image/png',buffer:bytes});await page.locator('#scan-read').click();await page.getByText('Versión u orientación incorrecta',{exact:true}).waitFor();assert.equal(await page.locator('#scan-review').isVisible(),false);
 assert.equal((await fetch(origin+'/scan-review',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},body:'{}'})).status,403);assert.equal((await fetch(origin+'/scan-review',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:'{}'})).status,400);
 await context.close();
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
