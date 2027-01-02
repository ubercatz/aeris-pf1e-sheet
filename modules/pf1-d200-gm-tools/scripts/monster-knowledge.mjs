/**
 * @file modules/pf1-d200-gm-tools/scripts/monster-knowledge.mjs
 * Automated PF1e v12 + D200 Monster Identification, Interactive Category Recall,
 * Persistent Party Creature Dossier, CR-Aware Misinformation & Dark-Themed GM Audit.
 */

import {
  CREATURE_TYPE_META,
  CREATURE_TYPE_SKILLS,
  KNOWLEDGE_SKILL_LABELS,
  INTEL_CATEGORIES,
  ELEMENT_POOL,
  DR_BYPASS_POOL,
  STANDARD_TEMPLATES,
  LORE_REPOSITORY,
  ARCHETYPE_MISINFO_POOL,
  normalizeTraitArray,
  cleanDescriptionSnippet,
  extractSize,
  extractTemplates,
  extractSubtypes,
  extractTaxonomy,
  computeIdentifyDc,
  extractDrEntries,
  extractEnergyResistances,
  extractSenses,
  extractSpeeds,
  extractD200CombatModifiers,
  evaluateIdentifierCapabilities,
  scanCreatureIntel,
  generateCategoryMisinformation,
  generateMisinfoIdentityAtom
} from "./monster-knowledge-scanner.mjs";

export {
  CREATURE_TYPE_META,
  CREATURE_TYPE_SKILLS,
  KNOWLEDGE_SKILL_LABELS,
  INTEL_CATEGORIES,
  ELEMENT_POOL,
  DR_BYPASS_POOL,
  STANDARD_TEMPLATES,
  LORE_REPOSITORY,
  ARCHETYPE_MISINFO_POOL,
  normalizeTraitArray,
  cleanDescriptionSnippet,
  extractSize,
  extractTemplates,
  extractSubtypes,
  extractTaxonomy,
  computeIdentifyDc,
  extractDrEntries,
  extractEnergyResistances,
  extractSenses,
  extractSpeeds,
  extractD200CombatModifiers,
  evaluateIdentifierCapabilities,
  scanCreatureIntel,
  generateCategoryMisinformation,
  generateMisinfoIdentityAtom
};

export const MODULE_ID = "pf1-altsheet-reworked";
const { ApplicationV2 } = foundry.applications.api;

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getSafeSetting(key, fallback) {
  try {
    const val = game.settings.get(MODULE_ID, key);
    return val !== undefined ? val : fallback;
  } catch (e) {
    return fallback;
  }
}

function getIdentifyConfig() {
  const gmCfg = getSafeSetting("gmToolsConfig", {}) || {};
  return {
    idEnforceBlind: getSafeSetting("idEnforceBlind", true) !== false,
    idAutomateMisinfo: getSafeSetting("idAutomateMisinfo", true) !== false,
    idMisinfoStep: Math.max(1, Number(getSafeSetting("idMisinfoStep", 5)) || 5),
    autoOpenAuditOnIdentify: gmCfg.autoOpenAuditOnIdentify !== false,
    idPlayerCategoryChoice: gmCfg.idPlayerCategoryChoice !== false,
    idEnforceUntrainedCap: gmCfg.idEnforceUntrainedCap !== false,
    idLimitOneAttemptPerCreature: Boolean(gmCfg.idLimitOneAttemptPerCreature),
    idCommonBaseDc: Number(gmCfg.idCommonBaseDc ?? 5),
    idStandardBaseDc: Number(gmCfg.idStandardBaseDc ?? 10),
    idRareBaseDc: Number(gmCfg.idRareBaseDc ?? 15),
    idDcPerCr: Math.max(5, Math.min(25, Number(gmCfg.idDcPerCr ?? 10))),
    idSnippetMaxChars: Math.max(90, Math.min(360, Number(gmCfg.idSnippetMaxChars ?? 190))),
    identifySkillOverrides: { ...(gmCfg.identifySkillOverrides || {}) }
  };
}

export function formatCrDisplay(cr) {
  const n = Number(cr);
  if (!Number.isFinite(n)) return "1";
  if (Math.abs(n - 1 / 3) < 0.05 || n === 0.3375) return "1/3";
  if (Math.abs(n - 1 / 2) < 0.05) return "1/2";
  if (Math.abs(n - 1 / 4) < 0.05) return "1/4";
  if (Math.abs(n - 1 / 8) < 0.05) return "1/8";
  return String(Math.round(n * 10) / 10);
}

