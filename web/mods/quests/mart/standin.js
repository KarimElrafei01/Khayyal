// Test stand-in for web/town/mart.js + mart-goods.js, same interface. Open room (no walls), floor mat, one gondola, one fridge, one chest freezer, a till.
// ?standin=1&sx=..&sz=..  places the middle of its door.
import * as THREE from 'three';
export async function makeStandin(ctx) {
  const { S, city, st } = ctx, QS = new URLSearchParams(location.search), ox = +(QS.get('sx') ?? 345), oz = +(QS.get('sz') ?? 40), y0 = city.floor(ox, oz, 1);
  const GOODS = [['chips', 'Chipsy salt', 'شيبسي ملح', 10, 'shelf', 'eat', .16, .23, .06, 0xd8382c], ['biscuit', 'Bimbo biscuits', 'بسكويت بيمبو', 8, 'shelf', 'eat', .18, .07, .06, 0x2f5fc4], ['soap', 'Washing powder', 'مسحوق غسيل', 65, 'shelf', 'none', .18, .26, .08, 0x2fae8a],
    ['mango', 'Juhayna mango juice', 'عصير مانجو جهينة', 15, 'fridge', 'drink', .06, .17, .06, 0xf29a1f], ['water', 'Water 1.5 L', 'مية معدنية', 10, 'fridge', 'drink', .085, .31, .085, 0x6fb4e8], ['yogurt', 'Rayeb milk', 'لبن رايب', 12, 'fridge', 'drink', .075, .12, .075, 0xf1ece0],
    ['cone', 'Ice cream cone', 'آيس كريم', 20, 'freezer', 'eat', .08, .17, .08, 0xe7b36a], ['molokhia', 'Frozen molokhia', 'ملوخية مجمدة', 25, 'freezer', 'none', .18, .04, .13, 0x3f6b2c]]
    .map(([id, name, ar, price, dept, use, w, h, d, c]) => ({ id, name, ar, price, dept, use, w, h, d, c }));
  const by = new Map(GOODS.map(g => [g.id, g])), material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45 }), cache = new Map();
  const geometry = id => { let g = cache.get(id); if (g) return g; const it = by.get(id); g = it.use === 'drink' || id === 'cone' ? new THREE.CylinderGeometry(it.w / 2, it.w * (id === 'cone' ? .08 : .5), it.h, 16) : new THREE.BoxGeometry(it.w, it.h, it.d, 1, 6, 1); g.translate(0, it.h / 2, 0); const c = new THREE.Color(it.c), a = [], p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / it.h, k = y > .38 && y < .62 ? new THREE.Color(0xfdf6e6) : c; a.push(k.r, k.g, k.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); cache.set(id, g); return g; };
  const group = new THREE.Group(); S.add(group);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o }), box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; group.add(b); return b; };
  const X0 = ox, X1 = ox + 9, Z0 = oz - 4, Z1 = oz + 4;
  box(9, .02, 8, ox + 4.5, y0 + .006, oz, std(0xb9b2a4));
  const facings = [], units = new Map(), taken = [];
  const facing = (id, good, x, y, z, yaw, dept, door) => { const it = by.get(good), list = []; for (let i = 0; i < 3; i++) { const u = new THREE.Mesh(geometry(good), material); u.position.set(x - Math.sin(yaw) * (it.d / 2 + i * (it.d + .012)), y, z - Math.cos(yaw) * (it.d / 2 + i * (it.d + .012))); u.rotation.y = yaw; u.castShadow = true; group.add(u); list.push(u); } facings.push({ id, good, x, y, z, yaw, dept, door }); units.set(id, list); };
  // gondola: faces -x, x = ox + 3.4
  const wood = std(0x8a8d90, { metalness: .5, roughness: .4 }), gx = ox + 3.4;
  box(.06, 1.6, 2.4, gx + .45, y0 + .8, oz - 1.4, wood); for (const [k, y] of [.15, .65, 1.15].entries()) { box(.45, .025, 2.4, gx + .22, y0 + y, oz - 1.4, wood); ['chips', 'biscuit', 'soap'].forEach((g, j) => { const good = ['chips', 'biscuit', 'soap'][(j + k) % 3]; facing('s' + k + j, good, gx + .03, y0 + y + .013, oz - 2.1 + j * .7, -Math.PI / 2, 'shelf'); }); }
  // fridge: faces -x, glass door hinged
  const fx = ox + 3.4, fz = oz + 1.2, frame = std(0xdfe3e6, { roughness: .35 });
  box(.05, 2.1, 1.0, fx + .55, y0 + 1.05, fz, frame); for (const s of [-.5, .5]) box(.6, 2.1, .05, fx + .27, y0 + 1.05, fz + s, frame); box(.6, .2, 1.0, fx + .27, y0 + 2.1, fz, std(0x1c5a8c)); box(.6, .25, 1.0, fx + .27, y0 + .12, fz, frame);
  for (const [k, y] of [.26, .72, 1.3].entries()) { box(.45, .015, .95, fx + .3, y0 + y, fz, wood); ['mango', 'water', 'yogurt'].forEach((g, j) => facing('f' + k + j, ['mango', 'water', 'yogurt'][(j + k) % 3], fx + .1, y0 + y + .01, fz - .28 + j * .28, -Math.PI / 2, 'fridge', 'door1')); }
  const door = new THREE.Group(); door.position.set(fx - .02, y0, fz + .48); group.add(door); const glass = new THREE.Mesh(new THREE.BoxGeometry(.02, 1.75, .95), new THREE.MeshStandardMaterial({ color: 0xbfd8e8, transparent: true, opacity: .18, roughness: .05, depthWrite: false })); glass.position.set(0, 1.12, -.48); door.add(glass); for (const [w, h, z, y] of [[1.75, .04, -.02, 1.12], [1.75, .04, -.94, 1.12]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.035, w, h), frame); b.position.set(0, y, z); door.add(b); }
  const fridgeDoors = [{ id: 'door1', x: fx, z: fz, yaw: -Math.PI / 2, open: 0, want: 0 }];
  // chest freezer: faces +z, south of the gondola
  const cx = ox + 1.7, cz = oz - 3.3;
  box(1.3, .55, .65, cx, y0 + .28, cz, frame); for (const s of [-.63, .63]) box(.04, .25, .65, cx + s, y0 + .68, cz, frame); box(1.3, .25, .04, cx, y0 + .68, cz - .31, frame);
  facing('z0', 'cone', cx - .25, y0 + .56, cz + .25, 0, 'freezer'); facing('z1', 'molokhia', cx + .25, y0 + .56, cz + .25, 0, 'freezer');
  // till and cashier
  const till = { x: ox + 2.0, z: oz + 2.3, yaw: 0 };
  box(1.4, .94, .6, till.x, y0 + .47, oz + 3.0, std(0x6d4a2c)); box(1.45, .03, .65, till.x, y0 + .945, oz + 3.0, std(0x2b2d31, { roughness: .3 }));
  const cashier = { x: till.x, z: oz + 3.7, yaw: Math.PI };
  box(.42, 1.4, .26, cashier.x, y0 + .7, cashier.z, std(0x1c6b4a)); const head = new THREE.Mesh(new THREE.SphereGeometry(.13, 20, 16), std(0xb98058)); head.position.set(cashier.x, y0 + 1.57, cashier.z); group.add(head);
  return { GOODS, goods: { material, geometry }, group, y: y0, colliders: [], facings, doors: { open: 0, at: { x: ox, z: oz } }, fridgeDoors, till, cashier, light: .5,
    inside: (x, z) => x > X0 && x < X1 && z > Z0 && z < Z1,
    update(dt) { for (const d of fridgeDoors) d.open += Math.max(-dt * 3, Math.min(dt * 2.6, d.want - d.open)); door.rotation.y = fridgeDoors[0].open * 1.7; group.visible = Math.hypot(st.x - ox, st.z - oz) < 90; },
    take(id) { const u = units.get(id)?.find(u => u.visible); if (!u) return false; u.visible = false; taken.push(u); return true; },
    putBack() { const u = taken.pop(); if (u) u.visible = true; },
    count: () => taken.length };
}
