// Tawla 31 (واحد وتلاتين), the running game of the three played at the ahwa. Each side starts with all fifteen men on one corner, the two
// corners diagonally opposite, and both travel the board the same way round. One man is enough to close a point: nothing is ever hit.
// Only the first man may move until he has passed the other side's starting point. Doubles are played four times. As much of a throw as
// possible must be played (of two that cannot both be used, the larger). You may not shut all fifteen of the other side behind six
// closed points in a row. Bear off once all your men are in your last quarter. First to bear off all fifteen wins the round
// (two points if the other has borne off none: مارس).
// Board points are those of F.tawla (0..23). k = how far a man has travelled: point = (START[p] - k) mod 24, 24 = borne off.
export const START = [23, 11], HOME = 18, PASS = 13;
export const pointOf = (p, k) => (START[p] - k + 24) % 24;
export const kOf = (p, pt) => (START[p] - pt + 24) % 24;
export const CALLS = { '11': ['هب يك', 'Habb yak'], '22': ['دوبارة', 'Dobara'], '33': ['دوسة', 'Dosa'], '44': ['دورجي', 'Dorgi'], '55': ['دبش', 'Dabash'], '66': ['دُش', 'Dosh'], '65': ['شيش بيش', 'Sheesh beesh'], '64': ['شيش جهار', 'Sheesh ghahar'], '63': ['شيش سه', 'Sheesh seh'], '62': ['شيش دو', 'Sheesh do'], '61': ['شيش يك', 'Sheesh yak'], '54': ['بنج جهار', 'Bang ghahar'], '53': ['بنج سه', 'Bang seh'], '52': ['بنج دو', 'Bang do'], '51': ['بنج يك', 'Bang yak'], '43': ['جهار سه', 'Ghahar seh'], '42': ['جهار دو', 'Ghahar do'], '41': ['جهار يك', 'Ghahar yak'], '32': ['سيبه دو', 'Seh do'], '31': ['سه يك', 'Seh yak'], '21': ['دو يك', 'Do yak'] };

// a side is its men as a count at each k (0..23) plus off
const empty = () => ({ at: new Array(24).fill(0), off: 0 });
const clone = s => [{ at: s[0].at.slice(), off: s[0].off }, { at: s[1].at.slice(), off: s[1].off }];
export const passed = s => s.off > 0 || s.at.some((n, k) => n && k >= PASS);

// is a move of one man from k by die d allowed, on position s (both sides)?
export function legal(s, p, k, d) {
  const me = s[p], op = s[1 - p]; if (!me.at[k]) return false;
  if (!passed(me)) { // only the first man: the one already out, or one leaving the start when nobody is out
    const out = me.at.findIndex((n, j) => n && j > 0); if (out >= 0 ? k !== out : k !== 0) return false;
  }
  const to = k + d;
  if (to >= 24) { for (let j = 0; j < HOME; j++) if (me.at[j]) return false; if (to > 24) for (let j = HOME; j < k; j++) if (me.at[j]) return false; return true; }
  if (op.at[kOf(1 - p, pointOf(p, to))]) return false;
  // six in a row with all of his behind it
  const mine = j => j >= 0 && j < 24 && (j === to ? true : me.at[j] - (j === k ? 1 : 0) > 0), closed = new Array(24).fill(false);
  for (let j = 0; j < 24; j++) if (mine(j)) closed[kOf(1 - p, pointOf(p, j))] = true;
  let run = 0; for (let j = 0; j < 24; j++) { run = closed[j] ? run + 1 : 0; if (run >= 6) { let ahead = op.off > 0; for (let i = j + 1; i < 24 && !ahead; i++) if (op.at[i]) ahead = true; if (!ahead) return false; } }
  return true;
}
export function apply(s, p, k, d) { const me = s[p]; me.at[k]--; if (k + d >= 24) me.off++; else me.at[k + d]++; }

