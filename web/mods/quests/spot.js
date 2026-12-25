// Glowing places on the floor: stand on one and it starts. One small quad each; they breathe, and light up as he comes near.
import * as THREE from 'three';
const G = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export function makeSpot(S, { x, y, z, r = .5, color = 0x2debd0 }) {
  const m = new THREE.Mesh(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false, uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 }, k: { value: 0 }, f: { value: 0 } },
    vertexShader: 'varying vec2 v; void main() { v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 c; uniform float t, k, f; varying vec2 v;
      void main() { float d = length(v), a = atan(v.y, v.x), w = fwidth(d) * 1.2;
        float ring = smoothstep(.035 + w, .035, abs(d - .8)), glow = exp(-abs(d - .8) * 11.) * .5, disc = smoothstep(.8, .1, d) * .16;
        float seg = smoothstep(.028 + w, .028, abs(d - .93)) * step(.35, fract((a / 6.28318 + t * .06) * 4.));           // a broken outer ring that turns
        float wave = smoothstep(.09, 0., abs(d - fract(t * .55) * .8)) * .3 * (1. - fract(t * .55));
        float fill = f > 0. ? step(d, .8) * smoothstep(-.02, .02, f - d / .8) * .4 : 0.;                                      // fills up while he stands on it
        float o = (ring + glow + disc + seg * .7 + wave) * (.55 + .12 * sin(t * 2.6) + .4 * k) + fill;
        gl_FragColor = vec4(mix(c, vec3(1.), ring * .35), min(o, .95) * smoothstep(1., .96, d)); }` }));
  m.position.set(x, y + .012, z); m.scale.setScalar(r * 2.5); m.renderOrder = 4; m.name = 'spot'; m.visible = false; S.add(m);
  const u = m.material.uniforms; let armed = true, on = 0;
  return { mesh: m,
    // true once, when he has stood here for a moment; again only after he has stepped away. ready = whether it could start now
    step(dt, st, ready = true, stand = .35) { const d = Math.hypot(st.x - x, st.z - z), level = Math.abs(st.base + st.y - y) < .6; if (d > r + .45 || !level) armed = true;
      const still = d < r && level && Math.hypot(st.vx, st.vz) < .7; on = still && ready && armed ? on + dt : 0; u.f.value = on > 0 ? Math.min(1, on / stand) : 0;
      if (on >= stand) { armed = false; on = 0; return true; } return false; },
    get on() { return armed; }, disarm() { armed = false; on = 0; },
    draw(dt, st, show = true, strong = 0) { const d = Math.hypot(st.x - x, st.z - z); m.visible = show && d < 22; if (!m.visible) return; u.t.value += dt; const k = Math.max(strong, Math.max(0, 1 - d / 4)); u.k.value += (k - u.k.value) * Math.min(1, dt * 5); },
    reset() { armed = true; on = 0; } };
}
