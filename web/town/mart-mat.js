// UP Mart: the sign atlas, the baked material (all light is in the vertices; the floor, ceiling and panel patterns and
// the floor's reflections are drawn by the shader) and the see-through glass.
import * as THREE from 'three';

export const CEIL = 3.28;
export const PANELS = { x: [363.6, 366.2, 368.8], z: [-7.4, -4.4, -1.4, 1.6, 4.6, 7.6, 10.2] };
// surface kinds
export const M = { paint: 0, tile: 1, ceil: 2, perf: 3, metal: 4, sign: 5, glow: 6, wood: 7, rubber: 8, gloss: 9 };

const AW = 2048, AH = 2048;
export const CELL = {};
export function makeAtlas(goods = []) {
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, AW, AH); g.textAlign = 'center'; g.textBaseline = 'middle';
  const cell = (name, x, y, w, h, bg) => { CELL[name] = [x / AW, 1 - (y + h - 1) / AH, (x + w) / AW, 1 - (y + 1) / AH]; g.fillStyle = bg; g.fillRect(x, y, w, h); };
  const text = (s, x, y, px, color, max, weight = 800) => { g.font = `${weight} ${px}px "Geeza Pro", Arial, sans-serif`; g.fillStyle = color; g.fillText(s, x, y, max); };
  // category signs, English and Arabic
  [['drinks', 'COLD DRINKS', 'مشروبات ساقعة', '#1f4f7a'], ['frozen', 'FROZEN FOOD', 'مجمدات', '#1e5f73'], ['ice', 'ICE CREAM', 'آيس كريم', '#7a2450'], ['snacks', 'CHIPS & SNACKS', 'شيبسي وسناكس', '#c4470e'],
    ['biscuits', 'BISCUITS', 'بسكويت وكيك', '#8a5a18'], ['grocery', 'GROCERY', 'بقالة', '#2f6b3a'], ['coffee', 'HOT CORNER', 'ركن القهوة والسخن', '#4a2c1a'], ['cashier', 'CASHIER', 'الكاشير', '#b33a10'],
    ['home', 'HOME & CARE', 'منظفات وعناية', '#4a4c7a'], ['sweets', 'CHOCOLATE & GUM', 'شوكولاتة ولبان', '#5a1f1a'], ['auto', 'AUTOMATIC DOOR', 'باب أوتوماتيك', '#25272b'], ['cctv', 'CCTV IN OPERATION', 'المكان مراقب بالكاميرات', '#3a3c40']]
    .forEach(([n, en, ar, bg], i) => { const x = (i % 4) * 512, y = (i >> 2) * 128; cell(n, x, y, 512, 128, bg); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x + 14, y + 112, 484, 5);
      text(en, x + 256, y + 40, 46, '#fff', 480); text(ar, x + 256, y + 86, 40, '#ffe7c4', 480, 700); });
  // price rails: paper labels in a clear strip
  { const x0 = 0, y0 = 384; cell('rail', x0, y0, 1024, 48, '#d9dbdd'); let x = 6, i = 0;
    while (x < 990) { const w = 62 + (i * 37) % 30, promo = i % 7 === 3; g.fillStyle = promo ? '#ffd21f' : '#fbfaf6'; g.fillRect(x, y0 + 5, w, 38); g.fillStyle = '#222';
      text(String([5, 7, 10, 12, 15, 18, 20, 25, 30, 35, 45][(i * 5) % 11]), x + w * .72, y0 + 22, 26, '#111', 30); for (let k = 0; k < 3; k++) { g.fillStyle = '#555'; g.fillRect(x + 6, y0 + 11 + k * 8, w * .38 - (k * 7) % 12, 3); }
      for (let k = 0; k < 12; k++) { g.fillStyle = '#222'; g.fillRect(x + 6 + k * 3, y0 + 34, 1 + (k * i) % 2, 7); } x += w + 14 + (i * 13) % 22; i++; } }
  // posters
  const poster = (n, x, bg, fg, a, b, c, art) => { cell(n, x, 448, 256, 384, bg); art(x); text(a, x + 128, 488, 36, fg, 232); text(b, x + 128, 528, 34, fg, 232, 700); text(c, x + 128, 800, 30, fg, 232); };
  poster('posterCoffee', 0, '#3b2416', '#f6dfb8', 'FRESH COFFEE', 'قهوة طازة', 'من ٣٠ جنيه', x => { g.fillStyle = '#e9e2d6'; g.beginPath(); g.moveTo(x + 70, 600); g.lineTo(x + 186, 600); g.lineTo(x + 168, 750); g.lineTo(x + 88, 750); g.fill(); g.fillStyle = '#c4470e'; g.fillRect(x + 76, 646, 104, 52); g.fillStyle = '#222'; g.fillRect(x + 62, 586, 132, 18); g.strokeStyle = 'rgba(255,240,220,.6)'; g.lineWidth = 7; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x + 96 + i * 32, 575); g.bezierCurveTo(x + 76 + i * 32, 565, x + 120 + i * 32, 555, x + 100 + i * 32, 545); g.stroke(); } });
  poster('posterIce', 256, '#f6d7e2', '#7a2450', 'ICE CREAM', 'آيس كريم', 'برّد على قلبك', x => { g.fillStyle = '#d99a4a'; g.beginPath(); g.moveTo(x + 90, 660); g.lineTo(x + 166, 660); g.lineTo(x + 128, 772); g.fill(); for (const [dx, dy, c] of [[-30, 645, '#8a4a2a'], [30, 645, '#f29ab5'], [0, 600, '#f6ead0']]) { g.fillStyle = c; g.beginPath(); g.arc(x + 128 + dx, dy, 44, 0, 7); g.fill(); } });
  poster('posterSnack', 512, '#ff5212', '#fff', 'SNACK TIME', 'وقت التسالي', 'UP MART 24/7', x => { for (let i = 0; i < 4; i++) { g.save(); g.translate(x + 66 + i * 42, 660); g.rotate((i - 1.5) * .12); g.fillStyle = ['#f4c21f', '#2a63b0', '#b5281e', '#2f8a4a'][i]; g.fillRect(-30, -74, 60, 148); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill(); g.restore(); } });
  cell('open', 768, 448, 256, 192, '#ffffff'); text('OPEN 24 H', 896, 500, 44, '#c4470e', 240); text('مفتوح ٢٤ ساعة', 896, 560, 34, '#222', 240); text('UP MART', 896, 608, 30, '#555', 240);
  cell('pay', 768, 640, 256, 192, '#22262c'); text('VISA · meeza', 896, 690, 34, '#fff', 240); text('الدفع بالكارت', 896, 740, 34, '#ffd21f', 240); text('CARD PAYMENT', 896, 792, 26, '#bbb', 240);
  cell('mat', 1024, 448, 512, 256, '#3b3d41'); g.strokeStyle = '#ff6a22'; g.lineWidth = 10; g.strokeRect(1042, 466, 476, 220); text('UP MART', 1280, 540, 72, '#ece8e0', 440); text('أهلاً وسهلاً', 1280, 626, 56, '#ff8a48', 440);
  cell('logo', 1536, 448, 512, 128, '#2a2c30'); text('UP MART', 1700, 512, 68, '#fff', 320); text('ماركت', 1952, 512, 52, '#ff8a48', 160);
  // rows of packets seen from a distance (the cheap look from outside)
  cell('stock', 1024, 704, 1024, 256, '#2b2d31');
  for (let row = 0; row < 4; row++) { let x = 1026, i = row * 7; const y = 704 + row * 64; while (x < 2040) { const w = 14 + (i * 29) % 26, h = 30 + (i * 17) % 22; g.fillStyle = `hsl(${(i * 67) % 360} ${55 + (i * 13) % 35}% ${36 + (i * 11) % 30}%)`; g.fillRect(x, y + 56 - h, w - 2, h); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 2, y + 56 - h * .65, w - 6, h * .22); x += w; i++; } g.fillStyle = '#d9dbdd'; g.fillRect(1024, y + 56, 1024, 7); }
  // more headers, for the fridges by kind
  for (const [n, en, ar, bg, x, y] of [['water', 'WATER', 'مياه', '#1c74a8', 256, 832], ['juice', 'JUICE', 'عصاير', '#c4680e', 640, 832], ['dairy', 'DAIRY & CHEESE', 'ألبان وجبن', '#2e5f8f', 256, 928]]) { cell(n, x, y, 384, 96, bg); text(en, x + 192, y + 32, 34, '#fff', 360); text(ar, x + 192, y + 70, 30, '#ffe7c4', 360, 700); }
  // one shelf-edge label a product: its names and its price
  goods.forEach((t, i) => { const x = (i % 8) * 256, y = 1024 + Math.floor(i / 8) * 80; cell('p:' + t.id, x, y, 256, 80, '#fdfcf7'); g.fillStyle = '#ffd21f'; g.fillRect(x + 164, y, 92, 80); g.fillStyle = '#9a9ca0'; g.fillRect(x, y, 256, 3); g.fillRect(x, y + 77, 256, 3);
    text(t.ar, x + 82, y + 25, 27, '#141414', 156); text(t.name, x + 82, y + 58, 19, '#333', 156, 700); text(String(t.price), x + 210, y + 34, 48, '#141414', 86); text('جنيه', x + 210, y + 66, 20, '#141414', 80); });
  cell('screen', 0, 832, 256, 160, '#0d2b40'); text('UP MART POS', 128, 858, 24, '#7fd0ff', 240); for (let i = 0; i < 4; i++) { g.fillStyle = '#16425f'; g.fillRect(10, 880 + i * 26, 236, 20); text('••••  ' + [15, 22, 8, 35][i] + ' EGP', 128, 890 + i * 26, 18, '#dff2ff', 220, 500); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const COMMON = /* glsl */`
float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }`;

export function makeMaterial(atlas, baseY) {
  const U = { tSign: { value: atlas }, uHero: { value: new THREE.Vector3(0, -99, 0) } };
  const m = new THREE.MeshBasicMaterial();
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec3 aC; attribute float aK; varying vec3 vC, vW; varying vec2 vU; varying float vK;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vC = aC; vK = aK; vU = uv;
        { vec4 wp = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          vW = (modelMatrix * wp).xyz; }`);
    sh.fragmentShader = 'uniform sampler2D tSign; uniform vec3 uHero; varying vec3 vC, vW; varying vec2 vU; varying float vK;' + COMMON + `
float panel(vec2 h, float soft){
  float x = abs(fract((h.x - ${PANELS.x[0]} + 1.3) / 2.6) - .5) * 2.6, z = abs(fract((h.y - (${PANELS.z[0].toFixed(2)}) + 1.5) / 3.0) - .5) * 3.0;
  float inx = step(362.6, h.x) * step(h.x, 370.), inz = step(-8.2, h.y) * step(h.y, 11.);
  return inx * inz * (1. - smoothstep(.55 - soft, .55 + soft, x)) * (1. - smoothstep(.3 - soft, .3 + soft, z));
}
` + sh.fragmentShader.replace('#include <map_fragment>', `
      vec3 alb = vC * vC * 2.;
      int k = int(vK + .5);
      vec3 V = normalize(vW - cameraPosition), add = vec3(0.);
      vec4 tex = texture2D(tSign, vU);
      if (k == 1) {                                  // glazed tiles, 60 cm, with grout, speckle and soft reflections
        vec2 q = vW.xz / .6, f = fract(q), id = floor(q);
        vec2 w = max(fwidth(q), vec2(.001));
        float grout = max(1. - smoothstep(.006, .006 + w.x, min(f.x, 1. - f.x)), 1. - smoothstep(.006, .006 + w.y, min(f.y, 1. - f.y)));
        alb *= .93 + .1 * h1(id) + .1 * (vn(vW.xz * 38.) - .5) + .08 * (vn(vW.xz * 2.3) - .5);
        alb = mix(alb, alb * .55, grout);
        vec3 R = reflect(V, normalize(vec3((vn(vW.xz * 3.) - .5) * .012, 1., (vn(vW.xz * 3. + 7.) - .5) * .012)));
        float F = (.07 + .93 * pow(1. - clamp(R.y, 0., 1.), 4.)) * (1. - grout);
        if (R.y > .02) { float t = ${(baseY + CEIL).toFixed(3)} - vW.y; t /= R.y; add += vec3(1., .96, .9) * panel(vW.xz + R.xz * t, .04 + t * .022) * F * 1.5; }
        if (R.x > .05) { float t = (370.25 - vW.x) / R.x, y = R.y * t, z = vW.z + R.z * t;           // the lit fridges mirrored
          add += vec3(.45, .7, 1.) * (F + .05) * 1.35 * (.7 + .3 * step(.3, fract(y * 2.6))) * smoothstep(.1, .35, y) * (1. - smoothstep(1.7, 2.3, y)) * smoothstep(-2.6, -2.2, z) * (1. - smoothstep(5.9, 6.4, z)) * (.6 + .4 * step(.08, abs(fract((z + 2.4) / 1.2) - .5))); }
        add += vec3(.5, .42, .34) * F * .35;
        vec2 d = vW.xz - uHero.xz; alb *= 1. - .5 * exp(-dot(d, d) / .11) * step(abs(vW.y - uHero.y), .4);   // his shadow underfoot
      } else if (k == 2) {                           // suspended ceiling: 60 cm mineral tiles in a white grid
        vec2 q = vW.xz / .6, f = fract(q); float e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y));
        alb *= .9 + .2 * (vn(vW.xz * 55.) - .5) + .06 * h1(floor(q));
        alb *= e < .014 ? 1.18 : e < .03 ? .8 : 1.;
      } else if (k == 3) {                           // perforated steel back panel
        vec2 q = vU / .032, f = fract(q) - .5; float w = fwidth(q.x) + fwidth(q.y);
        float hole = (1. - smoothstep(.17, .17 + max(w * .5, .03), length(f))) * (1. - smoothstep(.35, .9, w));
        alb *= (1. - .72 * hole) * (1. - .08 * smoothstep(.2, .6, w)) * (.96 + .08 * vn(vU * 4.));
      } else if (k == 4) {                           // brushed metal
        alb *= .88 + .24 * vn(vec2(vW.y * 190., (vW.x + vW.z) * 4.));
        add += alb * pow(.5 + .5 * sin((V.x + V.z) * 7. + vW.y * 3.), 3.) * .28;
      } else if (k == 5) { alb *= tex.rgb * 2.; }
      else if (k == 7) { alb *= .82 + .3 * vn(vec2((vW.x + vW.z) * 3., vW.y * 40.)) + .1 * (vn(vW.xz * 30.) - .5); }
      else if (k == 8) { alb *= .8 + .35 * step(.5, fract((vW.x + vW.z) * 26.)); }
      else if (k == 9) { float s = .5 + .5 * sin(vW.z * 2.4 + V.x * 6. + vW.y * 2.); add += vec3(.09) * pow(s, 8.); }
      else if (k == 0) { alb *= .96 + .08 * vn((vW.xz + vW.y) * 14.) - .05 * (1. - smoothstep(0., .5, vW.y - ${baseY.toFixed(3)})) * vn(vW.xz * 6.); }
      diffuseColor.rgb = alb + add;`);
  };
  m.customProgramCacheKey = () => 'mart-baked';
  m.userData.U = U;
  return m;
}

// clear glass: nearly invisible head on, a warm reflection at a glance; aK > .5 = a fridge door, misted near its edges
export function makeGlass() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute float aK; varying vec3 vW, vN; varying vec2 vU; varying float vK;
      void main(){ vec4 p = vec4(position, 1.); vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vW = (modelMatrix * p).xyz; vN = normalize(mat3(modelMatrix) * n); vU = uv; vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: /* glsl */`varying vec3 vW, vN; varying vec2 vU; varying float vK;` + COMMON + `
      void main(){
        vec3 V = normalize(vW - cameraPosition), N = normalize(vN); if (dot(N, V) > 0.) N = -N;
        float F = .04 + .96 * pow(1. - clamp(-dot(V, N), 0., 1.), 5.);
        vec3 R = reflect(V, N);
        vec3 env = mix(vec3(.16, .11, .08), vec3(.85, .52, .3), smoothstep(-.1, .12, R.y)); env = mix(env, vec3(.3, .36, .52), smoothstep(.12, .7, R.y));
        float streak = pow(max(0., sin((vW.x + vW.z) * 2.1 + vW.y * 1.3 + V.x * 3.)), 14.) * .07;
        float a = .035 + F * .5 + streak; vec3 c = env;
        if (vK > .5) {
          vec2 e = min(vU, 1. - vU); float edge = 1. - smoothstep(.0, .22, min(e.x * .9, e.y * 1.4));
          float mist = clamp(edge * (.5 + vn(vU * vec2(9., 14.))) + (1. - smoothstep(.0, .3, vU.y)) * .5 * vn(vU * vec2(5., 8.)), 0., 1.) * .3;
          float drop = step(.9, vn(vU * vec2(80., 130.))) * (1. - smoothstep(.05, .45, vU.y)) * .25;
          c = mix(mix(c, vec3(.5, .72, 1.), .55), vec3(.8, .9, 1.), clamp((mist + drop) * 2.5, 0., 1.)); a += mist + drop + .045;
        }
        gl_FragColor = vec4(c, clamp(a, 0., .85));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
