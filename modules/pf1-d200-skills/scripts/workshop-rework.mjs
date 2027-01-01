/**
 * @file modules/pf1-d200-skills/scripts/workshop-rework.mjs
 * Universal Item Rework / Reforge Engine for D200 Skills.
 *
 * Works across EVERY crafting trade (Weapons, Armor, Bows, Firearms, Leather/Tailor,
 * Wondrous, Wands/Staves, Alchemy/Potions, Calligraphy/Scrolls, Venomcraft/Poisons):
 * - Targets an existing item's `varianceProfile` facets (or builds baseline facets for stock items)
 * - Enforces GM per-trade `reworkMinFacetsByTrade` (mandatory coupled facet risk — e.g.,
 *   cannot cherry-pick Crit without exposing another facet at higher DC!)
 * - Supports `player_picks` OR `random_coupled` extra facet selection
 * - Escalating, mid/high-level appropriate DCs (`baseDc + reworkBaseDcBonus + enh*20 + prior*35 + extraFacets*25`)
 * - Enforces hard `reworkMaxPerItem` cap, Backing Trade + Spellcraft Gate, GP/material cost, and real failure risk.
 */

import {
  getItemPrice,
  formatGp,
  buildVarianceProfile,
  getVarianceVisualMeta
} from "./core-bridge.mjs";

function tierToPercentile(tier, maxTier = 4) {
  const cap = Math.max(1, Number(maxTier || 4));
  const clamped = Math.max(-cap, Math.min(cap, Number(tier || 0)));
  return Math.max(1, Math.min(100, Math.round(50 + ((clamped / cap) * 50))));
}

function safeBuildProfile({ source, overallTier, facets }) {
  const coreProf = buildVarianceProfile({ source, overallTier, facets });
  if (coreProf) return coreProf;
  const overallPct = facets.length
    ? Math.round(facets.reduce((a, f) => a + Number(f.pct ?? 50), 0) / facets.length)
    : tierToPercentile(overallTier, 4);
  return {
    source,
    overallTier,
    overallPct,
    qualityLabel: overallPct >= 85 ? "Masterwork+" : overallPct >= 60 ? "Superior" : overallPct >= 40 ? "Standard" : "Flawed",
    facets
  };
}
import { getWorkshopGmConfig } from "./artisan-tools-registry.mjs";
import {
  evaluateMagicCraftEligibility,
  deductActorGoldGp,
  getActorTotalGoldGp
} from "./workshop-rules.mjs";

const MODULE_ID = "pf1-altsheet-reworked";

export const REWORK_TRADE_META = {
  weapon:      { verb: "Reforge",       label: "Weaponsmithing",       fragile: false },
  armor:       { verb: "Re-Temper",     label: "Armorsmithing",        fragile: false },
  bow:         { verb: "Re-Tiller",     label: "Bowyer / Fletcher",    fragile: false },
  firearm:     { verb: "Re-Bore",       label: "Gunsmithing",          fragile: false },
  leather:     { verb: "Re-Fit",        label: "Leatherworking",       fragile: false },
  clothing:    { verb: "Re-Weave",      label: "Tailoring",            fragile: false },
  jewelry:     { verb: "Re-Set",        label: "Jewelry",              fragile: false },
  wondrous:    { verb: "Re-Attune",     label: "Wondrous Artifice",    fragile: false },
  carpentry:   { verb: "Re-Core",       label: "Woodcraft / Wands",    fragile: false },
  alchemy:     { verb: "Re-Distill",    label: "Alchemy / Potions",    fragile: true  },
  calligraphy: { verb: "Re-Illuminate", label: "Calligraphy / Scrolls",fragile: true  },
  poison:      { verb: "Refine Toxin",  label: "Venomcraft",           fragile: true  }
};

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Classifies which trade key governs reworking `item`.
 */
