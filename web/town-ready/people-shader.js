// People shaders (round 3): instanced skinning from a bone-matrix texture; the look comes from four texture atlases made from CC0 MakeHuman assets
// (0 skin and faces, 1 clothes, 2 hair, 3 small parts: eyes, brows, lashes, beards) plus a cloth normal atlas, tinted per instance.
// Per-instance data comes in vec4 attributes (see ATTR); per-vertex aTag = (kind, atlas, tint slot, flags); see src/people.py.
import * as THREE from 'three';

export const ATTR = ['iPos', 'iScl', 'iAnim', 'iTop', 'iBot', 'iHead', 'iSkin', 'iHair', 'iAcc', 'iBlend'];
const VARY = `flat varying vec4 fTop, fBot, fHead, fSkin, fHair, fAcc, fAnim; flat varying vec4 vTag; varying vec3 vRest, vNb; varying vec2 vUv; varying vec3 vTint;`;

const VERT_COMMON = `
/* aUV = (u, v, kind + 256 atlas, slot + 256 flags) as normalised uint16 */ attribute vec4 aSI, aSW, aUV; ${ATTR.map(a => 'attribute vec4 ' + a + ';').join(' ')}
uniform sampler2D tBones; uniform vec4 uHeadIdx; uniform vec3 uPivot;
${VARY}
vec4 bm(int b, int r, int k){ return texelFetch(tBones, ivec2(b * 3 + k, r), 0); }
vec3 tintOf(int slot){ return slot == 1 ? iTop.rgb : slot == 2 ? iBot.rgb : slot == 3 ? iHead.rgb : slot == 4 ? iHair.rgb : slot == 5 ? iAcc.rgb : slot == 6 ? iSkin.rgb : vec3(1.); }
void skinAll(out vec3 pos, out vec3 nor){
  vec4 aTag = vec4(mod(floor(aUV.z * 65535. + .5), 256.), floor(aUV.z * 65535. / 256. + .01), mod(floor(aUV.w * 65535. + .5), 256.), floor(aUV.w * 65535. / 256. + .01));
  int kind = int(aTag.x + .5), clipF = int(iAnim.y + .5);
  fTop = iTop; fBot = iBot; fHead = iHead; fSkin = iSkin; fHair = iHair; fAcc = iAcc; fAnim = iAnim; vRest = position; vNb = normal; vTag = aTag; vUv = aUV.xy; vTint = tintOf(int(aTag.z + .5));
  if (kind == 9 && (clipF & 2) == 0) { pos = iPos.xyz; nor = vec3(0., 1., 0.); return; }                          // the phone only exists while it is used
  float n = iScl.w, f = iAnim.x, f0 = floor(f), t = f - f0, f1 = f0 + 1.;
  if ((clipF & 1) == 1) { f0 = mod(f0, n); f1 = mod(f1, n); } else { f0 = min(f0, n - 1.); f1 = min(f1, n - 1.); }
  int r0 = int(iScl.z + f0 + .5), r1 = int(iScl.z + f1 + .5);
  // the clip we are leaving, faded out over a quarter of a second (iBlend = row, frames (negative: no loop), frame, weight)
  float bw = iBlend.w, bn = abs(iBlend.y), bf = iBlend.z, bf0 = floor(bf), bt = bf - bf0, bf1 = bf0 + 1.; if (iBlend.y > 0.) { bf0 = mod(bf0, bn); bf1 = mod(bf1, bn); } else { bf0 = min(bf0, bn - 1.); bf1 = min(bf1, bn - 1.); }
  int q0 = int(iBlend.x + bf0 + .5), q1 = int(iBlend.x + bf1 + .5);
  vec3 p = position, nv = normal;
  // the head follows the person's gaze: turn about the neck pivot before skinning, weighted by how much the vertex belongs to head and neck
  float hn = 0.; for (int k = 0; k < 4; k++) { float b = aSI[k]; hn += aSW[k] * (b > uHeadIdx.w - .5 ? 1. : b > uHeadIdx.z - .5 ? .7 : b > uHeadIdx.y - .5 ? .4 : b > uHeadIdx.x - .5 ? .15 : 0.); }
  if (hn > 0.) { float ya = iAnim.z * hn, pa = iAnim.w * hn, cy = cos(ya), sy = sin(ya), cp = cos(pa), sp = sin(pa); vec3 q = p - uPivot;
    q = vec3(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy); q = vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp); p = q + uPivot;
    nv = vec3(nv.x * cy + nv.z * sy, nv.y, -nv.x * sy + nv.z * cy); nv = vec3(nv.x, nv.y * cp - nv.z * sp, nv.y * sp + nv.z * cp); }
  vec3 sp3 = vec3(0.), sn = vec3(0.); vec4 pv = vec4(p, 1.);
  for (int k = 0; k < 4; k++) { float w = aSW[k]; if (w <= 0.) continue; int b = int(aSI[k] + .5);
    vec4 a0 = mix(bm(b, r0, 0), bm(b, r1, 0), t), a1 = mix(bm(b, r0, 1), bm(b, r1, 1), t), a2 = mix(bm(b, r0, 2), bm(b, r1, 2), t);
    if (bw > 0.) { a0 = mix(a0, mix(bm(b, q0, 0), bm(b, q1, 0), bt), bw); a1 = mix(a1, mix(bm(b, q0, 1), bm(b, q1, 1), bt), bw); a2 = mix(a2, mix(bm(b, q0, 2), bm(b, q1, 2), bt), bw); }
    sp3 += w * vec3(dot(a0, pv), dot(a1, pv), dot(a2, pv)); sn += w * vec3(dot(a0.xyz, nv), dot(a1.xyz, nv), dot(a2.xyz, nv)); }
  sp3 *= vec3(iScl.y, iScl.x, iScl.y); float cy = cos(iPos.w), sy = sin(iPos.w);
  pos = vec3(sp3.x * cy + sp3.z * sy, sp3.y, -sp3.x * sy + sp3.z * cy) + iPos.xyz; sn = normalize(sn + 1e-5); nor = vec3(sn.x * cy + sn.z * sy, sn.y, -sn.x * sy + sn.z * cy);
}`;

