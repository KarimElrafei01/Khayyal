// Materials of Al Maw2af: one shared shader for every solid thing (paint, steel, wood, rubber...), worn per pixel by cause,
// and the painted sign boards drawn on a canvas.
import * as THREE from 'three';

export const KIND = { paint: 0, steel: 1, wood: 2, plastic: 3, rubber: 4, concrete: 5, glass: 6, alu: 7, brass: 7, rust: 8, cloth: 9, clay: 10, lamp: 11, galv: 12 };

// smooth tiling noise: r = broad patches, g = fine grain, b = blotches for chips and rust, a = long streaks
function noiseTex() {
  const N = 256, d = new Uint8Array(N * N * 4); let s = 91; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lat = (nx, ny) => { const a = new Float32Array(nx * ny); for (let i = 0; i < a.length; i++) a[i] = rnd(); return (u, v) => { const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), g = (p, q) => a[(q % ny) * nx + (p % nx)]; return (g(i, j) * (1 - sx) + g(i + 1, j) * sx) * (1 - sy) + (g(i, j + 1) * (1 - sx) + g(i + 1, j + 1) * sx) * sy; }; };
  const oct = list => (u, v) => { let t = 0, w = 0; for (const [f, k] of list) { t += f(u, v) * k; w += k; } return t / w; };
  const R = oct([[lat(4, 4), 1], [lat(9, 9), .6], [lat(19, 19), .35]]), G = oct([[lat(64, 64), 1], [lat(128, 128), .7]]), B = oct([[lat(12, 12), 1], [lat(27, 27), .8], [lat(61, 61), .5], [lat(128, 128), .25]]), A = oct([[lat(48, 3), 1], [lat(96, 6), .6]]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, u = x / N, v = y / N; d[i] = R(u, v) * 255; d[i + 1] = G(u, v) * 255; d[i + 2] = B(u, v) * 255; d[i + 3] = A(u, v) * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export function makeSolidMaterial() {
  const nz = noiseTex(), m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1 });
  m.onBeforeCompile = sh => {
    sh.uniforms.tNz = { value: nz };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aC; attribute vec3 aM; attribute vec3 aL; varying vec4 vC; varying vec3 vM; varying vec3 vL; varying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = aC; vM = aM; vL = aL; vWP = (modelMatrix*vec4(position,1.)).xyz; vWN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vC; varying vec3 vM; varying vec3 vL; varying vec3 vWP; varying vec3 vWN; uniform sampler2D tNz;
vec3 mqSr(vec3 c){ return pow(c, vec3(2.2)); }
vec3 mqBump(vec3 N, float h){ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h)*r1 + dFdy(h)*r2); return normalize(abs(det)*N - g); }`)
      .replace('#include <map_fragment>', `
