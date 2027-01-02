/**
 * @file modules/pf1-vital-anatomy/scripts/paper-doll.mjs
 * Docked Left-Hand Paper-Doll Equipped Gear Container & Interactive Body Region Health Panel
 * for PF1e v12 Actor Sheets (Foundry v14.371 — Vanilla ES Module, Native DOM, Zero jQuery).
 */

import {
  MODULE_ID,
  D200_MODULE_ID,
  ANATOMY_PRESETS,
  BODY_VISUAL_THEMES,
  getAnatomyGmConfig
} from "./anatomy-config.mjs";
import {
  computeActorAnatomyState,
  applyTargetedLimbDamage,
  applyTargetedLimbHealing,
  applyFastHealingOrRestToAnatomy,
  stabilizeLimb,
  rollLimbTraumaSave,
  setLimbHpDirect,
  setActorGeneralHpDirect,
  repairArmorSections,
  clearRegionCriticalWounds,
  saveActorAnatomyRegions
} from "./anatomy-engine.mjs";
import { renderBodySilhouetteByTheme } from "./silhouette-themes.mjs";
import { renderExpandedSummaryTakeover } from "./expanded-summary.mjs";
import { openVitalsTriggersDialog, downloadCustomBodyTemplate } from "./vitals-triggers.mjs";
import {
  getActiveVisualTheme,
  getActiveColorMode,
  applyVitalsSheetTheme,
  syncGlobalAndOpenSheetThemes
} from "./sheet-themes.mjs";

const { DialogV2 } = foundry.applications.api;

// Per-sheet UI state (selected region inspector + temporary "show equipped in list" override)
const _selectedRegionByActor = new Map();
const _showEquippedInListByActor = new Map();
const _expandedWidthApps = new WeakSet();

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getItemsArray(actor) {
  if (!actor) return [];
  if (Array.isArray(actor.items?.contents)) return actor.items.contents;
  if (Array.isArray(actor.items)) return actor.items;
  return [];
}

/**
 * Maps all PF1e equipped weapons, armor, shields, and magic gear into anatomical Paper-Doll slots!
 * Returns `{ slots: Map<slotKey, Item>, slotless: Item[], allEquippedIds: Set<string> }`.
 */
export function partitionEquippedItemsForPaperDoll(actor) {
  const slots = {
    head: null,
    headband: null,
    eyes: null,
    neck: null,
    shoulders: null,
    armor: null,
    chest: null,
    body: null,
    belt: null,
    wrists: null,
    hands: null,
    ring1: null,
    ring2: null,
    feet: null,
    mainHand: null,
    offHand: null,
    ranged: null
  };
  const slotless = [];
  const allEquippedIds = new Set();

  const items = getItemsArray(actor).filter(i =>
    ["weapon", "equipment", "armor", "shield"].includes(i.type) && i.system?.equipped === true
  );

  for (const item of items) {
    allEquippedIds.add(item.id);
    const subType = String(item.system?.subType || item.system?.equipmentSubtype || "").toLowerCase();
    const slotRaw = String(item.system?.slot || "").toLowerCase();

    if (item.type === "weapon") {
      const isRanged = subType === "ranged" || String(item.system?.weaponSubtype || "").toLowerCase() === "ranged";
      if (isRanged && !slots.ranged) {
        slots.ranged = item;
      } else if (!slots.mainHand) {
        slots.mainHand = item;
      } else if (!slots.offHand) {
        slots.offHand = item;
      } else if (!slots.ranged) {
        slots.ranged = item;
      } else {
        slotless.push(item);
      }
      continue;
    }

    if (subType === "shield" || item.type === "shield") {
      if (!slots.offHand) slots.offHand = item;
      else slotless.push(item);
      continue;
    }

    if (subType === "armor" || item.type === "armor") {
      if (!slots.armor) slots.armor = item;
      else slotless.push(item);
      continue;
    }

    if (slotRaw === "ring") {
      if (!slots.ring1) slots.ring1 = item;
      else if (!slots.ring2) slots.ring2 = item;
      else slotless.push(item);
      continue;
    }

    if (slotRaw && slotRaw !== "slotless" && Object.prototype.hasOwnProperty.call(slots, slotRaw)) {
      if (!slots[slotRaw]) slots[slotRaw] = item;
      else slotless.push(item);
    } else {
      slotless.push(item);
    }
  }

  return { slots, slotless, allEquippedIds };
}

function getRegionColor(reg, customPalette = null) {
  const useCustom = Boolean(customPalette?.enabled);
  if (!reg) return "#3d4a5e";
  if (reg.state === "debilitated") return (useCustom && customPalette.debilitated) || "#8e1c1c";
  if (reg.state === "crippled") return (useCustom && customPalette.crippled) || "#d94336";
  if (reg.state === "injured") {
    if (useCustom && customPalette.injured) return customPalette.injured;
    return reg.severity >= 0.6 ? "#e67e22" : "#f1c40f";
  }
  return (useCustom && customPalette.healthy) || "#2ecc71";
}

function buildSlotTileHtml(slotKey, slotLabel, item, canEdit) {
  if (!item) {
    return `
      <div class="va-slot-tile is-empty" data-slot="${slotKey}" title="${slotLabel} (Empty — Drag an item here to equip)">
        <span class="va-slot-label">${slotLabel}</span>
      </div>
    `;
  }
  const vp = item.flags?.[D200_MODULE_ID]?.varianceProfile;
  const hpMax = Number(item.system?.hp?.max ?? item.system?.hp?.base ?? 0);
  const hpVal = Number(item.system?.hp?.value ?? hpMax);
  const durPct = hpMax > 0 ? Math.max(0, Math.min(100, Math.round((hpVal / hpMax) * 100))) : null;
  const durColor = durPct === null ? "" : durPct <= 25 ? "#e74c3c" : durPct <= 60 ? "#f39c12" : "#2ecc71";

  return `
    <div class="va-slot-tile is-filled" data-slot="${slotKey}" data-item-id="${item.id}" title="${escHtml(item.name)} — Click to Use/Attack · Right-click to Open Sheet">
      <img src="${escHtml(item.img || "icons/svg/item-bag.svg")}" width="26" height="26" />
      <div class="va-slot-meta">
        <span class="va-slot-tag">${slotLabel}${vp ? ` · <b style="color:#d6b8ff;">${vp.overallPct}%</b>` : ""}</span>
        <span class="va-slot-name">${escHtml(item.name)}</span>
        ${durPct !== null ? `<div class="va-slot-dur"><div style="width:${durPct}%; background:${durColor};"></div></div>` : ""}
      </div>
      ${canEdit ? `<button type="button" class="va-unequip-btn" data-item-id="${item.id}" title="Unequip back to Inventory">×</button>` : ""}
    </div>
  `;
}

