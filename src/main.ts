import './style.css';
import page from '../runs/page.json';
import { blocks, hereditary, lastTwo, terms } from './goodstein.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
const by10 = (s: string) => s.replace(/(\d{10})(?=\d)/g, '$1 ');
const tails = page.tails as Record<string, string>;
const fail = page.checks.filter((c) => !c.ok).length;

$('lede').innerHTML =
  `The <b>last digits</b> can still be found exactly. The last two follow from the binary digits of the start, ` +
  `and for starts 4 to 15 there are 50. ${page.checks.length - fail} of ${page.checks.length} checks agree.`;

// ---------- any start ----------
const PICKS: [string, string][] = [['4', '4'], ['5', '5'], ['19', '19'], ['100', '100'], ['65536', '2¹⁶'], [String(10n ** 100n), '10¹⁰⁰']];
function show() {
  const inp = $<HTMLInputElement>('m');
  const s = inp.value.replace(/[\s,_]/g, '');
  const good = /^\d{1,400}$/.test(s) && BigInt(s) >= 4n;
  inp.classList.toggle('bad', !good);
  if (!good) { $('two').innerHTML = '<p class="small dim">Enter a whole number from 4 up, at most 400 digits.</p>'; $('terms').innerHTML = ''; return; }
  const m = BigInt(s), t = lastTwo(m), bits = m.toString(2);
  const small = bits.length <= 40;
  const first = t.steps[0];
  const r = t.start === 8 ? 3 : 4;
  const add0 = 10, add1 = r === 4 ? 15 : 5;
  const why = t.start === 3
    ? first.e & 1 ? `24 + 20·(${blocks(first.e)} + 1)` : `24 + 20·${blocks(first.e)}`
    : t.start === 4 ? `14${first.e & 1 ? ' + 5' : ''}` : t.start === 6 ? '9' : `18${first.e & 1 ? ' − 5' : ''}`;
  const B = (Number(t.digits) + 2) % 100;
  const known = tails[s];
  $('two').innerHTML =
    `<div class="verdict p">the length ends in …${t.digits}</div>` +
    (known ? `<p class="eq">…${by10(known)}</p>` : '') +
    (small ? `<div class="bitrow">${[...bits].map((b, i) => { const e = bits.length - 1 - i; return `<span class="${b === '0' ? 'z' : e < 2 ? 'lo' : e === first.e ? 'fi' : e & 1 ? 'od' : 'ev'}">${b}<i>${e}</i></span>`; }).join('')}</div>` : '') +
    `<table class="steps"><tr><th>1-bits at place</th><th>what they do</th><th>value mod 25</th></tr>` +
    `<tr><td><b class="k lo"></b>0 and 1</td><td>start value ${t.start}</td><td class="num">${t.start}</td></tr>` +
    `<tr><td><b class="k fi"></b>${first.e} (lowest from 2 up)</td><td>${why}</td><td class="num">${first.after}</td></tr>` +
    `<tr><td><b class="k ev"></b>even, above that</td><td>${t.even} × ${add0}</td><td class="num">${(first.after + add0 * t.even) % 25}</td></tr>` +
    `<tr><td><b class="k od"></b>odd, above that</td><td>${t.odd} × ${add1}</td><td class="num">${(first.after + add0 * t.even + add1 * t.odd) % 25}</td></tr></table>` +
    `<p class="small dim">Length + 2 is a multiple of 4 and leaves ${B % 25} mod 25, so it ends in ${String(B).padStart(2, '0')}.</p>`;
  const rows = bits.length <= 60 ? terms(m, 9) : [m];
  const cut = (v: string) => (v.length > 60 ? `${v.slice(0, 24)}…${v.slice(-12)} <span class="dim">(${v.length} digits)</span>` : v);
  $('terms').innerHTML = '<tr><th>base</th><th>value</th><th>written in that base</th></tr>' +
    rows.map((v, i) => {
      const h = i < 3 || v < 10n ** 12n ? hereditary(v, BigInt(i + 2)) : '';
      const short = h && h.replace(/<[^>]*>/g, '').length <= 90;
      return `<tr><td>${i + 2}</td><td class="v">${cut(String(v))}</td><td class="v">${short ? h : '<span class="dim">long</span>'}</td></tr>`;
    }).join('') +
    (rows[rows.length - 1] === 0n ? '' : '<tr><td>⋮</td><td class="v dim">grows on, and reaches 0 in the end</td><td></td></tr>');
}
$('go').onclick = show;
$('m').onkeydown = (e) => { if (e.key === 'Enter') show(); };
for (const [v, label] of PICKS) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = () => { $<HTMLInputElement>('m').value = v; show(); };
  $('picks').append(b);
}
show();

// ---------- tails ----------
$('tails').innerHTML = '<tr><th>start</th><th>length ends in</th></tr>' +
  Object.entries(tails).map(([m, t]) => `<tr><td>${m}</td><td class="mono">…${by10(t.slice(0, -2))}<b class="hot">${t.slice(-2)}</b></td></tr>`).join('');
let worker: Worker | null = null;
$('live').onclick = () => {
  worker?.terminate();
  const m = Number($<HTMLSelectElement>('lm').value), K = Number($<HTMLSelectElement>('nd').value);
  $('liveNote').textContent = 'computing…';
  $('liveOut').textContent = '';
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onerror = () => { $('liveNote').textContent = 'the calculation failed in this browser'; };
  worker.onmessage = (e: MessageEvent<{ m: number; K: number; tail: string; ms: number }>) => {
    const d = e.data, same = d.tail.slice(-50) === tails[d.m];
    $('liveNote').innerHTML = `start ${d.m}, ${d.K} digits in ${(d.ms / 1000).toFixed(2)} s — <span class="${same ? 'ok' : 'ng'}">last 50 ${same ? 'match' : 'differ from'} the table</span>`;
    $('liveOut').textContent = '…' + by10(d.tail);
  };
  worker.postMessage({ m, K });
};

// ---------- side ----------
$('rule').innerHTML =
  `<p>The <b>last digit is 6</b> if the start leaves 3 when divided by 4. Otherwise it is <b>2</b>.</p>` +
  `<p>For the digit before it, take the binary digits of the start. Places 0 and 1 fix a start value. The lowest 1 from place 2 up is special. ` +
  `After that only two counts matter: the 1s at <span class="cev">even places</span> and at <span class="cod">odd places</span>.</p>` +
  `<p class="small dim">Two starts that agree on all of this have lengths with the same ending, however far apart they are.</p>`;
const F = Object.entries(page.freq as Record<string, number>).sort((a, b) => a[0].localeCompare(b[0]));
const top = Math.max(...F.map((f) => f[1]));
$('freq').innerHTML = F.map(([d, n]) => `<div class="bar" title="${n} starts"><span class="mono">…${d}</span><i style="width:${((n / top) * 70).toFixed(1)}%"></i><em>${((100 * n) / page.starts).toFixed(1)}%</em></div>`).join('');
$('checks').innerHTML = [...page.checks].sort((a, b) => Number(a.ok) - Number(b.ok))
  .map((c) => `<div class="claim"><span class="${c.ok ? 'ok' : 'ng'}">${c.ok ? '✓' : '≠'}</span> <b>${esc(c.id)}</b> <span class="src">${esc(c.what)}</span><div class="res">${esc(c.detail)}</div></div>`)
  .join('');
