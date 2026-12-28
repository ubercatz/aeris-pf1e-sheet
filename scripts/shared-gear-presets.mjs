/**
 * @file scripts/shared-gear-presets.mjs
 * Shared weapon/armor/magic gear preset definitions and PF1e pricing helper
 * exposed on `D200Core` for D200 Player Tools, D200 Skills, and D200 GM Tools.
 */

export const WEAPON_ENCHANT_QUALITIES = [
  { id: "flaming",   name: "Flaming",   eqBonus: 1, bonusDice: "1d6", dmgType: "fire",        summary: "+1d6 fire damage (+1 eq)." },
  { id: "frost",     name: "Frost",     eqBonus: 1, bonusDice: "1d6", dmgType: "cold",        summary: "+1d6 cold damage (+1 eq)." },
  { id: "shock",     name: "Shock",     eqBonus: 1, bonusDice: "1d6", dmgType: "electricity", summary: "+1d6 electricity damage (+1 eq)." },
  { id: "corrosive", name: "Corrosive", eqBonus: 1, bonusDice: "1d6", dmgType: "acid",        summary: "+1d6 acid damage (+1 eq)." },
  { id: "keen",      name: "Keen",      eqBonus: 1, bonusDice: "",    dmgType: "",            summary: "Doubles threat range (+1 eq)." },
  { id: "bane",      name: "Bane",      eqBonus: 1, bonusDice: "2d6", dmgType: "untyped",     summary: "+2 atk & +2d6 vs target type (+1 eq)." },
  { id: "holy",      name: "Holy",      eqBonus: 2, bonusDice: "2d6", dmgType: "good",        summary: "+2d6 vs evil (+2 eq)." },
  { id: "unholy",    name: "Unholy",    eqBonus: 2, bonusDice: "2d6", dmgType: "evil",        summary: "+2d6 vs good (+2 eq)." },
  { id: "vicious",   name: "Vicious",   eqBonus: 1, bonusDice: "2d6", dmgType: "untyped",     summary: "+2d6 dmg, 1d6 backlash (+1 eq)." },
  { id: "speed",     name: "Speed",     eqBonus: 3, bonusDice: "",    dmgType: "",            extraAttack: 1, summary: "+1 extra full-BAB attack per round (+3 eq)." }
];

