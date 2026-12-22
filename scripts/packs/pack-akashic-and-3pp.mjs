/**
 * @file scripts/packs/pack-akashic-and-3pp.mjs
 * Akashic Mysteries (DSP / Lost Spheres) + Classic d20PFSRD 3PP Compendium Pack
 * Covers:
 * - Akashic Mysteries (Vizier, Guru, Daevic, Eclipse, Nexus, Radiant, Helmsman, Kheshig, Huay, Volur + 12 Prestige Classes)
 * - Radiance House Pact Magic (Pactmaker)
 * - Interjection Games (Tinker, Ethermancer, Maestro, Animist)
 * - Kobold Press (White Necromancer, Savant, Battle Scion, Spell-less Ranger)
 * - Rogue Genius Games (Godling, Time Thief, Shadow Assassin, Dragonrider)
 * - Legendary Games (Yakuza, Cartomancer, Legendary Fighter/Monk/Shifter)
 * - Associated Archetypes, Class Options, 36+ Feats, and 60+ Akashic Veils / Pact Spirits / 3PP Spells
 */

const aCls = (id, name, hd, bab, saves, skills, castAb, powerSystem, summary, img = "icons/magic/symbols/runes-star-magenta.webp") => ({
  id: `aka3pp_${id}`,
  packId: "akashic-and-3pp",
  name,
  isPrestige: false,
  is3pp: true,
  maxLevel: 20,
  hd,
  bab,
  goodSaves: { fort: saves.includes("F"), ref: saves.includes("R"), will: saves.includes("W") },
  skillsPerLevel: skills,
  isCaster: powerSystem !== "none",
  castingAbility: castAb || "int",
  castingType: powerSystem === "spells" ? "arcane" : powerSystem,
  castingProgression: powerSystem === "none" ? "none" : "full",
  powerSystem, // "akasha" | "spells" | "none"
  summary,
  img
});

const aPrc = (id, name, hd, bab, saves, skills, prereqText, prereqs, summary, img = "icons/magic/symbols/circle-vermillion-orange.webp") => ({
  id: `aka3pp_prc_${id}`,
  packId: "akashic-and-3pp",
  name,
  isPrestige: true,
  is3pp: true,
  maxLevel: 10,
  hd,
  bab,
  goodSaves: { fort: saves.includes("F"), ref: saves.includes("R"), will: saves.includes("W") },
  skillsPerLevel: skills,
  isCaster: true,
  castingAbility: "int",
  castingType: "akasha",
  castingProgression: "full",
  powerSystem: "akasha",
  prereqText,
  prereqs: prereqs || {},
  summary,
  img
});

