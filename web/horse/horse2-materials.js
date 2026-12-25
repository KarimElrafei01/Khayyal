// Materials for horse2.js: all are stock three.js physical/standard materials with a few injected GLSL blocks.
import * as THREE from 'three';
import { makeHairTexture } from './horse2-tex.js';

const NOISE = `
float sst(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float ns(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return ns(p) * .5 + ns(p * 2.03 + 7.1) * .25 + ns(p * 4.1 + 3.3) * .125 + ns(p * 8.3 + 1.7) * .0625; }
float fade(float px, float lam){ return 1. - sst(lam * .16, lam * .5, px); }
vec4 nd(vec3 x){ vec3 i = floor(x), f = fract(x), u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);
  float a = h3(i), b = h3(i + vec3(1,0,0)), c = h3(i + vec3(0,1,0)), d = h3(i + vec3(1,1,0)), e = h3(i + vec3(0,0,1)), f1 = h3(i + vec3(1,0,1)), g = h3(i + vec3(0,1,1)), h = h3(i + vec3(1,1,1));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f1, k7 = -a + b + c - d + e - f1 - g + h;
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z, du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y)); }
// bump from the analytic gradient gr of a height field defined on the rest-pose position r: carried to view space through the screen-space derivatives of r and of the view position
vec3 bumpR(vec3 N, vec3 vp, vec3 r, vec3 gr, float k){ vec3 dRx = dFdx(r), dRy = dFdy(r), dPx = dFdx(vp), dPy = dFdy(vp);
  float sc = sqrt(max(dot(dPx, dPx), 1e-14) / max(dot(dRx, dRx), 1e-14)), dhx = dot(gr, dRx) * sc, dhy = dot(gr, dRy) * sc;
  vec3 r1 = cross(dPy, N), r2 = cross(N, dPx); float det = dot(dPx, r1); vec3 g = sign(det) * (dhx * r1 + dhy * r2); return normalize(abs(det) * N - k * g); }
`;

// Hair-direction highlight (Kajiya-Kay): two lobes shifted along the normal, added to the direct light inside the standard physical shader.
const KK = `
vec3 gT = vec3(0., 1., 0.); float gW = 0., gP = 90., gS = .10;
vec3 kkSpec(vec3 N, vec3 L, vec3 V, vec3 col){ float degen = 1. - sst(.6, .93, abs(dot(gT, N))); vec3 T = gT - N * dot(gT, N); T = normalize(T + 1e-5); float r = 0.;
  for (int k = 0; k < 2; k++) { vec3 t = normalize(T + N * (k == 0 ? .08 : -.22)); float tl = dot(t, L), tv = dot(t, V), sl = sqrt(max(0., 1. - tl * tl)), sv = sqrt(max(0., 1. - tv * tv)), c = max(0., tl * tv + sl * sv); r += (k == 0 ? 1. : .45) * pow(c, k == 0 ? gP : gP * .45) * (k == 0 ? 1. : .6); }
  return col * r * gS * degen * sst(-.15, .35, dot(N, L)); }
`;
const hookKK = c => c.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color; if (gW > 0.) reflectedLight.directSpecular += kkSpec(geometryNormal, directLight.direction, geometryViewDir, directLight.color) * gW;');

// What dissolves the horse in and out: noise against `form`, with a bright edge.
const DISSOLVE = `float dn = ns(vR * 14.) * .50 + ns(vR * 41.) * .32 + ns(vR * 117.) * .18, de = form * 1.18 - .09 - dn; if (de < 0.) discard;`;
const EDGE = `{ float ed = 1. - sst(0., .045, de), sp = step(.80, ns(vR * 190. + vec3(0., T * 2., 0.))) * (1. - sst(.0, .16, de)), sp2 = step(.90, ns(vR * 330. - vec3(T, 0., T))) * (1. - sst(.0, .26, de)); totalEmissiveRadiance += vec3(.05, .85, .70) * (ed * 2.6 + sp * 2.2 + sp2 * 3.) * step(form, .985); }`;