function getActiveLayoutMode(gmCfg) {
  try {
    const clientPref = globalThis.game?.settings?.get(MODULE_ID, "paperDollLayoutMode");
    if (clientPref === "expanded" || clientPref === "docked") return clientPref;
  } catch (e) {}
  return gmCfg?.defaultLayoutMode === "expanded" ? "expanded" : "docked";
}

function buildPaperDollInnerHtml(actor, state, equipData, { collapsed = false, selectedRegionId = null, gmCfg = null, colorMode = "dark" } = {}) {
  const cfg = gmCfg || getAnatomyGmConfig();
  const canEdit = Boolean(actor.isOwner || game.user?.isGM);
  const isGM = Boolean(game.user?.isGM);
  const selectedReg = selectedRegionId ? state.regionMap[selectedRegionId] : null;
  const activeTheme = getActiveVisualTheme(cfg);
  const themeMeta = BODY_VISUAL_THEMES[activeTheme] || BODY_VISUAL_THEMES.basic;

  if (collapsed) {
    const injuredCount = state.regions.filter(r => r.state !== "healthy").length;
    const bleedingCount = state.regions.filter(r => r.needsTraumaSave).length;
    return `
      <div class="va-collapsed-rail">
        <button type="button" class="va-toggle-collapse-btn" title="Expand Vitals Panel">»</button>
        <div class="va-rail-label" title="Vitals">VITALS</div>
        ${bleedingCount > 0 ? `<span class="va-rail-dot is-bleeding" title="${bleedingCount} Bleeding Region(s)">${bleedingCount}</span>` : injuredCount > 0 ? `<span class="va-rail-dot is-injured" title="${injuredCount} Injured Region(s)">${injuredCount}</span>` : `<span class="va-rail-dot is-ok" title="All Regions Intact">✓</span>`}
        <span class="va-rail-eq" title="${equipData.allEquippedIds.size} Equipped Items">${equipData.allEquippedIds.size}</span>
      </div>
    `;
  }

  const slot = (k, lbl) => buildSlotTileHtml(k, lbl, equipData.slots[k], canEdit);
  const customPalette = cfg.customPalette?.enabled ? cfg.customPalette : null;
  const customFullPlateUrl = String(actor.flags?.[MODULE_ID]?.customFullPlateUrl || cfg.customFullPlateUrl || "").trim();
  const isPlateView = true;
  const genPct = Math.max(0, Math.min(100, Math.round((state.genHp.value / Math.max(1, state.genHp.max)) * 100)));
  const genColor = state.genHp.value <= 0 ? ((customPalette && customPalette.debilitated) || "#e74c3c")
    : genPct <= 35 ? ((customPalette && customPalette.crippled) || "#e67e22")
    : genPct <= 70 ? ((customPalette && customPalette.injured) || "#f1c40f")
    : ((customPalette && customPalette.healthy) || "#2ecc71");

  const ts = state.traumaSave || { conMod: 0, deathSaveBonus: 0, traumaSaveBonus: 0, totalBonus: 0, baseDc: 100, failDamageFormula: "1d20" };
  const tsSign = ts.totalBonus >= 0 ? "+" : "";
  const bleedingRegions = state.regions.filter(r => r.needsTraumaSave);

  const regionChipsHtml = state.regions.map(r => {
    const col = getRegionColor(r, customPalette);
    const barPct = r.hp <= 0
      ? Math.min(100, Math.round((Math.abs(r.hp) / Math.max(1, Math.abs(r.negFloor))) * 100))
      : Math.min(100, Math.round((r.hp / Math.max(1, r.effectiveMax)) * 100));
    const isSel = selectedRegionId === r.id;
    const armSec = r.armorSection;
    const armBarPct = armSec ? Math.min(100, Math.round((armSec.hp / Math.max(1, armSec.max)) * 100)) : 0;
    return `
      <div class="va-region-chip ${isSel ? "is-selected" : ""} ${r.needsTraumaSave ? "is-bleeding" : ""}" data-region="${r.id}" title="${escHtml(r.label)}: ${r.hp}/${r.effectiveMax} HP (Base ${r.baseMax}, -Max ${r.negFloor}) — ${escHtml(r.statusLabel)}${r.needsTraumaSave ? ` · Save DC ${r.traumaSaveDc}` : ""}">
        <div class="va-region-chip-top">
          <strong>${escHtml(r.shortLabel)}</strong>
          <span class="va-chip-hp-wrap" style="color:${col}; font-weight:700;">
            ${canEdit ? `<span class="va-editable-val va-edit-limb-hp" data-region="${r.id}" title="Click to set ${escHtml(r.label)} HP directly (${r.negFloor} to ${r.effectiveMax})">${r.hp}</span>` : `<span>${r.hp}</span>`}<span class="va-hp-cap">/${r.effectiveMax}</span>
          </span>
        </div>
        <div class="va-region-bar ${r.hp <= 0 ? "is-neg" : ""}">
          <div style="width:${barPct}%; background:${col};"></div>
        </div>
        <div class="va-region-chip-sub">
          <span>B:${r.baseMax} · ${r.negFloor}</span>
          ${r.critWounds > 0 ? `<span class="va-chip-cw" style="color:#ff9e80; font-weight:700;" title="${r.critWounds} Critical Wound(s): +${r.critWoundDmgBonusPct}% dmg taken, ${r.critWoundSavePenalty} Vitals saves">CW:${r.critWounds}</span>` : ""}
          ${r.needsTraumaSave ? `<span class="va-chip-dc">DC ${r.traumaSaveDc}</span>` : armSec ? `<span class="va-chip-arm ${armSec.broken ? "is-broken" : ""}">${armSec.broken ? "Broken" : `Arm ${armSec.hp}`}</span>` : ""}
        </div>
        ${armSec ? `<div class="va-arm-mini-bar"><div style="width:${armBarPct}%;"></div></div>` : ""}
      </div>
    `;
  }).join("");

  const activeDebuffPills = Object.entries(state.totalPenalties || {})
    .map(([k, v]) => `<span class="va-debuff-pill">${k.toUpperCase()} ${v > 0 ? "+" : ""}${v}${k === "speedPct" ? "%" : ""}</span>`)
    .join("");

  const armorBannerHtml = (() => {
    const as = state.armorSummary;
    if (!as || as.mode === "off" || !as.itemName) return "";
    if (as.mode === "sectional_hp") {
      return `
        <div class="va-armor-mode-strip ${as.brokenCount > 0 ? "has-broken" : ""}">
          <span><strong>${escHtml(as.itemName)}</strong> (Split ${as.sectionLimbDmgPct}/${as.sectionArmorDmgPct} · Hard ${as.effectiveSectionHardness}${as.brokenCount > 0 ? ` · <b style="color:#ff8a8a;">${as.brokenCount} Broken</b>` : ""})</span>
          ${canEdit ? `<button type="button" class="va-mini-text-btn va-repair-armor-btn" title="Repair all localized armor sections">Repair</button>` : ""}
        </div>
      `;
    }
    if (as.mode === "hardness_dr" && as.hardnessDrFlat > 0) {
      return `
        <div class="va-armor-mode-strip">
          <span><strong>${escHtml(as.itemName)}</strong>: Limb DR <strong>-${as.hardnessDrFlat}</strong> (${as.hardnessDrPct}% of ${as.hardness})</span>
        </div>
      `;
    }
    return "";
  })();

  return `
    <div class="va-pd-header">
      <div class="va-pd-title">
        <span>Vitals</span>
        <span class="va-pd-mode-pill">${state.isD200 ? "D200" : "PF1e"}</span>
      </div>
      <div class="va-pd-header-btns">
        <button type="button" class="va-mini-icon-btn va-expand-mode-btn" title="Expand Over Summary Tab">⛶</button>
        <button type="button" class="va-mini-icon-btn va-theme-cycle-btn" title="Visual Style: ${escHtml(themeMeta.label)}"><i class="fas fa-palette"></i></button>
        <button type="button" class="va-mini-icon-btn va-color-mode-btn" title="Color Mode: ${colorMode === "dark" ? "Dark" : "Light"}">${colorMode === "dark" ? "☀️" : "🌙"}</button>
        ${canEdit ? `<button type="button" class="va-mini-icon-btn va-triggers-btn" title="Vitals Event Triggers">⚡</button>` : ""}
        ${canEdit && !state.immune ? `<button type="button" class="va-mini-icon-btn va-fast-heal-btn" title="Fast Healing / Regeneration / Rest">💤</button>` : ""}
        ${(isGM || canEdit) ? `<button type="button" class="va-mini-icon-btn va-preset-btn" title="Anatomy Preset & Custom Art">🧬</button>` : ""}
        ${isGM ? `<button type="button" class="va-mini-icon-btn va-gm-cfg-btn" title="Vitals GM Control Center">⚙️</button>` : ""}
        <button type="button" class="va-mini-icon-btn va-toggle-collapse-btn" title="Collapse Vitals Panel">«</button>
      </div>
    </div>

    <div class="va-gen-hp-card">
      <div class="va-gen-hp-top">
        <span class="va-gen-hp-label">General HP</span>
        <span class="va-gen-hp-nums">
          ${canEdit ? `<span class="va-editable-val va-edit-gen-hp" title="Click to set current General HP directly" style="color:${genColor};">${state.genHp.value}</span>` : `<span style="color:${genColor};">${state.genHp.value}</span>`}
          <span class="va-gen-hp-max">/ ${state.genHp.max}</span>
        </span>
      </div>
      <div class="va-gen-hp-bar">
        <div style="width:${genPct}%; background:${genColor};"></div>
      </div>
    </div>

    ${state.immune ? `
      <div class="va-immune-banner">
        <strong>Vitals Immune</strong><br/>
        <span>This creature has no targetable vital regions (${escHtml(state.presetId)}).</span>
      </div>
    ` : `
      ${bleedingRegions.length > 0 ? `
        <div class="va-trauma-alert-bar">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
            <strong>Trauma Save Needed (${bleedingRegions.length})</strong>
            <span style="font-size:0.86em;">Bonus <b>${tsSign}${ts.totalBonus}</b></span>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:3px;">
            ${bleedingRegions.map(br => `
              <button type="button" class="va-alert-save-btn va-trauma-region-btn" data-region="${br.id}" title="Roll Trauma Save for ${escHtml(br.label)} (DC ${br.traumaSaveDc}, Fail: ${escHtml(ts.failDamageFormula)})">
                ${escHtml(br.shortLabel)} DC ${br.traumaSaveDc}
              </button>
            `).join("")}
          </div>
        </div>
      ` : ""}

      <div class="va-anatomy-stage va-stage-theme-${activeTheme} ${isPlateView ? "is-plate-stage" : "is-compact-stage"}" ${isPlateView ? `style="display:flex; flex-direction:column; align-items:stretch; gap:7px; padding:6px;"` : ""}>
        <div class="va-silhouette-wrap" ${isPlateView ? `style="width:100%; display:flex; justify-content:center; align-items:center; padding:0;"` : ""}>
          ${renderBodySilhouetteByTheme(activeTheme, state, selectedRegionId, cfg.customRegionImages, colorMode, { customFullPlateUrl, customPalette, plateLighting: cfg.plateLighting })}
        </div>
        <div class="va-region-grid" ${isPlateView ? `style="width:100%; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:4px;"` : ""}>
          ${regionChipsHtml}
        </div>
      </div>

      ${armorBannerHtml}

      ${state.critWoundsSummary?.total > 0 ? `
        <div class="va-armor-mode-strip ${state.critWoundsSummary.tier !== "none" ? "has-broken" : ""}" style="border-color:rgba(255,158,128,0.5);">
          <span><strong>Crit Wounds: ${state.critWoundsSummary.total}</strong>${state.critWoundsSummary.tierLabel ? ` · <b style="color:#ff8a8a;">${escHtml(state.critWoundsSummary.tierLabel)}</b>` : ""}</span>
          ${canEdit ? `<button type="button" class="va-mini-text-btn va-clear-all-cw-btn" title="Clear all Critical Wounds across the body">Clear</button>` : ""}
        </div>
      ` : ""}

      ${activeDebuffPills ? `
        <div class="va-active-debuffs">
          <span class="va-debuff-heading">Active Trauma:</span>
          ${activeDebuffPills}
        </div>
      ` : ""}

      ${selectedReg ? `
        <div class="va-region-inspector">
          <div class="va-ri-head">
            <strong>${escHtml(selectedReg.label)}</strong>
            <span style="color:${getRegionColor(selectedReg, customPalette)}; font-weight:700;">
              ${canEdit ? `<span class="va-editable-val va-edit-limb-hp" data-region="${selectedReg.id}" title="Click to set ${escHtml(selectedReg.label)} HP directly (${selectedReg.negFloor} to ${selectedReg.effectiveMax})">${selectedReg.hp}</span>` : `<span>${selectedReg.hp}</span>`} / ${selectedReg.effectiveMax} HP
            </span>
          </div>
          <div class="va-ri-sub">
            ${escHtml(selectedReg.statusLabel)} · Base: <strong>${selectedReg.baseMax}</strong> · -Max: <strong>${selectedReg.negFloor}</strong> · CS: <strong>${selectedReg.calledShotPenalty}</strong>
          </div>
          <div class="va-ri-save-row ${selectedReg.needsTraumaSave ? "is-urgent" : ""}">
            ${selectedReg.needsTraumaSave
              ? `<strong>Save Required: DC ${selectedReg.traumaSaveDc}</strong> vs <strong>${tsSign}${ts.totalBonus}</strong> (CON ${ts.conMod >= 0 ? "+" : ""}${ts.conMod}${ts.deathSaveBonus ? `, Death +${ts.deathSaveBonus}` : ""}${ts.traumaSaveBonus ? `, Vitals +${ts.traumaSaveBonus}` : ""}) · Fail: <strong>${escHtml(ts.failDamageFormula)}</strong>`
              : `Trauma Save Bonus: <strong>${tsSign}${ts.totalBonus}</strong> · Base DC ${ts.baseDc} + |Neg HP| · Fail: ${escHtml(ts.failDamageFormula)}`
            }
          </div>
          ${selectedReg.critWounds > 0 ? `
            <div class="va-ri-armor-row is-broken" style="color:#ff9e80;">
              <strong>Critical Wounds (${selectedReg.critWounds}/${state.critWoundsSummary?.maxPerRegion || 3}):</strong> +${selectedReg.critWoundDmgBonusPct}% dmg taken here · ${selectedReg.critWoundSavePenalty} Vitals saves
            </div>
          ` : ""}
          ${selectedReg.armorSection ? `
            <div class="va-ri-armor-row ${selectedReg.armorSection.broken ? "is-broken" : ""}">
              ${escHtml(selectedReg.armorSection.armorName)}: <strong>${selectedReg.armorSection.hp}/${selectedReg.armorSection.max} HP</strong> (Hard ${selectedReg.armorSection.hardness})${selectedReg.armorSection.broken ? ` — <strong>BROKEN (-${selectedReg.armorSection.acBonus} AC here)</strong>` : ""}
            </div>
          ` : ""}
          ${Object.keys(selectedReg.activePenalties).length ? `
            <div class="va-ri-pens">Penalties: ${Object.entries(selectedReg.activePenalties).map(([k, v]) => `${k.toUpperCase()} ${v}${k === "speedPct" ? "%" : ""}`).join(" · ")}</div>
          ` : ""}
          ${canEdit ? `
            <div class="va-ri-actions">
              <button type="button" class="va-ri-btn va-dmg-region-btn" data-region="${selectedReg.id}">Damage</button>
              <button type="button" class="va-ri-btn va-heal-region-btn" data-region="${selectedReg.id}">Heal</button>
              ${selectedReg.hp < 0 && selectedReg.hp > selectedReg.negFloor ? `
                <button type="button" class="va-ri-btn va-stab-region-btn" data-region="${selectedReg.id}">Stabilize</button>
                <button type="button" class="va-ri-btn va-trauma-region-btn" data-region="${selectedReg.id}">Save</button>
              ` : ""}
              ${selectedReg.critWounds > 0 ? `
                <button type="button" class="va-ri-btn va-clear-cw-region-btn" data-region="${selectedReg.id}">Cure CW</button>
              ` : ""}
            </div>
          ` : ""}
        </div>
      ` : `<div class="va-ri-hint">Click any region to inspect · Click any HP number to edit directly · Save Bonus: <strong>${tsSign}${ts.totalBonus}</strong></div>`}
    `}

    <div class="va-gear-section">
      <div class="va-gear-heading">
        <span>Worn Gear &amp; Weapons (${equipData.allEquippedIds.size})</span>
        <span style="font-size:0.82em; opacity:0.7;">Drop to equip</span>
      </div>
      <div class="va-slots-grid">
        ${slot("head", "Head")}
        ${slot("headband", "Headband")}
        ${slot("eyes", "Eyes")}
        ${slot("neck", "Neck")}
        ${slot("shoulders", "Shoulders")}
        ${slot("armor", "Armor")}
        ${slot("chest", "Chest")}
        ${slot("body", "Body")}
        ${slot("wrists", "Wrists")}
        ${slot("hands", "Hands")}
        ${slot("belt", "Belt")}
        ${slot("feet", "Feet")}
        ${slot("ring1", "Ring (L)")}
        ${slot("ring2", "Ring (R)")}
        ${slot("mainHand", "Main Hand")}
        ${slot("offHand", "Off-Hand")}
      </div>
      ${equipData.slots.ranged ? `<div class="va-slot-wide">${slot("ranged", "Ranged / Backup")}</div>` : ""}
      ${equipData.slotless.length > 0 ? `
        <div class="va-slotless-tray">
          <div class="va-slotless-title">Active Slotless / Additional Worn (${equipData.slotless.length})</div>
          <div class="va-slotless-list">
            ${equipData.slotless.map(it => buildSlotTileHtml("slotless", "Worn", it, canEdit)).join("")}
          </div>
        </div>
      ` : ""}
    </div>
  `;
}

