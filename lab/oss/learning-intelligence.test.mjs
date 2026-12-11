import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {unzipSync,strFromU8} from 'fflate';
import {dashboard,dashboardReport} from './learning-intelligence.mjs';
import {evalImport} from './classroom.mjs';
import {instrument} from './evaluation.mjs';
import {studioServer} from './studio-server.mjs';
function fixture(){
 const cats=[{id:'c1',label:'Actividades',weight:40},{id:'c2',label:'Proyecto',weight:60}];
 let g={id:'QA-G1',grade:'3',students:['QA-A','QA-B','QA-C'],periods:[{id:'P1',label:'Periodo 1',start:'2026-10-01',end:'2026-10-31',categories:cats},{id:'P2',label:'Periodo 2',start:'2026-11-01',end:'2026-11-30',categories:cats}],attendance:[{periodId:'P2',code:'QA-A',date:'2026-11-02',status:'P'},{periodId:'P2',code:'QA-B',date:'2026-11-02',status:'A'}],grades:[{periodId:'P1',code:'QA-A',categoryId:'c1',value:6},{periodId:'P1',code:'QA-A',categoryId:'c2',value:6},{periodId:'P2',code:'QA-A',categoryId:'c1',value:8},{periodId:'P2',code:'QA-A',categoryId:'c2',value:10},{periodId:'P2',code:'QA-B',categoryId:'c1',value:0}],evidence:[],plans:[]};
 const rec=(mode,code,vals)=>{const i=instrument('exc-math-g3',mode);return {resourceId:i.resourceId,mode:i.mode,revision:i.revision,code,scores:i.items.map((q,k)=>({id:q.id,value:vals[k]}))}};
 g=evalImport(g,'P2','2026-11-03',rec('formativa','QA-A',[2,1,null]));g=evalImport(g,'P2','2026-11-04',rec('formativa','QA-B',[0,0,2]));g=evalImport(g,'P2','2026-11-05',rec('diagnostica','QA-A',[2,2,2]));
 g.plans=[{id:'p1',periodId:'P2',code:'QA-A',evidenceId:g.evidence[0].id,action:'Reforzar equivalencias con tiras.',due:'2026-11-10',status:'pendiente'},{id:'p2',periodId:'P2',code:'QA-B',evidenceId:g.evidence[1].id,action:'Modelar fracciones.',due:'2026-11-20',status:'en_proceso'},{id:'p3',periodId:'P2',code:'QA-A',evidenceId:g.evidence[2].id,action:'Transferencia.',due:'2026-11-08',status:'cerrado'}];
 return {group:g,periodId:'P2',comparePeriodId:'P1',asOf:'2026-11-15'};
}
test('learning: curriculum indicators, missing evidence, modes, denominators and intervention dates',()=>{
 const input=fixture(),d=dashboard(input);assert.equal(d.totals.students,3);assert.equal(d.totals.meanGrade,9.2);assert.equal(d.totals.attendanceRate,50);assert.equal(d.totals.attendancePending,1);assert.equal(d.totals.withoutEvidence,1);assert.equal(d.totals.assessments,3);assert.equal(d.totals.open,2);assert.equal(d.totals.closed,1);assert.equal(d.totals.overdue,1);assert.equal(d.fields[0].students,2);
 const eq=d.criteria.find(c=>c.mode==='formativa'&&c.skill==='equivalencia');assert.equal(eq.complete,2);assert.equal(eq.mean,37.5);assert.equal(eq.withoutRecord,1);const comp=d.criteria.find(c=>c.mode==='formativa'&&c.skill==='comparacion');assert.equal(comp.complete,1);assert.equal(comp.pending,1);assert.equal(comp.mean,100);assert.equal(d.criteria.find(c=>c.mode==='diagnostica'&&c.skill==='equivalencia').mean,100);
 assert.equal(d.students.find(r=>r.code==='QA-A').criteriaPending,1);assert.equal(d.students.find(r=>r.code==='QA-C').weighted,null);
 const duplicate={...input.group.evidence[0],id:'latest',date:'2026-11-06'};input.group.evidence.push(duplicate);const x=dashboard(input);assert.equal(x.totals.assessments,4);assert.equal(x.criteria.find(c=>c.mode==='formativa'&&c.skill==='equivalencia').observed,2);
});
test('learning: paired period comparison, incompatible weights and invalid context',()=>{
 const input=fixture(),d=dashboard(input);assert.equal(d.comparison.compatible,true);assert.equal(d.comparison.pairedCount,1);assert.equal(d.comparison.meanDelta,3.2);assert.deepEqual(d.comparison.pairs,[{code:'QA-A',before:6,after:9.2,delta:3.2}]);
 const changed=structuredClone(input);changed.group.periods[0].categories=[{id:'c1',label:'Actividades',weight:50},{id:'c2',label:'Proyecto',weight:50}];const x=dashboard(changed);assert.equal(x.comparison.compatible,false);assert.equal(x.comparison.meanDelta,null);assert.equal(x.comparison.pairedCount,0);
 assert.throws(()=>dashboard({...input,comparePeriodId:'P2'}));assert.throws(()=>dashboard({...input,asOf:'2026-10-31'}));assert.throws(()=>dashboard({...input,asOf:'2026-11-31'}));assert.throws(()=>dashboard({...input,periodId:'bad'}));
 assert.equal(dashboard({...input,asOf:'2026-11-10'}).totals.overdue,0);
});
test('learning: editable report and JSON evidence',async()=>{
 await fs.mkdir('reports',{recursive:true});const input=fixture(),d=dashboard(input);await fs.writeFile('reports/learning-summary.json',JSON.stringify(d,null,2));const bytes=await dashboardReport(input);await fs.writeFile('reports/learning-report.docx',bytes);const xml=strFromU8(unzipSync(new Uint8Array(bytes))['word/document.xml']);assert.match(xml,/QA-A/);assert.match(xml,/sep\.gob\.mx/);assert.match(xml,/Reforzar equivalencias/);assert.match(xml,/Diferencia media: 3.2/);assert.match(xml,/<w:tbl>/);
});
test('learning browser: shared IndexedDB, comparisons, filters, export, origin and accessibility',async()=>{
 const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{browser=await chromium.launch();const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/learning');await page.getByText('Indicadores actualizados',{exact:true}).waitFor();
 await page.evaluate(async g=>{const db=new Dexie('MentorIA_DocumentStudio_QA_v1');await db.open();await db.table('classrooms').put(g);db.close()},fixture().group);
 await page.reload();await page.getByText('Indicadores actualizados',{exact:true}).waitFor();await page.locator('#learn-period').selectOption('P2');await page.locator('#learn-compare').selectOption('P1');await page.locator('#learn-date').fill('2026-11-15');await page.locator('#learn-refresh').click();await page.getByText('Indicadores actualizados',{exact:true}).waitFor();assert.match(await page.locator('#learn-comparison').innerText(),/Diferencia media: 3.2/);assert.equal(await page.locator('#learn-students tr').count(),3);
 await page.locator('#learn-filter').selectOption('evidence');assert.equal(await page.locator('#learn-students tr').count(),1);assert.match(await page.locator('#learn-students').innerText(),/QA-C/);await page.locator('#learn-filter').selectOption('overdue');assert.match(await page.locator('#learn-students').innerText(),/QA-A/);await page.locator('#learn-filter').selectOption('all');assert.match(await page.locator('#learn-criteria').innerText(),/formativa/);assert.match(await page.locator('#learn-plans').innerText(),/Vencido/);
 const csv=page.waitForEvent('download');await page.locator('#learn-csv').click();await(await csv).saveAs('reports/browser-learning.csv');assert.match(await fs.readFile('reports/browser-learning.csv','utf8'),/QA-C/);
 const doc=page.waitForEvent('download');await page.locator('#learn-word').click();await(await doc).saveAs('reports/browser-learning.docx');assert.match(strFromU8(unzipSync(new Uint8Array(await fs.readFile('reports/browser-learning.docx')))['word/document.xml']),/Diferencia media: 3.2/);
 const src=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(src);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/learning-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))));assert.deepEqual(errors,[]);
 await page.screenshot({path:'reports/learning-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/learning-desktop.png',fullPage:true});
 assert.equal((await fetch(origin+'/learning-summary',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},body:'{}'})).status,403);assert.equal((await fetch(origin+'/learning-summary',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:'{}'})).status,400);
 await page.locator('#learn-date').fill('2026-11-16');await page.locator('#learn-date').dispatchEvent('change');assert.equal(await page.locator('#learn-data').isVisible(),false);
 await context.close();
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
