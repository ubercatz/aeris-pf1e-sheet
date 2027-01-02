/**
 * @file scripts/damage-conversion.mjs
 * D200 Core — Unified Combat Modifiers & Damage Pipeline (Foundry v14.371 + PF1e v12.1)
 *
 * Includes:
 * 1. Outgoing Damage Conversion (single-pass, >100% proportional scaling, lossless integer split)
 * 2. Outgoing Gain X% as Extra Damage (Pre- vs. Post-Conversion GM configurable)
 * 3. Incoming Damage Taken Conversion (applied BEFORE Flat DR / Energy Resistance / Immunities)
 * 4. Percentage Damage Reduction (% DR) with per-type & Bypass support (applied AFTER Flat DR/ER,
 *    additive up to GM cap default 50%, minimum 1 damage unless 100%)
 * 5. Flat & % Resistance / DR Penetration
 * 6. Smooth Fortification (% Crit Damage Reduction)
 * 7. % Life Leech (HP) & % Temp HP on Hit
 * 8. Glancing Blows / Grazing Hits (GM-toggleable attack margin below AC)
 * 9. Coexisting Nonlethal support on every damage type
 * 10. High-Power / Eureka D200 Modifier generator shared with D200 Skills (Workshop) & D200 GM Tools (Gear Forge)
 */

import { processIncomingUntargetedArmorWear, isGearWearEnabled } from "./gear-wear.mjs";

export const MODULE_ID = "pf1-altsheet-reworked";

export const PHYSICAL_TYPES = ["bludgeoning", "piercing", "slashing"];
export const ELEMENTAL_TYPES = ["fire", "cold", "electricity", "acid", "sonic"];

export const CONVERSION_SOURCE_TYPES = [
  { id: "all", label: "All Damage" },
  { id: "physical", label: "Physical (B/P/S)" },
  { id: "elemental", label: "Elemental (Fire/Cold/Elec/Acid/Sonic)" },
  { id: "bludgeoning", label: "Bludgeoning" },
  { id: "piercing", label: "Piercing" },
  { id: "slashing", label: "Slashing" },
  { id: "fire", label: "Fire" },
  { id: "cold", label: "Cold" },
  { id: "electricity", label: "Electricity" },
  { id: "acid", label: "Acid" },
  { id: "sonic", label: "Sonic" },
  { id: "force", label: "Force" },
  { id: "positive", label: "Positive" },
  { id: "negative", label: "Negative" },
  { id: "precision", label: "Precision" },
  { id: "psychic", label: "Psychic" },
  { id: "untyped", label: "Untyped" },
  { id: "nonlethal", label: "Nonlethal (Any Type)" }
];

export const CONVERSION_TARGET_TYPES = [
  { id: "bludgeoning", label: "Bludgeoning" },
  { id: "piercing", label: "Piercing" },
  { id: "slashing", label: "Slashing" },
  { id: "fire", label: "Fire" },
  { id: "cold", label: "Cold" },
  { id: "electricity", label: "Electricity" },
  { id: "acid", label: "Acid" },
  { id: "sonic", label: "Sonic" },
  { id: "force", label: "Force" },
  { id: "positive", label: "Positive" },
  { id: "negative", label: "Negative" },
  { id: "precision", label: "Precision" },
  { id: "psychic", label: "Psychic" },
  { id: "untyped", label: "Untyped" },
  { id: "nonlethal", label: "Nonlethal (Keep Type)" },
  { id: "lethal", label: "Lethal (Strip Nonlethal)" }
];

export const DR_BYPASS_TYPES = [
  { id: "none", label: "None (Unbypassable)" },
  { id: "magic", label: "Magic" },
  { id: "adamantine", label: "Adamantine" },
  { id: "silver", label: "Silver" },
  { id: "coldiron", label: "Cold Iron" },
  { id: "good", label: "Good" },
  { id: "evil", label: "Evil" },
  { id: "lawful", label: "Lawful" },
  { id: "chaotic", label: "Chaotic" },
  { id: "epic", label: "Epic" },
  { id: "bludgeoning", label: "Bludgeoning" },
  { id: "piercing", label: "Piercing" },
  { id: "slashing", label: "Slashing" },
  { id: "fire", label: "Fire" },
  { id: "cold", label: "Cold" },
  { id: "electricity", label: "Electricity" },
  { id: "acid", label: "Acid" },
  { id: "sonic", label: "Sonic" },
  { id: "force", label: "Force" }
];

export const CONVERSION_MODES = [
  { id: "out_dmg_inc", label: "Out: % Damage Increase" },
  { id: "out_convert", label: "Out: Convert %" },
  { id: "out_extra", label: "Out: Gain Extra %" },
  { id: "out_pen_flat", label: "Out: Penetrate Flat DR/ER" },
  { id: "out_pen_pct", label: "Out: Penetrate % DR/ER" },
  { id: "out_leech_hp", label: "Out: % Life Leech (HP)" },
  { id: "out_leech_temp", label: "Out: % Temp HP on Hit" },
  { id: "in_convert", label: "In: Taken Convert %" },
  { id: "in_pct_dr", label: "In: % Damage Reduction" },
  { id: "in_fortification", label: "In: Fortification (% Crit Red.)" }
];

export const QUICK_MODIFIER_PRESETS = [
  { label: "Out: +15% Physical Damage", rule: { mode: "out_dmg_inc", percentFormula: "15", sourceType: "physical", scope: "global" } },
  { label: "Out: +15% Fire Damage", rule: { mode: "out_dmg_inc", percentFormula: "15", sourceType: "fire", scope: "global" } },
  { label: "Out: 25% Physical -> Fire", rule: { mode: "out_convert", percentFormula: "25", sourceType: "physical", targetType: "fire", asNonlethal: false, scope: "item" } },
  { label: "Out: +10% Physical as Extra Cold", rule: { mode: "out_extra", percentFormula: "10", sourceType: "physical", targetType: "cold", asNonlethal: false, scope: "global" } },
  { label: "Out: 25% Slashing -> Nonlethal", rule: { mode: "out_convert", percentFormula: "25", sourceType: "slashing", targetType: "nonlethal", asNonlethal: true, scope: "item" } },
  { label: "Out: Penetrate 20% Fire Res/DR", rule: { mode: "out_pen_pct", percentFormula: "20", sourceType: "fire", scope: "global" } },
  { label: "Out: Penetrate 20 Flat Physical DR", rule: { mode: "out_pen_flat", percentFormula: "20", sourceType: "physical", scope: "item" } },
  { label: "Out: 8% Physical Life Leech", rule: { mode: "out_leech_hp", percentFormula: "8", sourceType: "physical", scope: "item" } },
  { label: "Out: 10% Damage as Temp HP", rule: { mode: "out_leech_temp", percentFormula: "10", sourceType: "all", scope: "global" } },
  { label: "In: 25% Fire Taken -> Cold", rule: { mode: "in_convert", percentFormula: "25", sourceType: "fire", targetType: "cold", asNonlethal: false, scope: "global" } },
  { label: "In: 10% Physical DR / Magic", rule: { mode: "in_pct_dr", percentFormula: "10", sourceType: "physical", bypass: "magic", scope: "global" } },
  { label: "In: 10% Fire DR (Unbypassable)", rule: { mode: "in_pct_dr", percentFormula: "10", sourceType: "fire", bypass: "none", scope: "global" } },
  { label: "In: 35% Smooth Fortification", rule: { mode: "in_fortification", percentFormula: "35", sourceType: "all", scope: "global" } }
];

const TYPE_LABEL_MAP = Object.fromEntries([
  ...CONVERSION_SOURCE_TYPES.map(t => [t.id, t.label]),
  ...CONVERSION_TARGET_TYPES.map(t => [t.id, t.label]),
  ...DR_BYPASS_TYPES.map(t => [t.id, t.label])
]);

const SHORT_LABEL_MAP = {
  all: "All",
  physical: "Phys",
  elemental: "Elem",
  bludgeoning: "Bludg",
  piercing: "Pierc",
  slashing: "Slash",
  fire: "Fire",
  cold: "Cold",
  electricity: "Elec",
  acid: "Acid",
  sonic: "Sonic",
  force: "Force",
  positive: "Pos",
  negative: "Neg",
  precision: "Prec",
  psychic: "Psychic",
  untyped: "Untyped",
  nonlethal: "Nonlethal",
  lethal: "Lethal",
  none: "—",
  magic: "Magic",
  adamantine: "Adamantine",
  silver: "Silver",
  coldiron: "Cold Iron",
  good: "Good",
  evil: "Evil",
  lawful: "Lawful",
  chaotic: "Chaotic",
  epic: "Epic"
};

const TYPE_ALIASES = {
  b: "bludgeoning",
  bludg: "bludgeoning",
  bludgeoning: "bludgeoning",
  p: "piercing",
  pierc: "piercing",
  piercing: "piercing",
  s: "slashing",
  slash: "slashing",
  slashing: "slashing",
  phys: "physical",
  physical: "physical",
  elem: "elemental",
  elemental: "elemental",
  fire: "fire",
  cold: "cold",
  ice: "cold",
  elec: "electricity",
  electric: "electricity",
  electricity: "electricity",
  lightning: "electricity",
  acid: "acid",
  sonic: "sonic",
  sound: "sonic",
  force: "force",
  pos: "positive",
  positive: "positive",
  neg: "negative",
  negative: "negative",
  prec: "precision",
  precision: "precision",
  psychic: "psychic",
  mental: "psychic",
  untyped: "untyped",
  nl: "nonlethal",
  nonlethal: "nonlethal",
  "non-lethal": "nonlethal",
  lethal: "lethal",
  all: "all"
};

const BYPASS_ALIASES = {
  "": "none",
  "-": "none",
  "—": "none",
  none: "none",
  magic: "magic",
  adamantine: "adamantine",
  silver: "silver",
  alchemicalsilver: "silver",
  "alchemical silver": "silver",
  coldiron: "coldiron",
  "cold iron": "coldiron",
  good: "good",
  evil: "evil",
  lawful: "lawful",
  chaotic: "chaotic",
  epic: "epic",
  b: "bludgeoning",
  bludgeoning: "bludgeoning",
  p: "piercing",
  piercing: "piercing",
  s: "slashing",
  slashing: "slashing",
  fire: "fire",
  cold: "cold",
  electricity: "electricity",
  acid: "acid",
  sonic: "sonic",
  force: "force"
};

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function makeRuleId() {
  const rnd = (typeof foundry !== "undefined" && foundry?.utils?.randomID)
    ? foundry.utils.randomID(6)
    : Math.random().toString(36).slice(2, 8);
  return `dc_${rnd}`;
}

function _getSetting(key, fallback) {
  try {
    const val = globalThis.game?.settings?.get?.(MODULE_ID, key);
    return val !== undefined ? val : fallback;
  } catch (e) {
    return fallback;
  }
}

