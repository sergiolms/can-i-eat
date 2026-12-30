import {useEffect,useId,useRef,useState} from 'react';
import {Camera,ScanBarcode,ImagePlus, X, Search,ChevronDown,Keyboard} from 'lucide-react';
import type {IScannerControls} from '@zxing/browser';
import {normalizeCode} from './products';
export default function Scanner({onCode,busy,visible}:{onCode:(code:string)=>void;busy:boolean;visible:boolean}){
 const manualId=useId();
 const video=useRef<HTMLVideoElement>(null),file=useRef<HTMLInputElement>(null),controls=useRef<IScannerControls|null>(null),live=useRef(false);
 const [manualOpen,setManualOpen]=useState(false);const attempt=useRef(0);const [active,setActive]=useState(false),[starting,setStarting]=useState(false),[reading,setReading]=useState(false),[manual,setManual]=useState(''),[error,setError]=useState('');
 const stop=()=>{attempt.current++;live.current=false;controls.current?.stop();controls.current=null;const stream=video.current?.srcObject;if(stream instanceof MediaStream)stream.getTracks().forEach(t=>t.stop());if(video.current)video.current.srcObject=null;setActive(false);setStarting(false)};
 useEffect(()=>{if(!visible)stop()},[visible]);
 useEffect(()=>{const onHide=()=>{if(document.hidden)stop()};document.addEventListener('visibilitychange',onHide);return()=>document.removeEventListener('visibilitychange',onHide)},[]);
 useEffect(()=>()=>{live.current=false;controls.current?.stop();const stream=video.current?.srcObject;if(stream instanceof MediaStream)stream.getTracks().forEach(t=>t.stop())},[]);
 async function start(){
  if(!navigator.mediaDevices?.getUserMedia){setError('La cámara necesita HTTPS y un navegador compatible. Usa una foto o introduce el código.');return}
  setError('');setStarting(true);setActive(true);live.current=true;const id=++attempt.current;
  try {
   const {BrowserMultiFormatReader}=await import('@zxing/browser');
   if(!live.current||attempt.current!==id||!video.current)return;
   const reader=new BrowserMultiFormatReader();
   const c=await reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'}},audio:false},video.current,(result,_error,controller)=>{
    if(!live.current||attempt.current!==id||!result)return;
    const value=normalizeCode(result.getText());if(!value)return;
    controller.stop();stop();setManual(value);onCode(value)
   });
   if(!live.current||attempt.current!==id)c.stop();else controls.current=c;
  }catch{if(live.current&&attempt.current===id){stop();setError('No se pudo acceder a la cámara. Comprueba los permisos o usa una foto del código.')}}finally{if(attempt.current===id)setStarting(false)}
 }
 async function picture(selected?:File){
  if(!selected)return;stop();setReading(true);setError('');const url=URL.createObjectURL(selected);const id=attempt.current;
  try{const {BrowserMultiFormatReader}=await import('@zxing/browser');const reader=new BrowserMultiFormatReader();const result=await reader.decodeFromImageUrl(url);const value=normalizeCode(result.getText());if(!value)throw Error();if(attempt.current===id){setManual(value);onCode(value)}}
  catch{if(attempt.current===id)setError('No se ha podido leer el código. Prueba con una foto nítida, sin reflejos, o introdúcelo manualmente.')}
  finally{URL.revokeObjectURL(url);setReading(false);if(file.current)file.current.value=''}
 }
 return <section className="panel scanner-panel" aria-label="Escanear código">
  <div className="scanner-heading"><span className="action-art scan-art" aria-hidden="true"><ScanBarcode size={28}/><i className="scan-art-line"/></span><div><h2>Escanear código</h2><p>Encuentra el producto exacto.</p></div></div>
  <div className="viewfinder" hidden={!active}><video ref={video} muted playsInline autoPlay hidden={!active}/><div className="brackets"><i/><i/><i/><i/><span className="live-scan-line"/></div>{starting&&<div className="viewfinder-content" role="status">Abriendo cámara…</div>}</div>
  <div className="scanner-actions"><button className="primary" disabled={busy||reading} onClick={active?stop:start}>{active?<X size={19}/>:<Camera size={19}/>} {active?'Cerrar cámara':'Abrir cámara'}</button>
  <button className="secondary" onClick={()=>file.current?.click()} disabled={busy||reading}><ImagePlus size={19}/>{reading?'Leyendo foto…':'Desde una foto'}</button></div>
  <input hidden ref={file} type="file" accept="image/*" aria-label="Foto del código de barras" onChange={e=>void picture(e.target.files?.[0])}/>
  <button className="manual-toggle text-button" aria-expanded={manualOpen} aria-controls={manualId} onClick={()=>setManualOpen(x=>!x)}><Keyboard size={18}/>Introducir código manualmente<ChevronDown className={manualOpen?'rotated':''} size={16}/></button>
  <form hidden={!manualOpen} id={manualId} className="input-row" onSubmit={e=>{e.preventDefault();const c=normalizeCode(manual);if(c){setError('');(document.activeElement as HTMLElement)?.blur();onCode(c)}else setError('El código debe tener 8, 12, 13 o 14 dígitos.')}}><input aria-label="Código de barras" inputMode="numeric" autoComplete="off" enterKeyHint="search" placeholder="841…" value={manual} onChange={e=>setManual(e.target.value)}/><button className="primary icon-button" aria-label="Buscar código" disabled={busy||reading}><Search size={20}/></button></form>
  {error&&<p className="error" role="alert">{error}</p>}
 </section>
}
