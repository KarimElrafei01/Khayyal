// The people of the shift: the city's own bodies and clips, in a little crowd of their own (they walk, wave, sit, get down).
import * as THREE from 'three';
const T = `../../${globalThis.KH_TOWN}`;
const { makeCrowdMeshes, playClip, newPerson } = await import(`${T}/people-render.js`);
const { makeLook } = await import(`${T}/people-looks.js`);
const { max, hypot, atan2 } = Math;
const NAMES = ['man_shirt', 'woman_abaya', 'man_tee', 'woman_dress', 'man_gala', 'woman_older', 'man_polo', 'woman_tunic', 'man_jacket', 'man_sweater'];

export function makeRiders(scene, city) {
  const assets = city.parts.people?.assets; if (!assets) return null;
  const group = new THREE.Group(); group.name = 'shift-riders'; scene.add(group);
  const list = [], meshes = makeCrowdMeshes(group, assets, list, { lodDist: 14, farDist: 90, own: true });
  let n = 0;
  function add(x, y, z, yaw, name = NAMES[n % NAMES.length], paint) {
    n++; const arch = assets.names.indexOf(name), look = makeLook(name, Math.random); paint?.(look.st);
    const a = newPerson(assets, Math.max(0, arch), look, { x, y, z, yaw, rate: 1, blob: .9 });
    playClip(assets, a, 'idle', Math.random(), 0); list.push(a); for (const r of meshes.recs) if (r.arch === a.arch) r.people.push(a); return a;
  }
  const drop = a => { let i = list.indexOf(a); if (i >= 0) list.splice(i, 1); for (const r of meshes.recs) { i = r.people.indexOf(a); if (i >= 0) r.people.splice(i, 1); } };
  const play = (a, clip) => { a.rate = 1; if (a.clip !== clip && assets.archs[a.arch].info[clip]) playClip(assets, a, clip, Math.random(), .25); };
  // walk towards a point; true when there
  function walk(a, x, z, dt, speed = 1.9) {
    const dx = x - a.x, dz = z - a.z, d = hypot(dx, dz); if (d < .12) return true;
    const k = Math.min(d, speed * dt); a.x += dx / d * k; a.z += dz / d * k; a.yaw = atan2(dx, dz); play(a, speed > 1.7 ? 'walkM' : 'walkS'); a.rate = speed / (assets.archs[a.arch].info[a.clip].v * a.sw); return false;
  }
  function tick(dt, hx, hz) {
    for (const a of list) { a.vis = hypot(a.x - hx, a.z - hz) < 90; const c = a.info; a.fr = (a.fr + dt * a.rate * c.n / c.dur) % c.n; if (a.bW > 0) a.bW = max(0, a.bW - dt / a.bFade); }
  }
  return { group, list, add, drop, play, walk, tick };
}
