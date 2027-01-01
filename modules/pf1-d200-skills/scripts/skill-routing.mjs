/**
 * @file modules/pf1-d200-skills/scripts/skill-routing.mjs
 * Shared GM-Configurable Governing Skill Routing Engine for D200 Skills.
 *
 * Powers custom skill & keyword overrides across ALL 4 skill-governed systems:
 *  1. Monster Harvesting (11 creature categories)
 *  2. World Resource Nodes (6 node archetypes)
 *  3. Physical Salvage & Arcane Disenchant (2 modes)
 *  4. Workshop Craft / Profession Trades (14 trade disciplines)
 */

export const PF1E_STANDARD_SKILL_CHOICES = [
  { key: "sur", label: "Survival" },
  { key: "hea", label: "Heal" },
  { key: "spl", label: "Spellcraft" },
  { key: "kar", label: "Knowledge (Arcana)" },
  { key: "kdu", label: "Knowledge (Dungeoneering)" },
  { key: "ken", label: "Knowledge (Engineering)" },
  { key: "kna", label: "Knowledge (Nature)" },
  { key: "kpl", label: "Knowledge (Planes)" },
  { key: "kre", label: "Knowledge (Religion)" },
  { key: "klo", label: "Knowledge (Local)" },
  { key: "kge", label: "Knowledge (Geography)" },
  { key: "khi", label: "Knowledge (History)" },
  { key: "kno", label: "Knowledge (Nobility)" },
  { key: "umd", label: "Use Magic Device" },
  { key: "apr", label: "Appraise" },
  { key: "dev", label: "Disable Device" },
  { key: "lin", label: "Linguistics" },
  { key: "per", label: "Perception" },
  { key: "slt", label: "Sleight of Hand" },
  { key: "han", label: "Handle Animal" }
];

const SKILL_KEY_ALIASES = { app: "apr", ddv: "dev" };
const SKILL_LABEL_BY_KEY = Object.fromEntries(PF1E_STANDARD_SKILL_CHOICES.map(s => [s.key, s.label]));

export const DEFAULT_HARVEST_SKILL_RULES = {
  animal:       { label: "Animal",        keys: ["sur", "hea", "kna"], keywords: "survival, heal, nature, leather, butcher, hunter, trapper, skinner, taxiderm" },
  magicalBeast: { label: "Magical Beast", keys: ["sur", "kar", "hea"], keywords: "survival, arcana, heal, hunter, trapper, leather, taxiderm" },
  dragon:       { label: "Dragon",        keys: ["kar", "sur", "hea"], keywords: "arcana, survival, heal, armor, weapon, hunter, taxiderm" },
  vermin:       { label: "Vermin",        keys: ["kna", "sur", "hea"], keywords: "nature, survival, poison, alchem, heal, trapper, hunter" },
  plant:        { label: "Plant",         keys: ["kna", "sur"],        keywords: "nature, herbal, alchem, survival, carpentry, wood, forager, botan" },
  undead:       { label: "Undead",        keys: ["kre", "hea"],        keywords: "religion, heal, alchem, arcana" },
  construct:    { label: "Construct",     keys: ["kar", "ken", "kdu"], keywords: "arcana, engineering, smith, weapon, armor, clockwork, craft, scavenger" },
  outsider:     { label: "Outsider",      keys: ["kpl", "kar", "kre"], keywords: "planes, arcana, religion, alchem" },
  elemental:    { label: "Elemental",     keys: ["kpl", "kar"],        keywords: "planes, arcana, alchem" },
  fey:          { label: "Fey",           keys: ["kna", "kar"],        keywords: "nature, arcana, herbal, wood, forager" },
  ooze:         { label: "Ooze",          keys: ["kdu", "kar"],        keywords: "dungeoneering, alchem, arcana" }
};

export const DEFAULT_NODE_SKILL_RULES = {
  ore:           { label: "Ore Vein (Mining)",          keys: ["kdu"],               keywords: "miner, mining, prospector, weapons, armor, metal, smith, dungeoneering" },
  herbs:         { label: "Herb & Botanical Patch",     keys: ["kna", "sur", "hea"], keywords: "herbal, forager, alchem, nature, survival, heal, botan, gardener, farmer" },
  timber:        { label: "Ancient Timber Grove",       keys: ["kna", "sur"],        keywords: "wood, lumber, carpent, logger, logging, bow, fletcher, nature, survival" },
  leycrystal:    { label: "Arcane Ley-Crystal",         keys: ["spl", "kar", "kpl"], keywords: "spellcraft, arcana, planes, crystal, jewel, rune, enchant, calligraph, scribe" },
  venom:         { label: "Venomous Nest / Fungi",      keys: ["kna", "sur", "kdu"], keywords: "poison, venom, alchem, nature, survival, dungeoneering, trapper" },
  salvage_cache: { label: "Ruin Salvage / Relic Cache", keys: ["apr", "dev", "per", "klo"], keywords: "appraise, disable, scavenger, salvag, tailor, leather, calligraph, jewel, engineer" }
};

