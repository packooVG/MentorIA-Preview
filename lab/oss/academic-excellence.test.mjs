import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {unzipSync,strFromU8} from 'fflate';
import {entries,excellenceAudit,getEntry,VERSION,catalog} from './curriculum.mjs';
import {resources,reviewFingerprint,audit} from './academic-excellence.mjs';
import {review} from './academic-factory.mjs';
import {buildPack,exportZip} from './lesson-pack.mjs';
import {studioServer} from './studio-server.mjs';
const make=e=>({...e,pilot:e.id,minutes:50,method:'Secuencia didáctica',axes:e.suggestedAxes,criteria:e.academic.rubric.map(({label,weight})=>({label,weight}))});
test('excellence: audit every record, preserve 480 IDs, expose shared-template variants honestly',async()=>{
 const a=excellenceAudit;assert.equal(a.total,480);assert.equal(a.records.length,480);assert.equal(new Set(a.records.map(r=>r.id)).size,480);assert.equal(a.base,48);assert.equal(a.enriched,12);assert.equal(a.variant,420);assert.equal(a.familyTracks,120);
 assert.ok(a.records.every(r=>r.flags.includes('human-review-pending')&&r.hash.length===64));assert.equal(a.records.filter(r=>r.flags.includes('review-diversity')).length,420);
 assert.equal(catalog().excellence.resources,12);assert.equal(resources.length,12);assert.equal(new Set(resources.map(r=>r.entryId)).size,12);
 for(const grade of ['1','2','3','4','5','6'])for(const domain of ['math','literacy'])assert.equal(resources.filter(r=>r.grade===grade&&r.domain===domain).length,1);
 for(const r of resources){const e=getEntry(r.entryId);assert.equal(e.academic.id,r.id);assert.equal(e.version,VERSION);assert.equal(e.editorial.state,'draft');assert.equal(e.source,r.source);assert.equal(r.questions.length,3);assert.equal(r.rubric.reduce((s,c)=>s+c.weight,0),100);assert.ok(r.rubric.every(c=>c.levels.length===4&&c.label.length<=160));const p=buildPack(make(e));assert.equal(p.documents.length,8);assert.equal(p.profile.curriculum.resourceId,r.id);assert.equal(p.documents.find(d=>d.id==='05-rubrica').table.rows[0][2],r.rubric[0].levels[0]);const guide=p.documents.find(d=>d.id==='08-guia');assert.ok(guide.sections.some(s=>s.heading.startsWith('Clave docente')));for(const d of p.documents.filter(x=>x.id!=='08-guia'))assert.ok(d.sections.every(s=>!s.heading.startsWith('Clave docente')));}
 await fs.mkdir('reports',{recursive:true});await fs.writeFile('reports/excellence-audit.json',JSON.stringify(a,null,2));await fs.writeFile('reports/excellence-resources.json',JSON.stringify(resources,null,2));
});
test('excellence: math answer fixtures, distinct reading stimuli, invalidated review on source or rubric change',()=>{
 const expected=[['13 semillas','3 semillas','9 semillas'],['264','24 decenas','2 centenas, 6 decenas y 4 unidades'],['2 cuartos','6 octavos','1/2'],['0.37','El segundo','27'],['La segunda','3/8','1/8'],['$115.25','$134.75','$84.85']];
 for(const [i,r] of resources.filter(x=>x.domain==='math').entries())assert.deepEqual(r.questions.map(q=>q.answer),expected[i]);
 assert.equal(8+5,13);assert.equal(8-5,3);assert.equal(13-4,9);assert.equal(Math.floor(246/10),24);assert.equal(2*100+6*10+4,264);assert.equal(2/4,1/2);assert.equal(6/8,3/4);assert.ok(4/8>3/8);assert.equal(37/100,.37);assert.ok(.73>.37);assert.equal(100-73,27);assert.ok(6/8>5/8);assert.equal(1-5/8,3/8);assert.equal(6/8-5/8,1/8);assert.equal(7845+3680,11525);assert.equal(25000-11525,13475);assert.equal(13475-4990,8485);
 assert.equal(new Set(resources.filter(r=>r.domain==='literacy').map(r=>r.stimulus)).size,6);
 const e=getEntry(resources[0].entryId),d={state:'approved',reviewer:'QA synthetic',notes:'Comprobación sintética de la revisión integral.',fingerprint:reviewFingerprint(e),humanConfirmed:true,sourceChecked:true,pedagogyChecked:true,rightsChecked:true};
 assert.equal(review(e,d).editorial.state,'approved');assert.throws(()=>review({...e,source:e.source+'-changed'},d));assert.throws(()=>review({...e,academic:{...e.academic,rubric:[]}},d));assert.throws(()=>review(e,{...d,rightsChecked:'true'}));
 assert.equal(e.editorial.state,'draft');assert.notEqual(reviewFingerprint(e),reviewFingerprint({...e,topic:'changed'}));
 const adapted=buildPack({...make(e),task:'Tarea distinta'});assert.equal(adapted.profile.curriculum.resourceId,undefined);assert.match(adapted.profile.sourceStatus,/adaptación docente no verificada/);
});
test('excellence: actual Word ZIP for all 12 resources, teacher key separate',async()=>{
 await fs.mkdir('reports',{recursive:true});
 for(const r of resources){const e=getEntry(r.entryId);const zip=await exportZip(make(e));const f=unzipSync(zip);assert.equal(Object.keys(f).length,9);const xml=id=>strFromU8(unzipSync(f[id+'.docx'])['word/document.xml']);assert.match(xml('07-evaluacion'),/Preguntas formativas/);assert.doesNotMatch(xml('07-evaluacion'),/Clave docente/);assert.match(xml('08-guia'),/Clave docente/);assert.match(xml('05-rubrica'),/Descriptores específicos/);const m=JSON.parse(strFromU8(f['00-manifiesto.json']));assert.equal(m.profile.curriculum.resourceId,r.id);assert.ok(!JSON.stringify(m).includes('"answer":'));await fs.writeFile('reports/'+r.id+'.zip',zip)}
});
test('excellence browser: editorial queue, specialized reading, rubric and download',async()=>{
 const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/pack');await page.locator('#axes input').first().waitFor();
 await page.locator('#editorial-panel summary').click();await page.locator('#editorial-filter').selectOption('variant');assert.match(await page.locator('#editorial-count').innerText(),/420 registros/);await page.locator('#editorial-next').click();assert.match(await page.locator('#editorial-count').innerText(),/página 2/);await page.locator('#editorial-filter').selectOption('enriched');assert.equal(await page.locator('#editorial-list li').count(),12);await page.locator('#editorial-panel summary').click();
 await page.locator('#graph-search').fill('letrero');await page.locator('#graph-select').selectOption('nem-f3-g1-c0-aplicacion-reflexion');assert.match(await page.locator('#resource-detail').innerText(),/3 preguntas/);await page.locator('#apply-graph').click();assert.match(await page.locator('[data-label]').first().inputValue(),/Lectura compartida/);await page.getByRole('button',{name:'Generar vista previa'}).click();await page.locator('#pack-preview').waitFor({state:'visible'});await page.locator('#doc-select').selectOption('07-evaluacion');assert.match(await page.locator('#doc-preview').innerText(),/Agua aquí/);assert.doesNotMatch(await page.locator('#doc-preview').innerText(),/Clave docente/);await page.locator('#doc-select').selectOption('08-guia');assert.match(await page.locator('#doc-preview').innerText(),/Clave docente/);
 const pending=page.waitForEvent('download');await page.locator('#export-pack').click();await (await pending).saveAs('reports/browser-excellence.zip');assert.equal(Object.keys(unzipSync(await fs.readFile('reports/browser-excellence.zip'))).length,9);
 const source=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(source);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/excellence-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(x=>x.id)));assert.deepEqual(errors,[]);
 await page.screenshot({path:'reports/excellence-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/excellence-desktop.png',fullPage:true});
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