float mqR, mqMet, mqH = 0.; vec3 mqE = vec3(0.); float mqAO = vC.a;
{
  int k = int(vM.x + .5); vec3 col = vC.rgb; mqR = vM.y; mqMet = vM.z;
  vec3 n = normalize(vWN) * (gl_FrontFacing ? 1. : -1.), an = abs(n);
  vec2 q = an.y > .65 ? vWP.xz : an.x > an.z ? vec2(vWP.z, vWP.y) : vec2(vWP.x, vWP.y);
  vec4 A = texture2D(tNz, q*.23 + .37), B = texture2D(tNz, q*1.15), C = texture2D(tNz, q*3.7 + .11);
  float up = smoothstep(.45, .9, n.y), low = 1. - smoothstep(.02, .55, vWP.y), crease = 1. - smoothstep(.35, .85, vC.a);
  float px = length(fwidth(vWP)), near = 1. - smoothstep(.006, .03, px);
  vec3 rustC = mix(mqSr(vec3(.34,.17,.08)), mqSr(vec3(.55,.32,.14)), B.g) * (.7 + .6*C.r);
  vec3 dustC = mqSr(vec3(.66,.56,.42)) * (.85 + .3*B.r);
  float dust = clamp(up*(.25 + .75*smoothstep(.35,.7,A.r)) * .75 + low*(.35+.65*B.r) + crease*.35, 0., 1.);
  if(k == 0){ // painted steel
    col *= .86 + .3*A.r; col = mix(col, vec3(dot(col, vec3(.3,.59,.11)))*1.35 + .02, up*.35*A.g);
    float chip = smoothstep(.665, .70, B.b*.72 + C.b*.28 + low*.05 + crease*.03);
    float run = an.y < .65 ? smoothstep(.56, .8, texture2D(tNz, vec2(q.x*2.3, q.y*.16)).a) * smoothstep(.4,.62,A.b) : 0.;
    col = mix(col, rustC*.85, run*.55);
    float rim = smoothstep(.63,.665, B.b*.72 + C.b*.28 + low*.05 + crease*.03) - chip; col = mix(col, col*1.5 + .015, rim*.7);
    col = mix(col, rustC, chip); mqR = mix(mqR + (B.r - .5)*.3, .85, max(chip, run*.6)); mqMet = mix(mqMet, .45, chip*(1.-C.r));
    mqH = -chip*.0009 + (C.g - .5)*.00025*near;
  } else if(k == 1 || k == 12){ // bare or galvanised steel
    col *= .75 + .5*B.r; if(k == 12) col *= .9 + .2*step(.5, texture2D(tNz, q*.55).b);
    float r = smoothstep(.58,.7, B.b*.6 + A.b*.4 + low*.08 + (k == 12 ? -.03 : 0.)); col = mix(col, rustC, r); mqMet = mix(mqMet, .25, r); mqR = mix(mqR + (C.r-.5)*.35, .85, r); mqH = (C.g - .5)*.0003*near;
  } else if(k == 2){ // wood: grain runs along the longest side of each piece
    vec2 g = vec2(vL.x*.55, (vL.y + vL.z*1.7)*7.);
    float grain = texture2D(tNz, g).a, fine = texture2D(tNz, g*vec2(3.1, 2.3) + .4).a;
    col *= .55 + .65*grain + .35*fine; col = mix(col, col*.55, smoothstep(.62,.75, texture2D(tNz, vec2(vL.x*1.7, vL.y*5.+vL.z*5.)).b)*.6);
    float worn = smoothstep(.55,.72, B.b*.6 + up*.14); col = mix(col, mqSr(vec3(.66,.52,.34))*(.7+.6*fine), worn*.45); mqR = mix(mqR, .55, worn*up); mqH = (grain - .5)*.0012 + (fine - .5)*.0005*near;
  } else if(k == 3){ col *= .88 + .24*A.r; col = mix(col, col*1.3 + .03, smoothstep(.66,.78, C.a)*.35); mqR += (B.r - .5)*.3; mqH = (C.g - .5)*.0002*near; }
  else if(k == 4){ col *= .8 + .4*B.r; dust = clamp(dust + crease*.45 + smoothstep(.5,.75,A.r)*.2, 0., 1.); mqH = (C.g - .5)*.0009*near; }
  else if(k == 5){ col *= .7 + .6*B.r; col *= .9 + .2*C.g; col = mix(col, col*.5, smoothstep(.6,.75, A.b)*.5 + step(.74, C.b)*.35); mqH = (C.b - .5)*.003 + (C.g - .5)*.001*near; }
  else if(k == 6){ mqR = mix(.06, .45, smoothstep(.5,.75, B.r)*.6 + low*.2); dust *= .3; }
  else if(k == 7){ col *= .72 + .55*B.r; col = mix(col, col*.45, crease); mqR = mqR + (A.r - .5)*.35 + (C.a - .5)*.2; mqH = (C.g - .5)*.00015*near; }
  else if(k == 8){ col *= .75 + .5*A.r; float r = smoothstep(.46,.6, B.b*.55 + A.b*.45 + low*.1 + up*.08); col = mix(col, rustC, r); mqMet = mix(mqMet, .2, r); mqR = mix(mqR, .85, r); mqH = -r*.001 + (C.g - .5)*.0006; }
  else if(k == 9){ vec2 w = sin(q*520.); col *= .82 + .3*A.r + .12*w.x*w.y*near; mqR = .95; mqH = (w.x*w.y)*.00025*near; }
  else if(k == 10){ col *= .7 + .6*B.r; float damp = (1.-smoothstep(.55,.95, vWP.y))*smoothstep(.25,.6,A.r); col *= 1. - .35*damp; col = mix(col, mqSr(vec3(.75,.7,.62)), smoothstep(.62,.75,B.b)*.25); mqR = mix(mqR, .5, damp); mqH = (C.g - .5)*.0012; }
  else if(k == 11){ mqE = col*2.2; col *= .4; }
  if(k != 6 && k != 11){ float d = dust*(k == 4 ? .5 : k == 7 ? .35 : .62); col = mix(col, dustC, d); mqR = mix(mqR, .97, d); mqMet *= 1. - d; }
  diffuseColor.rgb = clamp(col, vec3(.004), vec3(.85)) * (.5 + .5*vC.a);
}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mqR, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mqMet;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = mqBump(normal, mqH);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += mqE;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= .35 + .65*mqAO; reflectedLight.indirectSpecular *= mqAO;');
  };
  m.customProgramCacheKey = () => 'mawqaf-solid';
  return m;
}

