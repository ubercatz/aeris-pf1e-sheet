/**
 * @file scripts/encounter-estimator.mjs
 * GM-Only Encounter & Fight Difficulty Estimator (Foundry v14.371 + PF1e v12.1 + D200 10x)
 *
 * Compares any selected group of Creatures / Monsters / Tokens against any Party (real PC Actors,
 * selected Canvas Tokens, or a Simulated Party) and computes:
 * - Official PF1e Combined Encounter CR, Total XP, Per-Player XP & Difficulty Rating
 * - Action Economy Ratio (Party vs. Enemies)
 * - Real PF1e v12 Actor stat extraction (HP, AC, Touch/FF AC, Fort/Ref/Will, Best Atk, Est DPR, Save DC, DR)
 * - Hit% / Save% Matrices, Expected Rounds-to-Win vs. Rounds-to-Wipe, Win Probability & Squishiest PC KO Risk
 * - Smart Tactical Warnings & GM Whisper Summary Export
 */

import {
  MODULE_ID,
  BESTIARY_CR_TABLE,
  formatCrLabel,
  getCrBenchmark,
  averageDiceFormula
} from "./monster-abilities-registry.mjs";

const { ApplicationV2 } = foundry.applications.api;

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ─── OFFICIAL PF1E XP TABLE & COMBINED ENCOUNTER CR MATH ────────────────────

export const PF1E_XP_TABLE = [
  { cr: 0.125, xp: 50 },
  { cr: 0.167, xp: 65 },
  { cr: 0.25,  xp: 100 },
  { cr: 0.333, xp: 135 },
  { cr: 0.5,   xp: 200 },
  { cr: 1,     xp: 400 },
  { cr: 2,     xp: 600 },
  { cr: 3,     xp: 800 },
  { cr: 4,     xp: 1200 },
  { cr: 5,     xp: 1600 },
  { cr: 6,     xp: 2400 },
  { cr: 7,     xp: 3200 },
  { cr: 8,     xp: 4800 },
  { cr: 9,     xp: 6400 },
  { cr: 10,    xp: 9600 },
  { cr: 11,    xp: 12800 },
  { cr: 12,    xp: 19200 },
  { cr: 13,    xp: 25600 },
  { cr: 14,    xp: 38400 },
  { cr: 15,    xp: 51200 },
  { cr: 16,    xp: 76800 },
  { cr: 17,    xp: 102400 },
  { cr: 18,    xp: 153600 },
  { cr: 19,    xp: 204800 },
  { cr: 20,    xp: 307200 },
  { cr: 21,    xp: 409600 },
  { cr: 22,    xp: 614400 },
  { cr: 23,    xp: 819200 },
  { cr: 24,    xp: 1228800 },
  { cr: 25,    xp: 1638400 },
  { cr: 26,    xp: 2457600 },
  { cr: 27,    xp: 3276800 },
  { cr: 28,    xp: 4915200 },
  { cr: 29,    xp: 6553600 },
  { cr: 30,    xp: 9830400 }
];

export function getXpForCr(cr) {
  const n = Math.max(0.125, Number(cr || 0.5));
  if (n >= 30) return Math.round(9830400 * Math.pow(2, (n - 30) / 2));
  let best = PF1E_XP_TABLE[0];
  let bestDist = Infinity;
  for (const row of PF1E_XP_TABLE) {
    const d = Math.abs(row.cr - n);
    if (d < bestDist) { bestDist = d; best = row; }
  }
  return best.xp;
}

export function xpToEffectiveCr(totalXp) {
  const xp = Number(totalXp || 0);
  if (xp <= 0) return 0;
  if (xp <= 50) return 0.125;
  for (let i = 0; i < PF1E_XP_TABLE.length - 1; i++) {
    const a = PF1E_XP_TABLE[i];
    const b = PF1E_XP_TABLE[i + 1];
    if (xp >= a.xp && xp <= b.xp) {
      const frac = (xp - a.xp) / Math.max(1, b.xp - a.xp);
      return Number((a.cr + frac * (b.cr - a.cr)).toFixed(2));
    }
  }
  const top = PF1E_XP_TABLE[PF1E_XP_TABLE.length - 1];
  return Number((top.cr + 2 * Math.log2(xp / top.xp)).toFixed(2));
}

// ─── LIVE PF1E V12 ACTOR STAT EXTRACTOR ─────────────────────────────────────

function getActorItemsList(actor) {
  if (!actor) return [];
  if (Array.isArray(actor.items)) return actor.items;
  if (actor.items?.contents) return actor.items.contents;
  if (typeof actor.items?.[Symbol.iterator] === "function") return Array.from(actor.items);
  return [];
}

function getActionsList(item) {
  const raw = item?.actions ?? item?.system?.actions;
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.contents)) return raw.contents;
  if (typeof raw[Symbol.iterator] === "function") return Array.from(raw);
  if (typeof raw === "object") return Object.values(raw);
  return [];
}

/**
 * Extracts a normalized combatant profile from a live Foundry PF1e v12 Actor (PC or NPC),
 * cleanly supporting both D200 (10x) and Classic PF1e (1x) actors!
 */
export function extractCombatantProfile(actor, targetIsD200 = true) {
  const sys = actor?.system || {};
  const scale = targetIsD200 ? 10 : 1;
  const actorDisable10x = Boolean(actor?.flags?.[MODULE_ID]?.disable10x);

  // Detect whether this actor's numbers are already in 10x or 1x scale
  const rawAc = Number(sys.attributes?.ac?.normal?.total ?? 10 * scale);
  const rawStr = Number(sys.abilities?.str?.total ?? sys.abilities?.str?.value ?? 10 * scale);
  const actorLooks10x = !actorDisable10x && (rawAc >= 55 || rawStr >= 40);
  const conv = (val) => {
    const n = Number(val || 0);
    if (targetIsD200 && !actorLooks10x) return Math.round(n * 10);
    if (!targetIsD200 && actorLooks10x) return Math.round(n / 10);
    return Math.round(n);
  };

  const isPc = actor?.type === "character";
  const level = Math.max(1, Number(sys.details?.level?.value ?? sys.attributes?.hd?.total ?? 1));
  const rawCr = Number(sys.details?.cr?.total ?? sys.details?.cr?.base ?? (isPc ? level : Math.max(0.5, level - 1)));
  const cr = Number.isFinite(rawCr) && rawCr > 0 ? rawCr : (isPc ? level : 1);

  const ac = Math.max(1, conv(sys.attributes?.ac?.normal?.total ?? (10 + Math.floor(level / 2))));
  const touchAc = Math.max(1, conv(sys.attributes?.ac?.touch?.total ?? Math.round(ac * 0.7)));
  const flatAc = Math.max(1, conv(sys.attributes?.ac?.flatFooted?.total ?? Math.round(ac * 0.9)));
  const hpMax = Math.max(1, conv(sys.attributes?.hp?.max ?? (level * 8)));
  const hpCur = Math.max(0, conv(sys.attributes?.hp?.value ?? hpMax));
  const fort = conv(sys.attributes?.savingThrows?.fort?.total ?? 2);
  const ref = conv(sys.attributes?.savingThrows?.ref?.total ?? 2);
  const will = conv(sys.attributes?.savingThrows?.will?.total ?? 2);
  const init = conv(sys.attributes?.init?.total ?? 0);
  const bab = conv(sys.attributes?.bab?.total ?? Math.floor(level * 0.75));
  const strMod = conv(sys.abilities?.str?.mod ?? 0);
  const dexMod = conv(sys.abilities?.dex?.mod ?? 0);
  const intMod = conv(sys.abilities?.int?.mod ?? 0);
  const wisMod = conv(sys.abilities?.wis?.mod ?? 0);
  const chaMod = conv(sys.abilities?.cha?.mod ?? 0);
  const bestCastMod = Math.max(intMod, wisMod, chaMod, 0);

  // Scan weapons, attacks & spells to accurately estimate Best Attack Bonus, Full-Round DPR, and Primary Save DC!
  let bestAtk = bab + Math.max(strMod, dexMod);
  let weaponBestDpr = 0;
  let naturalSumDpr = 0;
  let primaryDc = (10 * scale) + Math.floor(Math.max(1, cr) / 2) * scale + bestCastMod;
  let actionsPerRound = 1;

  const items = getActorItemsList(actor);
  const iteratives = Math.max(1, Math.min(4, 1 + Math.floor(Math.max(0, (bab / scale) - 1) / 5)));

  for (const it of items) {
    if (!it) continue;
    const isEquip = it.system?.equipped !== false;
    const isAttackItem = it.type === "attack" || (it.type === "weapon" && isEquip);
    if (isAttackItem) {
      const enh = Number(it.system?.enh ?? 0) * scale;
      const isNatural = it.type === "attack" && String(it.system?.subType || "").toLowerCase() === "natural";
      for (const act of getActionsList(it)) {
        const atkAb = String(act?.ability?.attack || (act?.actionType === "rwak" ? "dex" : "str")).toLowerCase();
        const dmgAb = String(act?.ability?.damage || "").toLowerCase();
        const dmgMult = Number(act?.ability?.damageMult ?? 1);
        const abAtkMod = atkAb === "dex" ? dexMod : atkAb === "wis" ? wisMod : atkAb === "cha" ? chaMod : atkAb === "int" ? intMod : strMod;
        const abDmgMod = dmgAb === "dex" ? dexMod : dmgAb === "str" ? strMod : dmgAb === "cha" ? chaMod : 0;

        const thisAtk = bab + abAtkMod + enh;
        if (thisAtk > bestAtk) bestAtk = thisAtk;

        // Average dice from damage.parts
        let avgDie = 4.5 * scale;
        const parts = act?.damage?.parts;
        if (Array.isArray(parts) && parts.length > 0) {
          let sumDice = 0;
          for (const p of parts) {
            const fStr = typeof p === "string" ? p : (p?.formula || p?.[0] || "");
            if (fStr) {
              const rawAvg = averageDiceFormula(fStr);
              sumDice += (actorLooks10x || fStr.includes("0")) ? rawAvg : rawAvg * scale;
            }
          }
          if (sumDice > 0) avgDie = sumDice;
        }
        const perHit = Math.max(scale, Math.round(avgDie + (abDmgMod * dmgMult) + enh));
        if (isNatural) {
          naturalSumDpr += perHit;
        } else {
          // Account for iterative attacks losing hit chance (~0.75 weight on iteratives)
          const estFull = Math.round(perHit * (1 + (iteratives - 1) * 0.65));
          if (estFull > weaponBestDpr) weaponBestDpr = estFull;
        }
      }
    }

    if (it.type === "spell") {
      const spLvl = Number(it.system?.level ?? 0);
      const spDc = (10 * scale) + (spLvl * scale) + bestCastMod;
      if (spDc > primaryDc) primaryDc = spDc;
    }

    // Detect Boss / Mythic Action Economy upgrades from Monster Creator
    const nm = String(it.name || "").toLowerCase();
    if (/legendary actions|dual initiative|paragon|mythic/.test(nm)) {
      actionsPerRound = Math.max(actionsPerRound, 2);
    }
  }

  // Fallback DPR from Bestiary CR benchmark if actor has no parsed attacks (e.g., pure spellcaster or stub)
  const bench = getCrBenchmark(cr);
  const benchDpr = Math.round(((bench.highDmg + bench.lowDmg) / 2) * scale);
  const parsedDpr = Math.max(weaponBestDpr, naturalSumDpr);
  const estDpr = parsedDpr > 0
    ? Math.max(parsedDpr, Math.round(benchDpr * 0.55))
    : Math.max(scale * 4, benchDpr);

  // Check if Monster Creator draft flag has exact saved numbers (e.g., DR / Fast Healing / Boss actions)
  const mcDraft = actor?.flags?.[MODULE_ID]?.monsterCreatorDraft;
  const drVal = Number(mcDraft?.drValue || 0);
  const fhVal = Number(mcDraft?.fastHealing || 0);
  if (mcDraft?.bossUpgrades?.length) {
    actionsPerRound = Math.max(actionsPerRound, 1 + Math.min(2, mcDraft.bossUpgrades.length * 0.5));
  }

  const effectiveHp = hpMax + (fhVal * 3) + (drVal * 2);

  return {
    uid: actor?.id || `sim_${Math.random().toString(36).slice(2, 8)}`,
    actorId: actor?.id || "",
    uuid: actor?.uuid || "",
    name: actor?.name || "Unknown Creature",
    img: actor?.img || "icons/svg/mystery-man.svg",
    isPc,
    hasMonsterDraft: Boolean(mcDraft),
    level,
    cr,
    xp: getXpForCr(cr),
    ac,
    touchAc,
    flatAc,
    hpMax,
    hpCur,
    effectiveHp,
    fort,
    ref,
    will,
    init,
    bab,
    bestAtk,
    estDpr,
    primaryDc,
    drVal,
    fhVal,
    actionsPerRound,
    qty: 1
  };
}

