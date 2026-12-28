/**
 * @file conditions.mjs - 10x Granular Condition Engine (Foundry v14 + PF1e v12)
 */

const MODULE_ID = "pf1-altsheet-reworked";

// Complete 10x balance table for core Pathfinder 1e conditions
export const CORE_10X_CONDITIONS = {
  shaken: {
    changes: [
      { formula: "-20", operator: "add", target: "attack", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "savingThrows.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "skills.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "abilityChecks.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "init", type: "untyped", priority: 0 }
    ]
  },
  sickened: {
    changes: [
      { formula: "-20", operator: "add", target: "attack", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "damage", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "savingThrows.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "skills.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "abilityChecks.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "init", type: "untyped", priority: 0 }
    ]
  },
  frightened: {
    changes: [
      { formula: "-20", operator: "add", target: "attack", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "savingThrows.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "skills.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "abilityChecks.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "init", type: "untyped", priority: 0 }
    ]
  },
  panicked: {
    changes: [
      { formula: "-20", operator: "add", target: "savingThrows.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "skills.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "abilityChecks.all", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "init", type: "untyped", priority: 0 },
      { formula: "-40", operator: "add", target: "ac.normal", type: "untyped", priority: 0 }
    ]
  },
  entangled: {
    changes: [
      { formula: "-20", operator: "add", target: "attack", type: "untyped", priority: 0 },
      { formula: "-40", operator: "add", target: "dexPen", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "init", type: "untyped", priority: 0 }
    ]
  },
  grappled: {
    changes: [
      { formula: "-20", operator: "add", target: "attack", type: "untyped", priority: 0 },
      { formula: "-40", operator: "add", target: "dexPen", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "init", type: "untyped", priority: 0 }
    ]
  },
  pinned: {
    changes: [
      { formula: "-40", operator: "add", target: "ac.normal", type: "untyped", priority: 0 },
      { formula: "-40", operator: "add", target: "dexPen", type: "untyped", priority: 0 }
    ]
  },
  dazzled: {
    changes: [
      { formula: "-10", operator: "add", target: "attack", type: "untyped", priority: 0 },
      { formula: "-10", operator: "add", target: "skill.per", type: "untyped", priority: 0 }
    ]
  },
  fatigued: {
    changes: [
      { formula: "-20", operator: "add", target: "strPen", type: "untyped", priority: 0 },
      { formula: "-20", operator: "add", target: "dexPen", type: "untyped", priority: 0 }
    ]
  },
  exhausted: {
    changes: [
      { formula: "-60", operator: "add", target: "strPen", type: "untyped", priority: 0 },
      { formula: "-60", operator: "add", target: "dexPen", type: "untyped", priority: 0 }
    ]
  },
  prone: {
    changes: [
      { formula: "-40", operator: "add", target: "attack", type: "untyped", priority: 0 }
    ]
  }
};

function _patchConditionEntry(condition, customConfig) {
  if (!condition) return;

  const prevName = condition.name;
  const changes = foundry.utils.deepClone(customConfig.changes);

  if (typeof condition.updateSource === "function") {
    try {
      const updateObj = {};
      if (condition.mechanics !== undefined) updateObj["mechanics.changes"] = changes;
      if (condition.system !== undefined) updateObj["system.changes"] = changes;
      if (Object.keys(updateObj).length > 0) condition.updateSource(updateObj);
    } catch (e) {
      console.warn(`D200 Master | updateSource skipped for condition ${condition.id}:`, e);
    }
  }

  // Restore PF1e localized display name (updateSource re-initializes `name` back to raw `PF1.Condition.*` i18n keys)
  try {
    if (prevName && typeof prevName === "string" && !prevName.startsWith("PF1.")) {
      condition.name = prevName;
    } else if (typeof condition.name === "string" && condition.name.startsWith("PF1.") && globalThis.game?.i18n?.localize) {
      condition.name = game.i18n.localize(condition.name);
    }
  } catch (e) {}

  try {
    if (condition.system) condition.system.changes = foundry.utils.deepClone(changes);
    if (condition.mechanics) condition.mechanics.changes = foundry.utils.deepClone(changes);
    if (Array.isArray(condition.changes)) condition.changes = foundry.utils.deepClone(changes);
  } catch (e) {
    console.warn(`D200 Master | Direct condition patch failed for ${condition.id}:`, e);
  }
}

export function apply10xConditionRegistry() {
  try {
    if (!game.settings.get(MODULE_ID, "enable10xGranularity")) return;
  } catch (e) {
    return;
  }

  const registry = pf1.registry?.conditions;
  if (registry) {
    for (const [key, customData] of Object.entries(CORE_10X_CONDITIONS)) {
      const condition = registry.get(key) || registry.get(`${MODULE_ID}.${key}`);
      if (condition) _patchConditionEntry(condition, customData);
    }
  }

  if (pf1.config?.conditionDetails) {
    for (const [key, customData] of Object.entries(CORE_10X_CONDITIONS)) {
      if (pf1.config.conditionDetails[key]) {
        pf1.config.conditionDetails[key].changes = foundry.utils.deepClone(customData.changes);
      }
    }
  }

  if (game.actors?.contents) {
    for (const actor of game.actors.contents) {
      try {
        actor.reset();
      } catch (e) {
        console.warn(`D200 Master | Failed to reset actor ${actor.name}:`, e);
      }
    }
  }
}