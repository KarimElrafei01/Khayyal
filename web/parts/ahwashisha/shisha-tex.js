// The surface maps of the ahwa shisha, one 512 px layer per material, baked by work/life/shisha/bake.py
// (col: sqrt(linear/2) of the colour or tint; nor; orm: roughness factor/2, glow mask, ash noise), and the painted bands.
import * as THREE from 'three';

export const LAYER = { metal: 0, plate: 1, wood: 2, clay: 3, paper: 4, tobacco: 5, coal: 6, cloth: 7, iron: 8, smooth: 9, hose: 10, foil: 11 };
const N = 512, COUNT = 12, BASE = new URL('./', import.meta.url).href;

const G = new Float32Array(64 * 64); { let s = 9; for (let i = 0; i < G.length; i++) { s = (s * 16807) % 2147483647; G[i] = s / 2147483647; } }
// value noise, tileable when fx, fy are integers (u, v in 0..1)
export function noise(u, v, fx, fy, o = 0) {
  const x = u * fx, y = v * fy, ix = Math.floor(x), iy = Math.floor(y); let a = x - ix, b = y - iy; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  const g = (i, j) => G[((((j % fy) + fy) % fy + o * 7) % 64) * 64 + ((((i % fx) + fx) % fx + o * 13) % 64)];
  const p = g(ix, iy), q = g(ix + 1, iy), r = g(ix, iy + 1), t = g(ix + 1, iy + 1);
  return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b;
}
function paperLabel() {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#e8e0cc'; g.fillRect(0, 0, N, N);
  // v of the band repeats four times around; drawn flipped so it reads upright on the model
  g.translate(0, N); g.scale(1, -1);
  g.fillStyle = '#a8231d'; g.fillRect(0, N * .62, N, N * .2); g.fillStyle = '#1f6a3a'; g.fillRect(0, N * .14, N, N * .06); g.fillRect(0, N * .86, N, N * .04);
  g.fillStyle = '#33302a'; g.textAlign = 'center'; g.font = 'bold 54px serif'; g.fillText('معسل الخيّال', N / 2, N * .5);
  g.fillStyle = '#f1e9d2'; g.font = 'bold 34px serif'; g.fillText('★ سلوم فاخر ★', N / 2, N * .76);
  return g.getImageData(0, 0, N, N).data;
}

async function strip(name) {
  const bmp = await createImageBitmap(await (await fetch(BASE + 'shisha-' + name + '.webp')).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0); bmp.close();
  return new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer);
}

export async function makeMaps() {
  const [col, nor, orm] = await Promise.all(['col', 'nor', 'orm'].map(strip));
  // the printed paper band of the tobacco, lettered here
  const label = paperLabel(), base = LAYER.paper * N * N * 4;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = base + (j * N + i) * 4, k = (j * N + i) * 4, st = .82 + noise(i / N, j / N, 5, 5, 3) * .26;
    for (let c = 0; c < 3; c++) col[o + c] = Math.sqrt(Math.pow(Math.min(1, label[k + c] / 255 * st * (c === 2 ? .92 : 1)), 2.2) / 2) * 255;
  }
  const tex = d => { const t = new THREE.DataArrayTexture(d, N, N, COUNT); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return { col: tex(col), nor: tex(nor), orm: tex(orm) };
}

// painted flourishes on the glass, one strip per variant (u around the base, v up)
export function glassPaint() {
  const W = 512, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H * 4; const g = c.getContext('2d');
  const GOLD = '#e8b640', PALE = '#ffd978', WHITE = '#f4f1e6';
  const inks = [[GOLD, WHITE], [WHITE, GOLD], [GOLD, PALE], [GOLD, WHITE]];
  for (let k = 0; k < 4; k++) {
    const [a, b] = inks[k];
    g.save(); g.beginPath(); g.rect(0, H * k, W, H); g.clip(); g.translate(0, H * k); g.scale(W / 520, H / 72); g.lineCap = 'round';
    for (const [y, w, ink] of [[4, 2.4, a], [9, 1, b], [63, 1, b], [68, 2.4, a]]) { g.strokeStyle = ink; g.lineWidth = w; g.beginPath(); g.moveTo(0, y); g.lineTo(520, y); g.stroke(); }
    const petal = (x, y, ang, len, wid, ink) => { g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = ink; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(wid, len * .45, 0, len); g.quadraticCurveTo(-wid, len * .45, 0, 0); g.fill(); g.restore(); };
    for (let i = 0; i < 5; i++) {
      const x = 104 * i + 52, y = 36;
      for (let p = 0; p < 8; p++) petal(x, y, p * Math.PI / 4, 21, 9, a);
      for (let p = 0; p < 8; p++) petal(x, y, p * Math.PI / 4 + .39, 11, 5, b);
      g.fillStyle = a; g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.fill();
      // scrolls running to the next flower, with leaves and a bud
      for (const s of [-1, 1]) {
        g.strokeStyle = b; g.lineWidth = 2.3; g.beginPath(); g.moveTo(x + 24, y); g.bezierCurveTo(x + 40, y + s * 34, x + 64, y - s * 20, x + 52, y - s * 2); g.stroke();
        g.beginPath(); g.moveTo(x + 80, y); g.bezierCurveTo(x + 66, y + s * 30, x + 40, y + s * 14, x + 52, y + s * 8); g.stroke();
        petal(x + 40, y + s * 14, s > 0 ? -.7 : -2.44, 14, 6, a); petal(x + 66, y + s * 15, s > 0 ? .7 : 2.44, 12, 5, a);
        g.fillStyle = b; for (let d = 0; d < 3; d++) { g.beginPath(); g.arc(x + 45 + d * 7, y + s * 24 - s * Math.abs(d - 1) * -2, 1.6, 0, 7); g.fill(); }
      }
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 4; return t;
}
