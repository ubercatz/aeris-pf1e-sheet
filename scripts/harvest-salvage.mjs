/**
 * @file scripts/harvest-salvage.mjs
 * Monster Harvesting Suite (Careful Extraction, Full Field Dress, Rushed Grab & Variance Trophy Roll)
 * + Workshop Physical Salvage & Arcane Disenchant Engine (Foundry v14.371 + PF1e v12.1 + D200 10x).
 */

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

// ─── MONSTER HARVESTING TABLES BY CREATURE TYPE, SUBTYPE & NAME ─────────────

const HARVEST_PROFILES = {
  dragon: [
    { key: "scales", label: "Dragon Scales / Hide", itemName: "Dragon Scales / Hide", price: 250, weight: 2.0, img: "icons/svg/shield.svg", baseQty: 2 },
    { key: "bone", label: "Dragonbone Rod Core", itemName: "Dragonbone Rod Core", price: 350, weight: 1.5, img: "icons/svg/sword.svg", baseQty: 1 },
    { key: "essence", label: "Elemental Dragon Essence", itemName: "Phoenix Ash / Flame Essence", price: 120, weight: 0.2, img: "icons/svg/fire.svg", baseQty: 2 }
  ],
  vermin: [
    { key: "venom", label: "Extracted Venom / Toxic Gland", itemName: "Extracted Venom / Toxic Root", price: 25, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2 },
    { key: "chitin", label: "Cured Chitin / Treated Hide", itemName: "Treated Leather", price: 12, weight: 1.5, img: "icons/svg/item-bag.svg", baseQty: 1 },
    { key: "silk", label: "Spinneret Silk / Sinew", itemName: "Fine Cloth / Silk", price: 15, weight: 0.4, img: "icons/svg/item-bag.svg", baseQty: 1 }
  ],
  elemental: [
    { key: "essence", label: "Elemental Catalyst Salt", itemName: "Brimstone & Phosphorus", price: 40, weight: 0.2, img: "icons/svg/fire.svg", baseQty: 2 },
    { key: "residue", label: "Arcane Residue", itemName: "Arcane Residue", price: 25, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 3 },
    { key: "crystal", label: "Focus Crystal / Quartz", itemName: "Focus Crystal / Quartz", price: 50, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 1 }
  ],
  undead: [
    { key: "umbral", label: "Shadowsilk / Umbral Dust", itemName: "Shadowsilk / Umbral Dust", price: 45, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 2 },
    { key: "residue", label: "Necrotic Arcane Residue", itemName: "Arcane Residue", price: 20, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 2 },
    { key: "salt", label: "Vitriol / Grave Salts", itemName: "Vitriol Salts / Brimstone", price: 15, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 1 }
  ],
  fey: [
    { key: "fey", label: "Astral Quartz / Fey Dust", itemName: "Astral Quartz", price: 80, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 2 },
    { key: "wood", label: "Fey Elderwood Core", itemName: "Fey Elderwood Core", price: 120, weight: 0.5, img: "icons/svg/chest.svg", baseQty: 1 },
    { key: "herb", label: "Sunblessed Herbs / Silverleaf", itemName: "Medicinal Herbs / Silverleaf", price: 25, weight: 0.2, img: "icons/svg/item-bag.svg", baseQty: 2 }
  ],
  construct: [
    { key: "metal", label: "Salvaged Steel / Mithral Ingot", itemName: "Steel Ingot", price: 15, weight: 2.0, img: "icons/commodities/metal/ingot-iron.webp", baseQty: 2 },
    { key: "core", label: "Pure Mana Crystal / Focus", itemName: "Pure Mana Crystal", price: 180, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 1 },
    { key: "residue", label: "Arcane Residue", itemName: "Arcane Residue", price: 25, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 3 }
  ],
  outsider: [
    { key: "essence", label: "Planar Astral Quartz", itemName: "Astral Quartz", price: 120, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 2 },
    { key: "residue", label: "Arcane Residue", itemName: "Arcane Residue", price: 25, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 4 },
    { key: "catalyst", label: "Purified Alkahest / Ichor", itemName: "Purified Alkahest", price: 90, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 1 }
  ],
  plant: [
    { key: "herb", label: "Medicinal Herbs / Silverleaf", itemName: "Medicinal Herbs / Silverleaf", price: 15, weight: 0.2, img: "icons/svg/item-bag.svg", baseQty: 3 },
    { key: "toxin", label: "Toxic Sap / Nightshade Root", itemName: "Extracted Venom / Toxic Root", price: 25, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2 },
    { key: "wood", label: "Darkwood / Heartwood Timber", itemName: "Darkwood Plank", price: 45, weight: 1.5, img: "icons/svg/chest.svg", baseQty: 1 }
  ],
  ooze: [
    { key: "acid", label: "Vitriol Salts / Caustic Bile", itemName: "Vitriol Salts / Brimstone", price: 20, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 3 },
    { key: "solvent", label: "Distilled Solvent / Alkahest", itemName: "Distilled Solvent", price: 12, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2 }
  ],
  magicalBeast: [
    { key: "hide", label: "Treated Beast Hide / Pelt", itemName: "Treated Leather", price: 18, weight: 1.5, img: "icons/svg/item-bag.svg", baseQty: 2 },
    { key: "organ", label: "Concentrated Alchemical Catalyst", itemName: "Concentrated Alchemical Catalyst", price: 35, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 1 },
    { key: "residue", label: "Arcane Residue", itemName: "Arcane Residue", price: 20, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 2 }
  ],
  animal: [
    { key: "hide", label: "Cured Hide / Treated Leather", itemName: "Treated Leather", price: 10, weight: 1.5, img: "icons/svg/item-bag.svg", baseQty: 2 },
    { key: "provisions", label: "Choice Meat / Provisions", itemName: "Trail Rations (Fresh Meat)", price: 5, weight: 2.0, img: "icons/svg/item-bag.svg", baseQty: 2 },
    { key: "venom", label: "Alchemical Gland / Venom", itemName: "Extracted Venom / Toxic Root", price: 20, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 1 }
  ]
};

