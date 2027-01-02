/**
 * @file modules/pf1-vital-anatomy/scripts/anatomy-config.mjs
 * Region definitions, anatomy presets, GM-editable debuff tables, settings defaults,
 * and native PF1e v12 `buffTargets` registration so any Item, Feat, Equipment, or Buff
 * can target Vital Anatomy stats just like Strength, AC, or Saving Throws.
 */

export const MODULE_ID = "pf1-vital-anatomy";
export const D200_MODULE_ID = "pf1-altsheet-reworked";

/**
 * Native PF1e v12 Item/Buff Change target keys exposed under the "Vital Anatomy" category.
 * Items/Feats/Buffs can add Changes pointing at these targets directly in the native PF1e Item Sheet!
 */
export const VITAL_ANATOMY_CHANGE_TARGETS = {
  vitalAnatomyNegFloor: {
    label: "Vitals: All Limbs Negative Floor",
    category: "vitalAnatomy",
    statKey: "negFloorAll"
  },
  vitalAnatomyNegFloorHead: {
    label: "Vitals: Head Negative Floor",
    category: "vitalAnatomy",
    statKey: "negFloor_head"
  },
  vitalAnatomyNegFloorTorso: {
    label: "Vitals: Torso Negative Floor",
    category: "vitalAnatomy",
    statKey: "negFloor_torso"
  },
  vitalAnatomyNegFloorArm: {
    label: "Vitals: Arms Negative Floor",
    category: "vitalAnatomy",
    statKey: "negFloor_arm"
  },
  vitalAnatomyNegFloorLeg: {
    label: "Vitals: Legs Negative Floor",
    category: "vitalAnatomy",
    statKey: "negFloor_leg"
  },
  vitalAnatomyNegFloorWing: {
    label: "Vitals: Wings Negative Floor",
    category: "vitalAnatomy",
    statKey: "negFloor_wing"
  },
  vitalAnatomyMaxPct: {
    label: "Vitals: All Regions Max HP (%)",
    category: "vitalAnatomy",
    statKey: "regionMaxPct"
  },
  vitalAnatomyMaxFlat: {
    label: "Vitals: All Regions Flat Max HP",
    category: "vitalAnatomy",
    statKey: "regionMaxFlat"
  },
  vitalAnatomyTraumaSave: {
    label: "Vitals: Limb Trauma Save Bonus",
    category: "vitalAnatomy",
    statKey: "traumaSaveBonus"
  },
  vitalAnatomyCalledShot: {
    label: "Vitals: Called Shot Attack Bonus",
    category: "vitalAnatomy",
    statKey: "calledShotAttackBonus"
  },
  vitalAnatomyExtraCalls: {
    label: "Vitals: Extra Called Shots / Round",
    category: "vitalAnatomy",
    statKey: "extraCalledShotsPerRound"
  },
  vitalAnatomyArmorHardnessPct: {
    label: "Vitals: Armor Hardness Limb DR (%)",
    category: "vitalAnatomy",
    statKey: "armorHardnessLimbDrPctBonus"
  },
  vitalAnatomyItemWardPct: {
    label: "Vitals: Worn Item Collateral Ward (%)",
    category: "vitalAnatomy",
    statKey: "itemWardPct"
  }
};

/**
 * Normalizes legacy theme IDs (`apothecary` -> `gothic`) so existing world/client settings migrate seamlessly.
 */
export function normalizeThemeId(raw) {
  const id = String(raw || "").trim().toLowerCase();
  if (id === "apothecary" || id === "gothic") return "gothic";
  if (id === "anatomical" || id === "cyberpunk" || id === "basic") return id;
  return "basic";
}

/**
 * 4 Selectable Visual Themes for Vitals & Full Sheet Skinning!
 */
