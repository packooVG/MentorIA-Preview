import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {unzipSync,strFromU8} from 'fflate';
import {validateGroup,summary,evalImport,reinforce,report} from './classroom.mjs';
import {instrument} from './evaluation.mjs';
import {studioServer} from './studio-server.mjs';
const base=()=>({id:'QA-G1',grade:'3',students:['QA-A','QA-B'],periods:[{id:'P1',label:'Periodo 1',start:'2026-12-01',end:'2026-12-15',categories:[{id:'c1',label:'Actividades',weight:40},{id:'c2',label:'Proyecto',weight:60}]},{id:'P2',label:'Periodo 2',start:'2026-12-16',end:'2026-12-31',categories:[{id:'c1',label:'Actividades',weight:100}]}],attendance:[{periodId:'P1',code:'QA-A',date:'2026-12-01',status:'P'},{periodId:'P1',code:'QA-A',date:'2026-12-02',status:'R'},{periodId:'P1',code:'QA-B',date:'2026-12-01',status:'J'}],grades:[{periodId:'P1',code:'QA-A',categoryId:'c1',value:8},{periodId:'P1',code:'QA-A',categoryId:'c2',value:10},{periodId:'P1',code:'QA-B',categoryId:'c1',value:0},{periodId:'P2',code:'QA-A',categoryId:'c1',value:6}],evidence:[],plans:[]});
const assessment=(id='exc-math-g3',code='QA-A')=>{const i=instrument(id,'formativa');return {resourceId:id,mode:i.mode,revision:i.revision,code,scores:i.items.map((x,k)=>({id:x.id,value:[2,1,null][k]}))}};
test('classroom: weighted grades, incomplete observations, attendance denominator and isolated periods',()=>{
 const g=validateGroup(base()),s=summary(g,'P1');assert.equal(s.count,2);assert.equal(s.complete,1);assert.equal(s.mean,9.2);assert.equal(s.rows[1].weighted,null);assert.equal(s.rows[1].grades[0].value,0);assert.equal(s.attendanceRate,66.67);assert.equal(s.attendancePending,1);assert.equal(s.rows[1].attendance.J,1);assert.equal(summary(g,'P2').mean,6);assert.equal(summary(g,'P2').attendanceRate,null);
 const zero=structuredClone(g);zero.grades.push({periodId:'P1',code:'QA-B',categoryId:'c2',value:0});assert.equal(summary(zero,'P1').mean,4.6);
 for(const mutate of [g=>g.students.push('QA-A'),g=>g.students.push('Real name'),g=>g.periods[1].start='2026-12-15',g=>g.periods[0].categories[0].weight=39,g=>g.attendance[0].date='2026-12-32',g=>g.attendance[0].date='2026-11-30',g=>g.attendance.push(g.attendance[0]),g=>g.grades[0].value=11,g=>g.grades[0].code='QA-NOT',g=>g.grades[0].categoryId='missing']){const bad=base();mutate(bad);assert.throws(()=>validateGroup(bad))}
});
test('classroom: import evaluation with source revision, idempotence, curricular integrity, reinforcement not grades',()=>{
 const g=base(),rec=assessment(),next=evalImport(g,'P1','2026-12-02',rec);assert.equal(next.evidence.length,1);assert.deepEqual(next.grades,g.grades);assert.equal(next.evidence[0].entryId,'nem-f4-g3-c1-aplicacion-reflexion');
 const again=evalImport(next,'P1','2026-12-03',rec);assert.equal(again.evidence.length,1);assert.equal(again.evidence[0].id,next.evidence[0].id);assert.equal(again.evidence[0].date,'2026-12-03');
 assert.throws(()=>evalImport(g,'P1','2026-12-02',assessment('exc-math-g4')));assert.throws(()=>evalImport(g,'P1','2026-12-02',assessment('exc-math-g3','QA-NOT')));assert.throws(()=>evalImport(g,'P1','2026-12-02',{...rec,revision:'fake'}));
 const e=again.evidence[0],p=reinforce(again,e.id);assert.ok(p.criteria.some(c=>c.next.includes('pendiente')));assert.ok(p.action.length>0);
 const planned=validateGroup({...again,plans:[{id:'plan1',periodId:'P1',code:'QA-A',evidenceId:e.id,action:p.action,due:'2026-12-10',status:'pendiente'}]});assert.equal(summary(planned,'P1').rows[0].openPlans,1);
 assert.throws(()=>validateGroup({...planned,plans:[{...planned.plans[0],code:'QA-B'}]}));
 assert.throws(()=>validateGroup({...again,evidence:[{...e,entryId:'nem-f5-g5-c1-aplicacion-reflexion'}]}));
});
test('classroom: actual editable report with evidence and plan provenance',async()=>{
 const g=evalImport(base(),'P1','2026-12-02',assessment());g.plans.push({id:'p1',periodId:'P1',code:'QA-A',evidenceId:g.evidence[0].id,action:'Revisar equivalencias con tiras.',due:'2026-12-10',status:'pendiente'});
 await fs.mkdir('reports',{recursive:true});const bytes=await report(g,'P1');await fs.writeFile('reports/classroom-report.docx',bytes);const xml=strFromU8(unzipSync(new Uint8Array(bytes))['word/document.xml']);assert.match(xml,/9.2/);assert.match(xml,/sep\.gob\.mx/);assert.match(xml,/Revisar equivalencias/);assert.match(xml,/<w:tbl>/);assert.doesNotMatch(xml,/Periodo 2/);await fs.writeFile('reports/classroom-summary.json',JSON.stringify(summary(g,'P1'),null,2));
});
test('classroom browser: evaluation import, two groups, weighted scores, persistence, reports, isolation and axe',async()=>{
 const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;const origin='http://127.0.0.1:'+server.address().port;
 try{browser=await chromium.launch();const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/evaluation?resource=exc-math-g3');await page.getByText('Instrumento listo',{exact:true}).waitFor();await page.locator('#eval-code').fill('QA-A');await page.locator('#items select').nth(0).selectOption('2');await page.locator('#items select').nth(1).selectOption('1');await page.locator('#eval-save').click();await page.getByText('Valoración guardada',{exact:true}).waitFor();
 await page.goto(origin+'/classroom');await page.getByText('Classroom Manager listo',{exact:true}).waitFor();
 const makeGroup=async(c)=>{await page.locator('#group-code').fill(c);await page.locator('#group-grade').selectOption('3');await page.locator('#group-form button').click();await page.getByText('Grupo creado',{exact:true}).waitFor()};
 await makeGroup('QA-G1');await page.locator('#period-code').fill('P1');await page.locator('#start').fill('2026-12-01');await page.locator('#end').fill('2026-12-15');await page.locator('#period-form button').click();await page.getByText('Periodo creado',{exact:true}).waitFor();
 await page.locator('#member').fill('QA-A');await page.locator('#member-form button').click();await page.getByText('Alumno agregado',{exact:true}).waitFor();await page.locator('#attendance-form button').click();await page.getByText('Asistencia guardada',{exact:true}).waitFor();
 for(const [cat,value] of [['c1','8'],['c2','10'],['c3','6']]){await page.locator('#category').selectOption(cat);await page.locator('#grade-value').fill(value);await page.locator('#grade-form button').click();await page.getByText('Calificación guardada',{exact:true}).waitFor();await page.waitForFunction(([c,v])=>document.querySelector('#category').value===c&&document.querySelector('#grade-value').value===v,[cat,value])}
 assert.match(await page.locator('#class-summary').innerText(),/Media: 8.2/);
 await page.locator('#import-eval').click();await page.getByText('Valoración importada como evidencia',{exact:true}).waitFor();assert.match(await page.locator('#evidence-list').innerText(),/2\/3 observaciones/);assert.match(await page.locator('#class-summary').innerText(),/Media: 8.2/);
 await page.locator('#suggest-plan').click();await page.getByText('Sugerencia lista para revisión docente',{exact:true}).waitFor();assert.ok((await page.locator('#plan-action').inputValue()).length>0);await page.locator('#plan-form button[type=submit],#plan-form button:not([type])').click();await page.getByText('Plan guardado',{exact:true}).waitFor();
 await page.locator('#plans select').selectOption('cerrado');await page.getByText('Estado actualizado',{exact:true}).waitFor();
 const csv=page.waitForEvent('download');await page.locator('#class-csv').click();await (await csv).saveAs('reports/browser-classroom.csv');assert.match(await fs.readFile('reports/browser-classroom.csv','utf8'),/8.2/);
 const word=page.waitForEvent('download');await page.locator('#class-word').click();await (await word).saveAs('reports/browser-classroom.docx');assert.match(strFromU8(unzipSync(new Uint8Array(await fs.readFile('reports/browser-classroom.docx')))['word/document.xml']),/QA-A/);
 await makeGroup('QA-G2');await page.locator('#member').fill('QA-A');await page.locator('#member-form button').click();await page.getByText('Operación rechazada. Verifica datos, fechas, pesos o límites.',{exact:true}).waitFor();assert.equal(await page.locator('#member-list li').count(),0);
 await page.locator('#group').selectOption('QA-G1');await page.waitForFunction(()=>document.querySelector('#class-summary').textContent.includes('Media: 8.2'));await page.reload();await page.getByText('Classroom Manager listo',{exact:true}).waitFor();assert.match(await page.locator('#class-summary').innerText(),/Media: 8.2/);assert.match(await page.locator('#plans').innerText(),/cerrado/);
 const src=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(src);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/classroom-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))));assert.deepEqual(errors,[]);
 await page.screenshot({path:'reports/classroom-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/classroom-desktop.png',fullPage:true});
 const deny=await fetch(origin+'/class-validate',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},body:'{}'});assert.equal(deny.status,403);const invalid=await fetch(origin+'/class-validate',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:'{}'});assert.equal(invalid.status,400);
 await page.goto(origin+'/');await page.getByText('Document Studio listo',{exact:true}).waitFor();page.once('dialog',d=>d.accept());await page.locator('#clear').click();await page.getByText('Datos borrados',{exact:true}).waitFor();await page.goto(origin+'/classroom');await page.getByText('Classroom Manager listo',{exact:true}).waitFor();assert.equal(await page.locator('#group option').count(),0);
 await context.close();
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
