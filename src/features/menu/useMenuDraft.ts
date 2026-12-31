import { useEffect, useMemo, useRef, useState } from 'react';
import { splitMenu } from './parse';
import { cleanOcrText, suggestOcrCorrections, applyOcrCorrections } from './ocr-cleanup';
export function useMenuDraft(onRead: () => void, onFinish: () => void) {
  const controller = useRef<AbortController | null>(null);
  const [text, setText] = useState(''),
    [progress, setProgress] = useState(''),
    [files, setFiles] = useState<string[]>([]),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [original, setOriginal] = useState<string | null>(null),
    [selection, setSelection] = useState<Record<string, boolean>>({}),
    [correctionNote, setCorrectionNote] = useState(''),
    [readingNotice, setReadingNotice] = useState('');
  const suggestions = useMemo(
    () => (original !== null ? suggestOcrCorrections(text) : []),
    [text, original]
  );
  const chosen = suggestions.filter((c) => selection[c.from] ?? c.likely);
  const lines = useMemo(() => splitMenu(text), [text]);
  useEffect(() => () => controller.current?.abort(), []);
  async function readFiles(list: FileList | File[] | null) {
    if (!list?.length) return;
    const fs = Array.from(list);
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setFiles(fs.map((f) => f.name));
    setBusy(true);
    setError('');
    setProgress('Preparando archivos…');
    try {
      const { extractMenu } = await import('./ocr');
      const output = await extractMenu(
        fs,
        (message) => {
          if (controller.current === c && !c.signal.aborted) setProgress(message);
        },
        c.signal
      );
      if (!c.signal.aborted) {
        setOriginal(output.text);
        setReadingNotice(
          output.needsReview
            ? 'Algunas líneas eran difíciles de leer. Comprueba los ingredientes y la preparación con la carta.'
            : output.usedFallback
              ? 'Se ha usado el lector alternativo local. Revisa el texto con la carta.'
              : ''
        );
        setSelection({});
        setCorrectionNote('');
        setText(cleanOcrText(output.text));
        onRead();
      }
    } catch (e) {
      if (!c.signal.aborted)
        setError(e instanceof Error ? e.message : 'No se pudo leer el archivo.');
    } finally {
      if (controller.current === c) {
        setBusy(false);
        setProgress('');
        onFinish();
      }
    }
  }

  function cancel() {
    controller.current?.abort();
    setBusy(false);
    setProgress('');
    setError('Lectura cancelada.');
  }
  function clear() {
    setText('');
    setOriginal(null);
    setReadingNotice('');
    setSelection({});
    setCorrectionNote('');
  }
  function edit(value: string) {
    setText(value);
    setCorrectionNote('');
  }
  function applyCorrections() {
    setText(applyOcrCorrections(text, chosen));
    setSelection({});
    setCorrectionNote(chosen.length + ' correcciones aplicadas.');
  }
  return {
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
  };
}
