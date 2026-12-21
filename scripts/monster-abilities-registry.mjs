/**
 * @file scripts/monster-abilities-registry.mjs
 * Complete Pathfinder 1e Bestiary Appendix 1 CR Table, Creature Types, Size Scaling,
 * 100+ Paizo Universal Monster Rules & 3PP Monster Abilities (Dreamscarred Press,
 * Drop Dead Studios, Green Ronin Advanced Bestiary, Kobold Press, Tome of Horrors),
 * 26+ Templates, Monster Class Advancement (Key/Non-Key), and Bestiary-Calibrated CR Engine.
 */

export const MODULE_ID = "pf1-altsheet-reworked";

// ─── 1. OFFICIAL PAIZO BESTIARY APPENDIX 1: TABLE: MONSTER STATISTICS BY CR ───

export const BESTIARY_CR_TABLE = [
  { cr: 0.125, label: "1/8", xp: 50,      hp: 3,   ac: 11, highAtk: 1,  lowAtk: 0,  highDmg: 2,   lowDmg: 1,   primaryDc: 10, secondaryDc: 8,  goodSave: 2,  poorSave: 0  },
  { cr: 0.166, label: "1/6", xp: 65,      hp: 4,   ac: 11, highAtk: 1,  lowAtk: 0,  highDmg: 2,   lowDmg: 1,   primaryDc: 10, secondaryDc: 8,  goodSave: 2,  poorSave: 0  },
  { cr: 0.25,  label: "1/4", xp: 100,     hp: 6,   ac: 11, highAtk: 1,  lowAtk: 0,  highDmg: 3,   lowDmg: 2,   primaryDc: 10, secondaryDc: 8,  goodSave: 2,  poorSave: 0  },
  { cr: 0.333, label: "1/3", xp: 135,     hp: 8,   ac: 11, highAtk: 1,  lowAtk: 0,  highDmg: 3,   lowDmg: 2,   primaryDc: 11, secondaryDc: 8,  goodSave: 3,  poorSave: 0  },
  { cr: 0.5,   label: "1/2", xp: 200,     hp: 10,  ac: 11, highAtk: 1,  lowAtk: 0,  highDmg: 4,   lowDmg: 3,   primaryDc: 11, secondaryDc: 8,  goodSave: 3,  poorSave: 0  },
  { cr: 1,     label: "1",   xp: 400,     hp: 15,  ac: 12, highAtk: 2,  lowAtk: 1,  highDmg: 7,   lowDmg: 5,   primaryDc: 12, secondaryDc: 9,  goodSave: 4,  poorSave: 1  },
  { cr: 2,     label: "2",   xp: 600,     hp: 20,  ac: 14, highAtk: 4,  lowAtk: 3,  highDmg: 10,  lowDmg: 7,   primaryDc: 13, secondaryDc: 9,  goodSave: 5,  poorSave: 1  },
  { cr: 3,     label: "3",   xp: 800,     hp: 30,  ac: 15, highAtk: 6,  lowAtk: 4,  highDmg: 13,  lowDmg: 9,   primaryDc: 14, secondaryDc: 10, goodSave: 6,  poorSave: 2  },
  { cr: 4,     label: "4",   xp: 1200,    hp: 40,  ac: 17, highAtk: 8,  lowAtk: 6,  highDmg: 16,  lowDmg: 12,  primaryDc: 15, secondaryDc: 10, goodSave: 7,  poorSave: 3  },
  { cr: 5,     label: "5",   xp: 1600,    hp: 55,  ac: 18, highAtk: 10, lowAtk: 7,  highDmg: 20,  lowDmg: 15,  primaryDc: 15, secondaryDc: 11, goodSave: 8,  poorSave: 4  },
  { cr: 6,     label: "6",   xp: 2400,    hp: 70,  ac: 19, highAtk: 12, lowAtk: 8,  highDmg: 25,  lowDmg: 18,  primaryDc: 16, secondaryDc: 11, goodSave: 9,  poorSave: 5  },
  { cr: 7,     label: "7",   xp: 3200,    hp: 85,  ac: 20, highAtk: 13, lowAtk: 10, highDmg: 30,  lowDmg: 22,  primaryDc: 17, secondaryDc: 12, goodSave: 10, poorSave: 6  },
  { cr: 8,     label: "8",   xp: 4800,    hp: 100, ac: 21, highAtk: 15, lowAtk: 11, highDmg: 35,  lowDmg: 26,  primaryDc: 18, secondaryDc: 12, goodSave: 11, poorSave: 7  },
  { cr: 9,     label: "9",   xp: 6400,    hp: 115, ac: 23, highAtk: 17, lowAtk: 12, highDmg: 40,  lowDmg: 30,  primaryDc: 18, secondaryDc: 13, goodSave: 12, poorSave: 8  },
  { cr: 10,    label: "10",  xp: 9600,    hp: 130, ac: 24, highAtk: 18, lowAtk: 13, highDmg: 45,  lowDmg: 33,  primaryDc: 19, secondaryDc: 13, goodSave: 13, poorSave: 9  },
  { cr: 11,    label: "11",  xp: 12800,   hp: 145, ac: 25, highAtk: 19, lowAtk: 14, highDmg: 50,  lowDmg: 37,  primaryDc: 20, secondaryDc: 14, goodSave: 14, poorSave: 10 },
  { cr: 12,    label: "12",  xp: 19200,   hp: 160, ac: 27, highAtk: 21, lowAtk: 15, highDmg: 55,  lowDmg: 41,  primaryDc: 21, secondaryDc: 15, goodSave: 15, poorSave: 11 },
  { cr: 13,    label: "13",  xp: 25600,   hp: 180, ac: 28, highAtk: 22, lowAtk: 16, highDmg: 60,  lowDmg: 45,  primaryDc: 21, secondaryDc: 15, goodSave: 16, poorSave: 12 },
  { cr: 14,    label: "14",  xp: 38400,   hp: 200, ac: 29, highAtk: 23, lowAtk: 17, highDmg: 65,  lowDmg: 48,  primaryDc: 22, secondaryDc: 16, goodSave: 17, poorSave: 12 },
  { cr: 15,    label: "15",  xp: 51200,   hp: 220, ac: 30, highAtk: 24, lowAtk: 18, highDmg: 70,  lowDmg: 52,  primaryDc: 23, secondaryDc: 16, goodSave: 18, poorSave: 13 },
  { cr: 16,    label: "16",  xp: 76800,   hp: 240, ac: 31, highAtk: 26, lowAtk: 19, highDmg: 80,  lowDmg: 60,  primaryDc: 24, secondaryDc: 17, goodSave: 19, poorSave: 14 },
  { cr: 17,    label: "17",  xp: 102400,  hp: 270, ac: 32, highAtk: 27, lowAtk: 20, highDmg: 90,  lowDmg: 67,  primaryDc: 24, secondaryDc: 18, goodSave: 20, poorSave: 15 },
  { cr: 18,    label: "18",  xp: 153600,  hp: 300, ac: 33, highAtk: 28, lowAtk: 21, highDmg: 100, lowDmg: 75,  primaryDc: 25, secondaryDc: 18, goodSave: 20, poorSave: 16 },
  { cr: 19,    label: "19",  xp: 204800,  hp: 330, ac: 34, highAtk: 29, lowAtk: 22, highDmg: 110, lowDmg: 82,  primaryDc: 26, secondaryDc: 19, goodSave: 21, poorSave: 16 },
  { cr: 20,    label: "20",  xp: 307200,  hp: 370, ac: 36, highAtk: 30, lowAtk: 23, highDmg: 120, lowDmg: 90,  primaryDc: 27, secondaryDc: 20, goodSave: 22, poorSave: 17 },
  { cr: 21,    label: "21",  xp: 409600,  hp: 400, ac: 37, highAtk: 31, lowAtk: 24, highDmg: 130, lowDmg: 98,  primaryDc: 28, secondaryDc: 21, goodSave: 23, poorSave: 18 },
  { cr: 22,    label: "22",  xp: 614400,  hp: 440, ac: 39, highAtk: 32, lowAtk: 25, highDmg: 140, lowDmg: 105, primaryDc: 28, secondaryDc: 21, goodSave: 23, poorSave: 18 },
  { cr: 23,    label: "23",  xp: 819200,  hp: 480, ac: 40, highAtk: 33, lowAtk: 26, highDmg: 150, lowDmg: 112, primaryDc: 29, secondaryDc: 22, goodSave: 24, poorSave: 19 },
  { cr: 24,    label: "24",  xp: 1228800, hp: 520, ac: 41, highAtk: 35, lowAtk: 27, highDmg: 165, lowDmg: 124, primaryDc: 30, secondaryDc: 23, goodSave: 25, poorSave: 20 },
  { cr: 25,    label: "25",  xp: 1638400, hp: 560, ac: 42, highAtk: 36, lowAtk: 28, highDmg: 180, lowDmg: 135, primaryDc: 31, secondaryDc: 24, goodSave: 26, poorSave: 20 },
  { cr: 26,    label: "26",  xp: 2457600, hp: 600, ac: 43, highAtk: 37, lowAtk: 29, highDmg: 195, lowDmg: 146, primaryDc: 31, secondaryDc: 25, goodSave: 27, poorSave: 21 },
  { cr: 27,    label: "27",  xp: 3276800, hp: 630, ac: 44, highAtk: 38, lowAtk: 30, highDmg: 210, lowDmg: 158, primaryDc: 32, secondaryDc: 26, goodSave: 28, poorSave: 22 },
  { cr: 28,    label: "28",  xp: 4915200, hp: 660, ac: 45, highAtk: 39, lowAtk: 30, highDmg: 220, lowDmg: 165, primaryDc: 33, secondaryDc: 27, goodSave: 29, poorSave: 23 },
  { cr: 29,    label: "29",  xp: 6553600, hp: 690, ac: 46, highAtk: 40, lowAtk: 31, highDmg: 230, lowDmg: 172, primaryDc: 33, secondaryDc: 27, goodSave: 29, poorSave: 23 },
  { cr: 30,    label: "30",  xp: 9830400, hp: 720, ac: 47, highAtk: 41, lowAtk: 32, highDmg: 240, lowDmg: 180, primaryDc: 34, secondaryDc: 28, goodSave: 30, poorSave: 24 }
];

export function getCrBenchmark(cr) {
  const target = Number(cr ?? 1);
  let best = BESTIARY_CR_TABLE[5]; // CR 1
  let minDiff = Infinity;
  for (const row of BESTIARY_CR_TABLE) {
    const diff = Math.abs(row.cr - target);
    if (diff < minDiff) {
      minDiff = diff;
      best = row;
    }
  }
  return best;
}

export function snapToOfficialCr(rawCr) {
  const n = Number(rawCr ?? 1);
  if (n <= 0.145) return BESTIARY_CR_TABLE[0];
  if (n <= 0.20) return BESTIARY_CR_TABLE[1];
  if (n <= 0.29) return BESTIARY_CR_TABLE[2];
  if (n <= 0.41) return BESTIARY_CR_TABLE[3];
  if (n <= 0.74) return BESTIARY_CR_TABLE[4];
  const clamped = Math.max(1, Math.min(30, Math.round(n)));
  return BESTIARY_CR_TABLE.find(r => r.cr === clamped) || BESTIARY_CR_TABLE[5];
}

export function formatCrLabel(cr) {
  const n = Number(cr);
  if (Math.abs(n - 0.125) < 0.01) return "1/8";
  if (Math.abs(n - 0.166) < 0.015) return "1/6";
  if (Math.abs(n - 0.25) < 0.01) return "1/4";
  if (Math.abs(n - 0.333) < 0.02) return "1/3";
  if (Math.abs(n - 0.5) < 0.01) return "1/2";
  return String(Math.round(n));
}

// ─── 2. OFFICIAL PF1E CREATURE TYPES & SUBTYPES ─────────────────────────────

export const CREATURE_TYPES = {
  aberration: {
    id: "aberration", label: "Aberration", hd: 8, bab: "med",
    goodSaves: { fort: false, ref: false, will: true },
    skillsPerHd: 4, knowledge: "kdu", darkvision: 60,
    traits: "Darkvision 60 ft. Proficient with natural weapons and simple weapons."
  },
  animal: {
    id: "animal", label: "Animal", hd: 8, bab: "med",
    goodSaves: { fort: true, ref: true, will: false },
    skillsPerHd: 2, knowledge: "kna", lowLight: true,
    traits: "Low-light vision. Intelligence score of 1 or 2. Proficient with natural weapons only."
  },
  construct: {
    id: "construct", label: "Construct", hd: 10, bab: "high",
    goodSaves: { fort: false, ref: false, will: false },
    skillsPerHd: 2, knowledge: "kar", darkvision: 60, lowLight: true,
    noCon: true, constructBonusHp: true,
    traits: "No Constitution score; bonus HP by size; immune to mind-affecting, bleed, disease, death effects, necromancy, paralysis, poison, sleep, stun, and nonlethal damage. Darkvision 60 ft, low-light vision."
  },
  dragon: {
    id: "dragon", label: "Dragon", hd: 12, bab: "high",
    goodSaves: { fort: true, ref: true, will: true },
    skillsPerHd: 6, knowledge: "kar", darkvision: 60, lowLight: true,
    traits: "Darkvision 60 ft, low-light vision. Immune to magic sleep and paralysis effects."
  },
  fey: {
    id: "fey", label: "Fey", hd: 6, bab: "low",
    goodSaves: { fort: false, ref: true, will: true },
    skillsPerHd: 6, knowledge: "kna", lowLight: true,
    traits: "Low-light vision. Proficient with all simple weapons and any weapons mentioned in entry."
  },
  humanoid: {
    id: "humanoid", label: "Humanoid", hd: 8, bab: "med",
    goodSaves: { fort: false, ref: true, will: false },
    skillsPerHd: 2, knowledge: "klo",
    replacesFirstHdWithClass: true,
    traits: "Proficient with all simple weapons. Humanoids with 1 racial HD replace it with their first class level."
  },
  magicalBeast: {
    id: "magicalBeast", label: "Magical Beast", hd: 10, bab: "high",
    goodSaves: { fort: true, ref: true, will: false },
    skillsPerHd: 2, knowledge: "kar", darkvision: 60, lowLight: true,
    traits: "Darkvision 60 ft, low-light vision. Proficient with natural weapons only."
  },
  monstrousHumanoid: {
    id: "monstrousHumanoid", label: "Monstrous Humanoid", hd: 10, bab: "high",
    goodSaves: { fort: false, ref: true, will: true },
    skillsPerHd: 4, knowledge: "kna", darkvision: 60,
    traits: "Darkvision 60 ft. Proficient with all simple weapons and any weapons mentioned in entry."
  },
  ooze: {
    id: "ooze", label: "Ooze", hd: 8, bab: "med",
    goodSaves: { fort: false, ref: false, will: false },
    skillsPerHd: 2, knowledge: "kdu", blindsight: 60, mindlessDefault: true,
    traits: "Mindless (immune to mind-affecting effects). Blind with Blindsight 60 ft. Immune to gaze, visual effects, illusions, poison, sleep, paralysis, polymorph, stun, critical hits, and flanking."
  },
  outsider: {
    id: "outsider", label: "Outsider", hd: 10, bab: "high",
    goodSaves: { fort: true, ref: true, will: true }, // typically any 2; Will+Fort/Ref default
    skillsPerHd: 6, knowledge: "kpl", darkvision: 60,
    traits: "Darkvision 60 ft. Proficient with all simple and martial weapons. Cannot be raised or resurrected (unless Native subtype)."
  },
  plant: {
    id: "plant", label: "Plant", hd: 8, bab: "med",
    goodSaves: { fort: true, ref: false, will: false },
    skillsPerHd: 2, knowledge: "kna", lowLight: true,
    traits: "Low-light vision. Immune to all mind-affecting effects, paralysis, poison, polymorph, sleep, and stunning."
  },
  undead: {
    id: "undead", label: "Undead", hd: 8, bab: "med",
    goodSaves: { fort: false, ref: false, will: true },
    skillsPerHd: 4, knowledge: "kre", darkvision: 60,
    noCon: true, usesChaForHp: true,
    traits: "No Constitution score; uses Charisma modifier for bonus HP and Fortitude saves. Darkvision 60 ft. Immune to bleed, death effects, disease, mind-affecting, paralysis, poison, sleep, stun, nonlethal damage, ability drain, energy drain."
  },
  vermin: {
    id: "vermin", label: "Vermin", hd: 8, bab: "med",
    goodSaves: { fort: true, ref: false, will: false },
    skillsPerHd: 2, knowledge: "kna", darkvision: 60, mindlessDefault: true,
    traits: "Mindless (no Int score, immune to mind-affecting effects). Darkvision 60 ft."
  }
};

