// Textures made in code, seeded (no random calls from the browser).
import * as THREE from 'three';
let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

// Hair strands for the mane, tail and forelock cards. Channels: r = coverage (alpha), g = strand brightness, b = luminous strand flag.
// u runs across the card, v along it (root at v = 0).
export function makeHairTexture() {
  const W = 512, H = 1024, TW = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.lineCap = 'round'; x.lineJoin = 'round';
  for (let tile = 0; tile < 2; tile++) {
    const N = 62 + Math.floor(rnd() * 26), S = [], ox = tile * TW, locks = Array.from({ length: 7 }, () => 14 + rnd() * (TW - 28));
    for (let i = 0; i < N; i++) { const lk = locks[Math.floor(rnd() * 7)]; S.push({ x0: Math.min(TW - 8, Math.max(8, lk + (rnd() + rnd() - 1) * 20)), a: 1 + 5 * rnd(), f: .5 + 1.6 * rnd(), p: rnd() * 6.28, w: 1.1 + 1.3 * rnd(), L: .5 + .5 * Math.pow(rnd(), .55), br: .2 + .8 * rnd(), lum: rnd() < .04 ? 255 : 0, drift: (rnd() - .5) * 18 }); }
    S.sort((a, b) => a.br - b.br);
    for (const s of S) { x.strokeStyle = `rgb(255,${Math.round(s.br * 255)},${s.lum})`; let px = null; const M = 56; for (let k = 0; k <= M; k++) { const t = k / M, y = t * s.L * H, xx = ox + Math.min(TW - 3, Math.max(3, s.x0 + s.a * Math.sin(s.f * 6.28 * t + s.p) * (.3 + t) + s.drift * t * t)), wd = Math.max(.55, s.w * (t > .5 ? 1 - Math.pow((t - .5) / .5, 1.4) * .75 : 1)); if (px) { x.lineWidth = wd; x.beginPath(); x.moveTo(px[0], px[1]); x.lineTo(xx, y); x.stroke(); } px = [xx, y]; } }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

// Woven cloth, leather grain and brass: height maps are done in the shader; this makes only the saddle-cloth pattern strip, a woven border of interlaced stars (no text).
