// What every challenge shares: start points with a light column, the G prompt, one challenge at a time, timer, objective marker, messages, results, saved records.
import * as THREE from 'three';
const KEY = 'khayyal.v1', RANGE = 2.6;
export function makeCore(ctx) {
  const { S, cam, st, city, crew, TEST } = ctx, el = (id, tag = 'div') => { const e = document.createElement(tag); e.id = id; box.append(e); return e; };
  const css = document.createElement('style'); css.textContent = `#q{position:fixed;inset:0;pointer-events:none;z-index:1}#q>*{position:absolute;transition:opacity .25s;opacity:0}#q .on{opacity:1}
#qhud{left:50%;top:20px;transform:translateX(-50%);text-align:center;background:#0c1e2ae0;border:1px solid #ffffff1c;border-radius:12px;padding:8px 18px;min-width:150px}#qhud b{display:block;font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.15}#qhud span{font-size:14px;opacity:.85}
#qask{left:66%;top:46%;background:#0c1e2af0;border:1px solid #7fffe666;border-radius:12px;padding:11px 16px;text-align:center;max-width:min(360px,80vw)}#qask b{display:block;font-size:17px}#qask p{margin:3px 0 7px;opacity:.85}#qask button{display:inline-flex;pointer-events:auto}
#qsay{left:50%;top:27%;transform:translateX(-50%);text-align:center;text-shadow:0 2px 14px #000c,0 0 3px #000a;max-width:80vw}#qsay b{display:block;font-size:32px;font-weight:750;color:var(--mint);line-height:1.2}#qsay span{font-size:17px}
#qmark{left:0;top:0;text-align:center;font-weight:650;font-size:13px;text-shadow:0 1px 5px #000;font-variant-numeric:tabular-nums}#qmark i{display:block;width:14px;height:14px;margin:0 auto 4px;border:2.5px solid var(--mint);background:#0c1e2a99;transform:rotate(45deg)}
@media (max-width:700px){#qask{left:50%;top:auto;bottom:210px;transform:translateX(-50%)}#qhud{top:64px}#qsay b{font-size:25px}}`; document.head.append(css);
  const box = document.createElement('div'); box.id = 'q'; document.body.append(box); if (TEST) box.style.display = 'none';
  const hud = el('qhud'), hb = document.createElement('b'), hs = document.createElement('span'); hud.append(hb, hs); const ask = el('qask'), say = el('qsay'), mk = el('qmark'), mi = document.createElement('i'), mt = document.createElement('span'); mk.append(mi, mt); say.setAttribute('role', 'status');
  const askT = document.createElement('b'), askP = document.createElement('p'), askB = document.createElement('button'), kb = document.createElement('kbd'), askL = document.createElement('span'); kb.textContent = 'G'; askB.append(kb, askL); ask.append(askT, askP, askB); askB.addEventListener('pointerdown', e => { e.stopPropagation(); Q.key('KeyG', true); });
  let mem = {}; try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { mem = {}; }
  // light columns: one shared shape and shader, fading out upwards; seen through haze
  const colGeo = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, .5, 0), ringGeo = new THREE.TorusGeometry(1.25, .022, 8, 56).rotateX(Math.PI / 2), time = { value: 0 };
  const beacon = ({ x, y = 0, z, color = 0x7fffe6, h = 34, r = .42 }) => { const g = new THREE.Group(), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, t: time, a: { value: 1 } }, vertexShader: 'varying vec2 v; varying float d; void main(){ v = uv; vec4 p = modelViewMatrix * vec4(position, 1.); d = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 v; varying float d; uniform vec3 c; uniform float t, a; void main(){ float k = pow(1. - v.y, 2.2) * (.75 + .25 * sin(v.y * 30. - t * 3.)); gl_FragColor = vec4(c * k * a * mix(.10, .60, smoothstep(5., 30., d)) * smoothstep(1., 4., d), 1.); }' });
    const col = new THREE.Mesh(colGeo, m), ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false })); col.scale.set(r, h, r); ring.position.y = .06; g.add(col, ring); g.position.set(x, y, z); S.add(g); return { g, m, ring, set(on) { g.visible = on; }, move(x, y, z) { g.position.set(x, y, z); }, dispose() { S.remove(g); m.dispose(); ring.material.dispose(); } }; };
  const places = [], V = new THREE.Vector3(); let near = null, sayT = 0, target = null, hudOn = false;
  const fmt = s => { const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(1); }, txt = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  const Q = { parts: {}, now: null, time: 0, places, beacon, fmt, box,
    get heroY() { return st.base + st.y; },
    dist: (x, y, z) => Math.hypot(st.x - x, st.base + st.y - y, st.z - z),
    // a start point in the city. o = { id, title, text, action, x, z, y, color, start() }; y defaults to the surface below; returns the place (place.on = false hides it)
    place(o) { const p = { on: true, action: 'Start', y: city.floor(o.x, o.z, o.y ?? 1), ...o }; if (o.y !== undefined) p.y = o.y; p.b = beacon(p); places.push(p); return p; },
    // one challenge at a time. o = { id, title, quit() }: quit is called when the player gives up, faints or restarts
    begin(o) { if (Q.now) Q.stop('quit'); Q.now = o; Q.time = 0; Q.peace(true); return o; },
    // why = 'won' | 'lost' | 'quit'. Records: score = seconds or points; low = true when less is better. Returns { best, record }
    stop(why, { score, low = true, title, text } = {}) { const o = Q.now; if (!o) return null; Q.now = null; Q.peace(false); Q.hud(null); Q.target(null); let record = false, best = mem.best?.[o.id];
      if (why === 'won' && score !== undefined) { record = best === undefined || (low ? score < best : score > best); if (record) { best = score; (mem.best ||= {})[o.id] = score; Q.save(); } }
      if (why === 'won') (mem.done ||= {})[o.id] = 1, Q.save();
      o.quit?.(why); Q.say(title || (why === 'won' ? 'Done!' : why === 'lost' ? 'So close' : 'Challenge ended'), text ?? '', why === 'quit' ? 1.6 : 5); ctx.emit('quest', { id: o.id, why, score, best, record }); return { best, record }; },
    best: id => mem.best?.[id], done: id => !!mem.done?.[id], get mem() { return mem; }, save() { if (TEST) return; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* private window: records last until the page closes */ } },
    // big line on top: hud('0:12.4', 'Ring 3 of 14'), hud(null) hides
    hud(a, b = '') { hudOn = a !== null; if (hudOn) { txt(hb, String(a)); txt(hs, b); } }, say(a, b = '', s = 3) { say.replaceChildren(Object.assign(document.createElement('b'), { textContent: a }), Object.assign(document.createElement('span'), { textContent: b })); sayT = s; },
    get targetPoint() { return target; }, target(p) { target = p; }, // { x, y, z } (may move): a small marker with the distance, kept at the edge when out of view
    // no opponents during challenges that are about moving
    peace(on) { if (!crew.revive) return; crew.auto = !on; if (on) for (const b of crew.bots) crew.park?.(b); },
    put(x, z, yaw = 0, y = 1) { st.x = x; st.z = z; st.yaw = yaw; st.base = city.floor(x, z, y); st.y = st.vx = st.vz = st.vy = st.off = 0; ctx.go('ground', .1); ctx.view.yaw = yaw + Math.PI; ctx.view.orb = 0; city.show(x, z); },
    step(dt) { if (Q.now) { Q.time += dt; if (st.mode === 'out') Q.stop('lost', { title: 'Knocked out', text: 'Go back to the light to try again' }); } near = null; if (!Q.now && !st.riding) { let d = RANGE; for (const p of places) { const e = p.on ? Math.hypot(st.x - p.x, st.z - p.z) + Math.abs(st.base + st.y - p.y) * .7 : 9; if (e < d) { d = e; near = p; } } } },
    draw(dt) { time.value += dt; for (const p of places) p.b.g.visible = p.on && !Q.now; if (TEST) return; sayT -= dt; say.classList.toggle('on', sayT > 0); hud.classList.toggle('on', hudOn); ask.classList.toggle('on', !!near); askB.tabIndex = near ? 0 : -1; ask.style.visibility = near ? 'visible' : 'hidden'; if (near) { const b = mem.best?.[near.id]; txt(askT, near.title); txt(askP, near.text + (b !== undefined ? ' Best: ' + (near.fmt || fmt)(b) : '')); txt(askL, near.action); }
      mk.classList.toggle('on', !!target); if (target) { V.set(target.x, target.y, target.z); const d = V.distanceTo(cam.position), back = V.clone().applyMatrix4(cam.matrixWorldInverse).z > 0; V.project(cam); let x = V.x, y = V.y; if (back) { x = -x; y = -Math.abs(y) - .5; } const k = Math.max(Math.abs(x) / .9, Math.abs(y) / (y > 0 ? .72 : .6), back ? 1.001 : 0); if (k > 1) { x /= k; y /= k; } mk.style.transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-50%)`; txt(mt, Math.round(d) + ' m'); } },
    key(code, down) { if (!down) return false; if (code === 'KeyG' && near && !Q.now) { const p = near; near = null; p.start(p); return true; } if (code === 'KeyX' && Q.now) { Q.stop('quit'); return true; } return false; },
    reset() { if (Q.now) Q.stop('quit'); Q.hud(null); Q.target(null); sayT = 0; near = null; },
    tests: [] };
  return Q;
}
