/**
 * @file modules/pf1-d200-skills/scripts/resource-nodes.mjs
 * World Resource Nodes & Gathering Engine for D200 Skills (Foundry v14.371 + PF1e v12.1).
 *
 * Covers every non-monster crafting trade:
 *  1. Ore Vein (Mining -> Steel / Cold Iron / Silver / Mithral / Adamantine / Gems)
 *  2. Herb & Botanical Patch (Foraging -> Herbs / Salts / Alchemical Catalysts)
 *  3. Ancient Timber Grove (Logging -> Timber / Darkwood / Fey Elderwood Core)
 *  4. Arcane Ley-Crystal / Runestone (Siphoning -> Arcane Residue / Focus Crystal / Astral Quartz / Pure Mana Crystal)
 *  5. Venomous Nest / Fungal Cluster (Extraction -> Venoms / Toxic Root / Black Lotus Sap)
 *  6. Ruin Salvage / Relic Cache (Recovery -> Leather / Silk / Shadowsilk / Blessed Vellum / Illuminated Gold Leaf)
 *
 * Calibrated mid/high-level D200 DCs (Tier 1: 160 -> Tier 5: 410), Richness Pools (2..10 charges),
 * Trained Skill Proficiency Gate, Gathering Tool checks, and Node Collapse / Ruin on severe fail or fumble (1-10).
 */

import { getHarvestGmConfig } from "./harvest-salvage.mjs";

const MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2 } = foundry.applications.api;

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Calibrated 5-tier difficulty ladder (D200 10x; /10 in 1x) matching real PF1e Level 1-20 skill progression.
 */
export const RESOURCE_NODE_TIERS = {
  1: { tier: 1, label: "Tier 1 — Common (Lv 1–3)",     dc10x: 160, qtyMult: 1.0 },
  2: { tier: 2, label: "Tier 2 — Uncommon (Lv 4–7)",   dc10x: 220, qtyMult: 1.0 },
  3: { tier: 3, label: "Tier 3 — Rare (Lv 8–11)",      dc10x: 280, qtyMult: 1.1 },
  4: { tier: 4, label: "Tier 4 — Exotic (Lv 12–15)",   dc10x: 340, qtyMult: 1.2 },
  5: { tier: 5, label: "Tier 5 — Mythic (Lv 16+)",     dc10x: 410, qtyMult: 1.4 }
};

export const RESOURCE_NODE_RICHNESS = {
  scant:      { id: "scant",      label: "Scant (2 Charges)",      charges: 2  },
  standard:   { id: "standard",   label: "Standard (4 Charges)",   charges: 4  },
  rich:       { id: "rich",       label: "Rich (6 Charges)",       charges: 6  },
  motherlode: { id: "motherlode", label: "Motherlode (10 Charges)",charges: 10 }
};

/**
 * 6 Resource Node Archetypes covering every non-monster craft discipline.
 */
