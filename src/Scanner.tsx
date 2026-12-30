import {useEffect,useRef,useState} from 'react';
import {Camera,ScanBarcode,ImagePlus, X, Search} from 'lucide-react';
import type {IScannerControls} from '@zxing/browser';
import {normalizeCode} from './products';
export default function Scanner({onCode,busy,visible}:{onCode:(code:string)=>void;busy:boolean;visible:boolean}){
 const video=useRef<HTMLVideoElement>(null),file=useRef<HTMLInputElement>(null),controls=useRef<IScannerControls|null>(null),live=useRef(false);
 const [active,setActive]=useState(false),[starting,setStarting]=useState(false),[reading,setReading]=useState(false),[manual,setManual]=useState(''),[error,setError]=useState('');
 const stop=()=>{live.current=false;controls.current?.stop();controls.current=null;const stream=video.current?.srcObject;if(stream instanceof MediaStream)stream.getTracks().forEach(t=>t.stop());if(video.current)video.current.srcObject=null;setActive(false);setStarting(false)};
 useEffect(()=>{if(!visible)stop()},[visible]);
 useEffect(()=>()=>{live.current=false;controls.current?.stop();const stream=video.current?.srcObject;if(stream instanceof MediaStream)stream.getTracks().forEach(t=>t.stop())},[]);
 async function start(){
  if(!navigator.mediaDevices?.getUserMedia){setError('La cámara necesita HTTPS y un navegador compatible. Usa una foto o introduce el código.');return}
  setError('');setStarting(true);setActive(true);live.current=true;
  try {
   const {BrowserMultiFormatReader}=await import('@zxing/browser');
   if(!live.current||!video.current)return;
   const reader=new BrowserMultiFormatReader();
   const c=await reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'}},audio:false},video.current,(result,_error,controller)=>{
    if(!live.current||!result)return;
    const value=normalizeCode(result.getText());if(!value)return;
    controller.stop();stop();setManual(value);onCode(value)
   });
   if(!live.current)c.stop();else controls.current=c;
  }catch{if(live.current){stop();setError('No se pudo acceder a la cámara. Comprueba los permisos o usa una foto del código.')}}finally{setStarting(false)}
 }
 async function picture(selected?:File){
  if(!selected)return;stop();setReading(true);setError('');const url=URL.createObjectURL(selected);
  try{const {BrowserMultiFormatReader}=await import('@zxing/browser');const reader=new BrowserMultiFormatReader();const result=await reader.decodeFromImageUrl(url);const value=normalizeCode(result.getText());if(!value)throw Error();setManual(value);onCode(value)}
  catch{setError('No se ha podido leer el código. Prueba con una foto nítida, sin reflejos, o introdúcelo manualmente.')}
  finally{URL.revokeObjectURL(url);setReading(false);if(file.current)file.current.value=''}
 }
 return <section className="panel scanner-panel">
  <div className="section-title"><span className="feature-icon"><ScanBarcode size={22}/></span><div><h2>Escanear código</h2><p>Encuentra el producto exacto.</p></div></div>
  <div className={'viewfinder '+(active?'active':'')}><video ref={video} muted playsInline autoPlay hidden={!active}/><div className="brackets"><i/><i/><i/><i/></div>{!active&&<div className="viewfinder-content"><ScanBarcode size={57} strokeWidth={1.2}/><span>Enfoca el código de barras</span></div>}{starting&&<div className="viewfinder-content">Abriendo cámara…</div>}</div>
  <button className="primary full" disabled={busy||reading} onClick={active?stop:start}>{active?<X size={19}/>:<Camera size={19}/>} {active?'Cerrar cámara':'Abrir cámara'}</button>
  <button className="secondary full" onClick={()=>file.current?.click()} disabled={busy||reading}>{<ImagePlus size={19}/>} {reading?'Leyendo foto…':'Leer código desde una foto'}</button>
  <input hidden ref={file} type="file" accept="image/*" aria-label="Foto del código de barras" onChange={e=>void picture(e.target.files?.[0])}/>
  <div className="or"><span/> o escribe el código <span/></div>
  <form className="input-row" onSubmit={e=>{e.preventDefault();const c=normalizeCode(manual);if(c){setError('');onCode(c)}else setError('El código debe tener 8, 12, 13 o 14 dígitos.')}}><input aria-label="Código de barras" inputMode="numeric" placeholder="841…" value={manual} onChange={e=>setManual(e.target.value)}/><button className="primary icon-button" aria-label="Buscar código" disabled={busy}><Search size={20}/></button></form>
  {error&&<p className="error" role="alert">{error}</p>}
 </section>
}
