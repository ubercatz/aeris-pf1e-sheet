/**
 * @file modules/pf1-vital-anatomy/scripts/anatomy-engine.mjs
 * Core Vital Anatomy Engine:
 * - Overlapping percentage-based region HP pools (`baseMax`, proportional `effectiveMax`, anchored `negFloor`)
 * - Native PF1e Item / Feat / Equipment / Buff Change scanning (Vital Anatomy targets + PF1e death/dying bonuses)
 * - Continuous granular debuff scaling (100% -> 25% minor ramp, 0 HP crippled, negFloor debilitated)
 * - Death-save-style Trauma Saving Throws (failed save deals GM-tunable damage toward limb loss; pass prevents damage; heal/stabilize auto-passes!)
 * - Clean non-duplicating Healing rules (standard -> general HP; targeted -> limb + overflow to general HP; fast heal/rest -> both capped cleanly)
 * - Auto-managed PF1e Buff (`Vital Anatomy: Trauma Penalties`) applying active debuffs natively.
 */

import {
  MODULE_ID,
  D200_MODULE_ID,
  VITAL_ANATOMY_CHANGE_TARGETS,
  ANATOMY_PRESETS,
  REGION_TO_EQUIP_SLOTS,
  getCriticalSubTargetById,
  getAnatomyGmConfig,
  getEffectiveRegionDef
} from "./anatomy-config.mjs";
import { evaluateVitalsTriggers } from "./vitals-triggers.mjs";

export function isD200ModeForActor(actor = null) {
  try {
    const d200Mod = globalThis.game?.modules?.get(D200_MODULE_ID);
    if (!d200Mod?.active) return false;
    if (globalThis.game?.settings?.get(D200_MODULE_ID, "enable10xGranularity") === false) return false;
    if (actor?.flags?.[D200_MODULE_ID]?.disable10x) return false;
    return true;
  } catch (e) {
    return false;
  }
}

export function getScaleForActor(actor = null) {
  return isD200ModeForActor(actor) ? 10 : 1;
}

function getItemsArray(actor) {
  if (!actor) return [];
  if (Array.isArray(actor.items?.contents)) return actor.items.contents;
  if (Array.isArray(actor.items)) return actor.items;
  return [];
}

function isItemActiveOnActor(item) {
  if (!item) return false;
  if (item.flags?.[MODULE_ID]?.isManagedTraumaBuff) return false;
  if (item.type === "buff") return item.system?.active === true;
  if (["equipment", "weapon", "armor", "shield"].includes(item.type)) {
    return item.system?.equipped === true;
  }
  return true; // feat, race, class, feature, trait
}

function getChangesFromItem(item) {
  const raw = item?.changes ?? item?.system?.changes;
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.contents)) return raw.contents;
  if (typeof raw[Symbol.iterator] === "function") return Array.from(raw);
  if (typeof raw === "object") return Object.values(raw);
  return [];
}

function evalSimpleFormula(formula, rollData = {}) {
  if (typeof formula === "number") return Number.isFinite(formula) ? formula : 0;
  const s = String(formula ?? "").trim().replace(/\[[^\]]*\]/g, "").trim();
  if (!s) return 0;
  if (/^[+-]?\d+(?:\.\d+)?$/.test(s)) return Number(s);
  try {
    if (typeof Roll !== "undefined" && Roll.safeEval) {
      const replaced = s.replace(/@([a-zA-Z0-9_.]+)/g, (_, path) => {
        const val = path.split(".").reduce((acc, k) => (acc != null ? acc[k] : undefined), rollData);
        return Number.isFinite(Number(val)) ? String(Number(val)) : "0";
      });
      const out = Roll.safeEval(replaced);
      return Number.isFinite(Number(out)) ? Number(out) : 0;
    }
  } catch (e) {}
  return 0;
}

/**
 * Collects ALL Vital Anatomy modifiers from an actor's equipped items, feats, traits, buffs,
 * PF1e native death-save bonuses, and dying negative-HP threshold bonuses!
 * Allows any PF1e item or ability to boost limb negative floors, max HP %, trauma saves,
 * called shot accuracy, or extra called shots per round just like core PF1e stats.
 */
export function evaluateActorAnatomyModifiers(actor) {
  const scale = getScaleForActor(actor);
  const mods = {
    negFloorAll: 0,
    negFloorByGroup: { head: 0, torso: 0, arm: 0, leg: 0, wing: 0 },
    regionMaxPct: 0,      // e.g. +5 adds +0.05 to each region's %
    regionMaxFlat: 0,     // flat HP added to each region's baseMax
    traumaSaveBonus: 0,   // stacks with CON mod & PF1e death save bonuses
    deathSaveBonus: 0,    // auto-detected PF1e death / stabilization bonuses
    dyingThresholdBonus: 0, // auto-detected bonuses to max negative HP before death
    calledShotAttackBonus: 0,
    extraCalledShotsPerRound: 0,
    armorHardnessLimbDrPctBonus: 0,
    itemWardPct: 0,
    hasArmorAnatomyFeat: false,
    hasItemDamageFeat: false,
    sources: []
  };

  if (!actor) return mods;
  const rollData = typeof actor.getRollData === "function" ? (actor.getRollData() || {}) : (actor.system || {});

  // 1. Auto-detect PF1e native dying / negative-HP threshold bonuses
  const hpSys = actor.system?.attributes?.hp || {};
  const conTotal = Number(actor.system?.abilities?.con?.total ?? actor.system?.abilities?.con?.value ?? (10 * scale));
  // PF1e v12 stores custom negative HP offsets / bonuses if set on actor (e.g., Orc Ferocity, Toughness variants, custom flags)
  const nativeNegBonus = Number(hpSys.negativeBonus ?? actor.system?.attributes?.deathThresholdBonus ?? 0);
  if (Number.isFinite(nativeNegBonus) && nativeNegBonus !== 0) {
    mods.dyingThresholdBonus += nativeNegBonus;
    mods.sources.push(`PF1e Dying Threshold (${nativeNegBonus >= 0 ? "+" : ""}${nativeNegBonus})`);
  }

  // 2. Scan all active/equipped Items, Feats, Traits, Equipment & Buffs!
  const items = getItemsArray(actor);
  for (const item of items) {
    if (!isItemActiveOnActor(item)) continue;
    const itemName = String(item.name || "");

    // 2a. Native PF1e `Changes` targeting our registered `vitalAnatomy*` keys OR death-save / dying bonuses
    for (const ch of getChangesFromItem(item)) {
      if (!ch) continue;
      const target = String(ch.target || ch.subTarget || "").trim();
      if (!target) continue;

      const targetDef = VITAL_ANATOMY_CHANGE_TARGETS[target];
      if (targetDef) {
        const val = Math.round(evalSimpleFormula(ch.formula ?? ch.value ?? 0, rollData));
        if (!val) continue;
        const sk = targetDef.statKey;
        if (sk === "negFloorAll") mods.negFloorAll += val;
        else if (sk.startsWith("negFloor_")) {
          const grp = sk.slice("negFloor_".length);
          if (mods.negFloorByGroup[grp] !== undefined) mods.negFloorByGroup[grp] += val;
        } else if (sk === "regionMaxPct") mods.regionMaxPct += val;
        else if (sk === "regionMaxFlat") mods.regionMaxFlat += val;
        else if (sk === "traumaSaveBonus") mods.traumaSaveBonus += val;
        else if (sk === "calledShotAttackBonus") mods.calledShotAttackBonus += val;
        else if (sk === "extraCalledShotsPerRound") mods.extraCalledShotsPerRound += val;
        else if (sk === "armorHardnessLimbDrPctBonus") {
          mods.armorHardnessLimbDrPctBonus += val;
          if (val > 0) mods.hasArmorAnatomyFeat = true;
        } else if (sk === "itemWardPct") mods.itemWardPct += val;
        mods.sources.push(`${itemName}: ${targetDef.label.replace("Vital Anatomy: ", "")} ${val >= 0 ? "+" : ""}${val}`);
        continue;
      }

      // Detect PF1e changes targeting death saves / stabilization / negative HP / dying threshold!
      const tgtLow = target.toLowerCase();
      const flavLow = String(ch.flavor || ch.name || "").toLowerCase();
      if (/death|stabiliz/i.test(tgtLow) || (tgtLow === "fort" && /death|stabiliz/i.test(flavLow))) {
        const val = Math.round(evalSimpleFormula(ch.formula ?? ch.value ?? 0, rollData));
        if (val) {
          mods.deathSaveBonus += val;
          mods.sources.push(`${itemName}: Death/Trauma Save ${val >= 0 ? "+" : ""}${val}`);
        }
      } else if (/neg.*hp|dying|death.*threshold/i.test(tgtLow)) {
        const val = Math.round(evalSimpleFormula(ch.formula ?? ch.value ?? 0, rollData));
        if (val) {
          mods.dyingThresholdBonus += val;
          mods.sources.push(`${itemName}: Negative HP Limit ${val >= 0 ? "+" : ""}${val}`);
        }
      }
    }

    // 2b. Recognize iconic PF1e feats/traits that boost dying threshold / stabilization / called shots
    if (item.type === "feat") {
      if (/\b(diehard|heroic\s*defiance)\b/i.test(itemName)) {
        const bonus = 2 * scale;
        mods.deathSaveBonus += bonus;
        mods.sources.push(`${itemName}: +${bonus} Trauma Save`);
      }
      if (/\b(greater\s*called\s*shot)\b/i.test(itemName)) {
        mods.extraCalledShotsPerRound += 1;
        mods.calledShotAttackBonus += 2 * scale;
        mods.sources.push(`${itemName}: +1 Called Shot/Rd, +${2 * scale} Called Shot Atk`);
      } else if (/\b(improved\s*called\s*shot)\b/i.test(itemName)) {
        mods.calledShotAttackBonus += 2 * scale;
        mods.sources.push(`${itemName}: +${2 * scale} Called Shot Atk`);
      }
      if (/\b(heart\s*of\s*the\s*wilderness|hard\s*to\s*kill|ferocity)\b/i.test(itemName)) {
        const extraNeg = Math.round(conTotal * 0.5);
        mods.dyingThresholdBonus += extraNeg;
        mods.sources.push(`${itemName}: +${extraNeg} Negative Floor`);
      }
      if (/\b(armor\s*deflection|hardened\s*plates|sectional\s*armor|vital\s*armor|reinforced\s*armor)\b/i.test(itemName)) {
        mods.hasArmorAnatomyFeat = true;
        if (/\b(armor\s*deflection|hardened\s*plates)\b/i.test(itemName) && mods.armorHardnessLimbDrPctBonus === 0) {
          mods.armorHardnessLimbDrPctBonus += 50;
        }
        mods.sources.push(`${itemName}: Vital Armor Mastery`);
      }
      if (/\b(item\s*sunder|gear\s*breaker|shatter\s*strike)\b/i.test(itemName)) {
        mods.hasItemDamageFeat = true;
        mods.sources.push(`${itemName}: Collateral Gear Strike`);
      }
    }

    // 2c. Direct module flag modifiers on any item (`flags["pf1-vital-anatomy"].modifiers`)
    const flMods = item.flags?.[MODULE_ID]?.modifiers;
    if (flMods && typeof flMods === "object") {
      if (Number(flMods.negFloorAll)) mods.negFloorAll += Number(flMods.negFloorAll);
      if (Number(flMods.regionMaxPct)) mods.regionMaxPct += Number(flMods.regionMaxPct);
      if (Number(flMods.regionMaxFlat)) mods.regionMaxFlat += Number(flMods.regionMaxFlat);
      if (Number(flMods.traumaSaveBonus)) mods.traumaSaveBonus += Number(flMods.traumaSaveBonus);
      if (Number(flMods.calledShotAttackBonus)) mods.calledShotAttackBonus += Number(flMods.calledShotAttackBonus);
      if (Number(flMods.extraCalledShotsPerRound)) mods.extraCalledShotsPerRound += Number(flMods.extraCalledShotsPerRound);
      for (const grp of ["head", "torso", "arm", "leg", "wing"]) {
        if (Number(flMods[`negFloor_${grp}`])) mods.negFloorByGroup[grp] += Number(flMods[`negFloor_${grp}`]);
      }
    }
  }

  return mods;
}

