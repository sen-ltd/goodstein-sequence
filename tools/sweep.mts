// Independent check of digits.mts for m = 4..15 without any interpolation:
// f_k as a full table on the residues x mod 5^K with x mod 5 in {3,4}, stepped through a whole period in k.
// usage: node tools/sweep.mts K
import { mkdirSync, writeFileSync } from 'node:fs';
import { finish } from '../src/goodstein.ts';
const K = Number(process.argv[2] ?? 6), q = 5 ** K, D = (2 * q) / 5;
const val = (i: number) => (i >> 1) * 5 + 3 + (i & 1), idx = (r: number) => Math.floor(r / 5) * 2 + (r % 5) - 3;
const B = (n: number) => BigInt(n);
const START = [3, 4, 6, 8];
const f = new Int32Array(D), g = new Int32Array(D);
{ // f_2(x) = x * 16^(x/4); 16 has order 5^(K-1)
  const pw = new Float64Array(q / 5); let p = 1; for (let i = 0; i < pw.length; i++) { pw[i] = p; p = (p * 16) % q; }
  let i4 = 1; while ((4 * i4) % q !== 1) i4++;
  for (let i = 0; i < D; i++) { const x = val(i), e = Number((B(x) * B(i4)) % B(q)) % pw.length; f[i] = idx(Number((B(x) * B(pw[e])) % B(q))); }
}
const first = f.slice();
const lit = START.map((s) => idx((s * 2 ** s) % q));
const diag: number[] = [], seen = new Uint8Array(D), cyc = new Int32Array(2 * D);
const step = (f: Int32Array, g: Int32Array) => { // g(x) = f^x(x)
  seen.fill(0);
  for (let i = 0; i < D; i++) {
    if (seen[i]) continue;
    let L = 0, j = i;
    while (!seen[j]) { seen[j] = 1; cyc[L++] = j; j = f[j]; }
    if (j !== i) throw new Error('f_k is not a permutation');
    let t = L; while (t % 5 === 0) t /= 5; if (t !== 1) throw new Error(`cycle length ${L}`);
    for (let a = 0; a < L; a++) g[cyc[a]] = cyc[(a + val(cyc[a])) % L];
  }
};
const t0 = Date.now();
// f_omega(x) = f_x(x): collect f_k(x) at every k = 0 mod 4 with k = x mod 5^(K-2) or finer
const P = 4 * 5 ** Math.max(1, K - 2); // expected period; checked at the end
const fw = new Int32Array(D);
const bucket: number[][] = Array.from({ length: P }, () => []);
for (let i = 0; i < D; i++) { let k = val(i) % (P / 4); while (k % 4) k += P / 4; bucket[k % P].push(i); }
let a = f, b = g;
for (let k = 2; k < 2 + P; k++) {
  for (const i of bucket[k % P]) fw[i] = a[i];
  START.forEach((s, h) => { if (k === s) diag[h] = lit[h]; });
  START.forEach((s, h) => { let y = lit[h]; for (let i = 1; i < s; i++) y = a[y]; lit[h] = y; });
  step(a, b); [a, b] = [b, a];
}
if (!a.every((v, i) => v === first[i])) throw new Error('period in k is wrong');
const fw1 = new Int32Array(D); step(fw, fw1);
const out: Record<string, string> = {};
START.forEach((s, h) => {
  let y = diag[h]; const w = y; for (let i = 1; i < s; i++) y = fw[y];
  out[4 + h] = finish(B(val(w)), K); out[8 + h] = finish(B(val(y)), K); out[12 + h] = finish(B(val(fw1[w])), K);
});
console.log(`K=${K} period ${P} in ${((Date.now() - t0) / 1000).toFixed(1)} s`, out);
mkdirSync('runs', { recursive: true });
writeFileSync(`runs/sweep-${K}.json`, JSON.stringify({ K, period: P, points: D, seconds: (Date.now() - t0) / 1000, tails: out }, null, 1) + '\n');
