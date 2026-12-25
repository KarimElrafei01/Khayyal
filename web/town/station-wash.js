// The car wash of the Fuel Up station: a working tunnel that cars drive up to, ride through and leave, one after another.
// makeWash({ KERB, mats, people }) -> { group, colliders, lights, lampPositions, spots, cars, waterPoints, washCars, update(dt, hero, people, traffic), stats }
//   cars      live records of the cars in the loop (read only)
//   washCars  [{x,y,z,yaw,hx,hz,h}] solid boxes of those cars, h = 0 when there is none: the city should push him out of them
//   lights    [[x, z, radius, [r,g,b], strength]] pools for the station's painted light map
//   heroWet   0..1: how wet he still is
import * as THREE from 'three';
import { Y, X0, X1, Z0, Z1, MID, ARCH, CURTAIN_X, BRUSH_A, TOP_X, BRUSH_B, DRY_X, BINS, SLOTS, makeUniforms, loadWashModels, rng } from './station-wash-kit.js';
import { makeSignAtlas, makeSolid, makeGlass } from './station-wash-mat.js';
import { makeSoak } from './station-wash-soak.js';
import { makeEquipment, makeFar } from './station-wash-equip.js';
import { makeBrushes, makeCurtain, makeDryBar, BRUSHES } from './station-wash-moving.js';
import { makeSpray, makeFans, makeFloor, makeApron } from './station-wash-water.js';
import { loadCars, makeCar } from './station-wash-cars.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';

// the way every car goes: up newc, in at the north drive, up the side of the forecourt, through the tunnel, round the back and out
const ROUTE = [[318.1, -120], [318.1, -80], [318.1, -40], [318.1, -5], [318.15, 12], [319.4, 21], [322.6, 26], [327, 27.8], [330.4, 28.4], [332.4, 31], [333.2, 35], [333.25, 39], [333.6, 42.6], [335.2, 45], [337.4, 45.75], [339.5, 45.8], [344, 45.8], [349, 45.8], [353, 45.8], [355.8, 45.8],
  [358.6, 45.5], [361.1, 44.3], [362.2, 42.3], [361.3, 40.3], [359, 39.3], [354.5, 39.5], [349, 40], [343.8, 39.2], [339.6, 36], [336.6, 30.5], [334, 25.8], [331, 23.2], [327.5, 22.4], [324.4, 20.5], [322.4, 16], [321.9, 8], [321.9, -30], [321.9, -75], [321.9, -125]];
