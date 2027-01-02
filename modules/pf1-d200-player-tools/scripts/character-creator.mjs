/**
 * @file scripts/character-creator.mjs
 * Full-Screen D200 & Classic PF1e Character Creator (Foundry v14.371 + PF1e v12+)
 * Includes GM Permission-Bypass Socket Relay, Offline Draft/Submission Queue,
 * Per-Level Class/Multiclass Progression, 6 Stat Gen Methods, Compendium + Custom
 * Race/Class/Feat/Spell Builders, Skills, GM Rules Control Center, and Custom
 * Multi-Slide "Welcome to the World" Presentation.
 */

import {
  CompendiumCache,
  MAGIC_GEAR_PRESETS,
  SettingsHelpKit,
  computeGearItemPriceGp,
  openGmHomebrewImporter,
  stripReplacedClassAssociations,
  removeReplacedActorFeatures,
  resolveArchetypeFeaturesForLevel
} from "./core-bridge.mjs";
import { CREATOR_SETTING_DOCS } from "./creator-setting-docs.mjs";
export { CREATOR_SETTING_DOCS };
import {
  getBackgroundSkillsStatus,
  isBackgroundSkill,
  getSubskillMeta,
  computeSkillPoolState,
  getRemainingForSkill
} from "./background-skills.mjs";
import { getAlternateFavoredClassOptions } from "./favored-class-bonuses.mjs";
import { PAIZO_TRAITS_LIBRARY } from "./packs/pack-paizo-traits.mjs";
import {
  QUIRK_CATEGORIES,
  GRANULAR_CHARACTER_QUIRKS,
  drawRandomQuirks,
  buildQuirkEmbeddedItem
} from "./character-quirks.mjs";
import {
  ALL_BUILTIN_PACKS,
  POWER_SYSTEM_META,
  isExternalPackEnabled,
  getPackSummaries,
  getExternalCompendiumPackSummaries,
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

export const MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2, DialogV2 } = foundry.applications.api;

export const DEFAULT_CREATOR_GM_CONFIG = {
  enabled: true,
  autoOpenForNewPlayers: true,
  defaultD200Mode: true,
  allowPlayerModeToggle: true,
  minStartingLevel: 1,
  maxStartingLevel: 1,
  allowMulticlassing: true,
  allowCustomRace: true,
  allowCustomClass: true,
  allowCustomFeats: true,
  allow3ppFavoredClass: true,
  enforceArchetypeConflicts: true,
  enforceFeatPrereqs: true,
  allowGranularPointBuy: true,
  // Modular Expansion Content Packs (d20PFSRD 1PP + Library of Metzofitz 3PP + External Compendiums)
  enabledPacks: {},
  enabledExternalPacks: {},
  // Race category & individual restrictions
  allowCoreRaces: true,
  allowFeaturedRaces: true,
  allowUncommonRaces: true,
  disabledRaces: [],
  // Class category, caster type & individual restrictions
  allowCoreClasses: true,
  allowBaseClasses: true,
  allowHybridClasses: true,
  allowOccultClasses: true,
  allowUnchainedClasses: true,
  allowPrestigeClasses: true,
  allowNpcClasses: true,
  allow3ppClasses: true,
  allowSpellcasters: true,
  allowArcaneCasters: true,
  allowDivineCasters: true,
  allowPsychicCasters: true,
  disabledClasses: [],
  // Feat category & individual ban restrictions
  allowCombatFeats: true,
  allowMetamagicFeats: true,
  allowItemCreationFeats: true,
  allowTeamworkFeats: true,
  bannedFeatsCsv: "",
  // Allowed ability score generation methods
  allowPointBuy: true,
  allow4d6Drop: true,
  allow3d6: false,
  allow2d6Plus6: true,
  allowStandardArray: true,
  allowCustomRollFormula: false,
  customRollFormula: "4d6r1kh3",
  allowManualStats: false,
  defaultStatMethod: "point_buy",
  pointBuyBudget: 20,
  pointBuyMin: 7,
  pointBuyMax: 18,
  maxStatRerolls: 2,
  rerollOnlyIfLow: false,
  rerollMinHighestStat: 14,
  standardArrayCsv: "15, 14, 13, 12, 10, 8",
  // Progression & Optional PF1e Rules
  hpRule: "max", // "max" | "half_plus_one" | "average" | "rolled"
  requireXpToLevelUp: true,
  maxLevelUpHpRerolls: 0,
  enableBackgroundSkills: false,
  extraStartingFeats: 0,
  startingTraitsCount: 2,
  // Granular D200 Character Quirks / Natural Aptitudes (GM-Toggleable, Non-Roguelike)
  enableCharacterQuirks: true,
  quirkMode: "pick", // "pick" | "draft3" | "random"
  maxCharacterQuirks: 1,
  startingGoldOverride: 0, // 0 = auto PF1e WBL
  additionalStartingGold: 0, // Bonus GP added on top of WBL or Override
  allowedAlignments: ["lg", "ng", "cg", "ln", "n", "cn", "le", "ne", "ce"],
  // Welcome to the World Presentation
  enableWelcomeScreen: true,
  welcomeTitle: "Welcome to the Realm",
  welcomeSubtitle: "Your journey begins now, adventurer.",
  welcomeBannerImg: "",
  welcomeSlides: [
    {
      title: "A New Legend Awakens",
      img: "",
      body: "<p>Your character has been forged and bound to the world. Check your inventory, review your skills and abilities, and prepare for adventure!</p>"
    }
  ]
};

export function getCreatorGmConfig() {
  try {
    const saved = game.settings.get(MODULE_ID, "characterCreatorConfig") || {};
    return {
      ...DEFAULT_CREATOR_GM_CONFIG,
      ...saved,
      disabledRaces: Array.isArray(saved.disabledRaces)
        ? saved.disabledRaces.map(x => String(x || "").toLowerCase().trim()).filter(Boolean)
        : [],
      disabledClasses: Array.isArray(saved.disabledClasses)
        ? saved.disabledClasses.map(x => String(x || "").toLowerCase().trim()).filter(Boolean)
        : [],
      enabledPacks: (saved.enabledPacks && typeof saved.enabledPacks === "object")
        ? { ...saved.enabledPacks }
        : {},
      enabledExternalPacks: (saved.enabledExternalPacks && typeof saved.enabledExternalPacks === "object")
        ? { ...saved.enabledExternalPacks }
        : {},
      allowedAlignments: Array.isArray(saved.allowedAlignments) && saved.allowedAlignments.length
        ? saved.allowedAlignments
        : [...DEFAULT_CREATOR_GM_CONFIG.allowedAlignments],
      welcomeSlides: Array.isArray(saved.welcomeSlides) && saved.welcomeSlides.length
        ? saved.welcomeSlides
        : foundry.utils.deepClone(DEFAULT_CREATOR_GM_CONFIG.welcomeSlides)
    };
  } catch (e) {
    return foundry.utils.deepClone(DEFAULT_CREATOR_GM_CONFIG);
  }
}

const ABILITIES = [
  { key: "str", label: "Strength" },
  { key: "dex", label: "Dexterity" },
  { key: "con", label: "Constitution" },
  { key: "int", label: "Intelligence" },
  { key: "wis", label: "Wisdom" },
  { key: "cha", label: "Charisma" }
];

const ALIGNMENTS = [
  { key: "lg", label: "Lawful Good" },
  { key: "ng", label: "Neutral Good" },
  { key: "cg", label: "Chaotic Good" },
  { key: "ln", label: "Lawful Neutral" },
  { key: "n", label: "True Neutral" },
  { key: "cn", label: "Chaotic Neutral" },
  { key: "le", label: "Lawful Evil" },
  { key: "ne", label: "Neutral Evil" },
  { key: "ce", label: "Chaotic Evil" }
];

const POINT_BUY_COSTS = {
  7: -4, 8: -2, 9: -1, 10: 0, 11: 1, 12: 2, 13: 3, 14: 5, 15: 7, 16: 10, 17: 13, 18: 17
};

/**
 * Granular D200 Point Buy cost calculator (interpolates linearly between 10-point tiers in D200 mode,
 * e.g., 140 -> 50 pts, 145 -> 60 pts, 150 -> 70 pts; in 1x mode returns classic POINT_BUY_COSTS).
 */
export function getPointBuyCostNative(scoreNative, isD200 = true) {
  const n = Number(scoreNative);
  if (!isD200) return POINT_BUY_COSTS[Math.round(n)] ?? 0;
  const clamped = Math.max(70, Math.min(180, Math.round(n)));
  const lowTier = Math.floor(clamped / 10);
  const highTier = Math.min(18, Math.ceil(clamped / 10));
  const cLow = (POINT_BUY_COSTS[lowTier] ?? 0) * 10;
  const cHigh = (POINT_BUY_COSTS[highTier] ?? 0) * 10;
  if (lowTier === highTier) return cLow;
  const frac = (clamped - lowTier * 10) / 10;
  return Math.round(cLow + frac * (cHigh - cLow));
}

/**
 * Built-in prerequisite lookup for iconic PF1e Core/APG/UC/UM feats so prerequisite enforcement
 * works instantaneously even when lightweight Foundry compendium index entries omit `system.prereqs`.
 */
const CORE_FEAT_PREREQS = {
  "power attack": "Str 13, BAB +1",
  "cleave": "Str 13, Power Attack, BAB +1",
  "great cleave": "Str 13, Power Attack, Cleave, BAB +4",
  "cleaving finish": "Str 13, Power Attack, Cleave",
  "improved bull rush": "Str 13, Power Attack, BAB +1",
  "greater bull rush": "Str 13, Power Attack, Improved Bull Rush, BAB +6",
  "improved overrun": "Str 13, Power Attack, BAB +1",
  "improved sunder": "Str 13, Power Attack, BAB +1",
  "greater sunder": "Str 13, Power Attack, Improved Sunder, BAB +6",
  "furious focus": "Str 13, Power Attack, BAB +1",
  "cornugon smash": "Power Attack, Intimidate 6 ranks",
  "dazzling display": "Weapon Focus",
  "shatter defenses": "Weapon Focus, Dazzling Display, BAB +6",
  "dodge": "Dex 13",
  "mobility": "Dex 13, Dodge",
  "spring attack": "Dex 13, Dodge, Mobility, BAB +4",
  "whirlwind attack": "Dex 13, Int 13, Combat Expertise, Dodge, Mobility, Spring Attack, BAB +4",
  "wind stance": "Dex 15, Dodge, BAB +6",
  "lightning stance": "Dex 17, Dodge, Wind Stance, BAB +11",
  "combat expertise": "Int 13",
  "improved disarm": "Int 13, Combat Expertise",
  "greater disarm": "Int 13, Combat Expertise, Improved Disarm, BAB +6",
  "improved feint": "Int 13, Combat Expertise",
  "greater feint": "Int 13, Combat Expertise, Improved Feint, BAB +6",
  "improved trip": "Int 13, Combat Expertise",
  "greater trip": "Int 13, Combat Expertise, Improved Trip, BAB +6",
  "improved reposition": "Int 13, Combat Expertise",
  "improved steal": "Int 13, Combat Expertise",
  "improved dirty trick": "Int 13, Combat Expertise",
  "two-weapon fighting": "Dex 15",
  "improved two-weapon fighting": "Dex 17, Two-Weapon Fighting, BAB +6",
  "greater two-weapon fighting": "Dex 19, Two-Weapon Fighting, Improved Two-Weapon Fighting, BAB +11",
  "two-weapon defense": "Dex 15, Two-Weapon Fighting",
  "two-weapon rend": "Dex 17, Double Slice, Two-Weapon Fighting, Improved Two-Weapon Fighting, BAB +11",
  "double slice": "Dex 15, Two-Weapon Fighting",
  "precise shot": "Point-Blank Shot",
  "improved precise shot": "Dex 19, Point-Blank Shot, Precise Shot, BAB +11",
  "rapid shot": "Dex 13, Point-Blank Shot",
  "manyshot": "Dex 17, Point-Blank Shot, Rapid Shot, BAB +6",
  "clustered shots": "Point-Blank Shot, Precise Shot, BAB +6",
  "far shot": "Point-Blank Shot",
  "shot on the run": "Dex 13, Dodge, Mobility, Point-Blank Shot, BAB +4",
  "snap shot": "Dex 13, Point-Blank Shot, Rapid Shot, Weapon Focus, BAB +6",
  "deadly aim": "Dex 13, BAB +1",
  "piranha strike": "Weapon Finesse, BAB +1",
  "fencing grace": "Dex 13, Weapon Finesse, Weapon Focus",
  "slashing grace": "Dex 13, Weapon Finesse, Weapon Focus",
  "weapon focus": "BAB +1",
  "weapon specialization": "Weapon Focus, Fighter level 4",
  "greater weapon focus": "Weapon Focus, Fighter level 8",
  "greater weapon specialization": "Weapon Focus, Greater Weapon Focus, Weapon Specialization, Fighter level 12",
  "vital strike": "BAB +6",
  "improved vital strike": "Vital Strike, BAB +11",
  "greater vital strike": "Vital Strike, Improved Vital Strike, BAB +16",
  "improved critical": "BAB +8",
  "critical focus": "BAB +9",
  "bleeding critical": "Critical Focus, BAB +11",
  "staggering critical": "Critical Focus, BAB +13",
  "stunning critical": "Critical Focus, Staggering Critical, BAB +17",
  "critical mastery": "Critical Focus, Fighter level 14",
  "lunge": "BAB +6",
  "step up and strike": "Dex 13, Step Up, Following Step, BAB +6",
  "following step": "Dex 13, Step Up",
  "mounted archery": "Ride 1 rank, Mounted Combat",
  "ride-by attack": "Ride 1 rank, Mounted Combat",
  "spirited charge": "Ride 1 rank, Mounted Combat, Ride-By Attack",
  "trample": "Ride 1 rank, Mounted Combat",
  "mounted combat": "Ride 1 rank",
  "greater spell focus": "Spell Focus",
  "greater spell penetration": "Spell Penetration",
  "augmented summoning": "Spell Focus",
  "augment summoning": "Spell Focus",
  "leadership": "Character level 7",
  "brew potion": "Caster level 3",
  "craft wondrous item": "Caster level 3",
  "craft magic arms and armor": "Caster level 5",
  "craft wand": "Caster level 5",
  "forge ring": "Caster level 7",
  "craft rod": "Caster level 9",
  "craft staff": "Caster level 11",
  "craft construct": "Craft Magic Arms and Armor, Craft Wondrous Item, Caster level 5",
  "natural spell": "Wis 13, Druid level 4",
  "improved initiative": "",
  "toughness": "",
  "weapon finesse": "",
  "point-blank shot": "",
  "combat reflexes": "",
  "iron will": "",
  "lightning reflexes": "",
  "great fortitude": "",
  "skill focus": ""
};

/**
 * Evaluates PF1e / D200 feat prerequisites against a character draft/actor context.
 * Returns `{ eligible: boolean, prereqText: string, unmet: string[] }`.
 */
export function evaluateFeatPrerequisites(feat, ctx = {}) {
  const isD200 = ctx.isD200 !== false;
  const scale = isD200 ? 10 : 1;
  const nameKey = String(feat?.name || "").toLowerCase().replace(/\([^)]*\)/g, "").trim();
  const rawPrereq = String(feat?.prereqs || feat?.system?.prereqs || CORE_FEAT_PREREQS[nameKey] || "").trim();
  if (!rawPrereq || /^none$/i.test(rawPrereq) || feat?.isTrait) {
    return { eligible: true, prereqText: rawPrereq, unmet: [] };
  }

  const abilitiesNative = ctx.abilitiesNative || {};
  const babNative = Number(ctx.babNative ?? 0);
  const totalLevel = Number(ctx.totalLevel ?? 1);
  const classLevels = ctx.classLevels || {}; // { fighter: 4, wizard: 2 }
  const maxCasterLevel = Number(ctx.maxCasterLevel ?? 0);
  const ownedFeats = new Set((ctx.ownedFeats || []).map(n => String(n || "").toLowerCase().replace(/\([^)]*\)/g, "").trim()));
  const skillRanksNative = ctx.skillRanksNative || {}; // { rid: 10, int: 60 }

  const unmet = [];
  const clauses = rawPrereq.split(/[,;]+/).map(s => s.trim()).filter(Boolean);
  const abMap = { str: "STR", dex: "DEX", con: "CON", int: "INT", wis: "WIS", cha: "CHA" };
  const skillNameToId = {
    acrobatics: "acr", appraise: "apr", bluff: "blf", climb: "clm", diplomacy: "dip",
    "disable device": "dev", disguise: "dis", "escape artist": "esc", fly: "fly",
    "handle animal": "han", heal: "hea", intimidate: "int", linguistics: "lin",
    perception: "per", ride: "rid", "sense motive": "sen", "sleight of hand": "slt",
    spellcraft: "spl", stealth: "ste", survival: "sur", swim: "swm", "use magic device": "umd"
  };

  for (const clause of clauses) {
    // 1. Ability score prereq (e.g., "Str 13", "Dex 15")
    const abM = clause.match(/^(str|dex|con|int|wis|cha)\s+(\d+)$/i);
    if (abM) {
      const k = abM[1].toLowerCase();
      const req1x = Number(abM[2]);
      const reqNat = req1x * scale;
      const curNat = Number(abilitiesNative[k] ?? (10 * scale));
      if (curNat < reqNat) unmet.push(`${abMap[k]} ${reqNat} (have ${Math.round(curNat)})`);
      continue;
    }

    // 2. BAB prereq (e.g., "BAB +1", "Base Attack Bonus +6")
    const babM = clause.match(/^(?:bab|base attack bonus)\s*\+?(\d+)$/i);
    if (babM) {
      const reqNat = Number(babM[1]) * scale;
      if (babNative < reqNat) unmet.push(`BAB +${reqNat} (have +${babNative})`);
      continue;
    }

    // 3. Caster Level prereq (e.g., "Caster level 3")
    const clM = clause.match(/^caster level\s+(\d+)$/i);
    if (clM) {
      const reqCl = Number(clM[1]);
      if (maxCasterLevel < reqCl) unmet.push(`Caster Level ${reqCl} (have CL ${maxCasterLevel})`);
      continue;
    }

    // 4. Character Level prereq (e.g., "Character level 7")
    const chLvlM = clause.match(/^character level\s+(\d+)$/i);
    if (chLvlM) {
      const reqLv = Number(chLvlM[1]);
      if (totalLevel < reqLv) unmet.push(`Character Level ${reqLv} (have Lvl ${totalLevel})`);
      continue;
    }

    // 5. Class Level prereq (e.g., "Fighter level 4")
    const clsLvlM = clause.match(/^([a-z][a-z\s-]+?)\s+level\s+(\d+)$/i);
    if (clsLvlM) {
      const clsLow = clsLvlM[1].trim().toLowerCase();
      const reqLv = Number(clsLvlM[2]);
      const haveLv = Object.entries(classLevels).reduce((acc, [k, v]) => k.toLowerCase().includes(clsLow) ? acc + Number(v || 0) : acc, 0);
      if (haveLv < reqLv) unmet.push(`${clsLvlM[1].trim()} Level ${reqLv} (have ${haveLv})`);
      continue;
    }

    // 6. Skill Ranks prereq (e.g., "Ride 1 rank", "Intimidate 6 ranks")
    const skM = clause.match(/^([a-z\s()]+?)\s+(\d+)\s+ranks?$/i);
    if (skM) {
      const skLow = skM[1].trim().toLowerCase();
      const reqNat = Number(skM[2]) * scale;
      const skId = skillNameToId[skLow];
      if (skId) {
        const haveNat = Number(skillRanksNative[skId] || 0);
        if (haveNat < reqNat) unmet.push(`${skM[1].trim()} ${reqNat} ranks (have ${haveNat})`);
      }
      continue;
    }

    // 7. Required Feat name check (only for clean feat-like clauses, ignoring vague prose like "ability to cast..." or "proficient with...")
    if (!/\b(ability|proficient|proficiency|feature|class|racial|size|alignment|worship|patron|domain|bloodline|or\b)/i.test(clause) && clause.length <= 42) {
      const reqNorm = clause.toLowerCase().replace(/\([^)]*\)/g, "").trim();
      if (reqNorm && !ownedFeats.has(reqNorm)) {
        unmet.push(`Feat: ${clause}`);
      }
    }
  }

  return { eligible: unmet.length === 0, prereqText: rawPrereq, unmet };
}

// ── Universal Floating Hover Preview Controller (Cached Compendium + Inline Summaries) ──
const _HOVER_DOC_CACHE = new Map();
let _hoverEl = null;

function ensureHoverPreviewElement() {
  if (typeof document === "undefined") return null;
  if (_hoverEl && document.body.contains(_hoverEl)) return _hoverEl;
  _hoverEl = document.getElementById("aeris-hover-preview");
  if (!_hoverEl) {
    _hoverEl = document.createElement("div");
    _hoverEl.id = "aeris-hover-preview";
    _hoverEl.style.display = "none";
    document.body.appendChild(_hoverEl);
  }
  return _hoverEl;
}

export function hideUniversalHoverPreview() {
  if (_hoverEl) _hoverEl.style.display = "none";
}

function positionHoverPreview(el, ev) {
  if (!el || !ev) return;
  const pad = 16;
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  const rect = el.getBoundingClientRect();
  const w = Math.max(280, rect.width || 360);
  const h = Math.max(80, rect.height || 160);
  let left = ev.clientX + pad;
  let top = ev.clientY + pad;
  if (left + w > vw - 12) left = Math.max(12, ev.clientX - w - pad);
  if (top + h > vh - 12) top = Math.max(12, ev.clientY - h - pad);
  el.style.left = `${Math.round(left)}px`;
  el.style.top = `${Math.round(top)}px`;
}

/**
 * Binds delegated universal hover previews onto any ApplicationV2 root element.
 * Any descendant with `data-preview-title` will show a rich floating popover on hover,
 * lazily fetching and caching Compendium descriptions when `data-preview-pack` + `data-preview-id` are present.
 */
export function bindUniversalHoverPreviews(root) {
  if (!root || root._aerisHoverBound) return;
  root._aerisHoverBound = true;
  let activeTarget = null;
  let reqToken = 0;

  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  const renderCard = (title, meta, bodyHtml, isRawHtml = false) => {
    const el = ensureHoverPreviewElement();
    if (!el) return null;
    el.innerHTML = `
      <div class="aeris-hp-title">${esc(title)}</div>
      ${meta ? `<div class="aeris-hp-meta">${esc(meta)}</div>` : ""}
      <div class="aeris-hp-body">${isRawHtml ? bodyHtml : esc(bodyHtml || "Hover details loading...")}</div>
    `;
    el.style.display = "block";
    return el;
  };

  root.addEventListener("mouseover", async (ev) => {
    const target = ev.target?.closest?.("[data-preview-title]");
    if (!target || !root.contains(target)) return;
    if (target === activeTarget) return;
    activeTarget = target;
    const myToken = ++reqToken;

    const title = target.dataset.previewTitle || "";
    const meta = target.dataset.previewMeta || "";
    const body = target.dataset.previewBody || "";
    const pack = target.dataset.previewPack || "";
    const id = target.dataset.previewId || "";

    const el = renderCard(title, meta, body || (pack && id ? "Loading full PF1e description..." : ""), false);
    positionHoverPreview(el, ev);

    if (pack && id && !String(pack).startsWith("pack:") && !body) {
      const cacheKey = `${pack}:${id}`;
      let html = _HOVER_DOC_CACHE.get(cacheKey);
      if (html === undefined) {
        try {
          const doc = await CompendiumCache.getDocument(pack, id);
          const raw = String(doc?.system?.description?.value || "").replace(/<script[\s\S]*?<\/script>/gi, "");
          const plain = raw.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
          html = plain ? plain.slice(0, 620) + (plain.length > 620 ? "…" : "") : "Official PF1e Compendium entry.";
          _HOVER_DOC_CACHE.set(cacheKey, html);
        } catch (e) {
          html = "Compendium entry details unavailable.";
        }
      }
      if (myToken === reqToken && activeTarget === target) {
        const el2 = renderCard(title, meta, html, false);
        positionHoverPreview(el2, ev);
      }
    }
  });

  root.addEventListener("mousemove", (ev) => {
    if (!activeTarget) return;
    const el = ensureHoverPreviewElement();
    if (el && el.style.display !== "none") positionHoverPreview(el, ev);
  });

  root.addEventListener("mouseout", (ev) => {
    if (!activeTarget) return;
    const rel = ev.relatedTarget;
    if (rel && activeTarget.contains(rel)) return;
    const next = rel?.closest?.("[data-preview-title]");
    if (next === activeTarget) return;
    activeTarget = null;
    hideUniversalHoverPreview();
  });

  root.addEventListener("mouseleave", () => {
    activeTarget = null;
    hideUniversalHoverPreview();
  });
}

// ── Live "📨 Ask GM Permission" Socket Bypass Registry ──
const _pendingGmBypassResolvers = new Map();

/**
 * Sends a real-time socket permission request to the active GM for a one-time exception
 * (e.g. stacking conflicting archetypes or bypassing an unmet feat prerequisite).
 * Returns `Promise<{ approved: boolean, message?: string }>`.
 */
export function requestGmPermissionBypass({ kind = "feat", itemKey = "", itemName = "", reason = "", details = "" } = {}) {
  if (game.user?.isGM) return Promise.resolve({ approved: true, message: "GM auto-approved." });
  const onlineGm = game.users?.find(u => u.active && u.isGM);
  if (!onlineGm || !game.socket) {
    ui.notifications?.warn("No active GM is currently online to approve a one-time bypass.");
    return Promise.resolve({ approved: false, message: "No active GM online." });
  }
  const requestId = foundry.utils.randomID(10);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      _pendingGmBypassResolvers.delete(requestId);
      resolve({ approved: false, message: "GM permission request timed out (90s)." });
    }, 90000);
    _pendingGmBypassResolvers.set(requestId, (result) => {
      clearTimeout(timer);
      resolve(result);
    });
    game.socket.emit(`module.${MODULE_ID}`, {
      action: "requestGmBypass",
      requestId,
      userId: game.user.id,
      userName: game.user.name,
      kind,
      itemKey,
      itemName,
      reason,
      details
    });
    ui.notifications?.info(`📨 Sent one-time permission request to GM for "${itemName}"...`);
  });
}

const WBL_BY_LEVEL = {
  1: 150, 2: 1000, 3: 3000, 4: 6000, 5: 10500,
  6: 16000, 7: 23500, 8: 33000, 9: 46000, 10: 62000,
  11: 82000, 12: 108000, 13: 140000, 14: 185000, 15: 240000,
  16: 315000, 17: 410000, 18: 530000, 19: 685000, 20: 880000
};

const CORE_SKILLS = [
  { id: "acr", name: "Acrobatics", ability: "dex", rt: false },
  { id: "apr", name: "Appraise", ability: "int", rt: false },
  { id: "blf", name: "Bluff", ability: "cha", rt: false },
  { id: "clm", name: "Climb", ability: "str", rt: false },
  { id: "dip", name: "Diplomacy", ability: "cha", rt: false },
  { id: "dev", name: "Disable Device", ability: "dex", rt: true },
  { id: "dis", name: "Disguise", ability: "cha", rt: false },
  { id: "esc", name: "Escape Artist", ability: "dex", rt: false },
  { id: "fly", name: "Fly", ability: "dex", rt: false },
  { id: "han", name: "Handle Animal", ability: "cha", rt: true },
  { id: "hea", name: "Heal", ability: "wis", rt: false },
  { id: "int", name: "Intimidate", ability: "cha", rt: false },
  { id: "kar", name: "Knowledge (Arcana)", ability: "int", rt: true },
  { id: "kdu", name: "Knowledge (Dungeoneering)", ability: "int", rt: true },
  { id: "ken", name: "Knowledge (Engineering)", ability: "int", rt: true },
  { id: "kge", name: "Knowledge (Geography)", ability: "int", rt: true },
  { id: "khi", name: "Knowledge (History)", ability: "int", rt: true },
  { id: "klo", name: "Knowledge (Local)", ability: "int", rt: true },
  { id: "kna", name: "Knowledge (Nature)", ability: "int", rt: true },
  { id: "kno", name: "Knowledge (Nobility)", ability: "int", rt: true },
  { id: "kpl", name: "Knowledge (Planes)", ability: "int", rt: true },
  { id: "kre", name: "Knowledge (Religion)", ability: "int", rt: true },
  { id: "lin", name: "Linguistics", ability: "int", rt: true },
  { id: "per", name: "Perception", ability: "wis", rt: false },
  { id: "rid", name: "Ride", ability: "dex", rt: false },
  { id: "sen", name: "Sense Motive", ability: "wis", rt: false },
  { id: "slt", name: "Sleight of Hand", ability: "dex", rt: true },
  { id: "spl", name: "Spellcraft", ability: "int", rt: true },
  { id: "ste", name: "Stealth", ability: "dex", rt: false },
  { id: "sur", name: "Survival", ability: "wis", rt: false },
  { id: "swm", name: "Swim", ability: "str", rt: false },
  { id: "umd", name: "Use Magic Device", ability: "cha", rt: true }
];

const PLAYER_SHOP_SUPPLIES = [
  { id: "sup_backpack", kind: "supply", type: "container", name: "Backpack", basePrice: 2, weight: 2, img: "icons/containers/bags/pack-leather-brown.webp" },
  { id: "sup_bedroll", kind: "supply", type: "loot", name: "Bedroll", basePrice: 0.1, weight: 5, img: "icons/sundries/survival/bedroll-brown.webp" },
  { id: "sup_rations", kind: "supply", type: "consumable", name: "Trail Rations (1 day)", basePrice: 0.5, weight: 1, img: "icons/svg/item-bag.svg" },
  { id: "sup_waterskin", kind: "supply", type: "loot", name: "Waterskin", basePrice: 1, weight: 4, img: "icons/svg/barrel.svg" },
  { id: "sup_rope", kind: "supply", type: "loot", name: "Hempen Rope (50 ft)", basePrice: 1, weight: 10, img: "icons/sundries/survival/rope-coiled-brown.webp" },
  { id: "sup_torch", kind: "supply", type: "loot", name: "Torch", basePrice: 0.1, weight: 1, img: "icons/sundries/lights/torch-brown-lit.webp" },
  { id: "sup_arrows", kind: "supply", type: "loot", name: "Arrows (20)", basePrice: 1, weight: 3, img: "icons/weapons/ammunition/arrows-bodkin-yellow-red.webp" },
  { id: "sup_bolts", kind: "supply", type: "loot", name: "Crossbow Bolts (10)", basePrice: 1, weight: 1, img: "icons/weapons/ammunition/arrow-simple-grey.webp" },
  { id: "sup_thieves_tools", kind: "supply", type: "loot", name: "Thieves' Tools", basePrice: 30, weight: 1, img: "icons/tools/hand/lockpicks-steel-grey.webp" },
  { id: "sup_healer_kit", kind: "supply", type: "consumable", name: "Healer's Kit (10 uses)", basePrice: 50, weight: 1, img: "icons/svg/item-bag.svg" },
  { id: "sup_spellbook", kind: "supply", type: "loot", name: "Spellbook (Blank)", basePrice: 15, weight: 3, img: "icons/svg/book.svg" },
  { id: "sup_spell_pouch", kind: "supply", type: "loot", name: "Spell Component Pouch", basePrice: 5, weight: 2, img: "icons/svg/item-bag.svg" },
  { id: "sup_holy_symbol", kind: "supply", type: "loot", name: "Silver Holy Symbol", basePrice: 25, weight: 1, img: "icons/equipment/neck/amulet-carved-stone-cross.webp" },
  { id: "sup_potion_clw", kind: "consumable", type: "consumable", name: "Potion of Cure Light Wounds", priceOverride: 50, weight: 0.5, img: "icons/svg/acid.svg" },
  { id: "sup_alch_fire", kind: "consumable", type: "consumable", name: "Alchemist's Fire", priceOverride: 20, weight: 1, img: "icons/consumables/potions/potion-flask-corked-orange.webp" },
  { id: "sup_smith_tools", kind: "supply", type: "loot", name: "Blacksmith's Hammer & Tongs", basePrice: 15, weight: 6, img: "icons/tools/smithing/hammer-sledge-steel-grey.webp" },
  { id: "sup_alch_lab", kind: "supply", type: "loot", name: "Alchemist's Portable Kit", basePrice: 40, weight: 5, img: "icons/svg/acid.svg" },
  { id: "sup_steel_ingot", kind: "supply", type: "loot", name: "Steel Ingot", basePrice: 5, weight: 2, img: "icons/commodities/metal/ingot-iron.webp" },
  { id: "sup_timber", kind: "supply", type: "loot", name: "Crafting Timber", basePrice: 3, weight: 3, img: "icons/svg/oak.svg" },
  { id: "sup_leather", kind: "supply", type: "loot", name: "Treated Leather", basePrice: 4, weight: 1.5, img: "icons/svg/cowled.svg" },
  { id: "sup_arcane_res", kind: "supply", type: "loot", name: "Arcane Residue", basePrice: 5, weight: 0.1, img: "icons/svg/daze.svg" }
];

const PLAYER_SHOP_CATALOG = [
  ...MAGIC_GEAR_PRESETS.map(p => ({ ...p, _cat: p.kind === "weapon" ? "weapon" : (p.kind === "armor" || p.kind === "shield") ? "armor" : "magic" })),
  ...PLAYER_SHOP_SUPPLIES.map(s => ({ ...s, _cat: "supply" }))
];

const PLAYER_LOADOUT_TEMPLATES = [
  { id: "warrior", label: "⚔️ Frontline Warrior", desc: "Sword/Greatsword, Breastplate/Chain Shirt, Shield, Pack (+1 gear & Big Six at higher WBL)" },
  { id: "archer", label: "🏹 Archer / Skirmisher", desc: "Longbow + Arrows, Rapier, Studded/Chain Shirt, Pack (+1 gear at higher WBL)" },
  { id: "arcane", label: "✨ Arcane Scholar", desc: "Quarterstaff, Dagger, Spellbook, Component Pouch, Potions, Bracers/Cloak" },
  { id: "divine", label: "🛡️ Divine Crusader", desc: "Heavy Mace, Breastplate/Chain Shirt, Heavy Shield, Holy Symbol, Healer's Kit" },
  { id: "rogue", label: "🗡️ Stealth Rogue", desc: "Rapier, Dagger, Studded Leather, Thieves' Tools, Pack, Cloak/Ring" },
  { id: "artisan", label: "⚒️ Artisan Crafter", desc: "Mace/Dagger, Studded Leather, Blacksmith's Tools, Ingots, Timber, Leather & Pack" }
];

function computePlayerCartItemPrice(item) {
  if (!item) return 0;
  if (item.kind === "supply") return Number(item.basePrice || 1) * Math.max(1, Number(item.qty || 1));
  return computeGearItemPriceGp(item);
}

function buildPlayerStarterLoadout(templateId, budgetGp = 150) {
  let rem = Math.max(0, Number(budgetGp || 150));
  const cart = [];
  const tryAdd = (catalogId, overrides = {}) => {
    const base = PLAYER_SHOP_CATALOG.find(x => x.id === catalogId);
    if (!base) return false;
    const item = {
      ...foundry.utils.deepClone(base),
      uid: foundry.utils.randomID(6),
      equipped: true,
      qty: 1,
      ...overrides
    };
    const cost = computePlayerCartItemPrice(item);
    if (cost <= rem + 0.001) {
      cart.push(item);
      rem -= cost;
      return true;
    }
    return false;
  };

  const wpnEnh = rem >= 12000 ? 2 : rem >= 4000 ? 1 : 0;
  const armEnh = rem >= 8000 ? 1 : 0;

  if (templateId === "warrior") {
    if (rem >= 2000) tryAdd("arm_fullplate", { enh: armEnh });
    else if (rem >= 250) tryAdd("arm_breastplate", { enh: armEnh });
    else tryAdd("arm_chainshirt") || tryAdd("arm_studded");
    tryAdd("wpn_longsword", { enh: wpnEnh });
    tryAdd("shd_heavy", { enh: armEnh });
    tryAdd("sup_backpack"); tryAdd("sup_bedroll"); tryAdd("sup_rations", { qty: 5 }); tryAdd("sup_waterskin");
    if (rem >= 1200) tryAdd("mag_cloak_res", { tier: 1 });
    if (rem >= 2200) tryAdd("mag_ring_prot", { tier: 1 });
    if (rem >= 100) tryAdd("sup_potion_clw", { qty: 2 });
  } else if (templateId === "archer") {
    tryAdd("wpn_longbow", { enh: wpnEnh }) || tryAdd("wpn_crossbow");
    tryAdd("sup_arrows", { qty: 2 });
    tryAdd("wpn_rapier");
    if (rem >= 140) tryAdd("arm_chainshirt", { enh: armEnh }); else tryAdd("arm_studded");
    tryAdd("sup_backpack"); tryAdd("sup_rations", { qty: 5 }); tryAdd("sup_waterskin");
    if (rem >= 1200) tryAdd("mag_cloak_res", { tier: 1 });
    if (rem >= 2200) tryAdd("mag_ring_prot", { tier: 1 });
    if (rem >= 50) tryAdd("sup_potion_clw", { qty: 1 });
  } else if (templateId === "arcane") {
    tryAdd("wpn_staff");
    tryAdd("wpn_dagger");
    tryAdd("sup_spellbook");
    tryAdd("sup_spell_pouch");
    tryAdd("sup_backpack");
    tryAdd("sup_arcane_res", { qty: 4 });
    if (rem >= 1100) tryAdd("mag_cloak_res", { tier: 1 });
    if (rem >= 1100) tryAdd("mag_bracers_ac", { tier: rem >= 4500 ? 2 : 1 });
    if (rem >= 2200) tryAdd("mag_ring_prot", { tier: 1 });
    if (rem >= 50) tryAdd("sup_potion_clw", { qty: 2 });
  } else if (templateId === "divine") {
    if (rem >= 250) tryAdd("arm_breastplate", { enh: armEnh });
    else tryAdd("arm_chainshirt") || tryAdd("arm_studded");
    tryAdd("wpn_mace", { enh: wpnEnh });
    tryAdd("shd_heavy", { enh: armEnh });
    tryAdd("sup_holy_symbol");
    tryAdd("sup_healer_kit");
    tryAdd("sup_backpack");
    if (rem >= 1200) tryAdd("mag_cloak_res", { tier: 1 });
    if (rem >= 2200) tryAdd("mag_amulet_nac", { tier: 1 });
    if (rem >= 50) tryAdd("sup_potion_clw", { qty: 1 });
  } else if (templateId === "rogue") {
    tryAdd("wpn_rapier", { enh: wpnEnh });
    tryAdd("wpn_dagger");
    tryAdd("arm_studded", { enh: armEnh });
    tryAdd("sup_thieves_tools");
    tryAdd("sup_backpack"); tryAdd("sup_rope"); tryAdd("sup_rations", { qty: 5 });
    if (rem >= 1200) tryAdd("mag_cloak_res", { tier: 1 });
    if (rem >= 2200) tryAdd("mag_ring_prot", { tier: 1 });
    if (rem >= 50) tryAdd("sup_potion_clw", { qty: 2 });
  } else if (templateId === "artisan") {
    tryAdd("wpn_mace");
    tryAdd("arm_studded");
    tryAdd("sup_smith_tools");
    tryAdd("sup_backpack");
    tryAdd("sup_steel_ingot", { qty: 4 });
    tryAdd("sup_timber", { qty: 4 });
    tryAdd("sup_leather", { qty: 3 });
    if (rem >= 1200) tryAdd("mag_cloak_res", { tier: 1 });
    if (rem >= 50) tryAdd("sup_potion_clw", { qty: 1 });
  }
  return cart;
}