/**
 * Generates a realistic simulated party member profile for quick GM estimates
 * without requiring full PC sheets.
 */
export function buildSimulatedPartyProfiles({ partySize = 4, avgLevel = 4, optTier = "standard", isD200 = true } = {}) {
  const scale = isD200 ? 10 : 1;
  const lvl = Math.max(1, Math.min(20, Number(avgLevel || 4)));
  const optOffset = optTier === "low" ? -1 : optTier === "optimized" ? 1.5 : optTier === "mythic" ? 3 : 0;
  const roles = [
    { name: "Frontline Fighter", acOff: 2, hpMult: 10, atkOff: 2, dprMult: 1.25, fOff: 2, rOff: 0, wOff: -1, img: "icons/weapons/swords/sword-broad-steel-grey.webp" },
    { name: "Arcane Caster",     acOff: -2, hpMult: 6, atkOff: -2, dprMult: 1.15, fOff: -1, rOff: 0, wOff: 2, img: "icons/magic/symbols/runes-star-blue.webp" },
    { name: "Divine Support",    acOff: 1, hpMult: 8, atkOff: 0, dprMult: 0.85, fOff: 1, rOff: -1, wOff: 2, img: "icons/magic/holy/chalice-glowing-gold.webp" },
    { name: "Skirmisher Rogue",  acOff: 0, hpMult: 8, atkOff: 1, dprMult: 1.15, fOff: -1, rOff: 2, wOff: 0, img: "icons/weapons/daggers/dagger-straight-steel.webp" }
  ];
  const out = [];
  for (let i = 0; i < Math.max(1, Math.min(10, Number(partySize || 4))); i++) {
    const r = roles[i % roles.length];
    const ac = Math.round((13 + Math.floor(lvl * 1.15) + r.acOff + optOffset) * scale);
    const hpMax = Math.round((r.hpMult + (lvl - 1) * (r.hpMult * 0.65 + 2) + lvl * Math.max(0, optOffset)) * scale);
    const bestAtk = Math.round((lvl + 3 + r.atkOff + optOffset) * scale);
    const estDpr = Math.round(((4.5 + lvl * 2.5) * r.dprMult * (1 + optOffset * 0.16)) * scale);
    const fort = Math.round((2 + Math.floor(lvl * 0.55) + r.fOff + optOffset * 0.5) * scale);
    const ref = Math.round((2 + Math.floor(lvl * 0.55) + r.rOff + optOffset * 0.5) * scale);
    const will = Math.round((2 + Math.floor(lvl * 0.55) + r.wOff + optOffset * 0.5) * scale);
    out.push({
      uid: `sim_pc_${i}`,
      actorId: "",
      name: `${r.name} (Sim L${lvl})`,
      img: r.img,
      isPc: true,
      level: lvl,
      cr: lvl,
      xp: getXpForCr(lvl),
      ac,
      touchAc: Math.round(ac * 0.72),
      flatAc: Math.round(ac * 0.88),
      hpMax,
      hpCur: hpMax,
      effectiveHp: hpMax,
      fort,
      ref,
      will,
      init: Math.round((2 + Math.floor(lvl / 4)) * scale),
      bab: Math.round(lvl * 0.85 * scale),
      bestAtk,
      estDpr,
      primaryDc: Math.round((10 + Math.ceil(lvl / 2) + 3 + Math.floor(lvl / 4)) * scale),
      drVal: 0,
      fhVal: 0,
      actionsPerRound: 1,
      qty: 1
    });
  }
  return out;
}

/**
 * Generates a Bestiary-calibrated quick stub enemy profile (Brute / Skirmisher / Caster / Boss)
 * so GMs can test encounter math in 1 click without pre-building sheets.
 */
export function buildQuickStubEnemyProfile({ cr = 4, role = "brute", isD200 = true, qty = 1 } = {}) {
  const scale = isD200 ? 10 : 1;
  const numCr = Math.max(0.25, Number(cr || 4));
  const b = getCrBenchmark(numCr);
  const roleMap = {
    brute:      { label: "Brute",       hpM: 1.2, acOff: -1, atkOff: 1,  dprM: 1.15, dcOff: -1, acts: 1,   img: "icons/svg/combat.svg" },
    skirmisher: { label: "Skirmisher",  hpM: 0.9, acOff: 1,  atkOff: 1,  dprM: 1.0,  dcOff: 0,  acts: 1,   img: "icons/svg/sword.svg" },
    caster:     { label: "Spellcaster", hpM: 0.75,acOff: -1, atkOff: -2, dprM: 1.1,  dcOff: 2,  acts: 1,   img: "icons/svg/aura.svg" },
    boss:       { label: "Elite Boss",  hpM: 1.45,acOff: 2,  atkOff: 2,  dprM: 1.25, dcOff: 2,  acts: 2,   img: "icons/svg/fire.svg" }
  };
  const r = roleMap[role] || roleMap.brute;
  const ac = Math.max(scale * 10, Math.round((b.ac + r.acOff) * scale));
  const hpMax = Math.max(scale * 4, Math.round(b.hp * r.hpM * scale));
  const bestAtk = Math.round(((role === "caster" ? b.lowAtk : b.highAtk) + r.atkOff) * scale);
  const estDpr = Math.max(scale * 3, Math.round((((b.highDmg + b.lowDmg) / 2) * r.dprM) * scale));
  const primaryDc = Math.round((b.primaryDc + r.dcOff) * scale);
  const fort = Math.round((role === "brute" || role === "boss" ? b.goodSave : b.poorSave) * scale);
  const ref = Math.round((role === "skirmisher" ? b.goodSave : b.poorSave) * scale);
  const will = Math.round((role === "caster" || role === "boss" ? b.goodSave : b.poorSave) * scale);
  return {
    uid: `stub_${role}_${numCr}_${Math.random().toString(36).slice(2, 6)}`,
    actorId: "",
    uuid: "",
    isStub: true,
    stubRole: role,
    name: `CR ${formatCrLabel(numCr)} ${r.label} (Stub)`,
    img: r.img,
    isPc: false,
    hasMonsterDraft: false,
    level: Math.max(1, Math.round(numCr)),
    cr: numCr,
    xp: getXpForCr(numCr),
    ac,
    touchAc: Math.round(ac * 0.72),
    flatAc: Math.round(ac * 0.88),
    hpMax,
    hpCur: hpMax,
    effectiveHp: hpMax,
    fort,
    ref,
    will,
    init: Math.round((1 + Math.floor(numCr / 3)) * scale),
    bab: Math.round(Math.max(1, numCr) * scale),
    bestAtk,
    estDpr,
    primaryDc,
    drVal: 0,
    fhVal: 0,
    actionsPerRound: r.acts,
    qty: Math.max(1, Math.min(30, Number(qty || 1)))
  };
}

