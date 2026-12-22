/**
 * @file scripts/merchant-shop.mjs
 * Persistent Town Merchant & Crafting Supply Shops (Foundry v14.371 + PF1e v12.1 + D200 10x)
 *
 * - GM creates & manages persistent world Shops by Settlement Size (Thorp → Metropolis) & Specialty
 *   (General Store, Blacksmith & Armory, Arcane Emporium, Alchemist & Apothecary,
 *   Artisan's Guild & Materials, Magic Curio Vault, Black Market).
 * - Auto-stocks PF1e items, Artisan's Workbench crafting materials & tools, and procedural D200
 *   enchanted magic weapons/armor/catalysts (folding Gear Forge's procedural engine right into Shops!).
 * - Players browse visible shops from the HUD, Buy items (GP deducted, real PF1e v12 Item embedded,
 *   stock decremented) and Sell loot from their character sheet via GM Socket Relay!
 */

import { CompendiumCache } from "./compendium-cache.mjs";
import { MAGIC_GEAR_PRESETS, computeGearItemPriceGp } from "./monster-abilities-registry.mjs";
import { SPECIAL_MATERIALS, WEAPON_ENCHANTMENTS, ARMOR_ENCHANTMENTS } from "./enchantment-registry.mjs";
import { TRADE_TOOL_REQUIREMENTS } from "./artisan-tools-registry.mjs";
import { applyGranularRollVarianceToItem, getVarianceVisualMeta } from "./item-variance-inspector.mjs";

export const MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2, DialogV2 } = foundry.applications.api;

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export const SETTLEMENT_TIERS = [
  { id: "thorp",      label: "Thorp / Outpost",   baseValue: 50,    maxMagicEnh: 0, stockSize: 10, magicSlots: 0 },
  { id: "village",    label: "Village",           baseValue: 200,   maxMagicEnh: 1, stockSize: 14, magicSlots: 2 },
  { id: "small_town", label: "Small Town",        baseValue: 1000,  maxMagicEnh: 1, stockSize: 18, magicSlots: 4 },
  { id: "large_town", label: "Large Town",        baseValue: 2000,  maxMagicEnh: 2, stockSize: 22, magicSlots: 6 },
  { id: "small_city", label: "Small City",        baseValue: 4000,  maxMagicEnh: 3, stockSize: 26, magicSlots: 9 },
  { id: "metropolis", label: "Metropolis",        baseValue: 16000, maxMagicEnh: 5, stockSize: 32, magicSlots: 14 }
];

export const SHOP_SPECIALTIES = [
  { id: "general",    label: "🎒 General Outfitter",          desc: "Adventuring gear, rations, basic weapons, leather armor, potions & travel supplies." },
  { id: "blacksmith", label: "⚒️ Blacksmith & Armory",       desc: "Weapons, armor, shields, special materials, +1/+5 enchanted gear & smithing tools." },
  { id: "artisan",    label: "🛠️ Artisan's Guild & Materials", desc: "Every trade's Artisan Tools (Standard/MW), raw ingots, timber, leather, catalysts & reagents." },
  { id: "alchemist",  label: "🧪 Alchemist & Apothecary",     desc: "Healing potions, alchemical bombs, antitoxins, catalysts, reagents & alchemy kits." },
  { id: "arcane",     label: "✨ Arcane & Magic Curios",      desc: "Big Six magic items, spellbooks, arcane residue, enchanted catalysts & wondrous gear." },
  { id: "blackmarket",label: "🗝️ Black Market / Smuggler",    desc: "Rare enchanted relics, poisons, thieves' tools, exotic materials & higher markups." }
];