export const BODY_VISUAL_THEMES = {
  basic: {
    id: "basic",
    label: "Basic (Pathfinder 1e Native)",
    shortLabel: "Basic",
    icon: "PF1",
    description: "Matches native Pathfinder 1e with an articulated dark oak & antique bronze mannequin."
  },
  anatomical: {
    id: "anatomical",
    label: "Anatomical (Medical Plate)",
    shortLabel: "Anatomical",
    icon: "MED",
    description: "Clinical anatomical diagram with diagnostic gridlines, teal & arterial crimson telemetry."
  },
  cyberpunk: {
    id: "cyberpunk",
    label: "Sci-Fi / Cyberpunk (Holo-Biometric)",
    shortLabel: "Cyberpunk",
    icon: "CYB",
    description: "Holographic biometric scan with chamfered neon cyan/magenta HUD borders and scanlines."
  },
  gothic: {
    id: "gothic",
    label: "Gothic (Old Chapel Stonework)",
    shortLabel: "Gothic",
    icon: "GTH",
    description: "Carved cathedral effigy framed by dark gothic stone arches, wrought iron, and tarnished gold."
  }
};

/**
 * Maps each anatomical region ID to the PF1e worn equipment/weapon slots physically located there
 * (used for optional Magic Item Collateral Damage & Localized Armor coverage!).
 */
export const REGION_TO_EQUIP_SLOTS = {
  head:       ["head", "headband", "eyes"],
  extraHead1: ["head", "headband", "eyes"],
  extraHead2: ["head", "headband", "eyes"],
  torso:      ["chest", "body", "shoulders", "neck", "belt"],
  leftArm:    ["wrists", "hands", "ring1", "offHand"],
  rightArm:   ["wrists", "hands", "ring2", "mainHand"],
  extraArm1:  ["wrists", "hands"],
  extraArm2:  ["wrists", "hands"],
  leftLeg:    ["feet"],
  rightLeg:   ["feet"],
  extraLeg1:  ["feet"],
  extraLeg2:  ["feet"],
  leftWing:   ["shoulders"],
  rightWing:  ["shoulders"],
  tail:       ["belt"]
};

/**
 * Precision Critical Aim Sub-Targets unlocked ONLY when a Declared Called Shot confirms a Critical Hit
 * and the attacker trades -1x Critical Multiplier (e.g., x3 -> x2, x2 -> x1).
 * Damage flows into the parent region while applying a temporary Critical Affliction + 1 Critical Wound.
 */
export const CRITICAL_SUB_TARGETS = {
  eye: {
    id: "eye",
    parentGroup: "head",
    label: "Eye",
    afflictionName: "Dazzled",
    durationText: "1d4 rounds (Fort save: 1 round)",
    summary1x: "-1 Atk & Perception",
    summaryD200: "-10 Atk & Perception",
    changes1x: [
      { target: "attack", val: -1 },
      { target: "skill.per", val: -1 }
    ]
  },
  ear: {
    id: "ear",
    parentGroup: "head",
    label: "Ear",
    afflictionName: "Deafened",
    durationText: "1d4 rounds (Fort save: 1 round)",
    summary1x: "-4 Initiative, -4 Perception, 20% spell failure",
    summaryD200: "-40 Initiative, -40 Perception, 20% spell failure",
    changes1x: [
      { target: "init", val: -4 },
      { target: "skill.per", val: -4 }
    ]
  },
  neck: {
    id: "neck",
    parentGroup: "head",
    label: "Neck",
    afflictionName: "Struck Windpipe",
    durationText: "1d4 rounds (Fort save: 1 round)",
    summary1x: "Hoarse whisper (20% verbal spell fail) + 1d4 bleed",
    summaryD200: "Hoarse whisper (20% verbal spell fail) + 1d20 bleed",
    changes1x: []
  },
  hand: {
    id: "hand",
    parentGroup: "arm",
    label: "Hand",
    afflictionName: "Stung Grip",
    durationText: "1d4 rounds (Fort save: 1 round)",
    summary1x: "-2 CMD vs Disarm, -1 attack with that hand",
    summaryD200: "-20 CMD vs Disarm, -10 attack with that hand",
    changes1x: [
      { target: "attack", val: -1 },
      { target: "cmd", val: -2 }
    ]
  },
  abdomen: {
    id: "abdomen",
    parentGroup: "torso",
    label: "Abdomen",
    afflictionName: "Sickened",
    durationText: "1d4 rounds (Fort save: 1 round)",
    summary1x: "-2 Atk/Dmg/Saves/Skills, cannot run or charge",
    summaryD200: "-20 Atk/Dmg/Saves/Skills, cannot run or charge",
    changes1x: [
      { target: "attack", val: -2 },
      { target: "damage", val: -2 },
      { target: "allSavingThrows", val: -2 },
      { target: "skills", val: -2 }
    ]
  },
  heart: {
    id: "heart",
    parentGroup: "torso",
    label: "Heart",
    afflictionName: "Winded / Fatigued",
    durationText: "1d4 rounds (Fort save: 1 round)",
    summary1x: "Fatigued (-2 STR/DEX, cannot run or charge)",
    summaryD200: "Fatigued (-20 STR/DEX, cannot run or charge)",
    changes1x: [
      { target: "str", val: -2 },
      { target: "dex", val: -2 }
    ]
  },
  tendon: {
    id: "tendon",
    parentGroup: "leg",
    label: "Tendon",
    afflictionName: "Hamstrung",
    durationText: "1d4 rounds (Fort save: 1 round)",
    summary1x: "Half speed, -2 Acrobatics",
    summaryD200: "Half speed, -20 Acrobatics",
    speedPct: -50,
    changes1x: [
      { target: "skill.acr", val: -2 }
    ]
  },
  pinion: {
    id: "pinion",
    parentGroup: "wing",
    label: "Wing Pinion",
    afflictionName: "Clipped Pinion",
    durationText: "1d4 rounds (Fort save: 1 round)",
    summary1x: "-4 Fly, cannot hover or ascend",
    summaryD200: "-40 Fly, cannot hover or ascend",
    changes1x: [
      { target: "skill.fly", val: -4 }
    ]
  }
};

