// The shop's screen: the panel with the goods, the "G" card at a glowing spot, and a message line. No game logic here.
const AR = '"Geeza Pro","Noto Naskh Arabic","Segoe UI",serif';
const CSS = `#shopveil{position:fixed;inset:0;z-index:30;cursor:ew-resize;touch-action:none}#shopveil[hidden],#shop[hidden]{display:none}
#shop{position:fixed;top:14px;right:14px;bottom:14px;width:min(384px,calc(100vw - 28px));z-index:31;display:flex;flex-direction:column;background:#0c1e2af4;border:1px solid #d6a84366;border-radius:16px;overflow:hidden;box-shadow:0 14px 44px #0009;color:var(--txt,#dff3fb)}
#shop header{position:static;display:block;pointer-events:auto;padding:14px 16px 10px;border-bottom:1px solid #ffffff17}#shop header b{font:800 20px/1.25 ${AR};color:#ffdf8a;display:block;direction:rtl;text-align:left}#shop header span{font-size:12px;opacity:.75}
#shop .purse{display:flex;justify-content:space-between;align-items:baseline;margin-top:8px;font-size:13px}#shop .purse strong{font-size:22px;color:var(--mint,#7fffe6);font-variant-numeric:tabular-nums}
#shop nav{display:flex;gap:6px;padding:9px 12px 0}#shop nav button{flex:1 1 auto;justify-content:center;padding:6px;font-size:13px}#shop .stats{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 9px}#shop .stats[hidden]{display:none}#shop .stats span{display:flex;flex-direction:column;padding:4px 9px;border-radius:8px;background:#173649;line-height:1.3}#shop .stats i{font-style:normal;font-size:10px;text-transform:uppercase;letter-spacing:.06em;opacity:.65}#shop .stats b{font-size:13px;color:#ffdf8a}
#shop ul{list-style:none;margin:8px 0 0;padding:0 12px;overflow-y:auto;flex:1;min-height:60px}#shop li button{width:100%;text-align:left;margin-bottom:6px;padding:8px 11px;gap:10px;justify-content:space-between}
#shop li b{display:block;font-weight:650;line-height:1.2}#shop li i{display:block;font:600 14px ${AR};font-style:normal;opacity:.8;direction:rtl;text-align:left}#shop li em{font-style:normal;font-weight:750;font-size:13px;white-space:nowrap;color:#ffc46b}#shop li em.own{color:#8fd0ff}#shop li em.on{color:var(--mint,#7fffe6)}#shop li button.sel{border-color:#ffdf8a;background:#1c3646}
#shop footer{border-top:1px solid #ffffff17;padding:11px 14px 12px}#shop footer p{margin:0 0 9px;font-size:13px;line-height:1.4;min-height:36px}#shop footer .act{width:100%;justify-content:center;font-weight:750;background:#d6a843;color:#1d1104;border-color:transparent}#shop footer .act kbd{color:#1d1104}#shop footer .act.plain{background:#173649;color:inherit}#shop footer .act.plain kbd{color:var(--mint,#7fffe6)}
#shop .note{margin:7px 0 0;font-size:13px;font-weight:700;min-height:18px;text-align:center}#shop .note.bad{color:#ff8f7a}#shop .note.good{color:var(--mint,#7fffe6)}#shop .keys{margin-top:8px;display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11.5px;opacity:.75;justify-content:center}#shop .keys button{padding:3px 8px;font-size:11.5px;gap:5px}
#shopask{position:fixed;left:62%;top:48%;z-index:3;background:#0c1e2af0;border:1px solid #d6a84388;border-radius:12px;padding:11px 16px;text-align:center;max-width:min(330px,80vw)}#shopask[hidden]{display:none}#shopask b{display:block;font-size:17px}#shopask p{margin:3px 0 8px;opacity:.85;font-size:13px}#shopask button{display:inline-flex}
#shopsay{position:fixed;left:0;top:0;z-index:2;pointer-events:none;transform:translate(-50%,-100%);background:#fff6e4f2;color:#2a170a;border:1px solid #a8702c;border-radius:12px;padding:5px 10px;text-align:center;font:700 15px ${AR};white-space:nowrap;box-shadow:0 3px 10px #0006}#shopsay[hidden]{display:none}#shopsay small{display:block;font:600 11px system-ui,sans-serif;opacity:.7}
@media (max-width:760px){#shop{top:auto;left:10px;right:10px;bottom:10px;width:auto;height:52%}#shopask{left:50%;transform:translateX(-50%);top:auto;bottom:220px}}`;

