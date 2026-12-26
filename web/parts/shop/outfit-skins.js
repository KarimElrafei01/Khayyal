// Materials of the suit kits. Each kit is computed from the bind pose in metres, so it stays on the body as he moves,
// with painted canvas textures for the pieces that need drawing (broad collar, tiraz, appliqué, shirt number).
import * as THREE from 'three';
const { sin, cos, PI, min, max, abs } = Math, TAU = PI * 2;

// ---------------------------------------------------------------- canvas textures
const cv = (w, h, fn, { repeat = false, data = false } = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (!data) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const speckle = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < .5 ? `rgba(0,0,0,${a * rnd()})` : `rgba(255,255,255,${a * rnd()})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } };
const weave = (g, w, h, a) => { for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(0,0,0,${a * (.4 + rnd() * .6)})`; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,255,255,${a * .6 * rnd()})`; g.fillRect(x, 0, 1, h); } };
const star = (g, x, y, r1, r2, n, rot = 0) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * PI + rot, r = i % 2 ? r2 : r1; g[i ? 'lineTo' : 'moveTo'](x + cos(a) * r, y + sin(a) * r); } g.closePath(); };
// an appliqué piece: cut cloth laid on the ground with a turned edge and hand stitches
const patch = (g, fill, path) => { path(); g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 7; g.shadowOffsetY = 3; g.fillStyle = fill; g.fill(); g.restore(); path(); g.save(); g.clip(); path(); g.setLineDash([7, 6]); g.lineWidth = 9; g.strokeStyle = 'rgba(255,238,200,.55)'; g.stroke(); g.restore(); g.setLineDash([]); };
const KH = { blue: '#14306e', red: '#a8201c', yellow: '#e0a02a', green: '#146b4c', cream: '#ead9b0', black: '#1a1210', turq: '#1c8a8f' };
const lotus = (g, x, y, s, a) => { g.save(); g.translate(x, y); g.rotate(a); for (const [r, c, L, w] of [[-1.05, KH.green, .8, .24], [1.05, KH.green, .8, .24], [-.55, KH.turq, 1, .27], [.55, KH.turq, 1, .27], [0, KH.red, 1.18, .3]]) { g.save(); g.rotate(r); patch(g, c, () => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-w * s, -L * s * .55, 0, -L * s); g.quadraticCurveTo(w * s, -L * s * .55, 0, 0); }); g.restore(); } patch(g, KH.yellow, () => { g.beginPath(); g.arc(0, 0, s * .2, 0, TAU); }); g.restore(); };
const medallion = (g, x, y, r) => {
  patch(g, KH.cream, () => star(g, x, y, r, r * .86, 16)); patch(g, KH.red, () => star(g, x, y, r * .85, r * .62, 8, PI / 8)); patch(g, KH.green, () => star(g, x, y, r * .66, r * .5, 8));
  for (let i = 0; i < 8; i++) lotus(g, x + cos(i * PI / 4) * r * .2, y + sin(i * PI / 4) * r * .2, r * .24, i * PI / 4 + PI / 2);
  patch(g, KH.yellow, () => star(g, x, y, r * .25, r * .17, 8, PI / 8)); patch(g, KH.blue, () => { g.beginPath(); g.arc(x, y, r * .1, 0, TAU); });
};
const khTile = () => cv(512, 512, (g, w) => { g.fillStyle = KH.blue; g.fillRect(0, 0, w, w); weave(g, w, w, .16); medallion(g, 256, 256, 215); for (const [x, y] of [[0, 0], [w, 0], [0, w], [w, w]]) { patch(g, KH.yellow, () => star(g, x, y, 118, 62, 8)); patch(g, KH.red, () => star(g, x, y, 70, 42, 8, PI / 8)); } for (const [x, y] of [[256, 0], [256, w], [0, 256], [w, 256]]) patch(g, KH.turq, () => star(g, x, y, 42, 20, 4)); speckle(g, w, w, 2500, .1); }, { repeat: true });
const khPanel = () => cv(768, 1200, (g, w, h) => {
  g.fillStyle = KH.red; g.fillRect(0, 0, w, h); g.fillStyle = KH.cream; g.fillRect(34, 34, w - 68, h - 68); g.fillStyle = KH.blue; g.fillRect(48, 48, w - 96, h - 96); weave(g, w, h, .14);
  g.fillStyle = KH.black; g.fillRect(122, 122, w - 244, h - 244); g.fillStyle = KH.cream; g.fillRect(132, 132, w - 264, h - 264); weave(g, w, h, .08);
  for (let x = 88; x <= w - 80; x += 74) { lotus(g, x, 108, 34, 0); lotus(g, x, h - 108, 34, PI); } for (let y = 170; y <= h - 160; y += 78) { lotus(g, 62, y, 34, PI / 2); lotus(g, w - 62, y, 34, -PI / 2); }
  medallion(g, w / 2, h / 2, 235); for (const [x, y] of [[132, 132], [w - 132, 132], [132, h - 132], [w - 132, h - 132]]) { g.save(); g.beginPath(); g.rect(132, 132, w - 264, h - 264); g.clip(); medallion(g, x, y, 190); g.restore(); }
  for (const y of [h / 2 - 340, h / 2 + 340]) { patch(g, KH.green, () => star(g, w / 2, y, 90, 55, 8)); patch(g, KH.yellow, () => star(g, w / 2, y, 50, 24, 8, PI / 8)); for (const s of [-1, 1]) lotus(g, w / 2 + s * 120, y + 18, 48, s * .5); }
  speckle(g, w, h, 7000, .09);
});
// the broad collar: painted rows of faience drops, gold and carnelian beads; u goes round the neck, v outwards
const usekh = () => cv(1024, 256, (g, w, h) => {
  g.fillStyle = '#8a5d12'; g.fillRect(0, 0, w, h);
  const bead = (x, y, rx, ry, c) => { const gr = g.createRadialGradient(x - rx * .35, y - ry * .35, 1, x, y, max(rx, ry) * 1.1); gr.addColorStop(0, '#fff6d0'); gr.addColorStop(.25, c); gr.addColorStop(1, '#1b0f04'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
  const row = (y, rx, ry, cs) => { const n = Math.round(w / (rx * 2)); for (let i = 0; i < n; i++) bead((i + .5) * w / n, y, w / n / 2 - .5, ry, cs[i % cs.length]); };
  const gold = '#e8b63c'; row(9, 7, 8, [gold]); row(36, 6, 19, ['#1d46a8', gold, '#1f9d93']); row(61, 6, 6, [gold]); row(92, 9, 24, ['#1f9d93', '#1f9d93', '#a92d16']); row(121, 5, 5, [gold]); row(150, 7, 23, ['#1d46a8', '#e8b63c']); row(178, 6, 6, [gold]); row(214, 12, 28, ['#a92d16', '#1d46a8', '#1f9d93']); row(248, 8, 8, [gold]);
}, { repeat: true });
// Mamluk tiraz band: the sultan's formula in gold on black between two cords
const tiraz = () => cv(1024, 128, (g, w, h) => {
  g.fillStyle = '#16100c'; g.fillRect(0, 0, w, h); weave(g, w, h, .2); g.fillStyle = '#d9a640'; for (const y of [6, 16, h - 20, h - 9]) g.fillRect(0, y, w, 4);
  g.font = 'bold 62px "Amiri","Scheherazade New","Times New Roman",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('عز لمولانا السلطان', w / 2, h / 2 + 4, w - 40); speckle(g, w, h, 900, .2);
}, { repeat: true });
// the shirt: an original crest (eight-pointed star and crescent over the Nile) and the back print
const crest = () => cv(256, 256, (g) => { g.fillStyle = '#f2ead8'; g.beginPath(); g.moveTo(28, 26); g.lineTo(228, 26); g.quadraticCurveTo(232, 180, 128, 244); g.quadraticCurveTo(24, 180, 28, 26); g.fill(); g.lineWidth = 10; g.strokeStyle = '#d4a030'; g.stroke(); g.fillStyle = '#14100e'; g.font = 'bold 44px Arial'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText('خيّال', 128, 78); g.fillStyle = '#b3141b'; star(g, 128, 132, 44, 26, 8); g.fill(); g.strokeStyle = '#1c6fa8'; g.lineWidth = 9; for (const y of [190, 207]) { g.beginPath(); for (let x = 68; x <= 188; x += 5) g.lineTo(x, y + 6 * sin(x / 13)); g.stroke(); } });
const backPrint = () => cv(512, 640, (g, w) => { g.clearRect(0, 0, w, 640); g.textAlign = 'center'; g.direction = 'rtl'; g.fillStyle = '#f4efe2'; g.strokeStyle = '#111'; g.lineWidth = 9; g.font = 'bold 116px Arial'; g.strokeText('خيّال', 256, 130); g.fillText('خيّال', 256, 130); g.font = 'bold 420px Arial'; g.strokeText('10', 256, 560); g.fillText('10', 256, 560); });
export const nemesStripes = () => cv(512, 512, (g, w, h) => { for (let i = 0; i < 26; i++) { const y = i * h / 26; g.fillStyle = i % 2 ? '#12276b' : '#d8a634'; g.fillRect(0, y, w, h / 26 + 1); g.fillStyle = i % 2 ? '#0a1640' : '#7d5a14'; g.fillRect(0, y, w, 2); } weave(g, w, h, .12); speckle(g, w, h, 2500, .14); }, { repeat: true });
export const linen = (base, hem, trim) => cv(1024, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); weave(g, w, h, .13); if (hem) { g.fillStyle = hem; g.fillRect(0, h - 70, w, 70); g.fillStyle = trim; g.fillRect(0, h - 70, w, 8); g.fillRect(0, h - 16, w, 8); for (let x = 16; x < w; x += 40) { star(g, x, h - 39, 16, 8, 8); g.fill(); } } speckle(g, w, h, 5000, .08); }, { repeat: true });
export const strap = (leather, metal) => cv(128, 512, (g, w, h) => { g.fillStyle = leather; g.fillRect(0, 0, w, h); speckle(g, w, h, 2500, .22); g.strokeStyle = 'rgba(245,215,160,.55)'; g.lineWidth = 4; g.setLineDash([10, 8]); g.strokeRect(14, -10, w - 28, h - 80); g.setLineDash([]); g.fillStyle = metal; for (let y = 60; y < h - 120; y += 90) { g.beginPath(); g.arc(w / 2, y, 22, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(w / 2, y, 8, 0, TAU); g.fill(); g.fillStyle = metal; } g.fillRect(0, h - 80, w, 80); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, h - 80, w, 6); }, { repeat: true });
export { khTile, khPanel, tiraz };

// ---------------------------------------------------------------- shader material
const NOISE = `
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float sm(float a, float b, float x){ return smoothstep(a, b, x); }
vec3 srgb(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
// threads of cloth, scales, mail rings and a bump from a height
float weav(vec2 u, float s){ vec2 q = u / s; return (.5 + .5 * sin(q.x * 6.2832)) * (.5 + .5 * sin(q.y * 6.2832)); }
vec3 scales(vec2 u, float s){ vec2 q = u / s; float best = 1e9, d = 0., id = 0.; for (int k = -1; k <= 1; k++) { float row = floor(q.y * 1.7) + float(k); vec2 c = vec2(floor(q.x - .5 * mod(row, 2.) + .5) + .5 * mod(row, 2.), row / 1.7); vec2 r = q - c; float e = length(vec2(r.x, r.y * .85)); if (e < .62 && row < best) { best = row; d = e; id = h31(vec3(c, 3.)); } } return vec3(d / .62, id, abs(q.x - floor(q.x + .5))); }
vec2 mail(vec2 u, float s){ float best = 0., sh = 0.; for (int i = 0; i < 2; i++) { vec2 q = u / s + float(i) * .5; vec2 f = fract(q) - .5; float r = length(f * vec2(1., 1.18)); float ring = sm(.14, .02, abs(r - .34)); if (ring > best) { best = ring; sh = .5 + .5 * f.y; } } return vec2(best, sh); }
vec3 bumpN(vec3 N, float h){ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - g); }
vec2 seg(vec3 p, vec3 a, vec3 b){ vec3 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return vec2(length(p - a - d * t), t); }
// which part of the body this is: 0 torso, 1 arm, 2 hand, 3 leg; L = (metres round, metres along the limb or height)
float part(vec3 p, out vec2 L, out float along){
  vec3 q = vec3(abs(p.x), p.y, p.z);
  const vec3 SH = vec3(.200, 1.492, .022), EL = vec3(.403, 1.296, .023), WR = vec3(.546, 1.158, .228), HP = vec3(.105, 1.0, .0), KN = vec3(.155, .563, .032), AN = vec3(.209, .078, .014);
  vec2 u = seg(q, SH, EL), f = seg(q, EL, WR); float R = 0.; along = p.y; L = vec2(atan(p.x, p.z - .03) * .16, p.y);
  if (q.x > .185 && q.y > .9 && min(u.x, f.x) < .125 + step(.99, f.y) * .14) {
    bool fore = f.x < u.x; vec3 a = fore ? EL : SH, d = normalize((fore ? WR : EL) - a), r = q - a, e1 = normalize(cross(d, vec3(0., 0., 1.))), e2 = cross(d, e1); float t = dot(r, d);
    along = (fore ? .28 : 0.) + t; L = vec2(atan(dot(r, e2), dot(r, e1)) * .05, along); R = (fore && t > .262) ? 2. : 1.;
  }
  else if (p.y < 1.0 - .25 * max(0., .08 - q.x)) { vec2 t1 = seg(q, HP, KN), t2 = seg(q, KN, AN); vec3 c = t1.x < t2.x ? mix(HP, KN, t1.y) : mix(KN, AN, t2.y); along = 1.0 - p.y; L = vec2(atan(q.x - c.x, p.z - c.z) * .075, p.y); R = 3.; }
  return R;
}
`;
export function skin(key, code, { head = '', uni = {}, sheen = 0, sheenColor = 0x000000, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: .6, specularIntensity: .6, sheen, sheenColor: new THREE.Color(sheenColor), sheenRoughness: .45, side });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP, vBN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP = position; vBN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP, vBN;\n' + head).replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + NOISE)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 p = vBP, nb = normalize(vBN); float H = 0., px = length(fwidth(vBP)), fine = sm(.0022, .0006, px), mott = n3(p * 28.) * .6 + n3(p * 75.) * .4, along; vec2 L; float R = part(p, L, along), q = abs(p.x); vec3 col = vec3(.1); float ro = .6, me = 0.;
${code}
diffuseColor.rgb = col; roughnessFactor = ro; metalnessFactor = me; normal = bumpN(normal, H); }`);
  };
  m.customProgramCacheKey = () => 'outfit-' + key; return m;
}
const T = t => ({ value: t });
const BRONZE = `col = srgb(150., 96., 62.) * (.85 + .28 * mott); col = mix(col, col * vec3(1.1, .85, .8), sm(.55, .8, n3(p * 130.))); ro = .48 + .15 * n3(p * 300.); H += n3(p * 420.) * .00012 * fine;`;
const CLOTH = (c, t = '.0022') => `col = ${c} * (.82 + .3 * mott); float wv = weav(L, ${t}); col *= mix(1., .7 + .55 * wv, fine); ro = .86; H += wv * .0002 * fine;`;
const GOLD = (h = 0) => `col = srgb(228., 172., 62.) * (.86 + .26 * mott); me = .95; ro = .26 + .14 * n3(p * 90.);`;

