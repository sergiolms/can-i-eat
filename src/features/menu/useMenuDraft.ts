import { useEffect, useRef, useState } from 'react';
import { readMenuLink } from './menu-link';
import { interpretMenu } from './read-menu';
import { splitMenu } from './parse';
import { isModuleLoadError } from '../../shared/pwa/update';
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
  const [needsRefresh, setNeedsRefresh] = useState(false);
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

  async function run(input: File[] | string) {
    if (!visible) return;
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setBusy(true);
    setError('');
    setNeedsRefresh(false);
    setProgress('Preparando carta…');
    try {
      const loaded = typeof input === 'string'
        ? await readMenuLink(input, c.signal)
        : { files: input };
      if (c.signal.aborted || controller.current !== c) return;
      if ('lines' in loaded) {
        if (active.current) onRead(loaded);
        return;
      }
      const output = 'text' in loaded
        ? { text: loaded.text, needsReview: loaded.uncertain, uncertainTexts: [] }
        : await (await import('./ocr')).extractMenu(
        loaded.files,
        (message) => {
          if (controller.current === c && !c.signal.aborted) setProgress(message);
        },
        c.signal
      );
      if (c.signal.aborted || controller.current !== c || !active.current) return;
      const digitalLines = 'text' in loaded ? splitMenu(output.text) : null;
      const menu = digitalLines ? { lines: digitalLines, readings: digitalLines.map(() => null) } : interpretMenu(output.text, output.uncertainTexts);
      if (!menu.lines.length) throw Error('No hemos encontrado platos. Prueba con otro enlace o una foto.');
      onRead({ ...menu, uncertain: output.needsReview && !menu.readings.some(r => r?.uncertain) });
    } catch (e) {
      if (!c.signal.aborted && controller.current === c) {
        const moduleFailed = isModuleLoadError(e);
        setNeedsRefresh(moduleFailed);
        setError(moduleFailed
          ? 'No se ha podido cargar el lector. Actualiza la aplicación y vuelve a seleccionar la carta.'
          : e instanceof Error ? e.message : 'No se pudo leer la carta.');
      }
    } finally {
      if (controller.current === c) {
        controller.current = null;
        setBusy(false);
        setProgress('');
        onFinish();
      }
    }
  }

  function readFiles(list: FileList | File[] | null) {
    if (list?.length) return run(Array.from(list));
  }
  function readLink(url: string) { return run(url); }

  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setProgress('');
    setError('');
    setNeedsRefresh(false);
    onFinish();
  }
  return { progress, error, needsRefresh, busy, readFiles, readLink, cancel };
}
