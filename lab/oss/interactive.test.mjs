import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {unzipSync,strFromU8} from 'fflate';
import {fraction,compare,placeValue,shuffle,codes,pairs,bingo,hasLine,secondsLeft} from './interactive-games.mjs';
import {classroomCatalog,resource,resourceZip} from './interactive-resources.mjs';
import {studioServer} from './studio-server.mjs';
const entryId='nem-f4-g3-c1-aplicacion-reflexion';
test('interactive: exact fractions, place value, turns, matching, bingo and deadline',()=>{
 assert.deepEqual(fraction(2,4).reduced,[1,2]);assert.deepEqual(fraction(0,4).reduced,[0,1]);assert.equal(compare({n:3,d:4},{n:5,d:8}),1);assert.equal(compare({n:1,d:2},{n:4,d:8}),0);assert.throws(()=>fraction(5,4));assert.throws(()=>fraction(1,0));assert.deepEqual(placeValue(246),{hundreds:2,tens:4,ones:6});assert.throws(()=>placeValue(1000));
 const list=codes('QA-A, QA-B QA-C');assert.equal(new Set(shuffle(list,()=>0)).size,3);assert.throws(()=>codes('QA-A QA-A'));assert.throws(()=>codes('Nombre real'));assert.throws(()=>shuffle(list,()=>1));
 const cards=[{id:'1',front:'a',back:'b'},{id:'2',front:'c',back:'d'}];const m=pairs(cards,()=>0);assert.equal(m.length,4);assert.equal(m.filter(x=>x.pair==='1').length,2);assert.throws(()=>pairs([cards[0],cards[0]]));
 const b=bingo(()=>0);assert.equal(new Set(b).size,9);assert.equal(hasLine(b,b.slice(0,3)),true);assert.equal(hasLine(b,[b[0],b[4]]),false);assert.equal(hasLine(b,[b[0],b[4],b[8]]),true);assert.equal(secondsLeft(1500,500),1);assert.equal(secondsLeft(1500,1600),0);
});
test('interactive: 480 references, specialized and generic cards, validated customization',()=>{
 const c=classroomCatalog();assert.equal(c.length,480);assert.equal(c.filter(x=>x.specialized).length,12);assert.ok(c.every(x=>!Object.hasOwn(x,'academic')));
 for(const e of c){const r=resource({entryId:e.id});assert.equal(r.entryId,e.id);assert.equal(r.editorialState,'draft');assert.equal(r.cards.length,3);assert.match(r.source,/sep\.gob\.mx/)}
 const r=resource({entryId});assert.match(r.stimulus,/cartulinas/i);assert.match(r.cards[0].front,/cuartos/i);
 const custom=resource({entryId,cards:[{front:'Mitad',back:'1/2'},{front:'Cuarto',back:'1/4'}]});assert.equal(custom.custom,true);assert.equal(custom.cards.length,2);
 assert.throws(()=>resource({entryId:'fake'}));assert.throws(()=>resource({entryId,cards:[{front:'x',back:'y'}]}));assert.throws(()=>resource({entryId,cards:[{front:'x',back:'y'},{front:'X',back:'z'}]}));
});
test('interactive: actual five Word documents, separate key and printable board manifest',async()=>{
 await fs.mkdir('reports',{recursive:true});const bytes=await resourceZip({entryId,cards:[{front:'Pregunta QA uno',back:'CLAVE-QA-UNO'},{front:'Pregunta QA dos',back:'CLAVE-QA-DOS'}]});const f=unzipSync(bytes);assert.equal(Object.keys(f).length,6);
 const xml=name=>strFromU8(unzipSync(f[name])['word/document.xml']);assert.match(xml('01-actividad.docx'),/Pregunta QA uno/);assert.doesNotMatch(xml('01-actividad.docx'),/CLAVE-QA/);assert.doesNotMatch(xml('02-tarjetas.docx'),/CLAVE-QA/);assert.match(xml('03-clave-docente.docx'),/CLAVE-QA-UNO/);assert.match(xml('04-bingo.docx'),/<w:tbl>/);assert.match(xml('05-fracciones.docx'),/<w:tbl>/);
 const m=JSON.parse(strFromU8(f['00-manifiesto.json']));assert.equal(m.entryId,entryId);assert.equal(m.bingoBoards.length,4);assert.ok(m.bingoBoards.every(b=>new Set(b).size===9));assert.ok(!JSON.stringify(m).includes('CLAVE-QA'));await fs.writeFile('reports/interactive-resources.zip',bytes);await fs.writeFile('reports/interactive-manifest.json',JSON.stringify(m,null,2));
});
test('interactive browser: curriculum links, games, timer, custom cards, print PDF, download and security',async()=>{
 const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{browser=await chromium.launch();const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/interactive?entry='+entryId);await page.getByText('Interactive Classroom listo',{exact:true}).waitFor();assert.equal(await page.locator('#ic-entry').inputValue(),entryId);assert.match(await page.locator('#card-stimulus').innerText(),/cartulinas/i);assert.equal(await page.locator('#fraction-result').innerText(),'1/2 = 2/4');await page.locator('#n2').fill('3');await page.locator('#fraction-update').click();assert.equal(await page.locator('#fraction-result').innerText(),'1/2 < 3/4');assert.match(await page.locator('#place-result').innerText(),/2 centenas/);
 await page.locator('#card-edit').fill('QA pregunta A | QA respuesta A\nQA pregunta B | QA respuesta B');await page.locator('#card-apply').click();await page.getByText('Tarjetas personalizadas aplicadas',{exact:true}).waitFor();await page.locator('#flash-flip').click();assert.match(await page.locator('#flash-text').innerText(),/QA respuesta A/);await page.locator('#memory-start').click();assert.equal(await page.locator('#memory-grid button').count(),4);await page.locator('#memory-grid button').first().click();assert.equal(await page.locator('#memory-grid button[aria-pressed=true]').count(),1);
 await page.locator('#bingo-grid button').first().click();assert.match(await page.locator('#bingo-status').innerText(),/aún no/);for(let i=0;i<25;i++)await page.locator('#bingo-call').click();for(let i=0;i<3;i++)await page.locator('#bingo-grid button').nth(i).click();assert.match(await page.locator('#bingo-status').innerText(),/¡Bingo!/);
 const turns=[];for(let i=0;i<3;i++){await page.locator('#pick-next').click();turns.push((await page.locator('#pick-result').innerText()).split(' · ')[0])}assert.equal(new Set(turns).size,3);await page.locator('#pick-next').click();assert.match(await page.locator('#pick-result').innerText(),/Sin turnos/);
 await page.locator('#timer-duration').fill('1');await page.locator('#timer-reset').click();await page.locator('#timer-start').click();await page.getByText('Tiempo terminado',{exact:true}).waitFor();assert.equal(await page.locator('#timer-display').innerText(),'00:00');
 await page.locator('#board').fill('<b>Consigna QA</b>');await page.locator('#board-show').click();assert.equal(await page.locator('#board-output').innerText(),'<b>Consigna QA</b>');assert.equal(await page.locator('#board-output b').count(),0);
 const zip=page.waitForEvent('download');await page.locator('#ic-zip').click();await(await zip).saveAs('reports/browser-interactive.zip');assert.equal(Object.keys(unzipSync(await fs.readFile('reports/browser-interactive.zip'))).length,6);
 await page.emulateMedia({media:'print'});assert.equal(await page.locator('#memory-grid').isVisible(),false);assert.equal(await page.locator('#print-cards').isVisible(),true);await page.pdf({path:'reports/interactive-print.pdf',format:'A4'});await page.emulateMedia({media:'screen'});
 const src=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(src);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/interactive-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))));assert.deepEqual(errors,[]);
 await page.screenshot({path:'reports/interactive-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/interactive-desktop.png',fullPage:true});
 await page.locator('#ic-pack').click();await page.waitForFunction(id=>document.querySelector('#pilot')?.value===id,entryId);await page.getByRole('button',{name:'Generar vista previa'}).click();await page.locator('#interactive-link').waitFor();assert.match(await page.locator('#interactive-link').getAttribute('href'),/entry=/);await page.locator('#interactive-link').click();await page.getByText('Interactive Classroom listo',{exact:true}).waitFor();assert.equal(await page.locator('#ic-entry').inputValue(),entryId);
 assert.equal((await fetch(origin+'/interactive-resource',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},body:'{}'})).status,403);assert.equal((await fetch(origin+'/interactive-zip',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:'{}'})).status,400);
 await context.close();
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
