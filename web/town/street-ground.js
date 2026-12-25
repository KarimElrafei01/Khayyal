// Ground of the whole plan: flat cells whose tops follow ground() from plan.js exactly, with kerb faces between heights, cut into 192 m tiles.
// Everything you see on it (wear, cracks, stains, paving of each neighbourhood, kerb paint, lane marks, crossings) is computed per pixel.
// Each pixel runs one surface only, chosen by the kind of its cell. The noise is baked into small textures (noiseTextures below).
import * as THREE from 'three';
import { ROADS, LANES, SQUARE, ground, surface, BAYS, MAWQAF, MQ, KERB, DECK, deckY, deckAt, HILL, NC, inNewCairo } from './plan.js';
import { releaseOnUpload } from './street-util.js';
import { applyTunnelShade } from './tunnel-shared.js';

const GLSL = /* glsl */`
varying vec3 vWP; varying vec3 vWN; varying float vKf; varying vec4 vR; varying vec2 vS;
uniform sampler2D tAsC, tAsN, tAsR, tAs2, tPvC, tPvN, tCbC, tCnC;
uniform sampler2D tNz, tHv, tFbm, tVor; // baked noise, see noiseTextures()
float vK; // surface kind of this cell (see K in the builder)
bool gNC; // a cell of New Cairo: new asphalt, granite pavements
// speed: all noise is read from small baked textures. Texture gradients are taken once, before any branch
vec2 gDx, gDy; float gK, gLod; // gLod = log2 of the pixel's footprint on the ground (short axis, metres)
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+19.19)); }
// tNz = random lattice of the fine noise; tHv = h21 of the lattice points (the slow noise that lays out the big patches)
vec2 lat(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return (mod(i,256.)+f+.5)/256.; }
float vn(vec2 p){ return textureLod(tNz, lat(p), 0.).r; }
float vnH(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return textureLod(tHv, (mod(i,1024.)+f+.5)/1024., 0.).r; }
float fbmH(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*vnH(p); p=p*2.03+7.1; a*=.5; } return s; }
// four octaves in one read: tFbm holds them already summed, 8 texels to a unit, repeating every 128 units; k = scale of p per metre
// the few patterns that draw hard outlines (bare paving, puddles, wet and oily patches that catch the sun) are summed as before, so their shapes are where they were
float fbm4(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }
float fbm(vec2 p, float k){ return textureLod(tFbm, p/128. + .5/1024., gLod + log2(k*8.)).r; }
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
// tVor holds, for every point of a 32 x 32 cell pattern, where the two nearest cell points are, so the distances stay exact and the lines sharp
float cracks(vec2 q, float sc){
  vec2 g = q*sc, f = fract(g); vec4 t = textureLod(tVor, g/32., 0.);
  return 1. - smoothstep(0., .045, abs(length(t.zw-f) - length(t.xy-f)));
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
vec3 slabs(vec2 q, float a, out float rough, out float hgt, out vec3 nrm);

Sf roadSurf(vec2 q){
  Sf s; vec3 t = tx(tAsN, q, 1.1).xyz*2.-1.;
  vec3 A = tx(tAsC, q, 1.1).rgb; A = mix(vec3(.2), A, .88)*vec3(1.06,1.0,.92); t.xy *= .8;
  float big = fbmH(q*.06+4.), mid = fbm(q*.4+9., 0.4);
  vec3 col = A*mix(1.5,2.5,big); float w2 = smoothstep(.5,.72,fbm(q*.22+5., 0.22))*.55; if(w2 > 0.) col = mix(col, tx(tAs2, q, 1.4).rgb*.75*(1.+.5*mid), w2); // the second asphalt, only where it shows
  col *= .8+.4*mid; col *= .86+.28*vn(q*55.)*(.6+.4*vn(q*13.));
  float rough = mix(.82, 1., tx(tAsR, q, 1.1).r);
  // local frame of the road: u across from the centre line, v along
  float flt = 0.; bool jn = vK > 1.5; bool xr = vK > .5 && !jn;
  float u = xr ? q.y - vR.x : q.x - vR.x, v = xr ? q.x : q.y, hw = vR.y, s0 = vR.z, s1 = vR.w, au = abs(u);
  float de;
  if(!jn) de = hw - au;
  else { // junction: kerbs only where an arm is missing, dust in the corners. vR = (cx, hx, cz, hz), vS.x = arms
    float dx = q.x - vR.x, dz = q.y - vR.z; float arms = vS.x;
    de = length(vec2(vR.y-abs(dx), vR.w-abs(dz)));
    if(mod(floor(arms),2.) < .5) de = min(de, vR.w+dz); if(mod(floor(arms/2.),2.) < .5) de = min(de, vR.w-dz);
    if(mod(floor(arms/4.),2.) < .5) de = min(de, vR.y+dx); if(mod(floor(arms/8.),2.) < .5) de = min(de, vR.y-dx);
    u = dx; au = abs(u); hw = vR.y; }
  de = max(de, 0.);
  // repair patches and trenches
  vec2 pc = floor(q/9.); vec2 r = h22(pc+2.5), r2 = h22(pc+11.);
  vec2 cen = (pc+.25+.5*r2)*9., hs = vec2(1.1+2.2*r.y, .8+1.6*r2.x);
  vec2 d = abs(q-cen)-hs; float inP = step(r.x,.5) * step(max(d.x,d.y),0.); float edgeP = step(r.x,.5) * (1.-smoothstep(0.,.07,abs(max(d.x,d.y))));
  if(inP>0.) col = mix(col, A*vec3(.95,.93,.9)*1.5*(.85+.3*fbm(q*2., 2.)), inP*.9); rough = mix(rough, .9, inP); flt += inP*.6;
  col *= 1.-edgeP*.45;
  float tr = r2.y;
  if(tr>.82){ float g = step(.3,h21(vec2(floor(v/14.),pc.x))); float bz = abs(u-(floor(u/6.)*6.+3.)+(r.y-.5)*2.); float inT = step(bz,.32)*g; col = mix(col, A*1.3, inT*.85); col *= 1.-.4*step(bz,.34)*step(.31,bz)*g; flt += inT*.5; }
  // cracks, stronger near kerbs and in crack zones
  float cz = smoothstep(.5,.75,fbmH(q*.13+2.)) + (1.-smoothstep(0.,1.5,de))*.5;
  float cr = cz>0. ? cracks(q+vec2(vnH(q*2.)*.15), 1.1)*clamp(cz,0.,1.) : 0.; col *= 1.-cr*.4; rough = mix(rough, 1., cr);
  float fz = smoothstep(.62,.8,fbmH(q*.1+8.)); float fine = fz>0. ? cracks(q*1.3+5., 3.7)*fz*.6 : 0.; col *= 1.-fine*.4;
  // wheel tracks: polished darker bands, oil drips between them
  float ln = hw > 4.5 ? 1.8 + (hw-6.)*.3 : 1.7;
  float trk = 0., lane = 0.;
  if(!jn){ float t1 = (au-ln-.75)/.24, t2 = (au-ln+.75)/.24; trk = max(exp(-t1*t1), exp(-t2*t2)) * (.55+.45*vn(q*.9+3.)); float l1 = (au-ln)/.45; lane = exp(-l1*l1) + (hw>5. ? smoothstep(4.,4.4,au)*(1.-smoothstep(5.6,5.9,au))*.8 : 0.); }
  col *= 1.-.42*trk; rough *= 1.-.28*trk;
  float oil = lane>.004 ? smoothstep(.56,.78, fbm4(q*vec2(1.3,.9)+9.)) * clamp(lane,0.,1.) : 0.; col *= 1.-.5*oil; rough = mix(rough,.42,oil); flt += oil*.7;
  float damp = de<3. ? smoothstep(.5,.8, fbm4(q*.25+31.)) * (1.-smoothstep(0.,3.,de)) : 0.; col *= 1.-.38*damp; rough = mix(rough,.45,damp); flt += damp*.4;
  // sealed tar seams: transverse joints and the centre seam
  if(!jn){ float zt = v/6.3 + .35*vn(vec2(u*.35, v*.04)); float dT = abs(fract(zt)-.5)*6.3; float seam = (1.-smoothstep(.012,.04,abs(dT-3.15)+.02*(vn(q*9.)-.5)))*(.5+.5*vn(q*3.));
    float dL = abs(u-.06*sin(v*.23)); float seamL = (1.-smoothstep(.01,.035,dL))*(.45+.55*vn(q*vec2(1.,2.)));
    float sm = max(seam, seamL); col *= 1.-.5*sm; rough = mix(rough,.35,sm*.6); }
  // dust gathered at the kerb
  float dust = 0.;
  if(de < 2.3){ dust = (1.-smoothstep(0.,.9+1.3*vn(q*1.1), de)) * (.5+.5*fbm(q*3.5, 3.5)); dust *= 1.-.8*oil;
    float bank = (1.-smoothstep(0.,.45+.35*vn(q*2.3), de)) * (.45+.55*fbm(q*6., 6.)); dust = max(dust*.7, bank); }
  col = mix(col, sr(vec3(.6,.54,.44))*(.75+.4*mid), clamp(dust*.85,0.,1.)); rough = mix(rough,.97,dust); flt += dust*.6;
  // grit and gravel specks
  float sp = step(.985, h21(floor(q*38.))); col += sp*.04*(1.-de/3.);
  // paint: centre dashes, stop lines and a zebra at both ends of every stretch between junctions
  float pa = 0.;
  if(!jn){ float e0 = v - s0, e1 = s1 - v, end = min(e0, e1);
    float d = e1 < e0 ? vS.y : vS.x; // pavement width of the road being met sets where the crossing lies
    bool tun = xr && abs(vR.x - ${HILL.bore.z}.) < .1 && q.x > ${HILL.x0}. && q.x < ${HILL.x1}.; // in the tunnel: a solid centre line and edge lines
    if(tun){ if(au < .08 || abs(au - (hw-.32)) < .06) pa = .9; } else if(au < .08 && end > d+3.4) pa = .9*step(mod(v+2.,9.),3.);
    if(end > d-1.5 && end < d+1.5 && au < hw-.2) pa = step(fract(u*.8+.5),.55);
    float side = (e1 < e0 ? 1. : -1.) * (xr ? 1. : -1.); // the lane that arrives at this end
    if(end > d+2.6 && end < d+2.97 && u*side > .1 && au < hw-.1) pa = .9; }
  if(pa > 0.){ float wear = .4+.6*smoothstep(.15,.85, fbm(q*vec2(7.,5.)+1., 7.))*(.7+.3*vn(q*.7)); wear *= 1.-.5*trk;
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
  tr = mix(.84, .96, vn(q*7.)); { float gr = vn(q*75.), g2 = vn(q*210.+5.); tile *= .80+.26*gr+.16*g2; float pit = smoothstep(.80,.92, vn(q*95.+31.)); tile *= 1.-.45*pit; float chip = smoothstep(.10,.0, e+.10*(vn(q*17.+r1*9.)-.42)); tile = mix(tile, sr(vec3(.40,.35,.28))*(.7+.5*gr), chip*.75); float grime = smoothstep(.45,.8, fbm(q*1.7+r2*3., 1.7)); tile *= 1.-.30*grime; tile = mix(tile, sr(vec3(.58,.49,.37)), .22*smoothstep(.4,.75, fbm(q*.8+60., 0.8))); }
  }
  // 2) interlocking pavers (texture) repaired patches
  vec3 pv = vec3(0.), pvn = vec3(0.,0.,1.); if(mP > 0.){ pv = tx(tPvC, q, .75).rgb*1.35; pv *= .8+.45*vn(q*.9); pvn = tx(tPvN, q, .75).xyz*2.-1.; }
  // 3) poured concrete patch with cracks
  vec3 cc = vec3(0.); if(mC > 0.){ cc = tx(tCnC, q, .35).rgb*1.5; cc *= .9+.25*vn(q*.6); cc = mix(cc, cc*vec3(1.1,1.0,.9), .5); float ccr = cracks(q+3., .8)*.8; cc *= 1.-.5*ccr; }
  vec3 col = mix(tile, pv, mP); col = mix(col, cc, mC);
  float rough = mix(tr, .8, mP); rough = mix(rough, .75, mC);
  // everything dusted and dirtied
  float big = fbmH(q*.07); col *= .8+.45*big; col *= .85+.3*vn(q*2.1);
  float stain = smoothstep(.62,.74, fbm(q*.9+17., 0.9)); col *= 1.-.35*stain;
  float dust = de<.5 ? (1.-smoothstep(0.,.5,de))*(.4+.6*fbm(q*5., 5.)) : 0.; col = mix(col, sr(vec3(.62,.52,.4)), dust*.55);
  float puddle = smoothstep(.7,.8, fbm(q*.35+41., 0.35)) * (1.-mP)*.8; col *= 1.-.25*puddle; rough = mix(rough,.6,puddle);
  s.alb = min(col, vec3(.62)); s.rough = clamp(rough,.6,1.);
  // normal from the height field by finite differences, plus paver texture normal
  float px = max(length(gDx), length(gDy)); float nk = 1.-smoothstep(.006,.045,px), gk = 1.-smoothstep(.001,.009,px); vec2 sl = vec2(0.);
  if(nk > 0. && mP < 1.){ float sk; float hx = tileH(q+vec2(.012,0.),sk), hz = tileH(q+vec2(0.,.012),sk); sl = clamp(vec2(hx-h0, hz-h0)/.012, -.45, .45)*nk; }
  if(gk > 0.) sl += (vec2(vn(q*160.), vn(q*160.+19.))-.5)*.30*gk; if(nk > 0.) sl += (vec2(vn(q*24.), vn(q*24.+7.))-.5)*.10*nk;
  vec3 n = normalize(vec3(-sl.x, 1., -sl.y));
  vec3 pn = tanN(pvn, 1.1); n = normalize(mix(n, pn, mP) + vec3(0.));
  s.nrm = n; return s;
}

// cut stone flags. a = distance across the way from its middle line
vec3 slabs(vec2 q, float a, out float rough, out float hgt, out vec3 nrm){
  float rh = .5; float rr = floor(q.y/rh); float top = rr*rh+(h21(vec2(rr,3.))-.5)*.16;
  if(q.y<top) rr -= 1.; top = rr*rh+(h21(vec2(rr,3.))-.5)*.16; float bot = (rr+1.)*rh+(h21(vec2(rr+1.,3.))-.5)*.16;
  float x = q.x + h21(vec2(rr,8.))*5.; float cw = .85; float i = floor(x/cw); float fx = x/cw-i;
  float jl = (h21(vec2(i,rr))-.5)*.35, jr = (h21(vec2(i+1.,rr))-.5)*.35;
  if(fx<jl){ i-=1.; fx = x/cw-i; jl=(h21(vec2(i,rr))-.5)*.35; jr=(h21(vec2(i+1.,rr))-.5)*.35; } else if(fx>1.+jr){ i+=1.; fx = x/cw-i; jl=(h21(vec2(i,rr))-.5)*.35; jr=(h21(vec2(i+1.,rr))-.5)*.35; }
  vec2 id = vec2(i, rr); float r1 = h21(id), r2 = h21(id+5.5), r3 = h21(id+9.1);
  float dx = min(fx-jl, 1.+jr-fx)*cw, dz = min(q.y-top, bot-q.y); float e = min(dx,dz);
  vec3 base = mix(sr(vec3(.66,.58,.46)), sr(vec3(.58,.54,.48)), r1); if(r2>.9) base = sr(vec3(.62,.47,.38)); if(r2<.08) base = sr(vec3(.7,.65,.56));
  base *= .72+.5*r3;
  vec3 det = tx(tAs2, q, 1.3).rgb; base *= .5+1.2*lum(det)*1.6; base *= .8+.4*fbm(q*7., 7.);
  float cr = r3>=.7 ? cracks(q+id, 1.6)*(.6+.4*vn(q*4.)) : 0.; base *= 1.-.65*cr;
  float jw = .006+.010*vn(q*13.+id); float jt = 1.-smoothstep(jw*.4,jw*1.6,e+.006*(vn(q*40.)-.5));
  float edgeW = (1.-smoothstep(0.,.05,e+.01*(vn(q*25.)-.5)))*(1.-jt); base *= 1.+.12*edgeW; base = mix(base, sr(vec3(.7,.64,.54)), edgeW*.22);
  float walk = exp(-pow(a/1.3,2.)); base *= 1.-.2*walk+ .08*walk*vn(q*3.);
  float wall = smoothstep(1.7,2.8,abs(a)); base *= 1.-.35*wall*(.4+.6*fbm(q*3., 3.));
  base = mix(base, sr(vec3(.40,.33,.25))*(.55+.8*vn(q*70.)), jt*.8);
  float sunk = step(.9, r2*0.+h21(id+1.7)); base *= 1.-.2*sunk;
  float pud = smoothstep(.68,.76, fbm4(q*.5+23.)); base *= 1.-.25*pud;
  rough = mix(.88, .5, walk*.6); rough = mix(rough, .45, max(pud, sunk*.5)*.7); rough = mix(rough,.95,jt);
  hgt = -.012*jt - .018*sunk;
  // cheap relief: tilt towards joints
  vec3 t = tx(tAsN, q, 1.1).xyz*2.-1.;
  nrm = normalize(vec3(t.x*.35 + (fx<.5?1.:-1.)*jt*.9*step(dx,dz), 1., t.y*.35 + (q.y<(top+bot)*.5?1.:-1.)*jt*.9*step(dz,dx)));
  return base;
}

// New Cairo: kerbs of pale dressed granite, no paint
vec3 ncKerb(float along, float y){
  float f = fract(along/1.); vec3 c = sr(vec3(.66,.65,.62))*(.93+.14*h21(vec2(floor(along),3.)))*(.9+.2*vn(vec2(along*31., y*31.)));
  return c*(1.-.4*(1.-smoothstep(.004,.012,min(f,1.-f))));
}
Sf kerbFace(vec3 p, vec3 wn){
  Sf s; float along = abs(wn.x) > .5 ? p.z : p.x; float h = clamp(p.y/.15, 0., 1.);
  if(gNC){ s.alb = ncKerb(along, p.y)*(.8+.2*h); s.rough = .7; s.nrm = wn; return s; }
  float id = floor(along/.9+.37); float blk = mod(id,2.);
  vec3 paint = blk>.5 ? sr(vec3(.72,.70,.62)) : sr(vec3(.05,.05,.045));
  float nse = fbm(vec2(along*3.1, p.y*18.)+id, 18.);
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

// joint lines that fade out instead of sparkling when they get thinner than a pixel
float joint(float d, float w){ float px = max(length(gDx), length(gDy)); return (1.-smoothstep(w*.5, w+px, d)) * min(1., w*2.5/max(px,1e-4)); }
// New Cairo streets: freshly laid dark asphalt, crisp white paint, nothing patched or cracked
Sf ncRoadSurf(vec2 q){
  Sf s; vec3 t = tx(tAsN, q, 1.1).xyz*2.-1.; vec3 A = tx(tAsC, q, 1.1).rgb;
  vec3 col = mix(vec3(lum(A)), A, .25)*vec3(.98,.99,1.04)*1.05; col *= .9+.2*fbmH(q*.06+4.); col *= .86+.28*vn(q*55.)*(.6+.4*vn(q*13.));
  float rough = mix(.82, 1., tx(tAsR, q, 1.1).r);
  bool jn = vK > 1.5; bool xr = vK > .5 && !jn;
  float u = xr ? q.y - vR.x : q.x - vR.x, v = xr ? q.x : q.y, hw = vR.y, au = abs(u), pa = 0.;
  if(!jn){
    float e0 = v - vR.z, e1 = vR.w - v, end = min(e0, e1), d = e1 < e0 ? vS.y : vS.x;
    float px = max(length(gDx), length(gDy));
    float ln = hw > 4.5 ? 1.8 + (hw-6.)*.3 : 1.7; col *= 1. - .1*(1.-smoothstep(.2,.6, abs(abs(au-ln)-.75))); // the first faint wheel tracks
    if(end > d+3.4){ if(au < .07) pa = step(mod(v+2.,9.),4.5); if(abs(au-(hw-.3)) < .06) pa = 1.; }
    if(end > d-1.5 && end < d+1.5 && au < hw-.25) pa = step(fract(u*.8+.5),.55);
    float side = (e1 < e0 ? 1. : -1.) * (xr ? 1. : -1.);
    if(end > d+2.6 && end < d+2.97 && u*side > .1 && au < hw-.25) pa = 1.;
  }
  if(pa > 0.){ col = mix(col, sr(vec3(.86,.86,.83))*(.93+.14*vn(q*40.)), pa*.95); rough = mix(rough, .6, pa); }
  s.alb = col; s.rough = rough; s.nrm = tanN(t, mix(.6,.15,pa));
  return s;
}
// New Cairo pavements: big pale granite slabs, fine joints, a darker granite band behind the kerb
Sf ncPave(vec2 q){
  float dx = abs(q.x-vR.x)-vR.y, dz = abs(q.y-vR.z)-vR.w; float mx = dx>-.01?dx:1e3, mz = dz>-.01?dz:1e3; float de = vK > 5.5 && vK < 6.5 ? 1e3 : min(mx,mz);
  Sf s; vec2 g = q/vec2(.9,.6); g.x += .5*mod(floor(g.y),2.); vec2 id = floor(g), f = fract(g); float h = h21(id+13.);
  float band = step(de, .62);
  vec3 col = mix(sr(vec3(.66,.64,.60)), sr(vec3(.59,.58,.56)), h); col = mix(col, sr(vec3(.41,.40,.39))*(.92+.16*h), band);
  float px = max(length(gDx), length(gDy)), nearK = 1.-smoothstep(.006,.03,px);
  if(nearK > 0.) col *= 1. + nearK*((vn(q*90.)-.5)*.22 + (vn(q*37.+7.)-.5)*.14); // granite speckle
  col *= .93+.14*fbm(q*.35+19., .35);
  float jt = joint(min(min(f.x,1.-f.x)*.9, min(f.y,1.-f.y)*.6), .005); col *= 1.-.4*jt;
  s.alb = col; s.rough = mix(.78,.92,jt); s.nrm = vec3(0.,1.,0.);
  if(de < .17){ float along = mx <= mz ? q.y : q.x; s.alb = ncKerb(along, de)*(1.-.45*smoothstep(.15,.17,de)); s.rough = .7; }
  s.alb = min(s.alb, vec3(.55));
  return s;
}
// zone of a point, its boundary broken up over a few metres of paving so neighbourhoods blend into each other
float zoneOf(vec2 q){
  vec2 t = floor(q/.6); vec2 w = q + (vec2(vn(q*.11), vn(q*.11+31.))-.5)*11. + (vec2(h21(t), h21(t+3.))-.5)*2.5;
  if(w.x > 172. || (w.y < -143. && w.x > -62.5 && w.x < 150.)) return 0.; // the new district and the streets along the flyover are downtown
  return w.y > 140. || (w.x > 66. && w.y > 43.) ? 3. : w.x > 74. ? 2. : w.x < -62.5 ? 1. : 0.;
}
// Nile side: big pale granite flags with a red-brown band every few rows
Sf nilePave(vec2 q, float de){
  Sf s; vec2 g = vec2(q.x/1.2, q.y/.6); float row = floor(g.y); g.x += mod(row,2.)*.5; vec2 t = floor(g), f = fract(g); float r1 = h21(t);
  float band = step(mod(q.x+q.y*0.,4.8),.6);
  vec3 col = mix(sr(vec3(.70,.66,.58)), sr(vec3(.60,.58,.54)), r1); col = mix(col, sr(vec3(.55,.33,.26))*(.85+.3*r1), band);
  vec3 cd = tx(tCnC, q, .55).rgb; col *= .55+1.0*lum(cd); col *= .9+.2*vn(q*47.);
  float e = min(min(f.x,1.-f.x)*1.2, min(f.y,1.-f.y)*.6); float jt = joint(e, .008); col *= 1.-.55*jt;
  col *= .85+.3*fbm(q*.35, 0.35); float st = smoothstep(.6,.76, fbm4(q*1.1+4.)); col *= 1.-.25*st;
  float dust = de<.6 ? (1.-smoothstep(0.,.6,de)) : 0.; col = mix(col, sr(vec3(.62,.52,.4)), dust*.5);
  s.alb = min(col, vec3(.62)); s.rough = mix(.72,.95,jt) - .2*st; s.nrm = normalize(vec3((vn(q*13.)-.5)*.07, 1., (vn(q*13.+9.)-.5)*.07)); return s;
}
// the square: warm and pale stone laid on the diagonal inside a straight border grid
Sf squarePave(vec2 q){
  Sf s; vec2 d = mat2(.707,.707,-.707,.707)*q/.8; vec2 t = floor(d), f = fract(d); float r1 = h21(t), ch = mod(t.x+t.y,2.);
  vec3 col = mix(sr(vec3(.72,.62,.47)), sr(vec3(.60,.42,.32)), ch); col *= .82+.34*r1;
  vec2 b = abs(fract(q/6.4)-.5)*6.4; float border = step(2.85, max(b.x,b.y)); col = mix(col, sr(vec3(.45,.43,.4))*(.85+.3*h21(floor(q/.4))), border);
  vec3 cd = tx(tCnC, q, .6).rgb; col *= .6+.9*lum(cd); col *= .9+.2*vn(q*55.);
  float jt = max(joint(min(min(f.x,1.-f.x), min(f.y,1.-f.y))*.8, .007), joint(abs(max(b.x,b.y)-2.85), .012)); col *= 1.-.5*jt;
  col *= .84+.32*fbm(q*.3+7., 0.3); col = mix(col, sr(vec3(.6,.52,.4)), .25*smoothstep(.55,.8,fbm(q*.9, 0.9)));
  s.alb = min(col, vec3(.6)); s.rough = mix(.75,.95,jt); s.nrm = vec3(0.,1.,0.); return s;
}
// promenade: cream and red granite in a repeating pattern of squares, rings and border strips
Sf promPave(vec2 q){
  Sf s; vec2 c = (fract((q-vec2(-146.,0.))/2.8)-.5)*2.8; float r = length(c), di = abs(c.x)+abs(c.y), box = max(abs(c.x),abs(c.y));
  vec3 cream = sr(vec3(.74,.68,.56)), red = sr(vec3(.56,.30,.23)), dark = sr(vec3(.34,.33,.32));
  vec3 col = cream; col = mix(col, red, step(di,1.05)); col = mix(col, cream, step(r,.5)); col = mix(col, dark, step(r,.2)); col = mix(col, dark, step(1.22,box)); col = mix(col, red, step(1.34,box));
  vec2 t = floor(q/.35), f = fract(q/.35); col *= .84+.3*h21(t);
  float px = max(length(gDx), length(gDy)); col = mix(col, cream*.7+red*.3, smoothstep(.12,.5,px));
  vec3 cd = tx(tCnC, q, .7).rgb; col *= .62+.85*lum(cd); col *= .9+.2*vn(q*60.);
  float jt = joint(min(min(f.x,1.-f.x), min(f.y,1.-f.y))*.35, .004); col *= 1.-.4*jt;
  col *= .85+.3*fbm(q*.4+19., 0.4); float st = smoothstep(.62,.78, fbm4(q*.9+2.)); col *= 1.-.22*st;
  s.alb = min(col, vec3(.62)); s.rough = .68 + .25*jt - .2*st; s.nrm = vec3(0.,1.,0.); return s;
}
// packed earth with stones and scraps of old paving: the red-brick quarter's lanes and every back yard
Sf dirtSurf(vec2 q, float a, float yard){ // packed earth: swept smooth down the middle, tyre tracks, damp ground round puddles
  Sf s; vec3 c = tx(tAs2, q, .5).rgb; float big = fbm(q*.22+3., 0.22), mid = fbm(q*1.3, 1.3);
  vec3 col = sr(vec3(.47,.37,.27)) * (.68+.66*big) * (.78+.45*mid) * (.6+1.5*lum(c));
  col = mix(col, sr(vec3(.45,.29,.20))*(.75+.5*mid), smoothstep(.55,.75,fbm(q*.45+40., 0.45))*.35); // brick dust
  float px = max(length(gDx), length(gDy)), nearK = 1.-smoothstep(.015,.05,px);
  if(nearK > 0.){ float g = vn(q*23.), g2 = vn(q*57.+9.); col *= 1. + nearK*((g-.5)*.22 + (g2-.5)*.18 + smoothstep(.76,.86,g)*.22); } // grit and pebbles
  float tr = 0.; if(yard < .5){ float off = abs(abs(a + (mid-.5)*.25) - .72); tr = (1.-smoothstep(.07,.17,off)) * smoothstep(.25,.5,big+.1); // two tyre tracks
    float tread = smoothstep(.35,.65, abs(fract((q.x+q.y)*7. + off*9.)-.5)*2.); col *= 1. - tr*(.2 + .16*tread*nearK); }
  float w = fbm4(q*.32+71.) + tr*.045, damp = smoothstep(.53,.64,w) * (1.-yard*.4), pool = smoothstep(.668,.688,w) * (1.-yard);
  col *= 1. - .34*damp; col = mix(col, sr(vec3(.11,.085,.065)), pool*.9);
  s.alb = col; s.rough = mix(mix(.96, .62, damp), .3, pool); s.nrm = normalize(vec3((vn(q*9.)-.5)*.3, 1., (vn(q*9.+5.)-.5)*.3)*vec3(1.-pool,1.,1.-pool)); return s;
}
Sf slabSurf(vec2 q, float a){ Sf s; float rough, hgt; vec3 nrm; vec3 col = slabs(q, a, rough, hgt, nrm); s.alb = col; s.rough = rough; s.nrm = nrm; return s; }
// old city side lanes: rounded cobbles, worn smooth along the middle
Sf cobbleSurf(vec2 q, float a){
  Sf s; vec3 c = tx(tCbC, q, .55).rgb; vec3 col = c*vec3(1.55,1.4,1.2); col *= .75+.5*fbm(q*.5, 0.5);
  float walk = exp(-pow(a/1.1,2.)); col *= 1.+.2*walk; float edge = smoothstep(1.4,2.4,abs(a)); col = mix(col, sr(vec3(.42,.33,.24))*(.6+.7*vn(q*30.)), edge*smoothstep(.35,.65,fbm(q*2., 2.)));
  s.alb = min(col, vec3(.55)); s.rough = .82 - .3*walk; float l = lum(c); s.nrm = normalize(vec3((l-lum(tx(tCbC, q+vec2(.05,0.), .55).rgb))*4., 1., (l-lum(tx(tCbC, q+vec2(0.,.05), .55).rgb))*4.)); return s;
}
Sf yardSurf(vec2 q, float z){
  Sf s = dirtSurf(q, 9., 1.);
  if(z < 1.5 && z > .5) s.alb = mix(s.alb, sr(vec3(.33,.38,.2))*(.6+.8*vn(q*6.)), smoothstep(.45,.65,fbm(q*.3+8., 0.3))*.8); // patchy grass in the villa gardens
  return s;
}
// poured concrete slabs under the flyover and along the tunnel: stained, dusty, rarely swept
Sf underSurf(vec2 q, float tun){
  Sf s; vec2 g = q/vec2(1.5, 1.25); g.x += .5*mod(floor(g.y),2.); vec2 id = floor(g), f = fract(g); float h = h21(id+3.), h2 = h21(id+27.);
  vec3 col = sr(mix(vec3(.56,.54,.49), vec3(.46,.45,.42), h))*(.86+.28*h2);
  vec3 cd = tx(tCnC, q, .45).rgb; col *= .45+1.25*lum(cd);
  float mott = fbm(q*1.1+27., 1.1); col *= .74+.55*mott; col *= .86+.28*vn(q*48.);
  float pit = smoothstep(.78,.92, vn(q*83.+11.)); col *= 1.-.35*pit;
  float e = min(min(f.x,1.-f.x)*1.5, min(f.y,1.-f.y)*1.25);
  float crk = h2>.68 ? cracks(q+id*1.7, 1.15)*(.5+.5*vn(q*5.)) : 0.; col *= 1.-.55*crk;
  float brk = step(.9,h)*(1.-smoothstep(.12,.16, length((f-vec2(step(.5,h2), step(.5,fract(h2*7.))))*vec2(1.5,1.25)) + (vn(q*11.)-.5)*.22));
  col = mix(col, sr(vec3(.40,.33,.24))*(.55+.9*vn(q*60.)), brk); // broken corner: rubble and sand
  float jt = joint(e + (vn(q*21.)-.5)*.014, .016); col = mix(col, sr(vec3(.17,.14,.11))*(.7+.6*vn(q*30.)), jt*.85);
  float stain = smoothstep(.55,.72, fbm(q*.75+63., 0.75)); col *= 1.-.34*stain*(1.-.5*tun); // water and oil that never washes off
  float soil = smoothstep(.45,.75, fbm(q*.42+5., 0.42) + jt*.12); col = mix(col, sr(vec3(.46,.38,.28))*(.7+.55*mott)*(.85+.3*vn(q*33.)), soil*.7); // dust drifts
  float px = max(length(gDx), length(gDy)), nearK = 1.-smoothstep(.012,.05,px);
  if(nearK > 0.){ vec2 gg = q*13.; vec2 c = floor(gg); float k = h21(c+71.); float dd = length(fract(gg)-.5-(h22(c)-.5)*.5);
    col = mix(col, sr(vec3(.55,.50,.42))*(.45+.9*h22(c+9.).x), step(.955,k)*(1.-smoothstep(.08,.24,dd))*nearK); // grit
    col = mix(col, sr(vec3(.72,.71,.66)), step(k,.006)*(1.-smoothstep(.16,.3,dd))*(1.-tun)*.8*nearK); } // pigeon droppings and scraps
  col *= mix(.9, .82, tun);
  s.alb = min(col, vec3(.55)); s.rough = clamp(.9 - .2*stain + .08*soil, .6, 1.);
  s.nrm = normalize(vec3((vn(q*14.)-.5)*.14 + (f.x<.5?1.:-1.)*jt*.35, 1., (vn(q*14.+9.)-.5)*.14 + (f.y<.5?1.:-1.)*jt*.35));
  return s;
}
// covers and drains, placed by a hash along each road, and here and there on the pavements
void roadCovers(inout Sf s, vec2 q){
  bool xr = vK > .5; float u = xr ? q.y - vR.x : q.x - vR.x, v = xr ? q.x : q.y, hw = vR.y;
  float k = floor(v/23.); float cv = (k+.5)*23. + (h21(vec2(k,vR.x))-.5)*9.; float cu = (h21(vec2(vR.x,k+3.))>.5?1.:-1.)*(h21(vec2(k,7.))>.3 ? 1.75 : hw-1.1);
  vec2 d = vec2(u-cu, v-cv); if(abs(d.x)<.6 && abs(d.y)<.6) cover(s, xr ? d.yx : d, vec4(0.,0.,.36,0.));
  float k2 = floor(v/31.+.4); d = vec2(abs(u)-(hw-.22), v-(k2+.1)*31.); if(abs(d.x)<.4 && abs(d.y)<.6) cover(s, d, vec4(0.,0.,.48,2.));
}
void walkCovers(inout Sf s, vec2 q){
  vec2 t = floor(q/9.); float h = h21(t+61.); if(h > .32) return;
  vec2 d = q - (t + .2 + .6*h22(t+5.))*9.; if(abs(d.x)<.6 && abs(d.y)<.6) cover(s, d, vec4(0.,0.,h>.16?.26:.36, h>.16?1.:3.));
}
Sf walkSurf(vec2 q){
  // distance to the nearest road: vR = (cx, hx, cz, hz)
  float dx = abs(q.x-vR.x)-vR.y, dz = abs(q.y-vR.z)-vR.w; float mx = dx>-.01?dx:1e3, mz = dz>-.01?dz:1e3; float de = min(mx,mz);
  float z = zoneOf(q); Sf s;
  if(vK > 8.5) s = underSurf(q, step(9.5, vK));
  else if(vK > 6.5) s = promPave(q.x < -200. ? q + vec2(154.,0.) : q); // the west bank's pattern starts at its own edge
  else if(z < .5) s = pavSurf(q, de);
  else if(z < 1.5) s = nilePave(q, de);
  else if(z < 2.5) { s = slabSurf(q, 0.); if(de<.5) s.alb = mix(s.alb, sr(vec3(.6,.5,.38)), (1.-de*2.)*.45); }
  else { float br = fbm4(q*.55+12.); if(br > .5) { s = dirtSurf(q, 9., 1.); } else { s = pavSurf(q, de); s.alb = mix(s.alb*vec3(1.0,.9,.82), sr(vec3(.42,.33,.24)), smoothstep(.42,.5,br)*.8); } }
  // painted kerbstone strip along the road edge
  if(de < .17){
    float along = mx <= mz ? q.y : q.x; float id = floor(along/.9+.37); float blk = mod(id,2.);
    vec3 paint = blk>.5 ? sr(vec3(.72,.70,.62)) : sr(vec3(.05,.05,.045));
    if(z > 1.5) paint = sr(vec3(.5,.45,.36))*(.8+.3*blk);
    float nse = fbm(q*2.7+id, 2.7); vec3 conc = sr(vec3(.42,.40,.36))*(.8+.4*vn(q*20.));
    vec3 col = mix(paint*(.8+.3*vn(q*30.)), conc, smoothstep(.45,.75,nse)*.7); col = mix(col, sr(vec3(.5,.42,.32)), .25*vn(q*4.));
    float ed = smoothstep(.15,.17,de); col = mix(col, sr(vec3(.08,.07,.06)), ed*.85);
    float jn = 1.-smoothstep(0.,.012, abs(fract(along/.9+.37))*.9); col *= 1.-.4*jn;
    s.alb = col; s.rough = .8; s.nrm = vec3(0.,1.,0.);
  }
  else walkCovers(s, q);
  return s;
}
// Al Maw2af, the microbus station: tired asphalt, a concrete island for passengers, paved edges, oil under every bay, tyre marks, a puddle
#define MQ_BAYS ${BAYS.length}
uniform vec4 uBays[MQ_BAYS]; // x, z, yaw, seed
float blob(vec2 d, float r, float n){ return 1. - smoothstep(r*.55, r, length(d) + (n-.5)*r*.9); }
Sf mawqafSurf(vec2 q){
  Sf s; float px = max(length(gDx), length(gDy)), nearK = 1.-smoothstep(.012,.05,px);
  vec3 A = tx(tAsC, q, 1.05).rgb, A2 = tx(tAs2, q, 1.3).rgb; vec3 t = tx(tAsN, q, 1.05).xyz*2.-1.;
  float big = fbmH(q*.09+3.), mid = fbm(q*.55+2., 0.55), fine = vn(q*31.), n1 = vn(q*7.+3.), n2 = fbm(q*2.3+11., 2.3);
  vec3 col = mix(vec3(.2), A, .85)*vec3(1.05,.99,.9)*mix(1.55,2.35,big); col *= .78+.44*mid; col *= .88+.24*fine;
  float rough = .9, flt = 0.;
  // old repairs: rectangles of newer tar and of grey cement, each with a ragged edge
  vec2 pc = floor(q/vec2(5.3,4.1)); vec2 r = h22(pc+4.), r2 = h22(pc+17.); vec2 d = abs(q - (pc+.3+.4*r2)*vec2(5.3,4.1)) - vec2(.5+1.3*r.y, .35+.9*r2.x) + (n1-.5)*.13;
  if(r.x < .34){ float in1 = 1.-smoothstep(-.02,.02,max(d.x,d.y)); float ed = 1.-smoothstep(.0,.07,abs(max(d.x,d.y)));
    vec3 pcol = r.x < .2 ? A*vec3(.82,.8,.78)*(.9+.2*fine) : sr(vec3(.45,.42,.37))*(.75+.5*mid)*(.85+.3*fine); col = mix(col, pcol, in1*.92); col *= 1.-.45*ed; rough = mix(rough, r.x<.2?.72:.95, in1); flt += in1*.4; }
  float cz = smoothstep(.45,.7,fbmH(q*.17+31.));
  if(cz > 0.){ float cr = cracks(q + vec2(vnH(q*1.9), vnH(q*1.9+9.))*.22, 1.5)*cz; col = mix(col, sr(vec3(.12,.1,.08)), cr*.7); rough = mix(rough,1.,cr); }
  // tyre wear: two polished tracks down each aisle and black arcs where they swing into the bays
  float trk = 0.;
  { float a1 = abs(abs(q.y - ${MQ.aisle1[0] / 2 + MQ.aisle1[1] / 2} + .25*sin(q.x*.21)) - .78), a2b = abs(abs(q.y - ${MQ.aisle2[0] / 2 + MQ.aisle2[1] / 2} + .3*sin(q.x*.17+2.)) - .78);
    trk = max(exp(-a1*a1*22.), exp(-a2b*a2b*22.)) * (.45+.55*n2); }
  float oil = 0., drip = 0., line = 0., rubber = 0., shade = 0.;
  for(int i=0;i<MQ_BAYS;i++){
    vec4 b = uBays[i]; vec2 o = q - b.xy; if(dot(o,o) > 34.) continue;
    float c = cos(b.z), sn = sin(b.z); vec2 l = vec2(o.x*c - o.y*sn, o.x*sn + o.y*c); // x across the bay, y towards the nose
    float sd = b.w;
    if(abs(l.x) < 1.75 + px){ // everything but the tyre arcs lies within the bay
    oil = max(oil, blob((l-vec2((sd-.5)*.3, 1.55+sd*.3))*vec2(1.25,1.), .55+.35*sd, n2));
    oil = max(oil, .75*blob(l-vec2(.45-sd*.8, .5-sd), .22+.2*fract(sd*7.3), n1));
    oil = max(oil, .6*blob(l-vec2(-.35+sd*.5, -1.7), .2+.15*fract(sd*3.7), n1));
    float near = length(l-vec2(0.,1.2)); if(near < 1.6){ vec2 g = l*7.; float h = h21(floor(g)+b.w*40.); drip = max(drip, step(.86,h) * (1.-smoothstep(.12,.3,length(fract(g)-.5))) * (1.-smoothstep(.5,1.6,near))); }
    float ax = abs(abs(l.x) - 1.62); if(abs(l.y) < 2.75) line = max(line, 1.-smoothstep(.04,.04+max(px,.01),ax));
    shade = max(shade, (1.-smoothstep(.6,1.5,abs(l.x)))*(1.-smoothstep(1.8,3.1,abs(l.y))));
    }
    // the arc a van leaves as it noses in or backs out
    float fwd = l.y; if(fwd < -1.2 && fwd > -7.){ float bend = .09*(fwd+1.2)*(fwd+1.2)*(sd>.5?1.:-1.); float w = abs(abs(l.x - bend) - .72); rubber = max(rubber, (1.-smoothstep(.05,.14,w))*(1.-smoothstep(3.,7.,-fwd))*smoothstep(1.2,2.2,-fwd)*(.4+.6*fract(sd*11.))); }
  }
  col *= 1.-.3*trk; rough -= .2*trk;
  col = mix(col, col*.45, rubber*(.55+.45*n1));
  col *= 1.-.12*shade;
  // dust drifts where no wheel goes: along the walls, between the bays
  float edge = min(min(q.x-(${MAWQAF.x0}.0), (${MAWQAF.x1})-q.x), min(q.y-${MAWQAF.z0}.0, ${MAWQAF.z1}.0-q.y));
  float dust = smoothstep(.4,.8, fbm(q*.31+7., 0.31) + .25*(1.-smoothstep(0.,2.5,edge)) - trk*.5 - oil) ;
  col = mix(col, sr(vec3(.64,.55,.42))*(.8+.35*n2)*(.9+.2*fine), dust*.75); rough = mix(rough,.98,dust); flt += dust*.5;
  // the repair corner: ground black with years of old oil
  oil = max(oil, max(blob((q-vec2(-56.4,128.2))*vec2(1.,.75), 2.1, n2)*.92, blob(q-vec2(-57.6,125.8), 1.1, n1)*.8));
  // grit, pebbles, cigarette ends and scraps of paper
  if(nearK > 0.){ vec2 g = q*19.; float h = h21(floor(g)); float dot1 = 1.-smoothstep(.08,.3,length(fract(g)-.5-(h22(floor(g))-.5)*.4 )*(1.+h22(floor(g)+3.).x)); col = mix(col, sr(vec3(.56,.5,.42))*(.4+.8*h22(floor(g)+7.).y), step(.945,h)*dot1*.6*nearK);
    vec2 g2 = q*2.6; vec2 id = floor(g2); float h2 = h21(id+31.); if(h2 > .9){ vec2 f = fract(g2) - .25 - .5*h22(id+8.); float a = h2*60.; f = mat2(cos(a),sin(a),-sin(a),cos(a))*f/2.6;
      if(h2 > .955){ float butt = step(abs(f.x),.016)*step(abs(f.y),.0042); col = mix(col, f.x>.006 ? sr(vec3(.75,.5,.25)) : sr(vec3(.82,.8,.74)), butt*nearK); }
      else { float pap = step(abs(f.x),.03+.02*h)*step(abs(f.y + f.x*.3),.022); col = mix(col, sr(vec3(.74,.71,.62))*(.75+.4*vn(q*60.)), pap*.85*nearK); } } }
  // oil: nearly black, glossy where it is fresh, a paler ring where it has soaked and dried
  float ring = oil*(1.-oil)*4.; col = mix(col, sr(vec3(.075,.065,.05)), clamp(oil*.88 + drip*.8,0.,1.)); col *= 1.-.12*ring; rough = mix(rough, .28+.4*n1, max(oil*oil, drip)); flt += oil*.8;
  float paint = line * smoothstep(.3,.62, fbm(q*vec2(5.,4.)+21., 5.)) * (1.-oil) * (1.-dust*.7); col = mix(col, sr(vec3(.74,.64,.36))*(.8+.3*fine), paint*.7); rough = mix(rough,.7,paint);
  vec3 nrm = tanN(t, mix(.85,.2,clamp(flt,0.,1.)));
  // the island where people wait, and the two paved edges: cement flags, stained, with a painted lip
  float isl = min(min(q.y-${MQ.platform[0]}, ${MQ.platform[1]}-q.y), min(q.x+54.5, -14.5-q.x));
  float edgeW = max(${MQ.walkS[1]} - q.y, q.y - ${MQ.walkN[0]});
  float pav = max(isl, edgeW);
  if(pav > -.02){
    vec2 g = q/vec2(.4,.4); vec2 id = floor(g), f = fract(g); float h = h21(id+2.), h2 = h21(id+19.);
    float e = min(min(f.x,1.-f.x), min(f.y,1.-f.y))*.4; float jt = joint(e + (vn(q*23.)-.5)*.006, .007);
    vec3 c = sr(mix(vec3(.62,.57,.49), vec3(.52,.49,.43), h))*(.86+.28*h2); if(h2>.93) c = sr(vec3(.55,.36,.27))*(.8+.3*h);
    vec3 cd = tx(tCnC, q, .7).rgb; c *= .5+1.15*lum(cd); c *= .9+.2*fine;
    float crk = step(.84,h) * (1.-smoothstep(.004,.012+px, abs((f.x-.5)*.4 + (f.y-.5)*.4*(h2*2.-1.) + (vn(q*19.)-.5)*.03))); c *= 1.-.55*crk;
    float chip = step(.95,h2)*blob(f-vec2(h,.1+.8*fract(h*9.)), .5, vn(q*17.)); c = mix(c, sr(vec3(.5,.42,.31))*(.6+.8*vn(q*50.)), chip);
    c = mix(c, sr(vec3(.14,.12,.1)), jt*.75);
    float grime = smoothstep(.45,.78, fbm(q*1.3+41., 1.3)); c *= 1.-.32*grime;
    float gum = step(.94, h21(floor(q*7.)+5.))*(1.-smoothstep(.1,.22,length(fract(q*7.)-.5))); c *= 1.-.5*gum*nearK;
    c = mix(c, sr(vec3(.6,.5,.38)), .35*smoothstep(.5,.8,fbm(q*.7+13., 0.7)));
    float rr = mix(.82,.97,jt); vec3 pn = normalize(vec3((vn(q*19.)-.5)*.12 + (f.x<.5?1.:-1.)*jt*.25*step(min(f.y,1.-f.y),9.)*step(min(f.x,1.-f.x),min(f.y,1.-f.y)), 1., (vn(q*19.+4.)-.5)*.12 + (f.y<.5?1.:-1.)*jt*.25*step(min(f.y,1.-f.y),min(f.x,1.-f.x))));
    // lip: kerb stones painted yellow and black round the island, worn through to the cement
    float lipD = pav; if(lipD < .2){ float al = isl > edgeW ? (abs(q.x+54.5) < .2 || abs(q.x+14.5) < .2 ? q.y : q.x) : q.x; float blk = mod(floor(al/.55),2.);
      vec3 pt = blk > .5 ? sr(vec3(.82,.62,.12)) : sr(vec3(.09,.085,.07)); float worn = smoothstep(.45,.72, fbm(q*3.4+floor(al/.55), 3.4) + (1.-smoothstep(0.,.09,lipD))*.25);
      vec3 cem = sr(vec3(.48,.45,.39))*(.7+.6*vn(q*27.)); c = mix(pt*(.82+.36*n1), cem, worn); c *= 1.-.6*joint(abs(fract(al/.55)-.5)*.55 - .268, .008); rr = .8; pn = vec3(0.,1.,0.); }
    float m = smoothstep(-.02,.0,pav); col = mix(col, min(c, vec3(.6)), m); rough = mix(rough, rr, m); nrm = normalize(mix(nrm, pn, m));
  }
  // shadow line of dirt at the foot of the island
  col *= 1.-.4*(1.-smoothstep(0.,.3,-isl))*step(isl,-.02)*(.5+.5*n2);
  // the puddles: a tap by the tea stand, and a low spot in the north aisle
  float pud = max(blob((q-vec2(-43.5,102.9))*vec2(.62,1.), 1.25, fbm(q*1.4+5., 1.4)), blob((q-vec2(-22.,121.9))*vec2(.5,1.), .95, fbm(q*1.7, 1.7)));
  pud = max(pud, blob((q-vec2(-54.9,130.6))*vec2(.75,1.), 1.05, fbm(q*1.9+2., 1.9)));
  if(pud > 0.){ float wet = smoothstep(.0,.35,pud), water = smoothstep(.45,.62,pud); col *= 1.-.45*wet; col = mix(col, sr(vec3(.16,.125,.085)), water*.8); rough = mix(mix(rough,.55,wet), .04, water); nrm = normalize(mix(nrm, vec3(0.,1.,0.), water)); }
  s.alb = min(col, vec3(.62)); s.rough = clamp(rough,.04,1.); s.nrm = nrm; return s;
}
Sf surf(vec3 p, vec3 wn){
  Sf s; vec2 q = p.xz;
  if(wn.y < .5) return kerbFace(p, wn);
  if(gNC){ if(vK < 2.5) s = ncRoadSurf(q); else s = ncPave(q); return s; }
  if(vK > 7.5 && vK < 8.5) s = mawqafSurf(q);
  else if(vK < 2.5){ s = roadSurf(q); if(vK < 1.5) roadCovers(s, q); }
  else if(vK < 3.5 || vK > 6.5) s = walkSurf(q);
  else if(vK < 4.5){ // lane: vR = (centre, half width, axis, type)
    float a = (vR.z > .5 ? q.y : q.x) - vR.x, al = vR.z > .5 ? q.x : q.y, ty = vR.w, hw = vR.y;
    if(ty < .5) s = slabSurf(q, a);
    else if(ty < 1.5) s = nilePave(q, 9.);
    else if(ty < 2.5){ // main old lane: big flags
      s = slabSurf(q, a); }
    else if(ty < 3.5) s = cobbleSurf(q, a);
    else { float br = fbm4(q*.27+55.) + (vn(q*3.1)-.5)*.05; if(br > .56){ s = pavSurf(q, 9.); float e = 1.-smoothstep(.56,.63,br); s.alb = mix(s.alb*vec3(.86,.77,.68), sr(vec3(.42,.33,.24)), e*.75 + .12); s.rough = max(s.rough, .8*e); } else { s = dirtSurf(q, a, 0.); s.alb *= 1. - .18*smoothstep(.535,.56,br); } } // old paving showing through where the dirt has worn away
    // grime along the foot of both walls and a shallow drain line
    float ew = hw - abs(a); if(ew < .7){ float g = (1.-smoothstep(0.,.35+.3*vn(q*2.), ew)); s.alb = mix(s.alb, sr(vec3(.30,.24,.18))*(.6+.8*vn(q*23.)), g*.65); }
    if(ty > 1.5 && ty < 3.5){ float dr = joint(abs(a-.12*sin(al*.4)), .05); s.alb *= 1.-.4*dr; }
  }
  else if(vK < 5.5){ s = squarePave(q); walkCovers(s, q); }
  else s = yardSurf(q, zoneOf(q));
  return s;
}
`;

