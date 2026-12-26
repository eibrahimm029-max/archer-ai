// 50 fictional nations, 10 per tier (tier 1 is highest). Generated names, no real countries intended.
const a = ['Aru', 'Belo', 'Cira', 'Duno', 'Eshu', 'Fayo', 'Giri'];
const b = ['vara', 'mond', 'lisk', 'tara', 'quin', 'doro', 'nesh'];
export const NATIONS: [string, { name: string; tier: number }][] = ['Surjo', 'Nodi',
  ...a.flatMap((x) => b.map((y) => x + y))].slice(0, 50)
  .map((name, i) => [name.toLowerCase(), { name, tier: Math.floor(i / 10) + 1 }]);
