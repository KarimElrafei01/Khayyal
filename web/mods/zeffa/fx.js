// Sparkler fountains, coloured smoke, small notes and flower petals thrown in the air. Fixed pools, drawn only while the wedding is on.
import * as THREE from 'three';
const { sin, cos, random, min, max, PI } = Math, TAU = PI * 2;
export function makeFx(S, kit) {
  const group = new THREE.Group(); group.name = 'zaffa-fx'; S.add(group); group.visible = false;
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 60; i++) { const a = random() * TAU, d = random() * 30, x = 64 + cos(a) * d, y = 64 + sin(a) * d, R = 14 + random() * 22, gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  // sparks: short bright streaks
  const NS = 900, sp = new Float32Array(NS * 6), sc = new Float32Array(NS * 6), S0 = Array.from({ length: NS }, () => ({ t: 0, life: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0 }));
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3).setUsage(THREE.DynamicDrawUsage));
  const sparks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); sparks.frustumCulled = false; group.add(sparks);
  const stands = kit.inst('fountain', 8, 0, false); stands.count = 0; group.add(stands);
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 1, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(255,214,140,.7)'); gr.addColorStop(.55, 'rgba(255,150,60,.16)'); gr.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const additive = { map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
  const glows = Array.from({ length: 8 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial(additive)); m.visible = false; group.add(m); return m; });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.6, 3.6).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ ...additive, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), 8); pools.count = 0; pools.frustumCulled = false; pools.renderOrder = 3; group.add(pools);
  // smoke puffs: one set of soft points
  const NP = 90, pp = new Float32Array(NP * 3), pc = new Float32Array(NP * 4), ps = new Float32Array(NP);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3).setUsage(THREE.DynamicDrawUsage)); pg.setAttribute('c', new THREE.BufferAttribute(pc, 4).setUsage(THREE.DynamicDrawUsage)); pg.setAttribute('s', new THREE.BufferAttribute(ps, 1).setUsage(THREE.DynamicDrawUsage));
  const smokeM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: soft }, h: { value: 700 } },
    vertexShader: 'attribute vec4 c; attribute float s; uniform float h; varying vec4 v; void main(){ v = c; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(512., s * h * projectionMatrix[1][1] * .5 / -mv.z); }',
    fragmentShader: 'uniform sampler2D t; varying vec4 v; void main(){ float a = texture2D(t, gl_PointCoord).a * v.a; if (a < .004) discard; gl_FragColor = vec4(v.rgb, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
  const smoke = new THREE.Points(pg, smokeM); smoke.frustumCulled = false; smoke.renderOrder = 5; smoke.onBeforeRender = r => smokeM.uniforms.h.value = r.domElement.height; group.add(smoke);
  const puffs = Array.from({ length: NP }, () => ({ t: 1, life: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, s: 1, col: new THREE.Color() }));
  // notes and petals: flat pieces that flutter down and lie on the ground
  const noteT = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#a9bd92'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#4c6a48'; g.lineWidth = 4; g.strokeRect(5, 5, 118, 54); g.lineWidth = 1; for (let x = 12; x < 120; x += 5) { g.beginPath(); g.moveTo(x, 10); g.quadraticCurveTo(x + 8, 32, x, 54); g.stroke(); } g.fillStyle = '#d7dfc2'; g.beginPath(); g.ellipse(64, 32, 20, 22, 0, 0, TAU); g.fill(); g.fillStyle = '#35523a'; g.font = 'bold 26px serif'; g.textAlign = 'center'; g.fillText('١', 64, 41); g.fillText('١', 24, 24); g.fillText('١', 104, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const flakes = (n, geo, mat) => { const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; im.count = n; group.add(im); return { im, k: 0, list: Array.from({ length: n }, () => ({ on: false, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, c: 0, w: 0, ground: 0 })) }; };
  const notes = flakes(90, new THREE.PlaneGeometry(.13, .066, 2, 1), new THREE.MeshStandardMaterial({ map: noteT, side: THREE.DoubleSide, roughness: .9 }));
  const petals = flakes(160, new THREE.CircleGeometry(.022, 7).scale(1, .7, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .8 }));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Vector3(0, 0, 0), C = new THREE.Color();
  for (const f of [notes, petals]) for (let i = 0; i < f.list.length; i++) f.im.setMatrixAt(i, M.compose(V.set(0, -99, 0), Q, ZERO));
  for (let i = 0; i < petals.list.length; i++) petals.im.setColorAt(i, C.set([0xc8102e, 0xf2a0b4, 0xfff2ea, 0xd42a4c][i % 4]));
  const toss = (f, x, y, z, vx, vy, vz, ground) => { const p = f.list[f.k++ % f.list.length]; Object.assign(p, { on: true, x, y, z, vx, vy, vz, a: random() * TAU, b: random() * TAU, c: random() * TAU, w: 3 + random() * 6, ground }); };
  function note(x, y, z, yaw) { toss(notes, x, y, z, sin(yaw) * (.5 + random()) + random() - .5, 1.6 + random() * 1.3, cos(yaw) * (.5 + random()) + random() - .5, 0); }
  function petal(x, y, z, vx = 0, vy = 1, vz = 0) { toss(petals, x, y, z, vx + random() - .5, vy + random() * .6, vz + random() - .5, 0); }
  function puff(x, y, z, color) { const p = puffs.find(q => q.t >= q.life); if (!p) return; Object.assign(p, { t: 0, life: 3.2 + random() * 1.8, x, y, z, vx: (random() - .5) * .3, vy: .55 + random() * .35, vz: (random() - .5) * .3, s: .35 + random() * .2 }); p.col.set(color); }
  let fountains = [], smokes = [], acc = 0, sacc = 0, k = 0;
  function set(f, s) { fountains = f; smokes = s; const n = min(8, f.length); stands.count = pools.count = n; for (let i = 0; i < n; i++) { const p = f[i]; stands.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z)); pools.setMatrixAt(i, M.makeTranslation(p.x, p.y + .03, p.z)); glows[i].position.set(p.x, p.y + .78, p.z); } stands.instanceMatrix.needsUpdate = pools.instanceMatrix.needsUpdate = true; glows.forEach((g, i) => g.visible = i < n); }
  function update(dt, night) {
    group.visible = true;
    acc += dt * 380;
    const flick = .85 + .3 * random(); pools.material.opacity = (.1 + .5 * night) * flick; glows.forEach(g => { if (g.visible) { g.scale.setScalar((.55 + .5 * night) * (.85 + .3 * random())); g.material.opacity = .75; } });
    while (acc >= 1) { acc--; if (!fountains.length) break; const f = fountains[k % fountains.length], p = S0[k++ % NS], a = random() * TAU, r = random() * .55; Object.assign(p, { t: 0, life: .35 + random() * .55, x: f.x, y: f.y + .62, z: f.z, vx: cos(a) * r, vy: 2.0 + random() * 2.2, vz: sin(a) * r }); }
    for (let i = 0; i < NS; i++) { const p = S0[i]; if (p.t >= p.life) { sp.fill(0, i * 6, i * 6 + 6); sp[i * 6 + 1] = sp[i * 6 + 4] = -99; continue; } p.t += dt; p.vy -= 5.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const q = max(0, 1 - p.t / p.life), h = .03;
      const o = i * 6; sp[o] = p.x; sp[o + 1] = p.y; sp[o + 2] = p.z; sp[o + 3] = p.x - p.vx * h; sp[o + 4] = p.y - p.vy * h; sp[o + 5] = p.z - p.vz * h; const b = q * (2.2 + night * 1.4); sc[o] = b * 2; sc[o + 1] = b * 1.45; sc[o + 2] = b * .7; sc[o + 3] = b * .8; sc[o + 4] = b * .32; sc[o + 5] = .05; }
    sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true;
    for (const f of fountains) if (random() < dt * 3) puff(f.x, f.y + 1.5, f.z, 0xd8d2c8);
    sacc += dt * 9; while (sacc >= 1) { sacc--; if (!smokes.length) break; const s = smokes[k++ % smokes.length]; puff(s.x, s.y, s.z, s.color); }
    puffs.forEach((p, i) => { if (p.t >= p.life) { ps[i] = 0; pc[i * 4 + 3] = 0; return; } p.t += dt; const q = p.t / p.life; p.x += p.vx * dt; p.y += p.vy * dt * (1 - q * .7); p.z += p.vz * dt; const lit = 1 - night * .45; pp.set([p.x, p.y, p.z], i * 3); pc.set([p.col.r * lit, p.col.g * lit, p.col.b * lit, .5 * min(1, q * 7) * max(0, 1 - q)], i * 4); ps[i] = (p.s + q * 1.6) * 1.2; });
    pg.attributes.position.needsUpdate = pg.attributes.c.needsUpdate = pg.attributes.s.needsUpdate = true;
    for (const f of [notes, petals]) { let any = false; f.list.forEach((p, i) => { if (!p.on) return; any = true;
        if (p.y > p.ground + .012) { p.vy = max(p.vy - 4 * dt, -.55 - .2 * sin(p.a)); p.vx *= 1 - 1.4 * dt; p.vz *= 1 - 1.4 * dt; p.a += p.w * dt; p.b += p.w * .7 * dt; p.x += (p.vx + .18 * sin(p.a)) * dt; p.y += p.vy * dt; p.z += (p.vz + .18 * cos(p.b)) * dt; E.set(sin(p.a) * 1.3, p.c, cos(p.b) * 1.3); }
        else { p.y = p.ground + .012; p.on = false; E.set(-PI / 2, 0, p.c); }
        f.im.setMatrixAt(i, M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(E), ONE)); }); if (any) f.im.instanceMatrix.needsUpdate = true; }
  }
  function reset() { group.visible = false; fountains = []; smokes = []; for (const p of S0) p.t = p.life = 0; for (const p of puffs) p.t = p.life = 1; ps.fill(0); pg.attributes.s.needsUpdate = true; for (const f of [notes, petals]) { f.list.forEach((p, i) => { p.on = false; f.im.setMatrixAt(i, M.compose(V.set(0, -99, 0), Q.identity(), ZERO)); }); f.im.instanceMatrix.needsUpdate = true; } }
  return { group, set, update, note, petal, reset };
}
