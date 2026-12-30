/**
 * @file modules/pf1-d200-gm-tools/scripts/core-bridge.mjs
 * Safe runtime bridge to D200 Core (`pf1-altsheet-reworked`) via `globalThis.D200Core`,
 * plus optional integration with D200 Skills crafting effect metadata.
 */

export function getD200Core() {
  return globalThis.D200Core || globalThis.game?.d200Core || null;
}

function makeArrayProxy(key) {
  return new Proxy([], {
    get(_target, prop) {
      const arr = getD200Core()?.[key] || [];
      const val = arr[prop];
      return typeof val === "function" ? val.bind(arr) : val;
    },
    ownKeys() {
      return Reflect.ownKeys(getD200Core()?.[key] || []);
    },
    getOwnPropertyDescriptor(_target, prop) {
      return Reflect.getOwnPropertyDescriptor(getD200Core()?.[key] || [], prop);
    }
  });
}

function makeObjectProxy(key) {
  return new Proxy({}, {
    get(_target, prop) {
      const obj = getD200Core()?.[key] || {};
      const val = obj[prop];
      return typeof val === "function" ? val.bind(obj) : val;
    },
    ownKeys() {
      return Reflect.ownKeys(getD200Core()?.[key] || {});
    },
    getOwnPropertyDescriptor(_target, prop) {
      return Reflect.getOwnPropertyDescriptor(getD200Core()?.[key] || {}, prop);
    }
  });
}

export const CompendiumCache = makeObjectProxy("CompendiumCache");
export const AerisDataVault = makeObjectProxy("AerisDataVault");
export const SettingsHelpKit = makeObjectProxy("SettingsHelpKit");
export const SPECIAL_MATERIALS = makeObjectProxy("SPECIAL_MATERIALS");
export const WEAPON_ENCHANTMENTS = makeObjectProxy("WEAPON_ENCHANTMENTS");
export const ARMOR_ENCHANTMENTS = makeObjectProxy("ARMOR_ENCHANTMENTS");
export const COMPOUND_FUSIONS = makeObjectProxy("COMPOUND_FUSIONS");
export const LEVEL_LOOT_TIERS = makeObjectProxy("LEVEL_LOOT_TIERS");
export const GEMSTONE_DATA = makeArrayProxy("GEMSTONE_DATA");
export const ART_OBJECTS_DATA = makeArrayProxy("ART_OBJECTS_DATA");
export const ALL_MAGICAL_CATALYSTS = makeArrayProxy("ALL_MAGICAL_CATALYSTS");
export const THEMATIC_PRESETS = makeObjectProxy("THEMATIC_PRESETS");

export const ARCHETYPE_ABILITIES_COLLECTION = "world.aeris-archetype-abilities";

export function getItemPrice(...args) {
  return getD200Core()?.getItemPrice?.(...args) ?? 0;
}

export function formatGp(...args) {
  return getD200Core()?.formatGp?.(...args) ?? "0 gp";
}

export function mountWindowedList(...args) {
  return getD200Core()?.mountWindowedList?.(...args);
}

export function ensureArchetypeAbilitiesCompendium(...args) {
  return getD200Core()?.ensureArchetypeAbilitiesCompendium?.(...args);
}

export function rollHighPowerD200Modifier(...args) {
  return getD200Core()?.rollHighPowerD200Modifier?.(...args) ?? null;
}

// Optional D200 Skills craft effects metadata with self-contained fallback when D200 Skills is inactive
const FALLBACK_CRAFT_SCOPES = {
  all: "All Crafting & Enchanting",
  mundane: "Mundane Crafting",
  magic: "Magic & Enchanting",
  wondrous: "Wondrous Items",
  alchemy: "Alchemy & Potions",
  calligraphy: "Calligraphy & Scrolls",
  weapons: "Weapons",
  armor: "Armor & Shields",
  woodcraft: "Woodcraft, Wands & Staves",
  venom: "Venomcraft & Poisons"
};

export const CRAFT_EFFECT_SCOPE_CHOICES = new Proxy(FALLBACK_CRAFT_SCOPES, {
  get(target, prop) {
    const svc = getD200Core()?.getService?.("craftEffectsApi")?.CRAFT_EFFECT_SCOPE_CHOICES;
    return svc ? svc[prop] : target[prop];
  },
  ownKeys(target) {
    const svc = getD200Core()?.getService?.("craftEffectsApi")?.CRAFT_EFFECT_SCOPE_CHOICES;
    return Reflect.ownKeys(svc || target);
  },
  getOwnPropertyDescriptor(target, prop) {
    const svc = getD200Core()?.getService?.("craftEffectsApi")?.CRAFT_EFFECT_SCOPE_CHOICES;
    return Reflect.getOwnPropertyDescriptor(svc || target, prop);
  }
});

export function getWorkshopGmConfig() {
  const svc = getD200Core()?.getService?.("craftEffectsApi")?.getWorkshopGmConfig;
  if (typeof svc === "function") return svc();
  try {
    return globalThis.game?.settings?.get?.("pf1-altsheet-reworked", "workshopGmConfig") || { customAbilityRules: [] };
  } catch (e) {
    return { customAbilityRules: [] };
  }
}

export function formatCraftEffectPills(fx = {}) {
  const svc = getD200Core()?.getService?.("craftEffectsApi")?.formatCraftEffectPills;
  if (typeof svc === "function") return svc(fx);
  const pills = [];
  if (Number(fx.checkBonus)) pills.push(`Check ${fx.checkBonus > 0 ? "+" : ""}${fx.checkBonus}`);
  if (Number(fx.speedBonus)) pills.push(`Speed +${Number(fx.speedBonus).toFixed(2)}x`);
  if (Number(fx.dcReduction)) pills.push(`DC -${fx.dcReduction}`);
  if (Number(fx.goldDiscountPct)) pills.push(`GP -${fx.goldDiscountPct}%`);
  if (Number(fx.extraStrikes)) pills.push(`Strikes +${fx.extraStrikes}`);
  if (Number(fx.boonRangeBonus)) pills.push(`Boon +${fx.boonRangeBonus}`);
  if (Number(fx.backlashReduction)) pills.push(`Soak +${fx.backlashReduction}`);
  if (Number(fx.tierBias)) pills.push(`Tier ${fx.tierBias > 0 ? "+" : ""}${fx.tierBias}`);
  if (Number(fx.batchYieldBonus)) pills.push(`Yield +${fx.batchYieldBonus}`);
  return pills;
}