export const DEFAULT_SALVAGE_SKILL_RULES = {
  salvage:    { label: "Physical Salvage",   keys: ["ken", "apr"],        keywords: "weapon, armor, smith, leather, tailor, carpent, wood, bow, firearm, jewel, engineer, trap, salvag, scavenger" },
  disenchant: { label: "Arcane Disenchant",  keys: ["spl", "kar", "umd"], keywords: "spellcraft, arcana, enchant, rune, alchem, calligraph, wand" }
};

export const DEFAULT_TRADE_SKILL_RULES = {
  weapon:      { label: "Weaponsmith & Ironwork",       keys: [], keywords: "weapon, weapons, weaponsmith, bladesmith, swordsmith, armament, cutler, melee, sword, axe, dagger, blade, blacksmith, smith, smithing, ironwork, forging, farrier, foundry" },
  armor:       { label: "Armorsmith & Ironwork",        keys: [], keywords: "armor, armour, armorer, armourer, armorsmith, shieldsmith, mailmaker, platemail, chainmail, shield" },
  bow:         { label: "Bowyer & Fletcher",            keys: [], keywords: "bow, bows, bowyer, fletcher, fletching, archery, crossbow, crossbowyer, arrow, bolt" },
  firearm:     { label: "Gunsmith & Firearms",          keys: [], keywords: "firearm, firearms, gun, guns, gunsmith, black powder, munition, bombardier, musket, pistol" },
  alchemy:     { label: "Alchemy, Potions & Brewing",   keys: [], keywords: "alchem, apothecary, chemist, herbal, distill, brewer, brewing, vintner, winemaker, elixir, potion" },
  poison:      { label: "Poison, Venom & Blightcraft",  keys: [], keywords: "poison, toxin, toxicolog, venom, assassin, blight, antivenom" },
  calligraphy: { label: "Calligraphy, Scrolls & Runes", keys: [], keywords: "calligraph, scribe, clerk, barrister, scroll, glyph, runescrib, illuminat, vellum, spellbook, sigil" },
  leather:     { label: "Leather, Cobbler & Saddler",   keys: [], keywords: "leather, leatherwork, tanner, tanning, cobbler, shoe, shoes, shoemaker, cordwainer, bootmaker, saddler, harness, furrier, skinner, taxiderm, hide, pelt" },
  clothing:    { label: "Tailor, Clothier & Weaver",    keys: [], keywords: "cloth, clothing, tailor, weaver, weaving, seamstress, dressmaker, clothier, milliner, hatter, draper, dyer, silk, textile, upholster, rope, sailmaker" },
  carpentry:   { label: "Carpentry, Woodcraft & Wands", keys: [], keywords: "carpent, woodwork, woodcraft, woodcut, logger, logging, lumber, timber, cabinet, cooper, ship, ships, shipwright, wainwright, cartwright, wheelwright, basket, joiner, luthier, fiddle, instrument, carving, whittl, wand, wandcraft, wandmak, staffwright, staffmak, rodsmith, rodmak, scepter" },
  jewelry:     { label: "Jewelry, Clockwork & Glass",   keys: [], keywords: "jewel, goldsmith, silversmith, gemcut, lapidary, clockwork, watchmaker, tinker, lock, locks, locksmith, glass, glassblow, optics, lens, sculpt" },
  traps:       { label: "Traps, Siege & Engineering",   keys: [], keywords: "trap, siege, engineer, mechanic, architect, miner, mining, prospector, scavenger, salvag, mason, stonemason, stonework, sapper, demolition" },
  scribe:      { label: "Pottery, Sculpture & Books",   keys: [], keywords: "potter, pottery, ceramic, clay, sculpt, statue, stonework, porcelain, kiln, paint, artist, book, books, bookbind, librarian, cartograph" },
  cooking:     { label: "Provisioner, Healer & Trade",  keys: [], keywords: "cook, chef, baker, baking, butcher, fisherman, angler, farmer, gardener, forager, shepherd, innkeeper, miller, midwife, healer, doctor, surgeon, sailor, soldier, mercenary, merchant, trader, stable, driver, porter, gambler, guide, courtesan, executioner, trapper, hunter, woodsman" }
};

/**
 * Parses a comma-separated string of PF1e skill keys (e.g., "sur, hea, kar") into clean lowercase keys.
 */
export function parseSkillKeyList(input) {
  const norm = (k) => {
    const clean = String(k || "").trim().toLowerCase();
    return SKILL_KEY_ALIASES[clean] || clean;
  };
  if (Array.isArray(input)) {
    return Array.from(new Set(input.map(norm).filter(Boolean)));
  }
  return Array.from(new Set(
    String(input || "")
      .split(/[,;\s]+/)
      .map(norm)
      .filter(Boolean)
  ));
}

/**
 * Parses a comma-separated keyword list into a safe case-insensitive RegExp (or null if empty).
 */
