/**
 * @file scripts/workshop-recipe-editor.mjs
 * User & GM-Friendly Crafting Recipe Adder, Blueprint Override Editor,
 * Exotic Wondrous Material Rules, and Read-Only Player Recipe Book (ApplicationV2).
 */

import { CompendiumCache, getItemPrice, formatGp, previewWondrousVarianceFields, autoTagWondrousVariables } from "./core-bridge.mjs";
import { getWorkshopIcon } from "./workshop-icons.mjs";

const MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2, DialogV2 } = foundry.applications.api;

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * 1-Click Material Preset Chips for the Recipe Editor so GMs never have to write regex!
 */
export const RECIPE_INGREDIENT_PRESETS = [
  { id: "steel", label: "Steel Ingot", keywords: "steel, iron, metal, ingot, bar", unitWeight: 2.0 },
  { id: "ref_steel", label: "Refined Steel Ingot", keywords: "refined steel, refined iron, refined metal, refined ingot", unitWeight: 2.0 },
  { id: "timber", label: "Crafting Timber", keywords: "timber, wood, lumber, log, hardwood", unitWeight: 3.0 },
  { id: "darkwood", label: "Darkwood Core", keywords: "darkwood, heartwood, elderwood, ironwood, timber", unitWeight: 1.5 },
  { id: "leather", label: "Treated Leather", keywords: "leather, hide, pelt, skin", unitWeight: 1.5 },
  { id: "cloth", label: "Fine Cloth / Silk", keywords: "cloth, silk, linen, velvet, wool, thread, fabric", unitWeight: 0.5 },
  { id: "reagent", label: "Alchemical Reagents", keywords: "reagent, extract, herb, salt, sulfur, solvent, alchemical", unitWeight: 0.3 },
  { id: "vial", label: "Glass Vial / Flask", keywords: "vial, flask, bottle, glass, phial, alembic", unitWeight: 0.2 },
  { id: "toxin", label: "Toxic Extract / Venom", keywords: "venom, toxin, poison, gland, bile, nightshade, extract", unitWeight: 0.3 },
  { id: "parchment", label: "Fine Parchment / Vellum", keywords: "parchment, vellum, paper, scroll stock", unitWeight: 0.1 },
  { id: "ink", label: "Arcane / Runic Ink", keywords: "ink, pigment, dye, quill, lampblack, arcane ink", unitWeight: 0.1 },
  { id: "residue", label: "Arcane Residue", keywords: "arcane residue, enchanting dust, arcane dust, residuum", unitWeight: 0.1 },
  { id: "precious", label: "Precious Metal / Setting", keywords: "gold, silver, platinum, mithral, ingot, metal", unitWeight: 0.5 },
  { id: "crystal", label: "Focus Crystal / Gem", keywords: "crystal, quartz, gem, ruby, sapphire, emerald, diamond, pearl, opal, lens", unitWeight: 0.2 },
  { id: "phoenix", label: "Phoenix Ash / Flame Essence", keywords: "phoenix, ember, flame essence, fire opal, brimstone, ruby, elemental fire", unitWeight: 0.1 },
  { id: "frost", label: "Frostheart Crystal / Ice Essence", keywords: "frostheart, rime, ice crystal, frost essence, sapphire, elemental cold", unitWeight: 0.1 },
  { id: "shadowsilk", label: "Shadowsilk / Umbral Dust", keywords: "shadowsilk, umbral, shadow essence, darkweave, void dust, onyx", unitWeight: 0.1 },
  { id: "astral", label: "Astral Quartz / Phase Essence", keywords: "astral, phase essence, fey dust, ethereal, starlight, moonstone, diamond", unitWeight: 0.1 },
  { id: "sacred", label: "Sunblessed Herb / Sacred Dust", keywords: "sunblessed, sacred, holy water, silver dust, celestial, lotus, pearl", unitWeight: 0.1 },
  { id: "mana_core", label: "Pure Mana Crystal / Core", keywords: "mana crystal, residuum core, arcane core, dragonheart, diamond, star ruby", unitWeight: 0.2 }
];

/**
 * Unique / Exotic Wondrous Material rules matched automatically by Wondrous Item themes
 * (can always be customized or overridden per-item in the Recipe Editor!).
 */
export const EXOTIC_WONDROUS_MATERIAL_RULES = [
  {
    id: "fire",
    match: /\b(fire|fiery|flame|flaming|blazing|cinder|inferno|ember|solar|sun|burn|scorch|pyro|magma|phoenix|efreet|red dragon|salamander)\b/i,
    label: "Phoenix Ash / Flame Essence",
    pattern: /(phoenix|ember|flame\s*essence|fire\s*opal|brimstone|ruby|elemental\s*fire|arcane\s*residue)/i,
    unitWeight: 0.1
  },
  {
    id: "cold",
    match: /\b(frost|cold|ice|icy|winter|glacier|blizzard|rime|arctic|snow|white dragon)\b/i,
    label: "Frostheart Crystal / Ice Essence",
    pattern: /(frostheart|rime|ice\s*crystal|frost\s*essence|sapphire|elemental\s*cold|arcane\s*residue)/i,
    unitWeight: 0.1
  },
  {
    id: "storm_flight",
    match: /\b(winged|wing|fly|flying|flight|feather|wind|storm|lightning|shock|thunder|air|sky|zephyr|broom|carpet of flying)\b/i,
    label: "Skyfeather / Stormglass Shard",
    pattern: /(skyfeather|feather|stormglass|storm\s*essence|lightning|topaz|air\s*crystal|arcane\s*residue)/i,
    unitWeight: 0.1
  },
  {
    id: "shadow_stealth",
    match: /\b(shadow|stealth|elvenkind|invisibility|vanish|darkness|night|umbral|silent|silence|chameleon|gloom|assassin)\b/i,
    label: "Shadowsilk / Umbral Dust",
    pattern: /(shadowsilk|umbral|shadow\s*essence|darkweave|onyx|void\s*dust|arcane\s*residue)/i,
    unitWeight: 0.1
  },
  {
    id: "astral_space",
    match: /\b(holding|haversack|portable\s*hole|efficient\s*quiver|teleport|blink|dimension|astral|ethereal|plane|phase|displacement|mirror|scry)\b/i,
    label: "Astral Quartz / Phase Essence",
    pattern: /(astral|phase\s*essence|fey\s*dust|ethereal|moonstone|quartz|crystal|arcane\s*residue)/i,
    unitWeight: 0.1
  },
  {
    id: "sacred_life",
    match: /\b(healing|health|vitality|regeneration|restoration|cure|holy|sacred|celestial|angel|phylactery|periapt|life|resurrection|reviv)\b/i,
    label: "Sunblessed Herb / Sacred Reliquary Dust",
    pattern: /(sunblessed|sacred|holy\s*water|celestial|silver\s*dust|lotus|pearl|reagent|arcane\s*residue)/i,
    unitWeight: 0.1
  }
];

