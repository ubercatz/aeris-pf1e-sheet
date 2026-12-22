/**
 * @file scripts/alchemy-calligraphy-registry.mjs
 * Master Alchemy Engine (Precise Ingredients, Enhanced/Leveled-Up Tiers, Enchanted/Arcane Alchemy Infusions,
 * Real PF1e Spell Potion Brewing, and Independent D200 Roll Variance)
 * + Calligraphy Scroll Control Engine (Arcane/Divine/Psychic Spell Scroll Scribing, Illuminated & Grimoire Tiers,
 * Metamagic Flourishes, Precise Parchment/Ink Materials, and Independent Calligraphy Variance).
 */

const MODULE_ID = "pf1-altsheet-reworked";

// ─── ALCHEMY POTENCY TIERS (STANDARD -> CONCENTRATED -> GRANDMASTER -> MYTHIC/ENCHANTED) ───

export const ALCHEMY_POTENCY_TIERS = {
  standard: {
    id: "standard",
    label: "Standard Alchemical",
    shortLabel: "Standard",
    prefix: "",
    minRanks: 0,
    dcBonus: 0,
    priceMult: 1.0,
    requiredToolTier: "standard",
    extraDice: 0,
    splashBonus10x: 0,
    saveDcBonus10x: 0,
    durationMult: 1.0,
    clBonus: 0,
    maxInfusions: 0,
    summary: "Baseline PF1e formula with independent D200 quality variance."
  },
  concentrated: {
    id: "concentrated",
    label: "Concentrated / Potent (40+ Ranks)",
    shortLabel: "Concentrated",
    prefix: "Concentrated ",
    minRanks: 40,
    dcBonus: 30,
    priceMult: 2.5,
    requiredToolTier: "masterwork",
    extraDice: 1,
    splashBonus10x: 10,
    saveDcBonus10x: 20,
    durationMult: 1.5,
    clBonus: 1,
    maxInfusions: 1,
    catalyst: {
      label: "Concentrated Alchemical Catalyst",
      pattern: /(concentrated.*catalyst|alchemical\s*catalyst|distilled\s*quicksilver|refined.*reagent|alkahest)/i,
      qty: 1,
      unitWeight: 0.2
    },
    summary: "+1 damage/heal die, +20 Save DC (+2 in 1x), +10 splash, +50% duration, +1 CL, up to 1 Infusion."
  },
  grandmaster: {
    id: "grandmaster",
    label: "Grandmaster / Volatile (80+ Ranks)",
    shortLabel: "Grandmaster",
    prefix: "Grandmaster ",
    minRanks: 80,
    dcBonus: 65,
    priceMult: 6.0,
    requiredToolTier: "masterwork",
    extraDice: 2,
    splashBonus10x: 20,
    saveDcBonus10x: 40,
    durationMult: 2.0,
    clBonus: 2,
    maxInfusions: 1,
    catalyst: {
      label: "Purified Alkahest / Volatile Essence",
      pattern: /(alkahest|volatile\s*essence|philosopher.*salt|concentrated.*catalyst|arcane\s*residue)/i,
      qty: 1,
      unitWeight: 0.2
    },
    summary: "+2 damage/heal dice, +40 Save DC (+4 in 1x), +20 splash, 2× duration, +2 CL, up to 1 Infusion."
  },
  mythic: {
    id: "mythic",
    label: "Arcane-Infused / Enchanted Alchemy (120+ Ranks)",
    shortLabel: "Arcane-Infused",
    prefix: "Arcane-Infused ",
    minRanks: 120,
    dcBonus: 110,
    priceMult: 15.0,
    requiredToolTier: "magic",
    extraDice: 4,
    splashBonus10x: 40,
    saveDcBonus10x: 60,
    durationMult: 3.0,
    clBonus: 4,
    maxInfusions: 2,
    catalyst: {
      label: "Purified Alkahest / Elemental Core",
      pattern: /(alkahest|elemental\s*core|mana\s*crystal|philosopher|dragon.*blood|volatile\s*essence)/i,
      qty: 1,
      unitWeight: 0.2
    },
    extraResidueQty: 3,
    summary: "+4 damage/heal dice, +60 Save DC (+6 in 1x), +40 splash, 3× duration, +4 CL, up to 2 Enchanted Infusions!"
  }
};

// ─── ENCHANTED / ARCANE ALCHEMY INFUSIONS (APPLICABLE AT CONCENTRATED+) ─────

