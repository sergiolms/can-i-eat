import {readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const index=await readFile('dist/index.html','utf8');
const sw=await readFile('dist/sw.js','utf8');
// Include lazy JS, CSS and module workers in the same versioned shell. Large
// OCR/AI weights and WASM remain demand-loaded, not part of installation.
const codeAssets=(await readdir('dist/assets')).filter(name=>/\.(?:js|mjs|css)$/.test(name)).sort().map(name=>'./assets/'+name);
const hash=createHash('sha256').update(index).update(sw).update(JSON.stringify(codeAssets)).digest('hex').slice(0,12);
await writeFile('dist/sw.js',sw.replace('can-i-eat-shell-v1','can-i-eat-shell-'+hash).replace('const CODE_ASSETS=[];',`const CODE_ASSETS=${JSON.stringify(codeAssets)};`));
