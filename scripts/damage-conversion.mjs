/**
 * @file scripts/damage-conversion.mjs
 * D200 Core — Damage Conversion & Extra Damage Engine (Foundry v14.371 + PF1e v12.1)
 *
 * Features:
 * - Outgoing Damage Conversion (e.g., Convert 25% Physical -> Fire, 20% Slashing -> Nonlethal)
 * - Outgoing Gain Extra Damage (e.g., Gain 10% of Physical as Extra Cold — pre- or post-conversion configurable by GM)
 * - Incoming Damage Taken Conversion (applied BEFORE DR, Energy Resistance, Immunities, and Vulnerabilities)
 * - Coexisting Nonlethal support (can convert to/from nonlethal while preserving underlying damage types)
 * - Single-pass conversion math with proportional normalization (>100%) and lossless integer splitting
 * - Native-style editor inside Item/Buff/Feat/Weapon/Equipment "Changes" tab (supports PF1e @formulas & Global vs Item scope)
 * - Attack row outgoing badges, Actor Defenses incoming summary, and Chat Card conversion breakdown + Apply buttons
 */

export const MODULE_ID = "pf1-altsheet-reworked";

export const PHYSICAL_TYPES = ["bludgeoning", "piercing", "slashing"];
export const ELEMENTAL_TYPES = ["fire", "cold", "electricity", "acid", "sonic"];

export const CONVERSION_SOURCE_TYPES = [
  { id: "all", label: "All Damage" },
  { id: "physical", label: "Physical (B/P/S)" },
  { id: "elemental", label: "Elemental (Fire/Cold/Elec/Acid/Sonic)" },
  { id: "bludgeoning", label: "Bludgeoning" },
  { id: "piercing", label: "Piercing" },
  { id: "slashing", label: "Slashing" },
  { id: "fire", label: "Fire" },
  { id: "cold", label: "Cold" },
  { id: "electricity", label: "Electricity" },
  { id: "acid", label: "Acid" },
  { id: "sonic", label: "Sonic" },
  { id: "force", label: "Force" },
  { id: "positive", label: "Positive" },
  { id: "negative", label: "Negative" },
  { id: "precision", label: "Precision" },
  { id: "psychic", label: "Psychic" },
  { id: "untyped", label: "Untyped" },
  { id: "nonlethal", label: "Nonlethal (Any Type)" }
];

export const CONVERSION_TARGET_TYPES = [
  { id: "bludgeoning", label: "Bludgeoning" },
  { id: "piercing", label: "Piercing" },
  { id: "slashing", label: "Slashing" },
  { id: "fire", label: "Fire" },
  { id: "cold", label: "Cold" },
  { id: "electricity", label: "Electricity" },
  { id: "acid", label: "Acid" },
  { id: "sonic", label: "Sonic" },
  { id: "force", label: "Force" },
  { id: "positive", label: "Positive" },
  { id: "negative", label: "Negative" },
  { id: "precision", label: "Precision" },
  { id: "psychic", label: "Psychic" },
  { id: "untyped", label: "Untyped" },
  { id: "nonlethal", label: "Nonlethal (Keep Type)" },
  { id: "lethal", label: "Lethal (Strip Nonlethal)" }
];

export const CONVERSION_MODES = [
  { id: "out_convert", label: "Out: Convert %" },
  { id: "out_extra", label: "Out: Gain Extra %" },
  { id: "in_convert", label: "In: Taken Convert %" }
];

const TYPE_LABEL_MAP = Object.fromEntries([
  ...CONVERSION_SOURCE_TYPES.map(t => [t.id, t.label]),
  ...CONVERSION_TARGET_TYPES.map(t => [t.id, t.label])
]);

const SHORT_LABEL_MAP = {
  all: "All",
  physical: "Phys",
  elemental: "Elem",
  bludgeoning: "Bludg",
  piercing: "Pierc",
  slashing: "Slash",
  fire: "Fire",
  cold: "Cold",
  electricity: "Elec",
  acid: "Acid",
  sonic: "Sonic",
  force: "Force",
  positive: "Pos",
  negative: "Neg",
  precision: "Prec",
  psychic: "Psychic",
  untyped: "Untyped",
  nonlethal: "Nonlethal",
  lethal: "Lethal"
};

const TYPE_ALIASES = {
  b: "bludgeoning",
  bludg: "bludgeoning",
  bludgeoning: "bludgeoning",
  p: "piercing",
  pierc: "piercing",
  piercing: "piercing",
  s: "slashing",
  slash: "slashing",
  slashing: "slashing",
  phys: "physical",
  physical: "physical",
  elem: "elemental",
  elemental: "elemental",
  fire: "fire",
  cold: "cold",
  ice: "cold",
  elec: "electricity",
  electric: "electricity",
  electricity: "electricity",
  lightning: "electricity",
  acid: "acid",
  sonic: "sonic",
  sound: "sonic",
  force: "force",
  pos: "positive",
  positive: "positive",
  neg: "negative",
  negative: "negative",
  prec: "precision",
  precision: "precision",
  psychic: "psychic",
  mental: "psychic",
  untyped: "untyped",
  nl: "nonlethal",
  nonlethal: "nonlethal",
  "non-lethal": "nonlethal",
  lethal: "lethal",
  all: "all"
};

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function makeRuleId() {
  const rnd = (typeof foundry !== "undefined" && foundry?.utils?.randomID)
    ? foundry.utils.randomID(6)
    : Math.random().toString(36).slice(2, 8);
  return `dc_${rnd}`;
}

export function isDamageConversionEnabled() {
  try {
    return globalThis.game?.settings?.get?.(MODULE_ID, "enableDamageConversion") !== false;
  } catch (e) {
    return true;
  }
}

export function getDamageConversionExtraBase() {
  try {
    return globalThis.game?.settings?.get?.(MODULE_ID, "damageConversionExtraBase") || "pre";
  } catch (e) {
    return "pre";
  }
}

export function shouldPostIncomingConversionNotice() {
  try {
    return globalThis.game?.settings?.get?.(MODULE_ID, "damageConversionPostIncomingNotice") !== false;
  } catch (e) {
    return true;
  }
}