export function detectCreatureHarvestTable(targetActor) {
  const sys = targetActor?.system || {};
  const name = String(targetActor?.name || "").toLowerCase();
  const racialCls = targetActor?.items?.find?.(i => i.type === "class" && i.system?.subType === "racial");
  const rawType = String(racialCls?.system?.creatureType || sys.traits?.creatureType || "").toLowerCase();
  const cr = Math.max(0.5, Number(sys.details?.cr?.total ?? sys.details?.cr?.base ?? 1));

  let category = "magicalBeast";
  if (/dragon|wyvern|drake|wyrm/.test(`${rawType} ${name}`)) category = "dragon";
  else if (/vermin|spider|scorpion|wasp|centipede|mantis|beetle|ant|snake|viper|adder/.test(`${rawType} ${name}`)) category = "vermin";
  else if (/elemental|fire|frost|ice|storm|air|earth|water/.test(`${rawType} ${name}`)) category = "elemental";
  else if (/undead|skeleton|zombie|ghoul|wight|wraith|vampire|lich|ghost|shadow/.test(`${rawType} ${name}`)) category = "undead";
  else if (/fey|nymph|dryad|pixie|sprite|redcap|satyr/.test(`${rawType} ${name}`)) category = "fey";
  else if (/construct|golem|clockwork|automaton|animated/.test(`${rawType} ${name}`)) category = "construct";
  else if (/outsider|demon|devil|angel|archon|daemon|elemental|genie/.test(`${rawType} ${name}`)) category = "outsider";
  else if (/plant|treant|shambling|fungus|myceloid|vine|tendriculos/.test(`${rawType} ${name}`)) category = "plant";
  else if (/ooze|slime|cube|jelly|pudding/.test(`${rawType} ${name}`)) category = "ooze";
  else if (/animal|wolf|bear|boar|lion|tiger|deer|elk|horse|eagle|shark/.test(`${rawType} ${name}`)) category = "animal";

  const baseEntries = (HARVEST_PROFILES[category] || HARVEST_PROFILES.magicalBeast).map(e => ({ ...e }));

  // Refine elemental / construct entries by name
  if (category === "elemental" || category === "dragon") {
    if (/cold|frost|ice|white|silver|winter/.test(name)) {
      const ess = baseEntries.find(e => e.key === "essence");
      if (ess) { ess.itemName = "Frostheart Crystal / Ice Essence"; ess.label = "Frostheart / Cryo Essence"; }
    } else if (/acid|black|copper|green/.test(name)) {
      const ess = baseEntries.find(e => e.key === "essence");
      if (ess) { ess.itemName = "Vitriol Salts / Brimstone"; ess.label = "Caustic Dragon Vitriol"; }
    }
  }
  if (category === "construct" && cr >= 8) {
    const met = baseEntries.find(e => e.key === "metal");
    if (met) { met.itemName = cr >= 12 ? "Adamantine Ingot" : "Mithral Ingot"; met.price = cr >= 12 ? 1500 : 500; }
  }

  const crMult = cr >= 12 ? 3 : cr >= 6 ? 2 : 1;
  const baseDc = Math.round(120 + (Math.min(20, cr) * 10));
  return { category, cr, crMult, baseDc, entries: baseEntries };
}

