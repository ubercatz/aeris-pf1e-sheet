import { apply10xConditionRegistry } from "./conditions.mjs";
import { CompendiumCache } from "./compendium-cache.mjs";
import { GranularForgeApp } from "./gear-forge.mjs";
import { MonsterKnowledgeEngine } from "./monster-knowledge.mjs";
import { AerisFloatingHud } from "./hud.mjs";
import { injectActorSheetCraftButtons } from "./sheet-craft-buttons.mjs";
import {
  DEFAULT_CREATOR_GM_CONFIG,
  getCreatorGmConfig,
  CharacterCreatorApp,
  CharacterCreatorGmRulesApp,
  WorldWelcomeApp,
  openCharacterCreatorGmSettings,
  initCharacterCreatorSocket
} from "./character-creator.mjs";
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
  LevelUpWizardApp,
  openLevelUpWizard,
  injectLevelUpButton
} from "./level-up-wizard.mjs";
import {
  MerchantShopApp,
  openMerchantShops,
  registerMerchantShopSettings,
  initMerchantShopSocket
} from "./merchant-shop.mjs";
import {
  ensureArtisanToolsCompendium,
  checkCraftingStationProximity,
  tagSelectedPlaceableAsStation,
  matchCraftingAbilityRulesForItem,
  getWorkshopGmConfig,
  CRAFT_EFFECT_SCOPE_CHOICES,
  formatCraftEffectPills
} from "./artisan-tools-registry.mjs";
import {
  GmHomebrewImporterApp,
  openGmHomebrewImporter
} from "./homebrew-importer.mjs";
import {
  injectInventoryVarianceBadges,
  injectItemSheetVariancePanel
} from "./item-variance-inspector.mjs";
import {
  DEFAULT_HARVEST_GM_CONFIG,
  MonsterHarvestApp,
  openMonsterHarvestDialog,
  openHarvestGmConfigDialog,
  detectCreatureHarvestTable,
  evaluateItemSalvagePreview,
  executeItemSalvageOrDisenchant,
  injectCombatQuickHarvestModifier,
  handleCombatQuickHarvestChatMessage
} from "./harvest-salvage.mjs";
import {
  ensureArchetypeAbilitiesCompendium,
  resolveArchetypeFeaturesForLevel,
  AerisDataVault
} from "./data-storage.mjs";

const MODULE_ID = "pf1-altsheet-reworked";

/**
 * Safely assigns a property without throwing if a PF1e v12 DataModel
 * defines it as a read-only getter.
 */
function safeSet(obj, prop, value) {
  if (!obj || typeof obj !== "object") return;
  try {
    let proto = obj;
    while (proto && proto !== Object.prototype) {
      const desc = Object.getOwnPropertyDescriptor(proto, prop);
      if (desc) {
        if (desc.get && !desc.set) return;
        if ("writable" in desc && !desc.writable) return;
        break;
      }
      proto = Object.getPrototypeOf(proto);
    }
    obj[prop] = value;
  } catch (e) {
    // Ignore read-only DataModel properties
  }
}

let _vanillaPf1Config = null;

function _assignConfigMap(target, source) {
  if (!target || !source) return;
  for (const [k, v] of Object.entries(source)) {
    if (v && typeof v === "object" && !Array.isArray(v) && target[k] && typeof target[k] === "object") {
      _assignConfigMap(target[k], v);
    } else {
      safeSet(target, k, v);
    }
  }
}

/**
 * Applies or restores 10x Granularity formulas directly on `pf1.config`
 * so PF1e v12's native ClassModel, BaseCharacterModel, Action, and Change
 * systems calculate BAB, Saving Throws, Size Mods, and Iterative Attacks
 * consistently across sheets, attack dialogs, tooltips, and chat rolls.
 */
function apply10xConfig({ resetActors = false } = {}) {
  if (!pf1?.config) return;

  if (!_vanillaPf1Config) {
    _vanillaPf1Config = {
      classSkillBonus: pf1.config.classSkillBonus,
      nonProficiencyPenalty: pf1.config.nonProficiencyPenalty,
      iterativeExtraAttacks: pf1.config.iterativeExtraAttacks,
      iterativeAttackModifier: pf1.config.iterativeAttackModifier,
      naturalSecondaryPenalty: pf1.config.naturalAttacks?.secondary?.penalty,
      flurryBonus: pf1.config.extraAttacks?.flurry?.bonus,
      flurryModToAll: pf1.config.extraAttacks?.flurry?.modToAll,
      classBABFormulas: foundry.utils.deepClone(pf1.config.classBABFormulas),
      classFractionalBABFormulas: foundry.utils.deepClone(pf1.config.classFractionalBABFormulas),
      classSavingThrowFormulas: foundry.utils.deepClone(pf1.config.classSavingThrowFormulas),
      classFractionalSavingThrowFormulas: foundry.utils.deepClone(pf1.config.classFractionalSavingThrowFormulas),
      sizeMods: foundry.utils.deepClone(pf1.config.sizeMods),
      sizeSpecialMods: foundry.utils.deepClone(pf1.config.sizeSpecialMods),
      sizeFlyMods: foundry.utils.deepClone(pf1.config.sizeFlyMods),
      sizeStealthMods: foundry.utils.deepClone(pf1.config.sizeStealthMods)
    };
  }

  let is10x = true;
  let useFractional = true;
  try {
    is10x = game.settings.get(MODULE_ID, "enable10xGranularity");
    useFractional = game.settings.get(MODULE_ID, "enableFractionalProgression");
  } catch (e) {
    // Fallback to defaults if called before settings are readable
  }

  if (is10x) {
    pf1.config.classSkillBonus = 30;
    pf1.config.nonProficiencyPenalty = -40;
    pf1.config.iterativeExtraAttacks = "min(3, ceil(@bab / 50) - 1)";
    pf1.config.iterativeAttackModifier = "@attackCount * -50";
    if (pf1.config.naturalAttacks?.secondary) {
      safeSet(pf1.config.naturalAttacks.secondary, "penalty", "-50");
    }
    if (pf1.config.extraAttacks?.flurry) {
      safeSet(pf1.config.extraAttacks.flurry, "bonus", "-(@attackSetCount * 50)");
      safeSet(pf1.config.extraAttacks.flurry, "modToAll", "-(@fullAttack * 20)");
    }

    // Class BAB progression (natively feeds ClassModel.babBase, _bab change, CMB, CMD, attacks)
    if (pf1.config.classBABFormulas) {
      if (useFractional) {
        safeSet(pf1.config.classBABFormulas, "low", "@hitDice * 5");
        safeSet(pf1.config.classBABFormulas, "med", "@hitDice * 7.5");
        safeSet(pf1.config.classBABFormulas, "high", "@hitDice * 10");
      } else {
        safeSet(pf1.config.classBABFormulas, "low", "floor(@hitDice * 0.5) * 10");
        safeSet(pf1.config.classBABFormulas, "med", "floor(@hitDice * 0.75) * 10");
        safeSet(pf1.config.classBABFormulas, "high", "@hitDice * 10");
      }
    }
    if (pf1.config.classFractionalBABFormulas) {
      safeSet(pf1.config.classFractionalBABFormulas, "low", "@hitDice * 5");
      safeSet(pf1.config.classFractionalBABFormulas, "med", "@hitDice * 7.5");
      safeSet(pf1.config.classFractionalBABFormulas, "high", "@hitDice * 10");
    }

    // Class Saving Throw progression (10x scaled natively in ClassModel)
    if (pf1.config.classSavingThrowFormulas) {
      for (const clsType of ["base", "npc", "racial"]) {
        if (pf1.config.classSavingThrowFormulas[clsType]) {
          safeSet(pf1.config.classSavingThrowFormulas[clsType], "low", "floor(@hitDice / 3) * 10");
          safeSet(pf1.config.classSavingThrowFormulas[clsType], "high", "20 + floor(@hitDice / 2) * 10");
        }
      }
      if (pf1.config.classSavingThrowFormulas.prestige) {
        safeSet(pf1.config.classSavingThrowFormulas.prestige, "low", "floor((1 + @hitDice) / 3) * 10");
        safeSet(pf1.config.classSavingThrowFormulas.prestige, "high", "floor((1 + @hitDice) / 2) * 10");
      }
    }
    if (pf1.config.classFractionalSavingThrowFormulas) {
      safeSet(pf1.config.classFractionalSavingThrowFormulas, "goodSaveBonus", "20");
      for (const clsType of ["base", "prestige", "npc", "racial"]) {
        if (pf1.config.classFractionalSavingThrowFormulas[clsType]) {
          safeSet(pf1.config.classFractionalSavingThrowFormulas[clsType], "low", "@hitDice * 10 / 3");
          safeSet(pf1.config.classFractionalSavingThrowFormulas[clsType], "high", "@hitDice * 5");
        }
      }
    }

    // Size Modifiers (10x scaled natively for AC, Attacks, CMB, CMD, Fly, Stealth)
    for (const key of ["sizeMods", "sizeSpecialMods", "sizeFlyMods", "sizeStealthMods"]) {
      if (pf1.config[key] && _vanillaPf1Config[key]) {
        for (const [sz, val] of Object.entries(_vanillaPf1Config[key])) {
          safeSet(pf1.config[key], sz, val * 10);
        }
      }
    }
  } else {
    pf1.config.classSkillBonus = _vanillaPf1Config.classSkillBonus;
    pf1.config.nonProficiencyPenalty = _vanillaPf1Config.nonProficiencyPenalty;
    pf1.config.iterativeExtraAttacks = _vanillaPf1Config.iterativeExtraAttacks;
    pf1.config.iterativeAttackModifier = _vanillaPf1Config.iterativeAttackModifier;
    if (pf1.config.naturalAttacks?.secondary) {
      safeSet(pf1.config.naturalAttacks.secondary, "penalty", _vanillaPf1Config.naturalSecondaryPenalty);
    }
    if (pf1.config.extraAttacks?.flurry) {
      safeSet(pf1.config.extraAttacks.flurry, "bonus", _vanillaPf1Config.flurryBonus);
      safeSet(pf1.config.extraAttacks.flurry, "modToAll", _vanillaPf1Config.flurryModToAll);
    }
    for (const key of [
      "classBABFormulas",
      "classFractionalBABFormulas",
      "classSavingThrowFormulas",
      "classFractionalSavingThrowFormulas",
      "sizeMods",
      "sizeSpecialMods",
      "sizeFlyMods",
      "sizeStealthMods"
    ]) {
      if (pf1.config[key] && _vanillaPf1Config[key]) {
        _assignConfigMap(pf1.config[key], foundry.utils.deepClone(_vanillaPf1Config[key]));
      }
    }
  }

  if (resetActors && game.actors?.contents) {
    for (const actor of game.actors.contents) {
      try {
        actor.reset();
      } catch (e) {
        console.warn(`D200 Master | Failed to reset actor ${actor.name}:`, e);
      }
    }
  }
}

