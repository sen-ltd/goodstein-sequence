// Goodstein sequences: the step rule, and exact last digits of their lengths.
//
// B(m) = the base at which the sequence of m has just passed zero = length + 2.
// Caicedo (2007): m = 2^m1 + ... + 2^mk (m1 > ... > mk)  =>  B(m) = f_{o(m1)}(...f_{o(mk)}(3)),
// where o() writes the exponent in hereditary base 2 and replaces 2 by omega, and
// f_0(x) = x+1, f_{a+1}(x) = f_a^x(x), f_lim(x) = f_{lim[x]}(x).  So f_1(x) = 2x, f_2(x) = x*2^x.

// ---------- the sequence itself ----------
/** Write v in hereditary base b and replace every b by c. */
export function bump(v: bigint, b: bigint, c = b + 1n): bigint {
  if (v < b) return v;
  let out = 0n;
  for (let e = 0n; v > 0n; e++, v /= b) {
    const d = v % b;
    if (d) out += d * c ** bump(e, b, c);
  }
  return out;
}
/** First n terms (bases 2, 3, ...), stopping after 0 or before a term with more than maxBits bits. */
export function terms(m: bigint, n: number, maxBits = 4000): bigint[] {
  const out = [m];
  for (let b = 2n; out.length < n; b++) {
    const v = out[out.length - 1];
    if (v === 0n) break;
    if (estBits(v, b) > maxBits) break;
    out.push(bump(v, b) - 1n);
  }
  return out;
}
function estBits(v: bigint, b: bigint): number {
  if (v < b) return 64;
  let e = 0n;
  for (let t = v / b; t > 0n; t /= b) e++;
  if (e >= b) { // the exponent itself grows
    if (estBits(e, b) > 40) return Infinity;
    e = bump(e, b);
  }
  return e > 1_000_000n ? Infinity : (Number(e) + 1) * Math.log2(Number(b + 1n));
}
/** Hereditary base-b notation as HTML, with the base printed as `sym`. */
export function hereditary(v: bigint, b: bigint, sym = String(b)): string {
  if (v < b) return String(v);
  const parts: string[] = [];
  for (let e = 0n; v > 0n; e++, v /= b) {
    const d = v % b;
    if (!d) continue;
    if (e === 0n) parts.unshift(String(d));
    else parts.unshift((d > 1n ? `${d}·` : '') + sym + (e > 1n ? `<sup>${hereditary(e, b, sym)}</sup>` : ''));
  }
  return parts.join(' + ');
}

// ---------- last two digits, for every m ----------
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** exponent e read in hereditary base 2 with 2 -> 3, reduced mod n (n = 5, 4 or 2) */
function at3(e: number, n: 5 | 4 | 2 | 1): number {
  if (n === 1) return 0;
  const phi = { 5: 4, 4: 2, 2: 1 }[n] as 4 | 2 | 1;
  let s = 0;
  for (let i = 0; 2 ** i <= e; i++) if (Math.floor(e / 2 ** i) & 1) s += 3 ** at3(i, phi);
  return s % n;
}
export interface Step { e: number; first: boolean; before: number; after: number }
export interface TwoDigits { digits: string; start: number; steps: Step[]; even: number; odd: number }
const START = [3, 4, 6, 8];
/** Last two digits of the length of the Goodstein sequence of m (m >= 4). */
export function lastTwo(m: bigint): TwoDigits {
  if (m < 4n) throw new RangeError('m >= 4');
  const bits = m.toString(2);
  const x0 = START[Number(m & 3n)];
  const r = x0 === 8 ? 3 : 4; // B mod 5, the same for ever after the first step
  let x = x0;
  const steps: Step[] = [];
  let even = 0, odd = 0;
  for (let e = 2; e < bits.length; e++) {
    if (bits[bits.length - 1 - e] !== '1') continue;
    const before = x, c = e & 1, first = steps.length === 0;
    if (first) {
      if (x0 === 3) x = 24 + 20 * (blocks(e) + c);
      else if (x0 === 4) x = 14 + 5 * c;
      else if (x0 === 6) x = 9;
      else x = 18 - 5 * c;
    } else {
      x += 10 * r ** c; // f_a(x) = x + 10 x^(finite part of a)  (mod 25)
      if (c) odd++; else even++;
    }
    x = mod(x, 25);
    steps.push({ e, first, before, after: x });
  }
  // B = 0 mod 4, B = x mod 25
  let B = x;
  while (B % 4) B += 25;
  return { digits: String(mod(B - 2, 100)).padStart(2, '0'), start: x0, steps, even, odd };
}
/** (limit part of the ordinal o(e), read at omega = 3) / 3, mod 5; 1/3 = 2 */
export const blocks = (e: number) => (at3(e - (e & 1), 5) * 2) % 5;

