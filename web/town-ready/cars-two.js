// Parked two-wheelers: motorbikes on their side stands (no rider) and 1960s scooters. Wheels are part of each body, so a level is one
// instanced mesh; bikes and scooters far away share one more, each instance picking its own part of that geometry. All use the motorbike's
// textures. Never more than 4 draw calls, shadows included: when close bikes and close scooters are both there, only the bikes cast a
// sun shadow and the middle-distance scooters use the far shape.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { parseTextured } from './cars-textured.js';
// send only the used part of an instance list to the graphics chip (the lists are sized for the worst case)
const sendN = (a, n) => { a.clearUpdateRanges(); if (n > 0) { a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };

const CAP = 80, NEAR_BIKE = 12, NEAR_SCOOTER = 10, MID_SCOOTER = 36;
export const SCOOTER_PAINT = [0xd8cdb0, 0x86a3b3, 0x9a4034, 0x788a68, 0xb8933f, 0xc9c6bc];   // faded cream, blue, red, sage, mustard, grey
export const BIKE = { id: 'motorbike', two: 0, hx: .38, hz: .99, h: 1.1, wheels: [] };
export const SCOOTER = { id: 'scooter', two: 1, hx: .36, hz: .92, h: 1.1, wheels: [], plates: [{ x: 0, y: .447, z: -.875, ry: Math.PI, w: .19, h: .11 }] };

export async function makeTwoWheelers(group, base, mat) {
  const load = async name => { const g = await new GLTFLoader().loadAsync(base + name + '.glb'); return parseTextured(g, true).body; };
  let geo; try { geo = await Promise.all(['motorbike-parked', 'motorbike-parked-far', 'scooter', 'scooter-mid', 'scooter-far'].map(load)); } catch (e) { console.warn('parked two-wheelers not loaded:', String(e.message || e)); return null; }
  const [bike, bikeFar, scoot, scootMid, scootFar] = geo;
  const kind = (g, k) => { g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); return g; };
  const low = mergeGeometries([kind(bikeFar, 0), kind(scootFar, 1)], false);
  const farMat = mat.clone(), patch = mat.onBeforeCompile;
  farMat.onBeforeCompile = sh => { patch(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; attribute float iKind;').replace('#include <project_vertex>', 'if (abs(kind - iKind) > .5) transformed = vec3(0.);\n#include <project_vertex>'); };
  farMat.customProgramCacheKey = () => 'two-far';
  const pool = (g, m, name, shadow) => {
    const at = n => new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aTint', at(3)); g.setAttribute('aVar', at(3)); g.setAttribute('aState', at(3));
    const im = new THREE.InstancedMesh(g, m, CAP); im.name = name; im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = true; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(im); return im;
  };
  low.setAttribute('iKind', new THREE.InstancedBufferAttribute(new Float32Array(CAP), 1).setUsage(THREE.DynamicDrawUsage));
  const near = [pool(bike, mat, 'parked-bike', true), pool(scoot, mat, 'parked-scooter', true)], mid = pool(scootMid, mat, 'parked-scooter-mid', false), far = pool(low, farMat, 'parked-two-far', false);
  const all = [near[0], near[1], mid, far], n = [0, 0, 0, 0], c = new THREE.Color(); let warming = true;
  return {
    reset() { n.fill(0); },
    add(v, matrix, d2) {
      const t = v.m.two, p = d2 < (t ? NEAR_SCOOTER : NEAR_BIKE) ** 2 ? t : t && d2 < MID_SCOOTER ** 2 ? 2 : 3, i = n[p]; if (i >= CAP) return; n[p]++;
      const im = all[p], a = im.geometry.attributes; im.instanceMatrix.array.set(matrix.elements, i * 16);
      c.setHex(v.col); if (v.jit) c.offsetHSL(v.jit[0] * .3, v.jit[1], v.jit[2]); const T = a.aTint.array; T[i * 3] = c.r; T[i * 3 + 1] = c.g; T[i * 3 + 2] = c.b;
      const V = a.aVar.array; V[i * 3] = v.dirt; V[i * 3 + 1] = v.fade; V[i * 3 + 2] = v.seed; if (p === 3) a.iKind.array[i] = t;
    },
    warm(on) { warming = on; },
    flush() {
      near[1].castShadow = !n[0];
      if (n[0] && n[1]) { const a = mid.geometry.attributes, b = far.geometry.attributes; for (let k = 0; k < n[2] && n[3] < CAP; k++) { const i = n[3]++;
          far.instanceMatrix.array.set(mid.instanceMatrix.array.subarray(k * 16, k * 16 + 16), i * 16); for (const q of ['aTint', 'aVar']) b[q].array.set(a[q].array.subarray(k * 3, k * 3 + 3), i * 3); b.iKind.array[i] = 1; } n[2] = 0; }
      all.forEach((im, p) => { im.count = n[p]; im.visible = n[p] > 0 || warming; if (!n[p]) return; const a = im.geometry.attributes; sendN(im.instanceMatrix, n[p]); sendN(a.aTint, n[p]); sendN(a.aVar, n[p]); if (a.iKind) sendN(a.iKind, n[p]); }); }
  };
}
