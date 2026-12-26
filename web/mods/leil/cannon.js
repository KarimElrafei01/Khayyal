// Madfaa al-iftar: Cairo's Ramadan cannon, on a stone pad on the Nile promenade, its barrel out over the river. A 19th-century
// Krupp field gun (hooped barrel, sliding-wedge breech, box trail, two iron-shod spoked wheels; after the Citadel's gun of 1871)
// with its two policemen in winter black. It fires at the sunset call, and when he stands on the glowing spot: flash, rolling
// smoke, recoil, dust blown off the paving, sparks, a light on everything near, and the camera shakes.
// make(ctx, clock) -> { set, step, draw, key, reset, places, solids, fire, sounds }
import * as THREE from 'three';
import { loadModel, canvasTex, seeded, warm } from '../../parts/ramadan/cannon-lib.js';
import { makeTroupe } from '../../parts/ramadan/mesaharaty-troupe.js';

const { sin, cos, PI, min, max, abs, hypot, floor, exp } = Math, TAU = PI * 2;
const sm = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const AT = { x: -143.3, z: -26.2 };                  // where the axle stands
const YAW = -PI / 2;                                // the muzzle points west, over the water
const ELEV = .12, WHEEL_R = .72, AXLE = .72, TRUN = { y: 1.10, z: -.02 };

