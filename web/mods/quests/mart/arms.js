// Arms written over the posed skeleton just before drawing (the same way as quests/food.js): the wrist is aimed so that the grip lands on a wanted point.
import * as THREE from 'three';
const { sin, cos, max, min } = Math;
export function makeArms(ctx) {
  const { st, actor, hero, rig } = ctx, W = new THREE.Vector3(), G = new THREE.Vector3(), D = new THREE.Vector3(), aim = new THREE.Vector3(), off = new THREE.Vector3(0, .02, .09);
  let haveOff = false;
  const toLocal = (w, out) => { const dx = w.x - st.x, dz = w.z - st.z, s = sin(st.yaw), c = cos(st.yaw); return out.set(dx * c - dz * s, w.y - (st.base + st.y + st.off), dx * s + dz * c); };
  const grip = (side, out) => { const B = hero.bone; B['wrist.' + side].getWorldPosition(out); B['finger3-1.' + side].getWorldPosition(W); out.lerp(W, .8); const k = side === 'R' ? 1 : -1; out.x += cos(st.yaw) * .028 * k; out.z -= sin(st.yaw) * .028 * k; return out; };
  // R, L = { w, p (grip point in his own frame: +x his left, +z forward), ey, c }; bend = 0..1 crouch for low shelves, np = head nod
  const R = { w: 0, p: new THREE.Vector3(), ey: -1.3, c: .6 }, L = { w: 0, p: new THREE.Vector3(), ey: -1.6, c: .85 }, o = { bend: 0, lean: 0, np: 0 };
  function pose() {
    if (R.w < .01 && L.w < .01 && o.bend < .01 && Math.abs(o.np) < .005) { haveOff = false; actor.updateMatrixWorld(true); return; }
    const p = { ...st.cur }; p.h -= max(-.02, min(.3, st.dip)); p.np += o.np;
    if (o.bend > .01) { const b = o.bend; p.h -= .36 * b; p.pp += .34 * b; p.sp += .42 * b; p.np -= .4 * b; p.Lfz += .14 * b; p.Rfz -= .2 * b; p.Rfp += .7 * b; }
    p.sp += o.lean;
    if (R.w > .01) { p.Rik = R.w; p.Rtx = -(R.p.x - off.x); p.Rty = R.p.y - off.y; p.Rtz = R.p.z - off.z; p.Rey = R.ey; p.Rc += (R.c - p.Rc) * R.w; aim.set(-p.Rtx, p.Rty, p.Rtz); }
    if (L.w > .01) { p.Lik = L.w; p.Ltx = L.p.x; p.Lty = L.p.y; p.Ltz = L.p.z; p.Ley = L.ey; p.Lc += (L.c - p.Lc) * L.w; }
    rig.apply(p); actor.updateMatrixWorld(true);
    if (R.w > .99) { grip('R', G); toLocal(G, D).sub(aim); if (D.lengthSq() < .09) { off.lerp(D, haveOff ? .5 : 1); haveOff = true; } }
  }
  return { R, L, o, pose, grip, toLocal, clear() { R.w = L.w = o.bend = o.lean = o.np = 0; haveOff = false; } };
}
