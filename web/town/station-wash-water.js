// The water: one instanced draw of GPU particles (spray fans, splashes on the body, drops thrown by the brushes, foam
// flecks, mist, dryer spray, drips, splashes on the hero), the wet floor, the wet apron and the drying tyre tracks.
import * as THREE from 'three';
import { Y, X0, X1, Z0, Z1, MID, ARCH, DRY_X, CARFN, NOISE, REFL, rng } from './station-wash-kit.js';
import { NOZZLES } from './station-wash-equip.js';
import { BRUSHES } from './station-wash-moving.js';
import { BODY } from './station-wash-soak.js';
import { LIGHT } from './plan.js';

export function makeSpray(U) {
  const r = rng(5309), P = [], V = [], M = [];
  const add = (p, v, type, life, group, phase = r()) => { P.push(...p); V.push(...v); M.push(type, phase, life, group); };
  // fans from the nozzles
  for (const n of NOZZLES) {
    const k = n.arch === 1 ? 8 : n.arch === 4 ? 9 : 13, d = new THREE.Vector3(...n.d).normalize();
    const u = new THREE.Vector3(1, 0, 0).cross(d).normalize();      // the fan is flat, across the lane
    for (let i = 0; i < k; i++) { const sp = 3.4 + r() * 2.2, a = (r() - .5) * .8, t = (r() - .5) * .16;
      const v = d.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a)); v.x += t; v.multiplyScalar(n.arch === 1 || n.arch === 4 ? sp * .55 : sp);
      add(n.p, v.toArray(), 0, .3 + r() * .24, n.arch); }
  }
  // splashes where the fans land, on the car (or the floor when there is none)
  const groups = [[ARCH[0], 0], [ARCH[1], 1], [ARCH[2], 3], [ARCH[3], 4], [346.1, 2], [348.35, 2], [350.35, 2], [DRY_X, 5]];
  for (const [x, g] of groups) for (let i = 0; i < (g === 5 ? 50 : 85); i++)
    add([x + (r() - .5) * .5, r(), (r() - .5) * 2], [(r() - .5) * 1.6, .5 + r() * 1.9, (r() - .5) * 1.6], 1, .22 + r() * .35, g);
  // crowns: flat rings with a ragged edge where the drops land on roof, bonnet and floor
  for (const [x, g] of groups) for (let i = 0; i < 26; i++) add([x + (r() - .5) * .7, r(), (r() - .5) * 2], [0, 0, 0], 9, .22 + r() * .2, g);
  // thrown by the brushes (aP.x = which brush)
  BRUSHES.forEach((b, j) => { for (let i = 0; i < 170; i++) add([j, r() * 2.2, r() * 6.283], [.8 + r() * 2.2, .4 + r() * 1.6, r()], i < 40 ? 7 : 2, .25 + r() * .45, 2); });
  // mist hanging at the arches and behind the dryer
  for (const [x, g] of groups) for (let i = 0; i < 9; i++) add([x + (r() - .5) * .8, .5 + r() * 2.2, (r() - .5) * 3], [(r() - .3) * .35, .05 + r() * .25, (r() - .5) * .3], 3, 2 + r() * 2, g);
  // the dryer blows the water off backwards
  for (let i = 0; i < 260; i++) add([DRY_X - .1, r(), (r() - .5) * 2], [-(2 + r() * 3.5), -.4 + r() * 2.4, (r() - .5) * 2.6], 4, .2 + r() * .35, 5);
  // drips: from the arches, the portal heads and the roof
  for (let i = 0; i < 220; i++) { const k = r(), x = k < .5 ? ARCH[(r() * 4) | 0] + .15 : k < .7 ? (r() < .5 ? X0 - .2 : X1 + .2) : X0 + r() * 13.6;
    add([x, k < .5 ? 3.05 : 3.5, MID + (r() - .5) * 3.8], [0, 0, 0], 5, .75, -1, r() * 7); }
  // water running off cars that have just left (aP.x = which)
  for (let i = 0; i < 3; i++) for (let k = 0; k < 70; k++) add([i, r(), r()], [r() * 6.283, r(), 0], 6, .45 + r() * .2, -1);
  // on him
  for (let i = 0; i < 420; i++) add([i % BODY, r(), r()], [(r() - .5) * 1.4, .4 + r() * 1.8, (r() - .5) * 1.4], 8, .2 + r() * .4, -1);

  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 3)); g.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(V), 3)); g.setAttribute('aM', new THREE.InstancedBufferAttribute(new Float32Array(M), 4));
  g.instanceCount = M.length / 4;
  const uniforms = { ...U, uBrush: { value: BRUSHES.map(() => new THREE.Vector4()) }, uBrushY: { value: new Float32Array(BRUSHES.length) }, uDrip: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uHeroWet: { value: new THREE.Vector4() }, uBody: { value: Array.from({ length: BODY }, () => new THREE.Vector4()) },
    uSun: { value: new THREE.Vector3(...LIGHT.sun).normalize() } };
  const material = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec3 aP, aV; attribute vec4 aM; uniform float uTime, uOn[8]; uniform vec4 uHero, uBrush[5], uDrip[3], uHeroWet, uBody[${BODY}]; uniform float uBrushY[5]; uniform vec3 uSun;
      varying vec2 vQ; varying vec4 vC; varying float vSoft; varying vec3 vN;
      ${CARFN} ${NOISE}
      void main(){
        int ty = int(aM.x + .5); float life = aM.z, tt = uTime / life + aM.y, cyc = floor(tt), f = fract(tt), t = f * life;
        float g = aM.w < -.5 ? 1. : uOn[int(aM.w)];
        float h1 = wh(vec3(cyc, aM.y * 91., 1.)), h2 = wh(vec3(cyc, aM.y * 57., 2.)), h3 = wh(vec3(cyc, aM.y * 33., 3.));
        vec3 p = vec3(0.), vel = vec3(0.); float size = .012, len = 0., al = 0., G = -9.8; vec3 tint = vec3(.82, .9, 1.); float soft = 0.;
        if (ty == 0) {                                    // a fan from a nozzle, stopping at the body
          vel = aV + vec3(0., G * t, 0.); p = aP + aV * t + vec3(0., .5 * G * t * t, 0.);
          vec2 c = carAt(p.x); float hit = step(.05, c.x) * step(p.y, c.x) * step(abs(p.z - ${MID}), c.y);
          size = .006 + .012 * f; len = .012 + .006 * length(vel); al = .42 * (1. - f * .75) * (1. - hit) * step(.17, p.y);
          if (fract(aM.y * 37.) < .17) { size = .03 + .2 * f; len = size * 2.6; al = .075 * (1. - f * .6) * (1. - hit) * step(.3, p.y); soft = 1.; }
          if (aM.w > .5 && aM.w < 1.5) { tint = mix(vec3(1., .72, .86), vec3(.72, .88, 1.), step(.5, h1)); if (h2 > .7) tint = vec3(1., .94, .7); size *= 1.35; al *= 1.15; len *= .75; tint = mix(tint, vec3(.9, .95, 1.), .35); }
          if (aM.w > 3.5 && aM.w < 4.5) tint = vec3(.86, .76, 1.);
        } else if (ty == 1) {                             // rebound off roof, bonnet and flanks
          float x = aP.x + (h1 - .5) * .24; vec2 c = carAt(x); vec3 o; vec3 v = aV;
          if (c.x > .05) { if (h2 < .62) { float z = (h3 - .5) * 2. * c.y * .92; o = vec3(x, c.x + .01, ${MID} + z); } else { float s = sign(h3 - .5); o = vec3(x, .35 + wh(vec3(h3, h2, 4.)) * max(c.x - .6, .1), ${MID} + s * (c.y + .02)); v.z = s * (abs(v.z) + .5); v.y *= .5; } }
          else { o = vec3(x, ${(Y + .03).toFixed(2)}, ${MID} + (h3 - .5) * 3.4); v.y *= .6; }
          vel = v + vec3(0., G * t, 0.); p = o + v * t + vec3(0., .5 * G * t * t, 0.); size = .007 + .01 * h2; len = .009 * length(vel); al = .6 * (1. - f);
          if (fract(aM.y * 53.) < .14) { size = .05 + .16 * f; len = 0.; al = .11 * (1. - f); soft = 1.; }   // the haze that rises off it
        } else if (ty == 2 || ty == 7) {                  // flung off the brushes; 7: foam flecks
          int j = int(aP.x + .5); vec4 b = uBrush[j]; bool top = b.w < 0.; float on = abs(b.w); g = on;
          float a = aP.z + cyc * 2.4, R = .5 + .12 * h1;
          vec3 rd, tg; vec3 o;
          if (top) { rd = vec3(cos(a), sin(a), 0.); tg = vec3(-rd.y, rd.x, 0.); o = vec3(b.x, b.y, b.z + aP.y - 1.1) + rd * R; }
          else { rd = vec3(cos(a), 0., sin(a)); tg = vec3(-rd.z, 0., rd.x); o = vec3(b.x, b.y + aP.y, b.z) + rd * R; }
          vec3 v = tg * aV.x + rd * aV.x * .4 + vec3(0., aV.y, 0.);
          vel = v + vec3(0., G * t, 0.); p = o + v * t + vec3(0., .5 * G * t * t, 0.);
          if (ty == 2) { size = .008 + .016 * h2 * h2; len = .009 * length(vel); al = .7 * (1. - f * .7); }
          else { size = .007 + .016 * h2 * h2; len = .012 * length(vel) * h3; al = .8 * (1. - f * f); tint = h3 < .33 ? vec3(1., .82, .92) : h3 < .66 ? vec3(.85, .93, 1.) : vec3(1.); }
          al *= step(${(Y + .02).toFixed(2)}, p.y);
        } else if (ty == 3) {                             // mist
          p = aP + aV * t * 1.4 + vec3(sin(uTime * .6 + aM.y * 30.) * .12, 0., 0.); size = .35 + .65 * f; al = .11 * sin(f * 3.14159); soft = 1.; G = 0.;
          if (aM.w > .5 && aM.w < 1.5) tint = vec3(1., .8, .92); if (aM.w > 3.5 && aM.w < 4.5) tint = vec3(.9, .83, 1.);
        } else if (ty == 4) {                             // blown off by the dryer
          float x = aP.x + (h1 - .5) * .3; vec2 c = carAt(x); vec3 o = vec3(x, c.x > .05 ? c.x + .02 : 2.1, ${MID} + aP.z * max(c.y, .5));
          vel = aV + vec3(0., G * t, 0.); p = o + aV * t + vec3(0., .5 * G * t * t, 0.); size = .007 + .006 * h2; len = .014 * length(vel); al = .6 * (1. - f) * step(.05, c.x);
        } else if (ty == 5) {                             // drips
          float T = life * 7., u = fract(uTime / T + aM.y / 7.) * T; p = aP + vec3((h1 - .5) * .04, -4.9 * u * u, 0.); size = .008; len = .02 + .04 * u; vel = vec3(0., -9.8 * u - .01, 0.); al = u < .8 ? .7 * step(${(Y + .02).toFixed(2)}, p.y) : 0.;
          vec2 c = carAt(p.x); if (p.y < c.x && abs(p.z - ${MID}) < c.y) al = 0.;
        } else if (ty == 6) {                             // running off a washed car
          vec4 d = uDrip[int(aP.x + .5)]; g = d.w; float a = aV.x, rr = .55 + .45 * aP.y; vec2 fw = vec2(sin(d.z), cos(d.z)), rt = vec2(fw.y, -fw.x);
          vec2 q = d.xy + rt * sign(cos(a)) * (.72 + .12 * aP.z) + fw * sin(a) * 2. * rr;
          p = vec3(q.x, .15 + .42 + aP.y * .35 - 4.9 * t * t, q.y); size = .009; len = .03 + .05 * t; vel = vec3(0., -9.8 * t - .01, 0.); al = .8 * step(.165, p.y);
          if (p.y < .2) { size = .03; len = 0.; al = .35; p.y = .17; }
        } else if (ty == 9) {                             // a crown where it lands
          float x = aP.x + (h1 - .5) * .5; vec2 c = carAt(x); p = c.x > .05 ? vec3(x, c.x + .012, ${MID} + (h2 - .5) * 2. * c.y * .85) : vec3(x, ${(Y + .02).toFixed(3)}, ${MID} + (h3 - .5) * 3.2);
          size = .025 + .09 * f * (.6 + h3); al = .75 * (1. - f) * (1. - f); soft = 2.; G = 0.;
        } else {                                          // on his shape: bouncing off while it rains on him, dripping after
          vec4 b = uBody[int(aP.x + .5)]; float a = h1 * 6.283, up = h2 * 2. - .7;
          vec3 nd = normalize(vec3(cos(a), up, sin(a))), o = b.xyz + nd * b.w;
          if (aP.y < uHeroWet.w * .8) { vec3 v = nd * (.5 + aP.z) + vec3(0., .4 + aV.y * .5, 0.); vel = v + vec3(0., G * t, 0.); p = o + v * t + vec3(0., .5 * G * t * t, 0.); size = .007 + .01 * h3; len = .01 * length(vel); al = .75 * (1. - f); g = uHeroWet.w;
            if (aP.z > .9) { p = o; size = .05 + .09 * f; len = 0.; al = .14 * (1. - f); soft = 1.; vel = vec3(0.); } }
          else { float T = .5 + aP.z * .9, u = fract(uTime / T + aP.y * 7.) * T; o = b.xyz + vec3(cos(aP.z * 6.283), -.4, sin(aP.z * 6.283)) * b.w; p = o + vec3(0., -4.9 * u * u, 0.); vel = vec3(0., -9.8 * u - .01, 0.); size = .0055; len = .012 + .05 * u; al = .6 * step(${(Y + .02).toFixed(2)}, p.y); g = uHeroWet.z; }
        }
        al *= clamp(g, 0., 1.) * step(h2 * .5, g);
        vec4 mv = viewMatrix * vec4(p, 1.);
        vec3 vv = (viewMatrix * vec4(vel, 0.)).xyz; vec2 axis = length(vv.xy) > .001 ? normalize(vv.xy) : vec2(0., 1.); vec2 side = vec2(axis.y, -axis.x);
        float L = max(size, len);
        mv.xy += side * position.x * size + axis * position.y * (len > 0. ? L : size);
        if (soft > 1.5) mv = viewMatrix * vec4(p + vec3(position.x, 0., position.y) * size, 1.);
        // drops never smaller than about a pixel, only fainter
        float px = -mv.z * .0011; if (size < px) al *= size / px; 
        if (soft < 1.5) mv.xy += side * position.x * max(px - size, 0.);
        vN = vec3(h1 * 31., h2 * 17., uTime);
        al *= smoothstep(.7, 2.4, -mv.z) * (soft > .5 && soft < 1.5 ? smoothstep(1.2, 4., -mv.z) : 1.);
        // light: the bluish tubes, the coloured strips of the arches, the low sun through the mist
        vec3 lit = vec3(.3, .36, .48);
        float dz = min(abs(p.z - 43.8), abs(p.z - 47.85)); float in_ = step(341., p.x) * step(p.x, 355.);
        lit += vec3(.5, .6, .75) * in_ * (.5 / (.8 + dz * dz * .35 + (p.y - 3.3) * (p.y - 3.3) * .15));
        lit += vec3(.05, .45, 1.) * .7 / (1. + 9. * (p.x - 341.9) * (p.x - 341.9)) + vec3(1., .12, .5) * .75 / (1. + 9. * (p.x - 342.9) * (p.x - 342.9));
        lit += vec3(.08, .6, 1.) * .5 / (1. + 9. * (p.x - 351.55) * (p.x - 351.55)) + vec3(.55, .2, 1.) * .7 / (1. + 9. * (p.x - 352.7) * (p.x - 352.7));
        vec3 view = normalize(p - cameraPosition); lit += vec3(1., .55, .2) * (pow(max(dot(view, uSun), 0.), 6.) * 1.6 + .25 * (1. - in_) + .5 * smoothstep(353.5, 355.5, p.x) + .3 * smoothstep(343., 340.5, p.x));
        vC = vec4(tint * lit, al); vQ = position.xy; vSoft = soft;
        gl_Position = al < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec4 vC; varying float vSoft; varying vec3 vN; ${NOISE}
      void main(){ float d = dot(vQ, vQ); if (d > 1.) discard;
        float a; vec3 c = vC.rgb;
        if (vSoft > 1.5) { float r = sqrt(d), ang = atan(vQ.y, vQ.x), spike = wn(vec3(ang * 5. + vN.x, vN.y, 0.));
          a = smoothstep(.3 + .4 * spike, .55 + .4 * spike, r) * smoothstep(1., .8 + .1 * spike, r) + .2 * (1. - d); }
        else if (vSoft > .5) { float n = wn(vec3(vQ * 2.4 + vN.xy, vN.z * .9)) * .65 + wn(vec3(vQ * 6. + vN.yx, vN.z * 1.7)) * .35; a = (1. - d) * (1. - d) * smoothstep(.25, .8, n) * 1.9; }
        else { a = smoothstep(1., .35, d) * (.55 + .45 * smoothstep(.15, .8, d)); c *= 1. + .9 * smoothstep(.45, 0., length(vQ - vec2(-.3, .35))); }
        a *= vC.a;
        gl_FragColor = vec4(c * a, a * (vSoft > .5 && vSoft < 1.5 ? .7 : .45));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, material); mesh.name = 'wash-spray'; mesh.frustumCulled = false; mesh.renderOrder = 6;
  return { mesh, uniforms, count: g.instanceCount };
}

