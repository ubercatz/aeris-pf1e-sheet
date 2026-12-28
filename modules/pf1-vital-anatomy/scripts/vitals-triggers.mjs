/**
 * @file modules/pf1-vital-anatomy/scripts/vitals-triggers.mjs
 * Universal Event & Threshold Trigger Engine for PF1e Vitals + Downloadable Custom Art Alignment Template Generator.
 *
 * Supports BOTH World/GM Global Triggers AND Per-Actor Triggers (player or GM accessible):
 * - Trigger Conditions: Below %, Above/Recover %, Crippled (<=0), Debilitated (<= -Max), Restored Healthy,
 *   On Targeted Damage, On Targeted Heal, On Trauma Save Fail, On Trauma Save Pass, On Armor Section Break.
 * - Target Binding: Drag-and-drop ANY Buff, Item, Feat, Spell, or Macro directly into the trigger editor
 *   OR match dynamically by Item/Buff Tag or Name (`matchTag`) across any actor!
 * - Actions: Enable Buff (with optional Auto-Disable on recovery), Disable Buff, Use Item, Run Macro,
 *   Apply Extra Damage, Apply Healing, or Post Chat Alert.
 */

import { MODULE_ID, D200_MODULE_ID, DEFAULT_REGION_DEFS, getAnatomyGmConfig } from "./anatomy-config.mjs";
import { PLATE_REGION_PATHS } from "./silhouette-themes.mjs";

const { ApplicationV2 } = foundry.applications.api;

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export const TRIGGER_CONDITIONS = {
  below_pct:      "Drops Below % HP",
  above_pct:      "Recovers To / Above % HP",
  crippled:       "Becomes Crippled (<= 0 HP)",
  debilitated:    "Becomes Debilitated (<= -Max)",
  restored:       "Restored to Intact",
  on_damage:      "On Targeted Damage",
  on_heal:        "On Limb Healing",
  on_trauma_fail: "On Trauma Save Failed",
  on_trauma_pass: "On Trauma Save Passed",
  on_armor_break: "On Armor Section Broken"
};

export const TRIGGER_ACTIONS = {
  enable_buff:  "Enable Buff (Activate / Apply)",
  disable_buff: "Disable Buff",
  use_item:     "Use Item / Ability / Spell",
  run_macro:    "Execute Macro",
  apply_damage: "Deal Bonus Damage",
  apply_heal:   "Restore Bonus HP",
  chat_alert:   "Post Chat Alert"
};

export const TRIGGER_REGION_SCOPES = {
  any:       "Any Region",
  head:      "Any Head",
  torso:     "Torso",
  arm:       "Any Arm",
  leg:       "Any Leg",
  wing:      "Any Wing",
  leftArm:   "Left Arm Only",
  rightArm:  "Right Arm Only",
  leftLeg:   "Left Leg Only",
  rightLeg:  "Right Leg Only",
  tail:      "Tail Only"
};

function getItemsArray(actor) {
  if (!actor) return [];
  if (Array.isArray(actor.items?.contents)) return actor.items.contents;
  if (Array.isArray(actor.items)) return actor.items;
  return [];
}

export function getActorTriggers(actor) {
  const list = actor?.flags?.[MODULE_ID]?.triggers;
  return Array.isArray(list) ? list : [];
}

export function getGlobalTriggers(gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  return Array.isArray(cfg.globalTriggers) ? cfg.globalTriggers : [];
}

export function doesRegionMatchScope(region, scope) {
  if (!region) return false;
  const s = String(scope || "any");
  if (s === "any") return true;
  if (region.id === s) return true;
  if (region.group === s) return true;
  return false;
}

/**
 * Resolves a trigger's target document on `actor` via:
 * 1) Explicit dragged UUID (`targetUuid`), OR
 * 2) Dynamic Tag / Name match (`matchTag`) against actor's embedded items/buffs or world Macros!
 */
