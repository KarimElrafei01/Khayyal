// The clock of the city: the hour, what the light is like at every hour, KH_TIME, and the uniforms shared by every lit material.
// Scene work (applying the light, night shaders, lamp map) is in web/mods/daytime/. 17:00 is golden hour: exactly the look of plan.js LIGHT.
import * as THREE from 'three';
import { LIGHT } from './plan.js';

export const START = 17, DAY_MINUTES = 24;
export const SUNSET = 18.2, DAWN = 5.3, NIGHTFALL = 19.3;

// ---- shared uniforms. khK[0] = (night, windows lit, lamp map strength, on) ; khK[1] = (environment tint rgb, lamp glow factor)
//      khK[2] = lamp map origin x, z, 1/width, 1/depth ; khK[3] = (unlit dim rgb, extra)
export const K = new Float32Array(16); K.set([0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 0]);
export const MAP = { x0: -410, z0: -200, w: 786, h: 436 }; K.set([MAP.x0, MAP.z0, 1 / MAP.w, 1 / MAP.h], 8);
export const lampData = new Uint8Array(MAP.w * MAP.h * 4);
export const lampMap = new THREE.DataTexture(lampData, MAP.w, MAP.h); lampMap.magFilter = lampMap.minFilter = THREE.LinearFilter; lampMap.needsUpdate = true;
lampMap.clone = function () { return this; }; // UniformsUtils.clone would otherwise give every material its own copy

// Adds to three's own lit shaders (standard, physical, lambert, phong). All of it sits behind a uniform switch, so nothing is
// recompiled while time runs and golden hour draws exactly as before. Must run before the first picture is drawn.
export function installShaders() {
  if (THREE.ShaderChunk.khTime) return; THREE.ShaderChunk.khTime = '1';
  for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) Object.assign(THREE.ShaderLib[k].uniforms, { khK: { value: K }, khMap: { value: lampMap } });
  THREE.ShaderChunk.lights_pars_begin = 'uniform vec4 khK[4];\nuniform sampler2D khMap;\n' + THREE.ShaderChunk.lights_pars_begin;
  // the light of the sky photo, tinted by the hour (1,1,1 at golden hour)
  const M = 'lights_fragment_maps';
  THREE.ShaderChunk[M] = THREE.ShaderChunk[M].replace('irradiance += getIBLIrradiance( geometryNormal );', 'irradiance += getIBLIrradiance( geometryNormal ) * khK[1].rgb;').replace('radiance += iblRadiance;', 'radiance += iblRadiance * khK[1].rgb;').replace('clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );', 'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * khK[1].rgb;');
  THREE.ShaderChunk.lights_fragment_end = `
  if (khK[0].w > .5) {
    if (khK[0].z > 0.) { // street lamps and shop fronts: one look into a top-down map of the city
      vec3 khW = (vec4(-vViewPosition, 0.) * viewMatrix).xyz + cameraPosition;
      vec4 khL = texture2D(khMap, (khW.xz - khK[2].xy) * khK[2].zw);
      float khH = khW.y - khL.a * 20.;
      float khF = (1. - smoothstep(3.2, 8.5, khH)) * smoothstep(-2.5, -.6, khH);
      float khUp = dot(geometryNormal, viewMatrix[1].xyz);
      reflectedLight.directDiffuse += khL.rgb * khK[0].z * khF * (.62 + .38 * max(khUp, 0.)) * (material.diffuseColor + .004);
    }
  }
` + THREE.ShaderChunk.lights_fragment_end;
}

// ---- the light at each hour. Colours: hex = sRGB, arrays = linear (as written in the sky shader)
const GOLD = { az: 16.7, el: 19.3, sun: LIGHT.sunColor, sunI: LIGHT.sunI, hs: LIGHT.hemiSky, hg: LIGHT.hemiGround, hk: 1, envI: .38, tint: [1, 1, 1], fog: LIGHT.fog, near: LIGHT.fogNear, far: LIGHT.fogFar, exp: LIGHT.exposure,
  s1: [.60, .30, .22], s2: [.20, .22, .38], s3: [.07, .10, .24], glow: [1, .52, .18], disc: [1, .78, .45], ca: [.42, .24, .26], cb: [1.25, .62, .30], night: 0, win: 0, lamp: 0, emk: 1, fill: 1, dim: [1, 1, 1], stars: 0 };