async function promptNumberDialog(title, label, defaultVal = 10) {
  return new Promise((resolve) => {
    new DialogV2({
      window: { title, icon: "fas fa-heart-pulse" },
      content: `
        <div style="display:flex; flex-direction:column; gap:6px; padding:4px 0;">
          <label style="font-weight:700;">${escHtml(label)}</label>
          <input type="number" name="amount" value="${defaultVal}" min="1" step="1" autofocus style="width:100%;" />
        </div>
      `,
      buttons: [
        {
          action: "ok",
          label: "Apply",
          default: true,
          callback: (_ev, btn, dlg) => {
            const val = parseInt(dlg.element.querySelector('input[name="amount"]')?.value, 10);
            resolve(Number.isFinite(val) && val > 0 ? val : null);
          }
        },
        { action: "cancel", label: "Cancel", callback: () => resolve(null) }
      ],
      close: () => resolve(null)
    }).render({ force: true });
  });
}

async function openActorAnatomyPresetDialog(actor) {
  const curFlag = actor.flags?.[MODULE_ID] || {};
  const curPreset = curFlag.preset || "auto";
  const curImmune = curFlag.immune === true ? "true" : curFlag.immune === false ? "false" : "auto";
  const curPlate = curFlag.customFullPlateUrl || "";

  const dlg = new DialogV2({
    window: { title: `Vitals Anatomy & Custom Art — ${actor.name}` },
    content: `
      <div style="display:flex; flex-direction:column; gap:10px; font-size:0.9em;">
        <div>
          <label style="font-weight:700; display:block; margin-bottom:3px;">Creature Anatomy Preset</label>
          <select name="preset" style="width:100%;">
            <option value="auto" ${curPreset === "auto" ? "selected" : ""}>Auto-Detect from Creature Type / Name</option>
            ${Object.values(ANATOMY_PRESETS).map(p => `<option value="${p.id}" ${curPreset === p.id ? "selected" : ""}>${escHtml(p.label)}</option>`).join("")}
          </select>
        </div>
        <div>
          <label style="font-weight:700; display:block; margin-bottom:3px;">Vitals Immunity Override</label>
          <select name="immune" style="width:100%;">
            <option value="auto" ${curImmune === "auto" ? "selected" : ""}>Use Global GM Immunity Rules</option>
            <option value="false" ${curImmune === "false" ? "selected" : ""}>Force Vulnerable (Has Vital Regions)</option>
            <option value="true" ${curImmune === "true" ? "selected" : ""}>Force Immune (No Vital Regions)</option>
          </select>
        </div>
        <div>
          <label style="font-weight:700; display:block; margin-bottom:3px;">Custom Full-Body Plate Image URL (2:3 Ratio — Aligns with Template)</label>
          <input type="text" name="customFullPlateUrl" value="${escHtml(curPlate)}" placeholder="Leave blank to use active theme plate" style="width:100%;" />
          <div style="display:flex; gap:6px; margin-top:5px;">
            <button type="button" class="va-dl-tpl-png" style="flex:1; padding:3px 6px; font-size:0.84em; cursor:pointer;">Download PNG Template (600x900)</button>
            <button type="button" class="va-dl-tpl-svg" style="flex:1; padding:3px 6px; font-size:0.84em; cursor:pointer;">Download SVG Template</button>
          </div>
        </div>
        <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
          <input type="checkbox" name="resetHp" />
          <span>Reset all region HP to current proportional max</span>
        </label>
      </div>
    `,
    buttons: [
      {
        action: "save",
        label: "Save",
        default: true,
        callback: async (_ev, _btn, dialog) => {
          const preset = dialog.element.querySelector('select[name="preset"]')?.value || "auto";
          const imm = dialog.element.querySelector('select[name="immune"]')?.value || "auto";
          const plateUrl = String(dialog.element.querySelector('input[name="customFullPlateUrl"]')?.value || "").trim();
          const resetHp = Boolean(dialog.element.querySelector('input[name="resetHp"]')?.checked);

          if (preset === "auto") await actor.unsetFlag(MODULE_ID, "preset");
          else await actor.setFlag(MODULE_ID, "preset", preset);

          if (imm === "auto") await actor.unsetFlag(MODULE_ID, "immune");
          else await actor.setFlag(MODULE_ID, "immune", imm === "true");

          if (!plateUrl) await actor.unsetFlag(MODULE_ID, "customFullPlateUrl");
          else await actor.setFlag(MODULE_ID, "customFullPlateUrl", plateUrl);

          if (resetHp) {
            await saveActorAnatomyRegions(actor, {});
          }
          actor.sheet?.render(false);
        }
      },
      { action: "cancel", label: "Cancel" }
    ]
  });
  await dlg.render({ force: true });
  dlg.element?.querySelector(".va-dl-tpl-png")?.addEventListener("click", () => downloadCustomBodyTemplate("png"));
  dlg.element?.querySelector(".va-dl-tpl-svg")?.addEventListener("click", () => downloadCustomBodyTemplate("svg"));
}

