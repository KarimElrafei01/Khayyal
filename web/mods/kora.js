// Street football, five against five, in a vacant lot of the red-brick quarter. Load with ?mods=...,quests,football.
// Join on the glowing ring by the pitch. G: short press pass, hold to shoot (WASD aims). Space: header or bicycle kick.
// K: slide. Shift: sprint. X: leave. First to 3 goals or 3 minutes. Code: football/{layout,sim,hero,actors,yard}.js
import * as THREE from 'three';
import { makeSim, HERO, DURATION, TO_WIN, cl, wrap } from './kora/sim.js';
import { Y, YARD, PASS, PITCH as P, GOAL as G, LOT_IDS, SPOT } from './kora/layout.js';
import { addClips } from './kora/actors.js';

const { sin, cos, PI, min, max, abs, hypot, atan2, random, floor, tan, atan } = Math;
const BET = 15, TUKS = [{ id: 'tuktuk', x: 75.6, z: 79.7, yaw: Math.PI / 2 + .06 }, { id: 'tuktuk', x: 84.3, z: 66.2, yaw: .07 }];
const NAMES = [['حمادة', 'Hamada'], ['كريم', 'Karim'], ['ميدو', 'Mido'], ['سيد', 'Sayed'], ['خيّال', 'You'], ['عبده', 'Abdo'], ['رامي', 'Ramy'], ['كوكو', 'Koko'], ['بلية', 'Bolya'], ['حسن', 'Hassan']];
const PARTY = ['clap', 'fbShirt', 'fbKnee', 'fbPoint', 'fbDance', 'clap', 'fbDance', 'fbShirt', 'fbKnee', 'fbPoint'];   // each has his own way
const REPLAY_RATE = .42;

// ---- before the city is built (the game imports the mods first): the lot is cleared, the tuk-tuk parked, the clips added
const T = globalThis.KH_TOWN;
let ready = false;
if (T) try {
  const plan = await import(`../${T}/plan.js`);
  for (let i = plan.LOTS.length; i--;) if (LOT_IDS.includes(plan.LOTS[i].id) && plan.LOTS[i].zone === 'brick') plan.LOTS.splice(i, 1);
  try { const net = await import(`../${T}/cars-net.js`); net.parked.push(...TUKS.map(t => ({ ...t }))); } catch (e) { console.warn('football: no tuk-tuk', e.message); }
  await addClips(T); ready = true;
} catch (e) { console.warn('football: left out,', e.message); }

// A whole match through the real game: the computer presses his keys, the game steps him, the match runs its physics.
function botMatch(F, ctx, { sim: run }, level = 0) {
  const { st } = ctx, send = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  const q = ctx.mods.find(m => m.Q).Q; (q.mem.football ||= { level: 0, wins: 0, losses: 0 }).level = level; st.x = F.spot.x; st.z = F.spot.z; F.join(false);
  let t = 0, hold = 0, down = false, still = 0, worst = 0, lx = st.x, lz = st.z, goals = 0, mineGoals = 0, last = [0, 0], S = F.sim, outside = 0;
  while (F.mode === 'match' && t < 420) {
    const b = S.ball, mine = b.owner === 4, keys = { w: false, a: false, s: false, d: false, shift: false };
    let tx, tz; const far = Math.hypot(106 - st.x, 67.4 - st.z);
    if (mine) { tx = 105; tz = 67.4 + Math.sin(t) * 2; } else { const b2 = S.players.filter(p => p.team === 0 && p.i !== 4 && p.role !== 'gk').every(p => Math.hypot(b.x - p.x, b.z - p.z) > Math.hypot(b.x - st.x, b.z - st.z) - 1.5); tx = b2 ? b.x + b.vx * .3 : Math.min(103, b.x + 4); tz = b2 ? b.z + b.vz * .3 : 67.4 + (b.z > 67.4 ? -2.6 : 2.6); }
    const ex = tx - st.x, ez = tz - st.z; keys.d = ex > .25; keys.a = ex < -.25; keys.s = ez > .25; keys.w = ez < -.25; keys.shift = Math.hypot(ex, ez) > 3;
    if (down) { hold -= .05; if (hold <= 0) { send('keyup', 'KeyG'); down = false; } }
    else if (mine && far < 8) { send('keydown', 'KeyG'); down = true; hold = .35 + Math.random() * .4; }
    else if (mine && Math.random() < .02) { send('keydown', 'KeyG'); down = true; hold = .08; }
    else if (!mine && b.y > .9 && Math.hypot(b.x - st.x, b.z - st.z) < 1.6) send('keydown', 'Space');
    else if (!mine && b.owner >= 5 && Math.hypot(b.x - st.x, b.z - st.z) < 1.5 && Math.random() < .1) send('keydown', 'KeyK');
    else if (!mine && Math.random() < .004) send('keydown', 'KeyG'), down = true, hold = .05;
    run(.05, keys); t += .05;
    if (S.phase === 'play') { if (Math.hypot(st.x - lx, st.z - lz) > .4) { lx = st.x; lz = st.z; still = 0; } else { still += .05; worst = Math.max(worst, still); } } else still = 0;
    if (F.mode === 'match' && (st.x < 85.9 || st.x > 106.1 || st.z < 61.2 || st.z > 73.6)) outside++;
  }
  run(.2, { w: false, a: false, s: false, d: false, shift: false });
  return JSON.stringify({ level, ended: F.mode !== 'match', gameSeconds: +t.toFixed(0), playSeconds: +S.time.toFixed(0), score: S.score, winner: S.winner, heroActions: F.hero.stats, shots: S.stats.shots, saves: S.stats.saves, passes: S.stats.passes, walls: S.stats.walls, fouls: S.stats.fouls, outs: S.stats.outs, stuckDrops: S.stuck, heroLongestStill: +worst.toFixed(1), heroLeftPitch: outside, mode: st.mode, money: q.mem.money });
}

