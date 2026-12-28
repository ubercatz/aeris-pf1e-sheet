/**
 * @file modules/pf1-vital-anatomy/scripts/gm-control-center.mjs
 * GM-Only ApplicationV2 Control Center for PF1e Vital Anatomy & Paper Doll.
 */

import {
  MODULE_ID,
  DEFAULT_ANATOMY_GM_CONFIG,
  DEFAULT_REGION_DEFS,
  BODY_VISUAL_THEMES,
  IMMUNE_CREATURE_TYPE_OPTIONS,
  VITAL_ANATOMY_CHANGE_TARGETS,
  getAnatomyGmConfig,
  getEffectiveRegionDef
} from "./anatomy-config.mjs";
import { ILLUSTRATED_THEME_PATHS } from "./silhouette-themes.mjs";

const { ApplicationV2, DialogV2 } = foundry.applications.api;

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const DEBUFF_STAT_KEYS = [
  { key: "atk", label: "Atk" },
  { key: "ac", label: "AC" },
  { key: "fort", label: "Fort" },
  { key: "ref", label: "Ref" },
  { key: "will", label: "Will" },
  { key: "cmd", label: "CMD" },
  { key: "per", label: "Per" },
  { key: "acr", label: "Acr" },
  { key: "fly", label: "Fly" },
  { key: "speedPct", label: "Spd%" }
];

export class VitalAnatomyGmControlApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.cfg = foundry.utils.deepClone(getAnatomyGmConfig());
    this.activeTab = options.tab || "rules"; // "rules" | "regions" | "immunities"
    this.selectedRegionId = "rightArm";
  }

  static DEFAULT_OPTIONS = {
    id: "va-gm-control-center",
    window: {
      title: "⚙️ PF1e Vital Anatomy & Paper Doll — GM Control Center",
      icon: "fas fa-heart-pulse",
      resizable: true
    },
    position: {
      width: 920,
      height: 760
    },
    classes: ["va-gm-app"]
  };

  async _prepareContext() {
    if (!game.user?.isGM) return { forbidden: true };
    return {
      forbidden: false,
      cfg: this.cfg,
      activeTab: this.activeTab,
      selectedRegionId: this.selectedRegionId
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "va-gm-shell";
    if (data.forbidden) {
      wrapper.innerHTML = `<div class="va-gm-card">Only the Gamemaster can configure Vital Anatomy rules.</div>`;
      return wrapper;
    }

    const { cfg, activeTab, selectedRegionId } = data;
    let bodyHtml = "";

    if (activeTab === "rules") {
      bodyHtml = `
        <div class="va-gm-card">
          <h3>🛡️ Master Switches, Visual Style &amp; Paper-Doll Container</h3>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.88em;">
            <label><input type="checkbox" data-bool="enabled" ${cfg.enabled !== false ? "checked" : ""}> Enable Vital Anatomy System</label>
            <label><input type="checkbox" data-bool="enablePaperDoll" ${cfg.enablePaperDoll !== false ? "checked" : ""}> Show Docked Left Paper-Doll Panel on Sheets</label>
            <label><input type="checkbox" data-bool="hideEquippedFromInventory" ${cfg.hideEquippedFromInventory !== false ? "checked" : ""}> Move Equipped Gear Out of Native Inventory List</label>
            <label><input type="checkbox" data-bool="enableOnNpcs" ${cfg.enableOnNpcs !== false ? "checked" : ""}> Enable on NPC / Monster Sheets</label>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:8px; font-size:0.86em;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">⛶ Default Sheet Layout Mode (Toggle via ⛶ / ◧)</label>
              <select data-str="defaultLayoutMode" style="width:100%;">
                <option value="docked" ${(cfg.defaultLayoutMode || "docked") === "docked" ? "selected" : ""}>Docked Left Paper-Doll Sidebar</option>
                <option value="expanded" ${cfg.defaultLayoutMode === "expanded" ? "selected" : ""}>Expanded Full-Screen Vital Summary</option>
              </select>
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">🌙 Default Color Mode (Every Style Supports Dark &amp; Light!)</label>
              <select data-str="defaultColorMode" style="width:100%;">
                <option value="theme" ${(cfg.defaultColorMode || "theme") === "theme" ? "selected" : ""}>Theme Default (Cyberpunk/Basic Dark · Medical/Apothecary Light)</option>
                <option value="dark" ${cfg.defaultColorMode === "dark" ? "selected" : ""}>Force Dark Mode Across All Styles</option>
                <option value="light" ${cfg.defaultColorMode === "light" ? "selected" : ""}>Force Light Mode Across All Styles</option>
              </select>
            </div>
          </div>
          <div style="margin-top:8px;">
            <label style="display:block; font-weight:700; margin-bottom:4px; font-size:0.86em;">🎨 Default World Visual Theme for Body Health Regions (Players can also toggle locally on their sheet)</label>
            <div style="display:grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap:8px;">
              ${Object.values(BODY_VISUAL_THEMES).map(th => {
                const thumbSrc = ILLUSTRATED_THEME_PATHS[th.id] || "";
                return `
                  <div role="button" tabindex="0" class="va-theme-pick-btn ${cfg.visualTheme === th.id ? "is-active" : ""}" data-theme-id="${th.id}" style="padding:8px 6px; border-radius:6px; cursor:pointer; text-align:center; display:flex; flex-direction:column; align-items:center; gap:5px; height:auto; line-height:1.25; background:${cfg.visualTheme === th.id ? "rgba(242,207,132,0.18)" : "#111520"}; border:1.5px solid ${cfg.visualTheme === th.id ? "#f2cf84" : "#2d374e"}; color:#e6ecf7;">
                    ${thumbSrc
                      ? `<img src="${escHtml(thumbSrc)}" alt="${escHtml(th.shortLabel)}" style="width:72px; height:108px; object-fit:cover; border-radius:4px; border:1px solid #3d4a64; display:block;" />`
                      : `<div style="width:72px; height:108px; display:flex; align-items:center; justify-content:center; border-radius:4px; background:#0d111a; border:1px solid #3d4a64; font-size:28px;">🧍</div>`
                    }
                    <div style="font-weight:700; font-size:0.86em;">${th.icon} ${escHtml(th.shortLabel)}</div>
                    <div style="font-size:0.72em; opacity:0.78; line-height:1.25;">${escHtml(th.description)}</div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>

        <div class="va-gm-card">
          <h3>📉 Overlapping Health Pools, Negative Floor &amp; Continuous Debuff Ramp</h3>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; font-size:0.86em;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Negative Floor Scale (% of Base Max)</label>
              <input type="number" data-float-pct="negativeFloorMultiplier" value="${Math.round(Number(cfg.negativeFloorMultiplier ?? 1.0) * 100)}" min="20" max="300" step="5" style="width:100%;">
              <div style="font-size:0.8em; opacity:0.75; margin-top:2px;">Default: 100% (-100% of full-health region HP + dying bonuses).</div>
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Gradual Minor Debuff Starts Below (%)</label>
              <input type="number" data-int="gradualDebuffStartPct" value="${cfg.gradualDebuffStartPct ?? 100}" min="30" max="100" step="5" style="width:100%;">
              <div style="font-size:0.8em; opacity:0.75; margin-top:2px;">Default: 100% (starts scaling as soon as limb is directly injured).</div>
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Minor Debuff Reaches Full Strength At (%)</label>
              <input type="number" data-int="gradualDebuffPeakPct" value="${cfg.gradualDebuffPeakPct ?? 25}" min="5" max="75" step="5" style="width:100%;">
              <div style="font-size:0.8em; opacity:0.75; margin-top:2px;">Default: 25% of current effective max HP.</div>
            </div>
          </div>
        </div>

        <div class="va-gm-card">
          <h3>🎯 Targeted Strike (Called Shot) Action Economy</h3>
          <div style="display:grid; grid-template-columns: 1.4fr 1fr; gap:10px; font-size:0.86em;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Called Shots Per Round Rule</label>
              <select data-str="calledShotMode" style="width:100%;">
                <option value="once_per_round" ${cfg.calledShotMode === "once_per_round" ? "selected" : ""}>Once Per Round (Usable inside Full Attack; +Extra via Feats/Items)</option>
                <option value="stacking" ${cfg.calledShotMode === "stacking" ? "selected" : ""}>Multiple Allowed — Stacking Extra Penalty per Additional Shot</option>
                <option value="unlimited" ${cfg.calledShotMode === "unlimited" ? "selected" : ""}>Unlimited Called Shots (Standard Region Penalty Only)</option>
              </select>
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Extra Stacking Penalty (1x Scale · ×10 in D200)</label>
              <input type="number" data-int="stackingCalledShotPenalty1x" value="${cfg.stackingCalledShotPenalty1x ?? -2}" min="-10" max="0" step="1" style="width:100%;">
            </div>
          </div>
        </div>

        <div class="va-gm-card">
          <h3>🎲 Limb Trauma Saving Throws (PF1e Death-Save Style)</h3>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; font-size:0.86em;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Trauma Save Base DC (1x · ×10 in D200)</label>
              <input type="number" data-int="traumaSaveBaseDc1x" value="${cfg.traumaSaveBaseDc1x ?? 10}" min="5" max="25" style="width:100%;">
              <div style="font-size:0.8em; opacity:0.75; margin-top:2px;">Final DC = Base DC + |Limb Negative HP|.</div>
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Failed Save Limb Damage (D200 10x)</label>
              <input type="text" data-str="traumaSaveFailDamageD200" value="${escHtml(cfg.traumaSaveFailDamageD200 || "1d20")}" placeholder="e.g. 1d20" style="width:100%;">
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Failed Save Limb Damage (Classic 1x)</label>
              <input type="text" data-str="traumaSaveFailDamage1x" value="${escHtml(cfg.traumaSaveFailDamage1x || "1d2")}" placeholder="e.g. 1d2" style="width:100%;">
            </div>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:6px; font-size:0.86em;">
            <label><input type="checkbox" data-bool="autoPassTraumaOnHealOrStabilize" ${cfg.autoPassTraumaOnHealOrStabilize !== false ? "checked" : ""}> Healing or Stabilization Auto-Passes Trauma Save for Round</label>
            <label><input type="checkbox" data-bool="traumaSaveStabilizesOnPass" ${cfg.traumaSaveStabilizesOnPass === true ? "checked" : ""}> Passing Trauma Save Permanently Stabilizes Limb (OFF = Avoids Damage Only)</label>
            <label><input type="checkbox" data-bool="autoRollTraumaOnTurnStart" ${cfg.autoRollTraumaOnTurnStart !== false ? "checked" : ""}> Auto-Roll Trauma Saves at Start of Combatant's Turn</label>
          </div>
        </div>
      `;
    } else if (activeTab === "regions") {
      const regDef = getEffectiveRegionDef(selectedRegionId, cfg) || DEFAULT_REGION_DEFS.rightArm;
      const renderTierRow = (tierKey, tierLabel) => `
        <div style="background:#111520; border:1px solid #2a3348; border-radius:5px; padding:8px;">
          <strong style="display:block; margin-bottom:5px; color:#f2cf84; font-size:0.84em;">${tierLabel} (1x Baseline — Auto-Scales ×10 in D200)</strong>
          <div style="display:grid; grid-template-columns: repeat(5, 1fr); gap:6px; font-size:0.8em;">
            ${DEBUFF_STAT_KEYS.map(sk => `
              <div>
                <label style="display:block; opacity:0.8;">${sk.label}</label>
                <input type="number" class="va-reg-debuff-inp" data-tier="${tierKey}" data-stat="${sk.key}" value="${Number(regDef.debuffs?.[tierKey]?.[sk.key] || 0)}" style="width:100%;" />
              </div>
            `).join("")}
          </div>
        </div>
      `;

      bodyHtml = `
        <div class="va-gm-card">
          <h3>🦴 Region Health Percentages, Called Shot Penalties &amp; Editable Debuff Table</h3>
          <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
            <label style="font-weight:700;">Select Body Region:</label>
            <select id="va-reg-sel" style="min-width:220px;">
              ${Object.values(DEFAULT_REGION_DEFS).map(r => `<option value="${r.id}" ${r.id === selectedRegionId ? "selected" : ""}>${escHtml(r.label)} (${Math.round((getEffectiveRegionDef(r.id, cfg)?.pct || r.pct) * 100)}% HP${r.optional ? " · Optional" : ""})</option>`).join("")}
            </select>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:10px; font-size:0.86em;">
            <div>
              <label style="display:block; font-weight:700;">Max HP Percentage (%)</label>
              <input type="number" id="va-reg-pct" value="${Math.round((regDef.pct || 0.30) * 100)}" min="5" max="100" step="5" style="width:100%;">
            </div>
            <div>
              <label style="display:block; font-weight:700;">Called Shot Penalty (1x · ×10 in D200)</label>
              <input type="number" id="va-reg-cspen" value="${Number(regDef.calledShotPenalty1x ?? -3)}" min="-15" max="0" step="1" style="width:100%;">
            </div>
            <div>
              <label style="display:block; font-weight:700;">Display Label</label>
              <input type="text" id="va-reg-label" value="${escHtml(regDef.label)}" style="width:100%;">
            </div>
          </div>

          <div style="font-size:0.84em;">
            <label style="display:block; font-weight:700; margin-bottom:2px;">Optional Custom Image URL for ${escHtml(regDef.label)} (Leave blank to use active Visual Theme SVG)</label>
            <input type="text" id="va-reg-custom-img" value="${escHtml(cfg.customRegionImages?.[selectedRegionId] || "")}" placeholder="e.g. worlds/my-world/art/head-plate.webp" style="width:100%;">
          </div>

          ${renderTierRow("minor", "🟡 Minor / Gradual Peak Penalty (Ramps 100% → 25% of Current Max HP)")}
          ${renderTierRow("crippled", "🟠 Crippled Penalty (Triggered at 0 HP)")}
          ${renderTierRow("debilitated", "🔴 Debilitated / Lost Limb Penalty (Triggered at Negative Floor)")}
        </div>
      `;
    } else if (activeTab === "armor") {
      bodyHtml = `
        <div class="va-gm-card">
          <h3>🛡️ Localized Armor Trauma Styles (Optional — OFF by Default or Feat-Unlocked)</h3>
          <div style="font-size:0.86em;">
            <label style="display:block; font-weight:700; margin-bottom:4px;">Active Armor Trauma Mode</label>
            <select data-str="armorDamageMode" style="width:100%;">
              <option value="off" ${(cfg.armorDamageMode || "off") === "off" ? "selected" : ""}>OFF (Default — Armor provides normal AC only; individual feats using vitalAnatomyArmorHardnessPct still work!)</option>
              <option value="sectional_hp" ${cfg.armorDamageMode === "sectional_hp" ? "selected" : ""}>Style B — Localized Armor HP Pools &amp; Sectional AC Loss (Armor HP splits across Vital regions; Hardness applies first; 0 HP breaks that armor section!)</option>
              <option value="hardness_dr" ${cfg.armorDamageMode === "hardness_dr" ? "selected" : ""}>Style C — Armor Hardness Limb DR (Armor HP is ignored unless sundered; % of Armor Hardness reduces incoming limb damage!)</option>
            </select>
          </div>

          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px; margin-top:8px; font-size:0.86em;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Style B — Armor Section Absorption (% of Post-Hardness Hit)</label>
              <input type="number" data-int="armorSectionAbsorbPct" value="${cfg.armorSectionAbsorbPct ?? 100}" min="10" max="100" step="5" style="width:100%;">
              <div style="font-size:0.8em; opacity:0.75; margin-top:2px;">Default: 100% (armor section absorbs damage until broken, bleed-through hits limb).</div>
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Style C — Armor Hardness Applied as Limb DR (%)</label>
              <input type="number" data-int="armorHardnessLimbDrPct" value="${cfg.armorHardnessLimbDrPct ?? 100}" min="0" max="200" step="10" style="width:100%;">
              <div style="font-size:0.8em; opacity:0.75; margin-top:2px;">e.g. 50% = half armor hardness reduces limb trauma; 100% = full hardness. Stacks with <code>vitalAnatomyArmorHardnessPct</code>!</div>
            </div>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:8px; font-size:0.86em;">
            <label><input type="checkbox" data-bool="armorHardnessReducesGeneralHp" ${cfg.armorHardnessReducesGeneralHp === true ? "checked" : ""}> Style C: Hardness DR Also Reduces General HP (OFF = Limb Trauma Only)</label>
            <label><input type="checkbox" data-bool="armorModeRequireFeat" ${cfg.armorModeRequireFeat === true ? "checked" : ""}> Gate Style B/C Behind Actor Feats (e.g. "Armor Deflection", "Hardened Plates", or <code>vitalAnatomyArmorHardnessPct</code>)</label>
          </div>
        </div>

        <div class="va-gm-card">
          <h3>✨ Style A — Chance-Based Collateral Damage to Worn Magic / Slotted Items</h3>
          <p style="margin:0 0 6px; font-size:0.84em; opacity:0.82;">
            When a body region is struck (e.g. Head → Headband/Eyes, Arm → Ring/Bracers, Leg → Boots), rolls a % chance to deal collateral damage to an equipped item in that slot (reduced by item hardness).
          </p>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.86em; margin-bottom:8px;">
            <label><input type="checkbox" data-bool="itemDamageEnabled" ${cfg.itemDamageEnabled === true ? "checked" : ""}> Enable Chance-Based Worn Item Collateral Damage (OFF by Default)</label>
            <label><input type="checkbox" data-bool="itemDamageOnlyBelowHalf" ${cfg.itemDamageOnlyBelowHalf === true ? "checked" : ""}> Only Roll Collateral Damage When Region Drops ≤ 50% HP</label>
            <label><input type="checkbox" data-bool="itemDamageRequireFeat" ${cfg.itemDamageRequireFeat === true ? "checked" : ""}> Require Attacker Feat ("Gear Breaker" / "Item Sunder" / "Shatter Strike")</label>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; font-size:0.86em;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Base Collateral Hit Chance (%)</label>
              <input type="number" data-int="itemDamageChancePct" value="${cfg.itemDamageChancePct ?? 25}" min="1" max="100" step="5" style="width:100%;">
              <div style="font-size:0.8em; opacity:0.75; margin-top:2px;">Reduced by defender's <code>vitalAnatomyItemWardPct</code> bonuses.</div>
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Damage Dealt to Item (% of Hit Before Hardness)</label>
              <input type="number" data-int="itemDamagePctOfHit" value="${cfg.itemDamagePctOfHit ?? 50}" min="10" max="100" step="5" style="width:100%;">
            </div>
          </div>
        </div>
      `;
    } else {
      const immSet = new Set(cfg.immuneCreatureTypes || []);
      bodyHtml = `
        <div class="va-gm-card">
          <h3>🛡️ Creature Type Immunities (No Vital Regions / Immune to Called Shots)</h3>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; font-size:0.88em;">
            ${IMMUNE_CREATURE_TYPE_OPTIONS.map(opt => `
              <label><input type="checkbox" class="va-imm-cb" value="${opt.id}" ${immSet.has(opt.id) ? "checked" : ""}> ${escHtml(opt.label)}</label>
            `).join("")}
          </div>
          <div style="font-size:0.8em; opacity:0.75;">Individual creatures can also be overridden via the 🧬 Anatomy Preset button on their sheet's Paper-Doll panel.</div>
        </div>

        <div class="va-gm-card">
          <h3>✨ Native PF1e Item / Ability Change Targets (Plug Directly Into Any Item, Feat, or Buff!)</h3>
          <p style="margin:0; font-size:0.84em; opacity:0.85;">
            On any PF1e Item, Equipment, Feat, or Buff sheet → open the <strong>Changes</strong> tab and select <strong>Vital Anatomy</strong> in the Target dropdown to add bonuses to these stats natively:
          </p>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; font-size:0.82em;">
            ${Object.entries(VITAL_ANATOMY_CHANGE_TARGETS).map(([k, def]) => `
              <div style="background:#111520; border:1px solid #2b344a; border-radius:4px; padding:6px 8px;">
                <strong style="color:#f2cf84;">${escHtml(def.label)}</strong>
                <div style="font-family:monospace; font-size:0.9em; color:#9bb0d4;">Target Key: ${escHtml(k)}</div>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    }

    wrapper.innerHTML = `
      <nav class="va-gm-tabs">
        <button type="button" class="va-gm-tab-btn ${activeTab === "rules" ? "active" : ""}" data-tab="rules">⚙️ Core Rules &amp; Themes</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "armor" ? "active" : ""}" data-tab="armor">🛡️ Armor &amp; Item Trauma</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "regions" ? "active" : ""}" data-tab="regions">🦴 Regions &amp; Debuffs</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "immunities" ? "active" : ""}" data-tab="immunities">✨ Immunities &amp; PF1e Targets</button>
      </nav>
      <div class="va-gm-body">${bodyHtml}</div>
      <footer class="va-gm-footer">
        <button type="button" id="va-gm-reset-btn" class="va-btn-secondary" style="color:#ff9d9d;">↺ Reset to Defaults</button>
        <div style="display:flex; gap:8px;">
          <button type="button" id="va-gm-cancel-btn" data-action="close" class="va-btn-secondary">Cancel</button>
          <button type="button" id="va-gm-save-btn" class="va-btn-primary">💾 Save Vital Anatomy Rules</button>
        </div>
      </footer>
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _ensureRegionOverride(rId) {
    this.cfg.regionOverrides = this.cfg.regionOverrides || {};
    if (!this.cfg.regionOverrides[rId]) {
      const cur = getEffectiveRegionDef(rId, this.cfg);
      this.cfg.regionOverrides[rId] = {
        label: cur.label,
        pct: cur.pct,
        calledShotPenalty1x: cur.calledShotPenalty1x,
        debuffs: foundry.utils.deepClone(cur.debuffs)
      };
    }
    return this.cfg.regionOverrides[rId];
  }

  _onRender() {
    const root = this.element;
    if (!root || !game.user?.isGM) return;

    root.querySelectorAll(".va-gm-tab-btn").forEach(btn => btn.addEventListener("click", () => {
      this.activeTab = btn.dataset.tab;
      this.render();
    }));

    root.querySelectorAll("[data-bool]").forEach(cb => cb.addEventListener("change", () => {
      this.cfg[cb.dataset.bool] = cb.checked;
    }));
    root.querySelectorAll("[data-int]").forEach(inp => inp.addEventListener("change", () => {
      const v = parseInt(inp.value, 10);
      if (Number.isFinite(v)) this.cfg[inp.dataset.int] = v;
    }));
    root.querySelectorAll("[data-float-pct]").forEach(inp => inp.addEventListener("change", () => {
      const v = Number(inp.value);
      if (Number.isFinite(v)) this.cfg[inp.dataset.floatPct] = Math.max(0.1, v / 100);
    }));
    root.querySelectorAll("[data-str]").forEach(inp => {
      const ev = inp.tagName === "SELECT" ? "change" : "input";
      inp.addEventListener(ev, () => { this.cfg[inp.dataset.str] = inp.value; });
    });

    root.querySelectorAll(".va-theme-pick-btn").forEach(btn => btn.addEventListener("click", () => {
      this.cfg.visualTheme = btn.dataset.themeId;
      this.render();
    }));

    root.querySelector("#va-reg-custom-img")?.addEventListener("input", (e) => {
      this.cfg.customRegionImages = this.cfg.customRegionImages || {};
      const val = String(e.target.value || "").trim();
      if (!val) delete this.cfg.customRegionImages[this.selectedRegionId];
      else this.cfg.customRegionImages[this.selectedRegionId] = val;
    });

    root.querySelector("#va-reg-sel")?.addEventListener("change", (e) => {
      this.selectedRegionId = e.target.value;
      this.render();
    });
    root.querySelector("#va-reg-pct")?.addEventListener("change", (e) => {
      const ov = this._ensureRegionOverride(this.selectedRegionId);
      const v = Math.max(5, Math.min(100, Number(e.target.value) || 30));
      ov.pct = v / 100;
    });
    root.querySelector("#va-reg-cspen")?.addEventListener("change", (e) => {
      const ov = this._ensureRegionOverride(this.selectedRegionId);
      ov.calledShotPenalty1x = parseInt(e.target.value, 10) || 0;
    });
    root.querySelector("#va-reg-label")?.addEventListener("input", (e) => {
      const ov = this._ensureRegionOverride(this.selectedRegionId);
      ov.label = e.target.value;
    });
    root.querySelectorAll(".va-reg-debuff-inp").forEach(inp => inp.addEventListener("change", () => {
      const ov = this._ensureRegionOverride(this.selectedRegionId);
      const tier = inp.dataset.tier;
      const stat = inp.dataset.stat;
      ov.debuffs = ov.debuffs || { minor: {}, crippled: {}, debilitated: {} };
      ov.debuffs[tier] = ov.debuffs[tier] || {};
      const val = parseInt(inp.value, 10) || 0;
      if (val === 0) delete ov.debuffs[tier][stat];
      else ov.debuffs[tier][stat] = val;
    }));

    root.querySelectorAll(".va-imm-cb").forEach(cb => cb.addEventListener("change", () => {
      this.cfg.immuneCreatureTypes = Array.from(root.querySelectorAll(".va-imm-cb:checked")).map(x => x.value);
    }));

    root.querySelector("#va-gm-cancel-btn")?.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.close();
    });
    root.querySelector("#va-gm-reset-btn")?.addEventListener("click", async () => {
      const ok = await DialogV2.confirm({
        window: { title: "Reset Vital Anatomy Rules?" },
        content: "<p>Reset all Vital Anatomy region percentages, debuff tables, trauma save rules, and immunities back to defaults?</p>"
      });
      if (!ok) return;
      this.cfg = foundry.utils.deepClone(DEFAULT_ANATOMY_GM_CONFIG);
      this.render();
    });
    root.querySelector("#va-gm-save-btn")?.addEventListener("click", async () => {
      await game.settings.set(MODULE_ID, "vitalAnatomyConfig", foundry.utils.deepClone(this.cfg));
      ui.notifications.info("💾 Saved PF1e Vital Anatomy & Paper Doll Rules!");
      // Re-render any open Actor sheets so changes take effect live!
      for (const app of foundry.applications.instances.values()) {
        if (app?.actor || app?.document?.documentName === "Actor") {
          try { app.render(false); } catch (e) {}
        }
      }
      await this.close();
    });
  }
}

export function openVitalAnatomyGmSettings(options = {}) {
  if (!game.user?.isGM) return ui.notifications.warn("Only the GM can configure Vital Anatomy rules.");
  new VitalAnatomyGmControlApp(options).render({ force: true });
}
