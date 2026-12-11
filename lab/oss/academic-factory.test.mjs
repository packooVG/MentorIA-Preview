import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {unzipSync,strFromU8} from 'fflate';
import {entries,coverageMap,duplicates,VERSION,getEntry,catalog} from './curriculum.mjs';
import {fingerprint,duplicateReport,review} from './academic-factory.mjs';
import {reviewFingerprint} from './academic-excellence.mjs';
import {buildPack,exportZip} from './lesson-pack.mjs';
import {studioServer} from './studio-server.mjs';
const make=e=>({...e,pilot:e.id,minutes:50,method:'Secuencia didáctica',axes:e.suggestedAxes,criteria:[{label:'Comprensión',weight:50},{label:'Evidencia',weight:50}]});
test('academic factory: coverage, priority, progression integrity and duplicate screening',async()=>{
 assert.equal(entries.length,480);assert.equal(entries.filter(e=>e.origin==='v1-anchor').length,48);assert.equal(entries.filter(e=>e.origin==='generated-variant').length,432);
 assert.equal(entries.filter(e=>['3','4','5'].includes(e.phase)).length,360);
 assert.equal(entries.filter(e=>e.discipline==='Matemáticas'&&['3','4','5'].includes(e.phase)).length,42);
 assert.equal(entries.filter(e=>e.discipline==='Lectoescritura').length,42);
 assert.equal(coverageMap.length,12);assert.equal(coverageMap.flatMap(r=>r.fields).reduce((s,r)=>s+r.total,0),480);
 assert.equal(duplicates.exact.length,0);assert.ok(entries.every(e=>e.editorial.state==='draft'&&!e.editorial.humanReview));
 for(const e of entries){if(e.progression.previousId){const prev=getEntry(e.progression.previousId);assert.equal(prev.familyId,e.familyId);assert.ok(prev.progression.step<e.progression.step)}assert.equal(e.version,VERSION);}
 const fake={...entries[0],id:'QA-copy'};assert.equal(duplicateReport([entries[0],fake]).exact.length,1);
 const e=entries[0],copy={...e,id:'QA-near',goal:e.goal+' distinto'};assert.equal(duplicateReport([e,copy]).near.length,1);
 await fs.mkdir('reports',{recursive:true});await fs.writeFile('reports/academic-coverage.json',JSON.stringify(coverageMap,null,2));await fs.writeFile('reports/academic-duplicates.json',JSON.stringify(duplicates,null,2));await fs.writeFile('reports/academic-catalog.json',JSON.stringify(catalog(),null,2));
});
test('editorial review: evidence required, hash bound and no automatic approval',()=>{
 const e=entries[0],d={state:'approved',reviewer:'QA synthetic',notes:'Comprobación sintética de los controles editoriales.',fingerprint:reviewFingerprint(e),humanConfirmed:true,sourceChecked:true,pedagogyChecked:true,rightsChecked:true};
 assert.throws(()=>review(e,{...d,humanConfirmed:false}));assert.throws(()=>review(e,{...d,rightsChecked:false}));assert.throws(()=>review({...e,task:e.task+' modificación'},d));
 assert.equal(review(e,d).editorial.state,'approved');assert.equal(e.editorial.state,'draft');assert.equal(review(e,{...d,state:'needs_revision',rightsChecked:false}).editorial.state,'needs_revision');
});
test('academic integration: primary math ZIP with draft and progression trace',async()=>{
 const e=entries.find(x=>x.grade==='3'&&x.discipline==='Matemáticas'&&x.progression.step===2&&x.phase==='4');assert.ok(e);
 const p=buildPack(make(e));assert.equal(p.profile.curriculum.editorialState,'draft');assert.equal(p.profile.curriculum.progression.step,2);assert.match(p.profile.source,/#page=48$/);
 const bytes=await exportZip(make(e)),files=unzipSync(bytes),m=JSON.parse(strFromU8(files['00-manifiesto.json']));assert.equal(m.profile.curriculum.entryId,e.id);assert.equal(m.documents.length,8);
 for(const d of m.documents){const doc=unzipSync(files[d.file]);const xml=strFromU8(doc['word/document.xml']);assert.match(xml,/Estado editorial: draft/);assert.match(xml,/Secuencia aplicacion/);}
 await fs.writeFile('reports/academic-primary-math.zip',bytes);
});
test('academic browser: search, coverage, progression and export',async()=>{
 const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/pack');await page.locator('#axes input').first().waitFor();
 await page.locator('#phase').selectOption('4');await page.locator('#grade').selectOption('3');await page.locator('#field').selectOption('Saberes y Pensamiento Científico');await page.locator('#graph-search').fill('fracciones');assert.match(await page.locator('#coverage-summary').innerText(),/7 de 15/);await page.locator('#graph-select').selectOption('nem-f4-g3-c1-aplicacion-clasificacion');assert.match(await page.locator('#graph-progression').innerText(),/paso 2/);await page.locator('#apply-graph').click();await page.getByRole('button',{name:'Generar vista previa'}).click();await page.locator('#pack-preview').waitFor({state:'visible'});
 const download=page.waitForEvent('download');await page.locator('#export-pack').click();await (await download).saveAs('reports/browser-academic-pack.zip');const files=unzipSync(await fs.readFile('reports/browser-academic-pack.zip'));assert.equal(JSON.parse(strFromU8(files['00-manifiesto.json'])).profile.curriculum.editorialState,'draft');
 await page.getByText('Mapa de cobertura del catálogo',{exact:true}).click();assert.equal(await page.locator('#coverage-map p').count(),12);
 const source=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(source);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/academic-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(x=>x.id)));assert.deepEqual(errors,[]);
 await page.screenshot({path:'reports/academic-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/academic-desktop.png',fullPage:true});
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