// shared micro-detail texture: R plain weave, G twill, B fine grain, A strands. Mipmapped, so it never shimmers.
export function detailTexture() {
  const N = 256, d = new Uint8Array(N * N * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, noise = new Float32Array(N * N); for (let i = 0; i < noise.length; i++) noise[i] = rnd();
  const smooth = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, g = (a, b) => noise[((b + N) % N) * N + ((a + N) % N)], u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, T = 8, cx = Math.floor(x / (N / T / 2)), cy = Math.floor(y / (N / T / 2)), fx = (x % (N / T / 2)) / (N / T / 2), fy = (y % (N / T / 2)) / (N / T / 2);
    const over = (cx + cy) & 1, th = over ? Math.sin(Math.PI * fx) : Math.sin(Math.PI * fy), weave = .5 + .5 * (over ? th * (.6 + .4 * Math.sin(Math.PI * fy)) : th * (.6 + .4 * Math.sin(Math.PI * fx)));
    const dg = ((x + y) % 8) / 8, twill = .5 + .5 * Math.cos(dg * 2 * Math.PI) * (.7 + .3 * Math.sin(y * .4));
    const grain = smooth(x / 3, y / 3) * .5 + smooth(x / 1.3, y / 1.3) * .35 + noise[y * N + x] * .25;
    const st = smooth(x / 1.1, y / 18) * .55 + smooth(x / 2.3, y / 40) * .45;
    d[i] = weave * 255; d[i + 1] = twill * 255; d[i + 2] = Math.min(1, grain) * 255; d[i + 3] = st * 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

const FRAG_COMMON = `
${VARY}
uniform sampler2D tDetail, tA0, tA1, tA2, tA3, tN1;
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec4 tri(vec3 p, vec3 n, float k){ vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; return texture(tDetail, p.zy * k) * w.x + texture(tDetail, p.xz * k) * w.y + texture(tDetail, p.xy * k) * w.z; }
vec3 bumpN(vec3 N, float h){ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - g); }
vec4 atlas(int id, vec2 uv, vec2 gx, vec2 gy){ return id == 0 ? textureGrad(tA0, uv, gx, gy) : id == 1 ? textureGrad(tA1, uv, gx, gy) : id == 2 ? textureGrad(tA2, uv, gx, gy) : textureGrad(tA3, uv, gx, gy); }`;

const GAIN = 2.63;   // the garment textures are stored with a mean linear luminance of .38 (see neutral() in people.py); tints are real albedos
const FRAG_BODY = `
float pRgh = .85, pH = 0., pSss = 0., pMet = 0., pAO = 1.; vec3 pEm = vec3(0.); vec3 pN = vec3(0., 0., 1.); bool pHasN = false;
{
  int kind = int(vTag.x + .5), aid = int(vTag.y + .5), fl = int(vTag.w + .5); bool keep = (fl & 4) != 0, isA = (fl & 1) != 0, hasN = (fl & 2) != 0;
  vec2 gx = dFdx(vUv), gy = dFdy(vUv); vec4 tx = atlas(aid, vUv, gx, gy);
  vec3 P = vRest, nb = normalize(vNb); float px = length(fwidth(P)), fine = smoothstep(.0030, .0008, px);
  vec4 dt = tri(P, nb, 70.); float mott = n3(P * 11.) * .6 + n3(P * 33.) * .4;
  vec3 tint = vTint; float lum = dot(tx.rgb, vec3(.33));
  vec3 col = tx.rgb; float alpha = isA ? tx.a : 1.;
  if (kind == 0) { // skin: the photo-based diffuse, a touch of pore grain, moderate roughness
    col = tx.rgb * tint; pRgh = .56 - .08 * mott + .1 * (1. - smoothstep(.2, .5, lum)); pH = (dt.b - .5) * .00022 * fine; pSss = 1.;
  } else if (kind == 1) { // eyes: moist, bright highlight from the sky
    col = tx.rgb; pRgh = .07; pSss = .3;
  } else if (kind == 2 || kind == 6) { // hair, brows, lashes, beards: tinted strands
    float grey = fHair.w; vec3 hc = mix(tint, vec3(dot(tint, vec3(.33)) * .5 + .38), grey) ; col = tx.rgb * hc * ${GAIN.toFixed(2)}; pRgh = kind == 2 ? .72 : .6; pSss = .2; if (kind == 2 && !gl_FrontFacing) col *= .45; pH = (dt.a - .5) * .0008 * fine;
  } else if (kind == 9) { col = vec3(.02, .025, .03); pRgh = .12; }
  else { // clothes, shoes
    vec3 base = keep ? tx.rgb * tint : tx.rgb * tint * ${GAIN.toFixed(2)};
    float wear = (kind == 4 ? fAcc.w : vTag.z < 1.5 ? fTop.w : fBot.w);
    float weave = dt.r, twill = dt.g;
    if (kind == 3) { base *= .96 + .07 * weave; pH = (weave - .5) * .0003 * fine; pRgh = .72; }
    else if (kind == 8) { base *= .88 + .24 * twill; pH = (twill - .5) * .0007 * fine; pRgh = .78; }
    else if (kind == 4) { float sc = n3(P * 60.) * n3(P * 14.); pRgh = .5 + .35 * smoothstep(.5, .85, sc) - .1 * wear; base = mix(base, base * 1.5 + .02, smoothstep(.6, .85, sc) * .4 * wear); pH = (dt.b - .5) * .0005 * fine; }
    else if (kind == 5) { base *= .96 + .06 * weave; pH = (weave - .5) * .00025 * fine; pRgh = .64; pSss = .25; }
    else if (kind == 7) { pRgh = .9; }
    // dust: low on the body, on the upward faces, in the creases
    float low = smoothstep(.55, .0, P.y); base = mix(base, vec3(.50, .42, .33) * (.7 + .4 * mott), (.10 * low + .05 * max(nb.y, 0.)) * (.5 + wear));
    col = base * (.94 + .1 * mott);
  }
  if (!gl_FrontFacing && kind != 2 && kind != 6) col *= .7;
  col = clamp(col, vec3(.006), vec3(.92)); col *= .97 + .06 * h31(vec3(fSkin.r * 7., fHair.g * 5., fAcc.b * 3.));
  diffuseColor.rgb = col; diffuseColor.a = alpha;
  if (hasN) { vec3 m = textureGrad(tN1, vUv, gx, gy).xyz * 2. - 1.; pN = m; pHasN = true; }
  pAO = 1.;
}
`;

export function makeMaterials({ bones, detail, atlases, e }) {
  const u = { tBones: { value: bones }, tDetail: { value: detail }, tA0: { value: atlases.a[0] }, tA1: { value: atlases.a[1] }, tA2: { value: atlases.a[2] }, tA3: { value: atlases.a[3] }, tN1: { value: atlases.n1 }, uHeadIdx: { value: new THREE.Vector4() }, uPivot: { value: new THREE.Vector3() } };
  const mat = new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .9, alphaTest: .45, alphaToCoverage: true });
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_COMMON)
      .replace('#include <beginnormal_vertex>', 'vec3 sPos, sNor; skinAll(sPos, sNor); vec3 objectNormal = sNor;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif')
      .replace('#include <begin_vertex>', 'vec3 transformed = sPos;');
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + FRAG_COMMON)
      .replace('#include <map_fragment>', FRAG_BODY)
      // made hair (flag 8): its alpha is coverage, not a cut-out, so that ends and hairlines fade
      .replace('#include <alphatest_fragment>', 'if ((int(vTag.w + .5) & 8) != 0) { if (diffuseColor.a < .07) discard; diffuseColor.a = smoothstep(.05, .7, diffuseColor.a); } else {\n#include <alphatest_fragment>\n}')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(pRgh, .05, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if (pHasN) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vUv), s1 = dFdy(vUv); vec3 N = normal; vec3 q1p = cross(q1, N), q0p = cross(N, q0);
  vec3 T = q1p * s0.x + q0p * s1.x, Bt = -(q1p * s0.y + q0p * s1.y); float det = max(dot(T, T), dot(Bt, Bt)), sc = det == 0. ? 0. : inversesqrt(det); normal = normalize(mat3(T * sc, Bt * sc, N) * vec3(pN.xy, pN.z)); }