function _getNumSetting(key, fallback) {
  const val = _getSetting(key, fallback);
  if (typeof val === "boolean" || val === null || val === undefined || val === "") return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function isDamageConversionEnabled() { return _getSetting("enableDamageConversion", true) !== false; }
export function getDamageConversionExtraBase() {
  const v = _getSetting("damageConversionExtraBase", "pre");
  return (v === "pre" || v === "post") ? v : "pre";
}
export function getPctDrMaxCap() { return Math.max(0, Math.min(100, _getNumSetting("pctDrMaxCap", 50))); }
export function getPctDrStackingMode() {
  const v = _getSetting("pctDrStackingMode", "additive");
  return (v === "additive" || v === "multiplicative") ? v : "additive";
}
export function getFortificationMaxCap() { return Math.max(0, Math.min(100, _getNumSetting("fortificationMaxCap", 100))); }
export function isGlancingBlowsEnabled() { return _getSetting("enableGlancingBlows", true) !== false; }
export function getGlancingBlowMargin() { return Math.max(1, _getNumSetting("glancingBlowMargin", 15)); }
export function getGlancingBlowDamagePct() { return Math.max(5, Math.min(95, _getNumSetting("glancingBlowDamagePct", 50))); }
export function shouldAutoApplyLeech() { return Boolean(_getSetting("autoApplyLeechOnDamage", false)); }
export function shouldPostIncomingConversionNotice() { return _getSetting("damageConversionPostIncomingNotice", true) !== false; }

function _registerSettingSafe(key, config) {
  try {
    if (!game.settings.settings.has(`${MODULE_ID}.${key}`)) {
      game.settings.register(MODULE_ID, key, config);
    }
  } catch (e) {
    console.warn(`[${MODULE_ID}] Combat modifier setting warning (${key}):`, e);
  }
}

export function registerDamageConversionSettings() {
  _registerSettingSafe("enableDamageConversion", {
    name: "Enable D200 Combat Modifiers Engine",
    hint: "Enables Damage Conversion, Gain Extra %, % Damage Reduction, DR/ER Penetration, Smooth Fortification, and % Life Leech.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  _registerSettingSafe("damageConversionExtraBase", {
    name: "Combat Mods: 'Gain Extra %' Calculation Base",
    hint: "Choose whether 'Gain X% as Extra Damage' calculates off Pre-Conversion original damage or Post-Conversion remaining damage.",
    scope: "world",
    config: true,
    type: String,
    default: "pre",
    choices: {
      pre: "Pre-Conversion Original Damage",
      post: "Post-Conversion Remaining Damage"
    }
  });

  _registerSettingSafe("pctDrMaxCap", {
    name: "Combat Mods: % Damage Reduction Max Cap (%)",
    hint: "Maximum total % Damage Reduction a character can stack per damage type (applied AFTER flat DR/ER, minimum 1 damage unless 100%).",
    scope: "world",
    config: true,
    type: Number,
    default: 50,
    range: { min: 10, max: 100, step: 5 }
  });

  _registerSettingSafe("pctDrStackingMode", {
    name: "Combat Mods: % Damage Reduction Stacking",
    hint: "Additive sums sources up to the cap (default). Multiplicative applies diminishing returns.",
    scope: "world",
    config: true,
    type: String,
    default: "additive",
    choices: {
      additive: "Additive (Up to Cap)",
      multiplicative: "Multiplicative (Diminishing Returns)"
    }
  });

  _registerSettingSafe("fortificationMaxCap", {
    name: "Combat Mods: Smooth Fortification Cap (%)",
    hint: "Maximum % reduction to bonus critical hit damage from Smooth Fortification.",
    scope: "world",
    config: true,
    type: Number,
    default: 100,
    range: { min: 10, max: 100, step: 5 }
  });

  _registerSettingSafe("enableGlancingBlows", {
    name: "Combat Mods: Enable Glancing Blows (Attack Margin)",
    hint: "When an attack misses target AC within the Glancing Margin (not a fumble), the chat card offers a Glancing Blow partial damage apply option.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  _registerSettingSafe("glancingBlowMargin", {
    name: "Combat Mods: Glancing Blow Margin (d200)",
    hint: "Maximum points below target AC on a d200 roll that counts as a Glancing Blow (auto-scales to 1/10 in classic 1x mode).",
    scope: "world",
    config: true,
    type: Number,
    default: 15,
    range: { min: 5, max: 50, step: 1 }
  });

  _registerSettingSafe("glancingBlowDamagePct", {
    name: "Combat Mods: Glancing Blow Damage (%)",
    hint: "Percentage of normal hit damage dealt on a Glancing Blow (no critical bonus or rider effects).",
    scope: "world",
    config: true,
    type: Number,
    default: 50,
    range: { min: 10, max: 90, step: 5 }
  });

  _registerSettingSafe("autoApplyLeechOnDamage", {
    name: "Combat Mods: Auto-Apply Life Leech / Temp HP",
    hint: "Automatically heal or grant Temp HP to the attacker when applying damage from a D200 card (if off, use the 1-click Leech button on the card).",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });

  _registerSettingSafe("damageConversionPostIncomingNotice", {
    name: "Combat Mods: Post Incoming Mitigation Chat Notice",
    hint: "Posts a concise chat breakdown whenever Incoming Conversion, Flat DR/Penetration, % DR, or Smooth Fortification modifies incoming damage.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });
}

// ─── HIGH-POWER / EUREKA D200 MODIFIER CATALOG (SHARED WITH SKILLS & GM TOOLS) ─

export const HIGH_POWER_D200_COMBAT_MODS = [
  // Weapons
  { id: "hp_ember_edge", categories: ["weapon"], minTier: "standard", title: "Emberforged Conversion", rule: { mode: "out_convert", percentFormula: "20", sourceType: "physical", targetType: "fire", scope: "item" } },
  { id: "hp_keen_might", categories: ["weapon"], minTier: "standard", title: "Tempered Force (+% Physical)", rule: { mode: "out_dmg_inc", percentFormula: "12", sourceType: "physical", scope: "item" } },
  { id: "hp_elem_focus", categories: ["wondrous"], minTier: "standard", title: "Elemental Conduit (+% Elemental)", rule: { mode: "out_dmg_inc", percentFormula: "15", sourceType: "elemental", scope: "global" } },
  { id: "hp_frost_conduit", categories: ["weapon"], minTier: "standard", title: "Frostbite Conduit", rule: { mode: "out_extra", percentFormula: "10", sourceType: "physical", targetType: "cold", scope: "item" } },
  { id: "hp_storm_surge", categories: ["weapon"], minTier: "standard", title: "Stormcharged Arc", rule: { mode: "out_extra", percentFormula: "10", sourceType: "physical", targetType: "electricity", scope: "item" } },
  { id: "hp_force_edge", categories: ["weapon"], minTier: "high", title: "Aether-Etched Edge", rule: { mode: "out_convert", percentFormula: "25", sourceType: "physical", targetType: "force", scope: "item" } },
  { id: "hp_armor_pierce_flat", categories: ["weapon"], minTier: "standard", title: "Rending Temper", rule: { mode: "out_pen_flat", percentFormula: "15", sourceType: "physical", scope: "item" } },
  { id: "hp_armor_pierce_pct", categories: ["weapon"], minTier: "high", title: "Sunder-Core Penetration", rule: { mode: "out_pen_pct", percentFormula: "20", sourceType: "physical", scope: "item" } },
  { id: "hp_elem_pen_pct", categories: ["weapon", "wondrous"], minTier: "high", title: "Prismatic Piercing", rule: { mode: "out_pen_pct", percentFormula: "20", sourceType: "elemental", scope: "global" } },
  { id: "hp_bloodsteel_leech", categories: ["weapon"], minTier: "high", title: "Siphoning Bloodsteel", rule: { mode: "out_leech_hp", percentFormula: "8", sourceType: "physical", scope: "item" } },
  { id: "hp_vanguard_temp", categories: ["weapon", "shield"], minTier: "standard", title: "Bulwark Siphon", rule: { mode: "out_leech_temp", percentFormula: "8", sourceType: "physical", scope: "global" } },
  { id: "hp_concussive_nl", categories: ["weapon"], minTier: "standard", title: "Concussive Dampener", rule: { mode: "out_convert", percentFormula: "20", sourceType: "physical", targetType: "nonlethal", asNonlethal: true, scope: "item" } },
  { id: "hp_psychic_echo", categories: ["weapon", "wondrous"], minTier: "eureka", title: "Mind-Echo Resonance", rule: { mode: "out_extra", percentFormula: "12", sourceType: "all", targetType: "psychic", scope: "global" } },

  // Armor & Shields
  { id: "hp_aegis_phys_magic", categories: ["armor", "shield"], minTier: "standard", title: "Aegis Plating", rule: { mode: "in_pct_dr", percentFormula: "8", sourceType: "physical", bypass: "magic", scope: "global" } },
  { id: "hp_aegis_phys_adam", categories: ["armor", "shield"], minTier: "high", title: "Adamantine-Weave Mitigation", rule: { mode: "in_pct_dr", percentFormula: "10", sourceType: "physical", bypass: "adamantine", scope: "global" } },
  { id: "hp_aegis_elem", categories: ["armor", "shield", "wondrous"], minTier: "high", title: "Elemental Dampening Ward", rule: { mode: "in_pct_dr", percentFormula: "10", sourceType: "elemental", bypass: "none", scope: "global" } },
  { id: "hp_unyielding_dr", categories: ["armor"], minTier: "eureka", title: "Unyielding Bastion", rule: { mode: "in_pct_dr", percentFormula: "12", sourceType: "all", bypass: "none", scope: "global" } },
  { id: "hp_smooth_fort_20", categories: ["armor", "shield"], minTier: "standard", title: "Reinforced Vitals", rule: { mode: "in_fortification", percentFormula: "20", sourceType: "all", scope: "global" } },
  { id: "hp_smooth_fort_35", categories: ["armor", "shield"], minTier: "high", title: "Masterwork Fortification", rule: { mode: "in_fortification", percentFormula: "35", sourceType: "all", scope: "global" } },
  { id: "hp_thermal_shift", categories: ["armor", "wondrous"], minTier: "standard", title: "Thermal Inversion Weave", rule: { mode: "in_convert", percentFormula: "25", sourceType: "fire", targetType: "cold", scope: "global" } },
  { id: "hp_frost_shift", categories: ["armor", "wondrous"], minTier: "standard", title: "Cryo-Thermal Redirect", rule: { mode: "in_convert", percentFormula: "25", sourceType: "cold", targetType: "fire", scope: "global" } },
  { id: "hp_kinetic_cushion", categories: ["armor", "wondrous"], minTier: "standard", title: "Kinetic Cushioning", rule: { mode: "in_convert", percentFormula: "20", sourceType: "physical", targetType: "nonlethal", asNonlethal: true, scope: "global" } },

  // Wondrous / Accessories
  { id: "hp_siphon_ring", categories: ["wondrous"], minTier: "high", title: "Vampiric Signet", rule: { mode: "out_leech_hp", percentFormula: "6", sourceType: "all", scope: "global" } },
  { id: "hp_arcane_ward", categories: ["wondrous"], minTier: "eureka", title: "Null-Force Refraction", rule: { mode: "in_convert", percentFormula: "20", sourceType: "elemental", targetType: "force", scope: "global" } }
];

/**
 * Rolls an optional rare/high-power D200 Combat Modifier appropriate for a crafted or forged item.
 * Returns `{ id, title, summary, rule }` or `null`.
 */
export function rollHighPowerD200Modifier({ itemType = "weapon", tier = "standard", rng = Math.random } = {}) {
  const cat = /shield/i.test(itemType)
    ? "shield"
    : /armor/i.test(itemType)
      ? "armor"
      : /weapon|ammo/i.test(itemType)
        ? "weapon"
        : "wondrous";

  const tierRank = { standard: 1, high: 2, eureka: 3 }[tier] || 1;
  const pool = HIGH_POWER_D200_COMBAT_MODS.filter(m =>
    m.categories.includes(cat) && (({ standard: 1, high: 2, eureka: 3 }[m.minTier] || 1) <= tierRank)
  );
  if (pool.length === 0) return null;

  const pick = pool[Math.floor(rng() * pool.length)];
  const baseVal = Number(pick.rule.percentFormula || 10);
  // Eureka rolls get a small granular boost (+20% to +35% on the mod value, capped sensibly)
  const scaledVal = tier === "eureka"
    ? Math.min(pick.rule.mode === "in_pct_dr" ? 20 : 50, Math.round(baseVal * (1.2 + rng() * 0.15)))
    : baseVal;

  const rule = {
    id: makeRuleId(),
    ...pick.rule,
    percentFormula: String(scaledVal),
    enabled: true,
    label: pick.title
  };

  return {
    id: pick.id,
    title: pick.title,
    summary: formatRuleSummary({ ...rule, percent: scaledVal }, { short: false }),
    rule
  };
}

// ─── DAMAGE TYPE & BYPASS NORMALIZATION ───────────────────────────────────

export function normalizeDamageTypeKey(raw) {
  if (!raw) return null;
  const cleaned = String(raw).trim().toLowerCase().replace(/^pf1\.damagetype\./, "");
  return TYPE_ALIASES[cleaned] || cleaned || null;
}

export function normalizeBypassKey(raw) {
  if (!raw) return "none";
  const cleaned = String(raw).trim().toLowerCase().replace(/^pf1\.(material|alignment|damagetype)\./, "");
  return BYPASS_ALIASES[cleaned] || cleaned || "none";
}

export function formatDamageTypeLabel(typeKey, { short = false } = {}) {
  const k = normalizeDamageTypeKey(typeKey) || normalizeBypassKey(typeKey) || "untyped";
  if (short) return SHORT_LABEL_MAP[k] || (k.charAt(0).toUpperCase() + k.slice(1));
  return TYPE_LABEL_MAP[k] || (k.charAt(0).toUpperCase() + k.slice(1));
}

export function formatInstanceLabel(inst, { short = false } = {}) {
  const types = Array.isArray(inst.types) && inst.types.length > 0 ? inst.types : ["untyped"];
  const typeText = types.map(t => formatDamageTypeLabel(t, { short })).join("/");
  return inst.nonlethal ? `${typeText} (Nonlethal)` : typeText;
}

function _collectRawTypes(val, outSet) {
  if (!val) return;
  if (typeof val === "string") {
    val.split(/[,;/|]+/).forEach(part => {
      const k = normalizeDamageTypeKey(part);
      if (k) outSet.add(k);
    });
    return;
  }
  if (val instanceof Set || Array.isArray(val)) {
    for (const entry of val) _collectRawTypes(entry, outSet);
    return;
  }
  if (typeof val === "object") {
    if (val.values) _collectRawTypes(val.values, outSet);
    if (val.standard) _collectRawTypes(val.standard, outSet);
    if (val.custom) _collectRawTypes(val.custom, outSet);
    if (val.names) _collectRawTypes(val.names, outSet);
  }
}

export function normalizeDamageInstance(raw, defaultNonlethal = false) {
  if (!raw) return null;
  const value = Math.round(Number(raw.value ?? raw.total ?? raw.amount ?? 0));
  if (!Number.isFinite(value) || value <= 0) return null;

  const typeSet = new Set();
  _collectRawTypes(raw.types, typeSet);
  _collectRawTypes(raw.damageTypes, typeSet);
  _collectRawTypes(raw.damageType, typeSet);
  _collectRawTypes(raw.type, typeSet);
  _collectRawTypes(raw.options?.damageType, typeSet);
  _collectRawTypes(raw.options?.types, typeSet);
  _collectRawTypes(raw.options?.damageTypes, typeSet);

  if (typeSet.size === 0 && typeof (raw.flavor || raw.options?.flavor) === "string") {
    const fl = String(raw.flavor || raw.options?.flavor).toLowerCase();
    for (const [alias, canon] of Object.entries(TYPE_ALIASES)) {
      if (alias.length <= 2) continue;
      if (new RegExp(`\\b${alias.replace("-", "[-\\s]?")}\\b`, "i").test(fl)) {
        typeSet.add(canon);
      }
    }
  }

  const nonlethal = Boolean(
    raw.nonlethal
    || raw.isNonlethal
    || raw.asNonlethal
    || raw.options?.nonlethal
    || raw.options?.asNonlethal
    || typeSet.has("nonlethal")
    || defaultNonlethal
  );
  typeSet.delete("nonlethal");
  typeSet.delete("lethal");

  const types = typeSet.size > 0 ? Array.from(typeSet) : ["untyped"];
  return { value, types, nonlethal };
}

/**
 * Extracts DR bypass traits from an attacking PF1e item + damage instances
 * (material, enhancement bonus overcoming magic/coldiron/silver/adamantine/alignment/epic, alignments, and damage types).
 */
export function extractAttackBypasses(item = null, instances = [], extraBypasses = []) {
  const bypasses = new Set();

  for (const b of (extraBypasses || [])) {
    const nb = normalizeBypassKey(b);
    if (nb && nb !== "none") bypasses.add(nb);
  }

  for (const inst of (instances || [])) {
    for (const t of (inst.types || [])) {
      const nb = normalizeBypassKey(t);
      if (nb && nb !== "none") bypasses.add(nb);
    }
  }

  if (item) {
    const sys = item.system || {};
    const is10x = Boolean(item.flags?.[MODULE_ID]?.is10xScaled || _getSetting("enable10xGranularity", true));
    const enhRaw = Number(sys.enh ?? 0);
    // Normalize enhancement bonus to classic +1..+6 scale for PF1e DR bypass thresholds
    const enhTier = is10x && enhRaw >= 10 ? Math.floor(enhRaw / 10) : enhRaw;
    if (enhRaw > 0 || item.type === "spell") bypasses.add("magic");
    if (enhTier >= 3) { bypasses.add("silver"); bypasses.add("coldiron"); }
    if (enhTier >= 4) bypasses.add("adamantine");
    if (enhTier >= 5) { bypasses.add("good"); bypasses.add("evil"); bypasses.add("lawful"); bypasses.add("chaotic"); }
    if (enhTier >= 6) bypasses.add("epic");

    // Material fields in PF1e v12
    const matNormal = sys.material?.normal?.value ?? sys.material?.value ?? "";
    const matAddons = sys.material?.addon ?? [];
    for (const m of [matNormal, ...(Array.isArray(matAddons) ? matAddons : Array.from(matAddons || []))]) {
      const nm = normalizeBypassKey(m);
      if (nm && nm !== "none") bypasses.add(nm);
    }

    // Alignments on weapon/action
    const aligns = sys.alignments || {};
    for (const [k, v] of Object.entries(aligns)) {
      if (v) {
        const na = normalizeBypassKey(k);
        if (na && na !== "none") bypasses.add(na);
      }
    }
  }

  return Array.from(bypasses);
}

// ─── FORMULA EVALUATION & RULE COLLECTION ─────────────────────────────────

export function evaluatePercentFormula(formula, rollData = {}) {
  if (typeof formula === "number") return Number.isFinite(formula) ? Math.max(0, formula) : 0;
  const raw = String(formula ?? "").trim();
  if (!raw) return 0;
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) return Math.max(0, Number(raw));

  let expr = raw;
  try {
    if (typeof Roll !== "undefined" && typeof Roll.replaceFormulaData === "function") {
      expr = Roll.replaceFormulaData(raw, rollData || {}, { missing: "0", warn: false });
    } else {
      expr = raw.replace(/@([a-zA-Z0-9_.]+)/g, (_m, path) => {
        const val = path.split(".").reduce((acc, k) => (acc != null ? acc[k] : undefined), rollData);
        return Number.isFinite(Number(val)) ? String(Number(val)) : "0";
      });
    }
  } catch (e) {
    expr = raw;
  }

  expr = expr.replace(/\[[^\]]*\]/g, "").trim();
  const sanitized = expr.replace(/\b(floor|ceil|round|min|max|abs)\b/gi, (m) => `Math.${m.toLowerCase()}`);
  const checkOnlySafe = sanitized.replace(/Math\.(floor|ceil|round|min|max|abs)/g, "");
  if (!/^[0-9+\-*/().,\s]+$/.test(checkOnlySafe)) {
    const fallback = parseFloat(expr);
    return Number.isFinite(fallback) ? Math.max(0, fallback) : 0;
  }

  try {
    const val = Function(`"use strict"; return (${sanitized});`)();
    return Number.isFinite(val) ? Math.max(0, Number(val)) : 0;
  } catch (e) {
    return 0;
  }
}

export function isItemActiveForConversion(item, rule, attackItem = null) {
  if (!item || rule?.enabled === false) return false;
  const scope = rule.scope || "global";

  if (scope === "item") {
    return Boolean(attackItem && item.id === attackItem.id);
  }

  const type = String(item.type || "").toLowerCase();
  if (type === "buff") return Boolean(item.system?.active || item.isActive);
  if (["equipment", "weapon", "implant"].includes(type)) {
    return Boolean(item.system?.equipped || item.isActive);
  }
  if (item.system?.disabled === true) return false;
  return true;
}

/**
 * Collects all active D200 Combat Modifier rules for an actor (and optional attacking item).
 */
export function collectActorDamageConversions(actor, attackItem = null) {
  const result = {
    outgoingDmgInc: [],
    outgoingConvert: [],
    outgoingExtra: [],
    outgoingPenFlat: [],
    outgoingPenPct: [],
    outgoingLeechHp: [],
    outgoingLeechTemp: [],
    incomingConvert: [],
    incomingPctDr: [],
    incomingFortification: [],
    rawRules: []
  };
  if (!actor) return result;

  let rollData = {};
  try {
    rollData = typeof actor.getRollData === "function" ? actor.getRollData() : (actor.system || {});
  } catch (e) {
    rollData = actor.system || {};
  }

  const seenItemIds = new Set();
  const itemsToScan = [];
  if (actor.items) {
    const list = Array.isArray(actor.items) ? actor.items : Array.from(actor.items);
    for (const it of list) {
      if (!it) continue;
      seenItemIds.add(it.id);
      itemsToScan.push(it);
    }
  }
  if (attackItem && !seenItemIds.has(attackItem.id)) {
    itemsToScan.push(attackItem);
  }

  for (const item of itemsToScan) {
    const rules = item.flags?.[MODULE_ID]?.damageConversions
      ?? (typeof item.getFlag === "function" ? item.getFlag(MODULE_ID, "damageConversions") : null);
    if (!Array.isArray(rules) || rules.length === 0) continue;

    for (const r of rules) {
      if (!r || r.enabled === false) continue;
      if (!isItemActiveForConversion(item, r, attackItem)) continue;

      const pct = evaluatePercentFormula(r.percentFormula ?? r.percent ?? 0, rollData);
      if (pct <= 0) continue;

      const mode = r.mode || "out_convert";
      const sourceType = normalizeDamageTypeKey(r.sourceType) || (mode === "in_fortification" ? "all" : "physical");
      const targetType = normalizeDamageTypeKey(r.targetType) || "fire";
      const bypass = normalizeBypassKey(r.bypass || "none");
      const asNonlethal = Boolean(r.asNonlethal || targetType === "nonlethal");

      const resolved = {
        id: r.id || makeRuleId(),
        mode,
        sourceType,
        targetType,
        bypass,
        asNonlethal,
        percent: pct,
        scope: r.scope || "global",
        sourceItemId: item.id,
        sourceItemName: item.name || "Unknown",
        label: r.label || ""
      };

      result.rawRules.push(resolved);
      if (mode === "out_dmg_inc") result.outgoingDmgInc.push(resolved);
      else if (mode === "out_convert") result.outgoingConvert.push(resolved);
      else if (mode === "out_extra") result.outgoingExtra.push(resolved);
      else if (mode === "out_pen_flat") result.outgoingPenFlat.push(resolved);
      else if (mode === "out_pen_pct") result.outgoingPenPct.push(resolved);
      else if (mode === "out_leech_hp") result.outgoingLeechHp.push(resolved);
      else if (mode === "out_leech_temp") result.outgoingLeechTemp.push(resolved);
      else if (mode === "in_convert") result.incomingConvert.push(resolved);
      else if (mode === "in_pct_dr") result.incomingPctDr.push(resolved);
      else if (mode === "in_fortification") result.incomingFortification.push(resolved);
    }
  }

  return result;
}

export function formatRuleSummary(rule, { short = true } = {}) {
  const num = Number.isInteger(rule.percent) ? rule.percent : Number(rule.percent).toFixed(1).replace(/\.0$/, "");
  const src = formatDamageTypeLabel(rule.sourceType, { short });
  let dst = formatDamageTypeLabel(rule.targetType, { short });
  if (rule.asNonlethal && rule.targetType !== "nonlethal" && rule.targetType !== "lethal") {
    dst = `${dst} (NL)`;
  }

  switch (rule.mode) {
    case "out_dmg_inc": return `+${num}% ${src} Dmg`;
    case "out_extra": return `+${num}% ${src} as ${dst}`;
    case "out_pen_flat": return `Pen ${num} Flat ${src}`;
    case "out_pen_pct": return `Pen ${num}% ${src}`;
    case "out_leech_hp": return `${num}% ${src} Leech`;
    case "out_leech_temp": return `${num}% ${src} Temp HP`;
    case "in_pct_dr": {
      const byp = rule.bypass && rule.bypass !== "none" ? ` / ${formatDamageTypeLabel(rule.bypass, { short })}` : "";
      return `${num}% ${src} DR${byp}`;
    }
    case "in_fortification": return `${num}% Fortification`;
    default: return `${num}% ${src} -> ${dst}`;
  }
}

// ─── SINGLE-PASS LOSS-LESS CONVERSION ENGINE ──────────────────────────────

export function doesSourceMatchInstance(sourceType, inst) {
  const src = normalizeDamageTypeKey(sourceType);
  if (!src || !inst) return false;
  if (src === "all") return true;
  if (src === "nonlethal") return inst.nonlethal === true;

  const types = Array.isArray(inst.types) && inst.types.length > 0 ? inst.types : ["untyped"];
  if (src === "physical") return types.some(t => PHYSICAL_TYPES.includes(t) || t === "physical");
  if (src === "elemental") return types.some(t => ELEMENTAL_TYPES.includes(t) || t === "elemental");
  if (src === "untyped") return types.length === 0 || types.includes("untyped");
  return types.includes(src);
}

function _resolveTargetOutcome(rule, inst) {
  const baseTypes = Array.isArray(inst.types) && inst.types.length > 0 ? [...inst.types] : ["untyped"];
  const tgt = normalizeDamageTypeKey(rule.targetType) || "untyped";

  if (tgt === "nonlethal") return { types: baseTypes, nonlethal: true };
  if (tgt === "lethal") return { types: baseTypes, nonlethal: false };

  let nonlethal;
  if (rule.asNonlethal) nonlethal = true;
  else if (normalizeDamageTypeKey(rule.sourceType) === "nonlethal") nonlethal = false;
  else nonlethal = Boolean(inst.nonlethal);
  return { types: [tgt], nonlethal };
}

function _bucketKey(types, nonlethal) {
  const sorted = [...(types?.length ? types : ["untyped"])].map(t => normalizeDamageTypeKey(t) || "untyped").sort();
  return `${sorted.join("+")}|${nonlethal ? "NL" : "L"}`;
}

function _largestRemainderSplit(total, shares) {
  const exact = shares.map(s => (total * s.pct) / 100);
  const floored = exact.map(v => Math.floor(v));
  let remainder = total - floored.reduce((a, b) => a + b, 0);

  const ranked = exact
    .map((v, idx) => ({ idx, frac: v - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < ranked.length && remainder > 0; i++) {
    floored[ranked[i].idx] += 1;
    remainder -= 1;
  }
  return floored;
}

export function resolveDamageConversion(rawInstances = [], rules = {}, options = {}) {
  const extraBaseMode = options.extraBaseMode || getDamageConversionExtraBase() || "pre";
  const dmgIncRules = Array.isArray(rules.dmgInc) ? rules.dmgInc : [];
  const convertRules = Array.isArray(rules.convert) ? rules.convert : [];
  const extraRules = Array.isArray(rules.extra) ? rules.extra : [];

  const normalizedInputs = rawInstances.map(i => normalizeDamageInstance(i)).filter(Boolean);
  const originalTotal = normalizedInputs.reduce((sum, i) => sum + i.value, 0);

  if (normalizedInputs.length === 0) {
    return {
      changed: false,
      originalInstances: [],
      instances: [],
      originalTotal: 0,
      finalTotal: 0,
      extraTotal: 0,
      extraBaseMode,
      breakdownLines: []
    };
  }

  let anyChanged = false;
  const breakdownLines = [];

  // Step 0: Outgoing % Damage Increase (additive per matching damage type, runs before conversion & extra damage)
  const scaledInputs = normalizedInputs.map(inst => {
    if (dmgIncRules.length === 0) return { ...inst, types: [...inst.types] };
    let totalIncPct = 0;
    for (const r of dmgIncRules) {
      if (doesSourceMatchInstance(r.sourceType, inst)) totalIncPct += Math.max(0, Number(r.percent || 0));
    }
    if (totalIncPct <= 0) return { ...inst, types: [...inst.types] };
    const boosted = Math.max(inst.value, Math.round(inst.value * (1 + totalIncPct / 100)));
    if (boosted !== inst.value) {
      anyChanged = true;
      breakdownLines.push(`${inst.value} -> ${boosted} ${formatInstanceLabel(inst, { short: true })} (+${totalIncPct}%)`);
    }
    return { ...inst, value: boosted, types: [...inst.types] };
  });

  const postConversionInstances = [];

  for (const inst of scaledInputs) {
    const origKey = _bucketKey(inst.types, inst.nonlethal);
    const destMap = new Map();

    for (const r of convertRules) {
      if (!doesSourceMatchInstance(r.sourceType, inst)) continue;
      const out = _resolveTargetOutcome(r, inst);
      const outKey = _bucketKey(out.types, out.nonlethal);
      if (outKey === origKey) continue;

      const existing = destMap.get(outKey);
      if (existing) {
        existing.pct += Number(r.percent || 0);
        existing.sources.add(r.sourceItemName || "Effect");
      } else {
        destMap.set(outKey, {
          key: outKey,
          types: out.types,
          nonlethal: out.nonlethal,
          pct: Number(r.percent || 0),
          sources: new Set([r.sourceItemName || "Effect"])
        });
      }
    }

    if (destMap.size === 0) {
      postConversionInstances.push({ value: inst.value, types: [...inst.types], nonlethal: inst.nonlethal, isExtra: false });
      continue;
    }

    const destBuckets = Array.from(destMap.values());
    const rawTotalPct = destBuckets.reduce((s, b) => s + b.pct, 0);

    let effectiveTotalPct = rawTotalPct;
    if (rawTotalPct > 100) {
      const scale = 100 / rawTotalPct;
      destBuckets.forEach(b => { b.pct = b.pct * scale; });
      effectiveTotalPct = 100;
    }

    const remainPct = Math.max(0, 100 - effectiveTotalPct);
    const splitTargets = [];
    if (remainPct > 0.0001) {
      splitTargets.push({ types: [...inst.types], nonlethal: inst.nonlethal, pct: remainPct, isRemainder: true });
    }
    for (const b of destBuckets) {
      splitTargets.push({ types: b.types, nonlethal: b.nonlethal, pct: b.pct, isRemainder: false });
    }

    const assigned = _largestRemainderSplit(inst.value, splitTargets);
    const partsDesc = [];
    let actuallySplit = false;

    splitTargets.forEach((t, idx) => {
      const amt = assigned[idx];
      if (amt <= 0) return;
      if (!t.isRemainder) actuallySplit = true;
      postConversionInstances.push({ value: amt, types: t.types, nonlethal: t.nonlethal, isExtra: false });
      partsDesc.push(`${amt} ${formatInstanceLabel(t, { short: true })}`);
    });

    if (actuallySplit) {
      anyChanged = true;
      breakdownLines.push(`${inst.value} ${formatInstanceLabel(inst, { short: true })} -> ${partsDesc.join(" + ")}`);
    }
  }

  const extraBasePool = extraBaseMode === "post" ? postConversionInstances : scaledInputs;
  const extraOutputInstances = [];
  let extraTotal = 0;

  if (extraRules.length > 0) {
    for (const baseInst of extraBasePool) {
      for (const r of extraRules) {
        if (!doesSourceMatchInstance(r.sourceType, baseInst)) continue;
        const pct = Number(r.percent || 0);
        if (pct <= 0) continue;

        const out = _resolveTargetOutcome(r, baseInst);
        const amt = Math.round((baseInst.value * pct) / 100);
        if (amt <= 0) continue;

        anyChanged = true;
        extraTotal += amt;
        extraOutputInstances.push({ value: amt, types: out.types, nonlethal: out.nonlethal, isExtra: true });
        breakdownLines.push(`+${amt} ${formatInstanceLabel(out, { short: true })} (${formatRuleSummary(r, { short: true })})`);
      }
    }
  }

  const mergedMap = new Map();
  for (const out of [...postConversionInstances, ...extraOutputInstances]) {
    if (out.value <= 0) continue;
    const key = _bucketKey(out.types, out.nonlethal);
    const existing = mergedMap.get(key);
    if (existing) {
      existing.value += out.value;
      if (out.isExtra) existing.extraPortion = (existing.extraPortion || 0) + out.value;
    } else {
      mergedMap.set(key, {
        value: out.value,
        types: [...out.types],
        nonlethal: Boolean(out.nonlethal),
        extraPortion: out.isExtra ? out.value : 0
      });
    }
  }

  const finalInstances = Array.from(mergedMap.values());
  const finalTotal = finalInstances.reduce((sum, i) => sum + i.value, 0);

  return {
    changed: anyChanged,
    originalInstances: normalizedInputs,
    instances: finalInstances,
    originalTotal,
    finalTotal,
    extraTotal,
    extraBaseMode,
    breakdownLines
  };
}

// ─── FLAT DR/ER PARSING, % DR (AFTER FLAT), PENETRATION, FORTIFICATION & LEECH ─

function _parseActorFlatTraits(actor) {
  const traits = actor?.system?.traits || {};
  const di = new Set();
  const dv = new Set();
  const flatDr = [];
  const flatEres = [];

  _collectRawTypes(traits.di, di);
  _collectRawTypes(traits.dv, dv);

  // PF1e v12 `traits.dr.value` (array of { amount, types: [{ id, operator }] }) or string `traits.dr.custom`
  const drEntries = Array.isArray(traits.dr?.value) ? traits.dr.value : (Array.isArray(traits.dr) ? traits.dr : []);
  for (const e of drEntries) {
    const amt = Number(e?.amount ?? e?.value ?? 0);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    const bypassList = [];
    const rawTypes = Array.isArray(e?.types) ? e.types : [];
    for (const t of rawTypes) {
      const k = normalizeBypassKey(typeof t === "string" ? t : (t?.id ?? t?.value ?? ""));
      if (k && k !== "none") bypassList.push(k);
    }
    const operator = Boolean(e?.operator); // true = AND, false = OR
    flatDr.push({ amount: amt, bypasses: bypassList, requireAll: operator });
  }
  if (typeof traits.dr?.custom === "string" && traits.dr.custom.trim()) {
    traits.dr.custom.split(";").forEach(seg => {
      const m = seg.trim().match(/^(\d+)\s*\/\s*(.+)$/);
      if (m) {
        const amt = Number(m[1]);
        const bText = m[2].trim();
        const requireAll = /\band\b/i.test(bText);
        const bypasses = bText.split(/\b(?:or|and)\b|,/i).map(normalizeBypassKey).filter(b => b && b !== "none");
        if (amt > 0) flatDr.push({ amount: amt, bypasses, requireAll });
      }
    });
  }

  // PF1e v12 `traits.eres.value` (array of { amount, types: [...] }) or `traits.eres.custom`
  const eresEntries = Array.isArray(traits.eres?.value) ? traits.eres.value : (Array.isArray(traits.eres) ? traits.eres : []);
  for (const e of eresEntries) {
    const amt = Number(e?.amount ?? e?.value ?? 0);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    const types = new Set();
    _collectRawTypes(e?.types, types);
    if (types.size > 0) flatEres.push({ amount: amt, types: Array.from(types) });
  }
  if (typeof traits.eres?.custom === "string" && traits.eres.custom.trim()) {
    traits.eres.custom.split(";").forEach(seg => {
      const m = seg.trim().match(/^([a-zA-Z]+)\s+(\d+)$/) || seg.trim().match(/^(\d+)\s+([a-zA-Z]+)$/);
      if (m) {
        const amt = Number(isNaN(Number(m[1])) ? m[2] : m[1]);
        const t = normalizeDamageTypeKey(isNaN(Number(m[1])) ? m[1] : m[2]);
        if (amt > 0 && t) flatEres.push({ amount: amt, types: [t] });
      }
    });
  }

  return { di, dv, flatDr, flatEres };
}

function _isDrEntryBypassed(entryBypasses, requireAll, attackBypassesSet) {
  if (!entryBypasses || entryBypasses.length === 0) return false;
  if (requireAll) return entryBypasses.every(b => attackBypassesSet.has(b));
  return entryBypasses.some(b => attackBypassesSet.has(b));
}

function _getEffectivePenetrationForInstance(inst, penFlatRules = [], penPctRules = []) {
  let flatPen = 0;
  let pctPen = 0;
  for (const r of penFlatRules) {
    if (doesSourceMatchInstance(r.sourceType, inst)) flatPen += Number(r.percent || 0);
  }
  for (const r of penPctRules) {
    if (doesSourceMatchInstance(r.sourceType, inst)) pctPen += Number(r.percent || 0);
  }
  return { flatPen: Math.max(0, flatPen), pctPen: Math.max(0, Math.min(100, pctPen)) };
}

export function computeEffectivePctDrForInstance(inst, pctDrRules = [], attackBypasses = [], options = {}) {
  const cap = options.pctDrMaxCap ?? getPctDrMaxCap();
  const stackMode = options.pctDrStackingMode ?? getPctDrStackingMode();
  const bypassSet = new Set((attackBypasses || []).map(normalizeBypassKey));

  const matched = [];
  for (const r of pctDrRules) {
    if (!doesSourceMatchInstance(r.sourceType, inst)) continue;
    const byp = normalizeBypassKey(r.bypass || "none");
    if (byp !== "none" && bypassSet.has(byp)) continue;
    const pct = Math.max(0, Number(r.percent || 0));
    if (pct > 0) matched.push(pct);
  }

  if (matched.length === 0) return 0;

  let combined = 0;
  if (stackMode === "multiplicative") {
    let keep = 1;
    for (const p of matched) keep *= Math.max(0, 1 - p / 100);
    combined = (1 - keep) * 100;
  } else {
    combined = matched.reduce((a, b) => a + b, 0);
  }

  return Math.max(0, Math.min(cap, combined));
}

export function computeEffectiveFortification(fortRules = [], options = {}) {
  const cap = options.fortificationMaxCap ?? getFortificationMaxCap();
  const raw = (fortRules || []).reduce((s, r) => s + Math.max(0, Number(r.percent || 0)), 0);
  return Math.max(0, Math.min(cap, raw));
}

/**
 * Computes % Life Leech (HP healed) and % Temp HP gained from outgoing damage instances.
 */
export function computeLeechSummary(instances = [], leechHpRules = [], leechTempRules = []) {
  let hpLeech = 0;
  let tempHp = 0;

  for (const inst of (instances || [])) {
    if (!inst || inst.value <= 0) continue;
    let hpPct = 0;
    let tmpPct = 0;
    for (const r of (leechHpRules || [])) {
      if (doesSourceMatchInstance(r.sourceType, inst)) hpPct += Number(r.percent || 0);
    }
    for (const r of (leechTempRules || [])) {
      if (doesSourceMatchInstance(r.sourceType, inst)) tmpPct += Number(r.percent || 0);
    }
    if (hpPct > 0) hpLeech += Math.round((inst.value * hpPct) / 100);
    if (tmpPct > 0) tempHp += Math.round((inst.value * tmpPct) / 100);
  }

  return { hpLeech: Math.max(0, hpLeech), tempHp: Math.max(0, tempHp) };
}

/**
 * Evaluates whether an attack roll qualifies as a Glancing Blow (missed AC within margin, not a fumble).
 */
export function evaluateGlancingBlow({ attackTotal, targetAc, isFumble = false, is10x = true, margin = null, dmgPct = null } = {}) {
  if (isFumble) return { isGlancing: false, missedBy: 0, dmgPct: 0 };
  if (!Number.isFinite(attackTotal) || !Number.isFinite(targetAc)) return { isGlancing: false, missedBy: 0, dmgPct: 0 };
  if (attackTotal >= targetAc) return { isGlancing: false, missedBy: 0, dmgPct: 0 };

  const baseMargin = margin ?? getGlancingBlowMargin();
  const effMargin = is10x ? baseMargin : Math.max(1, Math.round(baseMargin / 10));
  const missedBy = targetAc - attackTotal;
  if (missedBy > 0 && missedBy <= effMargin) {
    return {
      isGlancing: true,
      missedBy,
      effMargin,
      dmgPct: dmgPct ?? getGlancingBlowDamagePct()
    };
  }
  return { isGlancing: false, missedBy, effMargin, dmgPct: 0 };
}

/**
 * Full Incoming Defense Pipeline:
 *   1. Incoming Damage Conversion (pre-resistance)
 *   2. Smooth Fortification (bonus critical damage only)
 *   3. Flat DR / Energy Resistance / Immunity / Vulnerability (minus Attacker Flat & % Penetration)
 *   4. Percentage Damage Reduction (% DR) AFTER Flat DR/ER (minus Attacker % Penetration, min 1 dmg unless 100%)
 */
export function resolveIncomingDefensePipeline(actor, rawInstances = [], options = {}) {
  const normalizedInputs = rawInstances.map(i => normalizeDamageInstance(i)).filter(Boolean);
  const originalTotal = normalizedInputs.reduce((s, i) => s + i.value, 0);
  if (normalizedInputs.length === 0) {
    return {
      changed: false,
      originalInstances: [],
      instances: [],
      originalTotal: 0,
      finalTotal: 0,
      notes: []
    };
  }

  const defMods = options.defenderMods || collectActorDamageConversions(actor);
  const bypasses = Array.isArray(options.bypasses) ? options.bypasses : [];
  const bypassSet = new Set(bypasses.map(normalizeBypassKey));
  const penFlatRules = Array.isArray(options.penFlat) ? options.penFlat : [];
  const penPctRules = Array.isArray(options.penPct) ? options.penPct : [];
  const applyFlatTraits = options.applyFlatTraits !== false;

  const notes = [];
  let changed = false;

  // STEP 1: Incoming Damage Conversion (Pre-Resistance)
  let working = normalizedInputs;
  if (defMods.incomingConvert.length > 0) {
    const convRes = resolveDamageConversion(working, { convert: defMods.incomingConvert });
    if (convRes.changed) {
      changed = true;
      working = convRes.instances;
      notes.push(`Converted: ${convRes.breakdownLines.join("; ")}`);
    }
  }

  // STEP 2: Smooth Fortification (only reduces bonus crit damage portion!)
  let fortReducedTotal = 0;
  if (options.isCrit && defMods.incomingFortification.length > 0) {
    const fortPct = computeEffectiveFortification(defMods.incomingFortification, options);
    const critBonusRatio = Number(options.critBonusRatio ?? 0);
    if (fortPct > 0 && critBonusRatio > 0) {
      working = working.map(inst => {
        const bonusPortion = Math.round(inst.value * critBonusRatio);
        const reduced = Math.round((bonusPortion * fortPct) / 100);
        if (reduced > 0) {
          fortReducedTotal += reduced;
          changed = true;
          return { ...inst, value: Math.max(1, inst.value - reduced) };
        }
        return inst;
      });
      if (fortReducedTotal > 0) {
        notes.push(`Fortification (${fortPct}%): -${fortReducedTotal} bonus crit dmg`);
      }
    }
  }

  // STEP 3: Flat DR / Energy Resistance / Immunity / Vulnerability (BEFORE % DR!)
  const flatTraits = applyFlatTraits ? _parseActorFlatTraits(actor) : { di: new Set(), dv: new Set(), flatDr: [], flatEres: [] };
  let flatReducedTotal = 0;
  let pctDrReducedTotal = 0;
  const finalInstances = [];

  for (const inst of working) {
    let val = inst.value;
    const { flatPen, pctPen } = _getEffectivePenetrationForInstance(inst, penFlatRules, penPctRules);

    if (applyFlatTraits) {
      // Immunity check
      const isImmune = inst.types.some(t => flatTraits.di.has(t));
      if (isImmune) {
        changed = true;
        notes.push(`Immune to ${formatInstanceLabel(inst, { short: true })} (-${val})`);
        continue;
      }

      // Best applicable Flat DR (physical) or Flat Energy Resistance
      let rawFlat = 0;
      const isPhys = inst.types.some(t => PHYSICAL_TYPES.includes(t));
      if (isPhys && flatTraits.flatDr.length > 0) {
        for (const dr of flatTraits.flatDr) {
          if (_isDrEntryBypassed(dr.bypasses, dr.requireAll, bypassSet)) continue;
          if (dr.amount > rawFlat) rawFlat = dr.amount;
        }
      }
      if (flatTraits.flatEres.length > 0) {
        for (const er of flatTraits.flatEres) {
          if (inst.types.some(t => er.types.includes(t)) && er.amount > rawFlat) {
            rawFlat = er.amount;
          }
        }
      }

      if (rawFlat > 0) {
        const effFlat = Math.max(0, Math.round((rawFlat - flatPen) * (1 - pctPen / 100)));
        const blocked = Math.min(val, effFlat);
        val -= blocked;
        if (blocked > 0) {
          flatReducedTotal += blocked;
          changed = true;
        }
        if (effFlat < rawFlat && (flatPen > 0 || pctPen > 0)) {
          notes.push(`Penetration reduced flat DR/ER (${rawFlat} -> ${effFlat})`);
        }
      }

      // Vulnerability (+50%)
      if (val > 0 && inst.types.some(t => flatTraits.dv.has(t))) {
        const extraVuln = Math.floor(val * 0.5);
        val += extraVuln;
        if (extraVuln > 0) {
          changed = true;
          notes.push(`Vulnerability (+${extraVuln} ${formatInstanceLabel(inst, { short: true })})`);
        }
      }
    }

    // STEP 4: Percentage Damage Reduction (% DR) — AFTER Flat DR/ER, min 1 dmg unless 100%
    if (val > 0 && defMods.incomingPctDr.length > 0) {
      const basePctDr = computeEffectivePctDrForInstance(inst, defMods.incomingPctDr, bypasses, options);
      if (basePctDr > 0) {
        const effPctDr = Math.max(0, basePctDr * (1 - pctPen / 100));
        if (effPctDr > 0) {
          let afterPct = Math.round(val * (1 - effPctDr / 100));
          // Enforce minimum 1 damage for hits that passed flat DR unless % DR >= 100%
          if (effPctDr < 100) afterPct = Math.max(1, afterPct);
          else afterPct = 0;

          const pctBlocked = val - afterPct;
          val = afterPct;
          if (pctBlocked > 0) {
            pctDrReducedTotal += pctBlocked;
            changed = true;
          }
        }
      }
    }

    if (val > 0) {
      finalInstances.push({ value: val, types: [...inst.types], nonlethal: Boolean(inst.nonlethal) });
    }
  }

  if (flatReducedTotal > 0) notes.push(`Flat DR/ER: -${flatReducedTotal}`);
  if (pctDrReducedTotal > 0) notes.push(`% DR (post-flat): -${pctDrReducedTotal}`);

  const finalTotal = finalInstances.reduce((s, i) => s + i.value, 0);
  return {
    changed,
    originalInstances: normalizedInputs,
    instances: finalInstances,
    originalTotal,
    finalTotal,
    flatReducedTotal,
    pctDrReducedTotal,
    fortReducedTotal,
    notes
  };
}

// ─── PF1E v12 INSTANCE BRIDGE & APPLY DAMAGE WRAPPER ──────────────────────

export function buildPf1DamageInstances(instances = []) {
  const DamageInstanceCls = globalThis.pf1?.models?.action?.DamageInstance
    || globalThis.pf1?.models?.DamageInstance
    || null;

  return instances.map(inst => {
    const typeList = Array.isArray(inst.types) && inst.types.length > 0 ? inst.types : ["untyped"];
    if (DamageInstanceCls) {
      try {
        return new DamageInstanceCls({ value: inst.value, types: typeList, nonlethal: Boolean(inst.nonlethal) });
      } catch (e) {}
    }
    return {
      value: inst.value,
      types: new Set(typeList),
      damageTypes: [...typeList],
      nonlethal: Boolean(inst.nonlethal),
      isNonlethal: Boolean(inst.nonlethal)
    };
  });
}

export async function applyLeechToActor(attackerActor, { hpLeech = 0, tempHp = 0 } = {}) {
  if (!attackerActor || (hpLeech <= 0 && tempHp <= 0)) return false;
  const updates = {};
  const parts = [];

  if (hpLeech > 0 && attackerActor.system?.attributes?.hp) {
    const cur = Number(attackerActor.system.attributes.hp.value ?? 0);
    const max = Number(attackerActor.system.attributes.hp.max ?? cur);
    const offset = Number(attackerActor.system.attributes.hp.offset ?? 0);
    if (cur < max) {
      const healAmt = Math.min(hpLeech, max - cur);
      if (attackerActor.system.attributes.hp.offset !== undefined) {
        updates["system.attributes.hp.offset"] = Math.min(0, offset + healAmt);
      } else {
        updates["system.attributes.hp.value"] = cur + healAmt;
      }
      parts.push(`+${healAmt} HP`);
    }
  }

  if (tempHp > 0 && attackerActor.system?.attributes?.hp) {
    const curTemp = Number(attackerActor.system.attributes.hp.temp ?? 0);
    if (tempHp > curTemp) {
      updates["system.attributes.hp.temp"] = tempHp;
      parts.push(`${tempHp} Temp HP`);
    }
  }

  if (Object.keys(updates).length > 0 && typeof attackerActor.update === "function") {
    await attackerActor.update(updates);
    globalThis.ui?.notifications?.info?.(`${attackerActor.name} gained ${parts.join(" & ")} from Leech.`);
    return true;
  }
  return false;
}

export async function applyConvertedInstancesToActor(actor, instances, {
  multiplier = 1,
  message = null,
  bypasses = [],
  penFlat = [],
  penPct = [],
  isCrit = false,
  critBonusRatio = 0,
  attackerActor = null,
  leechHpRules = [],
  leechTempRules = [],
  alreadyIncomingConverted = false
} = {}) {
  if (!actor || !Array.isArray(instances) || instances.length === 0) return null;

  const scaled = instances
    .map(inst => ({
      value: Math.floor(inst.value * multiplier),
      types: [...(inst.types || ["untyped"])],
      nonlethal: Boolean(inst.nonlethal)
    }))
    .filter(inst => inst.value > 0);

  if (scaled.length === 0) return null;

  const total = scaled.reduce((s, i) => s + i.value, 0);
  const res = await actor.applyDamage(total, {
    instances: buildPf1DamageInstances(scaled),
    asNonlethal: scaled.every(i => i.nonlethal),
    message,
    _d200OutgoingApplied: true,
    _d200IncomingConverted: alreadyIncomingConverted,
    _d200Bypasses: bypasses,
    _d200PenFlat: penFlat,
    _d200PenPct: penPct,
    _d200IsCrit: isCrit,
    _d200CritBonusRatio: critBonusRatio
  });

  if (shouldAutoApplyLeech() && attackerActor && (leechHpRules.length > 0 || leechTempRules.length > 0)) {
    const leech = computeLeechSummary(scaled, leechHpRules, leechTempRules);
    if (leech.hpLeech > 0 || leech.tempHp > 0) {
      await applyLeechToActor(attackerActor, leech);
    }
  }

  return res;
}

export function registerDamageConversionWrappers() {
  if (typeof libWrapper === "undefined") return;
  const ActorCls = globalThis.CONFIG?.Actor?.documentClass;
  if (!ActorCls?.prototype?.applyDamage) return;

  libWrapper.register(MODULE_ID, "CONFIG.Actor.documentClass.prototype.applyDamage", async function (wrapped, value, options = {}) {
    const opts = options && typeof options === "object" ? { ...options } : {};
    const numVal = Number(value ?? 0);

    // Optional Combat Gear Wear Marks for untargeted hits & crits (runs even if Damage Conversion is OFF!)
    if (
      numVal > 0
      && !opts._d200IncomingConverted
      && !opts._d200WearProcessed
      && !opts._vaTargetedRegion
      && isGearWearEnabled()
    ) {
      opts._d200WearProcessed = true;
      const isCritWear = Boolean(opts._d200IsCrit || opts.isCritical);
      processIncomingUntargetedArmorWear(this, numVal, { isCrit: isCritWear }).catch(() => {});
    }

    if (!isDamageConversionEnabled()) return wrapped(value, opts);

    if (opts._d200IncomingConverted || numVal < 0) {
      return wrapped(value, opts);
    }

    const cardMeta = opts.message?.flags?.[MODULE_ID]?.damageConversion || null;

    let incomingInstances = [];
    if (Array.isArray(opts.instances) && opts.instances.length > 0) {
      incomingInstances = opts.instances
        .map(inst => normalizeDamageInstance(inst, Boolean(opts.asNonlethal)))
        .filter(Boolean);
    } else if (cardMeta && !opts._d200OutgoingApplied) {
      const flat = cardMeta.attacks?.[0]?.normal?.instances || [];
      if (flat.length > 0) {
        const cardTotal = flat.reduce((s, i) => s + i.value, 0);
        const mult = (numVal > 0 && cardTotal > 0 && Math.abs(numVal - cardTotal) > 1) ? (numVal / cardTotal) : 1;
        incomingInstances = flat
          .map(i => ({
            value: Math.max(0, Math.round(i.value * mult)),
            types: [...i.types],
            nonlethal: Boolean(i.nonlethal || opts.asNonlethal)
          }))
          .filter(i => i.value > 0);
      }
    }

    if (incomingInstances.length === 0 && numVal > 0) {
      incomingInstances = [
        normalizeDamageInstance({
          value: numVal,
          types: opts.damageTypes || opts.types || (opts.damageType ? [opts.damageType] : ["untyped"]),
          nonlethal: Boolean(opts.asNonlethal)
        })
      ].filter(Boolean);
    }

    if (incomingInstances.length === 0) return wrapped(value, opts);

    const defMods = collectActorDamageConversions(this);
    const bypasses = opts._d200Bypasses || cardMeta?.bypasses || [];
    const penFlat = opts._d200PenFlat || cardMeta?.penFlat || [];
    const penPct = opts._d200PenPct || cardMeta?.penPct || [];
    const isCrit = Boolean(opts._d200IsCrit || opts.isCritical);
    const critBonusRatio = Number(opts._d200CritBonusRatio || (isCrit ? 0.5 : 0));

    // Only run our full flat DR/ER + % DR pipeline when the target has D200 defense mods OR attacker has penetration
    const hasDefenseMods = defMods.incomingConvert.length > 0
      || defMods.incomingPctDr.length > 0
      || (isCrit && defMods.incomingFortification.length > 0)
      || penFlat.length > 0
      || penPct.length > 0;

    if (!hasDefenseMods) {
      return wrapped(value, opts);
    }

    // Avoid double-subtracting flat DR if PF1e's ApplyDamage dialog already passed pre-computed `reduction`
    const skipFlatTraits = opts.reduction !== undefined || opts._pf1DialogApplied === true;

    const pipe = resolveIncomingDefensePipeline(this, incomingInstances, {
      defenderMods: defMods,
      bypasses,
      penFlat,
      penPct,
      isCrit,
      critBonusRatio,
      applyFlatTraits: !skipFlatTraits
    });

    if (!pipe.changed) {
      return wrapped(value, opts);
    }

    if (shouldPostIncomingConversionNotice() && typeof ChatMessage !== "undefined") {
      try {
        const pills = pipe.instances.length > 0
          ? pipe.instances.map(i => `<span class="d200-dc-pill ${i.nonlethal ? "is-nl" : ""}">${i.value} ${escHtml(formatInstanceLabel(i, { short: true }))}</span>`).join(" ")
          : `<span class="d200-dc-pill is-def">0 Damage (Blocked)</span>`;
        const notesHtml = pipe.notes.map(n => `<div>${escHtml(n)}</div>`).join("");
        await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }),
          content: `
            <div class="d200-dc-card d200-dc-incoming-notice">
              <div class="d200-dc-card-header">Incoming Defense Resolution (${pipe.originalTotal} -> ${pipe.finalTotal})</div>
              <div class="d200-dc-card-sub">${notesHtml}</div>
              <div class="d200-dc-pill-row">${pills}</div>
            </div>
          `
        });
      } catch (e) {}
    }

    if (pipe.finalTotal <= 0) return null;

    const lethal = pipe.instances.filter(i => !i.nonlethal);
    const nonlethal = pipe.instances.filter(i => i.nonlethal);

    if (lethal.length > 0 && nonlethal.length > 0) {
      const lethalTotal = lethal.reduce((s, i) => s + i.value, 0);
      const nlTotal = nonlethal.reduce((s, i) => s + i.value, 0);
      const r1 = await wrapped(lethalTotal, {
        ...opts,
        instances: buildPf1DamageInstances(lethal),
        asNonlethal: false,
        _d200IncomingConverted: true
      });
      await wrapped(nlTotal, {
        ...opts,
        instances: buildPf1DamageInstances(nonlethal),
        asNonlethal: true,
        _d200IncomingConverted: true
      });
      return r1;
    }

    const allNonlethal = nonlethal.length > 0 && lethal.length === 0;
    return wrapped(pipe.finalTotal, {
      ...opts,
      instances: buildPf1DamageInstances(pipe.instances),
      asNonlethal: allNonlethal,
      _d200IncomingConverted: true
    });
  }, "WRAPPER");
}

