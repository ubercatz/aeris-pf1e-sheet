/**
 * @file modules/pf1-d200-player-tools/scripts/core-bridge.mjs
 * Safe runtime bridge to D200 Core (`pf1-altsheet-reworked`) via `globalThis.D200Core`.
 * Works regardless of ESM evaluation order across Foundry VTT and headless Node tests.
 */

export function getD200Core() {
  return globalThis.D200Core || globalThis.game?.d200Core || null;
}

export const CompendiumCache = new Proxy({}, {
  get(_target, prop) {
    const cache = getD200Core()?.CompendiumCache;
    if (!cache) return undefined;
    const val = cache[prop];
    return typeof val === "function" ? val.bind(cache) : val;
  }
});

export const MAGIC_GEAR_PRESETS = new Proxy([], {
  get(_target, prop) {
    const arr = getD200Core()?.MAGIC_GEAR_PRESETS || [];
    const val = arr[prop];
    return typeof val === "function" ? val.bind(arr) : val;
  },
  ownKeys() {
    return Reflect.ownKeys(getD200Core()?.MAGIC_GEAR_PRESETS || []);
  },
  getOwnPropertyDescriptor(_target, prop) {
    return Reflect.getOwnPropertyDescriptor(getD200Core()?.MAGIC_GEAR_PRESETS || [], prop);
  }
});

export const AerisDataVault = new Proxy({}, {
  get(_target, prop) {
    const vault = getD200Core()?.AerisDataVault;
    if (!vault) return undefined;
    const val = vault[prop];
    return typeof val === "function" ? val.bind(vault) : val;
  }
});

export const SettingsHelpKit = new Proxy({}, {
  get(_target, prop) {
    const kit = getD200Core()?.SettingsHelpKit;
    if (!kit) return undefined;
    const val = kit[prop];
    return typeof val === "function" ? val.bind(kit) : val;
  }
});

export function computeGearItemPriceGp(...args) {
  return getD200Core()?.computeGearItemPriceGp?.(...args) ?? 0;
}

export function isFeatureReplacedByArchetypes(...args) {
  return getD200Core()?.isFeatureReplacedByArchetypes?.(...args) ?? false;
}

export function stripReplacedClassAssociations(...args) {
  return getD200Core()?.stripReplacedClassAssociations?.(...args);
}

export function removeReplacedActorFeatures(...args) {
  return getD200Core()?.removeReplacedActorFeatures?.(...args);
}

export function resolveArchetypeFeaturesForLevel(...args) {
  return getD200Core()?.resolveArchetypeFeaturesForLevel?.(...args) ?? [];
}

export function ensureArchetypeAbilitiesCompendium(...args) {
  return getD200Core()?.ensureArchetypeAbilitiesCompendium?.(...args);
}

export function openGmHomebrewImporter(opts = {}) {
  const fn = getD200Core()?.getService?.("openGmHomebrewImporter");
  if (typeof fn === "function") return fn(opts);
  globalThis.ui?.notifications?.warn?.("Enable the D200 GM Tools module to use the Homebrew Importer.");
  return null;
}
