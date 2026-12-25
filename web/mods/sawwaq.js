// The microbus shift: a glowing ring at the maw2af, G at the wheel, and the van drives. ?mods=...,shift
import './sawwaq/keys.js';
// Before the city is built: no car is left parked in the eighteen metres of kerb at each stop.
if (globalThis.KH_TOWN) try {
  const [{ parked }, { STOPS, kerb }] = await Promise.all([import(`../${globalThis.KH_TOWN}/cars-net.js`), import('./sawwaq/stops.js')]);
  for (const stop of STOPS) { const k = kerb(stop), z = k.road.axis === 'z'; for (let i = parked.length; i--;) { const v = parked[i], along = ((z ? v.z : v.x) - stop.s) * stop.dir, off = Math.abs((z ? v.x - k.x : v.z - k.z)); if (along > -26 && along < 13 && off < 2.4) parked.splice(i, 1); } }
} catch (e) { console.warn('shift: stops keep their parked cars', e); }
export async function init(ctx) {
  if (!ctx.city?.town) return {};
  try { const m = await import('./sawwaq/game.js'); return await m.make(ctx); }
  catch (e) { console.warn('shift off', e); return {}; }
}