// The noise the shader reads, made once. Where possible the values are those the shader used to compute, so the streets look as they did.
function noiseTextures() {
  const F = Math.fround, fract = v => F(v - Math.floor(v));
  const h21 = (x, y) => { let px = fract(F(x * F(123.34))), py = fract(F(y * F(456.21))); const d = F(F(px * F(px + F(45.32))) + F(py * F(py + F(45.32)))); px = F(px + d); py = F(py + d); return fract(F(px * py)); };
  const h22 = (x, y) => { const n = h21(x, y); return [n, h21(F(F(x + n) + F(19.19)), F(F(y + n) + F(19.19)))]; };
  let seed = 1234567; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 8) & 255; };
  const tex = (data, n, fmt, o) => { const t = new THREE.DataTexture(data, n, n, fmt); t.wrapS = t.wrapT = THREE.RepeatWrapping; Object.assign(t, o); t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; t.image = { width: n, height: n, data: null }; }; return t; };
  // the lattices: texel (i mod size, j mod size) is the value at lattice point (i, j). The slow one is wide enough (-512..511) never to repeat in the city
  const L = new Uint8Array(256 * 256 * 4); for (let i = 0; i < L.length; i++) L[i] = rnd();
  const Hv = new Uint8Array(1024 * 1024); for (let j = -512; j < 512; j++) for (let i = -512; i < 512; i++) Hv[(j & 1023) * 1024 + (i & 1023)] = h21(i, j) * 255 + .5;
  // four octaves of the fine noise, summed. The first (the strongest) is the lattice itself near the origin; octave k is twice as fine as the one before and repeats with it every 128 units
  const N = 1024, sum = new Float32Array(N * N);
  [0, 7.1, 21.513, 50.77].forEach((off, k) => {
    const n = 128 << k, a = .5 / (1 << k), v = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[j * n + i] = (k ? rnd() : L[((((j + 64 & 127) - 64) & 255) * 256 + (((i + 64 & 127) - 64) & 255)) * 4]) / 255;
    const i0 = new Int32Array(N), i1 = new Int32Array(N), w = new Float32Array(N);
    for (let t = 0; t < N; t++) { const p = t / (8 >> k) + off, i = Math.floor(p), f = p - i; i0[t] = i & (n - 1); i1[t] = (i + 1) & (n - 1); w[t] = f * f * (3 - 2 * f); }
    const row = new Float32Array(n);
    for (let y = 0; y < N; y++) { const r0 = i0[y] * n, r1 = i1[y] * n, wy = w[y]; for (let i = 0; i < n; i++) row[i] = v[r0 + i] + (v[r1 + i] - v[r0 + i]) * wy;
      for (let x = 0; x < N; x++) sum[y * N + x] += a * (row[i0[x]] + (row[i1[x]] - row[i0[x]]) * w[x]); }
  });
  const fb = new Uint8Array(N * N); for (let i = 0; i < fb.length; i++) fb[i] = sum[i] * 255 + .5;
  // cells for the cracks: 32 x 32, 16 texels to a cell
  const C = 32, M = C * 16, pts = new Float32Array(C * C * 2), vor = new Uint16Array(M * M * 4);
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.set(h22(i < C / 2 ? i : i - C, j < C / 2 ? j : j - C), (j * C + i) * 2);
  const enc = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const gx = (x + .5) / 16, gy = (y + .5) / 16, i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j; let d1 = 99, d2 = 99, ax = 0, ay = 0, bx = 0, by = 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const k = (((j + v + C) % C) * C + (i + u + C) % C) * 2, px = u + pts[k], py = v + pts[k + 1], d = (px - fx) ** 2 + (py - fy) ** 2;
      if (d < d1) { d2 = d1; bx = ax; by = ay; d1 = d; ax = px; ay = py; } else if (d < d2) { d2 = d; bx = px; by = py; } }
    const o = (y * M + x) * 4; vor[o] = enc(ax); vor[o + 1] = enc(ay); vor[o + 2] = enc(bx); vor[o + 3] = enc(by);
  }
  const lin = { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false };
  return { tNz: { value: tex(L, 256, THREE.RGBAFormat, lin) }, tHv: { value: tex(Hv, 1024, THREE.RedFormat, { ...lin, unpackAlignment: 1 }) }, tFbm: { value: tex(fb, N, THREE.RedFormat, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, unpackAlignment: 1 }) }, tVor: { value: tex(vor, M, THREE.RGBAFormat, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false }) } };
}

