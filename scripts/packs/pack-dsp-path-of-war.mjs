/**
 * @file scripts/packs/pack-dsp-path-of-war.mjs
 * Dreamscarred Press: Path of War & Path of War: Expanded Pack
 * (Library of Metzofitz / d20PFSRD 3PP)
 * - 8 Martial Initiator Base Classes (Stalker, Warder, Warlord, Harbinger, Mystic, Zealot, Medic, Rajah)
 * - 10 Martial Prestige Classes
 * - 40+ Archetypes (Initiator Archetypes + Paizo Core/Base Martial Archetypes!)
 * - All 20 Martial Disciplines + Warlord Gambits + Stalker Arts
 * - 40+ Path of War Feats (Deadly Agility, Martial Training I–VI, Advanced Study, etc.)
 * - 80+ Signature Martial Maneuvers & Stances (Levels 1–9 across all 20 disciplines)
 */

const mCls = (id, name, hd, bab, saves, skills, initAb, disciplines, summary, img = "icons/weapons/swords/sword-guard-steel-gold.webp") => ({
  id: `dsp_pow_${id}`,
  packId: "dsp-path-of-war",
  name,
  isPrestige: false,
  is3pp: true,
  maxLevel: 20,
  hd,
  bab,
  goodSaves: { fort: saves.includes("F"), ref: saves.includes("R"), will: saves.includes("W") },
  skillsPerLevel: skills,
  isCaster: true,
  castingAbility: initAb || "wis",
  castingType: "martial",
  castingProgression: "full",
  powerSystem: "maneuvers",
  disciplines,
  summary,
  img
});

const mPrc = (id, name, hd, bab, saves, skills, prereqText, prereqs, summary, img = "icons/weapons/swords/greatsword-crossguard-gold.webp") => ({
  id: `dsp_powprc_${id}`,
  packId: "dsp-path-of-war",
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
  castingType: "martial",
  castingProgression: "full",
  powerSystem: "maneuvers",
  prereqText,
  prereqs: prereqs || {},
  summary,
  img
});