export function registerDamageConversionSettings() {
  try {
    if (!game.settings.settings.has(`${MODULE_ID}.enableDamageConversion`)) {
      game.settings.register(MODULE_ID, "enableDamageConversion", {
        name: "Enable Damage Conversion Engine",
        hint: "Enables outgoing damage conversion, Gain X% as Extra damage, and pre-resistance incoming damage conversion.",
        scope: "world",
        config: true,
        type: Boolean,
        default: true
      });
    }

    if (!game.settings.settings.has(`${MODULE_ID}.damageConversionExtraBase`)) {
      game.settings.register(MODULE_ID, "damageConversionExtraBase", {
        name: "Damage Conversion: 'Gain Extra %' Calculation Base",
        hint: "Choose whether 'Gain X% of [Type] as Extra [Type]' calculates off Pre-Conversion original damage or Post-Conversion remaining damage.",
        scope: "world",
        config: true,
        type: String,
        default: "pre",
        choices: {
          pre: "Pre-Conversion Original Damage",
          post: "Post-Conversion Remaining Damage"
        }
      });
    }

    if (!game.settings.settings.has(`${MODULE_ID}.damageConversionPostIncomingNotice`)) {
      game.settings.register(MODULE_ID, "damageConversionPostIncomingNotice", {
        name: "Damage Conversion: Post Incoming Conversion Chat Notice",
        hint: "Posts a concise chat note when a target converts incoming damage types before resistances are applied.",
        scope: "world",
        config: true,
        type: Boolean,
        default: true
      });
    }
  } catch (e) {
    console.warn(`[${MODULE_ID}] Damage conversion settings registration warning:`, e);
  }
}

// ─── DAMAGE TYPE NORMALIZATION & INSTANCE PARSING ─────────────────────────

export function normalizeDamageTypeKey(raw) {
  if (!raw) return null;
  const cleaned = String(raw).trim().toLowerCase().replace(/^pf1\.damagetype\./, "");
  return TYPE_ALIASES[cleaned] || cleaned || null;
}

export function formatDamageTypeLabel(typeKey, { short = false } = {}) {
  const k = normalizeDamageTypeKey(typeKey) || "untyped";
  if (short) return SHORT_LABEL_MAP[k] || (k.charAt(0).toUpperCase() + k.slice(1));
  return TYPE_LABEL_MAP[k] || (k.charAt(0).toUpperCase() + k.slice(1));
}

export function formatInstanceLabel(inst, { short = false } = {}) {
  const types = Array.isArray(inst.types) && inst.types.length > 0 ? inst.types : ["untyped"];
  const typeText = types.map(t => formatDamageTypeLabel(t, { short })).join("/");
  return inst.nonlethal ? `${typeText} (Nonlethal)` : typeText;
}

function _collectRawTypes(val, outSet) {
  if (!val) return;
  if (typeof val === "string") {
    val.split(/[,;/|]+/).forEach(part => {
      const k = normalizeDamageTypeKey(part);
      if (k) outSet.add(k);
    });
    return;
  }
  if (val instanceof Set || Array.isArray(val)) {
    for (const entry of val) _collectRawTypes(entry, outSet);
    return;
  }
  if (typeof val === "object") {
    if (val.values) _collectRawTypes(val.values, outSet);
    if (val.standard) _collectRawTypes(val.standard, outSet);
    if (val.custom) _collectRawTypes(val.custom, outSet);
    if (val.names) _collectRawTypes(val.names, outSet);
  }
}

/**
 * Normalizes a PF1e DamageRoll, DamageInstance, or plain object into:
 * `{ value: number, types: string[], nonlethal: boolean }`
 */
export function normalizeDamageInstance(raw, defaultNonlethal = false) {
  if (!raw) return null;
  const value = Math.round(Number(raw.value ?? raw.total ?? raw.amount ?? 0));
  if (!Number.isFinite(value) || value <= 0) return null;

  const typeSet = new Set();
  _collectRawTypes(raw.types, typeSet);
  _collectRawTypes(raw.damageTypes, typeSet);
  _collectRawTypes(raw.damageType, typeSet);
  _collectRawTypes(raw.type, typeSet);
  _collectRawTypes(raw.options?.damageType, typeSet);
  _collectRawTypes(raw.options?.types, typeSet);
  _collectRawTypes(raw.options?.damageTypes, typeSet);

  // Fallback: inspect flavor text if no explicit structured types were provided
  if (typeSet.size === 0 && typeof (raw.flavor || raw.options?.flavor) === "string") {
    const fl = String(raw.flavor || raw.options?.flavor).toLowerCase();
    for (const [alias, canon] of Object.entries(TYPE_ALIASES)) {
      if (alias.length <= 2) continue;
      if (new RegExp(`\\b${alias.replace("-", "[-\\s]?")}\\b`, "i").test(fl)) {
        typeSet.add(canon);
      }
    }
  }

  let nonlethal = Boolean(
    raw.nonlethal
    || raw.isNonlethal
    || raw.asNonlethal
    || raw.options?.nonlethal
    || raw.options?.asNonlethal
    || typeSet.has("nonlethal")
    || defaultNonlethal
  );
  typeSet.delete("nonlethal");
  typeSet.delete("lethal");

  const types = typeSet.size > 0 ? Array.from(typeSet) : ["untyped"];
  return { value, types, nonlethal };
}

// ─── FORMULA EVALUATION & RULE COLLECTION ─────────────────────────────────

/**
 * Evaluates a conversion percentage formula safely against PF1e actor rollData.
 * Supports plain numbers (`25`), rollData paths (`@classes.fighter.level * 2`),
 * and math helpers (`floor`, `ceil`, `round`, `min`, `max`).
 */
export function evaluatePercentFormula(formula, rollData = {}) {
  if (typeof formula === "number") return Number.isFinite(formula) ? Math.max(0, formula) : 0;
  const raw = String(formula ?? "").trim();
  if (!raw) return 0;
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) return Math.max(0, Number(raw));

  let expr = raw;
  try {
    if (typeof Roll !== "undefined" && typeof Roll.replaceFormulaData === "function") {
      expr = Roll.replaceFormulaData(raw, rollData || {}, { missing: "0", warn: false });
    } else {
      expr = raw.replace(/@([a-zA-Z0-9_.]+)/g, (_m, path) => {
        const val = path.split(".").reduce((acc, k) => (acc != null ? acc[k] : undefined), rollData);
        return Number.isFinite(Number(val)) ? String(Number(val)) : "0";
      });
    }
  } catch (e) {
    expr = raw;
  }

  // Strip flavor brackets like [Level]
  expr = expr.replace(/\[[^\]]*\]/g, "").trim();

  // Only allow digits, whitespace, operators, parens, commas, and safe Math function names
  const sanitized = expr
    .replace(/\b(floor|ceil|round|min|max|abs)\b/gi, (m) => `Math.${m.toLowerCase()}`);

  const checkOnlySafe = sanitized.replace(/Math\.(floor|ceil|round|min|max|abs)/g, "");
  if (!/^[0-9+\-*/().,\s]+$/.test(checkOnlySafe)) {
    const fallback = parseFloat(expr);
    return Number.isFinite(fallback) ? Math.max(0, fallback) : 0;
  }

  try {
    const val = Function(`"use strict"; return (${sanitized});`)();
    return Number.isFinite(val) ? Math.max(0, Number(val)) : 0;
  } catch (e) {
    return 0;
  }
}

