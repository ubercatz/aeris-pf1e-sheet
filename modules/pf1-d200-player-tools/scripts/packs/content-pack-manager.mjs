/**
 * @file scripts/packs/content-pack-manager.mjs
 * Unified Modular Expansion Content Pack Manager for PF1e D200 Master Character Creator.
 * Manages all 6 built-in expansion packs (Paizo 1PP Prestige, Paizo 1PP Archetypes & Class Options,
 * Dreamscarred Press Ultimate Psionics, Dreamscarred Press Path of War, Drop Dead Studios
 * Spheres of Power/Might/Champions, and Akashic Mysteries & Classic d20PFSRD 3PP)
 * PLUS dynamic discovery of installed external Foundry Item Compendium Packs.
 */

import { PACK_PAIZO_PRESTIGE } from "./pack-paizo-prestige.mjs";
import { PACK_PAIZO_ARCHETYPES } from "./pack-paizo-archetypes.mjs";
import { PACK_D20PFSRD_3PP_ARCHETYPES } from "./pack-d20pfsrd-3pp-archetypes.mjs";
import { PACK_DSP_PSIONICS } from "./pack-dsp-psionics.mjs";
import { PACK_DSP_PATH_OF_WAR } from "./pack-dsp-path-of-war.mjs";
import { PACK_DDS_SPHERES } from "./pack-dds-spheres.mjs";
import { PACK_AKASHIC_AND_3PP } from "./pack-akashic-and-3pp.mjs";

const MODULE_ID = "pf1-altsheet-reworked";

