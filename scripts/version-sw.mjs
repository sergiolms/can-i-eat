import {readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const index=await readFile('dist/index.html','utf8');
const sw=await readFile('dist/sw.js','utf8');
const hash=createHash('sha256').update(index).digest('hex').slice(0,12);
const authAssets=(await readdir('dist/assets')).filter(name=>/^firebase-auth-.*\.js$/.test(name)).map(name=>'./assets/'+name);
await writeFile('dist/sw.js',sw.replace('can-i-eat-shell-v1','can-i-eat-shell-'+hash).replace('const AUTH_ASSETS=[];',`const AUTH_ASSETS=${JSON.stringify(authAssets)};`));