// ─── MULTI-CREATURE ENCOUNTER EVALUATION ENGINE ─────────────────────────────

/**
 * Evaluates a full group-vs-group fight (Side A Party vs. Side B Monster Group)
 * using BOTH official PF1e CR/XP budget rules AND tactical D200/PF1e combat math!
 */
export function evaluateEncounter({
  party = [],
  enemies = [],
  isD200 = true,
  optTier = "standard",
  useCurrentHp = false
} = {}) {
  const scale = isD200 ? 10 : 1;
  const dieFaces = isD200 ? 200 : 20;

  const hitPct = (atk, targetAc) => {
    const needed = targetAc - atk;
    const clamped = Math.max(scale + 1, Math.min(dieFaces, needed));
    const hits = Math.max(scale, Math.min(dieFaces - scale, dieFaces - clamped + 1));
    return Math.round((hits / dieFaces) * 100);
  };
  const savePassPct = (saveBonus, dc) => {
    const needed = dc - saveBonus;
    const clamped = Math.max(scale + 1, Math.min(dieFaces, needed));
    const passes = Math.max(scale, Math.min(dieFaces - scale, dieFaces - clamped + 1));
    return Math.round((passes / dieFaces) * 100);
  };

  // Expand quantities into flat instance counts for accurate group math
  const partyUnits = [];
  for (const p of party) {
    const q = Math.max(1, Math.min(20, Number(p.qty || 1)));
    for (let i = 0; i < q; i++) partyUnits.push(p);
  }
  const enemyUnits = [];
  for (const e of enemies) {
    const q = Math.max(1, Math.min(30, Number(e.qty || 1)));
    for (let i = 0; i < q; i++) enemyUnits.push(e);
  }

  if (partyUnits.length === 0 || enemyUnits.length === 0) {
    return {
      ready: false,
      partyCount: partyUnits.length,
      enemyCount: enemyUnits.length,
      totalXp: enemyUnits.reduce((a, e) => a + getXpForCr(e.cr), 0),
      encounterCr: xpToEffectiveCr(enemyUnits.reduce((a, e) => a + getXpForCr(e.cr), 0)),
      rating: "Add Party & Enemies to Simulate",
      ratingColor: "var(--aeris-text-muted)",
      warnings: []
    };
  }

  const partyCount = partyUnits.length;
  const enemyCount = enemyUnits.length;

  // 1. Official PF1e APL & Combined Encounter CR / XP
  const avgPartyLevel = partyUnits.reduce((a, p) => a + Number(p.level || p.cr || 1), 0) / partyCount;
  const sizeAplMod = partyCount <= 2 ? -1.5 : partyCount === 3 ? -1 : partyCount === 5 ? 0.5 : partyCount >= 6 ? 1 : 0;
  const optAplMod = optTier === "low" ? -1 : optTier === "optimized" ? 1 : optTier === "mythic" ? 2 : 0;
  const effectiveApl = Math.max(0.5, Number((avgPartyLevel + sizeAplMod + optAplMod).toFixed(1)));

  const totalXp = enemyUnits.reduce((a, e) => a + getXpForCr(e.cr), 0);
  const xpPerPlayer = Math.round(totalXp / partyCount);
  const encounterCr = xpToEffectiveCr(totalXp);
  const crDelta = Number((encounterCr - effectiveApl).toFixed(1));

  // 2. Action Economy
  const partyActions = Number(partyUnits.reduce((a, p) => a + Number(p.actionsPerRound || 1), 0).toFixed(1));
  const enemyActions = Number(enemyUnits.reduce((a, e) => a + Number(e.actionsPerRound || 1), 0).toFixed(1));
  const actionRatio = Number((enemyActions / Math.max(0.5, partyActions)).toFixed(2));

  // 3. Tactical Exchange Math
  const avgPartyAc = Math.round(partyUnits.reduce((a, p) => a + p.ac, 0) / partyCount);
  const avgEnemyAc = Math.round(enemyUnits.reduce((a, e) => a + e.ac, 0) / enemyCount);
  const totalPartyHp = partyUnits.reduce((a, p) => a + (useCurrentHp ? Math.max(1, p.hpCur) : p.hpMax), 0);
  const totalEnemyHp = enemyUnits.reduce((a, e) => a + (useCurrentHp ? Math.max(1, e.hpCur) : e.effectiveHp), 0);
  const minPartyHp = Math.min(...partyUnits.map(p => (useCurrentHp ? Math.max(1, p.hpCur) : p.hpMax)));
  const maxEnemyDc = Math.max(...enemyUnits.map(e => e.primaryDc || 10 * scale));
  const maxPartyDc = Math.max(...partyUnits.map(p => p.primaryDc || 10 * scale));

  // Per-enemy threat analysis
  const enemyBreakdown = enemies.map(e => {
    const qty = Math.max(1, Number(e.qty || 1));
    const hitVsParty = hitPct(e.bestAtk, avgPartyAc);
    const partyHitThis = Math.round(partyUnits.reduce((a, p) => a + hitPct(p.bestAtk, e.ac), 0) / partyCount);
    const effDprEach = Math.max(1, Math.round(e.estDpr * (hitVsParty / 65)));
    const totalGroupDpr = effDprEach * qty;
    const totalGroupXp = getXpForCr(e.cr) * qty;
    return {
      ...e,
      qty,
      hitVsParty,
      partyHitThis,
      effDprEach,
      totalGroupDpr,
      totalGroupXp,
      xpSharePct: totalXp > 0 ? Math.round((totalGroupXp / totalXp) * 100) : 0
    };
  });

  // Per-party member survival & offense analysis
  const partyBreakdown = party.map(p => {
    const qty = Math.max(1, Number(p.qty || 1));
    const hitVsEnemies = hitPct(p.bestAtk, avgEnemyAc);
    const enemiesHitThis = Math.round(enemyUnits.reduce((a, e) => a + hitPct(e.bestAtk, p.ac), 0) / enemyCount);
    const effDprEach = Math.max(1, Math.round(p.estDpr * (hitVsEnemies / 65)));
    const fortPass = savePassPct(p.fort, maxEnemyDc);
    const refPass = savePassPct(p.ref, maxEnemyDc);
    const willPass = savePassPct(p.will, maxEnemyDc);
    const hpUse = useCurrentHp ? Math.max(1, p.hpCur) : p.hpMax;
    const focusFirePct = Math.round((enemyBreakdown.reduce((a, e) => a + e.totalGroupDpr, 0) / Math.max(1, hpUse)) * 100);
    return {
      ...p,
      qty,
      hitVsEnemies,
      enemiesHitThis,
      effDprEach,
      totalGroupDpr: effDprEach * qty,
      fortPass,
      refPass,
      willPass,
      hpUse,
      focusFirePct
    };
  });

  const combinedPartyDpr = Math.max(1, partyBreakdown.reduce((a, p) => a + p.totalGroupDpr, 0));
  const combinedEnemyDpr = Math.max(1, enemyBreakdown.reduce((a, e) => a + e.totalGroupDpr, 0));

  // Lanchester-style attrition factor: as enemies die, their remaining DPR drops (~0.62 average over fight)
  const roundsPartyToClear = Number((totalEnemyHp / combinedPartyDpr).toFixed(1));
  const roundsEnemiesToWipe = Number((totalPartyHp / Math.max(1, combinedEnemyDpr * 0.72)).toFixed(1));

  // Estimate Party Win Probability combining CR Delta + Survival Tempo + Action Economy
  const tempoRatio = roundsEnemiesToWipe / Math.max(0.2, roundsPartyToClear);
  const rawWinScore = 66 + (Math.log2(Math.max(0.2, tempoRatio)) * 18) - (crDelta * 8.5) + ((partyActions - enemyActions) * 2.2);
  const partyWinPct = Math.max(5, Math.min(98, Math.round(rawWinScore)));

  // Difficulty Tier (blending official PF1e CR delta + tactical lethality check)
  let rating = "Standard / Balanced";
  let ratingColor = "var(--aeris-success)";
  let ratingSub = "Drains ~20–25% of party resources (HP, spells, consumables).";

  if (crDelta <= -3) {
    rating = "Trivial / Warmup";
    ratingColor = "#7ec8e3";
    ratingSub = "Speedbump encounter — minimal resource expenditure.";
  } else if (crDelta <= -1.2) {
    rating = "Easy Skirmish";
    ratingColor = "#7ee081";
    ratingSub = "Comfortable win; good for pacing or attrition chains.";
  } else if (crDelta <= 0.6) {
    rating = "Average / Balanced";
    ratingColor = "var(--aeris-success)";
    ratingSub = "Classic PF1e CR = APL fight (~20–25% party resources).";
  } else if (crDelta <= 1.6) {
    rating = "Challenging";
    ratingColor = "#f5c542";
    ratingSub = "Tactical threat (~30–40% resources); bad rolls can drop a PC.";
  } else if (crDelta <= 2.6) {
    rating = "Hard / Boss Fight";
    ratingColor = "#ff9933";
    ratingSub = "Major fight (~50%+ resources); high risk of PC knockouts.";
  } else if (crDelta <= 3.6) {
    rating = "Epic / Climactic";
    ratingColor = "#ff6644";
    ratingSub = "Story-arc climax! Requires buffs, terrain, or smart tactics.";
  } else {
    rating = "Deadly / TPK Risk";
    ratingColor = "var(--aeris-danger)";
    ratingSub = "Extreme lethality — party may wipe without retreat or major advantage!";
  }

  // Tactical GM Warnings & Tuning Advice
  const warnings = [];
  const partyAvgHit = Math.round(partyBreakdown.reduce((a, p) => a + p.hitVsEnemies, 0) / Math.max(1, partyBreakdown.length));
  const enemyAvgHit = Math.round(enemyBreakdown.reduce((a, e) => a + e.hitVsParty, 0) / Math.max(1, enemyBreakdown.length));
  const oneRoundKoPct = Math.round((combinedEnemyDpr / Math.max(1, minPartyHp)) * 100);

  if (enemyCount === 1 && partyCount >= 4 && enemyActions <= 1.2) {
    warnings.push({
      level: "warn",
      text: `Solo Boss Action Starvation (${enemyActions} vs ${partyActions} actions/rd): One monster vs ${partyCount} PCs often dies in ${roundsPartyToClear} rounds. Consider adding 2–3 CR ${Math.max(1, Math.floor(effectiveApl - 2))} minions or a Boss Action Upgrade!`
    });
  }
  if (actionRatio >= 2.0) {
    warnings.push({
      level: "danger",
      text: `Enemy Swarm Overload (${enemyActions} vs ${partyActions} actions/rd): Enemies outnumber party actions ${actionRatio}×! Focus-fire or AoE control will heavily swing this battle.`
    });
  }
  if (partyAvgHit < 35) {
    warnings.push({
      level: "danger",
      text: `Unhittable AC Wall: Party averages only ${partyAvgHit}% hit chance against Enemy AC ${avgEnemyAc}. Martials may feel frustrated unless Touch attacks or buffs are available.`
    });
  }
  if (enemyAvgHit >= 80) {
    warnings.push({
      level: "warn",
      text: `Auto-Hit Offense: Enemies hit Party Avg AC (${avgPartyAc}) ${enemyAvgHit}% of the time — frontline tanks will melt rapidly!`
    });
  }
  if (oneRoundKoPct >= 100) {
    warnings.push({
      level: "danger",
      text: `Focus-Fire KO Risk (${oneRoundKoPct}% of squishiest PC's HP in 1 round!): Combined enemy DPR (${combinedEnemyDpr}) can drop your lowest-HP PC (${minPartyHp} HP) in a single turn if they concentrate attacks.`
    });
  }
  if (roundsPartyToClear <= 1.5 && crDelta >= 0) {
    warnings.push({
      level: "warn",
      text: `Rocket-Tag Glass Cannons: Party can clear the entire enemy HP pool (${totalEnemyHp}) in ~${roundsPartyToClear} rounds — initiative roll will decide the fight!`
    });
  }
  if (warnings.length === 0) {
    warnings.push({
      level: "ok",
      text: `Clean Tactical Profile: Solid hit chances (Party ${partyAvgHit}% / Enemies ${enemyAvgHit}%), balanced ~${roundsPartyToClear}-round expected duration, and healthy action economy.`
    });
  }

  return {
    ready: true,
    isD200,
    scale,
    partyCount,
    enemyCount,
    avgPartyLevel: Number(avgPartyLevel.toFixed(1)),
    effectiveApl,
    encounterCr,
    crDelta,
    totalXp,
    xpPerPlayer,
    rating,
    ratingColor,
    ratingSub,
    partyActions,
    enemyActions,
    actionRatio,
    avgPartyAc,
    avgEnemyAc,
    totalPartyHp,
    totalEnemyHp,
    minPartyHp,
    maxEnemyDc,
    maxPartyDc,
    combinedPartyDpr,
    combinedEnemyDpr,
    partyAvgHit,
    enemyAvgHit,
    oneRoundKoPct,
    roundsPartyToClear,
    roundsEnemiesToWipe,
    partyWinPct,
    partyBreakdown,
    enemyBreakdown,
    warnings
  };
}

