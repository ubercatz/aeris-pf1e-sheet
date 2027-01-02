/**
 * @file modules/pf1-d200-gm-tools/scripts/gm-tools-settings.mjs
 * Unified Self-Documenting Settings Control Center for D200 GM Tools.
 * Uses D200 Core's shared SettingsHelpKit (`?` plain-English guides & live sliders).
 */

import { SettingsHelpKit } from "./core-bridge.mjs";
import { CREATURE_TYPE_META, KNOWLEDGE_SKILL_LABELS } from "./monster-knowledge-scanner.mjs";

const CORE_MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2 } = foundry.applications.api;

export const DEFAULT_GM_TOOLS_CONFIG = {
  autoOpenAuditOnIdentify: true,
  monsterCreatorDefaultScale: "auto", // "auto" | "d200" | "1x"
  idPlayerCategoryChoice: true,
  idEnforceUntrainedCap: true,
  idLimitOneAttemptPerCreature: false,
  idCommonBaseDc: 5,
  idStandardBaseDc: 10,
  idRareBaseDc: 15,
  idDcPerCr: 10,
  idSnippetMaxChars: 190,
  identifySkillOverrides: {}
};

export function getGmToolsConfig() {
  try {
    const saved = game.settings.get(CORE_MODULE_ID, "gmToolsConfig") || {};
    return {
      ...DEFAULT_GM_TOOLS_CONFIG,
      ...saved,
      identifySkillOverrides: { ...(saved.identifySkillOverrides || {}) }
    };
  } catch (e) {
    return { ...DEFAULT_GM_TOOLS_CONFIG, identifySkillOverrides: {} };
  }
}