export async function resolveTriggerTarget(actor, trigger) {
  const items = getItemsArray(actor);
  const tag = String(trigger.matchTag || "").trim().toLowerCase();

  // 1. Try UUID first if provided
  if (trigger.targetUuid) {
    // Check if an embedded item on this actor already shares that UUID or sourceId/name
    const directEmbedded = items.find(i => i.uuid === trigger.targetUuid || i.id === trigger.targetUuid);
    if (directEmbedded) return { doc: directEmbedded, embedded: true };

    if (typeof globalThis.fromUuid === "function") {
      try {
        const fetched = await globalThis.fromUuid(trigger.targetUuid);
        if (fetched) {
          if (fetched.documentName === "Macro") return { doc: fetched, embedded: false, isMacro: true };
          if (fetched.documentName === "Item") {
            const byName = items.find(i => i.name.toLowerCase() === String(fetched.name || "").toLowerCase() && i.type === fetched.type);
            if (byName) return { doc: byName, embedded: true };
            return { doc: fetched, embedded: false };
          }
        }
      } catch (e) {}
    }
  }

  // 2. Tag / Name matching across actor's embedded Items/Buffs or World Macros
  if (tag) {
    if (trigger.actionMode === "run_macro") {
      const macros = Array.from(globalThis.game?.macros?.values?.() || globalThis.game?.macros?.contents || []);
      const foundMacro = macros.find(m => String(m.name || "").toLowerCase() === tag || String(m.name || "").toLowerCase().includes(tag));
      if (foundMacro) return { doc: foundMacro, embedded: false, isMacro: true };
    }

    const matchItemByTag = (it) => {
      const sysTag = String(it.system?.tag || "").toLowerCase();
      if (sysTag && sysTag === tag) return true;
      const rawTags = it.system?.tags;
      const tagArr = Array.isArray(rawTags)
        ? rawTags
        : (rawTags instanceof Set ? Array.from(rawTags) : (rawTags && typeof rawTags === "object" ? Object.values(rawTags) : []));
      if (tagArr.some(t => String(t || "").toLowerCase() === tag)) return true;
      const nm = String(it.name || "").toLowerCase();
      if (nm === tag || nm.includes(tag)) return true;
      return false;
    };

    const preferBuff = trigger.actionMode === "enable_buff" || trigger.actionMode === "disable_buff";
    const found = (preferBuff ? items.find(i => i.type === "buff" && matchItemByTag(i)) : null)
      || items.find(matchItemByTag);
    if (found) return { doc: found, embedded: true };
  }

  return null;
}

async function evalTriggerAmount(formula, rollFn = null) {
  const s = String(formula ?? "").trim();
  if (!s) return 0;
  if (/^[+-]?\d+$/.test(s)) return Math.abs(parseInt(s, 10));
  try {
    if (typeof rollFn === "function") return Math.max(0, Math.round(Number(await rollFn(s))));
    if (typeof Roll !== "undefined") {
      const r = new Roll(s, { flags: { [D200_MODULE_ID]: { disable10x: true } } });
      for (const t of (r.terms || [])) { t.options = t.options || {}; t.options._pf1arScaled = true; }
      await r.evaluate();
      return Math.max(0, Math.round(Number(r.total || 0)));
    }
  } catch (e) {}
  return 0;
}

// Re-entrancy guard prevents infinite trigger recursion
const _actorTriggerDepth = new Map();

/**
 * Evaluates and executes all matching Per-Actor + GM Global Triggers for a Vitals transition or event!
 *
 * @param {object} params
 * @param {Actor} params.actor
 * @param {string} params.regionId
 * @param {object} params.beforeRegion - region snapshot before change (optional)
 * @param {object} params.afterRegion - region snapshot after change
 * @param {object} params.afterState - full computed actor anatomy state
 * @param {string} params.eventType - "damage" | "heal" | "direct" | "trauma_fail" | "trauma_pass" | "armor_break"
 * @param {number} [params.amount] - numeric damage/heal amount if applicable
 * @param {object} [params.helpers] - optional callbacks `{ adjustHp, applyLimbDamage, applyLimbHeal, rollFn }`
 */
