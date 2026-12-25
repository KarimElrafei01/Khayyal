// Shared shader patches: wear by cause (soot, drips, cracks, patched render, chipped corners, dust, rust, faded paint),
// glass with dust, sky glints and rooms behind lit windows, and shop signs with a bright core.
const NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.5 + vn(p*2.03+3.1)*.28 + vn(p*4.1+7.7)*.15 + vn(p*8.3+1.3)*.07; }
float gWearR = 0.;`;

export function wear(mat, o = {}) {
  const O = { soot: 1, patch: 0, patchRate: .12, crack: 0, dust: 1, edge: 0, edgeCol: [.58, .52, .44], rust: 0, under: 0, fade: 0, desat: 0, peel: 0, bare: [.5, .36, .22], ...o };
  mat.onBeforeCompile = sh => {
    for (const k of ['soot', 'patch', 'patchRate', 'crack', 'dust', 'edge', 'rust', 'fade', 'desat', 'peel', 'under']) sh.uniforms['u_' + k] = { value: O[k] };
    sh.uniforms.u_edgeCol = { value: O.edgeCol }; sh.uniforms.u_bare = { value: O.bare };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aq; varying vec4 vQ; varying vec3 vWP; varying vec3 vWN; varying float vIH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vQ = vec4(aq.xy, aq.zw * 64.); vec4 wp_ = vec4(transformed, 1.0);
        #ifdef USE_BATCHING
          wp_ = batchingMatrix * wp_;
        #endif
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix * wp_; vIH = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898,78.233,37.719)))*43758.5453);
        #else
          // baked copies carry their hash in aq.x, shared pieces in their place
          vIH = (aq.z == 0. && aq.x > 0.) ? aq.x : 0.5; // (u16 attributes: see Pack in buildings-core.js)
          #ifdef USE_BATCHING
            if (dot(batchingMatrix[3].xyz, batchingMatrix[3].xyz) > 0.) vIH = fract(sin(dot(batchingMatrix[3].xyz, vec3(12.9898,78.233,37.719)))*43758.5453);
          #endif
        #endif
        wp_ = modelMatrix * wp_; vWP = wp_.xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vQ; varying vec3 vWP; varying vec3 vWN; varying float vIH;\nuniform float u_soot,u_patch,u_patchRate,u_crack,u_dust,u_edge,u_rust,u_fade,u_desat,u_peel,u_under; uniform vec3 u_edgeCol,u_bare;\n' + NOISE)
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (u_desat > 0.) { float l_ = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l_), u_desat); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float hh = vWP.x + vWP.z, y = vWP.y; float wallish = 1. - smoothstep(.55,.9,abs(vWN.y));
        float big = fbm(vec2(hh*.09, y*.12)+7.3 + vIH*13.);
        diffuseColor.rgb *= .84 + .32*big;
        // patched render: some cells re-plastered in a slightly different tone with a hard border
        vec2 cg = vec2(hh/1.9, y/1.25), ci = floor(cg), cf = fract(cg); float ch = h21(ci+3.1);
        float isP = step(1.-u_patchRate, ch) * wallish;
        diffuseColor.rgb *= mix(1., .82+.3*h21(ci+9.7), isP);
        float pb = min(min(cf.x,1.-cf.x)*1.9, min(cf.y,1.-cf.y)*1.25);
        diffuseColor.rgb *= 1. - isP*(1.-smoothstep(0.,.035,pb))*.3; gWearR += isP*.12;
        // cracks: rare, fine, broken into segments, with side branches and a lit lip on one edge
        // speed: every term below is skipped where its weight is zero; the result is the same
        if (u_crack > 0. && wallish > 0.) { vec2 cp = vec2(hh*1.15, y*1.15); float region = smoothstep(.5,.66,fbm(cp*.28+vec2(4.,9.)));
          if (region > 0.) {
          float a0 = abs(fbm(cp+vec2(5.,2.))-.5), a1 = abs(fbm(cp+vec2(.006,-.006)+vec2(5.,2.))-.5);
          float b0 = abs(fbm(cp*2.4+19.)-.5);
          float brk = smoothstep(.42,.58,fbm(cp*3.3+2.));
          float main0 = (1.-smoothstep(.0,.0065,a0)), main1 = (1.-smoothstep(.0,.0065,a1));
          float br0 = (1.-smoothstep(.0,.0045,b0)) * (1.-smoothstep(.015,.06,a0)) * smoothstep(.5,.62,fbm(cp*5.+7.));
          float c0 = clamp(main0*brk + br0, 0., 1.) * region * u_crack * wallish, c1 = clamp(main1*brk, 0., 1.) * region * u_crack * wallish;
          diffuseColor.rgb *= 1. - .72*c0; diffuseColor.rgb *= 1. + .45*max(c1 - c0, 0.); gWearR += c0*.2; } }
        // vertical soot / drip streaks, stronger high up under the cornices and fading toward the pavement
        if (wallish > 0. && u_soot > 0.) { float streak = fbm(vec2(hh*2.4, y*.13)+vIH*9.);
          float fade = smoothstep(0., 1., 1. - y/16.);
          diffuseColor.rgb *= 1. - .4*u_soot*smoothstep(.42,.82,streak)*(.3+.7*fade)*wallish; }
        // splash zone and rising damp near the ground
        float gr = 1. - smoothstep(0., 1.7, y);
        if (gr > 0.) diffuseColor.rgb *= 1. - .55*gr*(.45+.55*fbm(vec2(hh*2.7, y*3.2)));
        float dampY = smoothstep(.0, 2.4, 2.4 - abs(y-.6)); float damp = dampY > 0. ? dampY * smoothstep(.5,.8,fbm(vec2(hh*.7,y*.9)+11.)) : 0.;
        diffuseColor.rgb *= 1. - .22*damp; gWearR -= .15*damp;
        // soffits and undersides sit in shadow and collect soot
        if (u_under > 0. && vWN.y < .05) diffuseColor.rgb *= 1. - u_under*smoothstep(.05,-.55,vWN.y)*(.75+.25*fbm(vWP.xz*3.));
        // dust settles on upward faces
        float upf = smoothstep(.55,.95,vWN.y);
        if (upf > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66,.57,.44)*(.8+.4*fbm(vWP.xz*2.3)), upf*.38*u_dust); gWearR += upf*.2*u_dust;
        // exposed brick where the render has peeled off
        if (u_patch > 0.) { float pe = fbm(vec2(hh*.5, y*.5)+31.7); float pm = smoothstep(.66,.7,pe)*u_patch*wallish;
          vec2 b = vec2(hh/.24 + mod(floor(y/.075),2.)*.5, y/.075); vec2 bi = floor(b), bf = fract(b); float mort = step(bf.x,.07)+step(bf.y,.13);
          vec3 brick = mix(vec3(.5,.2,.13), vec3(.62,.3,.18), h21(bi)) * (.8+.4*vn(b*3.)); brick = mix(brick, vec3(.5,.47,.42), clamp(mort,0.,1.));
          diffuseColor.rgb = mix(diffuseColor.rgb, brick, pm); gWearR += pm*.1; }
        // chipped and rubbed edges
        if (u_edge > 0. && min(vQ.z, vQ.w) > .22) { float d = min(min(vQ.x,1.-vQ.x)*vQ.z, min(vQ.y,1.-vQ.y)*vQ.w);
          if (d < .085) { float n = fbm(vWP.xy*7. + vWP.zz*7.); float gate = smoothstep(.58,.78, fbm(vWP.xy*2.2 + vWP.zz*2.2 + 9.));
          float chip = (1. - smoothstep(.0, .022 + .05*n, d - .01*n)) * gate;
          diffuseColor.rgb = mix(diffuseColor.rgb, u_edgeCol*(.8+.4*n), chip*u_edge); gWearR += chip*.2; } }
        // rust blooms (iron, brackets, shutters)
        if (u_rust > 0.) { float r_ = smoothstep(.62,.8,fbm(vWP.xy*vec2(9.,4.)+vWP.zz*4.+vIH*5.)) * u_rust * (.35+.65*(1.-smoothstep(0.,2.5,vWP.y)+.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.2,.09)*(.7+.6*vn(vWP.xy*30.)), r_); gWearR += r_*.3; }
        // sun fade and peeling paint (painted wood and metal)
        if (u_fade > 0.) { float f_ = u_fade*(.35+.65*vIH); float l2 = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l2)*1.25 + vec3(.05), f_*smoothstep(.2,1.,fbm(vWP.xy*2.+vIH*4.)+.3)); }
        if (u_peel > 0.) { float pl = smoothstep(.7,.74,fbm(vWP.xy*vec2(14.,6.) + vWP.zz*14. + vIH*7.)) * u_peel; diffuseColor.rgb = mix(diffuseColor.rgb, u_bare*(.7+.6*vn(vWP.xy*40.)), pl); gWearR += pl*.2; }
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + gWearR, .12, 1.);');
  };
  mat.customProgramCacheKey = () => 'wear' + JSON.stringify(O);
}

// glass: dust, diagonal sky glints, and a little room behind lit panes (back-light, curtains, lamp, door frame)
export function glass(mat, strength) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aq; varying vec2 vGU; varying float vGH; varying vec3 vGW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGU = uv; vGH = aq.x; vGW = (modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGU; varying float vGH; varying vec3 vGW;\n' + NOISE)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float dust_ = smoothstep(.4,.95,fbm(vGW.xy*vec2(1.6,1.1)+vGW.zz*1.6)) * (.4+.6*(1.-vGU.y)); roughnessFactor = clamp(roughnessFactor + dust_*.55, .05, 1.);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 vc_ = vColor.rgb * 4.; float mx = max(vc_.r, max(vc_.g, vc_.b)); float em = smoothstep(.62,.86,mx);
          vec2 g = vGU; float hsh = vGH;
          // room: warm wall, brighter near a ceiling lamp, curtain edges, a dark furniture band, a door frame silhouette
          float lamp = exp(-14.*dot(g-vec2(.3+.4*hsh,.9), g-vec2(.3+.4*hsh,.9)));
          float wallv = .55 + .5*g.y - .25*smoothstep(.45,0.,g.y);
          float curt = smoothstep(.0,.16,g.x) * smoothstep(1.,.84,g.x); curt = mix(.55, 1., curt);
          float furn = 1. - .55*smoothstep(.34,.3,g.y)*step(.35,hsh);
          float doorf = 1. - .6*step(.62,hsh)*step(abs(g.x-.75),.1)*step(g.y,.8);
          float room = (wallv*.75 + lamp*1.2) * curt * furn * doorf;
          totalEmissiveRadiance += vc_ * em * ${strength.toFixed(2)} * room;
          // sky glint across unlit panes
          float st = smoothstep(.0,.07, .5 - abs(fract((g.x*.8 + g.y*.55 + hsh*.7)*1.2) - .5)) ;
          totalEmissiveRadiance += vec3(.5,.56,.64) * st * .07 * (1.-em) * (.6+.4*vn(g*5.)); }`);
  };
  mat.customProgramCacheKey = () => 'glassroom' + strength;
}

