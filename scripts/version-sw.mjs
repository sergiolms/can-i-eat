import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const index=await readFile('dist/index.html','utf8');
const sw=await readFile('dist/sw.js','utf8');
const hash=createHash('sha256').update(index).digest('hex').slice(0,12);
await writeFile('dist/sw.js',sw.replace('can-i-eat-shell-v1','can-i-eat-shell-'+hash));
