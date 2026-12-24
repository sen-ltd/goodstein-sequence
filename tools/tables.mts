// Last K digits for EVERY start 4 <= m < 65536, by closing the fast-growing hierarchy under its own operations mod 5^K.
// Nothing here uses the two-digit rule of src/goodstein.ts; the rule is compared with these tables.
// usage: node tools/tables.mts K [limitExp]
//
// A function is a table on the residues x mod 5^K with x mod 5 in {3,4} ("huge x, multiple of 4 and of 5^0 only"),
// plus its values at the literal starts 3, 4, 6, 8. An operator O_g takes f_a to f_{a + w^g}:
//   O_0 f = f^x(x),  O_{g+1} f = [O_g^x f](x),  O_w f = [O_x f](x).
import { mkdirSync, writeFileSync } from 'node:fs';
import { finish, lastTwo } from '../src/goodstein.ts';
const K = Number(process.argv[2] ?? 2), maxExp = Number(process.argv[3] ?? 16);
const q = 5 ** K, D = (2 * q) / 5, LIT = [3, 4, 6, 8];
const val = (i: number) => (i >> 1) * 5 + 3 + (i & 1), idx = (r: number) => Math.floor(r / 5) * 2 + (r % 5) - 3;
type Id = number; type Op = (id: Id) => Id;
const F: Int32Array[] = [], pool = new Map<string, Id>();
const intern = (f: Int32Array): Id => { const k = f.join(); let id = pool.get(k); if (id === undefined) { id = F.length; F.push(f); pool.set(k, id); } return id; };
const memo = (op: Op): Op => { const m = new Map<Id, Id>(); return (id) => { let r = m.get(id); if (r === undefined) m.set(id, (r = op(id))); return r; }; };
const onlyFives = (n: number) => { while (n % 5 === 0) n /= 5; return n; };

/** index into an eventually periodic sequence at n = (huge, = 0 mod 4, = x mod 5^K) - minus */
interface Rho { pre: number; per: number }
let worstPre = 0, worstPer = 1;
function where({ pre, per }: Rho, x: number, minus: number): number {
  const four = onlyFives(per);
  if (4 % four || per / four > q) throw new Error(`period ${per} is not usable`);
  worstPre = Math.max(worstPre, pre); worstPer = Math.max(worstPer, per);
  let n = x; while (n % 4) n += q;
  let e = (((n - minus) % per) + per) % per; while (e < pre) e += per;
  return e;
}
function orbit(op: Op, s: Id): { seq: Id[]; rho: Rho } {
  const at = new Map<Id, number>(), seq: Id[] = [];
  let c = s; while (!at.has(c)) { at.set(c, seq.length); seq.push(c); c = op(c); }
  return { seq, rho: { pre: at.get(c)!, per: seq.length - at.get(c)! } };
}
/** x -> [op^(x - minus) s](x) */
function diagonal(op: Op, s: Id, minus: number, o = orbit(op, s)): Id {
  const g = new Int32Array(D + 4);
  for (let i = 0; i < D; i++) g[i] = F[o.seq[where(o.rho, val(i), minus)]][i];
  LIT.forEach((n, h) => { let y = s; for (let k = minus; k < n; k++) y = op(y); g[D + h] = F[y][D + h]; });
  return intern(g);
}
const successor: Op = memo((id) => {
  const f = F[id], g = new Int32Array(D + 4), seen = new Uint8Array(D);
  for (let i = 0; i < D; i++) {
    if (seen[i]) continue;
    const c: number[] = []; let j = i; while (!seen[j]) { seen[j] = 1; c.push(j); j = f[j]; }
    if (j !== i || onlyFives(c.length) !== 1) throw new Error('unexpected cycle');
    c.forEach((p, a) => (g[p] = c[(a + val(p)) % c.length]));
  }
  LIT.forEach((n, h) => { let y = f[D + h]; for (let k = 1; k < n; k++) y = f[y]; g[D + h] = y; });
  return intern(g);
});
const limitOf = (op: Op): Op => memo((id) => diagonal(op, id, 0));

