/**
 * @file gear-forge.mjs
 * Procedural 10x Gear Forge (Foundry v14.371 + PF1e v12.0)
 */

import {
  SPECIAL_MATERIALS,
  WEAPON_ENCHANTMENTS,
  ARMOR_ENCHANTMENTS,
  COMPOUND_FUSIONS,
  LEVEL_LOOT_TIERS,
  GEMSTONE_DATA,
  ART_OBJECTS_DATA,
  ALL_MAGICAL_CATALYSTS,
  THEMATIC_PRESETS,
  CompendiumCache,
  getItemPrice,
  formatGp,
  mountWindowedList,
  rollHighPowerD200Modifier
} from "./core-bridge.mjs";

const MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2, DialogV2 } = foundry.applications.api;

function toArray(val) {
  if (!val) return [];
  if (val instanceof Set) return Array.from(val);
  if (Array.isArray(val)) return val;
  if (typeof val === "object") {
    const out = [];
    if (val.value !== undefined) out.push(...toArray(val.value));
    if (val.base !== undefined) out.push(...toArray(val.base));
    if (val.standard !== undefined) out.push(...toArray(val.standard));
    if (val.custom !== undefined) out.push(...toArray(val.custom));
    if (out.length > 0) return out;
    return Object.values(val);
  }
  if (typeof val === "string") return val.split(/[,;]/).map(s => s.trim()).filter(Boolean);
  return [val];
}

function getActionsList(actions) {
  if (!actions) return [];
  return Array.isArray(actions) ? actions : Object.values(actions);
}