export function detectReworkTradeForItem(item) {
  if (!item) return "weapon";
  const type = String(item.type || "").toLowerCase();
  const sub = String(item.system?.subType || item.system?.equipmentSubtype || "").toLowerCase();
  const slot = String(item.system?.slot || "").toLowerCase();
  const name = String(item.name || "").toLowerCase();

  if (type === "consumable") {
    if (sub === "potion" || /\bpotion\b|\belixir\b|\balchem|\bacid\b|\bfire\b|\bantitoxin\b/.test(name)) return "alchemy";
    if (sub === "scroll" || /\bscroll\b/.test(name)) return "calligraphy";
    if (sub === "wand" || sub === "staff" || /\bwand\b|\bstaff\b/.test(name)) return "carpentry";
    if (sub === "poison" || /\bpoison\b|\bvenom\b|\btoxin\b/.test(name)) return "poison";
    return "alchemy";
  }
  if (type === "weapon") {
    if (/\bbow\b|\bcrossbow\b|\bsling\b/.test(name) || sub === "bow") return "bow";
    if (/\bfirearm\b|\bpistol\b|\bmusket\b|\bpepperbox\b|\brifle\b|\bblunderbuss\b/.test(name)) return "firearm";
    return "weapon";
  }
  if (type === "armor" || type === "shield" || sub === "armor" || sub === "shield") {
    if (/\bleather\b|\bhide\b|\bstudded\b|\bpadded\b/.test(name)) return "leather";
    return "armor";
  }
  if (slot === "ring" || slot === "neck" || slot === "headband" || /\bring\b|\bamulet\b|\bnecklace\b|\bcirclet\b|\btiara\b/.test(name)) return "jewelry";
  if (slot === "shoulders" || slot === "body" || slot === "chest" || /\bcloak\b|\brobe\b|\bvest\b|\bshirt\b/.test(name)) return "clothing";
  if (slot === "feet" || slot === "hands" || slot === "belt" || /\bboot\b|\bglove\b|\bbelt\b|\bbracer\b/.test(name)) return "leather";
  if (sub === "wondrous" || Boolean(item.system?.aura?.school)) return "wondrous";
  return "weapon";
}

/**
 * Extracts all reworkable facets for an item (prefers its existing `varianceProfile.facets`,
 * or synthesizes realistic baseline facets for standard/stock items so any crafted/looted item works).
 */
export function getReworkableFacets(item) {
  if (!item) return [];
  const vp = item.flags?.[MODULE_ID]?.varianceProfile;
  if (vp && Array.isArray(vp.facets) && vp.facets.length > 0) {
    return vp.facets.map((f, idx) => ({
      key: f.key || `facet_${idx}`,
      label: f.label || `Facet ${idx + 1}`,
      value: String(f.value ?? ""),
      range: String(f.range ?? ""),
      tier: Number(f.tier ?? 0),
      pct: Number(f.pct ?? 50)
    }));
  }

  // Synthesize baseline facets if the item has no varianceProfile yet
  const trade = detectReworkTradeForItem(item);
  const facets = [];
  if (trade === "weapon" || trade === "bow" || trade === "firearm") {
    facets.push({ key: "damage", label: "Damage / Edge", value: "Base", range: "-20%..+25%", tier: 0, pct: 50 });
    facets.push({ key: "crit", label: "Crit / Precision", value: "Base", range: "-10..+20", tier: 0, pct: 50 });
    facets.push({ key: "durability", label: "Durability / HP", value: `${item.system?.hp?.max ?? 50} HP`, range: "-25%..+30%", tier: 0, pct: 50 });
    if (Number(item.system?.enh || 0) > 0) {
      facets.push({ key: "enhancement", label: "Enhancement", value: `+${item.system.enh}`, range: "-20%..+25%", tier: 0, pct: 50 });
    }
  } else if (trade === "armor" || trade === "leather" || trade === "clothing") {
    facets.push({ key: "ac", label: "Armor / Fit", value: `+${item.system?.armor?.value ?? 0}`, range: "-10..+20", tier: 0, pct: 50 });
    facets.push({ key: "durability", label: "Durability / Hardness", value: `${item.system?.hp?.max ?? 50} HP`, range: "-25%..+30%", tier: 0, pct: 50 });
    if (Number(item.system?.armor?.enh || item.system?.enh || 0) > 0) {
      facets.push({ key: "enhancement", label: "Enhancement", value: `+${item.system?.armor?.enh || item.system?.enh}`, range: "-20%..+25%", tier: 0, pct: 50 });
    }
  } else if (trade === "carpentry") {
    facets.push({ key: "cl", label: "Core Resonance (CL)", value: `CL ${item.system?.cl || 1}`, range: "-1..+2 CL", tier: 0, pct: 50 });
    facets.push({ key: "dc", label: "Focus Alignment (DC)", value: "Base DC", range: "-10..+20", tier: 0, pct: 50 });
    facets.push({ key: "charges", label: "Charge Capacity", value: `${item.system?.uses?.max ?? 50}`, range: "-5..+5", tier: 0, pct: 50 });
  } else if (trade === "alchemy" || trade === "poison") {
    facets.push({ key: "potency", label: "Potency / Effect", value: "Base", range: "-20%..+30%", tier: 0, pct: 50 });
    facets.push({ key: "dc", label: "Save DC / Stability", value: "Base DC", range: "-10..+20", tier: 0, pct: 50 });
  } else if (trade === "calligraphy") {
    facets.push({ key: "cl", label: "Inscribed CL", value: `CL ${item.system?.cl || 1}`, range: "-1..+2 CL", tier: 0, pct: 50 });
    facets.push({ key: "dc", label: "Rune Save DC", value: "Base DC", range: "-10..+20", tier: 0, pct: 50 });
  } else {
    facets.push({ key: "effect", label: "Primary Enchantment", value: "Base", range: "-20%..+25%", tier: 0, pct: 50 });
    facets.push({ key: "durability", label: "Structural Focus", value: `${item.system?.hp?.max ?? 50} HP`, range: "-25%..+30%", tier: 0, pct: 50 });
  }
  return facets;
}