// ---------- many last digits for m = 4 and m = 5 ----------
export function powmod(b: bigint, e: bigint, m: bigint): bigint {
  let r = 1n;
  b %= m;
  for (; e > 0n; e >>= 1n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; }
  return r;
}
/** the v with v = x mod 5^K and v = 0 mod 2^K, minus 2 */
export function finish(x: bigint, K: number): string {
  const q = 5n ** BigInt(K), t = 2n ** BigInt(K);
  const inv = powmod(t % q, 4n * 5n ** BigInt(K - 1) - 1n, q);
  const B = t * ((((x % q) * inv) % q));
  const M = 10n ** BigInt(K);
  return ((B - 2n + M) % M).toString().padStart(K, '0');
}
/** x -> x*2^x mod 5^K for a huge x that is a multiple of 4 */
export const makeF2 = (K: number) => {
  const q = 5n ** BigInt(K), i4 = (3n * q + 1n) % 4n === 0n ? (3n * q + 1n) / 4n : (q + 1n) % 4n === 0n ? (q + 1n) / 4n : (2n * q + 1n) / 4n;
  return (x: bigint) => (x * powmod(16n, (x * i4) % q, q)) % q;
};
/**
 * F^n(x) mod 5^K for n known only mod 5^K, from J iterates (Mahler/Newton in n):
 * F^n(x) = sum_j C(n,j) D^j,  and 5^(j*rate) divides D^j because F = id mod 5.
 */
export function iterate(F: (x: bigint) => bigint, x: bigint, n: bigint, K: number, J: number): bigint {
  const it = [x];
  for (let j = 1; j < J; j++) it.push(F(it[j - 1]));
  return newton(it, n, K);
}
export function newton(vals: bigint[], n: bigint, K: number): bigint {
  const q = 5n ** BigInt(K);
  const d = vals.slice();
  let s = 0n, num = 1n, den = 1n; // C(n,j) = num/den; kept exact on the 5-part through a wider modulus
  const J = d.length;
  let v5 = 0; for (let t = J; t; t = Math.floor(t / 5)) v5 += Math.floor(t / 5);
  const wide = q * 5n ** BigInt(v5 + 1);
  for (let j = 0; j < J; j++) {
    const dj = ((d[0] % q) + q) % q;
    if (dj) s += (((num / (5n ** BigInt(val5(den)))) % q) * inv5(den / 5n ** BigInt(val5(den)), q)) % q * dj;
    for (let i = 0; i + 1 < d.length; i++) d[i] = d[i + 1] - d[i];
    d.pop();
    num = (((num * (n - BigInt(j))) % wide) + wide) % wide;
    den *= BigInt(j + 1);
  }
  return s % q;
}
const val5 = (n: bigint) => { let v = 0; while (n % 5n === 0n) { n /= 5n; v++; } return v; };
function inv5(a: bigint, q: bigint): bigint {
  let [r0, r1, s0, s1] = [q, a % q, 0n, 1n];
  while (r1) { const k = r0 / r1; [r0, r1] = [r1, r0 - k * r1]; [s0, s1] = [s1, s0 - k * s1]; }
  return ((s0 % q) + q) % q;
}
/** last K digits of the length for m = 4 (= 3*2^402653211 - 2) and m = 5 (= f_4(4) - 2) */
export function tail4(K: number): string {
  const M = 10n ** BigInt(K);
  return ((3n * powmod(2n, 402653211n, M) - 2n + M) % M).toString().padStart(K, '0');
}
export function tail5(K: number): string {
  const F2 = makeF2(K), q = 5n ** BigInt(K);
  // f_3(4) = f_2^4(4), the first step on the literal 4: 4*2^4 = 64
  let x = F2(F2(F2(64n)));
  // f_4(4) = f_3^4(4): three more, each on a number too big to write
  for (let i = 0; i < 3; i++) x = iterate(F2, x % q, x % q, K, K);
  return finish(x, K);
}
/** first `digits` digits and the number of digits of 3*2^e (the length for 4 has e = 402653211) */
export function head4(digits: number, e = 402653211): { mantissa: string; count: number } {
  const P = digits + 20, lim = 10n ** BigInt(P);
  let m = 1n, ex = 0;
  const trim = () => { while (m >= lim) { m /= 10n; ex++; } };
  for (const bit of e.toString(2)) { m *= m; ex *= 2; if (bit === '1') m *= 2n; trim(); }
  m *= 3n; trim();
  const s = m.toString();
  return { mantissa: s.slice(0, digits), count: s.length + ex };
}
