// The four rooms. Looks follow the university's own public photos where there are any (physics demonstration lab: cream walls,
// pale tiles, long beech benches on steel frames, glass-door cabinets, square white columns; library: white walls, ribbon
// windows, ceiling panels). No public photo of a lecture hall or a computer lab was found: those two follow usual Egyptian
// university rooms.
import * as THREE from 'three';
import { rbox, tube, rnd, cl } from './kit.js';
const { min, max, PI, sin, cos } = Math;
const INSET = .36;

const AR = '"Segoe UI", Tahoma, Arial';
const plate = (M, key, ar, en, w = 768, h = 192, bg = '#23364f') => M.picture(key, w, h, g => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = '#e0a521'; g.fillRect(0, h - 14, w, 14);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  g.direction = 'rtl'; g.font = `bold ${h * .36}px ${AR}`; g.fillText(ar, w / 2, h * .28, w - 30);
  g.direction = 'ltr'; g.font = `600 ${h * .26}px Arial`; g.fillText(en, w / 2, h * .68, w - 30); });

// ---- the shell every room shares: floor, inner walls with a door opening in the front one, skirting, ceiling with panels
function shell(B, M, K, door, { panels = 3.2, noFloor = false, skip = {} } = {}) {
  const { F, ceil } = B, { x0, x1, z0, z1 } = K, W = x1 - x0, D = z1 - z0, H = ceil - F, dx0 = door.x - door.w / 2, dx1 = door.x + door.w / 2, dh = F + door.h;
  B.walls.push({ x0, x1, z0, z1 });
  if (!noFloor) B.plane(M.floor, (x0 + x1) / 2, F + .012, (z0 + z1) / 2, W, D, 'up');
  // the way in: the floor runs out to the face of the building, with a steel threshold
  B.plane(M.floor, door.x, F + .013, z0 - INSET / 2, door.w, INSET, 'up');
  B.box(M.steel, dx0, dx1, F, F + .022, z0 - INSET, z0 - INSET + .07);
  B.plane(M.wall, (x0 + x1) / 2, F + H / 2, z1, W, H, '-z');
  if (!skip.west) B.plane(M.wall, x0, F + H / 2, (z0 + z1) / 2, D, H, '+x');
  if (!skip.east) B.plane(M.wall, x1, F + H / 2, (z0 + z1) / 2, D, H, '-x');
  B.plane(M.wall, (x0 + dx0) / 2, F + H / 2, z0, dx0 - x0, H, '+z');
  B.plane(M.wall, (dx1 + x1) / 2, F + H / 2, z0, x1 - dx1, H, '+z');
  B.plane(M.wall, door.x, (dh + ceil) / 2, z0, door.w, ceil - dh, '+z');
  // jambs, lintel and frame
  B.plane(M.wall, dx0, (F + dh) / 2, z0 - INSET / 2, INSET, dh - F, '+x'); B.plane(M.wall, dx1, (F + dh) / 2, z0 - INSET / 2, INSET, dh - F, '-x');
  B.plane(M.wall, door.x, dh, z0 - INSET / 2, door.w, INSET, 'down');
  for (const x of [dx0, dx1]) B.box(M.frame, x - .05, x + .05, F, dh + .08, z0 - .05, z0 + .035, .012);
  B.box(M.frame, dx0, dx1, dh, dh + .09, z0 - .05, z0 + .035, .012);
  // skirting
  const sk = (a, b, c, d) => B.box(M.frame, a, b, F, F + .1, c, d);
  sk(x0, x1, z1 - .025, z1); if (!skip.west) sk(x0, x0 + .025, z0, z1); if (!skip.east) sk(x1 - .025, x1, z0, z1); sk(x0, dx0, z0, z0 + .025); sk(dx1, x1, z0, z0 + .025);
  // ceiling and its light panels
  B.plane(M.ceil, (x0 + x1) / 2, ceil, (z0 + z1) / 2, W, D, 'down', { cut: .5 });
  const nx = max(1, Math.round(W / panels)), nz = max(1, Math.round(D / 2.9));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + (i + .5) * W / nx, z = z0 + (j + .5) * D / nz;
    B.box(M.white, x - .66, x + .66, ceil - .05, ceil - .002, z - .34, z + .34, .012);
    B.plane(M.lamp, x, ceil - .052, z, 1.2, .6, 'down', { cut: 1.3 });
  }
}