// ─── GM ENCOUNTER & FIGHT ESTIMATOR APPLICATIONV2 ───────────────────────────

export class EncounterEstimatorApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    let defaultD200 = true;
    try { defaultD200 = game.settings.get(MODULE_ID, "enable10xGranularity") !== false; } catch (e) {}

    this.isD200 = options.isD200 ?? defaultD200;
    this.partyMode = "actors"; // "actors" | "simulated"
    this.simPartySize = 4;
    this.simPartyLevel = 4;
    this.optTier = "standard"; // "low" | "standard" | "optimized" | "mythic"
    this.useCurrentHp = false;

    this.partyRoster = []; // [{ ...profile, qty }]
    this.enemyRoster = []; // [{ ...profile, qty }]

    this.actorSearch = "";
    this.compendiumSearch = "";
    this.compCrFilter = "all";
    this.stubCr = 4;
    this.stubRole = "brute";
    this.compendiumMonsters = [];
    this._compendiumsLoaded = false;

    this._seedInitialFromCanvasOrWorld();
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-encounter-estimator",
    window: {
      title: "⚔️ GM Encounter & Fight Difficulty Estimator",
      icon: "fas fa-balance-scale",
      resizable: true
    },
    position: {
      width: 1180,
      height: 840
    },
    classes: ["aeris-workshop-app", "aeris-monster-app"]
  };

  _seedInitialFromCanvasOrWorld() {
    // 1. If tokens are currently selected on the canvas, split Friendly -> Party and Hostile/Neutral -> Enemies!
    const controlled = canvas?.tokens?.controlled || [];
    if (controlled.length > 0) {
      const friendlies = controlled.filter(t => (t.document?.disposition ?? 0) > 0 && t.actor);
      const hostiles = controlled.filter(t => (t.document?.disposition ?? 0) <= 0 && t.actor);
      if (friendlies.length > 0) this._addTokensToRoster(friendlies, "party");
      if (hostiles.length > 0) this._addTokensToRoster(hostiles, "enemy");
    }

    // 2. If party side is still empty, auto-populate from World PCs (if any exist), else default to Simulated Party
    if (this.partyRoster.length === 0) {
      const worldPcs = (game.actors?.contents || []).filter(a => a.type === "character");
      if (worldPcs.length > 0) {
        for (const pc of worldPcs.slice(0, 6)) {
          this.partyRoster.push(extractCombatantProfile(pc, this.isD200));
        }
      } else {
        this.partyMode = "simulated";
      }
    }

    // 3. If enemy side is empty, auto-check if there are hostile tokens on the active scene!
    if (this.enemyRoster.length === 0 && canvas?.tokens?.placeables?.length) {
      const sceneHostiles = canvas.tokens.placeables.filter(t => (t.document?.disposition ?? 0) < 0 && t.actor);
      if (sceneHostiles.length > 0) {
        this._addTokensToRoster(sceneHostiles, "enemy");
      }
    }
  }

  _addTokensToRoster(tokens, side = "enemy") {
    const roster = side === "party" ? this.partyRoster : this.enemyRoster;
    for (const tok of tokens) {
      const actor = tok?.actor;
      if (!actor) continue;
      const existing = roster.find(r => r.actorId && r.actorId === actor.id);
      if (existing) {
        existing.qty = Math.min(30, (existing.qty || 1) + 1);
      } else {
        roster.push(extractCombatantProfile(actor, this.isD200));
      }
    }
  }

  _addActorToRoster(actor, side = "enemy", qtyAdd = 1) {
    if (!actor) return;
    const addCount = Math.max(1, Math.min(20, Number(qtyAdd || 1)));
    const roster = side === "party" ? this.partyRoster : this.enemyRoster;
    const matchKey = actor.uuid || actor.id;
    const existing = roster.find(r => (r.uuid && r.uuid === matchKey) || (r.actorId && actor.id && r.actorId === actor.id));
    if (existing) {
      existing.qty = Math.min(30, (existing.qty || 1) + addCount);
    } else {
      const prof = extractCombatantProfile(actor, this.isD200);
      prof.qty = addCount;
      roster.push(prof);
    }
  }

  _addQuickStubEnemy(cr, role, qtyAdd = 1) {
    const numCr = Math.max(0.25, Number(cr || 4));
    const addCount = Math.max(1, Math.min(20, Number(qtyAdd || 1)));
    const existing = this.enemyRoster.find(r => r.isStub && r.stubRole === role && Math.abs(Number(r.cr) - numCr) < 0.01);
    if (existing) {
      existing.qty = Math.min(30, (existing.qty || 1) + addCount);
    } else {
      this.enemyRoster.push(buildQuickStubEnemyProfile({ cr: numCr, role, isD200: this.isD200, qty: addCount }));
    }
  }

  async _ensureCompendiumMonstersLoaded() {
    if (this._compendiumsLoaded) return;
    const out = [];
    for (const pack of (game.packs || [])) {
      if (pack.documentName !== "Actor") continue;
      try {
        const idx = await pack.getIndex({ fields: ["img", "type", "system.details.cr"] });
        for (const entry of idx) {
          if (entry.type && entry.type !== "npc" && entry.type !== "character") continue;
          out.push({
            id: entry._id,
            pack: pack.collection,
            packLabel: pack.metadata?.label || pack.collection,
            name: entry.name || "Unnamed",
            img: entry.img || "icons/svg/mystery-man.svg",
            cr: Number(entry.system?.details?.cr?.base ?? entry.system?.details?.cr?.total ?? 1)
          });
        }
      } catch (e) {}
    }
    this.compendiumMonsters = out.sort((a, b) => a.name.localeCompare(b.name));
    this._compendiumsLoaded = true;
  }

  _refreshProfilesScale() {
    // Re-extract live world actors when toggling D200 <-> PF1e 1x
    const reextract = (list) => list.map(entry => {
      if (entry.isStub) {
        return buildQuickStubEnemyProfile({ cr: entry.cr, role: entry.stubRole || "brute", isD200: this.isD200, qty: entry.qty || 1 });
      }
      if (entry.actorId) {
        const a = game.actors.get(entry.actorId);
        if (a) return { ...extractCombatantProfile(a, this.isD200), qty: entry.qty || 1 };
      }
      return entry;
    });
    this.partyRoster = reextract(this.partyRoster);
    this.enemyRoster = reextract(this.enemyRoster);
  }

  async _prepareContext() {
    if (!game.user.isGM) return { forbidden: true };
    await this._ensureCompendiumMonstersLoaded();

    const activeParty = this.partyMode === "simulated"
      ? buildSimulatedPartyProfiles({
          partySize: this.simPartySize,
          avgLevel: this.simPartyLevel,
          optTier: this.optTier,
          isD200: this.isD200
        })
      : this.partyRoster;

    const evaluation = evaluateEncounter({
      party: activeParty,
      enemies: this.enemyRoster,
      isD200: this.isD200,
      optTier: this.optTier,
      useCurrentHp: this.useCurrentHp
    });

    const worldActors = (game.actors?.contents || [])
      .filter(a => a.type === "character" || a.type === "npc")
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      forbidden: false,
      isD200: this.isD200,
      partyMode: this.partyMode,
      simPartySize: this.simPartySize,
      simPartyLevel: this.simPartyLevel,
      optTier: this.optTier,
      useCurrentHp: this.useCurrentHp,
      activeParty,
      enemyRoster: this.enemyRoster,
      evaluation,
      worldActors,
      compendiumMonsters: this.compendiumMonsters,
      controlledCount: canvas?.tokens?.controlled?.length || 0
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";

    if (data.forbidden) {
      wrapper.innerHTML = `<div class="aeris-callout" style="border-left-color:var(--aeris-danger);">The Encounter &amp; Fight Difficulty Estimator is a GM-only tool.</div>`;
      return wrapper;
    }

    const { evaluation: ev, activeParty, enemyRoster, worldActors, compendiumMonsters, controlledCount } = data;
    const term = (this.actorSearch || "").trim().toLowerCase();
    const filteredWorld = term
      ? worldActors.filter(a => a.name.toLowerCase().includes(term))
      : worldActors;
    const compTerm = (this.compendiumSearch || "").trim().toLowerCase();
    const matchesCrFilter = (cr) => {
      const n = Number(cr || 0);
      if (this.compCrFilter === "low") return n <= 1;
      if (this.compCrFilter === "mid1") return n > 1 && n <= 4;
      if (this.compCrFilter === "mid2") return n > 4 && n <= 8;
      if (this.compCrFilter === "high") return n > 8 && n <= 14;
      if (this.compCrFilter === "epic") return n > 14;
      return true;
    };
    const filteredComp = compendiumMonsters
      .filter(m => matchesCrFilter(m.cr) && (!compTerm || m.name.toLowerCase().includes(compTerm) || m.packLabel.toLowerCase().includes(compTerm)))
      .slice(0, 60);

    wrapper.innerHTML = `
      <!-- TOP ACTION BAR -->
      <div class="aeris-card" style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; padding:8px 12px;">
        <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          <button type="button" id="ee-pull-sel-enemies" class="aeris-btn-primary" style="padding:5px 10px; font-size:0.82em;" title="Add all currently selected canvas tokens as Enemies">
            🎯 Selected Tokens → Enemies (${controlledCount})
          </button>
          <button type="button" id="ee-pull-sel-party" class="aeris-btn-mini" style="padding:5px 10px; font-size:0.82em; border-color:var(--aeris-success); color:var(--aeris-success);">
            🛡️ Selected Tokens → Party
          </button>
          <button type="button" id="ee-sync-scene" class="aeris-btn-mini" style="padding:5px 10px; font-size:0.82em; border-color:var(--aeris-accent); color:var(--aeris-accent-strong);">
            🗺️ Auto-Load Active Scene
          </button>
          <button type="button" id="ee-load-world-pcs" class="aeris-btn-mini" style="padding:5px 10px; font-size:0.82em;">
            👥 Load All World PCs
          </button>
        </div>
        <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap; font-size:0.82em;">
          <label style="display:flex; align-items:center; gap:4px; cursor:pointer;">
            <input type="checkbox" id="ee-d200-toggle" ${data.isD200 ? "checked" : ""}> <strong>D200 10x</strong>
          </label>
          <label style="display:flex; align-items:center; gap:4px; cursor:pointer;">
            <input type="checkbox" id="ee-cur-hp-toggle" ${data.useCurrentHp ? "checked" : ""}> Use Current HP
          </label>
          <select id="ee-opt-tier" style="font-size:0.9em; padding:3px 6px;">
            <option value="low" ${data.optTier === "low" ? "selected" : ""}>Party Power: Casual (-1 APL)</option>
            <option value="standard" ${data.optTier === "standard" ? "selected" : ""}>Party Power: Standard</option>
            <option value="optimized" ${data.optTier === "optimized" ? "selected" : ""}>Party Power: Optimized (+1 APL)</option>
            <option value="mythic" ${data.optTier === "mythic" ? "selected" : ""}>Party Power: Mythic (+2 APL)</option>
          </select>
          <button type="button" id="ee-whisper-btn" class="aeris-btn-mini" style="padding:5px 9px;" ${!ev.ready ? "disabled" : ""}>📢 GM Whisper</button>
        </div>
      </div>

      <!-- DIFFICULTY VERDICT BANNER -->
      <div class="aeris-card" style="display:grid; grid-template-columns: 1.5fr 1fr 1fr 1fr 1fr 1fr; gap:10px; align-items:center; border-left:4px solid ${ev.ratingColor}; background:#11141c;">
        <div>
          <div style="font-size:0.75em; text-transform:uppercase; color:var(--aeris-text-muted); letter-spacing:0.06em;">Encounter Difficulty Verdict</div>
          <div style="font-size:1.35em; font-weight:800; color:${ev.ratingColor};">${escHtml(ev.rating)}</div>
          <div style="font-size:0.78em; color:var(--aeris-text-muted);">${escHtml(ev.ratingSub || "Select a party and at least 1 enemy creature below.")}</div>
        </div>
        <div style="text-align:center;">
          <div class="aeris-field-label">Combined CR</div>
          <strong style="font-size:1.25em; color:var(--aeris-accent-strong);">${ev.encounterCr > 0 ? `CR ${formatCrLabel(ev.encounterCr)}` : "—"}</strong>
          <div style="font-size:0.75em; color:var(--aeris-text-muted);">${ev.ready ? `vs APL ${ev.effectiveApl} (${ev.crDelta >= 0 ? "+" : ""}${ev.crDelta})` : ""}</div>
        </div>
        <div style="text-align:center;">
          <div class="aeris-field-label">XP Budget</div>
          <strong style="font-size:1.15em;">${ev.totalXp.toLocaleString()} XP</strong>
          <div style="font-size:0.75em; color:var(--aeris-text-muted);">${ev.ready ? `${ev.xpPerPlayer.toLocaleString()} / PC` : ""}</div>
        </div>
        <div style="text-align:center;">
          <div class="aeris-field-label">Action Economy</div>
          <strong style="font-size:1.15em;">${ev.ready ? `${ev.partyActions} vs ${ev.enemyActions}` : "—"}</strong>
          <div style="font-size:0.75em; color:var(--aeris-text-muted);">Party vs Enemies</div>
        </div>
        <div style="text-align:center;">
          <div class="aeris-field-label">Expected Rounds</div>
          <strong style="font-size:1.15em;">${ev.ready ? `${ev.roundsPartyToClear} rds` : "—"}</strong>
          <div style="font-size:0.75em; color:var(--aeris-text-muted);">${ev.ready ? `Wipe in ~${ev.roundsEnemiesToWipe} rds` : ""}</div>
        </div>
        <div style="text-align:center;">
          <div class="aeris-field-label">Est. Party Win%</div>
          <strong style="font-size:1.3em; color:${!ev.ready ? "var(--aeris-text-muted)" : ev.partyWinPct >= 70 ? "var(--aeris-success)" : ev.partyWinPct >= 45 ? "#f5c542" : "var(--aeris-danger)"};">${ev.ready ? `${ev.partyWinPct}%` : "—"}</strong>
          <div style="font-size:0.75em; color:var(--aeris-text-muted);">${ev.ready ? `1-Rd KO: ${ev.oneRoundKoPct}%` : ""}</div>
        </div>
      </div>

      <!-- MAIN 3-COLUMN WORKSPACE -->
      <div class="aeris-columns" style="flex:1; min-height:0; gap:10px;">
        <!-- COLUMN 1: SIDE A (PARTY) -->
        <div class="aeris-col aeris-panel ee-drop-zone" data-side="party" style="flex:1; min-width:0; transition:border-color 0.15s, background 0.15s;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="color:var(--aeris-success);">🛡️ Side A: Party (${ev.partyCount})</strong>
            <div style="display:flex; gap:4px;">
              <button type="button" class="ee-party-mode aeris-btn-mini ${data.partyMode === "actors" ? "selected" : ""}" data-mode="actors" style="padding:3px 7px; font-size:0.76em; ${data.partyMode === "actors" ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong);" : ""}">Live Actors</button>
              <button type="button" class="ee-party-mode aeris-btn-mini ${data.partyMode === "simulated" ? "selected" : ""}" data-mode="simulated" style="padding:3px 7px; font-size:0.76em; ${data.partyMode === "simulated" ? "border-color:var(--aeris-accent); color:var(--aeris-accent-strong);" : ""}">Simulated</button>
              ${data.partyMode === "actors" && activeParty.length > 0 ? `<button type="button" id="ee-clear-party" class="aeris-btn-mini" style="padding:3px 7px; font-size:0.76em; color:var(--aeris-danger);">Clear</button>` : ""}
            </div>
          </div>

          <div class="ee-drop-banner" style="border:1px dashed rgba(46,204,113,0.45); border-radius:6px; padding:5px 8px; text-align:center; font-size:0.76em; color:var(--aeris-text-muted); background:rgba(46,204,113,0.06);">
            📥 Drag &amp; Drop PCs / Allies here from Sidebar or Compendiums
          </div>

          ${data.partyMode === "simulated" ? `
            <div class="aeris-card" style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
              <div><label class="aeris-field-label">Party Size</label><input type="number" id="ee-sim-size" value="${data.simPartySize}" min="1" max="10"></div>
              <div><label class="aeris-field-label">Average Level</label><input type="number" id="ee-sim-lvl" value="${data.simPartyLevel}" min="1" max="20"></div>
            </div>
          ` : ""}

          <div class="aeris-list" style="flex:1;">
            ${(ev.ready ? ev.partyBreakdown : activeParty).map((p, idx) => `
              <div class="aeris-list-row" style="justify-content:space-between; align-items:center; gap:6px;">
                <div style="display:flex; align-items:center; gap:7px; min-width:0; flex:1;">
                  <img src="${p.img}" width="28" height="28" style="border-radius:4px; object-fit:cover;" />
                  <div style="min-width:0;">
                    <div class="aeris-row-title" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(p.name)}</div>
                    <div class="aeris-row-sub">
                      L${p.level} · HP ${p.hpUse ?? p.hpMax} · AC ${p.ac} · Atk +${p.bestAtk} · DPR ${p.estDpr}
                    </div>
                    ${ev.ready ? `
                      <div style="font-size:0.74em; color:var(--aeris-text-muted);">
                        Hit: <strong style="color:var(--aeris-success);">${p.hitVsEnemies}%</strong> · Hit By Foes: <strong style="color:${p.enemiesHitThis >= 75 ? "var(--aeris-danger)" : "#f5c542"};">${p.enemiesHitThis}%</strong> · Saves F/R/W: ${p.fortPass}/${p.refPass}/${p.willPass}%
                      </div>
                    ` : ""}
                  </div>
                </div>
                ${data.partyMode === "actors" ? `
                  <div style="display:flex; align-items:center; gap:3px; flex-shrink:0;">
                    <button type="button" class="ee-qty-btn aeris-btn-mini" data-side="party" data-idx="${idx}" data-delta="-1">−</button>
                    <strong style="min-width:18px; text-align:center; font-size:0.85em;">${p.qty || 1}</strong>
                    <button type="button" class="ee-qty-btn aeris-btn-mini" data-side="party" data-idx="${idx}" data-delta="1">+</button>
                    <button type="button" class="ee-rem-btn aeris-btn-mini" data-side="party" data-idx="${idx}" style="color:var(--aeris-danger);">✕</button>
                  </div>
                ` : ""}
              </div>
            `).join("") || '<div class="aeris-empty-state">No party members selected. Click "Load All World PCs", select tokens, or switch to Simulated.</div>'}
          </div>
        </div>

        <!-- COLUMN 2: SIDE B (ENEMIES / MONSTER GROUP) -->
        <div class="aeris-col aeris-panel ee-drop-zone" data-side="enemy" style="flex:1.1; min-width:0; transition:border-color 0.15s, background 0.15s;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="color:var(--aeris-danger);">🐉 Side B: Enemy Group (${ev.enemyCount})</strong>
            ${enemyRoster.length > 0 ? `<button type="button" id="ee-clear-enemies" class="aeris-btn-mini" style="padding:3px 7px; font-size:0.76em; color:var(--aeris-danger);">Clear All</button>` : ""}
          </div>

          <div class="ee-drop-banner" style="border:1px dashed rgba(231,76,60,0.55); border-radius:6px; padding:6px 8px; text-align:center; font-size:0.78em; color:var(--aeris-text-muted); background:rgba(231,76,60,0.08);">
            📥 Drag &amp; Drop Monsters / NPCs here from Actors Sidebar or Bestiary Compendiums
          </div>

          <div class="aeris-list" style="flex:1;">
            ${(ev.ready ? ev.enemyBreakdown : enemyRoster).map((e, idx) => `
              <div class="aeris-list-row" style="justify-content:space-between; align-items:center; gap:6px;">
                <div style="display:flex; align-items:center; gap:7px; min-width:0; flex:1;">
                  <img src="${e.img}" width="28" height="28" style="border-radius:4px; object-fit:cover;" />
                  <div style="min-width:0;">
                    <div class="aeris-row-title" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                      ${(e.qty || 1) > 1 ? `<span style="color:var(--aeris-accent-strong);">${e.qty}×</span> ` : ""}${escHtml(e.name)}
                      <span class="aeris-price-badge" style="margin-left:4px; font-size:0.75em;">CR ${formatCrLabel(e.cr)}</span>
                    </div>
                    <div class="aeris-row-sub">
                      HP ${e.hpMax}${e.drVal ? ` (DR ${e.drVal})` : ""} · AC ${e.ac} · Atk +${e.bestAtk} · DPR ${e.estDpr} · DC ${e.primaryDc}
                    </div>
                    ${ev.ready ? `
                      <div style="font-size:0.74em; color:var(--aeris-text-muted);">
                        Hits Party: <strong style="color:${e.hitVsParty >= 75 ? "var(--aeris-danger)" : "#f5c542"};">${e.hitVsParty}%</strong> · Party Hits It: <strong style="color:var(--aeris-success);">${e.partyHitThis}%</strong> · XP Share: ${e.xpSharePct}%
                      </div>
                    ` : ""}
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:3px; flex-shrink:0;">
                  ${e.hasMonsterDraft && e.actorId ? `<button type="button" class="ee-edit-mc-btn aeris-btn-mini" data-aid="${e.actorId}" title="Edit in Monster Creator">🐉</button>` : ""}
                  <button type="button" class="ee-qty-btn aeris-btn-mini" data-side="enemy" data-idx="${idx}" data-delta="-1">−</button>
                  <strong style="min-width:18px; text-align:center; font-size:0.85em;">${e.qty || 1}</strong>
                  <button type="button" class="ee-qty-btn aeris-btn-mini" data-side="enemy" data-idx="${idx}" data-delta="1">+</button>
                  <button type="button" class="ee-rem-btn aeris-btn-mini" data-side="enemy" data-idx="${idx}" style="color:var(--aeris-danger);">✕</button>
                </div>
              </div>
            `).join("") || '<div class="aeris-empty-state">No enemies added yet. Pick creatures from the right column or select tokens on the canvas!</div>'}
          </div>

          <!-- TACTICAL WARNINGS & ANALYSIS -->
          ${ev.warnings?.length ? `
            <div style="display:flex; flex-direction:column; gap:5px; margin-top:4px;">
              ${ev.warnings.map(w => `
                <div class="aeris-callout" style="font-size:0.79em; padding:6px 8px; border-left-color:${w.level === "danger" ? "var(--aeris-danger)" : w.level === "warn" ? "#f5c542" : "var(--aeris-success)"};">
                  ${w.level === "danger" ? "🚨" : w.level === "warn" ? "⚠️" : "✅"} ${escHtml(w.text)}
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>

        <!-- COLUMN 3: CREATURE & ACTOR PICKER (QUICK STUBS + WORLD ACTORS + COMPENDIUM BESTIARIES) -->
        <div class="aeris-col aeris-panel" style="flex:1; min-width:0;">
          <div class="aeris-card" style="padding:7px 8px; margin-bottom:2px;">
            <div class="aeris-field-label" style="color:var(--aeris-accent-strong); margin-bottom:4px;">⚡ Quick Add Calibrated CR Stub Enemy</div>
            <div style="display:flex; gap:4px; align-items:center;">
              <select id="ee-stub-cr" style="width:76px; font-size:0.78em;">
                ${[0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20].map(c => `<option value="${c}" ${Math.abs(this.stubCr - c) < 0.01 ? "selected" : ""}>CR ${formatCrLabel(c)}</option>`).join("")}
              </select>
              <select id="ee-stub-role" style="flex:1; font-size:0.78em;">
                <option value="brute" ${this.stubRole === "brute" ? "selected" : ""}>Brute</option>
                <option value="skirmisher" ${this.stubRole === "skirmisher" ? "selected" : ""}>Skirmisher</option>
                <option value="caster" ${this.stubRole === "caster" ? "selected" : ""}>Spellcaster</option>
                <option value="boss" ${this.stubRole === "boss" ? "selected" : ""}>Elite Boss (2x Act)</option>
              </select>
              <button type="button" class="ee-add-stub-btn aeris-btn-mini" data-qty="1" style="padding:3px 7px; font-size:0.76em; color:var(--aeris-danger); font-weight:700;">+1</button>
              <button type="button" class="ee-add-stub-btn aeris-btn-mini" data-qty="3" style="padding:3px 7px; font-size:0.76em; color:var(--aeris-danger);">+3</button>
            </div>
          </div>

          <div class="aeris-field-label" style="color:var(--aeris-accent-strong);">➕ Add World Actors (${worldActors.length})</div>
          <input type="text" id="ee-actor-search" value="${escHtml(this.actorSearch)}" placeholder="🔍 Search world PCs & monsters..." style="font-size:0.82em;">
          <div class="aeris-list" style="max-height:175px;">
            ${filteredWorld.map(a => `
              <div class="aeris-list-row" style="justify-content:space-between; padding:4px 6px;">
                <div style="display:flex; align-items:center; gap:6px; min-width:0;">
                  <img src="${a.img || "icons/svg/mystery-man.svg"}" width="22" height="22" style="border-radius:3px;" />
                  <span style="font-size:0.8em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(a.name)}</span>
                </div>
                <div style="display:flex; gap:2px; flex-shrink:0;">
                  <button type="button" class="ee-add-world-btn aeris-btn-mini" data-aid="${a.id}" data-side="party" data-qty="1" style="padding:2px 5px; font-size:0.72em; color:var(--aeris-success);" title="Add to Party">+PC</button>
                  <button type="button" class="ee-add-world-btn aeris-btn-mini" data-aid="${a.id}" data-side="enemy" data-qty="1" style="padding:2px 5px; font-size:0.72em; color:var(--aeris-danger);" title="Add 1 Enemy">+1</button>
                  <button type="button" class="ee-add-world-btn aeris-btn-mini" data-aid="${a.id}" data-side="enemy" data-qty="2" style="padding:2px 5px; font-size:0.72em; color:var(--aeris-danger);" title="Add 2 Enemies">+2</button>
                  <button type="button" class="ee-add-world-btn aeris-btn-mini" data-aid="${a.id}" data-side="enemy" data-qty="4" style="padding:2px 5px; font-size:0.72em; color:var(--aeris-danger);" title="Add 4 Enemies">+4</button>
                </div>
              </div>
            `).join("") || '<div class="aeris-empty-state">No matching world actors.</div>'}
          </div>

          <div class="aeris-field-label" style="color:var(--aeris-accent-strong); margin-top:4px;">📚 Compendium Bestiaries (${compendiumMonsters.length})</div>
          <div style="display:flex; gap:4px;">
            <input type="text" id="ee-comp-search" value="${escHtml(this.compendiumSearch)}" placeholder="🔍 Search Bestiary..." style="flex:1; font-size:0.8em;">
            <select id="ee-comp-cr-filter" style="width:92px; font-size:0.76em;">
              <option value="all" ${this.compCrFilter === "all" ? "selected" : ""}>All CR</option>
              <option value="low" ${this.compCrFilter === "low" ? "selected" : ""}>CR ≤ 1</option>
              <option value="mid1" ${this.compCrFilter === "mid1" ? "selected" : ""}>CR 2–4</option>
              <option value="mid2" ${this.compCrFilter === "mid2" ? "selected" : ""}>CR 5–8</option>
              <option value="high" ${this.compCrFilter === "high" ? "selected" : ""}>CR 9–14</option>
              <option value="epic" ${this.compCrFilter === "epic" ? "selected" : ""}>CR 15+</option>
            </select>
          </div>
          <div class="aeris-list" style="flex:1;">
            ${filteredComp.map(m => `
              <div class="aeris-list-row" style="justify-content:space-between; padding:4px 6px;">
                <div style="display:flex; align-items:center; gap:6px; min-width:0;">
                  <img src="${m.img}" width="22" height="22" style="border-radius:3px;" loading="lazy" />
                  <div style="min-width:0;">
                    <div style="font-size:0.78em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(m.name)}</div>
                    <div style="font-size:0.68em; color:var(--aeris-text-muted);">CR ${formatCrLabel(m.cr)} · ${escHtml(m.packLabel)}</div>
                  </div>
                </div>
                <div style="display:flex; gap:2px; flex-shrink:0;">
                  <button type="button" class="ee-add-comp-btn aeris-btn-mini" data-pack="${escHtml(m.pack)}" data-id="${escHtml(m.id)}" data-qty="1" style="padding:2px 5px; font-size:0.72em; color:var(--aeris-danger);">+1</button>
                  <button type="button" class="ee-add-comp-btn aeris-btn-mini" data-pack="${escHtml(m.pack)}" data-id="${escHtml(m.id)}" data-qty="2" style="padding:2px 5px; font-size:0.72em; color:var(--aeris-danger);">+2</button>
                  <button type="button" class="ee-add-comp-btn aeris-btn-mini" data-pack="${escHtml(m.pack)}" data-id="${escHtml(m.id)}" data-qty="4" style="padding:2px 5px; font-size:0.72em; color:var(--aeris-danger);">+4</button>
                </div>
              </div>
            `).join("") || '<div class="aeris-empty-state">No compendium creatures found.</div>'}
          </div>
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

    // Top Canvas & World Quick Sync
    root.querySelector("#ee-pull-sel-enemies")?.addEventListener("click", () => {
      const toks = canvas?.tokens?.controlled || [];
      if (!toks.length) return ui.notifications.warn("Select one or more tokens on the canvas first!");
      this._addTokensToRoster(toks, "enemy");
      this.render();
    });
    root.querySelector("#ee-pull-sel-party")?.addEventListener("click", () => {
      const toks = canvas?.tokens?.controlled || [];
      if (!toks.length) return ui.notifications.warn("Select one or more tokens on the canvas first!");
      this.partyMode = "actors";
      this._addTokensToRoster(toks, "party");
      this.render();
    });
    root.querySelector("#ee-sync-scene")?.addEventListener("click", () => {
      const all = canvas?.tokens?.placeables || [];
      if (!all.length) return ui.notifications.warn("No tokens found on the active scene.");
      this.partyRoster = [];
      this.enemyRoster = [];
      this.partyMode = "actors";
      this._addTokensToRoster(all.filter(t => (t.document?.disposition ?? 0) > 0), "party");
      this._addTokensToRoster(all.filter(t => (t.document?.disposition ?? 0) < 0), "enemy");
      ui.notifications.info(`🗺️ Loaded ${this.partyRoster.length} friendly & ${this.enemyRoster.length} hostile groups from the active scene.`);
      this.render();
    });
    root.querySelector("#ee-load-world-pcs")?.addEventListener("click", () => {
      const pcs = (game.actors?.contents || []).filter(a => a.type === "character");
      if (!pcs.length) return ui.notifications.warn("No PC actors found in the World Actors directory.");
      this.partyMode = "actors";
      this.partyRoster = pcs.map(a => extractCombatantProfile(a, this.isD200));
      this.render();
    });

    // Global Toggles
    root.querySelector("#ee-d200-toggle")?.addEventListener("change", e => {
      this.isD200 = e.target.checked;
      this._refreshProfilesScale();
      this.render();
    });
    root.querySelector("#ee-cur-hp-toggle")?.addEventListener("change", e => {
      this.useCurrentHp = e.target.checked;
      this.render();
    });
    root.querySelector("#ee-opt-tier")?.addEventListener("change", e => {
      this.optTier = e.target.value;
      this.render();
    });

    // Party mode & sim inputs
    root.querySelectorAll(".ee-party-mode").forEach(btn => btn.addEventListener("click", () => {
      this.partyMode = btn.dataset.mode;
      this.render();
    }));
    root.querySelector("#ee-sim-size")?.addEventListener("change", e => {
      this.simPartySize = Math.max(1, Math.min(10, parseInt(e.target.value, 10) || 4));
      this.render();
    });
    root.querySelector("#ee-sim-lvl")?.addEventListener("change", e => {
      this.simPartyLevel = Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 4));
      this.render();
    });

    // Clear buttons
    root.querySelector("#ee-clear-party")?.addEventListener("click", () => {
      this.partyRoster = [];
      this.render();
    });
    root.querySelector("#ee-clear-enemies")?.addEventListener("click", () => {
      this.enemyRoster = [];
      this.render();
    });

    // Quantity & Remove buttons
    root.querySelectorAll(".ee-qty-btn").forEach(btn => btn.addEventListener("click", () => {
      const list = btn.dataset.side === "party" ? this.partyRoster : this.enemyRoster;
      const item = list[Number(btn.dataset.idx)];
      if (!item) return;
      const next = (item.qty || 1) + Number(btn.dataset.delta);
      if (next <= 0) list.splice(Number(btn.dataset.idx), 1);
      else item.qty = Math.min(30, next);
      this.render();
    }));
    root.querySelectorAll(".ee-rem-btn").forEach(btn => btn.addEventListener("click", () => {
      const list = btn.dataset.side === "party" ? this.partyRoster : this.enemyRoster;
      list.splice(Number(btn.dataset.idx), 1);
      this.render();
    }));
    root.querySelectorAll(".ee-edit-mc-btn").forEach(btn => btn.addEventListener("click", () => {
      const a = game.actors.get(btn.dataset.aid);
      if (a && game.aeris?.openMonsterCreator) {
        game.aeris.openMonsterCreator({ editActor: a });
      }
    }));

    // Native Drag & Drop for Side A (Party) & Side B (Enemies)
    root.querySelectorAll(".ee-drop-zone").forEach(zone => {
      const side = zone.dataset.side || "enemy";
      zone.addEventListener("dragover", (ev) => {
        ev.preventDefault();
        zone.style.outline = side === "party" ? "2px dashed #2ecc71" : "2px dashed #e74c3c";
        zone.style.background = side === "party" ? "rgba(46,204,113,0.08)" : "rgba(231,76,60,0.08)";
      });
      zone.addEventListener("dragleave", () => {
        zone.style.outline = "";
        zone.style.background = "";
      });
      zone.addEventListener("drop", async (ev) => {
        ev.preventDefault();
        zone.style.outline = "";
        zone.style.background = "";
        let data = null;
        try {
          const TE = foundry.applications?.ux?.TextEditor?.implementation || globalThis.TextEditor;
          if (typeof TE?.getDragEventData === "function") data = TE.getDragEventData(ev);
        } catch (e) {}
        if (!data) {
          try { data = JSON.parse(ev.dataTransfer?.getData("text/plain") || "{}"); } catch (e) {}
        }
        if (!data) return;

        let doc = null;
        if (data.uuid && typeof fromUuid === "function") {
          try { doc = await fromUuid(data.uuid); } catch (e) {}
        }
        if (!doc && data.id && data.type === "Actor") {
          doc = game.actors?.get(data.id) || null;
        }
        if (doc?.documentName === "Token" && doc.actor) doc = doc.actor;
        if (!doc || doc.documentName !== "Actor") {
          return ui.notifications.warn("Drop an Actor or Compendium Monster onto Party or Enemy Group.");
        }
        if (side === "party") this.partyMode = "actors";
        this._addActorToRoster(doc, side, 1);
        ui.notifications.info(`📥 Added "${doc.name}" to ${side === "party" ? "Party" : "Enemy Group"}!`);
        this.render();
      });
    });

    // Quick Stub Enemy Builder
    root.querySelector("#ee-stub-cr")?.addEventListener("change", e => { this.stubCr = Number(e.target.value) || 4; });
    root.querySelector("#ee-stub-role")?.addEventListener("change", e => { this.stubRole = e.target.value || "brute"; });
    root.querySelectorAll(".ee-add-stub-btn").forEach(btn => btn.addEventListener("click", () => {
      const qty = parseInt(btn.dataset.qty, 10) || 1;
      this._addQuickStubEnemy(this.stubCr, this.stubRole, qty);
      this.render();
    }));

    // Search, CR Filter & Multi-Add World / Compendium Actors
    root.querySelector("#ee-actor-search")?.addEventListener("input", e => {
      this.actorSearch = e.target.value;
      this.render();
    });
    root.querySelector("#ee-comp-search")?.addEventListener("input", e => {
      this.compendiumSearch = e.target.value;
      this.render();
    });
    root.querySelector("#ee-comp-cr-filter")?.addEventListener("change", e => {
      this.compCrFilter = e.target.value;
      this.render();
    });
    root.querySelectorAll(".ee-add-world-btn").forEach(btn => btn.addEventListener("click", () => {
      const actor = game.actors.get(btn.dataset.aid);
      if (!actor) return;
      const qty = parseInt(btn.dataset.qty, 10) || 1;
      if (btn.dataset.side === "party") this.partyMode = "actors";
      this._addActorToRoster(actor, btn.dataset.side, qty);
      this.render();
    }));
    root.querySelectorAll(".ee-add-comp-btn").forEach(btn => btn.addEventListener("click", async () => {
      const pack = game.packs.get(btn.dataset.pack);
      const doc = pack ? await pack.getDocument(btn.dataset.id) : null;
      if (!doc) return ui.notifications.warn("Could not load creature from compendium.");
      const qty = parseInt(btn.dataset.qty, 10) || 1;
      this._addActorToRoster(doc, "enemy", qty);
      this.render();
    }));

    // GM Whisper Export
    root.querySelector("#ee-whisper-btn")?.addEventListener("click", async () => {
      const activeParty = this.partyMode === "simulated"
        ? buildSimulatedPartyProfiles({ partySize: this.simPartySize, avgLevel: this.simPartyLevel, optTier: this.optTier, isD200: this.isD200 })
        : this.partyRoster;
      const ev = evaluateEncounter({ party: activeParty, enemies: this.enemyRoster, isD200: this.isD200, optTier: this.optTier, useCurrentHp: this.useCurrentHp });
      if (!ev.ready) return;

      const gmIds = game.users.filter(u => u.isGM).map(u => u.id);
      const content = `
        <div class="pf1 chat-card" style="padding:8px; border-left:4px solid ${ev.ratingColor};">
          <h3 style="margin:0 0 4px 0;">⚔️ Encounter Difficulty: <span style="color:${ev.ratingColor};">${escHtml(ev.rating)}</span></h3>
          <div><strong>Combined CR:</strong> CR ${formatCrLabel(ev.encounterCr)} vs APL ${ev.effectiveApl} (${ev.crDelta >= 0 ? "+" : ""}${ev.crDelta}) · <strong>XP:</strong> ${ev.totalXp.toLocaleString()} (${ev.xpPerPlayer.toLocaleString()}/PC)</div>
          <div><strong>Party (${ev.partyCount}):</strong> ${ev.partyBreakdown.map(p => `${p.qty > 1 ? `${p.qty}× ` : ""}${escHtml(p.name)}`).join(", ")}</div>
          <div><strong>Enemies (${ev.enemyCount}):</strong> ${ev.enemyBreakdown.map(e => `${e.qty > 1 ? `${e.qty}× ` : ""}${escHtml(e.name)} (CR ${formatCrLabel(e.cr)})`).join(", ")}</div>
          <div><strong>Forecast:</strong> Party Win ~${ev.partyWinPct}% · Clear in ~${ev.roundsPartyToClear} rds · Action Economy ${ev.partyActions} vs ${ev.enemyActions}</div>
        </div>
      `;
      await ChatMessage.create({ user: game.user.id, whisper: gmIds, content });
      ui.notifications.info("📢 Posted Encounter Difficulty summary to GM Whisper.");
    });
  }
}

export function openEncounterEstimator(options = {}) {
  if (!game.user.isGM) return ui.notifications.warn("The Encounter & Fight Difficulty Estimator is a GM-only tool.");
  new EncounterEstimatorApp(options).render({ force: true });
}