export async function evaluateVitalsTriggers({
  actor,
  regionId,
  beforeRegion = null,
  afterRegion = null,
  afterState = null,
  eventType = "direct",
  amount = 0,
  helpers = {}
}) {
  if (!actor || !afterRegion) return [];
  const depth = _actorTriggerDepth.get(actor.id) || 0;
  if (depth >= 2) return [];

  const gmCfg = getAnatomyGmConfig();
  const allTriggers = [
    ...getGlobalTriggers(gmCfg).map(t => ({ ...t, _scope: "global" })),
    ...getActorTriggers(actor).map(t => ({ ...t, _scope: "actor" }))
  ].filter(t => t && t.enabled !== false);

  if (allTriggers.length === 0) return [];

  _actorTriggerDepth.set(actor.id, depth + 1);
  const fired = [];

  try {
    const beforePct = beforeRegion ? Math.round((beforeRegion.hp / Math.max(1, beforeRegion.effectiveMax)) * 100) : 100;
    const afterPct = Math.round((afterRegion.hp / Math.max(1, afterRegion.effectiveMax)) * 100);
    const beforeStateKey = beforeRegion?.state || "healthy";
    const afterStateKey = afterRegion.state || "healthy";

    for (const trig of allTriggers) {
      if (!doesRegionMatchScope(afterRegion, trig.regionScope)) continue;

      const cond = String(trig.condition || "below_pct");
      const thr = Number(trig.thresholdPct ?? 50);
      const minAmt = Number(trig.minAmount ?? 0);

      let matched = false;
      let autoRevert = false;

      if (cond === "below_pct") {
        if (beforePct >= thr && afterPct < thr) matched = true;
        else if (trig.autoRevert === true && beforePct < thr && afterPct >= thr) autoRevert = true;
      } else if (cond === "above_pct") {
        if (beforePct < thr && afterPct >= thr) matched = true;
      } else if (cond === "crippled") {
        if (beforeStateKey !== "crippled" && beforeStateKey !== "debilitated" && (afterStateKey === "crippled" || afterStateKey === "debilitated")) matched = true;
        else if (trig.autoRevert === true && (beforeStateKey === "crippled" || beforeStateKey === "debilitated") && afterStateKey !== "crippled" && afterStateKey !== "debilitated") autoRevert = true;
      } else if (cond === "debilitated") {
        if (beforeStateKey !== "debilitated" && afterStateKey === "debilitated") matched = true;
        else if (trig.autoRevert === true && beforeStateKey === "debilitated" && afterStateKey !== "debilitated") autoRevert = true;
      } else if (cond === "restored") {
        if (beforeStateKey !== "healthy" && afterStateKey === "healthy") matched = true;
      } else if (cond === "on_damage") {
        if (eventType === "damage" && amount >= minAmt && amount > 0) matched = true;
      } else if (cond === "on_heal") {
        if (eventType === "heal" && amount >= minAmt && amount > 0) matched = true;
      } else if (cond === "on_trauma_fail") {
        if (eventType === "trauma_fail") matched = true;
      } else if (cond === "on_trauma_pass") {
        if (eventType === "trauma_pass") matched = true;
      } else if (cond === "on_armor_break") {
        if (eventType === "armor_break") matched = true;
      }

      if (!matched && !autoRevert) continue;

      const actionMode = autoRevert && trig.actionMode === "enable_buff" ? "disable_buff" : String(trig.actionMode || "enable_buff");
      const resultSummary = await executeTriggerAction({
        actor,
        trigger: trig,
        actionMode,
        region: afterRegion,
        state: afterState,
        eventType,
        amount,
        helpers
      });

      fired.push({
        triggerId: trig.id,
        name: trig.name || TRIGGER_CONDITIONS[cond] || cond,
        actionMode,
        autoRevert,
        regionId,
        resultSummary
      });
    }
  } finally {
    const nextD = (_actorTriggerDepth.get(actor.id) || 1) - 1;
    if (nextD <= 0) _actorTriggerDepth.delete(actor.id);
    else _actorTriggerDepth.set(actor.id, nextD);
  }

  return fired;
}

