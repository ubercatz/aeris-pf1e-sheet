/**
 * @file scripts/gear-wear.mjs
 * Combat Gear Wear Marks & 5-Minute Field Patch Engine for D200 Core (`pf1-altsheet-reworked`).
 *
 * Design:
 * - Untargeted combat impacts add simple integer Wear Marks onto equipped Armor, Shields, and Weapons:
 *     * Untargeted Hit exceeding item Hardness -> +hitMarks (default 1) on Armor/Shield
 *     * Critical Hit taken -> +critMarks (default 2) on Armor/Shield (optionally ignores Hardness) & snaps active Field Patch
 *     * Natural Fumble (1-10 in D200 / 1 in 1x) -> +fumbleWeaponMarks (default 2) on Weapon & snaps active Field Patch
 * - Each unpatched Wear Mark reduces the item's Effective HP Cap (default -3% of Base Max HP per Mark,
 *   or Flat HP per Mark). Current HP is strictly capped at Effective HP Cap (`preUpdateItem` enforced)
 *   so Mending or sheet edits cannot restore HP above the locked cap until Marks are patched or repaired.
 * - 5-Minute Field Patch temporarily suppresses up to `patchSuppressMarks` (default 5) Marks and lifts
 *   Current HP up to the patched cap; underlying Marks stay on the item and snap back on a Crit/Fumble.
 * - Full Workshop Repair (D200 Skills) or GM Clear permanently removes all Wear Marks (`-> 0`).
 */

export const MODULE_ID = "pf1-altsheet-reworked";

export const DEFAULT_GEAR_WEAR_CONFIG = {
  enabled: false,               // Master opt-in switch (OFF by default)
  reductionMode: "pct",         // "pct" (% of Base Max HP per Mark) | "flat" (Flat HP per Mark)
  pctPerMark: 3,                // 1% - 15% Base Max HP cap reduction per unpatched Mark (default 3% -> 17 marks = 49% Broken)
  flatHpPerMark: 5,             // Flat HP cap reduction per Mark when reductionMode === "flat"
  requireExceedHardness: true,  // Untargeted regular hits only leave a Mark if incoming dmg > item Hardness
  hitMarks: 1,                  // Armor/Shield Marks added per qualifying untargeted hit
  critMarks: 2,                 // Armor/Shield Marks added per Critical Hit taken
  critIgnoresHardness: true,    // Critical Hits always add Marks even if dmg <= item Hardness
  fumbleWeaponMarks: 2,         // Weapon Marks added on a Natural Fumble
  shieldPriority: "armor_first",// "armor_first" | "shield_first" | "random" | "both"
  brokenThresholdPct: 50,       // Item auto-marked Broken at or below this % of Base Max HP (PF1e standard: 50%)
  patchEnabled: true,           // Allow 5-Minute Field Patch quick action
  patchSuppressMarks: 5,        // Max Marks temporarily suppressed by one 5-Minute Field Patch
  patchSnapOnCrit: true,        // Critical Hit (armor/shield) or Fumble (weapon) snaps active Field Patch
  patchRequireKit: false,       // Require & consume 1 use of a Field Patch Kit / Whetstone in inventory
  postWearChatNotice: true      // Post compact chat notifications on Marks / Patch / Broken
};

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
  if (typeof actor.items?.values === "function") return Array.from(actor.items.values());
  return [];
}

/**
 * Reads merged Combat Gear Wear configuration cleanly.
 */
export function getGearWearConfig() {
  try {
    const saved = globalThis.game?.settings?.get?.(MODULE_ID, "gearWearConfig");
    if (saved && typeof saved === "object") {
      return { ...DEFAULT_GEAR_WEAR_CONFIG, ...saved };
    }
  } catch (_e) {}
  return { ...DEFAULT_GEAR_WEAR_CONFIG };
}

export function isGearWearEnabled(cfg = null) {
  return Boolean((cfg || getGearWearConfig()).enabled === true);
}

/**
 * Identifies whether an item is eligible for Combat Gear Wear Marks.
 */
