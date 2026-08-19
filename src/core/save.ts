import type { MetaState, RunState, SaveFile } from '../types';

export const SCHEMA_VERSION = 1;
const KEY = 'stormsworn-save';

export function defaultMeta(): MetaState {
  return {
    fragments: 0,
    unlockedOrders: ['galewarden'],
    talents: {},
    haven: { forge: false, apothecary: false, archive: false, vowhall: false, roost: false },
    codex: [],
    bestiary: [],
    wardenBoons: [],
    stats: {
      runs: 0, deepestLevel: 0, kills: 0, bossKills: 0, pylonsCharged: 0,
      stormsSurvivedOpen: 0, deaths: 0, fragmentsEarned: 0, playMs: 0,
      deepestPerSigils: {},
    },
    startWeaponTier: 0,
    settings: { musicVol: 0.6, sfxVol: 0.8, screenShake: true },
  };
}

/** Migrate older save shapes forward. v1 is current; fill any missing keys defensively. */
function migrate(raw: Partial<SaveFile>): SaveFile {
  const meta = { ...defaultMeta(), ...(raw.meta ?? {}) } as MetaState;
  meta.stats = { ...defaultMeta().stats, ...(raw.meta?.stats ?? {}) };
  meta.haven = { ...defaultMeta().haven, ...(raw.meta?.haven ?? {}) };
  meta.settings = { ...defaultMeta().settings, ...(raw.meta?.settings ?? {}) };
  if (!meta.unlockedOrders?.length) meta.unlockedOrders = ['galewarden'];
  return { version: SCHEMA_VERSION, meta, run: raw.run };
}

export function loadSave(): SaveFile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { version: SCHEMA_VERSION, meta: defaultMeta() };
    return migrate(JSON.parse(raw) as Partial<SaveFile>);
  } catch (err) {
    console.warn('Save corrupted — starting fresh.', err);
    return { version: SCHEMA_VERSION, meta: defaultMeta() };
  }
}

export function persist(meta: MetaState, run?: RunState): void {
  try {
    const file: SaveFile = { version: SCHEMA_VERSION, meta, run };
    localStorage.setItem(KEY, JSON.stringify(file));
  } catch (err) {
    console.warn('Save failed', err);
  }
}

export function wipeSave(): void {
  localStorage.removeItem(KEY);
}
