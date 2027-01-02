/**
 * @file modules/pf1-vital-anatomy/scripts/vitals-help-kit.mjs
 * Standalone-safe Self-Documenting Settings UI Kit & Plain-English Docs for Vitals.
 * Delegates to D200 Core's shared `globalThis.D200Core.SettingsHelpKit` when present,
 * and falls back cleanly to an identical built-in implementation when running standalone.
 */

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getCoreKit() {
  return globalThis.D200Core?.SettingsHelpKit || globalThis.game?.d200Core?.SettingsHelpKit || null;
}

// ── Standalone Fallback Implementation (identical markup & behavior to D200 Core) ──

function fallbackQuestionIcon(size = 13) {
  return `<svg class="d200-svg-icon d200-help-svg" viewBox="0 0 16 16" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.4"/><path d="M6.2 6.1a1.9 1.9 0 0 1 3.6.7c0 1.3-1.8 1.6-1.8 2.8"/><path d="M8 12h.01"/></svg>`;
}

function fallbackRenderHelpButton(docKey, doc) {
  if (!doc) return "";
  const tip = doc.shortHint
    ? `${doc.shortHint} (Click ? for full explanation & example)`
    : "Click for full explanation & example";
  return `<button type="button" class="d200-help-btn" data-help-key="${escHtml(docKey)}" title="${escHtml(tip)}" aria-label="Explain ${escHtml(doc.label || docKey)}">${fallbackQuestionIcon(13)}</button>`;
}

function fallbackRenderSettingToggle({ id, docKey, doc, checked = false, strong = false, extraClass = "" }) {
  const label = doc?.label || docKey || id;
  const tip = doc?.shortHint || "";
  return `
    <div class="d200-set-toggle-row ${extraClass}">
      <label class="d200-set-toggle-label" title="${escHtml(tip)}">
        <input type="checkbox" id="${escHtml(id)}" ${checked ? "checked" : ""}>
        <span>${strong ? `<strong>${escHtml(label)}</strong>` : escHtml(label)}</span>
      </label>
      ${fallbackRenderHelpButton(docKey, doc)}
    </div>
  `;
}

function fallbackRenderSettingSlider({
  id, docKey, doc, value, min = 0, max = 100, step = 1,
  unit = "", prefix = "", decimals = 0, formatDisplay = null, subText = ""
}) {
  const label = doc?.label || docKey || id;
  const tip = doc?.shortHint || "";
  const numVal = Number.isFinite(Number(value)) ? Number(value) : Number(min);
  const display = typeof formatDisplay === "function"
    ? formatDisplay(numVal)
    : `${prefix}${decimals > 0 ? numVal.toFixed(decimals) : Math.round(numVal)}${unit}`;

  return `
    <div class="d200-set-field d200-set-slider-field" data-slider-id="${escHtml(id)}" data-unit="${escHtml(unit)}" data-prefix="${escHtml(prefix)}" data-decimals="${decimals}">
      <div class="d200-set-head">
        <label class="d200-set-label" for="${escHtml(id)}" title="${escHtml(tip)}">${escHtml(label)}</label>
        <span class="d200-set-head-right">
          <output class="d200-slider-readout" data-for="${escHtml(id)}">${escHtml(display)}</output>
          ${fallbackRenderHelpButton(docKey, doc)}
        </span>
      </div>
      <input type="range" class="d200-range-input" id="${escHtml(id)}" value="${numVal}" min="${min}" max="${max}" step="${step}">
      ${subText ? `<div class="d200-set-sub" data-sub-for="${escHtml(id)}">${subText}</div>` : ""}
    </div>
  `;
}

function fallbackRenderSettingNumber({ id, docKey, doc, value, min = undefined, max = undefined, step = 1, subText = "" }) {
  const label = doc?.label || docKey || id;
  const tip = doc?.shortHint || "";
  const minAttr = min !== undefined ? ` min="${min}"` : "";
  const maxAttr = max !== undefined ? ` max="${max}"` : "";
  const stepAttr = step !== undefined ? ` step="${step}"` : "";
  return `
    <div class="d200-set-field">
      <div class="d200-set-head">
        <label class="d200-set-label" for="${escHtml(id)}" title="${escHtml(tip)}">${escHtml(label)}</label>
        ${fallbackRenderHelpButton(docKey, doc)}
      </div>
      <input type="number" id="${escHtml(id)}" value="${value}"${minAttr}${maxAttr}${stepAttr}>
      ${subText ? `<div class="d200-set-sub">${subText}</div>` : ""}
    </div>
  `;
}

function fallbackRenderSettingSelect({ id, docKey, doc, value, options = [], subText = "" }) {
  const label = doc?.label || docKey || id;
  const tip = doc?.shortHint || "";
  const optsHtml = options.map(opt => `
    <option value="${escHtml(opt.value)}" ${String(opt.value) === String(value) ? "selected" : ""}>${escHtml(opt.label)}</option>
  `).join("");
  return `
    <div class="d200-set-field">
      <div class="d200-set-head">
        <label class="d200-set-label" for="${escHtml(id)}" title="${escHtml(tip)}">${escHtml(label)}</label>
        ${fallbackRenderHelpButton(docKey, doc)}
      </div>
      <select id="${escHtml(id)}">${optsHtml}</select>
      ${subText ? `<div class="d200-set-sub">${subText}</div>` : ""}
    </div>
  `;
}