// ---------------------------------------------------------------- the mask keeps his glowing visor in every kit
export function maskMat(info, key, cloth, hard, trim, glow) {
  const [, ey, ez] = info.eye, f = x => x.toFixed(5), v = c => `vec3(${c.map(f).join(',')})`, lin = h => { const c = new THREE.Color(h); return v([c.r, c.g, c.b]); };
  return skin('mask-' + key, `
    float k = weav(L, .0021), vz = abs(p.x), vs = max(abs(p.y - (${f(ey)} + .004 + .17 * vz)) - (.0090 + .0050 * sm(.008, .045, vz) - .0110 * sm(.046, .088, vz)), ${f(ez)} - .080 - p.z), gl = sm(.0004, -.0004, vs), rim = sm(.0062, .0048, vs) * (1. - gl);
    float jd = max(max(p.y - (${f(ey)} - .026 + .42 * vz - 1.2 * vz * vz), ${f(ez)} - .112 + .25 * (${f(ey)} - .05 - p.y) - p.z), ${f(ey)} - .150 + .35 * vz - p.y), jw = sm(.0003, -.0005, jd) * (1. - rim) * (1. - gl);
    col = ${lin(cloth)} * (.8 + .4 * mott) * mix(1., .65 + .6 * k, fine); ro = .72; H += k * .0002 * fine * (1. - gl);
    col = mix(col, ${lin(hard)} * (.85 + .3 * mott), jw); ro = mix(ro, .32, jw); me = jw * .9;
    float line = max(sm(.0022, .0012, abs(jd)), max(sm(.0022, .0012, abs(vs - .0085)), sm(.0022, .0012, abs(vz - .004)) * step(${f(ey)} + .026, p.y))) * (1. - gl);
    col = mix(col, ${lin(trim)}, line); me = mix(me, .95, line); ro = mix(ro, .24, line); H += line * .0007;
    float vent = sm(.0011, .0006, abs(fract((p.y - ${f(ey)}) / .0065 + vz * 12.) - .5) * .0065) * step(.027, vz) * step(vz, .044) * step(${f(ey)} - .092, p.y) * step(p.y, ${f(ey)} - .064) * jw; col *= 1. - .85 * vent; H -= vent * .001;
    col = mix(col, vec3(.008), rim); ro = mix(ro, .25, rim);
    float dep = clamp(-vs / .012, 0., 1.), core = sm(.0016, .0003, abs(p.y - (${f(ey)} + .004 + .17 * vz))) * sm(.078, .055, vz);
    col = mix(col, vec3(.004), gl); ro = mix(ro, .16, gl); me *= 1. - gl;
    totalEmissiveRadiance += gl * ${lin(glow)} * (.5 * dep * dep + 2.4 * core + .35 * sm(.0055, .0, abs(p.y - (${f(ey)} + .004 + .17 * vz))));`);
}

