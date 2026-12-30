/**
 * @file modules/pf1-d200-skills/scripts/core-bridge.mjs
 * Safe runtime bridge to D200 Core (`pf1-altsheet-reworked`) via `globalThis.D200Core`.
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
export const SPECIAL_MATERIALS = makeObjectProxy("SPECIAL_MATERIALS");
export const WEAPON_ENCHANTMENTS = makeObjectProxy("WEAPON_ENCHANTMENTS");
export const ARMOR_ENCHANTMENTS = makeObjectProxy("ARMOR_ENCHANTMENTS");
export const CRAFT_TIER_PREFIXES = makeObjectProxy("CRAFT_TIER_PREFIXES");
export const MAGIC_GEAR_PRESETS = makeArrayProxy("MAGIC_GEAR_PRESETS");
export const SettingsHelpKit = makeObjectProxy("SettingsHelpKit");

export function getItemPrice(...args) {
  return getD200Core()?.getItemPrice?.(...args) ?? 0;
}

export function formatGp(...args) {
  return getD200Core()?.formatGp?.(...args) ?? "0 gp";
}

export function mountWindowedList(...args) {
  return getD200Core()?.mountWindowedList?.(...args);
}

export function computeGearItemPriceGp(...args) {
  return getD200Core()?.computeGearItemPriceGp?.(...args) ?? 0;
}

export function applyGranularRollVarianceToItem(...args) {
  return getD200Core()?.applyGranularRollVarianceToItem?.(...args);
}

export function getVarianceVisualMeta(...args) {
  return getD200Core()?.getVarianceVisualMeta?.(...args) ?? null;
}

export function buildVarianceProfile(...args) {
  return getD200Core()?.buildVarianceProfile?.(...args) ?? null;
}

export function rollHighPowerD200Modifier(...args) {
  return getD200Core()?.rollHighPowerD200Modifier?.(...args) ?? null;
}

export function previewWondrousVarianceFields(...args) {
  return getD200Core()?.previewWondrousVarianceFields?.(...args) ?? { mode: "none", structured: [], textVars: [] };
}

export function autoTagWondrousVariables(...args) {
  return getD200Core()?.autoTagWondrousVariables?.(...args) ?? { html: args[0] || "", taggedCount: 0 };
}

export function applyWondrousTextVariance(...args) {
  const fn = getD200Core()?.applyWondrousTextVariance;
  if (typeof fn === "function") return fn(...args);
  return Promise.resolve({ html: args[0] || "", mode: "none", applied: [], rolledTiers: [], variedUsesValue: null });
}

export function computeVariedPropertyDice(...args) {
  return getD200Core()?.computeVariedPropertyDice?.(...args) ?? { formula: "1d60", baseFormula: "1d60", variedFaces: 60, tier: 0 };
}

export function openGmHomebrewImporter(opts = {}) {
  const fn = getD200Core()?.getService?.("openGmHomebrewImporter");
  if (typeof fn === "function") return fn(opts);
  globalThis.ui?.notifications?.warn?.("Enable the D200 GM Tools module to use the Homebrew Importer.");
  return null;
}