/**
 * Returns the effective map of Critical Affliction sub-targets, merging built-ins with GM overrides/custom entries.
 */
export function getEffectiveCriticalSubTargets(gmCfg = null, { includeDisabled = false } = {}) {
  const cfg = gmCfg || getAnatomyGmConfig();
  const disabledSet = new Set(Array.isArray(cfg.disabledSubTargets) ? cfg.disabledSubTargets : []);
  const customMap = (cfg.customSubTargets && typeof cfg.customSubTargets === "object") ? cfg.customSubTargets : {};
  const merged = {};

  for (const [id, baseDef] of Object.entries(CRITICAL_SUB_TARGETS)) {
    const ov = customMap[id];
    const entry = ov ? { ...baseDef, ...ov, id, isBuiltin: true, disabled: disabledSet.has(id) } : { ...baseDef, isBuiltin: true, disabled: disabledSet.has(id) };
    if (includeDisabled || !entry.disabled) merged[id] = entry;
  }

  for (const [id, cDef] of Object.entries(customMap)) {
    if (CRITICAL_SUB_TARGETS[id] || !cDef || typeof cDef !== "object") continue;
    const entry = {
      id,
      parentGroup: cDef.parentGroup || "head",
      label: cDef.label || id,
      afflictionName: cDef.afflictionName || cDef.label || id,
      durationText: cDef.durationText || `${cDef.durationFormula || cfg.critAfflictionDurationFormula || "1d4"} rounds (Fort save: 1 round)`,
      durationFormula: cDef.durationFormula || "",
      summary1x: cDef.summary1x || cDef.summaryD200 || "Custom Critical Affliction",
      summaryD200: cDef.summaryD200 || cDef.summary1x || "Custom Critical Affliction",
      speedPct: Number(cDef.speedPct || 0),
      changes1x: Array.isArray(cDef.changes1x) ? cDef.changes1x : [],
      isBuiltin: false,
      disabled: disabledSet.has(id)
    };
    if (includeDisabled || !entry.disabled) merged[id] = entry;
  }

  return merged;
}

export function getCriticalSubTargetById(subTargetId, gmCfg = null) {
  if (!subTargetId) return null;
  const all = getEffectiveCriticalSubTargets(gmCfg, { includeDisabled: false });
  return all[subTargetId] || null;
}

export function getCriticalSubTargetsForRegion(regionId, gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  const def = getEffectiveRegionDef(regionId, cfg);
  const grp = def?.group || "";
  if (!grp) return [];
  const all = getEffectiveCriticalSubTargets(cfg, { includeDisabled: false });
  return Object.values(all).filter(st => st.parentGroup === grp);
}

