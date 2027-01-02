/**
 * Pathfinder Unchained — Background Skills Engine for D200 Player Tools
 *
 * - Automatically detects PF1e's native `pf1.allowBackgroundSkills` system setting
 *   so enabling Background Skills in PF1e automatically enables it across the
 *   Character Creator and Level-Up Wizard (with the GM Creator Rules toggle still
 *   available as an optional override if PF1e's setting is off).
 * - Enforces Pathfinder Unchained's true two-bucket skill point math:
 *     * Background Pool (+2/lvl in 1x, +20/lvl in D200) can ONLY pay for Background skills.
 *     * Adventure Pool can pay for Adventure skills AND overflow into Background skills
 *       once the Background Pool is fully spent.
 * - Supports Artistry and Lore alongside Craft, Profession, Perform, Appraise,
 *   Handle Animal, Knowledge (Engineering/Geography/History/Nobility), Linguistics,
 *   and Sleight of Hand.
 */

export const BACKGROUND_CORE_SKILL_IDS = new Set([
  "apr", // Appraise
  "han", // Handle Animal
  "ken", // Knowledge (Engineering)
  "kge", // Knowledge (Geography)
  "khi", // Knowledge (History)
  "kno", // Knowledge (Nobility)
  "lin", // Linguistics
  "slt"  // Sleight of Hand
]);

export const BACKGROUND_SUBSKILL_GROUPS = new Set([
  "craft", "crf",
  "profession", "pro",
  "perform", "prf",
  "artistry", "art",
  "lore", "lor"
]);

export const SUBSKILL_GROUP_META = {
  craft:      { key: "craft",      label: "Craft",      ability: "int", rt: false, pf1Grouping: "craft",      isBackground: true },
  profession: { key: "profession", label: "Profession", ability: "wis", rt: true,  pf1Grouping: "profession", isBackground: true },
  perform:    { key: "perform",    label: "Perform",    ability: "cha", rt: false, pf1Grouping: "perform",    isBackground: true },
  artistry:   { key: "artistry",   label: "Artistry",   ability: "int", rt: true,  pf1Grouping: "artistry",   isBackground: true },
  lore:       { key: "lore",       label: "Lore",       ability: "int", rt: true,  pf1Grouping: "lore",       isBackground: true }
};

export function normalizeSubskillGroup(rawGroup) {
  const g = String(rawGroup || "craft").trim().toLowerCase();
  if (g === "crf" || g === "craft") return "craft";
  if (g === "pro" || g === "profession") return "profession";
  if (g === "prf" || g === "perform") return "perform";
  if (g === "art" || g === "artistry") return "artistry";
  if (g === "lor" || g === "lore") return "lore";
  return "craft";
}

export function getSubskillMeta(rawGroup) {
  return SUBSKILL_GROUP_META[normalizeSubskillGroup(rawGroup)] || SUBSKILL_GROUP_META.craft;
}

/**
 * Checks whether PF1e's native Background Skills rule is enabled.
 * - PF1e v12+: stored on `game.settings.get("pf1", "skills")?.background` (SkillPresetConfigModel)
 * - Legacy PF1e (v11 and earlier): stored on `game.settings.get("pf1", "allowBackgroundSkills")`
 */
export function isPf1BackgroundSkillsEnabled() {
  try {
    const reg = globalThis.game?.settings?.settings;
    if (typeof globalThis.game?.settings?.get === "function") {
      if (!reg || reg.has?.("pf1.skills")) {
        const skillsCfg = globalThis.game.settings.get("pf1", "skills");
        if (skillsCfg && typeof skillsCfg === "object" && "background" in skillsCfg) {
          return Boolean(skillsCfg.background);
        }
      }
      if (!reg || reg.has?.("pf1.allowBackgroundSkills")) {
        const legacy = globalThis.game.settings.get("pf1", "allowBackgroundSkills");
        if (legacy !== undefined) return Boolean(legacy);
      }
    }
  } catch (_e) {}
  return false;
}

/**
 * Resolves effective Background Skills state:
 * Automatically ON whenever PF1e's native `pf1.allowBackgroundSkills` is enabled,
 * OR when the GM explicitly turned on `enableBackgroundSkills` in Creator Rules.
 */
export function getBackgroundSkillsStatus(gmCfg = null) {
  const pf1Enabled = isPf1BackgroundSkillsEnabled();
  const gmOverride = Boolean(gmCfg?.enableBackgroundSkills);
  const active = pf1Enabled || gmOverride;
  const source = pf1Enabled ? "pf1" : (gmOverride ? "gm_rules" : "off");
  return { active, pf1Enabled, gmOverride, source };
}

/**
 * Determines whether a skill ID, subskill group, or PF1e skill document counts
 * as an Unchained Background Skill.
 */