const f2 = new Int32Array(D + 4);
for (let i = 0; i < D; i++) { let e = val(i); while (e % 4) e += q; let p = 1; for (let j = 0; j < e; j++) p = (p * 2) % q; f2[i] = idx((val(i) * p) % q); }
LIT.forEach((n, h) => (f2[D + h] = idx((n * 2 ** n) % q)));

const t0 = Date.now();
// finite levels: O_n and w_n = f_{w^n}; f_w = f_2 followed by x-2 successors
const O: Op[] = [successor], w: Id[] = [-1, diagonal(successor, intern(f2), 2)];
const grow = (n: number) => { while (w.length <= n + 1) { const k = w.length - 1; O[k] ??= limitOf(O[k - 1]); w.push(diagonal(O[k], w[k], 1)); } };
grow(8);
// close the pool under O_0..O_n, then (O_n, w_n) is an honest finite-state sequence in n
for (let done = -1; done !== F.length; ) { done = F.length; for (let id = 0; id < F.length; id++) for (const op of O) op(id); }
const sig = (n: number) => F.map((_, id) => O[n](id)).join() + '|' + w[n + 1];
const seen = new Map<string, number>(); let n = 0, rho: Rho | undefined;
for (; !rho; n++) {
  grow(n); const size = F.length, s = sig(n);
  if (F.length !== size) throw new Error('pool not closed');
  if (seen.has(s)) rho = { pre: seen.get(s)!, per: n - seen.get(s)! }; else seen.set(s, n);
}
const R = rho; // O_n = O_{n+per} for n >= pre
const Ow: Op = memo((id) => { // [O_x id](x)
  const g = new Int32Array(D + 4);
  for (let i = 0; i < D; i++) g[i] = F[O[where(R, val(i), 0)](id)][i];
  LIT.forEach((x, h) => { grow(x); g[D + h] = F[O[x](id)][D + h]; });
  return intern(g);
});
const fww = (() => { // f_{w^w}(x) = f_{w^x}(x)
  const g = new Int32Array(D + 4);
  for (let i = 0; i < D; i++) g[i] = F[w[where(R, val(i), 1) + 1]][i];
  LIT.forEach((x, h) => { grow(x); g[D + h] = F[w[x]][D + h]; });
  return intern(g);
})();
const Ow1 = limitOf(Ow), fww1 = diagonal(Ow, fww, 1); // f_{w^(w+1)}
// f_{o(e)} for exponents e = 2..15: bits of e are 1 -> +1, 2 -> +w, 4 -> +w^w, 8 -> +w^(w+1)
const byExp: Id[] = [];
for (let e = 2; e < maxExp; e++) {
  let id = -1;
  for (const [bit, start, op] of [[8, fww1, Ow1], [4, fww, Ow], [2, w[1], O[1]], [1, -1, O[0]]] as [number, Id, Op][])
    if (e & bit) id = id < 0 ? start : op(id);
  byExp[e] = id;
}
const tails: string[] = [], cache = new Map<number, string>(); let bad = 0;
for (let m = 4; m < 2 ** maxExp; m++) {
  let y = -1;
  for (let e = 2; 2 ** e <= m; e++) if ((m >> e) & 1) y = y < 0 ? F[byExp[e]][D + (m & 3)] : F[byExp[e]][y];
  let t = cache.get(y); if (!t) cache.set(y, (t = finish(BigInt(val(y)), K)));
  tails[m] = t;
  if (lastTwo(BigInt(m)).digits !== t.slice(-2)) bad++;
}
const res = { K, starts: 2 ** maxExp - 4, functions: F.length, operatorPeriod: R, worstPre, worstPer, ruleMismatches: bad, seconds: (Date.now() - t0) / 1000,
  tails: Object.fromEntries(tails.slice(0, 32).map((t, m) => [m, t]).filter(([, t]) => t)) };
console.log(res);
mkdirSync('runs', { recursive: true });
writeFileSync(`runs/tables-${K}.json`, JSON.stringify(res, null, 1) + '\n');
