/**
 * @file scripts/item-variance-inspector.mjs
 * Tasteful, Non-Obnoxious D200 Roll Variance Engine & Sheet Standout Badges.
 *
 * - Provides `rollItemVarianceProfile()` for rolling independent granular D200 stats on
 *   Vendor Gamble stock, Monster Drops, and Crafted Gear.
 * - Stores a structured `flags["pf1-altsheet-reworked"].varianceProfile` on the item.
 * - Injects a subtle, color-coded quality pill (`★ 92%`, `◆ 78%`, `▼ 24%`) with hover breakdown
 *   onto Actor Inventory rows, and a clean collapsible Roll Variance Strip on Item Sheets.
 */

import { computeItemWearState, applyFieldPatchToItem, getGearWearConfig } from "./gear-wear.mjs";

export const MODULE_ID = "pf1-altsheet-reworked";

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Maps a normalized percentile (0..100) to a tasteful visual tier color, symbol, and label.
 */
export function getVarianceVisualMeta(pct, qualityLabel = "") {
  const n = Math.max(0, Math.min(100, Math.round(Number(pct ?? 50))));
  if (n >= 90) return { symbol: "★", color: "#f5c542", bg: "rgba(245,197,66,0.16)", border: "rgba(245,197,66,0.55)", label: qualityLabel || "Masterpiece" };
  if (n >= 75) return { symbol: "◆", color: "#c39bd3", bg: "rgba(155,89,182,0.18)", border: "rgba(195,155,211,0.5)", label: qualityLabel || "Superior" };
  if (n >= 55) return { symbol: "▲", color: "#58d68d", bg: "rgba(46,204,113,0.15)", border: "rgba(88,214,141,0.45)", label: qualityLabel || "Fine" };
  if (n >= 35) return { symbol: "•", color: "#aeb6bf", bg: "rgba(174,182,191,0.12)", border: "rgba(174,182,191,0.35)", label: qualityLabel || "Standard" };
  return { symbol: "▼", color: "#ec7063", bg: "rgba(231,76,60,0.15)", border: "rgba(236,112,99,0.45)", label: qualityLabel || "Flawed" };
}

/**
 * Converts a crafting tier (-4..+4 or -5..+5) into a clean 0..100 percentile.
 */
export function tierToPercentile(tier, maxTier = 4) {
  const clamped = Math.max(-maxTier, Math.min(maxTier, Number(tier || 0)));
  return Math.max(5, Math.min(99, Math.round(((clamped + maxTier) / (maxTier * 2)) * 90 + 5)));
}

/**
 * Builds a structured varianceProfile object ready to save into
 * `flags["pf1-altsheet-reworked"].varianceProfile`.
 */
export function buildVarianceProfile({
  source = "Crafted",
  overallTier = 0,
  qualityLabel = "",
  facets = []
} = {}) {
  const cleanFacets = (facets || []).map(f => {
    const pct = Number.isFinite(Number(f.pct)) ? Math.max(1, Math.min(99, Math.round(Number(f.pct)))) : tierToPercentile(f.tier ?? overallTier);
    return {
      key: String(f.key || f.label || "stat").toLowerCase().replace(/[^a-z0-9]+/g, "_"),
      label: String(f.label || "Stat"),
      value: String(f.value ?? ""),
      range: String(f.range ?? ""),
      tier: Number(f.tier ?? 0),
      pct
    };
  });
  const avgPct = cleanFacets.length > 0
    ? Math.round(cleanFacets.reduce((a, f) => a + f.pct, 0) / cleanFacets.length)
    : tierToPercentile(overallTier);
  const meta = getVarianceVisualMeta(avgPct, qualityLabel);
  return {
    v: 1,
    source,
    overallTier: Number(overallTier || 0),
    overallPct: avgPct,
    qualityLabel: qualityLabel || meta.label,
    facets: cleanFacets
  };
}

/**
 * Rolls independent granular D200 stat variance onto a PF1e weapon, armor, shield,
 * magic item, potion, or wand payload (used by Vendor Mystery Gamble Stock & Monster Drops!).
 *
 * @param {object} itemData - Raw Foundry PF1e Item creation object (mutated copy returned).
 * @param {object} opts - { tierBias: -1..+2, baseEnh: 0..5, isD200: true, source: "Vendor Curio" }
 */
