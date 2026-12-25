// The wash's solid material and its sign atlas.
import * as THREE from 'three';
import { NOISE, REFL } from './station-wash-kit.js';

export const CELL = {};
export function makeSignAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  const cell = (n, x, y, w, h) => { CELL[n] = [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024]; };
  const text = (t, x, y, px, col, max, w = 800) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${w} ${px}px "Geeza Pro","Avenir Next",Helvetica,Arial`; g.fillStyle = col; g.fillText(t, x, y, max); };
  const box = (n, x, y, w, h, bg) => { cell(n, x, y, w, h); g.fillStyle = bg; g.fillRect(x, y, w, h); };
  box('head', 0, 0, 1024, 224, '#d8441a'); g.fillStyle = '#f7f2e8'; g.fillRect(0, 190, 1024, 8); text('CAR WASH', 512, 72, 112, '#fff', 620, 900); text('غسيل سيارات أوتوماتيك', 512, 154, 56, '#ffe3c4', 700, 700);
  for (const x of [110, 914]) { g.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { g.beginPath(); const r = 10 + (i % 3) * 9; g.arc(x + ((i * 53) % 90) - 45, 50 + ((i * 37) % 110), r, 0, 7); g.globalAlpha = .75; g.fill(); } g.globalAlpha = 1; }
  box('height', 0, 232, 512, 112, '#f2c019'); g.fillStyle = '#141414'; for (let i = -2; i < 20; i++) { g.save(); g.beginPath(); g.rect(0, 232, 512, 14); g.rect(0, 330, 512, 14); g.clip(); g.fillRect(i * 32, 232, 16, 112); g.restore(); } text('MAX 2.6 m · أقصى ارتفاع', 256, 289, 44, '#141414', 480);
  // the lit sign at the way in, three states
  const lit = (n, y, col, en, ar) => { box(n, 512, y, 512, 176, '#0b0c0e'); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 18; text(ar, 768, y + 62, 76, col, 440); text(en, 768, y + 134, 46, col, 440); g.shadowBlur = 0; };
  lit('drive', 232, '#38f07a', 'DRIVE IN  ›', 'ادخل ببطء'); lit('stop', 416, '#ff3b30', 'STOP', 'قف'); lit('go', 600, '#ffb020', 'NEUTRAL · NO BRAKE', 'فتيس مور وسيب الفرامل');
  box('menu', 0, 360, 320, 480, '#10283a'); g.save(); g.translate(0, 360); text('برنامج الغسيل', 160, 40, 40, '#ffd27a', 290); text('WASH PROGRAMS', 160, 80, 26, '#9fd4ff', 290);
  [['غسيل سريع', 'Express', '80', '#3fb6ff'], ['رغوة', 'Foam', '120', '#ff5fa8'], ['كامل + واكس', 'Full + wax', '200', '#a77bff'], ['تلميع', 'Polish', '250', '#ffc14d']].forEach((r, i) => { const y = 120 + i * 82; g.fillStyle = r[3]; g.fillRect(14, y, 10, 66); g.fillStyle = '#ffffff14'; g.fillRect(24, y, 282, 66); text(r[0], 130, y + 22, 30, '#fff', 180); text(r[1], 130, y + 50, 20, '#b9c6d2', 180); text(r[2], 264, y + 34, 38, '#ffd27a', 80); });
  text('الأسعار بالجنيه · EGP', 160, 456, 22, '#9fb0bd', 290); g.restore();
  box('rules', 328, 360, 176, 260, '#e9e6de'); text('تعليمات', 416, 388, 30, '#9c2a14', 160); ['اقفل الشبابيك', 'اطوي المرايات', 'شيل الإيريال', 'فتيس على N', 'من غير فرامل'].forEach((t, i) => text(t, 416, 432 + i * 40, 24, '#1a1a1a', 160, 600));
  box('plate', 0, 848, 256, 64, '#cfd3d6'); text('FUEL UP · LANE 1', 128, 880, 28, '#1c2a36', 240);
  box('warn', 264, 848, 192, 96, '#f2c019'); text('⚠ سير متحرك', 360, 878, 30, '#141414', 180); text('MOVING CONVEYOR', 360, 920, 20, '#141414', 180);
  for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(70,60,45,${.04 + (i % 4) * .02})`; g.fillRect((i * 271) % 1000, (i * 137) % 900, 3 + i % 5, 40 + (i * 13) % 90); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function makeSolid(U, atlas) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.1 });
  const U2 = { ...U, uSign: { value: atlas }, uState: { value: 0 } }; m.userData.U = U2;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U2);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aS; varying vec4 vS; varying vec3 vW; varying vec3 vWN; varying vec2 vU;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvS = aS; vW = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal); vU = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vS; varying vec3 vW; varying vec3 vWN; varying vec2 vU; uniform sampler2D uSign; uniform float uTime, uState;
      float sR, sM, sH; vec3 sE;` + NOISE + REFL)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        int ty = int(vS.z + .5); sR = vS.x; sM = vS.y; sH = 0.; sE = vec3(0.);
        vec3 p = vW; float n1 = wn(p * 1.7), n2 = wn(p * 9.), n3 = (ty == 10 || ty == 3 || ty == 0) ? wn(p * 41.) : .5;
        float inside = step(340.6, p.x) * step(p.x, 355.4) * step(43.45, p.z) * step(p.z, 48.2) * step(p.y, 3.75);
        if (ty == 1) { float sp = wn(floor(p * 38.) + wn(p * 22.) * 2.); diffuseColor.rgb *= .84 + .3 * sp; sR = clamp(sR + (sp - .5) * .25, .2, .8); }
        if (ty == 2) { sR *= .8 + .5 * wn(vec3(p.x * 3., p.y * 60., p.z * 3.)); }
        if (ty == 4) { // wet glazed tiles with grout, lime along the foot
          vec2 q = vec2(abs(vWN.x) > .5 ? p.z : p.x, p.y) / vec2(.3, .15); q.x += step(1., mod(q.y, 2.)) * .5; vec2 f = abs(fract(q) - .5);
          float grout = max(smoothstep(.46, .49, f.x), smoothstep(.42, .48, f.y)); float h = wh(vec3(floor(q), 1.));
          diffuseColor.rgb *= mix(.9 + .2 * h, .45, grout); sR = mix(.12 + .1 * h, .8, grout); sH = (1. - grout) * .004; }
        if (ty == 8) { float r = abs(fract(p.x * 5.) - .5) * 2.; sH = smoothstep(.2, .8, r) * .02; diffuseColor.rgb *= .82 + .22 * r; }
        if (ty == 10) { diffuseColor.rgb *= .8 + .3 * n2 * n1 + .15 * n3; sH = n3 * .003 + n2 * .006; }
        if (ty == 3) sH = n3 * .0015;
        if (ty == 0) sH = n3 * .0004 + n2 * .0007;
        if (ty == 5 || ty == 9 || ty == 6) {
          if (ty == 5) { vec4 t = texture2D(uSign, vU); diffuseColor.rgb = t.rgb; sE = t.rgb * vS.w; sR = .28; sM = 0.; }
          if (ty == 9) { // traffic light lamps: param 1 red, 2 green
            float on = vS.w < 1.5 ? step(.5, abs(uState - 1.)) : 1. - step(.5, abs(uState - 1.)); sE = diffuseColor.rgb * (on * 5. + .06); diffuseColor.rgb *= .2; }
          if (ty == 6) { sE = diffuseColor.rgb * vS.w; }
        } else {
          // grime: rain streaks, splashes near the floor, lime scale where water stands, rust flecks on the galvanised
          float side = 1. - abs(vWN.y);
          float streak = side > .3 ? smoothstep(.55, .85, wn(vec3(p.x * 14., p.y * 1.1, p.z * 14.))) * side : 0.;
          float low = smoothstep(.9, .1, p.y) * (.35 + .65 * smoothstep(.35, .75, n2));
          if (ty == 3) { low *= .25; streak = 0.; }
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .2, .15), clamp(low * .4 + streak * .14 + smoothstep(.72, .9, n1 * .6 + n2 * .4) * .12, 0., .6));
          float lime = inside > .5 && p.y < 1.3 ? smoothstep(.62, .8, wn(vec3(p.x * 6., p.y * 2.5, p.z * 6.))) * smoothstep(1.3, .2, p.y) : 0.;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .72, .68), lime * .35);
          sR = clamp(sR + low * .2 + lime * .4, .05, 1.);
          // wet inside the tunnel: films and running drops
          float wet = inside * smoothstep(3.6, 2.2, p.y) * (.55 + .45 * step(.45, n1));
          float run = wet > 0. && side > .3 ? smoothstep(.72, .9, wn(vec3(p.x * 26., p.y * 3.5 + uTime * 2.2, p.z * 26.))) * side * wet : 0.;
          float drop = wet > 0. ? smoothstep(.74, .86, wn(p * 55.)) * wet : 0.;
          diffuseColor.rgb *= 1. - .22 * wet * (1. - sM);
          sR = mix(sR, sR * .3 + .03, wet); sH += run * .0025 + drop * .0018;
        }
        if (inside > .5 && ty != 5 && ty != 6) { // the tubes along the walls light what stands inside
          float d = min(length(vec2(p.y - 3.25, p.z - 43.8)), length(vec2(p.y - 3.25, p.z - 47.85)));
          sE += diffuseColor.rgb * vec3(.55, .66, .8) * (.55 / (.7 + d * d * .55));
          vec3 V = normalize(p - cameraPosition); if (sR < .42) sE += washRefl(p + vWN * .01, reflect(V, vWN)) * (1. - smoothstep(.1, .45, sR)) * mix(.12, .6, sM);
        }
      }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = sR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sM;')
      .replace('#include <normal_fragment_maps>', `
      { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = dFdx(sH), hy = dFdy(sH);
        vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); if (abs(det) > 1e-9) normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2)); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += sE;');
  };
  m.customProgramCacheKey = () => 'wash-solid';
  return m;
}