const SHOP_BASE_SUPPLIES = [
  { name: "Backpack", type: "container", kind: "supply", price: 2, weight: 2, tags: ["general", "artisan"], img: "icons/containers/bags/pack-leather-brown.webp" },
  { name: "Bedroll", type: "loot", kind: "supply", price: 0.1, weight: 5, tags: ["general"], img: "icons/sundries/survival/bedroll-brown.webp" },
  { name: "Trail Rations (5 days)", type: "consumable", kind: "supply", price: 2.5, weight: 5, tags: ["general"], img: "icons/consumables/food/bread-loaf-brown.webp" },
  { name: "Waterskin", type: "loot", kind: "supply", price: 1, weight: 4, tags: ["general"], img: "icons/containers/misc/waterskin-leather-brown.webp" },
  { name: "Hempen Rope (50 ft)", type: "loot", kind: "supply", price: 1, weight: 10, tags: ["general", "blackmarket"], img: "icons/sundries/survival/rope-coiled-brown.webp" },
  { name: "Silk Rope (50 ft)", type: "loot", kind: "supply", price: 10, weight: 5, tags: ["general", "blackmarket"], img: "icons/sundries/survival/rope-coiled-tan.webp" },
  { name: "Torch (Bundle of 5)", type: "loot", kind: "supply", price: 0.5, weight: 5, tags: ["general"], img: "icons/sundries/lights/torch-brown-lit.webp" },
  { name: "Arrows (20)", type: "loot", kind: "supply", price: 1, weight: 3, tags: ["general", "blacksmith"], img: "icons/weapons/ammunition/arrows-bodkin-yellow-red.webp" },
  { name: "Thieves' Tools", type: "loot", kind: "supply", price: 30, weight: 1, tags: ["general", "blackmarket"], img: "icons/tools/hand/lockpicks-steel-grey.webp" },
  { name: "Masterwork Thieves' Tools", type: "loot", kind: "supply", price: 100, weight: 2, tags: ["blackmarket", "artisan"], img: "icons/tools/hand/lockpicks-steel-grey.webp" },
  { name: "Healer's Kit (10 uses)", type: "consumable", kind: "supply", price: 50, weight: 1, tags: ["general", "alchemist"], img: "icons/containers/bags/pouch-leather-brown.webp" },
  { name: "Spellbook (Blank)", type: "loot", kind: "supply", price: 15, weight: 3, tags: ["arcane"], img: "icons/sundries/books/book-embossed-gold-purple.webp" },
  { name: "Spell Component Pouch", type: "loot", kind: "supply", price: 5, weight: 2, tags: ["arcane", "general"], img: "icons/containers/bags/pouch-leather-purple.webp" },
  { name: "Silver Holy Symbol", type: "loot", kind: "supply", price: 25, weight: 1, tags: ["general", "arcane"], img: "icons/equipment/neck/amulet-carved-stone-cross.webp" },
  { name: "Potion of Cure Light Wounds", type: "consumable", kind: "consumable", price: 50, weight: 0.5, tags: ["general", "alchemist", "arcane"], img: "icons/consumables/potions/potion-bottle-corked-red.webp" },
  { name: "Potion of Cure Moderate Wounds", type: "consumable", kind: "consumable", price: 300, weight: 0.5, tags: ["alchemist", "arcane"], img: "icons/consumables/potions/potion-bottle-corked-red.webp" },
  { name: "Potion of Cure Serious Wounds", type: "consumable", kind: "consumable", price: 750, weight: 0.5, tags: ["alchemist", "arcane"], img: "icons/consumables/potions/potion-bottle-corked-red.webp" },
  { name: "Alchemist's Fire", type: "consumable", kind: "consumable", price: 20, weight: 1, tags: ["alchemist", "general", "blackmarket"], img: "icons/consumables/potions/potion-flask-corked-orange.webp" },
  { name: "Acid Flask", type: "consumable", kind: "consumable", price: 10, weight: 1, tags: ["alchemist", "blackmarket"], img: "icons/consumables/potions/potion-flask-corked-green.webp" },
  { name: "Antitoxin", type: "consumable", kind: "consumable", price: 50, weight: 0.2, tags: ["alchemist", "general"], img: "icons/consumables/potions/vial-cork-green.webp" },
  // Artisan's Workbench Raw Materials & Reagents!
  { name: "Steel Ingot", type: "loot", kind: "material", price: 5, weight: 2, tags: ["artisan", "blacksmith", "general"], img: "icons/commodities/metal/ingot-iron.webp" },
  { name: "Cold Iron Ingot", type: "loot", kind: "material", price: 50, weight: 2, tags: ["artisan", "blacksmith", "blackmarket"], img: "icons/commodities/metal/ingot-steel-blue.webp" },
  { name: "Alchemical Silver Bar", type: "loot", kind: "material", price: 25, weight: 2, tags: ["artisan", "blacksmith", "alchemist"], img: "icons/commodities/metal/bar-silver.webp" },
  { name: "Mithral Ingot", type: "loot", kind: "material", price: 500, weight: 1, tags: ["artisan", "blacksmith", "blackmarket"], img: "icons/commodities/metal/bar-steel-silver.webp" },
  { name: "Adamantine Ingot", type: "loot", kind: "material", price: 1500, weight: 2, tags: ["artisan", "blacksmith", "blackmarket"], img: "icons/commodities/metal/ingot-black.webp" },
  { name: "Crafting Timber", type: "loot", kind: "material", price: 3, weight: 3, tags: ["artisan", "general"], img: "icons/commodities/materials/wood-log.webp" },
  { name: "Darkwood Plank", type: "loot", kind: "material", price: 50, weight: 1.5, tags: ["artisan", "arcane"], img: "icons/commodities/wood/wood-plank-brown.webp" },
  { name: "Treated Leather", type: "loot", kind: "material", price: 4, weight: 1.5, tags: ["artisan", "general", "blacksmith"], img: "icons/commodities/leather/leather-brown.webp" },
  { name: "Dragonhide Pelt", type: "loot", kind: "material", price: 250, weight: 2, tags: ["artisan", "blackmarket"], img: "icons/commodities/leather/leather-scales-red.webp" },
  { name: "Arcane Residue", type: "loot", kind: "material", price: 5, weight: 0.1, tags: ["artisan", "arcane", "alchemist"], img: "icons/svg/aura.svg" },
  // Master Alchemy & Calligraphy Supplies!
  { name: "Vitriol Salts / Brimstone", type: "loot", kind: "material", price: 3, weight: 0.2, tags: ["alchemist", "artisan"], img: "icons/svg/acid.svg" },
  { name: "Brimstone & Phosphorus", type: "loot", kind: "material", price: 4, weight: 0.2, tags: ["alchemist", "artisan", "blackmarket"], img: "icons/svg/fire.svg" },
  { name: "Cryo-Salts / Rime Powder", type: "loot", kind: "material", price: 5, weight: 0.2, tags: ["alchemist", "artisan"], img: "icons/svg/acid.svg" },
  { name: "Saltpeter & Charcoal", type: "loot", kind: "material", price: 3, weight: 0.3, tags: ["alchemist", "artisan", "blackmarket"], img: "icons/svg/item-bag.svg" },
  { name: "Medicinal Herbs / Silverleaf", type: "loot", kind: "material", price: 4, weight: 0.2, tags: ["alchemist", "artisan", "general"], img: "icons/svg/item-bag.svg" },
  { name: "Extracted Venom / Toxic Root", type: "loot", kind: "material", price: 15, weight: 0.2, tags: ["blackmarket", "alchemist"], img: "icons/svg/acid.svg" },
  { name: "Distilled Solvent", type: "loot", kind: "material", price: 2, weight: 0.2, tags: ["alchemist", "artisan", "general"], img: "icons/svg/acid.svg" },
  { name: "Glass Vial / Flask", type: "loot", kind: "material", price: 1, weight: 0.2, tags: ["alchemist", "artisan", "general", "arcane"], img: "icons/svg/acid.svg" },
  { name: "Crystal Vial", type: "loot", kind: "material", price: 10, weight: 0.2, tags: ["alchemist", "arcane", "artisan"], img: "icons/svg/aura.svg" },
  { name: "Concentrated Alchemical Catalyst", type: "loot", kind: "catalyst", price: 35, weight: 0.2, tags: ["alchemist", "artisan", "arcane"], img: "icons/svg/acid.svg" },
  { name: "Purified Alkahest", type: "loot", kind: "catalyst", price: 120, weight: 0.2, tags: ["alchemist", "arcane", "blackmarket"], img: "icons/svg/aura.svg" },
  { name: "Distilled Quicksilver", type: "loot", kind: "catalyst", price: 50, weight: 0.2, tags: ["alchemist", "arcane", "blackmarket"], img: "icons/commodities/metal/ingot-silver.webp" },
  { name: "Fine Parchment / Vellum", type: "loot", kind: "material", price: 2, weight: 0.1, tags: ["arcane", "artisan", "general"], img: "icons/svg/book.svg" },
  { name: "Blessed Vellum", type: "loot", kind: "material", price: 8, weight: 0.1, tags: ["arcane", "artisan"], img: "icons/svg/book.svg" },
  { name: "Arcane / Runic Ink", type: "loot", kind: "material", price: 8, weight: 0.1, tags: ["arcane", "artisan", "alchemist"], img: "icons/tools/scribal/ink-quill-red.webp" },
  { name: "Illuminated Gold Leaf", type: "loot", kind: "catalyst", price: 45, weight: 0.1, tags: ["arcane", "artisan"], img: "icons/svg/coins.svg" },
  { name: "Pure Mana Crystal", type: "loot", kind: "catalyst", price: 250, weight: 0.2, tags: ["arcane", "alchemist", "blackmarket"], img: "icons/svg/aura.svg" },
  { name: "Focus Crystal / Quartz", type: "loot", kind: "material", price: 25, weight: 0.2, tags: ["arcane", "artisan"], img: "icons/svg/aura.svg" },
  { name: "Astral Quartz", type: "loot", kind: "catalyst", price: 150, weight: 0.1, tags: ["arcane", "blackmarket"], img: "icons/svg/aura.svg" },
  { name: "Fey Elderwood Core", type: "loot", kind: "catalyst", price: 180, weight: 0.5, tags: ["arcane", "artisan"], img: "icons/svg/chest.svg" },
  { name: "Dragonbone Rod Core", type: "loot", kind: "catalyst", price: 450, weight: 1.0, tags: ["arcane", "blackmarket"], img: "icons/svg/sword.svg" },
  { name: "Distilled Venom Concentrate", type: "loot", kind: "catalyst", price: 40, weight: 0.2, tags: ["blackmarket", "alchemist"], img: "icons/svg/acid.svg" },
  { name: "Black Lotus Sap", type: "loot", kind: "catalyst", price: 200, weight: 0.2, tags: ["blackmarket"], img: "icons/svg/acid.svg" },
  { name: "Shadowsilk Weave", type: "loot", kind: "catalyst", price: 90, weight: 0.3, tags: ["artisan", "blackmarket", "arcane"], img: "icons/svg/item-bag.svg" },
  { name: "Ruby (Flaming Catalyst)", type: "loot", kind: "catalyst", price: 250, weight: 0.1, tags: ["arcane", "artisan", "blackmarket"], img: "icons/commodities/gems/gem-faceted-octagon-red.webp" },
  { name: "Sapphire (Frost Catalyst)", type: "loot", kind: "catalyst", price: 250, weight: 0.1, tags: ["arcane", "artisan", "blackmarket"], img: "icons/commodities/gems/gem-faceted-octagon-blue.webp" },
  { name: "Topaz (Shock Catalyst)", type: "loot", kind: "catalyst", price: 250, weight: 0.1, tags: ["arcane", "artisan", "blackmarket"], img: "icons/commodities/gems/gem-faceted-octagon-yellow.webp" },
  { name: "Emerald (Corrosive Catalyst)", type: "loot", kind: "catalyst", price: 250, weight: 0.1, tags: ["arcane", "artisan", "blackmarket"], img: "icons/commodities/gems/gem-faceted-octagon-green.webp" },
  { name: "Sunstone (Holy Catalyst)", type: "loot", kind: "catalyst", price: 600, weight: 0.1, tags: ["arcane", "artisan"], img: "icons/commodities/gems/gem-faceted-radiant-orange.webp" },
  { name: "Adamantine Dust (Keen Catalyst)", type: "loot", kind: "catalyst", price: 300, weight: 0.2, tags: ["arcane", "artisan", "blacksmith"], img: "icons/commodities/materials/powder-grey.webp" }
];

export function registerMerchantShopSettings() {
  game.settings.register(MODULE_ID, "merchantShops", {
    name: "Town Merchant & Supply Shops",
    scope: "world",
    config: false,
    type: Array,
    default: []
  });
}

export function getSavedMerchantShops() {
  try {
    const arr = game.settings.get(MODULE_ID, "merchantShops");
    return Array.isArray(arr) ? foundry.utils.deepClone(arr) : [];
  } catch (e) {
    return [];
  }
}

export async function saveMerchantShops(shops) {
  await game.settings.set(MODULE_ID, "merchantShops", foundry.utils.deepClone(shops));
}

function randPick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generates procedural merchant inventory matched to Settlement Size + Shop Specialty,
 * blending PF1e staples, Artisan's Workbench tools/materials, and D200 enchanted items!
 */
