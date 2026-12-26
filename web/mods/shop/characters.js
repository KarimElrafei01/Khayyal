// Hero shop: other people he can unlock and play as. The hero's own skeleton stays in charge (moves, weapons, collisions);
// the chosen character copies its pose every frame, and the hero's suit, mask and boots are hidden under it.
import * as THREE from 'three';

const CAST = [{ id: 'man_bearded', slot: 'character', en: 'Bearded man', ar: 'الراجل أبو دقن', price: 4000, dir: '../../characters/bearded-man-v2/man.js',
  blurb: 'Play as him: black blazer, knit and boots. Same moves as the hero. Suits do not show on him.' }];
// bones whose direction differs between the two standing shapes, and the child that gives that direction
const LIMBS = ['clavicle', 'shoulder01', 'upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', 'upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02'];
const NEXT = { clavicle: 'shoulder01', shoulder01: 'upperarm01', upperarm01: 'upperarm02', upperarm02: 'lowerarm01', lowerarm01: 'lowerarm02', lowerarm02: 'wrist', wrist: 'finger3-1', upperleg01: 'upperleg02', upperleg02: 'lowerleg01', lowerleg01: 'lowerleg02', lowerleg02: 'foot' };

export async function make(ctx) {
  const { hero, cam, st } = ctx, built = new Map(), hidden = new Set();
  let want = null, on = null, blink = 2, t = 0;

  async function build(it) {
    const { makeMan } = await import(it.dir), man = await makeMan(), mb = man.bone;
    man.still('stand');
    const list = []; // the character's bones, parents first
    man.traverse(o => { if (o.isBone && hero.bone[o.name]) list.push(o); });
    const fix = {}; // turns the character's standing limb onto the hero's
    const dir = (B, a, b) => B[b].userData.rest.clone().sub(B[a].userData.rest).normalize();
    for (const b of list) {
      const [n, s] = b.name.split('.'), up = b.parent?.isBone ? fix[b.parent.name] : null;
      if (LIMBS.includes(n)) fix[b.name] = new THREE.Quaternion().setFromUnitVectors(dir(mb, b.name, NEXT[n] + '.' + s), dir(hero.bone, b.name, NEXT[n] + '.' + s));
      else if (n.startsWith('finger') && up) fix[b.name] = up.clone();
      else fix[b.name] = new THREE.Quaternion(); // spine, head and feet keep their own carriage
    }
    man.scale.setScalar(hero.bone.root.userData.rest.y / mb.root.userData.rest.y);
    man.name = it.id;
    return { man, list, fix, H: list.map(() => new THREE.Quaternion()), M: list.map(() => new THREE.Quaternion()), index: new Map(list.map((b, i) => [b.name, i])) };
  }

  const restore = () => { for (const o of hidden) o.visible = true; hidden.clear(); };
  function take() { if (on) { hero.root.remove(on.man); on = null; } restore(); }
  function equip(id) {
    const it = CAST.find(i => i.id === id); if (!it) return false; if (want === id) return true;
    take(); want = id;
    if (!built.has(id)) built.set(id, build(it));
    built.get(id).then(c => { if (want !== id) return; on = c; hero.root.add(c.man); pose(); }, e => { console.warn('shop: could not load ' + id, e.message); built.delete(id); if (want === id) want = null; });
    return true;
  }
  function unequip() { want = null; take(); }

  const inv = new THREE.Quaternion();
  function pose() {
    const { man, list, fix, H, M, index } = on;
    for (let i = 0; i < list.length; i++) {
      const b = list[i], h = hero.bone[b.name], p = b.parent?.isBone ? index.get(b.parent.name) : undefined;
      if (p === undefined) H[i].copy(h.quaternion); else H[i].multiplyQuaternions(H[p], h.quaternion);
      M[i].multiplyQuaternions(H[i], fix[b.name]);
      if (p === undefined) b.quaternion.copy(M[i]); else b.quaternion.multiplyQuaternions(inv.copy(M[p]).invert(), M[i]);
    }
    man.bone.root.position.copy(hero.bone.root.position).divideScalar(man.scale.x);
    man.bone.head.scale.copy(hero.bone.head.scale);
    // whatever the hero is dressed in is skinned to him: hide it, keep what he holds or wears on his bones
    const mine = o => { for (let p = o; p && p !== hero.root; p = p.parent) if (p === man) return true; return false; };
    hero.root.traverse(o => { if (o.isSkinnedMesh && o.visible && !mine(o)) { o.visible = false; hidden.add(o); } });
  }

  return {
    items: CAST.map(c => ({ ...c, model: () => new THREE.Group() })),
    equip, unequip,
    equipped: () => want,
    draw(dt) {
      if (!on) return; pose();
      const d = Math.hypot(cam.position.x - st.x, cam.position.z - st.z), far = d > 3.2 ? 1 : 0;
      if (on.far !== far) { on.far = far; on.man.detail(far); }
      t += dt; if (t > blink + .22) blink = t + 2 + Math.random() * 3; const q = t - blink; on.man.blink(q < 0 ? 0 : q < .07 ? q / .07 : Math.max(0, 1 - (q - .07) / .15));
    },
  };
}
