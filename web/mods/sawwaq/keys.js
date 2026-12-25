// The wheel's keys must be heard before any other module's: this listener is added as the module is read, ahead of every init.
export const keys = { take: null };
if (typeof addEventListener === 'function') for (const t of ['keydown', 'keyup']) addEventListener(t, e => keys.take?.(e, t === 'keydown'), true);