const NIGHT = { az: 122, el: 44, sun: 0x8ea6d8, sunI: .62, hs: 0x6377b0, hg: 0x3a3038, hk: .62, envI: .10, tint: [.5, .65, 1.1], fog: 0x1b2036, near: 38, far: 215, exp: 1.0,
  s1: [.040, .036, .070], s2: [.012, .018, .048], s3: [.004, .007, .024], glow: [.02, .025, .05], disc: [0, 0, 0], ca: [.030, .026, .044], cb: [.07, .05, .06], night: 1, win: 1, lamp: 1, emk: 2.1, fill: .25, dim: [.22, .26, .40], stars: 1 };
const DAY = { az: 92, el: 66, sun: 0xfff1dc, sunI: 4.3, hs: 0xb9d2ff, hg: 0x9c8a6c, hk: 1.5, envI: .5, tint: [.72, .95, 1.4], fog: 0xc3c4bd, near: 55, far: 290, exp: .74,
  s1: [.42, .50, .58], s2: [.17, .36, .66], s3: [.06, .19, .52], glow: [.30, .26, .18], disc: [1, .96, .85], ca: [.55, .58, .64], cb: [.95, .93, .88], night: 0, win: 0, lamp: 0, emk: .3, fill: 1, dim: [1.04, 1.06, 1.1], stars: 0 };
const KEYS = [
  [0, { ...NIGHT, win: .42, az: 100, el: 55 }],
  [3.8, { ...NIGHT, win: .22, az: 70, el: 35 }],
  [4.9, { ...NIGHT, win: .3, sunI: .25, az: 60, el: 25, s1: [.10, .08, .14], s2: [.03, .05, .12], fog: 0x2a2b44, stars: .6 }],
  [5.45, { ...NIGHT, az: 182, el: 4, sun: 0xff9a6a, sunI: 0, hs: 0x8391c4, hg: 0x54424a, hk: .85, envI: .18, tint: [.8, .75, 1], fog: 0x6e5c74, exp: .95, s1: [.50, .22, .22], s2: [.12, .14, .32], s3: [.03, .06, .18], glow: [.55, .25, .18], ca: [.20, .12, .20], cb: [.75, .32, .30], night: .65, win: .35, lamp: .7, emk: 1.6, dim: [.5, .48, .62], stars: .15, fill: .5 }],
  [6.3, { ...GOLD, az: 174, el: 9, sun: 0xffb587, sunI: 2.8, hs: 0x9fb0dc, hg: 0x7a6252, hk: 1, envI: .34, tint: [.95, .9, 1.05], fog: 0xd2a890, exp: .86, s1: [.70, .36, .30], s2: [.24, .30, .52], s3: [.08, .14, .34], glow: [1, .50, .28], ca: [.48, .30, .36], cb: [1.2, .68, .48], night: .08, lamp: .1, emk: .8 }],
  [8.2, { ...DAY, az: 152, el: 30, sun: 0xffdcae, sunI: 4.4, fog: 0xcfc0a8, tint: [.85, .95, 1.2], hk: 1.25, exp: .78, envI: .45, glow: [.6, .42, .22] }],
  [12, DAY],
  [14.8, { ...DAY, az: 50, el: 46, sun: 0xffe8c4, fog: 0xc8bfae }],
  [16.6, GOLD],
  [17.4, GOLD],
  [18.15, { ...GOLD, az: 3, el: 6, sun: 0xff7a3c, sunI: 3.2, hs: 0x8a86bc, hg: 0x6e4a3a, hk: .9, envI: .30, tint: [1.05, .85, .9], fog: 0xb86e56, exp: .86, s1: [.75, .22, .14], s2: [.24, .14, .34], s3: [.05, .07, .22], glow: [1.2, .36, .10], disc: [1, .5, .2], ca: [.34, .12, .22], cb: [1.35, .40, .18], night: .18, win: .12, lamp: .25, emk: 1.25 }],
  [18.75, { ...NIGHT, az: -6, el: 3, sun: 0xff6a3a, sunI: 0, hs: 0x6f7ec0, hg: 0x4a3844, hk: 1, envI: .2, tint: [.75, .75, 1.15], fog: 0x52486a, exp: .98, s1: [.30, .13, .20], s2: [.07, .09, .28], s3: [.02, .04, .17], glow: [.6, .2, .14], ca: [.10, .06, .16], cb: [.45, .17, .22], night: .7, win: .55, lamp: .8, emk: 1.8, dim: [.45, .46, .66], stars: .1, fill: .5 }],
  [19.7, { ...NIGHT, az: 135, el: 30, s2: [.016, .026, .075], win: .9, stars: .7 }],
  [21.5, NIGHT],
  [23.3, { ...NIGHT, win: .65, az: 108, el: 52 }],
  [24, { ...NIGHT, win: .42, az: 100, el: 55 }]];