function getBestHarvestSkill(harvesterActor) {
  const candidates = [];
  const checkIds = [
    { rx: /^(sur|survival)$/i, label: "Survival" },
    { rx: /^(hea|heal)$/i, label: "Heal" },
    { rx: /^(kar|kdu|kna|kpl|kre|knw|knowledge)/i, label: "Knowledge" },
    { rx: /(alchem|poison|leather|craft)/i, label: "Craft" }
  ];
  for (const sk of (harvesterActor?.itemTypes?.skill || [])) {
    const hay = `${sk.system?.identifier || ""} ${sk.name || ""}`;
    for (const c of checkIds) {
      if (c.rx.test(hay)) {
        candidates.push({ label: sk.name || c.label, mod: Number(sk.system?.mod ?? 0) });
        break;
      }
    }
  }
  for (const key of ["sur", "hea", "kna", "kar", "kdu", "kpl", "kre"]) {
    const s = harvesterActor?.system?.skills?.[key];
    if (s && Number.isFinite(Number(s.mod))) {
      candidates.push({ label: s.name || key.toUpperCase(), mod: Number(s.mod) });
    }
  }
  candidates.sort((a, b) => b.mod - a.mod);
  return candidates[0] || { label: "Survival", mod: Number(harvesterActor?.system?.abilities?.wis?.mod ?? 0) };
}

// ─── MONSTER HARVESTING APPLICATIONV2 ───────────────────────────────────────

export class MonsterHarvestApp extends ApplicationV2 {
  constructor(harvesterActor, targetTokenOrActor, options = {}) {
    super(options);
    this.harvester = harvesterActor;
    this.targetToken = targetTokenOrActor?.documentName === "Token" ? targetTokenOrActor : (targetTokenOrActor?.document || null);
    this.targetActor = targetTokenOrActor?.actor || targetTokenOrActor;
    this.mode = "full"; // "targeted" | "full" | "rushed"
    this.selectedEntryKey = "";
    this.includeTrophyDrop = false;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-monster-harvest",
    window: {
      title: "🦴 Monster Harvesting & Field Salvage",
      icon: "fas fa-skull",
      resizable: true
    },
    position: { width: 640, height: 590 },
    classes: ["aeris-workshop-app"]
  };

