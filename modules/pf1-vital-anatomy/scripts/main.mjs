/**
 * @file modules/pf1-vital-anatomy/scripts/main.mjs
 * Entrypoint for PF1e Vital Anatomy & Paper Doll (Standalone Companion Module).
 * Works cleanly on Classic PF1e (1x) AND auto-scales 10x when PF1e D200 Master is active!
 */

import {
  MODULE_ID,
  DEFAULT_ANATOMY_GM_CONFIG,
  VITAL_ANATOMY_CHANGE_TARGETS,
  ANATOMY_PRESETS,
  BODY_VISUAL_THEMES,
  CRITICAL_SUB_TARGETS,
  getEffectiveCriticalSubTargets,
  getCriticalSubTargetById,
  getCriticalSubTargetsForRegion,
  normalizeThemeId,
  getAnatomyGmConfig,
  registerVitalAnatomyPf1Targets
} from "./anatomy-config.mjs";
import {
  SHEET_THEME_SCOPES,
  THEME_PALETTES,
  applyVitalsSheetTheme,
  syncGlobalAndOpenSheetThemes
} from "./sheet-themes.mjs";
import {
  isD200ModeForActor,
  evaluateActorAnatomyModifiers,
  computeActorAnatomyState,
  applyTargetedLimbDamage,
  applyTargetedLimbHealing,
  applyFastHealingOrRestToAnatomy,
  stabilizeLimb,
  rollLimbTraumaSave,
  rollCriticalAfflictionSave,
  computeFortificationSaveBonus,
  setLimbHpDirect,
  setActorGeneralHpDirect,
  repairArmorSections,
  clearRegionCriticalWounds,
  handleExternalActorHpUpdate
} from "./anatomy-engine.mjs";
import { injectPaperDollPanel, partitionEquippedItemsForPaperDoll } from "./paper-doll.mjs";
import {
  injectCalledShotModifier,
  handlePreCreateAttackChatMessage,
  handleRenderAnatomyChatMessage,
  handleCombatTurnTraumaSaves
} from "./combat-hooks.mjs";
import { VitalAnatomyGmControlApp, VITALS_SETTING_DOCS, openVitalAnatomyGmSettings } from "./gm-control-center.mjs";
import {
  evaluateVitalsTriggers,
  openVitalsTriggersDialog,
  downloadCustomBodyTemplate,
  buildCustomBodyTemplateSvg,
  VitalsTriggersApp
} from "./vitals-triggers.mjs";

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "vitalAnatomyConfig", {
    name: "Vitals Configuration",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_ANATOMY_GM_CONFIG
  });

  game.settings.register(MODULE_ID, "paperDollCollapsed", {
    name: "Collapse Vitals Panel",
    scope: "client",
    config: false,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, "paperDollTheme", {
    name: "Vitals Visual Theme",
    scope: "client",
    config: false,
    type: String,
    default: "world"
  });

  game.settings.register(MODULE_ID, "paperDollLayoutMode", {
    name: "Vitals Layout Mode",
    scope: "client",
    config: false,
    type: String,
    default: "world"
  });

  game.settings.register(MODULE_ID, "paperDollColorMode", {
    name: "Vitals Color Mode",
    scope: "client",
    config: false,
    type: String,
    default: "world"
  });

  game.settings.register(MODULE_ID, "paperDollThemeScope", {
    name: "Vitals Sheet Theme Scope",
    hint: "Choose whether the active Vitals theme styles only the Vitals panel, full character/NPC sheets, or all sheets and D200 windows.",
    scope: "client",
    config: true,
    type: String,
    default: "world",
    choices: {
      world: "Follow World Default",
      panel_only: "Vitals Panel Only",
      full_sheet: "Full Character & NPC Sheets",
      global_all: "Full Sheets + Item Sheets & D200 Windows"
    },
    onChange: () => syncGlobalAndOpenSheetThemes()
  });

  game.settings.registerMenu(MODULE_ID, "vitalAnatomyControlMenu", {
    name: "Vitals GM Control Center",
    label: "Open GM Control Center",
    hint: "Configure region HP %, negative floor scaling, debuff tables, visual themes, colors/lighting, armor trauma, event triggers, and immunities.",
    icon: "fas fa-heart-pulse",
    type: VitalAnatomyGmControlApp,
    restricted: true
  });

  registerVitalAnatomyPf1Targets();
});

