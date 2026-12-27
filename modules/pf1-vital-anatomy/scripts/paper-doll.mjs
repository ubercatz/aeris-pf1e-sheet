/**
 * @file modules/pf1-vital-anatomy/scripts/paper-doll.mjs
 * Docked Left-Hand Paper-Doll Equipped Gear Container & Interactive Body Region Health Panel
 * for PF1e v12 Actor Sheets (Foundry v14.371 — Vanilla ES Module, Native DOM, Zero jQuery).
 */

import {
  MODULE_ID,
  D200_MODULE_ID,
  ANATOMY_PRESETS,
  getAnatomyGmConfig
} from "./anatomy-config.mjs";
import {
  computeActorAnatomyState,
  applyTargetedLimbDamage,
  applyTargetedLimbHealing,
  applyFastHealingOrRestToAnatomy,
  stabilizeLimb,
  rollLimbTraumaSave,
  saveActorAnatomyRegions
} from "./anatomy-engine.mjs";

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

function getRegionColor(reg) {
  if (!reg) return "#3d4a5e";
  if (reg.state === "debilitated") return "#8e1c1c";
  if (reg.state === "crippled") return "#d94336";
  if (reg.state === "injured") {
    return reg.severity >= 0.6 ? "#e67e22" : "#f1c40f";
  }
  return "#2ecc71";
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

function buildHumanoidSvgHtml(state, selectedRegionId) {
  const regColor = (id) => getRegionColor(state.regionMap[id]);
  const regCls = (id) => {
    const r = state.regionMap[id];
    const parts = ["va-svg-part"];
    if (!r) parts.push("is-absent");
    if (selectedRegionId === id) parts.push("is-selected");
    if (r?.needsTraumaSave) parts.push("is-bleeding");
    return parts.join(" ");
  };
  const regTip = (id) => {
    const r = state.regionMap[id];
    if (!r) return "";
    return `${r.label}: ${r.hp}/${r.effectiveMax} HP (Floor ${r.negFloor}) — ${r.statusLabel}`;
  };

  return `
    <svg class="va-body-svg" viewBox="0 0 120 185" xmlns="http://www.w3.org/2000/svg">
      <!-- Head -->
      <g class="${regCls("head")}" data-region="head">
        <title>${escHtml(regTip("head"))}</title>
        <circle cx="60" cy="22" r="15" fill="${regColor("head")}" />
      </g>
      <!-- Torso -->
      <g class="${regCls("torso")}" data-region="torso">
        <title>${escHtml(regTip("torso"))}</title>
        <rect x="40" y="41" width="40" height="58" rx="9" fill="${regColor("torso")}" />
      </g>
      <!-- Left Arm (Viewer Left = Character Right Arm, Viewer Right = Character Left Arm) -->
      <g class="${regCls("rightArm")}" data-region="rightArm">
        <title>${escHtml(regTip("rightArm"))}</title>
        <rect x="17" y="43" width="18" height="54" rx="7" fill="${regColor("rightArm")}" />
      </g>
      <g class="${regCls("leftArm")}" data-region="leftArm">
        <title>${escHtml(regTip("leftArm"))}</title>
        <rect x="85" y="43" width="18" height="54" rx="7" fill="${regColor("leftArm")}" />
      </g>
      <!-- Legs -->
      <g class="${regCls("rightLeg")}" data-region="rightLeg">
        <title>${escHtml(regTip("rightLeg"))}</title>
        <rect x="40" y="103" width="18" height="72" rx="7" fill="${regColor("rightLeg")}" />
      </g>
      <g class="${regCls("leftLeg")}" data-region="leftLeg">
        <title>${escHtml(regTip("leftLeg"))}</title>
        <rect x="62" y="103" width="18" height="72" rx="7" fill="${regColor("leftLeg")}" />
      </g>
    </svg>
  `;
}

function buildPaperDollInnerHtml(actor, state, equipData, { collapsed = false, selectedRegionId = null } = {}) {
  const canEdit = Boolean(actor.isOwner || game.user?.isGM);
  const isGM = Boolean(game.user?.isGM);
  const selectedReg = selectedRegionId ? state.regionMap[selectedRegionId] : null;

  if (collapsed) {
    const injuredCount = state.regions.filter(r => r.state !== "healthy").length;
    const bleedingCount = state.regions.filter(r => r.needsTraumaSave).length;
    return `
      <div class="va-collapsed-rail">
        <button type="button" class="va-toggle-collapse-btn" title="Expand Vital Anatomy & Paper Doll Panel">»</button>
        <div class="va-rail-label" title="Vital Anatomy & Paper Doll">ANATOMY</div>
        ${bleedingCount > 0 ? `<span class="va-rail-dot is-bleeding" title="${bleedingCount} Bleeding Limb(s)!">🩸${bleedingCount}</span>` : injuredCount > 0 ? `<span class="va-rail-dot is-injured" title="${injuredCount} Injured Region(s)">⚠️${injuredCount}</span>` : `<span class="va-rail-dot is-ok" title="All Regions Intact">✓</span>`}
        <span class="va-rail-eq" title="${equipData.allEquippedIds.size} Equipped Items">🛡️${equipData.allEquippedIds.size}</span>
      </div>
    `;
  }

  const slot = (k, lbl) => buildSlotTileHtml(k, lbl, equipData.slots[k], canEdit);

  const regionChipsHtml = state.regions.map(r => {
    const col = getRegionColor(r);
    const barPct = r.hp <= 0
      ? Math.min(100, Math.round((Math.abs(r.hp) / Math.max(1, Math.abs(r.negFloor))) * 100))
      : Math.min(100, Math.round((r.hp / Math.max(1, r.effectiveMax)) * 100));
    const isSel = selectedRegionId === r.id;
    return `
      <div class="va-region-chip ${isSel ? "is-selected" : ""} ${r.needsTraumaSave ? "is-bleeding" : ""}" data-region="${r.id}" title="${escHtml(r.label)}: ${r.hp}/${r.effectiveMax} HP (Base ${r.baseMax}, Floor ${r.negFloor}) — ${escHtml(r.statusLabel)}">
        <div class="va-region-chip-top">
          <strong>${escHtml(r.shortLabel)}${r.needsTraumaSave ? " 🩸" : r.stabilized ? " 🩹" : ""}</strong>
          <span style="color:${col}; font-weight:700;">${r.hp}/${r.effectiveMax}</span>
        </div>
        <div class="va-region-bar ${r.hp <= 0 ? "is-neg" : ""}">
          <div style="width:${barPct}%; background:${col};"></div>
        </div>
      </div>
    `;
  }).join("");

  const activeDebuffPills = Object.entries(state.totalPenalties || {})
    .map(([k, v]) => `<span class="va-debuff-pill">${k.toUpperCase()} ${v > 0 ? "+" : ""}${v}${k === "speedPct" ? "%" : ""}</span>`)
    .join("");

  return `
    <div class="va-pd-header">
      <div class="va-pd-title">
        <span>🦴 Vital Anatomy</span>
        <span class="va-pd-mode-pill">${state.isD200 ? "D200" : "PF1e"}</span>
      </div>
      <div class="va-pd-header-btns">
        ${canEdit && !state.immune ? `<button type="button" class="va-mini-icon-btn va-fast-heal-btn" title="Apply Fast Healing / Regeneration / Rest to General HP + All Damaged Limbs">💤</button>` : ""}
        ${(isGM || canEdit) ? `<button type="button" class="va-mini-icon-btn va-preset-btn" title="Configure Creature Anatomy Preset / Immunity">🧬</button>` : ""}
        ${isGM ? `<button type="button" class="va-mini-icon-btn va-gm-cfg-btn" title="Open GM Vital Anatomy Control Center">⚙️</button>` : ""}
        <button type="button" class="va-mini-icon-btn va-toggle-collapse-btn" title="Collapse Paper-Doll Panel">«</button>
      </div>
    </div>

    ${state.immune ? `
      <div class="va-immune-banner">
        🛡️ <strong>Vital Anatomy Immune</strong><br/>
        <span>This creature has no targetable vital regions (${escHtml(state.presetId)}).</span>
      </div>
    ` : `
      <div class="va-anatomy-stage">
        <div class="va-silhouette-wrap">
          ${buildHumanoidSvgHtml(state, selectedRegionId)}
        </div>
        <div class="va-region-grid">
          ${regionChipsHtml}
        </div>
      </div>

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
            <span style="color:${getRegionColor(selectedReg)}; font-weight:700;">${selectedReg.hp} / ${selectedReg.effectiveMax} HP</span>
          </div>
          <div class="va-ri-sub">
            ${escHtml(selectedReg.statusLabel)} · Base Cap: ${selectedReg.baseMax} · Neg Floor: <strong>${selectedReg.negFloor}</strong> · Called Shot: <strong>${selectedReg.calledShotPenalty}</strong>
          </div>
          ${Object.keys(selectedReg.activePenalties).length ? `
            <div class="va-ri-pens">Penalties: ${Object.entries(selectedReg.activePenalties).map(([k, v]) => `${k.toUpperCase()} ${v}${k === "speedPct" ? "%" : ""}`).join(" · ")}</div>
          ` : ""}
          ${canEdit ? `
            <div class="va-ri-actions">
              <button type="button" class="va-ri-btn va-dmg-region-btn" data-region="${selectedReg.id}">🩸 Damage</button>
              <button type="button" class="va-ri-btn va-heal-region-btn" data-region="${selectedReg.id}">💚 Heal</button>
              ${selectedReg.hp < 0 && selectedReg.hp > selectedReg.negFloor ? `
                <button type="button" class="va-ri-btn va-stab-region-btn" data-region="${selectedReg.id}">🩹 Stabilize</button>
                <button type="button" class="va-ri-btn va-trauma-region-btn" data-region="${selectedReg.id}">🎲 Save</button>
              ` : ""}
            </div>
          ` : ""}
        </div>
      ` : `<div class="va-ri-hint">Click any body region to damage, heal, stabilize, or roll trauma saves.</div>`}
    `}

    <div class="va-gear-section">
      <div class="va-gear-heading">
        <span>🛡️ Worn Gear &amp; Weapons (${equipData.allEquippedIds.size})</span>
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

  new DialogV2({
    window: { title: `🧬 Anatomy Preset — ${actor.name}`, icon: "fas fa-dna" },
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
          <label style="font-weight:700; display:block; margin-bottom:3px;">Vital Anatomy Immunity Override</label>
          <select name="immune" style="width:100%;">
            <option value="auto" ${curImmune === "auto" ? "selected" : ""}>Use Global GM Immunity Rules</option>
            <option value="false" ${curImmune === "false" ? "selected" : ""}>Force Vulnerable (Has Vital Regions)</option>
            <option value="true" ${curImmune === "true" ? "selected" : ""}>Force Immune (No Vital Regions)</option>
          </select>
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
        label: "Save Anatomy",
        default: true,
        callback: async (_ev, _btn, dlg) => {
          const preset = dlg.element.querySelector('select[name="preset"]')?.value || "auto";
          const imm = dlg.element.querySelector('select[name="immune"]')?.value || "auto";
          const resetHp = Boolean(dlg.element.querySelector('input[name="resetHp"]')?.checked);

          if (preset === "auto") await actor.unsetFlag(MODULE_ID, "preset");
          else await actor.setFlag(MODULE_ID, "preset", preset);

          if (imm === "auto") await actor.unsetFlag(MODULE_ID, "immune");
          else await actor.setFlag(MODULE_ID, "immune", imm === "true");

          if (resetHp) {
            await saveActorAnatomyRegions(actor, {});
          }
          actor.sheet?.render(false);
        }
      },
      { action: "cancel", label: "Cancel" }
    ]
  }).render({ force: true });
}

