// Proof and pictures: a bot that races with the keys a player has (W, Shift, E, R, Space, and turning the camera).
// Test 0 flies all three courses; 1, 2, 3 one course each; 10+ take pictures on the way (see SHOTS).
import * as THREE from 'three';
const DT = 1 / 120;

export function makeBot(ctx) {
  const { st, view, keys, cam } = ctx, { hypot, atan2, abs, sin, cos } = Math;
  const press = (code, down) => { const eaten = ctx.mods.some(m => m.key?.(code, down)); if (!eaten && down && code === 'Space') ctx.jump(); };
  const face = (x, z) => { view.yaw = atan2(-(x - st.x), -(z - st.z)); view.orb = 0; };
  // turn the camera to look at a point, as a player would before pressing R
  const look = (x, y, z) => { const dx = x - st.x, dz = z - st.z, l = hypot(dx, dz) || 1, hy = st.base + st.y; view.yaw = atan2(-dx, -dz); view.orb = 0; cam.position.set(st.x - dx / l * 5, hy + 2.6, st.z - dz / l * 5); cam.lookAt(x, y, z); cam.updateMatrixWorld(true); };
  let E = false, held = 0, zipT = 0, still = 0, detour = 0, side = 1;
  const setE = v => { if (v !== E) { press('KeyE', v); E = v; held = 0; } };
  return {
    stop() { setE(false); keys.w = keys.shift = false; },
        // one step toward a ring-like target { x, y, z, hint }
    steer(q) {
      const d = hypot(q.x - st.x, q.z - st.z), y = st.base + st.y + 1, v = hypot(st.vx, st.vz);
      held += DT; zipT -= DT; keys.w = keys.shift = true; face(q.x, q.z);
      // wedged in a corner or against a post: walk out sideways, as a player would, then carry on
      still = st.mode === 'ground' && v < .5 ? still + DT : 0; if (still > .4) { detour = .7; side = -side; still = 0; }
      if (detour > 0) { detour -= DT; setE(false); face(st.x + (q.z - st.z) * side - (q.x - st.x) * .3, st.z - (q.x - st.x) * side - (q.z - st.z) * .3); return; }
      let want = y < q.y + 1.5;
      if (st.mode === 'air' && st.vy > 4) want = false;
      if (st.mode === 'swing') {
        want = !(y > q.y + .8 && st.vy > 1.5) && !(y > q.y + 4);
        const off = abs(atan2(sin(atan2(q.x - st.x, q.z - st.z) - atan2(st.vx, st.vz)), cos(atan2(q.x - st.x, q.z - st.z) - atan2(st.vx, st.vz))));
        if (off > .9 && v > 6 && held > .35) want = false; // a corner: let go and take a new anchor
      }
      if (q.hint === 'zip' && d < 28 && st.mode !== 'zip') {
        want = false; if (zipT <= 0 && y < q.y + 3) { setE(false); look(q.x, q.y - 1, q.z); press('KeyR', true); press('KeyR', false); zipT = .5; }
      }
      if (q.hint === 'low' && d < 28) want = false;
      if (st.mode === 'zip') want = false;
      if (st.mode === 'ground') { if (E && held > .25) setE(false); else if (want && !E && held > .05) setE(true); if (q.hint === 'zip' && d < 3 && y < q.y - 1.5) press('Space', true); }
      else setE(want);
    }
  };
}

