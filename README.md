# goodstein-sequence

Write a number in base 2, exponents included. Change every 2 to a 3 and subtract 1. Change every 3 to a 4 and subtract 1, and so on. This is a **Goodstein sequence**:

    4, 26, 41, 60, 83, 109, 139, …

It grows for a very long time, and it always returns to 0. Starting at 4 it has 3·2^402653211 − 2 terms, a number with 121,210,695 digits. Starting at 5, the length is beyond any tower of exponents you could write out.

This repository computes the **last digits of those lengths**, in plain TypeScript:

- the last two digits for **any** start, from its binary digits;
- the last 50 digits for starts 4 to 15.

Demo: https://sen.ltd/portfolio/goodstein-sequence/

![screenshot](assets/screenshot.png)

## Results

The length counts all terms, the final 0 included.

| start | the length ends in |
|---|---|
| 4 | …5761965895 1446422310 1931354193 2384492819 7722374142 |
| 5 | …6167795336 3909003742 5243814423 6440918677 6843812862 |
| 6 | …7627329359 6984101088 4189012052 5561112707 6313104382 |
| 7 | …3052361303 7802615060 8986293029 2191514351 9855443966 |
| 8 | …8807159726 6575055286 0513281239 6886383926 0732555262 |
| 9 | …7287139896 9045721798 8487195279 8902754142 5579884542 |
| 10 | …6924427760 9001371698 3706986960 2092266432 5883101182 |
| 11 | …9875645575 5489848290 9469372943 7203722212 3582783486 |
| 12 | …7966750316 3277469590 1617046038 9314186718 3088861182 |
| 13 | …8243037883 7829009908 3065216500 7610100149 9224571902 |
| 14 | …3389819210 4081818213 7804631225 7855584360 2152423422 |
| 15 | …6913488609 0684546300 5978391589 0964883231 0802382846 |

I found no published value for these digits, apart from the formula for start 4.

**Any start m ≥ 4.** Let x be the length plus 2. Then x is a multiple of 4, and x mod 25 is found like this:

1. Take the lowest 1-bit of m at place 2 or higher. Call its place e, and let c = 1 if e is odd, else 0.

   | m mod 4 | x mod 25 after this bit |
   |---|---|
   | 0 | 24 + 20·(N + c) |
   | 1 | 14 + 5c |
   | 2 | 9 |
   | 3 | 18 − 5c |

   N is needed only for multiples of 4. Write e − c in hereditary base 2, replace every 2 by 3, divide by 3.
2. Every further 1-bit at an even place adds 10. At an odd place it adds 15, or 5 if m ≡ 3 (mod 4).

So the last digit of the length is 6 when m ≡ 3 (mod 4), and 2 otherwise.

`runs/verify.json` holds 51 checks and all agree: fifteen OEIS sequences, sizes quoted in comments, the length for 4 on Wikipedia, and the runs below against each other.

## Why it works

Caicedo (2007): if m = 2^m₁ + … + 2^m_k with m₁ > … > m_k, then

    length + 2 = f_o(m₁)( … f_o(m_k)(3) … )

Here o(e) is the exponent in hereditary base 2 with 2 replaced by ω. The functions are f₀(x) = x+1, f_{α+1}(x) = f_α applied x times to x, and f_λ(x) = f_{λ[x]}(x) at limits. So f₁(x) = 2x and f₂(x) = x·2^x.

**Powers of 2 are no problem.** After one f₂, x = (3 or 1) · 2^(something huge). Modulo 2^K it is 0. Only the residue modulo 5^K is left.

**Modulo 5, nothing moves.** When 4 divides x, 2^x ≡ 1 (mod 5), so f₂(x) ≡ x. Everything above f₂ is built by repeating it.

**Modulo 25.** For x a multiple of 4 and not of 5, f₂(x) ≡ x + 10x². If f_α(x) ≡ x + 10·h(x), then doing it x times gives h_{α+1} = x·h_α. So h = x^k for f_k. At a limit, k becomes x itself, and x^x ≡ 1 (mod 5) because 4 divides x. Hence

    f_α(x) ≡ x + 10 · x^(finite part of α)   (mod 25)   for every α ≥ 2 with finite part c, taking h = 1 at c = 0 for α ≥ ω

An exponent's finite part is just its lowest bit, which is where the even and odd places come from. The first step starts from a literal 3, 4, 6 or 8, which is not huge. It is handled by summing the same increments along the whole descent of α down to f₂. For 4, 6 and 8 each block of the sum cancels modulo 5. For 3 the number of blocks N remains.

**Modulo 5^K** (`tools/digits.mts`). f_k(x) − x is divisible by 5 as a power series, so the n-th iterate is a 5-adic analytic function of n (the idea of Poonen, *p-adic interpolation of iterates*). Its Newton series needs about 2K terms, for any n:

    F^n(x) = Σ_j C(n, j) · Δ^j,   Δ^j divisible by 5^(1 + (j−1)/2)

The same is true of the level. The functions f₄, f₈, f₁₂, … are interpolated in the level as well, which gives f_ω(x) = f_x(x) for huge x. The divisibility bounds are written at the top of the file. They are a derivation in comments, not a formal proof, so the results are checked independently:

- `tools/sweep.mts` tabulates f_k on all residues mod 5^K and steps k through a **whole period**, with no interpolation. The period is confirmed by coming back to the same table. It agrees for K = 6, 7 and 8 on all 12 starts.
- `tools/tables.mts` closes the hierarchy under its own operations mod 25 and mod 125 (20 and 2,500 different functions). This gives the digits for all 65,532 starts below 2^16. The two-digit rule has 0 mismatches.
- For start 4, all 50 digits equal those of 3·2^402653211 − 2. For start 5, a second program that uses only f₂ gives the same 50.

## Tests

`npm test` runs 13 tests, including real runs of the sequence against the fast-growing functions, and interpolated iterates against walked ones.

## Run it

```sh
npm ci
npm test
npm run dev                    # the page
node tools/tables.mts 3        # every start below 2^16, 3 digits, 1 s
node tools/sweep.mts 7         # full-period tables, 10 s
node tools/digits.mts 20       # 20 digits, 6 s
npm run digits                 # 50 digits, some minutes
npm run verify                 # rechecks, rewrites runs/page.json
```

TypeScript files in `tools/` run directly in Node 23.6 or later.

## Sources

- R. L. Goodstein, *On the restricted ordinal theorem* (1944)
- A. E. Caicedo, *Goodstein's function* (2007)
- B. Poonen, *p-adic interpolation of iterates* (2014)
- OEIS sequences named in `runs/verify.json` (b-files in `ref/`, CC BY-SA 4.0), and Wikipedia, *Goodstein's theorem*

## License

MIT

<!-- sen-publish:links -->
## Links

- 🌐 Demo: https://sen.ltd/portfolio/goodstein-sequence/
- 📝 記事: https://qiita.com/sen-ltd/items/d771412488d9c959574b
<!-- /sen-publish:links -->
