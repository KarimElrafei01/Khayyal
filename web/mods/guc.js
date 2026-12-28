// The German University in Cairo campus, a fan-made likeness north of New Cairo (no affiliation with the university).
// Parts live in ./guc/ and ../parts/guc/; if anything fails the game goes on without it.
export async function init(ctx) {
  if (!ctx.city?.town || !globalThis.KH_TOWN) return {};
  try { return await (await import('./guc/main.js')).make(ctx); } catch (e) { console.warn('guc off:', e.message, e.stack); return {}; }
}
