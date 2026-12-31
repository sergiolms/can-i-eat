import { useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  ChevronDown,
  FileText,
  Image as ImageIcon,
  Info,
  LockKeyhole,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Busy } from '../../shared/ui';
import { useMenuDraft } from './useMenuDraft';
import './MenuPage.css';
export function MenuPage({
  onOpen,
  visible,
}: {
  onOpen: (lines: string[]) => void;
  visible: boolean;
}) {
  const fileInput = useRef<HTMLInputElement>(null),
    cameraInput = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null),
    panel = useRef<HTMLElement>(null);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const {
    text,
    progress,
    files,
    error,
    busy,
    original,
    selection,
    setSelection,
    correctionNote,
    readingNotice,
    suggestions,
    chosen,
    lines,
    readFiles,
    cancel,
    clear,
    edit,
    applyCorrections,
  } = useMenuDraft(
    () => {
      if (!panel.current?.closest('[hidden]'))
        requestAnimationFrame(() =>
          panel.current?.scrollIntoView({
            block: 'start',
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
          })
        );
    },
    () => {
      if (fileInput.current) fileInput.current.value = '';
      if (cameraInput.current) cameraInput.current.value = '';
    }
  );
  return (
    <>
      <div className="page-heading menu-heading">
        <h1>Analizar una carta</h1>
        <p>Fotografía, sube o escribe los platos de la carta.</p>
      </div>
      <div className="menu-grid">
        <section
          className={'panel upload-panel' + (dragging ? ' is-dragging' : '')}
          onDragEnter={(e) => {
            e.preventDefault();
            if (!busy && e.dataTransfer.types.includes('Files')) {
              dragDepth.current++;
              setDragging(true);
            }
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (!dragDepth.current) setDragging(false);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = busy ? 'none' : 'copy';
          }}
          onDrop={(e) => {
            e.preventDefault();
            dragDepth.current = 0;
            setDragging(false);
            if (!busy) void readFiles(e.dataTransfer.files);
          }}
        >
          <div className="upload-actions">
            <button
              className="primary"
              disabled={busy}
              onClick={() => cameraInput.current?.click()}
            >
              <Camera size={21} />
              Hacer una foto
            </button>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              <ImageIcon size={20} />
              Fotos o PDF
            </button>
          </div>
          <input
            hidden
            ref={fileInput}
            type="file"
            accept="image/*,application/pdf,.pdf"
            multiple
            aria-label="Archivos de la carta"
            onChange={(e) => void readFiles(e.target.files)}
          />
          <input
            hidden
            ref={cameraInput}
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Fotografiar carta"
            onChange={(e) => void readFiles(e.target.files)}
          />
          <p className="upload-hint">
            <LockKeyhole size={15} />
            Lectura en tu dispositivo · Hasta 12 imágenes o PDF de 20 páginas.
          </p>
          <p className="small">
            La primera lectura de una foto descarga el modelo local; después puede funcionar sin
            conexión.
          </p>
          {files.length > 0 && (
            <details className="file-details">
              <summary>
                {files.length} {files.length === 1 ? 'archivo' : 'archivos'} seleccionados
                <ChevronDown size={16} />
              </summary>
              <ul className="file-list">
                {files.map((f, i) => (
                  <li key={i}>
                    <FileText size={17} />
                    {f}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {busy && (
            <>
              <Busy label={progress} />
              <button className="text-button" onClick={cancel}>
                <X size={17} />
                Cancelar
              </button>
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>
        <section ref={panel} className="text-panel">
          <div className="editor-heading">
            <h2>Platos de la carta</h2>
            <button
              className="text-button"
              onClick={() => {
                clear();
                editor.current?.focus();
              }}
              disabled={!text || busy}
            >
              <Trash2 size={16} />
              Limpiar
            </button>
          </div>
          <label htmlFor="menu-text">Un plato por línea. Revisa los ingredientes.</label>
          <textarea
            ref={editor}
            id="menu-text"
            rows={4}
            value={text}
            spellCheck={true}
            lang="es"
            onChange={(e) => edit(e.target.value)}
            placeholder={
              'Ensalada de tomate y queso fresco\nPollo asado con patatas\nZarzuela con reducción de vino'
            }
          />
          {original !== null && (
            <div className="ocr-review">
              <div className="ocr-review-title">
                <h3>Revisión de la lectura</h3>
                <span>
                  {suggestions.length
                    ? suggestions.length + ' posibles correcciones'
                    : 'Comprueba el texto con la carta'}
                </span>
              </div>
              {readingNotice && (
                <p className="small" role="status">
                  {readingNotice}
                </p>
              )}
              {suggestions.length > 0 && (
                <>
                  <p className="small">
                    Comprueba los cambios con la carta. Los ingredientes y la preparación pueden
                    cambiar la valoración.
                  </p>
                  <div className="correction-list">
                    {suggestions.map((c) => (
                      <label key={c.from} className="correction-row">
                        <input
                          type="checkbox"
                          checked={selection[c.from] ?? c.likely}
                          onChange={(e) =>
                            setSelection((old) => ({ ...old, [c.from]: e.target.checked }))
                          }
                        />
                        <span>
                          <s>{c.from}</s>
                          <ArrowRight size={14} />
                          <strong>{c.to}</strong>
                          {c.count > 1 && <small>×{c.count}</small>}
                        </span>
                        <small>{c.likely ? 'Probable' : 'Revisar'}</small>
                      </label>
                    ))}
                  </div>
                  <button
                    className="secondary full"
                    disabled={!chosen.length || busy}
                    onClick={applyCorrections}
                  >
                    Aplicar {chosen.length || ''} correcciones
                  </button>
                </>
              )}
              {correctionNote && (
                <p role="status" className="small">
                  {correctionNote}
                </p>
              )}
              <details className="original-text">
                <summary>
                  Ver texto original
                  <ChevronDown size={16} />
                </summary>
                <pre>{original}</pre>
              </details>
            </div>
          )}
          <span className="sr-only" aria-live="polite">
            {lines.length} {lines.length === 1 ? 'plato' : 'platos'} detectados
          </span>
          <button
            className="primary full"
            disabled={!lines.length || busy}
            onClick={() => {
              if (visible) {
                editor.current?.blur();
                onOpen(lines);
              }
            }}
          >
            <Sparkles size={20} />
            Analizar {lines.length || ''} {lines.length === 1 ? 'plato' : 'platos'}
          </button>
          <p className="inline-note">
            <Info size={15} />
            La lectura automática puede cometer errores. Corrige el texto antes de analizar.
          </p>
        </section>
      </div>
    </>
  );
}
