/**
 * @file scripts/level-up-wizard.mjs
 * Open-Freedom Guided Level-Up Wizard (Levels 2 → 20) for PF1e D200 Master (Foundry v14 + PF1e v12.1)
 *
 * - Injects a gleaming "⬆️ Level Up" button onto owned PF1e v12 Character sheets.
 * - Full player freedom: advance any existing class OR multiclass into any PF1e Core/Base/Hybrid/Occult/
 *   Unchained, Prestige (147), or 3PP Metzofitz (Psionics, Path of War, Spheres, Akashic, etc.) or Custom class.
 * - Live Prestige Class prerequisite checker against the live Actor's real BAB, Level, Feats, and Casting.
 * - Archetypes (with feature conflict detection) + Class Options (Domains, Bloodlines, Disciplines, Spheres, etc.).
 * - HP Gain (Max / Half+1 / Average / Rolled / Manual), Racial & 3PP Favored Class Bonuses, 4th-Level ASI.
 * - Live Skill Rank allocation (+ Craft/Profession/Perform subskills wired to Artisan's Workbench).
 * - Open Feat picker (Compendium + Enabled Content Packs + Custom) & Spells/Powers/Maneuvers/Spheres/Veils picker.
 */

import { CompendiumCache } from "./compendium-cache.mjs";
import { getAlternateFavoredClassOptions } from "./favored-class-bonuses.mjs";
import {
  MODULE_ID,
  getCreatorGmConfig,
  classifyClassEntry,
  isClassAllowedByGm,
  isFeatAllowedByGm
} from "./character-creator.mjs";
import {
  POWER_SYSTEM_META,
  isExternalPackEnabled,
  getPackSummaries,
  getEnabledExpansionClasses,
  getPackClassById,
  getArchetypeById,
  getClassOptionById,
  getArchetypesForClass,
  checkArchetypeConflicts,
  applyArchetypeOverrides,
  getClassOptionsForClass,
  checkPrestigePrerequisites,
  getEnabledPackFeats,
  getPackFeatById,
  getEnabledPackPowers,
  getPackPowerById
} from "./packs/content-pack-manager.mjs";

const { ApplicationV2 } = foundry.applications.api;

const ABILITIES = [
  { key: "str", label: "Strength" },
  { key: "dex", label: "Dexterity" },
  { key: "con", label: "Constitution" },
  { key: "int", label: "Intelligence" },
  { key: "wis", label: "Wisdom" },
  { key: "cha", label: "Charisma" }
];

const CORE_SKILLS = [
  { id: "acr", name: "Acrobatics", ability: "dex" },
  { id: "apr", name: "Appraise", ability: "int" },
  { id: "blf", name: "Bluff", ability: "cha" },
  { id: "clm", name: "Climb", ability: "str" },
  { id: "dip", name: "Diplomacy", ability: "cha" },
  { id: "dev", name: "Disable Device", ability: "dex" },
  { id: "dis", name: "Disguise", ability: "cha" },
  { id: "esc", name: "Escape Artist", ability: "dex" },
  { id: "fly", name: "Fly", ability: "dex" },
  { id: "han", name: "Handle Animal", ability: "cha" },
  { id: "hea", name: "Heal", ability: "wis" },
  { id: "int", name: "Intimidate", ability: "cha" },
  { id: "kar", name: "Knowledge (Arcana)", ability: "int" },
  { id: "kdu", name: "Knowledge (Dungeoneering)", ability: "int" },
  { id: "ken", name: "Knowledge (Engineering)", ability: "int" },
  { id: "kge", name: "Knowledge (Geography)", ability: "int" },
  { id: "khi", name: "Knowledge (History)", ability: "int" },
  { id: "klo", name: "Knowledge (Local)", ability: "int" },
  { id: "kna", name: "Knowledge (Nature)", ability: "int" },
  { id: "kno", name: "Knowledge (Nobility)", ability: "int" },
  { id: "kpl", name: "Knowledge (Planes)", ability: "int" },
  { id: "kre", name: "Knowledge (Religion)", ability: "int" },
  { id: "lin", name: "Linguistics", ability: "int" },
  { id: "per", name: "Perception", ability: "wis" },
  { id: "rid", name: "Ride", ability: "dex" },
  { id: "sen", name: "Sense Motive", ability: "wis" },
  { id: "slt", name: "Sleight of Hand", ability: "dex" },
  { id: "spl", name: "Spellcraft", ability: "int" },
  { id: "ste", name: "Stealth", ability: "dex" },
  { id: "sur", name: "Survival", ability: "wis" },
  { id: "swm", name: "Swim", ability: "str" },
  { id: "umd", name: "Use Magic Device", ability: "cha" }
];

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function normKey(s) {
  return String(s || "").toLowerCase().trim();
}

function detectActorIsD200(actor) {
  if (actor?.flags?.[MODULE_ID]?.disable10x) return false;
  try {
    if (game.settings.get(MODULE_ID, "enable10xGranularity") === false) return false;
  } catch (e) {}
  const strVal = Number(actor?.system?.abilities?.str?.value ?? 100);
  return strVal >= 35;
}

function estimateClassInfoFromDoc(doc) {
  const sys = doc?.system || {};
  const casting = sys.casting || {};
  const isCaster = Boolean(casting.type && casting.type !== "none") || Boolean(casting.ability);
  const classSkills = {};
  if (sys.classSkills && typeof sys.classSkills === "object") {
    for (const [k, v] of Object.entries(sys.classSkills)) if (v) classSkills[k] = true;
  }
  return {
    id: doc._id || doc.id,
    pack: doc._packCollection || doc.pack || "",
    name: doc.name,
    img: doc.img || "icons/svg/sword.svg",
    hd: Number(sys.hd || 8),
    bab: String(sys.bab || "med").toLowerCase(),
    goodSaves: {
      fort: String(sys.savingThrows?.fort?.value || "low").toLowerCase() === "high",
      ref: String(sys.savingThrows?.ref?.value || "low").toLowerCase() === "high",
      will: String(sys.savingThrows?.will?.value || "low").toLowerCase() === "high"
    },
    skillsPerLevel: Number(sys.skillsPerLevel ?? 2),
    isCaster,
    castingAbility: casting.ability || "int",
    castingType: casting.type || "prepared",
    powerSystem: isCaster ? "spells" : "none",
    classSkills,
    isCustom: false
  };
}

function getSpellLevelForClass(spellEntry, className) {
  const learned = spellEntry?.system?.learnedAt?.class;
  if (!learned) return null;
  const cNorm = String(className || "").toLowerCase().replace(/\([^)]*\)/g, "").trim();
  const aliasGroups = {
    wizard: ["wizard", "sorcerer/wizard", "sor/wiz", "arcanist"],
    sorcerer: ["sorcerer", "sorcerer/wizard", "sor/wiz", "arcanist"],
    arcanist: ["arcanist", "wizard", "sorcerer", "sorcerer/wizard", "sor/wiz"],
    cleric: ["cleric", "cleric/oracle", "oracle", "warpriest"],
    oracle: ["oracle", "cleric/oracle", "cleric"],
    warpriest: ["warpriest", "cleric", "cleric/oracle"],
    druid: ["druid", "hunter"],
    hunter: ["hunter", "druid", "ranger"],
    bard: ["bard", "skald"],
    skald: ["skald", "bard"],
    alchemist: ["alchemist", "investigator"],
    investigator: ["investigator", "alchemist"]
  };
  let accepted = [cNorm];
  for (const [k, list] of Object.entries(aliasGroups)) {
    if (cNorm === k || cNorm.includes(k)) { accepted = list; break; }
  }
  const match = (rawKey) => {
    const k = String(rawKey || "").toLowerCase().trim();
    return accepted.some(ak => k === ak || k.includes(ak));
  };
  if (Array.isArray(learned)) {
    for (const pair of learned) {
      if (Array.isArray(pair) && match(pair[0])) {
        const n = Number(pair[1]);
        if (Number.isFinite(n)) return n;
      }
    }
  } else if (typeof learned === "object") {
    for (const [k, v] of Object.entries(learned)) {
      if (match(k)) {
        const n = Number(v);
        if (Number.isFinite(n)) return n;
      }
    }
  }
  return null;
}

function getMaxPowerLevelForClass(classDef, nextClassLevel) {
  const lvl = Math.max(1, Number(nextClassLevel || 1));
  if (!classDef?.isCaster) return -1;
  const pSys = classDef.powerSystem || "spells";
  if (pSys === "spheres") return Math.min(5, Math.max(1, Math.ceil(lvl / 4)));
  if (pSys === "akasha") return Math.min(5, Math.max(1, Math.ceil(lvl / 3)));
  if (pSys === "maneuvers") return Math.min(9, Math.max(1, Math.ceil(lvl / 2)));
  const nm = String(classDef.name || "").toLowerCase();
  if (/\b(paladin|antipaladin|ranger|bloodrager|dragonrider)\b/i.test(nm)) {
    if (lvl < 4) return -1;
    return lvl >= 13 ? 4 : lvl >= 10 ? 3 : lvl >= 7 ? 2 : 1;
  }
  if (/\b(alchemist|bard|hunter|inquisitor|investigator|magus|mesmerist|occultist|skald|spiritualist|summoner|warpriest|medium|psychic warrior|cryptic|dread|highlord|voyager)\b/i.test(nm)) {
    return lvl >= 16 ? 6 : lvl >= 13 ? 5 : lvl >= 10 ? 4 : lvl >= 7 ? 3 : lvl >= 4 ? 2 : 1;
  }
  if (/\b(sorcerer|oracle|arcanist|wilder)\b/i.test(nm)) {
    return lvl < 4 ? 1 : Math.min(9, Math.floor(lvl / 2));
  }
  return Math.min(9, Math.ceil(lvl / 2));
}

export class LevelUpWizardApp extends ApplicationV2 {
  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
    this.isD200 = detectActorIsD200(actor);
    this.step = 1;

    // Existing classes on the live Actor
    this.existingClasses = (actor.itemTypes?.class || []).filter(c => c.system?.subType !== "racial");
    this.currentTotalLevel = this.existingClasses.reduce((a, c) => a + Math.max(0, Number(c.system?.level || 0)), 0)
      || Number(actor.system?.details?.level?.value || 1);
    this.newTotalLevel = this.currentTotalLevel + 1;

    const gmCfg = getCreatorGmConfig();

    // Default choice: advance the actor's primary (highest-level) class, or let them switch freely!
    const primaryCls = [...this.existingClasses].sort((a, b) => Number(b.system?.level || 0) - Number(a.system?.level || 0))[0] || null;
    const scale = this.isD200 ? 10 : 1;
    const savedRoll = actor.getFlag?.(MODULE_ID, "pendingLevelUpHp");
    const matchingSavedRoll = (savedRoll && Number(savedRoll.targetLevel) === this.newTotalLevel) ? savedRoll : null;
    const defaultHp1x = primaryCls ? this._defaultHpForRule(primaryCls.system?.hd || 8, gmCfg.hpRule) : 8;

