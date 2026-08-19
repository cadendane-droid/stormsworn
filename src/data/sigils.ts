import type { SigilDef } from '../types';

// Challenge Sigils — difficulty toggles set at the Vowhall before a run.
export const SIGILS: SigilDef[] = [
  { id: 'sg-storms', name: 'Sigil of the Impatient Sky', desc: 'The Worldstorm arrives twice as fast.', mult: 0.3 },
  { id: 'sg-elites', name: 'Sigil of Chosen Foes', desc: 'Elite enemies are twice as common.', mult: 0.3 },
  { id: 'sg-frail', name: 'Sigil of the Thin Thread', desc: 'You have 30% less maximum health.', mult: 0.4 },
  { id: 'sg-dun', name: 'Sigil of the Unlit Road', desc: 'Shards never drop already lit.', mult: 0.25 },
  { id: 'sg-horde', name: 'Sigil of the Rising Tide', desc: 'Enemy packs are half again as large.', mult: 0.35 },
  { id: 'sg-silence', name: 'Sigil of the Silent Bond', desc: 'Shrines offer one blessing choice, not three.', mult: 0.3 },
];
