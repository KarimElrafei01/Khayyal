// The city map: B, or a click on the small round map. Everything lives in ./kharita/; if it fails the game goes on without it.
export async function init(ctx) {
  if (!ctx.city?.town || !globalThis.KH_TOWN) return {};
  try { return await (await import('./kharita/main.js')).make(ctx); } catch (e) { console.warn('kharita off:', e.message, e.stack); return {}; }
}
