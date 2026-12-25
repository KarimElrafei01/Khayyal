// Reputation: every neighbourhood remembers him. Good deeds raise it, bad ones lower it; people greet him by his rank, and vendors sometimes will not take his money.
// Others use globalThis.KH_REP: add(zone, points, whyEn, whyAr), level(zone) 0..4, points(zone), zone(x, z), treat(zone), on(fn).
import * as THREE from 'three';
const RANKS = [[0, 'غريب', 'Stranger'], [10, 'وش مألوف', 'Familiar face'], [28, 'جدع', 'Gada3'], [60, 'ابن البلد', 'Ibn el balad'], [110, 'كبير الحتة', 'Kebir el hetta']], MAX = 140;
const ZONES = { downtown: ['وسط البلد', 'Downtown'], nile: ['الكورنيش', 'The Corniche'], old: ['القاهرة القديمة', 'Old Cairo'], brick: ['الحارة', 'El Hara'], newcairo: ['القاهرة الجديدة', 'New Cairo'] };
const HELLO = [[], [['سلامو عليكو', 'Peace be upon you'], ['إزيك يا كابتن', 'How are you, captain']], [['منوّر يا جدع', 'You light up the place'], ['إزيك يا بطل', 'How are you, hero'], ['تسلم إيدك على اللي عملته', 'Bless you for what you did']],
  [['ابن البلد أهو!', 'There is our own boy!'], ['اتفضل اشرب شاي', 'Come, have a tea'], ['ربنا يحميك لأهلك', 'God keep you for your people'], ['ده اللي قلتلكم عليه', 'He is the one I told you about']],
  [['كبير الحتة وصل!', 'The big man of the quarter is here!'], ['الحتة كلها في ضهرك', 'The whole quarter has your back'], ['سلام للكبير', 'Salute to the boss'], ['نورت حتتك يا كبير', 'Welcome back to your quarter']]];
const { hypot, min, max, random } = Math, pick = a => a[random() * a.length | 0], rtl = s => '\u2067' + s + '\u2069';