export function generateMerchantStock({ settlement = "small_town", specialty = "general" } = {}) {
  const tier = SETTLEMENT_TIERS.find(t => t.id === settlement) || SETTLEMENT_TIERS[2];
  const stock = [];
  const pushStock = (item) => {
    const existing = stock.find(s => s.name === item.name);
    if (existing) {
      existing.qty += Math.max(1, Number(item.qty || 1));
    } else {
      stock.push({
        uid: (typeof foundry !== "undefined" && foundry?.utils?.randomID) ? foundry.utils.randomID(8) : Math.random().toString(36).slice(2, 10),
        qty: 1,
        ...item
      });
    }
  };

  // 1. Matching Supplies, Consumables, Materials & Catalysts
  const matchingSupplies = SHOP_BASE_SUPPLIES.filter(s => s.tags.includes(specialty) && s.price <= tier.baseValue * 1.5);
  for (const s of matchingSupplies) {
    const qty = s.kind === "material" ? (4 + Math.floor(Math.random() * 8))
      : s.kind === "catalyst" ? (1 + Math.floor(Math.random() * 3))
      : s.kind === "consumable" ? (2 + Math.floor(Math.random() * 5))
      : (2 + Math.floor(Math.random() * 4));
    pushStock({ ...s, qty });
  }

  // 2. Artisan's Workbench Trade Tools (for Artisan / Blacksmith / Alchemist / Arcane / General)
  if (["artisan", "blacksmith", "alchemist", "arcane", "general"].includes(specialty)) {
    const toolEntries = Object.entries(TRADE_TOOL_REQUIREMENTS);
    const wantedTools = specialty === "artisan"
      ? toolEntries
      : specialty === "blacksmith"
        ? toolEntries.filter(([k]) => ["weapon", "armor", "jewelry"].includes(k))
        : specialty === "alchemist"
          ? toolEntries.filter(([k]) => ["alchemy", "poison", "cooking"].includes(k))
          : specialty === "arcane"
            ? toolEntries.filter(([k]) => ["calligraphy", "carpentry", "magic", "alchemy"].includes(k))
            : toolEntries.slice(0, 4);
    for (const [, req] of wantedTools) {
      pushStock({
        name: req.toolName,
        type: "loot",
        kind: "tool",
        price: Number(req.basePrice || 15),
        weight: Number(req.weight || 5),
        img: req.img || "icons/tools/smithing/hammer-sledge-steel-grey.webp",
        desc: req.desc,
        qty: 2
      });
      if (tier.baseValue >= 200) {
        pushStock({
          name: `Masterwork ${req.toolName}`,
          type: "loot",
          kind: "tool",
          price: Number(req.basePrice || 15) + 55,
          weight: Number(req.weight || 5),
          img: req.img || "icons/tools/smithing/hammer-sledge-steel-grey.webp",
          desc: `Masterwork quality (+20 circumstance bonus in D200). ${req.desc}`,
          qty: 1
        });
      }
    }
  }

  // 3. Mundane Weapons & Armor (Blacksmith / General / Black Market)
  if (["blacksmith", "general", "blackmarket"].includes(specialty)) {
    const mundanes = MAGIC_GEAR_PRESETS.filter(g => g.kind === "weapon" || g.kind === "armor" || g.kind === "shield");
    const count = specialty === "blacksmith" ? mundanes.length : 6;
    for (const g of mundanes.slice(0, count)) {
      if (Number(g.basePrice || 0) > tier.baseValue * 1.25) continue;
      pushStock({
        ...g,
        price: Number(g.basePrice || 15),
        qty: 1 + Math.floor(Math.random() * 3)
      });
    }
  }

  // 4. Procedural Magic / Enchanted Gear (incorporating Gear Forge's enchantment registry!)
  const magicSlots = specialty === "arcane" || specialty === "blackmarket"
    ? Math.max(2, Math.round(tier.magicSlots * 1.4))
    : specialty === "blacksmith"
      ? tier.magicSlots
      : Math.floor(tier.magicSlots * 0.5);

  const wpnBases = MAGIC_GEAR_PRESETS.filter(g => g.kind === "weapon");
  const armBases = MAGIC_GEAR_PRESETS.filter(g => g.kind === "armor" || g.kind === "shield");
  const bigSix = MAGIC_GEAR_PRESETS.filter(g => g.kind === "magic");
  const wpnEnchKeys = Object.keys(WEAPON_ENCHANTMENTS).filter(k => WEAPON_ENCHANTMENTS[k].cost <= 2);
  const armEnchKeys = Object.keys(ARMOR_ENCHANTMENTS).filter(k => ARMOR_ENCHANTMENTS[k].cost <= 2);
  const matKeys = ["steel", "coldiron", "silversheen", "mithral", "adamantine"];

  for (let i = 0; i < magicSlots; i++) {
    const roll = Math.random();
    if ((specialty === "blacksmith" && roll < 0.78) || (specialty !== "arcane" && roll < 0.45)) {
      // Procedural Enchanted Weapon or Armor!
      const isWpn = Math.random() < 0.58;
      const base = isWpn ? randPick(wpnBases) : randPick(armBases);
      const maxE = Math.max(1, tier.maxMagicEnh);
      const enh = 1 + Math.floor(Math.random() * Math.min(maxE, 3));
      const addProp = maxE >= 2 && Math.random() < 0.55;
      const propKey = addProp ? randPick(isWpn ? wpnEnchKeys : armEnchKeys) : null;
      const propObj = propKey ? (isWpn ? WEAPON_ENCHANTMENTS[propKey] : ARMOR_ENCHANTMENTS[propKey]) : null;
      const matKey = (tier.baseValue >= 2000 && Math.random() < 0.35) ? randPick(matKeys) : "steel";
      const matObj = SPECIAL_MATERIALS[matKey];

      const eqBonus = enh + (propObj?.cost || 0);
      const itemPrice = (isWpn ? (300 + eqBonus * eqBonus * 2000) : (150 + eqBonus * eqBonus * 1000))
        + Number(base.basePrice || 15) + Number(matObj?.costMod || 0);

      if (itemPrice <= tier.baseValue * 3.5) {
        const prefix = `${enh > 0 ? `+${enh} ` : ""}${matKey !== "steel" ? `${matObj.name} ` : ""}${propObj ? `${propObj.baseName} ` : ""}`;
        pushStock({
          ...base,
          name: `${prefix}${base.name}`,
          enh,
          material: matKey,
          enchantmentKey: propKey,
          enchantmentName: propObj?.baseName || "",
          price: itemPrice,
          qty: 1,
          desc: `Forged ${matObj.name} ${base.name}${propObj ? ` imbued with ${propObj.baseName}${propObj.note ? ` (${propObj.note})` : ""}` : ""}.`
        });
      }
    } else if (bigSix.length > 0) {
      // Big Six / Wondrous Magic Item
      const m = randPick(bigSix);
      const isAb = String(m.bonusType || "").startsWith("ab_");
      const maxTier = Math.max(1, Math.min(tier.maxMagicEnh || 1, 4));
      const tVal = m.priceOverride ? 1 : isAb ? (maxTier >= 3 ? 4 : 2) : (1 + Math.floor(Math.random() * maxTier));
      const itemPrice = computeGearItemPriceGp({ ...m, tier: tVal });
      if (itemPrice <= tier.baseValue * 3.5) {
        pushStock({
          ...m,
          name: m.priceOverride ? m.name : `${m.name} +${tVal}`,
          tier: tVal,
          price: itemPrice,
          qty: 1
        });
      }
    }
  }

  // 5. Limited "🎲 Variance Curios & Gambled Stock" (Explicitly sought-out D200 Roll Variance items!)
  const gambleCount = Math.min(6, Math.max(3, 2 + Math.floor(tier.magicSlots / 3)));
  const gamblePool = specialty === "arcane"
    ? [...bigSix, ...wpnBases.slice(0, 4)]
    : specialty === "blacksmith"
      ? [...wpnBases, ...armBases]
      : [...wpnBases, ...armBases, ...bigSix];

  for (let gIdx = 0; gIdx < gambleCount && gamblePool.length > 0; gIdx++) {
    const pick = randPick(gamblePool);
    const isBigSix = pick.kind === "magic";
    const isArm = pick.kind === "armor" || pick.kind === "shield";
    let gambleTier = "common";
    let gambleLabel = "Common Variance";
    let gambleEnh = 0;
    let tierBias = 0;
    let gamblePrice = Math.max(15, Math.round(Number(pick.basePrice || 20) * 1.15));

    const rTier = Math.random();
    if (isBigSix) {
      const tVal = Math.max(1, Math.min(tier.maxMagicEnh || 1, 2));
      gambleTier = `+${tVal}`;
      gambleLabel = `+${tVal} Arcane Variance`;
      gambleEnh = 0;
      tierBias = 0.45;
      gamblePrice = Math.round(computeGearItemPriceGp({ ...pick, tier: tVal }) * 1.05);
    } else if (tier.maxMagicEnh >= 1 && rTier > 0.52) {
      gambleEnh = Math.min(tier.maxMagicEnh, rTier > 0.85 && tier.maxMagicEnh >= 2 ? 2 : 1);
      gambleTier = `+${gambleEnh}`;
      gambleLabel = `+${gambleEnh} Arcane Variance`;
      tierBias = 0.55;
      gamblePrice = Math.round(((isArm ? (150 + gambleEnh * gambleEnh * 1000) : (300 + gambleEnh * gambleEnh * 2000)) + Number(pick.basePrice || 20)) * 1.05);
    } else if (rTier > 0.22 && tier.baseValue >= 200) {
      gambleTier = "masterwork";
      gambleLabel = "Masterwork Variance";
      tierBias = 0.30;
      gamblePrice = Math.round((Number(pick.basePrice || 20) + (isArm ? 150 : 300)) * 1.08);
    }

    if (gamblePrice > tier.baseValue * 4) continue;
    pushStock({
      ...pick,
      name: `🎲 Unappraised ${gambleTier === "masterwork" ? "Masterwork " : gambleEnh > 0 ? `+${gambleEnh} ` : ""}${pick.name}`,
      baseItemName: `${gambleTier === "masterwork" ? "Masterwork " : gambleEnh > 0 ? `+${gambleEnh} ` : ""}${pick.name}`,
      enh: gambleEnh,
      tier: isBigSix ? Math.max(1, Math.min(tier.maxMagicEnh || 1, 2)) : 1,
      masterwork: gambleTier !== "common",
      isVarianceGamble: true,
      gambleTier,
      gambleLabel,
      tierBias,
      price: gamblePrice,
      qty: 1,
      desc: `Limited Artisan Curio (${gambleLabel}) — Stats roll independently upon purchase with full D200 variance (Crit, Hardness, HP, Weight, AC & Resonance)!`
    });
  }

  return stock.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
}