/**
 * Hides equipped gear rows from PF1e's native Inventory list so they live cleanly inside the left Paper-Doll panel,
 * while inserting a 1-click toggle bar in case a player wants to peek at them in list view.
 */
function filterEquippedInventoryRows(root, actor, equipData, gmCfg) {
  const invTab = root.querySelector('.tab.inventory, .tab[data-tab="inventory"], section[data-tab="inventory"]');
  if (!invTab) return;

  const canEdit = Boolean(actor.isOwner || game.user?.isGM);
  const hideEquipped = gmCfg.hideEquippedFromInventory !== false;
  const showInList = Boolean(_showEquippedInListByActor.get(actor.id));
  let hiddenCount = 0;

  invTab.querySelectorAll("li.item[data-item-id], tr[data-item-id], .item-list .item[data-item-id]").forEach(row => {
    const id = row.dataset.itemId;
    if (!id) return;
    const item = actor.items.get(id);
    const isEquipped = equipData.allEquippedIds.has(id);

    // Hide/show equipped items when Paper-Doll inventory filtering is enabled
    if (hideEquipped && isEquipped && !showInList) {
      row.classList.add("va-moved-to-paperdoll");
      hiddenCount++;
    } else {
      row.classList.remove("va-moved-to-paperdoll");
    }

    // Inject 1-click Quick Equip / Unequip button onto every equippable item row (no dragging needed!)
    if (!canEdit || !item) return;
    const isEquippable = ["weapon", "equipment", "armor", "shield"].includes(item.type) || typeof item.system?.equipped === "boolean";
    if (!isEquippable) return;

    row.querySelector(".va-quick-equip-btn")?.remove();
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `va-quick-equip-btn ${isEquipped ? "is-equipped" : ""}`;
    btn.title = isEquipped ? `Unequip ${item.name} back to Inventory` : `Equip ${item.name} onto Vitals Panel`;
    btn.textContent = isEquipped ? "Unequip" : "Equip";
    btn.style.cssText = isEquipped
      ? "margin-right:4px; padding:1px 5px; border-radius:3px; font-size:10px; font-weight:700; line-height:1.35; height:auto; width:auto; flex:0 0 auto; cursor:pointer; background:rgba(192,57,43,0.22); color:#ffb8b8; border:1px solid rgba(231,76,60,0.65); white-space:nowrap;"
      : "margin-right:4px; padding:1px 5px; border-radius:3px; font-size:10px; font-weight:700; line-height:1.35; height:auto; width:auto; flex:0 0 auto; cursor:pointer; background:rgba(46,204,113,0.18); color:#82f2b0; border:1px solid rgba(46,204,113,0.6); white-space:nowrap;";

    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      btn.disabled = true;
      try {
        await item.update({ "system.equipped": !isEquipped });
      } catch (e) {
        btn.disabled = false;
      }
    });

    const controlsHost = row.querySelector(".item-controls, .controls, .item-detail.item-actions");
    if (controlsHost) {
      controlsHost.style.display = "inline-flex";
      controlsHost.style.alignItems = "center";
      controlsHost.prepend(btn);
    } else {
      row.appendChild(btn);
    }
  });

  invTab.querySelector(".va-inv-moved-banner")?.remove();
  if (hideEquipped && equipData.allEquippedIds.size > 0) {
    const banner = document.createElement("div");
    banner.className = "va-inv-moved-banner";
    banner.innerHTML = `
      <span><strong>${equipData.allEquippedIds.size}</strong> equipped item${equipData.allEquippedIds.size === 1 ? "" : "s"} ${showInList ? "shown in both Vitals & Inventory" : "moved to Vitals Worn Gear"}</span>
      <button type="button" class="va-toggle-inv-list-btn">${showInList ? "Hide Equipped Here" : "Show in List"}</button>
    `;
    banner.querySelector(".va-toggle-inv-list-btn")?.addEventListener("click", (ev) => {
      ev.preventDefault();
      _showEquippedInListByActor.set(actor.id, !showInList);
      filterEquippedInventoryRows(root, actor, equipData, gmCfg);
    });
    invTab.prepend(banner);
  }
}

