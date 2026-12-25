// What the simulation's people look like. The boss, drivers and collectors are the cast's own bodies; passengers and onlookers
// are drawn with the city crowd's meshes (no extra draw calls), with their bags and a blob under their feet.
import * as THREE from 'three';
// the town files of the city in use (game.js sets KH_TOWN before the mods load; node tests have none)
const T = `../../${globalThis.KH_TOWN || 'town'}`;
const [{ playClip, newPerson }, { makeLook }, { makeHands, HOLD }, { makeCast }, { CLIPS: CAST, clipNames: castNames }] = await Promise.all(
  ['people-render', 'people-looks', 'mawqaf-hands', 'cast', 'cast-clips'].map(n => import(`${T}/${n}.js`)));
import { pose } from '../../anim.js';
const { sin, cos, min, max, floor, hypot, PI } = Math, TAU = PI * 2;
// two poses the cast did not come with: the forehead kiss and a man with his arms tied to his sides
function castExtras() {
  const stand = o => pose({ h: .972, Lc: .2, Rc: .2, Lfx: .13, Rfx: .13, Lfz: .035, Rfz: -.035, Lfy: .15, Rfy: .19, sp: .025, np: .02, ...o });
  const add = (n, c) => { if (!CAST[n]) { CAST[n] = c; castNames.push(n); } };
  add('mq_hug', { n: 24, dur: 2.2, f: u => { const k = sin(TAU * u); return stand({ sp: .06 + .012 * k, np: .04, ny: -.22, Rux: .46, Ruy: -.28, Ruz: .84, Rlx: -.66, Rly: .0, Rlz: .75, Rc: .05, Lux: .44, Luy: -.76, Luz: .48, Llx: -.56, Lly: .4, Llz: .72, Lc: .05 }); } });
  add('mq_kiss', { n: 24, dur: 2.2, f: u => { const k = .9 + .1 * sin(TAU * u); return stand({ hz: .03, sp: .14 * k, np: .22 * k, ux: .3, uy: -.42, uz: .86, lx: -.08, ly: .08, lz: 1, c: .1 }); } });
  add('mq_tied', { n: 24, dur: 1.3, f: () => stand({ ux: .08, uy: -1, uz: 0, lx: -.05, ly: -1, lz: .08, c: .9 }) });
  add('mq_bow', { n: 24, dur: 2.2, f: u => stand({ sp: .15 + .02 * sin(TAU * u), np: .36, ux: .22, uy: -.95, uz: .2, lx: 0, ly: -.75, lz: .66, c: .3 }) });
}
const CASTCLIP = { idle: 'idle', walk: 'walk', jog: 'jog', talk: 'talk', phone: 'idle', holdTea: 'standdrink', mq_beads: 'idle', clap: 'accept', film: 'idle', call: 'beckon', callIn: 'beckon', mq_shake: 'accept', mq_hug: 'mq_hug', mq_kiss: 'mq_kiss', mq_tied: 'mq_tied', mq_bow: 'mq_bow', mq_look: 'idle' };