/**
 * Resolves the GM-mandated minimum number of facets that MUST be exposed/rerolled together
 * for `tradeKey` (capped to the item's actual available facet count).
 */
export function getRequiredReworkFacetCount(tradeKey, availableFacetCount, gmConfig = null) {
  const cfg = gmConfig || getWorkshopGmConfig();
  const map = cfg.reworkMinFacetsByTrade || {};
  const rawMin = Math.max(1, Math.round(Number(map[tradeKey] ?? 1)));
  return Math.max(1, Math.min(Math.max(1, availableFacetCount), rawMin));
}

/**
 * Computes the complete Rework plan: DC (with escalation + coupled facet penalty),
 * GP cost, required facet count, cap check, and magic eligibility check.
 */
export function evaluateItemReworkPlan(actor, item, {
  selectedFacetKeys = [],
  disciplines = [],
  is10x = true,
  gmConfig = null
} = {}) {
  const cfg = gmConfig || getWorkshopGmConfig();
  const tradeKey = detectReworkTradeForItem(item);
  const tradeMeta = REWORK_TRADE_META[tradeKey] || REWORK_TRADE_META.weapon;
  const facets = getReworkableFacets(item);
  const reworkCount = Math.max(0, Math.round(Number(item?.flags?.[MODULE_ID]?.reworkCount || 0)));
  const maxReworks = Math.max(1, Math.min(5, Math.round(Number(cfg.reworkMaxPerItem ?? 2))));
  const requiredFacets = getRequiredReworkFacetCount(tradeKey, facets.length, cfg);
  const extraFacetMode = cfg.reworkExtraFacetMode || "player_picks";

  const enhRaw = Number(item?.system?.enh ?? item?.system?.armor?.enh ?? 0);
  const enhTier = enhRaw >= 10 ? Math.floor(enhRaw / 10) : enhRaw;
  const cl = Math.max(0, Number(item?.system?.cl || 0));
  const isMagic = enhTier > 0 || cl > 0 || Boolean(item?.system?.aura?.school) || ["alchemy", "calligraphy", "carpentry", "wondrous"].includes(tradeKey);
  const priceGp = Math.max(10, Number(getItemPrice(item) || item?.system?.price?.base || 50));
  const costPct = Math.max(10, Math.min(75, Number(cfg.reworkCostPct ?? 30)));
  const costGp = Math.max(5, Math.round(priceGp * (costPct / 100)));

  // Calibrated mid/high-level appropriate DC curve!
  const scale = is10x ? 1 : 0.1;
  const itemBaseDc10x = isMagic
    ? Math.round(Number(cfg.magicBaseDc ?? 220) + (Math.max(enhTier, Math.ceil(cl / 3)) * 20))
    : Math.round(Number(cfg.martialMundaneDc ?? 150) + (item?.system?.masterwork ? 30 : 0));
  const baseBonus10x = Math.max(0, Number(cfg.reworkBaseDcBonus ?? 60));
  const escalation10x = reworkCount * Math.max(0, Number(cfg.reworkDcEscalation ?? 35));
  const exposedCount = Math.max(requiredFacets, selectedFacetKeys.length || requiredFacets);
  const extraFacetDc10x = Math.max(0, exposedCount - 1) * Math.max(0, Number(cfg.reworkExtraFacetDcStep ?? 25));
  const dc = Math.max(10, Math.round((itemBaseDc10x + baseBonus10x + escalation10x + extraFacetDc10x) * scale));

  // Validate Backing Trade & Spellcraft Gate for magical reworks
  const isArmorOrShieldItem = item?.type === "armor" || item?.type === "shield" || item?.system?.armor !== undefined;
  const magicMode = tradeKey === "alchemy" ? "potions"
    : tradeKey === "calligraphy" ? "scrolls"
    : tradeKey === "carpentry" ? "wands"
    : (isArmorOrShieldItem || tradeKey === "weapon" || tradeKey === "armor" || tradeKey === "bow" || tradeKey === "firearm") ? "magic"
    : "wondrous";

  const magicCheck = isMagic
    ? evaluateMagicCraftEligibility(actor, {
        disciplines,
        mode: magicMode,
        item,
        isArmor: ["armor", "leather", "clothing"].includes(tradeKey),
        targetEnh: Math.max(1, enhTier),
        cl: Math.max(1, cl),
        is10x,
        gmConfig: cfg
      })
    : { allowed: true, reasons: [] };

  const actorGold = getActorTotalGoldGp(actor);
  const reasons = [];
  if (cfg.enableRework === false) reasons.push("Item Rework is currently disabled by the GM.");
  if (reworkCount >= maxReworks) reasons.push(`Item reached its maximum Rework cap (${reworkCount}/${maxReworks}).`);
  if (actorGold < costGp) reasons.push(`Requires ${formatGp(costGp)} (you have ${formatGp(actorGold)}).`);
  if (!magicCheck.allowed) reasons.push(...magicCheck.reasons);
  if (extraFacetMode === "player_picks" && selectedFacetKeys.length < requiredFacets) {
    reasons.push(`GM requires exposing at least ${requiredFacets} facet${requiredFacets === 1 ? "" : "s"} simultaneously for ${tradeMeta.label}.`);
  } else if (extraFacetMode === "random_coupled" && selectedFacetKeys.length < 1) {
    reasons.push("Select your primary target facet to rework.");
  }

  return {
    allowed: reasons.length === 0,
    reasons,
    tradeKey,
    tradeMeta,
    facets,
    reworkCount,
    maxReworks,
    requiredFacets,
    extraFacetMode,
    exposedCount,
    isMagic,
    enhTier,
    cl,
    priceGp,
    costGp,
    costPct,
    dc,
    shiftHours: isMagic ? 8 : 4
  };
}

