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

import {
  CompendiumCache,
  isFeatureReplacedByArchetypes,
  stripReplacedClassAssociations,
  removeReplacedActorFeatures,
  resolveArchetypeFeaturesForLevel
} from "./core-bridge.mjs";
import { getAlternateFavoredClassOptions } from "./favored-class-bonuses.mjs";
import {
  getBackgroundSkillsStatus,
  isBackgroundSkill,
  getSubskillMeta,
  computeSkillPoolState,
  getRemainingForSkill
} from "./background-skills.mjs";
import {
  MODULE_ID,
  getCreatorGmConfig,
  classifyClassEntry,
  isClassAllowedByGm,
  isFeatAllowedByGm,
  evaluateFeatPrerequisites,
  requestGmPermissionBypass,
  bindUniversalHoverPreviews,
  hideUniversalHoverPreview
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

function calcBab1x(babType, levels) {
  const lv = Math.max(0, Number(levels || 0));
  if (babType === "high") return lv;
  if (babType === "med") return Math.floor(lv * 0.75);
  return Math.floor(lv * 0.5);
}

function calcSave1x(isGood, levels) {
  const lv = Math.max(0, Number(levels || 0));
  if (lv <= 0) return 0;
  return isGood ? (2 + Math.floor(lv / 2)) : Math.floor(lv / 3);
}

/**
 * Auto-detects all archetypes already owned by `actor` for `className` by checking:
 * 1. `actor.flags[MODULE_ID].archetypesByClass`
 * 2. The embedded `class` Item's `flags[MODULE_ID].archetypeIds`
 * 3. Embedded `feat` items named `Archetype: <Name> (<Class>)` or flagged `isArchetypeMarker`
 */
export function detectActorArchetypesForClass(actor, className, gmCfg = null) {
  if (!actor || !className) return [];
  const clsNorm = normKey(className).replace(/\([^)]*\)/g, "").trim();
  const foundIds = new Set();
  const cfg = gmCfg || getCreatorGmConfig();
  const avail = getArchetypesForClass(className, cfg);
  const byId = new Map(avail.map(a => [a.id, a]));
  const byName = new Map(avail.map(a => [normKey(a.name), a]));

  // 1. Actor flag map
  const flagMap = actor.flags?.[MODULE_ID]?.archetypesByClass || {};
  for (const [k, ids] of Object.entries(flagMap)) {
    if (normKey(k).replace(/\([^)]*\)/g, "").trim() === clsNorm && Array.isArray(ids)) {
      for (const id of ids) {
        if (byId.has(id) || getArchetypeById(id)) foundIds.add(id);
      }
    }
  }

  // 2. Class item flag
  const clsItem = (actor.itemTypes?.class || actor.items?.contents?.filter(i => i.type === "class") || [])
    .find(c => normKey(c.name).replace(/\([^)]*\)/g, "").trim() === clsNorm);
  const clsArchIds = clsItem?.flags?.[MODULE_ID]?.archetypeIds;
  if (Array.isArray(clsArchIds)) {
    for (const id of clsArchIds) {
      if (byId.has(id) || getArchetypeById(id)) foundIds.add(id);
    }
  }

  // 3. Embedded archetype marker feats (`Archetype: Crossbowman (Fighter)`)
  const allItems = actor.items?.contents || actor.itemTypes?.feat || [];
  for (const it of allItems) {
    if (it.type !== "feat") continue;
    const fl = it.flags?.[MODULE_ID];
    if (fl?.isArchetypeMarker && fl.archetypeId) {
      if (normKey(fl.baseClass).replace(/\([^)]*\)/g, "").trim() === clsNorm) {
        foundIds.add(fl.archetypeId);
        continue;
      }
    }
    const m = String(it.name || "").match(/^archetype:\s*(.+?)\s*\(([^)]+)\)\s*$/i);
    if (m) {
      const aNameNorm = normKey(m[1]);
      const cNameNorm = normKey(m[2]).replace(/\([^)]*\)/g, "").trim();
      if (cNameNorm === clsNorm && byName.has(aNameNorm)) {
        foundIds.add(byName.get(aNameNorm).id);
      }
    }
  }

  return Array.from(foundIds);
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
    const detectedPrimaryArchIds = primaryCls ? detectActorArchetypesForClass(actor, primaryCls.name, gmCfg) : [];
    this.existingArchetypeIdsForClass = new Set(detectedPrimaryArchIds);
    // Default Step 1 to the informative "Level Progression & Gains" tab when advancing an existing class!
    this.step1View = primaryCls ? "progression" : "multiclass";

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
      asiSplit: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
      grantExtraAsi: false,
      selectedArchetypeIds: [...detectedPrimaryArchIds],
      selectedOptionIds: [],
      addedSkillRanksNative: {},         // { skillId: deltaNative (granular ±1 in D200!) }
      addedExistingSubskillsNative: {},  // { skillItemId: deltaNative } for existing Craft/Profession/Perform/Artistry/Lore
      newSubskills: [],                  // [{ group, name, rankNative }]
      addedFeats: [],            // [{ id, pack, name, img, _isPackEntry, isCustom, desc }]
      addedPowers: [],           // [{ id, pack, name, img, casterClass, spellLevel, _isPackEntry, powerSystem }]
      gmApprovedBypasses: { archetypes: [], feats: [] },
      unlockAllPowers: false
    };

    // UI search/filter state
    this.classSearch = "";
    this.classKindFilter = "all";
    this.archSearch = "";
    this.optSearch = "";
    this.featSearch = "";
    this.featSourceFilter = "all";
    this.skillFilter = "all";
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

    // Build current skill ranks map (native exact scale + 1x) + existing custom subskills
    const coreSkillIdSet = new Set(CORE_SKILLS.map(s => s.id));
    const currentRanksNative = {};
    const currentRanks1x = {};
    const existingSubskills = [];
    for (const sk of (this.actor.itemTypes?.skill || [])) {
      const id = String(sk.system?.identifier || "").toLowerCase();
      const rawR = Math.max(0, Math.floor(Number(sk.system?.rank ?? 0)));
      if (id && coreSkillIdSet.has(id)) {
        currentRanksNative[id] = rawR;
        currentRanks1x[id] = this.isD200 ? (rawR / 10) : rawR;
      } else {
        const grp = String(sk.system?.grouping || "").toLowerCase();
        const isSub = isBackgroundSkill(grp || id, sk) || /^(craft|profession|perform|artistry|lore)\b/i.test(String(sk.name || ""));
        if (isSub) {
          existingSubskills.push({
            itemId: sk.id,
            name: sk.name,
            grouping: grp || "craft",
            ability: sk.system?.ability || getSubskillMeta(grp || "craft").ability,
            currentRankNative: rawR,
            isBackground: isBackgroundSkill(grp || id, sk)
          });
        } else if (id) {
          currentRanksNative[id] = rawR;
          currentRanks1x[id] = this.isD200 ? (rawR / 10) : rawR;
        }
      }
    }
    existingSubskills.sort((a, b) => a.name.localeCompare(b.name));

    const abilitiesNative = {};
    for (const ab of ABILITIES) {
      abilitiesNative[ab.key] = Math.round(Number(sys.abilities?.[ab.key]?.value ?? (10 * scale)));
    }
    const classLevelsByName = {};
    let maxCasterLevel = 0;
    for (const c of this.existingClasses) {
      const k = normKey(c.name);
      const lv = Math.max(0, Number(c.system?.level || 0));
      classLevelsByName[k] = (classLevelsByName[k] || 0) + lv;
      const d = this._classDefFromExisting(c);
      if (d.isCaster) maxCasterLevel = Math.max(maxCasterLevel, lv);
    }

    return {
      scale,
      raceName,
      isHuman,
      babNative: babRaw,
      conMod,
      intMod1x,
      abilitiesNative,
      classLevelsByName,
      maxCasterLevel,
      ownedFeats,
      hasExistingCaster,
      currentRanksNative,
      currentRanks1x,
      existingSubskills,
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

    // BAB & Save deltas for this exact level gain!
    const babDeltaNative = effClass
      ? (calcBab1x(effClass.bab, nextClassLevel) - calcBab1x(effClass.bab, existingLvl)) * scale
      : 0;
    const fortDeltaNative = effClass
      ? (calcSave1x(effClass.goodSaves?.fort, nextClassLevel) - calcSave1x(effClass.goodSaves?.fort, existingLvl)) * scale
      : 0;
    const refDeltaNative = effClass
      ? (calcSave1x(effClass.goodSaves?.ref, nextClassLevel) - calcSave1x(effClass.goodSaves?.ref, existingLvl)) * scale
      : 0;
    const willDeltaNative = effClass
      ? (calcSave1x(effClass.goodSaves?.will, nextClassLevel) - calcSave1x(effClass.goodSaves?.will, existingLvl)) * scale
      : 0;

    // Split Granular ASI (e.g. +7 DEX & +3 INT in D200!)
    const asiActive = (this.newTotalLevel % 4 === 0) || this.plan.grantExtraAsi;
    const asiBudget = asiActive ? scale : 0;
    const asiSplit = this.plan.asiSplit || { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    const asiSpent = asiActive ? ABILITIES.reduce((a, ab) => a + Math.max(0, Number(asiSplit[ab.key] || 0)), 0) : 0;
    const asiRemaining = asiBudget - asiSpent;

    const postAsiAbilitiesNative = {};
    for (const ab of ABILITIES) {
      postAsiAbilitiesNative[ab.key] = (snap.abilitiesNative?.[ab.key] ?? (10 * scale)) + (asiActive ? Math.max(0, Number(asiSplit[ab.key] || 0)) : 0);
    }

    const effConMod = this.isD200
      ? Math.floor((postAsiAbilitiesNative.con - 100) / 2)
      : Math.floor((postAsiAbilitiesNative.con - 10) / 2);
    const effIntMod1x = Math.floor(((this.isD200 ? postAsiAbilitiesNative.int / 10 : postAsiAbilitiesNative.int) - 10) / 2);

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

    const bgSkillsStatus = getBackgroundSkillsStatus(gmCfg);
    const advSkillPointsEarned1x = effClass
      ? Math.max(1, Number(effClass.skillsPerLevel ?? 2) + effIntMod1x)
        + (this.plan.favoredBonus === "skill" ? 1 : 0)
        + (snap.isHuman ? 1 : 0)
      : 0;
    const bgSkillPointsEarned1x = (effClass && bgSkillsStatus.active) ? 2 : 0;
    const skillPointsEarned1x = advSkillPointsEarned1x + bgSkillPointsEarned1x;

    const existingSubskillAdditions = (snap.existingSubskills || []).map(ex => ({
      id: ex.itemId,
      grouping: ex.grouping,
      name: ex.name,
      background: ex.isBackground,
      addNative: Math.max(0, Math.floor(Number(this.plan.addedExistingSubskillsNative?.[ex.itemId] || 0)))
    }));
    const skillPools = computeSkillPoolState({
      adventureEarnedNative: advSkillPointsEarned1x * scale,
      backgroundEarnedNative: bgSkillPointsEarned1x * scale,
      backgroundEnabled: bgSkillsStatus.active,
      coreRanksNative: this.plan.addedSkillRanksNative || {},
      customSubskills: this.plan.newSubskills || [],
      existingSubskillAdditions,
      scale
    });
    const skillPointsEarnedNative = skillPools.totalEarnedNative;
    const skillPointsSpentNative = skillPools.totalSpentNative;
    const skillPointsSpent1x = skillPointsSpentNative / scale;

    const postClassLevels = { ...(snap.classLevelsByName || {}) };
    if (effClass) {
      const k = normKey(effClass.name);
      postClassLevels[k] = (postClassLevels[k] || 0) + 1;
    }
    const postMaxCasterLevel = effClass?.isCaster
      ? Math.max(snap.maxCasterLevel, nextClassLevel)
      : snap.maxCasterLevel;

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

    const asiSummaryParts = asiActive
      ? ABILITIES.filter(ab => Number(asiSplit[ab.key] || 0) > 0).map(ab => `+${asiSplit[ab.key]} ${ab.key.toUpperCase()}`)
      : [];

    return {
      effClass,
      archObjs,
      archConflicts,
      existingLvl,
      nextClassLevel,
      babDeltaNative,
      fortDeltaNative,
      refDeltaNative,
      willDeltaNative,
      asiActive,
      asiBudget,
      asiSplit,
      asiSpent,
      asiRemaining,
      asiSummaryText: asiSummaryParts.join(", ") || (asiActive ? "Unspent" : "None"),
      postAsiAbilitiesNative,
      postClassLevels,
      postMaxCasterLevel,
      hpRawNative,
      hpGainScaled,
      xpVal,
      xpMax,
      xpGateEnabled,
      hasEnoughXp,
      xpBlockedForUser,
      skillPointsEarned1x,
      skillPointsEarnedNative,
      skillPointsSpent1x,
      skillPointsSpentNative,
      bgSkillsStatus,
      skillPools,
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

    // Resolve exact Base Class Features & Archetype Swaps/Gains at `derived.nextClassLevel`!
    const levelBaseFeatures = [];
    const levelReplacedFeatures = [];
    const levelArchetypeGains = [];
    if (derived.effClass) {
      let classAssociations = [];
      if (this.plan.mode === "advance" && this.plan.existingClassId) {
        const clsDoc = this.actor.items.get(this.plan.existingClassId);
        if (Array.isArray(clsDoc?.system?.links?.classAssociations)) {
          classAssociations = clsDoc.system.links.classAssociations;
        }
      }
      // Fallback: check matching PF1e compendium class for full `classAssociations` if existing item lacked links or was stripped earlier
      if (classAssociations.length === 0) {
        const compEntry = this.compendiumClasses.find(c => normKey(c.name) === normKey(derived.effClass.name));
        if (compEntry?._packCollection && compEntry?._id) {
          try {
            const cDoc = await CompendiumCache.getDocument(compEntry._packCollection, compEntry._id);
            if (Array.isArray(cDoc?.system?.links?.classAssociations)) {
              classAssociations = cDoc.system.links.classAssociations;
            }
          } catch (e) {}
        }
      }

      for (const assoc of classAssociations) {
        if (Number(assoc?.level || 0) !== derived.nextClassLevel) continue;
        const fName = assoc.name || "Class Feature";
        const replacingArch = (derived.archObjs || []).find(a => isFeatureReplacedByArchetypes(fName, [a]));
        if (replacingArch) {
          levelReplacedFeatures.push({ name: fName, replacedBy: replacingArch.name });
        } else {
          levelBaseFeatures.push({ name: fName, uuid: assoc.uuid || "" });
        }
      }

      for (const arch of (derived.archObjs || [])) {
        try {
          const gains = await resolveArchetypeFeaturesForLevel(derived.effClass.name, arch, {
            exactLevel: derived.nextClassLevel,
            includeDocs: false
          });
          for (const g of gains) {
            levelArchetypeGains.push({ ...g, archetypeName: arch.name });
          }
        } catch (e) {}
      }
    }

    return {
      gmCfg,
      isGM: game.user.isGM,
      actor: this.actor,
      snap,
      derived,
      levelBaseFeatures,
      levelReplacedFeatures,
      levelArchetypeGains,
      classes: mergedClasses,
      feats: mergedFeats,
      spells: this.compendiumSpells,
      packSummaries: getPackSummaries(gmCfg)
    };
  }

  async _renderHTML(data) {
    const { gmCfg, isGM, actor, snap, derived, levelBaseFeatures, levelReplacedFeatures, levelArchetypeGains, classes, feats, spells, packSummaries } = data;
    const scale = snap.scale;
    const effCls = derived.effClass;

    const stepsMeta = [
      { num: 1, icon: "📈", label: "Progression & Class", ok: Boolean(effCls) },
      { num: 2, icon: "❤️", label: `HP, FCB${derived.asiActive ? " & ASI" : ""}`, ok: Boolean(effCls && derived.hpRawNative > 0 && (!derived.asiActive || derived.asiRemaining >= 0)) },
      { num: 3, icon: "🎯", label: `Skills (${derived.skillPointsSpentNative}/${derived.skillPointsEarnedNative})`, ok: derived.skillPools.valid },
      { num: 4, icon: "🏅", label: `Feats (${this.plan.addedFeats.length}${derived.recommendedFeats ? ` / ${derived.recommendedFeats}` : ""})`, ok: true },
      { num: 5, icon: "✨", label: `Spells & Powers (${this.plan.addedPowers.length})`, ok: true },
      { num: 6, icon: "🎉", label: "Review & Apply", ok: Boolean(effCls) }
    ];

    let bodyHtml = "";

    // ── STEP 1: INFORMATIVE LEVEL PROGRESSION & GAINS (Default) + MULTICLASS BROWSER TOGGLE ──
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
      const selectedArchObjs = derived.archObjs || [];

      const availOpts = clsName ? getClassOptionsForClass(clsName, gmCfg, effCls) : [];
      const optTerm = (this.optSearch || "").trim().toLowerCase();
      const visibleOpts = optTerm ? availOpts.filter(o => o.name.toLowerCase().includes(optTerm) || o.group.toLowerCase().includes(optTerm) || o.summary.toLowerCase().includes(optTerm)) : availOpts;
      const optGroups = new Map();
      for (const o of visibleOpts) {
        if (!optGroups.has(o.group)) optGroups.set(o.group, []);
        optGroups.get(o.group).push(o);
      }

      const curPrereq = effCls?.isPrestige ? checkPrestigePrerequisites(effCls, fakeDraftForPrereqs, fakeDerivedForPrereqs) : null;
      const showMulticlassBrowser = this.step1View === "multiclass" || this.existingClasses.length === 0;

      const renderArchetypesBlock = () => availArchs.length > 0 ? `
        <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <label class="aeris-field-label" style="margin:0; color:var(--aeris-accent-strong);">📜 ${escHtml(clsName)} Archetypes (${this.plan.selectedArchetypeIds.length} active / ${availArchs.length} available)</label>
            <input type="text" id="lu-arch-search" value="${escHtml(this.archSearch)}" placeholder="Filter archetypes..." style="width:175px; font-size:0.78em; padding:2px 6px;">
          </div>
          ${derived.archConflicts.length > 0 ? `
            <div class="aeris-callout" style="border-left-color:var(--aeris-danger); background:rgba(242,108,108,0.12); font-size:0.8em;">
              <strong style="color:var(--aeris-danger);">⚠️ Archetype Conflict:</strong>
              ${derived.archConflicts.map(c => `<div>• <strong>${escHtml(c.feature)}</strong> replaced by BOTH <em>${escHtml(c.archetypes.join(" + "))}</em></div>`).join("")}
            </div>
          ` : ""}
          <div class="lu-arch-list" data-scroll-key="lu-arch-list" style="min-height:190px; max-height:320px; overflow-y:auto; display:flex; flex-direction:column; gap:4px; padding-right:4px;">
            ${visibleArchs.map(a => {
              const sel = this.plan.selectedArchetypeIds.includes(a.id);
              const isExisting = this.existingArchetypeIdsForClass?.has(a.id);
              const bypassKey = `${clsName.toLowerCase()}::${a.id}`;
              const isBypassed = (this.plan.gmApprovedBypasses?.archetypes || []).includes(bypassKey);
              const hypoConflicts = !sel && selectedArchObjs.length > 0 ? checkArchetypeConflicts([...selectedArchObjs, a]) : [];
              const conflictBlocked = !sel && hypoConflicts.length > 0 && gmCfg.enforceArchetypeConflicts !== false && !isGM && !isBypassed;
              const conflictText = hypoConflicts.map(c => `${c.feature} (${c.archetypes.join(" vs ")})`).join("; ");
              return `
                <div data-preview-title="${escHtml(a.name)} (${escHtml(clsName)})" data-preview-meta="${escHtml(a._packShortName || "PF1e Archetype")}${a.replaces?.length ? ` · Replaces: ${escHtml(a.replaces.join(", "))}` : ""}" data-preview-body="${escHtml(a.summary || "")}" style="display:flex; gap:6px; padding:5px 7px; border-radius:5px; background:#11141c; border:1px solid ${sel ? "var(--aeris-accent)" : conflictBlocked ? "rgba(242,108,108,0.45)" : "var(--aeris-border)"}; opacity:${conflictBlocked ? "0.78" : "1"}; font-size:0.8em;">
                  <input type="checkbox" class="lu-arch-cb" data-id="${escHtml(a.id)}" ${sel ? "checked" : ""} ${conflictBlocked ? "disabled" : ""} style="margin-top:2px;">
                  <div style="flex:1; min-width:0;">
                    <div style="display:flex; justify-content:space-between; gap:6px; flex-wrap:wrap;">
                      <strong>${escHtml(a.name)}${isExisting ? ' <span style="color:#4cd98a; font-size:0.82em;">[Active on Sheet]</span>' : isBypassed ? ' <span style="color:#4cd98a; font-size:0.82em;">[GM Approved]</span>' : ""}</strong>
                      <span style="color:var(--aeris-text-muted); font-size:0.82em;">${escHtml(a._packShortName || "")}</span>
                    </div>
                    ${a.replaces?.length ? `<div style="color:#f5c542; font-size:0.84em;">Replaces: ${escHtml(a.replaces.join(", "))}</div>` : ""}
                    ${conflictBlocked ? `
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:3px; padding:3px 6px; border-radius:4px; background:rgba(242,108,108,0.12); color:#ff9d9d; font-size:0.82em;">
                        <span>🔒 Conflicts on: <strong>${escHtml(hypoConflicts.map(c => c.feature).join(", "))}</strong></span>
                        <button type="button" class="lu-ask-gm-arch-btn aeris-btn-mini" data-id="${escHtml(a.id)}" data-name="${escHtml(a.name)}" data-reason="${escHtml(conflictText)}" style="padding:1px 6px; font-size:0.9em; border-color:#f5c542; color:#f5c542;">📨 Ask GM</button>
                      </div>
                    ` : ""}
                    <div style="color:var(--aeris-text-muted); font-size:0.86em;">${escHtml(a.summary)}</div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      ` : "";

      const renderOptionsBlock = () => availOpts.length > 0 ? `
        <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <label class="aeris-field-label" style="margin:0; color:var(--aeris-accent-strong);">🎭 New Class Options / Talents (${this.plan.selectedOptionIds.length} added this level)</label>
            <input type="text" id="lu-opt-search" value="${escHtml(this.optSearch)}" placeholder="Filter options..." style="width:165px; font-size:0.78em; padding:2px 6px;">
          </div>
          <div data-scroll-key="lu-opt-list" style="max-height:195px; overflow-y:auto; display:flex; flex-direction:column; gap:6px;">
            ${Array.from(optGroups.entries()).map(([grp, list]) => `
              <div>
                <div style="font-size:0.74em; font-weight:700; text-transform:uppercase; color:var(--aeris-accent); margin-bottom:2px;">${escHtml(grp)}</div>
                <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:4px;">
                  ${list.map(o => {
                    const sel = this.plan.selectedOptionIds.includes(o.id);
                    return `
                      <label data-preview-title="${escHtml(o.name)} (${escHtml(grp)})" data-preview-meta="${escHtml(clsName)} · ${escHtml(o._packShortName || "Class Option")}" data-preview-body="${escHtml(o.summary)}" style="display:flex; gap:5px; padding:4px 6px; border-radius:4px; background:#11141c; border:1px solid ${sel ? "var(--aeris-success)" : "var(--aeris-border)"}; cursor:pointer; font-size:0.78em;">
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
      ` : "";

      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 1: ${showMulticlassBrowser ? `Multiclass / Add a Different Class (Level ${this.newTotalLevel})` : `Level ${this.newTotalLevel} Progression &amp; Gains`}</span>
          <div style="display:flex; gap:6px;">
            ${showMulticlassBrowser && this.existingClasses.length > 0 ? `
              <button type="button" id="lu-view-progression-btn" class="aeris-btn-mini" style="padding:4px 10px; border-color:var(--aeris-success); color:var(--aeris-success);">← Back to Level Gains</button>
            ` : gmCfg.allowMulticlassing !== false || isGM ? `
              <button type="button" id="lu-view-multiclass-btn" class="aeris-btn-mini" style="padding:4px 10px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">➕ Multiclass / Add Different Class</button>
            ` : ""}
          </div>
        </div>

        <div class="aeris-card" style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; padding:8px 10px;">
          <strong style="font-size:0.84em; color:var(--aeris-success);">⬆ Advance Existing Class:</strong>
          ${this.existingClasses.map(c => {
            const curL = Number(c.system?.level || 0);
            const active = this.plan.mode === "advance" && this.plan.existingClassId === c.id;
            const detArchs = detectActorArchetypesForClass(actor, c.name, gmCfg).map(id => getArchetypeById(id)?.name).filter(Boolean);
            return `
              <button type="button" class="lu-advance-btn aeris-btn-mini ${active ? "selected" : ""}" data-cid="${c.id}" style="padding:5px 10px; ${active ? "border-color:var(--aeris-success); color:var(--aeris-success); background:var(--aeris-bg-selected);" : ""}">
                ⬆ ${escHtml(c.name)} (Lvl ${curL} → ${curL + 1})${detArchs.length ? ` · ${escHtml(detArchs.join(", "))}` : ""}
              </button>
            `;
          }).join("") || '<span style="font-size:0.82em; color:var(--aeris-text-muted);">No existing classes yet — pick any class below!</span>'}
        </div>

        ${!showMulticlassBrowser && effCls ? `
          <div class="aeris-card" style="display:flex; flex-direction:column; gap:10px; border-color:var(--aeris-accent);">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:10px;">
                <img src="${effCls.img || "icons/svg/sword.svg"}" width="44" height="44" style="border-radius:7px; border:1px solid var(--aeris-accent);" />
                <div>
                  <strong style="font-size:1.18em; color:var(--aeris-accent-strong);">${escHtml(effCls.name)} — Class Level ${derived.existingLvl} → ${derived.nextClassLevel}</strong>
                  <div style="font-size:0.84em; color:var(--aeris-text-muted);">
                    ${selectedArchObjs.length ? `Active Archetype${selectedArchObjs.length > 1 ? "s" : ""}: <strong style="color:#d6b8ff;">${escHtml(selectedArchObjs.map(a => a.name).join(", "))}</strong> · ` : ""}
                    d${effCls.hd * scale} Hit Die · ${String(effCls.bab || "med").toUpperCase()} BAB
                  </div>
                </div>
              </div>
              <span class="aeris-count-pill" style="color:var(--aeris-success);">Total Character Level ${this.currentTotalLevel} → ${this.newTotalLevel}</span>
            </div>

            <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:6px; text-align:center;">
              <div style="background:#11141c; padding:7px 4px; border-radius:5px; border:1px solid var(--aeris-border);">
                <div class="aeris-field-label">Hit Die</div>
                <strong style="color:var(--aeris-success);">+1d${effCls.hd * scale}</strong>
              </div>
              <div style="background:#11141c; padding:7px 4px; border-radius:5px; border:1px solid var(--aeris-border);">
                <div class="aeris-field-label">BAB Gain</div>
                <strong style="color:${derived.babDeltaNative > 0 ? "var(--aeris-accent-strong)" : "var(--aeris-text-muted)"};">+${derived.babDeltaNative}</strong>
              </div>
              <div style="background:#11141c; padding:7px 4px; border-radius:5px; border:1px solid var(--aeris-border);">
                <div class="aeris-field-label">Saves (F/R/W)</div>
                <strong>+${derived.fortDeltaNative} / +${derived.refDeltaNative} / +${derived.willDeltaNative}</strong>
              </div>
              <div style="background:#11141c; padding:7px 4px; border-radius:5px; border:1px solid var(--aeris-border);">
                <div class="aeris-field-label">Skill Ranks</div>
                <strong style="color:#7ec8e3;">+${derived.skillPointsEarnedNative}</strong>
              </div>
              <div style="background:#11141c; padding:7px 4px; border-radius:5px; border:1px solid var(--aeris-border);">
                <div class="aeris-field-label">New Feats</div>
                <strong style="color:${derived.recommendedFeats > 0 ? "#4cd98a" : "var(--aeris-text-muted)"};">${derived.recommendedFeats > 0 ? `+${derived.recommendedFeats} Feat${derived.recommendedFeats > 1 ? "s" : ""}` : "None"}</strong>
              </div>
              <div style="background:#11141c; padding:7px 4px; border-radius:5px; border:1px solid var(--aeris-border);">
                <div class="aeris-field-label">Ability Increase</div>
                <strong style="color:${derived.asiActive ? "#e6b85c" : "var(--aeris-text-muted)"};">${derived.asiActive ? `+${scale} Splittable` : `Next L${Math.ceil(this.newTotalLevel / 4) * 4}`}</strong>
              </div>
            </div>

            <div style="background:#0d1017; border:1px solid var(--aeris-border); border-radius:6px; padding:10px; display:flex; flex-direction:column; gap:6px;">
              <strong style="color:var(--aeris-accent-strong); font-size:0.9em;">📜 What You Gain at ${escHtml(effCls.name)} Level ${derived.nextClassLevel} (Including Archetype Changes):</strong>
              ${(levelBaseFeatures.length === 0 && levelReplacedFeatures.length === 0 && levelArchetypeGains.length === 0) ? `
                <div style="font-size:0.83em; color:var(--aeris-text-muted); font-style:italic;">No automatic base class features listed at Class Level ${derived.nextClassLevel} (check Bonus Feats, Spells/Powers, or Class Options below).</div>
              ` : `
                <div style="display:flex; flex-direction:column; gap:4px; font-size:0.84em;">
                  ${levelArchetypeGains.map(g => `
                    <div data-preview-title="${escHtml(g.name)} (${escHtml(g.archetypeName)})" data-preview-meta="Archetype Replacement Feature · Unlocks at Level ${g.level}${g.replaces ? ` · Replaces ${escHtml(g.replaces)}` : ""}" data-preview-body="${escHtml(g.summary || "")}" style="padding:5px 8px; border-radius:5px; background:rgba(197,157,255,0.12); border-left:3px solid #c59dff;">
                      <strong style="color:#e6d4ff;">✨ Archetype Gain [${escHtml(g.archetypeName)}]: ${escHtml(g.name)}</strong>
                      ${g.replaces ? ` <span style="font-size:0.82em; color:#f5c542;">(Replaces ${escHtml(g.replaces)})</span>` : ""}
                      ${g.summary ? `<div style="font-size:0.88em; color:var(--aeris-text-muted); margin-top:2px;">${escHtml(g.summary)}</div>` : ""}
                    </div>
                  `).join("")}
                  ${levelBaseFeatures.map(f => `
                    <div style="padding:4px 8px; border-radius:5px; background:rgba(76,217,138,0.1); border-left:3px solid var(--aeris-success);">
                      <strong style="color:var(--aeris-success);">✓ Base Class Feature:</strong> ${escHtml(f.name)}
                    </div>
                  `).join("")}
                  ${levelReplacedFeatures.map(r => `
                    <div style="padding:4px 8px; border-radius:5px; background:rgba(242,108,108,0.1); border-left:3px solid var(--aeris-danger); color:var(--aeris-text-muted);">
                      <span style="text-decoration:line-through; color:#ff9d9d;">${escHtml(r.name)}</span>
                      <span style="color:#f5c542; font-size:0.88em;"> — Replaced by <strong>${escHtml(r.replacedBy)}</strong> (will be stripped automatically!)</span>
                    </div>
                  `).join("")}
                </div>
              `}
            </div>
          </div>

          <div style="display:grid; grid-template-columns: ${availArchs.length > 0 && availOpts.length > 0 ? "1fr 1fr" : "1fr"}; gap:10px;">
            ${renderArchetypesBlock()}
            ${renderOptionsBlock()}
          </div>
        ` : `
          <div class="aeris-columns" style="min-height:450px;">
            <div class="aeris-col aeris-panel" style="flex:0.95;">
              <div class="aeris-field-label">Multiclass / Dip Into Any Class or Prestige Class</div>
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
              <div class="aeris-list" data-scroll-key="lu-class-list">
                ${filteredClasses.map(c => {
                  const isPrC = Boolean(c.isPrestige || String(c.system?.subType || "").toLowerCase() === "prestige");
                  const is3pp = Boolean(c.is3pp);
                  const prereq = isPrC && c._isPackEntry ? checkPrestigePrerequisites(c, fakeDraftForPrereqs, fakeDerivedForPrereqs) : null;
                  const isSel = this.plan.mode === "new" && this.plan.classDef?.id === c._id;
                  return `
                    <div class="aeris-list-row lu-class-row ${isSel ? "selected" : ""}" data-id="${escHtml(c._id)}" data-pack="${escHtml(c._packCollection)}" data-packentry="${c._isPackEntry ? "1" : "0"}" data-preview-title="${escHtml(c.name)}" data-preview-meta="${isPrC ? "Prestige Class" : is3pp ? "3PP Class" : "PF1e Class"}${c._packShortName ? ` · ${escHtml(c._packShortName)}` : ""}" data-preview-body="${escHtml(c.summary || (c.prereqText ? `Prereqs: ${c.prereqText}` : ""))}" data-preview-pack="${c._isPackEntry ? "" : escHtml(c._packCollection)}" data-preview-id="${c._isPackEntry ? "" : escHtml(c._id)}">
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
                    ${effCls.prereqText ? `<div><strong>Prerequisites:</strong> ${escHtml(effCls.prereqText)} ${curPrereq ? (curPrereq.eligible ? `<span style="color:var(--aeris-success); font-weight:700;">(✓ Met!)</span>` : `<span style="color:#f5c542;">(⚠ Unmet: ${escHtml(curPrereq.unmet.join(", "))})</span>`) : ""}</div>` : ""}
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

                ${renderArchetypesBlock()}
                ${renderOptionsBlock()}
              ` : '<div class="aeris-empty-state" style="margin-top:60px;">Choose a class to multiclass into on the left.</div>'}
            </div>
          </div>
        `}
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
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <strong style="color:var(--aeris-accent-strong);">✨ Ability Score Increase (+${scale} pts at Levels 4, 8, 12, 16, 20${this.isD200 ? " — Split Across Any Stats!" : ""})</strong>
            <div style="display:flex; gap:8px; align-items:center;">
              ${derived.asiActive ? `<span class="aeris-count-pill" style="color:${derived.asiRemaining < 0 ? "var(--aeris-danger)" : derived.asiRemaining === 0 ? "var(--aeris-success)" : "var(--aeris-accent-strong)"};">Remaining: ${derived.asiRemaining} / ${derived.asiBudget}</span>` : ""}
              ${this.newTotalLevel % 4 !== 0 ? `
                <label style="font-size:0.82em; cursor:pointer;"><input type="checkbox" id="lu-extra-asi-cb" ${this.plan.grantExtraAsi ? "checked" : ""}> Unlock Bonus ASI (House Rule / Mythic)</label>
              ` : `<span class="aeris-price-badge">Level ${this.newTotalLevel} ASI Unlocked!</span>`}
            </div>
          </div>
          ${derived.asiActive ? `
            <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:8px;">
              ${ABILITIES.map(ab => {
                const curV = Number(actor.system?.abilities?.[ab.key]?.value ?? (10 * scale));
                const addV = Math.max(0, Number(derived.asiSplit[ab.key] || 0));
                return `
                  <div class="aeris-card" style="text-align:center; padding:8px 6px; border-color:${addV > 0 ? "var(--aeris-accent)" : "var(--aeris-border)"}; background:${addV > 0 ? "var(--aeris-bg-selected)" : "#11141c"}; display:flex; flex-direction:column; gap:5px;">
                    <div class="aeris-field-label" style="margin:0;">${ab.key.toUpperCase()}</div>
                    <strong style="font-size:1.08em;">${curV}${addV > 0 ? ` <span style="color:var(--aeris-success);">→ ${curV + addV}</span>` : ""}</strong>
                    <div style="display:flex; justify-content:center; align-items:center; gap:4px;">
                      <button type="button" class="lu-asi-step aeris-btn-mini" data-ab="${ab.key}" data-delta="-1" ${addV <= 0 ? "disabled" : ""} style="padding:1px 6px;">−</button>
                      <strong style="min-width:22px; color:${addV > 0 ? "var(--aeris-accent-strong)" : "var(--aeris-text-muted)"};">+${addV}</strong>
                      <button type="button" class="lu-asi-step aeris-btn-mini" data-ab="${ab.key}" data-delta="1" ${derived.asiRemaining <= 0 ? "disabled" : ""} style="padding:1px 6px;">+</button>
                    </div>
                    ${this.isD200 && derived.asiRemaining > 0 ? `<button type="button" class="lu-asi-step aeris-btn-mini" data-ab="${ab.key}" data-delta="${derived.asiRemaining}" style="padding:2px 4px; font-size:0.72em; color:var(--aeris-accent-strong);">+${derived.asiRemaining} All</button>` : ""}
                  </div>
                `;
              }).join("")}
            </div>
          ` : `<div style="font-size:0.84em; color:var(--aeris-text-muted);">Next automatic Ability Score Increase unlocks at Level ${Math.ceil(this.newTotalLevel / 4) * 4}.</div>`}
        </div>
      `;
    }

    // ── STEP 3: GRANULAR SKILLS (±1 & ±10 + Two-Bucket Background Skills!) ──
    else if (this.step === 3) {
      const maxRankNat = this.newTotalLevel * scale;
      const pools = derived.skillPools;
      const bgActive = pools.backgroundEnabled;
      const bgSourceTag = derived.bgSkillsStatus?.pf1Enabled ? "Auto via PF1e" : "GM Rules";
      const remNat = pools.totalRemainingNative;
      const remAdv = pools.adventureRemainingNative;
      const remBg = pools.backgroundRemainingNative;
      const skFilter = bgActive ? (this.skillFilter || "all") : "all";
      const filteredCoreSkills = CORE_SKILLS.filter(sk => {
        if (!bgActive || skFilter === "all") return true;
        const isBg = isBackgroundSkill(sk.id);
        return skFilter === "background" ? isBg : !isBg;
      });
      const existingSubs = snap.existingSubskills || [];
      bodyHtml = `
        <div class="aeris-section-title" style="flex-wrap:wrap; gap:6px;">
          <span>Step 3: Allocate New Skill Ranks (Max ${maxRankNat} Ranks / Skill${this.isD200 ? " · True Granular ±1 / ±10!" : ""})</span>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            ${bgActive ? `
              <span class="aeris-count-pill" style="color:${remAdv < 0 ? "var(--aeris-danger)" : "var(--aeris-success)"};">Adventure: ${remAdv} / ${pools.adventureEarnedNative}</span>
              <span class="aeris-count-pill" style="color:${remBg < 0 ? "var(--aeris-danger)" : "#7ec8e3"}; border-color:#35587a;">Background: ${remBg} / ${pools.backgroundEarnedNative} (${bgSourceTag})</span>
            ` : `
              <span class="aeris-count-pill" style="color:${remNat < 0 ? "var(--aeris-danger)" : "var(--aeris-success)"};">Remaining: ${remNat} / ${derived.skillPointsEarnedNative}</span>
            `}
          </div>
        </div>

        ${bgActive ? `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px; padding:6px 10px; border-radius:6px; background:rgba(53,88,122,0.16); border:1px solid rgba(126,200,227,0.28); font-size:0.8em;">
            <span style="color:#bfe3f2;"><strong>Background Skills Active (${bgSourceTag}):</strong> BG-tagged skills spend Background ranks first, then overflow to Adventure ranks. Adventure skills can only spend Adventure ranks.${pools.backgroundOverflowToAdventureNative > 0 ? ` <em>(${pools.backgroundOverflowToAdventureNative} extra BG ranks covered by Adventure pool)</em>` : ""}</span>
            <div style="display:flex; gap:4px;">
              ${[["all", "All Skills"], ["adventure", "Adventure"], ["background", "Background (BG)"]].map(([k, lbl]) => `
                <button type="button" class="lu-sk-filter-btn aeris-btn-mini" data-filter="${k}" style="padding:2px 8px; ${skFilter === k ? "background:var(--aeris-accent); color:#111; font-weight:700;" : ""}">${lbl}</button>
              `).join("")}
            </div>
          </div>
        ` : ""}

        <div class="aeris-card" style="display:flex; gap:8px; align-items:end; flex-wrap:wrap;">
          <div style="flex:0.7;">
            <label class="aeris-field-label">Add New Craft / Profession / Perform${bgActive ? " / Artistry / Lore" : ""}</label>
            <select id="lu-new-sub-grp" style="width:100%;">
              <option value="craft">Craft</option>
              <option value="profession">Profession</option>
              <option value="perform">Perform</option>
              ${bgActive ? `<option value="artistry">Artistry (BG)</option><option value="lore">Lore (BG)</option>` : ""}
            </select>
          </div>
          <div style="flex:1.4;">
            <label class="aeris-field-label">Specialty Name (Connects to Artisan's Workbench!)</label>
            <input type="text" id="lu-new-sub-name" placeholder="e.g. Weapons, Armorsmith, Alchemy, Bowyer, Herbalist..." style="width:100%;">
          </div>
          <button type="button" id="lu-add-sub-btn" class="aeris-btn-primary" style="padding:6px 12px;">+ Add Skill</button>
        </div>

        ${existingSubs.length > 0 ? `
          <div class="aeris-card">
            <label class="aeris-field-label" style="margin-bottom:4px;">Existing Craft / Profession / Perform / Artistry / Lore Skills</label>
            ${existingSubs.map(ex => {
              const addNat = Math.max(0, Math.floor(Number(this.plan.addedExistingSubskillsNative?.[ex.itemId] || 0)));
              const nextNat = ex.currentRankNative + addNat;
              const remForEx = getRemainingForSkill(pools, bgActive && ex.isBackground);
              return `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.84em;">
                  <span>${bgActive && ex.isBackground ? '<span style="display:inline-block; padding:0 4px; margin-right:4px; font-size:0.72em; font-weight:700; border-radius:3px; background:#1f3142; color:#7ec8e3; border:1px solid #35587a;">BG</span>' : ""}<strong>${escHtml(ex.name)}</strong> <span style="color:var(--aeris-text-muted);">(${ex.currentRankNative} → <strong style="color:${addNat > 0 ? "var(--aeris-success)" : "var(--aeris-text)"};">${nextNat}</strong>)</span></span>
                  <div style="display:flex; align-items:center; gap:3px;">
                    ${this.isD200 ? `<button type="button" class="lu-exsub-step aeris-btn-mini" data-itemid="${ex.itemId}" data-delta="-10" ${addNat <= 0 ? "disabled" : ""} style="padding:1px 4px; font-size:0.72em;">−10</button>` : ""}
                    <button type="button" class="lu-exsub-step aeris-btn-mini" data-itemid="${ex.itemId}" data-delta="-1" ${addNat <= 0 ? "disabled" : ""} style="padding:1px 5px;">−</button>
                    <strong style="min-width:26px; text-align:center;">+${addNat}</strong>
                    <button type="button" class="lu-exsub-step aeris-btn-mini" data-itemid="${ex.itemId}" data-delta="1" ${nextNat >= maxRankNat || remForEx <= 0 ? "disabled" : ""} style="padding:1px 5px;">+</button>
                    ${this.isD200 ? `<button type="button" class="lu-exsub-step aeris-btn-mini" data-itemid="${ex.itemId}" data-delta="10" ${nextNat >= maxRankNat || remForEx <= 0 ? "disabled" : ""} style="padding:1px 4px; font-size:0.72em;">+10</button>` : ""}
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}

        ${this.plan.newSubskills.length > 0 ? `
          <div class="aeris-card">
            <label class="aeris-field-label" style="margin-bottom:4px;">New Specialties Added This Level</label>
            ${this.plan.newSubskills.map((s, i) => {
              const meta = getSubskillMeta(s.group);
              const rNat = Math.max(0, Math.floor(Number(s.rankNative ?? 0)));
              const remForSub = getRemainingForSkill(pools, bgActive && meta.isBackground);
              return `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:3px 0;">
                  <span>${bgActive ? '<span style="display:inline-block; padding:0 4px; margin-right:4px; font-size:0.72em; font-weight:700; border-radius:3px; background:#1f3142; color:#7ec8e3; border:1px solid #35587a;">BG</span>' : ""}<strong>${meta.label} (${escHtml(s.name)})</strong></span>
                  <div style="display:flex; align-items:center; gap:4px;">
                    ${this.isD200 ? `<button type="button" class="lu-sub-step aeris-btn-mini" data-idx="${i}" data-delta="-10" ${rNat <= 0 ? "disabled" : ""} style="padding:1px 5px; font-size:0.75em;">−10</button>` : ""}
                    <button type="button" class="lu-sub-step aeris-btn-mini" data-idx="${i}" data-delta="-1" ${rNat <= 0 ? "disabled" : ""}>−</button>
                    <strong style="min-width:30px; text-align:center;">+${rNat}</strong>
                    <button type="button" class="lu-sub-step aeris-btn-mini" data-idx="${i}" data-delta="1" ${rNat >= maxRankNat || remForSub <= 0 ? "disabled" : ""}>+</button>
                    ${this.isD200 ? `<button type="button" class="lu-sub-step aeris-btn-mini" data-idx="${i}" data-delta="10" ${rNat >= maxRankNat || remForSub <= 0 ? "disabled" : ""} style="padding:1px 5px; font-size:0.75em;">+10</button>` : ""}
                    <button type="button" class="lu-sub-del aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}

        <div class="aeris-card" style="display:grid; grid-template-columns: repeat(2, 1fr); gap:5px 16px;">
          ${filteredCoreSkills.map(sk => {
            const curNat = snap.currentRanksNative[sk.id] || 0;
            const addNat = Math.max(0, Math.floor(Number(this.plan.addedSkillRanksNative[sk.id] || 0)));
            const nextNat = curNat + addNat;
            const isCs = Boolean(effCls?.classSkills?.[sk.id]);
            const isBg = bgActive && isBackgroundSkill(sk.id);
            const remForSk = getRemainingForSkill(pools, isBg);
            return `
              <div data-preview-title="${sk.name}" data-preview-meta="${sk.ability.toUpperCase()}-based ${isBg ? "Background Skill" : "Skill"}${isCs ? ` · ★ Class Skill (+${3 * scale})` : ""}" data-preview-body="Current Ranks: ${curNat} → Next: ${nextNat} (Max ${maxRankNat})." style="display:flex; justify-content:space-between; align-items:center; padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.84em;">
                <span>${isBg ? '<span style="display:inline-block; padding:0 4px; margin-right:3px; font-size:0.72em; font-weight:700; border-radius:3px; background:#1f3142; color:#7ec8e3; border:1px solid #35587a;" title="Background Skill">BG</span>' : ""}${isCs ? '<span style="color:var(--aeris-accent-strong);">★</span> ' : ""}<strong>${sk.name}</strong> <span style="color:var(--aeris-text-muted);">(${curNat} → <strong style="color:${addNat > 0 ? "var(--aeris-success)" : "var(--aeris-text)"};">${nextNat}</strong>)</span></span>
                <div style="display:flex; align-items:center; gap:3px;">
                  ${this.isD200 ? `<button type="button" class="lu-sk-step aeris-btn-mini" data-id="${sk.id}" data-delta="-10" ${addNat <= 0 ? "disabled" : ""} style="padding:1px 4px; font-size:0.72em;">−10</button>` : ""}
                  <button type="button" class="lu-sk-step aeris-btn-mini" data-id="${sk.id}" data-delta="-1" ${addNat <= 0 ? "disabled" : ""} style="padding:1px 5px;">−</button>
                  <strong style="min-width:26px; text-align:center;">+${addNat}</strong>
                  <button type="button" class="lu-sk-step aeris-btn-mini" data-id="${sk.id}" data-delta="1" ${nextNat >= maxRankNat || remForSk <= 0 ? "disabled" : ""} style="padding:1px 5px;">+</button>
                  ${this.isD200 ? `<button type="button" class="lu-sk-step aeris-btn-mini" data-id="${sk.id}" data-delta="10" ${nextNat >= maxRankNat || remForSk <= 0 ? "disabled" : ""} style="padding:1px 4px; font-size:0.72em;">+10</button>` : ""}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    // ── STEP 4: FEATS (PREREQ ENFORCEMENT + ASK GM PERMISSION + HOVER PREVIEWS) ──
    else if (this.step === 4) {
      const term = (this.featSearch || "").trim().toLowerCase();
      const filtered = feats.filter(f => {
        if (this.featSourceFilter === "compendium" && f._isPackEntry) return false;
        if (this.featSourceFilter !== "all" && this.featSourceFilter !== "compendium" && f._packId !== this.featSourceFilter) return false;
        if (term && !f.name.toLowerCase().includes(term) && !String(f.summary || "").toLowerCase().includes(term)) return false;
        return true;
      }).slice(0, 140);
      const enabledFeatPacks = packSummaries.filter(p => p.enabled && p.counts.feats > 0);
      const postSkillRanksNative = { ...(snap.currentRanksNative || {}) };
      for (const [k, v] of Object.entries(this.plan.addedSkillRanksNative || {})) {
        postSkillRanksNative[k] = (postSkillRanksNative[k] || 0) + Number(v || 0);
      }
      const prereqCtx = {
        isD200: this.isD200,
        abilitiesNative: derived.postAsiAbilitiesNative,
        babNative: snap.babNative + derived.babDeltaNative,
        totalLevel: this.newTotalLevel,
        classLevels: derived.postClassLevels,
        maxCasterLevel: derived.postMaxCasterLevel,
        ownedFeats: [...snap.ownedFeats.map(f => f.name), ...this.plan.addedFeats.map(f => f.name)],
        skillRanksNative: postSkillRanksNative
      };
      const approvedFeats = new Set(this.plan.gmApprovedBypasses?.feats || []);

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
            <div class="aeris-list" data-scroll-key="lu-feat-list">
              ${filtered.map(f => {
                const alreadyPicked = this.plan.addedFeats.some(x => x.id === f._id || normKey(x.name) === normKey(f.name));
                const prereqRes = evaluateFeatPrerequisites(f, prereqCtx);
                const isBypassed = approvedFeats.has(normKey(f.name));
                const blocked = !prereqRes.eligible && gmCfg.enforceFeatPrereqs !== false && !isGM && !isBypassed;
                const pMeta = [f._packShortName || "PF1e Feat", prereqRes.prereqText ? `Prereqs: ${prereqRes.prereqText}` : ""].filter(Boolean).join(" · ");
                return `
                  <div class="aeris-list-row ${blocked ? "lu-feat-blocked" : "lu-add-feat-row"}" data-id="${escHtml(f._id)}" data-pack="${escHtml(f._packCollection)}" data-name="${escHtml(f.name)}" data-img="${escHtml(f.img || "")}" data-packentry="${f._isPackEntry ? "1" : "0"}" data-blocked="${blocked ? "1" : "0"}" data-preview-title="${escHtml(f.name)}" data-preview-meta="${escHtml(pMeta)}" data-preview-body="${escHtml(f.summary || "")}" data-preview-pack="${f._isPackEntry ? "" : escHtml(f._packCollection)}" data-preview-id="${f._isPackEntry ? "" : escHtml(f._id)}" style="${blocked ? "opacity:0.78; cursor:default; border-color:rgba(242,108,108,0.35);" : ""}">
                    <img src="${f.img || "icons/sundries/books/book-red-exclamation.webp"}" width="22" height="22" loading="lazy" />
                    <div class="aeris-row-main">
                      <span class="aeris-row-title">${escHtml(f.name)}${f._packShortName ? ` <span style="font-size:0.75em; color:var(--aeris-accent-strong);">[${escHtml(f._packShortName)}]</span>` : ""}${isBypassed ? ' <span style="font-size:0.75em; color:#4cd98a;">[GM Approved]</span>' : ""}</span>
                      ${!prereqRes.eligible ? `<span class="aeris-row-sub" style="color:${blocked ? "#ff9d9d" : "#f5c542"};">🔒 Missing: ${escHtml(prereqRes.unmet.join(", "))}</span>` : (f.summary ? `<span class="aeris-row-sub">${prereqRes.prereqText ? `Req: ${escHtml(prereqRes.prereqText)} · ` : ""}${escHtml(f.summary)}</span>` : (prereqRes.prereqText ? `<span class="aeris-row-sub" style="color:#4cd98a;">✓ Prereqs met (${escHtml(prereqRes.prereqText)})</span>` : ""))}
                    </div>
                    ${alreadyPicked ? `
                      <span class="aeris-price-badge" style="color:#4cd98a;">✓ Added</span>
                    ` : blocked ? `
                      <button type="button" class="lu-ask-gm-feat-btn aeris-btn-mini" data-id="${escHtml(f._id)}" data-pack="${escHtml(f._packCollection)}" data-name="${escHtml(f.name)}" data-img="${escHtml(f.img || "")}" data-packentry="${f._isPackEntry ? "1" : "0"}" data-reason="${escHtml(prereqRes.unmet.join(", "))}" style="padding:2px 7px; font-size:0.75em; border-color:#f5c542; color:#f5c542;">📨 Ask GM</button>
                    ` : `
                      <span class="aeris-price-badge">+ Add</span>
                    `}
                  </div>
                `;
              }).join("")}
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
              <div class="aeris-list" data-scroll-key="lu-pwr-list">
                ${entries.slice(0, 140).map(en => `
                  <div class="aeris-list-row lu-add-pwr-row" data-id="${escHtml(en.id)}" data-pack="${escHtml(en.pack)}" data-name="${escHtml(en.name)}" data-img="${escHtml(en.img)}" data-caster="${escHtml(activeSys.className)}" data-splvl="${en.spLvl}" data-packentry="${en.isPackEntry ? "1" : "0"}" data-psys="${escHtml(en.powerSystem)}" data-preview-title="${escHtml(en.name)}" data-preview-meta="${escHtml(en.sub)}" data-preview-body="${escHtml(en.summary || "")}" data-preview-pack="${en.isPackEntry ? "" : escHtml(en.pack)}" data-preview-id="${en.isPackEntry ? "" : escHtml(en.id)}">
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
          <div><div class="aeris-field-label">Skill Ranks</div><strong>+${derived.skillPointsSpentNative} / ${derived.skillPointsEarnedNative}</strong></div>
          <div><div class="aeris-field-label">ASI</div><strong>${escHtml(derived.asiSummaryText)}</strong></div>
        </div>
        <div class="aeris-card" style="display:flex; flex-direction:column; gap:5px; font-size:0.86em;">
          <div><strong>Favored Class Bonus:</strong> ${escHtml(this.plan.favoredBonus)}</div>
          ${archNames.length ? `<div><strong>Active Archetypes:</strong> ${escHtml(archNames.join(", "))}</div>` : ""}
          ${levelArchetypeGains.length ? `<div style="color:#d6b8ff;"><strong>✨ Archetype Features Gained at L${derived.nextClassLevel}:</strong> ${escHtml(levelArchetypeGains.map(g => g.name).join(", "))}</div>` : ""}
          ${levelReplacedFeatures.length ? `<div style="color:#f5c542;"><strong>✕ Base Features Replaced &amp; Stripped:</strong> ${escHtml(levelReplacedFeatures.map(r => r.name).join(", "))}</div>` : ""}
          ${optNames.length ? `<div><strong>Class Options Added:</strong> ${escHtml(optNames.join(", "))}</div>` : ""}
          <div><strong>New Feats (${this.plan.addedFeats.length}):</strong> ${escHtml(this.plan.addedFeats.map(f => f.name).join(", ") || "None")}</div>
          <div><strong>New Spells / Powers / Talents (${this.plan.addedPowers.length}):</strong> ${escHtml(this.plan.addedPowers.map(p => p.name).join(", ") || "None")}</div>
        </div>
        ${derived.xpBlockedForUser ? `
          <div class="aeris-callout" style="border-left-color:var(--aeris-danger); background:rgba(242,108,108,0.12); font-size:0.86em;">
            <strong style="color:var(--aeris-danger);">⚠️ Cannot Finalize Level ${this.newTotalLevel} Yet:</strong> Need ${derived.xpMax.toLocaleString()} XP (currently ${derived.xpVal.toLocaleString()} XP).
          </div>
        ` : ""}
        <button type="button" id="lu-apply-btn" class="aeris-btn-primary" style="padding:12px; font-size:1.05em;" ${(!effCls || derived.xpBlockedForUser || !derived.skillPools.valid) ? "disabled" : ""}>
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
    this._savedScrollPositions = {};
    content.querySelectorAll("[data-scroll-key]").forEach(el => {
      if (el.dataset.scrollKey) this._savedScrollPositions[el.dataset.scrollKey] = el.scrollTop;
    });
    const mainScroll = content.querySelector("main .aeris-col-scroll");
    if (mainScroll) this._savedScrollPositions.__main = mainScroll.scrollTop;
    const rightColScroll = content.querySelector(".aeris-columns > .aeris-col-scroll");
    if (rightColScroll) this._savedScrollPositions.__rightCol = rightColScroll.scrollTop;

    content.replaceChildren(result);
  }

  async close(options = {}) {
    hideUniversalHoverPreview();
    return super.close(options);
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
          "system.fc.alt.notes": nextAltNotes,
          [`flags.${MODULE_ID}.archetypeIds`]: [...(this.plan.selectedArchetypeIds || [])],
          [`flags.${MODULE_ID}.archetypeNames`]: derived.archObjs.map(a => a.name)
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
            if (derived.archObjs.length > 0) {
              obj.system.hd = Number(effCls.hd || obj.system.hd || 8);
              obj.system.bab = effCls.bab || obj.system.bab || "med";
              obj.system.skillsPerLevel = Number(effCls.skillsPerLevel ?? obj.system.skillsPerLevel ?? 2);
              stripReplacedClassAssociations(obj, derived.archObjs);
            }
            obj.system.fc = {
              hp: { value: this.plan.favoredBonus === "hp" ? scale : 0 },
              skill: { value: this.plan.favoredBonus === "skill" ? scale : 0 },
              alt: { value: String(this.plan.favoredBonus || "").startsWith("alt:") ? 1 : 0, notes: "" }
            };
            obj.flags = {
              ...(obj.flags || {}),
              [MODULE_ID]: {
                ...(obj.flags?.[MODULE_ID] || {}),
                ...(!this.isD200 ? { disable10x: true } : {}),
                archetypeIds: [...(this.plan.selectedArchetypeIds || [])],
                archetypeNames: derived.archObjs.map(a => a.name)
              }
            };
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
            [MODULE_ID]: {
              ...(itemFlags[MODULE_ID] || {}),
              ...(effCls._isPackEntry ? { packClassId: effCls.id } : {}),
              archetypeIds: [...(this.plan.selectedArchetypeIds || [])],
              archetypeNames: derived.archObjs.map(a => a.name)
            }
          }
        });
      }
    }

    // 1b. Sync Actor's archetypesByClass flag so future level-ups auto-detect cleanly!
    try {
      const existingArchMap = foundry.utils.deepClone(this.actor.flags?.[MODULE_ID]?.archetypesByClass || {});
      existingArchMap[effCls.name] = [...(this.plan.selectedArchetypeIds || [])];
      await this.actor.setFlag(MODULE_ID, "archetypesByClass", existingArchMap);
    } catch (e) {}

    // 2. Apply Split Granular 4th-Level ASI (supports e.g. +7 DEX & +3 INT in D200!)
    if (derived.asiActive) {
      const asiUpdates = {};
      for (const ab of ABILITIES) {
        const delta = Math.max(0, Math.round(Number(derived.asiSplit[ab.key] || 0)));
        if (delta > 0) {
          const curAb = Number(this.actor.system?.abilities?.[ab.key]?.value ?? (10 * scale));
          asiUpdates[`system.abilities.${ab.key}.value`] = curAb + delta;
        }
      }
      if (Object.keys(asiUpdates).length > 0) {
        await this.actor.update(asiUpdates);
      }
    }

    // 3. Embed Newly Added Archetype Markers + Real Level-Unlocked Replacement Class Features + Class Options + Feats + Spells
    const existingItemNames = new Set((this.actor.items?.contents || []).map(i => normKey(i.name)));
    for (const a of derived.archObjs) {
      const markerName = `Archetype: ${a.name} (${effCls.name})`;
      const wasAlreadyOwned = this.existingArchetypeIdsForClass?.has(a.id) || existingItemNames.has(normKey(markerName));
      if (!wasAlreadyOwned) {
        embeddedToCreate.push({
          name: markerName,
          type: "feat",
          img: "icons/sundries/scrolls/scroll-bound-gold-brown.webp",
          system: { subType: "classFeat", description: { value: `<p><strong>Replaces:</strong> ${(a.replaces || []).join(", ") || "None"}</p><p>${a.summary || ""}</p>` } },
          flags: { [MODULE_ID]: { isArchetypeMarker: true, archetypeId: a.id, archetypeName: a.name, baseClass: effCls.name } }
        });
      }
      // Grant real mechanical archetype features unlocked at this level (or up to this level if archetype was newly added!)
      try {
        const resolved = await resolveArchetypeFeaturesForLevel(effCls.name, a, wasAlreadyOwned
          ? { exactLevel: derived.nextClassLevel, includeDocs: true }
          : { maxLevel: derived.nextClassLevel, includeDocs: true });
        for (const rf of resolved) {
          if (!rf.itemData || existingItemNames.has(normKey(rf.name))) continue;
          existingItemNames.add(normKey(rf.name));
          const copy = foundry.utils.deepClone(rf.itemData);
          delete copy._id;
          copy.flags = {
            ...(copy.flags || {}),
            [MODULE_ID]: {
              ...(copy.flags?.[MODULE_ID] || {}),
              isArchetypeFeature: true,
              archetypeId: a.id,
              archetypeName: a.name,
              baseClass: effCls.name,
              unlockLevel: rf.level
            }
          };
          embeddedToCreate.push(copy);
        }
      } catch (err) {
        console.warn(`[${MODULE_ID}] Could not resolve archetype features on level-up:`, err);
      }
    }
    for (const oId of this.plan.selectedOptionIds) {
      const o = getClassOptionById(oId);
      if (!o) continue;
      embeddedToCreate.push({
        name: `${o.group}: ${o.name} (${effCls.name})`,
        type: "feat",
        img: "icons/svg/book.svg",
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
      const meta = getSubskillMeta(sub.group);
      const ident = sub.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "custom";
      embeddedToCreate.push({
        name: `${meta.label} (${sub.name.trim()})`,
        type: "skill",
        img: "icons/tools/smithing/hammer-sledge-steel-grey.webp",
        system: {
          grouping: meta.pf1Grouping,
          identifier: ident,
          ability: meta.ability,
          rank: Math.max(0, Math.floor(Number(sub.rankNative ?? 0))),
          rt: meta.rt,
          background: meta.isBackground
        }
      });
    }

    if (embeddedToCreate.length > 0) {
      await this.actor.createEmbeddedDocuments("Item", embeddedToCreate);
    }

    // 3b. Strip any base class features PF1e v12 auto-created at this level that are replaced by active archetypes!
    if (derived.archObjs.length > 0) {
      try {
        await removeReplacedActorFeatures(this.actor, derived.archObjs, effCls.name);
      } catch (e) {
        console.warn(`[${MODULE_ID}] Level-up replaced feature cleanup failed:`, e);
      }
    }

    // 4. Increment Granular Skill Ranks (Core + Existing Subskills)
    const skillUpdates = [];
    const embeddedSkills = this.actor.itemTypes?.skill || [];
    for (const [sId, deltaNative] of Object.entries(this.plan.addedSkillRanksNative || {})) {
      const d = Math.max(0, Math.floor(Number(deltaNative || 0)));
      if (d <= 0) continue;
      const skItem = embeddedSkills.find(s => String(s.system?.identifier || "").toLowerCase() === sId.toLowerCase());
      if (skItem) {
        skillUpdates.push({ _id: skItem.id, "system.rank": Number(skItem.system?.rank || 0) + d });
      }
    }
    for (const [itemId, deltaNative] of Object.entries(this.plan.addedExistingSubskillsNative || {})) {
      const d = Math.max(0, Math.floor(Number(deltaNative || 0)));
      if (d <= 0) continue;
      const skItem = embeddedSkills.find(s => s.id === itemId);
      if (skItem) {
        skillUpdates.push({ _id: skItem.id, "system.rank": Number(skItem.system?.rank || 0) + d });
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
          <div><strong>Class:</strong> ${escHtml(effCls.name)} (Level ${derived.nextClassLevel}) · <strong>HP:</strong> +${derived.hpGainScaled} · <strong>Skills:</strong> +${derived.skillPointsSpentNative}${derived.asiActive && derived.asiSpent > 0 ? ` · <strong>ASI:</strong> ${escHtml(derived.asiSummaryText)}` : ""}</div>
          ${this.plan.addedFeats.length ? `<div><strong>New Feats:</strong> ${escHtml(this.plan.addedFeats.map(f => f.name).join(", "))}</div>` : ""}
          ${this.plan.addedPowers.length ? `<div><strong>New Spells/Powers:</strong> ${escHtml(this.plan.addedPowers.map(p => p.name).join(", "))}</div>` : ""}
        </div>
      `
    });
  }

  _onRender() {
    const root = this.element;
    if (!root) return;

    if (this._savedScrollPositions) {
      for (const [k, pos] of Object.entries(this._savedScrollPositions)) {
        if (k === "__main") {
          const el = root.querySelector("main .aeris-col-scroll");
          if (el) el.scrollTop = pos;
        } else if (k === "__rightCol") {
          const el = root.querySelector(".aeris-columns > .aeris-col-scroll");
          if (el) el.scrollTop = pos;
        } else {
          const el = root.querySelector(`[data-scroll-key="${CSS.escape(k)}"]`);
          if (el) el.scrollTop = pos;
        }
      }
    }
    bindUniversalHoverPreviews(root);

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

    // Step 1: View Mode Toggle (Progression & Gains vs Multiclass Browser)
    root.querySelector("#lu-view-multiclass-btn")?.addEventListener("click", () => {
      this.step1View = "multiclass";
      this.render();
    });
    root.querySelector("#lu-view-progression-btn")?.addEventListener("click", () => {
      this.step1View = "progression";
      if (this.plan.mode !== "advance" && this.existingClasses.length > 0) {
        const primary = [...this.existingClasses].sort((a, b) => Number(b.system?.level || 0) - Number(a.system?.level || 0))[0];
        if (primary) {
          this.plan.mode = "advance";
          this.plan.existingClassId = primary.id;
          this.plan.classDef = this._classDefFromExisting(primary);
          const det = detectActorArchetypesForClass(this.actor, primary.name, gmCfg);
          this.existingArchetypeIdsForClass = new Set(det);
          this.plan.selectedArchetypeIds = [...det];
        }
      }
      this.render();
    });

    root.querySelectorAll(".lu-advance-btn").forEach(btn => btn.addEventListener("click", () => {
      const clsItem = this.actor.items.get(btn.dataset.cid);
      if (!clsItem) return;
      this.plan.mode = "advance";
      this.step1View = "progression";
      this.plan.existingClassId = clsItem.id;
      this.plan.classDef = this._classDefFromExisting(clsItem);
      if (!this.plan.hpRolled) {
        const d1x = this._defaultHpForRule(this.plan.classDef.hd, gmCfg.hpRule);
        this.plan.hpGained1x = d1x;
        this.plan.hpGainedNative = Math.round(d1x * (this.isD200 ? 10 : 1));
      }
      // Auto-select the character's existing archetypes for this class!
      const detArchs = detectActorArchetypesForClass(this.actor, clsItem.name, gmCfg);
      this.existingArchetypeIdsForClass = new Set(detArchs);
      this.plan.selectedArchetypeIds = [...detArchs];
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
      this.existingArchetypeIdsForClass = new Set();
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
      this.existingArchetypeIdsForClass = new Set();
      this.plan.selectedArchetypeIds = [];
      this.plan.classDef = { id: foundry.utils.randomID(), pack: "", name: "Custom Class", img: "icons/svg/sword.svg", hd: 8, bab: "med", goodSaves: { fort: false, ref: true, will: true }, skillsPerLevel: 4, isCaster: false, castingAbility: "int", powerSystem: "none", classSkills: {}, isCustom: true };
      if (!this.plan.hpRolled) {
        this.plan.hpGained1x = this._defaultHpForRule(8, gmCfg.hpRule);
        this.plan.hpGainedNative = Math.round(this.plan.hpGained1x * (this.isD200 ? 10 : 1));
      }
      this.render();
    });
    if (this.plan.classDef?.isCustom) {
      root.querySelector("#lu-ccls-name")?.addEventListener("input", e => { this.plan.classDef.name = e.target.value; });
      root.querySelector("#lu-ccls-hd")?.addEventListener("change", e => {
        this.plan.classDef.hd = parseInt(e.target.value, 10) || 8;
        if (!this.plan.hpRolled) {
          this.plan.hpGained1x = this._defaultHpForRule(this.plan.classDef.hd, gmCfg.hpRule);
          this.plan.hpGainedNative = Math.round(this.plan.hpGained1x * (this.isD200 ? 10 : 1));
        }
        this.render();
      });
      root.querySelector("#lu-ccls-bab")?.addEventListener("change", e => { this.plan.classDef.bab = e.target.value; this.render(); });
      root.querySelector("#lu-ccls-skills")?.addEventListener("change", e => { this.plan.classDef.skillsPerLevel = parseInt(e.target.value, 10) || 2; this.render(); });
    }
    root.querySelectorAll(".lu-arch-cb").forEach(cb => cb.addEventListener("change", () => {
      const clsName = this.plan.classDef?.name || "";
      const archId = cb.dataset.id;
      const set = new Set(this.plan.selectedArchetypeIds);
      if (cb.checked) {
        const cand = getArchetypeById(archId);
        const existingObjs = this.plan.selectedArchetypeIds.map(id => getArchetypeById(id)).filter(Boolean);
        const conflicts = cand ? checkArchetypeConflicts([...existingObjs, cand]) : [];
        const bypassKey = `${clsName.toLowerCase()}::${archId}`;
        const isBypassed = (this.plan.gmApprovedBypasses?.archetypes || []).includes(bypassKey);
        if (conflicts.length > 0 && gmCfg.enforceArchetypeConflicts !== false && !game.user.isGM && !isBypassed) {
          cb.checked = false;
          ui.notifications.warn(`🔒 Archetype conflict on: ${conflicts.map(c => c.feature).join(", ")}. Click "📨 Ask GM" to request a one-time exception.`);
          return;
        }
        set.add(archId);
      } else {
        set.delete(archId);
      }
      this.plan.selectedArchetypeIds = Array.from(set);
      this.render();
    }));
    root.querySelectorAll(".lu-ask-gm-arch-btn").forEach(btn => btn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const clsName = this.plan.classDef?.name || "";
      const archId = btn.dataset.id;
      const archName = btn.dataset.name;
      btn.disabled = true;
      btn.textContent = "⏳ Waiting...";
      const res = await requestGmPermissionBypass({
        kind: "archetype",
        itemKey: `${clsName.toLowerCase()}::${archId}`,
        itemName: `${archName} (${clsName})`,
        reason: btn.dataset.reason || "Archetype feature conflict",
        details: `Level-Up for ${this.actor.name} (Lvl ${this.newTotalLevel})`
      });
      if (res.approved) {
        this.plan.gmApprovedBypasses = this.plan.gmApprovedBypasses || { archetypes: [], feats: [] };
        const k = `${clsName.toLowerCase()}::${archId}`;
        if (!this.plan.gmApprovedBypasses.archetypes.includes(k)) this.plan.gmApprovedBypasses.archetypes.push(k);
        if (!this.plan.selectedArchetypeIds.includes(archId)) this.plan.selectedArchetypeIds.push(archId);
        ui.notifications.info(res.message || `✅ GM approved "${archName}"!`);
      } else {
        ui.notifications.warn(res.message || `🚫 GM declined "${archName}".`);
      }
      this.render();
    }));
    root.querySelectorAll(".lu-opt-cb").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(this.plan.selectedOptionIds);
      if (cb.checked) set.add(cb.dataset.id); else set.delete(cb.dataset.id);
      this.plan.selectedOptionIds = Array.from(set);
      this.render();
    }));

    // Step 2 (True Granular 1d80/1d100/1d120 HP Rolls + XP Gate + Strict Anti-Reroll Lock + Split ASI!)
    root.querySelector("#lu-hp-raw")?.addEventListener("change", e => {
      if (!game.user.isGM && gmCfg.hpRule === "rolled") return;
      const scale = this.isD200 ? 10 : 1;
      const maxDie = Number(this.plan.classDef?.hd || 8) * scale;
      const raw = Math.max(1, Math.min(maxDie, parseInt(e.target.value, 10) || scale));
      this.plan.hpGainedNative = raw;
      this.plan.hpGained1x = raw / scale;
      this.render();
    });
    root.querySelector("#lu-roll-hp-btn")?.addEventListener("click", async () => {
      const snap = this._getActorSnapshot();
      const dCheck = this._computeLevelDerived(gmCfg, snap);
      const maxHpRerolls = Math.max(0, Number(gmCfg.maxLevelUpHpRerolls ?? 0));
      if (dCheck.xpBlockedForUser) {
        ui.notifications.warn("🔒 Insufficient XP to roll Level-Up HP.");
        return;
      }
      if (this.plan.hpRolled && this.plan.hpRerollsUsed >= maxHpRerolls && !game.user.isGM) {
        ui.notifications.warn(`🔒 Level ${this.newTotalLevel} HP roll is locked (${this.plan.hpRerollsUsed}/${maxHpRerolls} rerolls used).`);
        return;
      }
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
      if (!game.user.isGM && gmCfg.hpRule === "rolled") return;
      const scale = this.isD200 ? 10 : 1;
      const hd = Number(this.plan.classDef?.hd || 8);
      this.plan.hpGained1x = hd;
      this.plan.hpGainedNative = hd * scale;
      this.render();
    });
    root.querySelector("#lu-fcb-sel")?.addEventListener("change", e => { this.plan.favoredBonus = e.target.value; this.render(); });
    root.querySelector("#lu-extra-asi-cb")?.addEventListener("change", e => {
      this.plan.grantExtraAsi = e.target.checked;
      this.render();
    });
    root.querySelectorAll(".lu-asi-step").forEach(btn => btn.addEventListener("click", () => {
      const ab = btn.dataset.ab;
      const delta = parseInt(btn.dataset.delta, 10) || 0;
      const scale = this.isD200 ? 10 : 1;
      this.plan.asiSplit = this.plan.asiSplit || { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
      const spent = ABILITIES.reduce((a, x) => a + Math.max(0, Number(this.plan.asiSplit[x.key] || 0)), 0);
      const curVal = Math.max(0, Number(this.plan.asiSplit[ab] || 0));
      const rem = scale - spent;
      const applied = delta > 0 ? Math.min(delta, rem) : Math.max(delta, -curVal);
      this.plan.asiSplit[ab] = curVal + applied;
      this.render();
    }));

    // Step 3 (Granular ±1 and ±10 Skill Ranks + Two-Bucket Background Skills!)
    root.querySelectorAll(".lu-sk-filter-btn").forEach(btn => btn.addEventListener("click", () => {
      this.skillFilter = btn.dataset.filter || "all";
      this.render();
    }));
    root.querySelectorAll(".lu-sk-step").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const delta = parseInt(btn.dataset.delta, 10) || 0;
      const snap = this._getActorSnapshot();
      const dCur = this._computeLevelDerived(gmCfg, snap);
      const maxNat = this.newTotalLevel * snap.scale;
      const curNat = snap.currentRanksNative[id] || 0;
      const addNat = Math.max(0, Math.floor(Number(this.plan.addedSkillRanksNative[id] || 0)));
      const remNat = getRemainingForSkill(dCur.skillPools, isBackgroundSkill(id));
      const applied = delta > 0 ? Math.min(delta, maxNat - (curNat + addNat), Math.max(0, remNat)) : Math.max(delta, -addNat);
      this.plan.addedSkillRanksNative[id] = Math.max(0, addNat + applied);
      this.render();
    }));
    root.querySelectorAll(".lu-exsub-step").forEach(btn => btn.addEventListener("click", () => {
      const itemId = btn.dataset.itemid;
      const delta = parseInt(btn.dataset.delta, 10) || 0;
      const snap = this._getActorSnapshot();
      const ex = (snap.existingSubskills || []).find(s => s.itemId === itemId);
      if (!ex) return;
      const dCur = this._computeLevelDerived(gmCfg, snap);
      const maxNat = this.newTotalLevel * snap.scale;
      const addNat = Math.max(0, Math.floor(Number(this.plan.addedExistingSubskillsNative[itemId] || 0)));
      const remNat = getRemainingForSkill(dCur.skillPools, ex.isBackground);
      const applied = delta > 0 ? Math.min(delta, maxNat - (ex.currentRankNative + addNat), Math.max(0, remNat)) : Math.max(delta, -addNat);
      this.plan.addedExistingSubskillsNative[itemId] = Math.max(0, addNat + applied);
      this.render();
    }));
    root.querySelector("#lu-add-sub-btn")?.addEventListener("click", () => {
      const grp = root.querySelector("#lu-new-sub-grp")?.value || "craft";
      const nm = root.querySelector("#lu-new-sub-name")?.value?.trim();
      if (!nm) return ui.notifications.warn("Enter a Craft / Profession / Perform specialty name.");
      const snap = this._getActorSnapshot();
      const dCur = this._computeLevelDerived(gmCfg, snap);
      const remNat = getRemainingForSkill(dCur.skillPools, isBackgroundSkill(grp));
      this.plan.newSubskills.push({ group: grp, name: nm, rankNative: Math.min(snap.scale, remNat) });
      this.render();
    });
    root.querySelectorAll(".lu-sub-step").forEach(b => b.addEventListener("click", () => {
      const s = this.plan.newSubskills[Number(b.dataset.idx)];
      if (!s) return;
      const delta = parseInt(b.dataset.delta, 10) || 0;
      const snap = this._getActorSnapshot();
      const dCur = this._computeLevelDerived(gmCfg, snap);
      const maxNat = this.newTotalLevel * snap.scale;
      const curNat = Math.max(0, Math.floor(Number(s.rankNative ?? 0)));
      const remNat = getRemainingForSkill(dCur.skillPools, isBackgroundSkill(s.group || "craft"));
      const applied = delta > 0 ? Math.min(delta, maxNat - curNat, Math.max(0, remNat)) : Math.max(delta, -curNat);
      s.rankNative = Math.max(0, curNat + applied);
      this.render();
    }));
    root.querySelectorAll(".lu-sub-del").forEach(b => b.addEventListener("click", () => { this.plan.newSubskills.splice(Number(b.dataset.idx), 1); this.render(); }));

    // Step 4 (Feat Prereqs + Ask GM Permission!)
    root.querySelector("#lu-feat-search")?.addEventListener("input", e => { this.featSearch = e.target.value; this.render(); });
    root.querySelector("#lu-feat-src")?.addEventListener("change", e => { this.featSourceFilter = e.target.value; this.render(); });
    root.querySelectorAll(".lu-add-feat-row").forEach(row => row.addEventListener("click", () => {
      if (row.dataset.blocked === "1") return;
      if (this.plan.addedFeats.some(f => f.id === row.dataset.id || normKey(f.name) === normKey(row.dataset.name))) return;
      this.plan.addedFeats.push({ id: row.dataset.id, pack: row.dataset.pack, name: row.dataset.name, img: row.dataset.img, _isPackEntry: row.dataset.packentry === "1", isCustom: false });
      this.render();
    }));
    root.querySelectorAll(".lu-ask-gm-feat-btn").forEach(btn => btn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const featName = btn.dataset.name;
      btn.disabled = true;
      btn.textContent = "⏳ Waiting...";
      const res = await requestGmPermissionBypass({
        kind: "feat",
        itemKey: normKey(featName),
        itemName: featName,
        reason: btn.dataset.reason || "Unmet feat prerequisite",
        details: `Level-Up for ${this.actor.name} (Lvl ${this.newTotalLevel})`
      });
      if (res.approved) {
        this.plan.gmApprovedBypasses = this.plan.gmApprovedBypasses || { archetypes: [], feats: [] };
        const k = normKey(featName);
        if (!this.plan.gmApprovedBypasses.feats.includes(k)) this.plan.gmApprovedBypasses.feats.push(k);
        if (!this.plan.addedFeats.some(f => f.id === btn.dataset.id || normKey(f.name) === k)) {
          this.plan.addedFeats.push({ id: btn.dataset.id, pack: btn.dataset.pack, name: featName, img: btn.dataset.img, _isPackEntry: btn.dataset.packentry === "1", isCustom: false });
        }
        ui.notifications.info(res.message || `✅ GM approved "${featName}"!`);
      } else {
        ui.notifications.warn(res.message || `🚫 GM declined "${featName}".`);
      }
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