export async function makeViews(parent, assets, rnd) {
  const group = new THREE.Group(); group.name = 'maw2af-folk'; parent.add(group);
  castExtras();
  const cast = await makeCast(group, { rnd });
  const views = new Map(), own = [], handList = [];
  const hands = makeHands(group, assets, handList);
  let crowd = null;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(20,12,6,.55)'); gr.addColorStop(.45, 'rgba(20,12,6,.28)'); gr.addColorStop(1, 'rgba(20,12,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 48); blobs.name = 'maw2af-feet'; blobs.frustumCulled = false; blobs.renderOrder = 1; blobs.count = 0; group.add(blobs);
  const phones = new THREE.InstancedMesh(new THREE.BoxGeometry(.152, .076, .011), new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: .28, metalness: .4 }), 12); phones.name = 'maw2af-phones'; phones.frustumCulled = false; phones.castShadow = false; phones.count = 0; phones.visible = false; group.add(phones);
  const handBones = [], BM = new THREE.Matrix4(), PM = new THREE.Matrix4(), h1 = new THREE.Vector3(), h2 = new THREE.Vector3();
  const knuckle = (p, side, out) => { const A = assets.archs[p.arch], H = handBones[p.arch] ||= Object.fromEntries(['L', 'R'].map(k => { const i = A.e.bones.findIndex(b => b[0] === 'finger3-1.' + k); return [k, { i, p: new THREE.Vector3(...A.e.bones[i][2]) }]; })); const B = H[side], data = A.bones.image.data, width = A.bones.image.width, r = p.row + (floor(p.fr + .5) % p.n), o = (r * width + B.i * 3) * 4;
    BM.set(data[o], data[o + 1], data[o + 2], data[o + 3], data[o + 4], data[o + 5], data[o + 6], data[o + 7], data[o + 8], data[o + 9], data[o + 10], data[o + 11], 0, 0, 0, 1); PM.compose(p3.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), s3.set(p.sw, p.sh, p.sw)); return out.copy(B.p).applyMatrix4(BM).applyMatrix4(PM); };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  const isCast = a => !!a.arch;
  function make(a) {
    if (isCast(a)) { const p = cast.spawn(a.arch, { x: a.x, z: a.z, yaw: a.yaw, seed: a.id }); p.gaze = null; return { cast: true, p, arch: a.arch, holds: '' }; }
    const name = assets.names.includes(a.body) ? a.body : 'man_shirt', arch = assets.names.indexOf(name);
    const p = newPerson(assets, arch, makeLook(name, rnd), { name, id: a.id, rate: 1, holds: null }); playClip(assets, p, 'idle', rnd(), 0);
    for (const r of crowd.recs) if (r.arch === arch) r.people.push(p); own.push(p); handList.push(p); return { cast: false, p };
  }
  function drop(v) {
    if (v.cast) { cast.remove(v.p); return; }
    for (const r of crowd.recs) if (r.arch === v.p.arch) { const i = r.people.indexOf(v.p); if (i >= 0) r.people.splice(i, 1); }
    own.splice(own.indexOf(v.p), 1); handList.splice(handList.indexOf(v.p), 1);
  }

  function castHold(v, a) {
    const h = a.holds, c = a.clip; let R = null, L = a.kind === 'boss' ? 'beads' : null;
    if (a.kind === 'boss') { if (c === 'mq_write') { L = 'notebook'; R = 'pen'; } else if (c === 'mq_count' || h === 'money') R = 'money'; else if (h === 'whistle') R = 'whistle'; else if (h === 'glass') R = 'glass'; else if (h === 'book') L = 'notebook'; }
    else if (h === 'money' || c === 'mq_count') R = 'money'; else if (h === 'glass' || c === 'holdTea') R = 'glass'; else if (h === 'cloth') R = 'towel'; else if (c === 'phone') R = 'phone'; else if (c === 'mq_beads') R = 'beads';
    const key = R + '|' + L; if (v.holds !== key) { v.holds = key; v.p.hold(R, 'R'); v.p.hold(L, 'L'); }
  }

  function sync(sim, hero, dt) {
    const agents = sim.folk.agents, seen = new Set();
    let k = 0, ph = 0;
    for (const a of agents) {
      let v = views.get(a); if (v?.cast && v.arch !== a.arch) { drop(v); v = null; } if (!v) views.set(a, v = make(a));
      seen.add(a); const p = v.p, anim = a.anim; p.x = a.x; p.y = a.y; p.z = a.z; p.yaw = a.yaw;
      const u = anim ? min(1, anim.t / anim.dur) : 0, gone = anim && (anim.out ? u < .06 : u > .95);
      if (v.cast) {
        const name = CASTCLIP[a.clip] || (a.clip.startsWith('mq_') ? a.clip.slice(3) : a.clip);
        p.hidden = !!gone;
        const loop = name !== 'board', rate = name === 'walk' ? a.v / p.speedOf('walk') || 1 : name === 'jog' ? a.v / p.speedOf('jog') || 1 : 1;
        if (p.clips.includes(name)) p.play(name, { loop, speed: rate });
        if (anim && name === 'board') p.fr = (anim.out ? 1 - u : u) * (p.n - 1);
        p.gaze = a.kind === 'boss' && !a.path && hypot(a.x - hero.x, a.z - hero.z) < 2.5 ? undefined : null;
        castHold(v, a);
      } else {
        let name = a.clip; if (name === 'walk') name = a.v < 1.2 ? 'walkS' : 'walkM';
        const info = assets.archs[p.arch].info; if (!info[name]) name = 'idle';
        if (p.clip !== name) playClip(assets, p, name, anim ? 0 : rnd(), anim ? .12 : .25);
        const c = p.info; p.rate = (name === 'walkS' || name === 'walkM' || name === 'jog') && c.v ? a.v / (c.v * p.sw) : 1;
        if (anim) p.fr = (anim.out ? 1 - u : u) * (p.n - 1); else { const step = dt * p.rate * c.n / c.dur; p.fr = c.loop ? (p.fr + step + c.n) % c.n : min(c.n - 1, p.fr + step); }
        if (p.bW > 0) { p.bW = max(0, p.bW - dt / p.bFade); }
        p.vis = !gone && hypot(a.x - hero.x, a.z - hero.z) < 95;
        p.holds = a.holds && HOLD[a.holds] !== undefined ? HOLD[a.holds] : null;
        if (p.vis && p.clip === 'mq_film' && ph < 12) { knuckle(p, 'L', h1); knuckle(p, 'R', h2); h1.add(h2).multiplyScalar(.5); h1.y += .012; q.setFromAxisAngle(up, p.yaw); M.compose(h1, q, s3.set(1, 1, 1)); phones.setMatrixAt(ph++, M); }
        if (p.vis && !anim && k < 48) { q.setFromAxisAngle(up, p.yaw); M.compose(p3.set(p.x, .016, p.z), q, s3.set(.9 * p.sw, 1, 1.03 * p.sw)); blobs.setMatrixAt(k++, M); }
      }
    }
    for (const [a, v] of views) if (!seen.has(a)) { drop(v); views.delete(a); }
    phones.count = ph; phones.visible = ph > 0; phones.instanceMatrix.needsUpdate = true;
    blobs.count = k; blobs.visible = k > 0; blobs.instanceMatrix.needsUpdate = true;
    cast.update(dt, hero);
  }
  return { group, sync, hands, cast, setCrowd: c => { crowd = c; }, view: a => views.get(a), get crowd() { return crowd; } };
}
