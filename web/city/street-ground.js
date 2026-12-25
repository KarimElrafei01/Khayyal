// Ground of the whole plan: one mesh whose tops follow ground() from plan.js exactly, with kerb faces between heights.
// Everything you see on it (wear, cracks, stains, pavers, kerb paint, lane marks) is computed per pixel from the world position.
import * as THREE from 'three';
import { MAIN, CROSS, ALLEY, KERB, ground } from './plan.js';

const XS = [-320, -95, -MAIN.walk, -MAIN.road, MAIN.road, MAIN.walk, 95, 320];
const ZS = [-320, -150, ALLEY.z0, ALLEY.z1, 36, CROSS.z - CROSS.road, CROSS.z + CROSS.road, 50, 150, 320];

export function buildGroundGeometry() {
  const pos = [], nor = [], idx = [];
  const quad = (a, b, c, d, n) => { const i = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(...p); nor.push(...n); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const H = (i, j) => ground((XS[i] + XS[i + 1]) / 2, (ZS[j] + ZS[j + 1]) / 2);
  for (let i = 0; i < XS.length - 1; i++) for (let j = 0; j < ZS.length - 1; j++) {
    const x0 = XS[i], x1 = XS[i + 1], z0 = ZS[j], z1 = ZS[j + 1], h = H(i, j);
    quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], [0, 1, 0]);
    if (i < XS.length - 2) { const h2 = H(i + 1, j); if (h !== h2) { const lo = Math.min(h, h2), hi = Math.max(h, h2), s = h > h2 ? 1 : -1; // face at x1, looking towards the lower side
      s > 0 ? quad([x1, lo, z0], [x1, lo, z1], [x1, hi, z1], [x1, hi, z0], [1, 0, 0]) : quad([x1, lo, z1], [x1, lo, z0], [x1, hi, z0], [x1, hi, z1], [-1, 0, 0]); } }
    if (j < ZS.length - 2) { const h2 = H(i, j + 1); if (h !== h2) { const lo = Math.min(h, h2), hi = Math.max(h, h2), s = h > h2 ? 1 : -1;
      s > 0 ? quad([x1, lo, z1], [x0, lo, z1], [x0, hi, z1], [x1, hi, z1], [0, 0, 1]) : quad([x0, lo, z1], [x1, lo, z1], [x1, hi, z1], [x0, hi, z1], [0, 0, -1]); } }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  g.computeBoundingSphere(); return g;
}

// manholes and drains: x, z, radius (round) or half-length (drain), kind 0 round iron, 1 square utility cover, 2 kerb drain along z, 3 stone cover
export const COVERS = [
  [-1.8, -128, .36, 0], [1.9, -104, .36, 0], [-4.9, -77, .36, 0], [1.6, -52, .36, 0], [-1.7, -22, .36, 0], [4.7, -9, .36, 0], [1.8, 14, .36, 0], [-1.9, 29, .36, 0], [-4.8, 70, .36, 0], [1.7, 96, .36, 0], [-1.6, 122, .36, 0],
  [0.4, 43.2, .36, 0], [-31, 44.6, .36, 0], [28, 41.3, .36, 0], [64, 43.2, .36, 0], [-70, 41, .36, 0],
  [7.6, -61, .26, 1], [-8.2, 21, .26, 1], [8.4, 88, .26, 1], [-7.7, -112, .26, 1], [-7.2, -12, .26, 1], [7.1, 65, .26, 1],
  [31, -41.2, .38, 3], [49, -40.4, .38, 3],
  [5.8, -90, .5, 2], [-5.8, -60, .5, 2], [5.8, -25, .5, 2], [-5.8, 8, .5, 2], [5.8, 24, .5, 2], [-5.8, 64, .5, 2], [5.8, 80, .5, 2], [-5.8, 110, .5, 2], [5.8, 130, .5, 2], [-5.8, -135, .5, 2],
];