export function makeTests(ctx, Q, M) {
  const { st, view, keys, FOV, cam } = ctx, { hypot, atan2, PI } = Math, { R, courses } = M;
  const quiet = () => { for (const b of ctx.crew.bots) { b.down = -1e9; b.p.set(900, 0, 0); b.v.set(0, 0, 0); } };
  // fly a course; stop(k, d) may end early for a picture
  function fly(c, sim, stop) {
    const bot = makeBot(ctx); quiet(); Q.reset(); M.start(c); sim(3.05);
    const o = { ok: false, rings: 0, time: 0, ringTimes: [], path: [], backs: 0 }; let t = 0, last = 0, next = 0;
    while (R.c && t < 150) {
      const q = R.c.rings[R.k]; if (stop?.(R.k, hypot(q.x - st.x, q.z - st.z), q)) break;
      bot.steer(q); if (R.offer) { ctx.mods.some(m => m.key?.('KeyG', true)); o.backs++; } sim(DT); t += DT;
      const k = R.c ? R.k : c.rings.length; if (k !== o.rings) { o.rings = k; o.ringTimes.push(+t.toFixed(1)); }
      if (t >= next) { next += .25; o.path.push([+st.x.toFixed(1), +(st.base + st.y + 1).toFixed(1), +st.z.toFixed(1), st.mode, k]); }
    }
    bot.stop(); o.time = +t.toFixed(2); o.ok = o.rings === c.rings.length; return o;
  }
  const report = ({ sim }, list) => { const out = list.map(c => { const o = fly(c, sim); return { id: c.id, ok: o.ok, rings: o.rings + '/' + c.rings.length, botSeconds: o.time, medals: c.line, restarts: o.backs, ringTimes: o.ringTimes.join(' '), stoppedAt: o.ok ? undefined : [st.x, st.base + st.y, st.z].map(v => +v.toFixed(1)) }; }); Q.reset(); return JSON.stringify(out); };
  // a picture from the player's own camera, a little before ring k of course n
  function shot(n, k, dist, h) {
    return ({ sim, draw }) => {
      fly(courses[n], sim, (i, d) => i === k && d < dist);
      const q = R.c.rings[R.k], v = hypot(st.vx, st.vz), yaw = v > 3 ? atan2(st.vx, st.vz) : atan2(q.x - st.x, q.z - st.z);
      view.yaw = yaw + PI; view.orb = 0; view.pitch = .14; view.dist = 5.2; view.up = .42 + Math.max(0, st.y * .2); FOV[0] = 55; cam.fov = 55; cam.updateProjectionMatrix(); view.x = st.x; view.z = st.z; view.y = st.base + st.y + 1.2;
      M.rings.draw(1); draw(0, true); view.up = 0; FOV[0] = 34; return { drawn: true };
    };
  }
  // is anything inside a hoop or just before and behind it? city boxes (walls) and every drawn mesh (trees, signs, balconies)
  // the drawn triangles within reach of a point (walls, trees, signs, balconies; not the far stand-ins)
  let meshes = null;
  function nearby(at, rad) {
    if (!meshes) { ctx.city.group.updateMatrixWorld(true); meshes = []; ctx.city.group.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && !/far/.test(m.name) && m.material.side !== THREE.BackSide && m.geometry.attributes.position) { m.geometry.boundingSphere || m.geometry.computeBoundingSphere(); meshes.push(m); } }); }
    const out = [], T3 = new THREE.Triangle(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), s = new THREE.Sphere(), box = new THREE.Box3().setFromCenterAndSize(at, new THREE.Vector3(rad * 2, rad * 2, rad * 2));
    for (const m of meshes) for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) {
      M.copy(m.matrixWorld); if (m.isInstancedMesh) { m.getMatrixAt(k, I); M.multiply(I); }
      s.copy(m.geometry.boundingSphere).applyMatrix4(M); if (s.center.distanceTo(at) > s.radius + rad) continue;
      const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count;
      for (let i = 0; i < n; i += 3) { const t = T3; t.a.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(M); t.b.fromBufferAttribute(p, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(M); t.c.fromBufferAttribute(p, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(M); if (box.intersectsTriangle(t)) out.push([t.clone(), m.name || m.parent?.name || 'mesh']); }
    }
    return out;
  }
  // is anything inside a hoop or just before and behind it?
  function clutter(only) {
    const list = only || courses;
    const ray = new THREE.Ray(), o = ray.origin, d = ray.direction, n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), hp = new THREE.Vector3(), at = new THREE.Vector3(), out = [];
    let tris = [];
    const cast = (len) => { let best = null, bd = len; for (const [t, name] of tris) if (ray.intersectTriangle(t.a, t.b, t.c, false, hp)) { const e = hp.distanceTo(o); if (e < bd) { bd = e; best = { name, distance: e }; } } return best; };
    for (const c of list) c.rings.forEach((q, i) => {
      const hits = {}; let box = 0; n.set(q.nx, q.ny, q.nz).normalize(); tris = q.tris || nearby(at.set(q.x, q.y, q.z), q.r + 2); u.set(n.z, 0, -n.x).normalize(); v.crossVectors(n, u);
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; d.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
        if (q.hint === 'zip' && d.y < -.2) continue; // the roof itself
        if (ctx.city.ray(q.x, q.y, q.z, q.x + d.x * q.r, q.y + d.y * q.r, q.z + d.z * q.r, 0) < 1) box++;
        for (const off of [-1.5, 0, 1.5]) { o.set(q.x, q.y, q.z).addScaledVector(n, off); const h = cast(q.r); if (h) { const key = h.name + '@' + h.distance.toFixed(1) + (d.y < -.5 ? 'below' : d.y > .5 ? 'above' : 'side'); hits[h.name] ||= key; } } }
      o.set(q.x, q.y, q.z).addScaledVector(n, -4); d.copy(n); const h = cast(8); if (h) hits.ahead = h.name + ' at ' + (h.distance - 4).toFixed(1);
      if (box || Object.keys(hits).length) out.push(`${c.id} ring ${i + 1} [${q.x},${q.y},${q.z}] walls:${box} ${Object.values(hits).join(', ')}`);
    });
    return out.join('\n') || 'all hoops clear';
  }
  const SHOTS = [[0, 0, 22], [0, 3, 30], [0, 9, 30], [0, 14, 26], [1, 1, 18], [1, 3, 32], [1, 6, 30], [1, 15, 34], [2, 1, 30], [2, 2, 24], [2, 7, 32], [2, 13, 30]];
  const tests = [h => report(h, courses), h => report(h, [courses[0]]), h => report(h, [courses[1]]), h => report(h, [courses[2]]), () => clutter(),
    // the rules around the flying: the count holds him, standing still offers G, a missed ring is noticed, X leaves nothing behind
    ({ sim }) => {
      const o = {}, press = code => ctx.mods.some(m => m.key?.(code, true)), c = courses[0]; quiet(); Q.reset(); M.start(c);
      keys.w = keys.shift = true; sim(2.9); o.heldDuringCount = +hypot(st.x - c.start[0], st.z - c.start[1]).toFixed(2); keys.w = keys.shift = false; sim(.2);
      sim(26); o.offeredAfterStanding = R.offer; const t0 = R.t; st.x += 1; press('KeyG'); sim(.1); o.restartKeepsClock = R.t > t0; o.backAt = [+st.x.toFixed(1), +st.z.toFixed(1)].join();
      // run past the first ring beside it
      const q = c.rings[0]; st.x = q.x - 7; st.z = q.z - 3; st.base = 0.15; st.y = 0; sim(.02); view.yaw = PI; view.orb = 0; keys.w = keys.shift = true; sim(1); keys.w = keys.shift = false; o.missNoticed = R.misses === 1; o.stillRing = R.k + 1;
      press('KeyX'); sim(.1); o.afterX = !Q.now && !R.c; return JSON.stringify(o);
    }];
  while (tests.length < 10) tests.push(() => 'unused');
  for (const s of SHOTS) tests.push(shot(...s));
  return tests;
}
