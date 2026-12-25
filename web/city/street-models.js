// Loads the Sculta-built GLB props once and turns them into plain part lists the Mesher can copy into merged meshes.
import * as THREE from 'three';
import { toCreasedNormals } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';

const BASE = new URL('./models/', import.meta.url).href;
export const MODEL_NAMES = ['fruitcart', 'ful', 'koshary', 'kiosk', 'kiosk2', 'chair-plastic', 'chair-wood', 'table-round', 'table-square', 'shisha', 'tea', 'lamp', 'lantern', 'lanternlo', 'bollard', 'bin', 'elecbox', 'barrier', 'railing', 'trafficlight', 'scooter'];

export const MODELS = {};
export async function loadModels(names = MODEL_NAMES) {
  const loader = new GLTFLoader(), out = MODELS;
  await Promise.all(names.map(async n => {
    const gltf = await loader.loadAsync(BASE + 'street-' + n + '.glb'), parts = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      let g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); g = toCreasedNormals(g, .8); // smooth curved parts, keep hard edges
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      const m = o.material, glow = m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > .05;
      let mat = 'vc', color = m.color.clone();
      if (glow) { mat = 'emis'; color = m.emissive.clone().multiplyScalar(1.7); }
      else if (m.metalness > .5) mat = 'metal';
      else if (m.roughness < .7) mat = 'paint';
      parts.push({ mat, geo: g, color, tint: m.name === 'tint', name: m.name });
    });
    out[n] = parts;
  }));
  return out;
}
