// Challenges and places to find. Shared base: quests/core.js. Parts: quests/{race,sky,thief,sights}.js, each `export async function make(ctx, Q)` returning
// the same hooks as a feature module (see README.md), all optional. A part that is missing or broken is left out; the rest keeps working.
import { makeCore } from './quests/core.js';
const PARTS = ['race', 'sky', 'thief', 'sights', 'mart', 'cafe', 'food'], READY = PARTS; // READY = checked and switched on in the normal game; the working copy (?town) loads all
export async function init(ctx) {
  if (!ctx.city?.town) return {};
  const Q = makeCore(ctx), only = (new URLSearchParams(location.search).get('quest') || '').split(',').filter(n => /^[a-z]+$/.test(n)), parts = []; // ?quest=race loads that part alone
  for (const n of only.length ? only : new URLSearchParams(location.search).has('town') ? PARTS : READY) { try { const m = await import(`./quests/${n}.js`), p = await m.make(ctx, Q); if (p) { p.name = n; parts.push(p); Q.parts[n] = p; } } catch (e) { console.warn('quests: ' + n + ' left out:', e.message); } }
  const each = (h, ...a) => { for (const p of parts) p[h]?.(...a); };
  return { Q, step(dt, inp) { Q.step(dt); each('step', dt, inp); }, after(dt) { each('after', dt); }, view(dt) { each('view', dt); }, draw(dt, snap) { Q.draw(dt, snap); each('draw', dt, snap); },
    key(code, down) { for (const p of parts) if (p.key?.(code, down)) return true; return Q.key(code, down); }, blur() { each('blur'); }, reset() { Q.reset(); each('reset'); }, tests: [...Q.tests, ...parts.flatMap(p => p.tests || [])] };
}
