// Egyptian ahwa shisha and its smoke.
// Parts: web/parts/ahwashisha/shisha-*.glb (modelled in Sculta, work/life/shisha/gen.py), shisha-geo.js, shisha-tex.js, shisha-smoke.js
//
// const S = await makeShisha({ light: LIGHT });  scene.add(S.group);
// const h = S.add({ x, y, z, yaw, variant: 0..3, hose: 'hung' | 'held' | 'table' });
//     x,y,z   = the floor point under the glass base (metres)
//     yaw     = the side the hose leaves to, towards the smoker: forward is (sin yaw, cos yaw), as for the hero
//     h.mouth = {x,y,z} of the tip of the mouthpiece in world space (updated by setHose)
//     h.setHose(pose, handPos)  'hung' (looped on the stem), 'held', 'table'
//             held : handPos = {x,y,z} of the fist around the wooden mouthpiece, optional {dx,dy,dz} = from the hand towards the lips (default: up and back to the shisha side)
//             table: handPos = {x,y,z} point on the table top where the mouthpiece lies (default 0.45 m ahead, y + 0.72)
//             cheap enough to call every frame while a hand moves
//     h.draw(k)                 k 0..1 while the smoker pulls: bubbles in the water, coals brighten. Call with 0 when he stops
//     h.exhale({x,y,z,dx,dy,dz}, amount)   mouth position and direction of the smoker; call once per breath out, amount 0..1
// h.setHose(pose, handPos, obstacles?)     obstacles = the same list as h.setObstacles
// h.setObstacles(list)      what this hose must lie over or pass beside (replaces the last list; cheap to call every frame)
// S.setObstacles(list)      the same, shared by all hoses (table tops, chair seats). World coordinates:
//       round top   { x, z, y, r, t }              y = height of the upper face, r = radius, t = thickness (default .04)
//       square top  { x, z, y, w, d, yaw, t }      also for a chair seat
//       rounded bar { a: {x,y,z}, b: {x,y,z}, r }  a thigh (hip to knee), an arm, a leg of something
//     The floor is always there. Without a list the hose behaves as before.
// S.addBrazier({x,y,z,yaw})     the charcoal boy's mangal with glowing coals and its tongs (floor point)
// S.addRack({x,y,z,yaw,n})      a low rack with n waiting shishas (floor point, default 4)
// S.makeTongs()                 an Object3D (masha) to hold in a hand; origin at the grip, jaws towards +z
// S.addHaze({x0,x1,z0,z1,y})    faint smoke layer over the tables (y = floor); optional
// S.update(dt, time, camera, hero)   every frame, after the camera has been placed
// S.stats = { tris, drawCalls, buildMs, puffs }
import * as THREE from 'three';
import { loadAll } from '../parts/ahwashisha/shisha-geo.js';
import { makeMaps, glassPaint, LAYER } from '../parts/ahwashisha/shisha-tex.js';
import { makeSmoke } from '../parts/ahwashisha/shisha-smoke.js';

const MAX = 48, LODS = ['near', 'mid', 'far'], RANGE = [2.8, 12, 90];
const HOSE = [{ seg: 80, side: 8 }, { seg: 36, side: 6 }, { seg: 16, side: 4 }];
const HOSE_COL = [0x1d7a50, 0x7c1c2b, 0x22468c, 0x2c6a35];
const GLASS = [0x2c9450, 0x2a4ed2, 0xc47812, 0xc42a28], SHAPE = [0, 1, 2, 1];   // what each lets through
const LIGHT0 = { sun: [.27, .33, .90], sunColor: 0xffb066, sunI: 5.2, hemiSky: 0x8fa3cc, hemiGround: 0x7a5a3e, hemiI: .75 };
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

function solidMaterial(maps, uni) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { shCol: { value: maps.col }, shNor: { value: maps.nor }, shOrm: { value: maps.orm }, shTime: uni.time, shNight: uni.night });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aM; varying vec4 vM; varying vec2 vTx; varying float vDraw, vUpN; varying vec3 vPh;
      #ifdef USE_INSTANCING
        attribute float aDraw; attribute vec4 aTint;
      #endif`).replace('#include <color_vertex>', `#include <color_vertex>
      vM = aM; vTx = uv; vDraw = 0.; vUpN = normal.y; vPh = position;
      #ifdef USE_INSTANCING
        vDraw = aDraw; vPh += instanceMatrix[3].xyz * 1.7;
        if (abs(aM.x - ${LAYER.metal}.) < .5 || abs(aM.x - ${LAYER.plate}.) < .5) vColor.rgb *= aTint.rgb;
      #endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        if (abs(aM.x - ${LAYER.foil}.) < .5 && aTint.w < .5) transformed = vec3(0.);   // no foil on this one
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray shCol, shNor, shOrm; uniform float shTime, shNight;
      varying vec4 vM; varying vec2 vTx; varying float vDraw, vUpN; varying vec3 vPh;`)
      .replace('#include <map_fragment>', `vec3 shUv = vec3(vTx, floor(vM.x + .5)); vec3 shA = texture(shCol, shUv).rgb; shA *= shA * 2.; vec3 shB = texture(shNor, shUv).xyz, shC = texture(shOrm, shUv).rgb;
      float coal = step(.5, vM.w), ash = 0.;
      if (coal > 0.) {   // powdery ash lies on top and on the edges
        ash = smoothstep(.50, 1.30, vUpN * .75 + shC.b * 1.15 - .28 + (shB.z - .9) * -.4);
        shA = mix(shA, vec3(.40, .385, .37) * (.8 + shC.b * .35), ash);
      }
      if (abs(vM.x - ${LAYER.plate}.) < .5) { ash = shC.b * .85; shA = mix(shA, vec3(.34, .32, .28) / max(vColor.rgb, vec3(.08)), ash); }
      diffuseColor.rgb *= shA;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vM.z * shC.r * 2., .05, 1.); roughnessFactor = mix(roughnessFactor, 1., ash);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.y * clamp(2.2 - shC.r * 2., 0., 1.) * (1. - ash);')
      .replace('#include <normal_fragment_maps>', `{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vTx), s1 = dFdy(vTx);
        vec3 p1 = cross(q1, normal), p0 = cross(normal, q0), T = p1 * s0.x + p0 * s1.x, B = p1 * s0.y + p0 * s1.y; float d = max(dot(T, T), dot(B, B));
        if (d > 0.) { vec3 n = shB * 2. - 1.; n.xy *= .8 + .9 * step(abs(vM.x - ${LAYER.foil}.), .5); normal = normalize(mat3(T * inversesqrt(d), B * inversesqrt(d), normal) * n); } }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float fl = .78 + .16 * sin(shTime * 2.1 + vPh.x * 310. + vPh.z * 170.) + .12 * sin(shTime * 5.3 + vPh.z * 420. - vPh.y * 230.);
        if (coal > 0.) {
          // deep orange red: in the cracks, underneath and where the pieces lie on each other
          float patchy = .5 + .5 * sin(vPh.x * 240. + 2. * sin(vPh.z * 190.)) * sin(vPh.z * 270. + vPh.y * 150.);
          float under = smoothstep(.25, -.75, vUpN) * (.3 + .7 * patchy);
          float hot = smoothstep(.28 - .12 * vDraw, .95, (shC.g * (.55 + .7 * patchy) + under) * (1. + vDraw * .8) + vDraw * .12 * patchy) * (1. - ash * .92);   // black charcoal between the cracks
          totalEmissiveRadiance += mix(vec3(.55, .03, 0.), vec3(1., .30, .02), hot * hot) * hot * fl * (2.2 + 3.8 * vDraw + 1.2 * shNight);
        } else if (vM.w > .002) totalEmissiveRadiance += (diffuseColor.rgb + .03) * vec3(1., .22, .02) * vM.w * vM.w * fl * (5. + 16. * vDraw + 4. * shNight);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(.20, .14, .085) * shNight;   // the strings of bulbs, as they light the furniture
      }`);
  };
  m.customProgramCacheKey = () => 'ahwa-shisha-solid';
  return m;
}

