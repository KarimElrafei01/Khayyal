// Strings of small bulbs that have to be seen from across the city (mosque outlines, the gate, the masts of the great lantern): one
// cloud of round points, never smaller than a couple of pixels and not swallowed by the night haze. One draw call for each cloud.
import * as THREE from 'three';

const C = new THREE.Color();
export function cloud() {
  const pos = [], col = [];
  const add = (x, y, z, c) => { C.set(c); pos.push(x, y, z); col.push(C.r, C.g, C.b); };
  // bulbs every `gap` metres from a to b (arrays), sagging by `sag`
  const line = (a, b, c, gap = .5, sag = 0) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / gap)); for (let i = 0; i <= n; i++) { const t = i / n; add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t, c); } };
  const ring = (x, y, z, r, c, gap = .42) => { const n = Math.round(r * Math.PI * 2 / gap); for (let i = 0; i < n; i++) add(x + Math.cos(i / n * Math.PI * 2) * r, y, z + Math.sin(i / n * Math.PI * 2) * r, c); };
  function mesh(name) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingSphere();
    const m = new THREE.ShaderMaterial({ uniforms: { k: { value: 1 }, h: { value: 900 } },
      vertexShader: 'attribute vec3 color; uniform float h; varying vec3 c; varying float f; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z; gl_PointSize = clamp(.17 * h * projectionMatrix[1][1] * .5 / d, 2.2, 14.); c = color; f = 1. - .35 * smoothstep(120., 360., d); }',
      fragmentShader: 'uniform float k; varying vec3 c; varying float f; void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; gl_FragColor = vec4(mix(c * 1.25, vec3(1., .96, .85), max(0., .55 - d)) * k * f, 1.);\n#include <colorspace_fragment>\n }' });
    const p = new THREE.Points(g, m); p.name = name; return p;
  }
  return { add, line, ring, mesh, get count() { return pos.length / 3; } };
}