    this.plan = {
      mode: primaryCls ? "advance" : "new", // "advance" | "new"
      existingClassId: primaryCls?.id || "",
      classDef: primaryCls ? this._classDefFromExisting(primaryCls) : null,
      hpGained1x: matchingSavedRoll ? (matchingSavedRoll.rolledNative / scale) : defaultHp1x,
      hpGainedNative: matchingSavedRoll ? Math.round(matchingSavedRoll.rolledNative) : Math.round(defaultHp1x * scale),
      hpRolled: Boolean(matchingSavedRoll),
      hpRerollsUsed: Number(matchingSavedRoll?.rerollsUsed || 0),
      favoredBonus: "hp",
      asiAbility: (this.newTotalLevel % 4 === 0) ? "str" : "",
      grantExtraAsi: false,
      selectedArchetypeIds: [],
      selectedOptionIds: [],
      addedSkillRanks: {}, // { skillId: delta1x }
      newSubskills: [],    // [{ group, name, rank }]
      addedFeats: [],      // [{ id, pack, name, img, _isPackEntry, isCustom, desc }]
      addedPowers: [],     // [{ id, pack, name, img, casterClass, spellLevel, _isPackEntry, powerSystem }]
      unlockAllPowers: false
    };

    // UI search/filter state
    this.classSearch = "";
    this.classKindFilter = "all";
    this.archSearch = "";
    this.optSearch = "";
    this.featSearch = "";
    this.featSourceFilter = "all";
    this.powerSystemTab = "";
    this.powerSearch = "";
    this.powerLevelFilter = "all";
    this.powerDiscFilter = "all";