export function applyGranularRollVarianceToItem(itemData, {
  tierBias = 0,
  baseEnh = 0,
  isD200 = true,
  source = "Vendor Gamble"
} = {}) {
  const out = foundry.utils.deepClone(itemData);
  const scale = isD200 ? 10 : 1;
  out.system = out.system || {};

  // Weighted bell-curve independent roll (0..100) with subtle tierBias shift
  const rollPct = () => {
    const u = (Math.random() + Math.random()) / 2; // triangular bell centered at 0.5
    const shifted = Math.max(0.03, Math.min(0.99, u + (tierBias * 0.08)));
    return Math.round(shifted * 100);
  };
  const pctToTier = (pct) => {
    if (pct >= 93) return 4;
    if (pct >= 80) return 3;
    if (pct >= 64) return 2;
    if (pct >= 50) return 1;
    if (pct >= 35) return -1;
    if (pct >= 18) return -2;
    if (pct >= 7) return -3;
    return -4;
  };
  const pctToMult = (pct) => Number((0.75 + (pct / 100) * 0.50).toFixed(3)); // 0.75x .. 1.25x

  const facets = [];
  const type = String(out.type || "").toLowerCase();
  const isWeapon = type === "weapon";
  const isArmor = type === "armor" || type === "shield" || out.system?.armor !== undefined;

  // 1. Durability (Hardness & HP)
  const hardPct = rollPct();
  const hpPct = rollPct();
  const baseHard = Number(typeof out.system.hardness === "object" ? out.system.hardness?.value : out.system.hardness) || (10 * scale);
  const scaledHard = (isD200 && baseHard < 20) ? baseHard * 10 : baseHard;
  const finalHard = Math.max(1, Math.round(scaledHard * pctToMult(hardPct)));
  out.system.hardness = finalHard;

  const rawHp = Number(out.system.hp?.base ?? out.system.hp?.max ?? (isArmor ? 30 * scale : 10 * scale));
  const scaledHp = (isD200 && rawHp < 20) ? rawHp * 10 : rawHp;
  const finalHp = Math.max(scale, Math.round(scaledHp * pctToMult(hpPct)));
  out.system.hp = { base: finalHp, offset: 0 };
  facets.push({ key: "hardness", label: "Hardness", value: String(finalHard), range: `${Math.round(scaledHard * 0.75)}–${Math.round(scaledHard * 1.25)}`, tier: pctToTier(hardPct), pct: hardPct });
  facets.push({ key: "hp", label: "Integrity (HP)", value: `${finalHp} HP`, range: `${Math.round(scaledHp * 0.75)}–${Math.round(scaledHp * 1.25)}`, tier: pctToTier(hpPct), pct: hpPct });

  // 2. Weight & Balance
  const wtPct = rollPct();
  const rawWt = Number(out.system.weight?.value ?? 2);
  if (rawWt > 0) {
    const wtFactor = 1.25 - ((wtPct / 100) * 0.45); // higher roll = lighter!
    const finalWt = Math.max(0.1, Number((rawWt * wtFactor).toFixed(2)));
    out.system.weight = { ...(out.system.weight || {}), value: finalWt };
    facets.push({ key: "weight", label: "Weight & Balance", value: `${finalWt} lbs`, range: `${(rawWt * 0.8).toFixed(1)}–${(rawWt * 1.25).toFixed(1)} lbs`, tier: pctToTier(wtPct), pct: wtPct });
  }

  // 3. Weapon-Specific Granular Crit Threat & Crit Mult
  const rawActions = out.system.actions;
  const actionsList = Array.isArray(rawActions) ? rawActions : (rawActions && typeof rawActions === "object" ? Object.values(rawActions) : []);
  if (isWeapon && actionsList.length > 0) {
    const critPct = rollPct();
    const multPct = rollPct();
    const critMultFactor = pctToMult(critPct);
    for (const act of actionsList) {
      act.ability = act.ability || {};
      let cBase = Number(act.ability.critRange ?? act.critRange ?? (isD200 ? 191 : 20));
      if (isD200 && cBase <= 20) cBase = (cBase * 10) - 9;
      const shift = isD200 ? Math.round((critMultFactor - 1.0) * 32) : (critPct >= 88 ? 1 : critPct <= 12 ? -1 : 0);
      const finalCrit = isD200 ? Math.min(199, Math.max(150, cBase - shift)) : Math.min(20, Math.max(15, cBase - shift));
      act.ability.critRange = finalCrit;
      let fMult = Number(act.ability.critMult ?? act.critMult ?? 2);
      if (multPct >= 92) fMult += 1;
      else if (multPct <= 8 && fMult > 2) fMult -= 1;
      act.ability.critMult = fMult;
    }
    const firstCrit = actionsList[0]?.ability?.critRange ?? (isD200 ? 191 : 20);
    const firstMult = actionsList[0]?.ability?.critMult ?? 2;
    facets.push({ key: "crit_range", label: "Crit Threat", value: `${firstCrit}–${isD200 ? 200 : 20}`, range: isD200 ? "183–199" : "19–20", tier: pctToTier(critPct), pct: critPct });
    facets.push({ key: "crit_mult", label: "Crit Multiplier", value: `×${firstMult}`, range: "×2–×3+", tier: pctToTier(multPct), pct: multPct });
  }

  // 4. Armor-Specific Granular AC & ACP
  if (isArmor && out.system.armor) {
    const acPct = rollPct();
    const acpPct = rollPct();
    const rawAc = Number(out.system.armor.value || 1);
    const scaledAc = (isD200 && rawAc < 20) ? rawAc * 10 : rawAc;
    const finalAc = Math.max(1, Math.round(scaledAc * (0.85 + (acPct / 100) * 0.30)));
    out.system.armor.value = finalAc;
    const rawAcp = Number(out.system.armor.acp || 0);
    const scaledAcp = (isD200 && Math.abs(rawAcp) < 15 && rawAcp !== 0) ? rawAcp * 10 : rawAcp;
    const finalAcp = scaledAcp === 0 ? 0 : Math.min(0, Math.round(scaledAcp * (1.20 - (acpPct / 100) * 0.40)));
    out.system.armor.acp = finalAcp;
    facets.push({ key: "armor_ac", label: "Armor AC", value: `+${finalAc}`, range: `+${Math.round(scaledAc * 0.85)}–+${Math.round(scaledAc * 1.15)}`, tier: pctToTier(acPct), pct: acPct });
    facets.push({ key: "armor_acp", label: "Mobility (ACP)", value: `${finalAcp}`, range: "Lighter is better", tier: pctToTier(acpPct), pct: acpPct });
  }

  // 5. Granular Enhancement / Resonance Variance (if magic item or +enh!)
  const enhLevel = Math.max(0, Number(baseEnh || 0));
  if (enhLevel > 0) {
    const enhPct = rollPct();
    const baseEnhScaled = enhLevel * scale;
    const spread = isD200 ? Math.max(3, Math.round(baseEnhScaled * 0.25)) : (enhPct >= 92 ? 1 : 0);
    const finalEnh = Math.max(1, Math.round(baseEnhScaled + ((enhPct - 50) / 50) * spread));
    out.system.enh = finalEnh;
    if (out.system.armor) out.system.armor.enh = finalEnh;
    facets.push({
      key: "enhancement",
      label: "Arcane Resonance",
      value: `+${finalEnh}`,
      range: `+${Math.max(1, baseEnhScaled - spread)}..+${baseEnhScaled + spread}`,
      tier: pctToTier(enhPct),
      pct: enhPct
    });
  }

  // 6. Wondrous / Equipment Changes Variance (if changes exist on rings/cloaks/belts!)
  if (Array.isArray(out.system.changes) && out.system.changes.length > 0 && !isWeapon && !isArmor) {
    const chPct = rollPct();
    const mult = 0.80 + (chPct / 100) * 0.40;
    for (const ch of out.system.changes) {
      const fNum = Number(ch.formula);
      if (Number.isFinite(fNum) && fNum !== 0) {
        const scaled = (isD200 && Math.abs(fNum) < 10) ? fNum * 10 : fNum;
        const varied = Math.max(1, Math.round(scaled * mult));
        ch.formula = String(varied);
        facets.push({
          key: `bonus_${ch.target || "stat"}`,
          label: `Enchant Bonus (${String(ch.target || "Stat").toUpperCase()})`,
          value: `+${varied}`,
          range: `+${Math.round(scaled * 0.8)}..+${Math.round(scaled * 1.2)}`,
          tier: pctToTier(chPct),
          pct: chPct
        });
      }
    }
  }

  const avgPct = facets.length ? Math.round(facets.reduce((a, f) => a + f.pct, 0) / facets.length) : 50;
  const overallTier = pctToTier(avgPct);
  const vis = getVarianceVisualMeta(avgPct);

  const prefixWord = avgPct >= 92 ? "Exquisite " : avgPct >= 78 ? "Superior " : avgPct >= 58 ? "Fine " : avgPct < 35 ? "Flawed " : "";
  if (prefixWord && !String(out.name || "").startsWith(prefixWord)) {
    out.name = `${prefixWord}${out.name}`;
  }

  const profile = buildVarianceProfile({
    source,
    overallTier,
    qualityLabel: vis.label,
    facets
  });

  out.flags = out.flags || {};
  out.flags[MODULE_ID] = {
    ...(out.flags[MODULE_ID] || {}),
    is10xScaled: Boolean(isD200),
    disable10xSheet: Boolean(isD200),
    disable10xCard: Boolean(isD200),
    varianceProfile: profile
  };

  return { itemData: out, profile };
}

