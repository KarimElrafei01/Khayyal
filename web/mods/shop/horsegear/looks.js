// Textures (drawn once on canvases) and materials for the horse gear. The "live" materials dissolve with the horse.
import * as THREE from 'three';

const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function textures(R) {
  const tex = (c, srgb, rep = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); R.initTexture?.(t); return t; };
  // a tangent-space normal map from the brightness of a height canvas
  const normalOf = (h, k, rep = true) => { const w = h.width, H = h.height, d = h.getContext('2d').getImageData(0, 0, w, H).data, c = canvas(w, H), x = c.getContext('2d'), out = x.createImageData(w, H), at = (i, j) => d[(((j + H) % H) * w + ((i + w) % w)) * 4] / 255; for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) { const dx = (at(i - 1, j) - at(i + 1, j)) * k, dy = (at(i, j + 1) - at(i, j - 1)) * k, l = Math.hypot(dx, dy, 1), o = (j * w + i) * 4; out.data[o] = (dx / l * .5 + .5) * 255; out.data[o + 1] = (dy / l * .5 + .5) * 255; out.data[o + 2] = (1 / l * .5 + .5) * 255; out.data[o + 3] = 255; } x.putImageData(out, 0, 0); return tex(c, false, rep); };
  const speckle = (x, w, h, n, lo, hi, r0, r1, a) => { for (let i = 0; i < n; i++) { const v = lo + rnd() * (hi - lo) | 0; x.fillStyle = `rgba(${v},${v},${v},${a})`; x.beginPath(); x.arc(rnd() * w, rnd() * h, r0 + rnd() * (r1 - r0), 0, 7); x.fill(); } };

  // worn metal: roughness blotches and fine scratches
  const wr = canvas(256), a = wr.getContext('2d'); a.fillStyle = '#b4b4b4'; a.fillRect(0, 0, 256, 256); speckle(a, 256, 256, 260, 120, 255, 3, 18, .18); speckle(a, 256, 256, 900, 100, 255, .4, 1.4, .5); a.lineWidth = .8; for (let i = 0; i < 220; i++) { const v = 120 + rnd() * 135 | 0; a.strokeStyle = `rgba(${v},${v},${v},.55)`; const px = rnd() * 256, py = rnd() * 256, an = rnd() * 6.3, l = 4 + rnd() * 26; a.beginPath(); a.moveTo(px, py); a.lineTo(px + Math.cos(an) * l, py + Math.sin(an) * l); a.stroke(); }
  // hammered / grain height
  const gh = canvas(256), b = gh.getContext('2d'); b.fillStyle = '#808080'; b.fillRect(0, 0, 256, 256); speckle(b, 256, 256, 1700, 70, 190, 1, 5, .35);
  // leather colour variation
  const lc = canvas(256), c = lc.getContext('2d'); c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, 256, 256); speckle(c, 256, 256, 300, 130, 255, 4, 22, .16); speckle(c, 256, 256, 2200, 80, 255, .5, 1.6, .35);
  // riveted mail: interlocking rings
  const mh = canvas(256), m = mh.getContext('2d'), mc = canvas(256), n = mc.getContext('2d'); m.fillStyle = '#000'; m.fillRect(0, 0, 256, 256); n.fillStyle = '#20242a'; n.fillRect(0, 0, 256, 256);
  for (let j = -1; j <= 16; j++) for (let i = -1; i <= 16; i++) { const x = i * 16 + (j & 1) * 8, y = j * 16; for (const [g, w, col] of [[m, 5.4, '#777'], [m, 2.6, '#fff'], [n, 5.0, '#8e949c'], [n, 1.6, '#e8ecf0']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, 8.6, 7.6, (j & 1 ? .45 : -.45), 0, 7); g.stroke(); } }

  // an ostrich plume's vane: hundreds of fine curling barbs, cut out by alpha
  const fv = canvas(256, 512), v = fv.getContext('2d'); v.lineCap = 'round';
  for (let i = 0; i < 170; i++) { const y = 500 - rnd() * 470, side = rnd() < .5 ? -1 : 1, len = 70 + rnd() * 58, g = 170 + rnd() * 85 | 0, up = 24 + rnd() * 50; v.strokeStyle = `rgb(${g},${g},${g})`; v.lineWidth = 1.0 + rnd() * 1.6; v.beginPath(); v.moveTo(128, y); v.bezierCurveTo(128 + side * len * .4, y - up, 128 + side * len * .75, y - up - 6 + rnd() * 16, 128 + side * len, y - up + 14 + rnd() * 30); v.stroke(); }
  v.fillStyle = '#d8d8d8'; v.fillRect(125, 20, 6, 480);

  // ---- cloth: colour, a height for the weave and embroidery, and roughness (G) / metalness (B) so only the thread shines
  const cloth = paint => {
    const S = 1024, col = canvas(S), hgt = canvas(S), rm = canvas(S), C = col.getContext('2d'), H = hgt.getContext('2d'), M = rm.getContext('2d');
    H.fillStyle = '#606060'; H.fillRect(0, 0, S, S); M.fillStyle = 'rgb(0,235,0)'; M.fillRect(0, 0, S, S);
    const all = fn => { for (const g of [C, H, M]) { g.save(); fn(g); g.restore(); } };
    // thread: draws the same path into colour, height (raised) and the metal mask
    const thread = (path, colour, { width = 0, metal = true } = {}) => { const styles = [colour, width ? '#d0d0d0' : '#c4c4c4', metal ? 'rgb(0,95,235)' : 'rgb(0,200,0)']; [C, H, M].forEach((g, k) => { g.save(); g.beginPath(); path(g); if (width) { g.strokeStyle = styles[k]; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.stroke(); } else { g.fillStyle = styles[k]; g.fill(); } g.restore(); }); };
    paint({ C, H, M, S, thread, all });
    // weave
    const d = C.getImageData(0, 0, S, S), h = H.getImageData(0, 0, S, S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4, w = ((i % 4 < 2) !== (j % 4 < 2) ? 9 : -9) + (rnd() - .5) * 22, f = 1 + w / 260; d.data[o] *= f; d.data[o + 1] *= f; d.data[o + 2] *= f; const v = h.data[o] + w * .8; h.data[o] = h.data[o + 1] = h.data[o + 2] = v; } C.putImageData(d, 0, 0); H.putImageData(h, 0, 0);
    const t = { map: tex(col, true, false), normalMap: normalOf(hgt, 2.2, false), rm: tex(rm, false, false) }; return t;
  };
  const circle = (x, y, r) => g => { g.arc(x, y, r, 0, 7); };
  const poly = pts => g => { g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.closePath(); };
  const lines = pts => g => { g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); };
  // the four edges of the sheet, as a transform: draw(g-space) with x along the edge (0..len), y inward
  const edges = (S, fn) => { for (const [tx, ty, rot] of [[0, 0, 0], [S, 0, Math.PI / 2], [S, S, Math.PI], [0, S, -Math.PI / 2]]) fn(p => { const c = Math.cos(rot), s = Math.sin(rot); return [tx + p[0] * c - p[1] * s, ty + p[0] * s + p[1] * c]; }); };

  const mamluk = () => cloth(({ C, S, thread }) => {
    const gold = '#e2ad3c', pale = '#f3d68a', g2 = '#a5761f';
    C.fillStyle = '#6d0a14'; C.fillRect(0, 0, S, S); speckle(C, S, S, 500, 0, 90, 8, 40, .05);
    edges(S, P => { for (const [y, w] of [[10, 9], [28, 4], [112, 4], [128, 9]]) thread(lines([P([y, y]), P([S - y, y])]), gold, { width: w }); for (let x = 70; x < S - 60; x += 74) { thread(poly([P([x, 38]), P([x + 30, 70]), P([x, 102]), P([x - 30, 70])]), g2); thread(circle(...P([x, 70]), 13), pale); thread(circle(...P([x + 37, 70]), 7), gold); thread(lines([P([x + 6, 44]), P([x + 37, 62]), P([x + 68, 44])]), gold, { width: 3 }); thread(lines([P([x + 6, 96]), P([x + 37, 78]), P([x + 68, 96])]), gold, { width: 3 }); } });
    // the round Mamluk blazon: three fields with a cup in the middle one, on each flank and the rump
    const blazon = (x, y, r, rot) => { const T = (px, py) => [x + px * Math.cos(rot) - py * Math.sin(rot), y + px * Math.sin(rot) + py * Math.cos(rot)]; thread(circle(x, y, r), '#12351f', { metal: false }); thread(circle(x, y, r), gold, { width: 10 }); thread(circle(x, y, r + 16), pale, { width: 4 }); for (const d of [-.33, .33]) thread(lines([T(-r * .93, d * r), T(r * .93, d * r)]), gold, { width: 7 }); thread(poly([T(-r * .34, -r * .24), T(r * .34, -r * .24), T(r * .10, r * .06), T(r * .07, r * .18), T(r * .2, r * .27), T(-r * .2, r * .27), T(-r * .07, r * .18), T(-r * .10, r * .06)]), pale); for (let k = -2; k <= 2; k++) { thread(circle(...T(k * r * .24, -r * .6 + Math.abs(k) * r * .05), r * .07), gold); thread(circle(...T(k * r * .24, r * .6 - Math.abs(k) * r * .05), r * .07), gold); } for (let k = 0; k < 28; k++) { const an = k / 28 * 6.283; thread(circle(x + Math.cos(an) * (r + 34), y + Math.sin(an) * (r + 34), 7), gold); } };
    blazon(232, 430, 92, Math.PI / 2); blazon(S - 232, 430, 92, -Math.PI / 2); blazon(232, 800, 62, Math.PI / 2); blazon(S - 232, 800, 62, -Math.PI / 2);
    for (let y = 185; y < S - 160; y += 58) for (let x = 185 + (y / 58 & 1) * 29; x < S - 160; x += 58) { if ([[232, 430, 150], [S - 232, 430, 150], [232, 800, 115], [S - 232, 800, 115]].some(([a, b2, r]) => Math.hypot(x - a, y - b2) < r)) continue; thread(poly([[x, y - 10], [x + 3, y - 3], [x + 10, y], [x + 3, y + 3], [x, y + 10], [x - 3, y + 3], [x - 10, y], [x - 3, y - 3]]), g2); }
  });
  const roman = () => cloth(({ C, S, thread }) => {
    const gold = '#d9a441', cream = '#e8d9b0';
    C.fillStyle = '#7c150f'; C.fillRect(0, 0, S, S); speckle(C, S, S, 700, 0, 120, 6, 34, .06);
    edges(S, P => { thread(lines([P([12, 12]), P([S - 12, 12])]), cream, { width: 10, metal: false }); thread(lines([P([104, 104]), P([S - 104, 104])]), cream, { width: 8, metal: false }); for (let x = 108; x < S - 160; x += 72) thread(lines([[0, 84], [0, 34], [54, 34], [54, 70], [22, 70], [22, 52], [38, 52]].map(([px, py]) => P([x + px, py])).concat([P([x + 38, 52])])), gold, { width: 9 }); for (let x = 108; x < S - 160; x += 72) thread(lines([P([x, 84]), P([x + 72, 84])]), gold, { width: 9 }); });
    const laurel = (x, y, r) => { for (const side of [-1, 1]) for (let k = 1; k < 13; k++) { const an = Math.PI / 2 + side * k * .23, px = x + Math.cos(an) * r, py = y + Math.sin(an) * r; for (const o of [-1, 1]) thread(g => g.ellipse(px + Math.cos(an) * o * 11, py + Math.sin(an) * o * 11, 17, 7, an + Math.PI / 2 - side * o * .6, 0, 7), gold); } thread(g => g.arc(x, y, r, -Math.PI * .42, Math.PI * 1.42), gold, { width: 5 }); thread(circle(x, y, r * .34), gold, { width: 8 }); for (let k = 0; k < 8; k++) { const an = k / 8 * 6.283; thread(lines([[x + Math.cos(an) * r * .42, y + Math.sin(an) * r * .42], [x + Math.cos(an + .16) * r * .58, y + Math.sin(an + .16) * r * .58], [x + Math.cos(an) * r * .72, y + Math.sin(an) * r * .72]]), cream, { width: 6, metal: false }); } };
    laurel(235, 470, 105); laurel(S - 235, 470, 105); laurel(235, 800, 66); laurel(S - 235, 800, 66);
  });
  const pharaoh = () => cloth(({ C, S, thread, all }) => {
    const gold = '#eeb93e', lapis = '#10307a', turq = '#0f8f86', red = '#a32b12', cream = '#eadcae';
    C.fillStyle = cream; C.fillRect(0, 0, S, S);
    // rishi feather pattern, pointing down each flank from the spine
    for (const side of [-1, 1]) for (let row = 9; row >= 0; row--) for (let k = 0; k < 24; k++) { const x = S / 2 + side * (20 + row * 46), y = 20 + k * 46 + (row & 1) * 23, col = [turq, lapis, red, turq, lapis][row % 5]; const f = g => { g.moveTo(x, y - 23); g.quadraticCurveTo(x + side * 62, y - 22, x + side * 66, y); g.quadraticCurveTo(x + side * 62, y + 22, x, y + 23); g.closePath(); }; thread(f, col, { metal: false }); thread(f, gold, { width: 5 }); thread(lines([[x + side * 8, y], [x + side * 52, y]]), gold, { width: 3 }); }
    thread(lines([[S / 2, 0], [S / 2, S]]), gold, { width: 26 }); for (let y = 30; y < S; y += 46) thread(circle(S / 2, y, 9), lapis, { metal: false });
    edges(S, P => { const cols = [lapis, cream, red, cream, turq, cream]; for (let x = 0, k = 0; x < S; x += 34, k++) thread(poly([P([x, 14]), P([x + 34, 14]), P([x + 34, 74]), P([x, 74])]), cols[k % 6], { metal: false }); for (const [y, w] of [[7, 14], [78, 12], [100, 7]]) thread(lines([P([0, y]), P([S, y])]), gold, { width: w }); });
  });
  const sofreh = () => cloth(({ C, S, thread, all }) => {
    C.fillStyle = '#e9e6dc'; C.fillRect(0, 0, S, S); for (let i = 0; i < S; i += 64) { C.fillStyle = 'rgba(26,86,160,.55)'; C.fillRect(i, 0, 32, S); C.fillRect(0, i, S, 32); }
    // the oilcloth print: lemons and tomatoes
    for (let k = 0; k < 44; k++) { const x = 80 + rnd() * (S - 160), y = 80 + rnd() * (S - 160), lemon = k & 1; thread(g => g.ellipse(x, y, lemon ? 28 : 24, lemon ? 20 : 23, rnd() * 3, 0, 7), lemon ? '#e8c51e' : '#c22a17', { metal: false }); thread(g => g.ellipse(x + 8, y - 22, 14, 6, -.6, 0, 7), '#2f7a22', { metal: false }); }
    // tea glass rings and a molokhia splash
    C.strokeStyle = 'rgba(130,70,15,.45)'; C.lineWidth = 7; for (const [x, y] of [[360, 250], [392, 266], [700, 880], [180, 660]]) { C.beginPath(); C.arc(x, y, 38, 0, 5.4); C.stroke(); }
    for (let k = 0; k < 60; k++) { C.fillStyle = 'rgba(38,84,18,.75)'; C.beginPath(); C.arc(760 + (rnd() - .5) * 130, 220 + (rnd() - .5) * 110, 2 + rnd() * rnd() * 26, 0, 7); C.fill(); }
    // the name plate on each flank, raised in the weave like the rest of the print
    for (const [x, rot] of [[215, Math.PI / 2], [S - 215, -Math.PI / 2]]) all(g => { g.translate(x, 400); g.rotate(rot); g.scale(.86, .9); if (g !== C) return; g.fillStyle = '#fdf6dc'; g.fillRect(-240, -66, 480, 132); g.strokeStyle = '#b3200f'; g.lineWidth = 10; g.strokeRect(-228, -54, 456, 108); g.fillStyle = '#b3200f'; g.font = '900 82px "Segoe UI", Tahoma, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('فارس المطبخ', 0, 6); });
  });
  const mailMap = tex(mc, true), mailNormal = normalOf(mh, 2.5); for (const t of [mailMap, mailNormal]) t.repeat.set(2.6, 1.8);
  const memo = {}, lazy = (k, f) => memo[k] ||= f();
  return { vane: tex(fv, true, false), wear: tex(wr, false), grain: normalOf(gh, 1.6), leather: tex(lc, true), mailMap, mailNormal, cloth: k => lazy(k, { mamluk, roman, pharaoh, sofreh }[k]) };
}

const NOISE = `float hg3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float hgn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hg3(i), hg3(i + vec3(1,0,0)), f.x), mix(hg3(i + vec3(0,1,0)), hg3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hg3(i + vec3(0,0,1)), hg3(i + vec3(1,0,1)), f.x), mix(hg3(i + vec3(0,1,1)), hg3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

export function materials(tex, U) {
  // [colour, metalness, roughness, extra]
  const metal = (color, rough = .42) => ({ color, metalness: 1, roughness: rough, roughnessMap: tex.wear, normalMap: tex.grain, normalScale: new THREE.Vector2(.22, .22), envMapIntensity: 1.25 });
  const hide = (color, rough = .66) => ({ color, roughness: rough, map: tex.leather, normalMap: tex.grain, normalScale: new THREE.Vector2(.55, .55) });
  const flat = (color, rough = .7, more) => ({ color, roughness: rough, ...more });
  const plume = (color, emissive) => ({ color, emissive, emissiveMap: tex.vane, map: tex.vane, roughness: .85, alphaTest: .42, side: THREE.DoubleSide });
  const DEF = {
    steel: () => metal(0xb9bec8, .40), metal: () => metal(0xb9bec8, .40), gold: () => metal(0xe8b64e, .38), gild: () => metal(0xf0bd52, .36), bronze: () => metal(0xc08346, .44), bronzeB: () => metal(0xe0a860, .34), brass: () => metal(0xc9a14a, .45), aluminium: () => metal(0xc4c6c8, .55), tin: () => metal(0xaab2b8, .62),
    leather: () => hide(0x6a2a16), trim: () => hide(0xa9763c), thong: () => hide(0x3a1d0e, .8), strap: () => hide(0x431a0d),
    lacquer: () => flat(0x0b1c4e, .22, { metalness: .35 }), lapis: () => flat(0x0a1f78, .2, { metalness: .3 }), carnelian: () => flat(0x8f1c05, .16, { metalness: .25 }), turquoise: () => flat(0x07756e, .22, { metalness: .25 }), gem: () => flat(0x6e0409, .08, { metalness: .4 }),
    threadRed: () => flat(0x8c0a10, .72), threadBlue: () => flat(0x123a8c, .72), threadGold: () => flat(0xb8862a, .5, { metalness: .5 }), threadWhite: () => flat(0xd8d2c0, .8),
    plumeWhite: () => plume(0xfffaea, 0x26231d), plumeRed: () => plume(0xd0141c, 0x240305), plumeBlue: () => plume(0x2058d8, 0x030a1e), duPink: () => plume(0xff2f86, 0x2a0414), duYellow: () => plume(0xffc21a, 0x2a1c02), duGreen: () => plume(0x2fd455, 0x03200a), quill: () => flat(0xd9c694, .55),
    handle: () => flat(0x0d0d10, .45, { metalness: .2 }), redHandle: () => flat(0x8a0b0b, .4), molokhia: () => flat(0x0d3a05, .12), blue: () => flat(0x0b3f9e, .55), white: () => flat(0xd9d8d0, .6), rope: () => hide(0xa9834a, .95), peg: () => flat(0xc4140e, .35),
    pink: () => flat(0xd91a68, .85), green: () => flat(0x1d9a34, .85), yellow: () => flat(0xf0b309, .85), linen: () => hide(0x8d7a55, .9),
    mail: () => ({ map: tex.mailMap, normalMap: tex.mailNormal, metalness: .85, roughness: .45, side: THREE.DoubleSide }),
    ...Object.fromEntries(['mamluk', 'roman', 'pharaoh', 'sofreh'].map(k => ['cloth_' + k, () => { const c = tex.cloth(k); return { map: c.map, normalMap: c.normalMap, roughnessMap: c.rm, metalnessMap: c.rm, metalness: 1, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 1.1 }; }])),
  };
  // the same noise edge as the horse: nothing of the gear shows before the horse has formed there
  const patch = m => { m.onBeforeCompile = s => { s.uniforms.form = U.form; s.uniforms.T = U.T; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rp; varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = rp;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float form, T; varying vec3 vR;\n' + NOISE).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat de = 1.; if (form < .999) { float dn = hgn(vR * 14.) * .50 + hgn(vR * 41.) * .32 + hgn(vR * 117.) * .18; de = form * 1.18 - .09 - dn; if (de < 0.) discard; }').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (form < .985) totalEmissiveRadiance += vec3(.05, .85, .70) * (1. - smoothstep(0., .045, de)) * 2.6;'); }; m.customProgramCacheKey = () => 'horsegear'; return m; };
  const live = {}, still = {}, make = k => { const d = DEF[k]; if (!d) console.warn('horsegear: no material', k); return new THREE.MeshStandardMaterial((d || DEF.steel)()); };
  return { live: k => live[k] ||= patch(make(k)), still: k => still[k] ||= make(k) };
}