// ---------------------------------------------------------------- the five kits: body and boots
export function kits(info) {
  const collar = T(usekh()), band = T(tiraz()), tile = T(khTile()), badge = T(crest()), print = T(backPrint()), K = {};
  // PHARAOH: gilded feathered corselet, broad collar, bronzed limbs with armlets
  K.pharaoh = {
    mask: maskMat(info, 'pharaoh', 0x0b1330, 0xc99a3a, 0xf2c14e, 0x3fb4ff),
    body: skin('pharaoh', `
      if (R < .5) {
        if (p.y > 1.16) { vec3 s = scales(vec2(L.x, p.y), .032); ${GOLD()} float rib = sm(.05, .0, s.z) ; vec3 inlay = s.y < .33 ? srgb(30., 70., 168.) : s.y < .56 ? srgb(30., 150., 140.) : col; float in_ = sm(.66, .6, s.x); col = mix(col, inlay * (.8 + .4 * mott), in_ * step(s.y, .56)); me = mix(me, .25, in_ * step(s.y, .56)); ro = mix(ro, .2, in_ * step(s.y, .56)); H += (1. - s.x * s.x) * .0022 + rib * .0005; col *= 1. - .55 * sm(.86, 1., s.x); }
        else { ${CLOTH('srgb(226., 214., 186.)')} float pl = abs(fract(L.x / .018) - .5); H += pl * .0015; col *= .82 + .36 * pl; }
        float hem = sm(.006, .004, abs(p.y - 1.165)); if (hem > .5) { ${GOLD()} H += .0012; }
      } else { ${BRONZE}
        float arm = step(.5, R) * step(R, 1.5), a1 = arm * (sm(.028, .026, abs(along - .14)) + sm(.012, .01, abs(along - .50)) );
        float a2 = step(2.5, R) * sm(.02, .018, abs(p.y - .475)); float a = clamp(a1 + a2, 0., 1.);
        if (a > .01) { vec3 g = srgb(228., 172., 62.); float inl = sm(.008, .006, abs(along - .14)) * arm; col = mix(col, mix(g, srgb(25., 62., 160.), inl * step(.5, fract(L.x / .02))), a); me = mix(me, .95 - .7 * inl, a); ro = mix(ro, .25, a); H += a * .0018 + sm(.5, 1., sin((along - .14) * 900.)) * .0004 * a; }
        if (R > 2.5 && p.y > .66) { ${CLOTH('srgb(226., 214., 186.)')} }
      }
      // the broad collar, from the neck out over chest, shoulders and back
      vec2 c = vec2(p.x * 1.0, (p.y - 1.632) * (p.z > .03 ? 1.22 : 1.45)); float rr = length(c), v = (rr - .070) / .135;
      if (v > 0. && v < 1. && p.y > 1.34) { vec4 t = texture2D(tCollar, vec2(atan(c.x, -c.y) * .477 + (p.z > .03 ? 0. : .5), 1. - v)); col = t.rgb; float lum = dot(t.rgb, vec3(.3, .6, .1)); me = .55; ro = .26; H += .0035 * sm(0., .06, v) * sm(1., .93, v) + lum * .002 + .0016 * abs(sin(v * 25.)); }
    `, { head: 'uniform sampler2D tCollar;', uni: { tCollar: collar } }),
    boots: skin('pharaoh-boots', `
      ${BRONZE}
      float so = sm(.026, .024, p.y), st = max(sm(.011, .009, abs(fract((p.y + .35 * q) / .07) - .5) * .07) * step(p.y, .3), sm(.011, .009, abs(q - .205 - .1 * p.z)) * step(p.y, .12) * step(.02, p.z)); st = max(st, sm(.01, .008, abs(p.y - .31)));
      if (max(so, st) > .01) { vec3 g = srgb(214., 158., 58.) * (.8 + .4 * mott); col = mix(col, g, max(so, st)); me = .85 * max(so, st); ro = mix(ro, .32, max(so, st)); H += st * .0022 + so * .001; }
      if (p.y > .31) { ${BRONZE} }
    `)
  };
  // MAMLUK: green silk, mail, rows of gold-damascened plates, tiraz bands
  K.mamluk = {
    mask: maskMat(info, 'mamluk', 0x0c2b1f, 0x8c8f94, 0xd9a640, 0xffb23a),
    body: skin('mamluk', `
      vec2 m = mail(L, .0125); vec3 steel = srgb(150., 154., 160.) * (.7 + .5 * mott);
      ${CLOTH('srgb(16., 84., 56.)')} float dam = sm(.55, .62, abs(sin(L.x * 90.) * sin(p.y * 90.) + .6 * sin((L.x + p.y) * 45.))); col *= 1. + .5 * dam * step(.5, R) * step(R, 1.5); ro = mix(.8, .5, dam);
      float isMail = 0.;
      if (R < .5) isMail = step(1.0, p.y); if (R > .5 && R < 1.5 && along < .17) isMail = 1.; if (R > 2.5 && p.y > .72) isMail = 1.;
      if (isMail > .5) { col = mix(vec3(.006), steel, m.x * (.55 + .6 * m.y)); me = .9 * m.x; ro = .34; H += m.x * .0016; }
      // plates: two columns over the belly and ribs, a gorget disc on the chest and back
      if (R < .5 && p.y > 1.05 && p.y < 1.33 && abs(p.x) < .13) { vec2 g = vec2((abs(p.x) - .004) / .042, (p.y - 1.05) / .056); vec2 f = fract(g) - .5; float e = max(abs(f.x) * .042, abs(f.y) * .056 * .75); float pl = sm(.0195, .0185, abs(f.x) * .042) * sm(.0255, .0245, abs(f.y) * .056) * step(.0, g.x);
        if (pl > .5) { col = steel * 1.15; me = .95; ro = .24 + .12 * n3(p * 200.); float bd = max(sm(.0022, .0012, abs(abs(f.x) * .042 - .0155)), sm(.0022, .0012, abs(abs(f.y) * .056 - .0215))); float ar = sm(.0016, .0006, abs(length(f * vec2(.042, .056)) - .009 - .0032 * cos(atan(f.y, f.x) * 6.))); float gi = max(bd, ar); col = mix(col, srgb(230., 176., 66.), gi); H += .0024 * (1. - 4. * f.x * f.x) + gi * .0004; } }
      vec2 dc = vec2(p.x, p.y - 1.40); float dr = length(dc), da = atan(dc.y, dc.x);
      if (R < .5 && dr < .072) { col = steel * 1.2; me = .95; ro = .22; float gi = max(sm(.003, .0015, abs(dr - .064)), max(sm(.002, .001, abs(dr - .048 - .007 * cos(da * 8.))), sm(.002, .001, abs(dr - .026 - .008 * abs(sin(da * 4.)))))); gi = max(gi, sm(.011, .009, dr)); col = mix(col, srgb(230., 176., 66.), gi); H += .006 * (1. - dr * dr / .0052) + gi * .0006; }
      // tiraz bands on the upper arms, gilt hem at the wrist
      if (R > .5 && R < 1.5 && along > .17 && along < .235) { vec4 t = texture2D(tBand, vec2(L.x / .157 * 1. + .5, (along - .17) / .065)); col = t.rgb; float g = step(.25, t.r); me = .8 * g; ro = mix(.7, .3, g); H += .001 + g * .0004; }
      if (R > .5 && R < 1.5 && abs(along - .53) < .012) { ${GOLD()} H += .0012; }
      if (R > 1.5 && R < 2.5) { col = srgb(70., 34., 18.) * (.8 + .4 * mott); ro = .55; me = 0.; H += n3(p * 500.) * .00015; }
    `, { head: 'uniform sampler2D tBand;', uni: { tBand: band }, sheen: .25, sheenColor: 0x2a6a4c }),
    boots: skin('mamluk-boots', `
      col = srgb(116., 30., 18.) * (.75 + .5 * mott); ro = .42 + .2 * n3(p * 300.); H += n3(p * 420.) * .00018 * fine;
      float so = sm(.026, .024, p.y); col = mix(col, vec3(.012), so);
      float g = max(sm(.006, .004, abs(p.y - .34)), max(sm(.004, .0025, abs(p.y - .30 - .012 * abs(sin(L.x * 110.)))), sm(.004, .0025, abs(q - .2 - .13 * p.y)) * step(.06, p.y) * step(p.z, .01)));
      col = mix(col, srgb(222., 170., 66.), g); me = .9 * g; ro = mix(ro, .28, g); H += g * .0012;
    `)
  };
  // ROMAN: red wool tunic under the armour (the plates and skirt are real geometry)
  K.roman = {
    mask: maskMat(info, 'roman', 0x3a0b08, 0x9aa0a8, 0xc9973f, 0xff5a36),
    body: skin('roman', `
      ${CLOTH('srgb(150., 24., 20.)', '.0028')}
      if ((R > .5 && R < 1.5 && along > .2) || R > 1.5 && R < 2.5 || (R > 2.5 && p.y < .80)) { ${BRONZE} }
      if (R > .5 && R < 1.5 && abs(along - .192) < .008) { col = srgb(212., 164., 66.) * (.8 + .4 * mott); ro = .5; me = .5; H += .001; }
    `, { sheen: .4, sheenColor: 0x6a1a14 }),
    boots: skin('roman-boots', `
      ${BRONZE}
      float so = sm(.022, .02, p.y);
      float la = max(sm(.0065, .005, abs(fract((p.y * 1. + q * .9 + p.z * .2) / .046) - .5) * .046), sm(.0065, .005, abs(fract((p.y - q * .9 - p.z * .2) / .046) - .5) * .046)) * step(p.y, .2);
      la = max(la, max(sm(.012, .01, abs(p.y - .21)), sm(.007, .005, abs(p.y - .24))));
      if (max(so, la) > .01) { vec3 lc = srgb(92., 50., 26.) * (.75 + .5 * mott); col = mix(col, lc, max(so, la)); ro = mix(ro, .55, max(so, la)); H += la * .0026; }
      float st = sm(.004, .003, length(vec2(fract(L.x / .024) - .5, 0.) * .024 + vec2(0., p.y - .021))); if (st > .4) { col = srgb(150., 150., 155.); me = .9; ro = .3; H += .001; }
    `)
  };
  // FOOTBALL: the red national-style shirt (original crest), black base layer, keeper's gloves
  K.football = {
    mask: maskMat(info, 'football', 0x8d0c10, 0x161616, 0xf2efe6, 0xffffff),
    body: skin('football', `
      ${CLOTH('srgb(196., 16., 24.)', '.0016')} ro = .68; float dots = step(.72, weav(L, .004)); col *= 1. - .18 * dots * step(.6, abs(p.x) * 7.);
      float chev = sm(.012, .010, abs(p.y - 1.245 - abs(p.x) * .35)) + sm(.006, .004, abs(p.y - 1.215 - abs(p.x) * .35)); if (R < .5) col = mix(col, srgb(240., 236., 226.), clamp(chev, 0., 1.));
      vec2 cu = vec2(p.x - .072, p.y - 1.42) / .075 + .5; if (R < .5 && p.z > .05 && cu.x > 0. && cu.x < 1. && cu.y > 0. && cu.y < 1.) { vec4 t = texture2D(tCrest, cu); col = mix(col, t.rgb, t.a); H += t.a * .0008; }
      vec2 bu = vec2(-p.x / .22 + .5, (p.y - 1.30) / .275 + .5); if (R < .5 && p.z < .0 && bu.x > 0. && bu.x < 1. && bu.y > 0. && bu.y < 1.) { vec4 t = texture2D(tPrint, bu); col = mix(col, t.rgb, t.a); ro = mix(ro, .42, t.a); H += t.a * .0004; }
      vec2 nk = vec2(p.x, (p.y - 1.60) * 1.1); if (R < .5 && abs(length(nk) - .082) < .011 && p.y > 1.45) { col = srgb(240., 236., 226.); H += .0012; }
      if (R > .5 && R < 1.5 && abs(along - .505) < .02) { col = srgb(240., 236., 226.); H += .001; }
      if (R > .5 && R < 1.5 && (abs(along - .10) < .007 || abs(along - .125) < .004)) col = srgb(240., 236., 226.);
      if (R > 1.5 && R < 2.5) { col = srgb(232., 232., 228.) * (.8 + .3 * mott); float pad = step(.5, fract(L.x / .016)); col = mix(col, srgb(20., 20., 22.), sm(.006, .004, abs(along - .565)) + .0); ro = .6; H += pad * .0009 + n3(p * 600.) * .0001; }
      if (R > 2.5) { if (p.y > .96) { col = vec3(.008); } else if (p.y > .60) { ${CLOTH('srgb(234., 232., 224.)', '.0016')} float st = sm(.01, .008, abs(L.x - .118)); col = mix(col, srgb(196., 16., 24.), st); } else if (p.y > .50) { ${BRONZE} } else { ${CLOTH('srgb(196., 16., 24.)', '.0035')} float rib = sin(L.x * 900.); H += rib * .0003; col = mix(col, srgb(240., 236., 226.), step(.445, p.y) * step(p.y, .465) + step(.475, p.y) * step(p.y, .485)); } }
    `, { head: 'uniform sampler2D tCrest, tPrint;', uni: { tCrest: badge, tPrint: print }, sheen: .2, sheenColor: 0x501010 }),
    boots: skin('football-boots', `
      if (p.y > .15) { col = srgb(196., 16., 24.) * (.8 + .4 * mott); ro = .8; H += sin(L.x * 900.) * .0003; col = mix(col, srgb(240., 236., 226.), step(.31, p.y) * step(p.y, .33)); }
      else { col = srgb(14., 14., 16.) * (.85 + .3 * mott); ro = .28; float g = step(p.z, .2) * sm(.006, .004, abs(fract((p.z - p.y * .9) / .026) - .5) * .026) * step(.035, p.y) * step(p.y, .085) * step(.02, p.z) * step(p.z, .11); col = mix(col, srgb(240., 236., 226.), g); H += n3(p * 700.) * .00012 * fine + g * .0006;
        float so = sm(.026, .023, p.y); col = mix(col, srgb(228., 180., 40.), so); ro = mix(ro, .45, so); float lace = step(.085, p.y) * step(p.y, .125) * step(.04, p.z) * sm(.005, .003, abs(fract(p.z / .016) - .5) * .016) * step(abs(q - .206), .022); col = mix(col, vec3(.7), lace); H += lace * .0015; }
    `)
  };
  // KHAYAMEYA: the tentmakers' appliqué, cut and stitched into a whole suit
  K.khayameya = {
    mask: maskMat(info, 'khayameya', 0x10255a, 0xc9402c, 0xead9b0, 0xffe08a),
    body: skin('khayameya', `
      vec2 uv = R < .5 ? vec2(L.x / .20, (p.y - 1.30) / .20 + .5) : R < 2.5 ? vec2(L.x / .157 + .5, along / .157) : vec2(L.x / .236 + .5, p.y / .236);
      vec4 t = texture2D(tTile, uv); col = t.rgb * (.85 + .28 * mott); float wv = weav(L, .0024); col *= mix(1., .72 + .5 * wv, fine); ro = .85; float lum = dot(t.rgb, vec3(.3, .55, .15)); H += wv * .0002 * fine + lum * .0018;
      // bound edges of red and cream where the panels meet
      float e = 9.; if (R < .5) e = min(abs(q - .112), abs(p.y - 1.06)); else if (R < 1.5) e = min(abs(along - .20), abs(along - .36)); else if (R > 2.5) e = min(abs(p.y - .74), abs(p.y - .50));
      if (e < .012) { float cord = e / .012; col = mix(srgb(168., 32., 28.), srgb(234., 217., 176.), step(.62, cord)); col *= .85 + .3 * mott; H += .002 * sqrt(1. - cord * cord) + .0004 * step(.5, fract((L.x + L.y) / .008)); }
      if (R > 1.5 && R < 2.5) { col = srgb(52., 26., 16.) * (.8 + .4 * mott); ro = .55; H += n3(p * 500.) * .00015; }
    `, { head: 'uniform sampler2D tTile;', uni: { tTile: tile }, sheen: .3, sheenColor: 0x303a60 }),
    boots: skin('khayameya-boots', `
      vec4 t = texture2D(tTile, vec2(L.x / .236 + .5, p.y / .236)); col = t.rgb * (.85 + .28 * mott); ro = .8; H += dot(t.rgb, vec3(.3, .55, .15)) * .0016;
      float leather = step(p.y, .105); if (leather > .5) { col = srgb(128., 60., 26.) * (.75 + .5 * mott); ro = .46; H = n3(p * 420.) * .0002; }
      float e = min(abs(p.y - .11), abs(p.y - .33)); if (e < .01) { col = srgb(224., 160., 42.); H += .002 * (1. - e / .01); ro = .6; }
      col = mix(col, vec3(.01), sm(.022, .02, p.y));
    `, { head: 'uniform sampler2D tTile;', uni: { tTile: tile } })
  };
  return K;
}

