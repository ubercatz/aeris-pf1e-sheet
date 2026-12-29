/**
 * @file scripts/sheet-craft-buttons.mjs
 * Injects inline Workshop launch buttons next to Craft & Profession skills
 * (rank >= 1) on native PF1e v12 Actor sheets, with optional Workbench / Station
 * proximity enforcement.
 */

import { MODULE_ID, checkCraftingStationProximity } from "./artisan-tools-registry.mjs";
import { resolveSmartDisciplineType } from "./player-workshop.mjs";
import { getWorkshopIcon } from "./workshop-icons.mjs";

function _findMatchingCraftSkill(actor, rowEl) {
  const itemId = rowEl.dataset?.itemId || rowEl.getAttribute("data-item-id");
  const skillAttr = rowEl.dataset?.skill || rowEl.dataset?.skillId || rowEl.getAttribute("data-skill") || "";

  // 1. Direct match via PF1e v12 embedded skill item ID
  if (itemId) {
    const skl = actor.items.get(itemId);
    if (skl && skl.type === "skill") {
      const sys = skl.system || {};
      if (sys.subskills === true && !sys.grouping) return null;
      const grouping = String(sys.grouping || "").toLowerCase();
      const nameLow = String(skl.name || "").toLowerCase();
      const isCraftOrProf = ["craft", "crf", "profession", "pro"].includes(grouping)
        || /^(craft|profession)\b/i.test(nameLow);
      if (!isCraftOrProf) return null;
      const rank = Number(sys.rank ?? sys.ranks ?? 0);
      if (rank < 1) return null;
      const fullId = sys.fullIdentifier || (grouping ? `${grouping}.${sys.identifier || skl.id}` : (sys.identifier || skl.id));
      return {
        key: `skill:${fullId}`,
        name: skl.name,
        identifier: sys.identifier || "",
        rank
      };
    }
  }

  // 2. Match via `data-skill` path (e.g., "craft.weapons", "crf.subSkills.cw", "profession.cobbler")
  if (skillAttr) {
    const parts = skillAttr.split(".");
    const rootKey = parts[0]?.toLowerCase();
    const subKey = parts[parts.length - 1];
    if (!["craft", "crf", "profession", "pro"].includes(rootKey) || parts.length < 2) return null;

    // Look up embedded skill item first
    const embedded = (actor.itemTypes?.skill || []).find(s => {
      const g = String(s.system?.grouping || "").toLowerCase();
      const id = String(s.system?.identifier || "").toLowerCase();
      return g === rootKey && id === subKey.toLowerCase();
    });
    if (embedded) {
      const rank = Number(embedded.system?.rank ?? 0);
      if (rank < 1) return null;
      const fullId = embedded.system?.fullIdentifier || `${rootKey}.${subKey}`;
      return { key: `skill:${fullId}`, name: embedded.name, identifier: subKey, rank };
    }

    // Fallback to actor.system.skills
    const subObj = actor.system?.skills?.[rootKey]?.subSkills?.[subKey];
    if (subObj) {
      const rank = Number(subObj.rank ?? subObj.ranks ?? 0);
      if (rank < 1) return null;
      return {
        key: `skill:${rootKey}.${subKey}`,
        name: subObj.name || subKey,
        identifier: subKey,
        rank
      };
    }
  }

  return null;
}

export function injectActorSheetCraftButtons(app, html) {
  const actor = app?.document || app?.actor;
  if (!actor || !actor.isOwner) return;

  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!root) return;

  const candidateRows = root.querySelectorAll(
    'li.skill, li.sub-skill, tr.skill, li[data-item-id], tr[data-item-id], li[data-skill], tr[data-skill], .skill[data-item-id], .skill[data-skill]'
  );

  const seenSkillKeys = new Set();

  for (const row of candidateRows) {
    // Never inject inside interactive controls (e.g., the d20 roll button which can also carry data-item-id/data-skill)
    if (row.matches("a, button, input, select, i, span, label, img, .rollable, .skill-roll, .action")) continue;
    if (row.closest('[data-aeris-craft-row="1"]')) continue;
    if (row.querySelector(".aeris-skill-craft-btn")) continue;

    const matched = _findMatchingCraftSkill(actor, row);
    if (!matched) continue;

    // Guarantee at most one hammer button per unique skill on the sheet
    if (seenSkillKeys.has(matched.key)) continue;
    seenSkillKeys.add(matched.key);
    row.dataset.aerisCraftRow = "1";

    const cleanSub = String(matched.name || matched.identifier || "")
      .replace(/^(craft|profession)\s*[:(]\s*/i, "")
      .replace(/\)\s*$/, "")
      .trim();
    const disciplineType = resolveSmartDisciplineType(cleanSub, matched.identifier);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "aeris-skill-craft-btn";
    btn.title = `Open Artisan's Workbench for ${matched.name}`;
    btn.innerHTML = getWorkshopIcon("anvil", { size: 12 });

    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();

      const prox = checkCraftingStationProximity(actor, disciplineType);
      if (!prox.allowed) {
        ui.notifications.warn(prox.reason);
        return;
      }

      const mod = game.modules.get(MODULE_ID);
      if (mod?.api?.openPlayerWorkshop) {
        await mod.api.openPlayerWorkshop(actor, matched.key);
      }
    });

    // Place exclusively alongside the skill's name label, never inside roll/dice controls
    const nameCell = row.querySelector(".skill-name:not(.rollable), .item-name:not(.rollable), .name:not(.rollable), h4:not(.rollable), td.name, td:first-child");
    if (nameCell && !nameCell.matches("a, button, .rollable, .skill-roll")) {
      if (nameCell.matches("h4, span, label")) {
        nameCell.insertAdjacentElement("afterend", btn);
      } else {
        const innerLabel = nameCell.querySelector("h4, label, span.name, span.skill-name");
        if (innerLabel && !innerLabel.closest("a, button, .rollable")) {
          innerLabel.insertAdjacentElement("afterend", btn);
        } else {
          nameCell.appendChild(btn);
        }
      }
    } else {
      const firstNonRollChild = Array.from(row.children).find(el => !el.matches("a, button, .rollable, .skill-roll"));
      if (firstNonRollChild) firstNonRollChild.appendChild(btn);
      else row.appendChild(btn);
    }
  }
}