// ------------------------------------------------------------------------------------------------ skin
const HP = globalThis.HP || {};
export function makeSkinMaterial(U) {
  const DB = +(globalThis.HDBG || 0);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .5, metalness: 0, clearcoat: HP.cc ?? .03, clearcoatRoughness: .38, sheen: HP.sheen ?? 1, sheenColor: new THREE.Color(.035, .042, .06), sheenRoughness: .55, envMapIntensity: 1 }); mat.defines = { DBG: DB };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ch; attribute vec3 rp; attribute vec3 rn; attribute vec3 tn; varying vec4 vC; varying vec3 vR; varying vec3 vRn; varying vec3 vT; varying vec3 vTr;')
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\nvTr = vec3(tn.x, tn.z, -tn.y); vC = ch; vR = rp; vRn = rn; vec3 objT = tn;\n#ifdef USE_SKINNING\nobjT = (skinMatrix * vec4(tn, 0.)).xyz;\n#endif\nvT = normalize(normalMatrix * objT);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vC; varying vec3 vR; varying vec3 vRn; varying vec3 vT; varying vec3 vTr; uniform float T, form, glow; uniform vec4 VN[56]; uniform vec3 eyeC[2], eyeU[2], eyeV[2]; uniform vec2 eyeE[2];
${NOISE}${KK}
float gRough = .5, gHeight = 0., gVein = 0., gDamp = 0., gEye = 0.; float gHoof = 0., gMuz = 0., gEar = 0., gLid = 0.; vec3 gDbg = vec3(0.);`)
      .replace('#include <lights_physical_pars_fragment>', hookKK(THREE.ShaderChunk.lights_physical_pars_fragment))
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + DISSOLVE)
      .replace('#include <color_fragment>', `
      float px = length(fwidth(vR)) + 1e-5; float X = vR.x, Y = vR.y, Z = vR.z; float ax = abs(X);
      gHoof = sst(.55, .95, vC.x); gMuz = sst(.4, .9, vC.y); gEye = sst(.5, .75, vC.z); gLid = sst(.35, .9, vC.w); gEar = sst(1.97, 2.05, vR.y) * sst(.15, .6, -vRn.x * sign(vR.x) + vRn.z * .6);
      float leg = sst(.95, .62, Y), head = sst(1.05, 1.22, Z) * sst(1.45, 1.7, Y), neck = sst(.45, .8, Z) * sst(1.05, 1.35, Y) * (1. - head);
      float big = fbm(vR * 2.1 + 3.), mid = ns(vR * 9. + 11.), fine = ns(vR * 70.);
      // coat colour: blue-black over the back, black-bay brown on flanks, belly, face and under the jaw, black legs
      vec3 blueBlack = vec3(.006, .009, .021), bay = vec3(.014, .012, .016);
      float bayAmt = sst(1.25, .85, Y) * (1. - leg) * (.55 + .45 * big) + head * .55 + gMuz * .5 + sst(.0, .6, big - .45) * .25;
      vec3 coat = mix(blueBlack, bay, clamp(bayAmt, 0., 1.)); coat = mix(coat, vec3(.007, .008, .012), leg * .85);
      // dapples: soft rounded paler patches on barrel, quarters, shoulder and neck
      float dz = sst(.8, 1.1, Y) * (1. - head) * (1. - leg), dap = sst(.52, .70, ns(vR * 26. + 2.) * .65 + ns(vR * 41. + 9.) * .35) * dz;
      vec3 Tr = normalize(vTr + vec3(1e-5)), SP = vR * 70.; SP -= Tr * dot(SP, Tr) * .9; float str1 = ns(SP), str2 = ns(SP * 2.4 + 5.), strand = str1 * .6 + str2 * .4;
      coat *= 1. + .55 * dap; coat *= .88 + .24 * strand; coat *= .9 + .2 * mid;
      // sun-bleached top line, slightly damp darker neck and flanks, dust on the lower legs and near the hooves
      coat = mix(coat, vec3(.020, .020, .030), sst(1.32, 1.5, Y) * (1. - head) * .35 * (.5 + big));
      gDamp = sst(.52, .7, fbm(vR * 3.3 + 17.)) * (neck + sst(.95, 1.15, Y) * sst(1.3, 1.0, Y) * .8); coat *= 1. - .35 * gDamp;
      float dust = sst(.62, .06, Y) * (.25 + .75 * fbm(vR * vec3(14., 3., 14.))) * (1. - gHoof * .3) + sst(.14, .02, Y) * .3; dust = clamp(dust, 0., 1.); coat = mix(coat, vec3(.12, .09, .065) * (.7 + .5 * fine), dust * .42);
      // muzzle: finer, browner skin with whisker pores and darker nostrils
      coat = mix(coat, vec3(.050, .040, .038) * (.7 + .5 * ns(vR * 120.)), gMuz * .6); coat *= 1. - gMuz * .5 * sst(.78, .92, ns(vR * 330.));
      // hooves: horn, paler where chipped
      vec3 horn = mix(vec3(.050, .040, .034), vec3(.020, .018, .016), ns(vR * vec3(60., 8., 60.))); horn = mix(horn, vec3(.15, .12, .09), sst(.72, .85, ns(vR * 40.)) * sst(.12, .0, Y)); horn = mix(horn, vec3(.10, .08, .06), dust * .4); coat = mix(coat, horn, gHoof);
      // inner ear: thin pinkish skin with fine hair
      coat = mix(coat, vec3(.030, .019, .015) * (.7 + .6 * fine), gLid * .85); coat = mix(coat, vec3(.13, .060, .048) * (.8 + .4 * fine), gEar * .9);
      diffuseColor.rgb = coat;
      gRough = .52 + .20 * (strand - .5) + .06 * (fine - .5) + .08 * (mid - .5) - .08 * dap + .38 * dust - .14 * gDamp; gRough = mix(gRough, .52, gMuz); gRough = mix(gRough, .42 + .35 * sst(.0, .12, 1. - Y) , gHoof); gRough = mix(gRough, .6, gEar);
      // eye: iris and pupil in the eyeball, dark lid ring outside it
      if (gEye > 0.) { int e = vR.x > 0. ? 0 : 1; vec3 d = vR - eyeC[e]; vec2 uv = vec2(dot(d, eyeU[e]), dot(d, eyeV[e])) / eyeE[e]; float r = length(uv * vec2(.88, 1.)), a = atan(uv.y, uv.x);
        vec3 iris = mix(vec3(.075, .032, .012), vec3(.19, .09, .035), sst(.25, .78, r) * (.5 + .5 * ns(vec3(a * 3.2, r * 9., 1.)))); iris *= .8 + .4 * ns(vec3(cos(a) * 6., sin(a) * 6., r * 3.));
        iris = mix(iris, vec3(.022, .009, .004), sst(.65, .82, r)); float pupil = 1. - sst(.9, 1., length(uv * vec2(1.3, 3.2)) * 1.6 - .05);
        vec3 eyeCol = mix(iris, vec3(.006, .004, .004), pupil); eyeCol = mix(eyeCol, vec3(.090, .062, .045), sst(.82, .98, r));
        diffuseColor.rgb = mix(diffuseColor.rgb, eyeCol, gEye); gRough = mix(gRough, .04, gEye); }
      float lid = sst(.1, .5, vC.z) * (1. - gEye); diffuseColor.rgb *= 1. - .6 * lid; gRough = mix(gRough, .55, lid);
      gW = (1. - gHoof) * (1. - gMuz * .6) * (1. - gEye) * (1. - gEar * .5);
      gP = 110. + 60. * (1. - gDamp); gS = ${(HP.kk ?? .016).toFixed(4)} * (1. + .8 * gDamp) * (1. - .5 * dust);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, .03, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { // relief: skin grain, wrinkles, muscle seams, ribs, hoof rings; each octave fades out when it gets finer than a pixel
        vec3 G = vec3(0.); vec4 t; float w;
        w = .00003 * ${(HP.bf ?? 0).toFixed(3)} * fade(px, .0038); t = nd(vR * 260.); G += t.yzw * 260. * w;
        w = .00008 * ${(HP.bf ?? 0).toFixed(3)} * fade(px, .018); t = nd(vR * 55.); G += t.yzw * 55. * w;
        vec3 sc3 = vec3(4.5, 3.5, 2.5); t = nd(vR * sc3 + 7.); float zone = sst(.7, 1., vR.y) * (1. - head) * sst(.0, .5, vR.y - .6); G += t.yzw * sc3 * .0003 * zone;
        float ph = vR.z * 25. + vR.y * 5. + ns(vR * 4.) * 2., ribz = sst(1.2, 1.05, vR.y) * sst(.75, .95, vR.y) * sst(-.35, -.1, vR.z) * sst(.7, .45, vR.z); G += cos(ph) * .5 * vec3(0., 5., 25.) * .0005 * ribz;
        G += (cos(vR.y * 190. + ns(vR * 12.) * 3.) * 190. * .0009) * vec3(0., 1., 0.) * gHoof; t = nd(vR * 40.); G += t.yzw * 40. * .003 * gHoof * sst(.1, .0, vR.y);
        w = .0009 * gMuz * fade(px, .0024); t = nd(vR * 420.); G += t.yzw * 420. * w;
        gDbg = abs(G) * 20.;
        normal = bumpR(normal, -vViewPosition, vR, G * (1. - gEye), ${(HP.bump ?? 1).toFixed(3)} * sst(.2, .55, dot(normal, normalize(vViewPosition))));
        gT = normalize(vT);
      }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec3 mint = vec3(.30, 1., .84), blue = vec3(.03, .30, 1.);
        // veins of light: branching lines that follow the anatomy (jaw, neck groove, shoulder, forearm, ribs, stifle, hock), thinning toward the ends, set below the skin
        vec3 vp3 = vec3(abs(vR.x), vR.y, vR.z); float vein = 0., halo = 0., alongV = 0.; float pxw = px * 1.1;
        for (int i = 0; i < 55; i++) { vec4 a = VN[i], b = VN[i + 1]; if (a.w == 0.) break; if (a.w < 0.) continue;
          vec3 ab = b.xyz - a.xyz, ap3 = vp3 - a.xyz; float t = clamp(dot(ap3, ab) / max(dot(ab, ab), 1e-6), 0., 1.), d = length(ap3 - ab * t), w0 = mix(a.w, abs(b.w), t), w = max(w0, pxw);
          float line = 1. - sst(.35 * w, 1.15 * w, d), soft = exp(-d / (w * 3.5)) * .22; float amp = (w0 / w) * .6 + .4 * min(1., w0 / w);
          float tv = max(line * amp, 0.); if (tv > vein) { vein = tv; alongV = float(i) + t; } halo = max(halo, soft * amp); }
        float gateV = (1. - gHoof) * (1. - gEye) * (1. - gLid) * (1. - gMuz);
        float run = .55 + .45 * sin(alongV * 1.7 - T * 1.8 + ns(vR * 3.) * 3.);
        totalEmissiveRadiance += mix(blue, mint, clamp(run * .7 + glow * .2, 0., 1.)) * (vein * .8 + halo * .35) * (.55 + .45 * run) * (.30 + 1.6 * glow) * gateV;
        float fr = pow(1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 4.); totalEmissiveRadiance += mix(blue, mint, fr) * fr * .05 * (.5 + glow);
        ${EDGE}
