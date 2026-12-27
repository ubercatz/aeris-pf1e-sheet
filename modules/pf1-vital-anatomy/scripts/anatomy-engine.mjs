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
  getAnatomyGmConfig,
  getEffectiveRegionDef
} from "./anatomy-config.mjs";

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

/**
 * Computes the complete live anatomical state of an actor (pure read/compute — safe to call on render).
 * Includes:
 * - `baseMax`: snapshotted full-health region limit
 * - `effectiveMax`: proportional current cap (`floor(curGeneralHP * pct)`)
 * - `negFloor`: anchored negative trauma floor (`-(baseMax * mult + dyingBonuses + regionNegFloorBonus)`)
 * - `severity`: smooth 0..1 continuous ramp from 100% -> 25% of `effectiveMax`!
 * - `state`: "healthy" | "injured" | "crippled" | "debilitated"
 * - `penalties`: exact scaled D200/1x stat modifiers for this region right now!
 */
export function computeActorAnatomyState(actor, gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  const scale = getScaleForActor(actor);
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
    // If region hasn't been damaged yet, it tracks 100% of current effectiveMax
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
      calledShotPenalty,
      activePenalties
    });
  }

  return {
    immune,
    scale,
    isD200: scale === 10,
    presetId,
    genHp,
    mods,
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

  const descHtml = `<p>Automatically managed by <strong>PF1e Vital Anatomy</strong>. Penalties scale continuously as limb HP drops from 100% to 25% of current max HP, escalating at 0 HP (Crippled) and Negative Floor (Debilitated).</p><ul>${affectedLines}</ul>`;

  const buildNewBuffDoc = () => ({
    name: "Vital Anatomy: Trauma Penalties",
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
 * Applies a Targeted Strike (Called Shot) to `regionId`:
 * - Subtracts damage from BOTH General HP (proportionally updating all other regions' effectiveMax)
 *   AND the targeted region's `hp` (without double-dipping!).
 */
export async function applyTargetedLimbDamage(actor, regionId, damageAmount, { sourceLabel = "Targeted Strike", postChat = true } = {}) {
  const dmg = Math.max(0, Math.round(Number(damageAmount || 0)));
  if (!actor || dmg <= 0) return null;

  const beforeState = computeActorAnatomyState(actor);
  if (beforeState.immune) {
    await adjustActorGeneralHp(actor, -dmg);
    return { immune: true, dmg };
  }

  const targetRegion = beforeState.regionMap[regionId];
  if (!targetRegion) return null;

  // 1. Reduce General HP first (lowering effectiveMax for all intact regions proportionally)
  await adjustActorGeneralHp(actor, -dmg);
  const afterGen = getActorGeneralHp(actor);

  // 2. Build next regions map: targeted limb takes direct damage (clamped to new effectiveMax & negFloor),
  //    all other intact regions stay `hp: null` so they track 100% of proportional effectiveMax cleanly!
  const nextMap = {};
  for (const r of beforeState.regions) {
    const newEffMax = Math.max(1, Math.min(r.baseMax, Math.floor(Math.max(0, afterGen.value) * r.pct) + beforeState.mods.regionMaxFlat));
    if (r.id === regionId) {
      const nextHp = Math.max(r.negFloor, Math.min(newEffMax, r.hp - dmg));
      nextMap[r.id] = {
        hp: nextHp >= newEffMax ? null : nextHp,
        stabilized: false,
        autoPassedRound: null
      };
    } else {
      const wasIntact = r.hp >= r.effectiveMax;
      const clampedOther = Math.max(r.negFloor, Math.min(newEffMax, r.hp));
      nextMap[r.id] = {
        hp: (wasIntact || clampedOther >= newEffMax) ? null : clampedOther,
        stabilized: r.stabilized,
        autoPassedRound: r.autoPassedRound
      };
    }
  }

  const finalState = await saveActorAnatomyRegions(actor, nextMap);
  const updatedReg = finalState.regionMap[regionId];

  if (postChat && typeof ChatMessage !== "undefined") {
    const stateColor = updatedReg.state === "debilitated" ? "#c0392b"
      : updatedReg.state === "crippled" ? "#e67e22"
      : updatedReg.state === "injured" ? "#f1c40f" : "#2ecc71";
    const traumaBtn = updatedReg.needsTraumaSave
      ? `<button type="button" class="va-chat-trauma-btn" data-actor-uuid="${actor.uuid}" data-region-id="${regionId}" style="margin-top:5px; width:100%; padding:4px 8px; cursor:pointer; background:#7b241c; color:#fff; border:1px solid #e74c3c; border-radius:4px; font-weight:700;">🎲 Roll Trauma Save (${updatedReg.label})</button>`
      : "";
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card va-chat-card" style="padding:8px 10px; border-left:4px solid ${stateColor};">
          <strong>🩸 ${actor.name} — ${updatedReg.label} Struck (${sourceLabel})</strong>
          <div style="font-size:0.86em; margin-top:3px;">
            Took <strong>${dmg}</strong> damage to General HP (${afterGen.value}/${afterGen.max}) &amp; <strong>${updatedReg.label}</strong> (${updatedReg.hp} / ${updatedReg.effectiveMax} HP · Floor ${updatedReg.negFloor}).
          </div>
          <div style="font-size:0.84em; margin-top:2px; color:${stateColor}; font-weight:700;">
            Condition: ${updatedReg.statusLabel}${updatedReg.state === "injured" ? ` (${Math.round(updatedReg.severity * 100)}% Minor Ramp)` : ""}
          </div>
          ${traumaBtn}
        </div>
      `
    });
  }

  return { state: finalState, region: updatedReg, dmg };
}

/**
 * Applies Targeted Healing to a specific region:
 * - Restores full `amount` to that limb (capped at `effectiveMax`).
 * - Any OVERFLOW past `effectiveMax` rolls cleanly into General HP (which also lifts `effectiveMax`!).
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

  const nextMap = {};
  for (const r of beforeState.regions) {
    const newEffMax = Math.max(1, Math.min(r.baseMax, Math.floor(Math.max(0, afterGen.value) * r.pct) + beforeState.mods.regionMaxFlat));
    if (r.id === regionId) {
      const nextHp = Math.min(newEffMax, r.hp + appliedToLimb);
      const reachedCap = (r.hp + appliedToLimb) >= targetReg.effectiveMax || nextHp >= newEffMax;
      nextMap[r.id] = {
        hp: reachedCap ? null : nextHp,
        stabilized: (reachedCap || nextHp >= 0) ? false : (gmCfg.autoPassTraumaOnHealOrStabilize !== false ? true : r.stabilized),
        autoPassedRound: gmCfg.autoPassTraumaOnHealOrStabilize !== false ? currentRound : r.autoPassedRound
      };
    } else {
      const wasIntact = r.hp >= r.effectiveMax;
      nextMap[r.id] = {
        hp: wasIntact ? null : Math.min(newEffMax, r.hp),
        stabilized: r.stabilized,
        autoPassedRound: r.autoPassedRound
      };
    }
  }

  const finalState = await saveActorAnatomyRegions(actor, nextMap);
  const updatedReg = finalState.regionMap[regionId];

  if (postChat && typeof ChatMessage !== "undefined") {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card va-chat-card" style="padding:8px 10px; border-left:4px solid #2ecc71;">
          <strong>💚 ${actor.name} — ${updatedReg.label} Healed (${sourceLabel})</strong>
          <div style="font-size:0.86em; margin-top:3px;">
            Restored <strong>+${appliedToLimb} HP</strong> to <strong>${updatedReg.label}</strong> (${updatedReg.hp}/${updatedReg.effectiveMax} HP)${overflow > 0 ? ` · Overflow <strong>+${overflow} HP</strong> applied to General HP (${afterGen.value}/${afterGen.max})` : ""}.
            ${gmCfg.autoPassTraumaOnHealOrStabilize !== false && targetReg.hp < 0 ? `<div style="color:#2ecc71; margin-top:2px;">✔️ Trauma save auto-passed / stabilized by healing!</div>` : ""}
          </div>
        </div>
      `
    });
  }

  return { state: finalState, region: updatedReg, healedLimb: appliedToLimb, overflowGeneral: overflow };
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

  for (const r of beforeState.regions) {
    const newEffMax = Math.max(1, Math.min(r.baseMax, Math.floor(Math.max(0, afterGen.value) * r.pct) + beforeState.mods.regionMaxFlat));
    const wasDamaged = r.hp < r.effectiveMax;
    const nextHp = wasDamaged ? Math.min(newEffMax, r.hp + amt) : newEffMax;
    if (wasDamaged) mendedLabels.push(`${r.shortLabel} (${r.hp} → ${nextHp})`);
    nextMap[r.id] = {
      hp: (!wasDamaged || nextHp >= newEffMax) ? null : nextHp,
      stabilized: (!wasDamaged || nextHp >= 0) ? false : (gmCfg.autoPassTraumaOnHealOrStabilize !== false ? true : r.stabilized),
      autoPassedRound: (wasDamaged && gmCfg.autoPassTraumaOnHealOrStabilize !== false) ? currentRound : r.autoPassedRound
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
    const preservedHp = (savedRaw === null || savedRaw === undefined || r.hp >= r.effectiveMax) ? null : r.hp;
    nextMap[r.id] = {
      hp: preservedHp,
      stabilized: r.id === regionId ? true : r.stabilized,
      autoPassedRound: r.id === regionId ? currentRound : r.autoPassedRound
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
  const totalBonus = conMod + state.mods.deathSaveBonus + state.mods.traumaSaveBonus;
  const dc = Math.round(Number(gmCfg.traumaSaveBaseDc1x ?? 10) * scale) + Math.abs(reg.hp);

  const dieFormula = state.isD200 ? "1d200" : "1d20";
  let dieTotal = 0;
  if (typeof rollFn === "function") {
    dieTotal = Number(await rollFn(dieFormula));
  } else {
    const r = await new Roll(dieFormula).evaluate();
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
      const dr = await new Roll(dmgFormula).evaluate();
      traumaDmg = Math.max(1, Math.round(dr.total));
    }
    nextHp = Math.max(reg.negFloor, reg.hp - traumaDmg);
  } else if (gmCfg.traumaSaveStabilizesOnPass === true) {
    becameStabilized = true;
  }

  const nextMap = {};
  for (const r of state.regions) {
    const savedRaw = actor.flags?.[MODULE_ID]?.regions?.[r.id]?.hp;
    const preservedHp = (savedRaw === null || savedRaw === undefined || r.hp >= r.effectiveMax) ? null : r.hp;
    nextMap[r.id] = {
      hp: r.id === regionId ? nextHp : preservedHp,
      stabilized: r.id === regionId ? (becameStabilized || r.stabilized) : r.stabilized,
      autoPassedRound: r.id === regionId ? activeRound : r.autoPassedRound
    };
  }
  const updatedState = await saveActorAnatomyRegions(actor, nextMap);
  const updatedReg = updatedState.regionMap[regionId];

  if (postChat && typeof ChatMessage !== "undefined") {
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card va-chat-card" style="padding:8px 10px; border-left:4px solid ${passed ? "#2ecc71" : updatedReg.state === "debilitated" ? "#8e1c1c" : "#e74c3c"};">
          <strong>🎲 Limb Trauma Save: ${actor.name} (${reg.label})</strong>
          <div style="font-size:0.85em; margin-top:3px;">
            Rolled <code>${dieFormula}(${dieTotal}) + ${totalBonus} = ${total}</code> vs DC <strong>${dc}</strong>
            ${state.mods.deathSaveBonus || state.mods.traumaSaveBonus ? `<span style="color:#636e72;"> (CON ${conMod >= 0 ? "+" : ""}${conMod}${state.mods.deathSaveBonus ? `, Death +${state.mods.deathSaveBonus}` : ""}${state.mods.traumaSaveBonus ? `, Anatomy +${state.mods.traumaSaveBonus}` : ""})</span>` : ""}
          </div>
          <div style="font-size:0.86em; margin-top:3px; font-weight:700; color:${passed ? "#27ae60" : "#c0392b"};">
            ${passed
              ? (becameStabilized ? "✔️ Passed & Stabilized! No extra trauma damage." : "✔️ Passed! Resisted trauma deterioration this round.")
              : `❌ Failed! Took ${traumaDmg} trauma damage (${updatedReg.hp} / Floor ${updatedReg.negFloor})${updatedReg.state === "debilitated" ? " — 💀 LIMB RUINED / DEBILITATED!" : ""}`
            }
          </div>
        </div>
      `
    });
  }

  return { passed, dieTotal, total, dc, traumaDmg, region: updatedReg, state: updatedState };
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
      // Intact limb: stays null so it always tracks 100% of proportional effectiveMax cleanly!
      nextMap[r.id] = { hp: null, stabilized: false, autoPassedRound: r.autoPassedRound };
      continue;
    }
    const clampedHp = Math.max(r.negFloor, Math.min(r.effectiveMax, savedRaw));
    const nextStored = clampedHp >= r.effectiveMax ? null : clampedHp;
    if (savedRaw !== nextStored) changed = true;
    nextMap[r.id] = {
      hp: nextStored,
      stabilized: nextStored === null ? false : r.stabilized,
      autoPassedRound: r.autoPassedRound
    };
  }

  if (changed || actor.flags?.[MODULE_ID]?.regions) {
    await saveActorAnatomyRegions(actor, nextMap);
  } else {
    await syncActorTraumaBuff(actor, state);
  }
}
