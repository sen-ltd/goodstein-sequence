import { describe, expect, it } from 'vitest';
import { bump, finish, head4, hereditary, iterate, lastTwo, makeF2, powmod, tail4, tail5, terms } from '../src/goodstein.ts';

const f2 = (x: number) => x * 2 ** x;
/** real sequence started at base b: the base at which it has just passed zero */
function lastBase(v: bigint, b: bigint): number {
  while (v >= 0n) { v = bump(v, b) - 1n; b++; }
  return Number(b);
}

describe('the sequence', () => {
  it('bumps hereditary bases', () => {
    expect(bump(4n, 2n)).toBe(27n);
    expect(bump(100n, 2n)).toBe(228767924549637n);
    expect(hereditary(100n, 2n)).toBe('2<sup>2<sup>2</sup> + 2</sup> + 2<sup>2<sup>2</sup> + 1</sup> + 2<sup>2</sup>');
  });
  it('gives the known first terms', () => {
    expect(terms(3n, 20)).toEqual([3n, 3n, 3n, 2n, 1n, 0n]);
    expect(terms(4n, 6)).toEqual([4n, 26n, 41n, 60n, 83n, 109n]);
    expect(terms(19n, 3)[2]).toBe(4n ** 256n + 3n);
  });
  it('ends where the fast-growing functions say, on real runs', () => {
    // digits a,b,c in base b0 = w^2*a + w*b + c; the run ends at f_2^a(f_1^b(f_0^c(b0+1)))
    for (const b0 of [3, 4, 5, 6, 7]) for (const [b, c] of [[0, 0], [0, 2], [1, 1], [2, 0]]) {
      const x = (b0 + 1 + c) * 2 ** b;
      expect(lastBase(BigInt(b * b0 + c), BigInt(b0))).toBe(x);
      if (x <= 12) expect(lastBase(BigInt(b0 * b0 + b * b0 + c), BigInt(b0))).toBe(f2(x));
    }
  });
});

describe('last digits', () => {
  it('length for 4 is 3*2^402653211 - 2', () => {
    expect(tail4(20)).toBe('23844928197722374142');
    const h = head4(10);
    expect(h).toEqual({ mantissa: '6895080803', count: 121210695 });
  });
  it('leading digits agree with numbers small enough to write out', () => {
    for (const e of [50, 1000, 4096, 20011]) {
      const v = String(3n * 2n ** BigInt(e));
      const h = head4(12, e);
      expect(h.count).toBe(v.length);
      expect(h.mantissa).toBe(v.slice(0, 12));
    }
  });
  it('finish() solves v = 0 mod 2^K, v = x mod 5^K', () => {
    const v = 3n * 2n ** 200n;
    expect(finish(v % 5n ** 12n, 12)).toBe(((v - 2n) % 10n ** 12n).toString().padStart(12, '0'));
  });
  it('f_2 mod 5^K agrees with exact values', () => {
    const F = makeF2(9), q = 5n ** 9n;
    for (const x of [4n, 24n, 64n, 384n, 2048n]) expect(F(x)).toBe((x * powmod(2n, x, q)) % q);
  });
  it('interpolated iterates equal walked iterates', () => {
    const K = 8, F = makeF2(K);
    for (const s of [24n, 64n, 2048n]) {
      let x = s;
      for (let n = 0; n <= 700; n++) {
        if (n % 35 === 0) expect(iterate(F, s, BigInt(n), K, K)).toBe(x);
        x = F(x);
      }
    }
  });
  it('f_3(3) computed by the machinery for huge numbers is the length for 4', () => {
    const F = makeF2(30);
    expect(finish(F(F(24n)), 30)).toBe(tail4(30));
  });
  it('digits for 5 do not depend on how many are asked for', () => {
    const t = tail5(80);
    for (const K of [2, 7, 20, 41]) expect(t.endsWith(tail5(K))).toBe(true);
  });
});

describe('the two-digit rule', () => {
  it('matches longer computations for 4 and 5', () => {
    expect(lastTwo(4n).digits).toBe(tail4(2));
    expect(lastTwo(5n).digits).toBe(tail5(2));
  });
  it('last digit is 2, or 6 when m = 3 mod 4', () => {
    for (let m = 4n; m < 5000n; m++) expect(lastTwo(m).digits[1]).toBe(m % 4n === 3n ? '6' : '2');
  });
  it('works for a start with a hundred digits and rejects tiny ones', () => {
    expect(lastTwo(10n ** 100n).digits).toMatch(/^\d2$/);
    expect(() => lastTwo(3n)).toThrow();
  });
});