function buildPf1eItemPayloadFromShopEntry(entry, qty = 1, isD200 = true) {
  const itemFlags = isD200 ? {} : { [MODULE_ID]: { disable10x: true } };
  const enh = Math.max(0, Number(entry.enh || 0));

  if (entry.kind === "weapon") {
    const actId = foundry.utils.randomID(16);
    const dmgParts = [{ formula: entry.die || "1d8", types: ["slashing"] }];
    const prop = entry.enchantmentKey ? WEAPON_ENCHANTMENTS[entry.enchantmentKey] : null;
    if (prop?.isDice) {
      dmgParts.push({ formula: `${prop.numDice || 1}d6`, types: [prop.type || "untyped"] });
    }
    return {
      name: entry.name,
      type: "weapon",
      img: entry.img || "icons/weapons/swords/sword-broad-steel-grey.webp",
      system: {
        quantity: qty,
        equipped: false,
        proficient: true,
        enh: enh || null,
        price: { base: Number(entry.price || 15), unit: "gp" },
        identified: true,
        description: { value: `<p>${escHtml(entry.desc || "Purchased from Town Merchant.")}</p>` },
        actions: [{
          _id: actId,
          name: "Attack",
          img: entry.img || "icons/weapons/swords/sword-broad-steel-grey.webp",
          activation: { type: "attack", cost: 1 },
          actionType: entry.isRanged ? "rwak" : "mwak",
          damage: { parts: dmgParts },
          ability: {
            attack: entry.isRanged ? "dex" : "str",
            damage: entry.isRanged ? (entry.strMult ? "str" : "") : "str",
            damageMult: entry.strMult ?? (entry.isRanged ? 0 : 1),
            critRange: entry.enchantmentKey === "keen" ? 17 : 20,
            critMult: 2
          }
        }]
      },
      flags: foundry.utils.deepClone(itemFlags)
    };
  }

  if (entry.kind === "armor" || entry.kind === "shield") {
    return {
      name: entry.name,
      type: "equipment",
      img: entry.img || "icons/equipment/chest/breastplate-layered-steel.webp",
      system: {
        subType: entry.kind === "shield" ? "shield" : "armor",
        quantity: qty,
        equipped: false,
        proficient: true,
        price: { base: Number(entry.price || 50), unit: "gp" },
        identified: true,
        description: { value: `<p>${escHtml(entry.desc || "Purchased from Town Merchant.")}</p>` },
        armor: {
          value: Number(entry.acBase || 2),
          enh,
          dex: entry.maxDex ?? null,
          acp: Number(entry.acp || 0)
        }
      },
      flags: foundry.utils.deepClone(itemFlags)
    };
  }

  if (entry.kind === "magic") {
    const t = Math.max(1, Number(entry.tier || 1));
    const changes = [];
    if (entry.bonusType === "saveRes") changes.push({ _id: foundry.utils.randomID(8), formula: `${t}`, target: "allSavingThrows", type: "resist" });
    else if (entry.bonusType === "deflect") changes.push({ _id: foundry.utils.randomID(8), formula: `${t}`, target: "ac", type: "deflection" });
    else if (entry.bonusType === "natAc") changes.push({ _id: foundry.utils.randomID(8), formula: `${t}`, target: "nac", type: "enh" });
    else if (entry.bonusType === "armorAc") changes.push({ _id: foundry.utils.randomID(8), formula: `${t}`, target: "aac", type: "base" });
    else if (String(entry.bonusType || "").startsWith("ab_")) {
      changes.push({ _id: foundry.utils.randomID(8), formula: `${t}`, target: entry.bonusType.slice(3), type: "enh" });
    }
    return {
      name: entry.name,
      type: "equipment",
      img: entry.img || "icons/equipment/finger/ring-band-engraved-gold.webp",
      system: {
        subType: "wondrous",
        slot: entry.slot || "slotless",
        quantity: qty,
        equipped: false,
        price: { base: Number(entry.price || 1000), unit: "gp" },
        identified: true,
        changes
      },
      flags: foundry.utils.deepClone(itemFlags)
    };
  }

  return {
    name: entry.name,
    type: entry.type || (entry.kind === "consumable" ? "consumable" : "loot"),
    img: entry.img || "icons/svg/item-bag.svg",
    system: {
      quantity: qty,
      price: { base: Number(entry.price || 1), unit: "gp" },
      weight: { value: Number(entry.weight || 1) },
      identified: true,
      description: { value: `<p>${escHtml(entry.desc || "Purchased from Town Merchant.")}</p>` }
    },
    flags: foundry.utils.deepClone(itemFlags)
  };
}

// ─── TRANSACTION EXECUTION (DIRECT BY GM OR VIA SOCKET RELAY) ───────────────

async function ensureActorMigrationCleared(actor) {
  if (!actor) return;
  try {
    const mig = globalThis.pf1?.migrations;
    if (mig?.migrateActor) await mig.migrateActor(actor);
    else if (mig?.migrateDocument) await mig.migrateDocument(actor);
  } catch (e) {
    // Non-fatal if already migrated
  }
}

