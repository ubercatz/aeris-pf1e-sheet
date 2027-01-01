/**
 * @file modules/pf1-d200-skills/scripts/workshop-disciplines.mjs
 * Smart Craft & Profession discipline taxonomy, material rules, and refining recipes
 * extracted from player-workshop.mjs for cleaner maintainability.
 */

import { parseKeywordListToRegex } from "./skill-routing.mjs";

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
    pattern: /\b(calligraph|scribe|clerk|barrister|scroll|glyph|runescrib|illuminat|vellum|spellbook|sigil)/i
  },
  leather: {
    label: "Leather, Cobbler & Saddler",
    packs: ["pf1.armors-and-shields", "pf1.items", "pf1.weapons-and-ammo"],
    pattern: /\b(leather|leatherwork|tanner|tanning|cobbler|shoes?\b|shoemaker|cordwainer|bootmaker|saddler|harness|furrier|skinner|taxiderm|hide|pelt)/i
  },
  clothing: {
    label: "Tailor, Clothier & Weaver",
    packs: ["pf1.items"],
    pattern: /\b(cloth|clothing|tailor|weaver|weaving|seamstress|dressmaker|clothier|milliner|hatter|draper|dyer|silk|textile|upholster|rope|sailmaker)/i
  },
  carpentry: {
    label: "Carpentry, Woodcraft & Staffwright",
    packs: ["pf1.weapons-and-ammo", "pf1.armors-and-shields", "pf1.items"],
    pattern: /\b(carpent|woodwork|woodcraft|woodcut|logger|logging|lumber|timber|cabinet|cooper|ships?\b|shipwright|wainwright|cartwright|wheelwright|basket|joiner|luthier|fiddle|instrument|carving|whittl|wand|wandcraft|wandmak|staffwright|staffmak|rodsmith|rodmak|scepter)/i
  },
  jewelry: {
    label: "Jewelry, Clockwork & Glass",
    packs: ["pf1.items"],
    pattern: /\b(jewel|goldsmith|silversmith|gemcut|lapidary|clockwork|watchmaker|tinker|locks?\b|locksmith|glass|glassblow|optics|lens|sculpt)/i
  },
  traps: {
    label: "Traps, Siege & Engineering",
    packs: ["pf1.weapons-and-ammo", "pf1.items"],
    pattern: /\b(trap|siege|engineer|mechanic|architect|miner|mining|prospector|scavenger|salvag|mason|stonemason|stonework|sapper|demolition)/i
  },
  scribe: {
    label: "Pottery, Sculpture & Books",
    packs: ["pf1.items"],
    pattern: /\b(potter|pottery|ceramic|clay|sculpt|statue|stonework|porcelain|kiln|paint|artist|books?\b|bookbind|librarian|cartograph)/i
  },
  cooking: {
    label: "Provisioner, Healer & Trade",
    packs: ["pf1.items"],
    pattern: /\b(cook|chef|baker|baking|butcher|fisherman|angler|farmer|gardener|forager|shepherd|innkeeper|miller|midwife|healer|doctor|surgeon|sailor|soldier|mercenary|merchant|trader|stable|driver|porter|gambler|guide|courtesan|executioner|trapper|hunter|woodsman)/i
  },
  general: {
    label: "All Craftable Gear",
    packs: ["pf1.weapons-and-ammo", "pf1.armors-and-shields", "pf1.items"],
    pattern: null
  }
};

export function resolveSmartDisciplineType(name, identifier = "", tradeSkillOverrides = null) {
  const hay = `${name || ""} ${identifier || ""}`.toLowerCase();

  // 1. Honor GM custom Trade Skill keyword overrides FIRST!
  if (tradeSkillOverrides && typeof tradeSkillOverrides === "object") {
    for (const [typeKey, ov] of Object.entries(tradeSkillOverrides)) {
      if (!ov || !ov.keywords || !SMART_DISCIPLINE_CATEGORIES[typeKey]) continue;
      const rx = parseKeywordListToRegex(ov.keywords);
      if (rx && rx.test(hay)) return typeKey;
    }
  }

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