// three silhouettes from one bottle: bell, pear with a waist, cut glass (13 flat faces). The radius is scaled by height, water too.
const SHAPEFN = `float kShape(float y, float s) {
    float k = s < .5 ? 1. + .16 * exp(-pow((y - .026) / .030, 2.))
            : s < 1.5 ? 1. + .08 * exp(-pow((y - .062) / .045, 2.)) - .34 * exp(-pow((y - .150) / .022, 2.)) + .48 * exp(-pow((y - .192) / .020, 2.))
            : 1. - .12 * exp(-pow((y - .030) / .040, 2.)) + .30 * exp(-pow((y - .115) / .036, 2.));
    return mix(k, 1., smoothstep(.232, .255, y)); }
  void shapeGlass(float s, inout vec3 p, inout vec3 n) {
    float k = kShape(p.y, s), dk = (kShape(p.y + .002, s) - kShape(p.y - .002, s)) / .004, r = length(p.xz);
    if (r > 1e-5) n = normalize(vec3(n.x, k * n.y - dk * r * dot(n.xz, p.xz / r), n.z));
    if (s > 1.5 && p.y < .185) k *= .9709 / cos(mod(atan(p.x, p.z), .48332) - .24166);
    p.xz *= k; }
`;

// Glass is drawn twice: first it tints what is behind it (the longer the way through, the deeper), then its reflections are added.
const VERT = `attribute vec2 aPat; attribute float aDraw; uniform float shTime; varying vec3 vN, vV, vW, vCol, vO; varying vec2 vPat, vTx; varying float vH, vTop;
  ${SHAPEFN}
  void main(){
    vec3 p = position; vTop = step(.1, p.y);
    #ifdef WATER
      p.y += vTop * aDraw * (sin(p.x * 190. + shTime * 23.) + sin(p.z * 230. - shTime * 19.)) * .0022;
    #endif
    vec3 sn = normal; shapeGlass(aPat.y, p, sn); vO = p;
    vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * sn); vV = cameraPosition - w.xyz;
    vPat = aPat; vTx = uv; vH = position.y; vCol = instanceColor; gl_Position = projectionMatrix * viewMatrix * w; }`;
