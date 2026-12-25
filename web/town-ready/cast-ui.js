// The small choice panel of the cast: a title and a few numbered choices. Keys and touch both work.
export function makeUI(TEST) {
  const css = document.createElement('style'); css.textContent = `#cast-ui{position:fixed;left:50%;bottom:calc(168px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:3;display:none;flex-direction:column;align-items:center;gap:6px;background:#0c1e2ae6;border:1px solid #7fffe644;border-radius:14px;padding:9px 12px;color:#eafcff;font:13px system-ui,sans-serif;max-width:94vw}
#cast-ui b{font-size:14px}#cast-ui div{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}#cast-ui button{font:inherit;color:inherit;background:#17384a;border:1px solid #7fffe655;border-radius:9px;padding:5px 10px;cursor:pointer}#cast-ui kbd{font:600 11px ui-monospace,monospace;background:#7fffe622;border-radius:4px;padding:1px 5px;margin-right:6px}`;
  document.head.append(css); const el = document.createElement('div'); el.id = 'cast-ui'; const title = document.createElement('b'), row = document.createElement('div'); el.append(title, row); document.body.append(el);
  let shown = '', acts = {};
  const ui = {
    /** items: [[code, keyLabel, text, fn]]. Calling it again with the same text changes nothing. */
    show(head, items) { const sig = head + items.map(i => i[1] + i[2]).join(); acts = Object.fromEntries(items.map(i => [i[0], i[3]])); if (sig === shown) return; shown = sig; title.textContent = head; row.replaceChildren(...items.map(([code, k, text]) => { const b = document.createElement('button'), kb = document.createElement('kbd'); kb.textContent = k; b.append(kb, text); b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); acts[code]?.(true); }); for (const t of ['pointerup', 'pointerleave']) b.addEventListener(t, () => acts[code]?.(false)); return b; })); el.style.display = 'flex'; },
    has: code => !!acts[code],
    hide() { if (!shown) return; shown = ''; acts = {}; el.style.display = 'none'; },
    key(code, down) { const f = acts[code]; if (!f) return false; f(down); return !!down; },
    get text() { return shown ? title.textContent + ' | ' + [...row.children].map(b => b.textContent).join(' | ') : ''; },
  };
  return ui;
}