export async function init(ctx) {
  const { S, cam, st, city, custom, view, TEST } = ctx;
  if (!ready || !city?.town || !city.parts.people?.assets) return {};
  const { makeYard } = await import('./kora/yard.js'), { makeActors, BIB } = await import('./kora/actors.js'), { makeHero } = await import('./kora/hero.js'), { makeSpot } = await import('./quests/spot.js');
  const t0 = performance.now();
  const Q = () => ctx.mods.find(m => m.Q)?.Q;
  const yard = await makeYard(S), tY = performance.now() - t0;
  let seed = 4117; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const A = await makeActors(S, city, T, rnd);
  const all = new THREE.Group(); all.name = 'football'; S.add(all); all.add(yard.group, A.group);

  // ---- the boys (index 4 is the fifth of the hero's side, away while he plays), and those who watch
  const bodies = [];
  for (let i = 0; i < 10; i++) { const team = i < 5 ? 0 : 1, kp = i % 5 === 0;
    bodies.push(team ? A.person([0, 1, 3, 0, 4][i % 5], { top: A.SHIRTS[(i * 3 + 1) % 10], bot: A.BOTS[i % 5], h: 1.6 + rnd() * .12, seed: i + 3 })
      : A.person(i % A.plain, { top: kp ? 0x18181c : A.SHIRTS[(i * 3) % 10], bot: A.BOTS[(i + 2) % 5], h: 1.58 + rnd() * .13, seed: i }));
  }
  await A.wear([10, 4, 7, 5, 9].map((number, k) => ({ p: bodies[5 + k], number, colour: k ? BIB : 0xff6a1a, tape: 0x1b2a33 })));
  const fans = [[107.82, 65.6, -PI / 2, 'sit', 1.3], [107.82, 66.5, -PI / 2 - .2, 'sit', 1.22], [107.82, 69.9, -PI / 2 + .15, 'sit', 1.38], [107.82, 70.8, -PI / 2, 'sit', 1.18], [84.4, 63.0, PI / 2 + .3, 'idle', 1.3], [99.4, 75.6, PI, 'vibe', 1.45], [100.4, 75.9, PI + .3, 'idle', 1.25]].map(([x, z, yaw, clip, h], i) => {
    const p = A.person((i * 2 + 1) % A.plain, { top: A.SHIRTS[(i + 4) % 10], bot: A.BOTS[(i * 3) % 5], h, seed: i + 5 }); Object.assign(p, { x, z, yaw, y: clip === 'sit' ? Y + .99 - .565 * p.sh : i === 4 ? Y : Y }); p.gaze = { x: P.cx, y: Y, z: P.cz }; A.play(p, clip, 1, 0, rnd()); p.base = clip; return p; });
  for (const [k, b] of yard.balconies.entries()) for (let j = 0; j < (k % 3 === 0 ? 2 : 1); j++) { const u = (k % 3 === 0 ? j - .5 : .2) * b.w * .42, c = cos(b.yaw), s = sin(b.yaw), clip = ['idle', 'talk', 'idle', 'phone'][(k + j) % 4];
    const p = A.person((k * 2 + j) % A.plain, { top: A.SHIRTS[(k * 3 + j + 2) % 10], bot: A.BOTS[(k + j) % 5], h: 1.45 + rnd() * .25, seed: k + j + 9 }); Object.assign(p, { x: b.x + u * c + .5 * s, z: b.z - u * s + .5 * c, y: b.y + .07, yaw: b.yaw + (rnd() - .5) * .5 }); p.blob = .01; p.gaze = { x: P.cx, y: Y, z: P.cz }; A.play(p, clip, 1, 0, rnd()); p.base = clip; fans.push(p); }

  // ---- state
  let mode = 'idle', sim = null, clock = 0, camK = 0, strayT = 6, stray = null, overDone = false, peace = false, askT = 0, matchSecs = 0;
  const save = () => { const q = Q(); if (!q) return { level: 0, wins: 0, losses: 0 }; return q.mem.football ||= { level: 0, wins: 0, losses: 0 }; };
  const money = () => { const m = Q()?.mem.money; return Number.isFinite(m) ? m : 100; };
  const rtl = t => '‏' + t + '‏';
  const M = { trick: null, get sim() { return sim; }, say: (ar, en, s = 1.8) => Q()?.say(rtl(ar), en, s) };
  const hero = makeHero(ctx, M);
  const idle = () => { sim = makeSim({ level: 1, human: false, rnd: Math.random }); sim.friendly = true; };
  idle();

  // ---- the scoreboard and the panel
  const css = document.createElement('style'); css.textContent = `#fb{position:fixed;inset:0;pointer-events:none;z-index:2;font-family:system-ui,sans-serif;color:#eafcff}#fb>div{position:absolute;opacity:0;transition:opacity .2s}#fb>.on{opacity:1}
#fbsb{left:50%;top:14px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;background:#0c1e2aec;border:1px solid #ffffff22;border-radius:12px;padding:7px 14px;white-space:nowrap}#fbsb b{font-size:30px;font-variant-numeric:tabular-nums;min-width:24px;text-align:center}#fbsb span{font-size:13px;line-height:1.25}#fbsb span i{display:block;font-style:normal;font-size:16px}#fbsb em{font-style:normal;font-variant-numeric:tabular-nums;font-size:20px;color:#7fffe6;min-width:52px;text-align:center}#fbsb u{text-decoration:none;display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 5px}
#fbpow{left:50%;bottom:74px;transform:translateX(-50%);width:220px;height:10px;background:#0c1e2acc;border:1px solid #ffffff33;border-radius:6px;overflow:hidden}#fbpow s{display:block;height:100%;width:0;background:linear-gradient(90deg,#7fffe6,#ffd24a 70%,#ff5a3a)}
#fbhelp{left:50%;bottom:16px;transform:translateX(-50%);font-size:13px;background:#0c1e2ab8;border-radius:8px;padding:4px 12px;white-space:nowrap}
#fbask{left:70%;top:34%;transform:translate(-50%,0);background:#0c1e2af2;border:1px solid #7fffe666;border-radius:12px;padding:12px 18px;text-align:center;min-width:300px}#fbask b{display:block;font-size:19px}#fbask p{margin:4px 0 9px;opacity:.85;font-size:14px}#fbask button{pointer-events:auto;margin:0 4px;padding:6px 11px;border-radius:8px;border:1px solid #7fffe655;background:#163446;color:inherit;font:inherit;cursor:pointer}#fbask:not(.on) button{pointer-events:none}
body.fb-match>header,body.fb-match>#bar>:not(.touch),body.fb-match #qmap,body.fb-match #qsv,body.fb-match #qsz,body.fb-match #foehp{visibility:hidden!important}
#fbrep{left:0;top:0;right:0;bottom:0}#fbrep i,#fbrep s{position:absolute;left:0;right:0;height:8%;background:#000}#fbrep i{top:0}#fbrep s{bottom:0}#fbrep b{position:absolute;right:4%;top:11%;font-size:20px;letter-spacing:.08em;background:#b3261e;padding:4px 12px;border-radius:6px}
#fbtag{left:0;top:0;text-align:center;font-weight:700;font-size:15px;text-shadow:0 1px 4px #000,0 0 2px #000;white-space:nowrap}#fbtag span{display:block;font-size:11px;font-weight:600;opacity:.9}
@media (max-width:700px){#fbhelp{display:none}#fbsb{top:60px;gap:8px}#fbask{left:50%;top:50%}}`; document.head.append(css);
  const ui = document.createElement('div'); ui.id = 'fb'; ui.innerHTML = `<div id="fbsb"><span><i dir="rtl">العترة</i><u style="background:#c9a24a"></u>Al Etra</span><b>0</b><em>3:00</em><b>0</b><span><i dir="rtl">المرايل</i><u style="background:#b8e812"></u>The Bibs</span></div><div id="fbpow"><s></s></div><div id="fbhelp"><kbd>WASD</kbd> run · <kbd>Shift</kbd> sprint · <kbd>G</kbd> pass, hold to shoot · <kbd>Space</kbd> header / bicycle · <kbd>K</kbd> slide · <kbd>X</kbd> leave</div><div id="fbask" role="dialog" aria-label="Street football"><b></b><p></p><button data-k="KeyG"></button><button data-k="KeyF">F · friendly</button><button data-k="KeyX">X · not now</button></div><div id="fbrep"><i></i><s></s><b>REPLAY · إعادة</b></div><div id="fbtag"></div>`; document.body.append(ui);
  if (TEST) ui.style.display = 'none';
  const [sb, pow, help, ask, rep, tag] = ui.children, sbB = sb.querySelectorAll('b'), sbT = sb.querySelector('em'), bar = pow.firstChild, txt = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  ask.addEventListener('pointerdown', e => { const k = e.target.closest?.('button')?.dataset.k; if (k) { e.stopPropagation(); askKey(k); } });

  // thin rings on the ground: whose boy he is, and where the ball is (a small ball in a crowd of ten)
  const ringGeo = new THREE.RingGeometry(.86, 1, 40).rotateX(-PI / 2), mkRing = (color, r, op) => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6 })); m.scale.setScalar(r); m.renderOrder = 3; m.visible = false; all.add(m); return m; };
  const heroRing = mkRing(0x35f0d0, .46, .75), ballRing = mkRing(0xffffff, .24, .6);

  // ---- joining, leaving
  const spot = makeSpot(S, { x: SPOT.x, y: Y, z: SPOT.z, r: .55 });
  function openAsk() { mode = 'ask'; askT = 0; const s = save(), lv = ['', ' · harder boys', ' · the big boys'][s.level]; txt(ask.children[0], (s.wins ? 'Rematch?' : 'Five a side?') + lv); txt(ask.children[1], `First to ${TO_WIN} goals or ${DURATION / 60} minutes. You complete Al Etra.`); txt(ask.children[2], money() >= BET ? `G · for a cola (${BET} EGP)` : 'G · play'); M.say(s.wins ? 'عايزين ماتش تاني يا كابتن؟' : 'ناقصنا واحد، تلعب؟', s.wins ? 'Another match, captain?' : "We're one short, you in?", 2.6); }
  function join(bet) {
    const q = Q(), s = save(); if (!q) return;
    sim = makeSim({ level: s.level, human: true }); mode = 'match'; overDone = false; matchSecs = 0; hero.reset(); stray = null; replay = null; due = false; hist.length = 0; call = { who: -1, t: 0, wait: 2 };
    q.begin({ id: 'football', bet: bet && money() >= BET ? BET : 0, quit: why => leave(why) });
    const p = sim.players[HERO]; st.x = p.hx; st.z = p.hz; st.base = Y; st.y = st.vx = st.vz = st.vy = st.off = 0; st.yaw = PI / 2; st.flip = st.airT = 0; st.heavy = false; ctx.go('fb', .2);
    M.say('يلا بينا!', 'Kick off! You attack to the right', 1.9);
  }
  function leave(why) {
    if (mode !== 'match') return; const quit = !sim.over; endReplay(); mode = 'idle'; hero.reset(); due = false; call = { who: -1, t: 0, wait: 2 };
    if (st.mode === 'fb') { st.an = 0; st.y = st.vy = 0; ctx.go('ground', .2); }
    if (quit) { globalThis.KH_REP?.add('brick', -1, 'Walked off in the middle of a match', rtl('سبت الماتش في نصه')); setTimeout(() => M.say('رايح فين؟ الماتش لسه', 'Where are you going? We are not done', 2.4), 0); }
    idle(); spot.disarm(); view.yaw = st.yaw + PI; view.fwd = view.yaw; view.orb = 0; view.pitch = .17;
  }
  function fullTime() {
    overDone = true; const q = Q(), s = save(), won = sim.winner === 0, lost = sim.winner === 1, bet = q?.now?.bet || 0;
    if (won) { s.wins++; s.level = min(2, s.level + 1); } if (lost) s.losses++;
    if (bet) q.mem.money = max(0, money() + (won ? bet : lost ? -bet : 0));
    globalThis.KH_REP?.add('brick', won ? 3 : 1, won ? 'Won the street match' : 'Played the street match to the end', rtl(won ? 'كسبت ماتش الشارع' : 'كملت ماتش الشارع'));
    q?.save();
    const score = sim.score[0] + ' - ' + sim.score[1];
    M.st = { title: won ? 'You won ' + score : lost ? 'The Bibs won ' + score : 'A draw ' + score, text: (won ? (bet ? `The cola is on them: +${bet} EGP. ` : '') + 'Come back for a harder rematch.' : lost ? (bet ? `You owe them a cola: -${bet} EGP. ` : '') + 'Rematch on the ring.' : 'Nobody pays. Rematch on the ring.'), why: won ? 'won' : 'lost' };
    M.say(won ? 'ماتش حلو! الكانز علينا' : lost ? 'يلا هات الحاجة الساقعة' : 'تعادل، محدش يدفع', won ? 'Good game! The cola is on us' : lost ? 'Now get us that cold drink' : 'A draw, nobody pays', 2.6);
  }

  // ---- keys: in a match they are the match's alone (no punching, no cables, no horse near the children)
  const MINE = ['KeyG', 'Space', 'KeyK', 'KeyJ', 'KeyF', 'KeyH', 'KeyE', 'KeyR', 'KeyQ'];
  function askKey(k) { if (mode !== 'ask') return false; if (k === 'KeyG') join(true); else if (k === 'KeyF') join(false); else if (k === 'KeyX' || k === 'Escape') { mode = 'idle'; spot.disarm(); } else return false; return true; }
  function matchKey(code, down) {
    if (!MINE.includes(code)) return false;
    if (replay) { if (down && (code === 'KeyG' || code === 'Space')) replay.t = 1e9; return true; }
    if (code === 'KeyG') { if (down) hero.press(); else hero.release(); }
    else if (down) { if (code === 'Space') hero.air(); else if (code === 'KeyK') hero.slide(); }
    return true;
  }
  const strayKick = code => stray && stray.wait && (code === 'KeyG' || code === 'KeyK' || code === 'KeyJ') && hypot(stray.x - st.x, stray.z - st.z) < 1.8 && st.mode !== 'fb' && !st.riding;
  const take = (e, down) => { if (e.metaKey || e.ctrlKey) return; let used = false;
    if (mode === 'match') used = down && e.repeat ? MINE.includes(e.code) : matchKey(e.code, down);
    else if (down && !e.repeat) used = mode === 'ask' ? askKey(e.code) : strayKick(e.code) && (kickBack(), true);
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); } };
  addEventListener('keydown', e => take(e, true), true); addEventListener('keyup', e => { if (mode === 'match') take(e, false); }, true);

  // ---- the ball that rolls out to him in the street
  function rollOut() { stray = { x: 85, y: .11, z: 76, vx: 0, vz: 0, vy: 1.5, t: 0, wait: false }; const dx = st.x - stray.x, dz = st.z - stray.z, d = hypot(dx, dz), v = min(9, 1.5 + d * .62); stray.vx = dx / d * v; stray.vz = dz / d * v; M.say('يا كابتن! الكورة!', 'Captain! Our ball! (G or K kicks it back)', 3); }
  function kickBack(hard = true) { const tx = 93, tz = 69, T2 = 1.35; Object.assign(stray, { wait: false, back: T2, vx: (tx - stray.x) / T2, vz: (tz - stray.z) / T2, vy: 4.9 * T2 }); ctx.snd('thud', { x: stray.x, z: stray.z, g: .7, rate: 1.4 });
    if (hard) { M.say('تسلم يا كابتن!', 'Thanks, captain!', 1.8); if ((stray.thanks ?? true) && save().thanked !== new Date().toDateString()) { save().thanked = new Date().toDateString(); globalThis.KH_REP?.add('brick', 1, 'Kicked the boys their ball back', rtl('رجعت الكورة للعيال')); } st.from = { ...st.cur }; st.ft = 0; st.fd = .15; } }
  function strayStep(dt) {
    const s = stray; s.t += dt; s.vy -= 9.81 * dt; s.y += s.vy * dt; if (s.y < .11) { s.y = .11; s.vy = abs(s.vy) > 1 ? -s.vy * .55 : 0; }
    s.x += s.vx * dt; s.z += s.vz * dt;
    if (s.back !== undefined) { s.back -= dt; if (s.back <= 0) { stray = null; strayT = 45; sim.ball.x = 93; sim.ball.z = 69; sim.ball.y = .5; sim.ball.owner = sim.ball.held = -1; } return; }
    const k = max(0, 1 - dt * (s.y <= .12 ? .75 : .1)); s.vx *= k; s.vz *= k;
    const d = hypot(s.x - st.x, s.z - st.z); if (d < .5 && st.mode === 'ground') { const e = max(.01, d); s.vx = (s.x - st.x) / e * 1.2 + st.vx * .6; s.vz = (s.z - st.z) / e * 1.2 + st.vz * .6; }
    if (s.x > 70 && (s.x < PASS.x1 ? s.z < PASS.z0 + .2 || s.z > PASS.z1 - .2 : false)) s.vz = -s.vz * .6;
    if (hypot(s.vx, s.vz) < 2) s.wait = true;
    if (s.t > 14) kickBack(false);
  }

  // ---- sounds and words for what happens
  const snd = (n, e, o = {}) => ctx.snd(n, { x: e.x, z: e.z, ...o });
  function events(live) {
    for (const e of sim.events) {
      const mine = mode === 'match';
      if (e.type === 'kickoff') hist.length = 0;
      if (e.type === 'goal') yard.hitNet(e.x, Y + e.y, e.z, 1.2);
      if (e.type === 'bounce' || e.type === 'wall') yard.dust.puff(e.x, Y, e.z, min(8, 2 + e.v), .5 + e.v * .08, .22);
      if (e.type === 'slide') { const p = sim.players[e.p]; yard.dust.puff(p.x, Y, p.z, 18, 1.3, .42); }
      if (e.p === HERO && ['shot', 'pass', 'bike', 'header', 'volley'].includes(e.type)) M.trick = ['bike', 'header', 'volley'].includes(e.type) ? e.type : null; else if (['shot', 'pass', 'control'].includes(e.type)) M.trick = null;
      if (e.type === 'shot' || e.type === 'bike' || e.type === 'volley' || e.type === 'header') shotT = 1.1;
      if (!live) continue;
      if (e.type === 'pass') snd('thud', e, { g: .25, rate: 1.7 });
      else if (e.type === 'shot' || e.type === 'volley' || e.type === 'bike') snd('thud', e, { g: .65, rate: 1.35 });
      else if (e.type === 'header') snd('thud', e, { g: .4, rate: 2 });
      else if (e.type === 'bounce' || e.type === 'wall') snd('thud', e, { g: min(.35, e.v * .04), rate: 1.9 });
      else if (e.type === 'post') { snd('clank', e, { g: .6 }); if (mine) M.say('العارضة!', 'Off the post!', 1.4); }
      else if (e.type === 'goal') { snd('clank', e, { g: .3, rate: .6 }); if (mine) { const own = e.p >= 0 && sim.players[e.p].team !== e.team, n = NAMES[e.p] || NAMES[4], who = e.p === HERO && !own;
          M.say('جووووول! ' + (own ? 'في مرماه' : n[0]), own ? `Own goal by ${n[1]}` : who ? 'What a finish, captain!' : `${n[1]} scores for ${e.team ? 'the Bibs' : 'Al Etra'}`, 3); if (who && M.trick) due = M.trick; } }
      else if (e.type === 'save' && mine) { snd('thud', e, { g: .4 }); if (e.dive) M.say('يا حارس!', 'What a save!', 1.4); }
      else if (e.type === 'foul' && mine) M.say('فاول!', e.p === HERO ? 'Foul! Easy, he is smaller than you' : 'Foul, free kick', 1.8);
      else if (e.type === 'out' && mine) M.say('الكورة طلعت برا', 'Over the wall, coming back', 1.3);
      else if (e.type === 'kickoff' && mine && sim.score[0] + sim.score[1] > 0) M.say('من النص', 'Back to the middle', 1.2);
    }
    sim.events.length = 0;
  }

  // ---- the hero is stopped by the little walls, the stones and the crates
  function solid() {
    if (st.mode === 'special' || st.riding || custom[st.mode]?.ghost) return; const r = .24, y = st.base + st.y - Y;
    for (const b of yard.solids) { if (y >= b.h - .12 || y < -1) continue; const nx = cl(st.x, b.x0, b.x1), nz = cl(st.z, b.z0, b.z1), dx = st.x - nx, dz = st.z - nz, d = hypot(dx, dz); if (d >= r) continue; if (d > 1e-5) { st.x = nx + dx / d * r; st.z = nz + dz / d * r; } else if (b.x1 - b.x0 < b.z1 - b.z0) st.x = st.x < (b.x0 + b.x1) / 2 ? b.x0 - r : b.x1 + r; else st.z = st.z < (b.z0 + b.z1) / 2 ? b.z0 - r : b.z1 + r; }
  }

  // ---- the bodies follow the match
  const seen = Array.from({ length: 10 }, () => ({ state: '', t: 0, clip: 'idle' }));
  function pose(dt) {
    const b = sim.ball;
    for (const p of sim.players) {
      const a = bodies[p.i], m = seen[p.i]; a.vis = !(mode === 'match' && p.i === HERO); if (!a.vis) continue;
      a.x = p.x; a.z = p.z; a.y = Y; a.yaw = p.yaw; a.gaze = { x: b.x, y: Y + b.y, z: b.z };
      const sp = hypot(p.vx, p.vz), again = m.state !== p.state || p.t < m.t - .01; m.state = p.state; m.t = p.t;
      let clip = 'idle', rate = 1;
      if (p.state === 'kick') { clip = p.act?.kind === 'shot' ? 'fbKick' : p.act ? 'fbPass' : a.clip === 'fbKick' ? 'fbKick' : 'fbPass'; if (again) { A.restart(a, clip, A.info(a, clip).dur / max(.3, p.dur * 1.25)); continue; } if (a.clip === 'fbKick' || a.clip === 'fbPass') continue; }
      else if (p.state === 'slide') { if (again) A.restart(a, 'fbSlide'); continue; }
      else if (p.state === 'dive') { if (again) { a.gaze = null; A.restart(a, p.dive * -sin(p.yaw) > 0 ? 'fbDiveL' : 'fbDiveR', 1, .08); } continue; }
      else if (p.state === 'up') { if (again) A.restart(a, 'fbUp', 1, .2); continue; }
      else if (p.state === 'hop') { if (again) A.restart(a, 'fbHop'); continue; }
      else if (sim.phase === 'goal' && sim.pt < 3.4 && sp < 1.2) clip = p.team === sim.goalTeam ? (p.i === sim.scorer ? PARTY[p.i] : p.role === 'gk' ? 'clap' : ['cheer1', 'cheer2', 'clap', 'wave'][(p.i + sim.score[0] + sim.score[1]) % 4]) : p.role === 'gk' || p.i % 3 === 0 ? 'fbSad' : 'idle';
      else if (call.who === p.i && sp < 1.8) clip = 'fbCall';
      else if (sim.phase === 'over') { clip = sim.pt < 2.6 ? (sim.winner === p.team ? (p.i % 2 ? 'cheer1' : 'cheer2') : sim.winner < 0 ? 'idle' : 'fbSad') : sp > .3 ? 'walkM' : 'fbShake'; if (clip === 'walkM') rate = sp / (A.info(a, 'walkM').v * a.sw); }
      else if (b.held === p.i) clip = 'fbHold';
      else if (sp > .3) { const back = p.vx * sin(p.yaw) + p.vz * cos(p.yaw) < -.3 * sp; clip = back ? 'back' : sp > 2.1 ? 'jog' : 'walkM'; rate = sp / (A.info(a, clip).v * a.sw); if (p.role === 'gk' && sp < 1.6) { clip = 'fbKeep'; rate = 2; } }
      else { const near = hypot(b.x - p.x, b.z - p.z); clip = sim.phase === 'kickoff' ? 'fbReady' : p.role === 'gk' ? (near < 9 ? 'fbKeep' : 'idle') : near < 6.5 ? 'fbReady' : 'idle'; }
      A.play(a, clip, rate, .2);
    }
    const goalNow = !replay && (sim.phase === 'goal' && sim.pt < 3 || sim.phase === 'over');
    for (const f of fans) { A.play(f, goalNow ? (f.base === 'sit' ? 'sit' : f.base === 'talk' ? 'clap' : 'cheer1') : f.base, 1, .3); f.gaze.x = b.x; f.gaze.y = Y + b.y; f.gaze.z = b.z; }
  }

  // ---- the last seconds are kept, so that a trick goal can be seen again, slowly and from the side
  const hist = [], KEYS = ['x', 'z', 'yaw', 'vx', 'vz', 'state', 't', 'dur', 'dive', 'y', 'act'];
  let replay = null, due = false, shotT = 0, call = { who: -1, t: 0, wait: 2 };
  const snapshot = () => ({ b: { ...sim.ball }, p: sim.players.map(p => KEYS.map(k => p[k])), h: [st.x, st.y, st.z, st.yaw, st.an || 0], pose: st.cur, phase: sim.phase, pt: sim.pt });
  const restore = f => { Object.assign(sim.ball, f.b); sim.players.forEach((p, i) => KEYS.forEach((k, j) => p[k] = f.p[i][j])); [st.x, st.y, st.z, st.yaw, st.an] = f.h; st.vx = st.vz = st.vy = 0; };
  function startReplay() { const goalAt = hist.findIndex(f => f.phase === 'goal'); if (goalAt < 0) return; const frames = hist.slice(max(0, goalAt - 96), min(hist.length, goalAt + 30)); replay = { frames, t: 0, now: snapshot(), gx: frames.at(-1).b.x > P.cx ? P.x1 : P.x0 }; }
  function endReplay() { if (!replay) return; restore(replay.now); sim.phase = replay.now.phase; sim.pt = replay.now.pt; st.cur = replay.now.pose; hero.playback = null; replay = null; }
  function replayStep(dt) { replay.t += dt * REPLAY_RATE; const i = floor(replay.t * 60); if (i >= replay.frames.length) return endReplay(); const f = replay.frames[i]; restore(f); sim.phase = 'play'; sim.pt = 0; hero.playback = f.pose; }
  // a free teammate shouts for it
  function calls(dt) { call.t -= dt; call.wait -= dt; if (call.t <= 0) call.who = -1; if (call.wait > 0 || sim.phase !== 'play' || sim.ball.owner !== HERO) return; const [m, s] = sim.bestMate(sim.players[HERO]); if (m && s > 3) { call = { who: m.i, t: 1.3, wait: 3.2 }; } else call.wait = .6; }

  // ---- every step
  function step(dt, inp) {
    clock += dt; const dYard = hypot(st.x - 94, st.z - 72), q = Q();
    if (mode === 'match') {
      if (st.mode !== 'fb') { if (st.mode === 'out') q?.stop('lost'); else ctx.go('fb', .1); }
      matchSecs += dt; shotT -= dt;
      if (replay) { replayStep(dt); view.yaw = view.fwd = 0; view.orb = 0; return; }
      if (due && sim.phase === 'goal' && sim.pt > 1.5) { due = false; M.trick = null; startReplay(); if (replay) return; }
      calls(dt);
      // he stays on the pitch
      st.x = cl(st.x, P.x0 + .2, P.x1 - .2); st.z = cl(st.z, P.z0 + .25, P.z1 - .25); st.base = Y;
      if (sim.phase === 'kickoff') { const p = sim.players[HERO]; st.x += (p.hx - st.x) * min(1, dt * 5); st.z += (p.hz - st.z) * min(1, dt * 5); st.vx = st.vz = 0; st.yaw = PI / 2; }
      if (sim.phase === 'over' && sim.pt > 2.6) { const tx = P.cx - .55, tz = P.cz, ex = tx - st.x, ez = tz - st.z, e = hypot(ex, ez); if (e > .12) { st.vx = ex / e * min(3, e * 3); st.vz = ez / e * min(3, e * 3); } else { st.vx = st.vz = 0; st.yaw += wrap(PI / 2 - st.yaw) * min(1, dt * 8); }
          let i = 0; for (const p of sim.players) if (p.i !== HERO) { const x = P.cx + (p.team ? .55 : -.55), z = P.cz + ((p.team ? p.i - 5 : p.i < HERO ? (p.i + 1) % 5 : 0) - 2) * .8 + (p.team ? 0 : 0); const zz = p.team ? P.cz + (p.i - 7) * .8 : P.cz + [-1.6, -.8, .8, 1.6][p.i]; const dx = x - p.x, dz = zz - p.z, d = hypot(dx, dz); p.vx = d > .08 ? dx / d * min(2.6, d * 3) : 0; p.vz = d > .08 ? dz / d * min(2.6, d * 3) : 0; p.x += p.vx * dt; p.z += p.vz * dt; if (d <= .08) p.yaw = p.team ? -PI / 2 : PI / 2; } }
      const saved = sim.phase === 'over' && sim.pt > 2.6 ? sim.players.map(p => [p.x, p.z, p.vx, p.vz, p.yaw]) : null;
      sim.step(dt, { x: st.x, z: st.z, y: st.y, vx: st.vx, vz: st.vz, yaw: st.yaw });
      if (saved) sim.players.forEach((p, i) => { if (i !== HERO) [p.x, p.z, p.vx, p.vz, p.yaw] = saved[i]; });
      // bodies push him a little aside
      for (const p of sim.players) if (p.i !== HERO) { const dx = st.x - p.x, dz = st.z - p.z, d = hypot(dx, dz); if (d < .52 && d > 1e-4 && st.y < .9) { st.x += dx / d * (.52 - d) * .5; st.z += dz / d * (.52 - d) * .5; } }
      events(true);
      if (sim.phase === 'play' || sim.phase === 'goal' && sim.pt < .6) { hist.push(snapshot()); if (hist.length > 180) hist.shift(); }
      if (sim.phase === 'over') { if (!overDone) fullTime(); if (sim.pt > 7.5) { const r = M.st; q?.stop(r.why, { title: r.title, text: r.text }); } }
      view.yaw = view.fwd = 0; view.orb = 0; view.rest = 0;
    } else {
      if (dYard < 55 && !stray) { sim.step(dt); events(dYard < 26); if (sim.score[0] + sim.score[1] > 8) sim.score = [0, 0]; }
      if (dYard < 55 && stray) sim.events.length = 0;
      // nobody runs through him
      for (const p of sim.players) { const dx = p.x - st.x, dz = p.z - st.z, d = hypot(dx, dz); if (d < .62 && st.base + st.y - Y < 1.2) { const k = d > 1e-3 ? (.62 - d) / d : 0; p.x += d > 1e-3 ? dx * k : .62; p.z += dz * k; } }
      if (stray) strayStep(dt);
      else { strayT -= dt; if (strayT <= 0) { if (st.x < 76 && st.x > 62 && st.z > 58 && st.z < 96 && st.mode === 'ground' && !q?.now && !st.riding) rollOut(); else strayT = 2; } }
      // no fighting where the children play
      const inside = st.x > YARD.x0 - 2 && st.x < YARD.x1 && st.z > YARD.z0 && st.z < YARD.z1;
      if (inside !== peace && !q?.now) { peace = inside; q?.peace(inside); }
      if (mode === 'ask') { askT += dt; if (hypot(st.x - SPOT.x, st.z - SPOT.z) > 2.2 || q?.now || askT > 20) { mode = 'idle'; spot.disarm(); } }
      else if (q && spot.step(dt, st, !q.now && st.mode === 'ground' && !st.riding, .45)) openAsk();
    }
    solid();
  }

  // the small round map is drawn by another file; the yard and the way in are laid under it here ("lighten" lifts only the dark
  // ground colour, so its marks and arrow stay, and drawing twice changes nothing)
  let mapEl = null;
  function minimap() {
    mapEl ||= document.getElementById('qmap'); if (!mapEl || mapEl.hidden || hypot(st.x - 96, st.z - 73) > 150) return;
    const g = mapEl.getContext('2d'), S = mapEl.width / 150, k = 75 / 105, rect = (a, f) => g[f]((75 + (st.x - a.x1) * k) * S, (75 + (st.z - a.z1) * k) * S, (a.x1 - a.x0) * k * S, (a.z1 - a.z0) * k * S);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.arc(75 * S, 75 * S, 73 * S, 0, 7); g.clip(); g.globalCompositeOperation = 'lighten';
    g.fillStyle = '#2f6e52'; rect(YARD, 'fillRect'); rect(PASS, 'fillRect'); g.strokeStyle = '#a8e6c8'; g.lineWidth = S; rect(P, 'strokeRect'); g.restore();
  }

  // ---- every picture
  const camPos = new THREE.Vector3(), camAt = new THREE.Vector3(), qa = new THREE.Quaternion(), mat = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3();
  let look = P.cx, lookZ = P.cz, half = 11, side = 1, dustT = 0;
  const api = { camera: null };
  // The camera stands on the north side, a little above. It shows the ball, him and the nearest goal, and no more than that.
  function frame(snap, dt) {
    const b = sim.ball; if (b.x > P.cx + 1.6) side = 1; else if (b.x < P.cx - 1.6) side = -1;
    const edge = side > 0 ? P.x1 + 1.1 : P.x0 - 1.1, near = z => cl(hypot(81.9 - P.cz, 8.9) / hypot(81.9 - z, 8.9), 1, 1.3);      // nearer the camera, less fits across
    let want = 8.6, c;
    const pts = [[b.x, b.z], [st.x, st.z]];
    if (sim.phase === 'goal' && sim.players[sim.scorer]) { const q = sim.scorer === HERO ? st : sim.players[sim.scorer]; pts.splice(0, 2, [q.x, q.z]); want = 7.4; }
    for (let it = 0; it < 2; it++) { c = edge - side * want; for (const [x, z] of pts) { const m = (side > 0 ? c - x : x - c) * near(z) + 1.1 - want; if (m > 0) want = min(11.8, want + m * .6); } }
    c = edge - side * want; let cz = cl(b.z * .5 + st.z * .5, P.cz - 1.5, P.cz + 2);
    if (shotT > 0 && sim.phase === 'play') { want -= .9; c += side * 1.1; cz = (cz + P.cz) / 2; }              // the eye goes to the goal with the shot
    const k = snap ? 1 : min(1, dt * 2.6); look += (c - look) * k; lookZ += (cz - lookZ) * k; half += (want - half) * k;
  }
  function draw(dt, snap) {
    const d = hypot(st.x - 96, st.z - 70); all.visible = d < 95 && !api.hidden; spot.draw(dt, st, mode !== 'match' && !Q()?.now);
    const on = mode === 'match', b = sim.ball;
    camK = snap ? (on ? 1 : 0) : cl(camK + (on ? dt : -dt) * 1.6, 0, 1);
    if (on) frame(snap, dt);
    if (camK > 0) {
      const e = camK * camK * (3 - 2 * camK);
      let fov;
      if (replay) { // low, beside the goal
        const gx = replay.gx, s = gx > P.cx ? 1 : -1, t = replay.t / (replay.frames.length / 60); camPos.set(gx - s * (6.6 - t * 1.6), Y + 1.25 + t * .3, 72.6); camAt.set((st.x + b.x) / 2, Y + 1.15, (st.z + b.z) / 2); fov = 44;
      } else {
        camPos.set(P.cx + (look - P.cx) * .85, Y + 8.9, 81.9 + (lookZ - P.cz) * .4); camAt.set(look, Y, lookZ * .35 + P.cz * .65 + .7);
        fov = 2 * atan(half / (camPos.distanceTo(camAt) * max(.7, cam.aspect))) * 180 / PI;
      }
      qa.setFromRotationMatrix(mat.lookAt(camPos, camAt, UP));
      if (replay) { cam.position.copy(camPos); cam.quaternion.copy(qa); } else { cam.position.lerp(camPos, e); cam.quaternion.slerp(qa, e); }
      const f = replay ? fov : cam.fov + (fov - cam.fov) * e; if (abs(cam.fov - f) > .01) { cam.fov = f; cam.updateProjectionMatrix(); }
    }
    if (api.camera) { const [a, c2, f] = api.camera; cam.position.set(...a); cam.lookAt(...c2); if (f && cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); } }
    cam.updateMatrixWorld();
    if (!TEST) minimap();
    if (!all.visible) return;
    const gdt = snap ? 0 : replay ? dt * REPLAY_RATE : dt;
    pose(gdt); A.advance(gdt, st);
    if (stray) { yard.ball.set(stray.x, (stray.x < PASS.x0 ? max(0, stray.x - 69) / 3 * Y : Y) + stray.y, stray.z, stray.vx, stray.vz, gdt); }
    else yard.ball.set(b.x, Y + b.y, b.z, b.held >= 0 ? 0 : b.vx, b.held >= 0 ? 0 : b.vz, gdt);
    yard.update(gdt);
    // dust off running feet and a rolling ball
    dustT -= gdt; if (dustT <= 0 && gdt > 0) { dustT = .13; for (const p of sim.players) { if (on && p.i === HERO) continue; if (hypot(p.vx, p.vz) > 2.8) yard.dust.puff(p.x, Y, p.z, 1, .35, .24); }
      if (on && st.y < .05 && hypot(st.vx, st.vz) > 3) yard.dust.puff(st.x, Y, st.z, 2, .5, .3); if (!stray && b.y < .2 && hypot(b.vx, b.vz) > 5) yard.dust.puff(b.x, Y, b.z, 1, .25, .18); }
    yard.dust.update(gdt, ctx.R.domElement.height, cam.fov);
    heroRing.visible = ballRing.visible = on && sim.phase !== 'over' && !replay;
    if (heroRing.visible) { heroRing.position.set(st.x, Y + .025, st.z); ballRing.position.set(b.x, Y + .022, b.z); }
    if (TEST) return;
    document.body.classList.toggle('fb-match', on);
    sb.classList.toggle('on', on && !replay); help.classList.toggle('on', on && !replay); ask.classList.toggle('on', mode === 'ask'); ask.style.visibility = mode === 'ask' ? 'visible' : 'hidden'; rep.classList.toggle('on', !!replay);
    pow.classList.toggle('on', on && !replay && hero.charge > .18); if (hero.charge > .18) bar.style.width = (cl((hero.charge - .22) / .78, .05, 1) * 100).toFixed(0) + '%';
    if (on) { txt(sbB[0], String(sim.score[0])); txt(sbB[1], String(sim.score[1])); const left = max(0, Math.ceil(DURATION - sim.time)); txt(sbT, floor(left / 60) + ':' + String(left % 60).padStart(2, '0')); }
    // a name over the one who calls, or the one who scored
    const who = !on || replay ? -1 : sim.phase === 'goal' && sim.pt < 3.4 ? sim.scorer : call.who;
    if (who >= 0 && who !== HERO) { const p = sim.players[who], n = NAMES[who]; V.set(p.x, Y + 2.05, p.z).project(cam); txt(tag, sim.phase === 'goal' ? '⚽ ' + n[0] : 'هنا! ' + n[0]); tag.style.transform = `translate(${((V.x + 1) / 2 * innerWidth).toFixed(0)}px,${((1 - V.y) / 2 * innerHeight).toFixed(0)}px) translate(-50%,-100%)`; tag.classList.toggle('on', V.z < 1); }
    else tag.classList.remove('on');
  }

  // a way in for tests
  Object.defineProperties(api, { sim: { get: () => sim }, mode: { get: () => mode }, secs: { get: () => matchSecs }, stray: { get: () => stray } });
  Object.assign(api, { hero, yard, actors: A, group: all, join, openAsk, rollOut, spot: SPOT, buildMs: { yard: Math.round(tY), total: Math.round(performance.now() - t0) } });
  globalThis.KH_FOOTBALL = api;

  return { step, draw, key: (code, down) => mode === 'match' ? matchKey(code, down) : down && mode === 'ask' ? askKey(code) : false,
    blur() { hero.charge = -1; }, reset() { if (mode === 'match') leave('quit'); mode = 'idle'; stray = null; }, tests: [o => botMatch(api, ctx, o), o => botMatch(api, ctx, o, 1), o => botMatch(api, ctx, o, 2)] };
}
