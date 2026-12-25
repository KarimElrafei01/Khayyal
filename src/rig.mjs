// Skeleton of Khayyal in bind pose (A-pose, facing +z, metres). Shared by the sculptor and the page.
const s50 = Math.sin(50 * Math.PI / 180), c50 = Math.cos(50 * Math.PI / 180);
export const AD = [c50, -s50, 0.03], SH = [.200, 1.462, -.018], ad = (o, l) => [o[0] + AD[0] * l, o[1] + AD[1] * l, o[2] + AD[2] * l], EL = ad(SH, .285), WR = ad(EL, .262);
export const HJ = [.085, .950, -.004], KN = [.096, .505, .010], AN = [.112, .088, -.022], TO = [.124, .030, .092];
const m = p => [-p[0], p[1], p[2]];
export const FING = [[.031, .072, .0088], [.0105, .083, .0092], [-.0100, .077, .0088], [-.0290, .060, .0078]]; // z offset, length, radius
export const BONES = [['hips', null, [0, 1.0, 0]], ['spine', 'hips', [0, 1.12, -.008]], ['chest', 'spine', [0, 1.28, -.014]], ['neck', 'chest', [0, 1.525, -.022]], ['head', 'neck', [0, 1.625, 0]]];
for (const [S, f] of [['L', p => p], ['R', m]]) { BONES.push(['clav' + S, 'chest', f([.03, 1.47, -.01])], ['arm' + S, 'clav' + S, f(SH)], ['elbM' + S, 'arm' + S, f(EL)], ['fore' + S, 'arm' + S, f(EL)], ['hand' + S, 'fore' + S, f(WR)]);
  FING.forEach(([z, l], i) => { const b = ad(WR, .092); b[2] += z; const n = ad(WR, .092 + l * .5); n[2] += z; BONES.push([`f${i}a${S}`, 'hand' + S, f(b)], [`f${i}b${S}`, `f${i}a${S}`, f(n)]); }); const t = ad(WR, .028); t[2] += .034; BONES.push(['tha' + S, 'hand' + S, f(t)]); const t2 = ad(WR, .058); t2[2] += .058; BONES.push(['thb' + S, 'tha' + S, f(t2)]);
  BONES.push(['thigh' + S, 'hips', f(HJ)], ['kneM' + S, 'thigh' + S, f(KN)], ['shin' + S, 'thigh' + S, f(KN)], ['foot' + S, 'shin' + S, f(AN)], ['toe' + S, 'foot' + S, f(TO)]); }
export const IDX = Object.fromEntries(BONES.map((b, i) => [b[0], i]));