export class GranularForgeApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);

    const saved = game.settings.get(MODULE_ID, "forgeSettings") || {};

    this.activeTab = saved.activeTab || "weapons";
    this.compendiumItems = [];
    this.selectedBaseItem = null;
    this.generatedItemData = null;

    this.variances = saved.variances || {
      physical: { min: -25, max: 25 },
      durability: { min: -25, max: 25 },
      precision: { min: -25, max: 25 },
      magic: { min: -25, max: 25 }
    };

    this.magicLevel = saved.magicLevel || 0;
    this.selectedMaterial = saved.selectedMaterial || "base";
    this.selectedProperties = new Set(saved.selectedProperties || []);
    this.useShortCompoundNames = saved.useShortCompoundNames ?? true;
    this.allowHighPowerMods = Boolean(saved.allowHighPowerMods ?? false);
    this.highPowerModChance = Number(saved.highPowerModChance ?? 20);
    this.searchTerm = "";
    this.ammoQuantity = saved.ammoQuantity || 20;
    this.rollLogHtml = "";

    this.batchConfig = foundry.utils.mergeObject({
      level: 5,
      partySize: 4,
      preset: "none",
      allocationMode: "quota",
      randomTotalCount: 5,
      budgetMode: "curve",
      customTotalBudget: 1550,
      customMaxItemPrice: 3000,
      magicMode: "curve",
      customEnhLevel: 1,
      allowCursed: false,

      includeGold: true,
      customGoldAmount: 0,
      includeGems: true,
      customGemsAmount: 0,
      includeArt: true,
      customArtAmount: 0,
      includeCatalysts: true,
      catalystsCount: 2,

      quotas: {
        weapons: 2, armor: 1, ammo: 0, wondrous: 1, rings: 0,
        potions: 1, scrolls: 0, wands: 0, staves: 1, rods: 0, uniques: 0
      },

      categoryMaxGp: {
        weapons: 0, armor: 0, ammo: 0, wondrous: 0, rings: 0,
        potions: 0, scrolls: 0, wands: 0, staves: 0, rods: 0, uniques: 0
      },

      categoryBudgetGp: {
        weapons: 0, armor: 0, ammo: 0, wondrous: 0, rings: 0,
        potions: 0, scrolls: 0, wands: 0, staves: 0, rods: 0, uniques: 0
      },

      wondrousSlots: {
        belt: true, body: true, chest: true, eyes: true, feet: true,
        hands: true, head: true, headband: true, neck: true, shoulders: true,
        wrists: true, slotless: true
      },

      weaponGroups: {
        bladesHeavy: true, bladesLight: true, axes: true, bows: true,
        crossbows: true, spears: true, polearms: true, hammers: true,
        thrown: true, firearms: false
      },

      armorClasses: {
        light: true, medium: true, heavy: true, shields: true
      }
    }, saved.batchConfig || {});

    this.batchResults = [];
    this.batchCoins = { pp: 0, gp: 0, sp: 0, cp: 0 };
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-granular-forge",
    window: {
      title: "10x Procedural Gear & Enchantment Forge",
      icon: "fas fa-hammer",
      resizable: true
    },
    position: {
      width: 1100,
      height: 900
    },
    classes: ["aeris-gear-gen-app"]
  };

  _savePersistentSettings(immediate = false) {
    const persist = () => {
      this._saveTimer = null;
      const toSave = {
        activeTab: this.activeTab,
        variances: this.variances,
        magicLevel: this.magicLevel,
        selectedMaterial: this.selectedMaterial,
        selectedProperties: Array.from(this.selectedProperties),
        useShortCompoundNames: this.useShortCompoundNames,
        allowHighPowerMods: this.allowHighPowerMods,
        highPowerModChance: this.highPowerModChance,
        ammoQuantity: this.ammoQuantity,
        batchConfig: this.batchConfig
      };
      return game.settings.set(MODULE_ID, "forgeSettings", toSave);
    };

    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    if (immediate) return persist();
    this._saveTimer = setTimeout(persist, 250);
  }

  _renderBlueprintList(root) {
    const listEl = root?.querySelector("#forge-blueprint-list");
    if (!listEl) return;
    const countEl = root.querySelector("#forge-item-count");
    const term = (this.searchTerm || "").trim().toLowerCase();
    const filtered = term
      ? this.compendiumItems.filter(i => (i._searchName ?? String(i.name || "").toLowerCase()).includes(term))
      : this.compendiumItems;

    const selectedId = this.selectedBaseItem?._id;
    mountWindowedList(listEl, filtered, (i) => `
      <div class="aeris-list-row gear-row ${selectedId === i._id ? "selected" : ""}" data-id="${i._id}" data-pack="${i._packCollection}">
        <img src="${i.img || "icons/svg/item-bag.svg"}" width="28" height="28" loading="lazy" decoding="async" />
        <div class="aeris-row-main">
          <span class="aeris-row-title">${i.name}</span>
        </div>
        <span class="aeris-price-badge">${formatGp(getItemPrice(i))} GP</span>
      </div>
    `, {
      pageSize: 80,
      countEl,
      emptyHtml: `<div class="aeris-empty-state">No blueprints match. Click ⚙️ Source Packs to configure compendiums.</div>`
    });
  }

  _filterItemForTab(item, tab) {
    const type = item.type;
    const subType = (item.system?.subType || item.system?.weaponSubtype || "").toLowerCase();
    const eqType = (item.system?.equipmentType || "").toLowerCase();
    const name = item.name.toLowerCase();

    if (tab === "ammo") {
      if (type === "ammo" || subType === "ammo" || (type === "loot" && item.system?.subType === "ammo")) return true;
      if (/\b(arrow|arrows|bolt|bolts|bullet|bullets|cartridge|cartridges|dart|darts|shuriken|pellets)\b/i.test(name)) return true;
      return false;
    }

    if (tab === "armor") {
      if (type === "armor" || type === "shield") return true;
      if (type === "equipment") {
        if (["armor", "shield"].includes(eqType) || ["armor", "shield"].includes(subType)) return true;
        if (item.system?.armor !== undefined || ["armor", "shield"].includes(item.system?.slot)) return true;
      }
      return false;
    }

    if (tab === "weapons") {
      if (type === "weapon") {
        if (subType === "ammo") return false;
        if (/\b(arrow|arrows|bolt|bolts|cartridge|cartridges)\b/i.test(name)) return false;
        return true;
      }
      return false;
    }

    return true;
  }

  async _loadCompendiumItemsForActiveTab(tab) {
    const savedPacksMap = game.settings.get(MODULE_ID, "forgeCompendiums") || {};
    const packKeys = savedPacksMap[tab];

    const targetPacks = CompendiumCache.resolvePacks(packKeys, (p) => {
      if (tab === "weapons" || tab === "ammo") {
        return p.collection.includes("weapon") || p.metadata.label.toLowerCase().includes("weapon");
      }
      if (tab === "armor") {
        return p.collection.includes("armor") || p.metadata.label.toLowerCase().includes("armor");
      }
      const hay = `${p.collection} ${p.metadata.label}`.toLowerCase();
      return /(weapon|armor|shield|equipment|item|consumable|loot|gear|magic)/i.test(hay)
        && !/(race|feat|spell|class|buff|template|trait|skill)/i.test(hay);
    });

    return CompendiumCache.getFilteredItems(
      `forge:${tab}`,
      targetPacks,
      (entry) => this._filterItemForTab(entry, tab)
    );
  }

  async _prepareContext() {
    this.compendiumItems = this.activeTab === "batch"
      ? []
      : await this._loadCompendiumItemsForActiveTab(this.activeTab);

    const customProps = game.settings.get(MODULE_ID, "customProperties") || {};
    const availableProperties = this.activeTab === "armor"
      ? { ...ARMOR_ENCHANTMENTS, ...customProps }
      : { ...WEAPON_ENCHANTMENTS, ...customProps };

    const currentLevelTier = LEVEL_LOOT_TIERS[this.batchConfig.level] || LEVEL_LOOT_TIERS[1];
    const partyMultiplier = Math.max(0.25, (this.batchConfig.partySize || 4) / 4);
    const scaledGoldBudget = Math.round(currentLevelTier.goldBase * partyMultiplier);

    const totalSelectedQuota = this.batchConfig.allocationMode === "quota"
      ? Object.values(this.batchConfig.quotas).reduce((a, b) => a + Number(b), 0)
      : this.batchConfig.randomTotalCount;

    return {
      activeTab: this.activeTab,
      isGM: game.user.isGM,
      items: this.compendiumItems,
      selectedItem: this.selectedBaseItem,
      generated: this.generatedItemData,
      variances: this.variances,
      magicLevel: this.magicLevel,
      material: this.selectedMaterial,
      materials: SPECIAL_MATERIALS,
      properties: availableProperties,
      selectedProperties: this.selectedProperties,
      useShortNames: this.useShortCompoundNames,
      allowHighPowerMods: this.allowHighPowerMods,
      highPowerModChance: this.highPowerModChance,
      searchTerm: this.searchTerm,
      ammoQuantity: this.ammoQuantity,
      rollLogHtml: this.rollLogHtml,
      batchConfig: this.batchConfig,
      batchResults: this.batchResults,
      batchCoins: this.batchCoins,
      currentLevelTier,
      scaledGoldBudget,
      totalSelectedQuota,
      thematicPresets: THEMATIC_PRESETS
    };
  }

  async _renderHTML(data) {
    const matOpts = Object.entries(data.materials).map(([k, v]) => `<option value="${k}" ${k === data.material ? "selected" : ""}>${v.name}</option>`).join("");
    const presetOpts = Object.entries(data.thematicPresets).map(([k, v]) => `<option value="${k}" ${k === data.batchConfig.preset ? "selected" : ""}>${v.label}</option>`).join("");

    let filteredProps = Object.entries(data.properties);
    if (data.activeTab === "weapons" && data.selectedItem) {
      const wpn = data.selectedItem.system;
      const isRanged = wpn?.weaponSubtype === "ranged" || wpn?.properties?.thr;
      const isMelee = wpn?.weaponSubtype !== "ranged" || wpn?.properties?.thr;

      filteredProps = filteredProps.filter(([, v]) => {
        if (v.allowed === "melee" && !isMelee) return false;
        if (v.allowed === "ranged" && !isRanged) return false;
        return true;
      });
    } else if (data.activeTab === "ammo") {
      filteredProps = filteredProps.filter(([, v]) => v.allowed !== "melee");
    }

    const propRows = filteredProps.map(([k, v]) => `
      <label class="aeris-list-row" style="padding:4px 6px; font-size:0.84em; justify-content:space-between;">
        <span style="display:flex; align-items:center; gap:6px;">
          <input type="checkbox" class="forge-prop-checkbox" value="${k}" ${data.selectedProperties.has(k) ? "checked" : ""}>
          <strong>${v.baseName}</strong>
        </span>
        <span class="aeris-price-badge">+${v.cost}</span>
      </label>
    `).join("");

    let safeHardness = 0;
    if (data.selectedItem?.system?.hardness) {
      safeHardness = typeof data.selectedItem.system.hardness === "object" ? data.selectedItem.system.hardness.value : data.selectedItem.system.hardness;
    }
    const safeHp = data.selectedItem?.system?.hp?.base ?? data.selectedItem?.system?.hp?.max ?? data.selectedItem?.system?.hp?.value ?? 0;
    const baseWeight = data.selectedItem?.system?.weight?.value ?? 0;
    const selFirstAction = getActionsList(data.selectedItem?.system?.actions)[0];
    const genFirstAction = getActionsList(data.generated?.system?.actions)[0];

    const previewHtml = data.selectedItem ? `
      <div class="aeris-callout">
        <strong style="font-size:1.05em; color:var(--aeris-accent-strong);"><i class="fas fa-cube"></i> ${data.selectedItem.name}</strong><br/>
        ${selFirstAction?.damage ? `
          <strong>Damage:</strong> ${selFirstAction.damage.parts?.[0]?.formula || "N/A"} &nbsp;|&nbsp;
          <strong>Crit:</strong> ${selFirstAction.ability?.critRange ?? selFirstAction.critRange ?? 20}-20/×${selFirstAction.ability?.critMult ?? selFirstAction.critMult ?? 2}<br/>
        ` : ""}
        ${(data.selectedItem.system?.armor || data.selectedItem.type === "armor" || data.selectedItem.type === "shield") ? `
          <strong>AC:</strong> +${data.selectedItem.system?.armor?.value || 0} &nbsp;|&nbsp;
          <strong>ACP:</strong> ${data.selectedItem.system?.armor?.acp || 0} &nbsp;|&nbsp;
          <strong>Max Dex:</strong> ${data.selectedItem.system?.armor?.dex ?? "∞"} &nbsp;|&nbsp;
          <strong>ASF:</strong> ${data.selectedItem.system?.armor?.spellFailure ?? 0}%<br/>
        ` : ""}
        <strong>Hardness:</strong> ${safeHardness || 0} &nbsp;|&nbsp;
        <strong>Base HP:</strong> ${safeHp} &nbsp;|&nbsp;
        <strong>Weight:</strong> ${baseWeight} lbs
      </div>
    ` : `<div class="aeris-card" style="text-align:center; color:var(--aeris-text-muted); font-size:0.82em;">Select a base blueprint on the left to inspect its base profile.</div>`;

    const createSlider = (label, cat) => `
      <div class="aeris-card" style="font-size:0.82em; padding:6px 8px;">
        <div style="font-weight:700; margin-bottom:4px; color:var(--aeris-accent-strong); font-size:0.92em;">${label}</div>
        <div style="display:flex; align-items:center; gap:6px;">
          <span style="width:28px; text-align:right; color:var(--aeris-text-muted);">Min</span>
          <input type="range" class="forge-var-slider forge-var-min" data-cat="${cat}" min="-100" max="100" value="${data.variances[cat].min}" style="flex:1; height:12px; cursor:pointer;">
          <span style="width:42px; text-align:left; font-family:monospace;" id="${cat}-min-disp">${data.variances[cat].min > 0 ? "+" : ""}${data.variances[cat].min}%</span>
        </div>
        <div style="display:flex; align-items:center; gap:6px; margin-top:4px;">
          <span style="width:28px; text-align:right; color:var(--aeris-text-muted);">Max</span>
          <input type="range" class="forge-var-slider forge-var-max" data-cat="${cat}" min="-100" max="100" value="${data.variances[cat].max}" style="flex:1; height:12px; cursor:pointer;">
          <span style="width:42px; text-align:left; font-family:monospace;" id="${cat}-max-disp">${data.variances[cat].max > 0 ? "+" : ""}${data.variances[cat].max}%</span>
        </div>
      </div>
    `;

    const createQuotaRow = (key, label, icon) => `
      <div class="aeris-quota-row">
        <span style="display:flex; align-items:center; gap:5px; flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${icon} ${label}</span>
        <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
          ${data.batchConfig.allocationMode === "quota" ? `
            <span style="font-size:0.74em; color:var(--aeris-text-muted);">Qty</span>
            <input type="number" class="batch-quota-val" data-cat="${key}" value="${data.batchConfig.quotas[key]}" min="0" max="50" style="width:44px; padding:2px 4px; text-align:center;">
          ` : `
            <label style="font-size:0.75em; display:flex; align-items:center; gap:3px; cursor:pointer;">
              <input type="checkbox" class="batch-quota-enable" data-cat="${key}" ${data.batchConfig.quotas[key] > 0 ? "checked" : ""}> Inc
            </label>
          `}
          <span style="font-size:0.74em; color:var(--aeris-text-muted); margin-left:2px;">Max</span>
          <input type="number" class="batch-cat-gp-val" data-cat="${key}" value="${data.batchConfig.categoryMaxGp[key]}" min="0" placeholder="Auto" style="width:56px; padding:2px 4px; text-align:center;">
          <span style="font-size:0.74em; color:var(--aeris-text-muted); margin-left:2px;">Budget</span>
          <input type="number" class="batch-cat-budget-val" data-cat="${key}" value="${data.batchConfig.categoryBudgetGp?.[key] || 0}" min="0" placeholder="Auto" style="width:56px; padding:2px 4px; text-align:center;">
        </div>
      </div>
    `;

    const batchTabHtml = `
      <div class="aeris-columns">
        <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.4;">
          <div class="aeris-card" style="display:flex; flex-direction:column; gap:7px;">
            <div style="display:flex; gap:8px; align-items:flex-end;">
              <div style="flex:1;">
                <label class="aeris-field-label">Thematic Preset</label>
                <select id="batch-preset" style="width:100%;">${presetOpts}</select>
              </div>
              <div style="flex:0.55;">
                <label class="aeris-field-label">Party Size</label>
                <input type="number" id="batch-party-size" value="${data.batchConfig.partySize}" min="1" max="12" style="width:100%; text-align:center;">
              </div>
            </div>

            <div style="display:flex; gap:8px; align-items:flex-end;">
              <div style="flex:1;">
                <label class="aeris-field-label">Encounter Level (CR)</label>
                <select id="batch-level" style="width:100%;">
                  ${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}" ${data.batchConfig.level === (i + 1) ? "selected" : ""}>Level ${i + 1}</option>`).join("")}
                </select>
              </div>
              <div style="flex:1;">
                <label class="aeris-field-label">Allocation Mode</label>
                <select id="batch-alloc-mode" style="width:100%;">
                  <option value="quota" ${data.batchConfig.allocationMode === "quota" ? "selected" : ""}>Custom Quotas</option>
                  <option value="random" ${data.batchConfig.allocationMode === "random" ? "selected" : ""}>Random Pools</option>
                </select>
              </div>
            </div>

            <div class="aeris-callout">
              ${data.batchConfig.budgetMode === "curve" ? `
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span><strong>Total Budget:</strong> ~${formatGp(data.scaledGoldBudget)} gp</span>
                  <span><strong>Global Item Cap:</strong> ${formatGp(data.currentLevelTier.maxItemPrice)} gp</span>
                </div>
              ` : `
                <div style="display:flex; gap:8px;">
                  <div style="flex:1;">
                    <label class="aeris-field-label">Hoard GP Budget</label>
                    <input type="number" id="batch-custom-total-gp" value="${data.batchConfig.customTotalBudget}" style="width:100%;">
                  </div>
                  <div style="flex:1;">
                    <label class="aeris-field-label">Global Item Cap</label>
                    <input type="number" id="batch-custom-max-item-gp" value="${data.batchConfig.customMaxItemPrice}" style="width:100%;">
                  </div>
                </div>
              `}
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center;">
              <label class="aeris-field-label" style="margin:0;">Budget Mode</label>
              <select id="batch-budget-mode">
                <option value="curve" ${data.batchConfig.budgetMode === "curve" ? "selected" : ""}>Match Level Curve</option>
                <option value="custom" ${data.batchConfig.budgetMode === "custom" ? "selected" : ""}>Custom Budget Override</option>
              </select>
            </div>
          </div>

          <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
            <div class="aeris-section-title">💰 Discrete Treasure & Catalysts</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
              <div>
                <label style="display:flex; align-items:center; gap:5px; font-size:0.8em; cursor:pointer; margin-bottom:3px;">
                  <input type="checkbox" id="batch-inc-gold" ${data.batchConfig.includeGold ? "checked" : ""}> 💰 Coins Budget
                </label>
                <input type="number" id="batch-custom-gold" value="${data.batchConfig.customGoldAmount}" min="0" placeholder="Auto" style="width:100%;">
              </div>
              <div>
                <label style="display:flex; align-items:center; gap:5px; font-size:0.8em; cursor:pointer; margin-bottom:3px;">
                  <input type="checkbox" id="batch-inc-gems" ${data.batchConfig.includeGems ? "checked" : ""}> 💎 Gems Budget
                </label>
                <input type="number" id="batch-custom-gems" value="${data.batchConfig.customGemsAmount}" min="0" placeholder="Auto" style="width:100%;">
              </div>
              <div>
                <label style="display:flex; align-items:center; gap:5px; font-size:0.8em; cursor:pointer; margin-bottom:3px;">
                  <input type="checkbox" id="batch-inc-art" ${data.batchConfig.includeArt ? "checked" : ""}> 🏺 Art Budget
                </label>
                <input type="number" id="batch-custom-art" value="${data.batchConfig.customArtAmount}" min="0" placeholder="Auto" style="width:100%;">
              </div>
              <div>
                <label style="display:flex; align-items:center; gap:5px; font-size:0.8em; cursor:pointer; margin-bottom:3px;">
                  <input type="checkbox" id="batch-inc-catalysts" ${data.batchConfig.includeCatalysts ? "checked" : ""}> 🔮 Catalysts Count
                </label>
                <input type="number" id="batch-catalysts-count" value="${data.batchConfig.catalystsCount}" min="0" max="20" style="width:100%; text-align:center;">
              </div>
            </div>

            <label style="display:flex; align-items:center; gap:6px; cursor:pointer; font-weight:700; font-size:0.82em; color:var(--aeris-danger); margin-top:2px;">
              <input type="checkbox" id="batch-allow-cursed" ${data.batchConfig.allowCursed ? "checked" : ""}> 💀 Allow Cursed Items
            </label>
          </div>

          ${data.batchConfig.allocationMode === "random" ? `
            <div class="aeris-card" style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
              <label style="font-size:0.84em; font-weight:700;">Total Random Equipment to Generate</label>
              <input type="number" id="batch-random-count" value="${data.batchConfig.randomTotalCount}" min="1" max="50" style="width:68px; text-align:center;">
            </div>
          ` : ""}

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:4px;">Category Quotas, Caps & Budgets</div>
            ${createQuotaRow("weapons", "Weapons", "⚔️")}
            ${createQuotaRow("armor", "Armor & Shields", "🛡️")}
            ${createQuotaRow("ammo", "Ammunition Bundles", "🏹")}
            ${createQuotaRow("wondrous", "Wondrous Items", "✨")}
            ${createQuotaRow("rings", "Magic Rings", "💍")}
            ${createQuotaRow("potions", "Potions & Oils", "🧪")}
            ${createQuotaRow("scrolls", "Scrolls", "📜")}
            ${createQuotaRow("wands", "Wands", "🪄")}
            ${createQuotaRow("staves", "Staves", "🦯")}
            ${createQuotaRow("rods", "Rods", "🔮")}
            ${createQuotaRow("uniques", "Specific Magic Uniques", "🌟")}
          </div>

          <details class="aeris-details">
            <summary>✨ Wondrous Item Slot Sub-Filters</summary>
            <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:5px; margin-top:6px; font-size:0.78em;">
              ${Object.keys(data.batchConfig.wondrousSlots).map(slot => `
                <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wondrous-slot-cb" data-slot="${slot}" ${data.batchConfig.wondrousSlots[slot] ? "checked" : ""}> ${slot.toUpperCase()}</label>
              `).join("")}
            </div>
          </details>

          <details class="aeris-details">
            <summary>⚔️ Weapon Fighter Group Sub-Filters</summary>
            <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:5px; margin-top:6px; font-size:0.78em;">
              <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wpn-group-cb" data-group="bladesHeavy" ${data.batchConfig.weaponGroups.bladesHeavy ? "checked" : ""}> Heavy Blades</label>
              <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wpn-group-cb" data-group="bladesLight" ${data.batchConfig.weaponGroups.bladesLight ? "checked" : ""}> Light Blades</label>
              <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wpn-group-cb" data-group="axes" ${data.batchConfig.weaponGroups.axes ? "checked" : ""}> Axes</label>
              <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wpn-group-cb" data-group="bows" ${data.batchConfig.weaponGroups.bows ? "checked" : ""}> Bows</label>
              <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wpn-group-cb" data-group="crossbows" ${data.batchConfig.weaponGroups.crossbows ? "checked" : ""}> Crossbows</label>
              <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wpn-group-cb" data-group="spears" ${data.batchConfig.weaponGroups.spears ? "checked" : ""}> Spears</label>
              <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wpn-group-cb" data-group="polearms" ${data.batchConfig.weaponGroups.polearms ? "checked" : ""}> Polearms</label>
              <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wpn-group-cb" data-group="hammers" ${data.batchConfig.weaponGroups.hammers ? "checked" : ""}> Hammers & Flails</label>
              <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wpn-group-cb" data-group="thrown" ${data.batchConfig.weaponGroups.thrown ? "checked" : ""}> Thrown</label>
              <label style="display:flex; align-items:center; gap:4px; cursor:pointer;"><input type="checkbox" class="batch-wpn-group-cb" data-group="firearms" ${data.batchConfig.weaponGroups.firearms ? "checked" : ""}> Firearms</label>
            </div>
          </details>

          <button type="button" id="forge-batch-btn" class="aeris-btn-primary" style="margin-top:auto;">
            🎲 Generate Calibrated Loot Hoard (${data.totalSelectedQuota} Items)
          </button>
        </div>

        <div class="aeris-col aeris-panel" style="flex:1.2;">
          <div class="aeris-section-title">
            <span>Generated Hoard (${data.batchResults.length} Items)</span>
            ${data.batchResults.length > 0 ? `
              <button type="button" id="batch-export-actor-btn" class="aeris-btn-mini" style="background:#27ae60; border-color:#2ecc71; color:#fff;">
                📥 Export to Actor
              </button>
            ` : ""}
          </div>

          <div class="aeris-list">
            ${data.batchResults.length > 0 ? data.batchResults.map((item, idx) => {
              const firstAct = getActionsList(item.system?.actions)[0];
              return `
                <div class="aeris-list-row" style="cursor:default;">
                  <img src="${item.img || "icons/svg/item-bag.svg"}" width="30" height="30" loading="lazy" decoding="async" />
                  <div class="aeris-row-main">
                    <span class="aeris-row-title">
                      ${item.name} ${!item.system?.identified ? '<span style="color:var(--aeris-warn); font-size:0.85em;">(Unidentified)</span>' : ""}
                    </span>
                    <span class="aeris-row-sub">
                      ${item.type === "container" ? "Treasure Chest" : item.system?.armor ? `AC +${item.system.armor.value}` : firstAct?.damage?.parts?.[0]?.formula || (item.system?.slot ? `Slot: ${item.system.slot}` : "Treasure")} · Qty ${item.system?.quantity ?? 1} · ${formatGp(getItemPrice(item))} gp · ${item.system?.weight?.value ?? 0} lbs
                    </span>
                  </div>
                  <div class="forge-drag-card aeris-drag-chip" draggable="true" data-batch-idx="${idx}">📦 Drag</div>
                </div>
              `;
            }).join("") : '<div class="aeris-empty-state">Set allocations on the left and click Generate to produce an encounter treasure hoard.</div>'}
          </div>
        </div>
      </div>
    `;

    const standardTabHtml = `
      <div class="aeris-columns">
        <div class="aeris-col aeris-panel" style="flex:1;">
          <div class="aeris-search-wrap">
            <input type="text" id="forge-item-search" value="${data.searchTerm}" placeholder="🔍 Search ${data.activeTab} blueprints...">
            <span id="forge-item-count" class="aeris-count-pill">${data.items.length} items</span>
          </div>
          <div id="forge-blueprint-list" class="aeris-list"></div>
        </div>

        <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
          ${previewHtml}

          <details class="aeris-details">
            <summary>🎯 Targeted Variances (Min to Max)</summary>
            <div style="display:flex; flex-direction:column; gap:6px; margin-top:8px;">
              ${createSlider("Physical (Craft, AC, Weight, Damage)", "physical")}
              ${createSlider("Durability (HP, Hardness)", "durability")}
              ${createSlider("Precision (Crit Range, Mult)", "precision")}
              ${createSlider("Magic (Enhancement, Properties, ASF)", "magic")}
            </div>
          </details>

          <div style="display:flex; gap:8px;">
            <div style="flex:1;">
              <label class="aeris-field-label">Enhancement</label>
              <select id="forge-enh-level" style="width:100%;">
                <option value="0" ${data.magicLevel === 0 ? "selected" : ""}>Mundane (+0)</option>
                <option value="1" ${data.magicLevel === 1 ? "selected" : ""}>+1 (+10 Scaled)</option>
                <option value="2" ${data.magicLevel === 2 ? "selected" : ""}>+2 (+20 Scaled)</option>
                <option value="3" ${data.magicLevel === 3 ? "selected" : ""}>+3 (+30 Scaled)</option>
                <option value="4" ${data.magicLevel === 4 ? "selected" : ""}>+4 (+40 Scaled)</option>
                <option value="5" ${data.magicLevel === 5 ? "selected" : ""}>+5 (+50 Scaled)</option>
              </select>
            </div>
            <div style="flex:1;">
              <label class="aeris-field-label">Special Material</label>
              <select id="forge-material" style="width:100%;">${matOpts}</select>
            </div>
          </div>

          ${data.activeTab === "ammo" ? `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
              <label class="aeris-field-label" style="margin:0;">Bundle Quantity</label>
              <input type="number" id="forge-ammo-qty" value="${data.ammoQuantity}" min="1" max="1000" style="width:80px; text-align:center;">
            </div>
          ` : ""}

          <div class="aeris-section-title">
            <span>✨ Magic Properties</span>
            <div style="display:flex; gap:4px;">
              <button type="button" id="forge-random-prop" class="aeris-btn-mini">🎲 Random</button>
              <button type="button" id="forge-new-custom-prop" class="aeris-btn-mini">➕ Custom</button>
            </div>
          </div>

          <div class="aeris-list" style="min-height:140px;">
            ${propRows || `<div class="aeris-empty-state">No properties available for this category.</div>`}
          </div>

          <label style="display:flex; align-items:center; gap:6px; font-size:0.82em; cursor:pointer;">
            <input type="checkbox" id="forge-short-names" ${data.useShortNames ? "checked" : ""}>
            <span>Use Compound Short Names (e.g. <em>Mastercraft Sunstrike</em>)</span>
          </label>

          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:0.82em;">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
              <input type="checkbox" id="forge-high-power-mods" ${data.allowHighPowerMods ? "checked" : ""}>
              <span>Roll High-Power D200 Combat Mod (Conversion / % DR / Pen / Fort / Leech)</span>
            </label>
            <input type="number" id="forge-high-power-chance" value="${data.highPowerModChance}" min="1" max="100" title="Chance %" style="width:56px; text-align:center;">
          </div>

          <button type="button" id="forge-gen-btn" class="aeris-btn-primary">
            ⚡ Forge Procedural ${data.activeTab === "weapons" ? "Weapon" : data.activeTab === "armor" ? "Armor / Shield" : "Ammunition Stack"}
          </button>
        </div>

        <div class="aeris-col aeris-panel" style="flex:1.05;">
          <div class="aeris-section-title">Inspection Window</div>
          <div class="aeris-inspect-box">
            ${data.generated ? `
              <img src="${data.generated.img}" width="48" height="48" style="border-radius:6px; border:1px solid var(--aeris-accent);" />
              <strong style="font-size:0.98em; color:var(--aeris-accent-strong);">${data.generated.name}</strong>
              <div class="aeris-card" style="font-size:0.8em; text-align:left; width:100%; line-height:1.5;">
                ${data.generated.system?.armor ? `
                  <div><strong>Armor AC:</strong> +${data.generated.system.armor.value} &nbsp;|&nbsp; <strong>ACP:</strong> ${data.generated.system.armor.acp}</div>
                  <div><strong>Max Dex:</strong> +${data.generated.system.armor.dex ?? "∞"} &nbsp;|&nbsp; <strong>Spell Failure:</strong> ${data.generated.system.armor.spellFailure ?? 0}%</div>
                ` : `
                  <div><strong>Damage:</strong> ${genFirstAction?.damage?.parts?.map(p => p.formula).join(" + ") || "N/A"}</div>
                  <div><strong>Crit Threat:</strong> ${genFirstAction?.ability?.critRange ?? genFirstAction?.critRange ?? 191}+ (×${genFirstAction?.ability?.critMult ?? genFirstAction?.critMult ?? 2})</div>
                `}
                <div><strong>Hardness:</strong> ${data.generated.system.hardness ?? 0} &nbsp;|&nbsp; <strong>HP:</strong> ${data.generated.system.hp?.max ?? data.generated.system.hp?.base ?? data.generated.system.hp?.value ?? 0}</div>
                <div><strong>Weight:</strong> ${data.generated.system.weight?.value ?? 0} lbs &nbsp;|&nbsp; <strong>Qty:</strong> ${data.generated.system.quantity ?? 1}</div>
                <div><strong>Enhancement:</strong> +${data.generated.system.enh || 0}</div>
              </div>

              <div class="aeris-callout" style="font-size:0.75em; text-align:left; width:100%;">
                <strong style="display:block; margin-bottom:4px; color:var(--aeris-accent);">Roll Variance Log</strong>
                ${data.rollLogHtml}
              </div>

              <div class="forge-drag-card aeris-drag-chip" draggable="true" style="padding:6px 14px; font-size:0.85em;">📦 Drag to Actor Sheet</div>
            ` : '<div class="aeris-empty-state">Select a base blueprint and click Forge to inspect and drag the result onto a character sheet.</div>'}
          </div>
        </div>
      </div>
    `;

    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    wrapper.innerHTML = `
      <nav class="forge-category-tabs aeris-tab-bar">
        <button type="button" class="forge-tab-nav aeris-tab-btn ${data.activeTab === "weapons" ? "active" : ""}" data-tab="weapons">⚔️ Weapons</button>
        <button type="button" class="forge-tab-nav aeris-tab-btn ${data.activeTab === "armor" ? "active" : ""}" data-tab="armor">🛡️ Armor & Shields</button>
        <button type="button" class="forge-tab-nav aeris-tab-btn ${data.activeTab === "ammo" ? "active" : ""}" data-tab="ammo">🏹 Ammunition</button>
        <button type="button" class="forge-tab-nav aeris-tab-btn ${data.activeTab === "batch" ? "active" : ""}" data-tab="batch">📦 Batch Loot Hoard</button>
        <button type="button" id="forge-refresh-cache-btn" class="aeris-icon-btn" title="Refresh Compendium Cache">
          <i class="fas fa-sync-alt"></i>
        </button>
        ${data.isGM ? `
          <button type="button" id="forge-gm-packs-btn" class="aeris-icon-btn" title="Configure Source Compendiums">
            <i class="fas fa-cog"></i>
          </button>
        ` : ""}
      </nav>

      ${data.activeTab === "batch" ? batchTabHtml : standardTabHtml}
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    this._pendingScrollTop = content.querySelector("#forge-blueprint-list")?.scrollTop ?? 0;
    content.replaceChildren(result);
  }

  _openGmPackConfigDialog() {
    const savedMap = game.settings.get(MODULE_ID, "forgeCompendiums") || {};
    const activePacks = new Set(savedMap[this.activeTab] || []);
    const allItemPacks = game.packs.filter(p => p.documentName === "Item");

    const tabLabels = {
      weapons: "⚔️ Weapons",
      armor: "🛡️ Armor & Shields",
      ammo: "🏹 Ammunition",
      batch: "📦 Batch Loot Hoard"
    };

    const nonEquipRegex = /(class|spell|feat|buff|race|racial|template|skill|monster-abil|companion|mythic)/i;
    const primaryPacks = allItemPacks.filter(p => !nonEquipRegex.test(`${p.collection} ${p.metadata.label}`));
    const otherPacks = allItemPacks.filter(p => nonEquipRegex.test(`${p.collection} ${p.metadata.label}`));

    const renderPackCb = (p) => `
      <label class="aeris-pack-item" title="${p.metadata.label} (${p.collection})">
        <input type="checkbox" class="gm-forge-pack-cb" value="${p.collection}" ${activePacks.has(p.collection) ? "checked" : ""}>
        <span>${p.metadata.label} <code>(${p.collection})</code></span>
      </label>
    `;

    new DialogV2({
      window: { title: `⚙️ Source Packs — ${tabLabels[this.activeTab] || this.activeTab}`, icon: "fas fa-cog", resizable: true },
      position: { width: 580, height: 520 },
      classes: ["aeris-gear-gen-app", "aeris-settings-dialog"],
      content: `
        <form class="aeris-dialog-form">
          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px;">Equipment & Gear Compendiums</div>
            <p style="font-size:0.82em; color:var(--aeris-text-muted); margin:0 0 8px 0;">Select compendium packs to aggregate blueprints for <strong>${tabLabels[this.activeTab]}</strong>:</p>
            <div class="aeris-pack-grid">
              ${primaryPacks.map(renderPackCb).join("")}
            </div>
          </div>
          ${otherPacks.length > 0 ? `
            <details class="aeris-details">
              <summary>Other / Non-Equipment Packs (${otherPacks.length})</summary>
              <div class="aeris-pack-grid" style="margin-top:8px;">
                ${otherPacks.map(renderPackCb).join("")}
              </div>
            </details>
          ` : ""}
        </form>
      `,
      buttons: [
        {
          action: "save",
          label: "Save Source Packs",
          default: true,
          callback: async (event, button, dialog) => {
            const selected = Array.from(dialog.element.querySelectorAll(".gm-forge-pack-cb:checked")).map(el => el.value);
            savedMap[this.activeTab] = selected;
            await game.settings.set(MODULE_ID, "forgeCompendiums", savedMap);
            CompendiumCache.invalidate();
            ui.notifications.info(`Updated compendium sources for ${tabLabels[this.activeTab]}!`);
            this.selectedBaseItem = null;
            this.render();
          }
        }
      ]
    }).render({ force: true });
  }

  _onRender() {
    const root = this.element;
    if (!root) return;

    root.querySelector("#forge-refresh-cache-btn")?.addEventListener("click", () => {
      CompendiumCache.invalidate();
      ui.notifications.info("Compendium cache refreshed.");
      this.render();
    });

    root.querySelector("#forge-gm-packs-btn")?.addEventListener("click", () => {
      this._openGmPackConfigDialog();
    });

    root.querySelectorAll(".forge-tab-nav").forEach(btn => {
      btn.addEventListener("click", async e => {
        const targetTab = e.currentTarget.dataset.tab;
        if (this.activeTab !== targetTab) {
          this.activeTab = targetTab;
          this.selectedBaseItem = null;
          this.selectedProperties.clear();
          await this._savePersistentSettings(true);
          this.render();
        }
      });
    });

    root.querySelectorAll(".forge-var-slider").forEach(slider => {
      slider.addEventListener("input", e => {
        const cat = e.target.dataset.cat;
        const isMin = e.target.classList.contains("forge-var-min");
        let val = parseInt(e.target.value, 10);

        if (isMin) {
          if (val > this.variances[cat].max) { val = this.variances[cat].max; e.target.value = val; }
          this.variances[cat].min = val;
          const disp = root.querySelector(`#${cat}-min-disp`);
          if (disp) disp.textContent = `${val > 0 ? "+" : ""}${val}%`;
        } else {
          if (val < this.variances[cat].min) { val = this.variances[cat].min; e.target.value = val; }
          this.variances[cat].max = val;
          const disp = root.querySelector(`#${cat}-max-disp`);
          if (disp) disp.textContent = `${val > 0 ? "+" : ""}${val}%`;
        }
        this._savePersistentSettings(false);
      });
    });

    if (this.activeTab !== "batch") {
      this._renderBlueprintList(root);
      const listEl = root.querySelector("#forge-blueprint-list");
      if (listEl && this._pendingScrollTop > 0) {
        listEl.scrollTop = this._pendingScrollTop;
      }
      this._pendingScrollTop = 0;
    }

    root.querySelector("#forge-item-search")?.addEventListener("input", e => {
      this.searchTerm = e.target.value;
      this._renderBlueprintList(root);
    });

    root.querySelector("#forge-blueprint-list")?.addEventListener("click", async e => {
      const row = e.target.closest(".gear-row");
      if (!row) return;
      const id = row.dataset.id;
      const packKey = row.dataset.pack;
      const doc = await CompendiumCache.getDocument(packKey, id);
      if (doc) {
        this.selectedBaseItem = doc;
        this.selectedProperties.clear();
        this.render();
      }
    });

    root.querySelectorAll(".forge-prop-checkbox").forEach(cb => {
      cb.addEventListener("change", async e => {
        if (e.target.checked) this.selectedProperties.add(e.target.value);
        else this.selectedProperties.delete(e.target.value);
        await this._savePersistentSettings();
      });
    });

    // Discrete Wealth & Batch Listeners
    root.querySelector("#batch-custom-gold")?.addEventListener("change", async e => {
      this.batchConfig.customGoldAmount = Math.max(0, parseInt(e.target.value, 10) || 0);
      await this._savePersistentSettings();
    });
    root.querySelector("#batch-custom-gems")?.addEventListener("change", async e => {
      this.batchConfig.customGemsAmount = Math.max(0, parseInt(e.target.value, 10) || 0);
      await this._savePersistentSettings();
    });
    root.querySelector("#batch-custom-art")?.addEventListener("change", async e => {
      this.batchConfig.customArtAmount = Math.max(0, parseInt(e.target.value, 10) || 0);
      await this._savePersistentSettings();
    });
    root.querySelector("#batch-catalysts-count")?.addEventListener("change", async e => {
      this.batchConfig.catalystsCount = Math.max(0, parseInt(e.target.value, 10) || 0);
      await this._savePersistentSettings();
    });
    root.querySelector("#batch-custom-total-gp")?.addEventListener("change", async e => {
      this.batchConfig.customTotalBudget = Math.max(0, parseInt(e.target.value, 10) || 0);
      await this._savePersistentSettings();
    });
    root.querySelector("#batch-custom-max-item-gp")?.addEventListener("change", async e => {
      this.batchConfig.customMaxItemPrice = Math.max(0, parseInt(e.target.value, 10) || 0);
      await this._savePersistentSettings();
    });
    root.querySelector("#batch-preset")?.addEventListener("change", async e => {
      this.batchConfig.preset = e.target.value;
      await this._savePersistentSettings();
      this.render();
    });
    root.querySelector("#batch-budget-mode")?.addEventListener("change", async e => {
      this.batchConfig.budgetMode = e.target.value;
      await this._savePersistentSettings();
      this.render();
    });
    root.querySelector("#batch-alloc-mode")?.addEventListener("change", async e => {
      this.batchConfig.allocationMode = e.target.value;
      await this._savePersistentSettings();
      this.render();
    });
    root.querySelector("#batch-party-size")?.addEventListener("change", async e => {
      this.batchConfig.partySize = Math.max(1, parseInt(e.target.value, 10) || 4);
      await this._savePersistentSettings();
      this.render();
    });
    root.querySelector("#batch-random-count")?.addEventListener("change", async e => {
      this.batchConfig.randomTotalCount = Math.max(1, parseInt(e.target.value, 10) || 5);
      await this._savePersistentSettings();
      this.render();
    });
    root.querySelector("#batch-level")?.addEventListener("change", async e => {
      this.batchConfig.level = parseInt(e.target.value, 10);
      await this._savePersistentSettings();
      this.render();
    });

    root.querySelectorAll(".batch-quota-val").forEach(el => {
      el.addEventListener("change", async e => {
        const cat = e.target.dataset.cat;
        this.batchConfig.quotas[cat] = Math.max(0, parseInt(e.target.value, 10) || 0);
        await this._savePersistentSettings();
        this.render();
      });
    });

    root.querySelectorAll(".batch-quota-enable").forEach(el => {
      el.addEventListener("change", async e => {
        const cat = e.target.dataset.cat;
        this.batchConfig.quotas[cat] = e.target.checked ? 1 : 0;
        await this._savePersistentSettings();
      });
    });

    root.querySelectorAll(".batch-cat-gp-val").forEach(el => {
      el.addEventListener("change", async e => {
        const cat = e.target.dataset.cat;
        this.batchConfig.categoryMaxGp[cat] = Math.max(0, parseInt(e.target.value, 10) || 0);
        await this._savePersistentSettings();
      });
    });

    root.querySelectorAll(".batch-cat-budget-val").forEach(el => {
      el.addEventListener("change", async e => {
        const cat = e.target.dataset.cat;
        this.batchConfig.categoryBudgetGp = this.batchConfig.categoryBudgetGp || {};
        this.batchConfig.categoryBudgetGp[cat] = Math.max(0, parseInt(e.target.value, 10) || 0);
        await this._savePersistentSettings();
      });
    });

    root.querySelectorAll(".batch-wondrous-slot-cb").forEach(el => {
      el.addEventListener("change", async e => {
        this.batchConfig.wondrousSlots[e.target.dataset.slot] = e.target.checked;
        await this._savePersistentSettings();
      });
    });

    root.querySelectorAll(".batch-wpn-group-cb").forEach(el => {
      el.addEventListener("change", async e => {
        this.batchConfig.weaponGroups[e.target.dataset.group] = e.target.checked;
        await this._savePersistentSettings();
      });
    });

    root.querySelector("#forge-random-prop")?.addEventListener("click", () => {
      const baseProps = this.activeTab === "armor" ? ARMOR_ENCHANTMENTS : WEAPON_ENCHANTMENTS;
      const customProps = game.settings.get(MODULE_ID, "customProperties") || {};

      let validProps = Object.entries({ ...baseProps, ...customProps });
      if (this.activeTab === "weapons" && this.selectedBaseItem) {
        const wpn = this.selectedBaseItem.system;
        const isRanged = wpn?.weaponSubtype === "ranged" || wpn?.properties?.thr;
        const isMelee = wpn?.weaponSubtype !== "ranged" || wpn?.properties?.thr;
        validProps = validProps.filter(([, v]) => {
          if (v.allowed === "melee" && !isMelee) return false;
          if (v.allowed === "ranged" && !isRanged) return false;
          return true;
        });
      } else if (this.activeTab === "ammo") {
        validProps = validProps.filter(([, v]) => v.allowed !== "melee");
      }

      if (validProps.length === 0) return;
      const randomProp = validProps[Math.floor(Math.random() * validProps.length)];
      this.selectedProperties.clear();
      this.selectedProperties.add(randomProp[0]);
      this.render();
    });

    root.querySelector("#forge-new-custom-prop")?.addEventListener("click", () => {
      new DialogV2({
        window: { title: "Deep Magic Property & Recipe Customizer", icon: "fas fa-sparkles", resizable: true },
        position: { width: 540, height: "auto" },
        content: `
          <form style="font-size:0.85em; max-height:480px; overflow-y:auto; padding:4px;">
            <div style="font-weight:bold; border-bottom:1px solid #ccc; margin-bottom:4px;">Core Identity & Tier</div>
            <div class="form-group"><label>Property Name</label><input type="text" id="cp-name" placeholder="e.g. Stormcaller, Aegis of Titans" required></div>
            <div style="display:flex; gap:6px;">
              <div class="form-group" style="flex:1;"><label>Enhancement Cost (+)</label><input type="number" id="cp-cost" value="1" min="0"></div>
              <div class="form-group" style="flex:1;"><label>Allowed Category</label>
                <select id="cp-allowed"><option value="both">All Weapons / Ammo</option><option value="melee">Melee Only</option><option value="ranged">Ranged Only</option><option value="armor">Armor / Shield</option></select>
              </div>
            </div>

            <div style="font-weight:bold; border-bottom:1px solid #ccc; margin:6px 0 4px 0;">Magical Catalyst & Crafting Recipe</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
              <div><label>Catalyst Name:</label><input type="text" id="cp-cat-name" placeholder="e.g. Tempest Agate"></div>
              <div><label>Catalyst Regex Pattern:</label><input type="text" id="cp-cat-pat" placeholder="e.g. tempest.*agate|storm.*gem"></div>
            </div>

            <div style="font-weight:bold; border-bottom:1px solid #ccc; margin:6px 0 4px 0;">Extra Damage & Elemental Infusion</div>
            <div style="display:flex; gap:6px; align-items:center;">
              <label style="flex:1;"><input type="checkbox" id="cp-isDice" checked> Adds Scaled Dice</label>
              <div style="flex:1;"><input type="number" id="cp-numDice" value="1" min="1" placeholder="Num Dice"></div>
              <div style="flex:1.5;"><input type="text" id="cp-type" placeholder="Damage Type (e.g. electric)"></div>
            </div>

            <div style="font-weight:bold; border-bottom:1px solid #ccc; margin:6px 0 4px 0;">Combat & Precision Modifiers</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
              <div><label>Crit Window Shift (-5 for +5 threat):</label><input type="number" id="cp-crit-range" value="0"></div>
              <div><label>Crit Multiplier Delta (+1):</label><input type="number" id="cp-crit-mult" value="0"></div>
            </div>

            <div style="font-weight:bold; border-bottom:1px solid #ccc; margin:6px 0 4px 0;">Item Stats & Physics Alterations</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:6px;">
              <div><label>Weight Multiplier:</label><input type="number" id="cp-weight-mult" value="1.0" step="0.1"></div>
              <div><label>Hardness Mod (+):</label><input type="number" id="cp-hard-mod" value="0"></div>
              <div><label>HP Multiplier:</label><input type="number" id="cp-hp-mult" value="1.0" step="0.1"></div>
            </div>

            <div style="font-weight:bold; border-bottom:1px solid #ccc; margin:6px 0 4px 0;">Armor & Shield Profile Modifiers</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
              <div><label>Armor AC Mod (+):</label><input type="number" id="cp-ac-mod" value="0"></div>
              <div><label>ACP Bonus (+ relieved):</label><input type="number" id="cp-acp-bonus" value="0"></div>
              <div><label>Max Dex Bonus (+):</label><input type="number" id="cp-dex-bonus" value="0"></div>
              <div><label>ASF Reduction (-%):</label><input type="number" id="cp-asf-bonus" value="0"></div>
            </div>

            <div style="font-weight:bold; border-bottom:1px solid #ccc; margin:6px 0 4px 0;">Passive Stat Changes (system.changes)</div>
            <div style="display:flex; gap:4px;">
              <input type="text" id="cp-change-target" placeholder="Target (e.g. skill.ste, spellResist)" style="flex:1.2;">
              <input type="text" id="cp-change-formula" placeholder="Formula (e.g. 50, 130)" style="flex:0.8;">
              <select id="cp-change-type" style="flex:1;"><option value="competence">Competence</option><option value="enhancement">Enhancement</option><option value="resistance">Resistance</option><option value="untyped">Untyped</option></select>
            </div>

            <div style="font-weight:bold; border-bottom:1px solid #ccc; margin:6px 0 4px 0;">Description & Lore Note</div>
            <textarea id="cp-note" rows="2" placeholder="Full descriptive note..."></textarea>
          </form>
        `,
        buttons: [
          {
            action: "save",
            label: "Save Custom Property to World",
            default: true,
            callback: async (event, button, dialog) => {
              const el = dialog.element;
              const val = (sel) => el.querySelector(sel)?.value?.trim() || "";
              const name = val("#cp-name");
              if (!name) return ui.notifications.error("Property name is required!");

              const catName = val("#cp-cat-name") || `${name} Catalyst`;
              const catPatStr = val("#cp-cat-pat") || name.toLowerCase();

              const newProp = {
                baseName: name,
                title: name,
                cost: parseInt(val("#cp-cost"), 10) || 0,
                allowed: val("#cp-allowed") || "both",
                catalystName: catName,
                catalystPattern: catPatStr,
                isDice: Boolean(el.querySelector("#cp-isDice")?.checked),
                numDice: parseInt(val("#cp-numDice"), 10) || 1,
                type: val("#cp-type") || "untyped",
                critRangeShift: parseInt(val("#cp-crit-range"), 10) || 0,
                critMultShift: parseInt(val("#cp-crit-mult"), 10) || 0,
                weightMult: parseFloat(val("#cp-weight-mult")) || 1.0,
                hardnessMod: parseInt(val("#cp-hard-mod"), 10) || 0,
                hpMult: parseFloat(val("#cp-hp-mult")) || 1.0,
                acMod: parseInt(val("#cp-ac-mod"), 10) || 0,
                acpBonus: parseInt(val("#cp-acp-bonus"), 10) || 0,
                dexBonus: parseInt(val("#cp-dex-bonus"), 10) || 0,
                asfBonus: parseInt(val("#cp-asf-bonus"), 10) || 0,
                changeTarget: val("#cp-change-target"),
                changeFormula: val("#cp-change-formula"),
                changeType: val("#cp-change-type") || "competence",
                note: val("#cp-note")
              };

              const safeId = name.toLowerCase().replace(/[^a-z0-9]/g, "_");
              const currentSettings = game.settings.get(MODULE_ID, "customProperties") || {};
              currentSettings[safeId] = newProp;
              await game.settings.set(MODULE_ID, "customProperties", currentSettings);
              ui.notifications.info(`Custom Property '${name}' saved and ready to roll!`);
              this.selectedProperties.add(safeId);
              this.render();
            }
          }
        ]
      }).render({ force: true });
    });

    root.querySelector("#batch-export-actor-btn")?.addEventListener("click", () => {
      if (this.batchResults.length === 0) return ui.notifications.warn("No hoard generated yet!");

      const actors = game.actors.contents.filter(a => a.isOwner);
      if (actors.length === 0) return ui.notifications.error("No valid destination actor found.");

      const options = actors.map(a => `<option value="${a.id}">${a.name}</option>`).join("");

      new DialogV2({
        window: { title: "Deposit Hoard into Actor", icon: "fas fa-box-open" },
        content: `
          <form>
            <div class="form-group">
              <label>Target Actor / Sheet</label>
              <select id="export-actor-id">${options}</select>
            </div>
          </form>
        `,
        buttons: [
          {
            action: "export",
            label: "Deposit All (Packed in Chest)",
            default: true,
            callback: async (event, button, dialog) => {
              const actorId = dialog.element.querySelector("#export-actor-id")?.value;
              const targetActor = game.actors.get(actorId);
              if (!targetActor) return;

              const containerData = this.batchResults.find(i => i.type === "container");
              const nonContainerItems = this.batchResults.filter(i => i.type !== "container");

              if (containerData) {
                const [createdChest] = await targetActor.createEmbeddedDocuments("Item", [containerData]);
                if (createdChest && nonContainerItems.length > 0) {
                  if (typeof createdChest.createContainerContent === "function") {
                    await createdChest.createContainerContent(nonContainerItems);
                  } else {
                    const packed = nonContainerItems.map(it => {
                      it.system = it.system || {};
                      it.system.containerId = createdChest.id;
                      return it;
                    });
                    await targetActor.createEmbeddedDocuments("Item", packed);
                  }
                }
              } else {
                await targetActor.createEmbeddedDocuments("Item", this.batchResults);
              }

              ui.notifications.info(`Successfully deposited treasure chest with ${nonContainerItems.length} items into ${targetActor.name}!`);
            }
          }
        ]
      }).render({ force: true });
    });

    // ─── BATCH HOARD GENERATOR ───
    root.querySelector("#forge-batch-btn")?.addEventListener("click", async () => {
      this.batchConfig.level = parseInt(root.querySelector("#batch-level")?.value, 10) || 1;
      this.batchConfig.partySize = Math.max(1, parseInt(root.querySelector("#batch-party-size")?.value, 10) || 4);
      this.batchConfig.budgetMode = root.querySelector("#batch-budget-mode")?.value || "curve";
      this.batchConfig.includeGold = Boolean(root.querySelector("#batch-inc-gold")?.checked);
      this.batchConfig.includeGems = Boolean(root.querySelector("#batch-inc-gems")?.checked);
      this.batchConfig.includeArt = Boolean(root.querySelector("#batch-inc-art")?.checked);
      this.batchConfig.includeCatalysts = Boolean(root.querySelector("#batch-inc-catalysts")?.checked);
      this.batchConfig.allowCursed = Boolean(root.querySelector("#batch-allow-cursed")?.checked);

      await this._savePersistentSettings();

      const tierConfig = LEVEL_LOOT_TIERS[this.batchConfig.level] || LEVEL_LOOT_TIERS[1];
      const partyFactor = this.batchConfig.partySize / 4;
      const globalMaxPrice = this.batchConfig.budgetMode === "custom" ? this.batchConfig.customMaxItemPrice : tierConfig.maxItemPrice;
      const totalHoardBudget = this.batchConfig.budgetMode === "custom" ? this.batchConfig.customTotalBudget : Math.round(tierConfig.goldBase * partyFactor);
      const activePreset = THEMATIC_PRESETS[this.batchConfig.preset] || THEMATIC_PRESETS.none;

      this.batchResults = [];
      this.batchCoins = { pp: 0, gp: 0, sp: 0, cp: 0 };
      ui.notifications.info(`Generating Calibrated Hoard (${activePreset.label}, CR ${this.batchConfig.level})...`);

      const coinBudget = this.batchConfig.customGoldAmount > 0 ? this.batchConfig.customGoldAmount : Math.round(totalHoardBudget * 0.4);
      if (this.batchConfig.includeGold) {
        const calculatedChestGold = Math.round(coinBudget * (0.85 + Math.random() * 0.3));
        const pp = Math.floor((calculatedChestGold * 0.1) / 10);
        const gp = Math.floor(calculatedChestGold * 0.7);
        const sp = Math.floor((calculatedChestGold * 0.15) * 10);
        const cp = Math.floor((calculatedChestGold * 0.05) * 100);

        this.batchCoins = { pp, gp, sp, cp };

        this.batchResults.push({
          name: `Hoard Treasure Chest (CR ${this.batchConfig.level})`,
          type: "container",
          img: "icons/containers/chest/chest-worn-oak-tan.webp",
          system: {
            description: { value: `<p><strong>Encounter Treasure Chest (${activePreset.label}, CR ${this.batchConfig.level}):</strong> Calibrated for a party of ${this.batchConfig.partySize}.</p>` },
            quantity: 1,
            price: calculatedChestGold,
            currency: { pp, gp, sp, cp },
            weight: { value: Math.max(1, Math.round((pp + gp + sp + cp) / 50)) },
            unidentified: { name: "Heavy Wooden Chest", price: 5 }
          },
          flags: { [MODULE_ID]: { is10xScaled: true, disable10xSheet: true, disable10xCard: true } }
        });
      }

      const gemBudget = this.batchConfig.customGemsAmount > 0 ? this.batchConfig.customGemsAmount : Math.round(totalHoardBudget * 0.2);
      if (this.batchConfig.includeGems && gemBudget > 10) {
        const gemCount = Math.max(1, Math.floor(gemBudget / 100));
        for (let g = 0; g < gemCount; g++) {
          let pool = GEMSTONE_DATA.filter(gm => gm.basePrice <= globalMaxPrice);
          if (activePreset.gemBias?.length > 0) {
            const biased = pool.filter(gm => activePreset.gemBias.includes(gm.name));
            if (biased.length > 0 && Math.random() < 0.6) pool = biased;
          }
          if (pool.length === 0) pool = GEMSTONE_DATA;
          const chosenGem = pool[Math.floor(Math.random() * pool.length)];

          this.batchResults.push({
            name: `${chosenGem.name}`,
            type: "loot",
            img: chosenGem.img,
            system: {
              subType: "tradeGoods",
              quantity: 1,
              price: chosenGem.basePrice,
              weight: { value: chosenGem.weight || 0.1 },
              identified: false,
              unidentified: { name: "Rough Gemstone", price: Math.round(chosenGem.basePrice * 0.8) },
              description: { value: `<p>A sparkling gemstone appraised at approximately ${chosenGem.basePrice} gp.</p>` }
            },
            flags: { [MODULE_ID]: { is10xScaled: true, disable10xSheet: true, disable10xCard: true } }
          });
        }
      }

      const artBudget = this.batchConfig.customArtAmount > 0 ? this.batchConfig.customArtAmount : Math.round(totalHoardBudget * 0.2);
      if (this.batchConfig.includeArt && artBudget > 20) {
        const artCount = Math.max(1, Math.floor(artBudget / 250));
        for (let a = 0; a < artCount; a++) {
          let pool = ART_OBJECTS_DATA.filter(ao => ao.basePrice <= globalMaxPrice);
          if (activePreset.artBias?.length > 0) {
            const biased = pool.filter(ao => activePreset.artBias.includes(ao.name));
            if (biased.length > 0 && Math.random() < 0.6) pool = biased;
          }
          if (pool.length === 0) pool = ART_OBJECTS_DATA;
          const chosenArt = pool[Math.floor(Math.random() * pool.length)];

          this.batchResults.push({
            name: `${chosenArt.name}`,
            type: "loot",
            img: chosenArt.img,
            system: {
              subType: "tradeGoods",
              quantity: 1,
              price: chosenArt.basePrice,
              weight: { value: chosenArt.weight || 1.5 },
              identified: false,
              unidentified: { name: "Ornate Art Object", price: Math.round(chosenArt.basePrice * 0.75) },
              description: { value: `<p>A masterfully crafted art piece appraised at approximately ${chosenArt.basePrice} gp.</p>` }
            },
            flags: { [MODULE_ID]: { is10xScaled: true, disable10xSheet: true, disable10xCard: true } }
          });
        }
      }

      if (this.batchConfig.includeCatalysts && this.batchConfig.catalystsCount > 0) {
        for (let c = 0; c < this.batchConfig.catalystsCount; c++) {
          const chosenCatalyst = ALL_MAGICAL_CATALYSTS[Math.floor(Math.random() * ALL_MAGICAL_CATALYSTS.length)];
          this.batchResults.push({
            name: `${chosenCatalyst.name}`,
            type: "loot",
            img: chosenCatalyst.img,
            system: {
              subType: "tradeGoods",
              quantity: chosenCatalyst.name === "Arcane Residue" ? 4 : 1,
              price: chosenCatalyst.price,
              weight: { value: chosenCatalyst.weight || 0.1 },
              identified: true,
              description: { value: `<p>A valuable magical catalyst used in artisan enchanting and runecarving.</p>` }
            },
            flags: { [MODULE_ID]: { is10xScaled: true, disable10xSheet: true, disable10xCard: true } }
          });
        }
      }

      let fullIndexedPool = await this._loadCompendiumItemsForActiveTab("batch");
      if (!this.batchConfig.allowCursed) {
        fullIndexedPool = fullIndexedPool.filter(i => i.system?.cursed !== true && !i.name.toLowerCase().includes("cursed"));
      }

      const matchItemCategory = (item, catKey) => {
        const type = item.type;
        const subType = (item.system?.subType || item.system?.weaponSubtype || "").toLowerCase();
        const eqType = (item.system?.equipmentType || "").toLowerCase();
        const slot = (item.system?.slot || "").toLowerCase();
        const wpnGroup = toArray(item.system?.weaponGroups).map(g => String(g));
        const baseTypes = toArray(item.system?.baseTypes).map(b => String(b));

        const isUnique = baseTypes.length > 0 && !baseTypes.includes(item.name);
        if (catKey === "uniques") return isUnique && (type === "weapon" || type === "armor" || type === "equipment");
        if (isUnique) return false;

        if (catKey === "weapons") {
          if (type !== "weapon" || subType === "ammo") return false;
          const g = this.batchConfig.weaponGroups;
          if (g.bladesHeavy && (wpnGroup.includes("bladesHeavy") || /\b(greatsword|bastard sword|longsword|scimitar|falchion)\b/i.test(item.name))) return true;
          if (g.bladesLight && (wpnGroup.includes("bladesLight") || /\b(dagger|shortsword|kukri|rapier)\b/i.test(item.name))) return true;
          if (g.axes && (wpnGroup.includes("axes") || /\b(axe|greataxe|handaxe|battleaxe|hatchet)\b/i.test(item.name))) return true;
          if (g.bows && (wpnGroup.includes("bows") || /\b(shortbow|longbow|composite)\b/i.test(item.name))) return true;
          if (g.crossbows && (wpnGroup.includes("crossbows") || /\b(crossbow|arbalest)\b/i.test(item.name))) return true;
          if (g.spears && (wpnGroup.includes("spears") || /\b(spear|lance|trident|javelin)\b/i.test(item.name))) return true;
          if (g.polearms && (wpnGroup.includes("polearms") || /\b(halberd|glaive|guisarme|ranseur)\b/i.test(item.name))) return true;
          if (g.hammers && (wpnGroup.includes("hammers") || wpnGroup.includes("flails") || /\b(hammer|warhammer|mace|flail|club)\b/i.test(item.name))) return true;
          if (g.thrown && (wpnGroup.includes("thrown") || item.system?.properties?.thr)) return true;
          if (g.firearms && (wpnGroup.includes("firearms") || /\b(pistol|musket|rifle|culverin)\b/i.test(item.name))) return true;
          return true;
        }

        if (catKey === "armor") {
          if (type !== "armor" && type !== "shield" && !["armor", "shield"].includes(eqType) && !["armor", "shield"].includes(subType)) return false;
          const a = this.batchConfig.armorClasses;
          if (a.light && subType === "light") return true;
          if (a.medium && subType === "medium") return true;
          if (a.heavy && subType === "heavy") return true;
          if (a.shields && (type === "shield" || subType === "shield" || slot === "shield")) return true;
          return true;
        }

        if (catKey === "ammo") return type === "ammo" || subType === "ammo";
        if (catKey === "rings") return subType === "ring" || slot === "ring" || /\bring\b/i.test(item.name);
        if (catKey === "potions") return subType === "potion" || /\b(potion|elixir|oil)\b/i.test(item.name);
        if (catKey === "scrolls") return subType === "scroll" || /\bscroll\b/i.test(item.name);
        if (catKey === "wands") return subType === "wand" || /\bwand\b/i.test(item.name);
        if (catKey === "staves") return subType === "staff" || /\bstaff\b/i.test(item.name);
        if (catKey === "rods") return subType === "rod" || /\brod\b/i.test(item.name);

        if (catKey === "wondrous") {
          const isExplicitWondrous = subType === "wondrous" || eqType === "wondrous" || ["head", "headband", "eyes", "shoulders", "neck", "chest", "body", "belt", "wrists", "hands", "feet", "slotless"].includes(slot);
          if (!isExplicitWondrous) return false;
          const activeSlot = slot || "slotless";
          return this.batchConfig.wondrousSlots[activeSlot] === true;
        }

        return false;
      };

      const itemsToRoll = [];
      if (this.batchConfig.allocationMode === "quota") {
        for (const [catKey, count] of Object.entries(this.batchConfig.quotas)) {
          for (let c = 0; c < count; c++) itemsToRoll.push(catKey);
        }
      } else {
        const eligibleCats = Object.keys(this.batchConfig.quotas).filter(k => this.batchConfig.quotas[k] > 0);
        const poolCats = eligibleCats.length > 0 ? eligibleCats : ["weapons", "armor", "wondrous", "potions"];
        for (let c = 0; c < this.batchConfig.randomTotalCount; c++) {
          itemsToRoll.push(poolCats[Math.floor(Math.random() * poolCats.length)]);
        }
      }

      const customProps = game.settings.get(MODULE_ID, "customProperties") || {};
      const allWeaponProps = { ...WEAPON_ENCHANTMENTS, ...customProps };
      const allArmorProps = { ...ARMOR_ENCHANTMENTS, ...customProps };

      for (const catKey of itemsToRoll) {
        const catPriceCap = this.batchConfig.categoryMaxGp[catKey] > 0 ? this.batchConfig.categoryMaxGp[catKey] : globalMaxPrice;

        const categoryPool = fullIndexedPool.filter(item => {
          if (!matchItemCategory(item, catKey)) return false;
          const price = getItemPrice(item);
          return price <= catPriceCap;
        });
        if (categoryPool.length === 0) continue;

        const pickedIndexItem = categoryPool[Math.floor(Math.random() * categoryPool.length)];
        const baseDoc = await CompendiumCache.getDocument(pickedIndexItem._packCollection, pickedIndexItem._id);
        if (!baseDoc) continue;

        const newItemData = baseDoc.toObject();
        const isProceduralWeapon = catKey === "weapons";
        const isProceduralArmor = catKey === "armor";
        const isAmmo = catKey === "ammo";
        const isPristineItem = !isProceduralWeapon && !isProceduralArmor && !isAmmo;

        const mundaneBasePrice = getItemPrice(baseDoc);
        newItemData.system.identified = false;
        newItemData.system.unidentified = newItemData.system.unidentified || {};
        newItemData.system.unidentified.name = baseDoc.name || "Unknown Relic";
        newItemData.system.unidentified.price = { base: mundaneBasePrice, unit: "gp" };
        newItemData.system.unidentified.description = baseDoc.system?.description?.unidentified || `<p>An unidentified item of craftsmanship.</p>`;

        if (isPristineItem) {
          newItemData.flags = newItemData.flags || {};
          newItemData.flags[MODULE_ID] = { is10xScaled: true, disable10xSheet: true, disable10xCard: true };
          this.batchResults.push(newItemData);
          continue;
        }

        const tagsList = [];
        const identifiedTraits = [];

        let enhLevel = 0;
        if (this.batchConfig.magicMode === "mundane") enhLevel = 0;
        else if (this.batchConfig.magicMode === "custom") enhLevel = this.batchConfig.customEnhLevel;
        else if (Math.random() < tierConfig.propChance) enhLevel = Math.max(1, Math.floor(Math.random() * (tierConfig.maxEnh + 1)));

        let chosenMat = "base";
        if (Math.random() < tierConfig.matChance) {
          let matChoices = isProceduralArmor ? ["mithral", "adamantine", "darkwood", "dragonhide"] : ["adamantine", "coldiron", "silversheen", "mithral"];
          if (activePreset.materialBias?.length > 0) matChoices = activePreset.materialBias;
          chosenMat = matChoices[Math.floor(Math.random() * matChoices.length)];
        }
        const mat = SPECIAL_MATERIALS[chosenMat] || SPECIAL_MATERIALS.base;

        const propPool = isProceduralArmor ? allArmorProps : allWeaponProps;
        const pickedProps = new Set();
        if (enhLevel > 0 && Math.random() < tierConfig.propChance) {
          let propKeys = Object.keys(propPool);
          if (activePreset.propertyBias?.length > 0) {
            const biasedKeys = propKeys.filter(pk => activePreset.propertyBias.includes(pk));
            if (biasedKeys.length > 0 && Math.random() < 0.6) propKeys = biasedKeys;
          }
          pickedProps.add(propKeys[Math.floor(Math.random() * propKeys.length)]);
        }

        newItemData.flags = newItemData.flags || {};
        newItemData.flags[MODULE_ID] = {
          ...(newItemData.flags[MODULE_ID] || {}),
          disable10xCard: true,
          disable10xSheet: true,
          is10xScaled: true
        };
        if (enhLevel > 0 || pickedProps.size > 0 || mat.name !== "Base") newItemData.system.masterwork = true;
        if (isAmmo) newItemData.system.quantity = 20 + (Math.floor(Math.random() * 4) * 10);

        const rollStat = (label, category) => {
          const min = this.variances[category].min / 100;
          const max = this.variances[category].max / 100;
          const rollMult = 1.0 + (min + Math.random() * (max - min));
          const varianceRatio = (rollMult - 1.0) / 0.25;
          let tier = Math.ceil(varianceRatio * 4);
          if (tier === 0) tier = varianceRatio >= 0 ? 1 : -1;
          tier = Math.max(-4, Math.min(4, tier));
          const tierSign = tier > 0 ? `+${tier}` : `${tier}`;
          if (label) tagsList.push(`${label}: Tier ${tierSign}`);
          return { mult: rollMult, tier };
        };

        const tierPrefixes = { "-4": "Ruined", "-3": "Flawed", "-2": "Worn", "-1": "Serviceable", "1": "Tempered", "2": "Honed", "3": "Superior", "4": "Mastercraft" };
        const craftRoll = rollStat("Craft Quality", "physical");
        const prefix = tierPrefixes[craftRoll.tier];
        identifiedTraits.push(`<strong>Craftsmanship (${prefix}):</strong> Forged to ${prefix.toLowerCase()} standards.`);

        const apparentMat = mat.name !== "Base" && mat.name !== "Steel" ? `${mat.name} ` : "";
        newItemData.system.unidentified.name = `${apparentMat}${baseDoc.name}`.trim();

        const weightRoll = rollStat("Weight", "physical");
        const rawWeight = newItemData.system?.weight?.value ?? 0;
        const weightFactor = Math.max(0.1, 2.0 - weightRoll.mult);
        const calculatedWeight = Math.round((rawWeight * (mat.weightMult || 1.0) * weightFactor) * 100) / 100;
        if (newItemData.system?.weight) newItemData.system.weight.value = rawWeight === 0 ? 0 : calculatedWeight;

        const hardRoll = rollStat("Hardness", "durability");
        const hpRoll = rollStat("Hit Points", "durability");
        const rawSrc = baseDoc._source?.system || newItemData.system;
        const already10x = baseDoc.flags?.[MODULE_ID]?.is10xScaled === true;
        const rawHardVal = (typeof rawSrc.hardness === "object" ? rawSrc.hardness?.value : rawSrc.hardness) ?? 0;
        const rawHpVal = rawSrc.hp?.base ?? rawSrc.hp?.max ?? 0;
        const bHard = already10x ? rawHardVal : rawHardVal * 10;
        const bHp = already10x ? rawHpVal : rawHpVal * 10;
        newItemData.system.hardness = Math.max(0, Math.round((bHard + mat.hardnessMod) * hardRoll.mult));
        const fHp = Math.max(1, Math.round((bHp * mat.hpMult) * hpRoll.mult));
        newItemData.system.hp = { base: fHp, offset: 0 };

        if (mat.name !== "Base" && mat.name !== "Steel") {
          identifiedTraits.push(`<strong>Material (${mat.name}):</strong> Hardness ${newItemData.system.hardness}, HP ${newItemData.system.hp.max}. ${mat.desc || ""}`);
        }

        if (isProceduralArmor && (newItemData.system?.armor || newItemData.type === "armor" || newItemData.type === "shield")) {
          newItemData.system.armor = newItemData.system.armor || { value: 0, acp: 0, dex: null, spellFailure: 0 };
          const acRoll = rollStat("Armor AC", "physical");
          const acpRoll = rollStat("ACP", "physical");
          const asfRoll = rollStat("Spell Failure", "magic");

          const bAc = (newItemData.system.armor.value || 0) * 10;
          const bAcp = (newItemData.system.armor.acp || 0) * 10;
          const bAsf = newItemData.system.armor.spellFailure ?? 0;

          newItemData.system.armor.value = Math.round(bAc * acRoll.mult);
          let adjAcp = Math.round(bAcp * (2.0 - acpRoll.mult));
          if (mat.acpBonus) adjAcp = Math.min(0, adjAcp + mat.acpBonus);
          newItemData.system.armor.acp = adjAcp;

          let adjAsf = Math.round(bAsf * (2.0 - asfRoll.mult));
          if (mat.asfBonus) adjAsf = Math.max(0, adjAsf - mat.asfBonus);
          newItemData.system.armor.spellFailure = adjAsf;
          identifiedTraits.push(`<strong>Armor Profile:</strong> AC +${newItemData.system.armor.value}, ACP ${newItemData.system.armor.acp}, Spell Failure ${adjAsf}%.`);
        }

        const propPrefixes = [];
        const propSuffixes = [];
        const batchActions = getActionsList(newItemData.system?.actions);

        if (isProceduralWeapon && batchActions.length > 0) {
          const critRangeRoll = rollStat("Crit Threat", "precision");
          const critMultRoll = rollStat("Crit Mult", "precision");
          let isFirstAction = true;

          batchActions.forEach(action => {
            action.ability = action.ability || {};
            action.extraAttacks = [{ type: "custom", name: "10x Iteratives", countFormula: "max(0, floor((@attributes.bab.total - 10) / 50))", modifierFormula: "-50 * (@idx + 1)" }];

            let cBase = action.ability.critRange ?? action.critRange ?? 191;
            if (cBase <= 20) cBase = (cBase * 10) - 9;
            action.critRange = Math.min(199, Math.max(100, Math.round(cBase - ((critRangeRoll.mult - 1.0) * 40))));
            action.ability.critRange = action.critRange;

            let fMult = Number(action.ability.critMult ?? action.critMult ?? 2);
            if (critMultRoll.mult >= 1.20) fMult += 1;
            else if (critMultRoll.mult <= 0.80) fMult = Math.max(1, fMult - 1);
            action.critMult = fMult;
            action.ability.critMult = fMult;

            if (isFirstAction) identifiedTraits.push(`<strong>Precision:</strong> Crit range ${action.critRange}–200, multiplier ×${action.critMult}.`);

            for (const pKey of pickedProps) {
              const prop = propPool[pKey];
              if (!prop) continue;

              if (prop.critRangeShift) {
                action.critRange = Math.min(199, Math.max(100, action.critRange + prop.critRangeShift));
                action.ability.critRange = action.critRange;
              }
              if (prop.critMultShift) {
                action.critMult = Math.max(1, action.critMult + prop.critMultShift);
                action.ability.critMult = action.critMult;
              }

              if (prop.isDice) {
                const pRoll = rollStat(`${prop.baseName} Tier`, "magic");
                const numDice = prop.numDice || 1;
                const varianceRatio = (pRoll.mult - 1.0) / 0.25;
                const faces = Math.max(1, Math.round(60 + (varianceRatio * 20)));
                const titlePrefix = pRoll.mult > 1.15 ? `Supreme ${prop.baseName}` : pRoll.mult < 0.85 ? `Weak ${prop.baseName}` : prop.baseName;
                if (isFirstAction) propPrefixes.push(titlePrefix);

                action.damage = action.damage || { parts: [] };
                action.damage.parts = action.damage.parts || [];
                action.damage.parts.push({ formula: `${numDice}d${faces}`, type: { values: [prop.type], custom: "" } });
                if (isFirstAction) identifiedTraits.push(`<strong>${titlePrefix} Property:</strong> Infuses attacks with +${numDice}d${faces} ${prop.type} damage.`);
              } else {
                if (isFirstAction) {
                  tagsList.push(`Property: ${prop.title || prop.baseName}`);
                  if (prop.title?.startsWith("of ")) propSuffixes.push(prop.title);
                  else propPrefixes.push(prop.title || prop.baseName);
                  if (prop.note) identifiedTraits.push(`<strong>${prop.baseName}:</strong> ${prop.note}`);
                }
                if (prop.actionMod) prop.actionMod(action);
              }
            }
            isFirstAction = false;
          });
        }

        for (const pKey of pickedProps) {
          const prop = propPool[pKey];
          if (!prop) continue;

          if (prop.acMod && newItemData.system?.armor) newItemData.system.armor.value += prop.acMod;
          if (prop.acpBonus && newItemData.system?.armor) newItemData.system.armor.acp = Math.min(0, newItemData.system.armor.acp + prop.acpBonus);
          if (prop.dexBonus && newItemData.system?.armor) newItemData.system.armor.dex = (newItemData.system.armor.dex || 0) + prop.dexBonus;
          if (prop.asfBonus && newItemData.system?.armor) newItemData.system.armor.spellFailure = Math.max(0, (newItemData.system.armor.spellFailure || 0) - prop.asfBonus);
          if (prop.hardnessMod) newItemData.system.hardness = Math.max(0, (newItemData.system.hardness || 0) + prop.hardnessMod);
          if (prop.weightMult && newItemData.system?.weight) newItemData.system.weight.value = Math.max(0.1, Math.round(newItemData.system.weight.value * prop.weightMult * 100) / 100);

          if (prop.changeTarget && prop.changeFormula) {
            newItemData.system.changes = Array.isArray(newItemData.system.changes) ? newItemData.system.changes : [];
            newItemData.system.changes.push({
              formula: prop.changeFormula,
              target: prop.changeTarget,
              operator: "add",
              type: prop.changeType || "untyped",
              priority: 0
            });
            identifiedTraits.push(`<strong>${prop.baseName} Infusion:</strong> Grants +${prop.changeFormula} (${prop.changeType}) to ${prop.changeTarget}.`);
          }
        }

        let enhSuffix = "";
        if (enhLevel > 0) {
          const enhRoll = rollStat("Magic Enhancement", "magic");
          newItemData.system.enh = Math.max(1, Math.round((enhLevel * 10) * enhRoll.mult));
          if (newItemData.system.armor) newItemData.system.armor.enh = newItemData.system.enh;
          const titles = { 1: "of Flickering Might", 2: "of Resolute Force", 3: "of Striking Power", 4: "of Exalted Dominion", 5: "of Transcendent Power" };
          enhSuffix = ` ${titles[enhLevel] || ""}`;
          identifiedTraits.push(`<strong>Enhancement Bonus (+${newItemData.system.enh}):</strong> Provides +${newItemData.system.enh} to hit/damage/AC.`);
          newItemData.system.cl = Math.max(1, enhLevel * 3);
        }

        const matTitle = mat.name !== "Base" ? `${mat.name} ` : "";
        const pPre = propPrefixes.length ? `${propPrefixes.join(" ")} ` : "";
        const pSuf = propSuffixes.length ? ` ${propSuffixes.join(" ")}` : "";
        newItemData.name = `${prefix} ${matTitle}${pPre}${baseDoc.name}${pSuf}${enhSuffix}`.trim();

        if (this.allowHighPowerMods && (Math.random() * 100) < Math.max(1, Math.min(100, this.highPowerModChance))) {
          const itemCat = isShield ? "shield" : isArmor ? "armor" : isWeapon ? "weapon" : "wondrous";
          const hpMod = rollHighPowerD200Modifier({ itemType: itemCat, tier: enhLevel >= 3 ? "high" : "standard" });
          if (hpMod?.rule) {
            const existingMods = Array.isArray(newItemData.flags[MODULE_ID].damageConversions) ? newItemData.flags[MODULE_ID].damageConversions : [];
            newItemData.flags[MODULE_ID].damageConversions = [...existingMods, hpMod.rule];
            tagsList.push(`D200 Mod: ${hpMod.title}`);
            identifiedTraits.push(`<strong>${hpMod.title} (High-Power D200 Mod):</strong> ${hpMod.summary}.`);
          }
        }

        const existingTags = toArray(newItemData.system.tags);
        newItemData.system.tags = Array.from(new Set([...existingTags, ...tagsList]));

        const tagHtml = tagsList.map(t => `<span style="background:#2f3542;color:#fff;padding:2px 6px;border-radius:3px;font-size:0.75em;margin:2px;display:inline-block;">${t}</span>`).join(" ");
        const traitListHtml = identifiedTraits.map(tr => `<li>${tr}</li>`).join("");
        const originalDesc = newItemData.system.description?.value || "";

        newItemData.system.description = newItemData.system.description || {};
        newItemData.system.description.value = `
          ${originalDesc}
          <hr/>
          <h3>Identified Properties & Enchantments</h3>
          <ul style="padding-left:18px;margin:6px 0;font-size:0.9em;line-height:1.4;">
            ${traitListHtml}
          </ul>
          <p><strong>Generation Tags:</strong><br/>${tagHtml}</p>
        `.trim();

        this.batchResults.push(newItemData);
      }

      this.render();
    });

    // ─── STANDARD SINGLE FORGE GENERATION ───
    root.querySelector("#forge-gen-btn")?.addEventListener("click", async () => {
      if (!this.selectedBaseItem) return ui.notifications.warn("Please select a base item first!");

      this.magicLevel = parseInt(root.querySelector("#forge-enh-level")?.value, 10) || 0;
      this.selectedMaterial = root.querySelector("#forge-material")?.value || "base";
      this.useShortCompoundNames = Boolean(root.querySelector("#forge-short-names")?.checked);
      this.allowHighPowerMods = Boolean(root.querySelector("#forge-high-power-mods")?.checked);
      this.highPowerModChance = Math.max(1, Math.min(100, parseInt(root.querySelector("#forge-high-power-chance")?.value, 10) || 20));
      if (this.activeTab === "ammo") {
        this.ammoQuantity = parseInt(root.querySelector("#forge-ammo-qty")?.value, 10) || 20;
      }

      await this._savePersistentSettings();

      if (this.selectedProperties.size > 0 && this.magicLevel < 1) {
        ui.notifications.info("Magic properties require at least a +1 Enhancement Bonus. Automatically adjusting to +1.");
        this.magicLevel = 1;
        const enhSelect = root.querySelector("#forge-enh-level");
        if (enhSelect) enhSelect.value = "1";
      }

      const newItemData = this.selectedBaseItem.toObject();
      const isArmor = this.activeTab === "armor" || newItemData.type === "armor" || newItemData.type === "shield" || newItemData.system?.armor !== undefined;
      const customProps = game.settings.get(MODULE_ID, "customProperties") || {};
      const baseProps = isArmor ? { ...ARMOR_ENCHANTMENTS, ...customProps } : { ...WEAPON_ENCHANTMENTS, ...customProps };
      const mat = SPECIAL_MATERIALS[this.selectedMaterial] || SPECIAL_MATERIALS.base;

      const tagsList = [];
      const identifiedTraits = [];
      let logOutput = "";

      newItemData.flags = newItemData.flags || {};
      newItemData.flags[MODULE_ID] = {
        ...(newItemData.flags[MODULE_ID] || {}),
        disable10xCard: true,
        disable10xSheet: true,
        is10xScaled: true
      };

      if (this.activeTab === "ammo") newItemData.system.quantity = this.ammoQuantity;
      if (this.magicLevel > 0 || this.selectedProperties.size > 0 || (mat.name !== "Base" && mat.name !== "Steel")) {
        newItemData.system.masterwork = true;
      }

      const mundaneBasePrice = getItemPrice(this.selectedBaseItem);
      newItemData.system.identified = false;
      newItemData.system.unidentified = newItemData.system.unidentified || {};
      newItemData.system.unidentified.name = this.selectedBaseItem.name || "Unknown Item";
      newItemData.system.unidentified.price = { base: mundaneBasePrice, unit: "gp" };
      newItemData.system.unidentified.description = this.selectedBaseItem.system?.description?.unidentified || `<p>An unidentified item of craftsmanship.</p>`;

      const rollStat = (label, category) => {
        const min = this.variances[category].min / 100;
        const max = this.variances[category].max / 100;
        const rollMult = 1.0 + (min + Math.random() * (max - min));
        const varianceRatio = (rollMult - 1.0) / 0.25;
        let tier = Math.ceil(varianceRatio * 4);
        if (tier === 0) tier = varianceRatio >= 0 ? 1 : -1;
        tier = Math.max(-4, Math.min(4, tier));
        const tierSign = tier > 0 ? `+${tier}` : `${tier}`;
        if (label) tagsList.push(`${label}: Tier ${tierSign}`);
        return { mult: rollMult, tier };
      };

      const tierPrefixes = {
        "-4": "Ruined", "-3": "Flawed", "-2": "Worn", "-1": "Serviceable",
        "1": "Tempered", "2": "Honed", "3": "Superior", "4": "Mastercraft"
      };

      const craftRoll = rollStat("Craft Quality", "physical");
      const prefix = tierPrefixes[craftRoll.tier];
      identifiedTraits.push(`<strong>Craftsmanship (${prefix}):</strong> Forged to ${prefix.toLowerCase()} standards.`);
      logOutput += `<div style="padding-bottom: 2px;"><strong>Physical M-plier:</strong> <span style="float:right;">${((craftRoll.mult - 1) * 100).toFixed(2)}%</span></div>`;

      const apparentMat = mat.name !== "Base" && mat.name !== "Steel" ? `${mat.name} ` : "";
      newItemData.system.unidentified.name = `${apparentMat}${this.selectedBaseItem.name}`.trim();

      const weightRoll = rollStat("Weight", "physical");
      const rawWeight = newItemData.system?.weight?.value ?? 0;
      const matWeightMult = mat.weightMult || 1.0;
      const weightFactor = Math.max(0.1, 2.0 - weightRoll.mult);
      let calculatedWeight = Math.round((rawWeight * matWeightMult * weightFactor) * 100) / 100;
      if (rawWeight > 0 && calculatedWeight === 0) calculatedWeight = 0.1;
      if (newItemData.system?.weight) newItemData.system.weight.value = rawWeight === 0 ? 0 : calculatedWeight;
      logOutput += `<div style="padding-bottom: 2px;"><strong>Weight:</strong> <span style="float:right;">${((weightRoll.mult - 1) * 100).toFixed(2)}% (${newItemData.system?.weight?.value ?? 0} lbs)</span></div>`;

      const hardRoll = rollStat("Hardness", "durability");
      const hpRoll = rollStat("Hit Points", "durability");
      logOutput += `<div style="padding-bottom: 2px;"><strong>Hardness / HP:</strong> <span style="float:right;">${((hardRoll.mult - 1) * 100).toFixed(2)}% / ${((hpRoll.mult - 1) * 100).toFixed(2)}%</span></div>`;

      const rawSrc = this.selectedBaseItem._source?.system || newItemData.system;
      const already10x = this.selectedBaseItem.flags?.[MODULE_ID]?.is10xScaled === true;
      let rawHardness = 0;
      if (rawSrc.hardness !== undefined && rawSrc.hardness !== null) {
        rawHardness = typeof rawSrc.hardness === "object" ? rawSrc.hardness.value : rawSrc.hardness;
      }
      const rawHp = rawSrc.hp?.base ?? rawSrc.hp?.max ?? 0;
      const scaledBaseHard = already10x ? rawHardness : rawHardness * 10;
      const scaledBaseHp = already10x ? rawHp : rawHp * 10;
      newItemData.system.hardness = Math.max(0, Math.round((scaledBaseHard + mat.hardnessMod) * hardRoll.mult));

      const finalHp = Math.max(1, Math.round((scaledBaseHp * mat.hpMult) * hpRoll.mult));
      newItemData.system.hp = { base: finalHp, offset: 0 };

      if (mat.name !== "Base" && mat.name !== "Steel") {
        identifiedTraits.push(`<strong>Material (${mat.name}):</strong> Hardness ${newItemData.system.hardness}, HP ${newItemData.system.hp.max}. ${mat.desc || ""}`);
      }

      if (isArmor) {
        newItemData.system.armor = newItemData.system.armor || { value: 0, acp: 0, dex: null, spellFailure: 0 };
        const acRoll = rollStat("Armor AC", "physical");
        const acpRoll = rollStat("ACP", "physical");
        const asfRoll = rollStat("Spell Failure", "magic");

        const baseAc = (newItemData.system.armor.value || 0) * 10;
        const baseAcp = (newItemData.system.armor.acp || 0) * 10;
        const baseAsf = newItemData.system.armor.spellFailure ?? 0;

        newItemData.system.armor.value = Math.round(baseAc * acRoll.mult);
        let adjustedAcp = Math.round(baseAcp * (2.0 - acpRoll.mult));
        if (mat.acpBonus) adjustedAcp = Math.min(0, adjustedAcp + mat.acpBonus);
        newItemData.system.armor.acp = adjustedAcp;

        let adjustedAsf = Math.round(baseAsf * (2.0 - asfRoll.mult));
        if (mat.asfBonus) adjustedAsf = Math.max(0, adjustedAsf - mat.asfBonus);
        newItemData.system.armor.spellFailure = adjustedAsf;

        if (newItemData.system.armor.dex != null) {
          const dexRoll = rollStat("Max Dex", "physical");
          let adjustedDex = Math.round(newItemData.system.armor.dex * 10 * dexRoll.mult);
          if (mat.dexBonus) adjustedDex += mat.dexBonus;
          newItemData.system.armor.dex = adjustedDex;
          identifiedTraits.push(`<strong>Armor Profile:</strong> AC +${newItemData.system.armor.value}, ACP ${newItemData.system.armor.acp}, Max Dex +${newItemData.system.armor.dex}, Spell Failure ${adjustedAsf}%.`);
        } else {
          identifiedTraits.push(`<strong>Armor Profile:</strong> AC +${newItemData.system.armor.value}, ACP ${newItemData.system.armor.acp}, Spell Failure ${adjustedAsf}%.`);
        }
        logOutput += `<div style="padding-bottom: 2px;"><strong>AC / ACP / ASF:</strong> <span style="float:right;">${((acRoll.mult - 1) * 100).toFixed(2)}% / ${((acpRoll.mult - 1) * 100).toFixed(2)}% / ${((asfRoll.mult - 1) * 100).toFixed(2)}%</span></div>`;
      }

      const propPrefixes = [];
      const propSuffixes = [];
      const singleActions = getActionsList(newItemData.system?.actions);

      if (!isArmor && singleActions.length > 0) {
        const critRangeRoll = rollStat("Crit Threat", "precision");
        const critMultRoll = rollStat("Crit Mult", "precision");
        logOutput += `<div style="padding-bottom: 2px;"><strong>Crit Rng / Mult:</strong> <span style="float:right;">${((critRangeRoll.mult - 1) * 100).toFixed(2)}% / ${((critMultRoll.mult - 1) * 100).toFixed(2)}%</span></div>`;

        let isFirstAction = true;

        singleActions.forEach(action => {
          action.ability = action.ability || {};
          if (this.activeTab === "weapons") {
            action.extraAttacks = [{
              type: "custom",
              name: "10x Iteratives",
              countFormula: "max(0, floor((@attributes.bab.total - 10) / 50))",
              modifierFormula: "-50 * (@idx + 1)"
            }];
            if (isFirstAction) identifiedTraits.push(`<strong>Iterative Form:</strong> Custom 10x progression injected.`);
          }

          let critBase = action.ability.critRange ?? action.critRange ?? 191;
          if (critBase <= 20) critBase = (critBase * 10) - 9;

          const rangeShift = (critRangeRoll.mult - 1.0) * 40;
          const finalCrit = Math.min(199, Math.max(100, Math.round(critBase - rangeShift)));
          action.critRange = finalCrit;
          action.ability.critRange = finalCrit;

          const baseMult = action.ability.critMult ?? action.critMult ?? 2.0;
          let finalMult = Number(baseMult);
          if (critMultRoll.mult >= 1.20) finalMult += 1;
          else if (critMultRoll.mult <= 0.80) finalMult = Math.max(1, finalMult - 1);
          finalMult = Math.round(finalMult);

          action.critMult = finalMult;
          action.ability.critMult = finalMult;
          action.flags = action.flags || {};
          action.flags[MODULE_ID] = action.flags[MODULE_ID] || {};
          action.flags[MODULE_ID].critMult = finalMult;

          if (isFirstAction) identifiedTraits.push(`<strong>Precision:</strong> Crit range ${action.critRange}–200, multiplier ×${action.critMult}.`);

          for (const propKey of this.selectedProperties) {
            const prop = baseProps[propKey];
            if (!prop) continue;

            if (prop.critRangeShift) {
              action.critRange = Math.min(199, Math.max(100, action.critRange + prop.critRangeShift));
              action.ability.critRange = action.critRange;
            }
            if (prop.critMultShift) {
              action.critMult = Math.max(1, action.critMult + prop.critMultShift);
              action.ability.critMult = action.critMult;
            }

            if (prop.isDice) {
              const pRoll = rollStat(`${prop.baseName} Tier`, "magic");
              if (isFirstAction) logOutput += `<div style="padding-bottom: 2px;"><strong>Magic (${prop.baseName}):</strong> <span style="float:right;">${((pRoll.mult - 1) * 100).toFixed(2)}%</span></div>`;

              const numDice = prop.numDice || 1;
              const varianceRatio = (pRoll.mult - 1.0) / 0.25;
              const faces = Math.max(1, Math.round(60 + (varianceRatio * 20)));

              let titlePrefix = prop.baseName;
              if (pRoll.mult > 1.15) titlePrefix = `Supreme ${prop.baseName}`;
              else if (pRoll.mult < 0.85) titlePrefix = `Weak ${prop.baseName}`;
              if (isFirstAction) propPrefixes.push(titlePrefix);

              action.damage = action.damage || { parts: [] };
              action.damage.parts = action.damage.parts || [];
              action.damage.parts.push({ formula: `${numDice}d${faces}`, type: { values: [prop.type], custom: "" } });
              if (isFirstAction) identifiedTraits.push(`<strong>${titlePrefix} Property:</strong> Infuses attacks with +${numDice}d${faces} ${prop.type} damage.`);
            } else {
              if (isFirstAction) {
                tagsList.push(`Property: ${prop.title || prop.baseName}`);
                if (prop.title?.startsWith("of ")) propSuffixes.push(prop.title);
                else propPrefixes.push(prop.title || prop.baseName);
                if (prop.note) identifiedTraits.push(`<strong>${prop.baseName}:</strong> ${prop.note}`);
              }
              if (prop.actionMod) prop.actionMod(action);
            }
          }
          isFirstAction = false;
        });
      }

      for (const propKey of this.selectedProperties) {
        const prop = baseProps[propKey];
        if (!prop) continue;

        if (prop.bonusMath && isArmor) {
          const pRoll = rollStat(`${prop.baseName} Tier`, "magic");
          const bonus = prop.bonusMath(pRoll.mult);
          const titlePrefix = pRoll.mult > 1.15 ? `Greater ${prop.baseName}` : pRoll.mult < 0.85 ? `Lesser ${prop.baseName}` : prop.baseName;
          propPrefixes.push(titlePrefix);

          if (prop.type === "skill") {
            newItemData.system.changes = Array.isArray(newItemData.system.changes) ? newItemData.system.changes : [];
            newItemData.system.changes.push({ formula: `${bonus}`, target: prop.target, operator: "add", type: "competence", priority: 0 });
            identifiedTraits.push(`<strong>${titlePrefix}:</strong> +${bonus} competence bonus to skill checks.`);
          } else if (prop.type === "sr") {
            newItemData.system.changes = Array.isArray(newItemData.system.changes) ? newItemData.system.changes : [];
            newItemData.system.changes.push({ formula: `${bonus}`, target: "spellResist", operator: "add", type: "untyped", priority: 0 });
            identifiedTraits.push(`<strong>${titlePrefix}:</strong> Grants Spell Resistance ${bonus}.`);
          }
        }

        if (prop.acMod && newItemData.system?.armor) newItemData.system.armor.value += prop.acMod;
        if (prop.acpBonus && newItemData.system?.armor) newItemData.system.armor.acp = Math.min(0, newItemData.system.armor.acp + prop.acpBonus);
        if (prop.dexBonus && newItemData.system?.armor) newItemData.system.armor.dex = (newItemData.system.armor.dex || 0) + prop.dexBonus;
        if (prop.asfBonus && newItemData.system?.armor) newItemData.system.armor.spellFailure = Math.max(0, (newItemData.system.armor.spellFailure || 0) - prop.asfBonus);
        if (prop.hardnessMod) newItemData.system.hardness = Math.max(0, (newItemData.system.hardness || 0) + prop.hardnessMod);
        if (prop.weightMult && newItemData.system?.weight) newItemData.system.weight.value = Math.max(0.1, Math.round(newItemData.system.weight.value * prop.weightMult * 100) / 100);

        if (prop.changeTarget && prop.changeFormula) {
          newItemData.system.changes = Array.isArray(newItemData.system.changes) ? newItemData.system.changes : [];
          newItemData.system.changes.push({
            formula: prop.changeFormula,
            target: prop.changeTarget,
            operator: "add",
            type: prop.changeType || "untyped",
            priority: 0
          });
          identifiedTraits.push(`<strong>${prop.baseName} Infusion:</strong> Grants +${prop.changeFormula} (${prop.changeType}) to ${prop.changeTarget}.`);
        }
      }

      let enhSuffix = "";
      if (this.magicLevel > 0) {
        const enhRoll = rollStat("Magic Enhancement", "magic");
        logOutput += `<div style="padding-bottom: 2px;"><strong>Enhancement Bonus:</strong> <span style="float:right;">${((enhRoll.mult - 1) * 100).toFixed(2)}%</span></div>`;
        newItemData.system.enh = Math.max(1, Math.round((this.magicLevel * 10) * enhRoll.mult));
        if (newItemData.system.armor) newItemData.system.armor.enh = newItemData.system.enh;

        const titles = { 1: "of Flickering Might", 2: "of Resolute Force", 3: "of Striking Power", 4: "of Exalted Dominion", 5: "of Transcendent Power" };
        enhSuffix = titles[this.magicLevel] || "";
        identifiedTraits.push(`<strong>Enhancement Bonus (+${newItemData.system.enh}):</strong> Provides +${newItemData.system.enh} to hit/damage or Armor AC.`);
        newItemData.system.cl = Math.max(1, this.magicLevel * 3);
      }

      const matTitle = mat.name !== "Base" ? `${mat.name} ` : "";
      const cleanBaseTitle = String(this.selectedBaseItem.name || "")
        .replace(/^(Catastrophic|Ruined|Flawed|Worn|Serviceable|Tempered|Honed|Superior|Mastercraft|Masterwork Paragon)\s+/i, "")
        .trim();
      let finalName = "";

      if (this.useShortCompoundNames && this.selectedProperties.size > 0) {
        const sortedProps = Array.from(this.selectedProperties).sort();
        const multiKey = sortedProps.join("_");
        const levelKey = `${this.magicLevel}_${multiKey}`;

        if (COMPOUND_FUSIONS[levelKey]) {
          finalName = `${prefix} ${matTitle}${COMPOUND_FUSIONS[levelKey]} ${cleanBaseTitle}`.trim();
        } else if (COMPOUND_FUSIONS[multiKey]) {
          const eSuf = enhSuffix ? ` ${enhSuffix}` : "";
          finalName = `${prefix} ${matTitle}${COMPOUND_FUSIONS[multiKey]} ${cleanBaseTitle}${eSuf}`.trim();
        }
      }

      if (!finalName) {
        const pPre = propPrefixes.length ? `${propPrefixes.join(" ")} ` : "";
        const pSuf = propSuffixes.length ? ` ${propSuffixes.join(" ")}` : "";
        const eSuf = enhSuffix ? ` ${enhSuffix}` : "";
        finalName = `${prefix} ${matTitle}${pPre}${cleanBaseTitle}${pSuf}${eSuf}`.trim();
      }

      if (this.allowHighPowerMods && (Math.random() * 100) < Math.max(1, Math.min(100, this.highPowerModChance))) {
        const itemCat = newItemData.type === "shield" ? "shield" : isArmor ? "armor" : "weapon";
        const hpMod = rollHighPowerD200Modifier({ itemType: itemCat, tier: this.magicLevel >= 3 ? "high" : "standard" });
        if (hpMod?.rule) {
          const existingMods = Array.isArray(newItemData.flags[MODULE_ID].damageConversions) ? newItemData.flags[MODULE_ID].damageConversions : [];
          newItemData.flags[MODULE_ID].damageConversions = [...existingMods, hpMod.rule];
          tagsList.push(`D200 Mod: ${hpMod.title}`);
          identifiedTraits.push(`<strong>${hpMod.title} (High-Power D200 Mod):</strong> ${hpMod.summary}.`);
          logOutput += `<div style="padding-bottom: 2px; color:#f0ca75;"><strong>High-Power Mod:</strong> <span style="float:right;">${hpMod.title}</span></div>`;
        }
      }

      newItemData.name = finalName;
      const existingTags = toArray(newItemData.system.tags);
      newItemData.system.tags = Array.from(new Set([...existingTags, ...tagsList]));

      const tagHtml = tagsList.map(t => `<span style="background:#2f3542;color:#fff;padding:2px 6px;border-radius:3px;font-size:0.75em;margin:2px;display:inline-block;">${t}</span>`).join(" ");
      const traitListHtml = identifiedTraits.map(tr => `<li>${tr}</li>`).join("");
      const originalDesc = newItemData.system.description?.value || "";

      newItemData.system.description = newItemData.system.description || {};
      newItemData.system.description.value = `
        ${originalDesc}
        <hr/>
        <h3>Identified Properties & Enchantments</h3>
        <ul style="padding-left:18px;margin:6px 0;font-size:0.9em;line-height:1.4;">
          ${traitListHtml}
        </ul>
        <p><strong>Generation Tags:</strong><br/>${tagHtml}</p>
      `.trim();

      const created = await Item.create(newItemData, { temporary: false });
      this.generatedItemData = created.toObject();
      this.generatedItemData._id = created.id;
      this.rollLogHtml = logOutput;
      this.render();
    });

    root.querySelectorAll(".forge-drag-card").forEach(card => {
      card.addEventListener("dragstart", e => {
        const batchIdx = e.currentTarget.dataset.batchIdx;
        if (batchIdx !== undefined && this.batchResults[Number(batchIdx)]) {
          e.dataTransfer.setData("text/plain", JSON.stringify({
            type: "Item",
            data: this.batchResults[Number(batchIdx)]
          }));
        } else if (this.generatedItemData) {
          e.dataTransfer.setData("text/plain", JSON.stringify({
            type: "Item",
            data: this.generatedItemData
          }));
        }
      });
    });
  }
}