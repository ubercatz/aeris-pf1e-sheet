/**
 * @file scripts/wand-venom-registry.mjs
 * Exclusive Magic Craft Engines for PF1e D200 Master:
 * 1. Wand, Rod & Staffwright (Spell Wands, Multi-Spell Rechargeable Staves, Core Woods, Focus Crystals, D200 Variance)
 * 2. Master Venomcraft (Broadened Poison/Toxin/Antidote/Blight crafting, Potency Tiers, Delivery Vector Conversions, Immunity-Piercing Arcane Blight)
 * 3. Meaningful 10-Category Wondrous Item Classification & Exclusive Crafter Routing
 * 4. Artisan Specialty Material Upgrades for Jewelry, Tailoring, Leatherworking, Bowyer & Hearth Cooking
 */

import { extractSpellMeta } from "./alchemy-calligraphy-registry.mjs";

const MODULE_ID = "pf1-altsheet-reworked";

// ─── 1. WAND, ROD & STAFFWRIGHT ENGINE ──────────────────────────────────────

export const WAND_CORE_MATERIALS = {
  ash: {
    id: "ash",
    label: "Seasoned Ash / Oak",
    shortLabel: "Ash",
    minRanks: 0,
    dcBonus: 0,
    priceMult: 1.0,
    clBonus: 0,
    saveDcBonus10x: 0,
    bonusCharges: 0,
    ingredient: { label: "Crafting Timber / Hardwood", pattern: /(timber|wood|lumber|oak|ash|hardwood)/i, qty: 1, unitWeight: 1.0 },
    summary: "Reliable standard arcane conduit."
  },
  darkwood: {
    id: "darkwood",
    label: "Darkwood Core (40+ Ranks)",
    shortLabel: "Darkwood",
    minRanks: 40,
    dcBonus: 25,
    priceMult: 1.35,
    clBonus: 1,
    saveDcBonus10x: 0,
    bonusCharges: 5,
    ingredient: { label: "Darkwood Timber / Core", pattern: /(darkwood|heartwood|ironwood|refined.*timber)/i, qty: 1, unitWeight: 0.5 },
    summary: "Half weight, +1 Effective CL, +5 bonus wand charges (+1 staff charge)."
  },
  elderwood: {
    id: "elderwood",
    label: "Fey Elderwood Core (80+ Ranks)",
    shortLabel: "Elderwood",
    minRanks: 80,
    dcBonus: 55,
    priceMult: 1.85,
    clBonus: 2,
    saveDcBonus10x: 10,
    bonusCharges: 10,
    ingredient: { label: "Fey Elderwood / Astral Wood", pattern: /(elderwood|fey.*wood|darkwood|astral|arcane\s*residue)/i, qty: 1, unitWeight: 0.5 },
    summary: "+2 Effective CL, +10 Save DC (+1 in 1x), +10 wand charges (+2 staff charges)."
  },
  dragonbone: {
    id: "dragonbone",
    label: "Runed Dragonbone / Mithral (120+ Ranks)",
    shortLabel: "Dragonbone",
    minRanks: 120,
    dcBonus: 95,
    priceMult: 2.75,
    clBonus: 3,
    saveDcBonus10x: 20,
    bonusCharges: 15,
    ingredient: { label: "Dragonbone / Mithral Rod Core", pattern: /(dragonbone|dragon.*scale|dragonhide|mithral|adamantine|mana\s*crystal)/i, qty: 1, unitWeight: 1.0 },
    summary: "+3 Effective CL, +20 Save DC (+2 in 1x), +15 wand charges (+3 staff charges), double durability."
  }
};

