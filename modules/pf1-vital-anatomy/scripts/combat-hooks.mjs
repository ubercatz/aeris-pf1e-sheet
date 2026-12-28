/**
 * @file modules/pf1-vital-anatomy/scripts/combat-hooks.mjs
 * Integrated Combat Workflow for PF1e Vital Anatomy:
 * 1. Injects "🎯 Targeted Strike (Called Shot)" toggle + live target region picker into PF1e Attack Dialogs
 *    (persisting checked/selected state across PF1e AttackDialog re-renders!).
 * 2. Enforces GM Called Shot Economy (Once per Round + Extra Called Shots from items/feats OR Escalating Stacking Penalty).
 * 3. Adds 1-click "🩸 Apply Damage to [Region]" buttons directly onto Called Shot chat cards.
 * 4. Triggers per-round Limb Trauma Saving Throws on `updateCombat` turn start (auto-passing if healed/stabilized!).
 */

import { MODULE_ID, getAnatomyGmConfig, getEffectiveRegionDef } from "./anatomy-config.mjs";
import {
  computeActorAnatomyState,
  evaluateActorAnatomyModifiers,
  applyTargetedLimbDamage,
  rollLimbTraumaSave,
  getScaleForActor
} from "./anatomy-engine.mjs";

const _pendingCalledShotByActor = new Map();
const _calledShotsUsedByCombatRound = new Map();

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getCombatRoundKey(actorId) {
  const c = globalThis.game?.combat;
  if (!c || !c.started) return null;
  return `${c.id}:${c.round}:${actorId}`;
}

export function getCalledShotsUsedThisRound(actorId) {
  const key = getCombatRoundKey(actorId);
  if (!key) return 0;
  return _calledShotsUsedByCombatRound.get(key) || 0;
}

function incrementCalledShotsUsed(actorId) {
  const key = getCombatRoundKey(actorId);
  if (!key) return;
  _calledShotsUsedByCombatRound.set(key, (_calledShotsUsedByCombatRound.get(key) || 0) + 1);
}

/**
 * Computes the effective called-shot attack penalty for `attacker` targeting `regionId` on `targetActor`,
 * accounting for D200/1x scale, attacker's `vitalAnatomyCalledShot` bonuses, and stacking penalties!
 */
export function computeCalledShotPenaltyForAttack(attacker, targetActor, regionId, gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  const scale = getScaleForActor(attacker);
  const attackerMods = evaluateActorAnatomyModifiers(attacker);
  const targetState = targetActor ? computeActorAnatomyState(targetActor, cfg) : null;
  const reg = targetState?.regionMap?.[regionId];

  const def = getEffectiveRegionDef(regionId, cfg);
  const basePen = reg
    ? reg.calledShotPenalty
    : (Number(def?.calledShotPenalty1x ?? -3) * scale);
  const used = getCalledShotsUsedThisRound(attacker?.id);
  const maxFreeCalls = 1 + Math.max(0, attackerMods.extraCalledShotsPerRound || 0);

  let blockedByLimit = false;
  let stackExtraPen = 0;
  if (cfg.calledShotMode === "once_per_round" && used >= maxFreeCalls) {
    blockedByLimit = true;
  } else if (cfg.calledShotMode === "stacking" && used >= maxFreeCalls) {
    const extraCount = used - maxFreeCalls + 1;
    stackExtraPen = Math.round(Number(cfg.stackingCalledShotPenalty1x ?? -2) * scale) * extraCount;
  }

  const totalPen = Math.min(0, basePen + attackerMods.calledShotAttackBonus + stackExtraPen);
  return {
    totalPen,
    basePen,
    stackExtraPen,
    used,
    maxFreeCalls,
    blockedByLimit,
    regionLabel: reg?.label || def?.label || regionId
  };
}

/**
 * Injects the "🎯 Targeted Strike (Called Shot)" UI into PF1e v12's Attack / Action Use dialog!
 */