export const RESOURCE_NODE_TYPES = {
  ore: {
    id: "ore",
    label: "Ore Vein (Mining)",
    img: "icons/commodities/metal/ingot-iron.webp",
    requiredToolLabel: "Miner's Pick / Smithing Tools",
    toolPattern: /\b(pick|miner|mining|hammer|smith|crowbar)\b/i,
    skillKeys: ["kdu"],
    skillNamePattern: /\b(miner|mining|weapons|armor|metal|smith|dungeoneering)\b/i,
    ruinVerb: "The unstable vein fractures and collapses into worthless rubble",
    dropsByTier: {
      1: [
        { itemName: "Steel Ingot", price: 5, weight: 2.0, img: "icons/commodities/metal/ingot-iron.webp", baseQty: 2, rare: false },
        { itemName: "Saltpeter & Charcoal", price: 3, weight: 0.3, img: "icons/svg/item-bag.svg", baseQty: 2, rare: false }
      ],
      2: [
        { itemName: "Cold Iron Ingot", price: 50, weight: 2.0, img: "icons/commodities/metal/ingot-steel-blue.webp", baseQty: 1, rare: false },
        { itemName: "Alchemical Silver Bar", price: 25, weight: 2.0, img: "icons/commodities/metal/bar-silver.webp", baseQty: 1, rare: false }
      ],
      3: [
        { itemName: "Mithral Ingot", price: 500, weight: 1.0, img: "icons/commodities/metal/bar-steel-silver.webp", baseQty: 1, rare: true },
        { itemName: "Adamantine Dust (Keen Catalyst)", price: 300, weight: 0.2, img: "icons/commodities/materials/powder-grey.webp", baseQty: 1, rare: true }
      ],
      4: [
        { itemName: "Adamantine Ingot", price: 1500, weight: 2.0, img: "icons/commodities/metal/ingot-black.webp", baseQty: 1, rare: true },
        { itemName: "Ruby (Flaming Catalyst)", price: 250, weight: 0.1, img: "icons/commodities/gems/gem-faceted-octagon-red.webp", baseQty: 1, rare: true }
      ],
      5: [
        { itemName: "Adamantine Ingot", price: 1500, weight: 2.0, img: "icons/commodities/metal/ingot-black.webp", baseQty: 2, rare: true },
        { itemName: "Sunstone (Holy Catalyst)", price: 600, weight: 0.1, img: "icons/commodities/gems/gem-faceted-radiant-orange.webp", baseQty: 1, rare: true }
      ]
    }
  },
  herbs: {
    id: "herbs",
    label: "Herb & Botanical Patch",
    img: "icons/svg/item-bag.svg",
    requiredToolLabel: "Herbalist Kit / Alchemist's Lab / Sickle",
    toolPattern: /\b(herbal|alchem|sickle|mortar|healer|botan)\b/i,
    skillKeys: ["kna", "sur", "hea"],
    skillNamePattern: /\b(herbal|alchem|nature|survival|heal|botan|gardener|farmer)\b/i,
    ruinVerb: "The delicate roots tear and bruise, spoiling the patch",
    dropsByTier: {
      1: [
        { itemName: "Medicinal Herbs / Silverleaf", price: 4, weight: 0.2, img: "icons/svg/item-bag.svg", baseQty: 3, rare: false },
        { itemName: "Distilled Solvent", price: 2, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, rare: false }
      ],
      2: [
        { itemName: "Cryo-Salts / Rime Powder", price: 5, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, rare: false },
        { itemName: "Vitriol Salts / Brimstone", price: 3, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, rare: false }
      ],
      3: [
        { itemName: "Concentrated Alchemical Catalyst", price: 35, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, rare: true },
        { itemName: "Distilled Quicksilver", price: 50, weight: 0.2, img: "icons/commodities/metal/ingot-silver.webp", baseQty: 1, rare: true }
      ],
      4: [
        { itemName: "Purified Alkahest", price: 120, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 1, rare: true },
        { itemName: "Emerald (Corrosive Catalyst)", price: 250, weight: 0.1, img: "icons/commodities/gems/gem-faceted-octagon-green.webp", baseQty: 1, rare: true }
      ],
      5: [
        { itemName: "Purified Alkahest", price: 120, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 2, rare: true },
        { itemName: "Pure Mana Crystal", price: 250, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 1, rare: true }
      ]
    }
  },
  timber: {
    id: "timber",
    label: "Ancient Timber Grove",
    img: "icons/svg/oak.svg",
    requiredToolLabel: "Woodcutter's Axe / Carpentry Tools",
    toolPattern: /\b(axe|hatchet|saw|carpenter|wood|bowyer)\b/i,
    skillKeys: ["sur", "kna"],
    skillNamePattern: /\b(wood|lumber|carpenter|bow|fletcher|survival|nature)\b/i,
    ruinVerb: "The heartwood splits along the grain, shattering the usable timber",
    dropsByTier: {
      1: [
        { itemName: "Crafting Timber", price: 3, weight: 3.0, img: "icons/svg/oak.svg", baseQty: 3, rare: false }
      ],
      2: [
        { itemName: "Darkwood Plank", price: 50, weight: 1.5, img: "icons/commodities/wood/wood-plank-brown.webp", baseQty: 1, rare: false }
      ],
      3: [
        { itemName: "Darkwood Plank", price: 50, weight: 1.5, img: "icons/commodities/wood/wood-plank-brown.webp", baseQty: 2, rare: false },
        { itemName: "Fey Elderwood Core", price: 180, weight: 0.5, img: "icons/svg/chest.svg", baseQty: 1, rare: true }
      ],
      4: [
        { itemName: "Fey Elderwood Core", price: 180, weight: 0.5, img: "icons/svg/chest.svg", baseQty: 2, rare: true },
        { itemName: "Focus Crystal / Quartz", price: 25, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 2, rare: false }
      ],
      5: [
        { itemName: "Fey Elderwood Core", price: 180, weight: 0.5, img: "icons/svg/chest.svg", baseQty: 2, rare: true },
        { itemName: "Dragonbone Rod Core", price: 450, weight: 1.0, img: "icons/svg/sword.svg", baseQty: 1, rare: true }
      ]
    }
  },
  leycrystal: {
    id: "leycrystal",
    label: "Arcane Ley-Crystal / Runestone",
    img: "icons/svg/aura.svg",
    requiredToolLabel: "Arcane Focus / Jeweler's Tools / Spellbook",
    toolPattern: /\b(jewel|crystal|arcane|chisel|spellbook|component|runic)\b/i,
    skillKeys: ["spl", "kar", "kpl"],
    skillNamePattern: /\b(spellcraft|arcana|planes|jewelry|scribe|calligraph)\b/i,
    ruinVerb: "Volatile mana destabilizes and shatters the ley-crystal lattice",
    dropsByTier: {
      1: [
        { itemName: "Arcane Residue", price: 5, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 3, rare: false },
        { itemName: "Arcane / Runic Ink", price: 8, weight: 0.1, img: "icons/tools/scribal/ink-quill-red.webp", baseQty: 1, rare: false }
      ],
      2: [
        { itemName: "Focus Crystal / Quartz", price: 25, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 2, rare: false },
        { itemName: "Arcane Residue", price: 5, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 4, rare: false }
      ],
      3: [
        { itemName: "Astral Quartz", price: 150, weight: 0.1, img: "icons/svg/aura.svg", baseQty: 1, rare: true },
        { itemName: "Sapphire (Frost Catalyst)", price: 250, weight: 0.1, img: "icons/commodities/gems/gem-faceted-octagon-blue.webp", baseQty: 1, rare: true }
      ],
      4: [
        { itemName: "Pure Mana Crystal", price: 250, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 1, rare: true },
        { itemName: "Topaz (Shock Catalyst)", price: 250, weight: 0.1, img: "icons/commodities/gems/gem-faceted-octagon-yellow.webp", baseQty: 1, rare: true }
      ],
      5: [
        { itemName: "Pure Mana Crystal", price: 250, weight: 0.2, img: "icons/svg/aura.svg", baseQty: 2, rare: true },
        { itemName: "Sunstone (Holy Catalyst)", price: 600, weight: 0.1, img: "icons/commodities/gems/gem-faceted-radiant-orange.webp", baseQty: 1, rare: true }
      ]
    }
  },
  venom: {
    id: "venom",
    label: "Venomous Nest / Fungal Cluster",
    img: "icons/svg/acid.svg",
    requiredToolLabel: "Poisoner's Kit / Glass Vials / Healer's Kit",
    toolPattern: /\b(poison|venom|vial|alchem|healer|knife|scalpel)\b/i,
    skillKeys: ["sur", "hea", "kna"],
    skillNamePattern: /\b(poison|venom|alchem|survival|heal|nature)\b/i,
    ruinVerb: "The spore sacs rupture prematurely, neutralizing the venom",
    dropsByTier: {
      1: [
        { itemName: "Extracted Venom / Toxic Root", price: 15, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, rare: false }
      ],
      2: [
        { itemName: "Distilled Venom Concentrate", price: 40, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 1, rare: false },
        { itemName: "Extracted Venom / Toxic Root", price: 15, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, rare: false }
      ],
      3: [
        { itemName: "Distilled Venom Concentrate", price: 40, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, rare: true }
      ],
      4: [
        { itemName: "Black Lotus Sap", price: 200, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 1, rare: true }
      ],
      5: [
        { itemName: "Black Lotus Sap", price: 200, weight: 0.2, img: "icons/svg/acid.svg", baseQty: 2, rare: true }
      ]
    }
  },
  salvage_cache: {
    id: "salvage_cache",
    label: "Ruin Salvage / Relic Cache",
    img: "icons/svg/chest.svg",
    requiredToolLabel: "Thieves' Tools / Tailor or Leather Tools",
    toolPattern: /\b(thieves|lockpick|tailor|leather|trap|engineer|crowbar|artisan)\b/i,
    skillKeys: ["dev", "apr"],
    skillNamePattern: /\b(disable|appraise|leather|cloth|tailor|jewelry|trap|engineer|calligraph|scribe)\b/i,
    ruinVerb: "The fragile casing crumbles under clumsy handling, destroying the cache",
    dropsByTier: {
      1: [
        { itemName: "Treated Leather", price: 4, weight: 1.5, img: "icons/svg/cowled.svg", baseQty: 2, rare: false },
        { itemName: "Fine Parchment / Vellum", price: 2, weight: 0.1, img: "icons/svg/book.svg", baseQty: 3, rare: false }
      ],
      2: [
        { itemName: "Blessed Vellum", price: 8, weight: 0.1, img: "icons/svg/book.svg", baseQty: 2, rare: false },
        { itemName: "Fine Cloth / Silk", price: 15, weight: 0.4, img: "icons/svg/item-bag.svg", baseQty: 2, rare: false }
      ],
      3: [
        { itemName: "Illuminated Gold Leaf", price: 45, weight: 0.1, img: "icons/svg/coins.svg", baseQty: 2, rare: true },
        { itemName: "Shadowsilk Weave", price: 90, weight: 0.3, img: "icons/svg/item-bag.svg", baseQty: 1, rare: true }
      ],
      4: [
        { itemName: "Shadowsilk Weave", price: 90, weight: 0.3, img: "icons/svg/item-bag.svg", baseQty: 2, rare: true },
        { itemName: "Dragonhide Pelt", price: 250, weight: 2.0, img: "icons/commodities/leather/leather-scales-red.webp", baseQty: 1, rare: true }
      ],
      5: [
        { itemName: "Dragonhide Pelt", price: 250, weight: 2.0, img: "icons/commodities/leather/leather-scales-red.webp", baseQty: 2, rare: true },
        { itemName: "Illuminated Gold Leaf", price: 45, weight: 0.1, img: "icons/svg/coins.svg", baseQty: 4, rare: true }
      ]
    }
  }
};