export const WAND_FOCUS_CRYSTALS = {
  quartz: {
    id: "quartz",
    label: "Clear Quartz Focus",
    tag: "Quartz",
    dcAdd: 0,
    priceAdd: 25,
    clBonus: 0,
    saveDcBonus10x: 0,
    ingredient: { label: "Focus Crystal / Quartz", pattern: /(quartz|crystal|glass|lens|gem)/i, qty: 1, unitWeight: 0.2 },
    effect: "Standard stable arcane focus."
  },
  ruby: {
    id: "ruby",
    label: "Fire Ruby Focus (+10 Evocation/Fire DC)",
    tag: "Fire-Tuned",
    dcAdd: 20,
    priceAdd: 250,
    clBonus: 1,
    saveDcBonus10x: 10,
    ingredient: { label: "Ruby / Flame Catalyst", pattern: /(ruby|fire\s*opal|ember|phoenix|flame|gem)/i, qty: 1, unitWeight: 0.1 },
    effect: "+1 CL and +10 (+1) Save DC on Evocation / elemental spells."
  },
  sapphire: {
    id: "sapphire",
    label: "Star Sapphire Focus (+10 Abj/Trans DC)",
    tag: "Ward-Tuned",
    dcAdd: 20,
    priceAdd: 250,
    clBonus: 1,
    saveDcBonus10x: 10,
    ingredient: { label: "Sapphire / Frost Catalyst", pattern: /(sapphire|frostheart|crystal|gem)/i, qty: 1, unitWeight: 0.1 },
    effect: "+1 CL and +10 (+1) Save DC on defensive, frost, or transmutation spells."
  },
  astral: {
    id: "astral",
    label: "Astral Prism Focus (Spell-Piercing +30 SR)",
    tag: "Astral-Piercing",
    dcAdd: 35,
    priceAdd: 500,
    clBonus: 1,
    saveDcBonus10x: 10,
    ingredient: { label: "Astral Quartz / Mana Crystal", pattern: /(astral|mana\s*crystal|diamond|sunstone|residuum|prism)/i, qty: 1, unitWeight: 0.1 },
    effect: "+1 CL, +10 Save DC, and +30 (+3) on Caster Level checks to bypass Spell Resistance."
  },
  mana_core: {
    id: "mana_core",
    label: "Pure Mana Core (Arcane Recharge / Empower)",
    tag: "Mana-Cored",
    dcAdd: 55,
    priceAdd: 1200,
    clBonus: 2,
    saveDcBonus10x: 20,
    ingredient: { label: "Pure Mana Crystal / Diamond", pattern: /(mana\s*crystal|diamond|residuum|dragonheart|star\s*ruby)/i, qty: 1, unitWeight: 0.2 },
    effect: "+2 CL, +20 Save DC, and restores 1 charge at dawn (Staff) or boosts variable dice by +25% (Wand)."
  }
};

/**
 * Computes exact PF1e pricing, DC, and precise materials for crafting a Spell Wand (10/25/50 charges)
 * OR a Rechargeable Arcane Staff (1–3 spells, 10 charges)!
 */
