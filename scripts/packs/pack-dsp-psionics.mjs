/**
 * @file scripts/packs/pack-dsp-psionics.mjs
 * Dreamscarred Press: Ultimate Psionics & Psionics Augmented Pack
 * (Library of Metzofitz / d20PFSRD 3PP)
 * - 12 Psionic Base Classes
 * - 16 Psionic Prestige Classes
 * - 40+ Psionic Archetypes (including Paizo-to-Psionic archetypes)
 * - Class Options (6 Psion Disciplines, Psychic Warrior Paths, Wilder Surges,
 *   Aegis Customizations, Soulknife Blade Skills, Vitalist Methods, Dread Terrors)
 * - 45+ Psionic & Metapsionic Feats
 * - 70+ Signature Psionic Powers (Levels 1–9)
 */

const pCls = (id, name, hd, bab, saves, skills, castingAbility, maxPowerLvl, summary, img = "icons/magic/perception/third-eye-blue-red.webp") => ({
  id: `dsp_psi_${id}`,
  packId: "dsp-psionics",
  name,
  isPrestige: false,
  is3pp: true,
  maxLevel: 20,
  hd,
  bab,
  goodSaves: { fort: saves.includes("F"), ref: saves.includes("R"), will: saves.includes("W") },
  skillsPerLevel: skills,
  isCaster: maxPowerLvl > 0,
  castingAbility: castingAbility || "int",
  castingType: "psychic",
  castingProgression: maxPowerLvl >= 9 ? "full" : maxPowerLvl >= 6 ? "med6" : maxPowerLvl >= 4 ? "low4" : "none",
  maxPowerLevel: maxPowerLvl,
  powerSystem: maxPowerLvl > 0 ? "psionics" : "none",
  summary,
  img
});

const pPrc = (id, name, hd, bab, saves, skills, prog, prereqText, prereqs, summary, img = "icons/magic/perception/eye-ringed-glow-angry-teal.webp") => ({
  id: `dsp_psiprc_${id}`,
  packId: "dsp-psionics",
  name,
  isPrestige: true,
  is3pp: true,
  maxLevel: 10,
  hd,
  bab,
  goodSaves: { fort: saves.includes("F"), ref: saves.includes("R"), will: saves.includes("W") },
  skillsPerLevel: skills,
  isCaster: Boolean(prog && prog !== "none"),
  castingAbility: "int",
  castingType: "psychic",
  castingProgression: prog || "none",
  powerSystem: (prog && prog !== "none") ? "psionics" : "none",
  prereqText,
  prereqs: prereqs || {},
  summary,
  img
});