export function isWearEligibleItem(item) {
  if (!item) return false;
  if (item.flags?.[MODULE_ID]?.isCraftingProjectItem) return false;
  const maxHp = Number(item.system?.hp?.max ?? item.system?.hp?.base ?? 0);
  if (!Number.isFinite(maxHp) || maxHp <= 0) return false;
  if (item.type === "weapon") {
    const sub = String(item.system?.subType || "").toLowerCase();
    if (sub === "natural" || sub === "unarmed") return false;
    return true;
  }
  if (item.type === "equipment") {
    const sub = String(item.system?.subType || "").toLowerCase();
    return sub === "armor" || sub === "shield";
  }
  return item.type === "armor" || item.type === "shield";
}

export function getItemWearCategory(item) {
  if (!item) return null;
  if (item.type === "weapon") return "weapon";
  const sub = String(item.system?.subType || "").toLowerCase();
  if (item.type === "shield" || sub === "shield") return "shield";
  if (item.type === "armor" || sub === "armor") return "armor";
  return null;
}

/**
 * Pure computation of an item's Wear Marks, Patched Marks, Effective HP Cap, and Broken state.
 */
export function computeItemWearState(item, cfg = null) {
  const c = cfg || getGearWearConfig();
  const hpObj = item?.system?.hp || {};
  const baseMaxHp = Math.max(0, Math.round(Number(hpObj.max ?? hpObj.base ?? 0)));
  const rawCurHp = hpObj.value !== undefined && hpObj.value !== null
    ? Math.round(Number(hpObj.value))
    : baseMaxHp;

  const flag = item?.flags?.[MODULE_ID]?.gearWear || {};
  const marks = Math.max(0, Math.floor(Number(flag.marks || 0)));
  const patchedMarks = Math.max(0, Math.min(marks, Math.floor(Number(flag.patchedMarks || 0))));
  const effectiveMarks = Math.max(0, marks - patchedMarks);

  const mode = c.reductionMode === "flat" ? "flat" : "pct";
  const pctPerMark = Math.max(1, Math.min(25, Number(c.pctPerMark ?? 3)));
  const flatPerMark = Math.max(1, Math.min(100, Number(c.flatHpPerMark ?? 5)));
  const brokenPct = Math.max(10, Math.min(75, Number(c.brokenThresholdPct ?? 50)));

  const calcLocked = (mCount) => {
    if (baseMaxHp <= 0 || mCount <= 0) return 0;
    if (mode === "flat") return Math.min(baseMaxHp, Math.round(mCount * flatPerMark));
    return Math.min(baseMaxHp, Math.round(baseMaxHp * (mCount * pctPerMark / 100)));
  };

  const lockedHp = calcLocked(effectiveMarks);
  const unpatchedLockedHp = calcLocked(marks);
  const effectiveCapHp = Math.max(0, baseMaxHp - lockedHp);
  const unpatchedCapHp = Math.max(0, baseMaxHp - unpatchedLockedHp);
  const cappedCurHp = Math.max(0, Math.min(effectiveCapHp, rawCurHp));

  const capPct = baseMaxHp > 0 ? Math.round((effectiveCapHp / baseMaxHp) * 100) : 100;
  const lockedPct = baseMaxHp > 0 ? Math.min(100, Math.max(0, 100 - capPct)) : 0;
  const curPct = baseMaxHp > 0 ? Math.round((cappedCurHp / baseMaxHp) * 100) : 100;
  const brokenHpCutoff = Math.floor(baseMaxHp * (brokenPct / 100));
  const isBrokenByWear = baseMaxHp > 0 && cappedCurHp <= brokenHpCutoff;
  const hardness = Math.max(0, Math.round(Number(item?.system?.hardness ?? 0)));

  return {
    baseMaxHp,
    rawCurHp,
    curHp: cappedCurHp,
    marks,
    patchedMarks,
    effectiveMarks,
    hasMarks: marks > 0,
    hasActivePatch: patchedMarks > 0,
    canPatchMore: marks > patchedMarks,
    lockedHp,
    unpatchedLockedHp,
    effectiveCapHp,
    unpatchedCapHp,
    capPct,
    lockedPct,
    curPct,
    brokenHpCutoff,
    brokenThresholdPct: brokenPct,
    isBrokenByWear,
    isBroken: Boolean(item?.system?.broken === true || isBrokenByWear),
    hardness,
    reductionMode: mode,
    pctPerMark,
    flatHpPerMark: flatPerMark
  };
}

/**
 * Selects which equipped Armor and/or Shield item(s) absorb untargeted Combat Wear Marks.
 */
