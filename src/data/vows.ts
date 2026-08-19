import type { VowDef } from '../types';

// The escalating Vows. Tier 1 is sworn at run start; tiers 4–5 are data for the future.
export const VOWS: VowDef[] = [
  {
    tier: 1, atLevel: 1, name: 'The First Vow',
    text: 'I will stand when the storm comes.',
    bonus: 'The bond is formed. Your Echo walks with you.',
  },
  {
    tier: 2, atLevel: 4, name: 'The Second Vow',
    text: 'I will place myself between the storm and those it would unmake.',
    bonus: '+20 max health, +20 max stormglow, and your Echo’s light burns brighter.',
  },
  {
    tier: 3, atLevel: 8, name: 'The Third Vow',
    text: 'I will not hoard my light. What I carry, I carry to spend.',
    bonus: 'Your weapon transforms into its Vowblade form.',
  },
  {
    tier: 4, atLevel: 13, name: 'The Fourth Vow',
    text: 'I accept that I cannot save everything, and I will save what I can.',
    bonus: '+15% damage, and speaking it steadies the storm itself.',
  },
  {
    tier: 5, atLevel: 20, name: 'The Fifth Vow',
    text: '— almost no one in history has spoken it —',
    bonus: 'Unknown.',
  },
];