function _getActorItems(actor) {
  if (!actor) return [];
  if (Array.isArray(actor.items?.contents)) return actor.items.contents;
  if (Array.isArray(actor.items)) return actor.items;
  return [];
}

/**
 * Evaluates the gatherer's best matching PF1e skill & rank for a Resource Node archetype,
 * plus whether they carry an appropriate gathering tool.
 */
export function evaluateGathererForNode(actor, nodeTypeId) {
  const def = RESOURCE_NODE_TYPES[nodeTypeId] || RESOURCE_NODE_TYPES.ore;
  const candidates = [];

  const skillsObj = actor?.system?.skills || {};
  for (const key of (def.skillKeys || [])) {
    const sk = skillsObj[key];
    if (sk && Number.isFinite(Number(sk.mod))) {
      candidates.push({
        key,
        label: sk.name || key.toUpperCase(),
        mod: Number(sk.mod),
        rank: Number(sk.rank ?? 0)
      });
    }
  }
  // Also scan Craft / Profession sub-skills on PF1e v12 actors
  for (const parentKey of ["crf", "pro"]) {
    const subMap = skillsObj[parentKey]?.subSkills || {};
    for (const [subId, sub] of Object.entries(subMap)) {
      const lbl = String(sub?.name || subId || "");
      if (def.skillNamePattern.test(lbl)) {
        candidates.push({
          key: `${parentKey}.${subId}`,
          label: `${parentKey === "crf" ? "Craft" : "Profession"} (${lbl})`,
          mod: Number(sub?.mod ?? 0),
          rank: Number(sub?.rank ?? 0)
        });
      }
    }
  }
  // Also scan embedded skill items if present
  for (const sk of (actor?.itemTypes?.skill || [])) {
    const hay = `${sk.system?.identifier || ""} ${sk.name || ""}`;
    if (def.skillNamePattern.test(hay)) {
      candidates.push({
        key: sk.id,
        label: sk.name || "Skill",
        mod: Number(sk.system?.mod ?? 0),
        rank: Number(sk.system?.rank ?? 0)
      });
    }
  }

  // Prefer trained skills first, then highest modifier
  candidates.sort((a, b) => {
    const aTr = a.rank > 0 ? 1 : 0;
    const bTr = b.rank > 0 ? 1 : 0;
    if (aTr !== bTr) return bTr - aTr;
    return b.mod - a.mod;
  });

  const best = candidates[0] || {
    key: "untrained",
    label: "Untrained Check",
    mod: Number(actor?.system?.abilities?.wis?.mod ?? 0),
    rank: 0
  };

  const hasTool = _getActorItems(actor).some(i => def.toolPattern.test(String(i.name || "")));
  return {
    skill: best,
    isTrained: best.rank > 0,
    hasTool
  };
}