/**
 * Canonical body region definitions (all 1x baseline values auto-scale ×10 in D200 mode).
 * Minor penalties ramp continuously from 100% -> 25% of current effectiveMax HP!
 */
export const DEFAULT_REGION_DEFS = {
  head: {
    id: "head",
    group: "head",
    label: "Head",
    shortLabel: "Head",
    pct: 0.25,
    calledShotPenalty1x: -5,
    minorLabel: "Concussed / Rattled",
    crippledLabel: "Severe Head Trauma",
    debilitatedLabel: "Devastated / Crushed Skull",
    debuffs: {
      minor:       { will: -1, per: -2, concentration: -2 },
      crippled:    { will: -3, per: -4, atk: -2, concentration: -4 },
      debilitated: { will: -5, per: -8, atk: -4, ac: -2, concentration: -8 }
    }
  },
  torso: {
    id: "torso",
    group: "torso",
    label: "Torso",
    shortLabel: "Torso",
    pct: 0.60,
    calledShotPenalty1x: -1,
    minorLabel: "Winded / Bruised Ribs",
    crippledLabel: "Internal Trauma",
    debilitatedLabel: "Collapsed / Ruptured Core",
    debuffs: {
      minor:       { fort: -1, atk: -1 },
      crippled:    { fort: -2, atk: -2, ac: -1 },
      debilitated: { fort: -4, atk: -4, ac: -2, speedPct: -50 }
    }
  },
  leftArm: {
    id: "leftArm",
    group: "arm",
    label: "Left Arm",
    shortLabel: "L. Arm",
    pct: 0.30,
    calledShotPenalty1x: -3,
    minorLabel: "Strained Arm",
    crippledLabel: "Crippled Left Arm (No 2H / Shield Penalty)",
    debilitatedLabel: "Severed / Ruined Left Arm",
    debuffs: {
      minor:       { atk: -1, cmd: -1 },
      crippled:    { atk: -2, cmd: -2, ac: -1 },
      debilitated: { atk: -4, cmd: -4, ac: -2 }
    }
  },
  rightArm: {
    id: "rightArm",
    group: "arm",
    label: "Right Arm",
    shortLabel: "R. Arm",
    pct: 0.30,
    calledShotPenalty1x: -3,
    minorLabel: "Strained Weapon Arm",
    crippledLabel: "Crippled Right Arm (Heavy Attack Penalty)",
    debilitatedLabel: "Severed / Ruined Right Arm",
    debuffs: {
      minor:       { atk: -2, cmd: -1 },
      crippled:    { atk: -4, cmd: -3 },
      debilitated: { atk: -6, cmd: -5 }
    }
  },
  leftLeg: {
    id: "leftLeg",
    group: "leg",
    label: "Left Leg",
    shortLabel: "L. Leg",
    pct: 0.35,
    calledShotPenalty1x: -3,
    minorLabel: "Limping (Left)",
    crippledLabel: "Crippled Left Leg (Half Speed)",
    debilitatedLabel: "Severed / Ruined Left Leg",
    debuffs: {
      minor:       { ref: -1, acr: -2, speedPct: -15 },
      crippled:    { ref: -3, acr: -4, speedPct: -50 },
      debilitated: { ref: -5, acr: -8, speedPct: -75 }
    }
  },
  rightLeg: {
    id: "rightLeg",
    group: "leg",
    label: "Right Leg",
    shortLabel: "R. Leg",
    pct: 0.35,
    calledShotPenalty1x: -3,
    minorLabel: "Limping (Right)",
    crippledLabel: "Crippled Right Leg (Half Speed)",
    debilitatedLabel: "Severed / Ruined Right Leg",
    debuffs: {
      minor:       { ref: -1, acr: -2, speedPct: -15 },
      crippled:    { ref: -3, acr: -4, speedPct: -50 },
      debilitated: { ref: -5, acr: -8, speedPct: -75 }
    }
  },
  // Optional non-standard anatomy regions (same percentage guidelines!)
  leftWing: {
    id: "leftWing",
    group: "wing",
    label: "Left Wing",
    shortLabel: "L. Wing",
    pct: 0.30,
    calledShotPenalty1x: -3,
    optional: true,
    minorLabel: "Torn Wing Membrane",
    crippledLabel: "Crippled Wing (Cannot Fly)",
    debilitatedLabel: "Shredded / Severed Wing",
    debuffs: {
      minor:       { fly: -3, ref: -1 },
      crippled:    { fly: -10, ref: -2 },
      debilitated: { fly: -20, ref: -3 }
    }
  },
  rightWing: {
    id: "rightWing",
    group: "wing",
    label: "Right Wing",
    shortLabel: "R. Wing",
    pct: 0.30,
    calledShotPenalty1x: -3,
    optional: true,
    minorLabel: "Torn Wing Membrane",
    crippledLabel: "Crippled Wing (Cannot Fly)",
    debilitatedLabel: "Shredded / Severed Wing",
    debuffs: {
      minor:       { fly: -3, ref: -1 },
      crippled:    { fly: -10, ref: -2 },
      debilitated: { fly: -20, ref: -3 }
    }
  },
  extraArm1: {
    id: "extraArm1",
    group: "arm",
    label: "Lower Left Arm",
    shortLabel: "Arm 3",
    pct: 0.30,
    calledShotPenalty1x: -3,
    optional: true,
    minorLabel: "Strained Extra Arm",
    crippledLabel: "Crippled Extra Arm",
    debilitatedLabel: "Severed Extra Arm",
    debuffs: {
      minor:       { atk: -1 },
      crippled:    { atk: -2, cmd: -1 },
      debilitated: { atk: -3, cmd: -2 }
    }
  },
  extraArm2: {
    id: "extraArm2",
    group: "arm",
    label: "Lower Right Arm",
    shortLabel: "Arm 4",
    pct: 0.30,
    calledShotPenalty1x: -3,
    optional: true,
    minorLabel: "Strained Extra Arm",
    crippledLabel: "Crippled Extra Arm",
    debilitatedLabel: "Severed Extra Arm",
    debuffs: {
      minor:       { atk: -1 },
      crippled:    { atk: -2, cmd: -1 },
      debilitated: { atk: -3, cmd: -2 }
    }
  },
  extraLeg1: {
    id: "extraLeg1",
    group: "leg",
    label: "Hind Left Leg",
    shortLabel: "Leg 3",
    pct: 0.35,
    calledShotPenalty1x: -3,
    optional: true,
    minorLabel: "Strained Hind Leg",
    crippledLabel: "Crippled Hind Leg",
    debilitatedLabel: "Ruined Hind Leg",
    debuffs: {
      minor:       { ref: -1, speedPct: -10 },
      crippled:    { ref: -2, speedPct: -25 },
      debilitated: { ref: -3, speedPct: -40 }
    }
  },
  extraLeg2: {
    id: "extraLeg2",
    group: "leg",
    label: "Hind Right Leg",
    shortLabel: "Leg 4",
    pct: 0.35,
    calledShotPenalty1x: -3,
    optional: true,
    minorLabel: "Strained Hind Leg",
    crippledLabel: "Crippled Hind Leg",
    debilitatedLabel: "Ruined Hind Leg",
    debuffs: {
      minor:       { ref: -1, speedPct: -10 },
      crippled:    { ref: -2, speedPct: -25 },
      debilitated: { ref: -3, speedPct: -40 }
    }
  },
  extraHead1: {
    id: "extraHead1",
    group: "head",
    label: "Second Head",
    shortLabel: "Head 2",
    pct: 0.25,
    calledShotPenalty1x: -5,
    optional: true,
    minorLabel: "Rattled Head",
    crippledLabel: "Crippled Second Head",
    debilitatedLabel: "Destroyed Second Head",
    debuffs: {
      minor:       { per: -1 },
      crippled:    { per: -2, atk: -1 },
      debilitated: { per: -4, atk: -2 }
    }
  },
  extraHead2: {
    id: "extraHead2",
    group: "head",
    label: "Third Head",
    shortLabel: "Head 3",
    pct: 0.25,
    calledShotPenalty1x: -5,
    optional: true,
    minorLabel: "Rattled Head",
    crippledLabel: "Crippled Third Head",
    debilitatedLabel: "Destroyed Third Head",
    debuffs: {
      minor:       { per: -1 },
      crippled:    { per: -2, atk: -1 },
      debilitated: { per: -4, atk: -2 }
    }
  },
  tail: {
    id: "tail",
    group: "leg",
    label: "Tail",
    shortLabel: "Tail",
    pct: 0.25,
    calledShotPenalty1x: -3,
    optional: true,
    minorLabel: "Bruised Tail",
    crippledLabel: "Broken Tail (Off-Balance)",
    debilitatedLabel: "Severed Tail",
    debuffs: {
      minor:       { acr: -2 },
      crippled:    { acr: -4, ref: -2 },
      debilitated: { acr: -6, ref: -3, cmd: -2 }
    }
  }
};