async function executeTriggerAction({ actor, trigger, actionMode, region, state, eventType, amount, helpers }) {
  try {
    if (actionMode === "enable_buff" || actionMode === "disable_buff") {
      const target = await resolveTriggerTarget(actor, trigger);
      const wantActive = actionMode === "enable_buff";
      if (!target?.doc) return "No matching buff found";

      if (target.embedded) {
        if (typeof target.doc.update === "function") {
          await target.doc.update({ "system.active": wantActive });
        }
        return `${wantActive ? "Activated" : "Deactivated"} ${target.doc.name}`;
      } else if (wantActive && typeof actor.createEmbeddedDocuments === "function") {
        const obj = typeof target.doc.toObject === "function" ? target.doc.toObject() : foundry.utils.deepClone(target.doc);
        delete obj._id;
        obj.system = { ...(obj.system || {}), active: true };
        await actor.createEmbeddedDocuments("Item", [obj]);
        return `Applied ${obj.name}`;
      }
      return "Skipped";
    }

    if (actionMode === "use_item") {
      const target = await resolveTriggerTarget(actor, trigger);
      if (target?.doc && typeof target.doc.use === "function") {
        await target.doc.use({ skipDialog: trigger.skipDialog === true });
        return `Used ${target.doc.name}`;
      }
      return "No matching item found";
    }

    if (actionMode === "run_macro") {
      const target = await resolveTriggerTarget(actor, trigger);
      if (target?.doc && typeof target.doc.execute === "function") {
        await target.doc.execute({ actor, region, state, eventType, amount, trigger });
        return `Ran macro ${target.doc.name}`;
      }
      return "No matching macro found";
    }

    if (actionMode === "apply_damage") {
      const val = await evalTriggerAmount(trigger.valueFormula || "10", helpers.rollFn);
      if (val > 0) {
        if (trigger.applyToLimb && typeof helpers.applyLimbDamage === "function") {
          await helpers.applyLimbDamage(actor, region.id, val, { sourceLabel: trigger.name || "Vitals Trigger", postChat: true });
        } else if (typeof helpers.adjustHp === "function") {
          await helpers.adjustHp(actor, -val);
        }
        return `Dealt ${val} bonus damage`;
      }
      return "0 damage";
    }

    if (actionMode === "apply_heal") {
      const val = await evalTriggerAmount(trigger.valueFormula || "10", helpers.rollFn);
      if (val > 0) {
        if (trigger.applyToLimb && typeof helpers.applyLimbHeal === "function") {
          await helpers.applyLimbHeal(actor, region.id, val, { sourceLabel: trigger.name || "Vitals Trigger", postChat: true });
        } else if (typeof helpers.adjustHp === "function") {
          await helpers.adjustHp(actor, val);
        }
        return `Restored ${val} HP`;
      }
      return "0 heal";
    }

    if (actionMode === "chat_alert" && typeof ChatMessage !== "undefined") {
      const msgText = String(trigger.chatText || `${actor.name}: ${region.label} triggered ${trigger.name || "Vitals Event"}!`)
        .replace(/\{actor\}/gi, actor.name)
        .replace(/\{region\}/gi, region.label)
        .replace(/\{hp\}/gi, String(region.hp))
        .replace(/\{status\}/gi, region.statusLabel);
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="pf1 chat-card va-chat-card" style="padding:7px 9px; border-left:4px solid #f2cf84;"><strong>${escHtml(trigger.name || "Vitals Event")}</strong><div style="font-size:0.85em; margin-top:2px;">${escHtml(msgText)}</div></div>`
      });
      return "Posted chat alert";
    }
  } catch (err) {
    console.warn(`[${MODULE_ID}] Trigger execution warning (${trigger.name || trigger.id}):`, err);
  }
  return "";
}

/**
 * Generates an exact 600×900 (2:3) SVG Custom Art Alignment Template showing every interactive body region
 * so users/artists can paint or drop custom character artwork that aligns pixel-for-pixel with Vitals overlays!
 */
export function buildCustomBodyTemplateSvg() {
  const regionMeta = [
    { id: "head",      label: "HEAD",      cx: 100, cy: 40,  color: "#00bcd4" },
    { id: "torso",     label: "TORSO",     cx: 100, cy: 112, color: "#4caf50" },
    { id: "rightArm",  label: "R. ARM",    cx: 50,  cy: 122, color: "#ff9800" },
    { id: "leftArm",   label: "L. ARM",    cx: 150, cy: 122, color: "#ff9800" },
    { id: "rightLeg",  label: "R. LEG",    cx: 84,  cy: 222, color: "#ab47bc" },
    { id: "leftLeg",   label: "L. LEG",    cx: 116, cy: 222, color: "#ab47bc" },
    { id: "rightWing", label: "R. WING*",  cx: 36,  cy: 104, color: "#607d8b", dashed: true },
    { id: "leftWing",  label: "L. WING*",  cx: 164, cy: 104, color: "#607d8b", dashed: true },
    { id: "tail",      label: "TAIL*",     cx: 132, cy: 236, color: "#607d8b", dashed: true }
  ];

  const shapes = regionMeta.map(rm => {
    const d = PLATE_REGION_PATHS[rm.id];
    if (!d) return "";
    return `
      <g id="region-${rm.id}">
        <path d="${d}" fill="${rm.color}" fill-opacity="${rm.dashed ? "0.10" : "0.22"}" stroke="${rm.color}" stroke-width="${rm.dashed ? "1.0" : "1.6"}" ${rm.dashed ? 'stroke-dasharray="3 2"' : ""} stroke-linejoin="round" />
        <text x="${rm.cx}" y="${rm.cy}" text-anchor="middle" dominant-baseline="middle" font-family="Segoe UI, Arial, sans-serif" font-size="${rm.dashed ? "5.5" : "6.8"}" font-weight="700" fill="${rm.color}">${rm.label}</text>
      </g>
    `;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 200 300">
  <defs>
    <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
      <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(140,160,190,0.22)" stroke-width="0.4"/>
    </pattern>
  </defs>
  <rect x="0" y="0" width="200" height="300" fill="#101520"/>
  <rect x="0" y="0" width="200" height="300" fill="url(#grid)"/>
  <line x1="100" y1="0" x2="100" y2="300" stroke="rgba(255,255,255,0.25)" stroke-width="0.5" stroke-dasharray="3 2"/>
  <rect x="2" y="2" width="196" height="296" fill="none" stroke="rgba(242,207,132,0.55)" stroke-width="0.8"/>
  <text x="100" y="9" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="5.5" font-weight="700" fill="#f2cf84">VITALS CUSTOM ART ALIGNMENT TEMPLATE (600x900 · 2:3)</text>
  ${shapes}
  <text x="100" y="294" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="4.4" fill="#9fb2cc">Draw your character facing forward inside these contours (*dashed = optional preset limbs)</text>
</svg>`;
}

/**
 * Triggers a browser download of the Custom Art Alignment Template as either `.svg` or `600×900` `.png`!
 */
export async function downloadCustomBodyTemplate(format = "png") {
  const svgMarkup = buildCustomBodyTemplateSvg();
  if (format === "svg") {
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vitals-body-template-600x900.svg";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  // Convert crisp SVG to 600x900 PNG via offscreen Canvas
  return new Promise((resolve) => {
    const img = new Image();
    const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 600;
        canvas.height = 900;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, 600, 900);
        URL.revokeObjectURL(url);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return resolve(false);
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement("a");
          a.href = pngUrl;
          a.download = "vitals-body-template-600x900.png";
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
          resolve(true);
        }, "image/png");
      } catch (e) {
        URL.revokeObjectURL(url);
        resolve(false);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    img.src = url;
  });
}

