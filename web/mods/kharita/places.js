// What is on the map. Positions come from the running game where it knows them, so a pin moves with its place.
// { id, cat, icon, ar, en, x, z, text, keys, main (name always written on the map), live (true = going on now), soon (a note) }
export const CATS = {
  play: { en: 'Things to do', ar: 'أنشطة', col: '#7fffe6' },
  food: { en: 'Food and shops', ar: 'أكل ومحلات', col: '#ffc46b' },
  race: { en: 'Challenges', ar: 'تحديات', col: '#6db8ff' },
  see: { en: 'Places to see', ar: 'أماكن', col: '#e3a6ff' },
};
export const ICON = {
  bus: 'M5 5h14v11H5zM5 11h14M8 16v2.5M16 16v2.5', cup: 'M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2 2 0 0 1 0 4h-2M9 2.5v3M12.5 2.5v3',
  ball: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17M12 8l3.6 2.7-1.4 4.3H9.800l-1.400-4.300z', ring: 'M12 9a5.500 5.500 0 1 0 0 11a5.500 5.500 0 1 0 0-11M9.500 3.500h5L12 8.500z', moon: 'M18.500 14.500A7.500 7.500 0 1 1 10 5a6 6 0 0 0 8.500 9.500z',
  fuel: 'M5 20V5h8v15M3.500 20h11M7.500 8h3M13 11h2.500v5.500a1.500 1.500 0 0 0 3 0V9L16 6.500', drops: 'M4 15l1.500-4.500h13L20 15v4H4zM7 7.500V5M12 7.500V4M17 7.500V5', cart: 'M4 10h16l-1.500 6h-13zM6 10a6 5 0 0 1 12 0M8 19.500h.1M16 19.500h.1',
  gate: 'M4 20V8l8-4 8 4v12M9 20v-6a3 3 0 0 1 6 0v6', car: 'M4 16v-4l2-5h12l2 5v4zM7 16v2M17 16v2M4 12h16', flag: 'M6 21V4M6 5h12l-3 3.500 3 3.500H6', bag: 'M5 9h14l-1 11H6zM9 9V7a3 3 0 0 1 6 0v2',
  eye: 'M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM12 9.500a2.500 2.500 0 1 0 0 5a2.500 2.500 0 1 0 0-5', jet: 'M12 20v-9M12 11c0-4-5-4-5 0M12 11c0-4 5-4 5 0M12 11V5M5 20h14', dome: 'M5 20v-7a7 7 0 0 1 14 0v7zM12 6V3', bridge: 'M3 16h18M3 12c5-6 13-6 18 0M7 16V9.500M12 16V7.600M17 16V9.500', tunnel: 'M4 20v-7a8 8 0 0 1 16 0v7M9 20v-5a3 3 0 0 1 6 0v5', shop: 'M4 10l1.500-5h13L20 10M5 10v10h14V10M9.500 20v-5h5v5', cannon: 'M3 9l13-3 1 5-13 2zM9 17a3 3 0 1 0 0 .1M12 15l8 4', drum: 'M5 9c0-2 3-3 7-3s7 1 7 3v6c0 2-3 3-7 3s-7-1-7-3zM5 9c0 2 3 3 7 3s7-1 7-3M16 3l5-1', lantern: 'M12 2v3M8.500 8h7L14 5h-4zM8.500 8L7 12l2 6h6l2-6-1.500-4M9 18l-1 3h8l-1-3M12 8v10'
};
export function places(ctx, plan, weddings) {
  const L = [], add = (id, cat, icon, ar, en, x, z, text, o = {}) => { if (Number.isFinite(x) && Number.isFinite(z)) L.push({ id, cat, icon, ar, en, x, z, text, ...o }); };
  const T = globalThis.KH_TIME, s = globalThis.KH_SHIFT?.spot?.(), Q = ctx.mods.find(m => m.Q)?.Q, M = plan.MAWQAF, N = plan.NC;
  add('mawqaf', 'play', 'bus', 'الموقف', 'Al Maw2af', (M.x0 + M.x1) / 2, 112, 'The microbus station. Work for the boss, or step in when the drivers fight.', { keys: 'G', main: true });
  if (s) add('shift', 'play', 'car', 'وردية الميكروباص', 'Microbus shift', s.x, s.z, 'Drive five stops, take the fares and give the right change. Or just ride along.', { keys: 'G drive · J ride' });
  if (globalThis.KH_MATCH) add('ahwa', 'play', 'cup', 'قهوة المعلم حسن', 'Al Ahwa', 24, -98, 'Tea, shisha, domino and tawla. On match night the whole square watches here.', { keys: 'G sit', main: true, live: globalThis.KH_MATCH.on, now: 'Match night' });
  add('kora', 'play', 'ball', 'ملعب الكورة', 'Football field', 90.5, 75.6, 'Street football with the boys of the quarter.', { keys: 'G', main: true });
  if (T) add('iftar', 'play', 'moon', 'فطار الصايم', 'Iftar run', -9.6, -102, 'Bring the meals to people before the maghrib cannon.', { keys: 'stand in the ring', soon: T.ramadan ? '' : 'Press Y to switch to Ramadan; it runs from 15:30 until sunset' });
  const show = globalThis.KH_ZAFFA?.show;
  if (show && !['off', 'leave', 'failed', 'gather'].includes(show.st.phase) && show.st.r) { const o = show.st.r.w(0, show.st.s ?? show.st.r.a0, {}); add('zaffa', 'play', 'ring', 'زفة', 'Wedding', o.x, o.z, 'A procession on ' + show.st.r.en + '. Dance with them!', { keys: 'stand in the ring', main: true, live: true, now: 'Now' }); }
  const sh = globalThis.KH_SHOP; if (sh) add('heroshop', 'food', 'shop', 'الحاج سوبر وأولاده', 'Hagg Super & Sons', sh.x, sh.z, 'Hero outfitters: weapons, suits, helmets, capes and horse armour. Buy with your own money and try it on.', { keys: 'G shop · I my gear', main: true });
  for (const p of globalThis.KH_TALABAT_PLACES?.() || []) add(p.id, p.cat, p.icon, p.ar, p.en, p.x, p.z, p.text, p);   // the rider stand, and the order he is carrying
  // Ramadan only: what the Ramadan modules put up (ramadan.js lists them once built)
  if (T?.ramadan) for (const p of globalThis.KH_RAMADAN_PLACES || []) { const table = p.id.startsWith('maeda'), own = p.id === 'iftar-cannon' ? 'cannon' : p.id === 'mesaharaty' ? 'drum' : null;
    add(p.id, own ? 'play' : 'see', own || (table ? 'moon' : 'lantern'), p.ar, p.en, p.x, p.z, own ? p.note : 'Ramadan only. ' + (table ? 'Long tables on the square; iftar is served to anyone at sunset.' : p.id === 'great-fanoos' ? 'The giant fanous hanging over the main road by the square.' : 'A lane of the old quarter hung close with lanterns.'), { main: p.id !== 'maeda2', ramadan: true, src: p }); }
  // food and shops
  const F = { hommos: ['حمص الشام', 'Hommos el sham'], corn: ['درة مشوي', 'Grilled corn'], potato: ['بطاطا', 'Sweet potato'] };
  for (const c of ctx.city.parts.street?.food?.carts || []) { const k = c.kind || c.id || c.item, n = F[k]; if (n) add('cart-' + k + L.length, 'food', 'cart', n[0], n[1], c.x, c.z, 'A cart on the corniche. Walk up and buy.', { keys: 'G' }); }
  if (N) { add('fuel', 'food', 'fuel', 'فيول أب', 'Fuel Up', 361, 1, 'Shop with fridges and shelves, coffee corner and ATM. The doors open by themselves.', { keys: 'G', main: true });
    add('wash', 'food', 'drops', 'غسيل عربيات', 'Car wash', 338, 26, 'Watch the cars go through the brushes and the foam.'); add('cafes', 'food', 'shop', 'كافيهات التجمع', 'Cafe strip', 311, 6, 'The cafes along New Cairo’s street.'); }
  // challenges: whatever the game has
  const R = { sky: ['متلمسش الأرض', 'Do not touch the ground', 'flag', 'Cross the river side without touching the ground.'], thief: ['حرامي الشنط', 'Bag thief', 'bag', 'Someone snatched a bag. Catch him!'] };
  for (const p of Q?.places || []) { if (!p.on) continue; if (p.id.startsWith('race-')) add(p.id, 'race', 'flag', 'سباق الأسطح', p.title, p.x, p.z, 'Race through the rings over the roofs.', { keys: 'G' }); else if (R[p.id]) add(p.id, 'race', R[p.id][2], R[p.id][0], R[p.id][1], p.x, p.z, R[p.id][3], { keys: 'G' });
    else if (p.id.startsWith('view-')) add(p.id, 'see', 'eye', 'منظر من فوق', 'Viewpoint: ' + ({ downtown: 'Downtown', nile: 'the Nile', old: 'Old Cairo', brick: 'the brick quarter' }[p.id.slice(5)] || ''), p.x, p.z, 'High up. Climb or swing there, then look out over the quarter.', { keys: 'G', high: p.y }); }
  // places to see
  add('square', 'see', 'jet', 'الميدان والنافورة', 'The square', -34, -98, 'Fountain, palms and gardens in the middle of downtown.', { main: true });
  add('bridge', 'see', 'bridge', 'الكوبري', 'The Nile bridge', -222, 43, 'Over the river to Dokki.', { main: true });
  add('mosque', 'see', 'dome', 'الجامع الكبير', 'The great mosque', 98, -20, 'In the heart of Old Cairo.');
  if (plan.HILL) add('tunnel', 'see', 'tunnel', 'نفق المقطم', 'Mokattam Tunnel', 184, 43, 'Through the hill to New Cairo.');
  if (N) { add('compound', 'see', 'gate', 'الكمبوند', 'Gated compound', N.compound.gate.x + 3, N.compound.gate.z, 'Guards at the gate, villas, lawns and a lagoon inside.', { main: true }); add('mall', 'see', 'shop', 'المول', 'The mall', (N.plaza.x0 + N.plaza.x1) / 2, (N.plaza.z0 + N.plaza.z1) / 2, 'Open plaza with fountains.'); }
  if (N) add('guc', 'see', 'gate', 'الجامعة الألمانية بالقاهرة', 'German University in Cairo', 378, 70, 'North of New Cairo: follow the avenue to its end and turn east along the wall. A fan-made likeness of the campus.', { main: true });
  for (const [id, x, z, n] of [['sayes1', -4.9, -18.5, 'Uncle Shaaban, downtown'], ['sayes2', -132.9, -18, 'Abu Karim, the corniche'], ['sayes3', 315.85, -43, 'Uncle Bayoumi, New Cairo']]) add(id, 'see', 'car', 'السايس', 'El Sayes', x, z, n + '. He guides the cars into their places.');
  return L;
}
