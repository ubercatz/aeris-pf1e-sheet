/**
 * @file scripts/monster-creator.mjs
 * GM-Only Pathfinder 1e / D200 Monster Creator, Gear Outfitter & Active Party Benchmarker
 * (Foundry v14.371 + PF1e v12.1)
 *
 * - Strictly GM-only access.
 * - True non-rounding granular D200 numbers (e.g. STR 143, DR 27, Fast Healing 14, Nat AC 37).
 * - Bottom-up CR assembly showing exactly what increases CR at every step.
 * - Humanoid & Monster Equipment / Magical Gear outfitter (weapons, armor, Big Six, compendium items)
 *   with automatic PF1e WBL & Magical Gear CR calculation.
 * - Active Live Party Benchmarker selecting real PC Actors from `game.actors` (or custom party).
 * - Guided 7-step wizard with Save Draft, Full CR Audit & Fault Detector, Unlocked Compendium Export,
 *   Migration-Free PF1e v12 Actor output, and Round-Trip "Edit in Monster Creator" support.
 */

import { CompendiumCache } from "./compendium-cache.mjs";
import {
  MODULE_ID,
  BESTIARY_CR_TABLE,
  CREATURE_TYPES,
  PF1E_SUBTYPES,
  SIZE_DATA,
  SIZE_ORDER,
  NATURAL_ATTACK_PRESETS,
  MONSTER_ABILITY_CATEGORIES,
  MONSTER_ABILITIES_LIBRARY,
  MONSTER_TEMPLATES_LIBRARY,
  WEAPON_ENCHANT_QUALITIES,
  MAGIC_GEAR_PRESETS,
  BOSS_ACTION_UPGRADES,
  computeGearItemPriceGp,
  buildRoleGearKit,
  scaleNaturalDieBySize,
  formatCrLabel,
  isClassKeyForRole,
  isNpcClassName,
  convertDraftScale,
  evaluateMonsterDraft,
  benchmarkMonsterAgainstParty,
  snapMonsterDraftToTargetCr
} from "./monster-abilities-registry.mjs";

const { ApplicationV2, DialogV2 } = foundry.applications.api;

export const DEFAULT_BESTIARY_PACK_NAME = "pf1-d200-custom-bestiary";
export const DEFAULT_BESTIARY_PACK_LABEL = "PF1e D200 Custom Bestiary";

const ALIGNMENTS = [
  { key: "lg", label: "LG" }, { key: "ng", label: "NG" }, { key: "cg", label: "CG" },
  { key: "ln", label: "LN" }, { key: "n",  label: "N"  }, { key: "cn", label: "CN" },
  { key: "le", label: "LE" }, { key: "ne", label: "NE" }, { key: "ce", label: "CE" }
];

const CORE_SKILLS = [
  { id: "acr", name: "Acrobatics", ab: "dex" },
  { id: "blf", name: "Bluff", ab: "cha" },
  { id: "clm", name: "Climb", ab: "str" },
  { id: "dip", name: "Diplomacy", ab: "cha" },
  { id: "dis", name: "Disguise", ab: "cha" },
  { id: "esc", name: "Escape Artist", ab: "dex" },
  { id: "fly", name: "Fly", ab: "dex" },
  { id: "hea", name: "Heal", ab: "wis" },
  { id: "int", name: "Intimidate", ab: "cha" },
  { id: "kar", name: "Knowledge (Arcana)", ab: "int" },
  { id: "kdu", name: "Knowledge (Dungeoneering)", ab: "int" },
  { id: "klo", name: "Knowledge (Local)", ab: "int" },
  { id: "kna", name: "Knowledge (Nature)", ab: "int" },
  { id: "kpl", name: "Knowledge (Planes)", ab: "int" },
  { id: "kre", name: "Knowledge (Religion)", ab: "int" },
  { id: "per", name: "Perception", ab: "wis" },
  { id: "sen", name: "Sense Motive", ab: "wis" },
  { id: "spl", name: "Spellcraft", ab: "int" },
  { id: "ste", name: "Stealth", ab: "dex" },
  { id: "sur", name: "Survival", ab: "wis" },
  { id: "swm", name: "Swim", ab: "str" },
  { id: "umd", name: "Use Magic Device", ab: "cha" }
];

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getChangesList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.contents)) return raw.contents;
  if (typeof raw[Symbol.iterator] === "function") return Array.from(raw);
  if (typeof raw === "object") return Object.values(raw);
  return [];
}

function parseRaceAbilityMods(doc) {
  const mods = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  let hasFlexPlus2 = false;
  for (const ch of getChangesList(doc?.changes ?? doc?.system?.changes)) {
    if (!ch) continue;
    const tgt = String(ch.target || ch.subTarget || "").toLowerCase();
    const val = Number(ch.formula);
    if (["str", "dex", "con", "int", "wis", "cha"].includes(tgt) && Number.isFinite(val)) {
      mods[tgt] += val;
    }
  }
  const sumAbs = Object.values(mods).reduce((a, b) => a + Math.abs(b), 0);
  if (sumAbs === 0 && /\b(human|half-elf|half-orc)\b/i.test(String(doc?.name || ""))) {
    hasFlexPlus2 = true;
  }
  return { mods, hasFlexPlus2 };
}

function estimateClassMeta(doc) {
  const sys = doc?.system || {};
  const casting = sys.casting || {};
  return {
    id: doc._id || doc.id || foundry.utils.randomID(8),
    pack: doc._packCollection || doc.pack || "",
    name: doc.name || "Custom Class",
    img: doc.img || "icons/svg/sword.svg",
    hd: Number(sys.hd || 8),
    bab: String(sys.bab || "med").toLowerCase(),
    goodSaves: {
      fort: String(sys.savingThrows?.fort?.value || "low").toLowerCase() === "high",
      ref: String(sys.savingThrows?.ref?.value || "low").toLowerCase() === "high",
      will: String(sys.savingThrows?.will?.value || "low").toLowerCase() === "high"
    },
    skillsPerLevel: Number(sys.skillsPerLevel ?? 2),
    isCaster: Boolean(casting.type && casting.type !== "none") || Boolean(casting.ability),
    levels: 1,
    forceKey: null
  };
}

// ─── UNLOCKED WORLD ACTOR COMPENDIUM MANAGEMENT ─────────────────────────────

export function getUnlockedActorCompendiums() {
  return Array.from(game.packs.values())
    .filter(p => p.documentName === "Actor" && !p.locked)
    .sort((a, b) => {
      const aWorld = a.metadata?.packageType === "world" ? 0 : 1;
      const bWorld = b.metadata?.packageType === "world" ? 0 : 1;
      if (aWorld !== bWorld) return aWorld - bWorld;
      return String(a.metadata?.label || a.collection).localeCompare(String(b.metadata?.label || b.collection));
    });
}

export async function ensureUnlockedActorCompendium({
  name = DEFAULT_BESTIARY_PACK_NAME,
  label = DEFAULT_BESTIARY_PACK_LABEL
} = {}) {
  if (!game.user.isGM) throw new Error("Only the Gamemaster can create or manage bestiary compendiums.");
  const slug = String(name || DEFAULT_BESTIARY_PACK_NAME)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "") || DEFAULT_BESTIARY_PACK_NAME;
  const fullCol = `world.${slug}`;
  let pack = game.packs.get(fullCol);
  if (!pack) {
    const CompendiumCls = foundry.documents?.collections?.CompendiumCollection || globalThis.CompendiumCollection;
    pack = await CompendiumCls.createCompendium({
      type: "Actor",
      name: slug,
      label: label || DEFAULT_BESTIARY_PACK_LABEL
    });
  }
  if (pack && pack.locked) {
    try { await pack.configure({ locked: false }); } catch (e) {}
  }
  return pack;
}

// ─── MIGRATION-FREE PF1E V12.1 ACTOR EXPORTER (CREATE OR UPDATE IN PLACE) ───

