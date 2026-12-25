// How many of each vehicle drive: about forty on the roads and ten three- and two-wheelers in the narrow lanes.
const n = (id, k, narrow) => Array.from({ length: k }, () => ({ id, narrow }));
export const FLEET = [...n('oldtaxi', 8), ...n('newtaxi', 6), ...n('saloon', 6), ...n('hatch', 4), ...n('exec', 1), ...n('crossover', 1), ...n('suv', 1), ...n('microbus', 3), ...n('highvan', 2), ...n('minivan', 2), ...n('longvan', 1), ...n('pickup', 4), ...n('motorbike', 3), ...n('tuktuk', 7, true), ...n('motorbike', 3, true)];
// and a pool of its own for the flyover (road 'october'): they are spawned on it, keep to it and are brought back to it when out of sight
const d = (id, k) => Array.from({ length: k }, () => ({ id, deck: true }));
export const DECK_FLEET = [...d('saloon', 3), ...d('exec', 1), ...d('oldtaxi', 3), ...d('newtaxi', 3), ...d('microbus', 4), ...d('pickup', 2), ...d('minibus', 2), ...d('highvan', 1)];
// New Cairo's own pool (road 'newc' and the ends of the tunnel road and flyover that only lead there): modern cars, a few clean taxis and saloons
const e = (id, k) => Array.from({ length: k }, () => ({ id, nc: true }));
export const NC_FLEET = [...e('suv', 4), ...e('crossover', 3), ...e('exec', 3), ...e('coupe', 2), ...e('newtaxi', 1), ...e('saloon', 1)];
export const MODERN = ['suv', 'crossover', 'exec', 'coupe'];
