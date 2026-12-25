// Builds the sounds off the main thread, so the first key press does not stall the picture. Same code and same results as in sfx.js.
import { DEF, render, windLoop, cityLoop, impulse } from '/web/sfx.js';
onmessage = async ({ data: { jobs, city } }) => {
  await Promise.allSettled([import('/web/mods/foes/sound.js'), import('/web/mods/crowd/voices.js').then(m => Object.assign(DEF, m.VOICES))]);
  const send = (key, i, a) => postMessage({ key, i, a }, [a.buffer]);
  for (const c of [0, 1]) send('_ir', c, impulse()); send('_wind', 0, windLoop()); if (city) send('_city', 0, cityLoop());
  for (const [n, i] of jobs) if (DEF[n]) send(n, i, render(n, i)); postMessage({ done: true });
};
