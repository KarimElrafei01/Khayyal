// The bearded man in his black outfit, on the same skeleton as the hero, so the game's movements drive him.
// makeMan() -> Group in metres, feet on y = 0, face to +z. man.play(name), man.update(dt), man.detail(0 full | 1 light)
import * as THREE from 'three';
import { makeFace } from './face.js';
import { makeRig, pose, blend, gait, cadence, ss, P } from './anim.js';
import { MOVES, guard, at, spinAt } from './fight.js';

const BUMP = 'vec3 bumpH( vec3 N, float h ) { vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition ), a = cross( dy, N ), b = cross( N, dx ); float d = dot( dx, a ); vec3 g = sign( d ) * ( dFdx( h ) * a + dFdy( h ) * b ); return normalize( abs( d ) * N - g ); }\n';
// ---- how he stands
const S = {
  stand: pose({ h: .972, hx: .030, pr: .045, sr: -.055, py: -.10, sy: .07, ny: .10, sp: -.045, np: .045, Lfx: .085, Lfz: -.01, Lfy: .12, Rfx: .205, Rfz: .085, Rfy: .42, Rkx: .35, ux: .20, uy: -1, uz: .03, lx: .06, ly: -1, lz: .22, c: .22 }),
  lapel: pose({ h: .972, hx: -.030, pr: -.045, sr: .055, py: .10, sy: -.06, ny: -.14, sp: -.05, np: .03, Rfx: .085, Rfz: -.01, Rfy: .12, Lfx: .205, Lfz: .09, Lfy: .42, Lkx: .35, Rux: .20, Ruy: -1, Ruz: .02, Rlx: .06, Rly: -1, Rlz: .22, Rc: .25, Lik: 1, Ltx: .215, Lty: 1.20, Ltz: .205, Ley: -1.1, Lc: .55 })
};
export async function makeMan(base = new URL('./data/', import.meta.url).href, faceBase = base) {
  const TL = new THREE.TextureLoader(), tx = (n, srgb) => TL.loadAsync(base + n).then(t => { t.anisotropy = 8; t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const [J, B, head, leather, leatherN, handT, handB] = await Promise.all([fetch(base + 'man.json').then(r => r.json()), fetch(base + 'man.bin').then(r => r.arrayBuffer()), makeFace(faceBase, true), tx('BootsAnkleM.webp', 1), tx('BootsAnkle-norm.webp'), tx('hand.webp'), tx('handbump.webp')]);
  const G = new THREE.Group(), body = new THREE.Group(), up = -J.floor; G.name = 'man'; G.add(body);
  // skeleton: every joint starts unrotated in the standing shape the clothes were cut on
  const bones = J.bones.map(([n, , p]) => { const o = new THREE.Bone(); o.name = n; o.userData.rest = new THREE.Vector3(p[0], p[1] + up, p[2]); return o; }), bone = Object.fromEntries(bones.map(b => [b.name, b]));
  J.bones.forEach(([, p], i) => { const b = bones[i]; b.position.copy(b.userData.rest); if (p >= 0) { b.position.sub(bones[p].userData.rest); bones[p].add(b); } else body.add(b); }); body.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones), at0 = new THREE.Matrix4().makeTranslation(0, up, 0), atH = new THREE.Matrix4().makeTranslation(0, up + J.lift, 0), meshes = [];
  const weigh = (g, p) => { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(B, ...p.j), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(B, ...p.w), 4, true)); return g; };
  const wear = (g, m, name, M, cast = true) => { const o = new THREE.SkinnedMesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; body.add(o); o.bind(skel, M); meshes.push(o); return o; };
  const geo = k => { const p = J.parts[k], g = new THREE.BufferGeometry(); for (const [c, n, s] of [['p', 'position', 3], ['n', 'normal', 3], ['u', 'uv', 2], ['c', 'aC', 3]]) if (p[c]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(B, ...p[c]), s)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(B, ...p.i), 1)); return weigh(g, p); };
  const add = (k, m) => wear(geo(k), m, k, at0);
  // ---- cloth
  const cloth = (rep, draw) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256); let r = 7; for (let i = 0; i < 65536; i++) { r = (r * 16807) % 2147483647; const v = draw(i % 256, i >> 8, r / 2147483647); d.data.set([v, v, v, 255], i * 4); } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; return t; };
  const twill = r => cloth(r, (x, y, n) => 128 + 70 * Math.sin((x + y) * Math.PI / 4) * (.7 + .3 * Math.sin((x - y) * Math.PI / 8)) + (n - .5) * 70);
  const wool = (color, rep, bump, sewn) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: .86, bumpMap: twill(rep), bumpScale: bump, sheen: .42, sheenRoughness: .5, sheenColor: 0x3d434b, side: THREE.DoubleSide, envMapIntensity: .75 });
    if (sewn) m.onBeforeCompile = s => { // seams sink in, and a row of stitches follows every edge
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aC; varying vec3 vSw, vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSw = aC; vOp = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSw, vOp;').replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + BUMP)
        .replace('#include <map_fragment>', 'float pw = fwidth( vSw.x ) + 1e-4, seam = 1. - smoothstep( .006, .026 + fwidth( vSw.y ), vSw.y ), row = 1. - smoothstep( .006, .012 + pw, abs( vSw.x - .075 ) ), st = row * smoothstep( .25, .45, abs( fract( ( vOp.x * .6 + vOp.y + vOp.z * .5 ) * 330. ) - .5 ) * 2. ); diffuseColor.rgb *= ( 1. - .5 * seam ) * ( 1. - .35 * row ) + .9 * st;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpH( normal, - .0011 * seam - .0006 * row + .0004 * st );'); };
    return m; };
  const jacket = wool(0x0d0e11, 26, .5, true); add('jacket', jacket); add('trim', wool(0x0e0f12, 60, .5, true)); add('pants', wool(0x0b0b0e, 26, .4));
  const kn = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0b, roughness: .82, sheen: .6, sheenRoughness: .42, sheenColor: 0x33363c, side: THREE.DoubleSide, envMapIntensity: .7 });
  kn.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vKn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKn = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vKn;').replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + BUMP).replace('#include <map_fragment>', 'float col = smoothstep( -.66, -.6, vKn.y ), fq = mix( 1100., 760., col ), aw = fwidth( vKn.x ) * fq, rb = sin( vKn.x * fq ) * clamp( 1.6 - aw * .8, 0., 1. ); diffuseColor.rgb *= 1. + rb * mix( .30, .5, col ); diffuseColor.rgb *= 1. - .6 * ( smoothstep( -.72, -.655, vKn.y ) - smoothstep( -.655, -.62, vKn.y ) );').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = bumpH( normal, rb * .0005 );'); };
  add('knit', kn);
  add('belt', new THREE.MeshPhysicalMaterial({ color: 0x0c0b0b, roughness: .42, clearcoat: .25, clearcoatRoughness: .4, side: THREE.DoubleSide }));
  leather.flipY = leatherN.flipY = true; add('boots', new THREE.MeshPhysicalMaterial({ map: leather, normalMap: leatherN, color: 0x2b2624, roughness: .38, clearcoat: .3, clearcoatRoughness: .35, side: THREE.DoubleSide }));
  add('buttons', new THREE.MeshPhysicalMaterial({ color: 0x0d0c0c, roughness: .3, clearcoat: .5, side: THREE.DoubleSide })); add('metal', new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: .24, side: THREE.DoubleSide }));
  add('dial', new THREE.MeshPhysicalMaterial({ color: 0x06080c, envMapIntensity: .35, roughness: .35, clearcoat: 1, clearcoatRoughness: .03, side: THREE.DoubleSide })); add('square', new THREE.MeshPhysicalMaterial({ color: 0x3a3d42, roughness: .42, sheen: 1, sheenRoughness: .3, sheenColor: 0x9aa0a8, side: THREE.DoubleSide }));
  // ---- hands: red = light and dark, green = warmth over the joints, blue = nails
  const hm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: handT, bumpMap: handB, bumpScale: 5.5, roughness: .52, specularIntensity: .8 });
  hm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec3 hT = texture2D( map, vMapUv ).rgb; float nl = hT.b; vec3 sk = vec3( .325, .140, .072 ) * pow( hT.r / .62, 2.1 ); sk = mix( sk, sk * vec3( 1.02, .82, .80 ), hT.g ); sk = mix( sk, vec3( .43, .225, .155 ) * pow( hT.r / .62, .6 ), nl * .75 ); diffuseColor.rgb = sk;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, .26, nl );'); };
  add('hands', hm);
  // ---- head
  let skinM, lashM; for (const m of [...head.children]) { const k = m.name; if (!J.head[k]) continue; const o = wear(weigh(m.geometry, J.head[k]), m.material, k, atH, k === 'skin'); if (k === 'skin') skinM = o; if (k === 'lashes') lashM = o; }
  const hr = bone.head.userData.rest, eyes = head.eyes.map(e => { const o = new THREE.Group(); o.position.set(e.position.x, e.position.y + up + J.lift, e.position.z).sub(hr); e.position.set(0, 0, 0); o.add(e); bone.head.add(o); return o; });
  // ---- light version: same points and skin, far fewer triangles and strands
  const LV = [...Object.entries(J.parts), ...Object.entries(J.head)]; for (const m of meshes) { const p = (LV.find(([k, p]) => k === m.name && p.l) || [])[1]; if (p) m.userData.lv = [m.geometry.index, new THREE.BufferAttribute(new Uint32Array(B, ...p.l), 1)]; }
  G.detail = n => { for (const m of meshes) if (m.userData.lv) m.geometry.setIndex(m.userData.lv[n ? 1 : 0]); return G.triangles(); }; G.triangles = () => meshes.reduce((a, m) => a + m.geometry.index.count / 3, 0) + 2 * 3008;
  // ---- movement
  const rig = makeRig({ bone, root: body }), man = Object.assign(G, { bone, rig, meshes, skel, poses: S, mode: 'lapel', speed: 0, eyes });
  let t = 0, ph = 0, cur = { ...S.lapel }, from = null, k = 1, clock = 0, combo = 0, nextBlink = 1.6, bl = 0, gx = 0, gy = 0, tx0 = 0, ty0 = 0, nextLook = 1, turn = 0;
  const FIGHT = ['jab', 'cross', 'hook', 'upper', 'front', 'spin'];
  man.play = n => { if (n === man.mode) return; from = { ...cur }; k = 0; man.mode = n; clock = 0; combo = 0; };
  man.blink = v => { for (const m of [skinM, lashM]) if (m?.morphTargetInfluences) m.morphTargetInfluences[0] = v; };
  man.update = dt => { t += dt; clock += dt; let p, yaw = 0; const m = man.mode, v = { walk: 1.35, run: 5.6 }[m] || 0; man.speed += (v - man.speed) * Math.min(1, dt * 5);
    if (v) { ph = (ph + dt * cadence(man.speed)) % 1; p = gait(ph, Math.max(.4, man.speed)); }
    else if (m === 'fight') { const w = combo % (FIGHT.length + 1); if (w === 0) { p = { ...guard, h: guard.h + .008 * Math.sin(t * 7) }; if (clock > .7) { clock = 0; combo++; } } else { const mv = MOVES[FIGHT[w - 1]], T = clock * .8; p = at(mv, T); yaw = spinAt(mv, T); if (T > (w === FIGHT.length ? mv.keys.at(-1)[0] : mv.next)) { from = { ...p }; k = .35; clock = 0; combo++; yaw = 0; } } }
    else { p = { ...S[m] || S.stand }; const b = Math.sin(t * 1.5); p.sp += .010 * b; p.np -= .008 * b; p.h += .0012 * b; p.hx += .006 * Math.sin(t * .43); p.sr += .008 * Math.sin(t * .43 + .6); p.ny += .07 * Math.sin(t * .31) + .04 * Math.sin(t * .83); p.np += .015 * Math.sin(t * .57); }
    if (k < 1) { k = Math.min(1, k + dt / .32); p = blend(from, p, ss(0, 1, k)); } cur = p; rig.apply(p); body.rotation.y = yaw;
    // eyes: small jumps, and a blink every few seconds
    if (t > nextLook) { nextLook = t + .5 + Math.random() * 2.2; tx0 = (Math.random() - .5) * .22; ty0 = (Math.random() - .5) * .08; } gx += (tx0 - gx) * Math.min(1, dt * 28); gy += (ty0 - gy) * Math.min(1, dt * 28); eyes.forEach(e => e.rotation.set(gy, gx, 0));
    if (t > nextBlink) { bl = t; nextBlink = t + 2.2 + Math.random() * 3.6; } const q = t - bl; man.blink(bl ? ss(0, .07, q) * (1 - ss(.10, .22, q)) : 0); };
  man.still = (n, blink = 0) => { man.mode = n; cur = { ...S[n] }; rig.apply(cur); eyes.forEach(e => e.rotation.set(0, 0, 0)); man.blink(blink); };
  man.gaitRate = n => cadence({ walk: 1.35, run: 5.6 }[n]);
  man.still('lapel'); return man;
}
