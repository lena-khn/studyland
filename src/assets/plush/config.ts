/**
 * Avatar data: every customisation option an avatar can save. The shape is the
 * one stored in profiles and sent over presence, so fields are only ever added
 * (optional), never renamed.
 */

export type HairStyle = 'bob' | 'long' | 'buns' | 'short' | 'curly' | 'pony' | 'braids' | 'puffs' | 'messy' | 'curtain' | 'wavy' | 'hijab';
export type Outfit = 'hoodie' | 'tee' | 'dress' | 'overalls' | 'sweater' | 'cardigan' | 'pajamas' | 'denim' | 'varsity';
export type Bottom = 'auto' | 'pants' | 'shorts' | 'skirt' | 'wide' | 'cargo';
export type ShoeStyle = 'auto' | 'sneakers' | 'boots' | 'maryjanes' | 'slippers' | 'loafers';
export type Hat = 'none' | 'beanie' | 'sunhat' | 'cap' | 'beret' | 'bucket';
export type Glasses = 'none' | 'round' | 'square' | 'heart';
export type Bag = 'none' | 'backpack' | 'tote' | 'satchel';
export type Accessory = 'none' | 'glasses' | 'bow' | 'beanie' | 'headphones' | 'flower' | 'sprout' | 'scarf';
export type Expression = 'smile' | 'grin' | 'calm' | 'wink' | 'joy' | 'shy';
export type EyeStyle = 'lashes' | 'round' | 'sparkle' | 'gentle';

export interface AvatarConfig {
  skin: string;
  hair: HairStyle;
  hairColor: string;
  outfit: Outfit;
  outfitColor: string;
  accessory: Accessory;
  expression: Expression;
  /* Optional layers (older saved avatars simply don't have them). */
  bottom?: Bottom;
  bottomColor?: string;
  shoes?: ShoeStyle;
  shoeColor?: string;
  hat?: Hat;
  hatColor?: string;
  glasses?: Glasses;
  bag?: Bag;
  bagColor?: string;
  /** eye style and colour (older avatars fall back to the default lashes, near-black) */
  eyes?: EyeStyle;
  eyeColor?: string;
}

export const EYE_STYLES: EyeStyle[] = ['lashes', 'round', 'sparkle', 'gentle'];
export const EYE_COLORS = ['#231c22', '#4a3028', '#2f4a6b', '#355c45', '#5a3d6e', '#7a4a2a'];

/*
 * Colour lists are what saved and shared avatars are validated against, so old
 * values are never removed. The *_PICK lists are the calmer set the wardrobe
 * offers today; older colours still render (muted at draw time).
 */