const arch = (baseClass, name, replaces, summary, overrides = {}) => ({
  id: `dsp_psiarch_${baseClass.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
  packId: "dsp-psionics",
  baseClass,
  name,
  replaces: Array.isArray(replaces) ? replaces : [],
  summary,
  overrides
});

const opt = (baseClass, group, name, summary) => ({
  id: `dsp_psiopt_${baseClass.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
  packId: "dsp-psionics",
  baseClass,
  group,
  name,
  summary
});

const pwr = (id, name, level, classes, discipline, summary) => ({
  id: `dsp_pwr_${id}`,
  packId: "dsp-psionics",
  name,
  level,
  system: "psionics",
  classes,
  discipline,
  summary
});

export const PACK_DSP_PSIONICS = {
  id: "dsp-psionics",
  name: "Dreamscarred Press: Ultimate Psionics (Metzofitz / d20PFSRD)",
  shortName: "DSP Psionics",
  publisher: "Dreamscarred Press (Library of Metzofitz)",
  category: "3pp",
  defaultEnabled: true,
  description: "12 Psionic Base Classes, 16 Psionic Prestige Classes, 40+ Archetypes, Disciplines/Paths/Surges/Customizations/Blade Skills, 45+ Psionic Feats, and 70+ Powers (L1–L9).",
  classes: [
    pCls("psion", "Psion", 6, "low", "W", 2, "int", 9, "9th-level INT-based full manifester with Discipline specialization, Power Point pool, and bonus Psionic/Metapsionic feats."),
    pCls("wilder", "Wilder", 8, "med", "W", 4, "cha", 9, "9th-level CHA-based spontaneous manifester with Wild Surge (+1 to +6 ML with Psychic Enervation risk), Surge Bond, and Elude Attack."),
    pCls("psychic_warrior", "Psychic Warrior", 8, "med", "F", 2, "wis", 6, "6th-level WIS-based psionic gish with Warrior's Path, Bonus Combat/Psionic Feats, and Martial Power."),
    pCls("soulknife", "Soulknife", 10, "high", "RW", 4, "wis", 0, "Full-BAB manifest mind-blade warrior: Form Mind Blade, Enhanced Mind Blade (free weapon enchantments), Psychic Strike, and Blade Skills.", "icons/weapons/swords/sword-broad-crystal-blue.webp"),
    pCls("aegis", "Aegis", 10, "high", "FW", 4, "int", 0, "Full-BAB Astral Suit juggernaut: Form Astral Suit (Astral Skin/Armor/Juggernaut), Customization Points (Flight, Huge size, Extra Arms, DR/—), Reconfigure.", "icons/equipment/chest/breastplate-layered-steel-blue.webp"),
    pCls("cryptic", "Cryptic", 8, "med", "RW", 4, "int", 6, "6th-level INT-based pattern-breaking skillmonkey: Disrupt Pattern (3d6–10d6 ranged touch), Trapmaker, Insights, Altered Defense."),
    pCls("dread", "Dread", 8, "med", "RW", 6, "cha", 6, "6th-level CHA-based fear striker: Aura of Fear (bypass fear immunity!), Devastating Touch, Terrors, Twin Fear."),
    pCls("marksman", "Marksman", 10, "high", "RW", 4, "wis", 4, "Full-BAB psionic archer/sniper with 4th-level powers, Combat Style (Sniper/Volley/Finesse/Mantra), Wind Reader, Evade Arrows.", "icons/weapons/bows/longbow-recurve-blue.webp"),
    pCls("tactician", "Tactician", 8, "med", "W", 4, "int", 9, "9th-level INT-based battlefield telepath: Collective (telepathic network!), Teamwork Feats shared to allies, Coordinated Strike, Strategies."),
    pCls("vitalist", "Vitalist", 6, "low", "FW", 2, "wis", 9, "9th-level WIS-based master psionic healer: Collective Healing (redirect healing across allies!), Transfer Wounds, Pulse, Spirit of Many."),
    pCls("highlord", "Highlord", 8, "med", "FW", 6, "cha", 6, "6th-level CHA-based psionic sovereign: Collective Decree, Conscripts, Tenets, Tribute, Sovereign's Command."),
    pCls("voyager", "Voyager", 8, "med", "FR", 4, "int", 6, "6th-level INT-based time & momentum striker: Momentum Pool, Parallel Action, Afterimage, Temporal Recall.")
  ],
  prestigeClasses: [
    pPrc("thrallherd", "Thrallherd", 6, "low", "W", 2, "9/10", "Inquisitor/Mindlink, 5 ranks Diplomacy, Knowledge (psionics) 5", { caster: true, minLevel: 5 }, "Psionic Leadership master: Thrall (free cohort at Level -1, auto-replaced!), Believers, Telepathic Domination."),
    pPrc("elocater", "Elocater", 8, "med", "RW", 6, "7/10", "BAB +3, Dodge, Mobility, Spring Attack, 1st-lvl powers", { bab: 3, feats: ["Dodge", "Mobility"], caster: true }, "Scorn Earth (permanent levitation!), Opportunistic Strike, Dimension Step, Flanker, Accelerated Action."),
    pPrc("cerebremancer", "Cerebremancer", 6, "low", "W", 2, "dual", "2nd-lvl arcane spells, 2nd-lvl psionic powers, Knowledge (arcana & psionics) 3", { caster: true, minLevel: 6 }, "Dual Arcane Spellcasting + Psionic Manifesting progression (10/10 both!), Magical/Psionic Recovery, Weave Energy."),
    pPrc("metamind", "Metamind", 6, "low", "W", 2, "7/10", "Psicrystal Affinity, Knowledge (psionics) 4, 2nd-lvl powers", { caster: true, minLevel: 5 }, "Cognizance Psicrystal, Free Manifesting, Font of Power (manifest powers for 0 PP for 1 minute!)."),
    pPrc("pyrokineticist", "Pyrokineticist", 8, "med", "FR", 2, "none", "Any psionic creature, Craft (alchemy) 1, Knowledge (psionics) 2, 1+ PP", { minLevel: 5 }, "Fire Lash (1d8 touch whip!), Hand Afire, Bolt of Fire, Weapon Afire, Nimbus, Heat Death, Conflagration."),
    pPrc("phrenic_slayer", "Phrenic Slayer", 10, "high", "W", 4, "9/10", "BAB +4, Track, 1st-lvl powers, Knowledge (dungeoneering) 4", { bab: 4, caster: true }, "Full-BAB psionic hunter: Favored Enemy (Psionic), Cerebral Blind (immune to detection/mind-reading!), Breach Power Resistance, Blast Feedback."),
    pPrc("war_mind", "War Mind", 10, "high", "FR", 2, "own", "BAB +3, Non-chaotic, Knowledge (history) 2, Knowledge (psionics) 5, 1+ PP", { bab: 3 }, "Full-BAB 6-level psionic manifesting, Chain of Personal Superiority (+2/+4 Str & Con), Sweeping Strike (hit two adjacent foes with every attack!)."),
    pPrc("body_snatcher", "Body Snatcher", 6, "low", "W", 2, "8/10", "3rd-lvl telepathy powers, Bluff 5, Sense Motive 5", { caster: true, minLevel: 5 }, "Soul Thief, Body Thief (possess enemies!), Death is Only the Beginning, True Mind Switch."),
    pPrc("dark_tempest", "Dark Tempest", 10, "high", "RW", 4, "7/10", "Form Mind Blade, 1st-lvl powers", { caster: true, minLevel: 5 }, "Soulknife + Manifester hybrid: Power Channeling through Mind Blade, Tempest Strike, Mind Blade Enhancement."),
    pPrc("metaforge", "Metaforge", 10, "high", "FW", 4, "none", "Form Mind Blade, Form Astral Suit, BAB +4", { bab: 4 }, "Aegis + Soulknife ultimate hybrid! Stacks BOTH Astral Suit and Mind Blade levels + Crystallized Weapon!"),
    pPrc("psychic_fist", "Psychic Fist", 8, "med", "FRW", 4, "8/10", "BAB +4, Improved Unarmed Strike, Still Mind, Wild Talent", { bab: 4, feats: ["Improved Unarmed Strike"] }, "Monk + Psionic hybrid: stacks Unarmed Damage/AC/Fast Movement + 5th-level Psychic Warrior powers!"),
    pPrc("sighted_seeker", "Sighted Seeker", 8, "med", "RW", 6, "own", "BAB +3, Perception 5, Survival 5, Wild Talent", { bab: 3 }, "Urban Tracker, Favored Quarry, Clairvoyant Sense, Prescient Dodge, Mark Target."),
    pPrc("soul_archer", "Soul Archer", 10, "high", "RW", 4, "none", "BAB +5, Form Mind Blade, Point-Blank Shot, Precise Shot", { bab: 5, feats: ["Point-Blank Shot", "Precise Shot"] }, "Mind Arrow (unlimited psionic arrows with WIS to damage!), Phase Arrow, Reflexive Shot, Ranged Psychic Strike."),
    pPrc("telekinetic_weaponmaster", "Telekinetic Weaponmaster", 10, "high", "FW", 2, "7/10", "BAB +5, 2nd-lvl powers incl. Telekinetic Force", { bab: 5, caster: true }, "Telekinetic Reach, Telekinetic Throw, Dual Telekinetic Wielding, Telekinetic Whirlwind."),
    pPrc("adaptive_warrior", "Adaptive Warrior", 10, "high", "FR", 4, "none", "BAB +5, Wild Talent, Combat Expertise", { bab: 5, feats: ["Combat Expertise"] }, "Counter-Strategy, Adaptive Combat Style (swap feats on the fly!), Mimic Maneuver."),
    pPrc("metamorph", "Metamorph", 8, "med", "FW", 2, "8/10", "Metamorphosis power, Knowledge (psionics) 5", { caster: true, minLevel: 5 }, "True Shapeshifter: Supernatural Metamorphosis (swift action!), Rapid Adaptation, Permanent Shifting.")
  ],
  archetypes: [
    // Soulknife
    arch("Soulknife", "Gifted Blade", ["Psychic Strike"], "Gains 4th-level WIS-based Psychic Warrior power manifesting directly on the full-BAB Soulknife chassis!", { isCaster: true, castingAbility: "wis", powerSystem: "psionics" }),
    arch("Soulknife", "Soulbolt", ["Form Mind Blade (Melee)"], "Forms ranged Mind Bolts (1d8–2d6 force/piercing!) with ranged Blade Skills and zero ammo cost!"),
    arch("Soulknife", "Armored Blade", ["Bonus Feat (L1)", "Quick Draw"], "Forms BOTH a Mind Blade and Mind Armor simultaneously!"),
    arch("Soulknife", "Nimble Blade", ["Medium Armor", "Shields"], "Weapon Finesse + Agile Mind Blade (DEX to hit and damage at L1!) and Piranha-style skirmishing."),
    arch("Soulknife", "Deadly Fist", ["Form Mind Blade (Weapon)"], "Empowered Strikes (mind-blade unarmed strikes with scaling Monk-like unarmed dice & Flurry Blade Skills!)."),
    arch("Soulknife", "Cutthroat", ["Medium Armor", "Shields", "Psychic Strike"], "Sneak Attack +5d6, Stealth/Disable Device class skills, Assassin-style Blade Skills."),
    arch("Soulknife", "Shielded Blade", ["Throw Mind Blade"], "Forms a Mind Shield alongside Mind Blade with Active Defense and Shield Bash enchantments."),
    // Aegis
    arch("Aegis", "Aberrant", ["Astral Suit (Construct)"], "Bio-organic symbiotic Astral Suit with Tentacles, Extra Limbs, Acidic Blood, and Fast Healing customizations!"),
    arch("Aegis", "Crystal Warrior", ["Astral Repair", "Master Craftsman"], "Crystalline Astral Suit: Crystal Resiliency (DR/adamantine), Refractive Shield, Prismatic Beam."),
    arch("Aegis", "Host of Heroes", ["Reconfigure"], "Channel ancient warrior spirits into your Astral Suit to gain flexible bonus combat feats and martial stances."),
    arch("Aegis", "Trailblazer", ["Heavy Armor", "Astral Juggernaut"], "High-mobility skirmisher Aegis with Swift Stride, Dimensional Step, and Wind-Walker customizations."),
    // Psion
    arch("Psion", "Worldthought Medic", ["Bonus Feat (L1)"], "Blends Psion 9th-level manifesting with Vitalist Collective healing networks."),
    arch("Psion", "Mindwright", ["Bonus Feat (L1)"], "Psionic item-crafting savant: Craft Universal Item & Cognizance Crystal mastery with reduced XP/GP cost."),
    arch("Psion", "Unbodied Mind", ["Discipline Talents"], "Astral projection and telekinetic ghost-form specialist."),
    // Wilder
    arch("Wilder", "Surging Euphoria Wilder", ["Elude Attack"], "Amplifies Surging Euphoria bonuses and reduces Psychic Enervation penalties."),
    arch("Wilder", "Contagious Surge", ["Volatile Mind"], "Spread Wild Surge bonuses (and chaos!) to allied manifesters and enemies alike."),
    arch("Wilder", "Feral Surge", ["Surging Euphoria"], "Gains natural claws/bite and shapeshifting bonuses whenever invoking Wild Surge."),
    // Psychic Warrior
    arch("Psychic Warrior", "Pathwalker", ["Bonus Feat (L1)", "Martial Power"], "Combines Psychic Warrior manifesting with Path of War Martial Disciplines (Initiator hybrid!)!"),
    arch("Psychic Warrior", "Meditant", ["Heavy Armor", "Shields"], "Unarmed/Monk-style Psychic Warrior with WIS to AC and Psionic Flurry."),
    arch("Psychic Warrior", "Feral Warrior", ["Weapon Proficiencies"], "Permanent Claws of the Beast / Bite of the Wolf natural-attack specialist."),
    // Vitalist
    arch("Vitalist", "Sadist", ["Mender Method", "Steal Health"], "Drain HP from enemies inside your hostile Collective to heal allies and empower your powers!"),
    arch("Vitalist", "Soulthief", ["Spirit of Many"], "Siphon Power Points and buffs from foes linked to your Collective."),
    arch("Vitalist", "Life Leech", ["Medic Powers"], "Offensive necromantic-psionic Collective that deals bleed & negative energy while sustaining the party."),
    // Tactician
    arch("Tactician", "Battlefield Controller", ["Coordinated Strike"], "Expands Collective range and unlocks tactical teleportation swaps for allies."),
    arch("Tactician", "Commander of the Mind", ["Strategies"], "Grants Path of War Golden Lion boosts through telepathic Collective links."),
    // Cryptic & Dread
    arch("Cryptic", "Brutal Disruptor", ["Trapmaking"], "Melee Disrupt Pattern (d8s in melee!) + Medium Armor + Heavy Flail/Greatsword proficiency."),
    arch("Cryptic", "Grammaton", ["Altered Defense"], "Rune-writing psionic trapper and ranged pattern-sniper."),
    arch("Dread", "Nightmare Constructor", ["Devastating Touch"], "Summons terrifying Nightmare Astral Constructs powered by enemy fear conditions!"),
    arch("Dread", "Fearmonger", ["Shadow Twin"], "Expands Aura of Fear radius and gains extra PP whenever enemies fail fear saves."),
    // Marksman
    arch("Marksman", "Sniper", ["Cover Fire"], "Deadly single-shot psionic sniping with Vital Strike synergy and pinpoint criticals."),
    arch("Marksman", "Kaigun (Gun-Psion)", ["Bow Proficiency"], "Firearm-focused Marksman with Psionic Reload and Energy Bullet infusion!"),
    // Paizo-to-Psionic Archetypes (Metzofitz / Psionics Augmented!)
    arch("Fighter", "Psychic Armory", ["Armor Training", "Weapon Training"], "Summon floating panoply of telekinetic Mind Blades around yourself and hurl them as full attacks!"),
    arch("Barbarian", "Raging Mind", ["Trap Sense", "Damage Reduction"], "Channel psionic focus during Rage for temporary PP, energy blasts, and mental fortitude."),
    arch("Rogue", "Mindblade Rogue", ["Trapfinding", "Trap Sense"], "Manifest hidden psychic daggers for Sneak Attack + gain Psionic Talents."),
    arch("Monk", "Monk of the Crystal Mind", ["Still Mind", "Purity of Body"], "Converts Ki Pool into Power Points and unlocks Psionic Fist feats."),
    arch("Paladin", "Knight of the Psionic Order", ["Spellcasting"], "Replaces Paladin divine spells with WIS/CHA Psychic Warrior psionic manifesting!", { isCaster: true, powerSystem: "psionics", castingAbility: "cha" }),
    arch("Ranger", "Psionic Stalker", ["Spellcasting"], "Replaces Ranger spells with Marksman psionic powers and Psionic Favored Enemy!", { isCaster: true, powerSystem: "psionics", castingAbility: "wis" }),
    arch("Bard", "Psionic Resonator", ["Spellcasting"], "Replaces Bard arcane spells with Telepathy/Clairsentience psionic powers!", { isCaster: true, powerSystem: "psionics", castingAbility: "cha" }),
    arch("Alchemist", "Psionic Chemist", ["Extracts"], "Crafts psionic tattoos and psychoactive cognatogens alongside bombs.")
  ],
  classOptions: [
    // Psion Disciplines (6)
    opt("Psion", "Psion Discipline", "Egoist (Psychometabolism)", "Master of body alteration, healing, Vigor, Metamorphosis, and physical perfection."),
    opt("Psion", "Psion Discipline", "Kineticist (Psychokinesis)", "Master of elemental energy rays, telekinetic force, Energy Wall, and raw blasting."),
    opt("Psion", "Psion Discipline", "Nomad (Psychoportation)", "Master of teleportation, Dimension Door, Time Hop, Temporal Acceleration, and mobility."),
    opt("Psion", "Psion Discipline", "Seer (Clairsentience)", "Master of precognition, initiative boosts, remote viewing, and battlefield foresight."),
    opt("Psion", "Psion Discipline", "Shaper (Metacreativity)", "Master of Astral Constructs, Ectoplasmic Creation, and conjured force objects."),
    opt("Psion", "Psion Discipline", "Telepath (Telepathy)", "Master of Mindlink, Schism, Mind Control, Psychic Reformation, and mental domination."),
    // Psychic Warrior Paths (9)
    ...["Assassin's Path", "Brawler's Path", "Interceptor's Path", "Juggernaut's Path", "Mind Knight's Path", "Mindshell's Path", "Survivor's Path", "Weaponmaster's Path", "Feral Path"].map(p =>
      opt("Psychic Warrior", "Warrior's Path", p, `Grants bonus Path Powers, Trance (psionic focus buff), and Maneuver (expend focus burst).`)
    ),
    // Wilder Surge Types (6)
    ...["Student's Surge", "Warrior's Surge", "Raging Surge", "Free Surge", "Artisan's Surge", "Trickster's Surge"].map(s =>
      opt("Wilder", "Surge Type", s, `Defines your Wild Surge bonus effect and unique Psychic Enervation backlash.`)
    ),
    // Aegis Astral Suit Customizations (14)
    ...["Increased Size (Large/Huge)", "Flight (40 ft)", "Extra Arms", "DR /— (Crystallized)", "Fast Healing", "Brawn (+2/+4 Str)", "Nimble (+2/+4 Dex)", "Energy Resistance", "Reach (+5 ft)", "Powerful Build", "Teleport (Swift)", "Harness Power Stone", "Ranged Attack (Crystal)", "Stalwart (+HP)"].map(c =>
      opt("Aegis", "Astral Suit Customization", c, `Installable Astral Suit module (reconfigurable daily with Customization Points).`)
    ),
    // Soulknife Blade Skills (12)
    ...["Emulate Melee Weapon", "Fluid Form", "Furious Charge (Pounce!)", "Mind Daggers", "Psychic Armory", "Reaper's Blade", "Tower of Iron Will", "Twin Strike", "Bladewind", "Focused Offense (WIS to hit/dmg!)", "Improved Enhancement", "Mark of the Sword"].map(b =>
      opt("Soulknife", "Blade Skill", b, `Iconic Soulknife Blade Skill modifying Mind Blade form, damage, or tactics.`)
    ),
    // Vitalist Methods (4)
    ...["Mender Method", "Guardian Method", "Soulthief Method", "Intercessor Method"].map(m =>
      opt("Vitalist", "Vitalist Method", m, `Defines Collective healing amplification and bonus Method Powers.`)
    )
  ],
  feats: [
    { id: "dsp_pf_psicrystal_affinity", packId: "dsp-psionics", name: "Psicrystal Affinity", category: "psionic", prereqs: "Manifester Level 1", summary: "Gain a sentient crystalline familiar with a personality bonus (+2 Init, +2 Will, etc.) and Alertness." },
    { id: "dsp_pf_psicrystal_containment", packId: "dsp-psionics", name: "Psicrystal Containment", category: "psionic", prereqs: "Psicrystal Affinity, ML 3", summary: "Store a SECOND Psionic Focus inside your Psicrystal — expend two focuses per round!" },
    { id: "dsp_pf_psionic_meditation", packId: "dsp-psionics", name: "Psionic Meditation", category: "psionic", prereqs: "Wis 13, Autohypnosis 4", summary: "Regain your Psionic Focus as a Move Action instead of a Full-Round Action!" },
    { id: "dsp_pf_psionic_weapon", packId: "dsp-psionics", name: "Psionic Weapon", category: "psionic", prereqs: "Str 13, Wild Talent or PP", summary: "Expend Psionic Focus to deal +2d6 bonus melee damage." },
    { id: "dsp_pf_greater_psionic_weapon", packId: "dsp-psionics", name: "Greater Psionic Weapon", category: "psionic", prereqs: "Str 13, Psionic Weapon, BAB +5", summary: "Expend Psionic Focus to deal +4d6 bonus melee damage!" },
    { id: "dsp_pf_deep_impact", packId: "dsp-psionics", name: "Deep Impact", category: "psionic", prereqs: "Str 13, Psionic Weapon, BAB +5", summary: "Expend Psionic Focus to resolve your melee attack as a Touch Attack!" },
    { id: "dsp_pf_psionic_shot", packId: "dsp-psionics", name: "Psionic Shot", category: "psionic", prereqs: "Point-Blank Shot, PP", summary: "Expend Psionic Focus to deal +2d6 bonus ranged damage." },
    { id: "dsp_pf_fell_shot", packId: "dsp-psionics", name: "Fell Shot", category: "psionic", prereqs: "Point-Blank Shot, Psionic Shot, BAB +5", summary: "Expend Psionic Focus to resolve your ranged attack as a Touch Attack!" },
    { id: "dsp_pf_expanded_knowledge", packId: "dsp-psionics", name: "Expanded Knowledge", category: "psionic", prereqs: "Manifester Level 3", summary: "Learn ANY psionic power (even from another class or Discipline!) up to 1 level below your max!" },
    { id: "dsp_pf_overchannel", packId: "dsp-psionics", name: "Overchannel", category: "psionic", prereqs: "ML 1", summary: "Take 1d8–5d8 self-damage to boost Manifester Level by +1/+2/+3 on a power!" },
    { id: "dsp_pf_talented", packId: "dsp-psionics", name: "Talented", category: "psionic", prereqs: "Overchannel", summary: "Expend Psionic Focus to negate Overchannel self-damage on powers up to 3rd level." },
    { id: "dsp_pf_psionic_body", packId: "dsp-psionics", name: "Psionic Body", category: "psionic", prereqs: "PP pool", summary: "Gain +2 HP (+20 HP in D200) for EVERY Psionic Feat you possess!" },
    { id: "dsp_pf_psionic_talent", packId: "dsp-psionics", name: "Psionic Talent", category: "psionic", prereqs: "PP pool", summary: "Gain +2 Power Points (+1 additional PP each subsequent time taken)." },
    { id: "dsp_pf_wild_talent", packId: "dsp-psionics", name: "Wild Talent", category: "psionic", prereqs: "None", summary: "Awaken latent psionics: gain 2 PP and qualify for all Psionic Feats & Prestige Classes!" },
    { id: "dsp_pf_speed_of_thought", packId: "dsp-psionics", name: "Speed of Thought", category: "psionic", prereqs: "Wis 13, PP", summary: "+10 ft insight bonus to base land speed while psionically focused." },
    { id: "dsp_pf_up_the_walls", packId: "dsp-psionics", name: "Up the Walls", category: "psionic", prereqs: "Wis 13, PP", summary: "Run vertically up walls and ceilings while psionically focused!" },
    { id: "dsp_pf_psionic_dodge", packId: "dsp-psionics", name: "Psionic Dodge", category: "psionic", prereqs: "Dex 13, Dodge, PP", summary: "+1 dodge AC while psionically focused (+10 in D200)." },
    { id: "dsp_pf_psionic_fist", packId: "dsp-psionics", name: "Psionic Fist", category: "psionic", prereqs: "Str 13, Improved Unarmed Strike, PP", summary: "Expend Psionic Focus to add +2d6 to an unarmed strike." },
    { id: "dsp_pf_unavoidable_strike", packId: "dsp-psionics", name: "Unavoidable Strike", category: "psionic", prereqs: "Psionic Fist, BAB +5", summary: "Expend Psionic Focus to resolve an unarmed strike as a Touch Attack." },
    { id: "dsp_pf_boost_construct", packId: "dsp-psionics", name: "Boost Construct", category: "psionic", prereqs: "Astral Construct power", summary: "Your Astral Constructs gain 1 additional menu ability!" },
    { id: "dsp_pf_quicken_power", packId: "dsp-psionics", name: "Quicken Power", category: "metapsionic", prereqs: "PP", summary: "Expend Psionic Focus + 6 PP to manifest a power as a Swift Action!" },
    { id: "dsp_pf_empower_power", packId: "dsp-psionics", name: "Empower Power", category: "metapsionic", prereqs: "PP", summary: "Expend Psionic Focus + 2 PP to multiply variable numeric effects by 1.5×." },
    { id: "dsp_pf_maximize_power", packId: "dsp-psionics", name: "Maximize Power", category: "metapsionic", prereqs: "PP", summary: "Expend Psionic Focus + 4 PP to maximize all variable dice of a power." },
    { id: "dsp_pf_twin_power", packId: "dsp-psionics", name: "Twin Power", category: "metapsionic", prereqs: "PP", summary: "Expend Psionic Focus + 6 PP to manifest the power TWICE simultaneously!" },
    { id: "dsp_pf_extend_power", packId: "dsp-psionics", name: "Extend Power", category: "metapsionic", prereqs: "PP", summary: "Expend Psionic Focus + 2 PP to double a power's duration." },
    { id: "dsp_pf_split_psionic_ray", packId: "dsp-psionics", name: "Split Psionic Ray", category: "metapsionic", prereqs: "Any other Metapsionic feat", summary: "Expend Focus + 2 PP to fire a second ray at a nearby target!" },
    { id: "dsp_pf_linked_power", packId: "dsp-psionics", name: "Linked Power", category: "metapsionic", prereqs: "PP", summary: "Attach a second power that automatically manifests at the start of your next turn for free!" },
    { id: "dsp_pf_hustle_power", packId: "dsp-psionics", name: "Hustle Power", category: "metapsionic", prereqs: "PP", summary: "Expend Focus + 2 PP to reduce a Standard Action power to a Move Action." },
    { id: "dsp_pf_extra_customization", packId: "dsp-psionics", name: "Extra Customization", category: "psionic", prereqs: "Form Astral Suit", summary: "Gain +1 permanent Customization Point for your Aegis Astral Suit." },
    { id: "dsp_pf_student_of_astral_suit", packId: "dsp-psionics", name: "Student of the Astral Suit", category: "psionic", prereqs: "Form Astral Suit", summary: "+4 effective Aegis level (up to HD) for Astral Suit customizations — Boon Companion for Aegis!" },
    { id: "dsp_pf_extra_blade_skill", packId: "dsp-psionics", name: "Extra Blade Skill", category: "psionic", prereqs: "Blade Skill class feature", summary: "Gain one additional Soulknife Blade Skill." },
    { id: "dsp_pf_practiced_manifester", packId: "dsp-psionics", name: "Unlocked Talent", category: "psionic", prereqs: "None", summary: "Gain 2 PP and learn one 1st-level Psionic Power usable by any character!" },
    { id: "dsp_pf_access_psionic_talent", packId: "dsp-psionics", name: "Access Psionic Talent", category: "psionic", prereqs: "Manifester Level 1", summary: "Learn 3 additional 0-level Psionic Talents manifestable at will while focused." },
    { id: "dsp_pf_psionic_endowment", packId: "dsp-psionics", name: "Psionic Endowment", category: "psionic", prereqs: "PP", summary: "Expend Psionic Focus to add +1 (+10 in D200) to a power's Save DC." },
    { id: "dsp_pf_power_penetration", packId: "dsp-psionics", name: "Power Penetration", category: "psionic", prereqs: "PP", summary: "Expend Focus for +4 (+40 in D200) on checks to overcome Power/Spell Resistance." },
    { id: "dsp_pf_network_power", packId: "dsp-psionics", name: "Network Power", category: "metapsionic", prereqs: "Collective class feature", summary: "Manifest any power through your Collective to reach allies anywhere on the plane!" },
    { id: "dsp_pf_psionic_charge", packId: "dsp-psionics", name: "Psionic Charge", category: "psionic", prereqs: "Dex 13, Speed of Thought", summary: "Make one 90-degree turn during a Charge while psionically focused." },
    { id: "dsp_pf_mental_leap", packId: "dsp-psionics", name: "Mental Leap", category: "psionic", prereqs: "Str 13, Acrobatics 4", summary: "Expend Psionic Focus for +10 (+100 in D200) on an Acrobatics jump check." },
    { id: "dsp_pf_craft_cognizance", packId: "dsp-psionics", name: "Craft Cognizance Crystal", category: "item", prereqs: "ML 3", summary: "Forge crystals that store spare Power Points." },
    { id: "dsp_pf_craft_universal", packId: "dsp-psionics", name: "Craft Universal Item", category: "item", prereqs: "ML 3", summary: "Psionic equivalent of Craft Wondrous Item." }
  ],
  spellsAndPowers: [
    // Level 1 Powers
    pwr("mind_thrust", "Mind Thrust", 1, ["Psion", "Wilder", "Tactician"], "Telepathy", "1d10 damage (augment +1d10/PP, +1 DC per 2 PP), Will negates."),
    pwr("energy_ray", "Energy Ray", 1, ["Psion", "Wilder", "Cryptic"], "Psychokinesis", "Ranged touch ray dealing 1d6/PP of chosen energy (Fire/Cold/Elec/Sonic) with elemental riders!"),
    pwr("vigor", "Vigor", 1, ["Psion", "Wilder", "Psychic Warrior", "Vitalist", "Gifted Blade"], "Psychometabolism", "Gain 5 temporary HP per PP spent (50 temp HP/PP in D200)!"),
    pwr("inertial_armor", "Inertial Armor", 1, ["Psion", "Wilder", "Psychic Warrior", "Gifted Blade"], "Psychokinesis", "+4 armor AC (+40 in D200), 1 hr/ML; augments +1 AC per 2 PP!"),
    pwr("force_screen", "Force Screen", 1, ["Psion", "Wilder", "Psychic Warrior", "Gifted Blade"], "Psychokinesis", "+4 shield AC (+40 in D200), 1 min/ML; augments +1 AC per 4 PP."),
    pwr("astral_construct", "Astral Construct", 1, ["Psion", "Shaper"], "Metacreativity", "Summon customizable ectoplasmic warrior (levels 1–9 via augmentation) with menu powers!"),
    pwr("expansion", "Expansion", 1, ["Psychic Warrior", "Gifted Blade"], "Psychometabolism", "Grow +1 size category (+2 Str, -2 Dex, bigger weapon dice); augment to grow +2 sizes or swift action!"),
    pwr("claws_of_the_beast", "Claws of the Beast", 1, ["Psychic Warrior", "Gifted Blade"], "Psychometabolism", "Grow 2 primary claw attacks scaling up to 2d6+ with augmentation."),
    pwr("precognition_defensive", "Precognition, Defensive", 1, ["Psion", "Wilder", "Psychic Warrior", "Marksman"], "Clairsentience", "+1 insight AC & saves (+10 D200), augments +1 per 3 PP."),
    pwr("precognition_offensive", "Precognition, Offensive", 1, ["Psion", "Wilder", "Psychic Warrior", "Marksman"], "Clairsentience", "+1 insight to attack rolls, augments +1 per 3 PP."),
    pwr("prescience_offensive", "Prescience, Offensive", 1, ["Psion", "Wilder", "Psychic Warrior", "Marksman"], "Clairsentience", "+2 insight to damage rolls, augments +1 per 3 PP."),
    pwr("mindlink", "Mindlink", 1, ["Psion", "Tactician", "Vitalist"], "Telepathy", "Instant silent two-way telepathic communication across 10 min/ML."),
    pwr("natural_healing", "Natural Healing", 1, ["Vitalist", "Psychic Warrior", "Egoist"], "Psychometabolism", "Heal 3 HP (+3 HP per extra PP; scales in D200) — redirects through Vitalist Collective!"),
    pwr("entangling_ectoplasm", "Entangling Ectoplasm", 1, ["Psion", "Wilder", "Cryptic"], "Metacreativity", "Ranged touch (no save, no SR!) automatically entangles foe for 5 rounds!"),
    pwr("grease_psionic", "Grease, Psionic", 1, ["Psion", "Wilder", "Cryptic"], "Metacreativity", "Make 10-ft square or weapon slippery with ectoplasm."),
    pwr("chameleon", "Chameleon", 1, ["Psychic Warrior", "Cryptic", "Marksman", "Gifted Blade"], "Psychometabolism", "+10 enhancement bonus to Stealth (+100 in D200) for 10 min/ML."),
    pwr("biofeedback", "Biofeedback", 1, ["Psychic Warrior", "Vitalist", "Gifted Blade"], "Psychometabolism", "Gain DR 2/— (scales +1 DR per 3 PP) for 1 min/ML."),
    pwr("deceleration", "Deceleration", 1, ["Psion", "Wilder", "Voyager"], "Psychoportation", "Halve target's speed on failed Reflex save."),
    pwr("dimension_hop", "Dimension Hop", 1, ["Psychic Warrior", "Nomad", "Voyager", "Gifted Blade"], "Psychoportation", "Swift-action 10 ft teleport (augments +5 ft per PP)!"),
    pwr("demoralize", "Demoralize", 1, ["Psion", "Dread", "Tactician"], "Telepathy", "30-ft aura renders enemies Shaken for 1 min/ML."),
    // Level 2 Powers
    pwr("hustle", "Hustle", 2, ["Psychic Warrior", "Egoist", "Gifted Blade", "Voyager"], "Psychometabolism", "Swift action: immediately gain an extra Move Action this turn!"),
    pwr("share_pain", "Share Pain", 2, ["Psion", "Vitalist", "Tactician"], "Psychometabolism", "Split half of all damage you take with a willing Psicrystal or ally for 1 hr/ML!"),
    pwr("ego_whip", "Ego Whip", 2, ["Psion", "Wilder", "Dread", "Tactician"], "Telepathy", "Deal 1d4 CHA damage and Daze target for 1 round (augments up to 4d4 CHA)!"),
    pwr("energy_push", "Energy Push", 2, ["Psion", "Wilder"], "Psychokinesis", "2d6 elemental damage + free Bull Rush slamming enemy into walls!"),
    pwr("swarm_of_crystals", "Swarm of Crystals", 2, ["Psion", "Wilder"], "Metacreativity", "15-ft cone of razor crystals dealing 3d4 slashing (NO save, NO SR/PR)!"),
    pwr("body_adjustment", "Body Adjustment", 2, ["Psion", "Psychic Warrior", "Vitalist", "Gifted Blade"], "Psychometabolism", "Heal 1d12 HP (+1d12 per 2 PP) and mend wounds."),
    pwr("body_purification", "Body Purification", 2, ["Vitalist", "Psion", "Psychic Warrior"], "Psychometabolism", "Restore 2 points of ability damage (+1 per PP)."),
    pwr("cloud_mind", "Cloud Mind", 2, ["Psion", "Wilder", "Dread", "Cryptic"], "Telepathy", "Erase yourself completely from target's perception (beats True Seeing!)."),
    pwr("concealing_amorpha", "Concealing Amorpha", 2, ["Psion", "Wilder", "Psychic Warrior", "Cryptic"], "Metacreativity", "20% concealment (50% with Greater) via shifting ectoplasm."),
    pwr("id_insinuation", "Id Insinuation", 2, ["Psion", "Wilder", "Dread"], "Telepathy", "Confuse target(s) via primal mental disruption."),
    pwr("psionic_lions_charge", "Psionic Lion's Charge", 2, ["Psychic Warrior", "Gifted Blade"], "Psychometabolism", "Swift action: gain Pounce (full attack at the end of a Charge)!"),
    pwr("energy_missile", "Energy Missile", 2, ["Psion", "Kineticist"], "Psychokinesis", "Strike up to 5 targets with 3d6 elemental bolts (+1d6/PP)!"),
    // Level 3 Powers
    pwr("time_hop", "Time Hop", 3, ["Psion", "Wilder", "Voyager", "Tactician"], "Psychoportation", "Remove target or object from the timeline for 1 round/ML!"),
    pwr("dispel_psionics", "Dispel Psionics", 3, ["Psion", "Wilder", "Cryptic", "Tactician", "Vitalist"], "Psychokinesis", "Cancel hostile powers or spells (augments +2 check per PP up to +20!)."),
    pwr("metamorphosis_minor", "Metamorphosis", 3, ["Psion", "Egoist", "Psychic Warrior", "Gifted Blade"], "Psychometabolism", "Modular customizable shapeshift granting size, flight, natural attacks, ability bonuses, and energy resistance!"),
    pwr("energy_wall", "Energy Wall", 3, ["Psion", "Wilder"], "Psychokinesis", "Create a blazing curtain of chosen energy."),
    pwr("energy_bolt", "Energy Bolt", 3, ["Psion", "Wilder"], "Psychokinesis", "120-ft line dealing 5d6+ elemental damage."),
    pwr("touchsight", "Touchsight", 3, ["Psion", "Wilder", "Marksman", "Cryptic"], "Clairsentience", "60-ft telekinetic blindsight ignoring invisibility, darkness, illusions, and fog!"),
    pwr("soliciting_power", "Solicit Psicrystal", 3, ["Psion", "Wilder"], "Telepathy", "Hand concentration of an active power over to your Psicrystal!"),
    pwr("mental_barrier", "Mental Barrier", 3, ["Psion", "Wilder", "Psychic Warrior"], "Clairsentience", "Immediate action: +4 deflection AC (+40 D200) against incoming attacks!"),
    pwr("body_equilibrium", "Body Equilibrium", 3, ["Psion", "Psychic Warrior", "Marksman"], "Psychometabolism", "Walk across water, sand, snow, or cobwebs effortlessly."),
    pwr("mend_body", "Mend Wounds", 3, ["Vitalist"], "Psychometabolism", "Heal 5d8 HP (augments +1d8/PP) across the Vitalist Collective."),
    // Level 4 Powers
    pwr("dimension_door_psi", "Dimension Door, Psionic", 4, ["Psion", "Wilder", "Psychic Warrior", "Voyager", "Cryptic"], "Psychoportation", "Long-range teleportation; augment +6 PP to cast as a Move Action!"),
    pwr("schism", "Schism", 4, ["Psion", "Telepath", "Tactician"], "Telepathy", "Split your mind into two — gain a bonus Standard Action every round to manifest a second power!"),
    pwr("psychic_reformation", "Psychic Reformation", 4, ["Psion", "Tactician"], "Telepathy", "Instantly retrain feats, skill ranks, and powers known for yourself or an ally!"),
    pwr("freedom_of_movement_psi", "Freedom of Movement, Psionic", 4, ["Psion", "Psychic Warrior", "Vitalist", "Gifted Blade"], "Psychoportation", "Total immunity to grapple, paralysis, and movement impairment."),
    pwr("energy_ball", "Energy Ball", 4, ["Psion", "Kineticist", "Wilder"], "Psychokinesis", "20-ft burst dealing 7d6 chosen energy damage (+1d6/PP)."),
    pwr("fold_space", "Fold Space", 4, ["Psion", "Nomad", "Voyager"], "Psychoportation", "Short-range battlefield teleportation."),
    pwr("death_urge", "Death Urge", 4, ["Psion", "Wilder", "Dread"], "Telepathy", "Force a foe to attack themselves with their own weapon!"),
    pwr("wall_of_ectoplasm", "Wall of Ectoplasm", 4, ["Psion", "Wilder", "Vitalist"], "Metacreativity", "Create impassable solid ectoplasmic wall or dome."),
    pwr("inertial_barrier", "Inertial Barrier", 4, ["Psion", "Psychic Warrior", "Wilder"], "Psychokinesis", "DR 5/— and halve falling damage for 10 min/ML."),
    // Level 5 Powers
    pwr("adapt_body", "Adapt Body", 5, ["Psion", "Wilder", "Psychic Warrior", "Vitalist"], "Psychometabolism", "Instant adaptation to vacuum, underwater, lava, or planar extremes for 1 hr/ML."),
    pwr("psionic_true_seeing", "True Seeing, Psionic", 5, ["Psion", "Seer", "Vitalist"], "Clairsentience", "See through all illusions, invisibility, and polymorphs."),
    pwr("psionic_plane_shift", "Plane Shift, Psionic", 5, ["Psion", "Nomad", "Tactician"], "Psychoportation", "Travel across planes of existence."),
    pwr("power_resistance", "Power Resistance", 5, ["Psion", "Vitalist", "Tactician"], "Clairsentience", "Grant PR/SR equal to 12 + ML (120 + 10×ML in D200)."),
    pwr("hail_of_crystals", "Hail of Crystals", 5, ["Psion", "Shaper"], "Metacreativity", "20-ft crystal explosion dealing 9d4+ slashing damage (no PR/SR!)."),
    pwr("psychic_crush", "Psychic Crush", 5, ["Psion", "Wilder", "Dread"], "Telepathy", "Drop target straight to -1 HP on failed Will save (3d6 even on success)!"),
    pwr("mind_control", "Mind Control", 5, ["Psion", "Telepath", "Tactician"], "Telepathy", "Dominate humanoid/monster mind via telepathy."),
    pwr("shatter_mind_blank", "Shatter Mind Blank", 5, ["Psion", "Wilder"], "Telepathy", "30-ft burst that strips Mind Blank off enemies!"),
    // Level 6–9 High-Tier Powers
    pwr("temporal_acceleration", "Temporal Acceleration", 6, ["Psion", "Nomad", "Voyager"], "Psychoportation", "Swift action mini-Time Stop: take 1+ free apparent rounds while time freezes!"),
    pwr("disintegration_psi", "Disintegration, Psionic", 6, ["Psion", "Wilder", "Cryptic"], "Psychokinesis", "Ranged touch ray dealing 22d6+ damage and dusting foes!"),
    pwr("contingency_psi", "Contingency, Psionic", 6, ["Psion", "Tactician"], "Clairsentience", "Pre-program a trigger to automatically manifest a lifesaving power."),
    pwr("energy_wave", "Energy Wave", 7, ["Psion", "Wilder"], "Psychokinesis", "120-ft cone dealing 13d4+ chosen energy damage."),
    pwr("mind_blank_psi", "Mind Blank, Psionic", 8, ["Psion", "Wilder", "Tactician", "Vitalist"], "Telepathy", "24-hour immunity to mind-affecting effects, scrying, and divination."),
    pwr("bend_reality", "Bend Reality", 8, ["Psion", "Wilder"], "Clairsentience", "Psionic Limited Wish: duplicate powers/spells up to 6th level or rewrite fate!"),
    pwr("greater_metamorphosis", "Metamorphosis, Greater", 9, ["Psion", "Egoist"], "Psychometabolism", "Ultimate modular shapeshift with massive combat, flight, and colossal form options!"),
    pwr("reality_revision", "Reality Revision", 9, ["Psion", "Wilder"], "Clairsentience", "Psionic Wish: reshape reality itself."),
    pwr("timeless_body", "Timeless Body", 9, ["Psion", "Vitalist"], "Psychometabolism", "Total invulnerability to ALL damage, spells, and effects for 1 round!"),
    pwr("true_mind_switch", "True Mind Switch", 9, ["Psion", "Telepath"], "Telepathy", "Permanently swap bodies with any creature."),
    pwr("tornado_blast", "Tornado Blast", 9, ["Psion", "Kineticist"], "Psychokinesis", "40-ft cyclonic vortex dealing 17d6+ damage and hurling enemies skyward!"),
    pwr("affinity_field", "Affinity Field", 9, ["Psion", "Vitalist"], "Psychometabolism", "20-ft aura: all healing, buffs, or damage affecting you also apply to everyone inside!")
  ]
};