/**
 * Checks whether an actor is immune to Vital Anatomy (Ooze, Swarm, Elemental, Incorporeal, etc.,
 * or explicitly marked immune by the GM).
 */
export function isActorImmuneToAnatomy(actor, gmCfg = null) {
  if (!actor) return true;
  const cfg = gmCfg || getAnatomyGmConfig();
  if (cfg.enabled === false) return true;
  if (actor.type === "npc" && cfg.enableOnNpcs === false) return true;

  const actorFlag = actor.flags?.[MODULE_ID];
  if (actorFlag?.immune === true || actorFlag?.preset === "immune") return true;
  if (actorFlag?.immune === false) return false;

  const immuneSet = new Set((cfg.immuneCreatureTypes || []).map(x => String(x).toLowerCase()));
  if (immuneSet.size === 0) return false;

  const raceItems = actor.itemTypes?.race || getItemsArray(actor).filter(i => i.type === "race");
  const typeTokens = [
    String(actor.system?.traits?.creatureType || ""),
    String(actor.system?.details?.type || ""),
    String(actor.name || ""),
    ...raceItems.map(r => `${r.name || ""} ${r.system?.creatureType || ""} ${Array.from(r.system?.subTypes || []).join(" ")}`)
  ].join(" ").toLowerCase();

  for (const imm of immuneSet) {
    if (new RegExp(`\\b${imm}\\b`, "i").test(typeTokens)) return true;
  }
  return false;
}

/**
 * Auto-detects the best Anatomy Preset for an actor if the GM hasn't pinned a specific preset yet.
 */
export function detectAnatomyPresetForActor(actor, gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  if (isActorImmuneToAnatomy(actor, cfg)) return "immune";
  const saved = actor?.flags?.[MODULE_ID]?.preset;
  if (saved && ANATOMY_PRESETS[saved]) return saved;

  const nm = String(actor?.name || "").toLowerCase();
  const flySpd = Number(actor?.system?.attributes?.speed?.fly?.total ?? actor?.system?.attributes?.speed?.fly?.base ?? 0);
  if (/\b(hydra|ettin|chimera|cerberus)\b/i.test(nm)) return "multi_headed";
  if (/\b(dragon|wyvern|griffon|hippogriff|manticore|pegasus|sphinx)\b/i.test(nm)) return "dragon";
  if (/\b(kasatha|marilith|xill|shobhad|four-armed)\b/i.test(nm)) return "multi_armed";
  if (/\b(snake|viper|serpent|naga|wurm|wyrm|python|cobra|anaconda)\b/i.test(nm)) return "serpentine";
  if (/\b(wolf|dog|bear|horse|lion|tiger|boar|hound|panther|cat|stag|spider|beetle)\b/i.test(nm)) return "quadruped";
  if (flySpd > 0 && /\b(angel|devil|demon|gargoyle|harpy|erinyes|strix|winged|vampire|aarakocra)\b/i.test(nm)) return "winged_humanoid";
  return "humanoid";
}

export function getActorGeneralHp(actor) {
  const hp = actor?.system?.attributes?.hp || {};
  const max = Math.max(1, Math.round(Number(hp.max ?? hp.value ?? 10)));
  const value = Math.round(Number(hp.value ?? max));
  const offset = Number(hp.offset ?? (value - max));
  return { value, max, offset };
}

export function getEquippedArmorItem(actor) {
  const items = getItemsArray(actor);
  return items.find(i =>
    i.system?.equipped === true &&
    (i.type === "armor" || (i.type === "equipment" && String(i.system?.subType || i.system?.equipmentSubtype || "").toLowerCase() === "armor"))
  ) || null;
}

export function getEquippedItemsInRegion(actor, regionId) {
  const mappedSlots = REGION_TO_EQUIP_SLOTS[regionId] || [];
  if (!mappedSlots.length) return [];
  const slotSet = new Set(mappedSlots);
  const out = [];
  let ringIdx = 0;
  let weaponIdx = 0;
  for (const item of getItemsArray(actor)) {
    if (item.system?.equipped !== true) continue;
    if (!["weapon", "equipment", "armor", "shield"].includes(item.type)) continue;
    const subType = String(item.system?.subType || item.system?.equipmentSubtype || "").toLowerCase();
    const slotRaw = String(item.system?.slot || "").toLowerCase();
    if (subType === "armor" || item.type === "armor") continue; // Armor handled separately by Style B/C!

    let resolvedSlot = slotRaw;
    if (item.type === "weapon") {
      resolvedSlot = weaponIdx === 0 ? "mainHand" : "offHand";
      weaponIdx++;
    } else if (subType === "shield" || item.type === "shield") {
      resolvedSlot = "offHand";
    } else if (slotRaw === "ring") {
      resolvedSlot = ringIdx === 0 ? "ring1" : "ring2";
      ringIdx++;
    }
    if (slotSet.has(resolvedSlot)) out.push(item);
  }
  return out;
}

/**
 * Resolves which Armor Trauma Mode is active for `actor`:
 * - Global GM setting `armorDamageMode` ("off" | "sectional_hp" | "hardness_dr"), optionally gated by `armorModeRequireFeat`.
 * - OR even if global mode is "off", an actor with a feat/item granting `vitalAnatomyArmorHardnessPct > 0` unlocks "hardness_dr"!
 */
export function getEffectiveArmorModeForActor(actor, mods, gmCfg) {
  const cfg = gmCfg || getAnatomyGmConfig();
  const baseMode = String(cfg.armorDamageMode || "off");
  const hasFeatUnlock = Boolean(mods?.hasArmorAnatomyFeat || (mods?.armorHardnessLimbDrPctBonus || 0) > 0);
  if (baseMode !== "off") {
    if (cfg.armorModeRequireFeat === true && !hasFeatUnlock) return "off";
    return baseMode;
  }
  if ((mods?.armorHardnessLimbDrPctBonus || 0) > 0) return "hardness_dr";
  return "off";
}

/**
 * Repairs all (or one) localized armor section(s) on the actor's currently equipped armor (Style B).
 */
