// Khayameya, the appliqué of the Cairo tent makers, drawn after how the real panels are built up: flat cloth shapes, each sewn down
// with a pale stitch, a pointed arch over an arabesque medallion, quarter medallions in the corners and a running border.
// One picture: three tall panels (512 x 896 each) and under them a valance with pointed tongues (1536 x 128, repeats sideways).
import { canvas } from './ramadan-kit.js';

const { sin, cos, PI } = Math, TAU = PI * 2;
const C = { red: '#9e231c', blue: '#14336a', green: '#14603f', cream: '#ecdfbe', gold: '#dd9b1f', black: '#21160f', sky: '#3c7fb0', rust: '#c4541f' };
export const ATLAS = { w: 1536, h: 1024, panel: 896 };

function pen(g) {
  const stitch = w => { g.strokeStyle = 'rgba(252,242,214,.85)'; g.lineWidth = w; g.stroke(); };
  const fill = (color, w = 2.2) => { g.fillStyle = color; g.fill(); stitch(w); };
  const star = (x, y, r, n, color, inner = .6, a0 = 0) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * PI / n, k = i % 2 ? r * inner : r; g[i ? 'lineTo' : 'moveTo'](x + cos(a) * k, y + sin(a) * k); } g.closePath(); fill(color); };
  // a ring of pointed leaves
  const petals = (x, y, r0, r1, n, color, fat = .55, a0 = 0) => { for (let i = 0; i < n; i++) { const a = a0 + i * TAU / n, h = PI / n * fat * 2, m = (r0 + r1) / 2; g.beginPath(); g.moveTo(x + cos(a) * r0, y + sin(a) * r0);
    g.quadraticCurveTo(x + cos(a - h) * m * 1.06, y + sin(a - h) * m * 1.06, x + cos(a) * r1, y + sin(a) * r1); g.quadraticCurveTo(x + cos(a + h) * m * 1.06, y + sin(a + h) * m * 1.06, x + cos(a) * r0, y + sin(a) * r0); g.closePath(); fill(color); } };
  const disc = (x, y, r, color) => { g.beginPath(); g.arc(x, y, r, 0, TAU); fill(color); };
  const medallion = (x, y, r, a, b) => { star(x, y, r, 16, C.cream, .86); disc(x, y, r * .82, a); petals(x, y, r * .42, r * .8, 12, C.cream, .62); petals(x, y, r * .46, r * .73, 12, b, .42);
    petals(x, y, r * .5, r * .66, 12, C.gold, .5, PI / 12); star(x, y, r * .46, 8, C.gold, .62); star(x, y, r * .34, 8, a, .66, PI / 8); petals(x, y, 0, r * .3, 8, C.cream, .7); disc(x, y, r * .09, b); };
  // a vine: a curling stem with leaves on both sides
  const vine = (x, y, sx, sy, color) => { const P = t => { const a = t * 3.9, k = 1 - t * .62; return [x + sx * (t * 46 + sin(a) * 30 * k), y + sy * (t * 92 - (1 - cos(a)) * 17 * k)]; };
    g.lineCap = 'round'; g.strokeStyle = 'rgba(252,242,214,.85)'; for (const [w, col] of [[11, 'rgba(252,242,214,.85)'], [7, color]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 24; i++) g[i ? 'lineTo' : 'moveTo'](...P(i / 24)); g.stroke(); }
    for (let i = 2; i < 23; i += 3) { const p = P(i / 24), q = P((i + 1) / 24), a = Math.atan2(q[1] - p[1], q[0] - p[0]) + (i % 2 ? 1.1 : -1.1), L = 25 - i * .5; g.beginPath(); g.moveTo(...p);
      g.quadraticCurveTo(p[0] + cos(a - .55) * L * .7, p[1] + sin(a - .55) * L * .7, p[0] + cos(a) * L, p[1] + sin(a) * L); g.quadraticCurveTo(p[0] + cos(a + .55) * L * .7, p[1] + sin(a + .55) * L * .7, ...p); fill(i % 2 ? C.gold : C.cream, 1.6); } };
  return { stitch, fill, star, petals, disc, medallion, vine };
}

