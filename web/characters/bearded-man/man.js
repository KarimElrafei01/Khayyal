// The bearded man in his black outfit. makeMan() -> Group, metres, feet on y = 0, face to +z
import * as THREE from 'three';
import { makeFace } from './face.js';
export async function makeMan(base = new URL('./data/', import.meta.url).href) {
  const TL = new THREE.TextureLoader(), [J, B, head, leather, leatherN] = await Promise.all([fetch(base + 'man.json').then(r => r.json()), fetch(base + 'man.bin').then(r => r.arrayBuffer()), makeFace(base, true), TL.loadAsync(base + 'BootsAnkleM.webp'), TL.loadAsync(base + 'BootsAnkle-norm.webp')]);
  const G = new THREE.Group(), up = -J.floor; G.name = 'man'; head.position.y = up + J.lift; G.add(head);
  const geo = k => { const p = J.parts[k], g = new THREE.BufferGeometry(); for (const [c, n, s] of [['p', 'position', 3], ['n', 'normal', 3], ['u', 'uv', 2], ['c', 'color', 3]]) if (p[c]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(B, ...p[c]), s)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(B, ...p.i), 1)); return g; };
  const add = (k, m) => { const o = new THREE.Mesh(geo(k), m); o.name = k; o.position.y = up; o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  // woven wool: a twill drawn once, used for colour flecks and for bumps
  const cloth = (rep, draw) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256); let r = 7; for (let i = 0; i < 65536; i++) { r = (r * 16807) % 2147483647; const v = draw(i % 256, i >> 8, r / 2147483647); d.data.set([v, v, v, 255], i * 4); } x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 8; return t; };
  const twill = r => cloth(r, (x, y, n) => 128 + 70 * Math.sin((x + y) * Math.PI / 4) * (.7 + .3 * Math.sin((x - y) * Math.PI / 8)) + (n - .5) * 70);
  const wool = (color, rep, bump) => { const t = twill(rep); return new THREE.MeshPhysicalMaterial({ color, roughness: .88, bumpMap: t, roughnessMap: null, bumpScale: bump, sheen: .55, sheenRoughness: .55, sheenColor: 0x4a5058, side: THREE.DoubleSide, envMapIntensity: .8 }); };
  add('jacket', wool(0x212327, 26, .5)); add('pants', wool(0x15161a, 26, .4));
  const kn = new THREE.MeshPhysicalMaterial({ color: 0x111112, roughness: .8, sheen: .8, sheenRoughness: .4, sheenColor: 0x4a4d52, side: THREE.DoubleSide, envMapIntensity: .7 });
  kn.onBeforeCompile = s => { // fine ribs all over, wider ones on the folded collar
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vKn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKn = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vKn;').replace('#include <map_fragment>', 'float col = smoothstep( -.66, -.6, vKn.y ), fq = mix( 1400., 760., col ), aw = fwidth( vKn.x ) * fq, rb = sin( vKn.x * fq ) * clamp( 1.6 - aw * .8, 0., 1. ); diffuseColor.rgb *= 1. + rb * mix( .16, .42, col ); diffuseColor.rgb *= 1. - .6 * ( smoothstep( -.72, -.655, vKn.y ) - smoothstep( -.655, -.62, vKn.y ) );'); };
  add('knit', kn);
  const lea = new THREE.MeshPhysicalMaterial({ color: 0x0c0b0b, roughness: .42, clearcoat: .25, clearcoatRoughness: .4, side: THREE.DoubleSide }); add('belt', lea);
  leather.flipY = leatherN.flipY = true; leather.colorSpace = THREE.SRGBColorSpace; add('boots', new THREE.MeshPhysicalMaterial({ map: leather, normalMap: leatherN, color: 0x2b2624, roughness: .38, clearcoat: .3, clearcoatRoughness: .35, side: THREE.DoubleSide }));
  add('buttons', new THREE.MeshPhysicalMaterial({ color: 0x0d0c0c, roughness: .3, clearcoat: .5 })); add('metal', new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: .24, side: THREE.DoubleSide }));
  const hm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .55, specularIntensity: .8, vertexColors: true });
  hm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'vec3 sk = vec3( .40, .178, .090 ); sk *= mix( vec3( .62, .52, .48 ), vec3( 1.12, 1.08, 1.05 ), 1. - vColor.r ); sk *= .9 + .2 * vColor.g; sk *= .94 + .12 * vColor.b; diffuseColor.rgb = sk;'); };
  add('hands', hm); G.head = head; return G;
}