/**
 * Hides equipped gear rows from PF1e's native Inventory list so they live cleanly inside the left Paper-Doll panel,
 * while inserting a 1-click toggle bar in case a player wants to peek at them in list view.
 */
function filterEquippedInventoryRows(root, actor, equipData, gmCfg) {
  if (gmCfg.hideEquippedFromInventory === false) return;
  const invTab = root.querySelector('.tab.inventory, .tab[data-tab="inventory"], section[data-tab="inventory"]');
  if (!invTab) return;

  const showInList = Boolean(_showEquippedInListByActor.get(actor.id));
  let hiddenCount = 0;

  invTab.querySelectorAll("li.item[data-item-id], tr[data-item-id], .item-list .item[data-item-id]").forEach(row => {
    const id = row.dataset.itemId;
    if (!id || !equipData.allEquippedIds.has(id)) {
      row.classList.remove("va-moved-to-paperdoll");
      return;
    }
    if (!showInList) {
      row.classList.add("va-moved-to-paperdoll");
      hiddenCount++;
    } else {
      row.classList.remove("va-moved-to-paperdoll");
    }
  });

  invTab.querySelector(".va-inv-moved-banner")?.remove();
  if (equipData.allEquippedIds.size > 0) {
    const banner = document.createElement("div");
    banner.className = "va-inv-moved-banner";
    banner.innerHTML = `
      <span>🛡️ <strong>${equipData.allEquippedIds.size}</strong> equipped item${equipData.allEquippedIds.size === 1 ? "" : "s"} ${showInList ? "shown in both Paper Doll & Inventory" : "moved to the left Paper-Doll Panel"}</span>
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
  winContent.style.setProperty("grid-template-columns", collapsed ? "36px minmax(0, 1fr)" : "274px minmax(0, 1fr)", "important");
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

  let dock = winContent.querySelector(":scope > .va-paperdoll-dock");
  if (!dock) {
    dock = document.createElement("aside");
    dock.className = "va-paperdoll-dock";
    winContent.prepend(dock);
  }
  dock.classList.toggle("is-collapsed", collapsed);
  dock.style.setProperty("grid-column", "1", "important");
  dock.style.setProperty("grid-row", "1 / -1", "important");
  dock.innerHTML = buildPaperDollInnerHtml(actor, state, equipData, { collapsed, selectedRegionId });

  // Move equipped gear visually out of PF1e's native Inventory list
  filterEquippedInventoryRows(root, actor, equipData, gmCfg);

  // ── Bind Dock Interactions ──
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
    if (el.tagName === "BUTTON") return;
    el.addEventListener("click", (ev) => {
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

  dock.querySelector(".va-trauma-region-btn")?.addEventListener("click", async (ev) => {
    const rId = ev.currentTarget.dataset.region;
    await rollLimbTraumaSave(actor, rId);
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
