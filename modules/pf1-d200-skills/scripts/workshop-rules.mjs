/**
 * @file modules/pf1-d200-skills/scripts/workshop-rules.mjs
 * Pure, unit-testable Workshop rules engine for D200 Skills:
 * 1. Spellcraft-Backed-by-Trade requirement (Spellcraft is a scaling co-requirement, not a standalone craft skill)
 * 2. Strict PF1e Item Creation Feat Mode (optional GM toggle requiring exact crafting feats for magic items)
 * 3. Gold-Only Crafting Mode (optional GM toggle skipping physical material checks & deducting classic crafting GP)
 * 4. Actor GP Pouch Calculation & Clean Currency Deduction
 */

import { getWorkshopGmConfig, doesWondrousFitCraftDiscipline } from "./artisan-tools-registry.mjs";

/**
 * Canonical PF1e Item Creation Feat requirements by magic crafting mode / item slot.
 */
export const MAGIC_CRAFT_FEAT_RULES = {
  magic: {
    featName: "Craft Magic Arms and Armor",
    pattern: /\bcraft\s+magic\s+arms\s*(?:&|and)\s*armor\b/i,
    allowMasterCraftsman: true
  },
  potions: {
    featName: "Brew Potion",
    pattern: /\bbrew\s+potion\b/i,
    allowMasterCraftsman: false
  },
  scrolls: {
    featName: "Scribe Scroll",
    pattern: /\bscribe\s+scroll\b/i,
    allowMasterCraftsman: false
  },
  wand: {
    featName: "Craft Wand",
    pattern: /\bcraft\s+wand\b/i,
    allowMasterCraftsman: false
  },
  staff: {
    featName: "Craft Staff",
    pattern: /\bcraft\s+staff\b/i,
    allowMasterCraftsman: false
  },
  ring: {
    featName: "Forge Ring",
    pattern: /\bforge\s+ring\b/i,
    allowMasterCraftsman: false
  },
  rod: {
    featName: "Craft Rod",
    pattern: /\bcraft\s+rod\b/i,
    allowMasterCraftsman: false
  },
  wondrous: {
    featName: "Craft Wondrous Item",
    pattern: /\bcraft\s+wondrous\s+item\b/i,
    allowMasterCraftsman: true
  }
};

/**
 * Maps each magic mode to the Craft/Profession discipline types that can back it when
 * `requireTradeForMagicCrafting` is enabled.
 */
export const MAGIC_MODE_BACKING_TRADES = {
  potions: ["alchemy"],
  scrolls: ["calligraphy", "scribe"],
  wands: ["carpentry"],
  magic_weapon: ["weapon", "bow", "firearm"],
  magic_armor: ["armor", "leather", "clothing"]
};

const TRADE_LABELS = {
  weapon: "Craft (Weapons)",
  armor: "Craft (Armor)",
  bow: "Craft (Bows)",
  firearm: "Craft (Firearms)",
  alchemy: "Craft (Alchemy)",
  poison: "Craft (Poison)",
  calligraphy: "Craft (Calligraphy)",
  scribe: "Craft (Scribe)",
  leather: "Craft (Leather / Cobbler)",
  clothing: "Craft (Clothing / Tailor)",
  carpentry: "Craft (Carpentry / Woodcraft)",
  jewelry: "Craft (Jewelry)",
  traps: "Craft (Traps / Engineering)",
  cooking: "Craft (Cooking / Profession)"
};

function _getActorItems(actor) {
  if (!actor) return [];
  if (Array.isArray(actor.items?.contents)) return actor.items.contents;
  if (Array.isArray(actor.items)) return actor.items;
  return [];
}

/**
 * Reads an actor's Spellcraft rank (native PF1e v12 `system.skills.spl.rank`, scaled 10x in D200).
 */
export function getActorSpellcraftRank(actor) {
  return Math.max(0, Number(actor?.system?.skills?.spl?.rank ?? 0));
}

/**
 * Computes the required Spellcraft rank for a magical craft based on enhancement level,
 * caster level, or spell level. Auto-scales cleanly between D200 (10x) and Classic (1x).
 */