const arch = (baseClass, name, replaces, summary, overrides = {}) => ({
  id: `dsp_powarch_${baseClass.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
  packId: "dsp-path-of-war",
  baseClass,
  name,
  replaces: Array.isArray(replaces) ? replaces : [],
  summary,
  overrides
});

const opt = (baseClass, group, name, summary) => ({
  id: `dsp_powopt_${baseClass.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
  packId: "dsp-path-of-war",
  baseClass,
  group,
  name,
  summary
});

const man = (id, name, level, discipline, kind, summary) => ({
  id: `dsp_man_${id}`,
  packId: "dsp-path-of-war",
  name: `${name} [${kind}]`,
  level,
  system: "maneuvers",
  classes: ["Stalker", "Warder", "Warlord", "Harbinger", "Mystic", "Zealot", "Medic", "Rajah", "Initiator"],
  discipline,
  summary
});

export const PACK_DSP_PATH_OF_WAR = {
  id: "dsp-path-of-war",
  name: "Dreamscarred Press: Path of War & Expanded (Metzofitz / d20PFSRD)",
  shortName: "DSP Path of War",
  publisher: "Dreamscarred Press (Library of Metzofitz)",
  category: "3pp",
  defaultEnabled: true,
  description: "8 Martial Initiator Classes, 10 Prestige Classes, 40+ Archetypes (including Paizo Martial Archetypes!), all 20 Disciplines, 40+ Feats (Deadly Agility, Martial Training), and 80+ Signature Maneuvers & Stances (L1–L9).",
  classes: [
    mCls("stalker", "Stalker", 8, "med", "RW", 6, "wis", ["Broken Blade", "Solar Wind", "Steel Serpent", "Thrashing Dragon", "Veiled Moon"], "WIS-based shadow & ki assassin-initiator: Deadly Strike (+1d8–5d8), Ki Pool, Stalker Arts, WIS to AC/Init, 9th-level maneuvers!"),
    mCls("warder", "Warder", 12, "high", "FW", 4, "int", ["Broken Blade", "Golden Lion", "Iron Tortoise", "Piercing Thunder", "Primal Fury", "Scarlet Throne"], "d12 INT-based frontline tank: Armiger's Mark (-4 penalty to attack allies!), Aegis aura, Defensive Focus (massive AoO reach!), Clad in Steel.", "icons/equipment/shield/heater-steel-gold.webp"),
    mCls("warlord", "Warlord", 10, "high", "FR", 4, "cha", ["Golden Lion", "Primal Fury", "Scarlet Throne", "Solar Wind", "Thrashing Dragon"], "Full-BAB CHA-based heroic vanguard: Gambits (daring stunts to recover maneuvers!), Warlord's Presence, Tactical Flanker, Dual Boost."),
    mCls("harbinger", "Harbinger", 8, "med", "RW", 4, "int", ["Cursed Razor", "Riven Hourglass", "Scarlet Throne", "Shattered Mirror", "Veiled Moon"], "INT-based dark cursed avenger: Dark Claim (swift mark + 10–30 ft free teleporting Dark Focus!), Grim News, Accursed Will (+INT to attack!)."),
    mCls("mystic", "Mystic", 8, "med", "FW", 4, "wis", ["Elemental Flux", "Golden Lion", "Riven Hourglass", "Shattered Mirror", "Solar Wind", "Tempest Gale"], "WIS-based elemental arcane-blade initiator: Animus Pool (augment maneuvers!), Blade Meditation, Elemental Glyph, Arcane Defense, auto-cycling maneuvers!"),
    mCls("zealot", "Zealot", 10, "high", "FW", 4, "cha", ["Eternal Guardian", "Golden Lion", "Piercing Thunder", "Silver Crane", "Sleeping Goddess"], "Full-BAB CHA-based psionic-collective templar: Martyrdom (absorb damage from allies in your Collective!), Conviction, Zealous Aid, Echoes of Steel."),
    mCls("medic", "Medic", 8, "med", "FR", 6, "wis", ["Broken Blade", "Golden Lion", "Iron Tortoise", "Silver Crane", "Steel Serpent"], "WIS-based combat surgeon initiator: Triage (move-action battlefield healing + condition removal!), Expertise, Invigorating Recovery, Resuscitate!"),
    mCls("rajah", "Rajah", 8, "med", "W", 6, "cha", ["Golden Lion", "Radiant Dawn", "Shattered Mirror", "Silver Crane", "Veiled Moon"], "CHA-based Akashic + Initiator sovereign: Royal Mandate (initiate strikes THROUGH your allies!), House of Servants, Heraldry Veils!")
  ],
  prestigeClasses: [
    mPrc("awakened_blade", "Awakened Blade", 10, "high", "RW", 4, "2nd-lvl maneuvers, 2nd-lvl psionic powers, Autohypnosis 5", { caster: true, minLevel: 5 }, "Full-BAB Initiator + Psionic hybrid: advances BOTH Maneuvers and Psionic Manifesting, Stance of the Ether Gate, Precognitive Defense!"),
    mPrc("battle_templar", "Battle Templar", 10, "high", "FW", 2, "BAB +5, 2nd-lvl divine spells, 2nd-lvl maneuvers", { bab: 5, caster: true }, "Full-BAB Cleric/Oracle/Warpriest + Initiator hybrid: advances BOTH Divine Spells and Maneuvers + Smite/Channel Strike!"),
    mPrc("bladecaster", "Bladecaster", 8, "med", "FW", 2, "2nd-lvl arcane spells, 2nd-lvl maneuvers, Spellcraft 5", { caster: true, minLevel: 5 }, "Arcane Spellcaster + Initiator hybrid: advances BOTH Arcane Spells and Maneuvers + Battlecaster's Strike (cast spell through martial strike!)!"),
    mPrc("dragonfury", "Dragonfury", 10, "high", "FR", 4, "BAB +5, Two-Weapon Fighting, 2nd-lvl Thrashing Dragon maneuvers", { bab: 5, feats: ["Two-Weapon Fighting"] }, "Dual-wielding blender: Dragonfury Stance, Twinfang Strike, Whirlwind of Fangs."),
    mPrc("landsknecht", "Landsknecht", 10, "high", "FR", 4, "BAB +5, Dodge, 2nd-lvl Scarlet Throne/Mithral Current maneuvers", { bab: 5, feats: ["Dodge"] }, "Daring one-handed swordmaster: Precise Flourish, Guarded Parry, Two-Handed Finesse."),
    mPrc("mage_hunter", "Mage Hunter", 10, "high", "FW", 4, "BAB +5, Spellcraft 5, 2nd-lvl maneuvers", { bab: 5 }, "Anti-caster slayer: Spell-Severing Strike, Arcane Sense, Disruptive Aura, Spell Turning Counter."),
    mPrc("umbral_blade", "Umbral Blade", 8, "med", "RW", 6, "2nd-lvl Veiled Moon maneuvers, Stealth 5", { minLevel: 5 }, "Shadow-teleporting assassin: Shadowmeld, Ethereal Strike, Umbral Clone, Planar Slash."),
    mPrc("phoenix_champion", "Phoenix Champion", 10, "high", "FR", 4, "BAB +5, 2nd-lvl Solar Wind/Silver Crane maneuvers", { bab: 5 }, "Radiant fire-archer & melee champion: Phoenix Feather Arrows, Wings of Flame, Rebirth from Ashes!"),
    mPrc("animus_adept", "Animus Adept", 8, "med", "FW", 4, "2nd-lvl Elemental Flux maneuvers, Spellcraft 5", { minLevel: 5 }, "Animus & Glyph master: Elemental Infusion, Arcane Surge, Dual Elemental Flux."),
    mPrc("knight_chandler", "Knight Chandler", 10, "high", "FW", 4, "BAB +5, 2nd-lvl maneuvers, Knowledge (planes) 5", { bab: 5 }, "Illuminated veil-knight: Candlelight Aura (auto-illuminates invisible foes!), Blinding Radiance, Radiant Strike.")
  ],
  archetypes: [
    // Initiator Archetypes
    arch("Stalker", "Vigilante Stalker", ["Ki Pool", "Stalker Arts (1)"], "Trades Ki for Brutal Slayer tactics, Intimidate mastery, and relentless pursuit."),
    arch("Stalker", "Brutal Slayer", ["WIS to AC/Init", "Deadly Strike (altered)"], "STR-based heavy-weapon Stalker: STR to Initiative & Damage, Power Attack mastery, Primal Fury access!"),
    arch("Stalker", "Soul Hunter", ["Deadly Strike"], "Marks target's soul for +2d6–5d6 tracking damage and ethereal pursuit."),
    arch("Warder", "Zweihander Sentinel", ["Shield Proficiencies", "Aegis (altered)"], "Two-handed greatsword/polearm tank! Gains Armament Shield (+1/+2 shield AC with 2H weapons!) and Whirlwind Defense!"),
    arch("Warder", "Hawkguard", ["Heavy Armor", "Iron Tortoise"], "Ranged battlefield protector! Takes AoOs with bows/crossbows via Solar Wind & Tempest Gale!"),
    arch("Warder", "Ordained Defender", ["INT Initiation", "Bonus Feats"], "WIS-based divine Warder gaining Silver Crane & Eternal Guardian disciplines!"),
    arch("Warder", "Fiendbound Marauder", ["Armor Training", "Iron Tortoise"], "Summons demonic Fiend's Grip gauntlets with 15-ft reach and Black Seraph maneuvers!"),
    arch("Warlord", "Bushi", ["Heavy Armor", "Thrashing Dragon"], "Katana quick-draw iaijutsu master gaining Mithral Current discipline and Quick Draw at L1!"),
    arch("Warlord", "Vanguard Commander", ["Warlord's Presence"], "Ultimate party buffer: shares Teamwork feats & Golden Lion maneuvers across the squad!"),
    arch("Warlord", "Steelfist Commando", ["Armor Proficiencies", "Scarlet Throne"], "Unarmed brawler Warlord gaining Broken Blade discipline and Monk-scaling unarmed damage!"),
    arch("Warlord", "Desperado", ["Medium Armor", "Primal Fury"], "Firearms & dual-pistol gunslinger Warlord with Solar Wind and Tempest Gale!"),
    arch("Harbinger", "Crimson Countess", ["Accursed Will", "Shattered Mirror"], "CHA-based blood-drinking Harbinger draining HP through Dark Claim and Blood-Bound curses!"),
    arch("Harbinger", "Ravenlord", ["Dark Claim (altered)"], "Gains a lethal shadow Raven Animal Companion that delivers Harbinger strikes and Dark Claims!"),
    arch("Harbinger", "Edgelord / Omen Rider", ["Grim News"], "Mounted phantom-steed Harbinger charging through shadows with Piercing Thunder!"),
    arch("Mystic", "Aurora Soul", ["Weapon Proficiencies", "Tempest Gale"], "Unarmed ki-blast Mystic combining Elemental Flux + Broken Blade + energy kamehameha strikes!"),
    arch("Mystic", "Gunsmoke Mystic", ["Medium Armor", "Golden Lion"], "Spell-shooting firearm Mystic infusing bullets with Elemental Flux and Animus!"),
    arch("Zealot", "Void Prophet", ["Silver Crane", "Martyrdom"], "Dark psionic Zealot swapping Silver Crane for Black Seraph and Cursed Razor!"),
    arch("Zealot", "Discordant Crusader", ["Golden Lion"], "Chaos-bringing collective breaker with Shattered Mirror illusions."),
    arch("Medic", "Sanguine Alchemist", ["Silver Crane"], "Alchemical battlefield surgeon combining Medic Triage with Mutagen and Bombs."),
    arch("Rajah", "Radiant Sovereign", ["Veiled Moon"], "Healer-buffer Rajah amplifying Radiant Dawn essence healing through servants."),
    // Paizo Martial Archetypes (Path of War: Expanded — turns ANY Paizo class into a 6th-level Initiator!)
    arch("Fighter", "Myrmidon", ["Weapon Training", "Bravery", "Bonus Feats (some)"], "Turns Fighter into a 6th-level Martial Initiator (choice of 4 disciplines) with Grit-style Deeds!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "str" }),
    arch("Barbarian", "Primal Disciple", ["Trap Sense", "Damage Reduction", "Rage Powers (some)"], "Turns Barbarian into a 6th-level Initiator (Primal Fury, Thrashing Dragon, Golden Lion) usable WHILE RAGING!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "con" }),
    arch("Paladin", "Knight Disciple", ["Spellcasting", "Smite Evil (altered)"], "Replaces Paladin spells with 6th-level Initiator maneuvers (Silver Crane, Golden Lion, Iron Tortoise, Piercing Thunder)!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "cha" }),
    arch("Ranger", "Ambush Hunter", ["Spellcasting", "Hunter's Bond"], "Replaces Ranger spells with 6th-level Initiator maneuvers (Primal Fury, Solar Wind, Tempest Gale, Thrashing Dragon)!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "wis" }),
    arch("Rogue", "Hidden Blade", ["Trapfinding", "Trap Sense", "Rogue Talents (some)"], "Turns Rogue into a 6th-level Initiator (Mithral Current, Steel Serpent, Thrashing Dragon, Veiled Moon) + Gambit Recovery!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "int" }),
    arch("Bard", "Rubato", ["Spellcasting", "Versatile Performance"], "Replaces Bard spells with 6th-level Initiator maneuvers (Golden Lion, Mithral Current, Shattered Mirror) powered by Tempo!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "cha" }),
    arch("Alchemist", "Polymath", ["Bombs", "Poison Use"], "Trades Bombs for 6th-level Martial Initiator maneuvers alongside Extracts & Mutagen!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "int" }),
    arch("Monk", "Monk of the Silver Fist", ["Flurry (altered)", "Slow Fall", "Still Mind"], "Turns Monk into a 6th-level Initiator (Broken Blade, Iron Tortoise, Silver Crane) with Shield/Unarmed synergy!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "wis" }),
    arch("Cavalier", "Hussar", ["Tactician", "Banner"], "Turns Cavalier into a mounted 6th-level Initiator (Golden Lion, Piercing Thunder, Scarlet Throne)!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "cha" }),
    arch("Inquisitor", "Sanctified Slayer (PoW)", ["Judgments"], "Combines Inquisitor spells with Eternal Guardian & Silver Crane maneuvers."),
    arch("Investigator", "Mastermind Initiator", ["Poison Lore"], "Adds Cursed Razor & Steel Serpent maneuvers to Investigator's Studied Combat."),
    arch("Magus", "Kensai Initiator", ["Spell Recall"], "Weaves Mithral Current & Elemental Flux maneuvers seamlessly into Spell Combat."),
    arch("Swashbuckler", "Daring Blade", ["Deeds (some)", "Charmed Life"], "Adds Mithral Current & Scarlet Throne maneuvers fueled by Panache!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "cha" }),
    arch("Antipaladin", "Tyrant Disciple", ["Spellcasting"], "Replaces Antipaladin spells with Black Seraph, Cursed Razor, and Unholy Pig-iron maneuvers!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "cha" }),
    arch("Gunslinger", "Maverick Initiator", ["Nimble"], "Gains Tempest Gale & Solar Wind trick-shot maneuvers alongside Grit!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "wis" }),
    arch("Brawler", "Iron Fist Initiator", ["Maneuver Training"], "Gains Broken Blade & Primal Fury maneuvers alongside Martial Flexibility!", { isCaster: true, powerSystem: "maneuvers", castingAbility: "str" })
  ],
  classOptions: [
    // All 20 Path of War Disciplines (available to Initiators)
    ...([
      ["Black Seraph", "Unholy fiendish brutality, fear, Intimidate, profane damage, and demonic wings."],
      ["Broken Blade", "Unarmed strikes, close weapons, brutal multi-hit flurries, and shattering blows."],
      ["Cursed Razor", "Hex-blades, Plague/Curse debuffs, Spellcraft, and punishing cursed enemies."],
      ["Elemental Flux", "Fire/Cold/Air/Earth elemental stances, energy blades, and planar blasts."],
      ["Eternal Guardian", "Tank lockdown, Cursed conditions, AoO punishment, and unbreakable defense."],
      ["Golden Lion", "Tactical teamwork, flanking, ally free movement, and inspiring battlefield roars."],
      ["Iron Tortoise", "Shield bashes, counter-blocks, AC boosts, and immovable fortress defense."],
      ["Mithral Current", "Iaijutsu quick-draw, silvered strikes, feints, and flowing counter-slashes."],
      ["Piercing Thunder", "Polearms, spears, lances, mounted charges, and sweeping reach control."],
      ["Primal Fury", "Two-handed savagery, ferocious charges, pounces, and monstrous strength."],
      ["Radiant Dawn", "Akashic essence-fueled sun strikes, party healing, and golden shields."],
      ["Riven Hourglass", "Time manipulation: haste, rerolls, initiative dominance, and temporal strikes!"],
      ["Scarlet Throne", "Noble single-blade swordsmanship, precision strikes, and effortless parries."],
      ["Shattered Mirror", "Mirror clones, illusions, swapping places, and bewildering craft-magic."],
      ["Silver Crane", "Celestial healing strikes, sacred radiance, flight, and anti-evil purification."],
      ["Sleeping Goddess", "Psionic mind-blades, collective range strikes, and power-point augmentation."],
      ["Solar Wind", "Flaming archery, ricochet shots, volley storms, and ranged solar bursts."],
      ["Steel Serpent", "Acupuncture nerve strikes, poisons, ability damage, and silent executions."],
      ["Tempest Gale", "Ranged combat maneuvers (disarm/trip/bull rush at 100 ft!) and wind-sniping."],
      ["Thrashing Dragon", "Acrobatic two-weapon fighting, whirling dual-blade strikes, and leaping pounces."],
      ["Veiled Moon", "Shadow teleportation, ethereal stepping, incorporeal strikes, and ghostly evasion."]
    ]).map(([d, desc]) => opt("Stalker", "Martial Discipline", d, desc)),
    ...["Golden Lion", "Iron Tortoise", "Piercing Thunder", "Primal Fury", "Scarlet Throne", "Eternal Guardian", "Broken Blade"].map(d =>
      opt("Warder", "Martial Discipline", d, `Core Warder discipline for tanking, reach lockdown, and battlefield command.`)
    ),
    ...["Golden Lion", "Primal Fury", "Scarlet Throne", "Solar Wind", "Thrashing Dragon", "Mithral Current"].map(d =>
      opt("Warlord", "Martial Discipline", d, `Core Warlord discipline for heroic strikes and tactical leadership.`)
    ),
    ...["Brave Gambit", "Acrobatic Gambit", "Deadeye Gambit", "Unbreakable Gambit", "Victory Gambit", "Sweeping Gambit", "Zealous Gambit"].map(g =>
      opt("Warlord", "Warlord Gambit", g, `Risk-reward heroic stunt that grants CHA bonus to the check and recovers maneuvers on success!`)
    ),
    ...["Cursed Razor", "Riven Hourglass", "Scarlet Throne", "Shattered Mirror", "Veiled Moon", "Black Seraph"].map(d =>
      opt("Harbinger", "Martial Discipline", d, `Core Harbinger discipline channeling dark vengeance and temporal curses.`)
    ),
    ...["Elemental Flux", "Golden Lion", "Riven Hourglass", "Shattered Mirror", "Solar Wind", "Tempest Gale"].map(d =>
      opt("Mystic", "Martial Discipline", d, `Core Mystic discipline augmented by Animus Points.`)
    ),
    ...["Eternal Guardian", "Golden Lion", "Piercing Thunder", "Silver Crane", "Sleeping Goddess"].map(d =>
      opt("Zealot", "Martial Discipline", d, `Core Zealot discipline amplified through your telepathic Collective.`)
    ),
    ...["Critical Edge", "Killer's Implements", "Murderous Insight", "Rogue Talent", "Alchemical Art", "Combat Art", "Phantom Reach"].map(a =>
      opt("Stalker", "Stalker Art", a, `Signature Stalker Art expanding crit range, poison, shadow reach, or ki strikes.`)
    )
  ],
  feats: [
    { id: "dsp_powf_deadly_agility", packId: "dsp-path-of-war", name: "Deadly Agility", category: "combat", prereqs: "Weapon Finesse, BAB +1", summary: "Add your DEX modifier instead of STR modifier to damage rolls with ALL light and finesse weapons! (Most iconic PoW feat!)" },
    { id: "dsp_powf_martial_training_1", packId: "dsp-path-of-war", name: "Martial Training I", category: "combat", prereqs: "BAB +1 or IL 1", summary: "ANY class learns 2 1st-level Maneuvers + 1 Stance from a chosen Path of War Discipline!" },
    { id: "dsp_powf_martial_training_2", packId: "dsp-path-of-war", name: "Martial Training II", category: "combat", prereqs: "Martial Training I, Level 5", summary: "Learn 2 additional Maneuvers (up to 2nd level) + 1 Stance from your chosen Discipline." },
    { id: "dsp_powf_martial_training_3", packId: "dsp-path-of-war", name: "Martial Training III", category: "combat", prereqs: "Martial Training II, Level 7", summary: "Learn 2 additional Maneuvers (up to 3rd level) + 1 Stance." },
    { id: "dsp_powf_martial_training_4", packId: "dsp-path-of-war", name: "Martial Training IV", category: "combat", prereqs: "Martial Training III, Level 9", summary: "Learn 2 additional Maneuvers (up to 4th level) + 1 Stance." },
    { id: "dsp_powf_martial_training_5", packId: "dsp-path-of-war", name: "Martial Training V", category: "combat", prereqs: "Martial Training IV, Level 11", summary: "Learn 2 additional Maneuvers (up to 5th level) + 1 Stance." },
    { id: "dsp_powf_martial_training_6", packId: "dsp-path-of-war", name: "Martial Training VI", category: "combat", prereqs: "Martial Training V, Level 13", summary: "Learn 2 additional Maneuvers (up to 6th level) + 1 Stance." },
    { id: "dsp_powf_advanced_study", packId: "dsp-path-of-war", name: "Advanced Study", category: "combat", prereqs: "Initiator Level 4", summary: "Learn 2 new Maneuvers OR 1 Maneuver + 1 Stance from any of your class disciplines!" },
    { id: "dsp_powf_extra_readied", packId: "dsp-path-of-war", name: "Extra Readied Maneuver", category: "combat", prereqs: "Initiator Level 1", summary: "Ready +1 additional martial maneuver per encounter." },
    { id: "dsp_powf_discipline_focus", packId: "dsp-path-of-war", name: "Discipline Focus", category: "combat", prereqs: "2+ maneuvers in chosen discipline", summary: "+2 damage and +2 Save DC (+20 in D200) for all maneuvers of your chosen Discipline!" },
    { id: "dsp_powf_seize_opportunity", packId: "dsp-path-of-war", name: "Seize the Opportunity", category: "combat", prereqs: "Combat Reflexes, BAB +1", summary: "Use Vital Strike, Combat Maneuvers, or Standard-Action Martial Strikes during Attacks of Opportunity!" },
    { id: "dsp_powf_prodigious_twf", packId: "dsp-path-of-war", name: "Prodigious Two-Weapon Fighting", category: "combat", prereqs: "Str 13", summary: "Use STR instead of DEX to qualify for Two-Weapon Fighting feats AND treat one-handed offhand weapons as light!" },
    { id: "dsp_powf_pikemans_training", packId: "dsp-path-of-war", name: "Pikeman's Training", category: "combat", prereqs: "Shield Proficiency, BAB +1", summary: "Wield a two-handed polearm/spear in one hand alongside a Buckler or Light/Heavy Shield!" },
    { id: "dsp_powf_victorious_recovery", packId: "dsp-path-of-war", name: "Victorious Recovery", category: "combat", prereqs: "Initiator Level 3", summary: "1/encounter when you drop a foe to 0 HP, recover 1 expended maneuver as a Free Action!" },
    { id: "dsp_powf_fuse_styles", packId: "dsp-path-of-war", name: "Martial Charge", category: "combat", prereqs: "Initiator Level 1", summary: "Execute a Standard-Action Martial Strike at the end of a Charge!" },
    { id: "dsp_powf_reverse_blow", packId: "dsp-path-of-war", name: "Reverse the Blow", category: "combat", prereqs: "Initiator Level 3", summary: "When a Counter negates an attack, make a free counter-attack against the attacker!" },
    { id: "dsp_powf_martial_power", packId: "dsp-path-of-war", name: "Martial Power", category: "combat", prereqs: "Power Attack, BAB +1", summary: "Take -1 attack to gain +2 temporary HP per round (scales with BAB, stacks with Power Attack!)." },
    { id: "dsp_powf_haft_strike", packId: "dsp-path-of-war", name: "Haft Strike", category: "combat", prereqs: "Weapon Focus (polearm/spear)", summary: "Attack adjacent 5-ft foes with your reach polearm at no penalty!" },
    { id: "dsp_powf_polearm_dancer", packId: "dsp-path-of-war", name: "Polearm Dancer", category: "combat", prereqs: "Weapon Finesse, Weapon Focus (polearm)", summary: "Treat spears and polearms as Weapon Finesse weapons (works with Deadly Agility!)." },
    { id: "dsp_powf_discipline_blade_dabbler", packId: "dsp-path-of-war", name: "Unorthodox Method (Trait/Feat)", category: "general", prereqs: "Initiator", summary: "Swap one of your class disciplines for ANY other Path of War Discipline!" },
    { id: "dsp_powf_riven_hourglass_eternity", packId: "dsp-path-of-war", name: "Riven Hourglass Eternity", category: "combat", prereqs: "Riven Hourglass Stance", summary: "Extend the duration of all Riven Hourglass stances and temporal boosts." },
    { id: "dsp_powf_silver_crane_style", packId: "dsp-path-of-war", name: "Silver Crane Style", category: "combat", prereqs: "Silver Crane Strike", summary: "+1 sacred AC and extra healing on Silver Crane maneuvers." },
    { id: "dsp_powf_black_seraph_style", packId: "dsp-path-of-war", name: "Black Seraph Style", category: "combat", prereqs: "Black Seraph Strike, Intimidate 3", summary: "+2/+4 damage against frightened/shaken foes." },
    { id: "dsp_powf_black_seraph_malevolence", packId: "dsp-path-of-war", name: "Black Seraph's Malevolence", category: "combat", prereqs: "Black Seraph Style, Intimidate 7", summary: "Intimidate foes as a Free Action when hitting with Black Seraph maneuvers!" },
    { id: "dsp_powf_broken_blade_style", packId: "dsp-path-of-war", name: "Broken Blade Style", category: "combat", prereqs: "Improved Unarmed Strike", summary: "Bonus damage on consecutive unarmed/close-weapon strikes." },
    { id: "dsp_powf_iron_tortoise_style", packId: "dsp-path-of-war", name: "Iron Tortoise Style", category: "combat", prereqs: "Shield Focus", summary: "Add Shield Bonus to Reflex saves and AoO deflection." },
    { id: "dsp_powf_scarlet_einhander", packId: "dsp-path-of-war", name: "Scarlet Einhander", category: "combat", prereqs: "Scarlet Throne Stance", summary: "+2 shield AC and +1d6 damage when fighting with a single one-handed blade and empty offhand!" },
    { id: "dsp_powf_mithral_current_style", packId: "dsp-path-of-war", name: "Mithral Current Style", category: "combat", prereqs: "Quick Draw, Perform (dance) 3", summary: "Sheathe your weapon as a Free Action once per round to trigger Iaijutsu bonuses!" },
    { id: "dsp_powf_veiled_moon_style", packId: "dsp-path-of-war", name: "Veiled Moon Style", category: "combat", prereqs: "Veiled Moon Stance, Stealth 3", summary: "Enemies treat you as flat-footed after any Veiled Moon teleport!" },
    { id: "dsp_powf_piercing_thunder_style", packId: "dsp-path-of-war", name: "Piercing Thunder Style", category: "combat", prereqs: "Piercing Thunder Stance", summary: "Add +10 ft charge reach and bonus piercing damage with spears/lances." },
    { id: "dsp_powf_elemental_flux_style", packId: "dsp-path-of-war", name: "Elemental Flux Style", category: "combat", prereqs: "Elemental Flux Stance", summary: "Switch active elemental affinity as a Free Action and add +1d6 elemental rider damage." },
    { id: "dsp_powf_golden_lion_style", packId: "dsp-path-of-war", name: "Golden Lion Style", category: "combat", prereqs: "Golden Lion Stance", summary: "Allies adjacent to you gain +1 morale attack & damage for every adjacent ally!" },
    { id: "dsp_powf_solar_wind_style", packId: "dsp-path-of-war", name: "Solar Wind Style", category: "combat", prereqs: "Point-Blank Shot, Solar Wind Stance", summary: "Ignore wind penalties and extend fiery arrow range increments." },
    { id: "dsp_powf_tempest_gale_style", packId: "dsp-path-of-war", name: "Tempest Gale Style", category: "combat", prereqs: "Point-Blank Shot, Tempest Gale Stance", summary: "+2 on all ranged combat maneuvers (Disarm, Trip, Sunder, Bull Rush)." },
    { id: "dsp_powf_cursed_razor_style", packId: "dsp-path-of-war", name: "Cursed Razor Style", category: "combat", prereqs: "Cursed Razor Stance", summary: "+2 attack and damage against any Plagued/Cursed foe." },
    { id: "dsp_powf_thrashing_dragon_style", packId: "dsp-path-of-war", name: "Thrashing Dragon Style", category: "combat", prereqs: "Two-Weapon Fighting, Thrashing Dragon Stance", summary: "Bonus shield AC and leaping damage when dual-wielding." },
    { id: "dsp_powf_primal_fury_style", packId: "dsp-path-of-war", name: "Primal Fury Style", category: "combat", prereqs: "Power Attack, Primal Fury Stance", summary: "Gain temporary HP and ferocious bleed on Power Attack charges." },
    { id: "dsp_powf_mixed_combat", packId: "dsp-path-of-war", name: "Mixed Combat", category: "combat", prereqs: "Initiator Level 1", summary: "Combine attacks from two weapons or melee + ranged smoothly during multi-attack strikes." },
    { id: "dsp_powf_double_weapon_drills", packId: "dsp-path-of-war", name: "Dual-Discipline Mastery", category: "combat", prereqs: "Initiator Level 5", summary: "+1 Save DC (+10 D200) when alternating maneuvers from two different disciplines." },
    { id: "dsp_powf_master_of_the_blade", packId: "dsp-path-of-war", name: "Instant Clarity", category: "combat", prereqs: "Initiator Level 5, Psionic Focus", summary: "Regain Psionic Focus as a Swift Action after initiating a martial strike!" }
  ],
  spellsAndPowers: [
    // Level 1 Maneuvers & Stances
    man("sands_of_time_stance", "Sands of Time Stance", 1, "Riven Hourglass", "Stance", "+2 Initiative (+20 D200), +2 Reflex, and enemies provoke AoOs more easily."),
    man("distorted_clock", "Distorted Clock", 1, "Riven Hourglass", "Boost", "Swift: +2 dodge AC and +10 ft speed for 1 round."),
    man("minute_hand", "Minute Hand", 1, "Riven Hourglass", "Boost", "Swift: make an extra melee attack at -2 penalty!"),
    man("scarlet_einhander_st", "Stance of the Piercing Rays", 1, "Solar Wind", "Stance", "All ranged attacks deal +1d6 fire damage!"),
    man("steady_hand", "Steady Hand", 1, "Solar Wind", "Boost", "Swift: double weapon range increment and +2 attack."),
    man("flurry_strike", "Flurry Strike", 1, "Broken Blade", "Strike", "Make TWO unarmed/close-weapon attacks as a single Standard Action!"),
    man("pugilist_stance", "Pugilist Stance", 1, "Broken Blade", "Stance", "All unarmed and close-weapon attacks deal +1d6 bonus damage!"),
    man("demoralizing_roar", "Encouraging Roar", 1, "Golden Lion", "Boost", "Swift: all allies within 30 ft gain +2 morale attack & damage for 1 round!"),
    man("pride_movement", "Pride Movement", 1, "Golden Lion", "Boost", "Swift: ally immediately moves up to their speed without provoking AoOs!"),
    man("snapping_turtle_stance", "Stance of the Defending Shell", 1, "Iron Tortoise", "Stance", "Increase Shield AC by +2 (+20 D200) and protect adjacent allies."),
    man("snapping_strike", "Snapping Strike", 1, "Iron Tortoise", "Strike", "Shield bash dealing +1d6 damage and staggering enemy."),
    man("running_hunters_stance", "Running Hunter's Stance", 1, "Primal Fury", "Stance", "+10 ft enhancement speed and Scent ability!"),
    man("panther_on_the_hunt", "Panther on the Hunt", 1, "Primal Fury", "Strike", "Charge without provoking AoOs, dealing +1d6 damage!"),
    man("scarlet_blade", "Scarlet Eye's Riposte", 1, "Scarlet Throne", "Counter", "Immediate: Sense Motive vs enemy attack roll to negate hit & counter-slash!"),
    man("red_zephyrs_strike", "Red Zephyr's Strike", 1, "Scarlet Throne", "Strike", "Melee attack + free 10-ft tumble away without AoOs."),
    man("enduring_crane_strike", "Enduring Crane Strike", 1, "Silver Crane", "Strike", "Strike enemy and heal yourself or an ally within 30 ft for 1d6 + Init mod!"),
    man("silver_crane_waltz", "Silver Crane Waltz", 1, "Silver Crane", "Stance", "+2 sacred AC (+20 D200), +2 Initiative, +2 Reflex!"),
    man("dim_shift", "Dimensional Strike", 1, "Veiled Moon", "Strike", "Target is treated as flat-footed and strike deals +1d6 force damage."),
    man("inner_sense", "Inner Sense", 1, "Veiled Moon", "Counter", "Immediate: +2 dodge AC and +2 saves against an incoming attack."),
    man("fading_strike", "Fading Strike", 1, "Veiled Moon", "Strike", "Teleport up to your speed before OR after making a melee attack!"),
    man("black_seraphs_glare", "Black Seraph's Glare", 1, "Black Seraph", "Stance", "Free Intimidate demoralize whenever you hit a creature with a strike!"),
    man("cursed_plague_blade", "Spiteful Fang", 1, "Cursed Razor", "Strike", "Inflict Plagued condition (-2 saves, unlocks Cursed Razor combos) + 1d6 damage."),
    man("elemental_stance", "Elemental Flux Stance", 1, "Elemental Flux", "Stance", "All attacks deal +1d6 damage of your active Element (Fire/Cold/Elec/Acid)!"),
    man("curtain_of_steel", "Flowing Creek", 1, "Mithral Current", "Strike", "Draw weapon, Feint vs target, and slash flat-footed AC!"),
    man("ready_the_draw", "Ready the Draw", 1, "Mithral Current", "Stance", "+2 Initiative, Quick Draw, and +2 AC when weapon is sheathed."),
    man("piercing_strike", "Piercing Strike", 1, "Piercing Thunder", "Strike", "Attack TWO foes in a line with your spear/polearm!"),
    man("thrashing_blades", "Leaping Dragon", 1, "Thrashing Dragon", "Strike", "Acrobatic leap + attack with BOTH weapons as a Standard Action!"),
    man("guarding_stance", "Guard's Oath", 1, "Eternal Guardian", "Stance", "Curse enemies who ignore you and +2 AC vs cursed targets."),
    man("horizon_wind_lancet", "Horizon Wind Lancet", 1, "Tempest Gale", "Boost", "Swift: add +1d6 precision damage to your next ranged attack."),
    man("body_of_delusion", "Riven Mirror", 1, "Shattered Mirror", "Counter", "Immediate: Craft check to negate an attack and confuse the attacker."),
    // Level 2–3 Maneuvers & Stances
    man("clockwatcher", "Clockwatcher", 2, "Riven Hourglass", "Counter", "Immediate: ALWAYS act in the surprise round (cannot be flat-footed)!"),
    man("temporal_burn", "Temporal Burn", 2, "Riven Hourglass", "Strike", "+2d6 untyped temporal damage and bypass DR!"),
    man("riven_hourglass_stance", "Riven Hourglass Stance", 3, "Riven Hourglass", "Stance", "Permanent HASTE effect (+1 attack, +1 AC/Ref, +30 ft speed) while in this stance!!"),
    man("hour_hand", "Hour Hand", 3, "Riven Hourglass", "Strike", "Double-damage strike + slow enemy on failed Fort save."),
    man("shattering_strike", "Steel Flurry Strike", 3, "Broken Blade", "Strike", "Make THREE attacks as a single Standard Action with +1d6 bonus damage each!"),
    man("pugilist_iron_hand", "Iron Hand Stance", 3, "Broken Blade", "Stance", "+2 shield AC and treat unarmed strikes as one size category larger!"),
    man("tactical_strike", "Direct the Pride", 2, "Golden Lion", "Boost", "Swift: grant an ally an immediate extra attack!"),
    man("golden_commander", "Golden Commander Stance", 3, "Golden Lion", "Stance", "Allies adjacent to you flank enemies automatically regardless of position!"),
    man("iron_shell", "Iron Shell", 2, "Iron Tortoise", "Counter", "Immediate: negate ANY attack with an opposed shield attack roll!"),
    man("turtle_knight", "Shell Shock", 3, "Iron Tortoise", "Strike", "Shield bash dealing +3d6 damage and Dazing target for 1 round!"),
    man("frenzy_strike", "Frenzy Strike", 2, "Primal Fury", "Strike", "Attack with two weapons (or make 2 two-handed strikes) with +2d6 damage!"),
    man("primal_warrior_stance", "Primal Warrior Stance", 3, "Primal Fury", "Stance", "Increase effective weapon size by TWO categories (Greatsword 2d6 → 4d6!)!"),
    man("dazing_strike", "Sanguine Perfection", 3, "Scarlet Throne", "Counter", "Immediate: negate ANY condition or failed saving throw with a Sense Motive check!"),
    man("silver_crane_spiral", "Silver Crane Spiral", 3, "Silver Crane", "Strike", "Full-attack-style spinning strike dealing +2d6 sacred damage & healing allies!"),
    man("blessed_pinions", "Blessed Pinions", 3, "Silver Crane", "Stance", "Grow glowing celestial wings (Fly speed equal to land speed)!"),
    man("alter_time", "Ghost Hunting Blow", 2, "Veiled Moon", "Strike", "Strike incorporeal/ethereal creatures seamlessly for +2d6 force damage."),
    man("flicker_strike", "Flicker Strike", 3, "Veiled Moon", "Strike", "Teleport up to 2× speed and unleash a +4d6 force sneak-like strike!"),
    man("ghostly_defense", "Stance of the Ether Gate", 3, "Veiled Moon", "Stance", "Move-action 30-ft teleportation EVERY round + 20% miss chance!"),
    man("energy_spark", "Energy Spark", 2, "Elemental Flux", "Strike", "Ranged touch elemental blast dealing +3d6 energy damage."),
    man("elemental_vortex", "Elemental Vortex", 3, "Elemental Flux", "Strike", "15-ft AoE elemental burst around you dealing 6d6 energy damage!"),
    man("rapid_current", "Rapid Current", 2, "Mithral Current", "Strike", "Quick-draw two rapid slashes against flat-footed AC!"),
    man("silver_wave", "Silver Wave", 3, "Mithral Current", "Strike", "30-ft cone of silvered sword-wind slashing every enemy for weapon + 4d6!"),
    man("black_seraph_wings", "Black Seraph's Wrath", 3, "Black Seraph", "Stance", "Grow fiendish wings (Fly speed) and deal +2d6 profane damage!"),
    man("cursed_razor_aura", "Aura of Shared Misfortune", 3, "Cursed Razor", "Stance", "Allies gain +2 AC and cursed enemies within 20 ft suffer -2 attacks & saves."),
    man("solar_lance", "Solar Lance", 3, "Solar Wind", "Strike", "120-ft line of searing arrows hitting EVERY foe for weapon + 3d6 fire!"),
    man("sniping_wind", "Piercing Shot", 3, "Tempest Gale", "Strike", "Ranged touch attack ignoring cover and armor, dealing +4d6 damage!"),
    man("twinned_fang", "Thrashing Dragon Twist", 3, "Thrashing Dragon", "Strike", "Whirlwind attack hitting ALL adjacent foes with BOTH weapons!"),
    man("iron_pikemans_attitude", "Iron Pikeman's Attitude", 3, "Piercing Thunder", "Stance", "Wield two-handed polearm in one hand + gain +10 ft reach!"),
    // Level 4–6 High-Mid Maneuvers & Stances
    man("chrono_strike", "Temporal Body Adjustment", 4, "Riven Hourglass", "Counter", "Immediate: rewind time on yourself to negate damage & heal 50% of it!"),
    man("heart_of_time", "Heart of the Time Lord", 5, "Riven Hourglass", "Boost", "Swift: gain an extra Standard Action on your turn!"),
    man("wrath_of_time", "Wrath of Time", 6, "Riven Hourglass", "Strike", "Strike every foe within 30 ft in frozen time for +6d6 damage!"),
    man("spinning_flurry", "Spinning Flurry", 5, "Broken Blade", "Strike", "Unleash 4 rapid unarmed/close strikes at full BAB with +2d6 each!"),
    man("lion_lords_agony", "Lion Lord's Agony", 5, "Golden Lion", "Strike", "Strike deals bonus damage equal to half the total damage your allies took last round!"),
    man("glorious_iron_shell", "Glorious King's Iron Shell", 5, "Iron Tortoise", "Counter", "Immediate: deflect ANY attack or targeted spell back at the caster!"),
    man("momentum_crush", "Momentum Crush", 5, "Primal Fury", "Strike", "Devastating overhead smash dealing +8d6 damage + auto-Trip + Knockdown!"),
    man("ruby_battle_lord", "Ruby Battle Lord's Strike", 5, "Scarlet Throne", "Strike", "+8d6 damage and auto-confirm critical threats!"),
    man("sacred_revival", "Sacred Revival", 5, "Silver Crane", "Strike", "Deal +6d6 sacred damage and heal your whole party for 6d6!"),
    man("vapor_form", "Vaporform Crash", 5, "Veiled Moon", "Strike", "Turn incorporeal, phase through walls, and deal +8d6 force damage!"),
    man("elemental_flux_mastery", "Master of the Elements", 6, "Elemental Flux", "Stance", "All attacks deal +3d6 energy damage + immunity to your active element!"),
    man("mithral_lightning", "Mithral Lightning", 5, "Mithral Current", "Strike", "Teleport 60 ft in a line slashing every foe for +6d6 silvered damage!"),
    man("hellish_charge", "Abyssal Dives", 5, "Black Seraph", "Strike", "Demonic aerial charge dealing +8d6 profane damage and terrifying foes!"),
    man("solar_storm", "Solar Storm", 6, "Solar Wind", "Strike", "Fire a rain of blazing arrows across a 30-ft radius for weapon + 8d6 fire!"),
    man("shattering_bolt", "Shattering Bolt", 6, "Tempest Gale", "Strike", "Ranged strike that shatters Force walls/shields and deals +8d6 damage!"),
    man("dragon_assault", "Rending Claws of the Dragon", 5, "Thrashing Dragon", "Strike", "Four lightning-fast dual-weapon strikes with bleed + rend!"),
    man("piercing_charge", "Lightning Rush", 5, "Piercing Thunder", "Strike", "Charge 2× speed through foes dealing +8d6 piercing damage!"),
    // Level 7–9 Capstone Maneuvers & Stances
    man("break_the_hourglass", "Break the Hourglass", 7, "Riven Hourglass", "Boost", "Swift: immediately grant your ENTIRE PARTY an extra Move or Standard action!"),
    man("god_of_the_hourglass", "God of the Hourglass Stance", 8, "Riven Hourglass", "Stance", "Permanent extra Swift/Immediate action every round + roll Initiative twice!"),
    man("beat_the_clock", "Beat the Clock", 9, "Riven Hourglass", "Strike", "Take an ENTIRE extra turn immediately in frozen time and deal +12d6 temporal damage!"),
    man("finishing_move", "Finishing Move", 9, "Broken Blade", "Strike", "+14d6 unarmed damage (double if target is below half HP — +28d6!) + Fort vs Stun/Death!"),
    man("lord_of_the_pridelands", "Lord of the Pridelands", 9, "Golden Lion", "Strike", "Your entire party makes a free simultaneous full-power charge/attack!"),
    man("invincible_shell", "Invincible Shell of the Iron Tortoise", 9, "Iron Tortoise", "Counter", "Immediate: become completely invulnerable to ALL damage and effects for 1 full round!"),
    man("unstoppable_juggernaut", "Unstoppable Juggernaut", 9, "Primal Fury", "Strike", "Charge and full-attack with +10d6 damage on EVERY strike and ignore all DR!"),
    man("scarlet_throne_banquet", "Scarlet Throne Banquet", 9, "Scarlet Throne", "Strike", "Single precision strike dealing +15d6 damage and auto-crit on hit!"),
    man("strike_of_righteous_vitality", "Strike of Righteous Vitality", 9, "Silver Crane", "Strike", "Deal +12d6 sacred damage and cast Heal on yourself or an ally!"),
    man("lunar_eclipse", "Lunar Penumbra / Eclipse", 9, "Veiled Moon", "Strike", "Banish target to the Ethereal Plane while tearing them apart for +14d6 force damage!"),
    man("elemental_apocalypse", "Elemental Apocalypse", 9, "Elemental Flux", "Strike", "Unleash all 4 elements in a 60-ft cataclysm dealing 20d6 energy damage!"),
    man("ride_the_silver_wind", "Mithral Typhoon", 9, "Mithral Current", "Strike", "Iaijutsu lightning storm slashing every enemy within 60 ft twice for +10d6!"),
    man("apocalypse_of_seraph", "Apocalypse of the Black Seraph", 9, "Black Seraph", "Strike", "Unleash fiendish devastation dealing +15d6 profane damage and terrifying an army!"),
    man("supernova", "Supernova", 9, "Solar Wind", "Strike", "Fire a miniature sun that explodes in a 60-ft radius for weapon + 15d6 fire damage!"),
    man("hurricane_of_blades", "Dragon's Tempest", 9, "Thrashing Dragon", "Strike", "Unleash a full dual-weapon whirlwind dealing +8d6 bonus damage per strike!")
  ]
};