export function isItemActiveForConversion(item, rule, attackItem = null) {
  if (!item || rule?.enabled === false) return false;
  const scope = rule.scope || "global";

  if (scope === "item") {
    return Boolean(attackItem && item.id === attackItem.id);
  }

  // Global scope checks item activation state (matching PF1e Changes behavior)
  const type = String(item.type || "").toLowerCase();
  if (type === "buff") return item.system?.active === true;
  if (["equipment", "weapon", "implant"].includes(type)) {
    return item.system?.equipped === true;
  }
  if (item.system?.disabled === true) return false;
  return true;
}

/**
 * Collects all active outgoing & incoming damage conversion rules for an actor
 * (and optional attacking weapon/action/spell item).
 */
export function collectActorDamageConversions(actor, attackItem = null) {
  const empty = { outgoingConvert: [], outgoingExtra: [], incomingConvert: [], rawRules: [] };
  if (!actor) return empty;

  let rollData = {};
  try {
    rollData = typeof actor.getRollData === "function" ? actor.getRollData() : (actor.system || {});
  } catch (e) {
    rollData = actor.system || {};
  }

  const seenItemIds = new Set();
  const itemsToScan = [];
  if (actor.items) {
    const list = Array.isArray(actor.items) ? actor.items : Array.from(actor.items);
    for (const it of list) {
      if (!it) continue;
      seenItemIds.add(it.id);
      itemsToScan.push(it);
    }
  }
  if (attackItem && !seenItemIds.has(attackItem.id)) {
    itemsToScan.push(attackItem);
  }

  const outgoingConvert = [];
  const outgoingExtra = [];
  const incomingConvert = [];
  const rawRules = [];

  for (const item of itemsToScan) {
    const rules = item.flags?.[MODULE_ID]?.damageConversions
      ?? (typeof item.getFlag === "function" ? item.getFlag(MODULE_ID, "damageConversions") : null);
    if (!Array.isArray(rules) || rules.length === 0) continue;

    for (const r of rules) {
      if (!r || r.enabled === false) continue;
      if (!isItemActiveForConversion(item, r, attackItem)) continue;

      const pct = evaluatePercentFormula(r.percentFormula ?? r.percent ?? 0, rollData);
      if (pct <= 0) continue;

      const sourceType = normalizeDamageTypeKey(r.sourceType) || "physical";
      const targetType = normalizeDamageTypeKey(r.targetType) || "fire";
      const asNonlethal = Boolean(r.asNonlethal || targetType === "nonlethal");
      const mode = r.mode || "out_convert";

      const resolved = {
        id: r.id || makeRuleId(),
        mode,
        sourceType,
        targetType,
        asNonlethal,
        percent: pct,
        scope: r.scope || "global",
        sourceItemId: item.id,
        sourceItemName: item.name || "Unknown",
        label: r.label || ""
      };

      rawRules.push(resolved);
      if (mode === "out_convert") outgoingConvert.push(resolved);
      else if (mode === "out_extra") outgoingExtra.push(resolved);
      else if (mode === "in_convert") incomingConvert.push(resolved);
    }
  }

  return { outgoingConvert, outgoingExtra, incomingConvert, rawRules };
}

export function formatRuleSummary(rule, { short = true } = {}) {
  const pct = Number.isInteger(rule.percent) ? rule.percent : Number(rule.percent).toFixed(1).replace(/\.0$/, "");
  const src = formatDamageTypeLabel(rule.sourceType, { short });
  let dst = formatDamageTypeLabel(rule.targetType, { short });
  if (rule.asNonlethal && rule.targetType !== "nonlethal" && rule.targetType !== "lethal") {
    dst = `${dst} (NL)`;
  }

  if (rule.mode === "out_extra") return `+${pct}% ${src} as ${dst}`;
  return `${pct}% ${src} -> ${dst}`;
}

// ─── SINGLE-PASS LOSS-LESS CONVERSION ENGINE ──────────────────────────────

export function doesSourceMatchInstance(sourceType, inst) {
  const src = normalizeDamageTypeKey(sourceType);
  if (!src || !inst) return false;
  if (src === "all") return true;
  if (src === "nonlethal") return inst.nonlethal === true;

  const types = Array.isArray(inst.types) && inst.types.length > 0 ? inst.types : ["untyped"];
  if (src === "physical") {
    return types.some(t => PHYSICAL_TYPES.includes(t) || t === "physical");
  }
  if (src === "elemental") {
    return types.some(t => ELEMENTAL_TYPES.includes(t) || t === "elemental");
  }
  if (src === "untyped") {
    return types.length === 0 || types.includes("untyped");
  }
  return types.includes(src);
}

function _resolveTargetOutcome(rule, inst) {
  const baseTypes = Array.isArray(inst.types) && inst.types.length > 0 ? [...inst.types] : ["untyped"];
  const tgt = normalizeDamageTypeKey(rule.targetType) || "untyped";

  if (tgt === "nonlethal") {
    return { types: baseTypes, nonlethal: true };
  }
  if (tgt === "lethal") {
    return { types: baseTypes, nonlethal: false };
  }

  let nonlethal;
  if (rule.asNonlethal) {
    nonlethal = true;
  } else if (normalizeDamageTypeKey(rule.sourceType) === "nonlethal") {
    nonlethal = false;
  } else {
    nonlethal = Boolean(inst.nonlethal);
  }
  return { types: [tgt], nonlethal };
}

function _bucketKey(types, nonlethal) {
  const sorted = [...(types?.length ? types : ["untyped"])].map(t => normalizeDamageTypeKey(t) || "untyped").sort();
  return `${sorted.join("+")}|${nonlethal ? "NL" : "L"}`;
}

/**
 * Distributes `total` integer damage across weighted buckets using the Largest-Remainder method,
 * guaranteeing `sum(assigned) === total` with zero rounding drift!
 */
