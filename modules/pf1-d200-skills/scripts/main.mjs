/**
 * @file modules/pf1-d200-skills/scripts/main.mjs
 * D200 Skills — Artisan Workshop, Craft/Profession disciplines, Artisan Tools,
 * Alchemy, Calligraphy, Wands, Venomcraft, Monster Harvesting, Quick Harvest,
 * Salvage/Disenchant, and Merchant Shops.
 */

import { PlayerWorkshopApp } from "./player-workshop.mjs";
import { injectActorSheetCraftButtons } from "./sheet-craft-buttons.mjs";
import {
  DEFAULT_WORKSHOP_GM_CONFIG,
  CRAFT_EFFECT_SCOPE_CHOICES,
  getWorkshopGmConfig,
  matchCraftingAbilityRulesForItem,
  formatCraftEffectPills,
  checkCraftingStationProximity,
  tagSelectedPlaceableAsStation,
  ensureArtisanToolsCompendium
} from "./artisan-tools-registry.mjs";
import {
  DEFAULT_HARVEST_GM_CONFIG,
  MonsterHarvestApp,
  openMonsterHarvestDialog,
  openHarvestGmConfigDialog,
  detectCreatureHarvestTable,
  evaluateMonsterHarvestOutcome,
  evaluateItemSalvagePreview,
  executeItemSalvageOrDisenchant,
  getBestSalvageOrDisenchantSkill,
  injectCombatQuickHarvestModifier,
  handleCombatQuickHarvestChatMessage
} from "./harvest-salvage.mjs";
import {
  RESOURCE_NODE_TIERS,
  RESOURCE_NODE_RICHNESS,
  RESOURCE_NODE_TYPES,
  getResourceNodeData,
  evaluateGathererForNode,
  executeResourceNodeGather,
  ResourceNodeGatherApp,
  GmResourceNodeSpawnerApp,
  openGmResourceNodeSpawner
} from "./resource-nodes.mjs";
import {
  REWORK_TRADE_META,
  evaluateItemReworkPlan,
  executeItemRework
} from "./workshop-rework.mjs";
import {
  MerchantShopApp,
  registerMerchantShopSettings,
  initMerchantShopSocket,
  openMerchantShops
} from "./merchant-shop.mjs";
import { getD200Core } from "./core-bridge.mjs";

const CORE_MODULE_ID = "pf1-altsheet-reworked";
const SELF_MODULE_ID = "pf1-d200-skills";