export function parseKeywordListToRegex(keywordsStr) {
  const parts = String(keywordsStr || "")
    .split(/[,;]+/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*"));
  if (!parts.length) return null;
  try {
    return new RegExp(`(${parts.join("|")})`, "i");
  } catch (e) {
    return null;
  }
}

/**
 * Merges a default rule table entry with any GM override object `{ keys, keywords }`.
 */
export function getEffectiveSkillRule(defaultTable, id, overridesMap = null) {
  const base = defaultTable[id] || { label: id, keys: [], keywords: "" };
  const ov = overridesMap && typeof overridesMap === "object" ? overridesMap[id] : null;
  if (!ov || typeof ov !== "object") {
    return {
      label: base.label,
      keys: [...(base.keys || [])],
      keywords: String(base.keywords || ""),
      isOverridden: false
    };
  }
  const hasKeys = ov.keys !== undefined;
  const hasKeywords = ov.keywords !== undefined;
  return {
    label: base.label,
    keys: hasKeys ? parseSkillKeyList(ov.keys) : [...(base.keys || [])],
    keywords: hasKeywords ? String(ov.keywords ?? "") : String(base.keywords || ""),
    isOverridden: true
  };
}

/**
 * Builds a clean, human-readable label summarizing the active skills & custom keywords for UI display.
 */
export function formatSkillRuleSummary(rule) {
  const bits = [];
  for (const k of (rule?.keys || [])) {
    bits.push(SKILL_LABEL_BY_KEY[k] || k.toUpperCase());
  }
  const kwList = String(rule?.keywords || "")
    .split(/[,;]+/)
    .map(s => s.trim())
    .filter(Boolean);
  if (kwList.length > 0) {
    const shown = kwList.slice(0, 3).join(", ");
    bits.push(`Craft/Prof (${shown}${kwList.length > 3 ? "..." : ""})`);
  }
  return bits.join(" / ") || "Any Craft / Survival";
}

/**
 * Resolves the actor's best matching skill for a `{ keys, keywords }` rule:
 * - Scans PF1e `system.skills[key]` for every configured standard skill key
 * - Scans PF1e `system.skills.crf.subSkills` and `system.skills.pro.subSkills` against `keywords`
 * - Scans PF1e v12 `actor.itemTypes.skill` (matching identifier/key OR name against `keywords`)
 * - Strictly prefers **trained (`rank > 0`)** skills over untrained skills, then highest modifier!
 */
export function resolveActorSkillFromRule(actor, rule, { fallbackAbility = "wis", fallbackLabel = "Untrained Check" } = {}) {
  const keys = parseSkillKeyList(rule?.keys || []);
  const keySet = new Set(keys);
  const kwRx = parseKeywordListToRegex(rule?.keywords || "");
  const skillsObj = actor?.system?.skills || {};
  const candidates = [];

  // 1. Standard PF1e skills (system.skills[key])
  for (const key of keys) {
    const s = skillsObj[key];
    if (s && Number.isFinite(Number(s.mod))) {
      candidates.push({
        key,
        label: s.name || SKILL_LABEL_BY_KEY[key] || key.toUpperCase(),
        mod: Number(s.mod),
        rank: Number(s.rank ?? 0)
      });
    }
  }

  // 2. Sub-skills under crf (Craft) and pro (Profession)
  if (kwRx) {
    for (const parentKey of ["crf", "pro"]) {
      const subSkills = skillsObj[parentKey]?.subSkills || {};
      for (const [subKey, sub] of Object.entries(subSkills)) {
        const lbl = String(sub?.name || subKey || "");
        if (kwRx.test(lbl) || kwRx.test(subKey)) {
          candidates.push({
            key: `${parentKey}.${subKey}`,
            label: `${parentKey === "crf" ? "Craft" : "Profession"} (${lbl})`,
            mod: Number(sub.mod ?? 0),
            rank: Number(sub.rank ?? 0)
          });
        }
      }
    }
  }

  // 3. Embedded PF1e v12 skill items (if present)
  for (const sk of (actor?.itemTypes?.skill || [])) {
    const idLow = String(sk.system?.identifier || sk.system?.tag || "").toLowerCase();
    const hay = `${idLow} ${sk.name || ""}`;
    if (keySet.has(idLow) || (kwRx && kwRx.test(hay))) {
      candidates.push({
        key: idLow || sk.id || sk.name,
        label: sk.name || SKILL_LABEL_BY_KEY[idLow] || "Skill",
        mod: Number(sk.system?.mod ?? 0),
        rank: Number(sk.system?.rank ?? 0)
      });
    }
  }

  // Prefer trained candidates (rank > 0) first, then highest modifier
  candidates.sort((a, b) => {
    const aTr = a.rank > 0 ? 1 : 0;
    const bTr = b.rank > 0 ? 1 : 0;
    if (aTr !== bTr) return bTr - aTr;
    return b.mod - a.mod;
  });

  if (candidates.length > 0) return candidates[0];

  const firstKey = keys[0] || "";
  return {
    key: firstKey || "untrained",
    label: SKILL_LABEL_BY_KEY[firstKey] || fallbackLabel,
    mod: Number(actor?.system?.abilities?.[fallbackAbility]?.mod ?? 0),
    rank: 0
  };
}
