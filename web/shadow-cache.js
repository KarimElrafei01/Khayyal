// Shadows of what stands still are drawn once and kept; every frame only the moving casters are drawn on top of a copy.
// Same map, same resolution, same picture. Which is which is found out by itself: every caster starts as "still" and is
// moved to "moving" for good when its place, its instances or its visibility keep changing.
// Layers: 1 = still, 2 = moving (three uses the shadow camera's own layers as soon as one above 0 is set).
import * as THREE from 'three';
export function cacheShadows(R, S, light) {
  const sm = R.shadowMap, draw = sm.render, gl = R.getContext(), cam = light.shadow.camera, STILL = 1, MOVING = 2, info = new WeakMap(); let still = [], cache = null, key = '', frame = 0, fresh = false;
  const fb = t => R.properties.get(t).__webglFramebuffer, at = new THREE.Vector3(NaN), stats = { still: 0, moving: 0, redraws: 0, frames: 0 };
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  // what would change its shadow
  const sign = o => { const e = o.matrixWorld.elements; return e[0] * 3.1 + e[1] * 7.7 + e[2] * 5.3 + e[4] * 2.3 + e[5] * 11.9 + e[12] * 17.1 + e[13] * 29.3 + e[14] * 41.7 + (o.isInstancedMesh ? o.count * 13 + o.instanceMatrix.version * 101 : 0) + (o.isBatchedMesh ? o._matricesTexture.version * 103 : 0) + o.geometry.id * 57 + (o.geometry.attributes.position?.version || 0) * 107; };
  const why = (o, w) => { if (stats.log) { let n = o; while (n && !n.name) n = n.parent; const k = w + ' ' + (n?.name || o.type); stats.log[k] = (stats.log[k] || 0) + 1; } };
  const move = o => { o.layers.disable(STILL); o.layers.enable(MOVING); info.get(o).moving = true; };
  function scan() {
    still = []; let n = 0;
    S.traverse(o => { if (!o.isMesh && !o.isLine && !o.isPoints) return; let i = info.get(o);
      if (!i) { if (!o.castShadow) return; info.set(o, i = { moving: false, sig: sign(o), vis: false, flips: 0, at: 0 }); if (o.isSkinnedMesh || o.customDepthMaterial || o.morphTargetInfluences) move(o); else o.layers.enable(STILL); fresh = true; }
      if (i.moving) n++; else still.push(o); });
    stats.still = still.length; stats.moving = n;
  }
  function changed() {
    let any = false;
    for (let k = still.length; k--;) { const o = still[k], i = info.get(o), v = o.castShadow && shown(o);
      if (v !== i.vis) { i.vis = v; any = true; why(o, 'shown'); if (frame - i.at > 240) { i.flips = 0; i.at = frame; } if (++i.flips > 6) { move(o); still.splice(k, 1); continue; } }
      if (v) { const s = sign(o); if (s !== i.sig) { i.sig = s; any = true; why(o, 'moved'); if (i.born && frame - i.born > 1) { move(o); still.splice(k, 1); } i.born ||= frame; } } }
    return any;
  }
  const blit = (from, to, w, h) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); };
  sm.render = function (lights, scene, camera) {
    if (!sm.enabled || !sm.autoUpdate && !sm.needsUpdate) return draw.call(sm, lights, scene, camera);
    if (stats.off) { cam.layers.set(0); fresh = true; return draw.call(sm, lights, scene, camera); } // for comparing
    frame++; stats.frames++; if (frame % 20 === 1) scan();
    const p = light.target.position; let redo = changed() || fresh || !cache || !light.shadow.map || cache.width !== light.shadow.map.width || p.distanceToSquared(at) > 1e-6; fresh = false;
    if (redo) {
      stats.redraws++; at.copy(p); cam.layers.set(STILL); draw.call(sm, lights, scene, camera); const m = light.shadow.map;
      if (!cache || cache.width !== m.width) { cache?.dispose(); cache = new THREE.WebGLRenderTarget(m.width, m.height); const d = cache.depthTexture = new THREE.DepthTexture(m.width, m.height, THREE.UnsignedIntType); d.format = THREE.DepthFormat; d.minFilter = d.magFilter = THREE.NearestFilter; R.initRenderTarget(cache); }
    }
    // the moving ones: instead of wiping the map, put the kept one there (three has just bound the map's framebuffer)
    const m = light.shadow.map, wipe = R.clear, a = fb(m), b = fb(cache);
    R.clear = () => { if (redo) blit(a, b, m.width, m.height); else { gl.colorMask(true, true, true, true); blit(b, a, m.width, m.height); } gl.bindFramebuffer(gl.FRAMEBUFFER, a); };
    cam.layers.set(MOVING); try { draw.call(sm, lights, scene, camera); } finally { R.clear = wipe; }
  };
  return stats;
}
