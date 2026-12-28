// Heard before the game's own keys: added as the module is read. take(e, down) returns true when the key is used up.
export const keys = { take: null };
if (typeof addEventListener === 'function') for (const t of ['keydown', 'keyup']) addEventListener(t, e => { if (keys.take?.(e, t === 'keydown')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
