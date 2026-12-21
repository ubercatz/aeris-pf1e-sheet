/**
 * @file scripts/sheet-craft-buttons.mjs
 * Injects inline Workshop launch buttons next to Craft & Profession skills
 * (rank >= 1) on native PF1e v12 Actor sheets, with optional Workbench / Station
 * proximity enforcement.
 */

import { MODULE_ID, checkCraftingStationProximity } from "./artisan-tools-registry.mjs";
import { resolveSmartDisciplineType } from "./player-workshop.mjs";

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
    'li.skill, li.sub-skill, tr.skill, [data-skill], [data-item-id]'
  );

  for (const row of candidateRows) {
    if (row.querySelector(".aeris-skill-craft-btn")) continue;

    const matched = _findMatchingCraftSkill(actor, row);
    if (!matched) continue;

    const cleanSub = String(matched.name || matched.identifier || "")
      .replace(/^(craft|profession)\s*[:(]\s*/i, "")
      .replace(/\)\s*$/, "")
      .trim();
    const disciplineType = resolveSmartDisciplineType(cleanSub, matched.identifier);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "aeris-skill-craft-btn";
    btn.title = `Open Artisan's Workbench for ${matched.name}`;
    btn.innerHTML = `<i class="fas fa-hammer"></i>`;

    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();

      const prox = checkCraftingStationProximity(actor, disciplineType);
      if (!prox.allowed) {
        ui.notifications.warn(`⚒️ ${prox.reason}`);
        return;
      }

      const mod = game.modules.get(MODULE_ID);
      if (mod?.api?.openPlayerWorkshop) {
        await mod.api.openPlayerWorkshop(actor, matched.key);
      }
    });

    const nameCell = row.querySelector(".skill-name, .item-name, .name, h4, a.rollable") || row.firstElementChild || row;
    if (nameCell && nameCell.parentElement) {
      if (nameCell.matches("a, h4, span")) {
        nameCell.insertAdjacentElement("afterend", btn);
      } else {
        nameCell.appendChild(btn);
      }
    } else {
      row.appendChild(btn);
    }
  }
}
