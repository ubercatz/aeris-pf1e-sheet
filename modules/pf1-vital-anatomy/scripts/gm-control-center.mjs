/**
 * @file modules/pf1-vital-anatomy/scripts/gm-control-center.mjs
 * GM-Only ApplicationV2 Control Center for PF1e Vitals.
 * Tabs:
 * 1. Core Rules & Themes
 * 2. Colors, Lighting & Custom Art Template
 * 3. Armor & Item Trauma (Styles A / B / C)
 * 4. Regions & Debuffs
 * 5. Global Triggers & Events
 * 6. Immunities & PF1e Item Targets
 */

import {
  MODULE_ID,
  DEFAULT_ANATOMY_GM_CONFIG,
  DEFAULT_REGION_DEFS,
  BODY_VISUAL_THEMES,
  normalizeThemeId,
  IMMUNE_CREATURE_TYPE_OPTIONS,
  VITAL_ANATOMY_CHANGE_TARGETS,
  getAnatomyGmConfig,
  getEffectiveRegionDef
} from "./anatomy-config.mjs";
import { ILLUSTRATED_THEME_PATHS } from "./silhouette-themes.mjs";
import { SHEET_THEME_SCOPES, syncGlobalAndOpenSheetThemes } from "./sheet-themes.mjs";
import {
  TRIGGER_CONDITIONS,
  TRIGGER_ACTIONS,
  downloadCustomBodyTemplate,
  openVitalsTriggersDialog
} from "./vitals-triggers.mjs";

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
    this.activeTab = options.tab || "rules"; // "rules" | "appearance" | "armor" | "regions" | "triggers" | "immunities"
    this.selectedRegionId = "rightArm";
  }

  static DEFAULT_OPTIONS = {
    id: "va-gm-control-center",
    window: {
      title: "Vitals — GM Control Center",
      resizable: true
    },
    position: {
      width: 960,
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
      wrapper.innerHTML = `<div class="va-gm-card">Only the Gamemaster can configure Vitals rules.</div>`;
      return wrapper;
    }

    const { cfg, activeTab, selectedRegionId } = data;
    const pal = cfg.customPalette || DEFAULT_ANATOMY_GM_CONFIG.customPalette;
    const lit = cfg.plateLighting || DEFAULT_ANATOMY_GM_CONFIG.plateLighting;
    let bodyHtml = "";

    if (activeTab === "rules") {
      bodyHtml = `
        <div class="va-gm-card">
          <h3>Master Switches, Visual Style &amp; Layout</h3>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.88em;">
            <label><input type="checkbox" data-bool="enabled" ${cfg.enabled !== false ? "checked" : ""}> Enable Vitals System</label>
            <label><input type="checkbox" data-bool="enablePaperDoll" ${cfg.enablePaperDoll !== false ? "checked" : ""}> Show Vitals Panel on Character Sheets</label>
            <label><input type="checkbox" data-bool="hideEquippedFromInventory" ${cfg.hideEquippedFromInventory !== false ? "checked" : ""}> Move Equipped Gear Out of Native Inventory List</label>
            <label><input type="checkbox" data-bool="enableOnNpcs" ${cfg.enableOnNpcs !== false ? "checked" : ""}> Enable on NPC / Monster Sheets</label>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:8px; margin-top:8px; font-size:0.86em;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Default Sheet Layout Mode</label>
              <select data-str="defaultLayoutMode" style="width:100%;">
                <option value="docked" ${(cfg.defaultLayoutMode || "docked") === "docked" ? "selected" : ""}>Docked Left Vitals Sidebar</option>
                <option value="expanded" ${cfg.defaultLayoutMode === "expanded" ? "selected" : ""}>Expanded Full-Screen Summary</option>
              </select>
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Default Color Mode (Dark &amp; Light)</label>
              <select data-str="defaultColorMode" style="width:100%;">
                <option value="theme" ${(cfg.defaultColorMode || "theme") === "theme" ? "selected" : ""}>Theme Default (Basic/Cyberpunk/Gothic Dark · Anatomical Light)</option>
                <option value="dark" ${cfg.defaultColorMode === "dark" ? "selected" : ""}>Force Dark Mode Across All Styles</option>
                <option value="light" ${cfg.defaultColorMode === "light" ? "selected" : ""}>Force Light Mode Across All Styles</option>
              </select>
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Full-Sheet Theme Scope</label>
              <select data-str="sheetThemeScope" style="width:100%;">
                ${Object.entries(SHEET_THEME_SCOPES).map(([k, lbl]) => `<option value="${k}" ${(cfg.sheetThemeScope || "full_sheet") === k ? "selected" : ""}>${escHtml(lbl)}</option>`).join("")}
              </select>
            </div>
          </div>
          <div style="margin-top:8px;">
            <label style="display:block; font-weight:700; margin-bottom:4px; font-size:0.86em;">Default World Visual Style</label>
            <div style="display:grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap:8px;">
              ${Object.values(BODY_VISUAL_THEMES).map(th => {
                const thumbSrc = ILLUSTRATED_THEME_PATHS[th.id] || "";
                const isSelected = normalizeThemeId(cfg.visualTheme) === th.id;
                return `
                  <div role="button" tabindex="0" class="va-theme-pick-btn ${isSelected ? "is-active" : ""}" data-theme-id="${th.id}" style="padding:8px 6px; border-radius:6px; cursor:pointer; text-align:center; display:flex; flex-direction:column; align-items:center; gap:5px; height:auto; line-height:1.25; background:${isSelected ? "rgba(242,207,132,0.18)" : "#111520"}; border:1.5px solid ${isSelected ? "#f2cf84" : "#2d374e"}; color:#e6ecf7;">
                    <img src="${escHtml(thumbSrc)}" alt="${escHtml(th.shortLabel)}" style="width:72px; height:108px; object-fit:cover; border-radius:4px; border:1px solid #3d4a64; display:block;" />
                    <div style="font-weight:700; font-size:0.86em;">${escHtml(th.shortLabel)}</div>
                    <div style="font-size:0.72em; opacity:0.78; line-height:1.25;">${escHtml(th.description)}</div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        </div>

        <div class="va-gm-card">
          <h3>Overlapping Health Pools, Negative Floor &amp; Continuous Debuff Ramp</h3>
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
          <h3>Targeted Strike (Called Shot) Action Economy &amp; Trauma Saves</h3>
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
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; font-size:0.86em; margin-top:6px;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Trauma Save Base DC (1x · ×10 in D200)</label>
              <input type="number" data-int="traumaSaveBaseDc1x" value="${cfg.traumaSaveBaseDc1x ?? 10}" min="5" max="25" style="width:100%;">
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Failed Save Limb Damage (D200 10x)</label>
              <input type="text" data-str="traumaSaveFailDamageD200" value="${escHtml(cfg.traumaSaveFailDamageD200 || "1d20")}" style="width:100%;">
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:3px;">Failed Save Limb Damage (Classic 1x)</label>
              <input type="text" data-str="traumaSaveFailDamage1x" value="${escHtml(cfg.traumaSaveFailDamage1x || "1d2")}" style="width:100%;">
            </div>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:6px; font-size:0.86em;">
            <label><input type="checkbox" data-bool="autoPassTraumaOnHealOrStabilize" ${cfg.autoPassTraumaOnHealOrStabilize !== false ? "checked" : ""}> Healing or Stabilization Auto-Passes Trauma Save for Round</label>
            <label><input type="checkbox" data-bool="traumaSaveStabilizesOnPass" ${cfg.traumaSaveStabilizesOnPass === true ? "checked" : ""}> Passing Trauma Save Permanently Stabilizes Limb</label>
            <label><input type="checkbox" data-bool="autoRollTraumaOnTurnStart" ${cfg.autoRollTraumaOnTurnStart !== false ? "checked" : ""}> Auto-Roll Trauma Saves at Start of Combatant's Turn</label>
          </div>
        </div>
      `;
    } else if (activeTab === "appearance") {
      bodyHtml = `
        <div class="va-gm-card">
          <h3>Custom Art Alignment Template &amp; Full-Body Plate</h3>
          <p style="margin:0 0 6px; font-size:0.84em; opacity:0.85;">
            Download the exact 600×900 (2:3) alignment template showing every clickable body region contour, paint or compose custom artwork inside those contours, and paste the image URL below (or per-actor via the Preset button) — all limb overlays will light up automatically!
          </p>
          <div style="display:flex; gap:8px; margin-bottom:8px;">
            <button type="button" id="va-gm-dl-png" class="va-btn-primary">Download PNG Template (600x900)</button>
            <button type="button" id="va-gm-dl-svg" class="va-btn-secondary">Download SVG Template</button>
          </div>
          <div style="font-size:0.85em;">
            <label style="display:block; font-weight:700; margin-bottom:3px;">World Default Custom Full-Body Plate URL (Optional — Leave Blank for Active Style Default)</label>
            <input type="text" data-str="customFullPlateUrl" value="${escHtml(cfg.customFullPlateUrl || "")}" placeholder="e.g. worlds/my-world/art/custom-vitals-plate.webp" style="width:100%;" />
          </div>
        </div>

        <div class="va-gm-card">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h3 style="margin:0;">Full Color Palette Customization (Works on Any Style)</h3>
            <button type="button" id="va-gm-reset-colors" class="va-btn-secondary" style="font-size:0.8em; padding:3px 8px;">Reset Colors</button>
          </div>
          <label style="font-size:0.88em; margin-bottom:4px;"><input type="checkbox" id="va-pal-enabled" ${pal.enabled === true ? "checked" : ""}> Enable Custom Color Overrides (OFF = Keep Built-in Style Defaults)</label>
          <div style="display:grid; grid-template-columns: repeat(5, 1fr); gap:8px; font-size:0.82em; opacity:${pal.enabled ? "1" : "0.55"};">
            ${[
              ["bg", "Background"],
              ["cardBg", "Card Surface"],
              ["border", "Border"],
              ["text", "Primary Text"],
              ["accent", "Accent"],
              ["healthy", "Healthy State"],
              ["injured", "Injured State"],
              ["crippled", "Crippled State"],
              ["debilitated", "Debilitated State"]
            ].map(([k, lbl]) => `
              <div>
                <label style="display:block; font-weight:600; margin-bottom:2px;">${lbl}</label>
                <input type="color" class="va-pal-color" data-pal-key="${k}" value="${escHtml(pal[k] || "#2ecc71")}" style="width:100%; height:28px; padding:1px; cursor:pointer;" />
              </div>
            `).join("")}
          </div>
        </div>

        <div class="va-gm-card">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <h3 style="margin:0;">Plate Lighting, Atmosphere &amp; Rim Glow (Works on Any Style)</h3>
            <button type="button" id="va-gm-reset-lighting" class="va-btn-secondary" style="font-size:0.8em; padding:3px 8px;">Reset Lighting</button>
          </div>
          <label style="font-size:0.88em; margin-bottom:4px;"><input type="checkbox" id="va-lit-enabled" ${lit.enabled === true ? "checked" : ""}> Enable Custom Plate Lighting &amp; Glow (OFF = Keep Built-in Style Defaults)</label>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; font-size:0.84em; opacity:${lit.enabled ? "1" : "0.55"};">
            <div>
              <label style="display:block; font-weight:700;">Brightness (<span id="va-lit-br-val">${lit.brightness ?? 100}%</span>)</label>
              <input type="range" class="va-lit-range" data-lit-key="brightness" min="40" max="160" value="${lit.brightness ?? 100}" style="width:100%;" />
            </div>
            <div>
              <label style="display:block; font-weight:700;">Contrast (<span id="va-lit-ct-val">${lit.contrast ?? 100}%</span>)</label>
              <input type="range" class="va-lit-range" data-lit-key="contrast" min="50" max="160" value="${lit.contrast ?? 100}" style="width:100%;" />
            </div>
            <div>
              <label style="display:block; font-weight:700;">Saturation (<span id="va-lit-sat-val">${lit.saturate ?? 100}%</span>)</label>
              <input type="range" class="va-lit-range" data-lit-key="saturate" min="0" max="200" value="${lit.saturate ?? 100}" style="width:100%;" />
            </div>
            <div>
              <label style="display:block; font-weight:700;">Warmth / Sepia (<span id="va-lit-sep-val">${lit.sepia ?? 0}%</span>)</label>
              <input type="range" class="va-lit-range" data-lit-key="sepia" min="0" max="100" value="${lit.sepia ?? 0}" style="width:100%;" />
            </div>
            <div>
              <label style="display:block; font-weight:700;">Rim Glow Strength (<span id="va-lit-gl-val">${lit.glowStrength ?? 10}px</span>)</label>
              <input type="range" class="va-lit-range" data-lit-key="glowStrength" min="0" max="28" value="${lit.glowStrength ?? 10}" style="width:100%;" />
            </div>
            <div>
              <label style="display:block; font-weight:700;">Trauma Overlay Intensity (<span id="va-lit-ov-val">${lit.overlayOpacity ?? 100}%</span>)</label>
              <input type="range" class="va-lit-range" data-lit-key="overlayOpacity" min="25" max="150" value="${lit.overlayOpacity ?? 100}" style="width:100%;" />
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Rim Glow Color</label>
              <input type="color" id="va-lit-glow-color" value="${escHtml(lit.glowColor || "#00f5d4")}" style="width:100%; height:28px; padding:1px; cursor:pointer;" />
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === "armor") {
      bodyHtml = `
        <div class="va-gm-card">
          <h3>Localized Armor Trauma Styles (Optional — OFF by Default or Feat-Unlocked)</h3>
          <div style="font-size:0.86em;">
            <label style="display:block; font-weight:700; margin-bottom:4px;">Active Armor Trauma Mode</label>
            <select data-str="armorDamageMode" style="width:100%;">
              <option value="off" ${(cfg.armorDamageMode || "off") === "off" ? "selected" : ""}>OFF (Default — Normal AC only; feats using vitalAnatomyArmorHardnessPct still work)</option>
              <option value="sectional_hp" ${cfg.armorDamageMode === "sectional_hp" ? "selected" : ""}>Style B — Localized Armor HP Pools &amp; Sectional AC Loss</option>
              <option value="hardness_dr" ${cfg.armorDamageMode === "hardness_dr" ? "selected" : ""}>Style C — Armor Hardness Limb DR (Armor HP ignored unless sundered)</option>
            </select>
          </div>
          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px; margin-top:8px; font-size:0.86em;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Style B — Armor Section Absorption (% of Post-Hardness Hit)</label>
              <input type="number" data-int="armorSectionAbsorbPct" value="${cfg.armorSectionAbsorbPct ?? 100}" min="10" max="100" step="5" style="width:100%;">
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Style C — Armor Hardness Applied as Limb DR (%)</label>
              <input type="number" data-int="armorHardnessLimbDrPct" value="${cfg.armorHardnessLimbDrPct ?? 100}" min="0" max="200" step="10" style="width:100%;">
            </div>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:8px; font-size:0.86em;">
            <label><input type="checkbox" data-bool="armorHardnessReducesGeneralHp" ${cfg.armorHardnessReducesGeneralHp === true ? "checked" : ""}> Style C: Hardness DR Also Reduces General HP</label>
            <label><input type="checkbox" data-bool="armorModeRequireFeat" ${cfg.armorModeRequireFeat === true ? "checked" : ""}> Gate Style B/C Behind Actor Feats</label>
          </div>
        </div>

        <div class="va-gm-card">
          <h3>Style A — Chance-Based Collateral Damage to Worn Magic / Slotted Items</h3>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.86em; margin-bottom:8px;">
            <label><input type="checkbox" data-bool="itemDamageEnabled" ${cfg.itemDamageEnabled === true ? "checked" : ""}> Enable Chance-Based Worn Item Collateral Damage</label>
            <label><input type="checkbox" data-bool="itemDamageOnlyBelowHalf" ${cfg.itemDamageOnlyBelowHalf === true ? "checked" : ""}> Only Roll Collateral Damage When Region Drops &lt;= 50% HP</label>
            <label><input type="checkbox" data-bool="itemDamageRequireFeat" ${cfg.itemDamageRequireFeat === true ? "checked" : ""}> Require Attacker Feat ("Gear Breaker" / "Item Sunder")</label>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; font-size:0.86em;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Base Collateral Hit Chance (%)</label>
              <input type="number" data-int="itemDamageChancePct" value="${cfg.itemDamageChancePct ?? 25}" min="1" max="100" step="5" style="width:100%;">
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Damage Dealt to Item (% of Hit Before Hardness)</label>
              <input type="number" data-int="itemDamagePctOfHit" value="${cfg.itemDamagePctOfHit ?? 50}" min="10" max="100" step="5" style="width:100%;">
            </div>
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
          <h3>Region Health Percentages, Called Shot Penalties &amp; Editable Debuff Table</h3>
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
            <label style="display:block; font-weight:700; margin-bottom:2px;">Optional Custom Badge Image URL for ${escHtml(regDef.label)}</label>
            <input type="text" id="va-reg-custom-img" value="${escHtml(cfg.customRegionImages?.[selectedRegionId] || "")}" placeholder="e.g. worlds/my-world/art/head-badge.webp" style="width:100%;">
          </div>
          ${renderTierRow("minor", "Minor / Gradual Peak Penalty (Ramps 100% -> 25% of Current Max HP)")}
          ${renderTierRow("crippled", "Crippled Penalty (Triggered at 0 HP)")}
          ${renderTierRow("debilitated", "Debilitated / Lost Limb Penalty (Triggered at Negative Floor)")}
        </div>
      `;
    } else if (activeTab === "triggers") {
      const globalList = Array.isArray(cfg.globalTriggers) ? cfg.globalTriggers : [];
      bodyHtml = `
        <div class="va-gm-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <h3 style="margin:0;">Global Vitals Event &amp; Threshold Triggers</h3>
              <p style="margin:4px 0 0; font-size:0.84em; opacity:0.82;">
                Global triggers evaluate automatically across ALL actors in the world (e.g., activate a Buff, run a Macro, use an Item, or deal/heal HP on any limb threshold or damage/heal/trauma-save event). Players can also set per-character triggers via the lightning icon on their own sheet!
              </p>
            </div>
            <button type="button" id="va-gm-open-triggers" class="va-btn-primary">Edit Global Triggers</button>
          </div>
          ${globalList.length === 0 ? `
            <div style="padding:14px; text-align:center; border:1px dashed #3d4a64; border-radius:6px; opacity:0.75; font-size:0.86em;">
              No global triggers configured yet. Click <strong>Edit Global Triggers</strong> to drag-and-drop Buffs, Items, or Macros or match by Tag.
            </div>
          ` : `
            <div style="display:flex; flex-direction:column; gap:5px; font-size:0.84em;">
              ${globalList.map(t => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 8px; background:#111520; border:1px solid #2b344a; border-radius:5px;">
                  <div>
                    <strong style="color:#f2cf84;">${escHtml(t.name || "Trigger")}</strong>
                    <span style="opacity:0.75;"> · ${escHtml(TRIGGER_CONDITIONS[t.condition] || t.condition)} (${escHtml(t.regionScope || "any")})</span>
                  </div>
                  <div style="opacity:0.85;">${escHtml(TRIGGER_ACTIONS[t.actionMode] || t.actionMode)}${t.matchTag ? ` · Tag: <code>${escHtml(t.matchTag)}</code>` : ""}</div>
                </div>
              `).join("")}
            </div>
          `}
        </div>
      `;
    } else {
      const immSet = new Set(cfg.immuneCreatureTypes || []);
      bodyHtml = `
        <div class="va-gm-card">
          <h3>Creature Type Immunities (No Vital Regions / Immune to Called Shots)</h3>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; font-size:0.88em;">
            ${IMMUNE_CREATURE_TYPE_OPTIONS.map(opt => `
              <label><input type="checkbox" class="va-imm-cb" value="${opt.id}" ${immSet.has(opt.id) ? "checked" : ""}> ${escHtml(opt.label)}</label>
            `).join("")}
          </div>
        </div>

        <div class="va-gm-card">
          <h3>Native PF1e Item / Ability Change Targets</h3>
          <p style="margin:0; font-size:0.84em; opacity:0.85;">
            On any PF1e Item, Equipment, Feat, or Buff sheet, open the <strong>Changes</strong> tab and select <strong>Vitals</strong> in the Target dropdown to grant bonuses natively:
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
        <button type="button" class="va-gm-tab-btn ${activeTab === "rules" ? "active" : ""}" data-tab="rules">Rules &amp; Styles</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "appearance" ? "active" : ""}" data-tab="appearance">Colors &amp; Lighting</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "armor" ? "active" : ""}" data-tab="armor">Armor &amp; Items</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "regions" ? "active" : ""}" data-tab="regions">Regions &amp; Debuffs</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "triggers" ? "active" : ""}" data-tab="triggers">Triggers</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "immunities" ? "active" : ""}" data-tab="immunities">Immunities &amp; Targets</button>
      </nav>
      <div class="va-gm-body">${bodyHtml}</div>
      <footer class="va-gm-footer">
        <button type="button" id="va-gm-reset-btn" class="va-btn-secondary" style="color:#ff9d9d;">Reset Defaults</button>
        <div style="display:flex; gap:8px;">
          <button type="button" id="va-gm-cancel-btn" data-action="close" class="va-btn-secondary">Cancel</button>
          <button type="button" id="va-gm-save-btn" class="va-btn-primary">Save Rules</button>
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

    // Template Downloads
    root.querySelector("#va-gm-dl-png")?.addEventListener("click", () => downloadCustomBodyTemplate("png"));
    root.querySelector("#va-gm-dl-svg")?.addEventListener("click", () => downloadCustomBodyTemplate("svg"));

    // Color Palette Controls
    root.querySelector("#va-pal-enabled")?.addEventListener("change", (e) => {
      this.cfg.customPalette = { ...DEFAULT_ANATOMY_GM_CONFIG.customPalette, ...(this.cfg.customPalette || {}), enabled: e.target.checked };
      this.render();
    });
    root.querySelectorAll(".va-pal-color").forEach(inp => inp.addEventListener("input", () => {
      this.cfg.customPalette = { ...DEFAULT_ANATOMY_GM_CONFIG.customPalette, ...(this.cfg.customPalette || {}) };
      this.cfg.customPalette[inp.dataset.palKey] = inp.value;
    }));
    root.querySelector("#va-gm-reset-colors")?.addEventListener("click", () => {
      this.cfg.customPalette = foundry.utils.deepClone(DEFAULT_ANATOMY_GM_CONFIG.customPalette);
      this.render();
    });

    // Plate Lighting Controls
    root.querySelector("#va-lit-enabled")?.addEventListener("change", (e) => {
      this.cfg.plateLighting = { ...DEFAULT_ANATOMY_GM_CONFIG.plateLighting, ...(this.cfg.plateLighting || {}), enabled: e.target.checked };
      this.render();
    });
    root.querySelectorAll(".va-lit-range").forEach(inp => inp.addEventListener("input", () => {
      this.cfg.plateLighting = { ...DEFAULT_ANATOMY_GM_CONFIG.plateLighting, ...(this.cfg.plateLighting || {}) };
      const k = inp.dataset.litKey;
      const val = Number(inp.value);
      this.cfg.plateLighting[k] = val;
      const lblMap = { brightness: "va-lit-br-val", contrast: "va-lit-ct-val", saturate: "va-lit-sat-val", sepia: "va-lit-sep-val", glowStrength: "va-lit-gl-val", overlayOpacity: "va-lit-ov-val" };
      const span = root.querySelector(`#${lblMap[k]}`);
      if (span) span.textContent = k === "glowStrength" ? `${val}px` : `${val}%`;
    }));
    root.querySelector("#va-lit-glow-color")?.addEventListener("input", (e) => {
      this.cfg.plateLighting = { ...DEFAULT_ANATOMY_GM_CONFIG.plateLighting, ...(this.cfg.plateLighting || {}), glowColor: e.target.value };
    });
    root.querySelector("#va-gm-reset-lighting")?.addEventListener("click", () => {
      this.cfg.plateLighting = foundry.utils.deepClone(DEFAULT_ANATOMY_GM_CONFIG.plateLighting);
      this.render();
    });

    // Triggers Manager Launcher
    root.querySelector("#va-gm-open-triggers")?.addEventListener("click", () => {
      openVitalsTriggersDialog(null);
    });

    // Region Overrides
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
        window: { title: "Reset Vitals Rules?" },
        content: "<p>Reset all Vitals region percentages, debuff tables, colors, lighting, trauma rules, and immunities back to defaults?</p>"
      });
      if (!ok) return;
      this.cfg = foundry.utils.deepClone(DEFAULT_ANATOMY_GM_CONFIG);
      this.render();
    });
    root.querySelector("#va-gm-save-btn")?.addEventListener("click", async () => {
      await game.settings.set(MODULE_ID, "vitalAnatomyConfig", foundry.utils.deepClone(this.cfg));
      syncGlobalAndOpenSheetThemes(this.cfg);
      ui.notifications.info("Saved Vitals rules.");
      for (const app of foundry.applications.instances.values()) {
        if (app?.actor || app?.document?.documentName === "Actor" || app?.document?.documentName === "Item") {
          try { app.render(false); } catch (e) {}
        }
      }
      await this.close();
    });
  }
}

export function openVitalAnatomyGmSettings(options = {}) {
  if (!game.user?.isGM) return ui.notifications.warn("Only the GM can configure Vitals rules.");
  new VitalAnatomyGmControlApp(options).render({ force: true });
}
