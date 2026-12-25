// Day, night and Ramadan. ?mods=daytime. The clock and KH_TIME are in town/time.js; daytime/light.js puts the hour on the scene.
// T jumps to the next of morning, golden hour and night. Y turns the Ramadan evening on and off. The clock at the top right opens the same as buttons.
import { makeLight } from './leil/light.js';

// two poses for Ramadan, added to the people's clip table before the city bakes it: eating at a table, and walking with a drum
if (globalThis.KH_TOWN) try {
  const { CLIPS, clipNames, clipIndex } = await import(`../${globalThis.KH_TOWN}/people-clips.js`);
  const add = (n, c) => { if (!CLIPS[n]) { CLIPS[n] = c; clipIndex[n] = clipNames.length; clipNames.push(n); } };
  add('eatsit', { n: 24, loop: 1, dur: 3.6, f: u => { const a = Math.max(0, Math.sin(u * Math.PI * 2)) ** .7, p = CLIPS.sit.f(u), mix = (x, y) => x + (y - x) * a;
    return { ...p, sp: p.sp + .05 + .06 * a, np: p.np + .2 - .1 * a, Lux: .16, Luy: -.82, Luz: .46, Llx: -.3, Lly: -.05, Llz: .95, Rux: mix(.16, .24), Ruy: mix(-.82, -.62), Ruz: mix(.46, .7), Rlx: mix(-.3, -.62), Rly: mix(-.02, .78), Rlz: mix(.95, .12) }; } });
  add('drumwalk', { ...CLIPS.walkS, f: u => { const beat = Math.max(0, Math.sin(u * Math.PI * 4));
    return { ...CLIPS.walkS.f(u), Lux: .28, Luy: -.82, Luz: .3, Llx: -.55, Lly: -.05, Llz: .82, Lc: .7, Rux: .28, Ruy: -.8, Ruz: .36, Rlx: -.42, Rly: .05 + .42 * beat, Rlz: .85, Rc: .85 }; } });
} catch (e) { console.warn('daytime: poses left out', e.message); }

const JUMPS = [['Morning', 'الصبح', 8], ['Noon', 'الضهر', 12.2], ['Golden hour', 'العصرية', 17], ['Night', 'بالليل', 21.5]], CYCLE = [8, 17, 21.5];
export async function init(ctx) {
  if (!ctx.city?.town) return {};
  let T; try { T = await import(`../${globalThis.KH_TOWN}/time.js`); } catch (e) { console.warn('daytime: no time.js in this city', e.message); return {}; }
  const QS = new URLSearchParams(location.search);
  T.installShaders(); // before anything is drawn
  const clock = T.makeClock({ frozen: ctx.TEST }); clock.auto = () => ctx.mods.some(m => m.Q?.now);
  const light = makeLight(ctx, T, clock);
  if (QS.has('hour')) clock.set(+QS.get('hour') || T.START);
  let ramadan = null;
  try { const m = await import('./leil/ramadan.js'); ramadan = await m.make(ctx, clock); } catch (e) { if (!/Failed to fetch|not found/i.test(e.message)) console.warn('daytime: ramadan left out:', e.message); }
  const setRamadan = on => { if (!ramadan) return; ramadan.set(on); for (const b of [btnR, barR]) b?.setAttribute('aria-pressed', on); };

  // ---- the clock on screen
  let face = null, panel = null, btnR = null, barR = null, btnP = null, shown = '';
  if (!ctx.TEST) {
    const css = document.createElement('style'); css.textContent = `#tm{position:fixed;right:22px;top:max(128px,env(safe-area-inset-top));z-index:1;text-align:right;font-variant-numeric:tabular-nums}
#tm button{font:inherit;color:var(--txt);background:#0c1e2ae0;border:1px solid #ffffff1c;border-radius:10px;padding:6px 12px;cursor:pointer}#tm button[aria-pressed=true]{border-color:var(--mint);color:var(--mint)}
#tm>button{display:inline-flex;gap:8px;align-items:center;font-size:17px;font-weight:700}#tm i{width:12px;height:12px;border-radius:50%;background:#ffc861;box-shadow:0 0 8px #ffc861}
#tm i.n{background:transparent;box-shadow:inset -4px -2px 0 0 #cfe0ff}#tm div{margin-top:6px;display:flex;flex-direction:column;gap:5px;align-items:stretch}#tm div[hidden]{display:none}#tm div button{font-size:13px;text-align:left;display:flex;justify-content:space-between;gap:14px}
@media (max-width:700px){#tm{top:112px;right:10px}}`; document.head.append(css);
    const box = document.createElement('div'); box.id = 'tm'; face = document.createElement('button'); face.title = 'Time of day (T: next, Y: Ramadan)'; const dot = document.createElement('i'), txt = document.createElement('span'); face.append(dot, txt); face.dot = dot; face.txt = txt;
    panel = document.createElement('div'); panel.hidden = true;
    const add = (label, key, fn) => { const b = document.createElement('button'), s = document.createElement('span'), k = document.createElement('small'); s.textContent = label; k.textContent = key; b.append(s, k); b.addEventListener('pointerdown', e => { e.stopPropagation(); fn(b); }); panel.append(b); return b; };
    for (const [en, ar, h] of JUMPS) add(en, ar, () => clock.jump(h));
    btnP = add('Hold the clock', '', b => { clock.frozen = !clock.frozen; b.setAttribute('aria-pressed', clock.frozen); });
    if (ramadan) btnR = add('Ramadan', 'رمضان', () => setRamadan(!clock.ramadan));
    face.addEventListener('pointerdown', e => { e.stopPropagation(); panel.hidden = !panel.hidden; });
    box.append(face, panel); document.body.append(box);
  }
  if (ramadan) { barR = ctx.button?.('ramadan', 'Y', 'Ramadan', down => { if (down) setRamadan(!clock.ramadan); }); barR?.setAttribute('aria-pressed', false); }
  if (QS.has('ramadan')) { setRamadan(true); await ramadan?.ready(); }
  const paint = () => { if (!face) return; const m = Math.floor(clock.hour * 60 / 5) * 5, s = String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); if (s !== shown) { shown = s; face.txt.textContent = s; face.dot.className = clock.hour >= 18.6 || clock.hour < 5.6 ? 'n' : ''; } };
  return {
    step(dt, inp) { clock.step(dt); ramadan?.step?.(dt, inp); },
    after(dt) { ramadan?.after?.(dt); },
    draw(dt, snap) { light.draw(); ramadan?.draw?.(dt, snap); paint(); },
    key(code, down) {
      if (ramadan?.key?.(code, down)) return true;
      if (code === 'KeyT') { if (down) { const next = CYCLE.find(h => h > clock.hour + .5) ?? CYCLE[0]; clock.jump(next); } return true; }
      if (code === 'KeyY' && ramadan) { if (down) setRamadan(!clock.ramadan); return true; }
      return false;
    },
    blur() { ramadan?.blur?.(); }, reset() { ramadan?.reset?.(); },
    tests: [o => ramadan?.state, ...(ramadan?.tests || [])],
    get ramadan() { return ramadan; },
  };
}
