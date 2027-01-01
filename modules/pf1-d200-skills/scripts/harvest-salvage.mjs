/**
 * @file scripts/harvest-salvage.mjs
 * Monster Harvesting Suite (Careful Extraction, Full Field Dress, Rushed Grab & Variance Trophy Roll)
 * + Workshop Physical Salvage & Arcane Disenchant Engine (Foundry v14.371 + PF1e v12.1 + D200 10x).
 */

import { applyGranularRollVarianceToItem, getVarianceVisualMeta, SettingsHelpKit } from "./core-bridge.mjs";
import { getWorkshopGmConfig } from "./artisan-tools-registry.mjs";
import {
  DEFAULT_HARVEST_SKILL_RULES,
  DEFAULT_NODE_SKILL_RULES,
  DEFAULT_SALVAGE_SKILL_RULES,
  PF1E_STANDARD_SKILL_CHOICES,
  getEffectiveSkillRule,
  formatSkillRuleSummary,
  resolveActorSkillFromRule,
  parseSkillKeyList
} from "./skill-routing.mjs";

export const MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2, DialogV2 } = foundry.applications.api;

export const DEFAULT_HARVEST_GM_CONFIG = {
  requireDeadCreature: true,
  requireHarvestProficiency: true,
  carefulMinRank: 30,
  harvestDcBase: 140,
  harvestDcPerCr: 12,
  harvestRuinMargin: 50,
  requireGatheringTools: true,
  nodeDcOffset: 0,
  carefulMinutesBase: 90,
  fullDressMinutesBase: 45,
  rushedMinutesBase: 5,
  enableCombatQuickHarvest: true,
  combatQuickHarvestMode: "allocated", // "allocated" | "all"
  combatQuickHarvestAttackPenalty: -20, // D200 scale (-2 in 1x)
  combatQuickHarvestBaseChancePct: 20,
  combatQuickHarvestCritBonusPct: 15,
  combatQuickHarvestMaxPerTarget: 2,
  allocatedActorIds: [],
  harvestSkillOverrides: {},
  nodeSkillOverrides: {}
};

export const CREATURE_SIZE_HARVEST_CAPACITY = {
  fine: 1,
  dim: 1,
  tiny: 2,
  sm: 2,
  med: 3,
  lg: 5,
  huge: 8,
  grg: 12,
  col: 18
};

export const CREATURE_SIZE_LABELS = {
  fine: "Fine",
  dim: "Diminutive",
  tiny: "Tiny",
  sm: "Small",
  med: "Medium",
  lg: "Large",
  huge: "Huge",
  grg: "Gargantuan",
  col: "Colossal"
};

export function getCreatureHarvestCapacity(targetActor) {
  const sizeKey = String(targetActor?.system?.traits?.size || "med").toLowerCase();
  const maxPortions = CREATURE_SIZE_HARVEST_CAPACITY[sizeKey] ?? 3;
  const sizeLabel = CREATURE_SIZE_LABELS[sizeKey] || "Medium";
  return { sizeKey, sizeLabel, maxPortions };
}

export function getHarvestGmConfig() {
  try {
    const saved = globalThis.game?.settings?.get(MODULE_ID, "harvestGmConfig") || {};
    return {
      ...DEFAULT_HARVEST_GM_CONFIG,
      ...saved,
      allocatedActorIds: Array.isArray(saved.allocatedActorIds) ? saved.allocatedActorIds : [],
      harvestSkillOverrides: { ...(saved.harvestSkillOverrides || {}) },
      nodeSkillOverrides: { ...(saved.nodeSkillOverrides || {}) }
    };
  } catch (e) {
    return {
      ...DEFAULT_HARVEST_GM_CONFIG,
      allocatedActorIds: [],
      harvestSkillOverrides: {},
      nodeSkillOverrides: {}
    };
  }
}

export function isActorAuthorizedForQuickHarvest(actor, cfg = getHarvestGmConfig()) {
  if (!cfg.enableCombatQuickHarvest) return false;
  if (!actor) return false;
  if (cfg.combatQuickHarvestMode === "all") return true;
  if (actor.getFlag?.(MODULE_ID, "allowCombatQuickHarvest") === true) return true;
  if ((cfg.allocatedActorIds || []).includes(actor.id)) return true;
  // Also allow if the GM gave the actor a feat/ability explicitly named "Quick Harvest" or "Flesh Carver"
  if (actor.items?.some?.(i => /\b(quick\s*harvest|carve\s*flesh|flesh\s*carver)\b/i.test(i.name || ""))) return true;
  return false;
}

export function isTargetCreatureDead(targetActor, targetToken = null) {
  if (!targetActor) return false;
  const hpVal = Number(targetActor.system?.attributes?.hp?.value ?? 1);
  if (Number.isFinite(hpVal) && hpVal <= 0) return true;
  const statuses = targetActor.statuses;
  if (statuses && typeof statuses.has === "function") {
    if (statuses.has("dead") || statuses.has("defeated")) return true;
  }
  if (targetToken?.combatant?.defeated) return true;
  if (targetActor.effects?.some?.(e => /dead|defeated/i.test(String(e.name || e.label || "")))) return true;
  return false;
}

export function computeHarvestTimeMinutes(mode, targetActor, cfg = getHarvestGmConfig()) {
  const sz = String(targetActor?.system?.traits?.size || "med").toLowerCase();
  const sizeMult = { fine: 0.5, dim: 0.5, tiny: 0.75, sm: 0.85, med: 1.0, lg: 1.35, huge: 1.75, grg: 2.25, col: 3.0 }[sz] ?? 1.0;
  const base = mode === "targeted"
    ? Number(cfg.carefulMinutesBase ?? 90)
    : mode === "rushed"
      ? Number(cfg.rushedMinutesBase ?? 5)
      : Number(cfg.fullDressMinutesBase ?? 45);
  return Math.max(1, Math.round(base * sizeMult));
}

