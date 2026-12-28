// Hagg Super & Sons. Ties together the building (place.js), the goods (weapons.js, outfits.js, horsegear.js: each may be missing),
// the man behind the counter, trying on, buying and what he keeps (store.js), and the screen (ui.js).
// Stand on a glowing spot and press G to shop; I opens what he already owns, anywhere.
import * as THREE from 'three';
import { mergeGeometries } from '/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeStore } from './store.js';
import { makeUI } from './ui.js';
import { makePlace, tagTex } from './place.js';
import { makeSpot } from '../quests/spot.js';

const { PI, sin, cos, min, max, abs, hypot, random } = Math;
export const AT = { x: 57, z: -96, yaw: 0 }; // the middle of the shop front, and the way it faces
const MODULES = ['weapons', 'outfits', 'horsegear', 'characters']; // the catalogues, ./<name>.js
// the shop's sections: whole kits, and the accessories sold one by one (everything of the outfits that is not a suit)
const TABS = [['weapons', 'Weapons', 'السلاح'], ['outfits', 'Kits', 'اللبس'], ['accessories', 'Accessories', 'الإكسسوارات'], ['horsegear', 'Horse', 'الحصان'], ['characters', 'Characters', 'الشخصيات']];
const tabOf = (cat, slot) => cat === 'outfits' && slot !== 'suit' ? 'accessories' : cat;
const PART = { character: 'character', head: 'head', face: 'face', suit: 'suit', neck: 'neck', back: 'back', wrist: 'wrists', waist: 'waist', weapon: 'weapon', horsehead: 'horse’s head', horsebody: 'horse’s body', horselegs: 'horse’s legs' };
const SAY = {
  hello: [['أهلاً يا بطل! اتفضل', 'Welcome, hero. Come in.'], ['نورت المحل يا كبير', 'You light up the shop, boss.'], ['عايز تنقذ الدنيا؟ عندنا كل حاجة', 'Saving the world? We stock everything.']],
  buy: [['مبروك عليك! بالهنا', 'Congratulations, wear it in health.'], ['ده آخر واحد… زي كل يوم', 'That was the last one. As every day.'], ['الأشرار هيعيطوا', 'The villains will cry.']],
  poor: [['الفلوس الأول يا بطل', 'Money first, hero.'], ['على النوتة؟ النوتة اتملت', 'On credit? The notebook is full.'], ['البطولة ببلاش… اللبس لأ', 'Heroism is free. The outfit is not.']],
};
const pick = a => a[random() * a.length | 0];