export const PF1E_SUBTYPES = [
  "Air", "Angel", "Aquatic", "Archon", "Augmented", "Azata", "Chaotic", "Clockwork",
  "Cold", "Daemon", "Demon", "Devil", "Earth", "Elemental", "Evil", "Extraplanar",
  "Fire", "Giant", "Goblinoid", "Good", "Incorporeal", "Inevitable", "Kami", "Lawful",
  "Leshy", "Mythic", "Native", "Oni", "Orc", "Protean", "Psionic", "Qlippoth",
  "Reptilian", "Robot", "Shapechanger", "Swarm", "Water"
];

// ─── 3. SIZE TABLE (MODIFIERS, REACH, TOKEN DIMENSIONS, NATURAL DICE) ────────

export const SIZE_DATA = {
  fine: { id: "fine", label: "Fine",       acMod: 8,  cmbMod: -8, flyMod: 8,  stealthMod: 16, space: 0.5, reach: 0,  tokenDim: 0.5, constructHp: 0,  dieShift: -4 },
  dim:  { id: "dim",  label: "Diminutive", acMod: 4,  cmbMod: -4, flyMod: 6,  stealthMod: 12, space: 1,   reach: 0,  tokenDim: 0.5, constructHp: 0,  dieShift: -3 },
  tiny: { id: "tiny", label: "Tiny",       acMod: 2,  cmbMod: -2, flyMod: 4,  stealthMod: 8,  space: 2.5, reach: 0,  tokenDim: 0.5, constructHp: 0,  dieShift: -2 },
  sm:   { id: "sm",   label: "Small",      acMod: 1,  cmbMod: -1, flyMod: 2,  stealthMod: 4,  space: 5,   reach: 5,  tokenDim: 1,   constructHp: 10, dieShift: -1 },
  med:  { id: "med",  label: "Medium",     acMod: 0,  cmbMod: 0,  flyMod: 0,  stealthMod: 0,  space: 5,   reach: 5,  tokenDim: 1,   constructHp: 20, dieShift: 0  },
  lg:   { id: "lg",   label: "Large",      acMod: -1, cmbMod: 1,  flyMod: -2, stealthMod: -4, space: 10,  reach: 10, tokenDim: 2,   constructHp: 30, dieShift: 1  },
  huge: { id: "huge", label: "Huge",       acMod: -2, cmbMod: 2,  flyMod: -4, stealthMod: -8, space: 15,  reach: 15, tokenDim: 3,   constructHp: 40, dieShift: 2  },
  grg:  { id: "grg",  label: "Gargantuan", acMod: -4, cmbMod: 4,  flyMod: -6, stealthMod: -12, space: 20, reach: 20, tokenDim: 4,   constructHp: 60, dieShift: 3  },
  col:  { id: "col",  label: "Colossal",   acMod: -8, cmbMod: 8,  flyMod: -8, stealthMod: -16, space: 30, reach: 30, tokenDim: 6,   constructHp: 80, dieShift: 4  }
};

export const SIZE_ORDER = ["fine", "dim", "tiny", "sm", "med", "lg", "huge", "grg", "col"];

const DIE_LADDER = ["1", "1d2", "1d3", "1d4", "1d6", "1d8", "2d6", "2d8", "4d6", "4d8", "6d8", "8d8"];

export function scaleNaturalDieBySize(medDie, sizeId) {
  const baseIdx = DIE_LADDER.indexOf(medDie);
  if (baseIdx === -1) return medDie;
  const shift = SIZE_DATA[sizeId]?.dieShift || 0;
  const targetIdx = Math.max(0, Math.min(DIE_LADDER.length - 1, baseIdx + shift));
  return DIE_LADDER[targetIdx];
}

export function averageDiceFormula(formula) {
  if (!formula) return 0;
  const str = String(formula).replace(/\s+/g, "");
  let total = 0;
  const tokens = str.match(/[+-]?[^+-]+/g) || [];
  for (const tok of tokens) {
    const sign = tok.startsWith("-") ? -1 : 1;
    const clean = tok.replace(/^[+-]/, "");
    const m = clean.match(/^(\d*)d(\d+)$/i);
    if (m) {
      const cnt = Number(m[1] || 1);
      const faces = Number(m[2] || 6);
      total += sign * cnt * ((faces + 1) / 2);
    } else {
      const n = Number(clean);
      if (Number.isFinite(n)) total += sign * n;
    }
  }
  return Math.max(0, total);
}

export const NATURAL_ATTACK_PRESETS = [
  { id: "bite",     name: "Bite",      medDie: "1d6", count: 1, primary: true,  dmgType: "B/P/S", strMult: 1.0, img: "icons/creatures/abilities/fang-tooth-blood-red.webp" },
  { id: "claw",     name: "Claw",      medDie: "1d4", count: 2, primary: true,  dmgType: "B/S",   strMult: 1.0, img: "icons/creatures/claws/claw-talons-yellow-red.webp" },
  { id: "slam",     name: "Slam",      medDie: "1d6", count: 1, primary: true,  dmgType: "B",     strMult: 1.0, img: "icons/skills/melee/unarmed-punch-fist.webp" },
  { id: "gore",     name: "Gore",      medDie: "1d6", count: 1, primary: true,  dmgType: "P",     strMult: 1.0, img: "icons/creatures/abilities/horns-antlers-brown.webp" },
  { id: "sting",    name: "Sting",     medDie: "1d4", count: 1, primary: true,  dmgType: "P",     strMult: 1.0, img: "icons/creatures/abilities/stinger-poison-green.webp" },
  { id: "talon",    name: "Talon",     medDie: "1d4", count: 2, primary: true,  dmgType: "S",     strMult: 1.0, img: "icons/creatures/claws/claw-curved-jagged-gray.webp" },
  { id: "tail",     name: "Tail Slap", medDie: "1d6", count: 1, primary: false, dmgType: "B",     strMult: 0.5, img: "icons/creatures/abilities/tail-swipe-green.webp" },
  { id: "wing",     name: "Wing",      medDie: "1d4", count: 2, primary: false, dmgType: "B",     strMult: 0.5, img: "icons/creatures/abilities/wing-batlike-purple-blue.webp" },
  { id: "hoof",     name: "Hoof",      medDie: "1d4", count: 2, primary: false, dmgType: "B",     strMult: 0.5, img: "icons/creatures/abilities/paw-print-tan.webp" },
  { id: "tentacle", name: "Tentacle",  medDie: "1d4", count: 2, primary: false, dmgType: "B",     strMult: 0.5, img: "icons/creatures/tentacles/tentacles-suctioncups-pink.webp" },
  { id: "pincer",   name: "Pincer",    medDie: "1d6", count: 2, primary: false, dmgType: "B",     strMult: 0.5, img: "icons/creatures/claws/pincer-crab-red.webp" },
  { id: "sword",    name: "Manufactured Weapon", medDie: "1d8", count: 1, primary: true, dmgType: "S", strMult: 1.0, isWeapon: true, img: "icons/weapons/swords/sword-broad-steel-grey.webp" },
  { id: "bow",      name: "Ranged Attack / Bow", medDie: "1d8", count: 1, primary: true, dmgType: "P", strMult: 0, isRanged: true, isWeapon: true, img: "icons/weapons/bows/shortbow-recurve-brown.webp" },
  { id: "touch",    name: "Incorporeal / Energy Touch", medDie: "1d6", count: 1, primary: true, dmgType: "Negative", strMult: 0, isTouch: true, img: "icons/magic/death/hand-withered-gray.webp" }
];

// ─── 4. MASSIVE PAIZO UMR + 3PP MONSTER ABILITIES LIBRARY (100+ ENTRIES) ────
// Each ability has an explicit balanced CR cost (`crCost`) calibrated against
// Paizo Bestiary entries so combining abilities sums cleanly into total CR.

export const MONSTER_ABILITY_CATEGORIES = [
  { id: "all",          label: "All Categories" },
  { id: "special_attack", label: "⚔️ Special Attacks" },
  { id: "defense",      label: "🛡️ Defenses & Immunities" },
  { id: "senses",       label: "👁️ Senses & Detection" },
  { id: "movement",     label: "🪽 Movement & Mobility" },
  { id: "aura_magic",   label: "✨ Auras & Magic / SLAs" },
  { id: "3pp_psionics", label: "🧠 3PP: Psionics (DSP)" },
  { id: "3pp_spheres",  label: "🔮 3PP: Spheres (DDS)" },
  { id: "3pp_martial",  label: "🥋 3PP: Path of War (DSP)" },
  { id: "3pp_exotic",   label: "🌑 3PP: Exotic / Adv. Bestiary / Kobold" }
];

