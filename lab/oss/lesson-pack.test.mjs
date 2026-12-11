import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {unzipSync,strFromU8} from 'fflate';
import {pilot,buildPack,exportZip,rubricScore} from './lesson-pack.mjs';
import {studioServer} from './studio-server.mjs';
const input={...pilot,pilot:pilot.id,method:'Secuencia didáctica',minutes:53,school:'Escuela QA',teacher:'Docente QA',context:'Grupo sintético',criteria:[{label:'Reconocimiento',weight:40},{label:'Aplicación',weight:35},{label:'Comunicación',weight:25}]};
test('pack: eight linked artifacts, minutes, source and weights',()=>{
 const p=buildPack(input);assert.equal(p.documents.length,8);assert.equal(new Set(p.documents.map(d=>d.id)).size,8);
 for(const d of p.documents){assert.equal(d.sections[0].lines[0],input.goal);assert.equal(d.sections[1].lines[0],input.evidence)}
 assert.deepEqual(p.documents[0].sections.filter(s=>s.heading.endsWith(' min')).map(s=>Number(s.heading.match(/\d+/)[0])),[11,31,11]);
 assert.equal(rubricScore(input.criteria,[4,3,2]),78.75);assert.equal(rubricScore(input.criteria,[4,4,4]),100);assert.equal(rubricScore(input.criteria,[1,1,1]),25);
 assert.match(p.profile.source,/sep\.gob\.mx/);
 assert.match(buildPack({...input,goal:'Otro objetivo'}).profile.sourceStatus,/no verificada/);
 assert.match(buildPack({...input,pilot:'manual',reference:'Referencia QA'}).profile.sourceStatus,/sin verificación/);
 for(const v of [{grade:'6'},{minutes:19},{minutes:50.5},{criteria:[{label:'x',weight:10},{label:'y',weight:20}]},{criteria:[{label:'x',weight:50},{label:'X',weight:50}]},{pilot:'fake'},{task:'\u0000'}])assert.throws(()=>buildPack({...input,...v}));
 assert.throws(()=>rubricScore(input.criteria,[5,3,2]));
});
test('premium export: ZIP, eight OOXML files, safe XML, tables and branding',async()=>{
 await fs.mkdir('reports',{recursive:true});const bytes=await exportZip({...input,topic:'QA & <etiqueta>'});const files=unzipSync(bytes);assert.equal(Object.keys(files).length,9);
 const m=JSON.parse(strFromU8(files['00-manifiesto.json']));assert.equal(m.documents.length,8);
 await fs.writeFile('reports/lesson-pack.zip',bytes);
 for(const d of m.documents){const doc=unzipSync(files[d.file]);const xml=strFromU8(doc['word/document.xml']);assert.match(xml,/QA &amp; &lt;etiqueta&gt;/);assert.match(xml,/Escuela QA/);assert.match(xml,/sep\.gob\.mx/);assert.ok(doc['word/header1.xml']);assert.ok(doc['word/footer1.xml']);if(['05-rubrica','06-cotejo'].includes(d.id))assert.match(xml,/<w:tbl>/)}
});
test('pack browser: pilot, preview, score, individual Word, ZIP, origin and accessibility',async()=>{
 const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/pack');
  await page.locator('#pilot').selectOption(pilot.id);await page.getByText('Referencia piloto cargada. Puedes adaptar el material.',{exact:true}).waitFor();
  await page.locator('#school').fill('Escuela QA');await page.locator('#teacher').fill('Docente QA');
  await page.getByRole('button',{name:'Generar vista previa'}).click();await page.locator('#pack-preview').waitFor({state:'visible'});assert.equal(await page.locator('#doc-select option').count(),8);
  await page.locator('#doc-select').selectOption('05-rubrica');await page.locator('#doc-preview table').waitFor();await page.locator('#score-controls select').nth(1).selectOption('3');await page.locator('#score-controls select').nth(2).selectOption('2');assert.equal(await page.locator('#score-result').innerText(),'Resultado: 78.75 / 100');
  const wd=page.waitForEvent('download');await page.locator('#export-doc').click();await (await wd).saveAs('reports/premium-rubrica.docx');assert.match(execFileSync('unzip',['-p','reports/premium-rubrica.docx','word/document.xml'],{encoding:'utf8'}),/<w:tbl>/);
  const zd=page.waitForEvent('download');await page.locator('#export-pack').click();await (await zd).saveAs('reports/browser-lesson-pack.zip');assert.equal(Object.keys(unzipSync(await fs.readFile('reports/browser-lesson-pack.zip'))).length,9);
  const source=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(source);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/pack-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))));
  await page.screenshot({path:'reports/pack-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/pack-desktop.png',fullPage:true});assert.deepEqual(errors,[]);
  await page.locator('[data-weight]').first().fill('30');await page.getByRole('button',{name:'Generar vista previa'}).click();await page.getByText('Los pesos deben sumar 100%.',{exact:true}).waitFor();assert.equal(await page.locator('#pack-preview').isVisible(),false);
  const denied=await fetch(origin+'/pack-zip',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},body:JSON.stringify(input)});assert.equal(denied.status,403);
  const bad=await fetch(origin+'/pack-doc',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({input,id:'../../x'})});assert.equal(bad.status,400);
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
