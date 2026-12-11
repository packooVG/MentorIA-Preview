import {test,after,before} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {Document,Packer,Paragraph} from 'docx';
import PptxGenJS from 'pptxgenjs';
import {createTable,getCoreRowModel,getSortedRowModel} from '@tanstack/react-table';
let browser,server,origin;
before(async()=>{await fs.mkdir('reports',{recursive:true});});
test('DOCX: valid OOXML with synthetic educational content',async()=>{
 const data=await Packer.toBuffer(new Document({sections:[{children:[new Paragraph('MentorIA QA: Fracciones')]}]}));
 const f='reports/qa.docx';await fs.writeFile(f,data);assert.equal(data.subarray(0,2).toString(),'PK');
 assert.match(execFileSync('unzip',['-p',f,'word/document.xml'],{encoding:'utf8'}),/MentorIA QA: Fracciones/);
});
test('PPTX: valid OOXML and slide contents',async()=>{
 const p=new PptxGenJS();p.addSlide().addText('MentorIA QA',{x:1,y:1,w:5,h:1});const f='reports/qa.pptx';await p.writeFile({fileName:f});
 assert.match(execFileSync('unzip',['-p',f,'ppt/slides/slide1.xml'],{encoding:'utf8'}),/MentorIA QA/);
});
test('TanStack Table: sorting actual row model',()=>{
 const table=createTable({data:[{n:9},{n:3}],columns:[{accessorKey:'n'}],state:{sorting:[{id:'n',desc:false}]},onStateChange:()=>{},renderFallbackValue:null,getCoreRowModel:getCoreRowModel(),getSortedRowModel:getSortedRowModel()});
 assert.deepEqual(table.getSortedRowModel().rows.map(r=>r.original.n),[3,9]);
});
test('Chromium: Teacher Studio form, persistence, Dexie and accessibility',async()=>{
 const root=path.resolve('../..');const studio=await fs.readFile(path.join(root,'development/teacher-studio.html'));
 server=http.createServer((req,res)=>{if(req.url==='/studio'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(studio);}else{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch();const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();const errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/studio');
 await page.locator('[name=grade]').fill('3A');await page.locator('[name=topic]').fill('Fracciones');await page.locator('[name=goal]').fill('Comparar fracciones');await page.getByRole('button',{name:'Generar material'}).click();
 assert.match(await page.locator('#material-output').inputValue(),/Fracciones/);
 await page.locator('#save').click();await page.reload();await page.getByRole('button',{name:'Mis materiales'}).click();assert.match(await page.locator('#saved').innerText(),/Fracciones/);
 await page.addScriptTag({path:path.resolve('node_modules/dexie/dist/dexie.js')});
 const persisted=await page.evaluate(async()=>{const db=new Dexie('MentoriaSyntheticQA');db.version(1).stores({materials:'id'});await db.materials.put({id:1,title:'QA'});db.close();const reopened=new Dexie('MentoriaSyntheticQA');reopened.version(1).stores({materials:'id'});const x=await reopened.materials.get(1);await reopened.delete();return x.title;});
 assert.equal(persisted,'QA');
 await page.addScriptTag({path:path.resolve('node_modules/axe-core/axe.min.js')});const a11y=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/axe.json',JSON.stringify(a11y,null,2));
 assert.deepEqual(errors,[]);assert.equal(a11y.violations.length,0,JSON.stringify(a11y.violations.map(v=>({id:v.id,impact:v.impact}))));
 await context.close();
});
after(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));});
