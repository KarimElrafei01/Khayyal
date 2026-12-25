// Crowd voices and hands, synthesised. One entry is ONE person, so a crowd is built at play time from whoever is reacting:
// different people, places, moments and takes. Entries have the same shape as web/sfx.js DEF: [loudness, takes, builder(i)].
const SR = 44100, TAU = Math.PI * 2, { sin, cos, exp, min, max, abs, PI, pow } = Math;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, r2 = () => rnd() * 2 - 1, rg = (a, b) => a + (b - a) * rnd();
const buf = s => new Float32Array(Math.ceil(s * SR));
const VOW = { a: [760, 1220, 2600], e: [500, 1800, 2550], eh: [620, 1650, 2500], o: [520, 900, 2450], u: [340, 800, 2300], i: [320, 2200, 2950], uh: [600, 1150, 2450] };
// a resonator whose frequency can move
const reson = () => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, a1 = 0, a2 = 0; return { set(f, bw) { const w = TAU * min(f, 9000) / SR, al = sin(w) * bw / (2 * f), n = 1 + al; b0 = al / n; a1 = -2 * cos(w) / n; a2 = (1 - al) / n; }, run(x) { const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; } }; };
// a throat: a buzz of uneven pulses plus breath, shaped by three moving mouth resonances
function voice(out, at, dur, o) {
  const { f0, vow, amp, breath = .12, open = .6, scale = 1, jit = .032 } = o, F = [reson(), reson(), reson(), reson()], n = Math.round(dur * SR), i0 = Math.round(at * SR);
  let ph = 0, per = 1, sh = 1, prev = 0, lp = 0, drift = 0;
  for (let i = 0; i < n && i0 + i < out.length; i++) { const t = i / SR, u = i / n;
    if (i % 64 === 0) { const [va, vb, k] = vow(u), A = VOW[va], B = VOW[vb]; for (let j = 0; j < 3; j++) F[j].set((A[j] + (B[j] - A[j]) * k) * scale * (1 + .015 * r2()), [110, 140, 220][j]); F[3].set(3500 * scale, 400); drift += (r2() * .05 - drift) * .07; }
    const f = f0(u) * (1 + drift + .008 * sin(TAU * 5.3 * t)) * per; ph += f / SR; if (ph >= 1) { ph -= 1; per = 1 + r2() * jit; sh = 1 + r2() * .12; }
    const g = ph < open ? .5 - .5 * cos(PI * ph / (open * .72)) * (ph < open * .72 ? 1 : 0) - (ph >= open * .72 ? .5 - cos(PI * (ph - open * .72) / (open * .56)) : 0) : 0, d = (g - prev) * SR / (f * 9); prev = g;
    lp += .35 * (r2() - lp); const src = d * sh + lp * breath * (ph < open ? 1.4 : .5), a = amp(u) * min(1, t * 90) * min(1, (dur - t) * 40);
    out[i0 + i] += a * (F[0].run(src) * 1 + F[1].run(src) * .62 + F[2].run(src) * .34 + F[3].run(src) * .14); }
}
function breathy(out, at, dur, vow, gain, scale, f) { const F = [reson(), reson(), reson()], n = Math.round(dur * SR), i0 = Math.round(at * SR); for (let j = 0; j < 3; j++) F[j].set(VOW[vow][j] * scale, [260, 320, 500][j]); let lp = 0; for (let i = 0; i < n && i0 + i < out.length; i++) { const u = i / n; lp += (f ? f(u) : .5) * (r2() - lp); out[i0 + i] += gain * sin(PI * pow(u, .7)) ** 1.5 * (F[0].run(lp) * .8 + F[1].run(lp) + F[2].run(lp) * .7); } }
// pitch arcs up, holds, sags
const arc = (lo, hi, end, peak = .28) => u => u < peak ? lo + (hi - lo) * sin(u / peak * PI / 2) : hi + (end - hi) * pow((u - peak) / (1 - peak), 1.4);
const hump = (a = .1, r = .4) => u => min(1, u / a) * min(1, (1 - u) / r) * (1 + .12 * sin(u * 23));
function cheer(i, base, scale) { const dur = rg(.6, 1.25), o = buf(dur + .1), kind = i % 4, f = base * rg(.85, 1.2);
  if (kind === 0) voice(o, 0, dur, { f0: arc(f, f * 1.5, f * 1.1), vow: u => ['eh', 'a', min(1, u * 2.2)], amp: hump(), scale, breath: .18, open: .52 });                       // "yeaah"
  else if (kind === 1) voice(o, 0, dur, { f0: arc(f * 1.1, f * 1.9, f * 1.35, .45), vow: u => ['o', 'u', min(1, u * 1.6)], amp: hump(.14, .35), scale, breath: .14, open: .66 });  // "wooo"
  else if (kind === 2) { voice(o, 0, .22, { f0: arc(f * 1.2, f * 1.45, f * 1.1, .4), vow: () => ['eh', 'eh', 0], amp: hump(.1, .3), scale, breath: .2, open: .5 }); voice(o, .25, dur - .2, { f0: arc(f * 1.25, f * 1.6, f * 1.0, .2), vow: u => ['eh', 'a', u], amp: hump(.06, .5), scale, breath: .2, open: .52 }); }  // "hey-hey"
  else voice(o, 0, dur, { f0: arc(f, f * 1.35, f * 1.2, .5), vow: u => ['a', 'uh', u * u], amp: hump(.08, .45), scale, breath: .24, open: .55 });                              // "aaah"
  return o; }