export function computeRequiredSpellcraftRank({
  mode = "wondrous",
  targetEnh = 0,
  cl = 1,
  spellLevel = 0,
  is10x = true,
  gmConfig = null
} = {}) {
  const cfg = gmConfig || getWorkshopGmConfig();
  const base10x = Math.max(0, Number(cfg.spellcraftMinRankBase ?? 10));
  const stepEnh10x = Math.max(0, Number(cfg.spellcraftRankPerEnh ?? 20));
  const stepCl10x = Math.max(0, Number(cfg.spellcraftRankPerCl ?? 10));
  const scale = is10x ? 1 : 0.1;

  let req10x = base10x;
  if (mode === "magic") {
    const enhTier = Math.max(1, Number(targetEnh || 1));
    req10x = base10x + (enhTier - 1) * stepEnh10x;
  } else if (mode === "potions" || mode === "scrolls" || mode === "wands") {
    const effLv = Math.max(1, Number(spellLevel || 0) * 2 - 1, Number(cl || 1));
    req10x = base10x + Math.max(0, effLv - 1) * stepCl10x;
  } else {
    const effCl = Math.max(1, Number(cl || 1));
    req10x = base10x + Math.max(0, effCl - 1) * stepCl10x;
  }

  const maxCap = is10x ? 200 : 20;
  return Math.min(maxCap, Math.max(is10x ? 1 : 1, Math.round(req10x * scale)));
}

/**
 * Determines which PF1e Item Creation Feat rule applies to a specific magic craft.
 */
export function resolveRequiredFeatRule({ mode = "wondrous", wandForm = "wand", item = null } = {}) {
  if (mode === "magic") return MAGIC_CRAFT_FEAT_RULES.magic;
  if (mode === "potions") return MAGIC_CRAFT_FEAT_RULES.potions;
  if (mode === "scrolls") return MAGIC_CRAFT_FEAT_RULES.scrolls;
  if (mode === "wands") return wandForm === "staff" ? MAGIC_CRAFT_FEAT_RULES.staff : MAGIC_CRAFT_FEAT_RULES.wand;

  const slot = String(item?.system?.slot || "").toLowerCase();
  const sub = String(item?.system?.subType || item?.system?.equipmentSubtype || "").toLowerCase();
  const name = String(item?.name || "").toLowerCase();
  if (slot === "ring" || /\bring\b/.test(name)) return MAGIC_CRAFT_FEAT_RULES.ring;
  if (sub === "rod" || /\brod\b/.test(name)) return MAGIC_CRAFT_FEAT_RULES.rod;
  if (sub === "wand" || /\bwand\b/.test(name)) return MAGIC_CRAFT_FEAT_RULES.wand;
  if (sub === "staff" || /\bstaff\b/.test(name)) return MAGIC_CRAFT_FEAT_RULES.staff;
  return MAGIC_CRAFT_FEAT_RULES.wondrous;
}

/**
 * Checks whether an actor possesses a matching Item Creation Feat (optionally via Master Craftsman).
 */
export function actorHasCraftingFeat(actor, featRule) {
  if (!actor || !featRule) return false;
  const items = _getActorItems(actor);
  const featItems = items.filter(i => ["feat", "classFeat", "feature", "trait"].includes(String(i.type || "").toLowerCase()) || i.type === "feat");
  const hasDirect = featItems.some(i => featRule.pattern.test(String(i.name || "")));
  if (hasDirect) return true;
  if (featRule.allowMasterCraftsman) {
    return featItems.some(i => /\bmaster\s+craftsman\b/i.test(String(i.name || "")));
  }
  return false;
}

/**
 * Checks whether the actor has a ranked backing Craft/Profession discipline for a magic craft.
 */
