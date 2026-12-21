/**
 * @file scripts/character-creator.mjs
 * Full-Screen D200 & Classic PF1e Character Creator (Foundry v14.371 + PF1e v12+)
 * Includes GM Permission-Bypass Socket Relay, Offline Draft/Submission Queue,
 * Per-Level Class/Multiclass Progression, 6 Stat Gen Methods, Compendium + Custom
 * Race/Class/Feat/Spell Builders, Skills, GM Rules Control Center, and Custom
 * Multi-Slide "Welcome to the World" Presentation.
 */

import { CompendiumCache } from "./compendium-cache.mjs";
import { getAlternateFavoredClassOptions } from "./favored-class-bonuses.mjs";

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
  // Allowed ability score generation methods
  allowPointBuy: true,
  allow4d6Drop: true,
  allow3d6: false,
  allow2d6Plus6: true,
  allowStandardArray: true,
  allowManualStats: false,
  defaultStatMethod: "point_buy",
  pointBuyBudget: 20,
  pointBuyMin: 7,
  pointBuyMax: 18,
  maxStatRerolls: 2,
  standardArrayCsv: "15, 14, 13, 12, 10, 8",
  // Progression & Optional PF1e Rules
  hpRule: "max", // "max" | "half_plus_one" | "average" | "rolled"
  enableBackgroundSkills: false,
  extraStartingFeats: 0,
  startingTraitsCount: 2,
  startingGoldOverride: 0, // 0 = auto PF1e WBL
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

const STARTER_KITS = [
  { id: "none", label: "Keep All Starting Gold (No Kit)", cost: 0, items: [] },
  {
    id: "adventurer",
    label: "Standard Adventurer's Kit (15 GP)",
    cost: 15,
    items: [
      { name: "Backpack", type: "container", img: "icons/containers/bags/pack-leather-brown.webp", price: 2, weight: 2 },
      { name: "Bedroll", type: "loot", img: "icons/sundries/survival/bedroll-brown.webp", price: 0.1, weight: 5 },
      { name: "Trail Rations (5 days)", type: "consumable", img: "icons/consumables/food/bread-loaf-brown.webp", price: 2.5, weight: 5, qty: 5 },
      { name: "Waterskin", type: "loot", img: "icons/containers/misc/waterskin-leather-brown.webp", price: 1, weight: 4 },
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
      { name: "Crafting Timber", type: "loot", img: "icons/commodities/materials/wood-log.webp", price: 3, weight: 3, qty: 3 },
      { name: "Treated Leather", type: "loot", img: "icons/commodities/leather/leather-brown.webp", price: 4, weight: 1.5, qty: 3 }
    ]
  },
  {
    id: "arcanist_starter",
    label: "Arcanist's Scholar Kit (40 GP)",
    cost: 40,
    items: [
      { name: "Spell Component Pouch", type: "loot", img: "icons/containers/bags/pouch-leather-purple.webp", price: 5, weight: 2 },
      { name: "Spellbook", type: "loot", img: "icons/sundries/books/book-embossed-gold-purple.webp", price: 15, weight: 3 },
      { name: "Arcane Residue", type: "loot", img: "icons/commodities/materials/powder-purple.webp", price: 5, weight: 0.1, qty: 4 }
    ]
  }
];

function abilityMod(score, isD200 = true) {
  const base = Math.floor((Number(score || 10) - 10) / 2);
  return isD200 ? base * 10 : base;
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
  if (/\b(paladin|antipaladin|ranger|bloodrager)\b/i.test(nameLow)) return "low4";
  if (/\b(alchemist|bard|hunter|inquisitor|investigator|magus|mesmerist|occultist|skald|spiritualist|summoner|warpriest|medium)\b/i.test(nameLow)) return "med6";
  if (/\b(sorcerer|oracle|arcanist)\b/i.test(nameLow)) return "full_spont";
  return "full_prep";
}