export function computeWandOrStaffPlan(primarySpell, {
  form = "wand", // "wand" | "staff"
  cl = null,
  charges = 50,
  secondarySpells = [],
  coreKey = "ash",
  crystalKey = "quartz",
  baseDc = 150
} = {}) {
  const meta = extractSpellMeta(primarySpell);
  const core = WAND_CORE_MATERIALS[coreKey] || WAND_CORE_MATERIALS.ash;
  const crystal = WAND_FOCUS_CRYSTALS[crystalKey] || WAND_FOCUS_CRYSTALS.quartz;
  const minCl = form === "staff" ? Math.max(8, meta.minCl) : meta.minCl;
  const baseCl = Math.max(minCl, Math.min(20, Number(cl || minCl)));
  const slFactor = meta.spellLevel === 0 ? 0.5 : meta.spellLevel;

  let baseMarketGp = 0;
  let finalCharges = charges;

  if (form === "wand") {
    // Official PF1e Wand: 750 * SL * CL for 50 charges (pro-rated for partial-charge wands 10/25/50!)
    const full50 = Math.round(750 * slFactor * baseCl);
    const chargeRatio = Math.max(0.2, Math.min(1.0, Number(charges || 50) / 50));
    baseMarketGp = Math.max(150, Math.round(full50 * chargeRatio));
    finalCharges = Math.max(10, Math.min(75, Number(charges || 50) + (core.bonusCharges || 0)));
  } else {
    // Official PF1e Staff: 400 * HighestSL * CL + 300 * 2ndSL * CL + 200 * 3rdSL * CL
    const allMetas = [meta, ...(secondarySpells || []).slice(0, 2).map(s => extractSpellMeta(s))];
    allMetas.sort((a, b) => b.spellLevel - a.spellLevel);
    const mults = [400, 300, 200];
    baseMarketGp = allMetas.reduce((acc, m, i) => {
      const f = m.spellLevel === 0 ? 0.5 : m.spellLevel;
      return acc + Math.round(mults[i] * f * baseCl);
    }, 0);
    baseMarketGp = Math.max(1600, baseMarketGp);
    finalCharges = 10 + Math.floor((core.bonusCharges || 0) / 5);
  }

  const targetGp = Math.max(150, Math.round((baseMarketGp * core.priceMult) + crystal.priceAdd));
  const effCl = baseCl + (core.clBonus || 0) + (crystal.clBonus || 0);
  const dc = Math.round(baseDc + (meta.spellLevel * 15) + (baseCl * 5) + (form === "staff" ? 30 : 10) + core.dcBonus + crystal.dcAdd);

  const residueQty = Math.max(2, Math.min(25, Math.ceil(Math.sqrt(targetGp / 200))));
  const ingredients = [
    { ...core.ingredient, qty: form === "staff" ? 2 : 1 },
    { ...crystal.ingredient },
    { label: "Arcane Residue", pattern: /(arcane\s*residue|enchanting\s*dust|arcane\s*dust|residuum)/i, qty: residueQty, unitWeight: 0.1 }
  ];
  if (form === "staff") {
    ingredients.push({
      label: "Precious Metal Runic Bands",
      pattern: /(silver|gold|mithral|platinum|steel|iron|metal|ingot)/i,
      qty: 1,
      unitWeight: 0.5
    });
  }

  return {
    form,
    meta,
    baseCl,
    effCl,
    finalCharges,
    baseMarketGp,
    targetGp,
    dc,
    core,
    crystal,
    ingredients
  };
}