const lerp = (a, b, t) => a + (b - a) * t, COLOURS = ['sun', 'hs', 'hg', 'fog'], B = new THREE.Color();
// the whole look at an hour, written into out (colours as THREE.Color, linear)
export function lookAt(h, out) {
  let i = 0; while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
  const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1], t = Math.min(1, Math.max(0, (h - h0) / (h1 - h0 || 1)));
  for (const k in GOLD) {
    if (COLOURS.includes(k)) { out[k] ||= new THREE.Color(); out[k].setHex(a[k]); if (a[k] !== b[k]) out[k].lerp(B.setHex(b[k]), t); }
    else if (Array.isArray(a[k])) { out[k] ||= [0, 0, 0]; for (let j = 0; j < 3; j++) out[k][j] = lerp(a[k][j], b[k][j], t); }
    else out[k] = lerp(a[k], b[k], t);
  }
  // the light in the sky: the sun by day, the moon by night; they change over while it gives no light (5.45 and 18.75)
  out.moon = h < 5.45 || h >= 18.75;
  if (h >= 4.9 && h < 5.45) { out.az = a.az; out.el = a.el; } if (h >= 5.45 && h < 6.3) { out.az = lerp(182, 174, t); out.el = lerp(4, 9, t); }
  if (h >= 18.15 && h < 18.75) { out.az = lerp(3, -6, t); out.el = lerp(6, 3, t); } if (h >= 18.75 && h < 19.7) { out.az = b.az; out.el = b.el; }
  return out;
}
export const isGolden = h => h >= 16.6 && h <= 17.4;
export const dirOf = (az, el, v) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return v.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).normalize(); };

// ---- the clock
export function makeClock({ frozen = false } = {}) {
  const ears = {}, fire = n => { for (const f of ears[n] || []) { try { f(T); } catch (e) { console.warn('time: listener for ' + n, e.message); } } };
  let sweep = null, held = false;
  const crossed = (a, b, x) => { const u = (x - a + 24) % 24; return u > 0 && u <= (b - a + 24) % 24; };
  const move = to => { const from = T.hour; T.hour = ((to % 24) + 24) % 24;
    if (crossed(from, T.hour, DAWN)) fire('dawn'); if (crossed(from, T.hour, SUNSET)) { fire('sunset'); if (T.ramadan) fire('iftar'); } if (crossed(from, T.hour, NIGHTFALL)) fire('night'); };
  const T = {
    hour: START, night: 0, ramadan: false, auto: null /* a function: true while something needs the clock still */, frozen,
    get held() { return held || T.frozen || !!T.auto?.(); },
    hold(b) { held = !!b; },
    set(h) { sweep = null; T.hour = ((h % 24) + 24) % 24; },
    // runs the clock forward to h in a couple of seconds
    jump(h, secs = 2.2) { const d = (h - T.hour + 24) % 24; if (d < .01) return; sweep = { left: d, rate: d / secs }; },
    get sweeping() { return !!sweep; },
    on(n, f) { (ears[n] ||= []).push(f); },
    step(dt) { if (sweep) { const d = Math.min(sweep.left, sweep.rate * dt); sweep.left -= d; move(T.hour + d); if (sweep.left <= 1e-6) sweep = null; } else if (!T.held) move(T.hour + dt * 24 / (DAY_MINUTES * 60)); },
  };
  globalThis.KH_TIME = T; return T;
}