// ─── CHAT CARD OUTGOING CONVERSION, LEECH & GLANCING BLOW HOOKS ───────────

function _toList(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (val instanceof Set) return Array.from(val);
  if (typeof val === "object") return Object.values(val);
  return [];
}

function _getItemFallbackDamageTypes(item) {
  const out = new Set();
  const acts = _toList(item?.system?.actions);
  for (const act of acts) {
    const parts = _toList(act?.damage?.parts);
    for (const p of parts) {
      _collectRawTypes(p?.types ?? p?.type, out);
    }
    if (out.size > 0) break;
  }
  out.delete("nonlethal");
  out.delete("lethal");
  return Array.from(out);
}

function _extractDamageInstancesFromRollList(rolls = [], defaultNonlethal = false, item = null) {
  const out = [];
  const rollList = _toList(rolls);
  if (rollList.length === 0) return out;
  const itemFallbackTypes = item ? _getItemFallbackDamageTypes(item) : [];

  for (const rawEntry of rollList) {
    if (!rawEntry) continue;
    const r = (typeof rawEntry === "string") ? (() => { try { return JSON.parse(rawEntry); } catch (e) { return null; } })() : rawEntry;
    if (!r) continue;
    const total = Math.round(Number(r.total ?? r._total ?? r.value ?? 0));
    if (!Number.isFinite(total) || total <= 0) continue;

    const typeSet = new Set();
    _collectRawTypes(r.damageType, typeSet);
    _collectRawTypes(r.damageTypes, typeSet);
    _collectRawTypes(r.types, typeSet);
    _collectRawTypes(r.options?.damageType, typeSet);
    _collectRawTypes(r.options?.types, typeSet);
    _collectRawTypes(r.options?.damageTypes, typeSet);

    if (Array.isArray(r.terms)) {
      for (const term of r.terms) {
        _collectRawTypes(term?.options?.damageType, typeSet);
        _collectRawTypes(term?.options?.types, typeSet);
        if (typeSet.size === 0 && term?.options?.flavor) _collectRawTypes(term.options.flavor, typeSet);
      }
    }

    if (typeSet.size === 0 && r.options?.flavor) _collectRawTypes(r.options.flavor, typeSet);
    if (typeSet.size === 0 && itemFallbackTypes.length > 0) {
      itemFallbackTypes.forEach(t => typeSet.add(t));
    }

    const nonlethal = Boolean(defaultNonlethal || r.options?.nonlethal || r.nonlethal || r.isNonlethal || typeSet.has("nonlethal"));
    typeSet.delete("nonlethal");
    typeSet.delete("lethal");

    out.push({ value: total, types: typeSet.size > 0 ? Array.from(typeSet) : ["untyped"], nonlethal });
  }
  return out;
}