export function buildWandOrStaffItemData(primarySpellObj, {
  form = "wand",
  cl = 1,
  spellLevel = 1,
  secondarySpellObjs = [],
  charges = 50,
  core = WAND_CORE_MATERIALS.ash,
  crystal = WAND_FOCUS_CRYSTALS.quartz,
  targetGp = 750,
  saveDcDelta10x = 0,
  clVariance = 0,
  bonusCharges = 0,
  is10x = true,
  craftSummaryHtml = ""
} = {}) {
  const scale = is10x ? 10 : 1;
  const finalCl = Math.max(1, cl + clVariance);
  const totalCharges = Math.max(1, charges + bonusCharges);
  const totalSaveShift = Math.round((saveDcDelta10x + (core.saveDcBonus10x || 0) + (crystal.saveDcBonus10x || 0)) / (is10x ? 1 : 10));

  const allSpells = [primarySpellObj, ...(secondarySpellObjs || [])].filter(Boolean);
  const actionsMap = {};

  for (const sp of allSpells) {
    const rawActions = sp.system?.actions || {};
    const list = Array.isArray(rawActions) ? rawActions : Object.values(rawActions);
    const cloned = list.length ? list.map(a => foundry.utils.deepClone(a)) : [{ name: sp.name, activation: { type: "standard", cost: 1 }, actionType: "other" }];
    for (const act of cloned) {
      const aid = (typeof foundry !== "undefined" && foundry?.utils?.randomID) ? foundry.utils.randomID(16) : Math.random().toString(36).slice(2, 18);
      act._id = aid;
      if (allSpells.length > 1) act.name = `${sp.name}${act.name && act.name !== "Use" ? ` (${act.name})` : ""}`;
      if (act.save?.dc !== undefined && totalSaveShift !== 0) {
        const num = Number(act.save.dc);
        if (Number.isFinite(num) && num > 0) act.save.dc = String(num + totalSaveShift);
        else act.save.dc = String(((10 + spellLevel + Math.ceil(spellLevel / 2)) * scale) + totalSaveShift);
      }
      actionsMap[aid] = act;
    }
  }

  const corePrefix = core.id !== "ash" ? `${core.shortLabel} ` : "";
  const crystalTag = crystal.id !== "quartz" ? ` [${crystal.tag}]` : "";
  const finalName = form === "staff"
    ? `${corePrefix}Staff of ${primarySpellObj.name}${secondarySpellObjs.length ? ` & ${secondarySpellObjs.map(s => s.name).join(", ")}` : ""}${crystalTag}`
    : `${corePrefix}Wand of ${primarySpellObj.name}${crystalTag}`;

  const descHtml = `
    <div style="border-left:3px solid #9b59b6; padding:6px 8px; margin-bottom:8px; background:rgba(0,0,0,0.12); border-radius:4px;">
      <strong>🪄 Crafted via Wand &amp; Staffwright:</strong> ${core.label} · ${crystal.label}<br/>
      <strong>Effective CL:</strong> ${finalCl} · <strong>Charges:</strong> ${totalCharges}${form === "staff" ? " (Rechargeable)" : ""}
      ${totalSaveShift !== 0 ? ` · <strong>Save DC:</strong> ${totalSaveShift > 0 ? `+${totalSaveShift}` : totalSaveShift}` : ""}
      <div><em>${crystal.effect}</em></div>
      ${craftSummaryHtml}
    </div>
    ${allSpells.map(s => `<h4>${s.name}</h4>${s.system?.description?.value || ""}`).join("<hr/>")}
  `;

  return {
    name: finalName,
    type: "consumable",
    img: form === "staff" ? "icons/svg/aura.svg" : (primarySpellObj.img && !/mystery-man/.test(primarySpellObj.img) ? primarySpellObj.img : "icons/svg/lightning.svg"),
    system: {
      subType: form === "staff" ? "staff" : "wand",
      quantity: 1,
      price: { base: Math.round(targetGp), unit: "gp" },
      weight: { value: form === "staff" ? (core.id === "darkwood" ? 2.5 : 5) : 0.1 },
      cl: finalCl,
      aura: { school: primarySpellObj.system?.school || "uni" },
      identified: true,
      uses: {
        per: "charges",
        value: totalCharges,
        maxFormula: String(totalCharges),
        autoDeductChargesCost: "1"
      },
      actions: actionsMap,
      description: { value: descHtml }
    },
    flags: {
      [MODULE_ID]: {
        craftedMode: form,
        wandCore: core.id,
        wandCrystal: crystal.id,
        is10xScaled: Boolean(is10x)
      }
    }
  };
}

// ─── 2. BROADENED MASTER VENOMCRAFT ENGINE (POISON & TOXINS) ────────────────

export const VENOMCRAFT_TIERS = {
  standard: {
    id: "standard",
    label: "Standard Toxin / Antidote",
    shortLabel: "Standard",
    prefix: "",
    minRanks: 0,
    dcBonus: 0,
    priceMult: 1.0,
    saveDcBonus10x: 0,
    requiredToolTier: "standard",
    summary: "Baseline PF1e toxin or antivenom with independent D200 craft variance."
  },
  concentrated: {
    id: "concentrated",
    label: "Concentrated Venom (40+ Ranks)",
    shortLabel: "Concentrated",
    prefix: "Concentrated ",
    minRanks: 40,
    dcBonus: 30,
    priceMult: 2.25,
    saveDcBonus10x: 20,
    requiredToolTier: "masterwork",
    catalyst: { label: "Distilled Venom Concentrate", pattern: /(venom|toxin|concentrated.*catalyst|solvent|reagent)/i, qty: 1, unitWeight: 0.2 },
    summary: "+20 Save DC (+2 in 1x), +1 consecutive save required to cure."
  },
  virulent: {
    id: "virulent",
    label: "Virulent / Refined Blight (80+ Ranks)",
    shortLabel: "Virulent",
    prefix: "Virulent ",
    minRanks: 80,
    dcBonus: 65,
    priceMult: 5.0,
    saveDcBonus10x: 40,
    requiredToolTier: "masterwork",
    catalyst: { label: "Purified Alkahest / Black Lotus Sap", pattern: /(alkahest|black\s*lotus|venom|void\s*dust|arcane\s*residue)/i, qty: 1, unitWeight: 0.2 },
    summary: "+40 Save DC (+4 in 1x), immediate onset, +1 step to ability/HP damage dice."
  },
  arcane_blight: {
    id: "arcane_blight",
    label: "Arcane Blight / Immunity-Piercing (120+ Ranks)",
    shortLabel: "Arcane Blight",
    prefix: "Arcane Blight ",
    minRanks: 120,
    dcBonus: 110,
    priceMult: 12.0,
    saveDcBonus10x: 60,
    requiredToolTier: "magic",
    catalyst: { label: "Arcane Residue (Blight Infusion)", pattern: /(arcane\s*residue|void\s*dust|umbral|alkahest)/i, qty: 3, unitWeight: 0.1 },
    summary: "+60 Save DC (+6 in 1x), counts as magical curse-venom — bypasses mundane poison immunity (targets save at +40 instead of auto-immune)!"
  }
};

