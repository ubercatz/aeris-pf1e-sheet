/**
 * @file scripts/artisan-tools-registry.mjs
 * Required Artisan Trade Tools, Workbench/Station/Region Proximity Engine,
 * and Auto-Seeded PF1e v12 World Compendium for Standard / Masterwork / Magical Tools.
 */

export const MODULE_ID = "pf1-altsheet-reworked";
export const TOOLS_COMPENDIUM_NAME = "pf1-d200-artisan-tools";
export const TOOLS_COMPENDIUM_COLLECTION = `world.${TOOLS_COMPENDIUM_NAME}`;

/**
 * Unified default configuration for the GM Workshop Control Center.
 * Every tunable parameter, feature toggle, and stacking cap lives here.
 */
export const DEFAULT_WORKSHOP_GM_CONFIG = {
  // Master Feature Toggles
  enableIndependentFacets: true,
  enableWondrousNumericVariance: true,
  enableRoughWork: true,
  roughWorkThreshold: 50,
  roughWorkProgressPct: 40,
  flawBoonEnabled: true,
  eurekaSpeedMult: 1.5,
  enablePf1eAbilities: true,
  enableWondrousCrafting: true,
  wondrousCrossoverMinRank: 50,
  enableEnhancedAlchemy: true,
  enableAlchemyInfusions: true,
  enableAlchemyBatchYield: true,
  alchemyMaxPotionSpellLevel: 3,
  calligraphyControlsScrolls: true,
  enableIlluminatedScrolls: true,
  strictCraftExclusivity: true,
  gateWorkshopTabsBySkill: true,
  enableWandStaffBuilder: true,
  enableMasterVenomcraft: true,
  enforceTieredTools: true,
  deductCraftingGold: false,
  // Allowed Shift Increments
  enable1HourShift: true,
  enable4HourShift: true,
  enable8HourShift: true,
  enableWeeklyShift: true,
  // Salvage & Disenchant Time Allotment, Calibrated DCs & Proficiency Gate
  salvageMinutesLight: 15,
  salvageMinutesHeavy: 30,
  disenchantMinutes: 30,
  salvageBaseDc: 140,
  disenchantBaseDc: 170,
  salvageRuinMargin: 50,
  requireSalvageProficiency: true,
  // Speed & Variance Tuning
  mundaneSpeedDivisor: 1500,
  magicSpeedDivisor: 300,
  maxRankMasteryMult: 3.0,
  magicBaseGpPerHr: 125,
  wondrousBaseGpPerHr: 125,
  facetOwnRollWeight: 65,
  // PF1e Class / Feat / Trait Stacking Caps
  abilityMaxSpeedBonus: 1.5,
  abilityMaxGoldDiscountPct: 15,
  abilityMaxExtraStrikes: 2,
  abilityMaxBoonBonus: 10,
  disabledAbilities: {},
  customAbilityRules: [],
  // Degrees of Success, Base DCs & Tool DCs
  successStepMos: 50,
  failureStepMof: 40,
  simpleMundaneDc: 120,
  martialMundaneDc: 150,
  exoticMundaneDc: 180,
  standardToolDc: 130,
  masterworkToolDc: 185,
  magicToolDc: 245,
  // Magic, Wondrous & Backlash
  magicBaseDc: 220,
  magicLinear: 15,
  magicQuad: 5,
  magicRushedDc: 50,
  wondrousBaseDc: 150,
  wondrousClStep: 10,
  wondrousMissingPrereqDc: 50,
  backlashSeverityMult: 1.0,
  hardnessSoakEnabled: true,
  // Failure Tolerance & Limit-Breaks
  failMode: "strikes",
  strikeThresholdType: "fixed",
  fixedStrikes: 3,
  limitBreakMinRank: 100,
  limitBreakMaxDaily: 1,
  allowHighPowerEurekaMods: true,
  // Core Mode & Magic Gating Rules (v1.2.0+)
  goldOnlyMode: false,
  mundaneGoldCostPct: 33,
  magicGoldCostPct: 50,
  requireTradeForMagicCrafting: true,
  requireMagicCraftingFeats: false,
  spellcraftMinRankBase: 10,
  spellcraftRankPerEnh: 20,
  spellcraftRankPerCl: 10,
  rankEnhancementCaps: { 50: 1, 80: 2, 110: 3, 140: 4, 170: 5, 200: 10 },
  // Quick Craft (1-Shift Instant Resolution With Full Variance)
  enableQuickCraft: true,
  quickCraftMaxHours: 4,
  // Universal Item Rework / Reforge System (Hard DCs + Per-Trade Coupled Facet Risk)
  enableRework: true,
  reworkBaseDcBonus: 60,        // Added on top of item's base craft DC (D200; /10 in 1x)
  reworkDcEscalation: 35,       // Additional DC per prior rework on the same item
  reworkExtraFacetDcStep: 25,   // Additional DC per extra coupled facet exposed on the anvil
  reworkMaxPerItem: 2,          // Hard cap on reworks per item (1-5)
  reworkCostPct: 30,            // % of item GP value in gold/materials per rework attempt
  reworkExtraFacetMode: "player_picks", // "player_picks" | "random_coupled"
  reworkMinFacetsByTrade: {
    weapon: 2,
    armor: 2,
    bow: 2,
    firearm: 2,
    leather: 2,
    clothing: 2,
    jewelry: 2,
    wondrous: 2,
    carpentry: 1,
    alchemy: 1,
    calligraphy: 1,
    poison: 1
  },
  // GM Governing Skill Overrides (Workshop Trades + Salvage / Disenchant)
  tradeSkillOverrides: {},
  salvageSkillOverrides: {}
};

export function getWorkshopGmConfig() {
  try {
    const saved = game.settings.get(MODULE_ID, "workshopGmConfig") || {};
    return {
      ...DEFAULT_WORKSHOP_GM_CONFIG,
      ...saved,
      disabledAbilities: { ...(saved.disabledAbilities || {}) },
      customAbilityRules: Array.isArray(saved.customAbilityRules) ? saved.customAbilityRules : [],
      reworkMinFacetsByTrade: {
        ...DEFAULT_WORKSHOP_GM_CONFIG.reworkMinFacetsByTrade,
        ...(saved.reworkMinFacetsByTrade || {})
      },
      tradeSkillOverrides: { ...(saved.tradeSkillOverrides || {}) },
      salvageSkillOverrides: { ...(saved.salvageSkillOverrides || {}) },
      rankEnhancementCaps: {
        ...DEFAULT_WORKSHOP_GM_CONFIG.rankEnhancementCaps,
        ...(saved.rankEnhancementCaps || {})
      }
    };
  } catch (e) {
    return { ...DEFAULT_WORKSHOP_GM_CONFIG, disabledAbilities: {}, customAbilityRules: [] };
  }
}

/**
 * Required tool definitions for each smart trade category + Magic Enchanting.
 * Patterns match both native Pathfinder 1e kits/tools AND our custom tools.
 */