export const ALCHEMY_INFUSIONS = {
  clinging: {
    id: "clinging",
    label: "Clinging / Lingering",
    tag: "Clinging",
    dcAdd: 25,
    priceMult: 1.35,
    appliesTo: ["splash", "poison", "alchemical"],
    catalystLabel: "Resinous Tar / Adhesive Sap",
    catalystPattern: /(tar|resin|sap|glue|pitch|amber|reagent)/i,
    effect: "Clings to target for +1 additional round dealing half initial damage / secondary effect."
  },
  wide_burst: {
    id: "wide_burst",
    label: "Cluster / Wide-Burst (10 ft)",
    tag: "Cluster",
    dcAdd: 30,
    priceMult: 1.45,
    appliesTo: ["splash", "alchemical"],
    catalystLabel: "Saltpeter / Volatile Powder",
    catalystPattern: /(saltpeter|black\s*powder|phosphorus|brimstone|volatile|reagent)/i,
    effect: "Doubles splash radius from 5 ft to 10 ft and increases splash damage by +50%."
  },
  piercing_caustic: {
    id: "piercing_caustic",
    label: "Blighted / Resistance-Piercing",
    tag: "Blighted",
    dcAdd: 35,
    priceMult: 1.5,
    appliesTo: ["splash", "poison", "alchemical"],
    catalystLabel: "Vitriol Salts / Void Dust",
    catalystPattern: /(vitriol|void\s*dust|umbral|sulfur|brimstone|arcane\s*residue)/i,
    effect: "Ignores the first 50 (5 in 1x) points of Energy Resistance and imposes -20 (-2) on the initial save."
  },
  ghost_touch_force: {
    id: "ghost_touch_force",
    label: "Aetheric / Ghost-Touch",
    tag: "Aetheric",
    dcAdd: 40,
    priceMult: 1.6,
    appliesTo: ["splash", "alchemical", "potion"],
    catalystLabel: "Astral Quartz / Ectoplasm",
    catalystPattern: /(astral|ectoplasm|ghost|quartz|crystal|arcane\s*residue)/i,
    effect: "Deals full damage to Incorporeal targets (counts as magical force-laced alchemy)."
  },
  extended_draught: {
    id: "extended_draught",
    label: "Extended Draught (2× Duration)",
    tag: "Extended",
    dcAdd: 25,
    priceMult: 1.5,
    appliesTo: ["potion", "alchemical", "poison"],
    catalystLabel: "Stabilizing Essence / Amber",
    catalystPattern: /(amber|stabiliz|essence|herb|arcane\s*residue|reagent)/i,
    effect: "Doubles the active duration of the potion, elixir, salve, or buff."
  },
  empowered_brew: {
    id: "empowered_brew",
    label: "Empowered Brew (+50% Variable)",
    tag: "Empowered",
    dcAdd: 40,
    priceMult: 1.75,
    appliesTo: ["potion", "splash", "alchemical"],
    catalystLabel: "Pure Mana Crystal / Sunstone",
    catalystPattern: /(mana\s*crystal|sunstone|ruby|diamond|arcane\s*residue|alkahest)/i,
    effect: "Increases all variable numeric effects (healing, damage, temp HP) by +50%."
  },
  quicksilver_dose: {
    id: "quicksilver_dose",
    label: "Quicksilver Draft (Move Action)",
    tag: "Quicksilver",
    dcAdd: 45,
    priceMult: 1.8,
    appliesTo: ["potion", "alchemical"],
    catalystLabel: "Distilled Quicksilver",
    catalystPattern: /(quicksilver|mercury|silver\s*dust|arcane\s*residue)/i,
    effect: "Ultra-fluid brew that can be imbibed or applied as a Move Action (no AoO)."
  }
};

// ─── PRECISE ALCHEMICAL MATERIAL PROFILES ───────────────────────────────────