export const VENOM_DELIVERY_MODS = {
  default: { id: "default", label: "Original Delivery Vector", tag: "", dcAdd: 0, priceMult: 1.0, effect: "Uses the toxin's natural delivery vector." },
  injury: { id: "injury", label: "Stabilized Blade Coating (Injury, 2 Hits)", tag: "Blade-Coated", dcAdd: 20, priceMult: 1.35, effect: "Thickened oil stays active on a weapon for 2 successful strikes and never risks self-poisoning on application." },
  contact: { id: "contact", label: "Absorptive Contact Oil (Contact)", tag: "Contact Oil", dcAdd: 30, priceMult: 1.5, effect: "Converts delivery to Contact — penetrates bare skin or light leather on touch." },
  inhaled: { id: "inhaled", label: "Aerosol Vapor Vial (Inhaled 10 ft)", tag: "Vapor", dcAdd: 35, priceMult: 1.6, effect: "Converts into a throwable glass ampoule bursting into a 10 ft inhaled toxin cloud." },
  ingested: { id: "ingested", label: "Tasteless Elixir (Odorless Ingested)", tag: "Odorless", dcAdd: 25, priceMult: 1.4, effect: "Completely colorless and tasteless (+50 Perception / Alchemy DC to detect in food or drink)." }
};

/**
 * Broad Poisoncraft matcher — per user request, lets Craft (Poison) create ANYTHING
 * even vaguely poison, venom, toxin, disease, blight, spore, narcotic, caustic, or antivenom related!
 */
export const BROAD_POISON_PATTERN = /\b(poison|toxin|toxic|venom|antitoxin|antivenom|antidote|antiplague|bane|belladonna|arsenic|nightshade|hemlock|aconite|black\s*lotus|drow|whinnis|adder|wyvern|scorpion|spider|serpent|viper|basilisk|cockatrice|ghoul|lichen|spore|fungus|mold|blight|plague|disease|contagion|miasma|fume|chok|stink|nauseat|sicken|narcotic|opium|flayleaf|shiver|drug|sedative|sleeping|slumber|paralyt|bile|ichor|stinger|fang|gland|acid|caustic|vitriol|corrosive|blister|itch|sneez|vomit|retch|cytillesh|bloodroot|greenblood|sassone|terinav|ungol|burnt\s*othur|insanity\s*mist|nightmare\s*vapor|shadow\s*essence|striped\s*toadstool|wolfsbane|deathblade|dark\s*reaver|purple\s*worm|black\s*widow|centipede|wasp|manticore|medusa)/i;

export function isBroadPoisonItem(item) {
  if (!item) return false;
  const subType = String(item.system?.subType || item.system?.equipmentType || "").toLowerCase();
  const name = String(item.name || "");
  if (subType === "poison") return true;
  if (BROAD_POISON_PATTERN.test(name)) return true;
  const desc = String(item.system?.description?.value || "");
  if (item.type === "consumable" && /\b(poison|venom|toxin|antitoxin|disease|nauseated|sickened)\b/i.test(desc)) return true;
  return false;
}