export function formatDurationMinutes(mins) {
  const m = Math.max(1, Math.round(Number(mins || 1)));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h} hr${h === 1 ? "" : "s"}`;
}

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ─── MONSTER HARVESTING TABLES BY CREATURE TYPE, SUBTYPE & NAME ─────────────

const HARVEST_PROFILES = {
  dragon: [
    { key: "scales", label: "Dragon Scales / Hide", itemName: "Dragon Scales / Hide", price: 250, weight: 2.0, img: "icons/svg/shield.svg", baseQty: 2, dropChance: 0.85, rare: false },
    { key: "bone", label: "Dragonbone Rod Core", itemName: "Dragonbone Rod Core", price: 350, weight: 1.5, img: "icons/svg/sword.svg", baseQty: 1, dropChance: 0.45, rare: true },
    { key: "essence", label: "Elemental Dragon Essence", itemName: "Phoenix Ash / Flame Essence", price: 120, weight: 0.2, img: "icons/svg/fire.svg", baseQty: 2, dropChance: 0.60, rare: true }
  ],
  vermin: [
    { key: "venom", label: "Extracted Venom / Toxic Gland", itemName: "Extracted Venom / Toxic Root", price: 25, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, dropChance: 0.65, rare: true },
    { key: "chitin", label: "Cured Chitin / Treated Hide", itemName: "Treated Leather", price: 12, weight: 1.5, img: "icons/svg/item-bag.svg", baseQty: 1, dropChance: 0.85, rare: false },
    { key: "silk", label: "Spinneret Silk / Sinew", itemName: "Fine Cloth / Silk", price: 15, weight: 0.4, img: "icons/svg/item-bag.svg", baseQty: 1, dropChance: 0.55, rare: false }
  ],
  elemental: [
    { key: "essence", label: "Elemental Catalyst Salt", itemName: "Brimstone & Phosphorus", price: 40, weight: 0.2, img: "icons/svg/fire.svg", baseQty: 2, dropChance: 0.75, rare: false },
    { key: "residue", label: "Arcane Residue", itemName: "Arcane Residue", price: 25, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 3, dropChance: 0.70, rare: false },
    { key: "crystal", label: "Focus Crystal / Quartz", itemName: "Focus Crystal / Quartz", price: 50, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 1, dropChance: 0.40, rare: true }
  ],
  undead: [
    { key: "umbral", label: "Shadowsilk / Umbral Dust", itemName: "Shadowsilk / Umbral Dust", price: 45, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 2, dropChance: 0.65, rare: true },
    { key: "residue", label: "Necrotic Arcane Residue", itemName: "Arcane Residue", price: 20, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 2, dropChance: 0.75, rare: false },
    { key: "salt", label: "Vitriol / Grave Salts", itemName: "Vitriol Salts / Brimstone", price: 15, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 1, dropChance: 0.55, rare: false }
  ],
  fey: [
    { key: "fey", label: "Astral Quartz / Fey Dust", itemName: "Astral Quartz", price: 80, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 2, dropChance: 0.60, rare: true },
    { key: "wood", label: "Fey Elderwood Core", itemName: "Fey Elderwood Core", price: 120, weight: 0.5, img: "icons/svg/chest.svg", baseQty: 1, dropChance: 0.40, rare: true },
    { key: "herb", label: "Sunblessed Herbs / Silverleaf", itemName: "Medicinal Herbs / Silverleaf", price: 25, weight: 0.2, img: "icons/svg/item-bag.svg", baseQty: 2, dropChance: 0.80, rare: false }
  ],
  construct: [
    { key: "metal", label: "Salvaged Steel / Mithral Ingot", itemName: "Steel Ingot", price: 15, weight: 2.0, img: "icons/commodities/metal/ingot-iron.webp", baseQty: 2, dropChance: 0.85, rare: false },
    { key: "core", label: "Pure Mana Crystal / Focus", itemName: "Pure Mana Crystal", price: 180, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 1, dropChance: 0.40, rare: true },
    { key: "residue", label: "Arcane Residue", itemName: "Arcane Residue", price: 25, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 3, dropChance: 0.70, rare: false }
  ],
  outsider: [
    { key: "essence", label: "Planar Astral Quartz", itemName: "Astral Quartz", price: 120, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 2, dropChance: 0.55, rare: true },
    { key: "residue", label: "Arcane Residue", itemName: "Arcane Residue", price: 25, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 4, dropChance: 0.80, rare: false },
    { key: "catalyst", label: "Purified Alkahest / Ichor", itemName: "Purified Alkahest", price: 90, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 1, dropChance: 0.45, rare: true }
  ],
  plant: [
    { key: "herb", label: "Medicinal Herbs / Silverleaf", itemName: "Medicinal Herbs / Silverleaf", price: 15, weight: 0.2, img: "icons/svg/item-bag.svg", baseQty: 3, dropChance: 0.85, rare: false },
    { key: "toxin", label: "Toxic Sap / Nightshade Root", itemName: "Extracted Venom / Toxic Root", price: 25, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, dropChance: 0.60, rare: false },
    { key: "wood", label: "Darkwood / Heartwood Timber", itemName: "Darkwood Plank", price: 45, weight: 1.5, img: "icons/svg/chest.svg", baseQty: 1, dropChance: 0.45, rare: true }
  ],
  ooze: [
    { key: "acid", label: "Vitriol Salts / Caustic Bile", itemName: "Vitriol Salts / Brimstone", price: 20, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 3, dropChance: 0.80, rare: false },
    { key: "solvent", label: "Distilled Solvent / Alkahest", itemName: "Distilled Solvent", price: 12, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, dropChance: 0.65, rare: true }
  ],
  magicalBeast: [
    { key: "hide", label: "Treated Beast Hide / Pelt", itemName: "Treated Leather", price: 18, weight: 1.5, img: "icons/svg/item-bag.svg", baseQty: 2, dropChance: 0.80, rare: false },
    { key: "organ", label: "Concentrated Alchemical Catalyst", itemName: "Concentrated Alchemical Catalyst", price: 35, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 1, dropChance: 0.55, rare: true },
    { key: "residue", label: "Arcane Residue", itemName: "Arcane Residue", price: 20, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 2, dropChance: 0.50, rare: false }
  ],
  animal: [
    { key: "hide", label: "Cured Hide / Treated Leather", itemName: "Treated Leather", price: 10, weight: 1.5, img: "icons/svg/item-bag.svg", baseQty: 2, dropChance: 0.85, rare: false },
    { key: "provisions", label: "Choice Meat / Provisions", itemName: "Trail Rations (Fresh Meat)", price: 5, weight: 2.0, img: "icons/svg/item-bag.svg", baseQty: 2, dropChance: 0.80, rare: false },
    { key: "venom", label: "Alchemical Gland / Venom", itemName: "Extracted Venom / Toxic Root", price: 20, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 1, dropChance: 0.35, rare: true }
  ]
};

export const HARVEST_CATEGORY_SKILL_MAP = {
  animal:       { keys: ["sur", "hea", "kna"], rx: /\b(survival|heal|nature|leather|butcher|hunter|trapper|skinner)\b/i, label: "Survival / Knowledge (Nature) / Heal" },
  magicalBeast: { keys: ["sur", "kar", "hea"], rx: /\b(survival|arcana|heal|hunter|trapper|leather)\b/i, label: "Survival / Knowledge (Arcana) / Heal" },
  dragon:       { keys: ["kar", "sur", "hea"], rx: /\b(arcana|survival|heal|armor|weapon)\b/i, label: "Knowledge (Arcana) / Survival" },
  vermin:       { keys: ["kna", "sur", "hea"], rx: /\b(nature|survival|poison|alchem|heal)\b/i, label: "Knowledge (Nature) / Craft (Poison) / Survival" },
  plant:        { keys: ["kna", "sur"],        rx: /\b(nature|herbal|alchem|survival|carpentry|wood)\b/i, label: "Knowledge (Nature) / Herbalism / Survival" },
  undead:       { keys: ["kre", "hea"],        rx: /\b(religion|heal|alchem|arcana)\b/i, label: "Knowledge (Religion) / Heal" },
  construct:    { keys: ["kar", "ken", "kdu"], rx: /\b(arcana|engineering|smith|weapon|armor|clockwork|craft)\b/i, label: "Knowledge (Arcana / Engineering) / Smithing" },
  outsider:     { keys: ["kpl", "kar", "kre"], rx: /\b(planes|arcana|religion|alchem)\b/i, label: "Knowledge (Planes) / Arcana" },
  elemental:    { keys: ["kpl", "kar"],        rx: /\b(planes|arcana|alchem)\b/i, label: "Knowledge (Planes) / Arcana" },
  fey:          { keys: ["kna", "kar"],        rx: /\b(nature|arcana|herbal|wood)\b/i, label: "Knowledge (Nature) / Arcana" },
  ooze:         { keys: ["kdu", "kar"],        rx: /\b(dungeoneering|alchem|arcana)\b/i, label: "Knowledge (Dungeoneering) / Alchemy" }
};

export function detectCreatureHarvestTable(targetActor, cfg = getHarvestGmConfig()) {
  const sys = targetActor?.system || {};
  const name = String(targetActor?.name || "").toLowerCase();
  const racialCls = targetActor?.items?.find?.(i => i.type === "class" && i.system?.subType === "racial");
  const rawType = String(racialCls?.system?.creatureType || sys.traits?.creatureType || "").toLowerCase();
  const rawCr = Number(sys.details?.cr?.total ?? sys.details?.cr?.base ?? 1);
  const cr = Number.isFinite(rawCr) ? Math.max(0.5, rawCr) : 1;

  let category = "magicalBeast";
  if (/dragon|wyvern|drake|wyrm/.test(`${rawType} ${name}`)) category = "dragon";
  else if (/vermin|spider|scorpion|wasp|centipede|mantis|beetle|ant|snake|viper|adder/.test(`${rawType} ${name}`)) category = "vermin";
  else if (/elemental|fire|frost|ice|storm|air|earth|water/.test(`${rawType} ${name}`)) category = "elemental";
  else if (/undead|skeleton|zombie|ghoul|wight|wraith|vampire|lich|ghost|shadow/.test(`${rawType} ${name}`)) category = "undead";
  else if (/fey|nymph|dryad|pixie|sprite|redcap|satyr/.test(`${rawType} ${name}`)) category = "fey";
  else if (/construct|golem|clockwork|automaton|animated/.test(`${rawType} ${name}`)) category = "construct";
  else if (/outsider|demon|devil|angel|archon|daemon|elemental|genie/.test(`${rawType} ${name}`)) category = "outsider";
  else if (/plant|treant|shambling|fungus|myceloid|vine|tendriculos/.test(`${rawType} ${name}`)) category = "plant";
  else if (/ooze|slime|cube|jelly|pudding/.test(`${rawType} ${name}`)) category = "ooze";
  else if (/animal|wolf|bear|boar|lion|tiger|deer|elk|horse|eagle|shark/.test(`${rawType} ${name}`)) category = "animal";

  const baseEntries = (HARVEST_PROFILES[category] || HARVEST_PROFILES.magicalBeast).map(e => ({ ...e }));

  // Refine elemental / construct entries by name
  if (category === "elemental" || category === "dragon") {
    if (/cold|frost|ice|white|silver|winter/.test(name)) {
      const ess = baseEntries.find(e => e.key === "essence");
      if (ess) { ess.itemName = "Frostheart Crystal / Ice Essence"; ess.label = "Frostheart / Cryo Essence"; }
    } else if (/acid|black|copper|green/.test(name)) {
      const ess = baseEntries.find(e => e.key === "essence");
      if (ess) { ess.itemName = "Vitriol Salts / Brimstone"; ess.label = "Caustic Dragon Vitriol"; }
    }
  }
  if (category === "construct" && cr >= 8) {
    const met = baseEntries.find(e => e.key === "metal");
    if (met) { met.itemName = cr >= 12 ? "Adamantine Ingot" : "Mithral Ingot"; met.price = cr >= 12 ? 1500 : 500; }
  }

  const crMult = cr >= 12 ? 3 : cr >= 6 ? 2 : 1;
  const dcBase = Number(cfg?.harvestDcBase ?? 140);
  const dcPerCr = Number(cfg?.harvestDcPerCr ?? 12);
  const baseDc = Math.round(dcBase + (Math.min(25, cr) * dcPerCr));
  const { sizeKey, sizeLabel, maxPortions } = getCreatureHarvestCapacity(targetActor);
  const skillRule = getEffectiveSkillRule(DEFAULT_HARVEST_SKILL_RULES, category, cfg?.harvestSkillOverrides);

  return {
    category,
    cr,
    crMult,
    baseDc,
    sizeKey,
    sizeLabel,
    maxPortions,
    requiredSkillHint: formatSkillRuleSummary(skillRule),
    entries: baseEntries
  };
}

/**
 * Resolves the harvester's best matching skill for a specific creature category,
 * honoring GM `harvestSkillOverrides` and enforcing trained skill proficiency (`rank > 0`).
 */
export function getBestHarvestSkillForCategory(harvesterActor, category = "magicalBeast", { is10x = true, cfg = getHarvestGmConfig() } = {}) {
  const rule = getEffectiveSkillRule(DEFAULT_HARVEST_SKILL_RULES, category, cfg?.harvestSkillOverrides);
  const chosen = resolveActorSkillFromRule(harvesterActor, rule, {
    fallbackAbility: "wis",
    fallbackLabel: "Survival"
  });

  const enforceProf = cfg?.requireHarvestProficiency !== false;
  const trained = chosen.rank > 0;
  const carefulReq = is10x
    ? Math.max(10, Number(cfg?.carefulMinRank ?? 30))
    : Math.max(1, Math.round(Number(cfg?.carefulMinRank ?? 30) / 10));
  const untrainedPenalty = (!trained && enforceProf) ? (is10x ? -40 : -4) : 0;

  return {
    ...chosen,
    trained,
    enforceProf,
    untrainedPenalty,
    effectiveMod: chosen.mod + untrainedPenalty,
    carefulMinRank: carefulReq,
    canCareful: !enforceProf || (trained && chosen.rank >= carefulReq),
    canFullDress: !enforceProf || trained,
    canRare: !enforceProf || trained,
    requiredSkillHint: formatSkillRuleSummary(rule)
  };
}

function getBestHarvestSkill(harvesterActor) {
  return getBestHarvestSkillForCategory(harvesterActor, "magicalBeast");
}

/**
 * Pure, unit-testable evaluator for a Monster Harvest attempt:
 * - Enforces Creature-Type Trained Skill Proficiency Gate
 * - Scales DC by CR (`harvestDcBase + CR * harvestDcPerCr`) + Mode + Rare/Apex premiums
 * - Tracks Size-based total harvest portions and applies mild/severe/catastrophic Ruining the Harvest!
 */
export function evaluateMonsterHarvestOutcome({
  targetActor,
  harvesterActor,
  mode = "full",
  selectedEntryKey = "",
  remainingPortions = null,
  dieRes = 100,
  is10x = true,
  cfg = getHarvestGmConfig(),
  rng = Math.random
} = {}) {
  const table = detectCreatureHarvestTable(targetActor, cfg);
  const skill = getBestHarvestSkillForCategory(harvesterActor, table.category, { is10x, cfg });
  const maxPortions = table.maxPortions;
  const remStart = remainingPortions == null ? maxPortions : Math.max(0, Math.min(maxPortions, Number(remainingPortions)));

  if (remStart <= 0) {
    return { ok: false, reason: "No harvestable portions remain on this creature.", table, skill, remainingAfter: 0 };
  }

  // Enforce untrained lockout (only Rushed Grab allowed if proficiency is required and untrained)
  let effectiveMode = mode;
  if (effectiveMode === "targeted" && !skill.canCareful) {
    return {
      ok: false,
      reason: `Careful Extraction requires at least ${skill.carefulMinRank} trained ranks in ${skill.requiredSkillHint}.`,
      table,
      skill,
      remainingAfter: remStart
    };
  }
  if (effectiveMode === "full" && !skill.canFullDress) {
    return {
      ok: false,
      reason: `Full Field Dress requires trained proficiency (at least 1 rank) in ${skill.requiredSkillHint}. Untrained harvesters may only attempt a Rushed Grab (-40 penalty, common drops only).`,
      table,
      skill,
      remainingAfter: remStart
    };
  }

  const pickedEntries = effectiveMode === "targeted"
    ? table.entries.filter(e => e.key === (selectedEntryKey || table.entries[0]?.key))
    : table.entries;

  const targetingRare = effectiveMode === "targeted" && Boolean(pickedEntries[0]?.rare);
  const isApex = table.cr >= 15;

  const scale = is10x ? 1 : 0.1;
  const baseScaled = Math.round(table.baseDc * scale);
  const modeDelta = effectiveMode === "targeted" ? Math.round(-20 * scale)
    : effectiveMode === "rushed" ? Math.round(40 * scale)
    : 0;
  const rarePremium = targetingRare ? Math.round(35 * scale) : 0;
  const apexPremium = isApex ? Math.round((targetingRare ? 40 : 35) * scale) : 0;
  const dc = Math.max(is10x ? 80 : 8, baseScaled + modeDelta + rarePremium + apexPremium);

  const total = Math.round(dieRes) + Math.round(skill.effectiveMod);
  const mos = total - dc;
  const isFumble = is10x ? dieRes <= 10 : dieRes === 1;
  const isNatHigh = is10x ? dieRes >= 191 : dieRes === 20;
  const ruinMargin = is10x ? Math.max(20, Number(cfg?.harvestRuinMargin ?? 50)) : Math.max(2, Math.round(Number(cfg?.harvestRuinMargin ?? 50) / 10));
  const catastrophicMargin = is10x ? 90 : 9;

  let verdict = "clean";
  let outcomeTitle = "Clean Harvest";
  let yieldMult = 1.0;
  let chanceBonus = 0;
  let portionsConsumed = effectiveMode === "full" ? Math.min(remStart, 2) : 1;

  if (isFumble || mos <= -catastrophicMargin) {
    verdict = "catastrophic_ruin";
    outcomeTitle = isFumble ? "Fumble — Entire Corpse Ruined!" : "Catastrophic Failure — Remains Spoiled!";
    yieldMult = 0;
    portionsConsumed = remStart;
  } else if (mos <= -ruinMargin) {
    verdict = "severe_spoil";
    outcomeTitle = "Severe Ruin — Half of Remaining Portions Spoiled";
    yieldMult = 0;
    portionsConsumed = Math.max(1, Math.ceil(remStart / 2));
  } else if (mos < 0) {
    verdict = "mild_fail";
    outcomeTitle = "Failed Extraction — 1 Portion Spoiled";
    yieldMult = 0;
    portionsConsumed = 1;
  } else if (mos >= (is10x ? 50 : 5) || isNatHigh) {
    verdict = "pristine";
    outcomeTitle = "Pristine Extraction (+25% Odds & Bonus Yield)";
    yieldMult = 1.4;
    chanceBonus = 0.25;
  } else {
    verdict = "clean";
    outcomeTitle = "Clean Harvest";
    yieldMult = 1.0;
    chanceBonus = Math.min(0.20, Math.floor(mos / (is10x ? 25 : 3)) * 0.05);
  }

  const remainingAfter = Math.max(0, remStart - portionsConsumed);
  const ruined = remainingAfter <= 0 && yieldMult === 0;
  const modeChanceMod = effectiveMode === "targeted" ? 0.20 : effectiveMode === "rushed" ? -0.25 : 0;
  const modeQtyMult = effectiveMode === "targeted" ? 1.35 : effectiveMode === "rushed" ? 0.6 : 1.0;

  const gained = [];
  const missed = [];

  if (yieldMult > 0) {
    for (const e of pickedEntries) {
      if (e.rare && !skill.canRare) {
        missed.push(`${e.itemName} (Requires trained proficiency)`);
        continue;
      }
      let effChance = Math.max(0.08, Math.min(0.98, (e.dropChance ?? 0.65) + modeChanceMod + chanceBonus));
      if (!skill.trained && skill.enforceProf) effChance = Math.max(0.05, effChance * 0.5);
      const dropRoll = rng();
      if (dropRoll > effChance && !isNatHigh) {
        missed.push(`${e.itemName} (${Math.round(effChance * 100)}% chance missed)`);
        continue;
      }
      const maxQty = Math.max(1, Math.round(e.baseQty * table.crMult * modeQtyMult * yieldMult));
      const minQty = verdict === "pristine" ? Math.max(1, Math.ceil(maxQty * 0.6)) : 1;
      const qty = minQty + Math.floor(rng() * Math.max(1, maxQty - minQty + 1));
      gained.push({ ...e, qty });
    }
  }

  return {
    ok: true,
    table,
    skill,
    mode: effectiveMode,
    dc,
    dieRes: Math.round(dieRes),
    total,
    mos,
    verdict,
    outcomeTitle,
    portionsConsumed,
    remainingBefore: remStart,
    remainingAfter,
    maxPortions,
    ruined,
    gained,
    missed
  };
}

// ─── MONSTER HARVESTING APPLICATIONV2 ───────────────────────────────────────

export class MonsterHarvestApp extends ApplicationV2 {
  constructor(harvesterActor, targetTokenOrActor, options = {}) {
    super(options);
    this.harvester = harvesterActor;
    this.targetToken = targetTokenOrActor?.documentName === "Token" ? targetTokenOrActor : (targetTokenOrActor?.document || null);
    this.targetActor = targetTokenOrActor?.actor || targetTokenOrActor;
    this.mode = "full"; // "targeted" | "full" | "rushed"
    this.selectedEntryKey = "";
    this.includeTrophyDrop = false;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-monster-harvest",
    window: {
      title: "Monster Harvesting & Field Salvage",
      icon: "fas fa-skull",
      resizable: true
    },
    position: { width: 640, height: 590 },
    classes: ["aeris-workshop-app"]
  };

  async _prepareContext() {
    const cfg = getHarvestGmConfig();
    const is10x = (() => {
      try { return game.settings.get(MODULE_ID, "enable10xGranularity") !== false && !this.harvester?.flags?.[MODULE_ID]?.disable10x; }
      catch (e) { return true; }
    })();
    const table = detectCreatureHarvestTable(this.targetActor, cfg);
    if (!this.selectedEntryKey && table.entries.length > 0) {
      this.selectedEntryKey = table.entries[0].key;
    }
    const skill = getBestHarvestSkillForCategory(this.harvester, table.category, { is10x, cfg });
    if (!skill.canFullDress && this.mode === "full") this.mode = "rushed";
    if (!skill.canCareful && this.mode === "targeted") this.mode = skill.canFullDress ? "full" : "rushed";

    const readFlag = (k) => this.targetToken?.getFlag?.(MODULE_ID, k) ?? this.targetActor?.getFlag?.(MODULE_ID, k);
    const savedRem = readFlag("harvestRemaining");
    const legacyHarvested = Boolean(readFlag("harvested"));
    const harvestRuined = Boolean(readFlag("harvestRuined"));
    const remainingPortions = savedRem != null
      ? Math.max(0, Number(savedRem))
      : (legacyHarvested ? 0 : table.maxPortions);

    const isDepleted = remainingPortions <= 0;
    const isDead = isTargetCreatureDead(this.targetActor, this.targetToken);
    const blockedAlive = Boolean(cfg.requireDeadCreature !== false && !isDead);
    const times = {
      targeted: computeHarvestTimeMinutes("targeted", this.targetActor, cfg),
      full: computeHarvestTimeMinutes("full", this.targetActor, cfg),
      rushed: computeHarvestTimeMinutes("rushed", this.targetActor, cfg)
    };
    return {
      cfg,
      is10x,
      harvester: this.harvester,
      targetActor: this.targetActor,
      table,
      skill,
      mode: this.mode,
      selectedEntryKey: this.selectedEntryKey,
      includeTrophyDrop: this.includeTrophyDrop,
      remainingPortions,
      isDepleted,
      harvestRuined,
      isDead,
      blockedAlive,
      times,
      isGM: game.user.isGM
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    const { table, skill, times, is10x } = data;
    const scale = is10x ? 1 : 0.1;
    const selEntry = table.entries.find(e => e.key === data.selectedEntryKey) || table.entries[0];
    const rareBump = data.mode === "targeted" && selEntry?.rare ? Math.round(35 * scale) : 0;
    const apexBump = table.cr >= 15 ? Math.round((data.mode === "targeted" && selEntry?.rare ? 40 : 35) * scale) : 0;
    const baseScaled = Math.round(table.baseDc * scale);
    const modeDc = Math.max(
      is10x ? 80 : 8,
      baseScaled + (data.mode === "targeted" ? Math.round(-20 * scale) : data.mode === "rushed" ? Math.round(40 * scale) : 0) + rareBump + apexBump
    );
    const activeTimeLabel = formatDurationMinutes(times[data.mode]);
    const modeChanceMod = data.mode === "targeted" ? 0.20 : data.mode === "rushed" ? -0.25 : 0;
    const dieFormula = is10x ? "1d200" : "1d20";
    const ruinMargin = is10x ? Math.max(20, Number(data.cfg.harvestRuinMargin ?? 50)) : Math.max(2, Math.round(Number(data.cfg.harvestRuinMargin ?? 50) / 10));

    wrapper.innerHTML = `
      <div class="aeris-card" style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <img src="${escHtml(data.targetActor?.img || "icons/svg/skull.svg")}" width="44" height="44" style="border-radius:6px; border:1px solid var(--aeris-accent);" />
          <div>
            <strong style="font-size:1.08em; color:var(--aeris-accent-strong);">${escHtml(data.targetActor?.name || "Creature")}</strong>
            <div style="font-size:0.8em; color:var(--aeris-text-muted);">
              Type: <strong>${escHtml(table.category.toUpperCase())}</strong> · Size: <strong>${escHtml(table.sizeLabel)}</strong> · CR ${table.cr} · Base DC ${baseScaled} · ${data.isDead ? '<span style="color:#2ecc71;">Defeated</span>' : '<span style="color:#ec7063;">Alive</span>'}
            </div>
            <div style="font-size:0.78em; margin-top:2px; color:${data.remainingPortions > 0 ? "#5dade2" : "#e74c3c"};">
              <strong>Remaining Portions: ${data.remainingPortions} / ${table.maxPortions}</strong>${data.harvestRuined ? " (Ruined)" : ""} · Required: ${escHtml(table.requiredSkillHint)}
            </div>
          </div>
        </div>
        <div style="text-align:right; font-size:0.82em; display:flex; flex-direction:column; align-items:flex-end; gap:3px;">
          <div>Harvester: <strong>${escHtml(data.harvester?.name || "")}</strong></div>
          <div style="color:${skill.trained ? "var(--aeris-success)" : "#e67e22"};">
            ${escHtml(skill.label)} (${skill.effectiveMod >= 0 ? "+" : ""}${skill.effectiveMod}) · ${skill.trained ? `Trained (${skill.rank} ranks)` : "Untrained (-40)"}
          </div>
          ${data.isGM ? `<button type="button" id="mh-gm-config-btn" class="aeris-btn-mini" style="font-size:0.86em;">GM Harvest Rules</button>` : ""}
        </div>
      </div>

      ${!skill.trained && skill.enforceProf ? `
        <div class="aeris-callout" style="border-left-color:#e67e22; background:rgba(230,126,34,0.12); font-size:0.84em;">
          <strong>Untrained Harvester:</strong> ${escHtml(data.harvester?.name || "Character")} has 0 trained ranks in <strong>${escHtml(table.requiredSkillHint)}</strong>. Careful Extraction, Full Field Dress, and Rare Reagents are locked, and Rushed Grab takes a <strong>${skill.untrainedPenalty}</strong> penalty with halved drop odds. Enlist a trained ally or buy materials in town!
        </div>
      ` : ""}

      ${data.blockedAlive ? `
        <div class="aeris-callout" style="border-left-color:var(--aeris-danger); background:rgba(242,108,108,0.12);">
          <strong style="color:var(--aeris-danger);">Living Creature:</strong> Standard field harvesting can only be performed on <strong>dead / defeated</strong> creatures (HP &lt;= 0). To extract flesh or reagents mid-combat, use the <strong>Quick Harvest / Carve Flesh</strong> conditional modifier on an attack roll!${data.isGM ? " <em>(GM can still override below.)</em>" : ""}
        </div>
      ` : ""}

      ${data.isDepleted ? `
        <div class="aeris-callout" style="border-left-color:var(--aeris-danger); display:flex; justify-content:space-between; align-items:center;">
          <span>${data.harvestRuined ? "This creature's remains were ruined during a botched harvest." : "All harvestable portions have been stripped from this creature."}</span>
          ${data.isGM ? `<button type="button" id="mh-reset-flag-btn" class="aeris-btn-mini">GM Reset Portions</button>` : ""}
        </div>
      ` : ""}

      <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <label class="aeris-field-label" style="margin:0;">Choose Field Harvesting Method (Time vs. Risk vs. Portion Cost)</label>
          <span style="font-size:0.75em; color:var(--aeris-text-muted);">Fail: -1 portion · Miss &gt;= ${ruinMargin}: half spoiled · Fumble: all ruined</span>
        </div>
        <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
          <button type="button" class="mh-mode-btn aeris-btn-mini" data-mode="targeted" ${!skill.canCareful ? "disabled" : ""} style="display:flex; flex-direction:column; align-items:flex-start; gap:3px; padding:9px 10px; height:auto; white-space:normal; line-height:1.3; text-align:left; ${!skill.canCareful ? "opacity:0.45;" : ""} ${data.mode === "targeted" ? "border-color:var(--aeris-accent); background:var(--aeris-bg-selected);" : ""}">
            <div style="font-weight:700; font-size:0.95em;">Careful Extract${!skill.canCareful ? " (Locked)" : ""}</div>
            <div style="font-size:0.82em; color:#f39c12; font-weight:700;">${formatDurationMinutes(times.targeted)} · 1 portion</div>
            <div style="font-size:0.78em; color:var(--aeris-text-muted);">${skill.canCareful ? `DC ${baseScaled - Math.round(20 * scale)} (-20) · 1 reagent, +20% odds` : `Needs ${skill.carefulMinRank}+ trained ranks`}</div>
          </button>
          <button type="button" class="mh-mode-btn aeris-btn-mini" data-mode="full" ${!skill.canFullDress ? "disabled" : ""} style="display:flex; flex-direction:column; align-items:flex-start; gap:3px; padding:9px 10px; height:auto; white-space:normal; line-height:1.3; text-align:left; ${!skill.canFullDress ? "opacity:0.45;" : ""} ${data.mode === "full" ? "border-color:var(--aeris-accent); background:var(--aeris-bg-selected);" : ""}">
            <div style="font-weight:700; font-size:0.95em;">Full Field Dress${!skill.canFullDress ? " (Locked)" : ""}</div>
            <div style="font-size:0.82em; color:#5dade2; font-weight:700;">${formatDurationMinutes(times.full)} · 2 portions</div>
            <div style="font-size:0.78em; color:var(--aeris-text-muted);">${skill.canFullDress ? `DC ${baseScaled} · Rolls ALL eligible reagents` : `Requires trained skill`}</div>
          </button>
          <button type="button" class="mh-mode-btn aeris-btn-mini" data-mode="rushed" style="display:flex; flex-direction:column; align-items:flex-start; gap:3px; padding:9px 10px; height:auto; white-space:normal; line-height:1.3; text-align:left; ${data.mode === "rushed" ? "border-color:var(--aeris-accent); background:var(--aeris-bg-selected);" : ""}">
            <div style="font-weight:700; font-size:0.95em;">Rushed Grab</div>
            <div style="font-size:0.82em; color:#58d68d; font-weight:700;">${formatDurationMinutes(times.rushed)} · 1 portion</div>
            <div style="font-size:0.78em; color:var(--aeris-text-muted);">DC ${baseScaled + Math.round(40 * scale)} (+40) · -25% odds, reduced qty</div>
          </button>
        </div>
      </div>

      <div class="aeris-card" style="flex:1; display:flex; flex-direction:column; gap:6px;">
        <label class="aeris-field-label">Probabilistic Harvest Drops (${data.mode === "targeted" ? "Click one reagent to focus on — Rare entries add +35 DC" : "Each entry rolls drop chance & quantity independently"})</label>
        <div style="display:flex; flex-direction:column; gap:5px;">
          ${table.entries.map(e => {
            const maxQty = Math.max(1, Math.round(e.baseQty * table.crMult * (data.mode === "targeted" ? 1.35 : data.mode === "rushed" ? 0.6 : 1)));
            let rawChance = Math.max(0.08, Math.min(0.95, (e.dropChance ?? 0.65) + modeChanceMod));
            if (!skill.trained && skill.enforceProf) rawChance = Math.max(0.05, rawChance * 0.5);
            const chancePct = Math.round(rawChance * 100);
            const lockedRare = Boolean(e.rare && !skill.canRare);
            const isSel = data.mode === "targeted" && data.selectedEntryKey === e.key;
            return `
              <div class="aeris-list-row mh-entry-row ${isSel ? "selected" : ""}" data-key="${e.key}" style="justify-content:space-between; cursor:${data.mode === "targeted" && !lockedRare ? "pointer" : "default"}; opacity:${lockedRare ? 0.42 : (data.mode === "targeted" && !isSel ? 0.55 : 1)};">
                <div style="display:flex; align-items:center; gap:8px;">
                  <img src="${e.img}" width="24" height="24" />
                  <div>
                    <div class="aeris-row-title">${escHtml(e.itemName)}${e.rare ? ` <span style="font-size:0.76em; color:#f5c542; border:1px solid rgba(245,197,66,0.45); border-radius:4px; padding:0 4px;">RARE</span>` : ""}</div>
                    <div class="aeris-row-sub">${escHtml(e.label)} · ~${e.price} GP · ${lockedRare ? '<span style="color:#e74c3c;">Locked (Needs Trained Skill)</span>' : `<strong>${chancePct}% base chance</strong>`}</div>
                  </div>
                </div>
                <span class="aeris-price-badge">1–${maxQty}x</span>
              </div>
            `;
          }).join("")}
        </div>
        ${data.isGM ? `
          <label style="display:flex; align-items:center; gap:6px; margin-top:6px; font-size:0.84em; cursor:pointer; color:#f5c542;">
            <input type="checkbox" id="mh-trophy-cb" ${data.includeTrophyDrop ? "checked" : ""}>
            <span>GM Bonus: Also roll a CR-scaled D200 Variance Trophy / Relic Drop on success</span>
          </label>
        ` : ""}
      </div>

      <button type="button" id="mh-execute-btn" class="aeris-btn-primary" ${(data.isDepleted || data.blockedAlive) && !data.isGM ? "disabled" : ""} style="padding:10px;">
        ${data.blockedAlive && !data.isGM
          ? "Target Must Be Dead to Field-Harvest"
          : data.isDepleted && !data.isGM
            ? "No Harvestable Portions Remaining"
            : `Spend ${activeTimeLabel} — Roll ${escHtml(skill.label)} (${dieFormula} ${skill.effectiveMod >= 0 ? "+" : ""}${skill.effectiveMod} vs DC ${modeDc})`}
      </button>
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _onRender() {
    const root = this.element;
    if (!root) return;
    root.querySelectorAll(".mh-mode-btn").forEach(btn => btn.addEventListener("click", () => {
      if (btn.disabled) return;
      this.mode = btn.dataset.mode;
      this.render();
    }));
    root.querySelectorAll(".mh-entry-row").forEach(row => row.addEventListener("click", () => {
      if (this.mode !== "targeted") return;
      this.selectedEntryKey = row.dataset.key;
      this.render();
    }));
    root.querySelector("#mh-trophy-cb")?.addEventListener("change", e => {
      this.includeTrophyDrop = e.target.checked;
    });
    root.querySelector("#mh-gm-config-btn")?.addEventListener("click", () => {
      openHarvestGmConfigDialog({ onSaved: () => this.render() });
    });
    root.querySelector("#mh-reset-flag-btn")?.addEventListener("click", async () => {
      for (const k of ["harvested", "harvestRemaining", "harvestRuined"]) {
        if (this.targetToken?.unsetFlag) await this.targetToken.unsetFlag(MODULE_ID, k);
        if (this.targetActor?.unsetFlag) await this.targetActor.unsetFlag(MODULE_ID, k);
      }
      ui.notifications.info("Reset harvest portions on creature.");
      this.render();
    });
    root.querySelector("#mh-execute-btn")?.addEventListener("click", async () => {
      const cfg = getHarvestGmConfig();
      if (cfg.requireDeadCreature !== false && !isTargetCreatureDead(this.targetActor, this.targetToken) && !game.user.isGM) {
        return ui.notifications.warn("Standard field harvesting can only be done on dead creatures! Use Combat Quick Harvest during battle.");
      }

      const is10x = (() => {
        try { return game.settings.get(MODULE_ID, "enable10xGranularity") !== false && !this.harvester?.flags?.[MODULE_ID]?.disable10x; }
        catch (e) { return true; }
      })();
      const table = detectCreatureHarvestTable(this.targetActor, cfg);
      const readFlag = (k) => this.targetToken?.getFlag?.(MODULE_ID, k) ?? this.targetActor?.getFlag?.(MODULE_ID, k);
      const savedRem = readFlag("harvestRemaining");
      const currentRem = savedRem != null ? Math.max(0, Number(savedRem)) : (readFlag("harvested") ? 0 : table.maxPortions);
      const effectiveRem = (currentRem <= 0 && game.user.isGM) ? table.maxPortions : currentRem;

      const dieFormula = is10x ? "1d200" : "1d20";
      const dieRoll = await new Roll(dieFormula).evaluate();
      const dieRes = Math.round(dieRoll.total);

      const res = evaluateMonsterHarvestOutcome({
        targetActor: this.targetActor,
        harvesterActor: this.harvester,
        mode: this.mode,
        selectedEntryKey: this.selectedEntryKey,
        remainingPortions: effectiveRem,
        dieRes,
        is10x,
        cfg
      });

      if (!res.ok) {
        return ui.notifications.warn(res.reason || "Cannot harvest this creature.");
      }

      const timeMins = computeHarvestTimeMinutes(res.mode, this.targetActor, cfg);
      const timeStr = formatDurationMinutes(timeMins);
      const gainedItems = [];

      for (const e of res.gained) {
        const existing = this.harvester.items.find(i => i.name.toLowerCase() === e.itemName.toLowerCase() && i.type === "loot");
        if (existing) {
          await existing.update({ "system.quantity": (existing.system?.quantity ?? 1) + e.qty });
        } else {
          await this.harvester.createEmbeddedDocuments("Item", [{
            name: e.itemName,
            type: "loot",
            img: e.img,
            system: {
              subType: "tradeGoods",
              quantity: e.qty,
              price: { base: e.price, unit: "gp" },
              weight: { value: e.weight },
              identified: true,
              description: { value: `<p>Harvested from <strong>${escHtml(this.targetActor.name)}</strong> (${table.category}, ${timeStr}). Ready for use in Artisan's Workbench.</p>` }
            }
          }]);
        }
        gainedItems.push(`${e.qty}x ${e.itemName}`);
      }

      // Optional GM Variance Trophy / Gear Drop
      if (this.includeTrophyDrop && game.user.isGM && res.mos >= 0 && (res.verdict === "clean" || res.verdict === "pristine")) {
        const trophyEnh = table.cr >= 12 ? 3 : table.cr >= 7 ? 2 : table.cr >= 3 ? 1 : 0;
        const trophyBase = {
          name: `${this.targetActor.name} Trophy Fangblade`,
          type: "weapon",
          img: "icons/svg/sword.svg",
          system: {
            quantity: 1,
            masterwork: true,
            price: { base: Math.max(320, trophyEnh * trophyEnh * 2000 + 320), unit: "gp" },
            weight: { value: 2 },
            identified: true,
            actions: [{ _id: foundry.utils.randomID(16), name: "Attack", activation: { type: "attack", cost: 1 }, actionType: "mwak", damage: { parts: [{ formula: "1d60", types: ["piercing"] }] }, ability: { attack: "str", damage: "str", critRange: 191, critMult: 2 } }]
          }
        };
        const { itemData, profile } = applyGranularRollVarianceToItem(trophyBase, { tierBias: 0.4, baseEnh: trophyEnh, isD200: is10x, source: `Harvested from ${this.targetActor.name}` });
        await this.harvester.createEmbeddedDocuments("Item", [itemData]);
        gainedItems.push(`${itemData.name} (${profile.overallPct}%)`);
      }

      try {
        const holder = this.targetToken?.setFlag ? this.targetToken : this.targetActor;
        if (holder?.setFlag) {
          await holder.setFlag(MODULE_ID, "harvestRemaining", res.remainingAfter);
          await holder.setFlag(MODULE_ID, "harvested", res.remainingAfter <= 0);
          if (res.verdict === "catastrophic_ruin" || res.ruined) {
            await holder.setFlag(MODULE_ID, "harvestRuined", true);
          }
        }
      } catch (e) {}

      const borderCol = res.verdict === "pristine" ? "#f5c542" : res.verdict === "clean" ? "#2ecc71" : "#e74c3c";
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.harvester }),
        content: `
          <div class="pf1 chat-card" style="padding:8px; border-left:4px solid ${borderCol};">
            <strong>Monster Harvest: ${escHtml(this.targetActor.name)} <span style="font-weight:500; font-size:0.86em; color:#636e72;">(${timeStr} · ${res.remainingAfter}/${res.maxPortions} portions left)</span></strong>
            <div style="font-size:0.85em; margin:3px 0;"><strong>${escHtml(this.harvester.name)}</strong> rolled ${escHtml(res.skill.label)} <code>${dieFormula}(${res.dieRes}) ${res.skill.effectiveMod >= 0 ? "+" : ""}${res.skill.effectiveMod} = ${res.total}</code> vs DC ${res.dc} — <strong>${escHtml(res.outcomeTitle)}</strong></div>
            ${gainedItems.length ? `<div style="font-size:0.85em;"><strong>Harvested:</strong> ${gainedItems.map(escHtml).join(", ")}</div>` : `<div style="font-size:0.85em; color:#c0392b;">No usable reagents salvaged (${res.portionsConsumed} portion${res.portionsConsumed === 1 ? "" : "s"} consumed/spoiled).</div>`}
            ${res.missed.length ? `<div style="font-size:0.78em; color:#7f8c8d; margin-top:2px;">Spoiled / Missed: ${res.missed.map(escHtml).join(" · ")}</div>` : ""}
          </div>
        `
      });

      if (res.remainingAfter > 0) this.render();
      else this.close();
    });
  }
}