export function makeGroundMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 1 });
  const u = { tAsC: { value: tex.asphalt.c }, tAsN: { value: tex.asphalt.n }, tAsR: { value: tex.asphalt.r }, tAs2: { value: tex.asphalt2.c }, tPvC: { value: tex.pavers.c }, tPvN: { value: tex.pavers.n }, tCbC: { value: tex.cobble.c }, tCnC: { value: tex.concrete.c }, ...noiseTextures(), uBays: { value: BAYS.map((b, i) => new THREE.Vector4(b.x, b.z, b.yaw, (i * .6180339) % 1)) } };
  m.userData.uniforms = u;
  if (tex.asphalt.r) tex.asphalt.r.anisotropy = 2; // the gloss map (ground only) shows no difference with fewer taps
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; attribute vec4 aR; attribute vec2 aS; varying vec3 vWP; varying vec3 vWN; varying float vKf; varying vec4 vR; varying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix*vec4(position,1.)).xyz; vWN = normal; vKf = aK; vR = aR; vS = aS;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <map_fragment>', 'vK = floor(vKf+.5); gNC = vK > 19.5; if(gNC) vK -= 20.; gDx = dFdx(vWP.xz); gDy = dFdy(vWP.xz); gLod = .5*log2(max(min(dot(gDx,gDx), dot(gDy,gDy)), 1e-10)); gK = smoothstep(.3,.7,vnH(vWP.xz*.043+3.3)); Sf SF = surf(vWP, normalize(vWN)); diffuseColor.rgb = SF.alb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = SF.rough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize((viewMatrix*vec4(SF.nrm,0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'towngound';
  return applyTunnelShade(m); // dark inside the tunnel, with pools of light under the fittings
}

// ---------- cells: the plan cut on every boundary, each cell classified by surface() and tagged with what the shader needs
const XMIN = -430, XMAX = 360, ZMIN = -250, ZMAX = 300, TILE = 192;
const K = { roadz: 0, roadx: 1, junction: 2, walk: 3, lane: 4, square: 5, yard: 6, prom: 7, mawqaf: 8, under: 9, tunwalk: 10 };
const LANE_TYPE = l => l.zone === 'downtown' ? 0 : l.zone === 'nile' ? 1 : l.zone === 'brick' ? 4 : l.w > 3 || l.market ? 2 : 3;
const ext = r => [r.a - r.ea, r.b + r.eb];
function cuts(lo, hi, list) { const a = [...new Set([lo, hi, ...list].filter(v => v >= lo && v <= hi))].sort((p, q) => p - q), out = []; for (let i = 0; i < a.length; i++) if (!out.length || a[i] - out[out.length - 1] > .05) out.push(a[i]); for (let i = out.length - 1; i > 0; i--) { const n = Math.ceil((out[i] - out[i - 1]) / 24); for (let k = n - 1; k > 0; k--) out.splice(i, 0, out[i - 1] + (out[i] - out[i - 1]) * k / n); } return out; }
// ground that newcairo.js covers with its own at KERB height: ours lies a little below it
const NC_OWN = [NC.compound, NC.cafes, NC.mall, NC.plaza, NC.fuel, ...NC.offices, NC.south, NC.north];
const ncOwn = (x, z) => NC_OWN.some(a => x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1);
export function groundCell(x, z) {
  const c = baseCell(x, z);
  if (c && inNewCairo(x, z) && c[0] !== K.under && c[0] !== K.tunwalk) c[0] += 20; // New Cairo's finish
  return c;
}
function baseCell(x, z) {
  const s = surface(x, z);
  const on = (r, pad) => { const u = r.axis === 'z' ? x : z, v = r.axis === 'z' ? z : x, [a, b] = ext(r); return Math.abs(u - r.c) < (pad ? r.walk : r.road) && v > a - .01 && v < b + .01; };
  if (s === 'river') return null;
  if (s === 'road') {
    const rz = ROADS.find(r => r.axis === 'z' && on(r)), rx = ROADS.find(r => r.axis === 'x' && on(r));
    if (rz && rx) { let arms = 0; if (surface(rz.c, rx.c - rx.road - .3) === 'road') arms |= 1; if (surface(rz.c, rx.c + rx.road + .3) === 'road') arms |= 2; if (surface(rz.c - rz.road - .3, rx.c) === 'road') arms |= 4; if (surface(rz.c + rz.road + .3, rx.c) === 'road') arms |= 8;
      return [K.junction, rz.c, rz.road, rx.c, rx.road, arms, 0]; }
    const r = rz || rx; if (!r) return [K.yard, 0, 0, 0, 0, 0, 0];
    const v = r.axis === 'z' ? z : x; let s0 = -1e4, s1 = 1e4, d0 = 3, d1 = 3;
    for (const o of ROADS) if (o.axis !== r.axis && r.c >= o.a - .1 && r.c <= o.b + .1) { const [a, b] = [r.a, r.b]; if (o.c < a - .1 || o.c > b + .1) continue; if (o.c + o.road <= v && o.c + o.road > s0) { s0 = o.c + o.road; d0 = o.walk - o.road; } if (o.c - o.road >= v && o.c - o.road < s1) { s1 = o.c - o.road; d1 = o.walk - o.road; } }
    if (r.elev && v < DECK.up0 + 7) d0 = d1 = -10; // no crossing painted at the foot of a flyover ramp
    return [r.axis === 'z' ? K.roadz : K.roadx, r.c, r.road, s0, s1, d0, d1];
  }
  if (s === 'walk') {
    const d = r => Math.abs((r.axis === 'z' ? x : z) - r.c) - r.road;
    const best = axis => ROADS.filter(r => r.axis === axis && (() => { const v = axis === 'z' ? z : x, [a, b] = ext(r); return v > a - .01 && v < b + .01 && !(r.elev && deckAt(x, r.c) !== null); })()).sort((p, q) => Math.abs(d(p)) - Math.abs(d(q)))[0];
    const rz = best('z'), rx = best('x');
    const prom = ((x < -137.4 && x >= -146) || (x <= -300 && x > -309.6)) && Math.abs(z - 43) > 7, tun = x > HILL.x0 && x < HILL.x1 && Math.abs(z - HILL.bore.z) < HILL.bore.half + .1;
    return [deckAt(x, z) !== null ? K.under : tun ? K.tunwalk : prom ? K.prom : K.walk, rz ? rz.c : 1e5, rz ? rz.road : 0, rx ? rx.c : 1e5, rx ? rx.road : 0, 0, 0];
  }
  if (s === 'lane') { const l = LANES.find(l => { const u = l.axis === 'z' ? x : z, v = l.axis === 'z' ? z : x; return Math.abs(u - l.c) < l.w && v >= l.a && v <= l.b; }); return [K.lane, l.c, l.w, l.axis === 'z' ? 0 : 1, LANE_TYPE(l), 0, 0]; }
  if (s === 'mawqaf') return [K.mawqaf, 0, 0, 0, 0, 0, 0];
  return [s === 'square' ? K.square : K.yard, 0, 0, 0, 0, 0, 0];
}

// returns one geometry per 96 m tile
export function buildGroundTiles() {
  const xs = [NC.x0, HILL.x1 + 1, ...[NC.compound, NC.cafes, NC.mall, NC.plaza, NC.fuel, ...NC.offices, NC.south, NC.north].flatMap(a => [a.x0, a.x1]), -309.6, -300, -146, -137.4, HILL.x0, HILL.x1, DECK.down0, DECK.up0, ...[1, 2, 2.5, 3].flatMap(d => [DECK.down0 + d, DECK.up0 - d]), SQUARE.x0, SQUARE.x1, MAWQAF.x0, MAWQAF.x1], zs = [NC.z1, HILL.z0 - 5, ...[NC.compound, NC.cafes, NC.mall, NC.plaza, ...NC.offices, NC.south, NC.north].flatMap(a => [a.z0, a.z1]), SQUARE.z0, SQUARE.z1, 36, 50, MAWQAF.z0, MAWQAF.z1];
  for (const r of ROADS) { const [across, along] = r.axis === 'z' ? [xs, zs] : [zs, xs]; across.push(r.c - r.walk, r.c - r.road, r.c, r.c + r.road, r.c + r.walk); const [a, b] = ext(r); along.push(a, b, r.a, r.b, r.a - 6, r.b + 6); }
  for (const l of LANES) { const [across, along] = l.axis === 'z' ? [xs, zs] : [zs, xs]; across.push(l.c - l.w, l.c + l.w); along.push(l.a, l.b); }
  for (let v = -576; v <= 576; v += TILE) { xs.push(v); zs.push(v); }
  const X = cuts(XMIN, XMAX, xs), Z = cuts(ZMIN, ZMAX, zs);
  const tiles = new Map();
  const tile = (x, z) => { const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE); let t = tiles.get(k); if (!t) tiles.set(k, t = { pos: [], nor: [], k: [], r: [], s: [], idx: [] }); return t; };
  const quad = (t, pts, n, c) => { const i = t.pos.length / 3; for (const p of pts) { t.pos.push(...p); t.nor.push(...n); t.k.push(c[0]); t.r.push(c[1], c[2], c[3], c[4]); t.s.push(c[5], c[6]); } t.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  // height of the cell centred on (cx, cz) at position x: flat, except that the strip in the middle of a flyover ramp dips to the road where the ramp comes down
  const H = (cx, cz, x) => { if (deckAt(cx, cz) !== null && Math.abs(cz - DECK.z) < DECK.half) return Math.min(ground(cx, cz), Math.max(0, deckY(x) - .02));
    const h = ground(cx, cz), s = surface(cx, cz); return s === 'yard' && ncOwn(cx, cz) ? h - .05 : h; };
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) {
    const x0 = X[i], x1 = X[i + 1], z0 = Z[j], z1 = Z[j + 1], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const c = groundCell(cx, cz); if (!c) continue;
    const h0 = H(cx, cz, x0), h1 = H(cx, cz, x1), t = tile(cx, cz);
    quad(t, [[x0, h0, z1], [x1, h1, z1], [x1, h1, z0], [x0, h0, z0]], [0, 1, 0], c);
    // kerb faces towards lower neighbours: a and b are the two ends of the shared edge, seen from outside
    const face = (nx, nz, ax, az, bx, bz, n) => { if (surface(nx, nz) === 'river') return; const ta = H(cx, cz, ax), tb = H(cx, cz, bx), la = Math.min(ta, H(nx, nz, ax)), lb = Math.min(tb, H(nx, nz, bx)); if (ta - la > .01 || tb - lb > .01) quad(t, [[ax, la, az], [bx, lb, bz], [bx, tb, bz], [ax, ta, az]], n, c); };
    if (i < X.length - 2) face((x1 + X[i + 2]) / 2, cz, x1, z1, x1, z0, [1, 0, 0]);
    if (i > 0) face((x0 + X[i - 1]) / 2, cz, x0, z0, x0, z1, [-1, 0, 0]);
    if (j < Z.length - 2) face(cx, (z1 + Z[j + 2]) / 2, x0, z1, x1, z1, [0, 0, 1]);
    if (j > 0) face(cx, (z0 + Z[j - 1]) / 2, x1, z0, x0, z0, [0, 0, -1]);
  }
  return [...tiles.values()].map(t => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(t.k, 1)); g.setAttribute('aR', new THREE.Float32BufferAttribute(t.r, 4)); g.setAttribute('aS', new THREE.Float32BufferAttribute(t.s, 2)); g.setIndex(t.idx);
    g.computeBoundingSphere(); return releaseOnUpload(g);
  });
}