// ─── 3. MEANINGFUL 10-CATEGORY WONDROUS CLASSIFICATION & EXCLUSIVE ROUTING ──

export const WONDROUS_MEANINGFUL_CATEGORIES = [
  { id: "all",            label: "All Wondrous & Magic Items",        crafter: "All Specialists" },
  { id: "ring_jewelry",   label: "💍 Rings, Amulets & Headbands",     crafter: "Craft (Jewelry & Gemcraft)" },
  { id: "cloak_garment",  label: "🧵 Cloaks, Robes & Textiles",       crafter: "Craft (Tailoring & Weaving)" },
  { id: "leather_gear",   label: "🥾 Boots, Belts, Gloves & Bags",    crafter: "Craft (Leatherworking & Cobbler)" },
  { id: "wand_rod_staff", label: "🪄 Wands, Rods & Staves",           crafter: "Craft (Carpentry, Woodcraft & Staffwright)" },
  { id: "scroll_tome",    label: "📜 Scrolls, Tomes & Tattoos",       crafter: "Craft (Calligraphy & Scrolls)" },
  { id: "potion_elixir",  label: "⚗️ Potions, Oils & Elixirs",        crafter: "Craft (Alchemy & Potions)" },
  { id: "poison_blight",  label: "☠️ Poisons, Antidotes & Blights",   crafter: "Craft (Poison & Venomcraft)" },
  { id: "armor_relic",    label: "🛡️ Helms, Bracers & Armor Relics",  crafter: "Craft (Armorsmith)" },
  { id: "weapon_relic",   label: "⚔️ Scabbards, Quivers & Ammo Relics", crafter: "Craft (Weaponsmith / Bowyer)" },
  { id: "curio_construct",label: "🏺 Figurines, Instruments, Traps & Hearth", crafter: "Craft (Carpentry / Pottery / Traps / Cooking)" }
];

/**
 * Classifies any Wondrous / Magic item into one of the 10 meaningful, mutually-clean categories!
 */
export function classifyMeaningfulWondrousCategory(item) {
  if (!item) return "curio_construct";
  const subType = String(item.system?.subType || item.system?.equipmentType || "").toLowerCase();
  const slot = String(item.system?.slot || "").toLowerCase();
  const name = String(item.name || "").toLowerCase();

  if (subType === "poison" || BROAD_POISON_PATTERN.test(name)) return "poison_blight";
  if (subType === "potion" || /\b(potion|elixir|oil of|philter|salve|unguent|balm|draught|tonic|glue|solvent|dust of|incense)\b/i.test(name)) return "potion_elixir";
  if (subType === "scroll" || /\b(scroll|tome|manual|grimoire|spellbook|book|journal|tattoo|pigment|quill|ink|page of spell|map)\b/i.test(name)) return "scroll_tome";
  if (["wand", "staff", "rod"].includes(subType) || /\b(wand|staff|rod|scepter|broom)\b/i.test(name)) return "wand_rod_staff";
  if (subType === "ring" || ["ring", "neck", "eyes"].includes(slot) || /\b(ring|amulet|necklace|pendant|brooch|periapt|phylactery|talisman|medallion|crown|circlet|diadem|tiara|headband|ioun|pearl|crystal|lens|goggle|spectacle|monocle|mirror|gem|scarab|charm|torc|earring)\b/i.test(name)) {
    return "ring_jewelry";
  }
  if (/\b(helm|bracers of armor|pauldron|greave|gauntlet.*steel|buckler|shield|breastplate|armor|gorget|plate)\b/i.test(name)) {
    return "armor_relic";
  }
  if (/\b(quiver|bracers of archery|scabbard|whetstone|bowstring|arrow|bolt|bullet|sheath|bayonet)\b/i.test(name)) {
    return "weapon_relic";
  }
  if (["feet", "hands", "belt", "wrists"].includes(slot) || /\b(boot|boots|slipper|sandal|glove|gauntlet|belt|bracer|bag of holding|haversack|handy|pack|pouch|saddle|harness|whip|bandolier|waterskin)\b/i.test(name)) {
    return "leather_gear";
  }
  if (["body", "chest", "shoulders", "head"].includes(slot) || /\b(cloak|robe|mantle|vestment|vest|hat|cap|hood|tunic|shirt|carpet|scarf|sash|mask|veil|tabard|banner|robe|shroud|cape)\b/i.test(name)) {
    return "cloak_garment";
  }
  return "curio_construct";
}

