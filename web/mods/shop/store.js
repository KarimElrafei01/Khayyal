// The wallet and what he owns. Money is the game's one purse (quests: Q.mem.money); owned and worn things are kept in the same save,
// so that paying and owning change in one write. Without the quests module it keeps a small save of its own.
const START = 100, KEY = 'khayyal.shop';
export function makeStore(ctx) {
  const Q = () => ctx.mods.find(m => m.Q)?.Q;
  let own = null;
  const local = () => { if (own) return own; try { own = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { own = {}; } return own; };
  const mem = () => Q()?.mem || local();
  const save = () => { const q = Q(); if (q) { q.save(); return; } if (ctx.TEST) return; try { localStorage.setItem(KEY, JSON.stringify(own)); } catch (e) { /* private window */ } };
  const shop = () => { const m = mem(), s = m.shop ||= {}; s.owned ||= {}; s.on ||= {}; return s; };
  const money = () => { const v = mem().money; return Number.isFinite(v) ? v : START; };
  // ?cash=20000 fills the wallet up to that much, for trying things on; it never takes money away
  const want = Number(new URLSearchParams(globalThis.location?.search).get('cash'));
  if (want > money()) { mem().money = Math.min(Math.floor(want), 1e6); save(); }
  return {
    money, owns: id => !!shop().owned[id], worn: () => ({ ...shop().on }),
    // true when it is his (now or already); false when the purse is too thin
    buy(item) { const s = shop(); if (s.owned[item.id]) return true; const m = money(); if (m < item.price) return false; mem().money = m - item.price; s.owned[item.id] = 1; save(); return true; },
    wear(slot, id) { const s = shop(); if (id) s.on[slot] = id; else delete s.on[slot]; save(); },
  };
}
