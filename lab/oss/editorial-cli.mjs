import {readFile,writeFile} from 'node:fs/promises';
import {getEntry,entries,coverageMap,duplicates} from './curriculum.mjs';
import {review} from './academic-factory.mjs';
import {reviewFingerprint} from './academic-excellence.mjs';
const [cmd,id,input,output]=process.argv.slice(2);
if(cmd==='queue'){console.log(JSON.stringify({total:entries.length,coverage:coverageMap,duplicates,queue:entries.map(e=>({id:e.id,topic:e.topic,source:e.source,fingerprint:reviewFingerprint(e),state:e.editorial.state}))},null,2))}
else if(cmd==='review'){const entry=getEntry(id);if(!entry||!input||!output)throw Error('Uso: review ID decision.json record.json');const d=JSON.parse(await readFile(input,'utf8'));const r=review(entry,d);await writeFile(output,JSON.stringify(r,null,2),{flag:'wx'});console.log('Registro local de revisión creado; no publica ni altera catálogo.')}
else throw Error('Uso: queue | review ID decision.json record.json');