export async function repairArmorSections(actor, regionId = null, { postChat = true } = {}) {
  const armor = getEquippedArmorItem(actor);
  if (!armor) return null;
  const curSections = foundry.utils.deepClone(actor.flags?.[MODULE_ID]?.armorSections || {});
  if (regionId) {
    delete curSections[regionId];
  } else {
    for (const k of Object.keys(curSections)) delete curSections[k];
  }
  await actor.setFlag(MODULE_ID, "armorSections", curSections);
  if (postChat && typeof ChatMessage !== "undefined") {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="pf1 chat-card va-chat-card" style="padding:7px 9px; border-left:4px solid #3498db;"><strong>🔧 ${actor.name} — Armor Repaired (${armor.name})</strong><div style="font-size:0.84em; margin-top:2px;">Restored ${regionId ? `the <strong>${regionId}</strong> section` : "all localized armor sections"} to full structural integrity.</div></div>`
    });
  }
  return computeActorAnatomyState(actor);
}

/**
 * Computes the complete live anatomical state of an actor (pure read/compute — safe to call on render).
 * Includes:
 * - `baseMax`: snapshotted full-health region limit
 * - `effectiveMax`: proportional current cap (`floor(curGeneralHP * pct)`)
 * - `negFloor`: anchored negative trauma floor (`-(baseMax * mult + dyingBonuses + regionNegFloorBonus)`)
 * - `severity`: smooth 0..1 continuous ramp from 100% -> 25% of `effectiveMax`!
 * - `state`: "healthy" | "injured" | "crippled" | "debilitated"
 * - `traumaSave`: actor's CON + death-save + anatomy bonus & per-region Save DC!
 * - `armorSection`: optional Style B localized armor HP/hardness/broken state!
 */
export function computeActorAnatomyState(actor, gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  const scale = getScaleForActor(actor);
  const isD200 = scale === 10;
  const immune = isActorImmuneToAnatomy(actor, cfg);
  const presetId = detectAnatomyPresetForActor(actor, cfg);
  const mods = evaluateActorAnatomyModifiers(actor);
  const genHp = getActorGeneralHp(actor);
  const savedFlag = actor?.flags?.[MODULE_ID] || {};
  const customRegions = Array.isArray(savedFlag.customRegionIds) && savedFlag.customRegionIds.length
    ? savedFlag.customRegionIds
    : null;
  const regionIds = immune
    ? []
    : (customRegions || ANATOMY_PRESETS[presetId]?.regions || ANATOMY_PRESETS.humanoid.regions);

  const savedRegions = savedFlag.regions || {};
  const negMult = Math.max(0.1, Number(cfg.negativeFloorMultiplier ?? 1.0));
  const startRatio = Math.max(0.1, Math.min(1.0, Number(cfg.gradualDebuffStartPct ?? 100) / 100));
  const peakRatio = Math.max(0.01, Math.min(startRatio - 0.05, Number(cfg.gradualDebuffPeakPct ?? 25) / 100));

  const conMod = Number(actor?.system?.abilities?.con?.mod ?? 0);
  const traumaBaseDc = Math.round(Number(cfg.traumaSaveBaseDc1x ?? 10) * scale);
  const traumaSaveTotalBonus = conMod + mods.deathSaveBonus + mods.traumaSaveBonus;
  const traumaFailDamageFormula = isD200
    ? (String(cfg.traumaSaveFailDamageD200 || "1d20").trim() || "1d20")
    : (String(cfg.traumaSaveFailDamage1x || "1d2").trim() || "1d2");

  // Optional Armor Trauma Mode (Style B: Sectional Armor HP, Style C: Hardness Limb DR)
  const effectiveArmorMode = getEffectiveArmorModeForActor(actor, mods, cfg);
  const equippedArmor = getEquippedArmorItem(actor);
  const armorMaxHpRaw = Number(equippedArmor?.system?.hp?.max ?? equippedArmor?.system?.hp?.value ?? 0);
  const armorHardnessRaw = Number(equippedArmor?.system?.hardness ?? 0);
  const armorAcBonus = Number(equippedArmor?.system?.armor?.value ?? 0) + Number(equippedArmor?.system?.armor?.enh ?? 0);
  const savedArmorSections = savedFlag.armorSections || {};
  let brokenArmorSectionCount = 0;

  const regions = [];
  const totalPenalties = {};

  for (const rId of regionIds) {
    const def = getEffectiveRegionDef(rId, cfg);
    if (!def) continue;

    const effPct = Math.max(0.05, Math.min(1.0, Number(def.pct || 0.30) + (mods.regionMaxPct / 100)));
    const baseMax = Math.max(1, Math.floor(genHp.max * effPct) + mods.regionMaxFlat);
    const effectiveMax = Math.max(1, Math.min(baseMax, Math.floor(Math.max(0, genHp.value) * effPct) + mods.regionMaxFlat));

    // Anchored structural negative floor (never shrinks from untargeted AoE damage!)
    const groupNegBonus = mods.negFloorByGroup[def.group] || 0;
    const negFloorDepth = Math.max(
      1,
      Math.round(baseMax * negMult) + mods.dyingThresholdBonus + mods.negFloorAll + groupNegBonus
    );
    const negFloor = -negFloorDepth;

    const saved = savedRegions[rId];
    // If region hasn't been specifically damaged yet (`hp == null`), it tracks 100% of current effectiveMax
    const rawHp = (saved && typeof saved.hp === "number" && Number.isFinite(saved.hp))
      ? Math.min(effectiveMax, Math.round(saved.hp))
      : effectiveMax;
    const hp = Math.max(negFloor, rawHp);

    const ratio = effectiveMax > 0 ? Math.max(0, hp / effectiveMax) : 0;
    let state = "healthy";
    let severity = 0; // 0..1 within the gradual minor band
    let statusLabel = "Intact";

    if (hp <= negFloor) {
      state = "debilitated";
      severity = 1;
      statusLabel = def.debilitatedLabel || "Debilitated";
    } else if (hp <= 0) {
      state = "crippled";
      severity = 1;
      statusLabel = def.crippledLabel || "Crippled";
    } else if (hp < effectiveMax && ratio < startRatio) {
      state = "injured";
      severity = Math.max(0, Math.min(1, (startRatio - ratio) / Math.max(0.05, startRatio - peakRatio)));
      statusLabel = def.minorLabel || "Injured";
    }

    // Calculate active penalties for this region (continuous granular scaling in minor tier!)
    const activePenalties = {};
    if (state === "injured") {
      for (const [stat, val1x] of Object.entries(def.debuffs?.minor || {})) {
        const peakVal = stat === "speedPct" ? Number(val1x) : Number(val1x) * scale;
        const scaled = peakVal < 0
          ? -Math.round(Math.abs(peakVal) * severity)
          : Math.round(peakVal * severity);
        if (scaled !== 0) activePenalties[stat] = scaled;
      }
    } else if (state === "crippled") {
      for (const [stat, val1x] of Object.entries(def.debuffs?.crippled || {})) {
        const v = stat === "speedPct" ? Number(val1x) : Number(val1x) * scale;
        if (v !== 0) activePenalties[stat] = v;
      }
    } else if (state === "debilitated") {
      for (const [stat, val1x] of Object.entries(def.debuffs?.debilitated || {})) {
        const v = stat === "speedPct" ? Number(val1x) : Number(val1x) * scale;
        if (v !== 0) activePenalties[stat] = v;
      }
    }

    for (const [stat, val] of Object.entries(activePenalties)) {
      if (stat === "speedPct") {
        // Take the harshest speed reduction rather than stacking past -90%
        totalPenalties.speedPct = Math.max(-90, Math.min(totalPenalties.speedPct || 0, val));
      } else {
        totalPenalties[stat] = (totalPenalties[stat] || 0) + val;
      }
    }

    const calledShotPenalty = Math.min(0, (Number(def.calledShotPenalty1x || -3) * scale) + mods.calledShotAttackBonus);
    const traumaSaveDc = traumaBaseDc + Math.abs(Math.min(0, hp));

    // Critical Wounds stored on this region (from Called Shot Critical Aim -1x strikes)
    const maxCw = Math.max(1, Math.min(5, Math.round(Number(cfg.critWoundMaxPerRegion ?? 3))));
    const critWounds = Math.max(0, Math.min(maxCw, Math.round(Number(saved?.critWounds || 0))));
    const critWoundDmgTakenPct = Math.max(0, Math.min(25, Number(cfg.critWoundDmgTakenPct ?? 5)));
    const critWoundSavePen1x = Math.max(0, Math.min(5, Number(cfg.critWoundSavePenalty1x ?? 1)));
    const critWoundDmgBonusPct = critWounds * critWoundDmgTakenPct;
    const regionCritSavePenalty = -(critWounds * Math.round(critWoundSavePen1x * scale));

    // Optional Style B localized armor section for this region
    let armorSection = null;
    if (effectiveArmorMode === "sectional_hp" && equippedArmor && armorMaxHpRaw > 0) {
      const secMax = Math.max(1, Math.floor(armorMaxHpRaw * effPct));
      const secSaved = savedArmorSections[rId];
      const secHp = (secSaved && secSaved.armorId === equippedArmor.id && typeof secSaved.hp === "number" && Number.isFinite(secSaved.hp))
        ? Math.max(0, Math.min(secMax, Math.round(secSaved.hp)))
        : secMax;
      const broken = secHp <= 0;
      if (broken) brokenArmorSectionCount++;
      armorSection = {
        armorId: equippedArmor.id,
        armorName: equippedArmor.name,
        hp: secHp,
        max: secMax,
        hardness: armorHardnessRaw,
        acBonus: armorAcBonus,
        broken
      };
    }

    regions.push({
      id: rId,
      group: def.group,
      label: def.label,
      shortLabel: def.shortLabel || def.label,
      pct: effPct,
      baseMax,
      effectiveMax,
      negFloor,
      hp,
      ratio,
      pctOfCurrent: Math.round(ratio * 100),
      severity,
      state,
      statusLabel,
      stabilized: Boolean(saved?.stabilized) && hp < 0 && hp > negFloor,
      autoPassedRound: saved?.autoPassedRound ?? null,
      needsTraumaSave: hp < 0 && hp > negFloor && !saved?.stabilized,
      traumaSaveDc,
      calledShotPenalty,
      activePenalties,
      armorSection,
      critWounds,
      critWoundDmgBonusPct,
      regionCritSavePenalty
    });
  }

  // Body-wide Total Critical Wounds & Cumulative Thresholds (Critical Shock / Critical Overload)
  const totalCritWounds = regions.reduce((acc, r) => acc + (r.critWounds || 0), 0);
  const shockThresh = Math.max(2, Math.round(Number(cfg.critWoundShockThreshold ?? 3)));
  const overloadThresh = Math.max(shockThresh + 1, Math.round(Number(cfg.critWoundOverloadThreshold ?? 5)));
  let critWoundTier = "none";
  let critWoundTierLabel = "";
  let globalCritSavePenalty = 0;

  if (cfg.critWoundEnableThresholds !== false && totalCritWounds >= overloadThresh) {
    critWoundTier = "overload";
    critWoundTierLabel = "Critical Overload (Exhausted)";
    globalCritSavePenalty = -2 * scale;
    totalPenalties.fort = (totalPenalties.fort || 0) - 2 * scale;
    totalPenalties.ref = (totalPenalties.ref || 0) - 2 * scale;
    totalPenalties.will = (totalPenalties.will || 0) - 2 * scale;
    totalPenalties.atk = (totalPenalties.atk || 0) - 2 * scale;
    totalPenalties.speedPct = Math.max(-90, Math.min(totalPenalties.speedPct || 0, -50));
  } else if (cfg.critWoundEnableThresholds !== false && totalCritWounds >= shockThresh) {
    critWoundTier = "shock";
    critWoundTierLabel = "Critical Shock (Fatigued)";
    globalCritSavePenalty = -1 * scale;
    totalPenalties.fort = (totalPenalties.fort || 0) - 1 * scale;
    totalPenalties.ref = (totalPenalties.ref || 0) - 1 * scale;
    totalPenalties.will = (totalPenalties.will || 0) - 1 * scale;
    totalPenalties.atk = (totalPenalties.atk || 0) - 1 * scale;
  }

  for (const r of regions) {
    r.critWoundSavePenalty = r.regionCritSavePenalty + globalCritSavePenalty;
    r.effectiveTraumaSaveBonus = traumaSaveTotalBonus + r.critWoundSavePenalty;
  }

  const effectiveHardnessDrPct = effectiveArmorMode === "hardness_dr"
    ? Math.max(0, (cfg.armorDamageMode === "hardness_dr" ? Number(cfg.armorHardnessLimbDrPct ?? 100) : 0) + Number(mods.armorHardnessLimbDrPctBonus || 0))
    : 0;

  return {
    immune,
    scale,
    isD200,
    presetId,
    genHp,
    mods,
    traumaSave: {
      conMod,
      deathSaveBonus: mods.deathSaveBonus,
      traumaSaveBonus: mods.traumaSaveBonus,
      globalCritSavePenalty,
      totalBonus: traumaSaveTotalBonus + globalCritSavePenalty,
      baseDc: traumaBaseDc,
      failDamageFormula: traumaFailDamageFormula
    },
    critWoundsSummary: {
      total: totalCritWounds,
      maxPerRegion: Math.max(1, Math.min(5, Math.round(Number(cfg.critWoundMaxPerRegion ?? 3)))),
      shockThreshold: shockThresh,
      overloadThreshold: overloadThresh,
      tier: critWoundTier,
      tierLabel: critWoundTierLabel,
      globalSavePenalty: globalCritSavePenalty,
      dmgPctPerWound: Math.max(0, Math.min(25, Number(cfg.critWoundDmgTakenPct ?? 5))),
      savePenaltyPerWound1x: Math.max(0, Math.min(5, Number(cfg.critWoundSavePenalty1x ?? 1)))
    },
    armorSummary: {
      mode: effectiveArmorMode,
      itemId: equippedArmor?.id || null,
      itemName: equippedArmor?.name || null,
      hardness: armorHardnessRaw,
      maxHp: armorMaxHpRaw,
      acBonus: armorAcBonus,
      brokenCount: brokenArmorSectionCount,
      sectionLimbDmgPct: Math.max(0, Math.min(100, Number(cfg.armorSectionLimbDmgPct ?? 50))),
      sectionArmorDmgPct: Math.max(0, Math.min(100, Number(cfg.armorSectionArmorDmgPct ?? 50))),
      sectionHardnessPct: Math.max(0, Math.min(100, Number(cfg.armorSectionHardnessPct ?? 100))),
      effectiveSectionHardness: Math.round(armorHardnessRaw * Math.max(0, Math.min(100, Number(cfg.armorSectionHardnessPct ?? 100))) / 100),
      hardnessDrPct: effectiveHardnessDrPct,
      hardnessDrFlat: effectiveArmorMode === "hardness_dr" && equippedArmor ? Math.round(armorHardnessRaw * effectiveHardnessDrPct / 100) : 0
    },
    regions,
    regionMap: Object.fromEntries(regions.map(r => [r.id, r])),
    totalPenalties
  };
}

/**
 * Persists region HP changes onto `actor.flags["pf1-vital-anatomy"].regions`
 * and syncs the managed PF1e Buff (`Vital Anatomy: Trauma Penalties`).
 */
export async function saveActorAnatomyRegions(actor, nextRegionsMap, extraFlags = {}) {
  if (!actor) return null;
  const curFlag = foundry.utils.deepClone(actor.flags?.[MODULE_ID] || {});
  const merged = {
    ...curFlag,
    ...extraFlags,
    regions: nextRegionsMap,
    lastGeneralHp: getActorGeneralHp(actor).value
  };
  await actor.setFlag(MODULE_ID, "regions", merged.regions);
  await actor.setFlag(MODULE_ID, "lastGeneralHp", merged.lastGeneralHp);
  for (const [k, v] of Object.entries(extraFlags)) {
    await actor.setFlag(MODULE_ID, k, v);
  }
  const updatedState = computeActorAnatomyState(actor);
  await syncActorTraumaBuff(actor, updatedState);
  return updatedState;
}

/**
 * Creates, updates, or removes a single managed PF1e Buff item (`Vital Anatomy: Trauma Penalties`)
 * so every granular limb penalty flows natively into PF1e attacks, saves, AC, skills, and speed!
 */
export async function syncActorTraumaBuff(actor, anatomyState = null) {
  if (!actor || typeof actor.createEmbeddedDocuments !== "function") return;
  const state = anatomyState || computeActorAnatomyState(actor);
  const existingBuff = getItemsArray(actor).find(i => i.type === "buff" && i.flags?.[MODULE_ID]?.isManagedTraumaBuff);
  const pens = state.totalPenalties || {};

  const targetMap = {
    atk: "attack",
    ac: "ac",
    fort: "fort",
    ref: "ref",
    will: "will",
    cmd: "cmd",
    per: "skill.per",
    acr: "skill.acr",
    fly: "skill.fly",
    concentration: "concentration"
  };

  const pf1Targets = globalThis.pf1?.config?.buffTargets || null;
  const resolveTarget = (key) => {
    const candidate = targetMap[key];
    if (!candidate) return null;
    if (!pf1Targets) return candidate;
    if (pf1Targets[candidate]) return candidate;
    if (candidate === "concentration" && pf1Targets.conc) return "conc";
    if (candidate.startsWith("skill.")) return candidate;
    return candidate;
  };

  const changes = [];
  for (const [stat, val] of Object.entries(pens)) {
    if (!val) continue;
    if (stat === "speedPct") {
      const baseLand = Number(actor.system?.attributes?.speed?.land?.base ?? 30);
      const red = -Math.max(5, Math.floor((baseLand * Math.abs(val) / 100) / 5) * 5);
      changes.push({
        _id: foundry.utils.randomID(8),
        formula: `${red}`,
        operator: "add",
        target: "landSpeed",
        type: "untyped",
        priority: null
      });
    } else {
      const resolvedTarget = resolveTarget(stat);
      if (resolvedTarget) {
        changes.push({
          _id: foundry.utils.randomID(8),
          formula: `${val}`,
          operator: "add",
          target: resolvedTarget,
          type: "untyped",
          priority: null
        });
      }
    }
  }

  const affectedLines = state.regions
    .filter(r => r.state !== "healthy")
    .map(r => `<li><strong>${r.label}</strong> (${r.hp}/${r.effectiveMax} HP · <em>${r.statusLabel}</em>): ${Object.entries(r.activePenalties).map(([k, v]) => `${k.toUpperCase()} ${v > 0 ? "+" : ""}${v}${k === "speedPct" ? "%" : ""}`).join(", ") || "Trauma active"}</li>`)
    .join("");

  if (changes.length === 0) {
    if (existingBuff) {
      try { await actor.deleteEmbeddedDocuments("Item", [existingBuff.id]); } catch (e) {}
    }
    return;
  }

  const descHtml = `<p>Automatically managed by <strong>Vitals</strong>. Penalties scale continuously as limb HP drops from 100% to 25% of current max HP, escalating at 0 HP (Crippled) and Negative Floor (Debilitated).</p><ul>${affectedLines}</ul>`;

  const buildNewBuffDoc = () => ({
    name: "Vitals: Trauma Penalties",
    type: "buff",
    img: "icons/svg/blood.svg",
    system: {
      subType: "temp",
      active: true,
      changes,
      description: { value: descHtml }
    },
    flags: {
      [MODULE_ID]: { isManagedTraumaBuff: true },
      [D200_MODULE_ID]: { is10xScaled: state.isD200 }
    }
  });

  const createAndMigrateBuff = async () => {
    const created = await actor.createEmbeddedDocuments("Item", [buildNewBuffDoc()]);
    const buff = created?.[0];
    if (buff) {
      try {
        const mig = globalThis.pf1?.migrations;
        if (mig?.migrateItem) await mig.migrateItem(buff);
        else if (mig?.migrateDocument) await mig.migrateDocument(buff);
        else if (typeof buff.migrate === "function") await buff.migrate();
      } catch (_e) {}
    }
    return buff;
  };

  if (existingBuff) {
    // Check for PF1e v12 pending fragile migrations BEFORE calling `.update()` so PF1e never logs an error!
    const hasPendingMig = Boolean(
      existingBuff.hasPendingMigrations ||
      existingBuff.needsMigration ||
      existingBuff.system?.hasMigration ||
      existingBuff.system?._migrations?.length ||
      existingBuff._source?.system?.hideFromToken !== undefined ||
      (Array.isArray(existingBuff._source?.system?.changes) && existingBuff._source.system.changes.some(c => c?.type === "penalty"))
    );
    if (hasPendingMig) {
      try {
        const mig = globalThis.pf1?.migrations;
        if (mig?.migrateItem) await mig.migrateItem(existingBuff);
        else if (mig?.migrateDocument) await mig.migrateDocument(existingBuff);
        else if (typeof existingBuff.migrate === "function") await existingBuff.migrate();
      } catch (_e) {}
    }

    let updated = null;
    try {
      updated = await existingBuff.update({
        "system.active": true,
        "system.changes": changes,
        "system.description.value": descHtml,
        [`flags.${D200_MODULE_ID}.is10xScaled`]: state.isD200
      });
    } catch (e) {
      updated = null;
    }
    if (!updated) {
      // Fallback if an older/migrated buff instance refuses in-place update: replace cleanly
      try { await actor.deleteEmbeddedDocuments("Item", [existingBuff.id]); } catch (_e) {}
      await createAndMigrateBuff();
    }
  } else {
    await createAndMigrateBuff();
  }
}

/**
 * Helper to adjust PF1e v12 Actor General HP cleanly (PF1e v12 tracks damage via `system.attributes.hp.offset`).
 */
export async function adjustActorGeneralHp(actor, deltaHp) {
  if (!actor || !deltaHp) return;
  const gen = getActorGeneralHp(actor);
  const nextVal = Math.min(gen.max, gen.value + Math.round(deltaHp));
  const nextOffset = nextVal - gen.max;
  // Tag so our `updateActor` listener knows this came from Vital Anatomy and avoids double-processing!
  actor._vitalAnatomyInternalHpUpdate = true;
  try {
    await actor.update({ "system.attributes.hp.offset": nextOffset });
  } finally {
    setTimeout(() => { delete actor._vitalAnatomyInternalHpUpdate; }, 50);
  }
}

/**
 * Directly sets an Actor's current General HP (never changes stat-determined Max HP!)
 * and syncs region proportional caps cleanly without treating it as targeted limb healing/damage.
 */
export async function setActorGeneralHpDirect(actor, exactHp) {
  if (!actor || !Number.isFinite(Number(exactHp))) return null;
  const gen = getActorGeneralHp(actor);
  const nextVal = Math.min(gen.max, Math.round(Number(exactHp)));
  const nextOffset = nextVal - gen.max;
  actor._vitalAnatomyInternalHpUpdate = true;
  try {
    await actor.update({ "system.attributes.hp.offset": nextOffset });
  } finally {
    setTimeout(() => { delete actor._vitalAnatomyInternalHpUpdate; }, 50);
  }
  const state = computeActorAnatomyState(actor);
  const nextMap = {};
  for (const r of state.regions) {
    const savedRaw = actor.flags?.[MODULE_ID]?.regions?.[r.id]?.hp;
    if (savedRaw === null || savedRaw === undefined) {
      nextMap[r.id] = { hp: null, stabilized: false, autoPassedRound: r.autoPassedRound, critWounds: r.critWounds || 0 };
    } else {
      const clamped = Math.max(r.negFloor, Math.min(r.effectiveMax, Math.round(savedRaw)));
      nextMap[r.id] = {
        hp: clamped >= r.baseMax ? null : clamped,
        stabilized: clamped >= 0 ? false : r.stabilized,
        autoPassedRound: r.autoPassedRound,
        critWounds: r.critWounds || 0
      };
    }
  }
  return await saveActorAnatomyRegions(actor, nextMap);
}

/**
 * Directly sets a specific Body Region's current HP value (strictly clamped between `negFloor` and `effectiveMax`)
 * without altering General HP or Max HP!
 */
export async function setLimbHpDirect(actor, regionId, exactHp) {
  if (!actor || !Number.isFinite(Number(exactHp))) return null;
  const beforeState = computeActorAnatomyState(actor);
  const reg = beforeState.regionMap[regionId];
  if (!reg) return null;

  const clamped = Math.max(reg.negFloor, Math.min(reg.effectiveMax, Math.round(Number(exactHp))));
  const nextMap = {};
  for (const r of beforeState.regions) {
    const savedRaw = actor.flags?.[MODULE_ID]?.regions?.[r.id]?.hp;
    if (r.id === regionId) {
      // Only clear to `null` (fully restored) if set all the way to full-health `baseMax`!
      nextMap[r.id] = {
        hp: clamped >= r.baseMax ? null : clamped,
        stabilized: clamped >= 0 ? false : r.stabilized,
        autoPassedRound: r.autoPassedRound,
        critWounds: r.critWounds || 0
      };
    } else {
      const preserved = (savedRaw === null || savedRaw === undefined) ? null : Math.max(r.negFloor, Math.min(r.effectiveMax, Math.round(savedRaw)));
      nextMap[r.id] = {
        hp: preserved !== null && preserved >= r.baseMax ? null : preserved,
        stabilized: r.stabilized,
        autoPassedRound: r.autoPassedRound,
        critWounds: r.critWounds || 0
      };
    }
  }
  const updatedState = await saveActorAnatomyRegions(actor, nextMap);
  const updatedReg = updatedState?.regionMap?.[regionId];
  if (updatedReg) {
    await evaluateVitalsTriggers({
      actor,
      regionId,
      beforeRegion: reg,
      afterRegion: updatedReg,
      afterState: updatedState,
      eventType: "direct",
      helpers: { adjustHp: adjustActorGeneralHp, applyLimbDamage: applyTargetedLimbDamage, applyLimbHeal: applyTargetedLimbHealing }
    });
  }
  return updatedState;
}

/**
 * Applies a Targeted Strike (Called Shot) to `regionId`:
 * - Optional Style B (`sectional_hp`): Dented Helm–style split (default 50% Limb / 50% Armor, tunable sliders) with tunable Armor Hardness % applied to the armor's share; 0 HP breaks that armor section and overflows excess damage to the limb!
 * - Optional Style C (`hardness_dr` or feat unlock): ignores armor HP (unless sundered) and reduces limb trauma by % of armor hardness!
 * - Optional Style A (`itemDamageEnabled`): chance-based collateral damage to worn magic/slotted items in that struck region!
 * - Subtracts resulting damage from BOTH General HP & targeted region HP (without double-dipping!).
 */
export async function applyTargetedLimbDamage(actor, regionId, damageAmount, { sourceLabel = "Targeted Strike", postChat = true, attacker = null, rollFn = null, criticalAim = null } = {}) {
  const rawDmg = Math.max(0, Math.round(Number(damageAmount || 0)));
  if (!actor || rawDmg <= 0) return null;

  const gmCfg = getAnatomyGmConfig();
  const beforeState = computeActorAnatomyState(actor, gmCfg);
  if (beforeState.immune) {
    await adjustActorGeneralHp(actor, -rawDmg);
    return { immune: true, dmg: rawDmg };
  }

  const targetRegion = beforeState.regionMap[regionId];
  if (!targetRegion) return null;

  let generalDmg = rawDmg;
  let limbDmg = rawDmg;
  const extraChatNotes = [];
  let armorResult = null;
  let itemResult = null;
  let criticalAimResult = null;

  // ── Optional Style B: Localized Sectional Armor HP & Hardness (Dented Helm Split) ──
  const armorMode = beforeState.armorSummary?.mode || "off";
  const equippedArmor = getEquippedArmorItem(actor);
  if (armorMode === "sectional_hp" && equippedArmor && targetRegion.armorSection) {
    const sec = targetRegion.armorSection;
    if (!sec.broken) {
      const limbPctRaw = Math.max(0, Math.min(100, Number(gmCfg.armorSectionLimbDmgPct ?? 50)));
      const armorPctRaw = Math.max(0, Math.min(100, Number(gmCfg.armorSectionArmorDmgPct ?? 50)));
      const hardnessPctRaw = Math.max(0, Math.min(100, Number(gmCfg.armorSectionHardnessPct ?? 100)));

      const directLimbShare = Math.round(rawDmg * (limbPctRaw / 100));
      const armorIncoming = Math.round(rawDmg * (armorPctRaw / 100));
      const effectiveHardness = Math.round(Math.max(0, sec.hardness) * (hardnessPctRaw / 100));
      const hardnessAbsorbed = Math.min(armorIncoming, effectiveHardness);
      const armorPostHardness = Math.max(0, armorIncoming - effectiveHardness);

      const armorDmgTaken = Math.min(sec.hp, armorPostHardness);
      const nextSecHp = Math.max(0, sec.hp - armorDmgTaken);
      const armorOverflow = Math.max(0, armorPostHardness - armorDmgTaken);

      const nextSections = foundry.utils.deepClone(actor.flags?.[MODULE_ID]?.armorSections || {});
      nextSections[regionId] = { armorId: equippedArmor.id, hp: nextSecHp };
      await actor.setFlag(MODULE_ID, "armorSections", nextSections);

      // Final damage reaching limb/body = direct limb split + unabsorbed overflow if armor section broke (capped at rawDmg)
      const finalDmg = Math.min(rawDmg, directLimbShare + armorOverflow);
      generalDmg = finalDmg;
      limbDmg = finalDmg;
      armorResult = {
        mode: "sectional_hp",
        armorName: sec.armorName,
        limbDmgPct: limbPctRaw,
        armorDmgPct: armorPctRaw,
        hardnessPct: hardnessPctRaw,
        directLimbShare,
        armorIncoming,
        effectiveHardness,
        hardnessAbsorbed,
        armorDmgTaken,
        armorOverflow,
        nextSecHp,
        secMax: sec.max,
        brokenNow: nextSecHp <= 0,
        acBonusLost: nextSecHp <= 0 ? sec.acBonus : 0
      };
      extraChatNotes.push(
        `<div style="font-size:0.82em; margin-top:3px; color:#8ecae6;"><strong>${sec.armorName} (${targetRegion.shortLabel}):</strong> Split ${limbPctRaw}% Limb (${directLimbShare}) / ${armorPctRaw}% Armor (${armorIncoming}) · Hardness (${hardnessPctRaw}%) blocked ${hardnessAbsorbed}, armor took <strong>${armorDmgTaken}</strong> (${nextSecHp}/${sec.max} HP)${armorOverflow > 0 ? `, +${armorOverflow} overflow` : ""}${armorResult.brokenNow ? ` — <strong style="color:#ff6b6b;">SECTION BROKEN (-${sec.acBonus} AC to ${targetRegion.label})</strong>` : ""}.</div>`
      );
    } else {
      extraChatNotes.push(
        `<div style="font-size:0.82em; margin-top:3px; color:#ff9d9d;"><strong>${sec.armorName} (${targetRegion.shortLabel}) is BROKEN:</strong> No armor protection on this region (-${sec.acBonus} AC).</div>`
      );
    }
  } else if (armorMode === "hardness_dr" && equippedArmor && beforeState.armorSummary.hardnessDrFlat > 0) {
    // ── Optional Style C: Armor Hardness Limb DR (Armor HP ignored unless sundered!) ──
    const dr = beforeState.armorSummary.hardnessDrFlat;
    const blocked = Math.min(limbDmg, dr);
    limbDmg = Math.max(0, limbDmg - dr);
    if (gmCfg.armorHardnessReducesGeneralHp === true) {
      generalDmg = Math.max(0, generalDmg - dr);
    }
    armorResult = {
      mode: "hardness_dr",
      armorName: equippedArmor.name,
      hardnessDrBlocked: blocked,
      hardnessDrPct: beforeState.armorSummary.hardnessDrPct
    };
    extraChatNotes.push(
      `<div style="font-size:0.82em; margin-top:3px; color:#8ecae6;"><strong>${equippedArmor.name} Hardness DR (${armorResult.hardnessDrPct}%):</strong> Reduced ${targetRegion.label} trauma by <strong>${blocked}</strong> (Armor HP intact).</div>`
    );
  }

  // ── Existing Critical Wound Vulnerability (+X% damage taken on wounded region that gets through armor) ──
  if (limbDmg > 0 && targetRegion.critWounds > 0 && targetRegion.critWoundDmgBonusPct > 0) {
    const extraLimbDmg = Math.max(1, Math.round(limbDmg * (targetRegion.critWoundDmgBonusPct / 100)));
    limbDmg += extraLimbDmg;
    let genAdded = 0;
    if (gmCfg.critWoundDmgScope === "all" && generalDmg > 0) {
      genAdded = Math.max(1, Math.round(generalDmg * (targetRegion.critWoundDmgBonusPct / 100)));
      generalDmg += genAdded;
    }
    extraChatNotes.push(
      `<div style="font-size:0.82em; margin-top:3px; color:#ff9e80;"><strong>Critical Wounds (${targetRegion.critWounds}):</strong> +${targetRegion.critWoundDmgBonusPct}% damage taken on ${targetRegion.label} (+${extraLimbDmg} limb dmg${genAdded ? `, +${genAdded} general dmg` : ""}).</div>`
    );
  }

  // ── Optional Style A: Chance-Based Collateral Damage to Worn Magic / Slotted Item ──
  const attackerMods = attacker ? evaluateActorAnatomyModifiers(attacker) : null;
  const itemDmgAllowed = gmCfg.itemDamageEnabled === true &&
    (gmCfg.itemDamageRequireFeat !== true || Boolean(attackerMods?.hasItemDamageFeat));
  const eligibleThreshold = gmCfg.itemDamageOnlyBelowHalf !== true || (targetRegion.hp - limbDmg) <= Math.floor(targetRegion.effectiveMax * 0.5);
  if (itemDmgAllowed && eligibleThreshold && rawDmg > 0) {
    const slotItems = getEquippedItemsInRegion(actor, regionId);
    if (slotItems.length > 0) {
      const baseChance = Math.max(0, Math.min(100, Number(gmCfg.itemDamageChancePct ?? 25)));
      const effectiveChance = Math.max(0, baseChance - Number(beforeState.mods.itemWardPct || 0));
      let roll100 = 0;
      if (typeof rollFn === "function") {
        roll100 = Number(await rollFn("1d100"));
      } else {
        roll100 = Math.floor(Math.random() * 100) + 1;
      }
      if (effectiveChance > 0 && roll100 <= effectiveChance) {
        const chosenItem = slotItems[0];
        const iHard = Number(chosenItem.system?.hardness ?? 0);
        const iMax = Number(chosenItem.system?.hp?.max ?? chosenItem.system?.hp?.value ?? 10);
        const iCur = Number(chosenItem.system?.hp?.value ?? iMax);
        const pctHit = Math.max(1, Math.min(100, Number(gmCfg.itemDamagePctOfHit ?? 50))) / 100;
        const iDmg = Math.max(0, Math.round(rawDmg * pctHit) - iHard);
        const nextItemHp = Math.max(0, iCur - iDmg);
        if (iDmg > 0 && typeof chosenItem.update === "function") {
          try { await chosenItem.update({ "system.hp.value": nextItemHp }); } catch (e) {}
        }
        itemResult = { itemId: chosenItem.id, itemName: chosenItem.name, roll100, effectiveChance, iHard, iDmg, nextItemHp, iMax };
        extraChatNotes.push(
          `<div style="font-size:0.82em; margin-top:3px; color:#f7b801;"><strong>Collateral Item Hit (${chosenItem.name}):</strong> Rolled ${roll100} <= ${effectiveChance}% · ${iDmg > 0 ? `Took <strong>${iDmg}</strong> dmg (Hardness ${iHard}) -> ${nextItemHp}/${iMax} HP${nextItemHp <= Math.floor(iMax / 2) ? " (BROKEN)" : ""}` : `Hardness ${iHard} absorbed all collateral damage`}.</div>`
        );
      }
    }
  }

  // ── Optional Critical Aim (-1x Crit Multiplier on Declared Called Shot Crit) ──
  let addCritWound = 0;
  if (criticalAim?.subTargetId && gmCfg.enableCriticalAim !== false) {
    const subDef = getCriticalSubTargetById(criticalAim.subTargetId, gmCfg);
    if (subDef && subDef.parentGroup === targetRegion.group) {
      // Respect Smooth Fortification from D200 Core if active (100% blocks; partial grants Fort save bonus via fortificationSaveRatioPct)
      const fortCalc = computeFortificationSaveBonus(actor, beforeState.isD200, gmCfg);
      const fortPct = fortCalc.fortPct;

      if (fortPct >= 100) {
        criticalAimResult = { blockedByFortification: true, fortPct, subTarget: subDef };
        extraChatNotes.push(
          `<div style="font-size:0.82em; margin-top:3px; color:#9bb0d4;"><strong>Critical Aim (${subDef.label}) Negated:</strong> Target's 100% Fortification prevented the Critical Affliction and Critical Wound.</div>`
        );
      } else {
        addCritWound = 1;
        const maxCw = Math.max(1, Math.min(5, Math.round(Number(gmCfg.critWoundMaxPerRegion ?? 3))));
        const nextCwCount = Math.min(maxCw, (targetRegion.critWounds || 0) + 1);
        const fortBonus = fortCalc.bonus;
        const afflictionDc = beforeState.traumaSave.baseDc + Math.max(beforeState.scale, Math.round(limbDmg / 4));
        const multFrom = Math.max(2, Math.round(Number(criticalAim.critMult || 2)));
        const multTo = Math.max(1, multFrom - 1);
        const effSummary = beforeState.isD200 ? subDef.summaryD200 : subDef.summary1x;
        const durFormula = String(subDef.durationFormula || gmCfg.critAfflictionDurationFormula || "1d4").trim() || "1d4";
        criticalAimResult = {
          blockedByFortification: false,
          subTarget: subDef,
          multFrom,
          multTo,
          afflictionDc,
          fortPct,
          fortBonus,
          nextCritWounds: nextCwCount,
          regionSavePenalty: targetRegion.critWoundSavePenalty
        };
        extraChatNotes.push(
          `<div style="font-size:0.83em; margin-top:4px; padding:5px 7px; border-radius:4px; background:rgba(242,207,132,0.12); border:1px solid rgba(242,207,132,0.45); color:#f2cf84;">
            <strong>Critical Aim (-1x: x${multFrom} -> x${multTo}) — ${subDef.label}: ${subDef.afflictionName}</strong>
            <div style="color:#e6ecf7; margin-top:2px;">${effSummary} · <em>${durFormula} rounds (Fort save: 1 round)</em></div>
            <div style="color:#cfd8e6; margin-top:2px;">Fort DC <strong>${afflictionDc}</strong>${targetRegion.critWoundSavePenalty ? ` · Crit Wounds ${targetRegion.critWoundSavePenalty}` : ""}${fortBonus ? ` · Fortification +${fortBonus} (${fortPct}%)` : ""}</div>
            <div style="color:#ff9e80; margin-top:2px;">Stamped <strong>+1 Critical Wound</strong> on ${targetRegion.label} (Now <strong>${nextCwCount}/${maxCw}</strong>).</div>
            <button type="button" class="va-chat-affliction-btn" data-actor-uuid="${actor.uuid}" data-region-id="${regionId}" data-sub-target="${subDef.id}" data-dc="${afflictionDc}" style="margin-top:5px; width:100%; padding:4px 8px; cursor:pointer; background:#7d5a12; color:#fff; border:1px solid #f2cf84; border-radius:4px; font-weight:700;">
              Roll Critical Affliction Save (${subDef.label} · Fort DC ${afflictionDc})
            </button>
          </div>`
        );
      }
    }
  }

  // 1. Reduce General HP first (lowering effectiveMax for all intact regions proportionally)
  if (generalDmg > 0) {
    await adjustActorGeneralHp(actor, -generalDmg);
  }
  const afterGen = getActorGeneralHp(actor);

  // 2. Build next regions map: targeted limb takes direct damage (strictly numeric unless full baseMax!),
  //    untouched intact regions stay `hp: null` while previously damaged regions preserve numeric HP!
  const maxCw = Math.max(1, Math.min(5, Math.round(Number(gmCfg.critWoundMaxPerRegion ?? 3))));
  const nextMap = {};
  for (const r of beforeState.regions) {
    const newEffMax = Math.max(1, Math.min(r.baseMax, Math.floor(Math.max(0, afterGen.value) * r.pct) + beforeState.mods.regionMaxFlat));
    const savedRaw = actor.flags?.[MODULE_ID]?.regions?.[r.id]?.hp;
    if (r.id === regionId) {
      const nextHp = Math.max(r.negFloor, Math.min(newEffMax, r.hp - limbDmg));
      const nextCw = Math.min(maxCw, (r.critWounds || 0) + addCritWound);
      nextMap[r.id] = {
        hp: nextHp >= r.baseMax ? null : nextHp,
        stabilized: limbDmg > 0 ? false : r.stabilized,
        autoPassedRound: limbDmg > 0 ? null : r.autoPassedRound,
        critWounds: nextCw
      };
    } else {
      const wasUntouched = savedRaw === null || savedRaw === undefined;
      const clampedOther = Math.max(r.negFloor, Math.min(newEffMax, r.hp));
      nextMap[r.id] = {
        hp: (wasUntouched || clampedOther >= r.baseMax) ? null : clampedOther,
        stabilized: r.stabilized,
        autoPassedRound: r.autoPassedRound,
        critWounds: r.critWounds || 0
      };
    }
  }

  const finalState = await saveActorAnatomyRegions(actor, nextMap);
  const updatedReg = finalState.regionMap[regionId];

  if (addCritWound > 0 && finalState.critWoundsSummary.tier !== "none" && beforeState.critWoundsSummary.tier !== finalState.critWoundsSummary.tier) {
    extraChatNotes.push(
      `<div style="font-size:0.83em; margin-top:4px; color:#ff6b6b; font-weight:700;">Total Critical Wounds (${finalState.critWoundsSummary.total}): Triggered ${finalState.critWoundsSummary.tierLabel}!</div>`
    );
  }

  // Evaluate Per-Actor + Global Vitals Triggers (thresholds, on_damage, and on_armor_break!)
  const trigHelpers = { adjustHp: adjustActorGeneralHp, applyLimbDamage: applyTargetedLimbDamage, applyLimbHeal: applyTargetedLimbHealing, rollFn };
  const firedTriggers = await evaluateVitalsTriggers({
    actor,
    regionId,
    beforeRegion: targetRegion,
    afterRegion: updatedReg,
    afterState: finalState,
    eventType: "damage",
    amount: limbDmg,
    helpers: trigHelpers
  });
  if (armorResult?.brokenNow) {
    const breakTrigs = await evaluateVitalsTriggers({
      actor,
      regionId,
      beforeRegion: targetRegion,
      afterRegion: updatedReg,
      afterState: finalState,
      eventType: "armor_break",
      amount: armorResult.armorDmgTaken,
      helpers: trigHelpers
    });
    firedTriggers.push(...breakTrigs);
  }

  if (postChat && typeof ChatMessage !== "undefined") {
    const stateColor = updatedReg.state === "debilitated" ? "#c0392b"
      : updatedReg.state === "crippled" ? "#e67e22"
      : updatedReg.state === "injured" ? "#f1c40f" : "#2ecc71";
    const ts = finalState.traumaSave;
    const effBonus = updatedReg.effectiveTraumaSaveBonus ?? ts.totalBonus;
    const bonusSign = effBonus >= 0 ? "+" : "";
    const traumaSaveBanner = updatedReg.needsTraumaSave
      ? `
        <div style="margin-top:5px; padding:5px 7px; border-radius:4px; background:rgba(192,57,43,0.16); border:1px solid rgba(231,76,60,0.6); font-size:0.83em;">
          <strong style="color:#ff8a8a;">Trauma Save Required: DC ${updatedReg.traumaSaveDc}</strong>
          <div style="margin-top:2px;">Save Bonus: <strong>${bonusSign}${effBonus}</strong> (CON ${ts.conMod >= 0 ? "+" : ""}${ts.conMod}${ts.deathSaveBonus ? `, Death +${ts.deathSaveBonus}` : ""}${ts.traumaSaveBonus ? `, Vitals +${ts.traumaSaveBonus}` : ""}${updatedReg.critWoundSavePenalty ? `, Crit Wounds ${updatedReg.critWoundSavePenalty}` : ""}) · Fail: <strong>${ts.failDamageFormula}</strong> limb trauma dmg</div>
          <button type="button" class="va-chat-trauma-btn" data-actor-uuid="${actor.uuid}" data-region-id="${regionId}" style="margin-top:5px; width:100%; padding:4px 8px; cursor:pointer; background:#7b241c; color:#fff; border:1px solid #e74c3c; border-radius:4px; font-weight:700;">Roll Trauma Save (${updatedReg.label} · DC ${updatedReg.traumaSaveDc})</button>
        </div>
      `
      : "";
    const trigNote = firedTriggers.length
      ? `<div style="font-size:0.8em; margin-top:3px; color:#d6b8ff;">Triggers: ${firedTriggers.map(f => `${f.name} (${f.resultSummary || f.actionMode})`).join(" · ")}</div>`
      : "";
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card va-chat-card" style="padding:8px 10px; border-left:4px solid ${stateColor};">
          <strong>${actor.name} — ${updatedReg.label} Struck (${sourceLabel})</strong>
          <div style="font-size:0.86em; margin-top:3px;">
            Took <strong>${generalDmg}</strong> General HP (${afterGen.value}/${afterGen.max}) &amp; <strong>${limbDmg}</strong> <strong>${updatedReg.label}</strong> (${updatedReg.hp} / ${updatedReg.effectiveMax} HP · Base ${updatedReg.baseMax} · Floor ${updatedReg.negFloor}).
          </div>
          ${extraChatNotes.join("")}
          <div style="font-size:0.84em; margin-top:3px; color:${stateColor}; font-weight:700;">
            Condition: ${updatedReg.statusLabel}${updatedReg.state === "injured" ? ` (${Math.round(updatedReg.severity * 100)}% Minor Ramp)` : ""}
          </div>
          ${trigNote}
          ${traumaSaveBanner}
        </div>
      `
    });
  }

  return { state: finalState, region: updatedReg, dmg: limbDmg, generalDmg, armorResult, itemResult, criticalAimResult, firedTriggers };
}

/**
 * Applies Targeted Healing to a specific region:
 * - Restores full `amount` to that limb (STRICTLY capped at current `effectiveMax`!).
 * - Any OVERFLOW past current `effectiveMax` rolls cleanly into General HP.
 * - Never stores out-of-bounds HP or silently resets to full `baseMax` when `effectiveMax < baseMax`!
 * - Auto-passes the limb's trauma save for the current combat round (if GM rule enabled)!
 */
export async function applyTargetedLimbHealing(actor, regionId, healAmount, { sourceLabel = "Targeted Healing", postChat = true } = {}) {
  const amt = Math.max(0, Math.round(Number(healAmount || 0)));
  if (!actor || amt <= 0) return null;

  const gmCfg = getAnatomyGmConfig();
  const beforeState = computeActorAnatomyState(actor);
  if (beforeState.immune) {
    await adjustActorGeneralHp(actor, amt);
    return { immune: true, healedLimb: 0, overflowGeneral: amt };
  }
  const targetReg = beforeState.regionMap[regionId];
  if (!targetReg) return null;

  const currentRound = globalThis.game?.combat?.round ?? null;
  const neededToCap = Math.max(0, targetReg.effectiveMax - targetReg.hp);
  const appliedToLimb = Math.min(amt, neededToCap);
  const overflow = Math.max(0, amt - appliedToLimb);

  if (overflow > 0) {
    await adjustActorGeneralHp(actor, overflow);
  }
  const afterGen = getActorGeneralHp(actor);

  const clearMode = gmCfg.critWoundClearMode || "full_limb_heal";
  let clearedWounds = 0;
  const nextMap = {};
  for (const r of beforeState.regions) {
    const newEffMax = Math.max(1, Math.min(r.baseMax, Math.floor(Math.max(0, afterGen.value) * r.pct) + beforeState.mods.regionMaxFlat));
    const savedRaw = actor.flags?.[MODULE_ID]?.regions?.[r.id]?.hp;
    if (r.id === regionId) {
      // Limb receives ONLY `appliedToLimb` (strictly capped at its pre-overflow effectiveMax, NEVER storing overheal!)
      const nextHp = Math.min(newEffMax, r.hp + appliedToLimb);
      let nextCw = r.critWounds || 0;
      if (nextCw > 0) {
        if (clearMode === "full_limb_heal" && (nextHp >= r.effectiveMax || nextHp >= newEffMax)) {
          clearedWounds = nextCw;
          nextCw = 0;
        } else if (clearMode === "targeted_heal_or_rest" && appliedToLimb > 0) {
          clearedWounds = 1;
          nextCw = Math.max(0, nextCw - 1);
        }
      }
      nextMap[r.id] = {
        hp: nextHp >= r.baseMax ? null : nextHp,
        stabilized: nextHp >= 0 ? false : (gmCfg.autoPassTraumaOnHealOrStabilize !== false ? true : r.stabilized),
        autoPassedRound: gmCfg.autoPassTraumaOnHealOrStabilize !== false ? currentRound : r.autoPassedRound,
        critWounds: nextCw
      };
    } else {
      const wasUntouched = savedRaw === null || savedRaw === undefined;
      const clamped = Math.min(newEffMax, r.hp);
      nextMap[r.id] = {
        hp: (wasUntouched || clamped >= r.baseMax) ? null : clamped,
        stabilized: r.stabilized,
        autoPassedRound: r.autoPassedRound,
        critWounds: r.critWounds || 0
      };
    }
  }

  const finalState = await saveActorAnatomyRegions(actor, nextMap);
  const updatedReg = finalState.regionMap[regionId];

  const firedTriggers = await evaluateVitalsTriggers({
    actor,
    regionId,
    beforeRegion: targetReg,
    afterRegion: updatedReg,
    afterState: finalState,
    eventType: "heal",
    amount: appliedToLimb,
    helpers: { adjustHp: adjustActorGeneralHp, applyLimbDamage: applyTargetedLimbDamage, applyLimbHeal: applyTargetedLimbHealing }
  });

  if (postChat && typeof ChatMessage !== "undefined") {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card va-chat-card" style="padding:8px 10px; border-left:4px solid #2ecc71;">
          <strong>${actor.name} — ${updatedReg.label} Healed (${sourceLabel})</strong>
          <div style="font-size:0.86em; margin-top:3px;">
            Restored <strong>+${appliedToLimb} HP</strong> to <strong>${updatedReg.label}</strong> (${updatedReg.hp}/${updatedReg.effectiveMax} HP · Base ${updatedReg.baseMax})${overflow > 0 ? ` · Overflow <strong>+${overflow} HP</strong> applied to General HP (${afterGen.value}/${afterGen.max})` : ""}.
            ${gmCfg.autoPassTraumaOnHealOrStabilize !== false && targetReg.hp < 0 ? `<div style="color:#2ecc71; margin-top:2px;">Trauma save auto-passed / stabilized by healing.</div>` : ""}
          </div>
        </div>
      `
    });
  }

  return { state: finalState, region: updatedReg, healedLimb: appliedToLimb, overflowGeneral: overflow, firedTriggers };
}

