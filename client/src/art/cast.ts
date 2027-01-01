import type { DialogueChoice, Expression } from '@viral/engine';

/**
 * How each character looks (presentation only; the scenario schema sets no art
 * beyond each reply's expression, T-031). One appearance drives both the 2D interview portrait and the 3D
 * figure, so a source looks the same everywhere. Placeholder art drawn in code;
 * the team's own art can replace it per character later.
 */

/**
 * Scene and clothing palette (NFR 5): seven colours; skin and hair tones are
 * separate. Ink, cream, paper and the accent match the UI's sepia tokens in
 * style.css, so the room and the pages share one palette.
 */
export const COLORS = {
  ink: '#1d140c',
  cream: '#f4e8c8',
  paper: '#faf1da',
  wood: '#a8734f',
  teal: '#3f8a87',
  brick: '#c2553f',
  navy: '#33456b',
} as const;

/** The one interaction accent (rings, focus, highlights): the UI's --amber. */
export const ACCENT_COLOR = '#d9a441';

export const SKIN = { light: '#f2cda8', medium: '#d9a27a', deep: '#a8714e' } as const;
export const HAIR = { black: '#26232a', brown: '#6b4630', gray: '#a3a09a' } as const;

export type HairStyle = 'short' | 'side' | 'long' | 'bun' | 'bald';
export type Outfit = 'shirt' | 'polo' | 'blazer' | 'uniform' | 'apron';
export type Headwear = 'none' | 'cap' | 'helmet';
export type Accessory = 'none' | 'amulet' | 'necklace' | 'badge' | 'earrings';
export type FacialHair = 'none' | 'mustache' | 'beard';
/** The four expressions (T-031), shared with the scenario schema. */
export type { Expression };

export interface Appearance {
  readonly skin: string;
  readonly hair: string;
  readonly hairStyle: HairStyle;
  readonly outfit: Outfit;
  /** Main clothing colour. */
  readonly clothes: string;
  readonly headwear: Headwear;
  /** Headwear colour, when worn. */
  readonly headwearColor: string;
  readonly glasses: boolean;
  readonly facialHair: FacialHair;
  readonly accessory: Accessory;
}

const base: Appearance = {
  skin: SKIN.medium,
  hair: HAIR.black,
  hairStyle: 'short',
  outfit: 'shirt',
  clothes: COLORS.teal,
  headwear: 'none',
  headwearColor: COLORS.brick,
  glasses: false,
  facialHair: 'none',
  accessory: 'none',
};

