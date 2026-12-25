// Where the viewpoints and the kites are. Positions are in metres; every tie point is on something solid (see tests.js "nothing floats").
export const HOODS = {
  downtown: { name: 'Downtown', ar: 'وسط البلد', short: 'Downtown', colors: [0xffe08a, 0xff6a2a], colorName: 'amber' },
  nile: { name: 'The Nile Corniche', ar: 'الكورنيش', short: 'the Corniche', colors: [0xff8ad8, 0x7048ff], colorName: 'lotus' },
  old: { name: 'Old Cairo', ar: 'القاهرة القديمة', short: 'Old Cairo', colors: [0xffc040, 0xff2e2e], colorName: 'lantern red' },
  brick: { name: 'The Red-Brick Quarter', ar: 'الحي الشعبي', short: 'the Red-Brick Quarter', colors: [0xd8ff50, 0x10c884], colorName: 'mint leaf' },
  october: { name: 'The October Flyover', ar: 'كوبري أكتوبر', short: 'the flyover', colors: [0xffe08a, 0xff6a2a], colorName: 'amber' },
  tunnel: { name: 'Mokattam Tunnel', ar: 'نفق المقطم', short: 'the tunnel', colors: [0xffe08a, 0xff6a2a], colorName: 'amber' },
  west: { name: 'Dokki', ar: 'الدقي', short: 'Dokki', colors: [0xd8ff50, 0x10c884], colorName: 'mint leaf' },
  newer: { name: 'New Cairo', ar: 'القاهرة الجديدة', short: 'New Cairo', colors: [0xff8ad8, 0x7048ff], colorName: 'lotus' }
};
export const ORDER = ['downtown', 'nile', 'old', 'brick'];

// at: where he stands (feet). yaw: the way the view faces. path / look: the camera flight (Catmull-Rom through these, from and back to the follow camera)
export const VIEWS = [
  { zone: 'downtown', what: 'the palace portico', at: [0, 15.45, -126.45], yaw: 0,
    path: [[-13, 19, -119], [-22, 30, -96], [-3, 40, -92], [20, 27, -100], [13, 20, -113]],
    look: [[-4, 12, -105], [2, 6, -55], [2, 2, -5], [-2, 14, -131], [0, 16, -128]] },
  { zone: 'nile', what: 'the riverside tower', at: [-118.2, 48.1, 87], yaw: -Math.PI / 2,
    path: [[-112, 55, 64], [-134, 60, 58], [-152, 52, 76], [-146, 56, 102], [-126, 56, 96]],
    look: [[-160, 14, 62], [-215, 16, 43], [-190, -3, 0], [-118, 40, 76], [-135, 30, 70]] },
  { zone: 'old', what: 'the great gate', at: [82.85, 16.2, -108.6], yaw: 0,
    path: [[79, 21, -118], [66, 27, -108], [72, 36, -82], [100, 34, -80], [97, 24, -108]],
    look: [[96, 10, -70], [104, 9, -55], [104, 12, -20], [82, 12, -106], [88, 12, -75]] },
  { zone: 'brick', what: 'the pigeon roof', at: [81.0, 38.25, 164], yaw: -Math.PI / 2,
    path: [[87, 45, 156], [78, 50, 144], [62, 50, 166], [70, 46, 190], [90, 46, 182]],
    look: [[40, 30, 170], [10, 14, 185], [0, 12, 190], [86, 38, 166], [70, 30, 160]] }
];

// k: kite centre; t: where the string is tied. lamp: tie to the lamp nearest [x, z] and hang below it. yaw: the way the paper faces
export const KITES = [
  { zone: 'downtown', where: 'under the arch of the alley gate', k: [64.6, 3.3, -40.6], t: [64.6, 5.4, -40.6], yaw: 1.57 },
  { zone: 'downtown', where: 'on a roof water tank above the main road', k: [-15.1, 30.9, .5], t: [-15.6, 29.66, -.1], yaw: 1.57 },
  { zone: 'downtown', where: 'off a parapet, high over the main road', k: [-7.3, 29.0, -6], t: [-9.62, 28.28, -6], yaw: 0 },
  { zone: 'downtown', where: 'caught on the square fountain', k: [-33.7, 4.1, -98.5], t: [-34.25, 3.1, -98.75], yaw: 0 },
  { zone: 'downtown', where: 'in a low court behind tall houses', k: [-42.2, 18.0, -71.3], t: [-42.7, 16.75, -71.8], yaw: 0 },
  { zone: 'nile', where: 'on the railing of the old bridge', k: [-205, 2.7, 48.4], t: [-205, 1.25, 49.8], yaw: 0 },
  { zone: 'nile', where: 'on a tower roof', k: [-80.1, 42.1, 25.4], t: [-80.5, 40.9, 25], yaw: -1.57 },
  { zone: 'nile', where: 'on the river parapet', k: [-145.75, 2.55, -60], t: [-146.05, 1.25, -60], yaw: 1.57 },
  { zone: 'nile', where: 'on a roof above the corniche', k: [-105.4, 31.35, 20.4], t: [-105.8, 30.13, 19.9], yaw: -1.57 },
  { zone: 'nile', where: 'on a villa roof on the garden street', k: [-81.4, 10.45, -9.6], t: [-81.8, 9.25, -10], yaw: 1.57 },
  { zone: 'old', where: 'inside the arch of the great gate', k: [78.3, 3.9, -102.9], t: [78.3, 7, -102.9], yaw: 0 },
  { zone: 'old', where: 'on a stair hut by the city gate', k: [96.3, 18.0, -84.3], t: [96.7, 16.78, -84.7], yaw: 0 },
  { zone: 'old', where: 'on a roof under the city wall', k: [147.1, 11.45, -4.4], t: [147.5, 10.24, -4.7], yaw: -1.57 },
  { zone: 'old', where: 'hanging into a narrow alley', k: [90.4, 3.5, -78.6], t: [90, 11.8, -80.3], yaw: 1.57 },
  { zone: 'old', where: 'on the roof by the old fountain house', k: [109.6, 12.5, 15], t: [109.3, 11.36, 14.7], yaw: 1.57 },
  { zone: 'brick', where: 'on the pigeon loft', k: [87.8, 42.15, 167.5], t: [88.8, 40.96, 167.9], yaw: -1.57, via: 3 },
  { zone: 'brick', where: 'on a tank over the east lane', k: [95.6, 28.3, 124.6], t: [95.2, 27.06, 124.2], yaw: 0 },
  { zone: 'brick', where: 'under a lamp in the long lane', k: [20, 3.4, 186], lamp: [20, 186], yaw: 1.57 },
  { zone: 'brick', where: 'on a corner roof, far west', k: [-85.3, 27.1, 222.4], t: [-84.4, 25.9, 222.8], yaw: 0 },
  { zone: 'brick', where: 'under a lamp in the east lane', k: [69, 3.4, 100], lamp: [69, 100], yaw: 0 }
];