function fallbackOpenSettingGuideDialog(doc, { moduleTitle = "Vitals Setting Guide" } = {}) {
  if (!doc) return;
  const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
  if (!DialogV2) return;
  const impact = doc.impact
    ? `<div class="d200-guide-box"><strong>Tuning Guide:</strong> ${escHtml(doc.impact)}</div>`
    : "";
  const example = doc.example
    ? `<div class="d200-guide-box d200-guide-example"><strong>Example:</strong> ${escHtml(doc.example)}</div>`
    : "";

  new DialogV2({
    window: { title: `${moduleTitle} — ${doc.label}`, resizable: true },
    position: { width: 470, height: "auto" },
    classes: ["va-gm-app", "d200-guide-dialog"],
    content: `
      <div class="d200-guide-body">
        <div class="d200-guide-summary">${escHtml(doc.shortHint || "")}</div>
        ${doc.description ? `<p class="d200-guide-desc">${escHtml(doc.description)}</p>` : ""}
        ${example}
        ${impact}
        <div class="d200-guide-meta">
          <strong>Default:</strong> <code>${escHtml(doc.defaultLabel ?? "On")}</code>
          ${doc.category ? ` · <strong>Section:</strong> ${escHtml(doc.category)}` : ""}
        </div>
      </div>
    `,
    buttons: [{ action: "close", label: "Got It", default: true }]
  }).render({ force: true });
}

function fallbackBindSettingsHelpKit(rootEl, docsRegistry = {}, {
  moduleTitle = "Vitals Setting Guide",
  customFormatters = {}
} = {}) {
  if (!rootEl) return;

  rootEl.querySelectorAll(".d200-help-btn").forEach(btn => {
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const key = btn.dataset.helpKey;
      const doc = docsRegistry?.[key];
      if (doc) fallbackOpenSettingGuideDialog(doc, { moduleTitle });
    });
  });

  rootEl.querySelectorAll(".d200-range-input").forEach(inp => {
    const field = inp.closest(".d200-set-slider-field");
    const outEl = rootEl.querySelector(`.d200-slider-readout[data-for="${CSS.escape(inp.id)}"]`);
    const subEl = rootEl.querySelector(`.d200-set-sub[data-sub-for="${CSS.escape(inp.id)}"]`);
    const unit = field?.dataset.unit || "";
    const prefix = field?.dataset.prefix || "";
    const decimals = parseInt(field?.dataset.decimals || "0", 10) || 0;

    const updateReadout = () => {
      const val = parseFloat(inp.value);
      const custom = customFormatters[inp.id];
      if (typeof custom === "function") {
        const res = custom(val);
        if (typeof res === "string") {
          if (outEl) outEl.textContent = res;
        } else if (res && typeof res === "object") {
          if (outEl && res.display !== undefined) outEl.textContent = res.display;
          if (subEl && res.subHtml !== undefined) subEl.innerHTML = res.subHtml;
        }
        return;
      }
      if (outEl) {
        outEl.textContent = `${prefix}${decimals > 0 ? val.toFixed(decimals) : Math.round(val)}${unit}`;
      }
    };

    inp.addEventListener("input", updateReadout);
    updateReadout();
  });
}

export const VitalsHelpKit = {
  getHelpQuestionIcon: (size) => (getCoreKit()?.getHelpQuestionIcon || fallbackQuestionIcon)(size),
  renderHelpButton: (docKey, doc) => (getCoreKit()?.renderHelpButton || fallbackRenderHelpButton)(docKey, doc),
  renderSettingToggle: (opts) => (getCoreKit()?.renderSettingToggle || fallbackRenderSettingToggle)(opts),
  renderSettingSlider: (opts) => (getCoreKit()?.renderSettingSlider || fallbackRenderSettingSlider)(opts),
  renderSettingNumber: (opts) => (getCoreKit()?.renderSettingNumber || fallbackRenderSettingNumber)(opts),
  renderSettingSelect: (opts) => (getCoreKit()?.renderSettingSelect || fallbackRenderSettingSelect)(opts),
  openSettingGuideDialog: (doc, opts) => (getCoreKit()?.openSettingGuideDialog || fallbackOpenSettingGuideDialog)(doc, opts),
  bindSettingsHelpKit: (rootEl, docs, opts) => (getCoreKit()?.bindSettingsHelpKit || fallbackBindSettingsHelpKit)(rootEl, docs, opts)
};

// ── Plain-English Setting Documentation Registry for Vitals ──