// ---- the sheets of water out of the nozzles: three crossed leaves per nozzle, streaked, cut off at the car
export function makeFans(U) {
  const P = [], D = [], Q = [], idx = [], r = rng(811), NS = 7, NW = 3;
  let k = 0;
  // and a row of jets from the rail over each pair of brushes
  const over = [347.15, 349.45].flatMap(x => [-1.35, -.45, .45, 1.35].map(z => ({ p: [x, Y + 3.12, MID + z], d: [0, -1, z * -.12], arch: 2 })));
  for (const n of [...NOZZLES, ...over]) {
    const d = new THREE.Vector3(...n.d).normalize(), u = new THREE.Vector3(1, 0, 0).cross(d).normalize();
    const len = n.arch === 1 || n.arch === 4 ? 1.35 : 2.1;
    const rail = n.arch === 2;
    for (const turn of [rail ? 1.57 + [-.4, .4][k++ % 2] : [-.7, 0, .7, 0][k++ % 4]]) {   // one leaf each, turned in turn: together they read as cones from every side
      const w = u.clone().applyAxisAngle(d, turn), seed = r() * 40, base = P.length / 3;
      for (let i = 0; i <= NS; i++) for (let j = 0; j <= NW; j++) { const s = i / NS, q = j / NW * 2 - 1;
        const p = new THREE.Vector3(...n.p).addScaledVector(d, s * len).addScaledVector(w, q * (.015 + s * len * .4)); p.y -= s * s * len * .18;
        P.push(...p.toArray()); D.push(s, q, seed, n.arch); Q.push(len, rail ? 1.7 : turn ? .7 : 1); }
      for (let i = 0; i < NS; i++) for (let j = 0; j < NW; j++) { const a = base + i * (NW + 1) + j; idx.push(a, a + 1, a + NW + 1, a + 1, a + NW + 2, a + NW + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(D, 4)); g.setAttribute('aL', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(idx);
  const material = new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec4 aF; attribute vec2 aL; uniform float uOn[8]; varying vec4 vF; varying vec3 vL, vW; ${CARFN}
      void main(){ vF = aF; vW = position;
        float on = uOn[int(aF.w + .5)]; vec2 c = carAt(vW.x); float dry = c.x > .05 && vW.y < c.x + .04 && abs(vW.z - ${MID}) < c.y + .03 ? 0. : 1.;   // stops at the body
        float d = length(vW - cameraPosition);
        vL = vec3(aL.x, aL.y * on * dry * (.3 + .7 * smoothstep(1., 4.5, d)) * (.35 + .65 * seeThrough(vW)), 0.);
        // off, or right against the lens: not drawn at all
        gl_Position = on < .02 || d < 1.1 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: /* glsl */`
      uniform float uTime; varying vec4 vF; varying vec3 vL, vW; ${NOISE}
      void main(){
        int k = int(vF.w + .5); float s = vF.x, q = vF.y;
        float a = (1. - s * s) * smoothstep(1., .35, abs(q)) * vL.y; if (a < .02) discard;
        float run = s * vL.x * 2.6 - uTime * 11.;
        float st = wn(vec3(q * (3. + s * 9.) + vF.z, run, vF.z)), fine = wn(vec3(q * (10. + s * 26.) + vF.z, run * 2.3, 3.));
                a *= .65 * smoothstep(.48, .86, st) + .5 * smoothstep(.62, .92, fine) * smoothstep(.1, .6, s);
        a *= .36 * smoothstep(.0, .06, s);
        vec3 tint = vec3(.86, .93, 1.);
        if (k == 1) tint = mix(vec3(1., .66, .82), vec3(.66, .86, 1.), step(.5, fract(vF.z * 3.3)));
        if (k == 4) tint = vec3(.82, .7, 1.);
        vec3 lit = vec3(.46, .56, .72) + vec3(.05, .45, 1.) * .5 / (1. + 9. * pow(vW.x - 341.9, 2.)) + vec3(1., .12, .5) * .5 / (1. + 9. * pow(vW.x - 342.9, 2.)) + vec3(.55, .2, 1.) * .5 / (1. + 9. * pow(vW.x - 352.7, 2.))
          + vec3(1., .6, .3) * (.45 * smoothstep(353.5, 355.5, vW.x) + .3 * smoothstep(343., 340.5, vW.x));
        gl_FragColor = vec4(tint * lit * a, a * .62);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, material); mesh.name = 'wash-fans'; mesh.renderOrder = 5;
  return { mesh };
}

// ---- the floor inside: wet grooved concrete, foam drifting to the grate, ripples, mirrored lamps, arches and cars
export function makeFloor(U) {
  const g = new THREE.PlaneGeometry(X1 - X0 + 1.3, Z1 - Z0 - .2, 1, 1).rotateX(-Math.PI / 2).translate((X0 + X1) / 2, Y + .011, (Z0 + Z1) / 2);
  const m = new THREE.MeshStandardMaterial({ color: 0x7c7a74, roughness: .3, metalness: 0 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform float uTime, uOn[8]; uniform vec4 uCars[2]; float fH, fW, fFoam;` + NOISE + REFL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 p = vW; vec2 q = p.xz; float n = wn(vec3(q * 1.3, 0.)), n2 = wn(vec3(q * 6., 2.)), n3 = wn(vec3(q * 34., 5.));
          float groove = smoothstep(.42, .5, abs(fract(q.x * 6.) - .5)) * step(.55, abs(q.y - 45.8));
          float joint = smoothstep(.485, .497, abs(fract(q.x / 2.4) - .5));
          diffuseColor.rgb *= .72 + .34 * n * n2 + .22 * n3; diffuseColor.rgb *= 1. - .35 * groove - .5 * joint;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.14, .11, .08), smoothstep(.55, .8, wn(vec3(q * 2.2, 9.))) * .5);
          // water runs to the grate and lies in shallow sheets
          float dz = q.y - 45.8, flow = wn(vec3(q.x * 3.5 + uTime * .15, abs(dz) * 2.2 + uTime * .9, 1.));
          float pud = smoothstep(.42, .62, n + .25 * flow - .12 * smoothstep(1.2, 2.2, abs(dz)));
          fW = pud;
          float act = 0.; act += uOn[0] * smoothstep(1.6, .2, abs(q.x - 341.9)); act += uOn[1] * smoothstep(2.2, .2, abs(q.x - 343.3)); act += uOn[2] * smoothstep(3.5, 1., abs(q.x - 348.3)); act += uOn[3] * smoothstep(1.6, .2, abs(q.x - 351.5)); act += uOn[4] * smoothstep(1.6, .2, abs(q.x - 352.7));
          vec3 fq = vec3(q.x * 4. + uTime * .08, q.y * 4. + sign(dz) * uTime * .35, 3.);
          float lumps = wn(fq) * .65 + wn(fq * 2.7) * .35, bub = wn(fq * 11.);
          float raft = smoothstep(.52, .86, lumps + .14 * smoothstep(1.4, 2.2, abs(dz)) + .1 * min(uOn[1] * smoothstep(3., 0., abs(q.x - 344.)) + uOn[2] * smoothstep(4., 1., abs(q.x - 348.)), 1.));
          vec2 bc = q * 55.; float cellb = length(fract(bc) - .5 - (vec2(wh(vec3(floor(bc), 1.)), wh(vec3(floor(bc), 2.))) - .5) * .4);
          fFoam = raft * smoothstep(.25, .75, raft * .8 + bub * .6) * (.55 + .45 * smoothstep(.2, .45, cellb));
          diffuseColor.rgb *= mix(1., .48, .5 + .5 * pud);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66, .7, .76), fFoam * .62 * (.6 + .6 * wn(vec3(q.x * 14., q.y * 3.5, 1.))));
          // rings where drops fall, ripples where the fans hit
          vec2 cell = floor(q * 3.2), c = fract(q * 3.2) - .5 - (vec2(wh(vec3(cell, 1.)), wh(vec3(cell, 2.))) - .5) * .5;
          float ph = fract(uTime * (.8 + wh(vec3(cell, 3.))) + wh(vec3(cell, 4.))), d = length(c), ring = sin((d - ph * .5) * 46.) * smoothstep(.07, 0., abs(d - ph * .5)) * (1. - ph);
          float rip = wn(vec3(q * 7. + vec2(uTime * 1.3, sign(dz) * uTime * 2.), uTime)) - .5;
          fH = (groove * -.003 + n3 * .0018) * (1. - pud) + ring * .0035 * (pud + act * .5) + rip * (.0022 + .006 * min(act, 1.)) + fFoam * (.006 + .008 * bub);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.22, .03, fW), .72, fFoam);')
      .replace('#include <normal_fragment_maps>', `
      { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float hx = dFdx(fH), hy = dFdy(fH);
        vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); if (abs(det) > 1e-10) normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 V = normalize(vW - cameraPosition), wnr = normalize((vec4(normal, 0.) * viewMatrix).xyz), R = reflect(V, wnr);
          float F = .03 + .97 * pow(1. - clamp(dot(-V, wnr), 0., 1.), 4.), k = mix(.25, 1., fW) * (1. - fFoam);
          vec3 refl = washRefl(vW, R);
          for (int i = 0; i < 2; i++) { vec4 c = uCars[i]; if (c.w < .5) continue;   // the body standing over the water
            vec3 lo = vec3(c.x - c.y, .45, 44.95), hi = vec3(c.x + c.y, 1.35, 46.65), a = (lo - vW) / R, b = (hi - vW) / R, mn = min(a, b), mx = max(a, b);
            float t0 = max(max(mn.x, mn.y), mn.z), t1 = min(min(mx.x, mx.y), mx.z); if (t1 > max(t0, 0.)) refl = mix(vec3(.025, .028, .035), vec3(.2, .2, .22), smoothstep(.45, 1.3, vW.y + R.y * t0)); }
          totalEmissiveRadiance += refl * (F * .85 + .05) * k;
          float d = min(abs(vW.z - 43.9), abs(vW.z - 47.75)); totalEmissiveRadiance += diffuseColor.rgb * vec3(.55, .66, .8) * (.6 / (1. + d * d * .5));
          float contact = 0.; for (int i = 0; i < 2; i++) { vec4 c = uCars[i]; if (c.w < .5) continue; vec2 e = max(abs(vW.xz - vec2(c.x, 45.8)) - vec2(c.y - .35, .62), 0.); contact = max(contact, 1. - smoothstep(0., .55, length(e))); }
          diffuseColor.rgb *= 1. - .6 * contact; totalEmissiveRadiance *= 1. - .5 * contact; }`);
  };
  m.customProgramCacheKey = () => 'wash-floor';
  const mesh = new THREE.Mesh(g, m); mesh.name = 'wash-floor'; mesh.receiveShadow = true; return mesh;
}

