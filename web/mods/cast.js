// The people of the street: those who sleep under the bridge and in the tunnel, and El Sayes who looks after the parked cars.
// Big city only. Load with mods=...,quests,cast (quests for money and captions). The code is in the town folder's cast*.js,
// taken from whichever folder the game itself runs from (KH_TOWN), so that there is only one copy of each module.

export async function init(ctx) {
  const T = globalThis.KH_TOWN; if (!T || !ctx.city?.town) return {};
  const { makeCast } = await import(`../${T}/cast.js`), { makeUI } = await import(`../${T}/cast-ui.js`), { makeHomeless } = await import(`../${T}/cast-homeless.js`);
  const cast = await makeCast(ctx.S, { rnd: ctx.rnd }), ui = makeUI(ctx.TEST);
  const parts = [await makeHomeless(ctx, cast, ui)];
  // (&nosayes leaves him out)
  if (!new URLSearchParams(location.search).has('nosayes')) try { const { makeSayes } = await import(`../${T}/cast-sayes.js`); parts.push(await makeSayes(ctx, cast, ui)); } catch (e) { console.warn('cast: no sayes', e); }
  let ms = 0;
  // while one of our panels offers a key, it is ours: otherwise G would, for one, make him take a drink out of his own bag
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || !ui.key(e.code, true) && !(e.repeat && ui.has(e.code))) return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
  const api = { ctx, camera: null, cast, ui, homeless: parts[0], sayes: parts[1], get ms() { return ms; } }; window.KH_CAST = api;
  return {
    step(dt) { const t0 = performance.now(); for (const p of parts) p.update(dt); cast.update(dt, ctx.st); ms += (performance.now() - t0 - ms) * .02; if (!parts.some(p => p.panel())) ui.hide(); },
    // tests may hang the camera somewhere else: camera = [[from], [at], fov]
    draw() { const c = api.camera, cam = ctx.cam; if (!c) return; cam.position.set(...c[0]); cam.lookAt(...c[1]); if (cam.fov !== c[2]) { cam.fov = c[2]; cam.updateProjectionMatrix(); } },
    key(code, down) { return ui.key(code, down); },
    reset() { for (const p of parts) p.reset(); },
  };
}
