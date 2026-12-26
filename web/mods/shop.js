// Hagg Super & Sons, the hero outfitters: buy weapons, outfits and horse gear with the game's own money. Everything lives in ./shop/;
// if it fails the game goes on without it.
export async function init(ctx) {
  if (!ctx.city?.town || !globalThis.KH_TOWN) return {};
  try { return await (await import('./shop/main.js')).make(ctx); } catch (e) { console.warn('shop off:', e.message, e.stack); return {}; }
}