/**
 * Main render hook injector: docks the left-hand Paper-Doll & Vital Anatomy Panel onto PF1e v12 Actor sheets!
 */
export function injectPaperDollPanel(app, html) {
  const actor = app?.actor || app?.document;
  if (!actor || !["character", "npc"].includes(actor.type)) return;

  const gmCfg = getAnatomyGmConfig();
  if (gmCfg.enabled === false || gmCfg.enablePaperDoll === false) return;
  if (actor.type === "npc" && gmCfg.enableOnNpcs === false) return;

  const root = html instanceof HTMLElement ? html : html?.[0] || app?.element;
  if (!root) return;

  const winContent = root.querySelector(".window-content") || root;
  if (!winContent) return;

  const collapsed = (() => {
    try { return Boolean(game.settings.get(MODULE_ID, "paperDollCollapsed")); }
    catch (e) { return false; }
  })();

  // Politely widen the sheet window once on open so the docked Paper-Doll never squishes PF1e tabs!
  if (!collapsed && !_expandedWidthApps.has(app) && typeof app.setPosition === "function") {
    const measuredW = Math.round(root.getBoundingClientRect?.().width || Number(app.position?.width) || 800);
    const maxW = Math.max(820, (window.innerWidth || 1280) - 32);
    if (measuredW < 1040 && maxW > measuredW + 40) {
      _expandedWidthApps.add(app);
      const targetW = Math.min(maxW, Math.max(measuredW, 800) + 276);
      queueMicrotask(() => {
        try { app.setPosition({ width: targetW }); } catch (e) {}
      });
    }
  }

  // Enforce CSS Grid inline (immune to Cloudflare CSS cache or PF1e inline/specificity overrides!)
  winContent.classList.add("va-sheet-host");
  winContent.classList.toggle("va-dock-collapsed", collapsed);
  winContent.style.setProperty("display", "grid", "important");
  winContent.style.setProperty("grid-template-columns", collapsed ? "36px minmax(0, 1fr)" : "292px minmax(0, 1fr)", "important");
  winContent.style.setProperty("gap", "0", "important");
  winContent.style.setProperty("overflow", "hidden", "important");

  // Place PF1e's <nav.sheet-navigation> on row 1 (full width!) and ALL .tab / section bodies on row 2!
  const pf1Children = Array.from(winContent.children).filter(c => !c.classList.contains("va-paperdoll-dock"));
  const hasNav = pf1Children.some(c => c.tagName === "NAV" || c.classList.contains("sheet-navigation"));
  const isSinglePane = pf1Children.length <= 1 && !hasNav;
  winContent.classList.toggle("va-single-pane", isSinglePane);

  // Check for top alerts/banners before nav (e.g. migration warning)
  let nextRow = 1;
  const rowSizes = [];
  const topBanners = pf1Children.filter(c => c.classList.contains("alert") || c.classList.contains("notification") || c.classList.contains("migration-warning"));
  for (const b of topBanners) {
    b.style.setProperty("grid-column", "2", "important");
    b.style.setProperty("grid-row", String(nextRow), "important");
    b.style.setProperty("min-width", "0", "important");
    rowSizes.push("auto");
    nextRow++;
  }
  const navRow = hasNav ? nextRow : null;
  if (hasNav) {
    rowSizes.push("auto");
    nextRow++;
  }
  const bodyRow = nextRow;
  rowSizes.push("minmax(0, 1fr)");
  winContent.style.setProperty("grid-template-rows", isSinglePane ? "minmax(0, 1fr)" : rowSizes.join(" "), "important");

  for (const child of pf1Children) {
    child.classList.add("va-pf1-sheet-pane");
    if (topBanners.includes(child)) continue;
    child.style.setProperty("grid-column", "2", "important");
    child.style.setProperty("min-width", "0", "important");
    if (child.tagName === "NAV" || child.classList.contains("sheet-navigation")) {
      child.style.setProperty("grid-row", String(navRow), "important");
      child.style.setProperty("width", "100%", "important");
      child.style.setProperty("height", "auto", "important");
    } else {
      child.style.setProperty("grid-row", String(isSinglePane ? 1 : bodyRow), "important");
      child.style.setProperty("min-height", "0", "important");
    }
  }

  const state = computeActorAnatomyState(actor, gmCfg);
  const equipData = partitionEquippedItemsForPaperDoll(actor);
  const selectedRegionId = _selectedRegionByActor.get(actor.id) || null;
  const activeTheme = getActiveVisualTheme(gmCfg);
  const colorMode = getActiveColorMode(activeTheme, gmCfg);
  const expandedActive = getActiveLayoutMode(gmCfg) === "expanded";
  // Mutually exclusive layout modes: Expanded Mode hides the left dock across ALL tabs so the tab bar
  // never shifts sideways and the left sidebar can never appear alongside the Expanded Summary.
  const hideLeftDockForExpanded = expandedActive;

  let dock = winContent.querySelector(":scope > .va-paperdoll-dock");
  if (!dock) {
    dock = document.createElement("aside");
    dock.className = "va-paperdoll-dock";
    winContent.prepend(dock);
  }
  dock.classList.toggle("is-collapsed", collapsed);
  dock.classList.toggle("is-light-mode", colorMode === "light");
  dock.style.setProperty("grid-column", "1", "important");
  dock.style.setProperty("grid-row", "1 / -1", "important");
  dock.style.setProperty("display", hideLeftDockForExpanded ? "none" : "flex", "important");
  if (colorMode === "light") {
    const lightBg = activeTheme === "gothic" ? "linear-gradient(180deg, #e9e2d6 0%, #d8cebe 100%)"
      : activeTheme === "anatomical" ? "linear-gradient(180deg, #f3e9d2 0%, #e6d5b4 100%)"
      : activeTheme === "cyberpunk" ? "linear-gradient(180deg, #e7f3f9 0%, #d2e5f0 100%)"
      : "linear-gradient(180deg, #f3ebda 0%, #e4d6b8 100%)";
    dock.style.setProperty("background", lightBg, "important");
    dock.style.setProperty("color", "#211a12", "important");
  } else {
    const darkBg = activeTheme === "gothic" ? "linear-gradient(180deg, #16101b 0%, #0d0911 100%)"
      : activeTheme === "cyberpunk" ? "linear-gradient(180deg, #090f1d 0%, #050811 100%)"
      : activeTheme === "anatomical" ? "linear-gradient(180deg, #121a22 0%, #0c1218 100%)"
      : "linear-gradient(180deg, #1c161a 0%, #120f13 100%)";
    dock.style.setProperty("background", darkBg, "important");
    dock.style.setProperty("color", "#ece5d8", "important");
  }
  applyVitalsSheetTheme(root, { themeId: activeTheme, colorMode, gmCfg });
  winContent.style.setProperty(
    "grid-template-columns",
    hideLeftDockForExpanded ? "0px minmax(0, 1fr)" : (collapsed ? "36px minmax(0, 1fr)" : "292px minmax(0, 1fr)"),
    "important"
  );

  // Ensure expanded full-screen summary has generous width (~940px+) on open when viewport permits
  if (expandedActive && typeof app.setPosition === "function") {
    const curW = Math.round(root.getBoundingClientRect?.().width || Number(app.position?.width) || 820);
    const maxW = Math.max(820, (window.innerWidth || 1280) - 32);
    if (curW < 920 && maxW >= 920) {
      queueMicrotask(() => { try { app.setPosition({ width: Math.min(maxW, 980) }); } catch (e) {} });
    }
  }

  dock.innerHTML = buildPaperDollInnerHtml(actor, state, equipData, { collapsed, selectedRegionId, gmCfg, colorMode });

  // Move equipped gear visually out of PF1e's native Inventory list
  filterEquippedInventoryRows(root, actor, equipData, gmCfg);

  // Helper: inline click-to-edit numeric value directly in place (without altering Max HP!)
  const startInlineNumberEdit = (spanEl, currentVal, { min = -99999, max = 99999, onCommit }) => {
    if (!spanEl || spanEl.dataset.editing === "1") return;
    spanEl.dataset.editing = "1";
    const inp = document.createElement("input");
    inp.type = "number";
    inp.className = "va-inline-hp-input";
    inp.value = String(currentVal);
    inp.min = String(min);
    inp.max = String(max);
    inp.step = "1";
    spanEl.replaceWith(inp);
    inp.focus();
    inp.select();

    let finished = false;
    const commit = async (save) => {
      if (finished) return;
      finished = true;
      const parsed = parseInt(inp.value, 10);
      if (save && Number.isFinite(parsed) && parsed !== currentVal) {
        await onCommit(parsed);
      } else {
        injectPaperDollPanel(app, root);
      }
    };
    inp.addEventListener("click", (e) => e.stopPropagation());
    inp.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); commit(true); }
      else if (e.key === "Escape") { e.preventDefault(); commit(false); }
    });
    inp.addEventListener("blur", () => commit(true));
  };

  // ── Bind Dock Interactions ──
  const cycleVisualTheme = async () => {
    const order = ["basic", "anatomical", "cyberpunk", "gothic"];
    const cur = getActiveVisualTheme(gmCfg);
    const next = order[(order.indexOf(cur) + 1) % order.length];
    try { await game.settings.set(MODULE_ID, "paperDollTheme", next); } catch (e) {}
    syncGlobalAndOpenSheetThemes(gmCfg);
    injectPaperDollPanel(app, root);
  };

  const toggleExpandedLayout = async () => {
    const next = expandedActive ? "docked" : "expanded";
    try { await game.settings.set(MODULE_ID, "paperDollLayoutMode", next); } catch (e) {}
    // If entering Expanded mode while on another tab, smoothly jump to Summary tab so user sees it right away!
    if (next === "expanded" && !isSummaryTabActive) {
      root.querySelector('nav.sheet-navigation [data-tab="summary"], .sheet-navigation [data-tab="summary"]')?.click();
    }
    injectPaperDollPanel(app, root);
  };

  const toggleColorMode = async () => {
    const next = colorMode === "dark" ? "light" : "dark";
    try { await game.settings.set(MODULE_ID, "paperDollColorMode", next); } catch (e) {}
    syncGlobalAndOpenSheetThemes(gmCfg);
    injectPaperDollPanel(app, root);
  };

  dock.querySelector(".va-expand-mode-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    await toggleExpandedLayout();
  });

  dock.querySelector(".va-theme-cycle-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    await cycleVisualTheme();
  });

  dock.querySelector(".va-color-mode-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    await toggleColorMode();
  });

  dock.querySelector(".va-triggers-btn")?.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    openVitalsTriggersDialog(actor);
  });

  // Mount or unmount the Full-Screen Expanded Vitals Summary Takeover inside `.tab.summary`!
  renderExpandedSummaryTakeover(app, root, actor, state, equipData, {
    expandedActive,
    activeTheme,
    colorMode,
    selectedRegionId,
    gmCfg,
    onSelectRegion: (rId) => {
      _selectedRegionByActor.set(actor.id, rId);
      injectPaperDollPanel(app, root);
    },
    onCycleTheme: cycleVisualTheme,
    onToggleColorMode: toggleColorMode,
    onToggleExpanded: toggleExpandedLayout,
    onOpenTriggers: () => openVitalsTriggersDialog(actor),
    onOpenPreset: () => openActorAnatomyPresetDialog(actor),
    onPromptNumber: promptNumberDialog,
    onStartInlineEdit: startInlineNumberEdit,
    onRefresh: () => injectPaperDollPanel(app, root)
  });

  dock.querySelector(".va-edit-gen-hp")?.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    startInlineNumberEdit(ev.currentTarget, state.genHp.value, {
      min: -9999,
      max: state.genHp.max,
      onCommit: async (val) => { await setActorGeneralHpDirect(actor, val); }
    });
  });

  dock.querySelectorAll(".va-edit-limb-hp").forEach(el => {
    el.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const rId = el.dataset.region;
      const reg = state.regionMap[rId];
      if (!reg) return;
      startInlineNumberEdit(el, reg.hp, {
        min: reg.negFloor,
        max: reg.effectiveMax,
        onCommit: async (val) => { await setLimbHpDirect(actor, rId, val); }
      });
    });
  });

  dock.querySelector(".va-repair-armor-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    await repairArmorSections(actor, null);
    injectPaperDollPanel(app, root);
  });
  dock.querySelector(".va-toggle-collapse-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const next = !collapsed;
    try { await game.settings.set(MODULE_ID, "paperDollCollapsed", next); } catch (e) {}
    if (typeof app.setPosition === "function") {
      const curW = Math.round(root.getBoundingClientRect?.().width || Number(app.position?.width) || 800);
      const maxW = Math.max(820, (window.innerWidth || 1280) - 32);
      const nextW = next ? Math.max(760, curW - 238) : Math.min(maxW, curW + 238);
      try { app.setPosition({ width: nextW }); } catch (e) {}
    }
    injectPaperDollPanel(app, root);
  });

  dock.querySelector(".va-gm-cfg-btn")?.addEventListener("click", () => {
    game.vitalAnatomy?.openSettings?.();
  });

  dock.querySelector(".va-preset-btn")?.addEventListener("click", () => {
    openActorAnatomyPresetDialog(actor);
  });

  dock.querySelector(".va-fast-heal-btn")?.addEventListener("click", async () => {
    const amt = await promptNumberDialog(
      `💤 Fast Healing / Rest — ${actor.name}`,
      "HP restored to General HP AND every damaged body region (capped cleanly at current max):",
      state.isD200 ? 50 : 5
    );
    if (amt) await applyFastHealingOrRestToAnatomy(actor, amt, { mode: "Fast Healing / Rest" });
  });

  // Select body region (from either SVG silhouette or region HP chips)
  dock.querySelectorAll("[data-region]").forEach(el => {
    if (el.tagName === "BUTTON" || el.classList.contains("va-edit-limb-hp")) return;
    el.addEventListener("click", (ev) => {
      if (ev.target.closest(".va-edit-limb-hp, .va-inline-hp-input")) return;
      ev.stopPropagation();
      const rId = el.dataset.region;
      if (!rId || !state.regionMap[rId]) return;
      _selectedRegionByActor.set(actor.id, _selectedRegionByActor.get(actor.id) === rId ? null : rId);
      injectPaperDollPanel(app, root);
    });
  });

  // Region quick-action buttons
  dock.querySelector(".va-dmg-region-btn")?.addEventListener("click", async (ev) => {
    const rId = ev.currentTarget.dataset.region;
    const reg = state.regionMap[rId];
    if (!reg) return;
    const amt = await promptNumberDialog(
      `🩸 Damage ${reg.label} — ${actor.name}`,
      `Targeted damage to ${reg.label} (applies to both General HP & ${reg.label}):`,
      state.isD200 ? 40 : 4
    );
    if (amt) await applyTargetedLimbDamage(actor, rId, amt, { sourceLabel: "Manual Targeted Damage" });
  });

  dock.querySelector(".va-heal-region-btn")?.addEventListener("click", async (ev) => {
    const rId = ev.currentTarget.dataset.region;
    const reg = state.regionMap[rId];
    if (!reg) return;
    const amt = await promptNumberDialog(
      `💚 Heal ${reg.label} — ${actor.name}`,
      `Targeted healing for ${reg.label} (overflow past ${reg.effectiveMax} HP rolls into General HP):`,
      state.isD200 ? 40 : 4
    );
    if (amt) await applyTargetedLimbHealing(actor, rId, amt, { sourceLabel: "Targeted Healing" });
  });

  dock.querySelector(".va-stab-region-btn")?.addEventListener("click", async (ev) => {
    const rId = ev.currentTarget.dataset.region;
    await stabilizeLimb(actor, rId, { sourceLabel: "Stabilized / Bandaged" });
  });

  dock.querySelector(".va-clear-cw-region-btn")?.addEventListener("click", async (ev) => {
    const rId = ev.currentTarget.dataset.region;
    await clearRegionCriticalWounds(actor, rId);
  });

  dock.querySelector(".va-clear-all-cw-btn")?.addEventListener("click", async () => {
    await clearRegionCriticalWounds(actor, null);
  });

  dock.querySelectorAll(".va-trauma-region-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const rId = ev.currentTarget.dataset.region;
      await rollLimbTraumaSave(actor, rId);
    });
  });

  // Equipped Gear Slot Interactions (Click to Use/Attack, Right-Click to Open Sheet, × to Unequip)
  dock.querySelectorAll(".va-slot-tile.is-filled").forEach(tile => {
    const itemId = tile.dataset.itemId;
    const item = actor.items.get(itemId);
    if (!item) return;

    tile.addEventListener("click", (ev) => {
      if (ev.target.closest(".va-unequip-btn")) return;
      if (item.type === "weapon" || item.hasAction) {
        if (typeof item.use === "function") item.use();
        else item.sheet?.render(true);
      } else {
        item.sheet?.render(true);
      }
    });

    tile.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      item.sheet?.render(true);
    });
  });

  dock.querySelectorAll(".va-unequip-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const item = actor.items.get(btn.dataset.itemId);
      if (item) await item.update({ "system.equipped": false });
    });
  });

  // Drag & Drop from Inventory (or Compendium!) directly onto the Paper Doll to Equip!
  dock.addEventListener("dragover", (ev) => {
    ev.preventDefault();
    dock.classList.add("is-dragover");
  });
  dock.addEventListener("dragleave", () => dock.classList.remove("is-dragover"));
  dock.addEventListener("drop", async (ev) => {
    ev.preventDefault();
    dock.classList.remove("is-dragover");
    if (!actor.isOwner && !game.user?.isGM) return;

    let dropData = null;
    try {
      const TE = foundry.applications?.ux?.TextEditor?.implementation || globalThis.TextEditor;
      dropData = TE?.getDragEventData ? TE.getDragEventData(ev) : JSON.parse(ev.dataTransfer?.getData("text/plain") || "{}");
    } catch (e) {}
    if (!dropData) return;

    try {
      const doc = dropData.uuid ? await fromUuid(dropData.uuid) : null;
      if (!doc) return;
      if (doc.parent?.id === actor.id) {
        await doc.update({ "system.equipped": true });
        ui.notifications?.info(`🛡️ Equipped ${doc.name} onto Paper Doll.`);
      } else if (doc.documentName === "Item") {
        const obj = doc.toObject();
        delete obj._id;
        obj.system = obj.system || {};
        obj.system.equipped = true;
        await actor.createEmbeddedDocuments("Item", [obj]);
        ui.notifications?.info(`🛡️ Added & equipped ${obj.name} onto Paper Doll.`);
      }
    } catch (err) {
      console.warn(`[${MODULE_ID}] Paper-doll drop error:`, err);
    }
  });
}