function estimateEquippedAcPreview(cart, dexMod, isD200) {
  const scale = isD200 ? 10 : 1;
  let armAc = 0;
  let maxDex = 999;
  let shdAc = 0;
  let defAc = 0;
  let natAc = 0;
  for (const it of (cart || [])) {
    if (!it || it.equipped === false) continue;
    if (it.kind === "armor") {
      const v = (Number(it.acBase || 0) + Number(it.enh || 0)) * scale;
      if (v > armAc) {
        armAc = v;
        if (it.maxDex !== null && it.maxDex !== undefined) maxDex = Math.min(maxDex, Number(it.maxDex) * scale);
      }
    } else if (it.kind === "shield") {
      const v = (Number(it.acBase || 0) + Number(it.enh || 0)) * scale;
      if (v > shdAc) shdAc = v;
    } else if (it.kind === "magic") {
      const t = Math.max(1, Number(it.tier || 1)) * scale;
      if (it.bonusType === "armorAc" && t > armAc) armAc = t;
      if (it.bonusType === "deflect" && t > defAc) defAc = t;
      if (it.bonusType === "natAc" && t > natAc) natAc = t;
    }
  }
  const effDex = Math.min(dexMod, maxDex);
  return (10 * scale) + effDex + armAc + shdAc + defAc + natAc;
}

const STARTER_KITS = [
  { id: "none", label: "Keep All Starting Gold (No Kit)", cost: 0, items: [] },
  {
    id: "adventurer",
    label: "Standard Adventurer's Kit (15 GP)",
    cost: 15,
    items: [
      { name: "Backpack", type: "container", img: "icons/containers/bags/pack-leather-brown.webp", price: 2, weight: 2 },
      { name: "Bedroll", type: "loot", img: "icons/sundries/survival/bedroll-brown.webp", price: 0.1, weight: 5 },
      { name: "Trail Rations (5 days)", type: "consumable", img: "icons/svg/item-bag.svg", price: 2.5, weight: 5, qty: 5 },
      { name: "Waterskin", type: "loot", img: "icons/svg/barrel.svg", price: 1, weight: 4 },
      { name: "Hempen Rope (50 ft)", type: "loot", img: "icons/sundries/survival/rope-coiled-brown.webp", price: 1, weight: 10 },
      { name: "Torch", type: "loot", img: "icons/sundries/lights/torch-brown-lit.webp", price: 0.1, weight: 1, qty: 5 }
    ]
  },
  {
    id: "artisan_starter",
    label: "Artisan Crafter's Starter Pack (45 GP)",
    cost: 45,
    items: [
      { name: "Backpack", type: "container", img: "icons/containers/bags/pack-leather-brown.webp", price: 2, weight: 2 },
      { name: "Steel Ingot", type: "loot", img: "icons/commodities/metal/ingot-iron.webp", price: 5, weight: 2, qty: 4 },
      { name: "Crafting Timber", type: "loot", img: "icons/svg/oak.svg", price: 3, weight: 3, qty: 3 },
      { name: "Treated Leather", type: "loot", img: "icons/svg/cowled.svg", price: 4, weight: 1.5, qty: 3 }
    ]
  },
  {
    id: "arcanist_starter",
    label: "Arcanist's Scholar Kit (40 GP)",
    cost: 40,
    items: [
      { name: "Spell Component Pouch", type: "loot", img: "icons/svg/item-bag.svg", price: 5, weight: 2 },
      { name: "Spellbook", type: "loot", img: "icons/svg/book.svg", price: 15, weight: 3 },
      { name: "Arcane Residue", type: "loot", img: "icons/svg/daze.svg", price: 5, weight: 0.1, qty: 4 }
    ]
  }
];

// ── GM Rule Classification Helpers (Races, Classes, Caster Types, Feats) ──

const CORE_RACES_SET = new Set(["dwarf", "elf", "gnome", "half-elf", "half-orc", "halfling", "human"]);
const FEATURED_RACES_SET = new Set([
  "aasimar", "catfolk", "dhampir", "drow", "fetchling", "goblin", "hobgoblin",
  "ifrit", "kobold", "orc", "oread", "ratfolk", "sylph", "tengu", "tiefling", "undine"
]);

const CORE_CLASSES_SET = new Set([
  "barbarian", "bard", "cleric", "druid", "fighter", "monk",
  "paladin", "ranger", "rogue", "sorcerer", "wizard"
]);
const BASE_CLASSES_SET = new Set([
  "alchemist", "antipaladin", "cavalier", "gunslinger", "inquisitor", "magus",
  "ninja", "oracle", "samurai", "shifter", "summoner", "vigilante", "witch", "oathbreaker"
]);
const HYBRID_CLASSES_SET = new Set([
  "arcanist", "bloodrager", "brawler", "hunter", "investigator",
  "shaman", "skald", "slayer", "swashbuckler", "warpriest"
]);
const OCCULT_CLASSES_SET = new Set([
  "kineticist", "medium", "mesmerist", "occultist", "psychic", "spiritualist"
]);
const ARCANE_CASTERS_SET = new Set([
  "wizard", "sorcerer", "bard", "magus", "summoner", "witch",
  "arcanist", "bloodrager", "skald", "alchemist", "investigator"
]);
const DIVINE_CASTERS_SET = new Set([
  "cleric", "druid", "paladin", "antipaladin", "ranger",
  "oracle", "inquisitor", "hunter", "shaman", "warpriest"
]);
const PSYCHIC_CASTERS_SET = new Set([
  "psychic", "mesmerist", "occultist", "medium", "spiritualist",
  "psion", "wilder", "psychic warrior", "vitalist", "tactician", "cryptic", "dread", "marksman"
]);

function normalizeEntityKey(name) {
  return String(name || "").toLowerCase().trim();
}

function stripParensName(name) {
  return String(name || "").toLowerCase().replace(/\([^)]*\)/g, "").trim();
}

export function classifyRaceCategory(entry) {
  const clean = stripParensName(entry?.name);
  if (CORE_RACES_SET.has(clean)) return "core";
  if (FEATURED_RACES_SET.has(clean)) return "featured";
  return "uncommon";
}

export function isRaceAllowedByGm(entry, gmCfg) {
  if (!entry) return false;
  const key = normalizeEntityKey(entry.name);
  if ((gmCfg.disabledRaces || []).includes(key)) return false;
  const cat = classifyRaceCategory(entry);
  if (cat === "core" && gmCfg.allowCoreRaces === false) return false;
  if (cat === "featured" && gmCfg.allowFeaturedRaces === false) return false;
  if (cat === "uncommon" && gmCfg.allowUncommonRaces === false) return false;
  return true;
}

export function classifyClassEntry(entry) {
  const full = normalizeEntityKey(entry?.name);
  const clean = stripParensName(entry?.name);
  const subType = String(entry?.system?.subType || "").toLowerCase();
  const isUnchained = /\bunchained\b/i.test(full);
  const isPrestige = Boolean(entry?.isPrestige) || subType === "prestige";
  const isNpc = subType === "npc" || /\b(adept|aristocrat|commoner|expert|warrior)\b/i.test(clean);

  let category = "3pp";
  if (isNpc) category = "npc";
  else if (isPrestige) category = "prestige";
  else if (entry?.is3pp) category = "3pp";
  else if (CORE_CLASSES_SET.has(clean)) category = "core";
  else if (BASE_CLASSES_SET.has(clean)) category = "base";
  else if (HYBRID_CLASSES_SET.has(clean)) category = "hybrid";
  else if (OCCULT_CLASSES_SET.has(clean)) category = "occult";

  const casting = entry?.system?.casting || {};
  const castTypeStr = String(casting.type || entry?.castingType || "").toLowerCase();
  const pSys = String(entry?.powerSystem || "").toLowerCase();
  const isPureMartial = pSys === "maneuvers" || (pSys === "spheres" && entry?.sphereTrack === "might") || castTypeStr === "martial";
  const hasCasting = !isPureMartial && (Boolean(castTypeStr && castTypeStr !== "none") || Boolean(casting.ability) || Boolean(entry?.isCaster));

  let casterType = "none";
  if (isPureMartial) casterType = "none";
  else if (pSys === "psionics" || PSYCHIC_CASTERS_SET.has(clean) || castTypeStr === "psychic") casterType = "psychic";
  else if (ARCANE_CASTERS_SET.has(clean) || castTypeStr === "arcane") casterType = "arcane";
  else if (DIVINE_CASTERS_SET.has(clean) || castTypeStr === "divine") casterType = "divine";
  else if (hasCasting) casterType = "other_caster";

  return { category, isUnchained, isPrestige, isNpc, casterType };
}

export function isClassAllowedByGm(entry, gmCfg) {
  if (!entry) return false;
  const key = normalizeEntityKey(entry.name);
  if ((gmCfg.disabledClasses || []).includes(key)) return false;

  const info = classifyClassEntry(entry);
  if (info.isNpc && gmCfg.allowNpcClasses === false) return false;
  if (info.isPrestige && gmCfg.allowPrestigeClasses === false) return false;
  if (info.isUnchained && gmCfg.allowUnchainedClasses === false) return false;

  if (info.category === "core" && gmCfg.allowCoreClasses === false) return false;
  if (info.category === "base" && gmCfg.allowBaseClasses === false) return false;
  if (info.category === "hybrid" && gmCfg.allowHybridClasses === false) return false;
  if (info.category === "occult" && gmCfg.allowOccultClasses === false) return false;
  if (info.category === "3pp" && gmCfg.allow3ppClasses === false) return false;

  if (info.casterType !== "none") {
    if (gmCfg.allowSpellcasters === false) return false;
    if (info.casterType === "arcane" && gmCfg.allowArcaneCasters === false) return false;
    if (info.casterType === "divine" && gmCfg.allowDivineCasters === false) return false;
    if (info.casterType === "psychic" && gmCfg.allowPsychicCasters === false) return false;
  }
  return true;
}

export function isFeatAllowedByGm(entry, gmCfg) {
  if (!entry) return false;
  const nameLow = normalizeEntityKey(entry.name);
  const banned = String(gmCfg.bannedFeatsCsv || "")
    .split(/[,\n]+/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  if (banned.length > 0 && banned.some(b => nameLow === b || stripParensName(nameLow) === b)) {
    return false;
  }

  const rawTags = entry?.system?.tags;
  const tagList = Array.isArray(rawTags)
    ? rawTags.map(t => String(t || "").toLowerCase())
    : rawTags instanceof Set
      ? Array.from(rawTags).map(t => String(t || "").toLowerCase())
      : [];
  const subType = String(entry?.system?.subType || "").toLowerCase();
  const hasTag = (re) => tagList.some(t => re.test(t)) || re.test(subType);

  if (gmCfg.allowCombatFeats === false && hasTag(/combat/i)) return false;
  if (gmCfg.allowMetamagicFeats === false && (hasTag(/metamagic/i) || /\bmetamagic\b|spell$/i.test(nameLow) && /\b(quicken|empower|maximize|extend|still|silent|heighten|widen|enlarge|persistent|dazing|bouncing|intensified|piercing|selective|toppling|merciful|reach)\s+spell\b/i.test(nameLow))) return false;
  if (gmCfg.allowItemCreationFeats === false && (hasTag(/item\s*creation/i) || /^(craft\s+|brew\s+potion|scribe\s+scroll|forge\s+ring|inscribe\s+)/i.test(nameLow))) return false;
  if (gmCfg.allowTeamworkFeats === false && hasTag(/teamwork/i)) return false;

  return true;
}

function abilityMod(score1x, isD200 = true) {
  const s = Number(score1x || 10);
  // Matches main.mjs pf1.utils.getAbilityModifier: floor((score - 100) / 2) in D200 10x mode!
  return isD200 ? Math.floor((s * 10 - 100) / 2) : Math.floor((s - 10) / 2);
}

function getChangesList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.contents)) return raw.contents;
  if (typeof raw[Symbol.iterator] === "function") return Array.from(raw);
  if (typeof raw === "object") return Object.values(raw);
  return [];
}

function parseAbilityModsFromRaceDoc(doc) {
  const mods = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  let hasFlexPlus2 = false;
  const changes = getChangesList(doc?.changes ?? doc?.system?.changes);
  for (const ch of changes) {
    if (!ch) continue;
    const tgt = String(ch.target || ch.subTarget || "").toLowerCase();
    const val = Number(ch.formula);
    if (["str", "dex", "con", "int", "wis", "cha"].includes(tgt) && Number.isFinite(val)) {
      mods[tgt] += val;
    }
  }
  const nameLow = String(doc?.name || "").toLowerCase();
  const sumAbs = Object.values(mods).reduce((a, b) => a + Math.abs(b), 0);
  if (sumAbs === 0 && /\b(human|half-elf|half-orc)\b/i.test(nameLow)) {
    hasFlexPlus2 = true;
  }
  return { mods, hasFlexPlus2 };
}

function getClassSpellProgression(classDef) {
  const nameLow = String(classDef?.name || "").toLowerCase();
  if (!classDef?.isCaster) return "none";
  if (classDef?.castingProgression && ["low4", "med6", "full", "full_spont", "full_prep"].includes(classDef.castingProgression)) {
    return classDef.castingProgression;
  }
  if (classDef?.isPrestige && classDef?.castingProgression && classDef.castingProgression !== "none") {
    return "full_prep";
  }
  if (/\b(paladin|antipaladin|ranger|bloodrager|marksman|dragonrider)\b/i.test(nameLow)) return "low4";
  if (/\b(alchemist|bard|hunter|inquisitor|investigator|magus|mesmerist|occultist|skald|spiritualist|summoner|warpriest|medium|psychic warrior|cryptic|dread|highlord|voyager)\b/i.test(nameLow)) return "med6";
  if (/\b(sorcerer|oracle|arcanist|wilder)\b/i.test(nameLow)) return "full_spont";
  return "full_prep";
}

function getMaxCastableSpellLevel(classDef, classLevels) {
  const lvl = Number(classLevels || 0);
  if (!classDef?.isCaster || lvl <= 0) return -1;
  const pSys = classDef?.powerSystem || "spells";
  if (pSys === "spheres") {
    return Math.min(5, Math.max(1, Math.ceil(lvl / 4)));
  }
  if (pSys === "akasha") {
    return Math.min(5, Math.max(1, Math.ceil(lvl / 3)));
  }
  if (pSys === "maneuvers") {
    return Math.min(9, Math.max(1, Math.ceil(lvl / 2)));
  }
  const prog = getClassSpellProgression(classDef);
  if (prog === "low4") {
    if (pSys === "psionics") {
      if (lvl >= 13) return 4;
      if (lvl >= 10) return 3;
      if (lvl >= 7) return 2;
      return 1;
    }
    if (lvl < 4) return -1;
    if (lvl >= 13) return 4;
    if (lvl >= 10) return 3;
    if (lvl >= 7) return 2;
    return 1;
  }
  if (prog === "med6") {
    if (lvl >= 16) return 6;
    if (lvl >= 13) return 5;
    if (lvl >= 10) return 4;
    if (lvl >= 7) return 3;
    if (lvl >= 4) return 2;
    return 1;
  }
  if (prog === "full_spont") {
    return lvl < 4 ? 1 : Math.min(9, Math.floor(lvl / 2));
  }
  return Math.min(9, Math.ceil(lvl / 2));
}

function getSpellLevelForCasterClass(spellEntry, className) {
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
    investigator: ["investigator", "alchemist"],
    paladin: ["paladin"],
    antipaladin: ["antipaladin"],
    ranger: ["ranger"],
    magus: ["magus"],
    witch: ["witch"],
    inquisitor: ["inquisitor"],
    summoner: ["summoner", "summoner (unchained)"],
    bloodrager: ["bloodrager"],
    shaman: ["shaman"],
    psychic: ["psychic"],
    occultist: ["occultist"],
    mesmerist: ["mesmerist"],
    spiritualist: ["spiritualist"],
    medium: ["medium"]
  };

  let acceptedKeys = [cNorm];
  for (const [k, aliases] of Object.entries(aliasGroups)) {
    if (cNorm === k || cNorm.includes(k)) {
      acceptedKeys = aliases;
      break;
    }
  }

  const checkKey = (rawKey) => {
    const k = String(rawKey || "").toLowerCase().trim();
    return acceptedKeys.some(ak => k === ak || k.includes(ak));
  };

  if (Array.isArray(learned)) {
    for (const pair of learned) {
      if (Array.isArray(pair) && checkKey(pair[0])) {
        const n = Number(pair[1]);
        if (Number.isFinite(n)) return n;
      }
    }
  } else if (typeof learned === "object") {
    for (const [k, v] of Object.entries(learned)) {
      if (checkKey(k)) {
        const n = Number(v);
        if (Number.isFinite(n)) return n;
      }
    }
  }

  return null;
}

function estimateClassInfoFromDoc(doc) {
  const sys = doc?.system || {};
  const hd = Number(sys.hd || 8);
  const bab = String(sys.bab || "med").toLowerCase();
  const fort = String(sys.savingThrows?.fort?.value || "low").toLowerCase() === "high";
  const ref = String(sys.savingThrows?.ref?.value || "low").toLowerCase() === "high";
  const will = String(sys.savingThrows?.will?.value || "low").toLowerCase() === "high";
  const skillsPerLevel = Number(sys.skillsPerLevel ?? 2);
  const casting = sys.casting || {};
  const isCaster = Boolean(casting.type && casting.type !== "none") || Boolean(casting.ability);
  const castingAbility = casting.ability || "int";
  const castingType = casting.type || "prepared";
  const classSkills = {};
  if (sys.classSkills && typeof sys.classSkills === "object") {
    for (const [k, v] of Object.entries(sys.classSkills)) {
      if (v) classSkills[k] = true;
    }
  }
  return {
    id: doc._id || doc.id,
    pack: doc._packCollection || doc.pack || "",
    name: doc.name,
    img: doc.img || "icons/svg/mystery-man.svg",
    hd,
    bab,
    goodSaves: { fort, ref, will },
    skillsPerLevel,
    isCaster,
    castingAbility,
    castingType,
    classSkills,
    isCustom: false
  };
}

function calcBabForClass(babType, levels) {
  if (babType === "high") return levels;
  if (babType === "med") return Math.floor(levels * 0.75);
  return Math.floor(levels * 0.5);
}

function calcSaveForClass(isGood, levels) {
  if (levels <= 0) return 0;
  return isGood ? (2 + Math.floor(levels / 2)) : Math.floor(levels / 3);
}

/**
 * Builds the complete PF1e v12 Actor document + Embedded Items from the finished Character Creator payload.
 * Executed directly by a permitted user OR by the GM client via Socket Relay!
 */
export async function finalizeActorCreationFromPayload(payload, ownerUserId) {
  const isD200 = Boolean(payload.isD200);
  const scale = isD200 ? 10 : 1;
  const gmCfg = getCreatorGmConfig();
  const targetUser = game.users.get(ownerUserId);

  // Use exact native base+ASI scores so granular D200 rolls (e.g. 148, 133) are preserved with ZERO rounding!
  const abNative = payload.basePlusAsiNative || null;
  const abSource = payload.basePlusAsiAbilities || payload.finalAbilities || {};
  const resolveAbVal = (k) => abNative && abNative[k] !== undefined
    ? Math.round(Number(abNative[k]))
    : Math.round(Number(abSource[k] || 10) * scale);

  const actorData = {
    name: payload.identity?.name?.trim() || "New Adventurer",
    type: "character",
    img: payload.identity?.portrait || "icons/svg/mystery-man.svg",
    ownership: {
      default: 0,
      ...(ownerUserId ? { [ownerUserId]: 3 } : {})
    },
    prototypeToken: {
      name: payload.identity?.name?.trim() || "New Adventurer",
      actorLink: true,
      disposition: 1,
      texture: {
        src: payload.identity?.portrait || "icons/svg/mystery-man.svg"
      }
    },
    system: {
      abilities: {
        str: { value: resolveAbVal("str") },
        dex: { value: resolveAbVal("dex") },
        con: { value: resolveAbVal("con") },
        int: { value: resolveAbVal("int") },
        wis: { value: resolveAbVal("wis") },
        cha: { value: resolveAbVal("cha") }
      },
      details: {
        alignment: payload.identity?.alignment || "n",
        deity: payload.identity?.religion || "",
        gender: payload.identity?.gender || "",
        age: payload.identity?.age || "",
        height: payload.identity?.height || "",
        weight: payload.identity?.weight || "",
        biography: {
          value: [
            payload.identity?.appearance ? `<p><strong>Appearance:</strong> ${payload.identity.appearance}</p>` : "",
            payload.identity?.hair || payload.identity?.eyes
              ? `<p><strong>Hair / Eyes:</strong> ${payload.identity.hair || "—"} / ${payload.identity.eyes || "—"}</p>`
              : "",
            payload.identity?.bio ? `<h3>Biography</h3><p>${String(payload.identity.bio).replace(/\n/g, "<br/>")}</p>` : ""
          ].filter(Boolean).join("\n")
        }
      },
      currency: {
        pp: 0,
        gp: Math.max(0, Math.floor(Number(payload.remainingGold || 0))),
        sp: 0,
        cp: 0
      }
    },
    flags: {
      [MODULE_ID]: {
        createdViaWizard: true,
        rulesetMode: isD200 ? "d200" : "pf1e",
        disable10x: !isD200,
        archetypesByClass: foundry.utils.deepClone(payload.archetypesByClass || {}),
        classOptionsByClass: foundry.utils.deepClone(payload.classOptionsByClass || {})
      }
    }
  };

  const actor = await Actor.create(actorData);
  if (!actor) throw new Error("Failed to create Actor document.");

  const embeddedToCreate = [];

  // 1. Race document (from compendium or custom)
  if (payload.race) {
    if (!payload.race.isCustom && payload.race.pack && payload.race.id) {
      try {
        const pack = game.packs.get(payload.race.pack);
        const doc = pack ? await pack.getDocument(payload.race.id) : null;
        if (doc) {
          const obj = doc.toObject();
          delete obj._id;
          // Scale fixed racial ability modifiers & apply Human / Half-Elf / Half-Orc flexible +2 (+20 in D200) directly
          obj.system = obj.system || {};
          const existingChanges = getChangesList(obj.system.changes).map(c => foundry.utils.deepClone(c));
          if (isD200) {
            for (const ch of existingChanges) {
              if (!ch) continue;
              const tgt = String(ch.target || ch.subTarget || "").toLowerCase();
              if (/carrymult|weight|speed|critmult|size/.test(tgt)) continue;
              const rawF = String(ch.formula ?? "").trim();
              if (/^[+-]?\d+$/.test(rawF)) {
                const n = Number(rawF);
                if (n !== 0 && Math.abs(n) < 10) ch.formula = String(n * 10);
              }
            }
          }
          if (payload.race.hasFlexPlus2 && payload.race.flexAbility) {
            const alreadyHas = existingChanges.some(c => String(c?.target || c?.subTarget || "").toLowerCase() === payload.race.flexAbility);
            if (!alreadyHas) {
              existingChanges.push({
                _id: foundry.utils.randomID(8),
                formula: isD200 ? "20" : "2",
                operator: "add",
                target: payload.race.flexAbility,
                type: "racial"
              });
            }
          }
          obj.system.changes = existingChanges;
          obj.flags = {
            ...(obj.flags || {}),
            [MODULE_ID]: {
              ...(obj.flags?.[MODULE_ID] || {}),
              ...(isD200 ? { is10xScaled: true } : { disable10x: true })
            }
          };
          embeddedToCreate.push(obj);
        }
      } catch (e) {
        console.warn(`[${MODULE_ID}] Could not load race compendium doc:`, e);
      }
    } else {
      const changes = [];
      for (const ab of ABILITIES) {
        const modVal = Number(payload.race.mods?.[ab.key] || 0);
        if (modVal !== 0) {
          changes.push({
            _id: foundry.utils.randomID(8),
            formula: `${isD200 ? modVal * 10 : modVal}`,
            operator: "add",
            target: ab.key,
            type: "racial"
          });
        }
      }
      embeddedToCreate.push({
        name: payload.race.name || "Custom Race",
        type: "race",
        img: payload.race.img || "icons/svg/mystery-man.svg",
        system: {
          size: payload.race.size || "med",
          changes,
          description: {
            value: `<p>${payload.race.traits || "Custom heritage created via Character Creator."}</p><p><strong>Base Speed:</strong> ${payload.race.speed || 30} ft · <strong>Languages:</strong> ${payload.race.languages || "Common"}</p>`
          }
        },
        flags: { [MODULE_ID]: isD200 ? { is10xScaled: true } : { disable10x: true } }
      });
    }
  }

  // 2. Aggregated Class documents (per-level multiclass progression + Racial & 3PP Alternate Favored Class Bonuses!)
  const classSummaryMap = new Map();
  let anySpellcaster = false;
  for (const lvl of (payload.levelPlan || [])) {
    if (!lvl.classDef) continue;
    const cKey = lvl.classDef.isCustom ? `custom:${lvl.classDef.name}` : `${lvl.classDef.pack}:${lvl.classDef.id}`;
    if (!classSummaryMap.has(cKey)) {
      classSummaryMap.set(cKey, {
        def: lvl.classDef,
        levels: 0,
        hpTotal: 0,
        fcHp: 0,
        fcSkill: 0,
        fcAlt: 0,
        fcAltNotes: []
      });
    }
    const agg = classSummaryMap.get(cKey);
    agg.levels += 1;
    const lvlHpNat = Number(lvl.hpGainedNative) > 0
      ? Math.round(Number(lvl.hpGainedNative))
      : Math.round(Number(lvl.hpGained || Math.ceil((lvl.classDef.hd || 8) / 2)) * scale);
    agg.hpTotal += lvlHpNat;
    if (lvl.favoredBonus === "hp") agg.fcHp += 1;
    else if (lvl.favoredBonus === "skill") agg.fcSkill += 1;
    else if (String(lvl.favoredBonus || "").startsWith("alt:")) {
      agg.fcAlt += 1;
      const altOpts = getAlternateFavoredClassOptions(payload.race?.name, lvl.classDef.name, { allow3pp: gmCfg.allow3ppFavoredClass !== false });
      const hit = altOpts.find(o => o.id === lvl.favoredBonus);
      if (hit) agg.fcAltNotes.push(`${hit.label}: ${hit.description}`);
    }
  }

  const classesWithArchetypes = [];
  for (const agg of classSummaryMap.values()) {
    const classArchIds = payload.archetypesByClass?.[agg.def.name] || [];
    const classArchObjs = classArchIds.map(id => getArchetypeById(id)).filter(Boolean);
    if (classArchObjs.length > 0) {
      classesWithArchetypes.push({ className: agg.def.name, levels: agg.levels, archIds: classArchIds, archObjs: classArchObjs });
    }
    const effDef = applyArchetypeOverrides(agg.def, classArchObjs);

    if (getMaxCastableSpellLevel(effDef, agg.levels) >= 0) anySpellcaster = true;
    const def = effDef;
    const altNotesText = agg.fcAltNotes.length
      ? Array.from(new Set(agg.fcAltNotes)).map(n => `${n} (×${agg.fcAltNotes.filter(x => x === n).length})`).join(" | ")
      : "";
    const isPackClass = Boolean(def._isPackEntry || String(def.pack || "").startsWith("pack:"));

    if (!def.isCustom && !isPackClass && def.pack && def.id) {
      try {
        const pack = game.packs.get(def.pack);
        const doc = pack ? await pack.getDocument(def.id) : null;
        if (doc) {
          const obj = doc.toObject();
          delete obj._id;
          obj.system = obj.system || {};
          obj.system.level = agg.levels;
          obj.system.hp = agg.hpTotal;
          if (classArchObjs.length > 0) {
            obj.system.hd = Number(def.hd || obj.system.hd || 8);
            obj.system.bab = def.bab || obj.system.bab || "med";
            obj.system.skillsPerLevel = Number(def.skillsPerLevel ?? obj.system.skillsPerLevel ?? 2);
            // Strip replaced base class features BEFORE creation so PF1e v12 never auto-adds Bravery/Armor Training/etc.!
            stripReplacedClassAssociations(obj, classArchObjs);
          }
          obj.system.fc = {
            hp: { value: agg.fcHp * scale },
            skill: { value: agg.fcSkill * scale },
            alt: { value: agg.fcAlt, notes: altNotesText }
          };
          obj.flags = {
            ...(obj.flags || {}),
            [MODULE_ID]: {
              ...(obj.flags?.[MODULE_ID] || {}),
              ...(!isD200 ? { disable10x: true } : {}),
              archetypeIds: [...classArchIds],
              archetypeNames: classArchObjs.map(a => a.name)
            }
          };
          embeddedToCreate.push(obj);
          continue;
        }
      } catch (e) {
        console.warn(`[${MODULE_ID}] Could not load class doc:`, e);
      }
    }

    const packDescParts = [];
    if (def._packShortName) packDescParts.push(`<p><strong>Source Pack:</strong> ${def._packShortName}</p>`);
    if (def.prereqText) packDescParts.push(`<p><strong>Prerequisites:</strong> ${def.prereqText}</p>`);
    if (def.summary) packDescParts.push(`<p>${def.summary}</p>`);

    embeddedToCreate.push({
      name: def.name || "Custom Class",
      type: "class",
      img: def.img || "icons/svg/sword.svg",
      system: {
        subType: def.isPrestige ? "prestige" : "base",
        level: agg.levels,
        hd: Number(def.hd || 8),
        hp: agg.hpTotal,
        bab: def.bab || "med",
        skillsPerLevel: Number(def.skillsPerLevel ?? 2),
        savingThrows: {
          fort: { value: def.goodSaves?.fort ? "high" : "low" },
          ref: { value: def.goodSaves?.ref ? "high" : "low" },
          will: { value: def.goodSaves?.will ? "high" : "low" }
        },
        classSkills: def.classSkills || {},
        casting: (def.isCaster && (def.powerSystem || "spells") === "spells")
          ? { type: def.castingType || "prepared", ability: def.castingAbility || "int", progression: "high" }
          : { type: "" },
        description: { value: packDescParts.join("\n") },
        fc: {
          hp: { value: agg.fcHp * scale },
          skill: { value: agg.fcSkill * scale },
          alt: { value: agg.fcAlt, notes: altNotesText }
        }
      },
      flags: {
        [MODULE_ID]: {
          ...(!isD200 ? { disable10x: true } : {}),
          archetypeIds: [...classArchIds],
          archetypeNames: classArchObjs.map(a => a.name)
        }
      }
    });
  }

  // 2b. Selected Archetypes (Summary Marker + Real Level-Unlocked Replacement Class Features!) & Class Options
  const classLevelTotals = new Map();
  for (const agg of classSummaryMap.values()) {
    classLevelTotals.set(agg.def.name, agg.levels);
  }
  const seenArchFeatNames = new Set();
  for (const [clsName, archIds] of Object.entries(payload.archetypesByClass || {})) {
    const clsLvl = classLevelTotals.get(clsName) || Number(payload.startingLevel || 1);
    for (const aId of (Array.isArray(archIds) ? archIds : [])) {
      const aObj = getArchetypeById(aId);
      if (!aObj) continue;
      embeddedToCreate.push({
        name: `Archetype: ${aObj.name} (${clsName})`,
        type: "feat",
        img: "icons/sundries/scrolls/scroll-bound-gold-brown.webp",
        system: {
          subType: "classFeat",
          description: {
            value: `<p><strong>Base Class:</strong> ${clsName} · <strong>Source:</strong> ${aObj._packShortName || "Expansion Pack"}</p>${aObj.replaces?.length ? `<p><strong>Alters / Replaces:</strong> ${aObj.replaces.join(", ")}</p>` : ""}<p>${aObj.summary || ""}</p>`
          }
        },
        flags: {
          [MODULE_ID]: {
            isArchetypeMarker: true,
            archetypeId: aObj.id,
            archetypeName: aObj.name,
            baseClass: clsName
          }
        }
      });

      // Grant real mechanical archetype replacement features from World Compendium / pf1.class-abilities / Curated Table!
      try {
        const resolvedFeats = await resolveArchetypeFeaturesForLevel(clsName, aObj, { maxLevel: clsLvl, includeDocs: true });
        for (const rf of resolvedFeats) {
          const dedupeKey = `${clsName.toLowerCase()}::${String(rf.name || "").toLowerCase()}`;
          if (seenArchFeatNames.has(dedupeKey)) continue;
          seenArchFeatNames.add(dedupeKey);
          if (rf.itemData) {
            const copy = foundry.utils.deepClone(rf.itemData);
            delete copy._id;
            copy.flags = {
              ...(copy.flags || {}),
              [MODULE_ID]: {
                ...(copy.flags?.[MODULE_ID] || {}),
                isArchetypeFeature: true,
                archetypeId: aObj.id,
                archetypeName: aObj.name,
                baseClass: clsName,
                unlockLevel: rf.level
              }
            };
            embeddedToCreate.push(copy);
          }
        }
      } catch (err) {
        console.warn(`[${MODULE_ID}] Could not resolve archetype features for ${aObj.name}:`, err);
      }
    }
  }
  for (const [clsName, optIds] of Object.entries(payload.classOptionsByClass || {})) {
    for (const oId of (Array.isArray(optIds) ? optIds : [])) {
      const oObj = getClassOptionById(oId);
      if (!oObj) continue;
      embeddedToCreate.push({
        name: `${oObj.group}: ${oObj.name} (${clsName})`,
        type: "feat",
        img: "icons/svg/book.svg",
        system: {
          subType: "classFeat",
          description: {
            value: `<p><strong>Class:</strong> ${clsName} · <strong>Option Type:</strong> ${oObj.group} · <strong>Source:</strong> ${oObj._packShortName || "Expansion Pack"}</p><p>${oObj.summary || ""}</p>`
          }
        }
      });
    }
  }

  // 3. Feats & Traits (Compendium + Expansion Packs + Custom)
  for (const ft of (payload.feats || [])) {
    const isPackFeat = Boolean(ft._isPackEntry || String(ft.pack || "").startsWith("pack:"));
    if (!ft.isCustom && !isPackFeat && ft.pack && ft.id) {
      try {
        const pack = game.packs.get(ft.pack);
        const doc = pack ? await pack.getDocument(ft.id) : null;
        if (doc) {
          const obj = doc.toObject();
          delete obj._id;
          embeddedToCreate.push(obj);
          continue;
        }
      } catch (e) {}
    }
    const packFeatObj = isPackFeat ? getPackFeatById(ft.id) : null;
    const packTraitObj = ft.isTrait ? PAIZO_TRAITS_LIBRARY.find(t => t.id === ft.id) : null;
    embeddedToCreate.push({
      name: ft.name || packFeatObj?.name || packTraitObj?.name || "Custom Feat",
      type: "feat",
      img: ft.img || "icons/svg/book.svg",
      system: {
        subType: ft.isTrait ? "trait" : "feat",
        description: {
          value: packTraitObj
            ? `<p><strong>Trait Category:</strong> ${packTraitObj.traitCategory}</p><p>${packTraitObj.summary}</p>`
            : packFeatObj
              ? `<p><strong>Source Pack:</strong> ${packFeatObj._packShortName} · <strong>Category:</strong> ${packFeatObj.category || "general"}</p>${packFeatObj.prereqs ? `<p><strong>Prerequisites:</strong> ${packFeatObj.prereqs}</p>` : ""}<p>${packFeatObj.summary || ""}</p>`
              : `<p>${ft.desc || "Custom feat/trait created in Character Creator."}</p>`
        }
      }
    });
  }

  // 3B. Granular D200 Character Quirks / Natural Aptitudes (GM-toggleable)
  const gmQuirkCfg = getCreatorGmConfig();
  if (gmQuirkCfg.enableCharacterQuirks !== false && Array.isArray(payload.selectedQuirkIds) && payload.selectedQuirkIds.length > 0) {
    const maxQ = Math.max(1, Math.min(3, Number(gmQuirkCfg.maxCharacterQuirks || 1)));
    for (const qId of payload.selectedQuirkIds.slice(0, maxQ)) {
      const qDef = GRANULAR_CHARACTER_QUIRKS.find(q => q.id === qId);
      if (qDef) embeddedToCreate.push(buildQuirkEmbeddedItem(qDef, isD200));
    }
  }

  // 4. Spells, Psionic Powers, Martial Maneuvers, Sphere Talents & Akashic Veils
  if (anySpellcaster) {
    for (const sp of (payload.spells || [])) {
      const isPackPower = Boolean(sp._isPackEntry || String(sp.pack || "").startsWith("pack:"));
      if (!isPackPower && sp.pack && sp.id) {
        try {
          const pack = game.packs.get(sp.pack);
          const doc = pack ? await pack.getDocument(sp.id) : null;
          if (doc) {
            const obj = doc.toObject();
            delete obj._id;
            obj.system = obj.system || {};
            obj.system.spellbook = "primary";
            embeddedToCreate.push(obj);
          }
        } catch (e) {}
      } else if (isPackPower) {
        const pObj = getPackPowerById(sp.id);
        const sysKind = sp.powerSystem || pObj?.system || "spells";
        const meta = POWER_SYSTEM_META[sysKind] || POWER_SYSTEM_META.spells;
        if (sysKind === "spells") {
          embeddedToCreate.push({
            name: sp.name || pObj?.name || "Expansion Spell",
            type: "spell",
            img: sp.img || "icons/magic/symbols/runes-star-blue.webp",
            system: {
              level: Number(sp.spellLevel ?? pObj?.level ?? 1),
              spellbook: "primary",
              description: {
                value: `<p><strong>Source:</strong> ${pObj?._packShortName || "Expansion Pack"}${pObj?.school ? ` · <strong>School:</strong> ${pObj.school}` : ""}</p><p>${pObj?.summary || ""}</p>`
              }
            }
          });
        } else {
          embeddedToCreate.push({
            name: `[${meta.itemLabel} L${sp.spellLevel ?? pObj?.level ?? 1}] ${sp.name || pObj?.name}`,
            type: "feat",
            img: sp.img || "icons/magic/symbols/orb-beam-blue.webp",
            system: {
              subType: "classFeat",
              description: {
                value: `<p><strong>System:</strong> ${meta.label} · <strong>Class:</strong> ${sp.casterClass || "—"} · <strong>Source:</strong> ${pObj?._packShortName || "Expansion Pack"}</p>${pObj?.discipline ? `<p><strong>Discipline / Sphere / Slot:</strong> ${pObj.discipline}</p>` : ""}<p>${pObj?.summary || ""}</p>`
              }
            }
          });
        }
      }
    }
  }

  // 5. Purchased Starting Outfitter Gear (or legacy Starter Kit fallback)
  const purchasedGear = Array.isArray(payload.purchasedGear) ? payload.purchasedGear : [];
  if (purchasedGear.length > 0) {
    const itemFlags = isD200 ? {} : { [MODULE_ID]: { disable10x: true } };
    for (const g of purchasedGear) {
      if (!g) continue;
      const equipped = g.equipped !== false;
      const qty = Math.max(1, Number(g.qty || 1));
      const priceGp = computePlayerCartItemPrice({ ...g, qty: 1 });
      const enh = Math.max(0, Number(g.enh || 0));

      if (g.kind === "weapon") {
        const actId = foundry.utils.randomID(16);
        const displayName = `${enh > 0 ? `+${enh} ` : ""}${g.name}`;
        embeddedToCreate.push({
          name: displayName,
          type: "weapon",
          img: g.img || "icons/svg/sword.svg",
          system: {
            quantity: qty,
            equipped,
            proficient: true,
            enh: enh || null,
            price: { base: priceGp, unit: "gp" },
            identified: true,
            actions: [{
              _id: actId,
              name: "Attack",
              img: g.img || "icons/svg/sword.svg",
              activation: { type: "attack", cost: 1 },
              actionType: g.isRanged ? "rwak" : "mwak",
              damage: { parts: [{ formula: g.die || "1d8", types: ["slashing"] }] },
              ability: {
                attack: g.isRanged ? "dex" : "str",
                damage: g.isRanged ? (g.strMult ? "str" : "") : "str",
                damageMult: g.strMult ?? (g.isRanged ? 0 : 1),
                critRange: 20,
                critMult: 2
              }
            }]
          },
          flags: foundry.utils.deepClone(itemFlags)
        });
      } else if (g.kind === "armor" || g.kind === "shield") {
        const displayName = `${enh > 0 ? `+${enh} ` : ""}${g.name}`;
        embeddedToCreate.push({
          name: displayName,
          type: "equipment",
          img: g.img || "icons/equipment/chest/breastplate-layered-steel.webp",
          system: {
            subType: g.kind === "shield" ? "shield" : "armor",
            quantity: qty,
            equipped,
            proficient: true,
            price: { base: priceGp, unit: "gp" },
            identified: true,
            armor: {
              value: Number(g.acBase || 2),
              enh,
              dex: g.maxDex ?? null,
              acp: Number(g.acp || 0)
            }
          },
          flags: foundry.utils.deepClone(itemFlags)
        });
      } else if (g.kind === "magic") {
        const t = Math.max(1, Number(g.tier || 1));
        const tVal = isD200 ? t * 10 : t;
        const changes = [];
        let suffix = ` +${t}`;
        if (g.bonusType === "saveRes") changes.push({ _id: foundry.utils.randomID(8), formula: `${tVal}`, operator: "add", target: "allSavingThrows", type: "resist" });
        else if (g.bonusType === "deflect") changes.push({ _id: foundry.utils.randomID(8), formula: `${tVal}`, operator: "add", target: "ac", type: "deflection" });
        else if (g.bonusType === "natAc") changes.push({ _id: foundry.utils.randomID(8), formula: `${tVal}`, operator: "add", target: "nac", type: "enh" });
        else if (g.bonusType === "armorAc") changes.push({ _id: foundry.utils.randomID(8), formula: `${tVal}`, operator: "add", target: "aac", type: "base" });
        else if (String(g.bonusType || "").startsWith("ab_")) {
          const abKey = g.bonusType.slice(3);
          changes.push({ _id: foundry.utils.randomID(8), formula: `${tVal}`, operator: "add", target: abKey, type: "enh" });
        } else suffix = "";
        embeddedToCreate.push({
          name: `${g.name}${suffix}`,
          type: "equipment",
          img: g.img || "icons/svg/aura.svg",
          system: {
            subType: "wondrous",
            slot: g.slot || "slotless",
            quantity: qty,
            equipped,
            price: { base: priceGp, unit: "gp" },
            identified: true,
            changes
          },
          flags: isD200 ? { [MODULE_ID]: { is10xScaled: true } } : foundry.utils.deepClone(itemFlags)
        });
      } else {
        embeddedToCreate.push({
          name: g.name,
          type: g.type || (g.kind === "consumable" ? "consumable" : "loot"),
          img: g.img || "icons/svg/item-bag.svg",
          system: {
            quantity: qty,
            price: { base: priceGp, unit: "gp" },
            weight: { value: Number(g.weight || 1) },
            identified: true
          },
          flags: foundry.utils.deepClone(itemFlags)
        });
      }
    }
  } else {
    const kit = STARTER_KITS.find(k => k.id === payload.starterKitId);
    if (kit && kit.items.length > 0) {
      for (const gi of kit.items) {
        embeddedToCreate.push({
          name: gi.name,
          type: gi.type || "loot",
          img: gi.img || "icons/svg/item-bag.svg",
          system: {
            quantity: gi.qty || 1,
            price: { base: gi.price || 1, unit: "gp" },
            weight: { value: gi.weight || 1 },
            identified: true
          }
        });
      }
    }
  }

  if (embeddedToCreate.length > 0) {
    await actor.createEmbeddedDocuments("Item", embeddedToCreate);
  }

  // 5b. Post-creation archetype verification: remove any base class features PF1e v12 auto-added that are replaced!
  for (const cwa of classesWithArchetypes) {
    try {
      await removeReplacedActorFeatures(actor, cwa.archObjs, cwa.className);
    } catch (e) {
      console.warn(`[${MODULE_ID}] Post-creation archetype feature cleanup failed:`, e);
    }
  }

  // 6. Apply Granular Skill Ranks (PF1e v12 embedded skills AND legacy system.skills fallback)
  const skillRanksNative = payload.skillRanksNative || null;
  const skillRanks = payload.skillRanks || {};
  const customSubskills = payload.customSubskills || [];
  const skillItemUpdates = [];
  const legacySkillUpdates = {};
  const newCustomSkillDocs = [];

  const embeddedSkills = actor.itemTypes?.skill || [];
  const skillKeys = new Set([
    ...Object.keys(skillRanks),
    ...Object.keys(skillRanksNative || {})
  ]);
  for (const sId of skillKeys) {
    const rankScaled = skillRanksNative && skillRanksNative[sId] !== undefined
      ? Math.max(0, Math.floor(Number(skillRanksNative[sId] || 0)))
      : Math.max(0, Math.floor(Number(skillRanks[sId] || 0))) * scale;
    if (rankScaled <= 0) continue;
    const matchItem = embeddedSkills.find(s =>
      String(s.system?.identifier || "").toLowerCase() === sId.toLowerCase()
      || String(s.system?.fullIdentifier || "").toLowerCase() === sId.toLowerCase()
    );
    if (matchItem) {
      skillItemUpdates.push({ _id: matchItem.id, "system.rank": rankScaled });
    } else {
      legacySkillUpdates[`system.skills.${sId}.rank`] = rankScaled;
    }
  }

  for (const cs of customSubskills) {
    const rankScaled = cs.rankNative !== undefined
      ? Math.max(0, Math.floor(Number(cs.rankNative || 0)))
      : Math.max(0, Math.floor(Number(cs.rank || 0))) * scale;
    if (!cs.name?.trim()) continue;
    const meta = getSubskillMeta(cs.group);
    const ident = cs.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "custom";
    newCustomSkillDocs.push({
      name: `${meta.label} (${cs.name.trim()})`,
      type: "skill",
      img: "icons/tools/smithing/hammer-sledge-steel-grey.webp",
      system: {
        grouping: meta.pf1Grouping,
        identifier: ident,
        ability: meta.ability,
        rank: rankScaled,
        rt: meta.rt,
        background: meta.isBackground
      }
    });
  }

  if (skillItemUpdates.length > 0) {
    await actor.updateEmbeddedDocuments("Item", skillItemUpdates);
  }
  if (newCustomSkillDocs.length > 0) {
    await actor.createEmbeddedDocuments("Item", newCustomSkillDocs);
  }
  if (Object.keys(legacySkillUpdates).length > 0) {
    await actor.update(legacySkillUpdates);
  }

  // Clear any PF1e v12 fragile soft-migration state immediately on newly forged PCs
  try {
    const mig = globalThis.pf1?.migrations;
    if (mig?.migrateActor) await mig.migrateActor(actor);
    else if (mig?.migrateDocument) await mig.migrateDocument(actor);
  } catch (e) {}

  // 7. Assign created character to the owning player & clear their saved draft
  if (targetUser) {
    try {
      await targetUser.update({ character: actor.id });
      await targetUser.unsetFlag(MODULE_ID, "characterCreatorDraft");
      await targetUser.unsetFlag(MODULE_ID, "pendingCharacterSubmission");
    } catch (e) {
      console.warn(`[${MODULE_ID}] Could not assign character to user:`, e);
    }
  }

  return actor;
}

