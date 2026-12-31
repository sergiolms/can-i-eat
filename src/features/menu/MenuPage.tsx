import { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, LockKeyhole, Link2, Plus, RefreshCw, ScanLine, X } from 'lucide-react';
import { Busy } from '../../shared/ui';
import { refreshApp } from '../../shared/pwa/update';
import { MenuEditor } from './MenuEditor';
import { useMenuDraft, type MenuInput } from './useMenuDraft';
import './MenuPage.css';

export function MenuPage({ onOpen, visible }: { onOpen: (menu: MenuInput) => void; visible: boolean }) {
  const fileInput = useRef<HTMLInputElement>(null), cameraInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false), [manual, setManual] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false), [link, setLink] = useState('');
  const dragDepth = useRef(0);
  const { progress, error, needsRefresh, busy, readFiles, readLink, cancel } = useMenuDraft(visible, onOpen, () => {
    if (fileInput.current) fileInput.current.value = '';
    if (cameraInput.current) cameraInput.current.value = '';
  });
  return (
    <div className="menu-capture">
      <div className="page-heading menu-heading"><h1>Leer carta</h1></div>
      <section className={'menu-capture-surface' + (dragging ? ' is-dragging' : '') + (busy ? ' is-reading' : '')}
        onDragEnter={e => { e.preventDefault(); if (!busy && e.dataTransfer.types.includes('Files')) { dragDepth.current++; setDragging(true); } }}
        onDragLeave={e => { e.preventDefault(); dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); }}
        onDragOver={e => { e.preventDefault(); e.dataTransfer.dropEffect = busy ? 'none' : 'copy'; }}
        onDrop={e => { e.preventDefault(); dragDepth.current = 0; setDragging(false); if (!busy) void readFiles(e.dataTransfer.files); }}>
        <div className="menu-capture-art" aria-hidden="true"><div className="capture-paper"><i/><i/><i/><i/></div><ScanLine size={90} strokeWidth={1.4}/></div>
        {busy ? <div className="menu-progress">
          <h2>Estamos leyendo la carta</h2>
          <Busy label={progress}/>
          <button className="text-button" onClick={cancel}><X size={17}/> Cancelar</button>
        </div> : <>
          <div className="upload-actions">
            <button className="primary" onClick={() => cameraInput.current?.click()}><Camera size={21}/> Hacer foto</button>
            <button className="secondary" onClick={() => fileInput.current?.click()}><ImageIcon size={20}/> Fotos o PDF</button>
          </div>
          <button type="button" className="text-button menu-link-toggle" aria-expanded={linkOpen} onClick={() => setLinkOpen(v => !v)}><Link2 size={18}/> Pegar enlace</button>
          {linkOpen && <form className="menu-link-form" onSubmit={e => { e.preventDefault(); void readLink(link); }}>
            <input type="url" aria-label="Enlace de la carta" placeholder="https://…" value={link} onChange={e => setLink(e.target.value)} inputMode="url" autoCapitalize="none" autoCorrect="off" required/>
            <button type="submit" className="primary" disabled={!link.trim()}>Analizar enlace</button>
          </form>}
          <p className="upload-hint"><LockKeyhole size={15}/> Lectura en tu dispositivo</p>
        </>}
        <input hidden ref={fileInput} type="file" accept="image/*,application/pdf,.pdf" multiple aria-label="Archivos de la carta" onChange={e => void readFiles(e.target.files)}/>
        <input hidden ref={cameraInput} type="file" accept="image/*" capture="environment" aria-label="Fotografiar carta" onChange={e => void readFiles(e.target.files)}/>
        {error && <div className="menu-recovery"><p className="error" role="alert">{error}</p>{needsRefresh && <button className="secondary" onClick={() => void refreshApp()}><RefreshCw size={18}/> Actualizar aplicación</button>}</div>}
      </section>
      {!busy && <button className="text-button menu-manual" onClick={() => setManual(true)}><Plus size={18}/> Introducir platos a mano</button>}
      {manual && visible && <MenuEditor menu={{ lines: [] }} onClose={() => setManual(false)} onSave={menu => { setManual(false); onOpen(menu); }}/>}
    </div>
  );
}
