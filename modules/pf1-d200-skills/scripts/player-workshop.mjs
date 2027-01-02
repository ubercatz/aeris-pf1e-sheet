/**
 * @file player-workshop.mjs
 * Player-Facing Procedural Crafting Workbench (Foundry v14.371 + PF1e v12.0)
 */

import {
  SPECIAL_MATERIALS,
  WEAPON_ENCHANTMENTS,
  ARMOR_ENCHANTMENTS,
  CRAFT_TIER_PREFIXES,
  CompendiumCache,
  getItemPrice,
  formatGp,
  mountWindowedList,
  buildVarianceProfile,
  rollHighPowerD200Modifier,
  previewWondrousVarianceFields,
  openGmHomebrewImporter
} from "./core-bridge.mjs";
import {
  DEFAULT_WORKSHOP_GM_CONFIG,
  getWorkshopGmConfig,
  PF1E_CRAFTING_ABILITY_RULES,
  WORKBENCH_STATION_RULES,
  evaluateActorTradeTool,
  buildToolBlueprintsForDiscipline,
  evaluateActorCraftingAbilities,
  isMagicOrWondrousItem,
  classifyWondrousCategory,
  getRelevantWondrousCategoryIdsForActor,
  doesWondrousFitCraftDiscipline,
  evaluateActorWondrousPrereq,
  checkCraftingStationProximity,
  tagSelectedPlaceableAsStation,
  ensureArtisanToolsCompendium
} from "./artisan-tools-registry.mjs";
import {
  EXOTIC_WONDROUS_MATERIAL_RULES,
  buildRegexFromKeywords,
  getCustomWorkshopRecipes,
  findRecipeOverride,
  getRecommendedCraftersForWondrous,
  openWorkshopRecipeEditor
} from "./workshop-recipe-editor.mjs";
import {
  ALCHEMY_POTENCY_TIERS,
  ALCHEMY_INFUSIONS,
  CALLIGRAPHY_SCROLL_TIERS,
  CALLIGRAPHY_FLOURISHES,
  detectAlchemicalItemKind,
  getPreciseAlchemicalIngredients,
  extractSpellMeta,
  computeBrewPotionPlan,
  computeScribeScrollPlan,
  scaleAlchemicalDiceFormula,
  buildSpellConsumableItemData
} from "./alchemy-calligraphy-registry.mjs";
import {
  WAND_CORE_MATERIALS,
  WAND_FOCUS_CRYSTALS,
  computeWandOrStaffPlan,
  buildWandOrStaffItemData,
  VENOMCRAFT_TIERS,
  VENOM_DELIVERY_MODS,
  isBroadPoisonItem,
  WONDROUS_MEANINGFUL_CATEGORIES,
  classifyMeaningfulWondrousCategory,
  HEARTH_BUFF_MEAL_RECIPES
} from "./wand-venom-registry.mjs";
import {
  evaluateItemSalvagePreview,
  executeItemSalvageOrDisenchant,
  getBestSalvageOrDisenchantSkill
} from "./harvest-salvage.mjs";
import { REWORK_TRADE_META, evaluateItemReworkPlan, executeItemRework } from "./workshop-rework.mjs";
import { DEFAULT_TRADE_SKILL_RULES, getEffectiveSkillRule } from "./skill-routing.mjs";
import {
  SMART_DISCIPLINE_CATEGORIES,
  resolveSmartDisciplineType,
  CRAFT_MATERIAL_RULES,
  REFINING_RECIPES
} from "./workshop-disciplines.mjs";
import {
  evaluateMagicCraftEligibility,
  evaluateCraftGoldAndMaterials,
  deductActorGoldGp,
  getActorTotalGoldGp,
  findMatchingBackingDiscipline
} from "./workshop-rules.mjs";
import { getWorkshopIcon } from "./workshop-icons.mjs";
import { claimWorkshopProjectItem } from "./workshop-claim.mjs";
import { openWorkshopReferenceDialog, openGmWorkshopSettingsDialog } from "./workshop-dialogs.mjs";

export { SMART_DISCIPLINE_CATEGORIES, resolveSmartDisciplineType, CRAFT_MATERIAL_RULES, REFINING_RECIPES };

const MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2, DialogV2 } = foundry.applications.api;

function toArray(val) {
  if (!val) return [];
  if (val instanceof Set) return Array.from(val);
  if (Array.isArray(val)) return val;
  if (typeof val === "object") {
    const out = [];
    if (val.value !== undefined) out.push(...toArray(val.value));
    if (val.base !== undefined) out.push(...toArray(val.base));
    if (val.standard !== undefined) out.push(...toArray(val.standard));
    if (val.custom !== undefined) out.push(...toArray(val.custom));
    if (out.length > 0) return out;
    return Object.values(val);
  }
  if (typeof val === "string") return val.split(/[,;]/).map(s => s.trim()).filter(Boolean);
  return [val];
}

function getActionsList(actions) {
  if (!actions) return [];
  return Array.isArray(actions) ? actions : Object.values(actions);
}

const CRAFTABLE_ITEM_TYPES = new Set([
  "weapon",
  "equipment",
  "consumable",
  "loot",
  "ammo",
  "armor",
  "shield",
  "container"
]);

function getSafeSetting(key, fallback) {
  try {
    return game.settings.get(MODULE_ID, key) || fallback;
  } catch (err) {
    return fallback;
  }
}

async function setSafeSetting(key, value) {
  try {
    if (game.settings.settings.has(`${MODULE_ID}.${key}`)) {
      await game.settings.set(MODULE_ID, key, value);
    }
  } catch (err) {
    console.warn(`[${MODULE_ID}] Could not save setting ${key}:`, err);
  }
}

export class PlayerWorkshopApp extends ApplicationV2 {
  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    this.activeTab = "bench";
    this.lastArcaneTab = "magic";
    this.lastRepairTab = "repair";
    this.selectedDiscipline = options.discipline || "";
    this.compendiumItems = [];
    this.selectedBaseItem = null;
    this.selectedMaterial = "base";
    this.isMasterwork = true;
    this.alchemyTier = "standard";
    this.alchemyInfusions = new Set();
    this.venomTier = "standard";
    this.venomDelivery = "default";
    this.acceleratedDcBonus = 0;
    this.searchTerm = "";
    this.onlyCraftable = false;
    this.recipeSortBy = "name_asc";

    this.spellCatalog = [];
    this._spellsLoaded = false;

    this.selectedPotionSpell = null;
    this.potionCl = 1;
    this.potionTier = "standard";
    this.selectedReworkItem = null;
    this.reworkSearchTerm = "";
    this.reworkSelectedFacets = new Set();
    this._pendingQuickCraftHours = 0;
    this.potionInfusions = new Set();
    this.potionSearchTerm = "";
    this.potionLevelFilter = "all";

    this.selectedScrollSpell = null;
    this.scrollCl = 1;
    this.scrollTradition = "arcane";
    this.scrollTier = "standard";
    this.scrollFlourishes = new Set();
    this.scrollSearchTerm = "";
    this.scrollLevelFilter = "all";

    this.wandForm = "wand"; // "wand" | "staff"
    this.selectedWandSpell = null;
    this.wandSecondarySpells = [];
    this.wandCl = 1;
    this.wandCharges = 50;
    this.wandCore = "ash";
    this.wandCrystal = "quartz";
    this.wandSearchTerm = "";
    this.wandLevelFilter = "all";

    this.selectedMagicItem = null;
    this.magicEnhLevel = 1;
    this.selectedMagicProperties = new Set();
    this.magicShortCompoundNames = true;
    this.isRushedMagic = false;
    this.applyLimitBreak = false;

    this.wondrousItems = [];
    this.selectedWondrousItem = null;
    this.wondrousCategory = "all";
    this.wondrousSearchTerm = "";
    this.wondrousOnlyCraftable = false;
    this.wondrousRushed = false;
    this.wondrousMissingPrereqs = 0;

    this.selectedRepairItem = null;
    this.waiveRepairMaterials = false;
    this.selectedSalvageItem = null;
    this.salvageSearchTerm = "";
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-player-workshop",
    window: {
      title: "Artisan's Workbench & Crafting Forge",
      icon: "fas fa-tools",
      resizable: true
    },
    position: {
      width: 1140,
      height: 920
    },
    classes: ["aeris-workshop-app"]
  };

  get title() {
    return this.actor?.name
      ? `Artisan's Workbench — ${this.actor.name}`
      : "Artisan's Workbench & Crafting Forge";
  }

  _getActorBuffModifiers(tradeType = null) {
    const flags = this.actor.flags?.[MODULE_ID] || {};
    const checkBonus = Number(flags.craftingCheckBonus || 0);
    const speedMultiplier = Number(flags.craftingSpeedMult || 1.0);
    const facilityBonus = Number(flags.facilityCheckBonus || 0);
    const facilitySpeed = Number(flags.facilitySpeedMult || 1.0);

    let toolCheckBonus = 0;
    let toolSpeedMult = 1.0;
    let matchedToolName = "";
    if (tradeType) {
      const tInfo = evaluateActorTradeTool(this.actor, tradeType);
      toolCheckBonus = tInfo.checkBonus || 0;
      toolSpeedMult = tInfo.speedMult || 1.0;
      matchedToolName = tInfo.matchedItem?.name || "";
    }

    const isMagicScope = ["magic", "wondrous", "potions", "scrolls", "wands"].includes(tradeType);
    const abilities = evaluateActorCraftingAbilities(this.actor, tradeType || "general", isMagicScope);

    const sources = [...(abilities.sources || [])];
    if (toolCheckBonus > 0 || toolSpeedMult > 1.0) {
      const tPills = [];
      if (toolCheckBonus) tPills.push(`+${toolCheckBonus} Check`);
      if (toolSpeedMult > 1.0) tPills.push(`${toolSpeedMult.toFixed(2)}× Speed`);
      sources.unshift({
        name: matchedToolName || "Artisan Tool",
        kind: "Trade Tool",
        scope: tradeType || "Active Trade",
        pills: tPills,
        note: ""
      });
    }
    if (checkBonus || speedMultiplier !== 1.0) {
      const fPills = [];
      if (checkBonus) fPills.push(`${checkBonus > 0 ? "+" : ""}${checkBonus} Check`);
      if (speedMultiplier !== 1.0) fPills.push(`${speedMultiplier}× Speed`);
      sources.push({ name: "Actor Crafting Flag", kind: "GM Flag", scope: "All", pills: fPills, note: "" });
    }
    if (facilityBonus || facilitySpeed !== 1.0) {
      const facPills = [];
      if (facilityBonus) facPills.push(`+${facilityBonus} Check`);
      if (facilitySpeed !== 1.0) facPills.push(`${facilitySpeed}× Speed`);
      sources.push({ name: "Workshop Facility", kind: "Facility", scope: "All", pills: facPills, note: "" });
    }

    return {
      totalCheckMod: checkBonus + facilityBonus + toolCheckBonus + abilities.checkBonus,
      totalSpeedMult: Number(Math.max(0.1, speedMultiplier * facilitySpeed * toolSpeedMult * abilities.speedMult).toFixed(2)),
      toolCheckBonus,
      toolSpeedMult,
      abilityCheckBonus: abilities.checkBonus,
      abilitySpeedMult: abilities.speedMult,
      activeAbilities: abilities.active,
      sources,
      goldDiscount: abilities.goldDiscount,
      dcReduction: abilities.dcReduction || 0,
      extraStrikes: abilities.extraStrikes,
      boonThreshold: abilities.boonThreshold,
      backlashReduction: abilities.backlashReduction,
      tierBias: abilities.tierBias || 0,
      batchYieldBonus: abilities.batchYieldBonus || 0,
      unlocksMagicCrafting: Boolean(abilities.unlocksMagicCrafting),
      unlocksWondrous: Boolean(abilities.unlocksWondrous)
    };
  }

  _computeWorkshopTabAccess({ disciplines, spellcraftSkill, alchemySkill, calligraphySkill, wandSkill, abilityAll, gmConfig }) {
    const items = this.actor?.items?.contents || [];
    const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
    const requireTrade = gmConfig.requireTradeForMagicCrafting !== false;
    const strictFeats = Boolean(gmConfig.requireMagicCraftingFeats);
    const minBaseSpl = Math.max(1, Math.round(Number(gmConfig.spellcraftMinRankBase ?? 10) * (is10x ? 1 : 0.1)));

    const hasAnyCraftRank = (disciplines || []).some(d => d.key !== "general" && (d.rank || 0) > 0);
    const hasArmsOrArmorTrade = (disciplines || []).some(d => ["weapon", "armor", "bow", "firearm", "leather", "clothing"].includes(d.type) && (d.rank || 0) > 0);
    const hasSpellcraft = (spellcraftSkill?.rank || 0) > 0;
    const hasBaseSpellcraft = (spellcraftSkill?.rank || 0) >= minBaseSpl;
    const hasAlchemy = (alchemySkill?.rank || 0) > 0;
    const hasCalligraphy = (calligraphySkill?.rank || 0) > 0;
    const hasCarpentry = (wandSkill?.rank || 0) > 0;

    const hasBrewFeat = items.some(i => /\bbrew\s*potion\b/i.test(i.name || ""));
    const hasScribeFeat = items.some(i => /\bscribe\s*scroll\b/i.test(i.name || ""));
    const hasWandFeat = items.some(i => /\bcraft\s*(wand|staff|rod)\b/i.test(i.name || ""));
    const hasEnchantFeat = items.some(i => /\b(craft\s*magic\s*arms|master\s*craftsman)\b/i.test(i.name || "")) || Boolean(abilityAll?.unlocksMagicCrafting);
    const hasWondrousFeat = items.some(i => /\b(craft\s*wondrous|forge\s*ring|craft\s*rod|master\s*craftsman)\b/i.test(i.name || "")) || Boolean(abilityAll?.unlocksWondrous);

    const unlocked = requireTrade
      ? {
          bench: hasAnyCraftRank,
          magic: hasArmsOrArmorTrade && hasBaseSpellcraft && (!strictFeats || hasEnchantFeat),
          potions: hasAlchemy && hasBaseSpellcraft && (!strictFeats || hasBrewFeat),
          scrolls: hasCalligraphy && hasBaseSpellcraft && (!strictFeats || hasScribeFeat),
          wands: gmConfig.enableWandStaffBuilder !== false && hasCarpentry && hasBaseSpellcraft && (!strictFeats || hasWandFeat),
          wondrous: gmConfig.enableWondrousCrafting !== false && hasAnyCraftRank && hasBaseSpellcraft && (!strictFeats || hasWondrousFeat),
          repair: hasAnyCraftRank,
          rework: gmConfig.enableRework !== false && hasAnyCraftRank,
          salvage: hasAnyCraftRank || hasSpellcraft,
          active: true
        }
      : {
          bench: hasAnyCraftRank,
          magic: (hasSpellcraft || hasEnchantFeat || (disciplines || []).some(d => d.hasMagicAccess)) && (!strictFeats || hasEnchantFeat),
          potions: (hasAlchemy || hasBrewFeat) && (!strictFeats || hasBrewFeat),
          scrolls: (hasCalligraphy || hasScribeFeat || (gmConfig.calligraphyControlsScrolls === false && hasSpellcraft)) && (!strictFeats || hasScribeFeat),
          wands: gmConfig.enableWandStaffBuilder !== false && (hasCarpentry || hasWandFeat || (spellcraftSkill?.rank || 0) >= 50) && (!strictFeats || hasWandFeat),
          wondrous: gmConfig.enableWondrousCrafting !== false && (hasSpellcraft || hasWondrousFeat) && (!strictFeats || hasWondrousFeat),
          repair: hasAnyCraftRank || hasSpellcraft,
          rework: gmConfig.enableRework !== false && (hasAnyCraftRank || hasSpellcraft),
          salvage: hasAnyCraftRank || hasSpellcraft,
          active: true
        };

    const enforceGating = gmConfig.gateWorkshopTabsBySkill !== false && !game.user.isGM;
    const canSee = (tab) => {
      if (tab === "wands" && gmConfig.enableWandStaffBuilder === false) return false;
      if (tab === "wondrous" && gmConfig.enableWondrousCrafting === false) return false;
      if (tab === "rework" && gmConfig.enableRework === false) return false;
      return enforceGating ? Boolean(unlocked[tab]) : true;
    };

    const arcaneTabs = ["magic", "potions", "scrolls", "wands", "wondrous"].filter(canSee);
    const repairTabs = ["repair", "rework", "salvage"].filter(canSee);

    return {
      enforceGating,
      unlocked,
      canSee,
      arcaneTabs,
      repairTabs,
      hasAnyStation: canSee("bench") || arcaneTabs.length > 0 || repairTabs.length > 0
    };
  }

  _isConsumableOrAlchemicalItem(item) {
    if (!item) return false;
    const type = String(item.type || "").toLowerCase();
    const subType = String(item.system?.subType || item.system?.weaponSubtype || "").toLowerCase();
    const eqType = String(item.system?.equipmentType || "").toLowerCase();
    const name = String(item.name || "").toLowerCase();
    if (type === "consumable") return true;
    if (["potion", "poison", "scroll", "wand", "alchemical", "food", "splash"].includes(subType)) return true;
    if (["alchemical", "food"].includes(eqType)) return true;
    if (/\b(acid|alchemist's\s*fire|alkali\s*flask|antitoxin|antiplague|bloodblock|tanglefoot|smokestick|sunrod|thunderstone|tindertwig|holy\s*water|unholy\s*water|liquid\s*ice|vial|flask|bottle|ale|wine|mead|absinthe|spirits|elixir|potion|oil\b|salve|unguent|balm|draught|brew|poison|venom|toxin|scroll|ration|food|incense|perfume|powder|dust|chalk|ink|paper|parchment|vellum|candle|torch|soap|weapon\s*blanch|smelling\s*salt|soothe|ambrosia|cytillesh|alchemical)\b/i.test(name)) {
      return true;
    }
    return false;
  }

  _supportsMasterwork(item) {
    if (!item) return false;
    if (item.isRefiningRecipe || item.isToolBlueprint || item.isWondrousCrossover || isMagicOrWondrousItem(item)) return false;
    const override = findRecipeOverride(item);
    if (override && typeof override.allowMasterwork === "boolean") return override.allowMasterwork;
    if (this._isConsumableOrAlchemicalItem(item)) return false;
    const type = String(item.type || "").toLowerCase();
    if (type === "weapon" || type === "armor" || type === "shield" || item.system?.armor !== undefined) return true;
    return false;
  }

  _isAlchemyEnhancementTarget(item) {
    if (!item || item.isRefiningRecipe || item.isToolBlueprint || item.isCustomRecipe) return false;
    if (item.isWondrousCrossover || isMagicOrWondrousItem(item)) return false;
    if (!this._isConsumableOrAlchemicalItem(item)) return false;
    const name = String(item.name || "").toLowerCase();
    const subType = String(item.system?.subType || "").toLowerCase();
    // Exclude paper/scrolls/plain food from alchemical potency tiers
    if (subType === "scroll" || subType === "food") return false;
    if (/\b(scroll|parchment|vellum|paper|book|tome|journal|map|ink|quill|ration|bread|cheese|soap|candle|chalk)\b/i.test(name)) return false;
    return true;
  }

  _getRequiredToolTierForRecipe(item, isMasterwork = false) {
    const gmConfig = getWorkshopGmConfig();
    if (!item) return "standard";
    if (item.isRefiningRecipe) return "none";
    if (item.isToolBlueprint) return item.requiredToolTier || "none";
    const override = findRecipeOverride(item);
    if (override?.requiredToolTier) return override.requiredToolTier;
    if (gmConfig.enforceTieredTools === false) return "standard";
    if (this._isAlchemyEnhancementTarget(item) && this.alchemyTier && this.alchemyTier !== "standard") {
      return ALCHEMY_POTENCY_TIERS[this.alchemyTier]?.requiredToolTier || "masterwork";
    }
    const effMw = this._supportsMasterwork(item) && isMasterwork;
    return effMw ? "masterwork" : "standard";
  }

  async _loadSpellCatalog() {
    if (this._spellsLoaded && this.spellCatalog.length > 0) return this.spellCatalog;
    const packs = (game.packs || []).filter(p =>
      p.documentName === "Item"
      && /(spell|pf1\.spells)/i.test(`${p.collection} ${p.metadata?.label || ""}`)
      && !/(class|feat|race|buff|monster)/i.test(p.collection)
    );
    const out = [];
    const seen = new Set();
    for (const pack of packs) {
      try {
        const idx = await pack.getIndex({ fields: ["img", "type", "system.level", "system.school", "system.subschool", "system.types", "system.learnedAt"] });
        for (const e of idx) {
          if (e.type && e.type !== "spell") continue;
          const nm = String(e.name || "").trim();
          if (!nm) continue;
          const dedupe = nm.toLowerCase();
          if (seen.has(dedupe)) continue;
          seen.add(dedupe);
          const meta = extractSpellMeta(e);
          out.push({
            _id: e._id,
            _packCollection: pack.collection,
            name: nm,
            _searchName: `${nm} ${meta.school} ${meta.classSummary}`.toLowerCase(),
            img: e.img || "icons/svg/book.svg",
            spellLevel: meta.spellLevel,
            minCl: meta.minCl,
            school: meta.school,
            defaultTradition: meta.defaultTradition,
            classSummary: meta.classSummary,
            system: e.system || {}
          });
        }
      } catch (err) {}
    }
    this.spellCatalog = out.sort((a, b) => (a.spellLevel - b.spellLevel) || a.name.localeCompare(b.name));
    this._spellsLoaded = true;
    return this.spellCatalog;
  }

  _getTradeSkillMetrics(tradeType) {
    const disciplines = this._getAvailableCraftDisciplines();
    const matched = disciplines.filter(d => d.type === tradeType || (tradeType === "calligraphy" && d.type === "scribe"));
    if (matched.length > 0) {
      matched.sort((a, b) => (b.rank - a.rank) || (b.mod - a.mod));
      return { ...matched[0], found: true };
    }
    const spl = this._getSpellcraftSkill();
    const fallback = disciplines.find(d => d.type === "general") || disciplines[0];
    return {
      key: fallback?.key || "general",
      label: tradeType === "calligraphy" ? "Craft (Calligraphy) [Untrained]" : "Craft (Alchemy) [Untrained]",
      type: tradeType,
      rank: 0,
      mod: Math.max(fallback?.mod ?? 0, spl.mod),
      found: false
    };
  }

  _resolveIngredientRequirements(reqs, invSnapshot = null) {
    const inventory = invSnapshot || this._getCraftInventorySnapshot();
    const list = (reqs || []).map(req => {
      const matchingItems = inventory.filter(invItem => req.pattern.test(invItem.name));
      const totalAvailable = matchingItems.reduce((acc, it) => acc + it.qty, 0);
      return {
        ...req,
        label: String(req.label || "Material").replace(/^\d+\s*[x×]\s*/i, ""),
        available: totalAvailable,
        satisfied: totalAvailable >= req.qty,
        matchingItemIds: matchingItems.map(m => m.id)
      };
    });
    return { list, allSatisfied: list.every(r => r.satisfied) };
  }

  _getRequiredMagicToolTier(totalEquivalentBonus = 1) {
    const gmConfig = getWorkshopGmConfig();
    if (gmConfig.enforceTieredTools === false) return "standard";
    if (totalEquivalentBonus >= 6) return "magic";
    if (totalEquivalentBonus >= 3) return "masterwork";
    return "standard";
  }

  _computeWondrousMetrics(item, { rushed = false, missingPrereqs = 0 } = {}) {
    const gmConfig = getWorkshopGmConfig();
    const priceGp = Math.max(10, getItemPrice(item) || 100);
    const rawCl = Number(item?.system?.cl || 0);
    const estCl = rawCl > 0 ? rawCl : Math.max(1, Math.min(20, Math.ceil(Math.sqrt(priceGp / 100))));
    const baseDc = gmConfig.wondrousBaseDc ?? 150;
    const clStep = gmConfig.wondrousClStep ?? 10;
    const rushDc = rushed ? (gmConfig.magicRushedDc ?? 50) : 0;
    const prereqDc = Math.max(0, Number(missingPrereqs) || 0) * (gmConfig.wondrousMissingPrereqDc ?? 50);
    return {
      cl: estCl,
      priceGp,
      dc: baseDc + (estCl * clStep) + rushDc + prereqDc,
      baseDc,
      rushDc,
      prereqDc,
      category: classifyWondrousCategory(item)
    };
  }

  _calculateWondrousIngredients(item, invSnapshot = null) {
    const inventory = invSnapshot || this._getCraftInventorySnapshot();
    const override = findRecipeOverride(item);
    if (override?.ingredients?.length) {
      const resolved = override.ingredients.map(ing => {
        const pat = buildRegexFromKeywords(ing.keywords, ing.label);
        const matchingItems = inventory.filter(invItem => pat.test(invItem.name));
        const totalAvailable = matchingItems.reduce((acc, it) => acc + it.qty, 0);
        const qty = Math.max(1, Number(ing.qty || 1));
        return {
          label: ing.label,
          pattern: pat,
          qty,
          unitWeight: Number(ing.unitWeight || 0.3),
          available: totalAvailable,
          satisfied: totalAvailable >= qty,
          matchingItemIds: matchingItems.map(m => m.id)
        };
      });
      return { list: resolved, allSatisfied: resolved.every(r => r.satisfied) };
    }

    const priceGp = Math.max(10, getItemPrice(item) || 100);
    const cat = classifyWondrousCategory(item);
    const slot = String(item?.system?.slot || "").toLowerCase();
    const name = String(item?.name || "").toLowerCase();
    const estCl = Number(item?.system?.cl || 0) || Math.ceil(Math.sqrt(priceGp / 100));

    const residueQty = Math.max(1, Math.min(20, Math.ceil(Math.sqrt(priceGp / 250))));
    const reqs = [
      {
        label: "Arcane Residue",
        pattern: /(arcane residue|enchanting dust|arcane dust|residuum)/i,
        qty: residueQty,
        unitWeight: 0.1
      }
    ];

    if (cat === "potion") {
      reqs.push({
        label: "Alchemical Reagents / Botanical Extracts",
        pattern: /(reagent|extract|herb|solvent|salt|alchemical)/i,
        qty: 1,
        unitWeight: 0.2
      });
      reqs.push({
        label: "Crystal / Glass Vial",
        pattern: /(vial|flask|bottle|glass|phial)/i,
        qty: 1,
        unitWeight: 0.1
      });
    } else if (cat === "scroll") {
      reqs.push({
        label: "Fine Parchment / Vellum",
        pattern: /(parchment|paper|vellum|scroll\s*stock)/i,
        qty: 1,
        unitWeight: 0.1
      });
      reqs.push({
        label: "Arcane / Runic Ink",
        pattern: /(ink|pigment|quill|lampblack|reagent)/i,
        qty: 1,
        unitWeight: 0.1
      });
    } else if (cat === "wand_rod_staff") {
      reqs.push({
        label: "Carved Wood / Darkwood Core",
        pattern: /(darkwood|heartwood|wood|timber|lumber|rod|metal|ingot)/i,
        qty: 1,
        unitWeight: 0.5
      });
      reqs.push({
        label: "Focus Crystal / Gem",
        pattern: /(crystal|quartz|gem|ruby|sapphire|emerald|diamond|opal|pearl|lens)/i,
        qty: 1,
        unitWeight: 0.2
      });
    } else if (cat === "ring" || ["neck", "eyes"].includes(slot) || /\b(ring|amulet|necklace|crown|circlet|gem|crystal|ioun|pearl|lens|mirror)\b/i.test(name)) {
      reqs.push({
        label: "Precious Metal / Gem Setting",
        pattern: /(metal|steel|iron|silver|gold|platinum|mithral|ingot|gem|ruby|sapphire|emerald|diamond|quartz|crystal|opal)/i,
        qty: 1,
        unitWeight: 0.5
      });
    } else if (["feet", "hands", "belt", "wrists"].includes(slot) || /\b(boot|glove|gauntlet|belt|bracer|bag|haversack|pack|pouch|quiver)\b/i.test(name)) {
      reqs.push({
        label: "Treated Leather / Hide",
        pattern: /(leather|hide|pelt|skin|scale)/i,
        qty: 1,
        unitWeight: 1.0
      });
    } else if (["body", "chest", "shoulders", "head", "headband"].includes(slot) || /\b(cloak|robe|mantle|hat|headband|vest|carpet|scarf|mask)\b/i.test(name)) {
      reqs.push({
        label: "Fine Cloth / Silk Weave",
        pattern: /(cloth|silk|linen|wool|velvet|canvas|thread|leather|hide)/i,
        qty: 1,
        unitWeight: 0.5
      });
    } else {
      reqs.push({
        label: "Artisan Base Stock (Metal / Timber / Crystal)",
        pattern: /(steel|iron|metal|ingot|wood|timber|leather|crystal|quartz|glass|gem|reagent)/i,
        qty: 1,
        unitWeight: 1.0
      });
    }

    // Add Unique / Exotic Wondrous Material when item theme matches (or High-CL Mana Core)
    let matchedExotic = false;
    for (const rule of EXOTIC_WONDROUS_MATERIAL_RULES) {
      if (rule.match.test(name)) {
        reqs.push({
          label: `${rule.label} (Unique Material)`,
          pattern: rule.pattern,
          qty: 1,
          unitWeight: rule.unitWeight
        });
        matchedExotic = true;
        break;
      }
    }
    if (!matchedExotic && (estCl >= 9 || priceGp >= 10000)) {
      reqs.push({
        label: "Pure Mana Crystal / Residuum Core (High-Tier)",
        pattern: /(mana\s*crystal|residuum|arcane\s*core|diamond|star\s*ruby|dragonheart|arcane\s*residue)/i,
        qty: 1,
        unitWeight: 0.2
      });
    }

    const resolved = reqs.map(req => {
      const matchingItems = inventory.filter(invItem => req.pattern.test(invItem.name));
      const totalAvailable = matchingItems.reduce((acc, it) => acc + it.qty, 0);
      return {
        ...req,
        available: totalAvailable,
        satisfied: totalAvailable >= req.qty,
        matchingItemIds: matchingItems.map(m => m.id)
      };
    });

    return {
      list: resolved,
      allSatisfied: resolved.every(r => r.satisfied)
    };
  }

  async _loadWondrousCompendiumItems() {
    const savedPacksMap = getSafeSetting("craftCompendiums", {});
    const packKeys = savedPacksMap.wondrous?.length ? savedPacksMap.wondrous : null;
    const targetPacks = CompendiumCache.resolvePacks(packKeys, (p) => {
      const hay = `${p.collection} ${p.metadata.label}`.toLowerCase();
      return /(item|magic|wondrous|equipment|consumable|loot|treasure|potion|scroll|ring|rod|wand|staff)/i.test(hay)
        && !/(race|feat|spell|class|buff|template|trait|skill|monster|weapon|armor|shield)/i.test(hay);
    });

    return CompendiumCache.getFilteredItems(
      "workshop:wondrous:all",
      targetPacks,
      (entry) => isMagicOrWondrousItem(entry),
      (entry) => {
        const metrics = this._computeWondrousMetrics(entry);
        entry.computedDc = metrics.dc;
        entry.wondrousCategory = classifyMeaningfulWondrousCategory(entry);
        entry.wondrousCl = metrics.cl;
        return entry;
      }
    );
  }

  _getAvailableCraftDisciplines() {
    const disciplines = [];
    const seenKeys = new Set();
    const gmConfig = getWorkshopGmConfig();
    const tradeOverrides = gmConfig?.tradeSkillOverrides || {};

    const pushDiscipline = ({ key, subKey, rawName, groupLabel, rank, mod, forcedType = null }) => {
      const dedupeKey = String(key).toLowerCase();
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      const cleanSub = String(rawName || subKey || "")
        .replace(/^(craft|profession)\s*[:(]\s*/i, "")
        .replace(/\)\s*$/, "")
        .trim();

      const matchedType = forcedType || resolveSmartDisciplineType(cleanSub, subKey, tradeOverrides);
      const catLabel = SMART_DISCIPLINE_CATEGORIES[matchedType]?.label || "General";
      const displayName = forcedType
        ? `${rawName || subKey}`
        : cleanSub
          ? `${groupLabel} (${cleanSub})`
          : `${groupLabel} (${String(subKey || "General").toUpperCase()})`;

      const numRank = Number(rank) || 0;
      const numMod = Number(mod) || 0;

      disciplines.push({
        key,
        subKey: String(subKey || cleanSub).toLowerCase(),
        label: displayName,
        categoryLabel: catLabel,
        type: matchedType,
        rank: numRank,
        mod: numMod,
        isGoldMode: numRank >= 100,
        hasMagicAccess: numRank >= 50,
        canReEnchant: numRank >= 100
      });
    };

    // 1. PF1e v12 Native Embedded Skill Items (actor.itemTypes.skill)
    const skillItems = this.actor.itemTypes?.skill || this.actor.items?.filter(i => i.type === "skill") || [];
    for (const skl of skillItems) {
      const sys = skl.system || {};
      // Skip parent grouping containers (e.g., top-level "Craft" / "Profession" containers that hold subskills)
      if (sys.subskills === true && !sys.grouping) continue;

      const grouping = String(sys.grouping || "").toLowerCase();
      const identifier = String(sys.identifier || "").toLowerCase();
      const name = String(skl.name || "").trim();
      const nameLow = name.toLowerCase();

      const isCraft = grouping === "craft" || grouping === "crf"
        || /^craft\b/i.test(nameLow)
        || /^craft\./i.test(identifier);
      const isProf = grouping === "profession" || grouping === "pro"
        || /^profession\b/i.test(nameLow)
        || /^prof(ession)?\./i.test(identifier);

      if (isCraft || isProf) {
        const groupLabel = isProf ? "Profession" : "Craft";
        const fullId = sys.fullIdentifier || (grouping ? `${grouping}.${identifier || skl.id}` : (identifier || skl.id));
        pushDiscipline({
          key: `skill:${fullId}`,
          subKey: identifier || nameLow,
          rawName: name,
          groupLabel,
          rank: sys.rank ?? sys.ranks ?? 0,
          mod: sys.mod ?? 0
        });
      }
    }

    // 2. Fallback / Legacy actor.system.skills (supports both v12 `craft`/`profession` and v11 `crf`/`pro`)
    const skillGroups = [
      { obj: this.actor.system?.skills?.craft, prefix: "craft", label: "Craft" },
      { obj: this.actor.system?.skills?.crf, prefix: "crf", label: "Craft" },
      { obj: this.actor.system?.skills?.profession, prefix: "profession", label: "Profession" },
      { obj: this.actor.system?.skills?.pro, prefix: "pro", label: "Profession" }
    ];

    for (const grp of skillGroups) {
      const subs = grp.obj?.subSkills;
      if (!subs || typeof subs !== "object") continue;
      for (const [subKey, sub] of Object.entries(subs)) {
        if (!sub) continue;
        const fullId = sub.fullIdentifier || `${grp.prefix}.${subKey}`;
        pushDiscipline({
          key: `skill:${fullId}`,
          subKey,
          rawName: sub.name || sub.parent?.name || subKey,
          groupLabel: grp.label,
          rank: sub.rank ?? sub.ranks ?? 0,
          mod: sub.mod ?? 0
        });
      }
    }

    // 3. GM-Mapped Standard PF1e Skills per Trade (e.g., mapping Heal -> Alchemy, Knowledge Engineering -> Traps)
    for (const tradeType of Object.keys(DEFAULT_TRADE_SKILL_RULES)) {
      const rule = getEffectiveSkillRule(DEFAULT_TRADE_SKILL_RULES, tradeType, tradeOverrides);
      for (const stdKey of (rule.keys || [])) {
        const stdSkill = this.actor.system?.skills?.[stdKey];
        if (!stdSkill) continue;
        const stdRank = Number(stdSkill.rank ?? stdSkill.ranks ?? 0);
        if (stdRank <= 0) continue;
        pushDiscipline({
          key: `std:${stdKey}:${tradeType}`,
          subKey: stdKey,
          rawName: `${stdSkill.name || stdKey.toUpperCase()} [${SMART_DISCIPLINE_CATEGORIES[tradeType]?.label || tradeType}]`,
          groupLabel: "Skill",
          rank: stdRank,
          mod: Number(stdSkill.mod ?? 0),
          forcedType: tradeType
        });
      }
    }

    // Sort detected character skills by highest rank, then highest mod, then name
    disciplines.sort((a, b) => (b.rank - a.rank) || (b.mod - a.mod) || a.label.localeCompare(b.label));

    // Always provide a Craft (General) fallback at the end (or primary if character has no Craft/Profession skills)
    const parentCraft = this.actor.system?.skills?.craft || this.actor.system?.skills?.crf;
    const baseRank = parentCraft?.rank ?? parentCraft?.ranks ?? 0;
    const baseMod = parentCraft?.mod ?? this.actor.system?.abilities?.int?.mod ?? 0;
    disciplines.push({
      key: "general",
      subKey: "general",
      label: "Craft (General)",
      categoryLabel: "All Craftable Gear",
      type: "general",
      rank: baseRank,
      mod: baseMod,
      isGoldMode: baseRank >= 100,
      hasMagicAccess: baseRank >= 50,
      canReEnchant: baseRank >= 100
    });

    return disciplines;
  }

  _getMaxAllowedEnhancement(rank) {
    const gmConfig = getSafeSetting("workshopGmConfig", {});
    const caps = gmConfig.rankEnhancementCaps || { 50: 1, 80: 2, 110: 3, 140: 4, 170: 5, 200: 10 };

    let allowed = 0;
    const sortedThresholds = Object.keys(caps).map(Number).sort((a, b) => a - b);
    for (const thresh of sortedThresholds) {
      if (rank >= thresh) allowed = caps[thresh];
    }
    return allowed;
  }

  _getSpellcraftSkill() {
    const spellcraftItem = (this.actor.itemTypes?.skill || []).find(s =>
      ["spellcraft", "spl"].includes(String(s.system?.identifier || "").toLowerCase())
      || /^spellcraft$/i.test(String(s.name || "").trim())
    );
    const rank = Number(
      spellcraftItem?.system?.rank
      ?? this.actor.system?.skills?.spellcraft?.rank
      ?? this.actor.system?.skills?.spl?.rank
      ?? this.actor.system?.skills?.spl?.ranks
      ?? 0
    );
    const mod = Number(
      spellcraftItem?.system?.mod
      ?? this.actor.system?.skills?.spellcraft?.mod
      ?? this.actor.system?.skills?.spl?.mod
      ?? 0
    );
    return { rank, mod };
  }

  _resolveProjectDiscipline(proj) {
    const disciplines = this._getAvailableCraftDisciplines();
    if (proj?.disciplineKey) {
      const exact = disciplines.find(d => d.key === proj.disciplineKey);
      if (exact) return exact;
    }
    if (proj?.disciplineType && proj.disciplineType !== "magic") {
      const byType = disciplines.find(d => d.type === proj.disciplineType);
      if (byType) return byType;
    }
    return disciplines.find(d => d.key === this.selectedDiscipline) || disciplines[0];
  }

  _getActorTotalGp() {
    return getActorTotalGoldGp(this.actor);
  }

  async _deductActorGp(costGp) {
    return deductActorGoldGp(this.actor, costGp);
  }

  _checkMagicCraftPrerequisites(selectedItem = null) {
    const gmConfig = getWorkshopGmConfig();
    const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
    const requireTrade = gmConfig.requireTradeForMagicCrafting !== false;
    const abilities = evaluateActorCraftingAbilities(this.actor, "magic", true);
    const hasFeat = abilities.unlocksMagicCrafting
      || this.actor.items.some(i => /\b(craft magic arms|craft magic arms and armor)\b/i.test(i.name));
    const spellcraftRank = this._getSpellcraftSkill().rank;
    const disciplines = this._getAvailableCraftDisciplines();
    const currentDisc = disciplines.find(d => d.key === this.selectedDiscipline) || disciplines[0];
    const targetItem = selectedItem || this.selectedMagicItem;
    const isArmor = Boolean(targetItem && (targetItem.type === "armor" || targetItem.system?.armor !== undefined));

    const elig = evaluateMagicCraftEligibility(this.actor, {
      mode: "magic",
      disciplines,
      item: targetItem,
      isArmor,
      targetEnh: Math.max(1, Number(this.magicEnhLevel || 1)),
      is10x,
      gmConfig
    });

    const backingRank = elig.backingDiscipline?.rank ?? currentDisc.rank ?? 0;
    const effectiveRank = requireTrade ? backingRank : Math.max(currentDisc.rank, spellcraftRank);
    const hasRank50 = effectiveRank >= 50;
    const hasArcaneEtcher = this.actor.items.some(i => /(arcane etcher|runecarver's chisel|enchanting stylus|arcane scribe)/i.test(i.name));
    const canReEnchant = effectiveRank >= 100;
    const maxAllowedBaseEnh = this._getMaxAllowedEnhancement(effectiveRank);
    const maxAllowedTotalTier = maxAllowedBaseEnh > 0 ? maxAllowedBaseEnh * 2 : 0;

    // Unlock the tab if actor has Arcane Etcher AND either satisfies trade+spellcraft (when requireTrade) or legacy rank/feat
    const hasAnyBackingArmsOrArmor = Boolean(
      findMatchingBackingDiscipline(disciplines, { mode: "magic", isArmor: false })
      || findMatchingBackingDiscipline(disciplines, { mode: "magic", isArmor: true })
    );
    const tabUnlocked = requireTrade
      ? (hasArcaneEtcher && hasAnyBackingArmsOrArmor && spellcraftRank >= Math.max(1, Math.round(Number(gmConfig.spellcraftMinRankBase ?? 10) * (is10x ? 1 : 0.1))))
      : ((hasFeat || hasRank50) && hasArcaneEtcher);

    let reason = "Unlocked";
    if (!hasArcaneEtcher) reason = "Missing Required Tool: Arcane Etcher (must be in inventory)";
    else if (requireTrade && !hasAnyBackingArmsOrArmor) reason = "Requires a backing Craft trade (Weapons / Armor / Bows / Firearms / Leather / Tailor) with 1+ ranks.";
    else if (requireTrade && !elig.allowed) reason = elig.reasons[0];
    else if (!requireTrade && !(hasFeat || hasRank50)) reason = "Requires 50+ Craft/Spellcraft Ranks, Craft Magic Arms & Armor, or Master Craftsman Feat";

    return {
      canCraftMagic: tabUnlocked || game.user.isGM,
      hasArcaneEtcher,
      canReEnchant,
      maxAllowedBaseEnh,
      maxAllowedTotalTier,
      effectiveRank,
      eligibility: elig,
      reason
    };
  }

  _getLimitBreakAvailability() {
    const gmConfig = getSafeSetting("workshopGmConfig", {});
    const minRank = gmConfig.limitBreakMinRank ?? 100;
    const maxDaily = gmConfig.limitBreakMaxDaily ?? 1;

    const disciplines = this._getAvailableCraftDisciplines();
    const currentDisc = disciplines.find(d => d.key === this.selectedDiscipline) || disciplines[0];
    if (currentDisc.rank < minRank) return { available: false, reason: `Requires ${minRank}+ Craft Ranks` };

    const todayStr = new Date().toISOString().split("T")[0];
    const flagData = this.actor.getFlag(MODULE_ID, "limitBreakTracker") || { date: todayStr, uses: 0 };
    const currentUses = flagData.date === todayStr ? flagData.uses : 0;

    return {
      available: currentUses < maxDaily,
      remaining: Math.max(0, maxDaily - currentUses),
      maxDaily,
      reason: currentUses >= maxDaily ? "Daily Limit-Break uses exhausted" : "Available"
    };
  }

  _getInventorySuppliesGrid() {
    const inventory = this.actor.items.contents;
    const pattern = /(ingot|bar|timber|wood|leather|hide|scale|scrap|mechanism|reagent|extract|dust|residue|gem|ruby|sapphire|topaz|emerald|diamond|opal|feather|oil|shard|core|etcher|stone|quartz|vitriol|brimstone|phosphorus|cryo|saltpeter|charcoal|herb|silverleaf|venom|toxin|solvent|vial|flask|bottle|phial|alkahest|catalyst|quicksilver|parchment|vellum|ink|gold\s*leaf|salt)/i;

    return inventory.filter(i => pattern.test(i.name) && (i.system?.quantity ?? 1) > 0 && !i.flags?.[MODULE_ID]?.isCraftingProjectItem).map(i => ({
      name: i.name,
      img: i.img || "icons/svg/item-bag.svg",
      quantity: i.system?.quantity ?? 1,
      weight: i.system?.weight?.value ?? 0.1
    }));
  }

  _computeItemCraftMetrics(item) {
    const override = findRecipeOverride(item);
    if (override && Number.isFinite(Number(override.dc))) {
      return { dc: Number(override.dc), costMult: 1.0, isExotic: false, isSimple: false, isCustomOverride: true };
    }
    if (item.isRefiningRecipe) {
      return { dc: item.dc, materialUnits: item.rawQty, costMult: 1.0, isExotic: false, isSimple: false };
    }
    if (item.isToolBlueprint) {
      return { dc: item.dc, materialUnits: 2, costMult: 1.0, isExotic: item.toolTier === "magic", isSimple: item.toolTier === "standard" };
    }

    const gmConfig = getSafeSetting("workshopGmConfig", {});
    const simpleBase = gmConfig.simpleMundaneDc ?? 120;
    const martialBase = gmConfig.martialMundaneDc ?? 150;
    const exoticBase = gmConfig.exoticMundaneDc ?? 180;

    const subType = (item.system?.subType || item.system?.weaponSubtype || "").toLowerCase();
    const name = item.name.toLowerCase();
    const baseTypes = toArray(item.system?.baseTypes).map(b => String(b).toLowerCase());

    const isExotic = subType === "exotic" || baseTypes.some(b => b.includes("exotic")) || /\b(bastard|kama|kusarigama|falchion|spiked chain|shuriken|aklys)\b/i.test(name);
    const isSimple = subType === "simple" || baseTypes.some(b => b.includes("simple")) || /\b(dagger|club|spear|shortbow|sling|staff|mace)\b/i.test(name);

    let baseDc = martialBase;
    let costMult = 1.0;
    if (isSimple) { baseDc = simpleBase; costMult = 0.8; }
    else if (isExotic) { baseDc = exoticBase; costMult = 1.25; }

    return { dc: baseDc, costMult, isExotic, isSimple };
  }

  _getItemMaterialCategory(item) {
    if (!item) return "general";
    const type = item.type;
    const subType = (item.system?.subType || item.system?.weaponSubtype || "").toLowerCase();
    const name = item.name.toLowerCase();

    if (/\b(club|greatclub|quarterstaff|staff|bo staff|nunchaku|bow|crossbow)\b/i.test(name)) {
      if (/\b(bow|crossbow)\b/i.test(name)) return "bow";
      return "wood_weapon";
    }

    if (type === "weapon" && subType !== "ranged") return "metal_weapon";

    if (type === "armor" || item.system?.armor !== undefined) {
      if (subType === "light" || /\b(leather|padded|hide|quilted)\b/i.test(name)) return "leather_armor";
      if (type === "shield" || subType === "shield") return "shield";
      return "metal_armor";
    }

    if (type === "ammo") return "ammo";
    return "general";
  }

  _getValidMaterialsForItem(item) {
    if (!item) return { base: CRAFT_MATERIAL_RULES.base };
    const itemCat = this._getItemMaterialCategory(item);
    const valid = {};

    for (const [key, rule] of Object.entries(CRAFT_MATERIAL_RULES)) {
      if (rule.allowed.includes(itemCat) || rule.allowed.includes("general") || key === "base") {
        valid[key] = rule;
      }
    }
    return valid;
  }

  _getCraftInventorySnapshot() {
    return this.actor.items.contents
      .filter(i => (i.system?.quantity ?? 1) > 0 && !i.flags?.[MODULE_ID]?.isCraftingProjectItem)
      .map(i => ({ id: i.id, name: i.name || "", qty: Number(i.system?.quantity ?? 1) }));
  }

  _calculateRequiredIngredients(baseItem, chosenMaterialKey, isMasterwork = true, invSnapshot = null) {
    const inventory = invSnapshot || this._getCraftInventorySnapshot();

    // 1. Check Custom Recipe or GM Blueprint Override FIRST!
    const override = findRecipeOverride(baseItem);
    if (override?.ingredients?.length) {
      const resolved = override.ingredients.map(ing => {
        const pat = buildRegexFromKeywords(ing.keywords, ing.label);
        const matchingItems = inventory.filter(invItem => pat.test(invItem.name));
        const totalAvailable = matchingItems.reduce((acc, it) => acc + it.qty, 0);
        const qty = Math.max(1, Number(ing.qty || 1));
        return {
          label: String(ing.label || "Material").replace(/^\d+\s*[x×]\s*/i, ""),
          pattern: pat,
          qty,
          unitWeight: Number(ing.unitWeight || 0.5),
          available: totalAvailable,
          satisfied: totalAvailable >= qty,
          matchingItemIds: matchingItems.map(m => m.id)
        };
      });
      return { list: resolved, allSatisfied: resolved.every(r => r.satisfied) };
    }

    if (baseItem.isRefiningRecipe) {
      const matchingItems = inventory.filter(invItem => baseItem.rawPattern.test(invItem.name));
      const totalAvailable = matchingItems.reduce((acc, it) => acc + it.qty, 0);
      const cleanLabel = String(baseItem.rawLabel || "").replace(/^\d+\s*[x×]\s*/i, "");
      return {
        list: [{ label: cleanLabel, qty: baseItem.rawQty, unitWeight: baseItem.weight || 2.0, available: totalAvailable, satisfied: totalAvailable >= baseItem.rawQty, matchingItemIds: matchingItems.map(m => m.id) }],
        allSatisfied: totalAvailable >= baseItem.rawQty
      };
    }

    if (baseItem.isWondrousCrossover || isMagicOrWondrousItem(baseItem)) {
      return this._calculateWondrousIngredients(baseItem, inventory);
    }

    if (baseItem.isHearthRecipe) {
      return this._resolveIngredientRequirements(baseItem.hearthIngredients || [], inventory);
    }

    if (baseItem.isToolBlueprint) {
      const resolved = (baseItem.toolIngredients || []).map(req => {
        const matchingItems = inventory.filter(invItem => req.pattern.test(invItem.name));
        const totalAvailable = matchingItems.reduce((acc, it) => acc + it.qty, 0);
        return {
          ...req,
          available: totalAvailable,
          satisfied: totalAvailable >= req.qty,
          matchingItemIds: matchingItems.map(m => m.id)
        };
      });
      return {
        list: resolved,
        allSatisfied: resolved.every(r => r.satisfied)
      };
    }

    const type = baseItem.type;
    const subType = (baseItem.system?.subType || baseItem.system?.weaponSubtype || "").toLowerCase();
    const name = String(baseItem.name || "").toLowerCase();
    const priceGp = getItemPrice(baseItem) || 10;
    const effectiveMw = this._supportsMasterwork(baseItem) && isMasterwork;
    const ingredients = [];

    const matRule = CRAFT_MATERIAL_RULES[chosenMaterialKey] || CRAFT_MATERIAL_RULES.base;
    const isSpecialMat = chosenMaterialKey !== "base" && chosenMaterialKey !== "steel";
    const metrics = this._computeItemCraftMetrics(baseItem);

    const getMetalName = () => effectiveMw ? (isSpecialMat ? matRule.refinedUnit : "Refined Steel Ingot") : (isSpecialMat ? matRule.rawUnit : "Steel Ingot");
    const getWoodName = () => effectiveMw ? (isSpecialMat ? matRule.refinedUnit : "Refined Crafting Timber") : (isSpecialMat ? matRule.rawUnit : "Crafting Timber / Wood");
    const getLeatherName = () => effectiveMw ? (isSpecialMat ? matRule.refinedUnit : "Refined Treated Leather") : (isSpecialMat ? matRule.rawUnit : "Treated Leather");

    const getMetalPat = () => effectiveMw
      ? (isSpecialMat ? new RegExp(`refined.*${matRule.name}`, "i") : /refined.*(steel|iron|metal|bar|ingot|plate)/i)
      : (isSpecialMat ? new RegExp(matRule.name, "i") : /(steel|iron|metal|bar|ingot|plate)/i);

    const getWoodPat = () => effectiveMw
      ? (isSpecialMat ? new RegExp(`refined.*${matRule.name}`, "i") : /refined.*(wood|timber|lumber|haft|stave)/i)
      : (isSpecialMat ? new RegExp(matRule.name, "i") : /(wood|timber|lumber|haft|stave)/i);

    const getLeatherPat = () => effectiveMw
      ? (isSpecialMat ? new RegExp(`refined.*${matRule.name}`, "i") : /refined.*(leather|hide|pelt|skin)/i)
      : (isSpecialMat ? new RegExp(matRule.name, "i") : /(leather|hide|pelt|skin)/i);

    const exoticExtra = metrics.isExotic ? 1 : 0;

    // 2. Check Poisoncraft, Alchemical, Consumable, Splash Weapons, Scrolls & Wands BEFORE generic metal weapon rules!
    if (isBroadPoisonItem(baseItem) && getWorkshopGmConfig().enableMasterVenomcraft !== false) {
      const vTier = VENOMCRAFT_TIERS[this.venomTier] || VENOMCRAFT_TIERS.standard;
      const baseVenom = getPreciseAlchemicalIngredients(baseItem, { tierKey: "standard", infusionKeys: [], priceGp });
      ingredients.push(...baseVenom);
      if (vTier.catalyst) ingredients.push({ ...vTier.catalyst });
    } else if (this._isConsumableOrAlchemicalItem(baseItem)) {
      if (subType === "scroll" || /\b(scroll|parchment|vellum|paper|book|tome|journal|map|ink|quill)\b/i.test(name)) {
        ingredients.push({ label: "Fine Parchment / Vellum", pattern: /(parchment|vellum|paper|scroll\s*stock)/i, unitWeight: 0.1, qty: 1 });
        ingredients.push({ label: "Arcane / Scribe's Ink", pattern: /(ink|pigment|dye|quill|lampblack|reagent)/i, unitWeight: 0.1, qty: 1 });
      } else if (/\b(ration|food|bread|cheese|meal|feast|biscuit|stew|soup)\b/i.test(name) || subType === "food") {
        ingredients.push({ label: "Culinary Provisions / Herbs", pattern: /(herb|spice|grain|honey|malt|food|salt|sugar|reagent)/i, unitWeight: 0.5, qty: 1 });
      } else {
        const useTier = this._isAlchemyEnhancementTarget(baseItem) ? (this.alchemyTier || "standard") : "standard";
        const useInf = this._isAlchemyEnhancementTarget(baseItem) ? Array.from(this.alchemyInfusions || []) : [];
        const preciseAlch = getPreciseAlchemicalIngredients(baseItem, { tierKey: useTier, infusionKeys: useInf, priceGp });
        ingredients.push(...preciseAlch);
      }
    } else if (/\b(wand|staff|rod|scepter)\b/i.test(name) && !/\bquarterstaff\b/i.test(name)) {
      ingredients.push({ label: "Carved Wood / Darkwood Core", pattern: /(darkwood|wood|timber|lumber|metal|ingot)/i, unitWeight: 1.0, qty: 1 });
      ingredients.push({ label: "Focus Crystal / Gem", pattern: /(crystal|quartz|gem|ruby|sapphire|emerald|diamond|opal|pearl)/i, unitWeight: 0.2, qty: 1 });
    } else if (type === "weapon" && subType !== "ranged" && !/\b(bow|crossbow|pistol|musket)\b/i.test(name)) {
      const isWoodWeapon = /\b(club|greatclub|quarterstaff|staff|bo staff|nunchaku)\b/i.test(name);

      if (isWoodWeapon) {
        ingredients.push({ label: getWoodName(), pattern: getWoodPat(), unitWeight: 3.0, qty: (subType === "2h" ? 3 : 2) + exoticExtra });
      } else {
        if (subType === "light" || /\b(dagger|knife|kukri|kama)\b/i.test(name)) {
          ingredients.push({ label: getMetalName(), pattern: getMetalPat(), unitWeight: 2.0, qty: 1 + exoticExtra });
          ingredients.push({ label: getLeatherName(), pattern: getLeatherPat(), unitWeight: 1.5, qty: 1 });
        } else if (subType === "1h" || !subType.includes("2h")) {
          ingredients.push({ label: getMetalName(), pattern: getMetalPat(), unitWeight: 2.0, qty: 2 + exoticExtra });
          ingredients.push({ label: getWoodName(), pattern: getWoodPat(), unitWeight: 3.0, qty: 1 });
        } else {
          ingredients.push({ label: getMetalName(), pattern: getMetalPat(), unitWeight: 2.0, qty: 4 + exoticExtra });
          ingredients.push({ label: getWoodName(), pattern: getWoodPat(), unitWeight: 3.0, qty: 2 });
        }
      }
    } else if (type === "weapon" && /\b(bow|crossbow)\b/i.test(name)) {
      if (/\bcrossbow\b/i.test(name)) {
        ingredients.push({ label: getWoodName(), pattern: getWoodPat(), unitWeight: 3.0, qty: 3 + exoticExtra });
        ingredients.push({ label: "Mechanical Components", pattern: /(mechanism|fittings|lock|gear|scrap|spring|metal)/i, unitWeight: 1.0, qty: 1 });
      } else {
        ingredients.push({ label: getWoodName(), pattern: getWoodPat(), unitWeight: 3.0, qty: 2 + exoticExtra });
        ingredients.push({ label: "Mechanical Components / String", pattern: /(string|cord|sinew|wire|mechanism)/i, unitWeight: 0.5, qty: 1 });
      }
    } else if (type === "weapon" && /\b(pistol|musket|rifle|blunderbuss)\b/i.test(name)) {
      ingredients.push({ label: getMetalName(), pattern: getMetalPat(), unitWeight: 2.0, qty: 3 + exoticExtra });
      ingredients.push({ label: "Mechanical Components", pattern: /(mechanism|fittings|lock|gear|scrap|spring)/i, unitWeight: 1.0, qty: 1 });
      ingredients.push({ label: getWoodName(), pattern: getWoodPat(), unitWeight: 3.0, qty: 1 });
    } else if (type === "armor" || type === "shield" || baseItem.system?.armor !== undefined) {
      if (subType === "light" || /\b(leather|padded|hide|quilted)\b/i.test(name)) {
        ingredients.push({ label: getLeatherName(), pattern: getLeatherPat(), unitWeight: 1.5, qty: 3 });
      } else if (subType === "medium") {
        ingredients.push({ label: getMetalName(), pattern: getMetalPat(), unitWeight: 2.0, qty: 4 });
        ingredients.push({ label: getLeatherName(), pattern: getLeatherPat(), unitWeight: 1.5, qty: 2 });
      } else if (subType === "heavy") {
        ingredients.push({ label: getMetalName(), pattern: getMetalPat(), unitWeight: 2.0, qty: 6 });
        ingredients.push({ label: getLeatherName(), pattern: getLeatherPat(), unitWeight: 1.5, qty: 3 });
      } else {
        ingredients.push({ label: getMetalName(), pattern: getMetalPat(), unitWeight: 2.0, qty: 2 });
        ingredients.push({ label: getLeatherName(), pattern: getLeatherPat(), unitWeight: 1.5, qty: 1 });
      }
    } else if (type === "ammo") {
      ingredients.push({ label: "Crafting Timber / Metal", pattern: /(wood|timber|steel|iron|lead|metal)/i, unitWeight: 1.0, qty: 1 });
      ingredients.push({ label: "Mechanical Components / Fletchings", pattern: /(feather|fletching|powder|casing|mechanism|scrap)/i, unitWeight: 0.5, qty: 1 });
    } else if (/\b(ring|amulet|necklace|crown|circlet|gem|jewel|brooch|lens|spyglass|mirror)\b/i.test(name)) {
      ingredients.push({ label: "Precious Metal / Ingot", pattern: /(gold|silver|platinum|mithral|steel|iron|metal|ingot)/i, unitWeight: 0.5, qty: 1 });
      ingredients.push({ label: "Gem / Crystal / Glass", pattern: /(gem|ruby|sapphire|emerald|diamond|quartz|crystal|glass|lens)/i, unitWeight: 0.2, qty: 1 });
    } else if (/\b(cloak|robe|outfit|tunic|hat|scarf|blanket|tent|silk|cloth|linen|cape|mantle|vest|shirt)\b/i.test(name)) {
      ingredients.push({ label: "Fine Cloth / Silk / Thread", pattern: /(cloth|silk|linen|wool|velvet|canvas|thread|fabric)/i, unitWeight: 0.5, qty: 2 });
    } else if (/\b(boot|shoe|slipper|glove|belt|backpack|pouch|satchel|bag|saddle|harness|scabbard|waterskin|quiver)\b/i.test(name)) {
      ingredients.push({ label: "Treated Leather / Hide", pattern: /(leather|hide|pelt|skin)/i, unitWeight: 1.0, qty: 2 });
    } else {
      ingredients.push({ label: "Alchemical Reagents / Trade Stock", pattern: /(reagent|extract|salt|herb|wood|timber|leather|cloth|metal|ingot)/i, unitWeight: 0.5, qty: 1 });
    }

    const resolvedIngredients = ingredients.map(req => {
      const matchingItems = inventory.filter(invItem => req.pattern.test(invItem.name));
      const totalAvailable = matchingItems.reduce((acc, it) => acc + it.qty, 0);
      return {
        ...req,
        available: totalAvailable,
        satisfied: totalAvailable >= req.qty,
        matchingItemIds: matchingItems.map(m => m.id)
      };
    });

    const allSatisfied = resolvedIngredients.every(r => r.satisfied);
    return { list: resolvedIngredients, allSatisfied };
  }

  _calculateMagicReagents(totalEquivalentBonus, selectedPropsSet, existingItem = null) {
    const reagents = [];
    const inventory = this.actor.items.contents;

    const oldBonus = existingItem ? Math.max(0, Math.floor((existingItem.system?.enh || 0) / 10)) : 0;
    const netBonus = Math.max(1, totalEquivalentBonus - oldBonus);
    const residueNeeded = netBonus * 4;

    reagents.push({
      label: `${residueNeeded}x Arcane Residue (4 per net tier)`,
      pattern: /(arcane residue|enchanting dust|arcane dust)/i,
      unitWeight: 0.1,
      qty: residueNeeded
    });

    const customProps = getSafeSetting("customProperties", {});
    const propRegistry = { ...WEAPON_ENCHANTMENTS, ...ARMOR_ENCHANTMENTS, ...customProps };

    for (const pKey of selectedPropsSet) {
      const prop = propRegistry[pKey];
      if (prop && prop.catalystName) {
        const pat = prop.catalystPattern instanceof RegExp
          ? prop.catalystPattern
          : new RegExp(prop.catalystPattern || prop.catalystName, "i");
        reagents.push({
          label: `1x ${prop.catalystName}`,
          pattern: pat,
          unitWeight: 0.2,
          qty: 1
        });
      }
    }

    const resolved = reagents.map(req => {
      const matchingItems = inventory.filter(invItem =>
        req.pattern.test(invItem.name) && (invItem.system?.quantity ?? 1) > 0 && !invItem.flags?.[MODULE_ID]?.isCraftingProjectItem
      );
      const totalAvailable = matchingItems.reduce((acc, it) => acc + (it.system?.quantity ?? 1), 0);
      return {
        ...req,
        available: totalAvailable,
        satisfied: totalAvailable >= req.qty,
        matchingItemIds: matchingItems.map(m => m.id)
      };
    });

    const allSatisfied = resolved.every(r => r.satisfied);
    return { list: resolved, allSatisfied, residueNeeded };
  }

  async _loadCompendiumItemsForDiscipline(disciplineType, actorRank = 0) {
    const gmConfig = getWorkshopGmConfig();
    const allowWondrousCrossover = gmConfig.enableWondrousCrafting !== false
      && disciplineType !== "general"
      && actorRank >= (gmConfig.wondrousCrossoverMinRank ?? 50);

    const savedPacksMap = getSafeSetting("craftCompendiums", {});
    const defaultPacks = SMART_DISCIPLINE_CATEGORIES[disciplineType]?.packs || [];
    const packKeys = savedPacksMap[disciplineType]?.length
      ? savedPacksMap[disciplineType]
      : (allowWondrousCrossover ? Array.from(new Set([...defaultPacks, "pf1.items"])) : defaultPacks);

    const targetPacks = CompendiumCache.resolvePacks(packKeys, (p) => {
      if (!allowWondrousCrossover && ["weapon", "bow", "firearm"].includes(disciplineType)) {
        return p.collection.includes("weapon") || p.metadata.label.toLowerCase().includes("weapon");
      }
      if (!allowWondrousCrossover && disciplineType === "armor") {
        return p.collection.includes("armor") || p.metadata.label.toLowerCase().includes("armor");
      }
      const hay = `${p.collection} ${p.metadata.label}`.toLowerCase();
      return /(weapon|armor|shield|equipment|item|consumable|loot|gear|alchemy|poison|ammo|magic|wondrous)/i.test(hay)
        && !/(race|feat|spell|class|buff|template|trait|skill|monster)/i.test(hay);
    });

    return CompendiumCache.getFilteredItems(
      `workshop:${disciplineType}:${allowWondrousCrossover ? "w1" : "w0"}`,
      targetPacks,
      (entry) => {
        const override = findRecipeOverride(entry);
        if (override?.disciplines?.length) {
          return override.disciplines.includes("general") || override.disciplines.includes(disciplineType);
        }
        if (isMagicOrWondrousItem(entry)) {
          return allowWondrousCrossover && doesWondrousFitCraftDiscipline(entry, disciplineType);
        }
        return this._filterItemByDiscipline(entry, disciplineType);
      },
      (entry) => {
        const override = findRecipeOverride(entry);
        if (override) {
          entry.computedDc = Number(override.dc || 150);
          entry._priceGp = Number(override.basePrice ?? getItemPrice(entry));
          entry.hasRecipeOverride = true;
          entry.isWondrousCrossover = Boolean(override.isWondrous);
          return entry;
        }
        if (isMagicOrWondrousItem(entry)) {
          const wm = this._computeWondrousMetrics(entry);
          entry.isWondrousCrossover = true;
          entry.computedDc = wm.dc;
          entry.wondrousCl = wm.cl;
          entry.wondrousCategory = wm.category;
        } else {
          entry.isWondrousCrossover = false;
          entry.computedDc = this._computeItemCraftMetrics(entry).dc;
        }
        return entry;
      }
    );
  }

  _filterItemByDiscipline(item, disciplineType) {
    const type = item.type;
    if (!CRAFTABLE_ITEM_TYPES.has(type)) return false;
    const gmConfig = getWorkshopGmConfig();
    const strict = gmConfig.strictCraftExclusivity !== false;
    const subType = (item.system?.subType || item.system?.weaponSubtype || "").toLowerCase();
    const eqType = (item.system?.equipmentType || "").toLowerCase();
    const slot = (item.system?.slot || "").toLowerCase();
    const wpnGroup = toArray(item.system?.weaponGroups).map(g => String(g).toLowerCase());
    const name = item.name.toLowerCase();

    const isBow = wpnGroup.includes("bows") || wpnGroup.includes("crossbows") || /\b(bow|longbow|shortbow|crossbow|arbalest|sling)\b/i.test(name);
    const isFirearm = wpnGroup.includes("firearms") || /\b(pistol|musket|rifle|culverin|blunderbuss|firearm|pepperbox|dragon pistol)\b/i.test(name);
    const isWoodWeapon = /\b(club|greatclub|quarterstaff|staff|bo staff|nunchaku|blowgun|boomerang|javelin|spear|longspear|shortspear|trident|lance|whip|net|bola)\b/i.test(name);
    const isArmorOrShield = type === "armor" || type === "shield" || ["armor", "shield"].includes(eqType) || ["armor", "shield"].includes(subType) || item.system?.armor !== undefined;
    const isLeatherOrClothArmor = /\b(leather|padded|hide|quilted|silken|haramaki|lamellar\s*\(leather|studded|fur|cloth)\b/i.test(name);
    const isWoodShield = /\b(wooden|darkwood|wicker|reed)\b/i.test(name);
    const isPoisonRelated = isBroadPoisonItem(item);
    const isIronHardware = /\b(anvil|chain|crowbar|piton|spike|manacle|shackle|grappling|hook|horseshoe|iron\s*pot|iron\s*spike|iron\s*vial|iron\s*flask|hammer|tongs|lock|caltrop|bell|kettle|pot|skillet|shovel|pick|spade|saw|chisel|file|wire|needle|buckle|lantern|cage|crampon|drill|pliers|hinge|nail|brazier|grate|anchor)/i.test(name);

    if (disciplineType === "weapon") {
      if (isIronHardware && type !== "armor" && type !== "shield") return true;
      if (type !== "weapon" || subType === "ammo") return false;
      if (isBow || isFirearm) return false;
      if (this._isConsumableOrAlchemicalItem(item)) return false;
      if (strict && isWoodWeapon) return false;
      return true;
    }

    if (disciplineType === "bow") {
      if (type === "weapon" && isBow) return true;
      if (type === "ammo" && /\b(arrow|arrows|bolt|bolts|quarrel|sling\s*bullet|pellet|quiver)\b/i.test(name)) return true;
      if (/\b(quiver|bowstring|fletch|bracer.*archer)\b/i.test(name)) return true;
      return false;
    }

    if (disciplineType === "armor") {
      if (isIronHardware && type !== "weapon") return true;
      if (!isArmorOrShield) return false;
      // Exclusive Armorsmith = Metal Armor & Metal Shields + Iron Hardware (Leather/Cloth armor belongs to Leatherworker; Wood shields to Carpenter)
      if (strict && (isLeatherOrClothArmor || isWoodShield)) return false;
      return true;
    }

    if (disciplineType === "firearm") {
      if (type === "weapon" && isFirearm) return true;
      if (type === "ammo" && /\b(bullet|bullets|cartridge|cartridges|powder|pellet|shot|paper\s*cartridge)\b/i.test(name)) return true;
      if (/\b(gunsmith|powder\s*horn|powder\s*keg|bayonet|ramrod|bandolier)\b/i.test(name)) return true;
      return false;
    }

    if (disciplineType === "alchemy") {
      if (strict && subType === "poison") return false;
      if (subType === "potion" || eqType === "alchemical" || subType === "alchemical") return true;
      if (/\b(alchem|acid|tanglefoot|smokestick|sunrod|thunderstone|tindertwig|antitoxin|antiplague|elixir|tonic|salve|oil|unguent|balm|draught|brew|ale|wine|mead|absinthe|spirits|flask|vial|incense|perfume|soothe|smelling\s*salt|bloodblock|weapon\s*blanch|holy\s*water|unholy\s*water|liquid\s*ice|alkali)\b/i.test(name)) return true;
      return false;
    }

    if (disciplineType === "poison") {
      // Broadened Poison & Venomcraft: ANYTHING even vaguely poison/toxin/venom/antidote/blight/drug/caustic related!
      return isPoisonRelated;
    }

    if (disciplineType === "calligraphy") {
      if (subType === "scroll") return true;
      if (/\b(scroll|book|tome|journal|diary|ledger|manual|grimoire|spellbook|map|atlas|chart|ink|pen|quill|paper|parchment|vellum|glyph|rune|sigil|seal|wax|case.*scroll|case.*map|pigment|chalk|tattoo)\b/i.test(name)) return true;
      return false;
    }

    if (disciplineType === "leather") {
      if (isArmorOrShield && (isLeatherOrClothArmor || subType === "light")) return true;
      if (["feet", "hands", "belt", "wrists"].includes(slot) && !/\b(bracers of armor|bracers of archery|steel gauntlet)\b/i.test(name)) return true;
      if (/\b(leather|hide|fur|pelt|boot|boots|shoe|shoes|slipper|sandal|moccasin|belt|glove|gauntlet|bracer|backpack|pouch|satchel|bag|sack|saddle|bridle|harness|whip|sling|scabbard|sheath|holster|bandolier|waterskin|wineskin|pack|cloak.*fur|apron)\b/i.test(name)) return true;
      return false;
    }

    if (disciplineType === "clothing") {
      if (["body", "chest", "shoulders", "head"].includes(slot) && !isArmorOrShield && !/\b(helm|crown|circlet|diadem)\b/i.test(name)) return true;
      if (/\b(outfit|robe|cloak|cape|mantle|tunic|vest|coat|jacket|shirt|trouser|pants|dress|gown|hat|hood|cap|helm.*cloth|scarf|sash|tabard|banner|flag|blanket|bedroll|tent|hammock|rope|net|sail|silk|cloth|linen|wool|velvet|canvas|thread|yarn|ribbon|veil|mask|gloves.*cloth|bandana|cushion|carpet|rug|tapestry)\b/i.test(name)) return true;
      return false;
    }

    if (disciplineType === "carpentry") {
      if (["wand", "staff", "rod"].includes(subType)) return true;
      if (type === "weapon" && isWoodWeapon) return true;
      if (isArmorOrShield && isWoodShield) return true;
      if (type === "container" && /\b(chest|barrel|crate|box|case|cask|keg|coffer|trunk|basket|cage|bucket)\b/i.test(name)) return true;
      if (/\b(wood|timber|plank|club|quarterstaff|staff|wand|rod|scepter|broom|focus|totem|spear|javelin|pole|ladder|torch|wagon|cart|carriage|sled|sleigh|boat|skiff|raft|canoe|oar|paddle|chest|barrel|cask|keg|crate|bucket|basket|table|chair|bed|crutch|peg|stake|mallet|lute|harp|flute|drum|violin|fiddle|horn|instrument|abacus|carpenter)\b/i.test(name)) return true;
      return false;
    }

    if (disciplineType === "jewelry") {
      if (["ring", "neck", "headband", "eyes"].includes(slot)) return true;
      if (/\b(ring|amulet|necklace|pendant|brooch|locket|crown|tiara|circlet|diadem|headband|earring|bracelet|anklet|torc|medallion|charm|talisman|gem|jewel|ruby|sapphire|emerald|diamond|pearl|opal|gold|silver|platinum|holy\s*symbol|spyglass|magnifying|lens|mirror|glass|crystal|decanter|hourglass|compass|astrolabe|clockwork|watch|pocket|spectacles|goggles|monocle|prism|chalice|goblet)\b/i.test(name)) return true;
      return false;
    }

    if (disciplineType === "traps" || disciplineType === "siege") {
      if (wpnGroup.includes("siege")) return true;
      if (/\b(trap|snare|caltrop|ballista|catapult|trebuchet|ram|cannon|bombard|mangonel|siege|pulley|block\s*and\s*tackle|winch|climbing|miner|mason|gear|spring|wire|fuse|explosive|bomb|mine|thieves.*tool|lockpick)\b/i.test(name)) return true;
      return false;
    }

    if (disciplineType === "scribe") {
      // Pottery, Sculpture & Ceramics (Paper/Scrolls/Books are exclusively owned by Calligraphy when strict!)
      if (!strict && subType === "scroll") return true;
      if (/\b(pot|jug|mug|pitcher|bowl|plate|cup|urn|vase|jar|amphora|ceramic|clay|porcelain|earthenware|statue|figurine|idol|censer|canopic|sculpture|marble|stone\s*tablet|paint|brush|canvas|easel)\b/i.test(name)) return true;
      return false;
    }

    if (disciplineType === "cooking") {
      if (subType === "food" || eqType === "food") return true;
      if (/\b(ration|food|bread|cheese|meat|jerky|fruit|spice|salt|sugar|honey|tea|coffee|meal|feast|biscuit|pie|cake|stew|soup|cook|pan|skillet|utensil|mess\s*kit|fish|tackle|bait|healer|bandage|soap|candle)\b/i.test(name)) return true;
      return false;
    }

    return true;
  }

  _getRepairRequirements(item) {
    if (!item) return { dc: 150, ingredients: [], allSatisfied: true };

    const metrics = this._computeItemCraftMetrics(item);
    let repairDc = metrics.dc;

    const enh = item.system?.enh || 0;
    const tier = Math.max(0, Math.floor(enh / 10));
    if (tier > 0) {
      const gmConfig = getSafeSetting("workshopGmConfig", {});
      const magicBaseDc = gmConfig.magicBaseDc ?? 220;
      const magicLinear = gmConfig.magicLinear ?? 15;
      const magicQuad = gmConfig.magicQuad ?? 5;
      const magicDc = magicBaseDc + (magicLinear * tier) + (magicQuad * Math.pow(tier, 2));
      repairDc = Math.max(repairDc, magicDc);
    }

    if (this.waiveRepairMaterials) {
      return { dc: repairDc, ingredients: [], allSatisfied: true };
    }

    const baseIngredients = this._calculateRequiredIngredients(item, "base", false);
    const halvedIngredients = baseIngredients.list.map(ing => ({
      ...ing,
      qty: Math.max(1, Math.floor(ing.qty * 0.5)),
      satisfied: ing.available >= Math.max(1, Math.floor(ing.qty * 0.5))
    }));

    if (tier > 0) {
      const halfResidue = Math.max(1, tier * 2);
      const inventory = this.actor.items.contents;
      const matchingResidue = inventory.filter(i => /(arcane residue|enchanting dust|arcane dust)/i.test(i.name) && !i.flags?.[MODULE_ID]?.isCraftingProjectItem);
      const totalResidue = matchingResidue.reduce((a, b) => a + (b.system?.quantity ?? 1), 0);
      halvedIngredients.push({
        label: `${halfResidue}x Arcane Residue (Half Enchantment Binder)`,
        qty: halfResidue,
        available: totalResidue,
        satisfied: totalResidue >= halfResidue,
        matchingItemIds: matchingResidue.map(m => m.id)
      });
    }

    const allSatisfied = halvedIngredients.every(i => i.satisfied);
    return { dc: repairDc, ingredients: halvedIngredients, allSatisfied };
  }

  async _prepareContext() {
    const rawProjects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
    const disciplines = this._getAvailableCraftDisciplines();
    if (!this.selectedDiscipline && disciplines.length > 0) {
      this.selectedDiscipline = disciplines[0].key;
    } else if (this.selectedDiscipline && !disciplines.some(d => d.key === this.selectedDiscipline)) {
      const match = disciplines.find(d => d.subKey === this.selectedDiscipline || d.type === this.selectedDiscipline);
      this.selectedDiscipline = match ? match.key : (disciplines[0]?.key || "general");
    }
    const currentDiscipline = disciplines.find(d => d.key === this.selectedDiscipline) || disciplines[0];

    const gmConfig = getWorkshopGmConfig();
    const magicPrereqs = this._checkMagicCraftPrerequisites();
    const limitBreakInfo = this._getLimitBreakAvailability();
    const spellcraftSkill = this._getSpellcraftSkill();
    const alchemySkillEarly = this._getTradeSkillMetrics("alchemy");
    const calligraphySkillEarly = this._getTradeSkillMetrics("calligraphy");
    const wandSkillEarly = this._getTradeSkillMetrics("carpentry");
    const abilityAll = evaluateActorCraftingAbilities(this.actor, "general", true);

    const tabAccess = this._computeWorkshopTabAccess({
      disciplines,
      spellcraftSkill,
      alchemySkill: alchemySkillEarly,
      calligraphySkill: calligraphySkillEarly,
      wandSkill: wandSkillEarly,
      abilityAll,
      gmConfig
    });

    // If skill-gating is active for a player and current tab isn't unlocked, auto-route to the first unlocked tab!
    if (tabAccess.enforceGating && !tabAccess.canSee(this.activeTab)) {
      const fallbackOrder = ["bench", ...tabAccess.arcaneTabs, ...tabAccess.repairTabs, "active"];
      this.activeTab = fallbackOrder.find(t => tabAccess.canSee(t)) || "active";
    }
    if (tabAccess.arcaneTabs.length > 0 && !tabAccess.arcaneTabs.includes(this.lastArcaneTab)) {
      this.lastArcaneTab = tabAccess.arcaneTabs[0];
    }
    if (tabAccess.repairTabs.length > 0 && !tabAccess.repairTabs.includes(this.lastRepairTab)) {
      this.lastRepairTab = tabAccess.repairTabs[0];
    }

    const buffTrade = this.activeTab === "potions"
      ? "alchemy"
      : this.activeTab === "scrolls"
        ? "calligraphy"
        : this.activeTab === "wands"
          ? "carpentry"
          : (this.activeTab === "magic" || this.activeTab === "wondrous")
            ? "magic"
            : currentDiscipline.type;
    const buffInfo = this._getActorBuffModifiers(buffTrade);
    const suppliesGrid = this._getInventorySuppliesGrid();
    const requireTradeTools = getSafeSetting("requireTradeTools", true) !== false;
    const requiredToolTier = this._getRequiredToolTierForRecipe(this.selectedBaseItem, this.isMasterwork);
    const toolTradeTarget = this.selectedBaseItem?.isToolBlueprint
      ? (this.selectedBaseItem.toolTradeKey === "magic" ? currentDiscipline.type : this.selectedBaseItem.toolTradeKey)
      : currentDiscipline.type;
    const toolInfo = evaluateActorTradeTool(this.actor, toolTradeTarget, requiredToolTier);
    const stationInfo = checkCraftingStationProximity(this.actor, currentDiscipline.type);
    const magicStationInfo = checkCraftingStationProximity(this.actor, "magic");

    const magicBaseDc = gmConfig.magicBaseDc ?? 220;
    const magicLinear = gmConfig.magicLinear ?? 15;
    const magicQuad = gmConfig.magicQuad ?? 5;
    const rushedPenalty = gmConfig.magicRushedDc ?? 50;

    const enable1Hour = gmConfig.enable1HourShift !== false;
    const enable4Hour = gmConfig.enable4HourShift !== false;
    const enable8Hour = gmConfig.enable8HourShift !== false;
    const enableWeekly = gmConfig.enableWeeklyShift !== false;

    let combinedItems = [];
    if (this.activeTab === "bench") {
      this.compendiumItems = await this._loadCompendiumItemsForDiscipline(currentDiscipline.type, currentDiscipline.rank);

      const availableTools = buildToolBlueprintsForDiscipline(currentDiscipline.type, currentDiscipline.rank);
      const customStore = getCustomWorkshopRecipes();
      const availableCustomRecipes = (customStore.custom || [])
        .filter(r => currentDiscipline.type === "general" || (r.disciplines || []).includes("general") || (r.disciplines || []).includes(currentDiscipline.type))
        .map(r => ({
          ...r,
          _id: r.id,
          name: r.name,
          _searchName: `${r.name} custom recipe`.toLowerCase(),
          _priceGp: Number(r.basePrice || 0),
          img: r.img || "icons/svg/item-bag.svg",
          isCustomRecipe: true,
          isWondrousCrossover: Boolean(r.isWondrous),
          computedDc: Number(r.dc || 150),
          targetPrice: Number(r.basePrice || 0),
          weight: Number(r.weight || 1),
          type: r.itemType || "loot",
          system: { price: { base: Number(r.basePrice || 0), unit: "gp" }, weight: { value: Number(r.weight || 1) }, subType: r.subType || "gear", description: { value: r.description || "" } }
        }));

      const availableRefining = REFINING_RECIPES.filter(r => currentDiscipline.rank >= r.minRanks).map(r => ({
        _id: r.id,
        name: `${r.name} (Refining)`,
        _searchName: `${r.name} (refining)`.toLowerCase(),
        _priceGp: r.targetPrice,
        img: r.img,
        isRefiningRecipe: true,
        rawLabel: r.rawLabel,
        rawPattern: r.rawPattern,
        rawQty: r.rawQty,
        dc: r.dc,
        computedDc: r.dc,
        targetPrice: r.targetPrice,
        weight: r.weight,
        system: { price: { base: r.targetPrice, unit: "gp" }, weight: { value: r.weight } }
      }));

      const availableHearth = (currentDiscipline.type === "cooking" || currentDiscipline.type === "general")
        ? HEARTH_BUFF_MEAL_RECIPES.map(h => ({
            _id: h.id,
            name: h.name,
            _searchName: `${h.name} meal food buff hearth`.toLowerCase(),
            _priceGp: h.targetPrice,
            img: h.img,
            isHearthRecipe: true,
            hearthDesc: h.desc,
            hearthIngredients: h.ingredients,
            dc: h.dc,
            computedDc: h.dc,
            targetPrice: h.targetPrice,
            weight: h.weight,
            type: "consumable",
            system: { subType: "food", price: { base: h.targetPrice, unit: "gp" }, weight: { value: h.weight } }
          }))
        : [];

      combinedItems = [...availableCustomRecipes, ...availableHearth, ...availableTools, ...availableRefining, ...this.compendiumItems];
    }
    this.combinedItems = combinedItems;

    const allowedWondrousCats = getRelevantWondrousCategoryIdsForActor(this.actor, disciplines, spellcraftSkill?.rank || 0);
    const enforceWondrousFilter = gmConfig.gateWorkshopTabsBySkill !== false && !game.user.isGM;
    const visibleWondrousCategories = enforceWondrousFilter
      ? WONDROUS_MEANINGFUL_CATEGORIES.filter(c => (c.id === "all" && allowedWondrousCats.size > 0) || allowedWondrousCats.has(c.id))
      : WONDROUS_MEANINGFUL_CATEGORIES;
    if (enforceWondrousFilter && this.wondrousCategory !== "all" && !allowedWondrousCats.has(this.wondrousCategory)) {
      this.wondrousCategory = "all";
    }
    this._allowedWondrousCats = enforceWondrousFilter ? allowedWondrousCats : null;

    let wondrousItems = [];
    if (this.activeTab === "wondrous") {
      wondrousItems = await this._loadWondrousCompendiumItems();
      if (enforceWondrousFilter) {
        wondrousItems = wondrousItems.filter(i => allowedWondrousCats.has(i.wondrousCategory));
      }
    }
    this.wondrousItems = wondrousItems;

    // Load Spell Catalog for Brew Potions, Calligraphy Scrolls & Wand/Staff tabs
    let spellCatalog = [];
    if (this.activeTab === "potions" || this.activeTab === "scrolls" || this.activeTab === "wands") {
      spellCatalog = await this._loadSpellCatalog();
    }

    const alchemySkill = this._getTradeSkillMetrics("alchemy");
    const calligraphySkill = this._getTradeSkillMetrics("calligraphy");
    const wandSkill = this._getTradeSkillMetrics("carpentry");
    const poisonSkill = this._getTradeSkillMetrics("poison");
    const hasCraftWandFeat = this.actor.items.some(i => /\bcraft\s*(wand|staff|rod)\b/i.test(i.name || ""));
    const wandUnlocked = hasCraftWandFeat || wandSkill.rank >= 30 || spellcraftSkill.rank >= 50;

    let wandPlan = null;
    let wandIngredients = { list: [], allSatisfied: false };
    let wandToolInfo = null;
    let wandStationInfo = null;
    if (this.activeTab === "wands" && this.selectedWandSpell) {
      wandPlan = computeWandOrStaffPlan(this.selectedWandSpell, {
        form: this.wandForm,
        cl: this.wandCl,
        charges: this.wandCharges,
        secondarySpells: this.wandSecondarySpells,
        coreKey: this.wandCore,
        crystalKey: this.wandCrystal,
        baseDc: gmConfig.wondrousBaseDc ?? 150
      });
      wandIngredients = this._resolveIngredientRequirements(wandPlan.ingredients);
      const wToolTier = gmConfig.enforceTieredTools === false ? "standard" : (this.wandForm === "staff" || this.wandCore === "dragonbone" ? "magic" : this.wandCore !== "ash" ? "masterwork" : "standard");
      wandToolInfo = evaluateActorTradeTool(this.actor, "carpentry", wToolTier);
      wandStationInfo = checkCraftingStationProximity(this.actor, "carpentry");
    }
    const maxPotionSpellLevel = Math.max(1, Math.min(6, Number(gmConfig.alchemyMaxPotionSpellLevel ?? 3)));
    const hasBrewPotionFeat = this.actor.items.some(i => /\bbrew\s*potion\b/i.test(i.name || ""));
    const hasScribeScrollFeat = this.actor.items.some(i => /\bscribe\s*scroll\b/i.test(i.name || ""));
    const potionUnlocked = hasBrewPotionFeat || alchemySkill.rank >= 10 || spellcraftSkill.rank >= 10;
    const scrollUnlocked = hasScribeScrollFeat
      || calligraphySkill.rank >= 10
      || (gmConfig.calligraphyControlsScrolls === false && spellcraftSkill.rank >= 10);

    let potionPlan = null;
    let potionIngredients = { list: [], allSatisfied: false };
    let potionToolInfo = null;
    let potionStationInfo = null;
    if (this.activeTab === "potions" && this.selectedPotionSpell) {
      const pTier = gmConfig.enableEnhancedAlchemy !== false ? this.potionTier : "standard";
      const pInf = gmConfig.enableAlchemyInfusions !== false ? Array.from(this.potionInfusions) : [];
      potionPlan = computeBrewPotionPlan(this.selectedPotionSpell, {
        cl: this.potionCl,
        tierKey: pTier,
        infusionKeys: pInf,
        baseDc: gmConfig.wondrousBaseDc ?? 150
      });
      potionIngredients = this._resolveIngredientRequirements(potionPlan.ingredients);
      const pToolTier = gmConfig.enforceTieredTools === false ? "standard" : (potionPlan.tier?.requiredToolTier || "standard");
      potionToolInfo = evaluateActorTradeTool(this.actor, "alchemy", pToolTier);
      potionStationInfo = checkCraftingStationProximity(this.actor, "alchemy");
    }

    let scrollPlan = null;
    let scrollIngredients = { list: [], allSatisfied: false };
    let scrollToolInfo = null;
    let scrollStationInfo = null;
    if (this.activeTab === "scrolls" && this.selectedScrollSpell) {
      const sTier = gmConfig.enableIlluminatedScrolls !== false ? this.scrollTier : "standard";
      const sFl = gmConfig.enableIlluminatedScrolls !== false ? Array.from(this.scrollFlourishes) : [];
      scrollPlan = computeScribeScrollPlan(this.selectedScrollSpell, {
        cl: this.scrollCl,
        tradition: this.scrollTradition,
        tierKey: sTier,
        flourishKeys: sFl,
        baseDc: (gmConfig.wondrousBaseDc ?? 150) - 10
      });
      scrollIngredients = this._resolveIngredientRequirements(scrollPlan.ingredients);
      const sToolTier = gmConfig.enforceTieredTools === false ? "standard" : (scrollPlan.tier?.requiredToolTier || "standard");
      scrollToolInfo = evaluateActorTradeTool(this.actor, "calligraphy", sToolTier);
      scrollStationInfo = checkCraftingStationProximity(this.actor, "calligraphy");
    }

    let wondrousMetrics = null;
    let wondrousIngredients = { list: [], allSatisfied: false };
    let wondrousPrereq = null;
    if (this.selectedWondrousItem) {
      wondrousMetrics = this._computeWondrousMetrics(this.selectedWondrousItem, {
        rushed: this.wondrousRushed,
        missingPrereqs: this.wondrousMissingPrereqs
      });
      wondrousIngredients = this._calculateWondrousIngredients(this.selectedWondrousItem);
      wondrousPrereq = evaluateActorWondrousPrereq(this.actor, this.selectedWondrousItem);
    }

    const validMaterials = this._getValidMaterialsForItem(this.selectedBaseItem);
    if (!validMaterials[this.selectedMaterial]) {
      this.selectedMaterial = "base";
    }

    let ingredientsInfo = { list: [], allSatisfied: false };
    if (this.selectedBaseItem) {
      ingredientsInfo = this._calculateRequiredIngredients(this.selectedBaseItem, this.selectedMaterial, this.isMasterwork);
    }

    const playerInventory = this.actor.items.contents;

    const enchantableInventoryItems = playerInventory.filter(i => {
      const isMasterwork = i.system?.masterwork === true;
      const isEligibleType = ["weapon", "armor", "shield", "equipment"].includes(i.type);
      const isBroken = i.system?.broken === true;
      const curHp = i.system?.hp?.value ?? i.system?.hp?.max ?? 10;
      const maxHp = i.system?.hp?.max ?? curHp;
      const isLowHp = curHp <= 0 || curHp < Math.ceil(maxHp * 0.25);
      return isMasterwork && isEligibleType && !isBroken && !isLowHp && !i.flags?.[MODULE_ID]?.isCraftingProjectItem;
    });

    const repairableInventoryItems = playerInventory.filter(i => {
      const isEligibleType = ["weapon", "armor", "shield", "equipment"].includes(i.type);
      if (!isEligibleType || i.flags?.[MODULE_ID]?.isCraftingProjectItem) return false;
      const isBroken = i.system?.broken === true;
      const curHp = i.system?.hp?.value ?? i.system?.hp?.max ?? 10;
      const maxHp = i.system?.hp?.max ?? curHp;
      const wearMarks = Number(i.flags?.[MODULE_ID]?.gearWear?.marks || 0);
      return isBroken || curHp < maxHp || wearMarks > 0;
    });

    const repairRequirements = this.selectedRepairItem ? this._getRepairRequirements(this.selectedRepairItem) : null;

    const salvageableInventoryItems = playerInventory.filter(i => {
      if (i.flags?.[MODULE_ID]?.isCraftingProjectItem) return false;
      if (i.flags?.[MODULE_ID]?.isArtisanTool) return false;
      if (i.system?.equipped === true) return false;
      const t = String(i.type || "").toLowerCase();
      if (["weapon", "armor", "shield", "equipment"].includes(t)) return true;
      if (t === "consumable" && ["wand", "staff", "rod"].includes(String(i.system?.subType || "").toLowerCase())) return true;
      return false;
    }).sort((a, b) => a.name.localeCompare(b.name));

    if (this.selectedSalvageItem) {
      this.selectedSalvageItem = salvageableInventoryItems.find(i => i.id === this.selectedSalvageItem.id) || null;
    }
    const salvagePreview = this.selectedSalvageItem ? evaluateItemSalvagePreview(this.selectedSalvageItem, gmConfig) : null;

    const reworkableInventoryItems = playerInventory.filter(i => {
      if (i.flags?.[MODULE_ID]?.isCraftingProjectItem) return false;
      if (i.flags?.[MODULE_ID]?.isArtisanTool) return false;
      if (i.system?.equipped === true) return false;
      const t = String(i.type || "").toLowerCase();
      return ["weapon", "armor", "shield", "equipment", "consumable"].includes(t);
    }).sort((a, b) => a.name.localeCompare(b.name));

    if (this.selectedReworkItem) {
      this.selectedReworkItem = reworkableInventoryItems.find(i => i.id === this.selectedReworkItem.id) || null;
    }
    const is10xActor = getSafeSetting("enable10xGranularity", true) !== false && !this.actor.flags?.[MODULE_ID]?.disable10x;
    const reworkPlan = this.selectedReworkItem
      ? evaluateItemReworkPlan(this.actor, this.selectedReworkItem, {
          selectedFacetKeys: Array.from(this.reworkSelectedFacets || []),
          disciplines,
          is10x: is10xActor,
          gmConfig
        })
      : null;

    const customProps = getSafeSetting("customProperties", {});
    let availableMagicProperties = {};
    let totalEquivalentBonus = Number(this.magicEnhLevel);

    if (this.selectedMagicItem) {
      const isArmor = this.selectedMagicItem.type === "armor" || this.selectedMagicItem.system?.armor !== undefined;
      availableMagicProperties = isArmor ? { ...ARMOR_ENCHANTMENTS, ...customProps } : { ...WEAPON_ENCHANTMENTS, ...customProps };

      for (const p of this.selectedMagicProperties) {
        totalEquivalentBonus += (availableMagicProperties[p]?.cost || 0);
      }
    }

    let magicReagentsInfo = { list: [], allSatisfied: false };
    if (this.selectedMagicItem) {
      magicReagentsInfo = this._calculateMagicReagents(totalEquivalentBonus, this.selectedMagicProperties, this.selectedMagicItem);
    }
    const magicRequiredToolTier = this._getRequiredMagicToolTier(totalEquivalentBonus);
    const magicToolInfo = evaluateActorTradeTool(this.actor, "magic", magicRequiredToolTier);

    const getPropertyMarginalDc = (propCost) => {
      const curT = totalEquivalentBonus;
      const nextT = curT + propCost;
      const curComp = (magicLinear * curT) + (magicQuad * Math.pow(curT, 2));
      const nextComp = (magicLinear * nextT) + (magicQuad * Math.pow(nextT, 2));
      return Math.max(10, nextComp - curComp);
    };

    const dcRed = Number(buffInfo.dcReduction || 0);
    const compoundingMagicDc = Math.max(50, magicBaseDc + (magicLinear * totalEquivalentBonus) + (magicQuad * Math.pow(totalEquivalentBonus, 2)) + (this.isRushedMagic ? rushedPenalty : 0) - dcRed);
    const isSelectedBaseWondrous = Boolean(this.selectedBaseItem && (this.selectedBaseItem.isWondrousCrossover || isMagicOrWondrousItem(this.selectedBaseItem)));
    const rawBaseItemMetrics = this.selectedBaseItem
      ? (isSelectedBaseWondrous ? this._computeWondrousMetrics(this.selectedBaseItem) : this._computeItemCraftMetrics(this.selectedBaseItem))
      : { dc: 150, costMult: 1.0 };
    const baseItemMetrics = {
      ...rawBaseItemMetrics,
      rawDc: rawBaseItemMetrics.dc,
      dc: Math.max(50, (rawBaseItemMetrics.dc || 150) - dcRed)
    };
    if (wondrousMetrics && dcRed) {
      wondrousMetrics.dc = Math.max(50, wondrousMetrics.dc - dcRed);
    }
    if (potionPlan && dcRed) potionPlan.dc = Math.max(50, potionPlan.dc - dcRed);
    if (scrollPlan && dcRed) scrollPlan.dc = Math.max(50, scrollPlan.dc - dcRed);
    if (wandPlan && dcRed) wandPlan.dc = Math.max(50, wandPlan.dc - dcRed);

    const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
    const goldOnlyMode = Boolean(gmConfig.goldOnlyMode);
    const potionEligibility = this.selectedPotionSpell && potionPlan
      ? evaluateMagicCraftEligibility(this.actor, {
          mode: "potions",
          disciplines,
          cl: potionPlan.effCl,
          spellLevel: potionPlan.meta.spellLevel,
          is10x,
          gmConfig
        })
      : null;
    const scrollEligibility = this.selectedScrollSpell && scrollPlan
      ? evaluateMagicCraftEligibility(this.actor, {
          mode: "scrolls",
          disciplines,
          cl: scrollPlan.effCl,
          spellLevel: scrollPlan.meta.spellLevel,
          is10x,
          gmConfig
        })
      : null;
    const wandEligibility = this.selectedWandSpell && wandPlan
      ? evaluateMagicCraftEligibility(this.actor, {
          mode: "wands",
          disciplines,
          wandForm: this.wandForm,
          cl: wandPlan.effCl,
          spellLevel: wandPlan.meta.spellLevel,
          is10x,
          gmConfig
        })
      : null;
    const wondrousEligibility = this.selectedWondrousItem && wondrousMetrics
      ? evaluateMagicCraftEligibility(this.actor, {
          mode: "wondrous",
          disciplines,
          item: this.selectedWondrousItem,
          cl: wondrousMetrics.cl,
          is10x,
          gmConfig
        })
      : null;
    const magicEligibility = this.selectedMagicItem
      ? evaluateMagicCraftEligibility(this.actor, {
          mode: "magic",
          disciplines,
          item: this.selectedMagicItem,
          isArmor: this.selectedMagicItem.type === "armor" || this.selectedMagicItem.system?.armor !== undefined,
          targetEnh: Math.max(1, totalEquivalentBonus || Number(this.magicEnhLevel || 1)),
          is10x,
          gmConfig
        })
      : null;

    return {
      actor: this.actor,
      isGM: game.user.isGM,
      gmConfig,
      goldOnlyMode,
      potionEligibility,
      scrollEligibility,
      wandEligibility,
      wondrousEligibility,
      magicEligibility,
      activeTab: this.activeTab,
      tabAccess,
      disciplines,
      selectedDiscipline: this.selectedDiscipline,
      currentDiscipline,
      spellcraftSkill,
      alchemySkill,
      calligraphySkill,
      wandSkill,
      poisonSkill,
      venomTier: this.venomTier,
      venomDelivery: this.venomDelivery,
      wandUnlocked,
      hasCraftWandFeat,
      wandForm: this.wandForm,
      selectedWandSpell: this.selectedWandSpell,
      wandSecondarySpells: this.wandSecondarySpells,
      wandCl: this.wandCl,
      wandCharges: this.wandCharges,
      wandCore: this.wandCore,
      wandCrystal: this.wandCrystal,
      wandSearchTerm: this.wandSearchTerm,
      wandLevelFilter: this.wandLevelFilter,
      wandPlan,
      wandIngredients,
      wandToolInfo,
      wandStationInfo,
      alchemyTier: this.alchemyTier,
      alchemyInfusions: this.alchemyInfusions,
      spellCatalog,
      maxPotionSpellLevel,
      potionUnlocked,
      hasBrewPotionFeat,
      selectedPotionSpell: this.selectedPotionSpell,
      potionCl: this.potionCl,
      potionTier: this.potionTier,
      potionInfusions: this.potionInfusions,
      potionSearchTerm: this.potionSearchTerm,
      potionLevelFilter: this.potionLevelFilter,
      potionPlan,
      potionIngredients,
      potionToolInfo,
      potionStationInfo,
      scrollUnlocked,
      hasScribeScrollFeat,
      selectedScrollSpell: this.selectedScrollSpell,
      scrollCl: this.scrollCl,
      scrollTradition: this.scrollTradition,
      scrollTier: this.scrollTier,
      scrollFlourishes: this.scrollFlourishes,
      scrollSearchTerm: this.scrollSearchTerm,
      scrollLevelFilter: this.scrollLevelFilter,
      scrollPlan,
      scrollIngredients,
      scrollToolInfo,
      scrollStationInfo,
      items: combinedItems,
      selectedBaseItem: this.selectedBaseItem,
      isSelectedBaseWondrous,
      wondrousItems,
      visibleWondrousCategories,
      selectedWondrousItem: this.selectedWondrousItem,
      wondrousCategory: this.wondrousCategory,
      wondrousSearchTerm: this.wondrousSearchTerm,
      wondrousOnlyCraftable: this.wondrousOnlyCraftable,
      wondrousRushed: this.wondrousRushed,
      wondrousMissingPrereqs: this.wondrousMissingPrereqs,
      wondrousMetrics,
      wondrousIngredients,
      wondrousPrereq,
      selectedMaterial: this.selectedMaterial,
      isMasterwork: this.isMasterwork,
      validMaterials,
      acceleratedDcBonus: this.acceleratedDcBonus,
      ingredientsInfo,
      projects: rawProjects,
      searchTerm: this.searchTerm,
      onlyCraftable: this.onlyCraftable,
      recipeSortBy: this.recipeSortBy,
      deductCraftingGold: Boolean(gmConfig.goldOnlyMode || gmConfig.deductCraftingGold),
      actorTotalGp: this._getActorTotalGp(),
      buffInfo,
      limitBreakInfo,
      applyLimitBreak: this.applyLimitBreak,
      suppliesGrid,
      baseItemMetrics,
      requireTradeTools,
      toolInfo,
      stationInfo,
      magicToolInfo,
      magicStationInfo,
      enable1Hour,
      enable4Hour,
      enable8Hour,
      enableWeekly,
      repairableInventoryItems,
      selectedRepairItem: this.selectedRepairItem,
      waiveRepairMaterials: this.waiveRepairMaterials,
      repairRequirements,
      salvageableInventoryItems,
      selectedSalvageItem: this.selectedSalvageItem,
      salvagePreview,
      salvageSearchTerm: this.salvageSearchTerm,
      reworkableInventoryItems,
      selectedReworkItem: this.selectedReworkItem,
      reworkPlan,
      reworkSearchTerm: this.reworkSearchTerm,
      reworkSelectedFacets: Array.from(this.reworkSelectedFacets || []),
      is10xActor,
      lastArcaneTab: this.lastArcaneTab,
      lastRepairTab: this.lastRepairTab,
      magicPrereqs,
      enchantableInventoryItems,
      selectedMagicItem: this.selectedMagicItem,
      magicEnhLevel: this.magicEnhLevel,
      totalEquivalentBonus,
      compoundingMagicDc,
      magicBaseDc,
      magicLinear,
      magicQuad,
      rushedPenalty,
      getPropertyMarginalDc,
      isRushedMagic: this.isRushedMagic,
      availableMagicProperties,
      selectedMagicProperties: this.selectedMagicProperties,
      magicReagentsInfo,
      magicShortCompoundNames: this.magicShortCompoundNames
    };
  }

  _cleanBaseItemName(rawName) {
    let clean = (rawName || "").trim();

    const prefixValues = Object.values(CRAFT_TIER_PREFIXES);
    const prefixRegex = new RegExp(`^(${prefixValues.join("|")})\\s+`, "i");
    while (prefixRegex.test(clean)) {
      clean = clean.replace(prefixRegex, "").trim();
    }

    const matNames = Object.values(SPECIAL_MATERIALS).map(m => m.name).filter(n => n !== "Base");
    const matRegex = new RegExp(`^(${matNames.join("|")})\\s+`, "i");
    while (matRegex.test(clean)) {
      clean = clean.replace(matRegex, "").trim();
    }

    const enhSuffixPattern = /\s+(of Flickering Might|of Resolute Force|of Striking Power|of Exalted Dominion|of Transcendent Power)$/i;
    clean = clean.replace(enhSuffixPattern, "").trim();
    clean = clean.replace(/(\[NM\]|\(Refining\)|\(In Progress\)|Work in Progress:\s*|\+\d+\s*Enchantment:\s*)/gi, "").trim();

    return clean || rawName;
  }

  _renderBlueprintList(root) {
    const listEl = root?.querySelector("#workshop-blueprint-list");
    if (!listEl) return;
    const countEl = root.querySelector("#workshop-item-count");
    const term = (this.searchTerm || "").trim().toLowerCase();
    const invSnapshot = this._getCraftInventorySnapshot();

    const gmConfig = getWorkshopGmConfig();
    const isGoldOnly = Boolean(gmConfig.goldOnlyMode);
    const actorGp = this._getActorTotalGp();
    const readinessMap = new Map();
    const hasMaterialsFor = (entry) => {
      const key = `${entry._packCollection || "ref"}:${entry._id}`;
      if (readinessMap.has(key)) return readinessMap.get(key);
      if (isGoldOnly) {
        const gpPrice = entry.targetPrice ?? getItemPrice(entry) ?? 0;
        const isMag = entry.isWondrousCrossover || isMagicOrWondrousItem(entry);
        const pct = isMag ? Number(gmConfig.magicGoldCostPct ?? 50) : Number(gmConfig.mundaneGoldCostPct ?? 33);
        const factor = (!isMag && pct === 33) ? (1 / 3) : (pct / 100);
        const ready = entry.isRefiningRecipe || (actorGp + 0.001 >= Math.round(gpPrice * factor));
        readinessMap.set(key, ready);
        return ready;
      }
      const ready = this._calculateRequiredIngredients(entry, this.selectedMaterial, this.isMasterwork, invSnapshot).allSatisfied;
      readinessMap.set(key, ready);
      return ready;
    };

    let filtered = term
      ? (this.combinedItems || []).filter(i => (i._searchName ?? String(i.name || "").toLowerCase()).includes(term))
      : [...(this.combinedItems || [])];

    if (this.onlyCraftable) {
      filtered = filtered.filter(hasMaterialsFor);
    }

    if (this.recipeSortBy === "name_asc") filtered.sort((a, b) => a.name.localeCompare(b.name));
    else if (this.recipeSortBy === "dc_asc") filtered.sort((a, b) => (a.computedDc || 150) - (b.computedDc || 150));
    else if (this.recipeSortBy === "dc_desc") filtered.sort((a, b) => (b.computedDc || 150) - (a.computedDc || 150));
    else if (this.recipeSortBy === "price_asc") filtered.sort((a, b) => getItemPrice(a) - getItemPrice(b));
    else if (this.recipeSortBy === "price_desc") filtered.sort((a, b) => getItemPrice(b) - getItemPrice(a));

    const selectedId = this.selectedBaseItem?._id;
    mountWindowedList(listEl, filtered, (i) => {
      const ready = hasMaterialsFor(i);
      const isWondrousCross = Boolean(i.isWondrousCrossover);
      return `
        <div class="aeris-list-row bench-item-row ${selectedId === i._id ? "selected" : ""}" data-id="${i._id}" data-pack="${i._packCollection || ""}" data-refining="${i.isRefiningRecipe ? "true" : "false"}" data-tool="${i.isToolBlueprint ? "true" : "false"}" data-custom="${i.isCustomRecipe ? "true" : "false"}" data-wondrous="${isWondrousCross ? "true" : "false"}">
          <img src="${i.img || "icons/svg/item-bag.svg"}" width="26" height="26" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" />
          <div class="aeris-row-main">
            <span class="aeris-row-title">${i.name}</span>
            <span class="aeris-row-sub">DC ${i.computedDc || 150}${i.isCustomRecipe ? ' · <span style="color:var(--aeris-accent-strong); font-weight:700;">Custom Recipe</span>' : i.hasRecipeOverride ? ' · <span style="color:var(--aeris-magic);">Edited</span>' : i.isToolBlueprint ? ` · ${i.toolTier === "magic" ? "Runeforged Tool" : i.toolTier === "masterwork" ? "MW Tool" : "Base Tool"}` : isWondrousCross ? ' · <span style="color:var(--aeris-magic); font-weight:700;">Wondrous</span>' : ""}${ready ? ' · <span style="color:var(--aeris-success); font-weight:700;">Ready</span>' : ""}</span>
          </div>
          <span class="aeris-price-badge">${formatGp(getItemPrice(i))} GP</span>
        </div>
      `;
    }, {
      pageSize: 80,
      countEl,
      emptyHtml: this.onlyCraftable
        ? `<div class="aeris-empty-state">No blueprints match your current ${isGoldOnly ? "gold pouch" : "inventory materials"}. Try adjusting filters or switching material.</div>`
        : `<div class="aeris-empty-state">No matching blueprints. Open Settings to configure source compendiums.</div>`
    });
  }

  _renderWondrousList(root) {
    const listEl = root?.querySelector("#workshop-wondrous-list");
    if (!listEl) return;
    const countEl = root.querySelector("#workshop-wondrous-count");
    const term = (this.wondrousSearchTerm || "").trim().toLowerCase();
    const invSnapshot = this._getCraftInventorySnapshot();

    const gmConfig = getWorkshopGmConfig();
    const isGoldOnly = Boolean(gmConfig.goldOnlyMode);
    const actorGp = this._getActorTotalGp();
    const readinessMap = new Map();
    const hasMatsFor = (entry) => {
      const key = `${entry._packCollection || "w"}:${entry._id}`;
      if (readinessMap.has(key)) return readinessMap.get(key);
      if (isGoldOnly) {
        const magPct = Number(gmConfig.magicGoldCostPct ?? 50) / 100;
        const ready = actorGp + 0.001 >= Math.round(getItemPrice(entry) * magPct);
        readinessMap.set(key, ready);
        return ready;
      }
      const ready = this._calculateWondrousIngredients(entry, invSnapshot).allSatisfied;
      readinessMap.set(key, ready);
      return ready;
    };

    let filtered = (this.wondrousItems || []).filter(i => {
      if (this._allowedWondrousCats && !this._allowedWondrousCats.has(i.wondrousCategory)) return false;
      if (this.wondrousCategory !== "all" && i.wondrousCategory !== this.wondrousCategory) return false;
      if (term && !(i._searchName ?? String(i.name || "").toLowerCase()).includes(term)) return false;
      return true;
    });

    if (this.wondrousOnlyCraftable) {
      filtered = filtered.filter(hasMatsFor);
    }

    if (this.recipeSortBy === "name_asc") filtered.sort((a, b) => a.name.localeCompare(b.name));
    else if (this.recipeSortBy === "dc_asc") filtered.sort((a, b) => (a.computedDc || 180) - (b.computedDc || 180));
    else if (this.recipeSortBy === "dc_desc") filtered.sort((a, b) => (b.computedDc || 180) - (a.computedDc || 180));
    else if (this.recipeSortBy === "price_asc") filtered.sort((a, b) => getItemPrice(a) - getItemPrice(b));
    else if (this.recipeSortBy === "price_desc") filtered.sort((a, b) => getItemPrice(b) - getItemPrice(a));

    const selectedId = this.selectedWondrousItem?._id || this.selectedWondrousItem?.id;
    mountWindowedList(listEl, filtered, (i) => {
      const ready = hasMatsFor(i);
      return `
        <div class="aeris-list-row wondrous-item-row ${selectedId === i._id ? "selected" : ""}" data-id="${i._id}" data-pack="${i._packCollection || ""}">
          <img src="${i.img || "icons/svg/item-bag.svg"}" width="26" height="26" loading="lazy" decoding="async" />
          <div class="aeris-row-main">
            <span class="aeris-row-title">${i.name}</span>
            <span class="aeris-row-sub">DC ${i.computedDc || 180} · CL ${i.wondrousCl || 1}${ready ? ' · <span style="color:var(--aeris-success); font-weight:700;">Ready</span>' : ""}</span>
          </div>
          <span class="aeris-price-badge">${formatGp(getItemPrice(i))} GP</span>
        </div>
      `;
    }, {
      pageSize: 80,
      countEl,
      emptyHtml: (this._allowedWondrousCats && this._allowedWondrousCats.size === 0)
        ? `<div class="aeris-empty-state">No Wondrous specialties unlocked yet — train a matching Craft skill (Jewelry, Leather, Clothing, Alchemy, Calligraphy, Weapons/Armor, or Woodcraft) and Spellcraft ranks.</div>`
        : this.wondrousOnlyCraftable
          ? `<div class="aeris-empty-state">No Wondrous/Arcane items match your current ${isGoldOnly ? "gold pouch" : "inventory materials"}.</div>`
          : `<div class="aeris-empty-state">No matching Wondrous Items, Rings, Potions, or Scrolls found. Configure Wondrous compendiums in GM Control Center.</div>`
    });
  }

  _renderPotionSpellList(root) {
    const listEl = root?.querySelector("#workshop-potion-list");
    if (!listEl) return;
    const countEl = root.querySelector("#workshop-potion-count");
    const gmConfig = getWorkshopGmConfig();
    const maxSl = Math.max(1, Math.min(6, Number(gmConfig.alchemyMaxPotionSpellLevel ?? 3)));
    const term = (this.potionSearchTerm || "").trim().toLowerCase();
    const lvlFilter = this.potionLevelFilter;

    const filtered = (this.spellCatalog || []).filter(sp => {
      if (sp.spellLevel > maxSl) return false;
      if (lvlFilter !== "all" && String(sp.spellLevel) !== String(lvlFilter)) return false;
      if (term && !sp._searchName.includes(term)) return false;
      return true;
    });

    const selectedId = this.selectedPotionSpell?._id || this.selectedPotionSpell?.id;
    mountWindowedList(listEl, filtered, (sp) => {
      const baseGp = Math.round(50 * (sp.spellLevel === 0 ? 0.5 : sp.spellLevel) * sp.minCl);
      return `
        <div class="aeris-list-row potion-spell-row ${selectedId === sp._id ? "selected" : ""}" data-id="${sp._id}" data-pack="${sp._packCollection}">
          <img src="${sp.img || "icons/svg/acid.svg"}" width="26" height="26" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='icons/svg/acid.svg';" />
          <div class="aeris-row-main">
            <span class="aeris-row-title">${sp.name}</span>
            <span class="aeris-row-sub">Lv ${sp.spellLevel} · Min CL ${sp.minCl}${sp.classSummary ? ` · ${sp.classSummary}` : ""}</span>
          </div>
          <span class="aeris-price-badge">${formatGp(baseGp)} GP</span>
        </div>
      `;
    }, {
      pageSize: 80,
      countEl,
      emptyHtml: `<div class="aeris-empty-state">No matching spells (Lv 0–${maxSl}) found in spell compendiums.</div>`
    });
  }

  _renderScrollSpellList(root) {
    const listEl = root?.querySelector("#workshop-scroll-list");
    if (!listEl) return;
    const countEl = root.querySelector("#workshop-scroll-count");
    const term = (this.scrollSearchTerm || "").trim().toLowerCase();
    const lvlFilter = this.scrollLevelFilter;

    const filtered = (this.spellCatalog || []).filter(sp => {
      if (lvlFilter !== "all" && String(sp.spellLevel) !== String(lvlFilter)) return false;
      if (term && !sp._searchName.includes(term)) return false;
      return true;
    });

    const selectedId = this.selectedScrollSpell?._id || this.selectedScrollSpell?.id;
    mountWindowedList(listEl, filtered, (sp) => {
      const baseGp = Math.max(13, Math.round(25 * (sp.spellLevel === 0 ? 0.5 : sp.spellLevel) * sp.minCl));
      return `
        <div class="aeris-list-row scroll-spell-row ${selectedId === sp._id ? "selected" : ""}" data-id="${sp._id}" data-pack="${sp._packCollection}">
          <img src="${sp.img || "icons/svg/book.svg"}" width="26" height="26" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='icons/svg/book.svg';" />
          <div class="aeris-row-main">
            <span class="aeris-row-title">${sp.name}</span>
            <span class="aeris-row-sub">Lv ${sp.spellLevel} · Min CL ${sp.minCl} · ${sp.defaultTradition.toUpperCase()}</span>
          </div>
          <span class="aeris-price-badge">${formatGp(baseGp)} GP</span>
        </div>
      `;
    }, {
      pageSize: 80,
      countEl,
      emptyHtml: `<div class="aeris-empty-state">No matching spells found in spell compendiums.</div>`
    });
  }

  _renderWandSpellList(root) {
    const listEl = root?.querySelector("#workshop-wand-list");
    if (!listEl) return;
    const countEl = root.querySelector("#workshop-wand-count");
    const maxSl = this.wandForm === "wand" ? 4 : 9;
    const term = (this.wandSearchTerm || "").trim().toLowerCase();
    const lvlFilter = this.wandLevelFilter;

    const filtered = (this.spellCatalog || []).filter(sp => {
      if (sp.spellLevel > maxSl) return false;
      if (lvlFilter !== "all" && String(sp.spellLevel) !== String(lvlFilter)) return false;
      if (term && !sp._searchName.includes(term)) return false;
      return true;
    });

    const selectedId = this.selectedWandSpell?._id || this.selectedWandSpell?.id;
    mountWindowedList(listEl, filtered, (sp) => {
      const slF = sp.spellLevel === 0 ? 0.5 : sp.spellLevel;
      const baseGp = this.wandForm === "wand"
        ? Math.round(750 * slF * sp.minCl)
        : Math.max(1600, Math.round(400 * slF * Math.max(8, sp.minCl)));
      return `
        <div class="aeris-list-row wand-spell-row ${selectedId === sp._id ? "selected" : ""}" data-id="${sp._id}" data-pack="${sp._packCollection}">
          <img src="${sp.img || "icons/svg/aura.svg"}" width="26" height="26" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='icons/svg/aura.svg';" />
          <div class="aeris-row-main">
            <span class="aeris-row-title">${sp.name}</span>
            <span class="aeris-row-sub">Lv ${sp.spellLevel} · Min CL ${this.wandForm === "staff" ? Math.max(8, sp.minCl) : sp.minCl}</span>
          </div>
          <span class="aeris-price-badge">${formatGp(baseGp)} GP</span>
        </div>
      `;
    }, {
      pageSize: 80,
      countEl,
      emptyHtml: `<div class="aeris-empty-state">No matching spells (Lv 0–${maxSl}) found.</div>`
    });
  }

  async _renderHTML(data) {
    const discOpts = data.disciplines.map(d =>
      `<option value="${d.key}" ${d.key === data.selectedDiscipline ? "selected" : ""}>${d.label} [${d.categoryLabel}] (${d.mod + data.buffInfo.totalCheckMod >= 0 ? "+" : ""}${d.mod + data.buffInfo.totalCheckMod} | ${d.rank} Ranks${d.isGoldMode ? " Gold" : ""}${d.hasMagicAccess ? " Magic" : ""})</option>`
    ).join("");

    const matOpts = Object.entries(data.validMaterials).map(([k, v]) =>
      `<option value="${k}" ${k === data.selectedMaterial ? "selected" : ""}>${v.name}</option>`
    ).join("");

    const activeProjectsHtml = data.projects.length > 0 ? data.projects.map((proj, idx) => {
      const pct = Math.min(100, Math.round((proj.currentGp / proj.targetGp) * 100));
      const failLimit = proj.failMode === "zero" ? "Ruin at 0 GP" : (proj.maxAllowedStrikes || Math.max(2, Math.floor(proj.requiredRolls / 3)));

      const shiftsLogHtml = proj.shiftsLogged.map((s, sIdx) => {
        const tierLabel = s.shiftTier !== undefined ? `[Tier ${s.shiftTier >= 0 ? "+" : ""}${s.shiftTier} (${s.shiftPctMod >= 0 ? "+" : ""}${s.shiftPctMod}%)]` : "";
        const rowColor = s.isNatBoon
          ? "var(--aeris-magic)"
          : s.isNatFlaw
            ? "var(--aeris-danger)"
            : s.outcome === "rough"
              ? "var(--aeris-warn)"
              : s.success
                ? "var(--aeris-success)"
                : "var(--aeris-danger)";
        return `
          <div class="aeris-shift-log-row" style="color:${rowColor};">
            <div>
              <strong>Shift ${sIdx + 1} [${s.phaseLabel}]:</strong> ${s.isNatBoon ? "NAT BOON! " : s.isNatFlaw ? "NAT FLAW! " : s.outcome === "rough" ? " Rough Work — " : ""}Check <strong>${s.roll}</strong> (vs DC ${proj.dc}, Margin: ${s.mos >= 0 ? "+" : ""}${s.mos})
            </div>
            <div style="text-align:right; color:var(--aeris-text);">
              <strong>${s.targetFacet}:</strong> <code style="background:rgba(255,255,255,0.08); padding:1px 5px; border-radius:3px;">${tierLabel} ${s.modifierText}</code>
            </div>
          </div>
        `;
      }).join("");

      let hpBarHtml = "";
      if (proj.isMagic && proj.baseItemData?.system?.hp) {
        const curHp = proj.baseItemData.system.hp.value ?? proj.baseItemData.system.hp.max ?? 10;
        const maxHp = proj.baseItemData.system.hp.max ?? curHp;
        const hpPct = Math.min(100, Math.max(0, Math.round((curHp / maxHp) * 100)));
        hpBarHtml = `
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px; font-size:0.78em;">
            <strong style="color:${curHp <= 0 ? "var(--aeris-danger)" : curHp <= maxHp * 0.25 ? "var(--aeris-warn)" : "var(--aeris-success)"};">Integrity:</strong>
            <div class="aeris-progress-track" style="flex:1; height:12px;">
              <div style="background:${curHp <= 0 ? "#c0392b" : curHp <= maxHp * 0.25 ? "#e67e22" : "#2ecc71"}; width:${hpPct}%; height:100%;"></div>
            </div>
            <span><strong>${curHp} / ${maxHp} HP</strong></span>
          </div>
        `;
      }

      return `
        <div class="aeris-panel" style="margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <strong style="font-size:1.05em; color:var(--aeris-accent-strong);">${proj.name}</strong>
              <span style="font-size:0.8em; color:var(--aeris-text-muted); margin-left:6px;">(DC ${proj.dc} · ${proj.isMagic ? (proj.isUpgrade ? "Magic Upgrade" : "Magic Infusion") : `Material: ${proj.material}`}${proj.limitBreakApplied ? " · Limit-Break" : ""})</span>
            </div>
            <span class="aeris-count-pill" style="color:${proj.failedChecks >= (typeof failLimit === "number" ? failLimit - 1 : 99) ? "var(--aeris-danger)" : "var(--aeris-text)"};">
              Strikes: ${proj.failedChecks} ${typeof failLimit === "number" ? `/ ${failLimit}` : `(${failLimit})`}
            </span>
          </div>

          <div class="aeris-progress-track">
            <div class="aeris-progress-fill" style="width:${pct}%;"></div>
            <span class="aeris-progress-label">
              ${proj.currentGp.toFixed(1)} / ${proj.targetGp} GP (${pct}%) — Shift ${proj.shiftsLogged.length}/${proj.requiredRolls}
            </span>
          </div>

          ${hpBarHtml}

          <details open class="aeris-details">
            <summary>Shift Roll History & Facets (${proj.shiftsLogged.length} shifts)</summary>
            <div style="max-height:140px; overflow-y:auto; margin-top:6px; border:1px solid var(--aeris-border); border-radius:4px;">
              ${shiftsLogHtml || '<div class="aeris-empty-state" style="padding:8px;">No shifts worked yet. Begin a shift below.</div>'}
            </div>
          </details>

          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <span style="font-size:0.78em; color:var(--aeris-text-muted);">
              ${proj.isMagic
                ? (proj.shiftsLogged.length < Math.floor(proj.requiredRolls / 3) ? "Phase 1: Aetheric Attunement & Matrix Inscription" : proj.shiftsLogged.length < Math.floor(proj.requiredRolls * 2 / 3) ? "Phase 2: Elemental & Weave Binding" : "Phase 3: Harmonic Resonance & Sealing")
                : (proj.shiftsLogged.length < Math.floor(proj.requiredRolls / 3) ? "Phase 1: Smelting & Ingot Prep" : proj.shiftsLogged.length < Math.floor(proj.requiredRolls * 2 / 3) ? "Phase 2: Forging & Geometry" : "Phase 3: Honing & Stabilization")}
            </span>
            <div style="display:flex; gap:6px; align-items:center;">
              ${pct >= 100 ? `
                <button type="button" class="claim-project-btn aeris-btn-primary" data-idx="${idx}" style="padding:5px 14px;">
                  Claim Finished Item
                </button>
              ` : `
                ${data.enable1Hour ? `<button type="button" class="work-batch-shift-btn aeris-btn-mini" data-idx="${idx}" data-hours="1">1h</button>` : ""}
                ${data.enable4Hour ? `<button type="button" class="work-batch-shift-btn aeris-btn-mini" data-idx="${idx}" data-hours="4">4h</button>` : ""}
                ${data.enable8Hour ? `<button type="button" class="work-batch-shift-btn aeris-btn-mini" data-idx="${idx}" data-hours="8">8h</button>` : ""}
                ${data.enableWeekly ? `<button type="button" class="work-batch-shift-btn aeris-btn-mini" data-idx="${idx}" data-hours="56">1 Wk (56h)</button>` : ""}
              `}
              <button type="button" class="abandon-project-btn aeris-btn-mini" data-idx="${idx}" style="background:#7a2020; border-color:#c0392b; color:#fff;" title="Abandon project and recover 50% scrap">
                ${getWorkshopIcon("trash", { size: 13 })}
              </button>
            </div>
          </div>
        </div>
      `;
    }).join("") : '<div class="aeris-empty-state" style="padding:40px;">No active crafting projects in progress. Choose a blueprint, enchanting, or repair project!</div>';

    const enchantableRows = data.enchantableInventoryItems.map(i => `
      <div class="aeris-list-row magic-select-row ${data.selectedMagicItem?.id === i.id ? "selected" : ""}" data-id="${i.id}">
        <img src="${i.img}" width="26" height="26" loading="lazy" decoding="async" />
        <div class="aeris-row-main">
          <span class="aeris-row-title">${i.name}</span>
          <span class="aeris-row-sub">${i.system?.enh ? `+${i.system.enh}` : "Masterwork"}</span>
        </div>
        <span class="aeris-price-badge">${formatGp(getItemPrice(i))} GP</span>
      </div>
    `).join("");

    const repairRows = data.repairableInventoryItems.map(i => {
      const curHp = i.system?.hp?.value ?? i.system?.hp?.max ?? 10;
      const maxHp = i.system?.hp?.max ?? curHp;
      const wearMarks = Number(i.flags?.[MODULE_ID]?.gearWear?.marks || 0);
      const patchedMarks = Number(i.flags?.[MODULE_ID]?.gearWear?.patchedMarks || 0);
      return `
        <div class="aeris-list-row repair-select-row ${data.selectedRepairItem?.id === i.id ? "selected" : ""}" data-id="${i.id}">
          <img src="${i.img}" width="28" height="28" loading="lazy" decoding="async" />
          <div class="aeris-row-main">
            <span class="aeris-row-title">
              ${i.name} ${i.system?.broken ? '<span style="color:var(--aeris-danger); font-size:0.85em;">(Broken)</span>' : ""}
            </span>
            <span class="aeris-row-sub" style="color:${curHp <= 0 ? "var(--aeris-danger)" : "var(--aeris-warn)"};">Integrity: ${curHp} / ${maxHp} HP${wearMarks > 0 ? ` · ${wearMarks} Wear Mark${wearMarks === 1 ? "" : "s"}${patchedMarks > 0 ? ` (${patchedMarks} Patched)` : ""}` : ""}</span>
          </div>
        </div>
      `;
    }).join("");

    const magicPropRows = Object.entries(data.availableMagicProperties).map(([k, v]) => {
      const marginalDc = data.getPropertyMarginalDc(v.cost);
      return `
        <label class="aeris-list-row" style="padding:4px 6px; font-size:0.82em; justify-content:space-between;">
          <span style="display:flex; align-items:center; gap:6px;">
            <input type="checkbox" class="magic-prop-cb" value="${k}" ${data.selectedMagicProperties.has(k) ? "checked" : ""}>
            <strong>${v.baseName}</strong> <span style="color:var(--aeris-text-muted);">(+${v.cost})</span>
          </span>
          <span class="aeris-price-badge">+${marginalDc} DC</span>
        </label>
      `;
    }).join("");

    const isArmorEnchant = data.selectedMagicItem?.type === "armor" || data.selectedMagicItem?.system?.armor !== undefined;
    const baseMultCost = isArmorEnchant ? 500 : 1000;
    const oldTier = data.selectedMagicItem ? Math.max(0, Math.floor((data.selectedMagicItem.system?.enh || 0) / 10)) : 0;
    const oldCost = Math.pow(oldTier, 2) * baseMultCost;
    const totalGoldCost = Math.max(baseMultCost, (Math.pow(data.totalEquivalentBonus, 2) * baseMultCost) - oldCost);

    const isBaseEnhAllowed = Number(data.magicEnhLevel) <= data.magicPrereqs.maxAllowedBaseEnh;
    const isTotalTierAllowed = data.totalEquivalentBonus <= data.magicPrereqs.maxAllowedTotalTier;
    const isEnhAllowed = isBaseEnhAllowed && isTotalTierAllowed;

    const suppliesGridHtml = data.suppliesGrid.length > 0 ? data.suppliesGrid.map(s => `
      <div class="aeris-supply-chip">
        <img src="${s.img}" width="22" height="22" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" style="border-radius:3px;" />
        <span style="flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${s.name}">${s.name}</span>
        <span class="aeris-price-badge">×${s.quantity}</span>
      </div>
    `).join("") : '<span style="font-size:0.8em; color:var(--aeris-text-muted); grid-column:span 3; padding:6px;">No crafting materials or reagents found in character inventory.</span>';

    const selectedBaseSupportsMw = this._supportsMasterwork(data.selectedBaseItem);
    const selectedBaseIsPoison = Boolean(data.selectedBaseItem && !data.selectedBaseItem.isRefiningRecipe && !data.selectedBaseItem.isToolBlueprint && !data.selectedBaseItem.isHearthRecipe && isBroadPoisonItem(data.selectedBaseItem) && data.gmConfig.enableMasterVenomcraft !== false);
    const selectedBaseIsAlchemy = !selectedBaseIsPoison && this._isAlchemyEnhancementTarget(data.selectedBaseItem);
    const activeVenomTierObj = selectedBaseIsPoison ? (VENOMCRAFT_TIERS[data.venomTier] || VENOMCRAFT_TIERS.standard) : VENOMCRAFT_TIERS.standard;
    const activeVenomDelObj = selectedBaseIsPoison ? (VENOM_DELIVERY_MODS[data.venomDelivery] || VENOM_DELIVERY_MODS.default) : VENOM_DELIVERY_MODS.default;
    const activeAlchTierObj = (selectedBaseIsAlchemy && data.gmConfig.enableEnhancedAlchemy !== false)
      ? (ALCHEMY_POTENCY_TIERS[data.alchemyTier] || ALCHEMY_POTENCY_TIERS.standard)
      : ALCHEMY_POTENCY_TIERS.standard;
    const activeAlchInfKeys = (selectedBaseIsAlchemy && data.gmConfig.enableAlchemyInfusions !== false)
      ? Array.from(data.alchemyInfusions || []).slice(0, activeAlchTierObj.maxInfusions || 0)
      : [];
    let alchPriceMult = selectedBaseIsPoison
      ? ((activeVenomTierObj.priceMult || 1.0) * (activeVenomDelObj.priceMult || 1.0))
      : (activeAlchTierObj.priceMult || 1.0);
    let alchDcExtra = selectedBaseIsPoison
      ? ((activeVenomTierObj.dcBonus || 0) + (activeVenomDelObj.dcAdd || 0))
      : (activeAlchTierObj.dcBonus || 0);
    if (selectedBaseIsAlchemy) {
      for (const ik of activeAlchInfKeys) {
        const inf = ALCHEMY_INFUSIONS[ik];
        if (inf) { alchPriceMult *= inf.priceMult; alchDcExtra += inf.dcAdd; }
      }
    }
    const selectedBaseOverride = data.selectedBaseItem ? findRecipeOverride(data.selectedBaseItem) : null;
    const selectedBaseGp = data.selectedBaseItem
      ? (selectedBaseOverride?.basePrice ?? data.selectedBaseItem.targetPrice ?? getItemPrice(data.selectedBaseItem))
      : 0;
    const selectedGoalGp = data.selectedBaseItem
      ? ((selectedBaseIsAlchemy || selectedBaseIsPoison)
        ? Math.max(1, Math.round((selectedBaseGp || 10) * alchPriceMult))
        : (data.selectedBaseItem.isRefiningRecipe || data.selectedBaseItem.isToolBlueprint || data.selectedBaseItem.isHearthRecipe || data.isSelectedBaseWondrous || !selectedBaseSupportsMw)
          ? (selectedBaseGp || 10)
          : (selectedBaseGp || 10) + (data.isMasterwork ? 300 : 0))
      : 0;

    const isArcaneGroup = ["magic", "potions", "scrolls", "wands", "wondrous"].includes(data.activeTab);
    const isRepairGroup = ["repair", "rework", "salvage"].includes(data.activeTab);
    const reworkTerm = (data.reworkSearchTerm || "").trim().toLowerCase();
    const filteredReworkItems = reworkTerm
      ? (data.reworkableInventoryItems || []).filter(i => i.name.toLowerCase().includes(reworkTerm))
      : (data.reworkableInventoryItems || []);
    const reworkMaxCap = Math.max(1, Number(data.gmConfig.reworkMaxPerItem ?? 2));
    const reworkRows = filteredReworkItems.map(i => {
      const vp = i.flags?.[MODULE_ID]?.varianceProfile;
      const rwCount = Number(i.flags?.[MODULE_ID]?.reworkCount ?? 0);
      const pctStr = vp ? `${vp.overallPct}%` : "Base";
      return `
        <div class="aeris-list-row rework-select-row ${data.selectedReworkItem?.id === i.id ? "selected" : ""}" data-id="${i.id}">
          <img src="${i.img || "icons/svg/item-bag.svg"}" width="26" height="26" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" />
          <div class="aeris-row-main">
            <span class="aeris-row-title">${i.name}</span>
            <span class="aeris-row-sub">Variance: <strong>${pctStr}</strong> · Reworks: <strong style="color:${rwCount >= reworkMaxCap ? "var(--aeris-danger)" : "var(--aeris-accent-strong)"};">${rwCount}/${reworkMaxCap}</strong></span>
          </div>
          <span class="aeris-price-badge">${formatGp(getItemPrice(i))} GP</span>
        </div>
      `;
    }).join("");
    const estimateQuickHours = ({ targetGp, dc, skillMod, skillRank, speedMult = 1, isMagic = false, isRushed = false }) => {
      const gmCfg = data.gmConfig || {};
      const speedDiv = isMagic ? Math.max(50, gmCfg.magicSpeedDivisor ?? 300) : Math.max(200, gmCfg.mundaneSpeedDivisor ?? 1500);
      const masteryMult = Math.min(gmCfg.maxRankMasteryMult ?? 3.0, 1.0 + ((skillRank || 0) / 60));
      const estRoll = Math.max(dc, (skillMod || 0) + 100);
      const gpPerHr = Math.max(10, ((estRoll * dc) / speedDiv) * masteryMult * (isRushed ? 2.0 : 1.0) * (speedMult || 1));
      const estHours = Math.max(1, Math.ceil(Math.max(1, targetGp) / gpPerHr));
      const maxHrs = Math.max(1, Number(gmCfg.quickCraftMaxHours ?? 4));
      return { estHours, eligible: gmCfg.enableQuickCraft !== false && estHours <= maxHrs };
    };
    const salvageTerm = (data.salvageSearchTerm || "").trim().toLowerCase();
    const filteredSalvageItems = salvageTerm
      ? (data.salvageableInventoryItems || []).filter(i => i.name.toLowerCase().includes(salvageTerm))
      : (data.salvageableInventoryItems || []);
    const salvageRows = filteredSalvageItems.map(i => {
      const enhVal = Number(i.system?.enh ?? i.system?.armor?.enh ?? 0);
      const isMag = enhVal > 0 || Number(i.system?.cl || 0) > 0 || String(i.system?.subType || "").toLowerCase() === "wondrous" || Boolean(i.system?.aura?.school);
      const qty = Number(i.system?.quantity ?? 1);
      return `
        <div class="aeris-list-row salvage-select-row ${data.selectedSalvageItem?.id === i.id ? "selected" : ""}" data-id="${i.id}">
          <img src="${i.img || "icons/svg/item-bag.svg"}" width="26" height="26" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" />
          <div class="aeris-row-main">
            <span class="aeris-row-title">${i.name}${qty > 1 ? ` <span style="color:var(--aeris-text-muted); font-size:0.85em;">×${qty}</span>` : ""}</span>
            <span class="aeris-row-sub" style="color:${isMag ? "var(--aeris-magic)" : "var(--aeris-text-muted)"};">${isMag ? "Magical (Salvage or Disenchant)" : "Mundane / Material Salvage"}</span>
          </div>
          <span class="aeris-price-badge">${formatGp(getItemPrice(i))} GP</span>
        </div>
      `;
    }).join("");

    const ta = data.tabAccess || { canSee: () => true, unlocked: {}, arcaneTabs: ["magic", "potions", "scrolls", "wands", "wondrous"], repairTabs: ["repair", "salvage"], hasAnyStation: true };
    const gmLockHint = (tabKey) => (data.isGM && data.gmConfig.gateWorkshopTabsBySkill !== false && !ta.unlocked?.[tabKey])
      ? ` <span title="GM Override: ${data.actor.name} lacks required skill ranks/feat for this station" style="opacity:0.7;">${getWorkshopIcon("lock", { size: 11 })}</span>`
      : "";
    const statusOkIcon = getWorkshopIcon("check", { size: 12 });
    const statusFailIcon = getWorkshopIcon("warn", { size: 12 });

    const renderMagicEligRows = (elig, fallbackTradeLabel = "Backing Craft Trade") => {
      if (!elig) return "";
      const rows = [];
      if (elig.requireTrade) {
        const hasTrade = Boolean(elig.backingDiscipline);
        rows.push(`
          <div class="aeris-req-row ${hasTrade ? "ok" : "missing"}">
            <span>${hasTrade ? elig.backingDiscipline.label : fallbackTradeLabel}</span>
            <span>${hasTrade ? `${elig.backingDiscipline.rank} Ranks` : "Missing"}</span>
          </div>
        `);
        const splOk = elig.currentSpellcraftRank >= elig.requiredSpellcraftRank;
        rows.push(`
          <div class="aeris-req-row ${splOk ? "ok" : "missing"}">
            <span>Spellcraft Co-Requirement (Scales with Tier/CL)</span>
            <span>${elig.currentSpellcraftRank} / ${elig.requiredSpellcraftRank} Ranks</span>
          </div>
        `);
      }
      if (elig.requireFeat) {
        rows.push(`
          <div class="aeris-req-row ${elig.hasRequiredFeat ? "ok" : "missing"}">
            <span>Required Feat: ${elig.requiredFeatName}</span>
            <span>${elig.hasRequiredFeat ? "Trained" : "Missing"}</span>
          </div>
        `);
      }
      return rows.join("");
    };

    const renderGoldOnlyRow = (marketGp, isMagicItem, labelText = "Creation Gold Cost") => {
      const goldEval = evaluateCraftGoldAndMaterials(data.actor, {
        marketPriceGp: marketGp,
        isMagic: isMagicItem,
        goldDiscountPct: (data.buffInfo.goldDiscount || 0) * 100,
        gmConfig: data.gmConfig
      });
      if (!goldEval.deductGold || goldEval.rawGoldCostGp <= 0) return "";
      const ratioLabel = goldEval.baseCostPct === 33 && !isMagicItem
        ? "33% (⅓) Market"
        : `${goldEval.baseCostPct}% Market`;
      const discLabel = data.buffInfo.goldDiscount ? `, -${Math.round(data.buffInfo.goldDiscount * 100)}% Trait` : "";
      return `
        <div class="aeris-req-row ${goldEval.canAffordGold ? "ok" : "missing"}">
          <span>${formatGp(goldEval.rawGoldCostGp)} GP ${labelText} (${ratioLabel}${discLabel})</span>
          <span>Have: ${formatGp(Math.floor(goldEval.actorGoldGp))} GP</span>
        </div>
      `;
    };

    // Clear, Always-Visible Active Crafting Variables Banner (shows ALL active tool/ability/GM item/buff modifiers!)
    const activeVarPills = [];
    if (data.buffInfo.totalCheckMod) activeVarPills.push({ txt: `${data.buffInfo.totalCheckMod > 0 ? "+" : ""}${data.buffInfo.totalCheckMod} Check`, col: "#58d68d" });
    if (data.buffInfo.totalSpeedMult !== 1.0) activeVarPills.push({ txt: `${data.buffInfo.totalSpeedMult}× Speed`, col: "#5dade2" });
    if (data.buffInfo.dcReduction) activeVarPills.push({ txt: `${data.buffInfo.dcReduction > 0 ? "-" : "+"}${Math.abs(data.buffInfo.dcReduction)} DC`, col: "#f5c542" });
    if (data.buffInfo.goldDiscount) activeVarPills.push({ txt: `-${Math.round(data.buffInfo.goldDiscount * 100)}% GP Cost`, col: "#f5c542" });
    if (data.buffInfo.extraStrikes) activeVarPills.push({ txt: `+${data.buffInfo.extraStrikes} Strike${data.buffInfo.extraStrikes === 1 ? "" : "s"}`, col: "#eb984e" });
    if ((data.buffInfo.boonThreshold || 191) < 191) activeVarPills.push({ txt: `Boon ${data.buffInfo.boonThreshold}–200`, col: "#c39bd3" });
    if (data.buffInfo.tierBias) activeVarPills.push({ txt: `${data.buffInfo.tierBias > 0 ? "+" : ""}${data.buffInfo.tierBias} Quality Tier`, col: "#f5c542" });
    if (data.buffInfo.batchYieldBonus) activeVarPills.push({ txt: `+${data.buffInfo.batchYieldBonus} Batch Yield`, col: "#58d68d" });
    if (data.buffInfo.backlashReduction) activeVarPills.push({ txt: `-${data.buffInfo.backlashReduction} Backlash`, col: "#c39bd3" });

    const activeVarsBannerHtml = (activeVarPills.length > 0 || (data.buffInfo.sources || []).length > 0 || data.goldOnlyMode || data.gmConfig.requireMagicCraftingFeats) ? `
      <details style="padding:4px 9px; background:rgba(212,175,55,0.08); border:1px solid rgba(212,175,55,0.34); border-radius:6px; font-size:0.78em;">
        <summary style="cursor:pointer; display:flex; align-items:center; gap:6px; flex-wrap:wrap; list-style:none;">
          <strong style="color:var(--aeris-accent-strong); letter-spacing:0.2px;">Active Modifiers (${(data.buffInfo.sources || []).length}):</strong>
          ${data.goldOnlyMode ? `<span style="background:rgba(17,20,28,0.85); border:1px solid #f5c542; color:#f5c542; padding:1px 7px; border-radius:999px; font-weight:700;">Gold-Only Mode</span>` : ""}
          ${data.gmConfig.requireMagicCraftingFeats ? `<span style="background:rgba(17,20,28,0.85); border:1px solid #c39bd3; color:#c39bd3; padding:1px 7px; border-radius:999px; font-weight:700;">Strict Feats</span>` : ""}
          ${activeVarPills.map(p => `<span style="background:rgba(17,20,28,0.85); border:1px solid ${p.col}; color:${p.col}; padding:1px 7px; border-radius:999px; font-weight:700;">${p.txt}</span>`).join("") || (!data.goldOnlyMode && !data.gmConfig.requireMagicCraftingFeats ? `<span style="color:var(--aeris-text-muted);">Passive Unlocks Active</span>` : "")}
          <span style="margin-left:auto; color:var(--aeris-text-muted); font-size:0.9em;">Details</span>
        </summary>
        <div style="margin-top:6px; padding-top:5px; border-top:1px solid rgba(255,255,255,0.08); display:flex; flex-direction:column; gap:3px;">
          ${(data.buffInfo.sources || []).map(src => `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <span><strong>${src.name}</strong> <span style="color:var(--aeris-text-muted);">[${src.kind} · ${src.scope}]</span>${src.note ? ` — <em>${src.note}</em>` : ""}</span>
              <span style="color:var(--aeris-accent-strong); font-weight:600;">${(src.pills || []).join(" · ")}</span>
            </div>
          `).join("")}
        </div>
      </details>
    ` : "";

    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    wrapper.innerHTML = `
      <nav class="aeris-tab-bar">
        ${ta.canSee("bench") ? `
          <button type="button" class="workshop-tab-btn aeris-tab-btn ${data.activeTab === "bench" ? "active" : ""}" data-tab="bench">Craft Bench${gmLockHint("bench")}</button>
        ` : ""}
        ${ta.arcaneTabs.length > 0 ? `
          <button type="button" class="workshop-tab-btn aeris-tab-btn tab-magic ${isArcaneGroup ? "active" : ""}" data-tab="${data.lastArcaneTab || ta.arcaneTabs[0]}">Arcane Studio${data.isGM && data.gmConfig.gateWorkshopTabsBySkill !== false && !["magic", "potions", "scrolls", "wands", "wondrous"].some(k => ta.unlocked?.[k]) ? ` <span title="GM Override: Actor lacks required trade + Spellcraft ranks" style="opacity:0.7;">${getWorkshopIcon("lock", { size: 11 })}</span>` : ""}</button>
        ` : ""}
        ${ta.repairTabs.length > 0 ? `
          <button type="button" class="workshop-tab-btn aeris-tab-btn tab-repair ${isRepairGroup ? "active" : ""}" data-tab="${data.lastRepairTab || ta.repairTabs[0]}">Repair, Rework &amp; Salvage${data.repairableInventoryItems.length ? ` (${data.repairableInventoryItems.length})` : ""}${gmLockHint("repair")}</button>
        ` : ""}
        <button type="button" class="workshop-tab-btn aeris-tab-btn ${data.activeTab === "active" ? "active" : ""}" data-tab="active">Projects (${data.projects.length})</button>
        <button type="button" id="workshop-recipe-editor-btn" class="aeris-icon-btn" title="${data.isGM ? "Recipe Book & GM Recipe Editor" : "Browse Custom Recipes"}" style="color:var(--aeris-accent-strong);">
          ${getWorkshopIcon("scroll", { size: 14 })}
        </button>
        <button type="button" id="workshop-reference-btn" class="aeris-icon-btn" title="PF1e Crafting Abilities & Rules Guide">
          ${getWorkshopIcon("book", { size: 14 })}
        </button>
        <button type="button" id="workshop-refresh-cache-btn" class="aeris-icon-btn" title="Refresh Compendium Cache">
          ${getWorkshopIcon("refresh", { size: 14 })}
        </button>
        ${data.isGM ? `
          <button type="button" id="workshop-gm-settings-btn" class="aeris-icon-btn" title="GM Workshop Control Center (All Rules, Toggles & Compendiums)">
            ${getWorkshopIcon("gear", { size: 14 })}
          </button>
        ` : ""}
      </nav>
      ${isArcaneGroup && ta.arcaneTabs.length > 0 ? `
        <div style="display:flex; gap:6px; padding:4px 8px; background:rgba(155,89,182,0.08); border:1px solid rgba(155,89,182,0.28); border-radius:6px; flex-wrap:wrap; align-items:center;">
          <span style="font-size:0.75em; font-weight:700; color:var(--aeris-magic); text-transform:uppercase; letter-spacing:0.4px; margin-right:4px;">Arcane Studio:</span>
          ${ta.canSee("magic") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "magic" ? "selected" : ""}" data-tab="magic" style="${data.activeTab === "magic" ? "border-color:var(--aeris-magic); color:#e6d4ff; background:rgba(155,89,182,0.25);" : ""}">Enchant Gear${gmLockHint("magic")}</button>` : ""}
          ${ta.canSee("potions") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "potions" ? "selected" : ""}" data-tab="potions" style="${data.activeTab === "potions" ? "border-color:#2ecc71; color:#a9f5c8; background:rgba(46,204,113,0.2);" : ""}">Brew Potions${gmLockHint("potions")}</button>` : ""}
          ${ta.canSee("scrolls") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "scrolls" ? "selected" : ""}" data-tab="scrolls" style="${data.activeTab === "scrolls" ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong); background:rgba(212,175,55,0.2);" : ""}">Scribe Scrolls${gmLockHint("scrolls")}</button>` : ""}
          ${ta.canSee("wands") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "wands" ? "selected" : ""}" data-tab="wands" style="${data.activeTab === "wands" ? "border-color:#c59dff; color:#e6d4ff; background:rgba(155,89,182,0.25);" : ""}">Wands &amp; Staves${gmLockHint("wands")}</button>` : ""}
          ${ta.canSee("wondrous") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "wondrous" ? "selected" : ""}" data-tab="wondrous" style="${data.activeTab === "wondrous" ? "border-color:var(--aeris-magic); color:#e6d4ff; background:rgba(155,89,182,0.25);" : ""}">Wondrous Items${gmLockHint("wondrous")}</button>` : ""}
        </div>
      ` : isRepairGroup && ta.repairTabs.length > 0 ? `
        <div style="display:flex; gap:6px; padding:4px 8px; background:rgba(230,126,34,0.08); border:1px solid rgba(230,126,34,0.28); border-radius:6px; flex-wrap:wrap; align-items:center;">
          <span style="font-size:0.75em; font-weight:700; color:var(--aeris-warn); text-transform:uppercase; letter-spacing:0.4px; margin-right:4px;">Maintenance &amp; Recycling:</span>
          ${ta.canSee("repair") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "repair" ? "selected" : ""}" data-tab="repair" style="${data.activeTab === "repair" ? "border-color:var(--aeris-warn); color:#ffd8a8; background:rgba(230,126,34,0.22);" : ""}">Repair Damaged Gear (${data.repairableInventoryItems.length})${gmLockHint("repair")}</button>` : ""}
          ${ta.canSee("rework") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "rework" ? "selected" : ""}" data-tab="rework" style="${data.activeTab === "rework" ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong); background:rgba(212,175,55,0.22);" : ""}">Rework / Reforge (${data.reworkableInventoryItems.length})${gmLockHint("rework")}</button>` : ""}
          ${ta.canSee("salvage") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "salvage" ? "selected" : ""}" data-tab="salvage" style="${data.activeTab === "salvage" ? "border-color:#2ecc71; color:#a9f5c8; background:rgba(46,204,113,0.2);" : ""}">Salvage &amp; Disenchant (${data.salvageableInventoryItems.length})${gmLockHint("salvage")}</button>` : ""}
        </div>
      ` : ""}
      ${activeVarsBannerHtml}
      ${!ta.hasAnyStation ? `
        <div class="aeris-callout" style="border-left-color:var(--aeris-warn);">
          <strong>No Crafting Skills Trained Yet:</strong> ${data.actor.name} does not currently have ranks in a Craft or Profession skill. Train a Craft or Profession discipline (plus Spellcraft for magical crafting) to unlock Workshop stations.
        </div>
      ` : ""}

      ${data.activeTab === "bench" ? `
        <div class="aeris-columns">
          <div class="aeris-col aeris-panel" style="flex:1.05;">
            <div style="display:flex; gap:8px;">
              <div style="flex:1;">
                <label class="aeris-field-label">Craft Discipline</label>
                <select id="workshop-discipline-select" style="width:100%;">${discOpts}</select>
              </div>
              <div style="flex:0.8;">
                <label class="aeris-field-label">Sort By</label>
                <select id="workshop-sort-select" style="width:100%;">
                  <option value="name_asc" ${data.recipeSortBy === "name_asc" ? "selected" : ""}>Name (A-Z)</option>
                  <option value="dc_asc" ${data.recipeSortBy === "dc_asc" ? "selected" : ""}>DC (Lowest)</option>
                  <option value="dc_desc" ${data.recipeSortBy === "dc_desc" ? "selected" : ""}>DC (Highest)</option>
                  <option value="price_asc" ${data.recipeSortBy === "price_asc" ? "selected" : ""}>Price (Lowest)</option>
                  <option value="price_desc" ${data.recipeSortBy === "price_desc" ? "selected" : ""}>Price (Highest)</option>
                </select>
              </div>
            </div>

            <div class="aeris-search-wrap">
              <input type="text" id="workshop-search-input" value="${data.searchTerm}" placeholder="Search blueprints...">
              <span id="workshop-item-count" class="aeris-count-pill">${data.items.length} items</span>
            </div>

            <label style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:0.78em; color:var(--aeris-text-muted); cursor:pointer; padding:2px 2px 0;">
              <span style="display:flex; align-items:center; gap:6px; font-weight:600; color:var(--aeris-text);">
                <input type="checkbox" id="workshop-have-materials-cb" ${data.onlyCraftable ? "checked" : ""}>
                <span>Have Materials Only</span>
              </span>
              <span>${data.isMasterwork ? "Masterwork" : "Standard"} · ${data.validMaterials[data.selectedMaterial]?.name || "Base"}</span>
            </label>

            <div id="workshop-blueprint-list" class="aeris-list"></div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title">Blueprint & Material Requirements</div>

            ${data.selectedBaseItem ? `
              <div style="display:flex; flex-direction:column; gap:8px; font-size:0.84em;">
                <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                  <img src="${data.selectedBaseItem.img || "icons/svg/item-bag.svg"}" width="36" height="36" style="border-radius:5px; border:1px solid var(--aeris-accent);" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" />
                  <div style="min-width:0; flex:1;">
                    <strong style="font-size:1.05em; color:var(--aeris-accent-strong); display:block;">${data.selectedBaseItem.name}</strong>
                    <span style="color:var(--aeris-text-muted); font-size:0.9em;">Base Price: ${formatGp(selectedBaseGp)} GP &nbsp;|&nbsp; Target Goal: ${formatGp(selectedGoalGp)} GP</span>
                  </div>
                  ${data.isGM && !data.selectedBaseItem.isRefiningRecipe && !data.selectedBaseItem.isToolBlueprint ? `
                    <button type="button" id="workshop-edit-selected-recipe-btn" class="aeris-btn-mini" style="flex-shrink:0;" title="GM: Customize this item's materials, DC, price & disciplines">Edit Recipe</button>
                  ` : ""}
                </div>

                ${(!data.selectedBaseItem.isRefiningRecipe && !data.selectedBaseItem.isToolBlueprint && !data.isSelectedBaseWondrous) ? `
                  <div style="display:flex; gap:8px;">
                    ${selectedBaseSupportsMw ? `
                      <div style="flex:1;">
                        <label class="aeris-field-label">Special Material</label>
                        <select id="workshop-material-select" style="width:100%;">${matOpts}</select>
                      </div>
                    ` : ""}
                    <div style="flex:1;">
                      <label class="aeris-field-label">Pacing (Accelerated DC)</label>
                      <select id="workshop-acc-dc" style="width:100%;">
                        <option value="0" ${data.acceleratedDcBonus === 0 ? "selected" : ""}>Standard DC (+0)</option>
                        <option value="50" ${data.acceleratedDcBonus === 50 ? "selected" : ""}>Accelerated (+50 DC)</option>
                        <option value="100" ${data.acceleratedDcBonus === 100 ? "selected" : ""}>Rapid Rush (+100 DC)</option>
                      </select>
                    </div>
                  </div>

                  ${selectedBaseSupportsMw ? `
                    <label style="display:flex; align-items:center; gap:6px; font-weight:600; cursor:pointer;">
                      <input type="checkbox" id="workshop-is-masterwork" ${data.isMasterwork ? "checked" : ""}>
                      <span>Masterwork Quality (Requires Masterwork Tool &amp; Refined Stock, +300 GP)</span>
                    </label>
                  ` : selectedBaseIsPoison ? (() => {
                    const effRank = Math.max(data.currentDiscipline?.rank || 0, data.poisonSkill?.rank || 0);
                    return `
                      <div class="aeris-card" style="border-left:3px solid #9b59b6; display:flex; flex-direction:column; gap:6px;">
                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                          <div>
                            <label class="aeris-field-label" style="color:#c39bd3;">Master Venomcraft Tier (Rank: ${effRank})</label>
                            <select id="workshop-venom-tier" style="width:100%;">
                              ${Object.values(VENOMCRAFT_TIERS).map(t => {
                                const locked = !data.isGM && effRank < t.minRanks;
                                return `<option value="${t.id}" ${data.venomTier === t.id ? "selected" : ""} ${locked ? "disabled" : ""}>${t.label}${locked ? ` [Need ${t.minRanks}]` : ""}</option>`;
                              }).join("")}
                            </select>
                          </div>
                          <div>
                            <label class="aeris-field-label" style="color:#c39bd3;">Delivery Vector Conversion</label>
                            <select id="workshop-venom-delivery" style="width:100%;">
                              ${Object.values(VENOM_DELIVERY_MODS).map(d => `<option value="${d.id}" ${data.venomDelivery === d.id ? "selected" : ""}>${d.label}${d.dcAdd ? ` (+${d.dcAdd} DC)` : ""}</option>`).join("")}
                            </select>
                          </div>
                        </div>
                        <div style="font-size:0.78em; color:var(--aeris-text-muted);">${activeVenomTierObj.summary}${activeVenomDelObj.dcAdd ? ` · <strong>${activeVenomDelObj.tag}:</strong> ${activeVenomDelObj.effect}` : ""}</div>
                      </div>
                    `;
                  })() : data.selectedBaseItem.isHearthRecipe ? `
                    <div class="aeris-callout" style="border-left-color:#e67e22;">
                      <strong>Hearth &amp; Campfire Buff Meal:</strong> ${data.selectedBaseItem.hearthDesc || ""}
                    </div>
                  ` : selectedBaseIsAlchemy && data.gmConfig.enableEnhancedAlchemy !== false ? (() => {
                    const alchKind = detectAlchemicalItemKind(data.selectedBaseItem);
                    const effRank = Math.max(data.currentDiscipline?.rank || 0, data.alchemySkill?.rank || 0);
                    const availInfs = Object.values(ALCHEMY_INFUSIONS).filter(inf => inf.appliesTo.includes(alchKind) || inf.appliesTo.includes("alchemical"));
                    return `
                      <div class="aeris-card" style="border-left:3px solid #2ecc71; display:flex; flex-direction:column; gap:6px;">
                        <div>
                          <label class="aeris-field-label" style="color:#2ecc71;">Alchemical Potency &amp; Arcane Infusion Tier (Your Alchemy Rank: ${effRank})</label>
                          <select id="workshop-alchemy-tier" style="width:100%;">
                            ${Object.values(ALCHEMY_POTENCY_TIERS).map(t => {
                              const locked = !data.isGM && effRank < t.minRanks;
                              return `<option value="${t.id}" ${data.alchemyTier === t.id ? "selected" : ""} ${locked ? "disabled" : ""}>${t.label}${locked ? ` [Need ${t.minRanks} Ranks]` : ""}</option>`;
                            }).join("")}
                          </select>
                          <div style="font-size:0.78em; color:var(--aeris-text-muted); margin-top:3px;">${activeAlchTierObj.summary}</div>
                        </div>
                        ${data.gmConfig.enableAlchemyInfusions !== false && activeAlchTierObj.maxInfusions > 0 ? `
                          <div>
                            <label class="aeris-field-label" style="color:var(--aeris-magic);">Enchanted Alchemy Infusions (${activeAlchInfKeys.length}/${activeAlchTierObj.maxInfusions} selected)</label>
                            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px; font-size:0.78em;">
                              ${availInfs.map(inf => {
                                const on = data.alchemyInfusions.has(inf.id);
                                const atCap = !on && activeAlchInfKeys.length >= activeAlchTierObj.maxInfusions;
                                return `
                                  <label title="${inf.effect}" style="display:flex; align-items:center; justify-content:space-between; gap:4px; padding:4px 6px; border-radius:4px; background:${on ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${on ? "var(--aeris-magic)" : "var(--aeris-border)"}; cursor:${atCap ? "not-allowed" : "pointer"}; opacity:${atCap ? 0.5 : 1};">
                                    <span style="display:flex; align-items:center; gap:4px;"><input type="checkbox" class="workshop-alchemy-inf-cb" value="${inf.id}" ${on ? "checked" : ""} ${atCap ? "disabled" : ""}> <strong>${inf.tag}</strong></span>
                                    <span class="aeris-price-badge" style="font-size:0.85em;">+${inf.dcAdd} DC</span>
                                  </label>
                                `;
                              }).join("")}
                            </div>
                          </div>
                        ` : ""}
                      </div>
                    `;
                  })() : `<div style="font-size:0.8em; color:var(--aeris-text-muted);">Consumable / Trade Item — Standard craftsmanship (Masterwork steel surcharges do not apply).</div>`}
                ` : data.isSelectedBaseWondrous ? `
                  <div class="aeris-callout callout-magic">
                    <div><strong>High-Rank Craft Crossover (Wondrous Item · CL ${data.baseItemMetrics.cl || 1}):</strong> Unlocked because your <strong>${data.currentDiscipline.label}</strong> reached ${data.gmConfig.wondrousCrossoverMinRank ?? 50}+ ranks!</div>
                    <div style="margin-top:3px; color:var(--aeris-text-muted);">Crafted directly with your Craft skill + Arcane Residue at ${data.gmConfig.wondrousBaseGpPerHr ?? 125} GP/hr.</div>
                  </div>
                ` : data.selectedBaseItem.isToolBlueprint ? `
                  <div class="aeris-callout">
                    <div><strong>Artisan Tool Blueprint (${data.selectedBaseItem.toolTier === "magic" ? "Runeforged · +50 Check & 1.25× Speed" : data.selectedBaseItem.toolTier === "masterwork" ? "Masterwork · +20 Check & Unlocks MW Crafting" : "Standard · Unlocks Trade Crafting"}):</strong> ${data.selectedBaseItem.toolDesc || ""}</div>
                    <div style="margin-top:3px; color:var(--aeris-text-muted);"><em>Tool Prereq:</em> ${data.selectedBaseItem.requiredToolTier === "none" ? "None — can be bootstrapped without existing tools!" : data.selectedBaseItem.requiredToolTier === "standard" ? "Requires a Standard Tool (NOT Masterwork)." : "Requires a Masterwork Tool."}</div>
                  </div>
                ` : `
                  <div class="aeris-callout">Refining recipe: Treats raw stock into refined components for masterwork forging.</div>
                `}

                ${data.limitBreakInfo.available ? `
                  <div class="aeris-callout callout-magic">
                    <label style="display:flex; align-items:center; gap:6px; font-weight:700; cursor:pointer; color:var(--aeris-magic);">
                      <input type="checkbox" id="workshop-limit-break" ${data.applyLimitBreak ? "checked" : ""}>
                      <span>Artisan Limit-Break (${data.limitBreakInfo.remaining}/${data.limitBreakInfo.maxDaily} Uses: Tier ±5 / ±35% Variance)</span>
                    </label>
                  </div>
                ` : ""}

                <div>
                  <label class="aeris-field-label">Required Artisan Tool & Station</label>
                  <div class="aeris-req-list">
                    ${data.toolInfo?.required ? `
                      <div class="aeris-req-row ${data.toolInfo.satisfied || !data.requireTradeTools ? "ok" : "missing"}">
                        <span>${data.toolInfo.satisfied ? data.toolInfo.matchedItem.name : `${data.toolInfo.requiredToolLabel || data.toolInfo.toolName} (${data.requireTradeTools ? "Required" : "Optional"})`}</span>
                        <span>${data.toolInfo.satisfied ? (data.toolInfo.tier === "magic" ? "Runeforged (+50 / 1.25×)" : data.toolInfo.tier === "masterwork" ? "Masterwork (+20)" : "Standard") : data.toolInfo.tierInsufficient ? `Have ${data.toolInfo.tier} — Need ${data.toolInfo.requiredTier}` : "Missing"}</span>
                      </div>
                    ` : `
                      <div class="aeris-req-row ok">
                        <span> ${data.selectedBaseItem?.isToolBlueprint ? "Bootstrap Tool Recipe (No Tool Required)" : data.selectedBaseItem?.isRefiningRecipe ? "Material Refining (No Specialized Tool Required)" : "General Crafting (No Specialized Tool Required)"}</span>
                        <span>Ready</span>
                      </div>
                    `}
                    ${data.stationInfo?.enforced ? `
                      <div class="aeris-req-row ${data.stationInfo.allowed ? "ok" : "missing"}">
                        <span>Workbench: ${data.stationInfo.allowed ? data.stationInfo.matchedStation : `${data.stationInfo.requiredLabel} (${data.stationInfo.maxFeet} ft)`}</span>
                        <span>${data.stationInfo.allowed ? "In Range" : "Out of Range"}</span>
                      </div>
                    ` : ""}
                  </div>
                </div>

                <div>
                  <label class="aeris-field-label">${data.goldOnlyMode ? "Crafting Gold Cost (Gold-Only Mode)" : "Required Inventory Materials"}</label>
                  <div class="aeris-req-list">
                    ${data.goldOnlyMode ? `
                      <div class="aeris-req-row ok">
                        <span>Gold-Only Mode Active — Physical materials skipped</span>
                        <span>Classic GP Sink</span>
                      </div>
                    ` : data.ingredientsInfo.list.map(ing => `
                      <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                        <span>${ing.qty}× ${ing.label}</span>
                        <span>Have: ${ing.available}</span>
                      </div>
                    `).join("")}
                    ${!data.selectedBaseItem.isRefiningRecipe ? renderGoldOnlyRow(selectedGoalGp, Boolean(data.isSelectedBaseWondrous), "Raw Material Cost") : ""}
                  </div>
                </div>

                ${!data.goldOnlyMode ? `
                  <div class="aeris-card">
                    <label class="aeris-field-label" style="margin-bottom:5px;">Inventory Crafting Stock (${data.suppliesGrid.length} items)</label>
                    <div class="aeris-supplies-grid">
                      ${suppliesGridHtml}
                    </div>
                  </div>
                ` : ""}

                <div class="aeris-callout">
                  <div><strong>Formula Breakdown:</strong> Base DC ${data.baseItemMetrics.dc}${alchDcExtra ? ` + Alchemy Tier/Infusions (+${alchDcExtra})` : ""} + Pacing (+${(data.selectedBaseItem.isRefiningRecipe || data.selectedBaseItem.isToolBlueprint) ? 0 : data.acceleratedDcBonus}) = <strong style="color:var(--aeris-accent-strong);">Total DC ${(data.selectedBaseItem.isRefiningRecipe || data.selectedBaseItem.isToolBlueprint) ? data.selectedBaseItem.dc : data.baseItemMetrics.dc + alchDcExtra + data.acceleratedDcBonus}</strong></div>
                  <div><strong>Independent Variance:</strong> ${selectedBaseIsAlchemy ? "Potency, Save DC & Batch Yield (+1 Bonus Flask on Tier +3/+4) roll independently." : "Each stat facet rolls independently in the completion card"} · Nat ${data.buffInfo.boonThreshold || 191}–200 = 150% Eureka Surge · Miss &lt;50 = 40% Rough Work</div>
                  <div><strong>Buffs Applied:</strong> +${data.buffInfo.totalCheckMod} Check${data.buffInfo.toolCheckBonus ? ` (+${data.buffInfo.toolCheckBonus} Tool)` : ""}${data.buffInfo.abilityCheckBonus ? ` (+${data.buffInfo.abilityCheckBonus} Feats)` : ""} · ${data.buffInfo.totalSpeedMult}× Speed · Rank Mastery ${Math.min(3.0, 1.0 + ((data.currentDiscipline?.rank || 0) / 60)).toFixed(2)}×</div>
                  ${data.buffInfo.activeAbilities?.length ? `<div style="color:var(--aeris-accent-strong); margin-top:2px;"><strong>PF1e Abilities:</strong> ${data.buffInfo.activeAbilities.join(" · ")}</div>` : ""}
                </div>
              </div>

              ${(() => {
                const toolBlocked = data.requireTradeTools && data.toolInfo?.required && !data.toolInfo.satisfied;
                const stationBlocked = data.stationInfo?.enforced && !data.stationInfo.allowed;
                const goldEval = evaluateCraftGoldAndMaterials(data.actor, {
                  marketPriceGp: data.selectedBaseItem.isRefiningRecipe ? 0 : selectedGoalGp,
                  isMagic: Boolean(data.isSelectedBaseWondrous),
                  goldDiscountPct: (data.buffInfo.goldDiscount || 0) * 100,
                  gmConfig: data.gmConfig
                });
                const matBlocked = !goldEval.skipMaterials && !data.ingredientsInfo.allSatisfied;
                const gpBlocked = !goldEval.canAffordGold;
                const blocked = toolBlocked || stationBlocked || matBlocked || gpBlocked;
                const label = stationBlocked
                  ? `Must Be Near ${data.stationInfo.requiredLabel}`
                  : toolBlocked
                    ? `Need Tool: ${data.toolInfo.requiredToolLabel || data.toolInfo.toolName}`
                    : matBlocked
                      ? "Missing Required Ingredients in Inventory"
                      : gpBlocked
                        ? `Insufficient Gold (Need ${formatGp(goldEval.rawGoldCostGp)} GP)`
                        : goldEval.goldOnly && goldEval.rawGoldCostGp > 0
                          ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP & Begin Project`
                          : goldEval.rawGoldCostGp > 0
                            ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP + Materials & Begin`
                            : "Consume Materials & Begin Project";
                const benchDcEff = (data.selectedBaseItem.isRefiningRecipe || data.selectedBaseItem.isToolBlueprint) ? data.selectedBaseItem.dc : (data.baseItemMetrics.dc + alchDcExtra + data.acceleratedDcBonus);
                const qcBench = estimateQuickHours({
                  targetGp: selectedGoalGp,
                  dc: benchDcEff,
                  skillMod: (data.currentDiscipline?.mod || 0) + (data.buffInfo?.totalCheckMod || 0),
                  skillRank: data.currentDiscipline?.rank || 0,
                  speedMult: data.buffInfo?.totalSpeedMult || 1,
                  isMagic: Boolean(data.isSelectedBaseWondrous)
                });
                return `
                  <div style="display:flex; gap:8px; margin-top:auto;">
                    <button type="button" id="start-project-btn" class="aeris-btn-primary" ${blocked ? "disabled" : ""} style="flex:1;">
                      ${label}
                    </button>
                    ${qcBench.eligible ? `
                      <button type="button" id="quick-craft-bench-btn" class="aeris-btn-mini" data-hours="${qcBench.estHours}" ${blocked ? "disabled" : ""} title="1-Shift Quick Craft: deducts resources, rolls the shift, and runs 100% full independent facet variance immediately!" style="border-color:var(--aeris-success); color:#a9f5c8; background:rgba(46,204,113,0.16); font-weight:700; padding:0 12px;">
                        Quick Craft (${qcBench.estHours}h)
                      </button>
                    ` : ""}
                  </div>
                `;
              })()}
            ` : '<div class="aeris-empty-state" style="margin-top:60px;">Select a blueprint on the left to inspect required materials and DC.</div>'}
          </div>
        </div>
      ` : data.activeTab === "potions" ? `
        <div class="aeris-columns">
          <div class="aeris-col aeris-panel" style="flex:1.05;">
            <div style="display:flex; gap:8px;">
              <div style="flex:1;">
                <label class="aeris-field-label">Spell Level (Max Lv ${data.maxPotionSpellLevel})</label>
                <select id="potion-level-filter" style="width:100%;">
                  <option value="all" ${data.potionLevelFilter === "all" ? "selected" : ""}>All Brewable (Lv 0–${data.maxPotionSpellLevel})</option>
                  ${Array.from({ length: data.maxPotionSpellLevel + 1 }, (_, lv) => `<option value="${lv}" ${String(data.potionLevelFilter) === String(lv) ? "selected" : ""}>Level ${lv} Spells</option>`).join("")}
                </select>
              </div>
              <div style="flex:1;">
                <label class="aeris-field-label">Alchemy Skill</label>
                <div class="aeris-count-pill" style="display:block; text-align:center; padding:5px;">
                  ${data.alchemySkill.mod >= 0 ? "+" : ""}${data.alchemySkill.mod} (${data.alchemySkill.rank} Ranks)
                </div>
              </div>
            </div>
            <div class="aeris-search-wrap">
              <input type="text" id="potion-search-input" value="${data.potionSearchTerm}" placeholder="Search spells to brew (Cure, Barkskin, Haste, Shield...)">
              <span id="workshop-potion-count" class="aeris-count-pill">0 spells</span>
            </div>
            <div id="workshop-potion-list" class="aeris-list"></div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title" style="color:#2ecc71;">Master Alchemy — Spell Potion Brewing</div>
            ${data.selectedPotionSpell && data.potionPlan ? (() => {
              const plan = data.potionPlan;
              const effRank = data.gmConfig.requireTradeForMagicCrafting !== false ? (data.alchemySkill.rank || 0) : Math.max(data.alchemySkill.rank || 0, data.spellcraftSkill.rank || 0);
              const potionInfs = Object.values(ALCHEMY_INFUSIONS).filter(inf => inf.appliesTo.includes("potion"));
              const activeInfCount = Array.from(data.potionInfusions || []).length;
              const elig = data.potionEligibility;
              const eligBlocked = elig && !elig.allowed && !data.isGM;
              const toolBlocked = data.requireTradeTools && data.potionToolInfo?.required && !data.potionToolInfo.satisfied;
              const stationBlocked = data.potionStationInfo?.enforced && !data.potionStationInfo.allowed;
              const goldEval = evaluateCraftGoldAndMaterials(data.actor, {
                marketPriceGp: plan.targetGp,
                isMagic: true,
                goldDiscountPct: (data.buffInfo.goldDiscount || 0) * 100,
                gmConfig: data.gmConfig
              });
              const matBlocked = !goldEval.skipMaterials && !data.potionIngredients.allSatisfied;
              const unlockBlocked = eligBlocked || (!elig && !data.potionUnlocked && !data.isGM);
              const gpBlocked = !goldEval.canAffordGold;
              const disabled = unlockBlocked || stationBlocked || toolBlocked || matBlocked || gpBlocked;
              const btnLbl = eligBlocked
                ? elig.reasons[0]
                : unlockBlocked
                  ? "Requires Craft (Alchemy) + Spellcraft Ranks"
                  : stationBlocked
                    ? `Must Be Near ${data.potionStationInfo.requiredLabel}`
                    : toolBlocked
                      ? `Need ${data.potionToolInfo.requiredToolLabel}`
                      : matBlocked
                        ? "Missing Required Botanical / Alchemical Ingredients"
                        : gpBlocked
                          ? `Insufficient Gold (Need ${formatGp(goldEval.rawGoldCostGp)} GP)`
                          : goldEval.goldOnly && goldEval.rawGoldCostGp > 0
                            ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP & Brew Potion`
                            : goldEval.rawGoldCostGp > 0
                              ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP + Ingredients & Brew Potion`
                              : "Consume Ingredients & Begin Brewing Potion";
              return `
                <div style="display:flex; flex-direction:column; gap:8px; font-size:0.84em;">
                  <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                    <img src="${data.selectedPotionSpell.img || "icons/svg/acid.svg"}" width="36" height="36" style="border-radius:5px; border:1px solid #2ecc71;" onerror="this.onerror=null;this.src='icons/svg/acid.svg';" />
                    <div style="min-width:0; flex:1;">
                      <strong style="font-size:1.05em; color:var(--aeris-accent-strong); display:block;">${plan.tier.prefix}Potion of ${data.selectedPotionSpell.name}</strong>
                      <span style="color:var(--aeris-text-muted); font-size:0.9em;">Spell Lv ${plan.meta.spellLevel} · Eff. CL ${plan.effCl} · Market Value: ${formatGp(plan.targetGp)} GP</span>
                    </div>
                  </div>

                  <div style="display:grid; grid-template-columns: 0.7fr 1.3fr; gap:8px;">
                    <div>
                      <label class="aeris-field-label">Base Caster Level (Min ${plan.meta.minCl})</label>
                      <input type="number" id="potion-cl-input" value="${data.potionCl}" min="${plan.meta.minCl}" max="20" step="1" style="width:100%;">
                    </div>
                    <div>
                      <label class="aeris-field-label">Alchemical Potency Tier</label>
                      <select id="potion-tier-select" style="width:100%;" ${data.gmConfig.enableEnhancedAlchemy === false ? "disabled" : ""}>
                        ${Object.values(ALCHEMY_POTENCY_TIERS).map(t => {
                          const locked = !data.isGM && effRank < t.minRanks;
                          return `<option value="${t.id}" ${data.potionTier === t.id ? "selected" : ""} ${locked ? "disabled" : ""}>${t.label}${locked ? ` [Need ${t.minRanks} Ranks]` : ""}</option>`;
                        }).join("")}
                      </select>
                    </div>
                  </div>

                  ${data.gmConfig.enableAlchemyInfusions !== false && plan.tier.maxInfusions > 0 ? `
                    <div class="aeris-card" style="border-left:3px solid var(--aeris-magic);">
                      <label class="aeris-field-label" style="color:var(--aeris-magic);">Enchanted Alchemy Infusions (${activeInfCount}/${plan.tier.maxInfusions})</label>
                      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px; font-size:0.8em;">
                        ${potionInfs.map(inf => {
                          const on = data.potionInfusions.has(inf.id);
                          const atCap = !on && activeInfCount >= plan.tier.maxInfusions;
                          return `
                            <label title="${inf.effect}" style="display:flex; align-items:center; justify-content:space-between; gap:4px; padding:4px 6px; border-radius:4px; background:${on ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${on ? "var(--aeris-magic)" : "var(--aeris-border)"}; cursor:${atCap ? "not-allowed" : "pointer"}; opacity:${atCap ? 0.5 : 1};">
                              <span style="display:flex; align-items:center; gap:4px;"><input type="checkbox" class="potion-inf-cb" value="${inf.id}" ${on ? "checked" : ""} ${atCap ? "disabled" : ""}> <strong>${inf.tag}</strong></span>
                              <span class="aeris-price-badge">+${inf.dcAdd} DC</span>
                            </label>
                          `;
                        }).join("")}
                      </div>
                    </div>
                  ` : ""}

                  <div>
                    <label class="aeris-field-label">Trade, Spellcraft &amp; Tool Prerequisites</label>
                    <div class="aeris-req-list">
                      ${renderMagicEligRows(elig, "Craft (Alchemy)")}
                      <div class="aeris-req-row ${data.potionToolInfo?.satisfied || !data.requireTradeTools ? "ok" : "missing"}">
                        <span>${data.potionToolInfo?.satisfied ? data.potionToolInfo.matchedItem.name : `${data.potionToolInfo?.requiredToolLabel || "Alchemist's Lab / Kit"}`}</span>
                        <span>${data.potionToolInfo?.satisfied ? data.potionToolInfo.tier : "Missing"}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label class="aeris-field-label">${data.goldOnlyMode ? "Brewing Gold Cost (Gold-Only Mode)" : "Precise Brewing Ingredients (Matched to Spell School)"}</label>
                    <div class="aeris-req-list">
                      ${data.goldOnlyMode ? `
                        <div class="aeris-req-row ok">
                          <span>Gold-Only Mode Active — Physical ingredients skipped</span>
                          <span>Classic GP Sink</span>
                        </div>
                      ` : data.potionIngredients.list.map(ing => `
                        <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                          <span>${ing.qty}× ${ing.label}</span>
                          <span>Have: ${ing.available}</span>
                        </div>
                      `).join("")}
                      ${renderGoldOnlyRow(plan.targetGp, true, "Brewing Cost")}
                    </div>
                  </div>

                  <div class="aeris-callout">
                    <div><strong>Brewing DC:</strong> <strong style="color:#2ecc71;">DC ${plan.dc}</strong> · <strong>Formula:</strong> 50 × SL ${plan.meta.spellLevel} × CL ${plan.baseCl} × ${plan.tier.priceMult}×</div>
                    <div><strong>Roll Variance on Completion:</strong> Potency/Healing, Save DC, and Batch Yield (${data.gmConfig.enableAlchemyBatchYield !== false ? "Tier +3/+4 yields +1 Bonus Dose!" : "Yield bonus disabled"}) roll independently!</div>
                  </div>
                </div>
                ${(() => {
                  const qcPot = estimateQuickHours({
                    targetGp: plan.targetGp,
                    dc: plan.dc,
                    skillMod: (data.alchemySkill?.mod || 0) + (data.buffInfo?.totalCheckMod || 0),
                    skillRank: Math.max(data.alchemySkill?.rank || 0, data.spellcraftSkill?.rank || 0),
                    speedMult: data.buffInfo?.totalSpeedMult || 1,
                    isMagic: true
                  });
                  return `
                    <div style="display:flex; gap:8px; margin-top:auto;">
                      <button type="button" id="start-potion-project-btn" class="aeris-btn-primary" ${disabled ? "disabled" : ""} style="flex:1;">
                        ${btnLbl}
                      </button>
                      ${qcPot.eligible ? `
                        <button type="button" id="quick-craft-potion-btn" class="aeris-btn-mini" data-hours="${qcPot.estHours}" ${disabled ? "disabled" : ""} title="1-Shift Quick Craft with full independent potion variance rolls!" style="border-color:var(--aeris-success); color:#a9f5c8; background:rgba(46,204,113,0.16); font-weight:700; padding:0 12px;">
                          Quick Craft (${qcPot.estHours}h)
                        </button>
                      ` : ""}
                    </div>
                  `;
                })()}
              `;
            })() : '<div class="aeris-empty-state" style="margin-top:60px;">Select a spell on the left to brew a Potion with precise botanical ingredients, Potency Tiers, and Enchanted Alchemy Infusions.</div>'}
          </div>
        </div>
      ` : data.activeTab === "scrolls" ? `
        <div class="aeris-columns">
          <div class="aeris-col aeris-panel" style="flex:1.05;">
            <div style="display:flex; gap:8px;">
              <div style="flex:1;">
                <label class="aeris-field-label">Spell Circle</label>
                <select id="scroll-level-filter" style="width:100%;">
                  <option value="all" ${data.scrollLevelFilter === "all" ? "selected" : ""}>All Spell Levels (0–9)</option>
                  ${Array.from({ length: 10 }, (_, lv) => `<option value="${lv}" ${String(data.scrollLevelFilter) === String(lv) ? "selected" : ""}>Level ${lv} Spells</option>`).join("")}
                </select>
              </div>
              <div style="flex:1;">
                <label class="aeris-field-label">Calligraphy Skill</label>
                <div class="aeris-count-pill" style="display:block; text-align:center; padding:5px;">
                  ${data.calligraphySkill.mod >= 0 ? "+" : ""}${data.calligraphySkill.mod} (${data.calligraphySkill.rank} Ranks)
                </div>
              </div>
            </div>
            <div class="aeris-search-wrap">
              <input type="text" id="scroll-search-input" value="${data.scrollSearchTerm}" placeholder="Search spells to scribe (Fireball, Fly, Heal, Teleport...)">
              <span id="workshop-scroll-count" class="aeris-count-pill">0 spells</span>
            </div>
            <div id="workshop-scroll-list" class="aeris-list"></div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title" style="color:var(--aeris-accent-strong);">Calligraphy &amp; Spell Scroll Scribing</div>
            ${data.selectedScrollSpell && data.scrollPlan ? (() => {
              const plan = data.scrollPlan;
              const effRank = (data.gmConfig.requireTradeForMagicCrafting !== false || data.gmConfig.calligraphyControlsScrolls !== false)
                ? (data.calligraphySkill.rank || 0)
                : Math.max(data.calligraphySkill.rank || 0, data.spellcraftSkill.rank || 0);
              const activeFlCount = Array.from(data.scrollFlourishes || []).length;
              const elig = data.scrollEligibility;
              const eligBlocked = elig && !elig.allowed && !data.isGM;
              const toolBlocked = data.requireTradeTools && data.scrollToolInfo?.required && !data.scrollToolInfo.satisfied;
              const stationBlocked = data.scrollStationInfo?.enforced && !data.scrollStationInfo.allowed;
              const goldEval = evaluateCraftGoldAndMaterials(data.actor, {
                marketPriceGp: plan.targetGp,
                isMagic: true,
                goldDiscountPct: (data.buffInfo.goldDiscount || 0) * 100,
                gmConfig: data.gmConfig
              });
              const matBlocked = !goldEval.skipMaterials && !data.scrollIngredients.allSatisfied;
              const unlockBlocked = eligBlocked || (!elig && !data.scrollUnlocked && !data.isGM);
              const gpBlocked = !goldEval.canAffordGold;
              const disabled = unlockBlocked || stationBlocked || toolBlocked || matBlocked || gpBlocked;
              const btnLbl = eligBlocked
                ? elig.reasons[0]
                : unlockBlocked
                  ? "Requires Craft (Calligraphy) + Spellcraft Ranks"
                  : stationBlocked
                    ? `Must Be Near ${data.scrollStationInfo.requiredLabel}`
                    : toolBlocked
                      ? `Need ${data.scrollToolInfo.requiredToolLabel}`
                      : matBlocked
                        ? "Missing Required Vellum, Ink, or Residue"
                        : gpBlocked
                          ? `Insufficient Gold (Need ${formatGp(goldEval.rawGoldCostGp)} GP)`
                          : goldEval.goldOnly && goldEval.rawGoldCostGp > 0
                            ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP & Scribe Scroll`
                            : goldEval.rawGoldCostGp > 0
                              ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP + Ink/Vellum & Scribe Scroll`
                              : "Consume Vellum & Ink and Begin Scribing Scroll";
              return `
                <div style="display:flex; flex-direction:column; gap:8px; font-size:0.84em;">
                  <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                    <img src="${data.selectedScrollSpell.img || "icons/svg/book.svg"}" width="36" height="36" style="border-radius:5px; border:1px solid var(--aeris-accent);" onerror="this.onerror=null;this.src='icons/svg/book.svg';" />
                    <div style="min-width:0; flex:1;">
                      <strong style="font-size:1.05em; color:var(--aeris-accent-strong); display:block;">${plan.tier.prefix}Scroll of ${data.selectedScrollSpell.name}</strong>
                      <span style="color:var(--aeris-text-muted); font-size:0.9em;">${plan.tradition.toUpperCase()} · Lv ${plan.meta.spellLevel} · Eff. CL ${plan.effCl} · Value: ${formatGp(plan.targetGp)} GP</span>
                    </div>
                  </div>

                  <div style="display:grid; grid-template-columns: 0.7fr 0.8fr 1.2fr; gap:6px;">
                    <div>
                      <label class="aeris-field-label">Base CL (Min ${plan.meta.minCl})</label>
                      <input type="number" id="scroll-cl-input" value="${data.scrollCl}" min="${plan.meta.minCl}" max="20" step="1" style="width:100%;">
                    </div>
                    <div>
                      <label class="aeris-field-label">Tradition</label>
                      <select id="scroll-tradition-select" style="width:100%;">
                        <option value="arcane" ${data.scrollTradition === "arcane" ? "selected" : ""}>Arcane</option>
                        <option value="divine" ${data.scrollTradition === "divine" ? "selected" : ""}>Divine</option>
                        <option value="psychic" ${data.scrollTradition === "psychic" ? "selected" : ""}>Psychic</option>
                      </select>
                    </div>
                    <div>
                      <label class="aeris-field-label">Calligraphy Script Tier</label>
                      <select id="scroll-tier-select" style="width:100%;" ${data.gmConfig.enableIlluminatedScrolls === false ? "disabled" : ""}>
                        ${Object.values(CALLIGRAPHY_SCROLL_TIERS).map(t => {
                          const locked = !data.isGM && effRank < t.minRanks;
                          return `<option value="${t.id}" ${data.scrollTier === t.id ? "selected" : ""} ${locked ? "disabled" : ""}>${t.label}${locked ? ` [Need ${t.minRanks} Ranks]` : ""}</option>`;
                        }).join("")}
                      </select>
                    </div>
                  </div>

                  ${data.gmConfig.enableIlluminatedScrolls !== false && plan.tier.maxFlourishes > 0 ? `
                    <div class="aeris-card" style="border-left:3px solid var(--aeris-accent);">
                      <label class="aeris-field-label" style="color:var(--aeris-accent-strong);">Runic &amp; Metamagic Flourishes (${activeFlCount}/${plan.tier.maxFlourishes})</label>
                      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px; font-size:0.8em;">
                        ${Object.values(CALLIGRAPHY_FLOURISHES).map(fl => {
                          const on = data.scrollFlourishes.has(fl.id);
                          const atCap = !on && activeFlCount >= plan.tier.maxFlourishes;
                          return `
                            <label title="${fl.effect}" style="display:flex; align-items:center; justify-content:space-between; gap:4px; padding:4px 6px; border-radius:4px; background:${on ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${on ? "var(--aeris-accent)" : "var(--aeris-border)"}; cursor:${atCap ? "not-allowed" : "pointer"}; opacity:${atCap ? 0.5 : 1};">
                              <span style="display:flex; align-items:center; gap:4px;"><input type="checkbox" class="scroll-flourish-cb" value="${fl.id}" ${on ? "checked" : ""} ${atCap ? "disabled" : ""}> <strong>${fl.tag}</strong></span>
                              <span class="aeris-price-badge">+${fl.dcAdd} DC</span>
                            </label>
                          `;
                        }).join("")}
                      </div>
                    </div>
                  ` : ""}

                  <div>
                    <label class="aeris-field-label">Calligraphy Trade, Spellcraft &amp; Tool Prerequisites</label>
                    <div class="aeris-req-list">
                      ${renderMagicEligRows(elig, "Craft (Calligraphy / Scribe)")}
                      <div class="aeris-req-row ${data.scrollToolInfo?.satisfied || !data.requireTradeTools ? "ok" : "missing"}">
                        <span>${data.scrollToolInfo?.satisfied ? data.scrollToolInfo.matchedItem.name : `${data.scrollToolInfo?.requiredToolLabel || "Calligrapher's Quill & Runic Inkwell"}`}</span>
                        <span>${data.scrollToolInfo?.satisfied ? data.scrollToolInfo.tier : "Missing"}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label class="aeris-field-label">${data.goldOnlyMode ? "Scribing Gold Cost (Gold-Only Mode)" : "Precise Calligraphy Vellum, Ink &amp; Residue"}</label>
                    <div class="aeris-req-list">
                      ${data.goldOnlyMode ? `
                        <div class="aeris-req-row ok">
                          <span>Gold-Only Mode Active — Physical vellum &amp; ink skipped</span>
                          <span>Classic GP Sink</span>
                        </div>
                      ` : data.scrollIngredients.list.map(ing => `
                        <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                          <span>${ing.qty}× ${ing.label}</span>
                          <span>Have: ${ing.available}</span>
                        </div>
                      `).join("")}
                      ${renderGoldOnlyRow(plan.targetGp, true, "Scribing Cost")}
                    </div>
                  </div>

                  <div class="aeris-callout">
                    <div><strong>Scribing DC:</strong> <strong style="color:var(--aeris-accent-strong);">DC ${plan.dc}</strong> · <strong>Formula:</strong> 25 × SL ${plan.meta.spellLevel} × CL ${plan.baseCl} × ${plan.tier.priceMult}×</div>
                    <div><strong>Calligraphy Variance:</strong> Ink Resonance (Save DC), Weave Precision (Effective CL), and Vellum Efficiency (Tier +3/+4 grants +1 Bonus Charge!) roll independently!</div>
                  </div>
                </div>
                ${(() => {
                  const qcScr = estimateQuickHours({
                    targetGp: plan.targetGp,
                    dc: plan.dc,
                    skillMod: (data.calligraphySkill?.mod || 0) + (data.buffInfo?.totalCheckMod || 0),
                    skillRank: Math.max(data.calligraphySkill?.rank || 0, data.spellcraftSkill?.rank || 0),
                    speedMult: data.buffInfo?.totalSpeedMult || 1,
                    isMagic: true
                  });
                  return `
                    <div style="display:flex; gap:8px; margin-top:auto;">
                      <button type="button" id="start-scroll-project-btn" class="aeris-btn-primary" ${disabled ? "disabled" : ""} style="flex:1;">
                        ${btnLbl}
                      </button>
                      ${qcScr.eligible ? `
                        <button type="button" id="quick-craft-scroll-btn" class="aeris-btn-mini" data-hours="${qcScr.estHours}" ${disabled ? "disabled" : ""} title="1-Shift Quick Craft with full independent scroll variance rolls!" style="border-color:var(--aeris-success); color:#a9f5c8; background:rgba(46,204,113,0.16); font-weight:700; padding:0 12px;">
                          Quick Craft (${qcScr.estHours}h)
                        </button>
                      ` : ""}
                    </div>
                  `;
                })()}
              `;
            })() : '<div class="aeris-empty-state" style="margin-top:60px;">Select any spell (Level 0–9) on the left to scribe an Arcane, Divine, or Psychic Scroll governed by Craft (Calligraphy &amp; Scrolls).</div>'}
          </div>
        </div>
      ` : data.activeTab === "wands" ? `
        <div class="aeris-columns">
          <div class="aeris-col aeris-panel" style="flex:1.05;">
            <div style="display:flex; gap:6px; margin-bottom:4px;">
              <button type="button" class="wand-form-btn aeris-btn-mini ${data.wandForm === "wand" ? "selected" : ""}" data-form="wand" style="flex:1; padding:5px; ${data.wandForm === "wand" ? "border-color:var(--aeris-magic); color:var(--aeris-accent-strong); font-weight:700;" : ""}">Spell Wand (Lv 0–4)</button>
              <button type="button" class="wand-form-btn aeris-btn-mini ${data.wandForm === "staff" ? "selected" : ""}" data-form="staff" style="flex:1; padding:5px; ${data.wandForm === "staff" ? "border-color:var(--aeris-magic); color:var(--aeris-accent-strong); font-weight:700;" : ""}">Arcane Staff (Lv 0–9)</button>
            </div>
            <div style="display:flex; gap:8px;">
              <div style="flex:1;">
                <label class="aeris-field-label">Spell Level</label>
                <select id="wand-level-filter" style="width:100%;">
                  <option value="all" ${data.wandLevelFilter === "all" ? "selected" : ""}>All Allowed (Lv 0–${data.wandForm === "wand" ? 4 : 9})</option>
                  ${Array.from({ length: (data.wandForm === "wand" ? 5 : 10) }, (_, lv) => `<option value="${lv}" ${String(data.wandLevelFilter) === String(lv) ? "selected" : ""}>Level ${lv} Spells</option>`).join("")}
                </select>
              </div>
              <div style="flex:1;">
                <label class="aeris-field-label">Woodcraft &amp; Staffwright</label>
                <div class="aeris-count-pill" style="display:block; text-align:center; padding:5px;">
                  ${data.wandSkill.mod >= 0 ? "+" : ""}${data.wandSkill.mod} (${data.wandSkill.rank} Ranks)
                </div>
              </div>
            </div>
            <div class="aeris-search-wrap">
              <input type="text" id="wand-search-input" value="${data.wandSearchTerm}" placeholder="Search spells to bind into Wand or Staff...">
              <span id="workshop-wand-count" class="aeris-count-pill">0 spells</span>
            </div>
            <div id="workshop-wand-list" class="aeris-list"></div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title" style="color:var(--aeris-magic);">Wand, Rod &amp; Staffwright Forge</div>
            ${data.selectedWandSpell && data.wandPlan ? (() => {
              const plan = data.wandPlan;
              const effRank = data.gmConfig.requireTradeForMagicCrafting !== false ? (data.wandSkill.rank || 0) : Math.max(data.wandSkill.rank || 0, data.spellcraftSkill.rank || 0);
              const elig = data.wandEligibility;
              const eligBlocked = elig && !elig.allowed && !data.isGM;
              const toolBlocked = data.requireTradeTools && data.wandToolInfo?.required && !data.wandToolInfo.satisfied;
              const stationBlocked = data.wandStationInfo?.enforced && !data.wandStationInfo.allowed;
              const goldEval = evaluateCraftGoldAndMaterials(data.actor, {
                marketPriceGp: plan.targetGp,
                isMagic: true,
                goldDiscountPct: (data.buffInfo.goldDiscount || 0) * 100,
                gmConfig: data.gmConfig
              });
              const matBlocked = !goldEval.skipMaterials && !data.wandIngredients.allSatisfied;
              const unlockBlocked = eligBlocked || (!elig && !data.wandUnlocked && !data.isGM);
              const gpBlocked = !goldEval.canAffordGold;
              const disabled = unlockBlocked || stationBlocked || toolBlocked || matBlocked || gpBlocked;
              const btnLbl = eligBlocked
                ? elig.reasons[0]
                : unlockBlocked
                  ? "Requires Craft (Carpentry / Woodcraft) + Spellcraft Ranks"
                  : stationBlocked
                    ? `Must Be Near ${data.wandStationInfo.requiredLabel}`
                    : toolBlocked
                      ? `Need ${data.wandToolInfo.requiredToolLabel}`
                      : matBlocked
                        ? "Missing Core Wood, Focus Crystal, or Arcane Residue"
                        : gpBlocked
                          ? `Insufficient Gold (Need ${formatGp(goldEval.rawGoldCostGp)} GP)`
                          : goldEval.goldOnly && goldEval.rawGoldCostGp > 0
                            ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP & Craft ${data.wandForm === "staff" ? "Arcane Staff" : "Wand"}`
                            : `Craft ${data.wandForm === "staff" ? "Arcane Staff" : `Wand (${plan.finalCharges} Charges)`}`;
              return `
                <div style="display:flex; flex-direction:column; gap:8px; font-size:0.84em;">
                  <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                    <img src="${data.selectedWandSpell.img || "icons/svg/aura.svg"}" width="36" height="36" style="border-radius:5px; border:1px solid var(--aeris-magic);" onerror="this.onerror=null;this.src='icons/svg/aura.svg';" />
                    <div style="min-width:0; flex:1;">
                      <strong style="font-size:1.05em; color:var(--aeris-accent-strong); display:block;">${plan.core.id !== "ash" ? `${plan.core.shortLabel} ` : ""}${data.wandForm === "staff" ? "Staff" : "Wand"} of ${data.selectedWandSpell.name}</strong>
                      <span style="color:var(--aeris-text-muted); font-size:0.9em;">Eff. CL ${plan.effCl} · ${plan.finalCharges} Charges · Market Value: ${formatGp(plan.targetGp)} GP</span>
                    </div>
                  </div>

                  <div style="display:grid; grid-template-columns: 0.7fr ${data.wandForm === "wand" ? "0.8fr " : ""}1fr 1fr; gap:6px;">
                    <div>
                      <label class="aeris-field-label">Base CL (Min ${data.wandForm === "staff" ? Math.max(8, plan.meta.minCl) : plan.meta.minCl})</label>
                      <input type="number" id="wand-cl-input" value="${data.wandCl}" min="${data.wandForm === "staff" ? Math.max(8, plan.meta.minCl) : plan.meta.minCl}" max="20" step="1" style="width:100%;">
                    </div>
                    ${data.wandForm === "wand" ? `
                      <div>
                        <label class="aeris-field-label">Base Charges</label>
                        <select id="wand-charges-select" style="width:100%;">
                          <option value="10" ${Number(data.wandCharges) === 10 ? "selected" : ""}>10 Charges (20% Cost)</option>
                          <option value="25" ${Number(data.wandCharges) === 25 ? "selected" : ""}>25 Charges (50% Cost)</option>
                          <option value="50" ${Number(data.wandCharges) === 50 ? "selected" : ""}>50 Charges (Full)</option>
                        </select>
                      </div>
                    ` : ""}
                    <div>
                      <label class="aeris-field-label">Core Wood / Chassis</label>
                      <select id="wand-core-select" style="width:100%;">
                        ${Object.values(WAND_CORE_MATERIALS).map(c => {
                          const locked = !data.isGM && effRank < c.minRanks;
                          return `<option value="${c.id}" ${data.wandCore === c.id ? "selected" : ""} ${locked ? "disabled" : ""}>${c.label}</option>`;
                        }).join("")}
                      </select>
                    </div>
                    <div>
                      <label class="aeris-field-label">Focus Crystal</label>
                      <select id="wand-crystal-select" style="width:100%;">
                        ${Object.values(WAND_FOCUS_CRYSTALS).map(cr => `<option value="${cr.id}" ${data.wandCrystal === cr.id ? "selected" : ""}>${cr.label}</option>`).join("")}
                      </select>
                    </div>
                  </div>

                  <div style="font-size:0.78em; color:var(--aeris-text-muted); padding:0 2px;">
                    <strong>Core:</strong> ${plan.core.summary} · <strong>Crystal:</strong> ${plan.crystal.effect}
                  </div>

                  <div>
                    <label class="aeris-field-label">Woodcraft Trade, Spellcraft &amp; Tool Prerequisites</label>
                    <div class="aeris-req-list">
                      ${renderMagicEligRows(elig, "Craft (Carpentry / Woodcraft)")}
                      <div class="aeris-req-row ${data.wandToolInfo?.satisfied || !data.requireTradeTools ? "ok" : "missing"}">
                        <span>${data.wandToolInfo?.satisfied ? data.wandToolInfo.matchedItem.name : `${data.wandToolInfo?.requiredToolLabel || "Carpenter's & Woodcarver's Tools"}`}</span>
                        <span>${data.wandToolInfo?.satisfied ? data.wandToolInfo.tier : "Missing"}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label class="aeris-field-label">${data.goldOnlyMode ? "Crafting Gold Cost (Gold-Only Mode)" : "Required Core, Crystal &amp; Arcane Residue"}</label>
                    <div class="aeris-req-list">
                      ${data.goldOnlyMode ? `
                        <div class="aeris-req-row ok">
                          <span>Gold-Only Mode Active — Physical core &amp; crystals skipped</span>
                          <span>Classic GP Sink</span>
                        </div>
                      ` : data.wandIngredients.list.map(ing => `
                        <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                          <span>${ing.qty}× ${ing.label}</span>
                          <span>Have: ${ing.available}</span>
                        </div>
                      `).join("")}
                      ${renderGoldOnlyRow(plan.targetGp, true, "Creation Cost")}
                    </div>
                  </div>

                  <div class="aeris-callout callout-magic">
                    <div><strong>Crafting DC:</strong> <strong style="color:var(--aeris-magic);">DC ${plan.dc}</strong> · <strong>Roll Variance:</strong> Core Resonance (CL), Focus Alignment (Save DC) &amp; Charge Capacity (+1–5 Bonus Charges on Tier +3/+4)!</div>
                  </div>
                </div>
                ${(() => {
                  const qcWnd = estimateQuickHours({
                    targetGp: plan.targetGp,
                    dc: plan.dc,
                    skillMod: (data.wandSkill?.mod || 0) + (data.buffInfo?.totalCheckMod || 0),
                    skillRank: Math.max(data.wandSkill?.rank || 0, data.spellcraftSkill?.rank || 0),
                    speedMult: data.buffInfo?.totalSpeedMult || 1,
                    isMagic: true
                  });
                  return `
                    <div style="display:flex; gap:8px; margin-top:auto;">
                      <button type="button" id="start-wand-project-btn" class="aeris-btn-magic" ${disabled ? "disabled" : ""} style="flex:1;">
                        ${btnLbl}
                      </button>
                      ${qcWnd.eligible ? `
                        <button type="button" id="quick-craft-wand-btn" class="aeris-btn-mini" data-hours="${qcWnd.estHours}" ${disabled ? "disabled" : ""} title="1-Shift Quick Craft with full independent wand/staff variance rolls!" style="border-color:var(--aeris-success); color:#a9f5c8; background:rgba(46,204,113,0.16); font-weight:700; padding:0 12px;">
                          Quick Craft (${qcWnd.estHours}h)
                        </button>
                      ` : ""}
                    </div>
                  `;
                })()}
              `;
            })() : '<div class="aeris-empty-state" style="margin-top:60px;">Select a spell on the left to carve a Spell Wand (10/25/50 charges) or Rechargeable Arcane Staff with custom Core Wood &amp; Focus Crystals.</div>'}
          </div>
        </div>
      ` : data.activeTab === "magic" ? `
        <div class="aeris-columns">
          ${!data.magicPrereqs.canCraftMagic ? `
            <div class="aeris-panel" style="flex:1; align-items:center; justify-content:center; text-align:center; padding:32px;">
              <i class="fas fa-lock" style="font-size:3em; color:var(--aeris-danger); margin-bottom:8px;"></i>
              <h3 style="margin:0; color:var(--aeris-accent-strong);">Magic Enchanting Locked</h3>
              <p style="font-size:0.9em; max-width:480px; color:var(--aeris-text);">${data.magicPrereqs.reason}</p>
              <p style="font-size:0.82em; color:var(--aeris-text-muted);">Craft an <strong>Arcane Etcher</strong> on the Recipe Bench to unlock rune-scribing capabilities.</p>
            </div>
          ` : `
            <div class="aeris-col aeris-panel" style="flex:1.05;">
              <div class="aeris-section-title">Masterwork Inventory Gear</div>
              <div class="aeris-list">
                ${enchantableRows || '<div class="aeris-empty-state">No masterwork equipment available. Damaged or broken gear must be repaired first.</div>'}
              </div>
            </div>

            <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
              <div class="aeris-section-title" style="color:var(--aeris-magic);">Arcane Enchantment Blueprint &amp; Catalysts</div>

              ${data.selectedMagicItem ? `
                <div style="display:flex; flex-direction:column; gap:8px; font-size:0.84em;">
                  <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                    <img src="${data.selectedMagicItem.img}" width="36" height="36" style="border-radius:5px; border:1px solid var(--aeris-magic);" />
                    <div>
                      <strong style="font-size:1.05em; color:var(--aeris-accent-strong);">${data.selectedMagicItem.name}</strong><br/>
                      <span style="color:var(--aeris-text-muted);">Current Enh: +${data.selectedMagicItem.system?.enh || 0} · Equivalent Tier: +${data.totalEquivalentBonus * 10} (+${data.totalEquivalentBonus})</span>
                    </div>
                  </div>

                  ${data.magicEligibility ? `
                    <div>
                      <label class="aeris-field-label">Backing Trade, Spellcraft &amp; Feat Prerequisites</label>
                      <div class="aeris-req-list">
                        ${renderMagicEligRows(data.magicEligibility, isArmorEnchant ? "Craft (Armor / Leather / Tailor)" : "Craft (Weapons / Bows / Firearms)")}
                      </div>
                    </div>
                  ` : ""}

                  <div>
                    <label class="aeris-field-label">Enhancement Bonus (Cap: +${data.magicPrereqs.maxAllowedBaseEnh} Base · +${data.magicPrereqs.maxAllowedTotalTier} Total)</label>
                    <select id="magic-enh-select" style="width:100%;">
                      <option value="0" ${data.magicEnhLevel === 0 ? "selected" : ""}>+0 (Properties Only)</option>
                      <option value="1" ${data.magicEnhLevel === 1 ? "selected" : ""} ${data.magicPrereqs.maxAllowedBaseEnh < 1 ? "disabled" : ""}>+1 (+10 Scaled)</option>
                      <option value="2" ${data.magicEnhLevel === 2 ? "selected" : ""} ${data.magicPrereqs.maxAllowedBaseEnh < 2 ? "disabled" : ""}>+2 (+20 Scaled)</option>
                      <option value="3" ${data.magicEnhLevel === 3 ? "selected" : ""} ${data.magicPrereqs.maxAllowedBaseEnh < 3 ? "disabled" : ""}>+3 (+30 Scaled)</option>
                      <option value="4" ${data.magicEnhLevel === 4 ? "selected" : ""} ${data.magicPrereqs.maxAllowedBaseEnh < 4 ? "disabled" : ""}>+4 (+40 Scaled)</option>
                      <option value="5" ${data.magicEnhLevel === 5 ? "selected" : ""} ${data.magicPrereqs.maxAllowedBaseEnh < 5 ? "disabled" : ""}>+5 (+50 Scaled)</option>
                    </select>
                  </div>

                  <div>
                    <label class="aeris-field-label">Special Enchantments</label>
                    <div class="aeris-list" style="max-height:130px; min-height:80px;">
                      ${magicPropRows || '<div class="aeris-empty-state" style="padding:10px;">No special properties available for this item.</div>'}
                    </div>
                  </div>

                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <label style="display:flex; align-items:center; gap:5px; font-size:0.84em; cursor:pointer;">
                      <input type="checkbox" id="magic-rushed-cb" ${data.isRushedMagic ? "checked" : ""}>
                      <span><strong>Rushed (+${data.rushedPenalty} DC, 2.0× Speed)</strong></span>
                    </label>
                    <label style="display:flex; align-items:center; gap:5px; font-size:0.84em; cursor:pointer;">
                      <input type="checkbox" id="magic-short-names" ${data.magicShortCompoundNames ? "checked" : ""}>
                      <span>Compound Names</span>
                    </label>
                  </div>

                  <div>
                    <label class="aeris-field-label">${data.goldOnlyMode ? "Enchantment Gold Cost (Gold-Only Mode)" : "Required Magical Catalysts & Residue"}</label>
                    <div class="aeris-req-list">
                      ${data.goldOnlyMode ? `
                        <div class="aeris-req-row ok">
                          <span>Gold-Only Mode Active — Physical catalysts &amp; residue skipped</span>
                          <span>Classic GP Sink</span>
                        </div>
                      ` : data.magicReagentsInfo.list.map(ing => `
                        <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                          <span>${ing.label}</span>
                          <span>Have: ${ing.available}</span>
                        </div>
                      `).join("")}
                      ${renderGoldOnlyRow(totalGoldCost, true, "Arcane Supplies")}
                    </div>
                  </div>

                  <div class="aeris-callout callout-magic">
                    <div><strong>DC Formula:</strong> Base ${data.magicBaseDc} + Linear (${data.magicLinear} × ${data.totalEquivalentBonus}) + Quad (${data.magicQuad} × ${Math.pow(data.totalEquivalentBonus, 2)}) ${data.isRushedMagic ? `+ Rush (${data.rushedPenalty})` : ""} = <strong style="color:var(--aeris-magic);">Total DC ${data.compoundingMagicDc}</strong></div>
                    <div><strong>Upgrade Value:</strong> ${formatGp(totalGoldCost)} GP · <strong>Base Pace:</strong> 125 GP/hr (1,000 GP/day${data.isRushedMagic ? " × 2.0 Rushed" : ""})</div>
                    <div style="color:${data.magicToolInfo?.satisfied || !data.requireTradeTools ? "var(--aeris-success)" : "var(--aeris-danger)"};"><strong>Arcane Tool:</strong> ${data.magicToolInfo?.satisfied ? `${data.magicToolInfo.matchedItem.name}${data.magicToolInfo.checkBonus ? ` (+${data.magicToolInfo.checkBonus} Check, ${data.magicToolInfo.speedMult}× Speed)` : ""}` : `Requires ${data.magicToolInfo?.requiredToolLabel || "Arcane Etcher"} (Tier +${data.totalEquivalentBonus})`}</div>
                    ${data.buffInfo.activeAbilities?.length ? `<div style="color:var(--aeris-magic);"><strong>PF1e Abilities:</strong> ${data.buffInfo.activeAbilities.join(" · ")}</div>` : ""}
                    ${data.magicStationInfo?.enforced ? `<div style="color:${data.magicStationInfo.allowed ? "var(--aeris-success)" : "var(--aeris-danger)"}; font-weight:700;">${data.magicStationInfo.allowed ? `Station: ${data.magicStationInfo.matchedStation}` : `Must be within ${data.magicStationInfo.maxFeet} ft of ${data.magicStationInfo.requiredLabel}`}</div>` : ""}
                    ${!isEnhAllowed ? `<div style="color:var(--aeris-danger); font-weight:700; margin-top:3px;">Exceeds rank cap (+${data.magicPrereqs.maxAllowedBaseEnh} Enh / +${data.magicPrereqs.maxAllowedTotalTier} Tier allowed at ${data.magicPrereqs.effectiveRank} ranks).</div>` : ""}
                  </div>
                </div>

                ${(() => {
                  const elig = data.magicEligibility;
                  const eligBlocked = elig && !elig.allowed && !data.isGM;
                  const magicToolBlocked = data.requireTradeTools && data.magicToolInfo?.required && !data.magicToolInfo.satisfied;
                  const magicStationBlocked = data.magicStationInfo?.enforced && !data.magicStationInfo.allowed;
                  const goldEval = evaluateCraftGoldAndMaterials(data.actor, {
                    marketPriceGp: totalGoldCost,
                    isMagic: true,
                    goldDiscountPct: (data.buffInfo.goldDiscount || 0) * 100,
                    gmConfig: data.gmConfig
                  });
                  const matBlocked = !goldEval.skipMaterials && !data.magicReagentsInfo.allSatisfied;
                  const magicGpBlocked = !goldEval.canAffordGold;
                  const disabled = eligBlocked || matBlocked || !isEnhAllowed || magicStationBlocked || magicGpBlocked || magicToolBlocked;
                  const lbl = eligBlocked
                    ? elig.reasons[0]
                    : magicStationBlocked
                      ? `Must Be Near ${data.magicStationInfo.requiredLabel}`
                      : magicToolBlocked
                        ? `Need ${data.magicToolInfo.requiredToolLabel}`
                        : !isEnhAllowed
                          ? "Rank Too Low for This Tier"
                          : matBlocked
                            ? "Missing Required Catalysts or Residue"
                            : magicGpBlocked
                              ? `Insufficient Gold (Need ${formatGp(goldEval.rawGoldCostGp)} GP)`
                              : goldEval.goldOnly && goldEval.rawGoldCostGp > 0
                                ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP & Begin Magic Project`
                                : goldEval.rawGoldCostGp > 0
                                  ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP + Catalysts & Infuse`
                                  : "Infuse & Begin Magic Project";
                  return `
                    <button type="button" id="start-magic-project-btn" class="aeris-btn-magic" ${disabled ? "disabled" : ""} style="margin-top:auto;">
                      ${lbl}
                    </button>
                  `;
                })()}
              ` : '<div class="aeris-empty-state" style="margin-top:60px;">Select an item from your inventory on the left to configure enchantments.</div>'}
            </div>
          `}
        </div>
      ` : data.activeTab === "wondrous" ? `
        <div class="aeris-columns">
          <div class="aeris-col aeris-panel" style="flex:1.05;">
            <div style="display:flex; gap:8px;">
              <div style="flex:1;">
                <label class="aeris-field-label">Wondrous Craft Category (${(data.visibleWondrousCategories || WONDROUS_MEANINGFUL_CATEGORIES).length - 1} Relevant Specialties)</label>
                <select id="workshop-wondrous-cat" style="width:100%;">
                  ${(data.visibleWondrousCategories || WONDROUS_MEANINGFUL_CATEGORIES).map(c => `<option value="${c.id}" ${data.wondrousCategory === c.id ? "selected" : ""}>${c.label}</option>`).join("")}
                </select>
              </div>
              <div style="flex:0.8;">
                <label class="aeris-field-label">Sort By</label>
                <select id="workshop-wondrous-sort" style="width:100%;">
                  <option value="name_asc" ${data.recipeSortBy === "name_asc" ? "selected" : ""}>Name (A-Z)</option>
                  <option value="dc_asc" ${data.recipeSortBy === "dc_asc" ? "selected" : ""}>DC (Lowest)</option>
                  <option value="dc_desc" ${data.recipeSortBy === "dc_desc" ? "selected" : ""}>DC (Highest)</option>
                  <option value="price_asc" ${data.recipeSortBy === "price_asc" ? "selected" : ""}>Price (Lowest)</option>
                  <option value="price_desc" ${data.recipeSortBy === "price_desc" ? "selected" : ""}>Price (Highest)</option>
                </select>
              </div>
            </div>

            <div class="aeris-search-wrap">
              <input type="text" id="workshop-wondrous-search" value="${data.wondrousSearchTerm}" placeholder="Search wondrous items, rings, potions, scrolls...">
              <span id="workshop-wondrous-count" class="aeris-count-pill">${data.wondrousItems.length} items</span>
            </div>

            <label style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:0.78em; color:var(--aeris-text-muted); cursor:pointer; padding:2px 2px 0;">
              <span style="display:flex; align-items:center; gap:6px; font-weight:600; color:var(--aeris-text);">
                <input type="checkbox" id="workshop-wondrous-have-mats" ${data.wondrousOnlyCraftable ? "checked" : ""}>
                <span>Have Materials Only</span>
              </span>
              <span>Spellcraft: ${data.spellcraftSkill.mod >= 0 ? "+" : ""}${data.spellcraftSkill.mod} (${data.spellcraftSkill.rank} Ranks)</span>
            </label>

            <div id="workshop-wondrous-list" class="aeris-list"></div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title" style="color:var(--aeris-magic);">Wondrous &amp; Arcane Creation (PF1e Spellcraft Method)</div>

            ${data.selectedWondrousItem && data.wondrousMetrics ? `
              <div style="display:flex; flex-direction:column; gap:8px; font-size:0.84em;">
                <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                  <img src="${data.selectedWondrousItem.img || "icons/svg/item-bag.svg"}" width="36" height="36" style="border-radius:5px; border:1px solid var(--aeris-magic);" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" />
                  <div style="min-width:0; flex:1;">
                    <strong style="font-size:1.05em; color:var(--aeris-accent-strong); display:block;">${data.selectedWondrousItem.name}</strong>
                    <span style="color:var(--aeris-text-muted); font-size:0.9em;">Market Value: ${formatGp(data.wondrousMetrics.priceGp)} GP · Caster Level ${data.wondrousMetrics.cl} · Crafters: <strong style="color:var(--aeris-accent-strong);">${getRecommendedCraftersForWondrous(data.selectedWondrousItem).join(" / ")}</strong></span>
                  </div>
                  ${data.isGM ? `<button type="button" id="workshop-edit-wondrous-recipe-btn" class="aeris-btn-mini" style="flex-shrink:0;" title="GM: Customize this wondrous item's unique materials & crafters">Edit Recipe</button>` : ""}
                </div>

                <div style="display:flex; gap:8px; align-items:end;">
                  <div style="flex:1;">
                    <label class="aeris-field-label">Missing Spell Prereqs (+${data.gmConfig.wondrousMissingPrereqDc ?? 50} DC each)</label>
                    <select id="wondrous-missing-prereqs" style="width:100%;">
                      <option value="0" ${data.wondrousMissingPrereqs === 0 ? "selected" : ""}>0 — All Spells Known (+0 DC)</option>
                      <option value="1" ${data.wondrousMissingPrereqs === 1 ? "selected" : ""}>1 Missing Spell (+${data.gmConfig.wondrousMissingPrereqDc ?? 50} DC)</option>
                      <option value="2" ${data.wondrousMissingPrereqs === 2 ? "selected" : ""}>2 Missing Spells (+${(data.gmConfig.wondrousMissingPrereqDc ?? 50) * 2} DC)</option>
                      <option value="3" ${data.wondrousMissingPrereqs === 3 ? "selected" : ""}>3 Missing Spells (+${(data.gmConfig.wondrousMissingPrereqDc ?? 50) * 3} DC)</option>
                    </select>
                  </div>
                  <label style="display:flex; align-items:center; gap:6px; cursor:pointer; padding-bottom:6px;">
                    <input type="checkbox" id="wondrous-rushed-cb" ${data.wondrousRushed ? "checked" : ""}>
                    <span><strong>Rushed (+${data.rushedPenalty} DC, 2× Speed)</strong></span>
                  </label>
                </div>

                <div>
                  <label class="aeris-field-label">Backing Trade, Spellcraft &amp; Creation Prerequisites</label>
                  <div class="aeris-req-list">
                    ${data.wondrousEligibility ? renderMagicEligRows(data.wondrousEligibility, "Matching Craft / Profession Trade") : `
                      <div class="aeris-req-row ${data.wondrousPrereq?.satisfied ? "ok" : "missing"}">
                        <span>${data.wondrousPrereq?.reason || "Checking prerequisites..."}</span>
                        <span>${data.wondrousPrereq?.hasMasterCraftsman ? "Master Craftsman" : "Spellcraft"}</span>
                      </div>
                    `}
                    ${data.magicStationInfo?.enforced ? `
                      <div class="aeris-req-row ${data.magicStationInfo.allowed ? "ok" : "missing"}">
                        <span>Workbench: ${data.magicStationInfo.allowed ? data.magicStationInfo.matchedStation : `${data.magicStationInfo.requiredLabel} (${data.magicStationInfo.maxFeet} ft)`}</span>
                        <span>${data.magicStationInfo.allowed ? "In Range" : "Out of Range"}</span>
                      </div>
                    ` : ""}
                  </div>
                </div>

                <div>
                  <label class="aeris-field-label">${data.goldOnlyMode ? "Wondrous Creation Gold Cost (Gold-Only Mode)" : "Required Arcane Residue &amp; Base Materials"}</label>
                  <div class="aeris-req-list">
                    ${data.goldOnlyMode ? `
                      <div class="aeris-req-row ok">
                        <span>Gold-Only Mode Active — Physical residue &amp; base stock skipped</span>
                        <span>Classic GP Sink</span>
                      </div>
                    ` : data.wondrousIngredients.list.map(ing => `
                      <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                        <span>${ing.qty}× ${ing.label}</span>
                        <span>Have: ${ing.available}</span>
                      </div>
                    `).join("")}
                    ${renderGoldOnlyRow(data.wondrousMetrics.priceGp, true, "Creation Materials")}
                  </div>
                </div>

                <div class="aeris-callout callout-magic">
                  <div><strong>PF1e 10x Formula:</strong> Base ${data.wondrousMetrics.baseDc} + CL (${data.wondrousMetrics.cl} × ${data.gmConfig.wondrousClStep ?? 10})${data.wondrousMetrics.prereqDc ? ` + Missing Prereq (+${data.wondrousMetrics.prereqDc})` : ""}${data.wondrousMetrics.rushDc ? ` + Rush (+${data.wondrousMetrics.rushDc})` : ""} = <strong style="color:var(--aeris-magic);">Total DC ${data.wondrousMetrics.dc}</strong></div>
                  <div><strong>Unified Pace:</strong> ((Roll × DC) / ${data.gmConfig.magicSpeedDivisor ?? 300}) × Mastery ${Math.min(data.gmConfig.maxRankMasteryMult ?? 3.0, 1.0 + (((data.wondrousEligibility?.backingDiscipline?.rank ?? data.spellcraftSkill.rank) || 0) / 60)).toFixed(2)}×${data.wondrousRushed ? " × 2.0 Rushed" : ""} · +${data.buffInfo.totalCheckMod} Check · ${data.buffInfo.totalSpeedMult}× Buff Speed</div>
                  ${(() => {
                    if (data.gmConfig.enableWondrousNumericVariance === false) {
                      return `<div><strong>Smart Variance Scanner:</strong> Disabled by GM.</div>`;
                    }
                    const ov = findRecipeOverride(data.selectedWondrousItem);
                    const previewItem = ov?.description
                      ? { ...data.selectedWondrousItem, description: ov.description, system: { ...(data.selectedWondrousItem.system || {}), description: { value: ov.description } } }
                      : data.selectedWondrousItem;
                    const pv = previewWondrousVarianceFields(previewItem);
                    const allFields = [...pv.structured, ...pv.textVars];
                    const modeTag = pv.mode === "explicit" ? "Explicit {=Markers}" : pv.textVars.length > 0 ? "Auto-Detected Prose" : "Structured Stats";
                    return `
                      <div><strong>Smart Variance Scanner (${modeTag}):</strong> ${allFields.length > 0
                        ? allFields.map(f => `<span style="display:inline-block; background:rgba(155,89,182,0.18); border:1px solid rgba(155,89,182,0.45); border-radius:3px; padding:0 5px; margin:1px 2px; font-size:0.9em;">${f.label}: <strong>${f.raw}</strong></span>`).join("")
                        : "Stability (HP), Weight & Arcane Resonance (Quality). Tip: GMs can add <code>{=value | Label}</code> markers in Edit Recipe."
                      }</div>
                    `;
                  })()}
                  ${data.buffInfo.activeAbilities?.length ? `<div style="color:var(--aeris-magic); margin-top:2px;"><strong>PF1e Abilities:</strong> ${data.buffInfo.activeAbilities.join(" · ")}</div>` : ""}
                </div>
              </div>

              ${(() => {
                const elig = data.wondrousEligibility;
                const eligBlocked = elig && !elig.allowed && !data.isGM;
                const stationBlocked = data.magicStationInfo?.enforced && !data.magicStationInfo.allowed;
                const prereqBlocked = eligBlocked || (!elig && !data.wondrousPrereq?.satisfied && !data.isGM);
                const goldEval = evaluateCraftGoldAndMaterials(data.actor, {
                  marketPriceGp: data.wondrousMetrics.priceGp,
                  isMagic: true,
                  goldDiscountPct: (data.buffInfo.goldDiscount || 0) * 100,
                  gmConfig: data.gmConfig
                });
                const matBlocked = !goldEval.skipMaterials && !data.wondrousIngredients.allSatisfied;
                const gpBlocked = !goldEval.canAffordGold;
                const disabled = stationBlocked || prereqBlocked || matBlocked || gpBlocked;
                const lbl = eligBlocked
                  ? elig.reasons[0]
                  : stationBlocked
                    ? `Must Be Near ${data.magicStationInfo.requiredLabel}`
                    : prereqBlocked
                      ? `${data.wondrousPrereq.featName} or Matching Craft + Spellcraft Required`
                      : matBlocked
                        ? "Missing Required Residue or Materials"
                        : gpBlocked
                          ? `Insufficient Gold (Need ${formatGp(goldEval.rawGoldCostGp)} GP)`
                          : goldEval.goldOnly && goldEval.rawGoldCostGp > 0
                            ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP & Begin Creation`
                            : goldEval.rawGoldCostGp > 0
                              ? `Spend ${formatGp(goldEval.rawGoldCostGp)} GP + Materials & Begin Creation`
                              : "Begin Wondrous Creation Project";
                const qcWon = estimateQuickHours({
                  targetGp: data.wondrousMetrics.priceGp,
                  dc: data.wondrousMetrics.dc,
                  skillMod: (data.spellcraftSkill?.mod || 0) + (data.buffInfo?.totalCheckMod || 0),
                  skillRank: data.spellcraftSkill?.rank || 0,
                  speedMult: data.buffInfo?.totalSpeedMult || 1,
                  isMagic: true,
                  isRushed: data.wondrousRushed
                });
                return `
                  <div style="display:flex; gap:8px; margin-top:auto;">
                    <button type="button" id="start-wondrous-project-btn" class="aeris-btn-magic" ${disabled ? "disabled" : ""} style="flex:1;">
                      ${lbl}
                    </button>
                    ${qcWon.eligible ? `
                      <button type="button" id="quick-craft-wondrous-btn" class="aeris-btn-mini" data-hours="${qcWon.estHours}" ${disabled ? "disabled" : ""} title="1-Shift Quick Craft with full independent wondrous stat & text variance!" style="border-color:var(--aeris-success); color:#a9f5c8; background:rgba(46,204,113,0.16); font-weight:700; padding:0 12px;">
                        Quick Craft (${qcWon.estHours}h)
                      </button>
                    ` : ""}
                  </div>
                `;
              })()}
            ` : '<div class="aeris-empty-state" style="margin-top:60px;">Select a Wondrous Item, Ring, Potion, Scroll, Wand, Rod, or Staff on the left to inspect its Spellcraft DC and materials.</div>'}
          </div>
        </div>
      ` : data.activeTab === "repair" ? `
        <div class="aeris-columns">
          <div class="aeris-col aeris-panel" style="flex:1.05;">
            <div class="aeris-section-title" style="color:var(--aeris-warn);">Damaged or Broken Equipment</div>
            <div class="aeris-list">
              ${repairRows || '<div class="aeris-empty-state">All equipment in inventory is currently in pristine condition.</div>'}
            </div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title" style="color:var(--aeris-warn);">Repair Assessment & Materials</div>

            ${data.selectedRepairItem ? `
              <div style="display:flex; flex-direction:column; gap:8px; font-size:0.84em;">
                <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                  <img src="${data.selectedRepairItem.img}" width="36" height="36" style="border-radius:5px; border:1px solid var(--aeris-warn);" />
                  <div>
                    <strong style="font-size:1.05em; color:var(--aeris-accent-strong);">${data.selectedRepairItem.name}</strong><br/>
                    <span style="color:var(--aeris-danger);">Status: ${data.selectedRepairItem.system?.broken ? "Broken" : "Damaged"} (${data.selectedRepairItem.system?.hp?.value ?? 0} / ${data.selectedRepairItem.system?.hp?.max ?? 10} HP)</span>
                  </div>
                </div>

                <label style="display:flex; align-items:center; gap:6px; font-weight:600; cursor:pointer;">
                  <input type="checkbox" id="repair-waive-materials" ${data.waiveRepairMaterials ? "checked" : ""}>
                  <span>Waive Material Requirements (Free Time-Only Repair)</span>
                </label>

                ${!data.waiveRepairMaterials ? `
                  <div>
                    <label class="aeris-field-label">Required Half-Stock Materials</label>
                    <div class="aeris-req-list">
                      ${data.repairRequirements.ingredients.map(ing => `
                        <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                          <span>${ing.qty}× ${ing.label}</span>
                          <span>(Have: ${ing.available})</span>
                        </div>
                      `).join("")}
                    </div>
                  </div>
                ` : ""}

                <div class="aeris-callout callout-repair">
                  <div>• <strong>Repair DC:</strong> ${data.repairRequirements.dc} (Highest DC of Base or Enchantment)</div>
                  <div>• <strong>Restoration Rate:</strong> Restores ⌊Roll / 10⌋ HP per shift on success.</div>
                  <div>• <strong>Integrity Milestone:</strong> Reaching 25% Max HP removes the Broken condition.</div>
                  <div>• <strong>Failure Rule:</strong> Wasted time only; no structural damage on failed repair shifts.</div>
                </div>
              </div>

              <button type="button" id="execute-repair-shift-btn" class="aeris-btn-repair" ${(!data.repairRequirements.allSatisfied && !data.waiveRepairMaterials) ? "disabled" : ""} style="margin-top:auto;">
                ${(!data.repairRequirements.allSatisfied && !data.waiveRepairMaterials) ? " Missing Repair Materials" : "Work 1-Hour Repair Shift"}
              </button>
            ` : '<div class="aeris-empty-state" style="margin-top:60px;">Select a damaged item on the left to inspect repair specifications.</div>'}
          </div>
        </div>
      ` : data.activeTab === "rework" ? `
        <div class="aeris-columns">
          <div class="aeris-col aeris-panel" style="flex:1.05;">
            <div class="aeris-section-title" style="color:var(--aeris-accent-strong);">Unequipped Gear Ready for Rework / Reforge</div>
            <div style="font-size:0.78em; color:var(--aeris-text-muted); margin-bottom:6px;">
              Re-roll specific variance facets on existing gear across every trade. Higher DC, hard rework cap, and mandatory coupled facets prevent risk-free stat cherry-picking.
            </div>
            <input type="text" id="rework-search-input" value="${data.reworkSearchTerm || ""}" placeholder="Filter weapons, armor, wondrous, potions, scrolls..." style="margin-bottom:6px;">
            <div class="aeris-list">
              ${reworkRows || '<div class="aeris-empty-state">No unequipped gear available to rework. Unequip an item on your sheet first.</div>'}
            </div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.25;">
            <div class="aeris-section-title" style="color:var(--aeris-accent-strong);">Universal Item Rework Bench</div>
            ${data.selectedReworkItem && data.reworkPlan ? (() => {
              const plan = data.reworkPlan;
              const selSet = new Set(data.reworkSelectedFacets || []);
              const tradeDisc = findMatchingBackingDiscipline(data.disciplines || [], plan.tradeKey) || data.currentDiscipline;
              const rwMod = (tradeDisc?.mod || 0) + (data.buffInfo?.totalCheckMod || 0);
              const couplingDesc = plan.requiredFacets > 1
                ? (plan.extraFacetMode === "random_coupled"
                  ? `GM Coupled Risk (${plan.tradeMeta.label}): Pick 1 primary facet; ${plan.requiredFacets - 1} other random facet${plan.requiredFacets - 1 === 1 ? "" : "s"} will ALSO be exposed & re-rolled!`
                  : `GM Coupled Risk (${plan.tradeMeta.label}): You must select at least ${plan.requiredFacets} facets simultaneously (exposing additional facets raises DC).`)
                : `Single-facet rework allowed for ${plan.tradeMeta.label} (exposing extra facets raises DC).`;
              return `
                <div style="display:flex; flex-direction:column; gap:10px; font-size:0.84em; flex:1;">
                  <div class="aeris-card" style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
                    <div style="display:flex; align-items:center; gap:10px;">
                      <img src="${data.selectedReworkItem.img || "icons/svg/item-bag.svg"}" width="38" height="38" style="border-radius:5px; border:1px solid var(--aeris-accent);" />
                      <div>
                        <strong style="font-size:1.06em; color:var(--aeris-accent-strong); display:block;">${data.selectedReworkItem.name}</strong>
                        <span style="color:var(--aeris-text-muted);">${plan.tradeMeta.label} (${plan.tradeMeta.verb}) · Value ${formatGp(plan.priceGp)} GP</span>
                      </div>
                    </div>
                    <div style="text-align:right;">
                      <div style="font-weight:700; color:${plan.reworkCount >= plan.maxReworks ? "var(--aeris-danger)" : "var(--aeris-accent-strong)"};">Reworks: ${plan.reworkCount} / ${plan.maxReworks}</div>
                      <div style="font-size:0.85em; color:var(--aeris-text-muted);">${plan.shiftHours}h · ${formatGp(plan.costGp)} GP (${plan.costPct}%)</div>
                    </div>
                  </div>

                  <div class="aeris-callout" style="border-left-color:var(--aeris-accent);">
                    <div><strong>${couplingDesc}</strong></div>
                    <div style="margin-top:3px;">
                      <strong>Calibrated Hard DC: <span style="color:var(--aeris-accent-strong);">DC ${plan.dc}</span></strong> · Skill: ${tradeDisc?.label || "Craft"} (${rwMod >= 0 ? "+" : ""}${rwMod}) · Exposed Facets: <strong>${plan.exposedCount}</strong>
                    </div>
                    <div style="font-size:0.86em; color:var(--aeris-text-muted); margin-top:3px;">
                      <strong>Failure Risk:</strong> Fail = GP spent + 15% HP stress damage. Severe Fail (&gt;= ${data.is10xActor ? 40 : 4} below DC) or Fumble = -1 Tier on exposed facets + 30% HP damage${plan.tradeMeta.fragile ? " (Consumable ruined on Fumble!)" : ""}.
                    </div>
                  </div>

                  <div class="aeris-card" style="display:flex; flex-direction:column; gap:5px;">
                    <label class="aeris-field-label" style="margin-bottom:2px;">Select Facets to ${plan.tradeMeta.verb} (${selSet.size} selected${plan.extraFacetMode === "player_picks" ? ` / ${plan.requiredFacets} min` : ""})</label>
                    ${plan.facets.map(f => {
                      const checked = selSet.has(f.key);
                      const pctCol = f.pct >= 75 ? "#2ecc71" : f.pct <= 35 ? "#e74c3c" : "#f5c542";
                      return `
                        <label style="display:flex; align-items:center; justify-content:space-between; padding:6px 8px; border-radius:5px; border:1px solid ${checked ? "var(--aeris-accent)" : "var(--aeris-border)"}; background:${checked ? "rgba(212,175,55,0.12)" : "#11141c"}; cursor:pointer;">
                          <span style="display:flex; align-items:center; gap:7px;">
                            <input type="checkbox" class="rework-facet-cb" value="${f.key}" ${checked ? "checked" : ""}>
                            <span><strong>${f.label}</strong> <span style="color:var(--aeris-text-muted); font-size:0.88em;">(${f.value || "Base"})</span></span>
                          </span>
                          <span style="font-weight:700; color:${pctCol};">${f.pct}% (Tier ${f.tier >= 0 ? "+" : ""}${f.tier})</span>
                        </label>
                      `;
                    }).join("")}
                  </div>

                  ${plan.reasons.length ? `
                    <div class="aeris-callout" style="border-left-color:var(--aeris-danger); background:rgba(242,108,108,0.1);">
                      ${plan.reasons.map(r => `<div>• ${r}</div>`).join("")}
                    </div>
                  ` : ""}

                  <button type="button" id="execute-rework-btn" class="aeris-btn-primary" ${!plan.allowed ? "disabled" : ""} style="margin-top:auto; padding:10px;">
                    ${plan.allowed ? `${plan.tradeMeta.verb} Item (${formatGp(plan.costGp)} GP · Roll vs DC ${plan.dc})` : plan.reasons[0]}
                  </button>
                </div>
              `;
            })() : '<div class="aeris-empty-state" style="margin-top:60px;">Select an unequipped item on the left to inspect its variance facets, mandatory coupled facet requirements, and Rework DC.</div>'}
          </div>
        </div>
      ` : data.activeTab === "salvage" ? `
        <div class="aeris-columns">
          <div class="aeris-col aeris-panel" style="flex:1.05;">
            <div class="aeris-section-title" style="color:#2ecc71;">Unequipped Gear Ready for Salvage</div>
            <div style="font-size:0.78em; color:var(--aeris-text-muted); margin-bottom:6px;">
              Equipped gear and artisan tools are protected automatically. Unequip an item on your sheet to recycle it here.
            </div>
            <input type="text" id="salvage-search-input" value="${data.salvageSearchTerm || ""}" placeholder="Filter unequipped weapons, armor, magic gear..." style="margin-bottom:6px;">
            <div class="aeris-list">
              ${salvageRows || '<div class="aeris-empty-state">No unequipped gear available to salvage or disenchant.</div>'}
            </div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title" style="color:#2ecc71;">Physical Salvage &amp; Arcane Disenchant</div>
            ${data.selectedSalvageItem && data.salvagePreview ? (() => {
              const prev = data.salvagePreview;
              const is10x = Boolean(data.is10xActor);
              const scale = is10x ? 1 : 0.1;
              const salvSkill = getBestSalvageOrDisenchantSkill(data.actor, "salvage", { is10x, gmConfig: data.gmConfig });
              const disSkill = getBestSalvageOrDisenchantSkill(data.actor, "disenchant", { is10x, gmConfig: data.gmConfig });
              const salvBuff = this._getActorBuffModifiers(data.currentDiscipline?.type || "general");
              const disBuff = this._getActorBuffModifiers("magic");
              const craftMod = salvSkill.effectiveMod + (salvBuff?.totalCheckMod || 0);
              const scMod = disSkill.effectiveMod + (disBuff?.totalCheckMod || 0);
              const salvDc = Math.max(is10x ? 80 : 8, Math.round(prev.salvageDc * scale));
              const disDc = Math.max(is10x ? 80 : 8, Math.round(prev.disenchantDc * scale));
              const ruinMargin = Math.max(is10x ? 20 : 2, Math.round(prev.ruinMargin * scale));
              const isHeavyItem = Number(prev.item.system?.weight?.value || 0) >= 15 || String(prev.item.system?.subType || "").toLowerCase() === "heavy";
              const salvageMins = isHeavyItem ? Number(data.gmConfig.salvageMinutesHeavy ?? 30) : Number(data.gmConfig.salvageMinutesLight ?? 15);
              const disenchantMins = Number(data.gmConfig.disenchantMinutes ?? 30);
              return `
                <div style="display:flex; flex-direction:column; gap:10px; font-size:0.84em;">
                  <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                    <img src="${prev.item.img || "icons/svg/item-bag.svg"}" width="38" height="38" style="border-radius:5px; border:1px solid ${prev.isMagic ? "var(--aeris-magic)" : "var(--aeris-accent)"};" />
                    <div style="flex:1; min-width:0;">
                      <strong style="font-size:1.06em; color:var(--aeris-accent-strong); display:block;">${prev.item.name}</strong>
                      <span style="color:var(--aeris-text-muted);">Value: ${formatGp(prev.priceGp)} GP · ${prev.isMagic ? `Magical (Enh +${prev.enhTier || 0}${prev.cl ? `, CL ${prev.cl}` : ""})` : "Mundane / Masterwork"}${prev.isExoticMat ? " · Exotic Material (+25 DC)" : ""}</span>
                    </div>
                  </div>

                  <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
                    <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px; border-color:rgba(230,126,34,0.45);">
                      <strong style="color:var(--aeris-warn); font-size:0.96em;">Physical Salvage <span style="font-size:0.82em; color:var(--aeris-text-muted); font-weight:500;">(${salvageMins} min)</span></strong>
                      <div style="font-size:0.82em; color:var(--aeris-text-muted);">Break down metal, hide, or timber into raw crafting stock.</div>
                      <div class="aeris-req-row ok">
                        <span>Base Yield: <strong>${prev.physical.qty}x ${prev.physical.name}</strong></span>
                      </div>
                      ${prev.isMagic ? `
                        <div class="aeris-req-row ok">
                          <span>Bonus Spillover: <strong>~${Math.max(1, Math.floor(prev.arcane.residueQty * 0.5))}x Arcane Residue</strong></span>
                        </div>
                      ` : ""}
                      ${!salvSkill.trained && salvSkill.enforceProf ? `
                        <div class="aeris-req-row missing">
                          <span>Untrained (${salvSkill.untrainedPenalty}) — Halved Yield, No Refined/Spillover</span>
                        </div>
                      ` : ""}
                      <div style="font-size:0.78em; color:var(--aeris-text-muted);">
                        • <strong>Governing Skill:</strong> ${salvSkill.label} (${craftMod >= 0 ? "+" : ""}${craftMod}) vs <strong>DC ${salvDc}</strong><br/>
                        • <strong>Allowed:</strong> ${salvSkill.requiredSkillHint}<br/>
                        • <strong>Pristine (MoS +${Math.round(50 * scale)} / Nat ${is10x ? "191+" : "20"}):</strong> 1.5x yield &amp; <strong>Refined</strong> stock!<br/>
                        • <strong>Ruin Risk:</strong> Miss &gt;= ${ruinMargin} or Fumble = <strong>0 recovered (destroyed)</strong>
                      </div>
                      <button type="button" id="execute-salvage-btn" class="aeris-btn-repair" style="margin-top:auto;">
                        Break Down (${salvageMins} min · DC ${salvDc})
                      </button>
                    </div>

                    <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px; border-color:${prev.isMagic ? "rgba(155,89,182,0.5)" : "var(--aeris-border)"}; opacity:${prev.isMagic ? "1" : "0.52"};">
                      <strong style="color:var(--aeris-magic); font-size:0.96em;">Arcane Disenchant <span style="font-size:0.82em; color:var(--aeris-text-muted); font-weight:500;">(${disenchantMins} min)</span></strong>
                      <div style="font-size:0.82em; color:var(--aeris-text-muted);">Unravel arcane matrices into Arcane Residue &amp; Elemental Catalyst Gems.</div>
                      ${prev.isMagic ? `
                        <div class="aeris-req-row ok">
                          <span>Base Yield: <strong>${prev.arcane.residueQty}x Arcane Residue</strong></span>
                        </div>
                        ${prev.arcane.catalyst ? `
                          <div class="aeris-req-row ok">
                            <span>Catalyst Gem: <strong>1x ${prev.arcane.catalyst.name}</strong></span>
                          </div>
                        ` : ""}
                        ${!disSkill.trained && disSkill.enforceProf ? `
                          <div class="aeris-req-row missing">
                            <span>Untrained (${disSkill.untrainedPenalty}) — Halved Yield, No Catalyst Gems</span>
                          </div>
                        ` : ""}
                        <div style="font-size:0.78em; color:var(--aeris-text-muted);">
                          • <strong>Governing Skill:</strong> ${disSkill.label} (${scMod >= 0 ? "+" : ""}${scMod}) vs <strong>DC ${disDc}</strong><br/>
                          • <strong>Allowed:</strong> ${disSkill.requiredSkillHint}<br/>
                          • <strong>Pristine (MoS +${Math.round(50 * scale)} / Nat ${is10x ? "191+" : "20"}):</strong> 1.5x Residue + 1x ${prev.physical.name}<br/>
                          • <strong>Arcane Collapse:</strong> Miss &gt;= ${ruinMargin} or Fumble = <strong>0 recovered (slag)</strong>
                        </div>
                      ` : `
                        <div class="aeris-empty-state" style="padding:18px 8px;">Not a magical item — use Physical Salvage instead.</div>
                      `}
                      <button type="button" id="execute-disenchant-btn" class="aeris-btn-magic" ${!prev.isMagic ? "disabled" : ""} style="margin-top:auto;">
                        Disenchant (${disenchantMins} min · DC ${disDc})
                      </button>
                    </div>
                  </div>
                </div>
              `;
            })() : '<div class="aeris-empty-state" style="margin-top:60px;">Select an unequipped item on the left to inspect its Physical Salvage and Arcane Disenchant material yields.</div>'}
          </div>
        </div>
      ` : `
        <div class="aeris-col aeris-col-scroll" style="flex:1;">
          ${activeProjectsHtml}
        </div>
      `}
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    this._pendingScrollTop = content.querySelector("#workshop-blueprint-list")?.scrollTop ?? 0;
    content.replaceChildren(result);
  }

  _onRender() {
    const root = this.element;
    if (!root) return;

    root.querySelector("#workshop-recipe-editor-btn")?.addEventListener("click", () => {
      openWorkshopRecipeEditor({ onSaved: () => this.render() });
    });

    root.querySelector("#workshop-edit-selected-recipe-btn")?.addEventListener("click", () => {
      if (!this.selectedBaseItem) return;
      openWorkshopRecipeEditor({ seedItem: this.selectedBaseItem, onSaved: () => this.render() });
    });

    root.querySelector("#workshop-edit-wondrous-recipe-btn")?.addEventListener("click", () => {
      if (!this.selectedWondrousItem) return;
      openWorkshopRecipeEditor({ seedItem: this.selectedWondrousItem, onSaved: () => this.render() });
    });

    root.querySelector("#workshop-reference-btn")?.addEventListener("click", () => {
      this._openWorkshopReferenceDialog();
    });

    root.querySelector("#workshop-refresh-cache-btn")?.addEventListener("click", () => {
      CompendiumCache.invalidate();
      ui.notifications.info("Compendium cache refreshed.");
      this.render();
    });

    root.querySelector("#workshop-gm-settings-btn")?.addEventListener("click", () => {
      this._openGmWorkshopSettingsDialog();
    });

    root.querySelectorAll(".workshop-tab-btn").forEach(btn => {
      btn.addEventListener("click", e => {
        const nextTab = e.currentTarget.dataset.tab;
        this.activeTab = nextTab;
        if (["magic", "potions", "scrolls", "wands", "wondrous"].includes(nextTab)) this.lastArcaneTab = nextTab;
        if (["repair", "rework", "salvage"].includes(nextTab)) this.lastRepairTab = nextTab;
        this.render();
      });
    });

    // ── Universal Item Rework / Reforge Sub-Tab Listeners ──
    root.querySelector("#rework-search-input")?.addEventListener("input", e => {
      this.reworkSearchTerm = e.target.value;
      this.render();
    });
    root.querySelectorAll(".rework-select-row").forEach(row => {
      row.addEventListener("click", () => {
        const nextItem = this.actor.items.get(row.dataset.id) || null;
        this.selectedReworkItem = nextItem;
        this.reworkSelectedFacets = new Set();
        this.render();
      });
    });
    root.querySelectorAll(".rework-facet-cb").forEach(cb => {
      cb.addEventListener("change", e => {
        if (e.target.checked) this.reworkSelectedFacets.add(e.target.value);
        else this.reworkSelectedFacets.delete(e.target.value);
        this.render();
      });
    });
    root.querySelector("#execute-rework-btn")?.addEventListener("click", async () => {
      if (!this.selectedReworkItem) return;
      const targetItem = this.actor.items.get(this.selectedReworkItem.id);
      if (!targetItem) return;
      const disciplines = this._getAvailableCraftDisciplines();
      const is10x = getSafeSetting("enable10xGranularity", true) !== false && !this.actor.flags?.[MODULE_ID]?.disable10x;
      const gmCfgRw = getWorkshopGmConfig();
      const plan = evaluateItemReworkPlan(this.actor, targetItem, {
        selectedFacetKeys: Array.from(this.reworkSelectedFacets || []),
        disciplines,
        is10x,
        gmConfig: gmCfgRw
      });
      if (!plan.allowed) return ui.notifications.warn(plan.reasons[0] || "Cannot rework this item.");

      const tradeDisc = findMatchingBackingDiscipline(disciplines, plan.tradeKey) || disciplines[0];
      const buffInfo = this._getActorBuffModifiers(plan.tradeKey);
      const skillMod = (tradeDisc?.mod || 0) + (buffInfo?.totalCheckMod || 0);
      const skillLabel = tradeDisc?.label || plan.tradeMeta.label;

      const confirmed = await DialogV2.confirm({
        window: { title: `Confirm ${plan.tradeMeta.verb}: ${targetItem.name}` },
        content: `<p>Spend <strong>${formatGp(plan.costGp)} GP</strong> (${plan.shiftHours}h) to ${plan.tradeMeta.verb.toLowerCase()} <strong>${targetItem.name}</strong> against <strong>DC ${plan.dc}</strong> (${plan.exposedCount} exposed facet${plan.exposedCount === 1 ? "" : "s"})?</p>`,
        yes: { label: `${plan.tradeMeta.verb} (DC ${plan.dc})` },
        no: { label: "Cancel" }
      });
      if (!confirmed) return;

      const res = await executeItemRework(this.actor, targetItem, {
        selectedFacetKeys: Array.from(this.reworkSelectedFacets || []),
        skillMod,
        skillLabel,
        disciplines,
        is10x,
        gmConfig: gmCfgRw
      });
      if (!res.ok) return ui.notifications.warn(res.reasons?.[0] || "Rework blocked.");
      if (res.itemDestroyed || !this.actor.items.get(targetItem.id)) {
        this.selectedReworkItem = null;
        this.reworkSelectedFacets = new Set();
      }
      this.render();
    });

    // ── Objective 1-Shift Quick Craft Triggers (All 5 Stations) ──
    const bindQuickCraft = (quickId, startId) => {
      root.querySelector(quickId)?.addEventListener("click", e => {
        const hrs = Math.max(1, parseInt(e.currentTarget.dataset.hours, 10) || 1);
        this._pendingQuickCraftHours = hrs;
        root.querySelector(startId)?.click();
      });
    };
    bindQuickCraft("#quick-craft-bench-btn", "#start-project-btn");
    bindQuickCraft("#quick-craft-potion-btn", "#start-potion-project-btn");
    bindQuickCraft("#quick-craft-scroll-btn", "#start-scroll-project-btn");
    bindQuickCraft("#quick-craft-wand-btn", "#start-wand-project-btn");
    bindQuickCraft("#quick-craft-wondrous-btn", "#start-wondrous-project-btn");

    // ── Salvage & Disenchant Sub-Tab Listeners ──
    root.querySelector("#salvage-search-input")?.addEventListener("input", e => {
      this.salvageSearchTerm = e.target.value;
      this.render();
    });
    root.querySelectorAll(".salvage-select-row").forEach(row => {
      row.addEventListener("click", () => {
        this.selectedSalvageItem = this.actor.items.get(row.dataset.id) || null;
        this.render();
      });
    });
    const runSalvageAction = async (mode) => {
      if (!this.selectedSalvageItem) return;
      const targetItem = this.actor.items.get(this.selectedSalvageItem.id);
      if (!targetItem) return;
      const isDis = mode === "disenchant";
      const gmCfgSalv = getWorkshopGmConfig();
      const isHeavyTarget = Number(targetItem.system?.weight?.value || 0) >= 15 || String(targetItem.system?.subType || "").toLowerCase() === "heavy";
      const timeMinutes = isDis
        ? Number(gmCfgSalv.disenchantMinutes ?? 30)
        : (isHeavyTarget ? Number(gmCfgSalv.salvageMinutesHeavy ?? 30) : Number(gmCfgSalv.salvageMinutesLight ?? 15));
      const ok = await DialogV2.confirm({
        window: { title: isDis ? "Confirm Arcane Disenchant" : "Confirm Physical Salvage" },
        content: `<p>Spend <strong>${timeMinutes} minutes</strong> and destroy <strong>1× ${targetItem.name}</strong> to ${isDis ? "unravel its magic into Arcane Residue &amp; Catalysts" : "break it down into raw crafting materials"}?</p>`,
        yes: { label: isDis ? `Disenchant (${timeMinutes} min)` : `Salvage (${timeMinutes} min)` },
        no: { label: "Cancel" }
      });
      if (!ok) return;
      const disc = this._getAvailableCraftDisciplines().find(d => d.key === this.selectedDiscipline) || this._getAvailableCraftDisciplines()[0];
      const buffInfo = this._getActorBuffModifiers(isDis ? "magic" : (disc?.type || "general"));
      const is10x = getSafeSetting("enable10xGranularity", true) !== false && !this.actor.flags?.[MODULE_ID]?.disable10x;
      const res = await executeItemSalvageOrDisenchant(this.actor, targetItem, {
        mode,
        bonusMod: buffInfo?.totalCheckMod || 0,
        timeMinutes,
        is10x,
        gmConfig: gmCfgSalv
      });
      if (res?.ruined) {
        ui.notifications.warn(`${isDis ? "Arcane Disenchant collapsed" : "Salvage ruined"}! ${targetItem.name} was destroyed with no usable yield.`);
      } else if (res?.rewards?.length) {
        ui.notifications.info(`${isDis ? "Disenchanted" : "Salvaged"} ${targetItem.name}: ${res.rewards.join(", ")}`);
      }
      if (!this.actor.items.get(targetItem.id)) this.selectedSalvageItem = null;
      this.render();
    };
    root.querySelector("#execute-salvage-btn")?.addEventListener("click", () => runSalvageAction("salvage"));
    root.querySelector("#execute-disenchant-btn")?.addEventListener("click", () => runSalvageAction("disenchant"));

    root.querySelector("#workshop-discipline-select")?.addEventListener("change", e => {
      this.selectedDiscipline = e.target.value;
      this.selectedBaseItem = null;
      this.render();
    });

    root.querySelector("#workshop-sort-select")?.addEventListener("change", e => {
      this.recipeSortBy = e.target.value;
      this._renderBlueprintList(root);
    });

    if (this.activeTab === "bench") {
      this._renderBlueprintList(root);
      const listEl = root.querySelector("#workshop-blueprint-list");
      if (listEl && this._pendingScrollTop > 0) {
        listEl.scrollTop = this._pendingScrollTop;
      }
      this._pendingScrollTop = 0;
    }

    if (this.activeTab === "wondrous") {
      this._renderWondrousList(root);
    }

    if (this.activeTab === "potions") {
      this._renderPotionSpellList(root);
    }

    if (this.activeTab === "scrolls") {
      this._renderScrollSpellList(root);
    }

    if (this.activeTab === "wands") {
      this._renderWandSpellList(root);
    }

    // ── Wands & Staves Tab Listeners ──
    root.querySelectorAll(".wand-form-btn").forEach(btn => btn.addEventListener("click", () => {
      this.wandForm = btn.dataset.form || "wand";
      this.selectedWandSpell = null;
      this.wandSecondarySpells = [];
      this.wandLevelFilter = "all";
      this.render();
    }));
    root.querySelector("#wand-level-filter")?.addEventListener("change", e => {
      this.wandLevelFilter = e.target.value;
      this._renderWandSpellList(root);
    });
    root.querySelector("#wand-search-input")?.addEventListener("input", e => {
      this.wandSearchTerm = e.target.value;
      this._renderWandSpellList(root);
    });
    root.querySelector("#workshop-wand-list")?.addEventListener("click", async e => {
      const row = e.target.closest(".wand-spell-row");
      if (!row) return;
      const doc = await CompendiumCache.getDocument(row.dataset.pack, row.dataset.id);
      if (doc) {
        const meta = extractSpellMeta(doc);
        this.selectedWandSpell = doc;
        this.wandCl = this.wandForm === "staff" ? Math.max(8, meta.minCl) : meta.minCl;
        this.render();
      }
    });
    root.querySelector("#wand-cl-input")?.addEventListener("change", e => {
      const meta = this.selectedWandSpell ? extractSpellMeta(this.selectedWandSpell) : { minCl: 1 };
      const minC = this.wandForm === "staff" ? Math.max(8, meta.minCl) : meta.minCl;
      this.wandCl = Math.max(minC, Math.min(20, parseInt(e.target.value, 10) || minC));
      this.render();
    });
    root.querySelector("#wand-charges-select")?.addEventListener("change", e => {
      this.wandCharges = parseInt(e.target.value, 10) || 50;
      this.render();
    });
    root.querySelector("#wand-core-select")?.addEventListener("change", e => {
      this.wandCore = e.target.value || "ash";
      this.render();
    });
    root.querySelector("#wand-crystal-select")?.addEventListener("change", e => {
      this.wandCrystal = e.target.value || "quartz";
      this.render();
    });
    root.querySelector("#start-wand-project-btn")?.addEventListener("click", async () => {
      if (!this.selectedWandSpell) return;
      const gmConfig = getWorkshopGmConfig();
      const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
      const station = checkCraftingStationProximity(this.actor, "carpentry");
      if (!station.allowed) return ui.notifications.warn(station.reason);

      const plan = computeWandOrStaffPlan(this.selectedWandSpell, {
        form: this.wandForm,
        cl: this.wandCl,
        charges: this.wandCharges,
        secondarySpells: this.wandSecondarySpells,
        coreKey: this.wandCore,
        crystalKey: this.wandCrystal,
        baseDc: gmConfig.wondrousBaseDc ?? 150
      });
      const disciplines = this._getAvailableCraftDisciplines();
      const elig = evaluateMagicCraftEligibility(this.actor, {
        mode: "wands",
        disciplines,
        wandForm: this.wandForm,
        cl: plan.effCl,
        spellLevel: plan.meta.spellLevel,
        is10x,
        gmConfig
      });
      if (!elig.allowed && !game.user.isGM) return ui.notifications.error(elig.reasons[0]);

      const buffInfo = this._getActorBuffModifiers("carpentry");
      const goldEval = evaluateCraftGoldAndMaterials(this.actor, {
        marketPriceGp: plan.targetGp,
        isMagic: true,
        goldDiscountPct: (buffInfo.goldDiscount || 0) * 100,
        gmConfig
      });
      const ingInfo = goldEval.skipMaterials ? { list: [], allSatisfied: true } : this._resolveIngredientRequirements(plan.ingredients);
      if (!ingInfo.allSatisfied) return ui.notifications.error("Missing required Core Wood, Focus Crystal, or Arcane Residue.");

      const requireTools = getSafeSetting("requireTradeTools", true) !== false;
      const reqToolTier = gmConfig.enforceTieredTools === false ? "standard" : (this.wandForm === "staff" || this.wandCore === "dragonbone" ? "magic" : this.wandCore !== "ash" ? "masterwork" : "standard");
      if (requireTools) {
        const toolCheck = evaluateActorTradeTool(this.actor, "carpentry", reqToolTier);
        if (toolCheck.required && !toolCheck.satisfied) {
          return ui.notifications.error(`Missing Required Tool: ${toolCheck.requiredToolLabel || toolCheck.toolName}`);
        }
      }

      if (goldEval.deductGold && goldEval.rawGoldCostGp > 0) {
        if (!(await this._deductActorGp(goldEval.rawGoldCostGp))) {
          return ui.notifications.error(`Insufficient gold. Need ${formatGp(goldEval.rawGoldCostGp)} GP.`);
        }
      }

      if (!goldEval.skipMaterials) {
        for (const ing of ingInfo.list) {
          let needed = ing.qty;
          for (const itemId of ing.matchingItemIds) {
            if (needed <= 0) break;
            const invItem = this.actor.items.get(itemId);
            if (!invItem) continue;
            const curQty = invItem.system?.quantity ?? 1;
            if (curQty <= needed) { needed -= curQty; await invItem.delete(); }
            else { await invItem.update({ "system.quantity": curQty - needed }); needed = 0; }
          }
        }
      }

      const wandSkill = this._getTradeSkillMetrics("carpentry");
      const maxMastery = gmConfig.maxRankMasteryMult ?? 3.0;
      const speedDiv = Math.max(50, gmConfig.magicSpeedDivisor ?? 300);
      const masteryMult = Math.min(maxMastery, 1.0 + ((wandSkill.rank || 0) / 60));
      const estGpHr = Math.max(25, ((Math.max(plan.dc, wandSkill.mod + 100) * plan.dc) / speedDiv) * masteryMult * buffInfo.totalSpeedMult);
      const requiredRolls = Math.max(1, Math.ceil(plan.targetGp / estGpHr));
      const maxStrikes = (gmConfig.strikeThresholdType === "dynamic" ? Math.max(2, Math.floor(requiredRolls / 3)) : (gmConfig.fixedStrikes || 3)) + (buffInfo.extraStrikes || 0);

      const spellObj = typeof this.selectedWandSpell.toObject === "function" ? this.selectedWandSpell.toObject() : foundry.utils.deepClone(this.selectedWandSpell);
      const projectId = foundry.utils.randomID();
      const projectName = `${plan.core.id !== "ash" ? `${plan.core.shortLabel} ` : ""}${this.wandForm === "staff" ? "Staff" : "Wand"} of ${this.selectedWandSpell.name}`;
      const [projectItemDoc] = await this.actor.createEmbeddedDocuments("Item", [{
        name: `Work in Progress: ${projectName}`,
        type: "loot",
        img: "icons/svg/aura.svg",
        system: { quantity: 1, price: 0, weight: { value: this.wandForm === "staff" ? 4 : 0.2 }, description: { value: `<p>Active wand/staffwright project for <strong>${projectName}</strong>.</p>` } },
        flags: { [MODULE_ID]: { isCraftingProjectItem: true, projectId } }
      }]);

      const projects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
      projects.push({
        id: projectId,
        projectItemId: projectItemDoc.id,
        name: projectName,
        baseItemId: this.selectedWandSpell.id || this.selectedWandSpell._id,
        baseItemData: spellObj,
        disciplineKey: wandSkill.key || "general",
        disciplineType: "carpentry",
        material: "base",
        isMasterwork: false,
        isWandOrStaff: true,
        isWondrous: true,
        isWondrousCrossover: true,
        isMagic: false,
        wandForm: this.wandForm,
        wandCore: this.wandCore,
        wandCrystal: this.wandCrystal,
        wandCharges: plan.finalCharges,
        spellCl: plan.effCl,
        spellLevel: plan.meta.spellLevel,
        failMode: gmConfig.failMode || "strikes",
        maxAllowedStrikes: maxStrikes,
        limitBreakApplied: false,
        targetGp: plan.targetGp,
        currentGp: 0,
        dc: plan.dc,
        requiredRolls,
        failedChecks: 0,
        shiftsLogged: [],
        consumedIngredients: ingInfo.list.map(i => ({ label: i.label, qty: i.qty }))
      });
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);
      if (await this._finishPendingQuickCraft()) return;
      ui.notifications.info(`Started crafting ${projectName}!`);
      this.activeTab = "active";
      this.render();
    });

    // ── Brew Potions Tab Listeners ──
    root.querySelector("#potion-level-filter")?.addEventListener("change", e => {
      this.potionLevelFilter = e.target.value;
      this._renderPotionSpellList(root);
    });
    root.querySelector("#potion-search-input")?.addEventListener("input", e => {
      this.potionSearchTerm = e.target.value;
      this._renderPotionSpellList(root);
    });
    root.querySelector("#workshop-potion-list")?.addEventListener("click", async e => {
      const row = e.target.closest(".potion-spell-row");
      if (!row) return;
      const doc = await CompendiumCache.getDocument(row.dataset.pack, row.dataset.id);
      if (doc) {
        const meta = extractSpellMeta(doc);
        this.selectedPotionSpell = doc;
        this.potionCl = meta.minCl;
        this.render();
      }
    });
    root.querySelector("#potion-cl-input")?.addEventListener("change", e => {
      const meta = this.selectedPotionSpell ? extractSpellMeta(this.selectedPotionSpell) : { minCl: 1 };
      this.potionCl = Math.max(meta.minCl, Math.min(20, parseInt(e.target.value, 10) || meta.minCl));
      this.render();
    });
    root.querySelector("#potion-tier-select")?.addEventListener("change", e => {
      this.potionTier = e.target.value || "standard";
      const cap = ALCHEMY_POTENCY_TIERS[this.potionTier]?.maxInfusions || 0;
      if (this.potionInfusions.size > cap) {
        this.potionInfusions = new Set(Array.from(this.potionInfusions).slice(0, cap));
      }
      this.render();
    });
    root.querySelectorAll(".potion-inf-cb").forEach(cb => cb.addEventListener("change", e => {
      if (e.target.checked) this.potionInfusions.add(e.target.value);
      else this.potionInfusions.delete(e.target.value);
      this.render();
    }));
    root.querySelector("#start-potion-project-btn")?.addEventListener("click", async () => {
      if (!this.selectedPotionSpell) return;
      const gmConfig = getWorkshopGmConfig();
      const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
      const station = checkCraftingStationProximity(this.actor, "alchemy");
      if (!station.allowed) return ui.notifications.warn(station.reason);

      const pTier = gmConfig.enableEnhancedAlchemy !== false ? this.potionTier : "standard";
      const pInf = gmConfig.enableAlchemyInfusions !== false ? Array.from(this.potionInfusions) : [];
      const plan = computeBrewPotionPlan(this.selectedPotionSpell, {
        cl: this.potionCl,
        tierKey: pTier,
        infusionKeys: pInf,
        baseDc: gmConfig.wondrousBaseDc ?? 150
      });
      const disciplines = this._getAvailableCraftDisciplines();
      const elig = evaluateMagicCraftEligibility(this.actor, {
        mode: "potions",
        disciplines,
        cl: plan.effCl,
        spellLevel: plan.meta.spellLevel,
        is10x,
        gmConfig
      });
      if (!elig.allowed && !game.user.isGM) return ui.notifications.error(elig.reasons[0]);

      const buffInfo = this._getActorBuffModifiers("alchemy");
      const goldEval = evaluateCraftGoldAndMaterials(this.actor, {
        marketPriceGp: plan.targetGp,
        isMagic: true,
        goldDiscountPct: (buffInfo.goldDiscount || 0) * 100,
        gmConfig
      });
      const ingInfo = goldEval.skipMaterials ? { list: [], allSatisfied: true } : this._resolveIngredientRequirements(plan.ingredients);
      if (!ingInfo.allSatisfied) return ui.notifications.error("Missing required botanical / alchemical ingredients.");

      const requireTools = getSafeSetting("requireTradeTools", true) !== false;
      const reqToolTier = gmConfig.enforceTieredTools === false ? "standard" : (plan.tier.requiredToolTier || "standard");
      if (requireTools) {
        const toolCheck = evaluateActorTradeTool(this.actor, "alchemy", reqToolTier);
        if (toolCheck.required && !toolCheck.satisfied) {
          return ui.notifications.error(`Missing Required Tool: ${toolCheck.requiredToolLabel || toolCheck.toolName}`);
        }
      }

      if (goldEval.deductGold && goldEval.rawGoldCostGp > 0) {
        if (!(await this._deductActorGp(goldEval.rawGoldCostGp))) {
          return ui.notifications.error(`Insufficient gold. Need ${formatGp(goldEval.rawGoldCostGp)} GP.`);
        }
      }

      if (!goldEval.skipMaterials) {
        for (const ing of ingInfo.list) {
          let needed = ing.qty;
          for (const itemId of ing.matchingItemIds) {
            if (needed <= 0) break;
            const invItem = this.actor.items.get(itemId);
            if (!invItem) continue;
            const curQty = invItem.system?.quantity ?? 1;
            if (curQty <= needed) { needed -= curQty; await invItem.delete(); }
            else { await invItem.update({ "system.quantity": curQty - needed }); needed = 0; }
          }
        }
      }

      const alchSkill = this._getTradeSkillMetrics("alchemy");
      const maxMastery = gmConfig.maxRankMasteryMult ?? 3.0;
      const speedDiv = Math.max(50, gmConfig.magicSpeedDivisor ?? 300);
      const masteryMult = Math.min(maxMastery, 1.0 + ((alchSkill.rank || 0) / 60));
      const estGpHr = Math.max(25, ((Math.max(plan.dc, alchSkill.mod + 100) * plan.dc) / speedDiv) * masteryMult * buffInfo.totalSpeedMult);
      const requiredRolls = Math.max(1, Math.ceil(plan.targetGp / estGpHr));
      const maxStrikes = (gmConfig.strikeThresholdType === "dynamic" ? Math.max(2, Math.floor(requiredRolls / 3)) : (gmConfig.fixedStrikes || 3)) + (buffInfo.extraStrikes || 0);

      const spellObj = typeof this.selectedPotionSpell.toObject === "function" ? this.selectedPotionSpell.toObject() : foundry.utils.deepClone(this.selectedPotionSpell);
      const projectId = foundry.utils.randomID();
      const projectName = `${plan.tier.prefix}Potion of ${this.selectedPotionSpell.name}`;
      const [projectItemDoc] = await this.actor.createEmbeddedDocuments("Item", [{
        name: `Work in Progress: ${projectName}`,
        type: "loot",
        img: "icons/svg/acid.svg",
        system: { quantity: 1, price: 0, weight: { value: 0.5 }, description: { value: `<p>Active brewing project for <strong>${projectName}</strong>.</p>` } },
        flags: { [MODULE_ID]: { isCraftingProjectItem: true, projectId } }
      }]);

      const projects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
      projects.push({
        id: projectId,
        projectItemId: projectItemDoc.id,
        name: projectName,
        baseItemId: this.selectedPotionSpell.id || this.selectedPotionSpell._id,
        baseItemData: spellObj,
        disciplineKey: alchSkill.key || "general",
        disciplineType: "alchemy",
        material: "base",
        isMasterwork: false,
        isBrewPotion: true,
        isWondrous: true,
        isWondrousCrossover: true,
        isMagic: false,
        alchemyTier: pTier,
        alchemyInfusions: pInf,
        spellCl: plan.effCl,
        spellLevel: plan.meta.spellLevel,
        failMode: gmConfig.failMode || "strikes",
        maxAllowedStrikes: maxStrikes,
        limitBreakApplied: false,
        targetGp: plan.targetGp,
        currentGp: 0,
        dc: plan.dc,
        requiredRolls,
        failedChecks: 0,
        shiftsLogged: [],
        consumedIngredients: ingInfo.list.map(i => ({ label: i.label, qty: i.qty }))
      });
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);
      if (await this._finishPendingQuickCraft()) return;
      ui.notifications.info(`Started brewing ${projectName}!`);
      this.activeTab = "active";
      this.render();
    });

    // ── Calligraphy & Scrolls Tab Listeners ──
    root.querySelector("#scroll-level-filter")?.addEventListener("change", e => {
      this.scrollLevelFilter = e.target.value;
      this._renderScrollSpellList(root);
    });
    root.querySelector("#scroll-search-input")?.addEventListener("input", e => {
      this.scrollSearchTerm = e.target.value;
      this._renderScrollSpellList(root);
    });
    root.querySelector("#workshop-scroll-list")?.addEventListener("click", async e => {
      const row = e.target.closest(".scroll-spell-row");
      if (!row) return;
      const doc = await CompendiumCache.getDocument(row.dataset.pack, row.dataset.id);
      if (doc) {
        const meta = extractSpellMeta(doc);
        this.selectedScrollSpell = doc;
        this.scrollCl = meta.minCl;
        this.scrollTradition = meta.defaultTradition;
        this.render();
      }
    });
    root.querySelector("#scroll-cl-input")?.addEventListener("change", e => {
      const meta = this.selectedScrollSpell ? extractSpellMeta(this.selectedScrollSpell) : { minCl: 1 };
      this.scrollCl = Math.max(meta.minCl, Math.min(20, parseInt(e.target.value, 10) || meta.minCl));
      this.render();
    });
    root.querySelector("#scroll-tradition-select")?.addEventListener("change", e => {
      this.scrollTradition = e.target.value || "arcane";
      this.render();
    });
    root.querySelector("#scroll-tier-select")?.addEventListener("change", e => {
      this.scrollTier = e.target.value || "standard";
      const cap = CALLIGRAPHY_SCROLL_TIERS[this.scrollTier]?.maxFlourishes || 0;
      if (this.scrollFlourishes.size > cap) {
        this.scrollFlourishes = new Set(Array.from(this.scrollFlourishes).slice(0, cap));
      }
      this.render();
    });
    root.querySelectorAll(".scroll-flourish-cb").forEach(cb => cb.addEventListener("change", e => {
      if (e.target.checked) this.scrollFlourishes.add(e.target.value);
      else this.scrollFlourishes.delete(e.target.value);
      this.render();
    }));
    root.querySelector("#start-scroll-project-btn")?.addEventListener("click", async () => {
      if (!this.selectedScrollSpell) return;
      const gmConfig = getWorkshopGmConfig();
      const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
      const station = checkCraftingStationProximity(this.actor, "calligraphy");
      if (!station.allowed) return ui.notifications.warn(station.reason);

      const sTier = gmConfig.enableIlluminatedScrolls !== false ? this.scrollTier : "standard";
      const sFl = gmConfig.enableIlluminatedScrolls !== false ? Array.from(this.scrollFlourishes) : [];
      const plan = computeScribeScrollPlan(this.selectedScrollSpell, {
        cl: this.scrollCl,
        tradition: this.scrollTradition,
        tierKey: sTier,
        flourishKeys: sFl,
        baseDc: (gmConfig.wondrousBaseDc ?? 150) - 10
      });
      const disciplines = this._getAvailableCraftDisciplines();
      const elig = evaluateMagicCraftEligibility(this.actor, {
        mode: "scrolls",
        disciplines,
        cl: plan.effCl,
        spellLevel: plan.meta.spellLevel,
        is10x,
        gmConfig
      });
      if (!elig.allowed && !game.user.isGM) return ui.notifications.error(elig.reasons[0]);

      const buffInfo = this._getActorBuffModifiers("calligraphy");
      const goldEval = evaluateCraftGoldAndMaterials(this.actor, {
        marketPriceGp: plan.targetGp,
        isMagic: true,
        goldDiscountPct: (buffInfo.goldDiscount || 0) * 100,
        gmConfig
      });
      const ingInfo = goldEval.skipMaterials ? { list: [], allSatisfied: true } : this._resolveIngredientRequirements(plan.ingredients);
      if (!ingInfo.allSatisfied) return ui.notifications.error("Missing required Vellum, Ink, or Arcane Residue.");

      const requireTools = getSafeSetting("requireTradeTools", true) !== false;
      const reqToolTier = gmConfig.enforceTieredTools === false ? "standard" : (plan.tier.requiredToolTier || "standard");
      if (requireTools) {
        const toolCheck = evaluateActorTradeTool(this.actor, "calligraphy", reqToolTier);
        if (toolCheck.required && !toolCheck.satisfied) {
          return ui.notifications.error(`Missing Required Tool: ${toolCheck.requiredToolLabel || toolCheck.toolName}`);
        }
      }

      if (goldEval.deductGold && goldEval.rawGoldCostGp > 0) {
        if (!(await this._deductActorGp(goldEval.rawGoldCostGp))) {
          return ui.notifications.error(`Insufficient gold. Need ${formatGp(goldEval.rawGoldCostGp)} GP.`);
        }
      }

      if (!goldEval.skipMaterials) {
        for (const ing of ingInfo.list) {
          let needed = ing.qty;
          for (const itemId of ing.matchingItemIds) {
            if (needed <= 0) break;
            const invItem = this.actor.items.get(itemId);
            if (!invItem) continue;
            const curQty = invItem.system?.quantity ?? 1;
            if (curQty <= needed) { needed -= curQty; await invItem.delete(); }
            else { await invItem.update({ "system.quantity": curQty - needed }); needed = 0; }
          }
        }
      }

      const calSkill = this._getTradeSkillMetrics("calligraphy");
      const maxMastery = gmConfig.maxRankMasteryMult ?? 3.0;
      const speedDiv = Math.max(50, gmConfig.magicSpeedDivisor ?? 300);
      const masteryMult = Math.min(maxMastery, 1.0 + ((calSkill.rank || 0) / 60));
      const estGpHr = Math.max(25, ((Math.max(plan.dc, calSkill.mod + 100) * plan.dc) / speedDiv) * masteryMult * buffInfo.totalSpeedMult);
      const requiredRolls = Math.max(1, Math.ceil(plan.targetGp / estGpHr));
      const maxStrikes = (gmConfig.strikeThresholdType === "dynamic" ? Math.max(2, Math.floor(requiredRolls / 3)) : (gmConfig.fixedStrikes || 3)) + (buffInfo.extraStrikes || 0);

      const spellObj = typeof this.selectedScrollSpell.toObject === "function" ? this.selectedScrollSpell.toObject() : foundry.utils.deepClone(this.selectedScrollSpell);
      const projectId = foundry.utils.randomID();
      const projectName = `${plan.tier.prefix}Scroll of ${this.selectedScrollSpell.name}`;
      const [projectItemDoc] = await this.actor.createEmbeddedDocuments("Item", [{
        name: `Work in Progress: ${projectName}`,
        type: "loot",
        img: "icons/svg/book.svg",
        system: { quantity: 1, price: 0, weight: { value: 0.1 }, description: { value: `<p>Active calligraphy scribing project for <strong>${projectName}</strong>.</p>` } },
        flags: { [MODULE_ID]: { isCraftingProjectItem: true, projectId } }
      }]);

      const projects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
      projects.push({
        id: projectId,
        projectItemId: projectItemDoc.id,
        name: projectName,
        baseItemId: this.selectedScrollSpell.id || this.selectedScrollSpell._id,
        baseItemData: spellObj,
        disciplineKey: calSkill.key || "general",
        disciplineType: "calligraphy",
        material: "base",
        isMasterwork: false,
        isScribeScroll: true,
        isWondrous: true,
        isWondrousCrossover: true,
        isMagic: false,
        scrollTradition: plan.tradition,
        scrollTier: sTier,
        scrollFlourishes: sFl,
        spellCl: plan.effCl,
        spellLevel: plan.meta.spellLevel,
        failMode: gmConfig.failMode || "strikes",
        maxAllowedStrikes: maxStrikes,
        limitBreakApplied: false,
        targetGp: plan.targetGp,
        currentGp: 0,
        dc: plan.dc,
        requiredRolls,
        failedChecks: 0,
        shiftsLogged: [],
        consumedIngredients: ingInfo.list.map(i => ({ label: i.label, qty: i.qty }))
      });
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);
      if (await this._finishPendingQuickCraft()) return;
      ui.notifications.info(`Started scribing ${projectName}!`);
      this.activeTab = "active";
      this.render();
    });

    root.querySelector("#workshop-wondrous-cat")?.addEventListener("change", e => {
      this.wondrousCategory = e.target.value;
      this._renderWondrousList(root);
    });

    root.querySelector("#workshop-wondrous-sort")?.addEventListener("change", e => {
      this.recipeSortBy = e.target.value;
      this._renderWondrousList(root);
    });

    root.querySelector("#workshop-wondrous-search")?.addEventListener("input", e => {
      this.wondrousSearchTerm = e.target.value;
      this._renderWondrousList(root);
    });

    root.querySelector("#workshop-wondrous-have-mats")?.addEventListener("change", e => {
      this.wondrousOnlyCraftable = e.target.checked;
      this._renderWondrousList(root);
    });

    root.querySelector("#wondrous-missing-prereqs")?.addEventListener("change", e => {
      this.wondrousMissingPrereqs = parseInt(e.target.value, 10) || 0;
      this.render();
    });

    root.querySelector("#wondrous-rushed-cb")?.addEventListener("change", e => {
      this.wondrousRushed = e.target.checked;
      this.render();
    });

    root.querySelector("#workshop-wondrous-list")?.addEventListener("click", async e => {
      const row = e.target.closest(".wondrous-item-row");
      if (!row) return;
      const doc = await CompendiumCache.getDocument(row.dataset.pack, row.dataset.id);
      if (doc) {
        this.selectedWondrousItem = doc;
        this.render();
      }
    });

    root.querySelector("#start-wondrous-project-btn")?.addEventListener("click", async () => {
      if (!this.selectedWondrousItem) return;

      const magicStation = checkCraftingStationProximity(this.actor, "magic");
      if (!magicStation.allowed) {
        return ui.notifications.warn(magicStation.reason);
      }

      const gmSettings = getWorkshopGmConfig();
      const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
      const metrics = this._computeWondrousMetrics(this.selectedWondrousItem, {
        rushed: this.wondrousRushed,
        missingPrereqs: this.wondrousMissingPrereqs
      });
      const disciplines = this._getAvailableCraftDisciplines();
      const elig = evaluateMagicCraftEligibility(this.actor, {
        mode: "wondrous",
        disciplines,
        item: this.selectedWondrousItem,
        cl: metrics.cl,
        is10x,
        gmConfig: gmSettings
      });
      if (!elig.allowed && !game.user.isGM) {
        return ui.notifications.error(elig.reasons[0]);
      }

      const buffInfo = this._getActorBuffModifiers("magic");
      const goldEval = evaluateCraftGoldAndMaterials(this.actor, {
        marketPriceGp: metrics.priceGp,
        isMagic: true,
        goldDiscountPct: (buffInfo.goldDiscount || 0) * 100,
        gmConfig: gmSettings
      });
      const ingredientsInfo = goldEval.skipMaterials ? { list: [], allSatisfied: true } : this._calculateWondrousIngredients(this.selectedWondrousItem);
      if (!ingredientsInfo.allSatisfied) {
        return ui.notifications.error("Missing required Arcane Residue or base materials.");
      }

      if (goldEval.deductGold && goldEval.rawGoldCostGp > 0) {
        const paid = await this._deductActorGp(goldEval.rawGoldCostGp);
        if (!paid) {
          return ui.notifications.error(`Insufficient gold. Need ${formatGp(goldEval.rawGoldCostGp)} GP (½ market value) to begin creation.`);
        }
      }

      let totalWeightAccumulator = Number(this.selectedWondrousItem.system?.weight?.value || 1.0);
      if (!goldEval.skipMaterials) {
        for (const ing of ingredientsInfo.list) {
          let needed = ing.qty;
          totalWeightAccumulator += (ing.unitWeight || 0.2) * ing.qty;
          for (const itemId of ing.matchingItemIds) {
            if (needed <= 0) break;
            const invItem = this.actor.items.get(itemId);
            if (!invItem) continue;
            const currentQty = invItem.system?.quantity ?? 1;
            if (currentQty <= needed) {
              needed -= currentQty;
              await invItem.delete();
            } else {
              await invItem.update({ "system.quantity": currentQty - needed });
              needed = 0;
            }
          }
        }
      }

      const backingDisc = elig.backingDiscipline;
      const spellcraft = this._getSpellcraftSkill();
      const driveRank = (gmSettings.requireTradeForMagicCrafting !== false && backingDisc) ? (backingDisc.rank || 0) : (spellcraft.rank || 0);
      const driveMod = (gmSettings.requireTradeForMagicCrafting !== false && backingDisc) ? (backingDisc.mod || 0) : (spellcraft.mod || 0);
      const maxMastery = gmSettings.maxRankMasteryMult ?? 3.0;
      const magicDiv = Math.max(50, gmSettings.magicSpeedDivisor ?? 300);
      const masteryMult = Math.min(maxMastery, 1.0 + (driveRank / 60));
      const estRoll = Math.max(metrics.dc, driveMod + 100);
      const estGpHr = Math.max(25, ((estRoll * metrics.dc) / magicDiv) * masteryMult * (this.wondrousRushed ? 2.0 : 1.0) * buffInfo.totalSpeedMult);
      const requiredRolls = Math.max(1, Math.ceil(metrics.priceGp / estGpHr));
      const baseStrikes = gmSettings.strikeThresholdType === "dynamic"
        ? Math.max(2, Math.floor(requiredRolls / 3))
        : (gmSettings.fixedStrikes || 3);
      const maxStrikes = baseStrikes + (buffInfo.extraStrikes || 0);

      const rawBaseData = typeof this.selectedWondrousItem.toObject === "function"
        ? this.selectedWondrousItem.toObject()
        : foundry.utils.deepClone(this.selectedWondrousItem);
      const projectId = foundry.utils.randomID();
      const projectName = this.selectedWondrousItem.name;

      const [projectItemDoc] = await this.actor.createEmbeddedDocuments("Item", [{
        name: `Work in Progress: ${projectName}`,
        type: "loot",
        img: this.selectedWondrousItem.img || "icons/commodities/materials/rune-slate-blue.webp",
        system: {
          quantity: 1,
          price: 0,
          weight: { value: Math.max(0.5, Math.round(totalWeightAccumulator * 100) / 100) },
          description: { value: `<p>An active wondrous / arcane creation project for <strong>${projectName}</strong>.</p>` }
        },
        flags: { [MODULE_ID]: { isCraftingProjectItem: true, projectId } }
      }]);

      const newProject = {
        id: projectId,
        projectItemId: projectItemDoc.id,
        name: projectName,
        baseItemId: this.selectedWondrousItem.id || this.selectedWondrousItem._id,
        baseItemData: rawBaseData,
        disciplineKey: backingDisc?.key || this.selectedDiscipline || "general",
        disciplineType: backingDisc?.type || "magic",
        material: "base",
        isMasterwork: false,
        isRefining: false,
        isToolBlueprint: false,
        isWondrous: true,
        isWondrousCrossover: Boolean(backingDisc && gmSettings.requireTradeForMagicCrafting !== false),
        isMagic: false,
        isRushed: this.wondrousRushed,
        failMode: gmSettings.failMode || "strikes",
        maxAllowedStrikes: maxStrikes,
        limitBreakApplied: false,
        targetGp: metrics.priceGp,
        currentGp: 0,
        dc: metrics.dc,
        requiredRolls,
        failedChecks: 0,
        shiftsLogged: [],
        consumedIngredients: ingredientsInfo.list.map(i => ({ label: i.label, qty: i.qty }))
      };

      const projects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
      projects.push(newProject);
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);

      if (await this._finishPendingQuickCraft()) return;
      ui.notifications.info(`Started Wondrous / Arcane project: ${projectName}!`);
      this.activeTab = "active";
      this.render();
    });

    root.querySelector("#workshop-search-input")?.addEventListener("input", e => {
      this.searchTerm = e.target.value;
      this._renderBlueprintList(root);
    });

    root.querySelector("#workshop-have-materials-cb")?.addEventListener("change", e => {
      this.onlyCraftable = e.target.checked;
      this._renderBlueprintList(root);
    });

    root.querySelector("#workshop-blueprint-list")?.addEventListener("click", async e => {
      const row = e.target.closest(".bench-item-row");
      if (!row) return;
      const id = row.dataset.id;
      const isRefining = row.dataset.refining === "true";
      const isTool = row.dataset.tool === "true";
      const isCustom = row.dataset.custom === "true";

      if (isCustom) {
        const found = (this.combinedItems || []).find(i => i._id === id && i.isCustomRecipe);
        if (found) this.selectedBaseItem = found;
        this.render();
      } else if ((this.combinedItems || []).some(i => i._id === id && i.isHearthRecipe)) {
        const found = (this.combinedItems || []).find(i => i._id === id && i.isHearthRecipe);
        if (found) this.selectedBaseItem = found;
        this.render();
      } else if (isTool) {
        const found = (this.combinedItems || []).find(i => i._id === id && i.isToolBlueprint);
        if (found) this.selectedBaseItem = found;
        this.render();
      } else if (isRefining) {
        const found = REFINING_RECIPES.find(r => r.id === id);
        if (found) {
          this.selectedBaseItem = {
            ...found,
            _id: found.id,
            isRefiningRecipe: true,
            system: { price: { base: found.targetPrice, unit: "gp" }, weight: { value: found.weight } }
          };
        }
        this.render();
      } else {
        const packKey = row.dataset.pack;
        const doc = await CompendiumCache.getDocument(packKey, id);
        if (doc) {
          this.selectedBaseItem = doc;
          this.render();
        }
      }
    });

    root.querySelector("#workshop-material-select")?.addEventListener("change", e => {
      this.selectedMaterial = e.target.value;
      this.render();
    });

    root.querySelector("#workshop-is-masterwork")?.addEventListener("change", e => {
      this.isMasterwork = e.target.checked;
      this.render();
    });

    root.querySelector("#workshop-alchemy-tier")?.addEventListener("change", e => {
      this.alchemyTier = e.target.value || "standard";
      const cap = ALCHEMY_POTENCY_TIERS[this.alchemyTier]?.maxInfusions || 0;
      if (this.alchemyInfusions.size > cap) {
        this.alchemyInfusions = new Set(Array.from(this.alchemyInfusions).slice(0, cap));
      }
      this.render();
    });

    root.querySelector("#workshop-venom-tier")?.addEventListener("change", e => {
      this.venomTier = e.target.value || "standard";
      this.render();
    });

    root.querySelector("#workshop-venom-delivery")?.addEventListener("change", e => {
      this.venomDelivery = e.target.value || "default";
      this.render();
    });

    root.querySelectorAll(".workshop-alchemy-inf-cb").forEach(cb => {
      cb.addEventListener("change", e => {
        if (e.target.checked) this.alchemyInfusions.add(e.target.value);
        else this.alchemyInfusions.delete(e.target.value);
        this.render();
      });
    });

    root.querySelector("#workshop-limit-break")?.addEventListener("change", e => {
      this.applyLimitBreak = e.target.checked;
    });

    root.querySelector("#workshop-acc-dc")?.addEventListener("change", e => {
      this.acceleratedDcBonus = parseInt(e.target.value, 10) || 0;
      this.render();
    });

    root.querySelectorAll(".magic-select-row").forEach(row => {
      row.addEventListener("click", e => {
        const id = e.currentTarget.dataset.id;
        const targetItem = this.actor.items.get(id);
        if (!targetItem) return;

        const curHp = targetItem.system?.hp?.value ?? targetItem.system?.hp?.max ?? 10;
        const maxHp = targetItem.system?.hp?.max ?? curHp;
        if (targetItem.system?.broken || curHp <= 0 || curHp < Math.ceil(maxHp * 0.25)) {
          return ui.notifications.error("This item is broken or severely damaged! You must repair it on the Repair tab before enchanting.");
        }

        this.selectedMagicItem = targetItem;
        this.selectedMagicProperties.clear();
        this.render();
      });
    });

    root.querySelector("#magic-enh-select")?.addEventListener("change", e => {
      this.magicEnhLevel = parseInt(e.target.value, 10) || 0;
      this.render();
    });

    root.querySelectorAll(".magic-prop-cb").forEach(cb => {
      cb.addEventListener("change", e => {
        if (e.target.checked) this.selectedMagicProperties.add(e.target.value);
        else this.selectedMagicProperties.delete(e.target.value);
        this.render();
      });
    });

    root.querySelector("#magic-rushed-cb")?.addEventListener("change", e => {
      this.isRushedMagic = e.target.checked;
      this.render();
    });

    root.querySelector("#magic-short-names")?.addEventListener("change", e => {
      this.magicShortCompoundNames = e.target.checked;
    });

    root.querySelectorAll(".repair-select-row").forEach(row => {
      row.addEventListener("click", e => {
        const id = e.currentTarget.dataset.id;
        this.selectedRepairItem = this.actor.items.get(id);
        this.render();
      });
    });

    root.querySelector("#repair-waive-materials")?.addEventListener("change", e => {
      this.waiveRepairMaterials = e.target.checked;
      this.render();
    });

    root.querySelector("#execute-repair-shift-btn")?.addEventListener("click", async () => {
      if (!this.selectedRepairItem) return;

      const rep = this._getRepairRequirements(this.selectedRepairItem);
      if (!rep.allSatisfied && !this.waiveRepairMaterials) {
        return ui.notifications.error("Missing required materials to perform repair!");
      }

      if (!this.waiveRepairMaterials) {
        for (const ing of rep.ingredients) {
          let needed = ing.qty;
          for (const itemId of ing.matchingItemIds) {
            if (needed <= 0) break;
            const invItem = this.actor.items.get(itemId);
            if (!invItem) continue;
            const currentQty = invItem.system?.quantity ?? 1;
            if (currentQty <= needed) {
              needed -= currentQty;
              await invItem.delete();
            } else {
              await invItem.update({ "system.quantity": currentQty - needed });
              needed = 0;
            }
          }
        }
      }

      const disciplines = this._getAvailableCraftDisciplines();
      const currentDisc = disciplines.find(d => d.key === this.selectedDiscipline) || disciplines[0];
      const buffInfo = this._getActorBuffModifiers(currentDisc.type);
      const totalMod = currentDisc.mod + buffInfo.totalCheckMod;

      const roll = await new Roll("1d200 + @mod", { mod: totalMod }).evaluate();
      await roll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        flavor: `<strong>${this.actor.name}</strong> works 1 hour repairing <em>${this.selectedRepairItem.name}</em> (DC ${rep.dc})`
      });

      const totalRoll = roll.total;
      const mos = totalRoll - rep.dc;

      if (mos >= 0) {
        const hpRestored = Math.max(1, Math.floor(totalRoll / 10));
        const curHp = this.selectedRepairItem.system?.hp?.value ?? 0;
        const maxHp = this.selectedRepairItem.system?.hp?.max ?? (curHp + 10);
        const priorMarks = Number(this.selectedRepairItem.flags?.[MODULE_ID]?.gearWear?.marks || 0);
        const newHp = Math.min(maxHp, curHp + hpRestored);

        const wasBroken = this.selectedRepairItem.system?.broken === true;
        const isStillBroken = newHp < Math.ceil(maxHp * 0.25);

        const repUpdate = {
          "system.hp.value": newHp,
          "system.broken": isStillBroken
        };
        if (this.selectedRepairItem.system?.hp && "offset" in this.selectedRepairItem.system.hp) {
          repUpdate["system.hp.offset"] = Math.min(0, newHp - maxHp);
        }
        if (priorMarks > 0) {
          repUpdate[`flags.${MODULE_ID}.gearWear`] = { marks: 0, patchedMarks: 0, lastPatchedAt: 0 };
        }

        await this.selectedRepairItem.update(repUpdate, { _d200ClearWearMarks: true, _d200GearWearInternal: true });

        const markNote = priorMarks > 0 ? ` Permanently cleared ${priorMarks} Wear Mark${priorMarks === 1 ? "" : "s"}!` : "";
        if (wasBroken && !isStillBroken) {
          ui.notifications.info(`Integrity restored (${newHp}/${maxHp} HP)! The Broken condition has been removed.${markNote}`);
        } else {
          ui.notifications.info(`Repair Successful! Restored +${hpRestored} HP (${newHp}/${maxHp} HP).${markNote}`);
        }
      } else {
        ui.notifications.warn(`Repair Shift Failed (Roll ${totalRoll} vs DC ${rep.dc}). Time expended with no structural restoration.`);
      }

      this.render();
    });

    root.querySelector("#start-project-btn")?.addEventListener("click", async () => {
      if (!this.selectedBaseItem) return;

      const isRefining = this.selectedBaseItem.isRefiningRecipe === true;
      const isToolBp = this.selectedBaseItem.isToolBlueprint === true;
      const isCustomRec = this.selectedBaseItem.isCustomRecipe === true;
      const isHearthRec = this.selectedBaseItem.isHearthRecipe === true;
      const isWondrousCross = Boolean(this.selectedBaseItem.isWondrousCrossover || isMagicOrWondrousItem(this.selectedBaseItem));
      const effectiveMw = this._supportsMasterwork(this.selectedBaseItem) && this.isMasterwork;
      const disciplinesPre = this._getAvailableCraftDisciplines();
      const currentDiscPre = disciplinesPre.find(d => d.key === this.selectedDiscipline) || disciplinesPre[0];

      const stationCheck = checkCraftingStationProximity(this.actor, currentDiscPre.type);
      if (!stationCheck.allowed) {
        return ui.notifications.warn(`${stationCheck.reason}`);
      }

      const requireTools = getSafeSetting("requireTradeTools", true) !== false;
      const reqToolTier = this._getRequiredToolTierForRecipe(this.selectedBaseItem, isWondrousCross ? true : effectiveMw);
      const toolTradeTarget = isToolBp
        ? (this.selectedBaseItem.toolTradeKey === "magic" ? currentDiscPre.type : this.selectedBaseItem.toolTradeKey)
        : currentDiscPre.type;
      if (requireTools && reqToolTier !== "none") {
        const toolCheck = evaluateActorTradeTool(this.actor, toolTradeTarget, reqToolTier);
        if (toolCheck.required && !toolCheck.satisfied) {
          return ui.notifications.error(`Missing Required Trade Tool: ${toolCheck.requiredToolLabel || toolCheck.toolName} (craft one on the Recipe Bench or check the "PF1e D200 Master: Artisan Tools" compendium).`);
        }
      }

      const gmSettings = getWorkshopGmConfig();
      const buffPre = this._getActorBuffModifiers(currentDiscPre.type);
      const isPoisonBenchTarget = !isRefining && !isToolBp && !isCustomRec && !isHearthRec && isBroadPoisonItem(this.selectedBaseItem) && gmSettings.enableMasterVenomcraft !== false;
      const isAlchemyBenchTarget = !isPoisonBenchTarget && this._isAlchemyEnhancementTarget(this.selectedBaseItem);
      const benchVenomTier = isPoisonBenchTarget ? (VENOMCRAFT_TIERS[this.venomTier] || VENOMCRAFT_TIERS.standard) : VENOMCRAFT_TIERS.standard;
      const benchVenomDel = isPoisonBenchTarget ? (VENOM_DELIVERY_MODS[this.venomDelivery] || VENOM_DELIVERY_MODS.default) : VENOM_DELIVERY_MODS.default;
      const benchAlchTier = (isAlchemyBenchTarget && gmSettings.enableEnhancedAlchemy !== false)
        ? (ALCHEMY_POTENCY_TIERS[this.alchemyTier] || ALCHEMY_POTENCY_TIERS.standard)
        : ALCHEMY_POTENCY_TIERS.standard;
      const benchAlchInfs = (isAlchemyBenchTarget && gmSettings.enableAlchemyInfusions !== false)
        ? Array.from(this.alchemyInfusions || []).slice(0, benchAlchTier.maxInfusions || 0)
        : [];
      let benchAlchMult = isPoisonBenchTarget
        ? ((benchVenomTier.priceMult || 1.0) * (benchVenomDel.priceMult || 1.0))
        : (benchAlchTier.priceMult || 1.0);
      let benchAlchDcExtra = isPoisonBenchTarget
        ? ((benchVenomTier.dcBonus || 0) + (benchVenomDel.dcAdd || 0))
        : (benchAlchTier.dcBonus || 0);
      if (isAlchemyBenchTarget) {
        for (const ik of benchAlchInfs) {
          const inf = ALCHEMY_INFUSIONS[ik];
          if (inf) { benchAlchMult *= inf.priceMult; benchAlchDcExtra += inf.dcAdd; }
        }
      }
      const baseMetrics = isWondrousCross ? this._computeWondrousMetrics(this.selectedBaseItem) : this._computeItemCraftMetrics(this.selectedBaseItem);
      const overrideObj = findRecipeOverride(this.selectedBaseItem);
      const basePrice = overrideObj?.basePrice ?? ((isRefining || isToolBp || isWondrousCross || isCustomRec || isHearthRec) ? (this.selectedBaseItem.targetPrice || getItemPrice(this.selectedBaseItem) || 50) : (getItemPrice(this.selectedBaseItem) || 10));
      const targetGp = (isAlchemyBenchTarget || isPoisonBenchTarget)
        ? Math.max(1, Math.round(basePrice * benchAlchMult))
        : (isRefining || isToolBp || isWondrousCross || isHearthRec || !effectiveMw) ? basePrice : basePrice + 300;

      const goldEval = evaluateCraftGoldAndMaterials(this.actor, {
        marketPriceGp: isRefining ? 0 : targetGp,
        isMagic: isWondrousCross,
        goldDiscountPct: (buffPre.goldDiscount || 0) * 100,
        gmConfig: gmSettings
      });
      const ingredientsInfo = goldEval.skipMaterials ? { list: [], allSatisfied: true } : this._calculateRequiredIngredients(this.selectedBaseItem, this.selectedMaterial, effectiveMw);
      if (!ingredientsInfo.allSatisfied) {
        return ui.notifications.error("You do not have all required ingredients in inventory.");
      }

      if (goldEval.deductGold && goldEval.rawGoldCostGp > 0 && !isRefining) {
        const paid = await this._deductActorGp(goldEval.rawGoldCostGp);
        if (!paid) {
          return ui.notifications.error(`Insufficient gold. Need ${formatGp(goldEval.rawGoldCostGp)} GP to begin crafting.`);
        }
      }

      let totalWeightAccumulator = (isRefining || isToolBp) ? (this.selectedBaseItem.weight || 2.0) : (this.selectedBaseItem.system?.weight?.value || 2.0);

      if (!goldEval.skipMaterials) {
        for (const ing of ingredientsInfo.list) {
          let needed = ing.qty;
          totalWeightAccumulator += (ing.unitWeight || 1.0) * ing.qty;

          for (const itemId of ing.matchingItemIds) {
            if (needed <= 0) break;
            const invItem = this.actor.items.get(itemId);
            if (!invItem) continue;

            const currentQty = invItem.system?.quantity ?? 1;
            if (currentQty <= needed) {
              needed -= currentQty;
              await invItem.delete();
            } else {
              await invItem.update({ "system.quantity": currentQty - needed });
              needed = 0;
            }
          }
        }
      }

      const currentDisc = currentDiscPre;
      const dc = (isRefining || isToolBp) ? this.selectedBaseItem.dc : isWondrousCross ? baseMetrics.dc : baseMetrics.dc + benchAlchDcExtra + this.acceleratedDcBonus;
      const maxMastery = gmSettings.maxRankMasteryMult ?? 3.0;
      const speedDiv = isWondrousCross
        ? Math.max(50, gmSettings.magicSpeedDivisor ?? 300)
        : Math.max(200, gmSettings.mundaneSpeedDivisor ?? 1500);
      const estSpeedMult = Math.min(maxMastery, 1.0 + ((currentDisc.rank || 0) / 60)) * buffPre.totalSpeedMult;
      const estGpPerHr = Math.max(10, ((Math.max(dc, currentDisc.mod + 100) * dc) / speedDiv) * estSpeedMult);
      const requiredRolls = Math.max(1, Math.ceil(targetGp / estGpPerHr));
      const prefixLabel = isPoisonBenchTarget ? (benchVenomTier.prefix || "") : isAlchemyBenchTarget ? (benchAlchTier.prefix || "") : (isRefining || isToolBp || isWondrousCross || isHearthRec || !effectiveMw) ? "" : "Masterwork ";

      const rawBaseData = (isRefining || isToolBp || isCustomRec || isHearthRec) ? { ...this.selectedBaseItem } : (typeof this.selectedBaseItem.toObject === "function" ? this.selectedBaseItem.toObject() : foundry.utils.deepClone(this.selectedBaseItem));

      const baseStrikes = gmSettings.strikeThresholdType === "dynamic"
        ? Math.max(2, Math.floor(requiredRolls / 3))
        : (gmSettings.fixedStrikes || 3);
      const maxStrikes = baseStrikes + (buffPre.extraStrikes || 0);

      if (this.applyLimitBreak) {
        const todayStr = new Date().toISOString().split("T")[0];
        const flagData = this.actor.getFlag(MODULE_ID, "limitBreakTracker") || { date: todayStr, uses: 0 };
        const uses = flagData.date === todayStr ? flagData.uses + 1 : 1;
        await this.actor.setFlag(MODULE_ID, "limitBreakTracker", { date: todayStr, uses });
      }

      const projectId = foundry.utils.randomID();
      const projectName = isToolBp ? this.selectedBaseItem.toolDisplayName : `${prefixLabel}${this.selectedBaseItem.name}`;

      const [projectItemDoc] = await this.actor.createEmbeddedDocuments("Item", [{
        name: `Work in Progress: ${projectName}`,
        type: "loot",
        img: isToolBp ? (this.selectedBaseItem.img || "icons/tools/smithing/hammer-sledge-steel-grey.webp") : isRefining ? "icons/commodities/metal/ingot-iron.webp" : "icons/commodities/materials/rune-slate-blue.webp",
        system: {
          quantity: 1,
          price: 0,
          weight: { value: Math.max(0.5, Math.round(totalWeightAccumulator * 100) / 100) },
          description: { value: `<p>An active workbench project for <strong>${projectName}</strong> currently undergoing fabrication.</p>` }
        },
        flags: {
          [MODULE_ID]: {
            isCraftingProjectItem: true,
            projectId
          }
        }
      }]);

      const newProject = {
        id: projectId,
        projectItemId: projectItemDoc.id,
        name: projectName,
        baseItemId: this.selectedBaseItem.id || this.selectedBaseItem._id,
        baseItemData: rawBaseData,
        disciplineKey: currentDisc.key,
        disciplineType: currentDisc.type,
        material: this.selectedMaterial,
        isMasterwork: isToolBp ? (this.selectedBaseItem.toolTier !== "standard") : effectiveMw,
        isRefining,
        isToolBlueprint: isToolBp,
        isCustomRecipe: isCustomRec,
        isHearthRecipe: isHearthRec,
        isMasterVenom: isPoisonBenchTarget,
        venomTier: isPoisonBenchTarget ? benchVenomTier.id : "standard",
        venomDelivery: isPoisonBenchTarget ? benchVenomDel.id : "default",
        isEnhancedAlchemy: isAlchemyBenchTarget,
        alchemyTier: isAlchemyBenchTarget ? benchAlchTier.id : "standard",
        alchemyInfusions: isAlchemyBenchTarget ? benchAlchInfs : [],
        isWondrous: isWondrousCross,
        isWondrousCrossover: isWondrousCross,
        isMagic: false,
        failMode: gmSettings.failMode || "strikes",
        maxAllowedStrikes: maxStrikes,
        limitBreakApplied: this.applyLimitBreak,
        targetGp,
        currentGp: 0,
        dc,
        requiredRolls,
        failedChecks: 0,
        shiftsLogged: [],
        consumedIngredients: ingredientsInfo.list.map(i => ({ label: i.label, qty: i.qty }))
      };

      const projects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
      projects.push(newProject);
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);

      this.applyLimitBreak = false;
      if (await this._finishPendingQuickCraft()) return;
      ui.notifications.info("Deducted materials and placed project item in inventory!");
      this.activeTab = "active";
      this.render();
    });

    root.querySelector("#start-magic-project-btn")?.addEventListener("click", async () => {
      if (!this.selectedMagicItem) return;

      const magicStation = checkCraftingStationProximity(this.actor, "magic");
      if (!magicStation.allowed) {
        return ui.notifications.warn(`${magicStation.reason}`);
      }

      const curHp = this.selectedMagicItem.system?.hp?.value ?? this.selectedMagicItem.system?.hp?.max ?? 10;
      const maxHp = this.selectedMagicItem.system?.hp?.max ?? curHp;
      if (this.selectedMagicItem.system?.broken || curHp <= 0 || curHp < Math.ceil(maxHp * 0.25)) {
        return ui.notifications.error("Cannot enchant a broken or severely damaged item! Repair it first.");
      }

      const isArmorEnchant = this.selectedMagicItem.type === "armor" || this.selectedMagicItem.system?.armor !== undefined;
      const customProps = getSafeSetting("customProperties", {});
      const availableProps = isArmorEnchant ? { ...ARMOR_ENCHANTMENTS, ...customProps } : { ...WEAPON_ENCHANTMENTS, ...customProps };

      let totalEqBonus = Number(this.magicEnhLevel);
      for (const p of this.selectedMagicProperties) totalEqBonus += (availableProps[p]?.cost || 0);

      const magicPrereqs = this._checkMagicCraftPrerequisites(this.selectedMagicItem);
      const gmSettings = getWorkshopGmConfig();
      const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
      const disciplines = this._getAvailableCraftDisciplines();
      const magicElig = evaluateMagicCraftEligibility(this.actor, {
        mode: "magic",
        disciplines,
        item: this.selectedMagicItem,
        isArmor: isArmorEnchant,
        targetEnh: Math.max(1, totalEqBonus || Number(this.magicEnhLevel || 1)),
        is10x,
        gmConfig: gmSettings
      });
      if (!magicElig.allowed && !game.user.isGM) {
        return ui.notifications.error(magicElig.reasons[0]);
      }
      if (Number(this.magicEnhLevel) > magicPrereqs.maxAllowedBaseEnh || totalEqBonus > magicPrereqs.maxAllowedTotalTier) {
        return ui.notifications.error(`Cannot enchant Tier +${totalEqBonus}. Your ranks cap you at +${magicPrereqs.maxAllowedBaseEnh} Base Enh / Tier +${magicPrereqs.maxAllowedTotalTier} Total.`);
      }

      const requireTools = getSafeSetting("requireTradeTools", true) !== false;
      const reqMagicToolTier = this._getRequiredMagicToolTier(totalEqBonus);
      if (requireTools) {
        const mToolCheck = evaluateActorTradeTool(this.actor, "magic", reqMagicToolTier);
        if (mToolCheck.required && !mToolCheck.satisfied) {
          return ui.notifications.error(`Tier +${totalEqBonus} Enchanting requires: ${mToolCheck.requiredToolLabel}.`);
        }
      }

      const magicBuffInfo = this._getActorBuffModifiers("magic");
      const baseMultCost = isArmorEnchant ? 500 : 1000;
      const oldTierPre = Math.max(0, Math.floor((this.selectedMagicItem.system?.enh || 0) / 10));
      const oldCostPre = Math.pow(oldTierPre, 2) * baseMultCost;
      const targetGp = Math.max(baseMultCost, (Math.pow(totalEqBonus, 2) * baseMultCost) - oldCostPre);

      const goldEval = evaluateCraftGoldAndMaterials(this.actor, {
        marketPriceGp: targetGp,
        isMagic: true,
        goldDiscountPct: (magicBuffInfo.goldDiscount || 0) * 100,
        gmConfig: gmSettings
      });
      const reagentsInfo = goldEval.skipMaterials ? { list: [], allSatisfied: true } : this._calculateMagicReagents(totalEqBonus, this.selectedMagicProperties, this.selectedMagicItem);
      if (!reagentsInfo.allSatisfied) {
        return ui.notifications.error("You do not have all required catalysts/residue in inventory.");
      }

      if (goldEval.deductGold && goldEval.rawGoldCostGp > 0) {
        const paid = await this._deductActorGp(goldEval.rawGoldCostGp);
        if (!paid) {
          return ui.notifications.error(`Insufficient gold. Need ${formatGp(goldEval.rawGoldCostGp)} GP (½ upgrade value) to begin enchanting.`);
        }
      }

      let totalWeightAccumulator = Number(this.selectedMagicItem.system?.weight?.value || 2.0);

      if (!goldEval.skipMaterials) {
        for (const ing of reagentsInfo.list) {
          let needed = ing.qty;
          totalWeightAccumulator += (ing.unitWeight || 0.1) * ing.qty;

          for (const itemId of ing.matchingItemIds) {
            if (needed <= 0) break;
            const invItem = this.actor.items.get(itemId);
            if (!invItem) continue;

            const currentQty = invItem.system?.quantity ?? 1;
            if (currentQty <= needed) {
              needed -= currentQty;
              await invItem.delete();
            } else {
              await invItem.update({ "system.quantity": currentQty - needed });
              needed = 0;
            }
          }
        }
      }

      const baseItemBackup = this.selectedMagicItem.toObject();
      const baseItemDocId = this.selectedMagicItem.id;
      const oldEnhVal = Number(this.selectedMagicItem.system?.enh || 0);
      const trueBaseHp = Number(
        this.selectedMagicItem._source?.system?.hp?.base
        ?? Math.max(10, maxHp - (oldEnhVal * 10))
      );
      baseItemBackup.system.hp = {
        base: trueBaseHp,
        offset: Math.min(0, curHp - maxHp),
        value: curHp,
        max: maxHp
      };
      await this.selectedMagicItem.delete();

      const magicBaseDc = gmSettings.magicBaseDc ?? 220;
      const magicLinear = gmSettings.magicLinear ?? 15;
      const magicQuad = gmSettings.magicQuad ?? 5;
      const rushedPenalty = gmSettings.magicRushedDc ?? 50;

      const magicBuffSpeed = magicBuffInfo.totalSpeedMult;
      const estMagicGpPerHr = 125 * (this.isRushedMagic ? 2.0 : 1.0) * magicBuffSpeed;
      const requiredRolls = Math.max(2, Math.ceil(targetGp / estMagicGpPerHr));
      const compoundingDc = magicBaseDc + (magicLinear * totalEqBonus) + (magicQuad * Math.pow(totalEqBonus, 2)) + (this.isRushedMagic ? rushedPenalty : 0);

      const baseMagicStrikes = gmSettings.strikeThresholdType === "dynamic"
        ? Math.max(2, Math.floor(requiredRolls / 3))
        : (gmSettings.fixedStrikes || 3);
      const maxStrikes = baseMagicStrikes + (magicBuffInfo.extraStrikes || 0);

      const projectId = foundry.utils.randomID();
      const projectName = `+${Number(this.magicEnhLevel) * 10} Enchantment: ${baseItemBackup.name}`;

      const [projectItemDoc] = await this.actor.createEmbeddedDocuments("Item", [{
        name: `Work in Progress: ${projectName}`,
        type: "loot",
        img: "icons/commodities/materials/rune-slate-blue.webp",
        system: {
          quantity: 1,
          price: 0,
          weight: { value: Math.max(0.5, Math.round(totalWeightAccumulator * 100) / 100) },
          description: { value: `<p>An active arcane enchanting project for <strong>${projectName}</strong> currently bound in the runic matrix.</p>` }
        },
        flags: {
          [MODULE_ID]: {
            isCraftingProjectItem: true,
            projectId
          }
        }
      }]);

      const newProject = {
        id: projectId,
        projectItemId: projectItemDoc.id,
        name: projectName,
        baseItemId: baseItemDocId,
        baseItemData: baseItemBackup,
        disciplineKey: magicElig.backingDiscipline?.key || this.selectedDiscipline || "general",
        disciplineType: magicElig.backingDiscipline?.type || "magic",
        isUpgrade: (baseItemBackup.system?.enh || 0) > 0,
        material: "base",
        isMasterwork: true,
        isMagic: true,
        isRushed: this.isRushedMagic,
        failMode: gmSettings.failMode || "strikes",
        maxAllowedStrikes: maxStrikes,
        magicEnhLevel: Number(this.magicEnhLevel),
        selectedMagicProperties: Array.from(this.selectedMagicProperties),
        magicShortCompoundNames: this.magicShortCompoundNames,
        targetGp,
        currentGp: 0,
        dc: compoundingDc,
        requiredRolls,
        failedChecks: 0,
        shiftsLogged: [],
        consumedIngredients: reagentsInfo.list.map(i => ({ label: i.label, qty: i.qty }))
      };

      const projects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
      projects.push(newProject);
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);

      ui.notifications.info(`Base item placed into enchanting matrix (${projectItemDoc.system.weight.value} lbs total project weight)!`);
      this.selectedMagicItem = null;
      this.activeTab = "active";
      this.render();
    });

    const executeShiftRoll = (proj) => this._executeSingleShiftRoll(proj);

    root.querySelectorAll(".work-batch-shift-btn").forEach(btn => {
      btn.addEventListener("click", async e => {
        const idx = Number(e.currentTarget.dataset.idx);
        const totalHours = parseInt(e.currentTarget.dataset.hours, 10) || 1;
        const projects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
        const proj = projects[idx];
        if (!proj) return;

        let hoursWorked = 0;
        let earlyFinished = false;

        for (let h = 1; h <= totalHours; h++) {
          hoursWorked = h;
          const res = await executeShiftRoll(proj);

          if (res.isRuined) {
            ui.notifications.error(`Project Ruined! Work on ${proj.name} collapsed.`);

            const pItem = this.actor.items.find(it => it.id === proj.projectItemId || it.flags?.[MODULE_ID]?.projectId === proj.id);
            if (pItem) await pItem.delete();

            if (proj.isMagic && proj.baseItemData) {
              const restoredData = foundry.utils.deepClone(proj.baseItemData);
              const targetHp = (res.isBroken || (restoredData.system.hp?.value ?? 1) <= 0) ? 0 : (restoredData.system.hp?.value ?? 10);
              const targetMaxHp = restoredData.system.hp?.max ?? 10;
              const preservedBase = restoredData.system.hp?.base ?? Math.max(10, targetMaxHp - ((Number(restoredData.system?.enh) || 0) * 10));
              const hpOffset = Math.min(0, targetHp - targetMaxHp);
              const isBrokenCondition = targetHp <= 0 || targetHp < Math.ceil(targetMaxHp * 0.25);

              restoredData.system.hp = { base: preservedBase, offset: hpOffset };
              restoredData.system.broken = isBrokenCondition;

              const [restoredDoc] = await this.actor.createEmbeddedDocuments("Item", [restoredData]);
              if (restoredDoc) {
                await restoredDoc.update({
                  "system.hp.offset": hpOffset,
                  "system.broken": isBrokenCondition
                });
              }
            }

            projects.splice(idx, 1);
            await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);
            this.render();
            return;
          }

          if (proj.currentGp >= proj.targetGp) {
            earlyFinished = true;
            break;
          }
        }

        await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);

        if (earlyFinished && hoursWorked < totalHours) {
          const remainingHours = totalHours - hoursWorked;
          const daysLeft = Math.floor(remainingHours / 8);
          const hoursLeft = remainingHours % 8;
          const finishedDay = Math.floor((hoursWorked - 1) / 8) + 1;
          const finishedHour = ((hoursWorked - 1) % 8) + 1;

          new DialogV2({
            window: { title: "Project Finished Early!", icon: "fas fa-check-circle" },
            content: `
              <div style="font-size:0.9em; padding:6px; line-height:1.4;">
                <p><strong>${proj.name}</strong> was completed on <strong>Day ${finishedDay}, Hour ${finishedHour}</strong>!</p>
                <p style="background:#e8f4fd; border:1px solid #b6e0fe; padding:6px; border-radius:4px; color:#1a365d;">
                  You have <strong>${daysLeft > 0 ? `${daysLeft} workdays and ` : ""}${hoursLeft} hours</strong> of downtime remaining from your shift.
                </p>
                <p>Would you like to claim this finished item right now and return to the workbench to start another project with your remaining time?</p>
              </div>
            `,
            buttons: [
              {
                action: "claimAndStart",
                label: "Claim & Start New Project",
                default: true,
                callback: async () => {
                  await this._claimProjectItem(idx);
                  this.activeTab = "bench";
                  this.render();
                }
              },
              {
                action: "justSave",
                label: "Save for Later",
                callback: () => this.render()
              }
            ]
          }).render({ force: true });
        } else {
          this.render();
        }
      });
    });

    root.querySelectorAll(".claim-project-btn").forEach(btn => {
      btn.addEventListener("click", async e => {
        const idx = Number(e.currentTarget.dataset.idx);
        await this._claimProjectItem(idx);
      });
    });

    root.querySelectorAll(".abandon-project-btn").forEach(btn => {
      btn.addEventListener("click", async e => {
        const idx = Number(e.currentTarget.dataset.idx);
        const projects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
        const proj = projects[idx];
        if (!proj) return;

        const confirmed = await DialogV2.confirm({
          window: { title: "Abandon Crafting Project", icon: "fas fa-trash" },
          content: `<p>Are you sure you want to abandon <strong>${proj.name}</strong>? The project item will be removed and you will salvage 50% of the raw physical materials as scrap.</p>`,
          rejectClose: false,
          modal: true
        });
        if (!confirmed) return;

        const pItem = this.actor.items.find(i => i.id === proj.projectItemId || i.flags?.[MODULE_ID]?.projectId === proj.id);
        if (pItem) await pItem.delete();

        if (proj.isMagic && proj.baseItemData) {
          const restoredData = foundry.utils.deepClone(proj.baseItemData);
          const targetHp = restoredData.system.hp?.value ?? restoredData.system.hp?.max ?? 10;
          const targetMaxHp = restoredData.system.hp?.max ?? targetHp;
          const preservedBase = restoredData.system.hp?.base ?? Math.max(10, targetMaxHp - ((Number(restoredData.system?.enh) || 0) * 10));
          const hpOffset = Math.min(0, targetHp - targetMaxHp);
          const isBrokenCondition = targetHp <= 0 || targetHp < Math.ceil(targetMaxHp * 0.25);

          restoredData.system.hp = { base: preservedBase, offset: hpOffset };
          restoredData.system.broken = isBrokenCondition;

          const [restoredDoc] = await this.actor.createEmbeddedDocuments("Item", [restoredData]);
          if (restoredDoc) {
            await restoredDoc.update({
              "system.hp.offset": hpOffset,
              "system.broken": isBrokenCondition
            });
          }
        }

        if (proj.consumedIngredients) {
          for (const ing of proj.consumedIngredients) {
            const salvageQty = Math.floor(ing.qty * 0.5);
            if (salvageQty <= 0) continue;
            await this.actor.createEmbeddedDocuments("Item", [{
              name: `Scrap ${ing.label}`,
              type: "loot",
              img: "icons/commodities/metal/scrap-iron.webp",
              system: { quantity: salvageQty, price: 5, weight: { value: 1 } }
            }]);
          }
        }

        projects.splice(idx, 1);
        await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);
        ui.notifications.warn(`Abandoned ${proj.name}. 50% scrap returned.`);
        this.render();
      });
    });
  }

  async _executeSingleShiftRoll(proj) {
    const currentDisc = this._resolveProjectDiscipline(proj);
    const tradeType = (proj.isMagic || (proj.isWondrous && !proj.isWondrousCrossover)) ? "magic" : (proj.disciplineType || currentDisc.type);
    const buffInfo = this._getActorBuffModifiers(tradeType);
    const gmConfig = getWorkshopGmConfig();

    const spellcraft = this._getSpellcraftSkill();
    const requireTrade = gmConfig.requireTradeForMagicCrafting !== false;
    const baseSkillMod = requireTrade
      ? currentDisc.mod
      : proj.isMagic
        ? Math.max(currentDisc.mod, spellcraft.mod)
        : (proj.isWondrous && !proj.isWondrousCrossover)
          ? (buffInfo.activeAbilities?.some(a => /master\s*craftsman/i.test(a)) ? Math.max(currentDisc.mod, spellcraft.mod) : spellcraft.mod)
          : currentDisc.mod;
    const totalMod = baseSkillMod + buffInfo.totalCheckMod;
    const roll = await new Roll("1d200 + @mod", { mod: totalMod }).evaluate();

    const flavorText = proj.isMagic
      ? `<strong>${this.actor.name}</strong> channels arcane weave for 1 hour on <em>${proj.name}</em> (${currentDisc.label}, DC ${proj.dc})`
      : proj.isWondrous
        ? `<strong>${this.actor.name}</strong> crafts 1 hour on wondrous item <em>${proj.name}</em> (${(requireTrade || proj.isWondrousCrossover) ? currentDisc.label : "Spellcraft"}, DC ${proj.dc})`
        : `<strong>${this.actor.name}</strong> works 1 hour on <em>${proj.name}</em> (${currentDisc.label}, DC ${proj.dc})`;

    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      flavor: flavorText
    });

    const dieResult = roll.terms[0]?.results?.[0]?.result ?? (roll.total - totalMod);
    const totalRoll = roll.total;
    const mos = totalRoll - proj.dc;
    const failLimit = proj.failMode === "zero" ? 999 : (proj.maxAllowedStrikes || Math.max(2, Math.floor(proj.requiredRolls / 3)));

    const isNatFlaw = gmConfig.flawBoonEnabled && (dieResult <= 10);
    const isNatBoon = gmConfig.flawBoonEnabled && (dieResult >= (buffInfo.boonThreshold || 191));

    let shiftProgress = 0;
    const maxMastery = gmConfig.maxRankMasteryMult ?? 3.0;
    const effectiveRoll = Math.max(proj.dc * 0.5, totalRoll);
    if (proj.isMagic || proj.isWondrous) {
      const effectiveRank = proj.isWondrousCrossover
        ? (currentDisc.rank || 0)
        : Math.max(currentDisc.rank || 0, spellcraft.rank || 0);
      const masteryMult = Math.min(maxMastery, 1.0 + (effectiveRank / 60));
      const magicDiv = Math.max(50, gmConfig.magicSpeedDivisor ?? 300);
      const rushMult = proj.isRushed ? 2.0 : 1.0;
      shiftProgress = ((effectiveRoll * proj.dc) / magicDiv) * masteryMult * rushMult * buffInfo.totalSpeedMult;
    } else {
      const rank = currentDisc.rank || 0;
      const speedDiv = Math.max(200, gmConfig.mundaneSpeedDivisor ?? 1500);
      const masteryMult = Math.min(maxMastery, 1.0 + (rank / 60));
      shiftProgress = ((effectiveRoll * proj.dc) / speedDiv) * masteryMult * buffInfo.totalSpeedMult;
    }

    const sStep = gmConfig.successStepMos || 50;
    const fStep = gmConfig.failureStepMof || 40;
    const maxTierCap = proj.limitBreakApplied ? 5 : 4;
    const minTierCap = proj.limitBreakApplied ? -5 : -4;
    let shiftTier = 0;

    if (mos >= 0) {
      shiftTier = Math.min(maxTierCap, Math.max(1, Math.ceil((mos + 1) / sStep)));
    } else {
      shiftTier = Math.max(minTierCap, -Math.ceil(Math.abs(mos) / fStep));
    }

    if (isNatBoon) shiftTier = Math.min(maxTierCap, Math.max(1, shiftTier) + 1);
    if (isNatFlaw) shiftTier = Math.max(minTierCap, Math.min(-1, shiftTier) - 1);

    const shiftPctMod = Number((shiftTier * (proj.limitBreakApplied ? 7.0 : 6.25)).toFixed(1));

    const totalShiftsSoFar = proj.shiftsLogged.length;
    let phaseLabel = (proj.isMagic || proj.isWondrous) ? "Attunement & Scribing" : "Smelting & Ingot Prep";
    let targetFacet = (proj.isMagic || proj.isWondrous) ? "Aetheric Matrix" : "Hardness & HP";
    if (totalShiftsSoFar >= Math.floor(proj.requiredRolls * 2 / 3)) {
      phaseLabel = (proj.isMagic || proj.isWondrous) ? "Resonance & Sealing" : "Honing & Edge Finishing";
      targetFacet = (proj.isMagic || proj.isWondrous) ? "Harmonic Focus" : "Precision & Threat";
    } else if (totalShiftsSoFar >= Math.floor(proj.requiredRolls / 3)) {
      phaseLabel = (proj.isMagic || proj.isWondrous) ? "Weave Binding" : "Forging & Geometry";
      targetFacet = (proj.isMagic || proj.isWondrous) ? "Runic Matrix" : "Physical AC & Weight";
    }

    const roughEnabled = gmConfig.enableRoughWork !== false;
    const roughThresh = Math.max(5, Number(gmConfig.roughWorkThreshold ?? 50));
    const roughPct = Math.min(0.95, Math.max(0.05, (Number(gmConfig.roughWorkProgressPct ?? 40) / 100)));
    const eurekaMult = Math.max(1.0, Number(gmConfig.eurekaSpeedMult ?? 1.5));

    if (mos >= 0 || isNatBoon) {
      const gain = isNatBoon ? (shiftProgress * eurekaMult) : shiftProgress;
      proj.currentGp += gain;
      proj.shiftsLogged.push({
        roll: totalRoll, dieResult, mos, success: true, outcome: "success", phaseLabel, targetFacet,
        isNatBoon, isNatFlaw, shiftTier, shiftPctMod,
        modifierText: isNatBoon ? `+${gain.toFixed(1)} GP (${eurekaMult}× Eureka Boon +1 Tier!)` : `+${gain.toFixed(1)} GP`
      });
    } else if (roughEnabled && mos > -roughThresh && !isNatFlaw) {
      const roughGain = shiftProgress * roughPct;
      const roughTier = Math.max(minTierCap, Math.min(-1, shiftTier));
      const roughPctMod = Number((roughTier * (proj.limitBreakApplied ? 7.0 : 6.25)).toFixed(1));
      proj.currentGp += roughGain;
      proj.shiftsLogged.push({
        roll: totalRoll, dieResult, mos, success: false, outcome: "rough", phaseLabel, targetFacet,
        isNatBoon: false, isNatFlaw: false, shiftTier: roughTier, shiftPctMod: roughPctMod,
        modifierText: `+${roughGain.toFixed(1)} GP (Rough Work · 0 Strikes, Lower Quality)`
      });
    } else {
      proj.failedChecks += 1;
      proj.currentGp = Math.max(0, proj.currentGp - (shiftProgress * 0.15));

      let backlashLogText = `Failed Strike (-${(shiftProgress * 0.15).toFixed(1)} GP)`;

      if (proj.isMagic && proj.baseItemData?.system?.hp) {
        const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
        const scale = is10x ? 10 : 1;
        const absMos = Math.abs(mos);
        let degreeLabel = "Minor Stress";
        let baseDmg = (2 + Math.floor(Math.random() * 2)) * scale;

        if (isNatFlaw || absMos > 100) {
          degreeLabel = "Catastrophic Backlash";
          baseDmg = (12 + Math.floor(Math.random() * 6)) * scale;
        } else if (absMos > 50) {
          degreeLabel = "Severe Rupture";
          baseDmg = (7 + Math.floor(Math.random() * 4)) * scale;
        } else if (absMos > 25) {
          degreeLabel = "Moderate Fracture";
          baseDmg = (4 + Math.floor(Math.random() * 3)) * scale;
        }

        const baseSeverity = gmConfig.backlashSeverityMult ?? 1.0;
        const rawBacklash = Math.max(scale, Math.round(baseDmg * baseSeverity));

        let absorbed = 0;
        const itemHardness = (typeof proj.baseItemData.system.hardness === "object" ? proj.baseItemData.system.hardness.value : proj.baseItemData.system.hardness) || (10 * scale);
        if (gmConfig.hardnessSoakEnabled !== false) {
          absorbed = Math.min(rawBacklash - scale, Math.floor(itemHardness / 2));
        }

        const netDmg = Math.max(1, rawBacklash - Math.max(0, absorbed) - (buffInfo.backlashReduction || 0));

        let curHp = proj.baseItemData.system.hp.value ?? proj.baseItemData.system.hp.max ?? (10 * scale);
        const maxHp = proj.baseItemData.system.hp.max ?? curHp;
        curHp = Math.max(0, curHp - netDmg);
        proj.baseItemData.system.hp.value = curHp;
        proj.baseItemData.system.hp.offset = Math.min(0, curHp - maxHp);

        if (curHp <= 0 || curHp < Math.ceil(maxHp * 0.25)) {
          proj.baseItemData.system.broken = true;
        }

        backlashLogText = `${degreeLabel}! -${netDmg} HP (${curHp}/${maxHp}) | Strike (-${(shiftProgress * 0.15).toFixed(1)} GP)`;
        ui.notifications.warn(`Arcane Backlash (${degreeLabel})! ${proj.baseItemData.name} took ${netDmg} damage (${curHp}/${maxHp} HP remaining).`);
      }

      proj.shiftsLogged.push({
        roll: totalRoll, dieResult, mos, success: false, outcome: "fail", phaseLabel, targetFacet,
        isNatBoon, isNatFlaw, shiftTier, shiftPctMod,
        modifierText: backlashLogText
      });
    }

    const isBroken = proj.isMagic && proj.baseItemData?.system?.hp?.value === 0;
    const isRuined = isBroken || (proj.failMode === "zero"
      ? (proj.shiftsLogged.length > 1 && proj.currentGp <= 0)
      : (proj.failedChecks >= failLimit || (proj.shiftsLogged.length > 1 && proj.currentGp <= 0)));

    return { isRuined, isBroken, totalMod, currentDisc, gmConfig, shiftProgress };
  }

  /**
   * Objective 1-Shift Quick Craft runner:
   * Executes up to `maxHours` hourly rolls on the newly created project and, if progress reaches >= 100%,
   * immediately calls `_claimProjectItem(idx)` so 100% full independent facet variance rolls run in one flow.
   */
  async _finishPendingQuickCraft() {
    const maxHours = Number(this._pendingQuickCraftHours || 0);
    this._pendingQuickCraftHours = 0;
    if (maxHours <= 0) return false;

    const projects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
    const idx = projects.length - 1;
    const proj = projects[idx];
    if (!proj) return false;

    for (let h = 1; h <= maxHours; h++) {
      const res = await this._executeSingleShiftRoll(proj);
      if (res.isRuined) {
        ui.notifications.error(`Quick Craft Ruined! Work on ${proj.name} collapsed.`);
        const pItem = this.actor.items.find(it => it.id === proj.projectItemId || it.flags?.[MODULE_ID]?.projectId === proj.id);
        if (pItem) await pItem.delete();
        projects.splice(idx, 1);
        await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);
        this.render();
        return true;
      }
      if (proj.currentGp >= proj.targetGp) break;
    }

    await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);

    if (proj.currentGp >= proj.targetGp) {
      await this._claimProjectItem(idx);
      this.render();
      return true;
    }

    ui.notifications.info(`Quick Craft logged progress on ${proj.name} (${Math.round((proj.currentGp / Math.max(1, proj.targetGp)) * 100)}%) — finish remaining progress in Projects.`);
    this.activeTab = "active";
    this.render();
    return true;
  }

  async _claimProjectItem(idx) {
    return claimWorkshopProjectItem(this, idx);
  }

  _openWorkshopReferenceDialog() {
    return openWorkshopReferenceDialog(this);
  }

  _openGmWorkshopSettingsDialog() {
    return openGmWorkshopSettingsDialog(this);
  }
}
