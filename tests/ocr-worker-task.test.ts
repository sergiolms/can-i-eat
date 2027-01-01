import { afterEach, describe, expect, it, vi } from 'vitest';
import { waitForWorkerTask } from '../src/features/menu/ocr/worker-task';
const pending = () => new Promise<never>(() => {});
afterEach(() => vi.useRealTimers());
describe('OCR worker deadlines and errors', () => {
  it('resolves a successful job and clears its listeners and timeout', async () => {
    vi.useFakeTimers();
    const result = await waitForWorkerTask(Promise.resolve('text'), new AbortController().signal, new AbortController().signal, 10);
    expect(result).toBe('text');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('fails immediately when the SDK signals an error but its job never settles', async () => {
    const failure = new AbortController();
    const result = waitForWorkerTask(pending(), new AbortController().signal, failure.signal, 90_000);
    const assertion = expect(result).rejects.toThrow('language unavailable');
    failure.abort(Error('language unavailable'));
    await assertion;
  });
  it('bounds a stuck worker and rejects after the deadline', async () => {
    vi.useFakeTimers();
    const result = waitForWorkerTask(pending(), new AbortController().signal, new AbortController().signal, 50);
    const assertion = expect(result).rejects.toThrow('no responde');
    await vi.advanceTimersByTimeAsync(50);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });
  it('cancels without waiting for the worker and observes late rejection', async () => {
    const cancel = new AbortController();
    let reject!: (reason: Error) => void;
    const task = new Promise<never>((_, r) => { reject = r; });
    const result = waitForWorkerTask(task, cancel.signal, new AbortController().signal, 90_000);
    const assertion = expect(result).rejects.toMatchObject({ name: 'AbortError' });
    cancel.abort();
    await assertion;
    reject(Error('late worker error'));
  });
  it('handles a failure that occurred before the task was registered', async () => {
    const failure = new AbortController();
    failure.abort(Error('already failed'));
    await expect(waitForWorkerTask(pending(), new AbortController().signal, failure.signal, 90_000)).rejects.toThrow('already failed');
  });
});
