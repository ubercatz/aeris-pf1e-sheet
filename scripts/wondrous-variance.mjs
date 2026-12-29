/**
 * @file scripts/wondrous-variance.mjs
 * Shared Wondrous Item & Enchantment Property Roll Variance Engine for D200 Core.
 *
 * Collision-free inline variable marker syntax:
 *   `{=value}` or `{=value | Optional Label}`
 *   Examples: `{=3/day | Daily Uses}`, `{=10 rounds | Duration}`, `{=+50 | Stealth Bonus}`,
 *             `{=60 feet | Fly Speed}`, `{=2d60 | Burst Damage}`, `{=DC 150 | Will Save}`
 *
 * Never collides with Foundry inline rolls (`[[...]]`), Foundry enrichers (`@UUID[...]`),
 * Handlebars (`{{...}}`), ProseMirror HTML escaping (`<...>`), or PF1e inline tags (`[nm]`).
 *
 * When no `{=...}` markers are present in an item's description, a smart HTML-safe prose
 * scanner automatically detects high-signal mechanical values (uses/day, durations, named
 * bonuses, resistances, DR, SR, distances/speeds, save DCs, and dice expressions) while
 * skipping HTML attributes, Foundry enrichers, and PF1e aura/CL/price/weight headers.
 */

export const EXPLICIT_MARKER_RE = /\{=([^{}|]+?)(?:\s*\|\s*([^{}]+?))?\}/g;

const WORD_NUMS = {
  once: 1,
  one: 1,
  twice: 2,
  two: 2,
  thrice: 3,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10
};

const BONUS_TYPES = "competence|insight|luck|sacred|profane|morale|deflection|resistance|circumstance|enhancement|natural\\s+armor|shield|armor|dodge|alchemical";
const ENERGY_TYPES = "fire|cold|acid|electricity|sonic|negative|positive|force";

// Protect HTML tags and Foundry enrichers/inline rolls from ever being touched
const HTML_OR_ENRICHER_SPLIT_RE = /(<[^>]+>|\[\[[^\]]+\]\]|@[A-Za-z]+\[[^\]]*\](?:\{[^}]*\})?)/g;

// Skip PF1e statblock header lines (Aura / CL / Slot / Price / Weight / Cost)
const METADATA_PREFIX_RE = /\b(?:aura|cl|caster\s+level|slot|price|cost|weight)\b\s*[:;]?\s*$/i;