export const MONSTER_ABILITIES_LIBRARY = [
  // ── PAIZO SPECIAL ATTACKS ──
  { id: "pounce", name: "Pounce", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.75, bonusDprMult: 0.2,
    summary: "Make a full attack at the end of a charge.",
    description: "When a creature with this special attack makes a charge, it can make a full attack (including rake attacks if the creature also has the rake ability)." },
  { id: "grab", name: "Grab", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.35,
    summary: "Free grapple attempt (+4 racial CMB) on hit with natural attack.",
    description: "If a creature with this special attack hits with the indicated attack, it deals normal damage and attempts to start a grapple as a free action without provoking an attack of opportunity (+4 racial bonus on grapple checks)." },
  { id: "constrict", name: "Constrict", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.5, bonusDprFlat: 6,
    summary: "Deals automatic crushing damage on every successful grapple check.",
    description: "A creature with this special attack can crush an opponent, dealing bludgeoning damage equal to its primary natural attack + 1-1/2 Str modifier when it makes a successful grapple check." },
  { id: "swallow_whole", name: "Swallow Whole", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.75, bonusDprFlat: 8,
    summary: "Swallow a grappled foe smaller than the monster; deals ongoing bludgeoning/acid damage.",
    description: "If a creature with this special attack begins its turn with an opponent grappled in its mouth, it can attempt a new combat maneuver check to swallow the foe, dealing ongoing bludgeoning and acid damage each round until the creature cuts its way free." },
  { id: "rake", name: "Rake", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.5, bonusDprFlat: 7,
    summary: "Two bonus claw attacks against a grappled foe (or on a pounce).",
    description: "A creature with this special attack gains two additional claw attacks against a grappled foe at its full attack bonus. These attacks are also available at the end of a charge if the creature has Pounce." },
  { id: "rend", name: "Rend", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.5, bonusDprFlat: 8,
    summary: "Deals extra tearing damage when two claw attacks hit the same target.",
    description: "If a creature hits with two or more claw attacks against the same opponent in one round, it latches onto the opponent's body and tears the flesh, dealing extra damage equal to a claw attack + 1-1/2 Str modifier." },
  { id: "trample", name: "Trample", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.4, saveDcAbility: "str",
    summary: "Full-round overrun through smaller foes for automatic damage (Ref half).",
    description: "As a full-round action, the creature can move up to twice its speed and literally run over any opponents at least one size category smaller than itself. Targets take slam/hoof damage + 1-1/2 Str (Reflex DC 10 + 1/2 HD + Str mod for half)." },
  { id: "trip", name: "Trip", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.25,
    summary: "Free trip combat maneuver attempt on a successful hit.",
    description: "A creature with the trip special attack can attempt to trip its opponent as a free action without provoking an attack of opportunity if it hits with the specified attack." },
  { id: "powerful_charge", name: "Powerful Charge", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.35, bonusDprFlat: 5,
    summary: "Deals doubled dice + 1.5× Str on a charge attack.",
    description: "When a creature with this special attack makes a charge, its primary attack deals extra damage (typically double base dice plus 1-1/2 times Strength modifier)." },
  { id: "breath_weapon", name: "Breath Weapon (Cone / Line)", category: "special_attack", source: "Paizo UMR", abilityType: "su", crCost: 1.0, saveDcAbility: "con", bonusDprPerHd: 3.5,
    summary: "Area elemental blast (1d6 per HD, Ref half, usable every 1d4 rounds).",
    description: "Usable once every 1d4 rounds as a standard action in a 30–60 ft cone or 60–120 ft line. Deals 1d6 elemental damage per Hit Die (Reflex DC 10 + 1/2 HD + Con mod for half)." },
  { id: "gaze_attack", name: "Gaze Attack (30 ft)", category: "special_attack", source: "Paizo UMR", abilityType: "su", crCost: 1.0, saveDcAbility: "cha",
    summary: "Passive 30 ft gaze inflicting fear, paralysis, or petrification (Will/Fort negates).",
    description: "All opponents within 30 feet must make a saving throw (DC 10 + 1/2 HD + Cha mod) at the start of their turn or suffer the gaze effect (such as paralysis, fear, or petrification). The monster can also actively focus its gaze as a standard action." },
  { id: "poison", name: "Poison (Injury / Contact)", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.5, saveDcAbility: "con",
    summary: "Primary attack delivers venom dealing ability damage (1/rd for 6 rds, Fort negates).",
    description: "Attack—injury; save Fort DC (10 + 1/2 HD + Con mod); frequency 1/round for 6 rounds; effect 1d2–1d4 Str/Dex/Con damage; cure 1 or 2 consecutive saves." },
  { id: "disease", name: "Disease (Supernatural / Filth)", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.35, saveDcAbility: "con",
    summary: "Bite or claw inflicts virulent disease on failed Fortitude save.",
    description: "Attack—injury; save Fort DC (10 + 1/2 HD + Con mod); onset 1d3 days; frequency 1/day; effect 1d3 Str/Con damage; cure 2 consecutive saves." },
  { id: "paralysis", name: "Paralysis", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.85, saveDcAbility: "con",
    summary: "Hit paralyzes target for 1d4+1 rounds (Fort negates).",
    description: "This special attack renders the victim immobile for 1d4+1 rounds (Fortitude DC 10 + 1/2 HD + Con/Cha mod negates). Paralyzed creatures cannot move, speak, or take physical actions and are helpless." },
  { id: "petrification", name: "Petrification", category: "special_attack", source: "Paizo UMR", abilityType: "su", crCost: 1.25, saveDcAbility: "con",
    summary: "Turns target permanently to stone on failed Fortitude save.",
    description: "Target must succeed on a Fortitude save (DC 10 + 1/2 HD + Con/Cha mod) or be permanently turned to stone (as flesh to stone)." },
  { id: "energy_drain", name: "Energy Drain", category: "special_attack", source: "Paizo UMR", abilityType: "su", crCost: 1.25, saveDcAbility: "cha",
    summary: "Natural attack bestows 1–2 negative levels and heals the monster 5 HP per level.",
    description: "This attack saps a living opponent's vital energy and happens automatically when a melee or ranged attack hits, bestowing 1 (or 2 at high CR) negative levels (Fort DC 10 + 1/2 HD + Cha mod to remove after 24 hours). The monster gains 5 temporary HP per negative level." },
  { id: "ability_drain", name: "Ability Damage / Drain", category: "special_attack", source: "Paizo UMR", abilityType: "su", crCost: 0.75, saveDcAbility: "cha",
    summary: "Attack inflicts 1d4 ability damage or permanent drain (Fort negates).",
    description: "Successful hits deal 1d4 points of ability damage or drain (Strength, Constitution, Wisdom, or Charisma; Fortitude DC 10 + 1/2 HD + Cha mod negates)." },
  { id: "bleed", name: "Bleed (1d6)", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.25, bonusDprFlat: 3.5,
    summary: "Wounds continue bleeding for 1d6 damage per round until healed.",
    description: "A creature with this ability causes wounds that continue to bleed, dealing 1d6 damage each round at the start of the affected creature's turn until stopped by a DC 15 Heal check (DC 150 in D200) or magical healing." },
  { id: "blood_drain", name: "Blood Drain", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.5,
    summary: "Deals 1d2 Con damage at the end of each turn while maintaining a grapple.",
    description: "The creature drains blood from a grappled target at the end of its turn, dealing 1d2 points of Constitution damage and healing itself 5 hit points." },
  { id: "burn", name: "Burn (1d6–2d6 Fire)", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.4, saveDcAbility: "con", bonusDprFlat: 4,
    summary: "Melee hits deal bonus fire damage and ignite targets (Ref negates).",
    description: "A creature with the burn special attack deals fire damage in addition to damage dealt on a successful hit in melee. Those affected must succeed on a Reflex save (DC 10 + 1/2 HD + Con mod) or catch fire for 1d4 rounds." },
  { id: "engulf", name: "Engulf", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.75, saveDcAbility: "str",
    summary: "Envelops smaller foes as a standard action; trapped targets are pinned and take ongoing damage.",
    description: "The creature can flow over or wrap around opponents as a standard action. Victims must succeed on a Reflex save (DC 10 + 1/2 HD + Str mod) or be engulfed, pinned, in danger of suffocating, and subject to automatic damage each round." },
  { id: "web", name: "Web (+Ranged Touch)", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.4, saveDcAbility: "con",
    summary: "Throws sticky webs up to 50 ft as a ranged touch attack to entangle foes.",
    description: "Creatures with the web ability can use webs to support themselves and up to one additional creature of the same size, and can throw a web up to 8 times per day as a ranged touch attack (range 50 ft) that entangles targets." },
  { id: "whirlwind", name: "Whirlwind / Vortex", category: "special_attack", source: "Paizo UMR", abilityType: "su", crCost: 0.75, saveDcAbility: "str",
    summary: "Transforms into a swirling cyclone that sweeps up and batters foes.",
    description: "The creature can transform into a whirlwind for 1 round per 2 HD. Creatures caught in its path take slam damage and must make a Reflex save (DC 10 + 1/2 HD + Str mod) or be picked up and held suspended inside." },
  { id: "death_throes", name: "Death Throes (Explosive Demise)", category: "special_attack", source: "Paizo UMR", abilityType: "su", crCost: 0.4, saveDcAbility: "con",
    summary: "Explodes on death in a 20–30 ft burst for 1d6/HD damage (Ref half).",
    description: "When killed, the creature detonates in a burst of fire, acid, negative energy, or shrapnel dealing 1d6 damage per HD to all creatures within 30 feet (Reflex DC 10 + 1/2 HD + Con mod for half)." },
  { id: "sneak_attack", name: "Sneak Attack (+2d6 / scaling)", category: "special_attack", source: "Bestiary", abilityType: "ex", crCost: 0.6, bonusDprPerHd: 1.75,
    summary: "Deals extra precision damage (1d6 per 2 HD) when flanking or denying Dex to AC.",
    description: "The creature deals additional precision damage equal to 1d6 per 2 Hit Dice whenever its target is denied its Dexterity bonus to AC or when the creature flanks its target." },
  { id: "pull_push", name: "Pull / Push (5–10 ft)", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.25,
    summary: "Free combat maneuver to drag or knock back hit opponents.",
    description: "On a successful hit with its primary attack, the creature may attempt a free combat maneuver check without provoking attacks of opportunity to pull or push the target 5 to 10 feet." },
  { id: "rock_throwing", name: "Rock Throwing & Rock Catching", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.4,
    summary: "Hurls boulders (2d6+1.5×Str, 120 ft increment) and catches incoming projectiles.",
    description: "The creature gains a +1 racial bonus on attack rolls when throwing rocks (range increment 120 ft, damage 2× slam base + 1-1/2 Str) and can catch incoming boulders once per round with a Reflex save." },
  { id: "ferocity", name: "Ferocity", category: "special_attack", source: "Paizo UMR", abilityType: "ex", crCost: 0.35,
    summary: "Remains conscious and continues fighting even while below 0 HP.",
    description: "A creature with ferocity remains conscious and can continue fighting even if its hit point total is below 0. It is still staggered and loses 1 HP (10 HP in D200) each round until dead." },
  { id: "curse", name: "Curse (Bestow Curse on Hit)", category: "special_attack", source: "Paizo UMR", abilityType: "su", crCost: 0.6, saveDcAbility: "cha",
    summary: "Inflicts a lasting curse (-4 penalties or -6 ability) on a failed Will save.",
    description: "Creatures struck by the monster's special attack must succeed on a Will save (DC 10 + 1/2 HD + Cha mod) or suffer a debilitating curse requiring remove curse to lift." },
  { id: "trampling_stomp", name: "Awesome Blow", category: "special_attack", source: "Bestiary", abilityType: "ex", crCost: 0.35,
    summary: "Standard action strike sends smaller foes flying 10 ft and knocks them prone.",
    description: "As a standard action, the creature can perform a combat maneuver with a -4 penalty to send a smaller opponent flying 10 feet and knocking them prone, dealing additional collision damage." },
  { id: "swallow_magic", name: "Spell Siphon / Dispel Strike", category: "special_attack", source: "Bestiary", abilityType: "su", crCost: 0.75,
    summary: "Attacks attempt a targeted dispel magic against active buffs on the target.",
    description: "Once per round on a successful melee hit, the creature automatically attempts a targeted dispel magic (CL = HD) against the highest-level spell active on the target." },

  // ── PAIZO DEFENSES & IMMUNITIES ──
  { id: "dr_5", name: "Damage Reduction 5 / Material or Magic", category: "defense", source: "Paizo UMR", abilityType: "su", crCost: 0.35, drBonus: 5,
    summary: "Ignores the first 5 points of weapon damage (50 in D200) unless bypassed.",
    description: "The creature ignores the first 5 points of damage from each physical attack unless bypassed by its designated material, alignment, or weapon type." },
  { id: "dr_10", name: "Damage Reduction 10 / Material or Alignment", category: "defense", source: "Paizo UMR", abilityType: "su", crCost: 0.7, drBonus: 10,
    summary: "Ignores the first 10 points of weapon damage (100 in D200) unless bypassed.",
    description: "The creature ignores the first 10 points of damage from each physical attack unless bypassed by its designated material or alignment (such as cold iron, silver, adamantine, or good)." },
  { id: "dr_15_epic", name: "Damage Reduction 15 / Epic or Dual-Bypass", category: "defense", source: "Paizo UMR", abilityType: "su", crCost: 1.1, drBonus: 15,
    summary: "Ignores the first 15 points of weapon damage (150 in D200) unless bypassed.",
    description: "High-tier resilience ignoring 15 points of physical damage unless bypassed by epic or dual-aligned/material weapons." },
  { id: "sr_standard", name: "Spell Resistance (CR + 11)", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 0.65, grantsSr: true,
    summary: "Casters must beat SR (11 + CR) on a caster level check to affect the monster.",
    description: "The creature possesses Spell Resistance equal to 11 + its Challenge Rating (scaled appropriately in D200 mode). Spellcasters must succeed on a caster level check to affect it with SR: Yes spells." },
  { id: "fast_healing_5", name: "Fast Healing 5", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 0.5, fastHealing: 5,
    summary: "Automatically recovers 5 HP (50 in D200) at the start of every turn.",
    description: "A creature with fast healing regains 5 hit points (50 in D200) at the start of each of its turns while alive." },
  { id: "fast_healing_10", name: "Fast Healing 10", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 0.9, fastHealing: 10,
    summary: "Automatically recovers 10 HP (100 in D200) at the start of every turn.",
    description: "A creature with fast healing regains 10 hit points (100 in D200) at the start of each of its turns while alive." },
  { id: "regeneration_5", name: "Regeneration 5 (Fire / Acid / Good)", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 1.0, regen: 5,
    summary: "Heals 5 HP/rd and cannot die while regeneration functions (halted 1 rd by weakness).",
    description: "The creature heals 5 HP (50 in D200) every round and cannot die from HP damage while its regeneration is active. Dealing damage of its bypass type (typically fire, acid, or good) suppresses regeneration for 1 round." },
  { id: "regeneration_10", name: "Regeneration 10 (Mythic / High-Tier)", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 1.5, regen: 10,
    summary: "Heals 10 HP/rd (100 in D200) and cannot die while regeneration functions.",
    description: "Massive regenerative power healing 10 HP (100 in D200) per round and regrowing severed limbs. Only suppressed for 1 round by its specific bypass damage type." },
  { id: "incorporeal", name: "Incorporeal", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 1.25,
    summary: "Immune to nonmagical attacks; half damage from magic weapons; deflection AC = Cha mod.",
    description: "An incorporeal creature has no physical body. It is immune to nonmagical attack forms, takes only 50% damage from magic weapons and spells (except force effects and ghost touch), passes through solid objects, and adds its Charisma modifier as a deflection bonus to AC." },
  { id: "amorphous", name: "Amorphous", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 0.5,
    summary: "Immune to precision damage (sneak attack) and critical hits; cannot be flanked.",
    description: "The creature's body is malleable and shapeless. It is immune to precision damage (like sneak attacks) and critical hits, and it cannot be flanked." },
  { id: "swarm_traits", name: "Swarm Traits", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 1.0,
    summary: "Automatic swarm damage + distraction; immune to single-target spells & weapon damage (dim/fine).",
    description: "A swarm automatically deals swarm damage to any creature whose space it occupies and forces a Fortitude save against Distraction (nauseated 1 round). Swarms take 50% more damage from area effects and are immune or resistant to weapon damage." },
  { id: "magic_immunity", name: "Immunity to Magic (Golem-Style)", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 1.5,
    summary: "Completely immune to any spell or SLA that allows Spell Resistance.",
    description: "The creature is immune to any spell or spell-like ability that allows spell resistance, with 1–2 specific elemental spells acting as exceptions that slow, haste, or heal it." },
  { id: "energy_imm_single", name: "Energy Immunity (Single Element)", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 0.35,
    summary: "Complete immunity to one energy type (Fire, Cold, Acid, Electricity, or Sonic).",
    description: "The creature takes no damage from one chosen energy type (Fire, Cold, Acid, Electricity, or Sonic)." },
  { id: "energy_res_10", name: "Energy Resistance 10 (2–3 Elements)", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 0.35,
    summary: "Reduces damage from 2–3 energy types by 10 (100 in D200).",
    description: "The creature ignores the first 10 points of energy damage (100 in D200) per attack from two or three chosen energy types." },
  { id: "channel_resistance", name: "Channel Resistance (+4)", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 0.25,
    summary: "Adds +4 (+40 in D200) bonus on saves against channeled positive energy.",
    description: "An undead creature with channel resistance adds +4 (+40 in D200) to Will saves made to resist the effects of channel energy and Turn Undead." },
  { id: "split", name: "Split (Ooze / Slime)", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: 0.6,
    summary: "Slashing/piercing/electricity splits the monster into two identical half-HP copies.",
    description: "When struck by slashing or piercing weapons (or electricity), the creature splits into two identical creatures, each with half of the original's current hit points (minimum 10 HP to split)." },
  { id: "fortification_50", name: "Moderate Fortification (50% Crit Immunity)", category: "defense", source: "Bestiary", abilityType: "ex", crCost: 0.4,
    summary: "50% chance to negate critical hits and sneak attacks.",
    description: "Whenever a critical hit or sneak attack is scored against the creature, there is a 50% chance that the critical hit or sneak attack is negated and damage is instead rolled normally." },
  { id: "evasion_monster", name: "Evasion / Improved Evasion", category: "defense", source: "Bestiary", abilityType: "ex", crCost: 0.35,
    summary: "Takes zero damage on successful Reflex saves against area effects.",
    description: "If exposed to any effect that normally allows a Reflex saving throw for half damage, the creature takes no damage with a successful saving throw." },
  { id: "spell_turning_hide", name: "Reflective Carapace / Spell Turning", category: "defense", source: "Bestiary", abilityType: "su", crCost: 1.0,
    summary: "Reflects rays, lines, and targeted spells back at the caster.",
    description: "The creature's crystalline or runed shell deflects rays, lines, cones, and magic missile spells, with a 30% chance to reflect them back at the caster." },
  { id: "rejuvenation", name: "Rejuvenation / Phylactery", category: "defense", source: "Paizo UMR", abilityType: "su", crCost: 0.5,
    summary: "Reforms in 2d4 days unless its tether, phylactery, or curse is destroyed.",
    description: "Destroying the creature's body does not permanently slay it; it restores itself in 2d4 days unless its specific weakness, phylactery, or unfinished business is resolved." },
  { id: "vulnerability", name: "Elemental Vulnerability (-CR Flaw)", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: -0.35,
    summary: "Takes +50% damage from one energy type (reduces CR budget slightly).",
    description: "A creature with a vulnerability takes half again as much damage (+50%) from a specific energy type (typically Fire or Cold), regardless of whether a saving throw is allowed." },
  { id: "light_sensitivity", name: "Light Sensitivity / Blindness (-CR Flaw)", category: "defense", source: "Paizo UMR", abilityType: "ex", crCost: -0.25,
    summary: "Dazzled or blinded in bright sunlight (reduces CR budget slightly).",
    description: "Abrupt exposure to bright light blinds the creature for 1 round; on subsequent rounds, it is dazzled as long as it remains in the affected area." },

  // ── PAIZO SENSES & DETECTION ──
  { id: "blindsight_60", name: "Blindsight 60 ft", category: "senses", source: "Paizo UMR", abilityType: "ex", crCost: 0.4, senseKey: "blindsight", senseVal: 60,
    summary: "Pinpoints all creatures within 60 ft without relying on sight; ignores invisibility.",
    description: "Using nonvisual senses such as echolocation or acute vibration sensitivity, the creature perceives everything within 60 feet without needing to make Perception checks, negating invisibility, darkness, and concealment." },
  { id: "blindsense_30", name: "Blindsense 30 ft", category: "senses", source: "Paizo UMR", abilityType: "ex", crCost: 0.2, senseKey: "blindsense", senseVal: 30,
    summary: "Notices exact square of creatures within 30 ft (still subject to concealment).",
    description: "The creature notices and locates creatures within 30 feet without needing to see them, though invisible or obscured foes still retain total concealment." },
  { id: "tremorsense_60", name: "Tremorsense 60 ft", category: "senses", source: "Paizo UMR", abilityType: "ex", crCost: 0.25, senseKey: "tremorsense", senseVal: 60,
    summary: "Automatically pinpoints anything touching the ground within 60 ft.",
    description: "A creature with tremorsense is sensitive to vibrations in the ground and can automatically pinpoint the location of anything that is in contact with the ground within 60 feet." },
  { id: "lifesense_60", name: "Lifesense 60 ft", category: "senses", source: "Paizo UMR", abilityType: "su", crCost: 0.3,
    summary: "Senses living creatures within 60 ft as though using blindsight.",
    description: "The creature notices and locates living creatures within 60 feet, just as if it possessed the blindsight ability." },
  { id: "true_seeing", name: "Constant True Seeing", category: "senses", source: "Bestiary", abilityType: "su", crCost: 0.5,
    summary: "Continuously sees through illusions, blur, displacement, invisibility, and polymorph.",
    description: "The creature continuously sees all things as they actually are within 120 feet, penetrating darkness, invisibility, blur, mirror image, and polymorph effects." },
  { id: "see_in_darkness", name: "See in Darkness", category: "senses", source: "Paizo UMR", abilityType: "su", crCost: 0.2,
    summary: "Sees perfectly in darkness of any kind, including deeper darkness.",
    description: "The creature can see perfectly in darkness of any kind, including that created by deeper darkness spells." },
  { id: "scent", name: "Scent", category: "senses", source: "Paizo UMR", abilityType: "ex", crCost: 0.15,
    summary: "Detects approaching enemies and sniffs out hidden foes within 30 ft.",
    description: "The creature detects approaching enemies, sniffs out hidden foes within 30 feet, and tracks by sense of smell." },
  { id: "all_around_vision", name: "All-Around Vision", category: "senses", source: "Paizo UMR", abilityType: "ex", crCost: 0.3,
    summary: "Cannot be flanked and gains +4 racial bonus on Perception checks.",
    description: "The creature sees in all directions at once, granting a +4 (+40 in D200) racial bonus on Perception checks and making it immune to flanking." },
  { id: "telepathy_100", name: "Telepathy 100 ft", category: "senses", source: "Paizo UMR", abilityType: "su", crCost: 0.2,
    summary: "Communicates silently with any creature within 100 ft that has a language.",
    description: "The creature can mentally communicate with any other creature within 100 feet that has a language." },

  // ── PAIZO MOVEMENT & MOBILITY ──
  { id: "flight_good", name: "Flight (60 ft, Good)", category: "movement", source: "Paizo UMR", abilityType: "ex", crCost: 0.5, speedKey: "fly", speedVal: 60,
    summary: "Full aerial mobility (60 ft, Good maneuverability).",
    description: "The creature has a fly speed of 60 feet with good maneuverability, enabling aerial strafing and vertical positioning." },
  { id: "burrow_30", name: "Burrow (30 ft)", category: "movement", source: "Paizo UMR", abilityType: "ex", crCost: 0.35, speedKey: "burrow", speedVal: 30,
    summary: "Tunnels through dirt, clay, and loose stone at 30 ft.",
    description: "The creature can tunnel through dirt, sand, and loose earth at 30 feet per round, enabling ambush attacks from below." },
  { id: "earth_glide", name: "Earth Glide", category: "movement", source: "Paizo UMR", abilityType: "ex", crCost: 0.6,
    summary: "Passes effortlessly through solid stone and earth without leaving a tunnel.",
    description: "The creature can glide through any sort of natural earth or stone as easily as a fish swims through water, leaving no tunnel or trace behind." },
  { id: "amphibious", name: "Amphibious & Swim 40 ft", category: "movement", source: "Paizo UMR", abilityType: "ex", crCost: 0.2, speedKey: "swim", speedVal: 40,
    summary: "Breathes both air and water effortlessly; 40 ft swim speed.",
    description: "Creatures with this special quality are aquatic, but can survive indefinitely on land as well as underwater." },
  { id: "spider_climb", name: "Constant Spider Climb (30 ft)", category: "movement", source: "Paizo UMR", abilityType: "ex", crCost: 0.2, speedKey: "climb", speedVal: 30,
    summary: "Walks effortlessly across vertical walls and ceilings without checks.",
    description: "The creature can climb sheer surfaces and ceilings at its climb speed without needing to make Climb checks." },
  { id: "freedom_of_movement", name: "Constant Freedom of Movement", category: "movement", source: "Bestiary", abilityType: "su", crCost: 0.65,
    summary: "Immune to grapple, paralysis, slow, web, and difficult terrain.",
    description: "The creature benefits continuously from freedom of movement, allowing it to move and attack normally even under magical impediments or grapple attempts." },
  { id: "change_shape", name: "Change Shape (Polymorph)", category: "movement", source: "Paizo UMR", abilityType: "su", crCost: 0.35,
    summary: "Assumes the form of a humanoid or specific beast at will.",
    description: "As a standard action, the creature can assume the appearance of a specific creature or type of creature (as alter self or beast shape)." },
  { id: "jet_sprint", name: "Sprint / Jet (×4 Move)", category: "movement", source: "Paizo UMR", abilityType: "ex", crCost: 0.2,
    summary: "Once per hour/round can move at 4×–10× base speed in a straight line.",
    description: "The creature can burst forward in a straight line at 4× its normal speed as a full-round action without provoking attacks of opportunity." },

  // ── PAIZO AURAS, MAGIC & SLAs ──
  { id: "frightful_presence", name: "Frightful Presence (60–180 ft)", category: "aura_magic", source: "Paizo UMR", abilityType: "ex", crCost: 0.6, saveDcAbility: "cha",
    summary: "Charging/attacking shakes or panics creatures of equal or lower HD (Will negates).",
    description: "Triggered when the monster attacks, charges, or flies overhead. Opponents within range with HD ≤ the monster's HD must succeed on a Will save (DC 10 + 1/2 HD + Cha mod) or become shaken (or frightened if ≤ 4 HD) for 5d6 rounds." },
  { id: "stench", name: "Stench Aura (30 ft)", category: "aura_magic", source: "Paizo UMR", abilityType: "ex", crCost: 0.4, saveDcAbility: "con",
    summary: "Foul odor sickens nearby living creatures for 10 rounds (Fort negates).",
    description: "Living creatures within 30 feet must succeed on a Fortitude save (DC 10 + 1/2 HD + Con mod) or be sickened for 10 rounds." },
  { id: "fear_aura", name: "Fear Aura (30 ft)", category: "aura_magic", source: "Paizo UMR", abilityType: "su", crCost: 0.65, saveDcAbility: "cha",
    summary: "Continuous aura causes creatures within 30 ft to panic as the fear spell.",
    description: "Creatures within 30 feet must succeed on a Will save (DC 10 + 1/2 HD + Cha mod) or be affected as though by a fear spell (panicked for 1d4 rounds, shaken on success)." },
  { id: "aura_of_menace", name: "Aura of Menace (20 ft)", category: "aura_magic", source: "Bestiary", abilityType: "su", crCost: 0.5, saveDcAbility: "cha",
    summary: "Hostile foes within 20 ft take -2 (-20 in D200) on attacks, AC, and saves until they hit.",
    description: "A righteous or dreadful aura surrounds the creature. Hostile creatures within 20 feet must make a Will save (DC 10 + 1/2 HD + Cha mod) or take a -2 (-20 in D200) penalty on attacks, AC, and saves for 24 hours or until they hit the creature." },
  { id: "unnatural_aura", name: "Elemental / Damaging Aura (10–20 ft)", category: "aura_magic", source: "Bestiary", abilityType: "su", crCost: 0.55, bonusDprFlat: 7,
    summary: "Creatures starting their turn adjacent take 2d6 elemental or negative energy damage.",
    description: "Intense heat, cold, lightning, or necrotic radiation deals 2d6 energy damage at the start of each turn to any creature within 10 feet." },
  { id: "sla_minor", name: "Minor Spell-Like Abilities (Utility / Low-Lvl)", category: "aura_magic", source: "Paizo UMR", abilityType: "sp", crCost: 0.5, saveDcAbility: "cha",
    summary: "At-will cantrips & 3/day level 1–2 SLAs (e.g., darkness, invisibility, blur).",
    description: "Grants thematic utility and skirmish spell-like abilities (CL = HD, Cha-based DCs), such as at-will detect magic/darkness and 3/day invisibility, mirror image, or scorching ray." },
  { id: "sla_major", name: "Major Spell-Like Abilities (Outsider Suite)", category: "aura_magic", source: "Paizo UMR", abilityType: "sp", crCost: 1.5, saveDcAbility: "cha", bonusDprPerHd: 2.0,
    summary: "At-will Greater Teleport, Dispel Magic + 3/day high-level combat SLAs.",
    description: "Full Outsider-tier SLA package (CL = HD): at-will greater teleport (self), greater dispel magic, telekinesis; 3/day cone of cold/fireball/hold monster; 1/day blasphemy/holy word or dominate monster." },
  { id: "summon_allies", name: "Summon Allies (1/day, 35–50%)", category: "aura_magic", source: "Paizo UMR", abilityType: "sp", crCost: 0.5,
    summary: "Once per day attempts to summon 1–2 lesser allies or 1 identical ally.",
    description: "Once per day as a standard action, the creature can attempt to summon allies of its kind (35%–50% success chance; summoned creatures cannot summon further allies)." },
  { id: "truespeech", name: "Truespeech (Constant Tongues)", category: "aura_magic", source: "Paizo UMR", abilityType: "su", crCost: 0.1,
    summary: "Speaks with any creature that has a language.",
    description: "The creature can speak with any creature that has a language, as though using a permanent tongues spell." },
  { id: "innate_caster", name: "Innate Racial Spellcasting (Full Caster)", category: "aura_magic", source: "Bestiary", abilityType: "sp", crCost: 2.0, saveDcAbility: "cha", bonusDprPerHd: 3.0,
    summary: "Casts spells as a Sorcerer, Cleric, or Wizard of level equal to its CR/HD.",
    description: "The creature casts spells as a full spellcaster (typically Sorcerer or Cleric) with caster level equal to its Hit Dice or CR, dramatically increasing tactical versatility and offensive output." },

  // ── 3PP: DREAMSCARRED PRESS (ULTIMATE PSIONICS / PSIONIC BESTIARY) ──
  { id: "dsp_psionic_manifesting", name: "Psionic Manifesting (Psion / Wilder)", category: "3pp_psionics", source: "Dreamscarred Press (Psionics)", abilityType: "su", crCost: 1.75, is3pp: true, saveDcAbility: "int", bonusDprPerHd: 2.5,
    summary: "Manifests psionic powers with a Power Point pool (ML = HD).",
    description: "The creature manifests psionic powers as a Psion or Wilder of manifester level equal to its HD, spending Power Points to augment direct damage, telekinesis, and mental domination." },
  { id: "dsp_psi_like", name: "Psi-Like Abilities (Auto-Augmented)", category: "3pp_psionics", source: "Dreamscarred Press (Psionics)", abilityType: "sp", crCost: 1.0, is3pp: true, saveDcAbility: "cha", bonusDprPerHd: 1.5,
    summary: "3/day auto-augmented psi-like powers (Mind Thrust, Energy Ray, Dimension Slide).",
    description: "Grants psi-like abilities automatically augmented to the creature's manifester level (ML = HD), such as 3/day Mind Thrust, Ego Whip, Force Screen, and Dimension Slide." },
  { id: "dsp_power_resistance", name: "Power Resistance (CR + 11)", category: "3pp_psionics", source: "Dreamscarred Press (Psionics)", abilityType: "ex", crCost: 0.65, is3pp: true, grantsSr: true,
    summary: "Resists psionic powers (and spells under Psionics-Magic Transparency) at 11 + CR.",
    description: "Grants Power Resistance equal to 11 + CR (functioning identically to Spell Resistance under standard Psionics-Magic Transparency)." },
  { id: "dsp_thoughtsense", name: "Thoughtsense 60 ft", category: "3pp_psionics", source: "Dreamscarred Press (Psionics)", abilityType: "su", crCost: 0.35, is3pp: true,
    summary: "Detects and pinpoints all thinking minds (Int ≥ 1) within 60 ft through walls.",
    description: "The creature automatically detects and locates conscious minds within 60 feet as blindsight, even through thin barriers and invisibility (cannot detect mindless creatures)." },
  { id: "dsp_schism", name: "Split Mind / Schism (Extra Mental Action)", category: "3pp_psionics", source: "Dreamscarred Press (Psionics)", abilityType: "su", crCost: 1.25, is3pp: true,
    summary: "Second independent mind takes a bonus standard mental/psi action each round.",
    description: "The creature's consciousness splits in two, allowing it to take one additional standard action per round exclusively for manifesting psionic powers or using mental/psi-like abilities (at ML - 6)." },
  { id: "dsp_psychic_crush", name: "Psychic Crush / Mind-Shatter", category: "3pp_psionics", source: "Dreamscarred Press (Psionics)", abilityType: "su", crCost: 1.0, is3pp: true, saveDcAbility: "cha",
    summary: "Crushes target's psyche (Will negates or staggered/dazed + heavy psychic damage).",
    description: "As a standard action (recharge 1d4 rounds), focuses lethal telepathic force on a creature within 60 ft, dealing 1d8/HD psychic damage and dazing for 1 round (Will DC 10 + 1/2 HD + Cha mod for half damage and no daze)." },
  { id: "dsp_ectoplasmic_armor", name: "Ectoplasmic Carapace (+4 Armor & DR)", category: "3pp_psionics", source: "Dreamscarred Press (Psionics)", abilityType: "su", crCost: 0.5, is3pp: true, acBonus: 4,
    summary: "Hardened astral ectoplasm grants +4 armor AC (+40 in D200) and resists touch attacks.",
    description: "Encases the creature in shimmering astral ectoplasm, providing a +4 armor bonus to AC (+40 in D200) that also applies against incorporeal touch attacks." },
  { id: "dsp_temporal_accel", name: "Temporal Acceleration (1/encounter)", category: "3pp_psionics", source: "Dreamscarred Press (Psionics)", abilityType: "su", crCost: 1.0, is3pp: true,
    summary: "Swift action stops time for 1 apparent round to reposition or buff.",
    description: "Once per encounter as a swift action, the creature accelerates its personal time frame, gaining 1 apparent round of free movement, healing, or buffing (cannot directly damage others during the acceleration)." },
  { id: "dsp_neural_disruption", name: "Neural Disruption Field (30 ft)", category: "3pp_psionics", source: "Dreamscarred Press (Psionics)", abilityType: "su", crCost: 0.65, is3pp: true, saveDcAbility: "int",
    summary: "Forces concentration checks on casters/manifesters within 30 ft and inflicts confusion.",
    description: "Radiates psychic static within 30 ft; casters and manifesters must succeed on a Concentration check (DC 15 + spell level) or lose their action, and enemies failing a Will save are confused for 1 round." },

  // ── 3PP: DROP DEAD STUDIOS (SPHERES OF POWER & SPHERES OF MIGHT) ──
  { id: "dds_destruction_blast", name: "Spheres: Destructive Blast (At-Will)", category: "3pp_spheres", source: "Drop Dead Studios (Spheres of Power)", abilityType: "sp", crCost: 0.85, is3pp: true, saveDcAbility: "cha", bonusDprPerHd: 2.5,
    summary: "At-will ranged touch energy blast (1d6 per 2 HD, spend spell point for 1d6/HD + rider).",
    description: "Draws on the Destruction Sphere to hurl at-will ranged touch blasts (1d6 per 2 HD, or 1d6 per HD by spending a Spell Point) with blast type riders like Searing, Frost, or Force." },
  { id: "dds_warp_blink", name: "Spheres: Warp Teleportation (At-Will)", category: "3pp_spheres", source: "Drop Dead Studios (Spheres of Power)", abilityType: "sp", crCost: 0.75, is3pp: true,
    summary: "Move-action tactical teleport (30–60 ft) across the battlefield.",
    description: "Uses the Warp Sphere to teleport up to Close range (25 ft + 5 ft/2 HD) as a move or standard action, effortlessly bypassing front lines, walls of force, and grapples." },
  { id: "dds_protection_aegis", name: "Spheres: Protection Aegis & Ward", category: "3pp_spheres", source: "Drop Dead Studios (Spheres of Power)", abilityType: "su", crCost: 0.6, is3pp: true, acBonus: 3,
    summary: "Generates a shimmering magical ward granting +3 deflection AC and temp HP.",
    description: "Maintains a Protection Sphere aegis granting +3 deflection AC (+30 in D200) and a refreshing barrier of temporary HP equal to 2 × HD." },
  { id: "dds_death_reanimate", name: "Spheres: Death Ghost Strike & Reanimate", category: "3pp_spheres", source: "Drop Dead Studios (Spheres of Power)", abilityType: "sp", crCost: 0.85, is3pp: true, saveDcAbility: "cha",
    summary: "Inflicts fatigue/exhaustion/bleed at range and raises fallen foes mid-combat.",
    description: "Channels Death Sphere Ghost Strikes (Fort negates exhaustion or drain) and can reanimate a freshly slain creature as a temporary undead minion as a standard action." },
  { id: "dds_time_haste", name: "Spheres: Time Sphere (Haste / Slow)", category: "3pp_spheres", source: "Drop Dead Studios (Spheres of Power)", abilityType: "sp", crCost: 0.8, is3pp: true, saveDcAbility: "int",
    summary: "Grants self Haste or inflicts Slow on enemies within Close range.",
    description: "Manipulates localized time to grant itself an extra attack and +30 ft speed (Altered Time: Haste) or slow targets (Will negates)." },
  { id: "dds_guardian_patrol", name: "Spheres of Might: Guardian Patrol & Delayed Damage", category: "3pp_spheres", source: "Drop Dead Studios (Spheres of Might)", abilityType: "ex", crCost: 0.6, is3pp: true,
    summary: "Expands threatened area by +10 ft and delays incoming damage into a pool.",
    description: "Sets up a Guardian Patrol expanding reach by +10 ft to intercept foes moving past it, and absorbs up to 3 × HD damage into a Delayed Damage Pool." },
  { id: "dds_berserker_brutality", name: "Spheres of Might: Berserker Brutal Strike", category: "3pp_spheres", source: "Drop Dead Studios (Spheres of Might)", abilityType: "ex", crCost: 0.65, is3pp: true, bonusDprPerHd: 1.5,
    summary: "Special attack action adds +2×HD bonus damage and batters/shatters armor.",
    description: "Expends martial focus for a Brutal Strike adding +2 damage per HD (+20/HD in D200) and inflicting the Battered condition (-2 CMD, no AoOs)." },
  { id: "dds_brute_shove", name: "Spheres of Might: Brute Shove & Smash", category: "3pp_spheres", source: "Drop Dead Studios (Spheres of Might)", abilityType: "ex", crCost: 0.45, is3pp: true,
    summary: "Moving past or striking enemies automatically batters and bull-rushes them.",
    description: "Can shove adjacent foes as part of movement or attacks, dealing Str mod bludgeoning damage and slamming them into terrain or allies." },

  // ── 3PP: DREAMSCARRED PRESS (PATH OF WAR MARTIAL INITIATOR) ──
  { id: "pow_martial_initiator", name: "Path of War: Martial Initiator (Strikes & Stances)", category: "3pp_martial", source: "Dreamscarred Press (Path of War)", abilityType: "ex", crCost: 1.0, is3pp: true, bonusDprPerHd: 2.0,
    summary: "Initiates martial strikes (+2d6 to +8d6 bonus dmg), boosts, and combat stances.",
    description: "Possesses an Initiator Level equal to its HD, preparing 4–6 maneuvers (Strikes, Boosts, Counters) and an active Stance from disciplines such as Thrashing Dragon, Primal Fury, or Iron Tortoise." },
  { id: "pow_counter_parry", name: "Path of War: Martial Counter (Parry / Deflect)", category: "3pp_martial", source: "Dreamscarred Press (Path of War)", abilityType: "ex", crCost: 0.55, is3pp: true,
    summary: "Immediate action opposed attack roll to negate an incoming strike or spell.",
    description: "Once per round as an immediate action (until recovered), makes an opposed attack roll or save to completely negate an incoming melee/ranged attack and optionally riposte." },
  { id: "pow_primal_fury_charge", name: "Path of War: Primal Fury Momentum", category: "3pp_martial", source: "Dreamscarred Press (Path of War)", abilityType: "ex", crCost: 0.6, is3pp: true, bonusDprFlat: 10,
    summary: "Ignores difficult terrain on charges and adds +2d6–+4d6 bleed/rend damage.",
    description: "Channels Primal Fury discipline to charge across difficult terrain, ignore AC penalties on charge, and deal bonus visceral damage." },
  { id: "pow_scarlet_execution", name: "Path of War: Scarlet Throne Sensei Strike", category: "3pp_martial", source: "Dreamscarred Press (Path of War)", abilityType: "ex", crCost: 0.65, is3pp: true,
    summary: "Bypasses all DR and hardness on a single focused strike; ignores concealment.",
    description: "Executes a precision martial strike that bypasses all Damage Reduction and object Hardness while targeting flat-footed AC or ignoring miss chance." },

  // ── 3PP: EXOTIC / ADVANCED BESTIARY / KOBOLD PRESS / TOME OF HORRORS ──
  { id: "3pp_void_aura", name: "Void Aura (Entropy & Silence)", category: "3pp_exotic", source: "Kobold Press (Tome of Beasts)", abilityType: "su", crCost: 0.85, is3pp: true, saveDcAbility: "cha",
    summary: "20 ft aura dampens light, halves healing, and inflicts cold/void damage.",
    description: "An unnatural vacuum surrounds the creature within 20 ft. Magical healing inside the aura is halved, light levels drop by one step, and creatures starting their turn within take 2d6 void damage (Fort half)." },
  { id: "3pp_chrono_slip", name: "Chrono-Slip (Reaction Teleport)", category: "3pp_exotic", source: "Kobold Press (Tome of Beasts)", abilityType: "su", crCost: 0.75, is3pp: true,
    summary: "1/round immediate action shifts 15 ft out of an attack or area spell.",
    description: "Once per round when targeted by an attack or area effect, the creature flickers slightly out of time, imposing a 50% miss chance or teleporting 15 feet immediately after the attack resolves." },
  { id: "3pp_blood_frenzy", name: "Blood Frenzy (Rage vs Wounded)", category: "3pp_exotic", source: "Green Ronin (Advanced Bestiary)", abilityType: "ex", crCost: 0.5, is3pp: true, bonusDprFlat: 6,
    summary: "Enters frenzy (+4 Str, +4 Con, extra attack, -2 AC) when smelling blood or wounded.",
    description: "When the creature takes damage or strikes a bleeding/wounded target, it flies into a relentless frenzy gaining +4 Str (+40 in D200), +4 Con (+40 in D200), and one extra primary attack at -2 AC." },
  { id: "3pp_soul_siphon", name: "Soul Siphon (Kill Empowerment)", category: "3pp_exotic", source: "Green Ronin (Advanced Bestiary)", abilityType: "su", crCost: 0.75, is3pp: true, saveDcAbility: "cha",
    summary: "Absorbs departing essence on a kill or crit to heal 25% HP and gain Haste.",
    description: "Whenever a living creature dies within 30 feet (or suffers a critical hit from the monster), the monster siphons its vitality, healing 2d8 + HD HP and gaining Haste for 3 rounds." },
  { id: "3pp_gravity_well", name: "Gravity Well (Pull & Ground Fliers)", category: "3pp_exotic", source: "Kobold Press (Creature Codex)", abilityType: "su", crCost: 0.8, is3pp: true, saveDcAbility: "con",
    summary: "30 ft gravitational pulse drags creatures inward and slams flying foes to the ground.",
    description: "As a standard action (recharge 1d4 rounds), emits a crushing gravity wave in a 30 ft radius. Targets must succeed on a Fortitude save (DC 10 + 1/2 HD + Con mod) or be pulled 20 ft closer, knocked prone, and stripped of flight for 1 round." },
  { id: "3pp_adaptive_carapace", name: "Adaptive Carapace (Reactive Resistance)", category: "3pp_exotic", source: "Green Ronin (Advanced Bestiary)", abilityType: "ex", crCost: 0.85, is3pp: true,
    summary: "After taking energy or weapon damage, gains Immunity/Resistance to that type until next turn.",
    description: "Whenever the creature takes energy damage (fire, cold, acid, electricity, sonic), its biology adapts instantly, granting Energy Resistance 20 (200 in D200) against that energy type until it adapts to a different element." },
  { id: "3pp_corrosive_blood", name: "Corrosive / Molten Blood Splash", category: "3pp_exotic", source: "Frog God Games (Tome of Horrors)", abilityType: "ex", crCost: 0.5, is3pp: true, saveDcAbility: "con",
    summary: "Slashing or piercing hits spray adjacent attackers with acid/fire (Ref half) and damage weapons.",
    description: "Whenever the creature takes slashing or piercing damage, pressurized caustic blood sprays all creatures within 5 feet for 1d6+2 acid/fire damage (Reflex half). Non-magical weapons risk corrosion." },
  { id: "3pp_phase_shift", name: "Phase Shift (Ethereal Ambush)", category: "3pp_exotic", source: "Frog God Games (Tome of Horrors)", abilityType: "su", crCost: 1.0, is3pp: true,
    summary: "Shifts between Material and Ethereal planes as a free/move action to ambush.",
    description: "The creature can shift from the Ethereal Plane to the Material Plane as a free action to attack, and shift back as a move action, requiring readied actions or force/ghost-touch attacks to pin down." },
  { id: "3pp_arcane_absorption", name: "Arcane Absorption (Spell Eater)", category: "3pp_exotic", source: "Green Ronin (Advanced Bestiary)", abilityType: "su", crCost: 1.1, is3pp: true,
    summary: "Spells blocked by SR or immunity heal the creature and supercharge its next attack.",
    description: "Whenever a spell fails to penetrate the creature's Spell Resistance or is negated by its immunity, the monster heals 5 HP per spell level (50 in D200) and gains +1d6 force damage per spell level on its next hit." },
  { id: "3pp_hive_mind", name: "Hive Mind Coordination (+2 Init/Atk/AC)", category: "3pp_exotic", source: "Kobold Press (Tome of Beasts)", abilityType: "ex", crCost: 0.45, is3pp: true,
    summary: "Shared telepathic awareness grants immunity to flat-footed and flanking when near allies.",
    description: "While within 100 ft of at least one other member of its hive, the creature cannot be flanked, is never caught flat-footed, and gains a +2 (+20 in D200) morale bonus on attack rolls and initiative." },
  { id: "3pp_shadow_blend", name: "Shadow Blend (Total Concealment in Dim Light)", category: "3pp_exotic", source: "Green Ronin (Advanced Bestiary)", abilityType: "su", crCost: 0.65, is3pp: true,
    summary: "Gains 50% total concealment in any illumination other than bright light.",
    description: "In any illumination other than bright light, the creature blends into the shadows, giving it total concealment (50% miss chance) and allowing Stealth checks without cover." },
  { id: "3pp_crystalline_shatter", name: "Crystalline Shatter (Sonic Vulnerability / Shard Burst)", category: "3pp_exotic", source: "Kobold Press (Creature Codex)", abilityType: "ex", crCost: 0.5, is3pp: true, saveDcAbility: "con",
    summary: "Fires razor crystal shards in a 15 ft cone (1d6/2 HD piercing, Ref half).",
    description: "As a standard action every 1d4 rounds, launches a burst of razor-sharp mineral shards in a 15 ft cone dealing 1d6 piercing damage per 2 HD (Reflex half) and inflicting 1d4 bleed." },
  { id: "3pp_eldritch_disruption", name: "Eldritch Madness Aura (30 ft)", category: "3pp_exotic", source: "Frog God Games (Tome of Horrors)", abilityType: "su", crCost: 0.85, is3pp: true, saveDcAbility: "cha",
    summary: "Alien geometry confuses foes within 30 ft and penalizes Will saves by -2.",
    description: "Creatures viewing the monster within 30 feet must succeed on a Will save (DC 10 + 1/2 HD + Cha mod) or become confused for 1d4 rounds and take a -2 (-20 in D200) penalty on saves against mind-affecting effects." },
  { id: "3pp_planar_tether", name: "Planar Anchor Aura (60 ft)", category: "3pp_exotic", source: "Green Ronin (Advanced Bestiary)", abilityType: "su", crCost: 0.5, is3pp: true,
    summary: "Blocks teleportation, dimension door, and summoning within 60 ft.",
    description: "Generates an aura functioning as dimensional lock in a 60-foot radius, preventing hostile teleportation, blinking, and extraplanar escape." },
  { id: "3pp_necrotic_miasma", name: "Necrotic Miasma (Anti-Heal Cloud)", category: "3pp_exotic", source: "Kobold Press (Tome of Beasts)", abilityType: "su", crCost: 0.65, is3pp: true, saveDcAbility: "con",
    summary: "20 ft cloud of deathly vapor prevents positive healing and deals 1d6 negative dmg/rd.",
    description: "Exudes a 20 ft miasma of grave-chill vapor. Living creatures within take 1d6 negative energy damage per round and must succeed on a Fortitude save to receive any magical healing." },
  { id: "3pp_radiant_nova", name: "Radiant / Solar Nova (30 ft Blind + Burn)", category: "3pp_exotic", source: "Kobold Press (Tome of Beasts)", abilityType: "su", crCost: 0.8, is3pp: true, saveDcAbility: "cha",
    summary: "Blinding flash of solar light deals 1d6/2 HD fire/radiant damage and blinds (Fort negates).",
    description: "Once every 1d4 rounds, erupts in searing golden radiance within 30 ft, dealing 1d6 damage per 2 HD (double vs undead) and blinding targets for 1d4 rounds (Fortitude negates blindness, Reflex halves damage)." }
];

