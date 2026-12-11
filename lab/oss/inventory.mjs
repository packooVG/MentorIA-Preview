import fs from 'node:fs';
import path from 'node:path';
const lock=JSON.parse(fs.readFileSync('package-lock.json','utf8'));
const allowed=new Set(['MIT','Apache-2.0','BSD-2-Clause','BSD-3-Clause','ISC','0BSD','MPL-2.0','CC0-1.0','Unlicense']);
const rows=[],blocks=[],issues=[];
for(const [dir,meta] of Object.entries(lock.packages??{})){
 if(!dir)continue;
 if(!dir.startsWith('node_modules/')||dir.split('/').includes('..')||meta.link){issues.push('Unexpected package location: '+dir);continue;}
 const folder=path.resolve(dir); if(!fs.existsSync(folder)){if(!meta.optional)issues.push('Missing installed dependency '+dir);continue;}
 const p=JSON.parse(fs.readFileSync(path.join(folder,'package.json'),'utf8'));
 const id=p.name+'@'+p.version; const license=p.license??meta.license??'UNKNOWN';
 if(p.version!==meta.version)issues.push('Version mismatch '+id);
 if(!meta.integrity||!String(meta.resolved??'').startsWith('https://registry.npmjs.org/'))issues.push('Unverified registry integrity '+id);
 if(!allowed.has(license))issues.push('Review license '+id+' '+JSON.stringify(license));
 if(license==='MPL-2.0'&&!meta.dev)issues.push('MPL runtime dependency requires review '+id);
 const files=fs.readdirSync(folder).filter(n=>/^(licen[cs]e|copying|notice|copyright)([._-].*)?$/i.test(n)&&fs.statSync(path.join(folder,n)).isFile());
 if(!files.length)issues.push('Missing license text '+id);
 rows.push({path:dir,name:p.name,version:p.version,license,integrity:meta.integrity,dev:!!meta.dev,licenseFiles:files});
 blocks.push('## '+id+' — '+JSON.stringify(license)+'\n'+files.map(n=>'### '+n+'\n'+fs.readFileSync(path.join(folder,n),'utf8')).join('\n\n'));
}
fs.mkdirSync('reports',{recursive:true});
fs.writeFileSync('reports/license-inventory.json',JSON.stringify({rows,issues},null,2));
fs.writeFileSync('reports/THIRD_PARTY_NOTICES.md','# Installed dependency notices — laboratory\n\n'+blocks.join('\n\n'));
console.log(JSON.stringify({installed:rows.length,issues},null,2));
if(issues.length)process.exitCode=1;