const PAINT = [0x0b0d11, 0xd8d9d6, 0x6a7078, 0x10255c, 0x62070c, 0xb9b4a8, 0x0d3a30, 0x9da2a8];
const N_CARS = 7, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export async function makeWash(opts = {}) {
  const t0 = performance.now(), U = makeUniforms();
  const [mod, models] = await Promise.all([loadWashModels(), loadCars()]);
  const group = new THREE.Group(); group.name = 'station-wash';
  const near = new THREE.Group(), fine = new THREE.Group(); near.name = 'wash-near'; fine.name = 'wash-fine'; group.add(near);

  // ---- standing equipment
  const atlas = makeSignAtlas(), solid = makeSolid(U, atlas), eq = makeEquipment(mod);
  const eqMesh = new THREE.Mesh(eq.geo, solid); eqMesh.name = 'wash-equip'; eqMesh.receiveShadow = true; near.add(eqMesh);
  // the sun is kept out by a few plain slabs (roof, upstands, portals) that draw nothing themselves
  { const slab = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const list = [slab(X0, X1, Y + 3.57, Y + 3.79, Z0, Z1), slab(X0, X1, 0, Y + .85, Z0 + .04, Z0 + .18), slab(X0, X1, 0, Y + .85, Z1 - .18, Z1 - .04), slab(X0, X1, Y + 3.3, Y + 3.5, Z0, Z0 + .22), slab(X0, X1, Y + 3.3, Y + 3.5, Z1 - .22, Z1)];
    for (const x of [X0 - .34, X1 - .12]) { list.push(slab(x, x + .46, Y + 3.52, Y + 4.53, Z0 - .2, Z1 + .2), slab(x, x + .46, 0, Y + 3.5, Z0 - .2, Z0 + .28), slab(x, x + .46, 0, Y + 3.5, Z1 - .28, Z1 + .2)); }
    for (let i = 1; i < 5; i++) { const x = X0 + .12 + i * (X1 - X0 - .24) / 5; list.push(slab(x - .05, x + .05, Y + .9, Y + 3.3, Z0 + .07, Z0 + .17), slab(x - .05, x + .05, Y + .9, Y + 3.3, Z1 - .17, Z1 - .07)); }
    const caster = new THREE.Mesh(mergeGeometries(list), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); caster.name = 'wash-caster'; caster.castShadow = true; near.add(caster); }
  const glass = new THREE.Mesh(mergeGeometries(eq.glass), makeGlass(U)); glass.name = 'wash-glass'; glass.renderOrder = 4; near.add(glass);
  const floor = makeFloor(U); near.add(floor);
  const apron = makeApron(U); near.add(apron.mesh);
  const brushes = makeBrushes(U, mod); near.add(brushes.mesh);
  const curtain = makeCurtain(U); near.add(curtain.mesh);
  const dryBar = makeDryBar(mod, solid); near.add(dryBar);
  const spray = makeSpray(U); fine.add(spray.mesh);
  const fans = makeFans(U); near.add(fans.mesh); near.add(fine);
  const farMesh = new THREE.Mesh(makeFar(), solid); farMesh.name = 'wash-far'; farMesh.visible = false; group.add(farMesh);
  const nearOnly = [eqMesh, glass, floor, apron.mesh, brushes.mesh, curtain.mesh, dryBar, fans.mesh];
  // soft contact shade under every car: one draw call for all of them
  const blobMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 u; void main(){ vec2 q = max(abs(u) - vec2(.55, .68), 0.) / vec2(.45, .32); gl_FragColor = vec4(0., 0., 0., .55 * (1. - smoothstep(0., 1., length(q)))); }' });
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), blobMat, 16); blobs.name = 'wash-contact'; blobs.frustumCulled = false; group.add(blobs);
  const bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), bp = new THREE.Vector3(), bs = new THREE.Vector3(), be = new THREE.Euler();
  // bounds for the meshes placed by their shaders
  const sphere = new THREE.Sphere(new THREE.Vector3(348, 2, MID), 11);
  for (const m of [brushes.mesh, curtain.mesh, spray.mesh, fans.mesh]) { m.geometry.boundingSphere = sphere.clone(); m.frustumCulled = true; }

  // ---- the route
  const curve = new THREE.CatmullRomCurve3(ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); curve.arcLengthDivisions = 1600;
  const LEN = curve.getLength(), SAMPLES = Math.ceil(LEN * 4), PTS = curve.getSpacedPoints(SAMPLES);
  const at = (s, o = {}) => { const u = clamp(s / LEN, 0, 1) * SAMPLES, i = Math.min(SAMPLES - 1, u | 0), k = u - i; o.x = PTS[i].x + (PTS[i + 1].x - PTS[i].x) * k; o.z = PTS[i].z + (PTS[i + 1].z - PTS[i].z) * k; return o; };
  const sOf = (x, z) => { let best = 0, d = 1e9; for (let i = 0; i <= SAMPLES; i++) { const e = Math.hypot(PTS[i].x - x, PTS[i].z - z); if (e < d) { d = e; best = i; } } return best / SAMPLES * LEN; };
  const S_DRIVE = sOf(319.4, 21), S_Q = sOf(338.3, MID), S_OUT = sOf(355.8, MID), S_ROAD = sOf(322.4, 16);
  // where a wash car waits (its middle) for the lane at x 321.9, whose cars drive towards -z: before turning in across it, and before coming out into it. z0..z1 = where a car there is in the way, zs = below it one standing still blocks too
  const GAPS = [{ s: sOf(318.15, 12), z0: 17, z1: 58, zs: 32 }, { s: sOf(328.6, 22.6), z0: 6, z1: 52, zs: 27 }];
  // where each of the two crossings cuts the far lane (x 321.9): held from the moment a car sets off across
  for (const g of GAPS) { const P = {}; let s = g.s; while (s < g.s + 30 && Math.abs(at(s, P).x - 321.9) > .5) s += .25; g.sx = s; g.zc = at(s, P).z; }
  const HOLD = Math.max(...GAPS.map(g => g.zc)) + 3;   // oncoming cars are held before BOTH crossings, so that nobody waits on top of the other one
  let holdT = 0, rest = 0;   // turns: after 12 s of crossings the road has 10 s to itself
  const points = []; // what the city's traffic sees of the cars that are on the road: three rounds each, moving

  // ---- the cars
  const r = rng(20011), washCars = [], prof = U.uProf.value.image.data;
  const cars = [];
  for (let i = 0; i < Math.min(N_CARS, SLOTS); i++) {
    const car = { i, s: 0, v: 0, x: 0, z: 0, yaw: 0, roll: 0, steer: 0, gear: null, hx: 1, hz: 2.3, wet: 0, dirt: 1, brake: 0, blocked: 0, waited: 0, gone: false, out: 0 };
    washCars.push({ x: 1e5, y: Y, z: 1e5, yaw: 0, hx: 1, hz: 2.3, h: 0, vx: 0, vz: 0, type: 'saloon', wash: true }); cars.push(car);
  }
  let spawned = 0;
  const dress = c => {
    const n = spawned++, model = models[(n * 3 + 1) % models.length];
    if (c.gear) group.remove(c.gear.group);
    c.gear = (c.pool ||= new Map()).get(model.id); if (!c.gear) c.pool.set(model.id, c.gear = makeCar(model, 0xffffff));
    c.gear.U.uTint.value.setHex(PAINT[(n * 3 + 2) % PAINT.length]); group.add(c.gear.group);
    c.hx = model.info.width / 2; c.hz = model.info.length / 2; c.wb = model.info.length * .6; c.wr = model.info.wheelRadius; c.h = model.info.height;
    for (let b = 0; b < BINS; b++) { prof[(c.i * BINS + b) * 4] = model.top[b] + Y; prof[(c.i * BINS + b) * 4 + 1] = model.hw[b]; }
    U.uProf.value.needsUpdate = true;
    c.dirt = .85 + r() * .15; c.wet = 1; c.reached = -1e3; apron.forget('L' + c.i); apron.forget('R' + c.i);
  };
  const A = {}, B = {};
  const floorY = x => Y * clamp((x - 324.2) / 1.2, 0, 1);   // the road outside is at 0, the forecourt at .15
  const pose = c => { at(c.s - c.wb / 2, A); at(c.s + c.wb / 2, B); c.x = (A.x + B.x) / 2; c.z = (A.z + B.z) / 2; const ya = floorY(A.x), yb = floorY(B.x); c.y = (ya + yb) / 2; c.pitch = -Math.atan2(yb - ya, c.wb); const yaw = Math.atan2(B.x - A.x, B.z - A.z);
    at(c.s + c.wb / 2 + 1.2, A); const ahead = Math.atan2(A.x - B.x, A.z - B.z); c.steerT = clamp(Math.atan2(Math.sin(ahead - yaw), Math.cos(ahead - yaw)) * 1.3, -.55, .55); c.yaw = yaw; };
  // to begin with: one in the tunnel, two waiting, one leaving, the rest on the road
  if (models.length) [S_Q + 9, S_Q, S_Q - 5.8, S_Q + 27, S_Q - 24, S_ROAD + 40, 40].forEach((s, i) => { const c = cars[i]; if (!c) return; dress(c); c.s = s; if (s > S_OUT) { c.dirt = .05; c.wet = .8; c.reached = 999; } pose(c); });
  else cars.length = 0;

  // ---- what the game asks of us
  const spots = [{ x: X0 - 1.3, z: Z0 - 1.05, yaw: Math.PI / 2, kind: 'attendant' }, { x: X1 + 2.2, z: Z0 - 1.4, yaw: -Math.PI / 2, kind: 'attendant' }];
  const lights = [[X0 - .5, MID, 3.6, [255, 190, 140], .35], [X0 + 1.6, MID, 2.6, [190, 90, 200], .3], [X0 + 5.5, MID, 3, [150, 190, 255], .3], [X0 + 10, MID, 3, [150, 190, 255], .3], [X1 + .6, MID, 3.2, [255, 200, 150], .55], [330.05, 39.3, 1.6, [255, 190, 110], .4]];
  const waterPoints = ARCH.map(x => ({ x, y: 2.4, z: MID, on: 0 })).concat([{ x: TOP_X, y: 1.6, z: MID, on: 0 }, { x: DRY_X, y: 2.2, z: MID, on: 0, air: true }]);

  // the camera, to know what can be seen (the apron is drawn whenever the wash is near)
  let camera = null; const frustum = new THREE.Frustum(), PM = new THREE.Matrix4(), ball = new THREE.Sphere(); apron.mesh.onBeforeRender = (_, __, c) => { camera = c; };
  const hero = { x: 1e9, y: 0, z: 0, riding: false, wet: 0, inside: false };
  const brush = BRUSHES.map(b => ({ z: MID + b.side * 1.5, y: b.top ? Y + 3.0 : Y + .2, spin: r() * 6, w: 0, spread: .12 }));
  const soak = makeSoak(group, spray.uniforms.uBody.value);
  const on = U.uOn.value; let time = 0, dryY = Y + 2.3, light = 0, wide = false;

  const carHere = (c, x, pad = 0) => Math.abs(c.z - MID) < .5 && Math.abs(c.x - x) < c.hz + pad;
  const sample = (c, x) => { const u = (x - c.x + c.hz) / (2 * c.hz); if (u < 0 || u > 1) return null; const b = Math.round(u * (BINS - 1)); return { top: prof[(c.i * BINS + b) * 4], hw: prof[(c.i * BINS + b) * 4 + 1] }; };
  const tunnelCars = [];

  function drive(c, dt, seen, traffic, people) {
    if (c.gone) { // waiting out of sight to come round again
      if (!seen(at(0, A).x, A.z) && !cars.some(o => o !== c && !o.gone && o.s < 14) && !(traffic && traffic.some(o => o.h && !o.wash && Math.abs(o.x - A.x) < 2.5 && Math.abs(o.z - A.z) < 16))) { c.gone = false; dress(c); c.s = 0; c.v = 5; pose(c); }
      return;
    }
    const s = c.s;
    let want = s < S_DRIVE - 8 ? 7.5 : s < S_DRIVE + 8 ? 3 : s < S_Q - 3 ? 3 : s < S_Q + 2 ? 1.6 : s < S_OUT ? .95 : s < S_ROAD ? 2.7 : 7;
    let stop = 1e9;
    // the one in front; the gate into the tunnel
    let ahead = null; for (const o of cars) if (o !== c && !o.gone && o.s > s && (!ahead || o.s < ahead.s)) ahead = o;
    if (ahead) stop = ahead.s - ahead.hz - c.hz - 1.15;
    if (s <= S_Q + .05 && ahead && ahead.s < S_Q + 10.8) stop = Math.min(stop, S_Q);
    if (stop < 1e8) want = Math.min(want, Math.max(0, (stop - s) * 1.1));
    // him, people, the city's own traffic
    let hit = false;
    const test = (px, pz, rad) => { for (let d = 0; d <= 1.3 + c.v * 1.1; d += .6) { at(s + c.hz + d - .2, A); if (Math.hypot(A.x - px, A.z - pz) < c.hx + rad) return true; }
      const ex = px - c.x, ez = pz - c.z, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), f = ex * sn + ez * cs, side = ex * cs - ez * sn; return Math.abs(f) < c.hz + rad * .6 && Math.abs(side) < c.hx + rad * .6; };
    if (hero.y < 2.5 && Math.abs(hero.x - c.x) < 12 && Math.abs(hero.z - c.z) < 12 && test(hero.x, hero.z, hero.riding ? .85 : .42)) { want = 0; hit = true; }
    if (!hit && people && c.waited < 12) for (const p of people) if (p.vis !== false && Math.abs(p.x - c.x) < 9 && Math.abs(p.z - c.z) < 9 && test(p.x, p.z, .3)) { want = 0; hit = true; c.waited += dt; break; }   // somebody who never moves off is crept past
    if (c.v > 1) c.waited = 0;
    c.ghost = Math.max(0, (c.ghost || 0) - dt); c.full = (c.full || 0) - dt; let held = false;
    if (!hit && !c.ghost && traffic && c.x < 331) {
      // the city's cars: keep behind whatever is on the way ahead, and wait for a gap before crossing or joining the other lane
      const reach = 5 + c.v * c.v / 5 + c.v * .8;
      for (const o of traffic) { if (!o.h || o.wash || Math.abs(o.x - c.x) > 26 || Math.abs(o.z - c.z) > 26 || Math.abs(o.y || 0) > 2.5) continue;
        const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw);
        for (let d = -.4; d <= reach; d += .5) { at(s + c.hz + d, A); const ex = A.x - o.x, ez = A.z - o.z; if (Math.abs(ex * sn + ez * cs) < o.hz + c.hx * .95 && Math.abs(ex * cs - ez * sn) < o.hx + c.hx * .95) { const room = d - 1.3; if (room < .3) held = true; stop = Math.min(stop, s + Math.max(0, room)); want = Math.min(want, Math.max(0, Math.sqrt(Math.max(0, room) * 5) * .8)); break; } } }
      // never set off across unless there is room to get the whole car clear of the lane on the far side
      for (const g of GAPS) if (s <= g.s + .05 && s > g.s - 14 && ahead && ahead.s - ahead.hz - c.hz - 1.15 < g.sx + c.hz + 1.5) { c.claim = null; c.full = .3; if (g.s - s < .3) held = false; stop = Math.min(stop, g.s); want = Math.min(want, Math.max(0, (g.s - s) * 1.1)); }
      // the gap in the far lane. Whoever has stood at the line for 10 s claims it: the oncoming cars are then stopped short of the crossing (below), as soon as none is too near to brake
      for (const g of GAPS) if (s <= g.s + .05 && s > g.s - 14) { const far = o => o.h && !o.wash && Math.abs(o.x - 321.9) < 1.6 && Math.abs(o.y || 0) < 2.5, at0 = g.s - s < .3;
        if (rest > 0) c.claim = null; const shut = rest > 0 ? true : c.claim === g ? traffic.some(o => far(o) && o.z > g.z0 - 6 && (o.z < g.zc + 5.5 || o.z < g.zc + 16 && o.vz < -.6)) : traffic.some(o => far(o) && o.z > g.z0 && o.z < g.z1 && (o.vz < -.6 || o.z < Math.max(g.zs, g.zc + 11)));
        c.lineT = shut && at0 && c.v < .3 && !(stop < g.s - .3) ? (c.lineT || 0) + dt : shut ? c.lineT || 0 : 0;
        if (c.lineT > 10 && !(rest > 0) && !(c.full > 0) && c.claim !== g && !traffic.some(o => far(o) && o.vz < -.6 && o.z > HOLD - 5 && o.z < HOLD + 14)) c.claim = g;
        if (shut) { if (at0) held = false; stop = Math.min(stop, g.s); want = Math.min(want, Math.max(0, (g.s - s) * 1.1)); } }
    }
    c.jam = held && c.v < .05 ? (c.jam || 0) + dt : 0;
    if (c.jam > 8) { c.jam = 0; if (!seen(c.x, c.z)) { c.gone = true; c.gear.group.visible = false; return; } c.ghost = 5; }
    const slow = want < c.v - .15;
    c.v += clamp(want - c.v, -(hit ? 9 : 4.5) * dt, 1.5 * dt); if (c.v < 0) c.v = 0;
    let go = c.v * dt; if (s + go > stop) go = Math.max(0, stop - s);
    c.s += go; c.roll += go / c.wr; c.brake = damp(c.brake, slow || (c.v < .05 && !(s > S_Q && s < S_OUT)) ? 1 : 0, 10, dt);
    pose(c); c.steer = damp(c.steer, c.steerT, 5, dt);
    if (c.s >= LEN - .5 || c.s > S_ROAD + 30 && !seen(c.x, c.z)) { c.gone = true; c.gear.group.visible = false; }
  }

  function update(dt, H, people, traffic) {
    dt = clamp(dt || 0, 0, .1); time += dt; U.uTime.value = time;
    const hx = H?.x ?? 1e9, hz = H?.z ?? 0, d = Math.hypot(Math.max(X0 - hx, 0, hx - X1), Math.max(Z0 - hz, 0, hz - Z1));
    hero.x = hx; hero.z = hz; hero.y = (H?.y ?? Y) - Y; hero.riding = !!H?.riding;
    const list = people?.people || (Array.isArray(people) ? people : null);
    const seen = (x, z) => { const e = Math.hypot(x - hx, z - hz); if (!camera) return e < 60; if (e > 130) return false; frustum.setFromProjectionMatrix(PM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); ball.center.set(x, 1, z); ball.radius = 3.5; return frustum.intersectsSphere(ball); };
    for (const c of cars) drive(c, dt, seen, traffic, list);
    cars.forEach((c, i) => { const on = !c.gone; blobs.setMatrixAt(i, bm.compose(bp.set(c.x, c.y + .012, c.z), bq.setFromEuler(be.set(c.pitch, c.yaw, 0, 'YXZ')), bs.set(on ? c.hx * 1.12 : 0, 1, on ? c.hz * 1.08 : 0))); }); blobs.count = cars.length; blobs.instanceMatrix.needsUpdate = true;
    if (api.obstacles) { let n = 0; for (const c of cars) if (!c.gone && !c.ghost && c.x < 326.5) for (const k of [-1, 0, 1]) { const p = points[n] ||= { x: 0, z: 0, y: 0, r: 1, vx: 0, vz: 0 }, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), l = k * (c.hz - .95); p.x = c.x + sn * l; p.z = c.z + cs * l; p.y = c.y; p.vx = sn * c.v; p.vz = cs * c.v; p.r = c.hx; if (!p.in) { p.in = true; api.obstacles.push(p); } n++; }
      // oncoming traffic stops short of the whole crossing, not at wherever the car's nose happens to be
      rest = Math.max(0, rest - dt); let holding = false;
      for (const g of GAPS) if (cars.some(c => { if (c.claim === g && (c.gone || c.s > g.sx + 1.5)) c.claim = null; return !c.gone && !c.ghost && (c.claim === g || c.s > g.s + .05) && c.s < g.sx + 1.5; })) { const p = points[n] ||= { x: 0, z: 0, y: 0, r: 1, vx: 0, vz: 0 }; holding = true; p.x = 321.9; p.z = HOLD; p.y = Y; p.vx = p.vz = 0; p.r = 1.6; if (!p.in) { p.in = true; api.obstacles.push(p); } n++; }
      holdT = holding ? holdT + dt : Math.max(0, holdT - dt * 2); if (holdT > 12) { holdT = 0; rest = 10; }
      for (; n < points.length; n++) { points[n].x = points[n].z = 1e5; } }
    near.visible = d < 110; fine.visible = d < 28;
    wide = d > (wide ? 30 : 33); for (const m of nearOnly) m.visible = !wide; farMesh.visible = wide && d < 110;
    // ---- which cars stand in the tunnel
    tunnelCars.length = 0;
    for (const c of cars) if (!c.gone && Math.abs(c.z - MID) < .6 && c.x + c.hz > X0 - 1 && c.x - c.hz < X1 + 1) tunnelCars.push(c);
    tunnelCars.sort((a, b) => b.x - a.x);
    for (let i = 0; i < 2; i++) { const c = tunnelCars[i]; if (c) U.uCars.value[i].set(c.x, c.hz, c.i, 1); else U.uCars.value[i].w = 0; }
    // ---- him
    hero.inside = hx > X0 - .2 && hx < X1 + .2 && hz > Z0 && hz < Z1 && hero.y < 2.5;
    const heroAt = x => hero.inside && Math.abs(hx - x) < 1.3;
    // ---- arches, brushes, dryer
    const arches = [[ARCH[0]], [ARCH[1]], [BRUSH_A, TOP_X, BRUSH_B], [ARCH[2]], [ARCH[3]], [DRY_X]];
    arches.forEach((xs, i) => { const act = xs.some(x => heroAt(x) || tunnelCars.some(c => carHere(c, x, .55))); on[i] = damp(on[i], act ? 1 : 0, act ? 7 : 2.6, dt); });
    waterPoints.forEach((w, k) => w.on = on[[0, 1, 3, 4, 2, 5][k]]);
    let wetting = 0; [ARCH[0], ARCH[1], ARCH[2], ARCH[3], BRUSH_A, TOP_X, BRUSH_B].forEach((x, k) => { if (hero.inside && Math.abs(hx - x) < 1) wetting = 1; });
    hero.wet = wetting ? Math.min(1, hero.wet + dt * 1.6) : Math.max(0, hero.wet - dt / 22);
    const bones = soak(Math.min(1, hero.wet * 1.7), hero.riding);
    U.uHero.value.set(hx, hz, hero.riding ? 2.55 : 1.82, hero.inside ? 1 : 0);
    const hw = spray.uniforms.uHeroWet.value; hw.set(0, 0, bones && d < 30 ? Math.min(1, hero.wet * 1.4) : 0, bones && wetting ? 1 : 0);
    { const e = U.uEye.value; e.set(hx, (H?.y ?? Y) + (hero.riding ? 1.6 : 1.2), hz, hx > X0 - 3.5 && hx < X1 + 3.5 && Math.abs(hz - MID) < 4.5 ? (hero.riding ? 1.8 : 1) : 0); }
    api.heroWet = hero.wet;
    BRUSHES.forEach((b, k) => {
      const q = brush[k]; let c = null; for (const o of tunnelCars) if (carHere(o, b.x, 1.1)) { c = o; break; }
      const active = c || heroAt(b.x);
      if (b.top) {
        let y = Y + 3.0;
        if (c) { let top = 0; for (let dx = -.25; dx <= .65; dx += .15) top = Math.max(top, sample(c, b.x + dx)?.top || 0); y = top ? clamp(top + .4, Y + 1.0, Y + 3.0) : Y + 1.35; }
        q.y = damp(q.y, y, 3.5, dt); q.z = MID;
      } else {
        let off = 1.5;
        if (c) { let w = 0; for (let dx = -.2; dx <= .6; dx += .2) w = Math.max(w, sample(c, b.x + dx)?.hw || 0); off = w ? clamp(w + .36, .7, 1.45) : c.x + c.hz < b.x ? .62 : 1.1; }
        q.z = damp(q.z, MID + b.side * off, 3, dt);
      }
      q.w = damp(q.w, active ? 1 : 0, active ? 2.5 : .9, dt); q.spin = (q.spin + dt * q.w * 8.5 * (b.top ? -1 : b.side)) % (Math.PI * 200); q.spread = damp(q.spread, active ? 1 : .1, active ? 3 : 1.2, dt);
      brushes.base.setXYZW(k, b.x, q.y, q.z, b.top); brushes.st.setXYZW(k, q.spin, q.spread, b.side, (b.top ? -1 : b.side) > 0 ? 0 : -1);
      spray.uniforms.uBrush.value[k].set(b.x, q.y, q.z, (b.top ? -1 : 1) * Math.max(1e-3, c ? q.w : q.w * .35));
    });
    brushes.base.needsUpdate = brushes.st.needsUpdate = true;
    { let top = 0; for (const c of tunnelCars) for (let dx = -.45; dx <= .45; dx += .15) top = Math.max(top, sample(c, DRY_X + dx)?.top || 0); dryY = damp(dryY, top ? top + .2 : Y + 2.35, 3, dt); dryBar.position.y = dryY; }
    // ---- the lit sign and the lamps at the way in: 0 drive in, 1 stop, 2 let it roll
    const entering = tunnelCars.some(c => c.x > X0 - 2.6 && c.x < X0 + 4), waiting = cars.some(c => !c.gone && c.s < S_Q + .1 && c.s > S_Q - 1.2);
    light = entering ? 2 : waiting || tunnelCars.some(c => c.x < X0 + 10) ? 1 : 0; solid.userData.U.uState.value = light; api.signal = light;
    // ---- the cars' look, tracks and drips
    let drips = 0;
    cars.forEach((c, i) => {
      const box = washCars[i]; if (c.gone) { box.h = 0; box.x = box.z = 1e5; return; }
      const e = Math.hypot(c.x - hx, c.z - hz), g = c.gear.group;
      g.visible = e < 110; g.position.set(c.x, c.y, c.z); g.rotation.set(c.pitch, c.yaw, 0, 'YXZ'); c.near = e < (c.near ? 24 : 21) || (Math.abs(c.z - MID) < .6 && c.x > X0 - 4 && c.x < X1 + 4 && e < 30); c.gear.lod(c.near);
      g.children[0].castShadow = e < 40 && !(Math.abs(c.z - MID) < .5 && c.x > X0 + .5 && c.x < X1 - .5);
      if (Math.abs(c.z - MID) < .6 && c.x > X0 - 4 && c.s < S_OUT + 1) c.reached = c.x; else if (c.s >= S_OUT + 1) c.reached = 999;
      if (c.s > S_OUT) c.wet = Math.max(.12, c.wet - dt / 38);
      const washed = c.reached > X1 - 1;
      c.gear.U.uProg.value.set(c.reached > -500 ? c.reached : c.x - 100, c.wet, c.dirt, time);
      c.gear.U.uRoll.value.set(c.roll % (Math.PI * 2), c.steer, c.brake);
      box.x = c.x; box.y = c.y; box.z = c.z; box.vx = Math.sin(c.yaw) * c.v; box.vz = Math.cos(c.yaw) * c.v; box.yaw = c.yaw; box.hx = c.hx; box.hz = c.hz; box.h = c.h;
      if (c.s > S_OUT - 1.5 && washed && c.wet > .2 && c.s < S_ROAD + 25 && d < 110) {
        const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), bx = c.x - sn * c.wb / 2, bz = c.z - cs * c.wb / 2, t = c.hx - .14;
        apron.track('L' + i, bx + cs * t, bz - sn * t, time, c.s); apron.track('R' + i, bx - cs * t, bz + sn * t, time, c.s);
      }
      if (washed && c.wet > .3 && drips < 3) spray.uniforms.uDrip.value[drips++].set(c.x, c.z, c.yaw, (c.wet - .3) * 1.4);
    });
    for (; drips < 3; drips++) spray.uniforms.uDrip.value[drips].w = 0;
  }

  const tris = o => { let n = 0; o.traverse(m => { if (m.isMesh) { const g = m.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3 * (g.instanceCount > 0 && g.instanceCount < 1e8 ? g.instanceCount : 1); } }); return Math.round(n); };
  const api = { group, sQ: S_Q, colliders: eq.colliders.slice(), lights, lampPositions: eq.lamps, spots, cars, washCars, waterPoints, heroWet: 0, signal: 0, update,
    stats: { buildMs: Math.round(performance.now() - t0), equipment: tris(eqMesh), tunnelTris: tris(near), particles: spray.count, models: models.length } };
  // the brushes stand in the way: as before, the middle of the lane stays free
  for (const x of [BRUSH_A, BRUSH_B]) for (const s of [-1, 1]) api.colliders.push({ x0: x - .42, x1: x + .42, y0: 0, y1: Y + 2.4, z0: s < 0 ? Z0 + .25 : MID + 1.2, z1: s < 0 ? MID - 1.2 : Z1 - .25 });
  update(0, null);
  return api;
}
