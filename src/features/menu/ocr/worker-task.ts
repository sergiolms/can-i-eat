// A worker can report an error without settling its outstanding job (notably
// Tesseract's language-loader). Bound every job and listen to both cancellation
// and worker failure independently of the SDK promise.
export function waitForWorkerTask<T>(
  task: Promise<T>,
  cancel: AbortSignal,
  failure: AbortSignal,
  timeoutMs: number,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let settled = false;
    function cleanup() {
      clearTimeout(timer);
      cancel.removeEventListener('abort', onCancel);
      failure.removeEventListener('abort', onFailure);
    }
    function fail(error: unknown) {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    }
    function onCancel() { fail(new DOMException('Cancelado', 'AbortError')); }
    function onFailure() { fail(failure.reason); }
    const timer = setTimeout(() => fail(Error('El lector alternativo no responde. Comprueba la conexión y vuelve a intentarlo.')), timeoutMs);
    cancel.addEventListener('abort', onCancel, { once: true });
    failure.addEventListener('abort', onFailure, { once: true });
    // Always observe the SDK promise, including if it rejects after cancel.
    task.then(value => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    }, fail);
    if (cancel.aborted) onCancel();
    else if (failure.aborted) onFailure();
  });
}
