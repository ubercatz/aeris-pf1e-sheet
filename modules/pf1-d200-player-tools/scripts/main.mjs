/**
 * @file modules/pf1-d200-player-tools/scripts/main.mjs
 * D200 Player Tools — Character Creator, Level-Up Wizard, Favored Class Bonuses,
 * Character Quirks, and 1PP/3PP Content Packs.
 */

import {
  DEFAULT_CREATOR_GM_CONFIG,
  CREATOR_SETTING_DOCS,
  getCreatorGmConfig,
  CharacterCreatorApp,
  CharacterCreatorGmRulesApp,
  WorldWelcomeApp,
  openCharacterCreatorGmSettings,
  initCharacterCreatorSocket
} from "./character-creator.mjs";
import {
  LevelUpWizardApp,
  openLevelUpWizard,
  injectLevelUpButton
} from "./level-up-wizard.mjs";
import {
  getD200Core,
  ensureArchetypeAbilitiesCompendium
} from "./core-bridge.mjs";

const CORE_MODULE_ID = "pf1-altsheet-reworked";
const SELF_MODULE_ID = "pf1-d200-player-tools";

function _registerHudEntries() {
  const core = getD200Core();
  if (!core) return;

  core.ensureHudVisibilitySetting("hudVisibility_creator", {
    name: "HUD: Character Creator Button",
    hint: "Controls who can see the Creator button on the D200 HUD.",
    defaultMode: "all"
  });

  core.registerHudButton({
    id: "creator",
    label: "Creator",
    tooltip: "Open Character Creator",
    order: 50,
    visibilitySettingKey: "hudVisibility_creator",
    defaultVisibility: "all",
    onClick: () => {
      const cfg = getCreatorGmConfig();
      if (!cfg.enabled && !game.user?.isGM) {
        return ui.notifications.warn("Character Creator is currently disabled by the GM.");
      }
      new CharacterCreatorApp().render({ force: true });
    }
  });

  core.registerGmSuiteItem({
    id: "creator-rules",
    label: "Creator Rules & Content Packs",
    order: 10,
    onClick: () => openCharacterCreatorGmSettings()
  });
}

Hooks.once("init", () => {
  if (game.system?.id !== "pf1") return;

  try {
    if (!game.settings.settings.has(`${CORE_MODULE_ID}.characterCreatorConfig`)) {
      game.settings.register(CORE_MODULE_ID, "characterCreatorConfig", {
        name: "Character Creator GM Rules & Welcome Presentation",
        scope: "world",
        config: false,
        type: Object,
        default: DEFAULT_CREATOR_GM_CONFIG
      });
    }

    if (!game.settings.menus.has(`${CORE_MODULE_ID}.characterCreatorRulesMenu`)) {
      game.settings.registerMenu(CORE_MODULE_ID, "characterCreatorRulesMenu", {
        name: "Character Creator: GM Rules & Welcome Screen",
        label: "Configure Rules & Welcome",
        hint: "Control starting levels, stat methods, roll limits, allowed races/classes/feats, content packs, and welcome slides.",
        icon: "fas fa-hat-wizard",
        type: CharacterCreatorGmRulesApp,
        restricted: true
      });
    }
  } catch (e) {
    console.warn(`[${SELF_MODULE_ID}] Setting registration warning:`, e);
  }

  _registerHudEntries();
});

function _handleRenderActorSheet(app, html) {
  injectLevelUpButton(app, html);
}

Hooks.on("renderActorSheet", _handleRenderActorSheet);
Hooks.on("renderActorSheetV2", _handleRenderActorSheet);
Hooks.on("renderActorSheetPF", _handleRenderActorSheet);

Hooks.once("ready", () => {
  if (game.system?.id !== "pf1") return;

  const core = getD200Core();
  if (!core) {
    ui.notifications.error("D200 Player Tools requires D200 Core to be enabled.");
    return;
  }

  // Ensure HUD entries are mounted even if D200 Core initialized after this module's init hook
  _registerHudEntries();

  const openCreator = () => {
    const cfg = getCreatorGmConfig();
    if (!cfg.enabled && !game.user.isGM) {
      return ui.notifications.warn("Character Creator is currently disabled by the GM.");
    }
    new CharacterCreatorApp().render({ force: true });
  };

  game.aeris = game.aeris || {};
  game.aeris.openCharacterCreator = openCreator;
  game.aeris.openCharacterCreatorSettings = () => openCharacterCreatorGmSettings();
  game.aeris.openWelcomeScreen = (actor = null) => new WorldWelcomeApp(actor).render({ force: true });
  game.aeris.LevelUpWizardApp = LevelUpWizardApp;
  game.aeris.openLevelUpWizard = (actor) => openLevelUpWizard(actor);

  game.d200PlayerTools = {
    CREATOR_SETTING_DOCS,
    CharacterCreatorApp,
    CharacterCreatorGmRulesApp,
    WorldWelcomeApp,
    LevelUpWizardApp,
    openCharacterCreator: openCreator,
    openCharacterCreatorSettings: () => openCharacterCreatorGmSettings(),
    openWelcomeScreen: (actor = null) => new WorldWelcomeApp(actor).render({ force: true }),
    openLevelUpWizard: (actor) => openLevelUpWizard(actor)
  };

  initCharacterCreatorSocket();

  if (game.user.isGM) {
    setTimeout(() => {
      ensureArchetypeAbilitiesCompendium({ openAfter: false, notify: false })?.catch?.(() => {});
      const pending = game.users.filter(u => Boolean(u.getFlag(CORE_MODULE_ID, "pendingCharacterSubmission")?.payload));
      if (pending.length > 0) {
        ui.notifications.info(`${pending.length} pending player character submission(s) waiting in Creator -> GM Rules.`);
      }
    }, 1500);
  } else {
    setTimeout(async () => {
      const cfg = getCreatorGmConfig();
      const hasAssignedChar = Boolean(game.user.character);
      const hasPending = Boolean(game.user.getFlag(CORE_MODULE_ID, "pendingCharacterSubmission")?.payload);
      if (cfg.enabled !== false && cfg.autoOpenForNewPlayers !== false && !hasAssignedChar && !hasPending) {
        const app = new CharacterCreatorApp();
        await app.render({ force: true });
        if (typeof app.bringToFront === "function") app.bringToFront();
      }
    }, 1200);
  }

  console.log(`[${SELF_MODULE_ID}] D200 Player Tools ready.`);
});