export async function init(ctx) {
  const { st, city, cam, crew, TEST } = ctx; if (!globalThis.KH_TOWN || !city?.town) return {};
  const P = await import(`../${globalThis.KH_TOWN}/plan.js`), own = {}, fns = [];
  const Q = () => ctx.mods?.map(m => m.Q).find(Boolean) || globalThis.KH_MODS?.map(m => m.Q).find(Boolean), table = () => { const q = Q(); return q ? q.mem.rep ||= {} : own; };
  const zone = (x, z) => P.inNewCairo?.(x, z) ? 'newcairo' : P.zoneAt(x, z), points = z => table()[z] || 0, rank = n => { let k = 0; while (k < 4 && n >= RANKS[k + 1][0]) k++; return k; }, level = z => rank(points(z));

  // ---- the card under the map
  const css = document.createElement('style'); css.textContent = `#rep{position:fixed;left:18px;top:224px;width:178px;z-index:1;pointer-events:none;background:#0c1e2ae8;border:1px solid #ffffff1c;border-radius:12px;padding:9px 12px 10px;color:#fff;font-size:12px;opacity:0;transform:translateX(-10px);transition:opacity .3s,transform .3s}
#rep.on{opacity:1;transform:none}#rep div{display:flex;justify-content:space-between;gap:8px;align-items:baseline}#rep b{font-size:14px;font-weight:700}#rep .r{color:var(--mint,#7fffe6);font-weight:650;margin-top:2px}#rep i{display:block;height:5px;border-radius:3px;background:#ffffff1f;margin:7px 0 0;overflow:hidden}#rep i u{display:block;height:100%;width:0;border-radius:3px;background:linear-gradient(90deg,#1090ff,#7fffe6);transition:width .7s}
#rep p{margin:7px 0 0;line-height:1.35}#rep p:empty{display:none}#rep.bad p,#rep.bad em{color:#ff9d8a}#rep em{font-style:normal;font-weight:700;color:var(--mint,#7fffe6)}
#rephi{position:fixed;left:0;top:0;z-index:1;pointer-events:none;background:#0c1e2ad8;border-radius:10px;padding:5px 11px;color:#fff;text-align:center;font-size:12px;opacity:0;transition:opacity .25s;white-space:nowrap}#rephi b{display:block;font-size:15px;color:var(--mint,#7fffe6)}#rephi.on{opacity:1}
@media (max-width:700px){#rep{top:150px;left:10px;width:150px}}`; document.head.append(css);
  const card = document.createElement('div'); card.id = 'rep'; card.innerHTML = '<div><b></b><em></em></div><div class="r"><span></span><span></span></div><i><u></u></i><p></p>'; const hi = document.createElement('div'); hi.id = 'rephi'; hi.innerHTML = '<b></b><span></span>'; document.body.append(card, hi); if (TEST) card.style.display = hi.style.display = 'none';
  const [zn, dl] = card.querySelectorAll('b,em'), [ra, re] = card.querySelectorAll('.r span'), bar = card.querySelector('u'), why = card.querySelector('p'); let cardT = 0, sum = 0, sumT = 0, sumZ = '';
  function show(z, s, delta = 0, text = '') { const n = points(z), k = rank(n), a = RANKS[k][0], b = k < 4 ? RANKS[k + 1][0] : MAX; zn.textContent = ZONES[z][1]; dl.textContent = delta ? (delta > 0 ? '+' : '−') + Math.abs(delta) : ''; ra.textContent = RANKS[k][2]; re.textContent = RANKS[k][1]; bar.style.width = max(3, min(100, (n - a) / (b - a) * 100)) + '%'; why.textContent = text; card.classList.toggle('bad', delta < 0); cardT = max(cardT, s); }

  const api = globalThis.KH_REP = { zone, points, level, on: f => { fns.push(f); },
    add(z, n, en = '', ar = '') { if (!ZONES[z]) z = zone(st.x, st.z); n = Math.round(n); if (!n) return; const t = table(), was = level(z); t[z] = max(0, min(MAX, (t[z] || 0) + n)); Q()?.save?.(); const now = level(z);
      if (sumZ === z && sumT > 0 && sum * n > 0) sum += n; else sum = n; sumZ = z; sumT = 3; show(z, 4.5, sum, en);
      if (now > was) Q()?.say?.(rtl(RANKS[now][1]), `${ZONES[z][1]} now calls you ${RANKS[now][2]}`, 4.5); for (const f of fns) f({ zone: z, points: n, level: now, up: now > was, en, ar }); },
    // from "Gada3" upwards a vendor sometimes will not take his money
    treat(z = zone(st.x, st.z)) { return random() < [0, 0, .12, .25, .4][level(z)]; } };

  // ---- deeds that are noticed here (the others call add themselves)
  const here = () => zone(st.x, st.z), last = {}, seldom = (k, s) => { if (st.time - (last[k] ?? -1e9) < s) return false; last[k] = st.time; return true; };
  ctx.on?.('quest', e => { if (e.why === 'won') api.add(here(), 3, 'They saw what you can do'); });
  const downed = new WeakSet(); let mawSeen = 0;
  // a landing that frightens people standing right there
  ctx.on?.('boom', () => { let n = 0; for (const p of city.parts.people?.people || []) if (p.x !== undefined && hypot(p.x - st.x, p.z - st.z) < 4.5) n++; if (n >= 2 && !globalThis.KH_MAW2AF?.sim.fights.now && seldom('boom', 25)) api.add(here(), -2, 'You frightened people'); });
  function watch() {
    for (const b of crew?.bots || []) { if (b.hp > 0) downed.delete(b); else if (b.hp !== undefined && b.hp <= 0 && b.down > 0 && !downed.has(b)) { downed.add(b); if (hypot(b.p.x - st.x, b.p.z - st.z) < 14) api.add(here(), 1, 'You keep the street safe'); } }
    const m = globalThis.KH_MAW2AF; if (m?.events) { if (mawSeen > m.events.length) mawSeen = 0; for (; mawSeen < m.events.length; mawSeen++) { const e = m.events[mawSeen]; if (e[1] === 'fightEnd' && e[2]?.helped) api.add('downtown', 6, 'You made peace at the maw2af'); } }
  }

  // ---- greetings
  const V = new THREE.Vector3(); let who = null, hiT = 0, wait = 6, tick = 0, zNow = '', zT = 0;
  function greet() { const k = level(here()); if (!k || Q()?.now || st.riding || st.mode !== 'ground' || hypot(st.vx, st.vz) > 5) { wait = 3; return; }
    const best = city.parts.people?.greet?.(st.x, st.z, p => { V.set(p.x, (p.y || 0) + 1.6, p.z).project(cam); return V.z < 1 && Math.abs(V.x) < .75 && Math.abs(V.y) < .7; });
    if (!best) { wait = 2; return; } who = best; hiT = 3; const [ar, en] = pick(HELLO[k]); hi.children[0].textContent = ar; hi.children[1].textContent = en; wait = [0, 38, 28, 20, 14][k] * (.7 + random() * .6); }

  return {
    step(dt) { if ((tick += dt) > .25) { tick = 0; watch(); const z = here(); if (z !== zNow) { zT += .25; if (zT > 2) { zNow = z; zT = 0; if (cardT <= 0) show(z, 3.5); } } else zT = 0; } if ((wait -= dt) <= 0) { wait = 2; greet(); } sumT -= dt; },
    draw(dt) { cardT -= dt; hiT -= dt; card.classList.toggle('on', cardT > 0); const on = hiT > 0 && who; if (on) { V.set(who.x, (who.y || 0) + 2.05, who.z).project(cam); hi.style.transform = `translate(${((V.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - V.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; } hi.classList.toggle('on', !!on && V.z < 1); },
    reset() { hiT = cardT = 0; who = null; }
  };
}
