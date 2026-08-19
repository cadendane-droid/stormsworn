import type { BiomeDef, BiomeId } from '../types';

export const BIOMES: Record<BiomeId, BiomeDef> = {
  shardplains: {
    id: 'shardplains',
    name: 'The Shardplains',
    levels: [1, 2, 3],
    chasms: true,
    rooms: false,
    crystalLights: false,
    nullstorm: false,
    slowPatches: false,
    palette: {
      ambient: 0xb0a898,
      floorBase: '#6e5a41', floorAlt: '#7a6549', floorDeep: '#5c4b36',
      wallBase: '#4a3c2e', wallLit: '#8a7355', wallDark: '#2c241c',
      chasm: '#0e0c16', chasmEdge: '#3a2f24',
      glow: 0x5fd8c8, particle: 0xc8b790, fog: 0x8a7a5a,
    },
    desc: 'A plain of ochre stone riven by chasms the Worldstorm carved over ten thousand crossings. Behemoth carapaces bleach in the wind like the ribs of fallen hills.',
  },
  crysglade: {
    id: 'crysglade',
    name: 'The Crysglade',
    levels: [4, 5, 6],
    chasms: false,
    rooms: false,
    crystalLights: true,
    nullstorm: false,
    slowPatches: true,
    palette: {
      ambient: 0x8890b8,
      floorBase: '#2e4038', floorAlt: '#354a3e', floorDeep: '#24332c',
      wallBase: '#274238', wallLit: '#4e7a62', wallDark: '#16251f',
      chasm: '#0a1210', chasmEdge: '#1e332a',
      glow: 0xb07ee8, particle: 0x9adfc8, fog: 0x4a6a5c,
    },
    desc: 'A forest that grew from glowsilt: trunks of violet crystal, groundcover of snapping vine. When the storm nears, the whole glade closes like an eye.',
  },
  ruins: {
    id: 'ruins',
    name: 'The Sunken Ruins',
    levels: [7, 8, 9],
    chasms: false,
    rooms: true,
    crystalLights: false,
    nullstorm: false,
    slowPatches: false,
    palette: {
      ambient: 0x9098b0,
      floorBase: '#454e60', floorAlt: '#4e5870', floorDeep: '#3a4152',
      wallBase: '#333a4c', wallLit: '#6a7590', wallDark: '#1e2330',
      chasm: '#0c0e16', chasmEdge: '#2a3040',
      glow: 0xf2c14e, particle: 0x8a94b0, fog: 0x4a5468,
    },
    desc: 'A leeward city of the old Sworn, half-swallowed by crem-stone. Its doors still answer to keys; its keys still wait in the hands of the dead.',
  },
  nullwastes: {
    id: 'nullwastes',
    name: 'The Nullwastes',
    levels: [10, 11, 12],
    chasms: true,
    rooms: false,
    crystalLights: true,
    nullstorm: true,
    slowPatches: false,
    palette: {
      ambient: 0x786a88,
      floorBase: '#3b3440', floorAlt: '#443c4a', floorDeep: '#2e2833',
      chasm: '#050308', chasmEdge: '#241e2a',
      wallBase: '#2c2533', wallLit: '#5a4e66', wallDark: '#161020',
      glow: 0xe25555, particle: 0x554a60, fog: 0x322a3a,
    },
    desc: 'Where the Null pressed its palm against the world. Color forgets itself here. The black crystal does not refract light — it keeps it.',
  },
};

export const BIOME_CYCLE: BiomeId[] = ['shardplains', 'crysglade', 'ruins', 'nullwastes'];

/** Biome for a given run level (cycle of 12, repeating null-touched afterwards). */
export function biomeForLevel(level: number): { biome: BiomeDef; nullTouched: boolean; cycle: number } {
  const cycle = Math.floor((level - 1) / 12);
  const within = ((level - 1) % 12); // 0..11
  const biome = BIOMES[BIOME_CYCLE[Math.floor(within / 3)]];
  return { biome, nullTouched: cycle > 0, cycle };
}

/** Boss levels: 3, 6, 9, 12, then every 4th after (16, 20, ...). */
export function isBossLevel(level: number): boolean {
  if (level <= 12) return level % 3 === 0;
  return (level - 12) % 4 === 0;
}

export function bossForLevel(level: number): number {
  // index 0..3 into BOSSES, cycling
  if (level <= 12) return (level / 3 - 1) % 4;
  return Math.floor((level - 12) / 4 - 1 + 4) % 4;
}
