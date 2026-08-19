import type { BossDef } from '../types';

export const BOSSES: BossDef[] = [
  {
    id: 'behemoth', name: 'Chasm Behemoth', title: 'The Plain That Moves', tex: 'boss-behemoth',
    biome: 'shardplains', hp: 550, damage: 22, speed: 80, xp: 120,
    bestiary: 'The plains’ eldest tenant. It charges like a landslide, and where it strikes, new chasms open. When it staggers against stone, its underbelly glows — that is the only door in.',
  },
  {
    id: 'verdantsorrow', name: 'The Verdant Sorrow', title: 'What Grief Grows Into', tex: 'boss-verdantsorrow',
    biome: 'crysglade', hp: 700, damage: 20, speed: 60, xp: 160,
    bestiary: 'A Verdant Echo that bonded a dying grove instead of a person, and would not let it end. It grows walls of vine mid-battle and blooms healing it can no longer feel. Steal the blooms.',
  },
  {
    id: 'wardenshade', name: 'Warden-Shade', title: 'The Ninth Post', tex: 'boss-wardenshade',
    biome: 'ruins', hp: 800, damage: 24, speed: 100, xp: 200,
    bestiary: 'The last commander of the Sunken City, Hollowed at her post three centuries ago. She fights in your own order’s forms — the Null kept her skill and spent everything else.',
  },
  {
    id: 'nullmaw', name: 'Mouth of the Null', title: 'The Absence', tex: 'boss-nullmaw',
    biome: 'nullwastes', hp: 1000, damage: 26, speed: 70, xp: 300,
    bestiary: 'Not the Null itself — its fingertip, pressed through. The arena unmakes itself tile by tile while you fight. Kill it before there is nowhere left to stand.',
  },
];