function _resolveMessageActorAndItem(message) {
  let actor = null;
  const speaker = message?.speaker || {};
  if (speaker.scene && speaker.token && globalThis.canvas?.tokens) {
    actor = globalThis.canvas.tokens.get(speaker.token)?.actor || null;
  }
  if (!actor && speaker.actor) {
    actor = globalThis.game?.actors?.get?.(speaker.actor) || null;
  }

  let item = null;
  // 1. PF1e v12 ChatMessagePF `itemSource` getter
  try {
    if (message?.itemSource && typeof message.itemSource === "object" && message.itemSource.id) {
      item = message.itemSource;
    }
  } catch (e) {}

  // 2. Check structured item ID / UUID fields on system & flags
  if (!item) {
    const candidates = [
      message?.system?.item?.id,
      typeof message?.system?.item === "string" ? message.system.item : null,
      message?.system?.itemSource,
      message?.flags?.pf1?.metadata?.item,
      message?.flags?.pf1?.item
    ].filter(Boolean);

    for (const c of candidates) {
      if (actor?.items?.get) {
        item = actor.items.get(c) || null;
        if (item) break;
      }
      if (typeof fromUuidSync === "function" && String(c).includes(".")) {
        try {
          const doc = fromUuidSync(c);
          if (doc) { item = doc; break; }
        } catch (e) {}
      }
    }
  }

  // 3. Fallback: parse `data-item-id="..."` from PF1e chat card HTML content
  if (!item && actor && typeof message?.content === "string") {
    const m = message.content.match(/data-item-id="([^"]+)"/);
    if (m?.[1]) item = actor.items?.get?.(m[1]) || null;
  }

  return { actor, item };
}