function _registerHudAndServices() {
  const core = getD200Core();
  if (!core) return;

  core.registerService("craftEffectsApi", {
    CRAFT_EFFECT_SCOPE_CHOICES,
    getWorkshopGmConfig,
    formatCraftEffectPills
  });

  core.ensureHudVisibilitySetting("hudVisibility_harvest", {
    name: "HUD: Monster Harvest Button",
    hint: "Controls who can see the Harvest button on the D200 HUD.",
    defaultMode: "all"
  });
  core.ensureHudVisibilitySetting("hudVisibility_workshop", {
    name: "HUD: Artisan Workshop Button",
    hint: "Controls who can see the Workshop button on the D200 HUD.",
    defaultMode: "all"
  });
  core.ensureHudVisibilitySetting("hudVisibility_shops", {
    name: "HUD: Merchant Shops Button",
    hint: "Controls who can see the Shops button on the D200 HUD.",
    defaultMode: "all"
  });

  core.registerHudButton({
    id: "harvest",
    label: "Harvest",
    tooltip: "Harvest Monster or Resource Node",
    order: 20,
    visibilitySettingKey: "hudVisibility_harvest",
    defaultVisibility: "all",
    onClick: () => {
      const targeted = Array.from(game.user?.targets || [])[0];
      const controlled = canvas?.tokens?.controlled || [];
      const candidateTok = targeted || controlled.find(t => Boolean(getResourceNodeData(t))) || controlled.find(t => t.actor?.type === "npc");
      if (candidateTok && getResourceNodeData(candidateTok)) {
        const gatherer = controlled.find(t => t.actor?.type === "character")?.actor
          || game.user?.character
          || (game.actors?.contents || []).find(a => a.type === "character" && a.isOwner)
          || controlled[0]?.actor;
        if (!gatherer) return ui.notifications.warn("Select or assign a character to gather from this Resource Node.");
        new ResourceNodeGatherApp(gatherer, candidateTok).render({ force: true });
        return;
      }
      openMonsterHarvestDialog();
    }
  });

  core.registerHudButton({
    id: "workshop",
    label: "Workshop",
    tooltip: "Open Artisan Workshop",
    order: 30,
    visibilitySettingKey: "hudVisibility_workshop",
    defaultVisibility: "all",
    onClick: () => {
      const actor = canvas.tokens?.controlled?.[0]?.actor || game.user.character;
      if (!actor) return ui.notifications.warn("Select a character token or assign a default character to open the Workshop.");
      new PlayerWorkshopApp(actor).render({ force: true });
    }
  });

  core.registerHudButton({
    id: "shops",
    label: "Shops",
    tooltip: "Open Town Merchant Shops",
    order: 40,
    visibilitySettingKey: "hudVisibility_shops",
    defaultVisibility: "all",
    onClick: () => openMerchantShops()
  });

  core.registerGmSuiteItem({
    id: "harvest-config",
    label: "Harvest & Quick-Carve Tuning",
    order: 40,
    onClick: () => openHarvestGmConfigDialog()
  });

  core.registerGmSuiteItem({
    id: "spawn-resource-node",
    label: "Spawn Resource Node",
    order: 45,
    onClick: () => openGmResourceNodeSpawner()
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

  registerMerchantShopSettings();

  _registerSettingSafe("workshopGmConfig", {
    name: "Workshop GM Configuration",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_WORKSHOP_GM_CONFIG
  });

  _registerSettingSafe("craftCompendiums", {
    name: "Crafting Discipline Compendiums",
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });

  _registerSettingSafe("workshopCustomRecipes", {
    name: "Workshop Custom Recipes & Blueprint Overrides",
    scope: "world",
    config: false,
    type: Array,
    default: []
  });

  _registerSettingSafe("harvestGmConfig", {
    name: "Monster Harvesting & Combat Quick Harvest Configuration",
    scope: "world",
    config: false,
    type: Object,
    default: DEFAULT_HARVEST_GM_CONFIG
  });

  _registerSettingSafe("requireTradeTools", {
    name: "Workshop: Require Artisan Trade Tools",
    hint: "Require matching artisan tools in the actor's inventory before crafting (masterwork tools for masterwork items).",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  _registerSettingSafe("requireCraftingStation", {
    name: "Workshop: Require Nearby Workbench / Station / Region",
    hint: "When enabled, actors must stand near a matching Forge, Anvil, Alchemy Lab, Workbench token/tile, or Scene Region to open the Workshop.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false
  });

  _registerSettingSafe("craftingStationRange", {
    name: "Workshop: Workbench Proximity Range (ft)",
    hint: "Maximum distance in feet from a required workbench/station token or tile when station proximity is enabled.",
    scope: "world",
    config: true,
    type: Number,
    default: 15,
    range: { min: 5, max: 60, step: 5 }
  });

  _registerHudAndServices();
});

// ─── ITEM SHEET CRAFTING EFFECTS EDITOR & ANNOTATION ──────────────────────

function _injectItemSheetCraftingUI(app, html) {
  const item = app.document || app.item;
  if (!item) return;

  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root) return;

  // 1. GM-Only Custom Crafting Effects Editor
  if (game.user?.isGM && !root.querySelector(".aeris-craft-effects-editor")) {
    const target = root.querySelector(".aeris-10x-item-controls")
      || root.querySelector('.tab[data-tab="advanced"]')
      || root.querySelector(".sheet-body")
      || root.querySelector("section.window-content");

    if (target) {
      const fx = item.flags?.[CORE_MODULE_ID]?.craftEffects || {};
      const scopeOpts = Object.entries(CRAFT_EFFECT_SCOPE_CHOICES).map(([k, lbl]) =>
        `<option value="${k}" ${(fx.scope || "all") === k ? "selected" : ""}>${lbl}</option>`
      ).join("");
      const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

      const details = document.createElement("details");
      details.className = "aeris-craft-effects-editor";
      details.style.cssText = "margin-top:8px; padding:7px 9px; border:1px solid rgba(212,175,55,0.4); border-radius:6px; background:rgba(212,175,55,0.06);";
      if (fx.enabled) details.open = true;
      details.innerHTML = `
        <summary style="cursor:pointer; font-weight:700; color:#e6b85c; font-size:0.92em;">GM: Custom D200 Crafting Effects (Workshop Variables)</summary>
        <div style="margin-top:6px; display:flex; flex-direction:column; gap:5px; font-size:0.86em;">
          <div class="form-group">
            <label>Enable Crafting Effects</label>
            <div class="form-fields">
              <input type="checkbox" name="flags.${CORE_MODULE_ID}.craftEffects.enabled" ${fx.enabled ? "checked" : ""}>
            </div>
          </div>
          <div class="form-group">
            <label>Applies To Scope</label>
            <div class="form-fields">
              <select name="flags.${CORE_MODULE_ID}.craftEffects.scope">${scopeOpts}</select>
            </div>
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px;">
            <label>Check Bonus<input type="number" name="flags.${CORE_MODULE_ID}.craftEffects.checkBonus" value="${Number(fx.checkBonus || 0)}" data-dtype="Number"></label>
            <label>Speed (+x)<input type="number" step="0.05" name="flags.${CORE_MODULE_ID}.craftEffects.speedBonus" value="${Number(fx.speedBonus || 0)}" data-dtype="Number"></label>
            <label>DC Reduction<input type="number" name="flags.${CORE_MODULE_ID}.craftEffects.dcReduction" value="${Number(fx.dcReduction || 0)}" data-dtype="Number"></label>
            <label>GP Discount %<input type="number" name="flags.${CORE_MODULE_ID}.craftEffects.goldDiscountPct" value="${Number(fx.goldDiscountPct || 0)}" data-dtype="Number"></label>
            <label>Extra Strikes<input type="number" name="flags.${CORE_MODULE_ID}.craftEffects.extraStrikes" value="${Number(fx.extraStrikes || 0)}" data-dtype="Number"></label>
            <label>Boon Range +<input type="number" name="flags.${CORE_MODULE_ID}.craftEffects.boonRangeBonus" value="${Number(fx.boonRangeBonus || 0)}" data-dtype="Number"></label>
            <label>Backlash Soak<input type="number" name="flags.${CORE_MODULE_ID}.craftEffects.backlashReduction" value="${Number(fx.backlashReduction || 0)}" data-dtype="Number"></label>
            <label>Quality Tier +/-<input type="number" name="flags.${CORE_MODULE_ID}.craftEffects.tierBias" value="${Number(fx.tierBias || 0)}" data-dtype="Number"></label>
            <label>Batch Yield +<input type="number" name="flags.${CORE_MODULE_ID}.craftEffects.batchYieldBonus" value="${Number(fx.batchYieldBonus || 0)}" data-dtype="Number"></label>
          </div>
          <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:2px;">
            <label><input type="checkbox" name="flags.${CORE_MODULE_ID}.craftEffects.requireEquipped" ${fx.requireEquipped !== false ? "checked" : ""}> Require Equipped</label>
            <label><input type="checkbox" name="flags.${CORE_MODULE_ID}.craftEffects.unlocksMagicCrafting" ${fx.unlocksMagicCrafting ? "checked" : ""}> Unlocks Enchanting</label>
            <label><input type="checkbox" name="flags.${CORE_MODULE_ID}.craftEffects.unlocksWondrous" ${fx.unlocksWondrous ? "checked" : ""}> Unlocks Wondrous</label>
            <label><input type="checkbox" name="flags.${CORE_MODULE_ID}.craftEffects.bypassCaps" ${fx.bypassCaps ? "checked" : ""}> Bypass GM Caps</label>
          </div>
          <div class="form-group">
            <label>Custom Effect Note</label>
            <div class="form-fields">
              <input type="text" name="flags.${CORE_MODULE_ID}.craftEffects.note" value="${esc(fx.note || "")}" placeholder="Optional flavor or mechanics note shown in Workshop">
            </div>
          </div>
        </div>
      `;
      target.appendChild(details);
    }
  }

  // 2. Annotate PF1e Feats / Class Features / Traits / GM Craft Items directly on their item sheet
  if (!root.querySelector(".aeris-ability-workshop-note")) {
    const matchedRules = matchCraftingAbilityRulesForItem(item);
    if (matchedRules.length > 0) {
      const gmCfg = getWorkshopGmConfig();
      const globalEnabled = gmCfg.enablePf1eAbilities !== false;
      const disabledMap = gmCfg.disabledAbilities || {};

      const descTarget = root.querySelector('.tab[data-tab="description"]')
        || root.querySelector(".primary-body")
        || root.querySelector(".sheet-body")
        || root.querySelector("section.window-content");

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
            <span>D200 Skills — Active Crafting Modifiers</span>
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
            GM Stacking Caps: +${Number(gmCfg.abilityMaxSpeedBonus ?? 1.5).toFixed(2)}x Speed | -${gmCfg.abilityMaxGoldDiscountPct ?? 15}% GP | +${gmCfg.abilityMaxExtraStrikes ?? 2} Strikes | +${gmCfg.abilityMaxBoonBonus ?? 10} Boon Range.
          </div>
        `;
        descTarget.prepend(noteEl);
      }
    }
  }
}

Hooks.on("renderItemSheet", _injectItemSheetCraftingUI);
Hooks.on("renderItemSheetV2", _injectItemSheetCraftingUI);
Hooks.on("renderItemSheetPF", _injectItemSheetCraftingUI);

function _handleRenderActorSheet(app, html) {
  injectActorSheetCraftButtons(app, html);
}

Hooks.on("renderActorSheet", _handleRenderActorSheet);
Hooks.on("renderActorSheetV2", _handleRenderActorSheet);
Hooks.on("renderActorSheetPF", _handleRenderActorSheet);

// ─── COMBAT "QUICK HARVEST / CARVE FLESH" ATTACK DIALOG & CHAT HOOKS ──────

function _handleRenderAttackDialog(app, html) {
  try {
    if (app?.change || /ChangeEditor/i.test(String(app?.constructor?.name || ""))) return;
    injectCombatQuickHarvestModifier(app, html);
  } catch (e) {
    console.warn(`[${SELF_MODULE_ID}] Quick Harvest dialog hook warning:`, e);
  }
}

Hooks.on("renderAttackDialog", _handleRenderAttackDialog);
Hooks.on("renderActionUseDialog", _handleRenderAttackDialog);
Hooks.on("renderDialog", _handleRenderAttackDialog);
Hooks.on("renderApplicationV2", (app, html) => {
  const ctorName = String(app?.constructor?.name || "");
  if (app?.change || /ChangeEditor/i.test(ctorName)) return;
  if (/AttackDialog|ActionUse|Attack/i.test(ctorName) || app?.action || app?.item?.type === "weapon") {
    _handleRenderAttackDialog(app, html);
  }
});

Hooks.on("createChatMessage", (message, options, userId) => {
  handleCombatQuickHarvestChatMessage(message, userId).catch(err =>
    console.warn(`[${SELF_MODULE_ID}] Quick Harvest chat evaluation error:`, err)
  );
});

Hooks.once("ready", () => {
  if (game.system?.id !== "pf1") return;

  const core = getD200Core();
  if (!core) {
    ui.notifications.error("D200 Skills requires D200 Core to be enabled.");
    return;
  }

  _registerHudAndServices();

  const openWorkshop = (actor, targetDiscipline = null) => {
    const targetActor = actor || canvas.tokens?.controlled?.[0]?.actor || game.user.character;
    if (!targetActor) return ui.notifications.warn("Please select a character token to open the workshop.");
    new PlayerWorkshopApp(targetActor, { discipline: targetDiscipline }).render({ force: true });
  };

  game.aeris = game.aeris || {};
  game.aeris.checkCraftingStationProximity = checkCraftingStationProximity;
  game.aeris.tagSelectedPlaceableAsStation = tagSelectedPlaceableAsStation;
  game.aeris.openArtisanToolsCompendium = () => ensureArtisanToolsCompendium({ openAfter: true, notify: true });
  game.aeris.MerchantShopApp = MerchantShopApp;
  game.aeris.openMerchantShops = (opts) => openMerchantShops(opts);
  game.aeris.MonsterHarvestApp = MonsterHarvestApp;
  game.aeris.openMonsterHarvestDialog = (opts) => openMonsterHarvestDialog(opts);
  game.aeris.openHarvestGmConfigDialog = (onSave) => openHarvestGmConfigDialog(onSave);
  game.aeris.detectCreatureHarvestTable = detectCreatureHarvestTable;
  game.aeris.evaluateItemSalvagePreview = evaluateItemSalvagePreview;
  game.aeris.executeItemSalvageOrDisenchant = executeItemSalvageOrDisenchant;

  game.d200Skills = {
    PlayerWorkshopApp,
    openPlayerWorkshop: openWorkshop,
    MerchantShopApp,
    openMerchantShops,
    MonsterHarvestApp,
    openMonsterHarvestDialog,
    openHarvestGmConfigDialog,
    detectCreatureHarvestTable,
    evaluateMonsterHarvestOutcome,
    evaluateItemSalvagePreview,
    executeItemSalvageOrDisenchant,
    getBestSalvageOrDisenchantSkill,
    RESOURCE_NODE_TIERS,
    RESOURCE_NODE_RICHNESS,
    RESOURCE_NODE_TYPES,
    getResourceNodeData,
    evaluateGathererForNode,
    executeResourceNodeGather,
    ResourceNodeGatherApp,
    GmResourceNodeSpawnerApp,
    openGmResourceNodeSpawner,
    REWORK_TRADE_META,
    evaluateItemReworkPlan,
    executeItemRework,
    checkCraftingStationProximity,
    tagSelectedPlaceableAsStation,
    openArtisanToolsCompendium: () => ensureArtisanToolsCompendium({ openAfter: true, notify: true })
  };

  const coreMod = game.modules.get(CORE_MODULE_ID);
  if (coreMod) {
    coreMod.api = coreMod.api || {};
    coreMod.api.openPlayerWorkshop = openWorkshop;
  }

  initMerchantShopSocket();

  if (game.user.isGM) {
    setTimeout(() => {
      ensureArtisanToolsCompendium({ openAfter: false, notify: false }).catch(() => {});
    }, 1500);
  }

  console.log(`[${SELF_MODULE_ID}] D200 Skills ready.`);
});