function _largestRemainderSplit(total, shares) {
  const exact = shares.map(s => (total * s.pct) / 100);
  const floored = exact.map(v => Math.floor(v));
  let remainder = total - floored.reduce((a, b) => a + b, 0);

  const ranked = exact
    .map((v, idx) => ({ idx, frac: v - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < ranked.length && remainder > 0; i++) {
    floored[ranked[i].idx] += 1;
    remainder -= 1;
  }
  return floored;
}

/**
 * Pure single-pass Damage Conversion + Gain Extra Damage engine.
 *
 * @param {Array<{value:number, types:string[], nonlethal:boolean}>} rawInstances
 * @param {{ convert?: Array, extra?: Array }} rules
 * @param {{ extraBaseMode?: "pre" | "post" }} options
 */
export function resolveDamageConversion(rawInstances = [], rules = {}, options = {}) {
  const extraBaseMode = options.extraBaseMode || getDamageConversionExtraBase() || "pre";
  const convertRules = Array.isArray(rules.convert) ? rules.convert : [];
  const extraRules = Array.isArray(rules.extra) ? rules.extra : [];

  const normalizedInputs = rawInstances
    .map(i => normalizeDamageInstance(i))
    .filter(Boolean);

  const originalTotal = normalizedInputs.reduce((sum, i) => sum + i.value, 0);
  if (normalizedInputs.length === 0) {
    return {
      changed: false,
      originalInstances: [],
      instances: [],
      originalTotal: 0,
      finalTotal: 0,
      extraTotal: 0,
      breakdownLines: []
    };
  }

  let anyChanged = false;
  const postConversionInstances = [];
  const breakdownLines = [];

  // 1. Single-Pass Conversion on each original damage instance
  for (const inst of normalizedInputs) {
    const origKey = _bucketKey(inst.types, inst.nonlethal);
    const destMap = new Map();

    for (const r of convertRules) {
      if (!doesSourceMatchInstance(r.sourceType, inst)) continue;
      const out = _resolveTargetOutcome(r, inst);
      const outKey = _bucketKey(out.types, out.nonlethal);
      // Skip no-op self conversion (exact same type & nonlethal state)
      if (outKey === origKey) continue;

      const existing = destMap.get(outKey);
      if (existing) {
        existing.pct += Number(r.percent || 0);
        existing.sources.add(r.sourceItemName || "Effect");
      } else {
        destMap.set(outKey, {
          key: outKey,
          types: out.types,
          nonlethal: out.nonlethal,
          pct: Number(r.percent || 0),
          sources: new Set([r.sourceItemName || "Effect"])
        });
      }
    }

    if (destMap.size === 0) {
      postConversionInstances.push({
        value: inst.value,
        types: [...inst.types],
        nonlethal: inst.nonlethal,
        isExtra: false
      });
      continue;
    }

    const destBuckets = Array.from(destMap.values());
    const rawTotalPct = destBuckets.reduce((s, b) => s + b.pct, 0);

    // Proportional normalization when total conversion > 100%
    let effectiveTotalPct = rawTotalPct;
    if (rawTotalPct > 100) {
      const scale = 100 / rawTotalPct;
      destBuckets.forEach(b => { b.pct = b.pct * scale; });
      effectiveTotalPct = 100;
    }

    const remainPct = Math.max(0, 100 - effectiveTotalPct);
    const splitTargets = [];
    if (remainPct > 0.0001) {
      splitTargets.push({
        types: [...inst.types],
        nonlethal: inst.nonlethal,
        pct: remainPct,
        isRemainder: true
      });
    }
    for (const b of destBuckets) {
      splitTargets.push({
        types: b.types,
        nonlethal: b.nonlethal,
        pct: b.pct,
        isRemainder: false
      });
    }

    const assigned = _largestRemainderSplit(inst.value, splitTargets);
    const partsDesc = [];
    let actuallySplit = false;

    splitTargets.forEach((t, idx) => {
      const amt = assigned[idx];
      if (amt <= 0) return;
      if (!t.isRemainder) actuallySplit = true;
      postConversionInstances.push({
        value: amt,
        types: t.types,
        nonlethal: t.nonlethal,
        isExtra: false
      });
      partsDesc.push(`${amt} ${formatInstanceLabel(t, { short: true })}`);
    });

    if (actuallySplit) {
      anyChanged = true;
      breakdownLines.push(`${inst.value} ${formatInstanceLabel(inst, { short: true })} -> ${partsDesc.join(" + ")}`);
    }
  }

  // 2. Gain X% as Extra Damage (calculated off Pre-Conversion OR Post-Conversion per GM setting)
  const extraBasePool = extraBaseMode === "post" ? postConversionInstances : normalizedInputs;
  const extraOutputInstances = [];
  let extraTotal = 0;

  if (extraRules.length > 0) {
    for (const baseInst of extraBasePool) {
      for (const r of extraRules) {
        if (!doesSourceMatchInstance(r.sourceType, baseInst)) continue;
        const pct = Number(r.percent || 0);
        if (pct <= 0) continue;

        const out = _resolveTargetOutcome(r, baseInst);
        const amt = Math.round((baseInst.value * pct) / 100);
        if (amt <= 0) continue;

        anyChanged = true;
        extraTotal += amt;
        extraOutputInstances.push({
          value: amt,
          types: out.types,
          nonlethal: out.nonlethal,
          isExtra: true
        });
        breakdownLines.push(
          `+${amt} ${formatInstanceLabel(out, { short: true })} (${formatRuleSummary(r, { short: true })})`
        );
      }
    }
  }

  // 3. Merge identical output buckets (same types + same nonlethal flag)
  const mergedMap = new Map();
  for (const out of [...postConversionInstances, ...extraOutputInstances]) {
    if (out.value <= 0) continue;
    const key = _bucketKey(out.types, out.nonlethal);
    const existing = mergedMap.get(key);
    if (existing) {
      existing.value += out.value;
      if (out.isExtra) existing.extraPortion = (existing.extraPortion || 0) + out.value;
    } else {
      mergedMap.set(key, {
        value: out.value,
        types: [...out.types],
        nonlethal: Boolean(out.nonlethal),
        extraPortion: out.isExtra ? out.value : 0
      });
    }
  }

  const finalInstances = Array.from(mergedMap.values());
  const finalTotal = finalInstances.reduce((sum, i) => sum + i.value, 0);

  return {
    changed: anyChanged,
    originalInstances: normalizedInputs,
    instances: finalInstances,
    originalTotal,
    finalTotal,
    extraTotal,
    extraBaseMode,
    breakdownLines
  };
}

// ─── PF1E v12 INSTANCE BRIDGE & APPLY DAMAGE WRAPPER ──────────────────────

/**
 * Converts our plain `{ value, types, nonlethal }` instances into PF1e v12-compatible
 * `DamageInstance` objects (using `pf1.models.action.DamageInstance` when available, or plain objects).
 */
export function buildPf1DamageInstances(instances = []) {
  const DamageInstanceCls = globalThis.pf1?.models?.action?.DamageInstance
    || globalThis.pf1?.models?.DamageInstance
    || null;

  return instances.map(inst => {
    const typeList = Array.isArray(inst.types) && inst.types.length > 0 ? inst.types : ["untyped"];
    if (DamageInstanceCls) {
      try {
        return new DamageInstanceCls({
          value: inst.value,
          types: typeList,
          nonlethal: Boolean(inst.nonlethal)
        });
      } catch (e) {}
    }
    return {
      value: inst.value,
      types: new Set(typeList),
      damageTypes: [...typeList],
      nonlethal: Boolean(inst.nonlethal),
      isNonlethal: Boolean(inst.nonlethal)
    };
  });
}

/**
 * Applies converted typed damage instances to an Actor via PF1e's `applyDamage`,
 * cleanly handling mixed lethal + nonlethal splits so DR/ER/DI/DV evaluate accurately.
 */
export async function applyConvertedInstancesToActor(actor, instances, { multiplier = 1, message = null, alreadyIncomingConverted = false } = {}) {
  if (!actor || !Array.isArray(instances) || instances.length === 0) return null;

  const scaled = instances
    .map(inst => ({
      value: Math.floor(inst.value * multiplier),
      types: [...(inst.types || ["untyped"])],
      nonlethal: Boolean(inst.nonlethal)
    }))
    .filter(inst => inst.value > 0);

  if (scaled.length === 0) return null;

  const lethal = scaled.filter(i => !i.nonlethal);
  const nonlethal = scaled.filter(i => i.nonlethal);

  const results = [];
  if (lethal.length > 0) {
    const total = lethal.reduce((s, i) => s + i.value, 0);
    results.push(await actor.applyDamage(total, {
      instances: buildPf1DamageInstances(lethal),
      asNonlethal: false,
      message,
      _d200OutgoingApplied: true,
      _d200IncomingConverted: alreadyIncomingConverted
    }));
  }
  if (nonlethal.length > 0) {
    const total = nonlethal.reduce((s, i) => s + i.value, 0);
    results.push(await actor.applyDamage(total, {
      instances: buildPf1DamageInstances(nonlethal),
      asNonlethal: true,
      message,
      _d200OutgoingApplied: true,
      _d200IncomingConverted: alreadyIncomingConverted
    }));
  }
  return results;
}

/**
 * Registers the `libWrapper` hook on `CONFIG.Actor.documentClass.prototype.applyDamage`
 * so Incoming Damage Taken conversions execute BEFORE PF1e evaluates DR, ER, DI, and DV.
 */
export function registerDamageConversionWrappers() {
  if (typeof libWrapper === "undefined") return;
  const ActorCls = globalThis.CONFIG?.Actor?.documentClass;
  if (!ActorCls?.prototype?.applyDamage) return;

  libWrapper.register(MODULE_ID, "CONFIG.Actor.documentClass.prototype.applyDamage", async function (wrapped, value, options = {}) {
    if (!isDamageConversionEnabled()) return wrapped(value, options);

    const opts = options && typeof options === "object" ? { ...options } : {};
    const numVal = Number(value ?? 0);

    // Never convert healing (negative damage) or already-converted sub-calls
    if (opts._d200IncomingConverted) {
      return wrapped(value, opts);
    }

    // Build incoming damage instance list
    let incomingInstances = [];
    if (Array.isArray(opts.instances) && opts.instances.length > 0) {
      incomingInstances = opts.instances
        .map(inst => normalizeDamageInstance(inst, Boolean(opts.asNonlethal)))
        .filter(Boolean);
    } else if (opts.message?.flags?.[MODULE_ID]?.damageConversion && !opts._d200OutgoingApplied) {
      // Hydrate from our outgoing converted chat card if PF1e passed a raw total
      const cardConv = opts.message.flags[MODULE_ID].damageConversion;
      const flat = cardConv.attacks?.[0]?.normal?.instances || cardConv.combined?.instances || [];
      if (flat.length > 0) {
        const cardTotal = flat.reduce((s, i) => s + i.value, 0);
        const mult = (numVal > 0 && cardTotal > 0 && Math.abs(numVal - cardTotal) > 1)
          ? (numVal / cardTotal)
          : 1;
        incomingInstances = flat
          .map(i => ({
            value: Math.max(0, Math.round(i.value * mult)),
            types: [...i.types],
            nonlethal: Boolean(i.nonlethal || opts.asNonlethal)
          }))
          .filter(i => i.value > 0);
      }
    }

    if (incomingInstances.length === 0 && numVal > 0) {
      incomingInstances = [
        normalizeDamageInstance({
          value: numVal,
          types: opts.damageTypes || opts.types || (opts.damageType ? [opts.damageType] : ["untyped"]),
          nonlethal: Boolean(opts.asNonlethal)
        })
      ].filter(Boolean);
    }

    // Check target actor's active Incoming Damage Taken conversions
    const { incomingConvert } = collectActorDamageConversions(this);
    if (incomingInstances.length === 0 || incomingConvert.length === 0) {
      return wrapped(value, opts);
    }

    const res = resolveDamageConversion(incomingInstances, { convert: incomingConvert });
    if (!res.changed) {
      return wrapped(value, opts);
    }

    // Post concise pre-resistance chat notice
    if (shouldPostIncomingConversionNotice() && typeof ChatMessage !== "undefined") {
      try {
        const pills = res.instances.map(i =>
          `<span class="d200-dc-pill ${i.nonlethal ? "is-nl" : ""}">${i.value} ${escHtml(formatInstanceLabel(i, { short: true }))}</span>`
        ).join(" ");
        const origSummary = res.originalInstances.map(i =>
          `${i.value} ${escHtml(formatInstanceLabel(i, { short: true }))}`
        ).join(" + ");
        await ChatMessage.create({
          speaker: ChatMessage.getSpeaker({ actor: this }),
          content: `
            <div class="d200-dc-card d200-dc-incoming-notice">
              <div class="d200-dc-card-header">Incoming Damage Converted (Pre-Resistance)</div>
              <div class="d200-dc-card-sub">${origSummary}</div>
              <div class="d200-dc-pill-row">${pills}</div>
            </div>
          `
        });
      } catch (e) {}
    }

    // Split cleanly if incoming conversion produced BOTH lethal and nonlethal chunks
    const lethal = res.instances.filter(i => !i.nonlethal);
    const nonlethal = res.instances.filter(i => i.nonlethal);

    if (lethal.length > 0 && nonlethal.length > 0) {
      const lethalTotal = lethal.reduce((s, i) => s + i.value, 0);
      const nlTotal = nonlethal.reduce((s, i) => s + i.value, 0);
      const r1 = await wrapped(lethalTotal, {
        ...opts,
        instances: buildPf1DamageInstances(lethal),
        asNonlethal: false,
        _d200IncomingConverted: true
      });
      await wrapped(nlTotal, {
        ...opts,
        instances: buildPf1DamageInstances(nonlethal),
        asNonlethal: true,
        _d200IncomingConverted: true
      });
      return r1;
    }

    const allNonlethal = nonlethal.length > 0 && lethal.length === 0;
    const finalTotal = res.instances.reduce((s, i) => s + i.value, 0);
    return wrapped(finalTotal, {
      ...opts,
      instances: buildPf1DamageInstances(res.instances),
      asNonlethal: allNonlethal,
      _d200IncomingConverted: true
    });
  }, "WRAPPER");
}

// ─── CHAT CARD OUTGOING CONVERSION HOOKS ──────────────────────────────────

function _extractDamageInstancesFromRollList(rolls = [], defaultNonlethal = false) {
  const out = [];
  if (!Array.isArray(rolls)) return out;

  for (const r of rolls) {
    if (!r) continue;
    const total = Math.round(Number(r.total ?? r._total ?? 0));
    if (!Number.isFinite(total) || total <= 0) continue;

    // PF1e DamageRoll stores damage type(s) on `r.options.damageType`, `r.damageType`, or term flavors
    const typeSet = new Set();
    _collectRawTypes(r.damageType, typeSet);
    _collectRawTypes(r.options?.damageType, typeSet);
    _collectRawTypes(r.options?.types, typeSet);
    _collectRawTypes(r.options?.damageTypes, typeSet);

    if (Array.isArray(r.terms)) {
      for (const term of r.terms) {
        _collectRawTypes(term?.options?.damageType, typeSet);
        _collectRawTypes(term?.options?.types, typeSet);
        if (typeSet.size === 0 && term?.options?.flavor) {
          _collectRawTypes(term.options.flavor, typeSet);
        }
      }
    }

    if (typeSet.size === 0 && r.options?.flavor) {
      _collectRawTypes(r.options.flavor, typeSet);
    }

    const nonlethal = Boolean(
      defaultNonlethal
      || r.options?.nonlethal
      || r.nonlethal
      || typeSet.has("nonlethal")
    );
    typeSet.delete("nonlethal");
    typeSet.delete("lethal");

    out.push({
      value: total,
      types: typeSet.size > 0 ? Array.from(typeSet) : ["untyped"],
      nonlethal
    });
  }
  return out;
}

function _resolveMessageActorAndItem(message) {
  let actor = null;
  const speaker = message?.speaker || {};
  if (speaker.scene && speaker.token && globalThis.canvas?.tokens) {
    const tok = globalThis.canvas.tokens.get(speaker.token);
    actor = tok?.actor || null;
  }
  if (!actor && speaker.actor) {
    actor = globalThis.game?.actors?.get?.(speaker.actor) || null;
  }

  let item = null;
  const itemSrc = message?.system?.itemSource || message?.flags?.pf1?.metadata?.item || message?.flags?.pf1?.item;
  if (actor && itemSrc) {
    if (typeof itemSrc === "string") {
      item = actor.items?.get?.(itemSrc) || null;
      if (!item && typeof fromUuidSync === "function") {
        try { item = fromUuidSync(itemSrc); } catch (e) {}
      }
    }
  }
  return { actor, item };
}

/**
 * Stamps outgoing Damage Conversion & Gain Extra breakdowns onto attack/damage chat messages
 * during `preCreateChatMessage`.
 */
export function handlePreCreateDamageConversionMessage(message, _updateData, _options, userId) {
  if (!isDamageConversionEnabled()) return;
  if (globalThis.game?.user?.id !== userId) return;

  const { actor, item } = _resolveMessageActorAndItem(message);
  if (!actor) return;

  const { outgoingConvert, outgoingExtra } = collectActorDamageConversions(actor, item);
  if (outgoingConvert.length === 0 && outgoingExtra.length === 0) return;

  const extraBaseMode = getDamageConversionExtraBase();
  const isItemNonlethal = Boolean(
    item?.system?.nonlethal
    || item?.system?.properties?.nnl
    || message?.system?.nonlethal
  );

  const attacks = message?.system?.rolls?.attacks;
  const convertedAttacks = [];
  let anyChanged = false;

  if (Array.isArray(attacks) && attacks.length > 0) {
    attacks.forEach((ag, idx) => {
      const normalInsts = _extractDamageInstancesFromRollList(ag?.damage, isItemNonlethal);
      const critInsts = _extractDamageInstancesFromRollList(ag?.critDamage, isItemNonlethal);

      const normalRes = normalInsts.length > 0
        ? resolveDamageConversion(normalInsts, { convert: outgoingConvert, extra: outgoingExtra }, { extraBaseMode })
        : null;
      const critRes = critInsts.length > 0
        ? resolveDamageConversion(critInsts, { convert: outgoingConvert, extra: outgoingExtra }, { extraBaseMode })
        : null;

      if (normalRes?.changed || critRes?.changed) {
        anyChanged = true;
        convertedAttacks.push({
          index: idx,
          label: ag?.label || (attacks.length > 1 ? `Attack #${idx + 1}` : (item?.name || "Damage")),
          normal: normalRes,
          crit: critRes
        });
      }
    });
  } else if (Array.isArray(message?.rolls) && message.rolls.length > 0) {
    // Standalone damage roll (e.g., spell or manual DamageRoll)
    const dmgRolls = message.rolls.filter(r =>
      r?.constructor?.name === "DamageRoll"
      || r?.options?.damageType
      || r?.damageType
    );
    if (dmgRolls.length > 0) {
      const insts = _extractDamageInstancesFromRollList(dmgRolls, isItemNonlethal);
      const res = resolveDamageConversion(insts, { convert: outgoingConvert, extra: outgoingExtra }, { extraBaseMode });
      if (res.changed) {
        anyChanged = true;
        convertedAttacks.push({
          index: 0,
          label: item?.name || "Damage",
          normal: res,
          crit: null
        });
      }
    }
  }

  if (!anyChanged) return;

  message.updateSource({
    [`flags.${MODULE_ID}.damageConversion`]: {
      actorId: actor.id,
      itemId: item?.id || null,
      itemName: item?.name || "",
      extraBaseMode,
      attacks: convertedAttacks
    }
  });
}

/**
 * Renders the Converted Outgoing Damage breakdown + Apply buttons on attack/damage chat cards,
 * and upgrades native PF1e Apply Damage button clicks to use the converted split instances!
 */
export function handleRenderDamageConversionChatMessage(message, html) {
  if (!(html instanceof HTMLElement)) return;
  const payload = message?.flags?.[MODULE_ID]?.damageConversion;
  if (!payload || !Array.isArray(payload.attacks) || payload.attacks.length === 0) return;
  if (html.querySelector(".d200-dc-card")) return;

  const renderResultRow = (res, atkIdx, isCrit = false) => {
    if (!res || !res.instances?.length) return "";
    const pills = res.instances.map(inst => {
      const extraTag = inst.extraPortion > 0 ? ` (+${inst.extraPortion})` : "";
      return `<span class="d200-dc-pill ${inst.nonlethal ? "is-nl" : ""}">${inst.value} ${escHtml(formatInstanceLabel(inst, { short: true }))}${extraTag}</span>`;
    }).join(" ");

    const deltaNote = res.finalTotal !== res.originalTotal
      ? ` <span class="d200-dc-delta">(${res.originalTotal} -> ${res.finalTotal})</span>`
      : ` <span class="d200-dc-delta">(${res.finalTotal} total)</span>`;

    return `
      <div class="d200-dc-row" data-atk-idx="${atkIdx}" data-is-crit="${isCrit ? "1" : "0"}">
        <div class="d200-dc-row-top">
          <span class="d200-dc-row-title">${isCrit ? "Crit Converted" : "Converted Damage"}${deltaNote}</span>
          <span class="d200-dc-apply-group">
            <button type="button" class="d200-dc-apply-btn" data-mult="1" title="Apply full converted typed damage to selected/targeted tokens">Apply</button>
            <button type="button" class="d200-dc-apply-btn" data-mult="0.5" title="Apply half converted typed damage to selected/targeted tokens">Half</button>
          </span>
        </div>
        <div class="d200-dc-pill-row">${pills}</div>
      </div>
    `;
  };

  const bodyHtml = payload.attacks.map((atk, i) => `
    <div class="d200-dc-attack-block">
      ${payload.attacks.length > 1 ? `<div class="d200-dc-atk-label">${escHtml(atk.label)}</div>` : ""}
      ${renderResultRow(atk.normal, i, false)}
      ${atk.crit?.changed ? renderResultRow(atk.crit, i, true) : ""}
    </div>
  `).join("");

  const card = document.createElement("div");
  card.className = "d200-dc-card";
  card.innerHTML = `
    <div class="d200-dc-card-header">Damage Conversion</div>
    ${bodyHtml}
  `;

  const host = html.querySelector(".message-content") || html;
  host.appendChild(card);

  card.querySelectorAll(".d200-dc-apply-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const row = btn.closest(".d200-dc-row");
      const atkIdx = Number(row?.dataset.atkIdx || 0);
      const isCrit = row?.dataset.isCrit === "1";
      const mult = Number(btn.dataset.mult || 1);

      const atk = payload.attacks[atkIdx];
      const res = isCrit ? atk?.crit : atk?.normal;
      if (!res?.instances?.length) return;

      let targets = Array.from(globalThis.canvas?.tokens?.controlled || []).map(t => t.actor).filter(Boolean);
      if (targets.length === 0) {
        targets = Array.from(globalThis.game?.user?.targets || []).map(t => t.actor).filter(Boolean);
      }
      if (targets.length === 0) {
        return globalThis.ui?.notifications?.warn?.("Select or target at least one token to apply converted damage.");
      }

      for (const targetActor of targets) {
        await applyConvertedInstancesToActor(targetActor, res.instances, { multiplier: mult, message });
      }
      const names = targets.map(a => a.name).join(", ");
      const dmgTotal = res.instances.reduce((s, i) => s + Math.floor(i.value * mult), 0);
      globalThis.ui?.notifications?.info?.(`Applied ${dmgTotal} converted damage to ${names}.`);
    });
  });
}