function _computeDamageConversionPayload(message, html = null) {
  const { actor, item } = _resolveMessageActorAndItem(message);
  if (!actor) return null;

  const mods = collectActorDamageConversions(actor, item);
  const extraBaseMode = getDamageConversionExtraBase();
  const is10x = Boolean(_getSetting("enable10xGranularity", true));
  const isItemNonlethal = Boolean(item?.system?.nonlethal || item?.system?.properties?.nnl || message?.system?.nonlethal);

  const targetTok = Array.from(globalThis.game?.user?.targets || [])[0] || null;
  const targetActor = targetTok?.actor || null;
  const isTouch = Boolean(item?.system?.touch || message?.system?.touch);
  const targetAc = targetActor
    ? Number(isTouch ? targetActor.system?.attributes?.ac?.touch?.total : targetActor.system?.attributes?.ac?.normal?.total)
    : NaN;

  const attacks = _toList(message?.system?.rolls?.attacks);
  const convertedAttacks = [];
  let hasAnyCardFeature = false;
  const allInstancesForBypass = [];

  if (attacks.length > 0) {
    attacks.forEach((ag, idx) => {
      const normalInsts = _extractDamageInstancesFromRollList(ag?.damage, isItemNonlethal, item);
      const critInsts = _extractDamageInstancesFromRollList(ag?.critDamage, isItemNonlethal, item);
      allInstancesForBypass.push(...normalInsts, ...critInsts);

      const normalRes = normalInsts.length > 0
        ? resolveDamageConversion(normalInsts, { dmgInc: mods.outgoingDmgInc, convert: mods.outgoingConvert, extra: mods.outgoingExtra }, { extraBaseMode })
        : null;
      const critRes = critInsts.length > 0
        ? resolveDamageConversion(critInsts, { dmgInc: mods.outgoingDmgInc, convert: mods.outgoingConvert, extra: mods.outgoingExtra }, { extraBaseMode })
        : null;

      const normalLeech = normalRes ? computeLeechSummary(normalRes.instances, mods.outgoingLeechHp, mods.outgoingLeechTemp) : { hpLeech: 0, tempHp: 0 };
      const critLeech = critRes ? computeLeechSummary(critRes.instances, mods.outgoingLeechHp, mods.outgoingLeechTemp) : { hpLeech: 0, tempHp: 0 };

      let glancing = null;
      if (isGlancingBlowsEnabled() && Number.isFinite(targetAc) && ag?.attack) {
        const atkTotal = Number(ag.attack.total ?? ag.attack._total);
        const mainDie = ag.attack.terms?.[0];
        const isFumble = Boolean(mainDie?.results?.some?.(r => r.fumble || (is10x ? r.result <= 10 : r.result === 1)));
        const gl = evaluateGlancingBlow({ attackTotal: atkTotal, targetAc, isFumble, is10x });
        if (gl.isGlancing && normalRes) {
          glancing = { ...gl, targetName: targetActor.name, targetAc, attackTotal: atkTotal };
        }
      }

      const hasPen = mods.outgoingPenFlat.length > 0 || mods.outgoingPenPct.length > 0;
      const hasLeech = normalLeech.hpLeech > 0 || normalLeech.tempHp > 0 || critLeech.hpLeech > 0 || critLeech.tempHp > 0;
      if (normalRes?.changed || critRes?.changed || hasPen || hasLeech || glancing) {
        hasAnyCardFeature = true;
        const critBonusRatio = (normalRes && critRes && critRes.finalTotal > normalRes.finalTotal)
          ? Math.max(0, (critRes.finalTotal - normalRes.finalTotal) / critRes.finalTotal)
          : 0.5;
        convertedAttacks.push({
          index: idx,
          label: ag?.label || (attacks.length > 1 ? `Attack #${idx + 1}` : (item?.name || "Damage")),
          normal: normalRes,
          crit: critRes,
          critBonusRatio,
          normalLeech,
          critLeech,
          glancing
        });
      }
    });
  } else if (Array.isArray(message?.rolls) && message.rolls.length > 0) {
    const dmgRolls = message.rolls.filter(r => r?.constructor?.name === "DamageRoll" || r?.options?.damageType || r?.damageType);
    if (dmgRolls.length > 0) {
      const insts = _extractDamageInstancesFromRollList(dmgRolls, isItemNonlethal, item);
      allInstancesForBypass.push(...insts);
      const res = resolveDamageConversion(insts, { dmgInc: mods.outgoingDmgInc, convert: mods.outgoingConvert, extra: mods.outgoingExtra }, { extraBaseMode });
      const normalLeech = computeLeechSummary(res.instances, mods.outgoingLeechHp, mods.outgoingLeechTemp);
      const hasPen = mods.outgoingPenFlat.length > 0 || mods.outgoingPenPct.length > 0;
      if (res.changed || hasPen || normalLeech.hpLeech > 0 || normalLeech.tempHp > 0) {
        hasAnyCardFeature = true;
        convertedAttacks.push({
          index: 0,
          label: item?.name || "Damage",
          normal: res,
          crit: null,
          critBonusRatio: 0,
          normalLeech,
          critLeech: { hpLeech: 0, tempHp: 0 },
          glancing: null
        });
      }
    }
  } else if (html instanceof HTMLElement) {
    // DOM fallback for hydrated PF1e v12 attack cards when rolls were stored in card HTML
    const fallbackTypes = _getItemFallbackDamageTypes(item);
    const dmgEl = html.querySelector(".chat-attack .damage .inline-roll, .chat-attack .damage .dice-total, [data-action='applyDamage'] .inline-roll");
    const dmgTotal = dmgEl ? parseInt(dmgEl.textContent, 10) : NaN;
    if (Number.isFinite(dmgTotal) && dmgTotal > 0) {
      const insts = [{ value: dmgTotal, types: fallbackTypes.length ? fallbackTypes : ["untyped"], nonlethal: isItemNonlethal }];
      allInstancesForBypass.push(...insts);
      const res = resolveDamageConversion(insts, { dmgInc: mods.outgoingDmgInc, convert: mods.outgoingConvert, extra: mods.outgoingExtra }, { extraBaseMode });
      const normalLeech = computeLeechSummary(res.instances, mods.outgoingLeechHp, mods.outgoingLeechTemp);
      const hasPen = mods.outgoingPenFlat.length > 0 || mods.outgoingPenPct.length > 0;
      if (res.changed || hasPen || normalLeech.hpLeech > 0 || normalLeech.tempHp > 0) {
        hasAnyCardFeature = true;
        convertedAttacks.push({
          index: 0,
          label: item?.name || "Damage",
          normal: res,
          crit: null,
          critBonusRatio: 0,
          normalLeech,
          critLeech: { hpLeech: 0, tempHp: 0 },
          glancing: null
        });
      }
    }
  }

  if (!hasAnyCardFeature) return null;

  return {
    actorId: actor.id,
    itemId: item?.id || null,
    itemName: item?.name || "",
    extraBaseMode,
    bypasses: extractAttackBypasses(item, allInstancesForBypass),
    penFlat: mods.outgoingPenFlat.map(r => ({ sourceType: r.sourceType, percent: r.percent, sourceItemName: r.sourceItemName })),
    penPct: mods.outgoingPenPct.map(r => ({ sourceType: r.sourceType, percent: r.percent, sourceItemName: r.sourceItemName })),
    leechHpRules: mods.outgoingLeechHp.map(r => ({ sourceType: r.sourceType, percent: r.percent })),
    leechTempRules: mods.outgoingLeechTemp.map(r => ({ sourceType: r.sourceType, percent: r.percent })),
    attacks: convertedAttacks
  };
}

