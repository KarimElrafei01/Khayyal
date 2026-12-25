// Light rings: the next one bright, the one after it faint, and a short flash where one was passed. Five draw calls at most.
import * as THREE from 'three';

export function makeRings(S) {
  const torus = new THREE.TorusGeometry(1, .032, 8, 72), disc = new THREE.RingGeometry(.72, 1.34, 72);
  // the halo: blue light inside the hoop, then a thin dusky edge outside it so the hoop still reads against the bright hazy sky
  const halo = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 1 }, t: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform float a, t; void main(){ float r = length(p), g = atan(p.y, p.x);
      float inner = smoothstep(.72, .99, r) * step(r, 1.), core = exp(-pow((r - 1.) * 24., 2.)), dusk = smoothstep(1.01, 1.08, r) * (1. - smoothstep(1.10, 1.34, r));
      float run = .82 + .18 * pow(.5 + .5 * sin(g * 3. - t * 5.), 3.);
      vec3 blue = vec3(.063, .565, 1.), mint = vec3(.50, 1., .90), ink = vec3(.01, .07, .12);
      vec3 c = mix(mix(blue, mint, inner * inner), vec3(.88, 1., .98), core * .6);
      float al = max(max(inner * inner * .5 * run, core * .95), 0.);
      c = mix(c, ink, dusk); al = max(al, dusk * .5);
      gl_FragColor = vec4(c, al * a); }` });
  const solid = () => new THREE.MeshBasicMaterial({ color: 0xb4fff0, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const make = (hoop = true) => { const g = new THREE.Group(), h = halo(), m = new THREE.Mesh(disc, h); m.renderOrder = 6; g.add(m); let s = null; if (hoop) { s = solid(); const t = new THREE.Mesh(torus, s); t.renderOrder = 7; g.add(t); } g.visible = false; S.add(g); return { g, h, s }; };
  const next = make(), after = make(), flash = make(false); let ft = 9, fr = 1, time = 0;
  const set = (o, ring, alpha) => { o.g.visible = !!ring; if (!ring) return; o.g.position.set(ring.x, ring.y, ring.z); o.g.lookAt(ring.x + ring.nx, ring.y + ring.ny, ring.z + ring.nz); o.g.scale.setScalar(ring.r); o.h.uniforms.a.value = alpha; if (o.s) o.s.opacity = alpha; };
  return {
    show(a, b) { set(next, a, 1); set(after, b, .3); },
    pass(ring) { set(flash, ring, 1); ft = 0; fr = ring.r; },
    draw(dt) { time += dt; next.h.uniforms.t.value = after.h.uniforms.t.value = time; if (ft < 9) { ft += dt; const k = ft / .4; if (k >= 1) { ft = 9; flash.g.visible = false; } else { flash.g.scale.setScalar(fr * (1 + .5 * k)); flash.h.uniforms.a.value = 1 - k; } } },
    hide() { next.g.visible = after.g.visible = flash.g.visible = false; ft = 9; }
  };
}
