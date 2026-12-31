// Safari home-screen apps use the legacy standalone flag; other installed
// browsers expose display-mode. The emulator deliberately skips Google I/O.
export function isInstalledApp() {
  return typeof window !== 'undefined' && (
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches
  );
}