// ─── ITEM SHEET "CHANGES" TAB EDITOR ──────────────────────────────────────

/**
 * Injects the native-style Damage Conversions editor directly into an Item/Buff/Feat/Weapon/Equipment
 * sheet's Changes tab (or Advanced tab fallback).
 */
export function injectItemSheetDamageConversionEditor(app, html) {
  if (!isDamageConversionEnabled()) return;
  const item = app?.document || app?.item;
  if (!item) return;

  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root || root.querySelector(".d200-dc-item-editor")) return;

  const target = root.querySelector('.tab[data-tab="changes"]')
    || root.querySelector('.tab[data-tab="advanced"]')
    || root.querySelector(".sheet-body")
    || root.querySelector("section.window-content");
  if (!target) return;

  const rules = Array.isArray(item.flags?.[MODULE_ID]?.damageConversions)
    ? item.flags[MODULE_ID].damageConversions
    : [];
  const canEdit = Boolean(item.isOwner || globalThis.game?.user?.isGM);
  const isWeaponOrAttack = ["weapon", "attack", "spell"].includes(String(item.type || "").toLowerCase());

  const section = document.createElement("section");
  section.className = "d200-dc-item-editor";

  const renderRows = (list) => {
    if (!list.length) {
      return `<div class="d200-dc-empty">No damage conversions configured on this item.</div>`;
    }
    return list.map((r, idx) => `
      <div class="d200-dc-edit-row" data-idx="${idx}">
        <select class="dc-mode" title="Conversion Mode" ${canEdit ? "" : "disabled"}>
          ${CONVERSION_MODES.map(m => `<option value="${m.id}" ${(r.mode || "out_convert") === m.id ? "selected" : ""}>${escHtml(m.label)}</option>`).join("")}
        </select>
        <input type="text" class="dc-formula" value="${escHtml(r.percentFormula ?? r.percent ?? "10")}" placeholder="%" title="Percentage or PF1e @formula (e.g. 25 or @classes.fighter.level * 2)" ${canEdit ? "" : "disabled"} />
        <select class="dc-src" title="Source Damage Type" ${canEdit ? "" : "disabled"}>
          ${CONVERSION_SOURCE_TYPES.map(t => `<option value="${t.id}" ${(r.sourceType || "physical") === t.id ? "selected" : ""}>${escHtml(t.label)}</option>`).join("")}
        </select>
        <span class="dc-arrow">-></span>
        <select class="dc-dst" title="Target Damage Type" ${canEdit ? "" : "disabled"}>
          ${CONVERSION_TARGET_TYPES.map(t => `<option value="${t.id}" ${(r.targetType || "fire") === t.id ? "selected" : ""}>${escHtml(t.label)}</option>`).join("")}
        </select>
        <label class="dc-nl-wrap" title="Apply Nonlethal alongside Target Type">
          <input type="checkbox" class="dc-nl" ${(r.asNonlethal || r.targetType === "nonlethal") ? "checked" : ""} ${canEdit ? "" : "disabled"} />
          <span>NL</span>
        </label>
        <select class="dc-scope" title="Global Character vs This Weapon/Attack Only" ${canEdit ? "" : "disabled"}>
          <option value="global" ${(r.scope || "global") === "global" ? "selected" : ""}>Global</option>
          <option value="item" ${r.scope === "item" ? "selected" : ""}>This Item</option>
        </select>
        ${canEdit ? `<button type="button" class="dc-del-btn" title="Remove Conversion"><i class="fas fa-trash"></i></button>` : ""}
      </div>
    `).join("");
  };

  section.innerHTML = `
    <div class="d200-dc-editor-header">
      <span class="d200-dc-editor-title">Damage Conversions</span>
      ${canEdit ? `<button type="button" class="d200-dc-add-btn">Add Conversion</button>` : ""}
    </div>
    <div class="d200-dc-editor-hint">Outgoing conversions split weapon/spell damage on chat cards. Incoming conversions apply before DR and Energy Resistances.</div>
    <div class="d200-dc-edit-list">${renderRows(rules)}</div>
  `;

  target.appendChild(section);

  if (!canEdit) return;

  const readCurrentRows = () => {
    const out = [];
    section.querySelectorAll(".d200-dc-edit-row").forEach((row, i) => {
      const existing = rules[i] || {};
      const targetType = row.querySelector(".dc-dst")?.value || "fire";
      out.push({
        id: existing.id || makeRuleId(),
        mode: row.querySelector(".dc-mode")?.value || "out_convert",
        percentFormula: String(row.querySelector(".dc-formula")?.value ?? "10").trim() || "0",
        sourceType: row.querySelector(".dc-src")?.value || "physical",
        targetType,
        asNonlethal: Boolean(row.querySelector(".dc-nl")?.checked || targetType === "nonlethal"),
        scope: row.querySelector(".dc-scope")?.value || "global",
        enabled: true
      });
    });
    return out;
  };

  const saveRows = async (nextList) => {
    await item.setFlag(MODULE_ID, "damageConversions", nextList);
  };

  const bindRowEvents = () => {
    section.querySelectorAll(".d200-dc-edit-row select, .d200-dc-edit-row input").forEach(ctrl => {
      ctrl.addEventListener("change", async () => {
        await saveRows(readCurrentRows());
      });
    });
    section.querySelectorAll(".dc-del-btn").forEach(btn => {
      btn.addEventListener("click", async (ev) => {
        ev.preventDefault();
        const idx = Number(btn.closest(".d200-dc-edit-row")?.dataset.idx ?? -1);
        const cur = readCurrentRows();
        if (idx >= 0 && idx < cur.length) {
          cur.splice(idx, 1);
          await saveRows(cur);
        }
      });
    });
  };

  bindRowEvents();

  section.querySelector(".d200-dc-add-btn")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    const cur = readCurrentRows();
    cur.push({
      id: makeRuleId(),
      mode: "out_convert",
      percentFormula: "10",
      sourceType: "physical",
      targetType: "fire",
      asNonlethal: false,
      scope: isWeaponOrAttack ? "item" : "global",
      enabled: true
    });
    await saveRows(cur);
  });
}