  async _prepareContext() {
    const table = detectCreatureHarvestTable(this.targetActor);
    if (!this.selectedEntryKey && table.entries.length > 0) {
      this.selectedEntryKey = table.entries[0].key;
    }
    const skill = getBestHarvestSkill(this.harvester);
    const alreadyHarvested = Boolean(
      this.targetToken?.getFlag?.(MODULE_ID, "harvested")
      || this.targetActor?.getFlag?.(MODULE_ID, "harvested")
    );
    return {
      harvester: this.harvester,
      targetActor: this.targetActor,
      table,
      skill,
      mode: this.mode,
      selectedEntryKey: this.selectedEntryKey,
      includeTrophyDrop: this.includeTrophyDrop,
      alreadyHarvested,
      isGM: game.user.isGM
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    const { table, skill } = data;
    const modeDc = data.mode === "targeted" ? table.baseDc - 20 : data.mode === "rushed" ? table.baseDc + 40 : table.baseDc;

    wrapper.innerHTML = `
      <div class="aeris-card" style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <img src="${escHtml(data.targetActor?.img || "icons/svg/skull.svg")}" width="42" height="42" style="border-radius:6px; border:1px solid var(--aeris-accent);" />
          <div>
            <strong style="font-size:1.08em; color:var(--aeris-accent-strong);">${escHtml(data.targetActor?.name || "Creature")}</strong>
            <div style="font-size:0.8em; color:var(--aeris-text-muted);">Type: <strong>${escHtml(table.category.toUpperCase())}</strong> · CR ${table.cr} · Base Harvest DC ${table.baseDc}</div>
          </div>
        </div>
        <div style="text-align:right; font-size:0.82em;">
          <div>Harvester: <strong>${escHtml(data.harvester?.name || "")}</strong></div>
          <div style="color:var(--aeris-success);">Best Skill: ${escHtml(skill.label)} (${skill.mod >= 0 ? "+" : ""}${skill.mod})</div>
        </div>
      </div>

      ${data.alreadyHarvested ? `
        <div class="aeris-callout" style="border-left-color:var(--aeris-danger); display:flex; justify-content:space-between; align-items:center;">
          <span>⚠️ This creature has already been harvested.</span>
          ${data.isGM ? `<button type="button" id="mh-reset-flag-btn" class="aeris-btn-mini">🔄 GM Reset Harvest</button>` : ""}
        </div>
      ` : ""}

      <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
        <label class="aeris-field-label">Choose Field Harvesting Method</label>
        <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px;">
          <button type="button" class="mh-mode-btn aeris-btn-mini" data-mode="targeted" style="padding:8px; text-align:left; ${data.mode === "targeted" ? "border-color:var(--aeris-accent); background:var(--aeris-bg-selected);" : ""}">
            <strong>🗡️ Careful Extract</strong><br/>
            <span style="font-size:0.82em; color:var(--aeris-text-muted);">DC ${table.baseDc - 20} (-20) · Focus 1 reagent (+50% yield)</span>
          </button>
          <button type="button" class="mh-mode-btn aeris-btn-mini" data-mode="full" style="padding:8px; text-align:left; ${data.mode === "full" ? "border-color:var(--aeris-accent); background:var(--aeris-bg-selected);" : ""}">
            <strong>⚒️ Full Field Dress</strong><br/>
            <span style="font-size:0.82em; color:var(--aeris-text-muted);">DC ${table.baseDc} · Harvest all reagents (15 min)</span>
          </button>
          <button type="button" class="mh-mode-btn aeris-btn-mini" data-mode="rushed" style="padding:8px; text-align:left; ${data.mode === "rushed" ? "border-color:var(--aeris-accent); background:var(--aeris-bg-selected);" : ""}">
            <strong>⚡ Rushed Grab</strong><br/>
            <span style="font-size:0.82em; color:var(--aeris-text-muted);">DC ${table.baseDc + 40} (+40) · 1 min, 50% yield</span>
          </button>
        </div>
      </div>

      <div class="aeris-card" style="flex:1; display:flex; flex-direction:column; gap:6px;">
        <label class="aeris-field-label">Harvestable Workshop Materials (${data.mode === "targeted" ? "Click one to target" : "All eligible"})</label>
        <div style="display:flex; flex-direction:column; gap:5px;">
          ${table.entries.map(e => {
            const qtyEst = Math.max(1, Math.round(e.baseQty * table.crMult * (data.mode === "targeted" ? 1.5 : data.mode === "rushed" ? 0.5 : 1)));
            const isSel = data.mode === "targeted" && data.selectedEntryKey === e.key;
            return `
              <div class="aeris-list-row mh-entry-row ${isSel ? "selected" : ""}" data-key="${e.key}" style="justify-content:space-between; cursor:${data.mode === "targeted" ? "pointer" : "default"}; opacity:${data.mode === "targeted" && !isSel ? 0.55 : 1};">
                <div style="display:flex; align-items:center; gap:8px;">
                  <img src="${e.img}" width="24" height="24" />
                  <div>
                    <div class="aeris-row-title">${escHtml(e.itemName)}</div>
                    <div class="aeris-row-sub">${escHtml(e.label)} · ~${e.price} GP each</div>
                  </div>
                </div>
                <span class="aeris-price-badge">Est. ×${qtyEst}</span>
              </div>
            `;
          }).join("")}
        </div>
        ${data.isGM ? `
          <label style="display:flex; align-items:center; gap:6px; margin-top:6px; font-size:0.84em; cursor:pointer; color:#f5c542;">
            <input type="checkbox" id="mh-trophy-cb" ${data.includeTrophyDrop ? "checked" : ""}>
            <span>🎲 GM Bonus: Also roll a CR-scaled D200 Variance Trophy / Relic Drop on success!</span>
          </label>
        ` : ""}
      </div>

      <button type="button" id="mh-execute-btn" class="aeris-btn-primary" ${data.alreadyHarvested && !data.isGM ? "disabled" : ""} style="padding:10px;">
        🦴 Roll ${escHtml(skill.label)} (1d200 + ${skill.mod} vs DC ${modeDc}) &amp; Harvest
      </button>
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _onRender() {
    const root = this.element;
    if (!root) return;
    root.querySelectorAll(".mh-mode-btn").forEach(btn => btn.addEventListener("click", () => {
      this.mode = btn.dataset.mode;
      this.render();
    }));
    root.querySelectorAll(".mh-entry-row").forEach(row => row.addEventListener("click", () => {
      if (this.mode !== "targeted") return;
      this.selectedEntryKey = row.dataset.key;
      this.render();
    }));
    root.querySelector("#mh-trophy-cb")?.addEventListener("change", e => {
      this.includeTrophyDrop = e.target.checked;
    });
    root.querySelector("#mh-reset-flag-btn")?.addEventListener("click", async () => {
      if (this.targetToken?.unsetFlag) await this.targetToken.unsetFlag(MODULE_ID, "harvested");
      if (this.targetActor?.unsetFlag) await this.targetActor.unsetFlag(MODULE_ID, "harvested");
      ui.notifications.info("Reset harvest state on creature.");
      this.render();
    });
    root.querySelector("#mh-execute-btn")?.addEventListener("click", async () => {
      const table = detectCreatureHarvestTable(this.targetActor);
      const skill = getBestHarvestSkill(this.harvester);
      const dc = this.mode === "targeted" ? table.baseDc - 20 : this.mode === "rushed" ? table.baseDc + 40 : table.baseDc;

      const roll = await new Roll("1d200 + @mod", { mod: skill.mod }).evaluate();
      const total = roll.total;
      const mos = total - dc;
      const dieRes = roll.terms[0]?.results?.[0]?.result ?? (total - skill.mod);

      let yieldMult = 0;
      let outcomeTitle = "Ruined Harvest";
      if (mos >= 50 || dieRes >= 191) { yieldMult = 1.5; outcomeTitle = "🌟 Pristine Extraction (+50% Yield!)"; }
      else if (mos >= 0) { yieldMult = 1.0; outcomeTitle = "✔️ Clean Harvest"; }
      else if (mos > -40 && dieRes > 10) { yieldMult = 0.5; outcomeTitle = "⚠️ Partial / Rough Harvest (50% Yield)"; }

      const pickedEntries = this.mode === "targeted"
        ? table.entries.filter(e => e.key === this.selectedEntryKey)
        : table.entries;

      const gainedItems = [];
      if (yieldMult > 0) {
        const modeMult = this.mode === "targeted" ? 1.5 : this.mode === "rushed" ? 0.5 : 1.0;
        for (const e of pickedEntries) {
          const qty = Math.max(1, Math.round(e.baseQty * table.crMult * modeMult * yieldMult));
          const existing = this.harvester.items.find(i => i.name.toLowerCase() === e.itemName.toLowerCase() && i.type === "loot");
          if (existing) {
            await existing.update({ "system.quantity": (existing.system?.quantity ?? 1) + qty });
          } else {
            await this.harvester.createEmbeddedDocuments("Item", [{
              name: e.itemName,
              type: "loot",
              img: e.img,
              system: {
                subType: "tradeGoods",
                quantity: qty,
                price: { base: e.price, unit: "gp" },
                weight: { value: e.weight },
                identified: true,
                description: { value: `<p>Harvested from <strong>${escHtml(this.targetActor.name)}</strong> (${table.category}). Ready for use in Artisan's Workbench.</p>` }
              }
            }]);
          }
          gainedItems.push(`${qty}× ${e.itemName}`);
        }

        // Optional GM Variance Trophy / Gear Drop
        if (this.includeTrophyDrop && game.user.isGM && mos >= 0) {
          const trophyEnh = table.cr >= 12 ? 3 : table.cr >= 7 ? 2 : table.cr >= 3 ? 1 : 0;
          const trophyBase = {
            name: `${this.targetActor.name} Trophy Fangblade`,
            type: "weapon",
            img: "icons/svg/sword.svg",
            system: {
              quantity: 1,
              masterwork: true,
              price: { base: Math.max(320, trophyEnh * trophyEnh * 2000 + 320), unit: "gp" },
              weight: { value: 2 },
              identified: true,
              actions: [{ _id: foundry.utils.randomID(16), name: "Attack", activation: { type: "attack", cost: 1 }, actionType: "mwak", damage: { parts: [{ formula: "1d60", types: ["piercing"] }] }, ability: { attack: "str", damage: "str", critRange: 191, critMult: 2 } }]
            }
          };
          const { itemData, profile } = applyGranularRollVarianceToItem(trophyBase, { tierBias: 0.4, baseEnh: trophyEnh, isD200: true, source: `Harvested from ${this.targetActor.name}` });
          await this.harvester.createEmbeddedDocuments("Item", [itemData]);
          gainedItems.push(`🎲 ${itemData.name} (${profile.overallPct}%)`);
        }
      }

      try {
        if (this.targetToken?.setFlag) await this.targetToken.setFlag(MODULE_ID, "harvested", true);
        else if (this.targetActor?.setFlag) await this.targetActor.setFlag(MODULE_ID, "harvested", true);
      } catch (e) {}

      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.harvester }),
        content: `
          <div class="pf1 chat-card" style="padding:8px; border-left:4px solid ${yieldMult > 0 ? "#2ecc71" : "#e74c3c"};">
            <strong>🦴 Monster Harvest: ${escHtml(this.targetActor.name)}</strong>
            <div style="font-size:0.85em; margin:3px 0;"><strong>${escHtml(this.harvester.name)}</strong> rolled ${escHtml(skill.label)} <code>1d200(${dieRes}) + ${skill.mod} = ${total}</code> vs DC ${dc} — <strong>${outcomeTitle}</strong></div>
            ${gainedItems.length ? `<div style="font-size:0.85em;"><strong>Harvested:</strong> ${gainedItems.map(escHtml).join(", ")}</div>` : `<div style="font-size:0.85em; color:#c0392b;">The specimen was spoiled during extraction.</div>`}
          </div>
        `
      });

      this.close();
    });
  }
}

