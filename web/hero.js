// Loads Khayyal: body, mask, shoes, skeleton and his suit materials.
import * as THREE from 'three';
const NOISE = `
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i), h31(i+vec3(1,0,0)), f.x), mix(h31(i+vec3(0,1,0)), h31(i+vec3(1,1,0)), f.x), f.y), mix(mix(h31(i+vec3(0,0,1)), h31(i+vec3(1,0,1)), f.x), mix(h31(i+vec3(0,1,1)), h31(i+vec3(1,1,1)), f.x), f.y), f.z); }
float sm(float a, float b, float x){ return smoothstep(a, b, x); }
float knit(vec2 u, float s){ u /= s; float r = floor(u.y); u.x += .5 * mod(r, 2.); vec2 f = fract(u) - .5; return 1. - sm(.20, .52, length(f * vec2(1., 1.15))); }
float weave(vec3 p, vec3 n, float s){ vec3 w = pow(abs(n) * vec3(1., .62, 1.), vec3(18.)); w /= w.x + w.y + w.z; return mix(.5, w.x * knit(p.zy, s) + w.y * knit(p.xz, s) + w.z * knit(p.xy, s), sm(.50, .72, max(w.x, max(w.y, w.z)))); }
// Veyrox palette: 0 mint, 1 cyan, 2 electric blue, 3 deep blue (sampled from the logo), and nested V chevrons
vec3 brand(float t){ return .62 * (t < 1.5 ? mix(vec3(.170, .930, .720), vec3(.006, .330, .530), clamp(t, 0., 1.)) : mix(vec3(.004, .260, .960), vec3(.004, .050, .360), clamp(t - 2., 0., 1.))); }
float star(vec2 u, float s){ float x = abs(fract(u.x / s) - .5) * s, y = -u.y - x * 1.7; return abs(fract(y / (s * .42)) - .5) * s * .42 * .5; }
float lat(vec2 u, float s){ vec2 a = vec2(u.x + u.y, u.x - u.y) * .7071 / s; vec2 f = abs(fract(a) - .5); return sm(.5, .30, max(f.x, f.y)); }
float lattice(vec3 p, vec3 n, float s){ vec3 w = pow(abs(n), vec3(8.)); w /= w.x + w.y + w.z; return w.x * lat(p.zy, s) + w.y * lat(p.xz, s) + w.z * lat(p.xy, s); }
vec3 bumpN(vec3 N, float h){ vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * N - g); }
`;
const mk = (o, code, key, head = '', uni = {}) => { const m = new THREE.MeshPhysicalMaterial(o); m.onBeforeCompile = s => { Object.assign(s.uniforms, uni);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aLay; attribute vec2 aPat; attribute vec3 aPan; varying vec3 vP, vNb, vL; varying vec2 vU; varying float vK, vHo, vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNb = normal; vL = aLay; vU = aPat; vK = aPan.x; vHo = aPan.y; vT = aPan.z;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vNb, vL; varying vec2 vU; varying float vK, vHo, vT;\n' + head).replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + NOISE)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 nb = normalize(vNb); float px = length(fwidth(vP)), H = 0., fine = sm(.0014, .0004, px), mott = n3(vP * 26.) * .6 + n3(vP * 70.) * .4;\n' + code + '\nnormal = bumpN(normal, H); }'); };
  m.customProgramCacheKey = () => key; return m; };
