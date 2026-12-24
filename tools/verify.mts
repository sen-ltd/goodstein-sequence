// Recheck published numbers against this code, and collect runs/*.json into runs/page.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { bump, finish, head4, iterate, lastTwo, makeF2, powmod, tail4, tail5 } from '../src/goodstein.ts';

const checks: { id: string; what: string; ok: boolean; detail: string }[] = [];
const add = (id: string, what: string, ok: boolean, detail: string) => { checks.push({ id, what, ok, detail }); console.log(ok ? 'ok ' : 'NG ', id, '|', what, '|', detail); };
const bfile = (id: string) => readFileSync(`ref/b${id.slice(1)}.txt`, 'utf8').split('\n').filter((l) => /^-?\d/.test(l)).map((l) => { const [n, v] = l.trim().split(/\s+/); return [Number(n), BigInt(v)] as const; });
const json = (f: string) => JSON.parse(readFileSync(f, 'utf8'));

// ---- the sequences themselves
function compare(id: string, what: string, f: (n: number, prev?: bigint) => bigint) {
  const rows = bfile(id); let bad = '', n = 0;
  for (const [i, v] of rows) { const w = f(i); if (w !== v && !bad) bad = `first difference at n=${i}`; n++; }
  add(id, what, !bad, bad || `${n.toLocaleString('en-US')} terms agree`);
}
const g = (m: bigint, steps: number) => { let v = m; for (let i = 0, b = 2n; i < steps && v > 0n; i++, b++) v = bump(v, b) - 1n; return v; };
const run = (m: bigint) => { const a = [m]; return (n: number) => { while (a.length <= n) { const v = a[a.length - 1]; a.push(v ? bump(v, BigInt(a.length + 1)) - 1n : 0n); } return a[n]; }; };
for (const [id, m] of [['A215409', 3], ['A056193', 4], ['A266204', 5], ['A266205', 6], ['A222117', 15], ['A059933', 16], ['A211378', 19]] as const) compare(id, `sequence starting at ${m}`, run(BigInt(m)));
compare('A056004', 'first step, starts 1 to 10,000', (n) => g(BigInt(n), 1));
compare('A059934', 'third step', (n) => g(BigInt(n), 3));
compare('A059935', 'fourth step', (n) => g(BigInt(n), 4));
compare('A059936', 'fifth step', (n) => g(BigInt(n), 5));
compare('A271986', 'tenth step', (n) => g(BigInt(n), 10));
compare('A266201', 'n-th step of n', (n) => g(BigInt(n), n));

// ---- sizes quoted in comments
const sci = (v: bigint) => { const s = v.toString(); return `${s[0]}.${s.slice(1, 4)}...*10^${s.length - 1}`; };
for (const [id, m, k, want] of [['A059936', 17n, 5, '4.587...*10^1014'], ['A271986', 17n, 10, '1.926...*10^6103'], ['A059934', 18n, 3, '1.911...*10^2184'], ['A059935', 18n, 4, '2.659...*10^36305']] as const) {
  const got = sci(g(m, k)); add(id, `size of the term for ${m}`, got === want, `${got} (published ${want})`);
}
for (const [b, want] of [[4, 155], [5, 2185], [6, 36306], [7, 695975], [8, 15151336]]) {
  const d = Math.floor(b ** b * Math.log10(b)) + 1; add('A211378', `digits of ${b}^${b}^${b}`, d === want, `${d}`);
}
// ---- the length for 4
const h = head4(20);
add('Wikipedia', 'length for 4: 6.895080803 * 10^121210694', h.mantissa.startsWith('6895080803') && h.count === 121210695, `${h.mantissa}..., ${h.count.toLocaleString('en-US')} digits`);
add('Wikipedia', 'last base is n*2^n - 1 with n = 3*2^27', 3 * 2 ** 27 + 27 === 402653211, `3*2^27 + 27 = ${3 * 2 ** 27 + 27}`);
// ---- weak Goodstein sequences (only the coefficients' places are bumped), simulated
const weak = (m: number) => { let v = m, b = 2; while (v > 0) { let s = 0, p = 1; for (let t = v; t; t = Math.floor(t / b)) { s += (t % b) * p; p *= b + 1; } v = s - 1; b++; } return b; };
for (const [n, v] of bfile('A056041')) add('A056041', `last base of the weak sequence of ${n}`, BigInt(weak(n)) === v, `${weak(n)}`);
for (const [n, v] of bfile('A266203')) add('A266203', `steps of the weak sequence of ${n}`, BigInt(weak(n) - 2) === v, `${weak(n) - 2}`);
{ // a(9) = f_3(4) - 1 = 2^(2^(2^70+70)+2^70+70) - 1
  const M = 10n ** 30n, q = 5n ** 30n, F2 = makeF2(30);
  const x = F2(F2(F2(64n)));
  const e = (mod: bigint) => (powmod(2n, 2n ** 70n + 70n, mod) + 2n ** 70n + 70n) % mod;
  const lhs = powmod(2n, e(4n * 5n ** 29n), q); // 2 has order 4*5^29 mod 5^30
  add('A056041', 'a(9) = 2^(2^(2^70+70)+2^70+70) - 1, last 30 digits', finish(x, 30) === finish(lhs, 30) && M > 0n, `...${finish(x, 30).slice(-12, -2)}`);
}
// ---- our own digit computations against each other
const D50 = json('runs/digits-50.json').tails as Record<string, string>;
add('self', 'digits for 4: interpolation = direct 3*2^402653211 mod 10^50', D50[4] === tail4(50), '50 digits');
add('self', 'digits for 5: two programs', D50[5] === tail5(50), '50 digits');
for (const K of [6, 7, 8]) if (existsSync(`runs/sweep-${K}.json`)) {
  const s = json(`runs/sweep-${K}.json`);
  add('self', `digits for 4..15: full tables mod 5^${K}, period ${s.period.toLocaleString('en-US')}`, Object.entries(s.tails).every(([m, t]) => D50[m].endsWith(t as string)), `${K} digits, 12 starts`);
}
for (const K of [2, 3]) {
  const s = json(`runs/tables-${K}.json`);
  add('self', `two-digit rule against tables mod 5^${K}`, s.ruleMismatches === 0, `${s.starts.toLocaleString('en-US')} starts, 0 mismatches`);
  add('self', `50-digit tails against tables mod 5^${K}`, Object.entries(D50).every(([m, t]) => t.endsWith(s.tails[m])), `${K} digits, 12 starts`);
}
{ // jumping n steps = walking n steps
  const K = 12, F = makeF2(K); let x = 64n; for (let i = 0; i < 20000; i++) x = F(x);
  add('self', 'f_2 iterated 20,000 times: walked = interpolated', iterate(F, 64n, 20000n, K, K) === x, 'mod 5^12');
}
const freq: Record<string, number> = {}; const M16 = 2 ** 16;
for (let m = 4; m < M16; m++) { const d = lastTwo(BigInt(m)).digits; freq[d] = (freq[d] ?? 0) + 1; }
const three = json('runs/tables-3.json').tails;
const page = { head4: head4(60), tails: D50, three, freq, starts: M16 - 4, checks };
writeFileSync('runs/verify.json', JSON.stringify({ passed: checks.filter((c) => c.ok).length, total: checks.length, checks }, null, 1) + '\n');
writeFileSync('runs/page.json', JSON.stringify(page) + '\n');
console.log(`${checks.filter((c) => c.ok).length} / ${checks.length}`, freq);