export function selectArmorOrShieldTargets(actor, { priority = "armor_first", rng = Math.random } = {}) {
  const items = getItemsArray(actor).filter(i => i?.system?.equipped !== false && isWearEligibleItem(i));
  const armor = items.find(i => getItemWearCategory(i) === "armor") || null;
  const shield = items.find(i => getItemWearCategory(i) === "shield") || null;

  if (!armor && !shield) return [];
  if (priority === "both") return [armor, shield].filter(Boolean);
  if (priority === "shield_first") return [shield || armor];
  if (priority === "random") {
    if (armor && shield) return [rng() < 0.5 ? armor : shield];
    return [armor || shield];
  }
  return [armor || shield];
}

/**
 * Pure evaluator determining how many Marks (and whether a Patch snaps) an item receives from an untargeted hit.
 */
export function evaluateIncomingWear(item, { incomingDamage = 0, isCrit = false, cfg = null } = {}) {
  const c = cfg || getGearWearConfig();
  if (!c.enabled || !isWearEligibleItem(item)) {
    return { triggered: false, marksAdded: 0, patchSnapped: false, reason: "disabled_or_ineligible" };
  }
  const dmg = Math.max(0, Math.round(Number(incomingDamage || 0)));
  if (dmg <= 0) {
    return { triggered: false, marksAdded: 0, patchSnapped: false, reason: "no_damage" };
  }

  const state = computeItemWearState(item, c);
  const exceedsHardness = dmg > state.hardness;
  const hardnessGatePassed = !c.requireExceedHardness || exceedsHardness || (isCrit && c.critIgnoresHardness !== false);

  const patchSnapped = Boolean(isCrit && c.patchSnapOnCrit !== false && state.patchedMarks > 0);
  const rawMarks = isCrit
    ? Math.max(0, Math.floor(Number(c.critMarks ?? 2)))
    : Math.max(0, Math.floor(Number(c.hitMarks ?? 1)));
  const marksAdded = hardnessGatePassed ? rawMarks : 0;

  return {
    triggered: marksAdded > 0 || patchSnapped,
    marksAdded,
    patchSnapped,
    exceedsHardness,
    hardness: state.hardness,
    incomingDamage: dmg,
    isCrit
  };
}

/**
 * Applies Wear Marks (and/or snaps an active Field Patch) onto an item, strictly clamping Current HP
 * to the new Effective HP Cap and toggling `system.broken` if it crosses the threshold.
 */
