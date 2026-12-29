/**
 * @file modules/pf1-d200-skills/scripts/workshop-dialogs.mjs
 * Extracted Workshop GM Control Center & Crafting Abilities Reference Dialogs
 * for D200 Skills (Foundry v14.371 + PF1e v12.1 — zero generic emojis).
 */

import { CompendiumCache, openGmHomebrewImporter } from "./core-bridge.mjs";
import {
  MODULE_ID,
  DEFAULT_WORKSHOP_GM_CONFIG,
  PF1E_CRAFTING_ABILITY_RULES,
  WORKBENCH_STATION_RULES,
  getWorkshopGmConfig,
  tagSelectedPlaceableAsStation,
  ensureArtisanToolsCompendium
} from "./artisan-tools-registry.mjs";

const { DialogV2 } = foundry.applications.api;

function getSafeSetting(key, fallback) {
  try {
    const val = game.settings.get(MODULE_ID, key);
    return val !== undefined ? val : fallback;
  } catch (err) {
    return fallback;
  }
}

async function setSafeSetting(key, value) {
  try {
    if (game.settings.settings.has(`${MODULE_ID}.${key}`)) {
      await game.settings.set(MODULE_ID, key, value);
    }
  } catch (err) {
    console.warn(`[${MODULE_ID}] Could not save setting ${key}:`, err);
  }
}

/**
 * Opens the Crafting Rules & PF1e Abilities Reference dialog for the active actor.
 */
export function openWorkshopReferenceDialog(workshopApp) {
  const gmCfg = getWorkshopGmConfig();
  const disabledMap = gmCfg.disabledAbilities || {};
  const actor = workshopApp?.actor;
  const actorHasRule = (rule) => (actor?.items?.contents || []).some(it => {
    if (rule.itemTypes && !rule.itemTypes.includes(it.type)) return false;
    return rule.pattern.test(String(it.name || ""));
  });

  const rowsHtml = PF1E_CRAFTING_ABILITY_RULES.map(r => {
    const enabled = gmCfg.enablePf1eAbilities !== false && disabledMap[r.id] !== true;
    const owned = actorHasRule(r);
    return `
      <div class="aeris-card" style="padding:7px 9px; border-left:3px solid ${!enabled ? "#636e72" : owned ? "var(--aeris-success)" : "var(--aeris-accent)"}; opacity:${enabled ? "1" : "0.6"};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:2px;">
          <strong>${r.label} <span style="color:var(--aeris-text-muted); font-weight:400;">(${r.source})</span></strong>
          <span style="font-size:0.78em; font-weight:700; color:${!enabled ? "var(--aeris-danger)" : owned ? "var(--aeris-success)" : "var(--aeris-text-muted)"};">
            ${!enabled ? "Disabled by GM" : owned ? "Active on Character" : r.scopeLabel}
          </span>
        </div>
        <div style="font-size:0.86em; color:var(--aeris-text);">${r.summary}</div>
      </div>
    `;
  }).join("");

  new DialogV2({
    window: { title: "D200 Skills — Workshop & Class Abilities Reference", resizable: true },
    position: { width: 720, height: 700 },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"],
    content: `
      <div class="aeris-dialog-form">
        <div class="aeris-callout">
          <div><strong>Active Mode:</strong> ${gmCfg.goldOnlyMode ? "Gold-Only Mode (No physical materials required; classic 1/3 mundane & 1/2 magic GP deducted)" : "Material Crafting Mode"} | <strong>Magic Backing:</strong> ${gmCfg.requireTradeForMagicCrafting !== false ? `Trade Skill + Scaling Spellcraft (Base ${gmCfg.spellcraftMinRankBase ?? 10}, +${gmCfg.spellcraftRankPerEnh ?? 20}/Enh, +${gmCfg.spellcraftRankPerCl ?? 10}/CL)` : "Standalone Spellcraft Allowed"} | <strong>Strict Crafting Feats:</strong> ${gmCfg.requireMagicCraftingFeats ? "Required" : "Optional Bonus"}.</div>
          <div style="margin-top:4px;"><strong>Stacking Caps:</strong> Max Speed <strong>+${Number(gmCfg.abilityMaxSpeedBonus ?? 1.5).toFixed(2)}x</strong> | Max GP Discount <strong>-${gmCfg.abilityMaxGoldDiscountPct ?? 15}%</strong> | Max Extra Strikes <strong>+${gmCfg.abilityMaxExtraStrikes ?? 2}</strong> | Max Boon Range <strong>+${gmCfg.abilityMaxBoonBonus ?? 10}</strong>.</div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">Magic &amp; Wondrous Crafting Rules</div>
          <div style="font-size:0.86em; line-height:1.45;">
            - <strong>Backing Profession + Spellcraft Gate:</strong> When enabled, Spellcraft acts as a scaling co-requirement alongside a matching Craft/Profession trade skill rather than a standalone crafting skill.<br/>
            - <strong>Strict Feat Gate Mode:</strong> When enabled by the GM, each magic craft requires the matching PF1e Item Creation Feat (Craft Magic Arms and Armor, Brew Potion, Scribe Scroll, Craft Wand, Craft Staff, Forge Ring, Craft Rod, or Craft Wondrous Item).<br/>
            - <strong>High-Rank Craft Crossover:</strong> At <strong>${gmCfg.wondrousCrossoverMinRank ?? 50}+ ranks</strong> in a matching trade (Leather/Cobbler, Tailor, Jeweler, Armorsmith/Weaponsmith, Carpentry), fitting Wondrous Items unlock directly in the Craft Bench.
          </div>
        </div>

        <div class="aeris-section-title">Pathfinder 1e Crafting Feats, Class Features &amp; Traits (${PF1E_CRAFTING_ABILITY_RULES.length})</div>
        ${rowsHtml}
      </div>
    `,
    buttons: [{ action: "close", label: "Close Reference", default: true }]
  }).render({ force: true });
}