// ─── 5. MONSTER TEMPLATES LIBRARY (PAIZO + 3PP) ──────────────────────────────

export const MONSTER_TEMPLATES_LIBRARY = [
  { id: "advanced", name: "Advanced Creature", source: "Paizo Bestiary", crMod: 1, natAcMod: 2,
    abMods: { str: 4, dex: 4, con: 4, int: 4, wis: 4, cha: 4 },
    summary: "+4 all abilities, +2 Natural AC (+1 CR)." },
  { id: "giant", name: "Giant Creature", source: "Paizo Bestiary", crMod: 1, sizeDelta: 1, natAcMod: 3,
    abMods: { str: 4, dex: -2, con: 4, int: 0, wis: 0, cha: 0 },
    summary: "+1 Size step, +4 Str, -2 Dex, +4 Con, +3 Natural AC (+1 CR)." },
  { id: "young", name: "Young Creature", source: "Paizo Bestiary", crMod: -1, sizeDelta: -1, natAcMod: -2,
    abMods: { str: -4, dex: 4, con: -4, int: 0, wis: 0, cha: 0 },
    summary: "-1 Size step, -4 Str, +4 Dex, -4 Con, -2 Natural AC (-1 CR)." },
  { id: "celestial", name: "Celestial Creature", source: "Paizo Bestiary", crMod: 1, isHdScaledCr: true,
    grantAbilities: ["dr_5", "sr_standard", "energy_res_10"],
    summary: "Smite Evil 1/day, Darkvision 60 ft, DR/Evil, SR, Cold/Acid/Elec Res (+0 CR at ≤4 HD, +1 CR at 5+ HD)." },
  { id: "fiendish", name: "Fiendish Creature", source: "Paizo Bestiary", crMod: 1, isHdScaledCr: true,
    grantAbilities: ["dr_5", "sr_standard", "energy_res_10"],
    summary: "Smite Good 1/day, Darkvision 60 ft, DR/Good, SR, Cold/Fire Res (+0 CR at ≤4 HD, +1 CR at 5+ HD)." },
  { id: "half_dragon", name: "Half-Dragon", source: "Paizo Bestiary", crMod: 2, natAcMod: 4,
    abMods: { str: 8, dex: 0, con: 6, int: 2, wis: 0, cha: 2 },
    grantAbilities: ["breath_weapon", "flight_good", "energy_imm_single"],
    summary: "+8 Str, +6 Con, +2 Int/Cha, +4 Nat AC, Breath Weapon, Wings, Energy Immunity (+2 CR)." },
  { id: "half_fiend", name: "Half-Fiend", source: "Paizo Bestiary", crMod: 2, natAcMod: 1,
    abMods: { str: 4, dex: 4, con: 4, int: 4, wis: 2, cha: 2 },
    grantAbilities: ["dr_5", "sr_standard", "flight_good", "sla_minor"],
    summary: "+4 Str/Dex/Con/Int, +2 Wis/Cha, Wings, DR/Magic, SR, Smite Good, SLAs (+1 to +3 CR)." },
  { id: "half_celestial", name: "Half-Celestial", source: "Paizo Bestiary", crMod: 2, natAcMod: 1,
    abMods: { str: 4, dex: 4, con: 4, int: 2, wis: 4, cha: 4 },
    grantAbilities: ["dr_5", "sr_standard", "flight_good", "sla_minor"],
    summary: "+4 Str/Dex/Con/Wis/Cha, +2 Int, Wings, DR/Magic, SR, Smite Evil, SLAs (+1 to +3 CR)." },
  { id: "vampire", name: "Vampire", source: "Paizo Bestiary", crMod: 2, natAcMod: 6, setType: "undead",
    abMods: { str: 6, dex: 4, con: 0, int: 2, wis: 2, cha: 4 },
    grantAbilities: ["blood_drain", "energy_drain", "fast_healing_5", "dr_10", "channel_resistance", "spider_climb"],
    summary: "Undead; +6 Str, +4 Dex/Cha, +2 Int/Wis, +6 Nat AC, Blood Drain, Energy Drain, Fast Healing 5, DR 10/magic & silver (+2 CR)." },
  { id: "lich", name: "Lich", source: "Paizo Bestiary", crMod: 2, natAcMod: 5, setType: "undead",
    abMods: { str: 0, dex: 0, con: 0, int: 2, wis: 2, cha: 2 },
    grantAbilities: ["dr_15_epic", "fear_aura", "paralysis", "rejuvenation", "channel_resistance"],
    summary: "Undead; +2 Int/Wis/Cha, +5 Nat AC, Paralyzing Touch, Fear Aura, Phylactery Rejuvenation, DR 15/bludgeoning & magic (+2 CR)." },
  { id: "ghost", name: "Ghost", source: "Paizo Bestiary", crMod: 2, setType: "undead",
    abMods: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 4 },
    grantAbilities: ["incorporeal", "rejuvenation", "channel_resistance", "flight_good"],
    summary: "Incorporeal Undead; +4 Cha, Rejuvenation, Corrupting Touch, Channel Resistance +4 (+2 CR)." },
  { id: "shadow_creature", name: "Shadow Creature", source: "Paizo Bestiary 4", crMod: 1,
    grantAbilities: ["dr_5", "3pp_shadow_blend"],
    summary: "Darkvision 60 ft, Cold/Elec Res, DR/Magic, Shadow Blend 50% concealment (+1 CR)." },
  { id: "fungal", name: "Fungal Creature", source: "Paizo Bestiary 4", crMod: 1, setType: "plant",
    abMods: { str: 4, dex: -2, con: 4, int: 0, wis: 0, cha: -2 },
    grantAbilities: ["poison", "stench"],
    summary: "Plant type; +4 Str/Con, -2 Dex/Cha, Poison Spores, Stench (+1 CR)." },
  { id: "dire", name: "Dire Creature", source: "Paizo / 3PP Classic", crMod: 1, sizeDelta: 1, natAcMod: 2,
    abMods: { str: 4, dex: 0, con: 4, int: 0, wis: 2, cha: 0 },
    grantAbilities: ["ferocity"],
    summary: "+1 Size, +4 Str/Con, +2 Wis, +2 Nat AC, Ferocity (+1 CR)." },
  { id: "clockwork", name: "Clockwork Construct", source: "Paizo Bestiary 3", crMod: 1, setType: "construct",
    abMods: { str: 2, dex: 4, con: 0, int: 0, wis: 0, cha: 0 },
    grantAbilities: ["evasion_monster"],
    summary: "Construct type; +2 Str, +4 Dex, Swift Reactions (+4 Init), Lightning Vulnerability (+1 CR)." },
  { id: "mythic_agile", name: "Mythic (Agile Simple Template)", source: "Paizo Mythic Adventures", crMod: 1, natAcMod: 2,
    abMods: { str: 0, dex: 4, con: 0, int: 0, wis: 0, cha: 0 },
    grantAbilities: ["evasion_monster"],
    summary: "Dual Initiative (acts twice per round!), +4 Dex, +2 Dodge AC, +20 Init (+1 CR)." },
  { id: "mythic_savage", name: "Mythic (Savage Simple Template)", source: "Paizo Mythic Adventures", crMod: 1, natAcMod: 2,
    abMods: { str: 4, dex: 0, con: 4, int: 0, wis: 0, cha: 0 },
    grantAbilities: ["bleed", "ferocity", "dr_5"],
    summary: "+4 Str/Con, Savage Strikes (ignores DR & adds bleed), DR 5/epic, Ferocity (+1 CR)." },
  { id: "mythic_invincible", name: "Mythic (Invincible Simple Template)", source: "Paizo Mythic Adventures", crMod: 1, natAcMod: 3,
    abMods: { str: 0, dex: 0, con: 4, int: 0, wis: 0, cha: 0 },
    grantAbilities: ["dr_10", "fortification_50"],
    summary: "Max HP per HD, +4 Con, +3 Nat AC, DR 10/epic, 50% Fortification (+1 CR)." },
  // ── 3PP Templates ──
  { id: "3pp_phrenic", name: "Phrenic Creature (Psionic)", source: "Dreamscarred Press (Psionics)", crMod: 2, is3pp: true,
    abMods: { str: 0, dex: 0, con: 0, int: 2, wis: 2, cha: 4 },
    grantAbilities: ["dsp_psi_like", "dsp_power_resistance", "dsp_thoughtsense"],
    summary: "Psionic subtype; +2 Int/Wis, +4 Cha, Psi-Like Abilities, Power Resistance, Thoughtsense (+2 CR)." },
  { id: "3pp_dread_lord", name: "Dread Sovereign", source: "Green Ronin (Advanced Bestiary)", crMod: 2, is3pp: true, natAcMod: 3,
    abMods: { str: 4, dex: 2, con: 4, int: 2, wis: 2, cha: 4 },
    grantAbilities: ["fear_aura", "3pp_soul_siphon", "dr_10"],
    summary: "+4 Str/Con/Cha, +2 Dex/Int/Wis, +3 Nat AC, Fear Aura, Soul Siphon, DR 10 (+2 CR)." },
  { id: "3pp_void_touched", name: "Void-Touched", source: "Kobold Press (Tome of Beasts)", crMod: 1, is3pp: true,
    abMods: { str: 2, dex: 2, con: 2, int: 0, wis: 0, cha: 4 },
    grantAbilities: ["3pp_void_aura", "see_in_darkness"],
    summary: "+2 Str/Dex/Con, +4 Cha, Void Aura, See in Darkness (+1 CR)." },
  { id: "3pp_amalgam_mutant", name: "Aberrant Mutant", source: "Green Ronin (Advanced Bestiary)", crMod: 1, is3pp: true, natAcMod: 2,
    abMods: { str: 4, dex: 0, con: 4, int: -2, wis: 0, cha: -2 },
    grantAbilities: ["3pp_adaptive_carapace", "3pp_corrosive_blood"],
    summary: "+4 Str/Con, -2 Int/Cha, +2 Nat AC, Adaptive Carapace, Corrosive Blood (+1 CR)." },
  { id: "3pp_spheres_awakened", name: "Sphere-Awakened Champion", source: "Drop Dead Studios (Spheres)", crMod: 1, is3pp: true,
    abMods: { str: 0, dex: 2, con: 2, int: 2, wis: 2, cha: 2 },
    grantAbilities: ["dds_destruction_blast", "dds_warp_blink", "dds_protection_aegis"],
    summary: "+2 Dex/Con/Int/Wis/Cha, Destruction Blast, Warp Teleportation, Protection Aegis (+1 CR)." },
  { id: "3pp_martial_warlord", name: "Initiator Warlord (Path of War)", source: "Dreamscarred Press (Path of War)", crMod: 1, is3pp: true,
    abMods: { str: 4, dex: 2, con: 2, int: 0, wis: 2, cha: 0 },
    grantAbilities: ["pow_martial_initiator", "pow_counter_parry"],
    summary: "+4 Str, +2 Dex/Con/Wis, Path of War Maneuvers & Stances, Martial Counter (+1 CR)." }
];