export const GM_TOOLS_SETTING_DOCS = {
  // ── Tab 1: Gear Forge & Hoard Defaults ──
  scale10x: {
    label: "Forge Gear at D200 10x Scale",
    shortHint: "Scales procedurally forged weapons, armor, enhancement bonuses, and hoard loot to D200 10x numbers.",
    description: "Controls whether the Procedural Gear Forge and Hoard Builder output D200 10x values (e.g., +10 enhancement, 10x durability, granular variance) or Classic 1x Pathfinder numbers.",
    example: "Leave ON in D200 worlds; toggle OFF if generating classic 1x loot.",
    impact: "Applies to both single-item forging and batch hoard generation.",
    defaultLabel: "On",
    category: "Gear Forge & Hoard"
  },
  useShortCompoundNames: {
    label: "Compact Compound Enchantment Names",
    shortHint: "Combines multi-property enchantments into shorter thematic fusion names (e.g. 'Frostflame' instead of 'Flaming Frost').",
    description: "When an item carries multiple magical properties that match an entry in the Compound Fusions registry, the Forge uses a punchy fused title instead of stacking long adjective chains.",
    example: "A +2 Flaming Frost Longsword becomes a cleaner fused title when matched.",
    impact: "Purely cosmetic naming preference; all mechanics and descriptions remain identical.",
    defaultLabel: "On",
    category: "Gear Forge & Hoard"
  },
  allowHighPowerMods: {
    label: "Allow High-Power D200 Combat Modifiers on Loot",
    shortHint: "Lets forged magic gear occasionally roll rare D200 damage conversions, Gain-as-Extra, or % DR affixes.",
    description: "When enabled, newly forged weapons, armor, and shields have a chance (set by the slider below) to roll a high-impact D200 Combat Modifier such as 'Convert 15% Physical to Fire' or 'Gain 10% as Cold'.",
    example: "Turn ON for high-fantasy campaigns where magic loot can fundamentally reshape a hero's damage profile.",
    impact: "Off by default so GMs opt into high-power affixes intentionally.",
    defaultLabel: "Off",
    category: "Gear Forge & Hoard"
  },
  highPowerModChance: {
    label: "High-Power D200 Mod Roll Chance",
    shortHint: "Percentage chance for a forged magic item to roll a High-Power D200 Combat Modifier when enabled.",
    description: "Determines how frequently forged weapons, armor, and shields receive a rare D200 Combat Modifier affix when 'Allow High-Power D200 Combat Modifiers' is turned ON.",
    example: "At 20%, roughly 1 in 5 forged magic pieces carries a special conversion or % DR affix.",
    impact: "Only active when 'Allow High-Power D200 Combat Modifiers on Loot' is ON.",
    defaultLabel: "20%",
    category: "Gear Forge & Hoard"
  },
  allowFlaws: {
    label: "Allow Flawed Gear Rolls",
    shortHint: "Allows procedural loot and hoards to occasionally spawn items with minor negative quirks or flaws.",
    description: "Adds realistic treasure variance by letting some randomly forged items roll a structural or magical flaw alongside their normal stats.",
    example: "Turn OFF if you want every loot drop to be strictly clean or positive.",
    impact: "Frequency is governed by the Flaw Roll Chance slider.",
    defaultLabel: "On",
    category: "Gear Forge & Hoard"
  },
  flawChance: {
    label: "Flaw Roll Chance",
    shortHint: "Percentage chance for a procedurally generated item to include a flaw.",
    description: "Sets the odds that a newly generated Gear Forge or Hoard item rolls a negative quirk when Flawed Gear Rolls are enabled.",
    example: "15% creates occasional memorable flawed finds without making treasure feel punishing.",
    impact: "Drag to 0% or turn off 'Allow Flawed Gear Rolls' to disable flaws.",
    defaultLabel: "15%",
    category: "Gear Forge & Hoard"
  },
  allowBoons: {
    label: "Allow Boon / Eureka Gear Rolls",
    shortHint: "Allows procedural loot and hoards to occasionally roll an extra positive boon or standout bonus.",
    description: "Lets generated treasure occasionally roll above standard expectations with an extra positive trait or mastercraft standout bonus.",
    example: "A randomly generated dungeon dagger might roll an unexpected crit or durability boon.",
    impact: "Frequency is governed by the Boon Roll Chance slider.",
    defaultLabel: "On",
    category: "Gear Forge & Hoard"
  },
  boonChance: {
    label: "Boon Roll Chance",
    shortHint: "Percentage chance for a procedurally generated item to receive a bonus boon.",
    description: "Sets how often Gear Forge and Hoard items roll an extra standout boon when Boon Rolls are enabled.",
    example: "15% keeps standout pieces exciting without inflating every loot drop.",
    impact: "Higher values increase overall loot power across hoards.",
    defaultLabel: "15%",
    category: "Gear Forge & Hoard"
  },
  materialChance: {
    label: "Special Material Chance",
    shortHint: "Percentage chance for forged hoard weapons and armor to be made of a special material (Cold Iron, Mithral, Adamantine, etc.).",
    description: "Controls how frequently the Hoard Builder upgrades eligible weapons and armor from standard steel/wood into special Pathfinder materials.",
    example: "At 25%, roughly 1 in 4 eligible hoard pieces uses a special material appropriate to the loot tier.",
    impact: "Lower for low-magic/mundane settings; raise for planar or high-tier treasure.",
    defaultLabel: "25%",
    category: "Gear Forge & Hoard"
  },
  allowCurse: {
    label: "Allow Cursed Items in Hoards",
    shortHint: "Permits the Hoard Builder to occasionally inject cursed items into generated treasure piles.",
    description: "When enabled, batch hoard generation may include cursed variants (respecting the hoard's own curse toggle).",
    example: "Turn OFF to guarantee no surprise cursed gear appears in generated hoards.",
    impact: "Only affects procedural hoards; GMs can always curse items manually.",
    defaultLabel: "On",
    category: "Gear Forge & Hoard"
  },
  allowMythic: {
    label: "Allow Mythic Properties",
    shortHint: "Unlocks Mythic-tier properties in procedural loot generation.",
    description: "Enables Mythic-powered enchantments and properties when forging high-tier treasure.",
    example: "Leave OFF unless your campaign uses Pathfinder Mythic Adventures rules.",
    impact: "Prevents Mythic power spikes in non-Mythic games.",
    defaultLabel: "Off",
    category: "Gear Forge & Hoard"
  },
  allowArtifacts: {
    label: "Allow Artifact-Tier Results",
    shortHint: "Permits rare artifact-grade results in top-level hoard generation.",
    description: "Unlocks the possibility of artifact-tier items appearing during high-level procedural hoard generation.",
    example: "Keep OFF if you prefer to place all artifacts strictly by hand.",
    impact: "Off by default to keep campaign-shaping artifacts under manual GM control.",
    defaultLabel: "Off",
    category: "Gear Forge & Hoard"
  },

  // ── Tab 2: Monster Identify & Bestiary ──
  idEnforceBlind: {
    label: "Enforce Blind Knowledge Rolls",
    shortHint: "Runs Monster Identify Knowledge checks as Blind GM Rolls so players do not see the raw roll or DC margin.",
    description: "When enabled, players using the Identify button roll their Knowledge skill blindly—preventing metagaming on whether a recalled monster detail is true or procedural misinformation.",
    example: "With Blind Rolls ON, a player who critically fails receives a plausible-sounding folklore card without knowing they rolled low.",
    impact: "Strongly recommended ON whenever Procedural Misinformation is enabled.",
    defaultLabel: "On",
    category: "Identify & Bestiary"
  },
  idAutomateMisinfo: {
    label: "Automate Procedural Misinformation",
    shortHint: "Automatically generates believable false monster traits when an Identify roll fails badly.",
    description: "When a player fails a Monster Identify check by at least the Misinformation Failure Margin, the engine synthesizes plausible false weaknesses, phantom templates, or folklore traits and whispers a truth-vs-claim audit to the GM.",
    example: "Turn OFF if you prefer to invent custom misinformation on the spot (players will receive a GM-prompt placeholder instead).",
    impact: "Every false claim is clearly marked in the GM's Knowledge Audit.",
    defaultLabel: "On",
    category: "Identify & Bestiary"
  },
  idMisinfoStep: {
    label: "Misinformation Failure Margin (1x Scale)",
    shortHint: "How far below the DC an Identify check must fail before triggering misinformation (auto-scales x10 in D200).",
    description: "Sets the failure threshold for procedural misinformation. Failing by less than this margin gives a clean 'no details recalled' result; failing by this amount or more triggers false folklore.",
    example: "Default 5 (50 in D200): against DC 150, rolling 101-149 yields nothing, while rolling 100 or lower triggers misinformation.",
    impact: "Lower values make false rumors more common; higher values reserve misinformation for severe blunders.",
    defaultLabel: "5 (50 in D200)",
    category: "Identify & Bestiary"
  },
  autoOpenAuditOnIdentify: {
    label: "Auto-Open GM Knowledge Audit Popup",
    shortHint: "Automatically opens the GM Knowledge Audit comparison window whenever a player identifies a monster.",
    description: "When a player clicks Identify, the GM receives a structured truth-vs-claim breakdown showing exactly what true facts or fabricated misinformation the player was told. Turn OFF to keep your screen clear and inspect audits on demand via GM Suite -> Last Knowledge Audit.",
    example: "Turn OFF during fast combats if you prefer checking audits manually from the GM Suite menu.",
    impact: "Last Knowledge Audit is always saved for the session even when auto-open is OFF.",
    defaultLabel: "On",
    category: "Identify & Bestiary"
  },
  idPlayerCategoryChoice: {
    label: "Interactive Player Category Recall",
    shortHint: "Lets players choose which tactical categories they recall (Weaknesses, Defenses, Special Attacks, Spells, Combat Profile, Ecology) instead of random bullets.",
    description: "Matches Pathfinder 1e's 'ask useful questions' flow: succeeding unlocks Identity + Description Snippet plus 1 category pick per +50 (+5 in 1x) over DC. Under Blind Rolls, Misinformation opens the exact same picker so there is zero metagaming tell.",
    example: "A player beating the DC by +100 chooses Weaknesses, Defenses & Immunities, and Special Attacks directly.",
    impact: "Turn OFF for 1-click Auto-Prioritized Tactical Reveal without opening the picker dialog.",
    defaultLabel: "On",
    category: "Identify & Bestiary"
  },
  idEnforceUntrainedCap: {
    label: "Enforce PF1e Untrained Knowledge Cap (DC 100)",
    shortHint: "Characters with 0 ranks in the required Knowledge skill cannot identify creatures above DC 100 (10 in 1x) unless they have Bardic Knowledge / Lore Master.",
    description: "Preserves classic Pathfinder 1e Knowledge rules so trained scholars shine while untrained characters can still identify common low-CR creatures (DC <= 100). Bardic Knowledge, Lore Master, Dilettante, and Breadth of Experience bypass this cap automatically.",
    example: "A fighter with 0 Knowledge (Religion) can recall common skeletons (DC 60) but cannot identify a CR 12 Lich (DC 270).",
    impact: "Turn OFF if you want untrained characters able to attempt high-DC monster Knowledge checks.",
    defaultLabel: "On",
    category: "Identify & Bestiary"
  },
  idLimitOneAttemptPerCreature: {
    label: "Limit to 1 Identify Attempt per Creature Species",
    shortHint: "Matches Pathfinder's no-retry rule: each character gets 1 Knowledge roll per creature species unless the GM resets the lock.",
    description: "Prevents players from clicking Identify repeatedly until they roll high. Once a character has rolled for a creature species, clicking Identify again opens the Party Creature Dossier instead. GMs can reset the retry lock anytime from the GM Knowledge Audit.",
    example: "Turn ON for strict PF1e tabletop discipline; keep OFF for relaxed playtesting.",
    impact: "GMs can always override or reset locks in one click.",
    defaultLabel: "Off",
    category: "Identify & Bestiary"
  },
  idDcPerCr: {
    label: "Identify +DC per Creature CR (D200)",
    shortHint: "How much the Monster Identification DC scales for each point of creature CR (default +10/CR matches classic PF1e 10x).",
    description: "Controls DC scaling in the formula `RarityBase + (CR x Step)`. Classic PF1e uses +10/CR (+1/CR in 1x). Raise to +12 or +15 if mid/high-level Knowledge specialists breeze past boss DCs.",
    example: "At +10/CR: CR 10 Standard = DC 200; CR 15 Rare = DC 300. At +14/CR: CR 10 Standard = DC 240; CR 15 Rare = DC 360.",
    impact: "Auto-scales by 1/10 in Classic 1x mode.",
    defaultLabel: "+10 / CR",
    category: "Identify & Bestiary"
  },
  idSnippetMaxChars: {
    label: "Description Snippet Length (Characters)",
    shortHint: "Maximum length of cleaned biography and special-ability description snippets shown on Identify cards and Dossiers.",
    description: "Trims creature biographies and special-attack descriptions cleanly at sentence boundaries while stripping Foundry @UUID links, inline rolls, and GM-only secret blocks.",
    example: "At 190 chars, players get 1–2 punchy sentences per special attack without flooding the chat log.",
    impact: "Raise toward 300 for verbose lore cards; lower to 120 for compact tactical bullets.",
    defaultLabel: "190 chars",
    category: "Identify & Bestiary"
  },
  identifySkillOverrides: {
    label: "Governing Knowledge Skill per Creature Type",
    shortHint: "Customize which Knowledge (or Lore) skill governs identification for each of the 13 PF1e creature types.",
    description: "Defaults follow official Pathfinder 1e rules (Undead -> Religion, Dragon/Construct/Magical Beast -> Arcana, Outsider -> Planes, Aberration/Ooze -> Dungeoneering, Animal/Fey/Monstrous Humanoid/Plant/Vermin -> Nature, Humanoid -> Local), and can be remapped per campaign.",
    example: "Remap Constructs to Knowledge (Engineering) or Animals to Survival if preferred for your world.",
    impact: "Takes effect immediately on the next Identify click.",
    defaultLabel: "PF1e Standard Mapping",
    category: "Identify & Bestiary"
  },
  monsterCreatorDefaultScale: {
    label: "Monster Creator Default Scale",
    shortHint: "Choose whether the Monster Creator opens in D200 10x, Classic 1x, or automatically follows D200 Core.",
    description: "Sets the initial ruleset scale when opening a blank creature in the Monster Creator. Existing creatures always detect their own scale.",
    example: "Leave on 'Auto-Match D200 Core' so the creator matches your world automatically.",
    impact: "You can still switch scale inside the Monster Creator whenever needed.",
    defaultLabel: "Auto-Match D200 Core",
    category: "Identify & Bestiary"
  }
};