// the glazing of the side walls: see-through, wet, with running drops
export function makeGlass(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0x9fc0cc, roughness: .04, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uTime, uOn[8]; float gH, gW;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 q = vW.xy;
          vec2 c = q * 34.; vec2 i = floor(c); float h = wh(vec3(i, 3.)); vec2 o = vec2(wh(vec3(i, 7.)), wh(vec3(i, 9.))) * .5 + .25; float d = length(fract(c) - o);
          float drop = smoothstep(.3, .12, d) * step(.55, h);
          float col = floor(q.x * 17.), sp = .12 + .3 * wh(vec3(col, 1., 1.)), ph = wh(vec3(col, 2., 2.));
          float head = fract(ph + uTime * sp * .35) , yy = fract(q.y / 3.2 + head), x = fract(q.x * 17. + .25 * sin(q.y * 9. + col)) - .5;
          float run = smoothstep(.2, .02, abs(x)) * smoothstep(.45, 0., yy) * step(.55, wh(vec3(col, 5., 5.)));
          float film = smoothstep(.55, .8, wn(vec3(q * vec2(2., .7) + vec2(0., uTime * .12), 1.)));
          float lime = smoothstep(1.45, .95, q.y) * (.5 + .5 * wn(vec3(q * 7., 4.)));
          float act = max(max(uOn[0], uOn[1]) * smoothstep(347.5, 344., q.x), max(max(uOn[3], uOn[4]) * smoothstep(348.5, 351.5, q.x), uOn[2] * smoothstep(3.5, 1.5, abs(q.x - 348.3))));
          float pour = smoothstep(.48, .8, wn(vec3(q.x * 5., q.y * 1.6 + uTime * 2., 2.)) * .7 + wn(vec3(q.x * 17., q.y * 4. + uTime * 3.2, 6.)) * .3) * act * smoothstep(3.3, 2., q.y);
          gH = drop * .004 + run * .004 + film * .001 + pour * .008; gW = max(max(drop, run), pour * 1.6);
          diffuseColor.a = .07 + drop * .25 + run * .3 + film * .1 + lime * .35 + pour * .22;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.85, .86, .82), lime * .8 + film * .15);
        }`)
      .replace('#include <normal_fragment_maps>', `
      { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = dFdx(gH), hy = dFdy(gH);
        vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); if (abs(det) > 1e-9) normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2)); }`)
      .replace('#include <opaque_fragment>', `{ float fr = pow(1. - clamp(abs(dot(normalize(vViewPosition), normal)), 0., 1.), 4.); diffuseColor.a = clamp(diffuseColor.a + fr * .4, 0., .8); outgoingLight += vec3(.8, .9, 1.) * gW * .08; }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'wash-glass';
  return m;
}