/**
 * Extracts a varianceProfile from either our structured flag OR falls back gracefully
 * to legacy crafted tags on previously crafted items!
 */
export function readItemVarianceProfile(item) {
  if (!item) return null;
  const saved = item.flags?.[MODULE_ID]?.varianceProfile;
  if (saved && Array.isArray(saved.facets)) return saved;

  // Fallback for previously crafted v2.0–v2.7 items that stored Craft Quality tags
  const tags = Array.isArray(item.system?.tags) ? item.system.tags : [];
  const qTag = tags.find(t => /Craft Quality:\s*Tier\s*([+-]?\d+)/i.test(String(t)));
  if (!qTag) return null;
  const m = String(qTag).match(/Tier\s*([+-]?\d+)/i);
  const overallTier = m ? Number(m[1]) : 0;
  const facets = [];
  for (const t of tags) {
    const fm = String(t).match(/^([^:]+):\s*Tier\s*([+-]?\d+)/i);
    if (fm && !/Craft Quality/i.test(fm[1])) {
      const tr = Number(fm[2]);
      facets.push({ key: fm[1].toLowerCase(), label: fm[1].trim(), value: `Tier ${tr >= 0 ? `+${tr}` : tr}`, range: "", tier: tr, pct: tierToPercentile(tr) });
    }
  }
  return buildVarianceProfile({ source: "Crafted", overallTier, facets });
}

