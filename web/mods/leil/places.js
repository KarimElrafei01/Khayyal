// Two places that had no light after dark: the microbus station (maw2af) and the football yard. The fixtures are drawn here and their
// light goes into the city's lamp map (no real lights). Positions in metres; the yard's poles are agreed with the football mod.
import * as THREE from 'three';

const SODIUM = [1.0, .56, .16], TUBE = [.62, .80, .74], WARM = [1.0, .66, .32], FLOOD = [1.0, .95, .84], Y = .15;

export function makePlaces(ctx) {
  const { S } = ctx, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lamps = [], poles = [], heads = [], tubes = [], bulbs = [], halos = [], wires = [];
  const lamp = (x, z, r, c, k = 1, base = 0) => { k *= x < 0 ? .66 : .78; lamps.push([x, z, r, c[0] * k, c[1] * k, c[2] * k, base]); };
  const halo = (x, y, z, c, size) => halos.push([x, y, z, c, size]);
  // a pole with a lamp head on a short arm, the head tipped towards what it lights
  const post = (x, z, h, tx, tz, color, size, base = 0) => {
    const d = Math.hypot(tx - x, tz - z) || 1, ux = (tx - x) / d, uz = (tz - z) / d, hx = x + ux * .34, hz = z + uz * .34;
    poles.push({ x, y: base + h / 2, z, h }); wires.push([V(x, base + h - .04, z), V(hx, base + h, hz), .022]);
    heads.push({ x: hx, y: base + h, z: hz, yaw: Math.atan2(ux, uz), s: size, c: color }); halo(hx + ux * .08, base + h - .08, hz + uz * .08, color, size * 2.1);
  };

  // ---- maw2af: sodium lamps on the station mast and on poles along the two pavements
  {
    for (const [x, z, tz] of [[-49, 93.0, 102], [-32, 93.0, 103], [-16.5, 93.0, 102], [-45, 132.4, 124], [-27, 132.4, 123], [-13.5, 132.4, 124]]) { post(x, z, 5.4, x, tz, SODIUM, 1); lamp(x, z + (tz - z) * .55, 12.5, SODIUM, .95); }
    heads.push({ x: -11.4, y: 9.4, z: 113.1, yaw: -Math.PI / 2, s: 1.5, c: SODIUM }); halo(-11.55, 9.3, 113.1, SODIUM, 3.4); lamp(-17, 112, 15, SODIUM, .7); lamp(-10.5, 106, 9, SODIUM, .55); lamp(-10.5, 121, 9, SODIUM, .55); lamp(-41, 107, 11, SODIUM, .5); lamp(-24, 121, 11, SODIUM, .5);
    // tubes under the two waiting shelters
    for (const [x0, x1] of [[-50.4, -35.6], [-31.4, -16.6]]) for (let k = 0; k < 3; k++) { const x = x0 + (x1 - x0) * (k + .5) / 3; for (const z of [115.15, 116.85]) tubes.push({ x, y: 2.76, z }); halo(x, 2.68, 116, TUBE, 1.5); lamp(x, 116, 5.6, TUBE, .72); }
    // tea stand and kiosk
    bulbs.push([-56.7, 2.3, 97.6], [-56.7, 2.3, 99.3]); halo(-56.7, 2.28, 98.4, WARM, 1.6); lamp(-56.6, 98.4, 6.5, WARM, .95); lamp(-11.9, 96.3, 5.5, WARM, .85); halo(-11.85, 2.25, 96.3, WARM, 1.2); tubes.push({ x: -11.9, y: 2.36, z: 96.3, yaw: Math.PI / 2, len: 1.1 });
  }
  // ---- the football yard: three floodlights, a bulb string on the north wall and down the passage, window light along the walls
  for (const [x, z, tx, tz] of [[83.5, 82.6, 93, 68], [108.4, 74.6, 99, 67], [96, 84.3, 96, 70]]) post(x, z, 6.2, tx, tz, FLOOD, 1.15, Y);
  lamp(90, 66, 13, FLOOD, .62, Y); lamp(102, 66, 13, FLOOD, .62, Y); lamp(96, 68, 14, FLOOD, .45, Y); lamp(96, 79, 10, FLOOD, .4, Y);
  const string = (a, b, sag, n) => { for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); if (i) wires.push([string.prev, p.clone(), .006]); string.prev = p.clone(); if (i && i < n) bulbs.push([p.x, p.y - .07, p.z]); } };
  string(V(84, 4.1, 84.55), V(96, 4.1, 84.55), .3, 15); string(V(96, 4.1, 84.55), V(108.6, 4.1, 84.55), .3, 15); string(V(72.6, 3.7, 80.6), V(82.8, 3.7, 80.6), .25, 13);
  for (const x of [87, 92, 100, 105]) lamp(x, 83.6, 4.6, WARM, .6, Y); for (const x of [75, 80]) { lamp(x, 79, 5, WARM, .7, Y); halo(x, 3.3, 80.6, WARM, 1.4); }
  for (const x of [87, 93, 99, 105]) halo(x, 3.8, 84.5, WARM, 1.5);

  // the poles are solid (their foot is at y - h / 2)
  for (const p of poles) ctx.city?.solid?.(p.x, p.z, .16, .16, p.y - p.h / 2, p.y + p.h / 2);

  // ---- what is seen
  const group = new THREE.Group(); group.name = 'night-places'; S.add(group);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(0, 0, 0), SC = V(1, 1, 1), UP = V(0, 1, 0), E = new THREE.Euler(0, 0, 0, 'YXZ'), col = new THREE.Color();
  const inst = (geo, mat, list, place, shadow) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => { place(o); m.setMatrixAt(i, M.compose(P, Q, SC)); }); m.computeBoundingSphere(); m.castShadow = false; m.receiveShadow = !!shadow; group.add(m); return m; };
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a4e4c, roughness: .55, metalness: .7 });
  inst(new THREE.CylinderGeometry(.045, .072, 1, 10), steel, poles, o => { P.set(o.x, o.y, o.z); Q.identity(); SC.set(1, o.h, 1); });
  inst(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), steel, wires, ([a, b, r]) => { const d = b.clone().sub(a), l = d.length(); P.copy(a).addScaledVector(d, .5); Q.setFromUnitVectors(UP, d.normalize()); SC.set(r, l, r); });
  // lamp housing: a spun reflector bowl with a rolled rim and a ballast cap, the lit glass inside it
  const prof = [[0, .11], [.045, .11], [.055, .07], [.1, .045], [.165, -.02], [.19, -.075], [.2, -.085], [.182, -.09], [.172, -.08]].map(([r, y]) => new THREE.Vector2(r, y));
  const tip = o => { E.set(-.5, o.yaw, 0); Q.setFromEuler(E); P.set(o.x, o.y, o.z); SC.setScalar(o.s); };
  inst(new THREE.LatheGeometry(prof, 20), new THREE.MeshStandardMaterial({ color: 0x565a58, roughness: .42, metalness: .75, side: THREE.DoubleSide }), heads, tip);
  const lit = [], glow = (geo, list, place, colour, day) => { const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true }); const m = inst(geo, mat, list, place); list.forEach((o, i) => { col.setRGB(...colour(o)); m.setColorAt(i, col); }); lit.push({ mat, day }); return m; };
  glow(new THREE.CircleGeometry(.17, 20).rotateX(Math.PI / 2).translate(0, -.066, 0), heads, tip, o => o.c, .34);
  glow(new THREE.CylinderGeometry(.022, .022, 1, 8).rotateZ(Math.PI / 2), tubes, o => { P.set(o.x, o.y, o.z); E.set(0, o.yaw || 0, 0); Q.setFromEuler(E); SC.set(o.len || 1.25, 1, 1); }, () => TUBE, .5);
  inst(new THREE.BoxGeometry(1, .035, .09), steel, tubes, o => { P.set(o.x, o.y + .035, o.z); E.set(0, o.yaw || 0, 0); Q.setFromEuler(E); SC.set((o.len || 1.25) + .08, 1, 1); });
  glow(new THREE.SphereGeometry(.045, 8, 6).scale(1, 1.3, 1), bulbs, o => { P.set(o[0], o[1], o[2]); Q.identity(); SC.setScalar(1); }, () => WARM, .42);
  // the haze round each lamp
  const hp = new Float32Array(halos.length * 3), hc = new Float32Array(halos.length * 3), hs = new Float32Array(halos.length);
  halos.forEach(([x, y, z, c, s], i) => { hp.set([x, y, z], i * 3); hc.set(c, i * 3); hs[i] = s; });
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.BufferAttribute(hc, 3)); hg.setAttribute('size', new THREE.BufferAttribute(hs, 1));
  const haloMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, h: { value: 600 } },
    vertexShader: 'attribute vec3 color; attribute float size; uniform float h; varying vec3 c; varying float f; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(160., size * h * projectionMatrix[1][1] * .5 / -mv.z); c = color; f = 1. - smoothstep(60., 190., -mv.z); }',
    fragmentShader: 'uniform float k; varying vec3 c; varying float f; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - d), 2.4); gl_FragColor = vec4(c * a * k * f, 1.); }' });
  const pts = new THREE.Points(hg, haloMat); pts.renderOrder = 3; pts.frustumCulled = false; group.add(pts);
  const centres = [new THREE.Vector2(-34, 112), new THREE.Vector2(92, 75)], size = new THREE.Vector2();
  return {
    lamps, group,
    // emk = how strong lit things are at this hour (2.1 at night, 1 at golden hour); only drawn when he is near one of the two places
    draw(look) {
      const { st, R } = ctx; group.visible = !globalThis.KH_NOPLACES && centres.some(c => Math.hypot(st.x - c.x, st.z - c.y) < 130); if (!group.visible) return;
      for (const l of lit) l.mat.color.setScalar(l.day + (1.7 - l.day) * look.night);
      haloMat.uniforms.k.value = .55 * look.night; pts.visible = look.night > .05; R.getDrawingBufferSize(size); haloMat.uniforms.h.value = size.y;
    },
  };
}