/**
 * Registers the Foundry Socket Listener (`module.pf1-altsheet-reworked`) so players
 * without `ACTOR_CREATE` permission can seamlessly create characters via the active GM.
 */
export function initCharacterCreatorSocket() {
  if (!game.socket) return;

  game.socket.on(`module.${MODULE_ID}`, async (msg) => {
    if (!msg || typeof msg !== "object") return;

    // GM handles player character creation requests
    if (msg.action === "createCharacterFromWizard" && game.user.isGM) {
      // Only let the primary active GM process the request to avoid duplicate actors
      const activeGms = game.users.filter(u => u.active && u.isGM).sort((a, b) => a.id.localeCompare(b.id));
      if (activeGms[0]?.id !== game.user.id) return;

      const cfg = getCreatorGmConfig();
      if (!cfg.enabled) {
        game.socket.emit(`module.${MODULE_ID}`, {
          action: "characterCreatedResult",
          userId: msg.userId,
          ok: false,
          error: "Character Creator is currently disabled by the GM."
        });
        return;
      }

      try {
        const actor = await finalizeActorCreationFromPayload(msg.payload, msg.userId);
        ui.notifications.info(`🧙 Created character "${actor.name}" for ${game.users.get(msg.userId)?.name || "player"}!`);
        game.socket.emit(`module.${MODULE_ID}`, {
          action: "characterCreatedResult",
          userId: msg.userId,
          ok: true,
          actorId: actor.id,
          actorName: actor.name
        });
      } catch (err) {
        console.error(`[${MODULE_ID}] GM Socket character creation failed:`, err);
        game.socket.emit(`module.${MODULE_ID}`, {
          action: "characterCreatedResult",
          userId: msg.userId,
          ok: false,
          error: err.message || "Unknown server error while creating character."
        });
      }
    }

    // Player receives confirmation & opens the Welcome Presentation
    if (msg.action === "characterCreatedResult" && msg.userId === game.user.id) {
      if (msg.ok) {
        ui.notifications.info(`🎉 Character "${msg.actorName}" created and assigned to you!`);
        const openCreators = Array.from(foundry.applications.instances.values()).filter(a => a instanceof CharacterCreatorApp);
        for (const app of openCreators) await app.close();

        const actor = game.actors.get(msg.actorId);
        const cfg = getCreatorGmConfig();
        if (cfg.enableWelcomeScreen !== false) {
          new WorldWelcomeApp(actor).render({ force: true });
        } else if (actor) {
          actor.sheet?.render(true);
        }
      } else {
        ui.notifications.error(`Character creation failed: ${msg.error || "Unknown error"}`);
      }
    }

    // Live "Ask GM Permission" One-Time Rule Bypass (Archetype Conflicts / Feat Prereqs)
    if (msg.action === "requestGmBypass" && game.user.isGM) {
      const activeGms = game.users.filter(u => u.active && u.isGM).sort((a, b) => a.id.localeCompare(b.id));
      if (activeGms[0]?.id !== game.user.id) return;

      const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      let approved = false;
      try {
        approved = await DialogV2.confirm({
          window: {
            title: `📨 Player Permission Request — ${msg.userName || "Player"}`,
            icon: "fas fa-gavel"
          },
          content: `
            <div style="display:flex; flex-direction:column; gap:8px; font-size:0.92em;">
              <p style="margin:0;"><strong>${esc(msg.userName || "A player")}</strong> is requesting a one-time rule exception:</p>
              <div style="padding:8px 10px; border-radius:6px; background:rgba(214,162,74,0.12); border-left:3px solid #d6a24a;">
                <div><strong>Type:</strong> ${msg.kind === "archetype" ? "Archetype Conflict Stacking" : "Feat Prerequisite Bypass"}</div>
                <div><strong>Selection:</strong> ${esc(msg.itemName)}</div>
                ${msg.reason ? `<div><strong>Blocked By:</strong> ${esc(msg.reason)}</div>` : ""}
                ${msg.details ? `<div style="margin-top:4px; color:#b8c2d4;">${esc(msg.details)}</div>` : ""}
              </div>
              <p style="margin:0; font-size:0.85em; color:#a8b2c2;">Allow this one-time exception for this character build?</p>
            </div>
          `,
          yes: { label: "✅ Approve One-Time Exception", icon: "fas fa-check" },
          no: { label: "🚫 Deny", icon: "fas fa-times" }
        });
      } catch (e) {
        approved = false;
      }

      game.socket.emit(`module.${MODULE_ID}`, {
        action: "gmBypassResult",
        requestId: msg.requestId,
        userId: msg.userId,
        approved: Boolean(approved),
        itemName: msg.itemName
      });
    }

    if (msg.action === "gmBypassResult" && msg.userId === game.user.id) {
      const resolver = _pendingGmBypassResolvers.get(msg.requestId);
      if (resolver) {
        _pendingGmBypassResolvers.delete(msg.requestId);
        resolver({
          approved: Boolean(msg.approved),
          message: msg.approved
            ? `✅ GM approved one-time exception for "${msg.itemName}"!`
            : `🚫 GM declined exception for "${msg.itemName}".`
        });
      }
    }
  });
}

/**
 * Custom GM Multi-Slide "Welcome to the World" Presentation shown after character creation.
 */
export class WorldWelcomeApp extends ApplicationV2 {
  constructor(actor = null, options = {}) {
    super(options);
    this.actor = actor;
    this.previewConfig = options.previewConfig || null;
    this.slideIdx = 0;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-world-welcome",
    window: {
      title: "🌍 Welcome to the World",
      icon: "fas fa-globe-americas",
      resizable: true
    },
    position: {
      width: 860,
      height: 620
    },
    classes: ["aeris-workshop-app", "aeris-welcome-app"]
  };

  async _prepareContext() {
    const cfg = this.previewConfig || getCreatorGmConfig();
    const slides = cfg.welcomeSlides?.length ? cfg.welcomeSlides : DEFAULT_CREATOR_GM_CONFIG.welcomeSlides;
    this.slideIdx = Math.max(0, Math.min(slides.length - 1, this.slideIdx));
    return {
      cfg,
      slides,
      slideIdx: this.slideIdx,
      currentSlide: slides[this.slideIdx],
      actor: this.actor
    };
  }