export const DISCIPLINE_CHOICES = [
  { id: "weapon", label: "Weaponsmith & Ironwork" },
  { id: "armor", label: "Armorsmith & Ironwork" },
  { id: "bow", label: "Bowyer & Fletcher" },
  { id: "firearm", label: "Gunsmith & Firearms" },
  { id: "alchemy", label: "Alchemy, Potions & Brewing" },
  { id: "poison", label: "Poison, Venom & Blightcraft" },
  { id: "calligraphy", label: "Calligraphy & Scrolls" },
  { id: "carpentry", label: "Carpentry, Woodcraft & Staffwright" },
  { id: "jewelry", label: "Jewelry, Rings & Amulets" },
  { id: "clothing", label: "Tailor, Cloaks & Robes" },
  { id: "leather", label: "Leather, Boots & Belts" },
  { id: "traps", label: "Traps, Siege & Engineering" },
  { id: "scribe", label: "Pottery, Sculpture & Ceramics" },
  { id: "cooking", label: "Provisioner, Healer & Trade" },
  { id: "general", label: "Craft (General)" }
];

/**
 * Converts a user-friendly comma/pipe/slash separated keyword string into a safe case-insensitive RegExp.
 */
export function buildRegexFromKeywords(keywordsStr, fallbackLabel = "") {
  const raw = String(keywordsStr || fallbackLabel || "").trim();
  if (!raw) return /.*/i;
  const parts = raw
    .split(/[,|/;]+/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*"));
  if (!parts.length) return /.*/i;
  try {
    return new RegExp(`(${parts.join("|")})`, "i");
  } catch (e) {
    return new RegExp(raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  }
}

export function getCustomWorkshopRecipes() {
  try {
    const raw = game.settings.get(MODULE_ID, "workshopCustomRecipes");
    return {
      custom: Array.isArray(raw?.custom) ? raw.custom : [],
      overrides: raw?.overrides && typeof raw.overrides === "object" ? raw.overrides : {}
    };
  } catch (e) {
    return { custom: [], overrides: {} };
  }
}

export async function saveCustomWorkshopRecipes(data) {
  const clean = {
    custom: Array.isArray(data?.custom) ? data.custom : [],
    overrides: data?.overrides && typeof data.overrides === "object" ? data.overrides : {}
  };
  if (game.settings.settings.has(`${MODULE_ID}.workshopCustomRecipes`)) {
    await game.settings.set(MODULE_ID, "workshopCustomRecipes", clean);
  }
  CompendiumCache.invalidate();
  return clean;
}

export function getRecipeOverrideKey(item) {
  if (!item) return "";
  if (item.isCustomRecipe) return `custom:${item._id || item.id}`;
  const pack = item._packCollection || item.pack || "";
  const id = item._id || item.id || "";
  if (pack && id) return `${pack}:${id}`;
  return `name:${String(item.name || "").trim().toLowerCase()}`;
}

export function findRecipeOverride(item) {
  if (!item) return null;
  if (item.isCustomRecipe) return item;
  const store = getCustomWorkshopRecipes();
  const key = getRecipeOverrideKey(item);
  if (key && store.overrides[key]) return store.overrides[key];
  const byNameKey = `name:${String(item.name || "").trim().toLowerCase()}`;
  if (store.overrides[byNameKey]) return store.overrides[byNameKey];
  return null;
}

/**
 * Returns the recommended Craft Discipline label(s) for a Wondrous/Arcane item
 * so players immediately see which artisan trades can craft it via High-Rank Crossover.
 */
export function getRecommendedCraftersForWondrous(item) {
  const subType = String(item?.system?.subType || item?.system?.equipmentType || "").toLowerCase();
  const slot = String(item?.system?.slot || "").toLowerCase();
  const name = String(item?.name || "").toLowerCase();
  const hits = [];

  if (subType === "poison" || /\b(poison|toxin|venom|antitoxin|antidote|antiplague|blight|disease|spore|narcotic|paralyt|bile|ichor|cytillesh|periapt of proof against poison)\b/i.test(name)) hits.push("Poison & Venomcraft");
  if (subType === "scroll" || /\b(scroll|tome|manual|grimoire|book|glyph|rune|tattoo|page of spell)\b/i.test(name)) hits.push("Calligraphy & Scrolls");
  if (["wand", "staff", "rod"].includes(subType) || /\b(wand|staff|rod|scepter|broom)\b/i.test(name)) hits.push("Carpentry, Woodcraft & Staffwright");
  if (subType === "potion" || /\b(potion|elixir|oil of|salve|unguent|dust of|powder|philter|incense|glue|solvent)\b/i.test(name)) hits.push("Alchemy & Potions");
  if (["ring", "neck", "eyes", "headband"].includes(slot) || /\b(ring|amulet|necklace|crown|circlet|headband|periapt|phylactery|ioun|pearl|goggle|lens|crystal|brooch|talisman)\b/i.test(name)) hits.push("Jewelry & Gemcraft");
  if (/\b(helm|bracers of armor|pauldron|greave|steel gauntlet|breastplate|buckler|shield|armor)\b/i.test(name)) hits.push("Armorsmith");
  if (/\b(quiver|bracers of archery|bowstring|arrow|bolt)\b/i.test(name)) hits.push("Bowyer & Fletcher");
  if (/\b(scabbard|whetstone|sheath)\b/i.test(name)) hits.push("Weaponsmith");
  if (["body", "chest", "shoulders", "head"].includes(slot) && !/\b(helm|crown|circlet|armor)\b/i.test(name) || /\b(cloak|robe|mantle|vest|hat|carpet|scarf|mask)\b/i.test(name)) hits.push("Tailoring & Weaving");
  if (["feet", "hands", "belt", "wrists"].includes(slot) && !/\b(bracers of armor|bracers of archery)\b/i.test(name) || /\b(boot|slipper|glove|gauntlet|belt|bracer|bag of holding|haversack|pack)\b/i.test(name)) hits.push("Leatherworking & Cobbler");
  if (/\b(horseshoe|shackle|manacle|chain|cauldron|chime|bell|lantern|iron\s*flask|anchor)/i.test(name)) hits.push("Weaponsmith / Armorsmith");
  if (/\b(boat|harp|horn|pipes|lute|lyre|drum|flute|instrument|chest)\b/i.test(name)) hits.push("Carpentry, Woodcraft & Staffwright");
  if (/\b(urn|vase|censer|statue|figurine|idol|ceramic|clay|porcelain|canopic)\b/i.test(name)) hits.push("Pottery & Sculpture");
  if (/\b(spoon|decanter|goblet|horn of plenty|feast|banquet)\b/i.test(name)) hits.push("Cooking & Provisioning");

  if (!hits.length) hits.push("Spellcraft / Master Craftsman");
  return Array.from(new Set(hits));
}

// ─── USER / GM-FRIENDLY RECIPE ADDER & EDITOR (APPLICATIONV2) ───────────────

export class WorkshopRecipeEditorApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.onSaved = typeof options.onSaved === "function" ? options.onSaved : null;
    this.searchTerm = "";
    this.compSearch = "";
    this.compIndex = [];
    this._compLoaded = false;

    this.mode = "custom"; // "custom" | "override"
    this.editingKey = null;
    this.draft = this._createBlankDraft();

    if (options.seedItem) {
      this._loadSeedItemIntoDraft(options.seedItem);
    }
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-workshop-recipe-editor",
    window: {
      title: "Artisan Recipe Book & GM Recipe Editor",
      icon: "fas fa-book-open",
      resizable: true
    },
    position: {
      width: 1080,
      height: 780
    },
    classes: ["aeris-workshop-app"]
  };

  _createBlankDraft() {
    return {
      id: `custom_${foundry.utils.randomID(8)}`,
      overrideKey: "",
      name: "New Custom Recipe",
      img: "icons/svg/item-bag.svg",
      itemType: "loot",
      subType: "gear",
      basePrice: 50,
      dc: 150,
      weight: 1,
      requiredToolTier: "standard",
      allowMasterwork: false,
      isWondrous: false,
      disciplines: ["alchemy"],
      description: "",
      ingredients: [
        { qty: 1, label: "Alchemical Reagents", keywords: "reagent, extract, herb, salt", unitWeight: 0.3 },
        { qty: 1, label: "Glass Vial / Flask", keywords: "vial, flask, bottle, glass", unitWeight: 0.2 }
      ]
    };
  }

  _loadSeedItemIntoDraft(item) {
    const existingOverride = findRecipeOverride(item);
    if (item.isCustomRecipe) {
      this.mode = "custom";
      this.editingKey = item._id || item.id;
      this.draft = foundry.utils.deepClone(existingOverride || item);
      return;
    }

    const oKey = getRecipeOverrideKey(item);
    this.mode = "override";
    this.editingKey = oKey;
    if (existingOverride) {
      this.draft = foundry.utils.deepClone(existingOverride);
      this.draft.overrideKey = oKey;
    } else {
      const price = Math.max(1, getItemPrice(item) || 10);
      const isWond = Boolean(item.isWondrousCrossover || item.wondrousCategory || Number(item.system?.cl || 0) > 0);
      const itemType = item.type || "loot";
      this.draft = {
        id: item._id || item.id || foundry.utils.randomID(8),
        overrideKey: oKey,
        name: item.name || "Compendium Item",
        img: item.img || "icons/svg/item-bag.svg",
        itemType,
        subType: item.system?.subType || "",
        basePrice: price,
        dc: Number(item.computedDc || item.dc || 150),
        weight: Number(item.system?.weight?.value ?? item.weight ?? 1),
        requiredToolTier: "standard",
        allowMasterwork: ["weapon", "armor", "shield"].includes(itemType) && !isWond,
        isWondrous: isWond,
        disciplines: ["general"],
        description: String(item.system?.description?.value || ""),
        ingredients: isWond
          ? [
              { qty: Math.max(1, Math.ceil(Math.sqrt(price / 250))), label: "Arcane Residue", keywords: "arcane residue, enchanting dust, arcane dust", unitWeight: 0.1 },
              { qty: 1, label: "Focus Crystal / Gem", keywords: "crystal, quartz, gem, ruby, sapphire, pearl", unitWeight: 0.2 }
            ]
          : [
              { qty: 1, label: "Alchemical Reagents", keywords: "reagent, extract, herb, salt", unitWeight: 0.3 }
            ]
      };
    }
  }

  async _ensureCompendiumIndex() {
    if (this._compLoaded) return;
    const packs = CompendiumCache.resolvePacks(null, (p) => {
      const hay = `${p.collection} ${p.metadata.label}`.toLowerCase();
      return /(weapon|armor|shield|equipment|item|consumable|loot|gear|magic|wondrous)/i.test(hay)
        && !/(race|feat|spell|class|buff|template|trait|skill|monster)/i.test(hay);
    });
    const list = [];
    for (const pack of packs) {
      try {
        const idx = await pack.getIndex({ fields: ["img", "type", "system.price", "system.subType", "system.cl"] });
        for (const e of idx) {
          list.push({
            _id: e._id,
            _packCollection: pack.collection,
            name: e.name || "Unnamed",
            img: e.img || "icons/svg/item-bag.svg",
            type: e.type || "loot",
            system: e.system || {}
          });
        }
      } catch (err) {}
    }
    this.compIndex = list.sort((a, b) => a.name.localeCompare(b.name));
    this._compLoaded = true;
  }

  async _prepareContext() {
    await this._ensureCompendiumIndex();
    const store = getCustomWorkshopRecipes();
    return {
      isGM: game.user.isGM,
      customRecipes: store.custom,
      overridesList: Object.entries(store.overrides).map(([key, val]) => ({ ...val, overrideKey: key })),
      draft: this.draft,
      mode: this.mode,
      editingKey: this.editingKey,
      searchTerm: this.searchTerm,
      compSearch: this.compSearch,
      compIndex: this.compIndex
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";

    const term = (data.searchTerm || "").trim().toLowerCase();
    const customFiltered = term
      ? data.customRecipes.filter(r => r.name.toLowerCase().includes(term))
      : data.customRecipes;
    const overridesFiltered = term
      ? data.overridesList.filter(r => r.name.toLowerCase().includes(term))
      : data.overridesList;

    const cTerm = (data.compSearch || "").trim().toLowerCase();
    const compMatches = cTerm.length >= 2
      ? data.compIndex.filter(c => c.name.toLowerCase().includes(cTerm)).slice(0, 25)
      : [];

    const d = data.draft;

    wrapper.innerHTML = `
      <div class="aeris-card" style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 12px;">
        <div>
          <strong style="color:var(--aeris-accent-strong); font-size:1.05em;">Artisan Recipe Book &amp; Custom Recipe Editor</strong>
          <div style="font-size:0.8em; color:var(--aeris-text-muted);">
            ${data.isGM
              ? "Create brand-new craftable recipes OR customize ingredients, DC, price &amp; craft disciplines for any existing PF1e blueprint."
              : "Browse custom world recipes and GM-configured ingredient lists."}
          </div>
        </div>
        ${data.isGM ? `
          <div style="display:flex; gap:6px;">
            <button type="button" id="re-new-custom-btn" class="aeris-btn-primary" style="padding:5px 10px; font-size:0.82em;">+ New Custom Recipe</button>
            <button type="button" id="re-export-json-btn" class="aeris-btn-mini" style="padding:5px 9px; font-size:0.8em;">Export JSON</button>
            <button type="button" id="re-import-json-btn" class="aeris-btn-mini" style="padding:5px 9px; font-size:0.8em;">Import JSON</button>
          </div>
        ` : ""}
      </div>

      <div class="aeris-columns" style="flex:1; min-height:0; gap:10px;">
        <!-- LEFT COLUMN: SAVED CUSTOM RECIPES, OVERRIDES & COMPENDIUM PICKER -->
        <div class="aeris-col aeris-panel" style="flex:0.95; min-width:0;">
          <input type="text" id="re-list-search" value="${escHtml(data.searchTerm)}" placeholder="Filter saved recipes & overrides..." style="font-size:0.84em;">

          <div class="aeris-field-label" style="margin-top:4px; color:var(--aeris-accent-strong);">Custom World Recipes (${customFiltered.length})</div>
          <div class="aeris-list" style="max-height:190px;">
            ${customFiltered.map(r => `
              <div class="aeris-list-row re-pick-custom ${data.mode === "custom" && data.editingKey === r.id ? "selected" : ""}" data-id="${escHtml(r.id)}">
                <img src="${escHtml(r.img || "icons/svg/item-bag.svg")}" width="24" height="24" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" />
                <div class="aeris-row-main">
                  <span class="aeris-row-title">${escHtml(r.name)}</span>
                  <span class="aeris-row-sub">DC ${r.dc} · ${(r.ingredients || []).length} mat(s) · ${(r.disciplines || []).join(", ")}</span>
                </div>
                <span class="aeris-price-badge">${formatGp(r.basePrice)} GP</span>
              </div>
            `).join("") || '<div class="aeris-empty-state" style="padding:10px;">No custom recipes yet. Click "+ New Custom Recipe"!</div>'}
          </div>

          <div class="aeris-field-label" style="margin-top:6px; color:var(--aeris-magic);">Overridden PF1e Blueprints (${overridesFiltered.length})</div>
          <div class="aeris-list" style="max-height:150px;">
            ${overridesFiltered.map(r => `
              <div class="aeris-list-row re-pick-override ${data.mode === "override" && data.editingKey === r.overrideKey ? "selected" : ""}" data-key="${escHtml(r.overrideKey)}">
                <img src="${escHtml(r.img || "icons/svg/item-bag.svg")}" width="24" height="24" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" />
                <div class="aeris-row-main">
                  <span class="aeris-row-title">${escHtml(r.name)}</span>
                  <span class="aeris-row-sub">DC ${r.dc} · ${(r.ingredients || []).length} mat(s)</span>
                </div>
                <span class="aeris-price-badge">${formatGp(r.basePrice)} GP</span>
              </div>
            `).join("") || '<div class="aeris-empty-state" style="padding:10px;">No blueprint overrides saved yet.</div>'}
          </div>

          ${data.isGM ? `
            <div class="aeris-field-label" style="margin-top:6px;">Override Any Existing Compendium Item</div>
            <input type="text" id="re-comp-search" value="${escHtml(data.compSearch)}" placeholder="Type 2+ letters (e.g. Acid, Cloak of Resistance, Wand...)" style="font-size:0.82em;">
            <div class="aeris-list" style="flex:1; min-height:90px;">
              ${compMatches.map((c, idx) => `
                <div class="aeris-list-row re-pick-comp" data-idx="${idx}">
                  <img src="${escHtml(c.img)}" width="22" height="22" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" loading="lazy" />
                  <div class="aeris-row-main">
                    <span class="aeris-row-title">${escHtml(c.name)}</span>
                    <span class="aeris-row-sub">${escHtml(c.type)} · ${formatGp(getItemPrice(c))} GP</span>
                  </div>
                  <span class="aeris-price-badge">Edit</span>
                </div>
              `).join("") || `<div class="aeris-empty-state" style="padding:10px;">${cTerm.length < 2 ? "Type 2+ characters to search PF1e compendiums and override any item's recipe." : "No matching compendium items."}</div>`}
            </div>
          ` : ""}
        </div>

        <!-- RIGHT COLUMN: RECIPE FORM / VIEWER -->
        <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.35; min-width:0;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <strong style="color:${data.mode === "override" ? "var(--aeris-magic)" : "var(--aeris-accent-strong)"};">
              ${data.mode === "override" ? `Editing Blueprint Override: ${escHtml(d.name)}` : `Custom Recipe: ${escHtml(d.name)}`}
            </strong>
            ${data.isGM && data.editingKey ? `
              <button type="button" id="re-delete-btn" class="aeris-btn-mini" style="color:var(--aeris-danger);">
                ${data.mode === "override" ? "Revert to Default" : "Delete Recipe"}
              </button>
            ` : ""}
          </div>

          <div class="aeris-card" style="display:grid; grid-template-columns: 52px 1fr 1fr; gap:8px; align-items:end;">
            <div style="text-align:center;">
              <img id="re-img-prev" src="${escHtml(d.img || "icons/svg/item-bag.svg")}" width="44" height="44" style="border-radius:6px; border:1px solid var(--aeris-accent); cursor:${data.isGM ? "pointer" : "default"};" onerror="this.onerror=null;this.src='icons/svg/item-bag.svg';" title="${data.isGM ? "Click to pick icon" : ""}" />
            </div>
            <div>
              <label class="aeris-field-label">Recipe / Item Name</label>
              <input type="text" id="re-name" value="${escHtml(d.name)}" ${!data.isGM || data.mode === "override" ? "readonly" : ""} style="width:100%; font-weight:700;">
            </div>
            <div>
              <label class="aeris-field-label">Icon Path</label>
              <div style="display:flex; gap:4px;">
                <input type="text" id="re-img" value="${escHtml(d.img || "icons/svg/item-bag.svg")}" ${!data.isGM ? "readonly" : ""} style="flex:1; font-size:0.8em;">
                ${data.isGM ? `<button type="button" id="re-pick-img-btn" class="aeris-btn-mini" title="Browse Image">${getWorkshopIcon("folder", { size: 13 })}</button>` : ""}
              </div>
            </div>

            <div>
              <label class="aeris-field-label">Type</label>
              <select id="re-item-type" ${!data.isGM || data.mode === "override" ? "disabled" : ""} style="width:100%; font-size:0.82em;">
                ${["loot", "consumable", "equipment", "weapon", "armor"].map(t => `<option value="${t}" ${d.itemType === t ? "selected" : ""}>${t}</option>`).join("")}
              </select>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:6px;">
              <div><label class="aeris-field-label">Craft DC</label><input type="number" id="re-dc" value="${d.dc ?? 150}" min="10" max="600" step="1" ${!data.isGM ? "readonly" : ""} style="width:100%;"></div>
              <div><label class="aeris-field-label">Value (GP)</label><input type="number" id="re-price" value="${d.basePrice ?? 50}" min="0" step="1" ${!data.isGM ? "readonly" : ""} style="width:100%;"></div>
              <div><label class="aeris-field-label">Weight</label><input type="number" id="re-weight" value="${d.weight ?? 1}" min="0" step="0.1" ${!data.isGM ? "readonly" : ""} style="width:100%;"></div>
            </div>
            <div>
              <label class="aeris-field-label">Required Tool Tier</label>
              <select id="re-tool-tier" ${!data.isGM ? "disabled" : ""} style="width:100%; font-size:0.82em;">
                <option value="none" ${d.requiredToolTier === "none" ? "selected" : ""}>None (No Tool Needed)</option>
                <option value="standard" ${d.requiredToolTier === "standard" ? "selected" : ""}>Standard Trade Tool</option>
                <option value="masterwork" ${d.requiredToolTier === "masterwork" ? "selected" : ""}>Masterwork Trade Tool</option>
                <option value="magic" ${d.requiredToolTier === "magic" ? "selected" : ""}>Runeforged Tool</option>
              </select>
            </div>
          </div>

          <div style="display:flex; gap:14px; font-size:0.84em; padding:2px 4px;">
            <label style="display:flex; align-items:center; gap:5px; cursor:pointer;">
              <input type="checkbox" id="re-allow-mw" ${d.allowMasterwork ? "checked" : ""} ${!data.isGM ? "disabled" : ""}>
              <span>Allow Masterwork (+300 GP)</span>
            </label>
            <label style="display:flex; align-items:center; gap:5px; cursor:pointer;">
              <input type="checkbox" id="re-is-wondrous" ${d.isWondrous ? "checked" : ""} ${!data.isGM ? "disabled" : ""}>
              <span>Magical / Wondrous Item (Uses Magic Craft Speed)</span>
            </label>
          </div>

          <!-- CRAFT DISCIPLINES -->
          <div class="aeris-card">
            <div class="aeris-field-label" style="margin-bottom:5px;">Allowed Craft Disciplines (Which crafters see this recipe)</div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:4px; font-size:0.78em;">
              ${DISCIPLINE_CHOICES.map(dc => {
                const checked = (d.disciplines || []).includes(dc.id);
                return `
                  <label style="display:flex; align-items:center; gap:5px; padding:3px 6px; border-radius:4px; background:${checked ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${checked ? "var(--aeris-accent)" : "var(--aeris-border)"}; cursor:pointer;">
                    <input type="checkbox" class="re-disc-cb" value="${dc.id}" ${checked ? "checked" : ""} ${!data.isGM ? "disabled" : ""}>
                    <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(dc.label)}</span>
                  </label>
                `;
              }).join("")}
            </div>
          </div>

          <!-- INGREDIENTS & 1-CLICK PRESETS -->
          <div class="aeris-card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span class="aeris-field-label" style="margin:0;">Required Materials / Ingredients</span>
              ${data.isGM ? `<button type="button" id="re-add-ing-btn" class="aeris-btn-mini">+ Add Blank Row</button>` : ""}
            </div>
            ${data.isGM ? `
              <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px;">
                ${RECIPE_INGREDIENT_PRESETS.map(p => `
                  <button type="button" class="re-preset-chip aeris-btn-mini" data-pid="${p.id}" style="padding:2px 6px; font-size:0.72em;">+ ${escHtml(p.label)}</button>
                `).join("")}
              </div>
            ` : ""}
            <div style="display:flex; flex-direction:column; gap:5px;">
              ${(d.ingredients || []).map((ing, i) => `
                <div style="display:grid; grid-template-columns: 56px 1fr 1.3fr auto; gap:5px; align-items:center;">
                  <input type="number" class="re-ing-field" data-idx="${i}" data-f="qty" value="${ing.qty ?? 1}" min="1" max="99" ${!data.isGM ? "readonly" : ""} title="Quantity">
                  <input type="text" class="re-ing-field" data-idx="${i}" data-f="label" value="${escHtml(ing.label)}" placeholder="Display Label (e.g. Phoenix Ash)" ${!data.isGM ? "readonly" : ""}>
                  <input type="text" class="re-ing-field" data-idx="${i}" data-f="keywords" value="${escHtml(ing.keywords)}" placeholder="Inventory match words (comma-separated)" ${!data.isGM ? "readonly" : ""}>
                  ${data.isGM ? `<button type="button" class="re-del-ing-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);" title="Remove Ingredient">${getWorkshopIcon("close", { size: 12 })}</button>` : ""}
                </div>
              `).join("") || '<div class="aeris-empty-state" style="padding:8px;">No ingredients added (Free to craft). Click a material chip above to add!</div>'}
            </div>
          </div>

          <div class="aeris-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
              <label class="aeris-field-label" style="margin:0;">Recipe Notes / Item Description (Supports <code>{=value | Label}</code> Variance Markers)</label>
              ${data.isGM ? `<button type="button" id="re-auto-tag-vars-btn" class="aeris-btn-mini" title="Automatically wrap detected uses/day, durations, bonuses, resistances & distances in {=value | Label} markers">Auto-Tag {=Variables}</button>` : ""}
            </div>
            <textarea id="re-desc" rows="4" ${!data.isGM ? "readonly" : ""} placeholder="Example: Grants {=+50 | Stealth Bonus} competence bonus for {=10 minutes | Duration}, usable {=3/day | Daily Uses}." style="width:100%; font-size:0.84em;">${escHtml(d.description || "")}</textarea>
            ${(() => {
              const pv = previewWondrousVarianceFields({ description: d.description || "" });
              if (pv.textVars.length === 0) {
                return `<div style="font-size:0.74em; color:var(--aeris-text-muted); margin-top:4px;">Tip: Wrap any number, dice, duration, or frequency in <code>{=value}</code> or <code>{=value | Label}</code> (collision-free with Foundry <code>[[rolls]]</code>).</div>`;
              }
              return `
                <div style="font-size:0.76em; margin-top:5px; display:flex; flex-wrap:wrap; gap:4px; align-items:center;">
                  <strong style="color:var(--aeris-magic);">${pv.mode === "explicit" ? "Explicit Markers:" : "Auto-Detected:"}</strong>
                  ${pv.textVars.map(v => `<span style="background:rgba(155,89,182,0.18); border:1px solid rgba(155,89,182,0.45); border-radius:3px; padding:1px 6px;">${escHtml(v.label)}: <strong>${escHtml(v.raw)}</strong></span>`).join("")}
                </div>
              `;
            })()}
          </div>

          ${data.isGM ? `
            <button type="button" id="re-save-btn" class="aeris-btn-primary" style="margin-top:auto; padding:9px;">
              ${data.mode === "override" ? "Save Blueprint Override" : "Save Custom Recipe"}
            </button>
          ` : ""}
        </div>
      </div>
    `;

    this._lastCompMatches = compMatches;
    return wrapper;
  }

  _replaceHTML(result, content) {
    const activeEl = document.activeElement;
    if (activeEl && content.contains(activeEl) && activeEl.id) {
      this._restoreFocusId = activeEl.id;
      this._restoreSel = typeof activeEl.selectionStart === "number" ? activeEl.selectionStart : null;
    } else {
      this._restoreFocusId = null;
    }
    content.replaceChildren(result);
  }

  _onRender() {
    const root = this.element;
    if (!root) return;

    if (this._restoreFocusId) {
      const target = root.querySelector(`#${CSS.escape(this._restoreFocusId)}`);
      if (target && typeof target.focus === "function") {
        target.focus();
        if (this._restoreSel !== null && typeof target.setSelectionRange === "function") {
          try { target.setSelectionRange(this._restoreSel, this._restoreSel); } catch (e) {}
        }
      }
      this._restoreFocusId = null;
    }

    root.querySelector("#re-list-search")?.addEventListener("input", e => {
      this.searchTerm = e.target.value;
      this.render();
    });
    root.querySelector("#re-comp-search")?.addEventListener("input", e => {
      this.compSearch = e.target.value;
      this.render();
    });

    root.querySelectorAll(".re-pick-custom").forEach(row => row.addEventListener("click", () => {
      const store = getCustomWorkshopRecipes();
      const found = store.custom.find(r => r.id === row.dataset.id);
      if (!found) return;
      this.mode = "custom";
      this.editingKey = found.id;
      this.draft = foundry.utils.deepClone(found);
      this.render();
    }));

    root.querySelectorAll(".re-pick-override").forEach(row => row.addEventListener("click", () => {
      const store = getCustomWorkshopRecipes();
      const found = store.overrides[row.dataset.key];
      if (!found) return;
      this.mode = "override";
      this.editingKey = row.dataset.key;
      this.draft = foundry.utils.deepClone(found);
      this.draft.overrideKey = row.dataset.key;
      this.render();
    }));

    if (!game.user.isGM) return;

    root.querySelectorAll(".re-pick-comp").forEach(row => row.addEventListener("click", async () => {
      const entry = this._lastCompMatches?.[Number(row.dataset.idx)];
      if (!entry) return;
      let fullDoc = entry;
      if (!entry.system?.description?.value && entry._packCollection && entry._id) {
        try {
          const loaded = await CompendiumCache.getDocument(entry._packCollection, entry._id);
          if (loaded) fullDoc = loaded;
        } catch (_e) {}
      }
      this._loadSeedItemIntoDraft(fullDoc);
      this.render();
    }));

    root.querySelector("#re-new-custom-btn")?.addEventListener("click", () => {
      this.mode = "custom";
      this.editingKey = null;
      this.draft = this._createBlankDraft();
      this.render();
    });

    const pickIcon = () => {
      const FP = foundry.applications?.apps?.FilePicker?.implementation || globalThis.FilePicker;
      if (!FP) return;
      new FP({
        type: "image",
        current: this.draft.img || "icons/svg/item-bag.svg",
        callback: (path) => {
          this.draft.img = path;
          this.render();
        }
      }).render(true);
    };
    root.querySelector("#re-pick-img-btn")?.addEventListener("click", pickIcon);
    root.querySelector("#re-img-prev")?.addEventListener("click", pickIcon);

    root.querySelector("#re-name")?.addEventListener("input", e => { this.draft.name = e.target.value; });
    root.querySelector("#re-img")?.addEventListener("input", e => {
      this.draft.img = e.target.value;
      const p = root.querySelector("#re-img-prev");
      if (p && e.target.value) p.src = e.target.value;
    });
    root.querySelector("#re-item-type")?.addEventListener("change", e => { this.draft.itemType = e.target.value; });
    root.querySelector("#re-dc")?.addEventListener("change", e => { this.draft.dc = Math.max(10, parseInt(e.target.value, 10) || 150); });
    root.querySelector("#re-price")?.addEventListener("change", e => { this.draft.basePrice = Math.max(0, parseFloat(e.target.value) || 0); });
    root.querySelector("#re-weight")?.addEventListener("change", e => { this.draft.weight = Math.max(0, parseFloat(e.target.value) || 0); });
    root.querySelector("#re-tool-tier")?.addEventListener("change", e => { this.draft.requiredToolTier = e.target.value; });
    root.querySelector("#re-allow-mw")?.addEventListener("change", e => { this.draft.allowMasterwork = e.target.checked; });
    root.querySelector("#re-is-wondrous")?.addEventListener("change", e => { this.draft.isWondrous = e.target.checked; });
    root.querySelector("#re-desc")?.addEventListener("input", e => { this.draft.description = e.target.value; });
    root.querySelector("#re-auto-tag-vars-btn")?.addEventListener("click", () => {
      const res = autoTagWondrousVariables(this.draft.description || "");
      if (res.alreadyTagged) {
        ui.notifications.info("Description already contains explicit {=value} variance markers.");
        return;
      }
      if (res.taggedCount === 0) {
        ui.notifications.warn("No mechanical numbers (uses/day, durations, bonuses, distances, dice) detected automatically. You can type {=value | Label} manually.");
        return;
      }
      this.draft.description = res.html;
      ui.notifications.info(`Tagged ${res.taggedCount} variable(s) with {=value | Label} markers.`);
      this.render();
    });

    root.querySelectorAll(".re-disc-cb").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(this.draft.disciplines || []);
      if (cb.checked) set.add(cb.value);
      else set.delete(cb.value);
      this.draft.disciplines = Array.from(set);
      this.render();
    }));

    root.querySelector("#re-add-ing-btn")?.addEventListener("click", () => {
      this.draft.ingredients = Array.isArray(this.draft.ingredients) ? this.draft.ingredients : [];
      this.draft.ingredients.push({ qty: 1, label: "Material Component", keywords: "reagent, component", unitWeight: 0.5 });
      this.render();
    });

    root.querySelectorAll(".re-preset-chip").forEach(btn => btn.addEventListener("click", () => {
      const p = RECIPE_INGREDIENT_PRESETS.find(x => x.id === btn.dataset.pid);
      if (!p) return;
      this.draft.ingredients = Array.isArray(this.draft.ingredients) ? this.draft.ingredients : [];
      const existing = this.draft.ingredients.find(i => i.label.toLowerCase() === p.label.toLowerCase());
      if (existing) existing.qty = Math.min(99, Number(existing.qty || 1) + 1);
      else this.draft.ingredients.push({ qty: 1, label: p.label, keywords: p.keywords, unitWeight: p.unitWeight });
      this.render();
    }));

    root.querySelectorAll(".re-ing-field").forEach(inp => inp.addEventListener("input", () => {
      const ing = this.draft.ingredients?.[Number(inp.dataset.idx)];
      if (!ing) return;
      if (inp.dataset.f === "qty") ing.qty = Math.max(1, parseInt(inp.value, 10) || 1);
      else ing[inp.dataset.f] = inp.value;
    }));

    root.querySelectorAll(".re-del-ing-btn").forEach(btn => btn.addEventListener("click", () => {
      this.draft.ingredients.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));

    root.querySelector("#re-save-btn")?.addEventListener("click", async () => {
      const name = String(this.draft.name || "").trim();
      if (!name) return ui.notifications.warn("Please enter a Recipe Name.");
      const cleanDraft = foundry.utils.deepClone(this.draft);
      cleanDraft.name = name;
      cleanDraft.disciplines = (cleanDraft.disciplines || []).length ? cleanDraft.disciplines : ["general"];
      cleanDraft.ingredients = (cleanDraft.ingredients || [])
        .filter(i => String(i.label || "").trim().length > 0)
        .map(i => ({
          qty: Math.max(1, parseInt(i.qty, 10) || 1),
          label: String(i.label).trim(),
          keywords: String(i.keywords || i.label).trim(),
          unitWeight: Number(i.unitWeight || 0.5)
        }));

      const store = getCustomWorkshopRecipes();
      if (this.mode === "override" && cleanDraft.overrideKey) {
        store.overrides[cleanDraft.overrideKey] = cleanDraft;
        this.editingKey = cleanDraft.overrideKey;
      } else {
        cleanDraft.id = cleanDraft.id || `custom_${foundry.utils.randomID(8)}`;
        const idx = store.custom.findIndex(r => r.id === cleanDraft.id);
        if (idx >= 0) store.custom[idx] = cleanDraft;
        else store.custom.push(cleanDraft);
        this.editingKey = cleanDraft.id;
      }
      await saveCustomWorkshopRecipes(store);
      ui.notifications.info(`Saved recipe "${cleanDraft.name}"!`);
      if (this.onSaved) this.onSaved();
      this.render();
    });

    root.querySelector("#re-delete-btn")?.addEventListener("click", async () => {
      if (!this.editingKey) return;
      const store = getCustomWorkshopRecipes();
      if (this.mode === "override") {
        delete store.overrides[this.editingKey];
        ui.notifications.info(`Reverted "${this.draft.name}" to default recipe rules.`);
      } else {
        store.custom = store.custom.filter(r => r.id !== this.editingKey);
        ui.notifications.info(`Deleted custom recipe "${this.draft.name}".`);
      }
      await saveCustomWorkshopRecipes(store);
      this.mode = "custom";
      this.editingKey = null;
      this.draft = this._createBlankDraft();
      if (this.onSaved) this.onSaved();
      this.render();
    });

    root.querySelector("#re-export-json-btn")?.addEventListener("click", async () => {
      const store = getCustomWorkshopRecipes();
      const jsonStr = JSON.stringify(store, null, 2);
      try {
        await navigator.clipboard.writeText(jsonStr);
        ui.notifications.info("Copied all custom recipes & overrides JSON to clipboard!");
      } catch (e) {
        await DialogV2.prompt({
          window: { title: "Export Recipes JSON" },
          content: `<textarea rows="12" style="width:100%; font-family:monospace; font-size:0.8em;">${escHtml(jsonStr)}</textarea>`,
          ok: { label: "Close" }
        });
      }
    });

    root.querySelector("#re-import-json-btn")?.addEventListener("click", async () => {
      const pasted = await DialogV2.prompt({
        window: { title: "Import Recipes JSON" },
        content: `<p style="font-size:0.85em;">Paste previously exported Recipe JSON (merges with existing recipes):</p><textarea name="json" rows="10" style="width:100%; font-family:monospace; font-size:0.8em;"></textarea>`,
        ok: { label: "Import", callback: (ev, btn, dlg) => dlg.element.querySelector('[name="json"]')?.value || "" }
      });
      if (!pasted) return;
      try {
        const parsed = JSON.parse(pasted);
        const store = getCustomWorkshopRecipes();
        if (Array.isArray(parsed.custom)) {
          for (const rec of parsed.custom) {
            if (!rec?.name) continue;
            const id = rec.id || `custom_${foundry.utils.randomID(8)}`;
            const idx = store.custom.findIndex(x => x.id === id);
            if (idx >= 0) store.custom[idx] = { ...rec, id };
            else store.custom.push({ ...rec, id });
          }
        }
        if (parsed.overrides && typeof parsed.overrides === "object") {
          Object.assign(store.overrides, parsed.overrides);
        }
        await saveCustomWorkshopRecipes(store);
        ui.notifications.info("Imported custom recipes & overrides!");
        if (this.onSaved) this.onSaved();
        this.render();
      } catch (err) {
        ui.notifications.error(`Invalid JSON: ${err.message}`);
      }
    });
  }
}

export function openWorkshopRecipeEditor(options = {}) {
  const app = new WorkshopRecipeEditorApp(options);
  app.render({ force: true });
  return app;
}
