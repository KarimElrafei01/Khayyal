// Who is at the ahwa and what each of them is doing: the regulars at the tables, the waiter, the charcoal boy, their shishas and the
// things in their hands, and on match night the whole street round the big screen.
import * as THREE from 'three';
const { sin, cos, PI, min, max, abs, atan2, hypot, floor, random } = Math, TAU = PI * 2, pick = a => a[random() * a.length | 0], rg = (a, b) => a + (b - a) * random(), wrap = a => atan2(sin(a), cos(a));
const BODY = { domino0: ['man_gala'], domino1: ['man_shirt'], tawla0: ['man_sweater'], tawla1: ['man_gala2'], smoker: ['man_gala', 'man_jacket', 'man_gala2', 'man_shirt', 'man_polo'], talker: ['man_polo', 'man_tee', 'man_gala', 'man_shirt'],
  paper: ['man_gala2'], sipper: ['man_sweater', 'man_gala'], stirrer: ['man_gala'], watcher: ['man_jacket'], girl: ['woman_tunic', 'woman_dress'], girl2: ['woman_dress'], lad: ['man_tee', 'teen'] };
const TALK = [['يا راجل؟ بالذمة؟', 'No way, really?'], ['الدنيا غليت أوي', 'Everything got so expensive'], ['والله ما حصل', 'I swear it never happened'], ['اسمع مني أنا', 'Listen to me'], ['الأهلي والزمالك إيه، النسور أهي اللي تتشاف', 'Forget the old clubs, the Eagles are the ones to watch'], ['هات لنا شاي يا ابني', 'Bring us tea, son'], ['الجو حلو النهارده', 'Lovely weather today']];

