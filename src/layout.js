// Shared by the build-time geometry (tools/) and the site (src/).
export const W = 10, H = 5.6, D = 5.5, SLAB = 0.8, PITCH = H + SLAB, WALL = 0.5;
export const HOLE = { x0: -1, x1: 1, z0: -3, z1: -1 };
export const ROPE_Z = -2;

// Ten floors, ten Indian notes. The stakes rise as you go down.
// bg fills the page, ink is the text on it.
export const FLOORS = [
  { id: 'roof', note: 1, name: 'The roof', bg: '#f0a3b5', ink: '#0f3a2e' },
  { id: 'desk', note: 2, name: 'Front desk', bg: '#c5341f', ink: '#fff0d9' },
  { id: 'forest', note: 5, name: 'The forest', bg: '#1f7a4d', ink: '#fdf3d3' },
  { id: 'payments', note: 10, name: 'Payments', bg: '#5b3320', ink: '#ffe9c7' },
  { id: 'counting', note: 20, name: 'Counting room', bg: '#cfd63c', ink: '#23280a' },
  { id: 'archive', note: 50, name: 'The archive', bg: '#2bb9da', ink: '#04283a' },
  { id: 'night', note: 100, name: 'Night shift', bg: '#a99be0', ink: '#20134a' },
  { id: 'engine', note: 200, name: 'Engine room', bg: '#fbb41c', ink: '#2c1a02' },
  { id: 'evidence', note: 500, name: 'Evidence', bg: '#a9a695', ink: '#1d1c17' },
  { id: 'vault', note: 2000, name: 'The vault', bg: '#a81d6d', ink: '#fff0df' },
];
export const GROUND = 7; // the street runs under this floor index

// Where the burglar stands once he is off the rope: [x, z, yaw, idle pose, where he looks]
export const STAND = {
  desk: [1.42, -1.15, 0.55, 'stand', [0.9, 0.3]], forest: [1.45, -0.75, -0.35, 'sneak', [-0.7, 0.3]], payments: [1.46, -1.55, 0.2, 'stand', [1, -0.1]], counting: [3.52, -0.6, -0.5, 'stand', [-0.9, 0.3]],
  archive: [-1.75, -1.5, 0.3, 'stand', [0.4, 0.8]], night: [-1.45, -0.7, 0.5, 'sneak', [0.9, 0]], engine: [2.32, -1.15, 0.25, 'steer', [0.6, 0.2]], evidence: [0.8, -3.55, 0, 'stand', [0, 0.9]], vault: [3.1, -0.6, -0.55, 'stand', [-0.9, 0.35]],
};

// Places the runtime needs to find again: [x, y, z] in floor space.
export const SPOTS = {
  scanner: { p: [2.85, 0, -3.0], ry: -0.42 },
  button: [2.5, 0, -1.9],
  inbox: [-3.2, 0, -2.7],
  bin: [-1.75, 0, -0.75],
  tubeOut: [[2.5, 1.7, -2.75], [2.5, 4.95, -2.75], [-3.2, 4.95, -2.75], [-3.2, 3.0, -2.75]],
  tubeDup: [[-2.35, 1.2, -2.1], [-1.75, 1.2, -2.1], [-1.75, 1.2, -0.75], [-1.75, 0.86, -0.75]],
  columns: [[-4.05, 'Revenue'], [-2.4, 'Demand gen'], [-0.75, 'Payroll'], [0.9, 'Assets'], [2.55, 'Equity']], colZ: -4.3,
  // 11 along the back, 4 on each side: 19 cabinets, 100 drawers each
  cabinets: [...Array.from({ length: 11 }, (_, i) => [-4.45 + i * 0.89, -5.2, 0, 0.87]), ...Array.from({ length: 4 }, (_, i) => [-4.72, -4.35 + i * 1.06, Math.PI / 2, 1.04]), ...Array.from({ length: 4 }, (_, i) => [4.72, -4.35 + i * 1.06, -Math.PI / 2, 1.04])],
  gate: [2.0, 0, -0.62],
  craneZ: -3.2,
  helm: [3.3, 0, -1.5],
  containers: Array.from({ length: 15 }, (_, i) => [-3.62 + (i % 5) * 1.81, 0.3 + Math.floor(i / 5) * 1.27, -4.4]),
  // [part, x, y]
  exhibits: [['cap', -3.9, 4.04], ['cartridge', -2.4, 4.04], ['pointer', -0.8, 4.04], ['graph', 0.8, 4.04], ['trophy', 2.4, 4.04], ['balloon', 3.9, 4.04], ['virus', 3.9, 2.38], ['flag', 2.4, 2.38], ['knight', -2.4, 2.38], ['medal', -3.9, 2.38]],
  door: [1.7, 2.62, -3.2],
};