export async function make(ctx) {
  const { S, cam, st, view, city, keys, TEST } = ctx; if (TEST) return {};
  const store = makeStore(ctx), place = await makePlace(ctx, AT), { world, base, yaw } = place;
  const Q = () => ctx.mods.find(m => m.Q)?.Q;

  // ---- the goods: each module on its own, a missing or broken one is left out
  const gear = {}, items = [], byId = new Map(), owner = new Map();
  for (const cat of MODULES) { try { const m = await import(`./${cat}.js`), g = await m.make(ctx); gear[cat] = g; for (const it of g.items) { const entry = { ...it, cat, tab: tabOf(cat, it.slot), src: it }; items.push(entry); byId.set(it.id, entry); owner.set(it.slot, g); } } catch (e) { console.warn('shop: ' + cat + ' left out:', e.message); } }
  const tabs = TABS.filter(t => items.some(i => i.tab === t[0]));
  const dress = slot => { const g = owner.get(slot); if (!g) return; const want = store.worn()[slot] || null, now = g.equipped(slot) || null; if (want === now) return; try { if (want && byId.has(want)) g.equip(want); else g.unequip(slot); } catch (e) { console.warn('shop: could not put on ' + want, e.message); } };
  for (const slot of owner.keys()) dress(slot); // what he wore last time

  // ---- the man behind the counter: one of the city's own people
  let K = null, keeper = null, keeperT = 0;
  const people = new THREE.Group(); people.name = 'shop-people'; S.add(people);
  const makeKeeper = async () => { const assets = city.parts.people?.assets; if (!assets) return; try { const { makeAhwaPeople } = await import(`../../${globalThis.KH_TOWN}/ahwa-people.js`); K = await makeAhwaPeople(people, assets, { names: ['man_gala'] }); const [x, z] = world(.1, -6.45); keeper = K.spawn('man_gala', { x, y: base, z, yaw, clip: 'folded', top: 0x5b6f66 }); } catch (e) { console.warn('shop: no keeper', e.message); } };
  await makeKeeper();
  const act = (clip, sec) => { if (!keeper) return; keeper.play(clip, { restart: true }); keeperT = sec; };

  // ---- speech bubble over him
  const lips = new THREE.Vector3(); let line = null, lineT = 0;
  const speak = (kind, sec = 3) => { line = pick(SAY[kind]); lineT = sec; };

  // ---- the goods on show: made one a frame once he is near
  const shelf = new THREE.Group(); shelf.name = 'shop-goods'; place.root.add(shelf); shelf.visible = false;
  const shows = new Map(), queue = [], used = { weapons: 0, outfits: 0, suits: 0, horsegear: 0 };
  for (const it of items) { const list = it.slot === 'suit' ? 'suits' : it.cat, sl = place.slots[list]?.[used[list]++]; if (sl) queue.push([it, sl, list]); else if (list !== 'characters') console.warn('shop: no room to show ' + it.id); }
  const state = it => ({ owned: store.owns(it.id), worn: store.worn()[it.slot] === it.id });
  // ---- price cards: every card is a cell of one picture, and all cards in a window or on the shelves are one mesh
  const CW = 384, CH = 144, COLS = 5, ROWS = Math.ceil(queue.length / COLS) || 1, sheet = document.createElement('canvas'); sheet.width = CW * COLS; sheet.height = CH * ROWS;
  const sheetTex = new THREE.CanvasTexture(sheet); sheetTex.colorSpace = THREE.SRGBColorSpace; sheetTex.anisotropy = 8;
  const cardMat = new THREE.MeshStandardMaterial({ map: sheetTex, emissiveMap: sheetTex, emissive: 0xffffff, emissiveIntensity: .35, roughness: .8 });
  const drawCard = (it, i) => { const s = state(it); sheet.getContext('2d').drawImage(tagTex(it, s.owned, s.worn), i % COLS * CW, Math.floor(i / COLS) * CH); };
  const cardIds = queue.map(q => q[0].id);
  function retag() { cardIds.forEach((id, i) => drawCard(byId.get(id), i)); sheetTex.needsUpdate = true; }
  const card = (i, pos, ry, scale) => { const g = new THREE.PlaneGeometry(.6, .225), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (i % COLS + uv.getX(k)) / COLS, 1 - (Math.floor(i / COLS) + 1 - uv.getY(k)) / ROWS); return g.scale(scale, scale, scale).rotateY(ry).translate(...pos); };
  // fit a model into the room a slot has
  function fitted(obj, sl, list) {
    const inner = new THREE.Group(); inner.add(obj); inner.updateMatrixWorld(true);
    let bb = new THREE.Box3().setFromObject(inner), size = bb.getSize(new THREE.Vector3());
    if (size.z > size.x * 1.2 && list !== 'suits' && list !== 'horsegear') { obj.rotation.y += PI / 2; inner.updateMatrixWorld(true); bb = new THREE.Box3().setFromObject(inner); size = bb.getSize(new THREE.Vector3()); }
    const k = min(list === 'suits' ? 1.05 : 2.2, sl.w / (size.x || 1), sl.h / (size.y || 1), sl.d / (size.z || 1)), c = bb.getCenter(new THREE.Vector3());
    inner.scale.setScalar(k); inner.position.set(-c.x * k, sl.floor !== undefined ? sl.floor - sl.y - bb.min.y * k : -c.y * k, -c.z * k);
    const g = new THREE.Group(); g.add(inner); g.position.set(sl.x, sl.y, sl.z); g.rotation.y = sl.ry; return g;
  }
  // in the vitrines a thing keeps a little of its own colour after dark (materials with their own shader are left as they are)
  const lamped = new Map();
  const lamp = m => { if (lamped.has(m)) return lamped.get(m); let c = m; if (m.isMeshStandardMaterial && !m.vertexColors && !Object.hasOwn(m, 'onBeforeCompile') && !m.emissive.getHex()) { c = m.clone(); c.emissive.copy(m.color); c.emissiveMap = m.map; c.emissiveIntensity = m.metalness > .5 ? .14 : .26; } lamped.set(m, c); return c; };
  const cases = new THREE.Group(); cases.name = 'shop-vitrines'; place.root.add(cases); cases.visible = false;
  // a thing behind glass never moves: its parts that share a material become one mesh, so the window costs few draw calls
  function weld(g) {
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), sets = new Map();
    g.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || Object.keys(o.geometry.morphAttributes).length || o.matrixWorld.determinant() < 0) return;
      for (let p = o; p && p !== g; p = p.parent) if (!p.visible) return;
      const key = o.material.uuid + Object.keys(o.geometry.attributes).sort().map(k => k + o.geometry.attributes[k].itemSize).join() + !!o.geometry.index; (sets.get(key) || sets.set(key, []).get(key)).push(o); });
    for (const list of sets.values()) { if (list.length < 2) continue; const geo = mergeGeometries(list.map(o => o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))), false); if (!geo) continue;
      g.add(new THREE.Mesh(geo, list[0].material)); for (const o of list) if (o.children.length) o.visible = true, o.geometry = new THREE.BufferGeometry(); else o.removeFromParent(); }
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  }
  function vitrine(obj, f) {
    const g = fitted(obj, f, f.id.startsWith('suit') ? 'suits' : 'case'); cases.add(g);
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.material = Array.isArray(o.material) ? o.material.map(lamp) : lamp(o.material); } });
    weld(g);
  }
  // a new item stays hidden until its shaders are built, so walking up to the shop never stalls on them
  function ready(objs) { if (!ctx.R.compileAsync) return; for (const o of objs) { o.visible = false; const show = () => { o.visible = true; }; ctx.R.compileAsync(o, ctx.cam, S).then(show, show); } }
  function showOne() {
    const next = queue.shift(); if (!next) return; const [it, sl, list] = next;
    let obj; try { obj = it.model(); } catch (e) { console.warn('shop: no model for ' + it.id, e.message); return; }
    const feature = place.slots.show.find(f => f.id === it.id), copy = feature && obj.clone(true); // the window's copy shares the geometry
    const g = fitted(obj, sl, list); weld(g); shelf.add(g);
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    if (feature) { const n = cases.children.length; vitrine(copy, feature); ready(cases.children.slice(n)); }
    shows.set(it.id, { g, ry: sl.ry, spin: sl.floor !== undefined && list !== 'suits' });
    ready([g]);
  }

  if (queue.length) {
    const onShelf = queue.map(([, sl, list], i) => card(i, sl.tag, list === 'suits' ? PI / 2 : sl.ry, list === 'suits' ? .9 : 1));
    const inCase = queue.map(([it], i) => { const f = place.slots.show.find(f => f.id === it.id); return f && card(i, f.tag, 0, .72); }).filter(Boolean);
    shelf.add(new THREE.Mesh(mergeGeometries(onShelf), cardMat)); if (inCase.length) cases.add(new THREE.Mesh(mergeGeometries(inCase), cardMat));
    retag(); document.fonts?.ready.then(retag); // once more when the Arabic lettering has arrived
  }

  // ---- the rack: the shelves as he sees them until he opens the shop. Parts of different items that look alike, colour apart,
  // are one mesh with the colour kept on its points; the items themselves come back when the screen opens (they turn and grow there)
  const rack = new THREE.Group(), racked = []; rack.name = 'shop-rack'; rack.visible = false; shelf.add(rack);
  const look = m => Object.keys(m).filter(k => !['uuid', 'name', 'id', 'color', 'version', 'userData', '_listeners', 'vertexColors'].includes(k)).map(k => { const v = m[k]; return k + ':' + (v?.isTexture ? v.uuid : v?.isColor ? v.getHex() : JSON.stringify(v)); }).join();
  function part(o, toShelf) {
    const src = o.geometry, tint = o.material.color, own = o.material.vertexColors && src.attributes.color, geo = new THREE.BufferGeometry(), count = src.attributes.position.count;
    for (const [name, a] of Object.entries(src.attributes)) { if (name === 'color') continue; const out = new Float32Array(count * a.itemSize); for (let i = 0; i < count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k); geo.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize)); }
    const col = new Float32Array(count * 3); for (let i = 0; i < count; i++) { col[i * 3] = tint.r * (own ? own.getX(i) : 1); col[i * 3 + 1] = tint.g * (own ? own.getY(i) : 1); col[i * 3 + 2] = tint.b * (own ? own.getZ(i) : 1); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(src.index ? Uint32Array.from(src.index.array) : Uint32Array.from({ length: count }, (_, i) => i), 1));
    return geo.applyMatrix4(toShelf.clone().multiply(o.matrixWorld));
  }
  function bake() {
    shelf.updateMatrixWorld(true); const inv = shelf.matrixWorld.clone().invert(), sets = new Map();
    for (const { g } of shows.values()) g.traverse(o => {
      const m = o.material, at = o.isMesh && o.geometry.attributes;
      if (!at?.position || o.isInstancedMesh || o.isSkinnedMesh || o.children.length || Array.isArray(m) || !m.isMeshStandardMaterial || Object.hasOwn(m, 'onBeforeCompile') || Object.keys(o.geometry.morphAttributes).length || o.matrixWorld.determinant() < 0 || (m.vertexColors && at.color?.itemSize !== 3)) return;
      for (let p = o; p !== g; p = p.parent) if (!p.visible) return;
      const key = look(m) + Object.keys(at).filter(n => n !== 'color').sort().map(n => n + at[n].itemSize).join(); (sets.get(key) || sets.set(key, []).get(key)).push(o);
    });
    for (const list of sets.values()) {
      if (list.length < 2) continue; const geo = mergeGeometries(list.map(o => part(o, inv)), false); if (!geo) continue;
      const mat = list[0].material.clone(); mat.color.setRGB(1, 1, 1); mat.vertexColors = true;
      const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = false; rack.add(mesh); racked.push(...list);
    }
  }
  const useRack = on => { rack.visible = on; for (const o of racked) o.visible = !on; };
  // send the whole shop to the graphics chip now, by drawing it once into a picture nobody sees
  function upload() {
    const groups = [place.root, shelf, cases, people, rack], was = groups.map(o => o.visible), culled = [], rt = new THREE.WebGLRenderTarget(4, 4);
    for (const o of groups) o.visible = true; for (const o of racked) o.visible = true;
    for (const o of [place.root, people]) o.traverse(x => { if (x.frustumCulled) { x.frustumCulled = false; culled.push(x); } });
    ctx.R.setRenderTarget(rt); ctx.R.render(S, cam); ctx.R.setRenderTarget(null); rt.dispose();
    for (const o of culled) o.frustumCulled = true; groups.forEach((o, i) => { o.visible = was[i]; }); useRack(!!racked.length);
  }

  // ---- the glowing spots
  const SPOTS = [
    { id: 'counter', x: 0, z: -4.5, title: 'الحاج سوبر', text: 'Ask the Hagg: everything in the shop.', verb: 'Shop', cat: null },
    { id: 'weapons', x: 2.2, z: -3.0, title: 'السلاح · Weapons', text: 'Try them in your own hand.', verb: 'Browse weapons', cat: 'weapons' },
    { id: 'outfits', x: -2.2, z: -3.0, title: 'اللبس · Kits', text: 'Whole suits, head to toe.', verb: 'Try on', cat: 'outfits' },
    { id: 'accessories', x: -2.2, z: -4.7, title: 'الإكسسوارات · Accessories', text: 'Helmets, capes, chains and belts, one by one.', verb: 'Try on', cat: 'accessories' },
    { id: 'horse', x: 7.1, z: -1.8, title: 'قسم الحصان · Horse fitting', text: 'Armour and finery for your horse.', verb: 'Dress the horse', cat: 'horsegear' },
  ].filter(s => !s.cat || tabs.some(t => t[0] === s.cat));
  for (const s of SPOTS) { const [wx, wz] = world(s.x, s.z); s.wx = wx; s.wz = wz; s.spot = makeSpot(S, { x: wx, y: base + .03, z: wz, r: .48, color: 0xffc861 }); }
  let near = null;

  // ---------------------------------------------------------------- the screen
  let open = null; // { tab, sel, wardrobe, spin, at: [x, z], face, horse: [x, z] | null, trial: slot }
  const ui = makeUI({ key: c => key(c, true), tab: id => setTab(id), pick: id => select(rows().findIndex(i => i.id === id)), act: () => doAct(), turn: d => { if (open) open.spin += d; }, ask: () => { if (near) start(near.cat, false); } });
  const rows = () => items.filter(i => i.tab === open.tab && (!open.wardrobe || store.owns(i.id)));
  const myTabs = () => open.wardrobe ? tabs.filter(t => items.some(i => i.tab === t[0] && store.owns(i.id))) : tabs;

  function render() {
    const list = rows(), cur = list[open.sel], w = store.worn();
    ui.render({ title: open.wardrobe ? 'دولابك' : 'الحاج سوبر وأولاده', sub: open.wardrobe ? 'Your gear: put it on, take it off' : 'Hagg Super & Sons · hero outfitters', cash: store.money(),
      tabs: myTabs().map(t => ({ id: t[0], en: t[1], on: t[0] === open.tab })),
      rows: list.map((i, n) => { const owns = store.owns(i.id), worn = w[i.slot] === i.id; return { id: i.id, en: i.en, ar: i.ar, sel: n === open.sel, state: worn ? 'Worn' : owns ? 'Yours' : i.price + ' EGP', cls: worn ? 'on' : owns ? 'own' : '' }; }),
      blurb: cur ? `${cur.blurb} (${PART[cur.slot] || cur.slot})` : open.wardrobe ? 'You own nothing yet. Hagg Super is in the square, east of the fountain: see the map.' : '',
      stats: cur?.stats,
      act: !cur ? '' : !store.owns(cur.id) ? `Buy for ${cur.price} EGP` : w[cur.slot] === cur.id ? 'Take it off' : 'Wear it', plain: !!cur && store.owns(cur.id) });
  }
  // try it on: only what is selected; everything else is what he is really wearing
  function tryOn() {
    const cur = rows()[open.sel]; if (open.trial && open.trial !== cur?.slot) dress(open.trial); open.trial = cur?.slot || null;
    if (cur) { const g = owner.get(cur.slot); try { if (g.equipped(cur.slot) !== cur.id) g.equip(cur.id); } catch (e) { console.warn('shop: try on ' + cur.id, e.message); ui.note('That one is still being fitted', true); } }
  }
  function select(n) { const L = rows(); if (!L.length) { open.sel = 0; render(); return; } const before = L[open.sel]?.slot; open.sel = (n + L.length) % L.length; if (before !== L[open.sel].slot) open.spin = L[open.sel].slot === 'back' ? PI * .86 : 0; tryOn(); ui.note('', false); render(); }
  function setTab(id) { if (!open || id === open.tab) return; if (open.trial) dress(open.trial); open.trial = null; open.tab = id; open.sel = 0; open.spin = 0; stand(); select(0); }

  // where he (and the horse) stand while the screen is open
  function stand() {
    const horse = open.tab === 'horsegear';
    if (open.wardrobe) { open.at = open.home; open.face = open.camYaw; open.horse = horse ? [open.home[0] + cos(open.camYaw) * 1.5 - sin(open.camYaw) * .6, open.home[1] - sin(open.camYaw) * 1.5 - cos(open.camYaw) * .6] : null; }
    else if (horse) { open.at = world(6.75, -2.3); open.horse = world(8.35, -3.5); open.face = yaw; }
    else { open.at = world(0, -2.9); open.horse = null; open.face = yaw; }
    put();
  }
  function put() { const [x, z] = open.at; st.x = x; st.z = z; st.vx = st.vz = st.vy = 0; st.base = city.floor(x, z, base + .5); st.y = 0; st.off = 0; st.yaw = open.face + (open.horse ? 0 : open.spin); }

  function start(cat, wardrobe) {
    if (open) return; const q = Q(); if (q?.now) { ui.note('', false); q.say?.('مش وقته', 'Finish the challenge first', 2); return; }
    if (ctx.riding()) { ctx.H.state = 'off'; ctx.go('ground', .05); st.riding = false; } else if (st.mode !== 'ground') return;
    const home = [st.x, st.z], camYaw = view.yaw;
    open = { wardrobe, tab: cat || tabs[0]?.[0], sel: 0, spin: 0, home, camYaw, trial: null, back: null, cam: null };
    if (wardrobe) { const own = myTabs(); if (own.length && !own.some(t => t[0] === open.tab)) open.tab = own[0][0]; }
    if (!open.tab) { open = null; return; }
    for (const k in keys) keys[k] = false; st.stick = [0, 0]; st.combat = 0; st.aim = null; q?.peace(true);
    const L = rows(), worn = store.worn(), w = L.findIndex(i => worn[i.slot] === i.id); if (wardrobe && w >= 0) open.sel = w;
    ui.open(true); ui.ask(null); stand(); select(open.sel); if (!wardrobe) { speak('hello'); act('stalk', 4); }
  }
  function close() {
    if (!open) return; if (open.trial) dress(open.trial); for (const slot of owner.keys()) dress(slot);
    st.yaw = open.face; open = null; ui.open(false); cam.clearViewOffset(); Q()?.peace(false); view.yaw = view.fwd = st.yaw + PI; view.orb = 0; view.pitch = ctx.HOME.pitch; if (ctx.H.state === 'off') ctx.horse.show(false);
  }
  function doAct() {
    if (!open) return; const cur = rows()[open.sel]; if (!cur) return;
    if (!store.owns(cur.id)) {
      if (!store.buy(cur)) { ui.note(`Not enough money: you need ${cur.price - store.money()} EGP more`, true); speak('poor'); act('sargue', 2.8); return; }
      store.wear(cur.slot, cur.id); ctx.emit('shop', { id: cur.id, price: cur.price }); speak('buy'); act('cheer', 2.2); ctx.burst(new THREE.Vector3(st.x, st.base + 1.3, st.z), 26, 2.6); retag(); render(); ui.note(`Yours! −${cur.price} EGP`, false); return;
    }
    store.wear(cur.slot, store.worn()[cur.slot] === cur.id ? null : cur.id); dress(cur.slot); retag(); render();
    ui.note(store.worn()[cur.slot] === cur.id ? 'On you' : 'Taken off', false);
  }

  function key(code, down) {
    if (open) {
      if (!down) return false;
      const L = rows(), T = myTabs(), t = T.findIndex(x => x[0] === open.tab);
      if (code === 'Escape' || code === 'KeyG' || code === 'KeyI') close();
      else if (code === 'KeyW' || code === 'ArrowUp') select(open.sel - 1);
      else if (code === 'KeyS' || code === 'ArrowDown') select(open.sel + 1);
      else if (code === 'KeyA' || code === 'ArrowLeft') { if (T.length > 1) setTab(T[(t + T.length - 1) % T.length][0]); }
      else if (code === 'KeyD' || code === 'ArrowRight') { if (T.length > 1) setTab(T[(t + 1) % T.length][0]); }
      else if (code === 'KeyQ') open.spin -= PI / 6; else if (code === 'KeyE') open.spin += PI / 6;
      else if (code === 'Enter' || code === 'NumpadEnter') doAct();
      else if (code === 'KeyM') return false;
      return true;
    }
    if (down && code === 'KeyG' && near) { start(near.cat, false); return true; }
    if (down && code === 'KeyI' && !ctx.riding() && st.mode === 'ground') { start(null, true); return true; }
    for (const g of Object.values(gear)) if (g.key?.(code, down)) return true;
    return false;
  }
  ctx.button('shop', 'I', 'My gear', down => { if (down) { if (open) close(); else start(null, true); } });

  // ---- the camera while the screen is open: in front of him, close for small things, wide for the horse
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), want = new THREE.Vector3();
  const VIEW = { neck: [1.45, 1.55, 1.45], head: [1.5, 1.72, 1.7], face: [1.25, 1.73, 1.7], wrist: [1.9, 1.3, 1.1], waist: [2.0, 1.25, 1.05], suit: [3.7, 1.35, .95], back: [3.5, 1.6, 1.05], weapon: [3.3, 1.45, 1.0], horse: [5.2, 1.75, 1.15] };
  function frame(dt, snap) {
    const cur = rows()[open.sel], narrow = innerWidth <= 760, v = VIEW[open.horse ? 'horse' : cur?.slot] || VIEW.suit, k = snap || !open.cam ? 1 : 1 - Math.exp(-dt * 7);
    const [tx, tz] = open.horse || open.at, dir = open.wardrobe ? open.camYaw : yaw, floor = st.base;
    aim.set(tx, floor + v[2], tz); want.set(tx + sin(dir) * v[0], floor + v[1], tz + cos(dir) * v[0]);
    const t = city.ray(aim.x, aim.y, aim.z, want.x, want.y, want.z, .1); if (t < 1) want.lerpVectors(aim, want, max(.3, t - .03));
    if (!open.cam) open.cam = { p: want.clone(), a: aim.clone() }; open.cam.p.lerp(want, k); open.cam.a.lerp(aim, k);
    cam.position.copy(open.cam.p); cam.lookAt(open.cam.a); ctx.actor.visible = true;
    const w = innerWidth, h = innerHeight; if (narrow) cam.setViewOffset(w, h, 0, h * .27, w, h); else cam.setViewOffset(w, h, ui.width / 2, 0, w, h);
  }

  // the horse stands for his fitting
  const horseState = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, lean: 0, v: 0, air: false, form: 1, time: 0, rein: null }, still = () => {};
  function standHorse(dt) { const [x, z] = open.horse; Object.assign(horseState, { x, z, y: city.floor(x, z, base + .5), yaw: open.face + PI / 2 + open.spin, time: st.time }); ctx.horse.show(true); ctx.horse.update(dt, horseState, still); ctx.horse.upload(); }

  const [doorX, doorZ] = world(0, .8), [midX, midZ] = world(0, -4);
  let inside = false, clock = 0, pulse = 0;
  const api = globalThis.KH_SHOP = { x: doorX, z: doorZ, at: AT, items, spots: SPOTS, gear, store, get open() { return open; }, start, close, buy: doAct,
    step(dt, inp) {
      if (open) { for (const k in keys) keys[k] = false; st.stick = [0, 0]; st.combat = 0; if (st.mode !== 'ground') ctx.go('ground', .1); put(); }
      near = null; if (!open && !ctx.riding() && st.mode === 'ground' && !Q()?.now) for (const s of SPOTS) if (hypot(st.x - s.wx, st.z - s.wz) < .62 && abs(st.base + st.y - base) < .6) { near = s; break; }
      for (const g of Object.values(gear)) g.step?.(dt, inp);
      const d = hypot(st.x - midX, st.z - midZ);
      if (d < 45 && queue.length) showOne();
      if (K && d < 40) { if (keeperT > 0 && (keeperT -= dt) <= 0) keeper.play('folded', { fade: .4 }); else if (keeperT <= 0 && (clock += dt) > 7) { clock = 0; keeper.play(pick(['folded', 'idle', 'folded', 'stalk']), { fade: .5 }); } keeper.gaze = d < 12 ? { x: st.x, y: st.base + 1.6, z: st.z } : null; K.update(dt); }
      const [lx, lz] = place.local(st.x, st.z), now = abs(lx) < 5.6 && lz < -.2 && lz > -7.8 && st.base + st.y < base + 3;
      if (now && !inside && !open) speak('hello'); inside = now; if (lineT > 0) lineT -= dt; ui.step(dt);
    },
    after(dt) { for (const g of Object.values(gear)) g.after?.(dt); },
    draw(dt, snap) {
      const d = hypot(st.x - midX, st.z - midZ); place.root.visible = d < 240; shelf.visible = d < 18; cases.visible = d < 30; people.visible = d < 60;
      if (open) { if (open.horse) standHorse(dt); frame(dt, snap); }
      if (racked.length && rack.visible === !!open) useRack(!open);
      for (const g of Object.values(gear)) g.draw?.(dt, snap);
      // the thing he is looking at turns on its stand
      pulse += dt; const sel = open ? rows()[open.sel]?.id : null; for (const [id, v] of shows) { if (v.spin) v.g.rotation.y = id === sel ? v.g.rotation.y + dt * 1.2 : v.ry; v.g.scale.setScalar(id === sel ? 1.06 + .025 * sin(pulse * 4) : 1); }
      for (const s of SPOTS) s.spot.draw(dt, st, !open && !ctx.riding(), near === s ? 1 : 0);
      ui.ask(near && !open ? near : null);
      if (line && lineT > 0 && keeper && d < 14 && (inside || open)) { keeper.lips(lips); lips.y += .32; lips.project(cam); const on = lips.z < 1 && abs(lips.x) < 1 && abs(lips.y) < 1; ui.say(on ? [(lips.x + 1) / 2 * innerWidth, max(60, (1 - lips.y) / 2 * innerHeight)] : null, line[0], line[1]); } else ui.say(null);
    },
    key,
    // all the goods at once, behind the loading screen: each one takes up to half a second, too long for a frame of play
    stock() { while (queue.length) showOne(); bake(); useRack(true); }, upload,
    blur() {},
    reset() { if (open) close(); for (const g of Object.values(gear)) g.reset?.(); near = null; },
  };
  return api;
}
