// He gets wet: the suit (and the horse) darken and shine, and water splashes off his real shape, taken from his bones.
import * as THREE from 'three';

export const BODY = 20;    // splash points handed to the particle shader

const HERO = [['head', .13], ['neck01', .08], ['spine01', .2], ['spine03', .18], ['spine05', .17], ['shoulder01.L', .11], ['shoulder01.R', .11], ['lowerarm01.L', .06], ['lowerarm01.R', .06],
  ['wrist.L', .05], ['wrist.R', .05], ['upperleg02.L', .1], ['upperleg02.R', .1], ['lowerleg01.L', .08], ['lowerleg01.R', .08], ['foot.L', .08], ['foot.R', .08], ['upperarm01.L', .08], ['upperarm01.R', .08], ['pelvis.L', .14]];

// one hero, one shine: every source of water sets its own level and the wettest wins
const uSoak = { value: 0 }, done = new WeakSet(), levels = [];
export function makeSoak(root, points) {
  const me = levels.push(0) - 1;
  let scene = null, hero = null, horse = null, riders = null; const v = new THREE.Vector3();
  const wetten = m => {
    if (done.has(m) || !m.isMeshStandardMaterial) return; done.add(m);
    const before = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (sh, r) => { before.call(m, sh, r); sh.uniforms.uSoak = uSoak;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSoak;')
        .replace('#include <lights_physical_fragment>', 'diffuseColor.rgb *= 1. - .38 * uSoak; roughnessFactor = mix(roughnessFactor, roughnessFactor * .3 + .03, uSoak);\n#include <lights_physical_fragment>')
        .replace('#include <opaque_fragment>', '{ float fr = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 3.); outgoingLight += vec3(.2, .28, .42) * fr * uSoak; }\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => key() + '|soak'; m.needsUpdate = true;
  };
  const find = () => {
    if (!scene) { let o = root; while (o.parent) o = o.parent; if (!o.isScene) return false; scene = o; }
    if (!hero) { const suit = scene.getObjectByName('suit'); if (suit?.skeleton) { const B = Object.fromEntries(suit.skeleton.bones.map(b => [b.name, b]));
      hero = HERO.map(([n, r]) => [B[n] || B[n.replace('.', '')], r]).filter(p => p[0]);
      let top = suit; while (top.parent && top.parent !== scene) top = top.parent; top.traverse(o => o.isMesh && o.name !== 'shadow' && wetten(o.material)); } }
    if (!horse) { const h = scene.getObjectByName('Horse'); if (h) { let sk = null; h.traverse(o => { if (o.isSkinnedMesh) { sk = o.skeleton; wetten(o.material); } });
      if (sk) { const L = sk.bones.filter(b => !/IK|Pole|ear|eye|mouth|jaw/i.test(b.name)); horse = { mesh: h, bones: Array.from({ length: 10 }, (_, i) => L[Math.floor(i * L.length / 10)]) }; } } }
    return !!hero;
  };
  // returns how many points were written
  return (soak, riding) => {
    levels[me] = soak; uSoak.value = Math.max(...levels); if (!find()) return 0;
    let n = 0;
    const put = (bone, r) => { bone.getWorldPosition(v); points[n++].set(v.x, v.y, v.z, r); };
    if (riding && horse) { for (const b of horse.bones) put(b, .24); for (let i = 0; i < 10; i++) put(...hero[i]); }
    else for (const p of hero) put(...p);
    for (let i = n; i < BODY; i++) points[i].copy(points[i % Math.max(1, n)]);
    return n;
  };
}
