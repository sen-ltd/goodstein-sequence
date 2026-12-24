import { tail4, tail5 } from './goodstein.ts';

self.onmessage = (e: MessageEvent<{ m: number; K: number }>) => {
  const t0 = performance.now();
  const { m, K } = e.data;
  self.postMessage({ m, K, tail: m === 4 ? tail4(K) : tail5(K), ms: performance.now() - t0 });
};