/** The characters of the shipped scenarios, by NPC id. */
export const CAST: Readonly<Record<string, Appearance>> = {
  // The desk editor, pictured in the Main Menu's ad (not an NPC).
  editor: {
    ...base,
    hair: HAIR.gray,
    hairStyle: 'side',
    outfit: 'blazer',
    clothes: COLORS.ink,
    glasses: true,
    facialHair: 'mustache',
  },
  // tutorial.json
  npc_mika: {
    ...base,
    skin: SKIN.light,
    hairStyle: 'long',
    hair: HAIR.brown,
    clothes: COLORS.teal,
  },
  npc_dante: {
    ...base,
    skin: SKIN.deep,
    outfit: 'polo',
    clothes: COLORS.brick,
    headwear: 'cap',
    headwearColor: COLORS.navy,
  },
  npc_reyes: {
    ...base,
    hairStyle: 'bun',
    outfit: 'blazer',
    clothes: COLORS.navy,
    glasses: true,
    accessory: 'earrings',
  },
  // mvp.json
  npc_ana: { ...base, hairStyle: 'long', clothes: COLORS.brick, accessory: 'necklace' },
  npc_ramon: {
    ...base,
    skin: SKIN.deep,
    outfit: 'polo',
    clothes: COLORS.navy,
    headwear: 'cap',
    headwearColor: COLORS.brick,
    facialHair: 'mustache',
  },
  // fire_talahiban.json
  npc_oscar: {
    ...base,
    skin: SKIN.light,
    hair: HAIR.gray,
    hairStyle: 'side',
    outfit: 'blazer',
    clothes: COLORS.ink,
    glasses: true,
    facialHair: 'beard',
    accessory: 'amulet',
  },
  npc_berto: {
    ...base,
    skin: SKIN.deep,
    hairStyle: 'bald',
    outfit: 'apron',
    clothes: COLORS.teal,
    facialHair: 'mustache',
  },
  npc_kapitana: {
    ...base,
    skin: SKIN.light,
    hairStyle: 'bun',
    outfit: 'blazer',
    clothes: COLORS.brick,
    accessory: 'earrings',
  },
  npc_nena: {
    ...base,
    skin: SKIN.medium,
    hair: HAIR.gray,
    hairStyle: 'bun',
    outfit: 'apron',
    clothes: COLORS.brick,
    accessory: 'earrings',
  },
  npc_jasmine: {
    ...base,
    hair: HAIR.brown,
    hairStyle: 'short',
    outfit: 'uniform',
    clothes: COLORS.navy,
    headwear: 'helmet',
    headwearColor: COLORS.brick,
    accessory: 'badge',
  },
  // ghost_malinis.json
  npc_manalastas: {
    ...base,
    skin: SKIN.medium,
    hairStyle: 'side',
    outfit: 'blazer',
    clothes: COLORS.navy,
    facialHair: 'mustache',
  },
  npc_isko: {
    ...base,
    skin: SKIN.deep,
    hair: HAIR.gray,
    hairStyle: 'short',
    outfit: 'shirt',
    clothes: COLORS.wood,
    headwear: 'cap',
    headwearColor: COLORS.cream,
  },
  npc_engineer: {
    ...base,
    skin: SKIN.medium,
    outfit: 'polo',
    clothes: COLORS.teal,
    headwear: 'helmet',
    headwearColor: COLORS.cream,
    glasses: true,
  },
  npc_bernardo: {
    ...base,
    skin: SKIN.light,
    hairStyle: 'bald',
    outfit: 'polo',
    clothes: COLORS.brick,
    facialHair: 'beard',
    accessory: 'necklace',
  },
  npc_robles: {
    ...base,
    skin: SKIN.medium,
    hair: HAIR.brown,
    hairStyle: 'bun',
    outfit: 'blazer',
    clothes: COLORS.ink,
    glasses: true,
    accessory: 'badge',
  },
  // putok_sta_elena.json
  npc_glenda: {
    ...base,
    skin: SKIN.medium,
    hair: HAIR.brown,
    hairStyle: 'long',
    clothes: COLORS.brick,
    accessory: 'necklace',
  },
  npc_witness: {
    ...base,
    skin: SKIN.light,
    hairStyle: 'short',
    outfit: 'polo',
    clothes: COLORS.cream,
  },
  npc_castillo: {
    ...base,
    skin: SKIN.medium,
    hair: HAIR.gray,
    hairStyle: 'bun',
    outfit: 'blazer',
    clothes: COLORS.teal,
    glasses: true,
    accessory: 'earrings',
  },
  npc_guard: {
    ...base,
    skin: SKIN.deep,
    outfit: 'uniform',
    clothes: COLORS.ink,
    headwear: 'cap',
    headwearColor: COLORS.ink,
    facialHair: 'mustache',
    accessory: 'badge',
  },
  npc_villanueva: {
    ...base,
    skin: SKIN.medium,
    outfit: 'uniform',
    clothes: COLORS.navy,
    headwear: 'cap',
    headwearColor: COLORS.navy,
    accessory: 'badge',
  },
  // ayuda_bagong_pagasa.json
  npc_bong: {
    ...base,
    skin: SKIN.medium,
    hairStyle: 'short',
    clothes: COLORS.teal,
    headwear: 'cap',
    headwearColor: COLORS.ink,
  },
  npc_carmen: {
    ...base,
    skin: SKIN.light,
    hair: HAIR.brown,
    hairStyle: 'bun',
    outfit: 'apron',
    clothes: COLORS.wood,
    accessory: 'earrings',
  },
  npc_salazar: {
    ...base,
    skin: SKIN.deep,
    hairStyle: 'short',
    outfit: 'uniform',
    clothes: COLORS.brick,
    facialHair: 'mustache',
  },
  npc_pascual: {
    ...base,
    skin: SKIN.medium,
    hair: HAIR.gray,
    hairStyle: 'side',
    outfit: 'polo',
    clothes: COLORS.cream,
    glasses: true,
  },
  npc_rosing: {
    ...base,
    skin: SKIN.deep,
    hair: HAIR.gray,
    hairStyle: 'long',
    clothes: COLORS.navy,
  },
  npc_manalo: {
    ...base,
    skin: SKIN.light,
    hair: HAIR.black,
    hairStyle: 'bun',
    outfit: 'blazer',
    clothes: COLORS.teal,
    glasses: true,
    accessory: 'badge',
  },
  // missing_dorm.json
  npc_dex: {
    ...base,
    skin: SKIN.light,
    hairStyle: 'side',
    clothes: COLORS.ink,
    glasses: true,
  },
  npc_bea: {
    ...base,
    skin: SKIN.medium,
    hair: HAIR.black,
    hairStyle: 'long',
    clothes: COLORS.teal,
    accessory: 'earrings',
  },
  npc_tony: {
    ...base,
    skin: SKIN.deep,
    hair: HAIR.gray,
    hairStyle: 'short',
    outfit: 'polo',
    clothes: COLORS.wood,
    facialHair: 'mustache',
  },
  npc_marissa: {
    ...base,
    skin: SKIN.light,
    hair: HAIR.black,
    hairStyle: 'bun',
    clothes: COLORS.brick,
    accessory: 'necklace',
  },
  npc_cruz: {
    ...base,
    skin: SKIN.medium,
    hairStyle: 'short',
    outfit: 'uniform',
    clothes: COLORS.navy,
    headwear: 'cap',
    headwearColor: COLORS.navy,
    facialHair: 'mustache',
    accessory: 'badge',
  },
  // plastic_rice.json
  npc_jomar: {
    ...base,
    skin: SKIN.medium,
    hairStyle: 'side',
    clothes: COLORS.brick,
    headwear: 'cap',
    headwearColor: COLORS.teal,
    facialHair: 'beard',
  },
  npc_linda: {
    ...base,
    skin: SKIN.medium,
    hair: HAIR.black,
    hairStyle: 'bun',
    outfit: 'apron',
    clothes: COLORS.teal,
  },
  npc_rudy: {
    ...base,
    skin: SKIN.light,
    hair: HAIR.gray,
    hairStyle: 'short',
    outfit: 'apron',
    clothes: COLORS.navy,
    facialHair: 'mustache',
  },
  npc_jenny: {
    ...base,
    skin: SKIN.deep,
    hair: HAIR.brown,
    hairStyle: 'long',
    clothes: COLORS.wood,
    accessory: 'earrings',
  },
  npc_villaflor: {
    ...base,
    skin: SKIN.light,
    hair: HAIR.black,
    hairStyle: 'short',
    outfit: 'blazer',
    clothes: COLORS.paper,
    glasses: true,
    accessory: 'badge',
  },
  // hazing_bagwis.json
  npc_jerome: {
    ...base,
    skin: SKIN.medium,
    hairStyle: 'side',
    clothes: COLORS.brick,
    accessory: 'necklace',
  },
  npc_ivan: {
    ...base,
    skin: SKIN.light,
    hairStyle: 'short',
    outfit: 'polo',
    clothes: COLORS.teal,
    glasses: true,
  },
  npc_neophyte: {
    ...base,
    skin: SKIN.deep,
    hairStyle: 'short',
    clothes: COLORS.ink,
    headwear: 'cap',
    headwearColor: COLORS.ink,
  },
  npc_guevarra: {
    ...base,
    skin: SKIN.light,
    hairStyle: 'side',
    outfit: 'blazer',
    clothes: COLORS.navy,
    facialHair: 'beard',
  },
  npc_santiago: {
    ...base,
    skin: SKIN.medium,
    hair: HAIR.brown,
    hairStyle: 'bun',
    outfit: 'blazer',
    clothes: COLORS.cream,
    accessory: 'badge',
  },
};