/**
 * Applies Fast Healing, Regeneration, or Rest cleanly:
 * Restores `amount` to General HP AND restores `amount` to EVERY damaged limb (each capped at its new `effectiveMax`),
 * ensuring characters never gain extra total HP while steadily mending injuries.
 */
export async function applyFastHealingOrRestToAnatomy(actor, amount, { mode = "Fast Healing / Rest", postChat = true } = {}) {
  const amt = Math.max(0, Math.round(Number(amount || 0)));
  if (!actor || amt <= 0) return null;

  const gmCfg = getAnatomyGmConfig();
  const beforeState = computeActorAnatomyState(actor);
  await adjustActorGeneralHp(actor, amt);
  if (beforeState.immune) return { immune: true, amt };

  const afterGen = getActorGeneralHp(actor);
  const currentRound = globalThis.game?.combat?.round ?? null;
  const nextMap = {};
  const mendedLabels = [];

  const isRestMode = /rest/i.test(String(mode || ""));
  const clearMode = gmCfg.critWoundClearMode || "full_limb_heal";

  for (const r of beforeState.regions) {
    const newEffMax = Math.max(1, Math.min(r.baseMax, Math.floor(Math.max(0, afterGen.value) * r.pct) + beforeState.mods.regionMaxFlat));
    const savedRaw = actor.flags?.[MODULE_ID]?.regions?.[r.id]?.hp;
    const wasUntouched = savedRaw === null || savedRaw === undefined;
    const wasDamaged = !wasUntouched && r.hp < r.baseMax;
    const nextHp = wasDamaged ? Math.min(newEffMax, r.hp + amt) : newEffMax;
    if (wasDamaged) mendedLabels.push(`${r.shortLabel} (${r.hp} → ${nextHp})`);
    let nextCw = r.critWounds || 0;
    if (isRestMode || (clearMode === "full_limb_heal" && nextHp >= newEffMax)) {
      nextCw = 0;
    }
    nextMap[r.id] = {
      hp: (wasUntouched || nextHp >= r.baseMax) ? null : nextHp,
      stabilized: (!wasDamaged || nextHp >= 0) ? false : (gmCfg.autoPassTraumaOnHealOrStabilize !== false ? true : r.stabilized),
      autoPassedRound: (wasDamaged && gmCfg.autoPassTraumaOnHealOrStabilize !== false) ? currentRound : r.autoPassedRound,
      critWounds: nextCw
    };
  }

  const finalState = await saveActorAnatomyRegions(actor, nextMap);
  if (postChat && typeof ChatMessage !== "undefined") {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card va-chat-card" style="padding:7px 9px; border-left:4px solid #3498db;">
          <strong>💤 ${actor.name} — ${mode} (+${amt} HP)</strong>
          <div style="font-size:0.84em; margin-top:2px;">
            General HP: <strong>${afterGen.value}/${afterGen.max}</strong>${mendedLabels.length ? ` · Mended: ${mendedLabels.join(", ")}` : " · All regions intact."}
          </div>
        </div>
      `
    });
  }
  return { state: finalState, amt, mendedLabels };
}

/**
 * Stabilizes / bandages a bleeding limb (auto-passes this round's trauma save and stops further deterioration until hit again).
 */
export async function stabilizeLimb(actor, regionId, { sourceLabel = "Stabilized / Bandaged", postChat = true } = {}) {
  if (!actor) return null;
  const beforeState = computeActorAnatomyState(actor);
  const reg = beforeState.regionMap[regionId];
  if (!reg) return null;

  const currentRound = globalThis.game?.combat?.round ?? null;
  const nextMap = {};
  for (const r of beforeState.regions) {
    const savedRaw = actor.flags?.[MODULE_ID]?.regions?.[r.id]?.hp;
    const preservedHp = (savedRaw === null || savedRaw === undefined || r.hp >= r.baseMax) ? null : r.hp;
    nextMap[r.id] = {
      hp: preservedHp,
      stabilized: r.id === regionId ? true : r.stabilized,
      autoPassedRound: r.id === regionId ? currentRound : r.autoPassedRound,
      critWounds: r.critWounds || 0
    };
  }
  const finalState = await saveActorAnatomyRegions(actor, nextMap);

  if (postChat && typeof ChatMessage !== "undefined") {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card va-chat-card" style="padding:7px 9px; border-left:4px solid #1abc9c;">
          <strong>🩹 ${actor.name} — ${reg.label} ${sourceLabel}</strong>
          <div style="font-size:0.84em; margin-top:2px;">Trauma save auto-passed and bleeding halted (${reg.hp}/${reg.effectiveMax} HP).</div>
        </div>
      `
    });
  }
  return finalState;
}

