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
  // young people of New Cairo (bodies in /web/people-youth): none are in the street from the start, they are dressed into as needed
  youth_hoodie: { count: 0, kin: 'teen', speed: 1.1, grey: 0 }, youth_tee: { count: 0, kin: 'teen', speed: 1.1, grey: 0 }, youth_girl: { count: 0, kin: 'woman', speed: 1.05 }, youth_girl2: { count: 0, kin: 'woman', speed: 1.05 },
  // without a headscarf, five cuts of hair (also in /web/people-youth2)
  girl_long: { count: 0, kin: 'woman' }, girl_curly: { count: 0, kin: 'woman' }, girl_bob: { count: 0, kin: 'woman' }, girl_pony: { count: 0, kin: 'woman', speed: 1.1 }, girl_bun: { count: 0, kin: 'woman' },
};
export const BARE = ['girl_long', 'girl_curly', 'girl_bob', 'girl_pony', 'girl_bun'];
// how many girls and women wear no headscarf, by part of town
export const BARE_SHARE = { newcairo: .6, youth: .6, downtown: .25, nile: .25, old: .07, brick: .07, mawqaf: .07 };
const BROWN = [0x1a120d, 0x2a1c12, 0x3a2618, 0x4a3020, 0x111111, 0x24170f];
export const ARCH_COUNT = Object.fromEntries(Object.entries(LOOKS).map(([k, v]) => [k, v.count]));

// New Cairo and the friends at the petrol station: cleaner, plainer, of today
const JACKET2 = [0x1f2a44, 0x2b2b30, 0xb08d66, 0x5b6470, 0x30363f, 0x8a8f7a], SHIRT2 = [0xf2f2ee, 0xcfdcee, 0x24344f, 0xffffff, 0xd9c9ac, 0x9fb7d4];
const TEE2 = [0x111114, 0xf0f0ec, 0x8c8f94, 0x1d2c4a, 0x6b2330, 0x4d5d45, 0xc8503a, 0x2f6f8f, 0xd9b13c], POLO2 = [0x14213d, 0x111114, 0xf0f0ec, 0x55624a, 0x7a2b34, 0x3c6e9e];
const HOOD = [0x25262b, 0x8b8e94, 0x3d4a38, 0xd8cfbd, 0x243a5e, 0x5a2733], TROUSER2 = [0x161a22, 0x1c2740, 0xa8916c, 0x3b3d42, 0xc3b393, 0x101012], JEANS2 = [0x5a6888, 0x3a4660, 0x8794b0, 0x30323c, 0xc4cad6];
const HIJAB2 = [0x111114, 0xd8c3a8, 0xb89c86, 0xefe9dd, 0x6b6f5a, 0x8e5a63, 0x1f2a44, 0x9a9a9e], TUNIC2 = [0x7e9482, 0x151518, 0xc9a98e, 0x8fa291, 0x1f2a44, 0xb0707a, 0x8a4a3c, 0x3c6e9e], DRESS2 = [0x5f7f9e, 0xa8705a, 0x6f7f66, 0x8a5a76, 0x6b2330, 0x35507a];
const WHITE = [0xffffff, 0xf2f2f2, 0x9a9a9a];
// nine clearly different tops, so that no two friends in a circle match
export const YTOP = [0xd9402f, 0x2f7fd0, 0xf2f2ee, 0x18181c, 0xf0b429, 0x3f8f5a, 0x8a5fb0, 0xe88aa0, 0x9a9ea6];
const JOG = [0x17181c, 0x8b8e94, 0x3d4a38, 0xc9b894, 0x26314a], LONG = [0x7a4a6a, 0x8fb4d8, 0xc98a8a, 0x8fa88a, 0xd8b45a, 0x35507a];
const MODERN = { man_shirt: { top: SHIRT2, bot: TROUSER2 }, man_tee: { top: TEE2, bot: JEANS2, shoe: WHITE }, man_polo: { top: POLO2, bot: TROUSER2, shoe: WHITE }, man_jacket: { top: JACKET2, bot: TROUSER2 }, man_sweater: { top: HOOD, bot: JEANS2, shoe: WHITE, grey: .1 },
  woman_dress: { top: DRESS2, head: HIJAB2 }, woman_tunic: { top: TUNIC2, bot: JEANS2, head: HIJAB2 }, teen: { top: TEE2, bot: JEANS2, shoe: WHITE },
  youth_hoodie: { top: YTOP, bot: JEANS2, shoe: WHITE }, youth_tee: { top: YTOP, bot: JOG, shoe: WHITE }, youth_girl: { top: LONG, bot: JEANS2, head: HIJAB2, shoe: WHITE }, youth_girl2: { top: LONG, bot: JOG, head: HIJAB2, shoe: WHITE },
  girl_long: { top: [0x7a2b34, 0x1f2a44, 0x17181c, 0xc8503a, 0x2f6f5f, 0xb08d66], bot: JEANS2, shoe: WHITE }, girl_curly: { top: [0x1f2a44, 0x2f5d50, 0xb08d66, 0x6b2330, 0x8c3f2e, 0x3a4a6a], bot: [0x17181c, 0xd8cbb0, 0x3b3d42, 0x8a7a5c] }, girl_bob: { top: [0xa8503c, 0x2e6e58, 0x2b3f6b, 0x8a5a76, 0xc08a2c, 0x7a2b34] }, girl_pony: { top: [0x3c6e9e, 0x6b2330, 0x4d5d45, 0xd9826c, 0x5a4a78, 0x17181c], bot: JOG, shoe: WHITE }, girl_bun: { top: [0xd9c49c, 0x8fa88a, 0xb0606a, 0x5b7a9a, 0x6a7f4a], bot: [0x1c2740, 0x17181c, 0x6a5a44, 0x3b3d42], shoe: WHITE } };

