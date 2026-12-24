// Last K digits of the Goodstein length for m = 4..15, by 5-adic interpolation.
// usage: node tools/digits.mts K   -> runs/digits-K.json
//
// On a disc x = r (mod 5) with r not 0, f_k(x) = x + 5h(z) where x = r + sqrt(5) z and h has integral coefficients.
// That bounds everything needed below (v = 5-adic valuation):
//   f_k(r+5y)      = sum_j C(y,j) a_j     v(a_j)  >= 1 + j/2 + v(j!)
//   f_k^n(x)       = sum_j C(n,j) D_j     v(D_j)  >= 1 + (j-1)/2
//   f_{4+4t}(x)    = sum_j C(t,j) E_j     v(E_j)  >= 1 + j/2
import { mkdirSync, writeFileSync } from 'node:fs';
import { finish, makeF2 } from '../src/goodstein.ts';

const K = Number(process.argv[2] ?? 50);
const q = 5n ** BigInt(K), J = 2 * K;
const vf = (n: number) => { let s = 0; for (n = Math.floor(n / 5); n; n = Math.floor(n / 5)) s += n; return s; };
let D = 1; while (1 + D / 2 + vf(D) < K) D++;
const N = Math.max(D, J);
const m = (a: bigint) => ((a % q) + q) % q;
const wide = q * 5n ** BigInt(vf(N) + 1);
const inv = (a: bigint) => { let [r0, r1, s0, s1] = [q, a % q, 0n, 1n]; while (r1) { const k = r0 / r1; [r0, r1] = [r1, r0 - k * r1]; [s0, s1] = [s1, s0 - k * s1]; } return m(s0); };
const p5: bigint[] = [], iu: bigint[] = []; // j! = p5[j] * unit
{ let u = 1n; for (let j = 0; j <= N; j++) { if (j) { let t = j; while (t % 5 === 0) t /= 5; u = (u * BigInt(t)) % q; } p5.push(5n ** BigInt(vf(j))); iu.push(inv(u)); } }
/** differences of the values, divided by the unit part of j! */
function diff(vals: bigint[]): bigint[] {
  const d = vals.slice(), out: bigint[] = [];
  for (let j = 0; j < vals.length; j++) { out.push((m(d[0]) * iu[j]) % q); for (let i = 0; i + 1 < d.length; i++) d[i] = d[i + 1] - d[i]; d.pop(); }
  return out;
}
function at(c: bigint[], n: bigint): bigint { // sum C(n,j) * difference_j
  let s = 0n, num = 1n;
  for (let j = 0; j < c.length; j++) { s += (num / p5[j]) * c[j]; num = (num * (((n - BigInt(j)) % wide) + wide)) % wide; }
  return s % q;
}
const iter = (F: (x: bigint) => bigint, x: bigint, n: bigint) => { const v = [x]; while (v.length < J) v.push(F(v[v.length - 1])); return at(diff(v), n); };
const i4 = inv(4n);

const out: Record<string, string> = {};
for (const r of [4, 3]) {
  const t0 = Date.now();
  const R = BigInt(r), starts = r === 4 ? [3, 4, 6] : [8];
  const lit = new Map(starts.map((s) => [s, m(BigInt(s * 2 ** s))])); // f_2(s)
  const diag = new Map<number, bigint>(); // f_s(s) = f_omega(s)
  const f2 = makeF2(K);
  let F: (x: bigint) => bigint = f2;
  const levels: ((x: bigint) => bigint)[] = []; // f_4, f_8, f_12, ...
  for (let k = 3; k <= 4 * J; k++) {
    const G = F;
    for (const s of starts) { let y = lit.get(s)!; for (let i = 1; i < s; i++) y = G(y); lit.set(s, y); if (k === s) diag.set(s, y); }
    const vals: bigint[] = [];
    for (let y = 0; y < D; y++) { const x = R + 5n * BigInt(y); vals.push(iter(G, x, x)); }
    const c = diff(vals);
    F = (x) => at(c, (m(x) - R) / 5n);
    if (k % 4 === 0) levels.push(F);
  }
  const fw = (x: bigint) => at(diff(levels.map((f) => f(x))), m(x * i4) - 1n); // f_omega(x) = f_x(x), x = 4 + 4t
  const fw1 = (x: bigint) => iter(fw, x, x);
  for (const s of starts) {
    const w = diag.get(s)!;
    let y = w; for (let i = 1; i < s; i++) y = fw(y);
    const low = { 3: 0, 4: 1, 6: 2, 8: 3 }[s]!;
    out[4 + low] = finish(w, K);
    out[8 + low] = finish(y, K);
    out[12 + low] = finish(fw1(w), K);
  }
  console.log(`disc ${r}: ${((Date.now() - t0) / 1000).toFixed(1)} s, D=${D} J=${J}`);
}
mkdirSync('runs', { recursive: true });
writeFileSync(`runs/digits-${K}.json`, JSON.stringify({ K, tails: out }, null, 1) + '\n');
console.log(out);