/**
 * Resolves the exact list of facet keys that will be re-rolled (supporting both `player_picks`
 * and `random_coupled` mandatory coupling!).
 */
export function resolveCoupledReworkFacets(allFacets, selectedKeys = [], requiredCount = 1, mode = "player_picks", rng = Math.random) {
  const validKeys = allFacets.map(f => f.key);
  const picked = [];
  for (const k of selectedKeys) {
    if (validKeys.includes(k) && !picked.includes(k)) picked.push(k);
  }
  const needed = Math.max(1, Math.min(validKeys.length, requiredCount));
  const coupledRandomKeys = [];

  if (picked.length < needed) {
    const remaining = validKeys.filter(k => !picked.includes(k));
    while (picked.length < needed && remaining.length > 0) {
      const idx = Math.floor(rng() * remaining.length);
      const chosen = remaining.splice(idx, 1)[0];
      picked.push(chosen);
      coupledRandomKeys.push(chosen);
    }
  }
  return { targetKeys: picked, coupledRandomKeys };
}

/**
 * Executes an Item Rework / Reforge attempt:
 * - Deducts rework GP cost
 * - Rolls 1d200 + skillMod (or 1d20 in 1x) vs calibrated hard Rework DC
 * - On Success: re-rolls each exposed facet independently (keeping all non-exposed facets locked!)
 * - On Mild Fail: increments reworkCount + inflicts 15% structural HP damage (or burns 1 wand charge)
 * - On Severe Fail (>= 40 below DC) or Fumble (1-10): degrades exposed facet(s) -1 tier + 30% HP damage
 *   (fragile consumables like potions/scrolls/poisons are ruined on a fumble!).
 */
