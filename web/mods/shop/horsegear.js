// Horse armour and tack for the hero shop: Mamluk, Roman, Pharaonic chariot horse and the "kitchen cavalry" joke set.
// Nothing in horse2.js is edited. The skin mesh is found under horse.root; every piece is built on its rest-pose surface,
// takes its skin weights from the skin under it (so it follows walk, gallop and jumps) and dissolves with the same `form` value.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { fit } from './horsegear/fit.js';
import { textures, materials } from './horsegear/looks.js';
import { SETS } from './horsegear/sets.js';

const PARTS = ['chanfron-mamluk', 'chanfron-roman', 'crown-pharaoh', 'eyeguard', 'scale', 'lamella', 'rosette', 'tassel', 'greave', 'anklet', 'feather', 'socket', 'pot', 'ladle', 'lid', 'slipper', 'stovepipe', 'duster'];

// each GLB becomes a list of { mat, geo } with node transforms baked in (glTF frame: Y up)
async function loadParts() {
  const L = new GLTFLoader(), out = {};
  await Promise.all(PARTS.map(async n => {
    const g = await L.loadAsync(`/web/parts/shop/horse-${n}.glb`), list = [];
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); list.push({ mat: o.material.name, geo }); });
    out[n] = list;
  }));
  return out;
}

export async function make(ctx) {
  const horse = ctx.horse; let skin = null;
  horse.root.traverse(o => { if (o.isSkinnedMesh && o.geometry.attributes.ch) skin = o; });
  if (!skin) throw new Error('horsegear: horse skin mesh not found');
  // the horse's own dissolve uniforms (form, T): the skin material hands them to any shader it is asked to patch
  const probe = { uniforms: {}, vertexShader: '', fragmentShader: '' }; skin.material.onBeforeCompile(probe);
  const U = { form: probe.uniforms.form, T: probe.uniforms.T };
  const parts = await loadParts(), F = fit(skin, horse.info), tex = textures(ctx.R), mats = materials(tex, U);
  const hair = ctx.S.children.find(o => o.isMesh && o.geometry.attributes.lay && o.geometry.attributes.rr);
  const fullHair = hair?.geometry.index, noFore = (() => { if (!hair) return null; const lay = hair.geometry.attributes.lay, ix = fullHair.array, keep = []; for (let i = 0; i < ix.length; i += 3) if (Math.abs(lay.getY(ix[i]) - 2) > .5) keep.push(ix[i], ix[i + 1], ix[i + 2]); return new THREE.BufferAttribute(new Uint32Array(keep), 1); })();

  const SLOTS = ['horsehead', 'horsebody', 'horselegs'], worn = {}, built = {}, items = [];
  // each piece is fitted once; the worn copy and the shop's display copy share the result
  const fitted = {}, shapes = it => fitted[it.id] ||= (() => { const bag = F.bag(); it.build(bag, F, parts); return bag.merge(); })();
  const build = it => {
    if (built[it.id]) return built[it.id];
    const group = new THREE.Group(); group.name = 'horsegear:' + it.id;
    for (const [key, geo, shadow] of shapes(it)) {
      const m = new THREE.SkinnedMesh(geo, mats.live(key));
      m.position.copy(skin.position); m.quaternion.copy(skin.quaternion); m.scale.copy(skin.scale);
      m.bind(skin.skeleton, skin.bindMatrix); m.frustumCulled = false; m.receiveShadow = true; m.userData.shadow = shadow; m.castShadow = shadow; m.name = it.id + ':' + key;
      group.add(m);
    }
    return built[it.id] = group;
  };
  // a still copy for the shop display: rest pose, real size, standing on y = 0, centred; its materials do not dissolve
  const display = it => {
    const g = new THREE.Group(), box = new THREE.Box3();
    for (const [key, src, shadow] of shapes(it)) { const geo = src.clone(); geo.setAttribute('position', geo.attributes.rp.clone()); geo.setAttribute('normal', geo.attributes.rn.clone()); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.computeBoundingBox(); box.union(geo.boundingBox); const m = new THREE.Mesh(geo, mats.still(key)); m.castShadow = shadow; m.receiveShadow = true; g.add(m); }
    const c = box.getCenter(new THREE.Vector3()), s = F.scale; for (const m of g.children) { m.geometry.translate(-c.x, -box.min.y, -c.z); m.geometry.scale(s, s, s); m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); }
    return g;
  };
  const foreHair = () => { if (hair && noFore) { const want = worn.horsehead ? noFore : fullHair; if (hair.geometry.index !== want) hair.geometry.setIndex(want); } };
  const unequip = slot => { const id = worn[slot]; if (!id) return; built[id]?.removeFromParent(); delete worn[slot]; foreHair(); };
  const equip = id => { const it = SETS.find(x => x.id === id); if (!it) return false; unequip(it.slot); const g = build(it); skin.parent.add(g); worn[it.slot] = id; ctx.R.compileAsync?.(g, ctx.cam, ctx.S); foreHair(); shadows(); return true; };
  const shadows = () => { const on = U.form.value > .6; for (const slot of SLOTS) { const id = worn[slot]; if (id) for (const m of built[id].children) m.castShadow = on && m.userData.shadow; } };
  for (const it of SETS) items.push({ id: it.id, slot: it.slot, en: it.en, ar: it.ar, blurb: it.blurb, price: it.price, model: () => display(it) });

  return {
    items, equip, unequip, equipped: slot => worn[slot] || null,
    step() {}, draw() { shadows(); },
    reset() {},
  };
}
