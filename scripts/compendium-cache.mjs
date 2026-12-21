/**
 * @file scripts/compendium-cache.mjs
 * Shared In-Memory Compendium Index, Filtered Pool, Document Cache & Windowed List Engine
 * Eliminates repeated pack.getIndex() / pack.getDocument() calls and 1,000+ DOM row thrashing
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
  "system.weaponGroups",
  "system.baseTypes",
  "system.cursed",
  "system.cl",
  "system.aura",
  "system.level",
  "system.school",
  "system.learnedAt",
  "system.casting",
  "system.tags",
  "system.abilityType"
];

/**
 * Safely extracts an item's GP value across both PF1e v12's `{ base, unit }`
 * price schema and legacy numeric prices, for both index entries and full Item docs.
 */
export function getItemPrice(item) {
  if (!item) return 0;
  if (typeof item._priceGp === "number") return item._priceGp;

  const unitMult = { pp: 10, gp: 1, sp: 0.1, cp: 0.01 };
  const p = item?.system?.price;
  if (typeof p === "number") return Number.isNaN(p) ? 0 : p;
  if (p && typeof p === "object") {
    const base = Number(p.base ?? p.value ?? p.total ?? 0);
    if (Number.isNaN(base)) return 0;
    const mult = unitMult[String(p.unit || "gp").toLowerCase()] ?? 1;
    return base * mult;
  }

  if (typeof item.getValue === "function") {
    try {
      const val = item.getValue({ sellValue: 1, single: true });
      if (typeof val === "number" && !Number.isNaN(val)) return val;
    } catch (e) {
      // Ignore fallback errors
    }
  }

  const parsed = Number(p);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Formats GP cleanly without ugly long floating-point decimals.
 */
export function formatGp(val) {
  const n = Number(val) || 0;
  if (Number.isInteger(n)) return n.toLocaleString();
  return Number(n.toFixed(2)).toLocaleString();
}

/**
 * High-performance windowed infinite-scroll list renderer.
 * Only mounts `pageSize` rows initially (default 80) and streams additional chunks
 * via DocumentFragment on scroll so 2,000-item compendiums render in < 3ms.
 */
export function mountWindowedList(container, items, renderRowHtml, {
  pageSize = 80,
  emptyHtml = '<div class="aeris-empty-state">No matching blueprints found.</div>',
  countEl = null
} = {}) {
  if (!container) return;

  // Clean up any previous scroll handler bound by mountWindowedList
  if (container._aerisScrollHandler) {
    container.removeEventListener("scroll", container._aerisScrollHandler);
    container._aerisScrollHandler = null;
  }

  const total = items.length;
  let rendered = 0;

  const updateCount = () => {
    if (!countEl) return;
    if (total === 0) countEl.textContent = "0 items";
    else if (rendered < total) countEl.textContent = `${rendered} / ${total} items`;
    else countEl.textContent = `${total} items`;
  };

  if (total === 0) {
    container.innerHTML = emptyHtml;
    updateCount();
    return;
  }

  const appendChunk = () => {
    if (rendered >= total) return;
    const end = Math.min(total, rendered + pageSize);
    const chunkHtml = [];
    for (let i = rendered; i < end; i++) {
      chunkHtml.push(renderRowHtml(items[i], i));
    }
    rendered = end;

    const tpl = document.createElement("template");
    tpl.innerHTML = chunkHtml.join("");
    container.appendChild(tpl.content);
    updateCount();
  };

  container.innerHTML = "";
  appendChunk();

  if (total > pageSize) {
    const onScroll = () => {
      if (rendered >= total) {
        container.removeEventListener("scroll", onScroll);
        container._aerisScrollHandler = null;
        return;
      }
      if (container.scrollTop + container.clientHeight >= container.scrollHeight - 220) {
        appendChunk();
      }
    };
    container._aerisScrollHandler = onScroll;
    container.addEventListener("scroll", onScroll, { passive: true });
  }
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
   * Resolves Item compendium packs from saved keys or fallback matcher.
   * Suffix-aware: legacy keys like "PF1.PACKS.weapons-and-ammo" or "PF1.PACKS.equipment"
   * transparently match PF1e v12 collections ("pf1.weapons-and-ammo", "pf1.items").
   */
  static resolvePacks(packKeys, fallbackFilter) {
    const allItemPacks = game.packs.filter(p => p.documentName === "Item");
    let targetPacks = [];

    if (Array.isArray(packKeys) && packKeys.length > 0) {
      const normalized = new Set();
      for (const raw of packKeys) {
        const low = String(raw || "").toLowerCase().trim();
        if (!low) continue;
        normalized.add(low);
        const suffix = low.split(".").pop();
        if (suffix) {
          normalized.add(suffix);
          if (suffix === "equipment") normalized.add("items");
        }
      }

      targetPacks = allItemPacks.filter(p => {
        const col = p.collection.toLowerCase();
        const colSuffix = col.split(".").pop();
        const metaId = String(p.metadata?.id || "").toLowerCase();
        const metaName = String(p.metadata?.name || "").toLowerCase();
        return normalized.has(col) || normalized.has(colSuffix) || normalized.has(metaId) || normalized.has(metaName);
      });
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
   * Fetches and caches a single pack's index with pre-computed search & price fields.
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
        let index;
        try {
          index = await pack.getIndex({ fields: COMPENDIUM_INDEX_FIELDS });
        } catch (projErr) {
          console.warn(`[${MODULE_ID}] CompendiumCache field projection failed for ${key}, falling back to default index:`, projErr);
          index = await pack.getIndex();
        }
        const entries = [];
        for (const entry of index) {
          entry._packCollection = key;
          entry._searchName = String(entry.name || "").toLowerCase();
          entry._priceGp = getItemPrice(entry);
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
   * keyed by namespace + pack signature so repeated renders are O(1) instant.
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
   * Silently pre-warms configured equipment/weapon/armor packs during browser idle
   * right after world load so the very first Forge or Workshop click opens instantaneously.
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
        window.requestIdleCallback(runPrewarm, { timeout: 3000 });
      } else {
        runPrewarm();
      }
    }, 600);
  }
}
