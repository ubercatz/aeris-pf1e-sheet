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
import { evaluateItemSalvagePreview, executeItemSalvageOrDisenchant } from "./harvest-salvage.mjs";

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

/**
 * Smart Craft & Profession category definitions covering official PF1e
 * Craft subskills, PF1e Profession list, and common artisan synonyms.
 */
export const SMART_DISCIPLINE_CATEGORIES = {
  weapon: {
    label: "Weaponsmith & Ironwork",
    packs: ["pf1.weapons-and-ammo", "pf1.items"],
    pattern: /\b(weapon|weapons|weaponsmith|bladesmith|swordsmith|armament|cutler|melee|sword|axe|dagger|blade|blacksmith|smith|smithing|ironwork|forging|farrier|foundry)/i
  },
  armor: {
    label: "Armorsmith & Ironwork",
    packs: ["pf1.armors-and-shields", "pf1.items"],
    pattern: /\b(armor|armour|armorer|armourer|armorsmith|shieldsmith|mailmaker|platemail|chainmail|shield)/i
  },
  bow: {
    label: "Bowyer & Fletcher",
    packs: ["pf1.weapons-and-ammo"],
    pattern: /\b(bow|bows|bowyer|fletcher|fletching|archery|crossbow|crossbowyer|arrow|bolt)/i
  },
  firearm: {
    label: "Gunsmith & Firearms",
    packs: ["pf1.weapons-and-ammo"],
    pattern: /\b(firearm|firearms|gun|guns|gunsmith|black\s*powder|munition|bombardier|musket|pistol)/i
  },
  alchemy: {
    label: "Alchemy, Potions & Brewing",
    packs: ["pf1.items", "pf1.weapons-and-ammo"],
    pattern: /\b(alchem|apothecary|chemist|herbal|distill|brewer|brewing|vintner|winemaker|elixir|potion)/i
  },
  poison: {
    label: "Poison, Venom & Blightcraft",
    packs: ["pf1.items", "pf1.weapons-and-ammo"],
    pattern: /\b(poison|toxin|toxicolog|venom|assassin|blight|antivenom)/i
  },
  calligraphy: {
    label: "Calligraphy, Scrolls & Runes",
    packs: ["pf1.items"],
    pattern: /\b(calligraph|scroll|glyph|runescrib|illuminat|vellum|spellbook|sigil)/i
  },
  leather: {
    label: "Leather, Cobbler & Saddler",
    packs: ["pf1.armors-and-shields", "pf1.items", "pf1.weapons-and-ammo"],
    pattern: /\b(leather|leatherwork|tanner|tanning|cobbler|shoemaker|cordwainer|bootmaker|saddler|harness|furrier|skinner|hide|pelt)/i
  },
  clothing: {
    label: "Tailor, Clothier & Weaver",
    packs: ["pf1.items"],
    pattern: /\b(cloth|clothing|tailor|weaver|weaving|seamstress|dressmaker|clothier|milliner|hatter|draper|dyer|silk|textile|upholster|rope|sailmaker)/i
  },
  carpentry: {
    label: "Carpentry, Woodcraft & Staffwright",
    packs: ["pf1.weapons-and-ammo", "pf1.armors-and-shields", "pf1.items"],
    pattern: /\b(carpent|woodwork|woodcraft|woodcut|lumber|timber|cabinet|cooper|shipwright|wainwright|cartwright|wheelwright|basket|joiner|luthier|fiddle|instrument|carving|whittl|wand|wandcraft|wandmak|staffwright|staffmak|rodsmith|rodmak|scepter)/i
  },
  jewelry: {
    label: "Jewelry, Clockwork & Glass",
    packs: ["pf1.items"],
    pattern: /\b(jewel|goldsmith|silversmith|gemcut|lapidary|clockwork|watchmaker|tinker|locksmith|glass|glassblow|optics|lens|sculpt)/i
  },
  traps: {
    label: "Traps, Siege & Engineering",
    packs: ["pf1.weapons-and-ammo", "pf1.items"],
    pattern: /\b(trap|siege|engineer|mechanic|architect|miner|mining|mason|stonemason|stonework|sapper|demolition)/i
  },
  scribe: {
    label: "Pottery, Sculpture & Ceramics",
    packs: ["pf1.items"],
    pattern: /\b(potter|pottery|ceramic|clay|sculpt|statue|stonework|porcelain|kiln|paint|artist|bookbind|librarian|cartograph)/i
  },
  cooking: {
    label: "Provisioner, Healer & Trade",
    packs: ["pf1.items"],
    pattern: /\b(cook|chef|baker|baking|butcher|fisherman|angler|farmer|gardener|shepherd|innkeeper|miller|midwife|healer|doctor|surgeon|sailor|soldier|mercenary|merchant|trader|stable|driver|porter|gambler|guide|courtesan|executioner|trapper|hunter|woodsman)/i
  },
  general: {
    label: "All Craftable Gear",
    packs: ["pf1.weapons-and-ammo", "pf1.armors-and-shields", "pf1.items"],
    pattern: null
  }
};

export function resolveSmartDisciplineType(name, identifier = "") {
  const hay = `${name || ""} ${identifier || ""}`.toLowerCase();
  const shortKeyMap = {
    cw: "weapon",
    wea: "weapon",
    weapons: "weapon",
    arm: "armor",
    armor: "armor",
    bow: "bow",
    bows: "bow",
    gun: "firearm",
    fir: "firearm",
    firearms: "firearm",
    alc: "alchemy",
    alchemy: "alchemy",
    poi: "poison",
    poison: "poison",
    cal: "calligraphy",
    calligraphy: "calligraphy",
    scrolls: "calligraphy",
    wnd: "carpentry",
    wandcraft: "carpentry",
    wands: "carpentry",
    staves: "carpentry",
    siege: "traps",
    traps: "traps",
    blk: "weapon",
    blacksmith: "weapon"
  };

  const idLow = String(identifier || "").toLowerCase().trim();
  if (shortKeyMap[idLow]) return shortKeyMap[idLow];

  for (const [typeKey, cfg] of Object.entries(SMART_DISCIPLINE_CATEGORIES)) {
    if (cfg.pattern && cfg.pattern.test(hay)) return typeKey;
  }
  return "general";
}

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

export const CRAFT_MATERIAL_RULES = {
  base: { name: "Base Material", rawUnit: "Standard Component", refinedUnit: "Refined Component", allowed: ["metal_weapon", "wood_weapon", "metal_armor", "leather_armor", "shield", "ammo", "alchemy", "poison", "siege"] },
  steel: { name: "Steel", rawUnit: "Steel Ingot", refinedUnit: "Refined Steel Ingot", allowed: ["metal_weapon", "metal_armor", "shield", "siege"] },
  adamantine: { name: "Adamantine", rawUnit: "Adamantine Ingot", refinedUnit: "Refined Adamantine Ingot", allowed: ["metal_weapon", "metal_armor", "shield"] },
  coldiron: { name: "Cold Iron", rawUnit: "Cold Iron Ingot", refinedUnit: "Refined Cold Iron Ingot", allowed: ["metal_weapon"] },
  silversheen: { name: "Alchemical Silver", rawUnit: "Alchemical Silver Ingot", refinedUnit: "Refined Alchemical Silver Ingot", allowed: ["metal_weapon"] },
  mithral: { name: "Mithral", rawUnit: "Mithral Ingot", refinedUnit: "Refined Mithral Ingot", allowed: ["metal_weapon", "metal_armor", "shield"] },
  darkwood: { name: "Darkwood", rawUnit: "Darkwood Timber", refinedUnit: "Refined Darkwood Timber", allowed: ["wood_weapon", "shield", "bow", "crossbow", "siege"] },
  dragonhide: { name: "Dragonhide", rawUnit: "Dragon Scales / Hide", refinedUnit: "Refined Dragon Scales", allowed: ["leather_armor", "metal_armor", "shield"] }
};

