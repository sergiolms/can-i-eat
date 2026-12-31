import {preparePaddleAssets} from './prepare-paddle-assets.mjs';
await preparePaddleAssets();
import {mkdir,copyFile,cp} from 'node:fs/promises';
const dir='public/ocr-assets';
await mkdir(dir,{recursive:true});
for(const f of ['tesseract-core-lstm.wasm.js','tesseract-core-simd-lstm.wasm.js'])await copyFile('node_modules/tesseract.js-core/'+f,dir+'/'+f);
for(const lang of ['spa','eng'])await copyFile('node_modules/@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz',dir+'/'+lang+'.traineddata.gz');
await cp('node_modules/pdfjs-dist/cmaps','public/pdf-cmaps',{recursive:true});
await cp('node_modules/pdfjs-dist/standard_fonts','public/pdf-fonts',{recursive:true});
