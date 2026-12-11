import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {unzipSync,strFromU8} from 'fflate';
import {catalog,entries,phases,fields,axes,getEntry,VERSION,validateAxes} from './curriculum.mjs';
import {buildPack,exportZip} from './lesson-pack.mjs';
import {studioServer} from './studio-server.mjs';
const make=e=>({...e,pilot:e.id,minutes:50,method:'Secuencia didáctica',axes:e.suggestedAxes,criteria:[{label:'Comprensión',weight:50},{label:'Evidencia',weight:50}]});
test('curriculum graph: 48 grade-field contexts, 20 topics, 7 axes and referential integrity',async()=>{
 const c=catalog();assert.equal(c.entries.length,480);assert.equal(c.contents.length,32);assert.equal(c.sections.length,20);assert.equal(c.sources.length,5);assert.equal(axes.length,7);
 assert.equal(new Set(entries.map(e=>e.id)).size,480);
 for(const [phase,p] of Object.entries(phases))for(const grade of p.grades)for(const field of fields)assert.equal(entries.filter(e=>e.phase===phase&&e.grade===grade&&e.field===field).length,['3','4','5'].includes(phase)?15:5);
 for(const e of entries){assert.equal(getEntry(e.id),e);assert.ok(c.contents.some(x=>x.id===e.contentId&&x.phase===e.phase&&x.field===e.field));assert.ok(c.sources.some(x=>x.id===e.sourceId&&e.source===x.url+'#page='+e.page));assert.match(e.reference,/no transcripción oficial/);assert.equal(validateAxes(e.suggestedAxes).length,2);const pack=buildPack(make(e));assert.equal(pack.documents.length,8);assert.equal(pack.profile.curriculum.entryId,e.id);for(const d of pack.documents){assert.equal(d.sections[0].lines[0],e.goal);assert.equal(d.sections[1].lines[0],e.evidence)}}
 await fs.mkdir('reports',{recursive:true});await fs.writeFile('reports/curriculum-catalog.json',JSON.stringify(c,null,2));
});
test('curriculum: reject wrong grade, axis, ID; trace adapted objective and ZIP',async()=>{
 const e=getEntry('nem-f6-g3-c1'),raw=make(e);
 assert.throws(()=>buildPack({...raw,grade:'2'}));assert.throws(()=>buildPack({...raw,field:'Lenguajes'}));assert.throws(()=>buildPack({...raw,pilot:'nem-bogus'}));assert.throws(()=>buildPack({...raw,axes:['fake']}));assert.throws(()=>buildPack({...raw,axes:['critical','critical']}));
 assert.match(buildPack({...raw,task:'Tarea modificada'}).profile.sourceStatus,/adaptación docente no verificada/);
 const zip=await exportZip(raw),files=unzipSync(zip);const m=JSON.parse(strFromU8(files['00-manifiesto.json']));assert.equal(m.profile.curriculum.version,VERSION);assert.equal(m.profile.curriculum.entryId,e.id);assert.equal(m.profile.curriculum.page,59);assert.equal(m.profile.axes.length,2);for(const d of m.documents){const doc=unzipSync(files[d.file]);const xml=strFromU8(doc['word/document.xml']);assert.match(xml,/nem-f6-g3-c1/);assert.match(xml,/Matemáticas/);assert.match(xml,/Pensamiento crítico/);assert.match(xml,/2024\/08\/7.pdf#page=59/)}
 await fs.writeFile('reports/curriculum-algebra.zip',zip);
});
test('curriculum browser: select context and source, apply example, export, reject stale selection, accessibility',async()=>{
 const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/pack');await page.locator('#axes input').first().waitFor();
 await page.locator('#phase').selectOption('6');await page.locator('#grade').selectOption('3');await page.locator('#field').selectOption('Saberes y Pensamiento Científico');await page.locator('#graph-select').selectOption('nem-f6-g3-c1');assert.match(await page.locator('#graph-source').getAttribute('href'),/#page=59$/);await page.locator('#apply-graph').click();assert.match(await page.locator('#goal').inputValue(),/volúmenes/);assert.equal(await page.locator('#axes input:checked').count(),2);
 await page.getByRole('button',{name:'Generar vista previa'}).click();await page.locator('#pack-preview').waitFor({state:'visible'});assert.equal(await page.locator('#doc-select option').count(),8);const pending=page.waitForEvent('download');await page.locator('#export-pack').click();await (await pending).saveAs('reports/browser-curriculum-pack.zip');const files=unzipSync(await fs.readFile('reports/browser-curriculum-pack.zip'));assert.equal(JSON.parse(strFromU8(files['00-manifiesto.json'])).profile.curriculum.entryId,'nem-f6-g3-c1');
 const source=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(source);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/curriculum-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))));
 await page.screenshot({path:'reports/curriculum-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/curriculum-desktop.png',fullPage:true});
 await page.locator('#grade').selectOption('2');assert.equal(await page.locator('#pilot').inputValue(),'manual');assert.deepEqual(errors,[]);
 const stale=await fetch(origin+'/pack-preview',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({...make(getEntry('nem-f6-g3-c1')),grade:'2'})});assert.equal(stale.status,400);
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
