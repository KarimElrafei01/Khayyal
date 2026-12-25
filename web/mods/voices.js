// Recorded voice lines. Files are web/voice/<name>_<take>.mp3; add takes to LINES and one is picked at random, never the same twice running.
// gain evens out the recordings (all about -14 LUFS)
const LINES = { caller_ramses: { takes: 1, gain: 1.15 }, caller_giza: { takes: 1, gain: .63 }, potato_call: { takes: 1, gain: .88 }, corn_call: { takes: 1, gain: 0.66 }, hommos_call: { takes: 1, gain: 0.76 } };
// destination number at the station (order of SHOUT in town/mawqaf.js) -> line
const CALLERS = { 0: 'caller_ramses', 1: 'caller_giza' };
// food cart kind -> the call of its vendor, and how long he rests between two calls (seconds)
const VENDORS = { potato: { line: 'potato_call', rest: [8, 14] }, corn: { line: 'corn_call', rest: [8, 14] }, hommos: { line: 'hommos_call', rest: [8, 14] } }, HEAR = 32;
export async function init(ctx) {
  for (const n in LINES) ctx.sfx.load(n, Array.from({ length: LINES[n].takes }, (_, i) => new URL(`../voice/${n}_${i + 1}.mp3`, import.meta.url).href), LINES[n].gain);
  const say = (line, p) => ctx.snd(line, { x: p.x, z: p.z, tuned: true, rate: .98 + Math.random() * .04, wet: .12 });
  const street = ctx.city?.parts?.street, station = street?.mawqaf;
  if (station) { station.voiced = new Set(Object.keys(CALLERS).map(Number)); station.onShout = (p, dest) => say(CALLERS[dest], p); }
  const vendors = (street?.food?.carts || []).filter(c => VENDORS[c.kind]).map(c => ({ v: VENDORS[c.kind], at: c.vendor || c, wait: .8 }));
  return {
    step(dt) { const { st } = ctx; if (st.mode === 'foodbuy') return; // quiet while he serves
      for (const c of vendors) { if (Math.hypot(c.at.x - st.x, c.at.z - st.z) > HEAR) continue; if ((c.wait -= dt) > 0) continue; c.wait = c.v.rest[0] + Math.random() * (c.v.rest[1] - c.v.rest[0]); say(c.v.line, c.at); } }
  };
}
