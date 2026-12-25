// "How deep inside the Mokattam tunnel is this point?" 0 outside .. 1 deep inside, soft over about 12 m from each portal.
// The game's sun shadow only reaches about 26 m round the hero, so anything that can be inside the bore (ground, cars, people)
// should take sun and sky light away by this amount. JS: tunnelShade(x, z, y?). GLSL: add TUNNEL_GLSL, call tunnelShade(worldPos).
// Or let applyTunnelShade(material) patch a MeshStandardMaterial (or Lambert / Phong / Physical) for you.
import { HILL } from './plan.js';
const B = HILL.bore, f = v => v.toFixed(2), ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function tunnelShade(x, z, y = 0) {
  if (y > B.crown + .3) return 0; // on top of the hill
  return ss(-1, 11, Math.min(x - HILL.x0, HILL.x1 - x)) * (1 - ss(B.half + .1, B.half + .6, Math.abs(z - B.z)));
}
export const TUNNEL_GLSL = /* glsl */`
float tunnelShade(vec2 p){ return smoothstep(-1., 11., min(p.x - ${f(HILL.x0)}, ${f(HILL.x1)} - p.x)) * (1. - smoothstep(${f(B.half + .1)}, ${f(B.half + .6)}, abs(p.y - ${f(B.z)}))); }
float tunnelShade(vec3 p){ return tunnelShade(p.xz) * (1. - step(${f(B.crown + .3)}, p.y)); }
// warm light of the two lamp rows falling on whatever is inside (irradiance, multiply by albedo / PI)
vec3 tunnelLamps(vec3 p, vec3 n){
  float dx = mod(p.x - ${f(HILL.x0)}, 3.2) - 1.6, h = max(5.4 - p.y, .3), a = p.z - ${f(B.z - 4.6)}, b = p.z - ${f(B.z + 4.6)};
  float pool = 9./(9. + h*h*.2 + a*a + dx*dx*.5) + 9./(9. + h*h*.2 + b*b + dx*dx*.5);
  return vec3(1.5, 1.02, .6) * pool * (.55 + .45*clamp(n.y*.8 + .4, 0., 1.));
}
`;
// patches a lit material in place; keeps any onBeforeCompile it already has. Works with instancing and skinning (uses the view-space position).
export function applyTunnelShade(material) {
  if (material.userData.tunnelShade) return material; material.userData.tunnelShade = true;
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey?.bind(material);
  material.onBeforeCompile = (sh, r) => {
    prev?.call(material, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + TUNNEL_GLSL).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{ vec3 tW = cameraPosition + (-vViewPosition) * mat3(viewMatrix); float tS = tunnelShade(tW);
  if (tS > 0.) { vec3 tN = inverseTransformDirection(normal, viewMatrix);
    reflectedLight.directDiffuse *= 1.-tS; reflectedLight.directSpecular *= 1.-tS;
    reflectedLight.indirectDiffuse *= 1.-.86*tS; reflectedLight.indirectSpecular *= 1.-.9*tS;
    reflectedLight.indirectDiffuse += tunnelLamps(tW, tN) * tS * diffuseColor.rgb * RECIPROCAL_PI; } }`);
  };
  material.customProgramCacheKey = () => (key ? key() : '') + '|tunnel';
  material.needsUpdate = true; return material;
}