export const ANATOMY_PRESETS = {
  humanoid: {
    id: "humanoid",
    label: "Humanoid (Standard)",
    regions: ["head", "torso", "leftArm", "rightArm", "leftLeg", "rightLeg"]
  },
  winged_humanoid: {
    id: "winged_humanoid",
    label: "Winged Humanoid (Angel / Tiefling / Gargoyle)",
    regions: ["head", "torso", "leftArm", "rightArm", "leftLeg", "rightLeg", "leftWing", "rightWing"]
  },
  quadruped: {
    id: "quadruped",
    label: "Quadruped / Beast (4 Legs)",
    regions: ["head", "torso", "leftLeg", "rightLeg", "extraLeg1", "extraLeg2"]
  },
  dragon: {
    id: "dragon",
    label: "Dragon / Winged Quadruped",
    regions: ["head", "torso", "leftLeg", "rightLeg", "extraLeg1", "extraLeg2", "leftWing", "rightWing", "tail"]
  },
  multi_armed: {
    id: "multi_armed",
    label: "Four-Armed (Kasatha / Marilith)",
    regions: ["head", "torso", "leftArm", "rightArm", "extraArm1", "extraArm2", "leftLeg", "rightLeg"]
  },
  multi_headed: {
    id: "multi_headed",
    label: "Multi-Headed (Ettin / Hydra)",
    regions: ["head", "extraHead1", "extraHead2", "torso", "leftLeg", "rightLeg", "extraLeg1", "extraLeg2", "tail"]
  },
  serpentine: {
    id: "serpentine",
    label: "Serpentine / Naga / Wurm",
    regions: ["head", "torso", "tail"]
  },
  immune: {
    id: "immune",
    label: "Immune / Amorphous (No Vital Regions)",
    regions: []
  }
};