export function makeSpeciesKey(targetActor, taxonomy) {
  const cleanName = String(targetActor?.name || "unknown").trim().toLowerCase().replace(/\s+#?\d+$/, "");
  return `${cleanName}::${taxonomy?.type || "humanoid"}`;
}

// ─── PERSISTENT PARTY CREATURE DOSSIER STORAGE ──────────────────────────────

export function getIdentifiedDossiers() {
  const saved = getSafeSetting("identifiedDossiers", {});
  return (saved && typeof saved === "object") ? foundry.utils.deepClone(saved) : {};
}

export async function recordDossierEntry(payload) {
  if (!game.user?.isGM) return;
  if (!payload?.speciesKey) return;
  try {
    const dossiers = getIdentifiedDossiers();
    const existing = dossiers[payload.speciesKey] || {
      speciesKey: payload.speciesKey,
      name: payload.targetTokenName || "Unknown Creature",
      img: payload.targetTokenImg || "icons/svg/mystery-man.svg",
      typeLabel: payload.taxonomy?.typeLabel || "Creature",
      subtypes: payload.taxonomy?.subtypes || [],
      crDisplay: payload.crDisplay || "?",
      entries: [],
      updatedAt: Date.now()
    };

    if (payload.outcome === "success" || payload.isGmReveal) {
      existing.name = payload.targetTokenName || existing.name;
      existing.typeLabel = payload.taxonomy?.typeLabel || existing.typeLabel;
      existing.subtypes = payload.taxonomy?.subtypes || existing.subtypes;
    }

    // When TRUE_FACT intel arrives for a category, purge prior MISINFORMATION entries for that same category so truth cleanly replaces bad guesses!
    const newlyVerifiedCats = new Set(
      (payload.atoms || [])
        .filter(a => a && a.factualState === "TRUE_FACT" && a.category && a.category !== "failure")
        .map(a => a.category)
    );
    if (newlyVerifiedCats.size > 0) {
      existing.entries = existing.entries.filter(e =>
        !(e.factualState === "MISINFORMATION" && newlyVerifiedCats.has(e.category))
      );
    }

    const seenClaims = new Set(existing.entries.map(e => `${e.traitType}|${e.formattedClaim}`));
    for (const a of (payload.atoms || [])) {
      if (a.category === "failure") continue;
      const sig = `${a.traitType}|${a.formattedClaim}`;
      if (seenClaims.has(sig)) continue;
      seenClaims.add(sig);
      existing.entries.push({
        id: a.id || foundry.utils.randomID(8),
        category: a.category || "ecology",
        traitType: a.traitType || "LORE",
        factualState: a.factualState || "TRUE_FACT",
        formattedClaim: a.formattedClaim,
        auditData: a.auditData || "",
        sourceActor: payload.sourceActorName || "Party",
        addedAt: Date.now()
      });
    }
    existing.updatedAt = Date.now();
    dossiers[payload.speciesKey] = existing;
    await game.settings.set(MODULE_ID, "identifiedDossiers", dossiers);
  } catch (err) {
    console.warn(`[${MODULE_ID}] Could not save creature dossier:`, err);
  }
}

// ─── MONSTER KNOWLEDGE ENGINE ───────────────────────────────────────────────

export class MonsterKnowledgeEngine {
  static lastAuditPayload = null;

  static registerSettings() {
    const reg = (key, cfg) => {
      try {
        if (!game.settings.settings.has(`${MODULE_ID}.${key}`)) {
          game.settings.register(MODULE_ID, key, cfg);
        }
      } catch (e) {}
    };

    reg("idEnforceBlind", {
      name: "Enforce Blind Knowledge Rolls",
      hint: "Forces monster identification checks to execute as Blind GM Rolls, keeping the roll margin and raw total hidden from players.",
      scope: "world",
      config: true,
      type: Boolean,
      default: true
    });

    reg("idAutomateMisinfo", {
      name: "Automate Procedural Misinformation",
      hint: "Procedurally synthesizes believable CR-scaled falsehoods when a check fails by the misinformation margin or more.",
      scope: "world",
      config: true,
      type: Boolean,
      default: true
    });

    reg("idMisinfoStep", {
      name: "Misinformation Penalty Threshold",
      hint: "The margin below DC required to trigger critical failure misinformation (Pathfinder default is 5 / 50 in D200).",
      scope: "world",
      config: true,
      type: Number,
      default: 5
    });

    reg("identifiedDossiers", {
      name: "Identified Creature Dossiers",
      scope: "world",
      config: false,
      type: Object,
      default: {}
    });
  }

  static normalizeTraitArray(val) {
    return normalizeTraitArray(val);
  }

  static cleanHtml(html) {
    return cleanDescriptionSnippet(html, 400);
  }

  static extractSize(actor) {
    return extractSize(actor);
  }

  static extractTemplates(actor) {
    return extractTemplates(actor);
  }

  static extractSubtypes(actor) {
    return extractSubtypes(actor);
  }

  static extractSenses(actor) {
    return extractSenses(actor);
  }

  static extractSpeeds(actor) {
    return extractSpeeds(actor);
  }

  static extractTaxonomy(actor, cfg = null) {
    return extractTaxonomy(actor, cfg || getIdentifyConfig());
  }

  /**
   * Pure evaluation helper for unit testing and live identification.
   */
  static evaluateIdentifyRoll({ intel, rollTotal, is10x = true, cfg = getIdentifyConfig() }) {
    const targetDc = intel.targetDc;
    const margin = Math.round(rollTotal) - targetDc;
    const step = Math.max(1, Number(cfg.idMisinfoStep ?? 5)) * (is10x ? 10 : 1);
    const marginDivisor = 5 * (is10x ? 10 : 1);

    if (margin >= 0) {
      const picksAllowed = Math.min(INTEL_CATEGORIES.length, 1 + Math.floor(margin / marginDivisor));
      return { outcome: "success", margin, targetDc, picksAllowed };
    }
    if (margin > -step) {
      return { outcome: "failure", margin, targetDc, picksAllowed: 0 };
    }
    const falsePicks = Math.min(INTEL_CATEGORIES.length, Math.max(1, 1 + Math.floor((Math.abs(margin) - step) / marginDivisor)));
    return { outcome: "misinformation", margin, targetDc, picksAllowed: falsePicks };
  }

  /**
   * Compiles final atoms from chosen category IDs (either True Intel or CR-scaled Misinformation).
   */
  static compileAtomsForCategories(intel, selectedCategoryIds, outcome, { is10x = true, cfg = getIdentifyConfig() } = {}) {
    if (outcome === "failure") {
      return [{
        id: "failure_generic",
        category: "failure",
        traitType: "NONE",
        factualState: "TRUE_FACT",
        formattedClaim: "You search your memory, but cannot recall any concrete facts about this creature.",
        auditData: `Missed DC ${intel.targetDc} within safe failure margin.`
      }];
    }

    if (outcome === "misinformation") {
      if (!cfg.idAutomateMisinfo) {
        return [{
          id: "misinfo_manual_prompt",
          category: "misinformation",
          traitType: "MANUAL",
          factualState: "MISINFORMATION",
          formattedClaim: "[The GM will provide custom folkloric misinformation.]",
          auditData: "Procedural misinformation disabled; manual GM prompt shown."
        }];
      }
      const atoms = [generateMisinfoIdentityAtom(intel)];
      const cats = (selectedCategoryIds && selectedCategoryIds.length) ? selectedCategoryIds : ["weaknesses"];
      for (const catId of cats) {
        atoms.push(...generateCategoryMisinformation(intel, catId, { is10x }));
      }
      return atoms;
    }

    // Success: always includes Identity + Description Snippet, plus all chosen category buckets
    const atoms = [intel.identityAtom];
    const cats = (selectedCategoryIds && selectedCategoryIds.length) ? selectedCategoryIds : ["weaknesses"];
    for (const catId of cats) {
      const bucket = intel.buckets[catId] || [];
      atoms.push(...bucket);
    }
    return atoms;
  }

  static async identifyTarget(sourceActor = null, targetToken = null) {
    let actor = sourceActor;
    if (!actor) {
      if (!game.user.isGM) {
        actor = game.user.character
          || canvas.tokens.controlled.find(t => t.actor?.isOwner)?.actor
          || game.actors.find(a => a.isOwner && a.type === "character");
      } else {
        actor = canvas.tokens.controlled[0]?.actor || game.user.character;
      }
    }

    if (!actor) {
      ui.notifications.warn("Please select or assign a character token before identifying.");
      return;
    }

    let token = targetToken || game.user.targets.first();
    if (!token && canvas.tokens.controlled.length > 0) {
      const otherToken = canvas.tokens.controlled.find(t => t.actor && t.actor.id !== actor.id);
      if (otherToken) token = otherToken;
    }

    if (!token || !token.actor) {
      ui.notifications.warn("Please target a creature token (press 'T' while hovering over it) before identifying.");
      return;
    }

    if (token.actor.id === actor.id) {
      ui.notifications.warn("You cannot identify yourself! Target another creature first.");
      return;
    }

    const cfg = getIdentifyConfig();
    const is10x = getSafeSetting("enable10xGranularity", true) !== false && !actor.flags?.[MODULE_ID]?.disable10x;
    const targetActor = token.actor;
    const intel = scanCreatureIntel(targetActor, { is10x, cfg });
    const { taxonomy, targetDc } = intel;
    const speciesKey = makeSpeciesKey(targetActor, taxonomy);

    // 1. Optional 1-Attempt-Per-Creature Retry Lock (GMs can always override)
    if (cfg.idLimitOneAttemptPerCreature && !game.user.isGM) {
      const priorMap = actor.getFlag?.(MODULE_ID, "idAttemptedSpecies") || {};
      if (priorMap[speciesKey]) {
        ui.notifications.warn(`${actor.name} has already attempted to identify this creature type (${taxonomy.typeLabel}). Opening the Party Dossier instead.`);
        new MonsterDossierApp({ selectedKey: speciesKey }).render({ force: true });
        return;
      }
    }

    // 2. PF1e Untrained Knowledge Cap check (DC > 100 in D200 / 10 in 1x unless Bardic Knowledge)
    const caps = evaluateIdentifierCapabilities(actor, taxonomy, targetDc, { is10x, cfg });
    if (caps.blockedUntrained && !game.user.isGM) {
      ui.notifications.warn(
        `${actor.name} is untrained in ${taxonomy.skillLabel} and cannot recall details above DC ${caps.untrainedCap} (without Bardic Knowledge or Lore training).`
      );
      return;
    }

    if (caps.bonuses.length > 0 && !cfg.idEnforceBlind) {
      ui.notifications.info(`Identify Bonuses Detected: ${caps.bonuses.map(b => b.value ? `${b.label} (+${b.value})` : b.label).join(", ")}`);
    }

    const skillKey = taxonomy.skillKey;
    const rollOptions = cfg.idEnforceBlind ? { rollMode: CONST.DICE_ROLL_MODES.BLIND } : {};

    const msgCountBefore = game.messages?.size || 0;
    const rawRoll = await actor.rollSkill(skillKey, rollOptions);
    if (!rawRoll) return;

    const extractTotal = (obj, depth = 0) => {
      if (obj == null || depth > 4) return NaN;
      if (typeof obj === "number") return obj;
      if (typeof obj.total === "number" && Number.isFinite(obj.total)) return obj.total;
      if (typeof obj._total === "number" && Number.isFinite(obj._total)) return obj._total;
      if (Array.isArray(obj)) {
        for (const el of obj) {
          const t = extractTotal(el, depth + 1);
          if (!isNaN(t)) return t;
        }
        return NaN;
      }
      if (typeof obj === "object") {
        for (const key of ["roll", "rolls", "message", "chatMessage", "result", "results", "system"]) {
          if (obj[key] !== undefined) {
            const t = extractTotal(obj[key], depth + 1);
            if (!isNaN(t)) return t;
          }
        }
      }
      return NaN;
    };

    let rollTotal = extractTotal(rawRoll);
    if (isNaN(rollTotal) && game.messages?.contents?.length > msgCountBefore) {
      const recent = game.messages.contents.slice(msgCountBefore).reverse();
      for (const m of recent) {
        if (m.speaker?.actor === actor.id) {
          const t = extractTotal(m.rolls) || extractTotal(m.system?.rolls);
          if (!isNaN(t)) { rollTotal = t; break; }
        }
      }
    }

    if (isNaN(rollTotal)) {
      console.error("D200 GM Tools | Failed to read roll total from rollSkill:", rawRoll);
      return;
    }

    // Add automatic Inquisitor Monster Lore bonus if detected (when not already baked into roll)
    const monsterLoreBonus = caps.bonuses.find(b => b.label.startsWith("Monster Lore"))?.value || 0;
    const effectiveTotal = rollTotal + monsterLoreBonus;

    // Record attempt on player's own actor flag
    if (cfg.idLimitOneAttemptPerCreature && actor.setFlag) {
      try {
        const priorMap = { ...(actor.getFlag(MODULE_ID, "idAttemptedSpecies") || {}) };
        priorMap[speciesKey] = Date.now();
        await actor.setFlag(MODULE_ID, "idAttemptedSpecies", priorMap);
      } catch (e) {}
    }

    const evalRes = this.evaluateIdentifyRoll({ intel, rollTotal: effectiveTotal, is10x, cfg });
    const { outcome, margin, picksAllowed } = evalRes;

    const finalizeWithCategories = async (chosenCats) => {
      const atoms = this.compileAtomsForCategories(intel, chosenCats, outcome, { is10x, cfg });
      Hooks.call("pf1MonsterIdentification", {
        sourceActor: actor,
        targetToken: token,
        outcome,
        margin,
        targetDc,
        chosenCategories: chosenCats,
        atoms
      });
      await this.dispatchResults({
        sourceActor: actor,
        targetToken: token,
        targetActor,
        intel,
        speciesKey,
        outcome,
        margin,
        targetDc,
        taxonomy,
        chosenCategories: chosenCats,
        atoms,
        is10x,
        monsterLoreBonus
      });
    };

    // Interactive Category Recall Picker (both on Success AND seamlessly on Blind Misinformation!)
    const shouldShowPicker = cfg.idPlayerCategoryChoice
      && picksAllowed > 0
      && (outcome === "success" || (outcome === "misinformation" && cfg.idAutomateMisinfo));

    if (shouldShowPicker) {
      new MonsterRecallPickerApp({
        sourceActor: actor,
        targetToken: token,
        intel,
        outcome,
        picksAllowed,
        isBlind: cfg.idEnforceBlind,
        onConfirm: finalizeWithCategories
      }).render({ force: true });
      return;
    }

    // Auto-Prioritized Tactical Reveal (or clean Failure)
    const defaultPriorityOrder = ["weaknesses", "defenses", "specials", "spells", "combat", "ecology"];
    const autoCats = picksAllowed > 0 ? defaultPriorityOrder.slice(0, picksAllowed) : [];
    await finalizeWithCategories(autoCats);
  }

  static async dispatchResults({
    sourceActor,
    targetToken,
    targetActor,
    intel,
    speciesKey,
    outcome,
    margin,
    targetDc,
    taxonomy,
    chosenCategories = [],
    atoms,
    is10x = true,
    monsterLoreBonus = 0,
    isGmReveal = false,
    broadcastPublic = false
  }) {
    const rawSkillName = sourceActor?.system?.skills?.[taxonomy.skillKey]?.name
      || taxonomy.skillLabel
      || KNOWLEDGE_SKILL_LABELS[taxonomy.skillKey]
      || "Knowledge";

    const crDisplay = formatCrDisplay(taxonomy.cr);
    const headerTitle = (outcome === "success" || isGmReveal)
      ? (targetToken?.name || targetActor?.name || "Identified Creature")
      : (outcome === "misinformation" ? (targetToken?.name || "Recalled Creature") : "Unidentified Creature");

    const targetImg = targetToken?.document?.texture?.src
      || targetToken?.texture?.src
      || targetActor?.img
      || "icons/svg/mystery-man.svg";

    const borderCol = isGmReveal ? "#d4af37" : outcome === "failure" ? "#7f8c8d" : "#2ecc71";
    const subline = isGmReveal
      ? `<strong>Gamemaster</strong> reveals additional field intelligence:`
      : `<strong>${escHtml(sourceActor?.name || "Character")}</strong> recalls the following via <em>${escHtml(rawSkillName)}</em>${monsterLoreBonus > 0 ? ` (+${monsterLoreBonus} Monster Lore)` : ""}:`;

    const playerCardHtml = `
      <div class="pf1 chat-card monster-id-card aeris-knowledge-card" style="border-left:4px solid ${borderCol}; padding:6px 8px;">
        <header class="card-header flexrow" style="display:flex; align-items:center; justify-content:space-between; gap:8px; border-bottom:1px solid rgba(255,255,255,0.16); padding-bottom:5px; margin-bottom:6px;">
          <div style="display:flex; align-items:center; gap:8px;">
            <img src="${escHtml(targetImg)}" width="34" height="34" style="border-radius:4px; border:1px solid rgba(212,175,55,0.45);" />
            <div>
              <h3 style="margin:0; font-size:1.05em;">${escHtml(headerTitle)}</h3>
              <div style="font-size:0.78em; opacity:0.8;">${escHtml(taxonomy.typeLabel)}${taxonomy.subtypes?.length && (outcome === "success" || isGmReveal) ? ` (${escHtml(taxonomy.subtypes.join(", "))})` : ""}</div>
            </div>
          </div>
          <button type="button" class="aeris-open-dossier-btn" data-species="${escHtml(speciesKey)}" style="width:auto; font-size:0.76em; padding:2px 7px; cursor:pointer;">Dossier</button>
        </header>
        <div class="card-content" style="font-size:0.88em; line-height:1.42;">
          <p style="margin:0 0 5px 0;">${subline}</p>
          <ul style="padding-left:16px; margin:4px 0;">
            ${atoms.map(a => `<li style="margin-bottom:4px;">${a.formattedClaim}</li>`).join("")}
          </ul>
        </div>
      </div>
    `;

    const gmPayload = {
      speciesKey,
      targetActorId: targetActor?.id || targetToken?.actor?.id || null,
      sourceActorId: sourceActor?.id || null,
      sourceActorName: sourceActor?.name || "GM",
      targetTokenName: targetToken?.name || targetActor?.name || "Target",
      targetTokenImg: targetImg,
      skillName: rawSkillName,
      taxonomy: {
        type: taxonomy.type,
        typeLabel: taxonomy.typeLabel,
        detectedSource: taxonomy.detectedSource,
        subtypes: taxonomy.subtypes || [],
        rarity: taxonomy.rarity,
        cr: taxonomy.cr
      },
      targetDc,
      crDisplay,
      outcome,
      margin,
      is10x,
      isGmReveal,
      chosenCategories,
      atoms,
      identityAtom: intel?.identityAtom || null,
      allBuckets: intel?.buckets || null
    };

    MonsterKnowledgeEngine.lastAuditPayload = gmPayload;

    if (game.user?.isGM) {
      await recordDossierEntry(gmPayload);
    }

    const gmRecipients = ChatMessage.getWhisperRecipients("GM").map(u => u.id);
    const whisperList = broadcastPublic ? [] : [...new Set([game.user.id, ...gmRecipients])];
    const speakerObj = isGmReveal
      ? { alias: "Gamemaster" }
      : ChatMessage.getSpeaker({ actor: sourceActor });

    await ChatMessage.create({
      speaker: speakerObj,
      content: playerCardHtml,
      whisper: whisperList,
      flags: {
        [MODULE_ID]: {
          auditPayload: gmPayload
        }
      }
    });

    if (game.user?.isGM && !isGmReveal) {
      const cfg = getIdentifyConfig();
      if (cfg.autoOpenAuditOnIdentify) {
        new MonsterKnowledgeAuditDialog(gmPayload).render({ force: true });
      }
    }
  }
}

// ─── INTERACTIVE PLAYER CATEGORY RECALL PICKER (APPLICATIONV2) ──────────────

export class MonsterRecallPickerApp extends ApplicationV2 {
  constructor({ sourceActor, targetToken, intel, outcome, picksAllowed, isBlind = true, onConfirm }, options = {}) {
    super(options);
    this.sourceActor = sourceActor;
    this.targetToken = targetToken;
    this.intel = intel;
    this.outcome = outcome;
    this.picksAllowed = Math.max(1, Math.min(INTEL_CATEGORIES.length, picksAllowed || 1));
    this.isBlind = isBlind;
    this.onConfirm = onConfirm;
    this.selectedCats = new Set(["weaknesses"]);
    this._confirmed = false;
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-monster-recall-picker",
    window: {
      title: "Monster Identification — Choose Recalled Lore",
      icon: "fas fa-search",
      resizable: true
    },
    position: { width: 580, height: "auto" },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"]
  };

  async _renderHTML() {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    const targetImg = this.targetToken?.document?.texture?.src || this.targetToken?.actor?.img || "icons/svg/mystery-man.svg";
    const headerAtom = this.outcome === "misinformation"
      ? generateMisinfoIdentityAtom(this.intel)
      : this.intel.identityAtom;
    const titleName = this.outcome === "success"
      ? (this.targetToken?.name || this.intel.actorName)
      : (this.targetToken?.name || "Recalled Creature");

    wrapper.innerHTML = `
      <div class="aeris-card" style="display:flex; align-items:flex-start; gap:10px; margin-bottom:10px;">
        <img src="${escHtml(targetImg)}" width="48" height="48" style="border-radius:6px; border:1px solid var(--aeris-accent); flex-shrink:0;" />
        <div style="flex:1; min-width:0;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <strong style="font-size:1.08em; color:var(--aeris-accent-strong);">${escHtml(titleName)}</strong>
            <span class="aeris-price-badge">${escHtml(this.intel.taxonomy.skillLabel)}</span>
          </div>
          <div style="font-size:0.84em; margin-top:4px; line-height:1.4; color:var(--aeris-text);">${headerAtom.formattedClaim}</div>
        </div>
      </div>

      <div class="aeris-card" style="margin-bottom:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
          <span class="aeris-section-title" style="margin:0;">Select Knowledge Categories to Recall</span>
          <span id="mrp-counter" style="font-size:0.82em; font-weight:700; color:var(--aeris-accent-strong);">
            ${this.selectedCats.size} / ${this.picksAllowed} Selected
          </span>
        </div>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
          ${INTEL_CATEGORIES.map(cat => {
            const isSel = this.selectedCats.has(cat.id);
            return `
              <button type="button" class="mrp-cat-btn aeris-btn-mini" data-cat="${cat.id}" style="display:flex; flex-direction:column; align-items:flex-start; gap:3px; padding:9px 10px; height:auto; white-space:normal; line-height:1.3; text-align:left; ${isSel ? "border-color:var(--aeris-accent); background:rgba(212,175,55,0.18);" : ""}">
                <strong style="font-size:0.92em; color:${isSel ? "var(--aeris-accent-strong)" : "var(--aeris-text)"};">${escHtml(cat.label)}</strong>
                <span style="font-size:0.78em; color:var(--aeris-text-muted);">${escHtml(cat.shortDesc)}</span>
              </button>
            `;
          }).join("")}
        </div>
      </div>

      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <button type="button" id="mrp-confirm-btn" class="aeris-btn-primary" ${this.selectedCats.size === 0 ? "disabled" : ""} style="padding:9px 18px;">
          Confirm Recalled Intel (${this.selectedCats.size}/${this.picksAllowed})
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
    root.querySelectorAll(".mrp-cat-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.cat;
        if (this.selectedCats.has(id)) {
          this.selectedCats.delete(id);
        } else {
          if (this.selectedCats.size >= this.picksAllowed) {
            // Replace oldest selection cleanly if at cap
            const oldest = this.selectedCats.values().next().value;
            this.selectedCats.delete(oldest);
          }
          this.selectedCats.add(id);
        }
        this.render();
      });
    });

    root.querySelector("#mrp-confirm-btn")?.addEventListener("click", async () => {
      if (this._confirmed) return;
      this._confirmed = true;
      const chosen = Array.from(this.selectedCats);
      await this.close();
      if (typeof this.onConfirm === "function") await this.onConfirm(chosen);
    });
  }
}

// ─── PERSISTENT PARTY CREATURE DOSSIER VIEWER (APPLICATIONV2) ───────────────

export class MonsterDossierApp extends ApplicationV2 {
  constructor({ selectedKey = null } = {}, options = {}) {
    super(options);
    this.selectedKey = selectedKey;
    this.searchTerm = "";
  }

  static DEFAULT_OPTIONS = {
    id: "aeris-monster-dossier",
    window: {
      title: "Party Creature Dossier — Recalled Field Intel",
      icon: "fas fa-book-open",
      resizable: true
    },
    position: { width: 780, height: 560 },
    classes: ["aeris-workshop-app"]
  };

  async _renderHTML() {
    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    const dossiers = getIdentifiedDossiers();
    const list = Object.values(dossiers).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const q = this.searchTerm.trim().toLowerCase();
    const filtered = q ? list.filter(d => `${d.name} ${d.typeLabel}`.toLowerCase().includes(q)) : list;

    if (!this.selectedKey && filtered.length > 0) this.selectedKey = filtered[0].speciesKey;
    const active = dossiers[this.selectedKey] || filtered[0] || null;
    const isGM = Boolean(game.user?.isGM);

    wrapper.innerHTML = `
      <div class="aeris-columns" style="flex:1; min-height:0;">
        <div class="aeris-col aeris-panel" style="flex:0.85;">
          <div class="aeris-section-title">Identified Creatures (${list.length})</div>
          <input type="text" id="md-search" value="${escHtml(this.searchTerm)}" placeholder="Filter creatures or types..." style="margin-bottom:6px;" />
          <div class="aeris-list">
            ${filtered.map(d => `
              <div class="aeris-list-row md-select-row ${active?.speciesKey === d.speciesKey ? "selected" : ""}" data-key="${escHtml(d.speciesKey)}">
                <img src="${escHtml(d.img || "icons/svg/mystery-man.svg")}" width="28" height="28" style="border-radius:4px;" />
                <div class="aeris-row-main">
                  <span class="aeris-row-title">${escHtml(d.name)}</span>
                  <span class="aeris-row-sub">${escHtml(d.typeLabel)} · ${d.entries?.length || 0} facts</span>
                </div>
              </div>
            `).join("") || '<div class="aeris-empty-state">No creatures identified yet this campaign. Target a creature and click Identify!</div>'}
          </div>
        </div>

        <div class="aeris-col aeris-col-scroll aeris-panel" style="flex:1.45;">
          ${active ? `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding-bottom:8px; border-bottom:1px solid var(--aeris-border); margin-bottom:8px;">
              <div style="display:flex; align-items:center; gap:10px;">
                <img src="${escHtml(active.img || "icons/svg/mystery-man.svg")}" width="44" height="44" style="border-radius:6px; border:1px solid var(--aeris-accent);" />
                <div>
                  <strong style="font-size:1.15em; color:var(--aeris-accent-strong);">${escHtml(active.name)}</strong>
                  <div style="font-size:0.82em; color:var(--aeris-text-muted);">${escHtml(active.typeLabel)}${active.subtypes?.length ? ` (${escHtml(active.subtypes.join(", "))})` : ""}${isGM ? ` · CR ${escHtml(active.crDisplay)}` : ""}</div>
                </div>
              </div>
              ${isGM ? `<button type="button" id="md-delete-entry-btn" class="aeris-btn-mini" style="color:var(--aeris-danger);">Remove Entry</button>` : ""}
            </div>
            <div style="display:flex; flex-direction:column; gap:6px; font-size:0.86em;">
              ${(active.entries || []).map(e => `
                <div class="aeris-card" style="padding:7px 9px; border-left:3px solid ${isGM && e.factualState === "MISINFORMATION" ? "var(--aeris-danger)" : "var(--aeris-accent)"};">
                  <div style="display:flex; justify-content:space-between; font-size:0.76em; color:var(--aeris-text-muted); margin-bottom:2px;">
                    <span>${escHtml(e.traitType)} · Recalled by ${escHtml(e.sourceActor || "Party")}</span>
                    ${isGM ? `<strong style="color:${e.factualState === "MISINFORMATION" ? "var(--aeris-danger)" : "var(--aeris-success)"};">${escHtml(e.factualState)}</strong>` : ""}
                  </div>
                  <div style="line-height:1.4;">${e.formattedClaim}</div>
                  ${isGM && e.auditData ? `<div style="font-size:0.78em; color:var(--aeris-text-muted); margin-top:3px;">GM Truth: ${escHtml(e.auditData)}</div>` : ""}
                </div>
              `).join("") || '<div class="aeris-empty-state">No recorded notes yet.</div>'}
            </div>
          ` : '<div class="aeris-empty-state" style="margin-top:60px;">Select an identified creature on the left to review its Field Dossier.</div>'}
        </div>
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
    root.querySelector("#md-search")?.addEventListener("input", e => {
      this.searchTerm = e.target.value;
      this.render();
    });
    root.querySelectorAll(".md-select-row").forEach(row => {
      row.addEventListener("click", () => {
        this.selectedKey = row.dataset.key;
        this.render();
      });
    });
    root.querySelector("#md-delete-entry-btn")?.addEventListener("click", async () => {
      if (!game.user?.isGM || !this.selectedKey) return;
      const dossiers = getIdentifiedDossiers();
      delete dossiers[this.selectedKey];
      await game.settings.set(MODULE_ID, "identifiedDossiers", dossiers);
      this.selectedKey = null;
      ui.notifications.info("Removed creature from Party Dossier.");
      this.render();
    });
  }
}

// ─── SLEEK DARK-THEMED GM KNOWLEDGE AUDIT & LIVE INTEL MANAGER ──────────────

export class MonsterKnowledgeAuditDialog extends ApplicationV2 {
  constructor(payload, options = {}) {
    super(options);
    this.payload = payload;
  }

  static DEFAULT_OPTIONS = {
    id: "pf1ar-monster-audit-popup",
    window: {
      title: "GM Monster Identification Audit & Intel Manager",
      icon: "fas fa-book-skull",
      resizable: true
    },
    position: { width: 620, height: 660 },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"]
  };

  async _renderHTML() {
    const p = this.payload;
    const statusColor = p.outcome === "success" ? "#2ecc71" : p.outcome === "failure" ? "#f39c12" : "#e74c3c";
    const tax = p.taxonomy || {};
    // Track REAL revealed categories separately from MISINFORMATION categories!
    const trueRevealedCats = new Set();
    const misinfoCats = new Set();
    for (const a of (p.atoms || [])) {
      if (!a?.category) continue;
      if (a.factualState === "TRUE_FACT") trueRevealedCats.add(a.category);
      else if (a.factualState === "MISINFORMATION") misinfoCats.add(a.category);
    }
    const revealCategoryList = [
      { id: "identity", label: "Identity & Description" },
      ...INTEL_CATEGORIES.map(c => ({ id: c.id, label: c.label.split("&")[0].trim() }))
    ];

    const rows = (p.atoms || []).map(a => `
      <div style="border-bottom:1px solid var(--aeris-border); padding:6px 0;">
        <div style="display:flex; justify-content:space-between; margin-bottom:2px; font-size:0.78em;">
          <strong style="color:${a.factualState === "MISINFORMATION" ? "#e74c3c" : "#2ecc71"};">[${escHtml(a.factualState)}] ${escHtml(a.traitType)}</strong>
          <span style="color:var(--aeris-text-muted);">${escHtml(a.category || "")}</span>
        </div>
        <div style="font-size:0.84em; margin-bottom:3px; line-height:1.38;"><strong>Shown to Player:</strong> ${a.formattedClaim}</div>
        <div style="font-size:0.76em; color:var(--aeris-text-muted); background:rgba(0,0,0,0.22); padding:3px 6px; border-radius:4px;"><strong>GM Ground Truth:</strong> ${escHtml(a.auditData)}</div>
      </div>
    `).join("");

    const wrapper = document.createElement("div");
    wrapper.className = "aeris-app-shell";
    wrapper.innerHTML = `
      <div class="aeris-card" style="display:flex; align-items:center; justify-content:space-between; gap:10px; border-left:4px solid ${statusColor};">
        <div style="display:flex; align-items:center; gap:10px;">
          <img src="${escHtml(p.targetTokenImg)}" width="44" height="44" style="border-radius:6px; border:1px solid var(--aeris-accent);" />
          <div>
            <strong style="font-size:1.1em; color:var(--aeris-accent-strong);">${escHtml(p.targetTokenName)}</strong>
            <div style="font-size:0.8em; color:var(--aeris-text-muted);">
              ${escHtml(tax.typeLabel || "Creature")}${tax.subtypes?.length ? ` (${escHtml(tax.subtypes.join(", "))})` : ""} · CR ${escHtml(p.crDisplay)} · Rarity: <strong>${escHtml(String(tax.rarity || "standard").toUpperCase())}</strong>
            </div>
            <div style="font-size:0.78em; color:var(--aeris-text-muted);">
              Tested by <strong>${escHtml(p.sourceActorName)}</strong> via <strong>${escHtml(p.skillName)}</strong>${tax.detectedSource ? ` · Type source: <code>${escHtml(tax.detectedSource)}</code>` : ""}
            </div>
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:700; font-size:0.96em; color:${statusColor};">${escHtml(String(p.outcome || "").toUpperCase())}</div>
          <div style="font-size:0.78em; color:var(--aeris-text-muted);">DC ${p.targetDc} · Margin: ${p.margin >= 0 ? `+${p.margin}` : p.margin}</div>
        </div>
      </div>

      <div class="aeris-card aeris-col-scroll" style="flex:1; min-height:150px;">
        <div class="aeris-section-title" style="margin-bottom:4px;">Recalled Claims vs. Ground Truth</div>
        ${rows || '<div style="color:var(--aeris-text-muted); font-style:italic; padding:6px 0;">No knowledge recalled.</div>'}
      </div>

      <div class="aeris-card">
        <div class="aeris-section-title" style="margin-bottom:6px;">GM Live Reveal — Push Real Intel (Replaces False Info in Dossier)</div>
        <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:6px; margin-bottom:8px; font-size:0.8em;">
          ${revealCategoryList.map(cat => {
            const isTrue = trueRevealedCats.has(cat.id);
            const isFalse = !isTrue && misinfoCats.has(cat.id);
            const tagHtml = isTrue
              ? ` <span style="color:#2ecc71; font-size:0.86em;">(Revealed)</span>`
              : (isFalse ? ` <span style="color:#f39c12; font-size:0.86em;">(False Info)</span>` : "");
            return `
              <label style="display:flex; align-items:center; gap:5px; padding:4px 6px; background:#11141c; border:1px solid ${isFalse ? "rgba(243,156,18,0.45)" : isTrue ? "rgba(46,204,113,0.4)" : "var(--aeris-border)"}; border-radius:4px; cursor:pointer;">
                <input type="checkbox" class="gma-reveal-cat" value="${cat.id}" />
                <span>${escHtml(cat.label)}${tagHtml}</span>
              </label>
            `;
          }).join("")}
        </div>
        <input type="text" id="gma-custom-lore" placeholder="Optional custom GM lore / tactical hint to reveal..." style="width:100%; margin-bottom:8px;" />
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" id="gma-open-dossier-btn" class="aeris-btn-mini">Open Party Dossier</button>
            <button type="button" id="gma-clear-misinfo-btn" class="aeris-btn-mini" style="color:var(--aeris-warn);">Clear False Info</button>
            <button type="button" id="gma-reset-retry-btn" class="aeris-btn-mini">Reset Retry Lock</button>
            <button type="button" class="btn-whisper-chat aeris-btn-mini">Log Audit to Chat</button>
          </div>
          <button type="button" id="gma-push-reveal-btn" class="aeris-btn-primary" style="padding:6px 14px;">Reveal Selected to Party</button>
        </div>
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

    root.querySelector("#gma-open-dossier-btn")?.addEventListener("click", () => {
      new MonsterDossierApp({ selectedKey: this.payload.speciesKey }).render({ force: true });
    });

    root.querySelector("#gma-reset-retry-btn")?.addEventListener("click", async () => {
      const srcActor = this.payload.sourceActorId ? game.actors.get(this.payload.sourceActorId) : null;
      if (srcActor && this.payload.speciesKey) {
        const map = { ...(srcActor.getFlag(MODULE_ID, "idAttemptedSpecies") || {}) };
        delete map[this.payload.speciesKey];
        await srcActor.setFlag(MODULE_ID, "idAttemptedSpecies", map);
        ui.notifications.info(`Reset Identify retry lock on ${srcActor.name} for ${this.payload.targetTokenName}.`);
      } else {
        ui.notifications.info("No actor retry lock found to reset.");
      }
    });

    root.querySelector("#gma-clear-misinfo-btn")?.addEventListener("click", async () => {
      if (!game.user?.isGM || !this.payload.speciesKey) return;
      const dossiers = getIdentifiedDossiers();
      const entry = dossiers[this.payload.speciesKey];
      if (!entry) return ui.notifications.info("No Party Dossier entry exists for this creature yet.");
      const before = entry.entries.length;
      entry.entries = entry.entries.filter(e => e.factualState !== "MISINFORMATION");
      const removed = before - entry.entries.length;
      dossiers[this.payload.speciesKey] = entry;
      await game.settings.set(MODULE_ID, "identifiedDossiers", dossiers);
      ui.notifications.info(removed > 0
        ? `Removed ${removed} false claim${removed === 1 ? "" : "s"} from the Party Dossier for ${this.payload.targetTokenName}.`
        : `No false claims found in the Party Dossier for ${this.payload.targetTokenName}.`);
    });

    root.querySelector("#gma-push-reveal-btn")?.addEventListener("click", async () => {
      const cats = Array.from(root.querySelectorAll(".gma-reveal-cat:checked")).map(cb => cb.value);
      const customNote = String(root.querySelector("#gma-custom-lore")?.value || "").trim();
      if (!cats.length && !customNote) {
        return ui.notifications.warn("Check at least one category or type a custom GM lore note to reveal.");
      }

      const atoms = [];
      const targetActor = this.payload.targetActorId ? game.actors.get(this.payload.targetActorId) : null;
      // Always rescan live targetActor first so edits made to bio/traits appear immediately!
      const freshIntel = targetActor
        ? scanCreatureIntel(targetActor, { is10x: this.payload.is10x !== false, cfg: getIdentifyConfig() })
        : null;
      const freshBuckets = freshIntel?.buckets || this.payload.allBuckets || {};
      const freshIdentityAtom = freshIntel?.identityAtom || this.payload.identityAtom || null;

      const emptyCategoryNotes = {
        weaknesses: "<strong>Weaknesses:</strong> No special vulnerabilities or regeneration bypasses noted.",
        defenses: "<strong>Defenses:</strong> No special Damage Reduction, Energy Resistances, Spell Resistance, or Immunities.",
        specials: "<strong>Special Attacks:</strong> No notable special attacks or extraordinary offensive powers.",
        spells: "<strong>Spells &amp; SLAs:</strong> No spellcasting or spell-like abilities detected.",
        combat: "<strong>Combat Profile:</strong> Standard baseline combat profile for its kind.",
        ecology: "<strong>Ecology &amp; Lore:</strong> No unusual templates or additional field notes."
      };

      for (const c of cats) {
        if (c === "identity") {
          if (freshIdentityAtom) {
            atoms.push(freshIdentityAtom);
          } else {
            const tax = this.payload.taxonomy || {};
            atoms.push({
              id: "id_classification",
              category: "identity",
              traitType: "IDENTITY",
              factualState: "TRUE_FACT",
              formattedClaim: `Identified as <strong>${escHtml(this.payload.targetTokenName)}</strong> (${escHtml(tax.typeLabel || "Creature")}${tax.subtypes?.length ? ` — ${escHtml(tax.subtypes.join(", "))}` : ""}).`,
              auditData: `GM Identity Reveal`
            });
          }
          continue;
        }
        const bucketAtoms = freshBuckets[c] || [];
        if (bucketAtoms.length > 0) {
          atoms.push(...bucketAtoms);
        } else {
          atoms.push({
            id: `gm_empty_${c}`,
            category: c,
            traitType: c.toUpperCase(),
            factualState: "TRUE_FACT",
            formattedClaim: emptyCategoryNotes[c] || `<strong>${escHtml(c)}:</strong> None noted.`,
            auditData: `Verified none present on actor (${c})`
          });
        }
      }
      if (customNote) {
        atoms.push({
          id: `gm_note_${foundry.utils.randomID(6)}`,
          category: "ecology",
          traitType: "GM_LORE",
          factualState: "TRUE_FACT",
          formattedClaim: `<strong>Field Intel:</strong> ${escHtml(customNote)}`,
          auditData: "Custom GM Reveal"
        });
      }

      await MonsterKnowledgeEngine.dispatchResults({
        sourceActor: null,
        targetToken: { name: this.payload.targetTokenName, texture: { src: this.payload.targetTokenImg } },
        targetActor,
        intel: freshIntel,
        speciesKey: this.payload.speciesKey,
        outcome: "success",
        margin: this.payload.margin,
        targetDc: this.payload.targetDc,
        taxonomy: freshIntel?.taxonomy || this.payload.taxonomy,
        chosenCategories: cats,
        atoms,
        is10x: this.payload.is10x !== false,
        isGmReveal: true,
        broadcastPublic: true
      });

      // Update live Audit Dialog state so newly revealed truth replaces stale "(False Info)" markers!
      this.payload.atoms = [...(this.payload.atoms || []), ...atoms];
      if (freshIntel) {
        this.payload.allBuckets = freshIntel.buckets;
        this.payload.identityAtom = freshIntel.identityAtom;
        this.payload.taxonomy = {
          type: freshIntel.taxonomy.type,
          typeLabel: freshIntel.taxonomy.typeLabel,
          detectedSource: freshIntel.taxonomy.detectedSource,
          subtypes: freshIntel.taxonomy.subtypes || [],
          rarity: freshIntel.taxonomy.rarity,
          cr: freshIntel.taxonomy.cr
        };
      }
      ui.notifications.info(`Revealed ${atoms.length} fact${atoms.length === 1 ? "" : "s"} to the party and updated Creature Dossier.`);
      this.render();
    });

    root.querySelector(".btn-whisper-chat")?.addEventListener("click", async () => {
      const p = this.payload;
      const statusColor = p.outcome === "success" ? "#27ae60" : p.outcome === "failure" ? "#f39c12" : "#c0392b";
      const auditRows = (p.atoms || []).map(a => `
        <div style="border-bottom:1px solid rgba(0,0,0,0.08); padding:2px 0; font-size:0.8em;">
          <strong style="color:${a.factualState === "MISINFORMATION" ? "#c0392b" : "#27ae60"};">[${escHtml(a.factualState)}]</strong>
          <strong>${escHtml(a.traitType)}:</strong> ${escHtml(a.auditData)}
        </div>
      `).join("");
      await ChatMessage.create({
        content: `
          <div class="pf1 chat-card aeris-gm-audit" style="border-left:4px solid ${statusColor}; padding:6px 8px;">
            <strong>[GM Knowledge Audit] ${escHtml(p.targetTokenName)}</strong>
            <div style="font-size:0.84em; margin:3px 0;">
              <strong>Actor:</strong> ${escHtml(p.sourceActorName)} | <strong>Skill:</strong> ${escHtml(p.skillName)} | <strong>DC:</strong> ${p.targetDc} (CR ${escHtml(p.crDisplay)}) | <strong>Margin:</strong> ${p.margin >= 0 ? `+${p.margin}` : p.margin}
            </div>
            ${auditRows}
          </div>
        `,
        whisper: ChatMessage.getWhisperRecipients("GM").map(u => u.id)
      });
      ui.notifications.info("Audit card logged to GM chat.");
    });
  }
}

MonsterKnowledgeEngine.MonsterKnowledgeAuditDialog = MonsterKnowledgeAuditDialog;
MonsterKnowledgeEngine.MonsterRecallPickerApp = MonsterRecallPickerApp;
MonsterKnowledgeEngine.MonsterDossierApp = MonsterDossierApp;

Hooks.once("init", () => {
  MonsterKnowledgeEngine.registerSettings();
});

// Auto-persist player Identify reveals into World Dossier & open GM Audit when enabled
Hooks.on("createChatMessage", (message) => {
  if (!game.user?.isGM) return;
  const auditPayload = message.getFlag?.(MODULE_ID, "auditPayload");
  if (!auditPayload) return;

  MonsterKnowledgeEngine.lastAuditPayload = auditPayload;
  recordDossierEntry(auditPayload).catch(() => {});

  if (message.author?.id === game.user.id) return;
  if (auditPayload.isGmReveal) return;

  const cfg = getIdentifyConfig();
  if (cfg.autoOpenAuditOnIdentify) {
    new MonsterKnowledgeAuditDialog(auditPayload).render({ force: true });
  }
});

// Bind clickable "Dossier" button on every Identify chat card (Foundry v14 native HTML hook)
function _bindDossierChatButtons(_message, html) {
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root) return;
  root.querySelectorAll(".aeris-open-dossier-btn").forEach(btn => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      new MonsterDossierApp({ selectedKey: btn.dataset.species || null }).render({ force: true });
    });
  });
}

Hooks.on("renderChatMessageHTML", _bindDossierChatButtons);
Hooks.on("renderChatMessage", _bindDossierChatButtons);
