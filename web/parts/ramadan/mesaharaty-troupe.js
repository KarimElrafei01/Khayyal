// A few named people with their own movements: the city's bodies and textures, drawn by the city's instanced renderer, with
// these clips baked for each. Because the bone matrices are at hand, things can be held and worn: a drum, a stick, a lantern,
// a beret follow the bone they are tied to on every frame. Used by the mesaharaty and the cannon's crew.
import * as THREE from 'three';
import { makeRig } from '../../anim.js';

const { floor, min, max, sin, cos } = Math;
// a bigger head on shorter arms and legs, the feet still on the ground
const childProportions = bone => { bone.head.scale.setScalar(1.3); for (const s of ['L', 'R']) { bone['upperleg01.' + s].scale.setScalar(.82); bone['upperarm01.' + s].scale.setScalar(.84); } bone.root.position.y -= .155; };
function bake(e, clips, kid) {
  const root = new THREE.Group(), B = e.bones.map(([n, p, w]) => { const o = new THREE.Bone(); o.name = n; o.userData.rest = new THREE.Vector3(...w); return o; });
  e.bones.forEach(([n, p], i) => { B[i].position.copy(B[i].userData.rest); if (p >= 0) B[i].position.sub(B[p].userData.rest); (p >= 0 ? B[p] : root).add(B[i]); }); root.updateMatrixWorld(true);
  const bone = Object.fromEntries(B.map(o => [o.name, o])), rig = makeRig({ bone, root }), nb = B.length, inv = B.map(o => new THREE.Matrix4().makeTranslation(-o.userData.rest.x, -o.userData.rest.y, -o.userData.rest.z));
  let rows = 0; const info = {}; for (const n in clips) { info[n] = { row: rows, n: clips[n].n, loop: clips[n].loop ?? 1, phone: 0, dur: clips[n].dur, v: clips[n].v || 0 }; rows += clips[n].n; }
  const data = new Float32Array(nb * 3 * rows * 4), m = new THREE.Matrix4(); let r = 0;
  for (const n in clips) { const c = clips[n]; for (let k = 0; k < c.n; k++) { rig.apply(c.f((c.loop ?? 1) ? k / c.n : k / (c.n - 1))); if (kid) childProportions(bone); root.updateMatrixWorld(true);
      for (let b = 0; b < nb; b++) { m.multiplyMatrices(B[b].matrixWorld, inv[b]); const el = m.elements, o = (r * nb * 3 + b * 3) * 4; for (let q = 0; q < 3; q++) { data[o + q * 4] = el[q]; data[o + q * 4 + 1] = el[4 + q]; data[o + q * 4 + 2] = el[8 + q]; data[o + q * 4 + 3] = el[12 + q]; } } r++; } }
  const tex = new THREE.DataTexture(data, nb * 3, rows, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  return { tex, info, nb };
}

/** members: [{ arch, kid, clips, top, bot, head, shoe, sh, sw, skin, hair, grey }] (colours as sRGB hex) */
export async function makeTroupe(scene, assets, members) {
  const town = globalThis.KH_TOWN, [R, S] = await Promise.all([import(`../../${town}/people-render.js`), import(`../../${town}/people-shader.js`)]);
  const archs = [], list = [];
  members.forEach((mb, i) => {
    const base = assets.archs.find(a => a.name === mb.arch), e = base.e, bk = bake(e, mb.clips, mb.kid), u0 = base.u;
    const { mat, depth, u } = S.makeMaterials({ bones: bk.tex, detail: assets.detail, atlases: { a: [u0.tA0.value, u0.tA1.value, u0.tA2.value, u0.tA3.value], n1: u0.tN1.value }, e });
    const bi = n => e.bones.findIndex(b => b[0] === n); u.uHeadIdx.value.set(bi('neck01'), bi('neck02'), bi('neck03'), bi('head')); u.uPivot.value.set(...e.bones[bi('head')][2]);
    archs.push({ name: mb.arch, e, info: bk.info, rowBase: 0, mat, depth, u, geos: base.geos });
    const st = new Float32Array(24), C = (h, k, w) => { const c = new THREE.Color(h); st.set([c.r, c.g, c.b, w], k); };
    C(mb.top ?? 0xffffff, 0, .4); C(mb.bot ?? mb.top ?? 0xffffff, 4, .3); C(mb.head ?? 0xffffff, 8, .5); const sk = mb.skin ?? .95; st.set([sk, sk * .97, sk * .95, 0], 12); C(mb.hair ?? 0x17110c, 16, mb.grey ?? 0); C(mb.shoe ?? 0x999088, 20, .5);
    const p = { ...R.newPerson({ archs }, i, { st, sh: mb.sh ?? 1, sw: mb.sw ?? 1 }), vis: false, rate: 1, clips: mb.clips, data: bk.tex.image.data, nb: bk.nb, e, bi };
    list.push(p);
  });
  const own = { archs };
  const group = new THREE.Group(); group.name = 'ramadan-troupe'; scene.add(group);
  const crowd = R.makeCrowdMeshes(group, own, list, { lodDist: 14, farDist: 110, own: true });
  const M = new THREE.Matrix4(), B = new THREE.Matrix4(), W = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  // the matrix that carries a point of the body's rest pose (tied to one bone) into the world, as the shader does it
  function bone(p, name, out = new THREE.Matrix4()) {
    const b = p.bi(name), c = p.info, f0 = floor(p.fr) % c.n, f1 = c.loop ? (f0 + 1) % c.n : min(c.n - 1, f0 + 1), t = p.fr - floor(p.fr), d = p.data, o0 = ((p.row + f0) * p.nb * 3 + b * 3) * 4, o1 = ((p.row + f1) * p.nb * 3 + b * 3) * 4, a = i => d[o0 + i] + (d[o1 + i] - d[o0 + i]) * t;
    B.set(a(0), a(1), a(2), a(3), a(4), a(5), a(6), a(7), a(8), a(9), a(10), a(11), 0, 0, 0, 1);
    M.compose(v.set(p.x, p.y, p.z), q.setFromAxisAngle(UP, p.yaw), s.set(p.sw, p.sh, p.sw));
    return out.multiplyMatrices(M, B);
  }
  return {
    group, list, crowd,
    play(i, name, fade = .25) { R.playClip(own, list[i], name, 0, fade); },
    step(dt) { for (const p of list) { if (!p.vis) continue; const c = p.info, k = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + k) % c.n : min(c.n - 1, p.fr + k); if (p.bW > 0) p.bW = max(0, p.bW - dt / p.bFade); } },
    /** where in the world a point of the rest pose tied to a bone is now */
    point(p, name, rest, out = new THREE.Vector3()) { return out.set(...rest).applyMatrix4(bone(p, name, W)); },
    /** where a bone's own joint is now */
    joint(p, name, out = new THREE.Vector3()) { return out.set(...p.e.bones[p.bi(name)][2]).applyMatrix4(bone(p, name, W)); },
    /** wear a thing: obj is placed at `rest` (rest pose metres) and follows the bone */
    wear(p, name, rest, obj) { obj.matrixAutoUpdate = false; bone(p, name, obj.matrix); obj.matrix.multiply(W.compose(v.set(...rest), obj.quaternion, obj.scale)); obj.matrixWorldNeedsUpdate = true; },
  };
}
