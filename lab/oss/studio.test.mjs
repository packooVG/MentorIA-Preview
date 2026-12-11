import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {studioServer,word,sortRows} from './studio-server.mjs';
test('native Word: editable seven instruments, XML escaping and tables',async()=>{
 await fs.mkdir('reports',{recursive:true});
 for(const kind of ['Planeación','Rúbrica','Lista de cotejo','Actividad','Guía de evaluación','Informe','Comunicado']){
  const b=await word({kind,title:'QA Fracciones & <texto>',text:'Criterio uno\nCriterio dos'});const f='reports/doc-'+kind.replaceAll(' ','-')+'.docx';await fs.writeFile(f,b);const xml=execFileSync('unzip',['-p',f,'word/document.xml'],{encoding:'utf8'});
  assert.match(xml,/QA Fracciones &amp; &lt;texto&gt;/);assert.match(xml,/Criterio uno/);if(['Rúbrica','Lista de cotejo'].includes(kind))assert.match(xml,/<w:tbl>/);
 }
 await assert.rejects(()=>word({kind:'Otro',title:'QA',text:'x'}));
 await assert.rejects(()=>word({kind:'Planeación',title:'QA',text:'x'.repeat(20001)}));
});
test('native TanStack: sorting, numeric validation, missing scores',()=>{
 const rows=[{code:'QA-A',scores:[10,null,6]},{code:'QA-B',scores:[3,4,5]},{code:'QA-C',scores:[null,null,null]}];
 const ordered=sortRows({rows,key:'average',desc:false});assert.deepEqual(ordered.map(r=>r.code),['QA-B','QA-A','QA-C']);assert.deepEqual(ordered.map(r=>r.average),[4,8,null]);assert.throws(()=>sortRows({rows:[{code:'Real name',scores:[1,2,3]}],key:'code',desc:false}));assert.throws(()=>sortRows({rows:[{code:'QA-A',scores:[11,2,3]}],key:'code',desc:false}));
});
test('native Document Studio mobile browser, DOCX, IndexedDB, sorting, CSV and security',async()=>{
 const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch();const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const ready=await page.goto(origin);assert.equal(ready.status(),200);await page.getByText('Document Studio listo',{exact:true}).waitFor();
  await page.locator('#kind').selectOption('Rúbrica');await page.locator('#title').fill('QA Rúbrica');await page.locator('#template').click();await page.locator('#material button[type=submit]').click();await page.getByText('Material guardado',{exact:true}).waitFor();
  await page.reload();await page.getByRole('button',{name:'Editar QA Rúbrica'}).click();assert.match(await page.locator('#text').inputValue(),/Comprensión/);
  const pending=page.waitForEvent('download');await page.locator('#word').click();const download=await pending;await download.saveAs('reports/browser-rubrica.docx');assert.match(execFileSync('unzip',['-p','reports/browser-rubrica.docx','word/document.xml'],{encoding:'utf8'}),/<w:tbl>/);
  for(const [code,score] of [['QA-B','8'],['QA-A','3']]){await page.locator('#code').fill(code);await page.locator('#s1').fill(score);await page.locator('#student button').click();await page.getByText('Registro QA guardado',{exact:true}).waitFor();await page.locator('#rows').getByText(code,{exact:true}).waitFor();}
  await page.locator('#sort-average').click();await page.waitForFunction(()=>document.querySelector('#rows tr td')?.textContent==='QA-A');await page.locator('#sort-average').click();await page.waitForFunction(()=>document.querySelector('#rows tr td')?.textContent==='QA-B');
  const cp=page.waitForEvent('download');await page.locator('#csv').click();await (await cp).saveAs('reports/browser-qa.csv');assert.match(await fs.readFile('reports/browser-qa.csv','utf8'),/QA-B/);
  await page.reload();await page.locator('#rows').getByText('QA-A',{exact:true}).waitFor();assert.equal(await page.locator('#rows tr').count(),2);
  // CSP remains active; inject axe in Playwright's evaluation context rather than a network script.
  const source=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(source);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/studio-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(v=>v.id)));assert.deepEqual(errors,[]);
  await page.screenshot({path:'reports/studio-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/studio-desktop.png',fullPage:true});
  const denied=await fetch(origin+'/word',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},body:'{}'});assert.equal(denied.status,403);
  assert.equal((await fetch(origin+'/package-lock.json')).status,404);
  page.once('dialog',d=>d.accept());await page.locator('#clear').click();await page.getByText('Datos borrados',{exact:true}).waitFor();assert.equal(await page.locator('#rows tr').count(),0);await context.close();
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
