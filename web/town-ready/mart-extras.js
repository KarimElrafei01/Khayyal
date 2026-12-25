// The ATM and the coffee unit are made by their own modules (station-atm.js, station-coffee.js). Here they are only
// loaded, if they are there, and stood in place.
import * as THREE from 'three';

export async function loadExtra(file, fn) {
  try { const unit = await (await import(file))[fn](); return unit?.group ? unit : null; }
  catch (e) { if (!/dynamically imported module|Importing a module script failed/.test(String(e))) console.warn(file, 'not used:', String(e.stack || e).slice(0, 300)); return null; }
}
// stand a unit (front towards +z, base at its origin) with its back to the plane behind it, or at (x, z); returns its colliders in the world
export function placeUnit(unit, x, y, z, yaw) {
  const g = unit.group; g.position.set(x, y, z); g.rotation.y = yaw; g.updateMatrixWorld(true);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let local = unit.colliders;
  if (!local?.length) { const q = g.position.clone(), r = g.rotation.y; g.position.set(0, 0, 0); g.rotation.y = 0; g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); g.position.copy(q); g.rotation.y = r; g.updateMatrixWorld(true);
    local = [{ x0: b.min.x, x1: b.max.x, y0: b.min.y, y1: b.max.y, z0: b.min.z, z1: b.max.z }]; }
  return local.map(k => { const p = [[k.x0, k.z0], [k.x1, k.z0], [k.x0, k.z1], [k.x1, k.z1]].map(([u, v]) => [x + c * u + s * v, z - s * u + c * v]);
    return { x0: Math.min(...p.map(q => q[0])), x1: Math.max(...p.map(q => q[0])), y0: y + (k.y0 ?? 0), y1: y + (k.y1 ?? 1), z0: Math.min(...p.map(q => q[1])), z1: Math.max(...p.map(q => q[1])) }; });
}
// how far the unit reaches behind its origin
export function backOf(unit) { const b = new THREE.Box3().setFromObject(unit.group); return Math.max(0, -b.min.z); }
