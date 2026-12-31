import { Camera, ScanBarcode, ImagePlus, X, ArrowRight, Keyboard } from 'lucide-react';
import { useBarcodeScanner } from './useBarcodeScanner';
export default function Scanner({
  onCode,
  busy,
  visible,
  onManual,
}: {
  onCode: (code: string) => void;
  busy: boolean;
  visible: boolean;
  onManual: () => void;
}) {
  const {
    video,
    file,
    open,
    setOpen,
    active,
    starting,
    reading,
    error,
    setError,
    start,
    stop,
    picture,
  } = useBarcodeScanner(visible, onCode);
  return (
    <section
      className={'scanner-panel ' + (open ? 'scanner-expanded' : '')}
      aria-label="Escanear código"
    >
      {!open && (
        <button className="action-tile scan-tile" disabled={busy || reading} onClick={start}>
          <span className="action-art scan-art" aria-hidden="true">
            <ScanBarcode size={28} />
            <i className="scan-art-line" />
          </span>
          <div>
            <strong>Escanear código</strong>
            <small>Producto del supermercado</small>
          </div>
          <ArrowRight size={21} />
        </button>
      )}
      <div hidden={!open} className="scanner-inner">
        <div className="scanner-heading">
          <span className="action-art scan-art" aria-hidden="true">
            <ScanBarcode size={28} />
          </span>
          <div>
            <h2>Escanear código</h2>
            <p>Enfoca el código de barras.</p>
          </div>
          <button
            className="icon-quiet"
            aria-label="Cerrar escáner"
            onClick={() => {
              stop();
              setOpen(false);
              setError('');
            }}
          >
            <X size={22} />
          </button>
        </div>
        <div className="viewfinder" hidden={!active}>
          <video ref={video} muted playsInline autoPlay hidden={!active} />
          <div className="brackets">
            <i />
            <i />
            <i />
            <i />
            <span className="live-scan-line" />
          </div>
          {starting && (
            <div className="viewfinder-content" role="status">
              Abriendo cámara…
            </div>
          )}
        </div>
        <div className="scanner-actions">
          {!active && (
            <button className="primary" disabled={busy || reading} onClick={start}>
              <Camera size={19} />
              Abrir cámara
            </button>
          )}
          <button
            className="secondary"
            onClick={() => file.current?.click()}
            disabled={busy || reading}
          >
            <ImagePlus size={19} />
            {reading ? 'Leyendo foto…' : 'Desde una foto'}
          </button>
        </div>
        <input
          hidden
          ref={file}
          type="file"
          accept="image/*"
          aria-label="Foto del código de barras"
          onChange={(e) => void picture(e.target.files?.[0])}
        />
        <button
          className="manual-toggle text-button"
          onClick={() => {
            stop();
            setOpen(false);
            onManual();
          }}
        >
          <Keyboard size={18} />
          Escribir código
        </button>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
