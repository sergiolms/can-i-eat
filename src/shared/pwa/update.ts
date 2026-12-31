// A failed ES module import stays failed for the lifetime of a document in
// browsers such as Safari. A fresh document is necessary after an update.
export function isModuleLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /importing a module script failed|(?:failed to fetch|error loading) dynamically imported module|failed to (?:load|fetch) module script|loading (?:css )?chunk .+ failed|unable to preload css|failed to resolve module specifier/i.test(message);
}

export async function refreshApp() {
  try {
    if ('serviceWorker' in navigator) {
      await Promise.race([
        navigator.serviceWorker.getRegistration().then(registration => registration?.update()),
        new Promise(resolve => setTimeout(resolve, 3000)),
      ]);
    }
  } catch { /* a normal reload still works when an update check is unavailable */ }
  location.reload();
}

export function registerAppWorker() {
  let lastCheck = 0;
  void navigator.serviceWorker.register('./sw.js').then(registration => {
    // Installed apps often resume a document that was opened days ago.
    const check = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < 60_000 || !navigator.onLine) return;
      lastCheck = Date.now();
      void registration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
  }).catch(() => { /* offline storage may be disallowed by the browser */ });
}