/** returns { st, sh, sw, ... } for one person of archetype `name` using random source r(); modern: the New Cairo wardrobe */
export function makeLook(name, r, modern = false) {
  if (name.startsWith('youth') || name.startsWith('girl')) modern = true;
  const B_ = LOOKS[name] || LOOKS.man_shirt, L = modern && MODERN[name] ? { ...B_, kin: B_.kin === 'old' ? 'man' : B_.kin, speed: B_.kin === 'old' ? 1 : B_.speed, vendor: 0, ...MODERN[name] } : B_, pick = a => a[Math.floor(r() * a.length)], rg = (a, b) => a + (b - a) * r(), st = new Float32Array(24);
  const top = L.top ? C(pick(L.top)) : [1, 1, 1], bot = L.bot ? C(pick(L.bot)) : [1, 1, 1], head = L.head ? C(pick(L.head)) : [1, 1, 1];
  const k = rg(.92, 1.05), tone = name.includes('girl') ? pick([[1.04, .98, .92], [.98, .91, .84], [.9, .82, .74], [1.0, .93, .86], [1.06, 1.01, .97]]) : [1, 1, 1], sk = [k * rg(.99, 1.02) * tone[0], k * tone[1], k * rg(.96, 1.01) * tone[2]], gr = r() < (L.grey || 0) ? rg(.4, 1) : 0, hair = C(pick(name.startsWith('girl') ? BROWN : HAIR)), shoe = L.shoe ? C(pick(L.shoe)) : [1, 1, 1];
  st.set([...top, rg(.1, .9)], 0); st.set([...bot, rg(.1, .9)], 4); st.set([...head, r()], 8); st.set([...sk, 0], 12); st.set([...hair, gr], 16); st.set([...shoe, rg(.1, .9)], 20);
  return { st, sh: rg(.97, 1.03), sw: rg(.97, 1.04) * (name.startsWith('youth') || name.startsWith('girl') ? .95 : 1), vendor: r() < (L.vendor || 0), kin: L.kin, speed: L.speed || 1, wide: !!L.wide };
}