// split air conditioner on a wall; dir is the way it blows
function ac(B, M, x, y, z, dir) {
  const [ax, az] = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[dir], w = 1.1, d = .24;
  const X = ax ? [x, x + ax * d] : [x - w / 2, x + w / 2], Z = az ? [z, z + az * d] : [z - w / 2, z + w / 2];
  B.box(M.white, min(...X), max(...X), y, y + .34, min(...Z), max(...Z), .07);
  for (let i = 0; i < 2; i++) B.box(M.black, min(...X) + (ax ? d * .5 : .06), max(...X) - (ax ? -.0 : .06), y + .035 + i * .035, y + .05 + i * .035, min(...Z) + (az ? d * .5 : .06), max(...Z) - (az ? 0 : .06));
  B.box(M.green, x + (ax ? ax * (d + .001) - .004 : .38), x + (ax ? ax * (d + .001) + .004 : .41), y + .2, y + .23, z + (az ? az * (d + .001) - .004 : .38), z + (az ? az * (d + .001) + .004 : .41));
}
// window with a white frame on a side wall, daylight behind
function windows(B, M, x, dir, zs, y0, y1, w = 1.5) {
  const s = dir === '+x' ? 1 : -1;
  for (const z of zs) {
    B.sign(M.day, x + s * .012, (y0 + y1) / 2, z, w, y1 - y0, dir);
    const bar = (za, zb, ya, yb, d = .07) => B.box(M.white, min(x, x + s * d), max(x, x + s * d), ya, yb, za, zb, .008);
    bar(z - w / 2 - .05, z + w / 2 + .05, y0 - .06, y0, .14); bar(z - w / 2 - .05, z + w / 2 + .05, y1, y1 + .06);
    for (const zz of [z - w / 2, z, z + w / 2]) bar(zz - .028, zz + .028, y0, y1, .045);
    bar(z - w / 2, z + w / 2, y1 - (y1 - y0) * .32, y1 - (y1 - y0) * .32 + .04, .045);
  }
}
function column(B, M, x, z, r = .24) {
  B.box(M.wall, x - r, x + r, B.F, B.ceil, z - r, z + r, .02); B.box(M.frame, x - r - .02, x + r + .02, B.F, B.F + .12, z - r - .02, z + r + .02, .01);
  B.solid(x - r, x + r, 0, B.ceil, z - r, z + r); B.blockers.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r }); B.under(x - r, x + r, z - r, z + r, B.ceil - .1, .3);
}
function plant(B, M, x, z) {
  const F = B.F; B.cyl(M.terra, x, F + .25, z, .26, .2, .5, 18); B.cyl(M.soil, x, F + .5, z, .235, .235, .02, 18);
  B.cyl(M.soil, x, F + .8, z, .025, .04, .6, 8);
  for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, h = .7 + rnd() * .85, r = sin((h - .7) / .9 * PI) * .34 + .06, rr = r * (.35 + rnd() * .65);
    const g = new THREE.SphereGeometry(.1, 6, 4); g.scale(1, .16, .45); g.rotateZ(rnd() * .9 - .45); g.rotateY(-a); g.translate(x + cos(a) * rr, F + h, z + sin(a) * rr); B.add(M.green, g); }
  B.solid(x - .28, x + .28, 0, F + .5, z - .28, z + .28); B.under(x - .24, x + .24, z - .24, z + .24, F + .5, .45);
}
function whiteboard(B, M, key, x, y, z, w, h, dir, lines) {
  const s = dir === '+z' ? 1 : -1;
  B.box(M.steel, x - w / 2 - .05, x + w / 2 + .05, y - h / 2 - .05, y + h / 2 + .05, min(z, z + s * .03), max(z, z + s * .03), .008);
  B.sign(M.picture(key, 1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = '#f7f8f8'; g.fillRect(0, 0, W, H); g.lineWidth = 4; g.lineCap = 'round'; lines(g, W, H); }, { rough: .18 }), x, y, z + s * .033, w, h, dir);
  B.box(M.steel, x - w / 2, x + w / 2, y - h / 2 - .08, y - h / 2 - .05, min(z, z + s * .1), max(z, z + s * .1), .006);
  for (const [i, m] of [[0, M.red], [1, M.blue], [2, M.black]]) B.box(m, x - .3 + i * .18, x - .18 + i * .18, y - h / 2 - .05, y - h / 2 - .02, z + s * .05 - .012, z + s * .05 + .012, .01);
}
const scribble = (title, rows) => (g, W, H) => {
  g.fillStyle = '#1c3f8f'; g.font = 'bold 44px "Segoe Print", cursive'; g.fillText(title, 40, 70); g.fillRect(40, 86, W * .36, 4);
  g.font = '32px "Segoe Print", cursive'; rows.forEach((r, i) => { g.fillStyle = i % 3 === 2 ? '#a8261e' : '#20242a'; g.fillText(r, 50, 140 + i * 52); });
  g.strokeStyle = '#20242a'; g.beginPath(); g.moveTo(W * .62, H * .78); g.lineTo(W * .62, H * .2); g.moveTo(W * .62, H * .78); g.lineTo(W * .95, H * .78); g.stroke();
  g.strokeStyle = '#a8261e'; g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60; g.lineTo(W * (.62 + u * .31), H * (.78 - .5 * (1 - Math.exp(-u * 4)) - .04 * sin(u * 25) * Math.exp(-u * 3))); } g.stroke();
};
// a door that stays shut (to rooms not built), on a wall facing dir
function shutDoor(B, M, x, z, dir, n) {
  const F = B.F, s = dir === '+z' ? 1 : -1, zz = (a, b) => [min(z + s * a, z + s * b), max(z + s * a, z + s * b)];
  B.box(M.frame, x - .58, x + .58, F, F + 2.36, ...zz(0, .03), .006); B.box(M.walnut, x - .5, x + .5, F, F + 2.27, ...zz(.03, .06), .01);
  B.box(M.glass, x - .34, x - .1, F + 1.2, F + 1.95, ...zz(.06, .068)); B.cyl(M.steel, x + .38, F + 1.05, z + s * .09, .022, .022, .14, 8, 0, PI / 2);
  B.sign(M.picture('room' + n, 256, 128, g => { g.fillStyle = '#23364f'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 60px Arial'; g.fillText(n, 128, 84); }), x + .85, F + 1.65, z + s * .012, .34, .17, dir);
}

// ====================================================== entrance lobby and corridor
function lobby(B, M, K, door) {
  const { F, ceil } = B, { x0, x1, z0, z1 } = K, ca = 151.2, cb = 154.8, cx = 312.4;
  shell(B, M, K, door, { panels: 3.4 });
  // the corridor runs west: what lies either side of it is closed off
  for (const [a, b, face, dir] of [[z0, ca, ca, '+z'], [cb, z1, cb, '-z']]) {
    B.plane(M.wall, (x0 + cx) / 2, (F + ceil) / 2, face, cx - x0, ceil - F, dir);
    B.plane(M.wall, cx, (F + ceil) / 2, (a + b) / 2, b - a, ceil - F, '+x');
    B.box(M.frame, x0, cx, F, F + .1, face - .025, face + .025);
    B.solid(x0 - .3, cx, 0, ceil, a, b);
  }
  B.walls.unshift({ x0, x1: cx - .01, z0: ca, z1: cb });
  [306.6, 310.2].forEach((x, i) => { shutDoor(B, M, x, ca, '+z', 'C' + (101 + i * 2)); shutDoor(B, M, x, cb, '-z', 'C' + (102 + i * 2)); });
  windows(B, M, x0, '+x', [153], F + .9, F + 3.2, 2.2);
  B.sign(plate(M, 'corr', 'المعامل والمكاتب', 'Labs and offices ←'), cx + .012, F + 3.5, ca - .9, 1.9, .48, '+x');
  // reception desk, facing the door
  const rx0 = 323.6, rx1 = 327.2, rz = 154.4;
  B.box(M.walnut, rx0, rx1, F, F + 1.04, rz, rz + .16, .02); B.box(M.walnut, rx0, rx0 + .16, F, F + 1.04, rz + .16, rz + .9, .02); B.box(M.walnut, rx1 - .16, rx1, F, F + 1.04, rz + .16, rz + .9, .02);
  B.box(M.white, rx0 - .08, rx1 + .08, F + 1.04, F + 1.1, rz - .14, rz + .28, .02); B.box(M.beech, rx0 + .16, rx1 - .16, F + .72, F + .76, rz + .16, rz + .8, .01);
  for (let i = 0; i < 16; i++) B.box(M.beech, rx0 + .1 + i * .22, rx0 + .2 + i * .22, F + .1, F + .98, rz - .03, rz, .008);
  B.sign(plate(M, 'info', 'الاستقبال', 'Information'), 325.4, F + 2.62, z1 - .012, 2.2, .55, '-z');
  B.box(M.black, 324.3, 324.86, F + .86, F + 1.24, rz + .5, rz + .54, .01); B.box(M.black, 324.54, 324.62, F + .76, F + .9, rz + .5, rz + .56);
  B.solid(rx0, rx1, 0, F + 1.08, rz - .1, rz + .9); B.under(rx0, rx1, rz, rz + .9, F + 1.04);
  // the university's name on the back wall
  B.box(M.accent, 313.4, 322.6, F + 1.75, F + 3.55, z1 - .05, z1, .01);
  B.sign(M.picture('uni', 2048, 400, (g, w, h) => { g.fillStyle = '#2f4d78'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    g.direction = 'rtl'; g.font = `bold 170px ${AR}`; g.fillText('الجامعة الألمانية بالقاهرة', w / 2, 130); g.direction = 'ltr'; g.font = '600 110px Arial'; g.fillText('German University in Cairo', w / 2, 300); g.fillStyle = '#e0a521'; g.fillRect(w * .3, 222, w * .4, 9); }), 318, F + 2.65, z1 - .062, 9, 1.76, '-z');
  // notice board and directory
  const board = (x, key) => { B.box(M.beech, x - .96, x + .96, F + .95, F + 2.35, z0, z0 + .04, .01);
    B.sign(M.picture(key, 768, 544, (g, w, h) => { g.fillStyle = '#b98d5c'; g.fillRect(0, 0, w, h); speckle(g, w, h);
      const heads = ['جدول المحاضرات', 'Exams schedule', 'النشاط الطلابي', 'Lab groups', 'إعلان هام', 'Sports day', 'Library hours', 'رحلة الأقصر'];
      for (let i = 0; i < 8; i++) { const px = 24 + (i % 4) * 186 + rnd() * 14, py = 26 + (i >> 2) * 262 + rnd() * 16; g.fillStyle = ['#fff', '#fdf3c4', '#dceafc', '#ffe1dc'][i % 4]; g.fillRect(px, py, 160, 224); g.fillStyle = '#23364f'; g.font = `bold 21px ${AR}`; g.textAlign = 'center'; g.fillText(heads[i], px + 80, py + 34, 150); g.fillStyle = '#8b9096'; for (let k = 0; k < 9; k++) g.fillRect(px + 14, py + 56 + k * 17, 70 + rnd() * 62, 5); g.fillStyle = '#c4202a'; g.beginPath(); g.arc(px + 80, py + 8, 6, 0, 7); g.fill(); } }), x, F + 1.65, z0 + .052, 1.8, 1.28, '+z'); };
  board(315.6, 'board1'); board(324.6, 'board2');
  B.sign(M.picture('dir', 512, 640, (g, w, h) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#23364f'; g.fillRect(0, 0, w, 96); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `bold 46px ${AR}`; g.fillText('دليل المبنى  Directory', w / 2, 66, w - 20);
    [['قاعة المحاضرات', 'Lecture hall'], ['معمل الحاسب', 'Computer lab'], ['معمل الفيزياء', 'Physics lab'], ['المكتبة', 'Library'], ['العيادة', 'Clinic']].forEach(([a, e], i) => { g.fillStyle = '#23364f'; g.direction = 'rtl'; g.textAlign = 'right'; g.font = `bold 38px ${AR}`; g.fillText(a, w - 30, 160 + i * 98); g.direction = 'ltr'; g.textAlign = 'left'; g.font = '30px Arial'; g.fillText(e, 30, 196 + i * 98); g.fillStyle = '#c9c4ba'; g.fillRect(24, 218 + i * 98, w - 48, 3); }); }), x1 - .012, F + 1.75, 151.4, 1.2, 1.5, '-x');
  for (const x of [316.2, 323.2]) column(B, M, x, 152.6);
  // benches under the name, and planters
  for (const x of [314.9, 318, 321.1]) {
    for (let i = 0; i < 4; i++) B.box(M.beech, x - 1.1, x + 1.1, F + .43, F + .47, z1 - .72 + i * .13, z1 - .62 + i * .13, .012);
    for (const s of [-.95, .95]) B.box(M.frame, x + s - .03, x + s + .03, F, F + .43, z1 - .7, z1 - .24, .008);
    B.solid(x - 1.1, x + 1.1, 0, F + .46, z1 - .72, z1 - .2); B.under(x - 1.1, x + 1.1, z1 - .7, z1 - .2, F + .46, .32);
  }
  for (const [x, z] of [[312.75, 157.3], [x1 - .4, 157.3], [x1 - .4, z0 + .45], [312.75, z0 + .45]]) plant(B, M, x, z);
  ac(B, M, x1, F + 3.3, 155.5, '-x'); ac(B, M, 328, F + 3.4, z0, '+z');
  // glazing high up on the east wall
  windows(B, M, x1, '-x', [154.4, 156.3], F + 1.0, F + 3.1);
  const people = [{ x: 314.3, z: z1 - .45, yaw: PI, clip: 'sit' }, { x: 317.4, z: z1 - .45, yaw: PI, clip: 'sit' }, { x: 325.3, z: 154.9, yaw: PI, clip: 'idle' }, { x: 314.6, z: 150.4, yaw: PI / 2, clip: 'idle' }, { x: 315.6, z: 150.5, yaw: -PI / 2, clip: 'idle' }];
  return { people, cam: [{ when: x => x < cx + .3, x0, x1, z0: ca, z1: cb }] };
}
function speckle(g, w, h) { for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(60,35,10,${rnd() * .35})`; g.fillRect(rnd() * w, rnd() * h, 3, 3); } }

// ====================================================== tiered lecture hall
function hall(B, M, K, door) {
  const { F, ceil } = B, { x0, x1, z0, z1 } = K, ax0 = door.x - 1.05, ax1 = door.x + 1.05, start = 171.55, depth = (z1 - start) / 6, rise = .28;
  shell(B, M, K, door, { panels: 3 });
  const people = [], chairs = [], seats = [[ax0 - x0, x0 + .1, ax0 - .08], [x1 - ax1, ax1 + .08, x1 - .1]];
  for (let k = 0; k < 6; k++) {
    const za = start + k * depth, zb = k === 5 ? z1 : za + depth, y = F + k * rise;
    if (k) {
      B.plane(M.floor, (x0 + x1) / 2, y + .012, (za + zb) / 2, x1 - x0, zb - za, 'up');
      B.plane(M.walnut, (x0 + x1) / 2, y - rise / 2, za, x1 - x0, rise, '-z');
      B.box(M.yellow, ax0, ax1, y + .006, y + .02, za - .012, za + .06);
      B.solid(x0, x1, 0, y, za, zb);
    }
    // continuous writing top, modesty panel and steel legs, then tip-up chairs behind it
    for (const [, a, b] of seats) {
      B.box(M.beech, a, b, y + .735, y + .77, za + .14, za + .56, .014);
      B.box(M.walnut, a, b, y + .28, y + .7, za + .15, za + .18, .006);
      for (let x = a + .1; x < b; x += (b - a - .2) / 4 - .001) B.box(M.frame, x - .03, x + .03, y, y + .735, za + .2, za + .28, .008);
      const n = Math.floor((b - a) / .64), pad = (b - a - n * .64) / 2;
      for (let i = 0; i < n; i++) { const x = a + pad + .32 + i * .64; chairs.push({ x, y, z: za + .9, yaw: PI });
        if (rnd() < (k < 4 ? .2 : .08)) people.push({ x, y: y - .02, z: za + .86, yaw: PI, clip: 'sit' });
        else if (rnd() < .18) B.box(rnd() < .5 ? M.black : M.white, x - .15, x + .15, y + .77, y + .785, za + .26, za + .48, .006); }
      B.solid(a - .1, b + .1, 0, y + .775, za + .14, min(zb, za + 1.12));
      B.under(a, b, za + .14, za + 1.05, y + .73, .34, y);
    }
    for (const x of [ax0 - .08, ax1 + .08]) B.box(M.walnut, x - .03, x + .03, y, y + .8, za + .12, za + .58, .012);
  }
  B.many([[M.blue, rbox(.48, .075, .4, 0, .45, .02, .03)], [M.blue, rbox(.48, .46, .07, 0, .78, -.2, .03, -.12)], [M.frame, rbox(.05, .5, .06, -.27, .25, -.1)], [M.frame, rbox(.05, .5, .06, .27, .25, -.1)],
    [M.black, rbox(.055, .045, .34, -.27, .63, -.02)], [M.black, rbox(.055, .045, .34, .27, .63, -.02)], [M.frame, rbox(.16, .03, .22, -.27, .015, -.1)], [M.frame, rbox(.16, .03, .22, .27, .015, -.1)]], chairs, 'hall-chair');
  // front wall: projector screen on one side of the door, whiteboard on the other
  const sx = (x0 + door.x - door.w / 2) / 2;
  B.box(M.black, sx - 2.3, sx + 2.3, F + 1.05, F + 3.62, z0, z0 + .04, .008); B.cyl(M.white, sx, F + 3.68, z0 + .09, .06, .06, 4.7, 12, 0, PI / 2);
  B.sign(M.picture('slide', 1024, 576, (g, w, h) => { g.fillStyle = '#f4f7fb'; g.fillRect(0, 0, w, h); g.fillStyle = '#23364f'; g.fillRect(0, 0, w, 110); g.fillStyle = '#fff'; g.font = 'bold 54px Arial'; g.fillText('Lecture 7: Control Systems', 40, 74);
    g.fillStyle = '#20242a'; g.font = '34px Arial'; ['Open loop and closed loop', 'Transfer function  G(s) / (1 + G(s)H(s))', 'Poles, zeros and stability', 'Tuning a PID controller'].forEach((t, i) => g.fillText('• ' + t, 50, 190 + i * 56));
    g.strokeStyle = '#23364f'; g.lineWidth = 5; const bx = (x, t) => { g.strokeRect(x, 440, 150, 76); g.fillStyle = '#20242a'; g.fillText(t, x + 40, 490); }; bx(170, 'PID'); bx(420, 'Plant'); bx(670, 'H(s)');
    for (const [a, b] of [[60, 170], [320, 420], [570, 670], [820, 940]]) { g.beginPath(); g.moveTo(a, 478); g.lineTo(b, 478); g.lineTo(b - 16, 468); g.stroke(); } }, { glow: true }), sx, F + 2.33, z0 + .045, 4.4, 2.42, '+z');
  const wx = (door.x + door.w / 2 + x1) / 2;
  whiteboard(B, M, 'wb-hall', wx, F + 2.0, z0, 4.4, 1.5, '+z', scribble('Feedback', ['e(t) = r(t) - y(t)', 'u = Kp e + Ki ∫e + Kd de/dt', 'settling time < 2 s', 'overshoot < 5 %', 'H.W. sheet 4']));
  // projector on the ceiling
  B.box(M.white, sx - .24, sx + .24, ceil - .56, ceil - .38, 171.8, 172.2, .04); B.cyl(M.steel, sx, ceil - .19, 172, .025, .025, .38); B.cyl(M.black, sx + .1, ceil - .47, 171.79, .06, .06, .04, 14, PI / 2);
  // podium with a microphone and a laptop
  const px = 340.9, pz = 170.2;
  B.box(M.walnut, px - .4, px + .4, F, F + 1.05, pz - .3, pz + .3, .03); B.box(M.beech, px - .46, px + .46, F + 1.05, F + 1.1, pz - .34, pz + .34, .015); B.box(M.brass, px - .3, px + .3, F + .55, F + .575, pz + .3, pz + .31);
  B.cyl(M.black, px - .24, F + 1.26, pz, .008, .008, .34, 6, .4); B.ball(M.black, px - .24, F + 1.43, pz + .07, .032); B.box(M.frame, px - .05, px + .29, F + 1.1, F + 1.118, pz - .14, pz + .1, .005); B.box(M.black, px - .05, px + .29, F + 1.1, F + 1.33, pz + .1, pz + .115, .004);
  B.solid(px - .42, px + .42, 0, F + 1.1, pz - .32, pz + .32); B.under(px - .4, px + .4, pz - .3, pz + .3, F + 1.0);
  people.push({ x: px, z: pz - .75, yaw: 0, clip: 'idle' });
  // side walls: timber acoustic slats low, windows high on the east, air conditioners on both
  for (const [x, s] of [[x0, 1], [x1, -1]]) for (let z = z0 + .2; z < z1 - .1; z += .19) B.box(M.beech, min(x, x + s * .045), max(x, x + s * .045), F + .1, F + 2.35, z, z + .12);
  windows(B, M, x1, '-x', [170, 172.7, 175.4, 178.1], F + 2.55, F + 3.75, 1.7);
  for (const z of [171.5, 176]) ac(B, M, x0, F + 3.4, z, '+x');
  ac(B, M, x1 - 1.2, F + 3.5, z1, '-z'); ac(B, M, x0 + 1.2, F + 3.5, z1, '-z');
  B.sign(plate(M, 'hallsign', 'قاعة المحاضرات H7', 'Lecture Hall H7'), door.x, F + 3.62, z0 + .012, 2.2, .55, '+z');
  B.sign(plate(M, 'quiet', 'ممنوع التدخين', 'No smoking · Silence please', 512, 192, '#8c2a24'), door.x, F + 2.1, z1 - .012, 1.1, .41, '-z');
  return { people, cam: [] };
}

// ====================================================== computer lab
function computers(B, M, K, door) {
  const { F, ceil } = B, { x0, x1, z0, z1 } = K, ax0 = door.x - 1.1, ax1 = door.x + 1.1;
  shell(B, M, K, door, { panels: 3 });
  const chairs = [], towers = [], keys = [], mice = [], stands = [], screens = [[], []], people = [];
  const scr = i => M.picture('screen' + i, 512, 320, (g, w, h) => {
    if (i === 0) { g.fillStyle = '#141a24'; g.fillRect(0, 0, w, h); g.font = '17px Consolas, monospace'; ['public class Queue<T> {', '  private T[] items;', '  private int head, size;', '', '  public void add(T x) {', '    if (size == items.length) grow();', '    items[(head + size) % n] = x;', '    size++;', '  }', '}'].forEach((t, k) => { g.fillStyle = '#66707f'; g.fillText(String(k + 1), 14, 44 + k * 26); g.fillStyle = k === 0 || k === 4 ? '#e0a521' : '#9fd1ff'; g.fillText(t, 52, 44 + k * 26); }); g.fillStyle = '#2b3342'; g.fillRect(0, 0, w, 20); }
    else { g.fillStyle = '#eef1f5'; g.fillRect(0, 0, w, h); g.fillStyle = '#23364f'; g.fillRect(0, 0, w, 34); g.strokeStyle = '#2f6fb0'; g.lineWidth = 3; g.beginPath(); for (let x = 20; x < w - 20; x += 4) g.lineTo(x, 130 + sin(x / 24) * 60 * Math.exp(-x / 420)); g.stroke(); for (let k = 0; k < 9; k++) { g.fillStyle = '#c4a35a'; g.fillRect(40 + k * 50, 290 - rnd() * 70, 30, 70); } } }, { glow: true });
  for (const zc of [169.2, 171.95, 174.7]) for (const [a, b] of [[x0 + .05, ax0], [ax1, x1 - .05]]) {
    B.box(M.beech, a, b, F + .72, F + .755, zc, zc + .72, .012);
    B.box(M.white, a, b, F + .25, F + .68, zc + .66, zc + .68, .004);
    const n = Math.max(1, Math.floor((b - a) / 1.3)), sp = (b - a) / n;
    for (let i = 0; i <= n; i++) B.box(M.frame, cl(a + i * sp - .02, a, b - .04), cl(a + i * sp + .02, a + .04, b), F, F + .72, zc + .05, zc + .67, .006);
    for (let i = 0; i < n; i++) {
      const x = a + (i + .5) * sp, p = { x, y: F, z: zc + .45, yaw: PI };
      stands.push(p); screens[rnd() < .6 ? 0 : 1].push(p); keys.push({ x: x - .06, y: F, z: zc + .16, yaw: PI }); mice.push({ x: x - .38, y: F, z: zc + .16, yaw: PI });
      towers.push({ x: x + .42, y: F, z: zc + .4, yaw: PI });
      const taken = rnd() < .28; chairs.push({ x, y: F, z: zc - .32 - (taken ? 0 : rnd() * .1), yaw: taken ? 0 : (rnd() - .5) * .7 });
      if (taken) people.push({ x, z: zc - .28, yaw: 0, clip: 'sit' });
    }
    B.solid(a - .05, b + .05, 0, F + .757, zc - .6, zc + .72); B.under(a, b, zc - .05, zc + .72, F + .72, .32);
  }
  B.many([[M.blue, rbox(.46, .07, .44, 0, .47, 0, .03)], [M.blue, rbox(.42, .42, .06, 0, .83, -.21, .03, -.08)], [M.black, rbox(.06, .3, .03, 0, .6, -.23)], [M.steel, tube(.028, .3, 0, .29, 0)],
    ...[0, 1, 2, 3, 4].map(i => [M.black, rbox(.3, .035, .05, cos(i * 1.2566) * .15, .08, sin(i * 1.2566) * .15, .012, 0, -i * 1.2566)]),
    ...[0, 1, 2, 3, 4].map(i => [M.black, tube(.028, .04, cos(i * 1.2566) * .29, .03, sin(i * 1.2566) * .29, 0, PI / 2)])], chairs, 'lab-chair');
  B.many([[M.black, rbox(.24, .014, .17, 0, .763, -.02, .005)], [M.black, rbox(.045, .2, .025, 0, .85, -.04)], [M.black, rbox(.6, .37, .03, 0, 1.08, 0, .008)]], stands, 'monitor');
  for (const i of [0, 1]) { const g = new THREE.PlaneGeometry(.565, .335); g.translate(0, 1.083, .0165); B.many([[scr(i), g]], screens[i], 'screen' + i); }
  B.many([[M.black, rbox(.44, .022, .16, 0, .768, 0, .006)], ...[...Array(4)].map((_, i) => [M.plastic, rbox(.4, .006, .022, 0, .782, -.05 + i * .033, .002)])], keys, 'keyboard');
  B.many([[M.black, rbox(.065, .034, .11, 0, .772, 0, .016)]], mice, 'mouse');
  B.many([[M.black, rbox(.19, .42, .44, 0, .23, 0, .01)], [M.plastic, rbox(.15, .02, .008, 0, .38, .223)], [M.green, rbox(.012, .012, .008, .05, .3, .223, .002)]], towers, 'tower');
  // teaching wall
  whiteboard(B, M, 'wb-lab', door.x - 2.3, F + 2.05, z1, 4.2, 1.5, '-z', scribble('Data Structures', ['queue: first in, first out', 'add()  O(1) amortised', 'grow(): double the array', 'Lab task 5 due Thursday']));
  B.box(M.black, door.x + 1.4, door.x + 3.9, F + 1.35, F + 2.85, z1 - .05, z1, .01); B.sign(scr(0), door.x + 2.65, F + 2.1, z1 - .056, 2.36, 1.38, '-z');
  // network cabinet with its lights, in the corner
  B.box(M.black, x1 - .75, x1 - .05, F, F + 2.0, z1 - .85, z1 - .1, .02); for (let i = 0; i < 9; i++) { B.box(M.frame, x1 - .7, x1 - .1, F + .25 + i * .18, F + .38 + i * .18, z1 - .868, z1 - .85, .004); for (let k = 0; k < 4; k++) B.box(rnd() < .7 ? M.green : M.yellow, x1 - .64 + k * .09, x1 - .62 + k * .09, F + .3 + i * .18, F + .32 + i * .18, z1 - .874, z1 - .868); }
  B.solid(x1 - .76, x1, 0, F + 2.0, z1 - .87, z1); B.under(x1 - .75, x1, z1 - .85, z1, F + 2);
  windows(B, M, x0, '+x', [168.6, 171.2, 173.8, 176.3], F + 1.35, F + 3.3, 1.8);
  for (const z of [169.6, 173.8]) ac(B, M, x1, F + 3.35, z, '-x');
  B.sign(plate(M, 'csign', 'معمل الحاسب', 'Computer Lab C2'), door.x, F + 3.62, z0 + .012, 2.2, .55, '+z');
  B.sign(plate(M, 'nofood', 'ممنوع الأكل والشرب', 'No food or drink in the lab', 512, 192, '#8c2a24'), x1 - .012, F + 1.9, 171.6, 1.2, .45, '-x');
  people.push({ x: door.x - 3.4, z: 176.6, yaw: PI, clip: 'idle' });
  return { people, cam: [] };
}

// ====================================================== physics and engineering lab (after the university's photos)
function science(B, M, K, door) {
  const { F, ceil } = B, { x0, x1, z0, z1 } = K, ax0 = door.x - 1.6, ax1 = door.x + 1.6;
  shell(B, M, K, door, { panels: 3.2 });
  const stools = [], people = [], benches = [[x0 + 1.9, ax0], [ax1, x1 - 3.2]], rows = [193.2, 195.75], TOP = F + .9;
  const at = (x, z) => ({
    scope() { B.box(M.plastic, x - .19, x + .19, TOP, TOP + .24, z - .12, z + .12, .02); B.sign(M.picture('scope', 256, 160, g => { g.fillStyle = '#0c2018'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#1f4a36'; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 160); g.moveTo(0, i * 20); g.lineTo(256, i * 20); g.stroke(); } g.strokeStyle = '#5dff9b'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 256; i += 3) g.lineTo(i, 80 + sin(i / 18) * 44); g.stroke(); }, { glow: true }), x - .06, TOP + .13, z - .123, .2, .14, '-z'); for (let i = 0; i < 3; i++) B.cyl(M.black, x + .11, TOP + .06 + i * .065, z - .13, .016, .016, .03, 10, PI / 2); },
    supply() { B.box(M.frame, x - .14, x + .14, TOP, TOP + .15, z - .15, z + .15, .012); B.box(M.black, x - .1, x + .02, TOP + .08, TOP + .12, z - .156, z - .15); for (const [dx, m] of [[.05, M.red], [.09, M.black]]) B.cyl(m, x + dx, TOP + .05, z - .16, .012, .012, .024, 8, PI / 2); },
    board() { B.box(M.white, x - .11, x + .11, TOP, TOP + .022, z - .07, z + .07, .004); for (let i = 0; i < 7; i++) B.box([M.red, M.yellow, M.blue, M.green, M.black][i % 5], x - .09 + rnd() * .17, x - .07 + rnd() * .17, TOP + .022, TOP + .045, z - .055 + rnd() * .1, z - .02 + rnd() * .1, .003); },
    rail() { B.box(M.steel, x - .7, x + .7, TOP, TOP + .045, z - .045, z + .045, .008); for (const d of [-.45, .45]) { B.cyl(M.steel, x + d, TOP + .24, z, .012, .012, .4); const g = new THREE.SphereGeometry(.34, 28, 8, 0, PI * 2, 0, .72); g.rotateZ(d < 0 ? PI / 2 : -PI / 2); g.translate(x + d + (d < 0 ? .34 : -.34), TOP + .46, z); B.add(M.steel, g); } },
    belljar() { B.cyl(M.black, x, TOP + .03, z, .2, .22, .06, 20); const g = new THREE.CylinderGeometry(.17, .17, .26, 20, 1, true); g.translate(x, TOP + .19, z); B.add(M.glass, g); const c = new THREE.SphereGeometry(.17, 20, 8, 0, PI * 2, 0, PI / 2); c.translate(x, TOP + .32, z); B.add(M.glass, c); B.ball(M.teal, x, TOP + .23, z, .11); },
    generator() { B.box(M.black, x - .18, x + .18, TOP, TOP + .09, z - .14, z + .14, .014); B.cyl(M.white, x, TOP + .26, z, .045, .06, .34, 16); B.ball(M.steel, x, TOP + .55, z, .16); },
    printer() { for (const [dx, dz] of [[-.22, -.2], [.22, -.2], [-.22, .2], [.22, .2]]) B.box(M.black, x + dx - .018, x + dx + .018, TOP, TOP + .46, z + dz - .018, z + dz + .018, .004); for (const y of [TOP + .03, TOP + .46]) { B.box(M.black, x - .24, x + .24, y - .02, y + .02, z - .22, z - .18); B.box(M.black, x - .24, x + .24, y - .02, y + .02, z + .18, z + .22); } B.box(M.steel, x - .16, x + .16, TOP + .09, TOP + .105, z - .15, z + .15); B.box(M.yellow, x - .06, x + .06, TOP + .105, TOP + .2, z - .05, z + .05, .03); B.box(M.red, x - .05, x + .05, TOP + .27, TOP + .33, z - .04, z + .04, .01); },
    meter() { B.box(M.yellow, x - .045, x + .045, TOP, TOP + .035, z - .085, z + .085, .012); B.box(M.black, x - .032, x + .032, TOP + .035, TOP + .04, z - .06, z + .005); },
  });
  const KIT = [['scope', 'supply', 'board', 'meter', 'scope'], ['rail', 'generator', 'belljar', 'meter'], ['printer', 'board', 'supply', 'scope'], ['belljar', 'rail', 'board']];
  let kit = 0;
  for (const zc of rows) for (const [a, b] of benches) {
    B.box(M.beech, a, b, TOP - .045, TOP, zc - .45, zc + .45, .012);
    const n = Math.round((b - a) / 2.2), sp = (b - a) / n;
    for (let i = 0; i <= n; i++) { const x = cl(a + i * sp, a + .06, b - .06); for (const z of [zc - .38, zc + .38]) B.box(M.frame, x - .03, x + .03, F, TOP - .045, z - .03, z + .03, .006); B.box(M.frame, x - .025, x + .025, F + .15, F + .2, zc - .38, zc + .38); }
    B.box(M.frame, a + .05, b - .05, TOP - .12, TOP - .045, zc - .39, zc - .35); B.box(M.frame, a + .05, b - .05, TOP - .12, TOP - .045, zc + .35, zc + .39);
    const names = KIT[kit++ % 4]; names.forEach((nm, i) => at(a + (i + .5) * (b - a) / names.length, zc + .1)[nm]());
    for (let i = 0; i < n * 2; i++) { const x = a + (i + .5) * sp / 2, taken = rnd() < .14; stools.push({ x, y: F, z: zc - .68, yaw: rnd() * 3 }); if (taken) people.push({ x, y: F + .12, z: zc - .7, yaw: 0, clip: 'sit' }); }
    B.solid(a, b, 0, TOP, zc - .45, zc + .45); B.under(a, b, zc - .42, zc + .42, TOP - .06, .3);
  }
  B.many([[M.blue, tube(.17, .055, 0, .58, 0, 0, 0, 18)], [M.steel, tube(.03, .55, 0, .3, 0)], [M.steel, tube(.2, .025, 0, .012, 0, 0, 0, 18)], [M.steel, tube(.14, .014, 0, .22, 0, 0, 0, 16)]], stools, 'stool');
  // glass-door steel cabinets along the back wall
  for (let x = x0 + 4.6; x < x1 - 1.6; x += 1.15) {
    if (Math.abs(x + .55 - door.x) < 1.8) continue;
    B.box(M.plastic, x, x + 1.1, F, F + 2.0, z1 - .06, z1, .004); for (const s of [0, 1.07]) B.box(M.plastic, x + s, x + s + .03, F, F + 2.0, z1 - .42, z1 - .06, .006);
    for (const y of [0, .7, 1.12, 1.55, 1.97]) B.box(M.plastic, x, x + 1.1, F + y, F + y + .03, z1 - .42, z1 - .06, .004);
    B.box(M.plastic, x + .02, x + 1.08, F + .03, F + .7, z1 - .43, z1 - .41, .006); B.box(M.glass, x + .03, x + 1.07, F + .73, F + 1.97, z1 - .425, z1 - .418);
    B.box(M.plastic, x + .535, x + .565, F + .73, F + 1.97, z1 - .435, z1 - .415);
    for (const y of [.73, 1.15, 1.58]) for (let k = 0; k < 4; k++) { const m = [M.white, M.black, M.blue, M.steel, M.red, M.yellow][rnd() * 6 | 0], h = .1 + rnd() * .2, cx = x + .15 + k * .26; if (rnd() < .5) B.box(m, cx - .09, cx + .09, F + y, F + y + h, z1 - .34, z1 - .14, .012); else B.cyl(m, cx, F + y + h / 2, z1 - .24, .045, .07, h, 12); }
    B.solid(x, x + 1.1, 0, F + 2.0, z1 - .43, z1); B.under(x, x + 1.1, z1 - .42, z1, F + 2);
  }
  // materials testing frame (the university's industry photos) by the east wall
  const tx = x1 - 1.3, tz = 194.6;
  B.box(M.frame, tx - .55, tx + .55, F, F + .55, tz - .4, tz + .4, .03); for (const s of [-.4, .4]) B.cyl(M.steel, tx + s, F + 1.45, tz, .06, .06, 1.8, 16);
  B.box(M.frame, tx - .55, tx + .55, F + 2.32, F + 2.55, tz - .22, tz + .22, .03); B.box(M.black, tx - .48, tx + .48, F + 1.5, F + 1.68, tz - .14, tz + .14, .02);
  B.cyl(M.steel, tx, F + 1.36, tz, .05, .07, .28); B.cyl(M.steel, tx, F + .72, tz, .07, .05, .34); B.cyl(M.brass, tx, F + 1.05, tz, .022, .022, .36); B.box(M.red, tx - .5, tx - .42, F + .6, F + 2.3, tz - .25, tz - .23);
  B.solid(tx - .6, tx + .6, 0, F + 2.3, tz - .45, tz + .45); B.under(tx - .55, tx + .55, tz - .4, tz + .4, F + 2.2);
  // a small robot arm on its table by the west wall
  const rx = x0 + .5, rz = 194.4;
  B.box(M.frame, rx - .5, rx + .5, F, F + .72, rz - .5, rz + .5, .02); B.box(M.steel, rx - .52, rx + .52, F + .72, F + .76, rz - .52, rz + .52, .008);
  B.cyl(M.black, rx, F + .82, rz, .17, .2, .12, 20); B.cyl(M.yellow, rx, F + .94, rz, .13, .15, .14, 20); B.cyl(M.black, rx, F + 1.02, rz, .09, .09, .3, 16, PI / 2);
  const limb = (ax, ay, bx, by, r) => { const g = new THREE.CapsuleGeometry(r, Math.hypot(bx - ax, by - ay), 4, 12); g.rotateZ(-Math.atan2(bx - ax, by - ay)); g.translate((ax + bx) / 2, (ay + by) / 2, rz); B.add(M.yellow, g); B.cyl(M.black, bx, by, rz, r * 1.1, r * 1.1, r * 2.7, 14, PI / 2); };
  limb(rx, F + 1.02, rx - .16, F + 1.55, .075); limb(rx - .16, F + 1.55, rx + .34, F + 1.72, .06); limb(rx + .34, F + 1.72, rx + .48, F + 1.5, .04);
  for (const s of [-.04, .04]) B.box(M.steel, rx + .46, rx + .5, F + 1.36, F + 1.48, rz + s - .008, rz + s + .008, .003);
  B.solid(rx - .52, rx + .52, 0, F + 1.6, rz - .52, rz + .52); B.under(rx - .5, rx + .5, rz - .5, rz + .5, F + .72);
  for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2, x = rx + cos(a) * .85, z = rz + sin(a) * .85; if (x > x0 + .1) B.box(i & 1 ? M.yellow : M.black, x - .07, x + .07, F + .013, F + .016, z - .03, z + .03); }
  for (const x of [door.x - 4.6, door.x + 4.6]) column(B, M, x, 194.48, .2);
  whiteboard(B, M, 'wb-phys', door.x, F + 2.05, z1, 3.0, 1.4, '-z', scribble('Optics', ['1/f = 1/u + 1/v', 'focal length of mirror', 'measure 5 distances', 'report next week']));
  whiteboard(B, M, 'wb-mech', x0 + 3.6, F + 2.05, z0, 2.8, 1.3, '+z', scribble('Robotics', ['3 joints, 3 angles', 'x = l1 cos a + l2 cos(a+b)', 'keep outside the line']));
  windows(B, M, x0, '+x', [192.4, 196.6], F + 2.0, F + 3.6, 1.7); windows(B, M, x1, '-x', [192.4, 196.6], F + 2.0, F + 3.6, 1.7);
  ac(B, M, x0 + 1.4, F + 3.4, z1, '-z'); ac(B, M, x1 - 1.4, F + 3.4, z1, '-z');
  // fire extinguisher and safety signs by the door
  for (const s of [-1, 1]) { const x = door.x + s * 1.95; B.cyl(M.red, x, F + .9, z0 + .13, .09, .09, .5, 16); B.ball(M.red, x, F + 1.15, z0 + .13, .09, 1, .6, 1); B.cyl(M.black, x, F + 1.25, z0 + .13, .025, .025, .08, 10); }
  B.sign(plate(M, 'psign', 'معمل الفيزياء والهندسة', 'Physics & Engineering Lab'), door.x, F + 3.62, z0 + .012, 2.4, .6, '+z');
  B.sign(plate(M, 'safety', 'ارتدِ نظارة الوقاية', 'Wear eye protection', 512, 192, '#1f5c3a'), x0 + 7, F + 2.2, z0 + .012, 1.2, .45, '+z');
  people.push({ x: door.x + 2.6, z: 197.6, yaw: PI, clip: 'idle' }, { x: x0 + 2.4, z: 194.4, yaw: -PI / 2, clip: 'idle' });
  return { people, cam: [] };
}

export const ROOMS = {
  lobby: { fn: lobby, ar: 'مدخل الجامعة', en: 'Entrance lobby' },
  hall: { fn: hall, ar: 'قاعة المحاضرات', en: 'Lecture hall' },
  lab1: { fn: computers, ar: 'معمل الحاسب', en: 'Computer lab' },
  lab2: { fn: science, ar: 'معمل الفيزياء والهندسة', en: 'Physics and engineering lab' },
};
export const inner = b => ({ x0: b.x0 + INSET, x1: b.x1 - INSET, z0: b.z0 + INSET, z1: b.z1 - INSET });