const FALLBACK_SKIN = Object.values(SKIN);
const FALLBACK_HAIR = Object.values(HAIR);
const FALLBACK_STYLE: readonly HairStyle[] = ['short', 'side', 'long', 'bun'];
const FALLBACK_OUTFIT: readonly Outfit[] = ['shirt', 'polo', 'blazer'];
const FALLBACK_CLOTHES = [COLORS.teal, COLORS.brick, COLORS.navy, COLORS.wood];

/** The character's look: from the cast, or a stable look picked from the NPC id. */
export function appearanceFor(npcId: string): Appearance {
  const known = CAST[npcId];
  if (known) return known;
  let hash = 0;
  for (const char of npcId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const pick = <T>(list: readonly T[], salt: number): T =>
    list[((hash >>> salt) + salt) % list.length] as T;
  return {
    ...base,
    skin: pick(FALLBACK_SKIN, 0),
    hair: pick(FALLBACK_HAIR, 3),
    hairStyle: pick(FALLBACK_STYLE, 6),
    outfit: pick(FALLBACK_OUTFIT, 9),
    clothes: pick(FALLBACK_CLOTHES, 12),
  };
}

/**
 * The face to show with a reply: the one the scenario sets for it (T-031).
 * Missing means neutral, so old scenarios load and look as authored.
 */
export function expressionAfter(
  choice: Pick<DialogueChoice, 'expression'> | undefined,
): Expression {
  return choice?.expression ?? 'neutral';
}
