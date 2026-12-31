import { useEffect, useState } from 'react';
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export function useDeviceState() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null),
    [online, setOnline] = useState(navigator.onLine),
    [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const event = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    const up = () => setOnline(true),
      down = () => setOnline(false);
    window.addEventListener('beforeinstallprompt', event);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('beforeinstallprompt', event);
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const focused = document.activeElement;
      const editable = focused?.matches('input:not([type=checkbox]):not([type=file]), textarea');
      setKeyboardOpen(
        !!editable && viewport.scale <= 1.05 && window.innerHeight - viewport.height > 110
      );
    };
    viewport.addEventListener('resize', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    return () => {
      viewport.removeEventListener('resize', update);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', update);
    };
  }, []);

  async function install() {
    if (!installEvent) return 'instructions';
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    setInstallEvent(null);
    return choice.outcome;
  }
  return { online, keyboardOpen, install };
}
export function useNotice() {
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  return { notice, setNotice };
}
