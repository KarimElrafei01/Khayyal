// UP Mart: grey stand-in goods with the interface of mart-goods.js, used only while that module is missing or broken.
import * as THREE from 'three';

const g = (id, name, ar, price, dept, use, w, h, d) => ({ id, name, ar, price, dept, use, w, h, d });
export const GOODS = [
  g('s-chips', 'Chips', 'شيبسي', 10, 'shelf', 'eat', .16, .23, .06), g('s-biscuit', 'Biscuits', 'بسكويت', 8, 'shelf', 'eat', .07, .16, .05),
  g('s-cake', 'Cake', 'كيك', 7, 'shelf', 'eat', .12, .07, .08), g('s-noodle', 'Noodles', 'اندومي', 9, 'shelf', 'eat', .11, .13, .09),
  g('s-can', 'Cola can', 'كانز', 20, 'fridge', 'drink', .066, .12, .066), g('s-water', 'Water', 'مياه', 8, 'fridge', 'drink', .075, .26, .075),
  g('s-juice', 'Juice', 'عصير', 15, 'fridge', 'drink', .065, .17, .045), g('s-ice', 'Ice cream', 'آيس كريم', 25, 'freezer', 'eat', .1, .08, .1),
  g('s-frozen', 'Frozen food', 'مجمدات', 90, 'freezer', 'none', .2, .06, .26), g('s-choc', 'Chocolate', 'شوكولاتة', 15, 'counter', 'eat', .1, .03, .045),
  g('s-gum', 'Gum', 'لبان', 5, 'counter', 'eat', .05, .025, .03),
];

export async function makeGoods() {
  const byId = new Map(GOODS.map(x => [x.id, x]));
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7, emissive: 0xffffff, emissiveIntensity: 0 });
  material.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance = diffuseColor.rgb * .5;'); };
  const geos = new Map();
  const geometry = id => { let q = geos.get(id); if (!q) { const t = byId.get(id); geos.set(id, q = new THREE.BoxGeometry(t.w, t.h, t.d).translate(0, t.h / 2, 0)); } return q; };
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  function fill(facings) {
    const units = []; // [facing, matrix]
    const S = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const f of facings) {
      const t = byId.get(f.good), rx = Math.cos(f.yaw), rz = -Math.sin(f.yaw), fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
      Q.setFromAxisAngle(up, f.yaw);
      for (let k = Math.min(f.deep, 2) - 1; k >= 0; k--) for (let j = 0; j < f.rows; j++) for (let i = 0; i < f.cols; i++) {
        const u = (i - (f.cols - 1) / 2) * f.stepX, v = -t.d / 2 - k * f.stepZ;
        units.push([f, new THREE.Matrix4().compose(P.set(f.x + rx * u + fx * v, f.y + j * t.h, f.z + rz * u + fz * v), Q, S.set(t.w, t.h * .96, t.d))]);
      }
    }
    const mesh = new THREE.InstancedMesh(box, material, units.length); mesh.name = 'mart-goods';
    const c = new THREE.Color();
    units.forEach(([f, m], n) => { mesh.setMatrixAt(n, m); const h = [...f.good].reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7); mesh.setColorAt(n, c.setHSL(0, 0, .28 + (Math.abs(h) % 100) / 260)); });
    mesh.computeBoundingSphere();
    const taken = [], zero = new THREE.Matrix4().makeScale(0, 0, 0);
    return {
      meshes: [mesh],
      take(facing) {
        const id = facing.id ?? facing;
        for (let n = units.length - 1; n >= 0; n--) if (units[n][0].id === id && !units[n][2]) { units[n][2] = true; mesh.setMatrixAt(n, zero); mesh.instanceMatrix.needsUpdate = true; taken.push(n); return units[n][0].good; }
        return null;
      },
      putBack() { const n = taken.pop(); if (n === undefined) return null; units[n][2] = false; mesh.setMatrixAt(n, units[n][1]); mesh.instanceMatrix.needsUpdate = true; return units[n][0].good; },
    };
  }
  return { material, geometry, fill, dispose() { material.dispose(); box.dispose(); for (const q of geos.values()) q.dispose(); } };
}