    this.compendiumClasses = [];
    this.compendiumFeats = [];
    this.compendiumSpells = [];
    this._packsLoaded = false;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-level-up-wizard",
    window: {
      title: "⬆️ PF1e D200 Master — Guided Level-Up Wizard",
      icon: "fas fa-arrow-up",
      resizable: true
    },
    position: {
      width: 1120,
      height: 820
    },
    classes: ["aeris-workshop-app", "aeris-creator-app"]
  };

  _classDefFromExisting(clsItem) {
    const sys = clsItem?.system || {};
    const packMatch = getPackClassById(clsItem.flags?.[MODULE_ID]?.packClassId)
      || getEnabledExpansionClasses(getCreatorGmConfig()).find(c => normKey(c.name) === normKey(clsItem.name));
    const casting = sys.casting || {};
    const isCaster = Boolean(casting.type && casting.type !== "none") || Boolean(casting.ability) || Boolean(packMatch?.isCaster);
    return {
      id: clsItem.id,
      pack: "",
      existingItemId: clsItem.id,
      name: clsItem.name,
      img: clsItem.img || "icons/svg/sword.svg",
      hd: Number(sys.hd || packMatch?.hd || 8),
      bab: String(sys.bab || packMatch?.bab || "med").toLowerCase(),
      goodSaves: {
        fort: String(sys.savingThrows?.fort?.value || "low").toLowerCase() === "high",
        ref: String(sys.savingThrows?.ref?.value || "low").toLowerCase() === "high",
        will: String(sys.savingThrows?.will?.value || "low").toLowerCase() === "high"
      },
      skillsPerLevel: Number(sys.skillsPerLevel ?? packMatch?.skillsPerLevel ?? 2),
      isCaster,
      castingAbility: casting.ability || packMatch?.castingAbility || "int",
      castingType: casting.type || packMatch?.castingType || "prepared",
      powerSystem: packMatch?.powerSystem || (isCaster ? "spells" : "none"),
      isPrestige: String(sys.subType || "").toLowerCase() === "prestige" || Boolean(packMatch?.isPrestige),
      is3pp: Boolean(packMatch?.is3pp),
      classSkills: sys.classSkills || {},
      isCustom: false
    };
  }

  _defaultHpForRule(hd, hpRule) {
    const die = Number(hd || 8);
    if (hpRule === "max") return die;
    if (hpRule === "half_plus_one") return Math.floor(die / 2) + 1;
    if (hpRule === "average") return Math.ceil((die + 1) / 2);
    return Math.floor(die / 2) + 1;
  }

  async _ensureCompendiumsLoaded() {
    if (this._packsLoaded) return;
    const gmCfg = getCreatorGmConfig();
    const allowPack = (p) => String(p.collection || "").startsWith("pf1.") || isExternalPackEnabled(p.collection, gmCfg);
    const classPacks = CompendiumCache.resolvePacks(["pf1.classes"], p => allowPack(p) && /class/i.test(`${p.collection} ${p.metadata.label}`) && !/abilit/i.test(p.collection));
    const featPacks = CompendiumCache.resolvePacks(["pf1.feats"], p => allowPack(p) && /feat/i.test(`${p.collection} ${p.metadata.label}`));
    const spellPacks = CompendiumCache.resolvePacks(["pf1.spells"], p => allowPack(p) && /spell/i.test(`${p.collection} ${p.metadata.label}`));

    const [classes, feats, spells] = await Promise.all([
      CompendiumCache.getFilteredItems("creator:classes", classPacks, e => e.type === "class"),
      CompendiumCache.getFilteredItems("creator:feats", featPacks, e => e.type === "feat"),
      CompendiumCache.getFilteredItems("creator:spells", spellPacks, e => e.type === "spell")
    ]);

    this.compendiumClasses = classes.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumFeats = feats.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumSpells = spells.sort((a, b) => a.name.localeCompare(b.name));
    this._packsLoaded = true;
  }

  _getActorSnapshot() {
    const scale = this.isD200 ? 10 : 1;
    const sys = this.actor.system || {};
    const raceItem = this.actor.itemTypes?.race?.[0];
    const raceName = raceItem?.name || "";
    const isHuman = /\bhuman\b/i.test(raceName);

    const babRaw = Number(sys.attributes?.bab?.total ?? 0);
    const conMod = Number(sys.abilities?.con?.mod ?? 0);
    const intModRaw = Number(sys.abilities?.int?.mod ?? 0);
    const intMod1x = this.isD200 ? Math.floor(intModRaw / 10) : intModRaw;
    const ownedFeats = (this.actor.itemTypes?.feat || []).map(f => ({ name: f.name }));

    const hasExistingCaster = this.existingClasses.some(c => {
      const def = this._classDefFromExisting(c);
      return def.isCaster;
    });

    // Build current skill ranks map (1x scale)
    const currentRanks1x = {};
    for (const sk of (this.actor.itemTypes?.skill || [])) {
      const id = String(sk.system?.identifier || "").toLowerCase();
      if (id) {
        const rawR = Number(sk.system?.rank ?? 0);
        currentRanks1x[id] = this.isD200 ? Math.round(rawR / 10) : rawR;
      }
    }

    return {
      scale,
      raceName,
      isHuman,
      babNative: babRaw,
      conMod,
      intMod1x,
      ownedFeats,
      hasExistingCaster,
      currentRanks1x,
      hpMax: Number(sys.attributes?.hp?.max ?? 0)
    };
  }

  _computeLevelDerived(gmCfg, snap) {
    const scale = snap.scale;
    const archObjs = (this.plan.selectedArchetypeIds || []).map(id => getArchetypeById(id)).filter(Boolean);
    const effClass = this.plan.classDef ? applyArchetypeOverrides(this.plan.classDef, archObjs) : null;
    const archConflicts = checkArchetypeConflicts(archObjs);

    const existingLvl = this.plan.mode === "advance" && this.plan.existingClassId
      ? Number(this.actor.items.get(this.plan.existingClassId)?.system?.level || 0)
      : 0;
    const nextClassLevel = existingLvl + 1;

    // Effective CON/INT if player puts their 4th-level ASI into CON or INT!
    const asiActive = (this.newTotalLevel % 4 === 0) || this.plan.grantExtraAsi;
    const asiKey = asiActive ? this.plan.asiAbility : "";
    const curConVal = Number(this.actor.system?.abilities?.con?.value ?? (10 * scale));
    const curIntVal = Number(this.actor.system?.abilities?.int?.value ?? (10 * scale));
    const effConMod = asiKey === "con"
      ? (this.isD200 ? Math.floor((curConVal + 10 - 100) / 2) : Math.floor((curConVal + 1 - 10) / 2))
      : snap.conMod;
    const effIntMod1x = asiKey === "int"
      ? Math.floor(((this.isD200 ? Math.round(curIntVal / 10) : curIntVal) + 1 - 10) / 2)
      : snap.intMod1x;

    const hpRawNative = Number(this.plan.hpGainedNative) > 0
      ? Math.round(Number(this.plan.hpGainedNative))
      : Math.round(Number(this.plan.hpGained1x || 1) * scale);
    const hpGainScaled = effClass
      ? Math.max(scale, hpRawNative + effConMod + (this.plan.favoredBonus === "hp" ? scale : 0))
      : 0;

    // GM-toggleable XP gate check
    const xpVal = Number(this.actor.system?.details?.xp?.value ?? 0);
    const xpMax = Number(this.actor.system?.details?.xp?.max ?? 0);
    const xpGateEnabled = gmCfg.requireXpToLevelUp !== false;
    const hasEnoughXp = !xpGateEnabled || xpMax <= 0 || xpVal >= xpMax;
    const xpBlockedForUser = !hasEnoughXp && !game.user.isGM;

    const skillPointsEarned1x = effClass
      ? Math.max(1, Number(effClass.skillsPerLevel ?? 2) + effIntMod1x)
        + (this.plan.favoredBonus === "skill" ? 1 : 0)
        + (snap.isHuman ? 1 : 0)
        + (gmCfg.enableBackgroundSkills ? 2 : 0)
      : 0;

    const skillPointsSpent1x = Object.values(this.plan.addedSkillRanks || {}).reduce((a, b) => a + Math.max(0, Number(b || 0)), 0)
      + (this.plan.newSubskills || []).reduce((a, s) => a + Math.max(0, Number(s.rank || 0)), 0);

    const getsStandardFeat = this.newTotalLevel % 2 === 1;
    const getsFighterBonus = Boolean(effClass && /fighter/i.test(effClass.name) && (nextClassLevel === 1 || nextClassLevel % 2 === 0));
    const recommendedFeats = (getsStandardFeat ? 1 : 0) + (getsFighterBonus ? 1 : 0);

    // Determine active power systems available on Step 5
    const activePowerSystems = [];
    if (effClass?.isCaster) {
      const pSys = effClass.powerSystem || "spells";
      const maxLvl = getMaxPowerLevelForClass(effClass, nextClassLevel);
      if (maxLvl >= 0) {
        activePowerSystems.push({
          className: effClass.name,
          powerSystem: pSys,
          maxLevel: maxLvl,
          isCustom: Boolean(effClass.isCustom)
        });
      }
    }
    // Also allow advancing spells/powers on any other caster class the actor already has!
    for (const c of this.existingClasses) {
      if (effClass && normKey(c.name) === normKey(effClass.name)) continue;
      const d = this._classDefFromExisting(c);
      if (d.isCaster) {
        const ml = getMaxPowerLevelForClass(d, Number(c.system?.level || 1));
        if (ml >= 0) {
          activePowerSystems.push({ className: d.name, powerSystem: d.powerSystem || "spells", maxLevel: ml, isCustom: false });
        }
      }
    }
    if (this.plan.unlockAllPowers) {
      const allSys = ["spells", "psionics", "maneuvers", "spheres", "akasha"];
      for (const s of allSys) {
        if (!activePowerSystems.some(x => x.powerSystem === s)) {
          activePowerSystems.push({
            className: effClass?.name || "Open Access",
            powerSystem: s,
            maxLevel: Math.min(9, Math.max(1, Math.ceil(this.newTotalLevel / 2))),
            isCustom: true
          });
        }
      }
    }

    return {
      effClass,
      archObjs,
      archConflicts,
      nextClassLevel,
      asiActive,
      asiKey,
      hpRawNative,
      hpGainScaled,
      xpVal,
      xpMax,
      xpGateEnabled,
      hasEnoughXp,
      xpBlockedForUser,
      skillPointsEarned1x,
      skillPointsSpent1x,
      getsStandardFeat,
      getsFighterBonus,
      recommendedFeats,
      activePowerSystems
    };
  }

  async _prepareContext() {
    await this._ensureCompendiumsLoaded();
    const gmCfg = getCreatorGmConfig();
    const snap = this._getActorSnapshot();
    const derived = this._computeLevelDerived(gmCfg, snap);

    const compClassNames = new Set(this.compendiumClasses.map(c => normKey(c.name)));
    const packClasses = getEnabledExpansionClasses(gmCfg).filter(c => !compClassNames.has(normKey(c.name)));
    const mergedClasses = [...this.compendiumClasses, ...packClasses]
      .filter(c => isClassAllowedByGm(c, gmCfg))
      .sort((a, b) => a.name.localeCompare(b.name));

    const compFeatNames = new Set(this.compendiumFeats.map(f => normKey(f.name)));
    const packFeats = getEnabledPackFeats(gmCfg).filter(f => !compFeatNames.has(normKey(f.name)));
    const mergedFeats = [...this.compendiumFeats, ...packFeats]
      .filter(f => isFeatAllowedByGm(f, gmCfg))
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      gmCfg,
      isGM: game.user.isGM,
      actor: this.actor,
      snap,
      derived,
      classes: mergedClasses,
      feats: mergedFeats,
      spells: this.compendiumSpells,
      packSummaries: getPackSummaries(gmCfg)
    };
  }

  async _renderHTML(data) {
    const { gmCfg, isGM, actor, snap, derived, classes, feats, spells, packSummaries } = data;
    const scale = snap.scale;
    const effCls = derived.effClass;

    const stepsMeta = [
      { num: 1, icon: "⚔️", label: "Class, Prestige & Options", ok: Boolean(effCls) },
      { num: 2, icon: "❤️", label: `HP, FCB${derived.asiActive ? " & ASI" : ""}`, ok: Boolean(effCls && this.plan.hpGained1x > 0) },
      { num: 3, icon: "🎯", label: `Skills (${derived.skillPointsSpent1x * scale}/${derived.skillPointsEarned1x * scale})`, ok: derived.skillPointsSpent1x <= derived.skillPointsEarned1x },
      { num: 4, icon: "🏅", label: `Feats (${this.plan.addedFeats.length}${derived.recommendedFeats ? ` / ${derived.recommendedFeats}` : ""})`, ok: true },
      { num: 5, icon: "✨", label: `Spells & Powers (${this.plan.addedPowers.length})`, ok: true },
      { num: 6, icon: "🎉", label: "Review & Apply", ok: Boolean(effCls) }
    ];

    let bodyHtml = "";

    // ── STEP 1: CLASS / MULTICLASS / PRESTIGE / ARCHETYPES / CLASS OPTIONS ──
    if (this.step === 1) {
      const term = (this.classSearch || "").trim().toLowerCase();
      const filteredClasses = classes.filter(c => {
        if (term && !c.name.toLowerCase().includes(term) && !String(c._packShortName || "").toLowerCase().includes(term)) return false;
        const info = classifyClassEntry(c);
        if (this.classKindFilter === "core") return !info.isPrestige && !c.is3pp && info.category !== "3pp";
        if (this.classKindFilter === "prestige") return info.isPrestige;
        if (this.classKindFilter === "3pp") return Boolean(c.is3pp || info.category === "3pp");
        return true;
      });

      const fakeDraftForPrereqs = { startingLevel: this.newTotalLevel, isD200: this.isD200, feats: [...snap.ownedFeats, ...this.plan.addedFeats] };
      const fakeDerivedForPrereqs = { bab: snap.babNative, hasCaster: snap.hasExistingCaster };

      const clsName = effCls?.name || "";
      const availArchs = clsName ? getArchetypesForClass(clsName, gmCfg) : [];
      const archTerm = (this.archSearch || "").trim().toLowerCase();
      const visibleArchs = archTerm ? availArchs.filter(a => a.name.toLowerCase().includes(archTerm) || a.summary.toLowerCase().includes(archTerm)) : availArchs;

      const availOpts = clsName ? getClassOptionsForClass(clsName, gmCfg, effCls) : [];
      const optTerm = (this.optSearch || "").trim().toLowerCase();
      const visibleOpts = optTerm ? availOpts.filter(o => o.name.toLowerCase().includes(optTerm) || o.group.toLowerCase().includes(optTerm) || o.summary.toLowerCase().includes(optTerm)) : availOpts;
      const optGroups = new Map();
      for (const o of visibleOpts) {
        if (!optGroups.has(o.group)) optGroups.set(o.group, []);
        optGroups.get(o.group).push(o);
      }

      const curPrereq = effCls?.isPrestige ? checkPrestigePrerequisites(effCls, fakeDraftForPrereqs, fakeDerivedForPrereqs) : null;

      bodyHtml = `
        <div class="aeris-section-title">Step 1: Choose Class for Character Level ${this.newTotalLevel} (Advance Existing OR Multiclass / Prestige / 3PP)</div>

        <div class="aeris-card" style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; padding:8px 10px;">
          <strong style="font-size:0.84em; color:var(--aeris-success);">⬆ Advance Existing Class:</strong>
          ${this.existingClasses.map(c => {
            const curL = Number(c.system?.level || 0);
            const active = this.plan.mode === "advance" && this.plan.existingClassId === c.id;
            return `
              <button type="button" class="lu-advance-btn aeris-btn-mini ${active ? "selected" : ""}" data-cid="${c.id}" style="padding:5px 10px; ${active ? "border-color:var(--aeris-success); color:var(--aeris-success); background:var(--aeris-bg-selected);" : ""}">
                ⬆ ${escHtml(c.name)} (Lvl ${curL} → ${curL + 1})
              </button>
            `;
          }).join("") || '<span style="font-size:0.82em; color:var(--aeris-text-muted);">No existing classes yet — pick any class below!</span>'}
        </div>

        <div class="aeris-columns" style="min-height:450px;">
          <div class="aeris-col aeris-panel" style="flex:0.95;">
            <div class="aeris-field-label">Or Multiclass / Dip Into Any Class or Prestige Class</div>
            <div style="display:flex; gap:4px; flex-wrap:wrap;">
              ${[
                { id: "all", label: "All" },
                { id: "core", label: "Core / Base" },
                { id: "prestige", label: "👑 Prestige" },
                { id: "3pp", label: "🌌 3PP / Metzofitz" }
              ].map(f => `
                <button type="button" class="lu-cls-kind-btn aeris-btn-mini ${this.classKindFilter === f.id ? "selected" : ""}" data-kind="${f.id}" style="padding:3px 7px; font-size:0.78em; ${this.classKindFilter === f.id ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong); background:var(--aeris-bg-selected);" : ""}">${f.label}</button>
              `).join("")}
            </div>
            <div class="aeris-search-wrap">
              <input type="text" id="lu-class-search" value="${escHtml(this.classSearch)}" placeholder="🔍 Search classes, Prestige, Psionics, Spheres...">
              <span class="aeris-count-pill">${filteredClasses.length}</span>
            </div>
            ${gmCfg.allowCustomClass !== false ? `<button type="button" id="lu-custom-cls-btn" class="aeris-btn-mini" style="padding:5px 8px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">✨ Create Custom Class</button>` : ""}
            <div class="aeris-list">
              ${filteredClasses.map(c => {
                const isPrC = Boolean(c.isPrestige || String(c.system?.subType || "").toLowerCase() === "prestige");
                const is3pp = Boolean(c.is3pp);
                const prereq = isPrC && c._isPackEntry ? checkPrestigePrerequisites(c, fakeDraftForPrereqs, fakeDerivedForPrereqs) : null;
                const isSel = this.plan.mode === "new" && this.plan.classDef?.id === c._id;
                return `
                  <div class="aeris-list-row lu-class-row ${isSel ? "selected" : ""}" data-id="${escHtml(c._id)}" data-pack="${escHtml(c._packCollection)}" data-packentry="${c._isPackEntry ? "1" : "0"}">
                    <img src="${c.img || "icons/svg/sword.svg"}" width="24" height="24" loading="lazy" />
                    <div class="aeris-row-main">
                      <span class="aeris-row-title">${escHtml(c.name)}</span>
                      ${(c._packShortName || prereq) ? `
                        <span class="aeris-row-sub">
                          ${isPrC ? "👑 PrC" : is3pp ? "🌌 3PP" : ""}${c._packShortName ? ` · ${escHtml(c._packShortName)}` : ""}
                          ${prereq ? (prereq.eligible ? ` · <span style="color:var(--aeris-success);">✓ Eligible</span>` : ` · <span style="color:#f5c542;">⚠ Prereqs</span>`) : ""}
                        </span>
                      ` : ""}
                    </div>
                  </div>
                `;
              }).join("") || '<div class="aeris-empty-state">No classes match your filter.</div>'}
            </div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.3;">
            ${effCls ? `
              <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                <img src="${effCls.img || "icons/svg/sword.svg"}" width="38" height="38" style="border-radius:6px; border:1px solid var(--aeris-accent);" />
                <div>
                  <strong style="font-size:1.1em; color:var(--aeris-accent-strong);">${this.plan.mode === "advance" ? "Advancing" : "New Multiclass"}: ${escHtml(effCls.name)} (Class Level ${derived.nextClassLevel})</strong>
                  <div style="font-size:0.82em; color:var(--aeris-text-muted);">
                    d${effCls.hd * scale} HD · ${String(effCls.bab || "med").toUpperCase()} BAB · ${effCls.skillsPerLevel * scale}+INT Skills · ${effCls.isCaster ? `${POWER_SYSTEM_META[effCls.powerSystem || "spells"]?.icon || "✨"} ${POWER_SYSTEM_META[effCls.powerSystem || "spells"]?.label || "Caster"}` : "Non-Caster"}
                  </div>
                </div>
              </div>

              ${(effCls.summary || effCls.prereqText) ? `
                <div class="aeris-callout" style="font-size:0.83em; ${curPrereq && !curPrereq.eligible ? "border-left-color:#f5c542;" : ""}">
                  ${effCls.prereqText ? `<div><strong>Prerequisites:</strong> ${escHtml(effCls.prereqText)} ${curPrereq ? (curPrereq.eligible ? `<span style="color:var(--aeris-success); font-weight:700;">(✓ Met!)</span>` : `<span style="color:#f5c542;">(⚠ Unmet: ${escHtml(curPrereq.unmet.join(", "))} — still selectable for GM/house-rule freedom!)</span>`) : ""}</div>` : ""}
                  ${effCls.summary ? `<div style="margin-top:3px;">${escHtml(effCls.summary)}</div>` : ""}
                </div>
              ` : ""}

              ${this.plan.classDef?.isCustom ? `
                <div class="aeris-card" style="display:grid; grid-template-columns: 1.4fr 0.7fr 0.8fr 0.7fr; gap:6px;">
                  <div><label class="aeris-field-label">Name</label><input type="text" id="lu-ccls-name" value="${escHtml(this.plan.classDef.name)}"></div>
                  <div><label class="aeris-field-label">HD</label><select id="lu-ccls-hd">${[6, 8, 10, 12].map(d => `<option value="${d}" ${Number(this.plan.classDef.hd) === d ? "selected" : ""}>d${d * scale}</option>`).join("")}</select></div>
                  <div><label class="aeris-field-label">BAB</label><select id="lu-ccls-bab"><option value="low" ${this.plan.classDef.bab === "low" ? "selected" : ""}>Low</option><option value="med" ${this.plan.classDef.bab === "med" ? "selected" : ""}>Med</option><option value="high" ${this.plan.classDef.bab === "high" ? "selected" : ""}>High</option></select></div>
                  <div><label class="aeris-field-label">Skills</label><input type="number" id="lu-ccls-skills" value="${this.plan.classDef.skillsPerLevel}" min="2" max="10" step="2"></div>
                </div>
              ` : ""}

              ${availArchs.length > 0 ? `
                <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <label class="aeris-field-label" style="margin:0; color:var(--aeris-accent-strong);">📜 ${escHtml(clsName)} Archetypes (${this.plan.selectedArchetypeIds.length} selected)</label>
                    <input type="text" id="lu-arch-search" value="${escHtml(this.archSearch)}" placeholder="Filter archetypes..." style="width:165px; font-size:0.78em; padding:2px 6px;">
                  </div>
                  ${derived.archConflicts.length > 0 ? `
                    <div class="aeris-callout" style="border-left-color:var(--aeris-danger); background:rgba(242,108,108,0.12); font-size:0.8em;">
                      <strong style="color:var(--aeris-danger);">⚠️ Archetype Conflict:</strong>
                      ${derived.archConflicts.map(c => `<div>• <strong>${escHtml(c.feature)}</strong> replaced by BOTH <em>${escHtml(c.archetypes.join(" + "))}</em></div>`).join("")}
                    </div>
                  ` : ""}
                  <div style="max-height:155px; overflow-y:auto; display:flex; flex-direction:column; gap:4px;">
                    ${visibleArchs.map(a => {
                      const sel = this.plan.selectedArchetypeIds.includes(a.id);
                      return `
                        <label style="display:flex; gap:6px; padding:4px 6px; border-radius:4px; background:#11141c; border:1px solid ${sel ? "var(--aeris-accent)" : "var(--aeris-border)"}; cursor:pointer; font-size:0.8em;">
                          <input type="checkbox" class="lu-arch-cb" data-id="${escHtml(a.id)}" ${sel ? "checked" : ""}>
                          <div style="flex:1;">
                            <strong>${escHtml(a.name)}</strong> <span style="color:var(--aeris-text-muted); font-size:0.85em;">[${escHtml(a._packShortName)}]</span>
                            ${a.replaces?.length ? `<div style="color:#f5c542; font-size:0.85em;">Replaces: ${escHtml(a.replaces.join(", "))}</div>` : ""}
                            <div style="color:var(--aeris-text-muted); font-size:0.88em;">${escHtml(a.summary)}</div>
                          </div>
                        </label>
                      `;
                    }).join("")}
                  </div>
                </div>
              ` : ""}

              ${availOpts.length > 0 ? `
                <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <label class="aeris-field-label" style="margin:0; color:var(--aeris-accent-strong);">🎭 New Class Options / Talents (${this.plan.selectedOptionIds.length} added this level)</label>
                    <input type="text" id="lu-opt-search" value="${escHtml(this.optSearch)}" placeholder="Filter options..." style="width:165px; font-size:0.78em; padding:2px 6px;">
                  </div>
                  <div style="max-height:165px; overflow-y:auto; display:flex; flex-direction:column; gap:6px;">
                    ${Array.from(optGroups.entries()).map(([grp, list]) => `
                      <div>
                        <div style="font-size:0.74em; font-weight:700; text-transform:uppercase; color:var(--aeris-accent); margin-bottom:2px;">${escHtml(grp)}</div>
                        <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:4px;">
                          ${list.map(o => {
                            const sel = this.plan.selectedOptionIds.includes(o.id);
                            return `
                              <label title="${escHtml(o.summary)}" style="display:flex; gap:5px; padding:4px 6px; border-radius:4px; background:#11141c; border:1px solid ${sel ? "var(--aeris-success)" : "var(--aeris-border)"}; cursor:pointer; font-size:0.78em;">
                                <input type="checkbox" class="lu-opt-cb" data-id="${escHtml(o.id)}" ${sel ? "checked" : ""}>
                                <div><strong>${escHtml(o.name)}</strong><div style="font-size:0.84em; color:var(--aeris-text-muted);">${escHtml(o.summary)}</div></div>
                              </label>
                            `;
                          }).join("")}
                        </div>
                      </div>
                    `).join("")}
                  </div>
                </div>
              ` : ""}
            ` : '<div class="aeris-empty-state" style="margin-top:60px;">Choose a class to advance or multiclass into on the left.</div>'}
          </div>
        </div>
      `;
    }

    // ── STEP 2: HP, FAVORED CLASS BONUS & ASI ──
    else if (this.step === 2) {
      const altFcOpts = effCls
        ? getAlternateFavoredClassOptions(snap.raceName, effCls.name, { allow3pp: gmCfg.allow3ppFavoredClass !== false })
        : [];
      const selectedAlt = altFcOpts.find(o => o.id === this.plan.favoredBonus);
      const maxHpRerolls = Math.max(0, Number(gmCfg.maxLevelUpHpRerolls ?? 0));
      const canRollHp = !derived.xpBlockedForUser && (!this.plan.hpRolled || this.plan.hpRerollsUsed < maxHpRerolls || isGM);
      const canManualHp = isGM || gmCfg.hpRule !== "rolled";
      const dieFaces = (effCls?.hd || 8) * scale;

      bodyHtml = `
        <div class="aeris-section-title">Step 2: Hit Points, Favored Class Bonus &amp; Ability Score Increase</div>
        ${derived.xpGateEnabled && !derived.hasEnoughXp ? `
          <div class="aeris-callout" style="border-left-color:${isGM ? "#f5c542" : "var(--aeris-danger)"}; background:${isGM ? "rgba(245,197,66,0.12)" : "rgba(242,108,108,0.12)"}; font-size:0.85em;">
            <strong style="color:${isGM ? "#f5c542" : "var(--aeris-danger)"};">⚠️ Insufficient XP for Level ${this.newTotalLevel}:</strong>
            Current XP: <strong>${derived.xpVal.toLocaleString()}</strong> / <strong>${derived.xpMax.toLocaleString()} XP</strong> (Needs <strong>${Math.max(0, derived.xpMax - derived.xpVal).toLocaleString()}</strong> more XP).
            ${isGM ? " <em>(GM Override active — you can still roll/level freely, or toggle 'Require Enough XP to Level Up' in Creator Rules.)</em>" : " Rolling HP and finalizing Level-Up are locked until you earn enough XP."}
          </div>
        ` : ""}
        <div class="aeris-card" style="display:grid; grid-template-columns: 1fr 1fr; gap:14px;">
          <div>
            <label class="aeris-field-label">Hit Die Gain (${effCls ? `1d${dieFaces}` : `1d${8 * scale}`} · GM Rule: ${gmCfg.hpRule}${gmCfg.hpRule === "rolled" ? ` · Rerolls: ${isGM ? "GM Unlimited" : `${this.plan.hpRerollsUsed}/${maxHpRerolls}`}` : ""})</label>
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
              <input type="number" id="lu-hp-raw" value="${derived.hpRawNative}" min="1" max="${dieFaces}" step="1" ${!canManualHp ? "disabled" : ""} style="width:95px; font-size:1.1em; font-weight:700;">
              <button type="button" id="lu-roll-hp-btn" class="aeris-btn-primary" style="padding:6px 12px;" ${!canRollHp ? "disabled" : ""}>
                🎲 ${this.plan.hpRolled ? (canRollHp ? `Reroll 1d${dieFaces}` : `Rolled (${derived.hpRawNative}) — Locked`) : `Roll 1d${dieFaces}`}
              </button>
              ${canManualHp ? `<button type="button" id="lu-max-hp-btn" class="aeris-btn-mini" style="padding:6px 10px;">Max (${dieFaces})</button>` : ""}
            </div>
            <div style="font-size:0.85em; color:var(--aeris-text-muted);">
              Total HP Gain This Level (incl. CON mod ${snap.conMod >= 0 ? `+${snap.conMod}` : snap.conMod}${this.plan.favoredBonus === "hp" ? ` + ${scale} FCB` : ""}):
              <strong style="color:var(--aeris-success); font-size:1.15em;"> +${derived.hpGainScaled} HP</strong>
              (New Max: <strong>${snap.hpMax + derived.hpGainScaled}</strong>)
            </div>
          </div>

          <div>
            <label class="aeris-field-label">Favored Class Bonus (${escHtml(snap.raceName || "Character")} ${escHtml(effCls?.name || "")})</label>
            <select id="lu-fcb-sel" style="width:100%; margin-bottom:6px;">
              <option value="hp" ${this.plan.favoredBonus === "hp" ? "selected" : ""}>+${scale} Hit Point${scale > 1 ? "s" : ""}</option>
              <option value="skill" ${this.plan.favoredBonus === "skill" ? "selected" : ""}>+${scale} Skill Rank${scale > 1 ? "s" : ""}</option>
              ${altFcOpts.map(o => `<option value="${escHtml(o.id)}" ${this.plan.favoredBonus === o.id ? "selected" : ""}>${o.is3pp ? "[3PP] " : ""}${escHtml(o.label)}</option>`).join("")}
              <option value="none" ${this.plan.favoredBonus === "none" ? "selected" : ""}>None / Not Favored Class</option>
            </select>
            ${selectedAlt ? `<div class="aeris-callout" style="font-size:0.82em; border-left-color:var(--aeris-magic);">${escHtml(selectedAlt.description)}</div>` : ""}
          </div>
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <strong style="color:var(--aeris-accent-strong);">✨ Ability Score Increase (+${scale} at Levels 4, 8, 12, 16, 20)</strong>
            ${this.newTotalLevel % 4 !== 0 ? `
              <label style="font-size:0.82em; cursor:pointer;"><input type="checkbox" id="lu-extra-asi-cb" ${this.plan.grantExtraAsi ? "checked" : ""}> Unlock Bonus ASI (House Rule / Mythic)</label>
            ` : `<span class="aeris-price-badge">Level ${this.newTotalLevel} ASI Unlocked!</span>`}
          </div>
          ${derived.asiActive ? `
            <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:8px;">
              ${ABILITIES.map(ab => {
                const curV = Number(actor.system?.abilities?.[ab.key]?.value ?? (10 * scale));
                const sel = this.plan.asiAbility === ab.key;
                return `
                  <button type="button" class="lu-asi-btn aeris-card" data-ab="${ab.key}" style="cursor:pointer; text-align:center; border-color:${sel ? "var(--aeris-accent)" : "var(--aeris-border)"}; background:${sel ? "var(--aeris-bg-selected)" : "#11141c"};">
                    <div class="aeris-field-label">${ab.key.toUpperCase()}</div>
                    <strong style="font-size:1.15em;">${curV} ${sel ? `<span style="color:var(--aeris-success);">→ ${curV + scale}</span>` : ""}</strong>
                  </button>
                `;
              }).join("")}
            </div>
          ` : `<div style="font-size:0.84em; color:var(--aeris-text-muted);">Next automatic Ability Score Increase unlocks at Level ${Math.ceil(this.newTotalLevel / 4) * 4}.</div>`}
        </div>
      `;
    }

    // ── STEP 3: SKILLS ──
    else if (this.step === 3) {
      const rem1x = derived.skillPointsEarned1x - derived.skillPointsSpent1x;
      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 3: Allocate New Skill Ranks (Max ${this.newTotalLevel * scale} Ranks / Skill)</span>
          <span class="aeris-count-pill" style="color:${rem1x < 0 ? "var(--aeris-danger)" : "var(--aeris-success)"};">Remaining: ${rem1x * scale} / ${derived.skillPointsEarned1x * scale}</span>
        </div>

        <div class="aeris-card" style="display:flex; gap:8px; align-items:end; flex-wrap:wrap;">
          <div style="flex:0.7;">
            <label class="aeris-field-label">Add New Craft / Profession / Perform</label>
            <select id="lu-new-sub-grp" style="width:100%;">
              <option value="craft">Craft</option>
              <option value="profession">Profession</option>
              <option value="perform">Perform</option>
            </select>
          </div>
          <div style="flex:1.4;">
            <label class="aeris-field-label">Specialty Name (Connects to Artisan's Workbench!)</label>
            <input type="text" id="lu-new-sub-name" placeholder="e.g. Weapons, Alchemy, Bowyer, Blacksmithing..." style="width:100%;">
          </div>
          <button type="button" id="lu-add-sub-btn" class="aeris-btn-primary" style="padding:6px 12px;">+ Add Skill</button>
        </div>

        ${this.plan.newSubskills.length > 0 ? `
          <div class="aeris-card">
            ${this.plan.newSubskills.map((s, i) => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:3px 0;">
                <strong>${s.group === "profession" ? "Profession" : s.group === "perform" ? "Perform" : "Craft"} (${escHtml(s.name)})</strong>
                <div style="display:flex; align-items:center; gap:5px;">
                  <button type="button" class="lu-sub-dec aeris-btn-mini" data-idx="${i}">−</button>
                  <strong>+${s.rank * scale}</strong>
                  <button type="button" class="lu-sub-inc aeris-btn-mini" data-idx="${i}" ${rem1x <= 0 ? "disabled" : ""}>+</button>
                  <button type="button" class="lu-sub-del aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                </div>
              </div>
            `).join("")}
          </div>
        ` : ""}

        <div class="aeris-card" style="display:grid; grid-template-columns: repeat(2, 1fr); gap:5px 16px;">
          ${CORE_SKILLS.map(sk => {
            const cur1x = snap.currentRanks1x[sk.id] || 0;
            const add1x = Number(this.plan.addedSkillRanks[sk.id] || 0);
            const next1x = cur1x + add1x;
            const isCs = Boolean(effCls?.classSkills?.[sk.id]);
            return `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.84em;">
                <span>${isCs ? '<span style="color:var(--aeris-accent-strong);">★</span> ' : ""}<strong>${sk.name}</strong> <span style="color:var(--aeris-text-muted);">(${cur1x * scale} → <strong style="color:${add1x > 0 ? "var(--aeris-success)" : "var(--aeris-text)"};">${next1x * scale}</strong>)</span></span>
                <div style="display:flex; align-items:center; gap:4px;">
                  <button type="button" class="lu-sk-dec aeris-btn-mini" data-id="${sk.id}" ${add1x <= 0 ? "disabled" : ""}>−</button>
                  <strong style="min-width:26px; text-align:center;">+${add1x * scale}</strong>
                  <button type="button" class="lu-sk-inc aeris-btn-mini" data-id="${sk.id}" ${next1x >= this.newTotalLevel || rem1x <= 0 ? "disabled" : ""}>+</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    // ── STEP 4: FEATS (OPEN FREEDOM) ──
    else if (this.step === 4) {
      const term = (this.featSearch || "").trim().toLowerCase();
      const filtered = feats.filter(f => {
        if (this.featSourceFilter === "compendium" && f._isPackEntry) return false;
        if (this.featSourceFilter !== "all" && this.featSourceFilter !== "compendium" && f._packId !== this.featSourceFilter) return false;
        if (term && !f.name.toLowerCase().includes(term) && !String(f.summary || "").toLowerCase().includes(term)) return false;
        return true;
      }).slice(0, 140);
      const enabledFeatPacks = packSummaries.filter(p => p.enabled && p.counts.feats > 0);

      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 4: New Feats ${derived.recommendedFeats ? `(Level ${this.newTotalLevel} grants ${derived.recommendedFeats} standard/bonus feat${derived.recommendedFeats > 1 ? "s" : ""})` : "(Bonus Class / Open Feat Slot)"}</span>
          <span class="aeris-count-pill">Added: ${this.plan.addedFeats.length}</span>
        </div>
        <div class="aeris-columns" style="min-height:440px;">
          <div class="aeris-col aeris-panel" style="flex:1.15;">
            <div style="display:flex; gap:6px;">
              <input type="text" id="lu-feat-search" value="${escHtml(this.featSearch)}" placeholder="🔍 Search PF1e, Psionic, Path of War, Spheres, Akashic feats..." style="flex:1;">
              <select id="lu-feat-src" style="width:170px;">
                <option value="all" ${this.featSourceFilter === "all" ? "selected" : ""}>All Sources (${feats.length})</option>
                <option value="compendium" ${this.featSourceFilter === "compendium" ? "selected" : ""}>PF1e Core</option>
                ${enabledFeatPacks.map(p => `<option value="${escHtml(p.id)}" ${this.featSourceFilter === p.id ? "selected" : ""}>📦 ${escHtml(p.shortName)}</option>`).join("")}
              </select>
            </div>
            <div class="aeris-list">
              ${filtered.map(f => `
                <div class="aeris-list-row lu-add-feat-row" data-id="${escHtml(f._id)}" data-pack="${escHtml(f._packCollection)}" data-name="${escHtml(f.name)}" data-img="${escHtml(f.img || "")}" data-packentry="${f._isPackEntry ? "1" : "0"}">
                  <img src="${f.img || "icons/sundries/books/book-red-exclamation.webp"}" width="22" height="22" loading="lazy" />
                  <div class="aeris-row-main">
                    <span class="aeris-row-title">${escHtml(f.name)}${f._packShortName ? ` <span style="font-size:0.75em; color:var(--aeris-accent-strong);">[${escHtml(f._packShortName)}]</span>` : ""}</span>
                    ${f.summary ? `<span class="aeris-row-sub">${f.prereqs ? `Req: ${escHtml(f.prereqs)} · ` : ""}${escHtml(f.summary)}</span>` : ""}
                  </div>
                  <span class="aeris-price-badge">+ Add</span>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="aeris-col aeris-panel" style="flex:0.95;">
            <div class="aeris-section-title">New Feats This Level (${this.plan.addedFeats.length})</div>
            <div class="aeris-list" style="max-height:240px;">
              ${this.plan.addedFeats.map((f, i) => `
                <div class="aeris-list-row" style="justify-content:space-between;">
                  <strong>${escHtml(f.name)}</strong>
                  <button type="button" class="lu-del-feat-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                </div>
              `).join("") || '<div class="aeris-empty-state">Click feats on the left to add them, or create a custom feat below.</div>'}
            </div>
            ${gmCfg.allowCustomFeats !== false ? `
              <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
                <label class="aeris-field-label">Add Custom Feat / Class Feature</label>
                <input type="text" id="lu-cfeat-name" placeholder="Feat or feature name...">
                <input type="text" id="lu-cfeat-desc" placeholder="Mechanical summary...">
                <button type="button" id="lu-add-cfeat-btn" class="aeris-btn-mini" style="align-self:flex-end;">+ Add Custom</button>
              </div>
            ` : ""}
          </div>
        </div>
      `;
    }

    // ── STEP 5: SPELLS, POWERS, MANEUVERS, SPHERES & VEILS ──
    else if (this.step === 5) {
      const systems = derived.activePowerSystems;
      const activeSys = systems.find(s => `${s.className}:${s.powerSystem}` === this.powerSystemTab) || systems[0] || null;
      if (activeSys) this.powerSystemTab = `${activeSys.className}:${activeSys.powerSystem}`;

      const entries = [];
      const discSet = new Set();
      if (activeSys) {
        const pSys = activeSys.powerSystem;
        const term = (this.powerSearch || "").trim().toLowerCase();
        if (pSys === "spells") {
          for (const sp of spells) {
            const spLvl = activeSys.isCustom ? Number(sp.system?.level ?? 0) : getSpellLevelForClass(sp, activeSys.className);
            if (spLvl === null || spLvl === undefined || spLvl > activeSys.maxLevel) continue;
            if (term && !sp.name.toLowerCase().includes(term)) continue;
            if (this.powerLevelFilter !== "all" && spLvl !== Number(this.powerLevelFilter)) continue;
            entries.push({ id: sp._id, pack: sp._packCollection, name: sp.name, img: sp.img || "icons/magic/symbols/runes-star-blue.webp", spLvl, sub: `${activeSys.className} L${spLvl}`, summary: "", isPackEntry: false, powerSystem: "spells" });
          }
        }
        const packPwrs = getEnabledPackPowers(gmCfg, { powerSystem: pSys, className: activeSys.isCustom ? "" : activeSys.className, maxLevel: activeSys.maxLevel });
        for (const pp of packPwrs) {
          if (pp.discipline || pp.school) discSet.add(pp.discipline || pp.school);
          if (this.powerDiscFilter !== "all" && (pp.discipline || pp.school) !== this.powerDiscFilter) continue;
          if (this.powerLevelFilter !== "all" && Number(pp.level) !== Number(this.powerLevelFilter)) continue;
          if (term && !pp.name.toLowerCase().includes(term) && !String(pp.summary || "").toLowerCase().includes(term)) continue;
          entries.push({
            id: pp.id,
            pack: `pack:${pp._packId}`,
            name: pp.name,
            img: "icons/magic/symbols/orb-beam-blue.webp",
            spLvl: Number(pp.level || 1),
            sub: `${pp.discipline || pp.school || pSys} · L${pp.level} · [${pp._packShortName}]`,
            summary: pp.summary || "",
            isPackEntry: true,
            powerSystem: pSys
          });
        }
      }

      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 5: New Spells, Psionic Powers, Maneuvers, Sphere Talents &amp; Veils</span>
          <label style="font-size:0.8em; font-weight:400; cursor:pointer;">
            <input type="checkbox" id="lu-unlock-all-pwr" ${this.plan.unlockAllPowers ? "checked" : ""}> Unlock All Systems (Martial Training / Basic Magic Training / Shape Veil)
          </label>
        </div>

        ${activeSys ? `
          <div class="aeris-columns" style="min-height:430px;">
            <div class="aeris-col aeris-panel" style="flex:1.2;">
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                ${systems.length > 1 ? `
                  <select id="lu-pwr-sys-sel" style="min-width:160px;">
                    ${systems.map(s => `<option value="${escHtml(`${s.className}:${s.powerSystem}`)}" ${`${s.className}:${s.powerSystem}` === this.powerSystemTab ? "selected" : ""}>${escHtml(s.className)} (${POWER_SYSTEM_META[s.powerSystem]?.plural || s.powerSystem} L${s.maxLevel})</option>`).join("")}
                  </select>
                ` : ""}
                <input type="text" id="lu-pwr-search" value="${escHtml(this.powerSearch)}" placeholder="🔍 Search spells, powers, maneuvers, talents..." style="flex:1;">
                ${discSet.size > 1 ? `
                  <select id="lu-pwr-disc" style="width:145px;">
                    <option value="all" ${this.powerDiscFilter === "all" ? "selected" : ""}>All Disciplines</option>
                    ${Array.from(discSet).sort().map(d => `<option value="${escHtml(d)}" ${this.powerDiscFilter === d ? "selected" : ""}>${escHtml(d)}</option>`).join("")}
                  </select>
                ` : ""}
                <select id="lu-pwr-lvl" style="width:95px;">
                  <option value="all" ${this.powerLevelFilter === "all" ? "selected" : ""}>All (≤L${activeSys.maxLevel})</option>
                  ${Array.from({ length: activeSys.maxLevel + 1 }, (_, l) => `<option value="${l}" ${String(this.powerLevelFilter) === String(l) ? "selected" : ""}>Lvl ${l}</option>`).join("")}
                </select>
              </div>
              <div class="aeris-list">
                ${entries.slice(0, 140).map(en => `
                  <div class="aeris-list-row lu-add-pwr-row" data-id="${escHtml(en.id)}" data-pack="${escHtml(en.pack)}" data-name="${escHtml(en.name)}" data-img="${escHtml(en.img)}" data-caster="${escHtml(activeSys.className)}" data-splvl="${en.spLvl}" data-packentry="${en.isPackEntry ? "1" : "0"}" data-psys="${escHtml(en.powerSystem)}">
                    <img src="${en.img}" width="22" height="22" loading="lazy" />
                    <div class="aeris-row-main">
                      <span class="aeris-row-title">${escHtml(en.name)}</span>
                      <span class="aeris-row-sub">${escHtml(en.sub)}${en.summary ? ` — ${escHtml(en.summary)}` : ""}</span>
                    </div>
                    <span class="aeris-price-badge">+ Add</span>
                  </div>
                `).join("") || '<div class="aeris-empty-state">No entries match your filter.</div>'}
              </div>
            </div>

            <div class="aeris-col aeris-panel" style="flex:0.9;">
              <div class="aeris-section-title">Adding This Level (${this.plan.addedPowers.length})</div>
              <div class="aeris-list">
                ${this.plan.addedPowers.map((p, i) => `
                  <div class="aeris-list-row" style="justify-content:space-between;">
                    <span><strong>${escHtml(p.name)}</strong> <span style="font-size:0.8em; color:var(--aeris-text-muted);">(L${p.spellLevel})</span></span>
                    <button type="button" class="lu-del-pwr-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                  </div>
                `).join("") || '<div class="aeris-empty-state">Click spells, powers, maneuvers, talents, or veils on the left to add them.</div>'}
              </div>
            </div>
          </div>
        ` : `
          <div class="aeris-card" style="text-align:center; padding:36px;">
            <p style="color:var(--aeris-text-muted);">This class doesn't gain spells/powers directly — check <strong>"Unlock All Systems"</strong> above if you gained powers via a Feat (like Martial Training, Basic Magic Training, or Shape Veil), or continue to Step 6!</p>
          </div>
        `}
      `;
    }

    // ── STEP 6: REVIEW & APPLY ──
    else {
      const archNames = derived.archObjs.map(a => a.name);
      const optNames = this.plan.selectedOptionIds.map(id => getClassOptionById(id)).filter(Boolean).map(o => `${o.name} (${o.group})`);
      bodyHtml = `
        <div class="aeris-section-title">Step 6: Final Level-Up Review — ${escHtml(actor.name)} (Level ${this.currentTotalLevel} → ${this.newTotalLevel})</div>
        <div class="aeris-card" style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; text-align:center;">
          <div><div class="aeris-field-label">Class Gained</div><strong style="color:var(--aeris-accent-strong);">${escHtml(effCls?.name || "None")} (L${derived.nextClassLevel})</strong></div>
          <div><div class="aeris-field-label">HP Increase</div><strong style="color:var(--aeris-success);">+${derived.hpGainScaled} HP</strong></div>
          <div><div class="aeris-field-label">Skill Ranks</div><strong>+${derived.skillPointsSpent1x * scale} / ${derived.skillPointsEarned1x * scale}</strong></div>
          <div><div class="aeris-field-label">ASI</div><strong>${derived.asiActive && derived.asiKey ? `+${scale} ${derived.asiKey.toUpperCase()}` : "None"}</strong></div>
        </div>
        <div class="aeris-card" style="display:flex; flex-direction:column; gap:5px; font-size:0.86em;">
          <div><strong>Favored Class Bonus:</strong> ${escHtml(this.plan.favoredBonus)}</div>
          ${archNames.length ? `<div><strong>Archetypes Added:</strong> ${escHtml(archNames.join(", "))}</div>` : ""}
          ${optNames.length ? `<div><strong>Class Options Added:</strong> ${escHtml(optNames.join(", "))}</div>` : ""}
          <div><strong>New Feats (${this.plan.addedFeats.length}):</strong> ${escHtml(this.plan.addedFeats.map(f => f.name).join(", ") || "None")}</div>
          <div><strong>New Spells / Powers / Talents (${this.plan.addedPowers.length}):</strong> ${escHtml(this.plan.addedPowers.map(p => p.name).join(", ") || "None")}</div>
        </div>
        ${derived.xpBlockedForUser ? `
          <div class="aeris-callout" style="border-left-color:var(--aeris-danger); background:rgba(242,108,108,0.12); font-size:0.86em;">
            <strong style="color:var(--aeris-danger);">⚠️ Cannot Finalize Level ${this.newTotalLevel} Yet:</strong> Need ${derived.xpMax.toLocaleString()} XP (currently ${derived.xpVal.toLocaleString()} XP).
          </div>
        ` : ""}
        <button type="button" id="lu-apply-btn" class="aeris-btn-primary" style="padding:12px; font-size:1.05em;" ${(!effCls || derived.xpBlockedForUser) ? "disabled" : ""}>
          ⬆️ Confirm &amp; Apply Level ${this.newTotalLevel} to ${escHtml(actor.name)}
        </button>
      `;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    wrapper.innerHTML = `
      <div class="aeris-columns" style="flex:1; gap:12px;">
        <aside class="aeris-panel" style="width:235px; flex-shrink:0; justify-content:space-between;">
          <div style="display:flex; flex-direction:column; gap:8px;">
            <div class="aeris-card" style="display:flex; align-items:center; gap:8px;">
              <img src="${actor.img || "icons/svg/mystery-man.svg"}" width="38" height="38" style="border-radius:6px; border:1px solid var(--aeris-accent); object-fit:cover;" />
              <div style="min-width:0;">
                <strong style="display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--aeris-accent-strong);">${escHtml(actor.name)}</strong>
                <span style="font-size:0.78em; color:var(--aeris-success);">Level ${this.currentTotalLevel} → ${this.newTotalLevel} (${this.isD200 ? "D200" : "PF1e"})</span>
              </div>
            </div>
            <div style="display:flex; flex-direction:column; gap:4px;">
              ${stepsMeta.map(s => `
                <button type="button" class="lu-step-nav aeris-tab-btn ${this.step === s.num ? "active" : ""}" data-step="${s.num}" style="justify-content:space-between; padding:7px 9px; font-size:0.82em;">
                  <span>${s.icon} ${s.num}. ${s.label}</span>
                  <span style="color:${s.ok ? "var(--aeris-success)" : "var(--aeris-text-muted)"};">${s.ok ? "✓" : "○"}</span>
                </button>
              `).join("")}
            </div>
          </div>
          <div style="font-size:0.76em; color:var(--aeris-text-muted); border-top:1px solid var(--aeris-border); padding-top:6px;">
            Open-Freedom Progression · All GM-enabled Paizo 1PP &amp; Metzofitz 3PP packs included.
          </div>
        </aside>

        <main class="aeris-col" style="flex:1;">
          <div class="aeris-panel aeris-col-scroll" style="flex:1; gap:10px;">
            ${bodyHtml}
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; padding-top:4px;">
            <button type="button" id="lu-prev-btn" class="aeris-btn-mini" style="padding:7px 14px;" ${this.step <= 1 ? "disabled" : ""}>← Previous</button>
            <span style="font-size:0.8em; color:var(--aeris-text-muted);">Step ${this.step} of 6</span>
            ${this.step < 6 ? `<button type="button" id="lu-next-btn" class="aeris-btn-primary" style="padding:7px 16px;">Next Step →</button>` : `<span></span>`}
          </div>
        </main>
      </div>
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    const activeEl = document.activeElement;
    if (activeEl && content.contains(activeEl) && activeEl.id) {
      this._restoreFocusId = activeEl.id;
      this._restoreSelectionStart = typeof activeEl.selectionStart === "number" ? activeEl.selectionStart : null;
    } else {
      this._restoreFocusId = null;
    }
    content.replaceChildren(result);
  }

  async _commitLevelUp() {
    try {
      const mig = globalThis.pf1?.migrations;
      if (mig?.migrateActor) await mig.migrateActor(this.actor);
      else if (mig?.migrateDocument) await mig.migrateDocument(this.actor);
    } catch (e) {}
    const gmCfg = getCreatorGmConfig();
    const snap = this._getActorSnapshot();
    const derived = this._computeLevelDerived(gmCfg, snap);
    const effCls = derived.effClass;
    if (!effCls) throw new Error("No class selected.");
    const scale = snap.scale;
    const itemFlags = this.isD200 ? {} : { [MODULE_ID]: { disable10x: true } };

    // 1. Update existing class OR create new multiclass / prestige / 3PP class
    const embeddedToCreate = [];
    if (this.plan.mode === "advance" && this.plan.existingClassId) {
      const clsItem = this.actor.items.get(this.plan.existingClassId);
      if (clsItem) {
        const curLvl = Number(clsItem.system?.level || 0);
        const curHp = Number(clsItem.system?.hp || 0);
        const curFcHp = Number(clsItem.system?.fc?.hp?.value || 0);
        const curFcSk = Number(clsItem.system?.fc?.skill?.value || 0);
        const curFcAlt = Number(clsItem.system?.fc?.alt?.value || 0);
        const curAltNotes = String(clsItem.system?.fc?.alt?.notes || "");
        let nextAltNotes = curAltNotes;
        if (String(this.plan.favoredBonus || "").startsWith("alt:")) {
          const hit = getAlternateFavoredClassOptions(snap.raceName, clsItem.name, { allow3pp: gmCfg.allow3ppFavoredClass !== false }).find(o => o.id === this.plan.favoredBonus);
          if (hit) nextAltNotes = [curAltNotes, `${hit.label} (L${this.newTotalLevel})`].filter(Boolean).join(" | ");
        }
        await clsItem.update({
          "system.level": curLvl + 1,
          "system.hp": curHp + derived.hpRawNative,
          "system.fc.hp.value": curFcHp + (this.plan.favoredBonus === "hp" ? scale : 0),
          "system.fc.skill.value": curFcSk + (this.plan.favoredBonus === "skill" ? scale : 0),
          "system.fc.alt.value": curFcAlt + (String(this.plan.favoredBonus || "").startsWith("alt:") ? 1 : 0),
          "system.fc.alt.notes": nextAltNotes
        });
      }
    } else {
      const isPackCls = Boolean(effCls._isPackEntry || String(effCls.pack || "").startsWith("pack:"));
      let addedFromPack = false;
      if (!effCls.isCustom && !isPackCls && effCls.pack && effCls.id) {
        try {
          const pack = game.packs.get(effCls.pack);
          const doc = pack ? await pack.getDocument(effCls.id) : null;
          if (doc) {
            const obj = doc.toObject();
            delete obj._id;
            obj.system = obj.system || {};
            obj.system.level = 1;
            obj.system.hp = derived.hpRawNative;
            obj.system.fc = {
              hp: { value: this.plan.favoredBonus === "hp" ? scale : 0 },
              skill: { value: this.plan.favoredBonus === "skill" ? scale : 0 },
              alt: { value: String(this.plan.favoredBonus || "").startsWith("alt:") ? 1 : 0, notes: "" }
            };
            if (!this.isD200) obj.flags = { ...(obj.flags || {}), [MODULE_ID]: { disable10x: true } };
            embeddedToCreate.push(obj);
            addedFromPack = true;
          }
        } catch (e) {}
      }
      if (!addedFromPack) {
        embeddedToCreate.push({
          name: effCls.name || "New Class",
          type: "class",
          img: effCls.img || "icons/svg/sword.svg",
          system: {
            subType: effCls.isPrestige ? "prestige" : "base",
            level: 1,
            hd: Number(effCls.hd || 8),
            hp: derived.hpRawNative,
            bab: effCls.bab || "med",
            skillsPerLevel: Number(effCls.skillsPerLevel ?? 2),
            savingThrows: {
              fort: { value: effCls.goodSaves?.fort ? "high" : "low" },
              ref: { value: effCls.goodSaves?.ref ? "high" : "low" },
              will: { value: effCls.goodSaves?.will ? "high" : "low" }
            },
            casting: (effCls.isCaster && (effCls.powerSystem || "spells") === "spells")
              ? { type: effCls.castingType || "prepared", ability: effCls.castingAbility || "int", progression: "high" }
              : { type: "" },
            description: { value: `<p>${escHtml(effCls.summary || "")}</p>` },
            fc: {
              hp: { value: this.plan.favoredBonus === "hp" ? scale : 0 },
              skill: { value: this.plan.favoredBonus === "skill" ? scale : 0 },
              alt: { value: 0, notes: "" }
            }
          },
          flags: {
            ...foundry.utils.deepClone(itemFlags),
            ...(effCls._isPackEntry ? { [MODULE_ID]: { ...(itemFlags[MODULE_ID] || {}), packClassId: effCls.id } } : {})
          }
        });
      }
    }

    // 2. Apply 4th-Level ASI
    if (derived.asiActive && derived.asiKey) {
      const curAb = Number(this.actor.system?.abilities?.[derived.asiKey]?.value ?? (10 * scale));
      await this.actor.update({ [`system.abilities.${derived.asiKey}.value`]: curAb + scale });
    }

    // 3. Embed Archetypes, Class Options, Feats, and Spells/Powers
    for (const a of derived.archObjs) {
      embeddedToCreate.push({
        name: `Archetype: ${a.name} (${effCls.name})`,
        type: "feat",
        img: "icons/sundries/scrolls/scroll-bound-gold-brown.webp",
        system: { subType: "classFeat", description: { value: `<p><strong>Replaces:</strong> ${(a.replaces || []).join(", ") || "None"}</p><p>${a.summary || ""}</p>` } }
      });
    }
    for (const oId of this.plan.selectedOptionIds) {
      const o = getClassOptionById(oId);
      if (!o) continue;
      embeddedToCreate.push({
        name: `${o.group}: ${o.name} (${effCls.name})`,
        type: "feat",
        img: "icons/sundries/books/book-embossed-gold-purple.webp",
        system: { subType: "classFeat", description: { value: `<p>${o.summary || ""}</p>` } }
      });
    }
    for (const ft of this.plan.addedFeats) {
      const isPackFeat = Boolean(ft._isPackEntry || String(ft.pack || "").startsWith("pack:"));
      if (!ft.isCustom && !isPackFeat && ft.pack && ft.id) {
        try {
          const doc = await game.packs.get(ft.pack)?.getDocument(ft.id);
          if (doc) { const obj = doc.toObject(); delete obj._id; embeddedToCreate.push(obj); continue; }
        } catch (e) {}
      }
      const pFeat = isPackFeat ? getPackFeatById(ft.id) : null;
      embeddedToCreate.push({
        name: ft.name || pFeat?.name || "Feat",
        type: "feat",
        img: ft.img || "icons/sundries/books/book-red-exclamation.webp",
        system: { subType: "feat", description: { value: pFeat ? `<p><strong>Prereqs:</strong> ${pFeat.prereqs || "None"}</p><p>${pFeat.summary}</p>` : `<p>${ft.desc || ""}</p>` } }
      });
    }
    for (const sp of this.plan.addedPowers) {
      const isPackPwr = Boolean(sp._isPackEntry || String(sp.pack || "").startsWith("pack:"));
      if (!isPackPwr && sp.pack && sp.id) {
        try {
          const doc = await game.packs.get(sp.pack)?.getDocument(sp.id);
          if (doc) { const obj = doc.toObject(); delete obj._id; obj.system = obj.system || {}; obj.system.spellbook = "primary"; embeddedToCreate.push(obj); continue; }
        } catch (e) {}
      }
      const pObj = getPackPowerById(sp.id);
      const sysKind = sp.powerSystem || pObj?.system || "spells";
      const meta = POWER_SYSTEM_META[sysKind] || POWER_SYSTEM_META.spells;
      if (sysKind === "spells") {
        embeddedToCreate.push({
          name: sp.name || pObj?.name,
          type: "spell",
          img: sp.img || "icons/magic/symbols/runes-star-blue.webp",
          system: { level: Number(sp.spellLevel ?? pObj?.level ?? 1), spellbook: "primary", description: { value: `<p>${pObj?.summary || ""}</p>` } }
        });
      } else {
        embeddedToCreate.push({
          name: `[${meta.itemLabel} L${sp.spellLevel ?? pObj?.level ?? 1}] ${sp.name || pObj?.name}`,
          type: "feat",
          img: sp.img || "icons/magic/symbols/orb-beam-blue.webp",
          system: { subType: "classFeat", description: { value: `<p><strong>${meta.label}</strong> (${pObj?.discipline || ""})</p><p>${pObj?.summary || ""}</p>` } }
        });
      }
    }
    for (const sub of this.plan.newSubskills) {
      if (!sub.name?.trim()) continue;
      const ident = sub.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "custom";
      embeddedToCreate.push({
        name: `${sub.group === "profession" ? "Profession" : sub.group === "perform" ? "Perform" : "Craft"} (${sub.name.trim()})`,
        type: "skill",
        img: "icons/tools/smithing/hammer-sledge-steel-grey.webp",
        system: { grouping: sub.group || "craft", identifier: ident, ability: sub.group === "profession" ? "wis" : sub.group === "perform" ? "cha" : "int", rank: Math.max(0, Number(sub.rank || 0)) * scale }
      });
    }

    if (embeddedToCreate.length > 0) {
      await this.actor.createEmbeddedDocuments("Item", embeddedToCreate);
    }

    // 4. Increment Skill Ranks
    const skillUpdates = [];
    const embeddedSkills = this.actor.itemTypes?.skill || [];
    for (const [sId, delta1x] of Object.entries(this.plan.addedSkillRanks || {})) {
      const d = Math.max(0, Number(delta1x || 0));
      if (d <= 0) continue;
      const skItem = embeddedSkills.find(s => String(s.system?.identifier || "").toLowerCase() === sId.toLowerCase());
      if (skItem) {
        skillUpdates.push({ _id: skItem.id, "system.rank": Number(skItem.system?.rank || 0) + (d * scale) });
      }
    }
    if (skillUpdates.length > 0) {
      await this.actor.updateEmbeddedDocuments("Item", skillUpdates);
    }

    // Clear the locked pending HP roll flag now that this level has been applied!
    try { await this.actor.unsetFlag(MODULE_ID, "pendingLevelUpHp"); } catch (e) {}

    // 5. Post Celebration Chat Card
    await ChatMessage.create({
      user: game.user.id,
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      content: `
        <div class="pf1 chat-card" style="padding:8px; border-left:4px solid #e6b85c;">
          <h3 style="margin:0 0 4px 0;">⬆️ ${escHtml(this.actor.name)} Reached Level ${this.newTotalLevel}!</h3>
          <div><strong>Class:</strong> ${escHtml(effCls.name)} (Level ${derived.nextClassLevel}) · <strong>HP:</strong> +${derived.hpGainScaled} · <strong>Skills:</strong> +${derived.skillPointsSpent1x * scale}${derived.asiActive && derived.asiKey ? ` · <strong>ASI:</strong> +${scale} ${derived.asiKey.toUpperCase()}` : ""}</div>
          ${this.plan.addedFeats.length ? `<div><strong>New Feats:</strong> ${escHtml(this.plan.addedFeats.map(f => f.name).join(", "))}</div>` : ""}
          ${this.plan.addedPowers.length ? `<div><strong>New Spells/Powers:</strong> ${escHtml(this.plan.addedPowers.map(p => p.name).join(", "))}</div>` : ""}
        </div>
      `
    });
  }

  _onRender() {
    const root = this.element;
    if (!root) return;

    if (this._restoreFocusId) {
      const target = root.querySelector(`#${CSS.escape(this._restoreFocusId)}`);
      if (target && typeof target.focus === "function") {
        target.focus();
        if (this._restoreSelectionStart !== null && typeof target.setSelectionRange === "function") {
          try { target.setSelectionRange(this._restoreSelectionStart, this._restoreSelectionStart); } catch (e) {}
        }
      }
      this._restoreFocusId = null;
    }

    const gmCfg = getCreatorGmConfig();

    // Navigation
    root.querySelectorAll(".lu-step-nav").forEach(btn => btn.addEventListener("click", () => {
      this.step = Number(btn.dataset.step);
      this.render();
    }));
    root.querySelector("#lu-prev-btn")?.addEventListener("click", () => { this.step = Math.max(1, this.step - 1); this.render(); });
    root.querySelector("#lu-next-btn")?.addEventListener("click", () => { this.step = Math.min(6, this.step + 1); this.render(); });

    // Step 1
    root.querySelectorAll(".lu-advance-btn").forEach(btn => btn.addEventListener("click", () => {
      const clsItem = this.actor.items.get(btn.dataset.cid);
      if (!clsItem) return;
      this.plan.mode = "advance";
      this.plan.existingClassId = clsItem.id;
      this.plan.classDef = this._classDefFromExisting(clsItem);
      if (!this.plan.hpRolled) {
        const d1x = this._defaultHpForRule(this.plan.classDef.hd, gmCfg.hpRule);
        this.plan.hpGained1x = d1x;
        this.plan.hpGainedNative = Math.round(d1x * (this.isD200 ? 10 : 1));
      }
      this.plan.selectedArchetypeIds = [];
      this.render();
    }));
    root.querySelectorAll(".lu-cls-kind-btn").forEach(btn => btn.addEventListener("click", () => {
      this.classKindFilter = btn.dataset.kind || "all";
      this.render();
    }));
    root.querySelector("#lu-class-search")?.addEventListener("input", e => { this.classSearch = e.target.value; this.render(); });
    root.querySelector("#lu-arch-search")?.addEventListener("input", e => { this.archSearch = e.target.value; this.render(); });
    root.querySelector("#lu-opt-search")?.addEventListener("input", e => { this.optSearch = e.target.value; this.render(); });

    root.querySelectorAll(".lu-class-row").forEach(row => row.addEventListener("click", async () => {
      this.plan.mode = "new";
      this.plan.existingClassId = "";
      this.plan.selectedArchetypeIds = [];
      if (row.dataset.packentry === "1") {
        const packCls = getPackClassById(row.dataset.id);
        if (!packCls) return;
        this.plan.classDef = { ...packCls, pack: row.dataset.pack, isCustom: false, classSkills: packCls.classSkills || {} };
      } else {
        const doc = await CompendiumCache.getDocument(row.dataset.pack, row.dataset.id);
        if (!doc) return;
        this.plan.classDef = { ...estimateClassInfoFromDoc(doc), pack: row.dataset.pack };
      }
      if (!this.plan.hpRolled) {
        const d1x = this._defaultHpForRule(this.plan.classDef.hd, gmCfg.hpRule);
        this.plan.hpGained1x = d1x;
        this.plan.hpGainedNative = Math.round(d1x * (this.isD200 ? 10 : 1));
      }
      this.render();
    }));
    root.querySelector("#lu-custom-cls-btn")?.addEventListener("click", () => {
      this.plan.mode = "new";
      this.plan.existingClassId = "";
      this.plan.classDef = { id: foundry.utils.randomID(), pack: "", name: "Custom Class", img: "icons/svg/sword.svg", hd: 8, bab: "med", goodSaves: { fort: false, ref: true, will: true }, skillsPerLevel: 4, isCaster: false, castingAbility: "int", powerSystem: "none", classSkills: {}, isCustom: true };
      this.plan.hpGained1x = this._defaultHpForRule(8, gmCfg.hpRule);
      this.render();
    });
    if (this.plan.classDef?.isCustom) {
      root.querySelector("#lu-ccls-name")?.addEventListener("input", e => { this.plan.classDef.name = e.target.value; });
      root.querySelector("#lu-ccls-hd")?.addEventListener("change", e => { this.plan.classDef.hd = parseInt(e.target.value, 10) || 8; this.plan.hpGained1x = this._defaultHpForRule(this.plan.classDef.hd, gmCfg.hpRule); this.render(); });
      root.querySelector("#lu-ccls-bab")?.addEventListener("change", e => { this.plan.classDef.bab = e.target.value; this.render(); });
      root.querySelector("#lu-ccls-skills")?.addEventListener("change", e => { this.plan.classDef.skillsPerLevel = parseInt(e.target.value, 10) || 2; this.render(); });
    }
    root.querySelectorAll(".lu-arch-cb").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(this.plan.selectedArchetypeIds);
      if (cb.checked) set.add(cb.dataset.id); else set.delete(cb.dataset.id);
      this.plan.selectedArchetypeIds = Array.from(set);
      this.render();
    }));
    root.querySelectorAll(".lu-opt-cb").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(this.plan.selectedOptionIds);
      if (cb.checked) set.add(cb.dataset.id); else set.delete(cb.dataset.id);
      this.plan.selectedOptionIds = Array.from(set);
      this.render();
    }));

    // Step 2 (True Granular 1d80/1d100/1d120 HP Rolls + XP Gate + Anti-Reroll Lock!)
    root.querySelector("#lu-hp-raw")?.addEventListener("change", e => {
      const scale = this.isD200 ? 10 : 1;
      const maxDie = Number(this.plan.classDef?.hd || 8) * scale;
      const raw = Math.max(1, Math.min(maxDie, parseInt(e.target.value, 10) || scale));
      this.plan.hpGainedNative = raw;
      this.plan.hpGained1x = raw / scale;
      this.render();
    });
    root.querySelector("#lu-roll-hp-btn")?.addEventListener("click", async () => {
      const scale = this.isD200 ? 10 : 1;
      const hd = Number(this.plan.classDef?.hd || 8);
      const dieFaces = hd * scale;
      const r = await new Roll(`1d${dieFaces}`).evaluate();
      const rolledNative = Math.max(1, Math.min(dieFaces, Math.round(r.total)));
      if (this.plan.hpRolled && !game.user.isGM) {
        this.plan.hpRerollsUsed = Number(this.plan.hpRerollsUsed || 0) + 1;
      }
      this.plan.hpGainedNative = rolledNative;
      this.plan.hpGained1x = rolledNative / scale;
      this.plan.hpRolled = true;
      // Persist locked HP roll on Actor flags so closing & reopening the wizard cannot fish for rerolls!
      try {
        await this.actor.setFlag(MODULE_ID, "pendingLevelUpHp", {
          targetLevel: this.newTotalLevel,
          hd,
          rolledNative,
          rerollsUsed: this.plan.hpRerollsUsed
        });
      } catch (e) {}
      ui.notifications.info(`🎲 Rolled 1d${dieFaces} → +${rolledNative} base Hit Die HP!`);
      this.render();
    });
    root.querySelector("#lu-max-hp-btn")?.addEventListener("click", () => {
      const scale = this.isD200 ? 10 : 1;
      const hd = Number(this.plan.classDef?.hd || 8);
      this.plan.hpGained1x = hd;
      this.plan.hpGainedNative = hd * scale;
      this.render();
    });
    root.querySelector("#lu-fcb-sel")?.addEventListener("change", e => { this.plan.favoredBonus = e.target.value; this.render(); });
    root.querySelector("#lu-extra-asi-cb")?.addEventListener("change", e => {
      this.plan.grantExtraAsi = e.target.checked;
      if (e.target.checked && !this.plan.asiAbility) this.plan.asiAbility = "str";
      this.render();
    });
    root.querySelectorAll(".lu-asi-btn").forEach(btn => btn.addEventListener("click", () => {
      this.plan.asiAbility = btn.dataset.ab;
      this.render();
    }));

    // Step 3
    root.querySelectorAll(".lu-sk-dec").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      this.plan.addedSkillRanks[id] = Math.max(0, (this.plan.addedSkillRanks[id] || 0) - 1);
      this.render();
    }));
    root.querySelectorAll(".lu-sk-inc").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      this.plan.addedSkillRanks[id] = (this.plan.addedSkillRanks[id] || 0) + 1;
      this.render();
    }));
    root.querySelector("#lu-add-sub-btn")?.addEventListener("click", () => {
      const grp = root.querySelector("#lu-new-sub-grp")?.value || "craft";
      const nm = root.querySelector("#lu-new-sub-name")?.value?.trim();
      if (!nm) return ui.notifications.warn("Enter a Craft / Profession / Perform specialty name.");
      this.plan.newSubskills.push({ group: grp, name: nm, rank: 1 });
      this.render();
    });
    root.querySelectorAll(".lu-sub-dec").forEach(b => b.addEventListener("click", () => { const s = this.plan.newSubskills[Number(b.dataset.idx)]; if (s) s.rank = Math.max(0, s.rank - 1); this.render(); }));
    root.querySelectorAll(".lu-sub-inc").forEach(b => b.addEventListener("click", () => { const s = this.plan.newSubskills[Number(b.dataset.idx)]; if (s) s.rank += 1; this.render(); }));
    root.querySelectorAll(".lu-sub-del").forEach(b => b.addEventListener("click", () => { this.plan.newSubskills.splice(Number(b.dataset.idx), 1); this.render(); }));

    // Step 4
    root.querySelector("#lu-feat-search")?.addEventListener("input", e => { this.featSearch = e.target.value; this.render(); });
    root.querySelector("#lu-feat-src")?.addEventListener("change", e => { this.featSourceFilter = e.target.value; this.render(); });
    root.querySelectorAll(".lu-add-feat-row").forEach(row => row.addEventListener("click", () => {
      if (this.plan.addedFeats.some(f => f.id === row.dataset.id)) return;
      this.plan.addedFeats.push({ id: row.dataset.id, pack: row.dataset.pack, name: row.dataset.name, img: row.dataset.img, _isPackEntry: row.dataset.packentry === "1", isCustom: false });
      this.render();
    }));
    root.querySelectorAll(".lu-del-feat-btn").forEach(b => b.addEventListener("click", () => { this.plan.addedFeats.splice(Number(b.dataset.idx), 1); this.render(); }));
    root.querySelector("#lu-add-cfeat-btn")?.addEventListener("click", () => {
      const name = root.querySelector("#lu-cfeat-name")?.value?.trim();
      if (!name) return;
      this.plan.addedFeats.push({ id: foundry.utils.randomID(), name, desc: root.querySelector("#lu-cfeat-desc")?.value?.trim() || "", isCustom: true });
      this.render();
    });

    // Step 5
    root.querySelector("#lu-unlock-all-pwr")?.addEventListener("change", e => { this.plan.unlockAllPowers = e.target.checked; this.render(); });
    root.querySelector("#lu-pwr-sys-sel")?.addEventListener("change", e => { this.powerSystemTab = e.target.value; this.powerLevelFilter = "all"; this.powerDiscFilter = "all"; this.render(); });
    root.querySelector("#lu-pwr-search")?.addEventListener("input", e => { this.powerSearch = e.target.value; this.render(); });
    root.querySelector("#lu-pwr-disc")?.addEventListener("change", e => { this.powerDiscFilter = e.target.value; this.render(); });
    root.querySelector("#lu-pwr-lvl")?.addEventListener("change", e => { this.powerLevelFilter = e.target.value; this.render(); });
    root.querySelectorAll(".lu-add-pwr-row").forEach(row => row.addEventListener("click", () => {
      if (this.plan.addedPowers.some(p => p.id === row.dataset.id)) return;
      this.plan.addedPowers.push({
        id: row.dataset.id,
        pack: row.dataset.pack,
        name: row.dataset.name,
        img: row.dataset.img,
        casterClass: row.dataset.caster,
        spellLevel: Number(row.dataset.splvl ?? 0),
        _isPackEntry: row.dataset.packentry === "1",
        powerSystem: row.dataset.psys || "spells"
      });
      this.render();
    }));
    root.querySelectorAll(".lu-del-pwr-btn").forEach(b => b.addEventListener("click", () => { this.plan.addedPowers.splice(Number(b.dataset.idx), 1); this.render(); }));

    // Step 6 Commit
    root.querySelector("#lu-apply-btn")?.addEventListener("click", async (ev) => {
      ev.currentTarget.disabled = true;
      ev.currentTarget.textContent = "⏳ Applying Level Up...";
      try {
        await this._commitLevelUp();
        ui.notifications.info(`🎉 ${this.actor.name} leveled up to Level ${this.newTotalLevel}!`);
        await this.close();
        this.actor.sheet?.render(true);
      } catch (err) {
        console.error(`[${MODULE_ID}] Level-Up failed:`, err);
        ui.notifications.error(`Level-Up failed: ${err.message}`);
        this.render();
      }
    });
  }
}

