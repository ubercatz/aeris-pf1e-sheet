/**
 * @file modules/pf1-d200-gm-tools/scripts/main.mjs
 * D200 GM Tools — Monster Creator, Encounter Difficulty Estimator,
 * Procedural Gear Forge & Hoard Builder, Monster Knowledge Identify & Audit,
 * and GM Homebrew & Bulk Importer.
 */

import { GranularForgeApp } from "./gear-forge.mjs";
import {
  MonsterKnowledgeEngine,
  MonsterKnowledgeAuditDialog,
  MonsterRecallPickerApp,
  MonsterDossierApp,
  scanCreatureIntel,
  extractTaxonomy,
  computeIdentifyDc
} from "./monster-knowledge.mjs";
import {
  MonsterCreatorApp,
  openMonsterCreator,
  injectMonsterCreatorEditButton
} from "./monster-creator.mjs";
import {
  EncounterEstimatorApp,
  openEncounterEstimator,
  evaluateEncounter
} from "./encounter-estimator.mjs";
import {
  GmHomebrewImporterApp,
  openGmHomebrewImporter
} from "./homebrew-importer.mjs";
import {
  DEFAULT_GM_TOOLS_CONFIG,
  GM_TOOLS_SETTING_DOCS,
  getGmToolsConfig,
  GmToolsSettingsApp,
  openGmToolsSettingsDialog
} from "./gm-tools-settings.mjs";
import { getD200Core } from "./core-bridge.mjs";

const CORE_MODULE_ID = "pf1-altsheet-reworked";
const SELF_MODULE_ID = "pf1-d200-gm-tools";

MonsterKnowledgeEngine.MonsterKnowledgeAuditDialog = MonsterKnowledgeAuditDialog;

function _registerHudAndServices() {
  const core = getD200Core();
  if (!core) return;

  core.registerService("openGmHomebrewImporter", (opts) => openGmHomebrewImporter(opts));

  core.ensureHudVisibilitySetting("hudVisibility_identify", {
    name: "HUD: Monster Identify Button",
    hint: "Controls who can see the Identify button on the D200 HUD.",
    defaultMode: "all"
  });
  core.ensureHudVisibilitySetting("hudVisibility_forge", {
    name: "HUD: Standalone Forge Button",
    hint: "Optional standalone Forge button on the D200 HUD (also available inside GM Suite).",
    defaultMode: "disabled"
  });

  core.registerHudButton({
    id: "identify",
    label: "Identify",
    tooltip: "Identify Targeted Monster",
    order: 10,
    visibilitySettingKey: "hudVisibility_identify",
    defaultVisibility: "all",
    onClick: () => MonsterKnowledgeEngine.identifyTarget()
  });

  core.registerHudButton({
    id: "forge",
    label: "Forge",
    tooltip: "Open Procedural Loot Forge",
    order: 60,
    gmOnly: true,
    visibilitySettingKey: "hudVisibility_forge",
    defaultVisibility: "disabled",
    onClick: () => new GranularForgeApp().render({ force: true })
  });

  core.registerGmSuiteItem({
    id: "gm-tools-settings",
    label: "GM Tools & Forge Settings",
    order: 15,
    onClick: () => openGmToolsSettingsDialog()
  });

  core.registerGmSuiteItem({
    id: "monster-creator",
    label: "Monster Creator",
    order: 20,
    onClick: () => openMonsterCreator()
  });

  core.registerGmSuiteItem({
    id: "fight-sim",
    label: "Fight Estimator",
    order: 30,
    onClick: () => openEncounterEstimator()
  });

  core.registerGmSuiteItem({
    id: "forge",
    label: "Gear Forge & Hoard",
    order: 50,
    onClick: () => new GranularForgeApp().render({ force: true })
  });

  core.registerGmSuiteItem({
    id: "homebrew-importer",
    label: "Homebrew & Bulk Importer",
    order: 60,
    onClick: () => openGmHomebrewImporter()
  });

  core.registerGmSuiteItem({
    id: "data-vault",
    label: "Data Vault & Compendiums",
    order: 70,
    onClick: () => openGmHomebrewImporter({ tab: "vault" })
  });

  core.registerGmSuiteItem({
    id: "monster-dossiers",
    label: "Party Monster Dossiers",
    order: 75,
    onClick: () => new MonsterDossierApp().render({ force: true })
  });

  core.registerGmSuiteItem({
    id: "audit",
    label: "Last Knowledge Audit",
    order: 80,
    onClick: () => {
      if (MonsterKnowledgeEngine.lastAuditPayload) {
        new MonsterKnowledgeAuditDialog(MonsterKnowledgeEngine.lastAuditPayload).render({ force: true });
      } else {
        ui.notifications.info("No knowledge checks audited yet this session.");
      }
    }
  });
}

function _registerSettingSafe(key, config) {
  try {
    if (!game.settings.settings.has(`${CORE_MODULE_ID}.${key}`)) {
      game.settings.register(CORE_MODULE_ID, key, config);
    }
  } catch (e) {
    console.warn(`[${SELF_MODULE_ID}] Setting registration warning (${key}):`, e);
  }
}