export const IMMUNE_CREATURE_TYPE_OPTIONS = [
  { id: "ooze", label: "Ooze" },
  { id: "swarm", label: "Swarm" },
  { id: "elemental", label: "Elemental" },
  { id: "incorporeal", label: "Incorporeal" },
  { id: "undead", label: "Undead (Optional)" },
  { id: "construct", label: "Construct (Optional)" },
  { id: "plant", label: "Plant (Optional)" }
];

export const DEFAULT_ANATOMY_GM_CONFIG = {
  enabled: true,
  enablePaperDoll: true,
  enableOnNpcs: true,
  hideEquippedFromInventory: true,
  // Negative floor scaling: -100% of limb baseMax HP by default (multiplier 1.0), GM-tunable!
  negativeFloorMultiplier: 1.0,
  // Gradual minor debuff ramp: starts below 100% and reaches 100% of minor penalty at 25% of current effectiveMax!
  gradualDebuffStartPct: 100,
  gradualDebuffPeakPct: 25,
  // Called Shot attack economy
  calledShotMode: "once_per_round", // "once_per_round" | "stacking" | "unlimited"
  stackingCalledShotPenalty1x: -2,  // -20 in D200 per additional targeted strike in the same round
  // Critical Aim (-1x Crit Multiplier on Declared Called Shot Crits) & Critical Wounds
  enableCriticalAim: true,
  fortificationSaveRatioPct: 50,     // % of Smooth Fortification converted into Fortitude Save bonus vs Critical Afflictions (50% -> +25 at 50% Fort in D200)
  critAfflictionDurationFormula: "1d4", // Duration in rounds on failed Critical Affliction Fortitude save (Pass always reduces to 1 round)
  autoApplyAfflictionBuff: true,     // Automatically apply a timed PF1e Buff on the defender when a Critical Affliction save resolves
  critWoundDmgTakenPct: 5,           // +5% incoming damage per Critical Wound on that region
  critWoundDmgScope: "region",       // "region" (targeted limb hits only) | "all" (both limb & general HP on targeted hit)
  critWoundSavePenalty1x: 1,         // -1 (-10 in D200) Vitals Trauma & Affliction Save penalty per Critical Wound
  critWoundMaxPerRegion: 3,          // Max Critical Wounds stackable on one region
  critWoundEnableThresholds: true,   // Body-wide cumulative Total Critical Wounds thresholds
  critWoundShockThreshold: 3,        // Total Critical Wounds -> Critical Shock (Fatigued & -10 Vitals saves)
  critWoundOverloadThreshold: 5,     // Total Critical Wounds -> Critical Overload (Exhausted & -20 Vitals saves)
  critWoundClearMode: "full_limb_heal", // "full_limb_heal" | "targeted_heal_or_rest" | "rest_only"
  disabledSubTargets: [],            // Built-in or custom Critical Affliction sub-target IDs disabled by GM
  customSubTargets: {},              // Custom or overridden Critical Affliction definitions keyed by id
  // Trauma saving throw rules (modeled after PF1e dying/stabilization check!)
  traumaSaveBaseDc1x: 10,           // 100 in D200 -> DC = baseDc + abs(limbHp)
  traumaSaveFailDamageD200: "1d20", // GM-tunable trauma damage on failed save (D200 mode)
  traumaSaveFailDamage1x: "1d2",    // GM-tunable trauma damage on failed save (Classic 1x mode)
  traumaSaveStabilizesOnPass: false,
  autoPassTraumaOnHealOrStabilize: true,
  autoRollTraumaOnTurnStart: true,
  // Visual theme ("basic" | "anatomical" | "cyberpunk" | "gothic"), layout mode ("docked" | "expanded"), color mode ("theme" | "dark" | "light"), sheet skinning scope
  visualTheme: "basic",
  defaultLayoutMode: "docked",
  defaultColorMode: "theme",
  sheetThemeScope: "full_sheet",
  customFullPlateUrl: "",
  customRegionImages: {},
  // Optional Full Color & Plate Lighting Overrides (OFF by default so built-in style defaults stay untouched!)
  customPalette: {
    enabled: false,
    bg: "#161b26",
    cardBg: "#1a2130",
    border: "#3c4b68",
    text: "#e6ecf7",
    accent: "#f2cf84",
    healthy: "#2ecc71",
    injured: "#f1c40f",
    crippled: "#e67e22",
    debilitated: "#c0392b"
  },
  plateLighting: {
    enabled: false,
    brightness: 100,
    contrast: 100,
    saturate: 100,
    sepia: 0,
    glowColor: "#00f5d4",
    glowStrength: 10,
    overlayOpacity: 100
  },
  // Global GM Event & Threshold Triggers (fire across all actors automatically)
  globalTriggers: [],
  // Optional Worn Gear & Localized Armor Trauma Rules (ALL OFF BY DEFAULT — or feat-unlocked!)
  itemDamageEnabled: false,            // Style A: chance-based collateral damage to worn magic/slotted item in struck region
  itemDamageChancePct: 25,             // Base % chance per targeted strike to damage a worn item in that slot
  itemDamagePctOfHit: 50,              // % of incoming hit damage dealt to the item (before item hardness)
  itemDamageOnlyBelowHalf: false,      // Only roll item damage if struck region is <= 50% HP or crit
  itemDamageRequireFeat: false,        // Optional gate: only trigger when attacker/defender has a feat enabling it
  armorDamageMode: "off",              // "off" | "sectional_hp" (Style B) | "hardness_dr" (Style C)
  armorSectionLimbDmgPct: 50,          // Style B (Dented Helm split): % of hit passing directly to the limb/body while armor section is intact
  armorSectionArmorDmgPct: 50,         // Style B (Dented Helm split): % of hit directed into that region's armor section (before hardness)
  armorSectionHardnessPct: 100,        // Style B: % of armor Hardness reducing the armor section's share of damage (100% = full hardness, 0% = RAW Dented Helm ignore hardness)
  armorHardnessLimbDrPct: 100,         // Style C: % of equipped armor's hardness reducing incoming limb trauma (armor HP ignored unless sundered)
  armorHardnessReducesGeneralHp: false,// Style C: whether that hardness DR also reduces General HP (false = limb protection only)
  armorModeRequireFeat: false,         // Optional gate: require a feat/ability (or vitalAnatomyArmorHardnessPct change) to activate armor style
  // Creature type immunities
  immuneCreatureTypes: ["ooze", "swarm", "elemental", "incorporeal"],
  // Editable per-region overrides (merged cleanly onto DEFAULT_REGION_DEFS)
  regionOverrides: {}
};