export function injectCalledShotModifier(app, html) {
  const gmCfg = getAnatomyGmConfig();
  if (gmCfg.enabled === false) return;

  // Strictly guard: NEVER inject into Item sheets, Change editors, Target selectors, or Actor sheets!
  const ctorName = String(app?.constructor?.name || "");
  if (app?.change || /ChangeEditor|ItemSheet|ActorSheet|TargetSelector|GmControl|Settings/i.test(ctorName)) return;

  const actor = app?.actor || app?.action?.actor || app?.item?.actor;
  if (!actor) return;

  const root = html instanceof HTMLElement ? html : html?.[0] || app?.element;
  if (!root || root.querySelector(".va-called-shot-box")) return;

  // Exclude PF1e Change Editor DOM explicitly even if constructor name is minified
  if (root.classList.contains("change-editor") || root.querySelector('select[name="operator"], input[name="formula"][data-dtype]')) return;

  // Require an actual PF1e Attack/ActionUse dialog signature (app.action OR attack bonus input / conditionals)
  const isAttackDialog = Boolean(app?.action) || /AttackDialog|ActionUse/i.test(ctorName) || Boolean(
    root.querySelector('input[name="attack-bonus"], input[name="attackBonus"], input[name="bonus"], button[name="attack_single"], button[name="attack_full"], .conditionals, .attack-conditionals')
  );
  if (!isAttackDialog) return;

  // Locate PF1e attack dialog conditional/bonus host
  const targetHost = root.querySelector(".aeris-quick-harvest-mod, .conditionals, .attack-conditionals, .dialog-content .form-group:last-of-type, form .form-group:last-of-type, form");
  if (!targetHost) return;

  const targetTok = Array.from(globalThis.game?.user?.targets || [])[0] || null;
  const targetActor = targetTok?.actor || null;
  const targetState = targetActor ? computeActorAnatomyState(targetActor, gmCfg) : null;

  // Fallback standard humanoid regions if no token is targeted yet
  const regionOptions = targetState && !targetState.immune && targetState.regions.length > 0
    ? targetState.regions
    : [
        { id: "torso", label: "Torso", hp: null, effectiveMax: null },
        { id: "rightArm", label: "Right Arm", hp: null, effectiveMax: null },
        { id: "leftArm", label: "Left Arm", hp: null, effectiveMax: null },
        { id: "rightLeg", label: "Right Leg", hp: null, effectiveMax: null },
        { id: "leftLeg", label: "Left Leg", hp: null, effectiveMax: null },
        { id: "head", label: "Head", hp: null, effectiveMax: null }
      ];

  const existing = _pendingCalledShotByActor.get(actor.id);
  const isActive = Boolean(existing && (Date.now() - existing.ts) < 60000);
  if (isActive) existing.ts = Date.now();
  const chosenRegionId = (isActive && regionOptions.some(r => r.id === existing.regionId))
    ? existing.regionId
    : (regionOptions[0]?.id || "torso");

  const penCalc = computeCalledShotPenaltyForAttack(actor, targetActor, chosenRegionId, gmCfg);

  const box = document.createElement("div");
  box.className = "form-group va-called-shot-box";
  box.style.cssText = isActive
    ? "margin:5px 0; padding:6px 8px; border-radius:5px; background:rgba(192,57,43,0.16); border:1px solid rgba(231,76,60,0.75); display:flex; flex-direction:column; gap:5px;"
    : "margin:5px 0; padding:6px 8px; border-radius:5px; background:rgba(52,152,219,0.10); border:1px solid rgba(52,152,219,0.45); display:flex; flex-direction:column; gap:5px;";

  if (targetState?.immune) {
    box.innerHTML = `
      <div style="font-size:0.84em; color:#f39c12;">
        🛡️ <strong>Targeted Strike:</strong> ${escHtml(targetActor.name)} is immune to Vital Anatomy called shots.
      </div>
    `;
  } else {
    box.innerHTML = `
      <label class="checkbox" style="display:flex; align-items:center; justify-content:space-between; gap:6px; cursor:pointer; font-size:0.88em; width:100%;">
        <span style="display:flex; align-items:center; gap:6px;">
          <input type="checkbox" class="va-cs-cb" ${isActive ? "checked" : ""} ${penCalc.blockedByLimit ? "disabled" : ""} />
          <strong>🎯 Targeted Strike (Called Shot)</strong>
        </span>
        <span class="va-cs-pen-badge" style="font-size:0.84em; font-weight:700; color:${penCalc.blockedByLimit ? "#e74c3c" : "#f5c542"};">
          ${penCalc.blockedByLimit ? `Limit (${penCalc.used}/${penCalc.maxFreeCalls} this rd)` : `${penCalc.totalPen} Atk`}
        </span>
      </label>
      <div style="display:flex; align-items:center; gap:6px;">
        <select class="va-cs-region-sel" style="flex:1; font-size:0.84em;" ${penCalc.blockedByLimit ? "disabled" : ""}>
          ${regionOptions.map(r => {
            const p = computeCalledShotPenaltyForAttack(actor, targetActor, r.id, gmCfg);
            const hpNote = r.hp !== null ? ` · ${r.hp}/${r.effectiveMax} HP` : "";
            const armorNote = r.armorSection?.broken ? ` · 💔 Armor Broken (-${r.armorSection.acBonus} AC)` : (r.armorSection ? ` · 🛡️${r.armorSection.hp}/${r.armorSection.max}` : "");
            return `<option value="${r.id}" ${r.id === chosenRegionId ? "selected" : ""}>${escHtml(r.label)} (${p.totalPen} Atk${hpNote}${armorNote})</option>`;
          }).join("")}
        </select>
        ${targetActor ? `<span style="font-size:0.76em; opacity:0.8; white-space:nowrap;">vs ${escHtml(targetActor.name)}</span>` : `<span style="font-size:0.74em; opacity:0.7;">(Target a token)</span>`}
      </div>
    `;
  }

  if (targetHost.tagName === "FORM") targetHost.appendChild(box);
  else targetHost.insertAdjacentElement("afterend", box);

  const cb = box.querySelector(".va-cs-cb");
  const sel = box.querySelector(".va-cs-region-sel");
  if (!cb || !sel) return;

  const atkInput = root.querySelector('input[name="attack-bonus"], input[name="attackBonus"], input[name="bonus"]');

  const stripOldPenaltyFromInput = () => {
    if (!atkInput) return;
    const cleaned = String(atkInput.value || "")
      .replace(/(?:\s*\+\s*)?-\d+\[Called Shot[^\]]*\]/g, "")
      .trim();
    atkInput.value = cleaned;
  };

  const applySelectionState = () => {
    const rId = sel.value;
    const p = computeCalledShotPenaltyForAttack(actor, targetActor, rId, gmCfg);
    if (cb.checked && !p.blockedByLimit) {
      _pendingCalledShotByActor.set(actor.id, {
        ts: Date.now(),
        actorId: actor.id,
        regionId: rId,
        regionLabel: p.regionLabel,
        penalty: p.totalPen,
        targetActorUuid: targetActor?.uuid || "",
        targetActorName: targetActor?.name || "",
        targetTokenId: targetTok?.id || ""
      });
      box.style.background = "rgba(192,57,43,0.16)";
      box.style.borderColor = "rgba(231,76,60,0.75)";
      const penTag = p.totalPen !== 0 ? `${p.totalPen}[Called Shot: ${p.regionLabel}]` : "";
      if (atkInput && penTag) {
        stripOldPenaltyFromInput();
        const cur = String(atkInput.value || "").trim();
        atkInput.value = cur ? `${cur} + ${penTag}` : penTag;
        atkInput.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } else {
      _pendingCalledShotByActor.delete(actor.id);
      box.style.background = "rgba(52,152,219,0.10)";
      box.style.borderColor = "rgba(52,152,219,0.45)";
      if (atkInput) {
        stripOldPenaltyFromInput();
        atkInput.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
  };

  cb.addEventListener("change", applySelectionState);
  sel.addEventListener("change", () => {
    if (cb.checked) applySelectionState();
    else {
      const p = computeCalledShotPenaltyForAttack(actor, targetActor, sel.value, gmCfg);
      const badge = box.querySelector(".va-cs-pen-badge");
      if (badge && !p.blockedByLimit) badge.textContent = `${p.totalPen} Atk`;
    }
  });
}

/**
 * Stamps pending Called Shot metadata onto the outgoing attack ChatMessage right before creation!
 */
export function handlePreCreateAttackChatMessage(message, _data, _opts, userId) {
  if (globalThis.game?.user?.id !== userId) return;
  const actorId = message?.speaker?.actor;
  if (!actorId) return;
  const pending = _pendingCalledShotByActor.get(actorId);
  if (!pending || (Date.now() - pending.ts) > 60000) return;

  const hasAttacks = Boolean(message?.system?.rolls?.attacks?.length) || (message?.rolls?.length > 0);
  if (!hasAttacks) return;

  _pendingCalledShotByActor.delete(actorId);
  incrementCalledShotsUsed(actorId);

  // Extract total damage rolled on the first attack group if available
  let detectedDamage = 0;
  try {
    const attacks = message?.system?.rolls?.attacks || [];
    for (const ag of attacks) {
      for (const dmgRoll of (ag.damage || [])) {
        detectedDamage += Math.round(Number(dmgRoll?.total || 0));
      }
      if (detectedDamage > 0) break;
    }
  } catch (e) {}

  message.updateSource({
    [`flags.${MODULE_ID}.calledShot`]: {
      regionId: pending.regionId,
      regionLabel: pending.regionLabel,
      penalty: pending.penalty,
      targetActorUuid: pending.targetActorUuid,
      targetActorName: pending.targetActorName,
      targetTokenId: pending.targetTokenId,
      detectedDamage
    }
  });
}

/**
 * Renders the 1-click "🩸 Apply Damage to [Region]" bar on Called Shot attack chat cards
 * and wires the "🎲 Roll Trauma Save" buttons on limb trauma chat cards!
 */
export function handleRenderAnatomyChatMessage(message, html) {
  if (!(html instanceof HTMLElement)) return;

  // 1. Bind Trauma Save button if present
  html.querySelectorAll(".va-chat-trauma-btn").forEach(btn => {
    if (btn._vaBound) return;
    btn._vaBound = true;
    btn.addEventListener("click", async () => {
      const doc = await fromUuid(btn.dataset.actorUuid);
      const actor = doc?.actor || doc;
      if (!actor) return ui.notifications?.warn("Could not resolve actor for trauma save.");
      if (!actor.isOwner && !game.user?.isGM) return ui.notifications?.warn("Only the actor's owner or GM can roll this trauma save.");
      btn.disabled = true;
      await rollLimbTraumaSave(actor, btn.dataset.regionId);
    });
  });

  // 2. Render Called Shot Apply-Damage panel on tagged attack cards
  const cs = message?.flags?.[MODULE_ID]?.calledShot;
  if (!cs || html.querySelector(".va-called-shot-card-bar")) return;

  // Fallback damage detection from DOM `.damage-total` / `.inline-roll` if `detectedDamage` was 0
  let dmgVal = Number(cs.detectedDamage || 0);
  if (dmgVal <= 0) {
    const dmgEls = html.querySelectorAll(".damage .dice-total, .attack-damage .total, .damage-roll .dice-total");
    for (const el of dmgEls) {
      const n = parseInt(el.textContent, 10);
      if (Number.isFinite(n) && n > 0) { dmgVal += n; }
    }
  }

  const bar = document.createElement("div");
  bar.className = "va-called-shot-card-bar";
  bar.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
      <strong style="color:#f5b7b1;">🎯 Called Shot → ${escHtml(cs.regionLabel)}</strong>
      <span style="font-size:0.8em; color:#cfd8e6;">${cs.penalty} Atk${cs.targetActorName ? ` · vs ${escHtml(cs.targetActorName)}` : ""}</span>
    </div>
    <div style="display:flex; align-items:center; gap:5px;">
      <input type="number" class="va-cs-dmg-input" value="${dmgVal > 0 ? dmgVal : ""}" placeholder="Dmg" min="1" style="width:66px; padding:2px 5px; background:#0d1017; color:#fff; border:1px solid #5c6a82; border-radius:4px; font-size:0.84em;" />
      <button type="button" class="va-cs-apply-btn" style="flex:1; padding:4px 8px; cursor:pointer; background:#7b241c; color:#fff; border:1px solid #e74c3c; border-radius:4px; font-weight:700; font-size:0.82em;">
        🩸 Apply Damage to ${escHtml(cs.regionLabel)}
      </button>
    </div>
  `;

  bar.querySelector(".va-cs-apply-btn")?.addEventListener("click", async () => {
    const amt = parseInt(bar.querySelector(".va-cs-dmg-input")?.value, 10);
    if (!Number.isFinite(amt) || amt <= 0) {
      return ui.notifications?.warn("Enter the damage amount dealt by the hit first.");
    }
    let targetActor = null;
    if (cs.targetActorUuid) {
      try {
        const d = await fromUuid(cs.targetActorUuid);
        targetActor = d?.actor || d;
      } catch (e) {}
    }
    if (!targetActor) {
      const selTok = canvas?.tokens?.controlled?.[0] || Array.from(game.user?.targets || [])[0];
      targetActor = selTok?.actor || null;
    }
    if (!targetActor) {
      return ui.notifications?.warn("Select or target the hit creature token to apply limb damage.");
    }
    if (!targetActor.isOwner && !game.user?.isGM) {
      return ui.notifications?.warn("Only the GM or target's owner can apply damage to that creature.");
    }
    const attackerActor = message?.speaker?.actor ? globalThis.game?.actors?.get(message.speaker.actor) : null;
    await applyTargetedLimbDamage(targetActor, cs.regionId, amt, {
      sourceLabel: `Called Shot (${message.alias || "Attack"})`,
      attacker: attackerActor
    });
  });

  const targetContainer = html.querySelector(".message-content") || html;
  targetContainer.appendChild(bar);
}

/**
 * Triggers automatic per-round Limb Trauma Saving Throws at the start of a combatant's turn
 * (executed strictly once by the primary active GM client!).
 */
export async function handleCombatTurnTraumaSaves(combat, updateData) {
  if (!globalThis.game?.user?.isGM) return;
  if (updateData.turn === undefined && updateData.round === undefined) return;
  const activeGms = game.users.filter(u => u.active && u.isGM).sort((a, b) => a.id.localeCompare(b.id));
  if (activeGms[0]?.id !== game.user.id) return;

  const gmCfg = getAnatomyGmConfig();
  if (gmCfg.enabled === false || gmCfg.autoRollTraumaOnTurnStart === false) return;

  const combatant = combat?.combatant;
  const actor = combatant?.actor;
  if (!actor) return;

  const state = computeActorAnatomyState(actor, gmCfg);
  if (state.immune) return;

  for (const reg of state.regions) {
    if (reg.needsTraumaSave) {
      await rollLimbTraumaSave(actor, reg.id, { combatRound: combat.round });
    }
  }
}