export function openMonsterHarvestDialog() {
  const targeted = Array.from(game.user?.targets || [])[0];
  const controlled = canvas?.tokens?.controlled || [];
  let targetTok = targeted || controlled.find(t => t.actor?.type === "npc");
  let harvester = controlled.find(t => t.actor?.type === "character")?.actor
    || game.user?.character
    || (game.actors?.contents || []).find(a => a.type === "character" && a.isOwner);

  if (!targetTok) {
    return ui.notifications.warn("Target (press T) or select a monster/NPC token on the canvas to harvest!");
  }
  if (!harvester) {
    harvester = controlled[0]?.actor;
  }
  if (!harvester) {
    return ui.notifications.warn("Select or assign a character to perform the harvest.");
  }
  new MonsterHarvestApp(harvester, targetTok).render({ force: true });
}

// ─── WORKSHOP PHYSICAL SALVAGE & ARCANE DISENCHANT ENGINE ───────────────────

/**
 * Resolves the actor's best governing skill for Physical Salvage (`mode: "salvage"`)
 * or Arcane Disenchant (`mode: "disenchant"`), honoring GM `salvageSkillOverrides`
 * and `requireSalvageProficiency`.
 */
export function getBestSalvageOrDisenchantSkill(actor, mode = "salvage", { is10x = true, gmConfig = null } = {}) {
  const cfg = gmConfig || getWorkshopGmConfig();
  const keyMode = mode === "disenchant" ? "disenchant" : "salvage";
  const rule = getEffectiveSkillRule(DEFAULT_SALVAGE_SKILL_RULES, keyMode, cfg?.salvageSkillOverrides);
  const chosen = resolveActorSkillFromRule(actor, rule, {
    fallbackAbility: "int",
    fallbackLabel: keyMode === "disenchant" ? "Spellcraft" : "Craft"
  });
  const enforceProf = cfg?.requireSalvageProficiency !== false;
  const trained = chosen.rank > 0;
  const untrainedPenalty = (!trained && enforceProf) ? (is10x ? -40 : -4) : 0;
  return {
    ...chosen,
    trained,
    enforceProf,
    untrainedPenalty,
    effectiveMod: chosen.mod + untrainedPenalty,
    canRecoverRare: !enforceProf || trained,
    requiredSkillHint: formatSkillRuleSummary(rule)
  };
}