export function makeUI(hooks) {
  const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, o); e.append(...kids); return e; };
  document.head.append(el('style', { textContent: CSS }));
  const veil = el('div', { id: 'shopveil', hidden: true }), title = el('b'), sub = el('span'), cash = el('strong'), cashL = el('span', { textContent: 'In your pocket' });
  const nav = el('nav'), list = el('ul'), blurb = el('p'), stats = el('div', { className: 'stats' }), act = el('button', { className: 'act' }), note = el('div', { className: 'note' }), keys = el('div', { className: 'keys' });
  note.setAttribute('role', 'status');
  const box = el('div', { id: 'shop', hidden: true }, el('header', {}, title, sub, el('div', { className: 'purse' }, cashL, cash)), nav, list, el('footer', {}, blurb, stats, act, note, keys));
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Hero shop');
  const askT = el('b'), askP = el('p'), askB = el('button', {}, el('kbd', { textContent: 'G' }), el('span')), ask = el('div', { id: 'shopask', hidden: true }, askT, askP, askB);
  const sayEl = el('div', { id: 'shopsay', hidden: true });
  document.body.append(veil, box, ask, sayEl);
  for (const [k, label, code] of [['W S', 'choose', null], ['A D', 'shelf', null], ['Q', 'turn', 'KeyQ'], ['E', 'turn', 'KeyE'], ['Esc', 'leave', 'Escape']]) {
    const b = el(code ? 'button' : 'span', {}, el('kbd', { textContent: k }), ' ' + label); if (code) b.addEventListener('click', () => hooks.key(code)); keys.append(b); }
  act.addEventListener('click', () => hooks.act()); askB.addEventListener('pointerdown', e => { e.stopPropagation(); hooks.ask(); });
  let drag = null; veil.addEventListener('pointerdown', e => { drag = e.clientX; veil.setPointerCapture(e.pointerId); }); veil.addEventListener('pointermove', e => { if (drag !== null) { hooks.turn((e.clientX - drag) * .012); drag = e.clientX; } }); veil.addEventListener('pointerup', () => { drag = null; }); veil.addEventListener('pointercancel', () => { drag = null; });
  let noteT = 0, shown = '';

  return {
    box, get width() { return box.hidden || innerWidth <= 760 ? 0 : box.offsetWidth; },
    open(on) { veil.hidden = box.hidden = !on; note.textContent = ''; note.className = 'note'; shown = ''; if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); },
    // v = { title, sub, cash, tabs: [{ id, en, on }], rows: [{ id, en, ar, state, cls, sel }], blurb, act, plain }
    render(v) {
      title.textContent = v.title; sub.textContent = v.sub; cash.textContent = v.cash + ' EGP';
      nav.replaceChildren(...v.tabs.map(t => { const b = el('button', { textContent: t.en }); b.setAttribute('aria-pressed', !!t.on); b.addEventListener('click', () => hooks.tab(t.id)); return b; }));
      const sel = v.rows.find(r => r.sel);
      list.replaceChildren(...v.rows.map(r => { const b = el('button', { className: r.sel ? 'sel' : '' }, el('span', {}, el('b', { textContent: r.en }), el('i', { textContent: r.ar })), el('em', { textContent: r.state, className: r.cls })); b.dataset.item = r.id; b.addEventListener('click', () => hooks.pick(r.id)); return el('li', {}, b); }));
      if (sel && sel.id !== shown) { shown = sel.id; list.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }); } else list.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
      const S = Object.entries(v.stats || {}); stats.hidden = !S.length; stats.replaceChildren(...S.map(([k, val]) => el('span', {}, el('i', { textContent: k }), el('b', { textContent: String(val) }))));
      blurb.textContent = v.blurb; act.hidden = !v.act; act.replaceChildren(el('kbd', { textContent: 'Enter' }), ' ' + (v.act || '')); act.className = 'act' + (v.plain ? ' plain' : '');
    },
    note(text, bad) { note.textContent = text; note.className = 'note ' + (bad ? 'bad' : 'good'); noteT = 4; if (bad) cash.animate([{ transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-4px)' }, { transform: 'none' }], 320); },
    ask(o) { ask.hidden = !o; if (!o) return; if (askT.textContent !== o.title) askT.textContent = o.title; if (askP.textContent !== o.text) askP.textContent = o.text; const s = askB.lastChild; if (s.textContent !== o.verb) s.textContent = o.verb; },
    // a speech bubble at screen position (null hides it)
    say(at, ar, en) { sayEl.hidden = !at; if (!at) return; if (sayEl.dataset.ar !== ar) { sayEl.dataset.ar = ar; sayEl.replaceChildren('‏' + ar + '‏', el('small', { textContent: en })); } sayEl.style.left = at[0] + 'px'; sayEl.style.top = at[1] + 'px'; },
    step(dt) { if (noteT > 0 && (noteT -= dt) <= 0) { note.textContent = ''; note.className = 'note'; } },
  };
}
