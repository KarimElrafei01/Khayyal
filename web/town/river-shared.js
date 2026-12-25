// What the water (street-water.js) and the boats (boats.js) share: the same waves on the graphics card and in JavaScript, and the list of hulls.
import * as THREE from 'three'; import { RIVER } from './plan.js';
// Gentle river swell: Gerstner waves [direction x, z, length m, height m, steepness]. The Nile flows toward +z (north) here, so most travel that way; the evening breeze blows against it.
export const WAVES = [[.18, .98, 11.0, .050, .5], [-.42, .91, 6.3, .034, .55], [.55, -.83, 4.1, .024, .6], [.93, .36, 2.7, .014, .6]];
export const FLOW = [.02, .42]; // current, metres per second (x, z): foam, leaves and small ripples drift with it
const K = WAVES.map(([x, z, L, a, s]) => { const l = Math.hypot(x, z), k = 2 * Math.PI / L; return { x: x / l, z: z / l, k, w: Math.sqrt(9.81 * k) * .8, a, s }; });
// height of the surface above RIVER.y and its slope at a place and time; allocation free: fills and returns o { y, nx, nz }
export const waveAt = (x, z, t, o) => { let y = 0, nx = 0, nz = 0; for (let i = 0; i < K.length; i++) { const q = K[i], p = q.k * (q.x * x + q.z * z) - q.w * t; y += q.a * Math.sin(p); const c = q.a * q.k * Math.cos(p); nx -= q.x * c; nz -= q.z * c; } o.y = y; o.nx = nx; o.nz = nz; return o; };
const n = v => (Number.isInteger(v) ? v + '.' : String(v));
// GLSL: vec3 riverWave(vec2 xz, float t) = (height, slope x, slope z), exactly the same sum as waveAt
export const WAVE_GLSL = `vec3 riverWave(vec2 p, float t){ vec3 r = vec3(0.); float a, c;\n${K.map(q => `a = ${n(q.k)} * dot(vec2(${n(q.x)}, ${n(q.z)}), p) - ${n(q.w)} * t; c = ${n(q.a * q.k)} * cos(a); r += vec3(${n(q.a)} * sin(a), -${`(${n(q.x)})`} * c, -${`(${n(q.z)})`} * c);`).join('\n')}\nreturn r; }`;
// hulls the water must react to (contact foam, darkening, wake). The boats write them every frame, the water reads them as uniforms.
export const MAX_HULLS = 16;
export const HULLS = { count: { value: 0 }, a: { value: Array.from({ length: MAX_HULLS }, () => new THREE.Vector4()) }, b: { value: Array.from({ length: MAX_HULLS }, () => new THREE.Vector4()) } }; // a = x, z, sin(yaw), cos(yaw); b = half length, half width, speed m/s along the bow, draught
export const setHull = (i, x, z, yaw, halfLen, halfWid, speed, draught) => { if (i >= MAX_HULLS) return; HULLS.a.value[i].set(x, z, Math.sin(yaw), Math.cos(yaw)); HULLS.b.value[i].set(halfLen, halfWid, speed, draught); if (HULLS.count.value <= i) HULLS.count.value = i + 1; };
export const LEVEL = RIVER.y;
