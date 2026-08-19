// Palette discipline: every color the game uses is named here.

export const UI = {
  panel: 0x151327,
  panelEdge: 0x3d3a66,
  panelGlow: 0x5fd8c8,
  text: 0xe8e4f0,
  textDim: 0x9a94b8,
  gold: 0xf2c14e,
  danger: 0xe25555,
  glow: 0x5fd8c8,
  stamina: 0x8fd457,
  health: 0xe25555,
  xp: 0xb07ee8,
} as const;

export const RARITY_COLOR: Record<string, number> = {
  common: 0x9a94b8,
  fine: 0x5fd8c8,
  sworn: 0xb07ee8,
  aurethian: 0xf2c14e,
};

export const ORDER_TINT: Record<string, number> = {
  galewarden: 0x5fd8c8,
  emberbinder: 0xf28b4e,
  verdant: 0x8fd457,
  duskweaver: 0xb07ee8,
};

/** Hex number -> css string */
export function css(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}