export function handlePreCreateDamageConversionMessage(message, _updateData, _options, userId) {
  if (!isDamageConversionEnabled()) return;
  if (globalThis.game?.user?.id !== userId) return;

  const payload = _computeDamageConversionPayload(message, null);
  if (!payload) return;

  message.updateSource({
    [`flags.${MODULE_ID}.damageConversion`]: payload
  });
}

export function handleRenderDamageConversionChatMessage(message, html) {
  if (!isDamageConversionEnabled()) return;
  if (!(html instanceof HTMLElement)) return;
  if (html.querySelector(".d200-dc-card")) return;
  const payload = message?.flags?.[MODULE_ID]?.damageConversion || _computeDamageConversionPayload(message, html);
  if (!payload || !Array.isArray(payload.attacks) || payload.attacks.length === 0) return;

  const penBadges = [
    ...(payload.penFlat || []).map(p => `<span class="d200-dc-pill is-pen">Pen ${p.percent} Flat ${escHtml(formatDamageTypeLabel(p.sourceType, { short: true }))}</span>`),
    ...(payload.penPct || []).map(p => `<span class="d200-dc-pill is-pen">Pen ${p.percent}% ${escHtml(formatDamageTypeLabel(p.sourceType, { short: true }))}</span>`)
  ].join(" ");

  const renderResultRow = (res, leech, atkIdx, isCrit = false, glancing = null) => {
    if (!res || !res.instances?.length) return "";
    const pills = res.instances.map(inst => {
      const extraTag = inst.extraPortion > 0 ? ` (+${inst.extraPortion})` : "";
      return `<span class="d200-dc-pill ${inst.nonlethal ? "is-nl" : ""}">${inst.value} ${escHtml(formatInstanceLabel(inst, { short: true }))}${extraTag}</span>`;
    }).join(" ");

    const deltaNote = res.finalTotal !== res.originalTotal
      ? ` <span class="d200-dc-delta">(${res.originalTotal} -> ${res.finalTotal})</span>`
      : ` <span class="d200-dc-delta">(${res.finalTotal} total)</span>`;

    const leechParts = [];
    if (leech?.hpLeech > 0) leechParts.push(`+${leech.hpLeech} HP`);
    if (leech?.tempHp > 0) leechParts.push(`${leech.tempHp} Temp HP`);
    const leechBtn = leechParts.length > 0
      ? `<button type="button" class="d200-dc-leech-btn" data-hp="${leech.hpLeech || 0}" data-temp="${leech.tempHp || 0}" title="Apply Leech to attacker">Leech (${leechParts.join(" / ")})</button>`
      : "";

    const glancingRow = glancing ? `
      <div class="d200-dc-glancing-bar">
        <span>Glancing Blow vs ${escHtml(glancing.targetName)} (missed AC ${glancing.targetAc} by ${glancing.missedBy} — ${glancing.dmgPct}% dmg, no crit)</span>
        <button type="button" class="d200-dc-apply-btn is-glancing" data-mult="${glancing.dmgPct / 100}" data-force-normal="1">Apply Glancing</button>
      </div>
    ` : "";

    return `
      <div class="d200-dc-row" data-atk-idx="${atkIdx}" data-is-crit="${isCrit ? "1" : "0"}">
        <div class="d200-dc-row-top">
          <span class="d200-dc-row-title">${isCrit ? "Crit Damage" : "Typed Damage"}${deltaNote}</span>
          <span class="d200-dc-apply-group">
            ${leechBtn}
            <button type="button" class="d200-dc-apply-btn" data-mult="1" title="Apply full damage (runs Penetration, Flat DR/ER, % DR & Fortification)">Apply</button>
            <button type="button" class="d200-dc-apply-btn" data-mult="0.5" title="Apply half damage">Half</button>
          </span>
        </div>
        <div class="d200-dc-pill-row">${pills}</div>
        ${glancingRow}
      </div>
    `;
  };

  const bodyHtml = payload.attacks.map((atk, i) => `
    <div class="d200-dc-attack-block">
      ${payload.attacks.length > 1 ? `<div class="d200-dc-atk-label">${escHtml(atk.label)}</div>` : ""}
      ${renderResultRow(atk.normal, atk.normalLeech, i, false, atk.glancing)}
      ${atk.crit ? renderResultRow(atk.crit, atk.critLeech, i, true, null) : ""}
    </div>
  `).join("");

  const card = document.createElement("div");
  card.className = "d200-dc-card";
  card.innerHTML = `
    <div class="d200-dc-card-header">D200 Combat Resolution</div>
    ${penBadges ? `<div class="d200-dc-pill-row" style="margin-bottom:4px;">${penBadges}</div>` : ""}
    ${bodyHtml}
  `;

  const host = html.querySelector(".message-content") || html;
  host.appendChild(card);

  const attackerActor = payload.actorId ? globalThis.game?.actors?.get?.(payload.actorId) : null;

  card.querySelectorAll(".d200-dc-apply-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const row = btn.closest(".d200-dc-row");
      const atkIdx = Number(row?.dataset.atkIdx || 0);
      const isCrit = btn.dataset.forceNormal === "1" ? false : (row?.dataset.isCrit === "1");
      const mult = Number(btn.dataset.mult || 1);

      const atk = payload.attacks[atkIdx];
      const res = isCrit ? atk?.crit : atk?.normal;
      if (!res?.instances?.length) return;

      let targets = Array.from(globalThis.canvas?.tokens?.controlled || []).map(t => t.actor).filter(Boolean);
      if (targets.length === 0) targets = Array.from(globalThis.game?.user?.targets || []).map(t => t.actor).filter(Boolean);
      if (targets.length === 0) return globalThis.ui?.notifications?.warn?.("Select or target a token to apply damage.");

      for (const targetActor of targets) {
        await applyConvertedInstancesToActor(targetActor, res.instances, {
          multiplier: mult,
          message,
          bypasses: payload.bypasses || [],
          penFlat: payload.penFlat || [],
          penPct: payload.penPct || [],
          isCrit,
          critBonusRatio: isCrit ? (atk.critBonusRatio || 0.5) : 0,
          attackerActor,
          leechHpRules: payload.leechHpRules || [],
          leechTempRules: payload.leechTempRules || []
        });
      }
    });
  });

  card.querySelectorAll(".d200-dc-leech-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (!attackerActor) return globalThis.ui?.notifications?.warn?.("Could not resolve attacker actor for Leech.");
      const hpLeech = Number(btn.dataset.hp || 0);
      const tempHp = Number(btn.dataset.temp || 0);
      await applyLeechToActor(attackerActor, { hpLeech, tempHp });
      btn.disabled = true;
    });
  });
}

