// The Nile: the water is in street-river.js; here are the far bank and the stand-in feluccas, and the two put together.
// Everything solid along the river (wall, bridge, houseboats) is in street-items.js and goes into the chunks.
import * as THREE from 'three';
import { LIGHT, RIVER } from './plan.js';
import { Mesher, lcg, releaseOnUpload } from './street-util.js';
import { makeWater, makeFloating } from './street-river.js';
import { waveAt, setHull } from './river-shared.js';
export const HULL0 = 8; // hulls 0..7 are the stand-in houseboats

// far shores: rows of solid blocks (front, sunlit flank and roof each shaded differently), trees and palms, reed bank and lamps;
// every colour is already faded into the haze by its own depth, more at the foot where the evening mist lies
function farBank(mirror) {
  const pos = [], col = [], win = [], r = lcg(515), hz = new THREE.Color(LIGHT.fog), mist = hz.clone().lerp(new THREE.Color(.55, .36, .36), .3), c = new THREE.Color(), tmp = new THREE.Color();
  const v = (p, hex, haze, k) => { const low = 1 - Math.min(1, Math.max(0, p[1] + 1) / 24); tmp.set(hex).multiplyScalar(k).lerp(low > .5 ? mist : hz, Math.min(.96, haze + low * .2 - .06)); pos.push(...p); col.push(tmp.r, tmp.g, tmp.b); win.push(0, 0, 0); };
  const glow = (p, q, s, t) => { for (const a of [p, q, s, p, s, t]) { pos.push(...a); col.push(2.0, 1.15, .45); win.push(0, 0, 0); } };
  // a row facing the near bank: w(along, height, depth) maps to the world; sunAlong tells which flank of a block the low sun catches
  const row = (w, a0, a1, haze, scale, towers, sunAlong) => {
    const quad = (A, B, C, D, hex, k0, k1 = k0) => { v(A, hex, haze, k0); v(B, hex, haze, k0); v(C, hex, haze, k1); v(A, hex, haze, k0); v(C, hex, haze, k1); v(D, hex, haze, k1); };
    const block = (u0, u1, y0, y1, d0, d1, hex) => { // d1 is the face towards the river
      quad(w(u0, y0, d1), w(u1, y0, d1), w(u1, y1, d1), w(u0, y1, d1), hex, .62, .9);
      const u = sunAlong > 0 ? u1 : u0; quad(w(u, y0, d0), w(u, y0, d1), w(u, y1, d1), w(u, y1, d0), hex, 1.25, 1.65);
      const o = sunAlong > 0 ? u0 : u1; quad(w(o, y0, d0), w(o, y0, d1), w(o, y1, d1), w(o, y1, d0), hex, .38, .5);
      quad(w(u0, y1, d0), w(u1, y1, d0), w(u1, y1, d1), w(u0, y1, d1), hex, 1.05); };
    const crown = (u, y, d, ru, rh, rd, hex) => { // a lumpy tree crown, light on top and dark underneath
      const ring = (lat) => { const out = []; for (let i = 0; i <= 6; i++) { const a = i / 6 * 6.283, j = .8 + .35 * Math.sin(a * 3 + u + lat * 2); out.push(w(u + Math.cos(a) * ru * Math.cos(lat) * j, y + Math.sin(lat) * rh * (.85 + .25 * Math.sin(a * 5 + u)), d + Math.sin(a) * rd * Math.cos(lat) * j)); } return out; };
      const L = [-1.1, .1, 1.1], rings = L.map(ring), sh = [.45, .95, 1.55];
      for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) quad(rings[k][i], rings[k][i + 1], rings[k + 1][i + 1], rings[k + 1][i], hex, sh[k], sh[k + 1]); };
    // embankment: a stepped quay, then a band of reeds and grass, unbroken
    for (let u = a0; u < a1; u += 9) { const e = Math.min(a1, u + 9);
      quad(w(u, -4, 6), w(e, -4, 6), w(e, -1.7, 6), w(u, -1.7, 6), 0x4a4034, .55, .95); quad(w(u, -1.7, 6), w(e, -1.7, 6), w(e, -1.5, 5.2), w(u, -1.5, 5.2), 0x7a6c54, 1.2);
      quad(w(u, -1.5, 5.2), w(e, -1.5, 5.2), w(e, .3, 4.4), w(u, .3, 4.4), r() < .5 ? 0x445228 : 0x6b5c44, .75, 1.1);
      for (let k = 0; k < 4; k++) if (r() < .7) crown(u + r() * 9, -1.3 + r() * .4, 6, .6 + r() * 1.2, .5 + r() * .8, .7, r() < .5 ? 0x34461f : 0x4a5a28); }
    const HEX = [0x7d6354, 0x957a60, 0x665a66, 0xa08a6c, 0x74584a, 0xb09a80, 0x5c6470];
    for (let u = a0; u < a1;) {
      const k = r(), wd = (7 + r() * 13) * scale;
      if (k < .7) {
        const h = (9 + r() * r() * 26 + (towers && r() < .14 ? 26 + r() * 24 : 0)) * scale, hex = HEX[(r() * HEX.length) | 0], front = -r() * 9, depth = 6 + r() * 7;
        block(u, u + wd, -1, h, front - depth, front, hex);
        const face = win.length - 72; // the wall towards the river is the first of the block's four quads: the shader draws its windows
        if (r() < .55) block(u + wd * (.12 + r() * .2), u + wd * (.6 + r() * .3), h, h + 1.5 + r() * 4, front - depth * .8, front - depth * .2, hex);
        if (r() < .3) block(u + wd * .45, u + wd * .45 + .25, h, h + 4 + r() * 5, front - 3, front - 2.75, 0x4a423c);
        block(u - .25, u + wd + .25, h - .35, h, front - depth, front + .45, 0xb8a486);
        { const coarse = haze > .6 ? 1.6 : 1, bay = (2.1 + r() * 1.2) * coarse, fh = (2.7 + r() * .6) * coarse, k = 1.02 - haze, o = ((u * .37) | 0) * 7;
          const U0 = o + .35, U1 = o + .35 + (wd - .9) / bay, V0 = -3.2 / fh, V1 = (h - 2.2) / fh; // u counts bays, v storeys, per corner of that quad
          [[U0, V0], [U1, V0], [U1, V1], [U0, V0], [U1, V1], [U0, V1]].forEach((c2, i) => { win[face + i * 3] = c2[0]; win[face + i * 3 + 1] = c2[1]; win[face + i * 3 + 2] = k; }); }
      }
      for (let t = u; haze < .8 && t < u + wd; t += 2.2 + r() * 3.6) { // the farthest row is too deep in the haze for trees
        const d = 1.5 + r() * 3;
        if (r() < .4) { const h = (6 + r() * 6) * scale, lean = (r() - .5) * 1.2; quad(w(t - .2, -.5, d), w(t + .2, -.5, d), w(t + lean + .11, h, d), w(t + lean - .11, h, d), 0x54422e, .8);
          for (let f = 0; f < 11; f++) { const an = f / 11 * 6.283 + r() * .4, L = (2.6 + r() * 1.4) * scale, cu = Math.cos(an), cd = Math.sin(an), x = t + lean;
            const m = w(x + cu * L * .55, h + .75 + Math.sin(an * 2) * .3, d + cd * L * .55), tip = w(x + cu * L, h - .8 - r() * .9, d + cd * L), a = w(x, h + .25, d), b = w(x + cu * L * .5 - cd * .5, h + .1, d + cd * L * .5 + cu * .5), e = w(x + cu * L * .5 + cd * .5, h + .1, d + cd * L * .5 - cu * .5), hx = f % 2 ? 0x46602c : 0x354c22, lk = .75 + .7 * Math.max(0, cu * sunAlong);
            for (const p of [a, b, m, a, m, e, b, tip, m, m, tip, e]) v(p, hx, haze, lk); } }
        else if (r() < .75) { const rr = 1.3 + r() * 2.2; crown(t, rr * .9 + r(), d, rr, rr * .85, rr * .8, [0x33451f, 0x425826, 0x586a2e][(r() * 3) | 0]); }
        if (r() < .12) { quad(w(t + 1, -.5, 5), w(t + 1.14, -.5, 5), w(t + 1.14, 3.6, 5), w(t + 1, 3.6, 5), 0x2c2a28, .8); glow(w(t + .86, 3.6, 5.1), w(t + 1.28, 3.6, 5.1), w(t + 1.28, 4.05, 5.1), w(t + .86, 4.05, 5.1)); }
      }
      u += wd + r() * 2;
    }
  };
  const west = (x) => (u, y, d) => [x + d, y, u], sun = 1; // the sun stands to the north (+z)
  row(west(-308), -340, 35, .42, 1, true, sun); row(west(-308), 51, 340, .42, 1, true, sun);
  row(west(-352), -380, 380, .66, 1.3, true, sun); row(west(-410), -420, 420, .85, 1.7, true, sun);
  row((u, y, d) => [u, y, 336 - d], -300, -150, .6, 1, true, 1); row((u, y, d) => [u, y, -336 + d], -300, -150, .6, 1, true, 1);
  // The west bank is a built district now. From this side of the river it is too deep in the haze to read, so the painted shore still stands in front of
  // it there, and dissolves away as the camera comes over the water (the part past the district's two ends stays).
  const part = [[[], [], []], [[], [], []]];
  for (let i = 0; i < pos.length; i += 9) { const x = (pos[i] + pos[i + 3] + pos[i + 6]) / 3, z = (pos[i + 2] + pos[i + 5] + pos[i + 8]) / 3, q = part[x < -299 && x > -440 && z > -200 && z < 72 ? 1 : 0];
    for (let k = 0; k < 9; k++) { q[0].push(pos[i + k]); q[1].push(col[i + k]); q[2].push(win[i + k]); } }
  pos.length = col.length = win.length = 0;
  const fade = { value: 0 }, make = (q, dissolve) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q[0], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(q[1], 3)); g.setAttribute('win', new THREE.Float32BufferAttribute(q[2], 3)); g.computeBoundingSphere(); q.length = 0;
  releaseOnUpload(g); const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'st-farbank' + dissolve;
  mat.onBeforeCompile = sh => { if (dissolve) { sh.uniforms.uFade = fade; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFade;').replace('#include <project_vertex>', `#include <project_vertex>
      // the deeper rows keep their place on screen but count as standing on the far bank, so the district behind does not cut into them
      { float wx = position.x; if (wx < -320. && cameraPosition.x > -300. && cameraPosition.y > -3.2) { float t = (cameraPosition.x + 320.) / (cameraPosition.x - wx); mvPosition.xyz *= t + (1. - t) * .04; gl_Position = projectionMatrix * mvPosition; } }
      if (uFade >= 1.) gl_Position = vec4(2., 2., 2., 1.);`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFade;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uFade > 0. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < uFade) discard;'); }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 win; varying vec3 vWin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = win;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWin;').replace('#include <color_fragment>', `#include <color_fragment>
      if (vWin.z > 0. && vWin.y > 0.) { vec2 c = floor(vWin.xy), f = fract(vWin.xy), w = fwidth(vWin.xy);
        float h = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5);
        float a = (smoothstep(.22 - w.x, .22 + w.x, f.x) - smoothstep(.68 - w.x, .68 + w.x, f.x)) * (smoothstep(.2 - w.y, .2 + w.y, f.y) - smoothstep(.68 - w.y, .68 + w.y, f.y));
        if (h < .08) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(2.0, 1.15, .45), a * min(1., vWin.z + .3));
        else if (h < .9) diffuseColor.rgb *= 1. - a * min(1., vWin.z * 1.5) * (.4 + .3 * fract(h * 7.));
        diffuseColor.rgb *= 1. + vWin.z * .3 * smoothstep(.84 - w.y, .84 + w.y, f.y); }`); };
  const m = new THREE.Mesh(g, mat); m.name = 'street-farbank'; return m;
  };
  const near = make(part[1], true), rest = make(part[0], false);
  near.onBeforeRender = (R, S, camera) => { if (camera.matrixWorld.elements[13] < RIVER.y) return; fade.value = THREE.MathUtils.smoothstep(-camera.matrixWorld.elements[12], 185, 240); mirror.west.visible = fade.value > .5; };
  // (the uniform is set from the last frame drawn; the vertex test above needs it to be able to come back)
  near.frustumCulled = false;
  return [rest, near];
}

function felucca(mat) {
  const M = new Mesher(), wood = 0x6a4830, sail = 0xd8ccb0;
  const hull = (lvl, y, w) => (u, v) => { const z = (u - .5) * 9, k = Math.pow(Math.sin(Math.PI * Math.min(.97, Math.max(.03, u))), .65); const side = v * 2 - 1; return [side * w * k, y + (1 - Math.abs(side)) * -lvl + Math.pow(Math.abs(u - .5) * 2, 3) * .55, z]; };
  M.surface('vc', hull(.75, .55, 1.35), 14, 6, wood); M.surface('vc', hull(.05, .5, 1.25), 14, 4, 0x8a6a48); M.surface('paint', (u, v) => { const k = Math.pow(Math.sin(Math.PI * Math.min(.97, Math.max(.03, u))), .65); return [1.36 * k, .3 + v * .3 + Math.pow(Math.abs(u - .5) * 2, 3) * .55, (u - .5) * 9]; }, 14, 1, 0x2f5e7a);
  M.surface('paint', (u, v) => { const k = Math.pow(Math.sin(Math.PI * Math.min(.97, Math.max(.03, 1 - u))), .65); return [-1.36 * k, .3 + v * .3 + Math.pow(Math.abs(u - .5) * 2, 3) * .55, (.5 - u) * 9]; }, 14, 1, 0x2f5e7a);
  M.cyl('vc', 0, .2, .8, .07, .11, 6.2, wood, 6);
  M.tube('vc', [[0, 1.7, 1.0], [0, 7.2, -.6], [0, 11.2, -2.4]], .05, wood); M.tube('vc', [[0, 1.5, 1.0], [0, 1.7, -3.6]], .05, wood);
  const S = (flip) => (u, v) => { const uu = flip ? 1 - u : u; const x0 = [0, 1.75 + v * 9.3, .95 - v * 3.3], z1 = -3.6 - (-3.6 + 2.35) * v; const z = x0[2] + (z1 - x0[2]) * uu; return [Math.sin(Math.PI * uu) * Math.sin(Math.PI * Math.min(.9, v + .08)) * .8 + (flip ? -.004 : .004), x0[1] - (1 - v) * uu * .0, z]; };
  M.surface('vc', S(false), 8, 10, sail); M.surface('vc', S(true), 8, 10, sail);
  M.box('vc', 0, .72, -2.6, 1.2, .12, .5, wood);
  const g = M.geometry('solid'), mesh = new THREE.Mesh(g, mat), boat = new THREE.Group(); mesh.position.fromArray(g.userData.q.c); mesh.scale.setScalar(g.userData.q.s); mesh.name = 'street-felucca'; mesh.castShadow = false; boat.add(mesh); return boat; // the geometry is stored scaled down
}

// boats.js (another part) takes over the boats as soon as it is there; until then the old feluccas here and the houseboats in street.js stand in
export async function loadBoats() { try { const B = await import('./boats.js'); return B.makeBoats ? B : null; } catch (e) { return null; } }
export function makeRiver(group, mats, U, o = {}) {
  const water = makeWater(U), bank = farBank(water.mirror); group.add(water.mesh, ...bank, makeFloating(U));
  const boats = [], own = o.boats ? o.boats.makeBoats(group, { U, mats, test: o.test }) : null;
  if (!own) { const proto = felucca(mats.solid);
    // x lane across the river, z start, speed (negative: drifting south), size
    for (const [x, z, v, s] of [[-178, -20, .55, 1], [-214, 70, -.75, 1.15], [-197, 150, .4, .9], [-250, -110, -.5, 1.1], [-236, 200, .65, 1], [-182, -190, .45, .95]]) {
      const m = proto.clone(); m.position.set(x, RIVER.y, z); m.scale.setScalar(s); m.rotation.y = v > 0 ? 0 : Math.PI; group.add(m); boats.push({ m, z, v, x, s });
    } }
  const wave = { y: 0, nx: 0, nz: 0 };
  return { water, chunks: own?.chunks || [], colliders: own?.colliders || [],
    // once everything is built: what the water mirrors (far versions near the river), the far bank and the boats
    reflect(farMeshes, lamps) { const mr = water.mirror; for (const b of bank) mr.add(b, false, true); for (const m of farMeshes) mr.add(m); for (const b of boats) b.m.traverse(x => { if (x.isMesh) mr.add(x, true); });
      for (const c of own?.chunks || []) (c.far || c.near)?.traverse(x => { if (x.isMesh) mr.add(x, true); }); mr.blocks(lamps); },
    update(t, hero) { if (own) return own.update(t, hero);
      for (let i = 0; i < boats.length; i++) { const b = boats[i]; let z = b.z + b.v * t; z = ((z + 260) % 520 + 520) % 520 - 260; waveAt(b.x, z, t, wave); b.m.position.z = z; b.m.position.y = RIVER.y + wave.y; b.m.rotation.z = wave.nx * .6 + Math.sin(t * .7 + i) * .02; b.m.rotation.x = -wave.nz * .5; setHull(HULL0 + i, b.x, z, b.v > 0 ? 0 : Math.PI, 4.5 * b.s, 1.36 * b.s, Math.abs(b.v), .5); } } };
}
