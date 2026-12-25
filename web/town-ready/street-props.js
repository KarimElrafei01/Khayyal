// Street furniture. Solid pieces are Sculta models; signs, posters and litter are built here. Local frame: origin on the ground, +z towards the road, +y up.
import { KERB } from './plan.js';
import { colBox } from './street-util.js';
import { MODELS } from './street-models.js';

export const SIGN_UV = {}; // filled from the atlas in street.js

// Downtown cast-iron lamp post: globe centre is 4.68 m above the pavement; the small arm points towards +z (the road)
export function lampPost(M, o = {}) { M.model(MODELS.lamp, null, .05); return 4.68; }

// traffic signal head facing +z; lens discs are emitted for instancing so they can change colour
export function signal(M, discs, group) {
  M.model(MODELS.trafficlight, null, .03);
  for (let i = 0; i < 3; i++) discs.push({ p: M.world(0, 3.3 - i * .3, .3), yaw: M.yaw(), group, slot: i });
}
export function railing(M, len, o = {}) { // sections of 1.7 m along +x
  const n = Math.max(1, Math.round(len / 1.7)), st = len / n;
  for (let i = 0; i < n; i++) M.at(i * st, 0, 0, 0, () => M.model(MODELS.railing, null, .1), st / 1.7 > 0 ? 1 : 1);
}
export function stripedBarrier(M) { M.model(MODELS.barrier, null, .04); }
export function bollard(M) { M.model(MODELS.bollard, null, .05); }
export function bin(M) { M.model(MODELS.bin, null, .08); }
export function elecBox(M, o = {}) { // wall cabinet, back at z=0 (wall), front at z=.3
  M.model(MODELS.elecbox, null, .06);
  if (o.poster !== undefined) M.quad('sign', [[-.28, .45, .312], [.28, .45, .312], [.28, 1.2, .312], [-.28, 1.2, .312]], 0xf0eadf, SIGN_UV['poster' + o.poster]);
  if (o.poster2 !== undefined) M.quad('sign', [[.05, 1.05, .314], [.35, 1.05, .314], [.35, 1.45, .314], [.05, 1.45, .314]], 0xe4ddd0, SIGN_UV['poster' + o.poster2]);
  M.quad('sign', [[-.36, 1.45, .308], [-.2, 1.45, .308], [-.2, 1.6, .308], [-.36, 1.6, .308]], 0xffffff, SIGN_UV.danger);
}
// street-name plate: plane at height y, facing +z (and the back to -z)
export function plate(M, name, w = .64, h = .2, y = 2.7, x = 0, z = 0) {
  const p = SIGN_UV[name]; M.quad('sign', [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], 0xe8eaf0, p, true);
  for (const s of [-1, 1]) M.box('paint', x + s * w / 2, y + h / 2, z, .018, h + .02, .018, 0x1a1f2a);
  M.box('paint', x, y + h + .006, z, w + .02, .014, .02, 0x1a1f2a); M.box('paint', x, y - .006, z, w + .02, .014, .02, 0x1a1f2a);
}
export function litterPiece(M, kind, yaw) {
  const cols = [0xa49d8c, 0x8a8272, 0x54728c, 0x8a6844, 0x948e80, 0x8c3424, 0x3e5c3a, 0xa87828];
  const c = cols[kind % cols.length];
  if (kind % 8 === 3) M.box('vc', 0, .015, 0, .25, .03, .18, c, yaw, .05, .0);
  else if (kind % 8 === 5) M.cyl('vc', 0, 0, 0, .04, .03, .11, c, 6, 0, 1.55, yaw);
  else if (kind % 8 === 2) M.box('vc', 0, .012, 0, .28, .02, .22, c, yaw, .1, .05);
  else if (kind % 8 === 7) M.sph('vc', 0, .03, 0, .045, .035, .045, c, 6, 5);
  else M.box('vc', 0, .007, 0, .2, .012, .15 + (kind % 3) * .03, c, yaw, .0, .05);
}
export const lampCollider = (x, z) => colBox(x, z, .34, .34, KERB, KERB + 4.8);
