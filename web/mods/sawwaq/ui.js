// The few words on screen: the offer at the door, one line of keys, a caption. Nothing sits over the middle of the road.
const css = `#shift{position:fixed;inset:0;pointer-events:none;z-index:6;font-family:system-ui,sans-serif;color:#eafffa}
#shift div{position:absolute;left:50%;transform:translateX(-50%);text-align:center;opacity:0;transition:opacity .25s;white-space:nowrap}#shift div.on{opacity:1}
#shask{bottom:19%;background:#0c1e2ae8;border:1px solid #7fffe655;border-radius:12px;padding:9px 16px}#shask b{display:block;font-size:16px}
#shsay{top:13%;text-shadow:0 2px 10px #000,0 0 3px #000}#shsay b{display:block;font-size:25px;color:#7fffe6}#shsay span{font-size:15px}
#shkeys{bottom:10px;font-size:13px;background:#0c1e2ab0;border-radius:9px;padding:5px 12px}#shift #shch{left:18px;transform:none;bottom:30%;text-align:left;background:#0c1e2ae8;border:1px solid #ffc24a88;border-radius:12px;padding:8px 14px;font-size:15px}#shch b{display:block;font-size:14px;color:#ffc24a}
#shend{top:24%;background:#0c1e2af2;border:1px solid #7fffe655;border-radius:14px;padding:14px 26px}#shend b{display:block;font-size:19px;color:#ffc24a}#shend span{display:block;font-size:14px;margin-top:4px}#shend em{display:block;font-size:28px;font-style:normal;color:#7fffe6;margin-top:6px}#shend small{opacity:.75}
kbd{background:#eafffa22;border-radius:4px;padding:0 5px;margin:0 2px}`;
export function makeUI(test) {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st);
  const box = document.createElement('div'); box.id = 'shift'; document.body.append(box); if (test) box.style.display = 'none';
  const el = id => { const e = document.createElement('div'); e.id = id; box.append(e); return e; }, ask = el('shask'), say = el('shsay'), keys = el('shkeys'), change = el('shch'), board = el('shend');
  let boardT = 0, chH = '';
  let sayT = 0, askH = '', keyH = ''; const log = [];
  return { log,
    ask(h) { if (h !== askH) { askH = h; if (h) ask.innerHTML = h; ask.classList.toggle('on', !!h); } },
    keys(h) { if (h !== keyH) { keyH = h; if (h) keys.innerHTML = h; keys.classList.toggle('on', !!h); } },
    say(ar, en, s = 2.6) { say.innerHTML = `<b dir="rtl">${ar}</b><span>${en}</span>`; say.classList.add('on'); sayT = s; log.push(en); if (log.length > 40) log.shift(); },
    change(h) { if (h !== chH) { chH = h; if (h) change.innerHTML = h; change.classList.toggle('on', !!h); } },
    board(h, s = 10) { if (h) board.innerHTML = h; board.classList.toggle('on', !!h); boardT = h ? s : 0; },
    tick(dt) { if (boardT > 0 && (boardT -= dt) <= 0) board.classList.remove('on'); if (sayT > 0 && (sayT -= dt) <= 0) say.classList.remove('on'); } };
}