/**
 * Computes expected material & arcane residue returns and calibrated DCs for Salvaging or Disenchanting an item.
 */
export function evaluateItemSalvagePreview(item, gmConfig = null) {
  if (!item) return null;
  const cfg = gmConfig || getWorkshopGmConfig();
  const name = String(item.name || "").toLowerCase();
  const enh = Number(item.system?.enh ?? item.system?.armor?.enh ?? 0);
  const enhTier = enh >= 10 ? Math.floor(enh / 10) : enh;
  const cl = Number(item.system?.cl || 0);
  const priceGp = Number(item.system?.price?.base ?? item.system?.price ?? 0);
  const weight = Math.max(0.5, Number(item.system?.weight?.value ?? 2));
  const isMagic = enhTier > 0 || cl > 0 || String(item.system?.subType || "").toLowerCase() === "wondrous" || Boolean(item.system?.aura?.school);

  // Physical Salvage yield
  let matName = "Steel Ingot";
  let matPrice = 5;
  let matImg = "icons/commodities/metal/ingot-iron.webp";
  let isExoticMat = false;
  if (/adamantine/.test(name)) { matName = "Adamantine Ingot"; matPrice = 1500; isExoticMat = true; }
  else if (/mithral/.test(name)) { matName = "Mithral Ingot"; matPrice = 500; matImg = "icons/commodities/metal/ingot-silver.webp"; isExoticMat = true; }
  else if (/cold\s*iron/.test(name)) { matName = "Cold Iron Ingot"; matPrice = 50; }
  else if (/silver/.test(name)) { matName = "Alchemical Silver Bar"; matPrice = 25; matImg = "icons/commodities/metal/ingot-silver.webp"; }
  else if (/dragonhide|dragon\s*scale/.test(name)) { matName = "Dragon Scales / Hide"; matPrice = 250; matImg = "icons/svg/shield.svg"; isExoticMat = true; }
  else if (/darkwood/.test(name)) { matName = "Darkwood Plank"; matPrice = 50; matImg = "icons/svg/chest.svg"; }
  else if (/\b(leather|hide|boot|glove|belt|bag|cloak|robe|cloth|silk)\b/.test(name)) { matName = "Treated Leather"; matPrice = 4; matImg = "icons/svg/item-bag.svg"; }
  else if (/\b(bow|crossbow|club|staff|wood|spear|lute|harp|chest)\b/.test(name)) { matName = "Crafting Timber"; matPrice = 3; matImg = "icons/svg/chest.svg"; }

  const basePhysQty = Math.max(1, Math.min(6, Math.round(weight / 4) || 1));

  // Arcane Disenchant yield
  const residueQty = isMagic ? Math.max(2, (enhTier * 3) || Math.ceil(Math.sqrt(Math.max(50, priceGp) / 200))) : 0;
  let catalystItem = null;
  if (isMagic) {
    if (/flam|fire|ember|solar|phoenix/.test(name)) catalystItem = { name: "Ruby (Flaming Catalyst)", price: 250, img: "icons/svg/fire.svg" };
    else if (/frost|cold|ice|winter/.test(name)) catalystItem = { name: "Sapphire (Frost Catalyst)", price: 250, img: "icons/svg/aura.svg" };
    else if (/shock|lightning|storm|wing|fly/.test(name)) catalystItem = { name: "Topaz (Shock Catalyst)", price: 250, img: "icons/svg/lightning.svg" };
    else if (/corros|acid|venom|poison/.test(name)) catalystItem = { name: "Emerald (Corrosive Catalyst)", price: 250, img: "icons/svg/acid.svg" };
    else if (priceGp >= 6000 || cl >= 9 || enhTier >= 3) catalystItem = { name: "Pure Mana Crystal", price: 250, img: "icons/svg/aura.svg" };
  }

  const salvBase = Math.max(80, Number(cfg?.salvageBaseDc ?? 140));
  const disBase = Math.max(100, Number(cfg?.disenchantBaseDc ?? 170));
  const salvageDc = salvBase + (enhTier * 20) + (isExoticMat ? 25 : 0);
  const disenchantDc = disBase + (Math.max(enhTier, Math.ceil(cl / 2)) * 25);

  return {
    item,
    isMagic,
    isExoticMat,
    enhTier,
    cl,
    priceGp,
    salvageDc,
    disenchantDc,
    ruinMargin: Math.max(20, Number(cfg?.salvageRuinMargin ?? 50)),
    physical: { name: matName, qty: basePhysQty, price: matPrice, img: matImg },
    arcane: { residueQty, catalyst: catalystItem }
  };
}