export function findMatchingBackingDiscipline(disciplines = [], { mode = "wondrous", item = null, isArmor = false } = {}) {
  const ranked = (disciplines || []).filter(d => d && d.type !== "general" && Number(d.rank || 0) > 0);
  if (ranked.length === 0) return null;

  if (mode === "potions") {
    return ranked.find(d => MAGIC_MODE_BACKING_TRADES.potions.includes(d.type)) || null;
  }
  if (mode === "scrolls") {
    return ranked.find(d => MAGIC_MODE_BACKING_TRADES.scrolls.includes(d.type)) || null;
  }
  if (mode === "wands") {
    return ranked.find(d => MAGIC_MODE_BACKING_TRADES.wands.includes(d.type)) || null;
  }
  if (mode === "magic") {
    const allowed = isArmor ? MAGIC_MODE_BACKING_TRADES.magic_armor : MAGIC_MODE_BACKING_TRADES.magic_weapon;
    return ranked.find(d => allowed.includes(d.type)) || null;
  }
  if (mode === "wondrous" && item) {
    const matching = ranked.filter(d => doesWondrousFitCraftDiscipline(item, d.type));
    if (matching.length > 0) {
      return matching.sort((a, b) => (b.rank || 0) - (a.rank || 0))[0];
    }
    return null;
  }
  return ranked.sort((a, b) => (b.rank || 0) - (a.rank || 0))[0];
}

/**
 * Unified gate evaluation for ALL magical crafting (Enchant Gear, Potions, Scrolls, Wands/Staves, Wondrous Items).
 * Evaluates:
 * 1. Backing Craft/Profession Trade Requirement (when `requireTradeForMagicCrafting !== false`)
 * 2. Scaling Spellcraft Rank Requirement (grows with Enhancement / CL / Spell Level)
 * 3. Strict PF1e Item Creation Feat Requirement (when `requireMagicCraftingFeats === true`)
 *
 * Returns `{ allowed, reasons[], backingDiscipline, requiredSpellcraftRank, currentSpellcraftRank, requiredFeatName, hasRequiredFeat }`.
 */
export function evaluateMagicCraftEligibility(actor, {
  mode = "wondrous",
  disciplines = [],
  item = null,
  isArmor = false,
  wandForm = "wand",
  targetEnh = 1,
  cl = 1,
  spellLevel = 0,
  is10x = true,
  gmConfig = null
} = {}) {
  const cfg = gmConfig || getWorkshopGmConfig();
  const requireTrade = cfg.requireTradeForMagicCrafting !== false;
  const requireFeat = Boolean(cfg.requireMagicCraftingFeats);
  const reasons = [];

  // 1. Backing Craft/Profession Trade check (Spellcraft cannot craft standalone when enabled)
  const backingDiscipline = findMatchingBackingDiscipline(disciplines, { mode, item, isArmor });
  if (requireTrade && !backingDiscipline) {
    let neededLabel = "a matching Craft / Profession skill";
    if (mode === "potions") neededLabel = TRADE_LABELS.alchemy;
    else if (mode === "scrolls") neededLabel = `${TRADE_LABELS.calligraphy} or ${TRADE_LABELS.scribe}`;
    else if (mode === "wands") neededLabel = TRADE_LABELS.carpentry;
    else if (mode === "magic") neededLabel = isArmor ? "Craft (Armor / Leather / Tailor)" : "Craft (Weapons / Bows / Firearms)";
    else if (mode === "wondrous") neededLabel = "a Craft/Profession skill matching this wondrous item";
    reasons.push(`Requires backing trade skill: ${neededLabel} (1+ ranks).`);
  }

  // 2. Scaling Spellcraft co-requirement
  const currentSpellcraftRank = getActorSpellcraftRank(actor);
  const requiredSpellcraftRank = computeRequiredSpellcraftRank({ mode, targetEnh, cl, spellLevel, is10x, gmConfig: cfg });
  if (requireTrade && currentSpellcraftRank < requiredSpellcraftRank) {
    reasons.push(`Requires ${requiredSpellcraftRank} Spellcraft ranks (currently ${currentSpellcraftRank}).`);
  }

  // 3. Strict PF1e Item Creation Feat Mode
  const featRule = resolveRequiredFeatRule({ mode, wandForm, item });
  const hasRequiredFeat = actorHasCraftingFeat(actor, featRule);
  if (requireFeat && !hasRequiredFeat) {
    reasons.push(`Requires Feat: ${featRule.featName}.`);
  }

  return {
    allowed: reasons.length === 0,
    reasons,
    requireTrade,
    requireFeat,
    backingDiscipline,
    requiredSpellcraftRank,
    currentSpellcraftRank,
    requiredFeatName: featRule.featName,
    hasRequiredFeat
  };
}