// ─── 6. MONSTER CLASS ADVANCEMENT (KEY VS NON-KEY CLASSES & SPECIAL RACES) ──

const NPC_CLASSES_SET = new Set(["adept", "aristocrat", "commoner", "expert", "warrior"]);

export const MONSTER_ROLE_KEY_CLASSES = {
  combat: new Set([
    "barbarian", "fighter", "ranger", "cavalier", "gunslinger", "samurai", "brawler",
    "slayer", "swashbuckler", "bloodrager", "shifter", "antipaladin", "paladin",
    "magus", "warpriest", "warlord", "warder", "stalker", "harbinger", "zealot", "psychic warrior"
  ]),
  spell: new Set([
    "cleric", "druid", "sorcerer", "wizard", "oracle", "witch", "summoner",
    "arcanist", "shaman", "psychic", "occultist", "mesmerist", "spiritualist",
    "psion", "wilder", "incanter", "elementalist", "thaumaturge", "fey adept"
  ]),
  skill: new Set([
    "bard", "rogue", "barbarian", "fighter", "ranger", "ninja", "investigator",
    "slayer", "skald", "vigilante", "inquisitor", "alchemist", "cryptic", "marksman"
  ]),
  special: new Set([])
};

export function isClassKeyForRole(className, monsterRole) {
  const clean = String(className || "").toLowerCase().replace(/\([^)]*\)/g, "").trim();
  if (NPC_CLASSES_SET.has(clean)) return false;
  const set = MONSTER_ROLE_KEY_CLASSES[monsterRole] || MONSTER_ROLE_KEY_CLASSES.combat;
  return set.has(clean);
}