  async _renderHTML(data) {
    const { cfg, slides, slideIdx, currentSlide, actor } = data;
    const isLast = slideIdx >= slides.length - 1;
    const heroImg = currentSlide.img || cfg.welcomeBannerImg || "";

    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    wrapper.style.padding = "0";
    wrapper.style.gap = "0";
    wrapper.innerHTML = `
      <div style="position:relative; min-height:170px; background:${heroImg ? `linear-gradient(180deg, rgba(16,20,28,0.35), rgba(20,23,31,0.98)), url('${heroImg}') center/cover` : "linear-gradient(135deg, #273043, #14171f)"}; padding:22px 26px; display:flex; flex-direction:column; justify-content:flex-end; border-bottom:1px solid var(--aeris-accent);">
        <h1 style="margin:0; font-size:1.9em; color:var(--aeris-accent-strong); text-shadow:0 2px 8px rgba(0,0,0,0.8);">${cfg.welcomeTitle || "Welcome to the Realm"}</h1>
        <div style="font-size:0.98em; color:#dfe6f2; margin-top:4px;">${cfg.welcomeSubtitle || ""}${actor ? ` — Welcome, <strong>${actor.name}</strong>!` : ""}</div>
      </div>

      <div class="aeris-col-scroll" style="flex:1; padding:20px 26px;">
        <h2 style="margin:0 0 10px 0; color:var(--aeris-accent); border-bottom:1px solid var(--aeris-border); padding-bottom:6px;">
          ${currentSlide.title || `Slide ${slideIdx + 1}`}
        </h2>
        <div style="font-size:0.96em; line-height:1.65; color:var(--aeris-text);">
          ${currentSlide.body || ""}
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; padding:12px 20px; border-top:1px solid var(--aeris-border); background:var(--aeris-bg-panel);">
        <button type="button" id="welcome-prev-btn" class="aeris-btn-mini" style="padding:7px 14px;" ${slideIdx === 0 ? "disabled" : ""}>← Previous</button>
        <div style="display:flex; gap:6px; align-items:center;">
          ${slides.map((_, i) => `<span style="width:9px; height:9px; border-radius:50%; background:${i === slideIdx ? "var(--aeris-accent)" : "var(--aeris-border-strong)"};"></span>`).join("")}
        </div>
        ${isLast ? `
          <button type="button" id="welcome-finish-btn" class="aeris-btn-primary" style="padding:8px 18px;">⚔️ Begin Adventure</button>
        ` : `
          <button type="button" id="welcome-next-btn" class="aeris-btn-primary" style="padding:8px 18px;">Next Slide →</button>
        `}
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
    // Preserve scroll positions across re-renders (Archetype list, Feat list, Race/Class lists, Main pane!)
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

  _onRender() {
    const root = this.element;
    if (!root) return;

    // Restore scroll positions cleanly so toggling an archetype or skill never jumps to the top!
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

    // Bind universal floating hover previews across all selectable items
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
    root.querySelector("#welcome-prev-btn")?.addEventListener("click", () => {
      this.slideIdx = Math.max(0, this.slideIdx - 1);
      this.render();
    });
    root.querySelector("#welcome-next-btn")?.addEventListener("click", () => {
      this.slideIdx += 1;
      this.render();
    });
    root.querySelector("#welcome-finish-btn")?.addEventListener("click", async () => {
      await this.close();
      if (this.actor) this.actor.sheet?.render(true);
    });
  }
}

/**
 * Full-Screen D200 / Classic PF1e Character Creator ApplicationV2.
 */
export class CharacterCreatorApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    const gmCfg = getCreatorGmConfig();
    const savedDraft = game.user.getFlag(MODULE_ID, "characterCreatorDraft");

    this.step = savedDraft?.step || 1;
    const savedPayload = savedDraft?.draft || savedDraft?.state;
    this.draft = savedPayload
      ? foundry.utils.deepClone(savedPayload)
      : this._createInitialState(gmCfg);

    this.raceSearch = "";
    this.classSearch = "";
    this.classKindFilter = "all"; // "all" | "core" | "prestige" | "3pp"
    this.archSearch = "";
    this.optSearch = "";
    this.featSearch = "";
    this.featSourceFilter = "all";
    this.featKindFilter = "all"; // "all" | "feats" | "traits"
    this.traitCategoryFilter = "all";
    this.quirkCategoryFilter = "all";
    this.spellSearch = "";
    this.spellLevelFilter = "all";
    this.powerDisciplineFilter = "all";
    this.shopCat = "all";
    this.shopSearch = "";
    this.skillFilter = "all";
    this.selectedCasterClassName = "";
    this.editingLevelIdx = 0;

    // Migrate older drafts cleanly to per-method stat pools & Male/Female gender
    this._normalizeDraftStructure();

    this.compendiumRaces = [];
    this.compendiumClasses = [];
    this.compendiumFeats = [];
    this.compendiumTraits = [];
    this.compendiumSpells = [];
    this._packsLoaded = false;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-character-creator",
    window: {
      title: "🧙 PF1e D200 Master — Character Creator",
      icon: "fas fa-hat-wizard",
      resizable: true
    },
    position: {
      width: Math.min(1440, Math.max(1060, (typeof window !== "undefined" ? window.innerWidth - 60 : 1280))),
      height: Math.min(920, Math.max(700, (typeof window !== "undefined" ? window.innerHeight - 60 : 840)))
    },
    classes: ["aeris-workshop-app", "aeris-creator-app"]
  };

  _normalizeDraftStructure() {
    const d = this.draft;
    if (!d) return;
    if (!["Male", "Female"].includes(d.identity?.gender)) {
      d.identity = d.identity || {};
      d.identity.gender = "Male";
    }
    const emptyAssign = () => ({ str: "", dex: "", con: "", int: "", wis: "", cha: "" });
    if (!d.rolledPools || typeof d.rolledPools !== "object") {
      d.rolledPools = { roll_4d6_drop: [], roll_2d6_plus_6: [], roll_3d6: [], custom_roll: [] };
      if (Array.isArray(d.rolledPool) && d.rolledPool.length && d.rolledPools[d.statMethod]) {
        d.rolledPools[d.statMethod] = [...d.rolledPool];
      }
    } else if (!Array.isArray(d.rolledPools.custom_roll)) {
      d.rolledPools.custom_roll = [];
    }
    if (!d.rerollsByMethod || typeof d.rerollsByMethod !== "object") {
      d.rerollsByMethod = { roll_4d6_drop: 0, roll_2d6_plus_6: 0, roll_3d6: 0, custom_roll: 0 };
      if (Number(d.rerollsUsed) > 0 && d.rerollsByMethod[d.statMethod] !== undefined) {
        d.rerollsByMethod[d.statMethod] = Number(d.rerollsUsed);
      }
    } else if (d.rerollsByMethod.custom_roll === undefined) {
      d.rerollsByMethod.custom_roll = 0;
    }
    if (!d.poolAssignmentsByMethod || typeof d.poolAssignmentsByMethod !== "object") {
      d.poolAssignmentsByMethod = {
        roll_4d6_drop: emptyAssign(),
        roll_2d6_plus_6: emptyAssign(),
        roll_3d6: emptyAssign(),
        custom_roll: emptyAssign(),
        standard_array: emptyAssign()
      };
      if (d.poolAssignments && d.poolAssignmentsByMethod[d.statMethod]) {
        d.poolAssignmentsByMethod[d.statMethod] = { ...emptyAssign(), ...d.poolAssignments };
      }
    } else if (!d.poolAssignmentsByMethod.custom_roll) {
      d.poolAssignmentsByMethod.custom_roll = emptyAssign();
    }
    if (!d.archetypesByClass || typeof d.archetypesByClass !== "object") {
      d.archetypesByClass = {};
    }
    if (!d.classOptionsByClass || typeof d.classOptionsByClass !== "object") {
      d.classOptionsByClass = {};
    }
    if (!Array.isArray(d.purchasedGear)) {
      d.purchasedGear = [];
    }
    if (!Array.isArray(d.selectedQuirkIds)) {
      d.selectedQuirkIds = [];
    }
    if (!Array.isArray(d.draftedQuirkIds)) {
      d.draftedQuirkIds = [];
    }
    if (!d.gmApprovedBypasses || typeof d.gmApprovedBypasses !== "object") {
      d.gmApprovedBypasses = { archetypes: [], feats: [] };
    } else {
      if (!Array.isArray(d.gmApprovedBypasses.archetypes)) d.gmApprovedBypasses.archetypes = [];
      if (!Array.isArray(d.gmApprovedBypasses.feats)) d.gmApprovedBypasses.feats = [];
    }

    const scale = d.isD200 ? 10 : 1;
    // Migrate Point Buy / Manual base scores into granular `baseAbilitiesNative`
    if (!d.baseAbilitiesNative || typeof d.baseAbilitiesNative !== "object") {
      d.baseAbilitiesNative = {};
      for (const ab of ABILITIES) {
        d.baseAbilitiesNative[ab.key] = Math.round(Number(d.baseAbilities?.[ab.key] ?? 10) * scale);
      }
    }
    // Migrate levelPlan ASI into granular `asiSplit` (e.g. +7 DEX, +3 INT in D200!)
    if (Array.isArray(d.levelPlan)) {
      for (const lvl of d.levelPlan) {
        if (lvl.level % 4 === 0 && (!lvl.asiSplit || typeof lvl.asiSplit !== "object")) {
          lvl.asiSplit = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
          if (lvl.asiAbility && lvl.asiSplit[lvl.asiAbility] !== undefined) {
            lvl.asiSplit[lvl.asiAbility] = scale;
          }
        }
        if (lvl.hpRerollsUsed === undefined) lvl.hpRerollsUsed = 0;
      }
    }
    // Migrate skillRanks into granular `skillRanksNative`
    if (!d.skillRanksNative || typeof d.skillRanksNative !== "object") {
      d.skillRanksNative = {};
      for (const [k, v] of Object.entries(d.skillRanks || {})) {
        const n = Math.max(0, Math.floor(Number(v || 0)));
        if (n > 0) d.skillRanksNative[k] = n * scale;
      }
    }
    if (Array.isArray(d.customSubskills)) {
      for (const cs of d.customSubskills) {
        if (cs && cs.rankNative === undefined) {
          cs.rankNative = Math.max(0, Math.floor(Number(cs.rank || 0))) * scale;
        }
      }
    }
  }

  _createInitialState(gmCfg) {
    const startLvl = Math.max(1, Math.min(20, Number(gmCfg.minStartingLevel || 1)));
    const allowedMethods = this._getAllowedStatMethods(gmCfg);
    const defaultMethod = allowedMethods.includes(gmCfg.defaultStatMethod) ? gmCfg.defaultStatMethod : (allowedMethods[0] || "point_buy");
    const emptyAssign = () => ({ str: "", dex: "", con: "", int: "", wis: "", cha: "" });

    return {
      isD200: gmCfg.defaultD200Mode !== false,
      startingLevel: startLvl,
      identity: {
        name: "",
        portrait: "icons/svg/mystery-man.svg",
        alignment: gmCfg.allowedAlignments?.[0] || "ng",
        religion: "",
        gender: "Male",
        age: "",
        height: "",
        weight: "",
        hair: "",
        eyes: "",
        appearance: "",
        bio: ""
      },
      statMethod: defaultMethod,
      baseAbilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      baseAbilitiesNative: {
        str: gmCfg.defaultD200Mode !== false ? 100 : 10,
        dex: gmCfg.defaultD200Mode !== false ? 100 : 10,
        con: gmCfg.defaultD200Mode !== false ? 100 : 10,
        int: gmCfg.defaultD200Mode !== false ? 100 : 10,
        wis: gmCfg.defaultD200Mode !== false ? 100 : 10,
        cha: gmCfg.defaultD200Mode !== false ? 100 : 10
      },
      rolledPools: { roll_4d6_drop: [], roll_2d6_plus_6: [], roll_3d6: [], custom_roll: [] },
      rerollsByMethod: { roll_4d6_drop: 0, roll_2d6_plus_6: 0, roll_3d6: 0, custom_roll: 0 },
      poolAssignmentsByMethod: {
        roll_4d6_drop: emptyAssign(),
        roll_2d6_plus_6: emptyAssign(),
        roll_3d6: emptyAssign(),
        custom_roll: emptyAssign(),
        standard_array: emptyAssign()
      },
      race: null,
      levelPlan: Array.from({ length: startLvl }, (_, i) => ({
        level: i + 1,
        classDef: null,
        hpGained: 0,
        hpRolled: false,
        hpRerollsUsed: 0,
        favoredBonus: "hp",
        asiAbility: (i + 1) % 4 === 0 ? "str" : "",
        asiSplit: (i + 1) % 4 === 0 ? { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 } : null
      })),
      skillRanks: {},
      skillRanksNative: {},
      customSubskills: [],
      archetypesByClass: {},
      classOptionsByClass: {},
      gmApprovedBypasses: { archetypes: [], feats: [] },
      feats: [],
      selectedQuirkIds: [],
      draftedQuirkIds: [],
      spells: [],
      purchasedGear: [],
      starterKitId: "none"
    };
  }

  _getAllowedStatMethods(gmCfg) {
    const out = [];
    if (gmCfg.allowPointBuy !== false) out.push("point_buy");
    if (gmCfg.allow4d6Drop !== false) out.push("roll_4d6_drop");
    if (gmCfg.allow2d6Plus6 !== false) out.push("roll_2d6_plus_6");
    if (gmCfg.allow3d6 === true) out.push("roll_3d6");
    if (gmCfg.allowStandardArray !== false) out.push("standard_array");
    if (gmCfg.allowCustomRollFormula === true && String(gmCfg.customRollFormula || "").trim()) out.push("custom_roll");
    if (gmCfg.allowManualStats === true) out.push("manual");
    return out.length ? out : ["point_buy"];
  }

  async _ensureCompendiumsLoaded() {
    if (this._packsLoaded) return;
    const gmCfg = getCreatorGmConfig();
    const allowPack = (p) => String(p.collection || "").startsWith("pf1.") || isExternalPackEnabled(p.collection, gmCfg);
    const racePacks = CompendiumCache.resolvePacks(["pf1.races"], p => allowPack(p) && /race/i.test(`${p.collection} ${p.metadata.label}`));
    const classPacks = CompendiumCache.resolvePacks(["pf1.classes"], p => allowPack(p) && /class/i.test(`${p.collection} ${p.metadata.label}`) && !/abilit/i.test(p.collection));
    const featPacks = CompendiumCache.resolvePacks(["pf1.feats"], p => allowPack(p) && /feat/i.test(`${p.collection} ${p.metadata.label}`));
    const traitPacks = CompendiumCache.resolvePacks(["pf1.traits"], p => allowPack(p) && /trait/i.test(`${p.collection} ${p.metadata.label}`));
    const spellPacks = CompendiumCache.resolvePacks(["pf1.spells"], p => allowPack(p) && /spell/i.test(`${p.collection} ${p.metadata.label}`));

    const [races, classes, feats, traits, spells] = await Promise.all([
      CompendiumCache.getFilteredItems("creator:races", racePacks, e => e.type === "race"),
      CompendiumCache.getFilteredItems("creator:classes", classPacks, e => e.type === "class"),
      CompendiumCache.getFilteredItems("creator:feats", featPacks, e => e.type === "feat" && String(e.system?.subType || "").toLowerCase() !== "trait"),
      CompendiumCache.getFilteredItems("creator:traits", traitPacks, e => e.type === "feat"),
      CompendiumCache.getFilteredItems("creator:spells", spellPacks, e => e.type === "spell")
    ]);

    this.compendiumRaces = races.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumClasses = classes.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumFeats = feats.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumTraits = traits.map(t => ({ ...t, isTrait: true })).sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumSpells = spells.sort((a, b) => a.name.localeCompare(b.name));
    this._packsLoaded = true;
  }

  _syncLevelPlanLength() {
    const target = Math.max(1, Math.min(20, Number(this.draft.startingLevel || 1)));
    while (this.draft.levelPlan.length < target) {
      const lvlNum = this.draft.levelPlan.length + 1;
      const prevClass = this.draft.levelPlan[this.draft.levelPlan.length - 1]?.classDef || null;
      const gmCfg = getCreatorGmConfig();
      const autoHp = prevClass ? this._calcDefaultHpForLevel(prevClass.hd || 8, lvlNum, gmCfg.hpRule) : 0;
      this.draft.levelPlan.push({
        level: lvlNum,
        classDef: prevClass ? foundry.utils.deepClone(prevClass) : null,
        hpGained: autoHp,
        hpRolled: false,
        hpRerollsUsed: 0,
        favoredBonus: "hp",
        asiAbility: lvlNum % 4 === 0 ? "str" : "",
        asiSplit: lvlNum % 4 === 0 ? { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 } : null
      });
    }
    if (this.draft.levelPlan.length > target) {
      this.draft.levelPlan.length = target;
    }
    if (this.editingLevelIdx >= target) this.editingLevelIdx = target - 1;
  }

  _calcDefaultHpForLevel(hd, levelNum, hpRule) {
    const die = Number(hd || 8);
    if (levelNum === 1 || hpRule === "max") return die;
    if (hpRule === "half_plus_one") return Math.floor(die / 2) + 1;
    if (hpRule === "average") return Math.ceil((die + 1) / 2);
    return Math.floor(die / 2) + 1;
  }

  _computeDerivedStats(gmCfg) {
    const st = this.draft;
    const isD200 = Boolean(st.isD200);
    const scale = isD200 ? 10 : 1;

    // Resolve base abilities depending on method (each roll method has its own isolated pool & assignments!)
    this._normalizeDraftStructure();
    const allowedMethods = this._getAllowedStatMethods(gmCfg);
    if (!allowedMethods.includes(st.statMethod)) {
      st.statMethod = allowedMethods.includes(gmCfg.defaultStatMethod) ? gmCfg.defaultStatMethod : allowedMethods[0];
    }
    const base = { ...st.baseAbilities };
    const baseNative = {};
    const isPoolNative = (val) => isD200 && Number(val) > 25;

    if (["roll_4d6_drop", "roll_3d6", "roll_2d6_plus_6", "custom_roll", "standard_array"].includes(st.statMethod)) {
      const pool = st.statMethod === "standard_array"
        ? String(gmCfg.standardArrayCsv || "15,14,13,12,10,8").split(",").map(x => parseInt(x.trim(), 10)).filter(Number.isFinite).map(v => v * scale)
        : (st.rolledPools?.[st.statMethod] || []);
      const methodAssign = st.poolAssignmentsByMethod?.[st.statMethod] || {};
      for (const ab of ABILITIES) {
        const idx = methodAssign[ab.key];
        if (idx !== "" && idx !== undefined && pool[Number(idx)] !== undefined) {
          const rawV = Number(pool[Number(idx)]);
          // Support both new true-granular native D200 rolls (e.g. 157) AND legacy 1x pools (e.g. 15)
          baseNative[ab.key] = isD200 ? (rawV > 25 ? rawV : rawV * 10) : (rawV > 25 ? Math.round(rawV / 10) : rawV);
          base[ab.key] = baseNative[ab.key] / scale;
        } else {
          baseNative[ab.key] = 10 * scale;
          base[ab.key] = 10;
        }
      }
    } else if (st.statMethod === "manual") {
      for (const ab of ABILITIES) {
        const rawV = Number(st.baseAbilitiesNative?.[ab.key] ?? (Number(st.baseAbilities?.[ab.key] ?? 10) * scale));
        baseNative[ab.key] = isD200 ? rawV : (rawV > 30 ? Math.round(rawV / 10) : rawV);
        base[ab.key] = baseNative[ab.key] / scale;
      }
    } else {
      for (const ab of ABILITIES) {
        const rawNat = st.baseAbilitiesNative?.[ab.key];
        if (rawNat !== undefined && Number.isFinite(Number(rawNat))) {
          baseNative[ab.key] = isD200
            ? Math.round(Number(rawNat) > 25 ? Number(rawNat) : Number(rawNat) * 10)
            : Math.round(Number(rawNat) > 25 ? Number(rawNat) / 10 : Number(rawNat));
          base[ab.key] = baseNative[ab.key] / scale;
        } else {
          const v1x = Number(st.baseAbilities?.[ab.key] ?? 10);
          base[ab.key] = v1x;
          baseNative[ab.key] = Math.round(v1x * scale);
        }
      }
    }

    // Racial & Granular Split Level-up ASIs (e.g. +7 DEX & +3 INT at Level 4 in D200!)
    const racial = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    if (st.race?.mods) {
      for (const ab of ABILITIES) racial[ab.key] += Number(st.race.mods[ab.key] || 0);
    }
    if (st.race?.hasFlexPlus2 && st.race.flexAbility) {
      racial[st.race.flexAbility] += 2;
    }
    const asiNative = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    for (const lvl of st.levelPlan) {
      if (lvl.level % 4 !== 0) continue;
      if (lvl.asiSplit && typeof lvl.asiSplit === "object") {
        for (const ab of ABILITIES) {
          asiNative[ab.key] += Math.max(0, Math.round(Number(lvl.asiSplit[ab.key] || 0)));
        }
      } else if (lvl.asiAbility && asiNative[lvl.asiAbility] !== undefined) {
        asiNative[lvl.asiAbility] += scale;
      }
    }
    const asi = {};
    for (const ab of ABILITIES) asi[ab.key] = asiNative[ab.key] / scale;

    const basePlusAsi = {};
    const basePlusAsiNative = {};
    const finalAbilities = {};
    const finalAbilitiesNative = {};
    const finalMods = {};
    for (const ab of ABILITIES) {
      basePlusAsiNative[ab.key] = Math.round(baseNative[ab.key] + asiNative[ab.key]);
      finalAbilitiesNative[ab.key] = Math.round(baseNative[ab.key] + (racial[ab.key] * scale) + asiNative[ab.key]);
      basePlusAsi[ab.key] = basePlusAsiNative[ab.key] / scale;
      finalAbilities[ab.key] = finalAbilitiesNative[ab.key] / scale;
      finalMods[ab.key] = isD200
        ? Math.floor((finalAbilitiesNative[ab.key] - 100) / 2)
        : Math.floor((finalAbilitiesNative[ab.key] - 10) / 2);
    }

    // Point buy spent (native granular D200 or 1x classic)
    const pbBudgetNative = Number(gmCfg.pointBuyBudget || 20) * (isD200 ? 10 : 1);
    let pbSpentNative = 0;
    for (const ab of ABILITIES) {
      pbSpentNative += getPointBuyCostNative(baseNative[ab.key], isD200);
    }
    const pbSpent = isD200 ? Number((pbSpentNative / 10).toFixed(1)) : pbSpentNative;

    // Class aggregates (applying selected Archetype overrides live!)
    const classCounts = new Map();
    const archetypeConflicts = [];
    let totalHpScaled = 0;
    let totalSkillPoints = 0;
    let hasCaster = false;
    const classSkills = new Set();
    const intMod1x = Math.floor((finalAbilities.int - 10) / 2);

    const getEffDef = (rawDef) => {
      if (!rawDef) return rawDef;
      const archIds = st.archetypesByClass?.[rawDef.name] || [];
      const archObjs = archIds.map(id => getArchetypeById(id)).filter(Boolean);
      return applyArchetypeOverrides(rawDef, archObjs);
    };

    for (const lvl of st.levelPlan) {
      if (!lvl.classDef) continue;
      const effDef = getEffDef(lvl.classDef);
      const key = effDef.isCustom ? `custom:${effDef.name}` : `${effDef.pack}:${effDef.id}`;
      if (!classCounts.has(key)) classCounts.set(key, { def: effDef, levels: 0 });
      classCounts.get(key).levels += 1;

      if (effDef.isCaster) hasCaster = true;
      for (const [sk, ok] of Object.entries(effDef.classSkills || {})) {
        if (ok) classSkills.add(sk);
      }

      const hdRollNative = Number(lvl.hpGainedNative) > 0
        ? Math.round(Number(lvl.hpGainedNative))
        : Math.round(Number(lvl.hpGained || this._calcDefaultHpForLevel(effDef.hd || 8, lvl.level, gmCfg.hpRule)) * scale);
      const hpThis = Math.max(scale, hdRollNative + finalMods.con + (lvl.favoredBonus === "hp" ? scale : 0));
      totalHpScaled += hpThis;

      const skThisAdv = Math.max(1, Number(effDef.skillsPerLevel ?? 2) + intMod1x)
        + (lvl.favoredBonus === "skill" ? 1 : 0)
        + (st.race?.bonusSkillPerLvl ? 1 : 0);
      totalSkillPoints += skThisAdv;
    }

    const bgSkillsStatus = getBackgroundSkillsStatus(gmCfg);
    const adventureSkillPoints1x = totalSkillPoints;
    const backgroundSkillPoints1x = bgSkillsStatus.active ? (st.levelPlan.length * 2) : 0;
    totalSkillPoints = adventureSkillPoints1x + backgroundSkillPoints1x;

    let bab1x = 0;
    let fort1x = 0;
    let ref1x = 0;
    let will1x = 0;
    const casterClasses = [];
    for (const entry of classCounts.values()) {
      const archIds = st.archetypesByClass?.[entry.def.name] || [];
      const archObjs = archIds.map(id => getArchetypeById(id)).filter(Boolean);
      for (const c of checkArchetypeConflicts(archObjs)) {
        archetypeConflicts.push({ className: entry.def.name, ...c });
      }
      bab1x += calcBabForClass(entry.def.bab, entry.levels);
      fort1x += calcSaveForClass(entry.def.goodSaves?.fort, entry.levels);
      ref1x += calcSaveForClass(entry.def.goodSaves?.ref, entry.levels);
      will1x += calcSaveForClass(entry.def.goodSaves?.will, entry.levels);
      const maxSpellLvl = getMaxCastableSpellLevel(entry.def, entry.levels);
      if (maxSpellLvl >= 0) {
        casterClasses.push({
          name: entry.def.name,
          levels: entry.levels,
          maxSpellLevel: maxSpellLvl,
          castingAbility: entry.def.castingAbility || "int",
          powerSystem: entry.def.powerSystem || "spells",
          isCustom: Boolean(entry.def.isCustom)
        });
      }
    }
    hasCaster = casterClasses.length > 0;

    const skillPools = computeSkillPoolState({
      adventureEarnedNative: adventureSkillPoints1x * scale,
      backgroundEarnedNative: backgroundSkillPoints1x * scale,
      backgroundEnabled: bgSkillsStatus.active,
      coreRanksNative: st.skillRanksNative || {},
      customSubskills: st.customSubskills || [],
      scale
    });
    const totalSkillPointsNative = skillPools.totalEarnedNative;
    const totalSkillSpentNative = skillPools.totalSpentNative;
    const totalSkillSpent = totalSkillSpentNative / scale;

    const classLevelsByName = {};
    for (const entry of classCounts.values()) {
      const k = String(entry.def.name || "").toLowerCase();
      classLevelsByName[k] = (classLevelsByName[k] || 0) + entry.levels;
    }
    const maxCasterLevel = casterClasses.reduce((m, c) => Math.max(m, Number(c.levels || 0)), 0);

    const fighterLevels = Array.from(classCounts.values()).filter(c => /fighter/i.test(c.def.name)).reduce((a, c) => a + c.levels, 0);
    const fighterBonusFeats = fighterLevels > 0 ? (1 + Math.floor(fighterLevels / 2)) : 0;
    const totalFeatSlots = 1 + Math.floor(st.startingLevel / 2)
      + (st.race?.bonusFeat ? 1 : 0)
      + fighterBonusFeats
      + Number(gmCfg.extraStartingFeats || 0);

    const wblOrOverride = Number(gmCfg.startingGoldOverride || 0) > 0
      ? Number(gmCfg.startingGoldOverride)
      : (WBL_BY_LEVEL[st.startingLevel] || 150);
    const bonusGold = Math.max(0, Number(gmCfg.additionalStartingGold || 0));
    const baseGold = wblOrOverride + bonusGold;
    const purchasedCart = Array.isArray(st.purchasedGear) ? st.purchasedGear : [];
    const gearSpent = purchasedCart.length > 0
      ? Number(purchasedCart.reduce((acc, g) => acc + computePlayerCartItemPrice(g), 0).toFixed(2))
      : ((STARTER_KITS.find(k => k.id === st.starterKitId)?.cost) || 0);
    const remainingGold = Number((baseGold - gearSpent).toFixed(2));
    const previewAc = estimateEquippedAcPreview(purchasedCart, finalMods.dex, isD200);

    return {
      scale,
      base,
      baseNative,
      racial,
      asi,
      asiNative,
      basePlusAsi,
      basePlusAsiNative,
      finalAbilities,
      finalAbilitiesNative,
      finalMods,
      pbSpent,
      pbSpentNative,
      pbBudgetNative,
      pbRemaining: Number(gmCfg.pointBuyBudget || 20) - pbSpent,
      pbRemainingNative: pbBudgetNative - pbSpentNative,
      totalHp: totalHpScaled,
      bab: bab1x * scale,
      fort: fort1x * scale + finalMods.con,
      ref: ref1x * scale + finalMods.dex,
      will: will1x * scale + finalMods.wis,
      totalSkillPoints,
      totalSkillPointsNative,
      totalSkillSpent,
      totalSkillSpentNative,
      bgSkillsStatus,
      skillPools,
      classLevelsByName,
      maxCasterLevel,
      classSkills,
      hasCaster,
      casterClasses,
      archetypeConflicts,
      classSummary: Array.from(classCounts.values()).map(c => `${c.def.name} ${c.levels}`).join(" / ") || "None",
      totalFeatSlots,
      wblOrOverride,
      bonusGold,
      baseGold,
      gearSpent,
      remainingGold,
      previewAc
    };
  }

  async _saveDraft({ silent = false } = {}) {
    await game.user.setFlag(MODULE_ID, "characterCreatorDraft", {
      step: this.step,
      savedAt: Date.now(),
      state: this.draft
    });
    if (!silent) ui.notifications.info("💾 Character Creator progress saved! You can resume anytime.");
  }

  async _prepareContext() {
    await this._ensureCompendiumsLoaded();
    this._syncLevelPlanLength();
    const gmCfg = getCreatorGmConfig();
    if (!gmCfg.allowPlayerModeToggle && !game.user.isGM) {
      this.draft.isD200 = gmCfg.defaultD200Mode !== false;
    }
    const derived = this._computeDerivedStats(gmCfg);
    const allowedRaces = this.compendiumRaces.filter(r => isRaceAllowedByGm(r, gmCfg));

    // Merge Core PF1e Compendium Classes + Enabled Expansion Pack Classes (deduping exact names)
    const compClassNames = new Set(this.compendiumClasses.map(c => normalizeEntityKey(c.name)));
    const packClasses = getEnabledExpansionClasses(gmCfg).filter(c => !compClassNames.has(normalizeEntityKey(c.name)));
    const mergedClasses = [...this.compendiumClasses, ...packClasses].sort((a, b) => a.name.localeCompare(b.name));
    const allowedClasses = mergedClasses.filter(c => isClassAllowedByGm(c, gmCfg));

    // Merge Core PF1e Compendium Feats + Enabled Expansion Pack Feats (deduping exact names)
    const compFeatNames = new Set(this.compendiumFeats.map(f => normalizeEntityKey(f.name)));
    const packFeats = getEnabledPackFeats(gmCfg).filter(f => !compFeatNames.has(normalizeEntityKey(f.name)));
    const mergedFeats = [...this.compendiumFeats, ...packFeats].sort((a, b) => a.name.localeCompare(b.name));
    const allowedFeats = mergedFeats.filter(f => isFeatAllowedByGm(f, gmCfg));

    // Merge Core PF1e Traits Compendium + Built-in 115+ Official Paizo Traits Library (deduping exact names)
    const compTraitNames = new Set((this.compendiumTraits || []).map(t => normalizeEntityKey(t.name)));
    const builtinTraits = PAIZO_TRAITS_LIBRARY
      .filter(t => !compTraitNames.has(normalizeEntityKey(t.name)))
      .map(t => ({
        ...t,
        _id: t.id,
        _packCollection: "pack:paizo-traits",
        _isPackEntry: true,
        _packId: "paizo-traits",
        _packShortName: `Trait · ${t.traitCategory.toUpperCase()}`
      }));
    const mergedTraits = [...(this.compendiumTraits || []), ...builtinTraits].sort((a, b) => a.name.localeCompare(b.name));

    return {
      gmCfg,
      isGM: game.user.isGM,
      step: this.step,
      state: this.draft,
      derived,
      allowedStatMethods: this._getAllowedStatMethods(gmCfg),
      races: allowedRaces,
      totalCompendiumRaces: this.compendiumRaces.length,
      classes: allowedClasses,
      totalCompendiumClasses: mergedClasses.length,
      feats: allowedFeats,
      traits: mergedTraits,
      totalCompendiumFeats: mergedFeats.length,
      spells: this.compendiumSpells,
      packSummaries: getPackSummaries(gmCfg),
      editingLevelIdx: this.editingLevelIdx
    };
  }

  async _renderHTML(data) {
    const { gmCfg, isGM, step, state, derived, allowedStatMethods } = data;
    const st = state;

    const stepsMeta = [
      { num: 1, icon: "🪪", label: "Identity & Rules", ok: Boolean(st.identity.name?.trim()) },
      { num: 2, icon: "📊", label: "Ability Scores", ok: st.statMethod !== "point_buy" || derived.pbRemainingNative >= 0 },
      { num: 3, icon: "🧬", label: "Race / Heritage", ok: Boolean(st.race) },
      { num: 4, icon: "⚔️", label: "Classes (Per-Level)", ok: st.levelPlan.every(l => Boolean(l.classDef)) },
      { num: 5, icon: "🎯", label: "Skills", ok: derived.skillPools.valid },
      { num: 6, icon: "🏅", label: "Feats & Traits", ok: true },
      { num: 7, icon: "✨", label: derived.hasCaster ? (() => {
        const sysSet = new Set(derived.casterClasses.map(c => c.powerSystem || "spells"));
        if (sysSet.size === 1) {
          const only = Array.from(sysSet)[0];
          return POWER_SYSTEM_META[only]?.plural || "Spells";
        }
        return "Spells & Powers";
      })() : "Spells / Powers", ok: true, disabled: !derived.hasCaster },
      { num: 8, icon: "🎒", label: "Gear & Wealth", ok: true },
      { num: 9, icon: "📜", label: "Review & Create", ok: Boolean(st.identity.name?.trim() && st.race && st.levelPlan.every(l => l.classDef)) }
    ];

    let bodyHtml = "";

    // ── STEP 1: RULESET, IDENTITY, PORTRAIT & BIO ──
    if (step === 1) {
      const allowedAligns = ALIGNMENTS.filter(a => (gmCfg.allowedAlignments || []).includes(a.key));
      bodyHtml = `
        <div class="aeris-section-title">Step 1: Ruleset, Character Identity &amp; Appearance</div>
        <div style="display:grid; grid-template-columns: 180px 1fr; gap:14px; align-items:start;">
          <div class="aeris-card" style="display:flex; flex-direction:column; align-items:center; gap:8px;">
            <img id="cc-portrait-preview" src="${st.identity.portrait || "icons/svg/mystery-man.svg"}" style="width:144px; height:144px; object-fit:cover; border-radius:8px; border:2px solid var(--aeris-accent);" />
            <button type="button" id="cc-pick-portrait-btn" class="aeris-btn-mini" style="width:100%;">🖼️ Choose Portrait</button>
            <input type="text" id="cc-portrait-url" value="${st.identity.portrait || ""}" placeholder="Image URL / Path" style="width:100%; font-size:0.78em;">
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            <div class="aeris-card" style="display:grid; grid-template-columns: 1.4fr 0.7fr 1fr; gap:10px; align-items:end;">
              <div>
                <label class="aeris-field-label">Character Name *</label>
                <input type="text" id="cc-name" value="${st.identity.name || ""}" placeholder="Enter character name..." style="width:100%;">
              </div>
              <div>
                <label class="aeris-field-label">Starting Level (${gmCfg.minStartingLevel}–${gmCfg.maxStartingLevel})</label>
                <input type="number" id="cc-start-level" value="${st.startingLevel}" min="${gmCfg.minStartingLevel}" max="${gmCfg.maxStartingLevel}" ${gmCfg.minStartingLevel === gmCfg.maxStartingLevel && !isGM ? "disabled" : ""} style="width:100%;">
              </div>
              <label style="display:flex; align-items:center; gap:6px; cursor:pointer; padding-bottom:5px; font-weight:700; color:var(--aeris-accent-strong);">
                <input type="checkbox" id="cc-d200-mode" ${st.isD200 ? "checked" : ""} ${!gmCfg.allowPlayerModeToggle && !isGM ? "disabled" : ""}>
                <span>D200 10x System <span style="font-weight:400; color:var(--aeris-text-muted); font-size:0.85em;">(Uncheck for PF1e)</span></span>
              </label>
            </div>

            <div class="aeris-card" style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
              <div>
                <label class="aeris-field-label">Alignment</label>
                <select id="cc-alignment" style="width:100%;">
                  ${allowedAligns.map(a => `<option value="${a.key}" ${st.identity.alignment === a.key ? "selected" : ""}>${a.label}</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="aeris-field-label">Deity / Religion</label>
                <input type="text" id="cc-religion" value="${st.identity.religion || ""}" placeholder="e.g. Torag, Desna, None" style="width:100%;">
              </div>
              <div>
                <label class="aeris-field-label">Gender</label>
                <select id="cc-gender" style="width:100%;">
                  <option value="Male" ${st.identity.gender !== "Female" ? "selected" : ""}>Male</option>
                  <option value="Female" ${st.identity.gender === "Female" ? "selected" : ""}>Female</option>
                </select>
              </div>
              <div><label class="aeris-field-label">Age</label><input type="text" id="cc-age" value="${st.identity.age || ""}" placeholder="e.g. 24" style="width:100%;"></div>
              <div><label class="aeris-field-label">Height</label><input type="text" id="cc-height" value="${st.identity.height || ""}" placeholder="e.g. 5'10&quot;" style="width:100%;"></div>
              <div><label class="aeris-field-label">Weight</label><input type="text" id="cc-weight" value="${st.identity.weight || ""}" placeholder="e.g. 175 lbs" style="width:100%;"></div>
              <div><label class="aeris-field-label">Hair</label><input type="text" id="cc-hair" value="${st.identity.hair || ""}" placeholder="e.g. Raven Black" style="width:100%;"></div>
              <div><label class="aeris-field-label">Eyes</label><input type="text" id="cc-eyes" value="${st.identity.eyes || ""}" placeholder="e.g. Amber" style="width:100%;"></div>
              <div><label class="aeris-field-label">Distinguishing Features</label><input type="text" id="cc-appearance" value="${st.identity.appearance || ""}" placeholder="Scars, tattoos, attire..." style="width:100%;"></div>
            </div>

            <div class="aeris-card">
              <label class="aeris-field-label">Character Biography &amp; Backstory</label>
              <textarea id="cc-bio" rows="5" placeholder="Write your character's origin, personality, and motivations..." style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:7px; resize:vertical;">${st.identity.bio || ""}</textarea>
            </div>
          </div>
        </div>
      `;
    }

    // ── STEP 2: ABILITY SCORES ──
    else if (step === 2) {
      const scale = st.isD200 ? 10 : 1;
      const granularPb = st.isD200 && gmCfg.allowGranularPointBuy !== false;
      const stdArrayNums = String(gmCfg.standardArrayCsv || "15,14,13,12,10,8").split(",").map(x => parseInt(x.trim(), 10)).filter(Number.isFinite);
      const stdArrayDisplay = stdArrayNums.map(n => n * scale).join(", ");
      const methodLabels = {
        point_buy: granularPb ? `Granular Point Buy (${derived.pbBudgetNative} D200 pts)` : `Point Buy (${gmCfg.pointBuyBudget} pts)`,
        roll_4d6_drop: st.isD200 ? "Roll 4d60 Drop Lowest (Granular)" : "Roll 4d6 Drop Lowest",
        roll_2d6_plus_6: st.isD200 ? "Roll 2d60 + 60 (Heroic Granular)" : "Roll 2d6 + 6 (Heroic)",
        roll_3d6: st.isD200 ? "Roll 3d60 (Classic Granular)" : "Roll 3d6 (Classic)",
        custom_roll: `GM Custom Formula (${gmCfg.customRollFormula || "4d60kh3"})`,
        standard_array: `Standard Array (${stdArrayDisplay})`,
        manual: "Manual / Granular Entry"
      };
      const isRollMethod = ["roll_4d6_drop", "roll_2d6_plus_6", "roll_3d6", "custom_roll"].includes(st.statMethod);
      const isPoolMethod = isRollMethod || st.statMethod === "standard_array";
      const rawPool = st.statMethod === "standard_array"
        ? stdArrayNums.map(v => v * scale)
        : (st.rolledPools?.[st.statMethod] || []);
      const methodPoolNative = rawPool.map(v => st.isD200 ? (v > 25 ? Math.round(v) : v * 10) : (v > 25 ? Math.round(v / 10) : v));
      const methodAssign = st.poolAssignmentsByMethod?.[st.statMethod] || {};
      const methodRerolls = Number(st.rerollsByMethod?.[st.statMethod] || 0);
      const highestRolled1x = methodPoolNative.length ? Math.max(...methodPoolNative) / scale : 0;
      const totalMod1x = methodPoolNative.reduce((acc, v) => acc + Math.floor(((v / scale) - 10) / 2), 0);
      const lowRollQualifies = !gmCfg.rerollOnlyIfLow || methodPoolNative.length === 0
        || highestRolled1x <= Number(gmCfg.rerollMinHighestStat ?? 14) || totalMod1x <= 0;
      const canRoll = isRollMethod
        && (methodPoolNative.length === 0 || (methodRerolls < Number(gmCfg.maxStatRerolls ?? 2) && lowRollQualifies) || isGM);

      bodyHtml = `
        <div class="aeris-section-title">Step 2: Ability Score Generation (${st.isD200 ? "D200 10x — True Granular Base 100 Scale" : "Classic PF1e — Base 10 Scale"})</div>
        <div class="aeris-card" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <div style="min-width:260px;">
            <label class="aeris-field-label">Generation Method (GM Approved)</label>
            <select id="cc-stat-method" style="width:100%;">
              ${allowedStatMethods.map(m => `<option value="${m}" ${st.statMethod === m ? "selected" : ""}>${methodLabels[m] || m}</option>`).join("")}
            </select>
          </div>
          ${st.statMethod === "point_buy" ? `
            <div class="aeris-count-pill" style="font-size:0.95em; padding:6px 14px; color:${derived.pbRemainingNative < 0 ? "var(--aeris-danger)" : "var(--aeris-success)"};">
              Points Remaining: ${granularPb ? `${derived.pbRemainingNative} / ${derived.pbBudgetNative} D200 pts` : `${derived.pbRemaining} / ${gmCfg.pointBuyBudget} pts`}
            </div>
          ` : isRollMethod ? `
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <button type="button" id="cc-roll-stats-btn" class="aeris-btn-primary" style="padding:7px 14px;" ${!canRoll ? "disabled" : ""}>
                🎲 ${methodPoolNative.length ? `Reroll ${methodLabels[st.statMethod]} (${isGM ? "GM Unlimited" : `${methodRerolls}/${gmCfg.maxStatRerolls}`})` : `Roll ${methodLabels[st.statMethod]}`}
              </button>
              ${methodPoolNative.length ? `<span class="aeris-count-pill">Rolled: ${methodPoolNative.join(", ")}</span>` : ""}
              ${methodPoolNative.length && gmCfg.rerollOnlyIfLow && !lowRollQualifies && !isGM ? `<span style="font-size:0.78em; color:var(--aeris-text-muted);">Rerolls locked (highest roll &gt; ${Number(gmCfg.rerollMinHighestStat ?? 14) * scale})</span>` : ""}
            </div>
          ` : ""}
        </div>

        <div class="aeris-card">
          <div style="display:grid; grid-template-columns: 1.2fr 1.6fr 0.65fr 0.65fr 0.75fr 0.85fr; gap:8px; padding-bottom:6px; border-bottom:1px solid var(--aeris-border); font-size:0.78em; font-weight:700; color:var(--aeris-text-muted); text-transform:uppercase;">
            <div>Ability</div><div>Base Score${st.isD200 ? " (Granular)" : ""}</div><div>Racial</div><div>Level ASI</div><div>Total${st.isD200 ? " (D200)" : ""}</div><div>${st.isD200 ? "D200 Mod" : "PF1e Mod"}</div>
          </div>
          ${ABILITIES.map(ab => {
            const baseVal = derived.base[ab.key];
            const baseDisp = Math.round(derived.baseNative[ab.key]);
            const racDisp = derived.racial[ab.key] * scale;
            const asiDisp = Math.round(derived.asiNative[ab.key] || 0);
            const totDisp = Math.round(derived.finalAbilitiesNative[ab.key]);
            const modVal = derived.finalMods[ab.key];
            const minNat = Number(gmCfg.pointBuyMin ?? 7) * scale;
            const maxNat = Number(gmCfg.pointBuyMax ?? 18) * scale;
            const costDisp = getPointBuyCostNative(baseDisp, st.isD200);

            let baseControl = "";
            if (st.statMethod === "point_buy") {
              baseControl = granularPb ? `
                <div style="display:flex; align-items:center; gap:4px; flex-wrap:wrap;">
                  <button type="button" class="cc-stat-step aeris-btn-mini" data-ab="${ab.key}" data-delta="-10" ${baseDisp <= minNat ? "disabled" : ""} style="padding:2px 5px; font-size:0.75em;">−10</button>
                  <button type="button" class="cc-stat-step aeris-btn-mini" data-ab="${ab.key}" data-delta="-1" ${baseDisp <= minNat ? "disabled" : ""} style="padding:2px 6px;">−1</button>
                  <strong style="min-width:34px; text-align:center;">${baseDisp}</strong>
                  <button type="button" class="cc-stat-step aeris-btn-mini" data-ab="${ab.key}" data-delta="1" ${baseDisp >= maxNat ? "disabled" : ""} style="padding:2px 6px;">+1</button>
                  <button type="button" class="cc-stat-step aeris-btn-mini" data-ab="${ab.key}" data-delta="10" ${baseDisp >= maxNat ? "disabled" : ""} style="padding:2px 5px; font-size:0.75em;">+10</button>
                  <span style="font-size:0.75em; color:var(--aeris-text-muted);">(${costDisp} pts)</span>
                </div>
              ` : `
                <div style="display:flex; align-items:center; gap:6px;">
                  <button type="button" class="cc-stat-step aeris-btn-mini" data-ab="${ab.key}" data-delta="${-scale}" ${baseVal <= gmCfg.pointBuyMin ? "disabled" : ""}>−</button>
                  <strong style="min-width:34px; text-align:center;">${baseDisp}</strong>
                  <button type="button" class="cc-stat-step aeris-btn-mini" data-ab="${ab.key}" data-delta="${scale}" ${baseVal >= gmCfg.pointBuyMax ? "disabled" : ""}>+</button>
                  <span style="font-size:0.78em; color:var(--aeris-text-muted);">(${POINT_BUY_COSTS[Math.round(baseVal)] ?? 0} pts)</span>
                </div>
              `;
            } else if (isPoolMethod) {
              const assignedIdx = methodAssign[ab.key] ?? "";
              baseControl = `
                <select class="cc-pool-assign" data-ab="${ab.key}" style="width:100%;">
                  <option value="">-- Assign --</option>
                  ${methodPoolNative.map((val, idx) => {
                    const usedByOther = Object.entries(methodAssign).some(([k, v]) => k !== ab.key && String(v) === String(idx));
                    return `<option value="${idx}" ${String(assignedIdx) === String(idx) ? "selected" : ""} ${usedByOther ? "disabled" : ""}>${val}${usedByOther ? " (Used)" : ""}</option>`;
                  }).join("")}
                </select>
              `;
            } else {
              baseControl = `<input type="number" class="cc-manual-stat" data-ab="${ab.key}" value="${baseDisp}" min="${3 * scale}" max="${30 * scale}" step="1" style="width:88px;">`;
            }

            return `
              <div style="display:grid; grid-template-columns: 1.2fr 1.6fr 0.65fr 0.65fr 0.75fr 0.85fr; gap:8px; align-items:center; padding:8px 0; border-bottom:1px solid rgba(255,255,255,0.05);">
                <strong>${ab.label} (${ab.key.toUpperCase()})</strong>
                <div>${baseControl}</div>
                <span style="color:${racDisp > 0 ? "var(--aeris-success)" : racDisp < 0 ? "var(--aeris-danger)" : "var(--aeris-text-muted)"};">${racDisp >= 0 ? `+${racDisp}` : racDisp}</span>
                <span style="color:${asiDisp > 0 ? "var(--aeris-accent-strong)" : "var(--aeris-text-muted)"};">+${asiDisp}</span>
                <strong style="font-size:1.1em;">${totDisp}</strong>
                <strong style="font-size:1.1em; color:${modVal >= 0 ? "var(--aeris-success)" : "var(--aeris-danger)"};">${modVal >= 0 ? `+${modVal}` : modVal}</strong>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    // ── STEP 3: RACE (COMPENDIUM OR CUSTOM) ──
    else if (step === 3) {
      const scale = st.isD200 ? 10 : 1;
      const term = (this.raceSearch || "").trim().toLowerCase();
      const filteredRaces = term
        ? data.races.filter(r => r.name.toLowerCase().includes(term))
        : data.races;
      const restrictedRaceNote = data.races.length < data.totalCompendiumRaces
        ? ` <span style="font-size:0.78em; color:var(--aeris-text-muted); font-weight:400;">(${data.races.length}/${data.totalCompendiumRaces} allowed by GM)</span>`
        : "";

      bodyHtml = `
        <div class="aeris-section-title">Step 3: Choose Race / Heritage${restrictedRaceNote}</div>
        <div class="aeris-columns" style="min-height:480px;">
          <div class="aeris-col aeris-panel" style="flex:1;">
            <div class="aeris-search-wrap">
              <input type="text" id="cc-race-search" value="${this.raceSearch}" placeholder="🔍 Search GM-allowed races...">
              <span class="aeris-count-pill">${filteredRaces.length}</span>
            </div>
            ${gmCfg.allowCustomRace !== false ? `
              <button type="button" id="cc-custom-race-btn" class="aeris-btn-mini" style="padding:6px 10px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">✨ Create Custom Race</button>
            ` : ""}
            <div class="aeris-list" data-scroll-key="race-list">
              ${filteredRaces.map(r => `
                <div class="aeris-list-row cc-race-row ${!st.race?.isCustom && st.race?.id === r._id ? "selected" : ""}" data-id="${r._id}" data-pack="${r._packCollection}" data-preview-title="${String(r.name).replace(/"/g, "&quot;")}" data-preview-meta="PF1e Race · ${classifyRaceCategory(r).toUpperCase()}" data-preview-pack="${r._packCollection}" data-preview-id="${r._id}">
                  <img src="${r.img || "icons/svg/mystery-man.svg"}" width="26" height="26" loading="lazy" />
                  <div class="aeris-row-main"><span class="aeris-row-title">${r.name}</span></div>
                </div>
              `).join("") || '<div class="aeris-empty-state">No allowed races match your search.</div>'}
            </div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            ${st.race ? (st.race.isCustom ? `
              <div class="aeris-section-title">Custom Race Builder</div>
              <div style="display:grid; grid-template-columns: 1.4fr 0.8fr 0.8fr; gap:8px;">
                <div><label class="aeris-field-label">Race Name</label><input type="text" id="cc-cr-name" value="${st.race.name || ""}"></div>
                <div>
                  <label class="aeris-field-label">Size</label>
                  <select id="cc-cr-size">
                    <option value="tiny" ${st.race.size === "tiny" ? "selected" : ""}>Tiny</option>
                    <option value="sm" ${st.race.size === "sm" ? "selected" : ""}>Small</option>
                    <option value="med" ${st.race.size === "med" ? "selected" : ""}>Medium</option>
                    <option value="lg" ${st.race.size === "lg" ? "selected" : ""}>Large</option>
                  </select>
                </div>
                <div><label class="aeris-field-label">Speed (ft)</label><input type="number" id="cc-cr-speed" value="${st.race.speed || 30}" min="10" max="60" step="5"></div>
              </div>
              <div class="aeris-card">
                <label class="aeris-field-label">Racial Ability Modifiers (${st.isD200 ? "D200 10x — e.g. +20 / -20" : "PF1e — e.g. +2 / -2"})</label>
                <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:6px;">
                  ${ABILITIES.map(ab => `
                    <div><label class="aeris-field-label">${ab.key.toUpperCase()}</label><input type="number" class="cc-cr-mod" data-ab="${ab.key}" value="${(st.race.mods?.[ab.key] || 0) * scale}" min="${-6 * scale}" max="${6 * scale}" step="${scale}"></div>
                  `).join("")}
                </div>
              </div>
              <div style="display:flex; gap:14px;">
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="cc-cr-bfeat" ${st.race.bonusFeat ? "checked" : ""}> Bonus Feat at L1</label>
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="cc-cr-bskill" ${st.race.bonusSkillPerLvl ? "checked" : ""}> +${1 * scale} Skill Rank${scale > 1 ? "s" : ""} / Level</label>
              </div>
              <div><label class="aeris-field-label">Languages</label><input type="text" id="cc-cr-lang" value="${st.race.languages || "Common"}"></div>
              <div><label class="aeris-field-label">Racial Traits &amp; Special Abilities</label><textarea id="cc-cr-traits" rows="4" style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:6px;">${st.race.traits || ""}</textarea></div>
            ` : `
              <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
                <img src="${st.race.img || "icons/svg/mystery-man.svg"}" width="42" height="42" style="border-radius:6px; border:1px solid var(--aeris-accent);" />
                <div>
                  <strong style="font-size:1.15em; color:var(--aeris-accent-strong);">${st.race.name}</strong>
                  <div style="font-size:0.84em; color:var(--aeris-text-muted);">Compendium Race · Size: ${st.race.size || "Medium"} · Speed: ${st.race.speed || 30} ft</div>
                </div>
              </div>
              ${st.race.hasFlexPlus2 ? `
                <div class="aeris-callout">
                  <label class="aeris-field-label" style="color:var(--aeris-accent-strong);">Flexible Racial +${2 * scale} Ability Bonus</label>
                  <select id="cc-race-flex-ab" style="width:100%;">
                    ${ABILITIES.map(ab => `<option value="${ab.key}" ${st.race.flexAbility === ab.key ? "selected" : ""}>+${2 * scale} ${ab.label}</option>`).join("")}
                  </select>
                </div>
              ` : `
                <div class="aeris-card">
                  <label class="aeris-field-label">Racial Ability Modifiers${st.isD200 ? " (D200 10x)" : ""}</label>
                  <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    ${ABILITIES.filter(ab => Number(st.race.mods?.[ab.key] || 0) !== 0).map(ab => {
                      const mv = Number(st.race.mods[ab.key]) * scale;
                      return `<span class="aeris-price-badge">${ab.key.toUpperCase()} ${mv > 0 ? "+" : ""}${mv}</span>`;
                    }).join("") || '<span style="color:var(--aeris-text-muted);">No fixed modifiers</span>'}
                  </div>
                </div>
              `}
              <div class="aeris-card" style="font-size:0.85em; line-height:1.5; max-height:260px; overflow-y:auto;">
                ${st.race.descHtml || "<p>Selected from the Pathfinder 1e Races compendium.</p>"}
              </div>
            `) : '<div class="aeris-empty-state" style="margin-top:60px;">Select a Race from the compendium on the left, or click "Create Custom Race".</div>'}
          </div>
        </div>
      `;
    }

    // ── STEP 4: PER-LEVEL CLASS PROGRESSION + PRESTIGE + ARCHETYPES + CLASS OPTIONS ──
    else if (step === 4) {
      const scale = st.isD200 ? 10 : 1;
      const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      const term = (this.classSearch || "").trim().toLowerCase();
      const filteredClasses = data.classes.filter(c => {
        if (term && !c.name.toLowerCase().includes(term) && !String(c._packShortName || "").toLowerCase().includes(term)) return false;
        const info = classifyClassEntry(c);
        if (this.classKindFilter === "core") return !info.isPrestige && !c.is3pp && info.category !== "3pp";
        if (this.classKindFilter === "prestige") return info.isPrestige;
        if (this.classKindFilter === "3pp") return Boolean(c.is3pp || info.category === "3pp");
        return true;
      });
      const restrictedClassNote = data.classes.length < data.totalCompendiumClasses
        ? ` · ${data.classes.length}/${data.totalCompendiumClasses} GM-allowed`
        : "";
      const curLvl = st.levelPlan[this.editingLevelIdx] || st.levelPlan[0];
      const existingClasses = [];
      const seenC = new Set();
      for (const l of st.levelPlan) {
        if (!l.classDef) continue;
        const k = l.classDef.isCustom ? `custom:${l.classDef.name}` : `${l.classDef.pack}:${l.classDef.id}`;
        if (!seenC.has(k)) { seenC.add(k); existingClasses.push(l.classDef); }
      }
      const canMulticlass = gmCfg.allowMulticlassing !== false || this.editingLevelIdx === 0 || existingClasses.length === 0;

      // Archetypes & Class Options for the currently selected class
      const curClassName = curLvl.classDef?.name || "";
      const availArchs = curClassName ? getArchetypesForClass(curClassName, gmCfg) : [];
      const selectedArchIds = curClassName ? (st.archetypesByClass?.[curClassName] || []) : [];
      const selectedArchObjs = selectedArchIds.map(id => getArchetypeById(id)).filter(Boolean);
      const curArchConflicts = checkArchetypeConflicts(selectedArchObjs);
      const effCurDef = curLvl.classDef ? applyArchetypeOverrides(curLvl.classDef, selectedArchObjs) : null;

      const archTerm = (this.archSearch || "").trim().toLowerCase();
      const visibleArchs = archTerm
        ? availArchs.filter(a => a.name.toLowerCase().includes(archTerm) || a.summary.toLowerCase().includes(archTerm) || (a._packShortName || "").toLowerCase().includes(archTerm))
        : availArchs;

      const availOpts = curClassName ? getClassOptionsForClass(curClassName, gmCfg, effCurDef) : [];
      const selectedOptIds = curClassName ? (st.classOptionsByClass?.[curClassName] || []) : [];
      const optTerm = (this.optSearch || "").trim().toLowerCase();
      const visibleOpts = optTerm
        ? availOpts.filter(o => o.name.toLowerCase().includes(optTerm) || o.group.toLowerCase().includes(optTerm) || o.summary.toLowerCase().includes(optTerm))
        : availOpts;
      const optGroups = new Map();
      for (const o of visibleOpts) {
        if (!optGroups.has(o.group)) optGroups.set(o.group, []);
        optGroups.get(o.group).push(o);
      }
      const curPrereqCheck = effCurDef?.isPrestige ? checkPrestigePrerequisites(effCurDef, st, derived) : null;

      bodyHtml = `
        <div class="aeris-section-title">Step 4: Per-Level Classes, Archetypes &amp; Options (${derived.classSummary} · HP ${derived.totalHp} · BAB +${derived.bab}${restrictedClassNote})</div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${st.levelPlan.map((l, idx) => `
            <button type="button" class="cc-level-tab aeris-btn-mini ${idx === this.editingLevelIdx ? "selected" : ""}" data-idx="${idx}" style="padding:6px 10px; ${idx === this.editingLevelIdx ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong); background:var(--aeris-bg-selected);" : ""}">
              Lvl ${l.level}: <strong>${l.classDef ? esc(l.classDef.name) : "Choose..."}</strong>
            </button>
          `).join("")}
        </div>

        <div class="aeris-columns" style="min-height:460px;">
          <div class="aeris-col aeris-panel" style="flex:0.95;">
            <div class="aeris-field-label">Assign Class for Level ${curLvl.level}</div>
            ${existingClasses.length > 0 ? `
              <div style="display:flex; gap:5px; flex-wrap:wrap;">
                ${existingClasses.map((ec, i) => `
                  <button type="button" class="cc-advance-existing-btn aeris-btn-mini" data-idx="${i}" style="border-color:var(--aeris-success); color:var(--aeris-success);">⬆ Advance ${esc(ec.name)}</button>
                `).join("")}
              </div>
            ` : ""}
            ${canMulticlass ? `
              <div style="display:flex; gap:4px; flex-wrap:wrap;">
                ${[
                  { id: "all", label: "All" },
                  { id: "core", label: "Core / Base" },
                  { id: "prestige", label: "👑 Prestige" },
                  { id: "3pp", label: "🌌 3PP / Metzofitz" }
                ].map(f => `
                  <button type="button" class="cc-cls-kind-btn aeris-btn-mini ${this.classKindFilter === f.id ? "selected" : ""}" data-kind="${f.id}" style="padding:4px 8px; font-size:0.78em; ${this.classKindFilter === f.id ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong); background:var(--aeris-bg-selected);" : ""}">${f.label}</button>
                `).join("")}
              </div>
              <div class="aeris-search-wrap">
                <input type="text" id="cc-class-search" value="${esc(this.classSearch)}" placeholder="🔍 Search classes, PrCs, Psionics, Spheres...">
                <span class="aeris-count-pill">${filteredClasses.length}</span>
              </div>
              ${gmCfg.allowCustomClass !== false ? `
                <button type="button" id="cc-custom-class-btn" class="aeris-btn-mini" style="padding:6px 10px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">✨ Create Custom Class</button>
              ` : ""}
              <div class="aeris-list" data-scroll-key="class-list">
                ${filteredClasses.map(c => {
                  const isPrC = Boolean(c.isPrestige || String(c.system?.subType || "").toLowerCase() === "prestige");
                  const is3pp = Boolean(c.is3pp);
                  const prereq = isPrC && c._isPackEntry ? checkPrestigePrerequisites(c, st, derived) : null;
                  const metaParts = [
                    isPrC ? "Prestige Class" : is3pp ? "3PP / Metzofitz Class" : "PF1e Class",
                    c.hd ? `d${Number(c.hd) * scale} HD` : "",
                    c.bab ? `${String(c.bab).toUpperCase()} BAB` : "",
                    c._packShortName || ""
                  ].filter(Boolean).join(" · ");
                  return `
                    <div class="aeris-list-row cc-class-row ${curLvl.classDef && !curLvl.classDef.isCustom && curLvl.classDef.id === c._id ? "selected" : ""}" data-id="${esc(c._id)}" data-pack="${esc(c._packCollection)}" data-packentry="${c._isPackEntry ? "1" : "0"}" data-preview-title="${esc(c.name)}" data-preview-meta="${esc(metaParts)}" data-preview-body="${esc(c.summary || (c.prereqText ? `Prereqs: ${c.prereqText}` : ""))}" data-preview-pack="${c._isPackEntry ? "" : esc(c._packCollection)}" data-preview-id="${c._isPackEntry ? "" : esc(c._id)}">
                      <img src="${c.img || "icons/svg/sword.svg"}" width="24" height="24" loading="lazy" />
                      <div class="aeris-row-main">
                        <span class="aeris-row-title">${esc(c.name)}</span>
                        ${(c._packShortName || prereq) ? `
                          <span class="aeris-row-sub">
                            ${isPrC ? "👑 PrC" : is3pp ? "🌌 3PP" : ""}${c._packShortName ? ` · ${esc(c._packShortName)}` : ""}
                            ${prereq ? (prereq.eligible ? ` · <span style="color:var(--aeris-success);">✓ Eligible</span>` : ` · <span style="color:#f5c542;">⚠ Prereqs</span>`) : ""}
                          </span>
                        ` : ""}
                      </div>
                    </div>
                  `;
                }).join("") || '<div class="aeris-empty-state">No allowed classes match your filter.</div>'}
              </div>
            ` : `<div class="aeris-callout">Multiclassing is disabled by the GM. Advance your Level 1 class above.</div>`}
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.35;">
            ${effCurDef ? `
              <div class="aeris-card" style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
                <div style="display:flex; align-items:center; gap:10px;">
                  <img src="${effCurDef.img || "icons/svg/sword.svg"}" width="36" height="36" style="border-radius:6px; border:1px solid var(--aeris-accent);" />
                  <div>
                    <strong style="font-size:1.1em; color:var(--aeris-accent-strong);">Level ${curLvl.level}: ${esc(effCurDef.name)}${effCurDef.isPrestige ? ' <span class="aeris-price-badge">Prestige</span>' : effCurDef.is3pp ? ' <span class="aeris-price-badge">3PP</span>' : ""}</strong>
                    <div style="font-size:0.82em; color:var(--aeris-text-muted);">
                      d${effCurDef.hd * scale} HD · ${String(effCurDef.bab || "med").toUpperCase()} BAB · ${effCurDef.skillsPerLevel * scale}+INT Skills · ${effCurDef.isCaster ? `${POWER_SYSTEM_META[effCurDef.powerSystem || "spells"]?.icon || "✨"} ${POWER_SYSTEM_META[effCurDef.powerSystem || "spells"]?.label || "Caster"} (${String(effCurDef.castingAbility || "int").toUpperCase()})` : "Non-Caster"}
                    </div>
                  </div>
                </div>
                ${st.startingLevel > 1 ? `<button type="button" id="cc-fill-all-levels-btn" class="aeris-btn-mini" title="Apply this class to all remaining levels">Apply to All Lvls</button>` : ""}
              </div>

              ${(effCurDef.summary || effCurDef.prereqText) ? `
                <div class="aeris-callout" style="font-size:0.84em; ${curPrereqCheck && !curPrereqCheck.eligible ? "border-left-color:#f5c542;" : ""}">
                  ${effCurDef._packShortName ? `<div style="font-size:0.82em; color:var(--aeris-accent-strong); font-weight:700; margin-bottom:2px;">📦 ${esc(effCurDef._packShortName)}</div>` : ""}
                  ${effCurDef.prereqText ? `<div style="margin-bottom:4px;"><strong>Prerequisites:</strong> ${esc(effCurDef.prereqText)} ${curPrereqCheck ? (curPrereqCheck.eligible ? `<span style="color:var(--aeris-success); font-weight:700;">(✓ Core prereqs met!)</span>` : `<span style="color:#f5c542;">(⚠ Unmet: ${esc(curPrereqCheck.unmet.join(", "))})</span>`) : ""}</div>` : ""}
                  ${effCurDef.summary ? `<div>${esc(effCurDef.summary)}</div>` : ""}
                </div>
              ` : ""}

              ${curLvl.classDef.isCustom ? `
                <div class="aeris-card" style="display:grid; grid-template-columns: 1.3fr 0.7fr 0.8fr 0.8fr; gap:8px;">
                  <div><label class="aeris-field-label">Class Name</label><input type="text" id="cc-ccls-name" value="${esc(curLvl.classDef.name)}"></div>
                  <div>
                    <label class="aeris-field-label">Hit Die</label>
                    <select id="cc-ccls-hd">
                      ${[6, 8, 10, 12].map(d => `<option value="${d}" ${Number(curLvl.classDef.hd) === d ? "selected" : ""}>d${d * scale}</option>`).join("")}
                    </select>
                  </div>
                  <div>
                    <label class="aeris-field-label">BAB</label>
                    <select id="cc-ccls-bab">
                      <option value="low" ${curLvl.classDef.bab === "low" ? "selected" : ""}>Low (½)</option>
                      <option value="med" ${curLvl.classDef.bab === "med" ? "selected" : ""}>Med (¾)</option>
                      <option value="high" ${curLvl.classDef.bab === "high" ? "selected" : ""}>High (Full)</option>
                    </select>
                  </div>
                  <div><label class="aeris-field-label">Skills / Lvl</label><input type="number" id="cc-ccls-skills" value="${curLvl.classDef.skillsPerLevel}" min="2" max="10" step="2"></div>
                </div>
                <div class="aeris-card" style="display:flex; gap:14px; flex-wrap:wrap; align-items:center;">
                  <strong style="font-size:0.8em; color:var(--aeris-text-muted);">GOOD SAVES:</strong>
                  <label><input type="checkbox" id="cc-ccls-fort" ${curLvl.classDef.goodSaves?.fort ? "checked" : ""}> Fort</label>
                  <label><input type="checkbox" id="cc-ccls-ref" ${curLvl.classDef.goodSaves?.ref ? "checked" : ""}> Ref</label>
                  <label><input type="checkbox" id="cc-ccls-will" ${curLvl.classDef.goodSaves?.will ? "checked" : ""}> Will</label>
                  <label style="margin-left:auto;"><input type="checkbox" id="cc-ccls-caster" ${curLvl.classDef.isCaster ? "checked" : ""}> ✨ Uses Spells</label>
                  ${curLvl.classDef.isCaster ? `
                    <select id="cc-ccls-castab">
                      ${["int", "wis", "cha"].map(a => `<option value="${a}" ${curLvl.classDef.castingAbility === a ? "selected" : ""}>${a.toUpperCase()}</option>`).join("")}
                    </select>
                  ` : ""}
                </div>
              ` : ""}

              ${(() => {
                const altFcOpts = getAlternateFavoredClassOptions(st.race?.name, curLvl.classDef.name, { allow3pp: gmCfg.allow3ppFavoredClass !== false });
                const selectedAlt = altFcOpts.find(o => o.id === curLvl.favoredBonus);
                const timesChosen = selectedAlt
                  ? st.levelPlan.filter(l => l.favoredBonus === selectedAlt.id).length
                  : 0;
                const selectedDesc = curLvl.favoredBonus === "hp"
                  ? `Gain +${1 * scale} Hit Point${scale > 1 ? "s" : ""} for this level.`
                  : curLvl.favoredBonus === "skill"
                    ? `Gain +${1 * scale} Skill Rank${scale > 1 ? "s" : ""} to allocate in Step 5.`
                    : selectedAlt
                      ? `${selectedAlt.is3pp ? `<span class="aeris-price-badge" style="margin-right:5px;">3PP</span>` : ""}${selectedAlt.description}${timesChosen > 1 ? ` (Selected ${timesChosen}× across your levels)` : ""}`
                      : "No standard bonus applied (use for custom house-rule favored class perks).";
                  const maxHpRerolls = Math.max(0, Number(gmCfg.maxLevelUpHpRerolls ?? 0));
                  const hpRerollsUsed = Number(curLvl.hpRerollsUsed || 0);
                  const canRollLvlHp = gmCfg.hpRule === "rolled" && curLvl.level > 1 && (!curLvl.hpRolled || hpRerollsUsed < maxHpRerolls || isGM);
                  return `
                  <div class="aeris-card" style="display:grid; grid-template-columns: 0.9fr 1.1fr; gap:10px;">
                    <div>
                      <label class="aeris-field-label">Level ${curLvl.level} Hit Die Gain (Rule: ${gmCfg.hpRule})</label>
                      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <strong style="font-size:1.15em; color:var(--aeris-success);">+${Number(curLvl.hpGainedNative) > 0 ? Math.round(curLvl.hpGainedNative) : Math.round((curLvl.hpGained || 0) * scale)} HP</strong>
                        ${gmCfg.hpRule === "rolled" && curLvl.level > 1 ? `
                          ${canRollLvlHp ? `
                            <button type="button" id="cc-roll-lvl-hp-btn" class="aeris-btn-mini">🎲 ${curLvl.hpRolled ? `Reroll (${isGM ? "GM" : `${hpRerollsUsed}/${maxHpRerolls}`})` : `Roll 1d${effCurDef.hd * scale}`}</button>
                          ` : `
                            <span class="aeris-count-pill" style="font-size:0.75em; color:#f5c542;">🔒 Locked (${hpRerollsUsed}/${maxHpRerolls} rerolls used)</span>
                          `}
                        ` : ""}
                      </div>
                    </div>
                    <div>
                      <label class="aeris-field-label">Favored Class Bonus ${st.race ? `(${esc(st.race.name)} ${esc(curLvl.classDef.name)})` : "(Choose Race in Step 3 for Racial FCBs)"}</label>
                      <select id="cc-lvl-fc" style="width:100%;">
                        <option value="hp" ${curLvl.favoredBonus === "hp" ? "selected" : ""}>+${1 * scale} Hit Point${scale > 1 ? "s" : ""}</option>
                        <option value="skill" ${curLvl.favoredBonus === "skill" ? "selected" : ""}>+${1 * scale} Skill Rank${scale > 1 ? "s" : ""}</option>
                        ${altFcOpts.map(o => `<option value="${o.id}" ${curLvl.favoredBonus === o.id ? "selected" : ""}>${o.is3pp ? "[3PP] " : ""}${esc(o.label)}</option>`).join("")}
                        <option value="none" ${curLvl.favoredBonus === "none" ? "selected" : ""}>None / Custom</option>
                      </select>
                    </div>
                  </div>
                  <div class="aeris-callout" style="${selectedAlt ? "border-left-color:var(--aeris-magic);" : ""}">
                    <div><strong>Favored Class Bonus Effect:</strong> ${selectedDesc}</div>
                    ${altFcOpts.length > 0 && !selectedAlt ? `<div style="margin-top:4px; font-size:0.9em; color:var(--aeris-text-muted);"><strong>Available Racial / 3PP Option${altFcOpts.length > 1 ? "s" : ""}:</strong> ${altFcOpts.map(o => `<em>${o.is3pp ? "[3PP] " : ""}${esc(o.label)}</em> — ${esc(o.description)}`).join(" | ")}</div>` : ""}
                  </div>
                `;
              })()}

              ${curLvl.level % 4 === 0 ? (() => {
                const asiBudget = scale;
                const split = curLvl.asiSplit && typeof curLvl.asiSplit === "object"
                  ? curLvl.asiSplit
                  : { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0, ...(curLvl.asiAbility ? { [curLvl.asiAbility]: asiBudget } : {}) };
                const spent = ABILITIES.reduce((a, ab) => a + Math.max(0, Number(split[ab.key] || 0)), 0);
                const rem = asiBudget - spent;
                return `
                  <div class="aeris-callout" style="display:flex; flex-direction:column; gap:6px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                      <label class="aeris-field-label" style="margin:0; color:var(--aeris-accent-strong);">Level ${curLvl.level} Ability Score Increase (+${asiBudget} pts${st.isD200 ? " — Split Across Any Stats!" : ""})</label>
                      <span class="aeris-count-pill" style="font-size:0.78em; color:${rem < 0 ? "var(--aeris-danger)" : rem === 0 ? "var(--aeris-success)" : "var(--aeris-accent-strong)"};">Remaining: ${rem} / ${asiBudget}</span>
                    </div>
                    <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:6px;">
                      ${ABILITIES.map(ab => {
                        const val = Math.max(0, Number(split[ab.key] || 0));
                        return `
                          <div style="background:#11141c; border:1px solid ${val > 0 ? "var(--aeris-accent)" : "var(--aeris-border)"}; border-radius:5px; padding:5px 4px; text-align:center; display:flex; flex-direction:column; gap:4px;">
                            <strong style="font-size:0.78em; color:${val > 0 ? "var(--aeris-accent-strong)" : "var(--aeris-text-muted)"};">${ab.key.toUpperCase()}</strong>
                            <div style="display:flex; justify-content:center; align-items:center; gap:4px;">
                              <button type="button" class="cc-asi-step aeris-btn-mini" data-ab="${ab.key}" data-delta="-1" ${val <= 0 ? "disabled" : ""} style="padding:1px 6px;">−</button>
                              <strong style="min-width:18px; font-size:0.9em; color:${val > 0 ? "var(--aeris-success)" : "var(--aeris-text)"};">+${val}</strong>
                              <button type="button" class="cc-asi-step aeris-btn-mini" data-ab="${ab.key}" data-delta="1" ${rem <= 0 ? "disabled" : ""} style="padding:1px 6px;">+</button>
                            </div>
                            ${st.isD200 && rem > 0 ? `<button type="button" class="cc-asi-step aeris-btn-mini" data-ab="${ab.key}" data-delta="${rem}" style="padding:1px 4px; font-size:0.7em; color:var(--aeris-accent-strong);">+${rem} All</button>` : ""}
                          </div>
                        `;
                      }).join("")}
                    </div>
                  </div>
                `;
              })() : ""}

              ${availArchs.length > 0 ? `
                <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px; flex:1 1 auto; min-height:310px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <label class="aeris-field-label" style="margin:0; color:var(--aeris-accent-strong);">📜 ${esc(curClassName)} Archetypes (${selectedArchIds.length} selected / ${availArchs.length} available)</label>
                    <input type="text" id="cc-arch-search" value="${esc(this.archSearch)}" placeholder="Filter archetypes..." style="width:185px; font-size:0.8em; padding:3px 7px;">
                  </div>
                  ${curArchConflicts.length > 0 ? `
                    <div class="aeris-callout" style="border-left-color:var(--aeris-danger); background:rgba(242,108,108,0.12); font-size:0.82em;">
                      <strong style="color:var(--aeris-danger);">⚠️ Archetype Feature Conflict Detected:</strong>
                      ${curArchConflicts.map(c => `<div>• <strong>${esc(c.feature)}</strong> altered/replaced by BOTH <em>${esc(c.archetypes.join(" + "))}</em></div>`).join("")}
                    </div>
                  ` : ""}
                  <div class="cc-arch-list" data-scroll-key="arch-list" style="flex:1 1 auto; min-height:260px; max-height:430px; overflow-y:auto; display:flex; flex-direction:column; gap:5px; padding-right:4px;">
                    ${visibleArchs.map(a => {
                      const isSel = selectedArchIds.includes(a.id);
                      const bypassKey = `${curClassName.toLowerCase()}::${a.id}`;
                      const isBypassed = (st.gmApprovedBypasses?.archetypes || []).includes(bypassKey);
                      const hypotheticalConflicts = !isSel && selectedArchObjs.length > 0
                        ? checkArchetypeConflicts([...selectedArchObjs, a])
                        : [];
                      const conflictBlocked = !isSel && hypotheticalConflicts.length > 0
                        && gmCfg.enforceArchetypeConflicts !== false && !isGM && !isBypassed;
                      const conflictText = hypotheticalConflicts.map(c => `${c.feature} (${c.archetypes.join(" vs ")})`).join("; ");
                      const previewMeta = `${a._packShortName || "PF1e Archetype"}${a.replaces?.length ? ` · Replaces: ${a.replaces.join(", ")}` : ""}`;
                      return `
                        <div class="cc-arch-row" data-preview-title="${esc(a.name)} (${esc(curClassName)})" data-preview-meta="${esc(previewMeta)}" data-preview-body="${esc(a.summary || "Archetype for " + curClassName)}" style="display:flex; align-items:flex-start; gap:7px; padding:6px 8px; border-radius:5px; background:#11141c; border:1px solid ${isSel ? "var(--aeris-accent)" : conflictBlocked ? "rgba(242,108,108,0.45)" : "var(--aeris-border)"}; opacity:${conflictBlocked ? "0.78" : "1"}; font-size:0.82em;">
                          <input type="checkbox" class="cc-arch-cb" data-cls="${esc(curClassName)}" data-archid="${esc(a.id)}" ${isSel ? "checked" : ""} ${conflictBlocked ? "disabled" : ""} style="margin-top:2px; cursor:${conflictBlocked ? "not-allowed" : "pointer"};">
                          <div style="min-width:0; flex:1;">
                            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                              <strong>${esc(a.name)}${isBypassed ? ' <span style="color:#4cd98a; font-size:0.78em;">[GM Approved]</span>' : ""}</strong>
                              <span style="font-size:0.78em; color:var(--aeris-text-muted);">${esc(a._packShortName || "")}</span>
                            </div>
                            ${a.replaces?.length ? `<div style="font-size:0.82em; color:#f5c542;">Replaces: ${esc(a.replaces.join(", "))}</div>` : ""}
                            ${conflictBlocked ? `
                              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:3px; padding:3px 6px; border-radius:4px; background:rgba(242,108,108,0.12); color:#ff9d9d; font-size:0.8em;">
                                <span>🔒 Conflicts on: <strong>${esc(hypotheticalConflicts.map(c => c.feature).join(", "))}</strong></span>
                                <button type="button" class="cc-ask-gm-arch-btn aeris-btn-mini" data-cls="${esc(curClassName)}" data-archid="${esc(a.id)}" data-archname="${esc(a.name)}" data-reason="${esc(conflictText)}" style="padding:2px 7px; font-size:0.9em; border-color:#f5c542; color:#f5c542; flex-shrink:0;">📨 Ask GM</button>
                              </div>
                            ` : ""}
                            <div style="font-size:0.85em; color:var(--aeris-text-muted); margin-top:2px;">${esc(a.summary)}</div>
                          </div>
                        </div>
                      `;
                    }).join("") || '<div style="font-size:0.82em; color:var(--aeris-text-muted);">No archetypes match filter.</div>'}
                  </div>
                </div>
              ` : ""}

              ${availOpts.length > 0 ? `
                <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <label class="aeris-field-label" style="margin:0; color:var(--aeris-accent-strong);">🎭 ${esc(curClassName)} Class Options (${selectedOptIds.length} chosen · Domains, Bloodlines, Disciplines, Spheres...)</label>
                    <input type="text" id="cc-opt-search" value="${esc(this.optSearch)}" placeholder="Filter options..." style="width:170px; font-size:0.8em; padding:3px 7px;">
                  </div>
                  <div class="cc-opt-list" data-scroll-key="opt-list" style="max-height:220px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding-right:4px;">
                    ${Array.from(optGroups.entries()).map(([grpName, grpItems]) => `
                      <div>
                        <div style="font-size:0.76em; font-weight:700; text-transform:uppercase; color:var(--aeris-accent); margin-bottom:3px;">${esc(grpName)} (${grpItems.length})</div>
                        <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:4px;">
                          ${grpItems.map(o => {
                            const isSel = selectedOptIds.includes(o.id);
                            return `
                              <label data-preview-title="${esc(o.name)} (${esc(grpName)})" data-preview-meta="${esc(curClassName)} · ${esc(o._packShortName || "Class Option")}" data-preview-body="${esc(o.summary)}" style="display:flex; align-items:flex-start; gap:6px; padding:4px 6px; border-radius:4px; background:#11141c; border:1px solid ${isSel ? "var(--aeris-success)" : "var(--aeris-border)"}; cursor:pointer; font-size:0.8em;">
                                <input type="checkbox" class="cc-opt-cb" data-cls="${esc(curClassName)}" data-optid="${esc(o.id)}" ${isSel ? "checked" : ""} style="margin-top:2px;">
                                <div style="min-width:0;">
                                  <strong style="display:block;">${esc(o.name)}</strong>
                                  <span style="font-size:0.82em; color:var(--aeris-text-muted); display:block;">${esc(o.summary)}</span>
                                </div>
                              </label>
                            `;
                          }).join("")}
                        </div>
                      </div>
                    `).join("") || '<div style="font-size:0.82em; color:var(--aeris-text-muted);">No class options match filter.</div>'}
                  </div>
                </div>
              ` : ""}
            ` : '<div class="aeris-empty-state" style="margin-top:60px;">Pick a class on the left for Level ' + curLvl.level + '.</div>'}
          </div>
        </div>
      `;
    }