/**
 * Opens the GM Workshop Control Center dialog with full rule toggles, Gold-Only Mode,
 * Spellcraft-Trade Backing, Strict Feat Gating, Speed/DC Tuning, and Source Compendiums.
 */
export function openGmWorkshopSettingsDialog(workshopApp) {
  const gmSettings = getWorkshopGmConfig();
  const disabledMap = gmSettings.disabledAbilities || {};
  const savedPacksMap = getSafeSetting("craftCompendiums", {});
  const disciplines = workshopApp._getAvailableCraftDisciplines();
  const currentDisc = disciplines.find(d => d.key === workshopApp.selectedDiscipline) || disciplines[0];
  const activePacks = new Set(savedPacksMap[currentDisc.type] || []);
  const activeWondrousPacks = new Set(savedPacksMap.wondrous || []);
  const allItemPacks = game.packs.filter(p => p.documentName === "Item");

  const nonEquipRegex = /(class|spell|feat|buff|race|racial|template|skill|monster-abil|companion|mythic)/i;
  const primaryPacks = allItemPacks.filter(p => !nonEquipRegex.test(`${p.collection} ${p.metadata.label}`));
  const otherPacks = allItemPacks.filter(p => nonEquipRegex.test(`${p.collection} ${p.metadata.label}`));

  const renderPackCb = (p, cls = "gm-pack-cb", setRef = activePacks) => `
    <label class="aeris-pack-item" title="${p.metadata.label} (${p.collection})">
      <input type="checkbox" class="${cls}" value="${p.collection}" ${setRef.has(p.collection) ? "checked" : ""}>
      <span>${p.metadata.label} <code>(${p.collection})</code></span>
    </label>
  `;

  const abilityTogglesHtml = PF1E_CRAFTING_ABILITY_RULES.map(r => `
    <label class="aeris-pack-item" title="${r.summary}">
      <input type="checkbox" class="gm-ability-cb" value="${r.id}" ${disabledMap[r.id] !== true ? "checked" : ""}>
      <span><strong>${r.label}</strong> <code>(${r.source})</code></span>
    </label>
  `).join("");

  const gmDialog = new DialogV2({
    window: { title: `GM Workshop Control Center — ${currentDisc.label}`, resizable: true },
    position: { width: 790, height: 780 },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"],
    content: `
      <form class="aeris-dialog-form">
        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">1. Core Crafting Modes &amp; Magic Requirements</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin-bottom:8px;">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-gold-only" ${gmSettings.goldOnlyMode ? "checked" : ""}> <strong>Gold-Only Mode</strong> (No Materials; Classic PF1e GP Cost)</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-deduct-gold" ${gmSettings.deductCraftingGold ? "checked" : ""}> Deduct Raw Crafting Gold in Material Mode</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-req-trade-magic" ${gmSettings.requireTradeForMagicCrafting !== false ? "checked" : ""}> <strong>Require Backing Trade + Spellcraft</strong> (No Standalone Spellcraft)</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-req-magic-feats" ${gmSettings.requireMagicCraftingFeats ? "checked" : ""}> <strong>Strict Crafting Feat Mode</strong> (Require PF1e Item Creation Feats)</label>
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; padding-top:6px; border-top:1px solid var(--aeris-border);">
            <div><label class="aeris-field-label">Spellcraft Base Rank (10x)</label><input type="number" id="gm-spl-base" value="${gmSettings.spellcraftMinRankBase ?? 10}" min="0" max="200"></div>
            <div><label class="aeris-field-label">Spellcraft +Ranks / Enh Tier</label><input type="number" id="gm-spl-enh" value="${gmSettings.spellcraftRankPerEnh ?? 20}" min="0" max="100"></div>
            <div><label class="aeris-field-label">Spellcraft +Ranks / Caster Lv</label><input type="number" id="gm-spl-cl" value="${gmSettings.spellcraftRankPerCl ?? 10}" min="0" max="100"></div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">2. Feature Toggles</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-facets" ${gmSettings.enableIndependentFacets !== false ? "checked" : ""}> Per-Stat Independent Variance Rolls</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-wond-var" ${gmSettings.enableWondrousNumericVariance !== false ? "checked" : ""}> Wondrous Numeric Stat Variance Scanner</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-rough" ${gmSettings.enableRoughWork !== false ? "checked" : ""}> 3-Band Rough Work (Flawed Gear on Low Skill)</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-flaw-boon-cb" ${gmSettings.flawBoonEnabled !== false ? "checked" : ""}> Nat 1-10 Flaws &amp; Nat 191-200 Eureka Boons</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-hp-eureka" ${gmSettings.allowHighPowerEurekaMods !== false ? "checked" : ""}> High-Power D200 Combat Mods on Eureka / Tier +4 Crafts</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-abilities" ${gmSettings.enablePf1eAbilities !== false ? "checked" : ""}> PF1e Class / Feat / Trait Crafting Bonuses</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-wondrous" ${gmSettings.enableWondrousCrafting !== false ? "checked" : ""}> Wondrous &amp; Arcane Tab + Craft Crossover</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-enh-alch" ${gmSettings.enableEnhancedAlchemy !== false ? "checked" : ""}> Enhanced / Leveled-Up Alchemy Tiers</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-alch-inf" ${gmSettings.enableAlchemyInfusions !== false ? "checked" : ""}> Enchanted / Arcane-Infused Alchemy</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-alch-yield" ${gmSettings.enableAlchemyBatchYield !== false ? "checked" : ""}> High-Roll Bonus Flask / Dose Yield (+1)</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-cal-scrolls" ${gmSettings.calligraphyControlsScrolls !== false ? "checked" : ""}> Craft (Calligraphy) Controls Scrolls</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-illum-scrolls" ${gmSettings.enableIlluminatedScrolls !== false ? "checked" : ""}> Illuminated / Runic Scrolls &amp; Flourishes</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-strict-excl" ${gmSettings.strictCraftExclusivity !== false ? "checked" : ""}> Strict Craft Exclusivity (Specialized Trades)</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-gate-tabs" ${gmSettings.gateWorkshopTabsBySkill !== false ? "checked" : ""}> Skill-Gated Workshop Tabs (Hide Untrained Stations)</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-wands" ${gmSettings.enableWandStaffBuilder !== false ? "checked" : ""}> Wand, Rod &amp; Staffwright Tab</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-en-venom" ${gmSettings.enableMasterVenomcraft !== false ? "checked" : ""}> Broadened Master Venomcraft (Poisons/Blights)</label>
            <div style="display:flex; align-items:center; gap:6px;">
              <label class="aeris-field-label" style="margin:0;">Max Potion Spell Lv:</label>
              <input type="number" id="gm-alch-max-sl" value="${gmSettings.alchemyMaxPotionSpellLevel ?? 3}" min="1" max="6" style="width:62px;">
            </div>
          </div>
          <div style="margin-top:8px; padding-top:8px; border-top:1px solid var(--aeris-border); display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" id="gm-open-craft-effects-btn" class="aeris-btn-mini" style="border-color:var(--aeris-magic); color:#e6d4ff;">Manage Custom Craft Rules &amp; Grant Craft Items (${(gmSettings.customAbilityRules || []).length})</button>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">3. Shift Increments &amp; Downtime Speed Tuning</div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:6px; margin-bottom:8px;">
            <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-1h" ${gmSettings.enable1HourShift !== false ? "checked" : ""}> 1 Hour</label>
            <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-4h" ${gmSettings.enable4HourShift !== false ? "checked" : ""}> 4 Hours</label>
            <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-8h" ${gmSettings.enable8HourShift !== false ? "checked" : ""}> 8 Hours</label>
            <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-56h" ${gmSettings.enableWeeklyShift !== false ? "checked" : ""}> Weekly (56h)</label>
          </div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:8px;">
            <div><label class="aeris-field-label">Mundane Divisor</label><input type="number" id="gm-mundane-div" value="${gmSettings.mundaneSpeedDivisor ?? 1500}" min="200" step="50"></div>
            <div><label class="aeris-field-label">Magic/Wondrous Div</label><input type="number" id="gm-magic-div" value="${gmSettings.magicSpeedDivisor ?? 300}" min="50" step="25"></div>
            <div><label class="aeris-field-label">Max Rank Mastery x</label><input type="number" step="0.1" id="gm-max-mastery" value="${gmSettings.maxRankMasteryMult ?? 3.0}" min="1.0" max="10.0"></div>
            <div><label class="aeris-field-label">Facet Roll Weight %</label><input type="number" id="gm-facet-weight" value="${gmSettings.facetOwnRollWeight ?? 65}" min="10" max="95"></div>
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:8px;">
            <div><label class="aeris-field-label">Rough Margin (&lt;MoF)</label><input type="number" id="gm-rough-thresh" value="${gmSettings.roughWorkThreshold ?? 50}" min="5" max="150"></div>
            <div><label class="aeris-field-label">Rough Progress %</label><input type="number" id="gm-rough-pct" value="${gmSettings.roughWorkProgressPct ?? 40}" min="5" max="95"></div>
            <div><label class="aeris-field-label">Eureka Speed x</label><input type="number" step="0.1" id="gm-eureka-mult" value="${gmSettings.eurekaSpeedMult ?? 1.5}" min="1.0" max="5.0"></div>
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
            <div><label class="aeris-field-label">Salvage Time (Std, min)</label><input type="number" id="gm-salv-light" value="${gmSettings.salvageMinutesLight ?? 15}" min="1" max="120"></div>
            <div><label class="aeris-field-label">Salvage Time (Heavy, min)</label><input type="number" id="gm-salv-heavy" value="${gmSettings.salvageMinutesHeavy ?? 30}" min="1" max="240"></div>
            <div><label class="aeris-field-label">Disenchant Time (min)</label><input type="number" id="gm-disench-min" value="${gmSettings.disenchantMinutes ?? 30}" min="1" max="240"></div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">4. Degrees of Success, Mundane DCs &amp; Tool DCs</div>
          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:8px; margin-bottom:8px;">
            <div><label class="aeris-field-label">Success Step (MoS per +1 Tier)</label><input type="number" id="gm-step-mos" value="${gmSettings.successStepMos ?? 50}"></div>
            <div><label class="aeris-field-label">Failure Step (MoF per -1 Tier)</label><input type="number" id="gm-step-mof" value="${gmSettings.failureStepMof ?? 40}"></div>
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:8px;">
            <div><label class="aeris-field-label">Simple Item DC</label><input type="number" id="gm-dc-simple" value="${gmSettings.simpleMundaneDc ?? 120}"></div>
            <div><label class="aeris-field-label">Martial Item DC</label><input type="number" id="gm-dc-martial" value="${gmSettings.martialMundaneDc ?? 150}"></div>
            <div><label class="aeris-field-label">Exotic Item DC</label><input type="number" id="gm-dc-exotic" value="${gmSettings.exoticMundaneDc ?? 180}"></div>
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
            <div><label class="aeris-field-label">Standard Tool DC</label><input type="number" id="gm-dc-tool-std" value="${gmSettings.standardToolDc ?? 130}"></div>
            <div><label class="aeris-field-label">Masterwork Tool DC</label><input type="number" id="gm-dc-tool-mw" value="${gmSettings.masterworkToolDc ?? 185}"></div>
            <div><label class="aeris-field-label">Runeforged Tool DC</label><input type="number" id="gm-dc-tool-mag" value="${gmSettings.magicToolDc ?? 245}"></div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">5. Magic Enchanting, Wondrous Items &amp; Arcane Backlash</div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:8px;">
            <div><label class="aeris-field-label">Enchant Base DC</label><input type="number" id="gm-dc-magbase" value="${gmSettings.magicBaseDc ?? 220}"></div>
            <div><label class="aeris-field-label">Linear (xT)</label><input type="number" id="gm-dc-maglin" value="${gmSettings.magicLinear ?? 15}"></div>
            <div><label class="aeris-field-label">Quad (xT2)</label><input type="number" id="gm-dc-magquad" value="${gmSettings.magicQuad ?? 5}"></div>
            <div><label class="aeris-field-label">Rush (+DC)</label><input type="number" id="gm-dc-magrush" value="${gmSettings.magicRushedDc ?? 50}"></div>
          </div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:8px;">
            <div><label class="aeris-field-label">Wondrous Base DC</label><input type="number" id="gm-dc-wondbase" value="${gmSettings.wondrousBaseDc ?? 150}"></div>
            <div><label class="aeris-field-label">Wondrous CL Step</label><input type="number" id="gm-dc-wondcl" value="${gmSettings.wondrousClStep ?? 10}"></div>
            <div><label class="aeris-field-label">Missing Prereq +DC</label><input type="number" id="gm-dc-wondpre" value="${gmSettings.wondrousMissingPrereqDc ?? 50}"></div>
            <div><label class="aeris-field-label">Craft Crossover Rank</label><input type="number" id="gm-wond-cross-rank" value="${gmSettings.wondrousCrossoverMinRank ?? 50}" min="1" max="200"></div>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; align-items:end;">
            <div><label class="aeris-field-label">Backlash Severity Mult</label><input type="number" step="0.1" id="gm-backlash-mult" value="${gmSettings.backlashSeverityMult ?? 1.0}"></div>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer; padding-bottom:4px;">
              <input type="checkbox" id="gm-hardness-soak" ${gmSettings.hardnessSoakEnabled !== false ? "checked" : ""}> Hardness Absorbs Backlash
            </label>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">6. Failure Tolerance &amp; Limit-Breaks</div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:8px;">
            <div>
              <label class="aeris-field-label">Failure Mode</label>
              <select id="gm-fail-mode">
                <option value="strikes" ${gmSettings.failMode === "strikes" ? "selected" : ""}>Strikes Tolerance</option>
                <option value="zero" ${gmSettings.failMode === "zero" ? "selected" : ""}>Zero-Progress Ruin (0 GP)</option>
              </select>
            </div>
            <div>
              <label class="aeris-field-label">Strike Mode</label>
              <select id="gm-strike-type">
                <option value="fixed" ${gmSettings.strikeThresholdType !== "dynamic" ? "selected" : ""}>Fixed Strikes</option>
                <option value="dynamic" ${gmSettings.strikeThresholdType === "dynamic" ? "selected" : ""}>Dynamic (Rolls / 3)</option>
              </select>
            </div>
            <div>
              <label class="aeris-field-label">Fixed Strike Limit</label>
              <input type="number" id="gm-fixed-strikes" value="${gmSettings.fixedStrikes || 3}" min="1" max="15">
            </div>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
            <div><label class="aeris-field-label">Limit-Break Min Rank</label><input type="number" id="gm-lb-rank" value="${gmSettings.limitBreakMinRank || 100}" min="10"></div>
            <div><label class="aeris-field-label">Limit-Break Daily Uses</label><input type="number" id="gm-lb-daily" value="${gmSettings.limitBreakMaxDaily || 1}" min="1" max="10"></div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">7. PF1e Ability Stacking Caps &amp; Individual Toggles</div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:8px;">
            <div><label class="aeris-field-label">Max Speed Bonus (+x)</label><input type="number" step="0.1" id="gm-cap-speed" value="${gmSettings.abilityMaxSpeedBonus ?? 1.5}" min="0" max="5"></div>
            <div><label class="aeris-field-label">Max GP Discount (%)</label><input type="number" id="gm-cap-disc" value="${gmSettings.abilityMaxGoldDiscountPct ?? 15}" min="0" max="50"></div>
            <div><label class="aeris-field-label">Max Extra Strikes</label><input type="number" id="gm-cap-strikes" value="${gmSettings.abilityMaxExtraStrikes ?? 2}" min="0" max="5"></div>
            <div><label class="aeris-field-label">Max Boon Range (+)</label><input type="number" id="gm-cap-boon" value="${gmSettings.abilityMaxBoonBonus ?? 10}" min="0" max="30"></div>
          </div>
          <details class="aeris-details">
            <summary>Individual PF1e Ability Rules (${PF1E_CRAFTING_ABILITY_RULES.length} — Uncheck any to disable)</summary>
            <div class="aeris-pack-grid" style="margin-top:6px;">
              ${abilityTogglesHtml}
            </div>
          </details>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">8. Artisan Tools &amp; Workbench Proximity</div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:8px;">
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-require-tools" ${getSafeSetting("requireTradeTools", true) !== false ? "checked" : ""}> Require Trade Tools</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-tiered-tools" ${gmSettings.enforceTieredTools !== false ? "checked" : ""}> Tiered Tools (MW Needs MW)</label>
            <label style="display:flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="gm-require-station" ${getSafeSetting("requireCraftingStation", false) === true ? "checked" : ""}> Require Nearby Station</label>
          </div>
          <div style="display:grid; grid-template-columns: 0.7fr 1.3fr; gap:8px; align-items:end; margin-bottom:8px;">
            <div>
              <label class="aeris-field-label">Station Range (ft)</label>
              <input type="number" id="gm-station-range" value="${getSafeSetting("craftingStationRange", 15)}" min="5" max="200">
            </div>
            <div style="display:flex; gap:6px; align-items:end;">
              <div style="flex:1;">
                <label class="aeris-field-label">Tag Selected Token / Tile as Station</label>
                <select id="gm-tag-station-type">
                  <option value="universal">Universal Workshop</option>
                  ${Object.entries(WORKBENCH_STATION_RULES).filter(([k]) => k !== "general").map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}
                </select>
              </div>
              <button type="button" id="gm-tag-station-btn" class="aeris-btn-mini" style="height:28px;">Tag</button>
            </div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:6px; border-top:1px solid var(--aeris-border);">
            <span style="font-size:0.8em; color:var(--aeris-text-muted);">Compendium holds Standard, Masterwork (+20) &amp; Runeforged (+50) tools for all trades:</span>
            <button type="button" id="gm-open-tools-compendium-btn" class="aeris-btn-mini" style="white-space:nowrap;">Open / Seed Tools Compendium</button>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">9. Source Compendiums — ${currentDisc.label} (${currentDisc.categoryLabel})</div>
          <p style="font-size:0.8em; color:var(--aeris-text-muted); margin:0 0 8px 0;">Select equipment packs for <strong>${currentDisc.type}</strong> (leave unchecked for smart defaults):</p>
          <div class="aeris-pack-grid">
            ${primaryPacks.map(p => renderPackCb(p, "gm-pack-cb", activePacks)).join("")}
          </div>
          ${otherPacks.length > 0 ? `
            <details class="aeris-details" style="margin-top:8px;">
              <summary>Other / Non-Equipment Packs (${otherPacks.length})</summary>
              <div class="aeris-pack-grid" style="margin-top:6px;">
                ${otherPacks.map(p => renderPackCb(p, "gm-pack-cb", activePacks)).join("")}
              </div>
            </details>
          ` : ""}
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px; color:var(--aeris-magic);">10. Source Compendiums — Wondrous &amp; Arcane Creation</div>
          <p style="font-size:0.8em; color:var(--aeris-text-muted); margin:0 0 8px 0;">Select packs searched by the <strong>Wondrous Items</strong> tab (leave unchecked for smart defaults):</p>
          <div class="aeris-pack-grid">
            ${primaryPacks.map(p => renderPackCb(p, "gm-wondrous-pack-cb", activeWondrousPacks)).join("")}
          </div>
        </div>
      </form>
    `,
    buttons: [
      {
        action: "reset",
        label: "Reset Defaults",
        callback: async () => {
          await setSafeSetting("workshopGmConfig", foundry.utils.deepClone(DEFAULT_WORKSHOP_GM_CONFIG));
          CompendiumCache.invalidate();
          ui.notifications.info("Workshop settings reset to defaults.");
          workshopApp.render();
        }
      },
      {
        action: "save",
        label: "Save Workshop Settings",
        default: true,
        callback: async (_event, _button, dialog) => {
          const el = dialog.element;
          const checked = (sel) => Boolean(el.querySelector(sel)?.checked);
          const numInt = (sel, def) => {
            const v = parseInt(el.querySelector(sel)?.value, 10);
            return Number.isFinite(v) ? v : def;
          };
          const numFloat = (sel, def) => {
            const v = parseFloat(el.querySelector(sel)?.value);
            return Number.isFinite(v) ? v : def;
          };

          const nextDisabledAbilities = {};
          el.querySelectorAll(".gm-ability-cb").forEach(cb => {
            if (!cb.checked) nextDisabledAbilities[cb.value] = true;
          });

          await setSafeSetting("workshopGmConfig", {
            ...gmSettings,
            goldOnlyMode: checked("#gm-gold-only"),
            requireTradeForMagicCrafting: checked("#gm-req-trade-magic"),
            requireMagicCraftingFeats: checked("#gm-req-magic-feats"),
            spellcraftMinRankBase: Math.max(0, numInt("#gm-spl-base", 10)),
            spellcraftRankPerEnh: Math.max(0, numInt("#gm-spl-enh", 20)),
            spellcraftRankPerCl: Math.max(0, numInt("#gm-spl-cl", 10)),
            enableIndependentFacets: checked("#gm-en-facets"),
            enableWondrousNumericVariance: checked("#gm-en-wond-var"),
            enableRoughWork: checked("#gm-en-rough"),
            roughWorkThreshold: numInt("#gm-rough-thresh", 50),
            roughWorkProgressPct: numInt("#gm-rough-pct", 40),
            flawBoonEnabled: checked("#gm-flaw-boon-cb"),
            allowHighPowerEurekaMods: checked("#gm-en-hp-eureka"),
            eurekaSpeedMult: numFloat("#gm-eureka-mult", 1.5),
            enablePf1eAbilities: checked("#gm-en-abilities"),
            enableWondrousCrafting: checked("#gm-en-wondrous"),
            wondrousCrossoverMinRank: numInt("#gm-wond-cross-rank", 50),
            enableEnhancedAlchemy: checked("#gm-en-enh-alch"),
            enableAlchemyInfusions: checked("#gm-en-alch-inf"),
            enableAlchemyBatchYield: checked("#gm-en-alch-yield"),
            alchemyMaxPotionSpellLevel: Math.max(1, Math.min(6, numInt("#gm-alch-max-sl", 3))),
            calligraphyControlsScrolls: checked("#gm-cal-scrolls"),
            enableIlluminatedScrolls: checked("#gm-en-illum-scrolls"),
            strictCraftExclusivity: checked("#gm-strict-excl"),
            gateWorkshopTabsBySkill: checked("#gm-gate-tabs"),
            enableWandStaffBuilder: checked("#gm-en-wands"),
            enableMasterVenomcraft: checked("#gm-en-venom"),
            enforceTieredTools: checked("#gm-tiered-tools"),
            deductCraftingGold: checked("#gm-deduct-gold"),
            enable1HourShift: checked("#gm-shift-1h"),
            enable4HourShift: checked("#gm-shift-4h"),
            enable8HourShift: checked("#gm-shift-8h"),
            enableWeeklyShift: checked("#gm-shift-56h"),
            salvageMinutesLight: Math.max(1, numInt("#gm-salv-light", 15)),
            salvageMinutesHeavy: Math.max(1, numInt("#gm-salv-heavy", 30)),
            disenchantMinutes: Math.max(1, numInt("#gm-disench-min", 30)),
            mundaneSpeedDivisor: numInt("#gm-mundane-div", 1500),
            magicSpeedDivisor: numInt("#gm-magic-div", 300),
            maxRankMasteryMult: numFloat("#gm-max-mastery", 3.0),
            facetOwnRollWeight: numInt("#gm-facet-weight", 65),
            abilityMaxSpeedBonus: numFloat("#gm-cap-speed", 1.5),
            abilityMaxGoldDiscountPct: numInt("#gm-cap-disc", 15),
            abilityMaxExtraStrikes: numInt("#gm-cap-strikes", 2),
            abilityMaxBoonBonus: numInt("#gm-cap-boon", 10),
            disabledAbilities: nextDisabledAbilities,
            successStepMos: numInt("#gm-step-mos", 50),
            failureStepMof: numInt("#gm-step-mof", 40),
            simpleMundaneDc: numInt("#gm-dc-simple", 120),
            martialMundaneDc: numInt("#gm-dc-martial", 150),
            exoticMundaneDc: numInt("#gm-dc-exotic", 180),
            standardToolDc: numInt("#gm-dc-tool-std", 130),
            masterworkToolDc: numInt("#gm-dc-tool-mw", 185),
            magicToolDc: numInt("#gm-dc-tool-mag", 245),
            magicBaseDc: numInt("#gm-dc-magbase", 220),
            magicLinear: numInt("#gm-dc-maglin", 15),
            magicQuad: numInt("#gm-dc-magquad", 5),
            magicRushedDc: numInt("#gm-dc-magrush", 50),
            wondrousBaseDc: numInt("#gm-dc-wondbase", 150),
            wondrousClStep: numInt("#gm-dc-wondcl", 10),
            wondrousMissingPrereqDc: numInt("#gm-dc-wondpre", 50),
            backlashSeverityMult: numFloat("#gm-backlash-mult", 1.0),
            hardnessSoakEnabled: checked("#gm-hardness-soak"),
            failMode: el.querySelector("#gm-fail-mode")?.value || "strikes",
            strikeThresholdType: el.querySelector("#gm-strike-type")?.value || "fixed",
            fixedStrikes: numInt("#gm-fixed-strikes", 3),
            limitBreakMinRank: numInt("#gm-lb-rank", 100),
            limitBreakMaxDaily: numInt("#gm-lb-daily", 1)
          });

          await setSafeSetting("requireTradeTools", checked("#gm-require-tools"));
          await setSafeSetting("requireCraftingStation", checked("#gm-require-station"));
          await setSafeSetting("craftingStationRange", Math.max(5, numInt("#gm-station-range", 15)));

          savedPacksMap[currentDisc.type] = Array.from(el.querySelectorAll(".gm-pack-cb:checked")).map(cb => cb.value);
          savedPacksMap.wondrous = Array.from(el.querySelectorAll(".gm-wondrous-pack-cb:checked")).map(cb => cb.value);
          await setSafeSetting("craftCompendiums", savedPacksMap);
          CompendiumCache.invalidate();

          ui.notifications.info("Updated GM Workshop Control Center settings.");
          workshopApp.render();
        }
      }
    ]
  });

  gmDialog.addEventListener("render", () => {
    const el = gmDialog.element;
    if (!el) return;
    el.querySelector("#gm-tag-station-btn")?.addEventListener("click", async () => {
      const stType = el.querySelector("#gm-tag-station-type")?.value || "universal";
      await tagSelectedPlaceableAsStation(stType);
    });
    el.querySelector("#gm-open-tools-compendium-btn")?.addEventListener("click", async () => {
      await ensureArtisanToolsCompendium({ openAfter: true, notify: true });
    });
    el.querySelector("#gm-open-craft-effects-btn")?.addEventListener("click", () => {
      openGmHomebrewImporter({ tab: "craftRules", onChanged: () => workshopApp.render() });
    });
  });

  gmDialog.render({ force: true });
}