const GLSL = /* glsl */`
varying vec3 vWP; varying vec3 vWN;
uniform sampler2D tAsC, tAsN, tAsR, tAs2, tPvC, tPvN, tCbC, tCnC, tCnN;
uniform sampler2D tNz; uniform vec4 uCov[34]; uniform float uBase;
// speed: value noise read from a small random texture (one fetch instead of four hashes); texture gradients taken once, before any branch
vec2 gDx, gDy; float gK;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+19.19)); }
float vn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return textureLod(tNz, (mod(i,256.)+f+.5)/256., 0.).r; }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }
// the slow noise that lays out the big patches and tones stays computed, so the streets keep the same layout
float vnH(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x), f.y); }
float fbmH(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*vnH(p); p=p*2.03+7.1; a*=.5; } return s; }
float lum(vec3 c){ return dot(c, vec3(.3,.59,.11)); }
vec3 sr(vec3 c){ return pow(c, vec3(2.2)); }
// texture read that hides repetition: two scales/rotations cross-faded by low-frequency noise
vec4 tx(sampler2D t, vec2 p, float sc){
  vec2 uA = p*sc, uB = mat2(.82,.57,-.57,.82)*p*sc*.43+vec2(.37,.71); mat2 rb = mat2(.82,.57,-.57,.82)*(sc*.43);
  if(gK <= 0.) return textureGrad(t, uA, gDx*sc, gDy*sc);
  if(gK >= 1.) return textureGrad(t, uB, rb*gDx, rb*gDy);
  return mix(textureGrad(t, uA, gDx*sc, gDy*sc), textureGrad(t, uB, rb*gDx, rb*gDy), gK);
}
vec3 txN(sampler2D t, vec2 p, float sc){ vec3 n = tx(t,p,sc).xyz*2.-1.; return n; }
// voronoi cracks: thin dark lines where two cells meet
float cracks(vec2 q, float sc){
  vec2 g = q*sc, i = floor(g), f = fract(g); float d1=9., d2=9.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o = vec2(float(x),float(y)); vec2 r = o + h22(i+o) - f; float d = dot(r,r); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return 1. - smoothstep(0., .045, sqrt(d2)-sqrt(d1));
}
float roadEdge(vec2 q){ // distance to the nearest road kerb, measured inside the road
  float ax = abs(q.x), az = abs(q.y-43.), d = 99.;
  if(az > 4.) d = min(d, 6.-ax);
  if(ax > 6.) d = min(d, 4.-az);
  if(ax <= 6. && az <= 4.) d = min(d, length(vec2(ax-6., az-4.)));
  return max(d, 0.);
}
// pavement height field (metres) for relief and puddles: grout, sunken and broken tiles
float tileH(vec2 q, out float sunk){
  vec2 g = q/.3, t = floor(g), f = fract(g); float e = min(min(f.x,1.-f.x), min(f.y,1.-f.y));
  float r1 = h21(t), r2 = h21(t+7.7); sunk = step(.88, r2);
  float h = -.007*(1.-smoothstep(0.,.07,e)) - .009*sunk;
  h -= sunk*dot(f-.5, vec2(.5,.3))*.008;
  float cr = step(.82, r1) * (1.-smoothstep(0.,.02, abs(dot(f-.5, normalize(vec2(1.,.6+r1*2.)))+ (r2-.5)*.2 + .05*sin(f.y*9.))));
  h -= cr*.006;
  float brk = step(.965, r1) * step(.45, f.x) * step(.4, f.y); h -= brk*.03;
  return h;
}
struct Sf { vec3 alb; float rough; vec3 nrm; };
vec3 tilt(vec3 n, float sc){ return normalize(vec3(n.x*sc, 1., -n.y*sc)); }
vec3 tanN(vec3 t, float sc){ return normalize(vec3(t.x*sc, t.z, t.y*sc)); } // tangent space with u=x, v=z (the way every texture here is sampled) to world, y up
vec3 slabs(vec2 q, out float rough, out float hgt, out vec3 nrm);

Sf roadSurf(vec2 q){
  Sf s; vec3 t = tx(tAsN, q, 1.1).xyz*2.-1.;
  vec3 A = tx(tAsC, q, 1.1).rgb, A2 = tx(tAs2, q, 1.4).rgb; A = mix(vec3(.2), A, .88)*vec3(1.06,1.0,.92); t.xy *= .8;
  float big = fbmH(q*.06+4.), mid = fbm(q*.4+9.);
  vec3 col = A*mix(1.5,2.5,big); col = mix(col, A2*.75*(1.+.5*mid), smoothstep(.5,.72,fbm(q*.22+5.))*.55);
  col *= .8+.4*mid; col *= .86+.28*vn(q*55.)*(.6+.4*vn(q*13.));
  float rough = tx(tAsR, q, 1.1).r; rough = mix(.82, 1., rough);
  float de = roadEdge(q); float nz = 1.; float flt = 0.; float ax0 = abs(q.x), az0 = abs(q.y-43.);
  // repair patches and trenches
  vec2 pc = floor(q/9.); vec2 r = h22(pc+2.5), r2 = h22(pc+11.);
  vec2 cen = (pc+.25+.5*r2)*9., hs = vec2(1.1+2.2*r.y, .8+1.6*r2.x);
  vec2 d = abs(q-cen)-hs; float inP = step(r.x,.5) * step(max(d.x,d.y),0.); float edgeP = step(r.x,.5) * (1.-smoothstep(0.,.07,abs(max(d.x,d.y))));
  if(inP>0.) col = mix(col, A*vec3(.95,.93,.9)*1.5*(.85+.3*fbm(q*2.)), inP*.9); rough = mix(rough, .9, inP); flt += inP*.6;
  col *= 1.-edgeP*.45;
  float tr = r2.y;
  if(tr>.82){ float bz = abs(q.x-(floor(q.x/6.)*6.+3.)+ (r.y-.5)*2.) ; float inT = step(bz,.32)*step(.3,h21(vec2(floor(q.y/14.),pc.x))); col = mix(col, A*1.3, inT*.85); col *= 1.-.4*step(bz,.34)*step(.31,bz)*step(.3,h21(vec2(floor(q.y/14.),pc.x))); flt += inT*.5; }
  // cracks, stronger near kerbs and in crack zones
  float cz = smoothstep(.5,.75,fbmH(q*.13+2.)) + (1.-smoothstep(0.,1.5,de))*.5;
  float cr = cz>0. ? cracks(q+vec2(vnH(q*2.)*.15), 1.1)*clamp(cz,0.,1.) : 0.; col *= 1.-cr*.4; rough = mix(rough, 1., cr);
  float fz = smoothstep(.62,.8,fbmH(q*.1+8.)); float fine = fz>0. ? cracks(q*1.3+5., 3.7)*fz*.6 : 0.; col *= 1.-fine*.4;
  // wheel tracks: polished darker bands, oil drips between them
  float ax = abs(q.x), az = abs(q.y-43.);
  float trk = 0.; float lx = ax - 1.8; trk = max(exp(-pow((lx-.75)/.24,2.)), exp(-pow((lx+.75)/.24,2.))); if(az>4.) {} else trk *= 0.;
  float tz = q.y-43.; float cx = abs(q.y-44.7); float cx2 = abs(q.y-41.3); float tkz = 0.;
  float trkM = (az>4.) ? max(exp(-pow((ax-2.55)/.24,2.)), exp(-pow((ax-1.05)/.24,2.))) : 0.;
  float trkC = (ax>6.) ? max(max(exp(-pow((q.y-45.45)/.24,2.)), exp(-pow((q.y-43.95)/.24,2.))), max(exp(-pow((q.y-42.05)/.24,2.)), exp(-pow((q.y-40.55)/.24,2.)))) : 0.;
  trk = max(trkM, trkC); trk *= .55+.45*vn(q*vec2(.9,.9)+3.);
  col *= 1.-.42*trk; rough *= 1.-.28*trk;
  float lane = (az>4.) ? exp(-pow((ax-1.8)/.45,2.)) + smoothstep(4.,4.4,ax)*(1.-smoothstep(5.6,5.9,ax))*.8 : exp(-pow((q.y-44.7)/.45,2.)) + exp(-pow((q.y-41.3)/.45,2.));
  float oil = lane>.004 ? smoothstep(.56,.78, fbm(q*vec2(1.3,.9)+9.)) * clamp(lane,0.,1.) : 0.; col *= 1.-.5*oil; rough = mix(rough,.42,oil); flt += oil*.7;
  float damp = de<3. ? smoothstep(.5,.8, fbm(q*.25+31.)) * (1.-smoothstep(0.,3.,de)) : 0.; col *= 1.-.38*damp; rough = mix(rough,.45,damp); flt += damp*.4;
  // sealed tar seams: transverse joints and the centre seam
  { float zt = q.y/6.3 + .35*vn(vec2(q.x*.35, q.y*.04)); float dT = abs(fract(zt)-.5)*6.3; float seam = (1.-smoothstep(.012,.04,abs(dT-3.15)+.02*(vn(q*9.)-.5)))*(.5+.5*vn(q*3.));
    float dL = abs(q.x-.06*sin(q.y*.23)); float seamL = (1.-smoothstep(.01,.035,dL))*step(4.,az0)*(.45+.55*vn(q*vec2(1.,2.)));
    float sm = max(seam*step(.0,6.-ax0)*step(4.,az0), seamL); col *= 1.-.5*sm; rough = mix(rough,.35,sm*.6); }
  // dust gathered at the kerb
  float dust = 0.;
  if(de < 2.3){ dust = (1.-smoothstep(0.,.9+1.3*vn(q*1.1), de)) * (.5+.5*fbm(q*3.5)); dust *= 1.-.8*oil;
    float bank = (1.-smoothstep(0.,.45+.35*vn(q*2.3), de)) * (.45+.55*fbm(q*6.)); dust = max(dust*.7, bank); }
  col = mix(col, sr(vec3(.6,.54,.44))*(.75+.4*mid), clamp(dust*.85,0.,1.)); rough = mix(rough,.97,dust); flt += dust*.6;
  // grit and gravel specks
  float sp = step(.985, h21(floor(q*38.))); col += sp*.04*(1.-de/3.);
  // paint: centre dashes, stop lines, zebra
  
  float paint = 0.; float jz = step(az,5.5)*step(ax,6.);
  paint = max(paint, step(ax,.08)*step(mod(q.y+2.,9.),3.)*(1.-step(az,7.)));
  paint = max(paint, step(az,.08)*step(mod(q.x+2.,9.),3.)*step(12.,ax));
  paint = max(paint, step(abs(q.y-33.4),.2)*step(q.x,-.1)*step(-5.9,q.x)); paint = max(paint, step(abs(q.y-52.6),.2)*step(.1,q.x)*step(q.x,5.9));
  paint = max(paint, step(abs(q.x+13.8),.2)*step(44.,q.y)*step(q.y,46.9)); paint = max(paint, step(abs(q.x-13.8),.2)*step(39.1,q.y)*step(q.y,42.));
  float zeb = 0.;
  float zb = step(.5,fract(q.x*.9+.5)); // bars one metre wide period
  zeb = max(zeb, step(34.5,q.y)*step(q.y,37.5)*step(ax,5.9)*step(fract(q.x*.8+.5),.55));
  zeb = max(zeb, step(48.5,q.y)*step(q.y,51.5)*step(ax,5.9)*step(fract(q.x*.8+.5),.55));
  zeb = max(zeb, step(9.5,ax)*step(ax,12.5)*step(39.1,q.y)*step(q.y,46.9)*step(fract(q.y*.8+.5),.55));
  float pa = max(paint*.9, zeb*1.);
  if(pa > 0.){ float wear = .4+.6*smoothstep(.15,.85, fbm(q*vec2(7.,5.)+1.))*(.7+.3*vn(q*.7)); wear *= 1.-.5*trk;
    pa *= clamp(wear*1.15, 0., 1.) * smoothstep(.1,.5, lum(A)*5.+vn(q*9.)*.7);
    col = mix(col, sr(vec3(.72,.7,.62))*(.9+.2*vn(q*5.)), pa*.85); rough = mix(rough,.7,pa); flt += pa*.5; }
  s.alb = col; s.rough = rough; s.nrm = tanN(t, mix(.9,.25,clamp(flt,0.,1.)));
  return s;
}

Sf pavSurf(vec2 q, float de){
  Sf s;
  float zt = fbmH(q*.05+11.) + (h21(floor(q/7.))-.5)*.12;
  float sunk = 0.; float h0 = 0.;
  float mP = smoothstep(.0,.03, zt-.56) , mC = smoothstep(.0,.03,.34-zt); bool useT = mP < 1. && mC < 1.;
  if(mP < 1.) h0 = tileH(q, sunk);
  vec2 g = q/.3, t = floor(g), f = fract(g); float r1 = h21(t), r2 = h21(t+7.7);
  // 1) cement tiles, two greys and the odd terracotta one
  vec3 tile = vec3(0.); float tr = .85;
  if(useT){
  tile = sr(mix(vec3(.60,.56,.49), vec3(.50,.48,.43), h21(t+3.3)));
  tile *= .8+.35*r1; if(r2>.94) tile = sr(vec3(.46,.24,.17))*(.8+.4*r1);
  vec3 cd = texture2D(tCnC, f*.28+vec2(r1,r2)*.7).rgb; tile *= clamp(.6+1.0*lum(cd), .6, 1.15);
  float e = min(min(f.x,1.-f.x), min(f.y,1.-f.y)); tile = mix(sr(vec3(.2,.18,.15))*(.7+.6*vn(q*9.)), tile, smoothstep(0.,.06,e+ .012*(vn(q*30.)-.5)));
  { float bk = step(.965,r1)*step(.45,f.x)*step(.4,f.y); vec3 sand = sr(vec3(.56,.47,.34))*(.65+.7*vn(q*55.)); float ch = step(.78, vn(q*38.+3.)); sand = mix(sand, sr(vec3(.5,.49,.46))*(.8+.4*vn(q*90.)), ch*.8); tile = mix(tile, sand, bk); } // broken tile: sand and rubble
  float crk = step(.82, r1) * (1.-smoothstep(0.,.02, abs(dot(f-.5, normalize(vec2(1.,.6+r1*2.)))+(r2-.5)*.2+.05*sin(f.y*9.)))); tile *= 1.-.6*crk;
  tile *= 1.-.25*sunk;
  tr = mix(.84, .96, vn(q*7.)); { float gr = vn(q*75.), g2 = vn(q*210.+5.); tile *= .80+.26*gr+.16*g2; float pit = smoothstep(.80,.92, vn(q*95.+31.)); tile *= 1.-.45*pit; float chip = smoothstep(.10,.0, e+.10*(vn(q*17.+r1*9.)-.42)); tile = mix(tile, sr(vec3(.40,.35,.28))*(.7+.5*gr), chip*.75); float grime = smoothstep(.45,.8, fbm(q*1.7+r2*3.)); tile *= 1.-.30*grime; tile = mix(tile, sr(vec3(.58,.49,.37)), .22*smoothstep(.4,.75, fbm(q*.8+60.))); }
  }
  // 2) interlocking pavers (texture) repaired patches
  vec3 pv = vec3(0.), pvn = vec3(0.,0.,1.); if(mP > 0.){ pv = tx(tPvC, q, .75).rgb*1.35; pv *= .8+.45*vn(q*.9); pvn = tx(tPvN, q, .75).xyz*2.-1.; }
  // 3) poured concrete patch with cracks
  vec3 cc = vec3(0.); if(mC > 0.){ cc = tx(tCnC, q, .35).rgb*1.5; cc *= .9+.25*vn(q*.6); cc = mix(cc, cc*vec3(1.1,1.0,.9), .5); float ccr = cracks(q+3., .8)*.8; cc *= 1.-.5*ccr; }
  vec3 col = mix(tile, pv, mP); col = mix(col, cc, mC);
  float rough = mix(tr, .8, mP); rough = mix(rough, .75, mC);
  // everything dusted and dirtied
  float big = fbmH(q*.07); col *= .8+.45*big; col *= .85+.3*vn(q*2.1);
  float stain = smoothstep(.62,.74, fbm(q*.9+17.)); col *= 1.-.35*stain;
  float dust = de<.5 ? (1.-smoothstep(0.,.5,de))*(.4+.6*fbm(q*5.)) : 0.; col = mix(col, sr(vec3(.62,.52,.4)), dust*.55);
  float puddle = smoothstep(.7,.8, fbm(q*.35+41.)) * (1.-mP)*.8; col *= 1.-.25*puddle; rough = mix(rough,.6,puddle);
  // facade dirt line
  float fd = (abs(q.x)>9.5-.4 && abs(q.y-43.)>7.-.4+99.) ? 0. : 0.;
  s.alb = min(col, vec3(.62)); s.rough = clamp(rough,.6,1.);
  // normal from the height field by finite differences, plus paver texture normal
  float px = max(length(gDx), length(gDy)); float nk = 1.-smoothstep(.006,.045,px), gk = 1.-smoothstep(.001,.009,px); vec2 sl = vec2(0.);
  if(nk > 0. && mP < 1.){ float sk; float hx = tileH(q+vec2(.012,0.),sk), hz = tileH(q+vec2(0.,.012),sk); sl = clamp(vec2(hx-h0, hz-h0)/.012, -.45, .45)*nk; }
  if(gk > 0.) sl += (vec2(vn(q*160.), vn(q*160.+19.))-.5)*.30*gk; if(nk > 0.) sl += (vec2(vn(q*24.), vn(q*24.+7.))-.5)*.10*nk;
  vec3 n = normalize(vec3(-sl.x, 1., -sl.y));
  vec3 pn = tanN(pvn, 1.1); n = normalize(mix(n, pn, mP) + vec3(0.));
  s.nrm = n; return s;
}

Sf slabSurf(vec2 q){
  Sf s; float rough, hgt; vec3 nrm; vec3 col = slabs(q, rough, hgt, nrm); s.alb = col; s.rough = rough; s.nrm = nrm; return s;
}

vec3 slabs(vec2 q, out float rough, out float hgt, out vec3 nrm){
  float rh = .5; float rr = floor(q.y/rh); float top = rr*rh+(h21(vec2(rr,3.))-.5)*.16;
  if(q.y<top) rr -= 1.; top = rr*rh+(h21(vec2(rr,3.))-.5)*.16; float bot = (rr+1.)*rh+(h21(vec2(rr+1.,3.))-.5)*.16;
  float x = q.x + h21(vec2(rr,8.))*5.; float cw = .85; float i = floor(x/cw); float fx = x/cw-i;
  float jl = (h21(vec2(i,rr))-.5)*.35, jr = (h21(vec2(i+1.,rr))-.5)*.35;
  if(fx<jl){ i-=1.; fx = x/cw-i; jl=(h21(vec2(i,rr))-.5)*.35; jr=(h21(vec2(i+1.,rr))-.5)*.35; } else if(fx>1.+jr){ i+=1.; fx = x/cw-i; jl=(h21(vec2(i,rr))-.5)*.35; jr=(h21(vec2(i+1.,rr))-.5)*.35; }
  vec2 id = vec2(i, rr); float r1 = h21(id), r2 = h21(id+5.5), r3 = h21(id+9.1);
  float dx = min(fx-jl, 1.+jr-fx)*cw, dz = min(q.y-top, bot-q.y); float e = min(dx,dz);
  vec3 base = mix(sr(vec3(.66,.58,.46)), sr(vec3(.58,.54,.48)), r1); if(r2>.9) base = sr(vec3(.62,.47,.38)); if(r2<.08) base = sr(vec3(.7,.65,.56));
  base *= .72+.5*r3;
  vec3 det = tx(tAs2, q, 1.3).rgb; base *= .5+1.2*lum(det)*1.6; base *= .8+.4*fbm(q*7.);
  float cr = r3>=.7 ? cracks(q+id, 1.6)*(.6+.4*vn(q*4.)) : 0.; base *= 1.-.65*cr;
  float jw = .006+.010*vn(q*13.+id); float jt = 1.-smoothstep(jw*.4,jw*1.6,e+.006*(vn(q*40.)-.5));
  float edgeW = (1.-smoothstep(0.,.05,e+.01*(vn(q*25.)-.5)))*(1.-jt); base *= 1.+.12*edgeW; base = mix(base, sr(vec3(.7,.64,.54)), edgeW*.22);
  float walk = exp(-pow((q.y+41.)/1.3,2.)); base *= 1.-.2*walk+ .08*walk*vn(q*3.);
  float wall = smoothstep(1.7,2.8,abs(q.y+41.)); base *= 1.-.35*wall*(.4+.6*fbm(q*3.));
  base = mix(base, sr(vec3(.40,.33,.25))*(.55+.8*vn(q*70.)), jt*.8);
  float sunk = step(.9, r2*0.+h21(id+1.7)); base *= 1.-.2*sunk;
  float pud = smoothstep(.68,.76, fbm(q*.5+23.)); base *= 1.-.25*pud;
  rough = mix(.88, .5, walk*.6); rough = mix(rough, .45, max(pud, sunk*.5)*.7); rough = mix(rough,.95,jt);
  hgt = -.012*jt - .018*sunk;
  float sdt = 0.01; vec2 qx = q+vec2(sdt,0.), qz = q+vec2(0.,sdt);
  // cheap relief: tilt towards joints
  vec2 gdir = vec2(sign(.5-fx)*.0, sign((top+bot)*.5-q.y));
  vec3 t = tx(tAsN, q, 1.1).xyz*2.-1.;
  nrm = normalize(vec3(t.x*.35 + (fx<.5?1.:-1.)*jt*.9*step(dx,dz), 1., t.y*.35 + (q.y<(top+bot)*.5?1.:-1.)*jt*.9*step(dz,dx)));
  return base;
}

Sf farSurf(vec2 q){
  Sf s; vec3 c = tx(tAs2, q, .3).rgb*1.2; c = mix(c, tx(tPvC, q, .2).rgb, .35); c *= .8+.5*fbm(q*.2);
  c = mix(c, sr(vec3(.58,.48,.36)), .45); s.alb = c; s.rough = .95; s.nrm = vec3(0.,1.,0.); return s;
}

Sf kerbFace(vec3 p, vec3 wn){
  Sf s; float along = abs(wn.x) > .5 ? p.z : p.x; float h = clamp(p.y/.15, 0., 1.);
  float id = floor(along/.9+.37); float blk = mod(id,2.);
  vec3 paint = blk>.5 ? sr(vec3(.72,.70,.62)) : sr(vec3(.05,.05,.045));
  float nse = fbm(vec2(along*3.1, p.y*18.)+id);
  float wearM = smoothstep(.35,.7, nse + (1.-h)*.35); // paint worn off, bare concrete
  vec3 conc = sr(vec3(.4,.38,.34))*(.8+.4*vn(vec2(along*6., p.y*30.)));
  vec3 col = mix(paint*(.85+.3*vn(vec2(along*9.,p.y*50.))), conc, wearM*.75);
  col = mix(col, sr(vec3(.10,.09,.08)), (1.-smoothstep(0.,.5,h))*.5*(.5+.5*vn(vec2(along*2.,3.)))); // tyre rubber and grime low down
  col = mix(col, sr(vec3(.55,.46,.35)), (1.-smoothstep(0.,.3,h))*.25);
  float jn = 1.-smoothstep(0.,.012, abs(fract(along/.9+.37)-.0)*.9*.9 ); col *= 1.-.5*jn;
  s.alb = col; s.rough = .85; s.nrm = normalize(wn + vec3(vn(vec2(along*20.,p.y*80.))-.5, 0., vn(vec2(along*20.+9.,p.y*80.))-.5)*.25); return s;
}

void cover(inout Sf s, vec2 d, vec4 c){ float k = c.w;
    if(k < .5){ float r = length(d); if(r < c.z+.07){
      float ring = .5+.5*sin(r*70.); float pat = .5+.5*sin(d.x*40.)*sin(d.y*40.);
      vec3 lid = sr(vec3(.10,.095,.09))*(.6+.7*mix(ring,pat,.5)); lid *= .8+.4*vn(d*30.);
      vec3 frm = sr(vec3(.30,.28,.25))*(.8+.4*vn(d*18.));
      float inl = 1.-smoothstep(c.z-.015,c.z,r), gap = smoothstep(c.z-.02,c.z,r)*(1.-smoothstep(c.z,c.z+.02,r));
      vec3 cc = mix(frm, lid, inl); cc = mix(cc, vec3(.01), gap*.9); float m = 1.-smoothstep(c.z+.04,c.z+.07,r);
      s.alb = mix(s.alb, cc, m); s.rough = mix(s.rough, .42, m); s.nrm = mix(s.nrm, vec3(0.,1.,0.), m*.8); } }
    else if(k < 1.5){ vec2 a = abs(d); if(a.x<c.z+.04 && a.y<c.z+.04){ vec3 lid = sr(vec3(.12,.11,.1))*(.7+.5*vn(d*25.)); float inl = step(max(a.x,a.y), c.z); float gp = step(c.z-.015, max(a.x,a.y))*inl; lid *= 1.-gp*.8; vec3 cc = mix(sr(vec3(.3,.28,.25)), lid, inl); float m = 1.-smoothstep(c.z+.02,c.z+.04,max(a.x,a.y)); s.alb = mix(s.alb,cc,m); s.rough = mix(s.rough,.5,m); s.nrm = mix(s.nrm, vec3(0.,1.,0.), m*.8);} }
    else if(k < 2.5){ vec2 a = abs(vec2(d.x*1., d.y)); if(a.x<.2 && a.y<c.z){ float bars = step(.45, fract(d.y*9.)); vec3 cc = mix(vec3(.005), sr(vec3(.14,.13,.12))*(.8+.4*vn(d*30.)), bars); float m = 1.-smoothstep(.17,.2,a.x); s.alb = mix(s.alb, cc, m); s.rough = mix(s.rough,.5,m); } }
    else { float r = length(d); if(r < c.z+.05){ float inl = 1.-smoothstep(c.z-.015,c.z,r); vec3 cc = mix(sr(vec3(.4,.34,.27)), sr(vec3(.22,.2,.18))*(.7+.5*vn(d*35.)), inl); float rr = .5+.5*sin(r*50.); cc *= .8+.3*rr*inl; float m = 1.-smoothstep(c.z+.02,c.z+.05,r); s.alb = mix(s.alb, cc, m); s.rough = mix(s.rough,.5,m);} }
}
Sf surf(vec3 p, vec3 wn){
  Sf s; vec2 q = p.xz;
  if(wn.y < .5) return kerbFace(p, wn);
  bool alley = q.y > -44. && q.y < -38. && q.x > 9.5;
  if(p.y < .06){ if(alley) s = slabSurf(q); else s = roadSurf(q); }
  else {
    float ax = abs(q.x), az = abs(q.y-43.); float dM = max(ax-6.,0.), dC = max(az-4.,0.); float de = min(dM,dC);
    bool walk = ax < 9.5 || az < 7.;
    if(walk) {
      s = pavSurf(q, de);
      // painted kerbstone strip along the road edge
      if(de < .17){
        float along = dM <= dC ? q.y : q.x; float id = floor(along/.9+.37); float blk = mod(id,2.);
        vec3 paint = blk>.5 ? sr(vec3(.72,.70,.62)) : sr(vec3(.05,.05,.045));
        float nse = fbm(q*vec2(2.7,2.7)+id); vec3 conc = sr(vec3(.42,.40,.36))*(.8+.4*vn(q*20.));
        vec3 col = mix(paint*(.8+.3*vn(q*30.)), conc, smoothstep(.45,.75,nse)*.7); col = mix(col, sr(vec3(.5,.42,.32)), .25*vn(q*4.));
        float ed = smoothstep(.15,.17,de); col = mix(col, sr(vec3(.08,.07,.06)), ed*.85);
        float jn = 1.-smoothstep(0.,.012, abs(fract(along/.9+.37))*.9); col *= 1.-.4*jn;
        s.alb = col; s.rough = .8; s.nrm = vec3(0.,1.,0.);
      }
    } else s = farSurf(q);
  }
  // manholes, utility covers, drains
  if(wn.y > .5){
    for(int i=0;i<34;i++){ vec4 c = uCov[i]; vec2 d = q - c.xy; if(abs(d.x)<.6 && abs(d.y)<.6) cover(s, d, c); }
  }
  return s;
}
Sf surfBase(vec3 p, vec3 wn){
  Sf s; vec2 q = p.xz; s.nrm = vec3(0.,1.,0.); s.rough = .9;
  bool alley = q.y > -44. && q.y < -38. && q.x > 9.5;
  if(wn.y<.5) s.alb = sr(vec3(.4)); else if(p.y<.06) s.alb = alley ? texture2D(tCbC, q*.4).rgb : texture2D(tAsC, q*.4).rgb*1.6;
  else s.alb = texture2D(tPvC, q*.5).rgb*1.3;
  return s;
}
`;

