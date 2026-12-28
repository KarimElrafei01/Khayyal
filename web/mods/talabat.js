// Delivery mode: a Talabat rider's motorbike from the orange stand in the square, with orders that keep coming.
import './talabat/keys.js';
export async function init(ctx) {
  if (!ctx.city?.town) return {};
  try { const m = await import('./talabat/game.js'); return await m.make(ctx); }
  catch (e) { console.warn('delivery off', e); return {}; }
}