// ─── INIT: CONFIG, SETTINGS & STYLES ───────────────────────────────────────

Hooks.once("init", () => {
  if (game.system?.id !== "pf1") return;

  registerMerchantShopSettings();

  game.settings.register(MODULE_ID, "workshopGmConfig", {
    name: "Workshop GM Configuration",
    scope: "world",
    config: false,
    type: Object,
    default: {
      failMode: "strikes",
      strikeThresholdType: "fixed",
      fixedStrikes: 3,
      flawBoonEnabled: true,
      limitBreakMinRank: 100,
      limitBreakMaxDaily: 1,
      simpleMundaneDc: 120,
      martialMundaneDc: 150,
      exoticMundaneDc: 180,
      magicBaseDc: 220,
      magicLinear: 15,
      magicQuad: 5,
      magicRushedDc: 50,
      backlashSeverityMult: 1.0,
      hardnessSoakEnabled: true,
      rankEnhancementCaps: {
        50: 1,
        80: 2,
        110: 3,
        140: 4,
        170: 5,
        200: 10
      }
    }
  });

  game.settings.register(MODULE_ID, "forgeSettings", {
    name: "Forge Preferences",
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });

  game.settings.register(MODULE_ID, "forgeCompendiums", {
    name: "Forge Tab Compendiums",
    scope: "world",
    config: false,
    type: Object,
    default: {
      weapons: ["pf1.weapons-and-ammo"],
      armor: ["pf1.armors-and-shields"],
      ammo: ["pf1.weapons-and-ammo"],
      batch: ["pf1.weapons-and-ammo", "pf1.armors-and-shields", "pf1.items"]
    }
  });

  game.settings.register(MODULE_ID, "craftCompendiums", {
    name: "Crafting Discipline Compendiums",
    scope: "world",
    config: false,
    type: Object,
    default: {
      weapon: ["pf1.weapons-and-ammo"],
      bow: ["pf1.weapons-and-ammo"],
      armor: ["pf1.armors-and-shields"],
      firearm: ["pf1.weapons-and-ammo"],
      alchemy: ["pf1.items", "pf1.weapons-and-ammo"],
      poison: ["pf1.items"],
      siege: ["pf1.weapons-and-ammo"]
    }
  });

  game.settings.register(MODULE_ID, "enable10xGranularity", {
    name: "Enable 10x Granularity Engine",
    hint: "Scales base dice faces (1d6 -> 1d60) and flat modifiers by 10x.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: () => {
      apply10xConfig({ resetActors: true });
      apply10xConditionRegistry();
    }
  });

  game.settings.register(MODULE_ID, "enableFractionalProgression", {
    name: "Enable Fractional Progression",
    hint: "Uses true fractional stacking for Base Attack Bonus across multiclassing.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: () => apply10xConfig({ resetActors: true })
  });

  game.settings.register(MODULE_ID, "scaleSmallBuffs", {
    name: "Scale Small Buffs/Debuffs (<10)",
    hint: "When enabled, conditions and buffs will only scale flat modifiers under 10.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "customProperties", {
    name: "Custom Forge Properties",
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });

  game.settings.register(MODULE_ID, "workshopCustomRecipes", {
    name: "Workshop Custom Recipes & Blueprint Overrides",
    scope: "world",
    config: false,
    type: Object,
    default: { custom: [], overrides: {} }
  });

  game.settings.register(MODULE_ID, "customArchetypes", {
    name: "GM Custom & Imported Class Archetypes",
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  game.settings.register(MODULE_ID, "customFavoredClassBonuses", {
    name: "GM Custom & Imported Favored Class Bonuses",
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  game.settings.register(MODULE_ID, "harvestGmConfig", {
    name: "Monster Harvesting & Combat Quick Harvest Configuration",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_HARVEST_GM_CONFIG
  });

  game.settings.register(MODULE_ID, "requireTradeTools", {
    name: "Workshop: Require Artisan Trade Tools",
    hint: "When enabled, characters must carry the appropriate trade tools (Standard, Masterwork +20, or Runeforged +50) to craft in that discipline.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register(MODULE_ID, "requireCraftingStation", {
    name: "Workshop: Require Nearby Workbench / Station / Region",
    hint: "When enabled (OFF by default), players can only craft when within range of a matching workbench token, tile, or scene region.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });

  game.settings.register(MODULE_ID, "craftingStationRange", {
    name: "Workshop: Workbench Proximity Range (ft)",
    hint: "Maximum distance in feet from a matching workbench token or tile when station proximity is enabled.",
    scope: "world",
    config: true,
    type: Number,
    default: 15
  });

  game.settings.register(MODULE_ID, "characterCreatorConfig", {
    name: "Character Creator GM Rules & Welcome Presentation",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_CREATOR_GM_CONFIG
  });

  game.settings.registerMenu(MODULE_ID, "characterCreatorRulesMenu", {
    name: "Character Creator: GM Rules & Welcome Screen",
    label: "Open GM Creator Rules",
    hint: "GM-only control center to enable/disable races, classes, class categories (Occult/Psychics, Spellcasters, 3PP), banned feats, stat roll rules & rerolls, additional starting gold, and Welcome slides.",
    icon: "fas fa-hat-wizard",
    type: CharacterCreatorGmRulesApp,
    restricted: true
  });

  game.settings.registerMenu(MODULE_ID, "monsterCreatorMenu", {
    name: "GM Monster Creator & Bestiary CR Calculator",
    label: "Open Monster Creator",
    hint: "GM-only Bestiary-calibrated Monster Creator with 100+ Paizo & 3PP abilities, templates, class levels, special races, and unlocked compendium export.",
    icon: "fas fa-dragon",
    type: MonsterCreatorApp,
    restricted: true
  });

  apply10xConfig();

  // Ensure Cloudflare/browsers never serve a stale cached aeris-pf1e.css
  const modVersion = game.modules.get(MODULE_ID)?.version || Date.now();
  if (!document.getElementById("aeris-pf1e-css-fresh")) {
    const cssLink = document.createElement("link");
    cssLink.id = "aeris-pf1e-css-fresh";
    cssLink.rel = "stylesheet";
    cssLink.href = `modules/${MODULE_ID}/styles/aeris-pf1e.css?v=${encodeURIComponent(modVersion)}`;
    document.head.appendChild(cssLink);
  }

  // Inject Chat Card & Anti-Tamper CSS
  const aerisStyles = document.createElement("style");
  aerisStyles.innerHTML = `
    .aeris-crit-fail {
      color: #aa0200 !important;
      border-color: #aa0200 !important;
      text-shadow: 0 0 4px rgba(170, 2, 0, 0.4) !important;
      background-color: rgba(170, 2, 0, 0.1) !important;
    }
    .aeris-crit-fail-die {
      color: #aa0200 !important;
      font-weight: bold !important;
    }
    .dice-roll.is-tampered .dice-total,
    .dice-roll.tampered .dice-total,
    .is-tampered .dice-total {
      background: rgba(0, 0, 0, 0.1) !important;
      border: 1px solid var(--color-border-light-2, #999) !important;
      color: var(--color-text-dark-primary, #191813) !important;
      box-shadow: none !important;
    }
    .is-tampered .fa-triangle-exclamation,
    .tampered .fa-triangle-exclamation,
    .dice-roll.is-tampered .fa-triangle-exclamation {
      display: none !important;
    }
  `;
  document.head.appendChild(aerisStyles);
});

// ─── ITEM SHEET INJECTOR (v14 NATIVE DOM) ─────────────────────────────────

function _injectItemSheet10xControls(app, html) {
  const item = app.document || app.item;
  if (!item) return;

  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".aeris-10x-item-controls")) return;

  const is10xEnabled = game.settings.get(MODULE_ID, "enable10xGranularity");

  if (is10xEnabled && !item.getFlag(MODULE_ID, "is10xScaled")) {
    const restore = (selector, val) => {
      if (val === undefined) return;
      const el = root.querySelector(selector);
      if (el) el.value = val;
    };
    restore('input[name="system.armor.value"]', item._source?.system?.armor?.value);
    restore('input[name="system.armor.acp"]', item._source?.system?.armor?.acp);
    restore('input[name="system.armor.dex"]', item._source?.system?.armor?.dex);
    restore('input[name="system.enh"]', item._source?.system?.enh);
    restore('input[name="system.hp.base"]', item._source?.system?.hp?.base);
    restore('input[name="system.hardness"]', item._source?.system?.hardness);
  }

  root.querySelectorAll('input[name$="critMult"], input[name*="critMult"]').forEach(el => {
    el.setAttribute("step", "any");
    el.setAttribute("data-dtype", "Number");
  });

  const target = root.querySelector('.tab[data-tab="advanced"]')
    || root.querySelector(".sheet-body")
    || root.querySelector("section.window-content");
  if (!target) return;

  const wrapper = document.createElement("div");
  wrapper.className = "aeris-10x-item-controls";

  let inner = "";
  if (["weapon", "spell", "attack"].includes(item.type)) {
    const currentFumble = item.getFlag(MODULE_ID, "fumbleRange") ?? 10;
    inner += `
      <div class="form-group">
        <label>10x Fumble Range</label>
        <div class="form-fields">
          <input type="number" name="flags.${MODULE_ID}.fumbleRange" value="${currentFumble}" data-dtype="Number">
        </div>
        <p class="notes">Any d200 roll equal to or below this number is a fumble.</p>
      </div>
    `;
  }

  const disable10x = item.getFlag(MODULE_ID, "disable10x") ?? false;
  const disable10xSheet = item.getFlag(MODULE_ID, "disable10xSheet") ?? false;
  const disable10xCard = item.getFlag(MODULE_ID, "disable10xCard") ?? false;

  inner += `
    <div class="form-group">
      <label>Disable 10x Scaling (Global)</label>
      <div class="form-fields">
        <input type="checkbox" name="flags.${MODULE_ID}.disable10x" ${disable10x ? "checked" : ""}>
      </div>
      <p class="notes">Disables scaling everywhere. Tags: <strong>[nomulti]</strong> or <strong>[nm]</strong>.</p>
    </div>
    <div class="form-group">
      <label>Disable 10x on Sheet Only</label>
      <div class="form-fields">
        <input type="checkbox" name="flags.${MODULE_ID}.disable10xSheet" ${disable10xSheet ? "checked" : ""}>
      </div>
      <p class="notes">Raw on sheet, scales in chat rolls. Tags: <strong>[nomulti:sheet]</strong>, <strong>[nosheet]</strong>, or <strong>[nms]</strong>.</p>
    </div>
    <div class="form-group">
      <label>Disable 10x on Rolls/Cards Only</label>
      <div class="form-fields">
        <input type="checkbox" name="flags.${MODULE_ID}.disable10xCard" ${disable10xCard ? "checked" : ""}>
      </div>
      <p class="notes">Scales on sheet, raw in chat rolls. Tags: <strong>[nomulti:card]</strong>, <strong>[nocard]</strong>, or <strong>[nmc]</strong>.</p>
    </div>
  `;

  // GM-Only Custom Crafting Effects Editor directly on ANY Item Sheet (Feats, Traits, Equipment, Buffs, Tools!)
  if (game.user.isGM) {
    const fx = item.flags?.[MODULE_ID]?.craftEffects || {};
    const scopeOpts = Object.entries(CRAFT_EFFECT_SCOPE_CHOICES).map(([k, lbl]) =>
      `<option value="${k}" ${(fx.scope || "all") === k ? "selected" : ""}>${lbl}</option>`
    ).join("");
    const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    inner += `
      <details style="margin-top:8px; padding:7px 9px; border:1px solid rgba(212,175,55,0.4); border-radius:6px; background:rgba(212,175,55,0.06);" ${fx.enabled ? "open" : ""}>
        <summary style="cursor:pointer; font-weight:700; color:#e6b85c; font-size:0.92em;">⚒️ GM: Custom D200 Crafting Effects (Workshop Variables)</summary>
        <div style="margin-top:6px; display:flex; flex-direction:column; gap:5px; font-size:0.86em;">
          <div class="form-group">
            <label>Enable Crafting Effects</label>
            <div class="form-fields">
              <input type="checkbox" name="flags.${MODULE_ID}.craftEffects.enabled" ${fx.enabled ? "checked" : ""}>
            </div>
          </div>
          <div class="form-group">
            <label>Applies To Scope</label>
            <div class="form-fields">
              <select name="flags.${MODULE_ID}.craftEffects.scope">${scopeOpts}</select>
            </div>
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px;">
            <label>Check Bonus<input type="number" name="flags.${MODULE_ID}.craftEffects.checkBonus" value="${Number(fx.checkBonus || 0)}" data-dtype="Number"></label>
            <label>Speed (+×)<input type="number" step="0.05" name="flags.${MODULE_ID}.craftEffects.speedBonus" value="${Number(fx.speedBonus || 0)}" data-dtype="Number"></label>
            <label>DC Reduction<input type="number" name="flags.${MODULE_ID}.craftEffects.dcReduction" value="${Number(fx.dcReduction || 0)}" data-dtype="Number"></label>
            <label>GP Discount %<input type="number" name="flags.${MODULE_ID}.craftEffects.goldDiscountPct" value="${Number(fx.goldDiscountPct || 0)}" data-dtype="Number"></label>
            <label>Extra Strikes<input type="number" name="flags.${MODULE_ID}.craftEffects.extraStrikes" value="${Number(fx.extraStrikes || 0)}" data-dtype="Number"></label>
            <label>Boon Range +<input type="number" name="flags.${MODULE_ID}.craftEffects.boonRangeBonus" value="${Number(fx.boonRangeBonus || 0)}" data-dtype="Number"></label>
            <label>Backlash Soak<input type="number" name="flags.${MODULE_ID}.craftEffects.backlashReduction" value="${Number(fx.backlashReduction || 0)}" data-dtype="Number"></label>
            <label>Quality Tier ±<input type="number" name="flags.${MODULE_ID}.craftEffects.tierBias" value="${Number(fx.tierBias || 0)}" data-dtype="Number"></label>
            <label>Batch Yield +<input type="number" name="flags.${MODULE_ID}.craftEffects.batchYieldBonus" value="${Number(fx.batchYieldBonus || 0)}" data-dtype="Number"></label>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:2px;">
            <label><input type="checkbox" name="flags.${MODULE_ID}.craftEffects.requireEquipped" ${fx.requireEquipped !== false ? "checked" : ""}> Require Equipped</label>
            <label><input type="checkbox" name="flags.${MODULE_ID}.craftEffects.unlocksMagicCrafting" ${fx.unlocksMagicCrafting ? "checked" : ""}> Unlocks Enchanting</label>
            <label><input type="checkbox" name="flags.${MODULE_ID}.craftEffects.unlocksWondrous" ${fx.unlocksWondrous ? "checked" : ""}> Unlocks Wondrous</label>
            <label><input type="checkbox" name="flags.${MODULE_ID}.craftEffects.bypassCaps" ${fx.bypassCaps ? "checked" : ""}> Bypass GM Caps</label>
          </div>
          <div class="form-group">
            <label>Custom Effect Note</label>
            <div class="form-fields">
              <input type="text" name="flags.${MODULE_ID}.craftEffects.note" value="${esc(fx.note || "")}" placeholder="Optional flavor or mechanics note shown in Workshop">
            </div>
          </div>
        </div>
      </details>
    `;
  }

  wrapper.innerHTML = inner;
  target.appendChild(wrapper);

  // Location 1 Documentation: Annotate PF1e Feats / Class Features / Traits / GM Craft Items directly on their item sheet
  if (!root.querySelector(".aeris-ability-workshop-note")) {
    const matchedRules = matchCraftingAbilityRulesForItem(item);
    if (matchedRules.length > 0) {
      const gmCfg = getWorkshopGmConfig();
      const globalEnabled = gmCfg.enablePf1eAbilities !== false;
      const disabledMap = gmCfg.disabledAbilities || {};

      const descTarget = root.querySelector('.tab[data-tab="description"]')
        || root.querySelector(".primary-body")
        || root.querySelector(".sheet-body")
        || target;

      if (descTarget) {
        const noteEl = document.createElement("div");
        const isRuleOff = (r) => {
          if (r.isDirectItemEffect) return r.isCurrentlyActive === false;
          if (r.isCustomGmRule) return false;
          return !globalEnabled || disabledMap[r.id] === true;
        };
        const allDisabled = matchedRules.every(isRuleOff);
        noteEl.className = `aeris-ability-workshop-note${allDisabled ? " is-disabled" : ""}`;
        noteEl.innerHTML = `
          <div class="aeris-note-header">
            <span>⚒️ PF1e D200 Master — Active Crafting Modifiers</span>
            <span class="aeris-note-pill">${allDisabled ? "Inactive / Disabled" : "Active in Workshop"}</span>
          </div>
          ${matchedRules.map(r => {
            const ruleOff = isRuleOff(r);
            const pills = formatCraftEffectPills(r);
            const pillsHtml = pills.length > 0
              ? `<div style="display:flex; gap:4px; flex-wrap:wrap; margin:3px 0;">${pills.map(p => `<span style="background:rgba(212,175,55,0.18); border:1px solid rgba(212,175,55,0.45); color:#f2d28b; padding:1px 6px; border-radius:999px; font-size:0.78em; font-weight:700;">${p}</span>`).join("")}</div>`
              : "";
            return `
              <div style="margin-bottom:4px; ${ruleOff ? "opacity:0.7;" : ""}">
                <strong>${r.label}</strong> <span style="color:#a1adc2;">[${r.scopeLabel}]</span>${ruleOff && r.isDirectItemEffect ? ` <span style="color:#f39c12; font-size:0.85em;">(Equip / Activate to apply)</span>` : ""}: ${r.summary}
                ${pillsHtml}
              </div>
            `;
          }).join("")}
          <div style="font-size:0.84em; color:#a1adc2; margin-top:4px; border-top:1px solid rgba(255,255,255,0.08); padding-top:4px;">
            GM Stacking Caps: +${Number(gmCfg.abilityMaxSpeedBonus ?? 1.5).toFixed(2)}× Speed · -${gmCfg.abilityMaxGoldDiscountPct ?? 15}% GP · +${gmCfg.abilityMaxExtraStrikes ?? 2} Strikes · +${gmCfg.abilityMaxBoonBonus ?? 10} Boon Range.
          </div>
        `;
        descTarget.prepend(noteEl);
      }
    }
  }
}

function _handleRenderItemSheet(app, html) {
  _injectItemSheet10xControls(app, html);
  injectItemSheetVariancePanel(app, html);
}

Hooks.on("renderItemSheet", _handleRenderItemSheet);
Hooks.on("renderItemSheetV2", _handleRenderItemSheet);
Hooks.on("renderItemSheetPF", _handleRenderItemSheet);

function _handleRenderActorSheet(app, html) {
  injectActorSheetCraftButtons(app, html);
  injectMonsterCreatorEditButton(app, html);
  injectLevelUpButton(app, html);
  injectInventoryVarianceBadges(app, html);
}

Hooks.on("renderActorSheet", _handleRenderActorSheet);
Hooks.on("renderActorSheetV2", _handleRenderActorSheet);
Hooks.on("renderActorSheetPF", _handleRenderActorSheet);

// ─── COMBAT "QUICK HARVEST / CARVE FLESH" ATTACK DIALOG & CHAT HOOKS ──────
function _handleRenderAttackDialog(app, html) {
  try {
    injectCombatQuickHarvestModifier(app, html);
  } catch (e) {
    console.warn(`[${MODULE_ID}] Quick Harvest dialog hook warning:`, e);
  }
}
Hooks.on("renderAttackDialog", _handleRenderAttackDialog);
Hooks.on("renderActionUseDialog", _handleRenderAttackDialog);
Hooks.on("renderDialog", _handleRenderAttackDialog);
Hooks.on("renderApplicationV2", (app, html) => {
  const ctorName = String(app?.constructor?.name || "");
  if (/AttackDialog|ActionUse|Attack/i.test(ctorName) || app?.action || app?.item?.type === "weapon") {
    _handleRenderAttackDialog(app, html);
  }
});
Hooks.on("createChatMessage", (message, options, userId) => {
  handleCombatQuickHarvestChatMessage(message, userId).catch(err =>
    console.warn(`[${MODULE_ID}] Quick Harvest chat evaluation error:`, err)
  );
});

// ─── READY: GLOBALS, HUD & APIS ────────────────────────────────────────────

Hooks.once("ready", () => {
  if (game.system?.id !== "pf1") return;

  if (typeof libWrapper === "undefined") {
    ui.notifications.error("PF1e D200 Master requires the 'libWrapper' module to be enabled!");
  }

  apply10xConfig();

  game.aeris = game.aeris || {};
  game.aeris.CompendiumCache = CompendiumCache;
  game.aeris.MonsterKnowledgeEngine = MonsterKnowledgeEngine;
  game.aeris.identifyMonster = (actor, token) => MonsterKnowledgeEngine.identifyTarget(actor, token);
  game.aeris.GranularForgeApp = GranularForgeApp;
  game.aeris.openForge = () => new GranularForgeApp().render({ force: true });
  game.aeris.checkCraftingStationProximity = checkCraftingStationProximity;
  game.aeris.tagSelectedPlaceableAsStation = tagSelectedPlaceableAsStation;
  game.aeris.openArtisanToolsCompendium = () => ensureArtisanToolsCompendium({ openAfter: true, notify: true });
  game.aeris.openCharacterCreator = () => {
    const cfg = getCreatorGmConfig();
    if (!cfg.enabled && !game.user.isGM) return ui.notifications.warn("Character Creator is currently disabled by the GM.");
    new CharacterCreatorApp().render({ force: true });
  };
  game.aeris.openCharacterCreatorSettings = () => openCharacterCreatorGmSettings();
  game.aeris.openWelcomeScreen = (actor = null) => new WorldWelcomeApp(actor).render({ force: true });
  game.aeris.MonsterCreatorApp = MonsterCreatorApp;
  game.aeris.openMonsterCreator = (opts) => openMonsterCreator(opts);
  game.aeris.EncounterEstimatorApp = EncounterEstimatorApp;
  game.aeris.openEncounterEstimator = (opts) => openEncounterEstimator(opts);
  game.aeris.evaluateEncounter = evaluateEncounter;
  game.aeris.LevelUpWizardApp = LevelUpWizardApp;
  game.aeris.openLevelUpWizard = (actor) => openLevelUpWizard(actor);
  game.aeris.MerchantShopApp = MerchantShopApp;
  game.aeris.openMerchantShops = (opts) => openMerchantShops(opts);
  game.aeris.MonsterHarvestApp = MonsterHarvestApp;
  game.aeris.openMonsterHarvestDialog = (opts) => openMonsterHarvestDialog(opts);
  game.aeris.openHarvestGmConfigDialog = (onSave) => openHarvestGmConfigDialog(onSave);
  game.aeris.detectCreatureHarvestTable = detectCreatureHarvestTable;
  game.aeris.evaluateItemSalvagePreview = evaluateItemSalvagePreview;
  game.aeris.executeItemSalvageOrDisenchant = executeItemSalvageOrDisenchant;
  game.aeris.GmHomebrewImporterApp = GmHomebrewImporterApp;
  game.aeris.openGmHomebrewImporter = (opts) => openGmHomebrewImporter(opts);
  game.aeris.openArchetypeAbilitiesCompendium = () => ensureArchetypeAbilitiesCompendium({ openAfter: true, notify: true });
  game.aeris.ensureArchetypeAbilitiesCompendium = ensureArchetypeAbilitiesCompendium;
  game.aeris.resolveArchetypeFeaturesForLevel = resolveArchetypeFeaturesForLevel;
  game.aeris.AerisDataVault = AerisDataVault;

  initCharacterCreatorSocket();
  initMerchantShopSocket();

  AerisFloatingHud.init();
  game.aeris.hud = AerisFloatingHud;
  globalThis.MonsterKnowledgeEngine = MonsterKnowledgeEngine;

  apply10xConditionRegistry();
  CompendiumCache.schedulePrewarm();

  // Auto-seed persistent World Compendiums (Artisan Tools + Archetype Class Abilities) & check offline PC submissions
  if (game.user.isGM) {
    setTimeout(() => {
      ensureArtisanToolsCompendium({ openAfter: false, notify: false }).catch(() => {});
      ensureArchetypeAbilitiesCompendium({ openAfter: false, notify: false }).catch(() => {});
      const pending = game.users.filter(u => Boolean(u.getFlag(MODULE_ID, "pendingCharacterSubmission")?.payload));
      if (pending.length > 0) {
        ui.notifications.info(`🧙 ${pending.length} pending player character submission(s) waiting in Creator -> GM Rules!`);
      }
    }, 1500);
  } else {
    // Auto-open Character Creator on login if player has no assigned character and no pending submission
    setTimeout(async () => {
      const cfg = getCreatorGmConfig();
      const hasAssignedChar = Boolean(game.user.character);
      const hasPending = Boolean(game.user.getFlag(MODULE_ID, "pendingCharacterSubmission")?.payload);
      if (cfg.enabled !== false && cfg.autoOpenForNewPlayers !== false && !hasAssignedChar && !hasPending) {
        const app = new CharacterCreatorApp();
        await app.render({ force: true });
        if (typeof app.bringToFront === "function") app.bringToFront();
      }
    }, 1200);
  }

  const moduleObj = game.modules.get(MODULE_ID);
  if (moduleObj) {
    moduleObj.api = moduleObj.api || {};
    moduleObj.api.openPlayerWorkshop = async (actor, targetDiscipline = null) => {
      const targetActor = actor || canvas.tokens.controlled[0]?.actor || game.user.character;
      if (!targetActor) return ui.notifications.warn("Please select a character token to open the workshop.");
      const { PlayerWorkshopApp } = await import("./player-workshop.mjs");
      new PlayerWorkshopApp(targetActor, { discipline: targetDiscipline }).render({ force: true });
    };
  }
});

// ─── LIBWRAPPER INTERCEPTIONS (10X ENGINE) ────────────────────────────────

Hooks.once("init", () => {
  if (typeof libWrapper === "undefined") return;

  const EXCLUDE_TAG_REGEX = /\b(str|dex|con|int|wis|cha|strength|dexterity|constitution|intelligence|wisdom|charisma|bab|base attack bonus|base|good save|size|iterative|secondary|proficiency|enhancement|armor|shield|natural|ranks|rank|skill ranks|acp|armor check penalty|nomulti|nm|nomulti:sheet|nosheet|nmsheet|nms|nomulti:card|nocard|nmcard|nmc|sc|scaled|_pf1arscaled)\b/i;

  // 1. Roll Evaluation Hook (d200 scaling, Ghost-Crit & Fumble protection)
  libWrapper.register(MODULE_ID, "Roll.prototype._evaluate", async function (wrapped, ...args) {
    const is10x = game.settings.get(MODULE_ID, "enable10xGranularity");
    let customFumble = 10;

    if (is10x) {
      const itemData = this.data?.item || this.options?.item || (this.data?.flags ? this.data : null);
      const skipCardScaling = itemData?.flags?.[MODULE_ID]?.disable10x === true || itemData?.flags?.[MODULE_ID]?.disable10xCard === true;

      if (itemData?.flags?.[MODULE_ID]?.fumbleRange !== undefined) {
        customFumble = Number(itemData.flags[MODULE_ID].fumbleRange);
      }

      if (!skipCardScaling) {
        this.options = this.options || {};
        if (this.options.critical !== undefined && this.options.critical > 0 && this.options.critical <= 20) {
          this.options.critical = (this.options.critical * 10) - 9;
        }
        if (this.options.fumble !== undefined && this.options.fumble > 0 && this.options.fumble <= 20) {
          this.options.fumble = customFumble;
        }
      }

      for (let i = 0; i < this.terms.length; i++) {
        const term = this.terms[i];
        if (!term.options) term.options = {};

        if (term.faces && term.faces <= 20 && !term.options._pf1arScaled) {
          if (!skipCardScaling) {
            const isD20 = term.faces === 20;
            term.faces *= 10;
            if (isD20) {
              if (this.options.critical === undefined) this.options.critical = 191;
              if (this.options.fumble === undefined) this.options.fumble = customFumble;
            }
          }
          term.options._pf1arScaled = true;
        }

        const isNumericTerm = term.number !== undefined && term.faces === undefined;
        if (isNumericTerm && !term.options._pf1arScaled) {
          const prevTerm = i > 0 ? this.terms[i - 1] : null;
          const nextTerm = i < this.terms.length - 1 ? this.terms[i + 1] : null;
          const isMultiplier = (prevTerm && ["*", "/"].includes(prevTerm.operator)) || (nextTerm && ["*", "/"].includes(nextTerm.operator));
          const isFirstTerm = i === 0;
          const flavor = String(term.options?.flavor || "").toLowerCase();
          const isExcluded = skipCardScaling || EXCLUDE_TAG_REGEX.test(flavor);

          if (!isMultiplier && !isFirstTerm && !isExcluded) {
            const val = term.number;
            if (val !== 0 && Math.abs(val) < 10) {
              term.number = val * 10;
              if (term._evaluated) {
                try { term.total = term.number; } catch (e) {}
              }
            }
          }
          term.options._pf1arScaled = true;
        }
      }

      try {
        this._formula = this.constructor.getFormula(this.terms);
      } catch (e) {
        try { this._formula = this.terms.map(t => t.expression || t.formula || t.number).join(""); } catch (e2) {}
      }
    }

    const evaluatedRoll = await wrapped(...args);

    if (is10x) {
      for (const term of this.terms) {
        if (term.faces === 200 && term.results) {
          for (const res of term.results) {
            res.fumble = res.result <= customFumble;
            res.failure = res.result <= customFumble;
          }
        }
      }
    }
    return evaluatedRoll;
  }, "WRAPPER");

  // 2. Base Item Data Hook (PF1e v12 Object-safe actions, read-only getter safe)
  libWrapper.register(MODULE_ID, "CONFIG.Item.documentClass.prototype.prepareBaseData", function (wrapped, ...args) {
    wrapped(...args);

    if (game.system.id !== "pf1" || !game.settings.get(MODULE_ID, "enable10xGranularity")) return;

    const isGlobalDisabled = this.getFlag(MODULE_ID, "disable10x");
    const isSheetDisabled = this.getFlag(MODULE_ID, "disable10xSheet");
    if (isGlobalDisabled || isSheetDisabled) {
      if (!this.name.includes("[NM]")) this.name = `${this.name} [NM]`;
      return;
    }

    const restrictBuffs = game.settings.get(MODULE_ID, "scaleSmallBuffs");
    const isBuff = this.type === "buff";

    const scaleCL = (f) => {
      if (typeof f !== "string") return f;
      let res = f;
      let pId = 0;
      const placeholders = {};
      const hide = (str) => {
        const key = `__PF1AR_${pId++}__`;
        placeholders[key] = str;
        return key;
      };

      res = res.replace(/(min|max)\(\s*(\d+)\s*,\s*([^)]+)\s*\)(\s*(?:\[.*?\])?\s*)d(\d+)/gi, (m, func, num, variable, middle, faces) => {
        const fcs = Number(faces); return hide(`${func}(${num}, ${variable})${middle}d${fcs <= 20 ? fcs * 10 : fcs}`);
      });
      res = res.replace(/(min|max)\(\s*([^,]+)\s*,\s*(\d+)\s*\)(\s*(?:\[.*?\])?\s*)d(\d+)/gi, (m, func, variable, num, middle, faces) => {
        const fcs = Number(faces); return hide(`${func}(${variable}, ${num})${middle}d${fcs <= 20 ? fcs * 10 : fcs}`);
      });
      res = res.replace(/(@[a-zA-Z0-9_.]+)(\s*(?:\[.*?\])?\s*)d(\d+)/gi, (m, variable, middle, faces) => {
        const fcs = Number(faces); return hide(`${variable}${middle}d${fcs <= 20 ? fcs * 10 : fcs}`);
      });
      res = res.replace(/\b(\d*)(\s*(?:\[.*?\])?\s*)d(\d+)\b/gi, (m, count, middle, faces) => {
        const scaledFaces = Number(faces) <= 20 ? Number(faces) * 10 : faces;
        return hide(`${count || ""}${middle || ""}d${scaledFaces}`);
      });
      res = res.replace(/(^|[-+]\s*)(@[a-zA-Z0-9_.]+)(\s*(?:\[(.*?)\])?)(?!\s*[*\/xd])/gi, (m, sign, variable, flavorWrap, flavorText) => {
        const flavor = String(flavorText || "").toLowerCase();
        if (EXCLUDE_TAG_REGEX.test(flavor)) return m;
        const newFlavor = flavorWrap ? (/\b(sc|scaled)\b/i.test(flavor) ? flavorWrap : flavorWrap.replace(/\]$/, " sc]")) : "[sc]";
        return `${sign}(${variable} * 10)${newFlavor}`;
      });
      res = res.replace(/(^|[-+]\s*)(\d+)(\s*(?:\[(.*?)\])?)(?!\s*[*\/xd])/gi, (m, sign, num, flavorWrap, flavorText) => {
        const val = Number(num);
        const flavor = String(flavorText || "").toLowerCase();
        if (EXCLUDE_TAG_REGEX.test(flavor) || Math.abs(val) >= 10) return m;
        if (isBuff && restrictBuffs && val >= 10) return m;
        const newFlavor = flavorWrap ? (/\b(sc|scaled)\b/i.test(flavor) ? flavorWrap : flavorWrap.replace(/\]$/, " sc]")) : "[sc]";
        return `${sign}${val * 10}${newFlavor}`;
      });

      for (const [key, val] of Object.entries(placeholders)) res = res.replace(key, val);
      return res;
    };

    const isAlreadyScaled = Boolean(this.getFlag(MODULE_ID, "is10xScaled") || this.getFlag(MODULE_ID, "isCharacterQuirk"));
    if (!isAlreadyScaled) {
      if (this.system?.armor) {
        if (this._source?.system?.armor?.value !== undefined) safeSet(this.system.armor, "value", Number(this._source.system.armor.value) * 10);
        if (this._source?.system?.armor?.acp !== undefined) safeSet(this.system.armor, "acp", Number(this._source.system.armor.acp) * 10);
        if (this._source?.system?.armor?.dex != null) {
          const d = Number(this._source.system.armor.dex);
          if (!isNaN(d) && Math.abs(d) < 10) safeSet(this.system.armor, "dex", d * 10);
        }
      }
      if (this.system?.enh !== undefined && this._source?.system?.enh !== undefined) {
        safeSet(this.system, "enh", Number(this._source.system.enh) * 10);
      }
      if (this.system?.hp && this._source?.system?.hp?.base !== undefined) {
        const rawHpBase = Number(this._source.system.hp.base);
        if (!isNaN(rawHpBase)) safeSet(this.system.hp, "base", rawHpBase * 10);
      }
      if (this._source?.system?.hardness !== undefined) {
        const rawHardness = Number(this._source.system.hardness);
        if (!isNaN(rawHardness)) safeSet(this.system, "hardness", rawHardness * 10);
      }
    }

    const scaleChangeFormula = (rawFormula, changeObj) => {
      if (!rawFormula) return rawFormula;
      const tgt = String(changeObj?.target || changeObj?.subTarget || "").toLowerCase();
      // Never 10x-scale carry multipliers or percentage/multiplier fields
      if (/carrymult|weight|speed|critmult|size/.test(tgt)) return rawFormula;
      return scaleCL(String(rawFormula));
    };

    if (!isAlreadyScaled && this.system?.changes) {
      const changeEntries = Array.isArray(this.system.changes)
        ? this.system.changes.map((c, i) => [i, c])
        : Object.entries(this.system.changes);
      for (const [key, change] of changeEntries) {
        const rawFormula = this._source?.system?.changes?.[key]?.formula ?? change?.formula;
        if (rawFormula && !change._pf1arScaled) {
          safeSet(change, "formula", scaleChangeFormula(rawFormula, change));
          change._pf1arScaled = true;
        }
      }
    }

    // PF1e v12 evaluates live `ItemChange` instances inside `this.changes` (Collection)
    // for Races, Equipment, Feats, and Buffs — scale them directly so racial +2/-2 becomes +20/-20!
    // Skip items explicitly flagged `is10xScaled` or `isCharacterQuirk` so micro-granular bonuses (+3..+8) stay exact.
    if (!isAlreadyScaled && this.changes && typeof this.changes[Symbol.iterator] === "function") {
      const srcChanges = Array.isArray(this._source?.system?.changes)
        ? this._source.system.changes
        : Object.values(this._source?.system?.changes || {});
      for (const change of this.changes) {
        if (!change || change._pf1arScaled) continue;
        const srcMatch = srcChanges.find(sc => sc && (sc._id === change._id || sc._id === change.id));
        const rawFormula = srcMatch?.formula ?? change.formula;
        if (rawFormula != null && String(rawFormula).trim() !== "") {
          safeSet(change, "formula", scaleChangeFormula(rawFormula, change));
          change._pf1arScaled = true;
        }
      }
    }

    if (this.system?.actions && this._source?.system?.actions) {
      const actionEntries = Array.isArray(this.system.actions)
        ? this.system.actions.map((a, i) => [i, a])
        : Object.entries(this.system.actions);

      for (const [key, action] of actionEntries) {
        const srcAction = this._source.system.actions[key];
        if (!action) continue;

        if (srcAction && Array.isArray(action.damage?.parts)) {
          action.damage.parts.forEach((part, j) => {
            const srcFormula = srcAction.damage?.parts?.[j]?.formula;
            if (srcFormula) safeSet(part, "formula", scaleCL(String(srcFormula)));
          });
        }

        if (action.actionType) {
          action.ability = action.ability || {};
          let cRange = action.ability.critRange ?? action.critRange;
          if (cRange === undefined || cRange === null || cRange === "") {
            safeSet(action.ability, "critRange", 191);
          } else {
            cRange = Number(cRange);
            if (!isNaN(cRange)) {
              const scaled = (cRange > 0 && cRange <= 20) ? (cRange * 10) - 9 : cRange;
              safeSet(action.ability, "critRange", scaled);
            }
          }
          if (action.flags?.[MODULE_ID]?.critMult !== undefined) {
            safeSet(action.ability, "critMult", action.flags[MODULE_ID].critMult);
          }
        }
      }
    }
  }, "WRAPPER");

  // 3. Item Derived Data Hook
  libWrapper.register(MODULE_ID, "CONFIG.Item.documentClass.prototype.prepareDerivedData", function (wrapped, ...args) {
    wrapped(...args);

    if (game.system.id !== "pf1" || !game.settings.get(MODULE_ID, "enable10xGranularity")) return;
    if (this.getFlag(MODULE_ID, "disable10x") || this.getFlag(MODULE_ID, "disable10xSheet")) return;

    const isAlreadyScaled = Boolean(this.getFlag(MODULE_ID, "is10xScaled") || this.getFlag(MODULE_ID, "isCharacterQuirk"));

    if (!isAlreadyScaled && this.system?.armor) {
      if (this._source?.system?.armor?.value != null) safeSet(this.system.armor, "value", Number(this._source.system.armor.value) * 10);
      if (this._source?.system?.armor?.acp != null) safeSet(this.system.armor, "acp", Number(this._source.system.armor.acp) * 10);
      if (this._source?.system?.armor?.dex != null) {
        const d = Number(this._source.system.armor.dex);
        if (!isNaN(d) && Math.abs(d) < 10) safeSet(this.system.armor, "dex", d * 10);
      }
    }

    if (!isAlreadyScaled && (this._source?.system?.enh != null || this.system?.enh != null)) {
      const rawEnh = Number(this._source?.system?.enh ?? this.system.enh);
      if (!isNaN(rawEnh) && rawEnh !== 0 && Math.abs(rawEnh) < 10) safeSet(this.system, "enh", rawEnh * 10);
    }

    if (this.system?.armor && typeof this.system.armor.value === "number") {
      const enhVal = Number(this.system.enh) || 0;
      if (this.system.armor.ac !== undefined) safeSet(this.system.armor, "ac", this.system.armor.value + enhVal);
      if (this.system.armor.total !== undefined) safeSet(this.system.armor, "total", this.system.armor.value + enhVal);
    }

    // Safety pass on PF1e v12 live `this.changes` Collection (Races, Feats, Wondrous Gear, Buffs)
    if (!isAlreadyScaled && this.changes && typeof this.changes[Symbol.iterator] === "function") {
      for (const change of this.changes) {
        if (!change || change._pf1arScaled) continue;
        const tgt = String(change.target || change.subTarget || "").toLowerCase();
        if (/carrymult|weight|speed|critmult|size/.test(tgt)) continue;
        const raw = String(change.formula ?? "").trim();
        if (/^[+-]?\d+$/.test(raw)) {
          const n = Number(raw);
          if (n !== 0 && Math.abs(n) < 10) {
            safeSet(change, "formula", `${n * 10}[sc]`);
            change._pf1arScaled = true;
          }
        }
      }
    }
  }, "WRAPPER");

  // 4. Ability Modifier Hook (100-base conversion)
  libWrapper.register(MODULE_ID, "pf1.utils.getAbilityModifier", function (wrapped, score, ...args) {
    if (game.settings.get(MODULE_ID, "enable10xGranularity") && typeof score === "number") {
      return Math.floor((score - 100) / 2);
    }
    return wrapped(score, ...args);
  }, "MIXED");

  // 5. DC Hook (PF1e v12 path: pf1.models.components.Action)
  const actionTarget = pf1.models?.components?.Action
    ? "pf1.models.components.Action.prototype.getDC"
    : "pf1.components.ItemAction.prototype.getDC";

  libWrapper.register(MODULE_ID, actionTarget, function (wrapped, ...args) {
    let result = wrapped(...args);
    if (game.settings.get(MODULE_ID, "enable10xGranularity") && result != null) {
      const sl = this.spellLevel ?? this.item?.spellLevel ?? 0;
      const bonus = 90 + (sl * 9);
      if (typeof result === "number") result += bonus;
      else if (result.value !== undefined) result.value += bonus;
    }
    return result;
  }, "WRAPPER");

  // 6. Actor Derived Data Hook
  libWrapper.register(MODULE_ID, "CONFIG.Actor.documentClass.prototype.prepareDerivedData", function (wrapped, ...args) {
    wrapped(...args);

    if (game.system.id !== "pf1" || !game.settings.get(MODULE_ID, "enable10xGranularity")) return;

    if (this.system.attributes?.ac) {
      ["normal", "touch", "flatFooted"].forEach(type => {
        if (this.system.attributes.ac[type]?.total !== undefined) {
          safeSet(this.system.attributes.ac[type], "total", this.system.attributes.ac[type].total + 90);
        }
      });
    }

    if (this.system.attributes?.cmd) {
      if (this.system.attributes.cmd.total !== undefined) {
        safeSet(this.system.attributes.cmd, "total", this.system.attributes.cmd.total + 90);
      }
      if (this.system.attributes.cmd.flatFootedTotal !== undefined) {
        safeSet(this.system.attributes.cmd, "flatFootedTotal", this.system.attributes.cmd.flatFootedTotal + 90);
      }
    }

    if (this.system.attributes?.maxDexBonus != null) {
      const mdb = Number(this.system.attributes.maxDexBonus);
      if (!isNaN(mdb) && Math.abs(mdb) < 10) safeSet(this.system.attributes, "maxDexBonus", mdb * 10);
    }

    if (this.system.attributes?.encumbrance && this.system.abilities?.str?.total != null) {
      const enc = this.system.attributes.encumbrance;
      const carryBonusRaw = Number(
        this.system.details?.carryCapacity?.bonus?.total
        ?? this.system.attributes?.carryStrength
        ?? 0
      );
      const sizeMultMap = { fine: 0.125, dim: 0.25, tiny: 0.5, sm: 0.75, med: 1, lg: 2, huge: 4, grg: 8, col: 16 };
      const sizeKey = String(this.system.traits?.size || "med").toLowerCase();
      const sizeMult = sizeMultMap[sizeKey] ?? 1;
      const rawCarryMult = Number(
        this.system.details?.carryCapacity?.multiplier?.total
        ?? this.system.attributes?.carryMultiplier
        ?? sizeMult
      );
      const effectiveMult = Number.isFinite(rawCarryMult) && rawCarryMult > 0 ? rawCarryMult : sizeMult;

      // Interpolate smoothly on PF1e's official Carry Capacity curve using exact granular STR/10 (in REAL lbs!)
      const strTotal = Number(this.system.abilities.str.total || 100);
      const effStrFloat = Math.max(0, (strTotal + carryBonusRaw) / 10);
      const heavyAtIntStr = (s) => {
        const n = Math.max(0, Math.floor(s));
        if (n <= 10) return n * 10;
        const base = [100, 115, 130, 150, 175, 200, 230, 260, 300, 350][n % 10];
        return base * Math.pow(4, Math.floor(n / 10) - 1);
      };
      const lowStr = Math.floor(effStrFloat);
      const frac = effStrFloat - lowStr;
      const baseHeavy = heavyAtIntStr(lowStr) + (heavyAtIntStr(lowStr + 1) - heavyAtIntStr(lowStr)) * frac;
      const heavy = Math.max(1, Math.round(baseHeavy * effectiveMult));
      const light = Math.floor(heavy / 3);
      const medium = Math.floor((heavy * 2) / 3);
      const liftOver = heavy;
      const offGround = heavy * 2;
      const dragPush = heavy * 5;

      // PF1e v12 Inventory sheet reads `enc.levels.*` (light, medium, heavy, carry, drag)
      if (enc.levels && typeof enc.levels === "object") {
        safeSet(enc.levels, "light", light);
        safeSet(enc.levels, "medium", medium);
        safeSet(enc.levels, "heavy", heavy);
        safeSet(enc.levels, "carry", offGround);
        safeSet(enc.levels, "drag", dragPush);
      }
      safeSet(enc, "light", light);
      safeSet(enc, "medium", medium);
      safeSet(enc, "heavy", heavy);
      safeSet(enc, "lift", liftOver);
      safeSet(enc, "heavyLift", offGround);
      safeSet(enc, "drag", dragPush);

      // Recalculate active encumbrance tier (0 = light, 1 = medium, 2 = heavy, 3 = overloaded)
      const carried = Number(enc.carriedWeight?.value ?? enc.carriedWeight ?? 0);
      if (Number.isFinite(carried)) {
        const tier = carried <= light ? 0 : carried <= medium ? 1 : carried <= heavy ? 2 : 3;
        safeSet(enc, "level", tier);
      }
    }
  }, "WRAPPER");

  // 7. Actor Roll Data Sync (Ensures attack rolls & tooltips read scaled BAB/AC)
  libWrapper.register(MODULE_ID, "CONFIG.Actor.documentClass.prototype.getRollData", function (wrapped, ...args) {
    const rollData = wrapped(...args);
    if (game.system.id === "pf1" && game.settings.get(MODULE_ID, "enable10xGranularity") && rollData?.attributes) {
      const scaledBab = this.system?.attributes?.bab?.total;
      if (typeof scaledBab === "number" && rollData.attributes.bab) {
        if (typeof rollData.attributes.bab === "object") {
          rollData.attributes.bab.total = scaledBab;
          if (rollData.attributes.bab.value !== undefined) rollData.attributes.bab.value = scaledBab;
        } else {
          rollData.attributes.bab = scaledBab;
        }
      }
    }
    return rollData;
  }, "WRAPPER");
});

