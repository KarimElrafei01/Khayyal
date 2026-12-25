// How the cable looks and sounds: a camera-facing ribbon with a glow, a flash where it bites, small aim markers, and synthesised sounds.
import * as THREE from 'three';
const N = 36, MINT = new THREE.Color(0x7fffe6), BLUE = new THREE.Color(0x1090ff);

function ribbon(scene, width, opacity, add) {
  const pos = new Float32Array(N * 6), col = new Float32Array(N * 6), idx = [], c = new THREE.Color();
  for (let i = 0; i < N; i++) { c.copy(MINT).lerp(BLUE, i / (N - 1)); c.toArray(col, i * 6); c.toArray(col, i * 6 + 3); if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = add ? 4 : 5; scene.add(m);
  return { m, pos, width, opacity };
}

const disc = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(190,255,245,.9)'); r.addColorStop(.5, 'rgba(60,180,255,.25)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };

export function makeFx(scene, cam) {
  const tex = disc(), a = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), u = new THREE.Vector3();
  const cables = [0, 1, 2].map(() => {
    const sprite = o => { const x = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: o, toneMapped: false, fog: false, blending: THREE.AdditiveBlending })); x.visible = false; scene.add(x); return x; };
    return { core: ribbon(scene, .022, 1, false), glow: ribbon(scene, .10, .42, true), flash: sprite(true), tip: sprite(true), from: new THREE.Vector3(), to: new THREE.Vector3(), on: false };
  });
  const hide = c => { c.on = false; c.core.m.visible = c.glow.m.visible = c.flash.visible = c.tip.visible = false; };
  // grow: 0..1 how far it has reached; wave: sideways amplitude; fade: 1..0; flash: seconds since it bit
  function draw(c, { grow = 1, wave = 0, fade = 1, phase = 0, flash = 9, sag = 0 }) {
    c.on = true; a.copy(c.from); t.copy(c.to).sub(a); const len = t.length() || 1; t.multiplyScalar(1 / len); s.set(-t.z, 0, t.x); if (s.lengthSq() < 1e-6) s.set(1, 0, 0); s.normalize(); u.crossVectors(s, t);
    for (const r of [c.core, c.glow]) {
      r.m.visible = fade > .01; r.m.material.opacity = r.opacity * fade;
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1) * grow, env = Math.sin(Math.PI * Math.min(1, k / Math.max(grow, .01)));
        p.copy(a).addScaledVector(t, len * k).addScaledVector(u, env * (wave * Math.sin(k * len * 2.1 - phase) - sag)).addScaledVector(s, env * wave * .6 * Math.cos(k * len * 1.4 - phase * 1.3));
        v.copy(cam.position).sub(p); const d = v.length(); q.crossVectors(t, v).normalize();
        const w = Math.max(r.width, d * r.width * .11) * (r === c.core ? 1 - .25 * i / N : 1); // never thinner than a few pixels far away
        p.clone().addScaledVector(q, w / 2).toArray(r.pos, i * 6); p.addScaledVector(q, -w / 2).toArray(r.pos, i * 6 + 3);
      }
      r.m.geometry.attributes.position.needsUpdate = true;
    }
    p.copy(a).addScaledVector(t, len * grow); c.tip.visible = fade > .01 && grow < 1; c.tip.position.copy(p); c.tip.scale.setScalar(.35);
    const k = flash / .28; c.flash.visible = k >= 0 && k < 1; if (c.flash.visible) { c.flash.position.copy(c.to); c.flash.scale.setScalar(Math.max(.5, cam.position.distanceTo(c.to) * .10) * (.4 + .8 * Math.sqrt(k))); c.flash.material.opacity = (1 - k) * fade; }
  }
  // aim markers: a thin ring for the swing anchor, a fainter diamond for the zip ledge
  const mark = (seg, rot, op) => { const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x9dffee, transparent: true, opacity: op, depthTest: false, depthWrite: false, toneMapped: false, fog: false }), back = new THREE.MeshBasicMaterial({ color: 0x06202c, transparent: true, opacity: op * .7, depthTest: false, depthWrite: false, fog: false }); const b = new THREE.Mesh(new THREE.RingGeometry(.62, 1.08, seg, 1, rot), back), f = new THREE.Mesh(new THREE.RingGeometry(.72, .96, seg, 1, rot), mat); b.renderOrder = 8; f.renderOrder = 9; g.add(b, f); if (seg > 8) { const d = new THREE.Mesh(new THREE.CircleGeometry(.2, 12), mat); d.renderOrder = 9; g.add(d); } g.visible = false; scene.add(g); return g; };
  const ring = mark(32, 0, .75), diamond = mark(4, 0, .45);
  const place = (m, at, size) => { m.visible = !!at; if (!at) return; m.position.set(at.x, at.y, at.z); m.quaternion.copy(cam.quaternion); m.scale.setScalar(cam.position.distanceTo(m.position) * size * Math.tan(cam.fov * Math.PI / 360)); };
  // cable colour from the hand (a) to the far end (b)
  const color = (a, b) => { const A = new THREE.Color(a), B = new THREE.Color(b), c = new THREE.Color(); for (const w of cables) for (const r of [w.core, w.glow]) { const at = r.m.geometry.attributes.color; for (let i = 0; i < N; i++) { c.copy(A).lerp(B, i / (N - 1)); at.setXYZ(i * 2, c.r, c.g, c.b); at.setXYZ(i * 2 + 1, c.r, c.g, c.b); } at.needsUpdate = true; } };
  return { cables, draw, hide, color, marks(swing, zip) { place(ring, swing, .022); place(diamond, zip, .020); } };
}