export class GmToolsSettingsApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "d200-gm-tools-settings",
    window: {
      title: "D200 GM Tools — Forge & Identify Settings",
      icon: "fas fa-dragon",
      resizable: true
    },
    position: {
      width: 820,
      height: 680
    },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"]
  };

  _readState() {
    const forgeDefaults = {
      scale10x: true,
      useShortCompoundNames: true,
      allowHighPowerMods: false,
      highPowerModChance: 20,
      allowFlaws: true,
      flawChance: 15,
      allowBoons: true,
      boonChance: 15,
      materialChance: 25,
      allowCurse: true,
      allowMythic: false,
      allowArtifacts: false
    };
    let savedForge = {};
    try {
      savedForge = game.settings.get(CORE_MODULE_ID, "forgeSettings") || {};
    } catch (e) {}

    const getBool = (k, def) => {
      try { return Boolean(game.settings.get(CORE_MODULE_ID, k)); } catch (e) { return def; }
    };
    const getNum = (k, def) => {
      try {
        const v = Number(game.settings.get(CORE_MODULE_ID, k));
        return Number.isFinite(v) ? v : def;
      } catch (e) { return def; }
    };

    return {
      forge: { ...forgeDefaults, ...savedForge },
      gmCfg: getGmToolsConfig(),
      idEnforceBlind: getBool("idEnforceBlind", true),
      idAutomateMisinfo: getBool("idAutomateMisinfo", true),
      idMisinfoStep: getNum("idMisinfoStep", 5)
    };
  }

  async _prepareContext() {
    if (!game.user?.isGM) return { forbidden: true };
    return { forbidden: false, ...this._readState() };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";

    if (data.forbidden) {
      wrapper.innerHTML = `<div class="aeris-callout" style="border-left-color:var(--aeris-danger);">Only the Gamemaster can configure D200 GM Tools settings.</div>`;
      return wrapper;
    }

    const { forge, gmCfg, idEnforceBlind, idAutomateMisinfo, idMisinfoStep } = data;
    const D = GM_TOOLS_SETTING_DOCS;

    const tgl = (id, key, checked, strong = false) => SettingsHelpKit.renderSettingToggle({
      id, docKey: key, doc: D[key], checked: Boolean(checked), strong
    });
    const sld = (id, key, value, opts = {}) => SettingsHelpKit.renderSettingSlider({
      id, docKey: key, doc: D[key], value, ...opts
    });
    const sel = (id, key, value, options) => SettingsHelpKit.renderSettingSelect({
      id, docKey: key, doc: D[key], value, options
    });

    wrapper.innerHTML = `
      <div class="d200-settings-tabs">
        <button type="button" class="d200-settings-tab-btn active" data-pane="forge">Gear Forge &amp; Hoard</button>
        <button type="button" class="d200-settings-tab-btn" data-pane="identify">Identify &amp; Bestiary</button>
        <span class="d200-settings-hint">Hover any label or click <strong>?</strong> for a plain-English guide</span>
      </div>

      <div class="aeris-col-scroll" style="flex:1; display:flex; flex-direction:column; gap:10px; padding-right:4px;">
        <div class="d200-settings-pane" data-pane="forge">
          <div class="aeris-card" style="display:flex; flex-direction:column; gap:10px;">
            <div class="aeris-section-title" style="margin-bottom:2px;">Procedural Gear Forge &amp; Hoard Defaults</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
              ${tgl("gmset-scale10x", "scale10x", forge.scale10x !== false, true)}
              ${tgl("gmset-shortNames", "useShortCompoundNames", forge.useShortCompoundNames !== false)}
              ${tgl("gmset-allowHighPower", "allowHighPowerMods", forge.allowHighPowerMods === true)}
              ${tgl("gmset-allowCurse", "allowCurse", forge.allowCurse !== false)}
              ${tgl("gmset-allowFlaws", "allowFlaws", forge.allowFlaws !== false)}
              ${tgl("gmset-allowBoons", "allowBoons", forge.allowBoons !== false)}
              ${tgl("gmset-allowMythic", "allowMythic", forge.allowMythic === true)}
              ${tgl("gmset-allowArtifacts", "allowArtifacts", forge.allowArtifacts === true)}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; padding-top:8px; border-top:1px solid var(--aeris-border);">
              ${sld("gmset-highPowerChance", "highPowerModChance", forge.highPowerModChance ?? 20, { min: 1, max: 100, step: 1, unit: "%" })}
              ${sld("gmset-materialChance", "materialChance", forge.materialChance ?? 25, { min: 0, max: 100, step: 5, unit: "%" })}
              ${sld("gmset-flawChance", "flawChance", forge.flawChance ?? 15, { min: 0, max: 100, step: 5, unit: "%" })}
              ${sld("gmset-boonChance", "boonChance", forge.boonChance ?? 15, { min: 0, max: 100, step: 5, unit: "%" })}
            </div>
          </div>
        </div>

        <div class="d200-settings-pane" data-pane="identify" style="display:none;">
          <div class="aeris-card" style="display:flex; flex-direction:column; gap:10px; margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:2px;">Monster Identification, Recall &amp; Misinformation</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
              ${tgl("gmset-idEnforceBlind", "idEnforceBlind", idEnforceBlind, true)}
              ${tgl("gmset-idAutomateMisinfo", "idAutomateMisinfo", idAutomateMisinfo)}
              ${tgl("gmset-idPlayerChoice", "idPlayerCategoryChoice", gmCfg.idPlayerCategoryChoice !== false, true)}
              ${tgl("gmset-idUntrainedCap", "idEnforceUntrainedCap", gmCfg.idEnforceUntrainedCap !== false)}
              ${tgl("gmset-idOneAttempt", "idLimitOneAttemptPerCreature", Boolean(gmCfg.idLimitOneAttemptPerCreature))}
              ${tgl("gmset-autoAudit", "autoOpenAuditOnIdentify", gmCfg.autoOpenAuditOnIdentify !== false)}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; padding-top:8px; border-top:1px solid var(--aeris-border);">
              ${sld("gmset-idMisinfoStep", "idMisinfoStep", idMisinfoStep, {
                min: 1, max: 15, step: 1,
                formatDisplay: v => `${Math.round(v)} (${Math.round(v) * 10} in D200)`
              })}
              ${sld("gmset-idDcPerCr", "idDcPerCr", gmCfg.idDcPerCr ?? 10, {
                min: 5, max: 25, step: 1, prefix: "+", unit: "/CR"
              })}
              ${sld("gmset-idSnippetLen", "idSnippetMaxChars", gmCfg.idSnippetMaxChars ?? 190, {
                min: 90, max: 360, step: 10, unit: " chars"
              })}
              ${sel("gmset-monsterScale", "monsterCreatorDefaultScale", gmCfg.monsterCreatorDefaultScale || "auto", [
                { value: "auto", label: "Auto-Match D200 Core" },
                { value: "d200", label: "Always D200 10x" },
                { value: "1x", label: "Always Classic 1x" }
              ])}
            </div>
          </div>

          <div class="aeris-card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <div class="aeris-section-title" style="margin:0;">Governing Knowledge Skill per Creature Type (13 PF1e Types)</div>
              ${SettingsHelpKit.renderHelpButton("identifySkillOverrides", D.identifySkillOverrides)}
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px; font-size:0.8em;">
              ${Object.entries(CREATURE_TYPE_META).map(([typeKey, meta]) => {
                const curSk = (gmCfg.identifySkillOverrides || {})[typeKey] || meta.defaultSkill;
                return `
                  <label style="display:flex; flex-direction:column; gap:2px; padding:4px 6px; background:#11141c; border:1px solid var(--aeris-border); border-radius:4px;">
                    <span style="color:var(--aeris-text-muted); font-size:0.92em;">${meta.label}</span>
                    <select class="gmset-id-skill-ov" data-ctype="${typeKey}" style="width:100%;">
                      ${Object.entries(KNOWLEDGE_SKILL_LABELS).map(([skKey, skLbl]) => `<option value="${skKey}" ${curSk === skKey ? "selected" : ""}>${skLbl}</option>`).join("")}
                    </select>
                  </label>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding-top:8px; border-top:1px solid var(--aeris-border);">
        <button type="button" id="gmset-reset-btn" class="aeris-btn-mini" style="padding:8px 12px; color:var(--aeris-danger);">Reset Defaults</button>
        <div style="display:flex; gap:8px;">
          <button type="button" id="gmset-cancel-btn" class="aeris-btn-mini" style="padding:8px 14px;">Cancel</button>
          <button type="button" id="gmset-save-btn" class="aeris-btn-primary" style="padding:8px 20px;">Save GM Tools Settings</button>
        </div>
      </div>
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _onRender() {
    const root = this.element;
    if (!root || !game.user?.isGM) return;

    SettingsHelpKit.bindSettingsHelpKit(root, GM_TOOLS_SETTING_DOCS, {
      moduleTitle: "D200 GM Tools Setting Guide",
      customFormatters: {
        "gmset-idMisinfoStep": (v) => `${Math.round(v)} (${Math.round(v) * 10} in D200)`
      }
    });

    root.querySelector("#gmset-cancel-btn")?.addEventListener("click", () => this.close());

    root.querySelector("#gmset-reset-btn")?.addEventListener("click", async () => {
      const existingForge = game.settings.get(CORE_MODULE_ID, "forgeSettings") || {};
      await game.settings.set(CORE_MODULE_ID, "forgeSettings", {
        ...existingForge,
        scale10x: true,
        useShortCompoundNames: true,
        allowHighPowerMods: false,
        highPowerModChance: 20,
        allowFlaws: true,
        flawChance: 15,
        allowBoons: true,
        boonChance: 15,
        materialChance: 25,
        allowCurse: true,
        allowMythic: false,
        allowArtifacts: false
      });
      await game.settings.set(CORE_MODULE_ID, "gmToolsConfig", { ...DEFAULT_GM_TOOLS_CONFIG });
      await game.settings.set(CORE_MODULE_ID, "idEnforceBlind", true);
      await game.settings.set(CORE_MODULE_ID, "idAutomateMisinfo", true);
      await game.settings.set(CORE_MODULE_ID, "idMisinfoStep", 5);
      ui.notifications.info("D200 GM Tools settings reset to defaults.");
      this.render({ force: true });
    });

    root.querySelector("#gmset-save-btn")?.addEventListener("click", async () => {
      const existingForge = game.settings.get(CORE_MODULE_ID, "forgeSettings") || {};
      const nextForge = {
        ...existingForge,
        scale10x: Boolean(root.querySelector("#gmset-scale10x")?.checked),
        useShortCompoundNames: Boolean(root.querySelector("#gmset-shortNames")?.checked),
        allowHighPowerMods: Boolean(root.querySelector("#gmset-allowHighPower")?.checked),
        highPowerModChance: Math.max(1, Math.min(100, parseInt(root.querySelector("#gmset-highPowerChance")?.value, 10) || 20)),
        allowFlaws: Boolean(root.querySelector("#gmset-allowFlaws")?.checked),
        flawChance: Math.max(0, Math.min(100, parseInt(root.querySelector("#gmset-flawChance")?.value, 10) || 0)),
        allowBoons: Boolean(root.querySelector("#gmset-allowBoons")?.checked),
        boonChance: Math.max(0, Math.min(100, parseInt(root.querySelector("#gmset-boonChance")?.value, 10) || 0)),
        materialChance: Math.max(0, Math.min(100, parseInt(root.querySelector("#gmset-materialChance")?.value, 10) || 0)),
        allowCurse: Boolean(root.querySelector("#gmset-allowCurse")?.checked),
        allowMythic: Boolean(root.querySelector("#gmset-allowMythic")?.checked),
        allowArtifacts: Boolean(root.querySelector("#gmset-allowArtifacts")?.checked)
      };

      const nextIdOverrides = {};
      root.querySelectorAll(".gmset-id-skill-ov").forEach(selEl => {
        const ct = selEl.dataset.ctype;
        const val = selEl.value;
        if (ct && val && CREATURE_TYPE_META[ct] && val !== CREATURE_TYPE_META[ct].defaultSkill) {
          nextIdOverrides[ct] = val;
        }
      });

      const nextGmCfg = {
        ...DEFAULT_GM_TOOLS_CONFIG,
        autoOpenAuditOnIdentify: Boolean(root.querySelector("#gmset-autoAudit")?.checked),
        monsterCreatorDefaultScale: root.querySelector("#gmset-monsterScale")?.value || "auto",
        idPlayerCategoryChoice: Boolean(root.querySelector("#gmset-idPlayerChoice")?.checked),
        idEnforceUntrainedCap: Boolean(root.querySelector("#gmset-idUntrainedCap")?.checked),
        idLimitOneAttemptPerCreature: Boolean(root.querySelector("#gmset-idOneAttempt")?.checked),
        idDcPerCr: Math.max(5, Math.min(25, parseInt(root.querySelector("#gmset-idDcPerCr")?.value, 10) || 10)),
        idSnippetMaxChars: Math.max(90, Math.min(360, parseInt(root.querySelector("#gmset-idSnippetLen")?.value, 10) || 190)),
        identifySkillOverrides: nextIdOverrides
      };

      await game.settings.set(CORE_MODULE_ID, "forgeSettings", nextForge);
      await game.settings.set(CORE_MODULE_ID, "gmToolsConfig", nextGmCfg);
      await game.settings.set(CORE_MODULE_ID, "idEnforceBlind", Boolean(root.querySelector("#gmset-idEnforceBlind")?.checked));
      await game.settings.set(CORE_MODULE_ID, "idAutomateMisinfo", Boolean(root.querySelector("#gmset-idAutomateMisinfo")?.checked));
      await game.settings.set(CORE_MODULE_ID, "idMisinfoStep", Math.max(1, Math.min(15, parseInt(root.querySelector("#gmset-idMisinfoStep")?.value, 10) || 5)));

      ui.notifications.info("Saved D200 GM Tools settings.");
      await this.close();
    });
  }
}

export function openGmToolsSettingsDialog() {
  if (!game.user?.isGM) {
    ui.notifications?.warn?.("Only the Gamemaster can configure D200 GM Tools settings.");
    return null;
  }
  const app = new GmToolsSettingsApp();
  app.render({ force: true });
  return app;
}