export const REFINING_RECIPES = [
  { id: "refine_steel", name: "Refined Steel Ingot", rawLabel: "Steel Ingot", rawPattern: /steel ingot|iron bar|steel bar/i, rawQty: 2, dc: 140, minRanks: 30, targetPrice: 25, weight: 2.0, img: "icons/commodities/metal/ingot-iron.webp" },
  { id: "refine_timber", name: "Refined Crafting Timber", rawLabel: "Crafting Timber", rawPattern: /crafting timber|wood log|hardwood/i, rawQty: 2, dc: 140, minRanks: 30, targetPrice: 15, weight: 3.0, img: "icons/svg/chest.svg" },
  { id: "refine_leather", name: "Refined Treated Leather", rawLabel: "Treated Leather", rawPattern: /treated leather|cured hide|leather roll/i, rawQty: 2, dc: 140, minRanks: 30, targetPrice: 20, weight: 1.5, img: "icons/svg/item-bag.svg" },
  { id: "refine_mithral", name: "Refined Mithral Ingot", rawLabel: "Mithral Ingot", rawPattern: /mithral ingot|mithral bar/i, rawQty: 2, dc: 180, minRanks: 30, targetPrice: 1500, weight: 1.0, img: "icons/commodities/metal/ingot-silver.webp" },
  { id: "refine_adamantine", name: "Refined Adamantine Ingot", rawLabel: "Adamantine Ingot", rawPattern: /adamantine ingot|adamantine bar/i, rawQty: 2, dc: 220, minRanks: 30, targetPrice: 3000, weight: 2.0, img: "icons/commodities/metal/ingot-iron.webp" },
  { id: "refine_coldiron", name: "Refined Cold Iron Ingot", rawLabel: "Cold Iron Ingot", rawPattern: /cold iron ingot|cold iron bar/i, rawQty: 2, dc: 160, minRanks: 30, targetPrice: 200, weight: 2.0, img: "icons/commodities/metal/ingot-iron.webp" },
  { id: "refine_silversheen", name: "Refined Alchemical Silver Ingot", rawLabel: "Alchemical Silver Ingot", rawPattern: /alchemical silver|silver ingot/i, rawQty: 2, dc: 150, minRanks: 30, targetPrice: 100, weight: 2.0, img: "icons/commodities/metal/ingot-silver.webp" },
  { id: "refine_darkwood", name: "Refined Darkwood Timber", rawLabel: "Darkwood Timber", rawPattern: /darkwood timber|darkwood log/i, rawQty: 2, dc: 180, minRanks: 30, targetPrice: 200, weight: 1.5, img: "icons/svg/chest.svg" },
  { id: "refine_dragonhide", name: "Refined Dragon Scales", rawLabel: "Dragon Scales / Hide", rawPattern: /dragon scale|dragonhide/i, rawQty: 2, dc: 220, minRanks: 30, targetPrice: 1000, weight: 2.0, img: "icons/svg/shield.svg" }
];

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
      title: "⚒️ Artisan's Workbench & Crafting Forge",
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
      ? `⚒️ Artisan's Workbench — ${this.actor.name}`
      : "⚒️ Artisan's Workbench & Crafting Forge";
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
    const hasAnyCraftRank = (disciplines || []).some(d => d.key !== "general" && (d.rank || 0) > 0);
    const hasSpellcraft = (spellcraftSkill?.rank || 0) > 0;
    const hasAlchemy = (alchemySkill?.rank || 0) > 0;
    const hasCalligraphy = (calligraphySkill?.rank || 0) > 0;
    const hasCarpentry = (wandSkill?.rank || 0) > 0;

    const hasBrewFeat = items.some(i => /\bbrew\s*potion\b/i.test(i.name || ""));
    const hasScribeFeat = items.some(i => /\bscribe\s*scroll\b/i.test(i.name || ""));
    const hasWandFeat = items.some(i => /\bcraft\s*(wand|staff|rod)\b/i.test(i.name || ""));
    const hasEnchantFeat = items.some(i => /\b(craft\s*magic\s*arms|master\s*craftsman)\b/i.test(i.name || "")) || Boolean(abilityAll?.unlocksMagicCrafting);
    const hasWondrousFeat = items.some(i => /\b(craft\s*wondrous|forge\s*ring|craft\s*rod|master\s*craftsman)\b/i.test(i.name || "")) || Boolean(abilityAll?.unlocksWondrous);

    const unlocked = {
      bench: hasAnyCraftRank,
      magic: hasSpellcraft || hasEnchantFeat || (disciplines || []).some(d => d.hasMagicAccess),
      potions: hasAlchemy || hasBrewFeat,
      scrolls: hasCalligraphy || hasScribeFeat || (gmConfig.calligraphyControlsScrolls === false && hasSpellcraft),
      wands: gmConfig.enableWandStaffBuilder !== false && (hasCarpentry || hasWandFeat || (spellcraftSkill?.rank || 0) >= 50),
      wondrous: gmConfig.enableWondrousCrafting !== false && (hasSpellcraft || hasWondrousFeat),
      repair: hasAnyCraftRank || hasSpellcraft,
      salvage: hasAnyCraftRank || hasSpellcraft,
      active: true
    };

    const enforceGating = gmConfig.gateWorkshopTabsBySkill !== false && !game.user.isGM;
    const canSee = (tab) => {
      if (tab === "wands" && gmConfig.enableWandStaffBuilder === false) return false;
      if (tab === "wondrous" && gmConfig.enableWondrousCrafting === false) return false;
      return enforceGating ? Boolean(unlocked[tab]) : true;
    };

    const arcaneTabs = ["magic", "potions", "scrolls", "wands", "wondrous"].filter(canSee);
    const repairTabs = ["repair", "salvage"].filter(canSee);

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

    const pushDiscipline = ({ key, subKey, rawName, groupLabel, rank, mod }) => {
      const dedupeKey = String(key).toLowerCase();
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      const cleanSub = String(rawName || subKey || "")
        .replace(/^(craft|profession)\s*[:(]\s*/i, "")
        .replace(/\)\s*$/, "")
        .trim();

      const matchedType = resolveSmartDisciplineType(cleanSub, subKey);
      const catLabel = SMART_DISCIPLINE_CATEGORIES[matchedType]?.label || "General";
      const displayName = cleanSub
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
    const cur = this.actor.system?.currency || {};
    const pp = Number(cur.pp || 0);
    const gp = Number(cur.gp || 0);
    const sp = Number(cur.sp || 0);
    const cp = Number(cur.cp || 0);
    return (pp * 10) + gp + (sp * 0.1) + (cp * 0.01);
  }

  async _deductActorGp(costGp) {
    const roundedCostCp = Math.max(0, Math.round(Number(costGp || 0) * 100));
    if (roundedCostCp <= 0) return true;
    const cur = this.actor.system?.currency || {};
    let pp = Number(cur.pp || 0);
    let gp = Number(cur.gp || 0);
    let sp = Number(cur.sp || 0);
    let cp = Number(cur.cp || 0);

    const totalCp = Math.round((pp * 1000) + (gp * 100) + (sp * 10) + cp);
    if (totalCp < roundedCostCp) return false;

    let remainingCp = totalCp - roundedCostCp;
    // Prefer keeping higher coins intact when deducting cleanly
    const costGpWhole = Math.floor(roundedCostCp / 100);
    const costRemCp = roundedCostCp % 100;
    if (gp >= costGpWhole && costRemCp === 0) {
      await this.actor.update({ "system.currency.gp": gp - costGpWhole });
      return true;
    }

    const newGp = Math.floor(remainingCp / 100);
    remainingCp -= newGp * 100;
    const newSp = Math.floor(remainingCp / 10);
    const newCp = remainingCp % 10;
    await this.actor.update({
      "system.currency.pp": 0,
      "system.currency.gp": newGp,
      "system.currency.sp": newSp,
      "system.currency.cp": newCp
    });
    return true;
  }

  _checkMagicCraftPrerequisites() {
    const abilities = evaluateActorCraftingAbilities(this.actor, "magic", true);
    const hasFeat = abilities.unlocksMagicCrafting
      || this.actor.items.some(i => /\b(craft magic arms|craft magic arms and armor)\b/i.test(i.name));
    const spellcraftRank = this._getSpellcraftSkill().rank;
    const disciplines = this._getAvailableCraftDisciplines();
    const currentDisc = disciplines.find(d => d.key === this.selectedDiscipline) || disciplines[0];

    const effectiveRank = Math.max(currentDisc.rank, spellcraftRank);
    const hasRank50 = effectiveRank >= 50;
    const hasArcaneEtcher = this.actor.items.some(i => /(arcane etcher|runecarver's chisel|enchanting stylus|arcane scribe)/i.test(i.name));
    const canReEnchant = effectiveRank >= 100;
    const maxAllowedBaseEnh = this._getMaxAllowedEnhancement(effectiveRank);
    const maxAllowedTotalTier = maxAllowedBaseEnh > 0 ? maxAllowedBaseEnh * 2 : 0;

    return {
      canCraftMagic: (hasFeat || hasRank50) && hasArcaneEtcher,
      hasArcaneEtcher,
      canReEnchant,
      maxAllowedBaseEnh,
      maxAllowedTotalTier,
      effectiveRank,
      reason: !hasArcaneEtcher
        ? "⚠️ Missing Required Tool: Arcane Etcher (Must be in inventory)"
        : !(hasFeat || hasRank50)
          ? "Requires 50+ Craft/Spellcraft Ranks, Craft Magic Arms & Armor, or Master Craftsman Feat"
          : "Unlocked"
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
          name: `📖 ${r.name}`,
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
        name: `⚙️ ${r.name} (Refining)`,
        _searchName: `⚙️ ${r.name} (refining)`.toLowerCase(),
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
      return isBroken || curHp < maxHp;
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
    const salvagePreview = this.selectedSalvageItem ? evaluateItemSalvagePreview(this.selectedSalvageItem) : null;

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

    return {
      actor: this.actor,
      isGM: game.user.isGM,
      gmConfig,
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
      deductCraftingGold: Boolean(gmConfig.deductCraftingGold),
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

    const readinessMap = new Map();
    const hasMaterialsFor = (entry) => {
      const key = `${entry._packCollection || "ref"}:${entry._id}`;
      if (readinessMap.has(key)) return readinessMap.get(key);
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
            <span class="aeris-row-sub">DC ${i.computedDc || 150}${i.isCustomRecipe ? ' · <span style="color:var(--aeris-accent-strong); font-weight:700;">Custom Recipe</span>' : i.hasRecipeOverride ? ' · <span style="color:var(--aeris-magic);">Edited</span>' : i.isToolBlueprint ? ` · ${i.toolTier === "magic" ? "Runeforged Tool" : i.toolTier === "masterwork" ? "MW Tool" : "Base Tool"}` : isWondrousCross ? ' · <span style="color:var(--aeris-magic); font-weight:700;">✨ Wondrous</span>' : ""}${ready ? ' · <span style="color:var(--aeris-success); font-weight:700;">✓ Ready</span>' : ""}</span>
          </div>
          <span class="aeris-price-badge">${formatGp(getItemPrice(i))} GP</span>
        </div>
      `;
    }, {
      pageSize: 80,
      countEl,
      emptyHtml: this.onlyCraftable
        ? `<div class="aeris-empty-state">No blueprints match your current inventory materials. Try switching material, unchecking Masterwork, or disabling "Have Materials Only".</div>`
        : `<div class="aeris-empty-state">No matching blueprints. Use ⚙️ Settings to configure source compendiums.</div>`
    });
  }

  _renderWondrousList(root) {
    const listEl = root?.querySelector("#workshop-wondrous-list");
    if (!listEl) return;
    const countEl = root.querySelector("#workshop-wondrous-count");
    const term = (this.wondrousSearchTerm || "").trim().toLowerCase();
    const invSnapshot = this._getCraftInventorySnapshot();

    const readinessMap = new Map();
    const hasMatsFor = (entry) => {
      const key = `${entry._packCollection || "w"}:${entry._id}`;
      if (readinessMap.has(key)) return readinessMap.get(key);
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
            <span class="aeris-row-sub">DC ${i.computedDc || 180} · CL ${i.wondrousCl || 1}${ready ? ' · <span style="color:var(--aeris-success); font-weight:700;">✓ Ready</span>' : ""}</span>
          </div>
          <span class="aeris-price-badge">${formatGp(getItemPrice(i))} GP</span>
        </div>
      `;
    }, {
      pageSize: 80,
      countEl,
      emptyHtml: (this._allowedWondrousCats && this._allowedWondrousCats.size === 0)
        ? `<div class="aeris-empty-state">No Wondrous specialties unlocked yet — train a matching Craft skill (Jewelry, Leather, Clothing, Alchemy, Calligraphy, Weapons/Armor, or Woodcraft) or gain Craft Wondrous Item / 50+ Spellcraft ranks.</div>`
        : this.wondrousOnlyCraftable
          ? `<div class="aeris-empty-state">No Wondrous/Arcane items match your current inventory materials.</div>`
          : `<div class="aeris-empty-state">No matching Wondrous Items, Rings, Potions, or Scrolls found. Configure Wondrous compendiums in ⚙️ GM Control Center.</div>`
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
      `<option value="${d.key}" ${d.key === data.selectedDiscipline ? "selected" : ""}>${d.label} [${d.categoryLabel}] (${d.mod + data.buffInfo.totalCheckMod >= 0 ? "+" : ""}${d.mod + data.buffInfo.totalCheckMod} | ${d.rank} Ranks${d.isGoldMode ? " ⚡ Gold" : ""}${d.hasMagicAccess ? " ✨ Magic" : ""})</option>`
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
              <strong>Shift ${sIdx + 1} [${s.phaseLabel}]:</strong> ${s.isNatBoon ? "🌟 NAT BOON! " : s.isNatFlaw ? "💀 NAT FLAW! " : s.outcome === "rough" ? "⚠️ Rough Work — " : ""}Check <strong>${s.roll}</strong> (vs DC ${proj.dc}, Margin: ${s.mos >= 0 ? "+" : ""}${s.mos})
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
              <span style="font-size:0.8em; color:var(--aeris-text-muted); margin-left:6px;">(DC ${proj.dc} · ${proj.isMagic ? (proj.isUpgrade ? "✨ Magic Upgrade" : "✨ Magic Infusion") : `Material: ${proj.material}`}${proj.limitBreakApplied ? " · ⚡ Limit-Break" : ""})</span>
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
            <summary>📜 Shift Roll History & Facets (${proj.shiftsLogged.length} shifts)</summary>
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
                  ✨ Claim Finished Item
                </button>
              ` : `
                ${data.enable1Hour ? `<button type="button" class="work-batch-shift-btn aeris-btn-mini" data-idx="${idx}" data-hours="1">🔨 1h</button>` : ""}
                ${data.enable4Hour ? `<button type="button" class="work-batch-shift-btn aeris-btn-mini" data-idx="${idx}" data-hours="4">🔨 4h</button>` : ""}
                ${data.enable8Hour ? `<button type="button" class="work-batch-shift-btn aeris-btn-mini" data-idx="${idx}" data-hours="8">🔨 8h</button>` : ""}
                ${data.enableWeekly ? `<button type="button" class="work-batch-shift-btn aeris-btn-mini" data-idx="${idx}" data-hours="56">📅 1 Wk (56h)</button>` : ""}
              `}
              <button type="button" class="abandon-project-btn aeris-btn-mini" data-idx="${idx}" style="background:#7a2020; border-color:#c0392b; color:#fff;" title="Abandon project and recover 50% scrap">
                🗑️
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
      return `
        <div class="aeris-list-row repair-select-row ${data.selectedRepairItem?.id === i.id ? "selected" : ""}" data-id="${i.id}">
          <img src="${i.img}" width="28" height="28" loading="lazy" decoding="async" />
          <div class="aeris-row-main">
            <span class="aeris-row-title">
              ${i.name} ${i.system?.broken ? '<span style="color:var(--aeris-danger); font-size:0.85em;">(Broken)</span>' : ""}
            </span>
            <span class="aeris-row-sub" style="color:${curHp <= 0 ? "var(--aeris-danger)" : "var(--aeris-warn)"};">Integrity: ${curHp} / ${maxHp} HP</span>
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
    const isRepairGroup = ["repair", "salvage"].includes(data.activeTab);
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
            <span class="aeris-row-sub" style="color:${isMag ? "var(--aeris-magic)" : "var(--aeris-text-muted)"};">${isMag ? "✨ Magical (Salvage or Disenchant)" : "⚒️ Mundane / Material Salvage"}</span>
          </div>
          <span class="aeris-price-badge">${formatGp(getItemPrice(i))} GP</span>
        </div>
      `;
    }).join("");

    const ta = data.tabAccess || { canSee: () => true, unlocked: {}, arcaneTabs: ["magic", "potions", "scrolls", "wands", "wondrous"], repairTabs: ["repair", "salvage"], hasAnyStation: true };
    const gmLockHint = (tabKey) => (data.isGM && data.gmConfig.gateWorkshopTabsBySkill !== false && !ta.unlocked?.[tabKey])
      ? ` <span title="GM Override: ${data.actor.name} lacks required skill ranks/feat for this station" style="opacity:0.65; font-size:0.85em;">🔒</span>`
      : "";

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

    const activeVarsBannerHtml = (activeVarPills.length > 0 || (data.buffInfo.sources || []).length > 0) ? `
      <details style="padding:4px 9px; background:rgba(212,175,55,0.08); border:1px solid rgba(212,175,55,0.34); border-radius:6px; font-size:0.78em;">
        <summary style="cursor:pointer; display:flex; align-items:center; gap:6px; flex-wrap:wrap; list-style:none;">
          <strong style="color:var(--aeris-accent-strong); letter-spacing:0.2px;">⚡ Active Crafting Variables (${(data.buffInfo.sources || []).length} source${(data.buffInfo.sources || []).length === 1 ? "" : "s"}):</strong>
          ${activeVarPills.map(p => `<span style="background:rgba(17,20,28,0.85); border:1px solid ${p.col}; color:${p.col}; padding:1px 7px; border-radius:999px; font-weight:700;">${p.txt}</span>`).join("") || `<span style="color:var(--aeris-text-muted);">Passive Unlocks Active</span>`}
          <span style="margin-left:auto; color:var(--aeris-text-muted); font-size:0.9em;">▸ Click for breakdown</span>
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
          <button type="button" class="workshop-tab-btn aeris-tab-btn ${data.activeTab === "bench" ? "active" : ""}" data-tab="bench">📐 Craft Bench${gmLockHint("bench")}</button>
        ` : ""}
        ${ta.arcaneTabs.length > 0 ? `
          <button type="button" class="workshop-tab-btn aeris-tab-btn tab-magic ${isArcaneGroup ? "active" : ""}" data-tab="${data.lastArcaneTab || ta.arcaneTabs[0]}">✨ Arcane Studio${data.isGM && data.gmConfig.gateWorkshopTabsBySkill !== false && !["magic", "potions", "scrolls", "wands", "wondrous"].some(k => ta.unlocked?.[k]) ? ` <span title="GM Override: Actor lacks arcane/alchemy/calligraphy/wand skills" style="opacity:0.65; font-size:0.85em;">🔒</span>` : ""}</button>
        ` : ""}
        ${ta.repairTabs.length > 0 ? `
          <button type="button" class="workshop-tab-btn aeris-tab-btn tab-repair ${isRepairGroup ? "active" : ""}" data-tab="${data.lastRepairTab || ta.repairTabs[0]}">🔧 Repair &amp; Salvage${data.repairableInventoryItems.length ? ` (${data.repairableInventoryItems.length})` : ""}${gmLockHint("repair")}</button>
        ` : ""}
        <button type="button" class="workshop-tab-btn aeris-tab-btn ${data.activeTab === "active" ? "active" : ""}" data-tab="active">⚒️ Projects (${data.projects.length})</button>
        <button type="button" id="workshop-recipe-editor-btn" class="aeris-icon-btn" title="${data.isGM ? "Recipe Book & GM Recipe Adder / Editor" : "Browse Custom Recipes"}" style="color:var(--aeris-accent-strong);">
          <i class="fas fa-scroll"></i>
        </button>
        <button type="button" id="workshop-reference-btn" class="aeris-icon-btn" title="PF1e Crafting Abilities & Rules Guide">
          <i class="fas fa-book-open"></i>
        </button>
        <button type="button" id="workshop-refresh-cache-btn" class="aeris-icon-btn" title="Refresh Compendium Cache">
          <i class="fas fa-sync-alt"></i>
        </button>
        ${data.isGM ? `
          <button type="button" id="workshop-gm-settings-btn" class="aeris-icon-btn" title="GM Workshop Control Center (All Rules, Toggles & Compendiums)">
            <i class="fas fa-cog"></i>
          </button>
        ` : ""}
      </nav>
      ${isArcaneGroup && ta.arcaneTabs.length > 0 ? `
        <div style="display:flex; gap:6px; padding:4px 8px; background:rgba(155,89,182,0.08); border:1px solid rgba(155,89,182,0.28); border-radius:6px; flex-wrap:wrap; align-items:center;">
          <span style="font-size:0.75em; font-weight:700; color:var(--aeris-magic); text-transform:uppercase; letter-spacing:0.4px; margin-right:4px;">Arcane Studio:</span>
          ${ta.canSee("magic") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "magic" ? "selected" : ""}" data-tab="magic" style="${data.activeTab === "magic" ? "border-color:var(--aeris-magic); color:#e6d4ff; background:rgba(155,89,182,0.25);" : ""}">✨ Enchant Gear${gmLockHint("magic")}</button>` : ""}
          ${ta.canSee("potions") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "potions" ? "selected" : ""}" data-tab="potions" style="${data.activeTab === "potions" ? "border-color:#2ecc71; color:#a9f5c8; background:rgba(46,204,113,0.2);" : ""}">⚗️ Brew Potions${gmLockHint("potions")}</button>` : ""}
          ${ta.canSee("scrolls") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "scrolls" ? "selected" : ""}" data-tab="scrolls" style="${data.activeTab === "scrolls" ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong); background:rgba(212,175,55,0.2);" : ""}">📜 Scribe Scrolls${gmLockHint("scrolls")}</button>` : ""}
          ${ta.canSee("wands") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "wands" ? "selected" : ""}" data-tab="wands" style="${data.activeTab === "wands" ? "border-color:#c59dff; color:#e6d4ff; background:rgba(155,89,182,0.25);" : ""}">🪄 Wands &amp; Staves${gmLockHint("wands")}</button>` : ""}
          ${ta.canSee("wondrous") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "wondrous" ? "selected" : ""}" data-tab="wondrous" style="${data.activeTab === "wondrous" ? "border-color:var(--aeris-magic); color:#e6d4ff; background:rgba(155,89,182,0.25);" : ""}">🔮 Wondrous Items${gmLockHint("wondrous")}</button>` : ""}
        </div>
      ` : isRepairGroup && ta.repairTabs.length > 0 ? `
        <div style="display:flex; gap:6px; padding:4px 8px; background:rgba(230,126,34,0.08); border:1px solid rgba(230,126,34,0.28); border-radius:6px; flex-wrap:wrap; align-items:center;">
          <span style="font-size:0.75em; font-weight:700; color:var(--aeris-warn); text-transform:uppercase; letter-spacing:0.4px; margin-right:4px;">Maintenance &amp; Recycling:</span>
          ${ta.canSee("repair") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "repair" ? "selected" : ""}" data-tab="repair" style="${data.activeTab === "repair" ? "border-color:var(--aeris-warn); color:#ffd8a8; background:rgba(230,126,34,0.22);" : ""}">🔧 Repair Damaged Gear (${data.repairableInventoryItems.length})${gmLockHint("repair")}</button>` : ""}
          ${ta.canSee("salvage") ? `<button type="button" class="workshop-tab-btn aeris-btn-mini ${data.activeTab === "salvage" ? "selected" : ""}" data-tab="salvage" style="${data.activeTab === "salvage" ? "border-color:#2ecc71; color:#a9f5c8; background:rgba(46,204,113,0.2);" : ""}">♻️ Salvage &amp; Disenchant (${data.salvageableInventoryItems.length})${gmLockHint("salvage")}</button>` : ""}
        </div>
      ` : ""}
      ${activeVarsBannerHtml}
      ${!ta.hasAnyStation ? `
        <div class="aeris-callout" style="border-left-color:var(--aeris-warn);">
          <strong>🔒 No Crafting Skills Trained Yet:</strong> ${data.actor.name} does not currently have ranks in any Craft, Profession, or Spellcraft skill (or Item Creation feat). Put ranks into <strong>Craft (Weaponsmith / Armorsmith / Alchemy / Calligraphy / Carpentry / Leather / Jewelry / etc.)</strong> or <strong>Spellcraft</strong> to unlock the matching Workshop stations!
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
              <input type="text" id="workshop-search-input" value="${data.searchTerm}" placeholder="🔍 Search blueprints...">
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
                    <button type="button" id="workshop-edit-selected-recipe-btn" class="aeris-btn-mini" style="flex-shrink:0;" title="GM: Customize this item's materials, DC, price & disciplines">✏️ Edit Recipe</button>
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
                            <label class="aeris-field-label" style="color:#c39bd3;">☠️ Master Venomcraft Tier (Rank: ${effRank})</label>
                            <select id="workshop-venom-tier" style="width:100%;">
                              ${Object.values(VENOMCRAFT_TIERS).map(t => {
                                const locked = !data.isGM && effRank < t.minRanks;
                                return `<option value="${t.id}" ${data.venomTier === t.id ? "selected" : ""} ${locked ? "disabled" : ""}>${t.label}${locked ? ` [Need ${t.minRanks}]` : ""}</option>`;
                              }).join("")}
                            </select>
                          </div>
                          <div>
                            <label class="aeris-field-label" style="color:#c39bd3;">💉 Delivery Vector Conversion</label>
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
                      <strong>🍲 Hearth &amp; Campfire Buff Meal:</strong> ${data.selectedBaseItem.hearthDesc || ""}
                    </div>
                  ` : selectedBaseIsAlchemy && data.gmConfig.enableEnhancedAlchemy !== false ? (() => {
                    const alchKind = detectAlchemicalItemKind(data.selectedBaseItem);
                    const effRank = Math.max(data.currentDiscipline?.rank || 0, data.alchemySkill?.rank || 0);
                    const availInfs = Object.values(ALCHEMY_INFUSIONS).filter(inf => inf.appliesTo.includes(alchKind) || inf.appliesTo.includes("alchemical"));
                    return `
                      <div class="aeris-card" style="border-left:3px solid #2ecc71; display:flex; flex-direction:column; gap:6px;">
                        <div>
                          <label class="aeris-field-label" style="color:#2ecc71;">⚗️ Alchemical Potency &amp; Arcane Infusion Tier (Your Alchemy Rank: ${effRank})</label>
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
                            <label class="aeris-field-label" style="color:var(--aeris-magic);">✨ Enchanted Alchemy Infusions (${activeAlchInfKeys.length}/${activeAlchTierObj.maxInfusions} selected)</label>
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
                    <div><strong>✨ High-Rank Craft Crossover (Wondrous Item · CL ${data.baseItemMetrics.cl || 1}):</strong> Unlocked because your <strong>${data.currentDiscipline.label}</strong> reached ${data.gmConfig.wondrousCrossoverMinRank ?? 50}+ ranks!</div>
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
                      <span>⚡ Artisan Limit-Break (${data.limitBreakInfo.remaining}/${data.limitBreakInfo.maxDaily} Uses: Tier ±5 / ±35% Variance)</span>
                    </label>
                  </div>
                ` : ""}

                <div>
                  <label class="aeris-field-label">Required Artisan Tool & Station</label>
                  <div class="aeris-req-list">
                    ${data.toolInfo?.required ? `
                      <div class="aeris-req-row ${data.toolInfo.satisfied || !data.requireTradeTools ? "ok" : "missing"}">
                        <span>${data.toolInfo.satisfied ? "✔️" : (data.requireTradeTools ? "❌" : "⚠️")} ${data.toolInfo.satisfied ? data.toolInfo.matchedItem.name : `${data.toolInfo.requiredToolLabel || data.toolInfo.toolName} (${data.requireTradeTools ? "Required" : "Optional"})`}</span>
                        <span>${data.toolInfo.satisfied ? (data.toolInfo.tier === "magic" ? "Runeforged (+50 / 1.25×)" : data.toolInfo.tier === "masterwork" ? "Masterwork (+20)" : "Standard") : data.toolInfo.tierInsufficient ? `Have ${data.toolInfo.tier} — Need ${data.toolInfo.requiredTier}` : "Missing"}</span>
                      </div>
                    ` : `
                      <div class="aeris-req-row ok">
                        <span>✔️ ${data.selectedBaseItem?.isToolBlueprint ? "Bootstrap Tool Recipe (No Tool Required)" : data.selectedBaseItem?.isRefiningRecipe ? "Material Refining (No Specialized Tool Required)" : "General Crafting (No Specialized Tool Required)"}</span>
                        <span>Ready</span>
                      </div>
                    `}
                    ${data.stationInfo?.enforced ? `
                      <div class="aeris-req-row ${data.stationInfo.allowed ? "ok" : "missing"}">
                        <span>${data.stationInfo.allowed ? "✔️" : "❌"} Workbench: ${data.stationInfo.allowed ? data.stationInfo.matchedStation : `${data.stationInfo.requiredLabel} (${data.stationInfo.maxFeet} ft)`}</span>
                        <span>${data.stationInfo.allowed ? "In Range" : "Out of Range"}</span>
                      </div>
                    ` : ""}
                  </div>
                </div>

                <div>
                  <label class="aeris-field-label">Required Inventory Materials</label>
                  <div class="aeris-req-list">
                    ${data.ingredientsInfo.list.map(ing => `
                      <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                        <span>${ing.satisfied ? "✔️" : "❌"} ${ing.qty}× ${ing.label}</span>
                        <span>(Have: ${ing.available})</span>
                      </div>
                    `).join("")}
                    ${data.deductCraftingGold && !data.selectedBaseItem.isRefiningRecipe ? (() => {
                      const rawGpCost = Math.max(1, Math.round(selectedGoalGp / 3));
                      const gpCost = Math.max(1, Math.round(rawGpCost * (1 - (data.buffInfo.goldDiscount || 0))));
                      const hasGp = data.actorTotalGp >= gpCost;
                      return `
                        <div class="aeris-req-row ${hasGp ? "ok" : "missing"}">
                          <span>${hasGp ? "✔️" : "❌"} ${formatGp(gpCost)} GP Raw Material Cost (⅓ Market${data.buffInfo.goldDiscount ? `, -${Math.round(data.buffInfo.goldDiscount * 100)}% Trait` : ""})</span>
                          <span>(Have: ${formatGp(Math.floor(data.actorTotalGp))} GP)</span>
                        </div>
                      `;
                    })() : ""}
                  </div>
                </div>

                <div class="aeris-card">
                  <label class="aeris-field-label" style="margin-bottom:5px;">📦 Inventory Crafting Stock (${data.suppliesGrid.length} items)</label>
                  <div class="aeris-supplies-grid">
                    ${suppliesGridHtml}
                  </div>
                </div>

                <div class="aeris-callout">
                  <div><strong>Formula Breakdown:</strong> Base DC ${data.baseItemMetrics.dc}${alchDcExtra ? ` + Alchemy Tier/Infusions (+${alchDcExtra})` : ""} + Pacing (+${(data.selectedBaseItem.isRefiningRecipe || data.selectedBaseItem.isToolBlueprint) ? 0 : data.acceleratedDcBonus}) = <strong style="color:var(--aeris-accent-strong);">Total DC ${(data.selectedBaseItem.isRefiningRecipe || data.selectedBaseItem.isToolBlueprint) ? data.selectedBaseItem.dc : data.baseItemMetrics.dc + alchDcExtra + data.acceleratedDcBonus}</strong></div>
                  <div><strong>Independent Variance:</strong> ${selectedBaseIsAlchemy ? "Potency, Save DC & Batch Yield (+1 Bonus Flask on Tier +3/+4) roll independently!" : "Each stat facet rolls independently in the completion card"} · Nat ${data.buffInfo.boonThreshold || 191}–200 = 150% Eureka Surge · Miss &lt;50 = 40% Rough Work</div>
                  <div><strong>Buffs Applied:</strong> +${data.buffInfo.totalCheckMod} Check${data.buffInfo.toolCheckBonus ? ` (+${data.buffInfo.toolCheckBonus} Tool)` : ""}${data.buffInfo.abilityCheckBonus ? ` (+${data.buffInfo.abilityCheckBonus} Feats)` : ""} · ${data.buffInfo.totalSpeedMult}× Speed · Rank Mastery ${Math.min(3.0, 1.0 + ((data.currentDiscipline?.rank || 0) / 60)).toFixed(2)}×</div>
                  ${data.buffInfo.activeAbilities?.length ? `<div style="color:var(--aeris-accent-strong); margin-top:2px;"><strong>✨ PF1e Abilities:</strong> ${data.buffInfo.activeAbilities.join(" · ")}</div>` : ""}
                </div>
              </div>

              ${(() => {
                const toolBlocked = data.requireTradeTools && data.toolInfo?.required && !data.toolInfo.satisfied;
                const stationBlocked = data.stationInfo?.enforced && !data.stationInfo.allowed;
                const matBlocked = !data.ingredientsInfo.allSatisfied;
                const rawGpCost = data.deductCraftingGold && !data.selectedBaseItem.isRefiningRecipe ? Math.max(1, Math.round(selectedGoalGp / 3)) : 0;
                const gpCost = rawGpCost > 0 ? Math.max(1, Math.round(rawGpCost * (1 - (data.buffInfo.goldDiscount || 0)))) : 0;
                const gpBlocked = gpCost > 0 && data.actorTotalGp < gpCost;
                const blocked = toolBlocked || stationBlocked || matBlocked || gpBlocked;
                const label = stationBlocked
                  ? `⚠️ Must Be Near ${data.stationInfo.requiredLabel}`
                  : toolBlocked
                    ? `⚠️ Need Tool: ${data.toolInfo.requiredToolLabel || data.toolInfo.toolName}`
                    : matBlocked
                      ? "⚠️ Missing Required Ingredients in Inventory"
                      : gpBlocked
                        ? `⚠️ Insufficient Gold (Need ${formatGp(gpCost)} GP)`
                        : gpCost > 0
                          ? `🔥 Spend ${formatGp(gpCost)} GP + Materials & Begin`
                          : "🔥 Consume Materials & Begin Project";
                return `
                  <button type="button" id="start-project-btn" class="aeris-btn-primary" ${blocked ? "disabled" : ""} style="margin-top:auto;">
                    ${label}
                  </button>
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
              <input type="text" id="potion-search-input" value="${data.potionSearchTerm}" placeholder="🔍 Search spells to brew (Cure, Barkskin, Haste, Shield...)">
              <span id="workshop-potion-count" class="aeris-count-pill">0 spells</span>
            </div>
            <div id="workshop-potion-list" class="aeris-list"></div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title" style="color:#2ecc71;">⚗️ Master Alchemy — Spell Potion Brewing</div>
            ${data.selectedPotionSpell && data.potionPlan ? (() => {
              const plan = data.potionPlan;
              const effRank = Math.max(data.alchemySkill.rank || 0, data.spellcraftSkill.rank || 0);
              const potionInfs = Object.values(ALCHEMY_INFUSIONS).filter(inf => inf.appliesTo.includes("potion"));
              const activeInfCount = Array.from(data.potionInfusions || []).length;
              const toolBlocked = data.requireTradeTools && data.potionToolInfo?.required && !data.potionToolInfo.satisfied;
              const stationBlocked = data.potionStationInfo?.enforced && !data.potionStationInfo.allowed;
              const matBlocked = !data.potionIngredients.allSatisfied;
              const unlockBlocked = !data.potionUnlocked && !data.isGM;
              const rawGp = data.deductCraftingGold ? Math.max(1, Math.round(plan.targetGp * 0.5)) : 0;
              const gpCost = rawGp > 0 ? Math.max(1, Math.round(rawGp * (1 - (data.buffInfo.goldDiscount || 0)))) : 0;
              const gpBlocked = gpCost > 0 && data.actorTotalGp < gpCost;
              const disabled = unlockBlocked || stationBlocked || toolBlocked || matBlocked || gpBlocked;
              const btnLbl = unlockBlocked
                ? "⚠️ Requires Brew Potion Feat or 10+ Alchemy / Spellcraft Ranks"
                : stationBlocked
                  ? `⚠️ Must Be Near ${data.potionStationInfo.requiredLabel}`
                  : toolBlocked
                    ? `⚠️ Need ${data.potionToolInfo.requiredToolLabel}`
                    : matBlocked
                      ? "⚠️ Missing Required Botanical / Alchemical Ingredients"
                      : gpBlocked
                        ? `⚠️ Insufficient Gold (Need ${formatGp(gpCost)} GP)`
                        : gpCost > 0
                          ? `⚗️ Spend ${formatGp(gpCost)} GP + Ingredients & Brew Potion`
                          : "⚗️ Consume Ingredients & Begin Brewing Potion";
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
                      <label class="aeris-field-label" style="color:var(--aeris-magic);">✨ Enchanted Alchemy Infusions (${activeInfCount}/${plan.tier.maxInfusions})</label>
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
                    <label class="aeris-field-label">Required Tool &amp; Prerequisite</label>
                    <div class="aeris-req-list">
                      <div class="aeris-req-row ${data.potionUnlocked || data.isGM ? "ok" : "missing"}">
                        <span>${data.potionUnlocked || data.isGM ? "✔️" : "❌"} ${data.hasBrewPotionFeat ? "Brew Potion Feat" : `Craft (Alchemy) / Spellcraft (${effRank} Ranks)`}</span>
                        <span>${data.potionUnlocked || data.isGM ? "Unlocked" : "Need 10+ Ranks"}</span>
                      </div>
                      <div class="aeris-req-row ${data.potionToolInfo?.satisfied || !data.requireTradeTools ? "ok" : "missing"}">
                        <span>${data.potionToolInfo?.satisfied ? "✔️" : "❌"} ${data.potionToolInfo?.satisfied ? data.potionToolInfo.matchedItem.name : `${data.potionToolInfo?.requiredToolLabel || "Alchemist's Lab / Kit"}`}</span>
                        <span>${data.potionToolInfo?.satisfied ? data.potionToolInfo.tier : "Missing"}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label class="aeris-field-label">Precise Brewing Ingredients (Matched to Spell School)</label>
                    <div class="aeris-req-list">
                      ${data.potionIngredients.list.map(ing => `
                        <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                          <span>${ing.satisfied ? "✔️" : "❌"} ${ing.qty}× ${ing.label}</span>
                          <span>(Have: ${ing.available})</span>
                        </div>
                      `).join("")}
                    </div>
                  </div>

                  <div class="aeris-callout">
                    <div><strong>Brewing DC:</strong> <strong style="color:#2ecc71;">DC ${plan.dc}</strong> · <strong>Formula:</strong> 50 × SL ${plan.meta.spellLevel} × CL ${plan.baseCl} × ${plan.tier.priceMult}×</div>
                    <div><strong>Roll Variance on Completion:</strong> Potency/Healing, Save DC, and Batch Yield (${data.gmConfig.enableAlchemyBatchYield !== false ? "Tier +3/+4 yields +1 Bonus Dose!" : "Yield bonus disabled"}) roll independently!</div>
                  </div>
                </div>
                <button type="button" id="start-potion-project-btn" class="aeris-btn-primary" ${disabled ? "disabled" : ""} style="margin-top:auto;">
                  ${btnLbl}
                </button>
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
              <input type="text" id="scroll-search-input" value="${data.scrollSearchTerm}" placeholder="🔍 Search spells to scribe (Fireball, Fly, Heal, Teleport...)">
              <span id="workshop-scroll-count" class="aeris-count-pill">0 spells</span>
            </div>
            <div id="workshop-scroll-list" class="aeris-list"></div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title" style="color:var(--aeris-accent-strong);">📜 Calligraphy &amp; Spell Scroll Scribing</div>
            ${data.selectedScrollSpell && data.scrollPlan ? (() => {
              const plan = data.scrollPlan;
              const effRank = data.gmConfig.calligraphyControlsScrolls !== false
                ? (data.calligraphySkill.rank || 0)
                : Math.max(data.calligraphySkill.rank || 0, data.spellcraftSkill.rank || 0);
              const activeFlCount = Array.from(data.scrollFlourishes || []).length;
              const toolBlocked = data.requireTradeTools && data.scrollToolInfo?.required && !data.scrollToolInfo.satisfied;
              const stationBlocked = data.scrollStationInfo?.enforced && !data.scrollStationInfo.allowed;
              const matBlocked = !data.scrollIngredients.allSatisfied;
              const unlockBlocked = !data.scrollUnlocked && !data.isGM;
              const rawGp = data.deductCraftingGold ? Math.max(1, Math.round(plan.targetGp * 0.5)) : 0;
              const gpCost = rawGp > 0 ? Math.max(1, Math.round(rawGp * (1 - (data.buffInfo.goldDiscount || 0)))) : 0;
              const gpBlocked = gpCost > 0 && data.actorTotalGp < gpCost;
              const disabled = unlockBlocked || stationBlocked || toolBlocked || matBlocked || gpBlocked;
              const btnLbl = unlockBlocked
                ? "⚠️ Requires Scribe Scroll Feat or 10+ Craft (Calligraphy) Ranks"
                : stationBlocked
                  ? `⚠️ Must Be Near ${data.scrollStationInfo.requiredLabel}`
                  : toolBlocked
                    ? `⚠️ Need ${data.scrollToolInfo.requiredToolLabel}`
                    : matBlocked
                      ? "⚠️ Missing Required Vellum, Ink, or Residue"
                      : gpBlocked
                        ? `⚠️ Insufficient Gold (Need ${formatGp(gpCost)} GP)`
                        : gpCost > 0
                          ? `📜 Spend ${formatGp(gpCost)} GP + Ink/Vellum & Scribe Scroll`
                          : "📜 Consume Vellum & Ink and Begin Scribing Scroll";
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
                      <label class="aeris-field-label" style="color:var(--aeris-accent-strong);">✒️ Runic &amp; Metamagic Flourishes (${activeFlCount}/${plan.tier.maxFlourishes})</label>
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
                    <label class="aeris-field-label">Calligraphy Tool &amp; Prerequisite</label>
                    <div class="aeris-req-list">
                      <div class="aeris-req-row ${data.scrollUnlocked || data.isGM ? "ok" : "missing"}">
                        <span>${data.scrollUnlocked || data.isGM ? "✔️" : "❌"} ${data.hasScribeScrollFeat ? "Scribe Scroll Feat" : `Craft (Calligraphy) (${data.calligraphySkill.rank} Ranks)`}</span>
                        <span>${data.scrollUnlocked || data.isGM ? "Unlocked" : "Need 10+ Ranks"}</span>
                      </div>
                      <div class="aeris-req-row ${data.scrollToolInfo?.satisfied || !data.requireTradeTools ? "ok" : "missing"}">
                        <span>${data.scrollToolInfo?.satisfied ? "✔️" : "❌"} ${data.scrollToolInfo?.satisfied ? data.scrollToolInfo.matchedItem.name : `${data.scrollToolInfo?.requiredToolLabel || "Calligrapher's Quill & Runic Inkwell"}`}</span>
                        <span>${data.scrollToolInfo?.satisfied ? data.scrollToolInfo.tier : "Missing"}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label class="aeris-field-label">Precise Calligraphy Vellum, Ink &amp; Residue</label>
                    <div class="aeris-req-list">
                      ${data.scrollIngredients.list.map(ing => `
                        <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                          <span>${ing.satisfied ? "✔️" : "❌"} ${ing.qty}× ${ing.label}</span>
                          <span>(Have: ${ing.available})</span>
                        </div>
                      `).join("")}
                    </div>
                  </div>

                  <div class="aeris-callout">
                    <div><strong>Scribing DC:</strong> <strong style="color:var(--aeris-accent-strong);">DC ${plan.dc}</strong> · <strong>Formula:</strong> 25 × SL ${plan.meta.spellLevel} × CL ${plan.baseCl} × ${plan.tier.priceMult}×</div>
                    <div><strong>Calligraphy Variance:</strong> Ink Resonance (Save DC), Weave Precision (Effective CL), and Vellum Efficiency (Tier +3/+4 grants +1 Bonus Charge!) roll independently!</div>
                  </div>
                </div>
                <button type="button" id="start-scroll-project-btn" class="aeris-btn-primary" ${disabled ? "disabled" : ""} style="margin-top:auto;">
                  ${btnLbl}
                </button>
              `;
            })() : '<div class="aeris-empty-state" style="margin-top:60px;">Select any spell (Level 0–9) on the left to scribe an Arcane, Divine, or Psychic Scroll governed by Craft (Calligraphy &amp; Scrolls).</div>'}
          </div>
        </div>
      ` : data.activeTab === "wands" ? `
        <div class="aeris-columns">
          <div class="aeris-col aeris-panel" style="flex:1.05;">
            <div style="display:flex; gap:6px; margin-bottom:4px;">
              <button type="button" class="wand-form-btn aeris-btn-mini ${data.wandForm === "wand" ? "selected" : ""}" data-form="wand" style="flex:1; padding:5px; ${data.wandForm === "wand" ? "border-color:var(--aeris-magic); color:var(--aeris-accent-strong); font-weight:700;" : ""}">🪄 Spell Wand (Lv 0–4)</button>
              <button type="button" class="wand-form-btn aeris-btn-mini ${data.wandForm === "staff" ? "selected" : ""}" data-form="staff" style="flex:1; padding:5px; ${data.wandForm === "staff" ? "border-color:var(--aeris-magic); color:var(--aeris-accent-strong); font-weight:700;" : ""}">🔮 Arcane Staff (Lv 0–9)</button>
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
              <input type="text" id="wand-search-input" value="${data.wandSearchTerm}" placeholder="🔍 Search spells to bind into Wand or Staff...">
              <span id="workshop-wand-count" class="aeris-count-pill">0 spells</span>
            </div>
            <div id="workshop-wand-list" class="aeris-list"></div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title" style="color:var(--aeris-magic);">🪄 Wand, Rod &amp; Staffwright Forge</div>
            ${data.selectedWandSpell && data.wandPlan ? (() => {
              const plan = data.wandPlan;
              const effRank = Math.max(data.wandSkill.rank || 0, data.spellcraftSkill.rank || 0);
              const toolBlocked = data.requireTradeTools && data.wandToolInfo?.required && !data.wandToolInfo.satisfied;
              const stationBlocked = data.wandStationInfo?.enforced && !data.wandStationInfo.allowed;
              const matBlocked = !data.wandIngredients.allSatisfied;
              const unlockBlocked = !data.wandUnlocked && !data.isGM;
              const rawGp = data.deductCraftingGold ? Math.max(1, Math.round(plan.targetGp * 0.5)) : 0;
              const gpCost = rawGp > 0 ? Math.max(1, Math.round(rawGp * (1 - (data.buffInfo.goldDiscount || 0)))) : 0;
              const gpBlocked = gpCost > 0 && data.actorTotalGp < gpCost;
              const disabled = unlockBlocked || stationBlocked || toolBlocked || matBlocked || gpBlocked;
              const btnLbl = unlockBlocked
                ? "⚠️ Requires Craft Wand/Staff Feat, 30+ Carpentry/Woodcraft, or 50+ Spellcraft"
                : stationBlocked
                  ? `⚠️ Must Be Near ${data.wandStationInfo.requiredLabel}`
                  : toolBlocked
                    ? `⚠️ Need ${data.wandToolInfo.requiredToolLabel}`
                    : matBlocked
                      ? "⚠️ Missing Core Wood, Focus Crystal, or Arcane Residue"
                      : gpBlocked
                        ? `⚠️ Insufficient Gold (Need ${formatGp(gpCost)} GP)`
                        : `🪄 Craft ${data.wandForm === "staff" ? "Arcane Staff" : `Wand (${plan.finalCharges} Charges)`}`;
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
                    <label class="aeris-field-label">Wand &amp; Staffwright Tool &amp; Prerequisite</label>
                    <div class="aeris-req-list">
                      <div class="aeris-req-row ${data.wandUnlocked || data.isGM ? "ok" : "missing"}">
                        <span>${data.wandUnlocked || data.isGM ? "✔️" : "❌"} ${data.hasCraftWandFeat ? "Craft Wand / Staff Feat" : `Craft (Carpentry & Woodcraft) (${data.wandSkill.rank} Ranks)`}</span>
                        <span>${data.wandUnlocked || data.isGM ? "Unlocked" : "Need 30+ Ranks"}</span>
                      </div>
                      <div class="aeris-req-row ${data.wandToolInfo?.satisfied || !data.requireTradeTools ? "ok" : "missing"}">
                        <span>${data.wandToolInfo?.satisfied ? "✔️" : "❌"} ${data.wandToolInfo?.satisfied ? data.wandToolInfo.matchedItem.name : `${data.wandToolInfo?.requiredToolLabel || "Carpenter's & Woodcarver's Tools"}`}</span>
                        <span>${data.wandToolInfo?.satisfied ? data.wandToolInfo.tier : "Missing"}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label class="aeris-field-label">Required Core, Crystal &amp; Arcane Residue</label>
                    <div class="aeris-req-list">
                      ${data.wandIngredients.list.map(ing => `
                        <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                          <span>${ing.satisfied ? "✔️" : "❌"} ${ing.qty}× ${ing.label}</span>
                          <span>(Have: ${ing.available})</span>
                        </div>
                      `).join("")}
                    </div>
                  </div>

                  <div class="aeris-callout callout-magic">
                    <div><strong>Crafting DC:</strong> <strong style="color:var(--aeris-magic);">DC ${plan.dc}</strong> · <strong>Roll Variance:</strong> Core Resonance (CL), Focus Alignment (Save DC) &amp; Charge Capacity (+1–5 Bonus Charges on Tier +3/+4)!</div>
                  </div>
                </div>
                <button type="button" id="start-wand-project-btn" class="aeris-btn-magic" ${disabled ? "disabled" : ""} style="margin-top:auto;">
                  ${btnLbl}
                </button>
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
              <div class="aeris-section-title" style="color:var(--aeris-magic);">✨ Arcane Enchantment Blueprint & Catalysts</div>

              ${data.selectedMagicItem ? `
                <div style="display:flex; flex-direction:column; gap:8px; font-size:0.84em;">
                  <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                    <img src="${data.selectedMagicItem.img}" width="36" height="36" style="border-radius:5px; border:1px solid var(--aeris-magic);" />
                    <div>
                      <strong style="font-size:1.05em; color:var(--aeris-accent-strong);">${data.selectedMagicItem.name}</strong><br/>
                      <span style="color:var(--aeris-text-muted);">Current Enh: +${data.selectedMagicItem.system?.enh || 0} · Equivalent Tier: +${data.totalEquivalentBonus * 10} (+${data.totalEquivalentBonus})</span>
                    </div>
                  </div>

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
                    <label class="aeris-field-label">Required Magical Catalysts & Residue</label>
                    <div class="aeris-req-list">
                      ${data.magicReagentsInfo.list.map(ing => `
                        <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                          <span>${ing.satisfied ? "✔️" : "❌"} ${ing.label}</span>
                          <span>(Have: ${ing.available})</span>
                        </div>
                      `).join("")}
                      ${data.deductCraftingGold ? (() => {
                        const rawGpCost = Math.max(1, Math.round(totalGoldCost * 0.5));
                        const gpCost = Math.max(1, Math.round(rawGpCost * (1 - (data.buffInfo.goldDiscount || 0))));
                        const hasGp = data.actorTotalGp >= gpCost;
                        return `
                          <div class="aeris-req-row ${hasGp ? "ok" : "missing"}">
                            <span>${hasGp ? "✔️" : "❌"} ${formatGp(gpCost)} GP Arcane Supplies (½ Upgrade${data.buffInfo.goldDiscount ? `, -${Math.round(data.buffInfo.goldDiscount * 100)}% Trait` : ""})</span>
                            <span>(Have: ${formatGp(Math.floor(data.actorTotalGp))} GP)</span>
                          </div>
                        `;
                      })() : ""}
                    </div>
                  </div>

                  <div class="aeris-callout callout-magic">
                    <div><strong>DC Formula:</strong> Base ${data.magicBaseDc} + Linear (${data.magicLinear} × ${data.totalEquivalentBonus}) + Quad (${data.magicQuad} × ${Math.pow(data.totalEquivalentBonus, 2)}) ${data.isRushedMagic ? `+ Rush (${data.rushedPenalty})` : ""} = <strong style="color:var(--aeris-magic);">Total DC ${data.compoundingMagicDc}</strong></div>
                    <div><strong>Upgrade Value:</strong> ${formatGp(totalGoldCost)} GP · <strong>Base Pace:</strong> 125 GP/hr (1,000 GP/day${data.isRushedMagic ? " × 2.0 Rushed" : ""})</div>
                    <div style="color:${data.magicToolInfo?.satisfied || !data.requireTradeTools ? "var(--aeris-success)" : "var(--aeris-danger)"};"><strong>Arcane Tool:</strong> ${data.magicToolInfo?.satisfied ? `${data.magicToolInfo.matchedItem.name}${data.magicToolInfo.checkBonus ? ` (+${data.magicToolInfo.checkBonus} Check, ${data.magicToolInfo.speedMult}× Speed)` : ""}` : `❌ Requires ${data.magicToolInfo?.requiredToolLabel || "Arcane Etcher"} (Tier +${data.totalEquivalentBonus})`}</div>
                    ${data.buffInfo.activeAbilities?.length ? `<div style="color:var(--aeris-magic);"><strong>✨ PF1e Abilities:</strong> ${data.buffInfo.activeAbilities.join(" · ")}</div>` : ""}
                    ${data.magicStationInfo?.enforced ? `<div style="color:${data.magicStationInfo.allowed ? "var(--aeris-success)" : "var(--aeris-danger)"}; font-weight:700;">${data.magicStationInfo.allowed ? `✔️ Station: ${data.magicStationInfo.matchedStation}` : `❌ Must be within ${data.magicStationInfo.maxFeet} ft of ${data.magicStationInfo.requiredLabel}`}</div>` : ""}
                    ${!isEnhAllowed ? `<div style="color:var(--aeris-danger); font-weight:700; margin-top:3px;">⚠️ Exceeds rank cap (+${data.magicPrereqs.maxAllowedBaseEnh} Enh / +${data.magicPrereqs.maxAllowedTotalTier} Tier allowed at ${data.magicPrereqs.effectiveRank} ranks).</div>` : ""}
                  </div>
                </div>

                ${(() => {
                  const magicToolBlocked = data.requireTradeTools && data.magicToolInfo?.required && !data.magicToolInfo.satisfied;
                  const magicStationBlocked = data.magicStationInfo?.enforced && !data.magicStationInfo.allowed;
                  const rawMagicGp = data.deductCraftingGold ? Math.max(1, Math.round(totalGoldCost * 0.5)) : 0;
                  const magicGpCost = rawMagicGp > 0 ? Math.max(1, Math.round(rawMagicGp * (1 - (data.buffInfo.goldDiscount || 0)))) : 0;
                  const magicGpBlocked = magicGpCost > 0 && data.actorTotalGp < magicGpCost;
                  const disabled = !data.magicReagentsInfo.allSatisfied || !isEnhAllowed || magicStationBlocked || magicGpBlocked || magicToolBlocked;
                  const lbl = magicStationBlocked
                    ? `⚠️ Must Be Near ${data.magicStationInfo.requiredLabel}`
                    : magicToolBlocked
                      ? `⚠️ Need ${data.magicToolInfo.requiredToolLabel}`
                      : !isEnhAllowed
                        ? "⚠️ Rank Too Low for This Tier"
                        : !data.magicReagentsInfo.allSatisfied
                          ? "⚠️ Missing Required Catalysts or Residue"
                          : magicGpBlocked
                            ? `⚠️ Insufficient Gold (Need ${formatGp(magicGpCost)} GP)`
                            : magicGpCost > 0
                              ? `🔮 Spend ${formatGp(magicGpCost)} GP + Catalysts & Infuse`
                              : "🔮 Infuse & Begin Magic Project";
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
              <input type="text" id="workshop-wondrous-search" value="${data.wondrousSearchTerm}" placeholder="🔍 Search wondrous items, rings, potions, scrolls...">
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
            <div class="aeris-section-title" style="color:var(--aeris-magic);">🔮 Wondrous &amp; Arcane Creation (PF1e Spellcraft Method)</div>

            ${data.selectedWondrousItem && data.wondrousMetrics ? `
              <div style="display:flex; flex-direction:column; gap:8px; font-size:0.84em;">
                <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                  <img src="${data.selectedWondrousItem.img || "icons/svg/item-bag.svg"}" width="36" height="36" style="border-radius:5px; border:1px solid var(--aeris-magic);" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" />
                  <div style="min-width:0; flex:1;">
                    <strong style="font-size:1.05em; color:var(--aeris-accent-strong); display:block;">${data.selectedWondrousItem.name}</strong>
                    <span style="color:var(--aeris-text-muted); font-size:0.9em;">Market Value: ${formatGp(data.wondrousMetrics.priceGp)} GP · Caster Level ${data.wondrousMetrics.cl} · Crafters: <strong style="color:var(--aeris-accent-strong);">${getRecommendedCraftersForWondrous(data.selectedWondrousItem).join(" / ")}</strong></span>
                  </div>
                  ${data.isGM ? `<button type="button" id="workshop-edit-wondrous-recipe-btn" class="aeris-btn-mini" style="flex-shrink:0;" title="GM: Customize this wondrous item's unique materials & crafters">✏️ Edit Recipe</button>` : ""}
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
                  <label class="aeris-field-label">Item Creation Prerequisite &amp; Station</label>
                  <div class="aeris-req-list">
                    <div class="aeris-req-row ${data.wondrousPrereq?.satisfied ? "ok" : "missing"}">
                      <span>${data.wondrousPrereq?.satisfied ? "✔️" : "❌"} ${data.wondrousPrereq?.reason || "Checking prerequisites..."}</span>
                      <span>${data.wondrousPrereq?.hasMasterCraftsman ? "Master Craftsman" : "Spellcraft"}</span>
                    </div>
                    ${data.magicStationInfo?.enforced ? `
                      <div class="aeris-req-row ${data.magicStationInfo.allowed ? "ok" : "missing"}">
                        <span>${data.magicStationInfo.allowed ? "✔️" : "❌"} Workbench: ${data.magicStationInfo.allowed ? data.magicStationInfo.matchedStation : `${data.magicStationInfo.requiredLabel} (${data.magicStationInfo.maxFeet} ft)`}</span>
                        <span>${data.magicStationInfo.allowed ? "In Range" : "Out of Range"}</span>
                      </div>
                    ` : ""}
                  </div>
                </div>

                <div>
                  <label class="aeris-field-label">Required Arcane Residue &amp; Base Materials</label>
                  <div class="aeris-req-list">
                    ${data.wondrousIngredients.list.map(ing => `
                      <div class="aeris-req-row ${ing.satisfied ? "ok" : "missing"}">
                        <span>${ing.satisfied ? "✔️" : "❌"} ${ing.qty}× ${ing.label}</span>
                        <span>(Have: ${ing.available})</span>
                      </div>
                    `).join("")}
                    ${data.deductCraftingGold ? (() => {
                      const rawGp = Math.max(1, Math.round(data.wondrousMetrics.priceGp * 0.5));
                      const gpCost = Math.max(1, Math.round(rawGp * (1 - (data.buffInfo.goldDiscount || 0))));
                      const hasGp = data.actorTotalGp >= gpCost;
                      return `
                        <div class="aeris-req-row ${hasGp ? "ok" : "missing"}">
                          <span>${hasGp ? "✔️" : "❌"} ${formatGp(gpCost)} GP Creation Materials (½ Market${data.buffInfo.goldDiscount ? `, -${Math.round(data.buffInfo.goldDiscount * 100)}% Trait` : ""})</span>
                          <span>(Have: ${formatGp(Math.floor(data.actorTotalGp))} GP)</span>
                        </div>
                      `;
                    })() : ""}
                  </div>
                </div>

                <div class="aeris-callout callout-magic">
                  <div><strong>PF1e 10x Formula:</strong> Base ${data.wondrousMetrics.baseDc} + CL (${data.wondrousMetrics.cl} × ${data.gmConfig.wondrousClStep ?? 10})${data.wondrousMetrics.prereqDc ? ` + Missing Prereq (+${data.wondrousMetrics.prereqDc})` : ""}${data.wondrousMetrics.rushDc ? ` + Rush (+${data.wondrousMetrics.rushDc})` : ""} = <strong style="color:var(--aeris-magic);">Total DC ${data.wondrousMetrics.dc}</strong></div>
                  <div><strong>Unified Pace:</strong> ((Roll × DC) / ${data.gmConfig.magicSpeedDivisor ?? 300}) × Mastery ${Math.min(data.gmConfig.maxRankMasteryMult ?? 3.0, 1.0 + ((data.spellcraftSkill.rank || 0) / 60)).toFixed(2)}×${data.wondrousRushed ? " × 2.0 Rushed" : ""} · +${data.buffInfo.totalCheckMod} Check · ${data.buffInfo.totalSpeedMult}× Buff Speed</div>
                  <div><strong>Smart Variance Scanner:</strong> ${data.gmConfig.enableWondrousNumericVariance !== false ? "Active — scans numeric bonuses, charges, capacity & durability for independent facet rolls." : "Disabled by GM."}</div>
                  ${data.buffInfo.activeAbilities?.length ? `<div style="color:var(--aeris-magic); margin-top:2px;"><strong>✨ PF1e Abilities:</strong> ${data.buffInfo.activeAbilities.join(" · ")}</div>` : ""}
                </div>
              </div>

              ${(() => {
                const stationBlocked = data.magicStationInfo?.enforced && !data.magicStationInfo.allowed;
                const prereqBlocked = !data.wondrousPrereq?.satisfied;
                const matBlocked = !data.wondrousIngredients.allSatisfied;
                const rawGp = data.deductCraftingGold ? Math.max(1, Math.round(data.wondrousMetrics.priceGp * 0.5)) : 0;
                const gpCost = rawGp > 0 ? Math.max(1, Math.round(rawGp * (1 - (data.buffInfo.goldDiscount || 0)))) : 0;
                const gpBlocked = gpCost > 0 && data.actorTotalGp < gpCost;
                const disabled = stationBlocked || prereqBlocked || matBlocked || gpBlocked;
                const lbl = stationBlocked
                  ? `⚠️ Must Be Near ${data.magicStationInfo.requiredLabel}`
                  : prereqBlocked
                    ? `⚠️ ${data.wondrousPrereq.featName} or ${data.wondrousPrereq.fallbackRank}+ Spellcraft Required`
                    : matBlocked
                      ? "⚠️ Missing Required Residue or Materials"
                      : gpBlocked
                        ? `⚠️ Insufficient Gold (Need ${formatGp(gpCost)} GP)`
                        : gpCost > 0
                          ? `🔮 Spend ${formatGp(gpCost)} GP + Materials & Begin Creation`
                          : "🔮 Begin Wondrous / Arcane Creation Project";
                return `
                  <button type="button" id="start-wondrous-project-btn" class="aeris-btn-magic" ${disabled ? "disabled" : ""} style="margin-top:auto;">
                    ${lbl}
                  </button>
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
            <div class="aeris-section-title" style="color:var(--aeris-warn);">🔧 Repair Assessment & Materials</div>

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
                          <span>${ing.satisfied ? "✔️" : "❌"} ${ing.qty}× ${ing.label}</span>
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
                ${(!data.repairRequirements.allSatisfied && !data.waiveRepairMaterials) ? "⚠️ Missing Repair Materials" : "🔨 Work 1-Hour Repair Shift"}
              </button>
            ` : '<div class="aeris-empty-state" style="margin-top:60px;">Select a damaged item on the left to inspect repair specifications.</div>'}
          </div>
        </div>
      ` : data.activeTab === "salvage" ? `
        <div class="aeris-columns">
          <div class="aeris-col aeris-panel" style="flex:1.05;">
            <div class="aeris-section-title" style="color:#2ecc71;">♻️ Unequipped Gear Ready for Salvage</div>
            <div style="font-size:0.78em; color:var(--aeris-text-muted); margin-bottom:6px;">
              Equipped gear and artisan tools are protected automatically. Unequip an item on your sheet to recycle it here.
            </div>
            <input type="text" id="salvage-search-input" value="${data.salvageSearchTerm || ""}" placeholder="🔍 Filter unequipped weapons, armor, magic gear..." style="margin-bottom:6px;">
            <div class="aeris-list">
              ${salvageRows || '<div class="aeris-empty-state">No unequipped gear available to salvage or disenchant.</div>'}
            </div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title" style="color:#2ecc71;">♻️ Physical Salvage &amp; 🔮 Arcane Disenchant</div>
            ${data.selectedSalvageItem && data.salvagePreview ? (() => {
              const prev = data.salvagePreview;
              const craftMod = (data.currentDiscipline?.mod || 0) + (data.buffInfo?.totalCheckMod || 0);
              const scMod = (data.spellcraftSkill?.mod || 0) + (data.buffInfo?.totalCheckMod || 0);
              const isHeavyItem = Number(prev.item.system?.weight?.value || 0) >= 15 || String(prev.item.system?.subType || "").toLowerCase() === "heavy";
              const salvageMins = isHeavyItem ? Number(data.gmConfig.salvageMinutesHeavy ?? 30) : Number(data.gmConfig.salvageMinutesLight ?? 15);
              const disenchantMins = Number(data.gmConfig.disenchantMinutes ?? 30);
              return `
                <div style="display:flex; flex-direction:column; gap:10px; font-size:0.84em;">
                  <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                    <img src="${prev.item.img || "icons/svg/item-bag.svg"}" width="38" height="38" style="border-radius:5px; border:1px solid ${prev.isMagic ? "var(--aeris-magic)" : "var(--aeris-accent)"};" />
                    <div style="flex:1; min-width:0;">
                      <strong style="font-size:1.06em; color:var(--aeris-accent-strong); display:block;">${prev.item.name}</strong>
                      <span style="color:var(--aeris-text-muted);">Value: ${formatGp(prev.priceGp)} GP · ${prev.isMagic ? `✨ Magical (Enh +${prev.enhTier || 0}${prev.cl ? `, CL ${prev.cl}` : ""})` : "Mundane / Masterwork"}</span>
                    </div>
                  </div>

                  <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
                    <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px; border-color:rgba(230,126,34,0.45);">
                      <strong style="color:var(--aeris-warn); font-size:0.96em;">♻️ Physical Salvage <span style="font-size:0.82em; color:var(--aeris-text-muted); font-weight:500;">(⏱ ${salvageMins} min)</span></strong>
                      <div style="font-size:0.82em; color:var(--aeris-text-muted);">Break down metal, hide, or timber into raw crafting stock.</div>
                      <div class="aeris-req-row ok">
                        <span>Base Yield: <strong>${prev.physical.qty}× ${prev.physical.name}</strong></span>
                      </div>
                      ${prev.isMagic ? `
                        <div class="aeris-req-row ok">
                          <span>Bonus Spillover: <strong>~${Math.max(1, Math.floor(prev.arcane.residueQty * 0.5))}× Arcane Residue</strong></span>
                        </div>
                      ` : ""}
                      <div style="font-size:0.78em; color:var(--aeris-text-muted);">
                        • <strong>Time Allotment:</strong> ${salvageMins} minutes (${isHeavyItem ? "Heavy Gear" : "Standard Gear"})<br/>
                        • <strong>Check:</strong> ${data.currentDiscipline?.label || "Craft"} (${craftMod >= 0 ? "+" : ""}${craftMod}) vs <strong>DC ${prev.salvageDc}</strong><br/>
                        • <strong>MoS +50 / Nat 191+:</strong> 1.5× yield<br/>
                        • <strong>MoS +60 / Nat 191+:</strong> Upgrades to <strong>Refined</strong> stock!
                      </div>
                      <button type="button" id="execute-salvage-btn" class="aeris-btn-repair" style="margin-top:auto;">
                        ♻️ Break Down (${salvageMins} min)
                      </button>
                    </div>

                    <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px; border-color:${prev.isMagic ? "rgba(155,89,182,0.5)" : "var(--aeris-border)"}; opacity:${prev.isMagic ? "1" : "0.52"};">
                      <strong style="color:var(--aeris-magic); font-size:0.96em;">🔮 Arcane Disenchant <span style="font-size:0.82em; color:var(--aeris-text-muted); font-weight:500;">(⏱ ${disenchantMins} min)</span></strong>
                      <div style="font-size:0.82em; color:var(--aeris-text-muted);">Unravel arcane matrices into Arcane Residue &amp; Elemental Catalyst Gems.</div>
                      ${prev.isMagic ? `
                        <div class="aeris-req-row ok">
                          <span>Base Yield: <strong>${prev.arcane.residueQty}× Arcane Residue</strong></span>
                        </div>
                        ${prev.arcane.catalyst ? `
                          <div class="aeris-req-row ok">
                            <span>Catalyst Gem: <strong>1× ${prev.arcane.catalyst.name}</strong></span>
                          </div>
                        ` : ""}
                        <div style="font-size:0.78em; color:var(--aeris-text-muted);">
                          • <strong>Time Allotment:</strong> ${disenchantMins} minutes (Arcane Unraveling)<br/>
                          • <strong>Check:</strong> Spellcraft (${scMod >= 0 ? "+" : ""}${scMod}) vs <strong>DC ${prev.disenchantDc}</strong><br/>
                          • <strong>MoS +50 / Nat 191+:</strong> 1.5× Arcane Residue<br/>
                          • <strong>MoS +40+:</strong> Also recovers 1× ${prev.physical.name}
                        </div>
                      ` : `
                        <div class="aeris-empty-state" style="padding:18px 8px;">Not a magical item — use Physical Salvage instead.</div>
                      `}
                      <button type="button" id="execute-disenchant-btn" class="aeris-btn-magic" ${!prev.isMagic ? "disabled" : ""} style="margin-top:auto;">
                        🔮 Disenchant (${disenchantMins} min)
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
        if (["repair", "salvage"].includes(nextTab)) this.lastRepairTab = nextTab;
        this.render();
      });
    });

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
        window: { title: isDis ? "🔮 Confirm Arcane Disenchant" : "♻️ Confirm Physical Salvage" },
        content: `<p>Spend <strong>${timeMinutes} minutes</strong> and destroy <strong>1× ${targetItem.name}</strong> to ${isDis ? "unravel its magic into Arcane Residue &amp; Catalysts" : "break it down into raw crafting materials"}?</p>`,
        yes: { label: isDis ? `Disenchant (${timeMinutes} min)` : `Salvage (${timeMinutes} min)` },
        no: { label: "Cancel" }
      });
      if (!ok) return;
      const disc = this._getAvailableDisciplines().find(d => d.key === this.selectedDiscipline) || this._getAvailableDisciplines()[0];
      const sc = this._getSpellcraftSkill();
      const buffInfo = this._getActorBuffModifiers(isDis ? "magic" : (disc?.type || "general"));
      const skillMod = (isDis ? sc.mod : (disc?.mod || 0)) + (buffInfo?.totalCheckMod || 0);
      const skillLabel = isDis ? "Spellcraft" : (disc?.label || "Craft");
      const res = await executeItemSalvageOrDisenchant(this.actor, targetItem, { mode, skillMod, skillLabel, timeMinutes });
      if (res?.rewards?.length) {
        ui.notifications.info(`${isDis ? "🔮 Disenchanted" : "♻️ Salvaged"} ${targetItem.name}: ${res.rewards.join(", ")}`);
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
      const station = checkCraftingStationProximity(this.actor, "carpentry");
      if (!station.allowed) return ui.notifications.warn(`🪄 ${station.reason}`);

      const plan = computeWandOrStaffPlan(this.selectedWandSpell, {
        form: this.wandForm,
        cl: this.wandCl,
        charges: this.wandCharges,
        secondarySpells: this.wandSecondarySpells,
        coreKey: this.wandCore,
        crystalKey: this.wandCrystal,
        baseDc: gmConfig.wondrousBaseDc ?? 150
      });
      const ingInfo = this._resolveIngredientRequirements(plan.ingredients);
      if (!ingInfo.allSatisfied) return ui.notifications.error("Missing required Core Wood, Focus Crystal, or Arcane Residue!");

      const requireTools = getSafeSetting("requireTradeTools", true) !== false;
      const reqToolTier = gmConfig.enforceTieredTools === false ? "standard" : (this.wandForm === "staff" || this.wandCore === "dragonbone" ? "magic" : this.wandCore !== "ash" ? "masterwork" : "standard");
      if (requireTools) {
        const toolCheck = evaluateActorTradeTool(this.actor, "carpentry", reqToolTier);
        if (toolCheck.required && !toolCheck.satisfied) {
          return ui.notifications.error(`Missing Required Tool: ${toolCheck.requiredToolLabel || toolCheck.toolName}`);
        }
      }

      const buffInfo = this._getActorBuffModifiers("carpentry");
      if (gmConfig.deductCraftingGold) {
        const rawGp = Math.max(1, Math.round(plan.targetGp * 0.5));
        const gpCost = Math.max(1, Math.round(rawGp * (1 - (buffInfo.goldDiscount || 0))));
        if (!(await this._deductActorGp(gpCost))) return ui.notifications.error(`Insufficient gold! Need ${formatGp(gpCost)} GP.`);
      }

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
      ui.notifications.info(`🪄 Started crafting ${projectName}!`);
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
      const station = checkCraftingStationProximity(this.actor, "alchemy");
      if (!station.allowed) return ui.notifications.warn(`⚗️ ${station.reason}`);

      const pTier = gmConfig.enableEnhancedAlchemy !== false ? this.potionTier : "standard";
      const pInf = gmConfig.enableAlchemyInfusions !== false ? Array.from(this.potionInfusions) : [];
      const plan = computeBrewPotionPlan(this.selectedPotionSpell, {
        cl: this.potionCl,
        tierKey: pTier,
        infusionKeys: pInf,
        baseDc: gmConfig.wondrousBaseDc ?? 150
      });
      const ingInfo = this._resolveIngredientRequirements(plan.ingredients);
      if (!ingInfo.allSatisfied) return ui.notifications.error("Missing required botanical / alchemical ingredients!");

      const requireTools = getSafeSetting("requireTradeTools", true) !== false;
      const reqToolTier = gmConfig.enforceTieredTools === false ? "standard" : (plan.tier.requiredToolTier || "standard");
      if (requireTools) {
        const toolCheck = evaluateActorTradeTool(this.actor, "alchemy", reqToolTier);
        if (toolCheck.required && !toolCheck.satisfied) {
          return ui.notifications.error(`Missing Required Tool: ${toolCheck.requiredToolLabel || toolCheck.toolName}`);
        }
      }

      const buffInfo = this._getActorBuffModifiers("alchemy");
      if (gmConfig.deductCraftingGold) {
        const rawGp = Math.max(1, Math.round(plan.targetGp * 0.5));
        const gpCost = Math.max(1, Math.round(rawGp * (1 - (buffInfo.goldDiscount || 0))));
        if (!(await this._deductActorGp(gpCost))) return ui.notifications.error(`Insufficient gold! Need ${formatGp(gpCost)} GP.`);
      }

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
      ui.notifications.info(`⚗️ Started brewing ${projectName}!`);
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
      const station = checkCraftingStationProximity(this.actor, "calligraphy");
      if (!station.allowed) return ui.notifications.warn(`📜 ${station.reason}`);

      const sTier = gmConfig.enableIlluminatedScrolls !== false ? this.scrollTier : "standard";
      const sFl = gmConfig.enableIlluminatedScrolls !== false ? Array.from(this.scrollFlourishes) : [];
      const plan = computeScribeScrollPlan(this.selectedScrollSpell, {
        cl: this.scrollCl,
        tradition: this.scrollTradition,
        tierKey: sTier,
        flourishKeys: sFl,
        baseDc: (gmConfig.wondrousBaseDc ?? 150) - 10
      });
      const ingInfo = this._resolveIngredientRequirements(plan.ingredients);
      if (!ingInfo.allSatisfied) return ui.notifications.error("Missing required Vellum, Ink, or Arcane Residue!");

      const requireTools = getSafeSetting("requireTradeTools", true) !== false;
      const reqToolTier = gmConfig.enforceTieredTools === false ? "standard" : (plan.tier.requiredToolTier || "standard");
      if (requireTools) {
        const toolCheck = evaluateActorTradeTool(this.actor, "calligraphy", reqToolTier);
        if (toolCheck.required && !toolCheck.satisfied) {
          return ui.notifications.error(`Missing Required Tool: ${toolCheck.requiredToolLabel || toolCheck.toolName}`);
        }
      }

      const buffInfo = this._getActorBuffModifiers("calligraphy");
      if (gmConfig.deductCraftingGold) {
        const rawGp = Math.max(1, Math.round(plan.targetGp * 0.5));
        const gpCost = Math.max(1, Math.round(rawGp * (1 - (buffInfo.goldDiscount || 0))));
        if (!(await this._deductActorGp(gpCost))) return ui.notifications.error(`Insufficient gold! Need ${formatGp(gpCost)} GP.`);
      }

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
      ui.notifications.info(`📜 Started scribing ${projectName}!`);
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
        return ui.notifications.warn(`🔮 ${magicStation.reason}`);
      }

      const prereq = evaluateActorWondrousPrereq(this.actor, this.selectedWondrousItem);
      if (!prereq.satisfied) {
        return ui.notifications.error(prereq.reason);
      }

      const ingredientsInfo = this._calculateWondrousIngredients(this.selectedWondrousItem);
      if (!ingredientsInfo.allSatisfied) {
        return ui.notifications.error("Missing required Arcane Residue or base materials!");
      }

      const gmSettings = getWorkshopGmConfig();
      const metrics = this._computeWondrousMetrics(this.selectedWondrousItem, {
        rushed: this.wondrousRushed,
        missingPrereqs: this.wondrousMissingPrereqs
      });
      const buffInfo = this._getActorBuffModifiers("magic");

      if (gmSettings.deductCraftingGold) {
        const rawGp = Math.max(1, Math.round(metrics.priceGp * 0.5));
        const gpCost = Math.max(1, Math.round(rawGp * (1 - (buffInfo.goldDiscount || 0))));
        const paid = await this._deductActorGp(gpCost);
        if (!paid) {
          return ui.notifications.error(`Insufficient gold! Need ${formatGp(gpCost)} GP (½ market value) to begin creation.`);
        }
      }

      let totalWeightAccumulator = Number(this.selectedWondrousItem.system?.weight?.value || 1.0);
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

      const spellcraft = this._getSpellcraftSkill();
      const maxMastery = gmSettings.maxRankMasteryMult ?? 3.0;
      const magicDiv = Math.max(50, gmSettings.magicSpeedDivisor ?? 300);
      const masteryMult = Math.min(maxMastery, 1.0 + ((spellcraft.rank || 0) / 60));
      const estRoll = Math.max(metrics.dc, spellcraft.mod + 100);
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
        disciplineKey: this.selectedDiscipline || "general",
        disciplineType: "magic",
        material: "base",
        isMasterwork: false,
        isRefining: false,
        isToolBlueprint: false,
        isWondrous: true,
        isWondrousCrossover: false,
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
        flavor: `🔧 <strong>${this.actor.name}</strong> works 1 hour repairing <em>${this.selectedRepairItem.name}</em> (DC ${rep.dc})`
      });

      const totalRoll = roll.total;
      const mos = totalRoll - rep.dc;

      if (mos >= 0) {
        const hpRestored = Math.max(1, Math.floor(totalRoll / 10));
        const curHp = this.selectedRepairItem.system?.hp?.value ?? 0;
        const maxHp = this.selectedRepairItem.system?.hp?.max ?? (curHp + 10);
        const newHp = Math.min(maxHp, curHp + hpRestored);

        const wasBroken = this.selectedRepairItem.system?.broken === true;
        const isStillBroken = newHp < Math.ceil(maxHp * 0.25);

        await this.selectedRepairItem.update({
          "system.hp.value": newHp,
          "system.broken": isStillBroken
        });

        if (wasBroken && !isStillBroken) {
          ui.notifications.info(`Integrity restored past 25% (${newHp}/${maxHp} HP)! The Broken condition has been removed.`);
        } else {
          ui.notifications.info(`Repair Successful! Restored +${hpRestored} HP (${newHp}/${maxHp} HP).`);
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
        return ui.notifications.warn(`⚒️ ${stationCheck.reason}`);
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

      const ingredientsInfo = this._calculateRequiredIngredients(this.selectedBaseItem, this.selectedMaterial, effectiveMw);
      if (!ingredientsInfo.allSatisfied) {
        return ui.notifications.error("You do not have all required ingredients in inventory!");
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

      if (gmSettings.deductCraftingGold && !isRefining) {
        const rawGpCost = Math.max(1, Math.round(targetGp * (isWondrousCross ? 0.5 : (1 / 3))));
        const gpCost = Math.max(1, Math.round(rawGpCost * (1 - (buffPre.goldDiscount || 0))));
        const paid = await this._deductActorGp(gpCost);
        if (!paid) {
          return ui.notifications.error(`Insufficient gold! Need ${formatGp(gpCost)} GP to begin crafting.`);
        }
      }

      let totalWeightAccumulator = (isRefining || isToolBp) ? (this.selectedBaseItem.weight || 2.0) : (this.selectedBaseItem.system?.weight?.value || 2.0);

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

      ui.notifications.info("Deducted materials and placed project item in inventory!");
      this.activeTab = "active";
      this.applyLimitBreak = false;
      this.render();
    });

    root.querySelector("#start-magic-project-btn")?.addEventListener("click", async () => {
      if (!this.selectedMagicItem) return;

      const magicStation = checkCraftingStationProximity(this.actor, "magic");
      if (!magicStation.allowed) {
        return ui.notifications.warn(`🔮 ${magicStation.reason}`);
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

      const magicPrereqs = this._checkMagicCraftPrerequisites();
      if (Number(this.magicEnhLevel) > magicPrereqs.maxAllowedBaseEnh || totalEqBonus > magicPrereqs.maxAllowedTotalTier) {
        return ui.notifications.error(`Cannot enchant Tier +${totalEqBonus}! Your ranks cap you at +${magicPrereqs.maxAllowedBaseEnh} Base Enh / Tier +${magicPrereqs.maxAllowedTotalTier} Total.`);
      }

      const requireTools = getSafeSetting("requireTradeTools", true) !== false;
      const reqMagicToolTier = this._getRequiredMagicToolTier(totalEqBonus);
      if (requireTools) {
        const mToolCheck = evaluateActorTradeTool(this.actor, "magic", reqMagicToolTier);
        if (mToolCheck.required && !mToolCheck.satisfied) {
          return ui.notifications.error(`Tier +${totalEqBonus} Enchanting requires: ${mToolCheck.requiredToolLabel}!`);
        }
      }

      const reagentsInfo = this._calculateMagicReagents(totalEqBonus, this.selectedMagicProperties, this.selectedMagicItem);
      if (!reagentsInfo.allSatisfied) {
        return ui.notifications.error("You do not have all required catalysts/residue in inventory!");
      }

      const gmSettings = getSafeSetting("workshopGmConfig", { failMode: "strikes", fixedStrikes: 3 });
      const magicBuffInfo = this._getActorBuffModifiers("magic");
      const baseMultCost = isArmorEnchant ? 500 : 1000;
      const oldTierPre = Math.max(0, Math.floor((this.selectedMagicItem.system?.enh || 0) / 10));
      const oldCostPre = Math.pow(oldTierPre, 2) * baseMultCost;
      const targetGp = Math.max(baseMultCost, (Math.pow(totalEqBonus, 2) * baseMultCost) - oldCostPre);

      if (gmSettings.deductCraftingGold) {
        const rawMagicGp = Math.max(1, Math.round(targetGp * 0.5));
        const magicGpCost = Math.max(1, Math.round(rawMagicGp * (1 - (magicBuffInfo.goldDiscount || 0))));
        const paid = await this._deductActorGp(magicGpCost);
        if (!paid) {
          return ui.notifications.error(`Insufficient gold! Need ${formatGp(magicGpCost)} GP (½ upgrade value) to begin enchanting.`);
        }
      }

      let totalWeightAccumulator = Number(this.selectedMagicItem.system?.weight?.value || 2.0);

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
        disciplineKey: this.selectedDiscipline || "general",
        disciplineType: "magic",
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

    const executeShiftRoll = async (proj) => {
      // Lock rolls to the project's original discipline & trade tool (prevents skill-swapping exploit & applies Masterwork/Runeforged tool bonuses)
      const currentDisc = this._resolveProjectDiscipline(proj);
      const tradeType = (proj.isMagic || (proj.isWondrous && !proj.isWondrousCrossover)) ? "magic" : (proj.disciplineType || currentDisc.type);
      const buffInfo = this._getActorBuffModifiers(tradeType);
      const gmConfig = getWorkshopGmConfig();

      const spellcraft = this._getSpellcraftSkill();
      const baseSkillMod = proj.isMagic
        ? Math.max(currentDisc.mod, spellcraft.mod)
        : (proj.isWondrous && !proj.isWondrousCrossover)
          ? (buffInfo.activeAbilities?.some(a => /master\s*craftsman/i.test(a)) ? Math.max(currentDisc.mod, spellcraft.mod) : spellcraft.mod)
          : currentDisc.mod;
      const totalMod = baseSkillMod + buffInfo.totalCheckMod;
      const roll = await new Roll("1d200 + @mod", { mod: totalMod }).evaluate();

      const flavorText = proj.isMagic
        ? `✨ <strong>${this.actor.name}</strong> channels arcane weave for 1 hour on <em>${proj.name}</em> (DC ${proj.dc})`
        : proj.isWondrous
          ? `🔮 <strong>${this.actor.name}</strong> crafts 1 hour on wondrous item <em>${proj.name}</em> (${proj.isWondrousCrossover ? currentDisc.label : "Spellcraft"}, DC ${proj.dc})`
          : `⚒️ <strong>${this.actor.name}</strong> works 1 hour on <em>${proj.name}</em> (${currentDisc.label}, DC ${proj.dc})`;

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
        // Unified Crafting Speed Engine across Magic, Wondrous & Mundane:
        // ((effectiveRoll * DC) / magicSpeedDivisor) * rankMastery * rush * buffSpeed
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
          modifierText: isNatBoon ? `+${gain.toFixed(1)} GP (🌟 ${eurekaMult}× Eureka Boon +1 Tier!)` : `+${gain.toFixed(1)} GP`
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

          backlashLogText = `💀 ${degreeLabel}! -${netDmg} HP (${curHp}/${maxHp}) | Strike (-${(shiftProgress * 0.15).toFixed(1)} GP)`;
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
    };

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
            window: { title: "🎉 Project Finished Early!", icon: "fas fa-check-circle" },
            content: `
              <div style="font-size:0.9em; padding:6px; line-height:1.4;">
                <p><strong>${proj.name}</strong> was completed on <strong>Day ${finishedDay}, Hour ${finishedHour}</strong>!</p>
                <p style="background:#e8f4fd; border:1px solid #b6e0fe; padding:6px; border-radius:4px; color:#1a365d;">
                  ⏱️ You have <strong>${daysLeft > 0 ? `${daysLeft} workdays and ` : ""}${hoursLeft} hours</strong> of downtime remaining from your shift.
                </p>
                <p>Would you like to claim this finished item right now and return to the workbench to start another project with your remaining time?</p>
              </div>
            `,
            buttons: [
              {
                action: "claimAndStart",
                label: "✨ Claim & Start New Project",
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

  async _claimProjectItem(idx) {
    const projects = this.actor.getFlag(MODULE_ID, "craftingProjects") || [];
    const proj = projects[idx];
    if (!proj) return;

    const projectItemDoc = this.actor.items.find(i => i.id === proj.projectItemId || i.flags?.[MODULE_ID]?.projectId === proj.id);
    if (projectItemDoc) {
      await projectItemDoc.delete();
    }

    // ── COMPLETION HANDLER: WANDS/STAVES, VENOMCRAFT, HEARTH MEALS, POTIONS, SCROLLS & ENHANCED ALCHEMY ──
    if (proj.isWandOrStaff || proj.isMasterVenom || proj.isHearthRecipe || proj.isBrewPotion || proj.isScribeScroll || proj.isEnhancedAlchemy) {
      const lockedDisc = this._resolveProjectDiscipline(proj);
      const tradeKind = proj.isScribeScroll ? "calligraphy" : proj.isWandOrStaff ? "carpentry" : proj.isMasterVenom ? "poison" : proj.isHearthRecipe ? "cooking" : "alchemy";
      const buffInfo = this._getActorBuffModifiers(tradeKind);
      const gmConfig = getWorkshopGmConfig();
      const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
      const scale = is10x ? 10 : 1;
      const totalMod = lockedDisc.mod + buffInfo.totalCheckMod;
      const shifts = proj.shiftsLogged || [];
      const facetBreakdown = [];

      const rollFacet = async (label) => {
        const r = await new Roll("1d200 + @mod", { mod: totalMod }).evaluate();
        const dieRes = r.terms[0]?.results?.[0]?.result ?? (r.total - totalMod);
        const mos = r.total - proj.dc;
        const isNatBoon = gmConfig.flawBoonEnabled && dieRes >= (buffInfo.boonThreshold || 191);
        const isNatFlaw = gmConfig.flawBoonEnabled && dieRes <= 10;
        let tier = mos >= 0
          ? Math.min(4, Math.max(1, Math.ceil((mos + 1) / (gmConfig.successStepMos || 50))))
          : Math.max(-4, -Math.ceil(Math.abs(mos) / (gmConfig.failureStepMof || 40)));
        if (isNatBoon) tier = Math.min(4, Math.max(1, tier) + 1);
        if (isNatFlaw) tier = Math.max(-4, Math.min(-1, tier) - 1);
        if (shifts.length > 0) {
          const avgShift = shifts.reduce((a, s) => a + (Number.isFinite(s.shiftTier) ? s.shiftTier : 1), 0) / shifts.length;
          tier = Math.round((tier * 0.65) + (avgShift * 0.35));
          if (tier === 0) tier = mos >= 0 ? 1 : -1;
        }
        if (buffInfo.tierBias) {
          tier = Math.max(-4, Math.min(4, tier + Number(buffInfo.tierBias)));
        }
        facetBreakdown.push({ label, dieRes, total: r.total, tier, isNatBoon, isNatFlaw });
        return { tier, dieRes, total: r.total, isNatBoon, isNatFlaw };
      };

      let createdItemData = null;
      let headline = "";
      let summaryBullets = [];
      let cardAccent = proj.isScribeScroll ? "#e6b85c" : proj.isWandOrStaff ? "#9b59b6" : proj.isMasterVenom ? "#8e44ad" : proj.isHearthRecipe ? "#e67e22" : "#2ecc71";

      if (proj.isWandOrStaff) {
        const clEval = await rollFacet("Core Resonance (Eff. CL)");
        const dcEval = await rollFacet("Focus Alignment (Save DC)");
        const chEval = await rollFacet("Charge Capacity");
        const coreObj = WAND_CORE_MATERIALS[proj.wandCore || "ash"] || WAND_CORE_MATERIALS.ash;
        const crystalObj = WAND_FOCUS_CRYSTALS[proj.wandCrystal || "quartz"] || WAND_FOCUS_CRYSTALS.quartz;
        const clVariance = clEval.tier >= 3 ? 2 : clEval.tier >= 1 ? 1 : clEval.tier <= -3 ? -1 : 0;
        const saveDcDelta10x = Math.max(-10, Math.min(20, dcEval.tier * 10));
        const bonusCharges = chEval.tier >= 3 ? (proj.wandForm === "staff" ? 2 : 5) : chEval.tier <= -3 ? (proj.wandForm === "staff" ? -1 : -5) : 0;

        createdItemData = buildWandOrStaffItemData(proj.baseItemData, {
          form: proj.wandForm || "wand",
          cl: proj.spellCl || 1,
          spellLevel: proj.spellLevel || 1,
          charges: proj.wandCharges || 50,
          core: coreObj,
          crystal: crystalObj,
          targetGp: proj.targetGp,
          saveDcDelta10x,
          clVariance,
          bonusCharges,
          is10x
        });
        headline = `🪄 ${createdItemData.name} (${createdItemData.system.uses.value} Charges)`;
        summaryBullets = [
          `<strong>Effective CL:</strong> ${createdItemData.system.cl} (${clVariance >= 0 ? `+${clVariance}` : clVariance} variance)`,
          `<strong>Focus Alignment Save DC:</strong> ${saveDcDelta10x >= 0 ? `+${Math.round(saveDcDelta10x / (is10x ? 1 : 10))}` : Math.round(saveDcDelta10x / (is10x ? 1 : 10))}`,
          `<strong>Charges:</strong> ${createdItemData.system.uses.value} (${bonusCharges >= 0 ? `+${bonusCharges}` : bonusCharges} variance)`
        ];
      } else if (proj.isMasterVenom) {
        const dcEval = await rollFacet("Venom Save DC");
        const virEval = await rollFacet("Toxicity & Virulence");
        const yieldEval = await rollFacet("Batch Yield");
        const vTier = VENOMCRAFT_TIERS[proj.venomTier || "standard"] || VENOMCRAFT_TIERS.standard;
        const vDel = VENOM_DELIVERY_MODS[proj.venomDelivery || "default"] || VENOM_DELIVERY_MODS.default;
        const bonusQty = ((gmConfig.enableAlchemyBatchYield !== false && yieldEval.tier >= 3) ? 1 : 0) + Math.max(0, Number(buffInfo.batchYieldBonus || 0));
        const saveDcShift = Math.round(((vTier.saveDcBonus10x || 0) + (dcEval.tier * 10)) / (is10x ? 1 : 10));

        createdItemData = foundry.utils.deepClone(proj.baseItemData);
        const delTag = vDel.tag ? ` [${vDel.tag}]` : "";
        createdItemData.name = `${vTier.prefix}${this._cleanBaseItemName(createdItemData.name)}${delTag}`.trim();
        createdItemData.system = createdItemData.system || {};
        createdItemData.system.quantity = 1 + bonusQty;
        createdItemData.system.identified = true;
        if (createdItemData.system.price && typeof createdItemData.system.price === "object") {
          createdItemData.system.price.base = Math.round(proj.targetGp);
          createdItemData.system.price.unit = "gp";
        } else {
          createdItemData.system.price = Math.round(proj.targetGp);
        }
        const acts = getActionsList(createdItemData.system.actions);
        for (const act of acts) {
          if (act.save?.dc !== undefined && saveDcShift !== 0) {
            const cur = Number(act.save.dc);
            if (Number.isFinite(cur) && cur > 0) act.save.dc = String(cur + saveDcShift);
          }
        }
        const vNotes = `
          <hr/>
          <h3>☠️ Master Venomcraft Formulation (${vTier.shortLabel})</h3>
          <ul>
            <li><strong>Save DC Modifier:</strong> ${saveDcShift >= 0 ? `+${saveDcShift}` : saveDcShift} · <strong>Virulence:</strong> Tier ${virEval.tier >= 0 ? `+${virEval.tier}` : virEval.tier}</li>
            <li><strong>Tier Effect:</strong> ${vTier.summary}</li>
            ${vDel.tag ? `<li><strong>💉 ${vDel.tag}:</strong> ${vDel.effect}</li>` : ""}
            ${bonusQty ? "<li><strong>🌟 Rich Extraction:</strong> Yielded +1 Bonus Dose!</li>" : ""}
          </ul>
        `;
        createdItemData.system.description = createdItemData.system.description || {};
        createdItemData.system.description.value = `${createdItemData.system.description.value || ""}${vNotes}`;
        headline = `☠️ ${createdItemData.name}${bonusQty ? ` (×${1 + bonusQty} Doses!)` : ""}`;
        summaryBullets = [
          `<strong>Venomcraft Tier:</strong> ${vTier.shortLabel}${vDel.tag ? ` · ${vDel.tag}` : ""}`,
          `<strong>Save DC Shift:</strong> ${saveDcShift >= 0 ? `+${saveDcShift}` : saveDcShift} · <strong>Virulence:</strong> Tier ${virEval.tier >= 0 ? `+${virEval.tier}` : virEval.tier}`,
          `<strong>Batch Yield:</strong> ${1 + bonusQty} dose${1 + bonusQty > 1 ? "s" : ""}`
        ];
      } else if (proj.isHearthRecipe) {
        const flavorEval = await rollFacet("Flavor & Sustenance");
        const yieldEval = await rollFacet("Portion Yield");
        const bp = proj.baseItemData || {};
        const bonusPortion = yieldEval.tier >= 3 ? 1 : 0;
        const qWord = flavorEval.tier >= 3 ? "Masterwork " : flavorEval.tier <= -2 ? "Charred " : "";
        createdItemData = {
          name: `${qWord}${String(bp.name || proj.name).replace(/^🍲\s*/, "")}`,
          type: "consumable",
          img: bp.img || "icons/svg/item-bag.svg",
          system: {
            subType: "food",
            quantity: 1 + bonusPortion,
            price: { base: Math.round(bp.targetPrice || proj.targetGp || 15), unit: "gp" },
            weight: { value: Number(bp.weight || 1) },
            identified: true,
            description: { value: `<p><strong>🍲 Hearth Buff Meal (${qWord.trim() || "Hearty"} Quality):</strong> ${bp.hearthDesc || ""}</p>` }
          }
        };
        headline = `🍲 ${createdItemData.name}${bonusPortion ? " (×2 Portions!)" : ""}`;
        summaryBullets = [
          `<strong>Culinary Quality:</strong> Tier ${flavorEval.tier >= 0 ? `+${flavorEval.tier}` : flavorEval.tier}`,
          `<strong>Portions:</strong> ${1 + bonusPortion}`
        ];
      } else if (proj.isBrewPotion) {
        const potEval = await rollFacet("Potency & Healing");
        const dcEval = await rollFacet("Save DC & Concentration");
        const yieldEval = await rollFacet("Batch Yield & Stability");
        const tierObj = ALCHEMY_POTENCY_TIERS[proj.alchemyTier || "standard"] || ALCHEMY_POTENCY_TIERS.standard;
        const infObjs = (proj.alchemyInfusions || []).map(k => ALCHEMY_INFUSIONS[k]).filter(Boolean);
        const bonusQty = ((gmConfig.enableAlchemyBatchYield !== false && yieldEval.tier >= 3) ? 1 : 0) + Math.max(0, Number(buffInfo.batchYieldBonus || 0));
        const saveDcDelta10x = Math.max(-20, Math.min(30, dcEval.tier * 10));
        const potencyFlatBonus = Math.round(potEval.tier * (is10x ? 5 : 1));
        const qualityNote = yieldEval.tier <= -3 ? "Unstable / Diluted Batch (shorter shelf life)." : bonusQty ? "🌟 Rich Distillation yielded +1 Bonus Dose!" : "Cleanly distilled.";

        createdItemData = buildSpellConsumableItemData(proj.baseItemData, {
          mode: "potion",
          cl: proj.spellCl || 1,
          spellLevel: proj.spellLevel || 1,
          tradition: "alchemical",
          tierObj,
          modTags: infObjs.map(i => i.tag),
          modEffects: infObjs.map(i => `<strong>${i.tag}:</strong> ${i.effect}`),
          targetGp: proj.targetGp,
          saveDcDelta10x,
          potencyFlatBonus,
          quantity: 1 + bonusQty,
          is10x,
          craftSummaryHtml: `<div><em>${qualityNote}</em></div>`
        });
        headline = `⚗️ ${createdItemData.name}${bonusQty ? ` (×${1 + bonusQty} Batch!)` : ""}`;
        summaryBullets = [
          `<strong>Potency:</strong> Tier ${potEval.tier >= 0 ? `+${potEval.tier}` : potEval.tier} (${potencyFlatBonus >= 0 ? `+${potencyFlatBonus}` : potencyFlatBonus} flat potency)`,
          `<strong>Save DC Shift:</strong> ${saveDcDelta10x >= 0 ? `+${Math.round(saveDcDelta10x / (is10x ? 1 : 10))}` : Math.round(saveDcDelta10x / (is10x ? 1 : 10))}`,
          `<strong>Batch Yield:</strong> ${1 + bonusQty} dose${1 + bonusQty > 1 ? "s" : ""} — ${qualityNote}`
        ];
      } else if (proj.isScribeScroll) {
        const dcEval = await rollFacet("Ink Resonance (Save DC)");
        const clEval = await rollFacet("Weave Precision (Eff. CL)");
        const flEval = await rollFacet("Flourish & Vellum Efficiency");
        const tierObj = CALLIGRAPHY_SCROLL_TIERS[proj.scrollTier || "standard"] || CALLIGRAPHY_SCROLL_TIERS.standard;
        const flObjs = (proj.scrollFlourishes || []).map(k => CALLIGRAPHY_FLOURISHES[k]).filter(Boolean);
        const hasTwin = (proj.scrollFlourishes || []).includes("twin_scribe");
        const bonusCharge = flEval.tier >= 3 ? 1 : 0;
        const totalUses = (hasTwin ? 2 : 1) + bonusCharge;
        const saveDcDelta10x = Math.max(-10, Math.min(20, dcEval.tier * 10));
        const clVariance = clEval.tier >= 3 ? 2 : clEval.tier >= 1 ? 1 : clEval.tier <= -3 ? -1 : 0;
        const effNote = bonusCharge ? "🌟 Masterful Calligraphy inscribed +1 Bonus Charge!" : "Cleanly inscribed on prepared vellum.";

        createdItemData = buildSpellConsumableItemData(proj.baseItemData, {
          mode: "scroll",
          cl: proj.spellCl || 1,
          spellLevel: proj.spellLevel || 1,
          tradition: proj.scrollTradition || "arcane",
          tierObj,
          modTags: flObjs.map(f => f.tag),
          modEffects: flObjs.map(f => `<strong>${f.tag}:</strong> ${f.effect}`),
          targetGp: proj.targetGp,
          saveDcDelta10x,
          clVariance,
          quantity: 1,
          usesOverride: totalUses,
          is10x,
          craftSummaryHtml: `<div><em>${effNote}</em></div>`
        });
        headline = `📜 ${createdItemData.name}${totalUses > 1 ? ` (${totalUses} Charges)` : ""}`;
        summaryBullets = [
          `<strong>Effective CL:</strong> ${Math.max(1, (proj.spellCl || 1) + clVariance)} (${clVariance >= 0 ? `+${clVariance}` : clVariance} variance)`,
          `<strong>Ink Resonance Save DC:</strong> ${saveDcDelta10x >= 0 ? `+${Math.round(saveDcDelta10x / (is10x ? 1 : 10))}` : Math.round(saveDcDelta10x / (is10x ? 1 : 10))}`,
          `<strong>Scroll Charges:</strong> ${totalUses} — ${effNote}`
        ];
      } else {
        // Enhanced / Standard / Arcane-Infused Alchemical Item from Recipe Bench!
        const potEval = await rollFacet("Alchemical Potency");
        const dcEval = await rollFacet("Save DC & Reactivity");
        const yieldEval = await rollFacet("Batch Yield & Stability");
        const tierObj = ALCHEMY_POTENCY_TIERS[proj.alchemyTier || "standard"] || ALCHEMY_POTENCY_TIERS.standard;
        const infObjs = (proj.alchemyInfusions || []).map(k => ALCHEMY_INFUSIONS[k]).filter(Boolean);
        const bonusQty = ((gmConfig.enableAlchemyBatchYield !== false && yieldEval.tier >= 3) ? 1 : 0) + Math.max(0, Number(buffInfo.batchYieldBonus || 0));
        const extraDice = (tierObj.extraDice || 0) + (potEval.tier >= 4 ? 1 : 0);
        const flatPotBonus = Math.round((potEval.tier * (is10x ? 5 : 1)) + (tierObj.splashBonus10x ? Math.round(tierObj.splashBonus10x / (is10x ? 1 : 10)) : 0));
        const saveDcShift = Math.round(((tierObj.saveDcBonus10x || 0) + (dcEval.tier * 10)) / (is10x ? 1 : 10));

        createdItemData = foundry.utils.deepClone(proj.baseItemData);
        const infTagStr = infObjs.length ? ` [${infObjs.map(i => i.tag).join(", ")}]` : "";
        const qPrefix = tierObj.prefix || (potEval.tier >= 3 ? "Potent " : potEval.tier <= -2 ? "Diluted " : "");
        createdItemData.name = `${qPrefix}${this._cleanBaseItemName(createdItemData.name)}${infTagStr}`.trim();
        createdItemData.system = createdItemData.system || {};
        createdItemData.system.quantity = 1 + bonusQty;
        createdItemData.system.identified = true;
        if (createdItemData.system.price && typeof createdItemData.system.price === "object") {
          createdItemData.system.price.base = Math.round(proj.targetGp);
          createdItemData.system.price.unit = "gp";
        } else {
          createdItemData.system.price = Math.round(proj.targetGp);
        }

        const acts = getActionsList(createdItemData.system.actions);
        for (const act of acts) {
          if (Array.isArray(act.damage?.parts)) {
            for (const part of act.damage.parts) {
              if (typeof part === "object" && part.formula) {
                part.formula = scaleAlchemicalDiceFormula(part.formula, { extraDice, flatBonus: flatPotBonus });
              }
            }
          }
          if (act.save?.dc !== undefined && saveDcShift !== 0) {
            const cur = Number(act.save.dc);
            if (Number.isFinite(cur) && cur > 0) act.save.dc = String(cur + saveDcShift);
          }
        }

        const alchNotes = `
          <hr/>
          <h3>⚗️ Master Alchemy Formulation (${tierObj.shortLabel})</h3>
          <ul>
            <li><strong>Potency Scaling:</strong> ${extraDice > 0 ? `+${extraDice} damage/effect dice` : "Base dice"}, ${flatPotBonus >= 0 ? `+${flatPotBonus}` : flatPotBonus} flat potency/splash.</li>
            <li><strong>Save DC Modifier:</strong> ${saveDcShift >= 0 ? `+${saveDcShift}` : saveDcShift} · <strong>Duration:</strong> ${tierObj.durationMult}×</li>
            ${infObjs.map(i => `<li><strong>✨ ${i.tag} Infusion:</strong> ${i.effect}</li>`).join("")}
            ${bonusQty ? "<li><strong>🌟 Batch Bonus:</strong> Yielded +1 extra flask/dose!</li>" : ""}
          </ul>
        `;
        createdItemData.system.description = createdItemData.system.description || {};
        createdItemData.system.description.value = `${createdItemData.system.description.value || ""}${alchNotes}`;
        createdItemData.flags = createdItemData.flags || {};
        createdItemData.flags[MODULE_ID] = { ...(createdItemData.flags[MODULE_ID] || {}), alchemyTier: tierObj.id, alchemyInfusions: proj.alchemyInfusions || [], is10xScaled: is10x };

        headline = `⚗️ ${createdItemData.name}${bonusQty ? ` (×${1 + bonusQty} Batch!)` : ""}`;
        summaryBullets = [
          `<strong>Alchemical Tier:</strong> ${tierObj.shortLabel}${extraDice ? ` (+${extraDice} dice)` : ""}`,
          `<strong>Potency / Save DC:</strong> ${flatPotBonus >= 0 ? `+${flatPotBonus}` : flatPotBonus} potency · ${saveDcShift >= 0 ? `+${saveDcShift}` : saveDcShift} Save DC`,
          `<strong>Batch Yield:</strong> ${1 + bonusQty} flask${1 + bonusQty > 1 ? "s" : ""}`
        ];
      }

      createdItemData.flags = createdItemData.flags || {};
      const avgAlchemyTier = facetBreakdown.length > 0
        ? Math.round(facetBreakdown.reduce((a, f) => a + f.tier, 0) / facetBreakdown.length)
        : 0;
      createdItemData.flags[MODULE_ID] = {
        ...(createdItemData.flags[MODULE_ID] || {}),
        varianceProfile: buildVarianceProfile({
          source: proj.isScribeScroll ? `Scribed by ${this.actor.name}` : proj.isWandOrStaff ? `Carved by ${this.actor.name}` : proj.isMasterVenom ? `Distilled by ${this.actor.name}` : `Brewed by ${this.actor.name}`,
          overallTier: avgAlchemyTier,
          facets: facetBreakdown.map(fr => ({
            label: fr.label,
            value: `Tier ${fr.tier >= 0 ? `+${fr.tier}` : fr.tier}`,
            tier: fr.tier
          }))
        })
      };

      await this.actor.createEmbeddedDocuments("Item", [createdItemData]);
      projects.splice(idx, 1);
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);

      const rollsHtml = facetBreakdown.map(fr => `
        <div style="display:flex; justify-content:space-between; border-bottom:1px dashed #eceff4; padding:1px 0;">
          <span><strong>${fr.label}</strong>${fr.isNatBoon ? " 🌟" : fr.isNatFlaw ? " 💀" : ""}</span>
          <span><code style="background:#f1f2f6; padding:1px 4px; border-radius:3px;">d200(${fr.dieRes}) + ${totalMod} = ${fr.total}</code> <strong style="color:${fr.tier < 0 ? "#c0392b" : "#27ae60"};">Tier ${fr.tier >= 0 ? `+${fr.tier}` : fr.tier}</strong></span>
        </div>
      `).join("");

      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        content: `
          <div class="aeris-craft-completion-card" style="border:1px solid ${cardAccent}; border-radius:6px; overflow:hidden; background:#fff; font-family:var(--font-primary); box-shadow:0 2px 6px rgba(0,0,0,0.15);">
            <div style="background:linear-gradient(135deg, #2f3542, #1e272e); color:#fff; padding:8px 10px; display:flex; align-items:center; gap:8px;">
              <img src="${createdItemData.img || "icons/svg/acid.svg"}" width="32" height="32" style="border-radius:4px;" />
              <div>
                <strong style="font-size:1.05em; display:block;">${headline}</strong>
                <span style="font-size:0.75em; color:#dfe4ea;">${proj.isScribeScroll ? "Calligraphy Scroll Scribing" : "Master Alchemy Crafting"} by ${this.actor.name}</span>
              </div>
            </div>
            <div style="padding:8px 10px; font-size:0.82em; color:#2f3542;">
              <ul style="margin:0 0 6px 16px; padding:0;">${summaryBullets.map(b => `<li>${b}</li>`).join("")}</ul>
              <div style="border:1px solid #d1d8e0; border-radius:4px; padding:4px 6px; font-size:0.9em;">
                <div style="font-weight:700; margin-bottom:2px;">🎲 Independent Roll Variance (vs DC ${proj.dc})</div>
                ${rollsHtml}
              </div>
            </div>
          </div>
        `
      });

      ui.notifications.info(`Completed: ${headline}`);
      this.render();
      return;
    }

    if (proj.isCustomRecipe) {
      const bp = proj.baseItemData || {};
      const cleanName = String(bp.name || proj.name || "Crafted Item").replace(/^📖\s*/, "").trim();
      const createdCustom = {
        name: cleanName,
        type: bp.itemType || bp.type || "loot",
        img: bp.img || "icons/svg/item-bag.svg",
        system: {
          subType: bp.subType || "gear",
          quantity: 1,
          price: { base: Number(bp.basePrice || bp.targetPrice || proj.targetGp || 10), unit: "gp" },
          weight: { value: Number(bp.weight || 1) },
          identified: true,
          description: { value: `<p>${bp.description || `Custom artisan creation crafted by ${this.actor.name}.`}</p>` }
        }
      };
      await this.actor.createEmbeddedDocuments("Item", [createdCustom]);
      projects.splice(idx, 1);
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        content: `<div class="pf1 chat-card" style="padding:8px;"><strong>📖 Custom Recipe Completed:</strong> ${this.actor.name} finished crafting <strong>${cleanName}</strong> (${formatGp(createdCustom.system.price.base)} GP)!</div>`
      });
      ui.notifications.info(`Completed custom recipe: ${cleanName}!`);
      this.render();
      return;
    }

    if (proj.isRefining) {
      const refinedItem = {
        name: proj.baseItemData.name.replace("⚙️ ", "").replace(" (Refining)", ""),
        type: "loot",
        img: proj.baseItemData.img,
        system: { quantity: 1, price: proj.baseItemData.targetPrice || 50, weight: { value: proj.baseItemData.weight || 2.0 } }
      };
      await this.actor.createEmbeddedDocuments("Item", [refinedItem]);
      projects.splice(idx, 1);
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);

      const refineCardHtml = `
        <div style="border:1px solid #747d8c; border-radius:6px; overflow:hidden; background:#fff; font-family:var(--font-primary); box-shadow:0 2px 5px rgba(0,0,0,0.15);">
          <div style="background:linear-gradient(135deg, #2f3542, #1e272e); color:#fff; padding:6px 10px; display:flex; align-items:center; gap:8px;">
            <img src="${refinedItem.img}" width="28" height="28" style="border-radius:3px;" />
            <div>
              <strong style="font-size:1.05em; display:block;">${refinedItem.name}</strong>
              <span style="font-size:0.75em; color:#bdc3c7;">Artisan Material Refining Complete</span>
            </div>
          </div>
          <div style="padding:8px; font-size:0.85em; color:#333;">
            <p style="margin:0 0 4px 0;"><strong>${this.actor.name}</strong> has successfully treated and refined raw stock into high-grade material.</p>
            <div style="background:#f1f2f6; padding:4px 8px; border-radius:4px; font-size:0.8em; display:flex; justify-content:space-between;">
              <span><strong>Appraised Value:</strong> ${getItemPrice(refinedItem)} GP</span>
              <span><strong>Weight:</strong> ${refinedItem.system.weight.value} lbs</span>
            </div>
          </div>
        </div>
      `;
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        content: refineCardHtml
      });

      ui.notifications.info(`Successfully refined ${refinedItem.name}!`);
      this.render();
      return;
    }

    if (proj.isToolBlueprint) {
      const lockedDisc = this._resolveProjectDiscipline(proj);
      const buffInfo = this._getActorBuffModifiers(proj.disciplineType || lockedDisc.type);
      const gmConfig = getSafeSetting("workshopGmConfig", { flawBoonEnabled: true, successStepMos: 50, failureStepMof: 40 });
      const totalMod = lockedDisc.mod + buffInfo.totalCheckMod;
      const shifts = proj.shiftsLogged || [];

      const inspectRoll = await new Roll("1d200 + @mod", { mod: totalMod }).evaluate();
      const dieRes = inspectRoll.terms[0]?.results?.[0]?.result ?? (inspectRoll.total - totalMod);
      const mos = inspectRoll.total - proj.dc;
      const isNatBoon = gmConfig.flawBoonEnabled && dieRes >= (buffInfo.boonThreshold || 191);
      const isNatFlaw = gmConfig.flawBoonEnabled && dieRes <= 10;
      let rollTier = mos >= 0
        ? Math.min(4, Math.max(1, Math.ceil((mos + 1) / (gmConfig.successStepMos || 50))))
        : Math.max(-4, -Math.ceil(Math.abs(mos) / (gmConfig.failureStepMof || 40)));
      if (isNatBoon) rollTier = Math.min(4, Math.max(1, rollTier) + 1);
      if (isNatFlaw) rollTier = Math.max(-4, Math.min(-1, rollTier) - 1);

      const shiftAvg = shifts.length > 0
        ? shifts.reduce((a, s) => a + (Number.isFinite(s.shiftTier) ? s.shiftTier : 1), 0) / shifts.length
        : rollTier;
      let finalTier = Math.round((rollTier * 0.65) + (shiftAvg * 0.35));
      if (finalTier === 0) finalTier = rollTier >= 0 ? 1 : -1;

      const bp = proj.baseItemData;
      const tradeKey = bp.toolTradeKey || proj.disciplineType || "general";
      let achievedTier = bp.toolTier || "standard";
      let outcomeNote = "Crafted cleanly to full workshop specifications.";

      if (achievedTier === "magic" && finalTier <= -2) {
        achievedTier = "masterwork";
        outcomeNote = "Rough arcane calibration prevented Runeforged resonance — finished as a Masterwork tool instead.";
      } else if (achievedTier === "masterwork" && finalTier <= -2) {
        achievedTier = "standard";
        outcomeNote = "Rough craftsmanship prevented true Masterwork precision — finished as a Standard tool instead.";
      } else if (achievedTier === "standard" && finalTier >= 4) {
        achievedTier = "masterwork";
        outcomeNote = "🌟 Exceptional craftsmanship elevated this tool to genuine Masterwork (+20) quality!";
      }

      const baseToolLabel = String(bp.toolDisplayName || proj.name).replace(/^(Masterwork|Runeforged)\s+/i, "");
      const finalToolName = achievedTier === "magic"
        ? `Runeforged ${baseToolLabel}`
        : achievedTier === "masterwork"
          ? `Masterwork ${baseToolLabel}`
          : baseToolLabel;
      const tierDesc = achievedTier === "magic"
        ? "Magical Runeforged (+50 check bonus, 1.25× crafting speed)"
        : achievedTier === "masterwork"
          ? "Masterwork (+20 check bonus, unlocks Masterwork crafting)"
          : "Standard (unlocks trade crafting)";

      const createdTool = {
        name: finalToolName,
        type: "loot",
        img: bp.img || "icons/tools/smithing/hammer-sledge-steel-grey.webp",
        system: {
          subType: "gear",
          quantity: 1,
          masterwork: achievedTier !== "standard",
          price: { base: bp.targetPrice || 25, unit: "gp" },
          weight: { value: bp.weight || 4 },
          identified: true,
          description: {
            value: `<p>${bp.toolDesc || ""}</p><p><strong>Workshop Tier:</strong> ${tierDesc}.</p><p><em>${outcomeNote}</em></p>`
          }
        },
        flags: {
          [MODULE_ID]: {
            artisanTrade: tradeKey,
            toolTier: achievedTier,
            is10xScaled: true,
            disable10xSheet: true,
            disable10xCard: true
          }
        }
      };

      await this.actor.createEmbeddedDocuments("Item", [createdTool]);
      projects.splice(idx, 1);
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);

      const toolCardHtml = `
        <div class="aeris-craft-completion-card" style="border:1px solid #747d8c; border-radius:6px; overflow:hidden; background:#fff; font-family:var(--font-primary); box-shadow:0 2px 5px rgba(0,0,0,0.15);">
          <div style="background:linear-gradient(135deg, #2f3542, #1e272e); color:#fff; padding:8px 10px; display:flex; align-items:center; gap:8px;">
            <img src="${createdTool.img}" width="30" height="30" style="border-radius:4px;" />
            <div>
              <strong style="font-size:1.05em; display:block;">🔧 ${createdTool.name}</strong>
              <span style="font-size:0.75em; color:#dfe4ea;">Artisan Tool Forging Complete by ${this.actor.name}</span>
            </div>
          </div>
          <div style="padding:8px 10px; font-size:0.82em; color:#2f3542;">
            <div style="background:#f1f2f6; padding:6px; border-radius:4px; margin-bottom:6px;">
              <div><strong>Tool Tier:</strong> <span style="color:${finalTier < 0 ? "#c0392b" : "#27ae60"}; font-weight:700;">${tierDesc}</span></div>
              <div><strong>Inspection Roll:</strong> <code>1d200(${dieRes}) + ${totalMod} = ${inspectRoll.total}</code> vs DC ${proj.dc} (Tier ${finalTier >= 0 ? `+${finalTier}` : finalTier})${isNatBoon ? " 🌟" : isNatFlaw ? " 💀" : ""}</div>
            </div>
            <p style="margin:0; font-size:0.9em; color:#495057;">${outcomeNote}</p>
          </div>
        </div>
      `;
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        content: toolCardHtml
      });

      ui.notifications.info(`Completed crafting tool: ${createdTool.name}!`);
      this.render();
      return;
    }

    const itemData = foundry.utils.deepClone(proj.baseItemData);
    const isWeapon = itemData.type === "weapon";
    const isArmor = itemData.type === "armor" || itemData.system?.armor !== undefined;
    const mat = SPECIAL_MATERIALS[proj.material] || SPECIAL_MATERIALS.base;
    const actionsList = getActionsList(itemData.system?.actions);

    const tagsList = [];
    const identifiedTraits = [];
    const facetRollBreakdown = [];

    const lockedDisc = this._resolveProjectDiscipline(proj);
    const tradeType = (proj.isMagic || (proj.isWondrous && !proj.isWondrousCrossover)) ? "magic" : (proj.disciplineType || lockedDisc.type);
    const buffInfo = this._getActorBuffModifiers(tradeType);
    const spellcraft = this._getSpellcraftSkill();
    const facetMod = (proj.isMagic
      ? Math.max(lockedDisc.mod, spellcraft.mod)
      : (proj.isWondrous && !proj.isWondrousCrossover)
        ? (buffInfo.activeAbilities?.some(a => /master\s*craftsman/i.test(a)) ? Math.max(lockedDisc.mod, spellcraft.mod) : spellcraft.mod)
        : lockedDisc.mod) + buffInfo.totalCheckMod;
    const gmConfig = getWorkshopGmConfig();
    const maxTierCap = proj.limitBreakApplied ? 5 : 4;
    const minTierCap = proj.limitBreakApplied ? -5 : -4;
    const tierStepMult = proj.limitBreakApplied ? 0.07 : 0.0625;
    const independentFacetsOn = gmConfig.enableIndependentFacets !== false;
    const cfgOwnWeight = Math.min(0.95, Math.max(0.1, Number(gmConfig.facetOwnRollWeight ?? 65) / 100));

    // Partition logged work shifts into 3 phases to anchor the corresponding stat groups.
    // IMPORTANT: Even when a fast craft completes in 1–2 shifts (e.g., cheap weapon/aklys),
    // generate real independent pseudo-phase rolls using the crafter's stats so EVERY stage varies honestly!
    const shifts = proj.shiftsLogged || [];
    const totalShifts = shifts.length;
    const rollPseudoPhase = async (phaseLabel) => {
      const pr = await new Roll("1d200 + @mod", { mod: facetMod }).evaluate();
      const dieRes = pr.terms[0]?.results?.[0]?.result ?? (pr.total - facetMod);
      const mos = pr.total - proj.dc;
      const isNatBoon = gmConfig.flawBoonEnabled && dieRes >= (buffInfo.boonThreshold || 191);
      const isNatFlaw = gmConfig.flawBoonEnabled && dieRes <= 10;
      const sStep = gmConfig.successStepMos || 50;
      const fStep = gmConfig.failureStepMof || 40;
      let shiftTier = mos >= 0
        ? Math.min(maxTierCap, Math.max(1, Math.ceil((mos + 1) / sStep)))
        : Math.max(minTierCap, -Math.ceil(Math.abs(mos) / fStep));
      if (isNatBoon) shiftTier = Math.min(maxTierCap, Math.max(1, shiftTier) + 1);
      if (isNatFlaw) shiftTier = Math.max(minTierCap, Math.min(-1, shiftTier) - 1);
      return { phaseLabel, roll: pr.total, dieRes, mos, shiftTier, isNatBoon, isNatFlaw, isPseudo: true };
    };

    let phase1 = [];
    let phase2 = [];
    let phase3 = [];
    if (totalShifts >= 3) {
      const cut1 = Math.floor(totalShifts / 3);
      const cut2 = Math.floor((totalShifts * 2) / 3);
      phase1 = shifts.slice(0, cut1);
      phase2 = shifts.slice(cut1, cut2);
      phase3 = shifts.slice(cut2);
    } else if (totalShifts === 2) {
      phase1 = [shifts[0]];
      phase2 = [await rollPseudoPhase("Auto-Stage 2: Shaping & Geometry")];
      phase3 = [shifts[1]];
    } else if (totalShifts === 1) {
      phase1 = [await rollPseudoPhase("Auto-Stage 1: Material Prep")];
      phase2 = [await rollPseudoPhase("Auto-Stage 2: Shaping & Balance")];
      phase3 = [shifts[0]];
    } else {
      phase1 = [await rollPseudoPhase("Auto-Stage 1: Material Prep")];
      phase2 = [await rollPseudoPhase("Auto-Stage 2: Shaping & Balance")];
      phase3 = [await rollPseudoPhase("Auto-Stage 3: Finishing & Honing")];
    }

    const getPhaseAvgTier = (phaseArr) => {
      if (!phaseArr || phaseArr.length === 0) return null;
      return phaseArr.reduce((acc, s) => {
        if (Number.isFinite(s.shiftTier)) return acc + s.shiftTier;
        return acc + (s.mos >= 0 ? Math.max(1, Math.ceil((s.mos + 1) / (gmConfig.successStepMos || 50))) : -Math.max(1, Math.ceil(Math.abs(s.mos) / (gmConfig.failureStepMof || 40))));
      }, 0) / phaseArr.length;
    };

    // Roll an honest, independent 1d200 + mod check for each stat facet (kept inside the single completion card!).
    // Respects GM toggle `enableIndependentFacets` and blend weight `facetOwnRollWeight`.
    const rollIndependentFacet = async (label, phaseArr) => {
      const phaseAvg = getPhaseAvgTier(phaseArr);
      if (!independentFacetsOn && phaseAvg !== null) {
        let tier = Math.round(phaseAvg) + Number(buffInfo.tierBias || 0);
        if (tier === 0) tier = phaseAvg >= 0 ? 1 : -1;
        tier = Math.max(minTierCap, Math.min(maxTierCap, tier));
        const p0 = phaseArr[0];
        facetRollBreakdown.push({
          label: `${label}${p0?.isPseudo ? " (Auto-Stage)" : ""}`,
          dieRes: p0?.dieRes ?? 0,
          total: p0?.roll ?? 0,
          mos: p0?.mos ?? 0,
          tier,
          isNatBoon: Boolean(p0?.isNatBoon),
          isNatFlaw: Boolean(p0?.isNatFlaw)
        });
        return { mult: 1.0 + (tier * tierStepMult), tier, isNatBoon: Boolean(p0?.isNatBoon), isNatFlaw: Boolean(p0?.isNatFlaw), rollTotal: p0?.roll ?? 0, dieRes: p0?.dieRes ?? 0 };
      }

      const r = await new Roll("1d200 + @mod", { mod: facetMod }).evaluate();
      const dieRes = r.terms[0]?.results?.[0]?.result ?? (r.total - facetMod);
      const mos = r.total - proj.dc;
      const isNatBoon = gmConfig.flawBoonEnabled && dieRes >= (buffInfo.boonThreshold || 191);
      const isNatFlaw = gmConfig.flawBoonEnabled && dieRes <= 10;

      const sStep = gmConfig.successStepMos || 50;
      const fStep = gmConfig.failureStepMof || 40;
      let ownTier = mos >= 0
        ? Math.min(maxTierCap, Math.max(1, Math.ceil((mos + 1) / sStep)))
        : Math.max(minTierCap, -Math.ceil(Math.abs(mos) / fStep));
      if (isNatBoon) ownTier = Math.min(maxTierCap, Math.max(1, ownTier) + 1);
      if (isNatFlaw) ownTier = Math.max(minTierCap, Math.min(-1, ownTier) - 1);

      const ownWeight = totalShifts >= 3 ? cfgOwnWeight : 0.72;
      const blended = phaseAvg === null ? ownTier : ((ownTier * ownWeight) + (phaseAvg * (1 - ownWeight)));

      let tier = Math.round(blended) + Number(buffInfo.tierBias || 0);
      if (tier === 0) tier = blended >= 0 ? 1 : -1;
      tier = Math.max(minTierCap, Math.min(maxTierCap, tier));

      const mult = 1.0 + (tier * tierStepMult);
      facetRollBreakdown.push({
        label,
        dieRes,
        total: r.total,
        mos,
        tier,
        isNatBoon,
        isNatFlaw
      });

      return { mult, tier, isNatBoon, isNatFlaw, rollTotal: r.total, dieRes };
    };

    const fmtTier = (t) => (t > 0 ? `+${t}` : `${t}`);

    // Dedicated completion branch for Wondrous / Rings / Potions / Scrolls / Wands / Rods / Staffs
    // Includes Smart Numeric Variance Scanner: scans changes[], charges/uses, container capacity, action bonuses, HP & weight!
    if (proj.isWondrous) {
      const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
      const scanNumeric = gmConfig.enableWondrousNumericVariance !== false;
      const alreadyScaled = itemData.flags?.[MODULE_ID]?.is10xScaled === true;

      const stabilityEval = await rollIndependentFacet("Aetheric Stability (HP)", phase1);
      const weightEval = await rollIndependentFacet("Arcane Mass (Weight)", phase2);
      const rolledTiers = [stabilityEval.tier, weightEval.tier];
      const variedNotes = [];

      // 1. Scan PF1e Active Changes (PF1e v12 Object/Collection OR Array safe!)
      const rawChanges = itemData.system?.changes;
      const changesList = Array.isArray(rawChanges)
        ? rawChanges
        : rawChanges?.contents
          ? rawChanges.contents
          : (rawChanges && typeof rawChanges === "object" ? Object.values(rawChanges) : []);
      if (scanNumeric && changesList.length > 0) {
        for (let cIdx = 0; cIdx < changesList.length; cIdx++) {
          const ch = changesList[cIdx];
          if (!ch || typeof ch.formula !== "string") continue;
          const trimmed = ch.formula.trim();
          const numMatch = trimmed.match(/^([+-]?\d+(?:\.\d+)?)$/);
          if (!numMatch) continue;

          const rawVal = Number(numMatch[1]);
          if (!Number.isFinite(rawVal) || rawVal === 0) continue;

          const targetLabel = String(ch.target || ch.subTarget || `Bonus #${cIdx + 1}`).replace(/^(skill\.|ability\.|save\.)/i, "").toUpperCase();
          const cEval = await rollIndependentFacet(`Stat Bonus (${targetLabel})`, phase3);
          rolledTiers.push(cEval.tier);

          const baseScaled = (is10x && !alreadyScaled && Math.abs(rawVal) < 20) ? rawVal * 10 : rawVal;
          const variedVal = rawVal > 0
            ? Math.max(1, Math.round(baseScaled * cEval.mult))
            : Math.min(-1, Math.round(baseScaled * (2.0 - cEval.mult)));
          ch.formula = `${variedVal}`;
          variedNotes.push(`<strong>${targetLabel}:</strong> ${baseScaled >= 0 ? "+" : ""}${baseScaled} → <strong>${variedVal >= 0 ? "+" : ""}${variedVal}</strong> (Tier ${fmtTier(cEval.tier)})`);
        }
      }

      // 2. Scan Charges / Uses per Day (e.g. Wands, Necklaces, Daily Wondrous Items)
      if (scanNumeric && itemData.system?.uses?.maxFormula) {
        const uStr = String(itemData.system.uses.maxFormula).trim();
        if (/^\d+$/.test(uStr)) {
          const baseUses = parseInt(uStr, 10);
          if (baseUses > 1) {
            const uEval = await rollIndependentFacet("Arcane Charges / Uses", phase3);
            rolledTiers.push(uEval.tier);
            const variedUses = Math.max(1, Math.round(baseUses * uEval.mult));
            itemData.system.uses.maxFormula = String(variedUses);
            if (typeof itemData.system.uses.value === "number") itemData.system.uses.value = variedUses;
            variedNotes.push(`<strong>Charges / Uses:</strong> ${baseUses} → <strong>${variedUses}</strong> (Tier ${fmtTier(uEval.tier)})`);
          }
        }
      }

      // 3. Scan Extradimensional Container Capacity (Bag of Holding, Handy Haversack, Efficient Quiver)
      if (scanNumeric && itemData.type === "container" && Number(itemData.system?.maxWeight || 0) > 0) {
        const baseCap = Number(itemData.system.maxWeight);
        const capEval = await rollIndependentFacet("Extradimensional Capacity", phase2);
        rolledTiers.push(capEval.tier);
        const variedCap = Math.max(5, Math.round(baseCap * capEval.mult));
        itemData.system.maxWeight = variedCap;
        variedNotes.push(`<strong>Capacity:</strong> ${baseCap} lbs → <strong>${variedCap} lbs</strong> (Tier ${fmtTier(capEval.tier)})`);
      }

      // 4. Scan Action Flat Bonuses / Save DCs (e.g. Potions, Scrolls, Rods, Offensive Wondrous Items)
      if (scanNumeric && actionsList.length > 0) {
        const act0 = actionsList[0];
        if (act0?.save?.dc && /^\d+$/.test(String(act0.save.dc).trim())) {
          const rawDc = parseInt(String(act0.save.dc).trim(), 10);
          const dcEval = await rollIndependentFacet("Effect Save DC", phase3);
          rolledTiers.push(dcEval.tier);
          const baseScaledDc = (is10x && !alreadyScaled && rawDc <= 40) ? rawDc * 10 : rawDc;
          const variedDc = Math.max(10, Math.round(baseScaledDc * dcEval.mult));
          act0.save.dc = String(variedDc);
          variedNotes.push(`<strong>Save DC:</strong> ${baseScaledDc} → <strong>${variedDc}</strong> (Tier ${fmtTier(dcEval.tier)})`);
        }
      }

      // Always roll Arcane Resonance if no numeric combat/bonus stats were found (e.g. utility wondrous items)
      if (variedNotes.length === 0) {
        const resonanceEval = await rollIndependentFacet("Arcane Resonance (Quality)", phase3);
        rolledTiers.push(resonanceEval.tier);
      }

      const rawAvg = rolledTiers.reduce((a, b) => a + b, 0) / rolledTiers.length;
      let wOverall = Math.round(rawAvg);
      if (wOverall === 0) wOverall = rawAvg >= 0 ? 1 : -1;
      const wPrefix = CRAFT_TIER_PREFIXES[`${wOverall}`] || (wOverall < 0 ? "Flawed" : "Serviceable");

      const rawPrice = getItemPrice(itemData);
      if (rawPrice > 0) {
        const valMult = wOverall <= -3 ? 0.6 : wOverall === -2 ? 0.75 : wOverall === -1 ? 0.9 : wOverall >= 4 ? 1.25 : wOverall === 3 ? 1.15 : 1.0;
        const adjPrice = Math.max(1, Math.round(rawPrice * valMult));
        if (itemData.system?.price && typeof itemData.system.price === "object") {
          itemData.system.price.base = adjPrice;
          itemData.system.price.unit = "gp";
        } else {
          itemData.system.price = adjPrice;
        }
      }

      const rawWeight = Number(itemData.system?.weight?.value ?? 0);
      if (rawWeight > 0 && itemData.system?.weight) {
        itemData.system.weight.value = Math.max(0.1, Math.round(rawWeight * Math.max(0.25, 2.0 - weightEval.mult) * 100) / 100);
      }

      const rawHp = Math.max(10, Number(itemData.system?.hp?.base ?? itemData.system?.hp?.max ?? (is10x ? 50 : 5)));
      const scaledHp = (is10x && !alreadyScaled && rawHp < 20) ? rawHp * 10 : rawHp;
      itemData.system.hp = { base: Math.max(10, Math.round(scaledHp * stabilityEval.mult)), offset: 0 };
      itemData.system.identified = true;
      itemData.flags = itemData.flags || {};
      itemData.flags[MODULE_ID] = {
        ...(itemData.flags[MODULE_ID] || {}),
        is10xScaled: true,
        disable10xSheet: true,
        disable10xCard: true,
        varianceProfile: buildVarianceProfile({
          source: `Crafted by ${this.actor.name}`,
          overallTier: wOverall,
          qualityLabel: wPrefix,
          facets: facetRollBreakdown.map(fr => ({
            label: fr.label,
            value: `Tier ${fmtTier(fr.tier)}`,
            tier: fr.tier
          }))
        })
      };

      const wTags = [
        "Wondrous Crafted",
        proj.isWondrousCrossover ? `Craft Crossover (${lockedDisc.label})` : "Spellcraft Creation",
        `Quality: ${wPrefix} (Tier ${fmtTier(wOverall)})`,
        `Stability: Tier ${fmtTier(stabilityEval.tier)}`,
        `Weight: Tier ${fmtTier(weightEval.tier)}`
      ];
      const hadWondrousEureka = facetRollBreakdown.some(fr => fr.isNatBoon) || wOverall >= 4;
      if (gmConfig.allowHighPowerEurekaMods !== false && hadWondrousEureka) {
        const hpMod = rollHighPowerD200Modifier({ itemType: "wondrous", tier: "eureka" });
        if (hpMod?.rule) {
          const existingMods = Array.isArray(itemData.flags[MODULE_ID].damageConversions) ? itemData.flags[MODULE_ID].damageConversions : [];
          itemData.flags[MODULE_ID].damageConversions = [...existingMods, hpMod.rule];
          wTags.push(`Eureka Mod: ${hpMod.title}`);
          variedNotes.push(`<strong>Eureka Bonus (${hpMod.title}):</strong> ${hpMod.summary}`);
        }
      }

      itemData.system.tags = Array.from(new Set([...toArray(itemData.system?.tags), ...wTags]));

      const tagHtml = wTags.map(t => `<span style="background:#2f3542;color:#fff;padding:2px 6px;border-radius:3px;font-size:0.75em;margin:2px;display:inline-block;">${t}</span>`).join(" ");
      const variedListHtml = variedNotes.length > 0
        ? `<ul style="padding-left:16px; margin:4px 0; font-size:0.85em;">${variedNotes.map(n => `<li>${n}</li>`).join("")}</ul>`
        : "";
      let cleanDesc = itemData.system?.description?.value || "";
      cleanDesc = cleanDesc.replace(/<hr\s*\/?>\s*<h3>Arcane Creation Notes[\s\S]*$/i, "").trim();
      itemData.system.description = itemData.system.description || {};
      itemData.system.description.value = `${cleanDesc}<hr/><h3>Arcane Creation Notes</h3><p>Created by <strong>${this.actor.name}</strong> (${wPrefix} quality — Overall Tier ${fmtTier(wOverall)}).</p>${variedListHtml}<p>${tagHtml}</p>`;

      await this.actor.createEmbeddedDocuments("Item", [itemData]);
      projects.splice(idx, 1);
      await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);

      const rollsHtml = facetRollBreakdown.length > 0 ? `
        <div style="margin-bottom:6px; border:1px solid #d1d8e0; border-radius:4px; overflow:hidden;">
          <div style="background:#dfe4ea; padding:3px 6px; font-size:0.8em; font-weight:700; color:#2f3542;">🎲 Independent Numeric Variance Rolls (vs DC ${proj.dc})</div>
          <div style="padding:4px 6px; font-size:0.78em;">
            ${facetRollBreakdown.map(fr => `
              <div style="display:flex; justify-content:space-between; border-bottom:1px dashed #eceff4; padding:1px 0;">
                <span><strong>${fr.label}</strong>${fr.isNatBoon ? " 🌟" : fr.isNatFlaw ? " 💀" : ""}</span>
                <span><code style="background:#f1f2f6; padding:1px 4px; border-radius:3px;">d200(${fr.dieRes}) + ${facetMod} = ${fr.total}</code> <strong style="color:${fr.tier < 0 ? "#c0392b" : "#8e44ad"};">Tier ${fmtTier(fr.tier)}</strong></span>
              </div>
            `).join("")}
          </div>
        </div>
      ` : "";

      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.actor }),
        content: `
          <div class="aeris-craft-completion-card" style="border:1px solid #747d8c; border-radius:6px; overflow:hidden; background:#fff; font-family:var(--font-primary); box-shadow:0 2px 6px rgba(0,0,0,0.15);">
            <div style="background:linear-gradient(135deg, #4a235a, #1e272e); color:#fff; padding:8px 10px; display:flex; align-items:center; gap:8px;">
              <img src="${itemData.img || "icons/svg/item-bag.svg"}" width="32" height="32" style="border-radius:4px;" />
              <div>
                <strong style="font-size:1.05em; display:block;">🔮 ${itemData.name}</strong>
                <span style="font-size:0.75em; color:#e8daef;">${proj.isWondrousCrossover ? `Craft Crossover (${lockedDisc.label})` : "Wondrous & Arcane Creation"} by ${this.actor.name}</span>
              </div>
            </div>
            <div style="padding:8px 10px; font-size:0.82em; color:#2f3542;">
              <div style="background:#f1f2f6; border-radius:4px; padding:6px; margin-bottom:6px; display:grid; grid-template-columns:1fr 1fr; gap:4px;">
                <div><strong>Quality:</strong> <span style="color:${wOverall < 0 ? "#c0392b" : "#8e44ad"}; font-weight:700;">${wPrefix}</span></div>
                <div><strong>Appraised Value:</strong> ${formatGp(getItemPrice(itemData))} GP</div>
                <div><strong>Durability:</strong> ${itemData.system.hp.base} HP</div>
                <div><strong>Weight:</strong> ${itemData.system?.weight?.value ?? 0} lbs</div>
              </div>
              ${variedListHtml}
              ${rollsHtml}
              <div>${tagHtml}</div>
            </div>
          </div>
        `
      });

      ui.notifications.info(`Completed wondrous / arcane item: ${itemData.name}!`);
      this.render();
      return;
    }

    let prefix = "Serviceable";
    let tierSign = "+1";
    let overallTier = 1;

    if (!proj.isMagic) {
      const hardEval = await rollIndependentFacet("Hardness", phase1);
      const hpEval = await rollIndependentFacet("Hit Points", phase1);
      const weightEval = await rollIndependentFacet("Weight & Balance", phase2);

      const rolledTiers = [hardEval.tier, hpEval.tier, weightEval.tier];

      let acEval = null;
      let acpEval = null;
      if (isArmor && itemData.system?.armor) {
        acEval = await rollIndependentFacet("Armor AC", phase2);
        acpEval = await rollIndependentFacet("Armor Mobility (ACP)", phase2);
        rolledTiers.push(acEval.tier, acpEval.tier);
      }

      let critRangeEval = null;
      let critMultEval = null;
      if (isWeapon && actionsList.length > 0) {
        critRangeEval = await rollIndependentFacet("Crit Threat", phase3);
        critMultEval = await rollIndependentFacet("Crit Multiplier", phase3);
        rolledTiers.push(critRangeEval.tier, critMultEval.tier);
      }

      const rawOverall = rolledTiers.reduce((a, b) => a + b, 0) / rolledTiers.length;
      overallTier = Math.round(rawOverall);
      if (overallTier === 0) overallTier = rawOverall >= 0 ? 1 : -1;

      prefix = CRAFT_TIER_PREFIXES[`${overallTier}`] || (overallTier < 0 ? "Flawed" : "Serviceable");
      tierSign = fmtTier(overallTier);

      tagsList.push("Crafted");
      tagsList.push(`Craft Quality: Tier ${tierSign}`);
      identifiedTraits.push(`<strong>Craftsmanship (${prefix}):</strong> Handcrafted across ${totalShifts} shift${totalShifts === 1 ? "" : "s"} with independent stat variance.`);

      if (critRangeEval?.isNatBoon || critMultEval?.isNatBoon) tagsList.push("Boon: Flawless Edge");
      if (critRangeEval?.isNatFlaw || critMultEval?.isNatFlaw) tagsList.push("Flaw: Imbalanced Polish");
      if (hardEval.isNatBoon || hpEval.isNatBoon) tagsList.push("Boon: Tempered Core");
      if (hardEval.isNatFlaw || hpEval.isNatFlaw) tagsList.push("Flaw: Brittle Grain");

      // Scale appraised value based on craftsmanship quality (prevents churning flawed items for profit)
      const currentPriceGp = getItemPrice(itemData);
      if (currentPriceGp > 0) {
        const valueMult = overallTier <= -3 ? 0.5 : overallTier === -2 ? 0.7 : overallTier === -1 ? 0.85 : overallTier >= 4 ? 1.35 : overallTier === 3 ? 1.2 : overallTier === 2 ? 1.1 : 1.0;
        const newPrice = Math.max(1, Math.round(currentPriceGp * valueMult));
        if (itemData.system?.price && typeof itemData.system.price === "object") {
          itemData.system.price.base = newPrice;
          itemData.system.price.unit = "gp";
        } else {
          itemData.system.price = newPrice;
        }
      }

      const alreadyScaled = itemData.flags?.[MODULE_ID]?.is10xScaled === true;
      const rawHardness = (typeof itemData.system.hardness === "object" ? itemData.system.hardness.value : itemData.system.hardness) || 10;
      let rawBaseHp = (itemData.system.hp?.base ?? itemData.system.hp?.max ?? 0);

      if (isWeapon && rawBaseHp < (alreadyScaled ? 20 : 2)) {
        const subType = (itemData.system.weaponSubtype || "").toLowerCase();
        rawBaseHp = (subType === "light" ? 2 : subType === "1h" ? 5 : 10) * (alreadyScaled ? 10 : 1);
      } else if (rawBaseHp === 0) {
        rawBaseHp = alreadyScaled ? 50 : 5;
      }

      const scaledHardBase = alreadyScaled ? rawHardness : rawHardness * 10;
      const scaledHpBase = alreadyScaled ? rawBaseHp : rawBaseHp * 10;
      itemData.system.hardness = Math.max(0, Math.round((scaledHardBase + mat.hardnessMod) * hardEval.mult));
      const fHp = Math.max(1, Math.round((scaledHpBase * mat.hpMult) * hpEval.mult));
      itemData.system.hp = { base: fHp, offset: 0 };

      tagsList.push(`Hardness: Tier ${fmtTier(hardEval.tier)}`);
      tagsList.push(`Hit Points: Tier ${fmtTier(hpEval.tier)}`);

      const weightFactor = Math.max(0.1, 2.0 - weightEval.mult);
      const rawWeight = itemData.system?.weight?.value ?? 0;
      if (itemData.system?.weight) {
        itemData.system.weight.value = rawWeight === 0 ? 0 : Math.max(0.1, Math.round((rawWeight * (mat.weightMult || 1.0) * weightFactor) * 100) / 100);
      }
      tagsList.push(`Weight: Tier ${fmtTier(weightEval.tier)}`);

      if (isArmor && itemData.system?.armor && acEval && acpEval) {
        itemData.system.armor.value = Math.round((itemData.system.armor.value || 0) * 10 * acEval.mult);
        let adjAcp = Math.round((itemData.system.armor.acp || 0) * 10 * (2.0 - acpEval.mult));
        if (mat.acpBonus) adjAcp = Math.min(0, adjAcp + mat.acpBonus);
        itemData.system.armor.acp = adjAcp;

        tagsList.push(`Armor AC: Tier ${fmtTier(acEval.tier)}`);
        tagsList.push(`ACP: Tier ${fmtTier(acpEval.tier)}`);
        identifiedTraits.push(`<strong>Armor Profile:</strong> AC +${itemData.system.armor.value} (Tier ${fmtTier(acEval.tier)}), ACP ${itemData.system.armor.acp} (Tier ${fmtTier(acpEval.tier)}).`);
      }

      if (isWeapon && actionsList.length > 0 && critRangeEval && critMultEval) {
        actionsList.forEach(act => {
          act.ability = act.ability || {};
          act.extraAttacks = [{ type: "custom", name: "10x Iteratives", countFormula: "max(0, floor((@attributes.bab.total - 10) / 50))", modifierFormula: "-50 * (@idx + 1)" }];

          let cBase = act.ability.critRange ?? act.critRange ?? 191;
          if (cBase <= 20) cBase = (cBase * 10) - 9;
          act.critRange = Math.min(199, Math.max(100, Math.round(cBase - ((critRangeEval.mult - 1.0) * 40))));
          act.ability.critRange = act.critRange;

          let fMult = Number(act.ability.critMult ?? act.critMult ?? 2);
          if (critMultEval.mult >= 1.20) fMult += 1;
          else if (critMultEval.mult <= 0.80) fMult = Math.max(1, fMult - 1);
          act.critMult = fMult;
          act.ability.critMult = fMult;
        });

        tagsList.push(`Crit Threat: Tier ${fmtTier(critRangeEval.tier)}`);
        tagsList.push(`Crit Mult: Tier ${fmtTier(critMultEval.tier)}`);
        identifiedTraits.push(`<strong>Precision:</strong> Crit range ${actionsList[0]?.critRange}–200 (Tier ${fmtTier(critRangeEval.tier)}), multiplier ×${actionsList[0]?.critMult} (Tier ${fmtTier(critMultEval.tier)}).`);
      }
    } else {
      tagsList.push("Magic Infused");

      toArray(proj.baseItemData.system?.tags).forEach(t => {
        if (!String(t).includes("Magic")) tagsList.push(String(t));
      });

      const nameParts = proj.baseItemData.name.split(" ");
      if (Object.values(CRAFT_TIER_PREFIXES).includes(nameParts[0])) {
        prefix = nameParts[0];
      }

      const currentHp = proj.baseItemData.system?.hp?.value ?? itemData.system?.hp?.value ?? itemData.system?.hp?.max ?? 20;
      const maxHp = proj.baseItemData.system?.hp?.max ?? itemData.system?.hp?.max ?? currentHp;
      const oldEnh = Number(proj.baseItemData.system?.enh || 0);
      const preservedBaseHp = proj.baseItemData.system?.hp?.base ?? Math.max(10, maxHp - (oldEnh * 10));
      const damageTaken = Math.min(0, currentHp - maxHp);
      itemData.system.hp = { base: preservedBaseHp, offset: damageTaken };
      itemData.system.broken = currentHp <= 0 || currentHp < Math.ceil(maxHp * 0.25);
    }

    itemData.flags = itemData.flags || {};
    itemData.flags[MODULE_ID] = { is10xScaled: true, disable10xSheet: true, disable10xCard: true };
    // Only grant Masterwork if requested and finished without major flaws (or naturally elevated by Tier +3/+4 mastery)
    itemData.system.masterwork = proj.isMagic
      ? true
      : ((proj.isMasterwork && overallTier >= -1) || overallTier >= 3);
    itemData.system.identified = true;

    const propPrefixes = [];
    let enhSuffix = "";

    if (proj.isMagic) {
      const enhLevel = Number(proj.magicEnhLevel || 0);
      const magicEval = await rollIndependentFacet("Aetheric Resonance", shifts);
      overallTier = magicEval.tier;
      if (enhLevel > 0) {
        const variedEnh = Math.max(1, Math.round((enhLevel * 10) * magicEval.mult));

        itemData.system.enh = variedEnh;
        if (itemData.system.armor) itemData.system.armor.enh = variedEnh;

        const titles = { 1: "of Flickering Might", 2: "of Resolute Force", 3: "of Striking Power", 4: "of Exalted Dominion", 5: "of Transcendent Power" };
        enhSuffix = ` ${titles[enhLevel] || ""}`;
        tagsList.push(`Magic Enhancement: +${variedEnh}`);
        identifiedTraits.push(`<strong>Enhancement Bonus (+${variedEnh}):</strong> Infused with +${variedEnh} attack/damage/AC resonance (Tier ${fmtTier(magicEval.tier)}).`);
      }

      const customProps = getSafeSetting("customProperties", {});
      const propPool = isArmor ? { ...ARMOR_ENCHANTMENTS, ...customProps } : { ...WEAPON_ENCHANTMENTS, ...customProps };

      for (const pKey of (proj.selectedMagicProperties || [])) {
        const prop = propPool[pKey];
        if (!prop) continue;

        tagsList.push(`Property: ${prop.baseName} (+${prop.cost})`);

        if (prop.isDice && isWeapon && actionsList.length > 0) {
          const numDice = prop.numDice || 1;
          const faces = 60;
          propPrefixes.push(prop.baseName);
          actionsList[0].damage = actionsList[0].damage || { parts: [] };
          actionsList[0].damage.parts = actionsList[0].damage.parts || [];
          actionsList[0].damage.parts.push({ formula: `${numDice}d${faces}`, type: { values: [prop.type], custom: "" } });
          identifiedTraits.push(`<strong>${prop.baseName} Infusion:</strong> Deals +${numDice}d${faces} ${prop.type} damage.`);
        } else {
          propPrefixes.push(prop.title || prop.baseName);
          if (prop.note) identifiedTraits.push(`<strong>${prop.baseName}:</strong> ${prop.note}`);
        }
      }
    }

    const cleanBaseName = this._cleanBaseItemName(proj.baseItemData.name);
    const matTitle = mat.name !== "Base" && mat.name !== "Steel" ? `${mat.name} ` : "";
    const pPre = propPrefixes.length ? `${propPrefixes.join(" ")} ` : "";

    itemData.name = `${prefix} ${matTitle}${pPre}${cleanBaseName}${enhSuffix}`.trim();

    const hadCraftEureka = facetRollBreakdown.some(fr => fr.isNatBoon)
      || (proj.shiftsLogged || []).some(s => s.isNatBoon)
      || overallTier >= 4;
    if (gmConfig.allowHighPowerEurekaMods !== false && hadCraftEureka) {
      const craftCat = itemData.type === "shield" ? "shield" : isArmor ? "armor" : isWeapon ? "weapon" : "wondrous";
      const hpMod = rollHighPowerD200Modifier({ itemType: craftCat, tier: "eureka" });
      if (hpMod?.rule) {
        itemData.flags = itemData.flags || {};
        itemData.flags[MODULE_ID] = itemData.flags[MODULE_ID] || {};
        const existingMods = Array.isArray(itemData.flags[MODULE_ID].damageConversions) ? itemData.flags[MODULE_ID].damageConversions : [];
        itemData.flags[MODULE_ID].damageConversions = [...existingMods, hpMod.rule];
        tagsList.push(`Eureka Mod: ${hpMod.title}`);
        identifiedTraits.push(`<strong>Eureka Mastery (${hpMod.title}):</strong> ${hpMod.summary}.`);
      }
    }

    const finalTags = Array.from(new Set(tagsList));
    itemData.system.tags = finalTags;

    itemData.flags = itemData.flags || {};
    itemData.flags[MODULE_ID] = {
      ...(itemData.flags[MODULE_ID] || {}),
      varianceProfile: buildVarianceProfile({
        source: proj.isMagic ? `Enchanted by ${this.actor.name}` : `Crafted by ${this.actor.name}`,
        overallTier,
        qualityLabel: prefix,
        facets: facetRollBreakdown.map(fr => ({
          label: fr.label,
          value: `Tier ${fmtTier(fr.tier)}`,
          tier: fr.tier
        }))
      })
    };

    const tagHtml = finalTags.map(t => `<span style="background:#2f3542;color:#fff;padding:2px 6px;border-radius:3px;font-size:0.75em;margin:2px;display:inline-block;">${t}</span>`).join(" ");
    const traitListHtml = identifiedTraits.map(tr => `<li>${tr}</li>`).join("");

    let cleanDesc = itemData.system.description?.value || "";
    cleanDesc = cleanDesc.replace(/<hr\s*\/?>\s*<h3>(?:Artisan Handcrafted Characteristics|Identified Properties & Enchantments|Artisan Characteristics)[\s\S]*$/i, "").trim();

    itemData.system.description = itemData.system.description || {};
    itemData.system.description.value = `
      ${cleanDesc}
      <hr/>
      <h3>Artisan Handcrafted Characteristics</h3>
      <ul style="padding-left:18px;margin:6px 0;font-size:0.9em;line-height:1.4;">
        ${traitListHtml}
      </ul>
      <p><strong>Crafting Tags:</strong><br/>${tagHtml}</p>
    `.trim();

    const [createdDoc] = await this.actor.createEmbeddedDocuments("Item", [itemData]);
    if (createdDoc) {
      const hpOffset = Number(itemData.system.hp?.offset || 0);
      const docMaxHp = createdDoc.system?.hp?.max ?? itemData.system.hp?.base ?? 20;
      const docCurHp = Math.max(0, docMaxHp + hpOffset);
      const isBroken = docCurHp <= 0 || docCurHp < Math.ceil(docMaxHp * 0.25);

      await createdDoc.update({
        "system.hp.offset": hpOffset,
        "system.broken": isBroken
      });
    }

    projects.splice(idx, 1);
    await this.actor.setFlag(MODULE_ID, "craftingProjects", projects);

    const firstAction = actionsList[0];
    const facetRollsHtml = facetRollBreakdown.length > 0 ? `
      <div style="margin-bottom: 6px; border: 1px solid #d1d8e0; border-radius: 4px; overflow: hidden;">
        <div style="background: #dfe4ea; padding: 3px 6px; font-size: 0.8em; font-weight: 700; color: #2f3542;">
          🎲 Independent Stat Variance Rolls (vs DC ${proj.dc})
        </div>
        <div style="padding: 4px 6px; font-size: 0.78em; display: flex; flex-direction: column; gap: 2px;">
          ${facetRollBreakdown.map(fr => `
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed #eceff4; padding: 1px 0;">
              <span><strong>${fr.label}</strong>${fr.isNatBoon ? " 🌟" : fr.isNatFlaw ? " 💀" : ""}</span>
              <span>
                <code style="background:#f1f2f6; padding:1px 4px; border-radius:3px;">d200(${fr.dieRes}) + ${facetMod} = ${fr.total}</code>
                <strong style="margin-left:4px; color:${fr.tier < 0 ? "#c0392b" : fr.tier >= 3 ? "#8e44ad" : "#27ae60"};">Tier ${fmtTier(fr.tier)}</strong>
              </span>
            </div>
          `).join("")}
        </div>
      </div>
    ` : "";

    const completionCardHtml = `
      <div class="aeris-craft-completion-card" style="border: 1px solid #747d8c; border-radius: 6px; overflow: hidden; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.15); font-family: var(--font-primary);">
        <div style="background: linear-gradient(135deg, #2f3542, #1e272e); color: #fff; padding: 8px 10px; display: flex; align-items: center; gap: 8px;">
          <img src="${itemData.img}" width="32" height="32" style="border-radius: 4px; border: 1px solid rgba(255,255,255,0.2);" />
          <div>
            <strong style="font-size: 1.05em; display: block; line-height: 1.2;">${itemData.name}</strong>
            <span style="font-size: 0.75em; color: #dfe4ea;">${proj.isMagic ? "✨ Arcane Enchantment Finalized" : "⚒️ Artisan Crafting Complete"} by ${this.actor.name}</span>
          </div>
        </div>

        <div style="padding: 8px 10px; font-size: 0.82em; line-height: 1.4; color: #2f3542;">
          <div style="background: #f1f2f6; border-radius: 4px; padding: 6px; margin-bottom: 6px; display: grid; grid-template-columns: 1fr 1fr; gap: 4px;">
            <div><strong>Quality:</strong> <span style="color:${overallTier < 0 ? "#c0392b" : "#27ae60"}; font-weight:bold;">${prefix}</span></div>
            <div><strong>Material:</strong> ${mat.name}</div>
            <div><strong>Hardness / HP:</strong> ${itemData.system?.hardness ?? createdDoc?.system?.hardness ?? 0} / ${createdDoc?.system?.hp?.value ?? createdDoc?.system?.hp?.max ?? itemData.system?.hp?.base ?? 10} HP</div>
            <div><strong>Weight:</strong> ${itemData.system?.weight?.value ?? createdDoc?.system?.weight?.value ?? 0} lbs</div>
            ${isArmor ? `
              <div><strong>Armor AC:</strong> +${itemData.system?.armor?.value ?? 0}</div>
              <div><strong>ACP:</strong> ${itemData.system?.armor?.acp ?? 0}</div>
            ` : isWeapon && firstAction ? `
              <div><strong>Damage:</strong> ${firstAction.damage?.parts?.map(p => p.formula).join(" + ") || "N/A"}</div>
              <div><strong>Crit:</strong> ${firstAction.ability?.critRange ?? firstAction.critRange ?? 191}–200 / ×${firstAction.ability?.critMult ?? firstAction.critMult ?? 2}</div>
            ` : ""}
          </div>

          ${facetRollsHtml}

          <div style="margin-bottom: 6px;">
            <strong style="font-size: 0.85em; display: block; margin-bottom: 2px;">Handcrafted Traits & Enchantments:</strong>
            <ul style="padding-left: 16px; margin: 2px 0; font-size: 0.8em; color: #495057;">
              ${traitListHtml}
            </ul>
          </div>

          <div>
            <strong style="font-size: 0.8em; display: block; margin-bottom: 2px;">Applied Tags:</strong>
            <div>${tagHtml}</div>
          </div>
        </div>
      </div>
    `;

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      content: completionCardHtml
    });

    ui.notifications.info(`Successfully completed and claimed ${itemData.name}!`);
    this.render();
  }

  _openWorkshopReferenceDialog() {
    const gmCfg = getWorkshopGmConfig();
    const disabledMap = gmCfg.disabledAbilities || {};
    const actorAbilitiesAll = evaluateActorCraftingAbilities(this.actor, "general", true);
    const actorItemNames = new Set((this.actor?.items?.contents || []).map(i => String(i.name || "").toLowerCase()));
    const actorHasRule = (rule) => (this.actor?.items?.contents || []).some(it => {
      if (rule.itemTypes && !rule.itemTypes.includes(it.type)) return false;
      return rule.pattern.test(String(it.name || ""));
    });

    const rowsHtml = PF1E_CRAFTING_ABILITY_RULES.map(r => {
      const enabled = gmCfg.enablePf1eAbilities !== false && disabledMap[r.id] !== true;
      const owned = actorHasRule(r);
      return `
        <div class="aeris-card" style="padding:7px 9px; border-left:3px solid ${!enabled ? "#636e72" : owned ? "var(--aeris-success)" : "var(--aeris-accent)"}; opacity:${enabled ? "1" : "0.6"};">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:2px;">
            <strong>${r.label} <span style="color:var(--aeris-text-muted); font-weight:400;">(${r.source})</span></strong>
            <span style="font-size:0.78em; font-weight:700; color:${!enabled ? "var(--aeris-danger)" : owned ? "var(--aeris-success)" : "var(--aeris-text-muted)"};">
              ${!enabled ? "Disabled by GM" : owned ? "✓ Active on Character" : r.scopeLabel}
            </span>
          </div>
          <div style="font-size:0.86em; color:var(--aeris-text);">${r.summary}</div>
        </div>
      `;
    }).join("");

    new DialogV2({
      window: { title: "📖 PF1e D200 Master — Workshop & Class Abilities Reference", icon: "fas fa-book-open", resizable: true },
      position: { width: 720, height: 700 },
      classes: ["aeris-workshop-app", "aeris-settings-dialog"],
      content: `
        <div class="aeris-dialog-form">
          <div class="aeris-callout">
            <div><strong>Active Stacking Caps (Anti-Abuse):</strong> Max Additive Ability Speed <strong>+${Number(gmCfg.abilityMaxSpeedBonus ?? 1.5).toFixed(2)}×</strong> (up to ${(1 + Number(gmCfg.abilityMaxSpeedBonus ?? 1.5)).toFixed(2)}×) · Max GP Sink Discount <strong>-${gmCfg.abilityMaxGoldDiscountPct ?? 15}%</strong> · Max Extra Strikes <strong>+${gmCfg.abilityMaxExtraStrikes ?? 2}</strong> · Max Boon Range Bonus <strong>+${gmCfg.abilityMaxBoonBonus ?? 10}</strong>.</div>
            <div style="margin-top:4px;"><strong>Tip:</strong> Opening any matching Feat, Class Feature, or Trait on your character sheet also displays its live Workshop effect directly at the top of that ability's sheet.</div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px;">Wondrous &amp; Arcane Creation Rules</div>
            <div style="font-size:0.86em; line-height:1.45;">
              • <strong>Base Method (🔮 Wondrous &amp; Arcane Tab):</strong> Uses <strong>Spellcraft</strong> (or Craft with <em>Master Craftsman</em>) + matching Item Creation Feat (or fallback Spellcraft ranks) at DC <strong>${gmCfg.wondrousBaseDc ?? 150} + (CL × ${gmCfg.wondrousClStep ?? 10})</strong> and <strong>${gmCfg.wondrousBaseGpPerHr ?? 125} GP/hr</strong>.<br/>
              • <strong>High-Rank Craft Crossover (📐 Recipe Bench):</strong> At <strong>${gmCfg.wondrousCrossoverMinRank ?? 50}+ ranks</strong> in a matching Craft/Profession skill (e.g. Cobbler/Leather for Boots &amp; Bags, Tailor for Cloaks &amp; Robes, Jeweler for Rings &amp; Amulets), fitting Wondrous Items unlock directly in your Recipe Bench!
            </div>
          </div>

          <div class="aeris-section-title">Pathfinder 1e Crafting Feats, Class Features &amp; Traits (${PF1E_CRAFTING_ABILITY_RULES.length})</div>
          ${rowsHtml}
        </div>
      `,
      buttons: [{ action: "close", label: "Close Reference", default: true }]
    }).render({ force: true });
  }

  _openGmWorkshopSettingsDialog() {
    const gmSettings = getWorkshopGmConfig();
    const disabledMap = gmSettings.disabledAbilities || {};
    const savedPacksMap = getSafeSetting("craftCompendiums", {});
    const disciplines = this._getAvailableCraftDisciplines();
    const currentDisc = disciplines.find(d => d.key === this.selectedDiscipline) || disciplines[0];
    const activePacks = new Set(savedPacksMap[currentDisc.type] || []);
    const activeWondrousPacks = new Set(savedPacksMap.wondrous || []);
    const allItemPacks = game.packs.filter(p => p.documentName === "Item");

    const nonEquipRegex = /(class|spell|feat|buff|race|racial|template|skill|monster-abil|companion|mythic)/i;
    const primaryPacks = allItemPacks.filter(p => !nonEquipRegex.test(`${p.collection} ${p.metadata.label}`));
    const otherPacks = allItemPacks.filter(p => nonEquipRegex.test(`${p.collection} ${p.metadata.label}`));

    const renderPackCb = (p, cls = "gm-pack-cb", setRef = activePacks) => `
      <label class="aeris-pack-item" title="${p.metadata.label} (${p.collection})">
        <input type="checkbox" class="${cls}" value="${p.collection}" ${setRef.has(p.collection) ? "checked" : ""}>
        <span>${p.metadata.label} <code>(${p.collection})</code></span>
      </label>
    `;

    const abilityTogglesHtml = PF1E_CRAFTING_ABILITY_RULES.map(r => `
      <label class="aeris-pack-item" title="${r.summary}">
        <input type="checkbox" class="gm-ability-cb" value="${r.id}" ${disabledMap[r.id] !== true ? "checked" : ""}>
        <span><strong>${r.label}</strong> <code>(${r.source})</code></span>
      </label>
    `).join("");

    const gmDialog = new DialogV2({
      window: { title: `⚙️ GM Workshop Control Center — ${currentDisc.label}`, icon: "fas fa-sliders-h", resizable: true },
      position: { width: 780, height: 760 },
      classes: ["aeris-workshop-app", "aeris-settings-dialog"],
      content: `
        <form class="aeris-dialog-form">
          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px;">1. Master Feature Toggles (Enable / Disable Modules)</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-facets" ${gmSettings.enableIndependentFacets !== false ? "checked" : ""}> Per-Stat Independent Variance Rolls</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-wond-var" ${gmSettings.enableWondrousNumericVariance !== false ? "checked" : ""}> Wondrous Numeric Stat Variance Scanner</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-rough" ${gmSettings.enableRoughWork !== false ? "checked" : ""}> 3-Band Rough Work (Flawed Gear on Low Skill)</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-flaw-boon-cb" ${gmSettings.flawBoonEnabled !== false ? "checked" : ""}> Nat 1–10 Flaws &amp; Nat 191–200 Eureka Boons</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-hp-eureka" ${gmSettings.allowHighPowerEurekaMods !== false ? "checked" : ""}> High-Power D200 Combat Mods on Eureka / Tier +4 Crafts</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-abilities" ${gmSettings.enablePf1eAbilities !== false ? "checked" : ""}> PF1e Class / Feat / Trait Crafting Bonuses</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-wondrous" ${gmSettings.enableWondrousCrafting !== false ? "checked" : ""}> Wondrous &amp; Arcane Tab + Craft Crossover</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-deduct-gold" ${gmSettings.deductCraftingGold ? "checked" : ""}> Deduct Raw Crafting Gold (⅓ Mundane / ½ Magic GP)</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-enh-alch" ${gmSettings.enableEnhancedAlchemy !== false ? "checked" : ""}> Enhanced / Leveled-Up Alchemy Tiers</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-alch-inf" ${gmSettings.enableAlchemyInfusions !== false ? "checked" : ""}> Enchanted / Arcane-Infused Alchemy</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-alch-yield" ${gmSettings.enableAlchemyBatchYield !== false ? "checked" : ""}> High-Roll Bonus Flask / Dose Yield (+1)</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-cal-scrolls" ${gmSettings.calligraphyControlsScrolls !== false ? "checked" : ""}> Craft (Calligraphy) Controls Scrolls</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-illum-scrolls" ${gmSettings.enableIlluminatedScrolls !== false ? "checked" : ""}> Illuminated / Runic Scrolls &amp; Flourishes</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-strict-excl" ${gmSettings.strictCraftExclusivity !== false ? "checked" : ""}> Strict Craft Exclusivity (Specialized Trades)</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-gate-tabs" ${gmSettings.gateWorkshopTabsBySkill !== false ? "checked" : ""}> Skill-Gated Workshop Tabs (Hide Untrained Stations)</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-wands" ${gmSettings.enableWandStaffBuilder !== false ? "checked" : ""}> Wand, Rod &amp; Staffwright Tab</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-venom" ${gmSettings.enableMasterVenomcraft !== false ? "checked" : ""}> Broadened Master Venomcraft (Poisons/Blights)</label>
              <div style="display:flex; align-items:center; gap:6px;">
                <label class="aeris-field-label" style="margin:0;">Max Potion Spell Lv:</label>
                <input type="number" id="gm-alch-max-sl" value="${gmSettings.alchemyMaxPotionSpellLevel ?? 3}" min="1" max="6" style="width:62px;">
              </div>
            </div>
            <div style="margin-top:8px; padding-top:8px; border-top:1px solid var(--aeris-border); display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" id="gm-open-craft-effects-btn" class="aeris-btn-mini" style="border-color:var(--aeris-magic); color:#e6d4ff;">⚒️ Manage Custom Craft Rules &amp; Grant Craft Items/Abilities (${(gmSettings.customAbilityRules || []).length})</button>
            </div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px;">2. Allowed Shift Increments &amp; Downtime Speed Tuning</div>
            <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:6px; margin-bottom:8px;">
              <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-1h" ${gmSettings.enable1HourShift !== false ? "checked" : ""}> 1 Hour</label>
              <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-4h" ${gmSettings.enable4HourShift !== false ? "checked" : ""}> 4 Hours</label>
              <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-8h" ${gmSettings.enable8HourShift !== false ? "checked" : ""}> 8 Hours</label>
              <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-56h" ${gmSettings.enableWeeklyShift !== false ? "checked" : ""}> Weekly (56h)</label>
            </div>
            <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:8px;">
              <div><label class="aeris-field-label">Mundane Divisor</label><input type="number" id="gm-mundane-div" value="${gmSettings.mundaneSpeedDivisor ?? 1500}" min="200" step="50"></div>
              <div><label class="aeris-field-label">Magic/Wondrous Div</label><input type="number" id="gm-magic-div" value="${gmSettings.magicSpeedDivisor ?? 300}" min="50" step="25"></div>
              <div><label class="aeris-field-label">Max Rank Mastery ×</label><input type="number" step="0.1" id="gm-max-mastery" value="${gmSettings.maxRankMasteryMult ?? 3.0}" min="1.0" max="10.0"></div>
              <div><label class="aeris-field-label">Facet Roll Weight %</label><input type="number" id="gm-facet-weight" value="${gmSettings.facetOwnRollWeight ?? 65}" min="10" max="95"></div>
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:8px;">
              <div><label class="aeris-field-label">Rough Margin (&lt;MoF)</label><input type="number" id="gm-rough-thresh" value="${gmSettings.roughWorkThreshold ?? 50}" min="5" max="150"></div>
              <div><label class="aeris-field-label">Rough Progress %</label><input type="number" id="gm-rough-pct" value="${gmSettings.roughWorkProgressPct ?? 40}" min="5" max="95"></div>
              <div><label class="aeris-field-label">Eureka Speed ×</label><input type="number" step="0.1" id="gm-eureka-mult" value="${gmSettings.eurekaSpeedMult ?? 1.5}" min="1.0" max="5.0"></div>
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
              <div><label class="aeris-field-label">Salvage Time (Std, min)</label><input type="number" id="gm-salv-light" value="${gmSettings.salvageMinutesLight ?? 15}" min="1" max="120"></div>
              <div><label class="aeris-field-label">Salvage Time (Heavy, min)</label><input type="number" id="gm-salv-heavy" value="${gmSettings.salvageMinutesHeavy ?? 30}" min="1" max="240"></div>
              <div><label class="aeris-field-label">Disenchant Time (min)</label><input type="number" id="gm-disench-min" value="${gmSettings.disenchantMinutes ?? 30}" min="1" max="240"></div>
            </div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px;">3. Degrees of Success, Mundane DCs &amp; Tool DCs</div>
            <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:8px; margin-bottom:8px;">
              <div><label class="aeris-field-label">Success Step (MoS per +1 Tier)</label><input type="number" id="gm-step-mos" value="${gmSettings.successStepMos ?? 50}"></div>
              <div><label class="aeris-field-label">Failure Step (MoF per -1 Tier)</label><input type="number" id="gm-step-mof" value="${gmSettings.failureStepMof ?? 40}"></div>
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:8px;">
              <div><label class="aeris-field-label">Simple Item DC</label><input type="number" id="gm-dc-simple" value="${gmSettings.simpleMundaneDc ?? 120}"></div>
              <div><label class="aeris-field-label">Martial Item DC</label><input type="number" id="gm-dc-martial" value="${gmSettings.martialMundaneDc ?? 150}"></div>
              <div><label class="aeris-field-label">Exotic Item DC</label><input type="number" id="gm-dc-exotic" value="${gmSettings.exoticMundaneDc ?? 180}"></div>
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
              <div><label class="aeris-field-label">Standard Tool DC</label><input type="number" id="gm-dc-tool-std" value="${gmSettings.standardToolDc ?? 130}"></div>
              <div><label class="aeris-field-label">Masterwork Tool DC</label><input type="number" id="gm-dc-tool-mw" value="${gmSettings.masterworkToolDc ?? 185}"></div>
              <div><label class="aeris-field-label">Runeforged Tool DC</label><input type="number" id="gm-dc-tool-mag" value="${gmSettings.magicToolDc ?? 245}"></div>
            </div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px;">4. Magic Enchanting, Wondrous Items &amp; Arcane Backlash</div>
            <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:8px;">
              <div><label class="aeris-field-label">Enchant Base DC</label><input type="number" id="gm-dc-magbase" value="${gmSettings.magicBaseDc ?? 220}"></div>
              <div><label class="aeris-field-label">Linear (×T)</label><input type="number" id="gm-dc-maglin" value="${gmSettings.magicLinear ?? 15}"></div>
              <div><label class="aeris-field-label">Quad (×T²)</label><input type="number" id="gm-dc-magquad" value="${gmSettings.magicQuad ?? 5}"></div>
              <div><label class="aeris-field-label">Rush (+DC)</label><input type="number" id="gm-dc-magrush" value="${gmSettings.magicRushedDc ?? 50}"></div>
            </div>
            <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:8px;">
              <div><label class="aeris-field-label">Wondrous Base DC</label><input type="number" id="gm-dc-wondbase" value="${gmSettings.wondrousBaseDc ?? 150}"></div>
              <div><label class="aeris-field-label">Wondrous CL Step</label><input type="number" id="gm-dc-wondcl" value="${gmSettings.wondrousClStep ?? 10}"></div>
              <div><label class="aeris-field-label">Missing Prereq +DC</label><input type="number" id="gm-dc-wondpre" value="${gmSettings.wondrousMissingPrereqDc ?? 50}"></div>
              <div><label class="aeris-field-label">Craft Crossover Rank</label><input type="number" id="gm-wond-cross-rank" value="${gmSettings.wondrousCrossoverMinRank ?? 50}" min="1" max="200"></div>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; align-items:end;">
              <div><label class="aeris-field-label">Backlash Severity Mult</label><input type="number" step="0.1" id="gm-backlash-mult" value="${gmSettings.backlashSeverityMult ?? 1.0}"></div>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer; padding-bottom:4px;">
                <input type="checkbox" id="gm-hardness-soak" ${gmSettings.hardnessSoakEnabled !== false ? "checked" : ""}> Hardness Absorbs Backlash
              </label>
            </div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px;">5. Failure Tolerance &amp; Limit-Breaks</div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:8px;">
              <div>
                <label class="aeris-field-label">Failure Mode</label>
                <select id="gm-fail-mode">
                  <option value="strikes" ${gmSettings.failMode === "strikes" ? "selected" : ""}>Strikes Tolerance</option>
                  <option value="zero" ${gmSettings.failMode === "zero" ? "selected" : ""}>Zero-Progress Ruin (0 GP)</option>
                </select>
              </div>
              <div>
                <label class="aeris-field-label">Strike Mode</label>
                <select id="gm-strike-type">
                  <option value="fixed" ${gmSettings.strikeThresholdType !== "dynamic" ? "selected" : ""}>Fixed Strikes</option>
                  <option value="dynamic" ${gmSettings.strikeThresholdType === "dynamic" ? "selected" : ""}>Dynamic (Rolls / 3)</option>
                </select>
              </div>
              <div>
                <label class="aeris-field-label">Fixed Strike Limit</label>
                <input type="number" id="gm-fixed-strikes" value="${gmSettings.fixedStrikes || 3}" min="1" max="15">
              </div>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
              <div><label class="aeris-field-label">Limit-Break Min Rank</label><input type="number" id="gm-lb-rank" value="${gmSettings.limitBreakMinRank || 100}" min="10"></div>
              <div><label class="aeris-field-label">Limit-Break Daily Uses</label><input type="number" id="gm-lb-daily" value="${gmSettings.limitBreakMaxDaily || 1}" min="1" max="10"></div>
            </div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px;">6. PF1e Class / Feat / Trait Stacking Caps &amp; Individual Toggles</div>
            <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:8px;">
              <div><label class="aeris-field-label">Max Speed Bonus (+×)</label><input type="number" step="0.1" id="gm-cap-speed" value="${gmSettings.abilityMaxSpeedBonus ?? 1.5}" min="0" max="5"></div>
              <div><label class="aeris-field-label">Max GP Discount (%)</label><input type="number" id="gm-cap-disc" value="${gmSettings.abilityMaxGoldDiscountPct ?? 15}" min="0" max="50"></div>
              <div><label class="aeris-field-label">Max Extra Strikes</label><input type="number" id="gm-cap-strikes" value="${gmSettings.abilityMaxExtraStrikes ?? 2}" min="0" max="5"></div>
              <div><label class="aeris-field-label">Max Boon Range (+)</label><input type="number" id="gm-cap-boon" value="${gmSettings.abilityMaxBoonBonus ?? 10}" min="0" max="30"></div>
            </div>
            <details class="aeris-details">
              <summary>Individual PF1e Ability Rules (${PF1E_CRAFTING_ABILITY_RULES.length} — Uncheck any to disable)</summary>
              <div class="aeris-pack-grid" style="margin-top:6px;">
                ${abilityTogglesHtml}
              </div>
            </details>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px;">7. Artisan Tools &amp; Workbench Proximity</div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:8px;">
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-require-tools" ${getSafeSetting("requireTradeTools", true) !== false ? "checked" : ""}> Require Trade Tools</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-tiered-tools" ${gmSettings.enforceTieredTools !== false ? "checked" : ""}> Tiered Tools (MW Needs MW)</label>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-require-station" ${getSafeSetting("requireCraftingStation", false) === true ? "checked" : ""}> Require Nearby Station</label>
            </div>
            <div style="display:grid; grid-template-columns: 0.7fr 1.3fr; gap:8px; align-items:end; margin-bottom:8px;">
              <div>
                <label class="aeris-field-label">Station Range (ft)</label>
                <input type="number" id="gm-station-range" value="${getSafeSetting("craftingStationRange", 15)}" min="5" max="200">
              </div>
              <div style="display:flex; gap:6px; align-items:end;">
                <div style="flex:1;">
                  <label class="aeris-field-label">Tag Selected Token / Tile as Station</label>
                  <select id="gm-tag-station-type">
                    <option value="universal">Universal Workshop</option>
                    ${Object.entries(WORKBENCH_STATION_RULES).filter(([k]) => k !== "general").map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}
                  </select>
                </div>
                <button type="button" id="gm-tag-station-btn" class="aeris-btn-mini" style="height:28px;">🏷️ Tag</button>
              </div>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:6px; border-top:1px solid var(--aeris-border);">
              <span style="font-size:0.8em; color:var(--aeris-text-muted);">Compendium holds Standard, Masterwork (+20) &amp; Runeforged (+50) tools for all trades:</span>
              <button type="button" id="gm-open-tools-compendium-btn" class="aeris-btn-mini" style="white-space:nowrap;">📦 Open / Seed Tools Compendium</button>
            </div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px;">8. Source Compendiums — ${currentDisc.label} (${currentDisc.categoryLabel})</div>
            <p style="font-size:0.8em; color:var(--aeris-text-muted); margin:0 0 8px 0;">Select equipment packs for <strong>${currentDisc.type}</strong> (leave unchecked for smart defaults):</p>
            <div class="aeris-pack-grid">
              ${primaryPacks.map(p => renderPackCb(p, "gm-pack-cb", activePacks)).join("")}
            </div>
            ${otherPacks.length > 0 ? `
              <details class="aeris-details" style="margin-top:8px;">
                <summary>Other / Non-Equipment Packs (${otherPacks.length})</summary>
                <div class="aeris-pack-grid" style="margin-top:6px;">
                  ${otherPacks.map(p => renderPackCb(p, "gm-pack-cb", activePacks)).join("")}
                </div>
              </details>
            ` : ""}
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px; color:var(--aeris-magic);">9. Source Compendiums — Wondrous &amp; Arcane Creation Tab</div>
            <p style="font-size:0.8em; color:var(--aeris-text-muted); margin:0 0 8px 0;">Select packs searched by the <strong>🔮 Wondrous &amp; Arcane</strong> tab (leave unchecked for smart defaults):</p>
            <div class="aeris-pack-grid">
              ${primaryPacks.map(p => renderPackCb(p, "gm-wondrous-pack-cb", activeWondrousPacks)).join("")}
            </div>
          </div>
        </form>
      `,
      buttons: [
        {
          action: "reset",
          label: "Reset Defaults",
          callback: async () => {
            await setSafeSetting("workshopGmConfig", foundry.utils.deepClone(DEFAULT_WORKSHOP_GM_CONFIG));
            CompendiumCache.invalidate();
            ui.notifications.info("Workshop settings reset to defaults.");
            this.render();
          }
        },
        {
          action: "save",
          label: "Save Workshop Settings",
          default: true,
          callback: async (event, button, dialog) => {
            const el = dialog.element;
            const checked = (sel) => Boolean(el.querySelector(sel)?.checked);
            const numInt = (sel, def) => {
              const v = parseInt(el.querySelector(sel)?.value, 10);
              return Number.isFinite(v) ? v : def;
            };
            const numFloat = (sel, def) => {
              const v = parseFloat(el.querySelector(sel)?.value);
              return Number.isFinite(v) ? v : def;
            };

            const nextDisabledAbilities = {};
            el.querySelectorAll(".gm-ability-cb").forEach(cb => {
              if (!cb.checked) nextDisabledAbilities[cb.value] = true;
            });

            await setSafeSetting("workshopGmConfig", {
              ...gmSettings,
              enableIndependentFacets: checked("#gm-en-facets"),
              enableWondrousNumericVariance: checked("#gm-en-wond-var"),
              enableRoughWork: checked("#gm-en-rough"),
              roughWorkThreshold: numInt("#gm-rough-thresh", 50),
              roughWorkProgressPct: numInt("#gm-rough-pct", 40),
              flawBoonEnabled: checked("#gm-flaw-boon-cb"),
              allowHighPowerEurekaMods: checked("#gm-en-hp-eureka"),
              eurekaSpeedMult: numFloat("#gm-eureka-mult", 1.5),
              enablePf1eAbilities: checked("#gm-en-abilities"),
              enableWondrousCrafting: checked("#gm-en-wondrous"),
              wondrousCrossoverMinRank: numInt("#gm-wond-cross-rank", 50),
              enableEnhancedAlchemy: checked("#gm-en-enh-alch"),
              enableAlchemyInfusions: checked("#gm-en-alch-inf"),
              enableAlchemyBatchYield: checked("#gm-en-alch-yield"),
              alchemyMaxPotionSpellLevel: Math.max(1, Math.min(6, numInt("#gm-alch-max-sl", 3))),
              calligraphyControlsScrolls: checked("#gm-cal-scrolls"),
              enableIlluminatedScrolls: checked("#gm-en-illum-scrolls"),
              strictCraftExclusivity: checked("#gm-strict-excl"),
              gateWorkshopTabsBySkill: checked("#gm-gate-tabs"),
              enableWandStaffBuilder: checked("#gm-en-wands"),
              enableMasterVenomcraft: checked("#gm-en-venom"),
              enforceTieredTools: checked("#gm-tiered-tools"),
              deductCraftingGold: checked("#gm-deduct-gold"),
              enable1HourShift: checked("#gm-shift-1h"),
              enable4HourShift: checked("#gm-shift-4h"),
              enable8HourShift: checked("#gm-shift-8h"),
              enableWeeklyShift: checked("#gm-shift-56h"),
              salvageMinutesLight: Math.max(1, numInt("#gm-salv-light", 15)),
              salvageMinutesHeavy: Math.max(1, numInt("#gm-salv-heavy", 30)),
              disenchantMinutes: Math.max(1, numInt("#gm-disench-min", 30)),
              mundaneSpeedDivisor: numInt("#gm-mundane-div", 1500),
              magicSpeedDivisor: numInt("#gm-magic-div", 300),
              maxRankMasteryMult: numFloat("#gm-max-mastery", 3.0),
              facetOwnRollWeight: numInt("#gm-facet-weight", 65),
              abilityMaxSpeedBonus: numFloat("#gm-cap-speed", 1.5),
              abilityMaxGoldDiscountPct: numInt("#gm-cap-disc", 15),
              abilityMaxExtraStrikes: numInt("#gm-cap-strikes", 2),
              abilityMaxBoonBonus: numInt("#gm-cap-boon", 10),
              disabledAbilities: nextDisabledAbilities,
              successStepMos: numInt("#gm-step-mos", 50),
              failureStepMof: numInt("#gm-step-mof", 40),
              simpleMundaneDc: numInt("#gm-dc-simple", 120),
              martialMundaneDc: numInt("#gm-dc-martial", 150),
              exoticMundaneDc: numInt("#gm-dc-exotic", 180),
              standardToolDc: numInt("#gm-dc-tool-std", 130),
              masterworkToolDc: numInt("#gm-dc-tool-mw", 185),
              magicToolDc: numInt("#gm-dc-tool-mag", 245),
              magicBaseDc: numInt("#gm-dc-magbase", 220),
              magicLinear: numInt("#gm-dc-maglin", 15),
              magicQuad: numInt("#gm-dc-magquad", 5),
              magicRushedDc: numInt("#gm-dc-magrush", 50),
              wondrousBaseDc: numInt("#gm-dc-wondbase", 150),
              wondrousClStep: numInt("#gm-dc-wondcl", 10),
              wondrousMissingPrereqDc: numInt("#gm-dc-wondpre", 50),
              backlashSeverityMult: numFloat("#gm-backlash-mult", 1.0),
              hardnessSoakEnabled: checked("#gm-hardness-soak"),
              failMode: el.querySelector("#gm-fail-mode")?.value || "strikes",
              strikeThresholdType: el.querySelector("#gm-strike-type")?.value || "fixed",
              fixedStrikes: numInt("#gm-fixed-strikes", 3),
              limitBreakMinRank: numInt("#gm-lb-rank", 100),
              limitBreakMaxDaily: numInt("#gm-lb-daily", 1)
            });

            await setSafeSetting("requireTradeTools", checked("#gm-require-tools"));
            await setSafeSetting("requireCraftingStation", checked("#gm-require-station"));
            await setSafeSetting("craftingStationRange", Math.max(5, numInt("#gm-station-range", 15)));

            savedPacksMap[currentDisc.type] = Array.from(el.querySelectorAll(".gm-pack-cb:checked")).map(cb => cb.value);
            savedPacksMap.wondrous = Array.from(el.querySelectorAll(".gm-wondrous-pack-cb:checked")).map(cb => cb.value);
            await setSafeSetting("craftCompendiums", savedPacksMap);
            CompendiumCache.invalidate();

            ui.notifications.info("Updated GM Workshop Control Center settings!");
            this.render();
          }
        }
      ]
    });

    gmDialog.addEventListener("render", () => {
      const el = gmDialog.element;
      if (!el) return;
      el.querySelector("#gm-tag-station-btn")?.addEventListener("click", async () => {
        const stType = el.querySelector("#gm-tag-station-type")?.value || "universal";
        await tagSelectedPlaceableAsStation(stType);
      });
      el.querySelector("#gm-open-tools-compendium-btn")?.addEventListener("click", async () => {
        await ensureArtisanToolsCompendium({ openAfter: true, notify: true });
      });
      el.querySelector("#gm-open-craft-effects-btn")?.addEventListener("click", () => {
        openGmHomebrewImporter({ tab: "craftRules", onChanged: () => this.render() });
      });
    });

    gmDialog.render({ force: true });
  }
}