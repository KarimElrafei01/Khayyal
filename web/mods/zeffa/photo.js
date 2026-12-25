// The group photo at the end: everybody turns to the camera, one picture is taken from the game itself and shown as a print.
import * as THREE from 'three';
export function makePhoto(ctx, show) {
  const { S, R, st } = ctx, cam = new THREE.PerspectiveCamera(46, 16 / 10, .1, 200);
  let wait = 0, el = null, left = 0, url = null;
  function ask(delay) { wait = delay; }
  function draw(dt) {
    if (left > 0 && (left -= dt) <= 0) el?.remove();
    if (wait <= 0 || (wait -= dt) > 0 || show.st.phase === 'off') return;
    const bride = show.cast.find(m => m.role === 'bride' && m.p.vis), groom = show.cast[1]; if (!bride) return;
    const cx = (bride.x + groom.x) / 2, cz = (bride.z + groom.z) / 2, y = bride.y, yaw = groom.yaw, front = [cx + Math.sin(yaw) * 4.6, cz + Math.cos(yaw) * 4.6];
    cam.aspect = R.domElement.width / R.domElement.height; cam.position.set(front[0], y + 2.1, front[1]); cam.lookAt(cx, y + 1.0, cz); cam.updateProjectionMatrix();
    show.folk.tidy(cam); R.render(S, cam); url =   // the crowds are packed for this camera first
    R.domElement.toDataURL('image/jpeg', .9);
    el?.remove(); el = document.createElement('div');
    el.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:7;background:#fbf7ee;padding:10px 10px 8px;border-radius:4px;box-shadow:0 8px 30px #000a;transform:rotate(-3deg);text-align:center;font:700 14px system-ui,sans-serif;color:#2a1c10;pointer-events:none';
    el.innerHTML = `<img src="${url}" style="width:min(340px,40vw);display:block"><div dir="rtl" style="margin-top:6px">صورة مع العرسان</div><div style="font-weight:500">A photo with the bride and groom</div>`;
    document.body.append(el); left = 9;
  }
  return { ask, draw, reset() { wait = 0; left = 0; el?.remove(); }, get url() { return url; } };
}
