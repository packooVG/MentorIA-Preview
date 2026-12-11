import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {W,H,corners,geometry,bits,bitX,homography,project,inspectPro} from './scanner-pro-core.mjs';
import {proTemplate,validateReview,event,verifyChain} from './scanner-pro.mjs';
import {studioServer} from './studio-server.mjs';
const form=count=>proTemplate({count,form:'QA-FORM',key:'ABCD'.repeat(13).slice(0,count)});
function sheet(t){
 const g=new Uint8Array(W*H).fill(255);
 const fill=(x,y,r,circle=false)=>{for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++)if(!circle||dx*dx+dy*dy<=r*r)g[(y+dy)*W+x+dx]=0};
 for(const [x,y] of corners)fill(x,y,25);bits(t.token).forEach((b,i)=>{if(b)fill(bitX(i),150,8)});
 const expected=[];for(const r of geometry(t.count)){let status='single',choice='ABCD'[(r.row-1)%4];if(r.row===2){fill(r.xs[0],r.y,10,true);fill(r.xs[2],r.y,10,true);status='multiple';choice=null}else if(r.row===3){status='blank';choice=null}else if(r.row===4){fill(r.xs[0],r.y,4,true);status='ambiguous';choice=null}else fill(r.xs[(r.row-1)%4],r.y,10,true);expected.push({status,choice})}
 return {g,expected};
}
function photo(t,variant){
 const {g,expected}=sheet(t),w=variant.w??1200,h=variant.h??1560,quad=variant.quad??[[90,75],[1100,110],[1130,1470],[70,1440]],m=homography(quad,[[0,0],[W-1,0],[W-1,H-1],[0,H-1]]),data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const [u,v]=project(m,x,y),ix=Math.round(u),iy=Math.round(v);let value=ix>=0&&ix<W&&iy>=0&&iy<H?g[iy*W+ix]:190;
  if(variant.shadow&&ix>=0&&ix<W&&iy>=0&&iy<H)value=value*(.57+.40*x/w)+8; if(variant.noise)value+=((x*13+y*17)%15)-7;
  const p=(y*w+x)*4;data[p]=data[p+1]=data[p+2]=value;data[p+3]=255}
 return {image:{width:w,height:h,data},expected};
}
test('pro: synthetic perspective, rotations, gradients and noise across four capacities',async()=>{
 const cases=[{name:'perspective-shadow-noise',shadow:true,noise:true},{name:'rotate-90',w:1560,h:1200,quad:[[1460,75],[1430,1100],[90,1140],[80,60]],shadow:true},{name:'rotate-180',quad:[[1120,1460],[80,1440],[90,70],[1100,90]]},{name:'rotate-270',w:1560,h:1200,quad:[[90,1120],[80,80],[1460,90],[1440,1100]],noise:true}];const report=[];
 for(const count of [10,20,30,50])for(const v of cases){const t=form(count),{image,expected}=photo(t,v),r=inspectPro(image,t);assert.deepEqual(r.rows.map(({status,choice})=>({status,choice})),expected,count+' '+v.name);report.push({count,condition:v.name,rows:count,exact:count,accepted:true,points:r.points})}
 await fs.mkdir('reports',{recursive:true});await fs.writeFile('reports/pro-synthetic-metrics.json',JSON.stringify({cases:report,totalRows:report.reduce((s,r)=>s+r.rows,0),note:'Controlled generated raster fixtures, not field accuracy.'},null,2));
});
test('pro: rejects wrong version, missing markers, cropped and mirrored sheet',()=>{
 const t=form(10),{image}=photo(t,{});assert.throws(()=>inspectPro(image,form(20)));
 const missing=structuredClone(image);for(let y=0;y<250;y++)for(let x=0;x<250;x++){const p=(y*missing.width+x)*4;missing.data[p]=missing.data[p+1]=missing.data[p+2]=255}assert.throws(()=>inspectPro(missing,t));
 const mirror=photo(t,{quad:[[1100,75],[90,110],[70,1470],[1130,1440]]});assert.throws(()=>inspectPro(mirror.image,t));
 const crop=photo(t,{quad:[[-30,75],[1100,110],[1130,1470],[-40,1440]]});assert.throws(()=>inspectPro(crop.image,t));
 assert.throws(()=>geometry(40));assert.throws(()=>proTemplate({count:10,form:'QA-X',key:'AB'}));
});
function review(t){return {template:t,code:'QA-A',confirmed:true,rows:geometry(t.count).map((r,i)=>({row:r.row,status:'single',choice:t.key[i],densities:'ABCD'.split('').map(c=>c===t.key[i]?1:0),final:t.key[i],reviewed:true,reason:''}))}}
test('pro: explicit review, key score, correction event and tamper detection',()=>{
 const t=form(10),r=review(t);assert.equal(validateReview(r).correct,10);assert.throws(()=>validateReview({...r,confirmed:false}));const bad=structuredClone(r);bad.rows[0].reviewed=false;assert.throws(()=>validateReview(bad));bad.rows[0].reviewed=true;bad.rows[0].final='B';assert.throws(()=>validateReview(bad));bad.rows[0].reason='Corrección QA';assert.equal(validateReview(bad).correct,9);
 const e=event({review:r,sequence:1,previous:'0'.repeat(64),at:'2026-12-11T00:00:00Z',action:'create'}),c=event({review:bad,sequence:2,previous:e.hash,at:'2026-12-11T00:01:00Z',action:'correction',reason:'Revisión física QA'});assert.equal(verifyChain([e,c]).count,2);assert.equal(e.review.correct,10);const tamper=structuredClone(c);tamper.review.correct=10;assert.throws(()=>verifyChain([e,tamper]));assert.throws(()=>verifyChain([c]));assert.throws(()=>verifyChain([e,{...c,previous:'0'.repeat(64)}]));
});
test('pro browser: PNG/JPEG/WebP batch, PDF, mandatory review, append-only correction, export, origin and axe',async()=>{
 await fs.mkdir('reports',{recursive:true});const server=studioServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;let browser;
 try{browser=await chromium.launch();const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const page=await context.newPage();const errors=[],posts=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST')posts.push(r.postData()??'')});
 await page.goto(origin+'/scanner-pro');await page.getByText('Scanner Pro listo',{exact:true}).waitFor();await page.locator('#pro-count').selectOption('50');await page.locator('#pro-key').fill(form(50).key);await page.locator('#pro-template').click();await page.getByText('Plantilla Pro lista',{exact:true}).waitFor();
 const png=page.waitForEvent('download');await page.locator('#pro-png').click();await(await png).saveAs('reports/pro-sheet-50.png');await page.emulateMedia({media:'print'});assert.equal(await page.locator('#pro-files').isVisible(),false);await page.pdf({path:'reports/pro-sheet-50.pdf',format:'A4'});await page.emulateMedia({media:'screen'});
 await page.locator('#pro-count').selectOption('10');await page.locator('#pro-key').fill(form(10).key);await page.locator('#pro-template').click();await page.getByText('Plantilla Pro lista',{exact:true}).waitFor();
 const images=await page.evaluate(()=>{const c=document.querySelector('#pro-sheet'),ctx=c.getContext('2d');for(let i=0;i<10;i++){ctx.beginPath();ctx.fillStyle='#000';ctx.arc(165+55*(i%4),300+38*i,10,0,Math.PI*2);ctx.fill()}
 const d=document.createElement('canvas');d.width=1500;d.height=1100;const x=d.getContext('2d');x.fillStyle='#ddd';x.fillRect(0,0,1500,1100);x.translate(1450,50);x.rotate(Math.PI/2);x.drawImage(c,0,0);
 const invalid=document.createElement('canvas');invalid.width=1000;invalid.height=1400;invalid.getContext('2d').fillStyle='#fff';invalid.getContext('2d').fillRect(0,0,1000,1400);
 return [c.toDataURL('image/png'),d.toDataURL('image/jpeg',.65),d.toDataURL('image/webp',.7),invalid.toDataURL('image/png')].map(s=>s.split(',')[1])});
 const types=['image/png','image/jpeg','image/webp','image/png'];await fs.writeFile('reports/pro-marked-rotated.jpg',Buffer.from(images[1],'base64'));await fs.writeFile('reports/pro-marked.webp',Buffer.from(images[2],'base64'));
 await page.locator('#pro-files').setInputFiles(images.map((b,i)=>({name:'qa-'+i+'.'+['png','jpg','webp','png'][i],mimeType:types[i],buffer:Buffer.from(b,'base64')})));await page.locator('#pro-read').click();await page.getByText('Lote procesado · 3 aceptadas para revisión de 4',{exact:true}).waitFor();assert.match(await page.locator('#pro-batch').innerText(),/rechazada/);
 await page.locator('#pro-select').selectOption('2');assert.equal(await page.locator('[data-final="1"]').inputValue(),'A');await page.locator('#pro-code').fill('QA-A');await page.locator('#pro-save').click();await page.getByText('Solicitud rechazada',{exact:true}).waitFor();
 for(let i=1;i<=10;i++)await page.locator('[data-checked="'+i+'"]').check();await page.locator('#pro-confirm').check();await page.locator('#pro-save').click();await page.getByText('Evento registrado',{exact:true}).waitFor();assert.match(await page.locator('#pro-result').innerText(),/10\/10/);
 await page.reload();await page.getByText('Scanner Pro listo',{exact:true}).waitFor();assert.match(await page.locator('#pro-history-status').innerText(),/1 eventos/);await page.getByRole('button',{name:'Corregir evento 1'}).click();await page.locator('[data-final="1"]').selectOption('B');await page.locator('[data-reason="1"]').fill('Corrección QA');await page.locator('#pro-correction-reason').fill('Segundo cotejo QA');for(let i=1;i<=10;i++)await page.locator('[data-checked="'+i+'"]').check();await page.locator('#pro-confirm').check();await page.locator('#pro-save').click();await page.getByText('Evento registrado',{exact:true}).waitFor();assert.match(await page.locator('#pro-result').innerText(),/9\/10/);
 const dl=page.waitForEvent('download');await page.locator('#pro-export').click();await(await dl).saveAs('reports/pro-audit.json');const history=JSON.parse(await fs.readFile('reports/pro-audit.json','utf8'));assert.equal(verifyChain(history).count,2);assert.equal(history[0].review.correct,10);assert.equal(history[1].review.correct,9);assert.ok(posts.every(p=>!p.includes('image/png')&&!images.some(b=>p.includes(b))));
 const src=await fs.readFile('node_modules/axe-core/axe.min.js','utf8');await page.evaluate(src);const a=await page.evaluate(()=>axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));await fs.writeFile('reports/pro-axe.json',JSON.stringify(a,null,2));assert.equal(a.violations.length,0,JSON.stringify(a.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))));assert.deepEqual(errors,[]);
 await page.screenshot({path:'reports/pro-mobile.png',fullPage:true});await page.setViewportSize({width:1280,height:900});await page.screenshot({path:'reports/pro-desktop.png',fullPage:true});
 assert.equal((await fetch(origin+'/pro-event',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.invalid'},body:'{}'})).status,403);assert.equal((await fetch(origin+'/pro-event',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:'{}'})).status,400);
 page.once('dialog',d=>d.accept());await page.locator('#pro-clear').click();await page.getByText('Historial borrado',{exact:true}).waitFor();assert.match(await page.locator('#pro-history-status').innerText(),/0 eventos/);await context.close();
 }finally{await browser?.close();await new Promise(r=>server.close(r))}
});
