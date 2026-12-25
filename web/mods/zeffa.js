// The zaffa: now and then an Egyptian wedding procession takes a street. Everything lives in ./zeffa/; if any of it fails, the game goes on without it.
export async function init(ctx) {
  if (!ctx.city?.town || !ctx.city.parts.people || !ctx.city.parts.cars) return {};
  try { const m = await import('./zeffa/main.js'); return await m.init(ctx); }
  catch (e) { console.warn('zaffa left out:', e.message, e.stack); return {}; }
}