function gasp(i, base, scale) { const o = buf(.75), v = pick(['a', 'uh', 'eh', 'o']); breathy(o, .0, rg(.2, .32), v, rg(.45, .7), scale, u => .14 + .3 * u);
  if (i % 2 === 0) { const f = base * rg(1.15, 1.5); voice(o, rg(.2, .3), rg(.18, .36), { f0: arc(f, f * 1.18, f * .78, .2), vow: u => [i % 4 ? 'o' : 'a', 'uh', u], amp: u => .8 * hump(.08, .6)(u), scale, breath: .45, open: .62 }); } return o; }
const pick = a => a[rnd() * a.length | 0];
function murmur(i) { const o = buf(2), woman = i % 2, base = woman ? rg(185, 235) : rg(100, 140), scale = woman ? 1.16 : 1; let t = .02; const n = 3 + (rnd() * 5 | 0);
  for (let k = 0; k < n && t < 1.6; k++) { const d = rg(.09, .24), f = base * (1 + .22 * r2()) * (1 - k * .02), va = pick(Object.keys(VOW)), vb = pick(Object.keys(VOW)); if (rnd() < .5) breathy(o, t, .03, pick(['e', 'i', 'a']), rg(.1, .25), scale); voice(o, t + .012, d, { f0: u => f * (1 + .1 * sin(PI * u)), vow: u => [va, vb, u], amp: u => .5 * sin(PI * u) ** .6, scale, breath: .2, open: .68 }); t += d + rg(.02, .13); }
  let a = 0; for (let k = 0; k < o.length; k++) { a += .38 * (o[k] - a); o[k] = a; } return o; }
// one pair of hands, a handful of claps: never quite on the beat, never twice the same strength
function claps(i) { const o = buf(2), period = rg(.17, .28), n = 5 + (rnd() * 5 | 0), f = rg(850, 2300), q = rg(.8, 1.8); let t = .01;
  for (let k = 0; k < n; k++) { const r = reson(), r3 = reson(), g = rg(.55, 1) * (k === 0 ? .7 : 1) * (k > n - 3 ? .75 : 1), ff = f * (1 + .12 * r2()), tau = rg(.0035, .009), i0 = Math.round(t * SR); r.set(ff, ff / q); r3.set(ff * rg(2.1, 2.9), ff * 1.4);
    for (let s = 0; s < SR * .07 && i0 + s < o.length; s++) { const x = s / SR, v = r2() * min(1, x * 1800) * (exp(-x / tau) + .10 * exp(-x / .022)); o[i0 + s] += g * (r.run(v) * 1.4 + r3.run(v) * .7 + v * .05); }
    t += period * (1 + .16 * r2()); }
  return o; }
export const VOICES = {
  c_cheerM: [.34, 10, i => cheer(i, 150, 1)], c_cheerW: [.30, 10, i => cheer(i, 265, 1.17)], c_cheerT: [.30, 6, i => cheer(i, 235, 1.22)],
  c_gaspM: [.24, 6, i => gasp(i, 160, 1)], c_gaspW: [.22, 6, i => gasp(i, 270, 1.17)],
  c_murmur: [.16, 10, murmur], c_clap: [.42, 12, claps]
};