function getMaxCastableSpellLevel(classDef, classLevels) {
  const lvl = Number(classLevels || 0);
  if (!classDef?.isCaster || lvl <= 0) return -1;
  const prog = getClassSpellProgression(classDef);
  if (prog === "low4") {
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
  const targetUser = game.users.get(ownerUserId);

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
        str: { value: Number(payload.finalAbilities?.str || 10) },
        dex: { value: Number(payload.finalAbilities?.dex || 10) },
        con: { value: Number(payload.finalAbilities?.con || 10) },
        int: { value: Number(payload.finalAbilities?.int || 10) },
        wis: { value: Number(payload.finalAbilities?.wis || 10) },
        cha: { value: Number(payload.finalAbilities?.cha || 10) }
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
        disable10x: !isD200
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
            formula: `${modVal}`,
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
        }
      });
    }
  }

  // 2. Aggregated Class documents (per-level multiclass progression + Racial Alternate Favored Class Bonuses!)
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
    agg.hpTotal += Number(lvl.hpGained || Math.ceil((lvl.classDef.hd || 8) / 2));
    if (lvl.favoredBonus === "hp") agg.fcHp += 1;
    else if (lvl.favoredBonus === "skill") agg.fcSkill += 1;
    else if (String(lvl.favoredBonus || "").startsWith("alt:")) {
      agg.fcAlt += 1;
      const altOpts = getAlternateFavoredClassOptions(payload.race?.name, lvl.classDef.name);
      const hit = altOpts.find(o => o.id === lvl.favoredBonus);
      if (hit) agg.fcAltNotes.push(`${hit.label}: ${hit.description}`);
    }
  }

  for (const agg of classSummaryMap.values()) {
    if (getMaxCastableSpellLevel(agg.def, agg.levels) >= 0) anySpellcaster = true;
    const def = agg.def;
    const altNotesText = agg.fcAltNotes.length
      ? Array.from(new Set(agg.fcAltNotes)).map(n => `${n} (×${agg.fcAltNotes.filter(x => x === n).length})`).join(" | ")
      : "";
    if (!def.isCustom && def.pack && def.id) {
      try {
        const pack = game.packs.get(def.pack);
        const doc = pack ? await pack.getDocument(def.id) : null;
        if (doc) {
          const obj = doc.toObject();
          delete obj._id;
          obj.system = obj.system || {};
          obj.system.level = agg.levels;
          obj.system.hp = agg.hpTotal;
          obj.system.fc = {
            hp: { value: agg.fcHp },
            skill: { value: agg.fcSkill },
            alt: { value: agg.fcAlt, notes: altNotesText }
          };
          embeddedToCreate.push(obj);
          continue;
        }
      } catch (e) {
        console.warn(`[${MODULE_ID}] Could not load class doc:`, e);
      }
    }

    embeddedToCreate.push({
      name: def.name || "Custom Class",
      type: "class",
      img: def.img || "icons/svg/sword.svg",
      system: {
        subType: "base",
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
        casting: def.isCaster
          ? { type: def.castingType || "prepared", ability: def.castingAbility || "int", progression: "high" }
          : { type: "" },
        fc: {
          hp: { value: agg.fcHp },
          skill: { value: agg.fcSkill },
          alt: { value: agg.fcAlt, notes: altNotesText }
        }
      }
    });
  }

  // 3. Feats & Traits
  for (const ft of (payload.feats || [])) {
    if (!ft.isCustom && ft.pack && ft.id) {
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
    embeddedToCreate.push({
      name: ft.name || "Custom Feat",
      type: "feat",
      img: ft.img || "icons/sundries/books/book-red-exclamation.webp",
      system: {
        subType: ft.isTrait ? "trait" : "feat",
        description: { value: `<p>${ft.desc || "Custom feat/trait created in Character Creator."}</p>` }
      }
    });
  }

  // 4. Spells (Strictly for characters with an active spellcasting class!)
  if (anySpellcaster) {
    for (const sp of (payload.spells || [])) {
      if (sp.pack && sp.id) {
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
      }
    }
  }

  // 5. Starter Kit Gear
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

  if (embeddedToCreate.length > 0) {
    await actor.createEmbeddedDocuments("Item", embeddedToCreate);
  }

  // 6. Apply Skill Ranks (PF1e v12 embedded skills AND legacy system.skills fallback)
  const skillRanks = payload.skillRanks || {};
  const customSubskills = payload.customSubskills || [];
  const skillItemUpdates = [];
  const legacySkillUpdates = {};
  const newCustomSkillDocs = [];

  const embeddedSkills = actor.itemTypes?.skill || [];
  for (const [sId, rankVal] of Object.entries(skillRanks)) {
    const r = Math.max(0, Math.floor(Number(rankVal || 0)));
    if (r <= 0) continue;
    const rankScaled = isD200 ? r * 10 : r;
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
    const r = Math.max(0, Math.floor(Number(cs.rank || 0)));
    if (!cs.name?.trim()) continue;
    const rankScaled = isD200 ? r * 10 : r;
    const grp = cs.group || "craft";
    const ident = cs.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "custom";
    newCustomSkillDocs.push({
      name: `${grp === "profession" ? "Profession" : grp === "perform" ? "Perform" : "Craft"} (${cs.name.trim()})`,
      type: "skill",
      img: "icons/tools/smithing/hammer-sledge-steel-grey.webp",
      system: {
        grouping: grp,
        identifier: ident,
        ability: grp === "profession" ? "wis" : grp === "perform" ? "cha" : "int",
        rank: rankScaled,
        rt: grp === "profession"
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
  });
}

/**
 * Custom GM Multi-Slide "Welcome to the World" Presentation shown after character creation.
 */
export class WorldWelcomeApp extends ApplicationV2 {
  constructor(actor = null, options = {}) {
    super(options);
    this.actor = actor;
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
    const cfg = getCreatorGmConfig();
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
    content.replaceChildren(result);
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
    this.featSearch = "";
    this.spellSearch = "";
    this.spellLevelFilter = "all";
    this.selectedCasterClassName = "";
    this.editingLevelIdx = 0;

    // Migrate older drafts cleanly to per-method stat pools & Male/Female gender
    this._normalizeDraftStructure();

    this.compendiumRaces = [];
    this.compendiumClasses = [];
    this.compendiumFeats = [];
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
      d.rolledPools = { roll_4d6_drop: [], roll_2d6_plus_6: [], roll_3d6: [] };
      if (Array.isArray(d.rolledPool) && d.rolledPool.length && d.rolledPools[d.statMethod]) {
        d.rolledPools[d.statMethod] = [...d.rolledPool];
      }
    }
    if (!d.rerollsByMethod || typeof d.rerollsByMethod !== "object") {
      d.rerollsByMethod = { roll_4d6_drop: 0, roll_2d6_plus_6: 0, roll_3d6: 0 };
      if (Number(d.rerollsUsed) > 0 && d.rerollsByMethod[d.statMethod] !== undefined) {
        d.rerollsByMethod[d.statMethod] = Number(d.rerollsUsed);
      }
    }
    if (!d.poolAssignmentsByMethod || typeof d.poolAssignmentsByMethod !== "object") {
      d.poolAssignmentsByMethod = {
        roll_4d6_drop: emptyAssign(),
        roll_2d6_plus_6: emptyAssign(),
        roll_3d6: emptyAssign(),
        standard_array: emptyAssign()
      };
      if (d.poolAssignments && d.poolAssignmentsByMethod[d.statMethod]) {
        d.poolAssignmentsByMethod[d.statMethod] = { ...emptyAssign(), ...d.poolAssignments };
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
      rolledPools: { roll_4d6_drop: [], roll_2d6_plus_6: [], roll_3d6: [] },
      rerollsByMethod: { roll_4d6_drop: 0, roll_2d6_plus_6: 0, roll_3d6: 0 },
      poolAssignmentsByMethod: {
        roll_4d6_drop: emptyAssign(),
        roll_2d6_plus_6: emptyAssign(),
        roll_3d6: emptyAssign(),
        standard_array: emptyAssign()
      },
      race: null,
      levelPlan: Array.from({ length: startLvl }, (_, i) => ({
        level: i + 1,
        classDef: null,
        hpGained: 0,
        hpRolled: false,
        favoredBonus: "hp",
        asiAbility: (i + 1) % 4 === 0 ? "str" : ""
      })),
      skillRanks: {},
      customSubskills: [],
      feats: [],
      spells: [],
      starterKitId: "adventurer"
    };
  }

  _getAllowedStatMethods(gmCfg) {
    const out = [];
    if (gmCfg.allowPointBuy !== false) out.push("point_buy");
    if (gmCfg.allow4d6Drop !== false) out.push("roll_4d6_drop");
    if (gmCfg.allow2d6Plus6 !== false) out.push("roll_2d6_plus_6");
    if (gmCfg.allow3d6 === true) out.push("roll_3d6");
    if (gmCfg.allowStandardArray !== false) out.push("standard_array");
    if (gmCfg.allowManualStats === true) out.push("manual");
    return out.length ? out : ["point_buy"];
  }

  async _ensureCompendiumsLoaded() {
    if (this._packsLoaded) return;
    const racePacks = CompendiumCache.resolvePacks(["pf1.races"], p => /race/i.test(`${p.collection} ${p.metadata.label}`));
    const classPacks = CompendiumCache.resolvePacks(["pf1.classes"], p => /class/i.test(`${p.collection} ${p.metadata.label}`) && !/abilit/i.test(p.collection));
    const featPacks = CompendiumCache.resolvePacks(["pf1.feats"], p => /feat/i.test(`${p.collection} ${p.metadata.label}`));
    const spellPacks = CompendiumCache.resolvePacks(["pf1.spells"], p => /spell/i.test(`${p.collection} ${p.metadata.label}`));

    const [races, classes, feats, spells] = await Promise.all([
      CompendiumCache.getFilteredItems("creator:races", racePacks, e => e.type === "race"),
      CompendiumCache.getFilteredItems("creator:classes", classPacks, e => e.type === "class"),
      CompendiumCache.getFilteredItems("creator:feats", featPacks, e => e.type === "feat"),
      CompendiumCache.getFilteredItems("creator:spells", spellPacks, e => e.type === "spell")
    ]);

    this.compendiumRaces = races.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumClasses = classes.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumFeats = feats.sort((a, b) => a.name.localeCompare(b.name));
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
        favoredBonus: "hp",
        asiAbility: lvlNum % 4 === 0 ? "str" : ""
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
    const base = { ...st.baseAbilities };
    if (["roll_4d6_drop", "roll_3d6", "roll_2d6_plus_6", "standard_array"].includes(st.statMethod)) {
      const pool = st.statMethod === "standard_array"
        ? String(gmCfg.standardArrayCsv || "15,14,13,12,10,8").split(",").map(x => parseInt(x.trim(), 10)).filter(Number.isFinite)
        : (st.rolledPools?.[st.statMethod] || []);
      const methodAssign = st.poolAssignmentsByMethod?.[st.statMethod] || {};
      for (const ab of ABILITIES) {
        const idx = methodAssign[ab.key];
        base[ab.key] = (idx !== "" && idx !== undefined && pool[Number(idx)] !== undefined) ? Number(pool[Number(idx)]) : 10;
      }
    }

    // Racial & Level-up ASIs
    const racial = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    if (st.race?.mods) {
      for (const ab of ABILITIES) racial[ab.key] += Number(st.race.mods[ab.key] || 0);
    }
    if (st.race?.hasFlexPlus2 && st.race.flexAbility) {
      racial[st.race.flexAbility] += 2;
    }
    const asi = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    for (const lvl of st.levelPlan) {
      if (lvl.level % 4 === 0 && lvl.asiAbility && asi[lvl.asiAbility] !== undefined) {
        asi[lvl.asiAbility] += 1;
      }
    }

    const finalAbilities = {};
    const finalMods = {};
    for (const ab of ABILITIES) {
      finalAbilities[ab.key] = base[ab.key] + racial[ab.key] + asi[ab.key];
      finalMods[ab.key] = abilityMod(finalAbilities[ab.key], isD200);
    }

    // Point buy spent
    let pbSpent = 0;
    for (const ab of ABILITIES) {
      pbSpent += POINT_BUY_COSTS[base[ab.key]] ?? 0;
    }

    // Class aggregates
    const classCounts = new Map();
    let totalHp = 0;
    let totalSkillPoints = 0;
    let hasCaster = false;
    const classSkills = new Set();
    const intMod1x = Math.floor((finalAbilities.int - 10) / 2);
    const conMod1x = Math.floor((finalAbilities.con - 10) / 2);

    for (const lvl of st.levelPlan) {
      if (!lvl.classDef) continue;
      const key = lvl.classDef.isCustom ? `custom:${lvl.classDef.name}` : `${lvl.classDef.pack}:${lvl.classDef.id}`;
      if (!classCounts.has(key)) classCounts.set(key, { def: lvl.classDef, levels: 0 });
      classCounts.get(key).levels += 1;

      if (lvl.classDef.isCaster) hasCaster = true;
      for (const [sk, ok] of Object.entries(lvl.classDef.classSkills || {})) {
        if (ok) classSkills.add(sk);
      }

      const hpThis = Math.max(1, Number(lvl.hpGained || this._calcDefaultHpForLevel(lvl.classDef.hd || 8, lvl.level, gmCfg.hpRule)) + conMod1x + (lvl.favoredBonus === "hp" ? 1 : 0));
      totalHp += hpThis;

      const skThis = Math.max(1, Number(lvl.classDef.skillsPerLevel ?? 2) + intMod1x)
        + (lvl.favoredBonus === "skill" ? 1 : 0)
        + (st.race?.bonusSkillPerLvl ? 1 : 0)
        + (gmCfg.enableBackgroundSkills ? 2 : 0);
      totalSkillPoints += skThis;
    }

    let bab1x = 0;
    let fort1x = 0;
    let ref1x = 0;
    let will1x = 0;
    const casterClasses = [];
    for (const entry of classCounts.values()) {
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
          isCustom: Boolean(entry.def.isCustom)
        });
      }
    }
    hasCaster = casterClasses.length > 0;

    const totalSkillSpent = Object.values(st.skillRanks || {}).reduce((a, b) => a + Math.max(0, Number(b || 0)), 0)
      + (st.customSubskills || []).reduce((a, cs) => a + Math.max(0, Number(cs.rank || 0)), 0);

    const fighterLevels = Array.from(classCounts.values()).filter(c => /fighter/i.test(c.def.name)).reduce((a, c) => a + c.levels, 0);
    const fighterBonusFeats = fighterLevels > 0 ? (1 + Math.floor(fighterLevels / 2)) : 0;
    const totalFeatSlots = 1 + Math.floor(st.startingLevel / 2)
      + (st.race?.bonusFeat ? 1 : 0)
      + fighterBonusFeats
      + Number(gmCfg.extraStartingFeats || 0);

    const baseGold = Number(gmCfg.startingGoldOverride || 0) > 0
      ? Number(gmCfg.startingGoldOverride)
      : (WBL_BY_LEVEL[st.startingLevel] || 150);
    const kit = STARTER_KITS.find(k => k.id === st.starterKitId) || STARTER_KITS[0];
    const remainingGold = Math.max(0, baseGold - (kit?.cost || 0));

    return {
      base,
      racial,
      asi,
      finalAbilities,
      finalMods,
      pbSpent,
      pbRemaining: Number(gmCfg.pointBuyBudget || 20) - pbSpent,
      totalHp: totalHp * scale,
      bab: bab1x * scale,
      fort: fort1x * scale + finalMods.con,
      ref: ref1x * scale + finalMods.dex,
      will: will1x * scale + finalMods.wis,
      totalSkillPoints,
      totalSkillSpent,
      classSkills,
      hasCaster,
      casterClasses,
      classSummary: Array.from(classCounts.values()).map(c => `${c.def.name} ${c.levels}`).join(" / ") || "None",
      totalFeatSlots,
      baseGold,
      remainingGold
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
    const derived = this._computeDerivedStats(gmCfg);
    return {
      gmCfg,
      isGM: game.user.isGM,
      step: this.step,
      state: this.draft,
      derived,
      allowedStatMethods: this._getAllowedStatMethods(gmCfg),
      races: this.compendiumRaces,
      classes: this.compendiumClasses,
      feats: this.compendiumFeats,
      spells: this.compendiumSpells,
      editingLevelIdx: this.editingLevelIdx
    };
  }

  async _renderHTML(data) {
    const { gmCfg, isGM, step, state, derived, allowedStatMethods } = data;
    const st = state;

    const stepsMeta = [
      { num: 1, icon: "🪪", label: "Identity & Rules", ok: Boolean(st.identity.name?.trim()) },
      { num: 2, icon: "📊", label: "Ability Scores", ok: st.statMethod !== "point_buy" || derived.pbRemaining >= 0 },
      { num: 3, icon: "🧬", label: "Race / Heritage", ok: Boolean(st.race) },
      { num: 4, icon: "⚔️", label: "Classes (Per-Level)", ok: st.levelPlan.every(l => Boolean(l.classDef)) },
      { num: 5, icon: "🎯", label: "Skills", ok: derived.totalSkillSpent <= derived.totalSkillPoints },
      { num: 6, icon: "🏅", label: "Feats & Traits", ok: true },
      { num: 7, icon: "✨", label: derived.hasCaster ? "Spells" : "Spells (Casters Only)", ok: true, disabled: !derived.hasCaster },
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
      const methodLabels = {
        point_buy: `Point Buy (${gmCfg.pointBuyBudget} pts)`,
        roll_4d6_drop: "Roll 4d6 Drop Lowest",
        roll_2d6_plus_6: "Roll 2d6 + 6 (Heroic)",
        roll_3d6: "Roll 3d6 (Classic)",
        standard_array: `Standard Array (${gmCfg.standardArrayCsv})`,
        manual: "Manual / Custom Entry"
      };
      const isPoolMethod = ["roll_4d6_drop", "roll_2d6_plus_6", "roll_3d6", "standard_array"].includes(st.statMethod);
      const methodPool = st.statMethod === "standard_array"
        ? String(gmCfg.standardArrayCsv || "15,14,13,12,10,8").split(",").map(x => parseInt(x.trim(), 10)).filter(Number.isFinite)
        : (st.rolledPools?.[st.statMethod] || []);
      const methodAssign = st.poolAssignmentsByMethod?.[st.statMethod] || {};
      const methodRerolls = Number(st.rerollsByMethod?.[st.statMethod] || 0);
      const canRoll = ["roll_4d6_drop", "roll_2d6_plus_6", "roll_3d6"].includes(st.statMethod)
        && (methodPool.length === 0 || methodRerolls < Number(gmCfg.maxStatRerolls ?? 2) || isGM);

      bodyHtml = `
        <div class="aeris-section-title">Step 2: Ability Score Generation (${st.isD200 ? "D200 10x Modifiers" : "Classic PF1e Modifiers"})</div>
        <div class="aeris-card" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <div style="min-width:260px;">
            <label class="aeris-field-label">Generation Method (GM Approved)</label>
            <select id="cc-stat-method" style="width:100%;">
              ${allowedStatMethods.map(m => `<option value="${m}" ${st.statMethod === m ? "selected" : ""}>${methodLabels[m] || m}</option>`).join("")}
            </select>
          </div>
          ${st.statMethod === "point_buy" ? `
            <div class="aeris-count-pill" style="font-size:0.95em; padding:6px 14px; color:${derived.pbRemaining < 0 ? "var(--aeris-danger)" : "var(--aeris-success)"};">
              Points Remaining: ${derived.pbRemaining} / ${gmCfg.pointBuyBudget}
            </div>
          ` : isPoolMethod && st.statMethod !== "standard_array" ? `
            <div style="display:flex; align-items:center; gap:8px;">
              <button type="button" id="cc-roll-stats-btn" class="aeris-btn-primary" style="padding:7px 14px;" ${!canRoll ? "disabled" : ""}>
                🎲 ${methodPool.length ? `Reroll ${methodLabels[st.statMethod]} (${methodRerolls}/${gmCfg.maxStatRerolls})` : `Roll ${methodLabels[st.statMethod]}`}
              </button>
              ${methodPool.length ? `<span class="aeris-count-pill">Rolled: ${methodPool.join(", ")}</span>` : ""}
            </div>
          ` : ""}
        </div>

        <div class="aeris-card">
          <div style="display:grid; grid-template-columns: 1.3fr 1.2fr 0.7fr 0.7fr 0.8fr 0.9fr; gap:8px; padding-bottom:6px; border-bottom:1px solid var(--aeris-border); font-size:0.78em; font-weight:700; color:var(--aeris-text-muted); text-transform:uppercase;">
            <div>Ability</div><div>Base Score</div><div>Racial</div><div>Level ASI</div><div>Total</div><div>${st.isD200 ? "D200 Mod" : "PF1e Mod"}</div>
          </div>
          ${ABILITIES.map(ab => {
            const baseVal = derived.base[ab.key];
            const racVal = derived.racial[ab.key];
            const asiVal = derived.asi[ab.key];
            const totVal = derived.finalAbilities[ab.key];
            const modVal = derived.finalMods[ab.key];

            let baseControl = "";
            if (st.statMethod === "point_buy") {
              baseControl = `
                <div style="display:flex; align-items:center; gap:6px;">
                  <button type="button" class="cc-stat-dec aeris-btn-mini" data-ab="${ab.key}" ${baseVal <= gmCfg.pointBuyMin ? "disabled" : ""}>−</button>
                  <strong style="min-width:24px; text-align:center;">${baseVal}</strong>
                  <button type="button" class="cc-stat-inc aeris-btn-mini" data-ab="${ab.key}" ${baseVal >= gmCfg.pointBuyMax ? "disabled" : ""}>+</button>
                  <span style="font-size:0.78em; color:var(--aeris-text-muted);">(${POINT_BUY_COSTS[baseVal] ?? 0} pts)</span>
                </div>
              `;
            } else if (isPoolMethod) {
              const assignedIdx = methodAssign[ab.key] ?? "";
              baseControl = `
                <select class="cc-pool-assign" data-ab="${ab.key}" style="width:100%;">
                  <option value="">-- Assign --</option>
                  ${methodPool.map((val, idx) => {
                    const usedByOther = Object.entries(methodAssign).some(([k, v]) => k !== ab.key && String(v) === String(idx));
                    return `<option value="${idx}" ${String(assignedIdx) === String(idx) ? "selected" : ""} ${usedByOther ? "disabled" : ""}>${val}${usedByOther ? " (Used)" : ""}</option>`;
                  }).join("")}
                </select>
              `;
            } else {
              baseControl = `<input type="number" class="cc-manual-stat" data-ab="${ab.key}" value="${baseVal}" min="3" max="30" style="width:80px;">`;
            }

            return `
              <div style="display:grid; grid-template-columns: 1.3fr 1.2fr 0.7fr 0.7fr 0.8fr 0.9fr; gap:8px; align-items:center; padding:8px 0; border-bottom:1px solid rgba(255,255,255,0.05);">
                <strong>${ab.label} (${ab.key.toUpperCase()})</strong>
                <div>${baseControl}</div>
                <span style="color:${racVal > 0 ? "var(--aeris-success)" : racVal < 0 ? "var(--aeris-danger)" : "var(--aeris-text-muted)"};">${racVal >= 0 ? `+${racVal}` : racVal}</span>
                <span style="color:${asiVal > 0 ? "var(--aeris-accent-strong)" : "var(--aeris-text-muted)"};">+${asiVal}</span>
                <strong style="font-size:1.1em;">${totVal}</strong>
                <strong style="font-size:1.1em; color:${modVal >= 0 ? "var(--aeris-success)" : "var(--aeris-danger)"};">${modVal >= 0 ? `+${modVal}` : modVal}</strong>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    // ── STEP 3: RACE (COMPENDIUM OR CUSTOM) ──
    else if (step === 3) {
      const term = (this.raceSearch || "").trim().toLowerCase();
      const filteredRaces = term
        ? data.races.filter(r => r.name.toLowerCase().includes(term))
        : data.races;

      bodyHtml = `
        <div class="aeris-section-title">Step 3: Choose Race / Heritage</div>
        <div class="aeris-columns" style="min-height:480px;">
          <div class="aeris-col aeris-panel" style="flex:1;">
            <div class="aeris-search-wrap">
              <input type="text" id="cc-race-search" value="${this.raceSearch}" placeholder="🔍 Search compendium races...">
              <span class="aeris-count-pill">${filteredRaces.length}</span>
            </div>
            ${gmCfg.allowCustomRace !== false ? `
              <button type="button" id="cc-custom-race-btn" class="aeris-btn-mini" style="padding:6px 10px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">✨ Create Custom Race</button>
            ` : ""}
            <div class="aeris-list">
              ${filteredRaces.map(r => `
                <div class="aeris-list-row cc-race-row ${!st.race?.isCustom && st.race?.id === r._id ? "selected" : ""}" data-id="${r._id}" data-pack="${r._packCollection}">
                  <img src="${r.img || "icons/svg/mystery-man.svg"}" width="26" height="26" loading="lazy" />
                  <div class="aeris-row-main"><span class="aeris-row-title">${r.name}</span></div>
                </div>
              `).join("") || '<div class="aeris-empty-state">No races found.</div>'}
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
                <label class="aeris-field-label">Racial Ability Modifiers</label>
                <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:6px;">
                  ${ABILITIES.map(ab => `
                    <div><label class="aeris-field-label">${ab.key.toUpperCase()}</label><input type="number" class="cc-cr-mod" data-ab="${ab.key}" value="${st.race.mods?.[ab.key] || 0}" min="-6" max="6"></div>
                  `).join("")}
                </div>
              </div>
              <div style="display:flex; gap:14px;">
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="cc-cr-bfeat" ${st.race.bonusFeat ? "checked" : ""}> Bonus Feat at L1</label>
                <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="cc-cr-bskill" ${st.race.bonusSkillPerLvl ? "checked" : ""}> +1 Skill Rank / Level</label>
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
                  <label class="aeris-field-label" style="color:var(--aeris-accent-strong);">Flexible Racial +2 Ability Bonus</label>
                  <select id="cc-race-flex-ab" style="width:100%;">
                    ${ABILITIES.map(ab => `<option value="${ab.key}" ${st.race.flexAbility === ab.key ? "selected" : ""}>+2 ${ab.label}</option>`).join("")}
                  </select>
                </div>
              ` : `
                <div class="aeris-card">
                  <label class="aeris-field-label">Racial Ability Modifiers</label>
                  <div style="display:flex; gap:8px; flex-wrap:wrap;">
                    ${ABILITIES.filter(ab => Number(st.race.mods?.[ab.key] || 0) !== 0).map(ab => `<span class="aeris-price-badge">${ab.key.toUpperCase()} ${st.race.mods[ab.key] > 0 ? "+" : ""}${st.race.mods[ab.key]}</span>`).join("") || '<span style="color:var(--aeris-text-muted);">No fixed modifiers</span>'}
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

    // ── STEP 4: PER-LEVEL CLASS PROGRESSION ──
    else if (step === 4) {
      const term = (this.classSearch || "").trim().toLowerCase();
      const filteredClasses = term
        ? data.classes.filter(c => c.name.toLowerCase().includes(term))
        : data.classes;
      const curLvl = st.levelPlan[this.editingLevelIdx] || st.levelPlan[0];
      const existingClasses = [];
      const seenC = new Set();
      for (const l of st.levelPlan) {
        if (!l.classDef) continue;
        const k = l.classDef.isCustom ? `custom:${l.classDef.name}` : `${l.classDef.pack}:${l.classDef.id}`;
        if (!seenC.has(k)) { seenC.add(k); existingClasses.push(l.classDef); }
      }
      const canMulticlass = gmCfg.allowMulticlassing !== false || this.editingLevelIdx === 0 || existingClasses.length === 0;

      bodyHtml = `
        <div class="aeris-section-title">Step 4: Per-Level Class Progression (${derived.classSummary} · HP ${derived.totalHp} · BAB +${derived.bab})</div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${st.levelPlan.map((l, idx) => `
            <button type="button" class="cc-level-tab aeris-btn-mini ${idx === this.editingLevelIdx ? "selected" : ""}" data-idx="${idx}" style="padding:6px 10px; ${idx === this.editingLevelIdx ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong); background:var(--aeris-bg-selected);" : ""}">
              Lvl ${l.level}: <strong>${l.classDef ? l.classDef.name : "Choose..."}</strong>
            </button>
          `).join("")}
        </div>

        <div class="aeris-columns" style="min-height:430px;">
          <div class="aeris-col aeris-panel" style="flex:1;">
            <div class="aeris-field-label">Assign Class for Level ${curLvl.level}</div>
            ${existingClasses.length > 0 ? `
              <div style="display:flex; gap:5px; flex-wrap:wrap;">
                ${existingClasses.map((ec, i) => `
                  <button type="button" class="cc-advance-existing-btn aeris-btn-mini" data-idx="${i}" style="border-color:var(--aeris-success); color:var(--aeris-success);">⬆ Advance ${ec.name}</button>
                `).join("")}
              </div>
            ` : ""}
            ${canMulticlass ? `
              <div class="aeris-search-wrap">
                <input type="text" id="cc-class-search" value="${this.classSearch}" placeholder="🔍 Search classes...">
                <span class="aeris-count-pill">${filteredClasses.length}</span>
              </div>
              ${gmCfg.allowCustomClass !== false ? `
                <button type="button" id="cc-custom-class-btn" class="aeris-btn-mini" style="padding:6px 10px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">✨ Create Custom Class</button>
              ` : ""}
              <div class="aeris-list">
                ${filteredClasses.map(c => `
                  <div class="aeris-list-row cc-class-row ${curLvl.classDef && !curLvl.classDef.isCustom && curLvl.classDef.id === c._id ? "selected" : ""}" data-id="${c._id}" data-pack="${c._packCollection}">
                    <img src="${c.img || "icons/svg/sword.svg"}" width="26" height="26" loading="lazy" />
                    <div class="aeris-row-main"><span class="aeris-row-title">${c.name}</span></div>
                  </div>
                `).join("")}
              </div>
            ` : `<div class="aeris-callout">Multiclassing is disabled by the GM. Advance your Level 1 class above.</div>`}
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.2;">
            ${curLvl.classDef ? `
              <div class="aeris-card" style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
                <div style="display:flex; align-items:center; gap:10px;">
                  <img src="${curLvl.classDef.img || "icons/svg/sword.svg"}" width="36" height="36" style="border-radius:6px; border:1px solid var(--aeris-accent);" />
                  <div>
                    <strong style="font-size:1.1em; color:var(--aeris-accent-strong);">Level ${curLvl.level}: ${curLvl.classDef.name}</strong>
                    <div style="font-size:0.82em; color:var(--aeris-text-muted);">d${curLvl.classDef.hd} HD · ${curLvl.classDef.bab.toUpperCase()} BAB · ${curLvl.classDef.skillsPerLevel}+INT Skills · ${curLvl.classDef.isCaster ? `✨ Caster (${curLvl.classDef.castingAbility.toUpperCase()})` : "Non-Caster"}</div>
                  </div>
                </div>
                ${st.startingLevel > 1 ? `<button type="button" id="cc-fill-all-levels-btn" class="aeris-btn-mini" title="Apply this class to all remaining levels">Apply to All Lvls</button>` : ""}
              </div>

              ${curLvl.classDef.isCustom ? `
                <div class="aeris-card" style="display:grid; grid-template-columns: 1.3fr 0.7fr 0.8fr 0.8fr; gap:8px;">
                  <div><label class="aeris-field-label">Class Name</label><input type="text" id="cc-ccls-name" value="${curLvl.classDef.name}"></div>
                  <div>
                    <label class="aeris-field-label">Hit Die</label>
                    <select id="cc-ccls-hd">
                      ${[6, 8, 10, 12].map(d => `<option value="${d}" ${Number(curLvl.classDef.hd) === d ? "selected" : ""}>d${d}</option>`).join("")}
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
                const altFcOpts = getAlternateFavoredClassOptions(st.race?.name, curLvl.classDef.name);
                const selectedAlt = altFcOpts.find(o => o.id === curLvl.favoredBonus);
                const timesChosen = selectedAlt
                  ? st.levelPlan.filter(l => l.favoredBonus === selectedAlt.id).length
                  : 0;
                const selectedDesc = curLvl.favoredBonus === "hp"
                  ? "Gain +1 Hit Point for this level (+10 HP in D200 mode)."
                  : curLvl.favoredBonus === "skill"
                    ? "Gain +1 Skill Rank to allocate in Step 5."
                    : selectedAlt
                      ? `${selectedAlt.description}${timesChosen > 1 ? ` (Selected ${timesChosen}× across your levels)` : ""}`
                      : "No standard bonus applied (use for custom house-rule favored class perks).";
                return `
                  <div class="aeris-card" style="display:grid; grid-template-columns: 0.8fr 1.2fr; gap:10px;">
                    <div>
                      <label class="aeris-field-label">Level ${curLvl.level} Hit Die Gain (Rule: ${gmCfg.hpRule})</label>
                      <div style="display:flex; align-items:center; gap:8px;">
                        <strong style="font-size:1.15em; color:var(--aeris-success);">+${curLvl.hpGained} HP</strong>
                        ${gmCfg.hpRule === "rolled" && curLvl.level > 1 && (!curLvl.hpRolled || isGM) ? `
                          <button type="button" id="cc-roll-lvl-hp-btn" class="aeris-btn-mini">🎲 Roll 1d${curLvl.classDef.hd}</button>
                        ` : ""}
                      </div>
                    </div>
                    <div>
                      <label class="aeris-field-label">Favored Class Bonus ${st.race ? `(${st.race.name} ${curLvl.classDef.name})` : "(Choose Race in Step 3 for Racial FCBs)"}</label>
                      <select id="cc-lvl-fc" style="width:100%;">
                        <option value="hp" ${curLvl.favoredBonus === "hp" ? "selected" : ""}>+1 Hit Point</option>
                        <option value="skill" ${curLvl.favoredBonus === "skill" ? "selected" : ""}>+1 Skill Rank</option>
                        ${altFcOpts.map(o => `<option value="${o.id}" ${curLvl.favoredBonus === o.id ? "selected" : ""}>${o.label}</option>`).join("")}
                        <option value="none" ${curLvl.favoredBonus === "none" ? "selected" : ""}>None / Custom</option>
                      </select>
                    </div>
                  </div>
                  <div class="aeris-callout" style="${selectedAlt ? "border-left-color:var(--aeris-magic);" : ""}">
                    <div><strong>Favored Class Bonus Effect:</strong> ${selectedDesc}</div>
                    ${altFcOpts.length > 0 && !selectedAlt ? `<div style="margin-top:4px; font-size:0.9em; color:var(--aeris-text-muted);"><strong>Available Racial Option${altFcOpts.length > 1 ? "s" : ""}:</strong> ${altFcOpts.map(o => `<em>${o.label}</em> — ${o.description}`).join(" | ")}</div>` : ""}
                  </div>
                `;
              })()}

              ${curLvl.level % 4 === 0 ? `
                <div class="aeris-callout">
                  <label class="aeris-field-label" style="color:var(--aeris-accent-strong);">Level ${curLvl.level} Ability Score Increase (+1)</label>
                  <select id="cc-lvl-asi" style="width:100%;">
                    ${ABILITIES.map(ab => `<option value="${ab.key}" ${curLvl.asiAbility === ab.key ? "selected" : ""}>+1 ${ab.label}</option>`).join("")}
                  </select>
                </div>
              ` : ""}
            ` : '<div class="aeris-empty-state" style="margin-top:60px;">Pick a class on the left for Level ' + curLvl.level + '.</div>'}
          </div>
        </div>
      `;
    }

    // ── STEP 5: SKILLS ──
    else if (step === 5) {
      const remSkills = derived.totalSkillPoints - derived.totalSkillSpent;
      const scale = st.isD200 ? 10 : 1;
      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 5: Allocate Skill Ranks (Max ${st.startingLevel} ranks per skill)</span>
          <span class="aeris-count-pill" style="color:${remSkills < 0 ? "var(--aeris-danger)" : "var(--aeris-success)"};">Remaining: ${remSkills} / ${derived.totalSkillPoints}</span>
        </div>

        <div class="aeris-card" style="display:flex; gap:8px; align-items:end; flex-wrap:wrap;">
          <div style="flex:0.7;">
            <label class="aeris-field-label">Add Craft / Profession / Perform</label>
            <select id="cc-new-sub-group" style="width:100%;">
              <option value="craft">Craft</option>
              <option value="profession">Profession</option>
              <option value="perform">Perform</option>
            </select>
          </div>
          <div style="flex:1.4;">
            <label class="aeris-field-label">Specialty Name (Connects to Artisan's Workbench!)</label>
            <input type="text" id="cc-new-sub-name" placeholder="e.g. Weapons, Blacksmithing, Alchemy, Cobbler..." style="width:100%;">
          </div>
          <button type="button" id="cc-add-subskill-btn" class="aeris-btn-primary" style="padding:6px 12px;">+ Add Skill</button>
        </div>

        ${st.customSubskills.length > 0 ? `
          <div class="aeris-card" style="display:flex; flex-direction:column; gap:4px;">
            <label class="aeris-field-label">Custom Craft / Profession / Perform Skills</label>
            ${st.customSubskills.map((cs, idx) => {
              const abKey = cs.group === "profession" ? "wis" : cs.group === "perform" ? "cha" : "int";
              const totalBonus = (cs.rank * scale) + derived.finalMods[abKey] + (cs.rank > 0 ? 3 * scale : 0);
              return `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 0; border-bottom:1px solid rgba(255,255,255,0.05);">
                  <span><strong>${cs.group === "profession" ? "Profession" : cs.group === "perform" ? "Perform" : "Craft"} (${cs.name})</strong> <span style="color:var(--aeris-text-muted);">(${abKey.toUpperCase()})</span></span>
                  <div style="display:flex; align-items:center; gap:6px;">
                    <button type="button" class="cc-sub-dec aeris-btn-mini" data-idx="${idx}">−</button>
                    <strong style="min-width:22px; text-align:center;">${cs.rank}</strong>
                    <button type="button" class="cc-sub-inc aeris-btn-mini" data-idx="${idx}" ${cs.rank >= st.startingLevel || remSkills <= 0 ? "disabled" : ""}>+</button>
                    <span class="aeris-price-badge" style="min-width:48px; text-align:center;">${totalBonus >= 0 ? `+${totalBonus}` : totalBonus}</span>
                    <button type="button" class="cc-sub-del aeris-btn-mini" data-idx="${idx}" style="color:var(--aeris-danger);">✕</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}

        <div class="aeris-card" style="display:grid; grid-template-columns: repeat(2, 1fr); gap:6px 16px;">
          ${CORE_SKILLS.map(sk => {
            const rank = Number(st.skillRanks?.[sk.id] || 0);
            const isCs = derived.classSkills.has(sk.id);
            const bonus = (rank * scale) + derived.finalMods[sk.ability] + (isCs && rank > 0 ? 3 * scale : 0);
            return `
              <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.84em;">
                <span style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                  ${isCs ? '<span style="color:var(--aeris-accent-strong); font-weight:700;" title="Class Skill">★</span> ' : ""}
                  <strong>${sk.name}</strong> <span style="color:var(--aeris-text-muted);">(${sk.ability.toUpperCase()})</span>
                </span>
                <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                  <button type="button" class="cc-sk-dec aeris-btn-mini" data-id="${sk.id}" ${rank <= 0 ? "disabled" : ""}>−</button>
                  <strong style="min-width:18px; text-align:center;">${rank}</strong>
                  <button type="button" class="cc-sk-inc aeris-btn-mini" data-id="${sk.id}" ${rank >= st.startingLevel || remSkills <= 0 ? "disabled" : ""}>+</button>
                  <span class="aeris-price-badge" style="min-width:44px; text-align:center;">${bonus >= 0 ? `+${bonus}` : bonus}</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    // ── STEP 6: FEATS & TRAITS ──
    else if (step === 6) {
      const term = (this.featSearch || "").trim().toLowerCase();
      const filteredFeats = (term ? data.feats.filter(f => f.name.toLowerCase().includes(term)) : data.feats).slice(0, 120);
      const chosenFeats = st.feats.filter(f => !f.isTrait);
      const chosenTraits = st.feats.filter(f => f.isTrait);

      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 6: Feats &amp; Traits</span>
          <span class="aeris-count-pill">Feats: ${chosenFeats.length} / ${derived.totalFeatSlots}${gmCfg.startingTraitsCount > 0 ? ` · Traits: ${chosenTraits.length} / ${gmCfg.startingTraitsCount}` : ""}</span>
        </div>
        <div class="aeris-columns" style="min-height:460px;">
          <div class="aeris-col aeris-panel" style="flex:1.1;">
            <div class="aeris-search-wrap">
              <input type="text" id="cc-feat-search" value="${this.featSearch}" placeholder="🔍 Search PF1e feats (showing top 120)...">
              <span class="aeris-count-pill">${data.feats.length} total</span>
            </div>
            <div class="aeris-list">
              ${filteredFeats.map(f => `
                <div class="aeris-list-row cc-add-feat-row" data-id="${f._id}" data-pack="${f._packCollection}" data-name="${f.name.replace(/"/g, "&quot;")}" data-img="${f.img || ""}">
                  <img src="${f.img || "icons/sundries/books/book-red-exclamation.webp"}" width="24" height="24" loading="lazy" />
                  <div class="aeris-row-main"><span class="aeris-row-title">${f.name}</span></div>
                  <span class="aeris-price-badge">+ Add</span>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1;">
            <div class="aeris-section-title">Selected Feats &amp; Traits (${st.feats.length})</div>
            <div class="aeris-list" style="max-height:240px;">
              ${st.feats.map((f, i) => `
                <div class="aeris-list-row" style="justify-content:space-between;">
                  <span><strong>${f.name}</strong> <span style="color:var(--aeris-text-muted); font-size:0.85em;">(${f.isTrait ? "Trait" : f.isCustom ? "Custom Feat" : "Feat"})</span></span>
                  <button type="button" class="cc-del-feat-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                </div>
              `).join("") || '<div class="aeris-empty-state">Click feats on the left to add them, or create a custom feat/trait below.</div>'}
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
          </div>
        </div>
      `;
    }

    // ── STEP 7: SPELLS (STRICTLY FOR SPELLCASTERS, FILTERED BY CASTER CLASS LIST & MAX CASTABLE LEVEL) ──
    else if (step === 7) {
      if (!derived.hasCaster) {
        bodyHtml = `
          <div class="aeris-section-title">Step 7: Starting Spells (Spellcasters Only)</div>
          <div class="aeris-card" style="text-align:center; padding:42px 24px;">
            <i class="fas fa-ban" style="font-size:2.6em; color:var(--aeris-text-muted); margin-bottom:10px;"></i>
            <h3 style="margin:0 0 8px 0; color:var(--aeris-accent-strong);">No Active Spellcasting Class</h3>
            <p style="font-size:0.9em; color:var(--aeris-text-muted); max-width:500px; margin:0 auto;">
              Spells are only available to characters with an active spellcasting class (note: Paladin, Ranger, and Bloodrager unlock spellcasting at Class Level 4). Continue to Step 8: Gear &amp; Wealth.
            </p>
          </div>
        `;
      } else {
        const activeCaster = derived.casterClasses.find(c => c.name === this.selectedCasterClassName) || derived.casterClasses[0];
        this.selectedCasterClassName = activeCaster.name;
        const maxCastLvl = activeCaster.maxSpellLevel;
        const term = (this.spellSearch || "").trim().toLowerCase();

        const classMatchingSpells = [];
        for (const sp of data.spells) {
          if (term && !sp.name.toLowerCase().includes(term)) continue;
          let spLvl = activeCaster.isCustom
            ? Number(sp.system?.level ?? 0)
            : getSpellLevelForCasterClass(sp, activeCaster.name);
          if (spLvl === null || spLvl === undefined) continue;
          if (spLvl > maxCastLvl) continue;
          if (this.spellLevelFilter !== "all" && spLvl !== Number(this.spellLevelFilter)) continue;
          classMatchingSpells.push({ sp, spLvl });
        }
        const visibleSpells = classMatchingSpells.slice(0, 120);

        bodyHtml = `
          <div class="aeris-section-title">
            <span>Step 7: Starting Spells — ${activeCaster.name} (Up to Spell Level ${maxCastLvl})</span>
            <span class="aeris-count-pill">${classMatchingSpells.length} matching ${activeCaster.name} spells</span>
          </div>
          <div class="aeris-columns" style="min-height:440px;">
            <div class="aeris-col aeris-panel" style="flex:1.15;">
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                ${derived.casterClasses.length > 1 ? `
                  <select id="cc-spell-caster" style="min-width:140px;">
                    ${derived.casterClasses.map(c => `<option value="${c.name}" ${c.name === activeCaster.name ? "selected" : ""}>${c.name} (Lvl ${c.levels}, Max SL ${c.maxSpellLevel})</option>`).join("")}
                  </select>
                ` : ""}
                <input type="text" id="cc-spell-search" value="${this.spellSearch}" placeholder="🔍 Search ${activeCaster.name} spells..." style="flex:1;">
                <select id="cc-spell-lvl" style="width:110px;">
                  <option value="all" ${this.spellLevelFilter === "all" ? "selected" : ""}>All (0–${maxCastLvl})</option>
                  ${Array.from({ length: maxCastLvl + 1 }, (_, l) => `<option value="${l}" ${String(this.spellLevelFilter) === String(l) ? "selected" : ""}>Level ${l}</option>`).join("")}
                </select>
              </div>
              <div class="aeris-list">
                ${visibleSpells.map(({ sp, spLvl }) => `
                  <div class="aeris-list-row cc-add-spell-row" data-id="${sp._id}" data-pack="${sp._packCollection}" data-name="${sp.name.replace(/"/g, "&quot;")}" data-img="${sp.img || ""}" data-caster="${activeCaster.name}" data-splvl="${spLvl}">
                    <img src="${sp.img || "icons/magic/symbols/runes-star-blue.webp"}" width="24" height="24" loading="lazy" />
                    <div class="aeris-row-main">
                      <span class="aeris-row-title">${sp.name}</span>
                      <span class="aeris-row-sub">${activeCaster.name} Level ${spLvl}</span>
                    </div>
                    <span class="aeris-price-badge">+ Add</span>
                  </div>
                `).join("") || `<div class="aeris-empty-state">No ${activeCaster.name} spells match your filter (Level 0–${maxCastLvl}).</div>`}
              </div>
            </div>
            <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1;">
              <div class="aeris-section-title">Selected Spells (${st.spells.length})</div>
              <div class="aeris-list">
                ${st.spells.map((sp, i) => `
                  <div class="aeris-list-row" style="justify-content:space-between;">
                    <span><strong>${sp.name}</strong>${sp.casterClass ? ` <span style="color:var(--aeris-text-muted); font-size:0.85em;">(${sp.casterClass} L${sp.spellLevel ?? 0})</span>` : ""}</span>
                    <button type="button" class="cc-del-spell-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                  </div>
                `).join("") || '<div class="aeris-empty-state">No spells selected yet. Click spells on the left to add them.</div>'}
              </div>
            </div>
          </div>
        `;
      }
    }

    // ── STEP 8: STARTING GEAR & WEALTH ──
    else if (step === 8) {
      bodyHtml = `
        <div class="aeris-section-title">Step 8: Starting Wealth &amp; Equipment Kit</div>
        <div class="aeris-callout">
          <strong>Starting Wealth for Level ${st.startingLevel}:</strong> ${derived.baseGold.toLocaleString()} GP · <strong>Remaining Gold After Kit:</strong> <strong style="color:var(--aeris-accent-strong);">${derived.remainingGold.toLocaleString()} GP</strong>
        </div>
        <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:10px;">
          ${STARTER_KITS.map(k => `
            <label class="aeris-card" style="cursor:pointer; border-color:${st.starterKitId === k.id ? "var(--aeris-accent)" : "var(--aeris-border)"}; display:flex; flex-direction:column; gap:6px;">
              <div style="display:flex; align-items:center; justify-content:space-between;">
                <span style="display:flex; align-items:center; gap:6px; font-weight:700;">
                  <input type="radio" name="cc-starter-kit" class="cc-kit-radio" value="${k.id}" ${st.starterKitId === k.id ? "checked" : ""}>
                  ${k.label}
                </span>
                <span class="aeris-price-badge">${k.cost} GP</span>
              </div>
              <div style="font-size:0.8em; color:var(--aeris-text-muted);">
                ${k.items.length ? k.items.map(it => `${it.qty ? `${it.qty}× ` : ""}${it.name}`).join(", ") : "Receive your entire starting wealth as GP currency."}
              </div>
            </label>
          `).join("")}
        </div>
      `;
    }

    // ── STEP 9: REVIEW & FINALIZE ──
    else {
      const missing = [];
      if (!st.identity.name?.trim()) missing.push("Character Name (Step 1)");
      if (!st.race) missing.push("Race / Heritage (Step 3)");
      if (!st.levelPlan.every(l => Boolean(l.classDef))) missing.push("Class for every level (Step 4)");
      if (st.statMethod === "point_buy" && derived.pbRemaining < 0) missing.push("Point Buy budget exceeded (Step 2)");
      if (derived.totalSkillSpent > derived.totalSkillPoints) missing.push("Too many skill ranks spent (Step 5)");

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

          <div class="aeris-card" style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px; text-align:center;">
            <div><div class="aeris-field-label">Total HP</div><strong style="font-size:1.2em; color:var(--aeris-success);">${derived.totalHp}</strong></div>
            <div><div class="aeris-field-label">BAB</div><strong style="font-size:1.2em;">+${derived.bab}</strong></div>
            <div><div class="aeris-field-label">Gold</div><strong style="font-size:1.2em; color:var(--aeris-accent-strong);">${derived.remainingGold} GP</strong></div>
            <div><div class="aeris-field-label">Fort</div><strong>${derived.fort >= 0 ? `+${derived.fort}` : derived.fort}</strong></div>
            <div><div class="aeris-field-label">Ref</div><strong>${derived.ref >= 0 ? `+${derived.ref}` : derived.ref}</strong></div>
            <div><div class="aeris-field-label">Will</div><strong>${derived.will >= 0 ? `+${derived.will}` : derived.will}</strong></div>
          </div>
        </div>

        <div class="aeris-card" style="display:grid; grid-template-columns: repeat(6, 1fr); gap:8px; text-align:center;">
          ${ABILITIES.map(ab => `
            <div style="background:#11141c; padding:6px; border-radius:5px; border:1px solid var(--aeris-border);">
              <div class="aeris-field-label">${ab.key.toUpperCase()}</div>
              <strong style="font-size:1.2em;">${derived.finalAbilities[ab.key]}</strong>
              <div style="font-size:0.82em; color:var(--aeris-accent-strong);">${derived.finalMods[ab.key] >= 0 ? `+${derived.finalMods[ab.key]}` : derived.finalMods[ab.key]}</div>
            </div>
          `).join("")}
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
          <div class="aeris-card">
            <label class="aeris-field-label">Feats &amp; Traits (${st.feats.length})</label>
            <div style="font-size:0.84em;">${st.feats.map(f => f.name).join(", ") || "None selected"}</div>
          </div>
          <div class="aeris-card">
            <label class="aeris-field-label">Spells (${st.spells.length}) &amp; Skills (${derived.totalSkillSpent}/${derived.totalSkillPoints} ranks)</label>
            <div style="font-size:0.84em;">${st.spells.length ? st.spells.map(s => s.name).join(", ") : "No spells selected"}</div>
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
    content.replaceChildren(result);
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
      this.draft.isD200 = e.target.checked;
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
    root.querySelectorAll(".cc-stat-dec").forEach(btn => btn.addEventListener("click", () => {
      const ab = btn.dataset.ab;
      this.draft.baseAbilities[ab] = Math.max(gmCfg.pointBuyMin, (this.draft.baseAbilities[ab] || 10) - 1);
      this.render();
    }));
    root.querySelectorAll(".cc-stat-inc").forEach(btn => btn.addEventListener("click", () => {
      const ab = btn.dataset.ab;
      this.draft.baseAbilities[ab] = Math.min(gmCfg.pointBuyMax, (this.draft.baseAbilities[ab] || 10) + 1);
      this.render();
    }));
    root.querySelectorAll(".cc-manual-stat").forEach(inp => inp.addEventListener("change", () => {
      this.draft.baseAbilities[inp.dataset.ab] = Math.max(3, Math.min(30, parseInt(inp.value, 10) || 10));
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
      const formula = m === "roll_4d6_drop" ? "4d6kh3"
        : m === "roll_2d6_plus_6" ? "2d6 + 6"
          : "3d6";
      const results = [];
      for (let i = 0; i < 6; i++) {
        const r = await new Roll(formula).evaluate();
        const val = r.total > 25 ? Math.round(r.total / 10) : r.total;
        results.push(Math.max(3, Math.min(18, val)));
      }
      if ((this.draft.rolledPools[m] || []).length > 0) {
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
      if (this.draft.race) this.draft.race.mods[inp.dataset.ab] = parseInt(inp.value, 10) || 0;
    }));
    root.querySelector("#cc-cr-bfeat")?.addEventListener("change", e => { if (this.draft.race) this.draft.race.bonusFeat = e.target.checked; });
    root.querySelector("#cc-cr-bskill")?.addEventListener("change", e => { if (this.draft.race) this.draft.race.bonusSkillPerLvl = e.target.checked; });
    root.querySelector("#cc-cr-lang")?.addEventListener("input", e => { if (this.draft.race) this.draft.race.languages = e.target.value; });
    root.querySelector("#cc-cr-traits")?.addEventListener("input", e => { if (this.draft.race) this.draft.race.traits = e.target.value; });

    // ── Step 4 Listeners (Classes Per-Level) ──
    root.querySelectorAll(".cc-level-tab").forEach(btn => btn.addEventListener("click", () => {
      this.editingLevelIdx = Number(btn.dataset.idx);
      this.render();
    }));
    root.querySelector("#cc-class-search")?.addEventListener("input", e => {
      this.classSearch = e.target.value;
      this.render();
    });
    const assignClassToCurrentLevel = (classDef) => {
      const cur = this.draft.levelPlan[this.editingLevelIdx];
      if (!cur) return;
      cur.classDef = foundry.utils.deepClone(classDef);
      cur.hpGained = this._calcDefaultHpForLevel(classDef.hd || 8, cur.level, gmCfg.hpRule);
      cur.hpRolled = false;
      this.render();
    };
    root.querySelectorAll(".cc-class-row").forEach(row => row.addEventListener("click", async () => {
      const doc = await CompendiumCache.getDocument(row.dataset.pack, row.dataset.id);
      if (!doc) return;
      const def = estimateClassInfoFromDoc(doc);
      def.pack = row.dataset.pack;
      assignClassToCurrentLevel(def);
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
        this.draft.levelPlan[i].classDef = foundry.utils.deepClone(cur.classDef);
        this.draft.levelPlan[i].hpGained = this._calcDefaultHpForLevel(cur.classDef.hd || 8, this.draft.levelPlan[i].level, gmCfg.hpRule);
        this.draft.levelPlan[i].hpRolled = false;
      }
      this.render();
    });
    root.querySelector("#cc-roll-lvl-hp-btn")?.addEventListener("click", async () => {
      const cur = this.draft.levelPlan[this.editingLevelIdx];
      if (!cur?.classDef) return;
      const hd = Number(cur.classDef.hd || 8);
      const r = await new Roll(`1d${hd}`).evaluate();
      const val = r.total > hd ? Math.max(1, Math.ceil(r.total / 10)) : r.total;
      cur.hpGained = Math.max(1, Math.min(hd, val));
      cur.hpRolled = true;
      this.render();
    });
    root.querySelector("#cc-lvl-fc")?.addEventListener("change", e => {
      const cur = this.draft.levelPlan[this.editingLevelIdx];
      if (cur) cur.favoredBonus = e.target.value;
      this.render();
    });
    root.querySelector("#cc-lvl-asi")?.addEventListener("change", e => {
      const cur = this.draft.levelPlan[this.editingLevelIdx];
      if (cur) cur.asiAbility = e.target.value;
      this.render();
    });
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

    // ── Step 5 Listeners (Skills) ──
    root.querySelectorAll(".cc-sk-dec").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      this.draft.skillRanks[id] = Math.max(0, (this.draft.skillRanks[id] || 0) - 1);
      this.render();
    }));
    root.querySelectorAll(".cc-sk-inc").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      this.draft.skillRanks[id] = Math.min(this.draft.startingLevel, (this.draft.skillRanks[id] || 0) + 1);
      this.render();
    }));
    root.querySelector("#cc-add-subskill-btn")?.addEventListener("click", () => {
      const grp = root.querySelector("#cc-new-sub-group")?.value || "craft";
      const nm = root.querySelector("#cc-new-sub-name")?.value?.trim();
      if (!nm) return ui.notifications.warn("Enter a Craft / Profession / Perform specialty name.");
      this.draft.customSubskills.push({ group: grp, name: nm, rank: 1 });
      this.render();
    });
    root.querySelectorAll(".cc-sub-dec").forEach(btn => btn.addEventListener("click", () => {
      const cs = this.draft.customSubskills[Number(btn.dataset.idx)];
      if (cs) cs.rank = Math.max(0, cs.rank - 1);
      this.render();
    }));
    root.querySelectorAll(".cc-sub-inc").forEach(btn => btn.addEventListener("click", () => {
      const cs = this.draft.customSubskills[Number(btn.dataset.idx)];
      if (cs) cs.rank = Math.min(this.draft.startingLevel, cs.rank + 1);
      this.render();
    }));
    root.querySelectorAll(".cc-sub-del").forEach(btn => btn.addEventListener("click", () => {
      this.draft.customSubskills.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));

    // ── Step 6 Listeners (Feats & Traits) ──
    root.querySelector("#cc-feat-search")?.addEventListener("input", e => {
      this.featSearch = e.target.value;
      this.render();
    });
    root.querySelectorAll(".cc-add-feat-row").forEach(row => row.addEventListener("click", () => {
      if (this.draft.feats.some(f => f.id === row.dataset.id)) return;
      this.draft.feats.push({
        id: row.dataset.id,
        pack: row.dataset.pack,
        name: row.dataset.name,
        img: row.dataset.img,
        isCustom: false,
        isTrait: false
      });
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

    // ── Step 7 Listeners (Spells — Caster-Only & Class-Filtered) ──
    root.querySelector("#cc-spell-caster")?.addEventListener("change", e => {
      this.selectedCasterClassName = e.target.value;
      this.spellLevelFilter = "all";
      this.render();
    });
    root.querySelector("#cc-spell-search")?.addEventListener("input", e => {
      this.spellSearch = e.target.value;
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
        spellLevel: Number(row.dataset.splvl ?? 0)
      });
      this.render();
    }));
    root.querySelectorAll(".cc-del-spell-btn").forEach(btn => btn.addEventListener("click", () => {
      this.draft.spells.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));

    // ── Step 8 Listeners (Starter Kit) ──
    root.querySelectorAll(".cc-kit-radio").forEach(rad => rad.addEventListener("change", e => {
      this.draft.starterKitId = e.target.value;
      this.render();
    }));

    // ── Step 9 Finalize ──
    root.querySelector("#cc-finalize-btn")?.addEventListener("click", async (ev) => {
      ev.currentTarget.disabled = true;
      ev.currentTarget.textContent = "⏳ Forging Character...";
      const derived = this._computeDerivedStats(gmCfg);

      const payload = {
        ...foundry.utils.deepClone(this.draft),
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
 * Scrollable GM Control Center for Character Creator Rules, Stat Generation,
 * Welcome-to-the-World Slide Editor, and Pending Offline Player Submissions.
 */
export function openCharacterCreatorGmSettings(onSaveCallback = null) {
  if (!game.user.isGM) return ui.notifications.warn("Only the GM can configure Character Creator rules.");
  const cfg = getCreatorGmConfig();
  let workingSlides = foundry.utils.deepClone(cfg.welcomeSlides || DEFAULT_CREATOR_GM_CONFIG.welcomeSlides);

  const pendingSubmissions = game.users
    .map(u => ({ user: u, sub: u.getFlag(MODULE_ID, "pendingCharacterSubmission") }))
    .filter(x => Boolean(x.sub?.payload));

  const renderSlidesEditorHtml = () => workingSlides.map((sl, i) => `
    <div class="aeris-card cc-gm-slide-card" data-idx="${i}" style="display:flex; flex-direction:column; gap:6px;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <strong style="color:var(--aeris-accent-strong);">Slide ${i + 1}</strong>
        ${workingSlides.length > 1 ? `<button type="button" class="cc-gm-del-slide aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">Remove</button>` : ""}
      </div>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
        <div><label class="aeris-field-label">Slide Title</label><input type="text" class="cc-gm-slide-title" value="${(sl.title || "").replace(/"/g, "&quot;")}"></div>
        <div><label class="aeris-field-label">Slide Banner Image URL (Optional)</label><input type="text" class="cc-gm-slide-img" value="${(sl.img || "").replace(/"/g, "&quot;")}" placeholder="Leave blank to use main banner"></div>
      </div>
      <div>
        <label class="aeris-field-label">Slide Content (HTML or plain text)</label>
        <textarea class="cc-gm-slide-body" rows="3" style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:6px;">${sl.body || ""}</textarea>
      </div>
    </div>
  `).join("");

  const gmCreatorDialog = new DialogV2({
    window: { title: "⚙️ GM Character Creator Rules & Welcome Screen Designer", icon: "fas fa-hat-wizard", resizable: true },
    position: { width: 780, height: 780 },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"],
    content: `
      <form class="aeris-dialog-form">
        ${pendingSubmissions.length > 0 ? `
          <div class="aeris-card" style="border-color:var(--aeris-accent);">
            <div class="aeris-section-title" style="margin-bottom:6px;">📨 Pending Player Submissions (${pendingSubmissions.length})</div>
            ${pendingSubmissions.map(p => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:5px 0; border-bottom:1px solid rgba(255,255,255,0.06);">
                <span><strong>${p.sub.payload.identity?.name || "Unnamed"}</strong> by <em>${p.user.name}</em> (Lvl ${p.sub.payload.startingLevel})</span>
                <button type="button" class="cc-approve-sub-btn aeris-btn-primary" data-uid="${p.user.id}" style="padding:4px 10px; font-size:0.82em;">✅ Approve &amp; Create</button>
              </div>
            `).join("")}
          </div>
        ` : ""}

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">1. Access, Ruleset Mode &amp; Creation Permissions</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin-bottom:8px;">
            <label><input type="checkbox" id="ccg-enabled" ${cfg.enabled !== false ? "checked" : ""}> Enable Character Creator (incl. GM Socket Relay)</label>
            <label><input type="checkbox" id="ccg-autoopen" ${cfg.autoOpenForNewPlayers !== false ? "checked" : ""}> Auto-Open on Login if Player Has No Character</label>
            <label><input type="checkbox" id="ccg-d200def" ${cfg.defaultD200Mode !== false ? "checked" : ""}> Default to D200 10x Granularity Mode</label>
            <label><input type="checkbox" id="ccg-modetoggle" ${cfg.allowPlayerModeToggle !== false ? "checked" : ""}> Allow Players to Toggle D200 / Classic PF1e</label>
            <label><input type="checkbox" id="ccg-multi" ${cfg.allowMulticlassing !== false ? "checked" : ""}> Allow Multiclassing (Per-Level Choice)</label>
            <label><input type="checkbox" id="ccg-crace" ${cfg.allowCustomRace !== false ? "checked" : ""}> Allow Custom Races</label>
            <label><input type="checkbox" id="ccg-cclass" ${cfg.allowCustomClass !== false ? "checked" : ""}> Allow Custom Classes</label>
            <label><input type="checkbox" id="ccg-cfeat" ${cfg.allowCustomFeats !== false ? "checked" : ""}> Allow Custom Feats &amp; Traits</label>
          </div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px;">
            <div><label class="aeris-field-label">Min Start Lvl</label><input type="number" id="ccg-minlvl" value="${cfg.minStartingLevel}" min="1" max="20"></div>
            <div><label class="aeris-field-label">Max Start Lvl</label><input type="number" id="ccg-maxlvl" value="${cfg.maxStartingLevel}" min="1" max="20"></div>
            <div><label class="aeris-field-label">Extra Feats</label><input type="number" id="ccg-xfeats" value="${cfg.extraStartingFeats || 0}" min="0" max="5"></div>
            <div><label class="aeris-field-label">Starting Traits</label><input type="number" id="ccg-traits" value="${cfg.startingTraitsCount ?? 2}" min="0" max="5"></div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">2. Ability Score Generation Methods &amp; Restrictions</div>
          <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px; margin-bottom:8px;">
            <label><input type="checkbox" id="ccg-m-pb" ${cfg.allowPointBuy !== false ? "checked" : ""}> Point Buy</label>
            <label><input type="checkbox" id="ccg-m-4d6" ${cfg.allow4d6Drop !== false ? "checked" : ""}> 4d6 Drop Lowest</label>
            <label><input type="checkbox" id="ccg-m-2d6" ${cfg.allow2d6Plus6 !== false ? "checked" : ""}> 2d6 + 6 Heroic</label>
            <label><input type="checkbox" id="ccg-m-3d6" ${cfg.allow3d6 === true ? "checked" : ""}> 3d6 Classic</label>
            <label><input type="checkbox" id="ccg-m-arr" ${cfg.allowStandardArray !== false ? "checked" : ""}> Standard Array</label>
            <label><input type="checkbox" id="ccg-m-man" ${cfg.allowManualStats === true ? "checked" : ""}> Manual Free Entry</label>
          </div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:8px;">
            <div><label class="aeris-field-label">Point Buy Budget</label><input type="number" id="ccg-pbbudget" value="${cfg.pointBuyBudget ?? 20}" min="5" max="60"></div>
            <div><label class="aeris-field-label">PB Min / Max</label><div style="display:flex; gap:4px;"><input type="number" id="ccg-pbmin" value="${cfg.pointBuyMin ?? 7}" min="7" max="10"><input type="number" id="ccg-pbmax" value="${cfg.pointBuyMax ?? 18}" min="14" max="18"></div></div>
            <div><label class="aeris-field-label">Max Stat Rerolls</label><input type="number" id="ccg-rerolls" value="${cfg.maxStatRerolls ?? 2}" min="0" max="10"></div>
            <div><label class="aeris-field-label">Standard Array</label><input type="text" id="ccg-stdarr" value="${cfg.standardArrayCsv || "15, 14, 13, 12, 10, 8"}"></div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">3. HP, Skills, Wealth &amp; Alignment Rules</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:8px; margin-bottom:8px; align-items:end;">
            <div>
              <label class="aeris-field-label">HP After Level 1</label>
              <select id="ccg-hprule">
                <option value="max" ${cfg.hpRule === "max" ? "selected" : ""}>Max HD Every Level</option>
                <option value="half_plus_one" ${cfg.hpRule === "half_plus_one" ? "selected" : ""}>Half HD + 1 (PFS)</option>
                <option value="average" ${cfg.hpRule === "average" ? "selected" : ""}>Average (Rounded Up)</option>
                <option value="rolled" ${cfg.hpRule === "rolled" ? "selected" : ""}>Rolled per Level</option>
              </select>
            </div>
            <div>
              <label class="aeris-field-label">Starting Gold Override (0 = Auto WBL)</label>
              <input type="number" id="ccg-gold" value="${cfg.startingGoldOverride || 0}" min="0">
            </div>
            <label style="padding-bottom:5px;"><input type="checkbox" id="ccg-bgskills" ${cfg.enableBackgroundSkills ? "checked" : ""}> Background Skills (+2/lvl)</label>
          </div>
          <div>
            <label class="aeris-field-label">Allowed Alignments</label>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              ${ALIGNMENTS.map(a => `<label><input type="checkbox" class="ccg-align-cb" value="${a.key}" ${cfg.allowedAlignments.includes(a.key) ? "checked" : ""}> ${a.key.toUpperCase()}</label>`).join("")}
            </div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">4. Custom "Welcome to the World" Presentation &amp; Slides</div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <label><input type="checkbox" id="ccg-wel-en" ${cfg.enableWelcomeScreen !== false ? "checked" : ""}> Show Welcome Screen After Character Creation</label>
            <button type="button" id="ccg-preview-welcome-btn" class="aeris-btn-mini">👁️ Preview Welcome Screen</button>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:8px; margin-bottom:8px;">
            <div><label class="aeris-field-label">World Title</label><input type="text" id="ccg-wel-title" value="${(cfg.welcomeTitle || "").replace(/"/g, "&quot;")}"></div>
            <div><label class="aeris-field-label">Subtitle</label><input type="text" id="ccg-wel-sub" value="${(cfg.welcomeSubtitle || "").replace(/"/g, "&quot;")}"></div>
            <div><label class="aeris-field-label">Main Banner Image URL</label><input type="text" id="ccg-wel-img" value="${(cfg.welcomeBannerImg || "").replace(/"/g, "&quot;")}" placeholder="e.g. worlds/.../banner.webp"></div>
          </div>
          <div id="ccg-slides-container" style="display:flex; flex-direction:column; gap:8px;">
            ${renderSlidesEditorHtml()}
          </div>
          <button type="button" id="ccg-add-slide-btn" class="aeris-btn-mini" style="margin-top:8px;">+ Add Welcome Slide</button>
        </div>
      </form>
    `,
    buttons: [
      {
        action: "save",
        label: "Save Creator Rules & Welcome Slides",
        default: true,
        callback: async (event, button, dialog) => {
          const el = dialog.element;
          const ck = (s) => Boolean(el.querySelector(s)?.checked);
          const ni = (s, d) => { const v = parseInt(el.querySelector(s)?.value, 10); return Number.isFinite(v) ? v : d; };

          const minLvl = Math.max(1, Math.min(20, ni("#ccg-minlvl", 1)));
          const maxLvl = Math.max(minLvl, Math.min(20, ni("#ccg-maxlvl", minLvl)));

          const slidesOut = Array.from(el.querySelectorAll(".cc-gm-slide-card")).map(card => ({
            title: card.querySelector(".cc-gm-slide-title")?.value?.trim() || "Welcome",
            img: card.querySelector(".cc-gm-slide-img")?.value?.trim() || "",
            body: card.querySelector(".cc-gm-slide-body")?.value || ""
          }));

          const allowedAligns = Array.from(el.querySelectorAll(".ccg-align-cb:checked")).map(cb => cb.value);

          await game.settings.set(MODULE_ID, "characterCreatorConfig", {
            ...cfg,
            enabled: ck("#ccg-enabled"),
            autoOpenForNewPlayers: ck("#ccg-autoopen"),
            defaultD200Mode: ck("#ccg-d200def"),
            allowPlayerModeToggle: ck("#ccg-modetoggle"),
            minStartingLevel: minLvl,
            maxStartingLevel: maxLvl,
            allowMulticlassing: ck("#ccg-multi"),
            allowCustomRace: ck("#ccg-crace"),
            allowCustomClass: ck("#ccg-cclass"),
            allowCustomFeats: ck("#ccg-cfeat"),
            allowPointBuy: ck("#ccg-m-pb"),
            allow4d6Drop: ck("#ccg-m-4d6"),
            allow2d6Plus6: ck("#ccg-m-2d6"),
            allow3d6: ck("#ccg-m-3d6"),
            allowStandardArray: ck("#ccg-m-arr"),
            allowManualStats: ck("#ccg-m-man"),
            pointBuyBudget: ni("#ccg-pbbudget", 20),
            pointBuyMin: ni("#ccg-pbmin", 7),
            pointBuyMax: ni("#ccg-pbmax", 18),
            maxStatRerolls: ni("#ccg-rerolls", 2),
            standardArrayCsv: el.querySelector("#ccg-stdarr")?.value?.trim() || "15, 14, 13, 12, 10, 8",
            hpRule: el.querySelector("#ccg-hprule")?.value || "max",
            startingGoldOverride: ni("#ccg-gold", 0),
            enableBackgroundSkills: ck("#ccg-bgskills"),
            extraStartingFeats: ni("#ccg-xfeats", 0),
            startingTraitsCount: ni("#ccg-traits", 2),
            allowedAlignments: allowedAligns.length ? allowedAligns : ["ng"],
            enableWelcomeScreen: ck("#ccg-wel-en"),
            welcomeTitle: el.querySelector("#ccg-wel-title")?.value?.trim() || "Welcome to the Realm",
            welcomeSubtitle: el.querySelector("#ccg-wel-sub")?.value?.trim() || "",
            welcomeBannerImg: el.querySelector("#ccg-wel-img")?.value?.trim() || "",
            welcomeSlides: slidesOut.length ? slidesOut : DEFAULT_CREATOR_GM_CONFIG.welcomeSlides
          });

          ui.notifications.info("Saved Character Creator Rules & Welcome Presentation!");
          if (typeof onSaveCallback === "function") onSaveCallback();
        }
      }
    ]
  });

  gmCreatorDialog.addEventListener("render", () => {
    const el = gmCreatorDialog.element;
    if (!el) return;

    const syncSlidesFromDom = () => {
      workingSlides = Array.from(el.querySelectorAll(".cc-gm-slide-card")).map(card => ({
        title: card.querySelector(".cc-gm-slide-title")?.value || "",
        img: card.querySelector(".cc-gm-slide-img")?.value || "",
        body: card.querySelector(".cc-gm-slide-body")?.value || ""
      }));
    };

    const rebindSlides = () => {
      const container = el.querySelector("#ccg-slides-container");
      if (!container) return;
      container.innerHTML = renderSlidesEditorHtml();
      container.querySelectorAll(".cc-gm-del-slide").forEach(btn => {
        btn.addEventListener("click", () => {
          syncSlidesFromDom();
          workingSlides.splice(Number(btn.dataset.idx), 1);
          rebindSlides();
        });
      });
    };

    el.querySelector("#ccg-add-slide-btn")?.addEventListener("click", () => {
      syncSlidesFromDom();
      workingSlides.push({ title: `Slide ${workingSlides.length + 1}`, img: "", body: "<p>Write your world lore or onboarding instructions here...</p>" });
      rebindSlides();
    });

    el.querySelector("#ccg-preview-welcome-btn")?.addEventListener("click", () => {
      new WorldWelcomeApp(null).render({ force: true });
    });

    el.querySelectorAll(".cc-approve-sub-btn").forEach(btn => {
      btn.addEventListener("click", async () => {
        const uid = btn.dataset.uid;
        const u = game.users.get(uid);
        const sub = u?.getFlag(MODULE_ID, "pendingCharacterSubmission");
        if (!sub?.payload) return;
        btn.disabled = true;
        try {
          const actor = await finalizeActorCreationFromPayload(sub.payload, uid);
          ui.notifications.info(`Approved & created "${actor.name}" for ${u.name}!`);
          btn.textContent = "✔️ Created";
        } catch (err) {
          ui.notifications.error(`Failed: ${err.message}`);
          btn.disabled = false;
        }
      });
    });

    rebindSlides();
  });

  gmCreatorDialog.render({ force: true });
}