export function isNpcClassName(className) {
  const clean = String(className || "").toLowerCase().replace(/\([^)]*\)/g, "").trim();
  return NPC_CLASSES_SET.has(clean);
}

/**
 * Computes PF1e Race Point (RP) CR Adjustment per Advanced Race Guide guidelines.
 */
export function calcSpecialRaceRpCrBonus(racePoints, totalLevel) {
  const rp = Number(racePoints || 10);
  const lvl = Math.max(1, Number(totalLevel || 1));
  if (rp < 20) return 0;
  const tier = Math.floor((rp - 10) / 10); // 20-29 -> 1, 30-39 -> 2, 40+ -> 3
  const levelDecay = lvl <= 5 ? 0 : lvl <= 10 ? 1 : lvl <= 15 ? 2 : 3;
  return Math.max(0, tier - levelDecay);
}

/**
 * Computes exact Class Level CR contribution per Paizo Monster Advancement rules:
 * - 1-HD Humanoids (when class replaces racial HD):
 *   PC classes = levels - 1 (NPC gear) or levels (PC gear); NPC classes = levels - 2.
 * - Multi-HD / Non-Humanoid monsters:
 *   Key class levels = +1 CR each.
 *   Non-key & NPC class levels = +0.5 CR each until non-key levels reach base CR/HD, then +1 CR each!
 */
