// Domino as it is played at the ahwa: double six, seven tiles each, the rest is the boneyard (السوق). The highest double opens (else the
// heaviest tile). Whoever cannot play draws until he can; with the boneyard empty he passes. A round ends when a hand is empty, or when
// nobody can play: the lighter hand wins. The winner scores the pips left against him (blocked: the difference). First to TARGET.
export const TARGET = 51;
export const VALUES = []; for (let a = 0; a < 7; a++) for (let b = a; b < 7; b++) VALUES.push([a, b]);
const pips = h => h.reduce((n, i) => n + VALUES[i][0] + VALUES[i][1], 0);

export function makeDominoGame(rnd = Math.random) {
  const G = { hands: [[], []], boneyard: [], chain: [], ends: [null, null], turn: 0, over: false, score: [0, 0], opener: null, last: null, passes: 0, result: null };
  G.pips = p => pips(G.hands[p]);
  // ends a tile may go to: 0 = left, 1 = right
  G.fits = i => { if (G.opener !== null) return i === G.opener ? [0] : []; if (!G.chain.length) return [0]; const v = VALUES[i]; return [0, 1].filter(e => v.includes(G.ends[e])); };
  G.playable = p => G.hands[p].filter(i => G.fits(i).length);
  G.deal = () => {
    const d = [...VALUES.keys()]; for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    Object.assign(G, { hands: [d.splice(0, 7), d.splice(0, 7)], boneyard: d, chain: [], ends: [null, null], over: false, passes: 0, result: null, last: null });
    const rank = i => { const [a, b] = VALUES[i]; return (a === b ? 100 : 0) + a + b + Math.max(a, b) * .01; };
    let best = null; for (let p = 0; p < 2; p++) for (const i of G.hands[p]) if (best === null || rank(i) > rank(best)) { best = i; G.turn = p; }
    G.opener = best; return G;
  };
  function finish(winner, why, points) { G.over = true; if (winner !== null) G.score[winner] += points; G.result = { winner, why, points, match: winner !== null && G.score[winner] >= TARGET }; }
  // returns 'ok', or false if not allowed
  G.play = (p, i, end) => {
    if (G.over || p !== G.turn || !G.hands[p].includes(i)) return false; const f = G.fits(i); end ??= f[0]; if (!f.includes(end)) return false;
    const [a, b] = VALUES[i];
    if (!G.chain.length) { G.chain.push(i); G.ends = [a, b]; }
    else { const e = G.ends[end], other = a === e ? b : a; if (end === 0) G.chain.unshift(i); else G.chain.push(i); G.ends[end] = other; }
    G.hands[p].splice(G.hands[p].indexOf(i), 1); G.opener = null; G.passes = 0; G.last = { p, type: 'play', i, end };
    if (!G.hands[p].length) finish(p, 'domino', pips(G.hands[1 - p]));
    else G.turn = 1 - p;
    return 'ok';
  };
  G.draw = p => { if (G.over || p !== G.turn || G.playable(p).length || !G.boneyard.length) return null; const i = G.boneyard.pop(); G.hands[p].push(i); G.last = { p, type: 'draw', i }; return i; };
  G.pass = p => {
    if (G.over || p !== G.turn || G.playable(p).length || G.boneyard.length) return false; G.last = { p, type: 'pass' };
    if (++G.passes >= 2) { const a = pips(G.hands[0]), b = pips(G.hands[1]); finish(a === b ? null : a < b ? 0 : 1, 'blocked', Math.abs(a - b)); }
    else G.turn = 1 - p;
    return true;
  };
  // the regular's way of playing: get rid of heavy tiles and doubles, keep numbers he can follow up. He sees his own hand and the table only.
  G.ai = p => {
    const list = G.playable(p); if (!list.length) return G.boneyard.length ? { type: 'draw' } : { type: 'pass' };
    let best = null, bs = -1e9;
    for (const i of list) for (const e of G.fits(i)) {
      const [a, b] = VALUES[i], opens = G.chain.length ? (a === G.ends[e] ? b : a) : null;
      let s = a + b + (a === b ? 5 : 0); if (opens !== null) s += 2.2 * G.hands[p].filter(k => k !== i && VALUES[k].includes(opens)).length;
      s += rnd() * 2.5; if (s > bs) { bs = s; best = { type: 'play', i, end: e }; }
    }
    return best;
  };
  return G.deal();
}