Hooks.once("ready", () => {
  if (game.system?.id !== "pf1") return;
  registerVitalAnatomyPf1Targets();

  const api = {
    MODULE_ID,
    VITAL_ANATOMY_CHANGE_TARGETS,
    ANATOMY_PRESETS,
    BODY_VISUAL_THEMES,
    CRITICAL_SUB_TARGETS,
    getEffectiveCriticalSubTargets,
    getCriticalSubTargetById,
    getCriticalSubTargetsForRegion,
    SHEET_THEME_SCOPES,
    THEME_PALETTES,
    normalizeThemeId,
    applyVitalsSheetTheme,
    syncGlobalAndOpenSheetThemes,
    getConfig: getAnatomyGmConfig,
    isD200ModeForActor,
    evaluateActorAnatomyModifiers,
    computeActorAnatomyState,
    partitionEquippedItemsForPaperDoll,
    applyTargetedLimbDamage,
    applyTargetedLimbHealing,
    applyFastHealingOrRestToAnatomy,
    stabilizeLimb,
    rollLimbTraumaSave,
    rollCriticalAfflictionSave,
    computeFortificationSaveBonus,
    setLimbHpDirect,
    setActorGeneralHpDirect,
    repairArmorSections,
    clearRegionCriticalWounds,
    evaluateVitalsTriggers,
    openTriggers: openVitalsTriggersDialog,
    downloadTemplate: downloadCustomBodyTemplate,
    buildCustomBodyTemplateSvg,
    openSettings: openVitalAnatomyGmSettings,
    VITALS_SETTING_DOCS,
    VitalAnatomyGmControlApp,
    VitalsTriggersApp
  };
  game.vitalAnatomy = api;
  game.vitals = api;

  syncGlobalAndOpenSheetThemes();

  console.log(`[${MODULE_ID}] Vitals ready (D200 Auto-Bridge: ${isD200ModeForActor() ? "ACTIVE 10x" : "Classic 1x"})`);
});

// ── Actor Sheet Left-Hand Vitals Dock, Full-Sheet Theme & Inventory Filter ──
function _handleRenderActorSheet(app, html) {
  try {
    injectPaperDollPanel(app, html);
  } catch (err) {
    console.warn(`[${MODULE_ID}] Vitals render warning:`, err);
  }
}
Hooks.on("renderActorSheet", _handleRenderActorSheet);
Hooks.on("renderActorSheetV2", _handleRenderActorSheet);
Hooks.on("renderActorSheetPF", _handleRenderActorSheet);

// ── Item Sheet Theme Skinning (active when Scope = Full Sheets + Item Sheets & D200 Windows) ──
function _handleRenderItemSheet(app, html) {
  try {
    const root = html instanceof HTMLElement ? html : html?.[0] || app?.element;
    if (root) applyVitalsSheetTheme(root, { isItemSheet: true });
  } catch (err) {}
}
Hooks.on("renderItemSheet", _handleRenderItemSheet);
Hooks.on("renderItemSheetV2", _handleRenderItemSheet);
Hooks.on("renderItemSheetPF", _handleRenderItemSheet);

// ── General HP Change Sync (Proportional Region Cap Updates) ──
Hooks.on("updateActor", (actor, changes, _opts, userId) => {
  if (game.user?.id !== userId) return;
  handleExternalActorHpUpdate(actor, changes).catch(err =>
    console.warn(`[${MODULE_ID}] HP cap sync warning:`, err)
  );
});

// ── Attack Dialog Targeted Strike (Called Shot) Injection ──
function _handleRenderAttackDialog(app, html) {
  try {
    injectCalledShotModifier(app, html);
  } catch (err) {
    console.warn(`[${MODULE_ID}] Called shot dialog warning:`, err);
  }
}
Hooks.on("renderAttackDialog", _handleRenderAttackDialog);
Hooks.on("renderActionUseDialog", _handleRenderAttackDialog);
Hooks.on("renderDialog", _handleRenderAttackDialog);
Hooks.on("renderApplicationV2", (app, html) => {
  const ctorName = String(app?.constructor?.name || "");
  if (!app?.change && (/AttackDialog|ActionUse/i.test(ctorName) || Boolean(app?.action))) {
    _handleRenderAttackDialog(app, html);
  }
});

// ── Chat Cards (Called Shot Apply-Damage & Trauma Save Buttons) ──
Hooks.on("preCreateChatMessage", handlePreCreateAttackChatMessage);
Hooks.on("renderChatMessageHTML", handleRenderAnatomyChatMessage);

// ── Combat Turn Start Automatic Trauma Saving Throws ──
Hooks.on("updateCombat", (combat, updateData) => {
  handleCombatTurnTraumaSaves(combat, updateData).catch(err =>
    console.warn(`[${MODULE_ID}] Turn trauma save warning:`, err)
  );
});