export async function make(ctx, clock) {
  const { S, R, st, city, cam, THREE: _T } = ctx;
  const T = globalThis.KH_TOWN, { makeSpot } = await import('../quests/spot.js');
  const floorY = () => city.floor(AT.x + 1.5, AT.z, 1);
  const f = { x: sin(YAW), z: cos(YAW) };          // forward of the gun
  const world = (lx, ly, lz) => new THREE.Vector3(AT.x + lx * cos(YAW) + lz * sin(YAW), floorY() + ly, AT.z - lx * sin(YAW) + lz * cos(YAW));
  const SPOT = { x: -140, z: AT.z + 2.2 };
  const solids = { boxes: [], circles: [] };
  let on = false, built = null, building = null, shots = 0;

  // ---------- words on the screen
  let cap = null, capT = 0;
  if (!ctx.TEST) {
    cap = document.createElement('div'); cap.style.cssText = 'position:fixed;left:50%;bottom:168px;transform:translateX(-50%);z-index:1;pointer-events:none;background:#0c1e2ae8;border:1px solid #ffffff1c;border-radius:12px;padding:8px 18px;color:#fff;text-align:center;opacity:0;transition:opacity .3s;max-width:88vw';
    cap.innerHTML = '<b lang="ar" style="display:block;font-size:19px;direction:rtl"></b><span style="font-size:13px;color:#bfe9df"></span>'; document.body.append(cap);
  }
  const say = (ar, en, s = 4) => { if (!cap) return; cap.firstChild.textContent = ar; cap.lastChild.textContent = en; cap.style.opacity = 1; capT = s; };

  // ---------- what the flash and smoke are drawn with
  function effects(group) {
    const rnd = seeded(917);
    const puffs = canvasTex(1024, 1024, g => { for (let c = 0; c < 4; c++) { const ox = (c % 2) * 512 + 256, oy = floor(c / 2) * 512 + 256;
      for (let i = 0; i < 230; i++) { const a = rnd() * TAU, r = Math.pow(rnd(), .7) * 165, x = ox + cos(a) * r, y = oy + sin(a) * r, q = 22 + rnd() * 62 * (1 - r / 240), lit = sm(-1, 1, -(y - oy) / 170); const v = 120 + lit * 130 + rnd() * 25 | 0;
        const gr = g.createRadialGradient(x - q * .2, y - q * .25, 0, x, y, q); gr.addColorStop(0, `rgba(${v},${v},${v},.34)`); gr.addColorStop(.7, `rgba(${v * .8 | 0},${v * .8 | 0},${v * .82 | 0},.16)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); } } }, { repeat: false });
    // one instanced billboard for all smoke and dust
    const N = 260, geo = new THREE.InstancedBufferGeometry(); const quad = new THREE.PlaneGeometry(1, 1); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
    const aP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aC = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), aR = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
    for (const a of [aP, aC, aR]) a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aP', aP); geo.setAttribute('aC', aC); geo.setAttribute('aR', aR);
    const smokeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { map: { value: puffs } },
      vertexShader: 'attribute vec4 aP, aC; attribute vec2 aR; varying vec2 v; varying vec4 c; void main() { float s = sin(aR.x), k = cos(aR.x); vec4 mv = viewMatrix * vec4(aP.xyz, 1.); mv.xy += mat2(k, s, -s, k) * position.xy * aP.w; gl_Position = projectionMatrix * mv; v = uv * .5 + vec2(mod(aR.y, 2.), floor(aR.y / 2.)) * .5; c = aC; c.a *= smoothstep(.15, 1.6, -mv.z); }',
      fragmentShader: 'uniform sampler2D map; varying vec2 v; varying vec4 c; void main() { vec4 t = texture2D(map, v); if (t.a * c.a < .003) discard; gl_FragColor = vec4(c.rgb * max(.34, t.r * 1.6 - .04), t.a * c.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' });
    const smoke = new THREE.Mesh(geo, smokeMat); smoke.frustumCulled = false; smoke.renderOrder = 6; geo.instanceCount = 0; group.add(smoke);
    const parts = [];
    // fire: a tongue out of the muzzle, a ragged star, and a wide glow
    const flame = canvasTex(512, 256, (g, w, h) => { for (let i = 0; i < 70; i++) { const len = 90 + rnd() * 400, th = 6 + rnd() * 30 * (1 - len / 640), y = h / 2 + (rnd() - .5) * 90 * (len / 500); const gr = g.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, 'rgba(255,250,225,.55)'); gr.addColorStop(.35, 'rgba(255,190,80,.4)'); gr.addColorStop(1, 'rgba(200,60,10,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, h / 2 - th * .3); g.quadraticCurveTo(len * .45, y - th, len, y); g.quadraticCurveTo(len * .45, y + th, 0, h / 2 + th * .3); g.fill(); } }, { repeat: false });
    const star = canvasTex(256, 256, g => { g.translate(128, 128); for (let i = 0; i < 40; i++) { const a = rnd() * TAU, len = 30 + rnd() * rnd() * 95, th = 3 + rnd() * 10; const gr = g.createLinearGradient(0, 0, cos(a) * len, sin(a) * len); gr.addColorStop(0, 'rgba(255,245,210,.9)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(-sin(a) * th, cos(a) * th); g.lineTo(cos(a) * len, sin(a) * len); g.lineTo(sin(a) * th, -cos(a) * th); g.fill(); } const q = g.createRadialGradient(0, 0, 0, 0, 0, 60); q.addColorStop(0, 'rgba(255,255,240,1)'); q.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = q; g.fillRect(-60, -60, 120, 120); }, { repeat: false });
    const dot = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,230,180,1)'); q.addColorStop(.25, 'rgba(255,170,80,.5)'); q.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, { repeat: false });
    const add = map => ({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, side: THREE.DoubleSide });
    const fire = new THREE.Group(); group.add(fire); fire.visible = false;
    const tongueG = new THREE.PlaneGeometry(2.6, 1.1).translate(1.3, 0, 0).rotateY(-PI / 2), tongueM = new THREE.MeshBasicMaterial(add(flame));
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(tongueG, tongueM); m.rotation.z = i * PI / 3; fire.add(m); }   // (+z is out of the muzzle)
    fire.traverse(o => { o.renderOrder = 7; });   // (the flame burns through its own smoke)
    const starS = new THREE.Sprite(new THREE.SpriteMaterial(add(star))); starS.position.z = .15; fire.add(starS);
    const glowS = new THREE.Sprite(new THREE.SpriteMaterial(add(dot))); glowS.position.z = .4; fire.add(glowS); starS.renderOrder = glowS.renderOrder = 7;
    // light thrown on the paving, and the ring of blown dust
    const flat = (map, size, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ ...add(map), opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.position.y = y; m.visible = false; m.renderOrder = 5; group.add(m); return m; };
    const splash = flat(dot, 16, 0);
    const ringTex = canvasTex(256, 256, g => { for (let i = 0; i < 260; i++) { const a = rnd() * TAU, r = 96 + (rnd() - .5) * 30, x = 128 + cos(a) * r, y = 128 + sin(a) * r, q = 6 + rnd() * 18; const gr = g.createRadialGradient(x, y, 0, x, y, q); gr.addColorStop(0, 'rgba(255,240,215,.3)'); gr.addColorStop(1, 'rgba(255,240,215,0)'); g.fillStyle = gr; g.fillRect(x - q, y - q, q * 2, q * 2); } }, { repeat: false });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, color: 0x9a8870, transparent: true, depthWrite: false, opacity: 0 })); ring.visible = false; ring.renderOrder = 5; group.add(ring);
    // sparks and burning wadding
    const SN = 70, sp = new Float32Array(SN * 3), sv = Array.from({ length: SN }, () => new THREE.Vector3()), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ ...add(dot), color: 0xffb050, size: .09 })); sparks.visible = false; sparks.frustumCulled = false; group.add(sparks);
    return { N, geo, aP, aC, aR, parts, smoke, fire, starS, glowS, tongueM, splash, ring, sparks, sp, sv, sg, rnd };
  }

  async function build() {
    const url = n => `/web/parts/ramadan/cannon-${n}.glb`;
    const [barrel, carriage, wheel, props] = await Promise.all(['barrel', 'carriage', 'wheel', 'props'].map(n => loadModel(url(n))));
    const group = new THREE.Group(); group.name = 'iftar-cannon'; group.visible = false; S.add(group);
    const y0 = floorY(), rnd = seeded(23);
    // ---- the stone pad: cut flags laid in courses, a raised kerb on the river side
    const stone = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#cbb89a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '80,60,40' : '255,245,220'},${rnd() * .25})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1 + rnd() * 3); }
      for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 40; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(90,66,44,${.1 + rnd() * .2})`); q.addColorStop(1, 'rgba(90,66,44,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } });
    const flag = new THREE.MeshStandardMaterial({ map: stone, bumpMap: stone, bumpScale: 2, roughness: .9 });
    const block = (w, h, d, r = .012) => { const sh = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r; sh.moveTo(-a, -b); sh.lineTo(a, -b); sh.lineTo(a, b); sh.lineTo(-a, b); const geo = new THREE.ExtrudeGeometry(sh, { depth: max(.001, h - r * 2), bevelThickness: r, bevelSize: r, bevelSegments: 2 }); geo.rotateX(-PI / 2).translate(0, r, 0); return geo; };
    const PAD = { x0: -145.8, x1: -141.0, z0: AT.z - 2.3, z1: AT.z + 2.3 };
    const slabs = []; for (let x = PAD.x0, i = 0; x < PAD.x1 - .05; i++) { const w = min(PAD.x1 - x, .62 + rnd() * .3); for (let z = PAD.z0 - (i % 2) * .4; z < PAD.z1 - .05;) { const d = .7 + rnd() * .55, a = max(PAD.z0, z), b = min(PAD.z1, z + d); if (b - a > .15) slabs.push([x + w / 2, (a + b) / 2, w - .018, b - a - .018]); z += d; } x += w; }
    const unit = block(1, .05, 1, .008), inst = new THREE.InstancedMesh(unit, flag, slabs.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), col = new THREE.Color();
    slabs.forEach(([x, z, w, d], i) => { inst.setMatrixAt(i, M.compose(V.set(x, y0 - .032 + rnd() * .006, z), Q.identity(), Sc.set(w, 1, d))); inst.setColorAt(i, col.setHSL(.09, .18 + rnd() * .14, .5 + rnd() * .2)); }); inst.receiveShadow = true; group.add(inst);
    // corner bollards of turned stone, iron chain between them on the two sides, open towards the walk
    const prof = [[0, 0], [.17, 0], [.17, .09], [.13, .12], [.115, .16], [.10, .56], [.13, .60], [.13, .64], [.085, .66], [.11, .72], [.10, .80], [.05, .85], [0, .86]].map(([r, y]) => new THREE.Vector2(r, y));
    const posts = [[PAD.x0 + .25, PAD.z0], [PAD.x1, PAD.z0], [PAD.x0 + .25, PAD.z1], [PAD.x1, PAD.z1]], lathe = new THREE.LatheGeometry(prof, 24), postMat = new THREE.MeshStandardMaterial({ map: stone, color: 0xd8c8ac, roughness: .82 });
    for (const [x, z] of posts) { const m = new THREE.Mesh(lathe, postMat); m.position.set(x, y0, z); m.castShadow = m.receiveShadow = true; group.add(m); solids.circles.push({ x, z, r: .19, y0, y1: y0 + .86 }); }
    const link = new THREE.TorusGeometry(.038, .009, 8, 16).scale(1.45, 1, 1), iron = new THREE.MeshStandardMaterial({ color: 0x24201c, metalness: .75, roughness: .55 }), links = [];
    for (const z of [PAD.z0, PAD.z1]) { const n = 44; for (let i = 0; i <= n; i++) { const t = i / n, x = PAD.x0 + .25 + (PAD.x1 - PAD.x0 - .25) * t; links.push([x, y0 + .6 - .17 * 4 * t * (1 - t), z, i % 2, -.68 * (1 - 2 * t) / (PAD.x1 - PAD.x0 - .25)]); } solids.boxes.push({ x0: PAD.x0 + .25, x1: PAD.x1, y0, y1: y0 + .62, z0: z - .05, z1: z + .05 }); }
    const chain = new THREE.InstancedMesh(link, iron, links.length); links.forEach(([x, y, z, flip, slope], i) => chain.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(new THREE.Euler(flip ? PI / 2 : 0, 0, slope, 'ZXY')), Sc.set(1, 1, 1)))); chain.castShadow = true; group.add(chain);
    // the board: what it is, in both languages
    const boardTex = canvasTex(512, 320, (g, w, h) => { g.fillStyle = '#14402f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8b45a'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24); g.lineWidth = 3; g.strokeRect(28, 28, w - 56, h - 56); g.fillStyle = '#f3e7c4'; g.textAlign = 'center'; g.direction = 'rtl'; g.font = '700 76px "Segoe UI", sans-serif'; g.fillText('مدفع الإفطار', w / 2, 122); g.font = '400 34px "Segoe UI", sans-serif'; g.fillText('يضرب مع أذان المغرب', w / 2, 184); g.direction = 'ltr'; g.font = '600 32px Georgia, serif'; g.fillStyle = '#d8b45a'; g.fillText('THE IFTAR CANNON', w / 2, 250); }, { repeat: false });
    const board = new THREE.Group(); const plate = new THREE.Mesh(new THREE.BoxGeometry(.035, .56, .9), [new THREE.MeshStandardMaterial({ map: boardTex, roughness: .5 }), new THREE.MeshStandardMaterial({ map: boardTex, roughness: .5 }), iron, iron, iron, iron]); plate.position.y = 1.18; board.add(plate);
    for (const z of [-.36, .36]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.024, .03, 1.46, 12), iron); p.position.set(0, .73, z); const knob = new THREE.Mesh(new THREE.SphereGeometry(.042, 12, 8), iron); knob.position.set(0, 1.49, z); board.add(p, knob); }
    board.position.set(PAD.x1 - .1, y0, AT.z - 1.55); board.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); group.add(board);
    solids.boxes.push({ x0: board.position.x - .05, x1: board.position.x + .05, y0, y1: y0 + 1.5, z0: board.position.z - .46, z1: board.position.z + .46 });

    // ---- the gun. rig: rolls back and forth; tube: tips about its trunnions
    const gun = new THREE.Group(); gun.position.set(AT.x, y0, AT.z); gun.rotation.y = YAW; group.add(gun);
    const rig = new THREE.Group(); gun.add(rig); rig.add(carriage);
    const tube = new THREE.Group(); tube.position.set(0, TRUN.y, TRUN.z); tube.rotation.x = -ELEV; tube.add(barrel); rig.add(tube);
    const wheels = [-1, 1].map(s => { const w = new THREE.Group(), m = s < 0 ? wheel.clone() : wheel; m.rotation.y = s < 0 ? PI : 0; w.add(m); w.position.set(s * .70, AXLE, 0); rig.add(w); return w; });
    props.position.copy(world(-1.45, 0, -.45)); props.rotation.y = YAW + PI / 2 + .25; group.add(props);
    // soft contact shade where iron and wood meet the stone, so the gun sits on the pad at any hour
    const soft = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 63); q.addColorStop(0, 'rgba(0,0,0,.82)'); q.addColorStop(.55, 'rgba(0,0,0,.38)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, { repeat: false });
    const shade = new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    for (const [x, z, w, d] of [[0, -.7, .46, .95], [0, .7, .46, .95], [1.05, 0, 2.3, .8], [-.05, 0, 1.9, 1.7]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), shade); m.position.set(AT.x + x, y0 + .006, AT.z + z); m.renderOrder = 3; group.add(m); }
    solids.boxes.push({ x0: AT.x - 1.3, x1: AT.x + 1.55, y0, y1: y0 + 1.3, z0: AT.z - .82, z1: AT.z + .82 }, { x0: AT.x + 1.55, x1: AT.x + 2.1, y0, y1: y0 + .35, z0: AT.z - .3, z1: AT.z + .3 });
    solids.circles.push({ x: props.position.x, z: props.position.z, r: .45, y0, y1: y0 + .7 });
    // the firing lanyard, from the vent to the gunner's hand
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, 1, 6).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0x8a7452, roughness: .95 })); group.add(cord);

    // ---- the crew: two policemen, winter black, black berets
    const P = city.parts.people, { CLIPS } = await import('../../parts/ramadan/cannon-crew.js');
    const police = o => ({ arch: 'man_shirt', clips: CLIPS, top: 0x17181f, bot: 0x121318, shoe: 0x0c0c0d, ...o });
    const troupe = await makeTroupe(group, P.assets, [police({ skin: .9, sh: 1.02 }), police({ skin: .78, sh: .98, sw: 1.04 })]);
    const felt = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: .92 }), brass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: .85, roughness: .35 }), leather = new THREE.MeshStandardMaterial({ color: 0x0a0808, roughness: .45 }), white = new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: .7 });
    const kit = troupe.list.map(() => {
      const beret = new THREE.Group(), crown = new THREE.Mesh(new THREE.SphereGeometry(.112, 24, 12, 0, TAU, 0, PI / 2).scale(1.05, .55, 1.1), felt); crown.rotation.z = -.16; const band = new THREE.Mesh(new THREE.TorusGeometry(.104, .013, 10, 32).rotateX(PI / 2).scale(1.02, 1, 1.08), leather);
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .008, 12).rotateX(PI / 2), brass); badge.position.set(.035, .025, .112); beret.add(crown, band, badge);
      const belt = new THREE.Group(), strap = new THREE.Mesh(new THREE.CylinderGeometry(.158, .158, .05, 28, 1, true).scale(1, 1, .78), white); const buckle = new THREE.Mesh(new THREE.BoxGeometry(.055, .042, .012), brass); buckle.position.z = .127; belt.add(strap, buckle);
      for (const g of [beret, belt]) { g.traverse(o => { if (o.isMesh) o.castShadow = true; }); group.add(g); }
      return { beret, belt };
    });
    troupe.list.forEach(p => { p.y = y0; });
    const fx = effects(group);
    fx.splash.position.set(AT.x + f.x * 1.2, y0 + .03, AT.z); fx.ring.position.set(AT.x + f.x * 1.3, y0 + .045, AT.z);
    const spot = makeSpot(S, { x: SPOT.x, y: city.floor(SPOT.x, SPOT.z, 1), z: SPOT.z, r: .6, color: 0xffb648 }); spot.mesh.visible = false;
    await warm(ctx, group);
    const mine = new Set(); for (const g of [rig, props]) g.traverse(o => { if (o.material) mine.add(o.material); });
    return { group, gun, rig, tube, wheels, cord, troupe, kit, fx, spot, y0, mine: [...mine, flag, postMat] };
  }

  // ---------- the light of the shot on the walls and the ground: a warm patch written into the night's lamp map for a moment
  let lamp = null, L = null;
  const lampFlash = k => {
    if (!L) return; const { MAP, lampData, lampMap } = L, rad = 17, cx = floor(AT.x - 1.5 - MAP.x0), cz = floor(AT.z - MAP.z0), x0 = max(0, cx - rad), x1 = min(MAP.w - 1, cx + rad), z0 = max(0, cz - rad), z1 = min(MAP.h - 1, cz + rad);
    if (!lamp) { if (!k) return; lamp = []; for (let z = z0; z <= z1; z++) lamp.push(lampData.slice((z * MAP.w + x0) * 4, (z * MAP.w + x1 + 1) * 4)); }
    for (let z = z0, j = 0; z <= z1; z++, j++) { const at = (z * MAP.w + x0) * 4; lampData.set(lamp[j], at); if (!k) continue; for (let x = x0, o = at; x <= x1; x++, o += 4) { const d = hypot(x - cx, z - cz) / rad; if (d >= 1) continue; const a = (1 - d * d) ** 2 * k; lampData[o] = min(255, lampData[o] + 255 * a); lampData[o + 1] = min(255, lampData[o + 1] + 150 * a); lampData[o + 2] = min(255, lampData[o + 2] + 60 * a); if (lampData[o + 3] === 0) lampData[o + 3] = 1; } }
    lampMap.needsUpdate = true; if (!k) lamp = null;
  };

  // ---------- the shot
  let t = -1, why = null, cool = 0, clockT = 0, glowing = 0;
  const api_sounds = { cannon: null };   // a sound file, once the owner has picked one; until then the game's own synth boom
  let sample = null;
  function bang(d) {
    if (api_sounds.cannon) { sample ||= new Audio(api_sounds.cannon); const a = sample.cloneNode(); a.volume = max(0, min(1, 1.2 - d / 200)); a.play().catch(() => {}); }
    else ctx.snd?.('boom', { x: AT.x, z: AT.z, wet: .5, g: 1.4 });
  }
  function fire(reason = 'player') {
    if (!on || !built || t >= 0) return false;
    why = reason; t = 0; return true;
  }
  const PULL = .9;   // from the order to the bang: hands to ears, the lanyard drawn
  function burst() {
    const B = built, fx = B.fx, r = fx.rnd; shots++;
    B.group.updateMatrixWorld(true);
    const muzzle = B.tube.localToWorld(new THREE.Vector3(0, 0, 1.34)), dir = B.tube.localToWorld(new THREE.Vector3(0, 0, 2.34)).sub(muzzle).normalize(), side = new THREE.Vector3(dir.z, 0, -dir.x).normalize(), up = new THREE.Vector3().crossVectors(dir, side).negate();
    fx.muzzle = muzzle; fx.fire.position.copy(muzzle); fx.fire.lookAt(muzzle.clone().add(dir));
    const p = fx.parts; p.length = 0;
    const put = (pos, vel, o) => { if (p.length < fx.N) p.push({ x: pos.x, y: pos.y, z: pos.z, vx: vel.x, vy: vel.y, vz: vel.z, a: -(o.delay || 0), s0: o.s0, s1: o.s1, life: o.life, rot: r() * TAU, spin: (r() - .5) * (o.spin ?? .7), tile: floor(r() * 4), tone: o.tone, op: o.op, drag: o.drag, lift: o.lift, hot: o.hot || 0 }); };
    const v = new THREE.Vector3(), at = new THREE.Vector3(), mix = (a, u, k) => v.copy(dir).multiplyScalar(a).addScaledVector(side, (r() - .5) * u).addScaledVector(up, (r() - .5) * k);
    for (let i = 0; i < 90; i++) { const q = i / 90; put(at.copy(muzzle).addScaledVector(dir, r() * .4), mix(2 + (1 - q) * 21 * r() + r() * 3, 1 + q * 3.2, 1 + q * 2.6), { delay: q * .16, s0: .25 + r() * .3, s1: 2.0 + r() * 3.2, life: 6 + r() * 8, tone: .42 + r() * .42, op: .55 + r() * .32, drag: 2.1, lift: .12 + r() * .34, hot: 1 - q * .6 }); }
    for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; v.copy(side).multiplyScalar(cos(a) * 3.4).addScaledVector(up, sin(a) * 3.4).addScaledVector(dir, 3.2); put(at.copy(muzzle).addScaledVector(dir, .25), v, { s0: .18, s1: 1.2, life: 2.6 + r(), tone: .75, op: .42, drag: 2.6, lift: .1, hot: .5 }); }   // the ring
    for (let i = 0; i < 12; i++) put(B.tube.localToWorld(at.set(0, .2, -.30)), v.set((r() - .5) * .5, .8 + r() * 1.3, (r() - .5) * .5), { delay: r() * .25, s0: .08, s1: .8, life: 2 + r() * 2, tone: .7, op: .45, drag: 1.5, lift: .25 });   // out of the vent
    for (let i = 0; i < 24; i++) put(at.copy(muzzle).addScaledVector(dir, -.2 + r() * .2), mix(.2 + r() * .5, .5, .4), { delay: .5 + r() * 2.6, s0: .1, s1: .9 + r(), life: 3 + r() * 3, tone: .6, op: .3, drag: 1, lift: .3 });   // it goes on smoking
    for (let i = 0; i < 64; i++) { const a = r() * TAU, sp = 2.2 + r() * 4.5, lead = max(0, cos(a - YAW + PI / 2)); put(at.set(AT.x + f.x * 1.2 + sin(a) * .5, B.y0 + .08, AT.z + cos(a) * .5), v.set(sin(a) * sp * (1 + lead * .2), .2 + r() * .6, cos(a) * sp), { s0: .2, s1: .9 + r() * 1.1, life: 1.6 + r() * 2.2, tone: -1, op: .34 + r() * .2, drag: 3, lift: .05, spin: 1.2 }); }   // dust off the paving
    for (let i = 0; i < fx.sv.length; i++) { fx.sp.set([muzzle.x, muzzle.y, muzzle.z], i * 3); fx.sv[i].copy(dir).multiplyScalar(5 + r() * 16).addScaledVector(side, (r() - .5) * 6).addScaledVector(up, (r() - .4) * 5); }
    const d = hypot(AT.x - st.x, AT.z - st.z);
    st.shake = max(st.shake, d < 6 ? 1.5 : max(0, 1.15 - d / 70));
    bang(d);
    if (why === 'iftar') say('مدفع الإفطار! اضرب', 'The iftar cannon. The sunset call: break your fast', 6); else say('المدفع ضرب!', 'The cannon has fired', 2.5);
  }

  function step(dt) {
    if (!on || !built) return; const B = built, h = clock.hour; clockT += dt; cool = max(0, cool - dt);
    if (capT > 0 && (capT -= dt) <= 0 && cap) cap.style.opacity = 0;
    const near = hypot(st.x - AT.x, st.z - AT.z);
    if (near < 3.6 && !B.told) { B.told = true; say('مدفع الإفطار: قف على الدايرة واضرب', 'The iftar cannon. Stand on the glowing spot to fire it', 4.5); } else if (near > 9) B.told = false;
    if (B.spot.step(dt, st, t < 0 && !cool && !st.riding, .7)) fire('player');
    if (t >= 0) { const was = t; t += dt; if (was < PULL && t >= PULL) burst(); if (t > PULL + 7.5) { t = -1; cool = 2; } }
    B.troupe.step(dt);
  }

  // where the two men stand and what they do, through one firing
  const POSTS = [{ idle: [-1.25, .75, YAW - .15], breech: [-.55, -1.05, YAW + .5] }, { idle: [1.2, -1.0, YAW + .25], breech: [.95, -.7, YAW - .6] }];
  function crew(dt, h) {
    const B = built, list = B.troupe.list, here = t >= 0 || (h > 16.6 && h < 19.6) || hypot(st.x - AT.x, st.z - AT.z) < 40, roll = B.rig.position.z;
    list.forEach((p, i) => {
      p.vis = here; if (!here) return;
      const P = POSTS[i]; let [lx, lz, yaw] = P.idle, clip = i ? 'attn' : 'lanyard_wait', k = 0;
      if (t >= 0) {
        const s = t - PULL;
        if (s < -.35) clip = i ? 'cover' : 'lanyard_wait';
        else if (s < .25) clip = i ? 'cover' : 'lanyard_pull';
        else if (s < 1.6) clip = i ? 'cover' : 'lanyard_wait';
        else if (s < 4.3) { k = sm(1.6, 2.2, s); [lx, lz, yaw] = [(i ? 1 : -1) * 1.02, -.15 + roll, YAW]; clip = 'push'; }
        else if (s < 6.6) { k = 1; [lx, lz, yaw] = P.breech; clip = 'load'; }
        else clip = i ? 'salute' : 'lanyard_wait';
        if (s >= 1.6 && s < 2.2) { const [ax, az] = P.idle; lx = ax + (lx - ax) * k; lz = az + (lz - az) * k; }
      }
      const w = world(lx, 0, lz), turn = ((yaw - p.yaw + PI) % TAU + TAU) % TAU - PI;
      if (!p.placed) { p.x = w.x; p.z = w.z; p.yaw = yaw; p.placed = true; }
      const dx = w.x - p.x, dz = w.z - p.z, d = hypot(dx, dz), m = min(d, 2.2 * dt);
      if (d > .02) { p.x += dx / d * m; p.z += dz / d * m; }
      p.yaw += turn * min(1, dt * 7); p.y = B.y0;
      B.troupe.play(i, d > .25 && clip !== 'push' ? 'walk' : clip, .2);
    });
    list.forEach((p, i) => { const { beret, belt } = B.kit[i]; beret.visible = belt.visible = p.vis && hypot(p.x - cam.position.x, p.z - cam.position.z) < 60; if (!beret.visible) return; B.troupe.wear(p, 'head', [0, 1.655, .028], beret); B.troupe.wear(p, 'spine04', [0, 1.0, -.005], belt); });
  }

  function draw(dt) {
    if (!on || !built) return; const B = built, fx = B.fx, h = clock.hour; B.group.visible = true; B.spot.draw(dt || 0, st, t < 0 && !cool, false);
    const s = t >= 0 ? t - PULL : -1;
    // recoil: the whole carriage leaps back on its wheels, rocks, and is run up again by hand
    let back = 0, hop = 0;
    if (s >= 0) { back = s < 1.7 ? .62 * (1 - exp(-s * 9)) : .62 * (1 - sm(2.2, 4.1, s)); hop = s < .5 ? sin(PI * s / .5) * .055 * (1 - s) : 0; }
    B.rig.position.set(0, hop * .35, -back); B.rig.rotation.x = -hop * .55; for (const w of B.wheels) w.rotation.x = -back / WHEEL_R;
    B.tube.rotation.x = -ELEV - (s >= 0 && s < .9 ? sin(PI * min(1, s / .9)) * .055 * (1 - s) : 0);
    crew(dt || 0, h);
    // lanyard
    const g = B.troupe.list[0], show = g.vis && (t < 0 || s < .3); B.cord.visible = show;
    if (show) { B.gun.updateMatrixWorld(true); const a = B.tube.localToWorld(new THREE.Vector3(0, .2, -.30)), b = B.troupe.joint(g, 'finger3-1.R'), d = b.clone().sub(a), l = d.length(); B.cord.visible = l < 3; B.cord.position.copy(a); B.cord.scale.set(1, l, 1); B.cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
    // fire
    fx.fire.visible = s >= 0 && s < .2;
    if (fx.fire.visible) { const k = s / .2; fx.tongueM.opacity = 1 - k * k; fx.fire.scale.setScalar(.65 + min(1, s * 16) * .55); fx.starS.scale.setScalar(1.6 + k * 1.6); fx.starS.material.opacity = 1 - k; fx.starS.material.rotation = s * 3; fx.glowS.scale.setScalar(7 + k * 3); fx.glowS.material.opacity = .85 * (1 - k); }
    // light
    const lit = s >= 0 && s < .5 ? (1 - s / .5) ** 2 : 0;
    fx.splash.visible = lit > 0; fx.splash.material.opacity = lit * (.25 + .12 * (clock.night || 0));
    const glow = lit > .55 ? 1 : lit > .2 ? .5 : lit > .03 ? .2 : 0;
    if (glow !== glowing) { glowing = glow; lampFlash(glow * (.35 + .12 * (clock.night || 0))); for (const m of B.mine) { if (m.name && /^glass/.test(m.name)) continue; m.emissive.setRGB(.16 * glow, .07 * glow, .02 * glow); } }
    // ring of dust on the ground
    fx.ring.visible = s >= 0 && s < 1.1; if (fx.ring.visible) { fx.ring.scale.setScalar(1.5 + 11 * (1 - exp(-s * 3.2))); fx.ring.material.opacity = .75 * (1 - s / 1.1) ** 1.5; }
    // sparks
    fx.sparks.visible = s >= 0 && s < 1.2;
    if (fx.sparks.visible) { for (let i = 0; i < fx.sv.length; i++) { const v = fx.sv[i]; v.multiplyScalar(exp(-dt * 2.2)); v.y -= 7 * dt; fx.sp[i * 3] += v.x * dt; fx.sp[i * 3 + 1] = max(B.y0 - 2.5, fx.sp[i * 3 + 1] + v.y * dt); fx.sp[i * 3 + 2] += v.z * dt; } fx.sg.attributes.position.needsUpdate = true; fx.sparks.material.opacity = 1 - s / 1.2; }
    // smoke
    let n = 0; const night = clock.night || 0, day = 1 - night * .78, A = fx.aP.array, C = fx.aC.array, Rr = fx.aR.array;
    if (fx.parts.length) {
      const list = fx.parts; let alive = 0;
      for (const q of list) { q.a += dt || 0; if (q.a < q.life) alive++; }
      if (!alive) list.length = 0;
      // far ones first, so that they blend the right way
      list.sort((a, b) => ((b.x - cam.position.x) ** 2 + (b.z - cam.position.z) ** 2) - ((a.x - cam.position.x) ** 2 + (a.z - cam.position.z) ** 2));
      for (const q of list) {
        if (q.a <= 0 || q.a >= q.life) continue; const k = exp(-(dt || 0) * q.drag); q.vx *= k; q.vz *= k; q.vy = q.vy * k + q.lift * (dt || 0);
        q.x += (q.vx - .22 * min(1, q.a * .4)) * (dt || 0); q.y += q.vy * (dt || 0); q.z += (q.vz + .1 * min(1, q.a * .4)) * (dt || 0); q.rot += q.spin * (dt || 0) / (1 + q.a);
        if (q.tone < 0) q.y = max(B.y0 + .08, q.y);
        const grow = 1 - exp(-q.a * 1.7), size = q.s0 + (q.s1 - q.s0) * grow + q.a * .09, flash = q.hot * exp(-q.a * 9), fire = lit * max(0, 1 - hypot(q.x - AT.x, q.z - AT.z) / 8);
        const dust = q.tone < 0, base = dust ? [.34, .27, .18] : [q.tone * .78, q.tone * .77, q.tone * .8];
        A.set([q.x, q.y, q.z, size], n * 4); Rr.set([q.rot, q.tile], n * 2);
        C.set([base[0] * day + flash * 3.2 + fire * .9, base[1] * day + flash * 1.5 + fire * .42, base[2] * day + flash * .45 + fire * .12, q.op * min(1, q.a * 14) * (1 - sm(q.life * .35, q.life, q.a))], n * 4); n++;
      }
    }
    fx.geo.instanceCount = n; if (n) fx.aP.needsUpdate = fx.aC.needsUpdate = fx.aR.needsUpdate = true;
  }

  clock.on('iftar', () => fire('iftar'));

  async function set(v) {
    on = !!v;
    if (on) {
      if (!built) { L ||= await import(`../../${T}/time.js`); building ||= build(); try { built = await building; } catch (e) { console.warn('cannon: could not build', e); on = false; building = null; return; } }
      if (!on) return; built.group.visible = true;
    } else {
      if (cap) cap.style.opacity = 0;
      if (built) { built.group.visible = false; built.spot.mesh.visible = false; if (glowing) { glowing = 0; lampFlash(0); } built.fx.parts.length = 0; built.fx.geo.instanceCount = 0; }
      t = -1;
    }
  }

  const places = [{ id: 'iftar-cannon', en: 'The iftar cannon', ar: 'مدفع الإفطار', x: SPOT.x, z: SPOT.z, note: 'Ramadan only. On the Nile promenade: it fires at the sunset call, and you can fire it from the glowing spot.' }];
  return {
    set, step, draw, places, solids, fire, sounds: api_sounds,
    key() { return false; },
    reset() { t = -1; cool = 0; if (built) { built.fx.parts.length = 0; built.spot.reset(); if (glowing) { glowing = 0; lampFlash(0); } } },
    ready: () => building || Promise.resolve(),
    get state() { return { on, built: !!built, t, shots, parts: built?.fx.parts.length || 0 }; },
  };
}