Hooks.once("init", () => {
  if (game.system?.id !== "pf1") return;

  _registerSettingSafe("forgeSettings", {
    name: "Forge Preferences",
    scope: "world",
    config: false,
    type: Object,
    default: {
      scale10x: true,
      allowCurse: true,
      allowMythic: false,
      allowArtifacts: false,
      allowFlaws: true,
      allowBoons: true,
      flawChance: 15,
      boonChance: 15,
      materialChance: 25
    }
  });

  _registerSettingSafe("forgeCompendiums", {
    name: "Forge Tab Compendiums",
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });

  _registerSettingSafe("gmToolsConfig", {
    name: "GM Tools & Identify Preferences",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_GM_TOOLS_CONFIG
  });

  try {
    if (!game.settings.menus.has(`${CORE_MODULE_ID}.gmToolsSettingsMenu`)) {
      game.settings.registerMenu(CORE_MODULE_ID, "gmToolsSettingsMenu", {
        name: "D200 GM Tools: Forge & Identify Settings",
        label: "Configure GM Tools",
        hint: "Self-documenting settings for Gear Forge defaults, High-Power D200 loot mods, and Monster Identify misinformation rules.",
        icon: "fas fa-sliders-h",
        type: GmToolsSettingsApp,
        restricted: true
      });
    }
    if (!game.settings.menus.has(`${CORE_MODULE_ID}.monsterCreatorMenu`)) {
      game.settings.registerMenu(CORE_MODULE_ID, "monsterCreatorMenu", {
        name: "GM Monster Creator & Bestiary CR Calculator",
        label: "Open Monster Creator",
        hint: "Build PF1e and D200 monsters with granular stats, gear, CR breakdown, party benchmarking, and compendium export.",
        icon: "fas fa-dragon",
        type: MonsterCreatorApp,
        restricted: true
      });
    }
  } catch (e) {
    console.warn(`[${SELF_MODULE_ID}] Menu registration warning:`, e);
  }

  _registerHudAndServices();
});

function _handleRenderActorSheet(app, html) {
  injectMonsterCreatorEditButton(app, html);
}

Hooks.on("renderActorSheet", _handleRenderActorSheet);
Hooks.on("renderActorSheetV2", _handleRenderActorSheet);
Hooks.on("renderActorSheetPF", _handleRenderActorSheet);

Hooks.once("ready", () => {
  if (game.system?.id !== "pf1") return;

  const core = getD200Core();
  if (!core) {
    ui.notifications.error("D200 GM Tools requires D200 Core to be enabled.");
    return;
  }

  _registerHudAndServices();

  game.aeris = game.aeris || {};
  game.aeris.MonsterKnowledgeEngine = MonsterKnowledgeEngine;
  game.aeris.MonsterDossierApp = MonsterDossierApp;
  game.aeris.openMonsterDossier = (opts) => new MonsterDossierApp(opts).render({ force: true });
  game.aeris.identifyMonster = (actor, token) => MonsterKnowledgeEngine.identifyTarget(actor, token);
  game.aeris.GranularForgeApp = GranularForgeApp;
  game.aeris.openForge = () => new GranularForgeApp().render({ force: true });
  game.aeris.MonsterCreatorApp = MonsterCreatorApp;
  game.aeris.openMonsterCreator = (opts) => openMonsterCreator(opts);
  game.aeris.EncounterEstimatorApp = EncounterEstimatorApp;
  game.aeris.openEncounterEstimator = (opts) => openEncounterEstimator(opts);
  game.aeris.evaluateEncounter = evaluateEncounter;
  game.aeris.GmHomebrewImporterApp = GmHomebrewImporterApp;
  game.aeris.openGmHomebrewImporter = (opts) => openGmHomebrewImporter(opts);

  game.d200GmTools = {
    GM_TOOLS_SETTING_DOCS,
    getGmToolsConfig,
    GmToolsSettingsApp,
    openGmToolsSettingsDialog,
    MonsterKnowledgeEngine,
    MonsterKnowledgeAuditDialog,
    MonsterRecallPickerApp,
    MonsterDossierApp,
    openMonsterDossier: (opts) => new MonsterDossierApp(opts).render({ force: true }),
    scanCreatureIntel,
    extractTaxonomy,
    computeIdentifyDc,
    identifyMonster: (actor, token) => MonsterKnowledgeEngine.identifyTarget(actor, token),
    GranularForgeApp,
    openForge: () => new GranularForgeApp().render({ force: true }),
    MonsterCreatorApp,
    openMonsterCreator,
    EncounterEstimatorApp,
    openEncounterEstimator,
    evaluateEncounter,
    GmHomebrewImporterApp,
    openGmHomebrewImporter
  };

  globalThis.MonsterKnowledgeEngine = MonsterKnowledgeEngine;

  console.log(`[${SELF_MODULE_ID}] D200 GM Tools ready.`);
});