async function _buildCleanPf1eActorPayload(draft, partyBench = null) {
  const ev = evaluateMonsterDraft(draft);
  const isD200 = ev.isD200;
  const scale = ev.scale;
  const finalCr = draft.manualCrOverride !== "" && draft.manualCrOverride !== null && draft.manualCrOverride !== undefined
    ? Number(draft.manualCrOverride)
    : ev.computedCrRow.cr;

  // Format exact granular formula for PF1e Changes (`[sc]` tells main.mjs it is already in exact D200 scale!)
  const exactFormula = (nativeVal) => {
    const n = Math.round(Number(nativeVal || 0));
    return isD200 ? `${n}[sc]` : `${n}`;
  };

  // Biography & Ecology HTML
  const tplNames = ev.selectedTemplates.map(t => t.name).join(", ");
  const classNames = (draft.classLevels || []).filter(c => c.levels > 0).map(c => `${c.name} ${c.levels}`).join(" / ");
  const bioParts = [];
  if (draft.lore?.description?.trim()) {
    bioParts.push(`<p>${escHtml(draft.lore.description.trim()).replace(/\n/g, "<br/>")}</p>`);
  }
  if (draft.lore?.tactics?.trim()) {
    bioParts.push(`<h3>Tactics</h3><p>${escHtml(draft.lore.tactics.trim()).replace(/\n/g, "<br/>")}</p>`);
  }
  const ecoRows = [
    draft.lore?.environment ? `<strong>Environment:</strong> ${escHtml(draft.lore.environment)}` : "",
    draft.lore?.organization ? `<strong>Organization:</strong> ${escHtml(draft.lore.organization)}` : "",
    draft.lore?.treasure ? `<strong>Treasure:</strong> ${escHtml(draft.lore.treasure)}` : ""
  ].filter(Boolean);
  if (ecoRows.length) {
    bioParts.push(`<h3>Ecology</h3><p>${ecoRows.join("<br/>")}</p>`);
  }

  // GM Notes: full itemized CR Breakdown + Party Benchmark Audit (hidden from players!)
  const auditLines = ev.crContributors.map(c => `<li><strong>${escHtml(c.label)}:</strong> ${escHtml(c.value)} — <em>${escHtml(c.detail)}</em></li>`).join("");
  const warnLines = ev.auditWarnings.map(w => `<li><strong>${escHtml(w.title)}:</strong> ${escHtml(w.text)}</li>`).join("");
  const partyLine = partyBench
    ? `<p><strong>Party Benchmark:</strong> ${escHtml(partyBench.rating)} vs. ${partyBench.partySize} PCs (Avg Lvl ${partyBench.avgLevel}, Eff APL ${partyBench.effectiveApl}) · Monster Hit ${partyBench.monsterHitPartyPct}% · Party Hit ${partyBench.partyAvgHitMonsterPct}% · Survives ~${partyBench.survivalRounds} rds</p>`
    : "";
  const gmNotesHtml = [
    draft.lore?.gmNotes?.trim() ? `<p>${escHtml(draft.lore.gmNotes.trim()).replace(/\n/g, "<br/>")}</p><hr/>` : "",
    `<h3>GM CR Audit — Final CR ${formatCrLabel(finalCr)} (${ev.computedCrRow.xp.toLocaleString()} XP)</h3>`,
    `<p><strong>Type:</strong> ${ev.typeDef.label}${draft.subtypes?.length ? ` (${draft.subtypes.join(", ")})` : ""} · <strong>Size:</strong> ${ev.sizeDef.label} · <strong>HD:</strong> ${ev.totalHd}${tplNames ? ` · <strong>Templates:</strong> ${escHtml(tplNames)}` : ""}${classNames ? ` · <strong>Classes:</strong> ${escHtml(classNames)}` : ""}</p>`,
    `<ul>${auditLines}</ul>`,
    partyLine,
    warnLines ? `<h4>Balance Notes</h4><ul>${warnLines}</ul>` : ""
  ].filter(Boolean).join("\n");

  // Base abilities: subtract compendium specialRace fixed mods & equipped magic gear ability enhancements
  // because those embedded items will apply their PF1e `changes` on top!
  const abilitiesData = {};
  for (const k of ["str", "dex", "con", "int", "wis", "cha"]) {
    if (ev.abilitiesNative[k] === null) {
      abilitiesData[k] = { value: null };
    } else {
      let valNat = ev.abilitiesNative[k];
      if (draft.specialRace && !draft.specialRace.isCustom && draft.specialRace.mods?.[k]) {
        valNat = Math.max(1, valNat - Number(draft.specialRace.mods[k]) * scale);
      }
      if (draft.specialRace && !draft.specialRace.isCustom && draft.specialRace.hasFlexPlus2 && draft.specialRace.flexAbility === k) {
        valNat = Math.max(1, valNat - 2 * scale);
      }
      if (ev.gearEval.abEnh1x[k]) {
        valNat = Math.max(1, valNat - ev.gearEval.abEnh1x[k] * scale);
      }
      abilitiesData[k] = { value: Math.round(valNat) };
    }
  }

  // Speeds & Senses
  const speeds = {
    land: { base: Number(draft.speeds?.land ?? 30) },
    fly: { base: Number(draft.speeds?.fly ?? 0), maneuverability: draft.speeds?.flyManeuverability || "average" },
    swim: { base: Number(draft.speeds?.swim ?? 0) },
    climb: { base: Number(draft.speeds?.climb ?? 0) },
    burrow: { base: Number(draft.speeds?.burrow ?? 0) }
  };
  for (const ab of ev.selectedAbilities) {
    if (ab.speedKey && speeds[ab.speedKey] && !speeds[ab.speedKey].base) {
      speeds[ab.speedKey].base = ab.speedVal;
    }
  }

  let dvVal = Number(draft.senses?.darkvision ?? (ev.typeDef.darkvision || 0));
  let bsVal = Number(draft.senses?.blindsight ?? (ev.typeDef.blindsight || 0));
  let bseVal = Number(draft.senses?.blindsense ?? 0);
  let tsVal = Number(draft.senses?.tremorsense ?? 0);
  for (const ab of ev.selectedAbilities) {
    if (ab.senseKey === "blindsight") bsVal = Math.max(bsVal, ab.senseVal);
    if (ab.senseKey === "blindsense") bseVal = Math.max(bseVal, ab.senseVal);
    if (ab.senseKey === "tremorsense") tsVal = Math.max(tsVal, ab.senseVal);
  }
  const customSenses = [];
  if (ev.selectedAbilities.some(a => a.id === "lifesense_60")) customSenses.push("lifesense 60 ft.");
  if (ev.selectedAbilities.some(a => a.id === "dsp_thoughtsense")) customSenses.push("thoughtsense 60 ft.");
  if (ev.selectedAbilities.some(a => a.id === "telepathy_100")) customSenses.push("telepathy 100 ft.");
  if (draft.senses?.custom) customSenses.push(draft.senses.custom);

  // Embedded Items (strict PF1e v12 schema — Array actions, Array changes, zero legacy fields!)
  const embeddedItems = [];
  const itemFlags = isD200 ? {} : { [MODULE_ID]: { disable10x: true } };

  // 1. Racial HD Class Item
  if (ev.racialHd > 0) {
    const avgDie = (ev.typeDef.hd + 1) / 2;
    const baseRacialHpNat = Math.max(ev.racialHd * scale, Math.floor(ev.racialHd * avgDie * scale) + (ev.typeDef.constructBonusHp ? (ev.sizeDef.constructHp || 0) * scale : 0));
    embeddedItems.push({
      name: `${ev.typeDef.label} Racial HD`,
      type: "class",
      img: "icons/creatures/abilities/paw-print-tan.webp",
      system: {
        subType: "racial",
        level: ev.racialHd,
        hd: ev.typeDef.hd,
        hp: baseRacialHpNat,
        bab: ev.typeDef.bab,
        skillsPerLevel: ev.typeDef.skillsPerHd,
        savingThrows: {
          fort: { value: ev.typeDef.goodSaves.fort ? "high" : "low" },
          ref: { value: ev.typeDef.goodSaves.ref ? "high" : "low" },
          will: { value: ev.typeDef.goodSaves.will ? "high" : "low" }
        },
        description: { value: `<p>${ev.typeDef.traits}</p>` }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }

  // 2. Special Race Item
  if (draft.specialRace) {
    if (!draft.specialRace.isCustom && draft.specialRace.pack && draft.specialRace.id) {
      try {
        const rPack = game.packs.get(draft.specialRace.pack);
        const rDoc = rPack ? await rPack.getDocument(draft.specialRace.id) : null;
        if (rDoc) {
          const obj = rDoc.toObject();
          delete obj._id;
          if (draft.specialRace.hasFlexPlus2 && draft.specialRace.flexAbility) {
            obj.system = obj.system || {};
            const chList = getChangesList(obj.system.changes);
            const hasTgt = chList.some(c => String(c?.target || c?.subTarget || "").toLowerCase() === draft.specialRace.flexAbility);
            if (!hasTgt) {
              const flexCh = { _id: foundry.utils.randomID(8), formula: "2", target: draft.specialRace.flexAbility, type: "racial" };
              obj.system.changes = [...chList, flexCh];
            }
          }
          if (!isD200) obj.flags = { ...(obj.flags || {}), [MODULE_ID]: { disable10x: true } };
          embeddedItems.push(obj);
        }
      } catch (e) {}
    } else {
      embeddedItems.push({
        name: draft.specialRace.name || "Special Heritage",
        type: "race",
        img: draft.specialRace.img || "icons/svg/mystery-man.svg",
        system: {
          size: ev.sizeDef.id,
          description: { value: `<p>Special Monster Race (${draft.specialRace.rp || 10} RP).</p>` }
        },
        flags: foundry.utils.deepClone(itemFlags)
      });
    }
  }

  // 3. Class Levels
  let firstClassMaxApplied = false;
  for (const ce of (draft.classLevels || [])) {
    const lvls = Math.max(0, Number(ce.levels || 0));
    if (lvls <= 0) continue;
    const chd = Number(ce.hd || 8);
    const clsHpNat = (ev.replacesRacialHd && !firstClassMaxApplied)
      ? (firstClassMaxApplied = true, (chd * scale) + Math.floor((lvls - 1) * ((chd + 1) / 2) * scale))
      : Math.floor(lvls * ((chd + 1) / 2) * scale);

    if (ce.pack && ce.id && !ce.isCustom) {
      try {
        const cPack = game.packs.get(ce.pack);
        const cDoc = cPack ? await cPack.getDocument(ce.id) : null;
        if (cDoc) {
          const obj = cDoc.toObject();
          delete obj._id;
          obj.system = obj.system || {};
          obj.system.level = lvls;
          obj.system.hp = clsHpNat;
          if (!isD200) obj.flags = { ...(obj.flags || {}), [MODULE_ID]: { disable10x: true } };
          embeddedItems.push(obj);
          continue;
        }
      } catch (e) {}
    }

    embeddedItems.push({
      name: ce.name || "Monster Class",
      type: "class",
      img: ce.img || "icons/svg/sword.svg",
      system: {
        subType: isNpcClassName(ce.name) ? "npc" : "base",
        level: lvls,
        hd: chd,
        hp: clsHpNat,
        bab: ce.bab || "med",
        skillsPerLevel: Number(ce.skillsPerLevel ?? 2),
        savingThrows: {
          fort: { value: ce.goodSaves?.fort ? "high" : "low" },
          ref: { value: ce.goodSaves?.ref ? "high" : "low" },
          will: { value: ce.goodSaves?.will ? "high" : "low" }
        }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }

  // 4. Equipped Humanoid / Monster Gear (Real PF1e v12 Lootable Weapons, Armor, Shields & Magic Equipment!)
  for (const g of (draft.gear || [])) {
    if (!g) continue;
    const equipped = g.equipped !== false;
    const priceGp = computeGearItemPriceGp(g);
    const enh = Math.max(0, Number(g.enh || 0));

    // If pulled from a PF1e compendium directly, clone the real document and apply enhancements!
    if (g.pack && g.docId) {
      try {
        const gPack = game.packs.get(g.pack);
        const gDoc = gPack ? await gPack.getDocument(g.docId) : null;
        if (gDoc) {
          const obj = gDoc.toObject();
          delete obj._id;
          obj.system = obj.system || {};
          obj.system.equipped = equipped;
          if (enh > 0) {
            obj.name = `+${enh} ${obj.name.replace(/^\+\d+\s+/, "")}`;
            obj.system.enh = enh;
            if (obj.system.armor) obj.system.armor.enh = enh;
          }
          if (!isD200) obj.flags = { ...(obj.flags || {}), [MODULE_ID]: { disable10x: true } };
          embeddedItems.push(obj);
          continue;
        }
      } catch (e) {}
    }

    if (g.kind === "weapon") {
      const actId = foundry.utils.randomID(16);
      const qNames = (g.qualities || []).map(qid => WEAPON_ENCHANT_QUALITIES.find(x => x.id === qid)?.name).filter(Boolean);
      const displayName = `${enh > 0 ? `+${enh} ` : ""}${qNames.length ? `${qNames.join(" ")} ` : ""}${g.name}`;
      const dmgParts = [{ formula: g.die || "1d8", types: ["slashing"] }];
      for (const qid of (g.qualities || [])) {
        const q = WEAPON_ENCHANT_QUALITIES.find(x => x.id === qid);
        if (q?.bonusDice) dmgParts.push({ formula: q.bonusDice, types: [q.dmgType || "untyped"] });
      }
      embeddedItems.push({
        name: displayName,
        type: "weapon",
        img: g.img || "icons/weapons/swords/sword-broad-steel-grey.webp",
        system: {
          equipped,
          proficient: true,
          enh: enh || null,
          price: { base: priceGp, unit: "gp" },
          identified: true,
          actions: [{
            _id: actId,
            name: "Attack",
            img: g.img || "icons/weapons/swords/sword-broad-steel-grey.webp",
            activation: { type: "attack", cost: 1 },
            actionType: g.isRanged ? "rwak" : "mwak",
            damage: { parts: dmgParts },
            ability: {
              attack: g.isRanged ? "dex" : "str",
              damage: g.isRanged ? (g.strMult ? "str" : "") : "str",
              damageMult: g.strMult ?? (g.isRanged ? 0 : 1),
              critRange: (g.qualities || []).includes("keen") ? 17 : 20,
              critMult: 2
            }
          }]
        },
        flags: foundry.utils.deepClone(itemFlags)
      });
    } else if (g.kind === "armor" || g.kind === "shield") {
      const displayName = `${enh > 0 ? `+${enh} ` : ""}${g.name}`;
      embeddedItems.push({
        name: displayName,
        type: "equipment",
        img: g.img || "icons/equipment/chest/breastplate-layered-steel.webp",
        system: {
          subType: g.kind === "shield" ? "shield" : "armor",
          equipped,
          proficient: true,
          price: { base: priceGp, unit: "gp" },
          identified: true,
          armor: {
            value: Number(g.acBase || 2),
            enh: enh,
            dex: g.maxDex ?? null,
            acp: Number(g.acp || 0)
          }
        },
        flags: foundry.utils.deepClone(itemFlags)
      });
    } else if (g.kind === "magic") {
      const t = Math.max(1, Number(g.tier || 1));
      const changes = [];
      let labelSuffix = ` +${t}`;
      if (g.bonusType === "saveRes") changes.push({ _id: foundry.utils.randomID(8), formula: exactFormula(t * scale), target: "allSavingThrows", type: "resist" });
      else if (g.bonusType === "deflect") changes.push({ _id: foundry.utils.randomID(8), formula: exactFormula(t * scale), target: "ac", type: "deflection" });
      else if (g.bonusType === "natAc") changes.push({ _id: foundry.utils.randomID(8), formula: exactFormula(t * scale), target: "nac", type: "enh" });
      else if (g.bonusType === "armorAc") changes.push({ _id: foundry.utils.randomID(8), formula: exactFormula(t * scale), target: "aac", type: "armor" });
      else if (String(g.bonusType || "").startsWith("ab_")) {
        const abKey = g.bonusType.slice(3);
        changes.push({ _id: foundry.utils.randomID(8), formula: exactFormula(t * scale), target: abKey, type: "enh" });
      } else {
        labelSuffix = "";
      }
      embeddedItems.push({
        name: `${g.name}${labelSuffix}`,
        type: "equipment",
        img: g.img || "icons/equipment/finger/ring-band-engraved-gold.webp",
        system: {
          subType: "wondrous",
          slot: g.slot || "slotless",
          equipped,
          price: { base: priceGp, unit: "gp" },
          identified: true,
          changes
        },
        flags: foundry.utils.deepClone(itemFlags)
      });
    } else if (g.kind === "consumable") {
      embeddedItems.push({
        name: g.name,
        type: "consumable",
        img: g.img || "icons/consumables/potions/potion-bottle-corked-red.webp",
        system: {
          subType: "potion",
          quantity: Math.max(1, Number(g.qty || 1)),
          price: { base: Number(g.priceOverride || 300), unit: "gp" },
          identified: true
        },
        flags: foundry.utils.deepClone(itemFlags)
      });
    }
  }

  // 5. Natural & Custom Attacks (Strict PF1e v12 Array `actions` — NO soft migration warning!)
  for (const atk of ev.resolvedAttacks.filter(a => !a.fromGear)) {
    const count = Math.max(1, Number(atk.count || 1));
    const actId = foundry.utils.randomID(16);
    const extraAtkNat = Math.round(Number(atk.extraAtk || 0)) + (Number(atk.enh || 0) * scale);
    const extraDmgNat = Math.round(Number(atk.extraDmg || 0)) + (Number(atk.enh || 0) * scale);
    const dmgParts = [
      {
        formula: `${atk.dieFormula}${extraDmgNat !== 0 ? (extraDmgNat > 0 ? ` + ${exactFormula(extraDmgNat)}` : ` - ${exactFormula(Math.abs(extraDmgNat))}`) : ""}`,
        types: [String(atk.dmgType || "bludgeoning").toLowerCase()]
      }
    ];
    if (atk.bonusDice?.trim()) {
      dmgParts.push({ formula: atk.bonusDice.trim(), types: ["untyped"] });
    }
    const extraAttacks = count > 1
      ? { type: "custom", manual: Array.from({ length: count - 1 }, (_, i) => ({ formula: "0", name: `${atk.name} #${i + 2}` })) }
      : { type: "" };

    embeddedItems.push({
      name: count > 1 ? `${atk.name} (×${count})` : atk.name,
      type: "attack",
      img: atk.img || "icons/creatures/abilities/fang-tooth-blood-red.webp",
      system: {
        subType: atk.isWeapon ? "weapon" : "natural",
        primaryAttack: atk.primary !== false,
        proficient: true,
        enh: Number(atk.enh || 0) || null,
        description: { value: atk.notes ? `<p>${escHtml(atk.notes)}</p>` : "" },
        actions: [{
          _id: actId,
          name: atk.name,
          img: atk.img || "icons/creatures/abilities/fang-tooth-blood-red.webp",
          activation: { type: "attack", cost: 1 },
          actionType: atk.isRanged ? "rwak" : "mwak",
          touch: Boolean(atk.isTouch),
          attackBonus: extraAtkNat ? exactFormula(extraAtkNat) : "",
          extraAttacks,
          damage: { parts: dmgParts },
          ability: {
            attack: (atk.isRanged || atk.isTouch) ? "dex" : "str",
            damage: (atk.isRanged || atk.isTouch) ? "" : "str",
            damageMult: atk.isRanged || atk.isTouch ? 0 : (atk.primary === false ? 0.5 : (ev.resolvedAttacks.length === 1 && count === 1 ? 1.5 : 1)),
            critRange: 20,
            critMult: 2
          }
        }]
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }

  // 6. Native PF1e v12 Natural Armor & Granular Defensive Adjustments (`nac`, `aac`, `sac`, `ac`, saves, HP)
  // Only add manual armor/shield/deflection/natAc above what equipped magic items already grant so nothing double-counts!
  const defChanges = [];
  const manualNatAcNat = Math.round(ev.natAcNative - (ev.gearEval.natAc1x * scale));
  const manualArmorNat = Math.max(0, Math.round(Number(draft.armorAc || 0) - (ev.gearEval.armorAc1x * scale)));
  const manualShieldNat = Math.max(0, Math.round(Number(draft.shieldAc || 0) - (ev.gearEval.shieldAc1x * scale)));
  const manualDeflectNat = Math.max(0, Math.round(Number(draft.deflectionAc || 0) - (ev.gearEval.deflectAc1x * scale)));
  const manualDodgeNat = Math.round(Number(draft.dodgeAc || 0));

  if (manualNatAcNat !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: exactFormula(manualNatAcNat), target: "nac", type: "untyped" });
  if (manualArmorNat !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: exactFormula(manualArmorNat), target: "aac", type: "armor" });
  if (manualShieldNat !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: exactFormula(manualShieldNat), target: "sac", type: "shield" });
  if (manualDeflectNat !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: exactFormula(manualDeflectNat), target: "ac", type: "deflection" });
  if (manualDodgeNat !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: exactFormula(manualDodgeNat), target: "ac", type: "dodge" });
  if (Number(draft.saveBonus?.fort || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: exactFormula(draft.saveBonus.fort), target: "fort", type: "untyped" });
  if (Number(draft.saveBonus?.ref || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: exactFormula(draft.saveBonus.ref), target: "ref", type: "untyped" });
  if (Number(draft.saveBonus?.will || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: exactFormula(draft.saveBonus.will), target: "will", type: "untyped" });
  if (Number(draft.bonusHp || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: exactFormula(draft.bonusHp), target: "mhp", type: "untyped" });

  if (defChanges.length > 0) {
    embeddedItems.push({
      name: "Natural Armor & Monster Defenses",
      type: "feat",
      img: "icons/equipment/shield/heater-steel-worn.webp",
      system: {
        subType: "racial",
        abilityType: "ex",
        changes: defChanges,
        description: { value: "<p>Inherent granular natural armor, defensive bonuses, save bonuses, and bonus hit points configured in Monster Creator.</p>" }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }

  // 7. Special Abilities, Boss Upgrades & Templates
  for (const ab of ev.selectedAbilities) {
    const dcNote = ab.saveDcAbility ? `<p><strong>Save DC:</strong> ${ev.scaled.primaryDc} (${ab.saveDcAbility.toUpperCase()}-based)</p>` : "";
    const abChanges = ab.acBonus
      ? [{ _id: foundry.utils.randomID(8), formula: exactFormula(ab.acBonus * scale), target: "ac", type: "untyped" }]
      : [];
    embeddedItems.push({
      name: `${ab.name} (${String(ab.abilityType || "ex").toUpperCase()})`,
      type: "feat",
      img: ab.is3pp ? "icons/magic/symbols/runes-star-magenta.webp" : "icons/magic/symbols/runes-star-blue.webp",
      system: {
        subType: "racial",
        abilityType: ab.abilityType || "ex",
        changes: abChanges,
        description: {
          value: `<p><strong>Source:</strong> ${escHtml(ab.source)} · <strong>CR Value:</strong> ${ab.crCost >= 0 ? "+" : ""}${ab.crCost}</p>${dcNote}<p>${escHtml(ab.description)}</p>`
        }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }
  for (const cab of (draft.customAbilities || [])) {
    if (!cab.name?.trim()) continue;
    embeddedItems.push({
      name: `${cab.name.trim()} (${String(cab.abilityType || "ex").toUpperCase()})`,
      type: "feat",
      img: "icons/magic/symbols/runes-star-orange.webp",
      system: {
        subType: "misc",
        abilityType: cab.abilityType || "ex",
        description: { value: `<p><strong>Custom Monster Ability</strong> (${Number(cab.crCost || 0) >= 0 ? "+" : ""}${cab.crCost || 0} CR)</p><p>${escHtml(cab.description || "")}</p>` }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }
  for (const bu of ev.selectedBossUpgrades) {
    embeddedItems.push({
      name: `Boss Action: ${bu.name}`,
      type: "feat",
      img: "icons/magic/control/energy-stream-link-orange.webp",
      system: {
        subType: "misc",
        abilityType: "ex",
        description: { value: `<p><strong>Boss / Solo Action Economy Upgrade (+${bu.crCost} CR)</strong></p><p>${escHtml(bu.summary)}</p>` }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }
  for (const tpl of ev.selectedTemplates) {
    embeddedItems.push({
      name: `Template: ${tpl.name}`,
      type: "feat",
      img: "icons/magic/control/buff-flight-wings-runes-purple.webp",
      system: {
        subType: "template",
        description: { value: `<p><strong>Source:</strong> ${escHtml(tpl.source)} · <strong>CR Modifier:</strong> ${tpl.crMod >= 0 ? "+" : ""}${tpl.crMod}</p><p>${escHtml(tpl.summary)}</p>` }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }

  // 8. Compendium Feats & Spells
  for (const ft of (draft.feats || [])) {
    if (ft.pack && ft.id) {
      try {
        const fPack = game.packs.get(ft.pack);
        const fDoc = fPack ? await fPack.getDocument(ft.id) : null;
        if (fDoc) {
          const obj = fDoc.toObject();
          delete obj._id;
          if (!isD200) obj.flags = { ...(obj.flags || {}), [MODULE_ID]: { disable10x: true } };
          embeddedItems.push(obj);
        }
      } catch (e) {}
    }
  }
  if (draft.spellcasting?.enabled) {
    for (const sp of (draft.spellcasting.spells || [])) {
      if (sp.pack && sp.id) {
        try {
          const sPack = game.packs.get(sp.pack);
          const sDoc = sPack ? await sPack.getDocument(sp.id) : null;
          if (sDoc) {
            const obj = sDoc.toObject();
            delete obj._id;
            obj.system = obj.system || {};
            obj.system.spellbook = "primary";
            if (!isD200) obj.flags = { ...(obj.flags || {}), [MODULE_ID]: { disable10x: true } };
            embeddedItems.push(obj);
          }
        } catch (e) {}
      }
    }
  }

  const drStr = ev.drNative > 0 ? `${Math.round(ev.drNative)}/${draft.drBypass?.trim() || "magic"}` : "";

  const actorData = {
    name: draft.name?.trim() || "Custom Monster",
    type: "npc",
    img: draft.portrait || "icons/svg/mystery-man.svg",
    prototypeToken: {
      name: draft.name?.trim() || "Custom Monster",
      actorLink: Boolean(draft.actorLink),
      disposition: Number(draft.tokenDisposition ?? -1),
      displayName: Number(draft.tokenDisplayName ?? 20),
      displayBars: Number(draft.tokenDisplayBars ?? 20),
      bar1: { attribute: "attributes.hp" },
      width: ev.sizeDef.tokenDim,
      height: ev.sizeDef.tokenDim,
      texture: {
        src: draft.tokenImg || draft.portrait || "icons/svg/mystery-man.svg",
        scaleX: Number(draft.tokenScale || 1),
        scaleY: Number(draft.tokenScale || 1)
      },
      sight: {
        enabled: true,
        range: dvVal > 0 ? dvVal : 0,
        visionMode: dvVal > 0 ? "darkvision" : "basic"
      },
      light: {
        dim: Math.max(0, Number(draft.tokenLightDim || 0)),
        bright: Math.max(0, Number(draft.tokenLightBright || 0)),
        color: draft.tokenLightColor || "#ffbb55"
      }
    },
    system: {
      abilities: abilitiesData,
      attributes: {
        speed: speeds,
        sr: { formula: ev.srValue > 0 ? String(ev.srValue) : "" },
        ...(draft.spellcasting?.enabled ? {
          spells: {
            spellbooks: {
              primary: {
                name: draft.spellcasting.bookName || "Monster Spellcasting",
                inUse: true,
                ability: draft.spellcasting.ability || "cha",
                cl: { formula: String(Number(draft.spellcasting.cl || ev.totalHd)) }
              }
            }
          }
        } : {})
      },
      details: {
        cr: { base: finalCr },
        alignment: draft.alignment || "n",
        biography: { value: bioParts.join("\n") },
        notes: { value: gmNotesHtml }
      },
      traits: {
        size: ev.sizeDef.id,
        senses: {
          dv: { value: dvVal },
          ll: { enabled: Boolean(draft.senses?.lowLight || ev.typeDef.lowLight) },
          bs: { value: bsVal },
          bse: { value: bseVal },
          ts: { value: tsVal },
          tr: { value: ev.selectedAbilities.some(a => a.id === "true_seeing") ? 120 : 0 },
          si: ev.selectedAbilities.some(a => a.id === "see_in_darkness"),
          sc: { value: ev.selectedAbilities.some(a => a.id === "scent") ? 30 : 0 },
          custom: customSenses.join("; ")
        },
        dr: { value: [], custom: drStr },
        di: { value: [], custom: draft.immunities || "" },
        dv: { value: [], custom: draft.vulnerabilities || "" },
        eres: { value: [], custom: draft.resistances || "" },
        fastHealing: ev.fastHealNative > 0 ? String(Math.round(ev.fastHealNative)) : "",
        regen: ev.regenNative > 0 ? `${Math.round(ev.regenNative)} (${draft.regenBypass || "fire or acid"})` : "",
        languages: { value: [], custom: draft.languages || "" }
      }
    },
    items: embeddedItems,
    flags: {
      [MODULE_ID]: {
        createdViaMonsterCreator: true,
        rulesetMode: isD200 ? "d200" : "pf1e",
        disable10x: !isD200,
        monsterRarity: draft.rarity || "standard",
        monsterCreatorDraft: foundry.utils.deepClone(draft),
        crBreakdown: {
          finalCr,
          defensiveCr: ev.defensiveCr,
          offensiveCr: ev.offensiveCr,
          netAbilityCr: ev.netAbilityCr,
          gearCrBonus: ev.gearEval.gearCrBonus,
          totalGearGp: ev.gearEval.totalGp
        }
      }
    }
  };

  return { actorData, ev, finalCr };
}

async function _applySkillsAndCleanMigrate(actor, draft) {
  if (!actor) return;
  // Apply exact granular skill ranks cleanly without passing legacy system.skills on create
  const skillRanks = draft.skillRanks || {};
  const embeddedSkills = actor.itemTypes?.skill || [];
  const itemUpdates = [];
  const sysUpdates = {};

  for (const [skId, rawVal] of Object.entries(skillRanks)) {
    const r = Math.max(0, Math.round(Number(rawVal || 0)));
    if (r <= 0) continue;
    const matchItem = embeddedSkills.find(s =>
      String(s.system?.identifier || "").toLowerCase() === skId.toLowerCase()
      || String(s.system?.fullIdentifier || "").toLowerCase() === skId.toLowerCase()
    );
    if (matchItem) itemUpdates.push({ _id: matchItem.id, "system.rank": r });
    else if (actor.system?.skills?.[skId]) sysUpdates[`system.skills.${skId}.rank`] = r;
  }

  if (itemUpdates.length) {
    try { await actor.updateEmbeddedDocuments("Item", itemUpdates); } catch (e) {}
  }
  if (Object.keys(sysUpdates).length) {
    try { await actor.update(sysUpdates); } catch (e) {}
  }

  // Commit any PF1e v12 soft migration automatically so the sheet NEVER shows "Need Migration!"
  try {
    if (typeof pf1?.migrations?.migrateActor === "function") {
      await pf1.migrations.migrateActor(actor);
    } else if (typeof pf1?.migrations?.migrateActorData === "function" && actor.needsMigration) {
      const migData = pf1.migrations.migrateActorData(actor.toObject());
      if (migData && Object.keys(migData).length) await actor.update(migData);
    }
  } catch (e) {
    // Non-fatal: ignore if PF1e doesn't expose or need migration
  }
}

/**
 * Live-pushes prototypeToken visual & tactical properties onto all matching active canvas tokens
 * (plus any specifically opened unlinked TokenDocument) so GM edits take effect on the map immediately.
 */
export async function syncLiveCanvasTokensForMonster(actor, protoToken, specificTokenDoc = null) {
  if (!protoToken || !game.user?.isGM) return 0;
  const targets = new Map();
  if (specificTokenDoc && typeof specificTokenDoc.update === "function") {
    targets.set(specificTokenDoc.uuid || specificTokenDoc.id, specificTokenDoc);
  }
  const actorId = actor?.isToken ? actor.token?.actorId : actor?.id;
  if (actorId && canvas?.scene?.tokens) {
    for (const td of canvas.scene.tokens) {
      if (td.actorId === actorId) {
        targets.set(td.uuid || td.id, td);
      }
    }
  }
  // Also check all loaded scenes if the actor has linked tokens elsewhere
  if (actorId && game.scenes) {
    for (const sc of game.scenes) {
      if (sc.id === canvas?.scene?.id) continue;
      for (const td of (sc.tokens || [])) {
        if (td.actorId === actorId && td.actorLink) {
          targets.set(td.uuid || td.id, td);
        }
      }
    }
  }
  const tokenUpdatePayload = {
    name: protoToken.name,
    disposition: protoToken.disposition,
    displayName: protoToken.displayName ?? 20,
    displayBars: protoToken.displayBars ?? 20,
    width: protoToken.width,
    height: protoToken.height,
    "texture.src": protoToken.texture?.src,
    "texture.scaleX": protoToken.texture?.scaleX ?? 1,
    "texture.scaleY": protoToken.texture?.scaleY ?? 1,
    "sight.enabled": protoToken.sight?.enabled ?? true,
    "sight.range": protoToken.sight?.range ?? 0,
    "sight.visionMode": protoToken.sight?.visionMode ?? "basic",
    "light.dim": protoToken.light?.dim ?? 0,
    "light.bright": protoToken.light?.bright ?? 0,
    "light.color": protoToken.light?.color || "#ffbb55"
  };

  let updatedCount = 0;
  for (const td of targets.values()) {
    try {
      await td.update(tokenUpdatePayload);
      updatedCount++;
    } catch (e) {
      console.warn(`[${MODULE_ID}] Failed syncing live token ${td.name}:`, e);
    }
  }
  return updatedCount;
}

export async function createOrUpdateMonsterFromDraft(draft, {
  targetPackCollection = "__default__",
  alsoAddToWorldActors = false,
  openSheetAfter = true,
  partyBench = null,
  updateExistingActor = null,
  specificTokenDoc = null
} = {}) {
  if (!game.user.isGM) throw new Error("Only the Gamemaster can create or edit monsters.");

  const { actorData, ev, finalCr } = await _buildCleanPf1eActorPayload(draft, partyBench);

  // Update-in-place mode when editing an existing monster or live unlinked token!
  if (updateExistingActor) {
    try {
      if (typeof pf1?.migrations?.migrateActor === "function") await pf1.migrations.migrateActor(updateExistingActor);
    } catch (e) {}
    const existingItemIds = updateExistingActor.items.map(i => i.id);
    if (existingItemIds.length) {
      await updateExistingActor.deleteEmbeddedDocuments("Item", existingItemIds);
    }
    const itemsToCreate = actorData.items || [];
    const updateBody = foundry.utils.deepClone(actorData);
    delete updateBody.items;
    await updateExistingActor.update(updateBody);
    if (itemsToCreate.length) {
      await updateExistingActor.createEmbeddedDocuments("Item", itemsToCreate);
    }
    await _applySkillsAndCleanMigrate(updateExistingActor, draft);
    const liveTokensSynced = await syncLiveCanvasTokensForMonster(updateExistingActor, updateBody.prototypeToken, specificTokenDoc || updateExistingActor.token || null);
    if (openSheetAfter) updateExistingActor.sheet?.render(true);
    return { pack: updateExistingActor.pack ? game.packs.get(updateExistingActor.pack) : null, createdPackActor: updateExistingActor, createdWorldActor: null, finalCr, updated: true, liveTokensSynced };
  }

  // Create-new mode in unlocked World Actor Compendium
  let pack = null;
  if (targetPackCollection === "__default__" || !targetPackCollection) {
    pack = await ensureUnlockedActorCompendium({
      name: DEFAULT_BESTIARY_PACK_NAME,
      label: DEFAULT_BESTIARY_PACK_LABEL
    });
  } else if (targetPackCollection !== "__world_only__") {
    pack = game.packs.get(targetPackCollection);
    if (!pack || pack.documentName !== "Actor") {
      pack = await ensureUnlockedActorCompendium();
    } else if (pack.locked) {
      throw new Error(`Compendium "${pack.metadata?.label || pack.collection}" is locked. Unlock it or choose another compendium.`);
    }
  }

  let createdPackActor = null;
  let createdWorldActor = null;

  if (pack) {
    createdPackActor = await Actor.create(foundry.utils.deepClone(actorData), { pack: pack.collection });
    await _applySkillsAndCleanMigrate(createdPackActor, draft);
  }
  if (alsoAddToWorldActors || !pack) {
    createdWorldActor = await Actor.create(foundry.utils.deepClone(actorData));
    await _applySkillsAndCleanMigrate(createdWorldActor, draft);
  }

  const primary = createdPackActor || createdWorldActor;
  if (openSheetAfter && primary) primary.sheet?.render(true);

  return { pack, createdPackActor, createdWorldActor, finalCr, updated: false };
}

// ─── 7-STEP GUIDED GM MONSTER CREATOR APPLICATIONV2 ─────────────────────────

export class MonsterCreatorApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.editActor = options.editActor || null;
    this.editTokenDoc = options.editTokenDoc || options.editActor?.token || null;
    this.step = 1;
    this.abilityCatFilter = "all";
    this.abilitySourceFilter = "all";
    this.abilitySearch = "";
    this.classSearch = "";
    this.raceSearch = "";
    this.featSearch = "";
    this.spellSearch = "";
    this.gearCompSearch = "";
    this.gearTab = "presets"; // "presets" | "compendium"
    this.seedCrChoice = 5;

    this.targetPackCollection = this.editActor?.pack || "__default__";
    this.alsoAddToWorldActors = false;
    this.openSheetAfter = true;

    // Party Benchmarker config (defaults to all world PC characters!)
    const worldPcs = game.actors ? game.actors.filter(a => a.type === "character") : [];
    this.partyMode = worldPcs.length > 0 ? "actors" : "simulated";
    this.selectedPartyActorIds = worldPcs.map(a => a.id);
    this.simSize = 4;
    this.simApl = 5;
    this.simPower = "standard";

    // Restore from editActor, saved GM draft, or create fresh granular draft
    const editFlagDraft = this.editActor?.getFlag?.(MODULE_ID, "monsterCreatorDraft");
    const savedGmDraft = !this.editActor ? game.user?.getFlag?.(MODULE_ID, "monsterCreatorDraft") : null;
    if (editFlagDraft) {
      this.draft = this._ensureGranularDraft(foundry.utils.deepClone(editFlagDraft));
      if (this.editTokenDoc) this._overlayTokenDocIntoDraft(this.editTokenDoc);
    } else if (this.editActor) {
      this.draft = this._createDefaultDraft();
      this._hydrateDraftFromActor(this.editActor, { keepExactName: true });
      if (this.editTokenDoc) this._overlayTokenDocIntoDraft(this.editTokenDoc);
    } else if (savedGmDraft?.draft) {
      this.draft = this._ensureGranularDraft(foundry.utils.deepClone(savedGmDraft.draft));
      this.step = savedGmDraft.step || 1;
    } else {
      this.draft = this._createDefaultDraft();
    }

    this.compendiumRaces = [];
    this.compendiumClasses = [];
    this.compendiumFeats = [];
    this.compendiumSpells = [];
    this.compendiumGear = [];
    this._packsLoaded = false;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-monster-creator",
    window: {
      title: "🐉 PF1e D200 Master — GM Monster Creator & Party Benchmarker",
      icon: "fas fa-dragon",
      resizable: true
    },
    position: {
      width: Math.min(1500, Math.max(1140, (typeof window !== "undefined" ? window.innerWidth - 40 : 1360))),
      height: Math.min(940, Math.max(720, (typeof window !== "undefined" ? window.innerHeight - 40 : 860)))
    },
    classes: ["aeris-workshop-app", "aeris-creator-app"]
  };

  _ensureGranularDraft(d) {
    if (!d) return this._createDefaultDraft();
    if (!d.granular) {
      // Migrate v2.0 1x-stored draft into exact granular native storage
      const mult = d.isD200 ? 10 : 1;
      for (const k of ["str", "dex", "con", "int", "wis", "cha"]) {
        if (d.abilities?.[k] != null) d.abilities[k] = Number(d.abilities[k]) * mult;
      }
      for (const f of ["naturalAc", "armorAc", "shieldAc", "deflectionAc", "dodgeAc", "bonusHp", "drAmount", "fastHealing", "regeneration"]) {
        if (d[f] != null) d[f] = Number(d[f]) * mult;
      }
      if (d.saveBonus) {
        for (const sk of ["fort", "ref", "will"]) d.saveBonus[sk] = Number(d.saveBonus[sk] || 0) * mult;
      }
      for (const atk of (d.attacks || [])) {
        atk.extraAtk = Number(atk.extraAtk || 0) * mult;
        atk.extraDmg = Number(atk.extraDmg || 0) * mult;
      }
      if (d.skillRanks) {
        for (const skId of Object.keys(d.skillRanks)) d.skillRanks[skId] = Number(d.skillRanks[skId] || 0) * mult;
      }
      d.granular = true;
    }
    d.gear = Array.isArray(d.gear) ? d.gear : [];
    d.bossUpgrades = Array.isArray(d.bossUpgrades) ? d.bossUpgrades : [];
    d.spellcasting = d.spellcasting || { enabled: false, bookName: "Innate Spellcasting", ability: "cha", cl: 5, highestSpellLevel: 3, spells: [] };
    if (d.spellcasting.highestSpellLevel === undefined) d.spellcasting.highestSpellLevel = Math.min(9, Math.ceil((d.spellcasting.cl || 5) / 2));
    if (d.tokenDisplayName === undefined) d.tokenDisplayName = 20;
    if (d.tokenDisplayBars === undefined) d.tokenDisplayBars = 20;
    if (d.tokenLightDim === undefined) d.tokenLightDim = 0;
    if (d.tokenLightBright === undefined) d.tokenLightBright = 0;
    if (!d.tokenLightColor) d.tokenLightColor = "#ffbb55";
    return d;
  }

  _overlayTokenDocIntoDraft(td) {
    if (!td || !this.draft) return;
    if (td.texture?.src) this.draft.tokenImg = td.texture.src;
    if (Number.isFinite(Number(td.texture?.scaleX))) this.draft.tokenScale = Number(td.texture.scaleX);
    if (Number.isFinite(Number(td.disposition))) this.draft.tokenDisposition = Number(td.disposition);
    if (Number.isFinite(Number(td.displayName))) this.draft.tokenDisplayName = Number(td.displayName);
    if (Number.isFinite(Number(td.displayBars))) this.draft.tokenDisplayBars = Number(td.displayBars);
    if (td.light) {
      this.draft.tokenLightDim = Number(td.light.dim || 0);
      this.draft.tokenLightBright = Number(td.light.bright || 0);
      if (td.light.color) this.draft.tokenLightColor = td.light.color;
    }
  }

  _createDefaultDraft() {
    let defaultD200 = true;
    try { defaultD200 = game.settings.get(MODULE_ID, "enable10xGranularity") !== false; } catch (e) {}
    const mult = defaultD200 ? 10 : 1;

    return {
      granular: true,
      name: "New Custom Monster",
      isD200: defaultD200,
      manualCrOverride: "",
      creatureType: "magicalBeast",
      subtypes: [],
      size: "med",
      role: "combat",
      alignment: "n",
      rarity: "standard",
      racialHd: 4,
      isMindless: false,
      specialRace: null,
      portrait: "icons/svg/mystery-man.svg",
      tokenImg: "icons/svg/mystery-man.svg",
      tokenScale: 1.0,
      tokenDisposition: -1,
      tokenDisplayName: 20,
      tokenDisplayBars: 20,
      tokenLightDim: 0,
      tokenLightBright: 0,
      tokenLightColor: "#ffbb55",
      actorLink: false,
      abilities: { str: 16 * mult, dex: 14 * mult, con: 14 * mult, int: 8 * mult, wis: 12 * mult, cha: 10 * mult },
      naturalAc: 3 * mult,
      armorAc: 0,
      shieldAc: 0,
      deflectionAc: 0,
      dodgeAc: 0,
      bonusHp: 0,
      saveBonus: { fort: 0, ref: 0, will: 0 },
      drAmount: 0,
      drBypass: "magic",
      srEnabled: false,
      srOverride: 0,
      fastHealing: 0,
      regeneration: 0,
      regenBypass: "fire or acid",
      immunities: "",
      resistances: "",
      vulnerabilities: "",
      languages: "Common",
      speeds: { land: 30, fly: 0, flyManeuverability: "average", swim: 0, climb: 0, burrow: 0 },
      senses: { darkvision: 60, lowLight: true, blindsight: 0, blindsense: 0, tremorsense: 0, custom: "" },
      hasMultiattack: false,
      attacks: [
        { ...NATURAL_ATTACK_PRESETS[0], id: foundry.utils.randomID(6), enh: 0, extraAtk: 0, extraDmg: 0, bonusDice: "", customDie: "", notes: "" }
      ],
      gear: [],
      abilityIds: [],
      customAbilities: [],
      bossUpgrades: [],
      templates: [],
      classLevels: [],
      replaceRacialHdWithClass: false,
      gearTier: "npc",
      skillRanks: {},
      feats: [],
      spellcasting: { enabled: false, bookName: "Innate Spellcasting", ability: "cha", cl: 5, highestSpellLevel: 3, spells: [] },
      lore: {
        description: "",
        tactics: "",
        environment: "Any",
        organization: "Solitary, pair, or pack (3–6)",
        treasure: "Standard",
        gmNotes: ""
      }
    };
  }

  async _ensurePacksLoaded() {
    if (this._packsLoaded) return;
    const racePacks = CompendiumCache.resolvePacks(["pf1.races"], p => /race/i.test(`${p.collection} ${p.metadata.label}`));
    const classPacks = CompendiumCache.resolvePacks(["pf1.classes"], p => /class/i.test(`${p.collection} ${p.metadata.label}`) && !/abilit/i.test(p.collection));
    const featPacks = CompendiumCache.resolvePacks(["pf1.feats"], p => /feat/i.test(`${p.collection} ${p.metadata.label}`));
    const spellPacks = CompendiumCache.resolvePacks(["pf1.spells"], p => /spell/i.test(`${p.collection} ${p.metadata.label}`));
    const gearPacks = CompendiumCache.resolvePacks(["pf1.weapons-and-ammo", "pf1.armors-and-shields", "pf1.items"]);

    const [races, classes, feats, spells, gear] = await Promise.all([
      CompendiumCache.getFilteredItems("creator:races", racePacks, e => e.type === "race"),
      CompendiumCache.getFilteredItems("creator:classes", classPacks, e => e.type === "class"),
      CompendiumCache.getFilteredItems("creator:feats", featPacks, e => e.type === "feat"),
      CompendiumCache.getFilteredItems("creator:spells", spellPacks, e => e.type === "spell"),
      CompendiumCache.getFilteredItems("monster:gear", gearPacks, e => ["weapon", "equipment", "consumable"].includes(e.type))
    ]);

    this.compendiumRaces = races.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumClasses = classes.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumFeats = feats.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumSpells = spells.sort((a, b) => a.name.localeCompare(b.name));
    this.compendiumGear = gear.sort((a, b) => a.name.localeCompare(b.name));
    this._packsLoaded = true;
  }

  async _saveDraft({ silent = false } = {}) {
    await game.user.setFlag(MODULE_ID, "monsterCreatorDraft", {
      step: this.step,
      savedAt: Date.now(),
      draft: this.draft
    });
    if (!silent) ui.notifications.info("💾 Monster Creator draft saved!");
  }

  _getPartyBenchmark(ev) {
    const allWorldActors = Array.from(game.actors?.values() || []).filter(a => a.type === "character" || a.type === "npc");
    const pickedActors = this.selectedPartyActorIds
      .map(id => game.actors?.get(id))
      .filter(Boolean);
    const bench = benchmarkMonsterAgainstParty(ev, {
      mode: this.partyMode,
      partyActors: pickedActors,
      simSize: this.simSize,
      simApl: this.simApl,
      simPower: this.simPower
    });
    return { bench, allWorldActors, pickedActors };
  }

  async _prepareContext() {
    if (!game.user.isGM) return { forbidden: true };
    await this._ensurePacksLoaded();
    const ev = evaluateMonsterDraft(this.draft);
    const { bench: partyBench, allWorldActors } = this._getPartyBenchmark(ev);
    const unlockedPacks = getUnlockedActorCompendiums();
    return {
      forbidden: false,
      step: this.step,
      draft: this.draft,
      ev,
      partyBench,
      allWorldActors,
      unlockedPacks,
      races: this.compendiumRaces,
      classes: this.compendiumClasses,
      feats: this.compendiumFeats,
      spells: this.compendiumSpells,
      compGear: this.compendiumGear
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";

    if (data.forbidden) {
      wrapper.innerHTML = `<div class="aeris-callout" style="border-left-color:var(--aeris-danger);">Only the Gamemaster can use the Monster Creator.</div>`;
      return wrapper;
    }

    const { step, draft, ev, partyBench, allWorldActors, unlockedPacks, races, classes, feats, spells, compGear } = data;
    const scale = ev.scale;
    const effectiveDisplayCr = draft.manualCrOverride !== "" && draft.manualCrOverride !== null && draft.manualCrOverride !== undefined
      ? formatCrLabel(draft.manualCrOverride)
      : ev.computedCrRow.label;

    const stepsMeta = [
      { num: 1, icon: "🧬", label: "Concept, Chassis & Art" },
      { num: 2, icon: "🛡️", label: `Race, Classes & Templates${(ev.totalClassHd + ev.selectedTemplates.length) ? ` (${ev.totalClassHd}L/${ev.selectedTemplates.length}T)` : ""}` },
      { num: 3, icon: "📊", label: "Granular Stats & Defenses" },
      { num: 4, icon: "🎒", label: `Gear, Magic & Attacks (${draft.gear.length}G/${ev.resolvedAttacks.length}A)` },
      { num: 5, icon: "⚡", label: `Abilities & Boss (${ev.selectedAbilities.length + draft.customAbilities.length + ev.selectedBossUpgrades.length})` },
      { num: 6, icon: "🎯", label: "Skills, Feats & Lore" },
      { num: 7, icon: "⚖️", label: "Party Audit & Export" }
    ];

    let bodyHtml = "";

    // ── STEP 1: CONCEPT, CHASSIS, SPEEDS, ARTWORK & CLONE ──
    if (step === 1) {
      bodyHtml = `
        <div class="aeris-section-title">Step 1: Monster Concept, Chassis &amp; Artwork${this.editActor ? ` <span class="aeris-price-badge">Editing: ${escHtml(this.editActor.name)}</span>` : ""}</div>
        <div style="display:grid; grid-template-columns: 280px 1fr; gap:12px; align-items:start;">
          <div style="display:flex; flex-direction:column; gap:10px;">
            <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
              <div class="aeris-field-label">Portrait &amp; Token Art (Grid: ${ev.sizeDef.tokenDim}×${ev.sizeDef.tokenDim})</div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; text-align:center;">
                <div>
                  <img id="mc-portrait-prev" src="${escHtml(draft.portrait)}" style="width:104px; height:104px; object-fit:cover; border-radius:8px; border:2px solid var(--aeris-accent); background:#0c0f15;" />
                  <button type="button" id="mc-pick-portrait" class="aeris-btn-mini" style="width:100%; margin-top:4px;">Pick Portrait</button>
                </div>
                <div>
                  <img id="mc-token-prev" src="${escHtml(draft.tokenImg)}" style="width:104px; height:104px; object-fit:cover; border-radius:50%; border:2px solid var(--aeris-magic); background:#0c0f15;" />
                  <button type="button" id="mc-pick-token" class="aeris-btn-mini" style="width:100%; margin-top:4px;">Pick Token</button>
                </div>
              </div>
              <div><label class="aeris-field-label">Portrait Path / URL</label><input type="text" id="mc-portrait-url" value="${escHtml(draft.portrait)}" style="width:100%; font-size:0.8em;"></div>
              <div><label class="aeris-field-label">Token Path / URL</label><input type="text" id="mc-token-url" value="${escHtml(draft.tokenImg)}" style="width:100%; font-size:0.8em;"></div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                <div>
                  <label class="aeris-field-label">Disposition</label>
                  <select id="mc-token-disp" style="width:100%;">
                    <option value="-1" ${Number(draft.tokenDisposition) === -1 ? "selected" : ""}>Hostile</option>
                    <option value="0" ${Number(draft.tokenDisposition) === 0 ? "selected" : ""}>Neutral</option>
                    <option value="1" ${Number(draft.tokenDisposition) === 1 ? "selected" : ""}>Friendly</option>
                  </select>
                </div>
                <div><label class="aeris-field-label">Token Scale</label><input type="number" id="mc-token-scale" value="${draft.tokenScale ?? 1}" min="0.5" max="3" step="0.1" style="width:100%;"></div>
              </div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
                <div>
                  <label class="aeris-field-label">Nameplate</label>
                  <select id="mc-token-dname" style="width:100%; font-size:0.8em;">
                    <option value="0" ${Number(draft.tokenDisplayName ?? 20) === 0 ? "selected" : ""}>Never</option>
                    <option value="10" ${Number(draft.tokenDisplayName ?? 20) === 10 ? "selected" : ""}>Control</option>
                    <option value="20" ${Number(draft.tokenDisplayName ?? 20) === 20 ? "selected" : ""}>Owner Hover</option>
                    <option value="30" ${Number(draft.tokenDisplayName ?? 20) === 30 ? "selected" : ""}>Hover</option>
                    <option value="40" ${Number(draft.tokenDisplayName ?? 20) === 40 ? "selected" : ""}>Owner</option>
                    <option value="50" ${Number(draft.tokenDisplayName ?? 20) === 50 ? "selected" : ""}>Always</option>
                  </select>
                </div>
                <div>
                  <label class="aeris-field-label">HP Bar</label>
                  <select id="mc-token-dbars" style="width:100%; font-size:0.8em;">
                    <option value="0" ${Number(draft.tokenDisplayBars ?? 20) === 0 ? "selected" : ""}>Never</option>
                    <option value="10" ${Number(draft.tokenDisplayBars ?? 20) === 10 ? "selected" : ""}>Control</option>
                    <option value="20" ${Number(draft.tokenDisplayBars ?? 20) === 20 ? "selected" : ""}>Owner Hover</option>
                    <option value="30" ${Number(draft.tokenDisplayBars ?? 20) === 30 ? "selected" : ""}>Hover</option>
                    <option value="40" ${Number(draft.tokenDisplayBars ?? 20) === 40 ? "selected" : ""}>Owner</option>
                    <option value="50" ${Number(draft.tokenDisplayBars ?? 20) === 50 ? "selected" : ""}>Always</option>
                  </select>
                </div>
              </div>
              <div style="display:grid; grid-template-columns: 1fr 1fr 44px; gap:6px; align-items:end;">
                <div><label class="aeris-field-label">Dim Light</label><input type="number" id="mc-token-ldim" value="${draft.tokenLightDim ?? 0}" min="0" max="200" step="5" style="width:100%;"></div>
                <div><label class="aeris-field-label">Bright</label><input type="number" id="mc-token-lbright" value="${draft.tokenLightBright ?? 0}" min="0" max="200" step="5" style="width:100%;"></div>
                <div><label class="aeris-field-label">Tint</label><input type="color" id="mc-token-lcolor" value="${escHtml(draft.tokenLightColor || "#ffbb55")}" style="width:100%; height:26px; padding:1px;"></div>
              </div>
              <label style="font-size:0.84em;"><input type="checkbox" id="mc-actor-link" ${draft.actorLink ? "checked" : ""}> Link Actor Data (Unique Named NPC / Boss)</label>
              ${this.editActor || this.editTokenDoc ? `
                <button type="button" id="mc-push-live-token-btn" class="aeris-btn-primary" style="padding:6px 8px; font-size:0.8em; width:100%;">
                  🔄 Push Token &amp; Art Edits Live to Canvas
                </button>
              ` : ""}
            </div>

            <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
              <div class="aeris-field-label">Quick-Start Helpers</div>
              <button type="button" id="mc-import-existing-btn" class="aeris-btn-mini" style="padding:7px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">📥 Clone Existing Bestiary / NPC...</button>
              <div style="display:flex; gap:5px; align-items:center; margin-top:2px;">
                <select id="mc-seed-cr" style="flex:1; font-size:0.8em;">
                  ${BESTIARY_CR_TABLE.map(r => `<option value="${r.cr}" ${Math.abs(this.seedCrChoice - r.cr) < 0.01 ? "selected" : ""}>Seed ~CR ${r.label}</option>`).join("")}
                </select>
                <button type="button" id="mc-seed-btn" class="aeris-btn-mini" title="Optionally populate baseline HD, Abilities & Natural AC for an approximate CR — never locks your edits">Seed</button>
              </div>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            <div class="aeris-card" style="display:grid; grid-template-columns: 2fr 1fr; gap:10px; align-items:end;">
              <div>
                <label class="aeris-field-label">Monster Name *</label>
                <input type="text" id="mc-name" value="${escHtml(draft.name)}" style="width:100%; font-weight:700; font-size:1.05em;">
              </div>
              <label style="display:flex; align-items:center; gap:6px; padding-bottom:6px; font-weight:700; color:var(--aeris-accent-strong);">
                <input type="checkbox" id="mc-d200-mode" ${draft.isD200 ? "checked" : ""}> D200 Granular 10x Scale
              </label>
            </div>

            <div class="aeris-card" style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; align-items:end;">
              <div>
                <label class="aeris-field-label">Creature Type</label>
                <select id="mc-type" style="width:100%;">
                  ${Object.values(CREATURE_TYPES).map(t => `<option value="${t.id}" ${draft.creatureType === t.id ? "selected" : ""}>${t.label} (d${t.hd * scale})</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="aeris-field-label">Size Category</label>
                <select id="mc-size" style="width:100%;">
                  ${SIZE_ORDER.map(sid => `<option value="${sid}" ${draft.size === sid ? "selected" : ""}>${SIZE_DATA[sid].label} (${SIZE_DATA[sid].space} ft)</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="aeris-field-label">Combat Role (Class Key)</label>
                <select id="mc-role" style="width:100%;">
                  <option value="combat" ${draft.role === "combat" ? "selected" : ""}>Combat (Brute / Martial)</option>
                  <option value="spell" ${draft.role === "spell" ? "selected" : ""}>Spell (Caster / SLA)</option>
                  <option value="skill" ${draft.role === "skill" ? "selected" : ""}>Skill (Skirmisher / Stealth)</option>
                  <option value="special" ${draft.role === "special" ? "selected" : ""}>Special (Unique / Hybrid)</option>
                </select>
              </div>
              <div>
                <label class="aeris-field-label">Racial Hit Dice (Raises HP/BAB/CR)</label>
                <input type="number" id="mc-rhd" value="${draft.racialHd}" min="1" max="50" step="1" style="width:100%;">
              </div>

              <div>
                <label class="aeris-field-label">Alignment</label>
                <select id="mc-align" style="width:100%;">
                  ${ALIGNMENTS.map(a => `<option value="${a.key}" ${draft.alignment === a.key ? "selected" : ""}>${a.label}</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="aeris-field-label">Knowledge Rarity</label>
                <select id="mc-rarity" style="width:100%;">
                  <option value="common" ${draft.rarity === "common" ? "selected" : ""}>Common (DC 5+CR)</option>
                  <option value="standard" ${draft.rarity === "standard" ? "selected" : ""}>Standard (DC 10+CR)</option>
                  <option value="rare" ${draft.rarity === "rare" ? "selected" : ""}>Rare / Unique (DC 15+CR)</option>
                </select>
              </div>
              <div style="grid-column: span 2;">
                <label class="aeris-field-label">Type Chassis Summary</label>
                <div style="font-size:0.8em; color:var(--aeris-text-muted); padding:4px 0;">
                  HD d${ev.typeDef.hd * scale} · ${ev.typeDef.bab.toUpperCase()} BAB · ${ev.typeDef.skillsPerHd * scale} Skills/HD · ${ev.typeDef.knowledge.toUpperCase()} DC ${ev.scaled.knowledgeDc}
                </div>
              </div>
            </div>

            <div class="aeris-card">
              <div class="aeris-field-label" style="margin-bottom:5px;">Movement Speeds (ft) &amp; Subtypes</div>
              <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:6px; margin-bottom:8px;">
                <div><label class="aeris-field-label">Land</label><input type="number" class="mc-speed" data-k="land" value="${draft.speeds.land}" min="0" step="5"></div>
                <div><label class="aeris-field-label">Fly</label><input type="number" class="mc-speed" data-k="fly" value="${draft.speeds.fly}" min="0" step="5"></div>
                <div>
                  <label class="aeris-field-label">Maneuv.</label>
                  <select id="mc-fly-man">
                    ${["clumsy", "poor", "average", "good", "perfect"].map(m => `<option value="${m}" ${draft.speeds.flyManeuverability === m ? "selected" : ""}>${m}</option>`).join("")}
                  </select>
                </div>
                <div><label class="aeris-field-label">Swim</label><input type="number" class="mc-speed" data-k="swim" value="${draft.speeds.swim}" min="0" step="5"></div>
                <div><label class="aeris-field-label">Climb</label><input type="number" class="mc-speed" data-k="climb" value="${draft.speeds.climb}" min="0" step="5"></div>
                <div><label class="aeris-field-label">Burrow</label><input type="number" class="mc-speed" data-k="burrow" value="${draft.speeds.burrow}" min="0" step="5"></div>
              </div>
              <div style="display:flex; gap:4px; flex-wrap:wrap; max-height:76px; overflow-y:auto;">
                ${PF1E_SUBTYPES.map(st => {
                  const active = (draft.subtypes || []).includes(st);
                  return `<button type="button" class="mc-subtype-chip aeris-btn-mini" data-st="${st}" style="padding:2px 7px; font-size:0.75em; ${active ? "background:var(--aeris-accent); color:#111; font-weight:700;" : ""}">${st}</button>`;
                }).join("")}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // ── STEP 2: SPECIAL RACE, CLASS LEVELS & TEMPLATES ──
    else if (step === 2) {
      const rTerm = (this.raceSearch || "").trim().toLowerCase();
      const filteredRaces = (rTerm ? races.filter(r => r.name.toLowerCase().includes(rTerm)) : races).slice(0, 60);
      const cTerm = (this.classSearch || "").trim().toLowerCase();
      const filteredClasses = (cTerm ? classes.filter(c => c.name.toLowerCase().includes(cTerm)) : classes).slice(0, 80);

      bodyHtml = `
        <div class="aeris-section-title">Step 2: Special Race, Class Levels &amp; Templates</div>

        <div class="aeris-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="aeris-field-label" style="margin:0;">🧬 Special Race / Heritage <span style="color:var(--aeris-accent-strong);">(20+ RP adds +1 to +3 CR)</span></span>
            ${draft.specialRace ? `<button type="button" id="mc-clear-race-btn" class="aeris-btn-mini" style="color:var(--aeris-danger);">✕ Clear Race</button>` : ""}
          </div>
          ${draft.specialRace ? `
            <div class="aeris-callout" style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
              <div>
                <strong>${escHtml(draft.specialRace.name)}</strong>
                <span style="font-size:0.84em; color:var(--aeris-text-muted);">
                  · RP CR Bonus: <strong>+${ev.raceRpCr} CR</strong>
                  ${Object.entries(draft.specialRace.mods || {}).filter(([, v]) => v !== 0).map(([k, v]) => ` · ${k.toUpperCase()} ${v > 0 ? "+" : ""}${v * scale}`).join("")}
                </span>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <label style="font-size:0.82em;">Race Points (RP): <input type="number" id="mc-race-rp" value="${draft.specialRace.rp ?? 10}" min="5" max="60" step="1" style="width:62px;"></label>
                ${draft.specialRace.hasFlexPlus2 ? `
                  <select id="mc-race-flex">
                    ${["str", "dex", "con", "int", "wis", "cha"].map(k => `<option value="${k}" ${draft.specialRace.flexAbility === k ? "selected" : ""}>+${2 * scale} ${k.toUpperCase()}</option>`).join("")}
                  </select>
                ` : ""}
              </div>
            </div>
          ` : `
            <div style="display:flex; gap:6px; margin-bottom:6px;">
              <input type="text" id="mc-race-search" value="${escHtml(this.raceSearch)}" placeholder="🔍 Search pf1.races (Drow Noble, Goblin, Tiefling, Gargoyle, Android...)" style="flex:1;">
              <button type="button" id="mc-custom-race-btn" class="aeris-btn-mini">+ Custom Special Race</button>
            </div>
            <div style="display:grid; grid-template-columns: repeat(5, 1fr); gap:4px; max-height:92px; overflow-y:auto;">
              ${filteredRaces.map(r => `
                <button type="button" class="mc-pick-race-btn aeris-btn-mini" data-id="${r._id}" data-pack="${r._packCollection}" style="text-align:left; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(r.name)}</button>
              `).join("")}
            </div>
          `}
        </div>

        <div class="aeris-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
            <span class="aeris-field-label" style="margin:0;">🛡️ Class Levels (Humanoid OR Non-Humanoid) — <strong style="color:var(--aeris-accent-strong);">${ev.classCrInfo.keyLevels} Key (+1/lvl) · ${ev.classCrInfo.nonKeyLevels} Non-Key (+0.5/lvl) · ${ev.classCrInfo.npcLevels} NPC</strong></span>
            <label style="font-size:0.82em; cursor:pointer;">
              <input type="checkbox" id="mc-replace-rhd" ${draft.replaceRacialHdWithClass ? "checked" : ""} ${!ev.typeDef.replacesFirstHdWithClass || draft.racialHd > 1 ? "disabled" : ""}>
              Replace 1 Racial HD (1-HD Humanoids)
            </label>
          </div>
          <div style="display:grid; grid-template-columns: 1fr 1.2fr; gap:10px;">
            <div>
              <input type="text" id="mc-cls-search" value="${escHtml(this.classSearch)}" placeholder="🔍 Search pf1.classes..." style="width:100%; margin-bottom:5px;">
              <div class="aeris-list" style="max-height:190px;">
                ${filteredClasses.map(c => {
                  const isKey = isClassKeyForRole(c.name, draft.role);
                  const isNpc = isNpcClassName(c.name);
                  return `
                    <div class="aeris-list-row mc-add-cls-row" data-id="${c._id}" data-pack="${c._packCollection}">
                      <img src="${c.img || "icons/svg/sword.svg"}" width="22" height="22" loading="lazy" />
                      <div class="aeris-row-main">
                        <span class="aeris-row-title">${escHtml(c.name)}</span>
                        <span class="aeris-row-sub">${isNpc ? "NPC (+0.5 CR)" : isKey ? `★ Key (+1 CR/lvl)` : "Non-Key (+0.5 CR/lvl)"}</span>
                      </div>
                      <span class="aeris-price-badge">+ Add</span>
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
            <div style="display:flex; flex-direction:column; gap:6px;">
              ${draft.classLevels.length ? draft.classLevels.map((ce, i) => {
                const autoKey = isClassKeyForRole(ce.name, draft.role);
                const isNpc = isNpcClassName(ce.name);
                return `
                  <div style="display:grid; grid-template-columns: 1.3fr 0.7fr 1.1fr auto; gap:6px; align-items:center; padding:6px 8px; background:#11141c; border-radius:5px; border:1px solid var(--aeris-border);">
                    <div><strong>${escHtml(ce.name)}</strong><div style="font-size:0.74em; color:var(--aeris-text-muted);">d${ce.hd * scale} · ${ce.bab.toUpperCase()}</div></div>
                    <div style="display:flex; align-items:center; gap:4px;">
                      <button type="button" class="mc-cls-dec aeris-btn-mini" data-idx="${i}">−</button>
                      <strong style="min-width:20px; text-align:center;">${ce.levels}</strong>
                      <button type="button" class="mc-cls-inc aeris-btn-mini" data-idx="${i}">+</button>
                    </div>
                    <select class="mc-cls-key" data-idx="${i}" ${isNpc ? "disabled" : ""} style="font-size:0.78em;">
                      <option value="auto" ${ce.forceKey === null ? "selected" : ""}>Auto (${isNpc ? "NPC" : autoKey ? "Key" : "Non-Key"})</option>
                      <option value="key" ${ce.forceKey === true ? "selected" : ""}>Force Key (+1)</option>
                      <option value="nonkey" ${ce.forceKey === false ? "selected" : ""}>Force Non-Key (+0.5)</option>
                    </select>
                    <button type="button" class="mc-del-cls-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                  </div>
                `;
              }).join("") : '<div class="aeris-empty-state" style="margin-top:30px;">No class levels added yet. Works on Humanoids, Dragons, Giants, Undead, Outsiders, etc.</div>'}
            </div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-field-label" style="margin-bottom:6px;">🧩 Monster Templates (Paizo &amp; 3PP — Auto-Adjusts Stats, Size, Type &amp; CR: ${ev.templateCrSum >= 0 ? `+${ev.templateCrSum}` : ev.templateCrSum} CR)</div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:6px; max-height:150px; overflow-y:auto;">
            ${MONSTER_TEMPLATES_LIBRARY.map(t => {
              const active = (draft.templates || []).includes(t.id);
              return `
                <label title="${escHtml(t.summary)}" style="display:flex; align-items:center; justify-content:space-between; gap:5px; padding:5px 7px; border-radius:5px; background:${active ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${active ? "var(--aeris-accent)" : "var(--aeris-border)"}; cursor:pointer; font-size:0.8em;">
                  <span style="display:flex; align-items:center; gap:5px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    <input type="checkbox" class="mc-tpl-cb" data-tid="${t.id}" ${active ? "checked" : ""}>
                    <span>${t.is3pp ? "[3PP] " : ""}${escHtml(t.name)}</span>
                  </span>
                  <span class="aeris-price-badge" style="font-size:0.84em; flex-shrink:0;">${t.crMod >= 0 ? `+${t.crMod}` : t.crMod}</span>
                </label>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }

    // ── STEP 3: TRUE GRANULAR STATS & DEFENSES (ZERO ROUNDING!) ──
    else if (step === 3) {
      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 3: Granular Ability Scores, Defenses &amp; Senses</span>
          <span class="aeris-count-pill">Exact ${draft.isD200 ? "D200 (Any Integer, Never Rounded!)" : "PF1e 1x"} · Def CR ${ev.defensiveCr}</span>
        </div>

        <div class="aeris-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
            <span class="aeris-field-label" style="margin:0;">Base Ability Scores (Enter ANY exact number — e.g. ${draft.isD200 ? "143, 167, 85" : "14, 17, 8"})</span>
            <div style="display:flex; gap:6px; align-items:center;">
              <label style="font-size:0.84em;"><input type="checkbox" id="mc-mindless" ${draft.isMindless ? "checked" : ""}> Mindless (Int —)</label>
              <button type="button" id="mc-apply-elite-btn" class="aeris-btn-mini">+ Classed Monster Array (+${4 * scale}/+${4 * scale}/+${2 * scale}/+${2 * scale}/0/-${2 * scale})</button>
              <button type="button" id="mc-apply-heroic-btn" class="aeris-btn-mini">Heroic Array</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:10px; text-align:center;">
            ${["str", "dex", "con", "int", "wis", "cha"].map(k => {
              const isNull = ev.abilitiesNative[k] === null;
              const baseVal = Number(draft.abilities[k] ?? (draft.isD200 ? 100 : 10));
              const effDisp = isNull ? "—" : ev.abilitiesNative[k];
              const modDisp = isNull ? "—" : (ev.abilityModsNative[k] >= 0 ? `+${ev.abilityModsNative[k]}` : `${ev.abilityModsNative[k]}`);
              const gearEnh = ev.gearEval.abEnh1x[k] * scale;
              return `
                <div style="background:#11141c; padding:8px; border-radius:6px; border:1px solid var(--aeris-border);">
                  <div class="aeris-field-label">${k.toUpperCase()}</div>
                  ${isNull ? `<strong style="font-size:1.3em; color:var(--aeris-text-muted);">—</strong>` : `
                    <input type="number" class="mc-ab-inp" data-ab="${k}" value="${baseVal}" min="1" max="999" step="1" style="width:78px; text-align:center; font-weight:700; font-size:1.05em;">
                  `}
                  <div style="font-size:0.76em; color:var(--aeris-text-muted); margin-top:4px;">Total: <strong>${effDisp}</strong>${gearEnh ? ` (+${gearEnh} gear)` : ""}</div>
                  <div style="font-size:0.94em; font-weight:700; color:${ev.abilityModsNative[k] >= 0 ? "var(--aeris-success)" : "var(--aeris-danger)"};">${modDisp}</div>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
          <div class="aeris-card">
            <div class="aeris-field-label" style="margin-bottom:8px;">Inherent AC, Bonus HP &amp; Save Modifiers <span style="color:var(--aeris-accent-strong);">(Raises Def CR · Exact Numbers)</span></div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
              <div><label class="aeris-field-label">Natural AC</label><input type="number" class="mc-exact-num" data-k="naturalAc" value="${draft.naturalAc}" min="0" step="1"></div>
              <div><label class="aeris-field-label">Manual Armor AC</label><input type="number" class="mc-exact-num" data-k="armorAc" value="${draft.armorAc}" min="0" step="1"></div>
              <div><label class="aeris-field-label">Manual Shield AC</label><input type="number" class="mc-exact-num" data-k="shieldAc" value="${draft.shieldAc}" min="0" step="1"></div>
              <div><label class="aeris-field-label">Deflection AC</label><input type="number" class="mc-exact-num" data-k="deflectionAc" value="${draft.deflectionAc}" min="0" step="1"></div>
              <div><label class="aeris-field-label">Dodge AC</label><input type="number" class="mc-exact-num" data-k="dodgeAc" value="${draft.dodgeAc}" min="0" step="1"></div>
              <div><label class="aeris-field-label">Bonus / Toughness HP</label><input type="number" class="mc-exact-num" data-k="bonusHp" value="${draft.bonusHp}" step="1"></div>
              <div><label class="aeris-field-label">Bonus Fort Save</label><input type="number" class="mc-save-bonus" data-k="fort" value="${draft.saveBonus?.fort || 0}" step="1"></div>
              <div><label class="aeris-field-label">Bonus Ref Save</label><input type="number" class="mc-save-bonus" data-k="ref" value="${draft.saveBonus?.ref || 0}" step="1"></div>
              <div><label class="aeris-field-label">Bonus Will Save</label><input type="number" class="mc-save-bonus" data-k="will" value="${draft.saveBonus?.will || 0}" step="1"></div>
            </div>
          </div>

          <div class="aeris-card">
            <div class="aeris-field-label" style="margin-bottom:8px;">DR, SR, Fast Healing, Regen &amp; Resistances <span style="color:var(--aeris-accent-strong);">(Raises Eff. HP / Def CR · Exact)</span></div>
            <div style="display:grid; grid-template-columns: 0.7fr 1.1fr 0.8fr; gap:8px; margin-bottom:8px;">
              <div><label class="aeris-field-label">DR Amount</label><input type="number" class="mc-exact-num" data-k="drAmount" value="${draft.drAmount}" min="0" step="1"></div>
              <div><label class="aeris-field-label">DR Bypass</label><input type="text" id="mc-dr-bypass" value="${escHtml(draft.drBypass)}" placeholder="magic, cold iron, good, —"></div>
              <div><label class="aeris-field-label">Fast Healing</label><input type="number" class="mc-exact-num" data-k="fastHealing" value="${draft.fastHealing}" min="0" step="1"></div>
              <div><label class="aeris-field-label">Regeneration</label><input type="number" class="mc-exact-num" data-k="regeneration" value="${draft.regeneration}" min="0" step="1"></div>
              <div><label class="aeris-field-label">Regen Bypass</label><input type="text" id="mc-regen-bypass" value="${escHtml(draft.regenBypass)}" placeholder="fire or acid"></div>
              <div style="display:flex; flex-direction:column; justify-content:end;">
                <label style="font-size:0.84em;"><input type="checkbox" id="mc-sr-en" ${draft.srEnabled ? "checked" : ""}> SR (${ev.srValue || (Math.round(ev.computedCrRow.cr) + 11)})</label>
              </div>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
              <div><label class="aeris-field-label">Immunities</label><input type="text" id="mc-imm" value="${escHtml(draft.immunities)}" placeholder="fire, poison, mind-affecting"></div>
              <div><label class="aeris-field-label">Energy Resistances</label><input type="text" id="mc-res" value="${escHtml(draft.resistances)}" placeholder="cold 75, electricity 100"></div>
              <div><label class="aeris-field-label">Vulnerabilities</label><input type="text" id="mc-vuln" value="${escHtml(draft.vulnerabilities)}" placeholder="cold, sonic"></div>
              <div><label class="aeris-field-label">Languages</label><input type="text" id="mc-lang" value="${escHtml(draft.languages)}" placeholder="Common, Draconic"></div>
            </div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-field-label" style="margin-bottom:6px;">Senses</div>
          <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:8px; align-items:end;">
            <div><label class="aeris-field-label">Darkvision (ft)</label><input type="number" class="mc-sense" data-k="darkvision" value="${draft.senses.darkvision}" min="0" step="5"></div>
            <div><label class="aeris-field-label">Blindsight (ft)</label><input type="number" class="mc-sense" data-k="blindsight" value="${draft.senses.blindsight}" min="0" step="5"></div>
            <div><label class="aeris-field-label">Blindsense (ft)</label><input type="number" class="mc-sense" data-k="blindsense" value="${draft.senses.blindsense}" min="0" step="5"></div>
            <div><label class="aeris-field-label">Tremorsense (ft)</label><input type="number" class="mc-sense" data-k="tremorsense" value="${draft.senses.tremorsense}" min="0" step="5"></div>
            <label style="padding-bottom:5px;"><input type="checkbox" id="mc-llv" ${draft.senses.lowLight ? "checked" : ""}> Low-Light Vision</label>
            <div><label class="aeris-field-label">Custom Senses</label><input type="text" id="mc-sense-custom" value="${escHtml(draft.senses.custom)}" placeholder="scent, lifesense..."></div>
          </div>
        </div>
      `;
    }

    // ── STEP 4: HUMANOID GEAR, MAGICAL EQUIPMENT, ATTACKS & SPELLCASTING ──
    else if (step === 4) {
      const gTerm = (this.gearCompSearch || "").trim().toLowerCase();
      const filteredCompGear = (gTerm ? compGear.filter(i => i.name.toLowerCase().includes(gTerm)) : compGear).slice(0, 60);
      const spTerm = (this.spellSearch || "").trim().toLowerCase();
      const filteredSpells = (spTerm ? spells.filter(s => s.name.toLowerCase().includes(spTerm)) : spells).slice(0, 50);

      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 4: Weapons, Armor, Magical Gear, Attacks &amp; Spellcasting</span>
          <span class="aeris-count-pill">Gear: ${ev.gearEval.totalGp.toLocaleString()} GP / ${ev.gearEval.expectedNpcGp.toLocaleString()} NPC WBL (${ev.gearEval.gearCrBonus > 0 ? `+${ev.gearEval.gearCrBonus} CR` : "+0 CR"})</span>
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <strong style="color:var(--aeris-accent-strong);">🎒 Humanoid &amp; Monster Gear Outfitter (Embeds Real Lootable Items &amp; Auto-Applies Stats/CR!)</strong>
            <div style="display:flex; gap:5px; flex-wrap:wrap;">
              <span style="font-size:0.78em; color:var(--aeris-text-muted); align-self:center;">1-Click Role Kits:</span>
              <button type="button" class="mc-role-kit-btn aeris-btn-mini" data-kit="guard">Guard/Bandit</button>
              <button type="button" class="mc-role-kit-btn aeris-btn-mini" data-kit="knight">Heavy Knight</button>
              <button type="button" class="mc-role-kit-btn aeris-btn-mini" data-kit="skirmisher">Archer/Rogue</button>
              <button type="button" class="mc-role-kit-btn aeris-btn-mini" data-kit="mage">Arcane Mage</button>
              <button type="button" class="mc-role-kit-btn aeris-btn-mini" data-kit="cleric">Battle Cleric</button>
              ${draft.gear.length ? `<button type="button" id="mc-clear-gear-btn" class="aeris-btn-mini" style="color:var(--aeris-danger);">Clear All</button>` : ""}
            </div>
          </div>

          <div style="display:grid; grid-template-columns: 1fr 1.25fr; gap:10px;">
            <div style="display:flex; flex-direction:column; gap:6px;">
              <div style="display:flex; gap:5px;">
                <button type="button" class="mc-gear-subtab aeris-btn-mini ${this.gearTab === "presets" ? "selected" : ""}" data-gt="presets" style="flex:1; ${this.gearTab === "presets" ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong);" : ""}">⚡ Quick Weapons, Armor &amp; Big Six</button>
                <button type="button" class="mc-gear-subtab aeris-btn-mini ${this.gearTab === "compendium" ? "selected" : ""}" data-gt="compendium" style="flex:1; ${this.gearTab === "compendium" ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong);" : ""}">📚 Search PF1e Compendiums</button>
              </div>
              ${this.gearTab === "presets" ? `
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px; max-height:215px; overflow-y:auto; padding-right:2px;">
                  ${MAGIC_GEAR_PRESETS.map(p => `
                    <button type="button" class="mc-add-gear-preset aeris-btn-mini" data-pid="${p.id}" style="display:flex; justify-content:space-between; align-items:center; text-align:left; padding:4px 7px; font-size:0.78em;">
                      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${p.kind === "weapon" ? "⚔️" : p.kind === "armor" || p.kind === "shield" ? "🛡️" : p.kind === "magic" ? "✨" : "🧪"} ${escHtml(p.name)}</span>
                      <span style="color:var(--aeris-accent-strong); flex-shrink:0;">+</span>
                    </button>
                  `).join("")}
                </div>
              ` : `
                <input type="text" id="mc-gear-comp-search" value="${escHtml(this.gearCompSearch)}" placeholder="🔍 Search pf1 weapons, armor & wondrous items...">
                <div class="aeris-list" style="max-height:180px;">
                  ${filteredCompGear.map(it => `
                    <div class="aeris-list-row mc-add-comp-gear" data-id="${it._id}" data-pack="${it._packCollection}" data-name="${escHtml(it.name)}" data-type="${it.type}" data-img="${escHtml(it.img || "")}" data-price="${it._priceGp || 0}">
                      <img src="${escHtml(it.img || "icons/svg/item-bag.svg")}" width="20" height="20" loading="lazy" />
                      <div class="aeris-row-main"><span class="aeris-row-title">${escHtml(it.name)}</span><span class="aeris-row-sub">${it.type} · ${Math.round(it._priceGp || 0).toLocaleString()} GP</span></div>
                      <span class="aeris-price-badge">+ Equip</span>
                    </div>
                  `).join("")}
                </div>
              `}
            </div>

            <div style="display:flex; flex-direction:column; gap:5px; max-height:250px; overflow-y:auto; padding-right:3px;">
              ${draft.gear.length ? draft.gear.map((g, idx) => {
                const gp = computeGearItemPriceGp(g);
                const isMagicTier = g.kind === "magic" && ["saveRes", "deflect", "natAc", "armorAc", "ab_str", "ab_dex", "ab_con", "ab_int", "ab_wis", "ab_cha"].includes(g.bonusType);
                const tierOpts = String(g.bonusType || "").startsWith("ab_") ? [2, 4, 6] : g.bonusType === "armorAc" ? [2, 4, 6, 8] : [1, 2, 3, 4, 5];
                return `
                  <div style="display:flex; flex-direction:column; gap:4px; padding:6px 8px; background:#11141c; border-radius:5px; border:1px solid var(--aeris-border); font-size:0.8em;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                      <label style="display:flex; align-items:center; gap:5px; font-weight:700;">
                        <input type="checkbox" class="mc-gear-eq" data-idx="${idx}" ${g.equipped !== false ? "checked" : ""}>
                        <span>${escHtml(g.name)}</span>
                      </label>
                      <div style="display:flex; align-items:center; gap:5px;">
                        ${(g.kind === "weapon" || g.kind === "armor" || g.kind === "shield") ? `
                          <select class="mc-gear-enh" data-idx="${idx}" title="Magical Enhancement Bonus" style="width:62px; font-size:0.9em;">
                            ${[0, 1, 2, 3, 4, 5].map(e => `<option value="${e}" ${Number(g.enh || 0) === e ? "selected" : ""}>${e === 0 ? "Base" : `+${e}`}</option>`).join("")}
                          </select>
                        ` : isMagicTier ? `
                          <select class="mc-gear-tier" data-idx="${idx}" title="Magic Item Bonus Tier" style="width:62px; font-size:0.9em;">
                            ${tierOpts.map(t => `<option value="${t}" ${Number(g.tier || tierOpts[0]) === t ? "selected" : ""}>+${t}</option>`).join("")}
                          </select>
                        ` : ""}
                        <span class="aeris-price-badge">${gp.toLocaleString()} GP</span>
                        <button type="button" class="mc-del-gear-btn aeris-btn-mini" data-idx="${idx}" style="color:var(--aeris-danger);">✕</button>
                      </div>
                    </div>
                    ${g.kind === "weapon" ? `
                      <div style="display:flex; gap:3px; flex-wrap:wrap;">
                        ${WEAPON_ENCHANT_QUALITIES.map(q => {
                          const hasQ = (g.qualities || []).includes(q.id);
                          return `<button type="button" class="mc-gear-qual aeris-btn-mini" data-idx="${idx}" data-qid="${q.id}" title="${escHtml(q.summary)}" style="padding:1px 5px; font-size:0.78em; ${hasQ ? "background:var(--aeris-magic); color:#fff;" : ""}">${q.name}</button>`;
                        }).join("")}
                      </div>
                    ` : ""}
                  </div>
                `;
              }).join("") : '<div class="aeris-empty-state" style="margin-top:35px;">No gear equipped yet. Click a Role Kit or pick Weapons, Armor, and Big Six Magic Items on the left!</div>'}
            </div>
          </div>
        </div>

        <div class="aeris-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; flex-wrap:wrap; gap:6px;">
            <strong style="color:var(--aeris-accent-strong);">⚔️ Natural &amp; Custom Attacks (Offense CR ${ev.offensiveCr} · Exact Granular Bonuses)</strong>
            <label style="font-size:0.84em;"><input type="checkbox" id="mc-multiattack" ${draft.hasMultiattack ? "checked" : ""}> Multiattack Feat (Secondary -${2 * scale} instead of -${5 * scale})</label>
          </div>
          <div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:8px;">
            ${NATURAL_ATTACK_PRESETS.map(p => `
              <button type="button" class="mc-add-atk-preset aeris-btn-mini" data-pid="${p.id}" style="font-size:0.76em;">+ ${p.name} (${scaleNaturalDieBySize(p.medDie, ev.sizeDef.id)})</button>
            `).join("")}
          </div>
          <div style="display:flex; flex-direction:column; gap:5px;">
            ${ev.resolvedAttacks.filter(a => a.fromGear).map(atk => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:5px 8px; background:rgba(120,160,255,0.08); border-radius:5px; border:1px solid var(--aeris-border); font-size:0.82em;">
                <span>🎒 <strong>${escHtml(atk.name)}</strong> (Equipped Gear · ${atk.count}× iterative)</span>
                <span class="aeris-price-badge">+${atk.atkBonusNative} (${atk.dieFormula}${atk.flatDmgNative >= 0 ? `+${atk.flatDmgNative}` : atk.flatDmgNative}${atk.bonusDice ? ` + ${atk.bonusDice}` : ""})</span>
              </div>
            `).join("")}
            ${draft.attacks.map((rawAtk, idx) => {
              const resolved = ev.resolvedAttacks.find(r => r.id === rawAtk.id) || {};
              return `
                <div style="display:grid; grid-template-columns: 1.3fr 0.5fr 0.7fr 0.7fr 0.65fr 0.65fr 0.85fr 1fr auto; gap:5px; align-items:center; background:#11141c; padding:5px 7px; border-radius:5px; border:1px solid var(--aeris-border);">
                  <input type="text" class="mc-atk-field" data-idx="${idx}" data-f="name" value="${escHtml(rawAtk.name)}">
                  <input type="number" class="mc-atk-field" data-idx="${idx}" data-f="count" value="${rawAtk.count}" min="1" max="8" step="1" title="Count">
                  <input type="text" class="mc-atk-field" data-idx="${idx}" data-f="customDie" value="${escHtml(rawAtk.customDie || resolved.dieFormula || rawAtk.medDie)}" title="Dice (1x base)">
                  <select class="mc-atk-field" data-idx="${idx}" data-f="primary">
                    <option value="true" ${rawAtk.primary !== false ? "selected" : ""}>Primary</option>
                    <option value="false" ${rawAtk.primary === false ? "selected" : ""}>Secondary</option>
                  </select>
                  <input type="number" class="mc-atk-field" data-idx="${idx}" data-f="extraAtk" value="${rawAtk.extraAtk || 0}" step="1" title="Exact Extra Attack Bonus">
                  <input type="number" class="mc-atk-field" data-idx="${idx}" data-f="extraDmg" value="${rawAtk.extraDmg || 0}" step="1" title="Exact Extra Damage Bonus">
                  <input type="text" class="mc-atk-field" data-idx="${idx}" data-f="bonusDice" value="${escHtml(rawAtk.bonusDice || "")}" placeholder="+1d6 fire">
                  <span class="aeris-price-badge" style="text-align:center;">${rawAtk.count > 1 ? `${rawAtk.count}× ` : ""}+${resolved.atkBonusNative ?? 0} (${resolved.dieFormula || rawAtk.medDie}${(resolved.flatDmgNative ?? 0) >= 0 ? `+${resolved.flatDmgNative ?? 0}` : resolved.flatDmgNative})</span>
                  <button type="button" class="mc-del-atk-btn aeris-btn-mini" data-idx="${idx}" style="color:var(--aeris-danger);">✕</button>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div class="aeris-card">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <label style="font-weight:700; color:var(--aeris-accent-strong);"><input type="checkbox" id="mc-cast-en" ${draft.spellcasting.enabled ? "checked" : ""}> ✨ Enable Innate Spellcasting / SLAs ${draft.spellcasting.enabled ? `(+${(ev.spellcastingCrBonus * 0.5).toFixed(2)} CR)` : ""}</label>
            ${draft.spellcasting.enabled ? `
              <div style="display:flex; gap:8px; align-items:center;">
                <label style="font-size:0.82em;">CL: <input type="number" id="mc-cast-cl" value="${draft.spellcasting.cl}" min="1" max="30" step="1" style="width:58px;"></label>
                <label style="font-size:0.82em;">Highest Spell Lvl: <input type="number" id="mc-cast-maxsl" value="${draft.spellcasting.highestSpellLevel ?? 3}" min="0" max="9" step="1" style="width:54px;"></label>
                <select id="mc-cast-ab">${["int", "wis", "cha"].map(a => `<option value="${a}" ${draft.spellcasting.ability === a ? "selected" : ""}>${a.toUpperCase()}</option>`).join("")}</select>
              </div>
            ` : ""}
          </div>
          ${draft.spellcasting.enabled ? `
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:8px;">
              <div>
                <input type="text" id="mc-spell-search" value="${escHtml(this.spellSearch)}" placeholder="🔍 Search pf1.spells..." style="width:100%; margin-bottom:5px;">
                <div class="aeris-list" style="max-height:140px;">
                  ${filteredSpells.map(s => `
                    <div class="aeris-list-row mc-add-spell-row" data-id="${s._id}" data-pack="${s._packCollection}" data-name="${escHtml(s.name)}">
                      <span class="aeris-row-title">${escHtml(s.name)}</span>
                      <span class="aeris-price-badge">+ Add</span>
                    </div>
                  `).join("")}
                </div>
              </div>
              <div class="aeris-list" style="max-height:175px;">
                ${draft.spellcasting.spells.map((sp, i) => `
                  <div class="aeris-list-row" style="justify-content:space-between;">
                    <span>${escHtml(sp.name)}</span>
                    <button type="button" class="mc-del-spell-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                  </div>
                `).join("") || '<div class="aeris-empty-state">Click spells on the left to assign them.</div>'}
              </div>
            </div>
          ` : ""}
        </div>
      `;
    }

    // ── STEP 5: 117 PAIZO & 3PP ABILITIES + BOSS ACTION ECONOMY ──
    else if (step === 5) {
      const term = (this.abilitySearch || "").trim().toLowerCase();
      const selectedSet = new Set(draft.abilityIds || []);
      const tplGrantedSet = new Set();
      for (const tpl of ev.selectedTemplates) {
        for (const gid of (tpl.grantAbilities || [])) tplGrantedSet.add(gid);
      }
      const visibleAbilities = MONSTER_ABILITIES_LIBRARY.filter(a => {
        if (this.abilityCatFilter !== "all" && a.category !== this.abilityCatFilter) return false;
        if (this.abilitySourceFilter === "paizo" && a.is3pp) return false;
        if (this.abilitySourceFilter === "3pp" && !a.is3pp) return false;
        if (term && !(`${a.name} ${a.summary} ${a.source}`.toLowerCase().includes(term))) return false;
        return true;
      });

      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 5: Special Abilities (Paizo &amp; 3PP) &amp; Boss Action Economy</span>
          <span class="aeris-count-pill">Abilities: ${ev.netAbilityCr >= 0 ? "+" : ""}${(ev.netAbilityCr * 0.5).toFixed(2)} CR · Boss Actions: +${ev.bossActionCrSum.toFixed(2)} CR</span>
        </div>

        <div class="aeris-card">
          <div class="aeris-field-label" style="margin-bottom:6px;">👑 Solo Boss / Action Economy Upgrades (Recommended for Solo Bosses vs. 4+ PCs)</div>
          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:6px;">
            ${BOSS_ACTION_UPGRADES.map(bu => {
              const active = (draft.bossUpgrades || []).includes(bu.id);
              return `
                <label style="display:flex; flex-direction:column; gap:2px; padding:6px 8px; border-radius:6px; background:${active ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${active ? "var(--aeris-accent)" : "var(--aeris-border)"}; cursor:pointer;">
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="display:flex; align-items:center; gap:6px; font-weight:700; font-size:0.84em;">
                      <input type="checkbox" class="mc-boss-cb" data-bid="${bu.id}" ${active ? "checked" : ""}>
                      ${escHtml(bu.name)}
                    </span>
                    <span class="aeris-price-badge">+${bu.crCost} CR</span>
                  </div>
                  <span style="font-size:0.74em; color:var(--aeris-text-muted);">${escHtml(bu.summary)}</span>
                </label>
              `;
            }).join("")}
          </div>
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <input type="text" id="mc-ab-search" value="${escHtml(this.abilitySearch)}" placeholder="🔍 Search 117 Paizo UMR &amp; 3PP abilities (Pounce, Breath, Psionic, Spheres, Path of War, Void)..." style="flex:1; min-width:220px;">
            <select id="mc-ab-cat" style="width:205px;">
              ${MONSTER_ABILITY_CATEGORIES.map(c => `<option value="${c.id}" ${this.abilityCatFilter === c.id ? "selected" : ""}>${c.label}</option>`).join("")}
            </select>
            <select id="mc-ab-src" style="width:125px;">
              <option value="all" ${this.abilitySourceFilter === "all" ? "selected" : ""}>All Sources</option>
              <option value="paizo" ${this.abilitySourceFilter === "paizo" ? "selected" : ""}>Paizo Only</option>
              <option value="3pp" ${this.abilitySourceFilter === "3pp" ? "selected" : ""}>3PP Only</option>
            </select>
            <span class="aeris-count-pill">${visibleAbilities.length} shown</span>
          </div>
          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:6px; max-height:265px; overflow-y:auto; padding-right:4px;">
            ${visibleAbilities.map(a => {
              const checked = selectedSet.has(a.id) || tplGrantedSet.has(a.id);
              const fromTpl = tplGrantedSet.has(a.id) && !selectedSet.has(a.id);
              return `
                <label style="display:flex; flex-direction:column; gap:3px; padding:6px 8px; border-radius:6px; background:${checked ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${checked ? "var(--aeris-accent)" : "var(--aeris-border)"}; cursor:pointer;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <span style="display:flex; align-items:center; gap:5px; font-weight:700; font-size:0.84em;">
                      <input type="checkbox" class="mc-ab-cb" data-aid="${a.id}" ${checked ? "checked" : ""} ${fromTpl ? "disabled" : ""}>
                      <span>${escHtml(a.name)}</span>
                      <span style="font-size:0.78em; color:var(--aeris-text-muted);">(${a.abilityType.toUpperCase()})</span>
                    </span>
                    <span class="aeris-price-badge" style="font-size:0.76em;">${a.crCost >= 0 ? `+${a.crCost}` : a.crCost} CR</span>
                  </div>
                  <div style="font-size:0.75em; color:var(--aeris-text-muted);">
                    ${a.is3pp ? `<strong style="color:var(--aeris-magic);">[3PP]</strong> ` : ""}${escHtml(a.source)}${fromTpl ? " (Template)" : ""} — ${escHtml(a.summary)}
                  </div>
                </label>
              `;
            }).join("") || '<div class="aeris-empty-state">No abilities match your filter.</div>'}
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-field-label" style="margin-bottom:5px;">✨ Custom Special Ability Builder</div>
          <div style="display:grid; grid-template-columns: 1.4fr 0.55fr 0.65fr 2fr auto; gap:6px; align-items:center;">
            <input type="text" id="mc-cab-name" placeholder="Ability Name">
            <select id="mc-cab-type"><option value="ex">Ex</option><option value="su" selected>Su</option><option value="sp">Sp</option></select>
            <input type="number" id="mc-cab-cr" value="0.5" min="-2" max="5" step="0.25" title="CR Cost">
            <input type="text" id="mc-cab-desc" placeholder="Effect, range, recharge, save DC...">
            <button type="button" id="mc-add-cab-btn" class="aeris-btn-primary" style="padding:6px 12px;">+ Add</button>
          </div>
          ${draft.customAbilities.length ? `
            <div style="display:flex; flex-direction:column; gap:4px; margin-top:6px;">
              ${draft.customAbilities.map((ca, i) => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:4px 8px; background:#11141c; border-radius:4px; font-size:0.82em;">
                  <span><strong>${escHtml(ca.name)}</strong> (${ca.abilityType.toUpperCase()}, ${ca.crCost >= 0 ? `+${ca.crCost}` : ca.crCost} CR) — ${escHtml(ca.description)}</span>
                  <button type="button" class="mc-del-cab-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>
      `;
    }

    // ── STEP 6: GRANULAR SKILLS, FEATS & LORE ──
    else if (step === 6) {
      const fTerm = (this.featSearch || "").trim().toLowerCase();
      const filteredFeats = (fTerm ? feats.filter(f => f.name.toLowerCase().includes(fTerm)) : feats).slice(0, 70);
      const spentSkillsNat = Object.values(draft.skillRanks || {}).reduce((a, b) => a + Math.max(0, Number(b || 0)), 0);
      const remSkillsNat = ev.scaled.skillPoints - spentSkillsNat;

      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 6: Granular Skills, Feats &amp; Bestiary Lore</span>
          <button type="button" id="mc-autofill-sf-btn" class="aeris-btn-mini" style="border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">⚡ Auto-Fill Iconic Skills &amp; Feats for Role</button>
        </div>

        <div style="display:grid; grid-template-columns: 1.15fr 1fr; gap:10px;">
          <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="aeris-field-label" style="margin:0;">Skill Ranks (Exact Granular — Max ${ev.totalHd * scale})</span>
              <span class="aeris-count-pill" style="color:${remSkillsNat < 0 ? "var(--aeris-danger)" : "var(--aeris-success)"};">Rem: ${remSkillsNat} / ${ev.scaled.skillPoints}</span>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px 10px; max-height:230px; overflow-y:auto;">
              ${CORE_SKILLS.map(sk => {
                const r = Number(draft.skillRanks?.[sk.id] || 0);
                const bonus = r + (ev.abilityModsNative[sk.ab] || 0) + (r > 0 ? 3 * scale : 0);
                return `
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; padding:2px 0; border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.8em;">
                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"><strong>${sk.name}</strong></span>
                    <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                      <input type="number" class="mc-sk-inp" data-id="${sk.id}" value="${r}" min="0" max="${ev.totalHd * scale}" step="1" style="width:52px; text-align:center; padding:2px;">
                      <span class="aeris-price-badge" style="min-width:42px; text-align:center;">${bonus >= 0 ? `+${bonus}` : bonus}</span>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="aeris-card" style="display:flex; flex-direction:column; gap:5px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="aeris-field-label" style="margin:0;">Monster Feats</span>
              <span class="aeris-count-pill">${draft.feats.length} / ${ev.totalFeatsExpected} expected</span>
            </div>
            <input type="text" id="mc-feat-search" value="${escHtml(this.featSearch)}" placeholder="🔍 Search pf1.feats (Power Attack, Toughness, Iron Will)...">
            <div class="aeris-list" style="max-height:110px;">
              ${filteredFeats.map(f => `
                <div class="aeris-list-row mc-add-feat-row" data-id="${f._id}" data-pack="${f._packCollection}" data-name="${escHtml(f.name)}">
                  <span class="aeris-row-title">${escHtml(f.name)}</span>
                  <span class="aeris-price-badge">+ Add</span>
                </div>
              `).join("")}
            </div>
            <div class="aeris-list" style="max-height:85px;">
              ${draft.feats.map((f, i) => `
                <div class="aeris-list-row" style="justify-content:space-between;">
                  <span><strong>${escHtml(f.name)}</strong></span>
                  <button type="button" class="mc-del-feat-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                </div>
              `).join("") || '<div class="aeris-empty-state">No feats selected yet.</div>'}
            </div>
          </div>
        </div>

        <div class="aeris-card" style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
          <div><label class="aeris-field-label">Environment</label><input type="text" class="mc-lore-inp" data-k="environment" value="${escHtml(draft.lore.environment)}"></div>
          <div><label class="aeris-field-label">Organization</label><input type="text" class="mc-lore-inp" data-k="organization" value="${escHtml(draft.lore.organization)}"></div>
          <div><label class="aeris-field-label">Treasure</label><input type="text" class="mc-lore-inp" data-k="treasure" value="${escHtml(draft.lore.treasure)}"></div>
          <div style="grid-column: span 3;">
            <label class="aeris-field-label">Description &amp; Appearance</label>
            <textarea class="mc-lore-inp" data-k="description" rows="3" style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:6px;">${draft.lore.description || ""}</textarea>
          </div>
          <div style="grid-column: span 2;">
            <label class="aeris-field-label">Combat Tactics</label>
            <textarea class="mc-lore-inp" data-k="tactics" rows="2" style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:6px;">${draft.lore.tactics || ""}</textarea>
          </div>
          <div>
            <label class="aeris-field-label">GM Secret Notes</label>
            <textarea class="mc-lore-inp" data-k="gmNotes" rows="2" style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:6px;">${draft.lore.gmNotes || ""}</textarea>
          </div>
        </div>
      `;
    }

    // ── STEP 7: ACTIVE PARTY BENCHMARK, FULL CR AUDIT BREAKDOWN & EXPORT ──
    else {
      const worldChars = allWorldActors.filter(a => a.type === "character");
      const worldOthers = allWorldActors.filter(a => a.type !== "character").slice(0, 20);

      bodyHtml = `
        <div class="aeris-section-title">
          <span>Step 7: Active Party Benchmark, Full CR Audit &amp; Compendium Export</span>
          <span class="aeris-count-pill" style="color:${partyBench.ratingColor}; border-color:${partyBench.ratingColor};">${partyBench.rating} (CR ${effectiveDisplayCr} vs Eff. APL ${partyBench.effectiveApl})</span>
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <strong style="color:var(--aeris-accent-strong);">⚔️ Active Party Benchmarker (Compare Against Real World Actors or Simulated Party)</strong>
            <div style="display:flex; gap:6px;">
              <button type="button" class="mc-pmode-btn aeris-btn-mini ${this.partyMode === "actors" ? "selected" : ""}" data-pm="actors" style="${this.partyMode === "actors" ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong);" : ""}">👥 Select World Actors (${this.selectedPartyActorIds.length})</button>
              <button type="button" class="mc-pmode-btn aeris-btn-mini ${this.partyMode === "simulated" ? "selected" : ""}" data-pm="simulated" style="${this.partyMode === "simulated" ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong);" : ""}">🎛️ Custom Party Simulator</button>
            </div>
          </div>

          ${this.partyMode === "actors" ? `
            <div style="display:flex; gap:6px; flex-wrap:wrap; max-height:78px; overflow-y:auto;">
              ${worldChars.map(a => {
                const ck = this.selectedPartyActorIds.includes(a.id);
                return `
                  <label style="display:flex; align-items:center; gap:5px; padding:4px 8px; border-radius:5px; background:${ck ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${ck ? "var(--aeris-accent)" : "var(--aeris-border)"}; cursor:pointer; font-size:0.8em;">
                    <input type="checkbox" class="mc-party-actor-cb" data-aid="${a.id}" ${ck ? "checked" : ""}>
                    <img src="${escHtml(a.img)}" width="18" height="18" style="border-radius:50%; object-fit:cover;" />
                    <span>${escHtml(a.name)}</span>
                  </label>
                `;
              }).join("") || '<span style="font-size:0.82em; color:var(--aeris-text-muted);">No PC Actors in World — switch to Custom Party Simulator or check an actor below.</span>'}
              ${worldOthers.length && worldChars.length === 0 ? worldOthers.map(a => {
                const ck = this.selectedPartyActorIds.includes(a.id);
                return `
                  <label style="display:flex; align-items:center; gap:5px; padding:4px 8px; border-radius:5px; background:${ck ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${ck ? "var(--aeris-accent)" : "var(--aeris-border)"}; cursor:pointer; font-size:0.8em;">
                    <input type="checkbox" class="mc-party-actor-cb" data-aid="${a.id}" ${ck ? "checked" : ""}>
                    <span>${escHtml(a.name)}</span>
                  </label>
                `;
              }).join("") : ""}
            </div>
          ` : `
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px;">
              <div><label class="aeris-field-label">Party Size (1–8 PCs)</label><input type="number" id="mc-sim-size" value="${this.simSize}" min="1" max="8" step="1"></div>
              <div><label class="aeris-field-label">Average Party Level (1–20)</label><input type="number" id="mc-sim-apl" value="${this.simApl}" min="1" max="20" step="1"></div>
              <div>
                <label class="aeris-field-label">Party Optimization / Power</label>
                <select id="mc-sim-power" style="width:100%;">
                  <option value="low" ${this.simPower === "low" ? "selected" : ""}>Casual / Low-Op (-1 APL)</option>
                  <option value="standard" ${this.simPower === "standard" ? "selected" : ""}>Standard PF1e Table</option>
                  <option value="optimized" ${this.simPower === "optimized" ? "selected" : ""}>Optimized Party (+1 APL)</option>
                  <option value="high" ${this.simPower === "high" ? "selected" : ""}>High-Power / Mythic (+2 APL)</option>
                </select>
              </div>
            </div>
          `}

          <div style="display:grid; grid-template-columns: repeat(5, 1fr); gap:8px; text-align:center;">
            <div style="background:#11141c; padding:6px; border-radius:5px; border:1px solid ${partyBench.ratingColor};">
              <div class="aeris-field-label">Encounter Tier</div>
              <strong style="color:${partyBench.ratingColor};">${partyBench.rating}</strong>
            </div>
            <div style="background:#11141c; padding:6px; border-radius:5px; border:1px solid var(--aeris-border);">
              <div class="aeris-field-label">Monster Survives</div>
              <strong style="color:${partyBench.survivalRounds < 1.5 ? "var(--aeris-danger)" : partyBench.survivalRounds > 6 ? "#f5c542" : "var(--aeris-success)"};">~${partyBench.survivalRounds} rds</strong>
            </div>
            <div style="background:#11141c; padding:6px; border-radius:5px; border:1px solid var(--aeris-border);">
              <div class="aeris-field-label">Party Hits Monster</div>
              <strong style="color:${partyBench.partyAvgHitMonsterPct < 30 || partyBench.partyAvgHitMonsterPct > 85 ? "#f5c542" : "var(--aeris-success)"};">${partyBench.partyAvgHitMonsterPct}%</strong>
            </div>
            <div style="background:#11141c; padding:6px; border-radius:5px; border:1px solid var(--aeris-border);">
              <div class="aeris-field-label">Monster Hits Party</div>
              <strong>${partyBench.monsterHitPartyPct}%</strong>
            </div>
            <div style="background:#11141c; padding:6px; border-radius:5px; border:1px solid var(--aeris-border);">
              <div class="aeris-field-label">Burst vs Squishiest</div>
              <strong style="color:${partyBench.oneShotPctOfSquishiest >= 90 ? "var(--aeris-danger)" : "var(--aeris-text)"};">${partyBench.oneShotPctOfSquishiest}% HP</strong>
            </div>
          </div>

          <div style="font-size:0.78em; max-height:115px; overflow-y:auto;">
            <div style="display:grid; grid-template-columns: 1.5fr 0.5fr 0.7fr 0.7fr 0.8fr 0.8fr 1.2fr; gap:4px; padding:3px 4px; border-bottom:1px solid var(--aeris-border); font-weight:700; color:var(--aeris-text-muted);">
              <div>Character</div><div>Lvl</div><div>HP</div><div>AC</div><div>PC Hit%</div><div>Mon Hit%</div><div>Saves vs DC ${ev.scaled.primaryDc}</div>
            </div>
            ${partyBench.perMember.map(m => `
              <div style="display:grid; grid-template-columns: 1.5fr 0.5fr 0.7fr 0.7fr 0.8fr 0.8fr 1.2fr; gap:4px; padding:3px 4px; border-bottom:1px solid rgba(255,255,255,0.04);">
                <strong>${escHtml(m.name)}</strong><span>${m.level}</span><span>${m.hpMax}</span><span>${m.ac}</span>
                <span style="color:${m.pcHitPct < 30 ? "#ff8066" : "var(--aeris-success)"};">${m.pcHitPct}%</span>
                <span>${m.monHitPcPct}%</span>
                <span style="color:var(--aeris-text-muted);">F ${m.fortPassPct}% · R ${m.refPassPct}% · W ${m.willPassPct}%</span>
              </div>
            `).join("")}
          </div>
        </div>

        <div style="display:grid; grid-template-columns: 1.25fr 1fr; gap:10px;">
          <div class="aeris-card">
            <div class="aeris-field-label" style="margin-bottom:5px;">🧮 Full Itemized CR Breakdown (Raw ${ev.rawFinalCr} → Official CR ${ev.computedCrRow.label} · ${ev.computedCrRow.xp.toLocaleString()} XP)</div>
            <div style="display:flex; flex-direction:column; gap:4px; font-size:0.81em;">
              ${ev.crContributors.map(c => `
                <div style="display:flex; justify-content:space-between; gap:8px; padding:4px 6px; background:#11141c; border-radius:4px;">
                  <div><strong>${escHtml(c.label)}</strong><div style="font-size:0.88em; color:var(--aeris-text-muted);">${escHtml(c.detail)}</div></div>
                  <strong style="color:var(--aeris-accent-strong); flex-shrink:0;">${escHtml(c.value)}</strong>
                </div>
              `).join("")}
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:8px;">
            <div class="aeris-card">
              <div class="aeris-field-label" style="margin-bottom:5px;">⚠️ Balance &amp; Bench-Press Audit (${ev.auditWarnings.length})</div>
              ${ev.auditWarnings.length ? ev.auditWarnings.map(w => `
                <div class="aeris-callout" style="margin-bottom:5px; padding:6px 8px; font-size:0.8em; border-left-color:${w.level === "warn" ? "#ff8066" : "var(--aeris-accent)"};">
                  <strong>${escHtml(w.title)}:</strong> ${escHtml(w.text)}
                </div>
              `).join("") : `<div class="aeris-callout" style="border-left-color:var(--aeris-success); font-size:0.82em;"><strong>✓ Clean Balance!</strong> No glass-cannon skew, loot inflation, or glaring save/AC vulnerabilities detected.</div>`}
            </div>

            <div class="aeris-card" style="display:flex; flex-direction:column; gap:7px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <label class="aeris-field-label" style="margin:0;">Destination Compendium</label>
                <button type="button" id="mc-new-pack-btn" class="aeris-btn-mini">+ New Unlocked Pack</button>
              </div>
              <select id="mc-target-pack" style="width:100%; font-size:0.84em;">
                <option value="__default__" ${this.targetPackCollection === "__default__" ? "selected" : ""}>✨ ${DEFAULT_BESTIARY_PACK_LABEL} (Auto Unlocked)</option>
                ${unlockedPacks.filter(p => p.collection !== `world.${DEFAULT_BESTIARY_PACK_NAME}`).map(p => `
                  <option value="${escHtml(p.collection)}" ${this.targetPackCollection === p.collection ? "selected" : ""}>📚 ${escHtml(p.metadata?.label || p.collection)} (Unlocked)</option>
                `).join("")}
                <option value="__world_only__" ${this.targetPackCollection === "__world_only__" ? "selected" : ""}>📁 World Actors Directory Only</option>
              </select>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; align-items:center; font-size:0.8em;">
                <label><input type="checkbox" id="mc-also-world" ${this.alsoAddToWorldActors ? "checked" : ""}> Also copy to World Actors</label>
                <label><input type="checkbox" id="mc-open-sheet" ${this.openSheetAfter ? "checked" : ""}> Open NPC Sheet After</label>
              </div>
              <div style="display:flex; gap:6px; align-items:center;">
                <label style="font-size:0.8em; flex:1;">Manual CR Override (optional): <input type="number" id="mc-manual-cr" value="${draft.manualCrOverride}" placeholder="Auto (${ev.computedCrRow.label})" min="0.125" max="30" step="0.125" style="width:90px;"></label>
              </div>
              ${this.editActor ? `
                <div style="display:flex; gap:6px;">
                  <button type="button" id="mc-update-existing-btn" class="aeris-btn-primary" style="flex:1; padding:10px;">💾 Update "${escHtml(this.editActor.name)}" In Place</button>
                  <button type="button" id="mc-create-btn" class="aeris-btn-mini" style="padding:10px;">+ Save As Copy</button>
                </div>
              ` : `
                <button type="button" id="mc-create-btn" class="aeris-btn-primary" style="padding:11px; font-size:0.98em;">🐉 Create Monster in Compendium</button>
              `}
            </div>
          </div>
        </div>
      `;
    }

    // ── FULL SHELL: PERSISTENT BOTTOM-UP CR SIDEBAR + 7-STEP WIZARD ──
    wrapper.innerHTML = `
      <div class="aeris-columns" style="flex:1; gap:12px;">
        <aside class="aeris-panel" style="width:295px; flex-shrink:0; justify-content:space-between; gap:8px;">
          <div class="aeris-col-scroll" style="display:flex; flex-direction:column; gap:7px; padding-right:2px;">
            <div class="aeris-card" style="display:flex; align-items:center; gap:9px;">
              <img src="${escHtml(draft.tokenImg || draft.portrait)}" width="44" height="44" style="border-radius:50%; border:2px solid var(--aeris-accent); object-fit:cover; background:#0c0f15;" />
              <div style="min-width:0;">
                <strong style="display:block; color:var(--aeris-accent-strong); font-size:1.0em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(draft.name || "Custom Monster")}</strong>
                <div style="font-size:0.74em; color:var(--aeris-text-muted);">${ev.sizeDef.label} ${ev.typeDef.label} · ${ev.totalHd} HD · ${(draft.alignment || "n").toUpperCase()}</div>
              </div>
            </div>

            <div class="aeris-card" style="text-align:center; border-color:${partyBench.ratingColor}; padding:8px;">
              <div class="aeris-field-label">Bottom-Up Computed CR</div>
              <strong style="font-size:1.65em; color:var(--aeris-accent-strong);">CR ${effectiveDisplayCr}</strong>
              <div style="font-size:0.78em; color:${partyBench.ratingColor}; font-weight:700;">${partyBench.rating} (vs ${partyBench.partySize} PCs, APL ${partyBench.effectiveApl})</div>
              <div style="font-size:0.73em; color:var(--aeris-text-muted); margin-top:3px;">
                ${ev.computedCrRow.xp.toLocaleString()} XP · Def ${ev.defensiveCr} / Off ${ev.offensiveCr}${ev.gearEval.gearCrBonus ? ` / Gear +${ev.gearEval.gearCrBonus}` : ""}
              </div>
            </div>

            <div class="aeris-card" style="font-size:0.77em; display:grid; grid-template-columns: repeat(3, 1fr); gap:4px; text-align:center;">
              <div><div class="aeris-field-label">HP</div><strong style="color:var(--aeris-success);">${ev.scaled.hp}</strong></div>
              <div><div class="aeris-field-label">AC</div><strong>${ev.scaled.ac}</strong></div>
              <div><div class="aeris-field-label">Touch/FF</div><span>${ev.scaled.touchAc}/${ev.scaled.ffAc}</span></div>
              <div><div class="aeris-field-label">High Atk</div><strong>+${ev.scaled.highAtk}</strong></div>
              <div><div class="aeris-field-label">Avg DPR</div><strong>${ev.scaled.dpr}</strong></div>
              <div><div class="aeris-field-label">Save DC</div><strong>${ev.scaled.primaryDc}</strong></div>
              <div><div class="aeris-field-label">Fort</div><span>${ev.scaled.fort >= 0 ? `+${ev.scaled.fort}` : ev.scaled.fort}</span></div>
              <div><div class="aeris-field-label">Ref</div><span>${ev.scaled.ref >= 0 ? `+${ev.scaled.ref}` : ev.scaled.ref}</span></div>
              <div><div class="aeris-field-label">Will</div><span>${ev.scaled.will >= 0 ? `+${ev.scaled.will}` : ev.scaled.will}</span></div>
            </div>

            <div style="display:flex; flex-direction:column; gap:4px;">
              ${stepsMeta.map(s => `
                <button type="button" class="mc-step-nav aeris-tab-btn ${step === s.num ? "active" : ""}" data-step="${s.num}" style="justify-content:flex-start; gap:6px; padding:6px 8px; font-size:0.8em;">
                  <span>${s.icon} ${s.num}. ${s.label}</span>
                </button>
              `).join("")}
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:5px; border-top:1px solid var(--aeris-border); padding-top:7px;">
            <button type="button" id="mc-save-draft-btn" class="aeris-btn-mini" style="padding:6px;">💾 Save Draft</button>
            <button type="button" id="mc-reset-btn" class="aeris-btn-mini" style="padding:5px; color:var(--aeris-danger);">↺ Reset Monster</button>
          </div>
        </aside>

        <main class="aeris-col" style="flex:1;">
          <div class="aeris-panel aeris-col-scroll" style="flex:1; gap:10px;">
            ${bodyHtml}
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:4px;">
            <button type="button" id="mc-prev-step-btn" class="aeris-btn-mini" style="padding:7px 14px;" ${step <= 1 ? "disabled" : ""}>← Previous Step</button>
            <span style="font-size:0.8em; color:var(--aeris-text-muted);">Step ${step} of 7 · Exact Granular ${draft.isD200 ? "D200" : "PF1e"} · Jump to any step anytime</span>
            ${step < 7 ? `<button type="button" id="mc-next-step-btn" class="aeris-btn-primary" style="padding:7px 16px;">Next Step →</button>` : `<span></span>`}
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

  async _openCloneExistingDialog() {
    const worldNpcs = game.actors.filter(a => a.type === "npc").map(a => ({
      name: a.name, img: a.img, cr: a.system?.details?.cr?.base ?? 1, worldId: a.id, pack: ""
    }));
    const actorPacks = Array.from(game.packs.values()).filter(p => p.documentName === "Actor");
    const packEntries = [];
    for (const p of actorPacks) {
      try {
        const idx = await p.getIndex({ fields: ["system.details.cr"] });
        for (const e of idx) {
          if (e.type === "npc") {
            packEntries.push({
              name: e.name, img: e.img || "icons/svg/mystery-man.svg",
              cr: e.system?.details?.cr?.base ?? 1, id: e._id, pack: p.collection,
              packLabel: p.metadata?.label || p.collection
            });
          }
        }
      } catch (e) {}
    }
    const allNpcs = [...worldNpcs, ...packEntries].sort((a, b) => a.name.localeCompare(b.name));

    const dlg = new DialogV2({
      window: { title: "📥 Import Existing Bestiary / World NPC", icon: "fas fa-dragon", resizable: true },
      position: { width: 640, height: 560 },
      classes: ["aeris-workshop-app"],
      content: `
        <div style="display:flex; flex-direction:column; gap:8px; height:440px;">
          <input type="text" id="mc-clone-search" placeholder="🔍 Search ${allNpcs.length} monsters across World &amp; Bestiary compendiums..." style="width:100%;">
          <div id="mc-clone-list" class="aeris-list" style="flex:1; overflow-y:auto;"></div>
        </div>
      `,
      buttons: [{ action: "close", label: "Close" }]
    });

    dlg.addEventListener("render", () => {
      const el = dlg.element;
      if (!el) return;
      const listEl = el.querySelector("#mc-clone-list");
      const searchEl = el.querySelector("#mc-clone-search");
      const draw = () => {
        const q = (searchEl?.value || "").trim().toLowerCase();
        const matches = (q ? allNpcs.filter(n => n.name.toLowerCase().includes(q)) : allNpcs).slice(0, 80);
        listEl.innerHTML = matches.map((m, i) => `
          <div class="aeris-list-row mc-clone-pick" data-i="${i}" style="cursor:pointer;">
            <img src="${escHtml(m.img)}" width="28" height="28" loading="lazy" />
            <div class="aeris-row-main">
              <span class="aeris-row-title">${escHtml(m.name)}</span>
              <span class="aeris-row-sub">CR ${formatCrLabel(m.cr)} · ${m.pack ? escHtml(m.packLabel) : "World Actor"}</span>
            </div>
            <span class="aeris-price-badge">Import</span>
          </div>
        `).join("") || '<div class="aeris-empty-state">No NPC actors found.</div>';

        listEl.querySelectorAll(".mc-clone-pick").forEach(row => {
          row.addEventListener("click", async () => {
            const picked = matches[Number(row.dataset.i)];
            if (!picked) return;
            let doc = null;
            if (picked.worldId) doc = game.actors.get(picked.worldId);
            else if (picked.pack && picked.id) {
              const p = game.packs.get(picked.pack);
              if (p) doc = await p.getDocument(picked.id);
            }
            if (!doc) return;
            const savedDraft = doc.getFlag?.(MODULE_ID, "monsterCreatorDraft");
            if (savedDraft) {
              this.draft = this._ensureGranularDraft(foundry.utils.deepClone(savedDraft));
              this.draft.name = `${doc.name} (Copy)`;
            } else {
              this._hydrateDraftFromActor(doc);
            }
            ui.notifications.info(`📥 Loaded "${doc.name}" into Monster Creator!`);
            await dlg.close();
            this.render();
          });
        });
      };
      searchEl?.addEventListener("input", draw);
      draw();
    });
    dlg.render({ force: true });
  }

  _hydrateDraftFromActor(doc, { keepExactName = false } = {}) {
    const sys = doc.system || {};
    const isSrc10x = Boolean(doc.getFlag?.(MODULE_ID, "rulesetMode") === "d200")
      || Number(sys.abilities?.str?.value || 10) >= 50;
    const conv = (val) => {
      const n = Number(val || 0);
      if (this.draft.isD200 && !isSrc10x) return n * 10;
      if (!this.draft.isD200 && isSrc10x) return Math.round(n / 10);
      return n;
    };

    const racialCls = doc.items?.find(i => i.type === "class" && i.system?.subType === "racial");
    const cTypeRaw = String(racialCls?.system?.creatureType || "magicalBeast");
    this.draft.granular = true;
    this.draft.name = keepExactName ? doc.name : `${doc.name} (Custom)`;
    this.draft.portrait = doc.img || "icons/svg/mystery-man.svg";
    this.draft.tokenImg = doc.prototypeToken?.texture?.src || doc.img || "icons/svg/mystery-man.svg";
    this.draft.tokenScale = Number(doc.prototypeToken?.texture?.scaleX ?? 1);
    this.draft.tokenDisposition = Number(doc.prototypeToken?.disposition ?? -1);
    this.draft.tokenDisplayName = Number(doc.prototypeToken?.displayName ?? 20);
    this.draft.tokenDisplayBars = Number(doc.prototypeToken?.displayBars ?? 20);
    this.draft.tokenLightDim = Number(doc.prototypeToken?.light?.dim ?? 0);
    this.draft.tokenLightBright = Number(doc.prototypeToken?.light?.bright ?? 0);
    this.draft.tokenLightColor = doc.prototypeToken?.light?.color || "#ffbb55";
    this.draft.actorLink = Boolean(doc.prototypeToken?.actorLink);
    this.draft.creatureType = CREATURE_TYPES[cTypeRaw] ? cTypeRaw : "magicalBeast";
    this.draft.size = SIZE_DATA[sys.traits?.size] ? sys.traits.size : "med";
    this.draft.alignment = sys.details?.alignment || "n";
    this.draft.racialHd = Math.max(1, Number(racialCls?.system?.level || 1));

    for (const k of ["str", "dex", "con", "int", "wis", "cha"]) {
      const raw = sys.abilities?.[k]?.value;
      if (raw === null || raw === undefined) {
        if (k === "int") this.draft.isMindless = true;
      } else {
        this.draft.abilities[k] = Math.max(1, conv(raw));
      }
    }

    const natRaw = Number(sys.attributes?.ac?.normal?.natural ?? sys.attributes?.naturalAC ?? 0);
    this.draft.naturalAc = Number.isFinite(natRaw) ? conv(natRaw) : 0;
    this.draft.speeds.land = Number(sys.attributes?.speed?.land?.base ?? 30);
    this.draft.speeds.fly = Number(sys.attributes?.speed?.fly?.base ?? 0);
    this.draft.speeds.swim = Number(sys.attributes?.speed?.swim?.base ?? 0);
    this.draft.speeds.climb = Number(sys.attributes?.speed?.climb?.base ?? 0);
    this.draft.speeds.burrow = Number(sys.attributes?.speed?.burrow?.base ?? 0);

    const atkItems = doc.items?.filter(i => i.type === "attack") || [];
    if (atkItems.length > 0) {
      this.draft.attacks = atkItems.slice(0, 6).map(a => {
        const acts = Array.isArray(a.system?.actions) ? a.system.actions : Object.values(a.system?.actions || {});
        const firstAct = acts[0] || {};
        const dieStr = String(firstAct.damage?.parts?.[0]?.formula || "1d6").replace(/d(\d+)/i, (m, f) => {
          const fn = Number(f);
          return `d${fn >= 40 && fn % 10 === 0 ? fn / 10 : fn}`;
        });
        return {
          id: foundry.utils.randomID(6), name: a.name, medDie: "1d6", customDie: dieStr,
          count: 1, primary: a.system?.primaryAttack !== false, isWeapon: a.system?.subType === "weapon",
          isRanged: firstAct.actionType === "rwak", isTouch: Boolean(firstAct.touch),
          dmgType: "B/P/S", enh: Number(a.system?.enh || 0), extraAtk: 0, extraDmg: 0, bonusDice: "",
          img: a.img || "icons/creatures/abilities/fang-tooth-blood-red.webp"
        };
      });
    }

    const nonRacialClasses = doc.items?.filter(i => i.type === "class" && i.system?.subType !== "racial") || [];
    this.draft.classLevels = nonRacialClasses.map(c => ({
      ...estimateClassMeta(c), levels: Math.max(1, Number(c.system?.level || 1)), isCustom: true
    }));
    this.draft.lore.description = String(sys.details?.biography?.value || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 1200);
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

    const scale = this.draft.isD200 ? 10 : 1;

    // Wizard Step Navigation
    const goToStep = (nextStep) => {
      this.step = Math.max(1, Math.min(7, nextStep));
      this.render();
    };
    root.querySelectorAll(".mc-step-nav").forEach(btn => btn.addEventListener("click", () => goToStep(Number(btn.dataset.step))));
    root.querySelector("#mc-prev-step-btn")?.addEventListener("click", () => goToStep(this.step - 1));
    root.querySelector("#mc-next-step-btn")?.addEventListener("click", () => goToStep(this.step + 1));
    root.querySelector("#mc-save-draft-btn")?.addEventListener("click", () => this._saveDraft({ silent: false }));
    root.querySelector("#mc-reset-btn")?.addEventListener("click", async () => {
      const ok = await DialogV2.confirm({ window: { title: "Reset Monster Creator?" }, content: "<p>Clear all choices and start a fresh custom monster?</p>" });
      if (!ok) return;
      this.editActor = null;
      this.draft = this._createDefaultDraft();
      this.step = 1;
      await game.user.unsetFlag(MODULE_ID, "monsterCreatorDraft");
      this.render();
    });

    // ── Step 1 Listeners ──
    const openImgPicker = (currentPath, onPicked) => {
      const FP = foundry.applications?.apps?.FilePicker?.implementation || globalThis.FilePicker;
      if (!FP) return ui.notifications.warn("FilePicker unavailable; paste an image URL.");
      new FP({ type: "image", current: currentPath || "", callback: onPicked }).render(true);
    };
    root.querySelector("#mc-pick-portrait")?.addEventListener("click", () => openImgPicker(this.draft.portrait, (path) => {
      if (this.draft.tokenImg === this.draft.portrait) this.draft.tokenImg = path;
      this.draft.portrait = path;
      this.render();
    }));
    root.querySelector("#mc-pick-token")?.addEventListener("click", () => openImgPicker(this.draft.tokenImg, (path) => {
      this.draft.tokenImg = path;
      this.render();
    }));
    root.querySelector("#mc-portrait-url")?.addEventListener("input", e => {
      this.draft.portrait = e.target.value;
      const p = root.querySelector("#mc-portrait-prev");
      if (p && e.target.value) p.src = e.target.value;
    });
    root.querySelector("#mc-token-url")?.addEventListener("input", e => {
      this.draft.tokenImg = e.target.value;
      const p = root.querySelector("#mc-token-prev");
      if (p && e.target.value) p.src = e.target.value;
    });
    root.querySelector("#mc-token-disp")?.addEventListener("change", e => { this.draft.tokenDisposition = Number(e.target.value); });
    root.querySelector("#mc-token-scale")?.addEventListener("change", e => { this.draft.tokenScale = Number(e.target.value) || 1; });
    root.querySelector("#mc-token-dname")?.addEventListener("change", e => { this.draft.tokenDisplayName = Number(e.target.value); });
    root.querySelector("#mc-token-dbars")?.addEventListener("change", e => { this.draft.tokenDisplayBars = Number(e.target.value); });
    root.querySelector("#mc-token-ldim")?.addEventListener("change", e => { this.draft.tokenLightDim = Math.max(0, Number(e.target.value) || 0); });
    root.querySelector("#mc-token-lbright")?.addEventListener("change", e => { this.draft.tokenLightBright = Math.max(0, Number(e.target.value) || 0); });
    root.querySelector("#mc-token-lcolor")?.addEventListener("input", e => { this.draft.tokenLightColor = e.target.value || "#ffbb55"; });
    root.querySelector("#mc-actor-link")?.addEventListener("change", e => { this.draft.actorLink = e.target.checked; });
    root.querySelector("#mc-push-live-token-btn")?.addEventListener("click", async (evBtn) => {
      const btn = evBtn.currentTarget;
      btn.disabled = true;
      try {
        const evNow = evaluateMonsterDraft(this.draft);
        const dvVal = Math.max(0, Number(this.draft.senses?.darkvision || 0), Number(evNow.typeDef?.darkvision || 0));
        const protoPayload = {
          name: this.draft.name?.trim() || "Custom Monster",
          actorLink: Boolean(this.draft.actorLink),
          disposition: Number(this.draft.tokenDisposition ?? -1),
          displayName: Number(this.draft.tokenDisplayName ?? 20),
          displayBars: Number(this.draft.tokenDisplayBars ?? 20),
          bar1: { attribute: "attributes.hp" },
          width: evNow.sizeDef.tokenDim,
          height: evNow.sizeDef.tokenDim,
          texture: {
            src: this.draft.tokenImg || this.draft.portrait || "icons/svg/mystery-man.svg",
            scaleX: Number(this.draft.tokenScale || 1),
            scaleY: Number(this.draft.tokenScale || 1)
          },
          sight: {
            enabled: true,
            range: dvVal > 0 ? dvVal : 0,
            visionMode: dvVal > 0 ? "darkvision" : "basic"
          },
          light: {
            dim: Math.max(0, Number(this.draft.tokenLightDim || 0)),
            bright: Math.max(0, Number(this.draft.tokenLightBright || 0)),
            color: this.draft.tokenLightColor || "#ffbb55"
          }
        };
        if (this.editActor && !this.editActor.isToken) {
          try { if (typeof pf1?.migrations?.migrateActor === "function") await pf1.migrations.migrateActor(this.editActor); } catch (e) {}
          await this.editActor.update({
            name: protoPayload.name,
            img: this.draft.portrait || this.editActor.img,
            prototypeToken: protoPayload
          });
        }
        const count = await syncLiveCanvasTokensForMonster(this.editActor, protoPayload, this.editTokenDoc);
        ui.notifications.info(`🔄 Pushed token edits live (${count} active canvas token${count === 1 ? "" : "s"} updated)!`);
      } catch (err) {
        ui.notifications.error(`Live token sync failed: ${err.message}`);
      } finally {
        btn.disabled = false;
      }
    });
    root.querySelector("#mc-import-existing-btn")?.addEventListener("click", () => this._openCloneExistingDialog());
    root.querySelector("#mc-seed-cr")?.addEventListener("change", e => { this.seedCrChoice = Number(e.target.value); });
    root.querySelector("#mc-seed-btn")?.addEventListener("click", () => {
      snapMonsterDraftToTargetCr(this.draft, this.seedCrChoice);
      ui.notifications.info(`Seeded starter chassis around CR ${formatCrLabel(this.seedCrChoice)} — customize freely!`);
      this.render();
    });
    root.querySelector("#mc-name")?.addEventListener("input", e => { this.draft.name = e.target.value; });
    root.querySelector("#mc-d200-mode")?.addEventListener("change", e => {
      convertDraftScale(this.draft, e.target.checked);
      this.render();
    });
    root.querySelector("#mc-type")?.addEventListener("change", e => {
      this.draft.creatureType = e.target.value;
      const tDef = CREATURE_TYPES[e.target.value];
      if (tDef?.mindlessDefault) this.draft.isMindless = true;
      if (tDef?.darkvision) this.draft.senses.darkvision = Math.max(this.draft.senses.darkvision, tDef.darkvision);
      this.render();
    });
    root.querySelector("#mc-size")?.addEventListener("change", e => { this.draft.size = e.target.value; this.render(); });
    root.querySelector("#mc-role")?.addEventListener("change", e => { this.draft.role = e.target.value; this.render(); });
    root.querySelector("#mc-rhd")?.addEventListener("change", e => { this.draft.racialHd = Math.max(1, parseInt(e.target.value, 10) || 1); this.render(); });
    root.querySelector("#mc-align")?.addEventListener("change", e => { this.draft.alignment = e.target.value; this.render(); });
    root.querySelector("#mc-rarity")?.addEventListener("change", e => { this.draft.rarity = e.target.value; this.render(); });
    root.querySelectorAll(".mc-speed").forEach(inp => inp.addEventListener("change", () => {
      this.draft.speeds[inp.dataset.k] = Math.max(0, parseInt(inp.value, 10) || 0);
    }));
    root.querySelector("#mc-fly-man")?.addEventListener("change", e => { this.draft.speeds.flyManeuverability = e.target.value; });
    root.querySelectorAll(".mc-subtype-chip").forEach(btn => btn.addEventListener("click", () => {
      const st = btn.dataset.st;
      const set = new Set(this.draft.subtypes || []);
      if (set.has(st)) set.delete(st);
      else set.add(st);
      this.draft.subtypes = Array.from(set);
      this.render();
    }));

    // ── Step 2 Listeners (Race, Classes, Templates) ──
    root.querySelector("#mc-race-search")?.addEventListener("input", e => { this.raceSearch = e.target.value; this.render(); });
    root.querySelectorAll(".mc-pick-race-btn").forEach(btn => btn.addEventListener("click", async () => {
      const doc = await CompendiumCache.getDocument(btn.dataset.pack, btn.dataset.id);
      if (!doc) return;
      const { mods, hasFlexPlus2 } = parseRaceAbilityMods(doc);
      const isPowerful = /\b(drow noble|gargoyle|centaur|kasatha|trox|drider|svirfneblin|munavri)\b/i.test(doc.name);
      this.draft.specialRace = {
        id: doc.id, pack: btn.dataset.pack, name: doc.name, img: doc.img,
        rp: isPowerful ? 25 : 10, mods, hasFlexPlus2, flexAbility: hasFlexPlus2 ? "str" : "", isCustom: false
      };
      if (doc.system?.size && SIZE_DATA[doc.system.size]) this.draft.size = doc.system.size;
      this.render();
    }));
    root.querySelector("#mc-custom-race-btn")?.addEventListener("click", () => {
      this.draft.specialRace = { isCustom: true, name: "Custom Monster Heritage", rp: 20, mods: { str: 2, dex: 0, con: 2, int: 0, wis: 0, cha: 0 }, hasFlexPlus2: false, flexAbility: "" };
      this.render();
    });
    root.querySelector("#mc-clear-race-btn")?.addEventListener("click", () => { this.draft.specialRace = null; this.render(); });
    root.querySelector("#mc-race-rp")?.addEventListener("change", e => { if (this.draft.specialRace) this.draft.specialRace.rp = Math.max(5, parseInt(e.target.value, 10) || 10); this.render(); });
    root.querySelector("#mc-race-flex")?.addEventListener("change", e => { if (this.draft.specialRace) this.draft.specialRace.flexAbility = e.target.value; this.render(); });

    root.querySelector("#mc-replace-rhd")?.addEventListener("change", e => { this.draft.replaceRacialHdWithClass = e.target.checked; this.render(); });
    root.querySelector("#mc-cls-search")?.addEventListener("input", e => { this.classSearch = e.target.value; this.render(); });
    root.querySelectorAll(".mc-add-cls-row").forEach(row => row.addEventListener("click", async () => {
      const existing = this.draft.classLevels.find(c => c.id === row.dataset.id && c.pack === row.dataset.pack);
      if (existing) { existing.levels = Math.min(20, existing.levels + 1); this.render(); return; }
      const doc = await CompendiumCache.getDocument(row.dataset.pack, row.dataset.id);
      if (!doc) return;
      const meta = estimateClassMeta(doc);
      meta.pack = row.dataset.pack;
      this.draft.classLevels.push(meta);
      if (this.draft.creatureType === "humanoid" && this.draft.racialHd <= 1) this.draft.replaceRacialHdWithClass = true;
      this.render();
    }));
    root.querySelectorAll(".mc-cls-dec").forEach(btn => btn.addEventListener("click", () => { const ce = this.draft.classLevels[Number(btn.dataset.idx)]; if (ce) ce.levels = Math.max(1, ce.levels - 1); this.render(); }));
    root.querySelectorAll(".mc-cls-inc").forEach(btn => btn.addEventListener("click", () => { const ce = this.draft.classLevels[Number(btn.dataset.idx)]; if (ce) ce.levels = Math.min(20, ce.levels + 1); this.render(); }));
    root.querySelectorAll(".mc-cls-key").forEach(sel => sel.addEventListener("change", () => { const ce = this.draft.classLevels[Number(sel.dataset.idx)]; if (ce) ce.forceKey = sel.value === "key" ? true : sel.value === "nonkey" ? false : null; this.render(); }));
    root.querySelectorAll(".mc-del-cls-btn").forEach(btn => btn.addEventListener("click", () => { this.draft.classLevels.splice(Number(btn.dataset.idx), 1); this.render(); }));
    root.querySelectorAll(".mc-tpl-cb").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(this.draft.templates || []);
      if (cb.checked) set.add(cb.dataset.tid); else set.delete(cb.dataset.tid);
      this.draft.templates = Array.from(set);
      this.render();
    }));

    // ── Step 3 Listeners (EXACT NON-ROUNDING GRANULAR INPUTS!) ──
    root.querySelector("#mc-apply-elite-btn")?.addEventListener("click", () => {
      const roleOrder = this.draft.role === "spell" ? ["cha", "int", "con", "dex", "wis", "str"]
        : this.draft.role === "skill" ? ["dex", "int", "con", "str", "wis", "cha"]
          : ["str", "con", "dex", "wis", "int", "cha"];
      [4, 4, 2, 2, 0, -2].forEach((d, i) => {
        const ab = roleOrder[i];
        this.draft.abilities[ab] = Math.max(1, Number(this.draft.abilities[ab] ?? (10 * scale)) + (d * scale));
      });
      this.render();
    });
    root.querySelector("#mc-apply-heroic-btn")?.addEventListener("click", () => {
      const roleOrder = this.draft.role === "spell" ? ["cha", "int", "con", "dex", "wis", "str"]
        : this.draft.role === "skill" ? ["dex", "int", "con", "str", "wis", "cha"]
          : ["str", "con", "dex", "wis", "cha", "int"];
      [15, 14, 13, 12, 10, 8].forEach((v, i) => { this.draft.abilities[roleOrder[i]] = v * scale; });
      this.render();
    });
    root.querySelector("#mc-mindless")?.addEventListener("change", e => { this.draft.isMindless = e.target.checked; this.render(); });
    root.querySelectorAll(".mc-ab-inp").forEach(inp => inp.addEventListener("change", () => {
      const parsed = parseInt(inp.value, 10);
      if (Number.isFinite(parsed)) this.draft.abilities[inp.dataset.ab] = Math.max(1, parsed);
      this.render();
    }));
    root.querySelectorAll(".mc-exact-num").forEach(inp => inp.addEventListener("change", () => {
      const parsed = parseInt(inp.value, 10);
      if (Number.isFinite(parsed)) this.draft[inp.dataset.k] = inp.dataset.k === "bonusHp" ? parsed : Math.max(0, parsed);
      this.render();
    }));
    root.querySelectorAll(".mc-save-bonus").forEach(inp => inp.addEventListener("change", () => {
      const parsed = parseInt(inp.value, 10);
      if (Number.isFinite(parsed)) this.draft.saveBonus[inp.dataset.k] = parsed;
      this.render();
    }));
    root.querySelector("#mc-dr-bypass")?.addEventListener("input", e => { this.draft.drBypass = e.target.value; });
    root.querySelector("#mc-regen-bypass")?.addEventListener("input", e => { this.draft.regenBypass = e.target.value; });
    root.querySelector("#mc-sr-en")?.addEventListener("change", e => { this.draft.srEnabled = e.target.checked; this.render(); });
    root.querySelector("#mc-imm")?.addEventListener("input", e => { this.draft.immunities = e.target.value; });
    root.querySelector("#mc-res")?.addEventListener("input", e => { this.draft.resistances = e.target.value; });
    root.querySelector("#mc-vuln")?.addEventListener("input", e => { this.draft.vulnerabilities = e.target.value; });
    root.querySelector("#mc-lang")?.addEventListener("input", e => { this.draft.languages = e.target.value; });
    root.querySelectorAll(".mc-sense").forEach(inp => inp.addEventListener("change", () => { this.draft.senses[inp.dataset.k] = Math.max(0, parseInt(inp.value, 10) || 0); }));
    root.querySelector("#mc-llv")?.addEventListener("change", e => { this.draft.senses.lowLight = e.target.checked; });
    root.querySelector("#mc-sense-custom")?.addEventListener("input", e => { this.draft.senses.custom = e.target.value; });

    // ── Step 4 Listeners (Gear, Magic Items, Attacks & Spells) ──
    root.querySelectorAll(".mc-gear-subtab").forEach(btn => btn.addEventListener("click", () => { this.gearTab = btn.dataset.gt; this.render(); }));
    root.querySelector("#mc-gear-comp-search")?.addEventListener("input", e => { this.gearCompSearch = e.target.value; this.render(); });
    root.querySelectorAll(".mc-role-kit-btn").forEach(btn => btn.addEventListener("click", () => {
      const evNow = evaluateMonsterDraft(this.draft);
      this.draft.gear = buildRoleGearKit(btn.dataset.kit, evNow.totalHd);
      ui.notifications.info(`🎒 Equipped ${btn.textContent} kit scaled for ${evNow.totalHd} HD!`);
      this.render();
    }));
    root.querySelector("#mc-clear-gear-btn")?.addEventListener("click", () => { this.draft.gear = []; this.render(); });
    root.querySelectorAll(".mc-add-gear-preset").forEach(btn => btn.addEventListener("click", () => {
      const p = MAGIC_GEAR_PRESETS.find(x => x.id === btn.dataset.pid);
      if (!p) return;
      this.draft.gear.push({ ...foundry.utils.deepClone(p), uid: foundry.utils.randomID(6), equipped: true });
      this.render();
    }));
    root.querySelectorAll(".mc-add-comp-gear").forEach(row => row.addEventListener("click", () => {
      const rawType = row.dataset.type;
      const kind = rawType === "weapon" ? "weapon" : rawType === "consumable" ? "consumable" : /shield/i.test(row.dataset.name) ? "shield" : /plate|mail|leather|hide|armor|breastplate/i.test(row.dataset.name) ? "armor" : "magic";
      this.draft.gear.push({
        uid: foundry.utils.randomID(6),
        pack: row.dataset.pack,
        docId: row.dataset.id,
        kind,
        name: row.dataset.name,
        img: row.dataset.img,
        basePrice: Number(row.dataset.price || 50),
        priceOverride: kind === "magic" || kind === "consumable" ? Number(row.dataset.price || 500) : 0,
        die: "1d8",
        acBase: kind === "shield" ? 2 : 4,
        enh: 0,
        qualities: [],
        equipped: true
      });
      this.render();
    }));
    root.querySelectorAll(".mc-gear-eq").forEach(cb => cb.addEventListener("change", () => { const g = this.draft.gear[Number(cb.dataset.idx)]; if (g) g.equipped = cb.checked; this.render(); }));
    root.querySelectorAll(".mc-gear-enh").forEach(sel => sel.addEventListener("change", () => { const g = this.draft.gear[Number(sel.dataset.idx)]; if (g) g.enh = Number(sel.value) || 0; this.render(); }));
    root.querySelectorAll(".mc-gear-tier").forEach(sel => sel.addEventListener("change", () => { const g = this.draft.gear[Number(sel.dataset.idx)]; if (g) g.tier = Number(sel.value) || 1; this.render(); }));
    root.querySelectorAll(".mc-gear-qual").forEach(btn => btn.addEventListener("click", () => {
      const g = this.draft.gear[Number(btn.dataset.idx)];
      if (!g) return;
      g.qualities = Array.isArray(g.qualities) ? g.qualities : [];
      const qid = btn.dataset.qid;
      if (g.qualities.includes(qid)) g.qualities = g.qualities.filter(x => x !== qid);
      else {
        g.qualities.push(qid);
        if (!g.enh || g.enh < 1) g.enh = 1; // PF1e rule: weapon must be at least +1 before adding qualities
      }
      this.render();
    }));
    root.querySelectorAll(".mc-del-gear-btn").forEach(btn => btn.addEventListener("click", () => { this.draft.gear.splice(Number(btn.dataset.idx), 1); this.render(); }));

    root.querySelector("#mc-multiattack")?.addEventListener("change", e => { this.draft.hasMultiattack = e.target.checked; this.render(); });
    root.querySelectorAll(".mc-add-atk-preset").forEach(btn => btn.addEventListener("click", () => {
      const p = NATURAL_ATTACK_PRESETS.find(x => x.id === btn.dataset.pid);
      if (!p) return;
      this.draft.attacks.push({ ...p, id: foundry.utils.randomID(6), enh: 0, extraAtk: 0, extraDmg: 0, bonusDice: "", customDie: "", notes: "" });
      this.render();
    }));
    root.querySelectorAll(".mc-atk-field").forEach(el => el.addEventListener("change", () => {
      const atk = this.draft.attacks[Number(el.dataset.idx)];
      if (!atk) return;
      const f = el.dataset.f;
      if (f === "primary") atk.primary = el.value === "true";
      else if (["count", "extraAtk", "extraDmg"].includes(f)) {
        const v = parseInt(el.value, 10);
        if (Number.isFinite(v)) atk[f] = f === "count" ? Math.max(1, v) : v;
      } else atk[f] = el.value;
      this.render();
    }));
    root.querySelectorAll(".mc-del-atk-btn").forEach(btn => btn.addEventListener("click", () => { this.draft.attacks.splice(Number(btn.dataset.idx), 1); this.render(); }));

    root.querySelector("#mc-cast-en")?.addEventListener("change", e => { this.draft.spellcasting.enabled = e.target.checked; this.render(); });
    root.querySelector("#mc-cast-cl")?.addEventListener("change", e => { this.draft.spellcasting.cl = Math.max(1, parseInt(e.target.value, 10) || 1); this.render(); });
    root.querySelector("#mc-cast-maxsl")?.addEventListener("change", e => { this.draft.spellcasting.highestSpellLevel = Math.max(0, Math.min(9, parseInt(e.target.value, 10) || 0)); this.render(); });
    root.querySelector("#mc-cast-ab")?.addEventListener("change", e => { this.draft.spellcasting.ability = e.target.value; });
    root.querySelector("#mc-spell-search")?.addEventListener("input", e => { this.spellSearch = e.target.value; this.render(); });
    root.querySelectorAll(".mc-add-spell-row").forEach(row => row.addEventListener("click", () => {
      if (this.draft.spellcasting.spells.some(s => s.id === row.dataset.id)) return;
      this.draft.spellcasting.spells.push({ id: row.dataset.id, pack: row.dataset.pack, name: row.dataset.name });
      this.render();
    }));
    root.querySelectorAll(".mc-del-spell-btn").forEach(btn => btn.addEventListener("click", () => { this.draft.spellcasting.spells.splice(Number(btn.dataset.idx), 1); this.render(); }));

    // ── Step 5 Listeners (Abilities & Boss Actions) ──
    root.querySelectorAll(".mc-boss-cb").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(this.draft.bossUpgrades || []);
      if (cb.checked) set.add(cb.dataset.bid); else set.delete(cb.dataset.bid);
      this.draft.bossUpgrades = Array.from(set);
      this.render();
    }));
    root.querySelector("#mc-ab-search")?.addEventListener("input", e => { this.abilitySearch = e.target.value; this.render(); });
    root.querySelector("#mc-ab-cat")?.addEventListener("change", e => { this.abilityCatFilter = e.target.value; this.render(); });
    root.querySelector("#mc-ab-src")?.addEventListener("change", e => { this.abilitySourceFilter = e.target.value; this.render(); });
    root.querySelectorAll(".mc-ab-cb").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(this.draft.abilityIds || []);
      if (cb.checked) set.add(cb.dataset.aid); else set.delete(cb.dataset.aid);
      this.draft.abilityIds = Array.from(set);
      this.render();
    }));
    root.querySelector("#mc-add-cab-btn")?.addEventListener("click", () => {
      const name = root.querySelector("#mc-cab-name")?.value?.trim();
      if (!name) return ui.notifications.warn("Enter a custom ability name.");
      this.draft.customAbilities.push({
        name,
        abilityType: root.querySelector("#mc-cab-type")?.value || "su",
        crCost: Number(root.querySelector("#mc-cab-cr")?.value || 0.5),
        description: root.querySelector("#mc-cab-desc")?.value?.trim() || ""
      });
      this.render();
    });
    root.querySelectorAll(".mc-del-cab-btn").forEach(btn => btn.addEventListener("click", () => { this.draft.customAbilities.splice(Number(btn.dataset.idx), 1); this.render(); }));

    // ── Step 6 Listeners (Granular Skills, Feats & Lore) ──
    root.querySelector("#mc-autofill-sf-btn")?.addEventListener("click", () => {
      const evNow = evaluateMonsterDraft(this.draft);
      const roleSkills = this.draft.role === "spell" ? ["spl", "kar", "per", "sen", "kpl"]
        : this.draft.role === "skill" ? ["ste", "per", "acr", "blf", "sen"]
          : ["per", "int", "clm", "swm", "sur"];
      let rem = evNow.scaled.skillPoints;
      const cap = evNow.totalHd * scale;
      this.draft.skillRanks = {};
      for (const sk of roleSkills) {
        if (rem <= 0) break;
        const put = Math.min(cap, rem);
        this.draft.skillRanks[sk] = put;
        rem -= put;
      }
      const roleFeatNames = this.draft.role === "spell"
        ? ["Improved Initiative", "Toughness", "Combat Casting", "Spell Focus", "Iron Will"]
        : this.draft.role === "skill"
          ? ["Weapon Finesse", "Improved Initiative", "Dodge", "Mobility", "Toughness"]
          : ["Power Attack", "Toughness", "Improved Initiative", "Iron Will", "Weapon Focus"];
      const needed = Math.max(0, evNow.totalFeatsExpected - this.draft.feats.length);
      let added = 0;
      for (const fname of roleFeatNames) {
        if (added >= needed) break;
        if (this.draft.feats.some(f => f.name.toLowerCase() === fname.toLowerCase())) continue;
        const hit = this.compendiumFeats.find(f => f.name.toLowerCase() === fname.toLowerCase());
        if (hit) {
          this.draft.feats.push({ id: hit._id, pack: hit._packCollection, name: hit.name });
          added++;
        }
      }
      ui.notifications.info("⚡ Auto-filled iconic role skills & feats!");
      this.render();
    });
    root.querySelectorAll(".mc-sk-inp").forEach(inp => inp.addEventListener("change", () => {
      const parsed = parseInt(inp.value, 10);
      if (Number.isFinite(parsed)) this.draft.skillRanks[inp.dataset.id] = Math.max(0, parsed);
      this.render();
    }));
    root.querySelector("#mc-feat-search")?.addEventListener("input", e => { this.featSearch = e.target.value; this.render(); });
    root.querySelectorAll(".mc-add-feat-row").forEach(row => row.addEventListener("click", () => {
      if (this.draft.feats.some(f => f.id === row.dataset.id)) return;
      this.draft.feats.push({ id: row.dataset.id, pack: row.dataset.pack, name: row.dataset.name });
      this.render();
    }));
    root.querySelectorAll(".mc-del-feat-btn").forEach(btn => btn.addEventListener("click", () => { this.draft.feats.splice(Number(btn.dataset.idx), 1); this.render(); }));
    root.querySelectorAll(".mc-lore-inp").forEach(el => el.addEventListener("input", () => { this.draft.lore[el.dataset.k] = el.value; }));

    // ── Step 7 Listeners (Party Benchmark & Export) ──
    root.querySelectorAll(".mc-pmode-btn").forEach(btn => btn.addEventListener("click", () => { this.partyMode = btn.dataset.pm; this.render(); }));
    root.querySelectorAll(".mc-party-actor-cb").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(this.selectedPartyActorIds);
      if (cb.checked) set.add(cb.dataset.aid); else set.delete(cb.dataset.aid);
      this.selectedPartyActorIds = Array.from(set);
      this.render();
    }));
    root.querySelector("#mc-sim-size")?.addEventListener("change", e => { this.simSize = Math.max(1, Math.min(8, parseInt(e.target.value, 10) || 4)); this.render(); });
    root.querySelector("#mc-sim-apl")?.addEventListener("change", e => { this.simApl = Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 5)); this.render(); });
    root.querySelector("#mc-sim-power")?.addEventListener("change", e => { this.simPower = e.target.value; this.render(); });

    root.querySelector("#mc-target-pack")?.addEventListener("change", e => { this.targetPackCollection = e.target.value; });
    root.querySelector("#mc-also-world")?.addEventListener("change", e => { this.alsoAddToWorldActors = e.target.checked; });
    root.querySelector("#mc-open-sheet")?.addEventListener("change", e => { this.openSheetAfter = e.target.checked; });
    root.querySelector("#mc-manual-cr")?.addEventListener("change", e => { this.draft.manualCrOverride = e.target.value === "" ? "" : Number(e.target.value); this.render(); });
    root.querySelector("#mc-new-pack-btn")?.addEventListener("click", async () => {
      const label = await DialogV2.prompt({
        window: { title: "Create New Unlocked Monster Compendium" },
        content: `<div class="form-group"><label>Compendium Title</label><input type="text" name="packLabel" value="Custom Bestiary" autofocus /></div>`,
        ok: { label: "Create Compendium", callback: (ev, btn, dlg) => dlg.element.querySelector('[name="packLabel"]')?.value?.trim() || "" }
      });
      if (!label) return;
      try {
        const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || `bestiary-${Date.now()}`;
        const pack = await ensureUnlockedActorCompendium({ name: slug, label });
        this.targetPackCollection = pack.collection;
        ui.notifications.info(`📚 Created unlocked compendium "${pack.metadata?.label || label}"!`);
        this.render();
      } catch (err) {
        ui.notifications.error(`Could not create compendium: ${err.message}`);
      }
    });

    const runExport = async (btn, updateInPlace) => {
      btn.disabled = true;
      const origTxt = btn.textContent;
      btn.textContent = "⏳ Forging Monster...";
      try {
        const evNow = evaluateMonsterDraft(this.draft);
        const { bench } = this._getPartyBenchmark(evNow);
        const res = await createOrUpdateMonsterFromDraft(this.draft, {
          targetPackCollection: this.targetPackCollection,
          alsoAddToWorldActors: this.alsoAddToWorldActors,
          openSheetAfter: this.openSheetAfter,
          partyBench: bench,
          updateExistingActor: updateInPlace ? this.editActor : null,
          specificTokenDoc: updateInPlace ? this.editTokenDoc : null
        });
        const packLabel = res.pack ? `"${res.pack.metadata?.label || res.pack.collection}"` : "World Actors";
        const tokNote = res.liveTokensSynced ? ` (+ ${res.liveTokensSynced} live canvas token${res.liveTokensSynced === 1 ? "" : "s"} synced)` : "";
        ui.notifications.info(`🐉 ${res.updated ? "Updated" : "Created"} "${this.draft.name}" (CR ${formatCrLabel(res.finalCr)}) in ${packLabel}${tokNote}!`);
        btn.disabled = false;
        btn.textContent = origTxt;
        this.render();
      } catch (err) {
        console.error(`[${MODULE_ID}] Monster export failed:`, err);
        ui.notifications.error(`Monster export failed: ${err.message}`);
        btn.disabled = false;
        btn.textContent = origTxt;
      }
    };

    root.querySelector("#mc-create-btn")?.addEventListener("click", e => runExport(e.currentTarget, false));
    root.querySelector("#mc-update-existing-btn")?.addEventListener("click", e => runExport(e.currentTarget, true));
  }
}

/**
 * Injects a GM-only "Edit in Monster Creator" button into the window header of ANY NPC Actor
 * or unlinked Token sheet for seamless round-trip & live canvas token editing!
 */
export function injectMonsterCreatorEditButton(app, html) {
  if (!game.user?.isGM) return;
  const actor = app?.actor || app?.document;
  if (!actor || actor.type !== "npc") return;

  const root = html instanceof HTMLElement ? html : html?.[0] || app?.element;
  if (!root || root.querySelector(".aeris-edit-monster-btn")) return;

  const headerControls = root.querySelector(".window-header .header-control")?.parentElement
    || root.querySelector(".window-header");
  if (!headerControls) return;

  const isCustom = Boolean(actor.getFlag?.(MODULE_ID, "createdViaMonsterCreator"));
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control aeris-edit-monster-btn";
  btn.title = isCustom
    ? "Re-open in GM Monster Creator (Round-Trip & Live Token Edit)"
    : "Open in GM Monster Creator (Edit Stats & Live Canvas Token)";
  btn.innerHTML = `<i class="fas fa-dragon"></i>`;
  btn.style.color = "#e6b85c";
  btn.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    openMonsterCreator({ editActor: actor, editTokenDoc: app?.token || actor?.token || null });
  });

  const closeBtn = headerControls.querySelector('[data-action="close"], .close');
  if (closeBtn) headerControls.insertBefore(btn, closeBtn);
  else headerControls.appendChild(btn);
}

export function openMonsterCreator(options = {}) {
  if (!game.user.isGM) {
    ui.notifications.warn("The Monster Creator is a GM-only tool.");
    return null;
  }
  const app = new MonsterCreatorApp(options);
  app.render({ force: true });
  return app;
}