#if DBG > 0
        totalEmissiveRadiance = DBG == 1 ? vec3(dust) : DBG == 2 ? vec3(dap) : DBG == 3 ? vec3(gRough) : DBG == 4 ? coat * 6. : DBG == 5 ? vec3(bayAmt) : DBG == 7 ? gDbg : DBG == 8 ? abs(normal - normalize(vNormal)) * 10. : vec3(gW);
#endif
      }`).replace('#include <opaque_fragment>', '#if DBG > 0\noutgoingLight = totalEmissiveRadiance;\n#endif\n#include <opaque_fragment>');
    mat.userData.shader = s;
  };
  return mat;
}

// ------------------------------------------------------------------------------------------------ hair cards and reins
export function makeHairMaterial(U) {
  const tex = makeHairTexture(), rein = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .42, metalness: 0, side: THREE.DoubleSide, alphaTest: .42, alphaToCoverage: true });
  mat.userData.rein = rein;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { ...U, rein, hairTex: { value: tex } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nfloat sst(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); } attribute vec3 tan; attribute vec4 s; attribute vec3 rr; attribute vec4 lay; varying vec4 vS; varying vec3 vT; varying vec3 vRR; varying vec2 vL;')
      .replace('#include <beginnormal_vertex>', `vS = s; vRR = rr; vL = lay.xy; vec3 hvd = normalize(cameraPosition - position), hsd = normalize(cross(tan + vec3(1e-5), hvd)); vec3 objectNormal = normalize(hvd * .8 + hsd * s.x * .6); vT = normalize((viewMatrix * vec4(tan + vec3(1e-6), 0.)).xyz);
        float hw = s.w * (s.z >= 1. ? 1. : (1. - pow(s.y, 2.2) * .8) * (.35 + .65 * sst(0., .12, s.y)));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position + hsd * s.x * hw - hvd * s.x * s.x * hw * .22;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vS; varying vec3 vT; varying vec3 vRR; varying vec2 vL; uniform float T, form, glow, rein; uniform sampler2D hairTex; vec3 vRn = vec3(0., 1., 0.);
