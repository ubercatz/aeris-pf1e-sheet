/**
 * @file scripts/artisan-tools-registry.mjs
 * Required Artisan Trade Tools, Workbench/Station/Region Proximity Engine,
 * and Auto-Seeded PF1e v12 World Compendium for Standard / Masterwork / Magical Tools.
 */

export const MODULE_ID = "pf1-altsheet-reworked";
export const TOOLS_COMPENDIUM_NAME = "pf1-d200-artisan-tools";
export const TOOLS_COMPENDIUM_COLLECTION = `world.${TOOLS_COMPENDIUM_NAME}`;

/**
 * Required tool definitions for each smart trade category + Magic Enchanting.
 * Patterns match both native Pathfinder 1e kits/tools AND our custom tools.
 */
export const TRADE_TOOL_REQUIREMENTS = {
  blacksmith: {
    toolName: "Blacksmith's Hammer & Tongs",
    pattern: /(blacksmith.*tool|blacksmith.*hammer|smith.*hammer|hammer\s*&\s*tongs|smithing\s*tools|forging\s*tools|artisan's\s*tools.*(blacksmith|smith|metal)|masterwork\s*artisan's\s*tools.*(blacksmith|smith|metal))/i,
    basePrice: 15,
    weight: 6,
    img: "icons/tools/smithing/hammer-sledge-steel-grey.webp",
    desc: "Heavy forging hammer, crucible tongs, and quenching chisels required for blacksmithing and metalwork."
  },
  weapon: {
    toolName: "Weaponsmith's Tools",
    pattern: /(weaponsmith.*tool|blacksmith.*hammer|hammer\s*&\s*tongs|smithing\s*tools|artisan's\s*tools.*(weapon|blade|smith))/i,
    basePrice: 15,
    weight: 5,
    img: "icons/tools/smithing/tongs-steel-grey.webp",
    desc: "Precision forging tongs, fuller dies, whetstones, and tempering files required for crafting weapons."
  },
  armor: {
    toolName: "Armorer's Tools",
    pattern: /(armorer.*tool|armorsmith.*tool|blacksmith.*hammer|hammer\s*&\s*tongs|smithing\s*tools|artisan's\s*tools.*(armor|shield|mail))/i,
    basePrice: 15,
    weight: 6,
    img: "icons/tools/smithing/anvil.webp",
    desc: "Planishing hammers, rivet punches, shears, and dishing stakes required for forging armor and shields."
  },
  bow: {
    toolName: "Bowyer's & Fletcher's Kit",
    pattern: /(bowyer|fletcher|fletching\s*kit|archery\s*tool|artisan's\s*tools.*(bow|fletch|arch))/i,
    basePrice: 10,
    weight: 4,
    img: "icons/tools/hand/knife-carving-wood.webp",
    desc: "Drawknives, tillering gauges, sinew scrapers, and fletching jigs required for crafting bows and arrows."
  },
  firearm: {
    toolName: "Gunsmith's Kit",
    pattern: /(gunsmith.*kit|gunsmith.*tool|firearm.*tool|artisan's\s*tools.*(firearm|gun))/i,
    basePrice: 15,
    weight: 2,
    img: "icons/tools/hand/wrench-steel-grey.webp",
    desc: "Small files, barrel reamers, powder measures, and bullet molds required for firearm craftsmanship."
  },
  alchemy: {
    toolName: "Alchemist's Lab / Kit",
    pattern: /(alchemist.*lab|alchemist.*kit|alchemical\s*kit|apothecary.*kit|brewer.*kit|artisan's\s*tools.*(alchem|brew|herbal))/i,
    basePrice: 40,
    weight: 5,
    img: "icons/tools/laboratory/alembic-glass-green.webp",
    desc: "Glass retorts, alembics, mortar and pestle, and brass scales required for alchemy and brewing."
  },
  poison: {
    toolName: "Poisoner's Kit",
    pattern: /(poisoner.*kit|poison.*kit|toxicolog.*kit|alchemist.*lab|alchemist.*kit|artisan's\s*tools.*poison)/i,
    basePrice: 50,
    weight: 3,
    img: "icons/tools/laboratory/vials-blue-pink.webp",
    desc: "Stoppered glass phials, fine syringes, filter cloth, and protective gloves for safely extracting toxins."
  },
  leather: {
    toolName: "Leatherworker's & Cobbler's Kit",
    pattern: /(leatherwork.*kit|leatherwork.*tool|cobbler.*kit|cobbler.*tool|tanner.*tool|saddler.*tool|artisan's\s*tools.*(leather|cobbler|shoe|tan|saddle))/i,
    basePrice: 10,
    weight: 4,
    img: "icons/tools/hand/awl-steel-brown.webp",
    desc: "Stitching awls, skiving knives, wooden lasts, and waxed sinew thread for leather armor, boots, and saddlery."
  },
  clothing: {
    toolName: "Tailor's & Weaver's Kit",
    pattern: /(tailor.*kit|tailor.*tool|weaver.*kit|sewing\s*kit|clothier.*kit|artisan's\s*tools.*(cloth|tailor|weav|textile))/i,
    basePrice: 8,
    weight: 2,
    img: "icons/tools/hand/scissors-steel-grey.webp",
    desc: "Shears, bone needles, measuring tapes, thimbles, and chalk for tailoring garments and textiles."
  },
  carpentry: {
    toolName: "Carpenter's & Woodcarver's Tools",
    pattern: /(carpenter.*tool|woodcarv.*tool|woodwork.*tool|cooper.*tool|shipwright.*tool|artisan's\s*tools.*(carpent|wood|cooper|ship|wain))/i,
    basePrice: 12,
    weight: 5,
    img: "icons/tools/hand/saw-steel-brown.webp",
    desc: "Hand saws, chisels, wood planes, squares, and gouges required for carpentry and woodcraft."
  },
  jewelry: {
    toolName: "Jeweler's Loupe & Engraving Kit",
    pattern: /(jeweler.*kit|jeweler.*tool|jeweler.*loupe|goldsmith.*tool|clockwork.*tool|tinker.*tool|glassblow.*tool|artisan's\s*tools.*(jewel|gem|gold|silver|glass|clock))/i,
    basePrice: 25,
    weight: 2,
    img: "icons/tools/scribal/magnifying-glass.webp",
    desc: "Magnifying loupes, fine files, prong setters, and micro-engravers for jewelry, glass, and clockwork."
  },
  traps: {
    toolName: "Trapmaker's & Engineer's Kit",
    pattern: /(trapmak.*kit|trap.*tool|engineer.*kit|engineer.*tool|siege.*tool|thieves.*tool|mason.*tool|artisan's\s*tools.*(trap|siege|engineer|mason|min))/i,
    basePrice: 25,
    weight: 5,
    img: "icons/tools/hand/gears-brass-brown.webp",
    desc: "Tension springs, calipers, wire cutters, plumb lines, and pry bars for traps, masonry, and engineering."
  },
  scribe: {
    toolName: "Calligrapher's & Scribe's Kit",
    pattern: /(calligraph.*kit|scribe.*kit|bookbind.*kit|cartograph.*kit|potter.*tool|painter.*kit|artisan's\s*tools.*(calligraph|book|scribe|paint|potter|map))/i,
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
    img: "icons/tools/cooking/pot-iron-grey.webp",
    desc: "Cast-iron cookware, cleavers, spice tins, and trade utensils for cooking, provisioning, and field trades."
  },
  magic: {
    toolName: "Arcane Etcher",
    pattern: /(arcane\s*etcher|runecarver's\s*chisel|enchanting\s*stylus|arcane\s*scribe)/i,
    basePrice: 150,
    weight: 1,
    img: "icons/tools/hand/chisel.webp",
    desc: "A finely balanced crystal-tipped etching stylus used to inscribe arcane resonance matrices onto masterwork gear."
  }
};

/**
 * Workbench / Station / Scene Region requirements per trade category.
 * Only enforced when the GM enables `requireCraftingStation` (OFF by default).
 */
export const WORKBENCH_STATION_RULES = {
  blacksmith: {
    label: "Forge / Anvil / Smithy",
    pattern: /\b(forge|anvil|smithy|foundry|blacksmith|furnace|hearth)\b/i
  },
  weapon: {
    label: "Forge / Weaponsmith's Bench",
    pattern: /\b(forge|anvil|smithy|weaponsmith|foundry|armory|workbench)\b/i
  },
  armor: {
    label: "Forge / Armorer's Anvil",
    pattern: /\b(forge|anvil|smithy|armorer|foundry|armory|workbench)\b/i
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
  leather: {
    label: "Tanner's Rack / Cobbler's Bench",
    pattern: /\b(tanner|leather|cobbler|saddler|workbench|workshop|rack)\b/i
  },
  clothing: {
    label: "Tailor's Table / Weaving Loom",
    pattern: /\b(loom|tailor|weaver|sewing|clothier|workbench|workshop)\b/i
  },
  carpentry: {
    label: "Carpentry Bench / Sawmill",
    pattern: /\b(carpenter|woodwork|sawmill|lumber|shipyard|workbench|workshop)\b/i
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
  const tradeKeys = [];
  if (disciplineType === "general") {
    for (const k of Object.keys(TRADE_TOOL_REQUIREMENTS)) {
      if (k !== "magic") tradeKeys.push(k);
    }
    tradeKeys.push("magic");
  } else if (TRADE_TOOL_REQUIREMENTS[disciplineType]) {
    tradeKeys.push(disciplineType);
    // Allow technical/metal/alchemical trades to craft Arcane Etchers as well
    if (["blacksmith", "weapon", "jewelry", "traps", "alchemy", "scribe"].includes(disciplineType)) {
      tradeKeys.push("magic");
    }
  }

  const metalTrades = new Set(["blacksmith", "weapon", "armor", "firearm", "traps", "magic"]);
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
        name: `🔧 ${name}`,
        _searchName: `🔧 ${name} tool kit ${tradeKey}`.toLowerCase(),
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
      dc: tradeKey === "magic" ? 150 : 130,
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
      dc: tradeKey === "magic" ? 205 : 185,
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
      dc: 245,
      targetPrice: magicGp,
      weight: Math.max(0.5, Number((def.weight * 0.5).toFixed(1))),
      minRanks: 50
    });
  }

  return blueprints;
}

/**
 * Automatically detects Pathfinder 1e crafting feats, class features, and traits on an actor
 * and converts them into balanced, capped 10x D200 Workshop bonuses (preventing runaway stacking).
 */
export function evaluateActorCraftingAbilities(actor, tradeType = "general", isMagic = false) {
  const items = actor?.items?.contents || [];
  const featLikeTypes = new Set(["feat", "class", "buff", "race", "feature", "ability"]);
  const names = items
    .filter(i => featLikeTypes.has(i.type) || i.type === "equipment" || i.type === "loot")
    .map(i => ({ name: String(i.name || ""), type: i.type }));

  const has = (regex) => names.some(n => regex.test(n.name));

  const active = [];
  let checkBonus = 0;
  let speedBonusAdd = 0; // Additive speed bonus, capped at +1.50 (total max 2.50x from abilities)
  let goldDiscount = 0;  // Capped at 15% max (0.15)
  let extraStrikes = 0;  // Capped at +2
  let boonRangeBonus = 0; // Widens Nat Boon threshold (e.g., 191 -> 186), capped at 10
  let backlashReduction = 0;
  let unlocksMagicCrafting = false;

  const isAlchemy = tradeType === "alchemy" || tradeType === "poison";
  const isMetal = ["blacksmith", "weapon", "armor"].includes(tradeType);

  // Alchemist class features & feats
  if (isAlchemy) {
    if (has(/\binstant\s*alchemy\b/i)) {
      speedBonusAdd += 0.65;
      boonRangeBonus += 5;
      active.push("Instant Alchemy (+0.65× speed, Boon 186+)");
    } else if (has(/\bswift\s*alchemy\b/i)) {
      speedBonusAdd += 0.35;
      active.push("Swift Alchemy (+0.35× speed)");
    }
    if (has(/\bmaster\s*alchemist\b/i)) {
      checkBonus += 20;
      speedBonusAdd += 0.50;
      boonRangeBonus += 5;
      active.push("Master Alchemist (+20, +0.50× speed)");
    } else if (has(/\balchemist\b/i) && items.some(i => i.type === "class" && /\balchemist\b/i.test(i.name))) {
      speedBonusAdd += 0.15;
      active.push("Alchemist Specialization (+0.15× speed)");
    }
  }

  // Wizard / Arcane crafting abilities
  if (isMagic) {
    if (has(/\barcane\s*builder\b/i)) {
      speedBonusAdd += 0.25;
      active.push("Arcane Builder (+0.25× speed)");
    }
    if (has(/\bfather\s*of\s*creation|master\s*craftsman\b/i)) {
      unlocksMagicCrafting = true;
      checkBonus += 15;
      extraStrikes += 1;
      active.push("Master Craftsman (+15, +1 Strike, unlocks Magic)");
    }
  } else if (has(/\bmaster\s*craftsman\b/i)) {
    unlocksMagicCrafting = true;
    checkBonus += 15;
    extraStrikes += 1;
    active.push("Master Craftsman (+15, +1 Strike)");
  }

  // Forgemaster Cleric / Soul Forger Magus / Master Armorer Fighter
  if (isMetal || isMagic) {
    if (has(/\b(forgemaster|master\s*smith|runeforger|craftsmith)\b/i)) {
      checkBonus += 20;
      speedBonusAdd += 0.35;
      extraStrikes += 1;
      backlashReduction += 10;
      active.push("Forgemaster (+20, +0.35× speed, +1 Strike)");
    }
    if (has(/\b(soul\s*forger|master\s*armorer)\b/i)) {
      speedBonusAdd += 0.25;
      extraStrikes += 1;
      boonRangeBonus += 5;
      active.push("Soul Forger / Master Armorer (+0.25× speed, +1 Strike)");
    }
  }

  // Cooperative Crafting / Valet Familiar
  if (has(/\b(cooperative\s*crafting|valet\s*familiar|artisan\s*assistant)\b/i)) {
    checkBonus += 20;
    speedBonusAdd += 0.35;
    active.push("Cooperative Crafting / Valet (+20, +0.35× speed)");
  }

  // Signature Skill (Craft) / Incredible Craftsman / Prodigy / Artisan
  if (has(/\b(signature\s*skill.*craft|incredible\s*craftsman|master\s*artisan|prodigy)\b/i)) {
    speedBonusAdd += 0.25;
    boonRangeBonus += 5;
    active.push("Master Artisan / Signature Skill (+0.25× speed, +5 Boon range)");
  }

  // Dwarven Craftsman / Racial crafting affinity
  if (has(/\b(craftsman|dwarven\s*craft|stonecunning|master\s*tinker)\b/i) && (isMetal || ["jewelry", "traps", "firearm"].includes(tradeType))) {
    speedBonusAdd += 0.15;
    active.push("Racial Craft Affinity (+0.15× speed)");
  }

  // Cost-reduction traits (Hedge Magician, Spark of Creation, Eldritch Smith, Guild Artisan)
  if (has(/\b(hedge\s*magician|spark\s*of\s*creation|eldritch\s*smith|guild\s*artisan)\b/i)) {
    goldDiscount += 0.05;
    active.push("Crafting Cost Trait (-5% GP Sink)");
  }
  if (has(/\b(magical\s*knack|artisan.*trait|focused\s*worker)\b/i)) {
    speedBonusAdd += 0.10;
    active.push("Crafting Trait (+0.10× speed)");
  }

  // Apply anti-abuse stacking caps
  const cappedSpeedBonus = Math.min(1.5, Number(speedBonusAdd.toFixed(2)));
  const cappedGoldDiscount = Math.min(0.15, Number(goldDiscount.toFixed(2)));
  const cappedExtraStrikes = Math.min(2, extraStrikes);
  const cappedBoonBonus = Math.min(10, boonRangeBonus);

  return {
    active,
    checkBonus,
    speedMult: Number((1.0 + cappedSpeedBonus).toFixed(2)),
    goldDiscount: cappedGoldDiscount,
    extraStrikes: cappedExtraStrikes,
    boonThreshold: Math.max(181, 191 - cappedBoonBonus),
    backlashReduction,
    unlocksMagicCrafting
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
        aura: { school: "trs" },
        cl: 7,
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
