// The way from the promenade to the great gate: west lane, across the main road, the market alley, then south down the old main street.
export const ROUTE = [[-140.6, -39], [-118, -41], [-66, -41], [0, -41], [69, -41], [78.5, -48], [78.5, -105]];
export const START = { x: -140.6, z: -39, yaw: Math.PI / 2 };
// roofs a new try starts from; reach = how near he must pass for it to count; yaw = the way on
export const ROOFS = [
  { x: -77.5, z: -33, y: 10.9, yaw: Math.PI / 2, reach: 14 },
  { x: 44, z: -35.5, y: 7.5, yaw: Math.PI / 2, reach: 14 },
  { x: 85, z: -64, y: 14.1, yaw: Math.PI + .35, reach: 15 }
];
// the top of the great gate and its two towers
export const GOAL = { x: 78.5, y: 12.65, z: -105.5, x0: 72, x1: 85, z0: -111.5, z1: -100.5 };
