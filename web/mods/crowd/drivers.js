// Drivers: brake for him and for people on the road, hoot, flash their lamps. Uses only what cars.js exposes:
// dynamic[], update(dt, time, hero) (which brakes for ONE point) and its own glow quads for the flash.
export function makeDrivers(ctx, P, director) {
  const { THREE, S, cam, city, st, snd } = ctx, cars = city.parts.cars, { sin, cos, abs, hypot, max, min } = Math;
  const N = 24, pos = new Float32Array(N * 3), k = new Float32Array(N), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { H: { value: 800 } }, vertexShader: 'attribute float k; varying float vk; uniform float H; void main(){ vk = k; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(H * .75 / -m.z, H * .2) * step(.01, k); }',
    fragmentShader: 'varying float vk; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; float a = exp(-d * d * 30.) * 1.6 + exp(-d * d * 5.) * .35 + exp(-abs(q.y) * 70.) * max(0., 1. - d) * .5; gl_FragColor = vec4(vec3(1., .91, .68) * a * vk, a * vk); }' });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 5; pts.visible = false; S.add(pts);
  let time = 0, lastHonk = -9, wait = 0; const flashes = [], cool = new Map(), honks = [], log = { honks: 0, flashes: 0, brakes: 0, rates: [] };
  // the car (moving) that would reach the point (x, z) soonest
  const coming = (x, z, far = 26, y = 0) => { let best = -1, bd = far; const D = cars.dynamic; for (let i = 0; i < D.length; i++) { const c = D[i], v = hypot(c.vx, c.vz); if (abs((c.y || 0) - y) > 2.6) continue; const fx = sin(c.yaw), fz = cos(c.yaw), dx = x - c.x, dz = z - c.z, along = dx * fx + dz * fz, side = abs(dx * fz - dz * fx); if (along > 0 && along < bd && side < c.hx + .7 && (v > .3 || along < 9)) { best = i; bd = along; } } return best; };
  const toot = (i, how) => { const c = cars.dynamic[i]; if (!c || (cool.get(i) || 0) > time || time - lastHonk < .45) return false; cool.set(i, time + 3 + Math.random() * 4); lastHonk = time;
    const base = c.type === 'motorbike' ? 1.45 : c.type === 'tuktuk' ? 1.28 : c.type === 'microbus' ? .86 : .92 + (i % 7) * .03, say = (delay, rate) => { log.honks++; log.rates.push(+rate.toFixed(2)); snd('honk', { x: c.x, z: c.z, rate, delay, g: .55 + Math.random() * .5, tuned: 1, wet: .35 }); };
    say(0, base * (1 + (Math.random() - .5) * .05)); if (how === 'happy' && Math.random() < .6) say(.34 + Math.random() * .2, base); if (how !== 'fright' || Math.random() < .5) flash(i, 2); return true; };
  const flash = (i, n) => { if (flashes.length < 6 && !flashes.some(f => f.i === i)) { flashes.push({ i, t: 0, n }); log.flashes++; } };
  // the director asks for a reaction from drivers near a moment
  const around = (x, z, how) => { const D = cars.dynamic, near = []; for (let i = 0; i < D.length; i++) { const c = D[i]; if ((hypot(c.vx, c.vz) > .3) && hypot(c.x - x, c.z - z) < 30) near.push(i); } near.sort(() => Math.random() - .5); near.slice(0, how === 'happy' ? 3 : 2).forEach((i, n) => honks.push({ i, how, at: time + .3 + n * .55 + Math.random() * .7 })); };
  // cars.update brakes for the one point it is given: hand it whoever on the road is most in danger, else him
  // in the big city (web/town) the cars brake for every point they are given and for anyone on the road by themselves
  const town = !!city.town, inRoad = (x, z) => { const s = city.surface(x, z); return s === 'road' || s === 'lane'; };
  const proxy = {}; const orig = cars.update; if (!town) cars.update = (dt, t, hero) => { if (!hero) return orig(dt, t, hero); const o = pickObstacle(hero); if (o === hero) return orig(dt, t, hero); Object.assign(proxy, hero, o); return orig(dt, t, proxy); };
  let target = null;
  const onLane = (x, z) => town ? inRoad(x, z) : abs(abs(x) - 1.8) < 1.6 || abs(z - 43) < 3.3;
  const pickObstacle = hero => {
    if (hero.y - (st.base || 0) < 2.5 && onLane(hero.x, hero.z) && coming(hero.x, hero.z, 30, st.base || 0) >= 0) return hero;   // he comes first
    if (target && onLane(target.x, target.z) && hypot(target.x - hero.x, target.z - hero.z) < 16) return { x: target.x, z: target.z, vx: 0, vz: 0 }; return hero; };
  function step(dt) {
    time += dt; wait -= dt;
    if (wait <= 0) { wait = .1; target = null;
      if (cars.obstacles && !town) { cars.obstacles.length = 0; for (const p of P.kit.list) if ((p.state === 'act' || p.state === 'cross' || p.state === 'flee') && (abs(p.x) < 6.3 || abs(p.z - 43) < 4.3)) cars.obstacles.push(p); }   /* used once cars.js has the list */
      let best = 1e9; const hx = st.x, hz = st.z;
      for (const p of P.kit.list) { if (!(p.state === 'act' || p.state === 'cross' || p.state === 'flee') || hypot(p.x - hx, p.z - hz) > 16 || !onLane(p.x, p.z)) continue; const i = coming(p.x, p.z, 26, p.y || 0); if (i < 0) continue; const c = cars.dynamic[i], d = hypot(c.x - p.x, c.z - p.z); if (d < best) { best = d; target = p; if (d < 16 && toot(i, 'fright')) { flash(i, 2); log.brakes++; } } }
      // him, low over the road or on foot in a lane
      const up = st.base > 2.6 && city.deckAt?.(hx, hz) != null; if (st.y + (up ? 0 : st.base) < 2.6 && (up || onLane(hx, hz))) { const i = coming(hx, hz, 17, st.base); if (i >= 0) { if (toot(i, 'fright')) log.brakes++; if (Math.random() < .08) flash(i, 1); } }
      else if ((st.mode === 'swing' || st.mode === 'zip') && st.y < 7 && Math.random() < .035) { const i = coming(hx, hz, 22, st.base); if (i >= 0) toot(i, 'happy'); } }
    for (let n = honks.length - 1; n >= 0; n--) if (time >= honks[n].at) { toot(honks[n].i, honks[n].how); honks.splice(n, 1); }
    for (let n = flashes.length - 1; n >= 0; n--) { const f = flashes[n]; f.t += dt; if (f.t > f.n * .3) flashes.splice(n, 1); }
  }
  function draw() {
    let n = 0; const cx = cam.position.x, cz = cam.position.z;
    for (const f of flashes) { const c = cars.dynamic[f.i]; if (!c || f.t % .3 > .16) continue; const fx = sin(c.yaw), fz = cos(c.yaw), moto = c.type === 'motorbike' || c.type === 'tuktuk', sides = moto ? [0] : [-1, 1];
      for (const s of sides) { if (n >= N) break; const x = c.x + fx * (c.hz + .06) + fz * s * c.hx * .66, z = c.z + fz * (c.hz + .06) - fx * s * c.hx * .66, y = c.type === 'microbus' ? .85 : c.type === 'pickup' ? .9 : .72, dx = cx - x, dz = cz - z, front = (dx * fx + dz * fz) / (hypot(dx, dz) || 1); const v = max(0, min(1, (front + .15) * 2.2)); if (!v) continue; pos[n * 3] = x; pos[n * 3 + 1] = y + (c.y || 0); pos[n * 3 + 2] = z; k[n] = v; n++; } }
    pts.visible = n > 0; g.setDrawRange(0, n); if (n) { g.attributes.position.needsUpdate = g.attributes.k.needsUpdate = true; mat.uniforms.H.value = ctx.R.domElement.height; }
  }
  const reset = () => { flashes.length = 0; honks.length = 0; cool.clear(); target = null; lastHonk = -9; Object.assign(log, { honks: 0, flashes: 0, brakes: 0, rates: [] }); };
  return { step, draw, reset, around, flash, log, pts, get target() { return target; }, coming };
}