export async function executeItemSalvageOrDisenchant(actor, item, {
  mode = "salvage",
  skillMod = null,
  bonusMod = 0,
  skillLabel = null,
  timeMinutes = 15,
  is10x = true,
  gmConfig = null,
  rollFn = null,
  postChat = true
} = {}) {
  const cfg = gmConfig || getWorkshopGmConfig();
  const prev = evaluateItemSalvagePreview(item, cfg);
  if (!prev) return null;

  const scale = is10x ? 1 : 0.1;
  const resolvedSkill = getBestSalvageOrDisenchantSkill(actor, mode, { is10x, gmConfig: cfg });
  const effMod = skillMod != null
    ? Math.round(Number(skillMod) + Number(bonusMod || 0))
    : Math.round(resolvedSkill.effectiveMod + Number(bonusMod || 0));
  const effLabel = skillLabel || resolvedSkill.label;
  const dc = Math.max(is10x ? 80 : 8, Math.round((mode === "disenchant" ? prev.disenchantDc : prev.salvageDc) * scale));

  const dieFormula = is10x ? "1d200" : "1d20";
  let dieRes = 0;
  if (typeof rollFn === "function") {
    dieRes = Math.round(Number(await rollFn(dieFormula)));
  } else {
    const r = await new Roll(dieFormula).evaluate();
    dieRes = Math.round(r.total);
  }
  const total = dieRes + effMod;
  const mos = total - dc;
  const isFumble = is10x ? dieRes <= 10 : dieRes === 1;
  const isCrit = is10x ? dieRes >= 191 : dieRes === 20;
  const ruinMargin = Math.max(is10x ? 20 : 2, Math.round(prev.ruinMargin * scale));

  let verdict = "clean";
  let yieldMult = 1.0;
  if (isFumble || mos <= -ruinMargin) {
    verdict = "ruined";
    yieldMult = 0;
  } else if (mos < 0) {
    verdict = "partial";
    yieldMult = 0.5;
  } else if (mos >= Math.round(50 * scale) || isCrit) {
    verdict = "pristine";
    yieldMult = 1.5;
  }

  if (!resolvedSkill.trained && resolvedSkill.enforceProf && yieldMult > 0) {
    yieldMult = Math.max(0.25, yieldMult * 0.5);
  }
  const isRefinedBonus = verdict === "pristine" && resolvedSkill.canRecoverRare && (mos >= Math.round(60 * scale) || isCrit);

  const rewards = [];
  const grantLoot = async (name, qty, price, img) => {
    if (qty <= 0) return;
    const existing = actor.items?.find?.(i => i.name.toLowerCase() === name.toLowerCase() && i.type === "loot");
    if (existing && typeof existing.update === "function") {
      await existing.update({ "system.quantity": (existing.system?.quantity ?? 1) + qty });
    } else if (typeof actor.createEmbeddedDocuments === "function") {
      await actor.createEmbeddedDocuments("Item", [{
        name,
        type: "loot",
        img: img || "icons/svg/item-bag.svg",
        system: { subType: "tradeGoods", quantity: qty, price: { base: price, unit: "gp" }, weight: { value: 0.5 }, identified: true }
      }]);
    }
    rewards.push(`${qty}x ${name}`);
  };

  if (yieldMult > 0) {
    if (mode === "disenchant" && prev.isMagic) {
      const resQty = Math.max(1, Math.round(prev.arcane.residueQty * yieldMult));
      await grantLoot("Arcane Residue", resQty, 5, "icons/svg/aura.svg");
      if (prev.arcane.catalyst && mos >= 0 && resolvedSkill.canRecoverRare) {
        await grantLoot(prev.arcane.catalyst.name, 1, prev.arcane.catalyst.price, prev.arcane.catalyst.img);
      }
      if (mos >= Math.round(40 * scale) && resolvedSkill.canRecoverRare) {
        await grantLoot(prev.physical.name, 1, prev.physical.price, prev.physical.img);
      }
    } else {
      const physQty = Math.max(1, Math.round(prev.physical.qty * yieldMult));
      const matLabel = (isRefinedBonus && /^(Steel|Mithral|Adamantine|Cold Iron|Crafting Timber|Treated Leather)/i.test(prev.physical.name))
        ? `Refined ${prev.physical.name}`
        : prev.physical.name;
      await grantLoot(matLabel, physQty, isRefinedBonus ? prev.physical.price * 2 : prev.physical.price, prev.physical.img);
      if (prev.isMagic && mos >= 0 && resolvedSkill.canRecoverRare) {
        await grantLoot("Arcane Residue", Math.max(1, Math.floor(prev.arcane.residueQty * 0.5)), 5, "icons/svg/aura.svg");
      }
    }
  }

  const curQty = Number(item.system?.quantity ?? 1);
  if (curQty <= 1 && typeof item.delete === "function") await item.delete();
  else if (typeof item.update === "function") await item.update({ "system.quantity": curQty - 1 });

  if (postChat && typeof ChatMessage !== "undefined") {
    const borderCol = verdict === "ruined" ? "#e74c3c" : verdict === "pristine" ? "#f5c542" : (mode === "disenchant" ? "#9b59b6" : "#e67e22");
    const verdictLabel = verdict === "ruined"
      ? (mode === "disenchant" ? "Arcane Collapse — Item Shattered into Worthless Slag!" : "Ruined Salvage — Item Destroyed with No Usable Stock!")
      : verdict === "pristine"
        ? "Pristine Recovery (1.5x Yield)"
        : verdict === "partial"
          ? "Rough Recovery (Reduced Yield)"
          : "Clean Recovery";
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card" style="padding:8px; border-left:4px solid ${borderCol};">
          <strong>${mode === "disenchant" ? "Arcane Disenchant" : "Physical Salvage"}: ${escHtml(item.name)} <span style="font-weight:500; font-size:0.86em; color:#636e72;">(${formatDurationMinutes(timeMinutes)})</span></strong>
          <div style="font-size:0.84em; margin:3px 0;">${escHtml(actor.name)} rolled ${escHtml(effLabel)} <code>${dieFormula}(${dieRes}) ${effMod >= 0 ? "+" : ""}${effMod} = ${total}</code> vs DC ${dc} — <strong>${escHtml(verdictLabel)}</strong></div>
          ${rewards.length
            ? `<div style="font-size:0.85em;"><strong>Recovered:</strong> ${rewards.map(escHtml).join(", ")}</div>`
            : `<div style="font-size:0.85em; color:#c0392b;">Nothing usable could be salvaged from the destroyed remains.</div>`}
        </div>
      `
    });
  }

  return { rewards, total, dieRes, dc, mos, verdict, ruined: verdict === "ruined", skill: resolvedSkill, timeMinutes };
}

// ─── GM HARVEST & COMBAT QUICK-HARVEST TUNING DIALOG ────────────────────────

export const HARVEST_SETTING_DOCS = {
  requireDeadCreature: {
    label: "Require Defeated Creature (HP <= 0) for Field Harvesting",
    category: "Field Harvesting",
    defaultLabel: "On",
    shortHint: "Block standard field harvesting until the targeted creature is at 0 HP or below.",
    description: "Prevents players from using the full Field Harvest window on living enemies mid-fight (they must use Combat Quick Harvest instead if allowed). GMs can always override.",
    example: "With this ON, players must finish off a dragon before spending 90+ minutes carefully extracting scales.",
    impact: "Turn OFF only if you want players able to harvest living/restrained creatures through the standard dialog."
  },
  requireHarvestProficiency: {
    label: "Require Trained Skill Proficiency for Harvesting & Nodes",
    category: "Field Harvesting",
    defaultLabel: "On",
    shortHint: "Require trained ranks in the creature's matching discipline (or node skill) for Careful/Full harvests and rare reagents.",
    description: "Prevents untrained characters with 0 ranks from easily stripping high-value monster parts or rich resource nodes. Untrained harvesters are limited to Rushed Grab at -40 penalty with halved drop odds and cannot extract Rare catalysts or Tier 3+ node yields.",
    example: "A fighter with 0 Knowledge (Arcana) and 0 Survival must enlist the party ranger/wizard to harvest a dragon or buy dragon scales in town.",
    impact: "Turn OFF if you want any party member to harvest all creatures and nodes freely regardless of training.",
    related: ["Careful Extraction Min Ranks (10x)", "Harvest Base DC", "Harvest +DC per CR"]
  },
  carefulMinRank: {
    label: "Careful Extraction Min Ranks (10x)",
    category: "Field Harvesting",
    defaultLabel: "30 Ranks (3 in 1x)",
    shortHint: "Minimum trained ranks needed in the matching harvest skill to unlock Careful Extraction.",
    description: "Sets the rank floor required to perform surgical Careful Extraction on monsters, rewarding specialists who invest ranks into Survival, Heal, or creature Knowledge.",
    example: "At 30 ranks (3 in classic PF1e), a character must be at least level 3 with dedicated investment to carefully dissect rare cores.",
    impact: "Lower to 10 to unlock Careful Extraction at level 1; raise to 50 for mid-level specialization.",
    related: ["Require Trained Skill Proficiency for Harvesting & Nodes"]
  },
  harvestDcBase: {
    label: "Harvest Base DC (D200)",
    category: "Field Harvesting",
    defaultLabel: "140",
    shortHint: "Starting DC for monster harvesting before adding CR scaling, mode modifiers, and Rare/Apex premiums.",
    description: "Calibrated for Pathfinder D200 skill totals (where level 10 specialists reach +200 to +300). Formula: `Base DC + (CR x +DC per CR)` plus +35 for Rare targets and +35/+40 for CR 15+ Apex creatures.",
    example: "At Base 140 and +12/CR: CR 1 = DC 152, CR 5 = DC 200, CR 10 = DC 260, CR 15 = DC 320.",
    impact: "Raise to 160–180 for a tougher hunting campaign; lower to 110–120 for forgiving low-level play.",
    related: ["Harvest +DC per CR", "Harvest Ruin Miss Margin"]
  },
  harvestDcPerCr: {
    label: "Harvest +DC per Creature CR",
    category: "Field Harvesting",
    defaultLabel: "+12 / CR",
    shortHint: "How much the monster harvest DC increases for each point of creature Challenge Rating.",
    description: "Keeps harvesting challenging as characters scale through mid and high levels instead of becoming an automatic roll at level 10+.",
    example: "At +12 per CR, a CR 12 dragon adds +144 DC on top of Base DC 140 (DC 284 before Rare premiums).",
    impact: "Raise to 15 for brutal high-CR boss harvesting; lower to 8–10 for gentler scaling.",
    related: ["Harvest Base DC (D200)"]
  },
  harvestRuinMargin: {
    label: "Harvest Ruin Miss Margin (D200)",
    category: "Field Harvesting",
    defaultLabel: "50 (on d200)",
    shortHint: "Missing the harvest DC by this margin or more spoils half the creature's remaining portions (fumble 1-10 ruins all).",
    description: "Controls how punishing failed harvests are on both monsters and world Resource Nodes. Any failure consumes 1 portion/charge; missing by this margin spoils half of what remains; a Natural Fumble (1–10) or missing by 90+ ruins the entire corpse or collapses the node.",
    example: "With margin 50 against DC 240: rolling 191–239 spoils 1 portion; rolling 151–190 spoils half; rolling 150 or less (or Nat 1–10) ruins the whole corpse.",
    impact: "Lower to 35 for harsher risk; raise to 70 for more forgiving failures.",
    related: ["Harvest Base DC (D200)", "Node Tier Global DC Offset"]
  },
  requireGatheringTools: {
    label: "Require Gathering Tools on Resource Nodes",
    category: "Resource Nodes",
    defaultLabel: "On",
    shortHint: "Characters without matching gathering tools (Pick, Sickle, Axe, Arcane Lens, etc.) take a -20 penalty on Resource Nodes.",
    description: "Checks the gatherer's inventory for the matching node tool kit (Miner's Pick for Ore Veins, Herbalist Kit for Herb Patches, Woodcutter's Axe for Timber, etc.). Gathering without proper tools incurs a -20 penalty and cannot trigger Bonus Yield on Pristine hits.",
    example: "A party mining a Mithral Vein without a Miner's Pick or Smithing Tools suffers -20 to the roll.",
    impact: "Turn OFF to gather from scene Resource Nodes without checking inventory tools.",
    related: ["Node Tier Global DC Offset"]
  },
  nodeDcOffset: {
    label: "Node Tier Global DC Offset (D200)",
    category: "Resource Nodes",
    defaultLabel: "0 (T1:160 .. T5:410)",
    shortHint: "Flat DC adjustment applied across all 5 Resource Node difficulty tiers.",
    description: "Shifts the entire 5-tier Resource Node ladder (Tier 1: 160, Tier 2: 220, Tier 3: 280, Tier 4: 340, Tier 5: 410) up or down without editing individual spawned nodes.",
    example: "Set to +30 to make all veins, herb patches, and ley-crystals tougher for high-optimization parties.",
    impact: "Leave at 0 for balanced D200 progression; adjust +/-50 to match your table's skill optimization.",
    related: ["Require Gathering Tools on Resource Nodes"]
  },
  carefulMinutesBase: {
    label: "Careful Extraction Time (min, Medium)",
    category: "Field Harvesting",
    defaultLabel: "90 min",
    shortHint: "Base downtime minutes for Careful Extraction on a Medium creature (scales up for Large+ creatures).",
    description: "Careful Extraction lets players target specific high-value reagents with an easier DC and improved drop odds, balanced by taking significantly longer than a field dress or rushed grab.",
    example: "At 90 min base, a Medium monster takes 1.5 hours and a Huge monster takes roughly 3–4 hours.",
    impact: "Raise to make careful extraction a camp/rest decision; lower for fast-paced dungeon crawls.",
    related: ["Full Field Dress Time", "Rushed Grab Time"]
  },
  fullDressMinutesBase: {
    label: "Full Field Dress Time (min, Medium)",
    category: "Field Harvesting",
    defaultLabel: "45 min",
    shortHint: "Base downtime minutes for Full Field Dress on a Medium creature (scales with creature size).",
    description: "Standard balanced harvest option yielding a spread of creature-type materials at normal DC and moderate time cost.",
    example: "At 45 min base, field-dressing a Medium beast takes 45 minutes.",
    impact: "Keep roughly half of Careful Extraction time so players have a meaningful tradeoff.",
    related: ["Careful Extraction Time", "Rushed Grab Time"]
  },
  rushedMinutesBase: {
    label: "Rushed Grab Time (min, Medium)",
    category: "Field Harvesting",
    defaultLabel: "5 min",
    shortHint: "Base minutes for a quick Rushed Grab (harder DC and reduced drop odds, but fast).",
    description: "Lets players snatch basic trophies/reagents quickly before reinforcements arrive, at a higher DC and lower yield.",
    example: "At 5 min base, grabbing a fang or hide strip takes just 5 minutes.",
    impact: "Keep between 1–10 minutes so it feels genuinely hurried.",
    related: ["Careful Extraction Time", "Full Field Dress Time"]
  },
  enableCombatQuickHarvest: {
    label: "Enable Combat Quick Harvest / Carve Flesh",
    category: "Combat Quick Harvest",
    defaultLabel: "On",
    shortHint: "Adds an optional 'Quick Harvest / Carve Flesh' conditional modifier checkbox to PF1e attack roll dialogs.",
    description: "Allows eligible characters to take an attack roll penalty mid-combat to carve a flesh/scale/venom reagent directly off a living monster on a hit.",
    example: "A ranger checks Quick Harvest (-20 Atk) on a dagger attack; if it hits, there is a 20% base chance to carve a reagent straight into inventory.",
    impact: "Turn OFF to keep all monster harvesting strictly post-combat.",
    related: ["Who Can Use Quick Harvest", "Combat Attack Penalty", "Base Drop Chance %"]
  },
  combatQuickHarvestMode: {
    label: "Who Can Use Quick Harvest",
    category: "Combat Quick Harvest",
    defaultLabel: "GM-Allocated Characters Only",
    shortHint: "Choose whether only GM-approved PCs or all player characters see the Quick Harvest attack checkbox.",
    description: "Lets the GM grant Quick Harvest as a special campaign perk, boon, or hunter training to specific PCs rather than giving it to everyone by default.",
    example: "Check only the party's monster hunter in the list below to make Quick Harvest their signature trick.",
    impact: "Switch to 'All Player Characters' if you want the entire party able to try mid-combat carving."
  },
  combatQuickHarvestMaxPerTarget: {
    label: "Max Carves Per Living Creature",
    category: "Combat Quick Harvest",
    defaultLabel: "2 Carves",
    shortHint: "Limits how many reagents can be carved off a single living monster during combat.",
    description: "Prevents farming infinite reagents from a regenerating or high-HP monster by capping successful combat carves per creature.",
    example: "At 2, once two reagents have been carved from a troll, further Quick Harvest attacks cannot extract more.",
    impact: "Set to 1 for strict scarcity; raise to 3–5 for giant boss monsters."
  },
  combatQuickHarvestAttackPenalty: {
    label: "Quick Harvest Attack Penalty (D200)",
    category: "Combat Quick Harvest",
    defaultLabel: "-20 (-2 in 1x)",
    shortHint: "Attack roll penalty applied when checking Quick Harvest on an attack (auto-scales /10 in 1x mode).",
    description: "Represents aiming carefully to sever a usable trophy/gland instead of striking purely for lethality.",
    example: "At -20 (equivalent to -2 in classic PF1e), using Quick Harvest carries a meaningful accuracy tradeoff.",
    impact: "Slide further negative (-40) for higher risk; set to 0 for penalty-free carving.",
    related: ["Base Drop Chance %", "Crit Bonus Chance %"]
  },
  combatQuickHarvestBaseChancePct: {
    label: "Base Drop Chance %",
    category: "Combat Quick Harvest",
    defaultLabel: "20%",
    shortHint: "Base percentage chance to carve a reagent on a successful Quick Harvest hit (plus skill & size bonuses).",
    description: "Baseline odds before adding small bonuses from the attacker's Survival/Craft modifier (up to +25%) and the target's size.",
    example: "At 20% base, a skilled hunter fighting a Large beast typically lands around 30–35% per hit.",
    impact: "Raise toward 40–50% for frequent combat trophies; lower to 10–15% to keep it a rare bonus.",
    related: ["Crit Bonus Chance %"]
  },
  combatQuickHarvestCritBonusPct: {
    label: "Crit Bonus Chance (+%)",
    category: "Combat Quick Harvest",
    defaultLabel: "+15%",
    shortHint: "Extra drop chance added when a Quick Harvest attack scores a critical hit (also unlocks rarer core drops).",
    description: "Rewards critical hits during a Quick Harvest strike with both higher extraction odds and access to the creature's rarer reagent entries.",
    example: "With 20% base and +15% crit bonus, critting jumps the baseline chance to 35% and can drop rare cores.",
    impact: "Raise to +30% to make critical carves feel dramatic.",
    related: ["Base Drop Chance %"]
  },
  harvestSkillOverrides: {
    label: "Governing Skills — Monster Harvesting (By Creature Type)",
    category: "Governing Skills",
    defaultLabel: "PF1e Creature Defaults",
    shortHint: "Customize which standard PF1e skills and custom Craft/Profession keywords govern harvesting for each of the 11 creature types.",
    description: "Lets the GM remap any creature category to use different standard PF1e skill keys (such as sur, hea, kar, kna, kre, kpl, kdu, ken, spl, umd) and/or custom Craft or Profession sub-skill keywords (such as hunter, butcher, skinner, taxidermy).",
    example: "Add 'taxidermy, hunter' to Dragon so Profession (Monster Hunter) or Craft (Taxidermy) counts as trained proficiency for dragon harvesting.",
    impact: "Updates both the Trained Proficiency Gate and the best skill rolled in the Monster Harvest dialog.",
    related: ["Governing Skills — World Resource Nodes"]
  },
  nodeSkillOverrides: {
    label: "Governing Skills — World Resource Nodes",
    category: "Governing Skills",
    defaultLabel: "PF1e Node Defaults",
    shortHint: "Customize which standard PF1e skills and custom Craft/Profession keywords govern each of the 6 Resource Node archetypes.",
    description: "Controls which standard skills and custom Profession/Craft names count as trained when gathering from Ore Veins, Herb Patches, Ancient Timber Groves, Arcane Ley-Crystals, Venomous Nests, and Ruin Salvage Caches.",
    example: "Add 'prospector' to Ore Vein or 'forager' to Herb Patch so custom player professions work seamlessly.",
    impact: "Immediately updates both trained checks and the required skill hint on all spawned Resource Nodes.",
    related: ["Governing Skills — Monster Harvesting (By Creature Type)"]
  }
};

export function openHarvestGmConfigDialog({ onSaved = null } = {}) {
  if (!game.user?.isGM) return ui.notifications.warn("Only the GM can tune Harvesting & Combat Quick Harvest settings.");
  const cfg = getHarvestGmConfig();
  const pcs = (game.actors?.contents || []).filter(a => a.type === "character");
  const allocSet = new Set(cfg.allocatedActorIds || []);
  const D = HARVEST_SETTING_DOCS;

  const dlg = new DialogV2({
    window: { title: "GM Harvesting, Nodes & Quick-Carve Rules", resizable: true },
    position: { width: 720, height: 740 },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"],
    content: `
      <form class="aeris-dialog-form">
        <div class="aeris-card" style="margin-bottom:10px;">
          <div class="aeris-section-title" style="margin-bottom:8px;">1. Field Harvesting Rules, Proficiency &amp; CR Difficulty</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:10px;">
            ${SettingsHelpKit.renderSettingToggle({ id: "hgm-req-dead", docKey: "requireDeadCreature", doc: D.requireDeadCreature, checked: cfg.requireDeadCreature !== false, strong: true })}
            ${SettingsHelpKit.renderSettingToggle({ id: "hgm-req-prof", docKey: "requireHarvestProficiency", doc: D.requireHarvestProficiency, checked: cfg.requireHarvestProficiency !== false, strong: true })}
          </div>
          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px; margin-bottom:10px;">
            ${SettingsHelpKit.renderSettingSlider({ id: "hgm-dc-base", docKey: "harvestDcBase", doc: D.harvestDcBase, value: cfg.harvestDcBase ?? 140, min: 90, max: 220, step: 5 })}
            ${SettingsHelpKit.renderSettingSlider({ id: "hgm-dc-cr", docKey: "harvestDcPerCr", doc: D.harvestDcPerCr, value: cfg.harvestDcPerCr ?? 12, min: 5, max: 25, step: 1, prefix: "+", unit: "/CR" })}
            ${SettingsHelpKit.renderSettingSlider({ id: "hgm-careful-rank", docKey: "carefulMinRank", doc: D.carefulMinRank, value: cfg.carefulMinRank ?? 30, min: 10, max: 100, step: 10 })}
            ${SettingsHelpKit.renderSettingSlider({ id: "hgm-ruin-margin", docKey: "harvestRuinMargin", doc: D.harvestRuinMargin, value: cfg.harvestRuinMargin ?? 50, min: 25, max: 90, step: 5 })}
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px;">
            ${SettingsHelpKit.renderSettingNumber({ id: "hgm-careful-min", docKey: "carefulMinutesBase", doc: D.carefulMinutesBase, value: cfg.carefulMinutesBase ?? 90, min: 5, max: 480 })}
            ${SettingsHelpKit.renderSettingNumber({ id: "hgm-full-min", docKey: "fullDressMinutesBase", doc: D.fullDressMinutesBase, value: cfg.fullDressMinutesBase ?? 45, min: 5, max: 240 })}
            ${SettingsHelpKit.renderSettingNumber({ id: "hgm-rushed-min", docKey: "rushedMinutesBase", doc: D.rushedMinutesBase, value: cfg.rushedMinutesBase ?? 5, min: 1, max: 60 })}
          </div>
        </div>

        <div class="aeris-card" style="margin-bottom:10px;">
          <div class="aeris-section-title" style="margin-bottom:8px;">2. World Resource Nodes (Ore Veins, Herbs, Timber, Ley-Crystals)</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; align-items:center;">
            ${SettingsHelpKit.renderSettingToggle({ id: "hgm-req-tools", docKey: "requireGatheringTools", doc: D.requireGatheringTools, checked: cfg.requireGatheringTools !== false, strong: true })}
            ${SettingsHelpKit.renderSettingSlider({ id: "hgm-node-dc-offset", docKey: "nodeDcOffset", doc: D.nodeDcOffset, value: cfg.nodeDcOffset ?? 0, min: -60, max: 100, step: 5 })}
          </div>
        </div>

        <div class="aeris-card" style="margin-bottom:10px;">
          <div class="aeris-section-title" style="margin-bottom:8px;">3. Combat Quick Harvest / Carve Flesh (Attack Roll Modifier)</div>
          <div style="margin-bottom:10px;">
            ${SettingsHelpKit.renderSettingToggle({ id: "hgm-en-quick", docKey: "enableCombatQuickHarvest", doc: D.enableCombatQuickHarvest, checked: cfg.enableCombatQuickHarvest !== false, strong: true })}
          </div>
          <div style="display:grid; grid-template-columns: 1.2fr 0.8fr; gap:10px; margin-bottom:10px;">
            ${SettingsHelpKit.renderSettingSelect({
              id: "hgm-quick-mode",
              docKey: "combatQuickHarvestMode",
              doc: D.combatQuickHarvestMode,
              value: cfg.combatQuickHarvestMode === "all" ? "all" : "allocated",
              options: [
                { value: "allocated", label: "GM-Allocated Characters Only" },
                { value: "all", label: "All Player Characters" }
              ]
            })}
            ${SettingsHelpKit.renderSettingNumber({ id: "hgm-quick-max", docKey: "combatQuickHarvestMaxPerTarget", doc: D.combatQuickHarvestMaxPerTarget, value: cfg.combatQuickHarvestMaxPerTarget ?? 2, min: 1, max: 10 })}
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px;">
            ${SettingsHelpKit.renderSettingSlider({ id: "hgm-quick-pen", docKey: "combatQuickHarvestAttackPenalty", doc: D.combatQuickHarvestAttackPenalty, value: cfg.combatQuickHarvestAttackPenalty ?? -20, min: -60, max: 0, step: 5 })}
            ${SettingsHelpKit.renderSettingSlider({ id: "hgm-quick-chance", docKey: "combatQuickHarvestBaseChancePct", doc: D.combatQuickHarvestBaseChancePct, value: cfg.combatQuickHarvestBaseChancePct ?? 20, min: 5, max: 80, step: 1, unit: "%" })}
            ${SettingsHelpKit.renderSettingSlider({ id: "hgm-quick-crit", docKey: "combatQuickHarvestCritBonusPct", doc: D.combatQuickHarvestCritBonusPct, value: cfg.combatQuickHarvestCritBonusPct ?? 15, min: 0, max: 50, step: 1, prefix: "+", unit: "%" })}
          </div>
        </div>

        <div class="aeris-card" style="margin-bottom:10px;">
          <div class="aeris-section-title" style="margin-bottom:6px;">4. Allocate Combat Quick Harvest to Specific Characters</div>
          <div style="font-size:0.8em; color:var(--aeris-text-muted); margin-bottom:6px;">Check any PC to grant them the <strong>Quick Harvest / Carve Flesh</strong> conditional toggle on their PF1e attack roll dialogs:</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
            ${pcs.map(a => `
              <label style="display:flex; align-items:center; gap:6px; padding:4px 8px; background:#11141c; border:1px solid var(--aeris-border); border-radius:4px; cursor:pointer;">
                <input type="checkbox" class="hgm-alloc-cb" value="${a.id}" ${allocSet.has(a.id) ? "checked" : ""}>
                <span>${escHtml(a.name)}</span>
              </label>
            `).join("") || '<span style="color:var(--aeris-text-muted);">No player characters found in world.</span>'}
          </div>
        </div>

        <div class="aeris-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <div class="aeris-section-title" style="margin:0;">5. Governing Skills — Monster Harvesting &amp; Resource Nodes</div>
            <div style="display:flex; align-items:center; gap:6px;">
              ${SettingsHelpKit.renderHelpButton("harvestSkillOverrides", D.harvestSkillOverrides)}
              ${SettingsHelpKit.renderHelpButton("nodeSkillOverrides", D.nodeSkillOverrides)}
              <button type="button" id="hgm-reset-skills-btn" class="aeris-btn-mini">Reset Skill Mappings</button>
            </div>
          </div>
          <div style="font-size:0.76em; color:var(--aeris-text-muted); margin-bottom:8px;">
            PF1e Skill Keys: <code>${PF1E_STANDARD_SKILL_CHOICES.map(s => `${s.key}=${s.label}`).join(" · ")}</code>
          </div>
          <details class="aeris-details" style="margin-bottom:8px;">
            <summary><strong>Monster Harvesting Governing Skills (11 Creature Types)</strong></summary>
            <div style="display:flex; flex-direction:column; gap:5px; margin-top:6px;">
              ${Object.entries(DEFAULT_HARVEST_SKILL_RULES).map(([catId, baseRule]) => {
                const eff = getEffectiveSkillRule(DEFAULT_HARVEST_SKILL_RULES, catId, cfg.harvestSkillOverrides);
                return `
                  <div style="display:grid; grid-template-columns: 115px 150px 1fr; gap:6px; align-items:center; font-size:0.8em;">
                    <strong>${escHtml(baseRule.label)}</strong>
                    <input type="text" class="hgm-harv-keys" data-cat="${catId}" value="${escHtml(eff.keys.join(", "))}" placeholder="sur, hea, kar" title="Comma-separated PF1e standard skill keys" />
                    <input type="text" class="hgm-harv-kw" data-cat="${catId}" value="${escHtml(eff.keywords)}" placeholder="Craft/Prof keywords..." title="Comma-separated Craft/Profession sub-skill keywords" />
                  </div>
                `;
              }).join("")}
            </div>
          </details>
          <details class="aeris-details">
            <summary><strong>World Resource Node Governing Skills (6 Node Archetypes)</strong></summary>
            <div style="display:flex; flex-direction:column; gap:5px; margin-top:6px;">
              ${Object.entries(DEFAULT_NODE_SKILL_RULES).map(([nodeId, baseRule]) => {
                const eff = getEffectiveSkillRule(DEFAULT_NODE_SKILL_RULES, nodeId, cfg.nodeSkillOverrides);
                return `
                  <div style="display:grid; grid-template-columns: 145px 140px 1fr; gap:6px; align-items:center; font-size:0.8em;">
                    <strong>${escHtml(baseRule.label)}</strong>
                    <input type="text" class="hgm-node-keys" data-node="${nodeId}" value="${escHtml(eff.keys.join(", "))}" placeholder="kdu, sur" title="Comma-separated PF1e standard skill keys" />
                    <input type="text" class="hgm-node-kw" data-node="${nodeId}" value="${escHtml(eff.keywords)}" placeholder="Craft/Prof keywords..." title="Comma-separated Craft/Profession sub-skill keywords" />
                  </div>
                `;
              }).join("")}
            </div>
          </details>
        </div>
      </form>
    `,
    buttons: [
      {
        action: "save",
        label: "Save Harvest Rules",
        default: true,
        callback: async (_ev, _btn, dialog) => {
          const el = dialog.element;
          const nextHarvestSkills = {};
          for (const catId of Object.keys(DEFAULT_HARVEST_SKILL_RULES)) {
            const kVal = parseSkillKeyList(el.querySelector(`.hgm-harv-keys[data-cat="${catId}"]`)?.value || "");
            const kwVal = String(el.querySelector(`.hgm-harv-kw[data-cat="${catId}"]`)?.value || "").trim();
            const def = DEFAULT_HARVEST_SKILL_RULES[catId];
            if (kVal.join(",") !== def.keys.join(",") || kwVal !== def.keywords) {
              nextHarvestSkills[catId] = { keys: kVal, keywords: kwVal };
            }
          }
          const nextNodeSkills = {};
          for (const nodeId of Object.keys(DEFAULT_NODE_SKILL_RULES)) {
            const kVal = parseSkillKeyList(el.querySelector(`.hgm-node-keys[data-node="${nodeId}"]`)?.value || "");
            const kwVal = String(el.querySelector(`.hgm-node-kw[data-node="${nodeId}"]`)?.value || "").trim();
            const def = DEFAULT_NODE_SKILL_RULES[nodeId];
            if (kVal.join(",") !== def.keys.join(",") || kwVal !== def.keywords) {
              nextNodeSkills[nodeId] = { keys: kVal, keywords: kwVal };
            }
          }
          const next = {
            requireDeadCreature: Boolean(el.querySelector("#hgm-req-dead")?.checked),
            requireHarvestProficiency: Boolean(el.querySelector("#hgm-req-prof")?.checked),
            carefulMinRank: Math.max(10, parseInt(el.querySelector("#hgm-careful-rank")?.value, 10) || 30),
            harvestDcBase: Math.max(80, parseInt(el.querySelector("#hgm-dc-base")?.value, 10) || 140),
            harvestDcPerCr: Math.max(4, parseInt(el.querySelector("#hgm-dc-cr")?.value, 10) || 12),
            harvestRuinMargin: Math.max(20, parseInt(el.querySelector("#hgm-ruin-margin")?.value, 10) || 50),
            requireGatheringTools: Boolean(el.querySelector("#hgm-req-tools")?.checked),
            nodeDcOffset: parseInt(el.querySelector("#hgm-node-dc-offset")?.value, 10) || 0,
            carefulMinutesBase: Math.max(5, parseInt(el.querySelector("#hgm-careful-min")?.value, 10) || 90),
            fullDressMinutesBase: Math.max(5, parseInt(el.querySelector("#hgm-full-min")?.value, 10) || 45),
            rushedMinutesBase: Math.max(1, parseInt(el.querySelector("#hgm-rushed-min")?.value, 10) || 5),
            enableCombatQuickHarvest: Boolean(el.querySelector("#hgm-en-quick")?.checked),
            combatQuickHarvestMode: el.querySelector("#hgm-quick-mode")?.value || "allocated",
            combatQuickHarvestMaxPerTarget: Math.max(1, parseInt(el.querySelector("#hgm-quick-max")?.value, 10) || 2),
            combatQuickHarvestAttackPenalty: Math.min(0, parseInt(el.querySelector("#hgm-quick-pen")?.value, 10) ?? -20),
            combatQuickHarvestBaseChancePct: Math.max(1, Math.min(100, parseInt(el.querySelector("#hgm-quick-chance")?.value, 10) || 20)),
            combatQuickHarvestCritBonusPct: Math.max(0, Math.min(100, parseInt(el.querySelector("#hgm-quick-crit")?.value, 10) ?? 15)),
            allocatedActorIds: Array.from(el.querySelectorAll(".hgm-alloc-cb:checked")).map(cb => cb.value),
            harvestSkillOverrides: nextHarvestSkills,
            nodeSkillOverrides: nextNodeSkills
          };
          await game.settings.set(MODULE_ID, "harvestGmConfig", next);
          ui.notifications.info("Saved Harvesting, Resource Node & Quick Harvest settings.");
          if (typeof onSaved === "function") onSaved();
        }
      }
    ]
  });

  dlg.addEventListener("render", () => {
    SettingsHelpKit.bindSettingsHelpKit(dlg.element, HARVEST_SETTING_DOCS, {
      moduleTitle: "Harvest Setting Guide",
      customFormatters: {
        "hgm-quick-pen": (v) => ({
          display: `${Math.round(v)} Atk`,
          subHtml: `(${Math.round(v / 10)} in 1x mode)`
        })
      }
    });
    dlg.element?.querySelector("#hgm-reset-skills-btn")?.addEventListener("click", () => {
      for (const [catId, def] of Object.entries(DEFAULT_HARVEST_SKILL_RULES)) {
        const kEl = dlg.element.querySelector(`.hgm-harv-keys[data-cat="${catId}"]`);
        const kwEl = dlg.element.querySelector(`.hgm-harv-kw[data-cat="${catId}"]`);
        if (kEl) kEl.value = def.keys.join(", ");
        if (kwEl) kwEl.value = def.keywords;
      }
      for (const [nodeId, def] of Object.entries(DEFAULT_NODE_SKILL_RULES)) {
        const kEl = dlg.element.querySelector(`.hgm-node-keys[data-node="${nodeId}"]`);
        const kwEl = dlg.element.querySelector(`.hgm-node-kw[data-node="${nodeId}"]`);
        if (kEl) kEl.value = def.keys.join(", ");
        if (kwEl) kwEl.value = def.keywords;
      }
      ui.notifications.info("Reset Harvest & Resource Node skill mappings to defaults (click Save to apply).");
    });
  });

  dlg.render({ force: true });
}

// ─── COMBAT "QUICK HARVEST / CARVE FLESH" CONDITIONAL ATTACK MODIFIER ───────

const _pendingCombatQuickHarvestByActor = new Map();

/**
 * Evaluates a Combat Quick Harvest carve attempt on a living (or freshly struck) creature
 * based on creature type, size, Survival/Craft skill, and crit status.
 */
export function evaluateCombatQuickHarvestAttempt(attackerActor, targetActor, { isCrit = false, cfg = getHarvestGmConfig(), rng = Math.random } = {}) {
  const table = detectCreatureHarvestTable(targetActor);
  const skill = getBestHarvestSkill(attackerActor);
  const skillBonusPct = Math.max(0, Math.min(25, Math.floor((skill.mod || 0) / 20)));
  const sz = String(targetActor?.system?.traits?.size || "med").toLowerCase();
  const sizeBonusPct = { fine: -10, dim: -8, tiny: -5, sm: -2, med: 0, lg: 4, huge: 8, grg: 12, col: 15 }[sz] ?? 0;
  const baseChance = Number(cfg.combatQuickHarvestBaseChancePct ?? 20);
  const critBonus = isCrit ? Number(cfg.combatQuickHarvestCritBonusPct ?? 15) : 0;

  const finalChancePct = Math.max(5, Math.min(90, baseChance + critBonus + skillBonusPct + sizeBonusPct));
  const rollPct = Math.floor(rng() * 100) + 1;
  const success = rollPct <= finalChancePct;

  // Weight toward common/flesh/hide/venom entries (skip ultra-rare cores on combat carve unless crit!)
  const pool = isCrit ? table.entries : table.entries.filter(e => (e.dropChance ?? 0.6) >= 0.5);
  const pickList = pool.length > 0 ? pool : table.entries;
  const chosenEntry = pickList[Math.floor(rng() * pickList.length)];

  return {
    success,
    rollPct,
    finalChancePct,
    category: table.category,
    entry: chosenEntry,
    skillLabel: skill.label
  };
}

/**
 * Injects the "Quick Harvest / Carve Flesh" conditional modifier checkbox directly into
 * PF1e v12's Attack / Action Use dialog for authorized characters!
 */
export function injectCombatQuickHarvestModifier(app, html) {
  const actor = app?.actor || app?.action?.actor || app?.item?.actor;
  if (!actor) return;
  const cfg = getHarvestGmConfig();
  if (!isActorAuthorizedForQuickHarvest(actor, cfg)) return;

  const root = html instanceof HTMLElement ? html : html?.[0] || app?.element;
  if (!root || root.querySelector(".aeris-quick-harvest-mod")) return;

  // Match PF1e attack dialog conditional modifiers container or attack bonus form group
  const targetHost = root.querySelector(".conditionals, .attack-conditionals, .dialog-content .form-group:last-of-type, form .form-group:last-of-type, form");
  if (!targetHost) return;

  const is10x = (() => {
    try { return game.settings.get(MODULE_ID, "enable10xGranularity") !== false && !actor.flags?.[MODULE_ID]?.disable10x; }
    catch (e) { return true; }
  })();
  const rawPen = Number(cfg.combatQuickHarvestAttackPenalty ?? -20);
  const effPen = is10x ? rawPen : Math.round(rawPen / 10);
  const tokenKey = `${actor.id}`;
  const existingPending = _pendingCombatQuickHarvestByActor.get(tokenKey);
  const isAlreadyActive = Boolean(existingPending && (Date.now() - existingPending.ts) < 60000);
  if (isAlreadyActive) existingPending.ts = Date.now();

  const box = document.createElement("div");
  box.className = "form-group aeris-quick-harvest-mod";
  box.style.cssText = isAlreadyActive
    ? "margin:4px 0; padding:6px 8px; border-radius:5px; background:rgba(46,204,113,0.14); border:1px solid rgba(46,204,113,0.65);"
    : "margin:4px 0; padding:6px 8px; border-radius:5px; background:rgba(230,126,34,0.12); border:1px solid rgba(230,126,34,0.45);";
  box.innerHTML = `
    <label class="checkbox" style="display:flex; align-items:center; gap:6px; cursor:pointer; font-size:0.9em; width:100%;">
      <input type="checkbox" class="aeris-quick-harvest-cb" ${isAlreadyActive ? "checked" : ""} />
      <span><strong>Quick Harvest / Carve Flesh</strong> <span style="opacity:0.85;">(${effPen} Atk · ~${cfg.combatQuickHarvestBaseChancePct ?? 20}% chance on hit to carve a monster reagent)</span></span>
    </label>
  `;

  const cb = box.querySelector(".aeris-quick-harvest-cb");
  const atkInput = root.querySelector('input[name="attack-bonus"], input[name="attackBonus"], input[name="bonus"]');
  const penToken = effPen !== 0 ? `${effPen}[Quick Harvest]` : "";
  const penPlain = effPen !== 0 ? `${effPen}` : "";

  cb.addEventListener("change", () => {
    if (cb.checked) {
      _pendingCombatQuickHarvestByActor.set(tokenKey, {
        ts: Date.now(),
        actorId: actor.id,
        penalty: effPen,
        penaltyStr: penToken || penPlain
      });
      box.style.background = "rgba(46,204,113,0.14)";
      box.style.borderColor = "rgba(46,204,113,0.65)";
      if (atkInput && effPen !== 0) {
        const cur = String(atkInput.value || "").trim();
        if (!cur.includes(penToken) && !cur.endsWith(penPlain)) {
          atkInput.value = cur ? `${cur} + ${penToken}` : penToken;
          atkInput.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    } else {
      _pendingCombatQuickHarvestByActor.delete(tokenKey);
      box.style.background = "rgba(230,126,34,0.12)";
      box.style.borderColor = "rgba(230,126,34,0.45)";
      if (atkInput && effPen !== 0) {
        const escPen = penPlain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const cleaned = String(atkInput.value || "")
          .replace(new RegExp(`(?:\\s*\\+\\s*)?${escPen}\\[Quick Harvest\\]`, "g"), "")
          .replace(new RegExp(`\\s*${escPen}$`), "")
          .trim();
        atkInput.value = cleaned;
        atkInput.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  });

  if (targetHost.tagName === "FORM") targetHost.appendChild(box);
  else targetHost.insertAdjacentElement("afterend", box);
}

/**
 * Triggered on `createChatMessage`: if the attacker had Quick Harvest checked on this attack roll,
 * resolves the mid-combat reagent carve chance against the targeted creature!
 */
export async function handleCombatQuickHarvestChatMessage(message, userId) {
  if (globalThis.game?.user?.id !== userId) return;
  const actorId = message?.speaker?.actor;
  if (!actorId) return;
  const pending = _pendingCombatQuickHarvestByActor.get(actorId);
  if (!pending || (Date.now() - pending.ts) > 25000) return;

  // Only consume on an attack/damage chat card
  const hasAttacks = Boolean(message?.system?.rolls?.attacks?.length) || (message?.rolls?.length > 0);
  if (!hasAttacks) return;
  _pendingCombatQuickHarvestByActor.delete(actorId);

  const cfg = getHarvestGmConfig();
  if (!cfg.enableCombatQuickHarvest) return;
  const attacker = game.actors.get(actorId);
  if (!attacker) return;

  const targetTok = Array.from(game.user?.targets || [])[0];
  const targetActor = targetTok?.actor;
  if (!targetActor) {
    ui.notifications.info("Quick Harvest was active, but no creature token was targeted (press T on target).");
    return;
  }

  const maxCarves = Math.max(1, Number(cfg.combatQuickHarvestMaxPerTarget ?? 2));
  const priorCarves = Number(targetTok?.document?.getFlag?.(MODULE_ID, "combatQuickHarvestCount") ?? targetActor.getFlag?.(MODULE_ID, "combatQuickHarvestCount") ?? 0);
  if (priorCarves >= maxCarves) {
    ui.notifications.warn(`${targetActor.name} has already been carved ${priorCarves}/${maxCarves} times in combat.`);
    return;
  }

  // Detect fumble or crit from attack rolls
  let isFumble = false;
  let isCrit = false;
  for (const ag of (message?.system?.rolls?.attacks || [])) {
    const d0 = ag?.attack?.terms?.[0];
    if (d0?.results?.some?.(r => r.fumble || (d0.faces === 200 && r.result <= 10) || (d0.faces === 20 && r.result === 1))) isFumble = true;
    if (d0?.results?.some?.(r => r.critical || (d0.faces === 200 && r.result >= 191) || (d0.faces === 20 && r.result === 20))) isCrit = true;
  }
  if (isFumble) return;

  const res = evaluateCombatQuickHarvestAttempt(attacker, targetActor, { isCrit, cfg });
  if (res.success && res.entry) {
    const existing = attacker.items.find(i => i.name.toLowerCase() === res.entry.itemName.toLowerCase() && i.type === "loot");
    if (existing) {
      await existing.update({ "system.quantity": (existing.system?.quantity ?? 1) + 1 });
    } else {
      await attacker.createEmbeddedDocuments("Item", [{
        name: res.entry.itemName,
        type: "loot",
        img: res.entry.img,
        system: {
          subType: "tradeGoods",
          quantity: 1,
          price: { base: res.entry.price, unit: "gp" },
          weight: { value: res.entry.weight },
          identified: true,
          description: { value: `<p>Carved mid-combat from <strong>${escHtml(targetActor.name)}</strong> (${res.category}) using Quick Harvest.</p>` }
        }
      }]);
    }
    try {
      if (targetTok?.document?.setFlag) await targetTok.document.setFlag(MODULE_ID, "combatQuickHarvestCount", priorCarves + 1);
      else if (targetActor.setFlag) await targetActor.setFlag(MODULE_ID, "combatQuickHarvestCount", priorCarves + 1);
    } catch (e) {}
  }

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor: attacker }),
    content: `
      <div class="pf1 chat-card" style="padding:7px 9px; border-left:4px solid ${res.success ? "#2ecc71" : "#95a5a6"};">
        <strong>Quick Harvest (Carve Flesh) vs ${escHtml(targetActor.name)}</strong>
        <div style="font-size:0.83em; margin-top:2px;">
          Rolled <code>${res.rollPct}%</code> vs <strong>${res.finalChancePct}%</strong> chance (${res.category}${isCrit ? " · Crit Bonus" : ""})
        </div>
        <div style="font-size:0.85em; margin-top:2px;">
          ${res.success && res.entry
            ? ` Carved <strong>1× ${escHtml(res.entry.itemName)}</strong> straight into ${escHtml(attacker.name)}'s pack! (${priorCarves + 1}/${maxCarves} carves)`
            : `No usable flesh or reagent came free on that strike.`}
        </div>
      </div>
    `
  });
}
