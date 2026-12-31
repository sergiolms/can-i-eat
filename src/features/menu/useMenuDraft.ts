import { useEffect, useRef, useState } from 'react';
import { interpretMenu } from './read-menu';
import type { MenuReading } from '../../shared/domain';

export type MenuInput = {
  lines: string[];
  readings?: (MenuReading | null)[];
  uncertain?: boolean;
};

export function useMenuDraft(visible: boolean, onRead: (menu: MenuInput) => void, onFinish: () => void) {
  const controller = useRef<AbortController | null>(null);
  const active = useRef(visible);
  active.current = visible;
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!visible) {
      if (controller.current) {
        controller.current.abort();
        controller.current = null;
        onFinish();
      }
      setBusy(false);
      setProgress('');
    }
  }, [visible]);

  async function readFiles(list: FileList | File[] | null) {
    if (!list?.length || !visible) return;
    const files = Array.from(list);
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setBusy(true);
    setError('');
    setProgress('Preparando carta…');
    try {
      const { extractMenu } = await import('./ocr');
      const output = await extractMenu(
        files,
        (message) => {
          if (controller.current === c && !c.signal.aborted) setProgress(message);
        },
        c.signal
      );
      if (c.signal.aborted || controller.current !== c || !active.current) return;
      const menu = interpretMenu(output.text, output.uncertainTexts);
      if (!menu.lines.length) throw Error('No hemos encontrado platos. Prueba con otra foto.');
      onRead({ ...menu, uncertain: output.needsReview && !menu.readings.some(r => r?.uncertain) });
    } catch (e) {
      if (!c.signal.aborted && controller.current === c)
        setError(e instanceof Error ? e.message : 'No se pudo leer la carta.');
    } finally {
      if (controller.current === c) {
        controller.current = null;
        setBusy(false);
        setProgress('');
        onFinish();
      }
    }
  }

  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setProgress('');
    setError('');
    onFinish();
  }
  return { progress, error, busy, readFiles, cancel };
}