export async function executeItemRework(actor, item, {
  selectedFacetKeys = [],
  skillMod = 0,
  skillLabel = "Craft",
  disciplines = [],
  is10x = true,
  gmConfig = null,
  rollFn = null,
  rng = Math.random,
  postChat = true
} = {}) {
  const cfg = gmConfig || getWorkshopGmConfig();
  const plan = evaluateItemReworkPlan(actor, item, { selectedFacetKeys, disciplines, is10x, gmConfig: cfg });
  if (!plan.allowed) {
    return { ok: false, reasons: plan.reasons, plan };
  }

  // Deduct GP cost cleanly
  await deductActorGoldGp(actor, plan.costGp);

  const { targetKeys, coupledRandomKeys } = resolveCoupledReworkFacets(
    plan.facets,
    selectedFacetKeys,
    plan.requiredFacets,
    plan.extraFacetMode,
    rng
  );

  const dieFormula = is10x ? "1d200" : "1d20";
  let dieRes = 0;
  if (typeof rollFn === "function") {
    dieRes = Math.round(Number(await rollFn(dieFormula)));
  } else {
    const r = await new Roll(dieFormula).evaluate();
    dieRes = Math.round(r.total);
  }
  const total = dieRes + Math.round(Number(skillMod || 0));
  const mos = total - plan.dc;
  const isFumble = is10x ? dieRes <= 10 : dieRes === 1;
  const isEureka = is10x ? dieRes >= 191 : dieRes === 20;
  const severeFailThreshold = is10x ? -40 : -4;

  let outcome = "mild_fail";
  if (isEureka || (mos >= 0 && !isFumble)) outcome = isEureka ? "eureka" : "success";
  else if (isFumble || mos <= severeFailThreshold) outcome = "severe_fail";

  const nextReworkCount = plan.reworkCount + 1;
  const facetChanges = [];
  const nextFacets = plan.facets.map(f => ({ ...f }));
  let itemDestroyed = false;
  let hpDamageApplied = 0;

  if (outcome === "success" || outcome === "eureka") {
    const successStep = is10x ? Math.max(20, Number(cfg.successStepMos ?? 50)) : 5;
    for (const f of nextFacets) {
      if (!targetKeys.includes(f.key)) continue;
      // Independent sub-roll for each exposed facet so coupled facets carry genuine risk!
      const subDie = typeof rollFn === "function"
        ? Math.round(Number(await rollFn(`${dieFormula}:facet:${f.key}`)))
        : (Math.floor(rng() * (is10x ? 200 : 20)) + 1);
      const subTotal = subDie + Math.round(Number(skillMod || 0));
      const subMos = subTotal - plan.dc;
      let nextTier = subMos >= 0
        ? Math.min(4, Math.max(1, Math.ceil((subMos + 1) / successStep)))
        : Math.max(-4, -Math.ceil(Math.abs(subMos) / (is10x ? 40 : 4)));
      if (outcome === "eureka") nextTier = Math.min(4, Math.max(2, nextTier + 1));
      const oldPct = f.pct;
      const newPct = tierToPercentile(nextTier, 4);
      f.tier = nextTier;
      f.pct = newPct;
      f.value = nextTier > 0 ? `Tier +${nextTier}` : `Tier ${nextTier}`;
      facetChanges.push({
        key: f.key,
        label: f.label,
        coupled: coupledRandomKeys.includes(f.key),
        oldPct,
        newPct,
        tier: nextTier
      });
    }
  } else {
    // Failure consequences: structural damage or consumable ruin
    const curHp = Number(item.system?.hp?.value ?? item.system?.hp?.max ?? 50);
    const maxHp = Math.max(1, Number(item.system?.hp?.max ?? curHp ?? 50));
    const dmgPct = outcome === "severe_fail" ? 0.30 : 0.15;
    hpDamageApplied = Math.max(1, Math.round(maxHp * dmgPct));

    if (outcome === "severe_fail") {
      if (plan.tradeMeta.fragile && isFumble) {
        itemDestroyed = true;
      } else {
        for (const f of nextFacets) {
          if (!targetKeys.includes(f.key)) continue;
          const oldPct = f.pct;
          const nextTier = Math.max(-4, Number(f.tier || 0) - 1);
          const newPct = tierToPercentile(nextTier, 4);
          f.tier = nextTier;
          f.pct = newPct;
          facetChanges.push({
            key: f.key,
            label: f.label,
            coupled: coupledRandomKeys.includes(f.key),
            oldPct,
            newPct,
            tier: nextTier,
            degraded: true
          });
        }
      }
    }
  }

  // Persist updated profile, reworkCount, and any structural HP damage onto the item
  const nextProfile = safeBuildProfile({
    source: `${plan.tradeMeta.verb}d (${nextReworkCount}/${plan.maxReworks})`,
    overallTier: Math.round(nextFacets.reduce((a, f) => a + Number(f.tier || 0), 0) / Math.max(1, nextFacets.length)),
    facets: nextFacets
  });

  if (itemDestroyed) {
    const qty = Number(item.system?.quantity ?? 1);
    if (qty <= 1 && typeof item.delete === "function") await item.delete();
    else if (typeof item.update === "function") await item.update({ "system.quantity": qty - 1 });
  } else if (typeof item.update === "function") {
    const upd = {
      [`flags.${MODULE_ID}.varianceProfile`]: nextProfile,
      [`flags.${MODULE_ID}.reworkCount`]: nextReworkCount
    };
    if (hpDamageApplied > 0 && item.system?.hp) {
      const curHp = Number(item.system.hp.value ?? item.system.hp.max ?? 10);
      upd["system.hp.value"] = Math.max(1, curHp - hpDamageApplied);
    }
    await item.update(upd);
  }

  if (postChat && typeof ChatMessage !== "undefined") {
    const meta = getVarianceVisualMeta(nextProfile.overallPct, nextProfile.qualityLabel);
    const borderCol = outcome === "eureka" ? "#f5c542" : outcome === "success" ? "#2ecc71" : "#e74c3c";
    const outcomeHeadline = outcome === "eureka"
      ? `Eureka ${plan.tradeMeta.verb}!`
      : outcome === "success"
        ? `${plan.tradeMeta.verb} Succeeded`
        : itemDestroyed
          ? `Catastrophic Fumble — ${item.name} Ruined!`
          : outcome === "severe_fail"
            ? `Severe Failure — Facets Degraded & Structural Damage (-${hpDamageApplied} HP)`
            : `Failed ${plan.tradeMeta.verb} — Materials Spent & Stress Damage (-${hpDamageApplied} HP)`;

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="pf1 chat-card" style="padding:8px 10px; border-left:4px solid ${borderCol};">
          <strong>${escHtml(plan.tradeMeta.verb)}: ${escHtml(item.name)} <span style="font-size:0.84em; opacity:0.75;">(${plan.shiftHours}h · ${formatGp(plan.costGp)} · Rework ${nextReworkCount}/${plan.maxReworks})</span></strong>
          <div style="font-size:0.84em; margin:3px 0;">
            ${escHtml(actor.name)} rolled ${escHtml(skillLabel)} <code>${dieFormula}(${dieRes}) + ${skillMod} = ${total}</code> vs DC <strong>${plan.dc}</strong> — <strong style="color:${borderCol};">${escHtml(outcomeHeadline)}</strong>
          </div>
          ${facetChanges.length ? `
            <div style="font-size:0.82em; margin-top:3px;">
              ${facetChanges.map(fc => `<div>• <strong>${escHtml(fc.label)}</strong>${fc.coupled ? " <em>(Coupled Risk)</em>" : ""}: ${fc.oldPct}% -> <strong>${fc.newPct}%</strong></div>`).join("")}
            </div>
          ` : ""}
          ${!itemDestroyed ? `<div style="font-size:0.82em; margin-top:4px; color:${meta.color};"><strong>New Item Rating:</strong> ${meta.symbol} ${nextProfile.overallPct}% (${escHtml(nextProfile.qualityLabel)})</div>` : ""}
        </div>
      `
    });
  }

  return {
    ok: true,
    outcome,
    dieRes,
    total,
    dc: plan.dc,
    mos,
    targetKeys,
    coupledRandomKeys,
    facetChanges,
    nextReworkCount,
    hpDamageApplied,
    itemDestroyed,
    nextProfile
  };
}