export async function executeShopBuy({ shopId, itemUid, actorId, qty = 1, userId = game.user.id }) {
  const shops = getSavedMerchantShops();
  const shop = shops.find(s => s.id === shopId);
  if (!shop) throw new Error("Shop no longer exists.");
  const entry = (shop.stock || []).find(i => i.uid === itemUid);
  if (!entry || entry.qty < qty) throw new Error("Item out of stock.");

  const actor = game.actors.get(actorId);
  if (!actor) throw new Error("Buyer character not found.");
  await ensureActorMigrationCleared(actor);

  const unitCost = Number((Number(entry.price || 1) * Number(shop.buyMult ?? 1.0)).toFixed(2));
  const totalCost = Number((unitCost * qty).toFixed(2));
  const curGp = Number(actor.system?.currency?.gp ?? 0);
  if (curGp < totalCost) {
    throw new Error(`Not enough gold! Need ${totalCost.toLocaleString()} GP, have ${curGp.toLocaleString()} GP.`);
  }

  const isD200 = !actor.flags?.[MODULE_ID]?.disable10x;
  let itemPayload = null;
  if (entry.compendiumPack && entry.compendiumId) {
    try {
      const doc = await game.packs.get(entry.compendiumPack)?.getDocument(entry.compendiumId);
      if (doc) {
        itemPayload = doc.toObject();
        delete itemPayload._id;
        itemPayload.system = itemPayload.system || {};
        itemPayload.system.quantity = qty;
        itemPayload.system.identified = true;
      }
    } catch (e) {}
  }
  if (!itemPayload) itemPayload = buildPf1eItemPayloadFromShopEntry(entry, qty, isD200);

  let gambleProfile = null;
  if (entry.isVarianceGamble) {
    if (entry.baseItemName) itemPayload.name = entry.baseItemName;
    if (entry.masterwork) {
      itemPayload.system = itemPayload.system || {};
      itemPayload.system.masterwork = true;
    }
    const rolled = applyGranularRollVarianceToItem(itemPayload, {
      tierBias: Number(entry.tierBias || 0),
      baseEnh: Number(entry.enh || 0),
      isD200,
      source: `${shop.name} (${entry.gambleLabel || "Curio Gamble"})`
    });
    itemPayload = rolled.itemData;
    gambleProfile = rolled.profile;
  }

  await actor.update({ "system.currency.gp": Number((curGp - totalCost).toFixed(2)) });
  await actor.createEmbeddedDocuments("Item", [itemPayload]);

  entry.qty -= qty;
  if (entry.qty <= 0) shop.stock = shop.stock.filter(i => i.uid !== itemUid);
  await saveMerchantShops(shops);

  if (gambleProfile) {
    const vis = getVarianceVisualMeta(gambleProfile.overallPct, gambleProfile.qualityLabel);
    const facetLines = (gambleProfile.facets || []).map(f => {
      const fVis = getVarianceVisualMeta(f.pct);
      return `<div style="display:flex; justify-content:space-between; font-size:0.85em; border-bottom:1px dashed rgba(0,0,0,0.08); padding:1px 0;"><span><strong>${escHtml(f.label)}</strong></span><span style="color:${fVis.color}; font-weight:700;">${escHtml(f.value)} (${f.pct}%)</span></div>`;
    }).join("");
    await ChatMessage.create({
      user: userId,
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card" style="padding:8px; border-left:4px solid ${vis.color};">
          <div style="font-size:0.95em; margin-bottom:4px;">🎲 <strong>${escHtml(actor.name)}</strong> gambled on a Curio from <em>${escHtml(shop.name)}</em> for <strong>${totalCost.toLocaleString()} GP</strong>!</div>
          <div style="font-size:1.05em; font-weight:800; color:${vis.color}; margin-bottom:4px;">${vis.symbol} ${escHtml(itemPayload.name)} — ${escHtml(gambleProfile.qualityLabel)} (${gambleProfile.overallPct}th %ile)</div>
          <div style="background:rgba(0,0,0,0.05); padding:5px 7px; border-radius:4px;">${facetLines}</div>
        </div>
      `
    });
  } else {
    await ChatMessage.create({
      user: userId,
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="pf1 chat-card" style="padding:6px 8px; border-left:3px solid #4cd98a;">🛒 <strong>${escHtml(actor.name)}</strong> bought <strong>${qty > 1 ? `${qty}× ` : ""}${escHtml(entry.name)}</strong> from <em>${escHtml(shop.name)}</em> for <strong>${totalCost.toLocaleString()} GP</strong>.</div>`
    });
  }

  if (game.socket) game.socket.emit(`module.${MODULE_ID}`, { action: "merchantShopsRefresh" });
  return { ok: true, itemName: itemPayload.name, totalCost, gambleProfile };
}

export async function executeShopSell({ shopId, actorId, itemId, qty = 1, userId = game.user.id }) {
  const shops = getSavedMerchantShops();
  const shop = shops.find(s => s.id === shopId);
  if (!shop) throw new Error("Shop no longer exists.");
  const actor = game.actors.get(actorId);
  const item = actor?.items?.get(itemId);
  if (!actor || !item) throw new Error("Item not found on character.");
  await ensureActorMigrationCleared(actor);

  const ownedQty = Math.max(1, Number(item.system?.quantity ?? 1));
  const sellQty = Math.min(ownedQty, Math.max(1, qty));
  const baseUnitPrice = Number(item.system?.price?.base ?? item.system?.price ?? 0);
  const sellRate = Number(shop.sellMult ?? 0.5);
  const payoutGp = Number((baseUnitPrice * sellRate * sellQty).toFixed(2));

  const curGp = Number(actor.system?.currency?.gp ?? 0);
  await actor.update({ "system.currency.gp": Number((curGp + payoutGp).toFixed(2)) });

  if (ownedQty <= sellQty) await item.delete();
  else await item.update({ "system.quantity": ownedQty - sellQty });

  // Add sold item to merchant's buyback stock!
  shop.stock = shop.stock || [];
  shop.stock.push({
    uid: foundry.utils.randomID(8),
    name: item.name,
    type: item.type,
    kind: item.type === "weapon" ? "weapon" : item.type === "consumable" ? "consumable" : "supply",
    img: item.img || "icons/svg/item-bag.svg",
    price: Math.max(1, baseUnitPrice),
    qty: sellQty,
    desc: `Pre-owned item sold by ${actor.name}.`
  });
  await saveMerchantShops(shops);

  await ChatMessage.create({
    user: userId,
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `<div class="pf1 chat-card" style="padding:6px 8px; border-left:3px solid #e6b85c;">💰 <strong>${escHtml(actor.name)}</strong> sold <strong>${sellQty > 1 ? `${sellQty}× ` : ""}${escHtml(item.name)}</strong> to <em>${escHtml(shop.name)}</em> for <strong>+${payoutGp.toLocaleString()} GP</strong>.</div>`
  });

  if (game.socket) game.socket.emit(`module.${MODULE_ID}`, { action: "merchantShopsRefresh" });
  return { ok: true, itemName: item.name, payoutGp };
}

export function initMerchantShopSocket() {
  if (!game.socket) return;
  game.socket.on(`module.${MODULE_ID}`, async (msg) => {
    if (!msg || typeof msg !== "object") return;

    if (msg.action === "merchantShopsRefresh") {
      for (const app of foundry.applications.instances.values()) {
        if (app instanceof MerchantShopApp) app.render();
      }
      return;
    }

    if (msg.action === "openSharedMerchantShop") {
      new MerchantShopApp({ initialShopId: msg.shopId }).render({ force: true });
      return;
    }

    if (!game.user.isGM) return;
    const activeGms = game.users.filter(u => u.active && u.isGM).sort((a, b) => a.id.localeCompare(b.id));
    if (activeGms[0]?.id !== game.user.id) return;

    if (msg.action === "shopBuyItem") {
      try {
        const res = await executeShopBuy(msg);
        game.socket.emit(`module.${MODULE_ID}`, { action: "shopTxResult", userId: msg.userId, ok: true, message: `Purchased ${res.itemName} for ${res.totalCost.toLocaleString()} GP!` });
      } catch (err) {
        game.socket.emit(`module.${MODULE_ID}`, { action: "shopTxResult", userId: msg.userId, ok: false, message: err.message });
      }
    } else if (msg.action === "shopSellItem") {
      try {
        const res = await executeShopSell(msg);
        game.socket.emit(`module.${MODULE_ID}`, { action: "shopTxResult", userId: msg.userId, ok: true, message: `Sold ${res.itemName} for +${res.payoutGp.toLocaleString()} GP!` });
      } catch (err) {
        game.socket.emit(`module.${MODULE_ID}`, { action: "shopTxResult", userId: msg.userId, ok: false, message: err.message });
      }
    }
  });

  game.socket.on(`module.${MODULE_ID}`, (msg) => {
    if (msg?.action === "shopTxResult" && msg.userId === game.user.id) {
      if (msg.ok) ui.notifications.info(`🛒 ${msg.message}`);
      else ui.notifications.error(`Shop error: ${msg.message}`);
    }
  });
}

// ─── TOWN MERCHANT & SUPPLY SHOP APPLICATIONV2 ──────────────────────────────