export function getAnatomyGmConfig() {
  try {
    const saved = globalThis.game?.settings?.get(MODULE_ID, "vitalAnatomyConfig") || {};
    return {
      ...DEFAULT_ANATOMY_GM_CONFIG,
      ...saved,
      immuneCreatureTypes: Array.isArray(saved.immuneCreatureTypes)
        ? saved.immuneCreatureTypes
        : [...DEFAULT_ANATOMY_GM_CONFIG.immuneCreatureTypes],
      regionOverrides: (saved.regionOverrides && typeof saved.regionOverrides === "object")
        ? saved.regionOverrides
        : {},
      customRegionImages: (saved.customRegionImages && typeof saved.customRegionImages === "object")
        ? saved.customRegionImages
        : {},
      customPalette: {
        ...DEFAULT_ANATOMY_GM_CONFIG.customPalette,
        ...(saved.customPalette && typeof saved.customPalette === "object" ? saved.customPalette : {})
      },
      plateLighting: {
        ...DEFAULT_ANATOMY_GM_CONFIG.plateLighting,
        ...(saved.plateLighting && typeof saved.plateLighting === "object" ? saved.plateLighting : {})
      },
      globalTriggers: Array.isArray(saved.globalTriggers) ? saved.globalTriggers : []
    };
  } catch (e) {
    return foundry.utils.deepClone(DEFAULT_ANATOMY_GM_CONFIG);
  }
}

