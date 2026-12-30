/**
 * @file scripts/core-control-center.mjs
 * Unified Self-Documenting GM Control Center for D200 Core (`pf1-altsheet-reworked`).
 * Uses `SettingsHelpKit` for hover summaries, click-to-open `?` plain-English guides,
 * live-readout sliders, and tabbed organization across:
 *   1. 10x Granularity Engine
 *   2. Combat Modifiers, % DR & Glancing Blows
 *   3. Floating HUD Visibility
 */

import { SettingsHelpKit } from "./settings-help-kit.mjs";

const MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2 } = foundry.applications.api;

function getSettingSafe(key, fallback) {
  try {
    const val = game.settings.get(MODULE_ID, key);
    return val !== undefined ? val : fallback;
  } catch (_err) {
    return fallback;
  }
}

async function setSettingSafe(key, value) {
  try {
    if (game.settings.settings.has(`${MODULE_ID}.${key}`)) {
      await game.settings.set(MODULE_ID, key, value);
    }
  } catch (err) {
    console.warn(`[${MODULE_ID}] Could not save core setting ${key}:`, err);
  }
}

export const CORE_SETTING_DOCS = {
  // ── Tab 1: 10x Granularity Engine ──
  enable10xGranularity: {
    label: "Enable 10x Granularity Engine (d200 Mode)",
    category: "10x Granularity Engine",
    defaultLabel: "On",
    shortHint: "Scales d20 rolls to 1d200, damage/HP dice by 10x (1d8 -> 1d80), and modifiers/DCs to the granular 10x scale.",
    description: "Master switch for the D200 ruleset. When enabled, standard Pathfinder 1e rolls run on 1d200 with 10x dice faces, scaled saves, BAB, AC, DCs, crit threat ranges (20 -> 191-200), and granular single-point integer modifiers. Turning this OFF runs classic 1x Pathfinder while keeping all companion tools working.",
    example: "With 10x ON, a longsword deals 1d80 damage, a +1 bonus is +10, and crafted items can land at granular values like +12 or DR 17.",
    impact: "Toggle OFF only if you want standard 1x d20 Pathfinder alongside the D200 companion modules.",
    related: ["Enable Fractional Progression", "Scale Small Buffs & Debuffs (<10)"]
  },
  enableFractionalProgression: {
    label: "Enable Fractional Multiclass Progression",
    category: "10x Granularity Engine",
    defaultLabel: "On",
    shortHint: "Uses smooth fractional BAB and save stacking across multiclassed characters instead of losing fractions.",
    description: "Applies Pathfinder Unchained fractional Base Attack Bonus and Save progression so multiclass characters don't lose partial BAB/Save progress when combining 3/4 or 1/2 BAB classes.",
    example: "Two levels of Rogue (+1.5 BAB) + one level of Cleric (+0.75 BAB) combines smoothly to +2.25 (+22 in D200) instead of dropping to +1.",
    impact: "Turn OFF for strict Core Rulebook multiclass rounding.",
    related: ["Enable 10x Granularity Engine (d200 Mode)"]
  },
  scaleSmallBuffs: {
    label: "Scale Small Buffs & Debuffs (<10)",
    category: "10x Granularity Engine",
    defaultLabel: "On",
    shortHint: "Automatically scales classic 1x buff/condition modifiers under 10 by 10x without double-scaling already-10x values.",
    description: "Protects standard PF1e compendium buffs, spells, and conditions (which store classic values like +2 or -4) by multiplying flat modifiers smaller than 10 by 10x, while leaving granular D200 values (>=10) untouched.",
    example: "Bull's Strength (+4 STR) scales cleanly to +40 STR, while a crafted +13 bonus stays +13.",
    impact: "Keep ON when using official PF1e compendium spells and buffs in D200 mode.",
    related: ["Enable 10x Granularity Engine (d200 Mode)"]
  },

  // ── Tab 2: Combat Modifiers, % DR & Glancing Blows ──
  enableDamageConversion: {
    label: "Enable D200 Combat Modifiers Engine",
    category: "Combat Modifiers",
    defaultLabel: "On",
    shortHint: "Enables % Damage Increase, Damage Conversion, Gain Extra %, % DR, Penetration, Smooth Fortification, and % Leech.",
    description: "Master switch for the unified D200 Combat Modifiers pipeline (configured on any item, buff, feat, or spell's Changes tab and displayed on Attributes, Combat, and Spells tabs plus chat cards).",
    example: "Allows items like a Flaming Greatsword that converts 25% of Physical damage into Fire or armor granting 15% Physical DR.",
    impact: "Turn OFF to revert to purely vanilla PF1e damage resolution.",
    related: ["Gain Extra % Calculation Base", "% Damage Reduction Max Cap"]
  },
  damageConversionExtraBase: {
    label: "Gain Extra % Calculation Base",
    category: "Combat Modifiers",
    defaultLabel: "Pre-Conversion Original Damage",
    shortHint: "Choose whether 'Gain X% as Extra Damage' calculates off pre-conversion base damage or post-conversion remaining damage.",
    description: "Controls how 'Gain Extra %' interacts with 'Convert %'. Pre-Conversion (Path of Exile style) calculates extra elemental damage from the original physical hit before conversion reduces it. Post-Conversion calculates only from what remains after conversion.",
    example: "On a 100 Physical hit with 50% Phys->Fire conversion and +10% Phys as Extra Cold: Pre-Conversion adds +10 Cold; Post-Conversion adds +5 Cold.",
    impact: "Pre-Conversion rewards conversion builds; Post-Conversion keeps hybrid damage lower.",
    related: ["Enable D200 Combat Modifiers Engine"]
  },
  pctDrMaxCap: {
    label: "% Damage Reduction Max Cap",
    category: "Combat Modifiers",
    defaultLabel: "50%",
    shortHint: "Maximum total % DR a character can stack per damage type (applied AFTER Flat DR/ER, min 1 damage unless 100%).",
    description: "Caps how much percentage damage reduction a creature can accumulate against any single damage type. % DR always runs after Flat DR and Energy Resistance, and leaves at least 1 damage unless the cap reaches 100%.",
    example: "At 50% cap, stacking 30% + 25% + 15% Physical % DR stops at 50%.",
    impact: "Keep around 40–60% so % DR stays rare and impactful without making characters unkillable.",
    related: ["% Damage Reduction Stacking Mode"]
  },
  pctDrStackingMode: {
    label: "% Damage Reduction Stacking Mode",
    category: "Combat Modifiers",
    defaultLabel: "Additive (Up to Cap)",
    shortHint: "Choose whether multiple % DR sources add together directly or stack multiplicatively with diminishing returns.",
    description: "Additive simply sums all active % DR bonuses up to the cap (20% + 15% = 35%). Multiplicative applies each source sequentially (1 - 0.80 * 0.85 = 32%) for softer scaling.",
    example: "Two 25% sources equal 50% under Additive, or 43.75% under Multiplicative.",
    impact: "Additive is simpler to read on sheets; Multiplicative prevents hitting the cap too easily.",
    related: ["% Damage Reduction Max Cap"]
  },
  fortificationMaxCap: {
    label: "Smooth Fortification Max Cap",
    category: "Combat Modifiers",
    defaultLabel: "100%",
    shortHint: "Maximum percentage of bonus critical hit damage that Smooth Fortification can reduce.",
    description: "Instead of Pathfinder's binary coin-flip critical negation, Smooth Fortification reduces ONLY the bonus critical damage smoothly by its percentage (base weapon damage still lands).",
    example: "On a 100 base + 200 crit bonus hit (300 total), 50% Smooth Fortification cuts the bonus crit damage in half to 100 (200 total).",
    impact: "Keep at 100% if full crit-immunity constructs/undead should still exist; lower to 75% so crits always add some bonus.",
    related: ["Enable D200 Combat Modifiers Engine"]
  },
  enableGlancingBlows: {
    label: "Enable Glancing Blows (Near-Miss Grazing Hits)",
    category: "Combat Modifiers",
    defaultLabel: "On",
    shortHint: "Attacks that miss AC within the Glancing Margin (and aren't fumbles) offer a partial-damage Glancing Blow option on chat cards.",
    description: "Takes advantage of d200 granularity by turning narrow misses just under target AC into reduced-damage Glancing Blows (no critical bonus or rider effects).",
    example: "Against AC 180 with a 15-point margin, rolling 165–179 offers a 1-click Glancing Blow button for 50% damage.",
    impact: "Turn OFF for classic binary hit/miss Pathfinder combat.",
    related: ["Glancing Blow Margin (d200)", "Glancing Blow Damage %"]
  },
  glancingBlowMargin: {
    label: "Glancing Blow Margin (d200)",
    category: "Combat Modifiers",
    defaultLabel: "15 points below AC",
    shortHint: "How many points below target AC on a d200 roll still counts as a Glancing Blow (auto-scales /10 in 1x mode).",
    description: "Defines the near-miss window below target AC that triggers Glancing Blows. Natural fumbles never qualify as Glancing Blows.",
    example: "At 15 against AC 200, attack rolls from 185 to 199 trigger a Glancing Blow.",
    impact: "Widen to 20–25 for grittier attrition; narrow to 10 for rare grazing hits.",
    related: ["Enable Glancing Blows (Near-Miss Grazing Hits)", "Glancing Blow Damage %"]
  },
  glancingBlowDamagePct: {
    label: "Glancing Blow Damage %",
    category: "Combat Modifiers",
    defaultLabel: "50%",
    shortHint: "Percentage of normal hit damage dealt by a Glancing Blow (crits and special riders do not apply).",
    description: "Scales the damage applied when using the Glancing Blow button on an attack chat card.",
    example: "At 50%, a normal 80-damage hit deals 40 damage as a Glancing Blow.",
    impact: "Lower to 25–35% for light chip damage; raise to 50–60% for weighty grazes.",
    related: ["Enable Glancing Blows (Near-Miss Grazing Hits)", "Glancing Blow Margin (d200)"]
  },
  autoApplyLeechOnDamage: {
    label: "Auto-Apply Life Leech & Temp HP on Damage",
    category: "Combat Modifiers",
    defaultLabel: "Off",
    shortHint: "Automatically heal or grant Temp HP to the attacker when applying damage (when OFF, click the Leech button on chat cards).",
    description: "Decides whether % Life Leech and % Temp HP on Hit trigger automatically as soon as damage is applied, or wait for the player/GM to click the 1-click Leech button on the D200 chat resolution card.",
    example: "With this ON, applying 100 damage from an 8% Leech weapon immediately heals the attacker by 8 HP.",
    impact: "Keep OFF if you prefer explicit confirmation before healing attackers (e.g., against undead/constructs).",
    related: ["Enable D200 Combat Modifiers Engine"]
  },
  damageConversionPostIncomingNotice: {
    label: "Post Incoming Mitigation Chat Breakdown",
    category: "Combat Modifiers",
    defaultLabel: "On",
    shortHint: "Posts a concise chat summary whenever Incoming Conversion, Flat DR/Penetration, % DR, or Smooth Fortification alters damage taken.",
    description: "Keeps combat math transparent at the table by posting a compact breakdown card showing original damage, incoming conversion, Flat DR/ER, Penetration, % DR, and final HP lost.",
    example: "Shows: '80 Fire -> 20 Cold (Taken Conv) -> Flat ER 30 -> 15% DR -> 43 HP taken'.",
    impact: "Turn OFF if you want quieter chat logs while still applying all mitigation math.",
    related: ["Enable D200 Combat Modifiers Engine"]
  },

  // ── Tab 3: HUD Visibility ──
  hudVisibility: {
    label: "Floating HUD Button Visibility",
    category: "HUD & Interface",
    defaultLabel: "Per-Button Default",
    shortHint: "Choose whether each button on the floating D200 HUD is visible to Everyone, GM Only, or Disabled.",
    description: "Controls who can see each registered companion module button on the bottom floating D200 HUD dock. Players never see GM-only tools even if set to Everyone.",
    example: "Set Merchant Shops to 'GM Only' while the party is deep in a dungeon, then switch back to 'Everyone' when they return to town.",
    impact: "Hide unused buttons to keep the HUD dock minimal and uncluttered."
  }
};