// ─── CHAT HOOKS (FOUNDRY v14 NATIVE DOM) ──────────────────────────────────

Hooks.on("preCreateChatMessage", (message, updateData, options, userId) => {
  if (game.user.id !== userId) return;

  const exportedRolls = [];
  let agnosticResult = null;
  let isFumble = false;

  const attacks = message?.system?.rolls?.attacks;
  if (Array.isArray(attacks) && attacks.length > 0) {
    attacks.forEach(attackGroup => {
      const atkRoll = attackGroup.attack;
      if (atkRoll?.terms?.[0]?.faces === 200) {
        const mainDie = atkRoll.terms[0];
        agnosticResult = mainDie.total;
        if (mainDie.results.some(res => res.fumble)) isFumble = true;
        try { exportedRolls.push(JSON.stringify(atkRoll.toJSON())); } catch (e) {}
      }
    });
  }

  const stdRolls = message.rolls;
  if (Array.isArray(stdRolls) && stdRolls.length > 0) {
    stdRolls.forEach(roll => {
      if (roll?.terms?.[0]?.faces === 200) {
        const mainDie = roll.terms[0];
        agnosticResult = mainDie.total;
        if (mainDie.results.some(res => res.fumble || res.result <= 10)) isFumble = true;
      }
    });
  }

  const injectedData = {};
  if (agnosticResult !== null) {
    injectedData["flags.aeris.d200Result"] = agnosticResult;
    injectedData["flags.aeris.isFumble"] = isFumble;
    if (exportedRolls.length > 0) injectedData.rolls = exportedRolls;
  }

  if (Object.keys(injectedData).length > 0) message.updateSource(injectedData);
});

