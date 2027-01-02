/**
 * @file modules/pf1-d200-skills/scripts/workshop-claim.mjs
 * Extracted item completion, independent facet variance rolls, and chat card builder
 * for D200 Skills PlayerWorkshopApp. Zero generic emojis — uses custom SVG symbols.
 */

import {
  SPECIAL_MATERIALS,
  WEAPON_ENCHANTMENTS,
  ARMOR_ENCHANTMENTS,
  CRAFT_TIER_PREFIXES,
  getItemPrice,
  formatGp,
  buildVarianceProfile,
  rollHighPowerD200Modifier,
  applyWondrousTextVariance,
  computeVariedPropertyDice
} from "./core-bridge.mjs";
import { findRecipeOverride } from "./workshop-recipe-editor.mjs";
import { getWorkshopGmConfig } from "./artisan-tools-registry.mjs";
import {
  ALCHEMY_POTENCY_TIERS,
  ALCHEMY_INFUSIONS,
  CALLIGRAPHY_SCROLL_TIERS,
  CALLIGRAPHY_FLOURISHES,
  scaleAlchemicalDiceFormula,
  buildSpellConsumableItemData
} from "./alchemy-calligraphy-registry.mjs";
import {
  WAND_CORE_MATERIALS,
  WAND_FOCUS_CRYSTALS,
  buildWandOrStaffItemData,
  VENOMCRAFT_TIERS,
  VENOM_DELIVERY_MODS
} from "./wand-venom-registry.mjs";
import { getWorkshopIcon } from "./workshop-icons.mjs";

const MODULE_ID = "pf1-altsheet-reworked";

function toArray(val) {
  if (!val) return [];
  if (val instanceof Set) return Array.from(val);
  if (Array.isArray(val)) return val;
  if (typeof val === "object") {
    const out = [];
    if (val.value !== undefined) out.push(...toArray(val.value));
    if (val.base !== undefined) out.push(...toArray(val.base));
    if (val.standard !== undefined) out.push(...toArray(val.standard));
    if (val.custom !== undefined) out.push(...toArray(val.custom));
    if (out.length > 0) return out;
    return Object.values(val);
  }
  if (typeof val === "string") return val.split(/[,;]/).map(s => s.trim()).filter(Boolean);
  return [val];
}

function getActionsList(actions) {
  if (!actions) return [];
  return Array.isArray(actions) ? actions : Object.values(actions);
}

function getSafeSetting(key, fallback) {
  try {
    return game.settings.get(MODULE_ID, key) || fallback;
  } catch (_err) {
    return fallback;
  }
}

/**
 * Claims a finished crafting project, rolls independent D200 stat variance facets,
 * creates the final PF1e Item document on the actor, and posts a clean completion card.
 */