const PRECISE_ALCHEMY_RECIPES = [
  {
    id: "acid_caustic",
    match: /\b(acid|alkali|caustic|vitriol|corrosive|etching)\b/i,
    kind: "splash",
    ingredients: [
      { label: "Vitriol Salts / Brimstone", pattern: /(vitriol|brimstone|sulfur|acid\s*salt|caustic|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Distilled Solvent", pattern: /(solvent|distilled|alchemical\s*water|spirit|alcohol|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Glass Vial / Flask", pattern: /(vial|flask|bottle|glass|phial)/i, qty: 1, unitWeight: 0.2 }
    ]
  },
  {
    id: "fire_incendiary",
    match: /\b(alchemist's\s*fire|tindertwig|sunrod|fuse\s*grenade|liquid\s*blade|pellet\s*grenade|fire|flame|spark|flare|thermal)\b/i,
    kind: "splash",
    ingredients: [
      { label: "Brimstone & Phosphorus", pattern: /(phosphorus|brimstone|sulfur|ember|saltpeter|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Volatile Oil / Pitch", pattern: /(oil|pitch|tar|naphtha|solvent|grease|reagent)/i, qty: 1, unitWeight: 0.3 },
      { label: "Glass / Clay Flask", pattern: /(flask|vial|bottle|glass|clay|phial|jar)/i, qty: 1, unitWeight: 0.2 }
    ]
  },
  {
    id: "cold_cryo",
    match: /\b(liquid\s*ice|frost|ice|cold|chill|rime|cryo|winter)\b/i,
    kind: "splash",
    ingredients: [
      { label: "Cryo-Salts / Rime Powder", pattern: /(cryo|rime|frost|ice\s*salt|nitre|salt|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Distilled Water / Solvent", pattern: /(solvent|water|distilled|spirit|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Glass Vial / Flask", pattern: /(vial|flask|bottle|glass|phial)/i, qty: 1, unitWeight: 0.2 }
    ]
  },
  {
    id: "smoke_thunder_tangle",
    match: /\b(smokestick|thunderstone|flash\s*powder|tanglefoot|itching\s*powder|sneezing|ghast\s*retch|stink|blinding)\b/i,
    kind: "splash",
    ingredients: [
      { label: "Saltpeter / Resin / Charcoal", pattern: /(saltpeter|charcoal|resin|tar|sap|sulfur|powder|reagent)/i, qty: 1, unitWeight: 0.3 },
      { label: "Binding Mineral / Chalk", pattern: /(chalk|quartz|clay|lime|mineral|salt|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Alchemical Pouch / Casing", pattern: /(pouch|bag|casing|vial|flask|cloth|leather)/i, qty: 1, unitWeight: 0.2 }
    ]
  },
  {
    id: "weapon_blanch_oil",
    match: /\b(blanch|salve|unguent|balm|grease|lubricant|polish|oil\s*of)\b/i,
    kind: "alchemical",
    ingredients: [
      { label: "Powdered Metal / Mineral Dust", pattern: /(silver|cold\s*iron|adamantine|metal\s*dust|powder|mineral|ingot|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Binding Oil / Distilled Solvent", pattern: /(oil|solvent|grease|tallow|wax|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Tin / Glass Vial", pattern: /(vial|flask|tin|jar|bottle|glass)/i, qty: 1, unitWeight: 0.1 }
    ]
  },
  {
    id: "medical_antitoxin",
    match: /\b(antitoxin|antiplague|bloodblock|soothe|smelling\s*salt|styptic|trolldraught|healing|cure|restore|tonic|medicin|panacea|vermin\s*repellent|stillgut)\b/i,
    kind: "alchemical",
    ingredients: [
      { label: "Medicinal Herbs / Silverleaf", pattern: /(herb|silverleaf|botanical|root|flower|plant|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Purified Spring Essence / Solvent", pattern: /(solvent|water|spring|distilled|spirit|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Glass Vial / Flask", pattern: /(vial|flask|bottle|glass|phial)/i, qty: 1, unitWeight: 0.2 }
    ]
  },
  {
    id: "holy_water",
    match: /\b(holy\s*water|unholy\s*water)\b/i,
    kind: "splash",
    ingredients: [
      { label: "Powdered Silver Dust", pattern: /(silver|silver\s*dust|sacred|blessed|ingot)/i, qty: 1, unitWeight: 0.1 },
      { label: "Purified Spring Essence", pattern: /(water|spring|distilled|solvent|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Glass Vial / Flask", pattern: /(vial|flask|bottle|glass|phial)/i, qty: 1, unitWeight: 0.2 }
    ]
  },
  {
    id: "poison_toxin",
    match: /\b(poison|toxin|venom|belladonna|arsenic|nightshade|hemlock|aconite|black\s*lotus|drow|whinnis|adder|wyvern|shadow\s*essence|bile|cytillesh)\b/i,
    kind: "poison",
    ingredients: [
      { label: "Extracted Venom / Toxic Root", pattern: /(venom|toxin|poison|gland|nightshade|root|bile|extract)/i, qty: 1, unitWeight: 0.2 },
      { label: "Stabilizing Oil / Solvent", pattern: /(oil|solvent|distilled|alcohol|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Stoppered Glass Phial", pattern: /(phial|vial|flask|bottle|glass)/i, qty: 1, unitWeight: 0.1 }
    ]
  },
  {
    id: "brewing_spirits",
    match: /\b(ale|wine|mead|absinthe|spirits|whiskey|rum|beer|cider|ambrosia|tea|coffee|liquor|brandy)\b/i,
    kind: "brew",
    ingredients: [
      { label: "Fermented Grain / Botanicals", pattern: /(grain|herb|botanical|honey|malt|fruit|sugar|spice|reagent)/i, qty: 1, unitWeight: 0.5 },
      { label: "Purified Water / Yeast", pattern: /(water|yeast|solvent|spring|distilled)/i, qty: 1, unitWeight: 0.5 },
      { label: "Glass Bottle / Cask", pattern: /(bottle|cask|jug|mug|flask|vial|glass)/i, qty: 1, unitWeight: 0.3 }
    ]
  }
];

export function detectAlchemicalItemKind(item) {
  if (!item) return "alchemical";
  const subType = String(item.system?.subType || item.system?.equipmentType || "").toLowerCase();
  const name = String(item.name || "");
  if (subType === "potion" || /\b(potion|elixir)\b/i.test(name)) return "potion";
  if (subType === "poison") return "poison";
  for (const prof of PRECISE_ALCHEMY_RECIPES) {
    if (prof.match.test(name)) return prof.kind;
  }
  return "alchemical";
}

/**
 * Returns precise alchemical ingredients for any PF1e alchemical item, splash weapon,
 * poison, oil, or brew — scaling accurately by item GP value, Potency Tier, and Enchanted Infusions!
 */
export function getPreciseAlchemicalIngredients(item, { tierKey = "standard", infusionKeys = [], priceGp = 10 } = {}) {
  const name = String(item?.name || "");
  const subType = String(item?.system?.subType || "").toLowerCase();
  const tier = ALCHEMY_POTENCY_TIERS[tierKey] || ALCHEMY_POTENCY_TIERS.standard;

  let baseList = null;
  if (subType === "poison") {
    baseList = PRECISE_ALCHEMY_RECIPES.find(r => r.id === "poison_toxin")?.ingredients;
  }
  if (!baseList) {
    const matched = PRECISE_ALCHEMY_RECIPES.find(r => r.match.test(name));
    baseList = matched?.ingredients;
  }
  if (!baseList) {
    baseList = [
      { label: "Alchemical Reagents / Salts", pattern: /(reagent|salt|herb|extract|sulfur|solvent|alchemical)/i, qty: 1, unitWeight: 0.2 },
      { label: "Distilled Solvent", pattern: /(solvent|distilled|water|spirit|oil|reagent)/i, qty: 1, unitWeight: 0.2 },
      { label: "Glass Vial / Flask", pattern: /(vial|flask|bottle|glass|phial)/i, qty: 1, unitWeight: 0.2 }
    ];
  }

  const extraScale = priceGp >= 150 ? 2 : 1;
  const list = baseList.map((ing, idx) => ({
    ...ing,
    qty: idx === 0 ? Math.max(1, ing.qty * extraScale) : ing.qty
  }));

  if (tier.catalyst) {
    list.push({ ...tier.catalyst });
  }
  if (tier.extraResidueQty) {
    list.push({
      label: "Arcane Residue (Arcane Alchemy Binder)",
      pattern: /(arcane\s*residue|enchanting\s*dust|arcane\s*dust|residuum)/i,
      qty: tier.extraResidueQty,
      unitWeight: 0.1
    });
  }

  for (const ik of (infusionKeys || [])) {
    const inf = ALCHEMY_INFUSIONS[ik];
    if (!inf) continue;
    list.push({
      label: `${inf.catalystLabel} (${inf.tag})`,
      pattern: inf.catalystPattern,
      qty: 1,
      unitWeight: 0.2
    });
  }

  return list;
}

// ─── CALLIGRAPHY & SCROLL SCRIBING TIERS + METAMAGIC FLOURISHES ─────────────

export const CALLIGRAPHY_SCROLL_TIERS = {
  standard: {
    id: "standard",
    label: "Standard Spell Scroll",
    shortLabel: "Standard",
    prefix: "",
    minRanks: 0,
    dcBonus: 0,
    priceMult: 1.0,
    requiredToolTier: "standard",
    clBonus: 0,
    saveDcBonus10x: 0,
    maxFlourishes: 0,
    summary: "Official PF1e Spell Scroll (CL × SL × 25 GP) with Calligraphy quality variance."
  },
  illuminated: {
    id: "illuminated",
    label: "Illuminated Scroll (50+ Calligraphy Ranks)",
    shortLabel: "Illuminated",
    prefix: "Illuminated ",
    minRanks: 50,
    dcBonus: 35,
    priceMult: 1.75,
    requiredToolTier: "masterwork",
    clBonus: 2,
    saveDcBonus10x: 10,
    maxFlourishes: 1,
    extraIngredient: {
      label: "Silver-Flecked / Illuminated Ink",
      pattern: /(illuminated|gold\s*leaf|silver\s*ink|arcane\s*ink|runic\s*ink|ink)/i,
      qty: 1,
      unitWeight: 0.1
    },
    summary: "+2 Effective Caster Level, +10 Save DC (+1 in 1x), supports 1 Metamagic Flourish."
  },
  grimoire: {
    id: "grimoire",
    label: "Grand Runic Scroll (100+ Calligraphy Ranks)",
    shortLabel: "Runic Grand",
    prefix: "Grand Runic ",
    minRanks: 100,
    dcBonus: 75,
    priceMult: 3.0,
    requiredToolTier: "magic",
    clBonus: 4,
    saveDcBonus10x: 20,
    maxFlourishes: 2,
    extraIngredient: {
      label: "Illuminated Gold Leaf / Mana Crystal",
      pattern: /(gold\s*leaf|mana\s*crystal|residuum|illuminated|diamond|arcane\s*residue)/i,
      qty: 1,
      unitWeight: 0.1
    },
    summary: "+4 Effective Caster Level, +20 Save DC (+2 in 1x), supports up to 2 Metamagic Flourishes!"
  }
};

export const CALLIGRAPHY_FLOURISHES = {
  extend: {
    id: "extend",
    label: "Extended Script (2× Duration)",
    tag: "Extended",
    dcAdd: 20,
    priceMult: 1.35,
    effect: "Doubles the spell's duration when cast from this scroll."
  },
  silent_still: {
    id: "silent_still",
    label: "Whispered Glyph (No Verbal/Somatic)",
    tag: "Whispered",
    dcAdd: 25,
    priceMult: 1.3,
    effect: "Can be activated silently with a single thumb-press, bypassing silence or grapple."
  },
  piercing: {
    id: "piercing",
    label: "Spell-Piercing Sigils (+50 vs SR)",
    tag: "Piercing",
    dcAdd: 30,
    priceMult: 1.4,
    effect: "Grants +50 (+5 in 1x) bonus on Caster Level checks to overcome Spell Resistance."
  },
  empower: {
    id: "empower",
    label: "Empowered Calligraphy (+50% Dice)",
    tag: "Empowered",
    dcAdd: 45,
    priceMult: 1.75,
    effect: "Increases all variable numeric effects of the scribed spell by +50%."
  },
  maximize: {
    id: "maximize",
    label: "Maximized Runic Script (Max Dice)",
    tag: "Maximized",
    dcAdd: 65,
    priceMult: 2.25,
    effect: "All variable numeric dice of the scribed spell roll maximum values!"
  },
  twin_scribe: {
    id: "twin_scribe",
    label: "Double-Sided Vellum (2 Charges)",
    tag: "Twin-Inscribed",
    dcAdd: 35,
    priceMult: 1.85,
    effect: "Inscribes two complete castings onto opposite faces of the reinforced vellum (2 Uses)."
  }
};

// ─── SPELL LEVEL / SCHOOL EXTRACTION FOR PF1E V12 SPELL DOCUMENTS ───────────

export function extractSpellMeta(spellDoc) {
  const sys = spellDoc?.system || {};
  const learnedAt = sys.learnedAt?.class || {};
  let minLevel = Number(sys.level);
  if (!Number.isFinite(minLevel) || minLevel < 0) minLevel = 99;
  const classLevels = [];
  if (Array.isArray(learnedAt)) {
    for (const pair of learnedAt) {
      if (Array.isArray(pair) && pair.length >= 2) {
        const lv = Number(pair[1]);
        if (Number.isFinite(lv)) {
          classLevels.push({ cls: String(pair[0]), lv });
          if (lv < minLevel) minLevel = lv;
        }
      }
    }
  } else if (learnedAt && typeof learnedAt === "object") {
    for (const [cls, lvRaw] of Object.entries(learnedAt)) {
      const lv = Number(lvRaw);
      if (Number.isFinite(lv)) {
        classLevels.push({ cls, lv });
        if (lv < minLevel) minLevel = lv;
      }
    }
  }
  if (minLevel > 9 || minLevel < 0) minLevel = 1;
  const minCl = minLevel === 0 ? 1 : Math.max(1, (minLevel * 2) - 1);
  const school = String(sys.school || "uni").toLowerCase();
  const subschool = String(sys.subschool || "").toLowerCase();
  const types = String(sys.types || "").toLowerCase();

  // Classify tradition (arcane / divine / psychic)
  const clsNames = classLevels.map(c => c.cls.toLowerCase()).join(" ");
  let defaultTradition = "arcane";
  if (/\b(cleric|oracle|druid|paladin|ranger|inquisitor|warpriest|shaman)\b/.test(clsNames) && !/\b(wizard|sorcerer|magus|arcanist|bard|witch)\b/.test(clsNames)) {
    defaultTradition = "divine";
  } else if (/\b(psychic|occultist|mesmerist|spiritualist|medium|kineticist)\b/.test(clsNames) && !/\b(wizard|sorcerer|cleric|druid)\b/.test(clsNames)) {
    defaultTradition = "psychic";
  }

  return {
    spellLevel: minLevel,
    minCl,
    school,
    subschool,
    types,
    defaultTradition,
    classSummary: classLevels.slice(0, 4).map(c => `${c.cls} ${c.lv}`).join(", ")
  };
}

/**
 * Computes price, DC, and precise alchemical ingredients for Brewing a PF1e Spell Potion!
 */
export function computeBrewPotionPlan(spellDoc, { cl = null, tierKey = "standard", infusionKeys = [], baseDc = 150 } = {}) {
  const meta = extractSpellMeta(spellDoc);
  const effCl = Math.max(meta.minCl, Math.min(20, Number(cl || meta.minCl)));
  const tier = ALCHEMY_POTENCY_TIERS[tierKey] || ALCHEMY_POTENCY_TIERS.standard;

  // Official PF1e Brew Potion market price: 50 * SL * CL (Cantrip SL = 0.5)
  const slFactor = meta.spellLevel === 0 ? 0.5 : meta.spellLevel;
  let priceMult = tier.priceMult;
  let modDc = tier.dcBonus;
  for (const ik of (infusionKeys || [])) {
    const inf = ALCHEMY_INFUSIONS[ik];
    if (inf) {
      priceMult *= inf.priceMult;
      modDc += inf.dcAdd;
    }
  }
  const baseMarketGp = Math.round(50 * slFactor * effCl);
  const targetGp = Math.max(25, Math.round(baseMarketGp * priceMult));
  const dc = Math.round(baseDc + (meta.spellLevel * 15) + (effCl * 5) + modDc);

  // School-specific precise botanical / reagent ingredient!
  const sch = meta.school;
  const hay = `${spellDoc?.name || ""} ${meta.subschool} ${meta.types}`.toLowerCase();
  let schoolIng = { label: "Medicinal Herbs / Catalytic Extracts", pattern: /(herb|reagent|extract|botanical|essence|alchemical)/i, qty: Math.max(1, meta.spellLevel), unitWeight: 0.2 };
  if (/healing|cure|restor|regenerat|remove|neutralize/.test(hay)) {
    schoolIng = { label: "Sunblessed Herb / Silverleaf", pattern: /(sunblessed|silverleaf|herb|sacred|lotus|reagent|extract)/i, qty: Math.max(1, meta.spellLevel), unitWeight: 0.2 };
  } else if (sch === "trs" || /strength|grace|endurance|cunning|wisdom|splendor|barkskin|haste|enlarge|fly|stoneskin/.test(hay)) {
    schoolIng = { label: "Distilled Quicksilver / Transmutative Salt", pattern: /(quicksilver|salt|mercury|catalyst|reagent|extract)/i, qty: Math.max(1, meta.spellLevel), unitWeight: 0.2 };
  } else if (sch === "abj" || /shield|protection|resist|ward|sanctuary/.test(hay)) {
    schoolIng = { label: "Warding Salt / Silver Dust", pattern: /(ward|salt|silver|chalk|reagent|extract)/i, qty: Math.max(1, meta.spellLevel), unitWeight: 0.2 };
  } else if (sch === "ill" || /invisib|blur|disguise|mirror|vanish/.test(hay)) {
    schoolIng = { label: "Prism Dust / Shadow Essence", pattern: /(prism|shadow|umbral|crystal|dust|reagent|extract)/i, qty: Math.max(1, meta.spellLevel), unitWeight: 0.2 };
  } else if (sch === "evo" || /fire|cold|acid|shock|lightning|flame|frost/.test(hay)) {
    schoolIng = { label: "Elemental Salts / Brimstone", pattern: /(brimstone|ember|cryo|frost|vitriol|salt|elemental|reagent)/i, qty: Math.max(1, meta.spellLevel), unitWeight: 0.2 };
  }

  const residueQty = Math.max(1, meta.spellLevel + (tier.extraResidueQty || 0));
  const ingredients = [
    schoolIng,
    { label: "Arcane Residue", pattern: /(arcane\s*residue|enchanting\s*dust|arcane\s*dust|residuum)/i, qty: residueQty, unitWeight: 0.1 },
    { label: meta.spellLevel >= 2 || tierKey !== "standard" ? "Crystal Vial" : "Glass Vial / Flask", pattern: /(crystal\s*vial|vial|flask|bottle|glass|phial)/i, qty: 1, unitWeight: 0.2 }
  ];

  if (tier.catalyst) ingredients.push({ ...tier.catalyst });
  for (const ik of (infusionKeys || [])) {
    const inf = ALCHEMY_INFUSIONS[ik];
    if (inf) ingredients.push({ label: `${inf.catalystLabel} (${inf.tag})`, pattern: inf.catalystPattern, qty: 1, unitWeight: 0.2 });
  }

  return { meta, effCl: effCl + (tier.clBonus || 0), baseCl: effCl, baseMarketGp, targetGp, dc, tier, ingredients };
}

/**
 * Computes price, DC, and precise Calligraphy ingredients for Scribing a PF1e Spell Scroll!
 */
export function computeScribeScrollPlan(spellDoc, { cl = null, tradition = null, tierKey = "standard", flourishKeys = [], baseDc = 140 } = {}) {
  const meta = extractSpellMeta(spellDoc);
  const effTradition = tradition || meta.defaultTradition;
  const effCl = Math.max(meta.minCl, Math.min(20, Number(cl || meta.minCl)));
  const tier = CALLIGRAPHY_SCROLL_TIERS[tierKey] || CALLIGRAPHY_SCROLL_TIERS.standard;

  // Official PF1e Scribe Scroll market price: 25 * SL * CL (Cantrip SL = 0.5)
  const slFactor = meta.spellLevel === 0 ? 0.5 : meta.spellLevel;
  let priceMult = tier.priceMult;
  let modDc = tier.dcBonus;
  for (const fk of (flourishKeys || [])) {
    const fl = CALLIGRAPHY_FLOURISHES[fk];
    if (fl) {
      priceMult *= fl.priceMult;
      modDc += fl.dcAdd;
    }
  }
  const baseMarketGp = Math.max(12.5, Number((25 * slFactor * effCl).toFixed(1)));
  const targetGp = Math.max(13, Math.round(baseMarketGp * priceMult));
  const dc = Math.round(baseDc + (meta.spellLevel * 15) + (effCl * 5) + modDc);

  const paperLabel = effTradition === "divine"
    ? "Blessed Vellum / Parchment"
    : effTradition === "psychic"
      ? "Astral Vellum / Parchment"
      : "Fine Parchment / Vellum";
  const inkLabel = effTradition === "divine"
    ? "Sacred / Gold-Leaf Ink"
    : effTradition === "psychic"
      ? "Quicksilver / Umbral Ink"
      : "Arcane / Runic Ink";

  const residueQty = Math.max(1, Math.ceil((meta.spellLevel + 1) * 0.75) + (tierKey === "grimoire" ? 2 : 0));
  const ingredients = [
    { label: paperLabel, pattern: /(parchment|vellum|paper|scroll\s*stock)/i, qty: meta.spellLevel >= 6 ? 2 : 1, unitWeight: 0.1 },
    { label: inkLabel, pattern: /(ink|pigment|quill|gold\s*leaf|lampblack|dye)/i, qty: meta.spellLevel >= 5 ? 2 : 1, unitWeight: 0.1 },
    { label: "Arcane Residue", pattern: /(arcane\s*residue|enchanting\s*dust|arcane\s*dust|residuum)/i, qty: residueQty, unitWeight: 0.1 }
  ];

  if (tier.extraIngredient) ingredients.push({ ...tier.extraIngredient });
  if (meta.spellLevel >= 5) {
    ingredients.push({
      label: "Pure Mana Crystal / Illuminated Gold Leaf (High-Circle)",
      pattern: /(mana\s*crystal|gold\s*leaf|residuum|diamond|star\s*ruby|arcane\s*residue)/i,
      qty: 1,
      unitWeight: 0.1
    });
  }

  return {
    meta,
    tradition: effTradition,
    effCl: effCl + (tier.clBonus || 0),
    baseCl: effCl,
    baseMarketGp,
    targetGp,
    dc,
    tier,
    ingredients
  };
}

/**
 * Scales a dice formula by adding `extraDice` (e.g. "1d60" + 2 -> "3d60", "1d8 + 1" + 1 -> "2d8 + 1")
 * and optionally adds a flat bonus.
 */
export function scaleAlchemicalDiceFormula(formula, { extraDice = 0, flatBonus = 0 } = {}) {
  let out = String(formula || "").trim();
  if (!out) return out;
  if (extraDice > 0) {
    out = out.replace(/(\d+)d(\d+)/i, (m, count, faces) => `${Number(count) + extraDice}d${faces}`);
  }
  if (flatBonus !== 0) {
    out = `${out} ${flatBonus > 0 ? `+ ${flatBonus}` : `- ${Math.abs(flatBonus)}`}`;
  }
  return out;
}

/**
 * Builds a complete, ready-to-embed PF1e v12 Potion or Scroll consumable Item from a spell document
 * with Calligraphy/Alchemy Tier scaling, Metamagic/Infusions, and rolled D200 variance!
 */
export function buildSpellConsumableItemData(spellObj, {
  mode = "potion", // "potion" | "scroll"
  cl = 1,
  spellLevel = 1,
  tradition = "arcane",
  tierObj = null,
  modTags = [],
  modEffects = [],
  targetGp = 50,
  saveDcDelta10x = 0,
  clVariance = 0,
  potencyFlatBonus = 0,
  quantity = 1,
  usesOverride = null,
  is10x = true,
  craftSummaryHtml = ""
} = {}) {
  const scale = is10x ? 10 : 1;
  const finalCl = Math.max(1, cl + clVariance);
  const saveDcShift = Math.round((saveDcDelta10x + (tierObj?.saveDcBonus10x || 0)) / (is10x ? 1 : 10));
  const prefix = tierObj?.prefix || "";
  const tagPrefix = modTags.length ? `[${modTags.join(", ")}] ` : "";
  const baseLabel = mode === "scroll" ? "Scroll of" : "Potion of";
  const finalName = `${prefix}${baseLabel} ${spellObj.name}${tagPrefix ? ` ${tagPrefix.trim()}` : ""}`;

  // Clone actions from the spell so clicking "Use" rolls real healing / damage / saves in PF1e v12!
  const rawActions = spellObj.system?.actions || {};
  const clonedActions = Array.isArray(rawActions)
    ? rawActions.map(a => foundry.utils.deepClone(a))
    : Object.values(rawActions).map(a => foundry.utils.deepClone(a));

  const actionsMap = {};
  for (const act of clonedActions) {
    const aid = act._id || (typeof foundry !== "undefined" && foundry?.utils?.randomID ? foundry.utils.randomID(16) : Math.random().toString(36).slice(2, 18));
    act._id = aid;
    if (act.save?.dc !== undefined && saveDcShift !== 0) {
      const baseDcNum = Number(act.save.dc);
      if (Number.isFinite(baseDcNum) && baseDcNum > 0) {
        act.save.dc = String(baseDcNum + saveDcShift);
      } else {
        const defaultBase = (10 + spellLevel + Math.ceil(spellLevel / 2)) * scale;
        act.save.dc = String(defaultBase + saveDcShift);
      }
    }
    if (Array.isArray(act.damage?.parts) && (tierObj?.extraDice || potencyFlatBonus)) {
      for (const part of act.damage.parts) {
        if (typeof part === "object" && part.formula) {
          part.formula = scaleAlchemicalDiceFormula(part.formula, {
            extraDice: tierObj?.extraDice || 0,
            flatBonus: potencyFlatBonus
          });
        }
      }
    }
    actionsMap[aid] = act;
  }

  const origDesc = spellObj.system?.description?.value || "";
  const enhBanner = `
    <div style="border-left:3px solid ${mode === "scroll" ? "#e6b85c" : "#2ecc71"}; padding:6px 8px; margin-bottom:8px; background:rgba(0,0,0,0.12); border-radius:4px;">
      <strong>${mode === "scroll" ? "📜 Scribed via Calligraphy" : "⚗️ Brewed via Master Alchemy"}:</strong>
      ${tierObj?.shortLabel || "Standard"} · <strong>CL ${finalCl}</strong> (${tradition.toUpperCase()})
      ${saveDcShift !== 0 ? ` · Save DC ${saveDcShift > 0 ? `+${saveDcShift}` : saveDcShift}` : ""}
      ${potencyFlatBonus !== 0 ? ` · Potency ${potencyFlatBonus > 0 ? `+${potencyFlatBonus}` : potencyFlatBonus}` : ""}
      ${modEffects.length ? `<ul style="margin:4px 0 0 16px;">${modEffects.map(e => `<li>${e}</li>`).join("")}</ul>` : ""}
      ${craftSummaryHtml}
    </div>
  `;

  return {
    name: finalName,
    type: "consumable",
    img: mode === "scroll"
      ? (spellObj.img && !/mystery-man/.test(spellObj.img) ? spellObj.img : "icons/svg/book.svg")
      : (spellObj.img && !/mystery-man/.test(spellObj.img) ? spellObj.img : "icons/svg/acid.svg"),
    system: {
      subType: mode === "scroll" ? "scroll" : "potion",
      quantity: Math.max(1, quantity),
      price: { base: Math.round(targetGp), unit: "gp" },
      weight: { value: mode === "scroll" ? 0.1 : 0.5 },
      cl: finalCl,
      aura: { school: spellObj.system?.school || "uni" },
      identified: true,
      uses: {
        per: usesOverride && usesOverride > 1 ? "charges" : "single",
        value: usesOverride && usesOverride > 1 ? usesOverride : 1,
        maxFormula: usesOverride && usesOverride > 1 ? String(usesOverride) : "1",
        autoDeductChargesCost: "1"
      },
      actions: actionsMap,
      description: {
        value: `${enhBanner}${origDesc}`
      }
    },
    flags: {
      [MODULE_ID]: {
        craftedMode: mode,
        alchemyTier: mode === "potion" ? (tierObj?.id || "standard") : undefined,
        calligraphyTier: mode === "scroll" ? (tierObj?.id || "standard") : undefined,
        craftedModifiers: modTags,
        is10xScaled: Boolean(is10x)
      }
    }
  };
}
