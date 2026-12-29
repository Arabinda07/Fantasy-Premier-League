export function optimize(request, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('./optimizer.worker.js', import.meta.url), { type: 'module' });
    const cancel = () => {
      worker.terminate();
      reject(signal.reason);
    };
    signal.addEventListener('abort', cancel, { once: true });
    worker.onmessage = ({ data }) => {
      if (data.id !== request.id) return;
      signal.removeEventListener('abort', cancel);
      worker.terminate();
      if (data.error) reject(new Error(data.error));
      else resolve(data.payload);
    };
    worker.onerror = () => {
      signal.removeEventListener('abort', cancel);
      worker.terminate();
      reject(new Error('Unable to load your squad. Please try again.'));
    };
    worker.postMessage(request);
  });
}