export function calculateClassLevelsCr(baseMonsterCr, baseRacialHd, monsterRole, classEntries, {
  replacesRacialHd = false,
  gearTier = "npc" // "none" | "npc" | "pc"
} = {}) {
  const totalClassLvls = (classEntries || []).reduce((acc, c) => acc + Math.max(0, Number(c.levels || 0)), 0);
  if (totalClassLvls <= 0) {
    return { crDelta: 0, keyLevels: 0, nonKeyLevels: 0, npcLevels: 0, mode: "none" };
  }

  let keyLevels = 0;
  let nonKeyLevels = 0;
  let npcLevels = 0;
  for (const ce of classEntries) {
    const lvls = Math.max(0, Number(ce.levels || 0));
    if (lvls <= 0) continue;
    if (isNpcClassName(ce.name)) npcLevels += lvls;
    else if (ce.forceKey === true || (ce.forceKey !== false && isClassKeyForRole(ce.name, monsterRole))) keyLevels += lvls;
    else nonKeyLevels += lvls;
  }

  // Case 1: Humanoid with 1 Racial HD replaced by class levels
  if (replacesRacialHd) {
    const pcLevels = keyLevels + nonKeyLevels;
    let cr = 0;
    if (pcLevels > 0) {
      cr = pcLevels + Math.floor(npcLevels / 2) - (gearTier === "pc" ? 0 : 1);
    } else {
      // Pure NPC class humanoid (e.g. Level 1 Warrior = CR 1/3, Level 2 Warrior = CR 1/2, Level 3 = CR 1)
      if (npcLevels === 1) cr = 0.333;
      else if (npcLevels === 2) cr = 0.5;
      else cr = Math.max(1, npcLevels - 2);
    }
    if (gearTier === "none" && cr >= 2) cr -= 0.5;
    return {
      crDelta: Math.max(0.125, cr),
      isAbsoluteCr: true,
      keyLevels,
      nonKeyLevels,
      npcLevels,
      mode: "humanoid_replace"
    };
  }

  // Case 2: Non-Humanoid or Multi-HD Creature adding class levels on top of racial HD
  const threshold = Math.max(1, Math.round(baseMonsterCr || baseRacialHd || 1));
  const combinedNonKey = nonKeyLevels + npcLevels;
  const halfRateLvls = Math.min(combinedNonKey, threshold);
  const fullRateOverflow = Math.max(0, combinedNonKey - threshold);

  let crDelta = keyLevels + (halfRateLvls * 0.5) + fullRateOverflow;
  if (gearTier === "pc") crDelta += 0.5;

  return {
    crDelta,
    isAbsoluteCr: false,
    keyLevels,
    nonKeyLevels,
    npcLevels,
    mode: "monster_advance"
  };
}

// ─── 7. BESTIARY-CALIBRATED LIVE CR & STAT EVALUATION ENGINE ────────────────

function safeRandomId(len = 8) {
  if (typeof foundry !== "undefined" && foundry?.utils?.randomID) return foundry.utils.randomID(len);
  return Math.random().toString(36).slice(2, 2 + len);
}

function calcBab1x(babType, hd) {
  if (babType === "high") return hd;
  if (babType === "med") return Math.floor(hd * 0.75);
  return Math.floor(hd * 0.5);
}

function calcSave1x(isGood, hd) {
  if (hd <= 0) return 0;
  return isGood ? (2 + Math.floor(hd / 2)) : Math.floor(hd / 3);
}

function findClosestCrByMetric(value, metricKey) {
  let bestCr = BESTIARY_CR_TABLE[0].cr;
  let bestDiff = Infinity;
  for (const row of BESTIARY_CR_TABLE) {
    const diff = Math.abs(row[metricKey] - value);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestCr = row.cr;
    }
  }
  return bestCr;
}

/**
 * Evaluates a Monster Draft into complete derived PF1e/D200 stats, Bestiary benchmark
 * comparison, Defensive CR, Offensive CR, Ability/Template/Class CR, and Final CR.
 */
export function evaluateMonsterDraft(draft) {
  const isD200 = Boolean(draft.isD200);
  const scale = isD200 ? 10 : 1;

  // Resolve templates
  const selectedTemplates = (draft.templates || [])
    .map(tid => MONSTER_TEMPLATES_LIBRARY.find(t => t.id === tid))
    .filter(Boolean);

  // Effective creature type (template can override, e.g. Vampire/Lich/Clockwork)
  let effTypeId = draft.creatureType || "magicalBeast";
  for (const tpl of selectedTemplates) {
    if (tpl.setType && CREATURE_TYPES[tpl.setType]) effTypeId = tpl.setType;
  }
  const typeDef = CREATURE_TYPES[effTypeId] || CREATURE_TYPES.magicalBeast;

  // Effective Size (template can shift size up/down)
  let sizeIdx = Math.max(0, SIZE_ORDER.indexOf(draft.size || "med"));
  for (const tpl of selectedTemplates) {
    if (tpl.sizeDelta) sizeIdx = Math.max(0, Math.min(SIZE_ORDER.length - 1, sizeIdx + tpl.sizeDelta));
  }
  const sizeDef = SIZE_DATA[SIZE_ORDER[sizeIdx]] || SIZE_DATA.med;

  // Special abilities (explicit + template-granted)
  const abilityIdSet = new Set(draft.abilityIds || []);
  for (const tpl of selectedTemplates) {
    for (const abId of (tpl.grantAbilities || [])) abilityIdSet.add(abId);
  }
  const selectedAbilities = Array.from(abilityIdSet)
    .map(id => MONSTER_ABILITIES_LIBRARY.find(a => a.id === id))
    .filter(Boolean);
  const customAbilities = Array.isArray(draft.customAbilities) ? draft.customAbilities : [];

  // Ability scores (1x internal, plus Race & Template adjustments)
  const abilities1x = {};
  const abilityMods1x = {};
  const abilityModsScaled = {};
  const keys = ["str", "dex", "con", "int", "wis", "cha"];

  for (const k of keys) {
    if ((k === "con" && typeDef.noCon) || (k === "int" && draft.isMindless)) {
      abilities1x[k] = null;
      abilityMods1x[k] = 0;
      abilityModsScaled[k] = 0;
      continue;
    }
    let val = Number(draft.abilities?.[k] ?? 10);
    if (draft.specialRace?.mods?.[k]) val += Number(draft.specialRace.mods[k]);
    if (draft.specialRace?.hasFlexPlus2 && draft.specialRace.flexAbility === k) val += 2;
    for (const tpl of selectedTemplates) {
      if (tpl.abMods?.[k]) val += Number(tpl.abMods[k]);
    }
    val = Math.max(1, val);
    abilities1x[k] = val;
    abilityMods1x[k] = Math.floor((val - 10) / 2);
    abilityModsScaled[k] = isD200 ? Math.floor((val * 10 - 100) / 2) : abilityMods1x[k];
  }

  // Hit Dice: Racial HD + Class Levels
  const classEntries = (draft.classLevels || []).filter(c => Number(c.levels || 0) > 0);
  const totalClassHd = classEntries.reduce((a, c) => a + Number(c.levels || 0), 0);
  const replacesRacialHd = Boolean(
    draft.replaceRacialHdWithClass
    && typeDef.replacesFirstHdWithClass
    && Number(draft.racialHd || 1) <= 1
    && totalClassHd > 0
  );
  const racialHd = replacesRacialHd ? 0 : Math.max(1, Number(draft.racialHd || 1));
  const totalHd = Math.max(1, racialHd + totalClassHd);

  // HP Calculation (PF1e average die = (hd + 1) / 2, or max for L1 classed humanoids)
  const hpMod1x = typeDef.usesChaForHp ? abilityMods1x.cha : typeDef.noCon ? 0 : abilityMods1x.con;
  const racialAvgPerHd = (typeDef.hd + 1) / 2;
  let racialHp1x = Math.floor(racialHd * racialAvgPerHd) + (racialHd * hpMod1x);
  if (typeDef.constructBonusHp) racialHp1x += (sizeDef.constructHp || 0);
  if (racialHd > 0) racialHp1x = Math.max(racialHd, racialHp1x);

  let classHp1x = 0;
  let classBab1x = 0;
  let classFort1x = 0;
  let classRef1x = 0;
  let classWill1x = 0;
  let classSkillPts = 0;
  let firstClassTaken = false;
  for (const ce of classEntries) {
    const lvls = Number(ce.levels || 0);
    const chd = Number(ce.hd || 8);
    if (replacesRacialHd && !firstClassTaken && lvls >= 1) {
      // Heroic first level max HP
      classHp1x += chd + Math.floor((lvls - 1) * ((chd + 1) / 2)) + (lvls * hpMod1x);
      firstClassTaken = true;
    } else {
      classHp1x += Math.floor(lvls * ((chd + 1) / 2)) + (lvls * hpMod1x);
    }
    classBab1x += calcBab1x(ce.bab || "med", lvls);
    classFort1x += calcSave1x(Boolean(ce.goodSaves?.fort), lvls);
    classRef1x += calcSave1x(Boolean(ce.goodSaves?.ref), lvls);
    classWill1x += calcSave1x(Boolean(ce.goodSaves?.will), lvls);
    const intForSk = abilities1x.int === null ? 0 : abilityMods1x.int;
    classSkillPts += lvls * Math.max(1, Number(ce.skillsPerLevel ?? 2) + intForSk);
  }

  const bonusHp1x = Number(draft.bonusHp || 0);
  const totalHp1x = Math.max(1, Math.round(racialHp1x + classHp1x + bonusHp1x));

  // BAB & Saves
  const racialBab1x = calcBab1x(typeDef.bab, racialHd);
  const bab1x = racialBab1x + classBab1x;

  const fortBase1x = calcSave1x(typeDef.goodSaves.fort, racialHd) + classFort1x;
  const refBase1x = calcSave1x(typeDef.goodSaves.ref, racialHd) + classRef1x;
  const willBase1x = calcSave1x(typeDef.goodSaves.will, racialHd) + classWill1x;

  const fortMod1x = typeDef.usesChaForHp ? abilityMods1x.cha : typeDef.noCon ? 0 : abilityMods1x.con;
  const fort1x = fortBase1x + fortMod1x + Number(draft.saveBonus?.fort || 0);
  const ref1x = refBase1x + abilityMods1x.dex + Number(draft.saveBonus?.ref || 0);
  const will1x = willBase1x + abilityMods1x.wis + Number(draft.saveBonus?.will || 0);

  // AC Calculation
  let natAc1x = Number(draft.naturalAc || 0);
  for (const tpl of selectedTemplates) natAc1x += Number(tpl.natAcMod || 0);
  let abAcBonus1x = 0;
  for (const ab of selectedAbilities) abAcBonus1x += Number(ab.acBonus || 0);
  const armorAc1x = Number(draft.armorAc || 0);
  const shieldAc1x = Number(draft.shieldAc || 0);
  const dodgeAc1x = Number(draft.dodgeAc || 0);
  const isIncorporeal = abilityIdSet.has("incorporeal");
  const deflectAc1x = Number(draft.deflectionAc || 0) + (isIncorporeal ? Math.max(1, abilityMods1x.cha) : 0);

  const ac1x = 10 + abilityMods1x.dex + sizeDef.acMod + natAc1x + armorAc1x + shieldAc1x + deflectAc1x + dodgeAc1x + abAcBonus1x;
  const touchAc1x = 10 + abilityMods1x.dex + sizeDef.acMod + deflectAc1x + dodgeAc1x;
  const ffAc1x = ac1x - Math.max(0, abilityMods1x.dex) - dodgeAc1x;

  // CMB / CMD
  const cmb1x = bab1x + abilityMods1x.str + sizeDef.cmbMod;
  const cmd1x = 10 + bab1x + abilityMods1x.str + abilityMods1x.dex + sizeDef.cmbMod + deflectAc1x + dodgeAc1x;

  // Defenses aggregation (DR, Fast Healing, Regen, SR)
  let drVal1x = Number(draft.drAmount || 0);
  let fastHeal1x = Number(draft.fastHealing || 0);
  let regen1x = Number(draft.regeneration || 0);
  let hasSr = Boolean(draft.srEnabled);
  for (const ab of selectedAbilities) {
    if (ab.drBonus) drVal1x = Math.max(drVal1x, ab.drBonus);
    if (ab.fastHealing) fastHeal1x = Math.max(fastHeal1x, ab.fastHealing);
    if (ab.regen) regen1x = Math.max(regen1x, ab.regen);
    if (ab.grantsSr) hasSr = true;
  }

  // Attacks & Full-Attack Average DPR (1x)
  // Accounts for realistic PF1e multi-attack hit/mobility probability so Bestiary monsters match Paizo's CR Table!
  const attacks = Array.isArray(draft.attacks) ? draft.attacks : [];
  const hasMultiattack = Boolean(draft.hasMultiattack);
  let highestAtk1x = bab1x + abilityMods1x.str + sizeDef.acMod;
  let totalDpr1x = 0;
  const totalStrikeCount = attacks.reduce((acc, a) => acc + Math.max(1, Number(a.count || 1)), 0);

  const resolvedAttacks = attacks.map(atk => {
    const count = Math.max(1, Number(atk.count || 1));
    const isPrimary = atk.primary !== false;
    const isRanged = Boolean(atk.isRanged);
    const isTouch = Boolean(atk.isTouch);
    const statMod = (isRanged || isTouch) ? abilityMods1x.dex : abilityMods1x.str;
    const secPenalty = isPrimary ? 0 : (hasMultiattack ? -2 : -5);
    const enh = Number(atk.enh || 0);
    const atkBonus1x = bab1x + statMod + sizeDef.acMod + secPenalty + enh + Number(atk.extraAtk || 0);
    if (atkBonus1x > highestAtk1x) highestAtk1x = atkBonus1x;

    const dieFormula = atk.customDie?.trim() || scaleNaturalDieBySize(atk.medDie || "1d6", sizeDef.id);
    const strMult = atk.isRanged || atk.isTouch ? 0 : (isPrimary ? Number(atk.strMult ?? (attacks.length === 1 && count === 1 ? 1.5 : 1.0)) : 0.5);
    const flatDmg1x = Math.floor(abilityMods1x.str * strMult) + enh + Number(atk.extraDmg || 0);
    const bonusDiceAvg = averageDiceFormula(atk.bonusDice || "");
    const singleAvg = Math.max(1, averageDiceFormula(dieFormula) + flatDmg1x + bonusDiceAvg);

    // Multi-attack routines require full-round actions & secondary attacks suffer -5/-2 to hit
    const hitWeight = isPrimary ? (totalStrikeCount > 1 ? 0.78 : 0.92) : (hasMultiattack ? 0.62 : 0.50);
    totalDpr1x += count * singleAvg * hitWeight;

    return {
      ...atk,
      dieFormula,
      atkBonus1x,
      flatDmg1x,
      singleAvg
    };
  });

  // Ability DPR & CR contributions (avoid double-counting abilities already modeled in HP or DPR!)
  let abilityCrSum = 0;
  let abilityBonusDpr1x = 0;
  let abilityDprMult = 1.0;

  for (const ab of selectedAbilities) {
    const alreadyInStatModel = Boolean(ab.bonusDprFlat || ab.bonusDprPerHd || ab.drBonus || ab.fastHealing || ab.regen || ab.grantsSr || ab.acBonus);
    const crWeight = alreadyInStatModel ? 0.30 : 1.0;
    abilityCrSum += Number(ab.crCost || 0) * crWeight;
    if (ab.bonusDprFlat) abilityBonusDpr1x += Number(ab.bonusDprFlat) * 0.55;
    if (ab.bonusDprPerHd) abilityBonusDpr1x += Number(ab.bonusDprPerHd) * totalHd * 0.25;
    if (ab.bonusDprMult) abilityDprMult += Number(ab.bonusDprMult);
  }
  for (const cab of customAbilities) {
    abilityCrSum += Number(cab.crCost || 0);
  }

  // Spellcasting / SLA offensive boost
  const casterLvl = Number(draft.spellcasting?.cl || 0);
  if (draft.spellcasting?.enabled && casterLvl > 0) {
    abilityBonusDpr1x += casterLvl * 2.0;
  }

  const effectiveDpr1x = Math.max(1, Math.round((totalDpr1x * abilityDprMult) + abilityBonusDpr1x));

  // Primary Save DC (10 + 1/2 HD + highest of Con/Cha/Int/Wis)
  const dcStat1x = Math.max(
    abilityMods1x.con,
    abilityMods1x.cha,
    abilityMods1x.wis,
    abilityMods1x.int
  );
  const primaryDc1x = 10 + Math.floor(totalHd / 2) + Math.max(0, dcStat1x);

  // Effective HP (defensive abilities extend survivability across ~2-3 rounds)
  let effHp1x = totalHp1x;
  effHp1x += (fastHeal1x * 2.0) + (regen1x * 2.2);
  if (drVal1x > 0) effHp1x += drVal1x * 1.4;
  if (isIncorporeal) effHp1x *= 1.25;
  if (hasSr) effHp1x *= 1.08;

  // ── Statistical CR (Paizo Bestiary Appendix 1 Regression) ──
  const crFromHp = findClosestCrByMetric(effHp1x, "hp");
  const crFromAc = findClosestCrByMetric(ac1x, "ac");
  const avgBestSave1x = Math.max(fort1x, ref1x, will1x);
  const crFromSave = findClosestCrByMetric(avgBestSave1x, "goodSave");
  const defensiveCr = (crFromHp * 0.55) + (crFromAc * 0.30) + (crFromSave * 0.15);

  const crFromAtk = findClosestCrByMetric(highestAtk1x, "highAtk");
  const crFromDpr = findClosestCrByMetric(effectiveDpr1x, "highDmg");
  const crFromDc = findClosestCrByMetric(primaryDc1x, "primaryDc");
  const offensiveCr = (crFromDpr * 0.50) + (crFromAtk * 0.35) + (crFromDc * 0.15);

  // Template CR adjustment (avoid double-counting abilities already granted by templates)
  let templateCrSum = 0;
  let templateGrantedAbilityCr = 0;
  for (const tpl of selectedTemplates) {
    let tCr = Number(tpl.crMod || 0);
    if (tpl.isHdScaledCr && totalHd <= 4) tCr = 0;
    templateCrSum += tCr;
    for (const gid of (tpl.grantAbilities || [])) {
      const found = MONSTER_ABILITIES_LIBRARY.find(a => a.id === gid);
      if (found) templateGrantedAbilityCr += Number(found.crCost || 0) * 0.5;
    }
  }
  const netAbilityCr = Math.max(-1, abilityCrSum - templateGrantedAbilityCr);

  // Class Levels CR & Special Race RP CR
  const baseStatCr = (defensiveCr + offensiveCr) / 2;
  const classCrInfo = calculateClassLevelsCr(
    Math.max(0.5, baseStatCr - totalClassHd * 0.5),
    racialHd,
    draft.role || "combat",
    classEntries,
    { replacesRacialHd, gearTier: draft.gearTier || "npc" }
  );
  const raceRpCr = draft.specialRace
    ? calcSpecialRaceRpCrBonus(draft.specialRace.rp || 10, totalHd)
    : 0;

  let rawFinalCr;
  if (classCrInfo.isAbsoluteCr) {
    // 1-HD Humanoid with class levels: blend official class CR (75%) with actual combat stats (25%)
    const ruleCr = classCrInfo.crDelta + templateCrSum + raceRpCr + (netAbilityCr * 0.5);
    rawFinalCr = (ruleCr * 0.75) + (baseStatCr * 0.25);
  } else {
    rawFinalCr = baseStatCr + (netAbilityCr * 0.50) + raceRpCr;
    if (totalClassHd > 0) {
      const nonStatClassAdjust = Math.max(0, classCrInfo.crDelta - (totalClassHd * 0.75));
      rawFinalCr += nonStatClassAdjust * 0.4;
    }
  }

  const computedCrRow = snapToOfficialCr(rawFinalCr);
  const targetCrRow = getCrBenchmark(draft.targetCr ?? computedCrRow.cr);

  // Skill points & feat count
  const intModForSkills = abilities1x.int === null ? 0 : abilityMods1x.int;
  const racialSkillPts = abilities1x.int === null ? 0 : racialHd * Math.max(1, typeDef.skillsPerHd + intModForSkills);
  const totalSkillPoints1x = racialSkillPts + classSkillPts;
  const totalFeatsExpected = abilities1x.int === null ? 0 : (1 + Math.floor((totalHd - 1) / 2));

  // SR formula
  const srValue1x = hasSr ? (Number(draft.srOverride || 0) || Math.max(11, Math.round(computedCrRow.cr) + 11)) : 0;

  // Knowledge check DC (matches monster-knowledge.mjs: base 10 + CR, 10x in D200)
  const knowledgeDc1x = (draft.rarity === "rare" ? 15 : draft.rarity === "common" ? 5 : 10) + Math.max(1, Math.round(computedCrRow.cr));

  // Scaled (D200 or 1x) display values
  const scaled = {
    hp: totalHp1x * scale,
    ac: isD200 ? (100 + (ac1x - 10) * 10) : ac1x,
    touchAc: isD200 ? (100 + (touchAc1x - 10) * 10) : touchAc1x,
    ffAc: isD200 ? (100 + (ffAc1x - 10) * 10) : ffAc1x,
    bab: bab1x * scale,
    cmb: cmb1x * scale,
    cmd: isD200 ? (100 + (cmd1x - 10) * 10) : cmd1x,
    fort: fort1x * scale,
    ref: ref1x * scale,
    will: will1x * scale,
    highAtk: highestAtk1x * scale,
    dpr: effectiveDpr1x * scale,
    primaryDc: isD200 ? (100 + (primaryDc1x - 10) * 10) : primaryDc1x,
    dr: drVal1x * scale,
    fastHealing: fastHeal1x * scale,
    regen: regen1x * scale,
    sr: srValue1x,
    knowledgeDc: isD200 ? (knowledgeDc1x * 10) : knowledgeDc1x,
    skillPoints: totalSkillPoints1x * scale
  };

  // Benchmark targets (scaled to D200 or 1x for UI comparison)
  const bench = {
    hp: targetCrRow.hp * scale,
    ac: isD200 ? (100 + (targetCrRow.ac - 10) * 10) : targetCrRow.ac,
    highAtk: targetCrRow.highAtk * scale,
    lowAtk: targetCrRow.lowAtk * scale,
    highDmg: targetCrRow.highDmg * scale,
    lowDmg: targetCrRow.lowDmg * scale,
    primaryDc: isD200 ? (100 + (targetCrRow.primaryDc - 10) * 10) : targetCrRow.primaryDc,
    goodSave: targetCrRow.goodSave * scale,
    poorSave: targetCrRow.poorSave * scale
  };

  return {
    scale,
    isD200,
    typeDef,
    sizeDef,
    selectedTemplates,
    selectedAbilities,
    abilities1x,
    abilityMods1x,
    abilityModsScaled,
    racialHd,
    totalClassHd,
    totalHd,
    replacesRacialHd,
    totalHp1x,
    effHp1x,
    ac1x,
    touchAc1x,
    ffAc1x,
    natAc1x,
    bab1x,
    cmb1x,
    cmd1x,
    fort1x,
    ref1x,
    will1x,
    highestAtk1x,
    effectiveDpr1x,
    primaryDc1x,
    drVal1x,
    fastHeal1x,
    regen1x,
    srValue1x,
    resolvedAttacks,
    totalSkillPoints1x,
    totalFeatsExpected,
    defensiveCr: Number(defensiveCr.toFixed(2)),
    offensiveCr: Number(offensiveCr.toFixed(2)),
    netAbilityCr: Number(netAbilityCr.toFixed(2)),
    templateCrSum,
    classCrInfo,
    raceRpCr,
    rawFinalCr: Number(rawFinalCr.toFixed(2)),
    computedCrRow,
    targetCrRow,
    scaled,
    bench
  };
}