export function openLevelUpWizard(actor = null) {
  const target = actor
    || canvas?.tokens?.controlled?.find(t => t.actor?.type === "character" && t.actor.isOwner)?.actor
    || game.user?.character
    || game.actors?.find(a => a.type === "character" && a.isOwner);
  if (!target) {
    ui.notifications.warn("Select or open a character sheet first to launch the Level-Up Wizard.");
    return null;
  }
  const app = new LevelUpWizardApp(target);
  app.render({ force: true });
  return app;
}

/**
 * Injects a gleaming "⬆️" Level-Up Wizard button into the header of every owned PF1e v12 Character sheet!
 */
export function injectLevelUpButton(app, html) {
  const actor = app?.actor || app?.document;
  if (!actor || actor.type !== "character" || !actor.isOwner) return;

  const root = html instanceof HTMLElement ? html : html?.[0] || app?.element;
  if (!root || root.querySelector(".aeris-level-up-btn")) return;

  const headerControls = root.querySelector(".window-header .header-control")?.parentElement
    || root.querySelector(".window-header");
  if (!headerControls) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control aeris-level-up-btn";
  btn.title = "Open PF1e D200 Guided Level-Up Wizard";
  btn.innerHTML = `<i class="fas fa-arrow-up"></i>`;
  btn.style.color = "#4cd98a";
  btn.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    openLevelUpWizard(actor);
  });

  const closeBtn = headerControls.querySelector('[data-action="close"], .close');
  if (closeBtn) headerControls.insertBefore(btn, closeBtn);
  else headerControls.appendChild(btn);
}