export const MAGIC_GEAR_PRESETS = [
  // Weapons
  { id: "wpn_longsword",   kind: "weapon", name: "Longsword",         die: "1d8",  basePrice: 15,   enh: 0, qualities: [], isRanged: false, strMult: 1.0, img: "icons/svg/sword.svg" },
  { id: "wpn_greatsword",  kind: "weapon", name: "Greatsword",        die: "2d6",  basePrice: 50,   enh: 0, qualities: [], isRanged: false, strMult: 1.5, img: "icons/svg/sword.svg" },
  { id: "wpn_greataxe",    kind: "weapon", name: "Greataxe",          die: "1d12", basePrice: 20,   enh: 0, qualities: [], isRanged: false, strMult: 1.5, img: "icons/svg/sword.svg" },
  { id: "wpn_rapier",      kind: "weapon", name: "Rapier",            die: "1d6",  basePrice: 20,   enh: 0, qualities: [], isRanged: false, strMult: 1.0, img: "icons/svg/sword.svg" },
  { id: "wpn_dagger",      kind: "weapon", name: "Dagger",            die: "1d4",  basePrice: 2,    enh: 0, qualities: [], isRanged: false, strMult: 1.0, img: "icons/svg/sword.svg" },
  { id: "wpn_longbow",     kind: "weapon", name: "Composite Longbow", die: "1d8",  basePrice: 200,  enh: 0, qualities: [], isRanged: true,  strMult: 0.5, img: "icons/svg/target.svg" },
  { id: "wpn_crossbow",    kind: "weapon", name: "Heavy Crossbow",    die: "1d10", basePrice: 50,   enh: 0, qualities: [], isRanged: true,  strMult: 0,   img: "icons/svg/target.svg" },
  { id: "wpn_mace",        kind: "weapon", name: "Heavy Mace",        die: "1d8",  basePrice: 12,   enh: 0, qualities: [], isRanged: false, strMult: 1.0, img: "icons/svg/sword.svg" },
  { id: "wpn_staff",       kind: "weapon", name: "Quarterstaff",      die: "1d6",  basePrice: 5,    enh: 0, qualities: [], isRanged: false, strMult: 1.5, img: "icons/svg/sun.svg" },
  // Armor & Shields
  { id: "arm_studded",     kind: "armor",  name: "Studded Leather",   acBase: 3,   basePrice: 25,   enh: 0, maxDex: 5, acp: -1, img: "icons/svg/shield.svg" },
  { id: "arm_chainshirt",  kind: "armor",  name: "Chain Shirt",       acBase: 4,   basePrice: 100,  enh: 0, maxDex: 4, acp: -2, img: "icons/svg/shield.svg" },
  { id: "arm_breastplate", kind: "armor",  name: "Breastplate",       acBase: 6,   basePrice: 200,  enh: 0, maxDex: 3, acp: -4, img: "icons/svg/shield.svg" },
  { id: "arm_fullplate",   kind: "armor",  name: "Full Plate",        acBase: 9,   basePrice: 1500, enh: 0, maxDex: 1, acp: -6, img: "icons/svg/shield.svg" },
  { id: "shd_buckler",     kind: "shield", name: "Buckler",           acBase: 1,   basePrice: 5,    enh: 0, acp: -1, img: "icons/svg/shield.svg" },
  { id: "shd_heavy",       kind: "shield", name: "Heavy Steel Shield",acBase: 2,   basePrice: 20,   enh: 0, acp: -2, img: "icons/svg/shield.svg" },
  // Big Six & Iconic Wondrous / Magic Gear
  { id: "mag_cloak_res",   kind: "magic",  name: "Cloak of Resistance",    slot: "shoulders", bonusType: "saveRes", tier: 1, img: "icons/svg/wing.svg" },
  { id: "mag_ring_prot",   kind: "magic",  name: "Ring of Protection",     slot: "ring",      bonusType: "deflect", tier: 1, img: "icons/svg/aura.svg" },
  { id: "mag_amulet_nac",  kind: "magic",  name: "Amulet of Natural Armor",slot: "neck",      bonusType: "natAc",   tier: 1, img: "icons/svg/aura.svg" },
  { id: "mag_belt_str",    kind: "magic",  name: "Belt of Giant Strength", slot: "belt",      bonusType: "ab_str",  tier: 2, img: "icons/svg/upgrade.svg" },
  { id: "mag_belt_dex",    kind: "magic",  name: "Belt of Incredible Dex", slot: "belt",      bonusType: "ab_dex",  tier: 2, img: "icons/svg/upgrade.svg" },
  { id: "mag_belt_con",    kind: "magic",  name: "Belt of Mighty Con",     slot: "belt",      bonusType: "ab_con",  tier: 2, img: "icons/svg/upgrade.svg" },
  { id: "mag_head_int",    kind: "magic",  name: "Headband of Vast Int",   slot: "headband",  bonusType: "ab_int",  tier: 2, img: "icons/svg/aura.svg" },
  { id: "mag_head_wis",    kind: "magic",  name: "Headband of Inspired Wis",slot:"headband",  bonusType: "ab_wis",  tier: 2, img: "icons/svg/aura.svg" },
  { id: "mag_head_cha",    kind: "magic",  name: "Headband of Alluring Cha",slot:"headband",  bonusType: "ab_cha",  tier: 2, img: "icons/svg/aura.svg" },
  { id: "mag_bracers_ac",  kind: "magic",  name: "Bracers of Armor",       slot: "wrists",    bonusType: "armorAc", tier: 2, img: "icons/svg/shield.svg" },
  { id: "mag_boots_spd",   kind: "magic",  name: "Boots of Speed (Haste)", slot: "feet",      bonusType: "haste",   tier: 1, priceOverride: 12000, img: "icons/svg/wing.svg" },
  { id: "mag_cloak_disp",  kind: "magic",  name: "Cloak of Displacement (20%)", slot: "shoulders", bonusType: "miss20", tier: 1, priceOverride: 24000, img: "icons/svg/cowled.svg" },
  { id: "mag_potion_heal", kind: "consumable", name: "Potion of Cure Moderate Wounds", priceOverride: 300, qty: 2, img: "icons/svg/acid.svg" }
];

export function computeGearItemPriceGp(item) {
  if (!item) return 0;
  if (Number(item.priceOverride) > 0) return Number(item.priceOverride) * Math.max(1, Number(item.qty || 1));
  const qty = Math.max(1, Number(item.qty || 1));
  if (item.kind === "weapon") {
    const enh = Math.max(0, Number(item.enh || 0));
    const qBonus = (item.qualities || []).reduce((acc, qid) => {
      const q = WEAPON_ENCHANT_QUALITIES.find(x => x.id === qid);
      return acc + (q ? q.eqBonus : 0);
    }, 0);
    const totalEq = enh + qBonus;
    const magicCost = totalEq > 0 ? (300 + (totalEq * totalEq * 2000)) : 0;
    return ((Number(item.basePrice || 15) + magicCost) * qty);
  }
  if (item.kind === "armor" || item.kind === "shield") {
    const enh = Math.max(0, Number(item.enh || 0));
    const magicCost = enh > 0 ? (150 + (enh * enh * 1000)) : 0;
    return ((Number(item.basePrice || 50) + magicCost) * qty);
  }
  if (item.kind === "magic") {
    const t = Math.max(1, Number(item.tier || 1));
    if (item.bonusType === "saveRes") return t * t * 1000;
    if (item.bonusType === "deflect" || item.bonusType === "natAc") return t * t * 2000;
    if (item.bonusType === "armorAc") return t * t * 1000;
    if (String(item.bonusType || "").startsWith("ab_")) return t * t * 1000;
    return Number(item.basePrice || 1000) * qty;
  }
  return Number(item.basePrice || 50) * qty;
}