export const VITALS_SETTING_DOCS = {
  // Tab 1: Rules & Styles
  enabled: {
    label: "Enable Vitals System",
    shortHint: "Master switch for localized body-region HP, called shots, trauma saves, and sheet panels.",
    description: "Turns the entire Vitals engine ON or OFF across the world. When OFF, actors fall back completely to standard Pathfinder single-pool HP with no limb tracking or panel injection.",
    example: "Temporarily toggle OFF if you want to test vanilla PF1e behavior without disabling the module.",
    impact: "Does not delete stored limb HP flags; re-enabling restores all regions.",
    defaultLabel: "On",
    category: "Rules & Styles"
  },
  enablePaperDoll: {
    label: "Show Vitals Panel on Character Sheets",
    shortHint: "Displays the interactive body silhouette, region health bars, and worn gear slots on actor sheets.",
    description: "Controls whether the visual Vitals panel (either Docked Left Sidebar or Expanded Summary mode) mounts on actor sheets.",
    example: "Keep ON for visual limb management and drag-and-drop equipment slots.",
    impact: "Turn OFF only if you want headless limb tracking via API/chat without the sheet UI.",
    defaultLabel: "On",
    category: "Rules & Styles"
  },
  hideEquippedFromInventory: {
    label: "Move Equipped Gear Out of Native Inventory List",
    shortHint: "Moves worn armor, weapons, and slotted magic items out of the standard inventory rows into the Vitals gear slots.",
    description: "Keeps your Inventory tab clutter-free by moving actively equipped gear into the Vitals panel slots while keeping all PF1e bonuses, weight, and actions 100% active. Unequipped items stay in Inventory with a 1-click Quick Equip button.",
    example: "Turn OFF if your players prefer seeing equipped gear duplicated inside both the Vitals slots and the standard Inventory list.",
    impact: "Items are never deleted—they only hide from the standard list while equipped.",
    defaultLabel: "On",
    category: "Rules & Styles"
  },
  enableOnNpcs: {
    label: "Enable on NPC / Monster Sheets",
    shortHint: "Tracks body regions and allows called shots against NPCs and monsters (except immune creature types).",
    description: "Enables localized region health pools and Vitals panels on NPC sheets, letting players make called shots to cripple enemy arms, legs, wings, or heads. Oozes, swarms, incorporeal creatures, etc. are still skipped by your Immunities tab.",
    example: "Turn OFF if you want localized Vitals strictly for Player Characters only.",
    impact: "Recommended ON for tactical called-shot combat against bosses and humanoids.",
    defaultLabel: "On",
    category: "Rules & Styles"
  },
  defaultLayoutMode: {
    label: "Default Sheet Layout Mode",
    shortHint: "Choose whether sheets open with the Docked Left Sidebar or the Expanded Full-Screen Summary view.",
    description: "Sets the world default layout for Vitals. Players can still switch their personal preference anytime using the layout toggle button in the Vitals header.",
    example: "Docked Sidebar keeps the native Summary tab untouched; Expanded replaces Summary with a unified full-width Vitals dashboard.",
    impact: "Zero tab-shift when switching between Summary, Combat, Inventory, etc.",
    defaultLabel: "Docked Left Vitals Sidebar",
    category: "Rules & Styles"
  },
  defaultColorMode: {
    label: "Default Color Mode",
    shortHint: "Sets Dark or Light polarity across all visual styles (or lets each theme use its native polarity).",
    description: "Every Vitals theme (Basic, Anatomical, Cyberpunk, Gothic) supports both Light and Dark variants. Use 'Theme Default' to let Anatomical stay bright parchment/medical while Basic/Cyberpunk/Gothic stay dark, or force Dark/Light globally.",
    example: "Select 'Force Dark Mode Across All Styles' if your table prefers dark sheets even on the Anatomical theme.",
    impact: "Players can still override their own personal light/dark preference.",
    defaultLabel: "Theme Default",
    category: "Rules & Styles"
  },
  sheetThemeScope: {
    label: "Full-Sheet Theme Scope",
    shortHint: "Controls whether the chosen Vitals style skins only the Vitals panel, full actor sheets, or all sheets and D200 windows.",
    description: "Extends your chosen Vitals theme (Basic PF1e, Anatomical, Cyberpunk, or Gothic Chapel) cleanly across the rest of the UI: Vitals Panel Only, Full Character/NPC Sheets, or Global (including Item sheets, Floating HUD, and D200 windows).",
    example: "Choose 'Full Character & NPC Sheets' for immersive Gothic or Cyberpunk sheets while leaving Foundry's core UI untouched.",
    impact: "Players can also pick a personal scope override in Foundry Module Settings.",
    defaultLabel: "Full Character & NPC Sheets",
    category: "Rules & Styles"
  },
  visualTheme: {
    label: "Default World Visual Style",
    shortHint: "Selects the default illustrated body plate and sheet styling theme for the world.",
    description: "Chooses between Basic (native PF1e style), Anatomical (medical illustration), Cyberpunk (holo-scan telemetry), and Gothic (old stone chapel & wrought-iron borders).",
    example: "Pick Gothic for a horror/ravenloft campaign or Cyberpunk for Starfinder/sci-fi worlds.",
    impact: "Individual players can still pick their own favorite style from their sheet header.",
    defaultLabel: "Basic (Native PF1e)",
    category: "Rules & Styles"
  },
  negativeFloorMultiplier: {
    label: "Negative Floor Scale (% of Base Max)",
    shortHint: "Sets how far below 0 HP a limb can drop before suffering permanent loss/debilitation (default -100% of full-health limb max).",
    description: "Anchors each limb's negative-HP floor to a percentage of its full-health Base Max HP (plus any actor dying/negative-HP bonuses). Because this floor uses Base Max rather than General-HP-reduced Max, taking general AoE damage never silently pushes an already-broken limb past its ruin limit.",
    example: "At 100%, a Right Arm with Base Max 30 HP has a negative floor of -30 HP. At 150%, its floor is -45 HP.",
    impact: "Lower values make limb loss deadlier; higher values give more buffer to heal or stabilize broken limbs.",
    defaultLabel: "100% (-100% of Base Max)",
    category: "Rules & Styles"
  },
  gradualDebuffStartPct: {
    label: "Gradual Minor Debuff Starts Below (%)",
    shortHint: "Current limb HP % (of effective max) where minor granular penalties begin ramping in.",
    description: "Instead of binary on/off penalties, minor debuffs scale smoothly as a limb loses HP from this threshold down to the Peak threshold below. Works best in D200 mode where small increments like -4 or -12 shine.",
    example: "At 100%, any direct injury to an arm immediately begins applying a light, proportional attack penalty.",
    impact: "Lower to 50% if you want lightly scratched limbs to stay completely penalty-free until half health.",
    defaultLabel: "100%",
    category: "Rules & Styles"
  },
  gradualDebuffPeakPct: {
    label: "Minor Debuff Reaches Full Strength At (%)",
    shortHint: "Current limb HP % where minor debuffs hit 100% of their configured peak strength (before Crippled kicks in at 0 HP).",
    description: "Sets the bottom end of the gradual minor penalty ramp. At or below this percentage (while still above 0 HP), the limb suffers the full Minor penalty defined in the Regions & Debuffs tab.",
    example: "Default 25%: a limb at 62% HP suffers half of its Minor penalty, reaching full Minor penalty at 25% HP and Crippled at 0 HP.",
    impact: "Keep lower than 'Gradual Minor Debuff Starts Below'.",
    defaultLabel: "25%",
    category: "Rules & Styles"
  },
  calledShotMode: {
    label: "Called Shots Per Round Rule",
    shortHint: "Controls how many targeted limb attacks a character can make during a Full Attack.",
    description: "Prevents multi-attack fighters from instantly deleting limbs in one round unless built for it: 'Once Per Round' allows 1 called shot per round (feats/items can grant extras); 'Stacking' allows multiple at escalating penalties; 'Unlimited' uses only the standard region penalty.",
    example: "In 'Once Per Round', a Level 6 Fighter with 2 attacks can target the Head on their first swing and make normal untargeted swings for the rest.",
    impact: "'Once Per Round' is the most balanced default for high-level PF1e full attacks.",
    defaultLabel: "Once Per Round",
    category: "Rules & Styles"
  },
  stackingCalledShotPenalty1x: {
    label: "Extra Stacking Penalty (1x Scale)",
    shortHint: "Additional attack penalty applied to each extra called shot in the same round under Stacking mode (scales x10 in D200).",
    description: "When Called Shots Per Round is set to 'Multiple Allowed — Stacking', each additional called shot in the same round takes this extra cumulative penalty.",
    example: "At -2 (-20 in D200), the 1st called shot has no extra penalty, the 2nd takes -20 extra, and the 3rd takes -40 extra.",
    impact: "Only used when Called Shot Mode is set to Stacking.",
    defaultLabel: "-2 (-20 in D200)",
    category: "Rules & Styles"
  },
  traumaSaveBaseDc1x: {
    label: "Trauma Save Base DC (1x Scale)",
    shortHint: "Base DC for limb trauma saves when a limb is below 0 HP (DC = Base + |Negative Limb HP|; scales x10 in D200).",
    description: "Modeled after Pathfinder's stabilization/death check. When a limb sits below 0 HP, the creature rolls a Trauma Save (using CON + death-save bonuses) against Base DC + current negative HP magnitude.",
    example: "At Base 10 (100 in D200), a limb at -15 HP requires a DC 115 Trauma Save.",
    impact: "Raise for deadlier bleeding/trauma; lower for more forgiving recovery.",
    defaultLabel: "10 (100 in D200)",
    category: "Rules & Styles"
  },
  traumaSaveFailDamageD200: {
    label: "Failed Save Limb Damage (D200 10x)",
    shortHint: "Dice formula dealt directly to a bleeding negative-HP limb when a Trauma Save fails in D200 mode.",
    description: "In D200 mode, failing a Trauma Save pushes the injured limb closer to its negative floor by this exact formula. Passing the save simply prevents extra damage that round.",
    example: "Default '1d20' deals 1 to 20 granular trauma damage on a failed save (not multiplied again by 10!).",
    impact: "Accepts any valid Foundry dice expression (e.g. 1d20, 1d10+5).",
    defaultLabel: "1d20",
    category: "Rules & Styles"
  },
  traumaSaveFailDamage1x: {
    label: "Failed Save Limb Damage (Classic 1x)",
    shortHint: "Dice formula dealt to a negative-HP limb when a Trauma Save fails in Classic 1x PF1e mode.",
    description: "Used when the actor is running on Classic 1x PF1e scale instead of D200 10x.",
    example: "Default '1d2' deals 1-2 trauma damage per failed round.",
    impact: "Accepts any valid Foundry dice expression (e.g. 1, 1d2, 1d4).",
    defaultLabel: "1d2",
    category: "Rules & Styles"
  },
  autoPassTraumaOnHealOrStabilize: {
    label: "Healing / Stabilization Auto-Passes Trauma Save",
    shortHint: "Receiving any healing or stabilization effect on a limb automatically passes its Trauma Save for that round.",
    description: "Rewards active battlefield medicine: if an ally heals or stabilizes a bleeding limb, that limb skips its end/start-of-turn trauma deterioration check for the round.",
    example: "Casting Cure Light Wounds on a crippled arm keeps it safe from bleeding damage this round even if it stays below 0 HP.",
    impact: "Recommended ON so healers have responsive counterplay.",
    defaultLabel: "On",
    category: "Rules & Styles"
  },
  traumaSaveStabilizesOnPass: {
    label: "Passing Trauma Save Permanently Stabilizes Limb",
    shortHint: "If ON, a single passed Trauma Save permanently stops bleeding until hit again. If OFF, passing only prevents damage for that round.",
    description: "Choose between classic PF1e one-and-done stabilization (ON) or ongoing round-by-round trauma pressure until healed or treated (OFF).",
    example: "OFF keeps tension high until an ally uses Heal or magic; ON lets tough heroes stabilize on their own after one good roll.",
    impact: "Default OFF per D200 Vitals design.",
    defaultLabel: "Off",
    category: "Rules & Styles"
  },
  autoRollTraumaOnTurnStart: {
    label: "Auto-Roll Trauma Saves on Turn Start",
    shortHint: "Automatically rolls required limb Trauma Saves when an injured combatant's turn starts in Combat Tracker.",
    description: "When the Combat Tracker advances to an actor who has any unstabilized limb below 0 HP, Vitals automatically triggers and posts their Trauma Save(s) to chat.",
    example: "Turn OFF if you prefer players and GMs to click the 'Roll Trauma Save' button manually.",
    impact: "Keeps combat flowing smoothly with zero forgotten trauma checks.",
    defaultLabel: "On",
    category: "Rules & Styles"
  },

  // Critical Aim (-1x Crit Multiplier) & Critical Wounds
  enableCriticalAim: {
    label: "Enable Critical Aim (-1x on Called Shot Crits)",
    shortHint: "Lets a confirmed Declared Called Shot Critical Hit trade -1x crit multiplier to strike a precision sub-target (Eye, Ear, Neck, Hand, Abdomen, Heart, Tendon).",
    description: "When an attacker already declared a Called Shot on a limb and confirms a Critical Hit, they may either take full crit damage OR trade -1x Critical Multiplier (e.g. x3 -> x2, x2 -> x1) to inflict a temporary Critical Affliction and stamp +1 Critical Wound on that region. Untargeted crits never trigger Critical Aim.",
    example: "A Longsword Called Shot crit to the Head can deal x2 damage, OR drop to x1 damage to strike the Eye (Dazzled 1d4 rds) and leave 1 Critical Wound.",
    impact: "Respects 100% Fortification (blocks Critical Aim) and grants partial Smooth Fortification as a Fortitude save bonus.",
    defaultLabel: "On",
    category: "Critical Aim & Wounds"
  },
  fortificationSaveRatioPct: {
    label: "Fortification Save Bonus Scaling (%)",
    shortHint: "Percentage of the target's Smooth Fortification converted into a Fortitude save bonus against Critical Afflictions (100% Fortification still grants full immunity).",
    description: "Makes Smooth Fortification act as both Critical Damage Reduction AND resistance against critical rider effects. At 50% (default), a defender with 50% Smooth Fortification receives +25 to Critical Affliction Fortitude saves in D200 (+3 in 1x). At 100%, 50% Fortification grants +50.",
    example: "At 50% scaling: 25% Fortification -> +13 Fort save, 50% -> +25, 75% -> +38 (100% = full immunity).",
    impact: "Set to 0% if you want Smooth Fortification to reduce only bonus crit damage without boosting affliction saves.",
    defaultLabel: "50% (0.5x Fortification)",
    category: "Critical Aim & Wounds"
  },
  autoApplyAfflictionBuff: {
    label: "Auto-Apply Timed Critical Affliction Buff",
    shortHint: "Automatically adds a timed PF1e Buff (in rounds) onto the defender when they click Roll Critical Affliction Save.",
    description: "When enabled, rolling the 1-click Critical Affliction Save from chat automatically applies a clean temporary PF1e Buff (e.g., 'Critical Affliction: Dazzled (Eye)') with the resolved duration (1 round on Pass, rolled duration on Fail) and matching PF1e stat penalties.",
    example: "Turn OFF if you prefer tracking Critical Afflictions strictly in chat without adding temporary buffs to actor sheets.",
    impact: "Re-applying the same affliction cleanly refreshes its duration without creating duplicate buffs.",
    defaultLabel: "On",
    category: "Critical Aim & Wounds"
  },
  critAfflictionDurationFormula: {
    label: "Failed Affliction Duration (Rounds)",
    shortHint: "Dice formula rolled for the duration in rounds when a defender fails their Critical Affliction Fortitude save (Passing always reduces to 1 round).",
    description: "Evaluated cleanly without 10x scaling when a Critical Affliction Fortitude save fails. Passing the save always cuts the duration down to 1 round.",
    example: "Default '1d4' lasts 1-4 rounds on fail (1 round on pass); change to '1d3' or '2' for shorter tactical debuffs.",
    impact: "Used directly by the 1-click chat save button and auto-applied timed buffs.",
    defaultLabel: "1d4",
    category: "Critical Aim & Wounds"
  },
  critWoundDmgTakenPct: {
    label: "Critical Wound Damage Vulnerability (% per Wound)",
    shortHint: "Extra percentage damage taken by a wounded region for each Critical Wound stacked on it.",
    description: "Each Critical Wound makes that battered body region take a small extra percentage of incoming damage until healed.",
    example: "At 5% per wound, a Head with 2 Critical Wounds takes +10% extra damage from targeted Head strikes.",
    impact: "Keep around 5-10% so wounds feel dangerous without causing runaway one-shots.",
    defaultLabel: "5% per Wound",
    category: "Critical Aim & Wounds"
  },
  critWoundDmgScope: {
    label: "Critical Wound Vulnerability Scope",
    shortHint: "Choose whether Critical Wound bonus damage applies only to the wounded limb's HP or to both Limb HP and General HP.",
    description: "'Wounded Limb HP Only' (default) makes damaged regions easier to cripple without inflating general HP lethality. 'Both Limb & General HP' makes critical wounds deadlier overall.",
    example: "With 2 Critical Wounds (+10%) on an Arm hit for 100 damage: 'Limb Only' deals 100 General / 110 Arm; 'Both' deals 110 General / 110 Arm.",
    impact: "Recommended 'Wounded Limb HP Only' for balanced PF1e combat pacing.",
    defaultLabel: "Wounded Limb HP Only",
    category: "Critical Aim & Wounds"
  },
  critWoundSavePenalty1x: {
    label: "Vitals Save Penalty per Critical Wound (1x Scale)",
    shortHint: "Penalty applied to Limb Trauma Saves and Critical Affliction saves per Critical Wound on that region (scales x10 in D200).",
    description: "Slightly nerfs Vitals-related saving throws on a critically wounded limb, making bleeding limbs harder to stabilize and repeat critical afflictions harder to shrug off.",
    example: "Default -1 (-10 in D200): 2 Critical Wounds on an Arm apply -20 to that Arm's Trauma Saves.",
    impact: "Stacks cleanly with body-wide Critical Shock / Overload save penalties.",
    defaultLabel: "-1 (-10 in D200)",
    category: "Critical Aim & Wounds"
  },
  critWoundMaxPerRegion: {
    label: "Max Critical Wounds per Region",
    shortHint: "Maximum number of Critical Wound marks that can stack on a single body region.",
    description: "Caps how many Critical Wounds a single limb can hold at once so save penalties and vulnerability stay bounded.",
    example: "At 3 max wounds with 5% dmg / -10 save each, one region caps at +15% vulnerability and -30 Trauma Saves.",
    impact: "Default 3 keeps numbers crisp and predictable.",
    defaultLabel: "3",
    category: "Critical Aim & Wounds"
  },
  critWoundEnableThresholds: {
    label: "Enable Body-Wide Total Critical Wound Thresholds",
    shortHint: "Applies cumulative systemic trauma (Critical Shock and Critical Overload) when total Critical Wounds across the whole body reach your thresholds.",
    description: "Tracks the sum of all Critical Wounds across every region. Reaching the Shock threshold inflicts Fatigue & -10 Vitals saves; reaching Overload escalates to Exhaustion & -20 Vitals saves.",
    example: "Taking 1 Critical Wound on the Head, 1 on Right Arm, and 1 on Torso totals 3 wounds -> triggers Critical Shock.",
    impact: "Turn OFF if you want Critical Wounds to affect only their individual regions.",
    defaultLabel: "On",
    category: "Critical Aim & Wounds"
  },
  critWoundShockThreshold: {
    label: "Critical Shock Threshold (Total Wounds)",
    shortHint: "Total Critical Wounds across the whole body required to trigger Critical Shock (Fatigued & -10 Vitals saves).",
    description: "Sets the first body-wide cumulative penalty tier for carrying multiple untreated Critical Wounds.",
    example: "Default 3: a character carrying 3 total Critical Wounds enters Critical Shock until wounds are cleared.",
    impact: "Lower to 2 for harsh survival games; raise to 4 for heroic endurance.",
    defaultLabel: "3 Wounds",
    category: "Critical Aim & Wounds"
  },
  critWoundOverloadThreshold: {
    label: "Critical Overload Threshold (Total Wounds)",
    shortHint: "Total Critical Wounds across the whole body required to trigger Critical Overload (Exhausted & -20 Vitals saves).",
    description: "Sets the severe body-wide systemic trauma tier for heavily battered characters.",
    example: "Default 5: carrying 5 total Critical Wounds imposes Exhausted-grade penalties and -20 to all Vitals saves.",
    impact: "Always kept higher than the Critical Shock threshold.",
    defaultLabel: "5 Wounds",
    category: "Critical Aim & Wounds"
  },
  critWoundClearMode: {
    label: "Critical Wound Recovery Rule",
    shortHint: "Determines how Critical Wounds are removed from a body region.",
    description: "Choose how easily Critical Wounds heal: 'Full Limb Heal' clears all wounds on a limb once healed to its Current Max HP; 'Targeted Heal (1) or Rest' clears 1 wound per targeted limb heal and all on Rest; 'Rest / Manual Cure Only' keeps wounds until Rest or explicit Cure CW / Heal treatment.",
    example: "Choose 'Rest / Manual Cure Only' for gritty dungeon crawls where potion-spam restores HP without erasing critical wounds.",
    impact: "GMs and owners can always use the 'Cure CW' button on the Vitals inspector for Heal checks or Restoration spells.",
    defaultLabel: "Full Limb Heal",
    category: "Critical Aim & Wounds"
  },
  customAfflictionsManager: {
    label: "Custom & Toggleable Critical Afflictions",
    shortHint: "Enable or disable built-in Critical Aim afflictions, edit their penalties/text, or add your own custom afflictions per body region group.",
    description: "Every active affliction shown here appears as a 1-click Critical Aim (-1x) button when an attacker confirms a Declared Called Shot Critical Hit on a matching body region. Disabled afflictions are hidden from chat cards; custom afflictions support custom names, duration formulas, descriptions, and PF1e stat penalties (1x base, auto-scaling x10 in D200).",
    example: "Disable 'Wing Pinion' in a grounded campaign, or add 'Jaw — Shattered Jaw' under Head with -20 concentration/verbal fail.",
    impact: "Changes take effect on Called Shot chat cards immediately after clicking Save Rules.",
    defaultLabel: "8 Built-in Afflictions",
    category: "Afflictions"
  },

  // Tab 2: Colors & Lighting
  customFullPlateUrl: {
    label: "World Default Custom Full-Body Plate URL",
    shortHint: "Optional path to a custom 600x900 body illustration aligned with the downloadable Vitals template.",
    description: "Download the 600x900 PNG or SVG alignment template, draw or compose your own silhouette inside the region contours, and enter its Foundry file path here to replace the default body artwork world-wide.",
    example: "worlds/my-campaign/art/custom-plate.webp",
    impact: "Leave blank to use each visual theme's built-in illustrated plate.",
    defaultLabel: "Empty (Use Theme Art)",
    category: "Colors & Lighting"
  },
  customPaletteEnabled: {
    label: "Enable Custom Color Overrides",
    shortHint: "Overrides the active style's built-in palette with your custom colors below.",
    description: "Lets you re-tint background, card surface, borders, accents, and Healthy/Injured/Crippled/Debilitated limb highlight colors on ANY visual theme. Turn OFF anytime to snap back to built-in style defaults.",
    example: "Use Cyberpunk layout with crimson/amber colors instead of teal.",
    impact: "Applies dynamically without modifying built-in theme presets.",
    defaultLabel: "Off",
    category: "Colors & Lighting"
  },
  plateLightingEnabled: {
    label: "Enable Custom Plate Lighting & Glow",
    shortHint: "Unlocks brightness, contrast, saturation, sepia warmth, rim glow, and trauma overlay opacity sliders.",
    description: "Fine-tunes the visual lighting and atmospheric glow of the illustrated body plate across any theme. Turn OFF to preserve each theme's default lighting.",
    example: "Boost Rim Glow Strength and Trauma Overlay Intensity to make injured limbs stand out dramatically on dark monitors.",
    impact: "Purely visual; zero gameplay impact.",
    defaultLabel: "Off",
    category: "Colors & Lighting"
  },

  // Tab 3: Armor & Item Trauma
  armorDamageMode: {
    label: "Active Armor Trauma Mode",
    shortHint: "Optional system for localized armor HP sections with Dented Helm damage splitting (Style B) or armor hardness reducing limb trauma (Style C).",
    description: "OFF uses standard PF1e AC only. Style B splits equipped armor into localized durability pools per body region using a Dented Helm-style split (default 50% damage to the limb and 50% to the armor section, still applying armor Hardness to the armor's share until that section breaks and loses its AC for that limb). Style C leaves armor HP untouched unless sundered, applying armor hardness as DR against targeted limb trauma.",
    example: "Style B creates gritty 'dented plate & battered limb' attrition; Style C makes heavy plate noticeably better at protecting limbs from breaks.",
    impact: "OFF by default; opt in per campaign or gate behind feats below.",
    defaultLabel: "OFF",
    category: "Armor & Items"
  },
  armorSectionLimbDmgPct: {
    label: "Style B: Damage to Limb (%)",
    shortHint: "Percentage of a targeted hit that passes directly through to the limb (and General HP) while that region's armor section is intact.",
    description: "Controls the Dented Helm-style limb damage share in Style B. At the default 50%, half the blow bruises the limb and General HP right away while the armor absorbs the other half. Set to 0% for full ablative shield-plate (0 flesh damage until the armor section breaks), or raise toward 100% if armor takes wear without softening the blow.",
    example: "At 50% Limb / 50% Armor, a 120-damage hit deals 60 straight to the limb while 60 strikes the armor section.",
    impact: "Only active when Armor Trauma Mode is set to Style B and that region's armor section is intact. Any overflow from a breaking armor section still spills into the limb (capped at 100% of the original hit).",
    defaultLabel: "50%",
    category: "Armor & Items"
  },
  armorSectionArmorDmgPct: {
    label: "Style B: Damage to Armor Section (%)",
    shortHint: "Percentage of a targeted hit directed into that region's armor section durability pool (before applying armor Hardness).",
    description: "Controls how much of each targeted strike impacts the armor section's HP pool in Style B. Works independently of the Limb Damage % slider so you can run a classic 50/50 Dented Helm split, 0/100 full ablative armor, or custom asymmetric wear ratios.",
    example: "At 50%, a 200-damage hit sends 100 pre-hardness damage into that region's armor section.",
    impact: "Only active when Armor Trauma Mode is set to Style B. Armor Hardness (scaled by the Hardness slider) subtracts from this share before section HP drops.",
    defaultLabel: "50%",
    category: "Armor & Items"
  },
  armorSectionHardnessPct: {
    label: "Style B: Armor Hardness Applied (%)",
    shortHint: "Percentage of the equipped armor's Hardness subtracted from the armor section's damage share before sectional HP is lost.",
    description: "Unlike strict RAW PF1e Dented Helm (which ignores armor hardness), Vitals defaults to 100% so steel, mithral, and adamantine armor still shrug off light blows with their full Hardness before taking durability damage. Slide down to 50% for faster armor attrition, or down to 0% to ignore hardness completely like RAW Dented Helm.",
    example: "At 100% on Steel Plate (Hardness 100 in D200), a 120-damage hit sends 60 to the limb and 60 to the plate -> Hardness 100 blocks all 60 armor damage. A 300-damage hit sends 150 to the plate -> Hardness blocks 100, dealing 50 durability damage.",
    impact: "Only active when Armor Trauma Mode is set to Style B.",
    defaultLabel: "100% (Full Hardness)",
    category: "Armor & Items"
  },
  armorHardnessLimbDrPct: {
    label: "Style C: Armor Hardness as Limb DR (%)",
    shortHint: "Percentage of equipped armor Hardness subtracted from targeted limb damage in Style C.",
    description: "In Style C (Armor Hardness Limb DR), subtracts this percentage of your armor's hardness directly from incoming limb trauma without damaging the armor itself.",
    example: "At 100%, Steel Plate (Hardness 100 in D200) reduces targeted limb damage by 100.",
    impact: "Only active when Armor Trauma Mode is set to Style C (or granted by a feat).",
    defaultLabel: "100%",
    category: "Armor & Items"
  },
  armorHardnessReducesGeneralHp: {
    label: "Style C: Hardness DR Also Reduces General HP",
    shortHint: "If ON, Style C's armor hardness DR reduces both the targeted limb HP damage AND general HP damage.",
    description: "By default, Style C's hardness DR cushions the limb against crippling while still dealing normal general HP bruising. Turn ON to make armor hardness function like full DR on targeted strikes.",
    example: "Leave OFF for balanced PF1e HP pacing; turn ON for ultra-tanky heavy armor.",
    impact: "Only applies to Style C.",
    defaultLabel: "Off",
    category: "Armor & Items"
  },
  armorModeRequireFeat: {
    label: "Gate Style B/C Behind Actor Feats",
    shortHint: "Requires the defender to possess a matching armor-mastery feat/change before Style B/C armor trauma rules apply.",
    description: "Instead of enabling Style B or Style C for every creature automatically, restricts those rules to actors who have a matching feat or PF1e Change targeting Vitals.",
    example: "Lets players opt into Style C Armor Cushioning by investing in a feat.",
    impact: "Keep OFF to apply your chosen Armor Trauma Mode universally.",
    defaultLabel: "Off",
    category: "Armor & Items"
  },
  itemDamageEnabled: {
    label: "Style A: Chance-Based Worn Item Collateral Damage",
    shortHint: "Gives targeted hits a chance to also damage a worn magic or slotted item in that body region.",
    description: "When a limb takes targeted damage, rolls against your Base Collateral Hit Chance to see if a worn item in that slot (helm, gauntlets, boots, ring, cloak, etc.) takes collateral durability damage.",
    example: "A brutal strike to the Head might crack a character's Headband of Vast Intelligence.",
    impact: "OFF by default; great for gritty survival or high-stakes gear maintenance.",
    defaultLabel: "Off",
    category: "Armor & Items"
  },
  itemDamageOnlyBelowHalf: {
    label: "Only Roll Collateral Damage When Region <= 50% HP",
    shortHint: "Protects worn magic items from collateral damage until that body region is battered below half health.",
    description: "Prevents fresh characters from losing magic items on the first scratch—items are only at risk once the body region itself is already badly wounded.",
    example: "A fresh character's Boots of Speed are safe until their Leg drops to 50% HP or less.",
    impact: "Only active when Style A Collateral Damage is enabled.",
    defaultLabel: "On",
    category: "Armor & Items"
  },
  itemDamageRequireFeat: {
    label: "Require Attacker Feat for Collateral Item Damage",
    shortHint: "Only rolls Style A collateral item damage if the attacker has a matching feat (e.g. 'Gear Breaker' or 'Item Sunder').",
    description: "Turns worn-item collateral damage into an attacker-driven tactic rather than an automatic hazard on every targeted strike.",
    example: "Useful if only specialized sunder builds or certain boss monsters should threaten worn magic gear.",
    impact: "Only active when Style A Collateral Damage is enabled.",
    defaultLabel: "Off",
    category: "Armor & Items"
  },
  itemDamageChancePct: {
    label: "Base Collateral Hit Chance (%)",
    shortHint: "Percentage chance for a qualifying targeted hit to strike a worn item in that region.",
    description: "Sets how often a targeted blow rolls collateral durability damage against a worn item occupying that body region's slot.",
    example: "At 25%, roughly 1 in 4 qualifying targeted hits also impacts a worn item.",
    impact: "Lower to 10-15% for rare scares; raise for harsh gear attrition.",
    defaultLabel: "25%",
    category: "Armor & Items"
  },
  itemDamagePctOfHit: {
    label: "Damage Dealt to Item (% of Hit Before Hardness)",
    shortHint: "Fraction of the incoming hit's damage applied to the struck item (the item's own Hardness still reduces it).",
    description: "Controls how hard collateral hits strike worn gear. The item's Hardness is subtracted afterward as normal in PF1e.",
    example: "At 50%, a 120-damage hit deals 60 pre-hardness damage to the struck magic item.",
    impact: "Keep at 50% or lower so magic items chip over time instead of shattering in one blow.",
    defaultLabel: "50%",
    category: "Armor & Items"
  },

  // Tab 4: Regions & Debuffs
  regionMaxHpPct: {
    label: "Region Max HP Percentage (%)",
    shortHint: "Overlapping HP pool size for the selected body region as a percentage of total Max HP.",
    description: "Each body region has its own overlapping HP pool derived from the actor's Total Max HP (defaults: Torso 60%, Legs 35%, Arms/Wings 30%, Head 25%). Untargeted general damage scales the current effective cap down proportionally.",
    example: "A hero with 200 Max HP and a 30% Arm pool has 60 Base Max Arm HP.",
    impact: "Higher % makes the region harder to cripple; lower % makes it a fragile weak point.",
    defaultLabel: "Torso 60% / Leg 35% / Arm 30% / Head 25%",
    category: "Regions & Debuffs"
  },
  regionCalledShotPenalty: {
    label: "Region Called Shot Penalty (1x Scale)",
    shortHint: "Attack roll penalty to deliberately target this body region (auto-scales x10 in D200).",
    description: "Harder-to-hit vital targets like the Head carry steeper attack penalties than larger areas like the Torso.",
    example: "Default Head is -5 (-50 in D200); Torso is -1 (-10 in D200); Arms/Legs are -3 (-30 in D200).",
    impact: "Set to 0 to allow called shots to this region with zero attack penalty.",
    defaultLabel: "Head -5 / Limb -3 / Torso -1",
    category: "Regions & Debuffs"
  }
};