/**
 * Pure, unit-testable Resource Node gathering resolution:
 * - Calibrated DC (Tier 1: 160 .. Tier 5: 410 + GM nodeDcOffset + custom override)
 * - Untrained (`0` ranks) suffers -40 (-4 in 1x) & cannot recover rare materials
 * - Missing gathering tool suffers -20 (-2 in 1x)
 * - Severe Failure (>= ruinMargin below DC) ruins half remaining charges;
 *   Natural Fumble (1-10) or Catastrophic Fail (>= 90 below DC) collapses/ruins the ENTIRE node!
 */
export async function executeResourceNodeGather(gathererActor, nodeData, {
  is10x = true,
  gmConfig = null,
  rollFn = null,
  rng = Math.random
} = {}) {
  const cfg = gmConfig || getHarvestGmConfig();
  const def = RESOURCE_NODE_TYPES[nodeData.nodeType] || RESOURCE_NODE_TYPES.ore;
  const tierNum = Math.max(1, Math.min(5, Math.round(Number(nodeData.tier || 1))));
  const tierDef = RESOURCE_NODE_TIERS[tierNum] || RESOURCE_NODE_TIERS[1];
  const remainingBefore = Math.max(0, Math.round(Number(nodeData.remainingCharges ?? 0)));

  if (remainingBefore <= 0) {
    return { ok: false, depleted: true, reason: "This resource node is completely depleted or ruined." };
  }

  const evalInfo = evaluateGathererForNode(gathererActor, def.id);
  const scale = is10x ? 1 : 0.1;
  const requireProf = cfg.requireHarvestProficiency !== false;
  const untrainedPen = (requireProf && !evalInfo.isTrained) ? Math.round(-40 * scale) : 0;
  const noToolPen = (!evalInfo.hasTool && cfg.requireGatheringTools !== false) ? Math.round(-20 * scale) : 0;
  const effectiveMod = Math.round(evalInfo.skill.mod) + untrainedPen + noToolPen;

  const baseDc10x = Number(nodeData.customDc || 0) > 0
    ? Number(nodeData.customDc)
    : (tierDef.dc10x + Number(cfg.nodeDcOffset || 0));
  const dc = Math.max(10, Math.round(baseDc10x * scale));

  const dieFormula = is10x ? "1d200" : "1d20";
  let dieRes = 0;
  if (typeof rollFn === "function") {
    dieRes = Math.round(Number(await rollFn(dieFormula)));
  } else {
    const r = await new Roll(dieFormula).evaluate();
    dieRes = Math.round(r.total);
  }
  const total = dieRes + effectiveMod;
  const mos = total - dc;
  const isFumble = is10x ? dieRes <= 10 : dieRes === 1;
  const isCrit = is10x ? dieRes >= 191 : dieRes === 20;
  const ruinMargin = Math.round(Number(cfg.harvestRuinMargin ?? 50) * scale);
  const catastrophicMargin = Math.round(90 * scale);

  let outcome = "mild_fail";
  let chargesConsumed = 1;
  let ruined = false;
  const gained = [];

  if (isFumble || mos <= -catastrophicMargin) {
    outcome = "ruined_all";
    chargesConsumed = remainingBefore;
    ruined = true;
  } else if (mos <= -ruinMargin) {
    outcome = "ruined_half";
    chargesConsumed = Math.max(1, Math.ceil(remainingBefore * 0.5));
    ruined = true;
  } else if (isCrit || mos >= 0) {
    outcome = (isCrit || mos >= Math.round(50 * scale)) ? "rich_extract" : "success";
    const pool = (def.dropsByTier[tierNum] || def.dropsByTier[1] || []).filter(d => {
      if (requireProf && !evalInfo.isTrained && d.rare) return false;
      return true;
    });
    const pickPool = pool.length > 0 ? pool : (def.dropsByTier[1] || []);
    if (pickPool.length > 0) {
      const chosen = pickPool[Math.floor(rng() * pickPool.length)];
      const bonusMult = outcome === "rich_extract" ? 1.5 : 1.0;
      const qty = Math.max(1, Math.round((chosen.baseQty || 1) * tierDef.qtyMult * bonusMult));
      gained.push({ ...chosen, qty });
    }
  }

  const remainingAfter = Math.max(0, remainingBefore - chargesConsumed);
  return {
    ok: true,
    nodeDef: def,
    tierDef,
    skill: evalInfo.skill,
    isTrained: evalInfo.isTrained,
    hasTool: evalInfo.hasTool,
    untrainedPen,
    noToolPen,
    effectiveMod,
    dieFormula,
    dieRes,
    total,
    dc,
    mos,
    outcome,
    ruined,
    chargesConsumed,
    remainingBefore,
    remainingAfter,
    gained
  };
}