export async function applyWearMarksToItem(item, {
  marksDelta = 0,
  snapPatch = false,
  reason = "Combat Impact",
  postChat = true,
  cfg = null
} = {}) {
  if (!item || !isWearEligibleItem(item)) return null;
  const c = cfg || getGearWearConfig();
  const before = computeItemWearState(item, c);

  const nextMarks = Math.max(0, before.marks + Math.round(Number(marksDelta || 0)));
  const nextPatched = snapPatch ? 0 : Math.min(nextMarks, before.patchedMarks);

  // Preview new state
  const previewItem = {
    ...item,
    system: item.system,
    flags: {
      ...(item.flags || {}),
      [MODULE_ID]: {
        ...(item.flags?.[MODULE_ID] || {}),
        gearWear: { marks: nextMarks, patchedMarks: nextPatched, lastPatchedAt: item.flags?.[MODULE_ID]?.gearWear?.lastPatchedAt || 0 }
      }
    }
  };
  const after = computeItemWearState(previewItem, c);
  const nextHp = Math.min(before.rawCurHp, after.effectiveCapHp);
  const nextBroken = after.baseMaxHp > 0 && nextHp <= after.brokenHpCutoff;
  const becameBroken = !before.isBroken && nextBroken;

  const updateData = {
    [`flags.${MODULE_ID}.gearWear`]: {
      marks: nextMarks,
      patchedMarks: nextPatched,
      lastPatchedAt: snapPatch ? 0 : (item.flags?.[MODULE_ID]?.gearWear?.lastPatchedAt || 0)
    },
    "system.hp.value": nextHp,
    "system.broken": nextBroken
  };
  if (item.system?.hp && "offset" in item.system.hp) {
    updateData["system.hp.offset"] = Math.min(0, nextHp - after.baseMaxHp);
  }

  if (typeof item.update === "function") {
    await item.update(updateData, { _d200GearWearInternal: true });
  }

  if (postChat && c.postWearChatNotice !== false && typeof globalThis.ChatMessage !== "undefined" && (marksDelta !== 0 || snapPatch)) {
    try {
      const actor = item.parent || null;
      const borderCol = becameBroken ? "#e74c3c" : snapPatch ? "#f39c12" : "#d4a853";
      const details = [];
      if (marksDelta > 0) details.push(`+${marksDelta} Wear Mark${marksDelta === 1 ? "" : "s"}`);
      if (marksDelta < 0) details.push(`${marksDelta} Wear Mark${Math.abs(marksDelta) === 1 ? "" : "s"}`);
      if (snapPatch && before.patchedMarks > 0) details.push(`Field Patch snapped (-${before.patchedMarks} suppressed)`);
      await globalThis.ChatMessage.create({
        speaker: actor ? globalThis.ChatMessage.getSpeaker({ actor }) : { alias: "D200 Core" },
        content: `
          <div class="d200-dc-card" style="border-left:3px solid ${borderCol}; padding:5px 8px; font-size:0.84em;">
            <div><strong>Gear Wear — ${escHtml(item.name)}</strong> (${escHtml(reason)})</div>
            <div style="opacity:0.9; margin-top:2px;">
              ${escHtml(details.join(" · "))} · Marks: <strong>${nextMarks}</strong>${nextPatched > 0 ? ` (${nextPatched} Patched)` : ""} · Cap: <strong>${nextHp}/${after.effectiveCapHp}</strong> (Base ${after.baseMaxHp})${becameBroken ? ` — <strong style="color:#e74c3c;">BROKEN!</strong>` : ""}
            </div>
          </div>
        `
      });
    } catch (_e) {}
  }

  return { before, after, nextMarks, nextPatched, nextHp, nextBroken, becameBroken };
}

/**
 * Finds a Field Patch Kit / Whetstone consumable/loot item in an actor's inventory.
 */
export function findFieldPatchKit(actor) {
  const items = getItemsArray(actor);
  return items.find(i =>
    i.flags?.[MODULE_ID]?.isFieldPatchKit === true
    || /\b(field\s*patch\s*kit|whetstone|repair\s*kit|armor\s*patch\s*kit)\b/i.test(String(i.name || ""))
  ) || null;
}

/**
 * Performs a 5-Minute Field Patch on an item:
 * - Temporarily suppresses up to `patchSuppressMarks` (default 5) Wear Marks.
 * - Lifts Current HP up to the newly raised patched cap (may remove Broken condition mid-dungeon!).
 * - Underlying Wear Marks remain intact and snap back if a Critical Hit / Fumble occurs (when enabled).
 */