// ─── GOLD-ONLY CRAFTING MODE & CURRENCY POUCH HELPERS ─────────────────────

/**
 * Returns actor's total spendable wealth in GP across pp / gp / sp / cp.
 */
export function getActorTotalGoldGp(actor) {
  const cur = actor?.system?.currency || {};
  const pp = Number(cur.pp || 0);
  const gp = Number(cur.gp || 0);
  const sp = Number(cur.sp || 0);
  const cp = Number(cur.cp || 0);
  return (pp * 10) + gp + (sp / 10) + (cp / 100);
}

/**
 * Evaluates gold cost & whether physical materials are skipped under Gold-Only Mode.
 * - Gold-Only Mode: skips all physical materials, charges classic PF1e raw GP sink (1/3 mundane, 1/2 magic) minus GP discount.
 * - Standard Materials Mode: requires physical materials, and charges gold only if `gmConfig.deductCraftingGold` is enabled.
 */
export function evaluateCraftGoldAndMaterials(actor, {
  marketPriceGp = 0,
  isMagic = false,
  goldDiscountPct = 0,
  gmConfig = null
} = {}) {
  const cfg = gmConfig || getWorkshopGmConfig();
  const goldOnly = Boolean(cfg.goldOnlyMode);
  const deductGold = goldOnly || Boolean(cfg.deductCraftingGold);
  const rawPct = isMagic
    ? Math.max(0, Math.min(100, Number(cfg.magicGoldCostPct ?? 50)))
    : Math.max(0, Math.min(100, Number(cfg.mundaneGoldCostPct ?? 33)));
  // Preserve exact PF1e 1/3 when set to the default 33% mundane slider value
  const baseFactor = (!isMagic && rawPct === 33) ? (1 / 3) : (rawPct / 100);
  const discountMult = Math.max(0.5, 1 - (Math.max(0, Number(goldDiscountPct || 0)) / 100));
  const rawGoldCostGp = deductGold ? Math.max(0, Math.round(Number(marketPriceGp || 0) * baseFactor * discountMult * 100) / 100) : 0;
  const actorGoldGp = getActorTotalGoldGp(actor);
  const canAffordGold = !deductGold || rawGoldCostGp <= 0 || actorGoldGp + 0.001 >= rawGoldCostGp;

  return {
    goldOnly,
    skipMaterials: goldOnly,
    deductGold,
    baseCostPct: rawPct,
    rawGoldCostGp,
    actorGoldGp: Math.round(actorGoldGp * 100) / 100,
    canAffordGold
  };
}

/**
 * Deducts `costGp` cleanly from an actor's PF1e currency pouch (spending gp -> pp -> sp -> cp with exact copper change).
 */
export async function deductActorGoldGp(actor, costGp) {
  const costCp = Math.round(Math.max(0, Number(costGp || 0)) * 100);
  if (!actor || costCp <= 0) return true;

  const cur = actor.system?.currency || {};
  const totalCp = Math.round(
    (Number(cur.pp || 0) * 1000)
    + (Number(cur.gp || 0) * 100)
    + (Number(cur.sp || 0) * 10)
    + Number(cur.cp || 0)
  );
  if (totalCp < costCp) return false;

  const remainingCp = totalCp - costCp;
  const nextPp = Math.floor(remainingCp / 1000);
  const remAfterPp = remainingCp % 1000;
  const nextGp = Math.floor(remAfterPp / 100);
  const remAfterGp = remAfterPp % 100;
  const nextSp = Math.floor(remAfterGp / 10);
  const nextCp = remAfterGp % 10;

  if (typeof actor.update === "function") {
    await actor.update({
      "system.currency.pp": nextPp,
      "system.currency.gp": nextGp,
      "system.currency.sp": nextSp,
      "system.currency.cp": nextCp
    });
  }
  return true;
}