/**
 * Auto-calibrates a Monster Draft's Racial HD, Ability Scores, Natural Armor, and Attacks
 * to line up closely with Paizo's Bestiary Appendix 1 table for the chosen Target CR!
 */
export function snapMonsterDraftToTargetCr(draft, targetCr) {
  const row = getCrBenchmark(targetCr);
  const typeDef = CREATURE_TYPES[draft.creatureType || "magicalBeast"] || CREATURE_TYPES.magicalBeast;
  const sizeDef = SIZE_DATA[draft.size || "med"] || SIZE_DATA.med;
  const role = draft.role || "combat";

  // 1. Choose realistic Racial HD for the CR and Creature Type
  const avgDie = (typeDef.hd + 1) / 2;
  const conEst = row.cr <= 1 ? 12 : Math.min(34, 12 + Math.floor(row.cr * 0.9));
  const conModEst = typeDef.noCon ? (typeDef.usesChaForHp ? Math.floor((conEst - 10) / 2) : 0) : Math.floor((conEst - 10) / 2);
  const constructBonus = typeDef.constructBonusHp ? (sizeDef.constructHp || 0) : 0;
  const targetRacialHp = Math.max(3, row.hp - constructBonus);
  const estHd = Math.max(1, Math.min(40, Math.round(targetRacialHp / Math.max(2.5, avgDie + conModEst))));

  draft.targetCr = row.cr;
  draft.racialHd = estHd;

  // 2. Calibrate Abilities by Role & CR
  const primaryScore = row.cr < 1 ? 12 : Math.min(42, 14 + Math.round(row.cr * 1.1));
  const secondaryScore = row.cr < 1 ? 11 : Math.min(30, 12 + Math.round(row.cr * 0.65));
  const dumpScore = row.cr < 1 ? 8 : Math.min(18, 10 + Math.floor(row.cr * 0.25));

  const ab = { str: 10, dex: 10, con: 12, int: 10, wis: 10, cha: 10 };
  if (role === "combat") {
    ab.str = primaryScore;
    ab.con = Math.max(10, primaryScore - 2);
    ab.dex = secondaryScore;
    ab.wis = secondaryScore - 2;
    ab.int = typeDef.id === "animal" ? 2 : dumpScore;
    ab.cha = dumpScore;
  } else if (role === "spell") {
    ab.cha = primaryScore;
    ab.int = primaryScore - 2;
    ab.wis = secondaryScore;
    ab.con = secondaryScore;
    ab.dex = secondaryScore;
    ab.str = dumpScore;
  } else if (role === "skill") {
    ab.dex = primaryScore;
    ab.str = secondaryScore;
    ab.con = secondaryScore - 2;
    ab.int = secondaryScore;
    ab.wis = secondaryScore;
    ab.cha = secondaryScore;
  } else {
    ab.con = primaryScore - 2;
    ab.cha = primaryScore;
    ab.str = secondaryScore;
    ab.dex = secondaryScore;
    ab.wis = secondaryScore;
    ab.int = secondaryScore - 2;
  }
  if (typeDef.usesChaForHp) ab.cha = Math.max(ab.cha, primaryScore - 2);
  draft.abilities = ab;

  // 3. Calibrate Natural Armor to hit Target AC
  const dexMod = Math.floor((ab.dex - 10) / 2);
  const neededNatAc = Math.max(0, row.ac - 10 - dexMod - sizeDef.acMod - Number(draft.armorAc || 0) - Number(draft.shieldAc || 0));
  draft.naturalAc = neededNatAc;

  // 4. Calibrate Attacks to hit Target Attack Bonus & DPR
  if (!Array.isArray(draft.attacks) || draft.attacks.length === 0) {
    draft.attacks = [
      { ...NATURAL_ATTACK_PRESETS[0], id: safeRandomId(6), enh: 0, extraAtk: 0, extraDmg: 0, bonusDice: "", customDie: "" },
      { ...NATURAL_ATTACK_PRESETS[1], id: safeRandomId(6), enh: 0, extraAtk: 0, extraDmg: 0, bonusDice: "", customDie: "" }
    ];
  }
  const babEst = calcBab1x(typeDef.bab, estHd);
  const strMod = Math.floor((ab.str - 10) / 2);
  const rawAtk = babEst + strMod + sizeDef.acMod;
  const targetAtk = role === "spell" ? row.lowAtk : row.highAtk;
  const atkDelta = Math.max(-2, Math.min(8, targetAtk - rawAtk));

  const targetDmg = role === "spell" ? row.lowDmg : row.highDmg;
  const totalStrikes = draft.attacks.reduce((acc, a) => acc + Math.max(1, Number(a.count || 1)), 0);
  const baseDmgPerHit = averageDiceFormula(scaleNaturalDieBySize(draft.attacks[0].medDie || "1d6", sizeDef.id)) + strMod;
  const rawDpr = Math.max(1, totalStrikes * baseDmgPerHit);
  const dmgDeltaPerHit = Math.max(0, Math.round((targetDmg - rawDpr) / Math.max(1, totalStrikes)));

  for (const atk of draft.attacks) {
    atk.extraAtk = atkDelta;
    atk.extraDmg = dmgDeltaPerHit;
  }

  return draft;
}