/**
 * Checks whether a TokenDocument or Actor carries D200 Resource Node metadata.
 */
export function getResourceNodeData(tokenOrActor) {
  const tokDoc = tokenOrActor?.documentName === "Token" ? tokenOrActor : (tokenOrActor?.document || null);
  const act = tokenOrActor?.actor || tokenOrActor;
  return tokDoc?.getFlag?.(MODULE_ID, "resourceNode")
    || tokDoc?.flags?.[MODULE_ID]?.resourceNode
    || act?.getFlag?.(MODULE_ID, "resourceNode")
    || act?.flags?.[MODULE_ID]?.resourceNode
    || null;
}

// ─── PLAYER RESOURCE NODE GATHERING APP ─────────────────────────────────────

export class ResourceNodeGatherApp extends ApplicationV2 {
  constructor(gathererActor, targetTokenOrActor, options = {}) {
    super(options);
    this.gatherer = gathererActor;
    this.targetToken = targetTokenOrActor?.documentName === "Token" ? targetTokenOrActor : (targetTokenOrActor?.document || null);
    this.targetActor = targetTokenOrActor?.actor || targetTokenOrActor;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-resource-node-gather",
    window: {
      title: "Gather Resource Node",
      icon: "fas fa-gem",
      resizable: true
    },
    position: { width: 580, height: 500 },
    classes: ["aeris-workshop-app"]
  };