/**
 * Rolls a Pathfinder death-save-style Trauma Saving Throw for a limb below 0 HP:
 * - Uses CON mod + PF1e death save bonuses + `vitalAnatomyTraumaSave` item/ability bonuses!
 * - DC = Base DC (100 in D200 / 10 in 1x) + |limb.hp|
 * - Failed save deals GM-tunable damage (`1d20` D200 / `1d2` 1x) to the limb, bringing it closer to `negFloor` (limb loss)!
 * - Passing prevents extra trauma damage that round (and optionally stabilizes if GM setting enabled).
 */
export async function rollLimbTraumaSave(actor, regionId, { combatRound = null, postChat = true, rollFn = null } = {}) {
  if (!actor) return null;
  const gmCfg = getAnatomyGmConfig();
  const state = computeActorAnatomyState(actor, gmCfg);
  const reg = state.regionMap[regionId];
  if (!reg || reg.hp >= 0 || reg.hp <= reg.negFloor) return null;

  const activeRound = combatRound ?? (globalThis.game?.combat?.round ?? null);

  if (reg.stabilized || (gmCfg.autoPassTraumaOnHealOrStabilize !== false && activeRound !== null && reg.autoPassedRound === activeRound)) {
    return { autoPassed: true, region: reg };
  }

  const scale = state.scale;
  const conMod = Number(actor.system?.abilities?.con?.mod ?? 0);
  const cwSavePen = Number(reg.critWoundSavePenalty || 0);
  const totalBonus = conMod + state.mods.deathSaveBonus + state.mods.traumaSaveBonus + cwSavePen;
  const dc = Math.round(Number(gmCfg.traumaSaveBaseDc1x ?? 10) * scale) + Math.abs(reg.hp);

  const noScaleData = { flags: { [D200_MODULE_ID]: { disable10x: true } } };
  const dieFormula = state.isD200 ? "1d200" : "1d20";
  let dieTotal = 0;
  if (typeof rollFn === "function") {
    dieTotal = Number(await rollFn(dieFormula));
  } else {
    const r = new Roll(dieFormula, noScaleData);
    for (const t of (r.terms || [])) { t.options = t.options || {}; t.options._pf1arScaled = true; }
    await r.evaluate();
    dieTotal = Math.round(r.total);
  }
  const total = dieTotal + totalBonus;
  const passed = total >= dc;

  let traumaDmg = 0;
  let nextHp = reg.hp;
  let becameStabilized = false;

  if (!passed) {
    const dmgFormula = state.isD200
      ? (String(gmCfg.traumaSaveFailDamageD200 || "1d20").trim() || "1d20")
      : (String(gmCfg.traumaSaveFailDamage1x || "1d2").trim() || "1d2");
    if (typeof rollFn === "function") {
      traumaDmg = Math.max(1, Math.round(Number(await rollFn(dmgFormula))));
    } else {
      // Explicitly prevent D200 Master from multiplying an already-D200 damage die (e.g. 1d20 -> 1d200)!
      const dr = new Roll(dmgFormula, noScaleData);
      for (const t of (dr.terms || [])) { t.options = t.options || {}; t.options._pf1arScaled = true; }
      await dr.evaluate();
      traumaDmg = Math.max(1, Math.round(dr.total));
    }
    nextHp = Math.max(reg.negFloor, reg.hp - traumaDmg);
  } else if (gmCfg.traumaSaveStabilizesOnPass === true) {
    becameStabilized = true;
  }

  const nextMap = {};
  for (const r of state.regions) {
    const savedRaw = actor.flags?.[MODULE_ID]?.regions?.[r.id]?.hp;
    const preservedHp = (savedRaw === null || savedRaw === undefined || r.hp >= r.baseMax) ? null : r.hp;
    nextMap[r.id] = {
      hp: r.id === regionId ? nextHp : preservedHp,
      stabilized: r.id === regionId ? (becameStabilized || r.stabilized) : r.stabilized,
      autoPassedRound: r.id === regionId ? activeRound : r.autoPassedRound,
      critWounds: r.critWounds || 0
    };
  }
  const updatedState = await saveActorAnatomyRegions(actor, nextMap);
  const updatedReg = updatedState.regionMap[regionId];

  const firedTriggers = await evaluateVitalsTriggers({
    actor,
    regionId,
    beforeRegion: reg,
    afterRegion: updatedReg,
    afterState: updatedState,
    eventType: passed ? "trauma_pass" : "trauma_fail",
    amount: traumaDmg,
    helpers: { adjustHp: adjustActorGeneralHp, applyLimbDamage: applyTargetedLimbDamage, applyLimbHeal: applyTargetedLimbHealing, rollFn }
  });

  if (postChat && typeof ChatMessage !== "undefined") {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card va-chat-card" style="padding:8px 10px; border-left:4px solid ${passed ? "#2ecc71" : updatedReg.state === "debilitated" ? "#8e1c1c" : "#e74c3c"};">
          <strong>Limb Trauma Save: ${actor.name} (${reg.label})</strong>
          <div style="font-size:0.85em; margin-top:3px;">
            Rolled <code>${dieFormula}(${dieTotal}) + ${totalBonus} = ${total}</code> vs DC <strong>${dc}</strong>
            ${state.mods.deathSaveBonus || state.mods.traumaSaveBonus || cwSavePen ? `<span style="color:#636e72;"> (CON ${conMod >= 0 ? "+" : ""}${conMod}${state.mods.deathSaveBonus ? `, Death +${state.mods.deathSaveBonus}` : ""}${state.mods.traumaSaveBonus ? `, Vitals +${state.mods.traumaSaveBonus}` : ""}${cwSavePen ? `, Crit Wounds ${cwSavePen}` : ""})</span>` : ""}
          </div>
          <div style="font-size:0.86em; margin-top:3px; font-weight:700; color:${passed ? "#27ae60" : "#c0392b"};">
            ${passed
              ? (becameStabilized ? "Passed & Stabilized — No extra trauma damage." : "Passed — Resisted trauma deterioration this round.")
              : `Failed — Took ${traumaDmg} trauma damage (${updatedReg.hp} / Floor ${updatedReg.negFloor})${updatedReg.state === "debilitated" ? " — LIMB RUINED / DEBILITATED!" : ""}`
            }
          </div>
        </div>
      `
    });
  }

  return { passed, dieTotal, total, dc, traumaDmg, region: updatedReg, state: updatedState, firedTriggers };
}

/**
 * Syncs region caps when an Actor's General HP changes externally (e.g. untargeted Fireball, normal attack, or standard healing).
 */
export async function handleExternalActorHpUpdate(actor, changes) {
  if (!actor || actor._vitalAnatomyInternalHpUpdate) return;
  const hpTouched = changes?.system?.attributes?.hp !== undefined;
  if (!hpTouched) return;

  const gmCfg = getAnatomyGmConfig();
  if (isActorImmuneToAnatomy(actor, gmCfg)) return;

  const state = computeActorAnatomyState(actor, gmCfg);
  const nextMap = {};
  let changed = false;

  for (const r of state.regions) {
    const savedRaw = actor.flags?.[MODULE_ID]?.regions?.[r.id]?.hp;
    if (savedRaw === null || savedRaw === undefined) {
      // Untouched limb: stays null so it always tracks 100% of proportional effectiveMax cleanly!
      nextMap[r.id] = { hp: null, stabilized: false, autoPassedRound: r.autoPassedRound, critWounds: r.critWounds || 0 };
      continue;
    }
    const clampedHp = Math.max(r.negFloor, Math.min(r.effectiveMax, savedRaw));
    const nextStored = clampedHp >= r.baseMax ? null : clampedHp;
    if (savedRaw !== nextStored) changed = true;
    nextMap[r.id] = {
      hp: nextStored,
      stabilized: nextStored === null ? false : r.stabilized,
      autoPassedRound: r.autoPassedRound,
      critWounds: r.critWounds || 0
    };
  }

  if (changed || actor.flags?.[MODULE_ID]?.regions) {
    await saveActorAnatomyRegions(actor, nextMap);
  } else {
    await syncActorTraumaBuff(actor, state);
  }
}

/**
 * Reads Smooth Fortification % from D200 Core (if active) and computes the Fortitude save bonus
 * against Critical Afflictions using the GM-configurable `fortificationSaveRatioPct` (default 50%).
 */
export function getActorSmoothFortificationPct(actor) {
  try {
    const dcApi = globalThis.D200Core?.DamageConversion;
    if (typeof dcApi?.collectActorModifiers === "function") {
      const dMods = dcApi.collectActorModifiers(actor);
      return Math.max(0, Math.min(100, Number(dMods?.fortificationPct || 0)));
    }
  } catch (_e) {}
  return 0;
}

export function computeFortificationSaveBonus(actor, isD200 = true, gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  const fortPct = getActorSmoothFortificationPct(actor);
  const ratio = Math.max(0, Math.min(100, Number(cfg.fortificationSaveRatioPct ?? 50))) / 100;
  if (fortPct <= 0 || ratio <= 0) return { fortPct, bonus: 0, ratioPct: Math.round(ratio * 100) };
  const raw = fortPct * ratio;
  const bonus = isD200 ? Math.round(raw) : Math.round(raw / 10);
  return { fortPct, bonus, ratioPct: Math.round(ratio * 100) };
}

/**
 * Clears Critical Wounds from a single region (`regionId`) or from all regions (`regionId = null`).
 */
export async function clearRegionCriticalWounds(actor, regionId = null) {
  if (!actor) return null;
  const state = computeActorAnatomyState(actor);
  const nextMap = {};
  for (const r of state.regions) {
    const savedRaw = actor.flags?.[MODULE_ID]?.regions?.[r.id]?.hp;
    const preservedHp = (savedRaw === null || savedRaw === undefined || r.hp >= r.baseMax) ? null : r.hp;
    nextMap[r.id] = {
      hp: preservedHp,
      stabilized: r.stabilized,
      autoPassedRound: r.autoPassedRound,
      critWounds: (regionId === null || r.id === regionId) ? 0 : (r.critWounds || 0)
    };
  }
  return await saveActorAnatomyRegions(actor, nextMap);
}

/**
 * Applies (or refreshes) a temporary timed PF1e Buff for a resolved Critical Affliction.
 */
async function _applyTimedAfflictionBuff(actor, subDef, durationRounds, isD200) {
  if (!actor || typeof actor.createEmbeddedDocuments !== "function") return null;
  const scale = isD200 ? 10 : 1;
  const changes = [];
  for (const ch of (subDef.changes1x || [])) {
    changes.push({
      _id: globalThis.foundry?.utils?.randomID ? foundry.utils.randomID(8) : Math.random().toString(36).slice(2, 10),
      formula: String(Math.round(Number(ch.val) * scale)),
      target: ch.target,
      type: "untyped",
      operator: "add",
      priority: null
    });
  }
  const spdPct = Number(subDef.speedPct || 0);
  if (spdPct < 0) {
    const baseLand = Number(actor.system?.attributes?.speed?.land?.base ?? 30);
    const red = -Math.max(5, Math.floor((baseLand * Math.abs(spdPct) / 100) / 5) * 5);
    changes.push({
      _id: globalThis.foundry?.utils?.randomID ? foundry.utils.randomID(8) : Math.random().toString(36).slice(2, 10),
      formula: String(red),
      target: "landSpeed",
      type: "untyped",
      operator: "add",
      priority: null
    });
  }
  const buffName = `Critical Affliction: ${subDef.afflictionName} (${subDef.label})`;
  const descText = isD200 ? subDef.summaryD200 : subDef.summary1x;
  const existing = getItemsArray(actor).find(
    i => i.type === "buff" && i.flags?.[MODULE_ID]?.isCriticalAfflictionBuff && i.flags?.[MODULE_ID]?.subTargetId === subDef.id
  );
  if (existing && typeof existing.update === "function") {
    try {
      await existing.update({
        name: buffName,
        "system.active": true,
        "system.duration.value": String(durationRounds),
        "system.duration.units": "round",
        "system.changes": changes,
        "system.description.value": `<p><strong>${subDef.afflictionName} (${subDef.label}):</strong> ${descText} (${durationRounds} round${durationRounds === 1 ? "" : "s"}).</p>`,
        [`flags.${D200_MODULE_ID}.is10xScaled`]: isD200
      });
      return existing;
    } catch (_e) {}
  }
  const created = await actor.createEmbeddedDocuments("Item", [{
    name: buffName,
    type: "buff",
    img: "icons/svg/blood.svg",
    system: {
      subType: "temp",
      active: true,
      level: 1,
      duration: { value: String(durationRounds), units: "round" },
      description: { value: `<p><strong>${subDef.afflictionName} (${subDef.label}):</strong> ${descText} (${durationRounds} round${durationRounds === 1 ? "" : "s"}).</p>` },
      changes
    },
    flags: {
      [MODULE_ID]: { isCriticalAfflictionBuff: true, subTargetId: subDef.id },
      [D200_MODULE_ID]: { is10xScaled: isD200 }
    }
  }]);
  return created?.[0] || null;
}

/**
 * 1-click Critical Affliction Fortitude Saving Throw (from Critical Aim chat card):
 * - Rolls 1d200 (D200) or 1d20 (1x) + Fortitude + Smooth Fortification Save Bonus + Critical Wound Vitals Save Penalty
 * - Pass: Affliction duration reduced to 1 round
 * - Fail: Evaluates GM duration formula (default `1d4` rounds, never multiplied by 10x!)
 * - Optionally creates/updates a timed PF1e Buff on the defender (`autoApplyAfflictionBuff`).
 */
export async function rollCriticalAfflictionSave(actor, regionId, subTargetId, { dc = null, postChat = true, rollFn = null } = {}) {
  if (!actor) return null;
  const gmCfg = getAnatomyGmConfig();
  const subDef = getCriticalSubTargetById(subTargetId, gmCfg);
  if (!subDef) return null;

  const state = computeActorAnatomyState(actor, gmCfg);
  const reg = state.regionMap[regionId] || null;
  const fortTotal = Number(actor.system?.attributes?.savingThrows?.fort?.total ?? 0);
  const cwSavePen = Number(reg?.critWoundSavePenalty ?? state.traumaSave.globalCritSavePenalty ?? 0);
  const fortCalc = computeFortificationSaveBonus(actor, state.isD200, gmCfg);
  const totalBonus = fortTotal + cwSavePen + fortCalc.bonus;
  const targetDc = Number.isFinite(Number(dc)) && Number(dc) > 0
    ? Math.round(Number(dc))
    : (state.traumaSave.baseDc + state.scale * 2);

  const noScaleData = { flags: { [D200_MODULE_ID]: { disable10x: true } } };
  const dieFormula = state.isD200 ? "1d200" : "1d20";
  let dieTotal = 0;
  if (typeof rollFn === "function") {
    dieTotal = Math.round(Number(await rollFn(dieFormula)));
  } else {
    const r = new Roll(dieFormula, noScaleData);
    for (const t of (r.terms || [])) { t.options = t.options || {}; t.options._pf1arScaled = true; }
    await r.evaluate();
    dieTotal = Math.round(r.total);
  }
  const total = dieTotal + totalBonus;
  const passed = total >= targetDc;

  const durFormula = String(subDef.durationFormula || gmCfg.critAfflictionDurationFormula || "1d4").trim() || "1d4";
  let durationRounds = 1;
  if (!passed) {
    if (typeof rollFn === "function") {
      durationRounds = Math.max(1, Math.round(Number(await rollFn(durFormula))));
    } else {
      const dr = new Roll(durFormula, noScaleData);
      for (const t of (dr.terms || [])) { t.options = t.options || {}; t.options._pf1arScaled = true; }
      await dr.evaluate();
      durationRounds = Math.max(1, Math.round(dr.total));
    }
  }

  let appliedBuff = null;
  if (gmCfg.autoApplyAfflictionBuff !== false) {
    try {
      appliedBuff = await _applyTimedAfflictionBuff(actor, subDef, durationRounds, state.isD200);
    } catch (_e) {}
  }

  const effSummary = state.isD200 ? subDef.summaryD200 : subDef.summary1x;
  if (postChat && typeof ChatMessage !== "undefined") {
    const bonusSign = totalBonus >= 0 ? "+" : "";
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card va-chat-card" style="padding:8px 10px; border-left:4px solid ${passed ? "#2ecc71" : "#e67e22"};">
          <strong>Critical Affliction Save: ${actor.name} (${subDef.label} — ${subDef.afflictionName})</strong>
          <div style="font-size:0.85em; margin-top:3px;">
            Rolled <code>${dieFormula}(${dieTotal}) ${bonusSign}${totalBonus} = ${total}</code> vs Fort DC <strong>${targetDc}</strong>
            <span style="color:#8a99b2;"> (Fort ${fortTotal >= 0 ? "+" : ""}${fortTotal}${fortCalc.bonus ? `, Fortification +${fortCalc.bonus} (${fortCalc.fortPct}%)` : ""}${cwSavePen ? `, Crit Wounds ${cwSavePen}` : ""})</span>
          </div>
          <div style="font-size:0.86em; margin-top:3px; font-weight:700; color:${passed ? "#27ae60" : "#e67e22"};">
            ${passed
              ? `Passed — ${subDef.afflictionName} reduced to <strong>1 round</strong>.`
              : `Failed — ${subDef.afflictionName} lasts <strong>${durationRounds} rounds</strong> (${durFormula}).`
            }
          </div>
          <div style="font-size:0.82em; margin-top:2px; opacity:0.9;">
            Effect: ${effSummary}${appliedBuff ? ` · <em>Timed Buff applied (${durationRounds} rd${durationRounds === 1 ? "" : "s"}).</em>` : ""}
          </div>
        </div>
      `
    });
  }

  return {
    passed,
    dieTotal,
    total,
    totalBonus,
    dc: targetDc,
    fortTotal,
    fortificationPct: fortCalc.fortPct,
    fortificationSaveBonus: fortCalc.bonus,
    critWoundSavePenalty: cwSavePen,
    durationRounds,
    subTarget: subDef,
    appliedBuff
  };
}
