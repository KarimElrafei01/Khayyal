// The wedding clothes: one painted atlas (six strips) and its relief, drawn once when the first wedding comes.
// 0 band vest (red velvet, gold embroidery)  1 ivory satin with lace  2 veil tulle  3 groom's shirt front and bow tie  4 bright appliqué  5 sash and gold
import * as THREE from 'three';
// 6 mouths (grin, singing) and a moustache  7 plain cloth (takes the wearer's colour)  8 bodice lace
export const W = 1024, SH = 320, STRIPS = 9, H = SH * STRIPS;
export async function costumeAtlas(pause = async () => {}) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, TAU = Math.PI * 2;
  const strip = (i, f) => { g.save(); g.translate(0, i * SH); g.beginPath(); g.rect(0, 0, W, SH); g.clip(); f(); g.restore(); };
  const grain = (n, a, col) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${col},${r() * a})`; g.fillRect(r() * W, r() * SH, 1 + r() * 2, 1 + r() * 2); } };
  const curl = (x, y, R, dir) => { g.beginPath(); for (let k = 0; k <= 30; k++) { const t = k / 30, a = t * 4.6 * dir, q = R * (1 - t * .8); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.stroke(); };
  const flower = (x, y, R, petal, heart, n = 6) => { g.fillStyle = petal; for (let k = 0; k < n; k++) { g.beginPath(); g.ellipse(x + Math.cos(k / n * TAU) * R * .55, y + Math.sin(k / n * TAU) * R * .55, R * .48, R * .26, k / n * TAU, 0, TAU); g.fill(); } g.fillStyle = heart; g.beginPath(); g.arc(x, y, R * .25, 0, TAU); g.fill(); };
  const goldBand = (y, h) => { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#8a6420'); gr.addColorStop(.45, '#f0d27a'); gr.addColorStop(1, '#8a6420'); g.fillStyle = gr; g.fillRect(0, y, W, h); g.fillStyle = '#5a3c10'; for (let x = 0; x < W; x += 9) g.fillRect(x, y + h * .25, 3, h * .5); };
  strip(0, () => { g.fillStyle = '#6e0d18'; g.fillRect(0, 0, W, SH); grain(9000, .22, '0,0,0'); grain(5000, .14, '255,120,120');
    goldBand(6, 16); goldBand(SH - 26, 20); g.strokeStyle = '#e8c465'; g.lineWidth = 4; g.lineCap = 'round';
    for (let x = 32; x < W; x += 64) { curl(x - 14, SH * .42, 17, 1); curl(x + 14, SH * .42, 17, -1); flower(x, SH * .66, 17, '#e8c465', '#2c6e54', 8); g.fillStyle = '#f4dd96'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + 32, SH * .24 + k * 22, 4, 0, TAU); g.fill(); } }
    for (const dx of [-52, 52]) { g.fillStyle = '#3a0509'; g.fillRect(W / 2 + dx - 9, 0, 18, SH); for (let y = 30; y < SH - 30; y += 26) flower(W / 2 + dx, y, 12, '#f0d27a', '#8a6420', 6); }
    g.fillStyle = '#d9cfae'; g.fillRect(W / 2 - 40, 0, 80, SH); g.strokeStyle = '#a89870'; g.lineWidth = 2; for (let y = 0; y < SH; y += 14) { g.beginPath(); g.moveTo(W / 2 - 40, y); g.lineTo(W / 2 + 40, y + 6); g.stroke(); } });
  // skirt: smooth ivory satin, a deep lace border and scalloped hem, a few blossoms rising from it
  strip(1, () => { g.fillStyle = '#f1ede4'; g.fillRect(0, 0, W, SH); for (let x = 0; x < W; x += 128) { const gr = g.createLinearGradient(x, 0, x + 128, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,253,246,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x, 0, 128, SH); }
    for (let i = 0; i < 90; i++) { const x = r() * W, y = SH * (.62 + .3 * r()); flower(x, y, 5 + r() * 8 * (y / SH), 'rgba(255,255,255,.95)', 'rgba(205,190,150,.9)', 6); }
    g.fillStyle = '#faf8f2'; g.fillRect(0, SH - 52, W, 40); g.strokeStyle = 'rgba(160,150,125,.8)'; g.lineWidth = 2;
    for (let x = 0; x < W; x += 32) { flower(x + 16, SH - 36, 14, '#ffffff', '#cbbb8c', 8); curl(x, SH - 30, 8, 1); curl(x + 1, SH - 46, 6, -1); }
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fillRect(0, SH - 12, W, 12); g.globalCompositeOperation = 'source-over';
    for (let x = 0; x < W; x += 32) { g.fillStyle = '#fbfaf5'; g.beginPath(); g.arc(x + 16, SH - 13, 13, 0, Math.PI); g.fill(); g.fillStyle = '#c9a862'; g.beginPath(); g.arc(x + 16, SH - 7, 2.5, 0, TAU); g.fill(); } });
  // veil: nearly clear tulle, fine dots, a lace edge
  strip(2, () => { g.clearRect(0, 0, W, SH); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 0, W, SH); g.fillStyle = 'rgba(255,255,255,.55)'; for (let y = 8; y < SH - 40; y += 30) for (let x = (y / 30 % 2) * 15; x < W; x += 30) { g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); }
    for (let x = 0; x < W; x += 32) { flower(x + 16, SH - 18, 15, 'rgba(255,255,255,.95)', 'rgba(220,210,180,1)', 8); } g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, SH - 34, W, 3); });
  // the groom's suit: black wool, satin lapels, white shirt, bow tie, buttons, boutonniere, pocket square
  strip(3, () => { const Y = y => (1.56 - y) / .66 * SH, cx = W / 2, P = (pts, f) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](cx + x, Y(y))); g.closePath(); g.fillStyle = f; g.fill(); };
    g.fillStyle = '#15171e'; g.fillRect(0, 0, W, SH); grain(9000, .12, '130,140,170');
    P([[-52, 1.54], [52, 1.54], [4, 1.17], [-4, 1.17]], '#f7f6f2'); g.strokeStyle = 'rgba(120,118,110,.55)'; g.lineWidth = 2; for (const d of [-7, 7]) { g.beginPath(); g.moveTo(cx + d, Y(1.46)); g.lineTo(cx + d * .3, Y(1.2)); g.stroke(); }
    g.fillStyle = '#30323a'; for (const y of [1.4, 1.33, 1.26]) { g.beginPath(); g.arc(cx, Y(y), 3, 0, TAU); g.fill(); }
    for (const k of [-1, 1]) { P([[k * 52, 1.545], [k * 78, 1.44], [k * 58, 1.425], [k * 72, 1.39], [k * 4, 1.17], [k * 30, 1.34], [k * 40, 1.50]], '#343846'); g.strokeStyle = '#6b7188'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx + k * 78, Y(1.44)); g.lineTo(cx + k * 58, Y(1.425)); g.lineTo(cx + k * 72, Y(1.39)); g.lineTo(cx + k * 4, Y(1.17)); g.stroke();
      P([[0, 1.485], [k * 34, 1.515], [k * 34, 1.455]], '#08080b'); P([[k * 52, 1.55], [k * 14, 1.505], [k * 36, 1.53]], '#ffffff'); }
    P([[-7, 1.50], [7, 1.50], [7, 1.47], [-7, 1.47]], '#14141a');
    g.strokeStyle = '#04040a'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, Y(1.17)); g.lineTo(cx + 6, Y(.9)); g.stroke(); for (const y of [1.13, 1.05]) { g.fillStyle = '#4a4e5c'; g.beginPath(); g.arc(cx + 11, Y(y), 6, 0, TAU); g.fill(); }
    for (const k of [-1, 1]) { g.fillStyle = '#05050a'; g.fillRect(cx + k * 96 - 30, Y(1.02), 60, 4); }
    P([[62, 1.385], [92, 1.385], [88, 1.40], [80, 1.39], [74, 1.405], [68, 1.39]], '#ffffff'); g.fillStyle = '#05050a'; g.fillRect(cx + 56, Y(1.383), 44, 3);
    flower(cx - 70, Y(1.40), 19, '#fbf9f2', '#d8c98f', 8); flower(cx - 70, Y(1.40), 10, '#fff', '#cdb96f', 6); g.strokeStyle = '#3d6a3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 70, Y(1.375)); g.lineTo(cx - 66, Y(1.34)); g.stroke(); });
  strip(4, () => { const C = ['#c8102e', '#f2b705', '#0b6e4f', '#1c3f94', '#e8e2d0', '#d4541c']; for (let x = 0, i = 0; x < W; x += 64, i++) { g.fillStyle = C[i % 6]; g.fillRect(x, 0, 64, SH); for (let y = 24; y < SH; y += 56) { g.fillStyle = C[(i + 2) % 6]; g.beginPath(); g.moveTo(x + 32, y - 24); g.lineTo(x + 58, y); g.lineTo(x + 32, y + 24); g.lineTo(x + 6, y); g.fill(); flower(x + 32, y, 14, C[(i + 4) % 6], '#fff3d0', 8); } g.fillStyle = '#f0d27a'; g.fillRect(x, 0, 4, SH); } goldBand(SH - 22, 18); goldBand(4, 12); });
  strip(5, () => { for (let y = 0, i = 0; y < SH * .7; y += 26, i++) { g.fillStyle = ['#a5101f', '#e0b84e', '#0f5c46', '#e0b84e'][i % 4]; g.fillRect(0, y, W, 26); } grain(5000, .2, '0,0,0'); const gr = g.createLinearGradient(0, SH * .7, 0, SH); gr.addColorStop(0, '#fbe6a0'); gr.addColorStop(.5, '#c99a3a'); gr.addColorStop(1, '#f2d47e'); g.fillStyle = gr; g.fillRect(0, SH * .7, W, SH * .3); for (let x = 12; x < W; x += 24) flower(x, SH * .85, 11, '#fff2c0', '#9a7420', 6); });
  // mouths (painted over the face: the city's faces are still), in cells 256 wide
  strip(6, () => { g.clearRect(0, 0, W, SH); const lip = '#8e4a42';
    { const cx = 128, cy = 160; g.fillStyle = '#4a1c18'; g.beginPath(); g.moveTo(cx - 92, cy - 22); g.quadraticCurveTo(cx, cy - 4, cx + 92, cy - 22); g.quadraticCurveTo(cx, cy + 86, cx - 92, cy - 22); g.fill();
      g.save(); g.clip(); g.fillStyle = '#f4eee3'; g.fillRect(cx - 100, cy - 30, 200, 56); g.restore();
      g.strokeStyle = lip; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 100, cy - 30); g.quadraticCurveTo(cx - 40, cy - 8, cx, cy - 14); g.quadraticCurveTo(cx + 40, cy - 8, cx + 100, cy - 30); g.stroke(); g.lineWidth = 20; g.beginPath(); g.moveTo(cx - 92, cy - 20); g.quadraticCurveTo(cx, cy + 88, cx + 92, cy - 20); g.stroke(); }
    { const cx = 384, cy = 160; g.fillStyle = lip; g.beginPath(); g.ellipse(cx, cy + 6, 78, 92, 0, 0, TAU); g.fill(); g.fillStyle = '#2c0d0c'; g.beginPath(); g.ellipse(cx, cy + 6, 60, 74, 0, 0, TAU); g.fill(); g.save(); g.clip(); g.fillStyle = '#f0e8da'; g.fillRect(cx - 60, cy - 70, 120, 34); g.fillStyle = '#a5443f'; g.beginPath(); g.ellipse(cx, cy + 70, 46, 34, 0, 0, TAU); g.fill(); g.restore(); }
    { const cx = 640, cy = 128; g.fillStyle = '#241810'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy - 46); g.quadraticCurveTo(cx + k * 66, cy - 40, cx + k * 112, cy + 36); g.quadraticCurveTo(cx + k * 56, cy + 8, cx, cy + 6); g.closePath(); g.fill(); } g.strokeStyle = 'rgba(70,52,40,.8)'; g.lineWidth = 4; for (let i = 0; i < 90; i++) { const k = r() < .5 ? -1 : 1, t = r(), x = cx + k * t * 110, y = cy - 22 + t * t * 46 + (r() - .5) * 26 * (1 - t * .7); g.beginPath(); g.moveTo(x, y); g.lineTo(x + k * (8 + r() * 10), y + 6 + r() * 8); g.stroke(); } } });
  strip(7, () => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, SH); for (let x = 0; x < W; x += 64) { const gr = g.createLinearGradient(x, 0, x + 64, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, 'rgba(60,50,40,.09)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, 0, 64, SH); } g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, SH - 26, W, 3); g.fillRect(0, SH - 16, W, 2); });
  strip(8, () => { g.fillStyle = '#f4f0e8'; g.fillRect(0, 0, W, SH); g.strokeStyle = 'rgba(170,155,120,.55)'; g.lineWidth = 2; for (let i = 0; i < 260; i++) curl(r() * W, r() * SH, 5 + r() * 9, r() < .5 ? 1 : -1); for (let i = 0; i < 260; i++) flower(r() * W, r() * SH, 6 + r() * 8, 'rgba(255,255,255,.95)', 'rgba(200,185,140,.95)', 5 + (r() * 3 | 0)); g.fillStyle = '#d9cfa8'; for (let i = 0; i < 500; i++) g.fillRect(r() * W, r() * SH, 3, 3); });
  // relief from the painted light and shade (in bands, a frame apart)
  await pause();
  const n = document.createElement('canvas'); n.width = W; n.height = H; const ng = n.getContext('2d'), a = g.getImageData(0, 0, W, H).data, out = ng.createImageData(W, H), L = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) L[i] = (a[i * 4] * .3 + a[i * 4 + 1] * .6 + a[i * 4 + 2] * .1) / 255 * (a[i * 4 + 3] / 255);
  await pause();
  for (let y = 0; y < H; y++) { if (y % SH === SH - 1) await pause(); for (let x = 0; x < W; x++) { const i = y * W + x, dx = L[y * W + (x + 1) % W] - L[y * W + (x + W - 1) % W], dy = L[Math.min(H - 1, y + 1) * W + x] - L[Math.max(0, y - 1) * W + x], k = 1.6, l = Math.hypot(dx * k, dy * k, 1); const d = out.data, o = i * 4; d[o] = (-dx * k / l) * 127 + 128; d[o + 1] = (dy * k / l) * 127 + 128; d[o + 2] = (1 / l) * 127 + 128; d[o + 3] = 255; } }
  ng.putImageData(out, 0, 0);
  const tex = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  return { map: tex(c, true), normal: tex(n, false) };
}