export function openMonsterHarvestDialog() {
  const targeted = Array.from(game.user?.targets || [])[0];
  const controlled = canvas?.tokens?.controlled || [];
  let targetTok = targeted || controlled.find(t => t.actor?.type === "npc");
  let harvester = controlled.find(t => t.actor?.type === "character")?.actor
    || game.user?.character
    || (game.actors?.contents || []).find(a => a.type === "character" && a.isOwner);

  if (!targetTok) {
    return ui.notifications.warn("Target (press T) or select a monster/NPC token on the canvas to harvest!");
  }
  if (!harvester) {
    harvester = controlled[0]?.actor;
  }
  if (!harvester) {
    return ui.notifications.warn("Select or assign a character to perform the harvest.");
  }
  new MonsterHarvestApp(harvester, targetTok).render({ force: true });
}

// ─── WORKSHOP PHYSICAL SALVAGE & ARCANE DISENCHANT ENGINE ───────────────────

/**
 * Computes expected material & arcane residue returns for Salvaging or Disenchanting an item.
 */
export function evaluateItemSalvagePreview(item) {
  if (!item) return null;
  const name = String(item.name || "").toLowerCase();
  const type = String(item.type || "").toLowerCase();
  const enh = Number(item.system?.enh ?? item.system?.armor?.enh ?? 0);
  const enhTier = enh >= 10 ? Math.floor(enh / 10) : enh;
  const cl = Number(item.system?.cl || 0);
  const priceGp = Number(item.system?.price?.base ?? item.system?.price ?? 0);
  const weight = Math.max(0.5, Number(item.system?.weight?.value ?? 2));
  const isMagic = enhTier > 0 || cl > 0 || String(item.system?.subType || "").toLowerCase() === "wondrous" || Boolean(item.system?.aura?.school);

  // Physical Salvage yield
  let matName = "Steel Ingot";
  let matPrice = 5;
  let matImg = "icons/commodities/metal/ingot-iron.webp";
  if (/adamantine/.test(name)) { matName = "Adamantine Ingot"; matPrice = 1500; }
  else if (/mithral/.test(name)) { matName = "Mithral Ingot"; matPrice = 500; matImg = "icons/commodities/metal/ingot-silver.webp"; }
  else if (/cold\s*iron/.test(name)) { matName = "Cold Iron Ingot"; matPrice = 50; }
  else if (/silver/.test(name)) { matName = "Alchemical Silver Bar"; matPrice = 25; matImg = "icons/commodities/metal/ingot-silver.webp"; }
  else if (/dragonhide|dragon\s*scale/.test(name)) { matName = "Dragon Scales / Hide"; matPrice = 250; matImg = "icons/svg/shield.svg"; }
  else if (/darkwood/.test(name)) { matName = "Darkwood Plank"; matPrice = 50; matImg = "icons/svg/chest.svg"; }
  else if (/\b(leather|hide|boot|glove|belt|bag|cloak|robe|cloth|silk)\b/.test(name)) { matName = "Treated Leather"; matPrice = 4; matImg = "icons/svg/item-bag.svg"; }
  else if (/\b(bow|crossbow|club|staff|wood|spear|lute|harp|chest)\b/.test(name)) { matName = "Crafting Timber"; matPrice = 3; matImg = "icons/svg/chest.svg"; }

  const basePhysQty = Math.max(1, Math.min(6, Math.round(weight / 4) || 1));

  // Arcane Disenchant yield
  const residueQty = isMagic ? Math.max(2, (enhTier * 3) || Math.ceil(Math.sqrt(Math.max(50, priceGp) / 200))) : 0;
  let catalystItem = null;
  if (isMagic) {
    if (/flam|fire|ember|solar|phoenix/.test(name)) catalystItem = { name: "Ruby (Flaming Catalyst)", price: 250, img: "icons/svg/fire.svg" };
    else if (/frost|cold|ice|winter/.test(name)) catalystItem = { name: "Sapphire (Frost Catalyst)", price: 250, img: "icons/svg/aura.svg" };
    else if (/shock|lightning|storm|wing|fly/.test(name)) catalystItem = { name: "Topaz (Shock Catalyst)", price: 250, img: "icons/svg/lightning.svg" };
    else if (/corros|acid|venom|poison/.test(name)) catalystItem = { name: "Emerald (Corrosive Catalyst)", price: 250, img: "icons/svg/acid.svg" };
    else if (priceGp >= 6000 || cl >= 9 || enhTier >= 3) catalystItem = { name: "Pure Mana Crystal", price: 250, img: "icons/svg/aura.svg" };
  }

  return {
    item,
    isMagic,
    enhTier,
    cl,
    priceGp,
    salvageDc: 130 + (enhTier * 15),
    disenchantDc: 150 + (Math.max(enhTier, Math.ceil(cl / 2)) * 20),
    physical: { name: matName, qty: basePhysQty, price: matPrice, img: matImg },
    arcane: { residueQty, catalyst: catalystItem }
  };
}

