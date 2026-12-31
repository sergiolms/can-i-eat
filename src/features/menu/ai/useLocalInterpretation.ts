import { useEffect, useRef, useState } from 'react';
import type { WorkerOutput, Interpretation } from './protocol';

export function useLocalInterpretation(onResult: (ingredients: Interpretation, analyzed: number) => void, entryKey: string) {
  const worker = useRef<Worker | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callback = useRef(onResult);
  callback.current = onResult;
  const [progress, setProgress] = useState('');
  const [message, setMessage] = useState('');
  function stop() {
    worker.current?.terminate();
    worker.current = null;
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = null;
  }
  useEffect(() => { setProgress(''); setMessage(''); return stop; }, [entryKey]);
  function cancel() { stop(); setProgress(''); setMessage(''); }
  function start(lines: string[]) {
    stop();
    setMessage('');
    setProgress('Preparando IA local…');
    try {
      const w = new Worker(new URL('./interpret.worker.ts', import.meta.url), { type: 'module' });
      worker.current = w;
      const fail = () => {
        if (worker.current !== w) return;
        stop(); setProgress('');
        setMessage('La IA local no ha podido completarse en este dispositivo. Conservamos los resultados de la lectura.');
      };
      // A stalled runtime must not block the rest of the app.
      timeout.current = setTimeout(fail, 12 * 60 * 1000);
      w.onerror = fail;
      w.onmessage = (e: MessageEvent<WorkerOutput>) => {
        if (worker.current !== w) return;
        const data = e.data;
        if (data.type === 'progress') { setProgress(data.message); return; }
        if (data.type === 'error' || !data.analyzed) { fail(); return; }
        stop(); setProgress('');
        callback.current(data.ingredients, data.analyzed);
        setMessage(data.analyzed < lines.length ? 'Interpretación parcial: los demás platos conservan su valoración.' : 'Interpretación local completada.');
      };
      w.postMessage({ lines, runtimeBase: new URL('./local-ai/', document.baseURI).href });
    } catch { stop(); setProgress(''); setMessage('Este navegador no permite ejecutar la IA local.'); }
  }
  return { progress, message, start, cancel };
}