export function getCustomGmArchetypes() {
  try {
    const arr = globalThis.game?.settings?.get(MODULE_ID, "customArchetypes");
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

export const ALL_BUILTIN_PACKS = [
  PACK_PAIZO_PRESTIGE,
  PACK_PAIZO_ARCHETYPES,
  PACK_D20PFSRD_3PP_ARCHETYPES,
  PACK_DSP_PSIONICS,
  PACK_DSP_PATH_OF_WAR,
  PACK_DDS_SPHERES,
  PACK_AKASHIC_AND_3PP
];

const PACK_BY_ID = new Map(ALL_BUILTIN_PACKS.map(p => [p.id, p]));

export const POWER_SYSTEM_META = {
  spells: { label: "Spells", plural: "Spells", icon: "✨", itemLabel: "Spell" },
  psionics: { label: "Psionic Powers", plural: "Powers", icon: "🔮", itemLabel: "Psionic Power" },
  maneuvers: { label: "Martial Maneuvers & Stances", plural: "Maneuvers", icon: "⚔️", itemLabel: "Maneuver / Stance" },
  spheres: { label: "Magic & Combat Sphere Talents", plural: "Sphere Talents", icon: "🌐", itemLabel: "Sphere Talent" },
  akasha: { label: "Akashic Veils & Pact Seals", plural: "Veils / Seals", icon: "💠", itemLabel: "Akashic Veil" }
};

function normClassName(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/\bunchained\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normFeatureKey(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function isPackEnabled(packId, gmCfg = {}) {
  const pack = PACK_BY_ID.get(packId);
  if (!pack) return false;
  const map = gmCfg?.enabledPacks;
  if (map && typeof map === "object" && Object.prototype.hasOwnProperty.call(map, packId)) {
    return Boolean(map[packId]);
  }
  return pack.defaultEnabled !== false;
}

export function isExternalPackEnabled(collection, gmCfg = {}) {
  const map = gmCfg?.enabledExternalPacks;
  if (map && typeof map === "object" && Object.prototype.hasOwnProperty.call(map, collection)) {
    return Boolean(map[collection]);
  }
  return true;
}

export function getEnabledPacks(gmCfg = {}) {
  return ALL_BUILTIN_PACKS.filter(p => isPackEnabled(p.id, gmCfg));
}

export function getPackById(packId) {
  return PACK_BY_ID.get(packId) || null;
}

export function getPackSummaries(gmCfg = {}) {
  return ALL_BUILTIN_PACKS.map(p => ({
    id: p.id,
    name: p.name,
    shortName: p.shortName,
    publisher: p.publisher,
    category: p.category,
    description: p.description,
    enabled: isPackEnabled(p.id, gmCfg),
    counts: {
      classes: (p.classes || []).length,
      prestige: (p.prestigeClasses || []).length,
      archetypes: (p.archetypes || []).length,
      options: (p.classOptions || []).length,
      feats: (p.feats || []).length,
      powers: (p.spellsAndPowers || []).length
    }
  }));
}

/**
 * Scans installed Foundry Item compendiums outside the core `pf1.*` system packs
 * (e.g., PF1e Content, PF1e Archetypes & Abilities, or World Custom Item Packs)
 * so the GM can toggle them ON/OFF from the Content Packs tab.
 */
export function getExternalCompendiumPackSummaries(gmCfg = {}) {
  const packs = globalThis.game?.packs;
  if (!packs) return [];
  const out = [];
  for (const p of packs) {
    if (p.documentName !== "Item") continue;
    const col = String(p.collection || "");
    if (col.startsWith("pf1.")) continue;
    out.push({
      collection: col,
      label: p.metadata?.label || col,
      packageName: p.metadata?.packageName || "world",
      count: p.index?.size || 0,
      enabled: isExternalPackEnabled(col, gmCfg)
    });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Returns all enabled expansion Base Classes + Prestige Classes from built-in packs,
 * shaped to work seamlessly alongside Foundry Compendium class entries.
 */
export function getEnabledExpansionClasses(gmCfg = {}) {
  const out = [];
  for (const pack of getEnabledPacks(gmCfg)) {
    for (const c of (pack.classes || [])) {
      out.push({
        ...c,
        _id: c.id,
        _packCollection: `pack:${pack.id}`,
        _isPackEntry: true,
        _packId: pack.id,
        _packShortName: pack.shortName,
        system: {
          subType: "base",
          hd: c.hd,
          bab: c.bab,
          skillsPerLevel: c.skillsPerLevel,
          casting: c.isCaster ? { type: c.castingType || "arcane", ability: c.castingAbility || "int" } : { type: "" }
        }
      });
    }
    for (const prc of (pack.prestigeClasses || [])) {
      out.push({
        ...prc,
        _id: prc.id,
        _packCollection: `pack:${pack.id}`,
        _isPackEntry: true,
        _packId: pack.id,
        _packShortName: pack.shortName,
        system: {
          subType: "prestige",
          hd: prc.hd,
          bab: prc.bab,
          skillsPerLevel: prc.skillsPerLevel,
          casting: prc.isCaster ? { type: prc.castingType || "arcane", ability: prc.castingAbility || "int" } : { type: "" }
        }
      });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export function getPackClassById(classId) {
  for (const pack of ALL_BUILTIN_PACKS) {
    const hitC = (pack.classes || []).find(c => c.id === classId);
    if (hitC) return { ...hitC, _isPackEntry: true, _packId: pack.id, _packShortName: pack.shortName };
    const hitP = (pack.prestigeClasses || []).find(c => c.id === classId);
    if (hitP) return { ...hitP, _isPackEntry: true, _packId: pack.id, _packShortName: pack.shortName };
  }
  return null;
}

export function getArchetypeById(archId) {
  const customHit = getCustomGmArchetypes().find(a => a && a.id === archId);
  if (customHit) {
    return {
      ...customHit,
      _packShortName: customHit.publisher || "GM Custom",
      _isCustomGm: true
    };
  }
  for (const pack of ALL_BUILTIN_PACKS) {
    const hit = (pack.archetypes || []).find(a => a.id === archId);
    if (hit) return { ...hit, _packShortName: pack.shortName };
  }
  return null;
}

export function getClassOptionById(optId) {
  for (const pack of ALL_BUILTIN_PACKS) {
    const hit = (pack.classOptions || []).find(o => o.id === optId);
    if (hit) return { ...hit, _packShortName: pack.shortName };
  }
  return null;
}

export function getArchetypesForClass(baseClassName, gmCfg = {}) {
  const target = normClassName(baseClassName);
  if (!target) return [];
  const out = [];
  const seen = new Set();

  // 1. GM Custom & Imported Archetypes (highest priority — always enabled!)
  for (const a of getCustomGmArchetypes()) {
    if (!a || a.disabled) continue;
    const aNorm = normClassName(a.baseClass);
    if (aNorm === "any" || aNorm === target || target.startsWith(`${aNorm} `) || aNorm.startsWith(`${target} `)) {
      const k = `${aNorm}::${String(a.name || "").toLowerCase().trim()}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({
        ...a,
        replaces: Array.isArray(a.replaces) ? a.replaces : [],
        _packShortName: a.publisher || "GM Custom",
        _category: a.is3pp ? "3pp" : "custom",
        _isCustomGm: true
      });
    }
  }

  // 2. Enabled Built-In Expansion Packs (1PP + 3PP)
  for (const pack of getEnabledPacks(gmCfg)) {
    for (const a of (pack.archetypes || [])) {
      const aNorm = normClassName(a.baseClass);
      if (aNorm === target || target.startsWith(`${aNorm} `) || aNorm.startsWith(`${target} `)) {
        const k = `${aNorm}::${String(a.name || "").toLowerCase().trim()}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({
          ...a,
          _packShortName: a.publisher && pack.id === "d20pfsrd-3pp-archetypes" ? a.publisher : pack.shortName,
          _category: pack.category
        });
      }
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Checks if any two selected archetypes modify or replace the same base class feature.
 * Returns an array of conflict objects: `{ feature, archetypes: [nameA, nameB] }`.
 */
export function checkArchetypeConflicts(selectedArchetypes = []) {
  const featureOwners = new Map();
  for (const arch of selectedArchetypes) {
    if (!arch) continue;
    for (const rawFeat of (arch.replaces || [])) {
      const key = normFeatureKey(rawFeat);
      if (!key || key === "optional swaps") continue;
      if (!featureOwners.has(key)) {
        featureOwners.set(key, { display: rawFeat, owners: [] });
      }
      const entry = featureOwners.get(key);
      if (!entry.owners.includes(arch.name)) entry.owners.push(arch.name);
    }
  }
  const conflicts = [];
  for (const entry of featureOwners.values()) {
    if (entry.owners.length > 1) {
      conflicts.push({ feature: entry.display, archetypes: entry.owners });
    }
  }
  return conflicts;
}

/**
 * Applies mechanical chassis overrides from selected archetypes onto a cloned class definition
 * (e.g., Gifted Blade Soulknife gaining psionics, Sphere Wizard switching to spheres,
 * Myrmidon Fighter gaining maneuvers, Cloistered Cleric gaining 4 skills/lvl, Feyspeaker Druid becoming CHA-based).
 */
export function applyArchetypeOverrides(baseClassDef, selectedArchetypes = []) {
  if (!baseClassDef) return baseClassDef;
  const eff = { ...baseClassDef };
  for (const arch of selectedArchetypes) {
    const ov = arch?.overrides;
    if (!ov || typeof ov !== "object") continue;
    if (ov.hd !== undefined) eff.hd = Number(ov.hd);
    if (ov.bab !== undefined) eff.bab = ov.bab;
    if (ov.skillsPerLevel !== undefined) eff.skillsPerLevel = Number(ov.skillsPerLevel);
    if (ov.isCaster !== undefined) eff.isCaster = Boolean(ov.isCaster);
    if (ov.castingAbility !== undefined) eff.castingAbility = ov.castingAbility;
    if (ov.castingType !== undefined) eff.castingType = ov.castingType;
    if (ov.powerSystem !== undefined) eff.powerSystem = ov.powerSystem;
  }
  return eff;
}

/**
 * Returns class options (Domains, Bloodlines, Mysteries, Schools, Disciplines, Spheres, etc.)
 * grouped by `group` for a given class name (plus universal Disciplines/Spheres if applicable).
 */
export function getClassOptionsForClass(baseClassName, gmCfg = {}, classDef = null) {
  const target = normClassName(baseClassName);
  if (!target) return [];
  const out = [];
  const seen = new Set();

  const pushUnique = (o, pack) => {
    const k = `${o.group}:${o.name}`.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ ...o, _packShortName: pack.shortName });
  };

  for (const pack of getEnabledPacks(gmCfg)) {
    for (const o of (pack.classOptions || [])) {
      const oNorm = normClassName(o.baseClass);
      if (oNorm === target || target.startsWith(`${oNorm} `) || oNorm.startsWith(`${target} `)) {
        pushUnique(o, pack);
      }
    }
  }

  // If an archetype or class uses Path of War maneuvers or Spheres, expose all Martial Disciplines / Spheres too!
  const ps = classDef?.powerSystem || "";
  if (ps === "maneuvers" && isPackEnabled("dsp-path-of-war", gmCfg)) {
    const pow = PACK_DSP_PATH_OF_WAR;
    for (const o of (pow.classOptions || [])) {
      if (o.group === "Martial Discipline") pushUnique(o, pow);
    }
  }
  if (ps === "spheres" && isPackEnabled("dds-spheres", gmCfg)) {
    const sph = PACK_DDS_SPHERES;
    for (const o of (sph.classOptions || [])) {
      if (o.group === "Magic Sphere" || o.group === "Combat Sphere" || o.group === "Casting / Martial Tradition") {
        pushUnique(o, sph);
      }
    }
  }

  return out;
}

/**
 * Evaluates Prestige Class prerequisites against the player's current build draft & derived stats.
 * Returns `{ eligible: boolean, unmet: string[] }`.
 */
export function checkPrestigePrerequisites(prcDef, draft = {}, derived = {}) {
  if (!prcDef?.isPrestige) return { eligible: true, unmet: [] };
  const req = prcDef.prereqs || {};
  const unmet = [];
  const scale = draft?.isD200 ? 10 : 1;
  const bab1x = Math.floor(Number(derived?.bab || 0) / scale);
  const totalLvl = Number(draft?.startingLevel || 1);

  if (req.bab && bab1x < req.bab) {
    unmet.push(`BAB +${req.bab * scale} (currently +${bab1x * scale})`);
  }
  if (req.minLevel && totalLvl < req.minLevel) {
    unmet.push(`Min Level ${req.minLevel} (currently Lvl ${totalLvl})`);
  }
  if (req.caster && !derived?.hasCaster) {
    unmet.push("Spellcasting / Manifesting / Initiating class");
  }
  if (Array.isArray(req.feats) && req.feats.length > 0) {
    const ownedFeats = new Set((draft?.feats || []).map(f => String(f.name || "").toLowerCase().trim()));
    for (const rf of req.feats) {
      const rfLow = rf.toLowerCase();
      const hasIt = Array.from(ownedFeats).some(of => of === rfLow || of.includes(rfLow));
      if (!hasIt) unmet.push(`Feat: ${rf}`);
    }
  }

  return { eligible: unmet.length === 0, unmet };
}

/**
 * Returns all feats from enabled expansion packs, formatted to blend into Step 6 alongside PF1e compendium feats.
 */
export function getEnabledPackFeats(gmCfg = {}) {
  const out = [];
  for (const pack of getEnabledPacks(gmCfg)) {
    for (const f of (pack.feats || [])) {
      out.push({
        ...f,
        _id: f.id,
        _packCollection: `pack:${pack.id}`,
        _isPackEntry: true,
        _packId: pack.id,
        _packShortName: pack.shortName,
        img: f.category === "combat"
          ? "icons/svg/combat.svg"
          : f.category === "psionic" || f.category === "metapsionic"
            ? "icons/svg/eye.svg"
            : f.category === "akashic"
              ? "icons/svg/sun.svg"
              : "icons/svg/book.svg",
        system: {
          subType: "feat",
          tags: [f.category || "general"]
        }
      });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export function getPackFeatById(featId) {
  for (const pack of ALL_BUILTIN_PACKS) {
    const hit = (pack.feats || []).find(f => f.id === featId);
    if (hit) return { ...hit, _packId: pack.id, _packShortName: pack.shortName };
  }
  return null;
}

/**
 * Returns matching Spells, Psionic Powers, Martial Maneuvers & Stances, Sphere Talents,
 * or Akashic Veils from enabled packs for a given power system, class name, and max level.
 */
export function getEnabledPackPowers(gmCfg = {}, { powerSystem = "spells", className = "", maxLevel = 9 } = {}) {
  const cNorm = normClassName(className);
  const out = [];
  for (const pack of getEnabledPacks(gmCfg)) {
    for (const sp of (pack.spellsAndPowers || [])) {
      if (sp.system !== powerSystem) continue;
      if (Number(sp.level || 0) > Number(maxLevel)) continue;

      if (powerSystem === "maneuvers" || powerSystem === "spheres") {
        // Maneuvers and Sphere Talents are broadly selectable across all Initiator / Sphere classes (and archetypes!)
        out.push({ ...sp, _packShortName: pack.shortName, _packId: pack.id });
        continue;
      }

      const list = Array.isArray(sp.classes) ? sp.classes : [];
      if (!cNorm || list.length === 0) {
        out.push({ ...sp, _packShortName: pack.shortName, _packId: pack.id });
        continue;
      }

      const matched = list.some(cn => {
        const lNorm = normClassName(cn);
        return lNorm === cNorm || cNorm.includes(lNorm) || lNorm.includes(cNorm);
      });
      // For Psionics / Akasha prestige or custom classes, allow broad list access if no direct class match
      const fallbackSystemWide = (powerSystem === "psionics" || powerSystem === "akasha") && !list.some(cn => normClassName(cn) === cNorm);
      if (matched || (fallbackSystemWide && !["psion", "wilder", "psychic warrior", "vitalist", "tactician", "cryptic", "dread", "marksman", "vizier", "guru", "daevic", "eclipse", "nexus", "radiant", "helmsman", "kheshig", "huay", "volur", "pactmaker"].includes(cNorm))) {
        out.push({ ...sp, _packShortName: pack.shortName, _packId: pack.id });
      }
    }
  }
  return out.sort((a, b) => (a.level - b.level) || a.name.localeCompare(b.name));
}

export function getPackPowerById(powerId) {
  for (const pack of ALL_BUILTIN_PACKS) {
    const hit = (pack.spellsAndPowers || []).find(s => s.id === powerId);
    if (hit) return { ...hit, _packId: pack.id, _packShortName: pack.shortName };
  }
  return null;
}

export function getGrandPackTotals() {
  const totals = { packs: ALL_BUILTIN_PACKS.length, classes: 0, prestige: 0, archetypes: 0, options: 0, feats: 0, powers: 0 };
  for (const p of ALL_BUILTIN_PACKS) {
    totals.classes += (p.classes || []).length;
    totals.prestige += (p.prestigeClasses || []).length;
    totals.archetypes += (p.archetypes || []).length;
    totals.options += (p.classOptions || []).length;
    totals.feats += (p.feats || []).length;
    totals.powers += (p.spellsAndPowers || []).length;
  }
  return totals;
}