export const TRADE_TOOL_REQUIREMENTS = {
  weapon: {
    toolName: "Weaponsmith's Tools",
    pattern: /(weaponsmith.*tool|blacksmith.*hammer|blacksmith.*tool|hammer\s*&\s*tongs|smithing\s*tools|forging\s*tools|artisan's\s*tools.*(weapon|blade|smith|blacksmith|metal))/i,
    basePrice: 15,
    weight: 5,
    img: "icons/svg/sword.svg",
    desc: "Precision forging hammer, tongs, fuller dies, whetstones, and tempering files for crafting weapons and forged ironwork."
  },
  armor: {
    toolName: "Armorer's Tools",
    pattern: /(armorer.*tool|armorsmith.*tool|blacksmith.*hammer|blacksmith.*tool|hammer\s*&\s*tongs|smithing\s*tools|forging\s*tools|artisan's\s*tools.*(armor|shield|mail|smith|blacksmith|metal))/i,
    basePrice: 15,
    weight: 6,
    img: "icons/svg/shield.svg",
    desc: "Planishing hammers, tongs, rivet punches, shears, and dishing stakes for forging metal armor, shields, and iron hardware."
  },
  bow: {
    toolName: "Bowyer's & Fletcher's Kit",
    pattern: /(bowyer|fletcher|fletching\s*kit|archery\s*tool|artisan's\s*tools.*(bow|fletch|arch))/i,
    basePrice: 10,
    weight: 4,
    img: "icons/tools/scribal/ink-quill-red.webp",
    desc: "Drawknives, tillering gauges, sinew scrapers, and fletching jigs required for crafting bows and arrows."
  },
  firearm: {
    toolName: "Gunsmith's Kit",
    pattern: /(gunsmith.*kit|gunsmith.*tool|firearm.*tool|artisan's\s*tools.*(firearm|gun))/i,
    basePrice: 15,
    weight: 2,
    img: "icons/svg/target.svg",
    desc: "Small files, barrel reamers, powder measures, and bullet molds required for firearm craftsmanship."
  },
  alchemy: {
    toolName: "Alchemist's Lab / Kit",
    pattern: /(alchemist.*lab|alchemist.*kit|alchemical\s*kit|apothecary.*kit|brewer.*kit|artisan's\s*tools.*(alchem|brew|herbal|potion))/i,
    basePrice: 40,
    weight: 5,
    img: "icons/svg/acid.svg",
    desc: "Glass retorts, alembics, mortar and pestle, and brass scales required for alchemy, potions, and brewing."
  },
  poison: {
    toolName: "Poisoner's Kit",
    pattern: /(poisoner.*kit|poison.*kit|toxicolog.*kit|alchemist.*lab|alchemist.*kit|artisan's\s*tools.*poison)/i,
    basePrice: 50,
    weight: 3,
    img: "icons/svg/acid.svg",
    desc: "Stoppered glass phials, fine syringes, filter cloth, and protective gloves for safely extracting toxins."
  },
  calligraphy: {
    toolName: "Calligrapher's Quill & Runic Inkwell",
    pattern: /(calligraph.*quill|runic\s*inkwell|calligraph.*kit|scribe.*kit|scroll.*kit|artisan's\s*tools.*(calligraph|scroll|scribe|rune))/i,
    basePrice: 25,
    weight: 2,
    img: "icons/tools/scribal/ink-quill-red.webp",
    desc: "Silver-nibbed quills, alchemical lampblack and arcane inks, parchment press, and fine ruling pens for scribing scrolls, spellbooks, and glyphs."
  },
  leather: {
    toolName: "Leatherworker's & Cobbler's Kit",
    pattern: /(leatherwork.*kit|leatherwork.*tool|cobbler.*kit|cobbler.*tool|tanner.*tool|saddler.*tool|artisan's\s*tools.*(leather|cobbler|shoe|tan|saddle))/i,
    basePrice: 10,
    weight: 4,
    img: "icons/svg/item-bag.svg",
    desc: "Stitching awls, skiving knives, wooden lasts, and waxed sinew thread for leather armor, boots, belts, and saddlery."
  },
  clothing: {
    toolName: "Tailor's & Weaver's Kit",
    pattern: /(tailor.*kit|tailor.*tool|weaver.*kit|sewing\s*kit|clothier.*kit|artisan's\s*tools.*(cloth|tailor|weav|textile))/i,
    basePrice: 8,
    weight: 2,
    img: "icons/svg/item-bag.svg",
    desc: "Shears, bone needles, measuring tapes, thimbles, and chalk for tailoring cloaks, robes, garments, and textiles."
  },
  carpentry: {
    toolName: "Carpenter's & Woodcarver's Tools",
    pattern: /(carpenter.*tool|woodcarv.*tool|woodwork.*tool|cooper.*tool|shipwright.*tool|runecarver.*lathe|wandcraft.*kit|staffwright.*tool|focus\s*chisel|artisan's\s*tools.*(carpent|wood|cooper|ship|wain|wand|staff|rod|carv))/i,
    basePrice: 12,
    weight: 5,
    img: "icons/svg/chest.svg",
    desc: "Hand saws, wood planes, turning chisels, crystal-setting gouges, and squares for woodcraft, instruments, wands, and staves."
  },
  jewelry: {
    toolName: "Jeweler's Loupe & Engraving Kit",
    pattern: /(jeweler.*kit|jeweler.*tool|jeweler.*loupe|goldsmith.*tool|clockwork.*tool|tinker.*tool|glassblow.*tool|artisan's\s*tools.*(jewel|gem|gold|silver|glass|clock|ring))/i,
    basePrice: 25,
    weight: 2,
    img: "icons/svg/coins.svg",
    desc: "Magnifying loupes, fine files, prong setters, and micro-engravers for rings, amulets, jewelry, glass, and clockwork."
  },
  traps: {
    toolName: "Trapmaker's & Engineer's Kit",
    pattern: /(trapmak.*kit|trap.*tool|engineer.*kit|engineer.*tool|siege.*tool|thieves.*tool|mason.*tool|artisan's\s*tools.*(trap|siege|engineer|mason|min))/i,
    basePrice: 25,
    weight: 5,
    img: "icons/svg/trap.svg",
    desc: "Tension springs, calipers, wire cutters, plumb lines, and pry bars for traps, masonry, and engineering."
  },
  scribe: {
    toolName: "Calligrapher's & Scribe's Kit",
    pattern: /(calligraph.*kit|calligraph.*quill|scribe.*kit|bookbind.*kit|cartograph.*kit|potter.*tool|painter.*kit|artisan's\s*tools.*(calligraph|book|scribe|paint|potter|map))/i,
    basePrice: 10,
    weight: 2,
    img: "icons/tools/scribal/ink-quill-red.webp",
    desc: "Fine quills, lampblack inks, bone folders, pigments, and ruling pens for books, maps, and ceramics."
  },
  cooking: {
    toolName: "Chef's Utensils & Provisioner's Kit",
    pattern: /(chef.*utensil|cook.*kit|cook.*utensil|provisioner.*kit|mess\s*kit|healer's\s*kit|fishing\s*tackle|artisan's\s*tools.*(cook|bake|chef|butcher|fish|farm|heal))/i,
    basePrice: 8,
    weight: 4,
    img: "icons/svg/item-bag.svg",
    desc: "Cast-iron cookware, cleavers, spice tins, and trade utensils for cooking, provisioning, and field trades."
  },
  magic: {
    toolName: "Arcane Etcher",
    pattern: /(arcane\s*etcher|runecarver's\s*chisel|enchanting\s*stylus|arcane\s*scribe)/i,
    basePrice: 150,
    weight: 1,
    img: "icons/tools/scribal/ink-quill-red.webp",
    desc: "A finely balanced crystal-tipped etching stylus used to inscribe arcane resonance matrices onto masterwork gear."
  }
};

/**
 * Workbench / Station / Scene Region requirements per trade category.
 * Only enforced when the GM enables `requireCraftingStation` (OFF by default).
 */
export const WORKBENCH_STATION_RULES = {
  weapon: {
    label: "Forge / Anvil / Weaponsmith's Bench",
    pattern: /\b(forge|anvil|smithy|weaponsmith|blacksmith|foundry|armory|furnace|hearth|workbench)\b/i
  },
  armor: {
    label: "Forge / Anvil / Armorer's Bench",
    pattern: /\b(forge|anvil|smithy|armorer|blacksmith|foundry|armory|furnace|hearth|workbench)\b/i
  },
  bow: {
    label: "Bowyer's Bench / Carpentry Table",
    pattern: /\b(bowyer|fletcher|carpenter|woodwork|workbench|workshop|sawmill)\b/i
  },
  firearm: {
    label: "Gunsmith's Bench / Tinker's Forge",
    pattern: /\b(gunsmith|tinker|engineer|forge|anvil|workbench|workshop)\b/i
  },
  alchemy: {
    label: "Alchemy Lab / Apothecary Table",
    pattern: /\b(alchem|laboratory|lab|apothecary|cauldron|brewery|distillery|still|workbench)\b/i
  },
  poison: {
    label: "Alchemy Lab / Poisoner's Table",
    pattern: /\b(poison|alchem|laboratory|lab|apothecary|workbench|workshop)\b/i
  },
  calligraphy: {
    label: "Scriptorium / Runic Writing Desk",
    pattern: /\b(scriptorium|desk|library|study|scribe|calligraph|arcane|sanctum|workbench|workshop)\b/i
  },
  leather: {
    label: "Tanner's Rack / Cobbler's Bench",
    pattern: /\b(tanner|leather|cobbler|saddler|workbench|workshop|rack)\b/i
  },
  clothing: {
    label: "Tailor's Table / Weaving Loom",
    pattern: /\b(loom|tailor|weaver|sewing|clothier|workbench|workshop)\b/i
  },
  carpentry: {
    label: "Carpentry Bench / Carving Lathe / Sawmill",
    pattern: /\b(carpenter|woodwork|sawmill|lumber|shipyard|wand|staff|lathe|carv|runeforge|workbench|workshop)\b/i
  },
  jewelry: {
    label: "Jeweler's Bench / Glass Kiln",
    pattern: /\b(jeweler|goldsmith|silversmith|clockwork|tinker|kiln|glass|workbench|workshop)\b/i
  },
  traps: {
    label: "Engineering Bench / Siege Yard",
    pattern: /\b(engineer|trap|siege|mechanic|tinker|forge|workbench|workshop)\b/i
  },
  scribe: {
    label: "Scriptorium / Writing Desk / Kiln",
    pattern: /\b(desk|scriptorium|library|study|scribe|pottery|kiln|studio|workbench)\b/i
  },
  cooking: {
    label: "Kitchen / Hearth / Campfire",
    pattern: /\b(kitchen|hearth|campfire|firepit|oven|stove|bakery|galley|inn|tavern|hearthfire)\b/i
  },
  magic: {
    label: "Arcane Sanctum / Enchanting Circle",
    pattern: /\b(arcane|enchant|sanctum|altar|circle|runeforge|leyline|ritual|laboratory|workshop)\b/i
  },
  general: {
    label: "Crafting Workbench / Workshop",
    pattern: /\b(workbench|workshop|forge|anvil|lab|smithy|craft|studio|desk|table)\b/i
  }
};

const TOOL_TIER_RANKS = {
  none: 0,
  missing: 0,
  standard: 1,
  masterwork: 2,
  magic: 3
};

/**
 * Evaluates whether the actor carries a valid tool for `tradeType` meeting `requiredTier`
 * ("none" | "standard" | "masterwork" | "magic"), returning the highest tier owned.
 */
export function evaluateActorTradeTool(actor, tradeType, requiredTier = "standard") {
  const req = TRADE_TOOL_REQUIREMENTS[tradeType];
  const minRank = TOOL_TIER_RANKS[requiredTier] ?? 1;

  const formatRequiredName = () => {
    if (!req || minRank <= 0) return "None";
    if (minRank === 3) return `Runeforged ${req.toolName}`;
    if (minRank === 2) return `Masterwork ${req.toolName}`;
    return req.toolName;
  };

  if (!req) {
    return {
      required: false,
      requiredTier: "none",
      satisfied: true,
      toolName: "None",
      requiredToolLabel: "None",
      matchedItem: null,
      tier: "none",
      checkBonus: 0,
      speedMult: 1.0
    };
  }

  const inventory = actor?.items?.contents || [];
  let best = null;
  let bestRank = -1;

  for (const item of inventory) {
    if ((item.system?.quantity ?? 1) <= 0) continue;
    if (item.flags?.[MODULE_ID]?.isCraftingProjectItem) continue;

    const flaggedTrade = item.flags?.[MODULE_ID]?.artisanTrade;
    const isTradeMatch = flaggedTrade === tradeType
      || flaggedTrade === "universal"
      || req.pattern.test(item.name || "");

    // Generic PF1e "Artisan's Tools" (unspecialized) can satisfy non-magic/non-alchemy/non-firearm trades
    const isGenericArtisan = !["magic", "alchemy", "firearm", "poison"].includes(tradeType)
      && /\bartisan's\s*tools\b/i.test(item.name || "");

    if (!isTradeMatch && !isGenericArtisan) continue;

    const flaggedTier = item.flags?.[MODULE_ID]?.toolTier;
    const nameLow = String(item.name || "").toLowerCase();
    const enh = Number(item.system?.enh || 0);
    const isMagic = flaggedTier === "magic"
      || enh > 0
      || /\b(aetheric|runeforged|enchanted|arcane-forged|mythic|grandmaster)\b/i.test(nameLow);
    const isMasterwork = !isMagic && (
      flaggedTier === "masterwork"
      || item.system?.masterwork === true
      || /\bmasterwork\b/i.test(nameLow)
    );

    const tierRank = isMagic ? 3 : isMasterwork ? 2 : 1;
    if (tierRank > bestRank) {
      bestRank = tierRank;
      best = {
        item,
        tierRank,
        tier: isMagic ? "magic" : isMasterwork ? "masterwork" : "standard",
        checkBonus: isMagic ? 50 : isMasterwork ? 20 : 0,
        speedMult: isMagic ? 1.25 : 1.0
      };
    }
  }

  if (!best) {
    return {
      required: minRank > 0,
      requiredTier,
      satisfied: minRank === 0,
      toolName: req.toolName,
      requiredToolLabel: formatRequiredName(),
      matchedItem: null,
      tier: "missing",
      checkBonus: 0,
      speedMult: 1.0
    };
  }

  const meetsTier = best.tierRank >= minRank;
  return {
    required: minRank > 0,
    requiredTier,
    satisfied: meetsTier,
    tierInsufficient: !meetsTier,
    toolName: req.toolName,
    requiredToolLabel: formatRequiredName(),
    matchedItem: best.item,
    tier: best.tier,
    checkBonus: best.checkBonus,
    speedMult: best.speedMult
  };
}

/**
 * Generates craftable Standard, Masterwork, and Runeforged tool blueprints
 * for a discipline so every Craft / Profession can craft and upgrade its own tools.
 * No catch-22: Standard tools require NO tool; Masterwork tools require only a Standard tool
 * (with a tougher DC & refined stock); Runeforged tools require a Masterwork tool.
 */
export function buildToolBlueprintsForDiscipline(disciplineType, actorRank = 0) {
  const gmConfig = getWorkshopGmConfig();
  const stdDc = gmConfig.standardToolDc ?? 130;
  const mwDc = gmConfig.masterworkToolDc ?? 185;
  const magDc = gmConfig.magicToolDc ?? 245;

  const tradeKeys = [];
  if (disciplineType === "general") {
    for (const k of Object.keys(TRADE_TOOL_REQUIREMENTS)) {
      if (k !== "magic") tradeKeys.push(k);
    }
    tradeKeys.push("magic");
  } else if (TRADE_TOOL_REQUIREMENTS[disciplineType]) {
    tradeKeys.push(disciplineType);
    // Allow technical/metal/alchemical/magical trades to craft Arcane Etchers as well
    if (["weapon", "armor", "jewelry", "traps", "alchemy", "scribe", "calligraphy", "carpentry"].includes(disciplineType)) {
      tradeKeys.push("magic");
    }
  }

  const metalTrades = new Set(["weapon", "armor", "firearm", "traps", "magic"]);
  const woodTrades = new Set(["bow", "carpentry"]);
  const leatherTrades = new Set(["leather", "clothing"]);

  const blueprints = [];
  for (const tradeKey of tradeKeys) {
    const def = TRADE_TOOL_REQUIREMENTS[tradeKey];
    if (!def) continue;

    const baseGp = def.basePrice || 15;
    const mwkGp = baseGp + 150;
    const magicGp = Math.max(1200, (baseGp + 55) * 20);

    const makeIngredients = (tier) => {
      const isRef = tier !== "standard";
      const list = [];
      if (tradeKey === "magic") {
        list.push({
          label: isRef ? "Refined Steel Ingot" : "Steel Ingot",
          pattern: isRef ? /refined.*(steel|iron|metal|ingot)/i : /(steel|iron|metal|ingot)/i,
          qty: isRef ? 2 : 1,
          unitWeight: 1.5
        });
        list.push({
          label: "Quartz / Crystal / Glass",
          pattern: /(quartz|crystal|glass|gem|lens|prism)/i,
          qty: isRef ? 2 : 1,
          unitWeight: 0.5
        });
      } else if (metalTrades.has(tradeKey)) {
        list.push({
          label: isRef ? "Refined Steel Ingot" : "Steel Ingot",
          pattern: isRef ? /refined.*(steel|iron|metal|ingot)/i : /(steel|iron|metal|ingot)/i,
          qty: isRef ? 2 : 1,
          unitWeight: 2.0
        });
        list.push({
          label: isRef ? "Refined Crafting Timber" : "Crafting Timber / Wood",
          pattern: isRef ? /refined.*(wood|timber|lumber|haft)/i : /(wood|timber|lumber|haft)/i,
          qty: 1,
          unitWeight: 1.5
        });
      } else if (woodTrades.has(tradeKey)) {
        list.push({
          label: isRef ? "Refined Crafting Timber" : "Crafting Timber / Wood",
          pattern: isRef ? /refined.*(wood|timber|lumber|haft)/i : /(wood|timber|lumber|haft)/i,
          qty: isRef ? 2 : 1,
          unitWeight: 2.0
        });
        list.push({
          label: isRef ? "Refined Steel Ingot" : "Steel Ingot / Metal",
          pattern: isRef ? /refined.*(steel|iron|metal|ingot)/i : /(steel|iron|metal|ingot|scrap)/i,
          qty: 1,
          unitWeight: 1.0
        });
      } else if (leatherTrades.has(tradeKey)) {
        list.push({
          label: isRef ? "Refined Treated Leather" : "Treated Leather / Cloth",
          pattern: isRef ? /refined.*(leather|hide|cloth|silk)/i : /(leather|hide|pelt|cloth|linen|silk|thread)/i,
          qty: isRef ? 2 : 1,
          unitWeight: 1.0
        });
        list.push({
          label: "Steel Ingot / Needle Fittings",
          pattern: /(steel|iron|metal|ingot|mechanism|scrap|needle)/i,
          qty: 1,
          unitWeight: 0.5
        });
      } else {
        // Alchemy, Poison, Jewelry, Scribe, Cooking
        list.push({
          label: isRef ? "Refined Steel Ingot / Brass Fittings" : "Metal / Mechanical Fittings",
          pattern: isRef ? /refined.*(steel|iron|metal|ingot)/i : /(steel|iron|metal|ingot|mechanism|scrap|brass|glass|vial)/i,
          qty: isRef ? 2 : 1,
          unitWeight: 1.0
        });
        list.push({
          label: "Glass / Reagent / Trade Stock",
          pattern: /(glass|crystal|quartz|reagent|herb|wood|timber|leather|ink|clay|salt)/i,
          qty: isRef ? 2 : 1,
          unitWeight: 0.5
        });
      }

      if (tier === "magic") {
        list.push({
          label: "Arcane Residue",
          pattern: /(arcane residue|enchanting dust|arcane dust)/i,
          qty: 4,
          unitWeight: 0.1
        });
      }
      return list;
    };

    const pushToolBp = ({ idSuffix, name, toolTier, requiredToolTier, dc, targetPrice, weight, minRanks }) => {
      if (actorRank < minRanks) return;
      blueprints.push({
        _id: `tool_${tradeKey}_${idSuffix}`,
        name,
        _searchName: `${name} tool kit ${tradeKey}`.toLowerCase(),
        _priceGp: targetPrice,
        img: def.img,
        isToolBlueprint: true,
        toolTradeKey: tradeKey,
        toolTier,
        requiredToolTier,
        toolDisplayName: name,
        toolDesc: def.desc,
        toolIngredients: makeIngredients(toolTier),
        dc,
        computedDc: dc,
        targetPrice,
        weight,
        system: {
          price: { base: targetPrice, unit: "gp" },
          weight: { value: weight }
        }
      });
    };

    // 1. Standard Tool: No tool required to craft (bootstrappable!)
    pushToolBp({
      idSuffix: "standard",
      name: def.toolName,
      toolTier: "standard",
      requiredToolTier: "none",
      dc: tradeKey === "magic" ? stdDc + 20 : stdDc,
      targetPrice: baseGp,
      weight: def.weight,
      minRanks: tradeKey === "magic" ? 20 : 0
    });

    // 2. Masterwork Tool: Requires ONLY a Standard Tool (NOT Masterwork!), tougher DC & refined stock
    pushToolBp({
      idSuffix: "masterwork",
      name: `Masterwork ${def.toolName}`,
      toolTier: "masterwork",
      requiredToolTier: "standard",
      dc: tradeKey === "magic" ? mwDc + 20 : mwDc,
      targetPrice: mwkGp,
      weight: def.weight,
      minRanks: tradeKey === "magic" ? 30 : 10
    });

    // 3. Runeforged Tool: Requires Masterwork Tool + Arcane Residue + high skill
    pushToolBp({
      idSuffix: "magic",
      name: `Runeforged ${def.toolName}`,
      toolTier: "magic",
      requiredToolTier: "masterwork",
      dc: magDc,
      targetPrice: magicGp,
      weight: Math.max(0.5, Number((def.weight * 0.5).toFixed(1))),
      minRanks: 50
    });
  }

  // 4. Field Patch Kit / Whetstone (5-use dungeon supply for D200 Core 5-Minute Field Patch!)
  if (["weapon", "armor", "bows", "firearm", "leather", "clothing", "carpentry", "traps", "general"].includes(disciplineType)) {
    blueprints.push({
      _id: `tool_${disciplineType}_field_patch_kit`,
      name: "Field Patch Kit / Whetstone (5 Uses)",
      _searchName: "field patch kit whetstone repair oil straps maintenance supply",
      _priceGp: 5,
      img: "icons/tools/smithing/stone-whetstone-grey.webp",
      isToolBlueprint: true,
      isFieldPatchKit: true,
      toolTradeKey: disciplineType,
      toolTier: "standard",
      requiredToolTier: "none",
      toolDisplayName: "Field Patch Kit / Whetstone",
      toolDesc: "Compact bundle of whetstone, buckle straps, rivet pins, and oil. Consumes 1 use per 5-Minute Field Patch to temporarily suppress Combat Wear Marks mid-dungeon.",
      toolIngredients: [{ key: "steel", label: "Raw Metal / Leather Scrap", qty: 1 }],
      dc: Math.max(100, stdDc - 20),
      computedDc: Math.max(100, stdDc - 20),
      targetPrice: 5,
      weight: 1,
      system: {
        price: { base: 5, unit: "gp" },
        weight: { value: 1 }
      }
    });
  }

  return blueprints;
}

/**
 * Single source of truth for Pathfinder 1e crafting feats, class features, and traits.
 * Drives live Workshop bonuses, Item Sheet annotations, In-App Reference, and GM toggles.
 */
export const PF1E_CRAFTING_ABILITY_RULES = [
  {
    id: "instant_alchemy",
    label: "Instant Alchemy",
    source: "Alchemist 18",
    scope: "alchemy",
    scopeLabel: "Alchemy & Poison",
    pattern: /\binstant\s*alchemy\b/i,
    supersedes: ["swift_alchemy"],
    speedBonus: 0.65,
    boonRangeBonus: 5,
    summary: "+0.65× speed & +5 Nat Boon range on Alchemy/Poison (replaces Swift Alchemy)."
  },
  {
    id: "swift_alchemy",
    label: "Swift Alchemy",
    source: "Alchemist 3",
    scope: "alchemy",
    scopeLabel: "Alchemy & Poison",
    pattern: /\bswift\s*alchemy\b/i,
    speedBonus: 0.35,
    summary: "+0.35× crafting speed on Alchemy & Poison projects."
  },
  {
    id: "master_alchemist",
    label: "Master Alchemist",
    source: "Feat",
    scope: "alchemy",
    scopeLabel: "Alchemy & Poison",
    pattern: /\bmaster\s*alchemist\b/i,
    checkBonus: 20,
    speedBonus: 0.50,
    boonRangeBonus: 5,
    summary: "+20 check bonus, +0.50× speed, & +5 Nat Boon range on Alchemy & Poison."
  },
  {
    id: "alchemist_class",
    label: "Alchemist Class",
    source: "Class",
    scope: "alchemy",
    scopeLabel: "Alchemy & Poison",
    itemTypes: ["class"],
    pattern: /\balchemist\b/i,
    speedBonus: 0.15,
    summary: "+0.15× crafting speed specialization on Alchemy & Poison."
  },
  {
    id: "arcane_builder",
    label: "Arcane Builder",
    source: "Wizard Discovery",
    scope: "magic",
    scopeLabel: "Magic Enchanting & Wondrous",
    pattern: /\barcane\s*builder\b/i,
    speedBonus: 0.25,
    summary: "+0.25× crafting speed on Magic Enchanting & Wondrous Item projects."
  },
  {
    id: "master_craftsman",
    label: "Master Craftsman",
    source: "Feat",
    scope: "all",
    scopeLabel: "All Trades, Magic & Wondrous",
    pattern: /\b(master\s*craftsman|father\s*of\s*creation)\b/i,
    checkBonus: 15,
    extraStrikes: 1,
    unlocksMagicCrafting: true,
    unlocksWondrous: true,
    summary: "+15 check bonus, +1 Strike tolerance, and unlocks Magic Enchanting & Wondrous crafting using Craft/Profession."
  },
  {
    id: "forgemaster",
    label: "Forgemaster / Runeforger",
    source: "Cleric Archetype / Feature",
    scope: "metal_or_magic",
    scopeLabel: "Metalwork, Weapons, Armor & Magic",
    pattern: /\b(forgemaster|master\s*smith|runeforger|craftsmith)\b/i,
    checkBonus: 20,
    speedBonus: 0.35,
    extraStrikes: 1,
    backlashReduction: 10,
    summary: "+20 check bonus, +0.35× speed, +1 Strike tolerance, and -10 Arcane Backlash damage on Metalwork & Magic."
  },
  {
    id: "soul_forger",
    label: "Soul Forger / Master Armorer",
    source: "Magus / Fighter Feature",
    scope: "metal_or_magic",
    scopeLabel: "Metalwork, Weapons, Armor & Magic",
    pattern: /\b(soul\s*forger|master\s*armorer)\b/i,
    speedBonus: 0.25,
    extraStrikes: 1,
    boonRangeBonus: 5,
    summary: "+0.25× speed, +1 Strike tolerance, & +5 Nat Boon range on Metalwork & Magic."
  },
  {
    id: "cooperative_crafting",
    label: "Cooperative Crafting / Valet Familiar",
    source: "Feat / Familiar",
    scope: "all",
    scopeLabel: "All Trades, Magic & Wondrous",
    pattern: /\b(cooperative\s*crafting|valet\s*familiar|artisan\s*assistant)\b/i,
    checkBonus: 20,
    speedBonus: 0.35,
    summary: "+20 Aid Another check bonus & +0.35× crafting speed across all projects."
  },
  {
    id: "signature_skill",
    label: "Signature Skill (Craft) / Prodigy",
    source: "Feat",
    scope: "all",
    scopeLabel: "All Trades, Magic & Wondrous",
    pattern: /\b(signature\s*skill.*craft|incredible\s*craftsman|master\s*artisan|prodigy)\b/i,
    speedBonus: 0.25,
    boonRangeBonus: 5,
    summary: "+0.25× speed & +5 Nat Boon range across all crafting disciplines."
  },
  {
    id: "racial_craft",
    label: "Dwarven Craftsman / Master Tinker",
    source: "Racial Trait",
    scope: "metal_or_tech",
    scopeLabel: "Metalwork, Jewelry, Traps & Firearms",
    pattern: /\b(craftsman|dwarven\s*craft|stonecunning|master\s*tinker)\b/i,
    speedBonus: 0.15,
    summary: "+0.15× crafting speed on Metalwork, Jewelry, Traps, and Firearms."
  },
  {
    id: "cost_trait",
    label: "Hedge Magician / Spark of Creation",
    source: "Trait",
    scope: "all",
    scopeLabel: "All Trades, Magic & Wondrous",
    pattern: /\b(hedge\s*magician|spark\s*of\s*creation|eldritch\s*smith|guild\s*artisan)\b/i,
    goldDiscount: 0.05,
    summary: "-5% GP Sink crafting cost (stacking capped by GM settings, default 15% max)."
  },
  {
    id: "craft_wondrous",
    label: "Craft Wondrous / Ring / Rod / Staff / Wand",
    source: "Item Creation Feat",
    scope: "magic",
    scopeLabel: "Wondrous & Arcane Creation",
    pattern: /\b(craft\s*wondrous\s*item|forge\s*ring|craft\s*rod|craft\s*staff|craft\s*wand|craft\s*magic\s*arms)\b/i,
    speedBonus: 0.15,
    unlocksWondrous: true,
    summary: "Unlocks base Spellcraft creation for Wondrous/Arcane items and grants +0.15× creation speed."
  },
  {
    id: "brew_scribe",
    label: "Brew Potion / Scribe Scroll",
    source: "Item Creation Feat",
    scope: "magic",
    scopeLabel: "Potions, Scrolls & Consumables",
    pattern: /\b(brew\s*potion|scribe\s*scroll)\b/i,
    speedBonus: 0.20,
    unlocksWondrous: true,
    summary: "Unlocks Potion/Scroll creation in the Wondrous & Arcane bench and grants +0.20× speed."
  }
];

export const CRAFT_EFFECT_SCOPE_CHOICES = {
  all: "All Trades, Magic & Wondrous",
  mundane: "Mundane & Trade Crafting Only",
  magic: "Magic Enchanting, Potions, Scrolls, Wands & Wondrous",
  alchemy: "Alchemy, Potions & Venomcraft",
  metal_or_magic: "Metalwork (Weapons/Armor) & Magic",
  metal_or_tech: "Metalwork, Jewelry, Traps & Firearms",
  weapon: "Weaponsmith & Ironwork",
  armor: "Armorsmith & Ironwork",
  bow: "Bowyer & Fletcher",
  firearm: "Gunsmith & Firearms",
  poison: "Poison, Venom & Blightcraft",
  calligraphy: "Calligraphy, Scrolls & Runes",
  leather: "Leather, Cobbler & Saddler",
  clothing: "Tailor, Clothier & Weaver",
  carpentry: "Carpentry, Woodcraft & Staffwright",
  jewelry: "Jewelry, Clockwork & Glass",
  traps: "Traps, Siege & Engineering",
  scribe: "Pottery, Sculpture & Ceramics",
  cooking: "Provisioner, Cooking & Hearth",
  wondrous: "Wondrous Items Only"
};

export function formatCraftEffectPills(fx) {
  if (!fx || typeof fx !== "object") return [];
  const parts = [];
  const chk = Number(fx.checkBonus || 0);
  const spd = Number(fx.speedBonus || 0);
  const dcR = Number(fx.dcReduction || 0);
  const discPct = fx.goldDiscountPct !== undefined ? Number(fx.goldDiscountPct || 0) : Math.round(Number(fx.goldDiscount || 0) * 100);
  const strk = Number(fx.extraStrikes || 0);
  const boon = Number(fx.boonRangeBonus || 0);
  const bkl = Number(fx.backlashReduction || 0);
  const tBias = Number(fx.tierBias || 0);
  const yld = Number(fx.batchYieldBonus || 0);
  if (chk) parts.push(`${chk > 0 ? "+" : ""}${chk} Check`);
  if (spd) parts.push(`${spd > 0 ? "+" : ""}${spd.toFixed(2)}× Speed`);
  if (dcR) parts.push(`${dcR > 0 ? "-" : "+"}${Math.abs(dcR)} DC`);
  if (discPct) parts.push(`-${Math.abs(discPct)}% GP`);
  if (strk) parts.push(`+${strk} Strike${Math.abs(strk) === 1 ? "" : "s"}`);
  if (boon) parts.push(`+${boon} Boon Range`);
  if (bkl) parts.push(`-${bkl} Backlash`);
  if (tBias) parts.push(`${tBias > 0 ? "+" : ""}${tBias} Quality Tier`);
  if (yld) parts.push(`+${yld} Batch Yield`);
  if (fx.unlocksMagicCrafting) parts.push("Unlocks Magic Enchanting");
  if (fx.unlocksWondrous) parts.push("Unlocks Wondrous Crafting");
  if (fx.bypassCaps) parts.push("Uncapped");
  return parts;
}

function _ruleAppliesToScope(rule, tradeType, isMagic) {
  const scope = String(rule?.scope || "all").toLowerCase();
  const tt = String(tradeType || "general").toLowerCase();
  const isAlchemy = tt === "alchemy" || tt === "poison";
  const isMetal = ["weapon", "armor"].includes(tt);
  const isTech = ["jewelry", "traps", "firearm"].includes(tt);
  const isArcane = Boolean(isMagic) || ["magic", "wondrous", "potions", "scrolls", "wands"].includes(tt);

  if (scope === "all") return true;
  if (scope === "mundane") return !isArcane;
  if (scope === "alchemy") return isAlchemy || tt === "potions";
  if (scope === "magic") return isArcane;
  if (scope === "wondrous") return tt === "wondrous" || Boolean(isMagic);
  if (scope === "metal_or_magic") return isMetal || isArcane;
  if (scope === "metal_or_tech") return isMetal || isTech;
  if (scope === tt) return true;
  if (scope === "calligraphy" && tt === "scrolls") return true;
  if (scope === "carpentry" && tt === "wands") return true;
  return false;
}

function _isItemEffectCurrentlyActive(item, fx) {
  if (!item) return false;
  if (item.type === "buff" && item.system?.active === false) return false;
  const wearableTypes = new Set(["equipment", "weapon", "armor", "shield"]);
  if (wearableTypes.has(item.type)) {
    const reqEquip = fx?.requireEquipped !== false;
    if (reqEquip && item.system?.equipped !== true) return false;
  }
  return true;
}

/**
 * Returns all built-in + GM custom crafting rules (and direct item flag craftEffects)
 * matched by a single Item document (used for live Item Sheet annotation badges).
 */
export function matchCraftingAbilityRulesForItem(item) {
  if (!item) return [];
  const results = [];
  const featLikeTypes = new Set(["feat", "class", "buff", "race", "feature", "ability"]);
  const name = String(item.name || "");

  if (featLikeTypes.has(item.type)) {
    for (const rule of PF1E_CRAFTING_ABILITY_RULES) {
      if (rule.itemTypes && !rule.itemTypes.includes(item.type)) continue;
      if (rule.pattern.test(name)) results.push(rule);
    }
  }

  // Global GM Custom Rules (match any item type if keyword matches)
  const gmConfig = getWorkshopGmConfig();
  for (const cr of (gmConfig.customAbilityRules || [])) {
    if (!cr || !cr.pattern || cr.enabled === false) continue;
    try {
      const re = new RegExp(cr.pattern, "i");
      if (re.test(name)) {
        const pills = formatCraftEffectPills(cr);
        results.push({
          ...cr,
          id: cr.id || `custom_${name}`,
          label: cr.label || name,
          scopeLabel: CRAFT_EFFECT_SCOPE_CHOICES[cr.scope || "all"] || cr.scope || "All Trades",
          summary: cr.note || pills.join(" · ") || "GM Custom Crafting Rule",
          isCustomGmRule: true
        });
      }
    } catch (e) {}
  }

  // Direct per-item GM Craft Effects (`flags["pf1-altsheet-reworked"].craftEffects`)
  const directFx = item.flags?.[MODULE_ID]?.craftEffects;
  if (directFx && directFx.enabled) {
    const pills = formatCraftEffectPills(directFx);
    const activeNow = _isItemEffectCurrentlyActive(item, directFx);
    results.push({
      ...directFx,
      id: `item_fx_${item.id || "direct"}`,
      label: directFx.label || `${item.name} (GM Craft Effect)`,
      scopeLabel: CRAFT_EFFECT_SCOPE_CHOICES[directFx.scope || "all"] || directFx.scope || "All Trades",
      summary: `${pills.join(" · ") || "Custom Workshop Modifier"}${directFx.note ? ` — ${directFx.note}` : ""}${!activeNow ? " [Inactive: Equip/Activate to apply]" : ""}`,
      isDirectItemEffect: true,
      isCurrentlyActive: activeNow
    });
  }

  return results;
}

/**
 * Automatically detects Pathfinder 1e crafting feats, class features, traits,
 * global GM custom rules, AND direct per-item GM `craftEffects` on an actor
 * and converts them into balanced, transparent 10x D200 Workshop variables.
 */
export function evaluateActorCraftingAbilities(actor, tradeType = "general", isMagic = false) {
  const gmConfig = getWorkshopGmConfig();
  const items = actor?.items?.contents || [];
  const featLikeTypes = new Set(["feat", "class", "buff", "race", "feature", "ability"]);
  const candidates = items.filter(i => featLikeTypes.has(i.type) && (i.type !== "buff" || i.system?.active !== false));
  const disabledMap = gmConfig.disabledAbilities || {};

  const active = [];
  const sources = [];
  const matchedRules = [];

  // Capped accumulators (built-in PF1e abilities)
  let checkBonus = 0;
  let speedBonusAdd = 0;
  let goldDiscount = 0;
  let dcReduction = 0;
  let extraStrikes = 0;
  let boonRangeBonus = 0;
  let backlashReduction = 0;
  let tierBias = 0;
  let batchYieldBonus = 0;
  let unlocksMagicCrafting = false;
  let unlocksWondrous = false;

  // Uncapped accumulators (GM artifacts/items with bypassCaps: true)
  let uncappedSpeed = 0;
  let uncappedDiscount = 0;
  let uncappedStrikes = 0;
  let uncappedBoon = 0;

  const applyEffectBlock = (fx, sourceName, kindLabel) => {
    const chk = Number(fx.checkBonus || 0);
    const spd = Number(fx.speedBonus || 0);
    const disc = fx.goldDiscountPct !== undefined ? (Number(fx.goldDiscountPct || 0) / 100) : Number(fx.goldDiscount || 0);
    const dcR = Number(fx.dcReduction || 0);
    const strk = Number(fx.extraStrikes || 0);
    const boon = Number(fx.boonRangeBonus || 0);
    const bkl = Number(fx.backlashReduction || 0);
    const tBias = Number(fx.tierBias || 0);
    const yld = Number(fx.batchYieldBonus || 0);

    checkBonus += chk;
    dcReduction += dcR;
    backlashReduction += bkl;
    tierBias += tBias;
    batchYieldBonus += yld;

    if (fx.bypassCaps) {
      uncappedSpeed += spd;
      uncappedDiscount += disc;
      uncappedStrikes += strk;
      uncappedBoon += boon;
    } else {
      speedBonusAdd += spd;
      goldDiscount += disc;
      extraStrikes += strk;
      boonRangeBonus += boon;
    }

    if (fx.unlocksMagicCrafting) unlocksMagicCrafting = true;
    if (fx.unlocksWondrous) unlocksWondrous = true;

    const pills = formatCraftEffectPills(fx);
    active.push(`${sourceName}${pills.length ? ` (${pills.join(", ")})` : ""}`);
    sources.push({
      name: sourceName,
      kind: kindLabel,
      scope: CRAFT_EFFECT_SCOPE_CHOICES[fx.scope || "all"] || fx.scope || "All",
      pills,
      note: fx.note || ""
    });
  };

  // 1. Built-in PF1e Feats / Class Features / Traits (respects enablePf1eAbilities toggle)
  if (gmConfig.enablePf1eAbilities !== false) {
    const matched = [];
    for (const rule of PF1E_CRAFTING_ABILITY_RULES) {
      if (disabledMap[rule.id] === true) continue;
      if (!_ruleAppliesToScope(rule, tradeType, isMagic)) continue;
      const hit = candidates.find(it => {
        if (rule.itemTypes && !rule.itemTypes.includes(it.type)) return false;
        return rule.pattern.test(String(it.name || ""));
      });
      if (hit) matched.push({ rule, itemName: hit.name });
    }

    const supersededIds = new Set();
    for (const m of matched) {
      for (const sup of (m.rule.supersedes || [])) supersededIds.add(sup);
    }

    for (const m of matched) {
      if (supersededIds.has(m.rule.id)) continue;
      matchedRules.push({ ...m.rule, itemName: m.itemName });
      applyEffectBlock(m.rule, m.itemName, m.rule.source || "PF1e Ability");
    }
  }

  // 2. Global GM Custom Crafting Rules (`workshopGmConfig.customAbilityRules`)
  for (const cr of (gmConfig.customAbilityRules || [])) {
    if (!cr || !cr.pattern || cr.enabled === false) continue;
    if (!_ruleAppliesToScope(cr, tradeType, isMagic)) continue;
    try {
      const re = new RegExp(cr.pattern, "i");
      const hit = items.find(it => re.test(String(it.name || "")) && _isItemEffectCurrentlyActive(it, cr));
      if (hit) {
        matchedRules.push({ ...cr, itemName: hit.name, isCustomGmRule: true });
        applyEffectBlock(cr, cr.label || hit.name, "GM Rule");
      }
    } catch (e) {}
  }

  // 3. Direct Per-Item GM Craft Effects (`flags["pf1-altsheet-reworked"].craftEffects`) on ANY item!
  for (const it of items) {
    const fx = it.flags?.[MODULE_ID]?.craftEffects;
    if (!fx || !fx.enabled) continue;
    if (!_ruleAppliesToScope(fx, tradeType, isMagic)) continue;
    if (!_isItemEffectCurrentlyActive(it, fx)) continue;
    matchedRules.push({ ...fx, itemName: it.name, isDirectItemEffect: true });
    applyEffectBlock(fx, fx.label || it.name, it.type === "buff" ? "Active Buff" : it.type === "feat" ? "Ability / Feat" : "Item / Gear");
  }

  // Apply GM-configurable anti-abuse stacking caps to capped sources, then add uncapped GM artifacts
  const maxSpeed = Number(gmConfig.abilityMaxSpeedBonus ?? 1.5);
  const maxDiscount = Number(gmConfig.abilityMaxGoldDiscountPct ?? 15) / 100;
  const maxStrikes = Number(gmConfig.abilityMaxExtraStrikes ?? 2);
  const maxBoon = Number(gmConfig.abilityMaxBoonBonus ?? 10);

  const totalSpeedAdd = Math.min(Math.max(0, maxSpeed), Number(speedBonusAdd.toFixed(2))) + uncappedSpeed;
  const totalDiscount = Math.min(0.75, Math.min(Math.max(0, maxDiscount), Number(goldDiscount.toFixed(2))) + uncappedDiscount);
  const totalStrikes = Math.min(Math.max(0, maxStrikes), extraStrikes) + uncappedStrikes;
  const totalBoon = Math.min(Math.max(0, maxBoon), boonRangeBonus) + uncappedBoon;

  return {
    active,
    sources,
    matchedRules,
    checkBonus,
    speedMult: Number(Math.max(0.1, 1.0 + totalSpeedAdd).toFixed(2)),
    goldDiscount: Number(Math.max(0, totalDiscount).toFixed(3)),
    dcReduction,
    extraStrikes: totalStrikes,
    boonThreshold: Math.max(151, 191 - totalBoon),
    backlashReduction,
    tierBias,
    batchYieldBonus,
    unlocksMagicCrafting,
    unlocksWondrous
  };
}

/**
 * Detects whether a compendium/item entry is a PF1e Wondrous Item, Ring, Rod,
 * Staff, Wand, Potion, or Scroll (magical non-weapon/non-armor creation target).
 */
export function isMagicOrWondrousItem(item) {
  if (!item) return false;
  const type = String(item.type || "").toLowerCase();
  if (!["equipment", "consumable", "loot", "container"].includes(type)) return false;

  const subType = String(item.system?.subType || item.system?.equipmentType || "").toLowerCase();
  const slot = String(item.system?.slot || "").toLowerCase();
  const cl = Number(item.system?.cl || 0);
  const auraSchool = String(item.system?.aura?.school || "").trim();
  const name = String(item.name || "").toLowerCase();

  if (["wondrous", "potion", "scroll", "wand", "staff", "rod", "ring"].includes(subType)) return true;
  if (cl > 0 || auraSchool.length > 0) return true;
  if (type === "consumable" && /\b(potion|elixir|scroll|wand|oil of|salve|unguent|philter|dust of)\b/i.test(name)) return true;
  if (type === "container" && /\b(holding|haversack|efficient quiver|portable hole|handy|endless|bag of)\b/i.test(name)) return true;
  if (slot === "ring" && /\bof\b/i.test(name)) return true;
  if (/\b(cloak of|boots of|belt of|headband of|amulet of|ring of|bracers of|gloves of|hat of|robe of|rod of|staff of|ioun stone|pearl of|figurine of|carpet of|broom of|immovable rod|decanter of|bag of holding|handy haversack|efficient quiver|goggles of|periapt of|phylactery of|manual of|tome of|stone of|chime of|horn of|lyre of|pipes of|horseshoes of|helm of|mask of|mantle of|vestment|crystal ball|portable hole|sovereign glue|universal solvent|bead of|dust of|feather token|folding boat|sustaining spoon|marvelous pigments)\b/i.test(name)) return true;

  return false;
}

export function classifyWondrousCategory(item) {
  const subType = String(item?.system?.subType || item?.system?.equipmentType || "").toLowerCase();
  const slot = String(item?.system?.slot || "").toLowerCase();
  const name = String(item?.name || "").toLowerCase();

  if (subType === "potion" || /\b(potion|elixir|oil of|philter)\b/i.test(name)) return "potion";
  if (subType === "scroll" || /\bscroll\b/i.test(name)) return "scroll";
  if (subType === "ring" || slot === "ring" || /\bring\b/i.test(name)) return "ring";
  if (["wand", "staff", "rod"].includes(subType) || /\b(wand|staff|rod)\b/i.test(name)) return "wand_rod_staff";
  return "wondrous";
}

/**
 * Determines which of the 10 Meaningful Wondrous Categories a character is relevantly qualified
 * to browse/craft based on their trained Craft skills, Item Creation feats, and Spellcraft rank.
 */
export function getRelevantWondrousCategoryIdsForActor(actor, disciplines = [], spellcraftRank = 0) {
  const items = actor?.items?.contents || [];
  const hasFeat = (re) => items.some(i => re.test(String(i.name || "")));
  const hasCraftWondrous = hasFeat(/\b(craft\s*wondrous\s*item|master\s*craftsman)\b/i) || spellcraftRank >= 50;
  const hasForgeRing = hasFeat(/\bforge\s*ring\b/i) || spellcraftRank >= 70;
  const hasCraftRodStaff = hasFeat(/\bcraft\s*(wand|rod|staff)\b/i) || spellcraftRank >= 50;
  const hasBrewPotion = hasFeat(/\bbrew\s*potion\b/i);
  const hasScribeScroll = hasFeat(/\bscribe\s*scroll\b/i);

  const trainedTypes = new Set((disciplines || []).filter(d => d.key !== "general" && (d.rank || 0) > 0).map(d => d.type));
  const allowed = new Set();

  if (hasCraftWondrous) {
    allowed.add("jewelry_rings");
    allowed.add("garments_cloaks");
    allowed.add("leather_gear");
    allowed.add("ironwork_forged");
    allowed.add("tools_clockwork");
    allowed.add("relics_misc");
  }
  if (hasForgeRing || trainedTypes.has("jewelry")) allowed.add("jewelry_rings");
  if (trainedTypes.has("clothing")) allowed.add("garments_cloaks");
  if (trainedTypes.has("leather")) allowed.add("leather_gear");
  if (trainedTypes.has("weapon") || trainedTypes.has("armor")) allowed.add("ironwork_forged");
  if (hasCraftRodStaff || trainedTypes.has("carpentry")) allowed.add("wands_staves_rods");
  if (hasBrewPotion || trainedTypes.has("alchemy")) allowed.add("potions_elixirs");
  if (hasScribeScroll || trainedTypes.has("calligraphy")) allowed.add("scrolls_tomes");
  if (trainedTypes.has("poison")) allowed.add("poisons_blights");
  if (trainedTypes.has("traps") || trainedTypes.has("jewelry") || trainedTypes.has("firearm")) allowed.add("tools_clockwork");
  if (trainedTypes.has("scribe") || trainedTypes.has("cooking")) allowed.add("relics_misc");

  return allowed;
}

/**
 * Checks if a magical/wondrous item strongly & EXCLUSIVELY fits a specific Craft/Profession
 * category for high-rank Craft Crossover inside the Recipe Bench.
 * Enforces craft exclusivity (Blacksmith != Weaponsmith/Armorsmith, Wandcraft owns Wands/Rods/Staves,
 * Calligraphy owns Scrolls/Tomes/Tattoos, Jewelry owns Rings/Amulets/Headbands, Poison is broadened!).
 */
export function doesWondrousFitCraftDiscipline(item, disciplineType) {
  if (!isMagicOrWondrousItem(item)) return false;
  const subType = String(item.system?.subType || item.system?.equipmentType || "").toLowerCase();
  const slot = String(item.system?.slot || "").toLowerCase();
  const name = String(item.name || "").toLowerCase();

  // Broad Poisoncraft match (can craft anything vaguely poison/toxin/venom/blight/antidote related!)
  const isPoisonLike = subType === "poison"
    || /\b(poison|toxin|toxic|venom|antitoxin|antivenom|antidote|antiplague|bane|blight|plague|disease|spore|fungus|miasma|fume|chok|stink|nauseat|narcotic|sleeping|slumber|paralyt|bile|ichor|acid|caustic|vitriol|corrosive|serpent|viper|spider|scorpion|adder|wyvern|basilisk|medusa|lotus|nightshade|hemlock|cytillesh|periapt of proof against poison)/i.test(name);

  if (disciplineType === "poison") return isPoisonLike;

  const isIronHardwareWondrous = /\b(horseshoe|iron\s*flask|iron\s*bands|shackle|manacle|chain|cauldron|chime|bell|lantern|key|anchor|nail|anvil|hammer|cage|lock|grate|brazier)/i.test(name);

  switch (disciplineType) {
    case "calligraphy":
      return subType === "scroll"
        || /\b(scroll|tome|manual|book|grimoire|journal|glyph|rune|sigil|map|quill|ink|pigment|vellum|parchment|tablet|tattoo|page of spell)\b/i.test(name);
    case "alchemy":
      return (subType === "potion"
        || /\b(potion|elixir|oil of|unguent|salve|balm|dust of|powder|philter|incense|perfume|sovereign glue|universal solvent|draught|tonic|brew|alchemy|jug)\b/i.test(name))
        && !isPoisonLike;
    case "jewelry":
      return ["ring", "neck", "eyes", "headband"].includes(slot)
        || subType === "ring"
        || /\b(ring|amulet|necklace|brooch|periapt|talisman|medallion|pendant|crown|circlet|diadem|tiara|headband|phylactery|goggle|lens|spectacle|monocle|ioun|pearl|crystal|mirror|gem|jewel|scarab|charm|bracelet|anklet|torc|figurine|compass|astrolabe)\b/i.test(name);
    case "clothing":
      return (["body", "chest", "shoulders", "head"].includes(slot) && !/\b(helm|crown|circlet|diadem|tiara|armor|plate|mail)\b/i.test(name))
        || /\b(cloak|robe|mantle|vestment|vest|hat|cap|hood|tunic|shirt|carpet|scarf|sash|mask|veil|tabard|banner|shroud|cape)\b/i.test(name);
    case "leather":
      return (["feet", "hands", "belt", "wrists"].includes(slot) && !/\b(bracers of armor|bracers of archery|gauntlet.*steel|metal)\b/i.test(name))
        || /\b(boot|boots|slipper|sandal|glove|gauntlet|belt|bracer|bag of holding|haversack|handy|pack|pouch|saddle|harness|whip|bandolier|waterskin)\b/i.test(name);
    case "armor":
      return isIronHardwareWondrous
        || /\b(helm|bracers of armor|pauldron|greave|steel gauntlet|breastplate|buckler|shield|armor|gorget|plate|mail)\b/i.test(name);
    case "weapon":
      return isIronHardwareWondrous
        || /\b(scabbard|whetstone|sheath|weapon|blade|sword|axe|spear|dagger|gauntlet.*weapon)\b/i.test(name);
    case "bow":
      return /\b(quiver|bracers of archery|bowstring|arrow|bolt|fletch|bow|crossbow)\b/i.test(name);
    case "firearm":
      return /\b(gun|pistol|musket|rifle|bullet|cartridge|powder\s*horn|barrel|firearm|bandolier.*beneficial)\b/i.test(name);
    case "carpentry":
      // Combined Woodcraft, Instruments, Wands, Rods & Staves!
      return ["wand", "staff", "rod"].includes(subType)
        || /\b(wand|staff|rod|scepter|broom|metamag|focus|totem|fetish|folding\s*boat|boat|harp|horn|pipes|lute|lyre|drum|flute|instrument|chest|box|crate|pole|ladder|peg|wagon|oar|figurine.*wood)\b/i.test(name);
    case "traps":
      return /\b(rope of|chime of opening|clockwork|apparatus|trap|snare|lock|compass|spyglass|tripwire|alarm|mine|bomb|siege)\b/i.test(name);
    case "scribe":
      // Pottery, Sculpture & Ceramic Curios (Paper/Scrolls/Tomes moved cleanly to Calligraphy!)
      return /\b(urn|bowl|jar|censer|vase|pot|earthenware|ceramic|clay|porcelain|statue|figurine|idol|tablet|stone|golem|canopic)\b/i.test(name);
    case "cooking":
      return /\b(spoon|decanter|flask.*endless|cup|goblet|horn of plenty|salt|spice|ration|feast|banquet|meal|kettle|cauldron.*plenty)\b/i.test(name);
    default:
      return false;
  }
}

/**
 * Evaluates whether an actor satisfies the prerequisites to craft a Wondrous/Arcane item
 * via the base PF1e Spellcraft/Feat method.
 */
export function evaluateActorWondrousPrereq(actor, item) {
  const cat = classifyWondrousCategory(item);
  const items = actor?.items?.contents || [];
  const hasName = (rx) => items.some(i => rx.test(String(i.name || "")));

  const spellcraftItem = (actor?.itemTypes?.skill || []).find(s =>
    ["spellcraft", "spl"].includes(String(s.system?.identifier || "").toLowerCase())
    || /^spellcraft$/i.test(String(s.name || "").trim())
  );
  const spellcraftRank = Number(
    spellcraftItem?.system?.rank
    ?? actor?.system?.skills?.spellcraft?.rank
    ?? actor?.system?.skills?.spl?.rank
    ?? 0
  );
  const hasMasterCraftsman = hasName(/\b(master\s*craftsman|father\s*of\s*creation)\b/i);
  const gmCfg = getWorkshopGmConfig();

  // Detect Craft (Calligraphy & Scrolls) and Craft (Alchemy) ranks for skill-governed Scrolls & Potions
  let calligraphyRank = 0;
  let alchemyRank = 0;
  for (const sk of (actor?.itemTypes?.skill || [])) {
    const nm = `${sk.name || ""} ${sk.system?.identifier || ""}`.toLowerCase();
    const rk = Number(sk.system?.rank ?? sk.system?.ranks ?? 0);
    if (/(calligraph|scroll|scribe)/i.test(nm)) calligraphyRank = Math.max(calligraphyRank, rk);
    if (/(alchem|potion|apothecary|brew)/i.test(nm)) alchemyRank = Math.max(alchemyRank, rk);
  }
  const craftSubs = actor?.system?.skills?.craft?.subSkills || actor?.system?.skills?.crf?.subSkills || {};
  for (const [k, s] of Object.entries(craftSubs)) {
    const nm = `${k} ${s?.name || ""}`.toLowerCase();
    const rk = Number(s?.rank ?? s?.ranks ?? 0);
    if (/(calligraph|scroll|scribe)/i.test(nm)) calligraphyRank = Math.max(calligraphyRank, rk);
    if (/(alchem|potion|apothecary|brew)/i.test(nm)) alchemyRank = Math.max(alchemyRank, rk);
  }

  const featChecks = {
    wondrous: {
      featName: "Craft Wondrous Item",
      hasFeat: hasName(/\bcraft\s*wondrous\s*item\b/i) || hasMasterCraftsman,
      fallbackRank: 50,
      altRank: 0,
      altSkillLabel: ""
    },
    ring: {
      featName: "Forge Ring",
      hasFeat: hasName(/\bforge\s*ring\b/i),
      fallbackRank: 70,
      altRank: 0,
      altSkillLabel: ""
    },
    potion: {
      featName: "Brew Potion",
      hasFeat: hasName(/\bbrew\s*potion\b/i),
      fallbackRank: 10,
      altRank: alchemyRank,
      altSkillLabel: "Craft (Alchemy)"
    },
    scroll: {
      featName: "Scribe Scroll",
      hasFeat: hasName(/\bscribe\s*scroll\b/i),
      fallbackRank: 10,
      altRank: gmCfg.calligraphyControlsScrolls !== false ? calligraphyRank : 0,
      altSkillLabel: "Craft (Calligraphy)"
    },
    wand_rod_staff: {
      featName: "Craft Wand / Rod / Staff",
      hasFeat: hasName(/\bcraft\s*(wand|rod|staff)\b/i),
      fallbackRank: 50,
      altRank: 0,
      altSkillLabel: ""
    }
  };

  const rule = featChecks[cat] || featChecks.wondrous;
  const satisfiedByAlt = rule.altSkillLabel && rule.altRank >= rule.fallbackRank;
  const satisfied = rule.hasFeat || satisfiedByAlt || spellcraftRank >= rule.fallbackRank;

  return {
    category: cat,
    featName: rule.featName,
    hasFeat: rule.hasFeat,
    hasMasterCraftsman,
    spellcraftRank,
    calligraphyRank,
    alchemyRank,
    fallbackRank: rule.fallbackRank,
    satisfied,
    reason: satisfied
      ? (rule.hasFeat ? `Unlocked via ${rule.featName}` : satisfiedByAlt ? `Unlocked via ${rule.altSkillLabel} (${rule.altRank} ranks)` : `Unlocked via Spellcraft (${spellcraftRank} ranks)`)
      : `Requires ${rule.featName} feat, ${rule.altSkillLabel ? `${rule.fallbackRank}+ ${rule.altSkillLabel} ranks, ` : ""}or ${rule.fallbackRank}+ Spellcraft ranks`
  };
}

/**
 * Checks whether an actor's active token on the current scene is in range of a matching
 * crafting station (Token/Actor, Tile, or Foundry v14 Scene Region).
 * Returns `{ allowed: true }` immediately when `requireCraftingStation` is OFF (default).
 */
export function checkCraftingStationProximity(actor, tradeType = "general", { bypassForGM = false } = {}) {
  let isEnabled = false;
  let maxFeet = 15;
  try {
    isEnabled = Boolean(game.settings.get(MODULE_ID, "requireCraftingStation"));
    maxFeet = Math.max(5, Number(game.settings.get(MODULE_ID, "craftingStationRange")) || 15);
  } catch (e) {
    isEnabled = false;
  }

  const rule = WORKBENCH_STATION_RULES[tradeType] || WORKBENCH_STATION_RULES.general;

  if (!isEnabled) {
    return { allowed: true, enforced: false, requiredLabel: rule.label, maxFeet, matchedStation: null };
  }

  if (bypassForGM && game.user.isGM) {
    return { allowed: true, enforced: true, requiredLabel: rule.label, maxFeet, matchedStation: "GM Bypass" };
  }

  if (!canvas?.ready || !canvas.scene) {
    return {
      allowed: false,
      enforced: true,
      requiredLabel: rule.label,
      maxFeet,
      reason: `No active scene loaded. Must be within ${maxFeet} ft of a ${rule.label}.`
    };
  }

  // Locate actor's token on the active scene
  const token = canvas.tokens.controlled.find(t => t.actor?.id === actor?.id)
    || canvas.tokens.placeables.find(t => t.actor?.id === actor?.id);

  if (!token) {
    return {
      allowed: false,
      enforced: true,
      requiredLabel: rule.label,
      maxFeet,
      reason: `${actor?.name || "Character"} has no token placed on the active scene (required to verify proximity to a ${rule.label}).`
    };
  }

  const gridSize = canvas.grid?.size || 100;
  const gridDist = canvas.scene.grid?.distance || 5;
  const maxPx = (maxFeet / gridDist) * gridSize;
  const tCenter = token.center || {
    x: token.document.x + (token.w / 2),
    y: token.document.y + (token.h / 2)
  };
  const tElev = token.document.elevation ?? 0;

  const matchesStationTag = (tagVal, textLabel) => {
    const tag = String(tagVal || "").toLowerCase().trim();
    if (tag === "universal" || tag === "all" || tag === tradeType) return true;
    if (tag && rule.pattern.test(tag)) return true;
    if (textLabel && rule.pattern.test(String(textLabel))) return true;
    return false;
  };

  // 1. Check Foundry v14 Scene Regions containing the token
  const regions = canvas.scene.regions?.contents || Array.from(canvas.scene.regions || []);
  for (const region of regions) {
    const flagTag = region.getFlag?.(MODULE_ID, "craftingStation");
    if (!matchesStationTag(flagTag, region.name)) continue;

    let inside = false;
    try {
      if (token.document.regions?.has(region)) inside = true;
      else if (typeof region.testPoint === "function") {
        inside = region.testPoint({ x: tCenter.x, y: tCenter.y, elevation: tElev });
      }
    } catch (e) {
      inside = false;
    }

    if (inside) {
      return {
        allowed: true,
        enforced: true,
        requiredLabel: rule.label,
        maxFeet,
        matchedStation: `${region.name} (Region)`
      };
    }
  }

  // 2. Check Tokens / NPCs / Interactive Object Actors within range
  for (const other of canvas.tokens.placeables) {
    if (other.id === token.id) continue;
    const tokenFlag = other.document.getFlag?.(MODULE_ID, "craftingStation");
    const actorFlag = other.actor?.getFlag?.(MODULE_ID, "craftingStation");
    const candidateName = `${other.name || ""} ${other.actor?.name || ""}`;
    if (!matchesStationTag(tokenFlag || actorFlag, candidateName)) continue;

    const oCenter = other.center || {
      x: other.document.x + (other.w / 2),
      y: other.document.y + (other.h / 2)
    };
    const distPx = Math.hypot(tCenter.x - oCenter.x, tCenter.y - oCenter.y);
    if (distPx <= maxPx + (Math.max(other.w, other.h) / 2)) {
      return {
        allowed: true,
        enforced: true,
        requiredLabel: rule.label,
        maxFeet,
        matchedStation: `${other.name} (Token)`
      };
    }
  }

  // 3. Check Tiles within range
  for (const tile of canvas.tiles?.placeables || []) {
    const tileFlag = tile.document.getFlag?.(MODULE_ID, "craftingStation");
    const texSrc = tile.document.texture?.src || "";
    const texName = texSrc.split("/").pop()?.replace(/\.[^.]+$/, "") || "";
    if (!matchesStationTag(tileFlag, texName)) continue;

    const tileCenterX = tile.document.x + (tile.document.width / 2);
    const tileCenterY = tile.document.y + (tile.document.height / 2);
    const distPx = Math.hypot(tCenter.x - tileCenterX, tCenter.y - tileCenterY);
    const tileRadius = Math.max(tile.document.width, tile.document.height) / 2;
    if (distPx <= maxPx + tileRadius) {
      return {
        allowed: true,
        enforced: true,
        requiredLabel: rule.label,
        maxFeet,
        matchedStation: `${tileFlag || texName || "Workbench"} (Tile)`
      };
    }
  }

  return {
    allowed: false,
    enforced: true,
    requiredLabel: rule.label,
    maxFeet,
    reason: `You must be within ${maxFeet} ft of a ${rule.label} (token, tile, or scene region) to craft here.`
  };
}

/**
 * GM Helper: Tags the currently selected Token or Tile on the canvas as a crafting station.
 */
export async function tagSelectedPlaceableAsStation(stationType = "universal") {
  if (!game.user.isGM) return ui.notifications.warn("Only the GM can tag crafting stations.");

  const selectedTokens = canvas.tokens?.controlled || [];
  const selectedTiles = canvas.tiles?.controlled || [];
  let taggedCount = 0;

  for (const tok of selectedTokens) {
    await tok.document.setFlag(MODULE_ID, "craftingStation", stationType);
    taggedCount++;
  }
  for (const tile of selectedTiles) {
    await tile.document.setFlag(MODULE_ID, "craftingStation", stationType);
    taggedCount++;
  }

  if (taggedCount === 0) {
    ui.notifications.warn("Select at least one Token or Tile on the canvas first, then click Tag Station.");
    return false;
  }

  const label = stationType === "universal"
    ? "Universal Workshop"
    : (WORKBENCH_STATION_RULES[stationType]?.label || stationType);
  ui.notifications.info(`Tagged ${taggedCount} scene object(s) as "${label}".`);
  return true;
}

/**
 * Generates Standard, Masterwork (+20), and Magical Runeforged (+50, 1.25x speed)
 * PF1e v12 Item documents for every trade in TRADE_TOOL_REQUIREMENTS.
 */
export function buildArtisanToolCompendiumEntries() {
  const items = [];

  for (const [tradeKey, def] of Object.entries(TRADE_TOOL_REQUIREMENTS)) {
    const baseGp = def.basePrice || 15;
    const mwkGp = baseGp + 55;
    const magicGp = Math.max(2500, (baseGp + 55) * 35);

    // 1. Standard Tier
    items.push({
      name: def.toolName,
      type: "loot",
      img: def.img,
      system: {
        subType: "gear",
        quantity: 1,
        price: { base: baseGp, unit: "gp" },
        weight: { value: def.weight },
        identified: true,
        uses: { per: "", value: 0, maxFormula: "" },
        description: {
          value: `<p>${def.desc}</p><p><strong>Workshop Tier:</strong> Standard (Unlocks <em>${tradeKey}</em> crafting).</p>`
        }
      },
      flags: {
        [MODULE_ID]: {
          artisanTrade: tradeKey,
          toolTier: "standard",
          is10xScaled: true,
          disable10xSheet: true,
          disable10xCard: true
        }
      }
    });

    // 2. Masterwork Tier (+20 Circumstance Bonus)
    items.push({
      name: `Masterwork ${def.toolName}`,
      type: "loot",
      img: def.img,
      system: {
        subType: "gear",
        quantity: 1,
        masterwork: true,
        price: { base: mwkGp, unit: "gp" },
        weight: { value: def.weight },
        identified: true,
        uses: { per: "", value: 0, maxFormula: "" },
        description: {
          value: `<p>${def.desc}</p><p><strong>Workshop Tier:</strong> Masterwork (Unlocks <em>${tradeKey}</em> crafting and grants <strong>+20</strong> circumstance bonus on 10x crafting checks).</p>`
        }
      },
      flags: {
        [MODULE_ID]: {
          artisanTrade: tradeKey,
          toolTier: "masterwork",
          is10xScaled: true,
          disable10xSheet: true,
          disable10xCard: true
        }
      }
    });

    // 3. Magical Tier (+50 Bonus & 1.25x Crafting Speed)
    items.push({
      name: `Runeforged ${def.toolName}`,
      type: "loot",
      img: def.img,
      system: {
        subType: "gear",
        quantity: 1,
        masterwork: true,
        price: { base: magicGp, unit: "gp" },
        weight: { value: Math.max(0.5, Number((def.weight * 0.5).toFixed(1))) },
        identified: true,
        uses: { per: "", value: 0, maxFormula: "" },
        description: {
          value: `<p>${def.desc}</p><p><strong>Workshop Tier:</strong> Magical Runeforged (Unlocks <em>${tradeKey}</em> crafting, grants <strong>+50</strong> competence bonus on 10x crafting checks, and boosts crafting progress speed by <strong>1.25×</strong>).</p>`
        }
      },
      flags: {
        [MODULE_ID]: {
          artisanTrade: tradeKey,
          toolTier: "magic",
          is10xScaled: true,
          disable10xSheet: true,
          disable10xCard: true
        }
      }
    });
  }

  return items;
}

/**
 * Ensures the persistent PF1e v12 World Compendium `PF1e D200 Master: Artisan Tools`
 * exists and contains all Standard, Masterwork, and Magical trade tools.
 */
export async function ensureArtisanToolsCompendium({ openAfter = false, notify = false } = {}) {
  let pack = game.packs.get(TOOLS_COMPENDIUM_COLLECTION);

  if (!pack) {
    if (!game.user.isGM) {
      if (notify) ui.notifications.warn("Ask your GM to initialize the Artisan Tools compendium first.");
      return null;
    }
    try {
      pack = await CompendiumCollection.createCompendium({
        name: TOOLS_COMPENDIUM_NAME,
        label: "PF1e D200 Master: Artisan Tools",
        type: "Item",
        system: "pf1"
      });
    } catch (err) {
      console.error(`[${MODULE_ID}] Failed to create Artisan Tools compendium:`, err);
      if (notify) ui.notifications.error("Could not create Artisan Tools compendium. Check console.");
      return null;
    }
  }

  if (pack && game.user.isGM) {
    const wasLocked = pack.locked;
    try {
      const existingIndex = await pack.getIndex();
      const existingNames = new Set(existingIndex.map(e => String(e.name || "").toLowerCase()));
      const desired = buildArtisanToolCompendiumEntries();
      const missing = desired.filter(entry => !existingNames.has(entry.name.toLowerCase()));

      if (missing.length > 0) {
        if (wasLocked) await pack.configure({ locked: false });
        await Item.createDocuments(missing, { pack: pack.collection });
        if (wasLocked) await pack.configure({ locked: true });
        if (notify) ui.notifications.info(`Seeded ${missing.length} Artisan Tools into "${pack.metadata.label}"!`);
      } else if (notify) {
        ui.notifications.info(`"${pack.metadata.label}" is already up to date (${existingIndex.length} tools).`);
      }
    } catch (err) {
      console.error(`[${MODULE_ID}] Failed to seed Artisan Tools compendium:`, err);
      if (wasLocked) await pack.configure({ locked: true }).catch(() => {});
    }
  }

  if (openAfter && pack) {
    pack.render(true);
  }
  return pack;
}
