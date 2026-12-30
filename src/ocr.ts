import type {Worker} from 'tesseract.js';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
const MAX_SIZE=30*1024*1024,MAX_FILES=12,MAX_PAGES=20;
export async function extractMenu(files:File[], onProgress:(message:string)=>void,signal:AbortSignal):Promise<string>{
 if(!files.length)throw Error('Selecciona al menos una imagen o PDF.');
 if(files.length>MAX_FILES)throw Error('Selecciona hasta 12 archivos por consulta.');
 if(files.some(f=>f.size>MAX_SIZE))throw Error('Cada archivo debe ocupar menos de 30 MB.');
 let worker:Worker|undefined;
 let aborted=false;
 const abort=()=>{aborted=true;void worker?.terminate()};
 signal.addEventListener('abort',abort,{once:true});
 function ensure(){if(aborted||signal.aborted)throw new DOMException('Cancelado','AbortError')}
 async function recognize(input:File|HTMLCanvasElement,label:string){
  ensure();
  if(!worker){
   onProgress('Preparando el lector de texto en español…');
   const {createWorker}=await import('tesseract.js');
   worker=await createWorker('spa+eng',1,{workerPath:new URL(workerUrl,location.href).href,corePath:new URL('./ocr-assets/',document.baseURI).href,langPath:new URL('./ocr-assets/',document.baseURI).href,logger:m=>{if(m.status==='recognizing text')onProgress(label+' · '+Math.round(m.progress*100)+' %')}});
  }
  ensure();onProgress(label);
  const result=await worker.recognize(input);ensure();return result.data.text;
 }
 const outputs:string[]=[];
 try{
  for(const [i,file] of files.entries()){
   ensure();const label=`Archivo ${i+1} de ${files.length}`;onProgress(label);
   if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
    const pdfjs=await import('pdfjs-dist');
    const pdfWorker=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjs.GlobalWorkerOptions.workerSrc=pdfWorker;
    const doc=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,cMapUrl:new URL('./pdf-cmaps/',document.baseURI).href,cMapPacked:true,standardFontDataUrl:new URL('./pdf-fonts/',document.baseURI).href}).promise;
    try{
     if(doc.numPages>MAX_PAGES)throw Error('El PDF supera 20 páginas. Divídelo en archivos más pequeños.');
     for(let p=1;p<=doc.numPages;p++){
      ensure();const page=await doc.getPage(p);onProgress(label+` · página ${p}/${doc.numPages}`);
      const content=await page.getTextContent();
      const rows=new Map<number,{x:number;text:string}[]>();
      for(const item of content.items){if('str' in item && item.str.trim()){const y=Math.round(item.transform[5]/3)*3;const row=rows.get(y)||[];row.push({x:item.transform[4],text:item.str});rows.set(y,row)}}
      const extracted=[...rows.entries()].sort((a,b)=>b[0]-a[0]).map(([,row])=>row.sort((a,b)=>a.x-b.x).map(i=>i.text).join(' ')).join('\n');
      if(extracted.trim().length>20)outputs.push(extracted);
      else {
       const view=page.getViewport({scale:1.75});const canvas=document.createElement('canvas');
       canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);
       const ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo preparar la página.');
       await page.render({canvasContext:ctx,viewport:view}).promise;
       outputs.push(await recognize(canvas,label+` · página ${p}/${doc.numPages}`));canvas.width=0;canvas.height=0;
      }
      page.cleanup();
     }
    }finally{await doc.destroy()}
   }else if(file.type.startsWith('image/')||/\.(jpe?g|png|webp|bmp|heic|heif|tiff?)$/i.test(file.name)){
    outputs.push(await recognize(file,label+' · leyendo imagen'));
   }else throw Error('Formato no admitido. Usa una imagen o PDF.');
  }
  const result=outputs.join('\n\n').trim();if(!result)throw Error('No se ha podido leer texto. Prueba otra foto o pega el texto manualmente.');
  return result;
 }finally{signal.removeEventListener('abort',abort);if(worker)try{await worker.terminate()}catch{/* already terminated */}}
}