function panel(g, x0, field, inner, accent) {
  const P = pen(g), W = 512, H = 896; g.save(); g.translate(x0, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip();
  g.fillStyle = field; g.fillRect(0, 0, W, H);
  // the border: a cream band with interlocking lozenges and eight-point stars
  g.beginPath(); g.rect(10, 10, W - 20, H - 20); P.stitch(5);
  g.fillStyle = C.black; g.fillRect(20, 20, W - 40, H - 40); g.fillStyle = field; g.fillRect(62, 62, W - 124, H - 124);
  const bead = (x, y, i) => { if (i % 2) { P.star(x, y, 19, 8, C.gold, .6); P.disc(x, y, 6, field); } else { g.beginPath(); g.moveTo(x, y - 20); g.lineTo(x + 20, y); g.lineTo(x, y + 20); g.lineTo(x - 20, y); g.closePath(); P.fill(accent); P.disc(x, y, 5, C.cream); } };
  for (let i = 0; i <= 10; i++) { const x = 41 + i * 43; bead(x, 41, i); bead(x, H - 41, i); }
  for (let i = 1; i < 20; i++) { const y = 41 + i * 40.7; bead(41, y, i); bead(W - 41, y, i); }
  g.beginPath(); g.rect(62, 62, W - 124, H - 124); P.stitch(4);
  // the pointed arch with its lobed edge
  const arch = k => { g.beginPath(); g.moveTo(90 + k, H - 90 - k); g.lineTo(90 + k, 330); g.bezierCurveTo(90 + k, 215 + k * .5, 190, 190 + k * .6, W / 2, 98 + k * 1.3); g.bezierCurveTo(W - 190, 190 + k * .6, W - 90 - k, 215 + k * .5, W - 90 - k, 330); g.lineTo(W - 90 - k, H - 90 - k); g.closePath(); };
  arch(0); P.fill(C.cream, 3); arch(13); P.fill(inner, 3); arch(30); P.stitch(2);
  for (let i = 0; i < 11; i++) { const y = 345 + i * 43; P.petals(104, y, 0, 15, 4, C.gold, .7); P.petals(W - 104, y, 0, 15, 4, C.gold, .7); }
  // spandrels above the arch
  for (const s of [1, -1]) { const x = s > 0 ? 62 : W - 62; g.save(); g.beginPath(); g.rect(62, 62, W - 124, 200); g.clip(); P.medallion(x, 62, 92, inner, accent); g.restore(); }
  P.star(W / 2, 80, 15, 8, C.gold, .5);
  // the field: medallion, two lesser ones, vines
  for (const s of [1, -1]) { P.vine(W / 2 - s * 22, 268, -s, -.62, accent); P.vine(W / 2 - s * 30, 640, -s, .8, accent); P.vine(W / 2 - s * 30, 352, -s * 1.15, -.3, C.green); P.vine(W / 2 - s * 30, 556, -s * 1.15, .3, C.green); }
  P.medallion(W / 2, 455, 150, field, accent); P.medallion(W / 2, 712, 66, accent, field); P.medallion(W / 2, 228, 50, accent, field);
  for (const s of [1, -1]) { P.medallion(W / 2 + s * 122, 772, 30, field, C.green); P.star(W / 2 + s * 120, 618, 16, 8, C.gold, .5); }
  g.restore();
}

export function khayameyaTexture() {
  return canvas(ATLAS.w, ATLAS.h, g => {
    panel(g, 0, C.red, C.blue, C.green); panel(g, 512, C.blue, C.red, C.rust); panel(g, 1024, C.green, C.red, C.blue);
    const P = pen(g), y = ATLAS.panel;
    // the valance: a straight head with small stars, pointed tongues below (the gaps are left clear)
    for (let i = 0; i < 24; i++) { const x = i * 64, col = [C.red, C.blue, C.green, C.gold][i % 4];
      g.beginPath(); g.moveTo(x + 2, y + 40); g.lineTo(x + 62, y + 40); g.lineTo(x + 62, y + 70); g.quadraticCurveTo(x + 58, y + 100, x + 32, y + 126); g.quadraticCurveTo(x + 6, y + 100, x + 2, y + 70); g.closePath(); P.fill(col, 3);
      P.petals(x + 32, y + 72, 0, 24, 8, C.cream, .6); P.disc(x + 32, y + 72, 6, col === C.gold ? C.red : C.gold); }
    g.fillStyle = C.black; g.fillRect(0, y + 2, ATLAS.w, 40);
    for (let i = 0; i < 48; i++) { const x = 16 + i * 32; if (i % 2) P.star(x, y + 22, 13, 8, C.cream, .55); else P.star(x, y + 22, 11, 4, C.gold, .5); }
    g.beginPath(); g.moveTo(0, y + 5); g.lineTo(ATLAS.w, y + 5); P.stitch(4); g.beginPath(); g.moveTo(0, y + 40); g.lineTo(ATLAS.w, y + 40); P.stitch(4);
    // weave and wear
    let k = 7; const R = () => (k = (k * 16807) % 2147483647) / 2147483647; g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 26000; i++) { g.fillStyle = R() < .5 ? 'rgba(255,240,210,.07)' : 'rgba(20,10,5,.11)'; const w = 2 + R() * 7, h = 1 + R(); g.fillRect(R() * ATLAS.w, R() * ATLAS.h, R() < .5 ? w : h, R() < .5 ? h : w); }
    for (let i = 0; i < 90; i++) { const x = R() * ATLAS.w, w = 14 + R() * 40, s = g.createLinearGradient(x, 0, x + w, 0); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(.5, R() < .5 ? 'rgba(0,0,0,.09)' : 'rgba(255,235,200,.06)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x, 0, w, ATLAS.panel); }
    g.globalCompositeOperation = 'source-over';
  }, { repeat: false });
}