const BRONZE = `vec3 bz = brand(TONE) * (.82 + .3 * mott) * mix(.80, 1.12, ln);`;
export async function loadHero(base = '/web/body/') {
  const [j, b, lj, lb] = await Promise.all([fetch(base + 'hero.json').then(r => r.json()), fetch(base + 'hero.bin').then(r => r.arrayBuffer()), fetch(base + 'hero-lite.json').then(r => r.json()), fetch(base + 'hero-lite.bin').then(r => r.arrayBuffer())]), levels = [];
  const f = x => { const s = x.toFixed(5); return s; }, [ex, ey, ez] = j.eye;
  const VIS = `const float EY = ${f(ey)}, EZ = ${f(ez)}, HZ = ${f(j.hz)}, CY = ${f(j.cutY)};
float visor(vec3 p){ float q = abs(p.x); return max(abs(p.y - (EY + .004 + .17 * q)) - (.0090 + .0050 * smoothstep(.008, .045, q) - .0110 * smoothstep(.046, .088, q)), EZ - .080 - p.z); }
float jawD(vec3 p){ float q = abs(p.x); return max(max(p.y - (EY - .026 + .42 * q - 1.2 * q * q), EZ - .112 + .25 * (EY - .05 - p.y) - p.z), EY - .150 + .35 * q - p.y); }`;
  const [word, mark] = await Promise.all(['wordmark', 'mark'].map(n => new THREE.TextureLoader().loadAsync(`/web/brand/logo-${n}.png`))); for (const t of [word, mark]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
  const mats = {
    suit: mk({ roughness: .6, specularIntensity: .55, sheen: .06, sheenRoughness: .5, sheenColor: new THREE.Color(.10, .14, .22) }, `
      float real = step(length(fwidth(vL.y)), px * 2.), rz = step(fwidth(vL.x), px * 3.); vec2 ve = veeD(vP); float isV = step(ve.x, vL.x), z = min(vL.x, ve.x), tn = mix(vT, ve.y, isV), sd = mix(.05, abs(vL.y), real), gl = vL.z; rz = max(rz, isV); float k = weave(vP, nb, .0023), in_ = sm(.0005, -.0005, z), ing = sm(.0004, -.0004, gl);
      vec3 cloth = mix(vec3(.007, .012, .018), vec3(.009, .010, .013), ing) * (.8 + .4 * mott) * mix(1., .6 + .7 * k, fine);
      float rk = step(length(fwidth(vK)), px * 2.6), pn = sm(.0004, -.0004, vK) * (1. - in_), la = lattice(vP, nb, .0105); cloth = mix(cloth, vec3(.006, .022, .042) * (.7 + .5 * la) * (.8 + .4 * mott), pn); H += pn * la * .0009; float pe = sm(.0018, .0008, abs(vK)) * rk * (1. - in_); cloth *= 1. - .7 * pe; H -= pe * .0008;
      float st = star(vU + vec2(0., .012), .040), ln = sm(.0014, .0007, st); ${BRONZE.replace('TONE', 'tn')} bz *= mix(1., .75 + .4 * k, fine * (1. - ln));
      diffuseColor.rgb = mix(cloth, bz, in_); roughnessFactor = mix(.68 - .10 * k * fine, mix(.40, .30, ln), in_); metalnessFactor = in_ * .12;
      H += k * .00028 * fine * (1. - in_ * ln) + in_ * ln * .0003;
      float pd = min(abs(z), abs(gl)), hp = in_ * sm(.0040, .0031, abs(vHo)), pl = max(sm(.0024, .0015, pd) * rz, hp); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.010, .230, .270), pl); roughnessFactor = mix(roughnessFactor, .2, pl); metalnessFactor *= 1. - pl; H += sqrt(max(0., 1. - pow(min(pd / .0024, 1.), 2.))) * .0011;
      { vec2 w = vec2(.5 - vP.x / .250, .5 + (vP.y - SHY + .045) / (.250 * 79. / 449.)); vec4 c = texture2D(tWord, w) * step(nb.z, -.2) * step(abs(w.x - .5), .499) * step(abs(w.y - .5), .499);
        vec2 m = vec2(.5 - vU.x / .078, .5 - (vU.y - .100) / (.078 * 215. / 239.)); vec4 d = texture2D(tMark, m) * step(.10, vP.x) * step(.004, vHo) * step(abs(m.x - .5), .499) * step(abs(m.y - .5), .499); vec4 e = c + d;
        float al = sm(.25, .75, e.a); diffuseColor.rgb = mix(diffuseColor.rgb, e.rgb * .8, al); roughnessFactor = mix(roughnessFactor, .38, al); H += al * .0005; }
      float o = step(.004, z) * step(.004, abs(gl)), sl = sm(.0014, .0006, sd) * o; diffuseColor.rgb *= 1. - .7 * sl; H -= sm(.0026, .0003, sd) * .0008 * o;
      float stc = sm(.0008, .0003, abs(sd - .0034)) * step(.4, fract((vP.y + vP.z * .7) * 180.)) * o * fine; diffuseColor.rgb += .05 * stc;`, 'k-suit', `uniform sampler2D tWord, tMark; const float SHY = ${f(j.shY)}, YT = ${f(j.vee[0])}, YB = ${f(j.vee[1])}, HO = ${f(j.vee[2])}, TH = ${f(j.vee[3])}, FZ = ${f(j.vee[4])};\nvec2 veeD(vec3 p){ float H = YT - YB, h = (p.y - YB) / H, c = H / length(vec2(H, HO)), oL = (-HO * h - p.x) * c, oR = (p.x - HO * h) * c, iL = (p.x + HO * h - TH) * c, iR = (HO * h - TH - p.x) * c, yj = YB + .33 * H, top = p.y - YT; float m = max(max(max(oL, oR), top), min(iL, p.y - yj)), b = max(max(max(oR, iR), top), max(.0085 - m, max(yj - .01 - p.y, .004 - p.x))); return vec2(max(min(m, b), FZ - .045 * smoothstep(YT - .12, YT - .02, p.y) - p.z), m < b ? clamp(1.15 * (1. - h), 0., 1.) : 2. + clamp(1.25 * (1. - h), 0., 1.)); }`, { tWord: { value: word }, tMark: { value: mark } }),
    mask: mk({ roughness: .55, specularIntensity: .6, sheen: .06, sheenRoughness: .5, sheenColor: new THREE.Color(.10, .14, .22) }, `
      float k = weave(vP, nb, .0019), q = abs(vP.x), v = visor(vP), gl = sm(.0004, -.0004, v), rim = sm(.0058, .0048, v) * (1. - gl), jd = jawD(vP), jw = sm(.0003, -.0005, jd) * (1. - rim) * (1. - gl);
      float ear = length(vec2(vP.y - (EY - .012), vP.z - HZ - .012)) - .021, ed = sm(.0004, -.0004, ear) * step(.05, q), hard = max(jw, ed);
      vec3 cloth = vec3(.007, .012, .018) * (.8 + .4 * mott) * mix(1., .6 + .7 * k, fine); H += k * .00024 * fine * (1. - gl) * (1. - rim) * (1. - hard);
      float sc = n3(vP * vec3(260.)); cloth = mix(cloth, vec3(.050, .052, .058) * (.85 + .3 * mott), hard); roughnessFactor = mix(roughnessFactor, .34 + .07 * sc, hard); metalnessFactor = hard * .85;
      float cr = max(q - (.0085 + .10 * max(0., vP.y - EY - .035)), EY + .034 - vP.y), in_ = sm(.0004, -.0004, cr); float ln = sm(.0014, .0007, star(vec2(vP.x + .012, atan(vP.y - EY, vP.z - EZ + .08) * .10), .024)); ${BRONZE.replace('TONE', '.25 + clamp((EZ - vP.z) * 4., 0., .7)')}
      diffuseColor.rgb = mix(cloth, bz, in_); metalnessFactor = mix(metalnessFactor, .12, in_); H += in_ * ln * .0005;
      float ct = vP.y - (CY + .14 * (HZ - vP.z)), pl = max(sm(.0019, .0011, abs(cr)), max(sm(.0026, .0018, abs(ct - .0030)), sm(.0013, .0007, abs(ear + .007)) * step(.05, q))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.010, .230, .270), pl); metalnessFactor *= 1. - pl; H += pl * .0007;
      float vent = sm(.0011, .0006, abs(fract((vP.y - EY) / .0065 + q * 12.) - .5) * .0065) * step(.027, q) * step(q, .044) * step(EY - .092, vP.y) * step(vP.y, EY - .064) * jw; diffuseColor.rgb *= 1. - .85 * vent; H -= vent * .0010;
      float s1 = abs(q - .034 - .30 * max(0., vP.y - EY - .040)) + step(vP.y, EY + .040) * 9., sl = sm(.0012, .0005, s1); diffuseColor.rgb *= 1. - .7 * sl; H -= sm(.0022, .0003, s1) * .0007;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.008), rim); roughnessFactor = mix(roughnessFactor, .25, rim);
      float dep = clamp(-v / .012, 0., 1.), core = sm(.0016, .0003, abs(vP.y - (EY + .004 + .17 * q))) * sm(.078, .055, q); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.002, .016, .020), gl); roughnessFactor = mix(roughnessFactor, .16, gl); metalnessFactor *= 1. - gl;
      totalEmissiveRadiance += gl * (vec3(.0, .20, .20) * dep * dep + mix(vec3(.25, 1.6, 1.25), vec3(.04, .55, 1.9), sm(-.045, .045, vP.x)) * core + mix(vec3(.02, .32, .26), vec3(.0, .12, .42), sm(-.045, .045, vP.x)) * sm(.0055, .0, abs(vP.y - (EY + .004 + .17 * q))));`, 'k-mask', VIS),
    boots: mk({ roughness: .5, specularIntensity: .7 }, `
      float so = sm(.0004, -.0004, vP.y - .020), g = n3(vP * 420.) * .6 + n3(vP * 900.) * .4, z = vL.x, in_ = sm(.0005, -.0005, z), cd = vL.z;
      diffuseColor.rgb = mix(vec3(.013, .015, .020) * (.75 + .5 * mott), vec3(.007), so); roughnessFactor = mix(.42 + .22 * g, .85, so); H += g * .00025 * fine * (1. - so);
      float st = star(vU + vec2(0., .012), .040), ln = sm(.0014, .0007, st); ${BRONZE.replace('TONE', 'vT')} diffuseColor.rgb = mix(diffuseColor.rgb, bz, in_); roughnessFactor = mix(roughnessFactor, mix(.40, .30, ln), in_); metalnessFactor = in_ * .12; H += in_ * ln * .0003;
      float pl = max(sm(.0022, .0014, abs(z)), max(sm(.0022, .0014, abs(vP.y - .021)), sm(.0024, .0016, abs(cd - .010)))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.010, .230, .270), pl); roughnessFactor = mix(roughnessFactor, .2, pl); metalnessFactor *= 1. - pl; H += pl * .0008;
      H -= so * .0014 * sm(.3, .1, abs(fract(vP.z * 80.) - .5)) * step(vP.y, .012);`, 'k-boots')
  };
  const root = new THREE.Group(), B = j.bones.map(([n, p, w]) => { const o = new THREE.Bone(); o.name = n; o.userData.rest = new THREE.Vector3(...w); return o; }); j.bones.forEach(([n, p, w], i) => { B[i].position.copy(B[i].userData.rest); if (p >= 0) B[i].position.sub(B[p].userData.rest); (p >= 0 ? B[p] : root).add(B[i]); }); root.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(B), bone = Object.fromEntries(B.map(o => [o.name, o]));
  const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  for (const p of j.parts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b, p.pos, p.nv * 3), 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(b, p.nor, p.nv * 4), 4), 3, 0, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b, p.si, p.nv * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b, p.sw, p.nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, p.idx, p.ni), 1));
    const a = p.attr >= 0 ? new THREE.InterleavedBuffer(new Float32Array(b, p.attr, p.nv * 8), 8) : new THREE.InterleavedBuffer(new Float32Array(p.nv * 8), 8); g.setAttribute('aLay', new THREE.InterleavedBufferAttribute(a, 3, 0)); g.setAttribute('aPat', new THREE.InterleavedBufferAttribute(a, 2, 3)); g.setAttribute('aPan', new THREE.InterleavedBufferAttribute(a, 3, 5)); const m = new THREE.SkinnedMesh(g, mats[p.name]); m.name = p.name; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); m.bind(sk, new THREE.Matrix4());
    // full detail only up close; a light version at play distance and a very light one for the shadow (src/hero_lite.py)
    const L = k => new THREE.BufferAttribute(new Uint32Array(lb, ...lj[p.name][k]), 1), lo = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'skinIndex', 'skinWeight']) lo.setAttribute(n, g.attributes[n]); lo.setIndex(L('low')); const sh = new THREE.SkinnedMesh(lo, shadowOnly); sh.name = 'shadow'; sh.castShadow = true; sh.frustumCulled = false; m.castShadow = false; root.add(sh); sh.bind(sk, new THREE.Matrix4()); levels.push({ g, full: g.index, mid: L('mid') }); }
  let near = true; const detail = d => { const n = near ? d < 2.9 : d < 2.6; if (n !== near) { near = n; for (const l of levels) l.g.setIndex(n ? l.full : l.mid); } };
  // turn a bone so that the line to `child` points along `dir` (root space), optionally rolling about that line
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
  const aim = (n, child, dir, roll = 0) => { const o = bone[n], c = bone[child]; va.copy(c.userData.rest).sub(o.userData.rest).normalize(); vb.set(...dir).normalize(); qa.setFromUnitVectors(va, vb); if (roll) qa.premultiply(qb.setFromAxisAngle(vb, roll)); o.parent.updateWorldMatrix(true, false); o.parent.getWorldQuaternion(qb); const r = root.getWorldQuaternion(new THREE.Quaternion()); o.quaternion.copy(qb.invert().multiply(r).multiply(qa)); o.updateMatrixWorld(true); };
  return { root, bone, aim, info: j, mats, detail };
}