// ---- outside the mouths: a darkening wet film and the tyre tracks of washed cars, drying
export const TRACKS = 700;
export function makeApron(U) {
  const pos = [], info = [], idx = [];
  const quad = (pts, a) => { const b = pos.length / 3; for (const p of pts) { pos.push(p[0], Y + .013, p[1]); info.push(...a(p)); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  quad([[X1 + .64, 48.9], [360.6, 48.9], [360.6, 42.6], [X1 + .64, 42.6]], p => [0, p[0] - X1, p[1] - MID, -1e6]);
  quad([[338.9, 48.4], [X0 - .64, 48.4], [X0 - .64, 43.3], [338.9, 43.3]], p => [0, X0 - p[0] + 1.6, p[1] - MID, -1e6]);
  const first = pos.length / 3;
  for (let i = 0; i < TRACKS; i++) { const b = pos.length / 3; for (let k = 0; k < 4; k++) { pos.push(0, -5, 0); info.push(1, 0, k % 2, -1e6); } idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aI', new THREE.Float32BufferAttribute(info, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
  const material = new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 aI; varying vec4 vI; varying vec3 vW; void main(){ vI = aI; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      uniform float uTime; varying vec4 vI; varying vec3 vW; ${NOISE}
      void main(){
        float w; 
        if (vI.x < .5) { float e = wn(vec3(vW.xz * 1.6, 0.)) + .5 * wn(vec3(vW.xz * 5., 1.)); w = smoothstep(.0, .5, 1.25 - vI.y * .24 - abs(vI.z) * .28 + (e - .75) * 1.4) * smoothstep(2.9, 2.2, abs(vI.z)) * smoothstep(5.6, 4.4, vI.y); }
        else { float age = uTime - vI.w; float tread = .75 + .25 * step(.35, fract(vI.y * 9. + abs(vI.z - .5) * 2.4));
          w = smoothstep(32., 4., age + 14. * wn(vec3(vW.xz * 2.5, 2.))) * smoothstep(0., .18, vI.z) * smoothstep(1., .82, vI.z) * tread * .85; }
        if (w < .004) discard;
        vec3 V = normalize(vW - cameraPosition); float F = pow(1. - clamp(-V.y, 0., 1.), 4.);
        float rip = wn(vec3(vW.xz * 6. + vec2(uTime * .5, 0.), uTime * .4));
        vec3 sky = mix(vec3(.75, .42, .24), vec3(.22, .28, .45), clamp(-V.y * 2.2, 0., 1.)) * (.7 + .6 * rip);
        float a = w * .52; gl_FragColor = vec4(sky * (F * .75 + .015) * w, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, material); mesh.name = 'wash-apron'; mesh.frustumCulled = false; mesh.renderOrder = 1;
  let head = 0; const last = new Map();
  const P = g.attributes.position, I = g.attributes.aI;
  // lay a piece of one wheel's track from where it last was
  const track = (key, x, z, time, along) => {
    const l = last.get(key); if (!l) { last.set(key, { x, z, s: 0 }); return; }
    const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d < .25) return; if (d > 1.2) { l.x = x; l.z = z; return; }
    const nx = -dz / d * .11, nz = dx / d * .11, o = first + (head++ % TRACKS) * 4, s = l.s + d;
    const V = [[l.x - nx, l.z - nz, l.s, 0], [l.x + nx, l.z + nz, l.s, 1], [x - nx, z - nz, s, 0], [x + nx, z + nz, s, 1]];
    V.forEach((v, k) => { P.setXYZ(o + k, v[0], Y + .014 + (head % 7) * .0001, v[1]); I.setXYZW(o + k, 1, v[2], v[3], time); });
    P.needsUpdate = I.needsUpdate = true; l.x = x; l.z = z; l.s = s;
  };
  return { mesh, track, forget: k => last.delete(k) };
}
