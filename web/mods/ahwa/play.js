// What he can do at the ahwa: stand on a glowing place, sit, order and drink or smoke, play domino or tawla against a regular;
// and the two tables where the regulars play each other while he is not there.
import * as THREE from 'three';
import { makeSpot } from '../quests/spot.js';
import { makeDominoGame, VALUES, TARGET } from './domino.js';
import { makeTawlaGame, pointOf, CALLS } from './tawla.js';
const { sin, cos, PI, min, max, abs, atan2, hypot, floor, random } = Math, rg = (a, b) => a + (b - a) * random(), wrap = a => atan2(sin(a), cos(a));
export const MENU = [
  { id: 'tea', ar: 'شاي', en: 'Tea', price: 10, order: ['واحد شاي يا معلّم', 'One tea, boss'], sips: 4 },
  { id: 'coffee', ar: 'قهوة', en: 'Coffee', price: 20, order: ['قهوة مظبوط', 'Coffee, medium sweet'], sips: 3 },
  { id: 'sahlab', ar: 'سحلب', en: 'Sahlab', price: 25, order: ['سحلب سخن', 'A hot sahlab'], sips: 4 },
  { id: 'shisha', ar: 'شيشة', en: 'Shisha', price: 35, order: ['شيشة تفاح', 'An apple shisha'] },
];
const START_MONEY = 100;

