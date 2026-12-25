// The cash machine of "Bardi Bank" (an invented bank): a free-standing Egyptian ATM. Front towards +z, base at the origin,
// 0.98 wide, 2.06 high. makeAtm() -> { group, colliders, screen: { draw(state) }, slots: { card, cash, pad, screen, receipt },
// keys: [{ k, p }], press(index, 0..1), shutter(0..1) }. All positions are in the unit's own frame.
import * as THREE from 'three';
import { Solid, PAT, material, atlas, canvas, texture, text, round } from '../parts/station/coffee-kit.js';

const PI = Math.PI;
const TEAL = 0x0e5a5c, TEAL_D = 0x0a4446, GOLD = 0xd6a94a;

// the mark: a papyrus head, a fan of gold strokes on a stem
function logo(g, x, y, r, gold = '#e8bd5c') {
  g.save(); g.translate(x, y); g.strokeStyle = gold; g.fillStyle = gold; g.lineCap = 'round';
  for (let i = -4; i <= 4; i++) { const a = i * .24 - PI / 2; g.lineWidth = r * .085; g.beginPath(); g.moveTo(0, r * .25); g.quadraticCurveTo(Math.cos(a) * r * .35, Math.sin(a) * r * .35, Math.cos(a) * r, Math.sin(a) * r + r * .2); g.stroke(); g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r + r * .2, r * .07, 0, 7); g.fill(); }
  g.lineWidth = r * .16; g.beginPath(); g.moveTo(0, r * .2); g.lineTo(0, r * .95); g.stroke();
  g.beginPath(); g.moveTo(-r * .3, r * .28); g.lineTo(0, r * .55); g.lineTo(r * .3, r * .28); g.closePath(); g.fill(); g.restore();
}

