// What he reads in the shop: the card by the product, the basket line, the receipt at the till, the purse, and the eat button.
const CSS = `#qmcard,#qmrec,#qmpurse{background:#0c1e2af0;border:1px solid #7fffe666;border-radius:12px}
#qmcard{left:64%;top:42%;padding:11px 18px;text-align:center;min-width:220px;max-width:min(320px,60vw)}
#qmcard i,#qmrec i{font-style:normal;font-family:"Geeza Pro","Noto Naskh Arabic",serif}#qmcard i{display:block;font-size:25px;line-height:1.4;color:var(--mint)}#qmcard b{display:block;font-size:16px}
#qmcard p{margin:3px 0 8px;font-size:19px;font-weight:700;font-variant-numeric:tabular-nums}#qmcard small,#qmrec small{display:block;opacity:.8;margin-top:6px;font-size:13px}
#q #qmcard button,#q #qmrec button{display:inline-flex;gap:7px;align-items:center;pointer-events:auto}
#qmrec{right:22px;top:128px;padding:12px 16px;width:290px;font-size:14px}#qmrec h3{margin:0 0 6px;font-size:15px;display:flex;justify-content:space-between}
#qmrec ul{list-style:none;margin:0;padding:0}#qmrec li{display:grid;grid-template-columns:1fr auto;gap:0 10px;border-bottom:1px dashed #ffffff26;padding:3px 0}#qmrec li i{font-size:15px;direction:rtl;text-align:left}#qmrec li span{grid-column:1;opacity:.8;font-size:12px}#qmrec li em{grid-column:2;grid-row:1/3;align-self:center;font-style:normal;font-variant-numeric:tabular-nums}
#qmrec .tot{display:flex;justify-content:space-between;font-size:19px;font-weight:750;margin:8px 0}
#qmpurse{right:22px;top:76px;padding:7px 13px;font-size:14px;font-variant-numeric:tabular-nums}#qmpurse b{font-size:20px;margin-right:6px}#qmpurse span{margin-left:10px;opacity:.85}
#qmeat{left:50%;bottom:128px;transform:translateX(-50%);background:#0c1e2ae0;border:1px solid #ffffff1c;border-radius:10px;padding:8px 14px;display:flex;gap:9px;align-items:center;white-space:nowrap}
#q #qmeat.on,#q #qmcard.on,#q #qmrec.on{pointer-events:auto}
@media (max-width:700px){#qmcard{left:50%;top:auto;bottom:210px;transform:translateX(-50%)}#qmrec{right:8px;top:110px;width:240px}}`;
export function makeUI(box, press) {
  const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
  const el = (tag, parent, id, text) => { const e = document.createElement(tag); if (id) e.id = id; if (text) e.textContent = text; parent.append(e); return e; };
  const btn = (parent, key, code) => { const b = el('button', parent); el('kbd', b, '', key); const l = el('span', b); b.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); press(code); }); return { b, l }; };
  const txt = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  const show = (e, on) => { if (e.classList.contains('on') === on) return; e.classList.toggle('on', on); e.style.visibility = on ? 'visible' : 'hidden'; };
  const card = el('div', box, 'qmcard'), cA = el('i', card), cE = el('b', card), cP = el('p', card), cB = btn(card, 'G', 'KeyG'), cZ = btn(card, 'Z', 'KeyZ'), cS = el('small', card); cA.lang = 'ar'; cA.dir = 'rtl'; cZ.b.style.marginLeft = '8px';
  const rec = el('div', box, 'qmrec'), h = el('h3', rec); el('span', h, '', 'UP Mart'); el('i', h, '', 'إيصال').lang = 'ar'; const ul = el('ul', rec), tot = el('div', rec, '', ''); tot.className = 'tot'; const tL = el('span', tot), tV = el('span', tot), rB = btn(rec, 'G', 'KeyG'), rX = btn(rec, 'X', 'KeyX'), rS = el('small', rec); rX.b.style.marginLeft = '8px'; rB.l.textContent = 'Pay'; rX.l.textContent = 'Put last back';
  const purse = el('div', box, 'qmpurse'), pN = el('b', purse), pU = el('span', purse), pK = el('span', purse); pU.textContent = 'EGP'; pU.style.margin = 0; purse.setAttribute('role', 'status');
  const eat = el('div', box, 'qmeat'), eB = btn(eat, 'G', 'KeyG');
  for (const e of [card, rec, purse, eat]) e.style.visibility = 'hidden';
  let shown = '';
  return {
    card(c) { show(card, !!c); if (!c) return; txt(cA, c.ar); txt(cE, c.name); txt(cP, c.price + ' EGP'); txt(cB.l, c.verb); cB.b.style.display = c.can ? '' : 'none'; txt(cZ.l, c.levels > 1 ? 'Shelf ' + c.level + '/' + c.levels : ''); cZ.b.style.display = c.levels > 1 ? '' : 'none'; txt(cS, c.note); },
    receipt(r) { show(rec, !!r); if (!r) { shown = ''; return; } const key = r.items.map(i => i.id).join(); if (key !== shown) { shown = key; ul.replaceChildren(); for (const i of r.items) { const li = el('li', ul); el('i', li, '', i.ar).lang = 'ar'; el('span', li, '', i.name); el('em', li, '', i.price + ' EGP'); } }
      txt(tL, 'Total · الإجمالي'); txt(tV, r.total + ' EGP'); rB.b.style.display = r.ready ? '' : 'none'; rX.b.style.display = r.ready ? '' : 'none'; txt(rS, r.note); },
    purse(p) { show(purse, !!p); if (!p) return; txt(pN, String(p.money)); txt(pK, p.line); },
    eat(t) { show(eat, !!t); if (t) txt(eB.l, t); }
  };
}