export class D200CoreControlCenterApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "d200-core-control-center",
    window: {
      title: "D200 Core — Rules & Combat Modifiers Control Center",
      resizable: true
    },
    position: {
      width: 780,
      height: 680
    },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"]
  };

  async _prepareContext() {
    if (!game.user?.isGM) return { forbidden: true };

    // Collect all registered HUD visibility settings dynamically
    const hudSettings = [];
    for (const [fullKey, meta] of (game.settings?.settings?.entries?.() || [])) {
      if (!fullKey.startsWith(`${MODULE_ID}.hudVisibility_`)) continue;
      const key = fullKey.slice(MODULE_ID.length + 1);
      hudSettings.push({
        key,
        name: String(meta.name || key).replace(/^HUD:\s*/i, ""),
        hint: meta.hint || "",
        value: getSettingSafe(key, meta.default || "all")
      });
    }
    hudSettings.sort((a, b) => a.name.localeCompare(b.name));

    return {
      forbidden: false,
      enable10xGranularity: getSettingSafe("enable10xGranularity", true) !== false,
      enableFractionalProgression: getSettingSafe("enableFractionalProgression", true) !== false,
      scaleSmallBuffs: getSettingSafe("scaleSmallBuffs", true) !== false,
      enableDamageConversion: getSettingSafe("enableDamageConversion", true) !== false,
      damageConversionExtraBase: getSettingSafe("damageConversionExtraBase", "pre"),
      pctDrMaxCap: Number(getSettingSafe("pctDrMaxCap", 50)),
      pctDrStackingMode: getSettingSafe("pctDrStackingMode", "additive"),
      fortificationMaxCap: Number(getSettingSafe("fortificationMaxCap", 100)),
      enableGlancingBlows: getSettingSafe("enableGlancingBlows", true) !== false,
      glancingBlowMargin: Number(getSettingSafe("glancingBlowMargin", 15)),
      glancingBlowDamagePct: Number(getSettingSafe("glancingBlowDamagePct", 50)),
      autoApplyLeechOnDamage: Boolean(getSettingSafe("autoApplyLeechOnDamage", false)),
      damageConversionPostIncomingNotice: getSettingSafe("damageConversionPostIncomingNotice", true) !== false,
      hudSettings
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    if (data.forbidden) {
      wrapper.innerHTML = `<div class="aeris-callout" style="border-left-color:var(--aeris-danger);">Only the Gamemaster can configure D200 Core settings.</div>`;
      return wrapper;
    }

    const D = CORE_SETTING_DOCS;
    const toggle = (id, key, checked, strong = false) =>
      SettingsHelpKit.renderSettingToggle({ id, docKey: key, doc: D[key], checked, strong });
    const slider = (id, key, value, opts = {}) =>
      SettingsHelpKit.renderSettingSlider({ id, docKey: key, doc: D[key], value, ...opts });
    const sel = (id, key, value, options) =>
      SettingsHelpKit.renderSettingSelect({ id, docKey: key, doc: D[key], value, options });

    wrapper.innerHTML = `
      <form class="aeris-dialog-form" style="display:flex; flex-direction:column; height:100%;">
        <div class="d200-settings-tabs" role="tablist">
          <button type="button" class="d200-settings-tab-btn active" data-pane="engine">10x Granularity Engine</button>
          <button type="button" class="d200-settings-tab-btn" data-pane="combat">Combat Modifiers &amp; % DR</button>
          <button type="button" class="d200-settings-tab-btn" data-pane="hud">Floating HUD (${data.hudSettings.length})</button>
        </div>

        <div style="flex:1; overflow-y:auto; padding-right:4px;">
          <!-- TAB 1: 10x GRANULARITY ENGINE -->
          <div class="d200-settings-pane" data-pane="engine">
            <div class="aeris-card">
              <div class="aeris-section-title" style="margin-bottom:8px;">Core Ruleset Scale &amp; Progression</div>
              <div style="display:flex; flex-direction:column; gap:8px;">
                ${toggle("core-en-10x", "enable10xGranularity", data.enable10xGranularity, true)}
                ${toggle("core-en-frac", "enableFractionalProgression", data.enableFractionalProgression)}
                ${toggle("core-scale-small", "scaleSmallBuffs", data.scaleSmallBuffs)}
              </div>
              <div class="aeris-callout" style="margin-top:10px; font-size:0.84em;">
                Hover or click <strong>?</strong> beside any option for a plain-English explanation and example. Per-item 10x overrides and custom Fumble Ranges are located on each Item Sheet's <strong>Advanced</strong> tab.
              </div>
            </div>
          </div>

          <!-- TAB 2: COMBAT MODIFIERS, % DR & GLANCING BLOWS -->
          <div class="d200-settings-pane" data-pane="combat" style="display:none;">
            <div class="aeris-card" style="margin-bottom:10px;">
              <div class="aeris-section-title" style="margin-bottom:8px;">Damage Conversion, % DR &amp; Smooth Fortification</div>
              <div style="margin-bottom:10px;">
                ${toggle("core-en-dc", "enableDamageConversion", data.enableDamageConversion, true)}
              </div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
                ${sel("core-extra-base", "damageConversionExtraBase", data.damageConversionExtraBase, [
                  { value: "pre", label: "Pre-Conversion Original Damage" },
                  { value: "post", label: "Post-Conversion Remaining Damage" }
                ])}
                ${sel("core-dr-stack", "pctDrStackingMode", data.pctDrStackingMode, [
                  { value: "additive", label: "Additive (Sum Up to Cap)" },
                  { value: "multiplicative", label: "Multiplicative (Diminishing Returns)" }
                ])}
              </div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
                ${slider("core-dr-cap", "pctDrMaxCap", data.pctDrMaxCap, {
                  min: 10, max: 100, step: 5, unit: "%",
                  subText: "Runs AFTER Flat DR/ER; min 1 damage unless 100%."
                })}
                ${slider("core-fort-cap", "fortificationMaxCap", data.fortificationMaxCap, {
                  min: 10, max: 100, step: 5, unit: "%",
                  subText: "Max reduction to bonus critical hit damage."
                })}
              </div>
            </div>

            <div class="aeris-card" style="margin-bottom:10px;">
              <div class="aeris-section-title" style="margin-bottom:8px;">Glancing Blows (Near-Miss Grazing Hits)</div>
              <div style="margin-bottom:10px;">
                ${toggle("core-en-glance", "enableGlancingBlows", data.enableGlancingBlows, true)}
              </div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
                ${slider("core-glance-margin", "glancingBlowMargin", data.glancingBlowMargin, {
                  min: 5, max: 50, step: 1, unit: " below AC",
                  subText: "Auto-scales to 1/10 in classic 1x mode."
                })}
                ${slider("core-glance-dmg", "glancingBlowDamagePct", data.glancingBlowDamagePct, {
                  min: 10, max: 90, step: 5, unit: "%",
                  subText: "Percentage of normal hit damage (no crits/riders)."
                })}
              </div>
            </div>

            <div class="aeris-card">
              <div class="aeris-section-title" style="margin-bottom:8px;">Leech &amp; Chat Reporting</div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                ${toggle("core-auto-leech", "autoApplyLeechOnDamage", data.autoApplyLeechOnDamage)}
                ${toggle("core-in-notice", "damageConversionPostIncomingNotice", data.damageConversionPostIncomingNotice)}
              </div>
            </div>
          </div>

          <!-- TAB 3: FLOATING HUD VISIBILITY -->
          <div class="d200-settings-pane" data-pane="hud" style="display:none;">
            <div class="aeris-card">
              <div class="d200-set-head" style="margin-bottom:8px;">
                <div class="aeris-section-title" style="margin:0;">Floating HUD Dock Button Visibility</div>
                ${SettingsHelpKit.renderHelpButton("hudVisibility", D.hudVisibility)}
              </div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
                ${data.hudSettings.map(hs => `
                  <div class="d200-set-field">
                    <label class="d200-set-label" title="${hs.hint}">${hs.name}</label>
                    <select class="core-hud-vis-sel" data-key="${hs.key}">
                      <option value="all" ${hs.value === "all" ? "selected" : ""}>Visible to Everyone</option>
                      <option value="gm" ${hs.value === "gm" ? "selected" : ""}>GM Only</option>
                      <option value="disabled" ${hs.value === "disabled" ? "selected" : ""}>Disabled (Hidden)</option>
                    </select>
                  </div>
                `).join("") || '<div class="aeris-empty-state">No companion HUD buttons registered yet.</div>'}
              </div>
            </div>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:8px; padding-top:10px; border-top:1px solid var(--aeris-border); margin-top:8px;">
          <button type="button" id="core-cc-close-btn" class="aeris-btn-mini" style="padding:7px 14px;">Close</button>
          <button type="button" id="core-cc-save-btn" class="aeris-btn-primary" style="padding:7px 18px;">Save D200 Core Settings</button>
        </div>
      </form>
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _onRender() {
    const el = this.element;
    if (!el) return;

    SettingsHelpKit.bindSettingsHelpKit(el, CORE_SETTING_DOCS, {
      moduleTitle: "D200 Core Setting Guide",
      customFormatters: {
        "core-glance-margin": (v) => ({
          display: `${Math.round(v)} pts below AC`,
          subHtml: `Near-miss window: AC - ${Math.round(v)} to AC - 1 (${Math.max(1, Math.round(v / 10))} in 1x mode).`
        })
      }
    });

    el.querySelector("#core-cc-close-btn")?.addEventListener("click", () => this.close());
    el.querySelector("#core-cc-save-btn")?.addEventListener("click", async () => {
      const checked = (s) => Boolean(el.querySelector(s)?.checked);
      const numInt = (s, def) => {
        const v = parseInt(el.querySelector(s)?.value, 10);
        return Number.isFinite(v) ? v : def;
      };

      await setSettingSafe("enable10xGranularity", checked("#core-en-10x"));
      await setSettingSafe("enableFractionalProgression", checked("#core-en-frac"));
      await setSettingSafe("scaleSmallBuffs", checked("#core-scale-small"));
      await setSettingSafe("enableDamageConversion", checked("#core-en-dc"));
      await setSettingSafe("damageConversionExtraBase", el.querySelector("#core-extra-base")?.value || "pre");
      await setSettingSafe("pctDrMaxCap", Math.max(10, Math.min(100, numInt("#core-dr-cap", 50))));
      await setSettingSafe("pctDrStackingMode", el.querySelector("#core-dr-stack")?.value || "additive");
      await setSettingSafe("fortificationMaxCap", Math.max(10, Math.min(100, numInt("#core-fort-cap", 100))));
      await setSettingSafe("enableGlancingBlows", checked("#core-en-glance"));
      await setSettingSafe("glancingBlowMargin", Math.max(5, Math.min(50, numInt("#core-glance-margin", 15))));
      await setSettingSafe("glancingBlowDamagePct", Math.max(10, Math.min(90, numInt("#core-glance-dmg", 50))));
      await setSettingSafe("autoApplyLeechOnDamage", checked("#core-auto-leech"));
      await setSettingSafe("damageConversionPostIncomingNotice", checked("#core-in-notice"));

      for (const selEl of el.querySelectorAll(".core-hud-vis-sel")) {
        const key = selEl.dataset.key;
        if (key) await setSettingSafe(key, selEl.value);
      }

      ui.notifications.info("Saved D200 Core settings.");
      this.close();
    });
  }
}

export function openCoreControlCenter() {
  if (!game.user?.isGM) return ui.notifications.warn("Only the Gamemaster can configure D200 Core settings.");
  new D200CoreControlCenterApp().render({ force: true });
}