export async function makeAtm() {
  const group = new THREE.Group(); group.name = 'atm';
  const A = atlas(1024), S = new Solid(), L = new Solid();
  const teal = { c: TEAL, r: .34, m: .25 }, tealD = { c: TEAL_D, r: .42, m: .2 }, steel = { c: 0xaeb2b4, r: .34, m: .85, p: PAT.brushed }, chrome = { c: 0xd9dcde, r: .16, m: .95, p: PAT.clean },
    black = { c: 0x0b0c0d, r: .3, p: PAT.clean }, dark = { c: 0x26282a, r: .55 }, gold = { c: GOLD, r: .28, m: .9, p: PAT.brushed };

  // ---- cabinet
  S.box(.86, .08, .44, dark, [0, .04, 0], .008);
  S.box(.9, .9, .48, teal, [0, .53, 0], .028, null, 3);
  S.box(.905, .012, .485, gold, [0, .965, 0], .004);
  S.box(.9, .9, .42, tealD, [0, 1.42, -.04], .022, null, 3);
  for (const s of [-1, 1]) { S.box(.05, .86, .18, teal, [s * .425, 1.42, .235], .02, null, 3); S.box(.008, .8, .006, gold, [s * .425, 1.42, .327], .002); }
  // service door seams, lock and kick plate on the lower front
  for (const s of [-1, 1]) S.box(.004, .66, .004, black, [s * .37, .45, .2405], .001);
  for (const y of [.12, .78]) S.box(.744, .004, .004, black, [0, y, .2405], .001);
  S.cyl(.013, .013, .012, chrome, [.33, .66, .244], 14, [PI / 2, 0, 0]); S.box(.003, .012, .002, black, [.33, .66, .251]);
  S.box(.8, .09, .008, steel, [0, .15, .243], .003);

  // ---- cash dispenser
  S.box(.46, .14, .035, steel, [0, .87, .25], .012, null, 3);
  S.box(.39, .066, .006, black, [0, .87, .267], .002);
  S.box(.40, .006, .02, { c: 0x38f0c0, r: .3, g: 1.4, p: PAT.clean }, [0, .912, .268], .002);
  S.box(.42, .014, .03, chrome, [0, .83, .27], .006);

  // ---- fascia and screen
  S.box(.76, .76, .03, steel, [0, 1.44, .175], .008);
  S.box(.45, .34, .02, black, [-.04, 1.45, .194], .008);
  for (const [w, h, x, y] of [[.45, .016, -.04, 1.612], [.45, .016, -.04, 1.288], [.016, .34, -.257, 1.45], [.016, .34, .177, 1.45]]) S.box(w, h, .022, dark, [x, y, .207], .004);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const y = 1.489 - i * .0445, x = -.04 + s * .245; S.box(.03, .026, .016, chrome, [x + s * .012, y, .198], .004); S.box(.014, .0035, .004, black, [x - s * .014, y, .2125], .001); }
  // camera
  S.cyl(.026, .03, .016, black, [-.04, 1.69, .195], 20, [PI / 2, 0, 0]); S.torus(.017, .0035, chrome, [-.04, 1.69, .204]); S.sphere(.012, { c: 0x10202c, r: .04, m: .6, p: PAT.clean }, [-.04, 1.69, .199], 14);
  S.sphere(.0028, { c: 0xff3020, r: .3, g: 2, p: PAT.clean }, [.005, 1.69, .192], 8);
  // speaker holes and a headphone socket
  for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) S.cyl(.0042, .0042, .004, black, [-.345 + i * .012, 1.58 - j * .012, .1905], 6, [PI / 2, 0, 0]);
  S.torus(.008, .0025, chrome, [-.32, 1.34, .192]); S.cyl(.0055, .0055, .004, black, [-.32, 1.34, .191], 10, [PI / 2, 0, 0]);
  // receipt slot
  S.box(.12, .048, .026, chrome, [.29, 1.53, .2], .01); S.box(.086, .006, .004, black, [.29, 1.53, .2135], .001);
  // contactless pad
  S.cyl(.04, .044, .014, dark, [.29, 1.425, .195], 24, [PI / 2, 0, 0]); S.torus(.038, .0025, chrome, [.29, 1.425, .203]);
  // card slot with its glowing bezel
  S.box(.13, .085, .02, dark, [.29, 1.30, .197], .012);
  for (const [w, h, x, y] of [[.11, .007, .29, 1.33], [.11, .007, .29, 1.27], [.007, .06, .236, 1.30], [.007, .06, .344, 1.30]]) S.box(w, h, .012, { c: 0x2df5a8, r: .25, g: 1.6, p: PAT.clean }, [x, y, .212], .0025);
  S.box(.092, .022, .012, black, [.29, 1.30, .211], .004); S.box(.068, .0045, .002, { c: 0x000000, r: 1, p: PAT.clean }, [.29, 1.30, .2175], .0008);

  // ---- keypad shelf: a wedge whose top slopes down towards the user
  { const side = new THREE.Shape([[.15, .975], [.362, .975], [.372, 1.035], [.19, 1.112], [.15, 1.118]].map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(side, { depth: .56, bevelEnabled: true, bevelThickness: .007, bevelSize: .006, bevelSegments: 2 }); g.translate(0, 0, -.28); g.computeVertexNormals();
    S.add(g, steel, [-.02, 0, 0], [0, -PI / 2, 0]); }
  const slope = Math.atan2(1.112 - 1.035, .372 - .19), up = new THREE.Vector3(0, Math.cos(slope), Math.sin(slope)), down = new THREE.Vector3(0, -Math.sin(slope), Math.cos(slope));
  const onPad = (x, d, lift) => new THREE.Vector3(x, 1.11, .198).addScaledVector(down, d).addScaledVector(up, lift + .006);
  const plate = onPad(-.02, .083, .002); S.box(.27, .006, .17, dark, plate.toArray(), .002, [slope, 0, 0]);
  const keys = [], KEYS = [['1', '2', '3', 'x'], ['4', '5', '6', 'c'], ['7', '8', '9', 'o'], ['*', '0', '#', ' ']];
  const fn = { x: ['إلغاء', 0xb8301f, 'CANCEL'], c: ['مسح', 0xd9a514, 'CLEAR'], o: ['تأكيد', 0x1d8a3c, 'ENTER'], ' ': ['', 0x8f9294, ''] };
  const K = new Solid();
  KEYS.forEach((row, j) => row.forEach((k, i) => {
    const isF = i === 3, x = -.105 + i * .052 + (isF ? .012 : 0), d = .025 + j * .039, p = onPad(x, d, .011), w = isF ? .055 : .042;
    const cell = A.cell(96, 64, (g, W, H) => { if (isF) { g.fillStyle = '#' + fn[k][1].toString(16).padStart(6, '0'); g.fillRect(0, 0, W, H); text(g, fn[k][0], W / 2, H * .36, 28, '#fff'); text(g, fn[k][2], W / 2, H * .75, 17, '#fff'); }
      else { g.fillStyle = '#c4c7c9'; g.fillRect(0, 0, W, H); text(g, k, W / 2, H * .54, 46, '#16181a'); if (k === '5') { g.fillStyle = '#16181a'; g.fillRect(W * .42, H * .9, W * .16, 4); } } });
    const a = K.box(w, .014, .031, isF ? { c: fn[k][1], r: .4, p: PAT.clean } : { c: 0xc9ccce, r: .26, m: .75, p: PAT.clean }, p.toArray(), .0045, [slope, 0, 0]);
    const b = K.decal(cell, w - .008, .023, onPad(x, d, .0188).toArray(), [slope - PI / 2, 0, 0]);
    keys.push({ k, p: onPad(x, d, .02), from: a[0], to: b[1] });
    S.box(w + .007, .004, .036, black, onPad(x, d, .0045).toArray(), .0015, [slope, 0, 0]);
  }));
  // privacy shield: a visor over the back row and two fins
  { const g = new THREE.CylinderGeometry(.062, .062, .3, 20, 1, true, .12, .78); g.rotateZ(PI / 2);
    S.add(g, steel, [-.022, 1.142, .165]); const g2 = g.clone(); const ix = g2.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } const n = g2.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] = -n[i]; S.add(g2, dark, [-.022, 1.141, .165]); }
  for (const s of [-1, 1]) { const fin = new THREE.Shape([[.17, 1.09], [.31, 1.047], [.28, 1.085], [.225, 1.19], [.19, 1.205], [.17, 1.205]].map(([z, y]) => new THREE.Vector2(z, y)));
    const g = new THREE.ExtrudeGeometry(fin, { depth: .006, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 1 }); g.translate(0, 0, -.003); g.computeVertexNormals(); S.add(g, steel, [-.022 + s * .162, 0, 0], [0, -PI / 2, 0]); }

  // ---- hood with its light and the lit sign
  S.box(.98, .2, .64, teal, [0, 1.96, .07], .03, null, 3);
  S.box(.985, .012, .645, gold, [0, 1.8615, .07], .004);
  S.box(.74, .01, .07, { c: 0xfff0d4, r: .5, g: 2.4, p: PAT.clean }, [0, 1.854, .29], .003);
  S.box(.9, .03, .56, dark, [0, 2.064, .06], .01);
  const sign = A.cell(1000, 180, (g, W, H) => { g.fillStyle = '#0d5052'; g.fillRect(0, 0, W, H); logo(g, 108, 80, 68); text(g, 'بنك البردي', 700, 66, 78, '#f6ead0'); text(g, 'BARDI BANK', 690, 140, 40, '#e8bd5c', { w: 600 }); round(g, 215, 40, 190, 100, 14, '#f6ead0'); text(g, 'ATM', 310, 74, 46, '#0d5052', { w: 800 }); text(g, 'صراف آلي', 310, 116, 28, '#0d5052'); });
  L.decal(sign, .92, .166, [0, 1.962, .3915], null, { g: .75 });
  const sideS = A.cell(240, 480, (g, W, H) => { g.fillStyle = '#0f5a5c'; g.fillRect(0, 0, W, H); logo(g, 120, 110, 80); text(g, 'بنك البردي', 120, 240, 40, '#f6ead0', { max: 220 }); text(g, 'BARDI BANK', 120, 285, 24, '#e8bd5c'); text(g, 'ATM', 120, 370, 72, '#f6ead0', { w: 800 }); text(g, '٢٤ ساعة · 24H', 120, 430, 28, '#e8bd5c'); });
  for (const s of [-1, 1]) L.decal(sideS, .3, .6, [s * .4515, .52, 0], [0, s * PI / 2, 0]);
  const front = A.cell(512, 256, (g, W, H) => { g.fillStyle = '#0e5557'; g.fillRect(0, 0, W, H); logo(g, 96, 112, 76); text(g, 'بنك البردي', 330, 92, 60, '#f6ead0'); text(g, 'BARDI BANK', 330, 158, 34, '#e8bd5c'); text(g, 'فلوسك في أمان · Your money, safe', 256, 226, 26, '#cfe3df', { w: 600 }); });
  L.decal(front, .56, .28, [0, .48, .2415]);
  const cashL = A.cell(256, 48, (g, W, H) => { g.fillStyle = '#b4b8ba'; g.fillRect(0, 0, W, H); text(g, 'النقود · CASH', W / 2, H / 2, 27, '#15181a'); });
  L.decal(cashL, .16, .03, [0, .955 - .02, .269]);
  const lab = (ar, en) => A.cell(192, 56, (g, W, H) => { g.fillStyle = '#b4b8ba'; g.fillRect(0, 0, W, H); text(g, ar + ' · ' + en, W / 2, H / 2, 24, '#15181a', { max: W - 6 }); });
  L.decal(lab('البطاقة', 'CARD'), .12, .035, [.29, 1.243, .1915]); L.decal(lab('الإيصال', 'RECEIPT'), .12, .035, [.29, 1.576, .1915]);
  const tap = A.cell(96, 96, (g, W) => { g.fillStyle = '#2a2d30'; g.fillRect(0, 0, W, W); g.strokeStyle = '#e8ecee'; g.lineWidth = 6; g.lineCap = 'round'; for (const r of [12, 25, 38]) { g.beginPath(); g.arc(26, 48, r, -.75, .75); g.stroke(); } });
  L.decal(tap, .052, .052, [.29, 1.425, .2035]);
  const warn = A.cell(384, 128, (g, W, H) => { g.fillStyle = '#f3c318'; g.fillRect(0, 0, W, H); g.fillStyle = '#17181a'; g.beginPath(); g.moveTo(48, 24); g.lineTo(84, 96); g.lineTo(12, 96); g.fill(); text(g, '!', 48, 70, 46, '#f3c318', { w: 800 }); text(g, 'لا تشارك الرقم السري مع أي شخص', 232, 42, 24, '#17181a', { max: 270 }); text(g, 'Never share your PIN', 232, 88, 26, '#17181a', { max: 270 }); });
  L.decal(warn, .165, .055, [-.27, 1.232, .1915]);
  const cards = A.cell(384, 96, (g, W, H) => { g.fillStyle = '#e9ebec'; g.fillRect(0, 0, W, H); round(g, 10, 18, 104, 60, 8, '#0f5a5c'); text(g, 'NileCard', 62, 48, 20, '#fff'); round(g, 140, 18, 104, 60, 8, '#7a2334'); text(g, 'LOTUS', 192, 48, 24, '#ffd9a0'); round(g, 270, 18, 104, 60, 8, '#1d3b72'); text(g, 'سـداد', 322, 48, 30, '#fff'); });
  L.decal(cards, .2, .05, [-.27, 1.69, .1915]);
  const help = A.cell(384, 96, (g, W, H) => { g.fillStyle = '#e9ebec'; g.fillRect(0, 0, W, H); text(g, 'خدمة العملاء ١٩٠٩٠', W / 2, 30, 30, '#0d4a4c'); text(g, 'Customer service 19090', W / 2, 72, 24, '#333'); });
  L.decal(help, .17, .043, [.29, 1.69, .1915]);
  const solidMat = material({ lit: .03 }), labelMat = material({ map: A.tex, lit: .03 });
  group.add(S.mesh(solidMat, 'atm-body'));
  // the keys carry their printed tops: one mesh with the label atlas, plain parts read a white patch
  const white = A.cell(8, 8, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8); });
  for (const key of keys) for (let v = key.from; v < key.to; v++) if (K.uv[v * 2] === 0 && K.uv[v * 2 + 1] === 0) { K.uv[v * 2] = (white[0] + white[2]) / 2; K.uv[v * 2 + 1] = (white[1] + white[3]) / 2; }
  const padMesh = K.mesh(labelMat, 'atm-keys'); group.add(padMesh);
  group.add(L.mesh(labelMat, 'atm-labels', false));

  // ---- the shutter (moves)
  const shut = new Solid(); shut.box(.385, .064, .007, steel, [0, 0, 0], .002); for (const y of [-.018, 0, .018]) shut.box(.34, .003, .003, dark, [0, y, .0045], .001);
  const shutter = shut.mesh(solidMat, 'atm-shutter', false); shutter.position.set(0, .87, .275); group.add(shutter);

  // ---- the screen
  const sc = canvas(768, 576), sg = sc.getContext('2d'), st = texture(sc);
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .92, roughness: .12, metalness: 0 });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(.392, .294), screenMat); screenMesh.position.set(-.04, 1.45, .2065); screenMesh.name = 'atm-screen'; group.add(screenMesh);
  let drawn = '';
  // state: { view: 'idle'|'card'|'pin'|'menu'|'busy'|'cash'|'receipt'|'info'|'bye', ar, en, sub, stars, options: [{ ar, en }], sel, big }
  function draw(state = { view: 'idle' }) {
    const key = JSON.stringify(state); if (key === drawn) return; drawn = key;
    const g = sg, W = 768, H = 576, gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#0d4f55'); gr.addColorStop(1, '#062a33'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalAlpha = .07; logo(g, 620, 380, 210, '#ffffff'); g.globalAlpha = 1;
    g.fillStyle = '#f4ecd8'; g.fillRect(0, 0, W, 78); logo(g, 52, 36, 32, '#b0862c'); text(g, 'BARDI BANK', 96, 41, 30, '#0d4f55', { align: 'left', w: 800 }); text(g, 'بنك البردي', W - 24, 40, 36, '#0d4f55', { align: 'right' });
    if (state.view === 'idle') {
      logo(g, W / 2, 220, 95); text(g, 'أهلاً بك', W / 2, 356, 62, '#fff'); text(g, 'Welcome', W / 2, 420, 38, '#bfe8e0', { w: 600 }); text(g, 'من فضلك أدخل البطاقة · Please insert your card', W / 2, 520, 28, '#e8bd5c', { max: 730 });
    } else if (state.options) {
      text(g, state.ar || '', W / 2, 124, 40, '#fff', { max: 720 }); text(g, state.en || '', W / 2, 170, 27, '#bfe8e0', { w: 600, max: 720 });
      state.options.forEach((o, i) => { const col = i % 2, row = i >> 1, x = col ? 398 : 14, y = 206 + row * 88, on = i === state.sel;
        round(g, x, y, 356, 76, 12, on ? '#f4ecd8' : '#ffffff14', on ? '#e8bd5c' : '#ffffff30', on ? 5 : 2);
        text(g, o.ar, x + 340, y + 27, 31, on ? '#0a3a40' : '#fff', { align: 'right', max: 270 }); text(g, o.en, x + 340, y + 58, 22, on ? '#1d5a5e' : '#bfe8e0', { align: 'right', w: 600, max: 270 });
        text(g, String(i + 1), x + 34, y + 40, 34, on ? '#b0862c' : '#e8bd5c', { w: 800 }); });
      if (state.sub) text(g, state.sub, W / 2, 548, 27, '#e8bd5c', { max: 730 });
    } else if (state.view === 'pin') {
      text(g, 'أدخل الرقم السري', W / 2, 170, 50, '#fff'); text(g, 'Enter your PIN', W / 2, 232, 32, '#bfe8e0', { w: 600 });
      for (let i = 0; i < 4; i++) { round(g, 196 + i * 100, 290, 76, 90, 12, '#ffffff16', '#ffffff55'); if (i < (state.stars || 0)) text(g, '*', 234 + i * 100, 346, 80, '#e8bd5c', { w: 800 }); }
      text(g, 'غطِّ لوحة المفاتيح بيدك · Cover the keypad', W / 2, 480, 28, '#e8bd5c', { max: 730 });
    } else {
      text(g, state.ar || '', W / 2, state.big ? 180 : 230, 50, '#fff', { max: 720 }); text(g, state.en || '', W / 2, state.big ? 244 : 300, 32, '#bfe8e0', { w: 600, max: 720 });
      if (state.big) { round(g, 110, 300, 548, 120, 16, '#00000040', '#e8bd5c'); text(g, state.big, W / 2, 364, 68, '#f4ecd8', { w: 800 }); }
      if (state.sub) text(g, state.sub, W / 2, 500, 29, '#e8bd5c', { max: 730 });
      if (state.view === 'busy') for (let i = 0; i < 5; i++) { g.fillStyle = i <= (state.dot || 0) ? '#e8bd5c' : '#ffffff30'; g.beginPath(); g.arc(304 + i * 40, 420, 11, 0, 7); g.fill(); }
    }
    g.fillStyle = '#ffffff10'; g.beginPath(); g.moveTo(0, 0); g.lineTo(300, 0); g.lineTo(80, H); g.lineTo(0, H); g.fill();
    st.needsUpdate = true;
  }
  draw({ view: 'idle' });

  // ---- moving a key down by editing its own vertices
  const P = padMesh.geometry.attributes.position, rest = P.array.slice(), depth = new Float32Array(keys.length);
  function press(i, k) {
    if (i < 0 || depth[i] === k) return; depth[i] = k; const key = keys[i];
    for (let v = key.from; v < key.to; v++) { P.array[v * 3 + 1] = rest[v * 3 + 1] - up.y * .006 * k; P.array[v * 3 + 2] = rest[v * 3 + 2] - up.z * .006 * k; }
    P.needsUpdate = true;
  }

  let tris = 0; group.traverse(o => { if (o.isMesh) tris += o.geometry.index.count / 3; });
  return {
    group, colliders: [{ x0: -.47, x1: .47, y0: 0, y1: 2.08, z0: -.25, z1: .26 }],
    screen: { draw }, press, keys, shutter: k => { shutter.position.y = .87 + .058 * k; shutter.visible = k < .97; },
    slots: { card: new THREE.Vector3(.29, 1.30, .218), cash: new THREE.Vector3(0, .87, .272), pad: onPad(-.03, .085, .03), screen: new THREE.Vector3(-.04, 1.45, .207), receipt: new THREE.Vector3(.29, 1.53, .216) },
    stats: { tris }
  };
}
