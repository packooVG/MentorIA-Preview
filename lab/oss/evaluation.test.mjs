import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {unzipSync,strFromU8} from 'fflate';
import {instrument,listInstruments,evaluate,groupSummary,assessmentZip} from './evaluation.mjs';
import {studioServer} from './studio-server.mjs';
const make=(ins,code,values)=>({resourceId:ins.resourceId,mode:ins.mode,revision:ins.revision,code,scores:ins.items.map((i,k)=>({id:i.id,value:values[k]}))});
test('evaluation: 24 instrument configurations, 36 unique items, matrices and draft provenance',async()=>{
 const list=listInstruments();assert.equal(list.length,12);const all=list.flatMap(r=>['diagnostica','formativa'].map(m=>instrument(r.id,m)));assert.equal(all.length,24);assert.equal(new Set(all.map(i=>i.revision)).size,24);assert.equal(new Set(all.flatMap(i=>i.items.map(x=>x.id))).size,36);
 for(const i of all){assert.equal(i.editorialState,'draft');assert.equal(i.matrix.reduce((s,m)=>s+m.max,0),6);assert.equal(new Set(i.matrix.flatMap(m=>m.items)).size,3);assert.ok(i.items.every(q=>!Object.hasOwn(q,'answer')&&!Object.hasOwn(q,'reason')));assert.equal(i.rubric.reduce((s,r)=>s+r.weight,0),100);assert.match(i.source,/sep\.gob\.mx/)}
 await fs.mkdir('reports',{recursive:true});await fs.writeFile('reports/evaluation-instruments.json',JSON.stringify(all,null,2));
});
test('evaluation: pending is not zero, criterion feedback, group denominator and invalid inputs',()=>{
 const i=instrument('exc-math-g3','diagnostica'),a=make(i,'QA-A',[2,1,null]),b=make(i,'QA-B',[2,0,2]),c=make(i,'QA-C',[0,0,0]);
 assert.equal(evaluate(a).percent,null);assert.equal(evaluate(a).observed,2);assert.equal(evaluate(a).matrix.find(x=>x.skill==='equivalencia').percent,75);assert.equal(evaluate(b).percent,66.67);assert.equal(evaluate(c).percent,0);
 const s=groupSummary({resourceId:i.resourceId,mode:i.mode,records:[a,b,c]});assert.equal(s.count,3);assert.equal(s.pending,1);assert.equal(s.complete,2);assert.equal(s.mean,33.34);assert.equal(s.criteria.find(x=>x.skill==='equivalencia').complete,3);
 assert.throws(()=>evaluate({...a,revision:'bad'}));assert.throws(()=>evaluate({...a,code:'Nombre real'}));assert.throws(()=>evaluate({...a,scores:[a.scores[0],a.scores[0],a.scores[2]]}));assert.throws(()=>evaluate(make(i,'QA-A',[3,0,0])));assert.throws(()=>evaluate({...a,mode:'formativa'}));assert.throws(()=>groupSummary({resourceId:i.resourceId,mode:i.mode,records:[a,a]}));assert.throws(()=>instrument('bad','diagnostica'));
});
test('evaluation: all twelve actual DOCX packages, learner sheets without answer keys',async()=>{
 await fs.mkdir('reports',{recursive:true});
 for(const r of listInstruments()){const bytes=await assessmentZip({resourceId:r.id,mode:'formativa'}),f=unzipSync(bytes);assert.equal(Object.keys(f).length,5);const xml=id=>strFromU8(unzipSync(f[id])['word/document.xml']);assert.match(xml('01-instrumento.docx'),/Respuesta:/);assert.doesNotMatch(xml('01-instrumento.docx'),/Clave docente/);assert.match(xml('02-guia-docente.docx'),/Clave docente/);assert.match(xml('03-matriz.docx'),/<w:tbl>/);assert.match(xml('04-rubrica.docx'),/<w:tbl>/);const m=JSON.parse(strFromU8(f['00-manifiesto.json']));assert.equal(m.resourceId,r.id);assert.ok(!JSON.stringify(m).includes('"answer":'));await fs.writeFile('reports/eval-'+r.id+'.zip',bytes)}
});
test('evaluation browser: deep link, save partial and complete, mode isolation, persistence, CSV, ZIP, deletion and accessibility',async()=>{
 const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;const origin='http://127.0.0.1:'+server.address().port;
 try{browser=await chromium.launch();const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/evaluation?resource=exc-math-g3');await page.getByText('Instrumento listo',{exact:true}).waitFor();assert.equal(await page.locator('#resource').inputValue(),'exc-math-g3');
 await page.locator('#eval-code').fill('QA-A');await page.locator('#items select').nth(0).selectOption('2');await page.locator('#items select').nth(1).selectOption('1');await page.locator('#eval-save').click();await page.getByText('Valoración guardada',{exact:true}).waitFor();assert.match(await page.locator('#feedback').innerText(),/incompleta/);assert.match(await page.locator('#group-summary').innerText(),/1 pendientes/);
 await page.locator('#items select').nth(2).selectOption('2');await page.locator('#eval-save').click();await page.getByText('Resultado descriptivo: 83.33%',{exact:true}).waitFor();await page.reload();await page.getByText('Instrumento listo',{exact:true}).waitFor();assert.match(await page.locator('#group-summary').innerText(),/83.33%/);
 await page.locator('#mode').selectOption('formativa');await page.waitForFunction(()=>document.querySelector('#group-summary').textContent.startsWith('0 registros'));await page.locator('#mode').selectOption('diagnostica');await page.waitForFunction(()=>document.querySelector('#group-summary').textContent.startsWith('1 registros'));
 const csv=page.waitForEvent('download');await page.locator('#eval-csv').click();await (await csv).saveAs('reports/evaluation-qa.csv');assert.match(await fs.readFile('reports/evaluation-qa.csv','utf8'),/83.33/);
 const zip=page.waitForEvent('download');await page.locator('#eval-download').click();await (await zip).saveAs('reports/browser-evaluation.zip');assert.equal(Object.keys(unzipSync(await fs.readFile('reports/browser-evaluation.zip'))).length,5);
 const src=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(src);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/evaluation-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(x=>x.id)));assert.deepEqual(errors,[]);
 await page.screenshot({path:'reports/evaluation-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/evaluation-desktop.png',fullPage:true});
 const denied=await fetch(origin+'/eval-score',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},body:'{}'});assert.equal(denied.status,403);const invalid=await fetch(origin+'/eval-score',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:'{}'});assert.equal(invalid.status,400);
 await page.getByRole('button',{name:'Eliminar QA-A'}).click();await page.getByText('Registro eliminado',{exact:true}).waitFor();assert.match(await page.locator('#group-summary').innerText(),/0 registros/);await context.close();
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