${NOISE}${KK}
vec3 vR;`)
      .replace('#include <lights_physical_pars_fragment>', hookKK(THREE.ShaderChunk.lights_physical_pars_fragment))
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      bool isRein = vS.z >= 1.; if (isRein && rein < .5) discard; vR = vRR + vec3(0., -vS.y * .25, 0.) * (1. - float(isRein)); ${DISSOLVE}`)
      .replace('#include <color_fragment>', `
      vec2 huv = vec2((vS.x * .5 + .5) * .47 + .015 + (fract(vS.z * 91.7) < .5 ? 0. : .5), vS.y * .96 + fract(vS.z * 13.1) * .03); vec3 tx = texture2D(hairTex, huv).rgb;
      float lay = vL.x, edge = 1. - sst(.70, 1.02, abs(vS.x) + (ns(vec3(vS.z * 40., vS.y * 30., 1.)) - .5) * .35);
      float core = (1. - sst(.10, .26, abs(vS.x))) * (1. - sst(.12, .40, vS.y)) * step(lay, 1.5);
      float cov = max(tx.r * edge, core), thr = lay > 1.5 ? .5 : .42, aa = (cov - thr) / max(fwidth(cov), .0001) + .5; diffuseColor.a = isRein ? 1. : clamp(aa, 0., 1.);
      float br = tx.g, root = sst(0., .4, vS.y), bayS = step(.7, fract(vS.z * 13.7));
      vec3 hc = mix(vec3(.0030, .0040, .0075), vec3(.026, .028, .040), br); hc = mix(hc, vec3(.040, .024, .015) * (.4 + br), bayS * .12); hc *= mix(.80, 1.0, sst(0., 1., vS.y)); hc *= (lay < .5 ? .55 : lay > 1.5 ? 1.12 : 1.) * (.4 + .6 * root) * .8;
      diffuseColor.rgb = hc; gW = 1.; gP = 130.; gS = .008; gT = normalize(vT);
      if (isRein) { float al = abs(vS.x), nn = ns(vec3(vS.y * 220., al * 6., 3.)); diffuseColor.rgb = vec3(.030, .016, .010) * (.7 + .6 * nn); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.0, .30, .27), sst(.55, .6, al) * (1. - sst(.8, .85, al)) * .0); gW = .3; gP = 40.; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = isRein ? .55 : .52;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (!isRein) { vec3 mint = vec3(.30, 1., .84), blue = vec3(.03, .30, 1.); float lum = step(.5, tx.b) * sst(.22, 1., vS.y) * step(.5, vL.x); float pulse = .75 + .25 * sin(vS.y * 9. - T * 2.4 + vS.z * 60.);
        totalEmissiveRadiance += mix(blue, mint, clamp(vS.y * .9 + fract(vS.z * 7.) * .4, 0., 1.)) * lum * pulse * (.5 + 1.0 * glow) * .7 + blue * sst(.7, 1., vS.y) * .05; }
      ${EDGE}`);
    mat.userData.shader = s;
  };
  return mat;
}