// ---------- the painted boards
const FONT = '"Geeza Pro","Baghdad","Damascus","Arial"';
export const DEST = ['رمسيس', 'الجيزة', 'العباسية', 'المرج', 'حلوان', 'إمبابة', 'السيدة زينب', 'العتبة'];
export function makeSigns() {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), uv = {};
  let s = 517; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const text = (t, x, y, size, color, shadow, maxW) => { g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; if (shadow) { g.fillStyle = shadow; g.fillText(t, x - size * .045, y + size * .055, maxW); } g.fillStyle = color; g.fillText(t, x, y, maxW); g.lineWidth = Math.max(1.5, size * .018); g.strokeStyle = color; g.strokeText(t, x, y, maxW); };
  const wear = (x, y, w, h, bg) => {
    for (let i = 0; i < w * h / 900; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,248,225' : '40,28,14'},${.02 + r() * .07})`; g.fillRect(x + r() * w, y + r() * h, 3 + r() * 26, 1 + r() * 2.4); }        // brush marks
    for (let i = 0; i < 46; i++) { const e = r() < .7, px = x + (e && r() < .5 ? (r() < .5 ? r() * 16 : w - r() * 16) : r() * w), py = y + (e ? (r() < .5 ? r() * 14 : h - r() * 14) : r() * h), rad = 1 + r() * (e ? 8 : 4);       // chips to the primer and the rust
      g.fillStyle = r() < .6 ? '#6b3416' : '#b9a98a'; g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, q = rad * (.45 + r()); g[k ? 'lineTo' : 'moveTo'](px + Math.cos(a) * q, py + Math.sin(a) * q * .7); } g.fill(); }
    for (const [bx, by] of [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18]]) { const gr = g.createLinearGradient(0, y + by, 0, y + by + 90); gr.addColorStop(0, 'rgba(120,60,20,.75)'); gr.addColorStop(1, 'rgba(120,60,20,0)'); g.fillStyle = gr; g.fillRect(x + bx - 3, y + by, 3 + r() * 5, 30 + r() * 60); g.fillStyle = '#3b2a1c'; g.beginPath(); g.arc(x + bx, y + by, 7, 0, 7); g.fill(); g.fillStyle = '#9a8a72'; g.beginPath(); g.arc(x + bx - 2, y + by - 2, 3, 0, 7); g.fill(); }
    let gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,240,205,.16)'); gr.addColorStop(.45, 'rgba(255,240,205,0)'); gr.addColorStop(1, 'rgba(96,70,40,.45)'); g.fillStyle = gr; g.fillRect(x, y, w, h);      // sun on top, road dust below
    for (let i = 0; i < 12; i++) { const px = x + r() * w; gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(70,45,25,.22)'); gr.addColorStop(.3 + r() * .6, 'rgba(70,45,25,0)'); g.fillStyle = gr; g.fillRect(px, y, 2 + r() * 7, h); } };
  const cell = (name, x, y, w, h, bg, draw) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h); draw(x, y, w, h); wear(x, y, w, h, bg); g.restore(); uv[name] = [(x + 2) / W, 1 - (y + h - 2) / H, (x + w - 2) / W, 1 - (y + 2) / H]; };
  const rule = (x, y, w, h, color, m, lw) => { g.strokeStyle = color; g.lineWidth = lw; g.strokeRect(x + m, y + m, w - 2 * m, h - 2 * m); };
  const star = (x, y, R, color) => { g.fillStyle = color; g.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, q = k % 2 ? R * .5 : R; g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
  const van = (x, y, k, color, glass) => { g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = color; g.beginPath(); g.moveTo(-60, 14); g.lineTo(-60, -20); g.quadraticCurveTo(-58, -30, -46, -30); g.lineTo(30, -30); g.quadraticCurveTo(48, -28, 56, -8); g.lineTo(62, -2); g.lineTo(62, 14); g.closePath(); g.fill(); g.fillStyle = glass; for (let i = 0; i < 3; i++) g.fillRect(-52 + i * 27, -23, 22, 17); g.beginPath(); g.moveTo(31, -23); g.lineTo(46, -7); g.lineTo(31, -7); g.fill(); for (const w of [-36, 36]) { g.fillStyle = '#17130f'; g.beginPath(); g.arc(w, 15, 13, 0, 7); g.fill(); g.fillStyle = '#c9c1ad'; g.beginPath(); g.arc(w, 15, 5, 0, 7); g.fill(); } g.restore(); };
  cell('gantry', 0, 0, 1536, 400, '#14503f', (x, y, w, h) => { rule(x, y, w, h, '#f1e3b8', 22, 12); rule(x, y, w, h, '#e0a82e', 42, 5);
    text('الموقف', x + w / 2, y + 140, 215, '#fbf1d2', '#0a2a20'); g.fillStyle = '#e0a82e'; g.fillRect(x + 300, y + 248, w - 600, 7);
    text('موقف الميكروباص', x + w / 2, y + 318, 96, '#f7cd4e', '#0a2a20'); van(x + 195, y + 190, 1.9, '#f4ead0', '#1b4656'); g.save(); g.translate(2 * x + w, 0); g.scale(-1, 1); van(x + 195, y + 190, 1.9, '#f4ead0', '#1b4656'); g.restore(); });
  const pals = [['#f1e7ca', '#a3251b', '#1c3d6e'], ['#1d4f86', '#fbf3da', '#f4c33c'], ['#e9b32c', '#1d1a14', '#8c1f16'], ['#8c2018', '#fbeecb', '#f2c545'], ['#2a6a52', '#fbf3da', '#f4c33c'], ['#efe9d8', '#155a46', '#a3251b'], ['#23486c', '#ffe27a', '#fbf3da'], ['#d9d2bd', '#8c1f16', '#1d1a14']];
  DEST.forEach((d, i) => cell('dest' + i, (i % 4) * 512, 400 + Math.floor(i / 4) * 236, 512, 236, pals[i][0], (x, y, w, h) => { rule(x, y, w, h, pals[i][2], 13, 8); rule(x, y, w, h, pals[i][1], 26, 2.5);
    text(d, x + w / 2, y + 96, d.length > 7 ? 92 : 118, pals[i][1], 'rgba(0,0,0,.25)', w - 80); text('موقف ' + d, x + w / 2 + 62, y + 190, 34, pals[i][2], null, 200); van(x + 120, y + 188, .72, pals[i][2], pals[i][0]);
    g.fillStyle = pals[i][1]; g.beginPath(); const ax = x + w - 92, ay = y + 190; g.moveTo(ax - 40, ay); g.lineTo(ax - 8, ay - 22); g.lineTo(ax - 8, ay - 9); g.lineTo(ax + 34, ay - 9); g.lineTo(ax + 34, ay + 9); g.lineTo(ax - 8, ay + 9); g.lineTo(ax - 8, ay + 22); g.fill(); }));
  cell('tea', 0, 872, 800, 152, '#7a1f17', (x, y, w, h) => { rule(x, y, w, h, '#f1d9a0', 9, 6); text('شاي المحطة', x + w / 2, y + 62, 82, '#fbeec6', '#3a0a06'); text('شاي · قهوة · ينسون · حلبة', x + w / 2, y + 126, 34, '#f7c948'); star(x + 74, y + 66, 30, '#f7c948'); star(x + w - 74, y + 66, 30, '#f7c948'); });
  cell('tyre', 800, 872, 512, 152, '#e6c02c', (x, y, w, h) => { rule(x, y, w, h, '#191713', 9, 7); text('كاوتش', x + w / 2 - 40, y + 62, 86, '#191713'); text('لحام ونفخ وترصيص', x + w / 2 - 40, y + 123, 31, '#8c1f16'); g.strokeStyle = '#191713'; g.lineWidth = 24; g.beginPath(); g.arc(x + w - 82, y + 76, 42, 0, 7); g.stroke(); g.lineWidth = 6; g.beginPath(); g.arc(x + w - 82, y + 76, 14, 0, 7); g.stroke(); });
  cell('water', 1312, 872, 340, 152, '#1f6e8c', (x, y, w, h) => { rule(x, y, w, h, '#f4ecd2', 8, 5); text('مية ساقعة', x + w / 2, y + 74, 72, '#fbf3da', '#0c3140', w - 36); });
  cell('nopark', 1536, 0, 512, 200, '#efe8d4', (x, y, w, h) => { rule(x, y, w, h, '#a3251b', 10, 12); text('ممنوع وقوف', x + w / 2, y + 66, 66, '#a3251b'); text('السيارات الملاكي', x + w / 2, y + 140, 58, '#1d1a14'); });
  cell('fare', 1536, 200, 512, 200, '#24394a', (x, y, w, h) => { rule(x, y, w, h, '#e8ddb8', 10, 4); text('الأجرة', x + w / 2, y + 48, 60, '#f7c948'); text('رمسيس ٧ · الجيزة ٨', x + w / 2, y + 112, 46, '#f4eeda'); text('العتبة ٦ · حلوان ١٢', x + w / 2, y + 164, 46, '#f4eeda'); });
  cell('private', 1652, 872, 268, 152, '#1c3a78', (x, y, w, h) => { rule(x, y, w, h, '#f1f0e8', 8, 5); text('خاص', x + w / 2, y + 30, 36, '#f6f5ee'); text('ميكروباص', x + w / 2, y + 76, 50, '#f6f5ee', null, w - 30); text('الأقاليم', x + w / 2, y + 122, 42, '#f6f5ee'); });
  cell('back', 1924, 872, 124, 152, '#4a4a42', () => {});
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .52, metalness: .05 });
  return { mat, uv, tex };
}