normal = bumpN(normal, pH);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if (int(vTag.x + .5) == 2) { reflectedLight.indirectSpecular *= .18; reflectedLight.directSpecular *= .5; }     // no pale glare on hair
#if NUM_DIR_LIGHTS > 0
{ float ndl = dot(normal, directionalLights[0].direction); float wrap = clamp((ndl + .5) / 1.5, 0., 1.) - clamp(ndl, 0., 1.); reflectedLight.directDiffuse += pSss * wrap * directionalLights[0].color * diffuseColor.rgb * vec3(.95, .38, .24) * RECIPROCAL_PI * .55; }
#endif
reflectedLight.directDiffuse += pSss * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * diffuseColor.rgb * vec3(.4, .16, .1) * .06;`); };
  mat.customProgramCacheKey = () => 'people-main-r3';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_COMMON).replace('#include <begin_vertex>', 'vec3 sPos, sNor; skinAll(sPos, sNor); vec3 transformed = sPos;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARY}\nuniform sampler2D tA1, tA2, tA3;`)
      .replace('void main() {', 'void main() {\n { int kd = int(vTag.x + .5); if (kd == 2 || kd == 6 || (int(vTag.w + .5) & 1) == 1) { int ai = int(vTag.y + .5); float a = ai == 1 ? texture(tA1, vUv).a : ai == 2 ? texture(tA2, vUv).a : texture(tA3, vUv).a; if (a < .5) discard; } }'); };
  depth.customProgramCacheKey = () => 'people-depth-r3';
  return { mat, depth, u };
}