export async function applyFieldPatchToItem(actor, item, { postChat = true, cfg = null } = {}) {
  if (!item) return { ok: false, reason: "missing_item" };
  const c = cfg || getGearWearConfig();
  if (c.patchEnabled === false) return { ok: false, reason: "patch_disabled" };

  const before = computeItemWearState(item, c);
  if (before.marks <= 0) {
    return { ok: false, reason: "no_marks" };
  }
  const maxPatchable = Math.min(before.marks, Math.max(1, Math.floor(Number(c.patchSuppressMarks ?? 5))));
  if (before.patchedMarks >= maxPatchable) {
    return { ok: false, reason: "already_patched_max", maxPatchable };
  }

  let kitUsedName = null;
  if (c.patchRequireKit === true && actor) {
    const kit = findFieldPatchKit(actor);
    if (!kit) {
      return { ok: false, reason: "missing_kit" };
    }
    kitUsedName = kit.name;
    const usesVal = Number(kit.system?.uses?.value ?? NaN);
    const qty = Number(kit.system?.quantity ?? 1);
    if (Number.isFinite(usesVal) && usesVal > 1 && typeof kit.update === "function") {
      await kit.update({ "system.uses.value": usesVal - 1 });
    } else if (qty > 1 && typeof kit.update === "function") {
      await kit.update({ "system.quantity": qty - 1 });
    } else if (typeof kit.delete === "function") {
      await kit.delete();
    }
  }

  const nextPatched = maxPatchable;
  const previewItem = {
    ...item,
    system: item.system,
    flags: {
      ...(item.flags || {}),
      [MODULE_ID]: {
        ...(item.flags?.[MODULE_ID] || {}),
        gearWear: { marks: before.marks, patchedMarks: nextPatched, lastPatchedAt: Date.now() }
      }
    }
  };
  const after = computeItemWearState(previewItem, c);

  // Raise Current HP by the relief gained from patching (never exceeding the new effectiveCapHp!)
  const capGain = Math.max(0, after.effectiveCapHp - before.effectiveCapHp);
  const nextHp = Math.min(after.effectiveCapHp, before.curHp + capGain);
  const nextBroken = after.baseMaxHp > 0 && nextHp <= after.brokenHpCutoff;

  const updateData = {
    [`flags.${MODULE_ID}.gearWear`]: {
      marks: before.marks,
      patchedMarks: nextPatched,
      lastPatchedAt: Date.now()
    },
    "system.hp.value": nextHp,
    "system.broken": nextBroken
  };
  if (item.system?.hp && "offset" in item.system.hp) {
    updateData["system.hp.offset"] = Math.min(0, nextHp - after.baseMaxHp);
  }

  if (typeof item.update === "function") {
    await item.update(updateData, { _d200GearWearInternal: true });
  }

  if (postChat && c.postWearChatNotice !== false && typeof globalThis.ChatMessage !== "undefined") {
    try {
      const ownerActor = actor || item.parent || null;
      await globalThis.ChatMessage.create({
        speaker: ownerActor ? globalThis.ChatMessage.getSpeaker({ actor: ownerActor }) : { alias: "Field Patch" },
        content: `
          <div class="d200-dc-card" style="border-left:3px solid #4cd98a; padding:5px 8px; font-size:0.84em;">
            <div><strong>5-Minute Field Patch — ${escHtml(item.name)}</strong>${kitUsedName ? ` (${escHtml(kitUsedName)})` : ""}</div>
            <div style="opacity:0.9; margin-top:2px;">
              Temporarily suppressed <strong>${nextPatched}/${before.marks}</strong> Wear Marks · Effective Cap raised to <strong>${nextHp}/${after.effectiveCapHp}</strong> (Base ${after.baseMaxHp})${before.isBroken && !nextBroken ? ` — <strong style="color:#4cd98a;">Broken condition temporarily eased!</strong>` : ""}.
              ${c.patchSnapOnCrit !== false ? ` <em>Underlying marks remain until Workshop Repair and will snap open on a Critical Hit/Fumble.</em>` : ""}
            </div>
          </div>
        `
      });
    } catch (_e) {}
  }

  return { ok: true, before, after, nextPatched, nextHp, nextBroken, kitUsedName };
}

/**
 * Permanently removes all Wear Marks & Patched Marks from an item (used by Full Workshop Repair or GM Clear).
 */
export async function clearItemWearMarks(item, { restoreHp = false, postChat = false, cfg = null } = {}) {
  if (!item) return null;
  const c = cfg || getGearWearConfig();
  const before = computeItemWearState(item, c);
  const updateData = {
    [`flags.${MODULE_ID}.gearWear`]: { marks: 0, patchedMarks: 0, lastPatchedAt: 0 }
  };
  if (restoreHp && before.baseMaxHp > 0) {
    updateData["system.hp.value"] = before.baseMaxHp;
    updateData["system.broken"] = false;
    if (item.system?.hp && "offset" in item.system.hp) {
      updateData["system.hp.offset"] = 0;
    }
  }
  if (typeof item.update === "function") {
    await item.update(updateData, { _d200GearWearInternal: true, _d200ClearWearMarks: true });
  }
  if (postChat && typeof globalThis.ChatMessage !== "undefined") {
    try {
      const actor = item.parent || null;
      await globalThis.ChatMessage.create({
        speaker: actor ? globalThis.ChatMessage.getSpeaker({ actor }) : { alias: "Workshop Repair" },
        content: `
          <div class="d200-dc-card" style="border-left:3px solid #2ecc71; padding:5px 8px; font-size:0.84em;">
            <strong>Structural Wear Cleared — ${escHtml(item.name)}:</strong> Removed ${before.marks} Wear Mark${before.marks === 1 ? "" : "s"}${restoreHp ? ` and restored full durability (${before.baseMaxHp}/${before.baseMaxHp} HP)` : ""}.
          </div>
        `
      });
    } catch (_e) {}
  }
  return { clearedMarks: before.marks, baseMaxHp: before.baseMaxHp };
}

