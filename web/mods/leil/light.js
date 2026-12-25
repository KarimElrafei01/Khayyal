// Puts the hour onto the scene: sun or moon, sky, haze, ambient, the lamp map, lit windows, lamps, car lights, reflections.
// No new lights and nothing recompiles while time runs: everything is uniforms. At golden hour the city is left exactly as it was built.
import * as THREE from 'three';
import { makePlaces } from './places.js';

export function makeLight(ctx, T, clock) {
  const { S, R, st, city } = ctx, K = T.K, V = () => new THREE.Vector3(), C = x => new THREE.Color(x);
  const dirs = S.children.filter(o => o.isDirectionalLight), sun = dirs.find(l => l.castShadow), fills = dirs.filter(l => l !== sun), fill0 = fills.map(l => l.intensity);
  const gold = { dir: V().copy(sun.userData.o).normalize(), o: sun.userData.o.clone() };
  const look = {}, dir = V(), right = V(), up = V(), skyDir = V(), moonDir = V(), UP = V().set(0, 1, 0);
  // ---- shared by the patched shaders
  const khDim = { value: V().set(1, 1, 1) }, khS1 = { value: V() }, khS2 = { value: V() }, khS3 = { value: V() }, khGlow = { value: V() }, khWin = { value: 0 };
  const seen = new WeakSet(), sunU = new Map(), fogU = new Map(), basics = [], signs = [], halos = [];

  // ---- patches for materials that are already there (none of them is edited on disk)
  const rep = (s, a, b, key) => { if (!s.includes(a)) { console.warn('time: shader changed, night patch left out: ' + key); return s; } return s.replace(a, () => b); };
  const collect = u => { for (const n of ['uSun', 'uSunW']) if (u[n]?.value?.isVector3 && !sunU.has(u[n])) sunU.set(u[n], u[n].value.clone()); for (const n of ['uHaze', 'uFog', 'uHz']) if (u[n]?.value?.isColor && !fogU.has(u[n])) fogU.set(u[n], u[n].value.clone()); };
  function inject(sh, key) {
    let f = sh.fragmentShader;
    if (key.startsWith('glassroom')) f = rep(f, '// sky glint across unlit panes', `// after dark more rooms switch on, each at its own moment and in its own colour
          if (khK[0].y > 0.) { float h1 = fract(hsh*17.31 + .13), h2 = fract(hsh*91.7 + .7); float on_ = step(h1, khK[0].y*.6) * (1. - em);
            vec3 wc_ = h2 < .55 ? vec3(1.,.56,.2) : h2 < .76 ? vec3(1.,.8,.52) : h2 < .9 ? vec3(.5,.74,1.) : vec3(.42,.95,.55);
            totalEmissiveRadiance += wc_ * on_ * room * (.35 + .5*fract(h1*37.)); }
          // sky glint across unlit panes`, key).replace('totalEmissiveRadiance += vec3(.5,.56,.64) * st * .07', 'totalEmissiveRadiance += vec3(.5,.56,.64) * st * .07 * (1. - khK[0].x*.85)');
    else if (key === 'farwall') {
      f = rep(f, 'float lit = step(h, vFQ.y);', 'float lit = step(h, vFQ.y + khK[0].y*.42);', key);
      f = rep(f, 'gLit += w * lit * (1. - shut) * vec3(1.25,.72,.3) * (.6 + .6*fh(id + 9.));', `vec3 wc_ = vec3(1.25,.72,.3); if (khK[0].y > 0.) { float h2 = fh(id + 21.); wc_ = h2 < .55 ? wc_ : h2 < .76 ? vec3(1.2,1.,.66) : h2 < .9 ? vec3(.6,.9,1.25) : vec3(.5,1.15,.66); }
              gLit += w * lit * (1. - shut) * wc_ * (.6 + .6*fh(id + 9.));`, key);
      f = rep(f, 'totalEmissiveRadiance += gLit;', 'totalEmissiveRadiance += gLit * (1. + khK[0].x * .25);', key);
    } else if (key === 'st-solid') f = rep(f, 'totalEmissiveRadiance = diffuseColor.rgb * 2.;', 'totalEmissiveRadiance = diffuseColor.rgb * 2. * khK[1].w;', key);
    else if (key === 'station') f = rep(f, 'totalEmissiveRadiance += stGlow;', 'totalEmissiveRadiance += stGlow * (1. + khK[0].x * .9);', key);
    else if (key === 'newcairo') {
      f = rep(f, 'c *= mix(vec3(1.18,.92,.64)', 'if (khWin > 0. && home > .5 && id <= .5 && fract(id*13.7 + id2*3.1) < khWin*.7) lit = .75;\n  c *= mix(vec3(1.18,.92,.64)', key);
      f = rep(f, 'totalEmissiveRadiance += ncGlow;', 'totalEmissiveRadiance += ncGlow * (1. + khK[0].x * .9);', key);
      sh.uniforms.khWin = khWin; f = 'uniform float khWin;\n' + f; // (the glass is a function declared above three's own uniforms)
    } else if (key === 'flyover-struct') f = rep(f, 'totalEmissiveRadiance += fGlow;', 'totalEmissiveRadiance += fGlow * khK[1].w;', key);
    else if (key === 'flyover-print') f = rep(f, 'fan * (1.15 - .5 * vL.y);', 'fan * (1.15 - .5 * vL.y); totalEmissiveRadiance *= 1. + khK[0].x * 1.2;', key);
    else if (key.startsWith('st-farbank')) {
      sh.uniforms.khK = { value: K }; sh.uniforms.khDim = khDim;
      f = 'uniform vec4 khK[4]; uniform vec3 khDim;\n' + rep(f, '#include <opaque_fragment>', `if (khK[0].w > .5) { float bright_ = step(1.6, vColor.r); outgoingLight *= mix(khDim * .8, vec3(1.), bright_ * khK[0].x);
          if (vWin.z > 0. && vWin.y > 0.) { vec2 c_ = floor(vWin.xy), q_ = fract(vWin.xy), w_ = fwidth(vWin.xy); float h_ = fract(sin(dot(c_, vec2(127.1, 311.7))) * 43758.5);
            float a_ = (smoothstep(.22 - w_.x, .22 + w_.x, q_.x) - smoothstep(.68 - w_.x, .68 + w_.x, q_.x)) * (smoothstep(.2 - w_.y, .2 + w_.y, q_.y) - smoothstep(.68 - w_.y, .68 + w_.y, q_.y));
            if (h_ < .3 * khK[0].y) outgoingLight = mix(outgoingLight, mix(vec3(1.3,.72,.3), vec3(.55,.75,1.05), step(.8, fract(h_*53.))) * (.45 + .55*fract(h_*19.)), a_ * min(1., vWin.z + .3)); } }
        #include <opaque_fragment>`, key);
    }
    // him: a cool rim and his suit's blue lines alight after dark, so he does not vanish into the night
    if (key.startsWith('k-')) f = rep(f, '#include <opaque_fragment>', `if (khK[0].x > 0.) { float fr_ = pow(1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.), 2.4);
        float line_ = clamp((diffuseColor.b - diffuseColor.r * 1.6 - .05) * 6., 0., 1.);
        outgoingLight += khK[0].x * (vec3(.13, .21, .40) * fr_ + vec3(.012, .36, .44) * line_); }
      #include <opaque_fragment>`, key);
    // the pale paving of New Cairo is turned down after dark
    if (key === 'newcairo') f = rep(f, '#include <opaque_fragment>', `outgoingLight *= 1. - khK[0].x * .45 * smoothstep(.06, .24, dot(diffuseColor.rgb, vec3(.3, .6, .1))) * step(.9, dot(normal, viewMatrix[1].xyz));
      #include <opaque_fragment>`, key);
    // cars: tail lamps of every running car glow red after dark
    if (f.includes('totalEmissiveRadiance += e; }')) f = f.replace('totalEmissiveRadiance += e; }', 'if (khK[0].x > 0. && L > 1.5 && L < 2.5) e += vec3(1., .02, .008) * khK[0].x * clamp(vSt.y * 2., 0., 1.) * .9;\n totalEmissiveRadiance += e; }');
    sh.fragmentShader = f;
  }
  const RIVER = [['col = mix(col, foamC,', 'col = mix(col, foamC*khDim,'], ['vec3 refl = sky;', 'vec3 refl = sky;'],
    ['refl = mix(sky, m.rgb / max(m.a, .001), m.a * uMirror);', 'vec3 m_ = m.rgb / max(m.a, .001); m_ *= mix(khDim, vec3(1.), smoothstep(.8, 2., max(m_.r, max(m_.g, m_.b)))); refl = mix(sky, m_, m.a * uMirror);'],
    ['vec3 sky = mix(uHz*1.05, vec3(.60,.30,.22), smoothstep(.0,.2,y)); sky = mix(sky, vec3(.20,.22,.38), smoothstep(.12,.55,y)); sky = mix(sky, vec3(.07,.10,.24), smoothstep(.45,1.,y));', 'vec3 sky = mix(uHz*1.05, khS1, smoothstep(.0,.2,y)); sky = mix(sky, khS2, smoothstep(.12,.55,y)); sky = mix(sky, khS3, smoothstep(.45,1.,y));'],
    ['sky += vec3(1.,.52,.18)*', 'sky += khGlow*'], ['col = mix(col, uHz, smoothstep(55., 320., dist)*.93);', 'col = mix(col, uHz, smoothstep(55., 320., dist)*.93);']];
  const DIM = /^(fountain|wash-(fans|spray|apron)|nc-spray|food-air|mart-glass)/;
  function shaderMat(o, m) {
    collect(m.uniforms);
    const name = o.name || o.parent?.name || '';
    if (name === 'street-water') { Object.assign(m.uniforms, { khDim, khS1, khS2, khS3, khGlow }); let f = m.fragmentShader; for (const [a, b] of RIVER) f = rep(f, a, b, name);
      f = f.replace(/(body \*= \(\.68[^\n]*)/, '$1\n  body *= khDim;'); m.fragmentShader = 'uniform vec3 khDim, khS1, khS2, khS3, khGlow;\n' + f; m.needsUpdate = true; }
    else if (DIM.test(name)) { m.uniforms.khDim = khDim; const f = m.fragmentShader, i = f.lastIndexOf('}'); m.fragmentShader = 'uniform vec3 khDim;\n' + f.slice(0, i) + ' gl_FragColor.rgb *= khDim;\n' + f.slice(i); m.needsUpdate = true; }
  }
  function material(o, m) {
    seen.add(m);
    if (m.isShaderMaterial) { if (m.uniforms) shaderMat(o, m); return; }
    if (m.isPointsMaterial) { if (o.name === 'street-halos') halos.push({ m, o: m.opacity }); return; }
    if (m.isSpriteMaterial || m.isLineBasicMaterial) return;
    const own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey'), key = String(m.customProgramCacheKey()), before = m.onBeforeCompile;
    if (before !== THREE.Material.prototype.onBeforeCompile) {
      if (!own) m.customProgramCacheKey = () => key;
      m.onBeforeCompile = (sh, r) => { before.call(m, sh, r); collect(sh.uniforms); inject(sh, key); };
    }
    if (key.startsWith('signcore')) signs.push({ m, e: m.emissiveIntensity });
    if (m.isMeshBasicMaterial) { const n = o.name || ''; const k = n === 'b_glow' ? 'glow' : n === 'b_gbox' ? 'dim' : null; if (k) basics.push({ m, k, c: m.color.clone() }); }
  }
  function scan() { S.traverse(o => { const a = o.material; if (!a) return; if (Array.isArray(a)) { for (const m of a) if (!seen.has(m)) material(o, m); } else if (!seen.has(a)) material(o, a); }); }

  // ---- the sky: the same clouds and sun as city.js draws at golden hour, with the colours free, plus moon, stars and the city's own glow
  let dome = null; S.traverse(o => { if (!dome && o.material?.uniforms?.hz && o.material.uniforms.sun) dome = o; });
  const goldSky = dome?.material, su = { sun: { value: V() }, moon: { value: V() }, hz: { value: C(0) }, s1: khS1, s2: khS2, s3: khS3, glow: khGlow, disc: { value: V() }, ca: { value: V() }, cb: { value: V() }, uNight: { value: 0 }, uStars: { value: 0 } };
  const sky = goldSky && new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: su, vertexShader: goldSky.vertexShader,
    fragmentShader: rep(rep(rep(goldSky.fragmentShader, 'uniform vec3 sun, hz;', 'uniform vec3 sun, hz, moon, s1, s2, s3, glow, disc, ca, cb; uniform float uNight, uStars;', 'sky'),
      'vec3 c = mix(hz, vec3(.60, .30, .22), smoothstep(.0, .22, y)); c = mix(c, vec3(.20, .22, .38), smoothstep(.12, .55, y)); c = mix(c, vec3(.07, .10, .24), smoothstep(.45, 1., y)); c += vec3(1., .52, .18) * (pow(s, 5.) * .28 + pow(s, 40.) * .8) + vec3(1., .78, .45) * pow(s, 900.) * 9.;',
      `vec3 c = mix(hz, s1, smoothstep(.0, .22, y)); c = mix(c, s2, smoothstep(.12, .55, y)); c = mix(c, s3, smoothstep(.45, 1., y)); c += glow * (pow(s, 5.) * .28 + pow(s, 40.) * .8) + disc * pow(s, 900.) * 9.;
  if (uStars > 0.) { vec3 g = d * 190.; vec3 i = floor(g); float r = fract(sin(dot(i, vec3(12.9898, 78.233, 37.719))) * 43758.5453); if (r > .9965) { vec3 o = fract(g) - .5; c += vec3(.8, .86, 1.) * smoothstep(.34, .0, length(o)) * (.35 + 2.2 * fract(r * 71.)) * uStars * smoothstep(.06, .4, y); } }`, 'sky'),
      'c = mix(c, mix(vec3(.42, .24, .26), vec3(1.25, .62, .30), pow(s, 2.)), k);', `c = mix(c, mix(ca, cb, pow(s, 2.)), k);
  if (uNight > 0.) { // the moon with its seas, and the orange the city throws up into the haze
    float a = acos(clamp(dot(d, moon), -1., 1.)); float md = 1. - smoothstep(.0165, .0185, a); if (md > 0.) { vec3 q3 = (d - moon) * 130.; float seas = n(q3.xy * .9 + 3.) * .6 + n(q3.yz * 2.2) * .4; c = mix(c, vec3(1.5, 1.45, 1.3) * (.62 + .55 * seas), md * uNight * (1. - k * .6)); }
    c += vec3(.10, .11, .16) * exp(-a * 16.) * uNight + vec3(.085, .040, .014) * exp(-y * 9.) * uNight; }`, 'sky') });
  if (sky) { const probe = new THREE.Mesh(dome.geometry, sky); R.compile(probe, ctx.cam, S); }

  const places = makePlaces(ctx);

  // ---- the lamp map: every street lamp and lit shop front, seen from above (red green blue = light, alpha = height of the floor it stands on)
  let mapN = -1, mapAt = -9;
  function buildMap() {
    const L = city.parts.street?.lampPositions || [], shops = city.parts.buildings?.signLights || [], extra = globalThis.KH_LAMPS_EXTRA || [], n = L.length + shops.length * 10000 + extra.length * 1e8; if (n === mapN) return; mapN = n;
    const { x0, z0, w, h } = T.MAP, rgb = new Float32Array(w * h * 3), hi = new Float32Array(w * h), we = new Float32Array(w * h);
    const splat = (x, z, rad, cr, cg, cb, base) => { for (let j = Math.max(0, Math.floor(z - z0 - rad)); j <= Math.min(h - 1, Math.ceil(z - z0 + rad)); j++) for (let i = Math.max(0, Math.floor(x - x0 - rad)); i <= Math.min(w - 1, Math.ceil(x - x0 + rad)); i++) {
      const d = Math.hypot(i + .5 + x0 - x, j + .5 + z0 - z) / rad; if (d >= 1) continue; const k = (1 - d * d) ** 2 * (.55 + .45 / (1 + d * d * 14)), p = j * w + i; rgb[p * 3] += cr * k; rgb[p * 3 + 1] += cg * k; rgb[p * 3 + 2] += cb * k; hi[p] += base * k; we[p] += k; } };
    for (const l of L) { const deck = l.y > 12, led = l.x > 181, base = Math.max(0, l.y - (deck ? 10 : l.y > 5.5 ? 6.2 : 4.6)); if (deck) splat(l.x, l.z, 17, .95, .56, .22, base); else if (led) splat(l.x, l.z, 11, .40, .46, .58, base); else splat(l.x, l.z, 12, .95, .56, .22, base); }
    const c = C(0); for (const s of shops) { c.set(s.color || '#ffb060'); const k = .42 * (s.w || 1), m = Math.max(c.r, c.g, c.b, .01); splat(s.x, s.z, 5.5, k * (.55 + .45 * c.r / m), k * (.36 + .4 * c.g / m), k * (.2 + .4 * c.b / m), 0); }
    for (const l of places.lamps) splat(...l);
    for (const l of extra) splat(...l);
    const D = T.lampData; for (let p = 0, q = 0; p < w * h; p++, q += 4) { D[q] = Math.min(255, rgb[p * 3] * 255); D[q + 1] = Math.min(255, rgb[p * 3 + 1] * 255); D[q + 2] = Math.min(255, rgb[p * 3 + 2] * 255); D[q + 3] = we[p] ? Math.min(255, hi[p] / we[p] / 20 * 255) : 0; }
    T.lampMap.needsUpdate = true;
  }

  // ---- headlight beams on the road: a drawn cone in front of each running car (the lamps themselves glow through cars.night)
  const cars = city.parts.cars, BEAMS = 24;
  const beam = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec2 v; void main() { v = vec2(uv.x * 2. - 1., 1. - uv.y); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float k; varying vec2 v; void main() { float w = .22 + .78 * v.y, x = abs(v.x) / w; float two = exp(-pow((abs(v.x) / w - .42) * 2.6, 2.)); float a = smoothstep(1., .25, x) * smoothstep(0., .07, v.y) * pow(1. - v.y, 1.6) * (.6 + .6 * two); gl_FragColor = vec4(vec3(1., .86, .62) * a * k, 1.); }' }), BEAMS);
  beam.frustumCulled = false; beam.name = 'headlight-beams'; beam.renderOrder = 2; R.compile(beam, ctx.cam, S); beam.visible = false; S.add(beam);
  const SPILL = 40, spill = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { k: { value: 0 } },
    vertexShader: beam.material.vertexShader.replace('v = vec2(uv.x * 2. - 1., 1. - uv.y)', 'v = uv * 2. - 1.'), fragmentShader: 'uniform float k; varying vec2 v; void main() { float a = max(0., 1. - length(v)); gl_FragColor = vec4(vec3(1., .74, .42) * a * a * k, 1.); }' }), SPILL);
  spill.frustumCulled = false; spill.name = 'van-spill'; spill.renderOrder = 2; R.compile(spill, ctx.cam, S); spill.visible = false; S.add(spill);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), SC = V(), E = new THREE.Euler(0, 0, 0, 'YXZ');
  function beams(night) {
    let n = 0; const moving = cars?.sim?.cars?.length || 0;
    if (night > .25 && cars?.dynamic) for (let i = 0; i < moving && n < BEAMS; i++) { const d = cars.dynamic[i]; if (!d.h || Math.hypot(d.x - st.x, d.z - st.z) > 75) continue;
      E.set(0, d.yaw, 0); Q.setFromEuler(E); P.set(d.x + Math.sin(d.yaw) * (d.hz - .15), (d.y || 0) + .035, d.z + Math.cos(d.yaw) * (d.hz - .15)); SC.set(5.4, 1, 11); beam.setMatrixAt(n++, M.compose(P, Q, SC)); }
    let c = 0;
    if (night > .25) for (const v of globalThis.KH_MAW2AF?.sim?.vans || []) { if (Math.hypot(v.x - st.x, v.z - st.z) > 75) continue;
      if (v.path && n < BEAMS) { E.set(0, v.yaw, 0); Q.setFromEuler(E); P.set(v.x + Math.sin(v.yaw) * (v.spec.hz - .15), .04, v.z + Math.cos(v.yaw) * (v.spec.hz - .15)); SC.set(4.6, 1, 9); beam.setMatrixAt(n++, M.compose(P, Q, SC)); }
      if (c < SPILL && (v.door > .2 || v.n > 0 || v.driver)) { E.set(0, v.yaw, 0); Q.setFromEuler(E); P.set(v.x, .03, v.z); SC.set(v.spec.hx * 2 + 2.6, 1, v.spec.hz * 1.7); spill.setMatrixAt(c++, M.compose(P, Q, SC)); } }
    spill.count = c; spill.visible = c > 0; spill.material.uniforms.k.value = .16 * night; if (c) spill.instanceMatrix.needsUpdate = true;
    beam.count = n; beam.visible = n > 0; beam.material.uniforms.k.value = .17 * Math.min(1, (night - .25) * 2); if (n) beam.instanceMatrix.needsUpdate = true;
  }

  // ---- everything that only changes with the hour
  let last = NaN, golden = true, frame = 0;
  function apply() {
    const h = clock.hour, isG = T.isGolden(h); T.lookAt(h, look); clock.night = look.night;
    last = h; golden = isG;
    sun.color.copy(look.sun); sun.intensity = look.sunI; fills.forEach((l, i) => l.intensity = fill0[i] * look.fill);
    const hemi = city.hemi; hemi.color.copy(look.hs).multiplyScalar(look.hk); hemi.groundColor.copy(look.hg).multiplyScalar(look.hk); // (intensity is left alone: shops raise it indoors)
    S.environmentIntensity = look.envI; S.fog.color.copy(look.fog); S.fog.near = look.near; S.fog.far = look.far; S.background.copy(look.fog); R.toneMappingExposure = look.exp;
    T.dirOf(Math.round(look.az / .4) * .4, Math.round(look.el / .25) * .25, skyDir); dir.copy(skyDir); if (dir.y < .12) { dir.y = .12; dir.normalize(); }
    K[0] = look.night; K[1] = look.win; K[2] = look.lamp * 2.6; K[3] = isG ? 0 : 1; K[4] = look.tint[0]; K[5] = look.tint[1]; K[6] = look.tint[2]; K[7] = look.emk; K[12] = look.dim[0]; K[13] = look.dim[1]; K[14] = look.dim[2];
    khWin.value = look.win; khDim.value.fromArray(look.dim); khS1.value.fromArray(look.s1); khS2.value.fromArray(look.s2); khS3.value.fromArray(look.s3); khGlow.value.fromArray(look.glow);
    for (const [u, o] of sunU) u.value.copy(isG ? o : dir); for (const [u, o] of fogU) u.value.copy(isG ? o : look.fog);
    for (const s of signs) s.m.emissiveIntensity = s.e * (1 + look.night * .9);
    for (const b of basics) { if (b.k === 'glow') b.m.color.copy(b.c).multiplyScalar(1 + look.night * .2); else b.m.color.copy(b.c).multiply({ r: look.dim[0], g: look.dim[1], b: look.dim[2] }); }
    for (const p of halos) p.m.opacity = isG ? p.o : Math.min(1, p.o * Math.max(0, look.emk - .3) / .7 * (1 + look.night * .25));
    if (cars) cars.night = look.night;
    if (sky) { dome.material = isG ? goldSky : sky; const moonNow = look.moon; if (moonNow) moonDir.copy(skyDir); else T.dirOf(122, 44, moonDir);
      su.sun.value.copy(skyDir); su.moon.value.copy(moonDir); su.hz.value.copy(look.fog); su.disc.value.fromArray(look.disc); su.ca.value.fromArray(look.ca); su.cb.value.fromArray(look.cb); su.uNight.value = look.night; su.uStars.value = look.stars; }
  }
  // the sun has moved: aim the shadow camera along it and keep it on whole texels, as game.js does for the golden sun
  function aim() {
    if (golden) { sun.userData.o.copy(gold.o); return; } // game.js has already placed it
    sun.userData.o.copy(dir).multiplyScalar(70);
    const tg = sun.target.position.set(st.x, st.base + st.y * .6 + .8, st.z), tx = 52 / sun.shadow.mapSize.x * (window.SHC ? 118 : 1);
    right.crossVectors(UP, dir).normalize(); up.crossVectors(dir, right);
    tg.addScaledVector(dir, -tg.dot(dir)); const a = tg.dot(right), b = tg.dot(up); tg.addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(up, Math.round(b / tx) * tx - b);
    sun.position.copy(tg).add(sun.userData.o);
  }
  scan();
  return {
    look, scan,
    draw() {
      if (++frame % 120 === 0) scan();
      if (clock.hour !== last) apply();
      if (look.lamp > 0 && (mapN < 0 || frame - mapAt > 180 || ctx.TEST)) { buildMap(); mapAt = frame; }
      clock.night = look.night; aim(); beams(look.night); places.draw(look);
    },
  };
}