/**
 * Injects subtle, non-obnoxious quality pills (`★ 94%`) with rich hover tooltips
 * AND sleek mini durability bars beneath item names on PF1e v12 Actor Inventory sheets!
 */
export function injectInventoryVarianceBadges(app, html) {
  const actor = app?.actor || app?.document;
  if (!actor) return;
  const root = html instanceof HTMLElement ? html : html?.[0] || app?.element;
  if (!root) return;

  const durabilityTypes = new Set(["weapon", "armor", "shield", "equipment", "container"]);
  const rows = root.querySelectorAll("[data-item-id]");
  for (const row of rows) {
    const itemId = row.dataset.itemId;
    if (!itemId) continue;
    const item = actor.items?.get(itemId);
    if (!item) continue;

    // Locate the item name cell without breaking PF1e roll buttons
    const nameHost = row.querySelector(".item-name h4, .item-name .item-name-text, .item-name a, .item-name");
    if (!nameHost) continue;

    // 1. Variance Quality Pill (only on variance-rolled items)
    const profile = readItemVarianceProfile(item);
    if (profile && !nameHost.querySelector(".aeris-var-pill")) {
      const vis = getVarianceVisualMeta(profile.overallPct, profile.qualityLabel);
      const tipLines = [
        `${vis.symbol} ${profile.qualityLabel} (${profile.overallPct}th %ile · ${profile.source})`,
        ...profile.facets.map(f => `• ${f.label}: ${f.value}${f.range ? ` [${f.range}]` : ""} (${f.pct}%)`)
      ];

      const pill = document.createElement("span");
      pill.className = "aeris-var-pill";
      pill.title = tipLines.join("\n");
      pill.textContent = `${vis.symbol} ${profile.overallPct}%`;
      pill.style.cssText = `
        display:inline-flex; align-items:center; gap:2px; margin-left:5px; padding:0 5px;
        border-radius:9px; font-size:0.72em; font-weight:700; line-height:1.45;
        color:${vis.color}; background:${vis.bg}; border:1px solid ${vis.border};
        vertical-align:middle; cursor:help; letter-spacing:0.02em; white-space:nowrap;
      `;
      nameHost.appendChild(pill);
    }

    // 2. Sleek Mini Durability Bar directly beneath item name (with Combat Wear Marks locked-cap zone & 1-click Patch!)
    const wearCfg = getGearWearConfig();
    const wearState = computeItemWearState(item, wearCfg);
    const maxHp = wearState.baseMaxHp;
    const curHp = wearState.curHp;
    const isBroken = wearState.isBroken;
    const showBar = maxHp > 0 && (durabilityTypes.has(item.type) || curHp < maxHp || isBroken || wearState.hasMarks) && !item.flags?.[MODULE_ID]?.isCraftingProjectItem;
    const nameCell = row.querySelector(".item-name") || nameHost.parentElement;

    if (showBar && nameCell && !nameCell.querySelector(".aeris-mini-durability")) {
      const pct = wearState.curPct;
      const lockedPct = wearState.lockedPct;
      const barCol = (isBroken || pct <= 25) ? "#e74c3c" : pct <= 60 ? "#f39c12" : "#2ecc71";
      const barWrap = document.createElement("div");
      barWrap.className = "aeris-mini-durability";
      const tipParts = [`Durability: ${Math.max(0, curHp)} / ${wearState.effectiveCapHp} HP Cap (Base ${maxHp} · ${pct}%)`];
      if (wearState.hasMarks) {
        tipParts.push(`Wear Marks: ${wearState.marks}${wearState.patchedMarks > 0 ? ` (${wearState.patchedMarks} Patched)` : ""} — Locks ${wearState.lockedHp} HP until Field Patch or Workshop Repair`);
      }
      if (isBroken) tipParts.push("BROKEN");
      barWrap.title = tipParts.join("\n");
      barWrap.style.cssText = `
        display:flex; align-items:center; gap:5px; margin-top:2px; max-width:210px; pointer-events:auto;
      `;
      const markBadge = wearState.hasMarks
        ? `<span style="font-size:0.64em; padding:0 4px; border-radius:3px; background:${wearState.hasActivePatch ? "rgba(76,217,138,0.16)" : "rgba(231,76,60,0.18)"}; border:1px solid ${wearState.hasActivePatch ? "rgba(76,217,138,0.5)" : "rgba(231,76,60,0.5)"}; color:${wearState.hasActivePatch ? "#8cf2b8" : "#f5a59e"}; font-weight:700; white-space:nowrap;">${wearState.marks}M${wearState.hasActivePatch ? "·P" : ""}</span>`
        : "";
      const canPatchBtn = Boolean(wearCfg.patchEnabled !== false && wearState.canPatchMore && (actor.isOwner || globalThis.game?.user?.isGM));
      const patchBtnHtml = canPatchBtn
        ? `<button type="button" class="aeris-quick-patch-btn" data-item-id="${escHtml(item.id)}" title="5-Minute Field Patch (temporarily suppress up to ${wearCfg.patchSuppressMarks} Wear Marks)" style="padding:0 5px; font-size:0.64em; line-height:1.35; border-radius:3px; border:1px solid #4cd98a; background:rgba(76,217,138,0.14); color:#9ff5c2; cursor:pointer; font-weight:700; white-space:nowrap;">Patch</button>`
        : "";
      barWrap.innerHTML = `
        <div style="flex:1; height:4px; background:rgba(255,255,255,0.12); border-radius:2px; overflow:hidden; display:flex; min-width:44px;">
          <div style="width:${pct}%; height:100%; background:${barCol}; transition:width 0.2s ease;"></div>
          <div style="flex:1;"></div>
          ${lockedPct > 0 ? `<div style="width:${lockedPct}%; height:100%; background:repeating-linear-gradient(-45deg, rgba(231,76,60,0.72) 0 3px, rgba(50,14,14,0.9) 3px 6px); border-left:1px solid #e74c3c;"></div>` : ""}
        </div>
        <span style="font-size:0.65em; line-height:1; color:${isBroken || pct <= 25 ? "#ec7063" : "#9aa5b1"}; font-weight:${isBroken || pct < 100 ? "700" : "500"}; white-space:nowrap;">${Math.max(0, curHp)}/${wearState.hasMarks ? wearState.effectiveCapHp : maxHp}${isBroken ? " BRK" : ""}</span>
        ${markBadge}
        ${patchBtnHtml}
      `;
      barWrap.querySelector(".aeris-quick-patch-btn")?.addEventListener("click", async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const res = await applyFieldPatchToItem(actor, item);
        if (!res.ok && globalThis.ui?.notifications?.warn) {
          if (res.reason === "missing_kit") globalThis.ui.notifications.warn("Requires a Field Patch Kit or Whetstone in inventory.");
          else if (res.reason === "already_patched_max") globalThis.ui.notifications.info(`Already patched to max (${res.maxPatchable} marks suppressed).`);
        }
      });
      // Ensure nameCell stacks cleanly if it's flex-row
      const cs = typeof window !== "undefined" ? window.getComputedStyle(nameCell) : null;
      if (cs && cs.display === "flex" && cs.flexDirection === "row") {
        nameCell.style.flexWrap = "wrap";
        barWrap.style.flexBasis = "100%";
        barWrap.style.paddingLeft = nameCell.querySelector("img, .item-image") ? "30px" : "0";
      }
      nameCell.appendChild(barWrap);
    }
  }
}