export function isBackgroundSkill(idOrGroup, skillDoc = null) {
  if (skillDoc) {
    if (skillDoc.background === true || skillDoc.system?.background === true) return true;
    const grp = String(skillDoc.system?.grouping || skillDoc.grouping || "").trim().toLowerCase();
    if (grp && BACKGROUND_SUBSKILL_GROUPS.has(grp)) return true;
    const nm = String(skillDoc.name || "").trim().toLowerCase();
    if (/^(craft|profession|perform|artistry|lore)\b/.test(nm)) return true;
  }
  const key = String(idOrGroup || "").trim().toLowerCase();
  if (!key) return false;
  if (BACKGROUND_CORE_SKILL_IDS.has(key)) return true;
  if (BACKGROUND_SUBSKILL_GROUPS.has(key)) return true;
  if (/^(crf|pro|prf|art|lor|craft|profession|perform|artistry|lore)([._:\s-]|$)/.test(key)) return true;
  return false;
}

/**
 * Computes exact two-bucket Adventure + Background skill pool accounting.
 *
 * Rules:
 *  - When `backgroundEnabled` is false, all points sit in `adventureEarnedNative`
 *    and `backgroundEarnedNative === 0` (classic single-pool behavior).
 *  - When `backgroundEnabled` is true:
 *      * Adventure skills draw STRICTLY from the Adventure pool.
 *      * Background skills draw from the Background pool FIRST, and any excess
 *        cleanly spills into the Adventure pool.
 *      * `advRemainingNative < 0` means the player over-spent Adventure points
 *        (or tried to spend Background points on an Adventure skill).
 */
export function computeSkillPoolState({
  adventureEarnedNative = 0,
  backgroundEarnedNative = 0,
  backgroundEnabled = false,
  coreRanksNative = {},
  customSubskills = [],
  existingSubskillAdditions = [],
  scale = 10
} = {}) {
  const advEarned = Math.max(0, Math.floor(Number(adventureEarnedNative || 0)));
  const bgEarned = backgroundEnabled ? Math.max(0, Math.floor(Number(backgroundEarnedNative || 0))) : 0;
  const totalEarned = advEarned + bgEarned;

  let advDirectSpent = 0;
  let bgDirectSpent = 0;

  for (const [skId, rawVal] of Object.entries(coreRanksNative || {})) {
    const val = Math.max(0, Math.floor(Number(rawVal || 0)));
    if (val <= 0) continue;
    if (backgroundEnabled && isBackgroundSkill(skId)) {
      bgDirectSpent += val;
    } else {
      advDirectSpent += val;
    }
  }

  for (const cs of (customSubskills || [])) {
    const val = Math.max(0, Math.floor(Number(cs?.rankNative ?? (Number(cs?.rank || 0) * scale))));
    if (val <= 0) continue;
    const isBg = backgroundEnabled && isBackgroundSkill(cs?.group || "craft", cs);
    if (isBg) bgDirectSpent += val;
    else advDirectSpent += val;
  }

  for (const ex of (existingSubskillAdditions || [])) {
    const val = Math.max(0, Math.floor(Number(ex?.addNative ?? 0)));
    if (val <= 0) continue;
    const isBg = backgroundEnabled && isBackgroundSkill(ex?.grouping || ex?.id || "", ex);
    if (isBg) bgDirectSpent += val;
    else advDirectSpent += val;
  }

  const totalSpent = advDirectSpent + bgDirectSpent;
  const bgPoolUsed = backgroundEnabled ? Math.min(bgEarned, bgDirectSpent) : 0;
  const bgOverflowToAdv = backgroundEnabled ? Math.max(0, bgDirectSpent - bgEarned) : 0;
  const advPoolUsed = advDirectSpent + bgOverflowToAdv;

  const advRemaining = advEarned - advPoolUsed;
  const bgRemaining = bgEarned - bgPoolUsed;
  const totalRemaining = totalEarned - totalSpent;

  const valid = advRemaining >= 0 && bgRemaining >= 0 && totalRemaining >= 0;

  return {
    backgroundEnabled: Boolean(backgroundEnabled),
    adventureEarnedNative: advEarned,
    backgroundEarnedNative: bgEarned,
    totalEarnedNative: totalEarned,
    adventureDirectSpentNative: advDirectSpent,
    backgroundDirectSpentNative: bgDirectSpent,
    adventurePoolUsedNative: advPoolUsed,
    backgroundPoolUsedNative: bgPoolUsed,
    backgroundOverflowToAdventureNative: bgOverflowToAdv,
    totalSpentNative: totalSpent,
    adventureRemainingNative: advRemaining,
    backgroundRemainingNative: bgRemaining,
    totalRemainingNative: totalRemaining,
    valid
  };
}

/**
 * Returns the maximum additional native ranks that can currently be allocated
 * to a specific skill under the active pool state.
 *  - Adventure skill: strictly capped at `adventureRemainingNative`.
 *  - Background skill: draws from `backgroundRemainingNative` first, then `adventureRemainingNative`.
 */
export function getRemainingForSkill(poolState, isBgSkill) {
  if (!poolState) return 0;
  if (!poolState.backgroundEnabled) {
    return Math.max(0, poolState.totalRemainingNative);
  }
  if (isBgSkill) {
    return Math.max(0, poolState.backgroundRemainingNative) + Math.max(0, poolState.adventureRemainingNative);
  }
  return Math.max(0, poolState.adventureRemainingNative);
}