// ---------------------------------------------------------------- materials for garments and hardware
export const cloth = (map, o = {}) => new THREE.MeshPhysicalMaterial({ map, roughness: .85, sheen: .25, sheenColor: new THREE.Color(0x333333), side: THREE.DoubleSide, ...o });
export function plate(key, base, { metal = .95, rough = .28, extra = '' } = {}) { // worked metal or leather for shells
  const c = new THREE.Color(base);
  return skin('plate-' + key, `col = vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)}) * (.82 + .34 * mott); me = ${metal.toFixed(2)}; ro = ${rough.toFixed(2)} + .16 * n3(p * 110.); H += n3(p * 160.) * .00018;\n${extra}`, { side: THREE.DoubleSide });
}
// hardware modelled in Sculta: one physical material per finish, with a fine grain so nothing looks like plain plastic
export function finishes() {
  const rough = cv(256, 256, (g, w, h) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h); speckle(g, w, h, 9000, .35); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(255,255,255,${rnd() * .35})`; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + rnd() * 30 - 15, y + rnd() * 30 - 15); g.stroke(); } }, { repeat: true, data: true });
  const M = (color, metalness, roughness, o = {}) => new THREE.MeshPhysicalMaterial({ color, metalness, roughness, side: THREE.DoubleSide, envMapIntensity: 1.3, ...o });
  const grain = m => { m.onBeforeCompile = s => { s.uniforms.tG = { value: rough }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG; uniform sampler2D tG;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float g = (texture2D(tG, vG.xy * 6.).r + texture2D(tG, vG.zy * 7.3).r) * .5; roughnessFactor = clamp(roughnessFactor * (g * 1.9 - .45), .05, 1.); diffuseColor.rgb *= .72 + .36 * g; }'); }; m.customProgramCacheKey = () => 'outfit-grain'; return m; };
  return { steel: grain(M(0xb9bec6, .95, .32)), brass: grain(M(0xd6a64c, .95, .3)), gold: grain(M(0xf6c04a, 1, .24)), lapis: M(0x14308f, .15, .2, { clearcoat: 1, clearcoatRoughness: .15 }), carnelian: M(0x9c2410, .1, .18, { clearcoat: 1 }), turq: M(0x1b9a92, .15, .24, { clearcoat: .8 }), leather: grain(M(0x66391f, 0, .6)), felt: M(0x7e0a10, 0, .95, { sheen: .4, sheenColor: new THREE.Color(0xb02a24), sheenRoughness: .6 }), black: M(0x151213, .2, .35), glass: M(0x0d211d, .9, .05, { clearcoat: 1 }), hair: M(0x1b0f08, 0, .46, { sheen: .5, sheenColor: new THREE.Color(0x5a3a22) }), red: grain(M(0x8e1712, .25, .42, { clearcoat: .5 })), white: M(0xe8e0cc, 0, .5) };
}
