/**
 * @file scripts/compendium-cache.mjs
 * Shared In-Memory Compendium Index, Filtered Pool & Document Cache
 * Eliminates repeated sequential pack.getIndex() / pack.getDocument() calls
 * across Gear Forge and Player Workshop (Foundry v14 + PF1e v12).
 */

const MODULE_ID = "pf1-altsheet-reworked";

export const COMPENDIUM_INDEX_FIELDS = [
  "system.subType",
  "system.weaponSubtype",
  "system.equipmentType",
  "system.armor",
  "system.slot",
  "system.price",
  "system.price.base",
  "system.price.unit",
  "system.weaponGroups",
  "system.baseTypes",
  "system.cursed"
];

/**
 * Safely extracts an item's GP value across both PF1e v12's `{ base, unit }`
 * price schema and legacy numeric prices, for both index entries and full Item docs.
 */
export function getItemPrice(item) {
  if (!item) return 0;

  if (typeof item.getValue === "function") {
    try {
      const val = item.getValue({ single: true });
      if (typeof val === "number" && !Number.isNaN(val)) return val;
    } catch (e) {
      // Fallback to raw system.price inspection
    }
  }

  const p = item?.system?.price;
  if (typeof p === "number") return Number.isNaN(p) ? 0 : p;
  if (p && typeof p === "object") {
    const base = Number(p.base ?? p.value ?? p.total ?? 0);
    if (Number.isNaN(base)) return 0;
    const unit = p.unit;
    if (unit && unit !== "gp" && typeof pf1?.utils?.currency?.merge === "function") {
      try {
        const converted = Number(pf1.utils.currency.merge({ [unit]: base }));
        if (!Number.isNaN(converted)) return converted;
      } catch (e) {
        // Ignore unit conversion errors and return base
      }
    }
    return base;
  }

  const parsed = Number(p);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export class CompendiumCache {
  static packIndexCache = new Map();
  static inFlightIndexes = new Map();
  static filteredCache = new Map();
  static documentCache = new Map();
  static MAX_CACHED_DOCS = 250;
  static _hooksBound = false;
  static _prewarmed = false;

  static bindInvalidationHooks() {
    if (this._hooksBound) return;
    this._hooksBound = true;

    Hooks.on("updateCompendium", (pack) => {
      if (pack?.collection) this.invalidate(pack.collection);
      else this.invalidate();
    });

    for (const hookName of ["createItem", "updateItem", "deleteItem"]) {
      Hooks.on(hookName, (doc) => {
        if (doc?.pack) this.invalidate(doc.pack);
      });
    }
  }

  /**
   * Resolves a list of Item compendium packs from saved keys or fallback matcher.
   */
  static resolvePacks(packKeys, fallbackFilter) {
    const allItemPacks = game.packs.filter(p => p.documentName === "Item");
    let targetPacks = [];

    if (Array.isArray(packKeys) && packKeys.length > 0) {
      const lowerKeys = new Set(packKeys.map(k => String(k).toLowerCase()));
      targetPacks = allItemPacks.filter(p =>
        lowerKeys.has(p.collection.toLowerCase()) ||
        (p.metadata?.id && lowerKeys.has(String(p.metadata.id).toLowerCase()))
      );
    }

    if (targetPacks.length === 0 && typeof fallbackFilter === "function") {
      targetPacks = allItemPacks.filter(fallbackFilter);
    }
    if (targetPacks.length === 0) {
      targetPacks = allItemPacks;
    }

    return targetPacks;
  }

  /**
   * Fetches and caches a single pack's index with the unified field superset.
   * Deduplicates concurrent requests for the same pack.
   */
  static async getPackIndex(pack) {
    if (!pack) return [];
    const key = pack.collection;

    if (this.packIndexCache.has(key)) {
      return this.packIndexCache.get(key);
    }

    if (this.inFlightIndexes.has(key)) {
      return this.inFlightIndexes.get(key);
    }

    const promise = (async () => {
      try {
        const index = await pack.getIndex({ fields: COMPENDIUM_INDEX_FIELDS });
        const entries = [];
        for (const entry of index) {
          entry._packCollection = key;
          entries.push(entry);
        }
        this.packIndexCache.set(key, entries);
        return entries;
      } catch (err) {
        console.warn(`[${MODULE_ID}] CompendiumCache failed to index ${key}:`, err);
        return [];
      } finally {
        this.inFlightIndexes.delete(key);
      }
    })();

    this.inFlightIndexes.set(key, promise);
    return promise;
  }

  /**
   * Loads multiple packs concurrently in parallel via Promise.all.
   */
  static async getPacksEntries(packs) {
    if (!Array.isArray(packs) || packs.length === 0) return [];
    const results = await Promise.all(packs.map(p => this.getPackIndex(p)));
    const combined = [];
    for (const list of results) {
      for (const entry of list) combined.push(entry);
    }
    return combined;
  }

  /**
   * Returns a cached filtered (and optionally mapped) array of compendium entries
   * keyed by namespace + pack signature so repeated re-renders are O(1) instant.
   */
  static async getFilteredItems(namespace, packs, filterFn, mapFn = null) {
    const packSig = packs.map(p => p.collection).sort().join("|");
    const cacheKey = `${namespace}::${packSig}`;

    if (this.filteredCache.has(cacheKey)) {
      return this.filteredCache.get(cacheKey);
    }

    const allEntries = await this.getPacksEntries(packs);
    const out = [];
    for (const entry of allEntries) {
      if (!filterFn || filterFn(entry)) {
        out.push(mapFn ? mapFn(entry) : entry);
      }
    }

    this.filteredCache.set(cacheKey, out);
    return out;
  }

  /**
   * Fetches and LRU-caches a full Item document from a compendium pack.
   */
  static async getDocument(packKey, id) {
    if (!packKey || !id) return null;
    const docKey = `${packKey}.${id}`;

    if (this.documentCache.has(docKey)) {
      const cached = this.documentCache.get(docKey);
      // Refresh LRU position
      this.documentCache.delete(docKey);
      this.documentCache.set(docKey, cached);
      return cached;
    }

    const pack = game.packs.get(packKey);
    if (!pack) return null;

    const doc = await pack.getDocument(id);
    if (doc) {
      this.documentCache.set(docKey, doc);
      if (this.documentCache.size > this.MAX_CACHED_DOCS) {
        const oldestKey = this.documentCache.keys().next().value;
        this.documentCache.delete(oldestKey);
      }
    }
    return doc;
  }

  /**
   * Invalidates cached indexes/filtered pools/documents.
   * Pass a pack collection string to invalidate just that pack, or omit to clear all.
   */
  static invalidate(collection = null) {
    if (!collection) {
      this.packIndexCache.clear();
      this.filteredCache.clear();
      this.documentCache.clear();
      return;
    }

    this.packIndexCache.delete(collection);
    for (const key of this.filteredCache.keys()) {
      if (key.includes(collection)) this.filteredCache.delete(key);
    }
    const prefix = `${collection}.`;
    for (const key of this.documentCache.keys()) {
      if (key.startsWith(prefix)) this.documentCache.delete(key);
    }
  }

  /**
   * Silently pre-warms common PF1e equipment/weapon/armor packs during browser idle
   * after world load so the very first Forge or Workshop click opens instantaneously.
   */
  static schedulePrewarm() {
    if (this._prewarmed) return;
    this._prewarmed = true;
    this.bindInvalidationHooks();

    const runPrewarm = () => {
      try {
        const forgeMap = game.settings.get(MODULE_ID, "forgeCompendiums") || {};
        const craftMap = game.settings.get(MODULE_ID, "craftCompendiums") || {};
        const configuredKeys = new Set([
          ...Object.values(forgeMap).flat(),
          ...Object.values(craftMap).flat()
        ]);

        const packsToWarm = this.resolvePacks(Array.from(configuredKeys), (p) => {
          const hay = `${p.collection} ${p.metadata?.label || ""}`.toLowerCase();
          return /(weapon|armor|shield|equipment|item)/i.test(hay)
            && !/(race|feat|spell|class|buff|template|trait|skill)/i.test(hay);
        });

        // Cap background prewarm to the first 6 item packs to avoid heavy boot load
        const capped = packsToWarm.slice(0, 6);
        if (capped.length > 0) {
          this.getPacksEntries(capped).catch(() => {});
        }
      } catch (e) {
        // Ignore prewarm errors silently
      }
    };

    setTimeout(() => {
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(runPrewarm, { timeout: 5000 });
      } else {
        runPrewarm();
      }
    }, 2000);
  }
}