function tintMaterial(uni, paint, water) {
  return new THREE.ShaderMaterial({
    uniforms: { shTime: uni.time, shPaint: { value: paint } }, defines: water ? { WATER: 1 } : {},
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    vertexShader: VERT.replace('vCol = instanceColor;', water ? 'vCol = vec3(1.);' : 'vCol = instanceColor;'),
    fragmentShader: `uniform sampler2D shPaint; varying vec3 vN, vV, vW, vCol, vO; varying vec2 vPat, vTx; varying float vH, vTop;
      void main(){ float ndv = clamp(abs(dot(normalize(vN), normalize(vV))), 0., 1.), edge = 1. - ndv;
        #ifdef WATER
          // murky tobacco water: browner where one looks through more of it, and a dark line under the surface
          vec3 T = pow(vec3(.90, .80, .58), vec3(.55 + edge * 1.2));
          T *= 1. - .45 * smoothstep(.0035, .0, abs(vH - .1062));
        #else
          // dense where the glass is thick (foot, neck), lighter in the belly
          float dens = 1. + 1.15 * smoothstep(.050, .016, vH) + .75 * smoothstep(.140, .205, vH) - .22 * smoothstep(.04, .07, vH) * smoothstep(.13, .09, vH);
          vec3 T = pow(vCol, vec3(dens * min(1. / max(ndv, .45), 2.) * .92));
          T *= 1. - .55 * pow(edge, 3.);                                                  // the dark contour of blown glass
          if (vPat.y > 1.5 && vH < .185) { float f = fract(atan(vO.x, vO.z) / .48332) - .5; T *= (.88 + .3 * abs(f + .18)) * (1. - .3 * smoothstep(.41, .49, abs(f))); }
          if (vH > .030 && vH < .102) { float a = texture2D(shPaint, vec2(vTx.x, (vPat.x + (vH - .030) / .072) * .25)).a; T *= 1. - a * .94; }
          T *= 1. - .92 * (smoothstep(.0026, .0012, abs(vH - .156)) + smoothstep(.0020, .0008, abs(vH - .236)));
        #endif
        gl_FragColor = vec4(T, 1.); }`,
  });
}
function shineMaterial(uni, paint, water) {
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: .035, metalness: 0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  if (water) m.defines = { STANDARD: '', WATER: 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { shTime: uni.time, shNight: uni.night, shPaint: { value: paint } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 aPat; attribute float aDraw; uniform float shTime; varying vec2 vPat, vTx; varying float vH, vTop; varying vec3 vWn, vGl, vO;\n${SHAPEFN}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec3 shP = position; shapeGlass(aPat.y, shP, objectNormal);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed = shP; vO = shP; vPat = aPat; vTx = uv; vH = position.y; vTop = step(.1, position.y); vWn = normalize(mat3(instanceMatrix) * objectNormal);
        #ifdef USE_INSTANCING_COLOR
          vGl = instanceColor;
        #else
          vGl = vec3(0.);
        #endif
        #ifdef WATER
          transformed.y += vTop * aDraw * (sin(position.x * 190. + shTime * 23.) + sin(position.z * 230. - shTime * 19.)) * .0022;
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D shPaint; uniform float shNight; varying vec2 vPat, vTx; varying float vH, vTop; varying vec3 vWn, vGl, vO;')
      .replace('#include <opaque_fragment>', `{ vec3 nv = normalize(normal), V = normalize(vViewPosition); float ndv = clamp(abs(dot(nv, V)), 0., 1.), fr = pow(1. - ndv, 3.);
          vec3 R = inverseTransformDirection(reflect(-V, nv), viewMatrix); float az = atan(R.x, R.z), day = 1. - shNight * .7;
          // the open street and the lamps of the ahwa, mirrored as sharp upright windows
          float win = smoothstep(.20, .14, abs(az - .75)) * smoothstep(-.22, -.05, R.y) * smoothstep(.62, .42, R.y)
                    + .55 * smoothstep(.07, .04, abs(az + 1.9)) * smoothstep(-.3, -.1, R.y) * smoothstep(.7, .5, R.y) + .35 * smoothstep(.05, .02, abs(az - 1.45)) * smoothstep(-.1, .1, R.y) * smoothstep(.5, .3, R.y);
          // (flat faces seen from above are the floor of the bottle: they would mirror the whole sky)
          float side = 1. - .93 * smoothstep(.55, .9, abs(vWn.y));
          vec3 col = (min(totalSpecular, vec3(1.6)) * .8 + vec3(1., .86, .66) * win * day * (.13 + .5 * fr) + vec3(1., .82, .6) * fr * .07 * day) * side;
          // one hard, narrow window highlight
          col += vec3(1., .95, .86) * .85 * smoothstep(.055, .040, abs(az - .52)) * smoothstep(-.10, -.04, R.y) * smoothstep(.50, .44, R.y) * side * day;
          #ifdef WATER
            float line = smoothstep(.0016, .0002, abs(vH - .108));
            col = col * .15 + vec3(.62, .52, .32) * line * day * mix(.16, .02, smoothstep(.6, .9, abs(vWn.y)));
          #else
            float lamb = max(0., dot(vWn, vec3(.3, .4, .866)));
            // the body of the colour: light held inside the glass
            col += pow(vGl, vec3(2.2)) * (.10 + .20 * lamb) * day * smoothstep(.95, .6, abs(vWn.y));
            float n = sin(vTx.x * 251.) * sin(vTx.x * 83. + 2.), ring = smoothstep(.0028, 0., abs(vH - .1215 - n * .0012)) * .5;
            float lip = smoothstep(.0045, 0., abs(vH - .2805)) + smoothstep(.0025, 0., abs(vH - .020)) * .4;
            col += vec3(.62, .57, .45) * (ring * (.5 + .5 * n) * .10 + lip * .3) * day;
            if (vPat.y > 1.5 && vH < .185) { float f = fract(atan(vO.x, vO.z) / .48332) - .5; col += vec3(.9, .85, .7) * smoothstep(.42, .495, abs(f)) * (.10 + .22 * lamb) * day; }
            float sheen = pow(max(0., dot(R, vec3(.3, .4, .866))), 10.);
            // raised gold and white enamel: its upper edge catches the light
            if (vH > .030 && vH < .102) { vec2 q = vec2(vTx.x, (vPat.x + (vH - .030) / .072) * .25); vec4 pt = texture2D(shPaint, q); float up = texture2D(shPaint, q + vec2(0., .0042)).a;
              col += (pow(pt.rgb, vec3(2.2)) * pt.a * (.42 + .55 * lamb + 1.1 * sheen) + vec3(1., .9, .65) * max(0., pt.a - up) * .35) * day; }
            float gold = smoothstep(.0026, .0012, abs(vH - .156)) + smoothstep(.0020, .0008, abs(vH - .236));
            col += vec3(.62, .40, .10) * gold * (.42 + .55 * lamb + 1.3 * sheen) * day;
          #endif
          gl_FragColor = vec4(col * mix(1., .45, shNight), 1.); }`);   // glass only mirrors: it must go dark with the street
  };
  m.customProgramCacheKey = () => 'ahwa-shisha-shine' + (water ? 'w' : '');
  return m;
}

function blob(color, additive, n) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.45, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const m = new THREE.MeshBasicMaterial({ color, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  if (additive) m.blending = THREE.AdditiveBlending;
  const i = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, n); i.count = 0; i.frustumCulled = false; i.renderOrder = 1; return i;
}

export async function makeShisha(opts = {}) {
  const t0 = performance.now(), light = { ...LIGHT0, ...(opts.light || opts) };
  const [parts, maps] = await Promise.all([loadAll(), makeMaps()]);
  const uni = { time: { value: 0 }, night: { value: 0 } };
  const solid = solidMaterial(maps, uni), paint = glassPaint();
  const tint = tintMaterial(uni, paint), shine = shineMaterial(uni, paint), wTint = tintMaterial(uni, paint, true), wShine = shineMaterial(uni, paint, true);
  const group = new THREE.Group(); group.name = 'ahwa-shisha';
  const stats = { tris: 0, drawCalls: 0, buildMs: 0, puffs: 0 };
  const smoke = makeSmoke(light, light.sun); group.add(...smoke.meshes);

  // ---- instanced parts: one mesh per kind and level of detail ----
  function inst(geo, mat, extra) {
    if (!geo) return null;
    const g = new THREE.BufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    for (const [name, size] of extra) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); }
    const m = new THREE.InstancedMesh(g, mat, MAX); m.count = 0; m.visible = false; group.add(m); return m;
  }
  const SOLID = [['aDraw', 1], ['aTint', 4]];
  const lods = LODS.map((l, k) => {
    const s = inst(parts[l].solid, solid, SOLID), gl = inst(parts[l].glass, tint, [['aPat', 2]]), gs = inst(parts[l].glass, shine, [['aPat', 2]]);
    const w = inst(parts[l].water, wTint, [['aDraw', 1], ['aPat', 2]]), ws = inst(parts[l].water, wShine, [['aDraw', 1], ['aPat', 2]]);
    const br = inst(parts['brazier-' + l].solid, solid, SOLID), rk = inst(parts['rack-' + l].solid, solid, SOLID);
    for (const m of [s, br, rk]) { m.castShadow = k === 0; m.receiveShadow = k < 2; }
    for (const m of [gl, gs]) m.setColorAt(0, new THREE.Color()); // coloured from the start, so the shader warmed up at load is the one they are drawn with
    if (w) { w.renderOrder = 2; ws.renderOrder = 3; }
    gl.renderOrder = 4; gs.renderOrder = 5;
    return { s, gl, gs, w, ws, br, rk };
  });
  const shade = blob(0x000000, false, MAX * 14); shade.material.opacity = .5; group.add(shade);
  const glow = blob(0xff6a1a, true, 8); glow.material.opacity = 0; group.add(glow);

  // ---- the hoses with their mouthpieces, all in one buffer ----
  const hose = new THREE.Mesh(new THREE.BufferGeometry(), solid); hose.visible = false; hose.castShadow = hose.receiveShadow = true; hose.frustumCulled = true; group.add(hose);
  const list = [], braziers = [], racks = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), ONE = V(1, 1, 1);
  let dirty = true;

  // the path of the hose for a pose -> { pts, grip, dir }
  function route(h) {
    const f = V(Math.sin(h.yaw), 0, Math.cos(h.yaw)), r = V(Math.cos(h.yaw), 0, -Math.sin(h.yaw));
    const at = (a, b, y) => V(h.x + f.x * a + r.x * b, h.y + y, h.z + f.z * a + r.z * b);
    const P0 = at(.082, 0, .383), P1 = at(.14, 0, .402), floor = h.y + .0105;
    const onFloor = v => { v.y = floor; return v; };
    let grip, dir, pts;
    if (h.pose === 'held' && h.hand) {
      const p = h.hand; grip = V(p.x, p.y, p.z);
      if (p.dx !== undefined || p.dy !== undefined || p.dz !== undefined) dir = V(p.dx || 0, p.dy || 0, p.dz || 0).normalize();
      else dir = V(h.x - p.x, 0, h.z - p.z).normalize().multiplyScalar(.9).addScaledVector(UP, .3).normalize();
      // lips above a resting hand would stand it up like a stick: past 8 degrees only a quarter of the climb is kept
      const flat = Math.hypot(dir.x, dir.z), el = Math.atan2(dir.y, flat), e0 = .14;
      if (el > e0) { const e = e0 + (el - e0) * .25, k = Math.cos(e) / Math.max(flat, .05); if (flat < .05) dir.set(f.x * -Math.cos(e), Math.sin(e), f.z * -Math.cos(e)); else dir.set(dir.x * k, Math.sin(e), dir.z * k); }
      const E = grip.clone().addScaledVector(dir, -.07), E2 = grip.clone().addScaledVector(dir, -.19);
      E2.y = Math.max(floor + .02, E2.y);
      const a = E2.clone().addScaledVector(dir, -.15); a.y = Math.max(floor + .05, a.y - .04);
      const down = P1.clone().addScaledVector(f, .07); down.y = h.y + .17;
      const m1 = onFloor(P1.clone().lerp(a, .22).addScaledVector(r, .15).addScaledVector(f, .07));
      const m2 = onFloor(P1.clone().lerp(a, .7).addScaledVector(r, .16));
      pts = [P0, P1, down, m1, m2, a, E2, E];
    } else if (h.pose === 'table') {
      const p = h.hand || at(.45, 0, .72); grip = V(p.x, p.y + .022, p.z);
      dir = V(p.x - h.x, 0, p.z - h.z); if (dir.lengthSq() < .01) dir.copy(f); dir.normalize();
      const E = grip.clone().addScaledVector(dir, -.07), E2 = grip.clone().addScaledVector(dir, -.2), over = grip.clone().addScaledVector(dir, -.31); over.y -= .11;
      const down = P1.clone().addScaledVector(f, .07); down.y = h.y + .17;
      const m1 = onFloor(at(.22, .13, 0)), m2 = onFloor(at(.03, .24, 0));
      const up = m2.clone().lerp(over, .6); up.y = h.y + .25;
      pts = [P0, P1, down, m1, m2, up, over, E2, E];
    } else {
      grip = at(-.012, -.047, h.pose === 'rack' ? .50 : .515); dir = at(-.016, -.066, 1).sub(at(-.012, -.047, 0)).setY(1).normalize();
      const E = grip.clone().addScaledVector(dir, -.07), E2 = grip.clone().addScaledVector(dir, -.17);
      pts = h.pose === 'rack'
        ? [P0, P1, at(.125, -.045, .32), at(.02, -.095, .28), at(-.08, -.04, .30), at(-.05, .06, .36), at(.02, -.02, .41), at(-.035, -.06, .385), E2, E]
        : [P0, P1, at(.205, -.005, .30), at(.245, -.02, .09), at(.27, -.09, .0105), at(.20, -.20, .0105), at(.06, -.23, .0105), at(-.08, -.18, .0105), at(-.125, -.11, .06), at(-.10, -.07, .22), at(-.065, -.052, .34), E2, E];
    }
    return { pts, grip, dir };
  }

  // ---- what a hose must not go through ----
  let shared = [];
  const obsKey = list => list.map(o => o.a ? [o.a.x, o.a.y, o.a.z, o.b.x, o.b.y, o.b.z, o.r] : [o.x, o.y, o.z, o.r || 0, o.w || 0, o.d || 0, o.yaw || 0]).map(a => a.map(v => Math.round(v * 100)).join()).join(';');
  const isTop = o => !o.a;
  // how deep (metres, level) a point is inside the outline of a top grown by m; <= 0 outside
  function depth(o, x, z, m) {
    const dx = x - o.x, dz = z - o.z;
    if (o.r !== undefined) return o.r + m - Math.hypot(dx, dz);
    const c = Math.cos(o.yaw || 0), s = Math.sin(o.yaw || 0), lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.min(o.w / 2 + m - Math.abs(lx), o.d / 2 + m - Math.abs(lz));
  }
  // the point of the outline that faces (x, z)
  function edge(o, x, z, m, y) {
    let dx = x - o.x, dz = z - o.z; const l = Math.hypot(dx, dz) || 1;
    if (o.r !== undefined) return V(o.x + dx / l * (o.r + m), y, o.z + dz / l * (o.r + m));
    const c = Math.cos(o.yaw || 0), s = Math.sin(o.yaw || 0), lx = dx * c - dz * s, lz = dx * s + dz * c, k = Math.min((o.w / 2 + m) / (Math.abs(lx) || 1e-6), (o.d / 2 + m) / (Math.abs(lz) || 1e-6));
    return V(o.x + dx * k, y, o.z + dz * k);
  }
  // move a point of the hose (radius R) out of one obstacle; up = it belongs to the part that lies on tops
  const Cl = V(), Ab = V();
  function pushOut(o, p, R, up) {
    if (o.a) {
      Ab.set(o.b.x - o.a.x, o.b.y - o.a.y, o.b.z - o.a.z); Cl.set(p.x - o.a.x, p.y - o.a.y, p.z - o.a.z);
      const k = Math.max(0, Math.min(1, Cl.dot(Ab) / (Ab.lengthSq() || 1))); Cl.set(o.a.x, o.a.y, o.a.z).addScaledVector(Ab, k);
      Ab.subVectors(p, Cl); const d = Ab.length(), need = o.r + R;
      if (d < need) { if (d < 1e-4) Ab.set(0, 1, 0); else Ab.multiplyScalar(1 / d); p.copy(Cl).addScaledVector(Ab, need); }
      return;
    }
    const top = o.y + R + .003, bottom = o.y - (o.t ?? .04) - R - .003;
    if (p.y >= top || p.y <= bottom || depth(o, p.x, p.z, R + .004) <= 0) return;
    if (up || p.y > o.y) { p.y = top; return; }
    const e = edge(o, p.x, p.z, R + .005, p.y); p.x = e.x; p.z = e.z;
  }

  // tube along the path: thick wrapped grips at both ends, a knot, the thinner run between
  const T = V(), N = V(), Bn = V(), Pn = V(), Nr = new THREE.Matrix3(), PATH = [...Array(HOSE[0].seg + 1)].map(() => V()), LEN = new Float32Array(HOSE[0].seg + 1);
  function writeHose(h) {
    const g = hose.geometry, sl = h.slot; if (!sl) return;
    const { pts, grip, dir } = route(h), cur = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), H = HOSE[sl.lod], n = H.seg;
    cur.arcLengthDivisions = sl.lod === 0 ? 100 : 40;
    const floor = h.y + (h.pose === 'rack' ? .075 : .0105), R = .0125;
    const obs = h.pose === 'rack' ? [] : [...shared, ...h.obs].filter(o => Math.hypot((o.a ? o.a.x : o.x) - h.x, (o.a ? o.a.z : o.z) - h.z) < 2.5);
    for (let i = 0; i <= n; i++) { cur.getPointAt(i / n, PATH[i]); if (PATH[i].y < floor) PATH[i].y = floor; }
    // a top between the port and a hand above it: the hose climbs over its edge. The weight grows with how far the straight line cuts in, so nothing jumps while the hand moves.
    let lip = n + 1;
    if (h.pose === 'held' || h.pose === 'table') {
      const E2 = pts[pts.length - 2], P1 = pts[1]; let best = null, w = 0;
      for (const o of obs) {
        if (!isTop(o) || E2.y < o.y - .02 || P1.y > o.y) continue;
        let d = depth(o, E2.x, E2.z, .0) > -.03 ? .1 : 0;
        for (let k = 1; k < 10; k++) d = Math.max(d, depth(o, P1.x + (E2.x - P1.x) * k / 10, P1.z + (E2.z - P1.z) * k / 10, .02));
        const q = Math.min(1, d / .1); if (q > w) { w = q; best = o; }
      }
      if (best) {
        const o = best, under = edge(o, P1.x, P1.z, .065, Math.max(floor, o.y - (o.t ?? .04) - .10)), over = edge(o, P1.x, P1.z, .022, o.y + .03);
        const foot = P1.clone().lerp(under, .5); foot.y = Math.max(floor, Math.min(P1.y, under.y) - .22);
        const list = [pts[0], P1, foot, under, over];
        if (E2.y > o.y + .12) { const mid = over.clone().lerp(E2, .45); mid.y = Math.max(o.y + .04, mid.y - .05); list.push(mid); }
        list.push(E2, pts[pts.length - 1]);
        const c2 = new THREE.CatmullRomCurve3(list, false, 'centripetal'); c2.arcLengthDivisions = cur.arcLengthDivisions;
        let near = Infinity;
        for (let i = 0; i <= n; i++) { c2.getPointAt(i / n, T); if (T.y < floor) T.y = floor; const d = T.distanceToSquared(over); if (d < near) { near = d; lip = i; } PATH[i].lerp(T, w); }
      }
    }
    // only what the hose can actually reach is tested point by point
    const lo = V(Infinity, Infinity, Infinity), up_ = V(-Infinity, -Infinity, -Infinity); for (let i = 0; i <= n; i++) { lo.min(PATH[i]); up_.max(PATH[i]); }
    const near_ = obs.filter(o => { const m = o.a ? o.r : o.r ?? Math.hypot(o.w, o.d) / 2, ax = o.a ? Math.min(o.a.x, o.b.x) : o.x, bx = o.a ? Math.max(o.a.x, o.b.x) : o.x, az = o.a ? Math.min(o.a.z, o.b.z) : o.z, bz = o.a ? Math.max(o.a.z, o.b.z) : o.z, ay = o.a ? Math.min(o.a.y, o.b.y) - o.r : o.y - (o.t ?? .04), by = o.a ? Math.max(o.a.y, o.b.y) + o.r : o.y;
      return ax - m < up_.x + .1 && bx + m > lo.x - .1 && az - m < up_.z + .1 && bz + m > lo.z - .1 && ay < up_.y + .1 && by > lo.y - .1; });
    // a heavy hose does not kink: smooth all but the two ends, pushing it out of whatever is in the way each time
    const hi = Math.floor(n * .9), passes = sl.lod === 0 ? 16 : sl.lod === 1 ? 5 : 2;
    for (let k = 0; k < passes; k++) for (let i = 3; i < n - 2; i++) {
      const p = PATH[i]; if (i < hi) p.lerp(T.copy(PATH[i - 1]).add(PATH[i + 1]).multiplyScalar(.5), .6);
      if (p.y < floor) p.y = floor;
      for (const o of near_) pushOut(o, p, R, i >= lip);
    }
    LEN[0] = 0; for (let i = 1; i <= n; i++) LEN[i] = LEN[i - 1] + PATH[i].distanceTo(PATH[i - 1]);
    const L = LEN[n], P = g.attributes.position.array, No = g.attributes.normal.array, U = g.attributes.uv.array, C = g.attributes.color.array, A = g.attributes.aM.array;
    const col = new THREE.Color(HOSE_COL[h.variant]), dark = col.clone().multiplyScalar(.55);
    let v = sl.at, last = 0; sl.floor = [];
    T.subVectors(PATH[1], PATH[0]).normalize(); N.set(0, 1, 0).addScaledVector(T, -T.y).normalize();
    for (let i = 0; i <= n; i++) {
      const s = LEN[i], e = L - s;
      Pn.copy(PATH[i]); T.subVectors(PATH[Math.min(n, i + 1)], PATH[Math.max(0, i - 1)]).normalize(); N.addScaledVector(T, -N.dot(T)).normalize(); Bn.crossVectors(T, N);
      let r = .0094, wrap = false;
      if (s < .022) { r = .0128; wrap = true; } else if (s < .12) { r = .0140; wrap = true; } else if (s < .145) { r = .0118 + .0052 * Math.sin((s - .12) / .025 * Math.PI); wrap = true; }
      if (e < .20) { r = .0150 - e * .012; wrap = true; if (e > .17) r = .0125 + .0048 * Math.sin((e - .17) / .03 * Math.PI); }
      if (Pn.y < floor + .012 && h.pose !== 'rack' && s - last > .045) { sl.floor.push(Pn.x, Pn.z); last = s; }
      const c = wrap ? col : dark;
      for (let j = 0; j <= H.side; j++, v++) {
        const a = j / H.side * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), nx = N.x * cs + Bn.x * sn, ny = N.y * cs + Bn.y * sn, nz = N.z * cs + Bn.z * sn;
        P[v * 3] = Pn.x + nx * r; P[v * 3 + 1] = Pn.y + ny * r; P[v * 3 + 2] = Pn.z + nz * r; No[v * 3] = nx; No[v * 3 + 1] = ny; No[v * 3 + 2] = nz;
        U[v * 2] = j / H.side * 2; U[v * 2 + 1] = s * (wrap ? 9 : 11);
        C[v * 3] = c.r; C[v * 3 + 1] = c.g; C[v * 3 + 2] = c.b; A[v * 4] = wrap ? LAYER.cloth : LAYER.hose; A[v * 4 + 1] = 0; A[v * 4 + 2] = .8; A[v * 4 + 3] = 0;
      }
    }
    // the mouthpiece
    const src = parts['mouth-' + LODS[sl.lod]].solid, sp = src.attributes;
    Q.setFromUnitVectors(UP, dir); M.compose(grip, Q, ONE); Nr.setFromMatrix4(M);
    for (let i = 0; i < sp.position.count; i++, v++) {
      Pn.fromBufferAttribute(sp.position, i);
      let twist = null;
      if (h.variant === 1 && sp.aM.getX(i) === LAYER.wood) { const tw = Math.sin(2 * Math.atan2(Pn.x, Pn.z) + Pn.y * 120), g_ = 1 + .12 * tw; Pn.x *= g_; Pn.z *= g_; twist = tw; }
      Pn.applyMatrix4(M); T.fromBufferAttribute(sp.normal, i).applyMatrix3(Nr);
      P.set([Pn.x, Pn.y, Pn.z], v * 3); No.set([T.x, T.y, T.z], v * 3);
      U.set([sp.uv.getX(i), sp.uv.getY(i)], v * 2);
      const cloth = sp.aM.getX(i) === LAYER.cloth;
      C.set(cloth ? [col.r, col.g, col.b] : [sp.color.getX(i), sp.color.getY(i), sp.color.getZ(i)], v * 3);
      A.set([sp.aM.getX(i), sp.aM.getY(i), sp.aM.getZ(i), 0], v * 4);
      if (twist !== null) { C.set(twist > .35 ? [.45, .58, .85] : [.012, .045, .42], v * 3); A.set([LAYER.smooth, .25, .07, 0], v * 4); }
    }
    for (const k in g.attributes) { const at = g.attributes[k]; at.addUpdateRange(sl.at * at.itemSize, sl.n * at.itemSize); at.needsUpdate = true; }
    shadeDirty = true;
  }

  // soft contact shadows: under the bases, the braziers and wherever a hose lies on the floor
  let shadeDirty = true;
  function shadows() {
    let n = 0; shadeDirty = false;
    const spot = (x, y, z, s) => { if (n >= shade.instanceMatrix.count) return; M.makeScale(s, 1, s); M.setPosition(x, y + .004, z); shade.setMatrixAt(n++, M); };
    for (const h of list) if (h.lod < 2 && h.pose !== 'rack') { spot(h.x, h.y, h.z, .34); const f = h.slot?.floor; if (f) for (let i = 0; i < f.length; i += 2) spot(f[i], h.y - .0005 * (i % 5), f[i + 1], .075); }
    for (const b of braziers) if (b.lod < 2) spot(b.x, b.y, b.z, .62);
    shade.count = n; shade.instanceMatrix.needsUpdate = true; shade.visible = n > 0;
  }

  function buildHoses() {
    let n = 0; const idx = [];
    for (const h of list) {
      h.slot = null; if (h.lod > 2) continue;
      const H = HOSE[h.lod], src = parts['mouth-' + LODS[h.lod]].solid, hv = (H.seg + 1) * (H.side + 1), nv = hv + src.attributes.position.count;
      for (let i = 0; i < H.seg; i++) for (let j = 0; j < H.side; j++) { const a = n + i * (H.side + 1) + j, b = a + H.side + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      for (const k of src.index.array) idx.push(n + hv + k);
      h.slot = { at: n, n: nv, lod: h.lod }; n += nv;
    }
    const g = new THREE.BufferGeometry();
    for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['aM', 4]]) { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    g.setIndex(idx);
    hose.geometry.dispose(); hose.geometry = g; hose.visible = n > 0;
    for (const h of list) writeHose(h);
    for (const k in g.attributes) g.attributes[k].clearUpdateRanges();
    g.computeBoundingSphere(); if (g.boundingSphere) g.boundingSphere.radius += .8;
  }

  const brass = new THREE.Color(0xc29544), nick = new THREE.Color(0xc4bfb2), tintB = [brass.r / nick.r, brass.g / nick.g, brass.b / nick.b];
  function refill() {
    for (const [k, L] of lods.entries()) {
      let n = 0;
      for (const h of list) if (h.lod === k) {
        M.makeRotationY(h.yaw); M.setPosition(h.x, h.y, h.z);
        for (const o of [L.s, L.gl, L.gs, L.w, L.ws]) o?.setMatrixAt(n, M);
        const col = new THREE.Color().setHex(GLASS[h.variant], THREE.LinearSRGBColorSpace);   // multiplied on the screen as it is
        for (const o of [L.gl, L.gs]) { o.setColorAt(n, col); o.geometry.attributes.aPat.array.set([h.variant, SHAPE[h.variant]], n * 2); }
        for (const o of [L.w, L.ws]) o?.geometry.attributes.aPat.array.set([h.variant, SHAPE[h.variant]], n * 2);
        L.s.geometry.attributes.aTint.array.set([...(h.variant === 2 ? tintB : [1, 1, 1]), h.variant === 1 || h.variant === 3 ? 1 : 0], n * 4);
        h.i = n++;
      }
      for (const m of [L.s, L.gl, L.gs, L.w, L.ws]) if (m) done(m, n);
      for (const [arr, mesh] of [[braziers, L.br], [racks, L.rk]]) {
        let c = 0;
        for (const b of arr) if (b.lod === k) { M.makeRotationY(b.yaw); M.setPosition(b.x, b.y, b.z); mesh.setMatrixAt(c, M); mesh.geometry.attributes.aTint.array.set([1, 1, 1, 0], c * 4); mesh.geometry.attributes.aDraw.array[c] = .35; c++; }
        done(mesh, c);
      }
    }
    shadeDirty = true;
    braziers.slice(0, 8).forEach((b, i) => { M.makeScale(1.7, 1, 1.7); M.setPosition(b.x, b.y + .006, b.z); glow.setMatrixAt(i, M); });
    glow.count = Math.min(8, braziers.length); glow.instanceMatrix.needsUpdate = true;
  }
  function done(m, n) {
    m.count = n; m.visible = n > 0; if (!n) return;
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    for (const k of ['aDraw', 'aTint', 'aPat']) { const a = m.geometry.attributes[k]; if (a) a.needsUpdate = true; }
    m.computeBoundingSphere();
  }

  function item(x, y, z, yaw, variant, pose, hand) {
    if (list.length >= MAX) throw new Error('ahwa-shisha: more than ' + MAX + ' shishas');
    const h = { x, y, z, yaw, variant: ((variant % 4) + 4) % 4, pose, hand, obs: [], obsK: '', lod: 3, i: 0, slot: null, k: 0, ks: 0, seed: list.length * 2.39, bt: 0 };
    list.push(h); dirty = true; return h;
  }

  const lodOf = (d, old) => { for (let k = 0; k < 3; k++) if (d < RANGE[k] * (old <= k ? 1.08 : 1)) return k; return 3; };
  const cp = V(), threads = [];
  let sceneRoot = null, lastT = null;

  const api = {
    group, stats,
    add({ x = 0, y = 0, z = 0, yaw = 0, variant = 0, hose: pose = 'hung', hand } = {}) {
      const h = item(x, y, z, yaw, variant, pose, hand), mouth = { x: 0, y: 0, z: 0 };
      const setMouth = () => { const r = route(h); mouth.x = r.grip.x + r.dir.x * .205; mouth.y = r.grip.y + r.dir.y * .205; mouth.z = r.grip.z + r.dir.z * .205; };
      setMouth();
      return {
        mouth, variant: h.variant,
        setObstacles(o = []) { const k = obsKey(o); if (k === h.obsK) return; h.obsK = k; h.obs = o.map(x => x.a ? { a: { ...x.a }, b: { ...x.b }, r: x.r } : { ...x }); if (h.slot) writeHose(h); },
        setHose(p, handPos, obstacles) {
          if (obstacles) this.setObstacles(obstacles);
          const q = handPos ? { ...handPos } : undefined, o = h.hand;
          // a hand that has hardly moved (under 4 mm) is not worth a new hose
          if (p === h.pose && (q === o || q && o && Math.abs(q.x - o.x) + Math.abs(q.y - o.y) + Math.abs(q.z - o.z) < .004 && Math.abs((q.dx || 0) - (o.dx || 0)) + Math.abs((q.dy || 0) - (o.dy || 0)) + Math.abs((q.dz || 0) - (o.dz || 0)) < .03)) return;
          h.pose = p; h.hand = q; setMouth(); if (h.slot) writeHose(h);
        },
        draw(k) { h.k = Math.max(0, Math.min(1, k || 0)); },
        exhale(m, amount = 1) { smoke.exhale(m, Math.max(0, Math.min(1, amount)), h.y); },
      };
    },
    addBrazier({ x = 0, y = 0, z = 0, yaw = 0 } = {}) { const b = { x, y, z, yaw, lod: 3 }; braziers.push(b); dirty = true; return b; },
    addRack({ x = 0, y = 0, z = 0, yaw = 0, n = 4 } = {}) {
      const r = { x, y, z, yaw, lod: 3 }; racks.push(r); dirty = true;
      const dx = Math.cos(yaw), dz = -Math.sin(yaw);
      for (let i = 0, c = Math.min(4, n); i < c; i++) { const a = -.49 + .98 * (i + .5) / 4; item(x + dx * a, y + .061, z + dz * a, yaw + (i % 2 ? .25 : -.2), (i + racks.length) % 4, 'rack'); }
      return r;
    },
    makeTongs() { const m = new THREE.Mesh(parts.tongs.solid, solid); m.castShadow = true; m.name = 'masha'; return m; },
    setObstacles(list_ = []) { shared = list_.map(x => ({ ...x })); for (const h of list) if (h.slot) writeHose(h); },
    addHaze({ x0, x1, z0, z1, y = 0 }) { smoke.addHaze(x0, x1, z0, z1, y); },
    update(dt, time, camera) {
      if (!sceneRoot) { let o = group; while (o.parent) o = o.parent; if (o.environment) { sceneRoot = o; solid.envMap = shine.envMap = wShine.envMap = o.environment; solid.needsUpdate = shine.needsUpdate = wShine.needsUpdate = true; } }
      const t = time ?? (lastT ?? 0) + dt; lastT = t;
      const night = globalThis.KH_TIME?.night || 0; uni.time.value = t; uni.night.value = night;
      // the sky's reflections follow the scene's own setting and fade with the night
      if (sceneRoot) { const e = (sceneRoot.environmentIntensity ?? 1) * (1 - .8 * night); solid.envMapIntensity = e * 2.6; shine.envMapIntensity = e * 2.4; wShine.envMapIntensity = e * 1.2; }
      camera.getWorldPosition(cp);
      let near = Infinity;
      for (const arr of [list, braziers, racks]) for (const h of arr) { const d = Math.hypot(h.x - cp.x, h.y + .4 - cp.y, h.z - cp.z), l = lodOf(d, h.lod); near = Math.min(near, d); if (l !== h.lod) { h.lod = l; dirty = true; } }
      group.visible = near < RANGE[2];
      if (dirty) { dirty = false; refill(); buildHoses(); }
      if (shadeDirty) shadows();
      if (!group.visible) return;
      threads.length = 0;
      let drawn = null;
      for (const h of list) {
        h.ks += (h.k - h.ks) * Math.min(1, dt * (h.k > h.ks ? 7 : 2.2));
        if (h.lod < 3) { const L = lods[h.lod]; for (const m of [L.s, L.w, L.ws]) if (m) { const a = m.geometry.attributes.aDraw; if (Math.abs(a.array[h.i] - h.ks) > .004) { a.array[h.i] = h.ks; a.needsUpdate = true; } } }
        if (h.lod < 2 && h.pose !== 'rack' && threads.length < 30) threads.push({ x: h.x, y: h.y + .797, z: h.z, h: .34 + h.ks * .1, a: .24 + .2 * h.ks, seed: h.seed });
        if (h.lod < 2 && h.k > .05) { h.bt += dt * 55 * h.k; for (; h.bt >= 1; h.bt--) smoke.bubble(h.x, h.y + .066, h.z, h.y + .108); }
      }
      for (const b of braziers) if (b.lod < 2) for (let i = 0; i < 3; i++) threads.push({ x: b.x + [-.035, .04, .005][i], y: b.y + .6, z: b.z + [.01, .025, -.04][i], h: .55 + i * .16, a: .2, seed: i * 2.1 + b.x });
      smoke.setThreads(threads);
      glow.material.opacity = .05 + .28 * night; glow.visible = glow.count > 0 && braziers.some(b => b.lod < 3);
      smoke.update(Math.min(dt, .05), t, camera, night, near < 30);
      let tris = 0, calls = 0;
      group.traverseVisible(m => { if (!m.isMesh) return; const g = m.geometry, c = m.isInstancedMesh ? m.count : g.isInstancedBufferGeometry ? g.instanceCount : 1; if (!c) return; calls++; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * c; });
      stats.tris = tris | 0; stats.drawCalls = calls; stats.puffs = smoke.alive;
    },
  };
  stats.buildMs = Math.round(performance.now() - t0);
  return api;
}