// ─── ACTOR SHEET ATTACKS & DEFENSES DISPLAY ───────────────────────────────

/**
 * Displays:
 * 1. Outgoing conversions on corresponding Weapon / Attack rows on the Actor Sheet
 *    (plus a global outgoing summary strip in the Combat tab when active).
 * 2. Incoming (defensive) conversions near the Actor Sheet's Defenses / DR / Resistances area.
 */
export function injectActorSheetDamageConversions(app, html) {
  if (!isDamageConversionEnabled()) return;
  const actor = app?.document || app?.actor;
  if (!actor) return;

  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root) return;

  const globalData = collectActorDamageConversions(actor, null);

  // 1. Defensive (Incoming) Conversions near Defenses / DR / ER area
  if (globalData.incomingConvert.length > 0 && !root.querySelector(".d200-dc-defenses-box")) {
    const defHost = root.querySelector(".defenses")
      || root.querySelector(".combat-defenses")
      || root.querySelector('[data-group="defenses"]')
      || root.querySelector('.tab[data-tab="attributes"] .traits')
      || root.querySelector('.tab[data-tab="combat"] .attributes')
      || root.querySelector('.tab[data-tab="summary"] .defenses, .tab[data-tab="summary"] .attributes')
      || root.querySelector('.tab[data-tab="combat"]');

    if (defHost) {
      const box = document.createElement("div");
      box.className = "d200-dc-defenses-box";
      const pills = globalData.incomingConvert.map(r =>
        `<span class="d200-dc-pill is-def" title="Source: ${escHtml(r.sourceItemName)} (Applied before DR / Resistances)">${escHtml(formatRuleSummary(r, { short: true }))}</span>`
      ).join(" ");
      box.innerHTML = `
        <span class="d200-dc-strip-label">Damage Taken Conversions</span>
        <span class="d200-dc-pill-row">${pills}</span>
      `;
      defHost.appendChild(box);
    }
  }

  // 2. Global Outgoing Summary Strip on Combat Tab
  const globalOutgoing = [...globalData.outgoingConvert, ...globalData.outgoingExtra];
  if (globalOutgoing.length > 0 && !root.querySelector(".d200-dc-combat-box")) {
    const combatHost = root.querySelector('.tab[data-tab="combat"] .inventory-body')
      || root.querySelector('.tab[data-tab="combat"] .item-groups-list')
      || root.querySelector('.tab[data-tab="combat"]');

    if (combatHost) {
      const box = document.createElement("div");
      box.className = "d200-dc-combat-box";
      const pills = globalOutgoing.map(r =>
        `<span class="d200-dc-pill ${r.mode === "out_extra" ? "is-extra" : "is-out"}" title="Source: ${escHtml(r.sourceItemName)}">${escHtml(formatRuleSummary(r, { short: true }))}</span>`
      ).join(" ");
      box.innerHTML = `
        <span class="d200-dc-strip-label">Outgoing Conversions</span>
        <span class="d200-dc-pill-row">${pills}</span>
      `;
      combatHost.prepend(box);
    }
  }

  // 3. Per-Attack / Weapon Row Outgoing Conversion Tags
  root.querySelectorAll("li.item[data-item-id], tr.item[data-item-id], .item-list [data-item-id]").forEach(rowEl => {
    if (rowEl.querySelector(".d200-dc-item-tags")) return;
    const itemId = rowEl.dataset.itemId;
    if (!itemId) return;
    const item = actor.items?.get?.(itemId);
    if (!item) return;

    const itemType = String(item.type || "").toLowerCase();
    const isAttackItem = ["attack", "weapon", "spell"].includes(itemType);
    const hasOwnRules = Array.isArray(item.flags?.[MODULE_ID]?.damageConversions)
      && item.flags[MODULE_ID].damageConversions.length > 0;

    if (!isAttackItem && !hasOwnRules) return;

    const effective = collectActorDamageConversions(actor, item);
    const itemOnlyRules = [...effective.outgoingConvert, ...effective.outgoingExtra]
      .filter(r => r.scope === "item" && r.sourceItemId === item.id);

    // On attack/weapon rows, display item-local rules + global rules that apply to attacks
    const displayRules = isAttackItem
      ? [...itemOnlyRules, ...globalOutgoing]
      : itemOnlyRules;

    if (displayRules.length === 0) return;

    const nameHost = rowEl.querySelector(".item-name, .name, h4") || rowEl;
    const tagWrap = document.createElement("span");
    tagWrap.className = "d200-dc-item-tags";
    tagWrap.innerHTML = displayRules.map(r =>
      `<span class="d200-dc-mini-tag ${r.mode === "out_extra" ? "is-extra" : "is-out"}" title="${escHtml(r.sourceItemName)}: ${escHtml(formatRuleSummary(r, { short: false }))}">${escHtml(formatRuleSummary(r, { short: true }))}</span>`
    ).join("");
    nameHost.appendChild(tagWrap);
  });
}