/**
 * Enforces the Wear Mark Current HP Cap inside Foundry's `preUpdateItem` hook.
 * Prevents Mending, healing, or manual sheet edits from lifting Current HP above `effectiveCapHp`
 * unless the Wear Marks are patched or cleared (`_d200ClearWearMarks` / `_d200GearWearInternal`).
 */
export function enforceWearHpCapOnPreUpdate(item, changes, options = {}, cfg = null) {
  if (!item || !changes || options?._d200GearWearInternal || options?._d200ClearWearMarks) return false;
  const c = cfg || getGearWearConfig();
  if (!c.enabled) return false;

  const state = computeItemWearState(item, c);
  if (state.effectiveMarks <= 0 || state.baseMaxHp <= 0) return false;

  const flat = globalThis.foundry?.utils?.flattenObject ? globalThis.foundry.utils.flattenObject(changes) : changes;
  const hasVal = "system.hp.value" in flat;
  const hasOff = "system.hp.offset" in flat;
  if (!hasVal && !hasOff) return false;

  let clamped = false;
  if (hasVal) {
    const reqVal = Number(flat["system.hp.value"]);
    if (Number.isFinite(reqVal) && reqVal > state.effectiveCapHp) {
      if (globalThis.foundry?.utils?.setProperty) {
        globalThis.foundry.utils.setProperty(changes, "system.hp.value", state.effectiveCapHp);
      } else {
        changes["system.hp.value"] = state.effectiveCapHp;
      }
      clamped = true;
    }
  }
  if (hasOff) {
    const reqOff = Number(flat["system.hp.offset"]);
    const maxAllowedOff = state.effectiveCapHp - state.baseMaxHp;
    if (Number.isFinite(reqOff) && reqOff > maxAllowedOff) {
      if (globalThis.foundry?.utils?.setProperty) {
        globalThis.foundry.utils.setProperty(changes, "system.hp.offset", maxAllowedOff);
      } else {
        changes["system.hp.offset"] = maxAllowedOff;
      }
      clamped = true;
    }
  }
  return clamped;
}

/**
 * Handles untargeted incoming damage on an Actor (called from `applyDamage` hook).
 */
export async function processIncomingUntargetedArmorWear(actor, damageAmount, { isCrit = false, rng = Math.random, cfg = null } = {}) {
  const c = cfg || getGearWearConfig();
  if (!c.enabled || !actor) return [];
  const targets = selectArmorOrShieldTargets(actor, { priority: c.shieldPriority || "armor_first", rng });
  if (targets.length === 0) return [];

  const results = [];
  for (const item of targets) {
    const ev = evaluateIncomingWear(item, { incomingDamage: damageAmount, isCrit, cfg: c });
    if (!ev.triggered) continue;
    const res = await applyWearMarksToItem(item, {
      marksDelta: ev.marksAdded,
      snapPatch: ev.patchSnapped,
      reason: isCrit
        ? `Critical Hit (${ev.incomingDamage} dmg)`
        : `Untargeted Hit (${ev.incomingDamage} dmg > Hard ${ev.hardness})`,
      postChat: true,
      cfg: c
    });
    if (res) results.push({ item, evaluation: ev, result: res });
  }
  return results;
}

/**
 * Handles Natural Fumble weapon wear from an attack chat card.
 */
export async function processWeaponFumbleWear(actor, weaponItem, { cfg = null } = {}) {
  const c = cfg || getGearWearConfig();
  if (!c.enabled || !weaponItem || !isWearEligibleItem(weaponItem)) return null;
  if (getItemWearCategory(weaponItem) !== "weapon") return null;

  const fumbleMarks = Math.max(0, Math.floor(Number(c.fumbleWeaponMarks ?? 2)));
  const state = computeItemWearState(weaponItem, c);
  const snapPatch = Boolean(c.patchSnapOnCrit !== false && state.patchedMarks > 0);
  if (fumbleMarks <= 0 && !snapPatch) return null;

  return await applyWearMarksToItem(weaponItem, {
    marksDelta: fumbleMarks,
    snapPatch,
    reason: "Natural Fumble",
    postChat: true,
    cfg: c
  });
}