    // ── STEP 5: GRANULAR SKILLS (Single-Rank ±1 and ±10 Allocation + Two-Bucket Background Skills!) ──
    else if (step === 5) {
      const scale = st.isD200 ? 10 : 1;
      const maxRankNative = st.startingLevel * scale;
      const pools = derived.skillPools;
      const bgActive = pools.backgroundEnabled;
      const bgSourceTag = derived.bgSkillsStatus?.pf1Enabled ? "Auto via PF1e" : "GM Rules";
      const totalPtsNative = pools.totalEarnedNative;
      const remNative = pools.totalRemainingNative;
      const remAdv = pools.adventureRemainingNative;
      const remBg = pools.backgroundRemainingNative;
      const skFilter = bgActive ? (this.skillFilter || "all") : "all";
      const filteredCoreSkills = CORE_SKILLS.filter(sk => {
        if (!bgActive || skFilter === "all") return true;
        const isBg = isBackgroundSkill(sk.id);
        return skFilter === "background" ? isBg : !isBg;
      });
      bodyHtml = `
        <div class="aeris-section-title" style="flex-wrap:wrap; gap:6px;">
          <span>Step 5: Allocate Skill Ranks (Max ${maxRankNative} ranks per skill · Class Skill +${3 * scale}${st.isD200 ? " · True Granular ±1 / ±10!" : ""})</span>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            ${bgActive ? `
              <span class="aeris-count-pill" style="color:${remAdv < 0 ? "var(--aeris-danger)" : "var(--aeris-success)"};" title="Adventure ranks can be spent on any skill (and cover Background overflow once Background ranks are spent).">Adventure: ${remAdv} / ${pools.adventureEarnedNative}</span>
              <span class="aeris-count-pill" style="color:${remBg < 0 ? "var(--aeris-danger)" : "#7ec8e3"}; border-color:#35587a;" title="Background ranks (${bgSourceTag}) can ONLY be spent on BG-tagged skills (Craft, Profession, Perform, Artistry, Lore, Appraise, Handle Animal, Knowledge Eng/Geo/His/Nob, Linguistics, Sleight of Hand).">Background: ${remBg} / ${pools.backgroundEarnedNative} (${bgSourceTag})</span>
            ` : `
              <span class="aeris-count-pill" style="color:${remNative < 0 ? "var(--aeris-danger)" : "var(--aeris-success)"};">Remaining: ${remNative} / ${totalPtsNative}</span>
            `}
          </div>
        </div>

        ${bgActive ? `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px; padding:6px 10px; border-radius:6px; background:rgba(53,88,122,0.16); border:1px solid rgba(126,200,227,0.28); font-size:0.8em;">
            <span style="color:#bfe3f2;"><strong>Background Skills Active (${bgSourceTag}):</strong> BG-tagged skills draw from your Background pool first, then overflow to Adventure ranks. Adventure skills can only spend Adventure ranks.${pools.backgroundOverflowToAdventureNative > 0 ? ` <em>(${pools.backgroundOverflowToAdventureNative} extra BG ranks covered by Adventure pool)</em>` : ""}</span>
            <div style="display:flex; gap:4px;">
              ${[["all", "All Skills"], ["adventure", "Adventure"], ["background", "Background (BG)"]].map(([k, lbl]) => `
                <button type="button" class="cc-sk-filter-btn aeris-btn-mini" data-filter="${k}" style="padding:2px 8px; ${skFilter === k ? "background:var(--aeris-accent); color:#111; font-weight:700;" : ""}">${lbl}</button>
              `).join("")}
            </div>
          </div>
        ` : ""}

        <div class="aeris-card" style="display:flex; gap:8px; align-items:end; flex-wrap:wrap;">
          <div style="flex:0.7;">
            <label class="aeris-field-label">Add Craft / Profession / Perform${bgActive ? " / Artistry / Lore" : ""}</label>
            <select id="cc-new-sub-group" style="width:100%;">
              <option value="craft">Craft</option>
              <option value="profession">Profession</option>
              <option value="perform">Perform</option>
              ${bgActive ? `<option value="artistry">Artistry (BG)</option><option value="lore">Lore (BG)</option>` : ""}
            </select>
          </div>
          <div style="flex:1.4;">
            <label class="aeris-field-label">Specialty Name (Connects to Artisan's Workbench!)</label>
            <input type="text" id="cc-new-sub-name" placeholder="e.g. Weapons, Armorsmith, Alchemy, Bowyer, Herbalist..." style="width:100%;">
          </div>
          <button type="button" id="cc-add-subskill-btn" class="aeris-btn-primary" style="padding:6px 12px;">+ Add Skill</button>
        </div>

        ${st.customSubskills.length > 0 ? `
          <div class="aeris-card" style="display:flex; flex-direction:column; gap:4px;">
            <label class="aeris-field-label">Custom Craft / Profession / Perform${bgActive ? " / Artistry / Lore" : ""} Skills</label>
            ${st.customSubskills.map((cs, idx) => {
              const meta = getSubskillMeta(cs.group);
              const abKey = meta.ability;
              const rNat = Math.max(0, Math.floor(Number(cs.rankNative ?? (Number(cs.rank || 0) * scale))));
              const totalBonus = rNat + derived.finalMods[abKey] + (rNat > 0 ? 3 * scale : 0);
              const remForSub = getRemainingForSkill(pools, meta.isBackground);
              return `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 0; border-bottom:1px solid rgba(255,255,255,0.05);">
                  <span>${bgActive ? '<span style="display:inline-block; padding:0 4px; margin-right:4px; font-size:0.72em; font-weight:700; border-radius:3px; background:#1f3142; color:#7ec8e3; border:1px solid #35587a;">BG</span>' : ""}<strong>${meta.label} (${cs.name})</strong> <span style="color:var(--aeris-text-muted);">(${abKey.toUpperCase()})</span></span>
                  <div style="display:flex; align-items:center; gap:4px;">
                    ${st.isD200 ? `<button type="button" class="cc-sub-step aeris-btn-mini" data-idx="${idx}" data-delta="-10" ${rNat <= 0 ? "disabled" : ""} style="padding:1px 5px; font-size:0.75em;">−10</button>` : ""}
                    <button type="button" class="cc-sub-step aeris-btn-mini" data-idx="${idx}" data-delta="-1" ${rNat <= 0 ? "disabled" : ""}>−${st.isD200 ? "1" : ""}</button>
                    <strong style="min-width:30px; text-align:center;">${rNat}</strong>
                    <button type="button" class="cc-sub-step aeris-btn-mini" data-idx="${idx}" data-delta="1" ${rNat >= maxRankNative || remForSub <= 0 ? "disabled" : ""}>+${st.isD200 ? "1" : ""}</button>
                    ${st.isD200 ? `<button type="button" class="cc-sub-step aeris-btn-mini" data-idx="${idx}" data-delta="10" ${rNat >= maxRankNative || remForSub <= 0 ? "disabled" : ""} style="padding:1px 5px; font-size:0.75em;">+10</button>` : ""}
                    <span class="aeris-price-badge" style="min-width:48px; text-align:center;">${totalBonus >= 0 ? `+${totalBonus}` : totalBonus}</span>
                    <button type="button" class="cc-sub-del aeris-btn-mini" data-idx="${idx}" style="color:var(--aeris-danger);">✕</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}

        <div class="aeris-card" style="display:grid; grid-template-columns: repeat(2, 1fr); gap:6px 16px;">
          ${filteredCoreSkills.map(sk => {
            const rNat = Math.max(0, Math.floor(Number(st.skillRanksNative?.[sk.id] ?? (Number(st.skillRanks?.[sk.id] || 0) * scale))));
            const isCs = derived.classSkills.has(sk.id);
            const isBg = bgActive && isBackgroundSkill(sk.id);
            const remForSk = getRemainingForSkill(pools, isBg);
            const bonus = rNat + derived.finalMods[sk.ability] + (isCs && rNat > 0 ? 3 * scale : 0);
            const skMeta = `${sk.ability.toUpperCase()}-based ${isBg ? "Background Skill" : "Skill"}${isCs ? " · ★ Class Skill (+" + (3 * scale) + " once trained)" : ""}${sk.rt ? " · Trained Only" : ""}`;
            return `
              <div data-preview-title="${sk.name}" data-preview-meta="${skMeta}" data-preview-body="Current Ranks: ${rNat}/${maxRankNative}. Total Bonus: ${bonus >= 0 ? "+" + bonus : bonus} (Ranks ${rNat} + ${sk.ability.toUpperCase()} ${derived.finalMods[sk.ability] >= 0 ? "+" + derived.finalMods[sk.ability] : derived.finalMods[sk.ability]}${isCs && rNat > 0 ? ` + Class Skill +${3 * scale}` : ""})." style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.84em;">
                <span style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                  ${isBg ? '<span style="display:inline-block; padding:0 4px; margin-right:3px; font-size:0.72em; font-weight:700; border-radius:3px; background:#1f3142; color:#7ec8e3; border:1px solid #35587a;" title="Background Skill">BG</span>' : ""}
                  ${isCs ? '<span style="color:var(--aeris-accent-strong); font-weight:700;" title="Class Skill">★</span> ' : ""}
                  <strong>${sk.name}</strong> <span style="color:var(--aeris-text-muted);">(${sk.ability.toUpperCase()})</span>
                </span>
                <div style="display:flex; align-items:center; gap:3px; flex-shrink:0;">
                  ${st.isD200 ? `<button type="button" class="cc-sk-step aeris-btn-mini" data-id="${sk.id}" data-delta="-10" ${rNat <= 0 ? "disabled" : ""} style="padding:1px 4px; font-size:0.72em;">−10</button>` : ""}
                  <button type="button" class="cc-sk-step aeris-btn-mini" data-id="${sk.id}" data-delta="-1" ${rNat <= 0 ? "disabled" : ""} style="padding:1px 5px;">−</button>
                  <strong style="min-width:26px; text-align:center;">${rNat}</strong>
                  <button type="button" class="cc-sk-step aeris-btn-mini" data-id="${sk.id}" data-delta="1" ${rNat >= maxRankNative || remForSk <= 0 ? "disabled" : ""} style="padding:1px 5px;">+</button>
                  ${st.isD200 ? `<button type="button" class="cc-sk-step aeris-btn-mini" data-id="${sk.id}" data-delta="10" ${rNat >= maxRankNative || remForSk <= 0 ? "disabled" : ""} style="padding:1px 4px; font-size:0.72em;">+10</button>` : ""}
                  <span class="aeris-price-badge" style="min-width:44px; text-align:center;">${bonus >= 0 ? `+${bonus}` : bonus}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    // ── STEP 6: FEATS & TRAITS (PF1e COMPENDIUM + 115+ TRAITS + PREREQ ENFORCEMENT + HOVER PREVIEWS) ──
    else if (step === 6) {
      const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      const term = (this.featSearch || "").trim().toLowerCase();
      const allTraits = data.traits || [];
      const baseList = this.featKindFilter === "traits"
        ? allTraits
        : this.featKindFilter === "feats"
          ? data.feats
          : [...data.feats, ...allTraits].sort((a, b) => a.name.localeCompare(b.name));

      const sourceMatched = baseList.filter(f => {
        if (this.featKindFilter === "traits") {
          if (this.traitCategoryFilter !== "all" && String(f.traitCategory || "general") !== this.traitCategoryFilter) return false;
          return true;
        }
        if (this.featSourceFilter === "compendium") return !f._isPackEntry;
        if (this.featSourceFilter === "traits") return Boolean(f.isTrait);
        if (this.featSourceFilter !== "all") return f._packId === this.featSourceFilter;
        return true;
      });
      const filteredFeats = (term
        ? sourceMatched.filter(f => f.name.toLowerCase().includes(term) || String(f.summary || "").toLowerCase().includes(term) || String(f.prereqs || "").toLowerCase().includes(term) || String(f.traitCategory || "").toLowerCase().includes(term))
        : sourceMatched
      ).slice(0, 160);
      const chosenFeats = st.feats.filter(f => !f.isTrait);
      const chosenTraits = st.feats.filter(f => f.isTrait);
      const enabledFeatPacks = (data.packSummaries || []).filter(p => p.enabled && p.counts.feats > 0);
      const prereqCtx = {
        isD200: Boolean(st.isD200),
        abilitiesNative: derived.finalAbilitiesNative,
        babNative: derived.bab,
        totalLevel: st.startingLevel,
        classLevels: derived.classLevelsByName,
        maxCasterLevel: derived.maxCasterLevel,
        ownedFeats: st.feats.map(x => x.name),
        skillRanksNative: st.skillRanksNative || {}
      };
      const approvedFeatBypasses = new Set(st.gmApprovedBypasses?.feats || []);

      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 6: Feats &amp; Character Traits (Compendium + 115+ Traits + Enabled Packs)</span>
          <span class="aeris-count-pill">Feats: ${chosenFeats.length} / ${derived.totalFeatSlots}${gmCfg.startingTraitsCount > 0 ? ` · Traits: ${chosenTraits.length} / ${gmCfg.startingTraitsCount}` : ""}</span>
        </div>
        <div class="aeris-columns" style="min-height:460px;">
          <div class="aeris-col aeris-panel" style="flex:1.15;">
            <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
              ${[
                { id: "all", label: `All (${data.feats.length + allTraits.length})` },
                { id: "feats", label: `🏅 Feats Only (${data.feats.length})` },
                { id: "traits", label: `🏷️ Traits Only (${allTraits.length})` }
              ].map(k => `
                <button type="button" class="cc-feat-kind-btn aeris-btn-mini ${this.featKindFilter === k.id ? "selected" : ""}" data-kind="${k.id}" style="padding:4px 9px; font-size:0.8em; ${this.featKindFilter === k.id ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong); background:var(--aeris-bg-selected);" : ""}">${k.label}</button>
              `).join("")}
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <input type="text" id="cc-feat-search" value="${esc(this.featSearch)}" placeholder="🔍 Search feats, traits, drawbacks..." style="flex:1;">
              ${this.featKindFilter === "traits" ? `
                <select id="cc-trait-cat" style="width:170px;">
                  <option value="all" ${this.traitCategoryFilter === "all" ? "selected" : ""}>All Trait Categories</option>
                  ${["combat", "faith", "magic", "social", "regional", "equipment", "race", "drawback"].map(cat => `<option value="${cat}" ${this.traitCategoryFilter === cat ? "selected" : ""}>${cat.charAt(0).toUpperCase() + cat.slice(1)}</option>`).join("")}
                </select>
              ` : `
                <select id="cc-feat-source" style="width:175px;">
                  <option value="all" ${this.featSourceFilter === "all" ? "selected" : ""}>All Sources</option>
                  <option value="compendium" ${this.featSourceFilter === "compendium" ? "selected" : ""}>PF1e Core Compendium</option>
                  <option value="traits" ${this.featSourceFilter === "traits" ? "selected" : ""}>🏷️ Character Traits (${allTraits.length})</option>
                  ${enabledFeatPacks.map(p => `<option value="${esc(p.id)}" ${this.featSourceFilter === p.id ? "selected" : ""}>📦 ${esc(p.shortName)} (${p.counts.feats})</option>`).join("")}
                </select>
              `}
            </div>
            <div class="aeris-list" data-scroll-key="feat-list">
              ${filteredFeats.map(f => {
                const alreadyPicked = st.feats.some(x => x.id === f._id || x.name.toLowerCase() === f.name.toLowerCase());
                const prereqRes = evaluateFeatPrerequisites(f, prereqCtx);
                const featBypassKey = normalizeEntityKey(f.name);
                const isBypassed = approvedFeatBypasses.has(featBypassKey);
                const blocked = !prereqRes.eligible && gmCfg.enforceFeatPrereqs !== false && !isGM && !isBypassed;
                const previewMeta = [
                  f.isTrait ? `Trait (${f.traitCategory || "General"})` : (f._packShortName || "PF1e Feat"),
                  prereqRes.prereqText ? `Prereqs: ${prereqRes.prereqText}` : ""
                ].filter(Boolean).join(" · ");
                return `
                  <div class="aeris-list-row ${blocked ? "cc-feat-blocked" : "cc-add-feat-row"}" data-id="${esc(f._id)}" data-pack="${esc(f._packCollection)}" data-name="${esc(f.name)}" data-img="${esc(f.img || "")}" data-packentry="${f._isPackEntry ? "1" : "0"}" data-istrait="${f.isTrait ? "1" : "0"}" data-blocked="${blocked ? "1" : "0"}" data-preview-title="${esc(f.name)}" data-preview-meta="${esc(previewMeta)}" data-preview-body="${esc(f.summary || "")}" data-preview-pack="${f._isPackEntry ? "" : esc(f._packCollection)}" data-preview-id="${f._isPackEntry ? "" : esc(f._id)}" style="${blocked ? "opacity:0.78; cursor:default; border-color:rgba(242,108,108,0.35);" : ""}">
                    <img src="${f.img || "icons/svg/book.svg"}" width="24" height="24" loading="lazy" />
                    <div class="aeris-row-main">
                      <span class="aeris-row-title">
                        ${f.isTrait ? `<span style="color:#4cd98a; font-size:0.78em;">[Trait]</span> ` : ""}
                        ${esc(f.name)}
                        ${f._packShortName ? ` <span style="font-size:0.75em; color:var(--aeris-accent-strong);">[${esc(f._packShortName)}]</span>` : ""}
                        ${isBypassed ? ` <span style="font-size:0.74em; color:#4cd98a;">[GM Approved]</span>` : ""}
                      </span>
                      ${!prereqRes.eligible ? `<span class="aeris-row-sub" style="color:${blocked ? "#ff9d9d" : "#f5c542"};">🔒 Missing: ${esc(prereqRes.unmet.join(", "))}</span>` : (f.summary ? `<span class="aeris-row-sub">${prereqRes.prereqText ? `Req: ${esc(prereqRes.prereqText)} · ` : ""}${esc(f.summary)}</span>` : (prereqRes.prereqText ? `<span class="aeris-row-sub" style="color:#4cd98a;">✓ Prereqs met (${esc(prereqRes.prereqText)})</span>` : ""))}
                    </div>
                    ${alreadyPicked ? `
                      <span class="aeris-price-badge" style="color:#4cd98a;">✓ Added</span>
                    ` : blocked ? `
                      <button type="button" class="cc-ask-gm-feat-btn aeris-btn-mini" data-id="${esc(f._id)}" data-pack="${esc(f._packCollection)}" data-name="${esc(f.name)}" data-img="${esc(f.img || "")}" data-packentry="${f._isPackEntry ? "1" : "0"}" data-istrait="${f.isTrait ? "1" : "0"}" data-reason="${esc(prereqRes.unmet.join(", "))}" style="padding:2px 7px; font-size:0.76em; border-color:#f5c542; color:#f5c542; flex-shrink:0;">📨 Ask GM</button>
                    ` : `
                      <span class="aeris-price-badge">+ Add</span>
                    `}
                  </div>
                `;
              }).join("") || '<div class="aeris-empty-state">No feats or traits match your filter.</div>'}
            </div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:0.95;">
            <div class="aeris-section-title">Selected Feats &amp; Traits (${st.feats.length})</div>
            <div class="aeris-list" style="max-height:240px;">
              ${st.feats.map((f, i) => `
                <div class="aeris-list-row" style="justify-content:space-between;">
                  <span><strong>${esc(f.name)}</strong> <span style="color:var(--aeris-text-muted); font-size:0.85em;">(${f.isTrait ? "Trait" : f.isCustom ? "Custom Feat" : f._isPackEntry ? "Pack Feat" : "Feat"})</span></span>
                  <button type="button" class="cc-del-feat-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                </div>
              `).join("") || '<div class="aeris-empty-state">Click feats or traits on the left to add them, or create a custom entry below.</div>'}
            </div>

            ${gmCfg.allowCustomFeats !== false ? `
              <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
                <label class="aeris-field-label">Add Custom Feat or Trait</label>
                <div style="display:flex; gap:6px;">
                  <input type="text" id="cc-cfeat-name" placeholder="Name (e.g. Spark of Creation, Custom Feat)" style="flex:1;">
                  <select id="cc-cfeat-kind" style="width:100px;">
                    <option value="feat">Feat</option>
                    <option value="trait">Trait</option>
                  </select>
                </div>
                <input type="text" id="cc-cfeat-desc" placeholder="Short mechanical summary or notes...">
                <button type="button" id="cc-add-cfeat-btn" class="aeris-btn-mini" style="align-self:flex-end;">+ Add Custom Entry</button>
              </div>
            ` : ""}

            ${gmCfg.enableCharacterQuirks !== false ? (() => {
              const qMode = gmCfg.quirkMode || "pick";
              const maxQ = Math.max(1, Math.min(3, Number(gmCfg.maxCharacterQuirks || 1)));
              const selIds = Array.isArray(st.selectedQuirkIds) ? st.selectedQuirkIds : [];
              const draftIds = Array.isArray(st.draftedQuirkIds) ? st.draftedQuirkIds : [];
              const selectedQuirks = selIds.map(id => GRANULAR_CHARACTER_QUIRKS.find(q => q.id === id)).filter(Boolean);
              const draftQuirks = draftIds.map(id => GRANULAR_CHARACTER_QUIRKS.find(q => q.id === id)).filter(Boolean);
              const modeLabel = qMode === "draft3" ? "Draft 3 · Keep " + maxQ : qMode === "random" ? "Random Roll" : "Player Pick";
              const visibleQuirks = this.quirkCategoryFilter === "all"
                ? GRANULAR_CHARACTER_QUIRKS
                : GRANULAR_CHARACTER_QUIRKS.filter(q => q.cat === this.quirkCategoryFilter);

              return `
                <div class="aeris-card" style="display:flex; flex-direction:column; gap:7px; border-color:rgba(197,157,255,0.45); background:linear-gradient(180deg, rgba(197,157,255,0.06), rgba(17,20,28,0.85));">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                    <strong style="color:#d6b8ff; font-size:0.9em;">🎲 D200 Natural Aptitudes / Quirks (${selectedQuirks.length}/${maxQ})</strong>
                    <span class="aeris-count-pill" style="font-size:0.74em; color:#d6b8ff;">${modeLabel} · Optional</span>
                  </div>
                  <div style="font-size:0.78em; color:var(--aeris-text-muted);">
                    Micro-granular D200 aptitudes (+2 to +8) that make each character organically distinct without breaking PF1e balance.
                  </div>
                  ${selectedQuirks.length > 0 ? `
                    <div style="display:flex; flex-direction:column; gap:4px;">
                      ${selectedQuirks.map(q => `
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 8px; border-radius:4px; background:rgba(197,157,255,0.14); border:1px solid rgba(197,157,255,0.4); font-size:0.8em;">
                          <span><strong style="color:#e6d4ff;">${esc(q.name)}</strong> — <span style="color:var(--aeris-text);">${esc(q.summary)}</span></span>
                          ${qMode !== "random" || isGM ? `<button type="button" class="cc-del-quirk-btn aeris-btn-mini" data-qid="${esc(q.id)}" style="color:var(--aeris-danger); padding:1px 6px;">✕</button>` : ""}
                        </div>
                      `).join("")}
                    </div>
                  ` : ""}

                  ${qMode === "random" ? `
                    <div style="display:flex; gap:6px; align-items:center;">
                      <button type="button" id="cc-roll-random-quirks-btn" class="aeris-btn-mini" style="border-color:#c59dff; color:#e6d4ff;" ${selectedQuirks.length >= maxQ && !isGM ? "disabled" : ""}>
                        🎲 ${selectedQuirks.length > 0 ? (isGM ? "GM Reroll Quirk(s)" : "Quirk Rolled") : `Roll ${maxQ} Random Quirk${maxQ > 1 ? "s" : ""}`}
                      </button>
                    </div>
                  ` : qMode === "draft3" ? `
                    <div style="display:flex; flex-direction:column; gap:5px;">
                      <div style="display:flex; gap:6px; align-items:center;">
                        <button type="button" id="cc-draft-quirks-btn" class="aeris-btn-mini" style="border-color:#c59dff; color:#e6d4ff;" ${draftQuirks.length > 0 && !isGM ? "disabled" : ""}>
                          🃏 ${draftQuirks.length > 0 ? (isGM ? "GM Redraw 3 Options" : "3 Options Drafted") : "Draw 3 Random Quirks"}
                        </button>
                      </div>
                      ${draftQuirks.length > 0 ? `
                        <div style="display:flex; flex-direction:column; gap:4px;">
                          ${draftQuirks.map(q => {
                            const picked = selIds.includes(q.id);
                            return `
                              <div class="cc-toggle-quirk-row" data-qid="${esc(q.id)}" style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:5px 8px; border-radius:4px; cursor:pointer; background:${picked ? "rgba(197,157,255,0.2)" : "#11141c"}; border:1px solid ${picked ? "#c59dff" : "var(--aeris-border)"}; font-size:0.8em;">
                                <span><strong>${esc(q.name)}</strong> — <span style="color:var(--aeris-text-muted);">${esc(q.summary)}</span></span>
                                <span style="color:${picked ? "#4cd98a" : "#c59dff"}; font-weight:700; flex-shrink:0;">${picked ? "✓ Kept" : "Keep"}</span>
                              </div>
                            `;
                          }).join("")}
                        </div>
                      ` : ""}
                    </div>
                  ` : `
                    <div style="display:flex; gap:6px; align-items:center;">
                      <select id="cc-quirk-cat" style="flex:1; font-size:0.8em;">
                        <option value="all" ${this.quirkCategoryFilter === "all" ? "selected" : ""}>All 48 Quirks (6 Categories)</option>
                        ${QUIRK_CATEGORIES.map(c => `<option value="${esc(c.id)}" ${this.quirkCategoryFilter === c.id ? "selected" : ""}>${c.label}</option>`).join("")}
                      </select>
                      <button type="button" id="cc-roll-random-quirks-btn" class="aeris-btn-mini" style="border-color:#c59dff; color:#e6d4ff; font-size:0.78em;" title="Surprise me with a random quirk">🎲 Surprise Me</button>
                    </div>
                    <div style="max-height:155px; overflow-y:auto; display:flex; flex-direction:column; gap:3px; padding-right:2px;">
                      ${visibleQuirks.map(q => {
                        const picked = selIds.includes(q.id);
                        return `
                          <div class="cc-toggle-quirk-row" data-qid="${esc(q.id)}" style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 7px; border-radius:4px; cursor:pointer; background:${picked ? "rgba(197,157,255,0.18)" : "#11141c"}; border:1px solid ${picked ? "#c59dff" : "var(--aeris-border)"}; font-size:0.78em;">
                            <div style="min-width:0;">
                              <strong style="color:${picked ? "#e6d4ff" : "var(--aeris-text)"};">${esc(q.name)}</strong>
                              <span style="color:var(--aeris-text-muted);"> — ${esc(q.summary)}</span>
                            </div>
                            <span style="color:${picked ? "#4cd98a" : "var(--aeris-accent-strong)"}; font-weight:700; flex-shrink:0;">${picked ? "✓" : "+"}</span>
                          </div>
                        `;
                      }).join("")}
                    </div>
                  `}
                </div>
              `;
            })() : ""}
          </div>
        </div>
      `;
    }

    // ── STEP 7: SPELLS, PSIONIC POWERS, MARTIAL MANEUVERS, SPHERE TALENTS & AKASHIC VEILS ──
    else if (step === 7) {
      const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      if (!derived.hasCaster) {
        bodyHtml = `
          <div class="aeris-section-title">Step 7: Spells, Powers, Maneuvers &amp; Spheres</div>
          <div class="aeris-card" style="text-align:center; padding:42px 24px;">
            <i class="fas fa-ban" style="font-size:2.6em; color:var(--aeris-text-muted); margin-bottom:10px;"></i>
            <h3 style="margin:0 0 8px 0; color:var(--aeris-accent-strong);">No Active Spellcasting / Power / Initiator Class</h3>
            <p style="font-size:0.9em; color:var(--aeris-text-muted); max-width:520px; margin:0 auto;">
              This step unlocks automatically for Spellcasters, Psionic Manifesters, Path of War Initiators, Spheres of Power/Might classes, Akashic Veilweavers, or classes using a Spell/Maneuver/Sphere Archetype! Continue to Step 8: Gear &amp; Wealth.
            </p>
          </div>
        `;
      } else {
        const activeCaster = derived.casterClasses.find(c => c.name === this.selectedCasterClassName) || derived.casterClasses[0];
        this.selectedCasterClassName = activeCaster.name;
        const pSys = activeCaster.powerSystem || "spells";
        const pMeta = POWER_SYSTEM_META[pSys] || POWER_SYSTEM_META.spells;
        const maxCastLvl = activeCaster.maxSpellLevel;
        const term = (this.spellSearch || "").trim().toLowerCase();

        const classMatchingEntries = [];
        const disciplinesSet = new Set();

        // 1. Standard PF1e Compendium Spells (only when this class uses Vancian spells)
        if (pSys === "spells") {
          for (const sp of data.spells) {
            let spLvl = activeCaster.isCustom
              ? Number(sp.system?.level ?? 0)
              : getSpellLevelForCasterClass(sp, activeCaster.name);
            if (spLvl === null || spLvl === undefined) continue;
            if (spLvl > maxCastLvl) continue;
            if (term && !sp.name.toLowerCase().includes(term)) continue;
            if (this.spellLevelFilter !== "all" && spLvl !== Number(this.spellLevelFilter)) continue;
            classMatchingEntries.push({
              id: sp._id,
              pack: sp._packCollection,
              name: sp.name,
              img: sp.img || "icons/magic/symbols/runes-star-blue.webp",
              spLvl,
              sub: `${activeCaster.name} Level ${spLvl}`,
              summary: "",
              isPackEntry: false,
              powerSystem: "spells"
            });
          }
        }

        // 2. Enabled Expansion Pack Spells / Psionic Powers / Martial Maneuvers / Sphere Talents / Akashic Veils
        const packPowers = getEnabledPackPowers(gmCfg, {
          powerSystem: pSys,
          className: activeCaster.name,
          maxLevel: maxCastLvl
        });
        for (const pp of packPowers) {
          if (pp.discipline || pp.school) disciplinesSet.add(pp.discipline || pp.school);
          if (this.powerDisciplineFilter !== "all" && (pp.discipline || pp.school) !== this.powerDisciplineFilter) continue;
          if (this.spellLevelFilter !== "all" && Number(pp.level) !== Number(this.spellLevelFilter)) continue;
          if (term && !pp.name.toLowerCase().includes(term) && !String(pp.summary || "").toLowerCase().includes(term) && !String(pp.discipline || "").toLowerCase().includes(term)) continue;
          classMatchingEntries.push({
            id: pp.id,
            pack: `pack:${pp._packId}`,
            name: pp.name,
            img: pSys === "maneuvers" ? "icons/skills/melee/strike-sword-steel-yellow.webp"
              : pSys === "psionics" ? "icons/magic/perception/third-eye-blue-red.webp"
              : pSys === "spheres" ? "icons/magic/symbols/orb-beam-blue.webp"
              : pSys === "akasha" ? "icons/magic/symbols/runes-star-magenta.webp"
              : "icons/magic/symbols/runes-star-blue.webp",
            spLvl: Number(pp.level || 1),
            sub: `${pp.discipline || pp.school || pMeta.itemLabel} · Tier/Lvl ${pp.level} · [${pp._packShortName}]`,
            summary: pp.summary || "",
            isPackEntry: true,
            powerSystem: pSys
          });
        }

        const visibleEntries = classMatchingEntries.slice(0, 140);
        const sortedDisciplines = Array.from(disciplinesSet).sort();

        bodyHtml = `
          <div class="aeris-section-title">
            <span>Step 7: ${pMeta.icon} ${pMeta.label} — ${esc(activeCaster.name)} (Up to Level/Tier ${maxCastLvl})</span>
            <span class="aeris-count-pill">${classMatchingEntries.length} matching ${pMeta.plural.toLowerCase()}</span>
          </div>
          <div class="aeris-columns" style="min-height:440px;">
            <div class="aeris-col aeris-panel" style="flex:1.2;">
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                ${derived.casterClasses.length > 1 ? `
                  <select id="cc-spell-caster" style="min-width:150px;">
                    ${derived.casterClasses.map(c => `<option value="${esc(c.name)}" ${c.name === activeCaster.name ? "selected" : ""}>${esc(c.name)} (${POWER_SYSTEM_META[c.powerSystem || "spells"]?.plural || "Spells"} L${c.maxSpellLevel})</option>`).join("")}
                  </select>
                ` : ""}
                <input type="text" id="cc-spell-search" value="${esc(this.spellSearch)}" placeholder="🔍 Search ${esc(pMeta.label.toLowerCase())}..." style="flex:1;">
                ${sortedDisciplines.length > 1 ? `
                  <select id="cc-power-disc" style="width:155px;">
                    <option value="all" ${this.powerDisciplineFilter === "all" ? "selected" : ""}>All Disciplines / Spheres</option>
                    ${sortedDisciplines.map(d => `<option value="${esc(d)}" ${this.powerDisciplineFilter === d ? "selected" : ""}>${esc(d)}</option>`).join("")}
                  </select>
                ` : ""}
                <select id="cc-spell-lvl" style="width:105px;">
                  <option value="all" ${this.spellLevelFilter === "all" ? "selected" : ""}>All (${pSys === "spells" ? "0" : "1"}–${maxCastLvl})</option>
                  ${Array.from({ length: maxCastLvl + (pSys === "spells" ? 1 : 0) }, (_, idx) => {
                    const l = pSys === "spells" ? idx : idx + 1;
                    return `<option value="${l}" ${String(this.spellLevelFilter) === String(l) ? "selected" : ""}>Level ${l}</option>`;
                  }).join("")}
                </select>
              </div>
              <div class="aeris-list" data-scroll-key="spell-list">
                ${visibleEntries.map(en => `
                  <div class="aeris-list-row cc-add-spell-row" data-id="${esc(en.id)}" data-pack="${esc(en.pack)}" data-name="${esc(en.name)}" data-img="${esc(en.img)}" data-caster="${esc(activeCaster.name)}" data-splvl="${en.spLvl}" data-packentry="${en.isPackEntry ? "1" : "0"}" data-psys="${esc(en.powerSystem)}" data-preview-title="${esc(en.name)}" data-preview-meta="${esc(en.sub)}" data-preview-body="${esc(en.summary || "")}" data-preview-pack="${en.isPackEntry ? "" : esc(en.pack)}" data-preview-id="${en.isPackEntry ? "" : esc(en.id)}">
                    <img src="${en.img}" width="24" height="24" loading="lazy" />
                    <div class="aeris-row-main">
                      <span class="aeris-row-title">${esc(en.name)}</span>
                      <span class="aeris-row-sub">${esc(en.sub)}${en.summary ? ` — ${esc(en.summary)}` : ""}</span>
                    </div>
                    <span class="aeris-price-badge">+ Add</span>
                  </div>
                `).join("") || `<div class="aeris-empty-state">No ${esc(pMeta.plural.toLowerCase())} match your filter (Level 0–${maxCastLvl}).</div>`}
              </div>
            </div>
            <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:0.95;">
              <div class="aeris-section-title">Selected Spells / Powers / Talents (${st.spells.length})</div>
              <div class="aeris-list">
                ${st.spells.map((sp, i) => `
                  <div class="aeris-list-row" style="justify-content:space-between;">
                    <span><strong>${esc(sp.name)}</strong>${sp.casterClass ? ` <span style="color:var(--aeris-text-muted); font-size:0.85em;">(${esc(sp.casterClass)} L${sp.spellLevel ?? 0})</span>` : ""}</span>
                    <button type="button" class="cc-del-spell-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                  </div>
                `).join("") || '<div class="aeris-empty-state">Nothing selected yet. Click entries on the left to add them.</div>'}
              </div>
            </div>
          </div>
        `;
      }
    }

    // ── STEP 8: LIVE STARTING SHOP, EQUIPMENT OUTFITTER & AUTO-LOADOUTS ──
    else if (step === 8) {
      const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      const cart = Array.isArray(st.purchasedGear) ? st.purchasedGear : [];
      const term = (this.shopSearch || "").trim().toLowerCase();
      const filteredCatalog = PLAYER_SHOP_CATALOG.filter(item => {
        if (this.shopCat !== "all" && item._cat !== this.shopCat) return false;
        if (term && !item.name.toLowerCase().includes(term)) return false;
        return true;
      });
      const overBudget = derived.remainingGold < 0;

      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 8: Starting Equipment Outfitter &amp; Shop (Est. AC: ${derived.previewAc})</span>
          <span class="aeris-count-pill" style="color:${overBudget ? "var(--aeris-danger)" : "var(--aeris-accent-strong)"};">
            Gold Left: ${derived.remainingGold.toLocaleString()} / ${derived.baseGold.toLocaleString()} GP
          </span>
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px; padding:8px 10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
            <strong style="font-size:0.84em; color:var(--aeris-accent-strong);">⚡ 1-Click Class-Recommended Loadouts (Auto-Scaled to Your ${derived.baseGold.toLocaleString()} GP Budget):</strong>
            ${cart.length > 0 ? `<button type="button" id="cc-shop-clear-btn" class="aeris-btn-mini" style="color:var(--aeris-danger); font-size:0.78em;">🗑️ Clear Cart</button>` : ""}
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px;">
            ${PLAYER_LOADOUT_TEMPLATES.map(t => `
              <button type="button" class="cc-loadout-btn aeris-btn-mini" data-kit="${t.id}" title="${esc(t.desc)}" style="text-align:left; padding:6px 8px; display:flex; flex-direction:column; gap:2px;">
                <strong style="color:var(--aeris-text);">${t.label}</strong>
                <span style="font-size:0.74em; color:var(--aeris-text-muted); white-space:normal;">${esc(t.desc)}</span>
              </button>
            `).join("")}
          </div>
        </div>

        ${overBudget ? `
          <div class="aeris-callout" style="border-left-color:var(--aeris-danger); background:rgba(242,108,108,0.12); font-size:0.84em;">
            <strong style="color:var(--aeris-danger);">⚠️ Over Starting Gold Budget by ${Math.abs(derived.remainingGold).toLocaleString()} GP!</strong> Remove items or lower enhancement tiers before finalizing${isGM ? " (GM can still override)" : ""}.
          </div>
        ` : ""}

        <div class="aeris-columns" style="min-height:380px;">
          <div class="aeris-col aeris-panel" style="flex:1.1;">
            <div style="display:flex; gap:5px; flex-wrap:wrap;">
              ${[
                { id: "all", label: "All" },
                { id: "weapon", label: "⚔️ Weapons" },
                { id: "armor", label: "🛡️ Armor" },
                { id: "magic", label: "✨ Magic Gear" },
                { id: "supply", label: "🎒 Supplies & Tools" }
              ].map(c => `
                <button type="button" class="cc-shop-cat-btn aeris-btn-mini ${this.shopCat === c.id ? "selected" : ""}" data-cat="${c.id}" style="padding:4px 8px; font-size:0.78em; ${this.shopCat === c.id ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong); background:var(--aeris-bg-selected);" : ""}">${c.label}</button>
              `).join("")}
            </div>
            <input type="text" id="cc-shop-search" value="${esc(this.shopSearch)}" placeholder="🔍 Search weapons, armor, Big Six, tools, materials..." style="font-size:0.84em;">
            <div class="aeris-list">
              ${filteredCatalog.map(item => {
                const price = computePlayerCartItemPrice(item);
                const canAfford = price <= derived.remainingGold + 0.001 || isGM;
                const sub = item.kind === "weapon"
                  ? `Dmg ${item.die}${item.isRanged ? " · Ranged" : " · Melee"}`
                  : (item.kind === "armor" || item.kind === "shield")
                    ? `AC +${item.acBase * derived.scale}${item.maxDex != null ? ` · Max Dex ${item.maxDex * derived.scale}` : ""}`
                    : item.kind === "magic"
                      ? `Magic Gear (${item.slot || "wondrous"})`
                      : `Adventuring / Crafting Supply`;
                return `
                  <div class="aeris-list-row" data-preview-title="${esc(item.name)}" data-preview-meta="${esc(sub)} · ${price.toLocaleString()} GP" data-preview-body="${esc(item.desc || `${item.name} (${sub}). Base Price: ${price.toLocaleString()} GP.`)}" style="justify-content:space-between; opacity:${canAfford ? "1" : "0.55"};">
                    <div style="display:flex; align-items:center; gap:7px; min-width:0; flex:1;">
                      <img src="${item.img || "icons/svg/item-bag.svg"}" width="24" height="24" loading="lazy" />
                      <div style="min-width:0;">
                        <div class="aeris-row-title">${esc(item.name)}</div>
                        <div class="aeris-row-sub">${esc(sub)}</div>
                      </div>
                    </div>
                    <button type="button" class="cc-shop-buy-btn aeris-btn-mini" data-catid="${esc(item.id)}" style="flex-shrink:0; border-color:${canAfford ? "var(--aeris-success)" : "var(--aeris-border)"}; color:${canAfford ? "var(--aeris-success)" : "var(--aeris-text-muted)"};">
                      + ${price.toLocaleString()} GP
                    </button>
                  </div>
                `;
              }).join("") || '<div class="aeris-empty-state">No shop items match your filter.</div>'}
            </div>
          </div>

          <div class="aeris-col aeris-panel" style="flex:1.1;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong style="color:var(--aeris-accent-strong);">🎒 Your Equipped Gear &amp; Cart (${cart.length} items · ${derived.gearSpent.toLocaleString()} GP)</strong>
              <span class="aeris-price-badge">Est. AC ${derived.previewAc}</span>
            </div>
            <div class="aeris-list">
              ${cart.map((g, idx) => {
                const cost = computePlayerCartItemPrice(g);
                const canEnh = g.kind === "weapon" || g.kind === "armor" || g.kind === "shield";
                const canTier = g.kind === "magic" && !g.priceOverride;
                const dispName = canEnh && Number(g.enh || 0) > 0
                  ? `+${g.enh} ${g.name}`
                  : canTier
                    ? `${g.name} +${g.tier || 1}`
                    : g.name;
                return `
                  <div class="aeris-list-row" style="justify-content:space-between; gap:6px;">
                    <div style="display:flex; align-items:center; gap:6px; min-width:0; flex:1;">
                      <input type="checkbox" class="cc-cart-equip" data-idx="${idx}" ${g.equipped !== false ? "checked" : ""} title="Equipped on creation">
                      <img src="${g.img || "icons/svg/item-bag.svg"}" width="22" height="22" />
                      <div style="min-width:0;">
                        <div class="aeris-row-title" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(dispName)}</div>
                        <div class="aeris-row-sub">${cost.toLocaleString()} GP${(g.qty || 1) > 1 ? ` (×${g.qty})` : ""}</div>
                      </div>
                    </div>
                    <div style="display:flex; align-items:center; gap:3px; flex-shrink:0;">
                      ${canEnh ? `
                        <select class="cc-cart-enh" data-idx="${idx}" style="font-size:0.75em; padding:1px 3px;" title="Magic Enhancement Bonus">
                          ${[0, 1, 2, 3, 4, 5].map(e => `<option value="${e}" ${Number(g.enh || 0) === e ? "selected" : ""}>${e === 0 ? "Std" : `+${e}`}</option>`).join("")}
                        </select>
                      ` : canTier ? `
                        <select class="cc-cart-tier" data-idx="${idx}" style="font-size:0.75em; padding:1px 3px;" title="Magic Bonus Tier">
                          ${(String(g.bonusType || "").startsWith("ab_") ? [2, 4, 6] : g.bonusType === "armorAc" ? [1, 2, 4, 6, 8] : [1, 2, 3, 4, 5]).map(t => `<option value="${t}" ${Number(g.tier || 1) === t ? "selected" : ""}>+${t}</option>`).join("")}
                        </select>
                      ` : `
                        <button type="button" class="cc-cart-qty aeris-btn-mini" data-idx="${idx}" data-delta="-1">−</button>
                        <strong style="min-width:16px; text-align:center; font-size:0.8em;">${g.qty || 1}</strong>
                        <button type="button" class="cc-cart-qty aeris-btn-mini" data-idx="${idx}" data-delta="1">+</button>
                      `}
                      <button type="button" class="cc-cart-del aeris-btn-mini" data-idx="${idx}" style="color:var(--aeris-danger);">✕</button>
                    </div>
                  </div>
                `;
              }).join("") || '<div class="aeris-empty-state">Your pack is empty! Pick a 1-Click Class Loadout above or buy weapons, armor, and gear on the left.</div>'}
            </div>
          </div>
        </div>
      `;
    }

    // ── STEP 9: REVIEW & FINALIZE ──
    else {
      const scale = st.isD200 ? 10 : 1;
      const missing = [];
      if (!st.identity.name?.trim()) missing.push("Character Name (Step 1)");
      if (!st.race) missing.push("Race / Heritage (Step 3)");
      if (!st.levelPlan.every(l => Boolean(l.classDef))) missing.push("Class for every level (Step 4)");
      if (st.statMethod === "point_buy" && derived.pbRemainingNative < 0) missing.push("Point Buy budget exceeded (Step 2)");
      if (!derived.skillPools.valid) {
        missing.push(derived.skillPools.backgroundEnabled && derived.skillPools.adventureRemainingNative < 0
          ? "Adventure skill rank budget exceeded — Background ranks can only be spent on BG skills (Step 5)"
          : "Too many skill ranks spent (Step 5)");
      }
      if (derived.remainingGold < 0 && !isGM) missing.push("Starting Gold budget exceeded (Step 8)");
      if (gmCfg.enforceArchetypeConflicts !== false && !isGM && (derived.archetypeConflicts || []).length > 0) {
        const unapproved = derived.archetypeConflicts.filter(c => {
          const ids = st.archetypesByClass?.[c.className] || [];
          const approved = st.gmApprovedBypasses?.archetypes || [];
          return !ids.some(id => approved.includes(`${c.className.toLowerCase()}::${id}`));
        });
        if (unapproved.length > 0) missing.push("Unresolved Archetype Conflict (Step 4)");
      }

      bodyHtml = `
        <div class="aeris-section-title">Step 9: Final Review &amp; Character Creation</div>
        ${missing.length > 0 ? `
          <div class="aeris-callout" style="border-left-color:var(--aeris-danger); background:rgba(242,108,108,0.12);">
            <strong style="color:var(--aeris-danger);">⚠️ Please resolve before finalizing:</strong> ${missing.join(" · ")}
          </div>
        ` : `
          <div class="aeris-callout" style="border-left-color:var(--aeris-success); background:rgba(76,217,138,0.12);">
            <strong style="color:var(--aeris-success);">✔️ Character Ready!</strong> Clicking Finalize will create your official PF1e v12 Actor${!Actor.canUserCreate(game.user) ? " via the GM Relay" : ""} and launch you into the world.
          </div>
        `}

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
          <div class="aeris-card" style="display:flex; gap:12px; align-items:center;">
            <img src="${st.identity.portrait || "icons/svg/mystery-man.svg"}" width="64" height="64" style="border-radius:8px; border:2px solid var(--aeris-accent); object-fit:cover;" />
            <div>
              <strong style="font-size:1.2em; color:var(--aeris-accent-strong);">${st.identity.name || "(Unnamed)"}</strong>
              <div style="font-size:0.86em;">${st.race?.name || "No Race"} · ${derived.classSummary} (Level ${st.startingLevel})</div>
              <div style="font-size:0.8em; color:var(--aeris-text-muted);">Ruleset: ${st.isD200 ? "D200 (10x Granularity)" : "Classic Pathfinder 1e"} · Alignment: ${(st.identity.alignment || "n").toUpperCase()} · Deity: ${st.identity.religion || "None"}</div>
            </div>
          </div>

          <div class="aeris-card" style="display:grid; grid-template-columns: repeat(4, 1fr); gap:6px; text-align:center;">
            <div><div class="aeris-field-label">Total HP</div><strong style="font-size:1.15em; color:var(--aeris-success);">${derived.totalHp}</strong></div>
            <div><div class="aeris-field-label">Est. AC</div><strong style="font-size:1.15em; color:#7ec8e3;">${derived.previewAc}</strong></div>
            <div><div class="aeris-field-label">BAB</div><strong style="font-size:1.15em;">+${derived.bab}</strong></div>
            <div><div class="aeris-field-label">Gold Left</div><strong style="font-size:1.15em; color:var(--aeris-accent-strong);">${Math.max(0, derived.remainingGold).toLocaleString()} GP</strong></div>
            <div><div class="aeris-field-label">Fort</div><strong>${derived.fort >= 0 ? `+${derived.fort}` : derived.fort}</strong></div>
            <div><div class="aeris-field-label">Ref</div><strong>${derived.ref >= 0 ? `+${derived.ref}` : derived.ref}</strong></div>
            <div><div class="aeris-field-label">Will</div><strong>${derived.will >= 0 ? `+${derived.will}` : derived.will}</strong></div>
            <div><div class="aeris-field-label">Gear Items</div><strong>${(st.purchasedGear || []).length}</strong></div>
          </div>
        </div>

        <div class="aeris-card" style="display:grid; grid-template-columns: repeat(6, 1fr); gap:8px; text-align:center;">
          ${ABILITIES.map(ab => `
            <div style="background:#11141c; padding:6px; border-radius:5px; border:1px solid var(--aeris-border);">
              <div class="aeris-field-label">${ab.key.toUpperCase()}</div>
              <strong style="font-size:1.2em;">${Math.round(derived.finalAbilitiesNative[ab.key])}</strong>
              <div style="font-size:0.82em; color:var(--aeris-accent-strong);">${derived.finalMods[ab.key] >= 0 ? `+${derived.finalMods[ab.key]}` : derived.finalMods[ab.key]}</div>
            </div>
          `).join("")}
        </div>

        ${(() => {
          const allArchNames = [];
          for (const [cls, ids] of Object.entries(st.archetypesByClass || {})) {
            for (const id of (ids || [])) {
              const a = getArchetypeById(id);
              if (a) allArchNames.push(`${a.name} (${cls})`);
            }
          }
          const allOptNames = [];
          for (const [cls, ids] of Object.entries(st.classOptionsByClass || {})) {
            for (const id of (ids || [])) {
              const o = getClassOptionById(id);
              if (o) allOptNames.push(`${o.name} [${o.group}]`);
            }
          }
          if (!allArchNames.length && !allOptNames.length && !derived.archetypeConflicts?.length) return "";
          return `
            <div class="aeris-card" style="display:flex; flex-direction:column; gap:4px; font-size:0.84em;">
              ${allArchNames.length ? `<div><strong style="color:var(--aeris-accent-strong);">Archetypes:</strong> ${allArchNames.join(", ")}</div>` : ""}
              ${allOptNames.length ? `<div><strong style="color:var(--aeris-accent-strong);">Class Options:</strong> ${allOptNames.join(", ")}</div>` : ""}
              ${derived.archetypeConflicts?.length ? `<div style="color:var(--aeris-danger);"><strong>⚠️ Archetype Conflicts:</strong> ${derived.archetypeConflicts.map(c => `${c.className} (${c.feature}: ${c.archetypes.join(" + ")})`).join(" | ")}</div>` : ""}
            </div>
          `;
        })()}

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
          <div class="aeris-card">
            <label class="aeris-field-label">Feats &amp; Traits (${st.feats.length})</label>
            <div style="font-size:0.84em;">${st.feats.map(f => f.name).join(", ") || "None selected"}</div>
            ${gmCfg.enableCharacterQuirks !== false && (st.selectedQuirkIds || []).length > 0 ? `
              <div style="margin-top:6px; padding-top:5px; border-top:1px solid var(--aeris-border); font-size:0.82em; color:#d6b8ff;">
                <strong>🎲 D200 Quirks:</strong> ${st.selectedQuirkIds.map(id => GRANULAR_CHARACTER_QUIRKS.find(q => q.id === id)?.name).filter(Boolean).join(", ")}
              </div>
            ` : ""}
          </div>
          <div class="aeris-card">
            <label class="aeris-field-label">Spells / Powers / Talents (${st.spells.length}) &amp; Skills (${derived.totalSkillSpentNative}/${derived.totalSkillPointsNative} ranks)</label>
            <div style="font-size:0.84em;">${st.spells.length ? st.spells.map(s => s.name).join(", ") : "None selected"}</div>
          </div>
        </div>

        <button type="button" id="cc-finalize-btn" class="aeris-btn-primary" style="padding:12px; font-size:1.02em;" ${missing.length > 0 ? "disabled" : ""}>
          ✨ Finalize &amp; Create Character
        </button>
      `;
    }

    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    wrapper.innerHTML = `
      <div class="aeris-columns" style="flex:1; gap:12px;">
        <aside class="aeris-panel" style="width:245px; flex-shrink:0; justify-content:space-between;">
          <div style="display:flex; flex-direction:column; gap:8px;">
            <div class="aeris-card" style="display:flex; align-items:center; gap:9px;">
              <img src="${st.identity.portrait || "icons/svg/mystery-man.svg"}" width="40" height="40" style="border-radius:6px; border:1px solid var(--aeris-accent); object-fit:cover;" />
              <div style="min-width:0;">
                <strong style="display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--aeris-accent-strong);">${st.identity.name || "New Character"}</strong>
                <span style="font-size:0.75em; color:var(--aeris-text-muted);">Lvl ${st.startingLevel} · ${st.isD200 ? "D200 10x" : "PF1e 1x"}</span>
              </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:4px;">
              ${stepsMeta.map(s => `
                <button type="button" class="cc-step-nav aeris-tab-btn ${step === s.num ? "active" : ""}" data-step="${s.num}" ${s.disabled ? "disabled" : ""} style="justify-content:space-between; padding:7px 9px; font-size:0.82em; ${s.disabled ? "opacity:0.42; cursor:not-allowed;" : ""}">
                  <span>${s.icon} ${s.num}. ${s.label}</span>
                  <span style="color:${s.disabled ? "var(--aeris-text-muted)" : s.ok ? "var(--aeris-success)" : "var(--aeris-text-muted)"};">${s.disabled ? "—" : s.ok ? "✓" : "○"}</span>
                </button>
              `).join("")}
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:6px; border-top:1px solid var(--aeris-border); padding-top:8px;">
            <button type="button" id="cc-save-draft-btn" class="aeris-btn-mini" style="padding:6px;">💾 Save Draft</button>
            ${isGM ? `<button type="button" id="cc-gm-config-btn" class="aeris-btn-mini" style="padding:6px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">⚙️ GM Rules &amp; Welcome Screen</button>` : ""}
            <button type="button" id="cc-reset-draft-btn" class="aeris-btn-mini" style="padding:6px; color:var(--aeris-danger);">🗑️ Reset Draft</button>
          </div>
        </aside>

        <main class="aeris-col" style="flex:1;">
          <div class="aeris-panel aeris-col-scroll" style="flex:1; gap:10px;">
            ${bodyHtml}
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:4px;">
            <button type="button" id="cc-prev-step-btn" class="aeris-btn-mini" style="padding:7px 14px;" ${step <= 1 ? "disabled" : ""}>← Previous Step</button>
            <span style="font-size:0.8em; color:var(--aeris-text-muted);">Step ${step} of 9 · Auto-saves on step change</span>
            ${step < 9 ? `<button type="button" id="cc-next-step-btn" class="aeris-btn-primary" style="padding:7px 16px;">Next Step →</button>` : `<span></span>`}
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
    // Preserve scroll positions across re-renders (Archetype list, Feat list, Race/Class lists, Main pane!)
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

  _onRender() {
    const root = this.element;
    if (!root) return;

    // Restore scroll positions cleanly so toggling an archetype or skill never jumps to the top!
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

    // Bind universal floating hover previews across all selectable items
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

    const derivedNow = this._computeDerivedStats(gmCfg);
    const goToStep = async (nextStep) => {
      let target = Math.max(1, Math.min(9, nextStep));
      // Automatically skip Step 7 (Spells) for non-spellcasters
      if (target === 7 && !derivedNow.hasCaster) {
        target = nextStep > this.step ? 8 : 6;
      }
      this.step = target;
      await this._saveDraft({ silent: true });
      this.render();
    };

    root.querySelectorAll(".cc-step-nav").forEach(btn => {
      btn.addEventListener("click", () => goToStep(Number(btn.dataset.step)));
    });
    root.querySelector("#cc-prev-step-btn")?.addEventListener("click", () => goToStep(this.step - 1));
    root.querySelector("#cc-next-step-btn")?.addEventListener("click", () => goToStep(this.step + 1));
    root.querySelector("#cc-save-draft-btn")?.addEventListener("click", () => this._saveDraft({ silent: false }));
    root.querySelector("#cc-gm-config-btn")?.addEventListener("click", () => openCharacterCreatorGmSettings(() => this.render()));
    root.querySelector("#cc-reset-draft-btn")?.addEventListener("click", async () => {
      const ok = await DialogV2.confirm({
        window: { title: "Reset Character Draft?" },
        content: "<p>Clear all choices in your current character draft and start fresh?</p>"
      });
      if (!ok) return;
      await game.user.unsetFlag(MODULE_ID, "characterCreatorDraft");
      this.draft = this._createInitialState(gmCfg);
      this.step = 1;
      this.render();
    });

    // ── Step 1 Listeners ──
    const bindIdentity = (sel, key) => {
      root.querySelector(sel)?.addEventListener("input", e => {
        this.draft.identity[key] = e.target.value;
      });
    };
    bindIdentity("#cc-name", "name");
    bindIdentity("#cc-religion", "religion");
    bindIdentity("#cc-age", "age");
    bindIdentity("#cc-height", "height");
    bindIdentity("#cc-weight", "weight");
    bindIdentity("#cc-hair", "hair");
    bindIdentity("#cc-eyes", "eyes");
    bindIdentity("#cc-appearance", "appearance");
    bindIdentity("#cc-bio", "bio");

    root.querySelector("#cc-gender")?.addEventListener("change", e => { this.draft.identity.gender = e.target.value; });

    root.querySelector("#cc-alignment")?.addEventListener("change", e => { this.draft.identity.alignment = e.target.value; });
    root.querySelector("#cc-portrait-url")?.addEventListener("input", e => {
      this.draft.identity.portrait = e.target.value;
      const prev = root.querySelector("#cc-portrait-preview");
      if (prev && e.target.value) prev.src = e.target.value;
    });
    root.querySelector("#cc-pick-portrait-btn")?.addEventListener("click", () => {
      const FP = foundry.applications?.apps?.FilePicker?.implementation || globalThis.FilePicker;
      if (!FP) return ui.notifications.warn("FilePicker unavailable; paste an image URL instead.");
      new FP({
        type: "image",
        current: this.draft.identity.portrait || "",
        callback: (path) => {
          this.draft.identity.portrait = path;
          this.render();
        }
      }).render(true);
    });
    root.querySelector("#cc-d200-mode")?.addEventListener("change", e => {
      const prevD200 = Boolean(this.draft.isD200);
      const nextD200 = e.target.checked;
      this.draft.isD200 = nextD200;
      if (prevD200 !== nextD200) {
        const factor = nextD200 ? 10 : 0.1;
        this.draft.baseAbilitiesNative = this.draft.baseAbilitiesNative || {};
        for (const ab of ABILITIES) {
          const cur = Number(this.draft.baseAbilitiesNative[ab.key] ?? (Number(this.draft.baseAbilities?.[ab.key] ?? 10) * (prevD200 ? 10 : 1)));
          this.draft.baseAbilitiesNative[ab.key] = Math.round(cur * factor);
        }
        for (const lvl of (this.draft.levelPlan || [])) {
          if (lvl.asiSplit) {
            for (const ab of ABILITIES) {
              lvl.asiSplit[ab.key] = Math.round(Number(lvl.asiSplit[ab.key] || 0) * factor);
            }
          }
          if (lvl.hpGainedNative) lvl.hpGainedNative = Math.max(1, Math.round(lvl.hpGainedNative * factor));
        }
        if (this.draft.skillRanksNative) {
          for (const k of Object.keys(this.draft.skillRanksNative)) {
            this.draft.skillRanksNative[k] = Math.round(Number(this.draft.skillRanksNative[k] || 0) * factor);
          }
        }
        for (const cs of (this.draft.customSubskills || [])) {
          if (cs.rankNative !== undefined) cs.rankNative = Math.round(Number(cs.rankNative || 0) * factor);
        }
      }
      this.render();
    });
    root.querySelector("#cc-start-level")?.addEventListener("change", e => {
      const v = Math.max(gmCfg.minStartingLevel, Math.min(gmCfg.maxStartingLevel, parseInt(e.target.value, 10) || 1));
      this.draft.startingLevel = v;
      this._syncLevelPlanLength();
      this.render();
    });

    // ── Step 2 Listeners (Isolated Pools & Rerolls per Stat Method!) ──
    root.querySelector("#cc-stat-method")?.addEventListener("change", e => {
      this.draft.statMethod = e.target.value;
      this._normalizeDraftStructure();
      this.render();
    });
    root.querySelectorAll(".cc-stat-step").forEach(btn => btn.addEventListener("click", () => {
      const ab = btn.dataset.ab;
      const delta = parseInt(btn.dataset.delta, 10) || 0;
      const isD200 = Boolean(this.draft.isD200);
      const scale = isD200 ? 10 : 1;
      const minNat = Number(gmCfg.pointBuyMin ?? 7) * scale;
      const maxNat = Number(gmCfg.pointBuyMax ?? 18) * scale;
      this.draft.baseAbilitiesNative = this.draft.baseAbilitiesNative || {};
      const curNat = Number(this.draft.baseAbilitiesNative[ab] ?? Math.round((this.draft.baseAbilities[ab] || 10) * scale));
      const nextNat = Math.max(minNat, Math.min(maxNat, curNat + delta));
      this.draft.baseAbilitiesNative[ab] = nextNat;
      this.draft.baseAbilities[ab] = nextNat / scale;
      this.render();
    }));
    root.querySelectorAll(".cc-manual-stat").forEach(inp => inp.addEventListener("change", () => {
      const isD200 = Boolean(this.draft.isD200);
      const raw = parseInt(inp.value, 10) || (isD200 ? 100 : 10);
      const clampedNative = Math.max(isD200 ? 30 : 3, Math.min(isD200 ? 300 : 30, raw));
      this.draft.baseAbilitiesNative = this.draft.baseAbilitiesNative || {};
      this.draft.baseAbilitiesNative[inp.dataset.ab] = clampedNative;
      this.draft.baseAbilities[inp.dataset.ab] = isD200 ? (clampedNative / 10) : clampedNative;
      this.render();
    }));
    root.querySelectorAll(".cc-pool-assign").forEach(sel => sel.addEventListener("change", () => {
      this._normalizeDraftStructure();
      const m = this.draft.statMethod;
      this.draft.poolAssignmentsByMethod[m] = this.draft.poolAssignmentsByMethod[m] || {};
      this.draft.poolAssignmentsByMethod[m][sel.dataset.ab] = sel.value;
      this.render();
    }));
    root.querySelector("#cc-roll-stats-btn")?.addEventListener("click", async () => {
      this._normalizeDraftStructure();
      const m = this.draft.statMethod;
      const isD200 = Boolean(this.draft.isD200);
      // TRUE granular D200 dice (4d60kh3, 2d60 + 60, 3d60) — NEVER roll 1d6 and multiply by 10!
      const formula = isD200
        ? (m === "roll_4d6_drop" ? "4d60kh3"
          : m === "roll_2d6_plus_6" ? "2d60 + 60"
            : m === "custom_roll" ? (String(gmCfg.customRollFormula || "4d60kh3").trim() || "4d60kh3")
              : "3d60")
        : (m === "roll_4d6_drop" ? "4d6kh3"
          : m === "roll_2d6_plus_6" ? "2d6 + 6"
            : m === "custom_roll" ? (String(gmCfg.customRollFormula || "4d6kh3").trim() || "4d6kh3")
              : "3d6");
      const results = [];
      for (let i = 0; i < 6; i++) {
        try {
          const r = await new Roll(formula).evaluate();
          const val = Math.round(r.total);
          results.push(Math.max(isD200 ? 30 : 3, Math.min(isD200 ? 200 : 20, val)));
        } catch (err) {
          ui.notifications.error(`Invalid roll formula "${formula}": ${err.message}`);
          return;
        }
      }
      if ((this.draft.rolledPools[m] || []).length > 0 && !game.user.isGM) {
        this.draft.rerollsByMethod[m] = Number(this.draft.rerollsByMethod[m] || 0) + 1;
      }
      this.draft.rolledPools[m] = results.sort((a, b) => b - a);
      this.draft.poolAssignmentsByMethod[m] = { str: "0", dex: "1", con: "2", int: "3", wis: "4", cha: "5" };
      this.render();
    });

    // ── Step 3 Listeners (Race) ──
    root.querySelector("#cc-race-search")?.addEventListener("input", e => {
      this.raceSearch = e.target.value;
      this.render();
    });
    root.querySelectorAll(".cc-race-row").forEach(row => row.addEventListener("click", async () => {
      const doc = await CompendiumCache.getDocument(row.dataset.pack, row.dataset.id);
      if (!doc) return;
      const { mods, hasFlexPlus2 } = parseAbilityModsFromRaceDoc(doc);
      const isHuman = /\bhuman\b/i.test(doc.name);
      this.draft.race = {
        id: doc.id,
        pack: row.dataset.pack,
        name: doc.name,
        img: doc.img,
        isCustom: false,
        size: doc.system?.size || "med",
        speed: 30,
        mods,
        hasFlexPlus2,
        flexAbility: hasFlexPlus2 ? "str" : "",
        bonusFeat: isHuman,
        bonusSkillPerLvl: isHuman,
        descHtml: doc.system?.description?.value || ""
      };
      this.render();
    }));
    root.querySelector("#cc-custom-race-btn")?.addEventListener("click", () => {
      this.draft.race = {
        isCustom: true,
        name: "Custom Heritage",
        size: "med",
        speed: 30,
        mods: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
        hasFlexPlus2: false,
        flexAbility: "",
        bonusFeat: false,
        bonusSkillPerLvl: false,
        languages: "Common",
        traits: ""
      };
      this.render();
    });
    root.querySelector("#cc-race-flex-ab")?.addEventListener("change", e => {
      if (this.draft.race) this.draft.race.flexAbility = e.target.value;
      this.render();
    });
    root.querySelector("#cc-cr-name")?.addEventListener("input", e => { if (this.draft.race) this.draft.race.name = e.target.value; });
    root.querySelector("#cc-cr-size")?.addEventListener("change", e => { if (this.draft.race) this.draft.race.size = e.target.value; });
    root.querySelector("#cc-cr-speed")?.addEventListener("change", e => { if (this.draft.race) this.draft.race.speed = parseInt(e.target.value, 10) || 30; });
    root.querySelectorAll(".cc-cr-mod").forEach(inp => inp.addEventListener("change", () => {
      if (this.draft.race) {
        const raw = parseInt(inp.value, 10) || 0;
        this.draft.race.mods[inp.dataset.ab] = this.draft.isD200 ? Math.round(raw / 10) : raw;
      }
    }));
    root.querySelector("#cc-cr-bfeat")?.addEventListener("change", e => { if (this.draft.race) this.draft.race.bonusFeat = e.target.checked; });
    root.querySelector("#cc-cr-bskill")?.addEventListener("change", e => { if (this.draft.race) this.draft.race.bonusSkillPerLvl = e.target.checked; });
    root.querySelector("#cc-cr-lang")?.addEventListener("input", e => { if (this.draft.race) this.draft.race.languages = e.target.value; });
    root.querySelector("#cc-cr-traits")?.addEventListener("input", e => { if (this.draft.race) this.draft.race.traits = e.target.value; });

    // ── Step 4 Listeners (Classes Per-Level + Prestige + 3PP + Archetypes + Options) ──
    root.querySelectorAll(".cc-level-tab").forEach(btn => btn.addEventListener("click", () => {
      this.editingLevelIdx = Number(btn.dataset.idx);
      this.render();
    }));
    root.querySelectorAll(".cc-cls-kind-btn").forEach(btn => btn.addEventListener("click", () => {
      this.classKindFilter = btn.dataset.kind || "all";
      this.render();
    }));
    root.querySelector("#cc-class-search")?.addEventListener("input", e => {
      this.classSearch = e.target.value;
      this.render();
    });
    root.querySelector("#cc-arch-search")?.addEventListener("input", e => {
      this.archSearch = e.target.value;
      this.render();
    });
    root.querySelector("#cc-opt-search")?.addEventListener("input", e => {
      this.optSearch = e.target.value;
      this.render();
    });
    const assignClassToCurrentLevel = (classDef) => {
      const cur = this.draft.levelPlan[this.editingLevelIdx];
      if (!cur) return;
      const sameClass = cur.classDef && cur.classDef.name === classDef.name && Number(cur.classDef.hd) === Number(classDef.hd);
      cur.classDef = foundry.utils.deepClone(classDef);
      // Do NOT clear an already-rolled HP lock unless the class actually changed Hit Die (or GM)!
      if (!sameClass && (!cur.hpRolled || game.user.isGM)) {
        cur.hpGained = this._calcDefaultHpForLevel(classDef.hd || 8, cur.level, gmCfg.hpRule);
        cur.hpGainedNative = 0;
        cur.hpRolled = false;
      }
      this.render();
    };
    root.querySelectorAll(".cc-class-row").forEach(row => row.addEventListener("click", async () => {
      if (row.dataset.packentry === "1") {
        const packCls = getPackClassById(row.dataset.id);
        if (!packCls) return;
        assignClassToCurrentLevel({
          ...packCls,
          pack: row.dataset.pack,
          isCustom: false,
          classSkills: packCls.classSkills || {}
        });
        return;
      }
      const doc = await CompendiumCache.getDocument(row.dataset.pack, row.dataset.id);
      if (!doc) return;
      const def = estimateClassInfoFromDoc(doc);
      def.pack = row.dataset.pack;
      assignClassToCurrentLevel(def);
    }));
    root.querySelectorAll(".cc-arch-cb").forEach(cb => cb.addEventListener("change", () => {
      const cls = cb.dataset.cls;
      const archId = cb.dataset.archid;
      if (!cls || !archId) return;
      this.draft.archetypesByClass = this.draft.archetypesByClass || {};
      const currentIds = Array.from(this.draft.archetypesByClass[cls] || []);
      const list = new Set(currentIds);
      if (cb.checked) {
        const candidateObj = getArchetypeById(archId);
        const existingObjs = currentIds.map(id => getArchetypeById(id)).filter(Boolean);
        const conflicts = candidateObj ? checkArchetypeConflicts([...existingObjs, candidateObj]) : [];
        const bypassKey = `${cls.toLowerCase()}::${archId}`;
        const isBypassed = (this.draft.gmApprovedBypasses?.archetypes || []).includes(bypassKey);
        if (conflicts.length > 0 && gmCfg.enforceArchetypeConflicts !== false && !game.user.isGM && !isBypassed) {
          cb.checked = false;
          ui.notifications.warn(`🔒 Archetype conflict on: ${conflicts.map(c => c.feature).join(", ")}. Click "📨 Ask GM" to request a one-time exception.`);
          return;
        }
        list.add(archId);
      } else {
        list.delete(archId);
      }
      this.draft.archetypesByClass[cls] = Array.from(list);
      // Re-sync default HP if archetype changed Hit Die (e.g. Legendary Monk d10)
      const archObjs = this.draft.archetypesByClass[cls].map(id => getArchetypeById(id)).filter(Boolean);
      for (const lvl of this.draft.levelPlan) {
        if (lvl.classDef?.name === cls && !lvl.hpRolled) {
          const eff = applyArchetypeOverrides(lvl.classDef, archObjs);
          lvl.hpGained = this._calcDefaultHpForLevel(eff.hd || 8, lvl.level, gmCfg.hpRule);
        }
      }
      this.render();
    }));
    root.querySelectorAll(".cc-ask-gm-arch-btn").forEach(btn => btn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const cls = btn.dataset.cls;
      const archId = btn.dataset.archid;
      const archName = btn.dataset.archname;
      const reason = btn.dataset.reason || "Conflicting replaced class features";
      btn.disabled = true;
      btn.textContent = "⏳ Waiting...";
      const res = await requestGmPermissionBypass({
        kind: "archetype",
        itemKey: `${cls.toLowerCase()}::${archId}`,
        itemName: `${archName} (${cls})`,
        reason,
        details: `Character: ${this.draft.identity?.name || "Unnamed"}`
      });
      if (res.approved) {
        this.draft.gmApprovedBypasses = this.draft.gmApprovedBypasses || { archetypes: [], feats: [] };
        const key = `${cls.toLowerCase()}::${archId}`;
        if (!this.draft.gmApprovedBypasses.archetypes.includes(key)) this.draft.gmApprovedBypasses.archetypes.push(key);
        this.draft.archetypesByClass = this.draft.archetypesByClass || {};
        const set = new Set(this.draft.archetypesByClass[cls] || []);
        set.add(archId);
        this.draft.archetypesByClass[cls] = Array.from(set);
        await this._saveDraft({ silent: true });
        ui.notifications.info(res.message || `✅ GM approved "${archName}"!`);
      } else {
        ui.notifications.warn(res.message || `🚫 GM declined "${archName}".`);
      }
      this.render();
    }));
    root.querySelectorAll(".cc-opt-cb").forEach(cb => cb.addEventListener("change", () => {
      const cls = cb.dataset.cls;
      const optId = cb.dataset.optid;
      if (!cls || !optId) return;
      this.draft.classOptionsByClass = this.draft.classOptionsByClass || {};
      const list = new Set(this.draft.classOptionsByClass[cls] || []);
      if (cb.checked) list.add(optId);
      else list.delete(optId);
      this.draft.classOptionsByClass[cls] = Array.from(list);
      this.render();
    }));
    root.querySelectorAll(".cc-advance-existing-btn").forEach(btn => btn.addEventListener("click", () => {
      const existing = [];
      const seen = new Set();
      for (const l of this.draft.levelPlan) {
        if (!l.classDef) continue;
        const k = l.classDef.isCustom ? `custom:${l.classDef.name}` : `${l.classDef.pack}:${l.classDef.id}`;
        if (!seen.has(k)) { seen.add(k); existing.push(l.classDef); }
      }
      const picked = existing[Number(btn.dataset.idx)];
      if (picked) assignClassToCurrentLevel(picked);
    }));
    root.querySelector("#cc-custom-class-btn")?.addEventListener("click", () => {
      assignClassToCurrentLevel({
        id: foundry.utils.randomID(),
        pack: "",
        name: "Custom Class",
        img: "icons/svg/sword.svg",
        hd: 8,
        bab: "med",
        goodSaves: { fort: false, ref: true, will: true },
        skillsPerLevel: 4,
        isCaster: false,
        castingAbility: "int",
        castingType: "prepared",
        classSkills: {},
        isCustom: true
      });
    });
    root.querySelector("#cc-fill-all-levels-btn")?.addEventListener("click", () => {
      const cur = this.draft.levelPlan[this.editingLevelIdx];
      if (!cur?.classDef) return;
      for (let i = this.editingLevelIdx; i < this.draft.levelPlan.length; i++) {
        const slot = this.draft.levelPlan[i];
        const sameHd = slot.classDef && Number(slot.classDef.hd) === Number(cur.classDef.hd);
        slot.classDef = foundry.utils.deepClone(cur.classDef);
        if (!slot.hpRolled || (!sameHd && game.user.isGM)) {
          slot.hpGained = this._calcDefaultHpForLevel(cur.classDef.hd || 8, slot.level, gmCfg.hpRule);
          slot.hpGainedNative = 0;
          slot.hpRolled = false;
        }
      }
      this.render();
    });
    root.querySelector("#cc-roll-lvl-hp-btn")?.addEventListener("click", async () => {
      const cur = this.draft.levelPlan[this.editingLevelIdx];
      if (!cur?.classDef) return;
      const maxHpRerolls = Math.max(0, Number(gmCfg.maxLevelUpHpRerolls ?? 0));
      const used = Number(cur.hpRerollsUsed || 0);
      if (cur.hpRolled && used >= maxHpRerolls && !game.user.isGM) {
        ui.notifications.warn(`🔒 Level ${cur.level} HP roll is locked (${used}/${maxHpRerolls} rerolls used).`);
        return;
      }
      const isD200 = Boolean(this.draft.isD200);
      const hd = Number(cur.classDef.hd || 8);
      const dieFaces = isD200 ? hd * 10 : hd;
      // TRUE granular D200 Hit Die roll (1d60, 1d80, 1d100, 1d120)!
      const r = await new Roll(`1d${dieFaces}`).evaluate();
      const rolledNative = Math.max(1, Math.min(dieFaces, Math.round(r.total)));
      if (cur.hpRolled && !game.user.isGM) {
        cur.hpRerollsUsed = used + 1;
      }
      cur.hpGainedNative = rolledNative;
      cur.hpGained = isD200 ? (rolledNative / 10) : rolledNative;
      cur.hpRolled = true;
      // Persist immediately so closing & reopening the creator cannot reset the HP roll!
      await this._saveDraft({ silent: true });
      this.render();
    });
    root.querySelector("#cc-lvl-fc")?.addEventListener("change", e => {
      const cur = this.draft.levelPlan[this.editingLevelIdx];
      if (cur) cur.favoredBonus = e.target.value;
      this.render();
    });
    root.querySelectorAll(".cc-asi-step").forEach(btn => btn.addEventListener("click", () => {
      const cur = this.draft.levelPlan[this.editingLevelIdx];
      if (!cur || cur.level % 4 !== 0) return;
      const scale = this.draft.isD200 ? 10 : 1;
      const ab = btn.dataset.ab;
      const delta = parseInt(btn.dataset.delta, 10) || 0;
      if (!cur.asiSplit || typeof cur.asiSplit !== "object") {
        cur.asiSplit = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
        if (cur.asiAbility && cur.asiSplit[cur.asiAbility] !== undefined) cur.asiSplit[cur.asiAbility] = scale;
      }
      const curTotal = ABILITIES.reduce((a, x) => a + Math.max(0, Number(cur.asiSplit[x.key] || 0)), 0);
      const curVal = Math.max(0, Number(cur.asiSplit[ab] || 0));
      const rem = scale - curTotal;
      const applied = delta > 0 ? Math.min(delta, rem) : Math.max(delta, -curVal);
      cur.asiSplit[ab] = curVal + applied;
      this.render();
    }));
    const curLvlObj = this.draft.levelPlan[this.editingLevelIdx];
    if (curLvlObj?.classDef?.isCustom) {
      root.querySelector("#cc-ccls-name")?.addEventListener("input", e => { curLvlObj.classDef.name = e.target.value; });
      root.querySelector("#cc-ccls-hd")?.addEventListener("change", e => {
        curLvlObj.classDef.hd = parseInt(e.target.value, 10) || 8;
        curLvlObj.hpGained = this._calcDefaultHpForLevel(curLvlObj.classDef.hd, curLvlObj.level, gmCfg.hpRule);
        this.render();
      });
      root.querySelector("#cc-ccls-bab")?.addEventListener("change", e => { curLvlObj.classDef.bab = e.target.value; this.render(); });
      root.querySelector("#cc-ccls-skills")?.addEventListener("change", e => { curLvlObj.classDef.skillsPerLevel = parseInt(e.target.value, 10) || 2; this.render(); });
      root.querySelector("#cc-ccls-fort")?.addEventListener("change", e => { curLvlObj.classDef.goodSaves.fort = e.target.checked; this.render(); });
      root.querySelector("#cc-ccls-ref")?.addEventListener("change", e => { curLvlObj.classDef.goodSaves.ref = e.target.checked; this.render(); });
      root.querySelector("#cc-ccls-will")?.addEventListener("change", e => { curLvlObj.classDef.goodSaves.will = e.target.checked; this.render(); });
      root.querySelector("#cc-ccls-caster")?.addEventListener("change", e => { curLvlObj.classDef.isCaster = e.target.checked; this.render(); });
      root.querySelector("#cc-ccls-castab")?.addEventListener("change", e => { curLvlObj.classDef.castingAbility = e.target.value; });
    }

    // ── Step 5 Listeners (Granular ±1 and ±10 Skill Ranks + Two-Bucket Background Skills!) ──
    root.querySelectorAll(".cc-sk-filter-btn").forEach(btn => btn.addEventListener("click", () => {
      this.skillFilter = btn.dataset.filter || "all";
      this.render();
    }));
    root.querySelectorAll(".cc-sk-step").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const delta = parseInt(btn.dataset.delta, 10) || 0;
      const scale = this.draft.isD200 ? 10 : 1;
      const maxNat = this.draft.startingLevel * scale;
      const dCur = this._computeDerivedStats(gmCfg);
      const remNat = getRemainingForSkill(dCur.skillPools, isBackgroundSkill(id));
      this.draft.skillRanksNative = this.draft.skillRanksNative || {};
      const curNat = Math.max(0, Math.floor(Number(this.draft.skillRanksNative[id] ?? (Number(this.draft.skillRanks?.[id] || 0) * scale))));
      const applied = delta > 0 ? Math.min(delta, maxNat - curNat, Math.max(0, remNat)) : Math.max(delta, -curNat);
      const nextNat = Math.max(0, Math.min(maxNat, curNat + applied));
      this.draft.skillRanksNative[id] = nextNat;
      this.draft.skillRanks[id] = nextNat / scale;
      this.render();
    }));
    root.querySelector("#cc-add-subskill-btn")?.addEventListener("click", () => {
      const grp = root.querySelector("#cc-new-sub-group")?.value || "craft";
      const nm = root.querySelector("#cc-new-sub-name")?.value?.trim();
      if (!nm) return ui.notifications.warn("Enter a Craft / Profession / Perform specialty name.");
      const scale = this.draft.isD200 ? 10 : 1;
      const dCur = this._computeDerivedStats(gmCfg);
      const remNat = getRemainingForSkill(dCur.skillPools, isBackgroundSkill(grp));
      const initRank = Math.min(scale, remNat);
      this.draft.customSubskills.push({ group: grp, name: nm, rank: initRank / scale, rankNative: initRank });
      this.render();
    });
    root.querySelectorAll(".cc-sub-step").forEach(btn => btn.addEventListener("click", () => {
      const cs = this.draft.customSubskills[Number(btn.dataset.idx)];
      if (!cs) return;
      const delta = parseInt(btn.dataset.delta, 10) || 0;
      const scale = this.draft.isD200 ? 10 : 1;
      const maxNat = this.draft.startingLevel * scale;
      const dCur = this._computeDerivedStats(gmCfg);
      const remNat = getRemainingForSkill(dCur.skillPools, isBackgroundSkill(cs.group || "craft"));
      const curNat = Math.max(0, Math.floor(Number(cs.rankNative ?? (Number(cs.rank || 0) * scale))));
      const applied = delta > 0 ? Math.min(delta, maxNat - curNat, Math.max(0, remNat)) : Math.max(delta, -curNat);
      cs.rankNative = Math.max(0, Math.min(maxNat, curNat + applied));
      cs.rank = cs.rankNative / scale;
      this.render();
    }));
    root.querySelectorAll(".cc-sub-del").forEach(btn => btn.addEventListener("click", () => {
      this.draft.customSubskills.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));

    // ── Step 6 Listeners (Feats & Traits + Dedicated Trait Filter) ──
    root.querySelectorAll(".cc-feat-kind-btn").forEach(btn => btn.addEventListener("click", () => {
      this.featKindFilter = btn.dataset.kind || "all";
      this.render();
    }));
    root.querySelector("#cc-trait-cat")?.addEventListener("change", e => {
      this.traitCategoryFilter = e.target.value;
      this.render();
    });
    root.querySelector("#cc-feat-search")?.addEventListener("input", e => {
      this.featSearch = e.target.value;
      this.render();
    });
    root.querySelector("#cc-feat-source")?.addEventListener("change", e => {
      this.featSourceFilter = e.target.value;
      this.render();
    });
    root.querySelectorAll(".cc-add-feat-row").forEach(row => row.addEventListener("click", () => {
      if (row.dataset.blocked === "1") return;
      if (this.draft.feats.some(f => f.id === row.dataset.id || f.name.toLowerCase() === String(row.dataset.name || "").toLowerCase())) return;
      this.draft.feats.push({
        id: row.dataset.id,
        pack: row.dataset.pack,
        name: row.dataset.name,
        img: row.dataset.img,
        _isPackEntry: row.dataset.packentry === "1",
        isCustom: false,
        isTrait: row.dataset.istrait === "1"
      });
      this.render();
    }));
    root.querySelectorAll(".cc-ask-gm-feat-btn").forEach(btn => btn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const featName = btn.dataset.name;
      const reason = btn.dataset.reason || "Unmet feat prerequisite";
      btn.disabled = true;
      btn.textContent = "⏳ Waiting...";
      const res = await requestGmPermissionBypass({
        kind: "feat",
        itemKey: normalizeEntityKey(featName),
        itemName: featName,
        reason,
        details: `Character: ${this.draft.identity?.name || "Unnamed"}`
      });
      if (res.approved) {
        this.draft.gmApprovedBypasses = this.draft.gmApprovedBypasses || { archetypes: [], feats: [] };
        const key = normalizeEntityKey(featName);
        if (!this.draft.gmApprovedBypasses.feats.includes(key)) this.draft.gmApprovedBypasses.feats.push(key);
        if (!this.draft.feats.some(f => f.id === btn.dataset.id || f.name.toLowerCase() === key)) {
          this.draft.feats.push({
            id: btn.dataset.id,
            pack: btn.dataset.pack,
            name: featName,
            img: btn.dataset.img,
            _isPackEntry: btn.dataset.packentry === "1",
            isCustom: false,
            isTrait: btn.dataset.istrait === "1"
          });
        }
        await this._saveDraft({ silent: true });
        ui.notifications.info(res.message || `✅ GM approved "${featName}"!`);
      } else {
        ui.notifications.warn(res.message || `🚫 GM declined "${featName}".`);
      }
      this.render();
    }));
    root.querySelectorAll(".cc-del-feat-btn").forEach(btn => btn.addEventListener("click", () => {
      this.draft.feats.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));
    root.querySelector("#cc-add-cfeat-btn")?.addEventListener("click", () => {
      const name = root.querySelector("#cc-cfeat-name")?.value?.trim();
      const kind = root.querySelector("#cc-cfeat-kind")?.value || "feat";
      const desc = root.querySelector("#cc-cfeat-desc")?.value?.trim() || "";
      if (!name) return ui.notifications.warn("Enter a feat or trait name.");
      this.draft.feats.push({
        id: foundry.utils.randomID(),
        name,
        desc,
        isCustom: true,
        isTrait: kind === "trait"
      });
      this.render();
    });

    // ── Step 6B Listeners (Granular D200 Character Quirks) ──
    root.querySelector("#cc-quirk-cat")?.addEventListener("change", e => {
      this.quirkCategoryFilter = e.target.value || "all";
      this.render();
    });
    root.querySelectorAll(".cc-toggle-quirk-row").forEach(row => row.addEventListener("click", () => {
      const qid = row.dataset.qid;
      if (!qid) return;
      const maxQ = Math.max(1, Math.min(3, Number(gmCfg.maxCharacterQuirks || 1)));
      this.draft.selectedQuirkIds = Array.isArray(this.draft.selectedQuirkIds) ? this.draft.selectedQuirkIds : [];
      const idx = this.draft.selectedQuirkIds.indexOf(qid);
      if (idx >= 0) {
        this.draft.selectedQuirkIds.splice(idx, 1);
      } else {
        if (this.draft.selectedQuirkIds.length >= maxQ) {
          if (maxQ === 1) this.draft.selectedQuirkIds = [qid];
          else return ui.notifications.warn(`You can select at most ${maxQ} character quirk(s). Remove one first.`);
        } else {
          this.draft.selectedQuirkIds.push(qid);
        }
      }
      this.render();
    }));
    root.querySelectorAll(".cc-del-quirk-btn").forEach(btn => btn.addEventListener("click", () => {
      const qid = btn.dataset.qid;
      this.draft.selectedQuirkIds = (this.draft.selectedQuirkIds || []).filter(id => id !== qid);
      this.render();
    }));
    root.querySelector("#cc-draft-quirks-btn")?.addEventListener("click", () => {
      const drawn = drawRandomQuirks(3, []);
      this.draft.draftedQuirkIds = drawn.map(q => q.id);
      this.draft.selectedQuirkIds = [];
      this.render();
    });
    root.querySelector("#cc-roll-random-quirks-btn")?.addEventListener("click", () => {
      const maxQ = Math.max(1, Math.min(3, Number(gmCfg.maxCharacterQuirks || 1)));
      const drawn = drawRandomQuirks(maxQ, []);
      this.draft.selectedQuirkIds = drawn.map(q => q.id);
      this.render();
    });

    // ── Step 7 Listeners (Spells, Psionic Powers, Maneuvers, Spheres & Veils) ──
    root.querySelector("#cc-spell-caster")?.addEventListener("change", e => {
      this.selectedCasterClassName = e.target.value;
      this.spellLevelFilter = "all";
      this.powerDisciplineFilter = "all";
      this.render();
    });
    root.querySelector("#cc-spell-search")?.addEventListener("input", e => {
      this.spellSearch = e.target.value;
      this.render();
    });
    root.querySelector("#cc-power-disc")?.addEventListener("change", e => {
      this.powerDisciplineFilter = e.target.value;
      this.render();
    });
    root.querySelector("#cc-spell-lvl")?.addEventListener("change", e => {
      this.spellLevelFilter = e.target.value;
      this.render();
    });
    root.querySelectorAll(".cc-add-spell-row").forEach(row => row.addEventListener("click", () => {
      if (this.draft.spells.some(s => s.id === row.dataset.id)) return;
      this.draft.spells.push({
        id: row.dataset.id,
        pack: row.dataset.pack,
        name: row.dataset.name,
        img: row.dataset.img,
        casterClass: row.dataset.caster || "",
        spellLevel: Number(row.dataset.splvl ?? 0),
        _isPackEntry: row.dataset.packentry === "1",
        powerSystem: row.dataset.psys || "spells"
      });
      this.render();
    }));
    root.querySelectorAll(".cc-del-spell-btn").forEach(btn => btn.addEventListener("click", () => {
      this.draft.spells.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));

    // ── Step 8 Listeners (Live Equipment Outfitter & Starting Shop) ──
    root.querySelectorAll(".cc-loadout-btn").forEach(btn => btn.addEventListener("click", () => {
      const derivedCur = this._computeDerivedStats(gmCfg);
      this.draft.purchasedGear = buildPlayerStarterLoadout(btn.dataset.kit, derivedCur.baseGold);
      this.render();
    }));
    root.querySelector("#cc-shop-clear-btn")?.addEventListener("click", () => {
      this.draft.purchasedGear = [];
      this.render();
    });
    root.querySelectorAll(".cc-shop-cat-btn").forEach(btn => btn.addEventListener("click", () => {
      this.shopCat = btn.dataset.cat || "all";
      this.render();
    }));
    root.querySelector("#cc-shop-search")?.addEventListener("input", e => {
      this.shopSearch = e.target.value;
      this.render();
    });
    root.querySelectorAll(".cc-shop-buy-btn").forEach(btn => btn.addEventListener("click", () => {
      const catItem = PLAYER_SHOP_CATALOG.find(x => x.id === btn.dataset.catid);
      if (!catItem) return;
      this.draft.purchasedGear = this.draft.purchasedGear || [];
      if (catItem.kind === "supply" || catItem.kind === "consumable") {
        const existing = this.draft.purchasedGear.find(g => g.id === catItem.id);
        if (existing) {
          existing.qty = (existing.qty || 1) + 1;
          this.render();
          return;
        }
      }
      this.draft.purchasedGear.push({
        ...foundry.utils.deepClone(catItem),
        uid: foundry.utils.randomID(6),
        equipped: true,
        qty: 1
      });
      this.render();
    }));
    root.querySelectorAll(".cc-cart-equip").forEach(cb => cb.addEventListener("change", () => {
      const g = this.draft.purchasedGear?.[Number(cb.dataset.idx)];
      if (g) g.equipped = cb.checked;
      this.render();
    }));
    root.querySelectorAll(".cc-cart-enh").forEach(sel => sel.addEventListener("change", () => {
      const g = this.draft.purchasedGear?.[Number(sel.dataset.idx)];
      if (g) g.enh = parseInt(sel.value, 10) || 0;
      this.render();
    }));
    root.querySelectorAll(".cc-cart-tier").forEach(sel => sel.addEventListener("change", () => {
      const g = this.draft.purchasedGear?.[Number(sel.dataset.idx)];
      if (g) g.tier = parseInt(sel.value, 10) || 1;
      this.render();
    }));
    root.querySelectorAll(".cc-cart-qty").forEach(btn => btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.idx);
      const g = this.draft.purchasedGear?.[idx];
      if (!g) return;
      const next = (g.qty || 1) + Number(btn.dataset.delta);
      if (next <= 0) this.draft.purchasedGear.splice(idx, 1);
      else g.qty = next;
      this.render();
    }));
    root.querySelectorAll(".cc-cart-del").forEach(btn => btn.addEventListener("click", () => {
      this.draft.purchasedGear.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));

    // ── Step 9 Finalize ──
    root.querySelector("#cc-finalize-btn")?.addEventListener("click", async (ev) => {
      ev.currentTarget.disabled = true;
      ev.currentTarget.textContent = "⏳ Forging Character...";
      const derived = this._computeDerivedStats(gmCfg);

      const payload = {
        ...foundry.utils.deepClone(this.draft),
        basePlusAsiAbilities: derived.basePlusAsi,
        basePlusAsiNative: derived.basePlusAsiNative,
        finalAbilities: derived.finalAbilities,
        remainingGold: derived.remainingGold
      };

      // Direct creation if user has ACTOR_CREATE permission (GM or permitted player)
      if (Actor.canUserCreate(game.user)) {
        try {
          const actor = await finalizeActorCreationFromPayload(payload, game.user.id);
          ui.notifications.info(`🎉 Character "${actor.name}" created!`);
          await this.close();
          if (gmCfg.enableWelcomeScreen !== false) {
            new WorldWelcomeApp(actor).render({ force: true });
          } else {
            actor.sheet?.render(true);
          }
        } catch (err) {
          console.error(`[${MODULE_ID}] Direct character creation failed:`, err);
          ui.notifications.error(`Creation failed: ${err.message}`);
          this.render();
        }
        return;
      }

      // Permission-bypass GM Socket Relay for Players without ACTOR_CREATE permission!
      const onlineGm = game.users.find(u => u.active && u.isGM);
      if (onlineGm && game.socket) {
        await this._saveDraft({ silent: true });
        game.socket.emit(`module.${MODULE_ID}`, {
          action: "createCharacterFromWizard",
          userId: game.user.id,
          payload
        });
        ui.notifications.info("📨 Sent character to GM for instant creation...");
      } else {
        // Offline GM fallback: queue submission on user flags for 1-click GM approval on next login
        await game.user.setFlag(MODULE_ID, "pendingCharacterSubmission", {
          submittedAt: Date.now(),
          userId: game.user.id,
          userName: game.user.name,
          payload
        });
        ui.notifications.warn("No GM is currently online. Your completed character has been saved & queued — it will be finalized as soon as your GM approves it!");
        await this.close();
        if (gmCfg.enableWelcomeScreen !== false) {
          new WorldWelcomeApp(null).render({ force: true });
        }
      }
    });
  }
}

/**
 * Dedicated, Strictly GM-Only Character Creator Rules Control Center (ApplicationV2).
 * Registered both in Foundry Module Settings (`restricted: true`) and accessible from
 * the GM sidebar button inside CharacterCreatorApp & `game.aeris.openCharacterCreatorSettings()`.
 */
export class CharacterCreatorGmRulesApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.onSaveCallback = typeof options.onSaveCallback === "function" ? options.onSaveCallback : null;
    this.cfg = foundry.utils.deepClone(getCreatorGmConfig());
    this.activeTab = "general";
    this.raceFilter = "";
    this.classFilter = "";
    this.compendiumRaces = [];
    this.compendiumClasses = [];
    this._packsLoaded = false;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-creator-gm-rules",
    window: {
      title: "GM Character Creator Rules & Welcome Screen",
      icon: "fas fa-hat-wizard",
      resizable: true
    },
    position: {
      width: 980,
      height: 820
    },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"]
  };