/**
 * Injects a sleek, compact Roll Variance Profile card at the top of an Item Sheet
 * ONLY when the item actually carries rolled D200 variance.
 */
export function injectItemSheetVariancePanel(app, html) {
  const item = app?.item || app?.document;
  if (!item) return;
  const profile = readItemVarianceProfile(item);
  if (!profile) return;

  const root = html instanceof HTMLElement ? html : html?.[0] || app?.element;
  if (!root || root.querySelector(".aeris-item-variance-card")) return;

  const targetContainer = root.querySelector('.tab[data-tab="description"] .editor, .tab[data-tab="description"], .sheet-body .tab.active, .sheet-body');
  if (!targetContainer) return;

  const vis = getVarianceVisualMeta(profile.overallPct, profile.qualityLabel);
  const card = document.createElement("div");
  card.className = "aeris-item-variance-card";
  card.style.cssText = `
    margin:6px 0 8px 0; padding:7px 10px; border-radius:6px;
    background:rgba(16,20,29,0.88); border:1px solid ${vis.border};
    border-left:4px solid ${vis.color}; color:#e6ecf5; font-size:0.82em;
  `;

  const facetRows = (profile.facets || []).map(f => {
    const fVis = getVarianceVisualMeta(f.pct);
    return `
      <div style="display:grid; grid-template-columns: 1.2fr 0.9fr 1.2fr 42px; gap:6px; align-items:center; padding:2px 0;">
        <span style="color:#cfd8e3; font-weight:600;">${escHtml(f.label)}</span>
        <span style="color:${fVis.color}; font-weight:700;">${escHtml(f.value)}</span>
        <div style="height:6px; background:rgba(255,255,255,0.1); border-radius:3px; overflow:hidden;" title="${escHtml(f.range || "")}">
          <div style="width:${f.pct}%; height:100%; background:${fVis.color};"></div>
        </div>
        <span style="text-align:right; font-size:0.88em; color:${fVis.color}; font-weight:700;">${f.pct}%</span>
      </div>
    `;
  }).join("");

  card.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:${profile.facets?.length ? "5px" : "0"};">
      <strong style="color:${vis.color};">${vis.symbol} D200 Roll Variance: ${escHtml(profile.qualityLabel)} (${profile.overallPct}th %ile)</strong>
      <span style="font-size:0.85em; color:#9aa5b1;">Source: ${escHtml(profile.source)}</span>
    </div>
    ${facetRows}
  `;

  targetContainer.prepend(card);
}