// ─── ITEM SHEET "CHANGES" TAB EDITOR (DYNAMIC & PRESET-ENABLED) ───────────

export function injectItemSheetDamageConversionEditor(app, html) {
  if (!isDamageConversionEnabled()) return;
  const item = app?.document || app?.item;
  if (!item) return;

  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".d200-dc-item-editor")) return;

  const target = root.querySelector('.tab[data-tab="changes"]')
    || root.querySelector('.tab[data-tab="advanced"]')
    || root.querySelector(".sheet-body")
    || root.querySelector("section.window-content");
  if (!target) return;

  const rules = Array.isArray(item.flags?.[MODULE_ID]?.damageConversions)
    ? item.flags[MODULE_ID].damageConversions
    : [];
  const canEdit = Boolean(item.isOwner || globalThis.game?.user?.isGM);
  const isWeaponOrAttack = ["weapon", "attack", "spell"].includes(String(item.type || "").toLowerCase());

  const section = document.createElement("section");
  section.className = "d200-dc-item-editor";

  const renderRows = (list) => {
    if (!list.length) {
      return `<div class="d200-dc-empty">No D200 combat modifiers on this item. Add one or pick a preset above.</div>`;
    }
    return list.map((r, idx) => {
      const mode = r.mode || "out_convert";
      const isConv = mode === "out_convert" || mode === "out_extra" || mode === "in_convert";
      const isPctDr = mode === "in_pct_dr";
      const isFort = mode === "in_fortification";
      const isFlat = mode === "out_pen_flat";

      return `
        <div class="d200-dc-edit-row" data-idx="${idx}" data-mode="${escHtml(mode)}">
          <select class="dc-mode" title="Modifier Mode" ${canEdit ? "" : "disabled"}>
            ${CONVERSION_MODES.map(m => `<option value="${m.id}" ${mode === m.id ? "selected" : ""}>${escHtml(m.label)}</option>`).join("")}
          </select>
          <input type="text" class="dc-formula" value="${escHtml(r.percentFormula ?? r.percent ?? "10")}" placeholder="${isFlat ? "Flat" : "%"}" title="${isFlat ? "Flat value or @formula" : "Percentage or @formula (e.g. 25 or @classes.fighter.level * 2)"}" ${canEdit ? "" : "disabled"} />
          ${!isFort ? `
            <select class="dc-src" title="Damage Type" ${canEdit ? "" : "disabled"}>
              ${CONVERSION_SOURCE_TYPES.map(t => `<option value="${t.id}" ${(r.sourceType || "physical") === t.id ? "selected" : ""}>${escHtml(t.label)}</option>`).join("")}
            </select>
          ` : `<span class="dc-static-lbl">Crit Bonus Damage</span>`}
          ${isConv ? `
            <span class="dc-arrow">-></span>
            <select class="dc-dst" title="Target Damage Type" ${canEdit ? "" : "disabled"}>
              ${CONVERSION_TARGET_TYPES.map(t => `<option value="${t.id}" ${(r.targetType || "fire") === t.id ? "selected" : ""}>${escHtml(t.label)}</option>`).join("")}
            </select>
            <label class="dc-nl-wrap" title="Apply Nonlethal alongside Target Type">
              <input type="checkbox" class="dc-nl" ${(r.asNonlethal || r.targetType === "nonlethal") ? "checked" : ""} ${canEdit ? "" : "disabled"} />
              <span>NL</span>
            </label>
          ` : isPctDr ? `
            <span class="dc-arrow">/</span>
            <select class="dc-bypass" title="Bypass Trait (None = Unbypassable)" ${canEdit ? "" : "disabled"}>
              ${DR_BYPASS_TYPES.map(b => `<option value="${b.id}" ${(r.bypass || "none") === b.id ? "selected" : ""}>${escHtml(b.label)}</option>`).join("")}
            </select>
          ` : ""}
          <select class="dc-scope" title="Global Character vs This Item Only" ${canEdit ? "" : "disabled"}>
            <option value="global" ${(r.scope || "global") === "global" ? "selected" : ""}>Global</option>
            <option value="item" ${r.scope === "item" ? "selected" : ""}>This Item</option>
          </select>
          ${canEdit ? `<button type="button" class="dc-del-btn" title="Remove Modifier"><i class="fas fa-trash"></i></button>` : ""}
        </div>
      `;
    }).join("");
  };

  section.innerHTML = `
    <div class="d200-dc-editor-header">
      <span class="d200-dc-editor-title">D200 Combat Modifiers</span>
      ${canEdit ? `
        <div class="d200-dc-header-controls">
          <select class="d200-dc-preset-sel" title="Quick-add a common modifier preset">
            <option value="">Quick Preset...</option>
            ${QUICK_MODIFIER_PRESETS.map((p, i) => `<option value="${i}">${escHtml(p.label)}</option>`).join("")}
          </select>
          <button type="button" class="d200-dc-add-btn">Add Modifier</button>
        </div>
      ` : ""}
    </div>
    <div class="d200-dc-editor-hint">Supports Conversions, Gain Extra %, % DR (post-flat, cap ${getPctDrMaxCap()}%), Penetration, Smooth Fortification, and % Leech. Accepts PF1e @formulas.</div>
    <div class="d200-dc-edit-list">${renderRows(rules)}</div>
  `;

  target.appendChild(section);
  if (!canEdit) return;

  const readCurrentRows = () => {
    const out = [];
    section.querySelectorAll(".d200-dc-edit-row").forEach((row, i) => {
      const existing = rules[i] || {};
      const mode = row.querySelector(".dc-mode")?.value || "out_convert";
      const targetType = row.querySelector(".dc-dst")?.value || existing.targetType || "fire";
      out.push({
        id: existing.id || makeRuleId(),
        mode,
        percentFormula: String(row.querySelector(".dc-formula")?.value ?? "10").trim() || "0",
        sourceType: row.querySelector(".dc-src")?.value || (mode === "in_fortification" ? "all" : (existing.sourceType || "physical")),
        targetType,
        bypass: row.querySelector(".dc-bypass")?.value || existing.bypass || "none",
        asNonlethal: Boolean(row.querySelector(".dc-nl")?.checked || targetType === "nonlethal"),
        scope: row.querySelector(".dc-scope")?.value || "global",
        enabled: true,
        label: existing.label || ""
      });
    });
    return out;
  };

  const saveRows = async (nextList) => item.setFlag(MODULE_ID, "damageConversions", nextList);

  section.querySelectorAll(".d200-dc-edit-row select, .d200-dc-edit-row input").forEach(ctrl => {
    ctrl.addEventListener("change", async () => {
      await saveRows(readCurrentRows());
    });
  });

  section.querySelectorAll(".dc-del-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const idx = Number(btn.closest(".d200-dc-edit-row")?.dataset.idx ?? -1);
      const cur = readCurrentRows();
      if (idx >= 0 && idx < cur.length) {
        cur.splice(idx, 1);
        await saveRows(cur);
      }
    });
  });

  section.querySelector(".d200-dc-add-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    const cur = readCurrentRows();
    cur.push({
      id: makeRuleId(),
      mode: "out_convert",
      percentFormula: "10",
      sourceType: "physical",
      targetType: "fire",
      bypass: "none",
      asNonlethal: false,
      scope: isWeaponOrAttack ? "item" : "global",
      enabled: true
    });
    await saveRows(cur);
  });

  section.querySelector(".d200-dc-preset-sel")?.addEventListener("change", async (ev) => {
    const idx = Number(ev.currentTarget.value);
    if (!Number.isInteger(idx) || !QUICK_MODIFIER_PRESETS[idx]) return;
    const preset = QUICK_MODIFIER_PRESETS[idx].rule;
    const cur = readCurrentRows();
    cur.push({
      id: makeRuleId(),
      bypass: "none",
      asNonlethal: false,
      enabled: true,
      ...preset,
      scope: preset.mode.startsWith("in_") ? "global" : (isWeaponOrAttack ? "item" : (preset.scope || "global"))
    });
    await saveRows(cur);
  });
}