export async function claimWorkshopProjectItem(app, idx) {
  const actor = app.actor;
  const projects = actor.getFlag(MODULE_ID, "craftingProjects") || [];
  const proj = projects[idx];
  if (!proj) return;

  const projectItemDoc = actor.items.find(i => i.id === proj.projectItemId || i.flags?.[MODULE_ID]?.projectId === proj.id);
  if (projectItemDoc) {
    await projectItemDoc.delete();
  }

  const fmtTier = (t) => (t > 0 ? `+${t}` : `${t}`);
  const boonMark = ` <span title="Natural Boon" style="color:#d4ac0d;">${getWorkshopIcon("boon", { size: 12 })}</span>`;
  const flawMark = ` <span title="Natural Flaw" style="color:#c0392b;">${getWorkshopIcon("flaw", { size: 12 })}</span>`;

  // ── COMPLETION HANDLER: WANDS/STAVES, VENOMCRAFT, HEARTH MEALS, POTIONS, SCROLLS & ENHANCED ALCHEMY ──
  if (proj.isWandOrStaff || proj.isMasterVenom || proj.isHearthRecipe || proj.isBrewPotion || proj.isScribeScroll || proj.isEnhancedAlchemy) {
    const lockedDisc = app._resolveProjectDiscipline(proj);
    const tradeKind = proj.isScribeScroll ? "calligraphy" : proj.isWandOrStaff ? "carpentry" : proj.isMasterVenom ? "poison" : proj.isHearthRecipe ? "cooking" : "alchemy";
    const buffInfo = app._getActorBuffModifiers(tradeKind);
    const gmConfig = getWorkshopGmConfig();
    const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
    const totalMod = lockedDisc.mod + buffInfo.totalCheckMod;
    const shifts = proj.shiftsLogged || [];
    const facetBreakdown = [];

    const rollFacet = async (label) => {
      const r = await new Roll("1d200 + @mod", { mod: totalMod }).evaluate();
      const dieRes = r.terms[0]?.results?.[0]?.result ?? (r.total - totalMod);
      const mos = r.total - proj.dc;
      const isNatBoon = gmConfig.flawBoonEnabled && dieRes >= (buffInfo.boonThreshold || 191);
      const isNatFlaw = gmConfig.flawBoonEnabled && dieRes <= 10;
      let tier = mos >= 0
        ? Math.min(4, Math.max(1, Math.ceil((mos + 1) / (gmConfig.successStepMos || 50))))
        : Math.max(-4, -Math.ceil(Math.abs(mos) / (gmConfig.failureStepMof || 40)));
      if (isNatBoon) tier = Math.min(4, Math.max(1, tier) + 1);
      if (isNatFlaw) tier = Math.max(-4, Math.min(-1, tier) - 1);
      if (shifts.length > 0) {
        const avgShift = shifts.reduce((a, s) => a + (Number.isFinite(s.shiftTier) ? s.shiftTier : 1), 0) / shifts.length;
        tier = Math.round((tier * 0.65) + (avgShift * 0.35));
        if (tier === 0) tier = mos >= 0 ? 1 : -1;
      }
      if (buffInfo.tierBias) {
        tier = Math.max(-4, Math.min(4, tier + Number(buffInfo.tierBias)));
      }
      facetBreakdown.push({ label, dieRes, total: r.total, tier, isNatBoon, isNatFlaw });
      return { tier, dieRes, total: r.total, isNatBoon, isNatFlaw };
    };

    let createdItemData = null;
    let headline = "";
    let subtitle = "Master Alchemy Crafting";
    let summaryBullets = [];
    const cardAccent = proj.isScribeScroll ? "#e6b85c" : proj.isWandOrStaff ? "#9b59b6" : proj.isMasterVenom ? "#8e44ad" : proj.isHearthRecipe ? "#e67e22" : "#2ecc71";

    if (proj.isWandOrStaff) {
      subtitle = "Wand & Staff Woodcraft";
      const clEval = await rollFacet("Core Resonance (Eff. CL)");
      const dcEval = await rollFacet("Focus Alignment (Save DC)");
      const chEval = await rollFacet("Charge Capacity");
      const coreObj = WAND_CORE_MATERIALS[proj.wandCore || "ash"] || WAND_CORE_MATERIALS.ash;
      const crystalObj = WAND_FOCUS_CRYSTALS[proj.wandCrystal || "quartz"] || WAND_FOCUS_CRYSTALS.quartz;
      const clVariance = clEval.tier >= 3 ? 2 : clEval.tier >= 1 ? 1 : clEval.tier <= -3 ? -1 : 0;
      const saveDcDelta10x = Math.max(-10, Math.min(20, dcEval.tier * 10));
      const bonusCharges = chEval.tier >= 3 ? (proj.wandForm === "staff" ? 2 : 5) : chEval.tier <= -3 ? (proj.wandForm === "staff" ? -1 : -5) : 0;

      createdItemData = buildWandOrStaffItemData(proj.baseItemData, {
        form: proj.wandForm || "wand",
        cl: proj.spellCl || 1,
        spellLevel: proj.spellLevel || 1,
        charges: proj.wandCharges || 50,
        core: coreObj,
        crystal: crystalObj,
        targetGp: proj.targetGp,
        saveDcDelta10x,
        clVariance,
        bonusCharges,
        is10x
      });
      headline = `${createdItemData.name} (${createdItemData.system.uses.value} Charges)`;
      summaryBullets = [
        `<strong>Effective CL:</strong> ${createdItemData.system.cl} (${clVariance >= 0 ? `+${clVariance}` : clVariance} variance)`,
        `<strong>Focus Alignment Save DC:</strong> ${saveDcDelta10x >= 0 ? `+${Math.round(saveDcDelta10x / (is10x ? 1 : 10))}` : Math.round(saveDcDelta10x / (is10x ? 1 : 10))}`,
        `<strong>Charges:</strong> ${createdItemData.system.uses.value} (${bonusCharges >= 0 ? `+${bonusCharges}` : bonusCharges} variance)`
      ];
    } else if (proj.isMasterVenom) {
      subtitle = "Venomcraft Distillation";
      const dcEval = await rollFacet("Venom Save DC");
      const virEval = await rollFacet("Toxicity & Virulence");
      const yieldEval = await rollFacet("Batch Yield");
      const vTier = VENOMCRAFT_TIERS[proj.venomTier || "standard"] || VENOMCRAFT_TIERS.standard;
      const vDel = VENOM_DELIVERY_MODS[proj.venomDelivery || "default"] || VENOM_DELIVERY_MODS.default;
      const bonusQty = ((gmConfig.enableAlchemyBatchYield !== false && yieldEval.tier >= 3) ? 1 : 0) + Math.max(0, Number(buffInfo.batchYieldBonus || 0));
      const saveDcShift = Math.round(((vTier.saveDcBonus10x || 0) + (dcEval.tier * 10)) / (is10x ? 1 : 10));

      createdItemData = foundry.utils.deepClone(proj.baseItemData);
      const delTag = vDel.tag ? ` [${vDel.tag}]` : "";
      createdItemData.name = `${vTier.prefix}${app._cleanBaseItemName(createdItemData.name)}${delTag}`.trim();
      createdItemData.system = createdItemData.system || {};
      createdItemData.system.quantity = 1 + bonusQty;
      createdItemData.system.identified = true;
      if (createdItemData.system.price && typeof createdItemData.system.price === "object") {
        createdItemData.system.price.base = Math.round(proj.targetGp);
        createdItemData.system.price.unit = "gp";
      } else {
        createdItemData.system.price = Math.round(proj.targetGp);
      }
      const acts = getActionsList(createdItemData.system.actions);
      for (const act of acts) {
        if (act.save?.dc !== undefined && saveDcShift !== 0) {
          const cur = Number(act.save.dc);
          if (Number.isFinite(cur) && cur > 0) act.save.dc = String(cur + saveDcShift);
        }
      }
      const vNotes = `
        <hr/>
        <h3>Master Venomcraft Formulation (${vTier.shortLabel})</h3>
        <ul>
          <li><strong>Save DC Modifier:</strong> ${saveDcShift >= 0 ? `+${saveDcShift}` : saveDcShift} · <strong>Virulence:</strong> Tier ${fmtTier(virEval.tier)}</li>
          <li><strong>Tier Effect:</strong> ${vTier.summary}</li>
          ${vDel.tag ? `<li><strong>${vDel.tag}:</strong> ${vDel.effect}</li>` : ""}
          ${bonusQty ? "<li><strong>Rich Extraction:</strong> Yielded +1 Bonus Dose.</li>" : ""}
        </ul>
      `;
      createdItemData.system.description = createdItemData.system.description || {};
      createdItemData.system.description.value = `${createdItemData.system.description.value || ""}${vNotes}`;
      headline = `${createdItemData.name}${bonusQty ? ` (×${1 + bonusQty} Doses)` : ""}`;
      summaryBullets = [
        `<strong>Venomcraft Tier:</strong> ${vTier.shortLabel}${vDel.tag ? ` · ${vDel.tag}` : ""}`,
        `<strong>Save DC Shift:</strong> ${saveDcShift >= 0 ? `+${saveDcShift}` : saveDcShift} · <strong>Virulence:</strong> Tier ${fmtTier(virEval.tier)}`,
        `<strong>Batch Yield:</strong> ${1 + bonusQty} dose${1 + bonusQty > 1 ? "s" : ""}`
      ];
    } else if (proj.isHearthRecipe) {
      subtitle = "Hearth & Provisions";
      const flavorEval = await rollFacet("Flavor & Sustenance");
      const yieldEval = await rollFacet("Portion Yield");
      const bp = proj.baseItemData || {};
      const bonusPortion = yieldEval.tier >= 3 ? 1 : 0;
      const qWord = flavorEval.tier >= 3 ? "Masterwork " : flavorEval.tier <= -2 ? "Charred " : "";
      const cleanMealName = String(bp.name || proj.name).replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF]+\s*/u, "").trim();
      createdItemData = {
        name: `${qWord}${cleanMealName}`,
        type: "consumable",
        img: bp.img || "icons/svg/item-bag.svg",
        system: {
          subType: "food",
          quantity: 1 + bonusPortion,
          price: { base: Math.round(bp.targetPrice || proj.targetGp || 15), unit: "gp" },
          weight: { value: Number(bp.weight || 1) },
          identified: true,
          description: { value: `<p><strong>Hearth Buff Meal (${qWord.trim() || "Hearty"} Quality):</strong> ${bp.hearthDesc || ""}</p>` }
        }
      };
      headline = `${createdItemData.name}${bonusPortion ? " (×2 Portions)" : ""}`;
      summaryBullets = [
        `<strong>Culinary Quality:</strong> Tier ${fmtTier(flavorEval.tier)}`,
        `<strong>Portions:</strong> ${1 + bonusPortion}`
      ];
    } else if (proj.isBrewPotion) {
      subtitle = "Alchemical Potion Brewing";
      const potEval = await rollFacet("Potency & Healing");
      const dcEval = await rollFacet("Save DC & Concentration");
      const yieldEval = await rollFacet("Batch Yield & Stability");
      const tierObj = ALCHEMY_POTENCY_TIERS[proj.alchemyTier || "standard"] || ALCHEMY_POTENCY_TIERS.standard;
      const infObjs = (proj.alchemyInfusions || []).map(k => ALCHEMY_INFUSIONS[k]).filter(Boolean);
      const bonusQty = ((gmConfig.enableAlchemyBatchYield !== false && yieldEval.tier >= 3) ? 1 : 0) + Math.max(0, Number(buffInfo.batchYieldBonus || 0));
      const saveDcDelta10x = Math.max(-20, Math.min(30, dcEval.tier * 10));
      const potencyFlatBonus = Math.round(potEval.tier * (is10x ? 5 : 1));
      const qualityNote = yieldEval.tier <= -3 ? "Unstable / Diluted Batch (shorter shelf life)." : bonusQty ? "Rich Distillation yielded +1 Bonus Dose." : "Cleanly distilled.";

      createdItemData = buildSpellConsumableItemData(proj.baseItemData, {
        mode: "potion",
        cl: proj.spellCl || 1,
        spellLevel: proj.spellLevel || 1,
        tradition: "alchemical",
        tierObj,
        modTags: infObjs.map(i => i.tag),
        modEffects: infObjs.map(i => `<strong>${i.tag}:</strong> ${i.effect}`),
        targetGp: proj.targetGp,
        saveDcDelta10x,
        potencyFlatBonus,
        quantity: 1 + bonusQty,
        is10x,
        craftSummaryHtml: `<div><em>${qualityNote}</em></div>`
      });
      headline = `${createdItemData.name}${bonusQty ? ` (×${1 + bonusQty} Batch)` : ""}`;
      summaryBullets = [
        `<strong>Potency:</strong> Tier ${fmtTier(potEval.tier)} (${potencyFlatBonus >= 0 ? `+${potencyFlatBonus}` : potencyFlatBonus} flat potency)`,
        `<strong>Save DC Shift:</strong> ${saveDcDelta10x >= 0 ? `+${Math.round(saveDcDelta10x / (is10x ? 1 : 10))}` : Math.round(saveDcDelta10x / (is10x ? 1 : 10))}`,
        `<strong>Batch Yield:</strong> ${1 + bonusQty} dose${1 + bonusQty > 1 ? "s" : ""} — ${qualityNote}`
      ];
    } else if (proj.isScribeScroll) {
      subtitle = "Calligraphy Scroll Scribing";
      const dcEval = await rollFacet("Ink Resonance (Save DC)");
      const clEval = await rollFacet("Weave Precision (Eff. CL)");
      const flEval = await rollFacet("Flourish & Vellum Efficiency");
      const tierObj = CALLIGRAPHY_SCROLL_TIERS[proj.scrollTier || "standard"] || CALLIGRAPHY_SCROLL_TIERS.standard;
      const flObjs = (proj.scrollFlourishes || []).map(k => CALLIGRAPHY_FLOURISHES[k]).filter(Boolean);
      const hasTwin = (proj.scrollFlourishes || []).includes("twin_scribe");
      const bonusCharge = flEval.tier >= 3 ? 1 : 0;
      const totalUses = (hasTwin ? 2 : 1) + bonusCharge;
      const saveDcDelta10x = Math.max(-10, Math.min(20, dcEval.tier * 10));
      const clVariance = clEval.tier >= 3 ? 2 : clEval.tier >= 1 ? 1 : clEval.tier <= -3 ? -1 : 0;
      const effNote = bonusCharge ? "Masterful Calligraphy inscribed +1 Bonus Charge." : "Cleanly inscribed on prepared vellum.";

      createdItemData = buildSpellConsumableItemData(proj.baseItemData, {
        mode: "scroll",
        cl: proj.spellCl || 1,
        spellLevel: proj.spellLevel || 1,
        tradition: proj.scrollTradition || "arcane",
        tierObj,
        modTags: flObjs.map(f => f.tag),
        modEffects: flObjs.map(f => `<strong>${f.tag}:</strong> ${f.effect}`),
        targetGp: proj.targetGp,
        saveDcDelta10x,
        clVariance,
        quantity: 1,
        usesOverride: totalUses,
        is10x,
        craftSummaryHtml: `<div><em>${effNote}</em></div>`
      });
      headline = `${createdItemData.name}${totalUses > 1 ? ` (${totalUses} Charges)` : ""}`;
      summaryBullets = [
        `<strong>Effective CL:</strong> ${Math.max(1, (proj.spellCl || 1) + clVariance)} (${clVariance >= 0 ? `+${clVariance}` : clVariance} variance)`,
        `<strong>Ink Resonance Save DC:</strong> ${saveDcDelta10x >= 0 ? `+${Math.round(saveDcDelta10x / (is10x ? 1 : 10))}` : Math.round(saveDcDelta10x / (is10x ? 1 : 10))}`,
        `<strong>Scroll Charges:</strong> ${totalUses} — ${effNote}`
      ];
    } else {
      // Enhanced / Standard / Arcane-Infused Alchemical Item from Recipe Bench
      const potEval = await rollFacet("Alchemical Potency");
      const dcEval = await rollFacet("Save DC & Reactivity");
      const yieldEval = await rollFacet("Batch Yield & Stability");
      const tierObj = ALCHEMY_POTENCY_TIERS[proj.alchemyTier || "standard"] || ALCHEMY_POTENCY_TIERS.standard;
      const infObjs = (proj.alchemyInfusions || []).map(k => ALCHEMY_INFUSIONS[k]).filter(Boolean);
      const bonusQty = ((gmConfig.enableAlchemyBatchYield !== false && yieldEval.tier >= 3) ? 1 : 0) + Math.max(0, Number(buffInfo.batchYieldBonus || 0));
      const extraDice = (tierObj.extraDice || 0) + (potEval.tier >= 4 ? 1 : 0);
      const flatPotBonus = Math.round((potEval.tier * (is10x ? 5 : 1)) + (tierObj.splashBonus10x ? Math.round(tierObj.splashBonus10x / (is10x ? 1 : 10)) : 0));
      const saveDcShift = Math.round(((tierObj.saveDcBonus10x || 0) + (dcEval.tier * 10)) / (is10x ? 1 : 10));

      createdItemData = foundry.utils.deepClone(proj.baseItemData);
      const infTagStr = infObjs.length ? ` [${infObjs.map(i => i.tag).join(", ")}]` : "";
      const qPrefix = tierObj.prefix || (potEval.tier >= 3 ? "Potent " : potEval.tier <= -2 ? "Diluted " : "");
      createdItemData.name = `${qPrefix}${app._cleanBaseItemName(createdItemData.name)}${infTagStr}`.trim();
      createdItemData.system = createdItemData.system || {};
      createdItemData.system.quantity = 1 + bonusQty;
      createdItemData.system.identified = true;
      if (createdItemData.system.price && typeof createdItemData.system.price === "object") {
        createdItemData.system.price.base = Math.round(proj.targetGp);
        createdItemData.system.price.unit = "gp";
      } else {
        createdItemData.system.price = Math.round(proj.targetGp);
      }

      const acts = getActionsList(createdItemData.system.actions);
      for (const act of acts) {
        if (Array.isArray(act.damage?.parts)) {
          for (const part of act.damage.parts) {
            if (typeof part === "object" && part.formula) {
              part.formula = scaleAlchemicalDiceFormula(part.formula, { extraDice, flatBonus: flatPotBonus });
            }
          }
        }
        if (act.save?.dc !== undefined && saveDcShift !== 0) {
          const cur = Number(act.save.dc);
          if (Number.isFinite(cur) && cur > 0) act.save.dc = String(cur + saveDcShift);
        }
      }

      const alchNotes = `
        <hr/>
        <h3>Master Alchemy Formulation (${tierObj.shortLabel})</h3>
        <ul>
          <li><strong>Potency Scaling:</strong> ${extraDice > 0 ? `+${extraDice} damage/effect dice` : "Base dice"}, ${flatPotBonus >= 0 ? `+${flatPotBonus}` : flatPotBonus} flat potency/splash.</li>
          <li><strong>Save DC Modifier:</strong> ${saveDcShift >= 0 ? `+${saveDcShift}` : saveDcShift} · <strong>Duration:</strong> ${tierObj.durationMult}×</li>
          ${infObjs.map(i => `<li><strong>${i.tag} Infusion:</strong> ${i.effect}</li>`).join("")}
          ${bonusQty ? "<li><strong>Batch Bonus:</strong> Yielded +1 extra flask/dose.</li>" : ""}
        </ul>
      `;
      createdItemData.system.description = createdItemData.system.description || {};
      createdItemData.system.description.value = `${createdItemData.system.description.value || ""}${alchNotes}`;
      createdItemData.flags = createdItemData.flags || {};
      createdItemData.flags[MODULE_ID] = { ...(createdItemData.flags[MODULE_ID] || {}), alchemyTier: tierObj.id, alchemyInfusions: proj.alchemyInfusions || [], is10xScaled: is10x };

      headline = `${createdItemData.name}${bonusQty ? ` (×${1 + bonusQty} Batch)` : ""}`;
      summaryBullets = [
        `<strong>Alchemical Tier:</strong> ${tierObj.shortLabel}${extraDice ? ` (+${extraDice} dice)` : ""}`,
        `<strong>Potency / Save DC:</strong> ${flatPotBonus >= 0 ? `+${flatPotBonus}` : flatPotBonus} potency · ${saveDcShift >= 0 ? `+${saveDcShift}` : saveDcShift} Save DC`,
        `<strong>Batch Yield:</strong> ${1 + bonusQty} flask${1 + bonusQty > 1 ? "s" : ""}`
      ];
    }

    createdItemData.flags = createdItemData.flags || {};
    const avgAlchemyTier = facetBreakdown.length > 0
      ? Math.round(facetBreakdown.reduce((a, f) => a + f.tier, 0) / facetBreakdown.length)
      : 0;
    createdItemData.flags[MODULE_ID] = {
      ...(createdItemData.flags[MODULE_ID] || {}),
      varianceProfile: buildVarianceProfile({
        source: proj.isScribeScroll ? `Scribed by ${actor.name}` : proj.isWandOrStaff ? `Carved by ${actor.name}` : proj.isMasterVenom ? `Distilled by ${actor.name}` : `Brewed by ${actor.name}`,
        overallTier: avgAlchemyTier,
        facets: facetBreakdown.map(fr => ({
          label: fr.label,
          value: `Tier ${fmtTier(fr.tier)}`,
          tier: fr.tier
        }))
      })
    };

    await actor.createEmbeddedDocuments("Item", [createdItemData]);
    projects.splice(idx, 1);
    await actor.setFlag(MODULE_ID, "craftingProjects", projects);

    const rollsHtml = facetBreakdown.map(fr => `
      <div style="display:flex; justify-content:space-between; border-bottom:1px dashed #eceff4; padding:1px 0;">
        <span><strong>${fr.label}</strong>${fr.isNatBoon ? boonMark : fr.isNatFlaw ? flawMark : ""}</span>
        <span><code style="background:#f1f2f6; padding:1px 4px; border-radius:3px;">d200(${fr.dieRes}) + ${totalMod} = ${fr.total}</code> <strong style="color:${fr.tier < 0 ? "#c0392b" : "#27ae60"};">Tier ${fmtTier(fr.tier)}</strong></span>
      </div>
    `).join("");

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="aeris-craft-completion-card" style="border:1px solid ${cardAccent}; border-radius:6px; overflow:hidden; background:#fff; font-family:var(--font-primary); box-shadow:0 2px 6px rgba(0,0,0,0.15);">
          <div style="background:linear-gradient(135deg, #2f3542, #1e272e); color:#fff; padding:8px 10px; display:flex; align-items:center; gap:8px;">
            <img src="${createdItemData.img || "icons/svg/acid.svg"}" width="32" height="32" style="border-radius:4px;" />
            <div>
              <strong style="font-size:1.05em; display:block;">${headline}</strong>
              <span style="font-size:0.75em; color:#dfe4ea;">${subtitle} by ${actor.name}</span>
            </div>
          </div>
          <div style="padding:8px 10px; font-size:0.82em; color:#2f3542;">
            <ul style="margin:0 0 6px 16px; padding:0;">${summaryBullets.map(b => `<li>${b}</li>`).join("")}</ul>
            <div style="border:1px solid #d1d8e0; border-radius:4px; padding:4px 6px; font-size:0.9em;">
              <div style="font-weight:700; margin-bottom:2px;">Independent Roll Variance (vs DC ${proj.dc})</div>
              ${rollsHtml}
            </div>
          </div>
        </div>
      `
    });

    ui.notifications.info(`Completed: ${headline}`);
    app.render();
    return;
  }

  if (proj.isCustomRecipe) {
    const bp = proj.baseItemData || {};
    const cleanName = String(bp.name || proj.name || "Crafted Item").replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF]+\s*/u, "").trim();
    const lockedDisc = app._resolveProjectDiscipline(proj);
    const buffInfo = app._getActorBuffModifiers(proj.disciplineType || lockedDisc.type);
    const gmConfigCustom = getWorkshopGmConfig();
    const is10xCustom = Boolean(getSafeSetting("enable10xGranularity", true));
    const customMod = lockedDisc.mod + buffInfo.totalCheckMod;
    let rawCustomDesc = bp.description || `Custom artisan creation crafted by ${actor.name}.`;
    const customFacetBreakdown = [];
    const rollCustomFacet = async (label) => {
      const r = await new Roll("1d200 + @mod", { mod: customMod }).evaluate();
      const dieRes = r.terms[0]?.results?.[0]?.result ?? (r.total - customMod);
      const mos = r.total - proj.dc;
      let tier = mos >= 0
        ? Math.min(4, Math.max(1, Math.ceil((mos + 1) / (gmConfigCustom.successStepMos || 50))))
        : Math.max(-4, -Math.ceil(Math.abs(mos) / (gmConfigCustom.failureStepMof || 40)));
      const mult = 1.0 + (tier * 0.0625);
      customFacetBreakdown.push({ label, dieRes, total: r.total, tier });
      return { tier, mult, dieRes, total: r.total };
    };
    const textVarRes = await applyWondrousTextVariance(rawCustomDesc, rollCustomFacet, { is10x: is10xCustom, alreadyScaled: false });
    if (textVarRes.applied.length > 0) {
      rawCustomDesc = textVarRes.html;
    }
    const avgCustomTier = customFacetBreakdown.length > 0
      ? Math.round(customFacetBreakdown.reduce((a, f) => a + f.tier, 0) / customFacetBreakdown.length)
      : 0;
    const createdCustom = {
      name: cleanName,
      type: bp.itemType || bp.type || "loot",
      img: bp.img || "icons/svg/item-bag.svg",
      system: {
        subType: bp.subType || "gear",
        quantity: 1,
        price: { base: Number(bp.basePrice || bp.targetPrice || proj.targetGp || 10), unit: "gp" },
        weight: { value: Number(bp.weight || 1) },
        identified: true,
        description: { value: rawCustomDesc.includes("<") ? rawCustomDesc : `<p>${rawCustomDesc}</p>` }
      },
      ...(customFacetBreakdown.length > 0 ? {
        flags: {
          [MODULE_ID]: {
            varianceProfile: buildVarianceProfile({
              source: `Crafted by ${actor.name}`,
              overallTier: avgCustomTier,
              facets: customFacetBreakdown.map(fr => ({ label: fr.label, value: `Tier ${fmtTier(fr.tier)}`, tier: fr.tier }))
            })
          }
        }
      } : {})
    };
    await actor.createEmbeddedDocuments("Item", [createdCustom]);
    projects.splice(idx, 1);
    await actor.setFlag(MODULE_ID, "craftingProjects", projects);
    const varSummary = textVarRes.applied.length > 0
      ? `<ul style="margin:4px 0 0 16px; font-size:0.85em;">${textVarRes.applied.map(a => `<li><strong>${a.label}:</strong> ${a.baseDisplay} → <strong>${a.rolledDisplay}</strong> (Tier ${fmtTier(a.tier)})</li>`).join("")}</ul>`
      : "";
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="pf1 chat-card" style="padding:8px;"><strong>Custom Recipe Completed:</strong> ${actor.name} finished crafting <strong>${cleanName}</strong> (${formatGp(createdCustom.system.price.base)} GP).${varSummary}</div>`
    });
    ui.notifications.info(`Completed custom recipe: ${cleanName}`);
    app.render();
    return;
  }

  if (proj.isRefining) {
    const refinedItem = {
      name: String(proj.baseItemData.name || "").replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]+\s*/u, "").replace(" (Refining)", "").trim(),
      type: "loot",
      img: proj.baseItemData.img,
      system: { quantity: 1, price: proj.baseItemData.targetPrice || 50, weight: { value: proj.baseItemData.weight || 2.0 } }
    };
    await actor.createEmbeddedDocuments("Item", [refinedItem]);
    projects.splice(idx, 1);
    await actor.setFlag(MODULE_ID, "craftingProjects", projects);

    const refineCardHtml = `
      <div style="border:1px solid #747d8c; border-radius:6px; overflow:hidden; background:#fff; font-family:var(--font-primary); box-shadow:0 2px 5px rgba(0,0,0,0.15);">
        <div style="background:linear-gradient(135deg, #2f3542, #1e272e); color:#fff; padding:6px 10px; display:flex; align-items:center; gap:8px;">
          <img src="${refinedItem.img}" width="28" height="28" style="border-radius:3px;" />
          <div>
            <strong style="font-size:1.05em; display:block;">${refinedItem.name}</strong>
            <span style="font-size:0.75em; color:#bdc3c7;">Artisan Material Refining Complete</span>
          </div>
        </div>
        <div style="padding:8px; font-size:0.85em; color:#333;">
          <p style="margin:0 0 4px 0;"><strong>${actor.name}</strong> treated and refined raw stock into high-grade material.</p>
          <div style="background:#f1f2f6; padding:4px 8px; border-radius:4px; font-size:0.8em; display:flex; justify-content:space-between;">
            <span><strong>Appraised Value:</strong> ${getItemPrice(refinedItem)} GP</span>
            <span><strong>Weight:</strong> ${refinedItem.system.weight.value} lbs</span>
          </div>
        </div>
      </div>
    `;
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: refineCardHtml
    });

    ui.notifications.info(`Successfully refined ${refinedItem.name}`);
    app.render();
    return;
  }

  if (proj.isToolBlueprint) {
    const lockedDisc = app._resolveProjectDiscipline(proj);
    const buffInfo = app._getActorBuffModifiers(proj.disciplineType || lockedDisc.type);
    const gmConfig = getWorkshopGmConfig();
    const totalMod = lockedDisc.mod + buffInfo.totalCheckMod;
    const shifts = proj.shiftsLogged || [];

    const inspectRoll = await new Roll("1d200 + @mod", { mod: totalMod }).evaluate();
    const dieRes = inspectRoll.terms[0]?.results?.[0]?.result ?? (inspectRoll.total - totalMod);
    const mos = inspectRoll.total - proj.dc;
    const isNatBoon = gmConfig.flawBoonEnabled && dieRes >= (buffInfo.boonThreshold || 191);
    const isNatFlaw = gmConfig.flawBoonEnabled && dieRes <= 10;
    let rollTier = mos >= 0
      ? Math.min(4, Math.max(1, Math.ceil((mos + 1) / (gmConfig.successStepMos || 50))))
      : Math.max(-4, -Math.ceil(Math.abs(mos) / (gmConfig.failureStepMof || 40)));
    if (isNatBoon) rollTier = Math.min(4, Math.max(1, rollTier) + 1);
    if (isNatFlaw) rollTier = Math.max(-4, Math.min(-1, rollTier) - 1);

    const shiftAvg = shifts.length > 0
      ? shifts.reduce((a, s) => a + (Number.isFinite(s.shiftTier) ? s.shiftTier : 1), 0) / shifts.length
      : rollTier;
    let finalTier = Math.round((rollTier * 0.65) + (shiftAvg * 0.35));
    if (finalTier === 0) finalTier = rollTier >= 0 ? 1 : -1;

    const bp = proj.baseItemData;
    const tradeKey = bp.toolTradeKey || proj.disciplineType || "general";
    let achievedTier = bp.toolTier || "standard";
    let outcomeNote = "Crafted cleanly to full workshop specifications.";

    if (achievedTier === "magic" && finalTier <= -2) {
      achievedTier = "masterwork";
      outcomeNote = "Rough arcane calibration prevented Runeforged resonance — finished as a Masterwork tool instead.";
    } else if (achievedTier === "masterwork" && finalTier <= -2) {
      achievedTier = "standard";
      outcomeNote = "Rough craftsmanship prevented true Masterwork precision — finished as a Standard tool instead.";
    } else if (achievedTier === "standard" && finalTier >= 4) {
      achievedTier = "masterwork";
      outcomeNote = "Exceptional craftsmanship elevated this tool to genuine Masterwork (+20) quality.";
    }

    const baseToolLabel = String(bp.toolDisplayName || proj.name).replace(/^(Masterwork|Runeforged)\s+/i, "");
    const finalToolName = achievedTier === "magic"
      ? `Runeforged ${baseToolLabel}`
      : achievedTier === "masterwork"
        ? `Masterwork ${baseToolLabel}`
        : baseToolLabel;
    const tierDesc = achievedTier === "magic"
      ? "Magical Runeforged (+50 check bonus, 1.25× crafting speed)"
      : achievedTier === "masterwork"
        ? "Masterwork (+20 check bonus, unlocks Masterwork crafting)"
        : "Standard (unlocks trade crafting)";

    const isPatchKit = Boolean(bp.isFieldPatchKit);
    const createdTool = isPatchKit ? {
      name: "Field Patch Kit / Whetstone",
      type: "loot",
      img: bp.img || "icons/tools/smithing/stone-whetstone-grey.webp",
      system: {
        subType: "gear",
        quantity: finalTier >= 3 ? 7 : 5,
        price: { base: 1, unit: "gp" },
        weight: { value: 0.2 },
        identified: true,
        description: {
          value: `<p>${bp.toolDesc || "Compact dungeon maintenance supply for 5-Minute Field Patches (suppresses Combat Wear Marks temporarily)."}</p><p><em>${outcomeNote}</em></p>`
        }
      },
      flags: {
        [MODULE_ID]: {
          isFieldPatchKit: true,
          is10xScaled: true,
          disable10xSheet: true,
          disable10xCard: true
        }
      }
    } : {
      name: finalToolName,
      type: "loot",
      img: bp.img || "icons/tools/smithing/hammer-sledge-steel-grey.webp",
      system: {
        subType: "gear",
        quantity: 1,
        masterwork: achievedTier !== "standard",
        price: { base: bp.targetPrice || 25, unit: "gp" },
        weight: { value: bp.weight || 4 },
        identified: true,
        description: {
          value: `<p>${bp.toolDesc || ""}</p><p><strong>Workshop Tier:</strong> ${tierDesc}.</p><p><em>${outcomeNote}</em></p>`
        }
      },
      flags: {
        [MODULE_ID]: {
          artisanTrade: tradeKey,
          toolTier: achievedTier,
          is10xScaled: true,
          disable10xSheet: true,
          disable10xCard: true
        }
      }
    };

    await actor.createEmbeddedDocuments("Item", [createdTool]);
    projects.splice(idx, 1);
    await actor.setFlag(MODULE_ID, "craftingProjects", projects);

    const toolCardHtml = `
      <div class="aeris-craft-completion-card" style="border:1px solid #747d8c; border-radius:6px; overflow:hidden; background:#fff; font-family:var(--font-primary); box-shadow:0 2px 5px rgba(0,0,0,0.15);">
        <div style="background:linear-gradient(135deg, #2f3542, #1e272e); color:#fff; padding:8px 10px; display:flex; align-items:center; gap:8px;">
          <img src="${createdTool.img}" width="30" height="30" style="border-radius:4px;" />
          <div>
            <strong style="font-size:1.05em; display:block;">${createdTool.name}</strong>
            <span style="font-size:0.75em; color:#dfe4ea;">Artisan Tool Forging Complete by ${actor.name}</span>
          </div>
        </div>
        <div style="padding:8px 10px; font-size:0.82em; color:#2f3542;">
          <div style="background:#f1f2f6; padding:6px; border-radius:4px; margin-bottom:6px;">
            <div><strong>Tool Tier:</strong> <span style="color:${finalTier < 0 ? "#c0392b" : "#27ae60"}; font-weight:700;">${tierDesc}</span></div>
            <div><strong>Inspection Roll:</strong> <code>1d200(${dieRes}) + ${totalMod} = ${inspectRoll.total}</code> vs DC ${proj.dc} (Tier ${fmtTier(finalTier)})${isNatBoon ? boonMark : isNatFlaw ? flawMark : ""}</div>
          </div>
          <p style="margin:0; font-size:0.9em; color:#495057;">${outcomeNote}</p>
        </div>
      </div>
    `;
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: toolCardHtml
    });

    ui.notifications.info(`Completed crafting tool: ${createdTool.name}`);
    app.render();
    return;
  }

  const itemData = foundry.utils.deepClone(proj.baseItemData);
  const isWeapon = itemData.type === "weapon";
  const isArmor = itemData.type === "armor" || itemData.system?.armor !== undefined;
  const mat = SPECIAL_MATERIALS[proj.material] || SPECIAL_MATERIALS.base;
  const actionsList = getActionsList(itemData.system?.actions);

  const tagsList = [];
  const identifiedTraits = [];
  const facetRollBreakdown = [];

  const gmConfig = getWorkshopGmConfig();
  const requireTrade = gmConfig.requireTradeForMagicCrafting !== false;
  const lockedDisc = app._resolveProjectDiscipline(proj);
  const tradeType = (proj.isMagic || (proj.isWondrous && !proj.isWondrousCrossover)) ? "magic" : (proj.disciplineType || lockedDisc.type);
  const buffInfo = app._getActorBuffModifiers(tradeType);
  const spellcraft = app._getSpellcraftSkill();

  // Under Backing-Trade Magic Crafting, the backing Craft/Profession skill drives the roll (Spellcraft is a scaling gate).
  const facetMod = (requireTrade
    ? lockedDisc.mod
    : (proj.isMagic
      ? Math.max(lockedDisc.mod, spellcraft.mod)
      : (proj.isWondrous && !proj.isWondrousCrossover)
        ? (buffInfo.activeAbilities?.some(a => /master\s*craftsman/i.test(a)) ? Math.max(lockedDisc.mod, spellcraft.mod) : spellcraft.mod)
        : lockedDisc.mod)) + buffInfo.totalCheckMod;

  const maxTierCap = proj.limitBreakApplied ? 5 : 4;
  const minTierCap = proj.limitBreakApplied ? -5 : -4;
  const tierStepMult = proj.limitBreakApplied ? 0.07 : 0.0625;
  const independentFacetsOn = gmConfig.enableIndependentFacets !== false;
  const cfgOwnWeight = Math.min(0.95, Math.max(0.1, Number(gmConfig.facetOwnRollWeight ?? 65) / 100));

  const shifts = proj.shiftsLogged || [];
  const totalShifts = shifts.length;
  const rollPseudoPhase = async (phaseLabel) => {
    const pr = await new Roll("1d200 + @mod", { mod: facetMod }).evaluate();
    const dieRes = pr.terms[0]?.results?.[0]?.result ?? (pr.total - facetMod);
    const mos = pr.total - proj.dc;
    const isNatBoon = gmConfig.flawBoonEnabled && dieRes >= (buffInfo.boonThreshold || 191);
    const isNatFlaw = gmConfig.flawBoonEnabled && dieRes <= 10;
    const sStep = gmConfig.successStepMos || 50;
    const fStep = gmConfig.failureStepMof || 40;
    let shiftTier = mos >= 0
      ? Math.min(maxTierCap, Math.max(1, Math.ceil((mos + 1) / sStep)))
      : Math.max(minTierCap, -Math.ceil(Math.abs(mos) / fStep));
    if (isNatBoon) shiftTier = Math.min(maxTierCap, Math.max(1, shiftTier) + 1);
    if (isNatFlaw) shiftTier = Math.max(minTierCap, Math.min(-1, shiftTier) - 1);
    return { phaseLabel, roll: pr.total, dieRes, mos, shiftTier, isNatBoon, isNatFlaw, isPseudo: true };
  };

  let phase1 = [];
  let phase2 = [];
  let phase3 = [];
  if (totalShifts >= 3) {
    const cut1 = Math.floor(totalShifts / 3);
    const cut2 = Math.floor((totalShifts * 2) / 3);
    phase1 = shifts.slice(0, cut1);
    phase2 = shifts.slice(cut1, cut2);
    phase3 = shifts.slice(cut2);
  } else if (totalShifts === 2) {
    phase1 = [shifts[0]];
    phase2 = [await rollPseudoPhase("Auto-Stage 2: Shaping & Geometry")];
    phase3 = [shifts[1]];
  } else if (totalShifts === 1) {
    phase1 = [await rollPseudoPhase("Auto-Stage 1: Material Prep")];
    phase2 = [await rollPseudoPhase("Auto-Stage 2: Shaping & Balance")];
    phase3 = [shifts[0]];
  } else {
    phase1 = [await rollPseudoPhase("Auto-Stage 1: Material Prep")];
    phase2 = [await rollPseudoPhase("Auto-Stage 2: Shaping & Balance")];
    phase3 = [await rollPseudoPhase("Auto-Stage 3: Finishing & Honing")];
  }

  const getPhaseAvgTier = (phaseArr) => {
    if (!phaseArr || phaseArr.length === 0) return null;
    return phaseArr.reduce((acc, s) => {
      if (Number.isFinite(s.shiftTier)) return acc + s.shiftTier;
      return acc + (s.mos >= 0 ? Math.max(1, Math.ceil((s.mos + 1) / (gmConfig.successStepMos || 50))) : -Math.max(1, Math.ceil(Math.abs(s.mos) / (gmConfig.failureStepMof || 40))));
    }, 0) / phaseArr.length;
  };

  const rollIndependentFacet = async (label, phaseArr) => {
    const phaseAvg = getPhaseAvgTier(phaseArr);
    if (!independentFacetsOn && phaseAvg !== null) {
      let tier = Math.round(phaseAvg) + Number(buffInfo.tierBias || 0);
      if (tier === 0) tier = phaseAvg >= 0 ? 1 : -1;
      tier = Math.max(minTierCap, Math.min(maxTierCap, tier));
      const p0 = phaseArr[0];
      facetRollBreakdown.push({
        label: `${label}${p0?.isPseudo ? " (Auto-Stage)" : ""}`,
        dieRes: p0?.dieRes ?? 0,
        total: p0?.roll ?? 0,
        mos: p0?.mos ?? 0,
        tier,
        isNatBoon: Boolean(p0?.isNatBoon),
        isNatFlaw: Boolean(p0?.isNatFlaw)
      });
      return { mult: 1.0 + (tier * tierStepMult), tier, isNatBoon: Boolean(p0?.isNatBoon), isNatFlaw: Boolean(p0?.isNatFlaw), rollTotal: p0?.roll ?? 0, dieRes: p0?.dieRes ?? 0 };
    }

    const r = await new Roll("1d200 + @mod", { mod: facetMod }).evaluate();
    const dieRes = r.terms[0]?.results?.[0]?.result ?? (r.total - facetMod);
    const mos = r.total - proj.dc;
    const isNatBoon = gmConfig.flawBoonEnabled && dieRes >= (buffInfo.boonThreshold || 191);
    const isNatFlaw = gmConfig.flawBoonEnabled && dieRes <= 10;

    const sStep = gmConfig.successStepMos || 50;
    const fStep = gmConfig.failureStepMof || 40;
    let ownTier = mos >= 0
      ? Math.min(maxTierCap, Math.max(1, Math.ceil((mos + 1) / sStep)))
      : Math.max(minTierCap, -Math.ceil(Math.abs(mos) / fStep));
    if (isNatBoon) ownTier = Math.min(maxTierCap, Math.max(1, ownTier) + 1);
    if (isNatFlaw) ownTier = Math.max(minTierCap, Math.min(-1, ownTier) - 1);

    const ownWeight = totalShifts >= 3 ? cfgOwnWeight : 0.72;
    const blended = phaseAvg === null ? ownTier : ((ownTier * ownWeight) + (phaseAvg * (1 - ownWeight)));

    let tier = Math.round(blended) + Number(buffInfo.tierBias || 0);
    if (tier === 0) tier = blended >= 0 ? 1 : -1;
    tier = Math.max(minTierCap, Math.min(maxTierCap, tier));

    const mult = 1.0 + (tier * tierStepMult);
    facetRollBreakdown.push({
      label,
      dieRes,
      total: r.total,
      mos,
      tier,
      isNatBoon,
      isNatFlaw
    });

    return { mult, tier, isNatBoon, isNatFlaw, rollTotal: r.total, dieRes };
  };

  // Dedicated completion branch for Wondrous / Rings / Rods / Misc Magic Items
  if (proj.isWondrous) {
    const is10x = Boolean(getSafeSetting("enable10xGranularity", true));
    const scanNumeric = gmConfig.enableWondrousNumericVariance !== false;
    const alreadyScaled = itemData.flags?.[MODULE_ID]?.is10xScaled === true;

    const stabilityEval = await rollIndependentFacet("Aetheric Stability (HP)", phase1);
    const weightEval = await rollIndependentFacet("Arcane Mass (Weight)", phase2);
    const rolledTiers = [stabilityEval.tier, weightEval.tier];
    const variedNotes = [];

    const rawChanges = itemData.system?.changes;
    const changesList = Array.isArray(rawChanges)
      ? rawChanges
      : rawChanges?.contents
        ? rawChanges.contents
        : (rawChanges && typeof rawChanges === "object" ? Object.values(rawChanges) : []);
    if (scanNumeric && changesList.length > 0) {
      for (let cIdx = 0; cIdx < changesList.length; cIdx++) {
        const ch = changesList[cIdx];
        if (!ch || typeof ch.formula !== "string") continue;
        const trimmed = ch.formula.trim();
        const numMatch = trimmed.match(/^([+-]?\d+(?:\.\d+)?)$/);
        if (!numMatch) continue;

        const rawVal = Number(numMatch[1]);
        if (!Number.isFinite(rawVal) || rawVal === 0) continue;

        const targetLabel = String(ch.target || ch.subTarget || `Bonus #${cIdx + 1}`).replace(/^(skill\.|ability\.|save\.)/i, "").toUpperCase();
        const cEval = await rollIndependentFacet(`Stat Bonus (${targetLabel})`, phase3);
        rolledTiers.push(cEval.tier);

        const baseScaled = (is10x && !alreadyScaled && Math.abs(rawVal) < 20) ? rawVal * 10 : rawVal;
        const variedVal = rawVal > 0
          ? Math.max(1, Math.round(baseScaled * cEval.mult))
          : Math.min(-1, Math.round(baseScaled * (2.0 - cEval.mult)));
        ch.formula = `${variedVal}`;
        variedNotes.push(`<strong>${targetLabel}:</strong> ${baseScaled >= 0 ? "+" : ""}${baseScaled} → <strong>${variedVal >= 0 ? "+" : ""}${variedVal}</strong> (Tier ${fmtTier(cEval.tier)})`);
      }
    }

    let structuredUsesVaried = false;
    if (scanNumeric && itemData.system?.uses?.maxFormula) {
      const uStr = String(itemData.system.uses.maxFormula).trim();
      if (/^\d+$/.test(uStr)) {
        const baseUses = parseInt(uStr, 10);
        if (baseUses >= 1) {
          const uEval = await rollIndependentFacet("Arcane Charges / Uses", phase3);
          rolledTiers.push(uEval.tier);
          let variedUses = baseUses;
          if (baseUses === 1) {
            variedUses = uEval.tier >= 3 ? (uEval.tier >= 5 ? 3 : 2) : 1;
          } else {
            variedUses = Math.max(1, Math.round(baseUses * uEval.mult));
            if (uEval.tier >= 3 && variedUses <= baseUses) variedUses = baseUses + 1;
            if (uEval.tier <= -3 && variedUses >= baseUses) variedUses = Math.max(1, baseUses - 1);
          }
          itemData.system.uses.maxFormula = String(variedUses);
          if (typeof itemData.system.uses.value === "number") itemData.system.uses.value = variedUses;
          structuredUsesVaried = true;
          variedNotes.push(`<strong>Charges / Uses:</strong> ${baseUses} → <strong>${variedUses}</strong> (Tier ${fmtTier(uEval.tier)})`);
        }
      }
    }

    if (scanNumeric && itemData.type === "container" && Number(itemData.system?.maxWeight || 0) > 0) {
      const baseCap = Number(itemData.system.maxWeight);
      const capEval = await rollIndependentFacet("Extradimensional Capacity", phase2);
      rolledTiers.push(capEval.tier);
      const variedCap = Math.max(5, Math.round(baseCap * capEval.mult));
      itemData.system.maxWeight = variedCap;
      variedNotes.push(`<strong>Capacity:</strong> ${baseCap} lbs → <strong>${variedCap} lbs</strong> (Tier ${fmtTier(capEval.tier)})`);
    }

    if (scanNumeric && actionsList.length > 0) {
      const act0 = actionsList[0];
      if (act0?.save?.dc && /^\d+$/.test(String(act0.save.dc).trim())) {
        const rawDc = parseInt(String(act0.save.dc).trim(), 10);
        const dcEval = await rollIndependentFacet("Effect Save DC", phase3);
        rolledTiers.push(dcEval.tier);
        const baseScaledDc = (is10x && !alreadyScaled && rawDc <= 40) ? rawDc * 10 : rawDc;
        const variedDc = Math.max(10, Math.round(baseScaledDc * dcEval.mult));
        act0.save.dc = String(variedDc);
        variedNotes.push(`<strong>Save DC:</strong> ${baseScaledDc} → <strong>${variedDc}</strong> (Tier ${fmtTier(dcEval.tier)})`);
      }
    }

    // 5. Scan Description HTML for explicit `{=value | Label}` markers OR auto-detected mechanical prose (uses/day, durations, bonuses, resistances, ranges, dice)
    const recipeOverride = findRecipeOverride(itemData);
    const seedDescHtml = (recipeOverride?.description && String(recipeOverride.description).trim())
      ? String(recipeOverride.description)
      : (itemData.system?.description?.value || "");
    let updatedDescHtml = seedDescHtml;
    if (scanNumeric && seedDescHtml) {
      const textVar = await applyWondrousTextVariance(
        seedDescHtml,
        (label) => rollIndependentFacet(label, phase3),
        { is10x, alreadyScaled }
      );
      if (textVar.applied.length > 0) {
        updatedDescHtml = textVar.html;
        rolledTiers.push(...textVar.rolledTiers);
        for (const a of textVar.applied) {
          variedNotes.push(`<strong>${a.label}:</strong> ${a.baseDisplay} → <strong>${a.rolledDisplay}</strong> (Tier ${fmtTier(a.tier)})`);
        }
        if (!structuredUsesVaried && Number.isInteger(textVar.variedUsesValue) && itemData.system?.uses?.maxFormula) {
          itemData.system.uses.maxFormula = String(textVar.variedUsesValue);
          if (typeof itemData.system.uses.value === "number") itemData.system.uses.value = textVar.variedUsesValue;
        }
      }
    }

    if (variedNotes.length === 0) {
      const resonanceEval = await rollIndependentFacet("Arcane Resonance (Quality)", phase3);
      rolledTiers.push(resonanceEval.tier);
    }

    const rawAvg = rolledTiers.reduce((a, b) => a + b, 0) / rolledTiers.length;
    let wOverall = Math.round(rawAvg);
    if (wOverall === 0) wOverall = rawAvg >= 0 ? 1 : -1;
    const wPrefix = CRAFT_TIER_PREFIXES[`${wOverall}`] || (wOverall < 0 ? "Flawed" : "Serviceable");

    const rawPrice = getItemPrice(itemData);
    if (rawPrice > 0) {
      const valMult = wOverall <= -3 ? 0.6 : wOverall === -2 ? 0.75 : wOverall === -1 ? 0.9 : wOverall >= 4 ? 1.25 : wOverall === 3 ? 1.15 : 1.0;
      const adjPrice = Math.max(1, Math.round(rawPrice * valMult));
      if (itemData.system?.price && typeof itemData.system.price === "object") {
        itemData.system.price.base = adjPrice;
        itemData.system.price.unit = "gp";
      } else {
        itemData.system.price = adjPrice;
      }
    }

    const rawWeight = Number(itemData.system?.weight?.value ?? 0);
    if (rawWeight > 0 && itemData.system?.weight) {
      itemData.system.weight.value = Math.max(0.1, Math.round(rawWeight * Math.max(0.25, 2.0 - weightEval.mult) * 100) / 100);
    }

    const rawHp = Math.max(10, Number(itemData.system?.hp?.base ?? itemData.system?.hp?.max ?? (is10x ? 50 : 5)));
    const scaledHp = (is10x && !alreadyScaled && rawHp < 20) ? rawHp * 10 : rawHp;
    itemData.system.hp = { base: Math.max(10, Math.round(scaledHp * stabilityEval.mult)), offset: 0 };
    itemData.system.identified = true;
    itemData.flags = itemData.flags || {};
    itemData.flags[MODULE_ID] = {
      ...(itemData.flags[MODULE_ID] || {}),
      is10xScaled: true,
      disable10xSheet: true,
      disable10xCard: true,
      varianceProfile: buildVarianceProfile({
        source: `Crafted by ${actor.name}`,
        overallTier: wOverall,
        qualityLabel: wPrefix,
        facets: facetRollBreakdown.map(fr => ({
          label: fr.label,
          value: `Tier ${fmtTier(fr.tier)}`,
          tier: fr.tier
        }))
      })
    };

    const wTags = [
      "Wondrous Crafted",
      (proj.isWondrousCrossover || requireTrade) ? `Trade Backed (${lockedDisc.label})` : "Spellcraft Creation",
      `Quality: ${wPrefix} (Tier ${fmtTier(wOverall)})`,
      `Stability: Tier ${fmtTier(stabilityEval.tier)}`,
      `Weight: Tier ${fmtTier(weightEval.tier)}`
    ];
    const hadWondrousEureka = facetRollBreakdown.some(fr => fr.isNatBoon) || wOverall >= 4;
    if (gmConfig.allowHighPowerEurekaMods !== false && hadWondrousEureka) {
      const hpMod = rollHighPowerD200Modifier({ itemType: "wondrous", tier: "eureka" });
      if (hpMod?.rule) {
        const existingMods = Array.isArray(itemData.flags[MODULE_ID].damageConversions) ? itemData.flags[MODULE_ID].damageConversions : [];
        itemData.flags[MODULE_ID].damageConversions = [...existingMods, hpMod.rule];
        wTags.push(`Eureka Mod: ${hpMod.title}`);
        variedNotes.push(`<strong>Eureka Bonus (${hpMod.title}):</strong> ${hpMod.summary}`);
      }
    }

    itemData.system.tags = Array.from(new Set([...toArray(itemData.system?.tags), ...wTags]));

    const tagHtml = wTags.map(t => `<span style="background:#2f3542;color:#fff;padding:2px 6px;border-radius:3px;font-size:0.75em;margin:2px;display:inline-block;">${t}</span>`).join(" ");
    const variedListHtml = variedNotes.length > 0
      ? `<ul style="padding-left:16px; margin:4px 0; font-size:0.85em;">${variedNotes.map(n => `<li>${n}</li>`).join("")}</ul>`
      : "";
    let cleanDesc = updatedDescHtml || itemData.system?.description?.value || "";
    cleanDesc = cleanDesc.replace(/<hr\s*\/?>\s*<h3>Arcane Creation Notes[\s\S]*$/i, "").trim();
    itemData.system.description = itemData.system.description || {};
    itemData.system.description.value = `${cleanDesc}<hr/><h3>Arcane Creation Notes</h3><p>Created by <strong>${actor.name}</strong> (${wPrefix} quality — Overall Tier ${fmtTier(wOverall)}).</p>${variedListHtml}<p>${tagHtml}</p>`;

    await actor.createEmbeddedDocuments("Item", [itemData]);
    projects.splice(idx, 1);
    await actor.setFlag(MODULE_ID, "craftingProjects", projects);

    const rollsHtml = facetRollBreakdown.length > 0 ? `
      <div style="margin-bottom:6px; border:1px solid #d1d8e0; border-radius:4px; overflow:hidden;">
        <div style="background:#dfe4ea; padding:3px 6px; font-size:0.8em; font-weight:700; color:#2f3542;">Independent Numeric Variance Rolls (vs DC ${proj.dc})</div>
        <div style="padding:4px 6px; font-size:0.78em;">
          ${facetRollBreakdown.map(fr => `
            <div style="display:flex; justify-content:space-between; border-bottom:1px dashed #eceff4; padding:1px 0;">
              <span><strong>${fr.label}</strong>${fr.isNatBoon ? boonMark : fr.isNatFlaw ? flawMark : ""}</span>
              <span><code style="background:#f1f2f6; padding:1px 4px; border-radius:3px;">d200(${fr.dieRes}) + ${facetMod} = ${fr.total}</code> <strong style="color:${fr.tier < 0 ? "#c0392b" : "#8e44ad"};">Tier ${fmtTier(fr.tier)}</strong></span>
            </div>
          `).join("")}
        </div>
      </div>
    ` : "";

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="aeris-craft-completion-card" style="border:1px solid #747d8c; border-radius:6px; overflow:hidden; background:#fff; font-family:var(--font-primary); box-shadow:0 2px 6px rgba(0,0,0,0.15);">
          <div style="background:linear-gradient(135deg, #4a235a, #1e272e); color:#fff; padding:8px 10px; display:flex; align-items:center; gap:8px;">
            <img src="${itemData.img || "icons/svg/item-bag.svg"}" width="32" height="32" style="border-radius:4px;" />
            <div>
              <strong style="font-size:1.05em; display:block;">${itemData.name}</strong>
              <span style="font-size:0.75em; color:#e8daef;">${(proj.isWondrousCrossover || requireTrade) ? `${lockedDisc.label} Wondrous Creation` : "Wondrous & Arcane Creation"} by ${actor.name}</span>
            </div>
          </div>
          <div style="padding:8px 10px; font-size:0.82em; color:#2f3542;">
            <div style="background:#f1f2f6; border-radius:4px; padding:6px; margin-bottom:6px; display:grid; grid-template-columns:1fr 1fr; gap:4px;">
              <div><strong>Quality:</strong> <span style="color:${wOverall < 0 ? "#c0392b" : "#8e44ad"}; font-weight:700;">${wPrefix}</span></div>
              <div><strong>Appraised Value:</strong> ${formatGp(getItemPrice(itemData))} GP</div>
              <div><strong>Durability:</strong> ${itemData.system.hp.base} HP</div>
              <div><strong>Weight:</strong> ${itemData.system?.weight?.value ?? 0} lbs</div>
            </div>
            ${variedListHtml}
            ${rollsHtml}
            <div>${tagHtml}</div>
          </div>
        </div>
      `
    });

    ui.notifications.info(`Completed wondrous item: ${itemData.name}`);
    app.render();
    return;
  }

  let prefix = "Serviceable";
  let tierSign = "+1";
  let overallTier = 1;

  if (!proj.isMagic) {
    const hardEval = await rollIndependentFacet("Hardness", phase1);
    const hpEval = await rollIndependentFacet("Hit Points", phase1);
    const weightEval = await rollIndependentFacet("Weight & Balance", phase2);

    const rolledTiers = [hardEval.tier, hpEval.tier, weightEval.tier];

    let acEval = null;
    let acpEval = null;
    if (isArmor && itemData.system?.armor) {
      acEval = await rollIndependentFacet("Armor AC", phase2);
      acpEval = await rollIndependentFacet("Armor Mobility (ACP)", phase2);
      rolledTiers.push(acEval.tier, acpEval.tier);
    }

    let critRangeEval = null;
    let critMultEval = null;
    if (isWeapon && actionsList.length > 0) {
      critRangeEval = await rollIndependentFacet("Crit Threat", phase3);
      critMultEval = await rollIndependentFacet("Crit Multiplier", phase3);
      rolledTiers.push(critRangeEval.tier, critMultEval.tier);
    }

    const rawOverall = rolledTiers.reduce((a, b) => a + b, 0) / rolledTiers.length;
    overallTier = Math.round(rawOverall);
    if (overallTier === 0) overallTier = rawOverall >= 0 ? 1 : -1;

    prefix = CRAFT_TIER_PREFIXES[`${overallTier}`] || (overallTier < 0 ? "Flawed" : "Serviceable");
    tierSign = fmtTier(overallTier);

    tagsList.push("Crafted");
    tagsList.push(`Craft Quality: Tier ${tierSign}`);
    identifiedTraits.push(`<strong>Craftsmanship (${prefix}):</strong> Handcrafted across ${totalShifts} shift${totalShifts === 1 ? "" : "s"} with independent stat variance.`);

    if (critRangeEval?.isNatBoon || critMultEval?.isNatBoon) tagsList.push("Boon: Flawless Edge");
    if (critRangeEval?.isNatFlaw || critMultEval?.isNatFlaw) tagsList.push("Flaw: Imbalanced Polish");
    if (hardEval.isNatBoon || hpEval.isNatBoon) tagsList.push("Boon: Tempered Core");
    if (hardEval.isNatFlaw || hpEval.isNatFlaw) tagsList.push("Flaw: Brittle Grain");

    const currentPriceGp = getItemPrice(itemData);
    if (currentPriceGp > 0) {
      const valueMult = overallTier <= -3 ? 0.5 : overallTier === -2 ? 0.7 : overallTier === -1 ? 0.85 : overallTier >= 4 ? 1.35 : overallTier === 3 ? 1.2 : overallTier === 2 ? 1.1 : 1.0;
      const newPrice = Math.max(1, Math.round(currentPriceGp * valueMult));
      if (itemData.system?.price && typeof itemData.system.price === "object") {
        itemData.system.price.base = newPrice;
        itemData.system.price.unit = "gp";
      } else {
        itemData.system.price = newPrice;
      }
    }

    const alreadyScaled = itemData.flags?.[MODULE_ID]?.is10xScaled === true;
    const rawHardness = (typeof itemData.system.hardness === "object" ? itemData.system.hardness.value : itemData.system.hardness) || 10;
    let rawBaseHp = (itemData.system.hp?.base ?? itemData.system.hp?.max ?? 0);

    if (isWeapon && rawBaseHp < (alreadyScaled ? 20 : 2)) {
      const subType = (itemData.system.weaponSubtype || "").toLowerCase();
      rawBaseHp = (subType === "light" ? 2 : subType === "1h" ? 5 : 10) * (alreadyScaled ? 10 : 1);
    } else if (rawBaseHp === 0) {
      rawBaseHp = alreadyScaled ? 50 : 5;
    }

    const scaledHardBase = alreadyScaled ? rawHardness : rawHardness * 10;
    const scaledHpBase = alreadyScaled ? rawBaseHp : rawBaseHp * 10;
    itemData.system.hardness = Math.max(0, Math.round((scaledHardBase + mat.hardnessMod) * hardEval.mult));
    const fHp = Math.max(1, Math.round((scaledHpBase * mat.hpMult) * hpEval.mult));
    itemData.system.hp = { base: fHp, offset: 0 };

    tagsList.push(`Hardness: Tier ${fmtTier(hardEval.tier)}`);
    tagsList.push(`Hit Points: Tier ${fmtTier(hpEval.tier)}`);

    const weightFactor = Math.max(0.1, 2.0 - weightEval.mult);
    const rawWeight = itemData.system?.weight?.value ?? 0;
    if (itemData.system?.weight) {
      itemData.system.weight.value = rawWeight === 0 ? 0 : Math.max(0.1, Math.round((rawWeight * (mat.weightMult || 1.0) * weightFactor) * 100) / 100);
    }
    tagsList.push(`Weight: Tier ${fmtTier(weightEval.tier)}`);

    if (isArmor && itemData.system?.armor && acEval && acpEval) {
      itemData.system.armor.value = Math.round((itemData.system.armor.value || 0) * 10 * acEval.mult);
      let adjAcp = Math.round((itemData.system.armor.acp || 0) * 10 * (2.0 - acpEval.mult));
      if (mat.acpBonus) adjAcp = Math.min(0, adjAcp + mat.acpBonus);
      itemData.system.armor.acp = adjAcp;

      tagsList.push(`Armor AC: Tier ${fmtTier(acEval.tier)}`);
      tagsList.push(`ACP: Tier ${fmtTier(acpEval.tier)}`);
      identifiedTraits.push(`<strong>Armor Profile:</strong> AC +${itemData.system.armor.value} (Tier ${fmtTier(acEval.tier)}), ACP ${itemData.system.armor.acp} (Tier ${fmtTier(acpEval.tier)}).`);
    }

    if (isWeapon && actionsList.length > 0 && critRangeEval && critMultEval) {
      actionsList.forEach(act => {
        act.ability = act.ability || {};
        act.extraAttacks = [{ type: "custom", name: "10x Iteratives", countFormula: "max(0, floor((@attributes.bab.total - 10) / 50))", modifierFormula: "-50 * (@idx + 1)" }];

        let cBase = act.ability.critRange ?? act.critRange ?? 191;
        if (cBase <= 20) cBase = (cBase * 10) - 9;
        const nextCritRange = Math.min(199, Math.max(100, Math.round(cBase - ((critRangeEval.mult - 1.0) * 40))));
        act.ability.critRange = nextCritRange;

        let fMult = Number(act.ability.critMult ?? act.critMult ?? 2);
        if (critMultEval.mult >= 1.20) fMult += 1;
        else if (critMultEval.mult <= 0.80) fMult = Math.max(1, fMult - 1);
        act.ability.critMult = fMult;
      });

      tagsList.push(`Crit Threat: Tier ${fmtTier(critRangeEval.tier)}`);
      tagsList.push(`Crit Mult: Tier ${fmtTier(critMultEval.tier)}`);
      identifiedTraits.push(`<strong>Precision:</strong> Crit range ${actionsList[0]?.ability?.critRange ?? actionsList[0]?.critRange ?? 191}–200 (Tier ${fmtTier(critRangeEval.tier)}), multiplier ×${actionsList[0]?.ability?.critMult ?? actionsList[0]?.critMult ?? 2} (Tier ${fmtTier(critMultEval.tier)}).`);
    }
  } else {
    tagsList.push("Magic Infused");

    toArray(proj.baseItemData.system?.tags).forEach(t => {
      if (!String(t).includes("Magic")) tagsList.push(String(t));
    });

    const nameParts = proj.baseItemData.name.split(" ");
    if (Object.values(CRAFT_TIER_PREFIXES).includes(nameParts[0])) {
      prefix = nameParts[0];
    }

    const currentHp = proj.baseItemData.system?.hp?.value ?? itemData.system?.hp?.value ?? itemData.system?.hp?.max ?? 20;
    const maxHp = proj.baseItemData.system?.hp?.max ?? itemData.system?.hp?.max ?? currentHp;
    const oldEnh = Number(proj.baseItemData.system?.enh || 0);
    const preservedBaseHp = proj.baseItemData.system?.hp?.base ?? Math.max(10, maxHp - (oldEnh * 10));
    const damageTaken = Math.min(0, currentHp - maxHp);
    itemData.system.hp = { base: preservedBaseHp, offset: damageTaken };
    itemData.system.broken = currentHp <= 0 || currentHp < Math.ceil(maxHp * 0.25);
  }

  itemData.flags = itemData.flags || {};
  itemData.flags[MODULE_ID] = { is10xScaled: true, disable10xSheet: true, disable10xCard: true };
  itemData.system.masterwork = proj.isMagic
    ? true
    : ((proj.isMasterwork && overallTier >= -1) || overallTier >= 3);
  itemData.system.identified = true;

  const propPrefixes = [];
  let enhSuffix = "";

  if (proj.isMagic) {
    const enhLevel = Number(proj.magicEnhLevel || 0);
    const magicEval = await rollIndependentFacet("Aetheric Resonance", shifts);
    overallTier = magicEval.tier;
    if (enhLevel > 0) {
      const variedEnh = Math.max(1, Math.round((enhLevel * 10) * magicEval.mult));

      itemData.system.enh = variedEnh;
      if (itemData.system.armor) itemData.system.armor.enh = variedEnh;

      const titles = { 1: "of Flickering Might", 2: "of Resolute Force", 3: "of Striking Power", 4: "of Exalted Dominion", 5: "of Transcendent Power" };
      enhSuffix = ` ${titles[enhLevel] || ""}`;
      tagsList.push(`Magic Enhancement: +${variedEnh}`);
      identifiedTraits.push(`<strong>Enhancement Bonus (+${variedEnh}):</strong> Infused with +${variedEnh} attack/damage/AC resonance (Tier ${fmtTier(magicEval.tier)}).`);
    }

    const customProps = getSafeSetting("customProperties", {});
    const propPool = isArmor ? { ...ARMOR_ENCHANTMENTS, ...customProps } : { ...WEAPON_ENCHANTMENTS, ...customProps };

    const is10xMagic = Boolean(getSafeSetting("enable10xGranularity", true));
    for (const pKey of (proj.selectedMagicProperties || [])) {
      const prop = propPool[pKey];
      if (!prop) continue;

      tagsList.push(`Property: ${prop.baseName} (+${prop.cost})`);

      if (prop.isDice && isWeapon && actionsList.length > 0) {
        const numDice = prop.numDice || 1;
        const propEval = await rollIndependentFacet(`${prop.baseName} Resonance`, phase3);
        const variedDice = computeVariedPropertyDice({
          numDice,
          baseFaces: 60,
          is10x: is10xMagic,
          mult: propEval.mult,
          tier: propEval.tier
        });
        propPrefixes.push(prop.baseName);
        actionsList[0].damage = actionsList[0].damage || { parts: [] };
        actionsList[0].damage.parts = actionsList[0].damage.parts || [];
        actionsList[0].damage.parts.push({ formula: variedDice.formula, type: { values: [prop.type], custom: "" } });
        tagsList.push(`${prop.baseName}: ${variedDice.formula} (Tier ${fmtTier(propEval.tier)})`);
        identifiedTraits.push(`<strong>${prop.baseName} Infusion:</strong> Deals +${variedDice.formula} ${prop.type} damage (Base ${variedDice.baseFormula}, Tier ${fmtTier(propEval.tier)}).`);
      } else {
        propPrefixes.push(prop.title || prop.baseName);
        if (prop.note) identifiedTraits.push(`<strong>${prop.baseName}:</strong> ${prop.note}`);
      }
    }
  }

  const cleanBaseName = app._cleanBaseItemName(proj.baseItemData.name);
  const matTitle = mat.name !== "Base" && mat.name !== "Steel" ? `${mat.name} ` : "";
  const pPre = propPrefixes.length ? `${propPrefixes.join(" ")} ` : "";

  itemData.name = `${prefix} ${matTitle}${pPre}${cleanBaseName}${enhSuffix}`.trim();

  const hadCraftEureka = facetRollBreakdown.some(fr => fr.isNatBoon)
    || (proj.shiftsLogged || []).some(s => s.isNatBoon)
    || overallTier >= 4;
  if (gmConfig.allowHighPowerEurekaMods !== false && hadCraftEureka) {
    const craftCat = itemData.type === "shield" ? "shield" : isArmor ? "armor" : isWeapon ? "weapon" : "wondrous";
    const hpMod = rollHighPowerD200Modifier({ itemType: craftCat, tier: "eureka" });
    if (hpMod?.rule) {
      itemData.flags = itemData.flags || {};
      itemData.flags[MODULE_ID] = itemData.flags[MODULE_ID] || {};
      const existingMods = Array.isArray(itemData.flags[MODULE_ID].damageConversions) ? itemData.flags[MODULE_ID].damageConversions : [];
      itemData.flags[MODULE_ID].damageConversions = [...existingMods, hpMod.rule];
      tagsList.push(`Eureka Mod: ${hpMod.title}`);
      identifiedTraits.push(`<strong>Eureka Mastery (${hpMod.title}):</strong> ${hpMod.summary}.`);
    }
  }

  const finalTags = Array.from(new Set(tagsList));
  itemData.system.tags = finalTags;

  itemData.flags = itemData.flags || {};
  itemData.flags[MODULE_ID] = {
    ...(itemData.flags[MODULE_ID] || {}),
    varianceProfile: buildVarianceProfile({
      source: proj.isMagic ? `Enchanted by ${actor.name}` : `Crafted by ${actor.name}`,
      overallTier,
      qualityLabel: prefix,
      facets: facetRollBreakdown.map(fr => ({
        label: fr.label,
        value: `Tier ${fmtTier(fr.tier)}`,
        tier: fr.tier
      }))
    })
  };

  const tagHtml = finalTags.map(t => `<span style="background:#2f3542;color:#fff;padding:2px 6px;border-radius:3px;font-size:0.75em;margin:2px;display:inline-block;">${t}</span>`).join(" ");
  const traitListHtml = identifiedTraits.map(tr => `<li>${tr}</li>`).join("");

  let cleanDesc = itemData.system.description?.value || "";
  cleanDesc = cleanDesc.replace(/<hr\s*\/?>\s*<h3>(?:Artisan Handcrafted Characteristics|Identified Properties & Enchantments|Artisan Characteristics)[\s\S]*$/i, "").trim();

  itemData.system.description = itemData.system.description || {};
  itemData.system.description.value = `
    ${cleanDesc}
    <hr/>
    <h3>Artisan Handcrafted Characteristics</h3>
    <ul style="padding-left:18px;margin:6px 0;font-size:0.9em;line-height:1.4;">
      ${traitListHtml}
    </ul>
    <p><strong>Crafting Tags:</strong><br/>${tagHtml}</p>
  `.trim();

  const [createdDoc] = await actor.createEmbeddedDocuments("Item", [itemData]);
  if (createdDoc) {
    const hpOffset = Number(itemData.system.hp?.offset || 0);
    const docMaxHp = createdDoc.system?.hp?.max ?? itemData.system?.hp?.base ?? 20;
    const docCurHp = Math.max(0, docMaxHp + hpOffset);
    const isBroken = docCurHp <= 0 || docCurHp < Math.ceil(docMaxHp * 0.25);

    await createdDoc.update({
      "system.hp.offset": hpOffset,
      "system.broken": isBroken
    });
  }

  projects.splice(idx, 1);
  await actor.setFlag(MODULE_ID, "craftingProjects", projects);

  const firstAction = actionsList[0];
  const facetRollsHtml = facetRollBreakdown.length > 0 ? `
    <div style="margin-bottom: 6px; border: 1px solid #d1d8e0; border-radius: 4px; overflow: hidden;">
      <div style="background: #dfe4ea; padding: 3px 6px; font-size: 0.8em; font-weight: 700; color: #2f3542;">
        Independent Stat Variance Rolls (vs DC ${proj.dc})
      </div>
      <div style="padding: 4px 6px; font-size: 0.78em; display: flex; flex-direction: column; gap: 2px;">
        ${facetRollBreakdown.map(fr => `
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed #eceff4; padding: 1px 0;">
            <span><strong>${fr.label}</strong>${fr.isNatBoon ? boonMark : fr.isNatFlaw ? flawMark : ""}</span>
            <span>
              <code style="background:#f1f2f6; padding:1px 4px; border-radius:3px;">d200(${fr.dieRes}) + ${facetMod} = ${fr.total}</code>
              <strong style="margin-left:4px; color:${fr.tier < 0 ? "#c0392b" : fr.tier >= 3 ? "#8e44ad" : "#27ae60"};">Tier ${fmtTier(fr.tier)}</strong>
            </span>
          </div>
        `).join("")}
      </div>
    </div>
  ` : "";

  const completionCardHtml = `
    <div class="aeris-craft-completion-card" style="border: 1px solid #747d8c; border-radius: 6px; overflow: hidden; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.15); font-family: var(--font-primary);">
      <div style="background: linear-gradient(135deg, #2f3542, #1e272e); color: #fff; padding: 8px 10px; display: flex; align-items: center; gap: 8px;">
        <img src="${itemData.img}" width="32" height="32" style="border-radius: 4px; border: 1px solid rgba(255,255,255,0.2);" />
        <div>
          <strong style="font-size: 1.05em; display: block; line-height: 1.2;">${itemData.name}</strong>
          <span style="font-size: 0.75em; color: #dfe4ea;">${proj.isMagic ? "Arcane Enchantment Finalized" : "Artisan Crafting Complete"} by ${actor.name}</span>
        </div>
      </div>

      <div style="padding: 8px 10px; font-size: 0.82em; line-height: 1.4; color: #2f3542;">
        <div style="background: #f1f2f6; border-radius: 4px; padding: 6px; margin-bottom: 6px; display: grid; grid-template-columns: 1fr 1fr; gap: 4px;">
          <div><strong>Quality:</strong> <span style="color:${overallTier < 0 ? "#c0392b" : "#27ae60"}; font-weight:bold;">${prefix}</span></div>
          <div><strong>Material:</strong> ${mat.name}</div>
          <div><strong>Hardness / HP:</strong> ${itemData.system?.hardness ?? createdDoc?.system?.hardness ?? 0} / ${createdDoc?.system?.hp?.value ?? createdDoc?.system?.hp?.max ?? itemData.system?.hp?.base ?? 10} HP</div>
          <div><strong>Weight:</strong> ${itemData.system?.weight?.value ?? createdDoc?.system?.weight?.value ?? 0} lbs</div>
          ${isArmor ? `
            <div><strong>Armor AC:</strong> +${itemData.system?.armor?.value ?? 0}</div>
            <div><strong>ACP:</strong> ${itemData.system?.armor?.acp ?? 0}</div>
          ` : isWeapon && firstAction ? `
            <div><strong>Damage:</strong> ${firstAction.damage?.parts?.map(p => p.formula).join(" + ") || "N/A"}</div>
            <div><strong>Crit:</strong> ${firstAction.ability?.critRange ?? firstAction.critRange ?? 191}–200 / ×${firstAction.ability?.critMult ?? firstAction.critMult ?? 2}</div>
          ` : ""}
        </div>

        ${facetRollsHtml}

        <div style="margin-bottom: 6px;">
          <strong style="font-size: 0.85em; display: block; margin-bottom: 2px;">Handcrafted Traits & Enchantments:</strong>
          <ul style="padding-left: 16px; margin: 2px 0; font-size: 0.8em; color: #495057;">
            ${traitListHtml}
          </ul>
        </div>

        <div>
          <strong style="font-size: 0.8em; display: block; margin-bottom: 2px;">Applied Tags:</strong>
          <div>${tagHtml}</div>
        </div>
      </div>
    </div>
  `;

  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker({ actor }),
    content: completionCardHtml
  });

  ui.notifications.info(`Completed and claimed ${itemData.name}`);
  app.render();
}
