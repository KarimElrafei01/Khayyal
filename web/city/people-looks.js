// Who wears what: palettes and dice for each archetype. Colours are written as sRGB hex and stored linear.
// st (24 floats, per instance): top rgb+wear, bottom rgb+wear, headwear rgb+print, skin rgb multiplier+0, hair rgb+grey, shoe rgb+wear
import * as THREE from 'three';
const C = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// muted Cairo street colours
const SHIRT = [0xb9c4cc, 0xd9d2c0, 0x8a8f6a, 0x9b5a50, 0xc2a463, 0x8d9096, 0x55678a, 0xcdbd9a, 0x8fa396, 0xa8614f, 0x5f8a8c, 0xe6e1d3, 0x7390a8, 0xb59f8c];
const TEE = [0xa5483e, 0x41608a, 0x5c5c5e, 0xd8d3c8, 0x6a8a6a, 0xbd9a4a, 0x8a4350, 0x7f9bb4, 0x39465a, 0xa87550];
const TROUSER = [0x3a3a3e, 0x55555a, 0x9a8a6c, 0x45506a, 0x66543f, 0x6b6656, 0x4a4a4c, 0x7a7466];
const JEANS = [0xdcdde2, 0xc4cad6, 0xaab2c4, 0xe8e6e0];   // multipliers on the denim texture, so they stay near white
const JACKET = [0x6a6258, 0x46505c, 0x7a6a52, 0x55504c, 0x5a6050];
const GALA = [0xb8ac90, 0x8f918c, 0xc2b9a2, 0x857762, 0xbdb9ae, 0x808f97, 0xa0947a];
const GALA2 = [0x6e6a62, 0x55606c, 0x7a6450, 0x8a8c88, 0x4c5668];
const ABAYA = [0x2a282c, 0x302c30, 0x252c36, 0x33291f, 0x2e2630];
const HIJAB = [0x34343c, 0x34466a, 0x7a3a46, 0x7a7e56, 0x8a5a68, 0xe6dcc8, 0x3a7a7a, 0x9a8aa6, 0xc29a48, 0x8a3a50, 0xe0dcd2, 0x4a6a56, 0xb0bfcf, 0x5a3a46];
const DRESS = [0x3a6a54, 0x6a3c60, 0x2e3e60, 0x8a3a4a, 0x3a7a7a, 0x7a5a3a, 0x5a5a7a, 0x9a6a4a];
const TUNIC = [0xb8903c, 0xb57a7a, 0xe6dfcf, 0x7e9482, 0x5e7a96, 0xc77a5a, 0x8a7a96, 0x3f6a5a];
const HAIR = [0x16100c, 0x1f150e, 0x2a1b12, 0x3a281a, 0x111111, 0x241812];
const SHOE = [0xdadada, 0xc8c0b8, 0xe6e0d8, 0xbfbab2];     // multipliers on the shoe texture
const SHOEC = [0x2a2224, 0x3a2a22, 0x22262e, 0x5a3a30, 0x1c1c1e];   // tints for cloth shoes and flats

// per archetype: count of people and the dice. top / bot / head / shoe are palettes, grey = chance of grey hair, kin drives behaviour
export const LOOKS = {
  man_shirt: { count: 5, top: SHIRT, bot: TROUSER, shoe: SHOE, grey: .25, kin: 'man', vendor: .2 },
  man_tee: { count: 4, top: TEE, bot: JEANS, shoe: SHOE, grey: 0, kin: 'man', speed: 1.08 },
  man_polo: { count: 4, top: SHIRT, bot: TROUSER, shoe: SHOE, grey: .4, kin: 'man', speed: .9, vendor: .6 },
  man_jacket: { count: 4, top: JACKET, bot: JEANS, shoe: SHOE, grey: .15, kin: 'man' },
  man_sweater: { count: 3, top: SHIRT, bot: TROUSER, shoe: SHOE, grey: .8, kin: 'old', speed: .86, vendor: .4 },
  man_gala: { count: 4, top: GALA, head: [0xe8e4d8, 0xd8d0b8, 0xc8c4bc], shoe: SHOE, grey: 1, kin: 'old', speed: .76, wide: true },
  man_gala2: { count: 3, top: GALA2, shoe: SHOE, grey: .5, kin: 'man', speed: .9, vendor: .5, wide: true },
  woman_abaya: { count: 4, top: ABAYA, head: HIJAB, shoe: SHOEC, kin: 'woman', speed: .9, wide: true },
  woman_dress: { count: 5, top: DRESS, head: HIJAB, shoe: SHOEC, kin: 'woman', wide: true },
  woman_older: { count: 3, top: DRESS, head: HIJAB, shoe: SHOEC, kin: 'woman', speed: .8, wide: true },
  woman_tunic: { count: 4, top: TUNIC, bot: JEANS, head: HIJAB, shoe: SHOEC, kin: 'woman' },
  teen: { count: 3, top: TEE, bot: JEANS, shoe: SHOE, grey: 0, kin: 'teen', speed: 1.1 },
};
export const ARCH_COUNT = Object.fromEntries(Object.entries(LOOKS).map(([k, v]) => [k, v.count]));

/** returns { st, sh, sw, ... } for one person of archetype `name` using random source r() */
export function makeLook(name, r) {
  const L = LOOKS[name] || LOOKS.man_shirt, pick = a => a[Math.floor(r() * a.length)], rg = (a, b) => a + (b - a) * r(), st = new Float32Array(24);
  const top = L.top ? C(pick(L.top)) : [1, 1, 1], bot = L.bot ? C(pick(L.bot)) : [1, 1, 1], head = L.head ? C(pick(L.head)) : [1, 1, 1];
  const k = rg(.92, 1.05), sk = [k * rg(.99, 1.02), k, k * rg(.96, 1.01)], gr = r() < (L.grey || 0) ? rg(.4, 1) : 0, hair = C(pick(HAIR)), shoe = L.shoe ? C(pick(L.shoe)) : [1, 1, 1];
  st.set([...top, rg(.1, .9)], 0); st.set([...bot, rg(.1, .9)], 4); st.set([...head, r()], 8); st.set([...sk, 0], 12); st.set([...hair, gr], 16); st.set([...shoe, rg(.1, .9)], 20);
  return { st, sh: rg(.97, 1.03), sw: rg(.97, 1.04), vendor: r() < (L.vendor || 0), kin: L.kin, speed: L.speed || 1, wide: !!L.wide };
}