export async function executeItemSalvageOrDisenchant(actor, item, { mode = "salvage", skillMod = 0, skillLabel = "Craft" } = {}) {
  const prev = evaluateItemSalvagePreview(item);
  if (!prev) return null;
  const dc = mode === "disenchant" ? prev.disenchantDc : prev.salvageDc;
  const roll = await new Roll("1d200 + @mod", { mod: skillMod }).evaluate();
  const dieRes = roll.terms[0]?.results?.[0]?.result ?? (roll.total - skillMod);
  const mos = roll.total - dc;
  const yieldMult = (mos >= 50 || dieRes >= 191) ? 1.5 : mos >= 0 ? 1.0 : 0.5;
  const isRefinedBonus = mos >= 60 || dieRes >= 191;

  const rewards = [];
  const grantLoot = async (name, qty, price, img) => {
    if (qty <= 0) return;
    const existing = actor.items.find(i => i.name.toLowerCase() === name.toLowerCase() && i.type === "loot");
    if (existing) {
      await existing.update({ "system.quantity": (existing.system?.quantity ?? 1) + qty });
    } else {
      await actor.createEmbeddedDocuments("Item", [{
        name,
        type: "loot",
        img: img || "icons/svg/item-bag.svg",
        system: { subType: "tradeGoods", quantity: qty, price: { base: price, unit: "gp" }, weight: { value: 0.5 }, identified: true }
      }]);
    }
    rewards.push(`${qty}× ${name}`);
  };

  if (mode === "disenchant" && prev.isMagic) {
    const resQty = Math.max(1, Math.round(prev.arcane.residueQty * yieldMult));
    await grantLoot("Arcane Residue", resQty, 5, "icons/svg/aura.svg");
    if (prev.arcane.catalyst && mos >= 0) {
      await grantLoot(prev.arcane.catalyst.name, 1, prev.arcane.catalyst.price, prev.arcane.catalyst.img);
    }
    // Also recover 1 unit of physical stock on high disenchant roll!
    if (mos >= 40) {
      await grantLoot(prev.physical.name, 1, prev.physical.price, prev.physical.img);
    }
  } else {
    const physQty = Math.max(1, Math.round(prev.physical.qty * yieldMult));
    const matLabel = (isRefinedBonus && /^(Steel|Mithral|Adamantine|Cold Iron|Crafting Timber|Treated Leather)/i.test(prev.physical.name))
      ? `Refined ${prev.physical.name}`
      : prev.physical.name;
    await grantLoot(matLabel, physQty, isRefinedBonus ? prev.physical.price * 2 : prev.physical.price, prev.physical.img);
    if (prev.isMagic && mos >= 0) {
      await grantLoot("Arcane Residue", Math.max(1, Math.floor(prev.arcane.residueQty * 0.5)), 5, "icons/svg/aura.svg");
    }
  }

  // Consume 1 unit of the salvaged/disenchanted item
  const curQty = Number(item.system?.quantity ?? 1);
  if (curQty <= 1) await item.delete();
  else await item.update({ "system.quantity": curQty - 1 });

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: `
      <div class="pf1 chat-card" style="padding:8px; border-left:4px solid ${mode === "disenchant" ? "#9b59b6" : "#e67e22"};">
        <strong>${mode === "disenchant" ? "🔮 Arcane Disenchant" : "♻️ Physical Salvage"}: ${escHtml(item.name)}</strong>
        <div style="font-size:0.84em; margin:3px 0;">${escHtml(actor.name)} rolled ${escHtml(skillLabel)} <code>1d200(${dieRes}) + ${skillMod} = ${roll.total}</code> vs DC ${dc}</div>
        <div style="font-size:0.85em;"><strong>Recovered:</strong> ${rewards.map(escHtml).join(", ")}</div>
      </div>
    `
  });

  return { rewards, roll, mos };
}
