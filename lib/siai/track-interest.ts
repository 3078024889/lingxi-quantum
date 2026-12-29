type Interest = 'search' | 'official' | 'detail' | 'compare';
let pending = Promise.resolve();

export function trackSiaiInterest(kind: Interest, product: string) {
  if (!globalThis.crypto?.randomUUID || navigator.doNotTrack === '1') return;
  const id = crypto.randomUUID();
  pending = pending.then(async () => {await fetch('/api/siai/interest', {
    method: 'POST', keepalive: true,
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({id, kind, product}),
    signal: AbortSignal.timeout(5000),
  });}).catch(() => {});
}
