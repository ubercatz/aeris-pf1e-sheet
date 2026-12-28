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
  getAnatomyGmConfig,
  registerVitalAnatomyPf1Targets
} from "./anatomy-config.mjs";
import {
  isD200ModeForActor,
  evaluateActorAnatomyModifiers,
  computeActorAnatomyState,
  applyTargetedLimbDamage,
  applyTargetedLimbHealing,
  applyFastHealingOrRestToAnatomy,
  stabilizeLimb,
  rollLimbTraumaSave,
  setLimbHpDirect,
  setActorGeneralHpDirect,
  repairArmorSections,
  handleExternalActorHpUpdate
} from "./anatomy-engine.mjs";
import { injectPaperDollPanel, partitionEquippedItemsForPaperDoll } from "./paper-doll.mjs";
import {
  injectCalledShotModifier,
  handlePreCreateAttackChatMessage,
  handleRenderAnatomyChatMessage,
  handleCombatTurnTraumaSaves
} from "./combat-hooks.mjs";
import { VitalAnatomyGmControlApp, openVitalAnatomyGmSettings } from "./gm-control-center.mjs";

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "vitalAnatomyConfig", {
    name: "Vital Anatomy & Paper Doll Configuration",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_ANATOMY_GM_CONFIG
  });

  game.settings.register(MODULE_ID, "paperDollCollapsed", {
    name: "Collapse Paper-Doll Dock",
    scope: "client",
    config: false,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, "paperDollTheme", {
    name: "Paper-Doll Visual Theme",
    scope: "client",
    config: false,
    type: String,
    default: "world"
  });

  game.settings.register(MODULE_ID, "paperDollLayoutMode", {
    name: "Paper-Doll Layout Mode (Docked vs Expanded Summary)",
    scope: "client",
    config: false,
    type: String,
    default: "world"
  });

  game.settings.register(MODULE_ID, "paperDollColorMode", {
    name: "Paper-Doll Color Mode (Theme Default / Dark / Light)",
    scope: "client",
    config: false,
    type: String,
    default: "world"
  });

  game.settings.registerMenu(MODULE_ID, "vitalAnatomyControlMenu", {
    name: "Vital Anatomy & Paper Doll: GM Control Center",
    label: "Open GM Control Center",
    hint: "Configure overlapping region HP %, negative floor scaling, gradual debuff tables, trauma save fail damage, called shot rules, and creature immunities.",
    icon: "fas fa-heart-pulse",
    type: VitalAnatomyGmControlApp,
    restricted: true
  });

  // Register custom Vital Anatomy targets into PF1e v12's native Changes dropdown!
  registerVitalAnatomyPf1Targets();
});

Hooks.once("ready", () => {
  if (game.system?.id !== "pf1") return;
  registerVitalAnatomyPf1Targets();

  // Expose public API for macros, GMs, and cross-module synergy (e.g. PF1e D200 Master)
  game.vitalAnatomy = {
    MODULE_ID,
    VITAL_ANATOMY_CHANGE_TARGETS,
    ANATOMY_PRESETS,
    BODY_VISUAL_THEMES,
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
    setLimbHpDirect,
    setActorGeneralHpDirect,
    repairArmorSections,
    openSettings: openVitalAnatomyGmSettings,
    VitalAnatomyGmControlApp
  };

  console.log(`[${MODULE_ID}] PF1e Vital Anatomy & Paper Doll ready (D200 Auto-Bridge: ${isD200ModeForActor() ? "ACTIVE 10x" : "Classic 1x"})`);
});

// ── Actor Sheet Left-Hand Paper-Doll Dock & Inventory Filter ──
function _handleRenderActorSheet(app, html) {
  try {
    injectPaperDollPanel(app, html);
  } catch (err) {
    console.warn(`[${MODULE_ID}] Paper-doll render warning:`, err);
  }
}
Hooks.on("renderActorSheet", _handleRenderActorSheet);
Hooks.on("renderActorSheetV2", _handleRenderActorSheet);
Hooks.on("renderActorSheetPF", _handleRenderActorSheet);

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
