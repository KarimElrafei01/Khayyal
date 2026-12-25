// The match on the ahwa's screens: a small football match that is really played (22 men and a ball), filmed by a camera that follows
// the ball from the stand, with score, clock and replays. Invented teams and channel: النسور (Eagles, red) v. الموج (Waves, white).
//   const tv = makeTv({ rnd }); tv.texture; tv.kickoff(); tv.stop(); tv.goal(team); tv.update(dt, watched) -> events; tv.live, tv.minute, tv.score
import * as THREE from 'three';
const { sin, cos, PI, min, max, abs, hypot, floor } = Math, cl = (x, a, b) => min(b, max(a, x));
export const TEAMS = [{ ar: 'النسور', en: 'Eagles', col: '#c8242a', trim: '#7c1116', shorts: '#f1ede4' }, { ar: 'الموج', en: 'Waves', col: '#f4f1ea', trim: '#2b5f9e', shorts: '#20345c' }];
export const MATCH_SECONDS = 170; // 90 minutes of football, about three of ours
const W = 640, H = 360;
const HOME = [[-49, 0], [-34, -22], [-37, -8], [-37, 8], [-34, 22], [-15, -23], [-19, -7], [-19, 8], [-15, 23], [-3, -8], [-2, 9]];

export function makeTv({ rnd = Math.random } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  const rg = (a, b) => a + (b - a) * rnd();
  // the stand behind the far touchline, painted once: heads, shirts, flags
  const stand = document.createElement('canvas'); stand.width = 1024; stand.height = 120;
  { const s = stand.getContext('2d'); const gr = s.createLinearGradient(0, 0, 0, 120); gr.addColorStop(0, '#0b0f16'); gr.addColorStop(1, '#2a2f38'); s.fillStyle = gr; s.fillRect(0, 0, 1024, 120);
    for (let row = 0; row < 15; row++) for (let x = (row % 2) * 4; x < 1024; x += 7) { const red = (x + row * 9) % 400 < 230; s.fillStyle = rnd() < .62 ? (red ? '#b0272c' : '#d9d6cf') : ['#33415c', '#6a5a48', '#222', '#8a8f98'][floor(rnd() * 4)]; const y = 8 + row * 7.4 + rg(-1, 1); s.fillRect(x, y + 3, 5, 5); s.fillStyle = ['#a9745a', '#8a5a40', '#c89070'][floor(rnd() * 3)]; s.fillRect(x + 1, y, 3, 3.4); }
    for (let i = 0; i < 26; i++) { const x = rg(0, 1000), y = rg(10, 80); s.strokeStyle = '#ccc'; s.lineWidth = 1; s.beginPath(); s.moveTo(x, y + 22); s.lineTo(x, y); s.stroke(); s.fillStyle = (x % 400 < 230) ? '#e0343a' : '#f5f3ee'; s.fillRect(x, y, rg(12, 22), rg(7, 12)); }
    s.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 0; x < 1024; x += 128) s.fillRect(x, 0, 4, 120); }
  const ADS = [['شاي الميدان', '#0d5b3e'], ['بنك البردي', '#1d3d8f'], ['فطير المعلّم', '#a3561a'], ['جبنة النورس', '#0f6a86'], ['بُن البلد', '#5a2a17']];

  const men = []; for (let t = 0; t < 2; t++) for (let i = 0; i < 11; i++) men.push({ t, i, x: 0, y: 0, vx: 0, vy: 0, ph: rnd() * 6, num: i + 1, down: 0 });
  const ball = { x: 0, y: 0, z: 0 };
  const tv = { canvas, texture, live: false, minute: 0, score: [0, 0], phase: 'play', over: false };
  let clock = 0, phaseT = 0, holder = null, holdT = 0, flight = null, camX = 0, zoom = 1, events = [], history = [], rec = 0, replayAt = 0, forced = -1, since = 0, halfDone = false, acc = 0, scorer = null, attackSaid = false, banner = '', bannerT = 0;
  const emit = (type, o = {}) => events.push({ type, ...o });
  const dir = t => t ? -1 : 1;

  function kickoff(team) {
    for (const m of men) { const [hx, hy] = HOME[m.i]; m.x = min(hx, -1.5) * dir(m.t); m.y = hy * dir(m.t); m.vx = m.vy = 0; m.down = 0; }
    holder = men[team * 11 + 9]; holder.x = 0; holder.y = 0; holdT = 1.2; flight = null; ball.x = ball.y = ball.z = 0; tv.phase = 'play'; phaseT = 0; attackSaid = false; history = [];
  }
  tv.kickoff = () => { tv.live = true; tv.over = false; tv.score = [0, 0]; tv.minute = 1; clock = 0; since = 0; halfDone = false; forced = -1; kickoff(0); emit('kickoff'); };
  tv.stop = () => { tv.live = false; tv.over = false; kickoff(rnd() < .5 ? 0 : 1); };
  tv.goal = team => { forced = team ? 1 : 0; };

  const nearestOf = (t, x, y, skip) => { let best = null, bd = 1e9; for (const m of men) { if (m.t !== t || m === skip || m.i === 0) continue; const d = hypot(m.x - x, m.y - y); if (d < bd) { bd = d; best = m; } } return [best, bd]; };
  function pass(from, to, lob) { const tx = cl(to.x + to.vx * .5 + dir(from.t) * rg(0, 4), -51, 51), ty = cl(to.y + to.vy * .5, -32, 32), d = hypot(tx - from.x, ty - from.y); flight = { x0: from.x, y0: from.y, x1: tx, y1: ty, t: 0, T: max(.35, d / rg(17, 24)), h: lob ?? (d > 24 ? rg(3, 7) : rg(0, .5)), to, shot: null }; holder = null; }
  function shoot(m) {
    const d = dir(m.t); let out = forced === m.t ? 'goal' : null;
    if (!out) { const k = rnd(), pg = since > 45 ? .5 : .24; out = k < pg ? 'goal' : k < pg + .46 ? 'save' : 'miss'; }
    const ty = out === 'goal' ? rg(-2.9, 2.9) : out === 'save' ? rg(-2.4, 2.4) : rg(4.4, 9) * (rnd() < .5 ? -1 : 1), tx = d * (out === 'save' ? 50.6 : 53.6);
    flight = { x0: m.x, y0: m.y, x1: tx, y1: ty, t: 0, T: max(.45, hypot(tx - m.x, ty - m.y) / 27), h: out === 'miss' ? rg(1.5, 5) : rg(.4, 2), to: null, shot: out, team: m.t }; holder = null; scorer = m; emit('shot', { team: m.t });
  }
  function play(dt) {
    since += dt;
    const team = holder ? holder.t : flight?.to ? flight.to.t : flight?.team ?? 0;
    // everybody keeps his place, shifted with the ball; the nearest defender presses, forwards run on
    const bx = ball.x, by = ball.y, press = nearestOf(1 - team, bx, by)[0];
    for (const m of men) { const d = dir(m.t), [hx, hy] = HOME[m.i]; let tx = hx * d + bx * (m.i === 0 ? .06 : .62), ty = hy * d * .9 + by * (m.i === 0 ? .2 : .35), sp = 5.2;
      if (m.t === team && m.i >= 9) tx += d * 16; else if (m.t === team && m.i >= 5) tx += d * 7;
      if (m === press || m === flight?.to) { tx = m === flight?.to ? flight.x1 : bx; ty = m === flight?.to ? flight.y1 : by; sp = 7.6; }
      if (m.i === 0) { tx = -d * 49.5; ty = cl(by * .25, -3.4, 3.4); sp = 4; if (flight?.shot && flight.team !== m.t) { ty = flight.shot === 'save' ? flight.y1 : cl(flight.y1 * .5, -2.6, 2.6); sp = 7; } }
      if (m === holder) { tx = m.x + d * 8; ty = m.y + sin(clock * 1.3 + m.ph) * 5 - (abs(m.x) > 30 ? m.y * .5 : 0); sp = 5.6; }
      tx = cl(tx, -51.5, 51.5); ty = cl(ty, -33, 33); const dx = tx - m.x, dy = ty - m.y, l = hypot(dx, dy), v = min(sp, l * 1.6), k = min(1, dt * 4); m.vx += ((l > .01 ? dx / l * v : 0) - m.vx) * k; m.vy += ((l > .01 ? dy / l * v : 0) - m.vy) * k; m.x += m.vx * dt; m.y += m.vy * dt; m.ph += hypot(m.vx, m.vy) * dt * 2.2; }
    if (holder) {
      const d = dir(holder.t); ball.x = holder.x + d * .9; ball.y = holder.y + sin(holder.ph) * .4; ball.z = 0; holdT -= dt;
      if (holder.x * d > 22 && !attackSaid) { attackSaid = true; emit('attack', { team: holder.t }); }
      const [o, od] = nearestOf(1 - holder.t, holder.x, holder.y);
      if (od < 1.6 && rnd() < dt * .35 && forced < 0 && tv.live) { holder.down = 2; emit('foul', { team: holder.t }); banner = 'خطأ!  FOUL'; bannerT = 2; tv.phase = 'foul'; phaseT = 0; return; }
      if (holder.x * d > 31 && abs(holder.y) < 20 && (holdT <= 0 || forced === holder.t) && (forced < 0 || forced === holder.t)) return shoot(holder);
      if (forced === holder.t && holdT < .6) { const st = men[holder.t * 11 + 9 + (holder.i === 9 ? 1 : 0)]; st.x += (d * 38 - st.x) * min(1, dt * 3); if (holder.x * d > 14) { pass(holder, st, 2); holdT = .2; return; } }
      if (holdT <= 0) { const list = men.filter(m => m.t === holder.t && m !== holder && m.i && hypot(m.x - holder.x, m.y - holder.y) > 6 && hypot(m.x - holder.x, m.y - holder.y) < 34); list.sort((a, b) => (b.x * d + rg(0, 28)) - (a.x * d + rg(0, 28))); pass(holder, list[0] || men[holder.t * 11 + 9]); }
      else if ((forced === o.t ? od < 7 && rnd() < dt * 4 : od < 1.2 && rnd() < dt * .6) && forced !== holder.t) { holder = o; holdT = rg(.5, 1.2); attackSaid = false; }
    } else if (flight) {
      const f = flight; f.t += dt; const u = min(1, f.t / f.T); ball.x = f.x0 + (f.x1 - f.x0) * u; ball.y = f.y0 + (f.y1 - f.y0) * u; ball.z = f.h * 4 * u * (1 - u) + (f.shot ? u * (f.shot === 'miss' ? 3 : .6) : 0);
      if (u >= 1) {
        if (f.shot === 'goal') { if (forced === f.team) forced = -1; tv.score[f.team]++; since = 0; tv.phase = 'goal'; phaseT = 0; flight = null; ball.z = .2; emit('goal', { team: f.team }); return; }
        if (f.shot) { emit(f.shot, { team: f.team }); banner = f.shot === 'save' ? 'تصدّي!  SAVE' : 'برّه!  WIDE'; bannerT = 1.6; holder = men[(1 - f.team) * 11]; holdT = 1.6; flight = null; attackSaid = false; return; }
        const [o, od] = nearestOf(1 - f.to.t, f.x1, f.y1), lost = od < 3.5 && rnd() < (forced === f.to.t ? 0 : .42);
        holder = lost ? o : f.to; holdT = rg(.5, 1.6); flight = null; if (lost) attackSaid = false;
      }
    }
  }
  const snapshot = () => ({ b: [ball.x, ball.y, ball.z], m: men.map(m => [m.x, m.y, m.ph, hypot(m.vx, m.vy), m.down > 0 ? 1 : 0]) });

  tv.update = (dt, watched = true) => {
    dt = min(dt, .1); bannerT -= dt; phaseT += dt;
    if (tv.live && !tv.over && (tv.phase === 'play' || tv.phase === 'foul')) { clock += dt * 90 / MATCH_SECONDS; tv.minute = min(90, floor(clock) + 1); }
    for (const m of men) m.down = max(0, m.down - dt);
    if (tv.phase === 'play') play(dt);
    else if (tv.phase === 'foul') { if (phaseT > 2) { tv.phase = 'play'; holdT = .3; } }
    else if (tv.phase === 'goal') { // they run to the corner together
      const t = scorer.t, cx = dir(t) * 46, cy = scorer.y >= 0 ? 28 : -28; for (const m of men) { const mine = m.t === t && m.i, tx = mine ? (m === scorer ? cx : scorer.x + sin(m.ph) * 2.5) : m.x, ty = mine ? (m === scorer ? cy : scorer.y + cos(m.ph) * 2.5) : m.y, dx = tx - m.x, dy = ty - m.y, l = hypot(dx, dy) || 1, v = min(7.5, l * 2); m.x += dx / l * v * dt; m.y += dy / l * v * dt; m.ph += v * dt * 2.2; }
      if (phaseT > 4) { tv.phase = 'replay'; phaseT = 0; replayAt = max(0, history.length - 66); } }
    else if (tv.phase === 'replay') { replayAt += dt * 15 * .55; if (replayAt >= history.length - 1) { kickoff(1 - scorer.t); emit('restart'); } }
    else if (tv.phase === 'break') { if (phaseT > 7) { if (tv.over) { tv.over = false; tv.live = false; emit('end'); kickoff(0); } else { kickoff(1); emit('kickoff'); } } }
    if (tv.phase !== 'replay') { rec += dt; if (rec > 1 / 15) { rec = 0; history.push(snapshot()); if (history.length > 80) history.shift(); } }
    if (tv.live && !tv.over && tv.phase === 'play' && holder) {
      if (!halfDone && clock >= 45) { halfDone = true; tv.phase = 'break'; phaseT = 0; emit('half'); }
      else if (clock >= 90) { tv.over = true; tv.phase = 'break'; phaseT = 0; emit('full'); }
    }
    if (!tv.live && tv.score[0] + tv.score[1] > 6) tv.score = [0, 0];
    acc += dt; if (watched && acc > 1 / 15) { camera(acc); acc = 0; draw(); texture.needsUpdate = true; }
    const e = events; events = []; return tv.live || e.some(x => x.type === 'end') ? e : [];
  };

  function camera(dt) {
    const rp = tv.phase === 'replay' && history[floor(replayAt)], bx = rp ? rp.b[0] : ball.x, want = tv.phase === 'goal' ? cl(scorer.x, -46, 46) : cl(bx, -40, 40), k = 1 - Math.exp(-dt * 2.6); camX += (want - camX) * k;
    zoom += ((tv.phase === 'replay' ? 1.75 : tv.phase === 'goal' ? 1.6 : abs(bx) > 30 ? 1.18 : 1) - zoom) * (1 - Math.exp(-dt * 2));
  }
  // pitch metres (x along, y away from the camera, z up) to the picture
  const F = 700, D = 80, CH = 22, HY = -28;
  let focus = 150;
  const P = (x, y, z = 0) => { const k = F / (D + y), sx = (x - camX) * k, sy = HY + (CH - z) * k; return [W / 2 + sx * zoom, focus + (sy - focus) * zoom, k * zoom]; };
  const line = pts => { g.beginPath(); pts.forEach(([x, y, z], i) => { const p = P(x, y, z); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.stroke(); };
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y, z], i) => { const p = P(x, y, z); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); g.fillStyle = fill; g.fill(); };
  function man(x, y, ph, v, down, m, keeper) {
    const [sx, sy, k] = P(x, y), h = 2.9 * k, t = TEAMS[m.t]; if (sx < -30 || sx > W + 30) return;
    g.fillStyle = 'rgba(0,0,0,.34)'; g.beginPath(); g.ellipse(sx + h * .14, sy, h * .3, h * .08, 0, 0, 7); g.fill();
    g.save(); g.translate(sx, sy); if (down) { g.translate(0, -h * .12); g.rotate(1.35); }
    const sw = sin(ph) * min(1, v / 5);
    g.lineCap = 'round'; g.strokeStyle = '#8d5a3e'; g.lineWidth = h * .09; g.beginPath(); g.moveTo(-h * .06, -h * .42); g.lineTo(-h * .06 + sw * h * .2, -abs(min(0, cos(ph))) * h * .1); g.moveTo(h * .06, -h * .42); g.lineTo(h * .06 - sw * h * .2, -abs(max(0, cos(ph))) * h * .1); g.stroke();
    g.fillStyle = keeper ? '#e3b62c' : t.shorts; g.fillRect(-h * .13, -h * .5, h * .26, h * .14);
    g.fillStyle = keeper ? '#2e8a4a' : t.col; g.fillRect(-h * .15, -h * .8, h * .3, h * .32); g.fillStyle = t.trim; g.fillRect(-h * .15, -h * .8, h * .3, h * .045);
    g.strokeStyle = keeper ? '#2e8a4a' : t.col; g.lineWidth = h * .075; g.beginPath(); g.moveTo(-h * .15, -h * .74); g.lineTo(-h * .24 - sw * h * .08, -h * .52); g.moveTo(h * .15, -h * .74); g.lineTo(h * .24 - sw * h * .08, -h * .52); g.stroke();
    g.fillStyle = '#9c6447'; g.beginPath(); g.arc(0, -h * .89, h * .095, 0, 7); g.fill(); g.fillStyle = '#1a120c'; g.beginPath(); g.arc(0, -h * .93, h * .09, PI, 0); g.fill(); g.restore();
  }
  function goalFrame(s) {
    const x = s * 52.5, back = s * 55.2; g.strokeStyle = 'rgba(235,240,245,.38)'; g.lineWidth = 1;
    for (let y = -3.66; y <= 3.7; y += .92) line([[x, y, 2.44], [back, y, 1.9], [back, y, 0]]); for (let z = 0; z <= 2; z += .48) line([[back, -3.66, z], [back, 3.66, z]]);
    g.strokeStyle = '#fff'; g.lineWidth = 2.6; line([[x, -3.66, 0], [x, -3.66, 2.44], [x, 3.66, 2.44], [x, 3.66, 0]]);
  }
  function draw() {
    const rp = tv.phase === 'replay' ? history[floor(replayAt)] : null, b = rp ? rp.b : [ball.x, ball.y, ball.z];
    focus = zoom > 1.01 ? cl(HY + CH * F / (D + b[1]), 110, 230) : 150;
    g.fillStyle = '#101720'; g.fillRect(0, 0, W, H);
    const far = P(0, 37)[1], sh = 130 * zoom, sw = 1024 * zoom, off = (((camX * F / (D + 46) * zoom) % sw) + sw) % sw;
    for (let x = -off; x < W; x += sw) g.drawImage(stand, x, far - sh - 6, sw + 1, sh);
    // grass, mown in bands
    g.fillStyle = '#2c7a33'; g.fillRect(0, far - 1, W, H - far + 1);
    for (let i = 0; i < 14; i++) if (i % 2) { const a = -52.5 + i * 7.5; poly([[a, -34], [a + 7.5, -34], [a + 7.5, 34], [a, 34]], '#358a3b'); }
    // boards
    for (let i = -5; i < 6; i++) { const x0 = i * 12, x1 = x0 + 11.8, [name, col] = ADS[(i + 10) % ADS.length]; poly([[x0, 37, 0], [x1, 37, 0], [x1, 37, 2.1], [x0, 37, 2.1]], col); const [sx, sy, k] = P(x0 + 5.9, 37, 1); if (sx > -60 && sx < W + 60) { g.fillStyle = '#fff'; g.font = `700 ${Math.round(k * 1.65)}px "Geeza Pro", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(name, sx, sy); } }
    g.strokeStyle = 'rgba(240,246,240,.85)'; g.lineWidth = 1.6;
    line([[-52.5, -34], [52.5, -34], [52.5, 34], [-52.5, 34], [-52.5, -34]]); line([[0, -34], [0, 34]]); line(Array.from({ length: 33 }, (_, i) => [cos(i / 32 * 2 * PI) * 9.15, sin(i / 32 * 2 * PI) * 9.15]));
    for (const s of [-1, 1]) { line([[s * 52.5, -20.15], [s * 36, -20.15], [s * 36, 20.15], [s * 52.5, 20.15]]); line([[s * 52.5, -9.16], [s * 47, -9.16], [s * 47, 9.16], [s * 52.5, 9.16]]); line(Array.from({ length: 13 }, (_, i) => { const a = -.93 + i / 12 * 1.86; return [s * (41.5 - cos(a) * 9.15), sin(a) * 9.15]; })); goalFrame(s); }
    // men and ball, far to near
    const items = men.map((m, i) => rp ? { x: rp.m[i][0], y: rp.m[i][1], ph: rp.m[i][2], v: rp.m[i][3], d: rp.m[i][4], m } : { x: m.x, y: m.y, ph: m.ph, v: tv.phase === 'goal' ? 6 : hypot(m.vx, m.vy), d: m.down > 0, m }); items.push({ x: b[0], y: b[1], z: b[2], ball: true }); items.sort((p, q) => q.y - p.y);
    for (const it of items) { if (!it.ball) { man(it.x, it.y, it.ph, it.v, it.d, it.m, it.m.i === 0); continue; }
      const [sx, sy] = P(it.x, it.y), [bx, by, k] = P(it.x, it.y, it.z + .35), r = max(2.2, .42 * k); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(sx, sy, r, r * .4, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); g.fillStyle = '#222'; g.beginPath(); g.arc(bx + r * .25 * cos(b[0]), by + r * .25 * sin(b[0]), r * .35, 0, 7); g.fill(); }
    // graphics
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, text = (t, x, y, size, c = '#fff', al = 'center') => { g.fillStyle = c; g.font = `700 ${size}px "Geeza Pro", system-ui, sans-serif`; g.textAlign = al; g.textBaseline = 'middle'; g.direction = /[؀-ۿ]/.test(t) ? 'rtl' : 'ltr'; g.fillText(t, x, y); };
    const min_ = tv.live || tv.over ? tv.minute : 74;
    box(14, 12, 300, 32, 'rgba(10,16,28,.88)'); box(14, 12, 8, 32, TEAMS[0].col); text(TEAMS[0].ar, 70, 28, 19); box(122, 12, 70, 32, '#f2c230'); text(tv.score[0] + ' - ' + tv.score[1], 157, 29, 21, '#111'); text(TEAMS[1].ar, 236, 28, 19); box(264, 12, 6, 32, TEAMS[1].col); text(min_ + "'", 292, 29, 17, '#9fe8ff');
    text('قناة الميدان', W - 22, 26, 17, '#fff', g.direction === 'rtl' ? 'start' : 'right');
    if (tv.live && tv.phase !== 'replay' && !tv.over) { g.fillStyle = '#e0282e'; g.beginPath(); g.arc(W - 126, 26, 5, 0, 7); g.fill(); text('مباشر', W - 154, 26, 14); }
    if (!tv.live && !tv.over) { box(14, H - 40, 250, 28, 'rgba(10,16,28,.85)'); text('ملخص الأسبوع', 139, H - 25, 16, '#f2c230'); }
    if (tv.phase === 'goal') { const s = 1 + .08 * sin(phaseT * 9); g.save(); g.translate(W / 2, H * .74); g.scale(s, s); box(-210, -40, 420, 80, 'rgba(200,36,42,.93)'); box(-210, 34, 420, 6, '#f2c230'); text('جوووووول!', 0, -6, 46); text(TEAMS[scorer.t].en.toUpperCase() + ' · ' + scorer.num, 0, 24, 14, '#ffe9a0'); g.restore(); }
    if (tv.phase === 'replay') { box(W - 180, H - 44, 166, 32, 'rgba(242,194,48,.95)'); text('إعادة · REPLAY', W - 97, H - 27, 16, '#111'); box(0, 0, W, 3, '#f2c230'); box(0, H - 3, W, 3, '#f2c230'); }
    if (tv.phase === 'break') { box(W / 2 - 170, H / 2 - 50, 340, 100, 'rgba(10,16,28,.92)'); text(tv.over ? 'نهاية المباراة' : 'بين الشوطين', W / 2, H / 2 - 16, 28, '#f2c230'); text(TEAMS[0].ar + '  ' + tv.score[0] + ' - ' + tv.score[1] + '  ' + TEAMS[1].ar, W / 2, H / 2 + 22, 22); }
    // the commentator's strip: what just happened, else his running talk
    if (tv.live && !tv.over && (tv.phase === 'play' || tv.phase === 'foul')) { const TALK = ['النسور بيبنوا الهجمة من ورا بمنتهى الهدوء', 'الموج قافل وسط الملعب تماماً', 'يا سلام على التمريرة يا سلام', 'الجماهير مولّعة الليلة دي', 'الدفاع لازم يصحصح شوية', 'ماتش للتاريخ يا سادة'];
      box(14, H - 42, W - 28, 30, 'rgba(10,16,28,.86)'); box(W - 110, H - 42, 96, 30, '#f2c230'); text('المعلّق', W - 62, H - 27, 16, '#111'); text(bannerT > 0 ? banner : TALK[floor(clock / 5) % TALK.length], (W - 110) / 2 + 7, H - 27, 16); }
    else if (bannerT > 0 && tv.phase !== 'goal' && tv.phase !== 'break') { box(W / 2 - 100, H - 46, 200, 30, 'rgba(10,16,28,.85)'); text(banner, W / 2, H - 30, 17); }
    // the tube's own look: faint lines
    g.fillStyle = 'rgba(0,0,0,.09)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  }
  tv.stop(); camera(1); draw(); texture.needsUpdate = true;
  return tv;
}