function escAttr(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function fmtSigned(n) {
  return n >= 0 ? `+${n}` : `${n}`;
}

function pluralize(n, unit) {
  const low = unit.toLowerCase();
  const base = low.endsWith("s") ? low.slice(0, -1) : low;
  return n === 1 ? base : `${base}s`;
}

/**
 * Classifies a raw token string (either from `{=raw}` or an auto-detected prose match)
 * into a structured descriptor ready for D200 variance scaling.
 */
export function parseVarianceValue(rawText, explicitLabel = "") {
  const raw = String(rawText || "").trim();
  if (!raw) return null;

  // 1. Frequency / Uses: "3/day", "1/day", "once per day", "twice per week", "3 times per day", "5 charges"
  let m = raw.match(/^(once|twice|thrice|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s*(?:times?\s*)?(?:\/|\s+per\s+)(day|week|month|hour|round)$/i);
  if (m) {
    const count = WORD_NUMS[m[1].toLowerCase()] ?? parseInt(m[1], 10);
    const period = m[2].toLowerCase();
    const compact = raw.includes("/");
    return {
      kind: "uses",
      raw,
      base: count,
      period,
      compact,
      label: explicitLabel || `Uses (${count}/${period})`
    };
  }
  m = raw.match(/^(\d+)\s+charges?$/i);
  if (m) {
    const count = parseInt(m[1], 10);
    return {
      kind: "uses",
      raw,
      base: count,
      period: "charges",
      compact: false,
      label: explicitLabel || "Charges"
    };
  }

  // 2. Durations: "10 rounds", "5 minutes", "1 hour", "24 hours", "2 days"
  m = raw.match(/^(\d+)\s+(rounds?|minutes?|mins?|hours?|hrs?|days?)$/i);
  if (m) {
    const base = parseInt(m[1], 10);
    const rawUnit = m[2].toLowerCase();
    const normUnit = rawUnit.startsWith("round")
      ? "round"
      : rawUnit.startsWith("min")
        ? "minute"
        : rawUnit.startsWith("h")
          ? "hour"
          : "day";
    return {
      kind: "duration",
      raw,
      base,
      unit: normUnit,
      label: explicitLabel || `Duration (${raw})`
    };
  }

  // 3. Save DC: "DC 15" / "DC 150"
  m = raw.match(/^DC\s*(\d+)$/i);
  if (m) {
    const base = parseInt(m[1], 10);
    return {
      kind: "dc",
      raw,
      base,
      label: explicitLabel || "Effect Save DC"
    };
  }

  // 4. Dice expression: "2d6", "1d8+5", "2d60+10"
  m = raw.match(/^(\d+)d(\d+)([+-]\d+)?$/i);
  if (m) {
    return {
      kind: "dice",
      raw,
      numDice: parseInt(m[1], 10),
      faces: parseInt(m[2], 10),
      flat: m[3] ? parseInt(m[3], 10) : 0,
      label: explicitLabel || `Effect Roll (${raw})`
    };
  }

  // 5. Damage Reduction: "DR 5/magic" or "DR 50/adamantine"
  m = raw.match(/^DR\s+(\d+)(\/[^\s,;.)]+)?$/i);
  if (m) {
    return {
      kind: "dr",
      raw,
      base: parseInt(m[1], 10),
      bypass: m[2] || "",
      label: explicitLabel || `Damage Reduction${m[2] || ""}`
    };
  }

  // 6. Energy Resistance: "fire resistance 10" or "resistance 10"
  m = raw.match(new RegExp(`^(?:(${ENERGY_TYPES})\\s+)?resistance\\s+(\\d+)$`, "i"));
  if (m) {
    const elem = m[1] ? `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ` : "";
    return {
      kind: "resistance",
      raw,
      element: m[1] || "",
      base: parseInt(m[2], 10),
      label: explicitLabel || `${elem}Resistance`
    };
  }

  // 7. Spell Resistance: "spell resistance 13" / "SR 13"
  m = raw.match(/^(spell\s+resistance|SR)\s+(\d+)$/i);
  if (m) {
    return {
      kind: "sr",
      raw,
      prefix: m[1],
      base: parseInt(m[2], 10),
      label: explicitLabel || "Spell Resistance"
    };
  }

  // 8. Distances / Speeds / Ranges: "60 feet", "30 ft", "30-foot"
  m = raw.match(/^(\d+)(?:\s*(feet|ft\.?)|-(foot))$/i);
  if (m) {
    return {
      kind: "distance",
      raw,
      base: parseInt(m[1], 10),
      isHyphenated: Boolean(m[3]),
      unitText: m[2] || m[3] || "feet",
      label: explicitLabel || `Range / Speed (${raw})`
    };
  }

  // 9. Signed bonus: "+5", "+50", "+2 competence"
  m = raw.match(/^([+-]\d+)(?:\s+([a-z\s]+))?$/i);
  if (m) {
    const base = parseInt(m[1], 10);
    const suffix = m[2] ? m[2].trim() : "";
    return {
      kind: "bonus",
      raw,
      base,
      suffix,
      label: explicitLabel || (suffix ? `${suffix[0].toUpperCase()}${suffix.slice(1)} Bonus` : "Numeric Bonus")
    };
  }

  // 10. Plain number with optional unit: "250 lbs", "15%", "20 hp", "12"
  m = raw.match(/^(\d+(?:\.\d+)?)(?:\s*(%|lbs?\.?|hp|gp))?$/i);
  if (m) {
    const base = Number(m[1]);
    const unit = m[2] || "";
    return {
      kind: "number",
      raw,
      base,
      unit,
      isFloat: m[1].includes("."),
      label: explicitLabel || (unit ? `Value (${unit})` : "Numeric Effect")
    };
  }

  return null;
}

/**
 * Scales a parsed variance value by a D200 craft roll outcome `{ tier, mult }`.
 * Returns `{ displayText, numericValue, baseDisplay, changed }`.
 */
export function scaleVarianceValue(parsed, { tier = 0, mult = 1.0, is10x = true, alreadyScaled = false } = {}) {
  if (!parsed) return { displayText: "", numericValue: 0, baseDisplay: "", changed: false };

  // ── Uses / Charges (includes special 1/day handling!) ──
  if (parsed.kind === "uses") {
    const base = Math.max(1, Number(parsed.base || 1));
    if (parsed.period === "charges") {
      let varied = Math.max(1, Math.round(base * mult));
      if (base >= 2 && tier >= 3 && varied <= base) varied = base + 1;
      if (base >= 2 && tier <= -3 && varied >= base) varied = Math.max(1, base - 1);
      return {
        displayText: `${varied} ${varied === 1 ? "charge" : "charges"}`,
        numericValue: varied,
        baseDisplay: parsed.raw,
        changed: varied !== base
      };
    }

    if (base === 1) {
      if (tier >= 3) {
        const up = tier >= 5 ? 3 : 2;
        const txt = parsed.compact ? `${up}/${parsed.period}` : `${up} times per ${parsed.period}`;
        return { displayText: txt, numericValue: up, baseDisplay: parsed.raw, changed: true };
      }
      if (tier <= -3) {
        const txt = parsed.period === "day"
          ? "1 every 2 days"
          : `1 every 2 ${pluralize(2, parsed.period)}`;
        return { displayText: txt, numericValue: 0.5, baseDisplay: parsed.raw, changed: true };
      }
      const txt = parsed.compact ? `1/${parsed.period}` : parsed.raw;
      return { displayText: txt, numericValue: 1, baseDisplay: parsed.raw, changed: false };
    }

    let varied = Math.max(1, Math.round(base * mult));
    if (tier >= 3 && varied <= base) varied = base + 1;
    if (tier <= -3 && varied >= base) varied = Math.max(1, base - 1);
    const txt = parsed.compact
      ? `${varied}/${parsed.period}`
      : `${varied} ${varied === 1 ? "time" : "times"} per ${parsed.period}`;
    return { displayText: txt, numericValue: varied, baseDisplay: parsed.raw, changed: varied !== base };
  }

  // ── Durations (converts 1-unit durations cleanly to finer units when needed!) ──
  if (parsed.kind === "duration") {
    const base = Math.max(1, Number(parsed.base || 1));
    if (base === 1 && mult !== 1.0) {
      if (parsed.unit === "minute") {
        const rounds = Math.max(2, Math.round(10 * mult));
        return {
          displayText: `${rounds} ${pluralize(rounds, "round")}`,
          numericValue: rounds,
          baseDisplay: parsed.raw,
          changed: rounds !== 10
        };
      }
      if (parsed.unit === "hour") {
        const mins = Math.max(10, Math.round((60 * mult) / 5) * 5);
        return {
          displayText: `${mins} ${pluralize(mins, "minute")}`,
          numericValue: mins,
          baseDisplay: parsed.raw,
          changed: mins !== 60
        };
      }
      if (parsed.unit === "day") {
        const hrs = Math.max(4, Math.round(24 * mult));
        return {
          displayText: `${hrs} ${pluralize(hrs, "hour")}`,
          numericValue: hrs,
          baseDisplay: parsed.raw,
          changed: hrs !== 24
        };
      }
      if (parsed.unit === "round") {
        const r = tier >= 3 ? 2 : 1;
        return {
          displayText: `${r} ${pluralize(r, "round")}`,
          numericValue: r,
          baseDisplay: parsed.raw,
          changed: r !== 1
        };
      }
    }
    let varied = Math.max(1, Math.round(base * mult));
    if (base >= 2 && tier >= 3 && varied <= base) varied = base + 1;
    if (base >= 2 && tier <= -3 && varied >= base) varied = Math.max(1, base - 1);
    return {
      displayText: `${varied} ${pluralize(varied, parsed.unit)}`,
      numericValue: varied,
      baseDisplay: parsed.raw,
      changed: varied !== base
    };
  }

  // ── Save DC ──
  if (parsed.kind === "dc") {
    const baseScaled = (is10x && !alreadyScaled && parsed.base <= 40) ? parsed.base * 10 : parsed.base;
    const varied = Math.max(10, Math.round(baseScaled * mult));
    return {
      displayText: `DC ${varied}`,
      numericValue: varied,
      baseDisplay: `DC ${baseScaled}`,
      changed: varied !== baseScaled
    };
  }

  // ── Dice Expressions (scales die faces & flat bonus!) ──
  if (parsed.kind === "dice") {
    const baseFaces = (is10x && !alreadyScaled && parsed.faces <= 20) ? parsed.faces * 10 : parsed.faces;
    const variedFaces = Math.max(2, Math.round(baseFaces * mult));
    let flatStr = "";
    if (parsed.flat !== 0) {
      const baseFlat = (is10x && !alreadyScaled && Math.abs(parsed.flat) <= 20) ? parsed.flat * 10 : parsed.flat;
      const variedFlat = baseFlat > 0
        ? Math.max(1, Math.round(baseFlat * mult))
        : Math.min(-1, Math.round(baseFlat * (2.0 - mult)));
      flatStr = fmtSigned(variedFlat);
    }
    const baseDisp = `${parsed.numDice}d${baseFaces}${parsed.flat ? fmtSigned((is10x && !alreadyScaled && Math.abs(parsed.flat) <= 20) ? parsed.flat * 10 : parsed.flat) : ""}`;
    const disp = `${parsed.numDice}d${variedFaces}${flatStr}`;
    return {
      displayText: disp,
      numericValue: variedFaces,
      baseDisplay: baseDisp,
      changed: disp !== baseDisp
    };
  }

  // ── Damage Reduction ──
  if (parsed.kind === "dr") {
    const baseScaled = (is10x && !alreadyScaled && parsed.base <= 25) ? parsed.base * 10 : parsed.base;
    const varied = Math.max(1, Math.round(baseScaled * mult));
    return {
      displayText: `DR ${varied}${parsed.bypass}`,
      numericValue: varied,
      baseDisplay: `DR ${baseScaled}${parsed.bypass}`,
      changed: varied !== baseScaled
    };
  }

  // ── Energy Resistance ──
  if (parsed.kind === "resistance") {
    const baseScaled = (is10x && !alreadyScaled && parsed.base <= 35) ? parsed.base * 10 : parsed.base;
    const varied = Math.max(1, Math.round(baseScaled * mult));
    const prefix = parsed.element ? `${parsed.element} resistance ` : "resistance ";
    return {
      displayText: `${prefix}${varied}`,
      numericValue: varied,
      baseDisplay: `${prefix}${baseScaled}`,
      changed: varied !== baseScaled
    };
  }

  // ── Spell Resistance ──
  if (parsed.kind === "sr") {
    const baseScaled = (is10x && !alreadyScaled && parsed.base <= 45) ? parsed.base * 10 : parsed.base;
    const varied = Math.max(10, Math.round(baseScaled * mult));
    return {
      displayText: `${parsed.prefix} ${varied}`,
      numericValue: varied,
      baseDisplay: `${parsed.prefix} ${baseScaled}`,
      changed: varied !== baseScaled
    };
  }

  // ── Distances / Speeds (snaps cleanly to 5-ft PF1e grid increments!) ──
  if (parsed.kind === "distance") {
    let varied = Math.max(5, Math.round((parsed.base * mult) / 5) * 5);
    if (tier >= 3 && varied <= parsed.base) varied = parsed.base + 5;
    if (tier <= -3 && varied >= parsed.base && parsed.base >= 10) varied = Math.max(5, parsed.base - 5);
    const disp = parsed.isHyphenated ? `${varied}-foot` : `${varied} ${parsed.unitText}`;
    return {
      displayText: disp,
      numericValue: varied,
      baseDisplay: parsed.raw,
      changed: varied !== parsed.base
    };
  }

  // ── Signed Bonus ──
  if (parsed.kind === "bonus") {
    const baseScaled = (is10x && !alreadyScaled && Math.abs(parsed.base) < 20) ? parsed.base * 10 : parsed.base;
    const varied = baseScaled >= 0
      ? Math.max(1, Math.round(baseScaled * mult))
      : Math.min(-1, Math.round(baseScaled * (2.0 - mult)));
    const sfx = parsed.suffix ? ` ${parsed.suffix}` : "";
    return {
      displayText: `${fmtSigned(varied)}${sfx}`,
      numericValue: varied,
      baseDisplay: `${fmtSigned(baseScaled)}${sfx}`,
      changed: varied !== baseScaled
    };
  }

  // ── Plain Number ──
  const varied = parsed.isFloat
    ? Math.max(0.1, Math.round(parsed.base * mult * 10) / 10)
    : Math.max(1, Math.round(parsed.base * mult));
  const unitJoin = parsed.unit === "%" ? "%" : parsed.unit ? ` ${parsed.unit}` : "";
  return {
    displayText: `${varied}${unitJoin}`,
    numericValue: varied,
    baseDisplay: parsed.raw,
    changed: varied !== parsed.base
  };
}

/**
 * Auto-detection regex patterns for stock PF1e compendium wondrous item prose.
 * Ordered by specificity so overlapping patterns don't double-match.
 */
const PROSE_AUTO_PATTERNS = [
  {
    name: "uses",
    regex: /\b((?:once|twice|thrice|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s*(?:times?\s*)?(?:\/|\s+per\s+)(?:day|week|month)|\d+\s+charges?)\b/gi
  },
  {
    name: "duration",
    regex: /\b(\d+\s+(?:rounds?|minutes?|hours?|days?))\b/gi
  },
  {
    name: "bonus",
    regex: new RegExp(`([+-]\\d+\\s+(?:${BONUS_TYPES}))(?=\\s+bonus\\b)`, "gi")
  },
  {
    name: "resistance",
    regex: new RegExp(`\\b((?:${ENERGY_TYPES})\\s+resistance\\s+\\d+)\\b`, "gi")
  },
  {
    name: "dr",
    regex: /\b(DR\s+\d+(?:\/[^\s,;.)]+)?)\b/g
  },
  {
    name: "sr",
    regex: /\b((?:spell\s+resistance|SR)\s+\d+)\b/gi
  },
  {
    name: "dc",
    regex: /\b(DC\s+\d+)\b/g
  },
  {
    name: "dice",
    regex: /\b(\d+d\d+(?:[+-]\d+)?)\b/gi
  },
  {
    name: "distance",
    regex: /\b(\d+(?:\s*(?:feet|ft\.?)|-foot))\b/gi
  }
];

/**
 * Scans an item's HTML description (and optionally structured PF1e fields) to find all
 * variance candidates.
 * - If explicit `{=value}` or `{=value | Label}` markers exist, returns ONLY those explicit markers.
 * - Otherwise runs the smart prose auto-scanner across safe text nodes (capped at `maxAutoCandidates`).
 */
export function scanWondrousDescriptionVariables(html = "", { maxAutoCandidates = 6 } = {}) {
  const src = String(html || "");
  if (!src) return { mode: "none", candidates: [] };

  // Strip previously appended Artisan / Arcane Creation Notes so we never re-scan our own summary block
  const cleanBody = src.replace(/<hr\s*\/?>\s*<h3>(?:Arcane Creation Notes|Artisan Handcrafted Characteristics)[\s\S]*$/i, "");

  // 1. Check for explicit `{=value}` / `{=value | Label}` markers first
  const explicit = [];
  const parts = cleanBody.split(HTML_OR_ENRICHER_SPLIT_RE);
  for (let pIdx = 0; pIdx < parts.length; pIdx++) {
    const seg = parts[pIdx];
    if (!seg || (pIdx % 2 === 1)) continue; // skip HTML tags & Foundry enrichers
    EXPLICIT_MARKER_RE.lastIndex = 0;
    let match;
    while ((match = EXPLICIT_MARKER_RE.exec(seg)) !== null) {
      const parsed = parseVarianceValue(match[1], (match[2] || "").trim());
      if (parsed) {
        explicit.push({
          source: "explicit",
          fullMatch: match[0],
          segmentIndex: pIdx,
          start: match.index,
          end: match.index + match[0].length,
          parsed
        });
      }
    }
  }

  if (explicit.length > 0) {
    return { mode: "explicit", candidates: explicit };
  }

  // 2. Smart auto-scanner over safe HTML text nodes
  const autoCandidates = [];
  const seenSpans = new Set();

  for (let pIdx = 0; pIdx < parts.length; pIdx++) {
    if (autoCandidates.length >= maxAutoCandidates) break;
    const seg = parts[pIdx];
    if (!seg || (pIdx % 2 === 1)) continue;

    // Collect non-overlapping matches inside this text node
    const localMatches = [];
    for (const pat of PROSE_AUTO_PATTERNS) {
      pat.regex.lastIndex = 0;
      let match;
      while ((match = pat.regex.exec(seg)) !== null) {
        const start = match.index;
        const end = start + match[0].length;
        const beforeText = seg.slice(Math.max(0, start - 28), start);
        if (METADATA_PREFIX_RE.test(beforeText)) continue;

        // Avoid overlapping a higher-priority match in the same text node
        if (localMatches.some(lm => !(end <= lm.start || start >= lm.end))) continue;

        const parsed = parseVarianceValue(match[1] || match[0]);
        if (!parsed) continue;
        // Skip trivial distances like "5 feet" (adjacent step) unless explicitly tagged
        if (parsed.kind === "distance" && parsed.base <= 5) continue;

        const dedupeKey = `${parsed.kind}:${parsed.raw.toLowerCase()}`;
        if (seenSpans.has(dedupeKey)) continue;
        seenSpans.add(dedupeKey);

        localMatches.push({
          source: "auto",
          fullMatch: match[0],
          segmentIndex: pIdx,
          start,
          end,
          parsed
        });
      }
    }

    localMatches.sort((a, b) => a.start - b.start);
    for (const lm of localMatches) {
      if (autoCandidates.length >= maxAutoCandidates) break;
      autoCandidates.push(lm);
    }
  }

  return {
    mode: autoCandidates.length > 0 ? "auto" : "none",
    candidates: autoCandidates
  };
}

/**
 * Convenience preview helper for UI panels (Workshop Wondrous panel & Recipe Editor).
 * Lists every structured field AND description variable that will roll variance on completion.
 */
export function previewWondrousVarianceFields(item) {
  if (!item) return { mode: "none", structured: [], textVars: [] };
  const structured = [];
  const rawChanges = item.system?.changes;
  const changesList = Array.isArray(rawChanges)
    ? rawChanges
    : rawChanges?.contents
      ? rawChanges.contents
      : (rawChanges && typeof rawChanges === "object" ? Object.values(rawChanges) : []);
  for (const ch of changesList) {
    if (ch && typeof ch.formula === "string" && /^[+-]?\d+(?:\.\d+)?$/.test(ch.formula.trim())) {
      const target = String(ch.target || ch.subTarget || "Bonus").replace(/^(skill\.|ability\.|save\.)/i, "").toUpperCase();
      structured.push({ kind: "change", label: `Stat Bonus (${target})`, raw: ch.formula.trim() });
    }
  }
  if (item.system?.uses?.maxFormula && /^\d+$/.test(String(item.system.uses.maxFormula).trim())) {
    structured.push({ kind: "uses", label: "Daily Uses / Charges", raw: `${String(item.system.uses.maxFormula).trim()}/day` });
  }
  if (item.type === "container" && Number(item.system?.maxWeight || 0) > 0) {
    structured.push({ kind: "capacity", label: "Extradimensional Capacity", raw: `${item.system.maxWeight} lbs` });
  }
  const actions = Array.isArray(item.system?.actions)
    ? item.system.actions
    : (item.system?.actions && typeof item.system.actions === "object" ? Object.values(item.system.actions) : []);
  if (actions[0]?.save?.dc && /^\d+$/.test(String(actions[0].save.dc).trim())) {
    structured.push({ kind: "dc", label: "Action Save DC", raw: `DC ${String(actions[0].save.dc).trim()}` });
  }

  const desc = item.system?.description?.value || item.description || "";
  const scan = scanWondrousDescriptionVariables(desc);
  return {
    mode: scan.mode,
    structured,
    textVars: scan.candidates.map(c => ({
      source: c.source,
      kind: c.parsed.kind,
      label: c.parsed.label,
      raw: c.parsed.raw
    }))
  };
}

/**
 * 1-Click GM Recipe Editor Helper: wraps auto-detected mechanical numbers in an item's
 * description HTML with collision-free `{=value | Label}` markers so GMs can fine-tune them.
 */
export function autoTagWondrousVariables(html = "", { maxTags = 8 } = {}) {
  const src = String(html || "");
  if (!src) return { html: src, taggedCount: 0 };

  // If already contains explicit markers, don't duplicate
  EXPLICIT_MARKER_RE.lastIndex = 0;
  if (EXPLICIT_MARKER_RE.test(src)) {
    return { html: src, taggedCount: 0, alreadyTagged: true };
  }

  const scan = scanWondrousDescriptionVariables(src, { maxAutoCandidates: maxTags });
  if (scan.candidates.length === 0) return { html: src, taggedCount: 0 };

  const parts = src.split(HTML_OR_ENRICHER_SPLIT_RE);
  const bySeg = new Map();
  for (const c of scan.candidates) {
    if (!bySeg.has(c.segmentIndex)) bySeg.set(c.segmentIndex, []);
    bySeg.get(c.segmentIndex).push(c);
  }

  for (const [segIdx, list] of bySeg.entries()) {
    list.sort((a, b) => b.start - a.start);
    let text = parts[segIdx];
    for (const c of list) {
      const marker = `{=${c.parsed.raw} | ${c.parsed.label}}`;
      text = `${text.slice(0, c.start)}${marker}${text.slice(c.end)}`;
    }
    parts[segIdx] = text;
  }

  return { html: parts.join(""), taggedCount: scan.candidates.length };
}

/**
 * Applies independent D200 variance rolls to every detected `{=...}` marker or auto-scanned
 * prose variable in a Wondrous Item's HTML description.
 *
 * `rollFacetFn(label)` must be an async function returning `{ tier, mult, dieRes, total, isNatBoon, isNatFlaw }`.
 */
export async function applyWondrousTextVariance(html = "", rollFacetFn, {
  is10x = true,
  alreadyScaled = false,
  maxAutoCandidates = 6
} = {}) {
  const src = String(html || "");
  const notesMatch = src.match(/(<hr\s*\/?>\s*<h3>(?:Arcane Creation Notes|Artisan Handcrafted Characteristics)[\s\S]*)$/i);
  const bodyHtml = notesMatch ? src.slice(0, notesMatch.index) : src;
  const trailingNotes = notesMatch ? notesMatch[1] : "";

  const scan = scanWondrousDescriptionVariables(bodyHtml, { maxAutoCandidates });
  if (scan.candidates.length === 0) {
    return {
      html: src,
      mode: "none",
      applied: [],
      rolledTiers: [],
      variedUsesValue: null
    };
  }

  const parts = bodyHtml.split(HTML_OR_ENRICHER_SPLIT_RE);
  const applied = [];
  const rolledTiers = [];
  let variedUsesValue = null;

  // Roll an independent facet for each candidate first
  const evaluations = [];
  for (const cand of scan.candidates) {
    const evalRes = await rollFacetFn(cand.parsed.label);
    const scaled = scaleVarianceValue(cand.parsed, {
      tier: evalRes.tier,
      mult: evalRes.mult,
      is10x,
      alreadyScaled
    });
    rolledTiers.push(evalRes.tier);
    if (cand.parsed.kind === "uses" && Number.isInteger(scaled.numericValue) && variedUsesValue === null) {
      variedUsesValue = scaled.numericValue;
    }
    evaluations.push({ cand, evalRes, scaled });
    applied.push({
      label: cand.parsed.label,
      kind: cand.parsed.kind,
      source: cand.source,
      baseDisplay: scaled.baseDisplay,
      rolledDisplay: scaled.displayText,
      tier: evalRes.tier,
      changed: scaled.changed
    });
  }

  // Apply inline HTML replacements right-to-left per text segment
  const bySeg = new Map();
  for (const ev of evaluations) {
    const segIdx = ev.cand.segmentIndex;
    if (!bySeg.has(segIdx)) bySeg.set(segIdx, []);
    bySeg.get(segIdx).push(ev);
  }

  for (const [segIdx, list] of bySeg.entries()) {
    list.sort((a, b) => b.cand.start - a.cand.start);
    let text = parts[segIdx];
    for (const { cand, evalRes, scaled } of list) {
      const tierStr = evalRes.tier >= 0 ? `+${evalRes.tier}` : `${evalRes.tier}`;
      const tierCls = evalRes.tier >= 3 ? "is-high" : evalRes.tier <= -2 ? "is-low" : "is-std";
      const tip = `D200 Variance — Base: ${scaled.baseDisplay} → ${scaled.displayText} (Tier ${tierStr})`;
      const span = `<span class="d200-varied-val ${tierCls}" data-base="${escAttr(scaled.baseDisplay)}" data-tier="${evalRes.tier}" title="${escAttr(tip)}">${scaled.displayText}</span>`;
      text = `${text.slice(0, cand.start)}${span}${text.slice(cand.end)}`;
    }
    parts[segIdx] = text;
  }

  return {
    html: `${parts.join("")}${trailingNotes}`,
    mode: scan.mode,
    applied,
    rolledTiers,
    variedUsesValue
  };
}

/**
 * Scales an Arms & Armor dice-based weapon property (e.g., Flaming 1d60, Holy 2d60)
 * using an independent D200 variance facet roll so special enchantments vary independently
 * from the base `+Enhancement` resonance!
 */
export function computeVariedPropertyDice({ numDice = 1, baseFaces = 60, is10x = true, mult = 1.0, tier = 0 } = {}) {
  const effectiveBaseFaces = is10x ? baseFaces : Math.max(4, Math.round(baseFaces / 10));
  const variedFaces = Math.max(is10x ? 10 : 2, Math.round(effectiveBaseFaces * mult));
  return {
    formula: `${numDice}d${variedFaces}`,
    baseFormula: `${numDice}d${effectiveBaseFaces}`,
    variedFaces,
    tier
  };
}
