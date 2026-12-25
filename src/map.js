// The sheet of map paper, shared by the build tools and the site.
export const W = 13.6, L = 15.5, T = 0.27, GUT = 2.2;
// bg fills the page beside the map, ink is the text on it
export const CHAPTERS = [
  { id: 'camp', name: 'Base camp', bg: '#2b3fd6', ink: '#ffffff' },
  { id: 'beach', name: 'Rust Beach', bg: '#0e7c86', ink: '#ffffff', mood: 'warm' },
  { id: 'machine', name: 'The Imaginary Machine', bg: '#a93a28', ink: '#fff3e4', mood: 'warm' },
  { id: 'hands', name: 'The Cave of Hands', bg: '#5a1f3d', ink: '#ffeef4', mood: 'dusk' },
  { id: 'stars', name: 'Seventeen Thousand Stars', bg: '#1b1b4b', ink: '#eef0ff', mood: 'night' },
  { id: 'swamp', name: 'Shapeshifter Swamp', bg: '#b7d332', ink: '#18230a' },
  { id: 'river', name: 'The River That Never Stops', bg: '#1f6fb2', ink: '#ffffff' },
  { id: 'canyon', name: 'Two-Day Canyon', bg: '#f28aa5', ink: '#37091a', mood: 'warm' },
  { id: 'storm', name: 'Storm Pass', bg: '#4a4e69', ink: '#ffffff', mood: 'storm' },
  { id: 'jungle', name: 'The Jungle With No Signs', bg: '#0b6e4f', ink: '#f2fff4' },
  { id: 'camp4', name: 'Camp Four', bg: '#c9a7eb', ink: '#26103d', mood: 'dusk' },
  { id: 'city', name: 'The City of 50,000 Lights', bg: '#0b2545', ink: '#eaf3ff', mood: 'night' },
  { id: 'bench', name: 'The Workbench', bg: '#f79d1e', ink: '#2a1602', mood: 'warm', tag: 'Skills' },
  { id: 'ridge', name: 'Flag Ridge', bg: '#bfe3f2', ink: '#0d2836', mood: 'cold', tag: 'Achievements' },
  { id: 'edge', name: 'The Edge of the Map', bg: '#f3f5f7', ink: '#1a2238', tag: 'Contact' },
];
export const at = (i) => -i * L; // world z of the near edge of a panel