// Sounds are noise through moving filters with a soft low thud, every play slightly different, nothing that rings like a note.
export function makeSound(st, cam) {
  let ac = null, out = null, noise = null, lastMute = null;
  const R = (a, b) => a + Math.random() * (b - a);
  const unlock = () => {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    if (!ac) { ac = new A(); out = ac.createGain(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; out.connect(comp).connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume()); }
    if (ac.state === 'suspended' && !document.hidden) ac.resume();
  };
  const burst = (dest, t, dur, f0, f1, gain, { type = 'bandpass', q = 1, attack = .004 } = {}) => {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(dest); s.start(t, R(0, 1.2)); s.stop(t + dur + .02);
  };
  const thud = (dest, t, f0, f1, dur, gain) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(dest); o.start(t); o.stop(t + dur + .02); };
  const KIND = {
    fire(d, t) { burst(d, t, R(.07, .11), R(900, 1500), R(4200, 6500), .55, { q: R(1.2, 2.4) }); burst(d, t + R(.008, .02), R(.12, .2), R(3200, 4200), R(700, 1100), .22, { q: .7 }); thud(d, t, R(150, 210), R(60, 80), .06, .28); },
    bite(d, t) { burst(d, t, R(.025, .045), R(2400, 3800), R(1500, 2200), .5, { q: R(1.5, 3) }); burst(d, t + R(.02, .045), R(.03, .05), R(1100, 1900), R(700, 900), .25, { q: 3 }); thud(d, t, R(110, 150), R(48, 60), R(.07, .11), .42); },
    miss(d, t) { burst(d, t, R(.16, .22), R(1600, 2200), R(380, 520), .20, { q: .8, attack: .02 }); },
    launch(d, t) { burst(d, t, R(.35, .5), R(300, 450), R(1500, 2400), .34, { q: R(.7, 1.1), attack: R(.08, .14) }); burst(d, t + R(.04, .1), R(.25, .35), R(2000, 2800), R(4500, 5500), .10, { q: 1.4, attack: .08 }); },
    zip(d, t) { const n = 4 + (Math.random() * 3 | 0); burst(d, t, R(.4, .55), R(350, 500), R(2600, 3600), .38, { q: R(1.4, 2.2), attack: .12 }); for (let i = 0; i < n; i++) burst(d, t + i * R(.035, .055), .02, R(3000, 5000), 2400, .10, { q: 4 }); thud(d, t, R(130, 170), 55, .08, .22); },
    perch(d, t) { thud(d, t, R(105, 135), 45, R(.1, .14), .5); burst(d, t, R(.07, .1), R(1200, 1700), 300, .3, { type: 'lowpass' }); burst(d, t + R(.025, .06), .05, R(2200, 3200), 1800, .12); },
    yank(d, t) { burst(d, t, .2, R(2800, 3600), R(500, 700), .4, { q: 2 }); thud(d, t + .03, R(120, 160), 50, .12, .4); }
  };
  const log = {};
  return {
    unlock, log,
    play(name, at, g = 1) {
      log[name] = (log[name] || 0) + 1; if (!ac || ac.state !== 'running' || st.mute) return;
      let v = g, pan = 0; if (at) { const x = at.x - cam.position.x, z = at.z - cam.position.z, d = Math.hypot(x, z); v *= Math.min(1, 7 / (d + .5)); const e = cam.matrixWorld.elements; pan = Math.max(-.7, Math.min(.7, (x * e[0] + z * e[2]) / (d + 1))); }
      const G = ac.createGain(), P = ac.createStereoPanner(); G.gain.value = v * .65; P.pan.value = pan; G.connect(P).connect(out); KIND[name](G, ac.currentTime + .005); setTimeout(() => { G.disconnect(); P.disconnect(); }, 900);
    },
    sync() { if (out && st.mute !== lastMute) { lastMute = st.mute; out.gain.setTargetAtTime(st.mute ? 0 : .8, ac.currentTime, .02); } }
  };
}
