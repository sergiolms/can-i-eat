import {useEffect,useRef,useState} from 'react';
import {Camera,ScanBarcode,ImagePlus, X, ArrowRight,Keyboard} from 'lucide-react';
import type {IScannerControls} from '@zxing/browser';
import {normalizeCode} from './products';
export default function Scanner({onCode,busy,visible,onManual}:{onCode:(code:string)=>void;busy:boolean;visible:boolean;onManual:()=>void}){
 const video=useRef<HTMLVideoElement>(null),file=useRef<HTMLInputElement>(null),controls=useRef<IScannerControls|null>(null),live=useRef(false);
 const [open,setOpen]=useState(false);const attempt=useRef(0);const [active,setActive]=useState(false),[starting,setStarting]=useState(false),[reading,setReading]=useState(false),[error,setError]=useState('');
 const stop=()=>{attempt.current++;live.current=false;controls.current?.stop();controls.current=null;const stream=video.current?.srcObject;if(stream instanceof MediaStream)stream.getTracks().forEach(t=>t.stop());if(video.current)video.current.srcObject=null;setActive(false);setStarting(false)};
 useEffect(()=>{if(!visible){stop();setOpen(false)}},[visible]);
 useEffect(()=>{const onHide=()=>{if(document.hidden)stop()};document.addEventListener('visibilitychange',onHide);return()=>document.removeEventListener('visibilitychange',onHide)},[]);
 useEffect(()=>()=>{live.current=false;controls.current?.stop();const stream=video.current?.srcObject;if(stream instanceof MediaStream)stream.getTracks().forEach(t=>t.stop())},[]);
 async function start(){
  setOpen(true);
  if(!navigator.mediaDevices?.getUserMedia){setError('La cámara necesita HTTPS y un navegador compatible. Usa una foto o introduce el código.');return}
  setError('');setStarting(true);setActive(true);live.current=true;const id=++attempt.current;
  try {
   const {BrowserMultiFormatReader}=await import('@zxing/browser');
   if(!live.current||attempt.current!==id||!video.current)return;
   const reader=new BrowserMultiFormatReader();
   const c=await reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'}},audio:false},video.current,(result,_error,controller)=>{
    if(!live.current||attempt.current!==id||!result)return;
    const value=normalizeCode(result.getText());if(!value)return;
    controller.stop();stop();onCode(value)
   });
   if(!live.current||attempt.current!==id)c.stop();else controls.current=c;
  }catch{if(live.current&&attempt.current===id){stop();setError('No se pudo acceder a la cámara. Comprueba los permisos o usa una foto del código.')}}finally{if(attempt.current===id)setStarting(false)}
 }
 async function picture(selected?:File){
  if(!selected)return;stop();setReading(true);setError('');const url=URL.createObjectURL(selected);const id=attempt.current;
  try{const {BrowserMultiFormatReader}=await import('@zxing/browser');const reader=new BrowserMultiFormatReader();const result=await reader.decodeFromImageUrl(url);const value=normalizeCode(result.getText());if(!value)throw Error();if(attempt.current===id){onCode(value)}}
  catch{if(attempt.current===id)setError('No se ha podido leer el código. Prueba con una foto nítida, sin reflejos, o introdúcelo manualmente.')}
  finally{URL.revokeObjectURL(url);setReading(false);if(file.current)file.current.value=''}
 }
 return <section className={'scanner-panel '+(open?'scanner-expanded':'')} aria-label="Escanear código">
  {!open&&<button className="action-tile scan-tile" disabled={busy||reading} onClick={start}><span className="action-art scan-art" aria-hidden="true"><ScanBarcode size={28}/><i className="scan-art-line"/></span><div><strong>Escanear código</strong><small>Producto del supermercado</small></div><ArrowRight size={21}/></button>}
  <div hidden={!open} className="scanner-inner"><div className="scanner-heading"><span className="action-art scan-art" aria-hidden="true"><ScanBarcode size={28}/></span><div><h2>Escanear código</h2><p>Enfoca el código de barras.</p></div><button className="icon-quiet" aria-label="Cerrar escáner" onClick={()=>{stop();setOpen(false);setError('')}}><X size={22}/></button></div>
  <div className="viewfinder" hidden={!active}><video ref={video} muted playsInline autoPlay hidden={!active}/><div className="brackets"><i/><i/><i/><i/><span className="live-scan-line"/></div>{starting&&<div className="viewfinder-content" role="status">Abriendo cámara…</div>}</div>
  <div className="scanner-actions">{!active&&<button className="primary" disabled={busy||reading} onClick={start}><Camera size={19}/>Abrir cámara</button>}<button className="secondary" onClick={()=>file.current?.click()} disabled={busy||reading}><ImagePlus size={19}/>{reading?'Leyendo foto…':'Desde una foto'}</button></div>
  <input hidden ref={file} type="file" accept="image/*" aria-label="Foto del código de barras" onChange={e=>void picture(e.target.files?.[0])}/>
  <button className="manual-toggle text-button" onClick={()=>{stop();setOpen(false);onManual()}}><Keyboard size={18}/>Escribir código</button>
  {error&&<p className="error" role="alert">{error}</p>}</div>
 </section>
}