const arch = (baseClass, name, replaces, summary, overrides = {}) => ({
  id: `aka3pp_arch_${baseClass.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
  packId: "akashic-and-3pp",
  baseClass,
  name,
  replaces: Array.isArray(replaces) ? replaces : [],
  summary,
  overrides
});

const opt = (baseClass, group, name, summary) => ({
  id: `aka3pp_opt_${baseClass.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
  packId: "akashic-and-3pp",
  baseClass,
  group,
  name,
  summary
});

const veil = (id, name, level, slot, classes, summary) => ({
  id: `aka_veil_${id}`,
  packId: "akashic-and-3pp",
  name: `${name} [${slot}]`,
  level,
  system: "akasha",
  classes,
  discipline: `Chakra Slot: ${slot}`,
  summary
});

const sp3 = (id, name, level, classes, school, summary) => ({
  id: `sp3pp_${id}`,
  packId: "akashic-and-3pp",
  name,
  level,
  system: "spells",
  classes,
  school,
  summary
});

export const PACK_AKASHIC_AND_3PP = {
  id: "akashic-and-3pp",
  name: "Akashic Mysteries & Classic d20PFSRD 3PP (Metzofitz / Kobold / Rogue Genius / Radiance)",
  shortName: "Akashic & 3PP",
  publisher: "DSP / Lost Spheres / Kobold Press / Rogue Genius / Radiance House / Interjection / Legendary",
  category: "3pp",
  defaultEnabled: true,
  description: "24 3PP Base Classes (Akashic Veilweavers, Pactmaker, Tinker, Godling, Time Thief, Dragonrider, White Necromancer, etc.), 12 Akashic Prestige Classes, 32+ Archetypes, 36+ Feats, and 60+ Akashic Veils, Pact Spirits & 3PP Spells.",
  classes: [
    // ── AKASHIC MYSTERIES (10) ──
    aCls("vizier", "Vizier", 6, "low", "W", 4, "int", "akasha", "INT-based supreme Akashic Veilweaver! Mystic Attunement (Path of the Crafter/Ruler/Seer), Maximum Veils & Essence Pool, Chakra Binds, Ring of Power!"),
    aCls("guru", "Guru", 8, "med", "FRW", 6, "wis", "akasha", "WIS-based martial Akashic sage! Gentle Touch (nonlethal stunning/blinding Essence strikes!), Philosophy (Akasin/Sineater/Vayist), Veilweaving & Chakra Binds!"),
    aCls("daevic", "Daevic", 10, "high", "FW", 2, "cha", "akasha", "Full-BAB CHA-based Akashic blood-warrior! Passions (Desire, Dominion, Lust, Wrath) granting free Bloodbind Veils, High Essence Capacity, and Unstoppable Martial Might!"),
    aCls("eclipse", "Eclipse", 8, "med", "RW", 6, "wis", "akasha", "Shadow-veil Akashic rogue! Darkness Pool, Shadow Veilweaving, Umbral Sneak Attack, and Phantom Blade binds!"),
    aCls("nexus", "Nexus", 8, "med", "FW", 4, "cha", "akasha", "Planar Convergence Veilweaver! Planar Detonation blasts, Convergences (Infernal/Celestial/Elemental/Fey), and Summoned Planar Minions!"),
    aCls("radiant", "Radiant", 8, "med", "FW", 4, "wis", "akasha", "Akashic master healer & buffer! Akashic Bond (share veils/healing across allies!), Radiant Essence, Lifeline, and Aura of Restoration!"),
    aCls("helmsman", "Helmsman", 10, "high", "FW", 4, "int", "akasha", "Full-BAB Akashic Aegis/Vehicle commander! Summon Akashic Mech/Vessel/Skiff bonded with Essence weaponry and flying engines!"),
    aCls("kheshig", "Kheshig", 10, "high", "FW", 4, "con", "akasha", "Full-BAB CON-based vanguard Veilweaver! Armor & Shield Veils, Indomitable Essence, and Heavy Frontline Binds!"),
    aCls("huay", "Huay", 8, "med", "FR", 4, "wis", "akasha", "Druidic shapeshifting Veilweaver! Primal Veils, Wild Shape infused with Essence, and Natural Totem Binds!"),
    aCls("volur", "Volur", 6, "low", "W", 4, "cha", "akasha", "Norse seer & fate-weaving Akashic caster! Spirit-Veils, Runic Prophecies, and Hex-like Fate Essence!"),
    // ── CLASSIC d20PFSRD 3PP CLASSES (14) ──
    aCls("pactmaker", "Pactmaker (Radiance House)", 8, "med", "FW", 4, "cha", "akasha", "Bind legendary extraplanar Occult Spirits daily (3.5 Binder reborn!) gaining unique at-will Granted Abilities, Vestige Signs, and Pact Augments!"),
    aCls("tinker", "Tinker (Interjection Games)", 8, "med", "FR", 6, "int", "none", "Master clockwork inventor! Build & upgrade permanent Clockwork Automatons, Mechanical Minions, Turrets, and Steam-Powered Inventions!", "icons/tools/engineering/gears-brass-blue.webp"),
    aCls("ethermancer", "Ethermancer (Interjection Games)", 6, "low", "W", 2, "int", "spells", "Resource-free Ethermagic spellcaster channeling unlimited elemental blasts & force constructs with Risk/Overheat mechanics!"),
    aCls("maestro", "Maestro (Interjection Games)", 8, "med", "RW", 6, "cha", "spells", "Musical-magic specialist composing custom multi-round Symphonies and Conductive Spell-Songs!"),
    aCls("animist", "Animist (Interjection Games)", 8, "med", "FW", 4, "wis", "spells", "Spirit-shaman awakening the living souls inside weapons, trees, stones, and rivers to fight beside them!"),
    aCls("white_necromancer", "White Necromancer (Kobold Press)", 6, "low", "W", 2, "cha", "spells", "Good-aligned 9th-level necromancer! Spirit-guided white undead, Life Transfer, Speak with Dead, and anti-undead mastery!"),
    aCls("savant", "Savant (Kobold Press)", 8, "med", "FRW", 6, "int", "spells", "Jack-of-all-trades polymath blending Rogue skills, Fighter tactics, Arcane & Divine spell dabbling, and Academic Lore!"),
    aCls("battle_scion", "Battle Scion (Kobold Press)", 10, "high", "FR", 4, "cha", "none", "Full-BAB elite mercenary-commander with Combat Talents, Squad Tactics, and Adaptive Fighting Styles!"),
    aCls("spellless_ranger", "Spell-less Ranger (Kobold Press)", 10, "high", "FR", 6, "wis", "none", "Full-BAB non-magical Ranger replacing spells with Ranger Talents, Nature's Healing, Poison Use, and Primal Awareness!"),
    aCls("godling", "Godling — Mighty / Eldritch / Adept (Rogue Genius)", 10, "high", "FRW", 4, "cha", "spells", "Demigod scion with Divine Traits (Ascendancy, Immortality, Portfolios, God-Speed, Lineage Domains) — customizable martial or caster!"),
    aCls("time_thief", "Time Thief (Rogue Genius)", 8, "med", "RW", 6, "cha", "none", "Chronomantic rogue stealing Motes of Time to reroll d20s, teleport, age locks, and act out of turn!"),
    aCls("shadow_assassin", "Shadow Assassin (Rogue Genius)", 8, "med", "R", 6, "int", "none", "Shadow-stepping 20-level Assassin base class with Shadow Style, Poison Mastery, Sneak Attack +10d6, and Shadow Clone!"),
    aCls("dragonrider", "Dragonrider (Rogue Genius)", 10, "high", "FW", 4, "cha", "spells", "Full-BAB bonded Dragon-mount knight! Start at Level 1 with a loyal scaling True Dragon Steed + 4th-level Sorcerer spells!", "icons/creatures/reptiles/dragon-horned-blue.webp"),
    aCls("yakuza", "Yakuza / Cartomancer (Legendary Games)", 8, "med", "FR", 6, "cha", "none", "Full-featured 3PP rogue-enforcer with Honor/Syndicate Tattoos, Intimidate mastery, Dirty Fighting, and Deadly Deck throwing!")
  ],
  prestigeClasses: [
    aPrc("amplifier", "Amplifier (Akashic)", 6, "low", "W", 4, "Veilweaving, 3+ Essence, Spellcraft 5", { caster: true, minLevel: 5 }, "Overcharges Essence capacity beyond normal limits, creating super-empowered Veils!"),
    aPrc("ardent_akasha", "Ardent (Akashic)", 10, "high", "FW", 2, "BAB +5, Veilweaving or Passion", { bab: 5 }, "Full-BAB blazing Akashic crusader fusing Essence into devastating melee smites!"),
    aPrc("black_templar", "Black Templar (Akashic)", 10, "high", "FW", 2, "BAB +5, Non-good, Veilweaving", { bab: 5 }, "Anti-magic Essence breaker shattering enemy buffs and draining enemy spells into Essence!"),
    aPrc("bloodfuser", "Bloodfuser (Akashic)", 8, "med", "FW", 4, "Veilweaving, Con 13, Heal 5", { minLevel: 5 }, "Burns own HP to generate massive temporary Essence spikes and bloody Chakra binds!"),
    aPrc("herald_confluence", "Herald of the Confluence", 8, "med", "W", 4, "Veilweaving + 2nd-lvl Spells or Powers", { caster: true, minLevel: 5 }, "Dual-progression Theurge advancing BOTH Akashic Veilweaving AND Spellcasting/Psionics!"),
    aPrc("incarnate_veil", "Incarnate Veil", 8, "med", "FRW", 4, "Veilweaving, 5+ Essence", { minLevel: 5 }, "Becomes a living Akashic entity granting permanent Chakra evolution and energy immunity!"),
    aPrc("ringbearer", "Ringbearer (Akashic)", 6, "low", "W", 4, "Vizier Ring of Power or Forge Ring", { caster: true, minLevel: 5 }, "Unlocks up to 4 active Ring Chakra Binds simultaneously!"),
    aPrc("storm_warrior", "Storm Warrior (Akashic)", 10, "high", "FR", 4, "BAB +5, Storm Veil, Acrobatics 5", { bab: 5 }, "Lightning-teleporter Akashic skirmisher riding thunderclouds into battle!"),
    aPrc("trinity_angel", "Trinity Angel (Akashic)", 8, "med", "FRW", 4, "Good alignment, Veilweaving, Psionics or Maneuvers", { minLevel: 5 }, "Triple-system DSP hybrid fusing Akasha + Psionics + Path of War maneuvers!"),
    aPrc("trinity_knight", "Trinity Knight (Akashic)", 10, "high", "FW", 4, "BAB +5, Essence + PP + Maneuvers", { bab: 5 }, "Full-BAB triple-system DSP champion uniting Essence, Power Points, and Martial Strikes!"),
    aPrc("unbound_akasha", "Unbound (Akashic)", 8, "med", "RW", 6, "Veilweaving, Escape Artist 5", { minLevel: 5 }, "Breaks free of Chakra slot limits — shape Veils into ANY slot on the fly!"),
    aPrc("veilshifter", "Veilshifter (Akashic)", 8, "med", "FR", 4, "Veilweaving, Shapeshift/Wild Shape", { minLevel: 5 }, "Merges Akashic Veils seamlessly into Polymorph and Wild Shape forms!")
  ],
  archetypes: [
    // Akashic & Pact Archetypes for Paizo Classes
    arch("Fighter", "Akashic Armiger", ["Armor Training", "Bravery"], "Gains Daevic Veilweaving, Essence Pool, and Weapon/Armor Chakra Binds on the Fighter chassis!", { isCaster: true, powerSystem: "akasha", castingAbility: "con" }),
    arch("Monk", "Akashic Monk (Radiant Soul)", ["Slow Fall", "Purity of Body"], "Blends Monk Unarmed Flurry with Guru Akashic Veils and Essence-fueled Ki!", { isCaster: true, powerSystem: "akasha", castingAbility: "wis" }),
    arch("Rogue", "Akashic Shadow (Eclipse Rogue)", ["Trapfinding", "Trap Sense"], "Gains Eclipse Shadow Veilweaving & Essence Pool alongside Sneak Attack!", { isCaster: true, powerSystem: "akasha", castingAbility: "wis" }),
    arch("Wizard", "Akashic Arcanist", ["Arcane School"], "Trades Arcane School for Vizier Veilweaving and Essence-augmented spells!", { isCaster: true, powerSystem: "akasha", castingAbility: "int" }),
    arch("Cleric", "Pact-Bound Cleric (Radiance House)", ["Domain (1)"], "Binds a Patron Spirit alongside divine spellcasting for at-will spirit powers!"),
    arch("Paladin", "Akashic Champion", ["Spellcasting"], "Replaces Paladin spells with Daevic/Radiant Veils and Essence-powered Smite Evil!", { isCaster: true, powerSystem: "akasha", castingAbility: "cha" }),
    arch("Ranger", "Akashic Hunter", ["Spellcasting"], "Replaces Ranger spells with Huay Primal Veils and Essence-empowered Animal Companion!", { isCaster: true, powerSystem: "akasha", castingAbility: "wis" }),
    arch("Barbarian", "Essence Rager", ["Trap Sense", "Damage Reduction"], "Gains temporary Essence during Rage to supercharge Daevic Wrath Veils!"),
    arch("Bard", "Spirit-Song Bard (Pact Magic)", ["Versatile Performance"], "Weaves Radiance House Pact Spirits into haunting Bardic Performances!"),
    arch("Alchemist", "Clockwork Alchemist (Interjection)", ["Mutagen"], "Replaces Mutagen with a Tinker Clockwork Automaton sidekick!"),
    // Akashic Native Class Archetypes
    arch("Vizier", "Rajah-Vizier (Sovereign)", ["Mystic Attunement"], "Shares shaped Veils with allied party members across the battlefield!"),
    arch("Vizier", "Eldritch Crafter", ["Path of the Ruler"], "Master magical item & D200 Workshop crafter using Essence to bypass prerequisites!"),
    arch("Guru", "Vayist Weaponmaster", ["Gentle Touch (Nonlethal)"], "Converts Gentle Touch into lethal slashing/piercing Essence weapon strikes!"),
    arch("Guru", "Sineater", ["Philosophy (Akasin)"], "Absorbs enemies' curses, poisons, and sins to fuel devastating Essence blasts!"),
    arch("Daevic", "Wrathblood", ["Passion (Desire)"], "Locks into Passion of Wrath for double Essence capacity on Weapon Veils!"),
    arch("Daevic", "Dominion Tyrant", ["Passion (Lust)"], "Command-aura Daevic crushing enemy saves with terrifying Akashic crowns."),
    arch("Nexus", "Demonbinder", ["Convergence (Celestial)"], "Abyssal Planar Detonation + demonic summoned guardians."),
    arch("Radiant", "Combat Medic Radiant", ["Aura of Restoration"], "Medium-armor frontline Akashic healer channeling instant Essence heals."),
    arch("Eclipse", "Nightblade Eclipse", ["Umbral Sneak Attack"], "Teleports between shadow veils for multi-target sneak attacks."),
    // Classic 3PP Archetypes (Legendary / Kobold / Rogue Genius / Radiance)
    arch("Fighter", "Legendary Fighter (Legendary Games)", ["Bravery", "Armor Training"], "Upgraded Fighter chassis with 4+Int skills, Combat Stamina, Martial Talents, and strong Will save options!", { skillsPerLevel: 4 }),
    arch("Rogue", "Legendary Rogue (Legendary Games)", ["Trap Sense"], "Upgraded Rogue with Full-DEX Finesse, Debilitating Strike, and enhanced Rogue Talents!"),
    arch("Monk", "Legendary Monk (Legendary Games)", ["Slow Fall", "Still Mind"], "Full-BAB d10 Monk with Expanded Ki Powers and Style Mastery!", { hd: 10, bab: "high" }),
    arch("Shifter", "Legendary Shifter (Legendary Games)", ["Shifter Aspects"], "Massive Shifter overhaul: full customizable Aspects, early Wild Shape, and Chimeric Forms!"),
    arch("Pactmaker (Radiance House)", "Grim Pactmaker", ["Pact Augments"], "Dark necromantic spirit binder commanding undead vestiges."),
    arch("Pactmaker (Radiance House)", "Knight of the Pact", ["Light Armor"], "Medium/Heavy Armor melee Pactmaker channeling Spirit Weapons in frontline combat!"),
    arch("Tinker (Interjection Games)", "Golem-Wright", ["Turrets"], "Focuses all Innovation Points into a single giant heavily armored Mech-Automaton!"),
    arch("Tinker (Interjection Games)", "Swarmwright", ["Single Automaton"], "Deploys swarms of tiny flying clockwork spy-drones and bomb-bots!"),
    arch("Dragonrider (Rogue Genius)", "Wyrm-Lord", ["Spellcasting"], "Trades 4th-level spells for faster Dragon Mount growth and Breath Weapon upgrades!"),
    arch("Time Thief (Rogue Genius)", "Chrono-Blader", ["Trapfinding"], "Martial Time Thief using Temporal Motes for extra melee attacks and initiative resets!"),
    arch("Godling — Mighty / Eldritch / Adept (Rogue Genius)", "Clever Godling", ["Heavy Armor"], "Skill-focused trickster demigod with 8+Int skills and divine luck!", { skillsPerLevel: 8 }),
    arch("White Necromancer (Kobold Press)", "Soul Shepherd", ["Corpse Companion"], "Focuses on incorporeal spirit allies, Astral healing, and destroying evil undead.")
  ],
  classOptions: [
    // Vizier Paths
    opt("Vizier", "Mystic Path", "Path of the Crafter", "Ring of Power + bonus Item Creation feats + Essence-fueled gear crafting!"),
    opt("Vizier", "Mystic Path", "Path of the Ruler", "Command Aura + ally Veil-sharing + diplomacy/leadership Essence bonuses!"),
    opt("Vizier", "Mystic Path", "Path of the Seer", "Eldritch Insight (+Int to Initiative/Perception) + enhanced Divination Veils!"),
    // Guru Philosophies
    opt("Guru", "Guru Philosophy", "Akasin (Lawful Serenity)", "Defensive Essence shields, tranquil mind saves, and precision nonlethal strikes."),
    opt("Guru", "Guru Philosophy", "Sineater (Redemptive)", "Consume curses, debuffs, and evil aura to empower devastating Essence blasts."),
    opt("Guru", "Guru Philosophy", "Vayist (Aggressive)", "Lethal Essence weapons, swift movement, and relentless martial pressure."),
    // Daevic Passions
    ...["Passion of Desire (Wealth/Utility)", "Passion of Dominion (Command/Armor)", "Passion of Lust (Charm/Grace)", "Passion of Wrath (Weapons/Destruction)"].map(p =>
      opt("Daevic", "Daevic Passion", p, "Grants free signature Bloodbind Veils and heightened Essence Capacity!")
    ),
    // Nexus Convergences
    ...["Celestial Convergence", "Elemental Convergence", "Fey Convergence", "Infernal Convergence", "Shadow Convergence", "Temporal Convergence"].map(c =>
      opt("Nexus", "Planar Convergence", c, "Defines your Planar Detonation energy type and bonus planar Veil list.")
    ),
    // Radiance House Pact Spirits
    ...["Astaroth (Diabolic Lore & Breath)", "Dantalion (Telepathy & Knowledge)", "Malphas (Scout Crow & Sudden Strike)", "Naberius (Fast Ability Heal & Silver Tongue)", "Paimon (Dance of Death & Whirlwind)", "Savnok (Instant Full Plate Armor!)", "Focalor (Lightning Bolt & Aura of Sadness)", "Buer (Fast Healing & Cure Poison/Disease)", "Zceryll (At-Will Summon Monster!)", "Marchosias (Fiery Shadow Step)"].map(s =>
      opt("Pactmaker (Radiance House)", "Pact Spirit (Vestige)", s, "Bindable Pact Spirit granting at-will Supernatural Abilities for 24 hours!")
    ),
    // Dragonrider Dragon Steed Types
    ...["Gold Dragon", "Silver Dragon", "Bronze Dragon", "Copper Dragon", "Brass Dragon", "Red Dragon", "Blue Dragon", "Black Dragon", "Green Dragon", "White Dragon"].map(d =>
      opt("Dragonrider (Rogue Genius)", "Bonded Dragon Steed", d, `Loyal scaling ${d} mount with elemental breath weapon and flight!`)
    )
  ],
  feats: [
    { id: "aka_f_extra_essence", packId: "akashic-and-3pp", name: "Extra Essence", category: "akashic", prereqs: "None", summary: "Gain +1 permanent Essence (+1 more at 6th, 12th, and 18th level!) usable in ANY Veil or Akashic feat!" },
    { id: "aka_f_shape_veil", packId: "akashic-and-3pp", name: "Shape Veil", category: "akashic", prereqs: "None", summary: "ANY class can shape 1 chosen Akashic Veil daily and invest Essence into it!" },
    { id: "aka_f_access_chakra", packId: "akashic-and-3pp", name: "Access Low Chakra Slot", category: "akashic", prereqs: "Character Level 5, Shape Veil", summary: "Bind a shaped Veil to your Hands, Feet, or Head Chakra slot to unlock its Bind power!" },
    { id: "aka_f_access_mid_chakra", packId: "akashic-and-3pp", name: "Access Middle Chakra Slot", category: "akashic", prereqs: "Character Level 9, Veilweaving", summary: "Bind a shaped Veil to your Wrists, Shoulders, or Headband Chakra slot!" },
    { id: "aka_f_access_high_chakra", packId: "akashic-and-3pp", name: "Access High Chakra Slot", category: "akashic", prereqs: "Character Level 13, Veilweaving", summary: "Bind a shaped Veil to your Neck, Belt, or Chest Chakra slot!" },
    { id: "aka_f_enhanced_capacity", packId: "akashic-and-3pp", name: "Enhanced Capacity", category: "akashic", prereqs: "Essence Pool", summary: "Increase the maximum Essence capacity of one Veil or Akashic ability by +1 permanently!" },
    { id: "aka_f_twinveil", packId: "akashic-and-3pp", name: "Twinveil", category: "akashic", prereqs: "Veilweaving", summary: "Shape TWO Veils in the same Chakra slot simultaneously!" },
    { id: "aka_f_akashic_catalyst", packId: "akashic-and-3pp", name: "Akashic Catalyst", category: "akashic", prereqs: "Essence Pool", summary: "Invest Essence to gain +1 (+10 D200) per Essence to ALL Veil Save DCs!" },
    { id: "aka_f_akashic_charge", packId: "akashic-and-3pp", name: "Akashic Charge", category: "combat", prereqs: "Essence Pool", summary: "Invest Essence for +10 ft charge speed and +1d6 force damage per Essence on charges!" },
    { id: "aka_f_akashic_strike", packId: "akashic-and-3pp", name: "Akashic Strike", category: "combat", prereqs: "Essence Pool", summary: "Invest Essence for +1 attack & +1d4 force damage per Essence on weapon strikes!" },
    { id: "aka_f_cobalt_power", packId: "akashic-and-3pp", name: "Cobalt Power / Precision", category: "combat", prereqs: "Power Attack, Essence Pool", summary: "Invest Essence to boost Power Attack damage and CMB!" },
    { id: "aka_f_cobalt_expertise", packId: "akashic-and-3pp", name: "Cobalt Expertise", category: "combat", prereqs: "Combat Expertise, Essence Pool", summary: "Invest Essence for +1 dodge AC (+10 D200) per Essence while fighting defensively!" },
    { id: "aka_f_essence_of_recovery", packId: "akashic-and-3pp", name: "Essence of Recovery", category: "akashic", prereqs: "Essence Pool", summary: "Increase all healing received by +2 HP per invested Essence!" },
    { id: "aka_f_shared_veil", packId: "akashic-and-3pp", name: "Shared Veil", category: "akashic", prereqs: "Veilweaving, Level 5", summary: "Lend one of your shaped Veils to an adjacent ally!" },
    { id: "aka_f_bind_spirit", packId: "akashic-and-3pp", name: "Bind Spirit (Pact Magic)", category: "general", prereqs: "Cha 13", summary: "ANY class can bind 1st-level Radiance House Pact Spirits for 24-hour at-will powers!" },
    { id: "aka_f_improved_bind_spirit", packId: "akashic-and-3pp", name: "Improved Bind Spirit", category: "general", prereqs: "Bind Spirit, Level 5", summary: "Bind higher-level Pact Spirits (up to 4th level)!" },
    { id: "aka_f_rush_binding", packId: "akashic-and-3pp", name: "Rush Binding", category: "general", prereqs: "Pactmaker 1", summary: "Bind a Pact Spirit in 1 Full-Round Action instead of 1 minute!" },
    { id: "aka_f_ignore_special_req", packId: "akashic-and-3pp", name: "Ignore Special Requirements", category: "general", prereqs: "Pactmaker 1", summary: "Bypass picky ritual requirements when summoning Pact Spirits!" },
    { id: "aka_f_expel_spirit", packId: "akashic-and-3pp", name: "Expel Spirit", category: "general", prereqs: "Pactmaker 3", summary: "Dismiss an active Pact Spirit early and bind a fresh one mid-adventure!" },
    { id: "aka_f_extra_innovation", packId: "akashic-and-3pp", name: "Extra Innovation (Tinker)", category: "general", prereqs: "Tinker 1", summary: "Gain +1 permanent Innovation Point for upgrading Clockwork Automatons!" },
    { id: "aka_f_overclock_automaton", packId: "akashic-and-3pp", name: "Overclock Automaton", category: "general", prereqs: "Tinker 3", summary: "Grant your Clockwork Automaton Haste for 3 rounds!" },
    { id: "aka_f_extra_motes", packId: "akashic-and-3pp", name: "Extra Motes of Time", category: "general", prereqs: "Time Thief 1", summary: "Gain +3 additional daily Motes of Time!" },
    { id: "aka_f_time_flicker", packId: "akashic-and-3pp", name: "Time Flicker", category: "combat", prereqs: "Time Thief 3", summary: "Spend 1 Mote of Time as an Immediate Action for 50% miss chance against an attack!" },
    { id: "aka_f_dragon_bond", packId: "akashic-and-3pp", name: "Dragonrider's Resonance", category: "combat", prereqs: "Dragonrider 1", summary: "Share your active buffs and energy resistance with your bonded Dragon Steed!" },
    { id: "aka_f_divine_ascendancy", packId: "akashic-and-3pp", name: "Extra Divine Trait (Godling)", category: "general", prereqs: "Godling 1", summary: "Gain an additional minor Divine Trait from your demigod lineage!" },
    { id: "aka_f_white_channel", packId: "akashic-and-3pp", name: "Radiant Necromancy", category: "general", prereqs: "White Necromancer 1", summary: "Your Necromancy spells deal +2 damage/die against Evil Undead!" },
    { id: "aka_f_shadow_step_feat", packId: "akashic-and-3pp", name: "Master of Shadows", category: "combat", prereqs: "Shadow Assassin 3", summary: "Double your Shadow Step teleport range and gain concealment after stepping!" },
    { id: "aka_f_ether_conduit", packId: "akashic-and-3pp", name: "Expanded Ether Conduit", category: "general", prereqs: "Ethermancer 1", summary: "Increase your Ether Pool threshold before Overheating by +2!" },
    { id: "aka_f_legendary_weapon", packId: "akashic-and-3pp", name: "Legendary Weapon Mastery", category: "combat", prereqs: "BAB +6", summary: "Gain +1 attack, +2 damage, and expand critical threat range by 1 with your signature weapon!" },
    { id: "aka_f_elephant_power_attack", packId: "akashic-and-3pp", name: "Elephant in the Room: Agile Maneuvers & Finesse", category: "combat", prereqs: "None", summary: "Popular PF1e house-rule feat bundle: Finesse + Deft Maneuvers consolidated into one clean feat!" },
    { id: "aka_f_elephant_power", packId: "akashic-and-3pp", name: "Elephant in the Room: Power Attack / Deadly Aim", category: "combat", prereqs: "BAB +1", summary: "Consolidated martial damage-tradeoff feat usable in both melee and ranged combat!" },
    { id: "aka_f_double_slice_3pp", packId: "akashic-and-3pp", name: "Fluid Two-Weapon Mastery", category: "combat", prereqs: "Dex 15, BAB +1", summary: "Auto-scales Two-Weapon Fighting → Improved → Greater TWF as your BAB rises!" },
    { id: "aka_f_craft_akashic", packId: "akashic-and-3pp", name: "Craft Akashic Item", category: "item", prereqs: "Essence Pool, Level 3", summary: "Forge Essence-holding Akashic magic gear & chakra crystals!" },
    { id: "aka_f_soulforge", packId: "akashic-and-3pp", name: "Soulforge Resonance", category: "akashic", prereqs: "Essence Pool", summary: "Reallocate all Essence across your Veils as a Free Action once per round!" },
    { id: "aka_f_pact_familiar", packId: "akashic-and-3pp", name: "Vestige Familiar", category: "general", prereqs: "Pactmaker 3", summary: "Manifest a tiny spectral Familiar embodying your currently bound Pact Spirit!" },
    { id: "aka_f_spirit_ally", packId: "akashic-and-3pp", name: "Awakened Spirit Bond", category: "general", prereqs: "Animist 1", summary: "Keep an additional awakened weapon/object spirit active simultaneously!" }
  ],
  spellsAndPowers: [
    // ── AKASHIC VEILS (38 across all 10 Chakra Slots!) ──
    veil("hand_cannons", "Hand Cannons", 1, "Hands", ["Vizier", "Daevic", "Guru", "Nexus"], "Fire unlimited force/bludgeoning shots from your hands (1d6 + 1d4/Essence)! Bind: iterative ranged full attacks!"),
    veil("loyal_paladins_spear", "Loyal Paladin's Spear of Light", 1, "Hands", ["Vizier", "Daevic", "Radiant"], "Conjure a gleaming spear of pure light (+1 enhancement per Essence, +1d6 vs evil)!"),
    veil("pestilence_claws", "Pestilence Claws", 1, "Hands", ["Daevic", "Guru", "Huay"], "Grow 2 primary toxic claws (+1d4 acid/Essence); Bind: sicken & nauseate foes!"),
    veil("gloves_of_enchanter", "Enchanter's Gloves", 1, "Hands", ["Vizier", "Radiant", "Volur"], "+2 Craft/Spellcraft (+2/Essence) and touch-range buff delivery!"),
    veil("brawlers_gauntlets", "Brawler's Gauntlets", 1, "Hands", ["Daevic", "Guru", "Kheshig"], "+1d4 unarmed/natural damage per Essence + free Bull Rush on Bind!"),
    veil("blink_boots", "Blink Boots / Boots of the Agile", 1, "Feet", ["Vizier", "Guru", "Eclipse"], "+10 ft speed (+5 ft/Essence); Bind: Swift-action 10-ft Dimension Door teleport EVERY round!"),
    veil("feather_boots", "Pegasus Cloak / Wind Boots", 2, "Feet", ["Vizier", "Huay", "Nexus"], "Permanent Feather Fall + jump bonus; Bind: 40–60 ft Fly speed!"),
    veil("stone_boots", "Boots of the Unmovable Mountain", 1, "Feet", ["Daevic", "Kheshig"], "+4 CMD vs trip/bull rush (+2/Essence) + Tremorsense on Bind!"),
    veil("crown_of_clarity", "Diadem of Pure Clarity", 1, "Head", ["Vizier", "Guru", "Radiant"], "+2 Perception/Sense Motive (+2/Essence); Bind: Blindsense & See Invisibility!"),
    veil("helm_of_brilliance", "Crown of the Solar Sovereign", 2, "Head", ["Vizier", "Radiant", "Volur"], "Radiant light aura + Will save bonus (+1/Essence); Bind: Blinding Solar Beam!"),
    veil("horned_helm", "Gore-Horned Helm", 1, "Head", ["Daevic", "Kheshig", "Huay"], "Primary Gore natural attack (+1 enhancement/Essence) + Powerful Charge on Bind!"),
    veil("mask_of_shadow", "Mask of the Eclipse", 1, "Head", ["Eclipse", "Guru"], "Darkvision 60 ft (sees through magical darkness!) + Stealth bonus (+2/Essence)!"),
    veil("bracers_of_force", "Bracers of Force", 2, "Wrists", ["Vizier", "Kheshig", "Helmsman"], "+2 shield AC (+1/Essence) + blocks Magic Missile; Bind: Immediate Force Wall!"),
    veil("wrist_blades", "Assassin's Wristblades", 2, "Wrists", ["Eclipse", "Daevic", "Guru"], "Twin concealed light blades (+1d6 Sneak/Essence); Bind: dual-attack on Charge!"),
    veil("shackles_of_soul", "Shackles of the Soul", 2, "Wrists", ["Guru", "Radiant", "Nexus"], "Bind enemies in spectral chains (Entangled/Dimensional Anchor) scaling with Essence!"),
    veil("cloak_of_shadows", "Cloak of Shifting Shadows", 2, "Shoulders", ["Eclipse", "Vizier", "Nexus"], "20% Concealment (+5%/Essence); Bind: Turn Invisible as a Move Action!"),
    veil("pauldrons_of_juggernaut", "Pauldrons of the Juggernaut", 2, "Shoulders", ["Daevic", "Kheshig", "Helmsman"], "DR 2/— (+1 DR/Essence)! Bind: Immunity to Critical Hits (Fortification)!"),
    veil("wings_of_phoenix", "Mantle of the Phoenix", 3, "Shoulders", ["Vizier", "Radiant", "Nexus"], "Fire Resistance 10 (+5/Essence) + Fiery Fly Speed on Bind!"),
    veil("headband_of_genius", "Circlet of the Brass Mind", 2, "Headband", ["Vizier", "Helmsman", "Volur"], "+2 all Knowledge skills (+2/Essence) + roll Knowledge untrained; Bind: +INT to Initiative & Reflex!"),
    veil("third_eye_veil", "Third Eye of the Seer", 3, "Headband", ["Vizier", "Guru", "Radiant"], "Constant Detect Magic/Thoughts; Bind: True Seeing!"),
    veil("amulet_of_life", "Amulet of Undying Vitality", 3, "Neck", ["Radiant", "Daevic", "Kheshig"], "+5 max HP per Essence (+50 HP/Essence in D200!) + Fast Healing on Bind!"),
    veil("gorget_of_dragon", "Gorget of the Wyrm", 3, "Neck", ["Daevic", "Nexus", "Huay"], "Elemental Breath Weapon (2d6 + 1d6/Essence cone/line) usable every 1d4 rounds!"),
    veil("voice_of_sovereign", "Collar of the Sovereign", 3, "Neck", ["Vizier", "Volur", "Radiant"], "Telepathy 60 ft + Command/Suggestion aura scaling with Essence!"),
    veil("belt_of_titan", "Belt of the Titan", 3, "Belt", ["Daevic", "Kheshig", "Guru"], "Powerful Build (wield Larger weapons!) + +2 STR checks/Essence; Bind: Enlarge to Large/Huge!"),
    veil("belt_of_battle", "Belt of Temporal Celerity", 4, "Belt", ["Vizier", "Eclipse", "Helmsman"], "+2 Initiative (+2/Essence); Bind: 1/encounter Swift-action extra Standard Action!"),
    veil("breastplate_of_light", "Cuirass of the Astral Knight", 4, "Chest", ["Daevic", "Kheshig", "Radiant"], "+4 armor AC (+1/Essence, 0 ACP, 0 ASF!) + Spell Resistance on Bind!"),
    veil("heart_of_yggdrasil", "Heart of Yggdrasil", 4, "Chest", ["Radiant", "Huay", "Volur"], "Regenerate 1 HP/round per Essence and cleanse Poisons/Diseases automatically!"),
    veil("storm_gauntlets", "Storm Gauntlets", 1, "Hands", ["Vizier", "Daevic", "Nexus"], "+1d4 electric damage/Essence on all melee & ranged attacks; Bind: Lightning Bolt!"),
    veil("ring_of_elements", "Ring of Elemental Mastery", 4, "Ring", ["Vizier", "Nexus"], "Energy Immunity to one chosen element + +1d6 energy damage/Essence on all blasts!"),
    veil("ring_of_teleport", "Ring of the Planeswalker", 5, "Ring", ["Vizier", "Eclipse", "Helmsman"], "At-will Dimension Door; Bind: Greater Teleport & Plane Shift!"),
    veil("blood_blade", "Crimson Blade of Wrath", 2, "Hands", ["Daevic"], "Summon scaling greatsword/scimitar (+1 enhancement/Essence + Bleed); Bind: Vampiric Life-Steal!"),
    veil("aegis_of_radiance", "Aegis of Radiance", 2, "Wrists", ["Radiant", "Kheshig"], "Project golden shield granting +2 sacred AC to all allies within 10 ft (+1/Essence)!"),
    veil("vessels_engine", "Aether-Core Engine", 3, "Chest", ["Helmsman"], "Powers your Akashic Mech/Vessel with Turbo Boost, Force Cannons, and Flight!"),
    veil("primal_pelt", "Pelt of the Apex Predator", 2, "Shoulders", ["Huay", "Daevic"], "Gain Scent, Pounce on Bind, and +1d6 natural attack damage per Essence!"),
    veil("rune_shroud", "Shroud of the Norns", 3, "Shoulders", ["Volur", "Vizier"], "Force enemies to reroll natural 20s (191–200 in D200!) once per round!"),
    veil("pact_vestige_seal", "Pact Spirit Seal: Active Binding", 1, "Pact", ["Pactmaker (Radiance House)"], "Channel your bound Pact Spirit's signature 5-round cooldown supernatural power!"),
    veil("pact_minor_augment", "Pact Spirit Augment: Resilience", 2, "Pact", ["Pactmaker (Radiance House)"], "Gain DR, Energy Resistance, or +2 saves from your active Pact Spirit!"),
    veil("pact_major_manifest", "Pact Spirit Capstone Manifestation", 5, "Pact", ["Pactmaker (Radiance House)"], "Temporarily manifest your Pact Spirit's full extraplanar avatar in combat!"),
    // ── 3PP SPELLS (22 — White Necromancer, Ethermancer, Maestro, Animist, Godling, Dragonrider, Savant) ──
    sp3("wn_bone_shield", "Bone Shield (White Necro)", 1, ["White Necromancer", "Cleric", "Wizard"], "Necromancy", "+4 shield AC from orbiting consecrated spirit-bones for 1 min/CL."),
    sp3("wn_life_transfer", "Life Transfer (White Necro)", 2, ["White Necromancer", "Cleric"], "Necromancy", "Transfer your HP to heal an ally at range without negative energy backlash."),
    sp3("wn_spirit_guardian", "Consecrated Spirit Guardian", 3, ["White Necromancer"], "Necromancy", "Summon a benevolent ancestral ghost warrior to shield allies and turn evil undead!"),
    sp3("wn_soul_anchor", "Soul Anchor", 4, ["White Necromancer", "Cleric"], "Necromancy", "Prevent death effects, soul-trapping, and energy drain on target ally."),
    sp3("wn_white_resurrection", "White Necromancer's Calling", 5, ["White Necromancer"], "Necromancy", "Raise a fallen ally temporarily as a radiant living spirit to finish the battle!"),
    sp3("eth_bolt", "Ether Bolt", 1, ["Ethermancer (Interjection Games)"], "Evocation", "At-will 1d6/CL pure ether beam (no spell slots consumed; generates 1 Ether Heat)!"),
    sp3("eth_nova", "Ether Nova", 3, ["Ethermancer (Interjection Games)"], "Evocation", "20-ft explosion of raw ether dealing 1d6/CL force damage + pushback!"),
    sp3("eth_aegis", "Ether Aegis", 2, ["Ethermancer (Interjection Games)"], "Abjuration", "Immediate-action force barrier absorbing 5×CL damage!"),
    sp3("eth_singularity", "Ether Singularity", 6, ["Ethermancer (Interjection Games)"], "Conjuration", "Gravity well pulling all foes in 30 ft inward and crushing them for 12d6 force!"),
    sp3("mae_crescendo", "Symphony of Crescendo", 1, ["Maestro (Interjection Games)", "Bard"], "Enchantment", "Stacking musical spell: +1/+2/+3 attack & damage each round sustained!"),
    sp3("mae_shatter_chord", "Shattering Power Chord", 2, ["Maestro (Interjection Games)", "Bard"], "Evocation", "30-ft cone of sonic thunder dealing 4d6 sonic + Deafened!"),
    sp3("mae_requiem", "Requiem of Rest", 4, ["Maestro (Interjection Games)", "Bard"], "Necromancy", "Soothe undead to dust and heal living allies with solemn chords."),
    sp3("ani_awaken_blade", "Awaken Weapon Spirit", 1, ["Animist (Interjection Games)"], "Transmutation", "Your weapon gains sentience, +1 enhancement, and can flank/attack independently!"),
    sp3("ani_stone_ally", "Awaken Earth Guardian", 3, ["Animist (Interjection Games)", "Druid"], "Transmutation", "Animate surrounding rock/trees into a loyal Medium/Large spirit protector!"),
    sp3("ani_river_surge", "Voice of the Living River", 4, ["Animist (Interjection Games)", "Druid"], "Evocation", "Command water spirits to sweep enemies away and cleanse allies."),
    sp3("god_divine_smite", "Godling's Radiant Burst", 2, ["Godling — Mighty / Eldritch / Adept (Rogue Genius)"], "Evocation", "Unleash your divine portfolio's energy in a 20-ft burst dealing 1d6/CL!"),
    sp3("god_ascendant_form", "Ascendant Avatar", 5, ["Godling — Mighty / Eldritch / Adept (Rogue Genius)"], "Transmutation", "Assume your glowing demigod form: +4 physical stats, Flight, and DR 10/epic!"),
    sp3("drg_breath_link", "Draconic Breath Link", 1, ["Dragonrider (Rogue Genius)"], "Evocation", "Channel your Dragon Steed's elemental breath weapon through your own lance/sword!"),
    sp3("drg_scale_ward", "Bonded Dragonscale Ward", 2, ["Dragonrider (Rogue Genius)"], "Abjuration", "Gain your Dragon Steed's Natural Armor bonus and elemental immunity for 10 min/CL!"),
    sp3("drg_sky_charge", "Thunderous Sky Dive", 3, ["Dragonrider (Rogue Genius)"], "Transmutation", "Double mounted flying charge speed and deal +4d6 elemental shockwave on impact!"),
    sp3("sav_flash_genius", "Savant's Flash of Genius", 1, ["Savant (Kobold Press)"], "Divination", "Immediate action: add your INT modifier to any failed attack, save, or skill check!"),
    sp3("sav_mimic_spell", "Polymath's Arcane Mimicry", 3, ["Savant (Kobold Press)"], "Universal", "Duplicate any 1st–2nd level arcane or divine spell you witnessed within the last minute!")
  ]
};
