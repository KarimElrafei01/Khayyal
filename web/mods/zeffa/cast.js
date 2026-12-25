// Who comes to the wedding, what each wears, where each walks (l: left of the middle, a: ahead of the couple) and what each does.
const BRIGHT = [0x9c1c52, 0x14608a, 0x1f7e56, 0x8a1f2b, 0x542e80, 0xc89a34, 0x0f7a80, 0xb0442a, 0x2a4090, 0x7e1f66, 0xc4506a];
const MENC = [0x2a3550, 0x6a6258, 0xd9d6cc, 0x41608a, 0xf0ece4, 0x7a2b34, 0x55624a];
const HIJ = [0xe6dcc8, 0x8a3a50, 0x3a8a8a, 0xd2a84e, 0x3a4c76, 0xa896b4, 0xd89aa0];
const GALA = 0xefe7d2;
export function guestList(rnd, bareBride) {
  const pick = a => a[Math.floor(rnd() * a.length)], h = () => .96 + rnd() * .07, L = [];
  const add = (role, body, l, a, o = {}) => L.push({ role, body, l, a, wear: [], clip: 'wdance', face: 0, sh: h(), sw: h(), hair: pick([0x17110c, 0x241812, 0x3a281a, 0x111111]), shoe: 0x555050, mouth: 'grin', ...o });
  // the couple, arm in arm: she walks on his left
  add('bride', bareBride ? 'girl_bun' : 'woman_dress', .25, 0, { clip: 'bride', wear: ['bride', 'veil'], top: 0xfdfaf2, bot: 0xf4f0e6, head: 0xfbf8f0, shoe: 0xffffff, sh: 1.02, sw: 1.0, hair: 0x2a1a10 });
  add('groom', 'man_jacket', -.25, 0, { clip: 'groom', wear: ['suit'], top: 0x15171e, bot: 0x14161d, shoe: 0x121214, sh: 1.03, sw: 1.04, hair: 0x140e0a });
  // small girls with flowers: a child's proportions
  [[-.8, 1.6], [0, 2.1], [.85, 1.6]].forEach(([l, a], i) => add('girl', ['girl_bob', 'girl_pony', 'girl_bob'][i], l, a, { kid: true, clip: 'flowers', wear: ['girl'], top: [0xf2b8cc, 0xfdf2d8, 0xbcd8f4][i], bot: 0xf4f0ea, sh: [.72, .66, .76][i], sw: [.76, .7, .78][i], shoe: 0xffffff }));
  add('tanoura', 'man_shirt', 0, 4.1, { clip: 'tanoura', wear: ['tvest'], top: 0x1c5a46, bot: 0xece6d6, shoe: 0x333333 });
  // the band: nine different men
  const band = (ins, l, a, clip, body, o = {}) => add('band', body, l, a, { ins, clip, wear: ['gala', 'vest'], top: GALA, bot: GALA, shoe: 0x6a4a2a, hat: 'fez', ...o });
  band('baladi', 0, 6.0, 'baladi', 'man_gala', { sw: 1.16, sh: 1.0, mous: true, skin: .95 });
  band('tabla', -1.3, 6.6, 'tabla', 'man_polo', { sw: .96, sh: .99, skin: 1.04 }); band('tabla', 1.35, 6.6, 'tabla', 'man_gala', { sw: 1.08, sh: .95, mous: true, skin: .82 });
  band('mizmar', -.55, 7.4, 'mizmar', 'man_gala2', { hat: 'turban', skin: 1.55, grey: .75, sh: .96 }); band('mizmar', .65, 7.4, 'mizmar', 'man_gala', { hat: 'turban', skin: .9, mous: true, sh: 1.02, sw: 1.1 });
  band('duff', -2.25, 5.5, 'duff', 'man_polo', { skin: 1.0, sw: .94, sh: 1.04 }); band('sagat', 2.25, 5.5, 'sagat', 'man_gala2', { skin: 1.2, sh: .97, mous: true });
  band('trumpet', -2.1, 7.0, 'trumpet', 'man_polo', { skin: 1.08, sw: 1.0, sh: 1.03 }); band('trumpet', 2.15, 7.0, 'trumpet', 'man_polo', { skin: .76, sw: 1.12, sh: .97, mous: true, grey: .5 });
  add('tahtib', 'man_gala', -.75, 9.4, { clip: 'tahtib', face: Math.PI / 2, top: 0x2e3440, head: 0xf2eee0, mous: true }); add('tahtib', 'man_gala', .75, 9.4, { clip: 'tahtib', face: -Math.PI / 2, top: 0x6a5a40, head: 0xf2eee0, phase: .5, skin: .85, mous: true });
  // family: women on her side, men on his, everybody turned to the couple
  const woman = (l, a, clip, face = 0, bare = rnd() < .28) => add('family', bare ? 'girl_bun' : 'woman_dress', l, a, { clip, face, wear: ['gown'], top: pick(BRIGHT), bot: 0x2a2630, head: pick(HIJ), woman: true });
  const man = (l, a, clip, face = 0, suit = false) => add('family', suit ? 'man_jacket' : 'man_polo', l, a, { clip, face, wear: suit ? ['suit'] : [], top: suit ? pick([0x22304a, 0x3a3a42, 0x4a2a2a]) : pick(MENC), bot: pick([0x2b2c31, 0x3a3a3e, 0x45506a]), mous: rnd() < .4, skin: .85 + rnd() * .25 });
  woman(1.5, .5, 'wzagh', -.55, false); woman(1.85, -.8, 'walkclap', -.6); woman(1.15, -1.9, 'wdance', -.2); woman(.2, -2.6, 'wzagh', 0, true); woman(2.65, 1.9, 'walkclap', -.8); woman(2.9, -.2, 'wdance', -.5, false); woman(2.5, -2.4, 'wup', -.3); woman(1.6, 3.2, 'wdance', -1.1);
  man(-1.5, .4, 'walkclap', .5, true); man(-1.9, -.9, 'wup', .6); man(-1.0, -2.1, 'wdance', .2); man(-2.8, 2.0, 'walkclap', .5, true); man(-2.9, -.3, 'wup', .8); man(-2.4, -2.7, 'walkclap', .4); man(-1.7, 3.1, 'wdance', 1.1);
  // uncles filming, walking backwards in front; and the man throwing small notes
  add('film', 'man_polo', -2.45, 3.6, { clip: 'film', face: Math.PI - .45, phone: true, top: 0x7a2b34, bot: 0x2b2c31, mous: true }); add('film', 'man_polo', 2.45, 3.4, { clip: 'film', face: -Math.PI + .45, phone: true, top: 0x55624a, bot: 0x3a3a3e, grey: .8 }); add('film', 'woman_dress', 3.1, -1.4, { clip: 'film', face: -2.4, phone: true, top: 0x3a6a8a, head: 0xd2a84e, woman: true, wear: ['gown'] });
  add('money', 'man_polo', -1.15, 1.25, { clip: 'notes', face: .7, top: 0x4c5668, shoe: 0x2a2224, hat: 'turban', grey: .6, skin: 1.3, mous: true });
  // a cousin on his motorbike brings up the rear
  add('rider', 'man_polo', 0, -40, { clip: 'ride', top: 0xe8e4da, bot: 0x2a3550, shoe: 0x222222, sh: 1, sw: 1 });
  return L;
}