// every way to play the dice as fully as the rules require: list of sequences [[k, d], ...]
export function sequences(s, p, dice) {
  const all = [], seen = new Set();
  const walk = (st, left, seq) => {
    let moved = false;
    for (let i = 0; i < left.length; i++) { if (left.indexOf(left[i]) !== i) continue; const d = left[i];
      for (let k = 0; k < 24; k++) { if (!st[p].at[k] || !legal(st, p, k, d)) continue; moved = true; const n = clone(st); apply(n, p, k, d); const rest = left.slice(); rest.splice(i, 1);
        const key = n[p].at.join() + '|' + n[p].off + '|' + rest.join() + '|' + seq.length; if (seen.has(key)) continue; seen.add(key); walk(n, rest, [...seq, [k, d]]); } }
    if (!moved) all.push(seq);
  };
  walk(s, dice.slice(), []);
  const most = Math.max(...all.map(q => q.length)); let best = all.filter(q => q.length === most);
  if (most === 1 && dice.length === 2 && dice[0] !== dice[1]) { const big = Math.max(...dice); if (best.some(q => q[0][1] === big)) best = best.filter(q => q[0][1] === big); }
  return most ? best : [];
}

export function makeTawlaGame(rnd = Math.random, quick = true) {
  const G = { s: [empty(), empty()], turn: 0, dice: [], left: [], seqs: [], done: [], over: false, result: null, rolled: null, quick };
  for (let p = 0; p < 2; p++) {
    // a full round starts with everybody at home; a quick one starts from the middle of a round, both sides alike
    if (quick) for (const [k, n] of [[14, 2], [15, 2], [17, 2], [19, 3], [20, 2], [21, 2], [22, 2]]) G.s[p].at[k] = n; else G.s[p].at[0] = 15;
  }
  G.position = () => { const points = new Array(24).fill(null); for (let p = 0; p < 2; p++) for (let k = 0; k < 24; k++) if (G.s[p].at[k]) points[pointOf(p, k)] = [p, G.s[p].at[k]]; return { points, bar: [0, 0], off: [G.s[0].off, G.s[1].off] }; };
  G.roll = (force) => {
    if (G.over || G.left.length) return null; const a = force?.[0] ?? 1 + Math.floor(rnd() * 6), b = force?.[1] ?? 1 + Math.floor(rnd() * 6);
    G.rolled = [a, b]; G.left = a === b ? [a, a, a, a] : [a, b]; G.seqs = sequences(G.s, G.turn, G.left); G.done = [];
    return G.rolled;
  };
  // the moves that may be made now (each the start of a full sequence)
  G.moves = () => { const n = G.done.length, out = [], seen = new Set(); for (const q of G.seqs) { if (!q[n] || !G.done.every(([k, d], i) => q[i][0] === k && q[i][1] === d)) continue; const id = q[n].join(); if (!seen.has(id)) { seen.add(id); out.push({ k: q[n][0], d: q[n][1], to: Math.min(24, q[n][0] + q[n][1]) }); } } return out; };
  G.move = (k, d) => {
    if (!G.moves().some(m => m.k === k && m.d === d)) return false; const p = G.turn; apply(G.s, p, k, d); G.done.push([k, d]); G.left.splice(G.left.indexOf(d), 1);
    // the same men moved in another order are the same throw: find the sequences again from here
    G.seqs = G.seqs.filter(q => G.done.every(([a, b], i) => q[i]?.[0] === a && q[i]?.[1] === b));
    if (G.s[p].off === 15) { G.over = true; G.result = { winner: p, points: G.s[1 - p].off === 0 ? 2 : 1 }; }
    return true;
  };
  G.turnDone = () => !G.over && G.rolled && !G.moves().length;
  G.pass = () => { G.turn = 1 - G.turn; G.left = []; G.seqs = []; G.done = []; G.rolled = null; };
  // the regular: bring men home, keep many points closed, above all in front of the other side. No peeking at dice to come.
  G.score = (s, p) => {
    const me = s[p], op = s[1 - p]; let v = me.off * 14;
    let rear = 24; for (let k = 0; k < 24; k++) { if (!me.at[k]) continue; rear = Math.min(rear, k); v += me.at[k] * k * .5; v += 2.4; if (me.at[k] > 3) v -= (me.at[k] - 3) * .5;
      const j = kOf(1 - p, pointOf(p, k)); let behind = 0; for (let i = 0; i < j; i++) behind += op.at[i]; v += behind * .16; }
    if (rear < 24) v += rear * .35; return v;
  };
  G.ai = () => { if (!G.seqs.length) return []; let best = null, bv = -1e9; for (const q of G.seqs) { const n = clone(G.s); for (const [k, d] of q) apply(n, G.turn, k, d); const v = G.score(n, G.turn) + rnd() * 1.5; if (v > bv) { bv = v; best = q; } } return best.slice(G.done.length); };
  return G;
}