export function makePlay(env) {
  const { ctx, A, F, S, K, life, KB, say, CLIPS, SMOKE, smokeAt, Q } = env, { st, hero, actor, city, custom, cam, view } = ctx;
  const table = id => A.tables.find(t => t.id === id), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();
  const money = () => { const m = Q?.mem.money; return Number.isFinite(m) ? m : START_MONEY; };
  const pay = n => { if (money() < n) return false; if (Q) { Q.mem.money = money() - n; Q.save(); } return true; };
  const caption = (ar, en, s = 2.4) => Q?.say('\u200f' + ar + '\u200f', en, s);

  // ---------- the hero's chairs: any empty one (a small prompt, G), and a glowing ring at each board where a regular will make room
  const seats = [];
  for (const t of A.tables) for (const s of t.seats) if (s.use === 'free') seats.push({ kind: 'order', seat: s, table: t });
  // on match night an empty chair in the rows is a place to watch from
  const watchSeats = A.extra.map(c => ({ kind: 'order', match: true, seat: c, table: { x: c.x + sin(c.yaw) * .55, z: c.z + cos(c.yaw) * .55, top: c.y + .7 } }));
  // the board tables: he takes the regular's chair on the +z side, and the regular moves over to the spare one to watch
  for (const [id, game] of [['domino', 'domino'], ['tawla', 'tawla']]) {
    const t = table(id), mine = t.seats.find(s => s.use === id + '0'), spare = t.seats.find(s => s.use === 'spare'), dx = spare.x - t.x, dz = spare.z - t.z, l = hypot(dx, dz);
    seats.push({ kind: game, seat: mine, spare, table: t, x: spare.x + dx / l * .56, z: spare.z + dz / l * .56 });
  }
  seats.push(...watchSeats);
  for (const h of seats) {
    if (h.kind !== 'order') { h.spot = makeSpot(ctx.S, { x: h.x, y: KB, z: h.z, r: .3, color: 0x2debd0 }); const m = h.spot.mesh.material; m.uniforms.a = { value: 0 }; m.fragmentShader = m.fragmentShader.replace('uniform float t, k, f;', 'uniform float t, k, f, a;').replace('min(o, .95)', 'min(o, .95) * a'); }
    const t = h.table, s = h.seat, fx = sin(s.yaw), fz = cos(s.yaw), at = (f, side) => ({ x: s.x + fx * f + cos(s.yaw) * side, y: t.top, z: s.z + fz * f - sin(s.yaw) * side });
    h.place = at(.42, -.12);
    if (F && !h.match) { h.cups = {}; for (const m of MENU) if (m.id !== 'shisha') h.cups[m.id] = F.place(m.id, { ...h.place, yaw: 2, variant: 0 }).hide(true); }
  }
  F?.build();
  let chair = null; // the empty chair he is standing by
  const chairNear = () => { let best = null, bd = .95; for (const h of seats) { if (h.kind !== 'order' || (h.match && (!life.match || h.seat.who))) continue; const d = hypot(st.x - h.seat.x, st.z - h.seat.z); if (d < bd) { bd = d; best = h; } } return best; };

  // ---------- the boards
  const domino = F?.domino, tawla = F?.tawla;
  for (const [set, id] of [[domino, 'domino'], [tawla, 'tawla']]) if (set) { const t = table(id); set.group.position.set(t.x, t.top, t.z); life.root.add(set.group); }
  const markG = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2);
  const markM = (col, op) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const marks = id => { const g = new THREE.Group(), list = []; for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(markG, markM(0x2debd0, .7)); m.visible = false; m.renderOrder = 5; g.add(m); list.push(m); }
    const t = table(id); g.position.set(t.x, t.top, t.z); life.root.add(g); let n = 0; return { clear() { n = 0; for (const m of list) m.visible = false; }, add(x, y, z, w, d, col, op = .7) { const m = list[n++]; if (!m) return; m.visible = true; m.position.set(x, y, z); m.scale.set(w, 1, d); m.material.color.set(col); m.material.opacity = op; } }; };

  // each board table: the game, who sits at it, and whose turn is running
  const boards = {
    domino: { id: 'domino', G: makeDominoGame(), mk: marks('domino'), wait: rg(1, 3), sel: 0, end: 0, choosing: false, step: null, hero: false },
    tawla: { id: 'tawla', G: makeTawlaGame(), mk: marks('tawla'), wait: rg(2, 4), sel: 0, step: null, hero: false },
  };
  const showDomino = (time = .35) => { if (!domino) return; const b = boards.domino, G = b.G; domino.setGame({ chain: G.chain, hands: G.hands, boneyard: G.boneyard }, { time });
    // his own tiles lie face up before him, where he can read them
    if (b.hero) G.hands[0].forEach((i, k) => domino.moveTile(i, { x: (k - (G.hands[0].length - 1) / 2) * .031, z: .232, yaw: 0, mode: 'up' }, { time })); };
  const showTawla = () => tawla?.setPosition(boards.tawla.G.position());
  const player = (b, p) => life.regulars.find(r => r.role === b.id + p);
  showDomino(0); showTawla();
  // a regular's hand goes out, and at the right moment the thing happens
  const gesture = (b, p, clip, at, fn) => { const who = player(b, p); if (!who) { fn(); return; } who.play(clip, { phase: 0, fade: .2, restart: true }); b.step = { who, at, fn, done: false, clip }; };
  function runStep(b) { const s = b.step; if (!s) return false; const u = s.who.u(); if (!s.done && (u >= s.at || s.who.done)) { s.done = true; s.fn(); } if (s.done && (s.who.done || s.who.clip !== s.clip)) { s.who.play(b.hero ? 'rest' : 'think', { fade: .35 }); b.step = null; return false; } return true; }
  const mayTalk = b => b.hero || hypot(st.x - table(b.id).x, st.z - table(b.id).z) < 4.5;

  function dominoRoundEnd(b) {
    const G = b.G, r = G.result;
    if (b.hero) { const you = r.winner === 0; caption(r.winner === null ? 'قفلت.. تعادل' : r.why === 'blocked' ? (you ? 'قفلت! وانت الأخف' : 'قفلت! وهو الأخف') : you ? 'دومينو! كسبت الدور' : 'دومينو! المعلّم كسب الدور', `${r.winner === null ? 'Blocked, nobody scores' : (you ? 'You take ' : 'He takes ') + r.points}. You ${G.score[0]} : ${G.score[1]} him (to ${TARGET})`, 3.2);
      if (r.match) { const w = player(b, 1); if (w) say(w, ...(you ? ['لعيب والله.. تعالى تاني', 'You can really play.. come again'] : ['لسه بدري عليك يا بطل', 'You have a way to go yet, champ']), 3.5); if (you) globalThis.KH_REP?.add('downtown', 2, 'You beat a regular at domino', 'كسبت عشرة دومينو على القهوة'); } }
    else if (mayTalk(b) && r.winner !== null) { const w = player(b, r.winner); if (w) say(w, 'دومينو! احسبوا بقى', 'Domino! Count them up', 2.2); }
    b.wait = 4; b.redeal = true;
  }
  function dominoTurn(b, dt) {
    const G = b.G; if (runStep(b)) return; if ((b.wait -= dt) > 0) return;
    if (b.redeal) { b.redeal = false; if (G.result?.match) G.score = [0, 0]; G.deal(); b.sel = 0; showDomino(.5); b.wait = 1.4; return; }
    if (b.hero && G.turn === 0) return;
    const p = G.turn, a = G.ai(p);
    if (a.type === 'play') gesture(b, p, random() < .6 ? 'slam' : 'reach', .52, () => { G.play(p, a.i, a.end); showDomino(.28); if (G.over) dominoRoundEnd(b); else b.wait = b.hero ? rg(.6, 1.1) : rg(2.5, 5); });
    else if (a.type === 'draw') { gesture(b, p, 'reach', .5, () => { G.draw(p); showDomino(.35); b.wait = .3; }); if (b.hero) caption('بيسحب من السوق', 'He draws from the boneyard', 1.2); }
    else { G.pass(p); const w = player(b, p); if (w && mayTalk(b)) say(w, 'باص!', 'Pass!', 1.6); if (G.over) dominoRoundEnd(b); else b.wait = 1; }
  }
  const diceCall = (w, [a, b]) => { const c = CALLS['' + max(a, b) + min(a, b)]; if (w && c) say(w, c[0], c[1], 1.8); };
  function tawlaTurn(b, dt) {
    const G = b.G; if (runStep(b)) return; if ((b.wait -= dt) > 0) return;
    if (b.redeal) { b.redeal = false; const loser = 1 - G.result.winner; b.G = makeTawlaGame(); b.G.turn = loser; showTawla(); b.wait = 2; return; }
    if (b.hero && G.turn === 0) { if (G.turnDone()) { G.pass(); b.wait = .5; } return; }
    const p = G.turn;
    if (!G.rolled) gesture(b, p, 'dice', .55, () => { const d = G.roll(); tawla?.roll(d[0], d[1]); if (mayTalk(b)) diceCall(player(b, p), d); b.plan = G.ai(); b.wait = 1.1; });
    else if (b.plan?.length && G.moves().length) { const [k, d] = b.plan.shift(); gesture(b, p, 'reach', .45, () => { moveMan(b, k, d); b.wait = .25; }); }
    else if (!G.over) { if (!G.done.length && b.hero) caption('مفيش نقلة', 'He has no move', 1.4); G.pass(); b.wait = b.hero ? .5 : rg(1.5, 4); }
  }
  function moveMan(b, k, d) {
    const G = b.G, p = G.turn; if (!G.move(k, d)) return false;
    tawla?.movePiece(pointOf(p, k), k + d >= 24 ? 'off' : pointOf(p, k + d), { player: p, time: .42 });
    if (G.over) { const r = G.result;
      if (b.hero) { const you = r.winner === 0; caption(you ? (r.points === 2 ? 'مارس! مبروك' : 'كسبت العشرة!') : (r.points === 2 ? 'مارس عليك!' : 'المعلّم كسب'), you ? 'You win the game' : 'He wins this one', 3.5); const w = player(b, 1); if (w) say(w, ...(you ? ['الزهر كان معاك', 'The dice loved you'] : ['هات واحد كمان؟', 'One more?']), 3); if (you) globalThis.KH_REP?.add('downtown', 2, 'You won at tawla on the square', 'كسبت عشرة طاولة على القهوة'); }
      else if (mayTalk(b)) { const w = player(b, r.winner); if (w) say(w, 'خلصت! هات اللي بعده', 'Done! Next one', 2.2); }
      b.wait = 5; b.redeal = true; }
    return true;
  }

  // ---------- marks on the board for what he can do now
  const pointX = i => { const k = i % 12, x = k < 6 ? .2288 - k * .0385 : -.0363 - (k - 6) * .0385; return i < 12 ? x : -x; };
  const manAt = (pt, n) => { if (pt === 'off') return [.292, .002, .06]; const side = pt < 12 ? 1 : -1, R = .0171, lay = floor(n / 5), k = n % 5; return [pointX(pt), .0232 + lay * .0091, side * (.2345 - R - k * R * 2.02 - lay * R)]; };
  function drawMarks(b, time) {
    b.mk.clear(); if (!b.hero || b.G.over || b.G.turn !== 0 || b.step) return;
    // as his turn comes, the first tile that can go is already picked out
    if (b.id === 'domino') { const key = b.G.chain.length + ':' + b.G.hands[0].length; if (b.auto !== key) { b.auto = key; b.sel = max(0, b.G.hands[0].findIndex(i => b.G.fits(i).length)); b.choosing = false; } } const pulse = .55 + .25 * sin(time * 5);
    if (b.id === 'domino' && domino) {
      const G = b.G, hand = G.hands[0]; if (!hand.length) return; b.sel = (b.sel + hand.length) % hand.length;
      hand.forEach((i, k) => { const q = domino.tiles[i].p; if (G.fits(i).length) b.mk.add(q.x, .0015, .27, .02, .006, 0xffc24a, .9); if (k === b.sel) b.mk.add(q.x, .001, q.z, .033, .061, G.fits(i).length ? 0x2debd0 : 0xff5a4a, pulse); });
      const i = hand[b.sel], f = G.fits(i);
      if (G.chain.length) for (const e of f) { const q = domino.tiles[e ? G.chain.at(-1) : G.chain[0]].p, chosen = b.choosing ? b.end === e : f.length === 1; b.mk.add(q.x, .0008, q.z, .066, .066, chosen ? 0x2debd0 : 0xffc24a, chosen ? pulse : .35); }
    } else if (b.id === 'tawla') {
      const G = b.G, moves = G.moves(); if (!moves.length) return; b.sel = (b.sel + moves.length) % moves.length;
      moves.forEach((m, n) => { const from = pointOf(0, m.k), [x, y, z] = manAt(from, G.s[0].at[m.k] - 1); if (n !== b.sel) b.mk.add(x, y + .0005, z, .012, .012, 0xffc24a, .8); });
      const m = moves[b.sel], [x, y, z] = manAt(pointOf(0, m.k), G.s[0].at[m.k] - 1); b.mk.add(x, y + .001, z, .022, .022, 0x2debd0, pulse);
      const to = m.to >= 24 ? 'off' : pointOf(0, m.to), [u, v, w] = manAt(to, m.to >= 24 ? 0 : G.s[0].at[m.to]); b.mk.add(u, v - .008, w, .034, .034, 0x2debd0, pulse);
      if (to !== 'off') b.mk.add(u, .0142, (to < 12 ? 1 : -1) * .13, .03, .19, 0x2debd0, .2);
    }
  }

  // ---------- on screen: one small panel, keys and touch alike
  const ui = (() => {
    const root = document.createElement('div'); root.id = 'ahwaui';
    root.innerHTML = `<style>#ahwaui{position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:30;display:none;flex-direction:column;align-items:center;gap:6px;font:600 14px system-ui;color:#fff;max-width:96vw}#ahwaui.on{display:flex}
      #ahwaui .t{background:rgba(28,16,8,.82);border:1px solid rgba(255,200,120,.35);border-radius:10px;padding:6px 12px;text-align:center;white-space:pre-line;line-height:1.45}#ahwaui .r{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
      #ahwaui button{font:700 15px system-ui;color:#fff;background:rgba(122,44,24,.92);border:1px solid rgba(255,206,130,.6);border-radius:10px;padding:9px 14px;min-width:48px;touch-action:manipulation}#ahwaui button:disabled{opacity:.4}#ahwaui button small{display:block;font:600 11px system-ui;opacity:.75}</style><div class=t></div><div class=r></div>`;
    document.body.append(root); const t = root.querySelector('.t'), r = root.querySelector('.r'); let last = '';
    // the game's row of key hints stands where this panel goes: away with it while he sits
    const nav = document.getElementById('bar'), bar = shown => { if (nav) nav.style.visibility = shown ? '' : 'hidden'; };
    return { show(text, buttons) { bar(!text && buttons.length === 1); const key = text + JSON.stringify(buttons.map(b => [b.label, b.sub, b.off])); if (key === last) return; last = key; root.classList.add('on'); t.textContent = text; t.style.display = text ? '' : 'none';
      r.replaceChildren(...buttons.map(b => { const e = document.createElement('button'); e.textContent = b.label; if (b.sub) e.append(Object.assign(document.createElement('small'), { textContent: b.sub })); e.disabled = !!b.off; e.dataset.code = b.code; e.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); key_(b.code, true); }; return e; })); },
      hide() { bar(true); if (last) { last = ''; root.classList.remove('on'); } } };
  })();

  // ---------- sitting
  let sit = null, camK = 0, clock = 0, pose = null; const camPos = new THREE.Vector3(), camAt = new THREE.Vector3(), look = new THREE.Vector3();
  custom.ahwasit = { free: true, ghost: true, step() { st.vx = st.vz = st.vy = 0; st.an = st.roll = 0; return pose || CLIPS.rest.f(0, 1); } };
  const glassH = life.glass();
  function sitDown(h) {
    Q?.peace?.(true); chair = null;
    sit = { h, t: 0, x: st.x, z: st.z, yaw0: st.yaw, up: false, drink: null, sips: 0, act: null, at: 0, waiting: null, shisha: h.shisha || null, wasU: 0 };
    st.vx = st.vz = 0; h.spot?.disarm(); ctx.go('ahwasit', .5);
    if (h.kind === 'order') { view.yaw = h.seat.yaw + PI + .75; view.pitch = .2; say(life.waiter, 'أهلاً يا باشا، تشرب إيه؟', 'Welcome, boss. What will you have?', 2.6); }
    else {
      const b = boards[h.kind], who = player(b, 0), opp = player(b, 1), sp = h.spare; b.hero = true; b.step = null; b.auto = null; b.redeal = false; b.wait = 1.6; b.sel = 0; b.choosing = false;
      if (who) { who.seat = sp; who.x = sp.x; who.z = sp.z; who.yaw = sp.yaw; who.role = 'watcher'; who.play('rest', { fade: .4 }); sit.moved = who; }
      if (h.kind === 'domino') { b.G = makeDominoGame(); showDomino(.6); } else { b.G = makeTawlaGame(); showTawla(); }
      opp?.play('rest', { fade: .4 });
      if (opp) say(opp, ...(h.kind === 'domino' ? ['اقعد.. هات اللي عندك', 'Sit.. show me what you have'] : ['واحد وتلاتين؟ يلا ارمي', 'Thirty-one? Go on, roll']), 2.8);
    }
  }
  function leave(broken) {
    if (!sit || sit.up) return;
    const h = sit.h; Q?.peace?.(false); h.spot?.disarm();
    if (h.kind !== 'order') { const b = boards[h.kind], who = sit.moved; b.hero = false; b.step = null; b.plan = null; b.wait = 3; b.mk.clear(); if (who) { const s = h.seat; who.seat = s; who.x = s.x; who.z = s.z; who.yaw = s.yaw; who.role = h.kind + '0'; who.play('think', { fade: .4 }); }
      if (h.kind === 'domino') { b.G = makeDominoGame(); showDomino(.6); } else { b.G = makeTawlaGame(); showTawla(); } }
    if (sit.drink) h.cups?.[sit.drink.id]?.hide(true); sit.shisha?.setHose('hung'); glassH.visible = false;
    sit.up = true; sit.t = 0; ui.hide();
    if (broken) { sit = null; camK = 0; }
    else ctx.go('ahwasit', .3);
  }
  function order(i) {
    const m = MENU[i]; if (!sit || sit.up || sit.waiting || sit.h.kind !== 'order') return;
    if (m.id === 'shisha' ? sit.hasShisha : sit.drink) { caption('خلّص اللي قدامك الأول', 'Finish what you have first', 1.8); return; }
    if (m.id === 'shisha' && !S) return;
    if (!pay(m.price)) { caption('الفلوس مش مكفية', `Not enough money (${money()} EGP)`, 2.2); return; }
    const s = sit; s.waiting = m.id; caption(m.order[0], `${m.order[1]} · -${m.price} EGP, ${money()} left`, 2.2);
    life.serve(s.h.table, () => { if (sit !== s || s.up) return; s.waiting = null;
      if (m.id === 'shisha') { const h = s.h, seat = h.seat, q = life.standFor(seat, h.table);
        h.shisha ||= S.add({ x: q.x, y: seat.y, z: q.z, yaw: q.yaw, variant: 1, hose: 'hung' }); h.shisha.setObstacles?.(life.thighs(seat.x, seat.y, seat.z, seat.yaw)); s.shisha = h.shisha; s.hasShisha = true; }
      else { s.drink = m; s.sips = m.sips; s.h.cups?.[m.id]?.hide(false); }
      say(life.waiter, ...(m.id === 'shisha' ? ['الفحم مولّع يا ريس', 'The coals are lit, chief'] : ['بالهنا والشفا', 'Enjoy it']), 2); }, ['حاضر، جاي حالاً', 'Right away']);
  }
  function act(kind) {
    if (!sit || sit.up || sit.act) return;
    if (kind === 'sip' && !sit.drink) return; if (kind === 'smoke' && !sit.hasShisha) return;
    sit.act = kind; sit.at = 0; sit.wasU = 0;
  }

  // ---------- keys
  function key_(code, down) {
    if (!sit && code === 'KeyG' && chair && free()) { if (down) sitDown(chair); return true; }
    if (!sit || sit.up) return false;
    if (code === 'KeyX') { if (down) leave(); return true; }
    const h = sit.h, arrows = /^(Arrow(Left|Right|Up|Down)|Key[WASDG]|Digit[1-5]|Space)$/.test(code);
    if (!down) return arrows;
    if (h.kind === 'order') {
      if (code === 'Digit5') { act('smoke'); return true; }
      if (code.startsWith('Digit')) { order(+code.slice(5) - 1); return true; }
      if (code === 'KeyG') { if (sit.drink) act('sip'); else if (sit.hasShisha) act('smoke'); else order(0); return true; }
      return arrows;
    }
    const b = boards[h.kind], G = b.G, left = code === 'ArrowLeft' || code === 'KeyA', right = code === 'ArrowRight' || code === 'KeyD';
    if (G.over || G.turn !== 0 || b.step) return arrows;
    if (b.id === 'domino') {
      const hand = G.hands[0], i = hand[(b.sel + hand.length) % hand.length];
      if (left || right) { if (b.choosing) b.end = left ? 0 : 1; else b.sel = (b.sel + (left ? -1 : 1) + hand.length) % hand.length; }
      else if (code === 'ArrowDown' || code === 'KeyS') b.choosing = false;
      else if (code === 'KeyG' || code === 'Space') {
        if (!G.playable(0).length) { if (G.boneyard.length) { G.draw(0); showDomino(.35); b.sel = G.hands[0].length - 1; } else { G.pass(0); caption('باص', 'You pass', 1.2); if (G.over) dominoRoundEnd(b); else b.wait = .8; } return true; }
        const f = G.fits(i); if (!f.length) { caption('دي ما تركبش', G.opener !== null ? 'The highest tile opens: pick the marked one' : 'That tile does not fit', 1.8); return true; }
        if (f.length === 2 && G.ends[0] !== G.ends[1] && !b.choosing) { b.choosing = true; b.end = 0; return true; }
        const end = b.choosing ? b.end : f[0]; b.choosing = false; G.play(0, i, end); showDomino(.28); if (G.over) dominoRoundEnd(b); else b.wait = 1;
      }
    } else {
      const moves = G.moves();
      if (left || right) b.sel += left ? -1 : 1;
      else if (code === 'KeyG' || code === 'Space') {
        if (!G.rolled) { const d = G.roll(); tawla?.roll(d[0], d[1]); const c = CALLS['' + max(...d) + min(...d)]; caption(c[0], c[1] + (G.moves().length ? '' : ' · no move'), 1.8); b.sel = 0; if (!G.moves().length) b.wait = 1.6; else b.wait = .5; }
        else if (moves.length) { const m = moves[(b.sel + moves.length) % moves.length]; moveMan(b, m.k, m.d); b.sel = 0; if (!G.over) b.wait = G.moves().length ? .35 : .8; }
      }
    }
    return true;
  }
  // tapping a tile or a marked point on the board
  addEventListener('pointerdown', e => {
    if (!sit || sit.up || sit.h.kind === 'order' || e.target !== ctx.R.domElement) return; const b = boards[sit.h.kind], G = b.G, t = table(b.id); if (G.turn !== 0 || b.step || G.over) return;
    const r = ctx.R.domElement.getBoundingClientRect(), screen = (x, y, z) => { tmp.set(t.x + x, t.top + y, t.z + z).project(cam); return [(tmp.x + 1) / 2 * r.width + r.left, (1 - tmp.y) / 2 * r.height + r.top]; };
    const near = list => { let best = null, bd = 34; for (const [n, p] of list) { const [x, y] = screen(...p), d = hypot(x - e.clientX, y - e.clientY); if (d < bd) { bd = d; best = n; } } return best; };
    if (b.id === 'domino' && domino) {
      const hand = G.hands[0], n = near(hand.map((i, k) => [k, [domino.tiles[i].p.x, .006, domino.tiles[i].p.z]]));
      if (n !== null) { if (n === b.sel && !b.choosing) key_('KeyG', true); else { b.sel = n; b.choosing = false; } return; }
      if (G.chain.length) { const e2 = near([0, 1].map(k => [k, [domino.tiles[k ? G.chain.at(-1) : G.chain[0]].p.x, 0, domino.tiles[k ? G.chain.at(-1) : G.chain[0]].p.z]])); const i = hand[b.sel]; if (e2 !== null && G.fits(i).includes(e2)) { b.choosing = true; b.end = e2; key_('KeyG', true); } }
    } else if (b.id === 'tawla') {
      if (!G.rolled) return; const moves = G.moves();
      const n = near(moves.map((m, k) => [k, manAt(m.to >= 24 ? 'off' : pointOf(0, m.to), m.to >= 24 ? 0 : G.s[0].at[m.to])]));
      const src = near(moves.map((m, k) => [k, manAt(pointOf(0, m.k), G.s[0].at[m.k] - 1)]));
      if (n !== null && (src === null || moves[b.sel]?.to === moves[n].to)) { const k = moves[b.sel]?.to === moves[n].to ? b.sel : n; b.sel = k; key_('KeyG', true); } else if (src !== null) b.sel = src;
    }
  });
  function panel() {
    if (!sit && chair) { ui.show('', [{ code: 'KeyG', label: 'اقعد', sub: 'G · sit' }]); document.getElementById('ahwaui').style.bottom = '150px'; return; }
    document.getElementById('ahwaui').style.bottom = '';
    if (!sit || sit.up) { ui.hide(); return; }
    const h = sit.h, X = { code: 'KeyX', label: 'X', sub: 'leave' };
    if (h.kind === 'order') {
      const list = MENU.map((m, i) => ({ code: 'Digit' + (i + 1), label: m.ar + ' ' + m.price, sub: (i + 1) + ' · ' + m.en, off: !!sit.waiting || (m.id === 'shisha' ? sit.hasShisha || !S : !!sit.drink) }));
      const extra = []; if (sit.drink) extra.push({ code: 'KeyG', label: 'اشرب', sub: 'G · sip (' + sit.sips + ')' }); if (sit.hasShisha) extra.push({ code: sit.drink ? 'Digit5' : 'KeyG', label: 'خد نفس', sub: (sit.drink ? '5' : 'G') + ' · draw' });
      ui.show(sit.waiting ? 'The waiter is bringing it…' : `Cash ${money()} EGP`, [...extra, ...list, X]); return;
    }
    const b = boards[h.kind], G = b.G, mine = G.turn === 0 && !b.step && !G.over, arrows = [{ code: 'ArrowLeft', label: '◀', off: !mine }, { code: 'ArrowRight', label: '▶', off: !mine }];
    if (b.id === 'domino') {
      const can = G.playable(0).length, label = can ? 'العب' : G.boneyard.length ? 'اسحب' : 'باص', sub = 'G · ' + (can ? (b.choosing ? 'put it there' : 'play') : G.boneyard.length ? 'draw' : 'pass');
      ui.show(`You ${G.score[0]} : ${G.score[1]} him · to ${TARGET} · boneyard ${G.boneyard.length}\n${G.over ? '' : mine ? (b.choosing ? '◀ ▶ choose the end, G' : '◀ ▶ choose a tile (or tap it)') : 'His turn…'}`, [...arrows, { code: 'KeyG', label, sub, off: !mine }, X]);
    } else {
      const roll = !G.rolled;
      ui.show(`Tawla 31 · home: your near right · off: you ${G.s[0].off}/15, him ${G.s[1].off}/15${G.rolled ? ` · dice ${G.rolled.join(' ')}` : ''}\n${G.over ? '' : mine ? (roll ? 'G to roll' : '◀ ▶ choose a move, G (or tap)') : 'His turn…'}`, [...arrows, { code: 'KeyG', label: roll ? 'ارمي' : 'انقل', sub: 'G · ' + (roll ? 'roll' : 'move'), off: !mine }, X]);
    }
  }

  // ---------- frame
  const free = () => !sit && st.mode === 'ground' && !st.riding && !Q?.now && !(st.combat > 0);
  function step(dt) {
    clock += dt;
    if (sit) {
      if (st.mode !== 'ahwasit') { leave(true); return; }
      sit.t += dt; const h = sit.h, s = h.seat, k = sit.up ? 1 - min(1, sit.t / .45) : min(1, sit.t / .5), e = k * k * (3 - 2 * k);
      st.x = sit.x + (s.x - sit.x) * e; st.z = sit.z + (s.z - sit.z) * e; st.yaw = sit.yaw0 + wrap(s.yaw - sit.yaw0) * (sit.up ? 1 : e); st.base = city.floor(st.x, st.z, s.y + .1); st.y = (s.y - st.base) * e; st.vy = 0;
      if (h.match && !life.match && !sit.up) { leave(); return; }
      if (sit.up) { pose = null; if (sit.t > .45) { st.y = 0; sit = null; ctx.go('ground', .25); } return; }
      // the pose
      let name = h.match ? 'watch' : h.kind === 'order' ? 'rest' : 'think', u = (clock / CLIPS[name].dur) % 1;
      if (sit.act) { sit.at += dt; const c = CLIPS[sit.act]; u = sit.at / (sit.act === 'sip' ? 4.2 : c.dur); name = sit.act;
        const len = sit.act === 'sip' ? 4.2 : sit.act === 'clapS' ? 3 : c.dur; if (sit.act === 'clapS') u = (sit.at / c.dur) % 1;
        if (sit.act === 'sip') u = .2 + u * .62;
        if (sit.at >= len) { if (sit.act === 'sip' && --sit.sips <= 0) { h.cups?.[sit.drink.id]?.hide(true); sit.drink = null; caption('تسلم إيدك', 'That was good', 1.8); } sit.act = null; name = 'rest'; u = 0; } }
      else if (h.kind !== 'order' && boards[h.kind].G.turn !== 0) name = 'watch2', u = (clock / CLIPS.watch2.dur) % 1;
      pose = CLIPS[name].f(min(.999, u), 1);
    } else if (free()) { chair = chairNear(); for (const h of seats) if (h.spot?.step(dt, st)) { sitDown(h); break; } }
    else { chair = null; for (const h of seats) h.spot?.step(dt, st, false); }
  }
  // the regulars' games go on whether or not anyone watches, but only while the ahwa is alive around him
  function boardsStep(dt, matchOn) { for (const b of Object.values(boards)) { if (matchOn && !b.hero) continue; (b.id === 'domino' ? dominoTurn : tawlaTurn)(b, dt); } }

  const handPos = (side, out) => { hero.bone['wrist.' + side].getWorldPosition(out); hero.bone['finger3-1.' + side].getWorldPosition(tmp3); return out.lerp(tmp3, .8); };
  let fov0 = null; const lens = () => { if (fov0 === null) return; cam.near = .08; cam.fov = fov0; cam.updateProjectionMatrix(); fov0 = null; };
  function draw(dt, time) {
    // only the nearest two rings, fading in as he comes within six metres
    const rings = seats.filter(h => h.spot).map(h => [hypot(st.x - h.x, st.z - h.z), h]).sort((a, b) => a[0] - b[0]);
    rings.forEach(([d, h], i) => { const a = sit || i > 1 ? 0 : max(0, min(1, (6.2 - d) / 2)); h.spot.mesh.material.uniforms.a.value = a; h.spot.draw(dt, st, a > .01, 0); });
    for (const b of Object.values(boards)) drawMarks(b, time);
    panel();
    // what is in his hand
    glassH.visible = false;
    if (sit && !sit.up) {
      const s = sit;
      if (s.drink) { const cup = s.h.cups?.[s.drink.id], u = s.act === 'sip' ? .2 + s.at / 4.2 * .62 : 0, held = u > .28 && u < .76;
        cup?.hide(held); if (held) { handPos('R', tmp); actor.updateMatrixWorld(); glassH.visible = true; glassH.position.set(tmp.x, tmp.y - .05, tmp.z); const tilt = max(0, min(1, (u - .4) / .08, (.64 - u) / .08)); glassH.rotation.set(-.8 * tilt * cos(st.yaw), 0, .8 * tilt * sin(st.yaw)); } }
      if (s.shisha && s.hasShisha) {
        handPos('R', tmp); hero.bone.head.getWorldPosition(tmp2); tmp2.y += .045; tmp2.x += sin(st.yaw) * .1; tmp2.z += cos(st.yaw) * .1;
        tmp3.subVectors(tmp2, tmp).normalize(); s.shisha.setHose('held', { x: tmp.x, y: tmp.y, z: tmp.z, dx: tmp3.x, dy: tmp3.y, dz: tmp3.z });
        if (s.act === 'smoke') { const u = min(1, s.at / SMOKE.dur); s.shisha.draw(smokeAt(u).pull); if (s.wasU < SMOKE.out[0] && u >= SMOKE.out[0]) s.shisha.exhale({ x: tmp2.x + sin(st.yaw) * .05, y: tmp2.y, z: tmp2.z + cos(st.yaw) * .05, dx: sin(st.yaw), dy: -.1, dz: cos(st.yaw) }, 1); s.wasU = u; } else s.shisha.draw(0);
      }
    }
    // the camera
    const want = sit && !sit.up ? 1 : 0; camK += (want - camK) * min(1, dt * (want ? 4 : 6));
    if (sit && !sit.up) {
      const h = sit.h, t = h.table;
      if (h.kind === 'order') { const r = 1.5; camPos.set(st.x + sin(view.yaw) * r, KB + 1.7 + view.pitch * 1.4, st.z + cos(view.yaw) * r); camAt.set((st.x + t.x) / 2, KB + .92, (st.z + t.z) / 2); }
      else { camPos.set(t.x, t.top + .74, t.z + .5); camAt.set(t.x, t.top, t.z + .1); }
    }
    // whoever would stand between the lens and him is left out of the picture while he sits
    const look1 = want && sit.h.kind === 'order';
    for (const p of life.people) { let hide = false; if (look1) { const ax = camPos.x, az = camPos.z, bx = st.x - ax, bz = st.z - az, t = max(0, min(.8, ((p.x - ax) * bx + (p.z - az) * bz) / (bx * bx + bz * bz || 1))); hide = hypot(p.x - ax - bx * t, p.z - az - bz * t) < .5; } p.camHide = hide; }
    if (camK > .004) {
      cam.getWorldDirection(look).multiplyScalar(1.5).add(cam.position); cam.position.lerp(camPos, camK); look.lerp(camAt, camK); cam.lookAt(look);
      const board = sit && !sit.up && sit.h.kind !== 'order'; if (board) { if (fov0 === null) fov0 = cam.fov; cam.near = .03; cam.fov = fov0 + (42 - fov0) * camK; cam.updateProjectionMatrix(); } actor.visible = !(board && camK > .6); cam.updateMatrixWorld();
    }
    if ((!sit || sit.h.kind === 'order' || sit.up) && fov0 !== null) lens();
  }
  return { seats, boards, step, boardsStep, draw, key: key_, sitDown, leave, order, clapSeated: () => { if (sit && !sit.up && !sit.act) { sit.act = 'clapS'; sit.at = 0; } }, get sit() { return sit; }, money, get seat() { return sit && !sit.up ? sit.h.seat : null; },
    reset() { if (sit) leave(true); for (const h of seats) h.spot?.reset(); ui.hide(); camK = 0; lens(); } };
}