export function makeLife(env) {
  const { ctx, A, K, S, ROOM, DOOR, NASBA, SCREEN, SMOKE, smokeAt, say, KB } = env, root = new THREE.Group(); root.name = 'ahwa-life'; env.root.add(root);
  const people = [], tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();
  const std = o => new THREE.MeshStandardMaterial({ roughness: .5, ...o });

  // ---------- things held
  const glassM = std({ color: 0xffffff, transparent: true, opacity: .28, roughness: .05, depthWrite: false }), teaM = std({ color: 0x5a1203, transparent: true, opacity: .85, roughness: .1 }), steel = std({ color: 0xc9ccd0, metalness: .9, roughness: .3 });
  const gGlass = new THREE.CylinderGeometry(.029, .022, .095, 14, 1, true).translate(0, .048, 0), gTea = new THREE.CylinderGeometry(.0255, .021, .062, 14).translate(0, .033, 0);
  const glass = () => { const g = new THREE.Group(), a = new THREE.Mesh(gTea, teaM), b = new THREE.Mesh(gGlass, glassM); b.renderOrder = 3; g.add(a, b); g.visible = false; root.add(g); return g; };
  const paperTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#d9d2c0'; g.fillRect(0, 0, 256, 320); g.fillStyle = '#1c1a17'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = '700 38px "Geeza Pro", serif'; g.fillText('أخبار الميدان', 128, 40); g.fillRect(12, 52, 232, 3); g.font = '700 19px "Geeza Pro", serif'; g.fillText('النسور والموج.. قمة الليلة', 128, 80); g.fillStyle = '#8a8478'; g.fillRect(130, 92, 112, 76); g.fillStyle = '#3a362f'; for (let col = 0; col < 2; col++) for (let y = 184; y < 312; y += 7) g.fillRect(12 + col * 120, y, 108 - (y % 21), 3); for (let y = 96; y < 168; y += 7) g.fillRect(12, y, 108 - (y % 14), 3); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const paperM = std({ map: paperTex, side: THREE.DoubleSide, roughness: .95 });
  const newspaper = () => { const g = new THREE.Group(); for (const s of [-1, 1]) { const p = new THREE.PlaneGeometry(.2, .3, 4, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, -.02 * sin((a.getX(i) / .2 + .5) * PI)); p.computeVertexNormals(); const m = new THREE.Mesh(p, paperM); m.position.x = s * .097; m.rotation.y = -s * .3; g.add(m); } root.add(g); return g; };
  const trayOf = () => { const g = new THREE.Group(), pts = [[0, 0], [.17, 0], [.182, .022], [.172, .022], [.165, .006], [0, .006]].map(([x, y]) => new THREE.Vector2(x, y)); g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 28), steel));
    for (const [x, z] of [[-.06, -.03], [.06, .02], [-.01, .08]]) { const c = glass(); c.visible = true; c.position.set(x, .007, z); g.add(c); } root.add(g); return g; };

  // ---------- people
  function add(body, o) {
    const p = K.spawn(body, o); Object.assign(p, { role: o.role, seat: o.seat || null, seated: !!o.seat, t: rg(0, 9), next: rg(2, 8), home: { x: p.x, y: p.y, z: p.z, yaw: p.yaw }, lookT: 0, react: null, reactT: 0, delay: 0, wasU: 0 });
    people.push(p); return p;
  }
  const basic = p => ({ smoker: 'smoke', talker: 'talk', paper: 'paper', sipper: 'sip', stirrer: 'stir', watcher: 'watch2', girl: 'talk2', girl2: 'listen', lad: 'listen', domino0: 'think', domino1: 'think', tawla0: 'think', tawla1: 'think' })[p.role] || 'rest';
  const regulars = [], fwd = p => [sin(p.yaw), cos(p.yaw)];
  let seedB = 0;
  // where a man's shisha stands: beside his chair, on the side further from the table and the other chairs
  function standFor(s, t) { const rx = -cos(s.yaw), rz = sin(s.yaw), fx = sin(s.yaw), fz = cos(s.yaw), at = k => [s.x + rx * .48 * k + fx * .06, s.z + rz * .48 * k + fz * .06];
    const room = ([x, z]) => min(...A.tables.flatMap(o => [hypot(o.x - x, o.z - z) - .12, ...o.seats.filter(c => c !== s).map(c => hypot(c.x - x, c.z - z))])), k = room(at(1)) >= room(at(-1)) ? 1 : -1, [x, z] = at(k);
    return { x, z, side: k, yaw: atan2(s.x + fx * .2 - x, s.z + fz * .2 - z), hand: { x: s.x + rx * .2 * k + fx * .3, y: s.y + .82, z: s.z + rz * .2 * k + fz * .3 } }; }
  // what a hose must lie over or go round
  const hard = [...A.tables.map(t => t.kind === 'table-round' ? { x: t.x, z: t.z, y: t.y + .70, r: .30, t: .03 } : { x: t.x, z: t.z, y: t.y + .717, w: .62, d: .62, yaw: 0, t: .03 }), ...[...A.chairs, ...A.extra].map(c => ({ x: c.x, z: c.z, y: c.y + .46, w: .44, d: .46, yaw: c.yaw, t: .03 }))];
  S?.setObstacles?.(hard);
  const thighs = (x, y, z, yaw) => [-1, 1].map(k => { const ox = cos(yaw) * .1 * k, oz = -sin(yaw) * .1 * k; return { a: { x: x + ox, y: y + .56, z: z + oz }, b: { x: x + ox + sin(yaw) * .42, y: y + .55, z: z + oz + cos(yaw) * .42 }, r: .08 }; });
  for (const t of A.tables) for (const s of t.seats) {
    if (s.use === 'free' || s.use === 'spare') continue;
    const bodies = BODY[s.use] || BODY.talker, p = add(bodies[seedB++ % bodies.length], { x: s.x, y: s.y, z: s.z, yaw: s.yaw, seat: s, role: s.use, clip: 'rest' });
    p.table = t; s.who = p; regulars.push(p); p.play(basic(p), { fade: 0 }); p.hidden = !!t.match;
    const [fx, fz] = fwd(p), rx = -cos(p.yaw), rz = sin(p.yaw);
    if (s.use === 'smoker' && S) { const q = standFor(s, t); p.shx = q.x; p.shz = q.z; p.shisha = S.add({ x: q.x, y: s.y, z: q.z, yaw: q.yaw, variant: seedB % 4, hose: 'held', hand: q.hand }); p.shisha.setObstacles?.(thighs(s.x, s.y, s.z, s.yaw)); }
    if (s.use === 'sipper' || s.use === 'stirrer' || s.use === 'girl' || s.use === 'lad' || s.use === 'talker') { p.glass = glass(); }
    if (s.use === 'stirrer') { p.spoon = new THREE.Mesh(new THREE.CylinderGeometry(.0028, .0028, .12, 6), steel); root.add(p.spoon); }
    if (s.use === 'paper') p.paper = newspaper();
  }
  // a thin layer over all the tables, and a thicker patch round each man who smokes
  S?.addHaze({ x0: 14, x1: 33, z0: -98, z1: -90, y: KB });
  for (const p of regulars) if (p.shisha) S.addHaze({ x0: p.seat.x - .8, x1: p.seat.x + .8, z0: p.seat.z - .6, z1: p.seat.z + .6, y: p.seat.y });

  // ---------- the waiter and the charcoal boy
  const AISLE = -95.3, inRoom = z => z > ROOM.z0;
  const route = (x0, z0, x1, z1) => { const out = []; if (inRoom(z0)) out.push([DOOR.x, -92.3], [DOOR.x, -93.2]); const sx = inRoom(z0) ? DOOR.x : x0; if (!(inRoom(z0) && inRoom(z1))) out.push([sx, AISLE], [inRoom(z1) ? DOOR.x : x1, AISLE]); if (inRoom(z1)) out.push([DOOR.x, -93.2], [DOOR.x, -92.3]); out.push([x1, z1]); return out; };
  const walkStep = (p, dt, speed = 1.15) => { const q = p.path?.[0]; if (!q) return true; const dx = q[0] - p.x, dz = q[1] - p.z, d = hypot(dx, dz), step = speed * dt; if (d <= step) { p.x = q[0]; p.z = q[1]; p.path.shift(); return !p.path.length; } p.x += dx / d * step; p.z += dz / d * step; p.yaw += wrap(atan2(dx, dz) - p.yaw) * min(1, dt * 9); p.y = inRoom(p.z) ? KB + .012 : KB; return false; };
  // where to stand beside a table: a side no chair is on, the aisle side first
  const beside = t => { const toAisle = t.z > AISLE ? -1 : 1, tries = [[0, toAisle * .74], [.8, 0], [-.8, 0], [0, -toAisle * .74]]; const free = tries.find(([dx, dz]) => !t.seats.some(s => hypot(s.x - t.x - dx, s.z - t.z - dz) < .42)) || tries[0]; return [t.x + free[0], t.z + free[1]]; };
  const waiter = add('man_shirt', { x: DOOR.x, y: KB, z: -92.2, yaw: PI, role: 'waiter', clip: 'widle', top: 0xe8e4da }); waiter.seated = false; waiter.tray = trayOf(); waiter.jobs = []; waiter.state = 'idle'; waiter.wait = 5;
  const boy = add('teen', { x: ROOM.x1 - 1.1, y: KB, z: ROOM.z0 - .7, yaw: -PI / 2, role: 'boy', clip: 'idle', top: 0x3c3a36 }); boy.state = 'idle'; boy.wait = 9;
  const tongs = S?.makeTongs(); if (tongs) root.add(tongs);
  const HOME_W = [DOOR.x, -92.2];
  function serve(table, done, shout) { waiter.jobs.push({ table, done, shout }); waiter.wait = 0; }
  function waiterStep(dt) {
    const w = waiter; w.wait -= dt;
    if (w.jobs.length && w.job?.spot && w.state !== 'idle') { w.job = w.jobs.shift(); const [x, z] = beside(w.job.table); w.path = route(w.x, w.z, x, z); w.state = 'go'; if (w.job.shout) say(w, ...w.job.shout, 2.2); }
    if (w.state === 'idle' && match && !w.jobs.length && w.wait <= 0) { const x = rg(18, 29); w.job = { spot: [x, -99.1] }; w.path = [[DOOR.x, -92.3], [DOOR.x, -93.2], [DOOR.x, AISLE], [23.7, -99.1], [x, -99.1]]; w.state = 'go'; return; }
    if (w.state === 'idle') {
      w.play('widle'); if (w.jobs.length) { w.job = w.jobs.shift(); w.state = 'fetch'; w.wait = 1.4; if (w.job.shout) say(w, ...w.job.shout, 2.2); return; }
      if (w.wait <= 0) { const t = pick(A.tables.filter(t => t.id !== 'domino' && t.id !== 'tawla' && t.seats.some(s => s.who))); w.job = { table: t }; w.state = 'fetch'; w.wait = .3; }
    } else if (w.state === 'fetch') { w.play('widle'); w.yaw += wrap(0 - w.yaw) * min(1, dt * 6); if (w.wait <= 0) { const [x, z] = beside(w.job.table); w.path = route(w.x, w.z, x, z); w.state = 'go'; } }
    else if (w.state === 'go') { const v = w.job.done ? 1.7 : 1.15; w.play('wwalk', { rate: v / w.speed() }); w.rate = v / w.speed(); if (walkStep(w, dt, v)) { w.state = 'serve'; w.play('wserve', { phase: 0 }); w.faceT = w.job.table ? atan2(w.job.table.x - w.x, w.job.table.z - w.z) : 0; w.fired = false; } }
    else if (w.state === 'serve') { w.yaw += wrap(w.faceT - w.yaw) * min(1, dt * 8); if (!w.fired && w.u() > .5) { w.fired = true; if (w.job.done) w.job.done(); else if (random() < .5) say(w, 'اتفضّل يا باشا', 'Here you are, boss', 1.8); } if (w.done) { w.path = w.job.spot ? [[23.7, -99.1], [DOOR.x, AISLE], [DOOR.x, -93.2], [DOOR.x, -92.3], HOME_W.slice()] : route(w.x, w.z, ...HOME_W); w.state = 'back'; } }
    else if (w.state === 'back') { w.play('wwalk', { rate: 1.15 / w.speed() }); if (walkStep(w, dt)) { w.state = 'idle'; w.wait = rg(9, 18); w.yaw = PI; } }
  }
  function boyStep(dt) {
    const b = boy; b.wait -= dt;
    if (b.state === 'idle') { b.play('idle'); if (b.wait <= 0) { b.state = 'coals'; b.play('cbend', { phase: 0 }); b.faceT = atan2(ROOM.x1 - .55 - b.x, ROOM.z0 - .55 - b.z); } }
    else if (b.state === 'coals') { b.yaw += wrap(b.faceT - b.yaw) * min(1, dt * 8); if (b.done) { const smokers = regulars.filter(p => p.shisha && !p.react); b.to = pick(smokers); if (!b.to) { b.state = 'idle'; b.wait = 8; return; } const s = b.to.seat, t = b.to.table, side = s.z < t.z ? -.75 : .75; b.spot = [b.to.shx, b.to.shz]; b.path = route(b.x, b.z, b.to.shx + (b.to.shx < t.x ? -.45 : .45), b.to.shz + side * .25); b.state = 'go'; } }
    else if (b.state === 'go') { b.play('cwalk', { rate: 1.15 / b.speed() }); if (walkStep(b, dt)) { b.state = 'tend'; b.play('cbend', { phase: 0 }); b.faceT = atan2(b.spot[0] - b.x, b.spot[1] - b.z); if (random() < .5) say(b, 'فحم جديد يا ريس', 'Fresh coals, chief', 1.8); } }
    else if (b.state === 'tend') { b.yaw += wrap(b.faceT - b.yaw) * min(1, dt * 8); if (b.done) { b.path = route(b.x, b.z, ROOM.x1 - 1.1, ROOM.z0 - .7); b.state = 'back'; } }
    else if (b.state === 'back') { b.play('cwalk', { rate: 1.15 / b.speed() }); if (walkStep(b, dt)) { b.state = 'idle'; b.wait = rg(10, 22); } }
  }

  // ---------- match night
  const toScreen = (x, z) => atan2(SCREEN.x - x, SCREEN.z - z);
  const fans = [], KINDS = ['man_tee', 'man_shirt', 'man_polo', 'man_jacket', 'teen', 'man_gala', 'man_gala2', 'woman_tunic', 'woman_dress', 'man_sweater'], SHIRTS = [0xc0272d, 0xe8e2d6, 0x2f4a6b, 0x6d6a64, 0x3c5a44, 0xd9b06a, 0x8a3b2c, 0x20242c, 0x7d93a8, 0xb23037, 0xcfc7b4, 0x4a3a5a, 0x55714f];
  A.extra.forEach((c, i) => { if (i % 6 === 2) return; const p = add(KINDS[(i * 3) % KINDS.length], { x: c.x, y: c.y, z: c.z, yaw: c.yaw, seat: c, role: 'fan', clip: 'watch', top: SHIRTS[(i * 5 + 3) % SHIRTS.length] }); c.who = p; p.scarfed = i % 4 === 1; p.hidden = true; fans.push(p); });
  const STANDS = [[12.6, -97.2], [12.9, -98.3], [12.5, -99.4], [13.9, -99.7], [14.1, -98.6], [13.7, -97.6], [15.2, -99.2], [15.4, -100.15], [17.9, -100.2], [20.4, -100.15], [23.1, -100.2], [25.8, -100.15], [28.4, -100.2], [31.2, -100.1], [33.2, -99.6]];
  const ACT = ['flag', 'drum', 'folded', 'flare', 'idle', 'flag', 'folded', 'idle', 'drum', 'folded', 'flag', 'idle', 'flare', 'folded', 'idle'];
  STANDS.forEach(([x, z], i) => { const p = add(KINDS[(i * 7 + 1) % KINDS.length], { x, y: KB, z, yaw: toScreen(x, z), role: 'stander', clip: 'folded', top: SHIRTS[(i * 7 + 1) % SHIRTS.length] }); p.scarfed = i % 2 === 0; p.act = ACT[i]; p.hidden = true; fans.push(p); });
  // boys on the ground in front of the screen, and one man with his shoulder to the tree by the room
  for (const [i, [x, z]] of [[31.4, -98.5], [32.3, -98.0], [32.1, -99.25], [31.0, -99.45], [32.9, -98.85]].entries()) { const p = add(i % 2 ? 'teen' : 'man_tee', { x, y: KB, z, yaw: toScreen(x, z), role: 'floor', clip: 'floor', top: SHIRTS[(i * 3) % SHIRTS.length] }); p.low = true; p.scarfed = i === 1 || i === 4; p.hidden = true; fans.push(p); }
  { const p = add('man_jacket', { x: 24.9, y: KB, z: -94.17, yaw: toScreen(24.9, -94.17), role: 'leaner', clip: 'lean' }); p.hidden = true; fans.push(p); }
  // scarves in the two colours, round the neck with the ends hanging
  const scarfG = [new THREE.TorusGeometry(.082, .028, 7, 18).rotateX(PI / 2).scale(1, 1, 1.05), new THREE.BoxGeometry(.055, .26, .018).translate(.04, -.13, .095), new THREE.BoxGeometry(.055, .2, .018).translate(-.035, -.1, .1)];
  const scarfM = [std({ color: 0xc4262c, roughness: .95 }), std({ color: 0xeee8da, roughness: .95 })];
  for (const [i, p] of fans.entries()) if (p.scarfed) { const g = new THREE.Group(); scarfG.forEach((q, k) => g.add(new THREE.Mesh(q, scarfM[(i + (k === 2 ? 1 : 0)) % 2]))); g.visible = false; root.add(g); p.scarf = g; }
  // flags, drums, flares
  const flagTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#c4262c'; g.fillRect(0, 0, 256, 160); g.fillStyle = '#f4efe2'; g.fillRect(0, 56, 256, 48); g.fillStyle = '#c4262c'; g.beginPath(); g.moveTo(128, 62); g.lineTo(150, 74); g.lineTo(178, 66); g.lineTo(156, 90); g.lineTo(136, 84); g.lineTo(128, 100); g.lineTo(120, 84); g.lineTo(100, 90); g.lineTo(78, 66); g.lineTo(106, 74); g.closePath(); g.fill(); g.fillStyle = '#f4efe2'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = '700 34px "Geeza Pro", serif'; g.fillText('يا نسور', 128, 42); g.fillText('النصر', 128, 144); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const flagU = { t: { value: 0 } }, flagM = std({ map: flagTex, side: THREE.DoubleSide, roughness: .8, emissive: 0x301010 });
  flagM.onBeforeCompile = s => { s.uniforms.uT = flagU.t; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(position.x * 9. - uT * 7. + modelMatrix[3].x * 3.) * .09 * clamp(position.x, 0., 1.); transformed.y += sin(position.x * 6. - uT * 5.) * .03 * clamp(position.x, 0., 1.);'); };
  const flagG = new THREE.PlaneGeometry(.8, .5, 16, 4).translate(.4, .55, 0), poleG = new THREE.CylinderGeometry(.012, .012, 1.0, 6).translate(0, .3, 0), woodM = std({ color: 0x6a4424 });
  const tablaG = new THREE.LatheGeometry([[0, -.21], [.075, -.2], [.06, -.1], [.062, -.02], [.125, .1], [.14, .2]].map(([x, y]) => new THREE.Vector2(x, y)), 20), tablaM = std({ color: 0xb9b4aa, metalness: .7, roughness: .3, side: THREE.DoubleSide }), skinM = std({ color: 0xe8dcc0, roughness: .8 });
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,220,1)'); gr.addColorStop(.25, 'rgba(255,90,40,.8)'); gr.addColorStop(1, 'rgba(255,30,10,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const glowM = new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  for (const p of fans) if (p.role === 'stander') {
    if (p.act === 'flag') { const g = new THREE.Group(), f = new THREE.Mesh(flagG, flagM); g.add(new THREE.Mesh(poleG, woodM), f); g.visible = false; root.add(g); p.flag = g; }
    if (p.act === 'drum') { const g = new THREE.Group(), top = new THREE.Mesh(new THREE.CircleGeometry(.14, 20).rotateX(-PI / 2), skinM); top.position.y = .2; g.add(new THREE.Mesh(tablaG, tablaM), top); g.visible = false; root.add(g); p.drum = g; }
    if (p.act === 'flare') { const s = new THREE.Sprite(glowM); s.visible = false; root.add(s); p.flare = s; }
  }
  // red smoke of the flares: one cloud of soft points
  const NP = 220, pos = new Float32Array(NP * 3), age = new Float32Array(NP).fill(9), vel = new Float32Array(NP * 3), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('age', new THREE.BufferAttribute(age, 1));
  const puffs = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { H: { value: 600 } }, vertexShader: 'attribute float age; uniform float H; varying float a; void main() { a = age; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = a > 3.5 ? 0. : min(90., (.09 + a * .16) * H / -p.z); }',
    fragmentShader: 'varying float a; void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; vec3 c = mix(vec3(1., .25, .12), vec3(.5, .34, .34), smoothstep(0., 1.2, a)); gl_FragColor = vec4(c, (1. - d * d) * .3 * (1. - a / 3.5)); }' })); puffs.frustumCulled = false; puffs.visible = false; root.add(puffs); let pi = 0, pt = 0;

  let match = false, party = 0, partyTeam = 0, argueT = 0;
  function setMatch(on) {
    match = on; riseChair(); A.matchSet(on); party = 0;
    for (const p of fans) { p.hidden = !on; p.react = null; }
    for (const p of regulars) if (p.table.match) p.hidden = !on;
    for (const p of regulars) { const s = p.seat; if (p.table.hero) continue; s.yaw = on ? toScreen(s.x, s.z) : s.baseYaw; s.h?.set({ yaw: s.yaw }); p.shisha?.setObstacles?.(thighs(s.x, s.y, s.z, s.yaw)); p.yaw = s.yaw; p.react = null; p.x = s.x; p.z = s.z; p.play(on ? (p.shisha ? 'smoke' : random() < .5 ? 'watch' : 'watch2') : basic(p)); }
  }
  const watching = () => [...regulars.filter(p => !p.table.hero), ...fans];
  // the news runs through the crowd from the screen backwards, nobody moves at quite the same moment
  function reactAll(fn, spread = .5) { for (const p of watching()) { p.delay = hypot(p.x - SCREEN.x, p.z - SCREEN.z) * .045 * min(1, spread * 3) + random() * spread; const r = fn(p); p.pending = p.low ? { ...r, clip: r.up ? 'floorUp' : 'floor' } : p.role === 'leaner' ? { ...r, clip: r.up ? 'cheer' : 'lean' } : r; } }
  // one chair goes over when its owner leaps up
  let fallen = null;
  function dropChair() { const c = pick(A.extra.filter(c => c.who && c.h)); if (!c || fallen) return; const h = c.h, apply = h.apply, m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), X = new THREE.Vector3(1, 0, 0);
    fallen = { c, h, apply, t: 0 }; h.apply = () => { apply(); if (!h.ref) return; const a = -PI / 2 * min(1, fallen ? fallen.t * fallen.t * 7 : 1); q.setFromAxisAngle(UP, c.yaw).multiply(q2.setFromAxisAngle(X, a));
      v.set(0, 0, -.2).sub(tmp3.set(0, 0, -.2).applyAxisAngle(X, a)).applyAxisAngle(UP, c.yaw).add(tmp2.set(c.x - sin(c.yaw) * .1, c.y + .02 * sin(-a), c.z - cos(c.yaw) * .1)); m.compose(v, q, one); for (const [mesh, id] of h.ref) mesh.setMatrixAt(id, m); }; }
  function riseChair() { if (!fallen) return; const f = fallen; fallen = null; f.h.apply = f.apply; f.h.apply(); }
  const calm = p => p.low ? { clip: 'floor' } : p.role === 'leaner' ? { clip: 'lean' } : p.seated ? (p.shisha ? { clip: 'smoke' } : { clip: p.shisha ? 'smoke' : random() < .6 ? 'watch' : 'watch2' }) : { clip: p.act === 'idle' ? 'idle' : 'folded' };
  function onTv(e) {
    const chief = () => pick([...fans, ...regulars]);
    if (e.type === 'attack') { reactAll(p => ({ clip: p.seated ? 'watch' : 'idle', t: 3 }), .6); if (random() < .5) say(chief(), ...(e.team ? ['رجّع.. رجّع يا عم!', 'Get back, get back!'] : ['شوط! شوط!', 'Shoot! Shoot!']), 1.6); }
    else if (e.type === 'save' || e.type === 'miss') { reactAll(p => random() < .75 ? { clip: p.seated ? 'groan' : 'sgroan', t: 2.6 } : calm(p), .35); say(chief(), ...pick(e.team ? [['يا ساتر!', 'God save us!'], ['الحمد لله', 'Thank God']] : [['يااااه! دي كانت جون', 'Ohhh! That was a goal'], ['لأ لأ لأ!', 'No no no!'], ['حرام عليك يا ابني', 'Come on, son!']]), 2); }
    else if (e.type === 'foul') { reactAll(p => random() < .45 ? { clip: p.seated ? 'argue' : 'sargue', t: 2.4 } : calm(p)); say(chief(), ...pick([['يا حكم!', 'Ref!'], ['ده فاول يا حكم!', 'That is a foul, ref!'], ['الحكم ده محتاج نضارة', 'This ref needs glasses']]), 2.2); argueT = 1.2; }
    else if (e.type === 'goal') {
      partyTeam = e.team;
      if (e.team === 0) { party = 9; reactAll(p => ({ clip: p.role === 'stander' && (p.flag || p.drum || p.flare) ? p.act : p.seated ? (random() < .12 ? 'clapS' : random() < .5 ? 'jump' : 'cheer') : pick(['jump', 'jump', 'hug', 'cheer', 'clap']), t: rg(6.5, 9), up: true }), .45); say(chief(), 'جووووووول!', 'GOAAAAL!', 3); dropChair(); setTimeout(() => match && say(chief(), 'مبروك علينا يا رجالة', 'Congratulations to us, men', 2.5), 2600); stopCars(9); }
      else { reactAll(p => ({ clip: random() < .6 ? (p.seated ? 'groan' : 'sgroan') : (p.seated ? 'argue' : 'sargue'), t: rg(2.5, 4) })); say(chief(), ...pick([['إيه ده يا دفاع!', 'What kind of defence is that!'], ['نايمين؟!', 'Are you asleep?!']]), 2.5); }
    }
    else if (e.type === 'half') { reactAll(p => ({ clip: p.seated ? (p.shisha ? 'smoke' : 'talk') : 'stalk', t: 7 }), 1.5); say(waiter, 'حد عايز حاجة بين الشوطين؟', 'Anyone want something at half time?', 2.5); waiter.wait = 0; }
    else if (e.type === 'full') { const won = env.tv.score[0] > env.tv.score[1]; reactAll(p => ({ clip: won ? (p.act === 'flag' || p.act === 'drum' ? p.act : p.seated ? 'cheer' : 'jump') : (p.seated ? 'groan' : 'sargue'), t: 6, up: won }), 1); say(chief(), ...(won ? ['كسبنا!', 'We won!'] : env.tv.score[0] === env.tv.score[1] ? ['تعادل.. مش وحش', 'A draw.. not bad'] : ['معلش.. الجاية', 'Never mind, next time']), 3); if (won) stopCars(7); }
    else if (e.type === 'kickoff') say(chief(), 'يلا يا نسور!', 'Come on, Eagles!', 2);
  }
  // cars on the main road pull up and set their hazards flashing
  let blockT = 0, flashT = 0; const blocks = [];
  for (const x of [-4.4, -1.8, 1.8, 4.4]) for (const z of [-99, -91]) blocks.push({ x, z, y: 0, r: 1.2, vx: 0, vz: 0 });
  function stopCars(s) { blockT = s; flashT = 0; }
  function carsStep(dt) {
    const cars = ctx.city.parts.cars; if (!cars?.obstacles) return;
    const has = cars.obstacles.indexOf(blocks[0]) >= 0;
    if (blockT > 0) { blockT -= dt; if (!has) cars.obstacles.push(...blocks); if ((flashT -= dt) <= 0) { flashT = 2.6; cars.dynamic.forEach((c, i) => { if (abs(c.x) < 7 && c.z > -118 && c.z < -70 && c.h > .5) cars.bump?.(i, 9.5, 0); }); } }
    else if (has) for (const b of blocks) { const i = cars.obstacles.indexOf(b); if (i >= 0) cars.obstacles.splice(i, 1); }
  }

  // ---------- every frame
  const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  function props(p, d) {
    const near = d < 30 && !p.hidden;
    if (p.shisha && near && d < 18) { p.hand('R', tmp); p.lips(tmp2); tmp3.subVectors(tmp2, tmp).normalize(); p.shisha.setHose('held', { x: +tmp.x.toFixed(3), y: +tmp.y.toFixed(3), z: +tmp.z.toFixed(3), dx: +tmp3.x.toFixed(2), dy: +tmp3.y.toFixed(2), dz: +tmp3.z.toFixed(2) });
      if (p.clip === 'smoke') { const u = p.u(), k = smokeAt(u); p.shisha.draw(k.pull); if (p.wasU < SMOKE.out[0] && u >= SMOKE.out[0]) p.shisha.exhale({ x: tmp2.x + sin(p.yaw) * .04, y: tmp2.y, z: tmp2.z + cos(p.yaw) * .04, dx: sin(p.yaw), dy: -.12, dz: cos(p.yaw) }, rg(.7, 1)); p.wasU = u; } else p.shisha.draw(0); }
    if (p.glass) { const u = p.u(), held = near && d < 16 && (p.clip === 'sip' && u > .27 && u < .76), stir = p.clip === 'stir' && near;
      p.glass.visible = held || stir; p.seat.glassH?.hide(held || stir);
      if (held) { p.hand('R', tmp); p.glass.position.set(tmp.x, tmp.y - .05, tmp.z); const tilt = max(0, min(1, (u - .4) / .08, (.64 - u) / .08)); p.glass.rotation.set(-.8 * tilt * cos(p.yaw), 0, .8 * tilt * sin(p.yaw)); }
      else if (stir) { p.hand('L', tmp); p.glass.position.set(tmp.x + sin(p.yaw) * .03, p.table.top, tmp.z + cos(p.yaw) * .03); p.glass.rotation.set(0, 0, 0); } }
    if (p.spoon) { p.spoon.visible = near && d < 9 && p.clip === 'stir'; if (p.spoon.visible) { p.hand('R', tmp); p.glass.position.set(tmp.x, p.table.top, tmp.z); tmp2.copy(p.glass.position); p.spoon.position.set((tmp.x + tmp2.x) / 2 + .012 * cos(p.u() * TAU), p.table.top + .085, (tmp.z + tmp2.z) / 2 + .012 * sin(p.u() * TAU)); p.spoon.rotation.z = .25; } }
    if (p.paper) { p.paper.visible = near && p.clip === 'paper'; if (p.paper.visible) { p.hand('L', tmp); p.hand('R', tmp2); p.paper.position.addVectors(tmp, tmp2).multiplyScalar(.5); p.paper.position.y += .05; p.paper.rotation.set(0, p.yaw + PI, 0); p.paper.rotateX(-.25); } }
    if (p.scarf) { p.scarf.visible = near && d < 24; if (p.scarf.visible) { p.lips(tmp); p.scarf.position.set(tmp.x - sin(p.yaw) * .085, tmp.y - .115, tmp.z - cos(p.yaw) * .085); p.scarf.rotation.set(0, p.yaw, 0); } }
    if (p.flag) { p.flag.visible = near && !p.hidden; if (p.flag.visible) { p.hand('R', tmp); p.flag.position.copy(tmp); p.flag.rotation.set(0, p.yaw + PI / 2, p.clip === 'flag' ? .3 * sin(env.time * 3.9 + p.x) : .05); } }
    if (p.drum) { p.drum.visible = near && p.clip === 'drum'; if (p.drum.visible) { p.drum.position.set(p.x + sin(p.yaw) * .3, p.y + .93, p.z + cos(p.yaw) * .3); p.drum.rotation.set(.25 * cos(p.yaw), 0, -.25 * sin(p.yaw)); } }
    if (p.flare) { const on = near && p.clip === 'flare'; p.flare.visible = on; if (on) { p.hand('R', tmp); p.flare.position.set(tmp.x, tmp.y + .14, tmp.z); p.flare.scale.setScalar(.45 + .2 * random()); if ((pt += 1) % 2 === 0) { pi = (pi + 1) % NP; pos.set([tmp.x, tmp.y + .15, tmp.z], pi * 3); vel.set([rg(-.15, .15), rg(.5, .9), rg(-.15, .15)], pi * 3); age[pi] = 0; } } }
  }
  function update(dt, time, hero, heroD) {
    env.time = time; flagU.t.value = time; party -= dt;
    waiterStep(dt); boyStep(dt);
    const sitting = env.heroSeat();
    for (const p of people) {
      if (p.hidden) { if (p.glass) p.glass.visible = false; if (p.spoon) p.spoon.visible = false; if (p.paper) p.paper.visible = false; if (p.scarf) p.scarf.visible = false; if (p.flag) p.flag.visible = false; if (p.drum) p.drum.visible = false; if (p.flare) p.flare.visible = false; continue; }
      if (fallen && p === fallen.c.who && !p.react && !p.pending) riseChair();
      if (p.pending && (p.delay -= dt) <= 0) { const r = p.pending; p.pending = null; p.react = r; p.reactT = r.t ?? 1e9; p.play(r.clip, { fade: .28, restart: true }); if (p.seat && p.role !== 'stander') { const s = p.seat, up = r.up && (r.clip === 'jump' || r.clip === 'cheer' || r.clip === 'hug' || r.clip === 'clap'), f = up ? .16 : 0; p.x = s.x + sin(p.yaw) * f; p.z = s.z + cos(p.yaw) * f; p.seated = !up; } }
      if (p.react && (p.reactT -= dt) <= 0) { p.react = null; if (p.seat) { p.x = p.seat.x; p.z = p.seat.z; p.seated = true; } const c = match ? calm(p) : { clip: basic(p) }; p.play(c.clip, { fade: .45 }); }
      // the ordinary goings-on
      if (!match && !p.react && (p.role === 'talker' || p.role === 'girl' || p.role === 'girl2' || p.role === 'lad') && (p.next -= dt) <= 0) { p.next = rg(6, 13); p.play(pick(p.role === 'talker' ? ['talk', 'talk', 'listen', 'talk2', 'sip'] : ['talk2', 'listen', 'sip', 'talk']), { fade: .5 }); if (heroD < 9 && random() < .16 && (p.clip === 'talk' || p.clip === 'talk2')) say(p, ...pick(TALK), 2.6); }
      // heads: to the screen during the match, to him when he comes close, to each other otherwise
      if (p.lookT > 0) { p.lookT -= dt; p.gaze = hero; }
      else if (match && p.role !== 'waiter' && p.role !== 'boy' && !p.table?.hero) p.gaze = { x: SCREEN.x, y: 2.8, z: SCREEN.z };
      else p.gaze = hypot(p.x - hero.x, p.z - hero.z) < 1.9 && !sitting && p.role !== 'paper' && !p.table?.hero ? hero : null;
      props(p, hypot(p.x - hero.x, p.z - hero.z));
    }
    if (tongs) { boy.hand('R', tmp); tongs.position.copy(tmp); tongs.rotation.set(boy.clip === 'cbend' ? .9 : .5, boy.yaw, 0, 'YXZ'); tongs.visible = heroD < 30; }
    waiter.hand('R', tmp); waiter.tray.position.set(tmp.x, tmp.y + .025, tmp.z); waiter.tray.visible = heroD < 40;
    let live = 0; for (let i = 0; i < NP; i++) if (age[i] < 3.5) { age[i] += dt; live++; for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt; vel[i * 3] += .12 * dt; vel[i * 3 + 1] *= 1 - dt * .4; }
    puffs.visible = live > 0; if (live) { pg.attributes.position.needsUpdate = pg.attributes.age.needsUpdate = true; puffs.material.uniforms.H.value = ctx.R.domElement.height; }
    carsStep(dt);
    if (fallen && fallen.t < 1) { fallen.t += dt; fallen.h.apply(); }
  }
  return { standFor, thighs, root, people, regulars, fans, waiter, boy, add, serve, setMatch, onTv, update, glass, basic, carsStep, get match() { return match; }, get party() { return party > 0 && partyTeam === 0 ? party : 0; }, stopCars };
}
