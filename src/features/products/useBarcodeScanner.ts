import { useEffect, useRef, useState } from 'react';
import type { IScannerControls } from '@zxing/browser';
import { normalizeCode } from './api';
export function useBarcodeScanner(visible: boolean, onCode: (code: string) => void) {
  const video = useRef<HTMLVideoElement>(null),
    file = useRef<HTMLInputElement>(null),
    controls = useRef<IScannerControls | null>(null),
    live = useRef(false);
  const [open, setOpen] = useState(false);
  const attempt = useRef(0);
  const [active, setActive] = useState(false),
    [starting, setStarting] = useState(false),
    [reading, setReading] = useState(false),
    [error, setError] = useState('');
  const stop = () => {
    attempt.current++;
    live.current = false;
    controls.current?.stop();
    controls.current = null;
    const stream = video.current?.srcObject;
    if (stream instanceof MediaStream) stream.getTracks().forEach((t) => t.stop());
    if (video.current) video.current.srcObject = null;
    setActive(false);
    setStarting(false);
  };
  useEffect(() => {
    if (!visible) {
      stop();
      setOpen(false);
    }
  }, [visible]);
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);
  useEffect(
    () => () => {
      live.current = false;
      controls.current?.stop();
      const stream = video.current?.srcObject;
      if (stream instanceof MediaStream) stream.getTracks().forEach((t) => t.stop());
    },
    []
  );
  async function start() {
    setOpen(true);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        'La cámara necesita HTTPS y un navegador compatible. Usa una foto o introduce el código.'
      );
      return;
    }
    setError('');
    setStarting(true);
    setActive(true);
    live.current = true;
    const id = ++attempt.current;
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      if (!live.current || attempt.current !== id || !video.current) return;
      const reader = new BrowserMultiFormatReader();
      const c = await reader.decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' } }, audio: false },
        video.current,
        (result, _error, controller) => {
          if (!live.current || attempt.current !== id || !result) return;
          const value = normalizeCode(result.getText());
          if (!value) return;
          controller.stop();
          stop();
          onCode(value);
        }
      );
      if (!live.current || attempt.current !== id) c.stop();
      else controls.current = c;
    } catch {
      if (live.current && attempt.current === id) {
        stop();
        setError(
          'No se pudo acceder a la cámara. Comprueba los permisos o usa una foto del código.'
        );
      }
    } finally {
      if (attempt.current === id) setStarting(false);
    }
  }
  async function picture(selected?: File) {
    if (!selected) return;
    stop();
    setReading(true);
    setError('');
    const url = URL.createObjectURL(selected);
    const id = attempt.current;
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      const reader = new BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(url);
      const value = normalizeCode(result.getText());
      if (!value) throw Error();
      if (attempt.current === id) {
        onCode(value);
      }
    } catch {
      if (attempt.current === id)
        setError(
          'No se ha podido leer el código. Prueba con una foto nítida, sin reflejos, o introdúcelo manualmente.'
        );
    } finally {
      URL.revokeObjectURL(url);
      setReading(false);
      if (file.current) file.current.value = '';
    }
  }
  return {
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
  };
}