/**
 * Injects a sleek Combat Wear Marks & 5-Minute Field Patch control card onto eligible Item Sheets.
 */
export function injectItemSheetGearWearPanel(app, html) {
  const item = app?.item || app?.document;
  if (!item || !isWearEligibleItem(item)) return;
  const c = getGearWearConfig();
  const state = computeItemWearState(item, c);
  if (!c.enabled && !state.hasMarks) return;

  const root = html instanceof HTMLElement ? html : html?.[0] || app?.element;
  if (!root || root.querySelector(".aeris-gear-wear-card")) return;

  const targetContainer = root.querySelector('.tab[data-tab="description"] .editor, .tab[data-tab="description"], .sheet-body .tab.active, .sheet-body');
  if (!targetContainer) return;

  const canEdit = Boolean(item.isOwner || globalThis.game?.user?.isGM);
  const isGM = Boolean(globalThis.game?.user?.isGM);
  const borderCol = state.isBroken ? "#e74c3c" : state.hasActivePatch ? "#4cd98a" : state.hasMarks ? "#f39c12" : "#47546e";

  const card = document.createElement("div");
  card.className = "aeris-gear-wear-card";
  card.style.cssText = `
    margin:6px 0 8px 0; padding:8px 10px; border-radius:6px;
    background:rgba(16,20,29,0.9); border:1px solid rgba(255,255,255,0.12);
    border-left:4px solid ${borderCol}; color:#e6ecf5; font-size:0.82em;
  `;

  const lockedText = state.reductionMode === "flat"
    ? `-${state.flatHpPerMark} HP/Mark`
    : `-${state.pctPerMark}% Max HP/Mark`;

  card.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:5px; flex-wrap:wrap;">
      <strong style="color:${borderCol};">Combat Wear Marks (${state.marks}${state.patchedMarks > 0 ? ` · ${state.patchedMarks} Patched` : ""})</strong>
      <span style="font-size:0.86em; color:#9aa5b1;">${lockedText} · Hard ${state.hardness}</span>
    </div>
    <div style="height:7px; background:rgba(255,255,255,0.1); border-radius:3px; overflow:hidden; display:flex; margin-bottom:5px;" title="Current ${state.curHp} / Cap ${state.effectiveCapHp} / Base Max ${state.baseMaxHp}">
      <div style="width:${state.curPct}%; background:${state.isBroken ? "#e74c3c" : state.curPct <= 60 ? "#f39c12" : "#2ecc71"};"></div>
      <div style="flex:1;"></div>
      ${state.lockedPct > 0 ? `<div style="width:${state.lockedPct}%; background:repeating-linear-gradient(-45deg, rgba(231,76,60,0.55) 0 4px, rgba(60,18,18,0.75) 4px 8px); border-left:1px solid #e74c3c;" title="Locked by Wear Marks (${state.lockedHp} HP)"></div>` : ""}
    </div>
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
      <span style="font-size:0.88em;">
        HP: <strong>${state.curHp} / ${state.effectiveCapHp}</strong> Cap <span style="opacity:0.75;">(Base ${state.baseMaxHp})</span>${state.isBroken ? ` · <strong style="color:#e74c3c;">BROKEN</strong>` : ""}
      </span>
      ${canEdit ? `
        <div style="display:flex; gap:5px; flex-wrap:wrap;">
          ${c.patchEnabled !== false && state.canPatchMore ? `<button type="button" class="gw-patch-btn" style="padding:2px 8px; font-size:0.84em; border-radius:4px; border:1px solid #4cd98a; background:rgba(76,217,138,0.14); color:#9ff5c2; cursor:pointer; font-weight:700;">5-Min Field Patch</button>` : ""}
          ${isGM ? `
            <button type="button" class="gw-add-mark-btn" style="padding:2px 7px; font-size:0.82em; border-radius:4px; border:1px solid #66758c; background:rgba(255,255,255,0.06); color:#dce5f5; cursor:pointer;">+1 Mark</button>
            ${state.marks > 0 ? `<button type="button" class="gw-rem-mark-btn" style="padding:2px 7px; font-size:0.82em; border-radius:4px; border:1px solid #66758c; background:rgba(255,255,255,0.06); color:#dce5f5; cursor:pointer;">-1 Mark</button>` : ""}
            ${state.marks > 0 ? `<button type="button" class="gw-clear-marks-btn" style="padding:2px 8px; font-size:0.82em; border-radius:4px; border:1px solid #d4a853; background:rgba(212,168,83,0.14); color:#f2cf84; cursor:pointer; font-weight:700;">Full Clear</button>` : ""}
          ` : ""}
        </div>
      ` : ""}
    </div>
  `;

  card.querySelector(".gw-patch-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    const res = await applyFieldPatchToItem(item.parent, item);
    if (!res.ok) {
      if (res.reason === "missing_kit") globalThis.ui?.notifications?.warn?.("You need a Field Patch Kit or Whetstone in your inventory to perform a 5-Minute Field Patch.");
      else if (res.reason === "already_patched_max") globalThis.ui?.notifications?.info?.(`Already patched to maximum (${res.maxPatchable} marks suppressed). Visit a Workshop for Full Repair.`);
    }
  });
  card.querySelector(".gw-add-mark-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    await applyWearMarksToItem(item, { marksDelta: 1, reason: "GM Adjustment", postChat: false });
  });
  card.querySelector(".gw-rem-mark-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    await applyWearMarksToItem(item, { marksDelta: -1, reason: "GM Adjustment", postChat: false });
  });
  card.querySelector(".gw-clear-marks-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    await clearItemWearMarks(item, { restoreHp: true, postChat: false });
    globalThis.ui?.notifications?.info?.(`Cleared all Wear Marks and restored full HP on ${item.name}.`);
  });

  targetContainer.prepend(card);
}

/**
 * Registers the `gearWearConfig` world setting cleanly on init.
 */
export function registerGearWearSettings() {
  if (!globalThis.game?.settings?.register) return;
  try {
    if (!globalThis.game.settings.settings.has(`${MODULE_ID}.gearWearConfig`)) {
      globalThis.game.settings.register(MODULE_ID, "gearWearConfig", {
        name: "Combat Gear Wear Marks Configuration",
        hint: "Structured tuning options for Combat Gear Wear Marks and 5-Minute Field Patches (configured via D200 Core Control Center).",
        scope: "world",
        config: false,
        type: Object,
        default: foundry.utils.deepClone(DEFAULT_GEAR_WEAR_CONFIG)
      });
    }
  } catch (_e) {}
}

/**
 * Wires Foundry hooks for Hard HP Cap enforcement (`preUpdateItem`) and Natural Fumble Weapon Wear (`createChatMessage`).
 */
export function registerGearWearHooks() {
  if (typeof globalThis.Hooks === "undefined") return;

  globalThis.Hooks.on("preUpdateItem", (item, changes, options) => {
    const clamped = enforceWearHpCapOnPreUpdate(item, changes, options);
    if (clamped && globalThis.ui?.notifications?.warn) {
      const st = computeItemWearState(item);
      globalThis.ui.notifications.warn(
        `${item.name} is capped at ${st.effectiveCapHp}/${st.baseMaxHp} HP due to ${st.effectiveMarks} active Wear Mark${st.effectiveMarks === 1 ? "" : "s"}. Use a 5-Min Field Patch or Full Workshop Repair to lift the cap.`
      );
    }
  });

  globalThis.Hooks.on("createChatMessage", async (message, _options, userId) => {
    if (!globalThis.game?.user || globalThis.game.user.id !== userId) return;
    const c = getGearWearConfig();
    if (!c.enabled || Number(c.fumbleWeaponMarks ?? 0) <= 0) return;

    const isFumble = Boolean(message?.flags?.aeris?.isFumble === true);
    if (!isFumble) return;

    const speakerActorId = message?.speaker?.actor;
    const actor = speakerActorId ? globalThis.game.actors?.get?.(speakerActorId) : null;
    if (!actor) return;

    const itemId = message?.flags?.pf1?.metadata?.item || message?.itemSource?.id || null;
    const weaponItem = itemId ? actor.items?.get?.(itemId) : null;
    if (!weaponItem) return;

    try {
      await processWeaponFumbleWear(actor, weaponItem, { cfg: c });
    } catch (err) {
      console.warn(`[${MODULE_ID}] Weapon fumble wear failed:`, err);
    }
  });
}