// signs: atlas cell is 2 columns x 16 rows; local coords give a bright core and dirty edges, plus soot streaks
export function sign(mat, k) {
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSW = (modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSW;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 lc_ = vec2(fract(vMapUv.x*2.), fract(vMapUv.y*16.)); float edgeD = min(min(lc_.x,1.-lc_.x)*4., min(lc_.y,1.-lc_.y));
        float drt = fbm(vec2((vSW.x+vSW.z)*6., vSW.y*2.4)); float grime_ = (1.-smoothstep(0.,.16,edgeD))*.4 + smoothstep(.5,.85,drt)*.28*(1.-lc_.y);
        diffuseColor.rgb *= 1. - grime_;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float core = 1. - smoothstep(.15,.7,abs(lc_.y-.5)*2.); float coreX = 1. - smoothstep(.3,1.,abs(lc_.x-.5)*2.);
          totalEmissiveRadiance *= vColor.rgb * 4. * ${k.toFixed(2)} * (.55 + .9*core*(.5+.5*coreX)) * (1. - grime_*.9); }`);
  };
  mat.customProgramCacheKey = () => 'signcore' + k;
}

// ------------------------------------------------------------------ the far version: flat walls, windows drawn by the shader
// attributes: fw (u m, height m, bay m, seed)  fp (window w, window h, sill, mode: 0 plain 1 grid 2 bands 3 back wall)
//             fs (shutter rgb, shutter share)  fq (balcony share, lit share, floor height, shop floor)  ft (surround rgb, balcony tint)
export function farMaterial(THREE, SHOP_H) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fw, fp, fs, fq, ft; varying vec4 vFW, vFP, vFS, vFQ, vFT; varying float vFY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFW = fw; vFP = fp; vFS = fs; vFQ = fq; vFT = ft; vFY = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vFW, vFP, vFS, vFQ, vFT; varying float vFY; vec3 gLit = vec3(0.);
float fh(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
// coverage of the interval a..b at x, antialiased over w
float band(float x, float a, float b, float w){ return clamp((min(x + w*.5, b) - max(x - w*.5, a)) / max(w, 1e-4), 0., 1.); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float wallY = vFY, hh = vFW.x;
        // the same soot and damp the near walls get, without the fine grain
        float big = fh(floor(vec2(hh*.11, wallY*.14)) + vFW.w);
        diffuseColor.rgb *= .93 + .12*big;
        float grain = fh(floor(vec2(hh*1.6, wallY*2.2))) - .5; diffuseColor.rgb *= 1. + .13*grain*clamp(1. - fwidth(hh)*2., 0., 1.);
        diffuseColor.rgb *= 1. - .4*(1. - smoothstep(0., 1.8, wallY));
        float mode = vFP.w;
        if (mode > .5) {
          float du = fwidth(vFW.x), dv = fwidth(vFY), bay = vFW.z, flH = vFQ.z;
          float cu = vFW.x / bay, iu = floor(cu), x = (fract(cu) - .5) * bay;
          if (vFY < ${SHOP_H.toFixed(2)} && vFQ.w > .5) {
            float sb = 4.1, iu2 = floor(vFW.x / sb), x2 = (fract(vFW.x / sb) - .5) * sb, h = fh(vec2(iu2, vFW.w));
            float op = band(x2, -1.6, 1.6, du) * band(vFY, .5, 3.0, dv);
            vec3 inside = h < .3 ? vec3(.07,.065,.06) : vec3(.04,.028,.018);
            diffuseColor.rgb = mix(diffuseColor.rgb, inside, op);
            gLit += op * step(.3, h) * mix(vec3(.55,.33,.15), vec3(.5,.45,.36), fh(vec2(h, 3.))) * (.2 + .45*fh(vec2(iu2, 7.))) * (.8 + .4*step(.5, fract(vFY*1.7)) * step(.3, fract(vFW.x*3.)));
            float sg = band(x2, -1.9, 1.9, du) * band(vFY, 3.1, 4.1, dv);
            vec3 sc = .3 * vec3(fh(vec2(iu2,11.)+vFW.w), fh(vec2(iu2,13.)+vFW.w)*.7, fh(vec2(iu2,17.)+vFW.w)*.6) + .04;
            diffuseColor.rgb = mix(diffuseColor.rgb, sc, sg); gLit += sg * sc * .5 * (.8 + .4*step(.45, fract(vFW.x*2.3)));
          } else if (vFY > ${SHOP_H.toFixed(2)}) {
            float cv = (vFY - ${SHOP_H.toFixed(2)}) / flH, iv = floor(cv), y = fract(cv) * flH, dvf = dv;
            vec2 id = vec2(iu, iv) + vFW.w * 17.;
            float h = fh(id), ww = vFP.x * .5, sill = vFP.z, top = sill + vFP.y;
            if (mode > 2.5 && mode < 3.5) { // back and side walls: small irregular windows
              if (fh(id + 5.) < .75) { float w = band(x, -ww, ww, du) * band(y, sill, top, dvf); vec3 g = vec3(.05,.055,.065); diffuseColor.rgb = mix(diffuseColor.rgb, g, w); gLit += w * step(.8, h) * vec3(.8,.46,.2); }
            } else {
              bool skel = mode > 3.5;
              float ring = band(x, -ww - .14, ww + .14, du) * band(y, sill - .08, top + .16, dvf);
              diffuseColor.rgb = mix(diffuseColor.rgb, vFT.rgb, ring);
              float w = band(x, -ww, ww, du) * band(y, sill, top, dvf);
              float shut = step(fh(id + 2.), vFS.w);
              float lit = step(h, vFQ.y);
              vec3 glassC = mix(vec3(.04,.05,.065), vec3(.10,.12,.15), fh(id + 8.));
              vec3 pane = mix(glassC, vFS.rgb * (.8 + .4*fh(id + 4.)), shut);
              float mull = band(x, -.035, .035, du) * (1. - shut);
              pane = mix(pane, vec3(.3,.29,.26), mull);
              diffuseColor.rgb = mix(diffuseColor.rgb, pane, w);
              gLit += w * lit * (1. - shut) * vec3(1.25,.72,.3) * (.6 + .6*fh(id + 9.));
              if (skel) { // concrete belts and columns round the brick
                float fr = max(band(y, -.17, .17, dvf), band(x, -bay*.5, -bay*.5 + .19, du) + band(x, bay*.5 - .19, bay*.5, du));
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3,.28,.25), clamp(fr, 0., 1.)); gLit *= 1. - clamp(fr, 0., 1.);
              } else if (mode > 1.5) { // continuous balconies
                float run = band(x, -bay*.5, bay*.5, du) * step(fh(vec2(floor(vFW.x / (bay*3.)), vFW.w)), .8);
                diffuseColor.rgb *= 1. - .5 * run * band(y, flH - .55, flH, dvf);
                float par = run * band(y, -.08, 1.08, dvf);
                diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * vFT.w, par); gLit *= 1. - par;
                diffuseColor.rgb *= 1. - .35 * run * band(y, -.3, -.08, dvf);
              } else if (vFQ.x > 0.) {
                float has = step(fh(vec2(iu, floor(iv*.5)) + vFW.w*5.), vFQ.x);
                float slab = has * band(x, -.92, .92, du) * band(y, .1, 1.22, dvf);
                float rail = .55 + .45 * step(.5, fract(x / .24)) * step(.25, y) * step(y, 1.1);
                rail = mix(rail, .8, clamp(du / .12, 0., 1.));
                diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * vFT.w * rail, slab); gLit *= 1. - slab;
                diffuseColor.rgb *= 1. - .45 * has * band(x, -1., 1., du) * band(y, -.45, .1, dvf);
              }
            }
            diffuseColor.rgb *= 1. - .18 * band(y, -.1, .1, dvf); // floor belt
          }
        }
      }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gLit;');
  };
  mat.customProgramCacheKey = () => 'farwall';
  return mat;
}