// ------------------------------------------------------------------------------------------------ tack
// leather (kd 0 and 3), brass (1), woven cloth (2), girth webbing (4) and teal thread (5), chosen per vertex; stitching, creases, edge polish and weave come from the strap coordinates tk.
export function makeTackMaterial(U) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .5, metalness: 0, side: THREE.DoubleSide, clearcoat: .15, clearcoatRoughness: .4, sheen: .6, sheenColor: new THREE.Color(.05, .06, .07), sheenRoughness: .8 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tk; attribute float kd; attribute vec3 rp; varying vec4 vTk; varying float vKd; varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTk = tk; vKd = kd; vR = rp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vTk; varying float vKd; varying vec3 vR; uniform float T, form, glow; vec3 vRn = vec3(0., 1., 0.);
${NOISE}${KK}
float gRough = .5, gMetal = 0.; vec2 gTk = vec2(0.); vec3 gG = vec3(0.);`)
      .replace('#include <lights_physical_pars_fragment>', hookKK(THREE.ShaderChunk.lights_physical_pars_fragment))
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + DISSOLVE)
      .replace('#include <color_fragment>', `
      float a = vTk.x, b = vTk.y, A = vTk.z, W = vTk.w, kd = vKd; float ed = min(b, W - b), px = length(fwidth(vTk.xy)) + 1e-6; gW = 0.;
      float gn = ns(vec3(a * 90., b * 90., 1.)), gm = ns(vec3(a * 12., b * 40., 3.)), wear = smoothstep(.55, .85, ns(vec3(a * 5., b * 22., 9.)) + .3 * (1. - smoothstep(0., .004, ed)));
      vec3 col = vec3(.02); float rough = .5, metal = 0.; vec3 G = vec3(0.);
      if (kd < .5 || (kd > 2.5 && kd < 3.5)) { // leather: dark, creased, polished at the edges, rubbed light where it flexes, teal stitching
        bool sad = kd > 2.5; col = sad ? vec3(.030, .018, .013) : vec3(.020, .012, .009); col *= .75 + .5 * gn; col = mix(col, col * 2.4 + vec3(.012, .008, .005), wear * .5);
        float crease = abs(sin(a * 62. + gm * 5.)) * smoothstep(.0, .4, gm - .35); col *= 1. - .25 * crease;
        float edge = 1. - smoothstep(0., .0022, ed); col *= 1. - .35 * edge; rough = .5 - .2 * edge + .25 * wear - .1 * (1. - gm); if (sad) rough -= .08;
        float sl = W * .5 - .0045; float onS = smoothstep(.0007, .0003, abs(ed - .0045)) * step(.011, W); float dash = step(fract(a * 230.), .62); col = mix(col, vec3(.0, .26, .24) * (.7 + .5 * gn), onS * dash); G += vec3(0., 0., 0.);
      } else if (kd < 1.5) { // brass: warm yellow, tarnished brown-green in the recesses, bright where rubbed
        float tar = smoothstep(.35, .8, ns(vec3(a * 300., b * 300., 5.)) * .6 + ns(vec3(vR * 60.)) * .4); col = mix(vec3(.62, .42, .17), vec3(.20, .17, .08), tar * .7); col = mix(col, vec3(.10, .15, .09), tar * smoothstep(.6, .9, gn) * .5); metal = 1.; rough = .26 + .4 * tar; 
      } else if (kd < 2.5) { // saddle cloth: woven, deep blue ground, teal and blue border bands, interlaced lozenge pattern
        float ex = min(a, A - a), e2 = min(ex, ed); vec2 q = vec2(a, b) / .052; vec2 f = abs(fract(q) - .5); float dia = abs(f.x + f.y - .5), dia2 = abs(max(f.x, f.y) - .26);
        vec3 base = vec3(.004, .013, .034) * (.8 + .4 * gn); float lines = 1. - smoothstep(.012, .03, dia), dots = 1. - smoothstep(.05, .09, length(f - .5) ), star = 1. - smoothstep(.01, .026, dia2);
        base = mix(base, vec3(.0, .12, .13), lines * .8); base = mix(base, vec3(.01, .05, .20), star * .6 * smoothstep(.0, .5, f.x + f.y)); base = mix(base, vec3(.0, .22, .20), dots * .7);
        float bd1 = smoothstep(.012, .013, e2) * (1. - smoothstep(.026, .027, e2)), bd2 = smoothstep(.034, .035, e2) * (1. - smoothstep(.040, .041, e2)), bd3 = smoothstep(.046, .047, e2) * (1. - smoothstep(.049, .050, e2));
        col = base; col = mix(col, vec3(.0, .24, .22), bd1); col = mix(col, vec3(.01, .09, .32), bd2); col = mix(col, vec3(.0, .20, .19), bd3); col = mix(col, vec3(.0, .30, .28), 1. - smoothstep(.0, .008, e2));
        col = mix(col, vec3(.07, .055, .04), smoothstep(.0, .02, (1. - smoothstep(0., .5, vR.y - .55)) * ns(vR * 14.)) * .0);
        float wv = sin(a / .0021 * 6.2832) * sin(b / .0021 * 6.2832); col *= 1. - .14 * (1. - sst(.0006, .0016, px)) + .14 * wv * (1. - sst(.0006, .0016, px)); rough = .92; G = vec3(0.);
      } else if (kd < 4.5) { // girth webbing: close teal-black rib weave
        col = vec3(.004, .016, .020) * (.7 + .5 * gn); float rib = sin(b / .0016 * 6.2832) * .5 + .5; col *= .7 + .5 * rib; float edge = 1. - smoothstep(0., .004, ed); col = mix(col, vec3(.03, .015, .01), edge); rough = .85;
      } else { col = vec3(.0, .30, .27) * (.6 + .6 * gn); rough = .8; }
      // dust and sweat: lighter dust on top faces, darker near the coat where the strap meets it
      col = mix(col, vec3(.13, .10, .07), .08 * ns(vec3(vR * 30.)) * (1. - metal));
      diffuseColor.rgb = col; gRough = rough; gMetal = metal; gW = (kd < .5 || (kd > 2.5 && kd < 3.5)) ? .6 : (kd > 1.5 && kd < 2.5) ? .15 : 0.; gP = 40.; gS = .02;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, .05, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { // weave and leather grain relief through the strap coordinates
        if (vKd > 1.5 && vKd < 2.5) { float w = 6.2832 / .0021; float wf = 1. - sst(.0006, .0016, length(fwidth(vTk.xy))); float hs = sin(vTk.x * w) * sin(vTk.y * w); vec2 gr = vec2(cos(vTk.x * w) * sin(vTk.y * w), sin(vTk.x * w) * cos(vTk.y * w)) * w * .00028 * wf; vec3 dPx = dFdx(-vViewPosition), dPy = dFdy(-vViewPosition); float dhx = gr.x * dFdx(vTk.x) + gr.y * dFdx(vTk.y), dhy = gr.x * dFdy(vTk.x) + gr.y * dFdy(vTk.y); vec3 r1 = cross(dPy, normal), r2 = cross(normal, dPx); float det = dot(dPx, r1); normal = normalize(abs(det) * normal - sign(det) * (dhx * r1 + dhy * r2)); }
        else if (vKd < 1.5 || (vKd > 2.5 && vKd < 3.5)) { vec4 t = nd(vec3(vTk.x * 90., vTk.y * 90., 1.)); vec3 dPx = dFdx(-vViewPosition), dPy = dFdy(-vViewPosition); vec2 gr = t.yz * 90. * .00012; float dhx = gr.x * dFdx(vTk.x) + gr.y * dFdx(vTk.y), dhy = gr.x * dFdy(vTk.x) + gr.y * dFdy(vTk.y); vec3 r1 = cross(dPy, normal), r2 = cross(normal, dPx); float det = dot(dPx, r1); normal = normalize(abs(det) * normal - sign(det) * (dhx * r1 + dhy * r2)); }
      }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (vKd > 4.5) totalEmissiveRadiance += vec3(.0, .30, .27) * .35 * (.6 + glow);
      if (vKd > 1.5 && vKd < 2.5) { float ex2 = min(min(vTk.x, vTk.z - vTk.x), min(vTk.y, vTk.w - vTk.y)); totalEmissiveRadiance += vec3(.0, .30, .27) * .05 * smoothstep(.014, .012, abs(ex2 - .0195)) * (.6 + glow); }
      ${EDGE}`);
  };
  return mat;
}
