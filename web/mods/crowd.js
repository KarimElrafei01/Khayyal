// The street reacts to him: passers-by look up, point, film, gather and cheer, back away from fights and come back;
// drivers brake, hoot and flash. The behaviour lives in crowd/director.js, the sounds in crowd/voices.js.
import { DEF } from '/web/sfx.js';
import { VOICES } from './crowd/voices.js';
import { makeDirector } from './crowd/director.js';
import { makeDrivers } from './crowd/drivers.js';
import { makeTests } from './crowd/tests.js';
Object.assign(DEF, VOICES);

export async function init(ctx) {
  const P = ctx.city?.parts.people; if (!P?.kit) return {};   // the plain test grid, or no people: nothing to do
  const played = [], heard = { clap: 0, cheer: 0, gasp: 0, murmur: 0 };
  let now = 0;
  // one person makes one noise, from where they stand; never more than a handful a second
  const say = (kind, p, delay = 0) => {
    while (played.length && now - played[0] > 1) played.shift(); if (played.length >= (kind === 'murmur' ? 4 : 9)) return; played.push(now); heard[kind]++;
    const who = p.kin === 'woman' ? 'W' : 'M', name = kind === 'clap' ? 'c_clap' : kind === 'murmur' ? 'c_murmur' : kind === 'gasp' ? 'c_gasp' + who : p.kin === 'teen' ? 'c_cheerT' : 'c_cheer' + who;
    ctx.snd(name, { x: p.x, z: p.z, delay: delay + Math.random() * .25, rate: .9 + (p.id % 9) * .025, wet: .28, g: 1.25 });
  };
  const drivers = ctx.city.parts.cars ? makeDrivers(ctx, P) : null;
  const director = makeDirector(ctx, P, say, (x, z, how) => drivers?.around(x, z, how));
  P.director = director;
  const mod = {
    step(dt) { now += dt; drivers?.step(dt); },
    draw() { drivers?.draw(); },
    reset() { director.reset(); drivers?.reset(); played.length = 0; for (const k in heard) heard[k] = 0; },
  };
  mod.tests = makeTests(ctx, { mod, director, drivers, P, heard });
  return mod;
}