function noiseTexture() { // 256 x 256 random lattice: r = value noise
  const n = 256, d = new Uint8Array(n * n * 4); let a = 1234567; for (let i = 0; i < d.length; i++) { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; d[i] = (a >>> 8) & 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}

export function makeGroundMaterial(tex, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 1, side: THREE.DoubleSide });
  const cov = []; for (let i = 0; i < 34; i++) { const c = COVERS[i]; cov.push(c ? new THREE.Vector4(c[0], c[1], c[2], c[3]) : new THREE.Vector4(0, 0, 0, 9)); }
  const u = { tAsC: { value: tex.asphalt.c }, tAsN: { value: tex.asphalt.n }, tAsR: { value: tex.asphalt.r }, tAs2: { value: tex.asphalt2.c }, tPvC: { value: tex.pavers.c }, tPvN: { value: tex.pavers.n }, tCbC: { value: tex.cobble.c }, tCnC: { value: tex.concrete.c }, tCnN: { value: tex.concrete.n }, tNz: { value: noiseTexture() }, uCov: { value: cov }, uBase: { value: opts.baseline ? 1 : 0 } };
  m.userData.uniforms = u;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix*vec4(position,1.)).xyz; vWN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <map_fragment>', 'gDx = dFdx(vWP.xz); gDy = dFdy(vWP.xz); gK = smoothstep(.3,.7,vnH(vWP.xz*.043+3.3)); Sf SF; if(uBase>.5) SF = surfBase(vWP, vWN); else SF = surf(vWP, normalize(vWN)); diffuseColor.rgb = SF.alb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = SF.rough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize((viewMatrix*vec4(SF.nrm,0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'streetground' + (opts.baseline ? 'B' : '');
  return m;
}