// ─── ACTOR SHEET ATTACKS & DEFENSES DISPLAY ───────────────────────────────

export function injectActorSheetDamageConversions(app, html) {
  if (!isDamageConversionEnabled()) return;
  const actor = app?.document || app?.actor;
  if (!actor) return;

  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root) return;

  const globalData = collectActorDamageConversions(actor, null);

  const renderDefPills = (rules) => rules.map(r => {
    const cls = r.mode === "in_pct_dr" ? "is-pctdr" : r.mode === "in_fortification" ? "is-fort" : "is-def";
    const hint = r.mode === "in_pct_dr"
      ? `Applied after Flat DR/ER (Cap ${getPctDrMaxCap()}%, min 1 dmg)`
      : r.mode === "in_fortification"
        ? "Reduces bonus critical hit damage"
        : "Applied before Flat DR/Resistances";
    return `<span class="d200-dc-pill ${cls}" title="Source: ${escHtml(r.sourceItemName)} — ${hint}">${escHtml(formatRuleSummary(r, { short: true }))}</span>`;
  }).join(" ");

  const renderOffPills = (rules) => rules.map(r => {
    const cls = r.mode === "out_dmg_inc" ? "is-inc"
      : r.mode === "out_extra" ? "is-extra"
      : r.mode.startsWith("out_pen") ? "is-pen"
      : r.mode.startsWith("out_leech") ? "is-leech"
      : "is-out";
    return `<span class="d200-dc-pill ${cls}" title="Source: ${escHtml(r.sourceItemName)}">${escHtml(formatRuleSummary(r, { short: true }))}</span>`;
  }).join(" ");

  const allDefRules = [
    ...globalData.incomingConvert,
    ...globalData.incomingPctDr,
    ...globalData.incomingFortification
  ];

  const globalOutgoing = [
    ...globalData.outgoingDmgInc,
    ...globalData.outgoingConvert,
    ...globalData.outgoingExtra,
    ...globalData.outgoingPenFlat,
    ...globalData.outgoingPenPct,
    ...globalData.outgoingLeechHp,
    ...globalData.outgoingLeechTemp
  ];

  // 1. Dedicated Subtle Panel on Attributes Tab (% Conversions & Resistances)
  const attrTab = root.querySelector('.tab[data-tab="attributes"]');
  if (attrTab && !attrTab.querySelector(".d200-dc-attr-panel")) {
    const attrHost = attrTab.querySelector(".traits, .defenses, .attributes-body, .primary-body") || attrTab;
    const panel = document.createElement("div");
    panel.className = "d200-dc-sheet-panel d200-dc-attr-panel";
    panel.innerHTML = `
      <span class="d200-dc-strip-label">% Conversions &amp; Resistances</span>
      <span class="d200-dc-pill-row">${allDefRules.length > 0 ? renderDefPills(allDefRules) : `<span class="d200-dc-none">None active</span>`}</span>
    `;
    attrHost.appendChild(panel);
  }

  // 2. Compact Defensive Strip above permanent bottom AC/Saves footer (only when defensive rules are active)
  if (allDefRules.length > 0 && !root.querySelector(".d200-dc-defenses-box")) {
    const footerDefHost = root.querySelector("footer.sheet-footer, .sheet-footer, .combat-defenses, .defenses-footer, .actor-footer");
    if (footerDefHost) {
      const box = document.createElement("div");
      box.className = "d200-dc-sheet-panel d200-dc-defenses-box";
      box.innerHTML = `
        <span class="d200-dc-strip-label">Defenses</span>
        <span class="d200-dc-pill-row">${renderDefPills(allDefRules)}</span>
      `;
      footerDefHost.prepend(box);
    }
  }

  // 3. Dedicated Subtle Panel on Combat / Attacks Tab (% Damage Increase, Conversions, Gain Extra, Pen, Leech)
  const combatTab = root.querySelector('.tab[data-tab="combat"]');
  if (combatTab && !combatTab.querySelector(".d200-dc-combat-box")) {
    const combatHost = combatTab.querySelector(".inventory-body, .item-groups-list, section") || combatTab;
    const box = document.createElement("div");
    box.className = "d200-dc-sheet-panel d200-dc-combat-box";
    box.innerHTML = `
      <span class="d200-dc-strip-label">Attack % &amp; Conversions</span>
      <span class="d200-dc-pill-row">${globalOutgoing.length > 0 ? renderOffPills(globalOutgoing) : `<span class="d200-dc-none">None active</span>`}</span>
    `;
    combatHost.prepend(box);
  }

  // 4. Dedicated Subtle Panel on Spells / Spellbook Tab (% Spell Damage, Conversions, Gain Extra, Pen, Leech)
  const spellTab = root.querySelector('.tab[data-tab="spellbook"], .tab[data-tab="spells"]');
  if (spellTab && !spellTab.querySelector(".d200-dc-spells-box")) {
    const spellHost = spellTab.querySelector(".spellbook-body, .inventory-body, .tab.active, section") || spellTab;
    const box = document.createElement("div");
    box.className = "d200-dc-sheet-panel d200-dc-spells-box";
    box.innerHTML = `
      <span class="d200-dc-strip-label">Spell % &amp; Conversions</span>
      <span class="d200-dc-pill-row">${globalOutgoing.length > 0 ? renderOffPills(globalOutgoing) : `<span class="d200-dc-none">None active</span>`}</span>
    `;
    spellHost.prepend(box);
  }

  // 5. Per-Attack / Weapon / Spell Row Outgoing Tags
  root.querySelectorAll("li.item[data-item-id], tr.item[data-item-id], .item-list [data-item-id]").forEach(rowEl => {
    if (rowEl.querySelector(".d200-dc-item-tags")) return;
    const itemId = rowEl.dataset.itemId;
    if (!itemId) return;
    const item = actor.items?.get?.(itemId);
    if (!item) return;

    const itemType = String(item.type || "").toLowerCase();
    const isAttackItem = ["attack", "weapon", "spell"].includes(itemType);
    const hasOwnRules = Array.isArray(item.flags?.[MODULE_ID]?.damageConversions)
      && item.flags[MODULE_ID].damageConversions.length > 0;
    if (!isAttackItem && !hasOwnRules) return;

    const effective = collectActorDamageConversions(actor, item);
    const itemOnlyRules = [
      ...effective.outgoingDmgInc,
      ...effective.outgoingConvert,
      ...effective.outgoingExtra,
      ...effective.outgoingPenFlat,
      ...effective.outgoingPenPct,
      ...effective.outgoingLeechHp,
      ...effective.outgoingLeechTemp
    ].filter(r => r.scope === "item" && r.sourceItemId === item.id);

    const displayRules = isAttackItem ? [...itemOnlyRules, ...globalOutgoing] : itemOnlyRules;
    if (displayRules.length === 0) return;

    const nameHost = rowEl.querySelector(".item-name, .name, h4") || rowEl;
    const tagWrap = document.createElement("span");
    tagWrap.className = "d200-dc-item-tags";
    tagWrap.innerHTML = displayRules.map(r => {
      const cls = r.mode === "out_dmg_inc" ? "is-inc"
        : r.mode === "out_extra" ? "is-extra"
        : r.mode.startsWith("out_pen") ? "is-pen"
        : r.mode.startsWith("out_leech") ? "is-leech"
        : "is-out";
      return `<span class="d200-dc-mini-tag ${cls}" title="${escHtml(r.sourceItemName)}: ${escHtml(formatRuleSummary(r, { short: false }))}">${escHtml(formatRuleSummary(r, { short: true }))}</span>`;
    }).join("");
    nameHost.appendChild(tagWrap);
  });
}