// ─── 4. HEARTH & MAGICAL COOKING RECIPES (FOR CRAFT COOKING / PROVISIONER) ──

export const HEARTH_BUFF_MEAL_RECIPES = [
  {
    id: "hearth_traveler_stew",
    name: "🍲 Hearty Traveler's Stew (Buff Meal)",
    dc: 130,
    targetPrice: 15,
    weight: 1.5,
    img: "icons/svg/item-bag.svg",
    ingredients: [
      { label: "Fresh Provisions / Meat", pattern: /(ration|meat|food|jerky|provision|herb|spice|reagent)/i, qty: 2, unitWeight: 0.5 },
      { label: "Medicinal Herbs / Spices", pattern: /(herb|spice|salt|silverleaf|botanical|reagent)/i, qty: 1, unitWeight: 0.1 }
    ],
    desc: "Feeds 4 adventurers during a rest. Grants +10 (+1) morale bonus on Fortitude saves and +20 (+2) temp HP for 8 hours."
  },
  {
    id: "hearth_dragon_jerky",
    name: "🍲 Dragon-Pepper Spiced Jerky (Buff Meal)",
    dc: 165,
    targetPrice: 45,
    weight: 0.5,
    img: "icons/svg/fire.svg",
    ingredients: [
      { label: "Cured Meat / Provisions", pattern: /(ration|meat|jerky|food|provision)/i, qty: 2, unitWeight: 0.3 },
      { label: "Brimstone / Exotic Spices", pattern: /(spice|pepper|brimstone|ember|herb|reagent)/i, qty: 1, unitWeight: 0.1 }
    ],
    desc: "Grants Fire Resistance 30 (3 in 1x) and +10 (+1) Initiative for 4 hours after consuming."
  },
  {
    id: "hearth_waybread",
    name: "🍲 Fey-Honey Elven Waybread (Buff Meal)",
    dc: 180,
    targetPrice: 75,
    weight: 0.5,
    img: "icons/svg/item-bag.svg",
    ingredients: [
      { label: "Fine Grain / Honey / Herbs", pattern: /(grain|honey|herb|bread|ration|food|silverleaf|reagent)/i, qty: 2, unitWeight: 0.3 },
      { label: "Arcane Residue (Fey Glaze)", pattern: /(arcane\s*residue|fey|sunblessed|reagent)/i, qty: 1, unitWeight: 0.1 }
    ],
    desc: "Removes Fatigue, restores 1d80+20 HP (1d8+2 in 1x), and sustains the eater for 2 full days."
  },
  {
    id: "hearth_heroes_banquet",
    name: "🍲 Grandmaster's Arcane Banquet (Buff Feast)",
    dc: 230,
    targetPrice: 350,
    weight: 4.0,
    img: "icons/svg/aura.svg",
    ingredients: [
      { label: "Choice Provisions / Exotic Meat", pattern: /(ration|meat|food|provision|wine|ale)/i, qty: 4, unitWeight: 1.0 },
      { label: "Sunblessed Herbs / Rare Spices", pattern: /(herb|silverleaf|sunblessed|spice|reagent)/i, qty: 2, unitWeight: 0.2 },
      { label: "Arcane Residue", pattern: /(arcane\s*residue|enchanting\s*dust|residuum)/i, qty: 2, unitWeight: 0.1 }
    ],
    desc: "Feeds up to 6 allies. Grants +10 (+1) morale to Attacks & Will saves, +40 (+4) vs Fear/Poison, and +40 Temp HP for 12 hours!"
  }
];
