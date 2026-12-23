/**
 * @file scripts/homebrew-importer.mjs
 * GM-Only Homebrew Builder & Bulk Importer (Foundry v14.371 + PF1e v12+)
 * 1. Custom & Bulk-Imported Class Archetypes (JSON, Pipe/TSV/d20PFSRD/AoN Table, or Foundry Compendium Import)
 * 2. Custom & Bulk-Imported Favored Class Bonuses (Race + Class or Universal)
 * 3. GM Global Crafting Modifier Rules & 1-Click Crafting Relic / Ability / Buff Spawner
 */

import {
  CRAFT_EFFECT_SCOPE_CHOICES,
  getWorkshopGmConfig,
  formatCraftEffectPills
} from "./artisan-tools-registry.mjs";
import {
  AerisDataVault,
  ensureArchetypeAbilitiesCompendium,
  ARCHETYPE_ABILITIES_COLLECTION
} from "./data-storage.mjs";

export const MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2, DialogV2 } = foundry.applications.api;

const COMMON_CLASSES = [
  "Alchemist", "Antipaladin", "Arcanist", "Barbarian", "Barbarian (Unchained)", "Bard",
  "Bloodrager", "Brawler", "Cavalier", "Cleric", "Druid", "Fighter", "Gunslinger",
  "Hunter", "Inquisitor", "Investigator", "Kineticist", "Magus", "Medium", "Mesmerist",
  "Monk", "Monk (Unchained)", "Ninja", "Occultist", "Omdura", "Oracle", "Paladin",
  "Psychic", "Ranger", "Rogue", "Rogue (Unchained)", "Samurai", "Shaman", "Shifter",
  "Skald", "Slayer", "Sorcerer", "Spiritualist", "Summoner", "Summoner (Unchained)",
  "Swashbuckler", "Vampire Hunter", "Vigilante", "Warpriest", "Witch", "Wizard", "Any"
];

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function makeId(prefix = "gm") {
  const rnd = (typeof foundry !== "undefined" && foundry?.utils?.randomID)
    ? foundry.utils.randomID(8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rnd}`;
}

/**
 * Parses bulk text (JSON array, Pipe `|`, Tab `\t`, or CSV lines) into archetype records.
 * Supports:
 * - JSON: [{ baseClass, name, replaces, summary, publisher, is3pp, overrides }]
 * - 4-5 columns: BaseClass | Name | Replaced Features | Summary | Publisher
 * - 2-3 columns (uses defaultBaseClass): Name | Replaced Features | Summary
 */
export function parseBulkArchetypeText(rawText, { defaultBaseClass = "Fighter", defaultPublisher = "GM Import", is3pp = false } = {}) {
  const text = String(rawText || "").trim();
  if (!text) return [];

  if (text.startsWith("[") || text.startsWith("{")) {
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list
      .filter(x => x && x.name)
      .map(x => ({
        id: x.id || makeId("gmarch"),
        baseClass: String(x.baseClass || x.class || defaultBaseClass || "Fighter").trim(),
        name: String(x.name).trim(),
        publisher: String(x.publisher || x.source || defaultPublisher || "GM Import").trim(),
        is3pp: Boolean(x.is3pp ?? is3pp),
        replaces: Array.isArray(x.replaces)
          ? x.replaces.map(r => String(r).trim()).filter(Boolean)
          : String(x.replaces || "").split(/[;,]+/).map(r => r.trim()).filter(Boolean),
        summary: String(x.summary || x.description || "").trim(),
        overrides: (x.overrides && typeof x.overrides === "object") ? x.overrides : {}
      }));
  }

  const out = [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  for (const ln of lines) {
    if (/^\|?[\s:-]+\|/.test(ln)) continue; // skip markdown separator
    if (/^\|?\s*(base\s*class|class|name|archetype)\s*[\t|]/i.test(ln)) continue; // skip header row

    let cols;
    if (ln.includes("|")) {
      cols = ln.replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim());
    } else if (ln.includes("\t")) {
      cols = ln.split("\t").map(c => c.trim());
    } else {
      cols = ln.split(";").map(c => c.trim());
    }

    if (cols.length >= 4) {
      const [baseClass, name, repStr, summary, pub] = cols;
      if (!name) continue;
      out.push({
        id: makeId("gmarch"),
        baseClass: baseClass || defaultBaseClass,
        name,
        publisher: pub || defaultPublisher,
        is3pp,
        replaces: repStr && repStr !== "-" && repStr !== "—" ? repStr.split(/[;,]+/).map(s => s.trim()).filter(Boolean) : [],
        summary: summary || `${baseClass || defaultBaseClass} archetype.`,
        overrides: {}
      });
    } else if (cols.length >= 2) {
      const [name, repStr, summary] = cols;
      if (!name) continue;
      out.push({
        id: makeId("gmarch"),
        baseClass: defaultBaseClass,
        name,
        publisher: defaultPublisher,
        is3pp,
        replaces: repStr && repStr !== "-" && repStr !== "—" ? repStr.split(/[;,]+/).map(s => s.trim()).filter(Boolean) : [],
        summary: summary || `${defaultBaseClass} archetype.`,
        overrides: {}
      });
    } else if (cols[0]) {
      out.push({
        id: makeId("gmarch"),
        baseClass: defaultBaseClass,
        name: cols[0],
        publisher: defaultPublisher,
        is3pp,
        replaces: [],
        summary: `${defaultBaseClass} archetype.`,
        overrides: {}
      });
    }
  }
  return out;
}

/**
 * Parses bulk text (JSON array or Pipe/Tab lines) into Favored Class Bonus records.
 * Supports:
 * - JSON: [{ race, className, description, label, source, is3pp }]
 * - 3-4 columns: Race | Class | Bonus Description | Source
 */
export function parseBulkFcbText(rawText, { defaultRace = "Any", defaultClass = "Any", defaultSource = "GM Custom", is3pp = false } = {}) {
  const text = String(rawText || "").trim();
  if (!text) return [];

  if (text.startsWith("[") || text.startsWith("{")) {
    const parsed = JSON.parse(text);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    return list
      .filter(x => x && (x.description || x.bonus))
      .map(x => ({
        id: x.id || makeId("gmfcb"),
        race: String(x.race || defaultRace || "Any").trim(),
        className: String(x.className || x.class || defaultClass || "Any").trim(),
        label: String(x.label || `${x.race || defaultRace} ${x.className || x.class || defaultClass}`).trim(),
        source: String(x.source || defaultSource || "GM Custom").trim(),
        is3pp: Boolean(x.is3pp ?? is3pp),
        description: String(x.description || x.bonus || "").trim()
      }));
  }

  const out = [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  for (const ln of lines) {
    if (/^\|?[\s:-]+\|/.test(ln)) continue;
    if (/^\|?\s*race\s*[\t|]/i.test(ln)) continue;
    let cols;
    if (ln.includes("|")) {
      cols = ln.replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim());
    } else if (ln.includes("\t")) {
      cols = ln.split("\t").map(c => c.trim());
    } else {
      cols = [defaultRace, defaultClass, ln];
    }

    if (cols.length >= 3) {
      const [race, className, description, source] = cols;
      if (!description) continue;
      out.push({
        id: makeId("gmfcb"),
        race: race || defaultRace,
        className: className || defaultClass,
        label: `${race || defaultRace} ${className || defaultClass}`,
        source: source || defaultSource,
        is3pp,
        description
      });
    } else if (cols.length === 2) {
      const [className, description] = cols;
      if (!description) continue;
      out.push({
        id: makeId("gmfcb"),
        race: defaultRace,
        className: className || defaultClass,
        label: `${defaultRace} ${className || defaultClass}`,
        source: defaultSource,
        is3pp,
        description
      });
    }
  }
  return out;
}

export class GmHomebrewImporterApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.activeTab = options.tab || "archetypes"; // "archetypes" | "fcb" | "craftRules"
    this.onChanged = typeof options.onChanged === "function" ? options.onChanged : null;
    this.searchTerm = "";
    this.editingArchId = null;
    this.editingFcbId = null;
    this.editingRuleId = null;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-gm-homebrew-importer",
    window: {
      title: "📚 GM Homebrew Builder & Bulk Importer (Archetypes, FCBs & Craft Effects)",
      icon: "fas fa-book-medical",
      resizable: true
    },
    position: {
      width: 1020,
      height: 820
    },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"]
  };

  _getCustomArchetypes() {
    try { return foundry.utils.deepClone(game.settings.get(MODULE_ID, "customArchetypes") || []); }
    catch (e) { return []; }
  }

  _getCustomFcbs() {
    try { return foundry.utils.deepClone(game.settings.get(MODULE_ID, "customFavoredClassBonuses") || []); }
    catch (e) { return []; }
  }

  async _prepareContext() {
    if (!game.user.isGM) return { forbidden: true };
    const customArchetypes = this._getCustomArchetypes();
    const customFcbs = this._getCustomFcbs();
    const wsCfg = getWorkshopGmConfig();
    const customCraftRules = Array.isArray(wsCfg.customAbilityRules) ? wsCfg.customAbilityRules : [];
    const itemPacks = Array.from(game.packs || []).filter(p => p.documentName === "Item");
    const actors = (game.actors?.contents || []).filter(a => a.type === "character" || a.type === "npc");
    const vaultStats = AerisDataVault.getStorageStats();
    const archComp = game.packs?.get(ARCHETYPE_ABILITIES_COLLECTION);
    const archCompCount = archComp ? archComp.index?.size || 0 : 0;
    return {
      forbidden: false,
      activeTab: this.activeTab,
      customArchetypes,
      customFcbs,
      customCraftRules,
      itemPacks,
      actors,
      vaultStats,
      archCompCount,
      searchTerm: this.searchTerm
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    if (data.forbidden) {
      wrapper.innerHTML = `<div class="aeris-callout" style="border-left-color:var(--aeris-danger);">Only the Gamemaster can manage custom Archetypes, Favored Class Bonuses, and Craft Modifiers.</div>`;
      return wrapper;
    }

    const { activeTab, customArchetypes, customFcbs, customCraftRules, itemPacks, actors } = data;
    const term = (this.searchTerm || "").trim().toLowerCase();

    let bodyHtml = "";

    // ── TAB 1: CUSTOM & IMPORTED ARCHETYPES ──
    if (activeTab === "archetypes") {
      const editObj = this.editingArchId ? customArchetypes.find(a => a.id === this.editingArchId) : null;
      const filtered = term
        ? customArchetypes.filter(a => `${a.baseClass} ${a.name} ${a.publisher} ${a.summary} ${(a.replaces || []).join(" ")}`.toLowerCase().includes(term))
        : customArchetypes;

      bodyHtml = `
        <div class="aeris-columns" style="flex:1; min-height:0;">
          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.15;">
            <div class="aeris-section-title">
              <span>${editObj ? `✏️ Editing Archetype: ${escHtml(editObj.name)}` : "➕ Create Custom Archetype"}</span>
              ${editObj ? `<button type="button" id="hb-arch-cancel-edit" class="aeris-btn-mini">Cancel Edit</button>` : ""}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.84em;">
              <div>
                <label class="aeris-field-label">Base Class</label>
                <input type="text" id="hb-arch-class" list="hb-class-datalist" value="${escHtml(editObj?.baseClass || "Fighter")}" placeholder="e.g. Fighter, Wizard, Custom Class">
                <datalist id="hb-class-datalist">
                  ${COMMON_CLASSES.map(c => `<option value="${escHtml(c)}"></option>`).join("")}
                </datalist>
              </div>
              <div>
                <label class="aeris-field-label">Archetype Name</label>
                <input type="text" id="hb-arch-name" value="${escHtml(editObj?.name || "")}" placeholder="e.g. Runeblade Duelist">
              </div>
              <div>
                <label class="aeris-field-label">Publisher / Source Tag</label>
                <input type="text" id="hb-arch-pub" value="${escHtml(editObj?.publisher || "GM Homebrew")}" placeholder="e.g. GM Homebrew, 3PP">
              </div>
              <div style="display:flex; align-items:flex-end; padding-bottom:4px;">
                <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
                  <input type="checkbox" id="hb-arch-3pp" ${editObj?.is3pp ? "checked" : ""}> Mark as 3rd-Party (3PP)
                </label>
              </div>
            </div>
            <div style="font-size:0.84em;">
              <label class="aeris-field-label">Replaced / Altered Class Features (Comma-Separated — Feeds Conflict Detection!)</label>
              <input type="text" id="hb-arch-replaces" value="${escHtml((editObj?.replaces || []).join(", "))}" placeholder="e.g. Bravery, Armor Training, Weapon Training">
            </div>
            <div style="font-size:0.84em;">
              <label class="aeris-field-label">Summary / Mechanical Notes</label>
              <textarea id="hb-arch-summary" rows="2" placeholder="Short description of features gained..." style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:6px;">${escHtml(editObj?.summary || "")}</textarea>
            </div>
            <details class="aeris-details" style="font-size:0.82em;">
              <summary>⚙️ Optional Class Chassis Overrides (BAB, HD, Skills, Casting)</summary>
              <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px; margin-top:6px;">
                <div>
                  <label class="aeris-field-label">Hit Die</label>
                  <select id="hb-arch-ov-hd">
                    <option value="">No Change</option>
                    ${[6, 8, 10, 12].map(d => `<option value="${d}" ${Number(editObj?.overrides?.hd) === d ? "selected" : ""}>d${d} (d${d * 10})</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label class="aeris-field-label">BAB Progression</label>
                  <select id="hb-arch-ov-bab">
                    <option value="">No Change</option>
                    <option value="high" ${editObj?.overrides?.bab === "high" ? "selected" : ""}>High (Full)</option>
                    <option value="med" ${editObj?.overrides?.bab === "med" ? "selected" : ""}>Medium (3/4)</option>
                    <option value="low" ${editObj?.overrides?.bab === "low" ? "selected" : ""}>Low (1/2)</option>
                  </select>
                </div>
                <div>
                  <label class="aeris-field-label">Skills / Level</label>
                  <input type="number" id="hb-arch-ov-skills" value="${editObj?.overrides?.skillsPerLevel ?? ""}" placeholder="No Change" min="2" max="10">
                </div>
                <div>
                  <label class="aeris-field-label">Spellcasting?</label>
                  <select id="hb-arch-ov-caster">
                    <option value="">No Change</option>
                    <option value="true" ${editObj?.overrides?.isCaster === true ? "selected" : ""}>Grants Casting</option>
                    <option value="false" ${editObj?.overrides?.isCaster === false ? "selected" : ""}>Removes Casting</option>
                  </select>
                </div>
                <div>
                  <label class="aeris-field-label">Casting Ability</label>
                  <select id="hb-arch-ov-castab">
                    <option value="">No Change</option>
                    ${["int", "wis", "cha"].map(ab => `<option value="${ab}" ${editObj?.overrides?.castingAbility === ab ? "selected" : ""}>${ab.toUpperCase()}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label class="aeris-field-label">Power System</label>
                  <select id="hb-arch-ov-psys">
                    <option value="">No Change</option>
                    <option value="spells" ${editObj?.overrides?.powerSystem === "spells" ? "selected" : ""}>Spells</option>
                    <option value="psionics" ${editObj?.overrides?.powerSystem === "psionics" ? "selected" : ""}>Psionics</option>
                    <option value="maneuvers" ${editObj?.overrides?.powerSystem === "maneuvers" ? "selected" : ""}>Martial Maneuvers</option>
                    <option value="spheres" ${editObj?.overrides?.powerSystem === "spheres" ? "selected" : ""}>Spheres</option>
                    <option value="akasha" ${editObj?.overrides?.powerSystem === "akasha" ? "selected" : ""}>Akasha</option>
                  </select>
                </div>
              </div>
            </details>
            <button type="button" id="hb-arch-save-btn" class="aeris-btn-primary" style="padding:7px;">
              💾 ${editObj ? "Update Archetype" : "Save Custom Archetype"}
            </button>

            <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px; margin-top:4px;">
              <div class="aeris-section-title" style="margin-bottom:2px;">📥 Bulk Importer (Paste JSON, Pipe/Tab Table, or Import from Compendium)</div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; font-size:0.8em;">
                <div>
                  <label class="aeris-field-label">Default Class (for 2-3 column paste)</label>
                  <input type="text" id="hb-arch-imp-class" list="hb-class-datalist" value="Fighter">
                </div>
                <div>
                  <label class="aeris-field-label">Default Source Tag</label>
                  <input type="text" id="hb-arch-imp-pub" value="GM Imported">
                </div>
              </div>
              <textarea id="hb-arch-bulk-text" rows="4" placeholder="Paste JSON array OR table lines, one per line:&#10;Fighter | Runeblade | Bravery, Armor Training | Channels runes through melee strikes.&#10;OR copy-paste 3-column AoN / d20PFSRD table rows:&#10;Runeblade | Bravery; Armor Training | Channels runes through melee strikes." style="width:100%; font-family:monospace; font-size:0.78em; background:#0d1017; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:6px;"></textarea>
              <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
                <button type="button" id="hb-arch-bulk-import-btn" class="aeris-btn-mini" style="border-color:var(--aeris-success); color:var(--aeris-success);">📥 Parse &amp; Import Text / JSON</button>
                <button type="button" id="hb-arch-export-btn" class="aeris-btn-mini">📤 Copy All Custom JSON</button>
              </div>
              <div style="display:flex; gap:6px; align-items:center; padding-top:5px; border-top:1px solid var(--aeris-border);">
                <select id="hb-arch-compendium-sel" style="flex:1; font-size:0.8em;">
                  <option value="">-- Or Import Archetype Items from Installed Foundry Compendium --</option>
                  ${itemPacks.map(p => `<option value="${escHtml(p.collection)}">${escHtml(p.metadata?.label || p.collection)} (${p.collection})</option>`).join("")}
                </select>
                <button type="button" id="hb-arch-compendium-import-btn" class="aeris-btn-mini" style="border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">📦 Scan Pack</button>
              </div>
            </div>
          </div>

          <div class="aeris-col aeris-panel" style="flex:0.95;">
            <div class="aeris-section-title">
              <span>Saved GM Archetypes (${customArchetypes.length})</span>
              ${customArchetypes.length ? `<button type="button" id="hb-arch-clear-all" class="aeris-btn-mini" style="color:var(--aeris-danger);">🗑️ Clear All</button>` : ""}
            </div>
            <input type="text" id="hb-search-input" value="${escHtml(this.searchTerm)}" placeholder="🔍 Search saved GM archetypes...">
            <div class="aeris-list" style="flex:1;">
              ${filtered.map(a => `
                <div class="aeris-list-row" style="justify-content:space-between; align-items:flex-start;">
                  <div style="min-width:0; flex:1;">
                    <div class="aeris-row-title">${escHtml(a.name)} <span style="font-size:0.78em; color:var(--aeris-accent-strong);">[${escHtml(a.baseClass)}]</span> <span style="font-size:0.74em; color:var(--aeris-text-muted);">(${escHtml(a.publisher || "GM")})</span></div>
                    ${a.replaces?.length ? `<div class="aeris-row-sub" style="color:#f39c12;">Replaces: ${escHtml(a.replaces.join(", "))}</div>` : ""}
                    ${a.summary ? `<div class="aeris-row-sub">${escHtml(a.summary)}</div>` : ""}
                  </div>
                  <div style="display:flex; gap:4px; flex-shrink:0;">
                    <button type="button" class="hb-arch-edit-btn aeris-btn-mini" data-id="${escHtml(a.id)}" title="Edit">✏️</button>
                    <button type="button" class="hb-arch-del-btn aeris-btn-mini" data-id="${escHtml(a.id)}" style="color:var(--aeris-danger);" title="Delete">✕</button>
                  </div>
                </div>
              `).join("") || '<div class="aeris-empty-state">No custom or imported GM archetypes yet. Create one or bulk-import on the left!</div>'}
            </div>
          </div>
        </div>
      `;
    }

    // ── TAB 2: CUSTOM & IMPORTED FAVORED CLASS BONUSES ──
    else if (activeTab === "fcb") {
      const editObj = this.editingFcbId ? customFcbs.find(f => f.id === this.editingFcbId) : null;
      const filtered = term
        ? customFcbs.filter(f => `${f.race} ${f.className} ${f.label} ${f.source} ${f.description}`.toLowerCase().includes(term))
        : customFcbs;

      bodyHtml = `
        <div class="aeris-columns" style="flex:1; min-height:0;">
          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.15;">
            <div class="aeris-section-title">
              <span>${editObj ? `✏️ Editing FCB: ${escHtml(editObj.label)}` : "➕ Create Custom Favored Class Bonus"}</span>
              ${editObj ? `<button type="button" id="hb-fcb-cancel-edit" class="aeris-btn-mini">Cancel Edit</button>` : ""}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.84em;">
              <div>
                <label class="aeris-field-label">Race (or "Any")</label>
                <input type="text" id="hb-fcb-race" value="${escHtml(editObj?.race || "Human")}" placeholder="e.g. Human, Tiefling, Custom Race, Any">
              </div>
              <div>
                <label class="aeris-field-label">Class (or "Any")</label>
                <input type="text" id="hb-fcb-class" list="hb-class-datalist" value="${escHtml(editObj?.className || "Fighter")}" placeholder="e.g. Fighter, Wizard, Any">
                <datalist id="hb-class-datalist">
                  ${COMMON_CLASSES.map(c => `<option value="${escHtml(c)}"></option>`).join("")}
                </datalist>
              </div>
              <div>
                <label class="aeris-field-label">Short Label (optional)</label>
                <input type="text" id="hb-fcb-label" value="${escHtml(editObj?.label || "")}" placeholder="Auto: Race + Class">
              </div>
              <div>
                <label class="aeris-field-label">Source Tag</label>
                <input type="text" id="hb-fcb-source" value="${escHtml(editObj?.source || "GM Homebrew")}">
              </div>
            </div>
            <label style="display:flex; align-items:center; gap:6px; font-size:0.84em; cursor:pointer;">
              <input type="checkbox" id="hb-fcb-3pp" ${editObj?.is3pp ? "checked" : ""}> Mark as 3rd-Party (respects GM 3PP FCB toggle)
            </label>
            <div style="font-size:0.84em;">
              <label class="aeris-field-label">Favored Class Bonus Description (Shown to players per level)</label>
              <textarea id="hb-fcb-desc" rows="3" placeholder="e.g. Add +1/2 to Craft checks when forging metal weapons or armor (+5 in D200)." style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:6px;">${escHtml(editObj?.description || "")}</textarea>
            </div>
            <button type="button" id="hb-fcb-save-btn" class="aeris-btn-primary" style="padding:7px;">
              💾 ${editObj ? "Update Favored Class Bonus" : "Save Favored Class Bonus"}
            </button>

            <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px; margin-top:4px;">
              <div class="aeris-section-title" style="margin-bottom:2px;">📥 Bulk Importer (Paste JSON or Pipe/Tab Lines)</div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; font-size:0.8em;">
                <div><label class="aeris-field-label">Default Race</label><input type="text" id="hb-fcb-imp-race" value="Any"></div>
                <div><label class="aeris-field-label">Default Source</label><input type="text" id="hb-fcb-imp-src" value="GM Imported"></div>
              </div>
              <textarea id="hb-fcb-bulk-text" rows="5" placeholder="Paste JSON array OR pipe/tab lines:&#10;Race | Class | Bonus Description | Source&#10;Dwarf | Gunslinger | Reduce misfire chance by 1/4. | Paizo&#10;Any | Alchemist | Add +1/2 to Craft (Alchemy) checks. | Campaign" style="width:100%; font-family:monospace; font-size:0.78em; background:#0d1017; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:6px;"></textarea>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" id="hb-fcb-bulk-import-btn" class="aeris-btn-mini" style="border-color:var(--aeris-success); color:var(--aeris-success);">📥 Parse &amp; Import FCBs</button>
                <button type="button" id="hb-fcb-export-btn" class="aeris-btn-mini">📤 Copy All Custom JSON</button>
              </div>
            </div>
          </div>

          <div class="aeris-col aeris-panel" style="flex:0.95;">
            <div class="aeris-section-title">
              <span>Saved GM FCB Options (${customFcbs.length})</span>
              ${customFcbs.length ? `<button type="button" id="hb-fcb-clear-all" class="aeris-btn-mini" style="color:var(--aeris-danger);">🗑️ Clear All</button>` : ""}
            </div>
            <input type="text" id="hb-search-input" value="${escHtml(this.searchTerm)}" placeholder="🔍 Search saved FCBs...">
            <div class="aeris-list" style="flex:1;">
              ${filtered.map(f => `
                <div class="aeris-list-row" style="justify-content:space-between; align-items:flex-start;">
                  <div style="min-width:0; flex:1;">
                    <div class="aeris-row-title">${escHtml(f.label || `${f.race} ${f.className}`)} <span style="font-size:0.75em; color:var(--aeris-accent-strong);">[${escHtml(f.race)} · ${escHtml(f.className)}]</span></div>
                    <div class="aeris-row-sub">${escHtml(f.description)}</div>
                  </div>
                  <div style="display:flex; gap:4px; flex-shrink:0;">
                    <button type="button" class="hb-fcb-edit-btn aeris-btn-mini" data-id="${escHtml(f.id)}">✏️</button>
                    <button type="button" class="hb-fcb-del-btn aeris-btn-mini" data-id="${escHtml(f.id)}" style="color:var(--aeris-danger);">✕</button>
                  </div>
                </div>
              `).join("") || '<div class="aeris-empty-state">No custom Favored Class Bonuses yet. Create or bulk-import on the left!</div>'}
            </div>
          </div>
        </div>
      `;
    }

    // ── TAB 3: GM CRAFTING MODIFIER RULES & 1-CLICK RELIC / ABILITY SPAWNER ──
    else if (activeTab === "craftRules") {
      const editRule = this.editingRuleId ? customCraftRules.find(r => r.id === this.editingRuleId) : null;
      const scopeOpts = Object.entries(CRAFT_EFFECT_SCOPE_CHOICES)
        .map(([k, lbl]) => `<option value="${escHtml(k)}" ${(editRule?.scope || "all") === k ? "selected" : ""}>${escHtml(lbl)}</option>`)
        .join("");

      bodyHtml = `
        <div class="aeris-columns" style="flex:1; min-height:0;">
          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            <div class="aeris-section-title">
              <span>${editRule ? `✏️ Editing Craft Rule: ${escHtml(editRule.label)}` : "⚒️ Create Global Craft Rule OR Grant Custom Craft Item/Ability"}</span>
              ${editRule ? `<button type="button" id="hb-rule-cancel-edit" class="aeris-btn-mini">Cancel Edit</button>` : ""}
            </div>
            <div style="font-size:0.8em; color:var(--aeris-text-muted);">
              Define crafting variables below! Save as a <strong>Global Rule</strong> (auto-applies to any actor with a matching item/feat name), OR click <strong>Grant Directly to Actor</strong> to spawn a ready-made Relic, Feat, or Buff with live variables shown on its sheet and in the Workshop HUD! (You can also edit these directly on any Item Sheet's Advanced tab.)
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.83em;">
              <div>
                <label class="aeris-field-label">Name / Label</label>
                <input type="text" id="hb-cr-label" value="${escHtml(editRule?.label || "")}" placeholder="e.g. Ring of the Master Smith, Forge Blessing">
              </div>
              <div>
                <label class="aeris-field-label">Name Match Pattern (for Global Rule)</label>
                <input type="text" id="hb-cr-pattern" value="${escHtml(editRule?.pattern || "")}" placeholder="e.g. master smith|forgefire (auto-fills from Name)">
              </div>
              <div>
                <label class="aeris-field-label">Applies To Scope</label>
                <select id="hb-cr-scope" style="width:100%;">${scopeOpts}</select>
              </div>
              <div style="display:flex; flex-direction:column; justify-content:flex-end; gap:4px;">
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="hb-cr-equipped" ${editRule?.requireEquipped !== false ? "checked" : ""}> Require Equipped (for gear/wearables)</label>
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="hb-cr-bypass" ${editRule?.bypassCaps ? "checked" : ""}> Bypass GM Stacking Caps (Artifact)</label>
              </div>
            </div>

            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; font-size:0.82em;">
              <div><label class="aeris-field-label">Check Bonus (D200)</label><input type="number" id="hb-cr-check" value="${editRule?.checkBonus ?? 0}" step="1"></div>
              <div><label class="aeris-field-label">Speed Bonus (+× mult)</label><input type="number" id="hb-cr-speed" value="${editRule?.speedBonus ?? 0}" step="0.05"></div>
              <div><label class="aeris-field-label">DC Reduction (-DC)</label><input type="number" id="hb-cr-dc" value="${editRule?.dcReduction ?? 0}" step="5"></div>
              <div><label class="aeris-field-label">GP Cost Discount (%)</label><input type="number" id="hb-cr-disc" value="${editRule?.goldDiscountPct ?? 0}" step="1" min="0" max="75"></div>
              <div><label class="aeris-field-label">Extra Strikes</label><input type="number" id="hb-cr-strikes" value="${editRule?.extraStrikes ?? 0}" step="1"></div>
              <div><label class="aeris-field-label">Nat Boon Range (+)</label><input type="number" id="hb-cr-boon" value="${editRule?.boonRangeBonus ?? 0}" step="1"></div>
              <div><label class="aeris-field-label">Backlash Soak (HP)</label><input type="number" id="hb-cr-backlash" value="${editRule?.backlashReduction ?? 0}" step="1"></div>
              <div><label class="aeris-field-label">Roll Quality Tier (+/-)</label><input type="number" id="hb-cr-tier" value="${editRule?.tierBias ?? 0}" step="1" min="-3" max="3"></div>
              <div><label class="aeris-field-label">Batch Yield Bonus (+)</label><input type="number" id="hb-cr-yield" value="${editRule?.batchYieldBonus ?? 0}" step="1" min="0" max="5"></div>
            </div>

            <div style="display:flex; gap:12px; font-size:0.82em; flex-wrap:wrap;">
              <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="hb-cr-umagic" ${editRule?.unlocksMagicCrafting ? "checked" : ""}> Unlocks Magic Enchanting Tab</label>
              <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="hb-cr-uwond" ${editRule?.unlocksWondrous ? "checked" : ""}> Unlocks Wondrous Tab</label>
            </div>
            <div style="font-size:0.82em;">
              <label class="aeris-field-label">Custom Flavor / Effect Note</label>
              <input type="text" id="hb-cr-note" value="${escHtml(editRule?.note || "")}" placeholder="e.g. Forged in dragonfire; steadies the smith's hammer.">
            </div>

            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" id="hb-cr-save-rule-btn" class="aeris-btn-primary" style="flex:1; padding:7px;">
                💾 ${editRule ? "Update Global Craft Rule" : "Save as Global Name-Matched Rule"}
              </button>
            </div>

            <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px; border-color:var(--aeris-magic);">
              <div class="aeris-section-title" style="margin-bottom:2px; color:var(--aeris-magic);">🎁 1-Click Grant as Item, Feat, or Buff to Character</div>
              <div style="display:grid; grid-template-columns: 1.2fr 1fr; gap:6px; font-size:0.82em;">
                <div>
                  <label class="aeris-field-label">Target Character</label>
                  <select id="hb-cr-target-actor" style="width:100%;">
                    ${actors.map(a => `<option value="${a.id}">${escHtml(a.name)} (${a.type})</option>`).join("") || '<option value="">No actors in world</option>'}
                  </select>
                </div>
                <div>
                  <label class="aeris-field-label">Create As Type</label>
                  <select id="hb-cr-grant-type" style="width:100%;">
                    <option value="equipment">Wondrous Item / Gear (Equippable)</option>
                    <option value="feat">Class Feature / Feat / Boon</option>
                    <option value="buff">Active Buff (Toggleable)</option>
                  </select>
                </div>
              </div>
              <button type="button" id="hb-cr-grant-actor-btn" class="aeris-btn-magic" style="padding:7px;">
                ✨ Create &amp; Grant to Target Character Now
              </button>
            </div>
          </div>

          <div class="aeris-col aeris-panel" style="flex:0.85;">
            <div class="aeris-section-title">Active Global GM Craft Rules (${customCraftRules.length})</div>
            <div class="aeris-list" style="flex:1;">
              ${customCraftRules.map(r => {
                const pills = formatCraftEffectPills(r);
                return `
                  <div class="aeris-list-row" style="justify-content:space-between; align-items:flex-start;">
                    <div style="min-width:0; flex:1;">
                      <div class="aeris-row-title">${escHtml(r.label)} <span style="font-size:0.74em; color:var(--aeris-text-muted);">[${escHtml(CRAFT_EFFECT_SCOPE_CHOICES[r.scope || "all"] || r.scope)}]</span></div>
                      <div class="aeris-row-sub" style="color:var(--aeris-accent-strong);">${escHtml(pills.join(" · ") || "No numeric mods")}</div>
                      <div class="aeris-row-sub">Matches: <code>${escHtml(r.pattern)}</code></div>
                    </div>
                    <div style="display:flex; gap:4px; flex-shrink:0;">
                      <button type="button" class="hb-rule-edit-btn aeris-btn-mini" data-id="${escHtml(r.id)}">✏️</button>
                      <button type="button" class="hb-rule-del-btn aeris-btn-mini" data-id="${escHtml(r.id)}" style="color:var(--aeris-danger);">✕</button>
                    </div>
                  </div>
                `;
              }).join("") || '<div class="aeris-empty-state">No global GM custom crafting rules yet. Create one on the left or configure direct craft effects on any Item Sheet!</div>'}
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === "vault") {
      const vs = data.vaultStats || {};
      const entries = Object.entries(vs.settings || {});
      bodyHtml = `
        <div class="aeris-columns" style="flex:1; min-height:0;">
          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.05; gap:10px;">
            <div class="aeris-section-title">💾 Unified Data Vault — Persistent World Storage &amp; Compendiums</div>
            <div class="aeris-callout" style="font-size:0.84em;">
              All large PF1e D200 Master data piles (Custom Archetypes, Favored Class Bonuses, Workshop Recipes, Custom Craft Effects, Merchant Shops, Creator Rules, Harvest/Quick-Carve Rules, and World Compendiums) can be inspected, exported to a single JSON backup, or restored onto another Foundry server!
            </div>

            <div class="aeris-card" style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
              <div style="background:#11141c; padding:8px; border-radius:6px; border:1px solid var(--aeris-border); text-align:center;">
                <div class="aeris-field-label">Archetype Abilities Compendium</div>
                <strong style="font-size:1.2em; color:#d6b8ff;">${data.archCompCount || 0} Items</strong>
              </div>
              <div style="background:#11141c; padding:8px; border-radius:6px; border:1px solid var(--aeris-border); text-align:center;">
                <div class="aeris-field-label">Settings Data Footprint</div>
                <strong style="font-size:1.2em; color:var(--aeris-accent-strong);">${((vs.totalBytes || 0) / 1024).toFixed(1)} KB</strong>
              </div>
              <div style="background:#11141c; padding:8px; border-radius:6px; border:1px solid var(--aeris-border); text-align:center;">
                <div class="aeris-field-label">Tracked Storage Buckets</div>
                <strong style="font-size:1.2em; color:var(--aeris-success);">${entries.length} Buckets</strong>
              </div>
            </div>

            <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
              <strong style="color:var(--aeris-accent-strong); font-size:0.9em;">📚 Persistent World Compendiums (GM-Editable PF1e Items)</strong>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" id="hb-vault-open-arch-comp" class="aeris-btn-primary" style="padding:7px 12px;">🧬 Open / Seed Archetype Abilities Compendium</button>
                <button type="button" id="hb-vault-open-tools-comp" class="aeris-btn-mini" style="padding:7px 12px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">🛠️ Open / Seed Artisan Tools Compendium</button>
              </div>
            </div>

            <div class="aeris-card" style="display:flex; flex-direction:column; gap:5px; font-size:0.82em;">
              <strong style="color:var(--aeris-accent-strong);">📊 Storage Breakdown by Setting Bucket</strong>
              ${entries.map(([k, info]) => `
                <div style="display:flex; justify-content:space-between; padding:4px 6px; border-bottom:1px solid rgba(255,255,255,0.06);">
                  <code>${escHtml(k)}</code>
                  <span style="color:var(--aeris-text-muted);">${info.count !== null ? `${info.count} entries · ` : ""}${(info.bytes / 1024).toFixed(2)} KB</span>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:0.95; gap:10px;">
            <div class="aeris-section-title">📤 Backup &amp; 📥 Restore Full World Vault (JSON)</div>
            <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
              <p style="margin:0; font-size:0.83em; color:var(--aeris-text-muted);">Export every custom archetype, FCB, recipe, merchant shop, craft modifier, harvest config, and creator rule into one portable JSON snapshot.</p>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" id="hb-vault-download-btn" class="aeris-btn-primary" style="padding:7px 14px;">💾 Download Backup (.json)</button>
                <button type="button" id="hb-vault-copy-btn" class="aeris-btn-mini" style="padding:7px 12px;">📋 Copy JSON to Clipboard</button>
              </div>
            </div>

            <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px; flex:1;">
              <label class="aeris-field-label">Restore from JSON Backup (Paste JSON or Choose File)</label>
              <input type="file" id="hb-vault-file-input" accept=".json,application/json" style="font-size:0.82em;">
              <textarea id="hb-vault-import-text" rows="10" placeholder="Paste an exported PF1e D200 Master Data Vault JSON backup here..." style="width:100%; background:#0e1118; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:7px; font-family:monospace; font-size:0.78em;"></textarea>
              <label style="display:flex; align-items:center; gap:6px; font-size:0.82em; cursor:pointer;">
                <input type="checkbox" id="hb-vault-merge-cb" checked>
                <span>Merge with existing custom lists (uncheck to overwrite completely)</span>
              </label>
              <button type="button" id="hb-vault-restore-btn" class="aeris-btn-magic" style="padding:8px 14px;">📥 Restore World Data Vault</button>
            </div>
          </div>
        </div>
      `;
    }

    wrapper.innerHTML = `
      <nav class="aeris-tab-bar">
        <button type="button" class="hb-tab-btn aeris-tab-btn ${activeTab === "archetypes" ? "active" : ""}" data-tab="archetypes">🧬 Archetypes (${customArchetypes.length})</button>
        <button type="button" class="hb-tab-btn aeris-tab-btn ${activeTab === "fcb" ? "active" : ""}" data-tab="fcb">⭐ Favored Class Bonuses (${customFcbs.length})</button>
        <button type="button" class="hb-tab-btn aeris-tab-btn tab-magic ${activeTab === "craftRules" ? "active" : ""}" data-tab="craftRules">⚒️ Custom Craft Effects (${customCraftRules.length})</button>
        <button type="button" class="hb-tab-btn aeris-tab-btn ${activeTab === "vault" ? "active" : ""}" data-tab="vault">💾 Data Vault &amp; Compendiums</button>
      </nav>
      ${bodyHtml}
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _readCraftEffectForm(root) {
    const label = root.querySelector("#hb-cr-label")?.value?.trim() || "";
    const rawPattern = root.querySelector("#hb-cr-pattern")?.value?.trim() || "";
    const escapedDefault = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return {
      enabled: true,
      label: label || "Custom Craft Modifier",
      pattern: rawPattern || escapedDefault,
      scope: root.querySelector("#hb-cr-scope")?.value || "all",
      requireEquipped: Boolean(root.querySelector("#hb-cr-equipped")?.checked),
      bypassCaps: Boolean(root.querySelector("#hb-cr-bypass")?.checked),
      checkBonus: Number(root.querySelector("#hb-cr-check")?.value || 0),
      speedBonus: Number(root.querySelector("#hb-cr-speed")?.value || 0),
      dcReduction: Number(root.querySelector("#hb-cr-dc")?.value || 0),
      goldDiscountPct: Number(root.querySelector("#hb-cr-disc")?.value || 0),
      extraStrikes: Number(root.querySelector("#hb-cr-strikes")?.value || 0),
      boonRangeBonus: Number(root.querySelector("#hb-cr-boon")?.value || 0),
      backlashReduction: Number(root.querySelector("#hb-cr-backlash")?.value || 0),
      tierBias: Number(root.querySelector("#hb-cr-tier")?.value || 0),
      batchYieldBonus: Number(root.querySelector("#hb-cr-yield")?.value || 0),
      unlocksMagicCrafting: Boolean(root.querySelector("#hb-cr-umagic")?.checked),
      unlocksWondrous: Boolean(root.querySelector("#hb-cr-uwond")?.checked),
      note: root.querySelector("#hb-cr-note")?.value?.trim() || ""
    };
  }

  _onRender() {
    const root = this.element;
    if (!root) return;

    root.querySelectorAll(".hb-tab-btn").forEach(btn => btn.addEventListener("click", () => {
      this.activeTab = btn.dataset.tab;
      this.searchTerm = "";
      this.render();
    }));

    root.querySelector("#hb-search-input")?.addEventListener("input", e => {
      this.searchTerm = e.target.value;
      this.render();
    });

    // ── ARCHETYPE HANDLERS ──
    root.querySelector("#hb-arch-cancel-edit")?.addEventListener("click", () => {
      this.editingArchId = null;
      this.render();
    });

    root.querySelector("#hb-arch-save-btn")?.addEventListener("click", async () => {
      const baseClass = root.querySelector("#hb-arch-class")?.value?.trim();
      const name = root.querySelector("#hb-arch-name")?.value?.trim();
      if (!baseClass || !name) return ui.notifications.warn("Base Class and Archetype Name are required.");
      const overrides = {};
      const ovHd = root.querySelector("#hb-arch-ov-hd")?.value;
      const ovBab = root.querySelector("#hb-arch-ov-bab")?.value;
      const ovSkills = root.querySelector("#hb-arch-ov-skills")?.value;
      const ovCaster = root.querySelector("#hb-arch-ov-caster")?.value;
      const ovCastAb = root.querySelector("#hb-arch-ov-castab")?.value;
      const ovPsys = root.querySelector("#hb-arch-ov-psys")?.value;
      if (ovHd) overrides.hd = Number(ovHd);
      if (ovBab) overrides.bab = ovBab;
      if (ovSkills) overrides.skillsPerLevel = Number(ovSkills);
      if (ovCaster === "true") overrides.isCaster = true;
      else if (ovCaster === "false") overrides.isCaster = false;
      if (ovCastAb) overrides.castingAbility = ovCastAb;
      if (ovPsys) overrides.powerSystem = ovPsys;

      const entry = {
        id: this.editingArchId || makeId("gmarch"),
        baseClass,
        name,
        publisher: root.querySelector("#hb-arch-pub")?.value?.trim() || "GM Homebrew",
        is3pp: Boolean(root.querySelector("#hb-arch-3pp")?.checked),
        replaces: String(root.querySelector("#hb-arch-replaces")?.value || "").split(/[;,]+/).map(s => s.trim()).filter(Boolean),
        summary: root.querySelector("#hb-arch-summary")?.value?.trim() || `${baseClass} custom archetype.`,
        overrides
      };

      const list = this._getCustomArchetypes();
      const idx = list.findIndex(a => a.id === entry.id);
      if (idx >= 0) list[idx] = entry;
      else list.push(entry);
      await game.settings.set(MODULE_ID, "customArchetypes", list);
      this.editingArchId = null;
      ui.notifications.info(`🧬 Saved archetype "${entry.name}" (${entry.baseClass})!`);
      if (this.onChanged) this.onChanged();
      this.render();
    });

    root.querySelector("#hb-arch-bulk-import-btn")?.addEventListener("click", async () => {
      const raw = root.querySelector("#hb-arch-bulk-text")?.value || "";
      const defaultBaseClass = root.querySelector("#hb-arch-imp-class")?.value?.trim() || "Fighter";
      const defaultPublisher = root.querySelector("#hb-arch-imp-pub")?.value?.trim() || "GM Imported";
      try {
        const parsed = parseBulkArchetypeText(raw, { defaultBaseClass, defaultPublisher });
        if (!parsed.length) return ui.notifications.warn("No archetypes found in pasted text.");
        const list = this._getCustomArchetypes();
        const existingKeys = new Set(list.map(a => `${a.baseClass.toLowerCase()}::${a.name.toLowerCase()}`));
        let added = 0;
        for (const a of parsed) {
          const k = `${a.baseClass.toLowerCase()}::${a.name.toLowerCase()}`;
          if (existingKeys.has(k)) continue;
          existingKeys.add(k);
          list.push(a);
          added++;
        }
        await game.settings.set(MODULE_ID, "customArchetypes", list);
        ui.notifications.info(`📥 Imported ${added} new archetype(s) (${parsed.length - added} duplicates skipped)!`);
        if (this.onChanged) this.onChanged();
        this.render();
      } catch (err) {
        ui.notifications.error(`Import parse error: ${err.message}`);
      }
    });

    root.querySelector("#hb-arch-compendium-import-btn")?.addEventListener("click", async () => {
      const col = root.querySelector("#hb-arch-compendium-sel")?.value;
      if (!col) return ui.notifications.warn("Select a Foundry compendium pack first.");
      const pack = game.packs.get(col);
      if (!pack) return ui.notifications.error("Compendium pack not found.");
      const defaultBaseClass = root.querySelector("#hb-arch-imp-class")?.value?.trim() || "Fighter";
      const idx = await pack.getIndex({ fields: ["type", "system.subType", "system.associations", "system.description.value"] });
      const list = this._getCustomArchetypes();
      const existingKeys = new Set(list.map(a => `${a.baseClass.toLowerCase()}::${a.name.toLowerCase()}`));
      let added = 0;
      for (const e of idx) {
        const assocClasses = e.system?.associations?.classes;
        const detectedClass = Array.isArray(assocClasses) && assocClasses[0]
          ? (Array.isArray(assocClasses[0]) ? assocClasses[0][0] : assocClasses[0])
          : defaultBaseClass;
        const k = `${String(detectedClass).toLowerCase()}::${String(e.name).toLowerCase()}`;
        if (existingKeys.has(k)) continue;
        existingKeys.add(k);
        const plainDesc = String(e.system?.description?.value || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
        list.push({
          id: makeId("gmarch"),
          baseClass: String(detectedClass || defaultBaseClass),
          name: e.name,
          publisher: pack.metadata?.label || col,
          is3pp: !col.startsWith("pf1."),
          replaces: [],
          summary: plainDesc || `Imported from ${pack.metadata?.label || col}.`,
          overrides: {}
        });
        added++;
      }
      await game.settings.set(MODULE_ID, "customArchetypes", list);
      ui.notifications.info(`📦 Imported ${added} entries from "${pack.metadata?.label || col}"!`);
      if (this.onChanged) this.onChanged();
      this.render();
    });

    root.querySelector("#hb-arch-export-btn")?.addEventListener("click", async () => {
      const json = JSON.stringify(this._getCustomArchetypes(), null, 2);
      try { await navigator.clipboard.writeText(json); ui.notifications.info("📤 Copied custom archetypes JSON to clipboard!"); }
      catch (e) { console.log(json); ui.notifications.info("Exported custom archetypes JSON to browser console."); }
    });

    root.querySelectorAll(".hb-arch-edit-btn").forEach(btn => btn.addEventListener("click", () => {
      this.editingArchId = btn.dataset.id;
      this.render();
    }));
    root.querySelectorAll(".hb-arch-del-btn").forEach(btn => btn.addEventListener("click", async () => {
      const list = this._getCustomArchetypes().filter(a => a.id !== btn.dataset.id);
      await game.settings.set(MODULE_ID, "customArchetypes", list);
      if (this.onChanged) this.onChanged();
      this.render();
    }));
    root.querySelector("#hb-arch-clear-all")?.addEventListener("click", async () => {
      const ok = await DialogV2.confirm({ window: { title: "Clear Custom Archetypes" }, content: "<p>Delete ALL GM custom & imported archetypes?</p>" });
      if (!ok) return;
      await game.settings.set(MODULE_ID, "customArchetypes", []);
      if (this.onChanged) this.onChanged();
      this.render();
    });

    // ── FCB HANDLERS ──
    root.querySelector("#hb-fcb-cancel-edit")?.addEventListener("click", () => {
      this.editingFcbId = null;
      this.render();
    });

    root.querySelector("#hb-fcb-save-btn")?.addEventListener("click", async () => {
      const race = root.querySelector("#hb-fcb-race")?.value?.trim() || "Any";
      const className = root.querySelector("#hb-fcb-class")?.value?.trim() || "Any";
      const description = root.querySelector("#hb-fcb-desc")?.value?.trim();
      if (!description) return ui.notifications.warn("Bonus Description is required.");

      const entry = {
        id: this.editingFcbId || makeId("gmfcb"),
        race,
        className,
        label: root.querySelector("#hb-fcb-label")?.value?.trim() || `${race} ${className}`,
        source: root.querySelector("#hb-fcb-source")?.value?.trim() || "GM Homebrew",
        is3pp: Boolean(root.querySelector("#hb-fcb-3pp")?.checked),
        description
      };
      const list = this._getCustomFcbs();
      const idx = list.findIndex(f => f.id === entry.id);
      if (idx >= 0) list[idx] = entry;
      else list.push(entry);
      await game.settings.set(MODULE_ID, "customFavoredClassBonuses", list);
      this.editingFcbId = null;
      ui.notifications.info(`⭐ Saved Favored Class Bonus "${entry.label}"!`);
      if (this.onChanged) this.onChanged();
      this.render();
    });

    root.querySelector("#hb-fcb-bulk-import-btn")?.addEventListener("click", async () => {
      const raw = root.querySelector("#hb-fcb-bulk-text")?.value || "";
      const defaultRace = root.querySelector("#hb-fcb-imp-race")?.value?.trim() || "Any";
      const defaultSource = root.querySelector("#hb-fcb-imp-src")?.value?.trim() || "GM Imported";
      try {
        const parsed = parseBulkFcbText(raw, { defaultRace, defaultSource });
        if (!parsed.length) return ui.notifications.warn("No Favored Class Bonuses found in pasted text.");
        const list = this._getCustomFcbs();
        const existing = new Set(list.map(f => `${f.race.toLowerCase()}::${f.className.toLowerCase()}::${f.description.toLowerCase()}`));
        let added = 0;
        for (const f of parsed) {
          const k = `${f.race.toLowerCase()}::${f.className.toLowerCase()}::${f.description.toLowerCase()}`;
          if (existing.has(k)) continue;
          existing.add(k);
          list.push(f);
          added++;
        }
        await game.settings.set(MODULE_ID, "customFavoredClassBonuses", list);
        ui.notifications.info(`📥 Imported ${added} new Favored Class Bonus option(s)!`);
        if (this.onChanged) this.onChanged();
        this.render();
      } catch (err) {
        ui.notifications.error(`FCB import error: ${err.message}`);
      }
    });

    root.querySelector("#hb-fcb-export-btn")?.addEventListener("click", async () => {
      const json = JSON.stringify(this._getCustomFcbs(), null, 2);
      try { await navigator.clipboard.writeText(json); ui.notifications.info("📤 Copied custom FCBs JSON to clipboard!"); }
      catch (e) { console.log(json); ui.notifications.info("Exported custom FCBs JSON to browser console."); }
    });

    root.querySelectorAll(".hb-fcb-edit-btn").forEach(btn => btn.addEventListener("click", () => {
      this.editingFcbId = btn.dataset.id;
      this.render();
    }));
    root.querySelectorAll(".hb-fcb-del-btn").forEach(btn => btn.addEventListener("click", async () => {
      const list = this._getCustomFcbs().filter(f => f.id !== btn.dataset.id);
      await game.settings.set(MODULE_ID, "customFavoredClassBonuses", list);
      if (this.onChanged) this.onChanged();
      this.render();
    }));
    root.querySelector("#hb-fcb-clear-all")?.addEventListener("click", async () => {
      const ok = await DialogV2.confirm({ window: { title: "Clear Custom FCBs" }, content: "<p>Delete ALL GM custom & imported Favored Class Bonuses?</p>" });
      if (!ok) return;
      await game.settings.set(MODULE_ID, "customFavoredClassBonuses", []);
      if (this.onChanged) this.onChanged();
      this.render();
    });

    // ── CUSTOM CRAFT EFFECT RULE & ACTOR GRANT HANDLERS ──
    root.querySelector("#hb-rule-cancel-edit")?.addEventListener("click", () => {
      this.editingRuleId = null;
      this.render();
    });

    root.querySelector("#hb-cr-save-rule-btn")?.addEventListener("click", async () => {
      const fx = this._readCraftEffectForm(root);
      if (!fx.label || !fx.pattern) return ui.notifications.warn("Provide a Name / Label for this Craft Rule.");
      const cfg = getWorkshopGmConfig();
      const rules = Array.isArray(cfg.customAbilityRules) ? foundry.utils.deepClone(cfg.customAbilityRules) : [];
      const entry = { ...fx, id: this.editingRuleId || makeId("gmcr") };
      const idx = rules.findIndex(r => r.id === entry.id);
      if (idx >= 0) rules[idx] = entry;
      else rules.push(entry);
      await game.settings.set(MODULE_ID, "workshopGmConfig", { ...cfg, customAbilityRules: rules });
      this.editingRuleId = null;
      ui.notifications.info(`⚒️ Saved global GM Craft Rule "${entry.label}"!`);
      if (this.onChanged) this.onChanged();
      this.render();
    });

    root.querySelector("#hb-cr-grant-actor-btn")?.addEventListener("click", async () => {
      const actorId = root.querySelector("#hb-cr-target-actor")?.value;
      const actor = game.actors.get(actorId);
      if (!actor) return ui.notifications.warn("Select a target character first.");
      const grantType = root.querySelector("#hb-cr-grant-type")?.value || "equipment";
      const fx = this._readCraftEffectForm(root);
      const pills = formatCraftEffectPills(fx);
      const scopeLabel = CRAFT_EFFECT_SCOPE_CHOICES[fx.scope || "all"] || fx.scope;
      const itemData = {
        name: fx.label,
        type: grantType,
        img: grantType === "buff" ? "icons/svg/aura.svg" : grantType === "feat" ? "icons/svg/book.svg" : "icons/svg/chest.svg",
        system: {
          ...(grantType === "equipment" ? { subType: "wondrous", equipped: true, identified: true, quantity: 1, price: { base: 0, unit: "gp" }, weight: { value: 1 } } : {}),
          ...(grantType === "feat" ? { subType: "classFeat" } : {}),
          ...(grantType === "buff" ? { active: true } : {}),
          description: {
            value: `<p><strong>⚒️ D200 Crafting Effect (${escHtml(scopeLabel)}):</strong> ${escHtml(pills.join(" · ") || "Custom Workshop Modifier")}</p>${fx.note ? `<p>${escHtml(fx.note)}</p>` : ""}`
          }
        },
        flags: {
          [MODULE_ID]: {
            craftEffects: fx
          }
        }
      };
      await actor.createEmbeddedDocuments("Item", [itemData]);
      ui.notifications.info(`✨ Granted "${fx.label}" (${pills.join(", ")}) to ${actor.name}!`);
      if (this.onChanged) this.onChanged();
    });

    root.querySelectorAll(".hb-rule-edit-btn").forEach(btn => btn.addEventListener("click", () => {
      this.editingRuleId = btn.dataset.id;
      this.render();
    }));
    root.querySelectorAll(".hb-rule-del-btn").forEach(btn => btn.addEventListener("click", async () => {
      const cfg = getWorkshopGmConfig();
      const rules = (cfg.customAbilityRules || []).filter(r => r.id !== btn.dataset.id);
      await game.settings.set(MODULE_ID, "workshopGmConfig", { ...cfg, customAbilityRules: rules });
      if (this.onChanged) this.onChanged();
      this.render();
    }));

    // ── DATA VAULT & COMPENDIUM HANDLERS ──
    root.querySelector("#hb-vault-open-arch-comp")?.addEventListener("click", async () => {
      await ensureArchetypeAbilitiesCompendium({ openAfter: true, notify: true });
      this.render();
    });
    root.querySelector("#hb-vault-open-tools-comp")?.addEventListener("click", async () => {
      await game.aeris?.openArtisanToolsCompendium?.();
    });
    root.querySelector("#hb-vault-download-btn")?.addEventListener("click", () => {
      const json = AerisDataVault.exportAllToJson();
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pf1e-d200-master-vault-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      ui.notifications.info("💾 Downloaded PF1e D200 Master Data Vault backup!");
    });
    root.querySelector("#hb-vault-copy-btn")?.addEventListener("click", async () => {
      const json = AerisDataVault.exportAllToJson();
      try {
        await navigator.clipboard.writeText(json);
        ui.notifications.info("📋 Copied full Data Vault JSON backup to clipboard!");
      } catch (e) {
        console.log(json);
        ui.notifications.info("Exported Data Vault JSON to browser console.");
      }
    });
    root.querySelector("#hb-vault-file-input")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const ta = root.querySelector("#hb-vault-import-text");
        if (ta) ta.value = text;
        ui.notifications.info(`Loaded "${file.name}" — click "Restore World Data Vault" to apply.`);
      } catch (err) {
        ui.notifications.error(`Could not read file: ${err.message}`);
      }
    });
    root.querySelector("#hb-vault-restore-btn")?.addEventListener("click", async () => {
      const raw = root.querySelector("#hb-vault-import-text")?.value?.trim();
      if (!raw) return ui.notifications.warn("Paste a Data Vault JSON backup or select a .json file first.");
      const merge = Boolean(root.querySelector("#hb-vault-merge-cb")?.checked);
      try {
        const res = await AerisDataVault.importAllFromJson(raw, { merge });
        ui.notifications.info(`📥 Restored ${res.restoredKeys.length} Data Vault storage bucket(s)!`);
        if (this.onChanged) this.onChanged();
        this.render();
      } catch (err) {
        ui.notifications.error(`Vault restore failed: ${err.message}`);
      }
    });
  }
}

export function openGmHomebrewImporter(options = {}) {
  if (!game.user?.isGM) return ui.notifications.warn("Only the Gamemaster can open the Homebrew Builder & Importer.");
  new GmHomebrewImporterApp(options).render({ force: true });
}