export const SKIN_TONES = ['#ffe3cf', '#f6cfae', '#e4b08a', '#c98e66', '#9c6a4b', '#6f4a35', '#f2d5c0', '#b67c58', '#4f3426'];
export const SKIN_PICK = ['#f2d5c0', '#f6cfae', '#e4b08a', '#c98e66', '#b67c58', '#9c6a4b', '#6f4a35', '#4f3426'];
export const HAIR_COLORS = ['#5b4036', '#2f2626', '#c98b5a', '#f1d28b', '#e98aa9', '#9d86d6', '#7fb3a5', '#8a5a3c', '#e6e0d6', '#2b2422', '#4a3329', '#6b4a35', '#a7764f', '#d6bd8e', '#8c8279', '#b48a8a', '#8e86a8'];
export const HAIR_PICK = ['#2b2422', '#4a3329', '#6b4a35', '#a7764f', '#d6bd8e', '#8c8279', '#b48a8a', '#8e86a8'];
export const OUTFIT_COLORS = ['#f5b9cc', '#b9d8b5', '#d8c9f1', '#ffe5a3', '#bfdff0', '#ffd8c2', '#fffaf3', '#f2a7a0', '#9fb39a', '#aec7d4', '#d8cab0', '#c9c1da', '#e9b9a3', '#7f97ad', '#4b504c', '#f2ede4', '#b98a7a', '#6e7d5c'];
export const OUTFIT_PICK = ['#9fb39a', '#6e7d5c', '#aec7d4', '#7f97ad', '#d8cab0', '#f2ede4', '#c9c1da', '#e9b9a3', '#b98a7a', '#4b504c'];
export const HAIR_STYLES: HairStyle[] = ['short', 'messy', 'curtain', 'bob', 'long', 'wavy', 'curly', 'pony', 'buns', 'braids', 'puffs', 'hijab'];
export const OUTFITS: Outfit[] = ['hoodie', 'tee', 'sweater', 'cardigan', 'denim', 'varsity', 'dress', 'overalls', 'pajamas'];
export const BOTTOMS: Bottom[] = ['auto', 'pants', 'wide', 'cargo', 'shorts', 'skirt'];
export const SHOE_STYLES: ShoeStyle[] = ['auto', 'sneakers', 'loafers', 'boots', 'maryjanes', 'slippers'];
export const HATS: Hat[] = ['none', 'beanie', 'sunhat', 'cap', 'beret', 'bucket'];
export const GLASSES: Glasses[] = ['none', 'round', 'square', 'heart'];
export const BAGS: Bag[] = ['none', 'backpack', 'tote', 'satchel'];
export const BOTTOM_COLORS = ['#8098c0', '#6f86b3', '#b08a6c', '#f5b9cc', '#b9d8b5', '#d8c9f1', '#fffaf3', '#5d6b62', '#4b504c', '#6e6a5a', '#c9b896', '#6d84a0', '#ebe3d3', '#8a6a55'];
export const BOTTOM_PICK = ['#4b504c', '#6e6a5a', '#6d84a0', '#c9b896', '#ebe3d3', '#8a6a55', '#5d6b62'];
export const ACCENT_COLORS = ['#f4735d', '#f7a7bf', '#ffd86b', '#8fd18a', '#9ed8f7', '#c6b3f2', '#fffaf3', '#8a5a3c', '#f3efe7', '#3a3f3c', '#5a3d2e', '#a87b57', '#c9a46a', '#9fb39a', '#7f97ad', '#c7a59b'];
export const ACCENT_PICK = ['#f3efe7', '#3a3f3c', '#5a3d2e', '#a87b57', '#c9a46a', '#9fb39a', '#7f97ad', '#c7a59b'];
export const ACCESSORIES: Accessory[] = ['none', 'glasses', 'bow', 'beanie', 'headphones', 'flower', 'sprout', 'scarf'];
export const EXPRESSIONS: Expression[] = ['smile', 'grin', 'calm', 'wink', 'joy', 'shy'];

/** Older avatars stored glasses/beanie as the single "accessory"; read them as layers. */
export function wornHat(cfg: AvatarConfig): Hat {
  return cfg.hat ?? (cfg.accessory === 'beanie' ? 'beanie' : 'none');
}
export function wornGlasses(cfg: AvatarConfig): Glasses {
  return cfg.glasses ?? (cfg.accessory === 'glasses' ? 'round' : 'none');
}

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: SKIN_TONES[1],
  hair: 'bob',
  hairColor: HAIR_COLORS[0],
  outfit: 'hoodie',
  outfitColor: OUTFIT_COLORS[0],
  accessory: 'none',
  expression: 'smile',
};

/**
 * Body poses. The first group are activities scenes ask for; the moods
 * (happy, proud, relax) are standalone poses for previews, toasts and rewards.
 */
export type Pose =
  | 'stand' | 'sit' | 'study' | 'wave' | 'sleep' | 'walk' | 'read' | 'cheer' | 'eat' | 'wake'
  | 'cook' | 'garden' | 'build' | 'paint' | 'play' | 'type' | 'write' | 'think'
  | 'happy' | 'proud' | 'relax';
export const POSES: Pose[] = ['stand', 'walk', 'wave', 'cheer', 'play', 'read', 'study', 'eat', 'cook', 'garden', 'build', 'paint', 'sit', 'sleep', 'wake'];

/** The named moods of the plush line, mapped to poses (used by the avatar studio preview). */
export const AVATAR_MOODS: Array<{ id: string; label: string; pose: Pose }> = [
  { id: 'waving', label: 'Waving', pose: 'wave' },
  { id: 'happy', label: 'Happy', pose: 'happy' },
  { id: 'proud', label: 'Proud', pose: 'proud' },
  { id: 'walking', label: 'Walking', pose: 'walk' },
  { id: 'excited', label: 'Excited', pose: 'play' },
  { id: 'celebrating', label: 'Celebrating', pose: 'cheer' },
  { id: 'focused', label: 'Focused', pose: 'type' },
  { id: 'reading', label: 'Reading', pose: 'read' },
  { id: 'writing', label: 'Writing', pose: 'write' },
  { id: 'sitting', label: 'Sitting', pose: 'sit' },
  { id: 'relaxed', label: 'Relaxed', pose: 'relax' },
  { id: 'sleepy', label: 'Sleepy', pose: 'sleep' },
];
