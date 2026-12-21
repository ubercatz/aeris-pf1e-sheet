/**
 * @file scripts/monster-creator.mjs
 * GM-Only Pathfinder 1e / D200 Monster Creator & Bestiary CR Calculator (Foundry v14 + PF1e v12.1)
 *
 * Features:
 * - Strictly GM-only access (guarded across UI, HUD, settings menu, and API).
 * - Exports directly into an auto-created unlocked World Actor Compendium
 *   (`PF1e D200 Custom Bestiary`) OR any unlocked Actor Compendium of the GM's choice
 *   (with on-the-fly "+ New Compendium" creation & optional World Actors copy).
 * - Bestiary Appendix 1 CR Calculator with live Defensive/Offensive CR, Ability/Template CR,
 *   Special Race RP CR, and Humanoid / Non-Humanoid Key vs Non-Key Class Level Advancement CR.
 * - 100+ Paizo UMR & 3PP Abilities + 24+ Templates + Custom Ability Builder.
 * - Portrait & Token pickers with automatic Size-to-Grid scaling, Rich Lore/Tactics/Ecology,
 *   and Bestiary Monster Cloning/Import.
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
  scaleNaturalDieBySize,
  formatCrLabel,
  isClassKeyForRole,
  isNpcClassName,
  evaluateMonsterDraft,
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
    forceKey: null // null = auto by role, true = force key, false = force non-key
  };
}

// ─── COMPENDIUM MANAGEMENT (UNLOCKED WORLD ACTOR COMPENDIUMS) ───────────────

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

// ─── PF1E V12.1 ACTOR DOCUMENT BUILDER & COMPENDIUM EXPORTER ────────────────

export async function createMonsterFromDraft(draft, {
  targetPackCollection = "__default__",
  alsoAddToWorldActors = false,
  openSheetAfter = true
} = {}) {
  if (!game.user.isGM) throw new Error("Only the Gamemaster can create monsters.");

  const ev = evaluateMonsterDraft(draft);
  const isD200 = ev.isD200;
  const scale = ev.scale;
  const finalCr = draft.manualCrOverride !== "" && draft.manualCrOverride !== null && draft.manualCrOverride !== undefined
    ? Number(draft.manualCrOverride)
    : ev.computedCrRow.cr;

  // Resolve target unlocked Actor compendium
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

  // Build biography & ecology HTML
  const tplNames = ev.selectedTemplates.map(t => t.name).join(", ");
  const classNames = (draft.classLevels || []).filter(c => c.levels > 0).map(c => `${c.name} ${c.levels}`).join(" / ");
  const bioParts = [];
  if (draft.lore?.description?.trim()) {
    bioParts.push(`<p>${draft.lore.description.trim().replace(/\n/g, "<br/>")}</p>`);
  }
  if (draft.lore?.tactics?.trim()) {
    bioParts.push(`<h3>Tactics</h3><p>${draft.lore.tactics.trim().replace(/\n/g, "<br/>")}</p>`);
  }
  const ecoRows = [
    draft.lore?.environment ? `<strong>Environment:</strong> ${escHtml(draft.lore.environment)}` : "",
    draft.lore?.organization ? `<strong>Organization:</strong> ${escHtml(draft.lore.organization)}` : "",
    draft.lore?.treasure ? `<strong>Treasure:</strong> ${escHtml(draft.lore.treasure)}` : ""
  ].filter(Boolean);
  if (ecoRows.length) {
    bioParts.push(`<h3>Ecology</h3><p>${ecoRows.join("<br/>")}</p>`);
  }
  bioParts.push(`
    <hr/>
    <p><em>Created with PF1e D200 Master — Monster Creator</em><br/>
    <strong>Type:</strong> ${ev.typeDef.label}${draft.subtypes?.length ? ` (${draft.subtypes.join(", ")})` : ""} · <strong>Size:</strong> ${ev.sizeDef.label} · <strong>Role:</strong> ${(draft.role || "combat").toUpperCase()}<br/>
    ${draft.specialRace ? `<strong>Special Race:</strong> ${escHtml(draft.specialRace.name)} (${draft.specialRace.rp || 10} RP)<br/>` : ""}
    ${tplNames ? `<strong>Templates:</strong> ${escHtml(tplNames)}<br/>` : ""}
    ${classNames ? `<strong>Class Levels:</strong> ${escHtml(classNames)}<br/>` : ""}
    <strong>CR Breakdown:</strong> Final CR ${formatCrLabel(finalCr)} (Def CR ${ev.defensiveCr} / Off CR ${ev.offensiveCr} / Abilities ${ev.netAbilityCr >= 0 ? "+" : ""}${ev.netAbilityCr})</p>
  `);

  // Build base abilities (subtract specialRace fixed mods if we embed the race item so PF1e doesn't double-count)
  const abilitiesData = {};
  for (const k of ["str", "dex", "con", "int", "wis", "cha"]) {
    if (ev.abilities1x[k] === null) {
      abilitiesData[k] = { value: null };
    } else {
      let val1x = ev.abilities1x[k];
      if (draft.specialRace && !draft.specialRace.isCustom && draft.specialRace.mods?.[k]) {
        val1x = Math.max(1, val1x - Number(draft.specialRace.mods[k]));
      }
      if (draft.specialRace && !draft.specialRace.isCustom && draft.specialRace.hasFlexPlus2 && draft.specialRace.flexAbility === k) {
        val1x = Math.max(1, val1x - 2);
      }
      abilitiesData[k] = { value: val1x * scale };
    }
  }

  // Senses & Speeds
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

  // Embedded items array
  const embeddedItems = [];
  const itemFlags = isD200 ? {} : { [MODULE_ID]: { disable10x: true } };

  // 1. Racial HD Class Item (unless replaced by class levels on a 1-HD humanoid)
  if (ev.racialHd > 0) {
    const avgDie = (ev.typeDef.hd + 1) / 2;
    const baseRacialHp1x = Math.max(ev.racialHd, Math.floor(ev.racialHd * avgDie) + (ev.typeDef.constructBonusHp ? (ev.sizeDef.constructHp || 0) : 0));
    embeddedItems.push({
      name: `${ev.typeDef.label} Racial HD`,
      type: "class",
      img: "icons/creatures/abilities/paw-print-tan.webp",
      system: {
        subType: "racial",
        level: ev.racialHd,
        hd: ev.typeDef.hd,
        hp: baseRacialHp1x * scale,
        bab: ev.typeDef.bab,
        skillsPerLevel: ev.typeDef.skillsPerHd,
        savingThrows: {
          fort: { value: ev.typeDef.goodSaves.fort ? "high" : "low" },
          ref: { value: ev.typeDef.goodSaves.ref ? "high" : "low" },
          will: { value: ev.typeDef.goodSaves.will ? "high" : "low" }
        },
        creatureType: ev.typeDef.id,
        description: { value: `<p>${ev.typeDef.traits}</p>` }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }

  // 2. Special Race Item (from compendium or custom)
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
              obj.system.changes = Array.isArray(obj.system.changes) ? [...obj.system.changes, flexCh] : [...chList, flexCh];
            }
          }
          if (!isD200) obj.flags = { ...(obj.flags || {}), [MODULE_ID]: { disable10x: true } };
          embeddedItems.push(obj);
        }
      } catch (e) {
        console.warn(`[${MODULE_ID}] Could not embed special race:`, e);
      }
    } else {
      embeddedItems.push({
        name: draft.specialRace.name || "Special Heritage",
        type: "race",
        img: draft.specialRace.img || "icons/svg/mystery-man.svg",
        system: {
          size: ev.sizeDef.id,
          creatureTypes: [ev.typeDef.id],
          creatureSubtypes: draft.subtypes || [],
          description: { value: `<p>Special Monster Race (${draft.specialRace.rp || 10} RP).</p>` }
        },
        flags: foundry.utils.deepClone(itemFlags)
      });
    }
  }

  // 3. Added Class Levels (Humanoid OR Non-Humanoid!)
  let firstClassMaxApplied = false;
  for (const ce of (draft.classLevels || [])) {
    const lvls = Math.max(0, Number(ce.levels || 0));
    if (lvls <= 0) continue;
    const chd = Number(ce.hd || 8);
    const clsHp1x = (ev.replacesRacialHd && !firstClassMaxApplied)
      ? (firstClassMaxApplied = true, chd + Math.floor((lvls - 1) * ((chd + 1) / 2)))
      : Math.floor(lvls * ((chd + 1) / 2));

    if (ce.pack && ce.id && !ce.isCustom) {
      try {
        const cPack = game.packs.get(ce.pack);
        const cDoc = cPack ? await cPack.getDocument(ce.id) : null;
        if (cDoc) {
          const obj = cDoc.toObject();
          delete obj._id;
          obj.system = obj.system || {};
          obj.system.level = lvls;
          obj.system.hp = clsHp1x * scale;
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
        hp: clsHp1x * scale,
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

  // 4. Natural & Manufactured Attacks (PF1e v12 Object-keyed `system.actions`!)
  for (const atk of ev.resolvedAttacks) {
    const count = Math.max(1, Number(atk.count || 1));
    const actId = foundry.utils.randomID(16);
    const extraAtkBonus = Number(atk.extraAtk || 0) + Number(atk.enh || 0);
    const extraDmgBonus = Number(atk.extraDmg || 0) + Number(atk.enh || 0);
    const dmgParts = [
      {
        formula: `${atk.dieFormula}${extraDmgBonus !== 0 ? (extraDmgBonus > 0 ? ` + ${extraDmgBonus}` : ` - ${Math.abs(extraDmgBonus)}`) : ""}`,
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
        actions: {
          [actId]: {
            _id: actId,
            name: atk.name,
            img: atk.img || "icons/creatures/abilities/fang-tooth-blood-red.webp",
            activation: { type: "attack", cost: 1 },
            actionType: atk.isRanged ? "rwak" : "mwak",
            touch: Boolean(atk.isTouch),
            attackBonus: extraAtkBonus ? String(extraAtkBonus) : "",
            extraAttacks,
            damage: { parts: dmgParts },
            ability: {
              attack: (atk.isRanged || atk.isTouch) ? "dex" : "str",
              damage: (atk.isRanged || atk.isTouch) ? "" : "str",
              damageMult: atk.isRanged || atk.isTouch ? 0 : (atk.primary === false ? 0.5 : (ev.resolvedAttacks.length === 1 && count === 1 ? 1.5 : 1)),
              critRange: 20,
              critMult: 2
            }
          }
        }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }

  // 5. Natural Armor / Armor / Shield / Deflection / Dodge / Save Bonuses as a PF1e v12 "Monster Defenses" Feature
  const scFormula = (val1x) => isD200 ? `${Math.round(val1x * 10)}[sc]` : `${val1x}`;
  const defChanges = [];
  if (Number(ev.natAc1x || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: scFormula(ev.natAc1x), target: "nac", type: "untyped" });
  if (Number(draft.armorAc || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: scFormula(draft.armorAc), target: "aac", type: "armor" });
  if (Number(draft.shieldAc || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: scFormula(draft.shieldAc), target: "sac", type: "shield" });
  if (Number(draft.deflectionAc || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: scFormula(draft.deflectionAc), target: "ac", type: "deflection" });
  if (Number(draft.dodgeAc || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: scFormula(draft.dodgeAc), target: "ac", type: "dodge" });
  if (Number(draft.saveBonus?.fort || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: scFormula(draft.saveBonus.fort), target: "fort", type: "untyped" });
  if (Number(draft.saveBonus?.ref || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: scFormula(draft.saveBonus.ref), target: "ref", type: "untyped" });
  if (Number(draft.saveBonus?.will || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: scFormula(draft.saveBonus.will), target: "will", type: "untyped" });
  if (Number(draft.bonusHp || 0) !== 0) defChanges.push({ _id: foundry.utils.randomID(8), formula: scFormula(draft.bonusHp), target: "mhp", type: "untyped" });

  if (defChanges.length > 0) {
    embeddedItems.push({
      name: "Natural Armor & Monster Defenses",
      type: "feat",
      img: "icons/equipment/shield/heater-steel-worn.webp",
      system: {
        subType: "racial",
        abilityType: "ex",
        changes: defChanges,
        description: { value: "<p>Inherent natural armor, armor/shield, deflection, dodge, save, and hit point adjustments configured in Monster Creator.</p>" }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }

  // 6. Selected Monster Abilities (Paizo UMR + 3PP + Custom)
  for (const ab of ev.selectedAbilities) {
    const dcNote = ab.saveDcAbility
      ? `<p><strong>Save DC:</strong> ${isD200 ? ev.scaled.primaryDc : ev.primaryDc1x} (${ab.saveDcAbility.toUpperCase()}-based)</p>`
      : "";
    const abChanges = ab.acBonus
      ? [{ _id: foundry.utils.randomID(8), formula: `${ab.acBonus}`, target: "ac", type: "untyped" }]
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
        description: {
          value: `<p><strong>Custom Monster Ability</strong> · <strong>CR Value:</strong> ${Number(cab.crCost || 0) >= 0 ? "+" : ""}${cab.crCost || 0}</p><p>${escHtml(cab.description || "")}</p>`
        }
      },
      flags: foundry.utils.deepClone(itemFlags)
    });
  }

  // 7. Templates summary feat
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

  // Build skills object (10x scaled in D200)
  const skillsData = {};
  for (const [skId, rVal] of Object.entries(draft.skillRanks || {})) {
    const r = Math.max(0, Math.floor(Number(rVal || 0)));
    if (r > 0) skillsData[skId] = { rank: r * scale };
  }

  const drStr = ev.drVal1x > 0
    ? `${ev.drVal1x * scale}/${draft.drBypass?.trim() || "magic"}`
    : "";

  const actorData = {
    name: draft.name?.trim() || "Custom Monster",
    type: "npc",
    img: draft.portrait || "icons/svg/mystery-man.svg",
    prototypeToken: {
      name: draft.name?.trim() || "Custom Monster",
      actorLink: Boolean(draft.actorLink),
      disposition: Number(draft.tokenDisposition ?? -1),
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
      }
    },
    system: {
      abilities: abilitiesData,
      attributes: {
        speed: speeds,
        sr: { formula: ev.srValue1x > 0 ? String(ev.srValue1x) : "" },
        spells: draft.spellcasting?.enabled ? {
          spellbooks: {
            primary: {
              name: draft.spellcasting.bookName || "Monster Spellcasting",
              inUse: true,
              ability: draft.spellcasting.ability || "cha",
              cl: { formula: String(Number(draft.spellcasting.cl || ev.totalHd)) }
            }
          }
        } : undefined
      },
      details: {
        cr: { base: finalCr },
        alignment: draft.alignment || "n",
        biography: { value: bioParts.join("\n") },
        notes: { value: draft.lore?.gmNotes ? `<p>${escHtml(draft.lore.gmNotes).replace(/\n/g, "<br/>")}</p>` : "" }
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
        dr: { custom: drStr },
        di: { custom: draft.immunities || "" },
        dv: { custom: draft.vulnerabilities || "" },
        eres: { custom: draft.resistances || "" },
        fastHealing: ev.fastHeal1x > 0 ? String(ev.fastHeal1x * scale) : "",
        regen: ev.regen1x > 0 ? `${ev.regen1x * scale} (${draft.regenBypass || "fire or acid"})` : "",
        languages: { custom: draft.languages || "" }
      },
      skills: skillsData
    },
    items: embeddedItems,
    flags: {
      [MODULE_ID]: {
        createdViaMonsterCreator: true,
        rulesetMode: isD200 ? "d200" : "pf1e",
        disable10x: !isD200,
        monsterRarity: draft.rarity || "standard",
        crBreakdown: {
          finalCr,
          defensiveCr: ev.defensiveCr,
          offensiveCr: ev.offensiveCr,
          netAbilityCr: ev.netAbilityCr
        }
      }
    }
  };

  let createdPackActor = null;
  let createdWorldActor = null;

  if (pack) {
    createdPackActor = await Actor.create(foundry.utils.deepClone(actorData), { pack: pack.collection });
  }
  if (alsoAddToWorldActors || !pack) {
    createdWorldActor = await Actor.create(foundry.utils.deepClone(actorData));
  }

  const primary = createdPackActor || createdWorldActor;
  if (openSheetAfter && primary) {
    primary.sheet?.render(true);
  }

  return { pack, createdPackActor, createdWorldActor, finalCr };
}

// ─── GM-ONLY MONSTER CREATOR APPLICATIONV2 ──────────────────────────────────

export class MonsterCreatorApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.activeTab = "identity";
    this.abilityCatFilter = "all";
    this.abilitySourceFilter = "all"; // "all" | "paizo" | "3pp"
    this.abilitySearch = "";
    this.classSearch = "";
    this.raceSearch = "";
    this.featSearch = "";
    this.spellSearch = "";
    this.targetPackCollection = "__default__";
    this.alsoAddToWorldActors = false;
    this.openSheetAfter = true;

    this.draft = this._createDefaultDraft();

    this.compendiumRaces = [];
    this.compendiumClasses = [];
    this.compendiumFeats = [];
    this.compendiumSpells = [];
    this._packsLoaded = false;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-monster-creator",
    window: {
      title: "🐉 PF1e D200 Master — GM Monster Creator & CR Calculator",
      icon: "fas fa-dragon",
      resizable: true
    },
    position: {
      width: Math.min(1480, Math.max(1120, (typeof window !== "undefined" ? window.innerWidth - 50 : 1340))),
      height: Math.min(940, Math.max(720, (typeof window !== "undefined" ? window.innerHeight - 50 : 860)))
    },
    classes: ["aeris-workshop-app", "aeris-creator-app"]
  };

  _createDefaultDraft() {
    let defaultD200 = true;
    try { defaultD200 = game.settings.get(MODULE_ID, "enable10xGranularity") !== false; } catch (e) {}

    const base = {
      name: "New Custom Monster",
      isD200: defaultD200,
      targetCr: 5,
      manualCrOverride: "",
      creatureType: "magicalBeast",
      subtypes: [],
      size: "lg",
      role: "combat", // "combat" | "spell" | "skill" | "special"
      alignment: "n",
      rarity: "standard", // "common" | "standard" | "rare"
      racialHd: 6,
      isMindless: false,
      specialRace: null, // { id, pack, name, img, rp, mods, hasFlexPlus2, flexAbility, isCustom }
      portrait: "icons/svg/mystery-man.svg",
      tokenImg: "icons/svg/mystery-man.svg",
      tokenScale: 1.0,
      tokenDisposition: -1,
      actorLink: false,
      abilities: { str: 18, dex: 14, con: 16, int: 6, wis: 12, cha: 10 },
      naturalAc: 5,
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
      speeds: { land: 40, fly: 0, flyManeuverability: "average", swim: 0, climb: 0, burrow: 0 },
      senses: { darkvision: 60, lowLight: true, blindsight: 0, blindsense: 0, tremorsense: 0, custom: "" },
      hasMultiattack: false,
      attacks: [
        { ...NATURAL_ATTACK_PRESETS[0], id: foundry.utils.randomID(6), enh: 0, extraAtk: 0, extraDmg: 0, bonusDice: "", customDie: "", notes: "" },
        { ...NATURAL_ATTACK_PRESETS[1], id: foundry.utils.randomID(6), enh: 0, extraAtk: 0, extraDmg: 0, bonusDice: "", customDie: "", notes: "" }
      ],
      abilityIds: [],
      customAbilities: [],
      templates: [],
      classLevels: [],
      replaceRacialHdWithClass: false,
      gearTier: "npc",
      skillRanks: {},
      feats: [],
      spellcasting: { enabled: false, bookName: "Innate Spellcasting", ability: "cha", cl: 5, spells: [] },
      lore: {
        description: "",
        tactics: "",
        environment: "Any",
        organization: "Solitary, pair, or pack (3–6)",
        treasure: "Standard",
        gmNotes: ""
      }
    };
    return snapMonsterDraftToTargetCr(base, 5);
  }

  async _ensurePacksLoaded() {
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

  async _prepareContext() {
    if (!game.user.isGM) return { forbidden: true };
    await this._ensurePacksLoaded();
    const ev = evaluateMonsterDraft(this.draft);
    const unlockedPacks = getUnlockedActorCompendiums();
    return {
      forbidden: false,
      draft: this.draft,
      ev,
      activeTab: this.activeTab,
      unlockedPacks,
      races: this.compendiumRaces,
      classes: this.compendiumClasses,
      feats: this.compendiumFeats,
      spells: this.compendiumSpells
    };
  }

  _benchmarkBadge(actual, target, tolerancePct = 0.20) {
    if (target <= 0) return "";
    const ratio = actual / target;
    if (ratio < 1 - tolerancePct) return `<span style="color:#66b3ff;" title="Below Bestiary CR benchmark">▼ Low</span>`;
    if (ratio > 1 + tolerancePct) return `<span style="color:#ff8066;" title="Above Bestiary CR benchmark">▲ High</span>`;
    return `<span style="color:var(--aeris-success);" title="Matches Paizo Bestiary CR benchmark">✓ On CR</span>`;
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";

    if (data.forbidden) {
      wrapper.innerHTML = `<div class="aeris-callout" style="border-left-color:var(--aeris-danger);">Only the Gamemaster can use the Monster Creator.</div>`;
      return wrapper;
    }

    const { draft, ev, activeTab, unlockedPacks, races, classes, feats, spells } = data;
    const scale = ev.scale;
    const crDiff = ev.computedCrRow.cr - ev.targetCrRow.cr;
    const crStatusColor = Math.abs(crDiff) <= 0.5 ? "var(--aeris-success)" : crDiff > 0.5 ? "#ff7a59" : "#66b3ff";
    const crStatusLabel = Math.abs(crDiff) <= 0.5 ? "⚖️ Balanced to Target CR" : crDiff > 0.5 ? `🔥 +${crDiff.toFixed(1)} Over Target` : `❄️ ${crDiff.toFixed(1)} Under Target`;

    const tabs = [
      { id: "identity",  label: "🧬 Chassis, Race & Art" },
      { id: "stats",     label: "📊 Stats & Defenses" },
      { id: "attacks",   label: `⚔️ Attacks & Magic (${draft.attacks.length})` },
      { id: "abilities", label: `⚡ Abilities & Templates (${ev.selectedAbilities.length + draft.customAbilities.length + ev.selectedTemplates.length})` },
      { id: "classes",   label: `🛡️ Class Levels (${ev.totalClassHd})` },
      { id: "skills",    label: `🎯 Skills & Feats (${draft.feats.length})` },
      { id: "lore",      label: "📜 Lore & Ecology" }
    ];

    let tabBody = "";

    // ── TAB 1: CHASSIS, SPECIAL RACE, PORTRAIT & TOKEN ──
    if (activeTab === "identity") {
      const rTerm = (this.raceSearch || "").trim().toLowerCase();
      const filteredRaces = (rTerm ? races.filter(r => r.name.toLowerCase().includes(rTerm)) : races).slice(0, 60);

      tabBody = `
        <div style="display:grid; grid-template-columns: 290px 1fr; gap:12px; align-items:start;">
          <div style="display:flex; flex-direction:column; gap:10px;">
            <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
              <div class="aeris-section-title" style="margin-bottom:2px;">🖼️ Portrait &amp; Token Art</div>
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; text-align:center;">
                <div>
                  <div class="aeris-field-label">Portrait</div>
                  <img id="mc-portrait-prev" src="${escHtml(draft.portrait)}" style="width:108px; height:108px; object-fit:cover; border-radius:8px; border:2px solid var(--aeris-accent); background:#0c0f15;" />
                  <button type="button" id="mc-pick-portrait" class="aeris-btn-mini" style="width:100%; margin-top:4px;">Pick Portrait</button>
                </div>
                <div>
                  <div class="aeris-field-label">Token (${ev.sizeDef.tokenDim}×${ev.sizeDef.tokenDim})</div>
                  <img id="mc-token-prev" src="${escHtml(draft.tokenImg)}" style="width:108px; height:108px; object-fit:cover; border-radius:50%; border:2px solid var(--aeris-magic); background:#0c0f15;" />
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
                <div>
                  <label class="aeris-field-label">Token Scale</label>
                  <input type="number" id="mc-token-scale" value="${draft.tokenScale ?? 1}" min="0.5" max="3" step="0.1" style="width:100%;">
                </div>
              </div>
              <label style="font-size:0.84em;"><input type="checkbox" id="mc-actor-link" ${draft.actorLink ? "checked" : ""}> Link Actor Data (Unique Boss / Named NPC)</label>
            </div>

            <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
              <div class="aeris-section-title" style="margin-bottom:2px;">📥 Clone Existing Bestiary</div>
              <div style="font-size:0.78em; color:var(--aeris-text-muted);">Import any World NPC or Bestiary Compendium monster as a starting chassis to tweak, advance, or compare CR.</div>
              <button type="button" id="mc-import-existing-btn" class="aeris-btn-mini" style="padding:7px; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">🔍 Load Existing Monster...</button>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:10px;">
            <div class="aeris-card" style="display:grid; grid-template-columns: 1.8fr 0.9fr 1fr; gap:10px; align-items:end;">
              <div>
                <label class="aeris-field-label">Monster Name *</label>
                <input type="text" id="mc-name" value="${escHtml(draft.name)}" style="width:100%; font-weight:700;">
              </div>
              <div>
                <label class="aeris-field-label">Target Bestiary CR</label>
                <select id="mc-target-cr" style="width:100%;">
                  ${BESTIARY_CR_TABLE.map(r => `<option value="${r.cr}" ${Math.abs(Number(draft.targetCr) - r.cr) < 0.01 ? "selected" : ""}>CR ${r.label} (${r.xp.toLocaleString()} XP)</option>`).join("")}
                </select>
              </div>
              <div style="display:flex; gap:6px; align-items:center;">
                <button type="button" id="mc-snap-cr-btn" class="aeris-btn-primary" style="padding:6px 10px; flex:1;" title="Auto-calibrate Racial HD, Abilities, Natural AC, and Attack bonuses to Paizo Bestiary Table for Target CR">⚖️ Snap to CR</button>
              </div>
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
                <label class="aeris-field-label">Racial Hit Dice</label>
                <input type="number" id="mc-rhd" value="${draft.racialHd}" min="1" max="50" style="width:100%;">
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
              <div>
                <label class="aeris-field-label">Manual CR Override</label>
                <input type="number" id="mc-manual-cr" value="${draft.manualCrOverride}" placeholder="Auto (${ev.computedCrRow.label})" min="0.125" max="30" step="0.125" style="width:100%;">
              </div>
              <label style="display:flex; align-items:center; gap:6px; padding-bottom:5px; font-weight:700; color:var(--aeris-accent-strong);">
                <input type="checkbox" id="mc-d200-mode" ${draft.isD200 ? "checked" : ""}> D200 10x Scale
              </label>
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
              <div style="display:flex; gap:4px; flex-wrap:wrap; max-height:66px; overflow-y:auto;">
                ${PF1E_SUBTYPES.map(st => {
                  const active = (draft.subtypes || []).includes(st);
                  return `<button type="button" class="mc-subtype-chip aeris-btn-mini" data-st="${st}" style="padding:2px 7px; font-size:0.75em; ${active ? "background:var(--aeris-accent); color:#111; font-weight:700;" : ""}">${st}</button>`;
                }).join("")}
              </div>
            </div>

            <div class="aeris-card">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <span class="aeris-section-title" style="margin:0;">🧬 Optional Special Race / Heritage (PF1e Races &amp; RP CR Adjustment)</span>
                ${draft.specialRace ? `<button type="button" id="mc-clear-race-btn" class="aeris-btn-mini" style="color:var(--aeris-danger);">✕ Clear Race</button>` : ""}
              </div>
              ${draft.specialRace ? `
                <div class="aeris-callout" style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                  <div>
                    <strong>${escHtml(draft.specialRace.name)}</strong>
                    <span style="font-size:0.84em; color:var(--aeris-text-muted);">
                      · RP CR Adjustment: <strong>+${ev.raceRpCr} CR</strong>
                      ${Object.entries(draft.specialRace.mods || {}).filter(([, v]) => v !== 0).map(([k, v]) => ` · ${k.toUpperCase()} ${v > 0 ? "+" : ""}${v * scale}`).join("")}
                    </span>
                  </div>
                  <div style="display:flex; align-items:center; gap:8px;">
                    <label style="font-size:0.82em;">Race Points (RP): <input type="number" id="mc-race-rp" value="${draft.specialRace.rp ?? 10}" min="5" max="60" style="width:62px;"></label>
                    ${draft.specialRace.hasFlexPlus2 ? `
                      <select id="mc-race-flex">
                        ${["str", "dex", "con", "int", "wis", "cha"].map(k => `<option value="${k}" ${draft.specialRace.flexAbility === k ? "selected" : ""}>+${2 * scale} ${k.toUpperCase()}</option>`).join("")}
                      </select>
                    ` : ""}
                  </div>
                </div>
              ` : `
                <div style="display:flex; gap:6px; margin-bottom:6px;">
                  <input type="text" id="mc-race-search" value="${escHtml(this.raceSearch)}" placeholder="🔍 Search pf1.races (e.g. Drow Noble, Tiefling, Goblin, Gargoyle, Android)..." style="flex:1;">
                  <button type="button" id="mc-custom-race-btn" class="aeris-btn-mini">+ Custom Special Race</button>
                </div>
                <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:4px; max-height:110px; overflow-y:auto;">
                  ${filteredRaces.map(r => `
                    <button type="button" class="mc-pick-race-btn aeris-btn-mini" data-id="${r._id}" data-pack="${r._packCollection}" style="text-align:left; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(r.name)}</button>
                  `).join("")}
                </div>
              `}
            </div>
          </div>
        </div>
      `;
    }

    // ── TAB 2: ABILITY SCORES, DEFENSES, DR/SR & SENSES ──
    else if (activeTab === "stats") {
      tabBody = `
        <div class="aeris-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
            <span class="aeris-section-title" style="margin:0;">Ability Scores (${draft.isD200 ? "D200 10x — Base 100" : "Classic PF1e — Base 10"})</span>
            <div style="display:flex; gap:6px; align-items:center;">
              <label style="font-size:0.84em;"><input type="checkbox" id="mc-mindless" ${draft.isMindless ? "checked" : ""}> Mindless (Int —)</label>
              <button type="button" id="mc-apply-elite-btn" class="aeris-btn-mini" title="Apply standard PF1e Classed Monster array (+4, +4, +2, +2, +0, -2)">+ Apply Classed Monster Array</button>
              <button type="button" id="mc-apply-heroic-btn" class="aeris-btn-mini" title="Set Heroic NPC Array (15, 14, 13, 12, 10, 8)">Set Heroic Array</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:10px; text-align:center;">
            ${["str", "dex", "con", "int", "wis", "cha"].map(k => {
              const isNull = ev.abilities1x[k] === null;
              const baseDisp = Number(draft.abilities[k] ?? 10) * scale;
              const effDisp = isNull ? "—" : ev.abilities1x[k] * scale;
              const modDisp = isNull ? "—" : (ev.abilityModsScaled[k] >= 0 ? `+${ev.abilityModsScaled[k]}` : `${ev.abilityModsScaled[k]}`);
              return `
                <div style="background:#11141c; padding:8px; border-radius:6px; border:1px solid var(--aeris-border);">
                  <div class="aeris-field-label">${k.toUpperCase()}</div>
                  ${isNull ? `<strong style="font-size:1.3em; color:var(--aeris-text-muted);">—</strong>` : `
                    <input type="number" class="mc-ab-inp" data-ab="${k}" value="${baseDisp}" min="${1 * scale}" max="${60 * scale}" step="${scale}" style="width:76px; text-align:center; font-weight:700; font-size:1.05em;">
                  `}
                  <div style="font-size:0.78em; color:var(--aeris-text-muted); margin-top:4px;">Total: <strong>${effDisp}</strong></div>
                  <div style="font-size:0.92em; font-weight:700; color:${ev.abilityModsScaled[k] >= 0 ? "var(--aeris-success)" : "var(--aeris-danger)"};">${modDisp}</div>
                </div>
              `;
            }).join("")}
          </div>
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:8px;">Armor Class, HP &amp; Save Adjustments (${draft.isD200 ? "D200 10x" : "PF1e 1x"})</div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
              <div><label class="aeris-field-label">Natural AC</label><input type="number" class="mc-num-scaled" data-k="naturalAc" value="${draft.naturalAc * scale}" min="0" step="${scale}"></div>
              <div><label class="aeris-field-label">Armor Bonus</label><input type="number" class="mc-num-scaled" data-k="armorAc" value="${draft.armorAc * scale}" min="0" step="${scale}"></div>
              <div><label class="aeris-field-label">Shield Bonus</label><input type="number" class="mc-num-scaled" data-k="shieldAc" value="${draft.shieldAc * scale}" min="0" step="${scale}"></div>
              <div><label class="aeris-field-label">Deflection AC</label><input type="number" class="mc-num-scaled" data-k="deflectionAc" value="${draft.deflectionAc * scale}" min="0" step="${scale}"></div>
              <div><label class="aeris-field-label">Dodge AC</label><input type="number" class="mc-num-scaled" data-k="dodgeAc" value="${draft.dodgeAc * scale}" min="0" step="${scale}"></div>
              <div><label class="aeris-field-label">Bonus / Toughness HP</label><input type="number" class="mc-num-scaled" data-k="bonusHp" value="${draft.bonusHp * scale}" step="${scale}"></div>
              <div><label class="aeris-field-label">Bonus Fort Save</label><input type="number" class="mc-save-bonus" data-k="fort" value="${(draft.saveBonus?.fort || 0) * scale}" step="${scale}"></div>
              <div><label class="aeris-field-label">Bonus Ref Save</label><input type="number" class="mc-save-bonus" data-k="ref" value="${(draft.saveBonus?.ref || 0) * scale}" step="${scale}"></div>
              <div><label class="aeris-field-label">Bonus Will Save</label><input type="number" class="mc-save-bonus" data-k="will" value="${(draft.saveBonus?.will || 0) * scale}" step="${scale}"></div>
            </div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:8px;">DR, SR, Regeneration &amp; Immunities</div>
            <div style="display:grid; grid-template-columns: 0.7fr 1.1fr 0.8fr; gap:8px; margin-bottom:8px;">
              <div><label class="aeris-field-label">DR Amount</label><input type="number" class="mc-num-scaled" data-k="drAmount" value="${draft.drAmount * scale}" min="0" step="${5 * scale}"></div>
              <div><label class="aeris-field-label">DR Bypass</label><input type="text" id="mc-dr-bypass" value="${escHtml(draft.drBypass)}" placeholder="magic, cold iron, good, —"></div>
              <div><label class="aeris-field-label">Fast Healing</label><input type="number" class="mc-num-scaled" data-k="fastHealing" value="${draft.fastHealing * scale}" min="0" step="${5 * scale}"></div>
              <div><label class="aeris-field-label">Regeneration</label><input type="number" class="mc-num-scaled" data-k="regeneration" value="${draft.regeneration * scale}" min="0" step="${5 * scale}"></div>
              <div><label class="aeris-field-label">Regen Bypass</label><input type="text" id="mc-regen-bypass" value="${escHtml(draft.regenBypass)}" placeholder="fire or acid"></div>
              <div style="display:flex; flex-direction:column; justify-content:end;">
                <label style="font-size:0.84em;"><input type="checkbox" id="mc-sr-en" ${draft.srEnabled ? "checked" : ""}> SR (${ev.srValue1x || (Math.round(ev.computedCrRow.cr) + 11)})</label>
              </div>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px;">
              <div><label class="aeris-field-label">Immunities</label><input type="text" id="mc-imm" value="${escHtml(draft.immunities)}" placeholder="fire, poison, mind-affecting"></div>
              <div><label class="aeris-field-label">Energy Resistances</label><input type="text" id="mc-res" value="${escHtml(draft.resistances)}" placeholder="cold 100, electricity 100"></div>
              <div><label class="aeris-field-label">Vulnerabilities</label><input type="text" id="mc-vuln" value="${escHtml(draft.vulnerabilities)}" placeholder="cold, sonic"></div>
              <div><label class="aeris-field-label">Languages</label><input type="text" id="mc-lang" value="${escHtml(draft.languages)}" placeholder="Common, Draconic"></div>
            </div>
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">Senses</div>
          <div style="display:grid; grid-template-columns: repeat(6, 1fr); gap:8px; align-items:end;">
            <div><label class="aeris-field-label">Darkvision (ft)</label><input type="number" class="mc-sense" data-k="darkvision" value="${draft.senses.darkvision}" min="0" step="30"></div>
            <div><label class="aeris-field-label">Blindsight (ft)</label><input type="number" class="mc-sense" data-k="blindsight" value="${draft.senses.blindsight}" min="0" step="10"></div>
            <div><label class="aeris-field-label">Blindsense (ft)</label><input type="number" class="mc-sense" data-k="blindsense" value="${draft.senses.blindsense}" min="0" step="10"></div>
            <div><label class="aeris-field-label">Tremorsense (ft)</label><input type="number" class="mc-sense" data-k="tremorsense" value="${draft.senses.tremorsense}" min="0" step="10"></div>
            <label style="padding-bottom:5px;"><input type="checkbox" id="mc-llv" ${draft.senses.lowLight ? "checked" : ""}> Low-Light Vision</label>
            <div><label class="aeris-field-label">Custom Senses</label><input type="text" id="mc-sense-custom" value="${escHtml(draft.senses.custom)}" placeholder="scent, lifesense..."></div>
          </div>
        </div>
      `;
    }

    // ── TAB 3: ATTACKS & SPELLCASTING / SLAs ──
    else if (activeTab === "attacks") {
      const spTerm = (this.spellSearch || "").trim().toLowerCase();
      const filteredSpells = (spTerm ? spells.filter(s => s.name.toLowerCase().includes(spTerm)) : spells).slice(0, 60);

      tabBody = `
        <div class="aeris-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
            <span class="aeris-section-title" style="margin:0;">Natural &amp; Manufactured Attacks (Auto Size-Scaled for ${ev.sizeDef.label})</span>
            <label style="font-size:0.86em;"><input type="checkbox" id="mc-multiattack" ${draft.hasMultiattack ? "checked" : ""}> Multiattack Feat (Secondary -20 instead of -50)</label>
          </div>
          <div style="display:flex; gap:5px; flex-wrap:wrap; margin-bottom:10px;">
            ${NATURAL_ATTACK_PRESETS.map(p => `
              <button type="button" class="mc-add-atk-preset aeris-btn-mini" data-pid="${p.id}">+ ${p.name} (${scaleNaturalDieBySize(p.medDie, ev.sizeDef.id)})</button>
            `).join("")}
          </div>

          <div style="display:flex; flex-direction:column; gap:6px;">
            ${ev.resolvedAttacks.map((atk, idx) => `
              <div style="display:grid; grid-template-columns: 1.4fr 0.55fr 0.75fr 0.7fr 0.65fr 0.65fr 0.9fr 1fr auto; gap:6px; align-items:center; background:#11141c; padding:6px 8px; border-radius:6px; border:1px solid var(--aeris-border);">
                <input type="text" class="mc-atk-field" data-idx="${idx}" data-f="name" value="${escHtml(atk.name)}" placeholder="Attack Name">
                <input type="number" class="mc-atk-field" data-idx="${idx}" data-f="count" value="${atk.count}" min="1" max="8" title="Attack Count">
                <input type="text" class="mc-atk-field" data-idx="${idx}" data-f="customDie" value="${escHtml(atk.customDie || atk.dieFormula)}" placeholder="${atk.dieFormula}" title="Damage Dice (1x base — auto-scales in D200)">
                <select class="mc-atk-field" data-idx="${idx}" data-f="primary">
                  <option value="true" ${atk.primary !== false ? "selected" : ""}>Primary</option>
                  <option value="false" ${atk.primary === false ? "selected" : ""}>Secondary</option>
                </select>
                <input type="number" class="mc-atk-field" data-idx="${idx}" data-f="extraAtk" value="${atk.extraAtk || 0}" title="Extra Attack Bonus (1x)" placeholder="+Atk">
                <input type="number" class="mc-atk-field" data-idx="${idx}" data-f="extraDmg" value="${atk.extraDmg || 0}" title="Extra Damage Bonus (1x)" placeholder="+Dmg">
                <input type="text" class="mc-atk-field" data-idx="${idx}" data-f="bonusDice" value="${escHtml(atk.bonusDice || "")}" placeholder="e.g. +1d6 fire" title="Bonus Damage Dice (e.g. 1d6)">
                <span class="aeris-price-badge" style="text-align:center;">
                  ${atk.count > 1 ? `${atk.count}× ` : ""}+${atk.atkBonus1x * scale} (${atk.dieFormula}${atk.flatDmg1x >= 0 ? `+${atk.flatDmg1x * scale}` : atk.flatDmg1x * scale})
                </span>
                <button type="button" class="mc-del-atk-btn aeris-btn-mini" data-idx="${idx}" style="color:var(--aeris-danger);">✕</button>
              </div>
            `).join("") || '<div class="aeris-empty-state">Click an attack preset above to add natural or weapon attacks.</div>'}
          </div>
        </div>

        <div class="aeris-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <label style="font-weight:700; color:var(--aeris-accent-strong);"><input type="checkbox" id="mc-cast-en" ${draft.spellcasting.enabled ? "checked" : ""}> ✨ Enable Innate Spellcasting / Spell-Like Abilities Book</label>
            ${draft.spellcasting.enabled ? `
              <div style="display:flex; gap:8px; align-items:center;">
                <label style="font-size:0.84em;">CL: <input type="number" id="mc-cast-cl" value="${draft.spellcasting.cl}" min="1" max="30" style="width:62px;"></label>
                <select id="mc-cast-ab">
                  ${["int", "wis", "cha"].map(a => `<option value="${a}" ${draft.spellcasting.ability === a ? "selected" : ""}>${a.toUpperCase()}</option>`).join("")}
                </select>
              </div>
            ` : ""}
          </div>
          ${draft.spellcasting.enabled ? `
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
              <div>
                <input type="text" id="mc-spell-search" value="${escHtml(this.spellSearch)}" placeholder="🔍 Search pf1.spells to add..." style="width:100%; margin-bottom:6px;">
                <div class="aeris-list" style="max-height:190px;">
                  ${filteredSpells.map(s => `
                    <div class="aeris-list-row mc-add-spell-row" data-id="${s._id}" data-pack="${s._packCollection}" data-name="${escHtml(s.name)}">
                      <img src="${s.img || "icons/magic/symbols/runes-star-blue.webp"}" width="22" height="22" loading="lazy" />
                      <div class="aeris-row-main"><span class="aeris-row-title">${escHtml(s.name)}</span></div>
                      <span class="aeris-price-badge">+ Add</span>
                    </div>
                  `).join("")}
                </div>
              </div>
              <div>
                <div class="aeris-field-label">Assigned Spells / SLAs (${draft.spellcasting.spells.length})</div>
                <div class="aeris-list" style="max-height:190px;">
                  ${draft.spellcasting.spells.map((sp, i) => `
                    <div class="aeris-list-row" style="justify-content:space-between;">
                      <span>${escHtml(sp.name)}</span>
                      <button type="button" class="mc-del-spell-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                    </div>
                  `).join("") || '<div class="aeris-empty-state">Click spells on the left to add them to this monster.</div>'}
                </div>
              </div>
            </div>
          ` : ""}
        </div>
      `;
    }

    // ── TAB 4: ABILITIES LIBRARY (100+ PAIZO + 3PP) & TEMPLATES ──
    else if (activeTab === "abilities") {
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

      tabBody = `
        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">🧩 Apply Monster Templates (Paizo Bestiary &amp; 3PP — Auto-Adjusts Stats, Size, Type &amp; CR)</div>
          <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:6px; max-height:145px; overflow-y:auto;">
            ${MONSTER_TEMPLATES_LIBRARY.map(t => {
              const active = (draft.templates || []).includes(t.id);
              return `
                <label title="${escHtml(t.summary)}" style="display:flex; align-items:center; justify-content:space-between; gap:5px; padding:5px 7px; border-radius:5px; background:${active ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${active ? "var(--aeris-accent)" : "var(--aeris-border)"}; cursor:pointer; font-size:0.8em;">
                  <span style="display:flex; align-items:center; gap:5px; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    <input type="checkbox" class="mc-tpl-cb" data-tid="${t.id}" ${active ? "checked" : ""}>
                    <span>${t.is3pp ? "[3PP] " : ""}${escHtml(t.name)}</span>
                  </span>
                  <span class="aeris-price-badge" style="font-size:0.85em; flex-shrink:0;">${t.crMod >= 0 ? `+${t.crMod}` : t.crMod}</span>
                </label>
              `;
            }).join("")}
          </div>
        </div>

        <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <input type="text" id="mc-ab-search" value="${escHtml(this.abilitySearch)}" placeholder="🔍 Search 100+ Paizo UMR &amp; 3PP monster abilities (e.g. Pounce, Breath, Psionic, Spheres, Path of War, Void)..." style="flex:1; min-width:240px;">
            <select id="mc-ab-cat" style="width:210px;">
              ${MONSTER_ABILITY_CATEGORIES.map(c => `<option value="${c.id}" ${this.abilityCatFilter === c.id ? "selected" : ""}>${c.label}</option>`).join("")}
            </select>
            <select id="mc-ab-src" style="width:130px;">
              <option value="all" ${this.abilitySourceFilter === "all" ? "selected" : ""}>All Sources</option>
              <option value="paizo" ${this.abilitySourceFilter === "paizo" ? "selected" : ""}>Paizo Only</option>
              <option value="3pp" ${this.abilitySourceFilter === "3pp" ? "selected" : ""}>3PP Only</option>
            </select>
            <span class="aeris-count-pill">${visibleAbilities.length} shown · Net CR ${ev.netAbilityCr >= 0 ? "+" : ""}${ev.netAbilityCr}</span>
          </div>

          <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:6px; max-height:310px; overflow-y:auto; padding-right:4px;">
            ${visibleAbilities.map(a => {
              const checked = selectedSet.has(a.id) || tplGrantedSet.has(a.id);
              const fromTpl = tplGrantedSet.has(a.id) && !selectedSet.has(a.id);
              return `
                <label style="display:flex; flex-direction:column; gap:3px; padding:7px 9px; border-radius:6px; background:${checked ? "var(--aeris-bg-selected)" : "#11141c"}; border:1px solid ${checked ? "var(--aeris-accent)" : "var(--aeris-border)"}; cursor:pointer;">
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                    <span style="display:flex; align-items:center; gap:6px; font-weight:700; font-size:0.86em;">
                      <input type="checkbox" class="mc-ab-cb" data-aid="${a.id}" ${checked ? "checked" : ""} ${fromTpl ? "disabled" : ""}>
                      <span>${escHtml(a.name)}</span>
                      <span style="font-size:0.78em; color:var(--aeris-text-muted);">(${a.abilityType.toUpperCase()})</span>
                    </span>
                    <span class="aeris-price-badge" style="font-size:0.78em; ${a.crCost < 0 ? "color:var(--aeris-success);" : ""}">${a.crCost >= 0 ? `+${a.crCost}` : a.crCost} CR</span>
                  </div>
                  <div style="font-size:0.76em; color:var(--aeris-text-muted);">
                    ${a.is3pp ? `<strong style="color:var(--aeris-magic);">[3PP]</strong> ` : ""}${escHtml(a.source)}${fromTpl ? " (Granted by Template)" : ""} — ${escHtml(a.summary)}
                  </div>
                </label>
              `;
            }).join("") || '<div class="aeris-empty-state">No monster abilities match your search.</div>'}
          </div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">✨ Custom Special Ability Builder</div>
          <div style="display:grid; grid-template-columns: 1.4fr 0.55fr 0.65fr 2fr auto; gap:6px; align-items:center;">
            <input type="text" id="mc-cab-name" placeholder="Ability Name (e.g. Abyssal Howl)">
            <select id="mc-cab-type"><option value="ex">Ex</option><option value="su" selected>Su</option><option value="sp">Sp</option></select>
            <input type="number" id="mc-cab-cr" value="0.5" min="-2" max="5" step="0.25" title="CR Cost">
            <input type="text" id="mc-cab-desc" placeholder="Mechanical effect, range, recharge, save DC...">
            <button type="button" id="mc-add-cab-btn" class="aeris-btn-primary" style="padding:6px 12px;">+ Add</button>
          </div>
          ${draft.customAbilities.length ? `
            <div style="display:flex; flex-direction:column; gap:4px; margin-top:8px;">
              ${draft.customAbilities.map((ca, i) => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:4px 8px; background:#11141c; border-radius:4px; font-size:0.84em;">
                  <span><strong>${escHtml(ca.name)}</strong> (${ca.abilityType.toUpperCase()}, ${ca.crCost >= 0 ? `+${ca.crCost}` : ca.crCost} CR) — ${escHtml(ca.description)}</span>
                  <button type="button" class="mc-del-cab-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>
      `;
    }

    // ── TAB 5: CLASS LEVELS (HUMANOID & NON-HUMANOID MONSTERS) ──
    else if (activeTab === "classes") {
      const cTerm = (this.classSearch || "").trim().toLowerCase();
      const filteredClasses = (cTerm ? classes.filter(c => c.name.toLowerCase().includes(cTerm)) : classes).slice(0, 80);

      tabBody = `
        <div class="aeris-callout">
          <strong>PF1e Monster Class Advancement Engine:</strong>
          ${ev.replacesRacialHd
            ? `<strong>1-HD Humanoid Mode Active</strong> — Class levels replace the creature's 1 racial HD (PC Class CR = Levels ${draft.gearTier === "pc" ? "+ 0 (PC Gear)" : "- 1 (NPC Gear)"}; NPC Class CR = Levels - 2).`
            : `<strong>Non-Humanoid / Multi-HD Monster Mode</strong> — <strong>Key Classes</strong> for <em>${(draft.role || "combat").toUpperCase()}</em> role add <strong>+1 CR/lvl</strong>; <strong>Non-Key &amp; NPC Classes</strong> add <strong>+0.5 CR/lvl</strong> until non-key levels reach base CR/HD, then +1 CR/lvl!`}
          <div style="margin-top:4px; font-size:0.88em; color:var(--aeris-text-muted);">
            Current Class Breakdown: <strong>${ev.classCrInfo.keyLevels} Key</strong> · <strong>${ev.classCrInfo.nonKeyLevels} Non-Key</strong> · <strong>${ev.classCrInfo.npcLevels} NPC</strong> → Class CR Contribution: <strong>${ev.classCrInfo.isAbsoluteCr ? `CR ${formatCrLabel(ev.classCrInfo.crDelta)}` : `+${ev.classCrInfo.crDelta.toFixed(1)} CR`}</strong>
          </div>
        </div>

        <div class="aeris-card" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <label style="display:flex; align-items:center; gap:6px; cursor:pointer;">
            <input type="checkbox" id="mc-replace-rhd" ${draft.replaceRacialHdWithClass ? "checked" : ""} ${!ev.typeDef.replacesFirstHdWithClass || draft.racialHd > 1 ? "disabled" : ""}>
            <span>Replace 1 Racial HD with First Class Level (1-HD Humanoids Only)</span>
          </label>
          <div style="display:flex; gap:10px; align-items:center;">
            <label style="font-size:0.84em;">Gear Tier:
              <select id="mc-gear-tier">
                <option value="none" ${draft.gearTier === "none" ? "selected" : ""}>None / Natural Only</option>
                <option value="npc" ${draft.gearTier === "npc" ? "selected" : ""}>Standard NPC Gear</option>
                <option value="pc" ${draft.gearTier === "pc" ? "selected" : ""}>Heroic PC Gear (+1 CR)</option>
              </select>
            </label>
            <button type="button" id="mc-apply-elite-btn-2" class="aeris-btn-mini">+ Apply Classed Monster Array (+4/+4/+2/+2/+0/-2)</button>
          </div>
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1.25fr; gap:12px;">
          <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
            <div class="aeris-field-label">Add Compendium Class Levels</div>
            <input type="text" id="mc-cls-search" value="${escHtml(this.classSearch)}" placeholder="🔍 Search pf1.classes (Fighter, Wizard, Rogue, Warrior...)">
            <div class="aeris-list" style="max-height:360px;">
              ${filteredClasses.map(c => {
                const isKey = isClassKeyForRole(c.name, draft.role);
                const isNpc = isNpcClassName(c.name);
                return `
                  <div class="aeris-list-row mc-add-cls-row" data-id="${c._id}" data-pack="${c._packCollection}">
                    <img src="${c.img || "icons/svg/sword.svg"}" width="24" height="24" loading="lazy" />
                    <div class="aeris-row-main">
                      <span class="aeris-row-title">${escHtml(c.name)}</span>
                      <span class="aeris-row-sub">${isNpc ? "NPC Class (+0.5 CR)" : isKey ? `★ Key Class for ${draft.role} (+1 CR/lvl)` : "Non-Key (+0.5 CR/lvl initial)"}</span>
                    </div>
                    <span class="aeris-price-badge">+ Add</span>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="aeris-card" style="display:flex; flex-direction:column; gap:8px;">
            <div class="aeris-section-title" style="margin:0;">Assigned Class Levels (${ev.totalClassHd} Class HD + ${ev.racialHd} Racial HD = ${ev.totalHd} Total HD)</div>
            ${draft.classLevels.length ? draft.classLevels.map((ce, i) => {
              const autoKey = isClassKeyForRole(ce.name, draft.role);
              const isNpc = isNpcClassName(ce.name);
              const effectiveKey = !isNpc && (ce.forceKey === true || (ce.forceKey !== false && autoKey));
              return `
                <div style="display:grid; grid-template-columns: 1.4fr 0.7fr 1.1fr auto; gap:8px; align-items:center; padding:7px 9px; background:#11141c; border-radius:6px; border:1px solid var(--aeris-border);">
                  <div>
                    <strong>${escHtml(ce.name)}</strong>
                    <div style="font-size:0.76em; color:var(--aeris-text-muted);">d${ce.hd * scale} HD · ${ce.bab.toUpperCase()} BAB</div>
                  </div>
                  <div style="display:flex; align-items:center; gap:4px;">
                    <button type="button" class="mc-cls-dec aeris-btn-mini" data-idx="${i}">−</button>
                    <strong style="min-width:22px; text-align:center;">${ce.levels}</strong>
                    <button type="button" class="mc-cls-inc aeris-btn-mini" data-idx="${i}">+</button>
                  </div>
                  <select class="mc-cls-key" data-idx="${i}" ${isNpc ? "disabled" : ""} style="font-size:0.8em;">
                    <option value="auto" ${ce.forceKey === null ? "selected" : ""}>Auto (${isNpc ? "NPC" : autoKey ? "Key" : "Non-Key"})</option>
                    <option value="key" ${ce.forceKey === true ? "selected" : ""}>Force Key (+1 CR/lvl)</option>
                    <option value="nonkey" ${ce.forceKey === false ? "selected" : ""}>Force Non-Key (+0.5)</option>
                  </select>
                  <button type="button" class="mc-del-cls-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                </div>
              `;
            }).join("") : '<div class="aeris-empty-state" style="margin-top:40px;">No class levels added yet. Click any class on the left to add levels to this monster (works for Humanoids, Dragons, Giants, Undead, Outsiders, etc.).</div>'}
          </div>
        </div>
      `;
    }

    // ── TAB 6: SKILLS & FEATS ──
    else if (activeTab === "skills") {
      const fTerm = (this.featSearch || "").trim().toLowerCase();
      const filteredFeats = (fTerm ? feats.filter(f => f.name.toLowerCase().includes(fTerm)) : feats).slice(0, 80);
      const spentSkills1x = Object.values(draft.skillRanks || {}).reduce((a, b) => a + Math.max(0, Number(b || 0)), 0);
      const remSkills1x = ev.totalSkillPoints1x - spentSkills1x;

      tabBody = `
        <div style="display:grid; grid-template-columns: 1.15fr 1fr; gap:12px;">
          <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="aeris-section-title" style="margin:0;">Skill Ranks (Max ${ev.totalHd * scale} per skill)</span>
              <span class="aeris-count-pill" style="color:${remSkills1x < 0 ? "var(--aeris-danger)" : "var(--aeris-success)"};">Remaining: ${remSkills1x * scale} / ${ev.totalSkillPoints1x * scale}</span>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:4px 12px; max-height:430px; overflow-y:auto;">
              ${CORE_SKILLS.map(sk => {
                const r = Number(draft.skillRanks?.[sk.id] || 0);
                const bonus = (r * scale) + (ev.abilityModsScaled[sk.ab] || 0) + (r > 0 ? 3 * scale : 0);
                return `
                  <div style="display:flex; justify-content:space-between; align-items:center; padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.82em;">
                    <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"><strong>${sk.name}</strong></span>
                    <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                      <button type="button" class="mc-sk-dec aeris-btn-mini" data-id="${sk.id}" ${r <= 0 ? "disabled" : ""}>−</button>
                      <strong style="min-width:24px; text-align:center;">${r * scale}</strong>
                      <button type="button" class="mc-sk-inc aeris-btn-mini" data-id="${sk.id}" ${r >= ev.totalHd ? "disabled" : ""}>+</button>
                      <span class="aeris-price-badge" style="min-width:42px; text-align:center;">${bonus >= 0 ? `+${bonus}` : bonus}</span>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="aeris-card" style="display:flex; flex-direction:column; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span class="aeris-section-title" style="margin:0;">Monster Feats</span>
              <span class="aeris-count-pill">Selected: ${draft.feats.length} / ${ev.totalFeatsExpected} expected</span>
            </div>
            <input type="text" id="mc-feat-search" value="${escHtml(this.featSearch)}" placeholder="🔍 Search pf1.feats (e.g. Power Attack, Multiattack, Toughness)...">
            <div class="aeris-list" style="max-height:200px;">
              ${filteredFeats.map(f => `
                <div class="aeris-list-row mc-add-feat-row" data-id="${f._id}" data-pack="${f._packCollection}" data-name="${escHtml(f.name)}">
                  <img src="${f.img || "icons/sundries/books/book-red-exclamation.webp"}" width="22" height="22" loading="lazy" />
                  <div class="aeris-row-main"><span class="aeris-row-title">${escHtml(f.name)}</span></div>
                  <span class="aeris-price-badge">+ Add</span>
                </div>
              `).join("")}
            </div>
            <div class="aeris-field-label" style="margin-top:4px;">Selected Feats</div>
            <div class="aeris-list" style="max-height:170px;">
              ${draft.feats.map((f, i) => `
                <div class="aeris-list-row" style="justify-content:space-between;">
                  <span><strong>${escHtml(f.name)}</strong></span>
                  <button type="button" class="mc-del-feat-btn aeris-btn-mini" data-idx="${i}" style="color:var(--aeris-danger);">✕</button>
                </div>
              `).join("") || '<div class="aeris-empty-state">Click feats above to assign them to this monster.</div>'}
            </div>
          </div>
        </div>
      `;
    }

    // ── TAB 7: LORE, DESCRIPTION, ECOLOGY & TACTICS ──
    else {
      tabBody = `
        <div class="aeris-card" style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px;">
          <div><label class="aeris-field-label">Environment</label><input type="text" class="mc-lore-inp" data-k="environment" value="${escHtml(draft.lore.environment)}" placeholder="e.g. Temperate forests, Underground"></div>
          <div><label class="aeris-field-label">Organization</label><input type="text" class="mc-lore-inp" data-k="organization" value="${escHtml(draft.lore.organization)}" placeholder="e.g. Solitary, pair, or brood (3-6)"></div>
          <div><label class="aeris-field-label">Treasure</label><input type="text" class="mc-lore-inp" data-k="treasure" value="${escHtml(draft.lore.treasure)}" placeholder="e.g. Standard, Double, Incidental, None"></div>
        </div>
        <div class="aeris-card">
          <label class="aeris-field-label">Monster Description &amp; Appearance (Visible in Bestiary / Biography)</label>
          <textarea class="mc-lore-inp" data-k="description" rows="5" placeholder="Describe the creature's appearance, behavior, and lore..." style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:7px;">${draft.lore.description || ""}</textarea>
        </div>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
          <div class="aeris-card">
            <label class="aeris-field-label">Combat Tactics (Before / During Combat / Morale)</label>
            <textarea class="mc-lore-inp" data-k="tactics" rows="4" placeholder="How does this monster open combat, use abilities, or retreat?" style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:7px;">${draft.lore.tactics || ""}</textarea>
          </div>
          <div class="aeris-card">
            <label class="aeris-field-label">GM Secret Notes</label>
            <textarea class="mc-lore-inp" data-k="gmNotes" rows="4" placeholder="Plot hooks, hidden weaknesses, campaign encounter notes..." style="width:100%; background:#11141c; color:var(--aeris-text); border:1px solid var(--aeris-border-strong); border-radius:5px; padding:7px;">${draft.lore.gmNotes || ""}</textarea>
          </div>
        </div>
      `;
    }

    // ── FULL SHELL: PERSISTENT LIVE CR & BENCHMARK SIDEBAR + TABBED WORKSPACE ──
    const effectiveDisplayCr = draft.manualCrOverride !== "" && draft.manualCrOverride !== null && draft.manualCrOverride !== undefined
      ? formatCrLabel(draft.manualCrOverride)
      : ev.computedCrRow.label;

    wrapper.innerHTML = `
      <div class="aeris-columns" style="flex:1; gap:12px;">
        <aside class="aeris-panel" style="width:315px; flex-shrink:0; justify-content:space-between; gap:8px;">
          <div class="aeris-col-scroll" style="display:flex; flex-direction:column; gap:8px; padding-right:2px;">
            <div class="aeris-card" style="display:flex; align-items:center; gap:10px;">
              <img src="${escHtml(draft.tokenImg || draft.portrait)}" width="48" height="48" style="border-radius:50%; border:2px solid var(--aeris-accent); object-fit:cover; background:#0c0f15;" />
              <div style="min-width:0;">
                <strong style="display:block; color:var(--aeris-accent-strong); font-size:1.05em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(draft.name || "Custom Monster")}</strong>
                <div style="font-size:0.76em; color:var(--aeris-text-muted);">${ev.sizeDef.label} ${ev.typeDef.label} · ${ev.totalHd} HD · ${(draft.alignment || "n").toUpperCase()}</div>
                <div style="font-size:0.74em; color:var(--aeris-text-muted);">Knowledge (${ev.typeDef.knowledge.toUpperCase()}) DC ${ev.scaled.knowledgeDc}</div>
              </div>
            </div>

            <div class="aeris-card" style="text-align:center; border-color:${crStatusColor};">
              <div style="display:flex; justify-content:space-around; align-items:center;">
                <div>
                  <div class="aeris-field-label">Computed CR</div>
                  <strong style="font-size:1.7em; color:${crStatusColor};">CR ${effectiveDisplayCr}</strong>
                </div>
                <div>
                  <div class="aeris-field-label">Target CR</div>
                  <strong style="font-size:1.3em;">CR ${ev.targetCrRow.label}</strong>
                </div>
              </div>
              <div style="font-size:0.8em; font-weight:700; color:${crStatusColor}; margin-top:2px;">${crStatusLabel} · ${ev.computedCrRow.xp.toLocaleString()} XP</div>
              <div style="font-size:0.74em; color:var(--aeris-text-muted); margin-top:4px; border-top:1px solid rgba(255,255,255,0.08); padding-top:4px;">
                Def CR <strong>${ev.defensiveCr}</strong> · Off CR <strong>${ev.offensiveCr}</strong> · Abilities <strong>${ev.netAbilityCr >= 0 ? "+" : ""}${ev.netAbilityCr}</strong>${ev.templateCrSum ? ` · Tpl <strong>${ev.templateCrSum >= 0 ? "+" : ""}${ev.templateCrSum}</strong>` : ""}${ev.raceRpCr ? ` · Race <strong>+${ev.raceRpCr}</strong>` : ""}
              </div>
            </div>

            <div class="aeris-card" style="font-size:0.8em;">
              <div class="aeris-field-label" style="margin-bottom:4px;">Paizo Bestiary Benchmark (CR ${ev.targetCrRow.label} · ${draft.isD200 ? "D200 10x" : "PF1e 1x"})</div>
              <div style="display:grid; grid-template-columns: 0.9fr 0.8fr 0.9fr 0.8fr; gap:3px; padding:2px 0; border-bottom:1px solid var(--aeris-border); font-weight:700; color:var(--aeris-text-muted);">
                <div>Stat</div><div>Yours</div><div>Target</div><div>Match</div>
              </div>
              ${[
                ["HP", ev.scaled.hp, ev.bench.hp, 0.22],
                ["AC", ev.scaled.ac, ev.bench.ac, 0.12],
                ["High Atk", `+${ev.scaled.highAtk}`, `+${ev.bench.highAtk}`, 0.20, ev.scaled.highAtk, ev.bench.highAtk],
                ["Avg DPR", ev.scaled.dpr, ev.bench.highDmg, 0.25],
                ["Save DC", ev.scaled.primaryDc, ev.bench.primaryDc, 0.12],
                ["Best Save", `+${Math.max(ev.scaled.fort, ev.scaled.ref, ev.scaled.will)}`, `+${ev.bench.goodSave}`, 0.22, Math.max(ev.scaled.fort, ev.scaled.ref, ev.scaled.will), ev.bench.goodSave]
              ].map(([lbl, dispVal, dispBench, tol, rawA, rawB]) => {
                const a = rawA !== undefined ? rawA : Number(dispVal);
                const b = rawB !== undefined ? rawB : Number(dispBench);
                return `
                  <div style="display:grid; grid-template-columns: 0.9fr 0.8fr 0.9fr 0.8fr; gap:3px; padding:3px 0; border-bottom:1px solid rgba(255,255,255,0.04);">
                    <span>${lbl}</span><strong>${dispVal}</strong><span style="color:var(--aeris-text-muted);">${dispBench}</span><span>${this._benchmarkBadge(a, b, tol)}</span>
                  </div>
                `;
              }).join("")}
              <div style="display:flex; justify-content:space-between; margin-top:5px; font-size:0.9em; color:var(--aeris-text-muted);">
                <span>Fort ${ev.scaled.fort >= 0 ? `+${ev.scaled.fort}` : ev.scaled.fort}</span>
                <span>Ref ${ev.scaled.ref >= 0 ? `+${ev.scaled.ref}` : ev.scaled.ref}</span>
                <span>Will ${ev.scaled.will >= 0 ? `+${ev.scaled.will}` : ev.scaled.will}</span>
              </div>
              <div style="display:flex; justify-content:space-between; margin-top:2px; font-size:0.9em; color:var(--aeris-text-muted);">
                <span>BAB +${ev.scaled.bab}</span>
                <span>Touch ${ev.scaled.touchAc}</span>
                <span>FF ${ev.scaled.ffAc}</span>
              </div>
            </div>
          </div>

          <div style="display:flex; flex-direction:column; gap:6px; border-top:1px solid var(--aeris-border); padding-top:8px;">
            <div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:3px;">
                <label class="aeris-field-label" style="margin:0;">Destination Compendium</label>
                <button type="button" id="mc-new-pack-btn" class="aeris-btn-mini" style="padding:2px 6px; font-size:0.74em;">+ New Pack</button>
              </div>
              <select id="mc-target-pack" style="width:100%; font-size:0.82em;">
                <option value="__default__" ${this.targetPackCollection === "__default__" ? "selected" : ""}>✨ ${DEFAULT_BESTIARY_PACK_LABEL} (Auto Unlocked)</option>
                ${unlockedPacks.filter(p => p.collection !== `world.${DEFAULT_BESTIARY_PACK_NAME}`).map(p => `
                  <option value="${escHtml(p.collection)}" ${this.targetPackCollection === p.collection ? "selected" : ""}>📚 ${escHtml(p.metadata?.label || p.collection)} (Unlocked)</option>
                `).join("")}
                <option value="__world_only__" ${this.targetPackCollection === "__world_only__" ? "selected" : ""}>📁 World Actors Directory Only</option>
              </select>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:0.78em;">
              <label><input type="checkbox" id="mc-also-world" ${this.alsoAddToWorldActors ? "checked" : ""}> Also copy to Actors</label>
              <label><input type="checkbox" id="mc-open-sheet" ${this.openSheetAfter ? "checked" : ""}> Open Sheet</label>
            </div>
            <button type="button" id="mc-create-btn" class="aeris-btn-primary" style="padding:10px; font-size:0.96em;">🐉 Create Monster in Compendium</button>
            <button type="button" id="mc-reset-btn" class="aeris-btn-mini" style="padding:5px; color:var(--aeris-danger);">↺ Reset Monster</button>
          </div>
        </aside>

        <main class="aeris-col" style="flex:1; gap:8px;">
          <div style="display:flex; gap:5px; flex-wrap:wrap; border-bottom:1px solid var(--aeris-border); padding-bottom:6px;">
            ${tabs.map(t => `
              <button type="button" class="mc-tab-btn aeris-tab-btn ${activeTab === t.id ? "active" : ""}" data-tab="${t.id}" style="padding:6px 11px; font-size:0.82em;">${t.label}</button>
            `).join("")}
          </div>
          <div class="aeris-panel aeris-col-scroll" style="flex:1; gap:10px;">
            ${tabBody}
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
              name: e.name,
              img: e.img || "icons/svg/mystery-man.svg",
              cr: e.system?.details?.cr?.base ?? 1,
              id: e._id,
              pack: p.collection,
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
            this._hydrateDraftFromActor(doc);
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

  _hydrateDraftFromActor(doc) {
    const sys = doc.system || {};
    const isSrc10x = Boolean(doc.getFlag?.(MODULE_ID, "rulesetMode") === "d200")
      || Number(sys.abilities?.str?.value || 10) >= 50;
    const div = isSrc10x ? 10 : 1;

    const racialCls = doc.items?.find(i => i.type === "class" && i.system?.subType === "racial");
    const cTypeRaw = String(racialCls?.system?.creatureType || "magicalBeast");
    const cType = CREATURE_TYPES[cTypeRaw] ? cTypeRaw : "magicalBeast";
    const cr = Number(sys.details?.cr?.base ?? 1);

    this.draft.name = `${doc.name} (Custom)`;
    this.draft.portrait = doc.img || "icons/svg/mystery-man.svg";
    this.draft.tokenImg = doc.prototypeToken?.texture?.src || doc.img || "icons/svg/mystery-man.svg";
    this.draft.targetCr = cr;
    this.draft.creatureType = cType;
    this.draft.size = SIZE_DATA[sys.traits?.size] ? sys.traits.size : "med";
    this.draft.alignment = sys.details?.alignment || "n";
    this.draft.racialHd = Math.max(1, Number(racialCls?.system?.level || 1));

    for (const k of ["str", "dex", "con", "int", "wis", "cha"]) {
      const raw = sys.abilities?.[k]?.value;
      if (raw === null || raw === undefined) {
        if (k === "int") this.draft.isMindless = true;
      } else {
        this.draft.abilities[k] = Math.max(1, Math.round(Number(raw) / div));
      }
    }

    const natRaw = Number(sys.attributes?.naturalAC || 0);
    this.draft.naturalAc = Number.isFinite(natRaw) ? Math.round(natRaw / div) : 0;
    this.draft.speeds.land = Number(sys.attributes?.speed?.land?.base ?? 30);
    this.draft.speeds.fly = Number(sys.attributes?.speed?.fly?.base ?? 0);
    this.draft.speeds.swim = Number(sys.attributes?.speed?.swim?.base ?? 0);
    this.draft.speeds.climb = Number(sys.attributes?.speed?.climb?.base ?? 0);
    this.draft.speeds.burrow = Number(sys.attributes?.speed?.burrow?.base ?? 0);

    // Import attacks
    const atkItems = doc.items?.filter(i => i.type === "attack") || [];
    if (atkItems.length > 0) {
      this.draft.attacks = atkItems.slice(0, 6).map(a => {
        const acts = Object.values(a.system?.actions || {});
        const firstAct = acts[0] || {};
        const dieStr = String(firstAct.damage?.parts?.[0]?.formula || "1d6").replace(/d(\d+)/i, (m, f) => {
          const fn = Number(f);
          return `d${fn >= 40 && fn % 10 === 0 ? fn / 10 : fn}`;
        });
        return {
          id: foundry.utils.randomID(6),
          name: a.name,
          medDie: "1d6",
          customDie: dieStr,
          count: 1,
          primary: a.system?.primaryAttack !== false,
          isWeapon: a.system?.subType === "weapon",
          isRanged: firstAct.actionType === "rwak",
          isTouch: Boolean(firstAct.touch),
          dmgType: "B/P/S",
          enh: Number(a.system?.enh || 0),
          extraAtk: 0,
          extraDmg: 0,
          bonusDice: "",
          img: a.img || "icons/creatures/abilities/fang-tooth-blood-red.webp"
        };
      });
    }

    // Import class levels (non-racial)
    const nonRacialClasses = doc.items?.filter(i => i.type === "class" && i.system?.subType !== "racial") || [];
    this.draft.classLevels = nonRacialClasses.map(c => ({
      ...estimateClassMeta(c),
      levels: Math.max(1, Number(c.system?.level || 1)),
      isCustom: true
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

    // Tabs
    root.querySelectorAll(".mc-tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        this.activeTab = btn.dataset.tab;
        this.render();
      });
    });

    // Sidebar destination & creation
    root.querySelector("#mc-target-pack")?.addEventListener("change", e => {
      this.targetPackCollection = e.target.value;
    });
    root.querySelector("#mc-also-world")?.addEventListener("change", e => {
      this.alsoAddToWorldActors = e.target.checked;
    });
    root.querySelector("#mc-open-sheet")?.addEventListener("change", e => {
      this.openSheetAfter = e.target.checked;
    });
    root.querySelector("#mc-new-pack-btn")?.addEventListener("click", async () => {
      const label = await DialogV2.prompt({
        window: { title: "Create New Unlocked Monster Compendium" },
        content: `<div class="form-group"><label>Compendium Title</label><input type="text" name="packLabel" value="Custom Bestiary" autofocus /></div>`,
        ok: {
          label: "Create Compendium",
          callback: (ev, btn, dlg) => dlg.element.querySelector('[name="packLabel"]')?.value?.trim() || ""
        }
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

    root.querySelector("#mc-reset-btn")?.addEventListener("click", async () => {
      const ok = await DialogV2.confirm({
        window: { title: "Reset Monster Creator?" },
        content: "<p>Reset all fields to a fresh CR 5 monster template?</p>"
      });
      if (!ok) return;
      this.draft = this._createDefaultDraft();
      this.render();
    });

    root.querySelector("#mc-create-btn")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      btn.textContent = "⏳ Forging Monster...";
      try {
        const res = await createMonsterFromDraft(this.draft, {
          targetPackCollection: this.targetPackCollection,
          alsoAddToWorldActors: this.alsoAddToWorldActors,
          openSheetAfter: this.openSheetAfter
        });
        const packLabel = res.pack ? `"${res.pack.metadata?.label || res.pack.collection}"` : "World Actors";
        ui.notifications.info(`🐉 Created "${this.draft.name}" (CR ${formatCrLabel(res.finalCr)}) in ${packLabel}!`);
        btn.disabled = false;
        btn.textContent = "🐉 Create Monster in Compendium";
        this.render();
      } catch (err) {
        console.error(`[${MODULE_ID}] Failed to create monster:`, err);
        ui.notifications.error(`Monster creation failed: ${err.message}`);
        btn.disabled = false;
        btn.textContent = "🐉 Create Monster in Compendium";
      }
    });

    // ── TAB 1 Listeners ──
    const openImgPicker = (currentPath, onPicked) => {
      const FP = foundry.applications?.apps?.FilePicker?.implementation || globalThis.FilePicker;
      if (!FP) return ui.notifications.warn("FilePicker unavailable; paste an image path/URL.");
      new FP({ type: "image", current: currentPath || "", callback: onPicked }).render(true);
    };
    root.querySelector("#mc-pick-portrait")?.addEventListener("click", () => {
      openImgPicker(this.draft.portrait, (path) => {
        const syncToken = this.draft.tokenImg === this.draft.portrait;
        this.draft.portrait = path;
        if (syncToken) this.draft.tokenImg = path;
        this.render();
      });
    });
    root.querySelector("#mc-pick-token")?.addEventListener("click", () => {
      openImgPicker(this.draft.tokenImg, (path) => {
        this.draft.tokenImg = path;
        this.render();
      });
    });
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
    root.querySelector("#mc-actor-link")?.addEventListener("change", e => { this.draft.actorLink = e.target.checked; });
    root.querySelector("#mc-import-existing-btn")?.addEventListener("click", () => this._openCloneExistingDialog());

    root.querySelector("#mc-name")?.addEventListener("input", e => { this.draft.name = e.target.value; });
    root.querySelector("#mc-target-cr")?.addEventListener("change", e => { this.draft.targetCr = Number(e.target.value); this.render(); });
    root.querySelector("#mc-snap-cr-btn")?.addEventListener("click", () => {
      snapMonsterDraftToTargetCr(this.draft, this.draft.targetCr);
      ui.notifications.info(`⚖️ Snapped stats to Paizo Bestiary CR ${formatCrLabel(this.draft.targetCr)} benchmarks!`);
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
    root.querySelector("#mc-manual-cr")?.addEventListener("change", e => {
      this.draft.manualCrOverride = e.target.value === "" ? "" : Number(e.target.value);
      this.render();
    });
    root.querySelector("#mc-d200-mode")?.addEventListener("change", e => { this.draft.isD200 = e.target.checked; this.render(); });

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

    // Special Race pickers
    root.querySelector("#mc-race-search")?.addEventListener("input", e => { this.raceSearch = e.target.value; this.render(); });
    root.querySelectorAll(".mc-pick-race-btn").forEach(btn => btn.addEventListener("click", async () => {
      const doc = await CompendiumCache.getDocument(btn.dataset.pack, btn.dataset.id);
      if (!doc) return;
      const { mods, hasFlexPlus2 } = parseRaceAbilityMods(doc);
      const isPowerful = /\b(drow noble|gargoyle|centaur|kasatha|trox|drider|svirfneblin|munavri)\b/i.test(doc.name);
      this.draft.specialRace = {
        id: doc.id,
        pack: btn.dataset.pack,
        name: doc.name,
        img: doc.img,
        rp: isPowerful ? 25 : 10,
        mods,
        hasFlexPlus2,
        flexAbility: hasFlexPlus2 ? "str" : "",
        isCustom: false
      };
      if (doc.system?.size && SIZE_DATA[doc.system.size]) this.draft.size = doc.system.size;
      this.render();
    }));
    root.querySelector("#mc-custom-race-btn")?.addEventListener("click", () => {
      this.draft.specialRace = {
        isCustom: true,
        name: "Custom Monster Heritage",
        rp: 20,
        mods: { str: 2, dex: 0, con: 2, int: 0, wis: 0, cha: 0 },
        hasFlexPlus2: false,
        flexAbility: ""
      };
      this.render();
    });
    root.querySelector("#mc-clear-race-btn")?.addEventListener("click", () => { this.draft.specialRace = null; this.render(); });
    root.querySelector("#mc-race-rp")?.addEventListener("change", e => {
      if (this.draft.specialRace) this.draft.specialRace.rp = Math.max(5, parseInt(e.target.value, 10) || 10);
      this.render();
    });
    root.querySelector("#mc-race-flex")?.addEventListener("change", e => {
      if (this.draft.specialRace) this.draft.specialRace.flexAbility = e.target.value;
      this.render();
    });

    // ── TAB 2 Listeners (Stats & Defenses) ──
    const applyEliteArray = () => {
      const roleOrder = this.draft.role === "spell"
        ? ["cha", "int", "con", "dex", "wis", "str"]
        : this.draft.role === "skill"
          ? ["dex", "int", "con", "str", "wis", "cha"]
          : ["str", "con", "dex", "wis", "int", "cha"];
      const deltas = [4, 4, 2, 2, 0, -2];
      roleOrder.forEach((ab, i) => {
        this.draft.abilities[ab] = Math.max(3, Number(this.draft.abilities[ab] ?? 10) + deltas[i]);
      });
      ui.notifications.info("Applied PF1e Classed Monster Ability Adjustments (+4, +4, +2, +2, +0, -2)!");
      this.render();
    };
    root.querySelector("#mc-apply-elite-btn")?.addEventListener("click", applyEliteArray);
    root.querySelector("#mc-apply-elite-btn-2")?.addEventListener("click", applyEliteArray);
    root.querySelector("#mc-apply-heroic-btn")?.addEventListener("click", () => {
      const roleOrder = this.draft.role === "spell"
        ? ["cha", "int", "con", "dex", "wis", "str"]
        : this.draft.role === "skill"
          ? ["dex", "int", "con", "str", "wis", "cha"]
          : ["str", "con", "dex", "wis", "cha", "int"];
      const vals = [15, 14, 13, 12, 10, 8];
      roleOrder.forEach((ab, i) => { this.draft.abilities[ab] = vals[i]; });
      this.render();
    });
    root.querySelector("#mc-mindless")?.addEventListener("change", e => { this.draft.isMindless = e.target.checked; this.render(); });
    root.querySelectorAll(".mc-ab-inp").forEach(inp => inp.addEventListener("change", () => {
      const raw = parseInt(inp.value, 10) || (10 * scale);
      this.draft.abilities[inp.dataset.ab] = Math.max(1, Math.round(raw / scale));
      this.render();
    }));
    root.querySelectorAll(".mc-num-scaled").forEach(inp => inp.addEventListener("change", () => {
      const raw = parseInt(inp.value, 10) || 0;
      this.draft[inp.dataset.k] = Math.round(raw / scale);
      this.render();
    }));
    root.querySelectorAll(".mc-save-bonus").forEach(inp => inp.addEventListener("change", () => {
      const raw = parseInt(inp.value, 10) || 0;
      this.draft.saveBonus[inp.dataset.k] = Math.round(raw / scale);
      this.render();
    }));
    root.querySelector("#mc-dr-bypass")?.addEventListener("input", e => { this.draft.drBypass = e.target.value; });
    root.querySelector("#mc-regen-bypass")?.addEventListener("input", e => { this.draft.regenBypass = e.target.value; });
    root.querySelector("#mc-sr-en")?.addEventListener("change", e => { this.draft.srEnabled = e.target.checked; this.render(); });
    root.querySelector("#mc-imm")?.addEventListener("input", e => { this.draft.immunities = e.target.value; });
    root.querySelector("#mc-res")?.addEventListener("input", e => { this.draft.resistances = e.target.value; });
    root.querySelector("#mc-vuln")?.addEventListener("input", e => { this.draft.vulnerabilities = e.target.value; });
    root.querySelector("#mc-lang")?.addEventListener("input", e => { this.draft.languages = e.target.value; });
    root.querySelectorAll(".mc-sense").forEach(inp => inp.addEventListener("change", () => {
      this.draft.senses[inp.dataset.k] = Math.max(0, parseInt(inp.value, 10) || 0);
    }));
    root.querySelector("#mc-llv")?.addEventListener("change", e => { this.draft.senses.lowLight = e.target.checked; });
    root.querySelector("#mc-sense-custom")?.addEventListener("input", e => { this.draft.senses.custom = e.target.value; });

    // ── TAB 3 Listeners (Attacks & Spells) ──
    root.querySelector("#mc-multiattack")?.addEventListener("change", e => { this.draft.hasMultiattack = e.target.checked; this.render(); });
    root.querySelectorAll(".mc-add-atk-preset").forEach(btn => btn.addEventListener("click", () => {
      const p = NATURAL_ATTACK_PRESETS.find(x => x.id === btn.dataset.pid);
      if (!p) return;
      this.draft.attacks.push({ ...p, id: foundry.utils.randomID(6), enh: 0, extraAtk: 0, extraDmg: 0, bonusDice: "", customDie: "", notes: "" });
      this.render();
    }));
    root.querySelectorAll(".mc-atk-field").forEach(el => {
      const evType = el.tagName === "SELECT" || el.type === "number" ? "change" : "change";
      el.addEventListener(evType, () => {
        const atk = this.draft.attacks[Number(el.dataset.idx)];
        if (!atk) return;
        const f = el.dataset.f;
        if (f === "primary") atk.primary = el.value === "true";
        else if (["count", "extraAtk", "extraDmg"].includes(f)) atk[f] = parseInt(el.value, 10) || 0;
        else atk[f] = el.value;
        this.render();
      });
    });
    root.querySelectorAll(".mc-del-atk-btn").forEach(btn => btn.addEventListener("click", () => {
      this.draft.attacks.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));
    root.querySelector("#mc-cast-en")?.addEventListener("change", e => { this.draft.spellcasting.enabled = e.target.checked; this.render(); });
    root.querySelector("#mc-cast-cl")?.addEventListener("change", e => { this.draft.spellcasting.cl = Math.max(1, parseInt(e.target.value, 10) || 1); this.render(); });
    root.querySelector("#mc-cast-ab")?.addEventListener("change", e => { this.draft.spellcasting.ability = e.target.value; });
    root.querySelector("#mc-spell-search")?.addEventListener("input", e => { this.spellSearch = e.target.value; this.render(); });
    root.querySelectorAll(".mc-add-spell-row").forEach(row => row.addEventListener("click", () => {
      if (this.draft.spellcasting.spells.some(s => s.id === row.dataset.id)) return;
      this.draft.spellcasting.spells.push({ id: row.dataset.id, pack: row.dataset.pack, name: row.dataset.name });
      this.render();
    }));
    root.querySelectorAll(".mc-del-spell-btn").forEach(btn => btn.addEventListener("click", () => {
      this.draft.spellcasting.spells.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));

    // ── TAB 4 Listeners (Abilities & Templates) ──
    root.querySelectorAll(".mc-tpl-cb").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(this.draft.templates || []);
      if (cb.checked) set.add(cb.dataset.tid);
      else set.delete(cb.dataset.tid);
      this.draft.templates = Array.from(set);
      this.render();
    }));
    root.querySelector("#mc-ab-search")?.addEventListener("input", e => { this.abilitySearch = e.target.value; this.render(); });
    root.querySelector("#mc-ab-cat")?.addEventListener("change", e => { this.abilityCatFilter = e.target.value; this.render(); });
    root.querySelector("#mc-ab-src")?.addEventListener("change", e => { this.abilitySourceFilter = e.target.value; this.render(); });
    root.querySelectorAll(".mc-ab-cb").forEach(cb => cb.addEventListener("change", () => {
      const set = new Set(this.draft.abilityIds || []);
      if (cb.checked) set.add(cb.dataset.aid);
      else set.delete(cb.dataset.aid);
      this.draft.abilityIds = Array.from(set);
      this.render();
    }));
    root.querySelector("#mc-add-cab-btn")?.addEventListener("click", () => {
      const name = root.querySelector("#mc-cab-name")?.value?.trim();
      if (!name) return ui.notifications.warn("Enter a custom ability name.");
      const abilityType = root.querySelector("#mc-cab-type")?.value || "su";
      const crCost = Number(root.querySelector("#mc-cab-cr")?.value || 0.5);
      const description = root.querySelector("#mc-cab-desc")?.value?.trim() || "";
      this.draft.customAbilities.push({ name, abilityType, crCost, description });
      this.render();
    });
    root.querySelectorAll(".mc-del-cab-btn").forEach(btn => btn.addEventListener("click", () => {
      this.draft.customAbilities.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));

    // ── TAB 5 Listeners (Class Levels) ──
    root.querySelector("#mc-replace-rhd")?.addEventListener("change", e => { this.draft.replaceRacialHdWithClass = e.target.checked; this.render(); });
    root.querySelector("#mc-gear-tier")?.addEventListener("change", e => { this.draft.gearTier = e.target.value; this.render(); });
    root.querySelector("#mc-cls-search")?.addEventListener("input", e => { this.classSearch = e.target.value; this.render(); });
    root.querySelectorAll(".mc-add-cls-row").forEach(row => row.addEventListener("click", async () => {
      const existing = this.draft.classLevels.find(c => c.id === row.dataset.id && c.pack === row.dataset.pack);
      if (existing) {
        existing.levels = Math.min(20, existing.levels + 1);
        this.render();
        return;
      }
      const doc = await CompendiumCache.getDocument(row.dataset.pack, row.dataset.id);
      if (!doc) return;
      const meta = estimateClassMeta(doc);
      meta.pack = row.dataset.pack;
      this.draft.classLevels.push(meta);
      if (this.draft.creatureType === "humanoid" && this.draft.racialHd <= 1) {
        this.draft.replaceRacialHdWithClass = true;
      }
      this.render();
    }));
    root.querySelectorAll(".mc-cls-dec").forEach(btn => btn.addEventListener("click", () => {
      const ce = this.draft.classLevels[Number(btn.dataset.idx)];
      if (ce) ce.levels = Math.max(1, ce.levels - 1);
      this.render();
    }));
    root.querySelectorAll(".mc-cls-inc").forEach(btn => btn.addEventListener("click", () => {
      const ce = this.draft.classLevels[Number(btn.dataset.idx)];
      if (ce) ce.levels = Math.min(20, ce.levels + 1);
      this.render();
    }));
    root.querySelectorAll(".mc-cls-key").forEach(sel => sel.addEventListener("change", () => {
      const ce = this.draft.classLevels[Number(sel.dataset.idx)];
      if (!ce) return;
      ce.forceKey = sel.value === "key" ? true : sel.value === "nonkey" ? false : null;
      this.render();
    }));
    root.querySelectorAll(".mc-del-cls-btn").forEach(btn => btn.addEventListener("click", () => {
      this.draft.classLevels.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));

    // ── TAB 6 Listeners (Skills & Feats) ──
    root.querySelectorAll(".mc-sk-dec").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      this.draft.skillRanks[id] = Math.max(0, (this.draft.skillRanks[id] || 0) - 1);
      this.render();
    }));
    root.querySelectorAll(".mc-sk-inc").forEach(btn => btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      this.draft.skillRanks[id] = (this.draft.skillRanks[id] || 0) + 1;
      this.render();
    }));
    root.querySelector("#mc-feat-search")?.addEventListener("input", e => { this.featSearch = e.target.value; this.render(); });
    root.querySelectorAll(".mc-add-feat-row").forEach(row => row.addEventListener("click", () => {
      if (this.draft.feats.some(f => f.id === row.dataset.id)) return;
      this.draft.feats.push({ id: row.dataset.id, pack: row.dataset.pack, name: row.dataset.name });
      this.render();
    }));
    root.querySelectorAll(".mc-del-feat-btn").forEach(btn => btn.addEventListener("click", () => {
      this.draft.feats.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));

    // ── TAB 7 Listeners (Lore & Ecology) ──
    root.querySelectorAll(".mc-lore-inp").forEach(el => {
      el.addEventListener("input", () => {
        this.draft.lore[el.dataset.k] = el.value;
      });
    });
  }
}

export function openMonsterCreator() {
  if (!game.user.isGM) {
    ui.notifications.warn("The Monster Creator is a GM-only tool.");
    return null;
  }
  const app = new MonsterCreatorApp();
  app.render({ force: true });
  return app;
}