Hooks.on("renderChatMessageHTML", (message, html) => {
  if (!game.settings.get(MODULE_ID, "enable10xGranularity")) return;
  if (!(html instanceof HTMLElement)) return;

  html.classList.remove("tampered", "is-tampered", "validation-failed");
  html.querySelectorAll(".tampered, .is-tampered, .validation-failed").forEach(el => {
    el.classList.remove("tampered", "is-tampered", "validation-failed");
  });
  html.querySelectorAll(".fa-triangle-exclamation, .validation-failures, .tamper-warning, i.abnormal, [data-tooltip='PF1.CustomRollDesc']").forEach(el => el.remove());
  html.querySelectorAll('[data-tooltip*="Tampered"], [data-tooltip*="Validation"]').forEach(el => el.removeAttribute("data-tooltip"));

  html.querySelectorAll(".inline-roll[data-roll]").forEach(el => {
    try {
      const rollData = JSON.parse(decodeURIComponent(el.getAttribute("data-roll")));
      const firstTerm = rollData.terms?.[0];
      if (firstTerm?.class === "Die" && firstTerm.faces === 200 && firstTerm.results) {
        const resultVal = firstTerm.results[0].result;
        const isCustomFumble = firstTerm.results.some(r => r.fumble);
        const critThreshold = rollData.options?.critical ?? 200;

        if (isCustomFumble) {
          el.querySelector(".fa-dice-d20")?.classList.add("aeris-crit-fail-die");
          el.classList.remove("critical", "success", "max", "fumble", "min", "natural-1", "natural-20");
          el.classList.add("aeris-crit-fail");
        } else if (resultVal >= 20 && resultVal < critThreshold) {
          el.classList.remove("critical", "success", "max", "natural-20");
        }
      }
    } catch (e) {
      console.warn("PF1e D200 Master: Failed to decode chat card roll data.", e);
    }
  });

  html.querySelectorAll("li.die.d200").forEach(dieEl => {
    if (dieEl.closest(".inline-roll")) return;
    const dieVal = parseInt(dieEl.textContent, 10);
    if (isNaN(dieVal)) return;

    const isFumble = dieVal <= 10 || dieEl.classList.contains("fumble") || dieEl.classList.contains("failure");
    const isCrit = dieVal >= 191;
    const container = dieEl.closest(".dice-roll") || html;
    const totals = container.querySelectorAll(".dice-total, .roll-total, .total");

    if (isFumble) {
      dieEl.classList.remove("critical", "success", "max", "natural-20");
      dieEl.classList.add("aeris-crit-fail-die");
      totals.forEach(t => {
        t.classList.remove("critical", "success", "max", "fumble", "min", "natural-1", "natural-20");
        t.classList.add("aeris-crit-fail");
      });
      container.classList.remove("critical", "success", "max", "natural-20");
    } else if (!isCrit && dieVal >= 20) {
      dieEl.classList.remove("critical", "success", "max", "natural-20");
      container.classList.remove("critical", "success", "max", "natural-20");
      totals.forEach(t => {
        t.classList.remove("critical", "success", "max", "natural-20");
        t.style.color = "unset";
        t.style.textShadow = "none";
        t.style.backgroundColor = "transparent";
      });
    }
  });
});