  async _prepareContext() {
    const cfg = getHarvestGmConfig();
    const nodeData = getResourceNodeData(this.targetToken || this.targetActor);
    const def = RESOURCE_NODE_TYPES[nodeData?.nodeType] || RESOURCE_NODE_TYPES.ore;
    const tierDef = RESOURCE_NODE_TIERS[nodeData?.tier || 1] || RESOURCE_NODE_TIERS[1];
    const evalInfo = evaluateGathererForNode(this.gatherer, def.id);
    const is10x = (() => {
      try { return game.settings.get(MODULE_ID, "enable10xGranularity") !== false; }
      catch (_e) { return true; }
    })();
    const scale = is10x ? 1 : 0.1;
    const dc = Math.max(10, Math.round((Number(nodeData?.customDc || 0) > 0 ? Number(nodeData.customDc) : (tierDef.dc10x + Number(cfg.nodeDcOffset || 0))) * scale));
    const requireProf = cfg.requireHarvestProficiency !== false;
    const pen = ((requireProf && !evalInfo.isTrained) ? Math.round(-40 * scale) : 0)
      + ((!evalInfo.hasTool && cfg.requireGatheringTools !== false) ? Math.round(-20 * scale) : 0);

    return {
      cfg,
      nodeData,
      def,
      tierDef,
      evalInfo,
      is10x,
      dc,
      pen,
      effectiveMod: Math.round(evalInfo.skill.mod) + pen,
      isGM: game.user?.isGM
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    const { nodeData, def, tierDef, evalInfo, dc, effectiveMod, pen, is10x } = data;
    if (!nodeData) {
      wrapper.innerHTML = `<div class="aeris-callout">No resource node metadata found on this target.</div>`;
      return wrapper;
    }

    const rem = Math.max(0, Number(nodeData.remainingCharges ?? 0));
    const max = Math.max(1, Number(nodeData.maxCharges ?? 4));
    const drops = def.dropsByTier[tierDef.tier] || [];

    wrapper.innerHTML = `
      <div class="aeris-card" style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <img src="${escHtml(nodeData.img || def.img)}" width="42" height="42" style="border-radius:6px; border:1px solid var(--aeris-accent);" />
          <div>
            <strong style="font-size:1.06em; color:var(--aeris-accent-strong);">${escHtml(nodeData.name || def.label)}</strong>
            <div style="font-size:0.8em; color:var(--aeris-text-muted);">${escHtml(tierDef.label)} · DC <strong>${dc}</strong> · Remaining: <strong>${rem}/${max}</strong></div>
          </div>
        </div>
        <div style="text-align:right; font-size:0.82em;">
          <div>Gatherer: <strong>${escHtml(this.gatherer.name)}</strong></div>
          <div style="color:${evalInfo.isTrained ? "var(--aeris-success)" : "#ec7063"};">
            ${escHtml(evalInfo.skill.label)} (${effectiveMod >= 0 ? "+" : ""}${effectiveMod})${!evalInfo.isTrained ? " · Untrained" : ""}
          </div>
        </div>
      </div>

      ${!evalInfo.isTrained && data.cfg.requireHarvestProficiency !== false ? `
        <div class="aeris-callout" style="border-left-color:#e67e22;">
          <strong>Untrained Gatherer (${Math.round(-40 * (is10x ? 1 : 0.1))} Penalty):</strong> Without ranks in a matching gathering skill, Rare materials cannot be extracted cleanly and failure risks collapsing the node!
        </div>
      ` : ""}

      ${!evalInfo.hasTool && data.cfg.requireGatheringTools !== false ? `
        <div class="aeris-callout" style="border-left-color:#f5c542;">
          <strong>Missing Tool (${Math.round(-20 * (is10x ? 1 : 0.1))} Penalty):</strong> Recommended tool: <em>${escHtml(def.requiredToolLabel)}</em>.
        </div>
      ` : ""}

      <div class="aeris-card" style="flex:1; display:flex; flex-direction:column; gap:5px;">
        <label class="aeris-field-label">Potential Yield per Extraction (15 min · Risk of Collapse on Severe Fail or Fumble)</label>
        ${drops.map(d => `
          <div class="aeris-list-row" style="justify-content:space-between;">
            <div style="display:flex; align-items:center; gap:8px;">
              <img src="${escHtml(d.img)}" width="24" height="24" />
              <div>
                <div class="aeris-row-title">${escHtml(d.itemName)} ${d.rare ? `<span style="color:#c39bd3; font-size:0.82em;">(Rare — Trained Only)</span>` : ""}</div>
                <div class="aeris-row-sub">~${d.price} GP · Base ${d.baseQty}x</div>
              </div>
            </div>
          </div>
        `).join("")}
      </div>

      <div style="display:flex; gap:8px;">
        ${data.isGM && rem < max ? `<button type="button" id="rn-gm-refill-btn" class="aeris-btn-mini">GM Refill Node (${max})</button>` : ""}
        <button type="button" id="rn-gather-btn" class="aeris-btn-primary" ${rem <= 0 ? "disabled" : ""} style="flex:1; padding:10px;">
          ${rem <= 0 ? "Node Depleted / Collapsed" : `Gather Node (${is10x ? "1d200" : "1d20"} ${effectiveMod >= 0 ? "+" : ""}${effectiveMod} vs DC ${dc})`}
        </button>
      </div>
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _onRender() {
    const root = this.element;
    if (!root) return;

    root.querySelector("#rn-gm-refill-btn")?.addEventListener("click", async () => {
      const nodeData = foundry.utils.deepClone(getResourceNodeData(this.targetToken || this.targetActor));
      if (!nodeData) return;
      nodeData.remainingCharges = nodeData.maxCharges || 4;
      if (this.targetToken?.setFlag) await this.targetToken.setFlag(MODULE_ID, "resourceNode", nodeData);
      else if (this.targetActor?.setFlag) await this.targetActor.setFlag(MODULE_ID, "resourceNode", nodeData);
      this.render();
    });

    root.querySelector("#rn-gather-btn")?.addEventListener("click", async () => {
      const nodeData = foundry.utils.deepClone(getResourceNodeData(this.targetToken || this.targetActor));
      if (!nodeData) return;
      const is10x = (() => {
        try { return game.settings.get(MODULE_ID, "enable10xGranularity") !== false; }
        catch (_e) { return true; }
      })();
      const res = await executeResourceNodeGather(this.gatherer, nodeData, { is10x });
      if (!res.ok) return ui.notifications.warn(res.reason);

      // Grant gathered items onto gatherer actor
      for (const g of res.gained) {
        const existing = this.gatherer.items.find(i => i.name.toLowerCase() === g.itemName.toLowerCase() && i.type === "loot");
        if (existing) {
          await existing.update({ "system.quantity": (existing.system?.quantity ?? 1) + g.qty });
        } else {
          await this.gatherer.createEmbeddedDocuments("Item", [{
            name: g.itemName,
            type: "loot",
            img: g.img,
            system: {
              subType: "tradeGoods",
              quantity: g.qty,
              price: { base: g.price, unit: "gp" },
              weight: { value: g.weight },
              identified: true,
              description: { value: `<p>Gathered from <strong>${escHtml(nodeData.name || res.nodeDef.label)}</strong> (${res.tierDef.label}).</p>` }
            }
          }]);
        }
      }

      nodeData.remainingCharges = res.remainingAfter;
      if (this.targetToken?.setFlag) await this.targetToken.setFlag(MODULE_ID, "resourceNode", nodeData);
      else if (this.targetActor?.setFlag) await this.targetActor.setFlag(MODULE_ID, "resourceNode", nodeData);

      const borderCol = res.gained.length > 0 ? "#2ecc71" : res.ruined ? "#c0392b" : "#95a5a6";
      const verdictText = res.outcome === "rich_extract"
        ? "Pristine Extraction (+50% Yield!)"
        : res.outcome === "success"
          ? "Clean Extraction"
          : res.outcome === "ruined_all"
            ? `Node Collapsed! ${res.nodeDef.ruinVerb}.`
            : res.outcome === "ruined_half"
              ? `Damaged Node (-${res.chargesConsumed} charges spoiled).`
              : "Failed Extraction (-1 charge, no usable yield).";

      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this.gatherer }),
        content: `
          <div class="pf1 chat-card" style="padding:8px 10px; border-left:4px solid ${borderCol};">
            <strong>Resource Gather: ${escHtml(nodeData.name || res.nodeDef.label)} <span style="font-size:0.84em; opacity:0.75;">(${res.remainingAfter}/${nodeData.maxCharges} left)</span></strong>
            <div style="font-size:0.84em; margin:3px 0;">
              <strong>${escHtml(this.gatherer.name)}</strong> rolled ${escHtml(res.skill.label)} <code>${res.dieFormula}(${res.dieRes}) ${res.effectiveMod >= 0 ? "+" : ""}${res.effectiveMod} = ${res.total}</code> vs DC <strong>${res.dc}</strong> — <strong>${escHtml(verdictText)}</strong>
            </div>
            ${res.gained.length ? `<div style="font-size:0.85em;"><strong>Gathered:</strong> ${res.gained.map(g => `${g.qty}x ${escHtml(g.itemName)}`).join(", ")}</div>` : ""}
          </div>
        `
      });

      this.render();
    });
  }
}

// ─── GM RESOURCE NODE SPAWNER APP ───────────────────────────────────────────

export class GmResourceNodeSpawnerApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "aeris-gm-node-spawner",
    window: {
      title: "GM Resource Node Spawner",
      icon: "fas fa-gem",
      resizable: true
    },
    position: { width: 520, height: "auto" },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"]
  };

  async _renderHTML() {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    wrapper.innerHTML = `
      <div class="aeris-card" style="display:flex; flex-direction:column; gap:10px;">
        <div class="aeris-section-title" style="margin-bottom:2px;">Spawn Interactive Resource Node onto Active Scene</div>
        <div>
          <label class="aeris-field-label">Node Archetype</label>
          <select id="rns-type" style="width:100%;">
            ${Object.values(RESOURCE_NODE_TYPES).map(t => `<option value="${t.id}">${escHtml(t.label)}</option>`).join("")}
          </select>
        </div>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
          <div>
            <label class="aeris-field-label">Difficulty Tier (DC)</label>
            <select id="rns-tier" style="width:100%;">
              ${Object.values(RESOURCE_NODE_TIERS).map(t => `<option value="${t.tier}">${escHtml(t.label)} — DC ${t.dc10x}</option>`).join("")}
            </select>
          </div>
          <div>
            <label class="aeris-field-label">Node Richness (Charges)</label>
            <select id="rns-richness" style="width:100%;">
              ${Object.values(RESOURCE_NODE_RICHNESS).map(r => `<option value="${r.id}" ${r.id === "standard" ? "selected" : ""}>${escHtml(r.label)}</option>`).join("")}
            </select>
          </div>
        </div>
        <div style="display:grid; grid-template-columns: 1.4fr 0.6fr; gap:10px;">
          <div>
            <label class="aeris-field-label">Custom Node Name (Optional)</label>
            <input type="text" id="rns-name" placeholder="Leave blank for automatic name" style="width:100%;" />
          </div>
          <div>
            <label class="aeris-field-label">Custom DC (0 = Tier)</label>
            <input type="number" id="rns-custom-dc" value="0" min="0" max="600" style="width:100%;" />
          </div>
        </div>
        <button type="button" id="rns-spawn-btn" class="aeris-btn-primary" style="padding:10px;">
          Spawn Resource Node Token on Current Scene
        </button>
      </div>
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _onRender() {
    const root = this.element;
    if (!root || !game.user?.isGM) return;

    root.querySelector("#rns-spawn-btn")?.addEventListener("click", async () => {
      if (!canvas?.scene) return ui.notifications.warn("Open an active Scene before spawning a Resource Node.");
      const nodeType = root.querySelector("#rns-type")?.value || "ore";
      const tier = Math.max(1, Math.min(5, parseInt(root.querySelector("#rns-tier")?.value, 10) || 1));
      const richId = root.querySelector("#rns-richness")?.value || "standard";
      const customName = String(root.querySelector("#rns-name")?.value || "").trim();
      const customDc = Math.max(0, parseInt(root.querySelector("#rns-custom-dc")?.value, 10) || 0);

      const def = RESOURCE_NODE_TYPES[nodeType] || RESOURCE_NODE_TYPES.ore;
      const tierDef = RESOURCE_NODE_TIERS[tier] || RESOURCE_NODE_TIERS[1];
      const richDef = RESOURCE_NODE_RICHNESS[richId] || RESOURCE_NODE_RICHNESS.standard;
      const finalName = customName || `${def.label} (T${tier})`;

      // Reuse or create a lightweight shared World Actor holder for Resource Nodes so Token creation is instant
      let holderActor = game.actors.find(a => a.flags?.[MODULE_ID]?.isResourceNodeActor === true && a.name === finalName);
      if (!holderActor) {
        holderActor = await Actor.create({
          name: finalName,
          type: "npc",
          img: def.img,
          prototypeToken: {
            name: finalName,
            texture: { src: def.img },
            disposition: CONST.TOKEN_DISPOSITIONS.NEUTRAL,
            actorLink: false
          },
          flags: { [MODULE_ID]: { isResourceNodeActor: true } }
        });
      }

      const viewPos = canvas.scene._viewPosition || { x: Math.round((canvas.dimensions?.width || 1000) / 2), y: Math.round((canvas.dimensions?.height || 1000) / 2) };
      const nodePayload = {
        nodeType,
        tier,
        name: finalName,
        img: def.img,
        maxCharges: richDef.charges,
        remainingCharges: richDef.charges,
        customDc
      };

      const tokenDocData = await holderActor.getTokenDocument({
        x: Math.round(viewPos.x || 500),
        y: Math.round(viewPos.y || 500),
        name: finalName,
        texture: { src: def.img },
        flags: { [MODULE_ID]: { resourceNode: nodePayload } }
      });

      await canvas.scene.createEmbeddedDocuments("Token", [tokenDocData.toObject()]);
      ui.notifications.info(`Spawned ${finalName} (${richDef.charges} charges, DC ${customDc || tierDef.dc10x}) on scene.`);
      await this.close();
    });
  }
}

export function openGmResourceNodeSpawner() {
  if (!game.user?.isGM) return ui.notifications.warn("Only the GM can spawn Resource Nodes.");
  new GmResourceNodeSpawnerApp().render({ force: true });
}
