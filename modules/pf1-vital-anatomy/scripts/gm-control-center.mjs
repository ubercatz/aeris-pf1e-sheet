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
  CRITICAL_SUB_TARGETS,
  getEffectiveCriticalSubTargets,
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
import { VitalsHelpKit, VITALS_SETTING_DOCS } from "./vitals-help-kit.mjs";
export { VITALS_SETTING_DOCS };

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

const AFFLICTION_CHANGE_FIELDS = [
  { target: "attack", label: "Atk" },
  { target: "damage", label: "Dmg" },
  { target: "ac", label: "AC" },
  { target: "cmd", label: "CMD" },
  { target: "init", label: "Init" },
  { target: "str", label: "STR" },
  { target: "dex", label: "DEX" },
  { target: "allSavingThrows", label: "Saves" },
  { target: "skills", label: "Skills" },
  { target: "skill.per", label: "Per" },
  { target: "skill.acr", label: "Acr" },
  { target: "skill.fly", label: "Fly" }
];

const AFFLICTION_GROUP_LABELS = {
  head: "Head",
  torso: "Torso",
  arm: "Arms",
  leg: "Legs",
  wing: "Wings"
};

export class VitalAnatomyGmControlApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.cfg = foundry.utils.deepClone(getAnatomyGmConfig());
    this.activeTab = options.tab || "rules"; // "rules" | "appearance" | "armor" | "regions" | "afflictions" | "triggers" | "immunities"
    this.selectedRegionId = "rightArm";
    this.afflictionGroupFilter = "all";
    this.editingAfflictionId = null;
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
    const D = VITALS_SETTING_DOCS;
    const tgl = (key, checked, strong = false, idOverride = null) => VitalsHelpKit.renderSettingToggle({
      id: idOverride || `va-cfg-${key}`,
      docKey: key,
      doc: D[key],
      checked: Boolean(checked),
      strong
    });
    const sld = (key, value, opts = {}) => VitalsHelpKit.renderSettingSlider({
      id: opts.id || `va-cfg-${key}`,
      docKey: key,
      doc: D[key],
      value,
      ...opts
    });
    const sel = (key, value, options) => VitalsHelpKit.renderSettingSelect({
      id: `va-cfg-${key}`,
      docKey: key,
      doc: D[key],
      value,
      options
    });
    const hlp = (key) => VitalsHelpKit.renderHelpButton(key, D[key]);
    let bodyHtml = "";

    if (activeTab === "rules") {
      bodyHtml = `
        <div class="va-gm-card">
          <h3>Master Switches, Visual Style &amp; Layout</h3>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.88em;">
            ${tgl("enabled", cfg.enabled !== false, true)}
            ${tgl("enablePaperDoll", cfg.enablePaperDoll !== false)}
            ${tgl("hideEquippedFromInventory", cfg.hideEquippedFromInventory !== false)}
            ${tgl("enableOnNpcs", cfg.enableOnNpcs !== false)}
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:8px; margin-top:8px; font-size:0.86em;">
            ${sel("defaultLayoutMode", cfg.defaultLayoutMode || "docked", [
              { value: "docked", label: "Docked Left Vitals Sidebar" },
              { value: "expanded", label: "Expanded Full-Screen Summary" }
            ])}
            ${sel("defaultColorMode", cfg.defaultColorMode || "theme", [
              { value: "theme", label: "Theme Default" },
              { value: "dark", label: "Force Dark Mode Across All Styles" },
              { value: "light", label: "Force Light Mode Across All Styles" }
            ])}
            ${sel("sheetThemeScope", cfg.sheetThemeScope || "full_sheet", Object.entries(SHEET_THEME_SCOPES).map(([k, lbl]) => ({ value: k, label: lbl })))}
          </div>
          <div style="margin-top:8px;">
            <div class="d200-set-head" style="margin-bottom:4px;">
              <label class="d200-set-label">Default World Visual Style</label>
              ${hlp("visualTheme")}
            </div>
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
            ${sld("negativeFloorMultiplier", Math.round(Number(cfg.negativeFloorMultiplier ?? 1.0) * 100), {
              min: 20, max: 300, step: 5,
              formatDisplay: v => `-${Math.round(v)}%`,
              subText: "Default: -100% of Base Max HP (+ dying bonuses)."
            })}
            ${sld("gradualDebuffStartPct", cfg.gradualDebuffStartPct ?? 100, {
              min: 30, max: 100, step: 5, unit: "%",
              subText: "Minor debuff ramp begins below this limb HP %."
            })}
            ${sld("gradualDebuffPeakPct", cfg.gradualDebuffPeakPct ?? 25, {
              min: 5, max: 75, step: 5, unit: "%",
              subText: "Minor debuff hits 100% strength at this limb HP %."
            })}
          </div>
        </div>

        <div class="va-gm-card">
          <h3>Targeted Strike (Called Shot) Action Economy &amp; Trauma Saves</h3>
          <div style="display:grid; grid-template-columns: 1.4fr 1fr; gap:10px; font-size:0.86em;">
            ${sel("calledShotMode", cfg.calledShotMode || "once_per_round", [
              { value: "once_per_round", label: "Once Per Round (Usable in Full Attack; +Extra via Feats/Items)" },
              { value: "stacking", label: "Multiple Allowed — Stacking Extra Penalty per Additional Shot" },
              { value: "unlimited", label: "Unlimited Called Shots (Standard Region Penalty Only)" }
            ])}
            ${sld("stackingCalledShotPenalty1x", cfg.stackingCalledShotPenalty1x ?? -2, {
              min: -10, max: 0, step: 1,
              formatDisplay: v => `${Math.round(v)} (${Math.round(v) * 10} D200)`
            })}
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; font-size:0.86em; margin-top:8px;">
            ${sld("traumaSaveBaseDc1x", cfg.traumaSaveBaseDc1x ?? 10, {
              min: 5, max: 25, step: 1,
              formatDisplay: v => `${Math.round(v)} (${Math.round(v) * 10} D200)`
            })}
            <div class="d200-set-field">
              <div class="d200-set-head">
                <label class="d200-set-label" for="va-txt-fail-d200">Failed Save Limb Damage (D200 10x)</label>
                ${hlp("traumaSaveFailDamageD200")}
              </div>
              <input type="text" id="va-txt-fail-d200" data-str="traumaSaveFailDamageD200" value="${escHtml(cfg.traumaSaveFailDamageD200 || "1d20")}" style="width:100%;">
            </div>
            <div class="d200-set-field">
              <div class="d200-set-head">
                <label class="d200-set-label" for="va-txt-fail-1x">Failed Save Limb Damage (Classic 1x)</label>
                ${hlp("traumaSaveFailDamage1x")}
              </div>
              <input type="text" id="va-txt-fail-1x" data-str="traumaSaveFailDamage1x" value="${escHtml(cfg.traumaSaveFailDamage1x || "1d2")}" style="width:100%;">
            </div>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:8px; font-size:0.86em;">
            ${tgl("autoPassTraumaOnHealOrStabilize", cfg.autoPassTraumaOnHealOrStabilize !== false)}
            ${tgl("traumaSaveStabilizesOnPass", cfg.traumaSaveStabilizesOnPass === true)}
            ${tgl("autoRollTraumaOnTurnStart", cfg.autoRollTraumaOnTurnStart !== false)}
          </div>
        </div>

        <div class="va-gm-card">
          <h3>Critical Aim (-1x on Called Shot Crits) &amp; Critical Wounds</h3>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.86em; margin-bottom:8px;">
            ${tgl("enableCriticalAim", cfg.enableCriticalAim !== false, true)}
            ${tgl("autoApplyAfflictionBuff", cfg.autoApplyAfflictionBuff !== false)}
            ${tgl("critWoundEnableThresholds", cfg.critWoundEnableThresholds !== false)}
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; font-size:0.86em;">
            ${sld("fortificationSaveRatioPct", cfg.fortificationSaveRatioPct ?? 50, {
              min: 0, max: 100, step: 10,
              formatDisplay: v => `${Math.round(v)}% (${(v / 100).toFixed(1)}x)`
            })}
            <div class="d200-set-field">
              <div class="d200-set-head">
                <label class="d200-set-label" for="va-txt-affliction-dur">Failed Affliction Duration</label>
                ${hlp("critAfflictionDurationFormula")}
              </div>
              <input type="text" id="va-txt-affliction-dur" data-str="critAfflictionDurationFormula" value="${escHtml(cfg.critAfflictionDurationFormula || "1d4")}" style="width:100%;">
            </div>
            ${sld("critWoundMaxPerRegion", cfg.critWoundMaxPerRegion ?? 3, { min: 1, max: 5, step: 1, unit: " max" })}
            ${sld("critWoundDmgTakenPct", cfg.critWoundDmgTakenPct ?? 5, { min: 0, max: 25, step: 1, prefix: "+", unit: "%" })}
            ${sld("critWoundSavePenalty1x", cfg.critWoundSavePenalty1x ?? 1, {
              min: 0, max: 5, step: 1,
              formatDisplay: v => v <= 0 ? "0" : `-${Math.round(v)} (-${Math.round(v) * 10} D200)`
            })}
          </div>
          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px; font-size:0.86em; margin-top:8px;">
            ${sld("critWoundShockThreshold", cfg.critWoundShockThreshold ?? 3, { min: 2, max: 6, step: 1, unit: " wounds" })}
            ${sld("critWoundOverloadThreshold", cfg.critWoundOverloadThreshold ?? 5, { min: 3, max: 10, step: 1, unit: " wounds" })}
            ${sel("critWoundDmgScope", cfg.critWoundDmgScope || "region", [
              { value: "region", label: "Wounded Limb HP Only (Default)" },
              { value: "all", label: "Both Wounded Limb & General HP" }
            ])}
            ${sel("critWoundClearMode", cfg.critWoundClearMode || "full_limb_heal", [
              { value: "full_limb_heal", label: "Clear When Limb Healed to Current Max HP (Default)" },
              { value: "targeted_heal_or_rest", label: "Clear 1 per Targeted Limb Heal (All on Rest)" },
              { value: "rest_only", label: "Clear on Rest / Manual Cure Only (Gritty)" }
            ])}
          </div>
        </div>
      `;
    } else if (activeTab === "appearance") {
      bodyHtml = `
        <div class="va-gm-card">
          <h3>Custom Art Alignment Template &amp; Full-Body Plate</h3>
          <p style="margin:0 0 6px; font-size:0.84em; opacity:0.85;">
            Download the exact 600x900 (2:3) alignment template showing every clickable body region contour, paint or compose custom artwork inside those contours, and paste the image URL below (or per-actor via the Preset button) — all limb overlays will light up automatically.
          </p>
          <div style="display:flex; gap:8px; margin-bottom:8px;">
            <button type="button" id="va-gm-dl-png" class="va-btn-primary">Download PNG Template (600x900)</button>
            <button type="button" id="va-gm-dl-svg" class="va-btn-secondary">Download SVG Template</button>
          </div>
          <div class="d200-set-field">
            <div class="d200-set-head">
              <label class="d200-set-label" for="va-txt-custom-plate">World Default Custom Full-Body Plate URL (Optional)</label>
              ${hlp("customFullPlateUrl")}
            </div>
            <input type="text" id="va-txt-custom-plate" data-str="customFullPlateUrl" value="${escHtml(cfg.customFullPlateUrl || "")}" placeholder="e.g. worlds/my-world/art/custom-vitals-plate.webp" style="width:100%;" />
          </div>
        </div>

        <div class="va-gm-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <h3 style="margin:0;">Full Color Palette Customization (Works on Any Style)</h3>
            <button type="button" id="va-gm-reset-colors" class="va-btn-secondary" style="font-size:0.8em; padding:3px 8px;">Reset Colors</button>
          </div>
          <div style="margin-bottom:6px;">${tgl("customPaletteEnabled", pal.enabled === true, false, "va-pal-enabled")}</div>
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
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <h3 style="margin:0;">Plate Lighting, Atmosphere &amp; Rim Glow (Works on Any Style)</h3>
            <button type="button" id="va-gm-reset-lighting" class="va-btn-secondary" style="font-size:0.8em; padding:3px 8px;">Reset Lighting</button>
          </div>
          <div style="margin-bottom:6px;">${tgl("plateLightingEnabled", lit.enabled === true, false, "va-lit-enabled")}</div>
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
            ${sel("armorDamageMode", cfg.armorDamageMode || "off", [
              { value: "off", label: "OFF (Default — Normal AC only; feats using vitalAnatomyArmorHardnessPct still work)" },
              { value: "sectional_hp", label: "Style B — Localized Armor HP Pools (Dented Helm Split & Sectional AC Loss)" },
              { value: "hardness_dr", label: "Style C — Armor Hardness Limb DR (Armor HP ignored unless sundered)" }
            ])}
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; margin-top:10px; font-size:0.86em;">
            ${sld("armorSectionLimbDmgPct", cfg.armorSectionLimbDmgPct ?? 50, { min: 0, max: 100, step: 5, unit: "%" })}
            ${sld("armorSectionArmorDmgPct", cfg.armorSectionArmorDmgPct ?? 50, { min: 0, max: 100, step: 5, unit: "%" })}
            ${sld("armorSectionHardnessPct", cfg.armorSectionHardnessPct ?? 100, {
              min: 0, max: 100, step: 5,
              formatDisplay: v => v <= 0 ? "0% (Ignored)" : `${Math.round(v)}%`
            })}
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-top:10px; font-size:0.86em;">
            ${sld("armorHardnessLimbDrPct", cfg.armorHardnessLimbDrPct ?? 100, { min: 0, max: 200, step: 10, unit: "%" })}
            <div style="display:flex; flex-direction:column; gap:6px; justify-content:center;">
              ${tgl("armorHardnessReducesGeneralHp", cfg.armorHardnessReducesGeneralHp === true)}
              ${tgl("armorModeRequireFeat", cfg.armorModeRequireFeat === true)}
            </div>
          </div>
        </div>

        <div class="va-gm-card">
          <h3>Style A — Chance-Based Collateral Damage to Worn Magic / Slotted Items</h3>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.86em; margin-bottom:8px;">
            ${tgl("itemDamageEnabled", cfg.itemDamageEnabled === true, true)}
            ${tgl("itemDamageOnlyBelowHalf", cfg.itemDamageOnlyBelowHalf !== false)}
            ${tgl("itemDamageRequireFeat", cfg.itemDamageRequireFeat === true)}
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; font-size:0.86em;">
            ${sld("itemDamageChancePct", cfg.itemDamageChancePct ?? 25, { min: 1, max: 100, step: 1, unit: "%" })}
            ${sld("itemDamagePctOfHit", cfg.itemDamagePctOfHit ?? 50, { min: 10, max: 100, step: 5, unit: "%" })}
          </div>
        </div>
      `;
    } else if (activeTab === "regions") {
      const regDef = getEffectiveRegionDef(selectedRegionId, cfg) || DEFAULT_REGION_DEFS.rightArm;
      const renderTierRow = (tierKey, tierLabel) => `
        <div style="background:#111520; border:1px solid #2a3348; border-radius:5px; padding:8px;">
          <strong style="display:block; margin-bottom:5px; color:#f2cf84; font-size:0.84em;">${tierLabel} (1x Baseline — Auto-Scales x10 in D200)</strong>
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
            ${sld("regionMaxHpPct", Math.round((regDef.pct || 0.30) * 100), { id: "va-reg-pct", min: 5, max: 100, step: 5, unit: "%" })}
            ${sld("regionCalledShotPenalty", Number(regDef.calledShotPenalty1x ?? -3), {
              id: "va-reg-cspen", min: -15, max: 0, step: 1,
              formatDisplay: v => `${Math.round(v)} (${Math.round(v) * 10} D200)`
            })}
            <div class="d200-set-field">
              <div class="d200-set-head">
                <label class="d200-set-label" for="va-reg-label">Display Label</label>
              </div>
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
    } else if (activeTab === "afflictions") {
      const allAffs = Object.values(getEffectiveCriticalSubTargets(cfg, { includeDisabled: true }));
      const groupFilter = this.afflictionGroupFilter || "all";
      const visibleAffs = groupFilter === "all" ? allAffs : allAffs.filter(a => a.parentGroup === groupFilter);
      const editDef = this.editingAfflictionId ? (getEffectiveCriticalSubTargets(cfg, { includeDisabled: true })[this.editingAfflictionId] || null) : null;
      const editChangesMap = Object.fromEntries((editDef?.changes1x || []).map(c => [c.target, Number(c.val || 0)]));

      bodyHtml = `
        <div class="va-gm-card">
          <div class="d200-set-head" style="margin-bottom:6px;">
            <h3 style="margin:0;">Critical Aim Afflictions (${allAffs.filter(a => !a.disabled).length} Active / ${allAffs.length} Total)</h3>
            <span class="d200-set-head-right">
              <button type="button" id="va-aff-reset-btn" class="va-btn-secondary" style="font-size:0.78em; padding:3px 8px;">Reset Built-ins</button>
              ${hlp("customAfflictionsManager")}
            </span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
            ${["all", "head", "torso", "arm", "leg", "wing"].map(g => `
              <button type="button" class="va-aff-filter-btn ${groupFilter === g ? "va-btn-primary" : "va-btn-secondary"}" data-group="${g}" style="font-size:0.78em; padding:3px 9px;">
                ${g === "all" ? "All Regions" : AFFLICTION_GROUP_LABELS[g]}
              </button>
            `).join("")}
          </div>
          <div style="display:flex; flex-direction:column; gap:5px; max-height:240px; overflow-y:auto; padding-right:2px;">
            ${visibleAffs.map(a => `
              <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 8px; background:#111520; border:1px solid ${a.disabled ? "#3a252a" : "#2b344a"}; border-radius:5px; opacity:${a.disabled ? "0.55" : "1"}; font-size:0.83em;">
                <label style="display:flex; align-items:center; gap:7px; flex:1; min-width:0; cursor:pointer; margin:0;">
                  <input type="checkbox" class="va-aff-enable-cb" data-aff-id="${escHtml(a.id)}" ${a.disabled ? "" : "checked"} />
                  <span style="min-width:0;">
                    <strong style="color:#f2cf84;">${escHtml(a.label)}</strong>
                    <span> — ${escHtml(a.afflictionName)}</span>
                    <span style="opacity:0.72; font-size:0.88em;"> (${escHtml(AFFLICTION_GROUP_LABELS[a.parentGroup] || a.parentGroup)}${a.isBuiltin ? "" : " · Custom"})</span>
                    <div style="font-size:0.85em; opacity:0.82;">${escHtml(a.summaryD200)} · Dur: ${escHtml(a.durationFormula || cfg.critAfflictionDurationFormula || "1d4")} rds</div>
                  </span>
                </label>
                <div style="display:flex; gap:4px; flex-shrink:0;">
                  <button type="button" class="va-btn-secondary va-aff-edit-btn" data-aff-id="${escHtml(a.id)}" style="font-size:0.78em; padding:3px 8px;">Edit</button>
                  ${!a.isBuiltin
                    ? `<button type="button" class="va-btn-secondary va-aff-del-btn" data-aff-id="${escHtml(a.id)}" style="font-size:0.78em; padding:3px 8px; color:#ff9d9d;">Remove</button>`
                    : (cfg.customSubTargets?.[a.id]
                      ? `<button type="button" class="va-btn-secondary va-aff-del-btn" data-aff-id="${escHtml(a.id)}" style="font-size:0.78em; padding:3px 8px; color:#f5c542;">Revert</button>`
                      : "")
                  }
                </div>
              </div>
            `).join("") || `<div style="opacity:0.75; font-size:0.84em; padding:8px;">No afflictions in this region group yet.</div>`}
          </div>
        </div>

        <div class="va-gm-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <h3 style="margin:0;">${editDef ? `Edit Affliction: ${escHtml(editDef.label)} (${escHtml(editDef.afflictionName)})` : "Add New Critical Affliction"}</h3>
            ${editDef ? `<button type="button" id="va-aff-cancel-edit-btn" class="va-btn-secondary" style="font-size:0.78em; padding:3px 8px;">New Blank</button>` : ""}
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr 1fr 0.8fr; gap:8px; font-size:0.84em; margin-bottom:8px;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Target Spot Label</label>
              <input type="text" id="va-aff-label" value="${escHtml(editDef?.label || "")}" placeholder="e.g. Jaw, Shoulder, Ribs" style="width:100%;" />
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Affliction Name</label>
              <input type="text" id="va-aff-name" value="${escHtml(editDef?.afflictionName || "")}" placeholder="e.g. Shattered Jaw" style="width:100%;" />
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Parent Region Group</label>
              <select id="va-aff-group" style="width:100%;">
                ${Object.entries(AFFLICTION_GROUP_LABELS).map(([k, lbl]) => `<option value="${k}" ${(editDef?.parentGroup || "head") === k ? "selected" : ""}>${lbl}</option>`).join("")}
              </select>
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Duration (Opt.)</label>
              <input type="text" id="va-aff-dur" value="${escHtml(editDef?.durationFormula || "")}" placeholder="${escHtml(cfg.critAfflictionDurationFormula || "1d4")}" style="width:100%;" />
            </div>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; font-size:0.84em; margin-bottom:8px;">
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Effect Summary (D200 10x)</label>
              <input type="text" id="va-aff-sum-d200" value="${escHtml(editDef?.summaryD200 || "")}" placeholder="e.g. -20 Concentration, 30% verbal fail" style="width:100%;" />
            </div>
            <div>
              <label style="display:block; font-weight:700; margin-bottom:2px;">Effect Summary (Classic 1x)</label>
              <input type="text" id="va-aff-sum-1x" value="${escHtml(editDef?.summary1x || "")}" placeholder="e.g. -2 Concentration, 30% verbal fail" style="width:100%;" />
            </div>
          </div>
          <div style="background:#111520; border:1px solid #2a3348; border-radius:5px; padding:8px; margin-bottom:8px;">
            <strong style="display:block; margin-bottom:5px; color:#f2cf84; font-size:0.82em;">Optional Auto-Buff Stat Penalties (1x Baseline — Auto-Scales x10 in D200)</strong>
            <div style="display:grid; grid-template-columns: repeat(7, 1fr); gap:6px; font-size:0.78em;">
              ${AFFLICTION_CHANGE_FIELDS.map(f => `
                <div>
                  <label style="display:block; opacity:0.82;">${f.label}</label>
                  <input type="number" class="va-aff-change-inp" data-target="${f.target}" value="${editChangesMap[f.target] || 0}" style="width:100%;" />
                </div>
              `).join("")}
              <div>
                <label style="display:block; opacity:0.82;">Spd%</label>
                <input type="number" id="va-aff-speed-pct" value="${Number(editDef?.speedPct || 0)}" min="-90" max="0" step="5" style="width:100%;" />
              </div>
            </div>
          </div>
          <div style="display:flex; justify-content:flex-end;">
            <button type="button" id="va-aff-save-entry-btn" class="va-btn-primary">${editDef ? "Update Affliction" : "+ Add Critical Affliction"}</button>
          </div>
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
      <nav class="va-gm-tabs" style="align-items:center;">
        <button type="button" class="va-gm-tab-btn ${activeTab === "rules" ? "active" : ""}" data-tab="rules">Rules &amp; Styles</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "appearance" ? "active" : ""}" data-tab="appearance">Colors &amp; Lighting</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "armor" ? "active" : ""}" data-tab="armor">Armor &amp; Items</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "regions" ? "active" : ""}" data-tab="regions">Regions &amp; Debuffs</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "afflictions" ? "active" : ""}" data-tab="afflictions">Afflictions</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "triggers" ? "active" : ""}" data-tab="triggers">Triggers</button>
        <button type="button" class="va-gm-tab-btn ${activeTab === "immunities" ? "active" : ""}" data-tab="immunities">Immunities &amp; Targets</button>
        <span style="margin-left:auto; font-size:0.76em; opacity:0.75;">Hover or click <strong>?</strong> for guides</span>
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

    // Unified standalone-safe VitalsHelpKit `?` popups & live slider readouts
    VitalsHelpKit.bindSettingsHelpKit(root, VITALS_SETTING_DOCS, {
      moduleTitle: "Vitals Setting Guide",
      customFormatters: {
        "va-cfg-negativeFloorMultiplier": (v) => `-${Math.round(v)}%`,
        "va-cfg-stackingCalledShotPenalty1x": (v) => `${Math.round(v)} (${Math.round(v) * 10} D200)`,
        "va-cfg-traumaSaveBaseDc1x": (v) => `${Math.round(v)} (${Math.round(v) * 10} D200)`,
        "va-cfg-fortificationSaveRatioPct": (v) => `${Math.round(v)}% (${(v / 100).toFixed(1)}x)`,
        "va-cfg-critWoundSavePenalty1x": (v) => v <= 0 ? "0" : `-${Math.round(v)} (-${Math.round(v) * 10} D200)`,
        "va-reg-cspen": (v) => `${Math.round(v)} (${Math.round(v) * 10} D200)`
      }
    });

    // Sync unified `#va-cfg-<key>` inputs into `this.cfg`
    root.querySelectorAll('[id^="va-cfg-"]').forEach(el => {
      const key = el.id.slice("va-cfg-".length);
      if (!key) return;
      if (el.type === "checkbox") {
        el.addEventListener("change", () => {
          this.cfg[key] = el.checked;
        });
      } else if (el.type === "range" || el.type === "number") {
        const handler = () => {
          const v = Number(el.value);
          if (!Number.isFinite(v)) return;
          if (key === "negativeFloorMultiplier") {
            this.cfg[key] = Math.max(0.1, v / 100);
          } else {
            this.cfg[key] = Math.round(v);
          }
        };
        el.addEventListener("input", handler);
        el.addEventListener("change", handler);
      } else if (el.tagName === "SELECT") {
        el.addEventListener("change", () => {
          this.cfg[key] = el.value;
        });
      }
    });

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

    // Critical Afflictions Manager Controls
    root.querySelectorAll(".va-aff-filter-btn").forEach(btn => btn.addEventListener("click", () => {
      this.afflictionGroupFilter = btn.dataset.group || "all";
      this.render();
    }));
    root.querySelectorAll(".va-aff-enable-cb").forEach(cb => cb.addEventListener("change", () => {
      const id = cb.dataset.affId;
      const set = new Set(Array.isArray(this.cfg.disabledSubTargets) ? this.cfg.disabledSubTargets : []);
      if (cb.checked) set.delete(id);
      else set.add(id);
      this.cfg.disabledSubTargets = Array.from(set);
      this.render();
    }));
    root.querySelectorAll(".va-aff-edit-btn").forEach(btn => btn.addEventListener("click", () => {
      this.editingAfflictionId = btn.dataset.affId;
      this.render();
    }));
    root.querySelector("#va-aff-cancel-edit-btn")?.addEventListener("click", () => {
      this.editingAfflictionId = null;
      this.render();
    });
    root.querySelectorAll(".va-aff-del-btn").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.affId;
      this.cfg.customSubTargets = this.cfg.customSubTargets || {};
      delete this.cfg.customSubTargets[id];
      if (!CRITICAL_SUB_TARGETS[id]) {
        this.cfg.disabledSubTargets = (this.cfg.disabledSubTargets || []).filter(x => x !== id);
      }
      if (this.editingAfflictionId === id) this.editingAfflictionId = null;
      this.render();
    }));
    root.querySelector("#va-aff-reset-btn")?.addEventListener("click", () => {
      this.cfg.disabledSubTargets = [];
      this.cfg.customSubTargets = this.cfg.customSubTargets || {};
      for (const builtId of Object.keys(CRITICAL_SUB_TARGETS)) {
        delete this.cfg.customSubTargets[builtId];
      }
      this.editingAfflictionId = null;
      this.render();
    });
    root.querySelector("#va-aff-save-entry-btn")?.addEventListener("click", () => {
      const label = String(root.querySelector("#va-aff-label")?.value || "").trim();
      const afflictionName = String(root.querySelector("#va-aff-name")?.value || "").trim();
      if (!label || !afflictionName) {
        return ui.notifications?.warn?.("Enter both a Target Spot Label and an Affliction Name.");
      }
      const parentGroup = root.querySelector("#va-aff-group")?.value || "head";
      const durationFormula = String(root.querySelector("#va-aff-dur")?.value || "").trim();
      const summaryD200 = String(root.querySelector("#va-aff-sum-d200")?.value || "").trim();
      const summary1x = String(root.querySelector("#va-aff-sum-1x")?.value || "").trim();
      const speedPct = Math.min(0, Math.max(-90, parseInt(root.querySelector("#va-aff-speed-pct")?.value, 10) || 0));
      const changes1x = [];
      root.querySelectorAll(".va-aff-change-inp").forEach(inp => {
        const v = parseInt(inp.value, 10) || 0;
        if (v !== 0) changes1x.push({ target: inp.dataset.target, val: v });
      });

      const autoSum1x = summary1x || summaryD200 || (changes1x.length
        ? changes1x.map(c => `${c.val > 0 ? "+" : ""}${c.val} ${c.target}`).join(", ")
        : afflictionName);
      const autoSumD200 = summaryD200 || summary1x || (changes1x.length
        ? changes1x.map(c => `${c.val > 0 ? "+" : ""}${c.val * 10} ${c.target}`).join(", ")
        : afflictionName);

      this.cfg.customSubTargets = this.cfg.customSubTargets || {};
      const slug = this.editingAfflictionId
        || `${parentGroup}_${label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "custom"}_${Date.now().toString(36).slice(-4)}`;

      this.cfg.customSubTargets[slug] = {
        id: slug,
        parentGroup,
        label,
        afflictionName,
        durationFormula,
        durationText: `${durationFormula || this.cfg.critAfflictionDurationFormula || "1d4"} rounds (Fort save: 1 round)`,
        summary1x: autoSum1x,
        summaryD200: autoSumD200,
        speedPct,
        changes1x
      };
      this.editingAfflictionId = null;
      this.render();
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
    const syncRegPct = (e) => {
      const ov = this._ensureRegionOverride(this.selectedRegionId);
      const v = Math.max(5, Math.min(100, Number(e.target.value) || 30));
      ov.pct = v / 100;
    };
    root.querySelector("#va-reg-pct")?.addEventListener("input", syncRegPct);
    root.querySelector("#va-reg-pct")?.addEventListener("change", syncRegPct);

    const syncRegPen = (e) => {
      const ov = this._ensureRegionOverride(this.selectedRegionId);
      ov.calledShotPenalty1x = parseInt(e.target.value, 10) || 0;
    };
    root.querySelector("#va-reg-cspen")?.addEventListener("input", syncRegPen);
    root.querySelector("#va-reg-cspen")?.addEventListener("change", syncRegPen);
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