  async _ensurePacks() {
    if (this._packsLoaded) return;
    const racePacks = CompendiumCache.resolvePacks(["pf1.races"], p => /race/i.test(`${p.collection} ${p.metadata.label}`));
    const classPacks = CompendiumCache.resolvePacks(["pf1.classes"], p => /class/i.test(`${p.collection} ${p.metadata.label}`) && !/abilit/i.test(p.collection));
    const [races, classes] = await Promise.all([
      CompendiumCache.getFilteredItems("creator:races", racePacks, e => e.type === "race"),
      CompendiumCache.getFilteredItems("creator:classes", classPacks, e => e.type === "class")
    ]);
    this.compendiumRaces = races.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumClasses = classes.sort((a, b) => a.name.localeCompare(b.name));
    this._packsLoaded = true;
  }

  async _prepareContext() {
    if (!game.user.isGM) return { forbidden: true };
    await this._ensurePacks();
    const pendingSubmissions = game.users
      .map(u => ({ user: u, sub: u.getFlag(MODULE_ID, "pendingCharacterSubmission") }))
      .filter(x => Boolean(x.sub?.payload));
    const compNames = new Set(this.compendiumClasses.map(c => normalizeEntityKey(c.name)));
    const expClasses = getEnabledExpansionClasses(this.cfg).filter(c => !compNames.has(normalizeEntityKey(c.name)));
    const allClasses = [...this.compendiumClasses, ...expClasses].sort((a, b) => a.name.localeCompare(b.name));
    return {
      forbidden: false,
      cfg: this.cfg,
      activeTab: this.activeTab,
      races: this.compendiumRaces,
      classes: allClasses,
      packSummaries: getPackSummaries(this.cfg),
      externalPacks: getExternalCompendiumPackSummaries(this.cfg),
      pendingSubmissions
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";

    if (data.forbidden) {
      wrapper.innerHTML = `<div class="aeris-callout" style="border-left-color:var(--aeris-danger);">Only the Gamemaster can configure Character Creator rules.</div>`;
      return wrapper;
    }

    const { cfg, activeTab, races, classes, packSummaries, externalPacks, pendingSubmissions } = data;
    const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

    const D = CREATOR_SETTING_DOCS;
    const tgl = (key, checked, strong = false) => SettingsHelpKit.renderSettingToggle({
      id: `ccg-cfg-${key}`,
      docKey: key,
      doc: D[key],
      checked: Boolean(checked),
      strong
    });
    const sld = (key, value, opts = {}) => SettingsHelpKit.renderSettingSlider({
      id: `ccg-cfg-${key}`,
      docKey: key,
      doc: D[key],
      value,
      ...opts
    });
    const num = (key, value, opts = {}) => SettingsHelpKit.renderSettingNumber({
      id: `ccg-cfg-${key}`,
      docKey: key,
      doc: D[key],
      value,
      ...opts
    });
    const sel = (key, value, options, subText = "") => SettingsHelpKit.renderSettingSelect({
      id: `ccg-cfg-${key}`,
      docKey: key,
      doc: D[key],
      value,
      options,
      subText
    });
    const hlp = (key) => SettingsHelpKit.renderHelpButton(key, D[key]);

    const allowedRaceCount = races.filter(r => isRaceAllowedByGm(r, cfg)).length;
    const allowedClassCount = classes.filter(c => isClassAllowedByGm(c, cfg)).length;
    const enabledPackCount = (packSummaries || []).filter(p => p.enabled).length;
    const bannedFeatCount = String(cfg.bannedFeatsCsv || "").split(/[,\n]+/).map(s => s.trim()).filter(Boolean).length;

    const tabs = [
      { id: "general", label: `General & Gold${pendingSubmissions.length ? ` (${pendingSubmissions.length})` : ""}` },
      { id: "packs", label: `Content Packs (${enabledPackCount}/${(packSummaries || []).length})` },
      { id: "races", label: `Races (${allowedRaceCount}/${races.length})` },
      { id: "classes", label: `Classes (${allowedClassCount}/${classes.length})` },
      { id: "feats", label: `Feats & Quirks${bannedFeatCount ? ` (${bannedFeatCount} banned)` : ""}` },
      { id: "rolls", label: `Stat Rolls & Rerolls` },
      { id: "welcome", label: `Welcome Screen (${(cfg.welcomeSlides || []).length})` }
    ];

    let tabBody = "";

    // ── TAB 1: GENERAL, ACCESS, LEVEL, GOLD & ALIGNMENTS ──
    if (activeTab === "general") {
      tabBody = `
        ${pendingSubmissions.length > 0 ? `
          <div class="aeris-card" style="border-color:var(--aeris-accent);">
            <div class="aeris-section-title" style="margin-bottom:6px;">Pending Offline Player Submissions (${pendingSubmissions.length})</div>
            ${pendingSubmissions.map(p => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:5px 0; border-bottom:1px solid rgba(255,255,255,0.06);">
                <span><strong>${esc(p.sub.payload.identity?.name || "Unnamed")}</strong> by <em>${esc(p.user.name)}</em> (Lvl ${p.sub.payload.startingLevel})</span>
                <button type="button" class="cc-approve-sub-btn aeris-btn-primary" data-uid="${p.user.id}" style="padding:4px 10px; font-size:0.82em;">Approve &amp; Create</button>
              </div>
            `).join("")}
          </div>
        ` : ""}

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:8px;">Access, Ruleset Mode &amp; Custom Content</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:12px;">
            ${tgl("enabled", cfg.enabled !== false, true)}
            ${tgl("autoOpenForNewPlayers", cfg.autoOpenForNewPlayers !== false)}
            ${tgl("defaultD200Mode", cfg.defaultD200Mode !== false)}
            ${tgl("allowPlayerModeToggle", cfg.allowPlayerModeToggle !== false)}
            ${tgl("allowMulticlassing", cfg.allowMulticlassing !== false)}
            ${tgl("allow3ppFavoredClass", cfg.allow3ppFavoredClass !== false)}
            ${tgl("allowCustomRace", cfg.allowCustomRace !== false)}
            ${tgl("allowCustomClass", cfg.allowCustomClass !== false)}
            ${tgl("allowCustomFeats", cfg.allowCustomFeats !== false)}
            ${(() => {
              const bgSt = getBackgroundSkillsStatus(cfg);
              return `<div>${tgl("enableBackgroundSkills", cfg.enableBackgroundSkills === true)}${bgSt.pf1Enabled ? '<div style="font-size:0.74em; color:#7ec8e3; margin-top:-2px; padding-left:2px;">Auto-active because PF1e System "Allow Background Skills" is ON.</div>' : ""}</div>`;
            })()}
            ${tgl("requireXpToLevelUp", cfg.requireXpToLevelUp !== false)}
            ${tgl("enforceArchetypeConflicts", cfg.enforceArchetypeConflicts !== false)}
            ${tgl("enforceFeatPrereqs", cfg.enforceFeatPrereqs !== false)}
            ${tgl("allowGranularPointBuy", cfg.allowGranularPointBuy !== false)}
          </div>
          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px;">
            ${sld("minStartingLevel", cfg.minStartingLevel ?? 1, { min: 1, max: 20, step: 1, prefix: "Level " })}
            ${sld("maxStartingLevel", cfg.maxStartingLevel ?? 1, { min: 1, max: 20, step: 1, prefix: "Level " })}
            ${sld("maxLevelUpHpRerolls", cfg.maxLevelUpHpRerolls ?? 0, {
              min: 0, max: 5, step: 1,
              formatDisplay: v => v <= 0 ? "0 (No Rerolls)" : (v === 1 ? "1 Reroll" : `${v} Rerolls`)
            })}
            ${sel("hpRule", cfg.hpRule || "max", [
              { value: "max", label: "Max HD Every Level" },
              { value: "half_plus_one", label: "Half HD + 1 (PFS)" },
              { value: "average", label: "Average (Rounded Up)" },
              { value: "rolled", label: "Rolled per Level" }
            ])}
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:8px;">Starting Wealth &amp; Additional Bonus Gold</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
            ${num("startingGoldOverride", cfg.startingGoldOverride || 0, {
              min: 0, step: 10,
              subText: "Leave at 0 for automatic Pathfinder 1e Wealth by Level."
            })}
            ${num("additionalStartingGold", cfg.additionalStartingGold || 0, {
              min: 0, step: 10,
              subText: "Always added ON TOP of automatic WBL or the override above."
            })}
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:8px;">Allowed Alignments</div>
          <div style="display:flex; gap:14px; flex-wrap:wrap;">
            ${ALIGNMENTS.map(a => `
              <label style="display:flex; align-items:center; gap:5px; cursor:pointer;">
                <input type="checkbox" class="ccg-align-cb" value="${a.key}" ${(cfg.allowedAlignments || []).includes(a.key) ? "checked" : ""}>
                ${a.label} (${a.key.toUpperCase()})
              </label>
            `).join("")}
          </div>
        </div>
      `;
    }

    // ── TAB 1B: MODULAR EXPANSION CONTENT PACKS (d20PFSRD 1PP + METZOFITZ 3PP + EXTERNAL COMPENDIUMS) ──
    else if (activeTab === "packs") {
      tabBody = `
        <div class="aeris-card" style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div>
            <strong style="color:var(--aeris-accent-strong);">Expansion Content Packs (d20PFSRD &amp; Library of Metzofitz)</strong>
            <div style="font-size:0.8em; color:var(--aeris-text-muted);">Toggle individual 1PP and 3PP books ON or OFF. Disabled packs hide their classes, prestige classes, archetypes, options, feats, and powers/maneuvers/spheres immediately.</div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" id="ccg-packs-all-on" class="aeris-btn-mini" style="color:var(--aeris-success); border-color:var(--aeris-success);">Enable All</button>
            <button type="button" id="ccg-packs-1pp-only" class="aeris-btn-mini" style="color:var(--aeris-accent-strong); border-color:var(--aeris-accent);">Paizo 1PP Only</button>
            <button type="button" id="ccg-packs-3pp-on" class="aeris-btn-mini" style="color:#c59dff; border-color:#c59dff;">Enable Metzofitz 3PP</button>
            <button type="button" id="ccg-packs-all-off" class="aeris-btn-mini" style="color:var(--aeris-danger); border-color:var(--aeris-danger);">Disable All</button>
            <button type="button" id="ccg-open-homebrew-arch" class="aeris-btn-mini" style="color:#4cd98a; border-color:#4cd98a;">Create / Bulk-Import Archetypes &amp; FCBs</button>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:8px;">
          ${(packSummaries || []).map(p => {
            const c = p.counts || {};
            const badges = [
              c.classes ? `${c.classes} Classes` : "",
              c.prestige ? `${c.prestige} Prestige` : "",
              c.archetypes ? `${c.archetypes} Archetypes` : "",
              c.options ? `${c.options} Class Options` : "",
              c.feats ? `${c.feats} Feats` : "",
              c.powers ? `${c.powers} Spells/Powers` : ""
            ].filter(Boolean);
            return `
              <label class="aeris-card" style="display:flex; align-items:flex-start; gap:10px; cursor:pointer; background:#11141c; border-color:${p.enabled ? "var(--aeris-accent)" : "var(--aeris-border)"}; opacity:${p.enabled ? "1" : "0.62"};">
                <input type="checkbox" class="ccg-pack-cb" data-packid="${esc(p.id)}" ${p.enabled ? "checked" : ""} style="margin-top:4px; transform:scale(1.15);">
                <div style="flex:1; min-width:0;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                    <strong style="font-size:0.98em; color:${p.enabled ? "var(--aeris-accent-strong)" : "var(--aeris-text)"};">${esc(p.name)}</strong>
                    <span class="aeris-price-badge" style="background:${p.category === "1pp" ? "rgba(76,217,138,0.16)" : "rgba(197,157,255,0.16)"}; color:${p.category === "1pp" ? "var(--aeris-success)" : "#c59dff"};">
                      ${p.category === "1pp" ? "PAIZO 1PP" : "METZOFITZ / 3PP"}
                    </span>
                  </div>
                  <div style="font-size:0.78em; color:var(--aeris-text-muted); margin:2px 0 4px 0;">${esc(p.publisher)}</div>
                  <div style="font-size:0.83em; margin-bottom:6px;">${esc(p.description)}</div>
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    ${badges.map(b => `<span class="aeris-count-pill" style="font-size:0.75em; padding:2px 7px;">${esc(b)}</span>`).join("")}
                  </div>
                </div>
              </label>
            `;
          }).join("")}
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
          <div class="aeris-section-title" style="margin-bottom:2px;">Installed External Foundry Compendium Packs (${(externalPacks || []).length})</div>
          <div style="font-size:0.8em; color:var(--aeris-text-muted);">Any installed 3rd-party Foundry PF1e Compendium Modules (e.g., <em>PF1e Content</em>, <em>PF1e Archetypes &amp; Abilities</em>, or custom World Compendiums) are detected here automatically.</div>
          ${(externalPacks || []).length > 0 ? `
            <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:6px; max-height:200px; overflow-y:auto;">
              ${externalPacks.map(ep => `
                <label style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding:5px 8px; border-radius:5px; background:#0d1017; border:1px solid ${ep.enabled ? "var(--aeris-border)" : "rgba(242,108,108,0.45)"}; cursor:pointer; font-size:0.82em;">
                  <span style="display:flex; align-items:center; gap:6px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    <input type="checkbox" class="ccg-extpack-cb" data-col="${esc(ep.collection)}" ${ep.enabled ? "checked" : ""}>
                    <span>${esc(ep.label)}</span>
                  </span>
                  <span style="font-size:0.75em; color:var(--aeris-text-muted); flex-shrink:0;">${esc(ep.packageName)}</span>
                </label>
              `).join("")}
            </div>
          ` : `<div style="font-size:0.82em; color:var(--aeris-text-muted); font-style:italic;">No external non-core PF1e Item compendiums installed in this world yet.</div>`}
        </div>
      `;
    }

    // ── TAB 2: RACES (CATEGORIES & INDIVIDUAL ALLOW/DISABLE) ──
    else if (activeTab === "races") {
      const term = (this.raceFilter || "").trim().toLowerCase();
      const visibleRaces = term ? races.filter(r => r.name.toLowerCase().includes(term)) : races;
      const disabledSet = new Set(cfg.disabledRaces || []);
      const catLabels = { core: "Core", featured: "Featured", uncommon: "Uncommon/3PP" };

      tabBody = `
        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:8px;">Race Category Master Switches</div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
            ${tgl("allowCoreRaces", cfg.allowCoreRaces !== false)}
            ${tgl("allowFeaturedRaces", cfg.allowFeaturedRaces !== false)}
            ${tgl("allowUncommonRaces", cfg.allowUncommonRaces !== false)}
          </div>
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <input type="text" id="ccg-race-filter" value="${esc(this.raceFilter)}" placeholder="Search races to enable or disable individually..." style="flex:1; min-width:220px;">
            <button type="button" id="ccg-races-enable-vis" class="aeris-btn-mini" style="color:var(--aeris-success); border-color:var(--aeris-success);">Enable Visible</button>
            <button type="button" id="ccg-races-disable-vis" class="aeris-btn-mini" style="color:var(--aeris-danger); border-color:var(--aeris-danger);">Disable Visible</button>
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px; max-height:420px; overflow-y:auto; padding-right:4px;">
            ${visibleRaces.map(r => {
              const key = normalizeEntityKey(r.name);
              const cat = classifyRaceCategory(r);
              const catOff = (cat === "core" && cfg.allowCoreRaces === false)
                || (cat === "featured" && cfg.allowFeaturedRaces === false)
                || (cat === "uncommon" && cfg.allowUncommonRaces === false);
              const isEnabled = !disabledSet.has(key);
              return `
                <label style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding:5px 8px; border-radius:5px; background:#11141c; border:1px solid ${isEnabled && !catOff ? "var(--aeris-border)" : "rgba(242,108,108,0.45)"}; opacity:${catOff ? "0.45" : "1"}; cursor:pointer; font-size:0.84em;">
                  <span style="display:flex; align-items:center; gap:6px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    <input type="checkbox" class="ccg-race-cb" data-key="${esc(key)}" ${isEnabled ? "checked" : ""}>
                    <span>${esc(r.name)}</span>
                  </span>
                  <span style="font-size:0.74em; color:var(--aeris-text-muted); flex-shrink:0;">${catLabels[cat]}</span>
                </label>
              `;
            }).join("") || '<div class="aeris-empty-state">No races match your filter.</div>'}
          </div>
        </div>
      `;
    }

    // ── TAB 3: CLASSES (CATEGORIES, SPELLCASTERS, PSYCHICS & INDIVIDUAL TOGGLES) ──
    else if (activeTab === "classes") {
      const term = (this.classFilter || "").trim().toLowerCase();
      const visibleClasses = term ? classes.filter(c => c.name.toLowerCase().includes(term)) : classes;
      const disabledSet = new Set(cfg.disabledClasses || []);

      tabBody = `
        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:8px;">Class Categories &amp; Spellcaster / Psychic Master Switches</div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:10px;">
            ${tgl("allowCoreClasses", cfg.allowCoreClasses !== false)}
            ${tgl("allowBaseClasses", cfg.allowBaseClasses !== false)}
            ${tgl("allowHybridClasses", cfg.allowHybridClasses !== false)}
            ${tgl("allowOccultClasses", cfg.allowOccultClasses !== false)}
            ${tgl("allowUnchainedClasses", cfg.allowUnchainedClasses !== false)}
            ${tgl("allowPrestigeClasses", cfg.allowPrestigeClasses !== false)}
            ${tgl("allowNpcClasses", cfg.allowNpcClasses !== false)}
            ${tgl("allow3ppClasses", cfg.allow3ppClasses !== false)}
          </div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; padding-top:8px; border-top:1px solid var(--aeris-border);">
            ${tgl("allowSpellcasters", cfg.allowSpellcasters !== false, true)}
            ${tgl("allowArcaneCasters", cfg.allowArcaneCasters !== false)}
            ${tgl("allowDivineCasters", cfg.allowDivineCasters !== false)}
            ${tgl("allowPsychicCasters", cfg.allowPsychicCasters !== false)}
          </div>
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <input type="text" id="ccg-class-filter" value="${esc(this.classFilter)}" placeholder="Search classes to enable or disable individually..." style="flex:1; min-width:220px;">
            <button type="button" id="ccg-classes-enable-vis" class="aeris-btn-mini" style="color:var(--aeris-success); border-color:var(--aeris-success);">Enable Visible</button>
            <button type="button" id="ccg-classes-disable-vis" class="aeris-btn-mini" style="color:var(--aeris-danger); border-color:var(--aeris-danger);">Disable Visible</button>
          </div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px; max-height:380px; overflow-y:auto; padding-right:4px;">
            ${visibleClasses.map(c => {
              const key = normalizeEntityKey(c.name);
              const info = classifyClassEntry(c);
              const allowedOverall = isClassAllowedByGm(c, cfg);
              const isIndivEnabled = !disabledSet.has(key);
              const catOff = isIndivEnabled && !allowedOverall;
              const tag = [info.category.toUpperCase(), info.casterType !== "none" ? info.casterType : ""].filter(Boolean).join(" · ");
              return `
                <label style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding:5px 8px; border-radius:5px; background:#11141c; border:1px solid ${allowedOverall ? "var(--aeris-border)" : "rgba(242,108,108,0.45)"}; opacity:${catOff ? "0.45" : "1"}; cursor:pointer; font-size:0.84em;">
                  <span style="display:flex; align-items:center; gap:6px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    <input type="checkbox" class="ccg-class-cb" data-key="${esc(key)}" ${isIndivEnabled ? "checked" : ""}>
                    <span>${esc(c.name)}</span>
                  </span>
                  <span style="font-size:0.72em; color:var(--aeris-text-muted); flex-shrink:0;">${tag}</span>
                </label>
              `;
            }).join("") || '<div class="aeris-empty-state">No classes match your filter.</div>'}
          </div>
        </div>
      `;
    }

    // ── TAB 4: FEATS, TRAITS & FAVORED CLASS OPTIONS ──
    else if (activeTab === "feats") {
      const quickBans = ["Leadership", "Sacred Geometry", "Craft Construct", "Sacred Summons", "Noble Scion", "Create Demiplane"];
      tabBody = `
        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:8px;">Feat &amp; Trait Slots and Category Toggles</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
            ${sld("extraStartingFeats", cfg.extraStartingFeats || 0, {
              min: 0, max: 5, step: 1,
              formatDisplay: v => v <= 0 ? "0 (Standard)" : `+${v} Bonus Feat${v === 1 ? "" : "s"}`
            })}
            ${sld("startingTraitsCount", cfg.startingTraitsCount ?? 2, {
              min: 0, max: 5, step: 1,
              formatDisplay: v => v <= 0 ? "0 (Disabled)" : `${v} Trait${v === 1 ? "" : "s"}`
            })}
          </div>
          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:8px;">
            ${tgl("allowCombatFeats", cfg.allowCombatFeats !== false)}
            ${tgl("allowMetamagicFeats", cfg.allowMetamagicFeats !== false)}
            ${tgl("allowItemCreationFeats", cfg.allowItemCreationFeats !== false)}
            ${tgl("allowTeamworkFeats", cfg.allowTeamworkFeats !== false)}
            ${tgl("allow3ppFavoredClass", cfg.allow3ppFavoredClass !== false)}
            ${tgl("allowCustomFeats", cfg.allowCustomFeats !== false)}
          </div>
          <div style="margin-top:8px; padding-top:8px; border-top:1px solid var(--aeris-border); display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" id="ccg-open-homebrew-fcb" class="aeris-btn-mini" style="color:var(--aeris-accent-strong); border-color:var(--aeris-accent);">Create / Bulk-Import Custom Favored Class Bonuses</button>
            <button type="button" id="ccg-open-homebrew-arch2" class="aeris-btn-mini" style="color:#4cd98a; border-color:#4cd98a;">Create / Bulk-Import Custom Archetypes</button>
          </div>
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px; border-color:rgba(197,157,255,0.45);">
          <div class="aeris-section-title" style="margin-bottom:2px; color:#d6b8ff;">Granular D200 Character Quirks / Natural Aptitudes (48 Options)</div>
          <div style="font-size:0.8em; color:var(--aeris-text-muted);">
            Optional micro-granular D200 character aptitudes (+2 to +8). Toggle OFF for strictly classic characters without starting quirks.
          </div>
          ${tgl("enableCharacterQuirks", cfg.enableCharacterQuirks !== false, true)}
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
            ${sel("quirkMode", cfg.quirkMode || "pick", [
              { value: "pick", label: "Player Picks Any (48 across 6 categories)" },
              { value: "draft3", label: "Draft 3 Random / Keep Chosen" },
              { value: "random", label: "Random Roll (GM can reroll)" }
            ])}
            ${sld("maxCharacterQuirks", cfg.maxCharacterQuirks ?? 1, {
              min: 1, max: 3, step: 1,
              formatDisplay: v => `${v} Quirk${v === 1 ? "" : "s"}`
            })}
          </div>
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
          <div class="d200-set-head">
            <span class="aeris-section-title" style="margin-bottom:0;">Banned Individual Feats (Comma or Newline Separated)</span>
            ${hlp("bannedFeatsCsv")}
          </div>
          <textarea data-cfg-str="bannedFeatsCsv" rows="4" placeholder="e.g. Leadership, Sacred Geometry, Craft Construct" style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:8px;">${esc(cfg.bannedFeatsCsv || "")}</textarea>
          <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
            <span style="font-size:0.8em; color:var(--aeris-text-muted);">Quick-ban common house-rule bans:</span>
            ${quickBans.map(fb => `<button type="button" class="ccg-quickban-btn aeris-btn-mini" data-feat="${esc(fb)}">+ ${esc(fb)}</button>`).join("")}
          </div>
        </div>
      `;
    }

    // ── TAB 5: ABILITY SCORE ROLL RULES & REROLLS ──
    else if (activeTab === "rolls") {
      tabBody = `
        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:8px;">Allowed Ability Score Generation Methods</div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:12px;">
            ${tgl("allowPointBuy", cfg.allowPointBuy !== false)}
            ${tgl("allow4d6Drop", cfg.allow4d6Drop !== false)}
            ${tgl("allow2d6Plus6", cfg.allow2d6Plus6 !== false)}
            ${tgl("allow3d6", cfg.allow3d6 === true)}
            ${tgl("allowStandardArray", cfg.allowStandardArray !== false)}
            ${tgl("allowCustomRollFormula", cfg.allowCustomRollFormula === true)}
            ${tgl("allowManualStats", cfg.allowManualStats === true)}
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
            ${sel("defaultStatMethod", cfg.defaultStatMethod || "point_buy", [
              { value: "point_buy", label: "Point Buy" },
              { value: "roll_4d6_drop", label: "4d6 Drop Lowest" },
              { value: "roll_2d6_plus_6", label: "2d6 + 6 (Heroic)" },
              { value: "roll_3d6", label: "3d6 (Classic)" },
              { value: "standard_array", label: "Standard Array" },
              { value: "custom_roll", label: "GM Custom Roll Formula" },
              { value: "manual", label: "Manual Entry" }
            ])}
            <div class="d200-set-field">
              <div class="d200-set-head">
                <label class="d200-set-label" for="ccg-cfg-customRollFormula">GM Custom Roll Formula (rolled 6x)</label>
                ${hlp("customRollFormula")}
              </div>
              <input type="text" id="ccg-cfg-customRollFormula" data-cfg-str="customRollFormula" value="${esc(cfg.customRollFormula || "4d6r1kh3")}" placeholder="e.g. 4d6r1kh3 or 5d6kh3">
            </div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:8px;">Point Buy, Standard Array &amp; Reroll Rules</div>
          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px; margin-bottom:12px;">
            ${sld("pointBuyBudget", cfg.pointBuyBudget ?? 20, { min: 5, max: 60, step: 1, unit: " pts" })}
            ${sld("maxStatRerolls", cfg.maxStatRerolls ?? 2, {
              min: 0, max: 10, step: 1,
              formatDisplay: v => v <= 0 ? "0 (Keep First)" : (v === 1 ? "1 Reroll" : `${v} Rerolls`)
            })}
            ${sld("pointBuyMin", cfg.pointBuyMin ?? 7, {
              min: 7, max: 10, step: 1,
              formatDisplay: v => `${v} (${v * 10} D200)`
            })}
            ${sld("pointBuyMax", cfg.pointBuyMax ?? 18, {
              min: 14, max: 18, step: 1,
              formatDisplay: v => `${v} (${v * 10} D200)`
            })}
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; align-items:start;">
            <div class="d200-set-field">
              <div class="d200-set-head">
                <label class="d200-set-label" for="ccg-cfg-standardArrayCsv">Standard Array (6 values, 1x — scales x10 in D200)</label>
                ${hlp("standardArrayCsv")}
              </div>
              <input type="text" id="ccg-cfg-standardArrayCsv" data-cfg-str="standardArrayCsv" value="${esc(cfg.standardArrayCsv || "15, 14, 13, 12, 10, 8")}">
            </div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${tgl("rerollOnlyIfLow", cfg.rerollOnlyIfLow === true)}
              ${sld("rerollMinHighestStat", cfg.rerollMinHighestStat ?? 14, {
                min: 10, max: 17, step: 1,
                formatDisplay: v => `<= ${v} (${v * 10} D200)`
              })}
            </div>
          </div>
        </div>
      `;
    }

    // ── TAB 6: WELCOME TO THE WORLD PRESENTATION & SLIDES ──
    else {
      const slides = cfg.welcomeSlides?.length ? cfg.welcomeSlides : DEFAULT_CREATOR_GM_CONFIG.welcomeSlides;
      tabBody = `
        <div class="aeris-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px; flex-wrap:wrap;">
            <div style="flex:1; min-width:240px;">${tgl("enableWelcomeScreen", cfg.enableWelcomeScreen !== false, true)}</div>
            <button type="button" id="ccg-preview-welcome-btn" class="aeris-btn-mini" style="padding:6px 12px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">Preview Welcome Screen</button>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:8px; margin-bottom:10px;">
            <div><label class="aeris-field-label">World Title</label><input type="text" data-cfg-str="welcomeTitle" value="${esc(cfg.welcomeTitle || "")}"></div>
            <div><label class="aeris-field-label">Subtitle</label><input type="text" data-cfg-str="welcomeSubtitle" value="${esc(cfg.welcomeSubtitle || "")}"></div>
            <div><label class="aeris-field-label">Main Banner Image URL</label><input type="text" data-cfg-str="welcomeBannerImg" value="${esc(cfg.welcomeBannerImg || "")}" placeholder="e.g. worlds/.../banner.webp"></div>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${slides.map((sl, i) => `
              <div class="aeris-card cc-gm-slide-card" data-idx="${i}" style="display:flex; flex-direction:column; gap:6px; background:#11141c;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <strong style="color:var(--aeris-accent-strong);">Slide ${i + 1}</strong>
                  ${slides.length > 1 ? `<button type="button" class="cc-gm-del-slide aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">Remove</button>` : ""}
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
                  <div><label class="aeris-field-label">Slide Title</label><input type="text" class="cc-gm-slide-title" data-idx="${i}" value="${esc(sl.title || "")}"></div>
                  <div><label class="aeris-field-label">Slide Banner Image URL (Optional)</label><input type="text" class="cc-gm-slide-img" data-idx="${i}" value="${esc(sl.img || "")}" placeholder="Leave blank for main banner"></div>
                </div>
                <div>
                  <label class="aeris-field-label">Slide Content (HTML or plain text)</label>
                  <textarea class="cc-gm-slide-body" data-idx="${i}" rows="3" style="width:100%; background:#0c0f15; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:6px;">${sl.body || ""}</textarea>
                </div>
              </div>
            `).join("")}
          </div>
          <button type="button" id="ccg-add-slide-btn" class="aeris-btn-mini" style="margin-top:8px;">+ Add Welcome Slide</button>
        </div>
      `;
    }

    wrapper.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; border-bottom:1px solid var(--aeris-border); padding-bottom:8px;">
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${tabs.map(t => `
            <button type="button" class="ccg-tab-btn aeris-tab-btn ${activeTab === t.id ? "active" : ""}" data-tab="${t.id}" style="padding:7px 12px; font-size:0.84em;">${t.label}</button>
          `).join("")}
        </div>
        <span style="font-size:0.78em; color:var(--aeris-text-muted);">Hover any label or click <strong>?</strong> for a plain-English guide</span>
      </div>

      <div class="aeris-col-scroll" style="flex:1; display:flex; flex-direction:column; gap:10px; padding-right:4px;">
        ${tabBody}
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding-top:8px; border-top:1px solid var(--aeris-border);">
        <button type="button" id="ccg-reset-defaults-btn" class="aeris-btn-mini" style="padding:8px 12px; color:var(--aeris-danger);">Reset All to Defaults</button>
        <div style="display:flex; gap:8px;">
          <button type="button" id="ccg-cancel-btn" class="aeris-btn-mini" style="padding:8px 14px;">Cancel</button>
          <button type="button" id="ccg-save-all-btn" class="aeris-btn-primary" style="padding:8px 20px;">Save Character Creator Rules</button>
        </div>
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

  _onRender() {
    const root = this.element;
    if (!root || !game.user.isGM) return;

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

    // Tab switching
    root.querySelectorAll(".ccg-tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        this.activeTab = btn.dataset.tab;
        this.render();
      });
    });

    // Unified SettingsHelpKit `?` Guide Popups & Live Slider Readouts
    SettingsHelpKit.bindSettingsHelpKit(root, CREATOR_SETTING_DOCS, {
      moduleTitle: "Character Creator Setting Guide",
      customFormatters: {
        "ccg-cfg-maxLevelUpHpRerolls": (v) => v <= 0 ? "0 (No Rerolls)" : (v === 1 ? "1 Reroll" : `${Math.round(v)} Rerolls`),
        "ccg-cfg-extraStartingFeats": (v) => v <= 0 ? "0 (Standard)" : `+${Math.round(v)} Bonus Feat${Math.round(v) === 1 ? "" : "s"}`,
        "ccg-cfg-startingTraitsCount": (v) => v <= 0 ? "0 (Disabled)" : `${Math.round(v)} Trait${Math.round(v) === 1 ? "" : "s"}`,
        "ccg-cfg-maxCharacterQuirks": (v) => `${Math.round(v)} Quirk${Math.round(v) === 1 ? "" : "s"}`,
        "ccg-cfg-maxStatRerolls": (v) => v <= 0 ? "0 (Keep First)" : (v === 1 ? "1 Reroll" : `${Math.round(v)} Rerolls`),
        "ccg-cfg-pointBuyMin": (v) => `${Math.round(v)} (${Math.round(v) * 10} D200)`,
        "ccg-cfg-pointBuyMax": (v) => `${Math.round(v)} (${Math.round(v) * 10} D200)`,
        "ccg-cfg-rerollMinHighestStat": (v) => `<= ${Math.round(v)} (${Math.round(v) * 10} D200)`
      }
    });

    // Sync unified `#ccg-cfg-<key>` fields directly into `this.cfg`
    root.querySelectorAll('[id^="ccg-cfg-"]').forEach(el => {
      const key = el.id.slice("ccg-cfg-".length);
      if (!key) return;
      if (el.type === "checkbox") {
        el.addEventListener("change", () => {
          this.cfg[key] = el.checked;
          if (["races", "classes"].includes(this.activeTab)) this.render();
        });
      } else if (el.type === "range" || el.type === "number") {
        const handler = () => {
          const v = parseInt(el.value, 10);
          if (Number.isFinite(v)) this.cfg[key] = v;
        };
        el.addEventListener("input", handler);
        el.addEventListener("change", handler);
      } else if (el.tagName === "SELECT") {
        el.addEventListener("change", () => {
          this.cfg[key] = el.value;
        });
      }
    });

    // Generic bound config fields (data-cfg-* for free-text / textarea fields)
    root.querySelectorAll("[data-cfg-bool]").forEach(cb => {
      cb.addEventListener("change", () => {
        this.cfg[cb.dataset.cfgBool] = cb.checked;
        if (["races", "classes"].includes(this.activeTab)) this.render();
      });
    });
    root.querySelectorAll("[data-cfg-int]").forEach(inp => {
      inp.addEventListener("change", () => {
        const v = parseInt(inp.value, 10);
        if (Number.isFinite(v)) this.cfg[inp.dataset.cfgInt] = v;
      });
    });
    root.querySelectorAll("[data-cfg-str]").forEach(inp => {
      const ev = inp.tagName === "SELECT" ? "change" : "input";
      inp.addEventListener(ev, () => {
        this.cfg[inp.dataset.cfgStr] = inp.value;
      });
    });

    // Alignments
    root.querySelectorAll(".ccg-align-cb").forEach(cb => {
      cb.addEventListener("change", () => {
        const checked = Array.from(root.querySelectorAll(".ccg-align-cb:checked")).map(x => x.value);
        this.cfg.allowedAlignments = checked.length ? checked : ["ng"];
      });
    });

    // Content Packs toggles & quick presets
    root.querySelectorAll(".ccg-pack-cb").forEach(cb => {
      cb.addEventListener("change", () => {
        this.cfg.enabledPacks = this.cfg.enabledPacks || {};
        this.cfg.enabledPacks[cb.dataset.packid] = cb.checked;
        this.render();
      });
    });
    root.querySelectorAll(".ccg-extpack-cb").forEach(cb => {
      cb.addEventListener("change", () => {
        this.cfg.enabledExternalPacks = this.cfg.enabledExternalPacks || {};
        this.cfg.enabledExternalPacks[cb.dataset.col] = cb.checked;
        this.render();
      });
    });
    root.querySelector("#ccg-packs-all-on")?.addEventListener("click", () => {
      this.cfg.enabledPacks = {};
      for (const p of ALL_BUILTIN_PACKS) this.cfg.enabledPacks[p.id] = true;
      this.render();
    });
    root.querySelector("#ccg-packs-1pp-only")?.addEventListener("click", () => {
      this.cfg.enabledPacks = {};
      for (const p of ALL_BUILTIN_PACKS) this.cfg.enabledPacks[p.id] = p.category === "1pp";
      this.render();
    });
    root.querySelector("#ccg-packs-3pp-on")?.addEventListener("click", () => {
      this.cfg.enabledPacks = this.cfg.enabledPacks || {};
      for (const p of ALL_BUILTIN_PACKS) {
        if (p.category === "3pp") this.cfg.enabledPacks[p.id] = true;
      }
      this.render();
    });
    root.querySelector("#ccg-packs-all-off")?.addEventListener("click", () => {
      this.cfg.enabledPacks = {};
      for (const p of ALL_BUILTIN_PACKS) this.cfg.enabledPacks[p.id] = false;
      this.render();
    });
    root.querySelector("#ccg-open-homebrew-arch")?.addEventListener("click", () => {
      openGmHomebrewImporter({ tab: "archetypes", onChanged: () => this.render() });
    });
    root.querySelector("#ccg-open-homebrew-arch2")?.addEventListener("click", () => {
      openGmHomebrewImporter({ tab: "archetypes", onChanged: () => this.render() });
    });
    root.querySelector("#ccg-open-homebrew-fcb")?.addEventListener("click", () => {
      openGmHomebrewImporter({ tab: "fcb", onChanged: () => this.render() });
    });

    // Races filter & individual toggles
    root.querySelector("#ccg-race-filter")?.addEventListener("input", e => {
      this.raceFilter = e.target.value;
      this.render();
    });
    root.querySelectorAll(".ccg-race-cb").forEach(cb => {
      cb.addEventListener("change", () => {
        const key = cb.dataset.key;
        const set = new Set(this.cfg.disabledRaces || []);
        if (cb.checked) set.delete(key);
        else set.add(key);
        this.cfg.disabledRaces = Array.from(set);
        this.render();
      });
    });
    root.querySelector("#ccg-races-enable-vis")?.addEventListener("click", () => {
      const set = new Set(this.cfg.disabledRaces || []);
      root.querySelectorAll(".ccg-race-cb").forEach(cb => set.delete(cb.dataset.key));
      this.cfg.disabledRaces = Array.from(set);
      this.render();
    });
    root.querySelector("#ccg-races-disable-vis")?.addEventListener("click", () => {
      const set = new Set(this.cfg.disabledRaces || []);
      root.querySelectorAll(".ccg-race-cb").forEach(cb => set.add(cb.dataset.key));
      this.cfg.disabledRaces = Array.from(set);
      this.render();
    });

    // Classes filter & individual toggles
    root.querySelector("#ccg-class-filter")?.addEventListener("input", e => {
      this.classFilter = e.target.value;
      this.render();
    });
    root.querySelectorAll(".ccg-class-cb").forEach(cb => {
      cb.addEventListener("change", () => {
        const key = cb.dataset.key;
        const set = new Set(this.cfg.disabledClasses || []);
        if (cb.checked) set.delete(key);
        else set.add(key);
        this.cfg.disabledClasses = Array.from(set);
        this.render();
      });
    });
    root.querySelector("#ccg-classes-enable-vis")?.addEventListener("click", () => {
      const set = new Set(this.cfg.disabledClasses || []);
      root.querySelectorAll(".ccg-class-cb").forEach(cb => set.delete(cb.dataset.key));
      this.cfg.disabledClasses = Array.from(set);
      this.render();
    });
    root.querySelector("#ccg-classes-disable-vis")?.addEventListener("click", () => {
      const set = new Set(this.cfg.disabledClasses || []);
      root.querySelectorAll(".ccg-class-cb").forEach(cb => set.add(cb.dataset.key));
      this.cfg.disabledClasses = Array.from(set);
      this.render();
    });

    // Feats quick-ban chips
    root.querySelectorAll(".ccg-quickban-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const name = btn.dataset.feat;
        const list = String(this.cfg.bannedFeatsCsv || "").split(/[,\n]+/).map(s => s.trim()).filter(Boolean);
        if (!list.some(x => x.toLowerCase() === name.toLowerCase())) {
          list.push(name);
          this.cfg.bannedFeatsCsv = list.join(", ");
          this.render();
        }
      });
    });

    // Welcome Slides live bindings
    root.querySelectorAll(".cc-gm-slide-title").forEach(inp => {
      inp.addEventListener("input", () => {
        const sl = this.cfg.welcomeSlides?.[Number(inp.dataset.idx)];
        if (sl) sl.title = inp.value;
      });
    });
    root.querySelectorAll(".cc-gm-slide-img").forEach(inp => {
      inp.addEventListener("input", () => {
        const sl = this.cfg.welcomeSlides?.[Number(inp.dataset.idx)];
        if (sl) sl.img = inp.value;
      });
    });
    root.querySelectorAll(".cc-gm-slide-body").forEach(ta => {
      ta.addEventListener("input", () => {
        const sl = this.cfg.welcomeSlides?.[Number(ta.dataset.idx)];
        if (sl) sl.body = ta.value;
      });
    });
    root.querySelector("#ccg-add-slide-btn")?.addEventListener("click", () => {
      this.cfg.welcomeSlides = this.cfg.welcomeSlides || [];
      this.cfg.welcomeSlides.push({
        title: `Slide ${this.cfg.welcomeSlides.length + 1}`,
        img: "",
        body: "<p>Write your world lore or onboarding instructions here...</p>"
      });
      this.render();
    });
    root.querySelectorAll(".cc-gm-del-slide").forEach(btn => {
      btn.addEventListener("click", () => {
        this.cfg.welcomeSlides.splice(Number(btn.dataset.idx), 1);
        this.render();
      });
    });
    root.querySelector("#ccg-preview-welcome-btn")?.addEventListener("click", () => {
      new WorldWelcomeApp(null, { previewConfig: foundry.utils.deepClone(this.cfg) }).render({ force: true });
    });

    // Offline Pending Submissions approval
    root.querySelectorAll(".cc-approve-sub-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        const uid = btn.dataset.uid;
        const u = game.users.get(uid);
        const sub = u?.getFlag(MODULE_ID, "pendingCharacterSubmission");
        if (!sub?.payload) return;
        btn.disabled = true;
        try {
          const actor = await finalizeActorCreationFromPayload(sub.payload, uid);
          ui.notifications.info(`Approved & created "${actor.name}" for ${u.name}!`);
          this.render();
        } catch (err) {
          ui.notifications.error(`Failed: ${err.message}`);
          btn.disabled = false;
        }
      });
    });

    // Footer buttons
    root.querySelector("#ccg-cancel-btn")?.addEventListener("click", () => this.close());
    root.querySelector("#ccg-reset-defaults-btn")?.addEventListener("click", async () => {
      const ok = await DialogV2.confirm({
        window: { title: "Reset Character Creator Rules?" },
        content: "<p>Reset all Character Creator rules, race/class restrictions, roll limits, and welcome slides back to defaults?</p>"
      });
      if (!ok) return;
      this.cfg = foundry.utils.deepClone(DEFAULT_CREATOR_GM_CONFIG);
      this.render();
    });
    root.querySelector("#ccg-save-all-btn")?.addEventListener("click", async () => {
      const minLvl = Math.max(1, Math.min(20, Number(this.cfg.minStartingLevel || 1)));
      const maxLvl = Math.max(minLvl, Math.min(20, Number(this.cfg.maxStartingLevel || minLvl)));
      this.cfg.minStartingLevel = minLvl;
      this.cfg.maxStartingLevel = maxLvl;
      this.cfg.additionalStartingGold = Math.max(0, Number(this.cfg.additionalStartingGold || 0));
      this.cfg.startingGoldOverride = Math.max(0, Number(this.cfg.startingGoldOverride || 0));
      if (!Array.isArray(this.cfg.welcomeSlides) || !this.cfg.welcomeSlides.length) {
        this.cfg.welcomeSlides = foundry.utils.deepClone(DEFAULT_CREATOR_GM_CONFIG.welcomeSlides);
      }

      await game.settings.set(MODULE_ID, "characterCreatorConfig", foundry.utils.deepClone(this.cfg));
      CompendiumCache.invalidate();
      ui.notifications.info("Saved Character Creator Rules, Content Packs & Welcome Presentation.");
      if (typeof this.onSaveCallback === "function") this.onSaveCallback();
      await this.close();
    });
  }
}

export function openCharacterCreatorGmSettings(onSaveCallback = null) {
  if (!game.user.isGM) return ui.notifications.warn("Only the GM can configure Character Creator rules.");
  new CharacterCreatorGmRulesApp({ onSaveCallback }).render({ force: true });
}