export class MerchantShopApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.selectedShopId = options.initialShopId || "";
    this.activeTab = "buy"; // "buy" | "sell" | "gm_add"
    this.stockSearch = "";
    this.compSearch = "";
    this.compItems = [];
    this._compLoaded = false;

    const defaultActor = canvas?.tokens?.controlled?.find(t => t.actor?.isOwner)?.actor
      || game.user?.character
      || game.actors?.find(a => a.type === "character" && a.isOwner);
    this.buyerActorId = defaultActor?.id || "";
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-merchant-shops",
    window: {
      title: "🏪 Town Merchants & Supply Shops",
      icon: "fas fa-store",
      resizable: true
    },
    position: {
      width: 1100,
      height: 780
    },
    classes: ["aeris-workshop-app"]
  };

  async _ensureCompendiumLoaded() {
    if (this._compLoaded || !game.user.isGM) return;
    const packs = CompendiumCache.resolvePacks(["pf1.weapons-and-ammo", "pf1.armors-and-shields", "pf1.items"]);
    const items = await CompendiumCache.getFilteredItems("merchant:comp", packs, e => ["weapon", "equipment", "consumable", "loot", "container"].includes(e.type));
    this.compItems = items.sort((a, b) => a.name.localeCompare(b.name));
    this._compLoaded = true;
  }

  async _prepareContext() {
    await this._ensureCompendiumLoaded();
    const isGM = game.user.isGM;
    const allShops = getSavedMerchantShops();
    const visibleShops = isGM ? allShops : allShops.filter(s => s.visibleToPlayers !== false);
    if (!visibleShops.some(s => s.id === this.selectedShopId)) {
      this.selectedShopId = visibleShops[0]?.id || "";
    }
    const activeShop = visibleShops.find(s => s.id === this.selectedShopId) || null;

    const ownedActors = (game.actors?.contents || []).filter(a => a.type === "character" && (isGM || a.isOwner));
    if (!ownedActors.some(a => a.id === this.buyerActorId)) {
      this.buyerActorId = ownedActors[0]?.id || "";
    }
    const buyerActor = game.actors.get(this.buyerActorId) || null;

    return { isGM, visibleShops, activeShop, ownedActors, buyerActor };
  }

  async _renderHTML(data) {
    const { isGM, visibleShops, activeShop, ownedActors, buyerActor } = data;
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";

    const buyerGp = Number(buyerActor?.system?.currency?.gp ?? 0);
    const term = (this.stockSearch || "").trim().toLowerCase();
    const regularStock = activeShop ? (activeShop.stock || []).filter(i => !i.isVarianceGamble) : [];
    const gambleStock = activeShop ? (activeShop.stock || []).filter(i => i.isVarianceGamble) : [];
    const filteredStock = regularStock.filter(i => !term || i.name.toLowerCase().includes(term) || String(i.desc || "").toLowerCase().includes(term));
    const filteredGamble = gambleStock.filter(i => !term || i.name.toLowerCase().includes(term) || String(i.gambleLabel || "").toLowerCase().includes(term));

    const sellableItems = buyerActor
      ? buyerActor.items.filter(it => ["weapon", "equipment", "consumable", "loot", "container"].includes(it.type) && Number(it.system?.price?.base ?? it.system?.price ?? 0) > 0)
      : [];

    wrapper.innerHTML = `
      <div class="aeris-columns" style="flex:1; min-height:0; gap:12px;">
        <!-- LEFT SIDEBAR: SHOP DIRECTORY -->
        <aside class="aeris-panel" style="width:260px; flex-shrink:0; justify-content:space-between;">
          <div style="display:flex; flex-direction:column; gap:8px; min-height:0; flex:1;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="color:var(--aeris-accent-strong);">🏪 Active Shops (${visibleShops.length})</strong>
              ${isGM ? `<button type="button" id="ms-new-shop-btn" class="aeris-btn-primary" style="padding:4px 8px; font-size:0.78em;">+ New Shop</button>` : ""}
            </div>

            <div class="aeris-list" style="flex:1;">
              ${visibleShops.map(s => {
                const spec = SHOP_SPECIALTIES.find(x => x.id === s.specialty);
                const tier = SETTLEMENT_TIERS.find(x => x.id === s.settlement);
                return `
                  <div class="aeris-list-row ms-select-shop ${s.id === activeShop?.id ? "selected" : ""}" data-sid="${s.id}" style="flex-direction:column; align-items:flex-start; gap:2px; padding:7px 8px;">
                    <div style="display:flex; justify-content:space-between; width:100%; align-items:center;">
                      <strong style="font-size:0.9em;">${escHtml(s.name)}</strong>
                      ${s.visibleToPlayers === false ? `<span style="font-size:0.7em; color:#f5c542;">🔒 Hidden</span>` : ""}
                    </div>
                    <div style="font-size:0.75em; color:var(--aeris-text-muted);">${spec?.label || s.specialty} · ${tier?.label || s.settlement}</div>
                    <div style="font-size:0.73em; color:var(--aeris-text-muted);">${(s.stock || []).length} items · Buy ${Math.round((s.buyMult ?? 1) * 100)}% / Sell ${Math.round((s.sellMult ?? 0.5) * 100)}%</div>
                  </div>
                `;
              }).join("") || `<div class="aeris-empty-state">${isGM ? 'Click "+ New Shop" to generate a Town Merchant!' : "No open merchant shops right now. Ask your GM to open a town shop!"}</div>`}
            </div>
          </div>

          ${isGM ? `
            <div style="border-top:1px solid var(--aeris-border); padding-top:8px; display:flex; flex-direction:column; gap:5px;">
              <button type="button" id="ms-open-loot-forge" class="aeris-btn-mini" style="padding:6px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">🔨 Open GM Procedural Loot Forge</button>
            </div>
          ` : ""}
        </aside>

        <!-- RIGHT MAIN STOREFRONT -->
        <main class="aeris-col aeris-panel" style="flex:1; min-width:0;">
          ${activeShop ? `
            <div class="aeris-card" style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:8px 12px;">
              <div>
                <strong style="font-size:1.15em; color:var(--aeris-accent-strong);">${escHtml(activeShop.name)}</strong>
                <div style="font-size:0.8em; color:var(--aeris-text-muted);">
                  ${SHOP_SPECIALTIES.find(x => x.id === activeShop.specialty)?.label || ""} · ${SETTLEMENT_TIERS.find(x => x.id === activeShop.settlement)?.label || ""} · Keeper: ${escHtml(activeShop.keeper || "Town Merchant")}
                </div>
              </div>
              <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                <select id="ms-buyer-sel" style="font-size:0.82em; max-width:190px;">
                  ${ownedActors.map(a => `<option value="${a.id}" ${a.id === buyerActor?.id ? "selected" : ""}>${escHtml(a.name)} (${Number(a.system?.currency?.gp ?? 0).toLocaleString()} GP)</option>`).join("") || '<option value="">No Character</option>'}
                </select>
                <span class="aeris-price-badge" style="font-size:0.86em;">💰 ${buyerGp.toLocaleString()} GP</span>
              </div>
            </div>

            ${isGM ? `
              <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center; font-size:0.8em;">
                <button type="button" id="ms-restock-btn" class="aeris-btn-mini" style="border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">🎲 Restock &amp; Roll New 10x Magic Gear</button>
                <button type="button" id="ms-share-btn" class="aeris-btn-mini" style="border-color:var(--aeris-success); color:var(--aeris-success);">📢 Open for All Players</button>
                <button type="button" id="ms-toggle-vis-btn" class="aeris-btn-mini">${activeShop.visibleToPlayers === false ? "👁️ Show to Players" : "🔒 Hide from Players"}</button>
                <button type="button" id="ms-del-shop-btn" class="aeris-btn-mini" style="color:var(--aeris-danger); margin-left:auto;">🗑️ Delete Shop</button>
              </div>
            ` : ""}

            <div style="display:flex; gap:6px; border-bottom:1px solid var(--aeris-border); padding-bottom:6px; flex-wrap:wrap;">
              <button type="button" class="ms-tab-btn aeris-tab-btn ${this.activeTab === "buy" ? "active" : ""}" data-tab="buy" style="padding:5px 12px;">🛒 Standard Stock (${regularStock.length})</button>
              <button type="button" class="ms-tab-btn aeris-tab-btn ${this.activeTab === "gamble" ? "active" : ""}" data-tab="gamble" style="padding:5px 12px; color:#f5c542;">🎲 Variance Curios (${gambleStock.length})</button>
              <button type="button" class="ms-tab-btn aeris-tab-btn ${this.activeTab === "sell" ? "active" : ""}" data-tab="sell" style="padding:5px 12px;">💰 Sell Inventory (${sellableItems.length})</button>
              ${isGM ? `<button type="button" class="ms-tab-btn aeris-tab-btn ${this.activeTab === "gm_add" ? "active" : ""}" data-tab="gm_add" style="padding:5px 12px;">➕ GM Add Stock</button>` : ""}
            </div>

            ${this.activeTab === "gamble" ? `
              <div class="aeris-callout" style="font-size:0.82em; border-left-color:#f5c542;">
                <strong>🎲 Limited Variance Curios &amp; Gambled Stock:</strong> These unappraised pieces are sold as-is in Common, Masterwork, and +1/+2 tiers — buying one immediately rolls independent D200 stats (Crit Threat, Hardness, HP, Weight, AC &amp; Resonance) and reveals its percentile!
              </div>
              <div class="aeris-list" style="flex:1;">
                ${filteredGamble.map(item => {
                  const unitPrice = Number((Number(item.price || 1) * Number(activeShop.buyMult ?? 1)).toFixed(2));
                  const canAfford = buyerActor && buyerGp >= unitPrice;
                  return `
                    <div class="aeris-list-row" style="justify-content:space-between; gap:8px; border-left:3px solid #f5c542;">
                      <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
                        <img src="${item.img || "icons/svg/d20-highlight.svg"}" width="28" height="28" loading="lazy" />
                        <div style="min-width:0;">
                          <div class="aeris-row-title">${escHtml(item.name)} <span class="aeris-price-badge" style="font-size:0.74em;">${escHtml(item.gambleLabel || "Variance Roll")}</span></div>
                          <div class="aeris-row-sub">${escHtml(item.desc || "")}</div>
                        </div>
                      </div>
                      <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                        <button type="button" class="ms-buy-btn aeris-btn-primary" data-uid="${item.uid}" style="padding:5px 11px; font-size:0.8em;" ${!canAfford ? "disabled" : ""}>
                          🎲 Gamble · ${unitPrice.toLocaleString()} GP
                        </button>
                        ${isGM ? `<button type="button" class="ms-rm-stock-btn aeris-btn-mini" data-uid="${item.uid}" style="color:var(--aeris-danger);">✕</button>` : ""}
                      </div>
                    </div>
                  `;
                }).join("") || '<div class="aeris-empty-state">All limited Variance Curios have been claimed! Ask the GM to Restock.</div>'}
              </div>
            ` : this.activeTab === "buy" ? `
              <input type="text" id="ms-stock-search" value="${escHtml(this.stockSearch)}" placeholder="🔍 Search shop inventory, weapons, armor, tools, ingots, catalysts...">
              <div class="aeris-list" style="flex:1;">
                ${filteredStock.map(item => {
                  const unitPrice = Number((Number(item.price || 1) * Number(activeShop.buyMult ?? 1)).toFixed(2));
                  const canAfford = buyerActor && buyerGp >= unitPrice;
                  return `
                    <div class="aeris-list-row" style="justify-content:space-between; gap:8px;">
                      <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
                        <img src="${item.img || "icons/svg/item-bag.svg"}" width="26" height="26" loading="lazy" />
                        <div style="min-width:0;">
                          <div class="aeris-row-title">${escHtml(item.name)} <span class="aeris-count-pill" style="font-size:0.74em; padding:1px 6px;">Stock: ${item.qty}</span></div>
                          ${item.desc ? `<div class="aeris-row-sub">${escHtml(item.desc)}</div>` : ""}
                        </div>
                      </div>
                      <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                        <button type="button" class="ms-buy-btn aeris-btn-primary" data-uid="${item.uid}" style="padding:4px 10px; font-size:0.8em;" ${!canAfford ? "disabled" : ""}>
                          Buy · ${unitPrice.toLocaleString()} GP
                        </button>
                        ${isGM ? `<button type="button" class="ms-rm-stock-btn aeris-btn-mini" data-uid="${item.uid}" style="color:var(--aeris-danger);">✕</button>` : ""}
                      </div>
                    </div>
                  `;
                }).join("") || '<div class="aeris-empty-state">No matching items in stock.</div>'}
              </div>
            ` : this.activeTab === "sell" ? `
              <div class="aeris-callout" style="font-size:0.82em;">
                <strong>${escHtml(activeShop.name)}</strong> buys adventuring loot at <strong>${Math.round((activeShop.sellMult ?? 0.5) * 100)}%</strong> of base value.
              </div>
              <div class="aeris-list" style="flex:1;">
                ${sellableItems.map(it => {
                  const baseVal = Number(it.system?.price?.base ?? it.system?.price ?? 0);
                  const sellVal = Number((baseVal * Number(activeShop.sellMult ?? 0.5)).toFixed(2));
                  const q = Math.max(1, Number(it.system?.quantity ?? 1));
                  return `
                    <div class="aeris-list-row" style="justify-content:space-between; gap:8px;">
                      <div style="display:flex; align-items:center; gap:8px; min-width:0;">
                        <img src="${it.img || "icons/svg/item-bag.svg"}" width="24" height="24" />
                        <div>
                          <div class="aeris-row-title">${escHtml(it.name)}${q > 1 ? ` (×${q})` : ""}</div>
                          <div class="aeris-row-sub">Base: ${baseVal.toLocaleString()} GP</div>
                        </div>
                      </div>
                      <button type="button" class="ms-sell-btn aeris-btn-mini" data-iid="${it.id}" style="border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">
                        Sell 1 · +${sellVal.toLocaleString()} GP
                      </button>
                    </div>
                  `;
                }).join("") || '<div class="aeris-empty-state">No sellable items with GP value found in your inventory.</div>'}
              </div>
            ` : `
              <div style="display:flex; flex-direction:column; gap:8px; flex:1; min-height:0;">
                <div class="aeris-card" style="display:grid; grid-template-columns: 1.5fr 0.7fr 0.6fr auto; gap:6px; align-items:end;">
                  <div><label class="aeris-field-label">Custom Item Name</label><input type="text" id="ms-cust-name" placeholder="e.g. Rare Star-Metal Ingot"></div>
                  <div><label class="aeris-field-label">Price (GP)</label><input type="number" id="ms-cust-price" value="50" min="0.1" step="1"></div>
                  <div><label class="aeris-field-label">Qty</label><input type="number" id="ms-cust-qty" value="2" min="1"></div>
                  <button type="button" id="ms-add-cust-btn" class="aeris-btn-primary" style="padding:6px 10px;">+ Stock</button>
                </div>
                <input type="text" id="ms-comp-search" value="${escHtml(this.compSearch)}" placeholder="🔍 Search PF1e Compendiums to add directly to this shop...">
                <div class="aeris-list" style="flex:1;">
                  ${this.compItems.filter(c => !this.compSearch.trim() || c.name.toLowerCase().includes(this.compSearch.trim().toLowerCase())).slice(0, 80).map(c => `
                    <div class="aeris-list-row" style="justify-content:space-between;">
                      <div style="display:flex; align-items:center; gap:7px;">
                        <img src="${c.img || "icons/svg/item-bag.svg"}" width="22" height="22" loading="lazy" />
                        <span>${escHtml(c.name)} <span style="font-size:0.78em; color:var(--aeris-text-muted);">(${Number(c.system?.price?.base ?? c.system?.price ?? 10)} GP)</span></span>
                      </div>
                      <button type="button" class="ms-add-comp-btn aeris-btn-mini" data-pack="${escHtml(c._packCollection)}" data-id="${escHtml(c._id)}" data-name="${escHtml(c.name)}" data-img="${escHtml(c.img || "")}" data-price="${Number(c.system?.price?.base ?? c.system?.price ?? 10)}">+ Stock</button>
                    </div>
                  `).join("")}
                </div>
              </div>
            `}
          ` : `
            <div class="aeris-empty-state" style="margin-top:80px;">
              ${isGM ? 'Click <strong>"+ New Shop"</strong> on the left to spin up a Town Blacksmith, Arcane Emporium, or Artisan Supply Guild!' : "Select a shop on the left to browse inventory."}
            </div>
          `}
        </main>
      </div>
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    const activeEl = document.activeElement;
    if (activeEl && content.contains(activeEl) && activeEl.id) {
      this._restoreFocusId = activeEl.id;
      this._restoreSelectionStart = typeof activeEl.selectionStart === "number" ? activeEl.selectionStart : null;
    } else {
      this._restoreFocusId = null;
    }
    content.replaceChildren(result);
  }

  async _openNewShopDialog() {
    const html = `
      <div style="display:flex; flex-direction:column; gap:8px;">
        <div><label style="font-size:0.8em; font-weight:700;">Shop Name</label><input type="text" name="shopName" value="The Iron Anvil & Supply" style="width:100%;"></div>
        <div><label style="font-size:0.8em; font-weight:700;">Shopkeeper Name</label><input type="text" name="keeper" value="Bram Ironfoot" style="width:100%;"></div>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
          <div>
            <label style="font-size:0.8em; font-weight:700;">Settlement Size</label>
            <select name="settlement" style="width:100%;">
              ${SETTLEMENT_TIERS.map(t => `<option value="${t.id}" ${t.id === "large_town" ? "selected" : ""}>${t.label} (Base ${t.baseValue.toLocaleString()} GP)</option>`).join("")}
            </select>
          </div>
          <div>
            <label style="font-size:0.8em; font-weight:700;">Specialty</label>
            <select name="specialty" style="width:100%;">
              ${SHOP_SPECIALTIES.map(s => `<option value="${s.id}">${s.label}</option>`).join("")}
            </select>
          </div>
        </div>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
          <div><label style="font-size:0.8em; font-weight:700;">Buy Price Multiplier (1.0 = 100%)</label><input type="number" name="buyMult" value="1.0" min="0.5" max="3.0" step="0.05" style="width:100%;"></div>
          <div><label style="font-size:0.8em; font-weight:700;">Sell Payout Rate (0.5 = 50%)</label><input type="number" name="sellMult" value="0.5" min="0.1" max="1.0" step="0.05" style="width:100%;"></div>
        </div>
      </div>
    `;

    const result = await DialogV2.prompt({
      window: { title: "🏪 Create Town Merchant Shop" },
      content: html,
      ok: {
        label: "Generate & Open Shop",
        callback: (event, button) => {
          const form = button.form;
          return {
            name: form.elements.shopName.value?.trim() || "Town Merchant",
            keeper: form.elements.keeper.value?.trim() || "Merchant",
            settlement: form.elements.settlement.value || "small_town",
            specialty: form.elements.specialty.value || "general",
            buyMult: parseFloat(form.elements.buyMult.value) || 1.0,
            sellMult: parseFloat(form.elements.sellMult.value) || 0.5
          };
        }
      }
    });
    if (!result) return;

    const shops = getSavedMerchantShops();
    const newShop = {
      id: foundry.utils.randomID(10),
      ...result,
      visibleToPlayers: true,
      stock: generateMerchantStock({ settlement: result.settlement, specialty: result.specialty })
    };
    shops.push(newShop);
    await saveMerchantShops(shops);
    this.selectedShopId = newShop.id;
    if (game.socket) game.socket.emit(`module.${MODULE_ID}`, { action: "merchantShopsRefresh" });
    ui.notifications.info(`🏪 Created "${newShop.name}" with ${newShop.stock.length} stocked items!`);
    this.render();
  }

  _onRender() {
    const root = this.element;
    if (!root) return;

    if (this._restoreFocusId) {
      const target = root.querySelector(`#${CSS.escape(this._restoreFocusId)}`);
      if (target && typeof target.focus === "function") {
        target.focus();
        if (this._restoreSelectionStart !== null && typeof target.setSelectionRange === "function") {
          try { target.setSelectionRange(this._restoreSelectionStart, this._restoreSelectionStart); } catch (e) {}
        }
      }
      this._restoreFocusId = null;
    }

    root.querySelectorAll(".ms-select-shop").forEach(row => row.addEventListener("click", () => {
      this.selectedShopId = row.dataset.sid;
      this.render();
    }));
    root.querySelector("#ms-new-shop-btn")?.addEventListener("click", () => this._openNewShopDialog());
    root.querySelector("#ms-open-loot-forge")?.addEventListener("click", () => game.aeris?.openForge?.());
    root.querySelector("#ms-buyer-sel")?.addEventListener("change", e => { this.buyerActorId = e.target.value; this.render(); });
    root.querySelectorAll(".ms-tab-btn").forEach(btn => btn.addEventListener("click", () => { this.activeTab = btn.dataset.tab; this.render(); }));
    root.querySelector("#ms-stock-search")?.addEventListener("input", e => { this.stockSearch = e.target.value; this.render(); });
    root.querySelector("#ms-comp-search")?.addEventListener("input", e => { this.compSearch = e.target.value; this.render(); });

    // GM Shop controls
    root.querySelector("#ms-restock-btn")?.addEventListener("click", async () => {
      const shops = getSavedMerchantShops();
      const sh = shops.find(s => s.id === this.selectedShopId);
      if (!sh) return;
      sh.stock = generateMerchantStock({ settlement: sh.settlement, specialty: sh.specialty });
      await saveMerchantShops(shops);
      if (game.socket) game.socket.emit(`module.${MODULE_ID}`, { action: "merchantShopsRefresh" });
      ui.notifications.info(`🎲 Restocked "${sh.name}" (${sh.stock.length} items)!`);
      this.render();
    });
    root.querySelector("#ms-share-btn")?.addEventListener("click", () => {
      if (game.socket) game.socket.emit(`module.${MODULE_ID}`, { action: "openSharedMerchantShop", shopId: this.selectedShopId });
      ui.notifications.info("📢 Opened this shop for all connected players!");
    });
    root.querySelector("#ms-toggle-vis-btn")?.addEventListener("click", async () => {
      const shops = getSavedMerchantShops();
      const sh = shops.find(s => s.id === this.selectedShopId);
      if (!sh) return;
      sh.visibleToPlayers = sh.visibleToPlayers === false;
      await saveMerchantShops(shops);
      if (game.socket) game.socket.emit(`module.${MODULE_ID}`, { action: "merchantShopsRefresh" });
      this.render();
    });
    root.querySelector("#ms-del-shop-btn")?.addEventListener("click", async () => {
      const ok = await DialogV2.confirm({ window: { title: "Delete Shop?" }, content: "<p>Permanently remove this merchant shop?</p>" });
      if (!ok) return;
      const shops = getSavedMerchantShops().filter(s => s.id !== this.selectedShopId);
      await saveMerchantShops(shops);
      this.selectedShopId = shops[0]?.id || "";
      if (game.socket) game.socket.emit(`module.${MODULE_ID}`, { action: "merchantShopsRefresh" });
      this.render();
    });

    // Buy Item
    root.querySelectorAll(".ms-buy-btn").forEach(btn => btn.addEventListener("click", async () => {
      const payload = { shopId: this.selectedShopId, itemUid: btn.dataset.uid, actorId: this.buyerActorId, qty: 1, userId: game.user.id };
      if (game.user.isGM) {
        try {
          const res = await executeShopBuy(payload);
          ui.notifications.info(`🛒 Purchased ${res.itemName} for ${res.totalCost.toLocaleString()} GP!`);
          this.render();
        } catch (err) { ui.notifications.error(err.message); }
      } else if (game.socket && game.users.some(u => u.active && u.isGM)) {
        game.socket.emit(`module.${MODULE_ID}`, { action: "shopBuyItem", ...payload });
      } else {
        ui.notifications.warn("An active GM must be online to finalize merchant transactions.");
      }
    }));

    // Sell Item
    root.querySelectorAll(".ms-sell-btn").forEach(btn => btn.addEventListener("click", async () => {
      const payload = { shopId: this.selectedShopId, actorId: this.buyerActorId, itemId: btn.dataset.iid, qty: 1, userId: game.user.id };
      if (game.user.isGM) {
        try {
          const res = await executeShopSell(payload);
          ui.notifications.info(`💰 Sold ${res.itemName} for +${res.payoutGp.toLocaleString()} GP!`);
          this.render();
        } catch (err) { ui.notifications.error(err.message); }
      } else if (game.socket && game.users.some(u => u.active && u.isGM)) {
        game.socket.emit(`module.${MODULE_ID}`, { action: "shopSellItem", ...payload });
      } else {
        ui.notifications.warn("An active GM must be online to finalize merchant transactions.");
      }
    }));

    // GM Stock Remove / Add Custom / Add Compendium
    root.querySelectorAll(".ms-rm-stock-btn").forEach(btn => btn.addEventListener("click", async () => {
      const shops = getSavedMerchantShops();
      const sh = shops.find(s => s.id === this.selectedShopId);
      if (!sh) return;
      sh.stock = (sh.stock || []).filter(i => i.uid !== btn.dataset.uid);
      await saveMerchantShops(shops);
      if (game.socket) game.socket.emit(`module.${MODULE_ID}`, { action: "merchantShopsRefresh" });
      this.render();
    }));
    root.querySelector("#ms-add-cust-btn")?.addEventListener("click", async () => {
      const name = root.querySelector("#ms-cust-name")?.value?.trim();
      const price = parseFloat(root.querySelector("#ms-cust-price")?.value) || 10;
      const qty = parseInt(root.querySelector("#ms-cust-qty")?.value, 10) || 1;
      if (!name) return ui.notifications.warn("Enter an item name.");
      const shops = getSavedMerchantShops();
      const sh = shops.find(s => s.id === this.selectedShopId);
      if (!sh) return;
      sh.stock.push({ uid: foundry.utils.randomID(8), name, type: "loot", kind: "supply", price, qty, img: "icons/svg/item-bag.svg" });
      await saveMerchantShops(shops);
      if (game.socket) game.socket.emit(`module.${MODULE_ID}`, { action: "merchantShopsRefresh" });
      this.render();
    });
    root.querySelectorAll(".ms-add-comp-btn").forEach(btn => btn.addEventListener("click", async () => {
      const shops = getSavedMerchantShops();
      const sh = shops.find(s => s.id === this.selectedShopId);
      if (!sh) return;
      sh.stock.push({
        uid: foundry.utils.randomID(8),
        name: btn.dataset.name,
        img: btn.dataset.img || "icons/svg/item-bag.svg",
        price: parseFloat(btn.dataset.price) || 10,
        qty: 1,
        compendiumPack: btn.dataset.pack,
        compendiumId: btn.dataset.id
      });
      await saveMerchantShops(shops);
      if (game.socket) game.socket.emit(`module.${MODULE_ID}`, { action: "merchantShopsRefresh" });
      ui.notifications.info(`Added "${btn.dataset.name}" to ${sh.name}!`);
      this.render();
    }));
  }
}

export function openMerchantShops(options = {}) {
  new MerchantShopApp(options).render({ force: true });
}