export function getEffectiveRegionDef(regionId, gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  const base = DEFAULT_REGION_DEFS[regionId];
  if (!base) return null;
  const ov = cfg.regionOverrides?.[regionId];
  if (!ov) return foundry.utils.deepClone(base);
  return {
    ...base,
    ...ov,
    debuffs: {
      minor: { ...(base.debuffs?.minor || {}), ...(ov.debuffs?.minor || {}) },
      crippled: { ...(base.debuffs?.crippled || {}), ...(ov.debuffs?.crippled || {}) },
      debilitated: { ...(base.debuffs?.debilitated || {}), ...(ov.debuffs?.debilitated || {}) }
    }
  };
}

/**
 * Registers custom Vital Anatomy stat targets directly into PF1e v12's native
 * `pf1.config.buffTargetCategories` and `pf1.config.buffTargets` so items, feats,
 * traits, and buffs can target limb negative floors, max HP, trauma saves, and called shots!
 */
export function registerVitalAnatomyPf1Targets() {
  const pf1Cfg = globalThis.pf1?.config;
  if (!pf1Cfg) return false;

  if (pf1Cfg.buffTargetCategories && typeof pf1Cfg.buffTargetCategories === "object") {
    pf1Cfg.buffTargetCategories.vitalAnatomy = {
      label: "Vitals"
    };
  }

  if (pf1Cfg.buffTargets && typeof pf1Cfg.buffTargets === "object") {
    for (const [key, def] of Object.entries(VITAL_ANATOMY_CHANGE_TARGETS)) {
      pf1Cfg.buffTargets[key] = {
        label: def.label,
        category: "vitalAnatomy"
      };
    }
  }
  return true;
}
