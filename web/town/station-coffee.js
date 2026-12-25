// The self-service coffee counter: bean-to-cup machine with glass hoppers and a touch screen, a sand pan with brass kanakas,
// cup stacks in three sizes, lids, sleeves, sugar and stirrers, a pay point and a glazed pastry case. 2.2 m wide, 0.72 deep,
// front towards +z, base at the origin.
// makeCoffee() -> { group, colliders, anchors: { machine, cups, lids, sugar, pastry, pay }, update(dt),
//   screen: { draw(state) }, spout, pour(flow, colour, surfaceY) }. All positions are in the unit's own frame.
import * as THREE from 'three';
import { Solid, PAT, material, atlas, canvas, texture, text, round, SIZES } from '../parts/station/coffee-kit.js';

const PI = Math.PI;
let seed = 41; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export async function makeCoffee() {
  const group = new THREE.Group(); group.name = 'coffee';
  const A = atlas(1024), S = new Solid(), L = new Solid();
  const wood = { c: 0x8a5a34, r: .55, p: PAT.wood }, woodD = { c: 0x4a2f1c, r: .65, p: PAT.wood }, stone = { c: 0x35312d, r: .16, p: PAT.stone },
    steel = { c: 0xb4b8ba, r: .3, m: .85, p: PAT.brushed }, chrome = { c: 0xe0e3e5, r: .1, m: .96, p: PAT.clean }, black = { c: 0x0e0f10, r: .28, p: PAT.clean }, matte = { c: 0x1b1d1f, r: .6 },
    brass = { c: 0xc9973f, r: .24, m: .92, p: PAT.brushed }, cream = { c: 0xefe7d6, r: .5 }, paper = { c: 0xf0e9da, r: .8, p: PAT.clean }, kraft = { c: 0xb98a58, r: .9 };

  // ---- cabinet: recessed toe kick, oak slats, doors and handles
  S.box(2.16, .1, .6, matte, [0, .05, -.03], .004);
  S.box(2.2, .82, .66, woodD, [0, .51, -.02], .006);
  for (let i = 0; i < 44; i++) S.box(.031, .79, .022, { ...wood, c: [0x8a5a34, 0x956238, 0x7f5230][i % 3] }, [-1.078 + i * .05 + .001, .51, .318], .006);
  S.box(2.2, .018, .03, brass, [0, .905, .322], .005);
  for (const x of [-.73, 0, .73]) S.box(.16, .012, .018, chrome, [x, .84, .345], .005);
  for (const s of [-1, 1]) S.box(.018, .814, .68, wood, [s * 1.101, .51, -.01], .006);
  // worktop
  S.box(2.24, .046, .74, stone, [0, .932, -.005], .012, null, 3);
  const TOP = .955;

  // ---- back wall of small green tiles, a shelf and the canopy
  S.box(2.22, 1.2, .02, { c: 0x12302a, r: .8 }, [0, 1.555, -.35], .002);
  for (let j = 0; j < 15; j++) for (let i = 0; i < 15; i++) { const off = (j % 2) * .074, x = -1.11 + i * .148 + off; const w = Math.min(.144, 1.11 - x); if (w < .03) continue;
    S.box(w, .0725, .012, { c: [0x1f5c4d, 0x236554, 0x1b5346, 0x286d5a][(rnd() * 4) | 0], r: .12, p: PAT.clean }, [x + w / 2, TOP + .04 + j * .0765, -.336], .004, null, 1); }
  S.box(1.5, .025, .15, wood, [-.34, 1.79, -.265], .005);
  for (const x of [-1.0, -.34, .32]) { S.box(.02, .02, .14, matte, [x, 1.768, -.27], .003); }
  S.box(2.26, .14, .4, woodD, [0, 2.18, -.17], .012);
  S.box(2.1, .012, .05, { c: 0xffd9a0, r: .5, g: 2.2, p: PAT.clean }, [0, 2.106, -.03], .003);
  const sign = A.cell(1000, 90, (g, W, H) => { g.fillStyle = '#2b1a10'; g.fillRect(0, 0, W, H); text(g, 'بُن البلد', 830, 46, 58, '#f3d9a4'); text(g, 'BON EL BALAD · COFFEE CORNER', 345, 48, 38, '#f3e6cb', { w: 600, max: 640 }); });
  L.decal(sign, 1.5, .135, [0, 2.18, .0315], null, { g: .65 });

  // shelf goods: bags of beans and ceramic jars
  const bagCell = (ar, en, bg) => A.cell(128, 176, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = '#f2e6cc'; g.beginPath(); g.ellipse(64, 74, 46, 52, 0, 0, 7); g.fill(); text(g, ar, 64, 66, 30, '#3a2316', { max: 84 }); text(g, en, 64, 98, 14, '#3a2316', { max: 84 }); text(g, '250 g', 64, 152, 20, '#f2e6cc'); });
  [['بُن فاتح', 'LIGHT ROAST', '#9a5b2a'], ['بُن غامق', 'DARK ROAST', '#3b2216'], ['محوج', 'WITH CARDAMOM', '#35523a'], ['وسط', 'MEDIUM', '#7a2c22']].forEach(([ar, en, bg], i) => {
    const x = -.95 + i * .16, c = new THREE.Color(bg).getHex();
    S.box(.11, .17, .065, { c, r: .55 }, [x, 1.888, -.26], .022); S.box(.108, .022, .02, { c, r: .6 }, [x, 1.982, -.26], .006); L.decal(bagCell(ar, en, bg), .09, .124, [x, 1.882, -.2268]); });
  for (let i = 0; i < 4; i++) { const x = -.22 + i * .14; S.lathe([[.001, 0], [.042, 0], [.05, .012], [.05, .1], [.036, .112], [.036, .118]], { c: [0xe9e0cf, 0xc4693a, 0xe9e0cf, 0x2f6f73][i], r: .25, p: PAT.clean }, [x, 1.803, -.265], 20); S.cyl(.04, .04, .016, wood, [x, 1.928, -.265], 18); }

  // ---- the menu board
  const menu = A.cell(560, 420, (g, W, H) => { g.fillStyle = '#161210'; g.fillRect(0, 0, W, H); g.strokeStyle = '#c9973f'; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20);
    text(g, 'المشروبات  ·  MENU', W / 2, 48, 32, '#f3d9a4');
    [['قهوة تركي', 'Turkish coffee', 35], ['اسبريسو', 'Espresso', 40], ['كابتشينو', 'Cappuccino', 60], ['لاتيه', 'Latte', 65], ['سبانش لاتيه', 'Spanish latte', 75], ['آيس لاتيه', 'Iced latte', 70], ['شاي بالنعناع', 'Tea with mint', 25]].forEach(([ar, en, p], i) => { const y = 104 + i * 43;
      text(g, ar, W - 34, y, 29, '#fff', { align: 'right' }); text(g, en, 150, y, 22, '#d8c9ad', { align: 'left', w: 600 }); text(g, String(p), 76, y, 28, '#f3c873'); });
    text(g, 'سادة · مظبوط · زيادة', W / 2, H - 28, 22, '#9fd8c4'); });
  S.box(.62, .47, .018, brass, [.72, 1.76, -.32], .006);
  L.decal(menu, .6, .45, [.72, 1.76, -.3095], null, { g: .28 });

  // ---- the bean-to-cup machine
  const MX = -.3;
  S.box(.46, .045, .4, matte, [MX, TOP + .022, -.1], .008);                         // foot
  S.box(.46, .6, .26, steel, [MX, TOP + .345, -.17], .026, null, 3);                // back tower
  for (const s of [-1, 1]) S.box(.035, .62, .39, black, [MX + s * .232, TOP + .33, -.105], .012);
  S.box(.44, .275, .15, black, [MX, TOP + .505, .0], .02, null, 3);                 // head with the screen
  S.box(.3, .2, .008, chrome, [MX, TOP + .522, .0765], .004);
  S.box(.444, .012, .154, brass, [MX, TOP + .648, .0], .003);
  // brew group and spouts
  S.box(.14, .055, .1, chrome, [MX, TOP + .345, .09], .016);
  S.box(.11, .022, .07, black, [MX, TOP + .31, .13], .008);
  for (const s of [-1, 1]) { S.cyl(.0085, .0085, .05, chrome, [MX + s * .014, TOP + .285, .15], 12); S.cyl(.0105, .0085, .012, chrome, [MX + s * .014, TOP + .258, .15], 12); }
  // drip tray with its grille
  S.box(.3, .03, .22, steel, [MX, TOP + .015, .17], .008);
  S.box(.27, .004, .19, matte, [MX, TOP + .031, .17], .001);
  for (let i = 0; i < 12; i++) S.box(.008, .006, .185, chrome, [MX - .127 + i * .0231, TOP + .036, .17], .002);
  const GRILLE = TOP + .039;
  // hot water tap and steam wand with a milk jug
  S.tube([[MX + .17, TOP + .36, .06], [MX + .19, TOP + .35, .12], [MX + .2, TOP + .25, .15], [MX + .2, TOP + .14, .155]], .007, chrome, 20, 10);
  S.cyl(.016, .016, .03, matte, [MX + .175, TOP + .37, .085], 14, [PI / 2, 0, 0]); S.cyl(.009, .009, .012, chrome, [MX + .2, TOP + .135, .155], 12);
  S.lathe([[.001, .004], [.034, .002], [.037, .01], [.033, .085], [.036, .105], [.033, .105], [.031, .085], [.034, .012], [.001, .012]], chrome, [MX + .205, TOP, .15], 22);
  S.torus(.026, .005, chrome, [MX + .247, TOP + .058, .15], null, 18, 8);
  // two buttons and a dial under the screen
  for (const s of [-1, 1]) { S.cyl(.014, .014, .012, chrome, [MX + s * .155, TOP + .4, .078], 16, [PI / 2, 0, 0]); S.cyl(.008, .008, .004, { c: 0x46f0c4, r: .3, g: 1.5, p: PAT.clean }, [MX + s * .155, TOP + .4, .0855], 12, [PI / 2, 0, 0]); }
  const badge = A.cell(256, 48, (g, W, H) => { g.fillStyle = '#b4b8ba'; g.fillRect(0, 0, W, H); text(g, 'BALADI  ·  بلدي', W / 2, H / 2, 28, '#1a1c1e', { w: 800 }); });
  L.decal(badge, .13, .025, [MX, TOP + .39, -.0385]);
  // cup warmer rail and the two hoppers of beans
  S.box(.44, .012, .24, steel, [MX, TOP + .655, -.16], .003);
  const glass = new Solid(), beanGeo = new THREE.SphereGeometry(1, 5, 3);
  for (const [dx, roast] of [[-.11, 0x4a2410], [.11, 0x2a1208]]) {
    const x = MX + dx, y = TOP + .66;
    S.cyl(.082, .082, .02, black, [x, y + .01, -.15], 28);
    for (let i = 0; i < 200; i++) { const a = rnd() * PI * 2, h = rnd(), rr = i < 155 ? .058 + rnd() * .012 : Math.sqrt(rnd()) * .062, yy = i < 155 ? y + .026 + h * .11 : y + .136 + rnd() * .012;
      S.add(beanGeo, { c: i % 5 ? roast : 0x5b3018, r: .34, p: PAT.clean }, [x + Math.cos(a) * rr, yy, -.15 + Math.sin(a) * rr], [rnd() * 3, rnd() * 3, rnd() * 3], [.0095, .0062, .007]); }
    S.cyl(.066, .066, .12, { c: roast, r: .7 }, [x, y + .08, -.15], 20);
    glass.cyl(.078, .09, .17, {}, [x, y + .105, -.15], 28, null, true);
    S.torus(.09, .004, chrome, [x, y + .19, -.15], [PI / 2, 0, 0], 32, 6);
    S.lathe([[.001, .03], [.05, .027], [.093, .008], [.094, 0], [.09, 0]], black, [x, y + .19, -.15], 28); S.sphere(.014, black, [x, y + .224, -.15], 12);
  }

  // ---- the sand pan and two brass kanakas
  const KX = -.86;
  S.lathe([[.001, .006], [.15, .006], [.175, .075], [.183, .08], [.17, .083], [.165, .075], [.145, .018], [.001, .018]], brass, [KX, TOP, .02], 36);
  { const g = new THREE.CircleGeometry(.158, 40, 0, PI * 2); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, (rnd() - .5) * .006); g.computeVertexNormals(); S.add(g, { c: 0xb4915f, r: .97, p: PAT.stone }, [KX, TOP + .064, .02]); }
  for (const [x, z, s, a] of [[KX - .05, -.015, 1, 2.6], [KX + .065, .06, .82, .5]]) {
    S.lathe([[.001, 0], [.036, 0], [.04, .01], [.027, .055], [.033, .08], [.03, .08], [.024, .055], [.036, .012], [.001, .012]], brass, [x, TOP + .05, z], 24, null, [s, s, s]);
    S.cyl(.03 * s, .03 * s, .003, { c: 0x2b160a, r: .25, p: PAT.clean }, [x, TOP + .05 + .066 * s, z], 20);
    const dx = Math.cos(a), dz = Math.sin(a), y = TOP + .05 + .062 * s;
    S.tube([[x + dx * .028 * s, y, z + dz * .028 * s], [x + dx * .08, y + .022, z + dz * .08], [x + dx * .14, y + .045, z + dz * .14]], .005, brass, 10, 8);
    S.tube([[x + dx * .09, y + .026, z + dz * .09], [x + dx * .155, y + .05, z + dz * .155]], .0085, woodD, 8, 10);
  }

  // ---- cups: three stacks of rims, lids, kraft sleeves
  const stack = (x, z, key, n) => { const s = SIZES[key], k = s.h; const prof = [[.001, 0], [s.r0, 0], [s.r1, k], [s.r1 + .003, k + .002]];
    for (let i = 1; i <= n; i++) prof.push([s.r1 - .0018, k + i * .0085 - .0045], [s.r1 - .0008, k + i * .0085 - .001], [s.r1 + .0028, k + i * .0085 + .001], [s.r1 + .001, k + i * .0085 + .0028]);
    prof.push([s.r1 - .003, k + n * .0085 + .001], [.001, k + n * .0085 - .02]); S.lathe(prof, paper, [x, TOP + .012, z], 18); S.cyl(s.r0 + .0012 + .004, s.r0 + .0012 + .006, k * .3, kraft, [x, TOP + .012 + k * .42, z], 26, null, true); return TOP + .012 + k + n * .0085; };
  S.box(.34, .012, .12, wood, [.11, TOP + .006, .02], .004);
  const cupTop = [stack(.0, .02, 's', 13), stack(.105, .02, 'm', 15), stack(.215, .02, 'l', 12)];
  const size = (x, t) => L.decal(A.cell(64, 64, (g, W) => { g.fillStyle = '#161210'; g.fillRect(0, 0, W, W); text(g, t, 32, 34, 40, '#f3d9a4'); }), .032, .032, [x, TOP + .025, .0815], [-.35, 0, 0]);
  size(.0, 'S'); size(.105, 'M'); size(.215, 'L');
  const lidStack = (x, z, r, n) => { const prof = [[.001, 0]]; for (let i = 0; i < n; i++) prof.push([r + .004, i * .0095], [r + .0035, i * .0095 + .005], [r - .004, i * .0095 + .0075]); prof.push([r * .45, n * .0095 + .004], [.001, n * .0095 + .004]); S.lathe(prof, { c: 0x17130f, r: .34, p: PAT.clean }, [x, TOP, z], 18); };
  lidStack(.36, -.09, .039, 11); lidStack(.45, -.14, .043, 8);
  S.box(.13, .09, .085, wood, [.38, TOP + .045, .12], .008);
  for (let i = 0; i < 12; i++) S.box(.11, .075, .0045, { c: i % 2 ? 0xb98a58 : 0xa97c4c, r: .9 }, [.38, TOP + .09, .088 + i * .0058], .0015, [-.06, 0, 0]);
  // sugar: a glass jar of cubes, a box of sachets, stirrers and napkins
  glass.cyl(.046, .046, .11, {}, [.53, TOP + .058, .08], 24, null, true);
  for (let i = 0; i < 46; i++) S.box(.017, .015, .017, { c: 0xfbf7ee, r: .65, p: PAT.clean }, [.53 + (rnd() - .5) * .05, TOP + .012 + (i / 46) * .072, .08 + (rnd() - .5) * .05], .002, [rnd() * .5, rnd() * 3, rnd() * .5], 1);
  S.cyl(.049, .049, .016, chrome, [.53, TOP + .122, .08], 24); S.sphere(.011, chrome, [.53, TOP + .137, .08], 10);
  S.box(.14, .05, .09, woodD, [.53, TOP + .025, -.1], .006);
  for (let i = 0; i < 18; i++) S.box(.012, .06, .042, { c: [0xf4efe4, 0xd8b06a, 0x8fbf9a][(i / 6) | 0], r: .75 }, [.475 + (i % 6) * .022, TOP + .058, -.125 + ((i / 6) | 0) * .024], .0015, [(rnd() - .5) * .25, 0, (rnd() - .5) * .18], 1);
  glass.cyl(.03, .034, .095, {}, [.615, TOP + .05, .2], 20, null, true);
  for (let i = 0; i < 22; i++) S.box(.0055, .14, .0018, { c: 0xd9b57c, r: .7, p: PAT.wood }, [.615 + (rnd() - .5) * .032, TOP + .074, .2 + (rnd() - .5) * .032], .0006, [(rnd() - .5) * .3, rnd() * 3, (rnd() - .5) * .3], 1);
  S.box(.11, .005, .11, matte, [.5, TOP + .003, .23], .001); for (let i = 0; i < 14; i++) S.box(.095, .0032, .095, { c: i % 2 ? 0xf6f1e6 : 0xe9e1d0, r: .9, p: PAT.clean }, [.5, TOP + .007 + i * .0033, .23], .001, [0, (rnd() - .5) * .12, 0], 1);

  // ---- pay point: a card reader and a slot for cash
  S.box(.11, .075, .09, matte, [-.63, TOP + .038, .25], .012);
  S.box(.085, .022, .12, black, [-.63, TOP + .092, .24], .009, [.45, 0, 0]);
  S.box(.06, .004, .004, { c: 0x000000, r: 1, p: PAT.clean }, [-.63, TOP + .062, .2955], .001);
  S.box(.068, .004, .002, { c: 0x46f0c4, r: .3, g: 1.6, p: PAT.clean }, [-.63, TOP + .048, .296], .001);
  const pay = A.cell(192, 96, (g, W, H) => { g.fillStyle = '#10261f'; g.fillRect(0, 0, W, H); text(g, 'ادفع هنا', W / 2, 32, 34, '#9fe8cf'); text(g, 'PAY HERE', W / 2, 74, 24, '#fff'); });
  L.decal(pay, .076, .038, [-.63, TOP + .1045, .2455], [.45 - PI / 2, 0, 0], { g: .9 });

  // ---- pastry case
  const PX = .88;
  S.box(.42, .05, .46, woodD, [PX, TOP + .025, -.02], .008);
  S.box(.4, .008, .44, steel, [PX, TOP + .055, -.02], .002);
  S.box(.4, .008, .36, steel, [PX, TOP + .24, -.05], .002);
  for (const x of [-.204, .204]) for (const z of [-.238, .198]) S.box(.012, .4, .012, brass, [PX + x, TOP + .25, z], .003);
  S.box(.424, .014, .45, brass, [PX, TOP + .455, -.02], .004);
  S.box(.34, .006, .02, { c: 0xffd9a0, r: .5, g: 2, p: PAT.clean }, [PX, TOP + .444, .15], .002);
  glass.box(.404, .385, .002, {}, [PX, TOP + .25, .197], 0); for (const x of [-.203, .203]) glass.box(.002, .385, .42, {}, [PX + x, TOP + .25, -.02], 0);
  // croissants: a fat crescent made of tapered, lapped rings
  const croissant = (x, y, z, a) => { for (let i = -4; i <= 4; i++) { const t = i / 4, th = t * 1.15, rr = .023 * (1 - .68 * Math.abs(t)) + .003, px = Math.sin(th) * .045, pz = (Math.cos(th) - 1) * .036;
    S.sphere(rr, { c: [0xc07a2c, 0xd08f38, 0xb56c22][Math.abs(i) % 3], r: .42, p: PAT.stone }, [x + px * Math.cos(a) + pz * Math.sin(a), y + rr * .8, z - px * Math.sin(a) + pz * Math.cos(a)], 8, [1.15, .85, 1.1], [0, a + th, 0]); } };
  for (let i = 0; i < 3; i++) croissant(PX - .125 + i * .125, TOP + .245, .03 + (i % 2) * .015, (rnd() - .5) * .7);
  for (let i = 0; i < 3; i++) croissant(PX - .125 + i * .125, TOP + .245, -.12, (rnd() - .5) * .7);
  // basbousa squares with an almond, konafa nests with pistachio
  S.box(.17, .006, .17, black, [PX - .1, TOP + .062, .07], .002);
  for (let i = 0; i < 9; i++) { const x = PX - .15 + (i % 3) * .05, z = .02 + ((i / 3) | 0) * .05; S.box(.045, .028, .045, { c: 0xc8842c, r: .24, p: PAT.stone }, [x, TOP + .079, z], .005); S.sphere(.008, { c: 0xe6cfa4, r: .5 }, [x, TOP + .096, z], 8, [1.5, .6, .8], [0, rnd() * 3, 0]); }
  S.box(.17, .006, .17, black, [PX + .1, TOP + .062, .07], .002);
  for (let i = 0; i < 9; i++) { const x = PX + .05 + (i % 3) * .05, z = .02 + ((i / 3) | 0) * .05; for (let k = 0; k < 3; k++) S.torus(.014 - k * .003, .0046, { c: 0xd99a3a, r: .38, p: PAT.stone }, [x, TOP + .07 + k * .006, z], [PI / 2, 0, rnd() * 3], 10, 4); S.sphere(.008, { c: 0x7b9a3c, r: .55 }, [x, TOP + .087, z], 8, [1, .6, 1]); }
  for (let i = 0; i < 8; i++) { const x = PX - .15 + (i % 4) * .1, z = -.14 + ((i / 4) | 0) * .08; S.sphere(.033, { c: 0xc28a45, r: .65, p: PAT.stone }, [x, TOP + .068, z], 10, [1, .34, 1]); for (let k = 0; k < 6; k++) S.sphere(.0048, { c: 0x3a1c0e, r: .35 }, [x + (rnd() - .5) * .04, TOP + .079, z + (rnd() - .5) * .04], 6); }
  const tag = (x, y, z, ar, p) => L.decal(A.cell(160, 64, (g, W, H) => { g.fillStyle = '#f6efdf'; g.fillRect(0, 0, W, H); text(g, ar, W / 2, 20, 24, '#2b1a10'); text(g, p + ' EGP', W / 2, 48, 20, '#6a4a2a'); }), .062, .025, [x, y, z], [-.25, 0, 0]);
  tag(PX - .1, TOP + .074, .185, 'بسبوسة', 30); tag(PX + .1, TOP + .074, .185, 'كنافة', 35); tag(PX, TOP + .262, .125, 'كرواسون', 45);

  // ---- meshes
  const solidMat = material({ lit: .2 }), labelMat = material({ map: A.tex, lit: .2 });
  group.add(S.mesh(solidMat, 'coffee-body', false));
  group.add(L.mesh(labelMat, 'coffee-labels', false));
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xcfe6ea, transparent: true, opacity: .14, roughness: .03, metalness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2 });
  const gm = new THREE.Mesh(glass.geometry(), glassMat); gm.name = 'coffee-glass'; gm.renderOrder = 2; group.add(gm);

  // ---- the touch screen
  const sc = canvas(512, 340), g = sc.getContext('2d'), st = texture(sc);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.285, .189), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .9, roughness: .1 })); scr.position.set(MX, TOP + .522, .0815); group.add(scr);
  let drawn = '';
  // state: { ar, en, sub, progress: 0..1 | undefined }
  function draw(s = {}) {
    const key = JSON.stringify(s); if (key === drawn) return; drawn = key;
    const gr = g.createLinearGradient(0, 0, 0, 340); gr.addColorStop(0, '#2a1a12'); gr.addColorStop(1, '#0d0907'); g.fillStyle = gr; g.fillRect(0, 0, 512, 340);
    text(g, 'BON EL BALAD', 256, 30, 24, '#c9973f', { w: 800 });
    text(g, s.ar || 'اختار مشروبك', 256, 112, 58, '#fff', { max: 490 }); text(g, s.en || 'Choose your drink', 256, 176, 32, '#e8d3ab', { w: 600, max: 490 });
    if (s.progress !== undefined) { round(g, 56, 232, 400, 26, 13, '#ffffff22'); round(g, 56, 232, Math.max(26, 400 * s.progress), 26, 13, '#4fe0b4'); }
    else { g.strokeStyle = '#c9973f'; g.lineWidth = 5; g.beginPath(); g.moveTo(212, 232); g.quadraticCurveTo(222, 290, 256, 290); g.quadraticCurveTo(290, 290, 300, 232); g.closePath(); g.stroke(); g.beginPath(); g.arc(306, 252, 14, -1.3, 1.6); g.stroke(); }
    if (s.sub) text(g, s.sub, 256, 310, 24, '#9fd8c4', { max: 490 });
    st.needsUpdate = true;
  }
  draw();

  // ---- the pour: two thin streams from the spouts down to the drink
  const SPOUT = TOP + .252, streamMat = new THREE.MeshStandardMaterial({ color: 0x3a1c0a, roughness: .12, emissive: 0x3a1c0a, emissiveIntensity: .35 }), streamGeo = new THREE.CylinderGeometry(.0021, .0016, 1, 7, 6, true);
  streamGeo.translate(0, -.5, 0);
  const streams = [-1, 1].map(s => { const m = new THREE.Mesh(streamGeo, streamMat); m.position.set(MX + s * .014, SPOUT, .15); m.visible = false; m.userData.s = s; group.add(m); return m; });
  let flow = 0, time = 0;
  function pour(k, colour, surfaceY) {
    flow = k; for (const m of streams) m.visible = k > .02; if (k <= .02) return;
    if (colour !== undefined) { streamMat.color.set(colour); streamMat.emissive.set(colour); }
    const len = Math.max(.01, SPOUT - (surfaceY ?? GRILLE + .02));
    for (const m of streams) { m.scale.set(k, len, k); m.rotation.z = m.userData.s * Math.min(.09, .009 / len); }
  }

  let tris = 0; group.traverse(o => { if (o.isMesh) tris += o.geometry.index ? o.geometry.index.count / 3 : 0; });
  return {
    group, colliders: [{ x0: -1.12, x1: 1.12, y0: 0, y1: 1.45, z0: -.37, z1: .36 }],
    anchors: { machine: new THREE.Vector3(MX, GRILLE, .15), cups: new THREE.Vector3(.105, cupTop[1], .02), lids: new THREE.Vector3(.36, TOP + .11, -.09), sugar: new THREE.Vector3(.53, TOP + .13, .08), pastry: new THREE.Vector3(PX, TOP + .2, .2), pay: new THREE.Vector3(-.63, TOP + .085, .29) },
    screen: { draw }, spout: new THREE.Vector3(MX, SPOUT, .15), pour,
    update(dt) { if (flow <= .02) return; time += dt; for (const m of streams) if (m.visible) { const w = flow * (1 + .18 * Math.sin(time * 31 + m.userData.s * 2)); m.scale.x = w; m.scale.z = w; } },
    stats: { tris }
  };
}
