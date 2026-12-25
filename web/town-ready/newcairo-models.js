// New Cairo: the Sculta-modelled objects (web/parts/newcairo/*.glb), baked to arrays the builder can stamp.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { K } from './newcairo-geo.js';

const DIR = new URL('../parts/newcairo/', import.meta.url).href;
const NAMES = ['gardenlamp', 'bollard', 'walllight', 'bench', 'chair', 'table', 'umbrella', 'lounger', 'planter', 'longplanter', 'barrier', 'cabin', 'fountain'];
const KIND = { metal: K.metal, wood: K.slats, stone: K.stone, lamp: K.lamp, leaf: K.leaf, paint: K.paint, glass: K.gOffice };

export async function loadModels() {
  const L = new GLTFLoader(), out = {};
  await Promise.all(NAMES.map(async name => {
    const list = out[name] = [];
    try {
      const g = await L.loadAsync(DIR + name + '.glb'); g.scene.updateMatrixWorld(true);
      g.scene.traverse(o => {
        if (!o.isMesh || (o.material.name || '').startsWith('leaf')) return; let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
        if (geo.index) geo = geo.toNonIndexed(); geo.computeVertexNormals();
        const mn = (o.material.name || '').split(/[._ ]/)[0], kind = KIND[mn] ?? K.paint, c = o.material.color;
        list.push({ pos: geo.attributes.position.array, nor: geo.attributes.normal.array, idx: Array.from({ length: geo.attributes.position.count }, (_, i) => i), col: [c.r, c.g, c.b], kind, glow: kind === K.lamp ? 150 : 0, name: mn });
      });
      // the files are Z-up unless the exporter already turned them
      let ymax = 0, zmin = 0, ymin = 0; for (const m of list) for (let j = 0; j < m.pos.length; j += 3) { ymax = Math.max(ymax, m.pos[j + 1]); ymin = Math.min(ymin, m.pos[j + 1]); zmin = Math.min(zmin, m.pos[j + 2]); }
      if (zmin > -.06 && ymin < -.06) for (const m of list) for (const a of [m.pos, m.nor]) for (let j = 0; j < a.length; j += 3) { const y = a[j + 1], z = a[j + 2]; a[j + 1] = z; a[j + 2] = -y; }
      if (name === 'planter') list.foliage = [[0, 1.04, 0, .5, .44, 80]];
      if (name === 'longplanter') list.foliage = [-.82, -.28, .27, .81].map((x, i) => [x, .72 + (i % 2) * .05, 0, .38, .3, 42]);
    } catch (e) { console.warn('newcairo: model not loaded', name, String(e.message || e).slice(0, 120)); }
  }));
  return out;
}