/**
 * Interactive ApplicationV2 Trigger Manager for Per-Actor OR Global Triggers.
 * Supports drag-and-drop of Buffs, Items, Feats, Spells, or Macros AND tag/name matching!
 */
export class VitalsTriggersApp extends ApplicationV2 {
  constructor(options = {}) {
    super(options);
    this.actor = options.actor || null; // null = Global GM triggers
    this.triggers = foundry.utils.deepClone(
      this.actor ? getActorTriggers(this.actor) : getGlobalTriggers()
    );
  }

  static DEFAULT_OPTIONS = {
    id: "va-triggers-manager",
    window: {
      title: "Vitals Event Triggers",
      resizable: true
    },
    position: {
      width: 780,
      height: 640
    },
    classes: ["va-gm-app"]
  };

  get title() {
    return this.actor ? `Vitals Triggers — ${this.actor.name}` : "Vitals Global Triggers";
  }

  async _prepareContext() {
    return {
      isGlobal: !this.actor,
      actorName: this.actor?.name || "All Actors (Global)",
      triggers: this.triggers
    };
  }

  async _renderHTML(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "va-gm-shell";

    const rowsHtml = data.triggers.length === 0
      ? `<div style="padding:18px; text-align:center; opacity:0.75; font-size:0.88em; border:1px dashed #3d4a64; border-radius:6px;">
           No triggers configured yet. Click <strong>Add Trigger</strong> below or drag any Buff, Item, Spell, or Macro onto the dropzone!
         </div>`
      : data.triggers.map((t, idx) => `
          <div class="va-gm-card va-trig-row" data-idx="${idx}" style="padding:9px 10px; gap:7px;">
            <div style="display:grid; grid-template-columns: 22px 1.2fr 1.1fr 1fr 28px; gap:6px; align-items:center;">
              <input type="checkbox" class="va-tr-enabled" ${t.enabled !== false ? "checked" : ""} title="Enable/Disable Trigger" />
              <input type="text" class="va-tr-name" value="${escHtml(t.name || "")}" placeholder="Trigger Name (e.g. Second Wind)" />
              <select class="va-tr-scope">
                ${Object.entries(TRIGGER_REGION_SCOPES).map(([k, lbl]) => `<option value="${k}" ${(t.regionScope || "any") === k ? "selected" : ""}>${escHtml(lbl)}</option>`).join("")}
              </select>
              <select class="va-tr-cond">
                ${Object.entries(TRIGGER_CONDITIONS).map(([k, lbl]) => `<option value="${k}" ${(t.condition || "below_pct") === k ? "selected" : ""}>${escHtml(lbl)}</option>`).join("")}
              </select>
              <button type="button" class="va-tr-del-btn" title="Delete Trigger" style="padding:2px 6px; background:#5c1f1a; color:#fff; border:1px solid #c0392b; border-radius:4px; cursor:pointer;">×</button>
            </div>

            <div style="display:grid; grid-template-columns: 1.1fr 1fr 1.4fr; gap:6px; align-items:center; font-size:0.84em;">
              <div>
                <label style="display:block; font-size:0.82em; opacity:0.8;">Action</label>
                <select class="va-tr-action" style="width:100%;">
                  ${Object.entries(TRIGGER_ACTIONS).map(([k, lbl]) => `<option value="${k}" ${(t.actionMode || "enable_buff") === k ? "selected" : ""}>${escHtml(lbl)}</option>`).join("")}
                </select>
              </div>
              <div>
                <label style="display:block; font-size:0.82em; opacity:0.8;">${["below_pct", "above_pct"].includes(t.condition || "below_pct") ? "Threshold (%)" : ["on_damage", "on_heal"].includes(t.condition) ? "Min Amount" : "Value / Formula"}</label>
                ${["below_pct", "above_pct"].includes(t.condition || "below_pct")
                  ? `<input type="number" class="va-tr-thr" value="${Number(t.thresholdPct ?? 50)}" min="1" max="100" style="width:100%;" />`
                  : ["on_damage", "on_heal"].includes(t.condition)
                    ? `<input type="number" class="va-tr-minamt" value="${Number(t.minAmount ?? 1)}" min="0" style="width:100%;" />`
                    : `<input type="text" class="va-tr-val" value="${escHtml(t.valueFormula || "")}" placeholder="e.g. 1d20 or 15" style="width:100%;" />`
                }
              </div>
              <div>
                <label style="display:block; font-size:0.82em; opacity:0.8;">Match Tag / Name OR Dragged Document</label>
                <div class="va-tr-dropzone" data-idx="${idx}" style="display:flex; gap:4px; align-items:center;">
                  <input type="text" class="va-tr-tag" value="${escHtml(t.matchTag || "")}" placeholder="Tag / Item / Macro name..." style="flex:1;" />
                  ${t.targetName ? `<span style="font-size:0.8em; padding:2px 6px; border-radius:4px; background:#23304a; border:1px solid #4c6696; white-space:nowrap; max-width:130px; overflow:hidden; text-overflow:ellipsis;" title="Linked: ${escHtml(t.targetName)} (${escHtml(t.targetUuid)})">${escHtml(t.targetName)}</span>` : ""}
                </div>
              </div>
            </div>

            ${["apply_damage", "apply_heal", "chat_alert"].includes(t.actionMode) ? `
              <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; font-size:0.82em;">
                ${t.actionMode === "chat_alert"
                  ? `<input type="text" class="va-tr-chat" value="${escHtml(t.chatText || "")}" placeholder="Message ({actor}, {region}, {hp}, {status})" style="grid-column: 1 / -1;" />`
                  : `<input type="text" class="va-tr-val" value="${escHtml(t.valueFormula || "1d10")}" placeholder="Damage/Heal Formula (e.g. 1d20)" />
                     <label style="display:flex; align-items:center; gap:5px;"><input type="checkbox" class="va-tr-limb" ${t.applyToLimb ? "checked" : ""} /> Apply to Struck Region</label>`
                }
              </div>
            ` : `
              <div style="display:flex; gap:12px; font-size:0.8em; opacity:0.88;">
                ${(t.actionMode || "enable_buff") === "enable_buff" ? `<label style="display:flex; align-items:center; gap:5px;"><input type="checkbox" class="va-tr-revert" ${t.autoRevert ? "checked" : ""} /> Auto-disable buff when limb recovers</label>` : ""}
                <span style="opacity:0.7;">Drop a Buff, Item, or Macro anywhere on this card to link it directly.</span>
              </div>
            `}
          </div>
        `).join("");

    wrapper.innerHTML = `
      <div class="va-gm-body" style="padding:12px; gap:10px;">
        <div class="va-gm-card" style="padding:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div>
              <strong style="color:#f2cf84; font-size:0.95em;">${escHtml(data.actorName)}</strong>
              <div style="font-size:0.8em; opacity:0.78;">Trigger Buffs, Items, Spells, Macros, Healing, Damage, or Chat Alerts on any limb threshold or combat event.</div>
            </div>
            <button type="button" id="va-tr-add-btn" class="va-btn-primary">Add Trigger</button>
          </div>
          <div id="va-tr-global-drop" style="margin-top:6px; padding:8px; text-align:center; border:1.5px dashed #4a5e85; border-radius:6px; font-size:0.82em; background:#101522; color:#b8c8e6;">
            Drag and drop any Buff, Item, Spell, or Macro here to instantly create a trigger
          </div>
        </div>
        ${rowsHtml}
      </div>
      <footer class="va-gm-footer">
        <span style="font-size:0.8em; opacity:0.75;">${data.triggers.length} trigger${data.triggers.length === 1 ? "" : "s"}</span>
        <div style="display:flex; gap:8px;">
          <button type="button" id="va-tr-cancel-btn" data-action="close" class="va-btn-secondary">Cancel</button>
          <button type="button" id="va-tr-save-btn" class="va-btn-primary">Save Triggers</button>
        </div>
      </footer>
    `;
    return wrapper;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  async _resolveDroppedDoc(ev) {
    try {
      const raw = ev.dataTransfer?.getData("text/plain");
      if (!raw) return null;
      const data = JSON.parse(raw);
      let doc = null;
      if (data.uuid && typeof fromUuid === "function") doc = await fromUuid(data.uuid);
      else if (data.type === "Macro" && data.id) doc = game.macros?.get(data.id);
      if (!doc) return null;
      const actionMode = doc.documentName === "Macro" ? "run_macro"
        : (doc.type === "buff" ? "enable_buff" : "use_item");
      return {
        uuid: doc.uuid,
        name: doc.name,
        tag: doc.system?.tag || doc.name,
        actionMode
      };
    } catch (e) {
      return null;
    }
  }

  _onRender() {
    const root = this.element;
    if (!root) return;

    root.querySelector("#va-tr-add-btn")?.addEventListener("click", () => {
      this.triggers.push({
        id: foundry.utils.randomID(8),
        enabled: true,
        name: "New Trigger",
        regionScope: "any",
        condition: "below_pct",
        thresholdPct: 50,
        minAmount: 1,
        actionMode: "enable_buff",
        matchTag: "",
        targetUuid: "",
        targetName: "",
        valueFormula: "1d10",
        autoRevert: true,
        applyToLimb: false,
        chatText: ""
      });
      this.render();
    });

    const globalDrop = root.querySelector("#va-tr-global-drop");
    if (globalDrop) {
      globalDrop.addEventListener("dragover", (ev) => { ev.preventDefault(); globalDrop.style.borderColor = "#f2cf84"; });
      globalDrop.addEventListener("dragleave", () => { globalDrop.style.borderColor = "#4a5e85"; });
      globalDrop.addEventListener("drop", async (ev) => {
        ev.preventDefault();
        globalDrop.style.borderColor = "#4a5e85";
        const dropped = await this._resolveDroppedDoc(ev);
        if (!dropped) return;
        this.triggers.push({
          id: foundry.utils.randomID(8),
          enabled: true,
          name: dropped.name,
          regionScope: "any",
          condition: "below_pct",
          thresholdPct: 50,
          minAmount: 1,
          actionMode: dropped.actionMode,
          matchTag: dropped.tag,
          targetUuid: dropped.uuid,
          targetName: dropped.name,
          valueFormula: "1d10",
          autoRevert: dropped.actionMode === "enable_buff",
          applyToLimb: false,
          chatText: ""
        });
        this.render();
      });
    }

    root.querySelectorAll(".va-trig-row").forEach(row => {
      const idx = Number(row.dataset.idx);
      const t = this.triggers[idx];
      if (!t) return;

      row.querySelector(".va-tr-enabled")?.addEventListener("change", (e) => { t.enabled = e.target.checked; });
      row.querySelector(".va-tr-name")?.addEventListener("input", (e) => { t.name = e.target.value; });
      row.querySelector(".va-tr-scope")?.addEventListener("change", (e) => { t.regionScope = e.target.value; });
      row.querySelector(".va-tr-cond")?.addEventListener("change", (e) => { t.condition = e.target.value; this.render(); });
      row.querySelector(".va-tr-action")?.addEventListener("change", (e) => { t.actionMode = e.target.value; this.render(); });
      row.querySelector(".va-tr-thr")?.addEventListener("change", (e) => { t.thresholdPct = parseInt(e.target.value, 10) || 50; });
      row.querySelector(".va-tr-minamt")?.addEventListener("change", (e) => { t.minAmount = parseInt(e.target.value, 10) || 0; });
      row.querySelector(".va-tr-tag")?.addEventListener("input", (e) => { t.matchTag = e.target.value; });
      row.querySelector(".va-tr-val")?.addEventListener("input", (e) => { t.valueFormula = e.target.value; });
      row.querySelector(".va-tr-chat")?.addEventListener("input", (e) => { t.chatText = e.target.value; });
      row.querySelector(".va-tr-revert")?.addEventListener("change", (e) => { t.autoRevert = e.target.checked; });
      row.querySelector(".va-tr-limb")?.addEventListener("change", (e) => { t.applyToLimb = e.target.checked; });
      row.querySelector(".va-tr-del-btn")?.addEventListener("click", () => { this.triggers.splice(idx, 1); this.render(); });

      row.addEventListener("dragover", (ev) => { ev.preventDefault(); row.style.borderColor = "#f2cf84"; });
      row.addEventListener("dragleave", () => { row.style.borderColor = ""; });
      row.addEventListener("drop", async (ev) => {
        ev.preventDefault();
        row.style.borderColor = "";
        const dropped = await this._resolveDroppedDoc(ev);
        if (!dropped) return;
        t.targetUuid = dropped.uuid;
        t.targetName = dropped.name;
        if (!t.matchTag) t.matchTag = dropped.tag;
        t.actionMode = dropped.actionMode;
        if (!t.name || t.name === "New Trigger") t.name = dropped.name;
        this.render();
      });
    });

    root.querySelector("#va-tr-cancel-btn")?.addEventListener("click", (ev) => {
      ev.preventDefault();
      this.close();
    });

    root.querySelector("#va-tr-save-btn")?.addEventListener("click", async () => {
      if (this.actor) {
        await this.actor.setFlag(MODULE_ID, "triggers", foundry.utils.deepClone(this.triggers));
        ui.notifications?.info(`Saved Vitals triggers for ${this.actor.name}.`);
      } else {
        const curCfg = foundry.utils.deepClone(getAnatomyGmConfig());
        curCfg.globalTriggers = foundry.utils.deepClone(this.triggers);
        await game.settings.set(MODULE_ID, "vitalAnatomyConfig", curCfg);
        ui.notifications?.info("Saved global Vitals triggers.");
      }
      await this.close();
    });
  }
}

export function openVitalsTriggersDialog(actor = null) {
  if (!actor && !game.user?.isGM) {
    return ui.notifications?.warn("Only the GM can edit global Vitals triggers.");
  }
  new VitalsTriggersApp({ actor }).render({ force: true });
}
