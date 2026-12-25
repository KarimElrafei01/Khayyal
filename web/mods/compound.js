// Security and residents of the gated compound in New Cairo (big city only).
// The code lives in web/town/compound-*.js; here only the hooks. The flag tells newcairo-compound.js to leave the barrier arms to us.
const TOWN = globalThis.KH_TOWN, DIR = `../${TOWN}/`; // '' outside the big city
if (TOWN) { globalThis.KH_COMPOUND = true; await import(DIR + 'compound-clips.js'); }

export async function init(ctx) {
  if (!TOWN || !ctx.city?.town || !ctx.city.parts.people?.assets || !ctx.city.parts.cars) { return {}; }
  const { makeLife } = await import(DIR + 'compound-life.js'), L = await makeLife(ctx);
  window.KH_COMPOUND_LIFE = L;
  return { step: dt => L.step(dt), draw: () => L.draw(), key: (code, down) => L.key(code, down), reset: () => L.reset() };
}
