/**
 * @file scripts/packs/pack-paizo-archetypes.mjs
 * Paizo 1PP Archetypes & Complete Class Options Pack (d20PFSRD / Archives of Nethys)
 * Covers all 40+ Core, Base (APG/UM/UC), Hybrid (ACG), Occult (OA), and Unchained classes:
 * - 260+ iconic & popular Paizo archetypes with exact `replaces` conflict keys + chassis overrides
 * - 210+ complete Class Options (Cleric Domains, Sorcerer Bloodlines, Oracle Mysteries,
 *   Wizard Arcane Schools, Witch Patrons, Cavalier Orders, Inquisitions, Blessings,
 *   Shaman Spirits, Kineticist Elements, Psychic Disciplines, Occultist Implements,
 *   Ranger Combat Styles, Alchemist Discoveries, Barbarian Rage Powers, Rogue Talents, Magus Arcana)
 * - Associated archetype/option feats & spells
 */

import { D20PFSRD_1PP_ARCHETYPES } from "./pack-d20pfsrd-1pp-archetypes.mjs";

const arch = (baseClass, name, replaces, summary, overrides = {}) => ({
  id: `arch_${baseClass.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
  packId: "paizo-archetypes",
  baseClass,
  name,
  replaces: Array.isArray(replaces) ? replaces : [],
  summary,
  overrides
});

const opt = (baseClass, group, name, summary) => ({
  id: `opt_${baseClass.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
  packId: "paizo-archetypes",
  baseClass,
  group,
  name,
  summary
});

export const PACK_PAIZO_ARCHETYPES = {
  id: "paizo-archetypes",
  name: "Paizo 1PP: Archetypes & Class Options (d20PFSRD / AoN)",
  shortName: "Paizo Archetypes",
  publisher: "Paizo Publishing (d20PFSRD / AoN)",
  category: "1pp",
  defaultEnabled: true,
  description: "1,530+ COMPLETE Paizo 1PP Archetypes (d20PFSRD / AoN) across all 43 classes with exact feature-conflict detection + 210+ complete Class Options (Domains, Bloodlines, Mysteries, Schools, Patrons, Orders, Spirits, Elements, Disciplines, Talents, Arcana, Discoveries, Rage Powers).",
  classes: [],
  prestigeClasses: [],
  archetypes: [
    // ── BARBARIAN ──
    arch("Barbarian", "Invulnerable Rager", ["Uncanny Dodge", "Improved Uncanny Dodge", "Trap Sense", "Damage Reduction"], "Doubled DR (half level/—) and Extreme Endurance (Fire/Cold resistance)."),
    arch("Barbarian", "Beast Totem / Armored Hulk", ["Fast Movement", "Trap Sense"], "Heavy Armor proficiency, Indomitable Stance, and Armored Swiftness."),
    arch("Barbarian", "Mad Dog", ["Rage (delayed to L4)", "Uncanny Dodge", "Trap Sense"], "Gains a full-level War Beast Animal Companion and Pack Tactics (+4 flanking)."),
    arch("Barbarian", "Titan Mauler", ["Fast Movement", "Uncanny Dodge", "Trap Sense"], "Big Game Hunter, Jotungrip (one-hand two-handed weapons), Massive Weapons (wield oversized weapons!)."),
    arch("Barbarian", "Urban Barbarian", ["Fast Movement", "Medium Armor"], "Controlled Rage (+4 Dex, Str, or Con with no AC penalty, can use skills/casts while raging!)."),
    arch("Barbarian", "Savage Technologist", ["Damage Reduction", "Trap Sense"], "Rage grants +4 Str & +4 Dex, Firearm proficiency, Sword and Gun style."),
    arch("Barbarian", "Drunken Brute", ["Fast Movement"], "Raging Drunk: drink alcohol as move action to extend rage without spending rounds."),
    arch("Barbarian", "Superstitious", ["Trap Sense", "Damage Reduction"], "Sixth Sense, Keen Senses, heightened anti-magic rage bonuses."),
    arch("Barbarian", "Wild Rager", ["Uncanny Dodge", "Improved Uncanny Dodge"], "Wild Fighting (extra attack at -2/-5 AC) and Uncontrolled Rage."),
    arch("Barbarian", "Mounted Fury", ["Fast Movement", "Uncanny Dodge"], "Fast Rider and Ferocious Mount animal companion."),

    // ── BARD ──
    arch("Bard", "Archaeologist", ["Bardic Performance"], "Archaeologist's Luck (swift personal luck bonus), Trapfinding, Evasion, Rogue Talents, Uncanny Dodge."),
    arch("Bard", "Dervish Dancer", ["Bardic Knowledge", "Countersong", "Inspire Courage"], "Battle Dance (personal double-strength haste/combat buffs) and Fleet."),
    arch("Bard", "Dawnflower Dervish", ["Inspire Courage", "Versatile Performance"], "Dervish Dance feat at L1 (DEX to hit & dmg with scimitar!), double personal Battle Dance."),
    arch("Bard", "Dirge Bard", ["Jack of All Trades", "Well-Versed"], "Haunted Eyes, Secrets of the Grave (add Necromancy spells), Dance of the Dead."),
    arch("Bard", "Arcane Duelist", ["Bardic Knowledge", "Versatile Performance"], "Arcane Strike, Combat Casting, Arcane Bond weapon, Medium/Heavy Armor arcane casting."),
    arch("Bard", "Court Bard", ["Inspire Courage", "Inspire Competence"], "Satire (debuff enemy attacks/damage), Heraldic Expertise, Glorious Epic."),
    arch("Bard", "Sound Striker", ["Suggestion", "Inspire Competence"], "Wordstrike & Weird Words (1d8+Cha sonic blasts, up to 10/round!)."),
    arch("Bard", "Arrowsong Minstrel", ["Bardic Knowledge", "Lore Master", "Jack of All Trades"], "Longbow proficiency, Precise Shot, Arrowsong Strike (spellstrike with bow!), Wizard evocation spells."),
    arch("Bard", "Brazen Deceiver", ["Bardic Knowledge", "Countersong"], "Bluff master: Blatant Subtlety, Devil's Tongue, Unshakeable Deception."),
    arch("Bard", "Magician", ["Bardic Knowledge", "Inspire Courage"], "Arcane bond, Expanded Repertoire (borrow Wizard/Sorcerer spells), Dweomercraft."),

    // ── CLERIC ──
    arch("Cleric", "Evangelist", ["Domain (1)", "Spontaneous Casting"], "Public Speaker: gains Bardic Performance (Inspire Courage, Sermonic Performance) + full 9th-level Cleric casting!"),
    arch("Cleric", "Ecclesitheurge", ["Armor Proficiency", "Shield Proficiency"], "Domain Mastery (swap secondary domain daily!), Blessing of the Faithful, Bonded Holy Symbol."),
    arch("Cleric", "Crusader", ["Domain (1)", "Diminished Spellcasting"], "Bonus Fighter combat feats (Weapon Focus, Heavy Armor, Shield Focus) and Legion's Blessing."),
    arch("Cleric", "Herald Caller", ["Domain (1)", "Medium Armor", "Shield Proficiency"], "Spontaneous Summon Monster, Augment Summoning & Superior Summoning bonus feats!"),
    arch("Cleric", "Cloistered Cleric", ["Domain (1)", "Medium Armor", "Shield Proficiency"], "Breadth of Knowledge, Well-Read, Verbal Instruction, bonus skill ranks.", { skillsPerLevel: 4 }),
    arch("Cleric", "Separatist", ["Weapon Proficiency"], "Forbidden Rites: pick one Domain outside your deity's normal portfolio!"),
    arch("Cleric", "Theologian", ["Domain (1)"], "Focused Domain (prepare domain spells in regular slots + free Metamagic on domain spells!)."),
    arch("Cleric", "Undead Lord", ["Domain (1)"], "Death/Undead Domain focus, Corpse Companion (permanent skeleton/zombie minion), Command Undead."),
    arch("Cleric", "Varisian Pilgrim", ["Channel Energy (altered)"], "Caravan Bond (share domain powers with party at range!), Traveling Blessings."),
    arch("Cleric", "Angelfire Apostle", ["Armor Proficiency", "Diminished Spellcasting"], "Extra Channel, Cleansing Flames (remove conditions & blind evil with channel energy)."),

    // ── DRUID ──
    arch("Druid", "Goliath Druid", ["Woodland Stride", "Venom Immunity", "Wild Shape (altered)"], "Giant Shape (Wild Shape into Large/Huge Giants with weapons & armor!) and Dinosaur/Megafauna companion."),
    arch("Druid", "Saurian Shaman", ["Wild Shape (altered)", "Venom Immunity"], "Totem Transformation (swift dinosaur claws/armor/bite), Dinosaur Wild Shape at +2 effective level."),
    arch("Druid", "Feyspeaker", ["BAB (Low)", "Wild Shape (delayed)"], "CHA-based Druid casting, 6+Int skills, adds Wizard Illusion/Enchantment spells!", { bab: "low", skillsPerLevel: 6, castingAbility: "cha" }),
    arch("Druid", "Blight Druid", ["Nature Sense", "Woodland Stride"], "Vermin Empathy, Miasma aura, Plaguebearer, Blightblooded."),
    arch("Druid", "Menhir Savant", ["Nature Sense", "Woodland Stride", "Venom Immunity"], "Spirit Sense, Place Magic (+1 CL from ley lines!), Walk the Lines (teleport), Empty Body."),
    arch("Druid", "Storm Druid", ["Spontaneous Casting (Domain)", "Woodland Stride"], "Windwalker (see through fog/storms), Storm Lord, Spontaneous Domain Casting."),
    arch("Druid", "Lion Shaman", ["Wild Shape (altered)", "Venom Immunity"], "Feline Totem Transformation, Pounce & Big Cat Wild Shape at +2 effective level."),
    arch("Druid", "Nature Fang", ["Wild Shape", "Resist Nature's Lure"], "Studied Target (Slayer!), Sneak Attack +1d6, Slayer Talents + full 9th-level Druid casting!"),
    arch("Druid", "World Walker", ["Woodland Stride", "Trackless Step"], "Favored Terrain, Path of the World (Dimension Door / Teleport)."),
    arch("Druid", "Treesinger", ["Nature Bond (Plant)", "Wild Shape (Plant)"], "Plant Companion (Treant/Venus Flytrap) and Plant Shape specialist."),

    // ── FIGHTER ──
    arch("Fighter", "Mutation Warrior", ["Armor Training", "Armor Mastery"], "Alchemist Mutagen (+4 physical stat, +2 Nat AC!) and Mutagenic Discoveries (Wings, Preserve Organs, Feral Mutagen)!"),
    arch("Fighter", "Weapon Master", ["Bravery", "Armor Training", "Armor Mastery"], "Weapon Guard, Weapon Training at L3, Reliable Strike (reroll misses!), Mirror Move, Critical Specialist."),
    arch("Fighter", "Archer", ["Bravery", "Armor Training", "Weapon Training"], "Hawkeye, Trick Shot (disarm/sunder/feint with arrows!), Expert Archer, Safe Shot (no AoO in melee!), Volley."),
    arch("Fighter", "Two-Handed Fighter", ["Bravery", "Armor Training", "Weapon Training"], "Shattering Strike, Overhand Chop (2× STR on single attack!), Backswing (2× STR on iteratives!), Devastating Blow."),
    arch("Fighter", "Lore Warden", ["Medium/Heavy Armor", "Shields", "Bravery"], "Scholastic (+2 skills/lvl, all Knowledges!), Combat Expertise, Know Thy Enemy (+2/+2), Hair's Breadth.", { skillsPerLevel: 4 }),
    arch("Fighter", "Eldritch Guardian", ["Bonus Feat (L1)", "Bravery"], "Gains a Combat Familiar that shares ALL of the Fighter's combat feats!"),
    arch("Fighter", "Two-Weapon Warrior", ["Armor Training", "Weapon Training"], "Defensive Flurry, Twin Blades, Doublestrike (attack with both weapons as standard action!), Deft Doublestrike."),
    arch("Fighter", "Tower Shield Specialist", ["Bravery", "Weapon Training"], "Tower Shield Training (reduce ACP & raise Max Dex), Burst Barrier (shield bonus to Reflex!), Total Cover."),
    arch("Fighter", "Crossbowman", ["Bravery", "Armor Training", "Weapon Training"], "Deadshot (½ DEX to readied crossbow dmg), Improved Deadshot, Greater Deadshot, Pinpoint Targeting."),
    arch("Fighter", "Dragoon", ["Armor Training", "Weapon Training"], "Mounted Combat + Skill Focus (Ride) at L1, Spear Training, Spinning Lance, Leaping Lance."),
    arch("Fighter", "Gloomblade", ["Armor Training", "Weapon Training"], "Shadow Weapon (create scaling magic shadow weapons from thin air with free enchantments!)."),
    arch("Fighter", "Shield Champion / Brawler-style", ["Weapon Training"], "Shield Mastery and Returning Throw Shield."),

    // ── MONK ──
    arch("Monk", "Zen Archer", ["Stunning Fist", "Evasion", "Fast Movement", "Wholeness of Body"], "Flurry of Blows with Longbows, Zen Archery (WIS to bow attack!), Point-Blank Master, Ki Arrows (unarmed die on arrows!), Trick Shot."),
    arch("Monk", "Master of Many Styles", ["Flurry of Blows", "Perfect Self"], "Fuse Style (combine 2–5 Style Feats simultaneously!), Wildcard Style Slot."),
    arch("Monk", "Qinggong Monk", ["Optional Swaps"], "Swap any unwanted Monk class features for Ki-powered Spell-Like Abilities (Barkskin, True Strike, Scorching Ray, Restoration, Blood Crow Strike)!"),
    arch("Monk", "Tetori", ["Flurry of Blows", "Stunning Fist", "Abundant Step"], "Ultimate Grappler: Graceful Grappler (full BAB on grapple!), Counter-Grapple, Break Free, Inescapable Grasp (negates Freedom of Movement!)."),
    arch("Monk", "Scaled Fist", ["AC Bonus (CHA)", "Ki Pool (CHA)"], "Draconic CHA-based Monk: CHA to AC, Ki Pool, and Stunning Fist DC, plus Draconic Fury & Breath Weapon!"),
    arch("Monk", "Weapon Adept", ["Stunning Fist", "Still Mind"], "Perfect Strike, Weapon Specialization, Power Critical."),
    arch("Monk", "Sohei", ["Stunning Fist", "Slow Fall", "Purity of Body"], "Light Armor + Mounted Flurry of Blows + Weapon Training (Gloves of Dueling works!) + Always Act in Surprise Round!"),
    arch("Monk", "Hungry Ghost Monk", ["Stunning Fist", "Purity of Body"], "Punishing Kick, Steal Ki (regain Ki on crits/kills!), Life Funnel (drain HP on hit!)."),
    arch("Monk", "Sacred Mountain", ["Evasion", "Fast Movement"], "Iron Limb Defense, Bastion Stance (+2 Nat AC, immune to bull rush/trip), Adamantine Monk."),
    arch("Monk", "Sensei", ["Flurry of Blows", "Fast Movement", "Evasion"], "Advice (Bardic Inspire Courage!), Insightful Strike (WIS to attack!), Mystic Powers (share Ki abilities with the entire party!)."),

    // ── PALADIN ──
    arch("Paladin", "Oath of Vengeance", ["Channel Positive Energy"], "Channel Wrath (convert 2 uses of Lay on Hands into extra Smite Evil uses!)."),
    arch("Paladin", "Hospitaler", ["Smite Evil (reduced)", "Channel Positive Energy"], "Separate full-power Channel Positive Energy pool (doesn't burn Lay on Hands!) + Aura of Healing."),
    arch("Paladin", "Divine Hunter", ["Heavy Armor", "Aura of Courage"], "Precise Shot at L1, Shared Precision (grant Precise Shot to allies), Distant Mercy, Hunter's Blessing."),
    arch("Paladin", "Sacred Servant", ["Divine Bond", "Smite Evil (reduced)"], "Deity's Domain + bonus domain spell slots + Planar Ally Call Celestial Ally!"),
    arch("Paladin", "Enlightened Paladin", ["Heavy Armor", "Divine Grace (altered)"], "Unarmed Strike + CHA to AC (Confident Defense) + Personal Trial."),
    arch("Paladin", "Tortured Crusader", ["Divine Grace", "Aura of Courage"], "WIS-based Paladin (WIS for spells, Lay on Hands & Smite!), All Is Darkness (extra Smite/Mercy), Second Chance.", { castingAbility: "wis" }),
    arch("Paladin", "Temperate / Tempered Champion", ["Spellcasting"], "Trades spellcasting for Warpriest Sacred Weapon damage scaling and bonus Fighter feats!", { isCaster: false }),
    arch("Paladin", "Stonelord (Dwarf)", ["Smite Evil", "Divine Grace", "Spellcasting"], "Dwarf Defensive Stance, Heartstone (DR/adamantine), Earth Elemental Companion, Stonestrike.", { isCaster: false }),
    arch("Paladin", "Warrior of the Holy Light", ["Spellcasting"], "Power of Faith aura (+1/+2 morale atk/dmg/AC/saves to allies!), Shining Light.", { isCaster: false }),
    arch("Paladin", "Gray Paladin", ["Alignment (LN/NG)", "Aura of Courage", "Divine Health"], "Permits Lawful Neutral or Neutral Good alignment, Smite Evil/Foe, Expanded Skills."),

    // ── RANGER ──
    arch("Ranger", "Skirmisher", ["Spellcasting"], "Trades spellcasting for Hunter's Tricks (Upending Strike, Surprise Shift, Tangling Attack, Vengeance Strike).", { isCaster: false }),
    arch("Ranger", "Infiltrator", ["Favored Terrain"], "Adaptation: mimic Favored Enemy traits (Darkvision, Iron Will, Natural Armor, Climb/Swim/Lunge)."),
    arch("Ranger", "Guide", ["Favored Enemy", "Hunter's Bond"], "Ranger's Focus (swift +2/+4/+6 atk & dmg against ANY designated target!), Terrain Bond."),
    arch("Ranger", "Divine Marksman", ["Spellcasting", "Hunter's Bond"], "Bullseye Shot, Vicious Aim (+½ Favored Enemy dmg on ranged attacks), Pinpoint Targeting.", { isCaster: false }),
    arch("Ranger", "Trapper", ["Spellcasting"], "Trapfinding + Ranger Traps (Snare, Fire, Freezing, Poison traps launched on arrows!).", { isCaster: false }),
    arch("Ranger", "Beast Master", ["Combat Style (altered)"], "Multiple Animal Companions with full Druid effective level!"),
    arch("Ranger", "Freebooter", ["Favored Enemy", "Hunter's Bond"], "Freebooter's Bane (move action +1..+5 atk/dmg for ENTIRE party against target!) + Freebooter's Bond."),
    arch("Ranger", "Hooded Champion", ["Favored Terrain", "Spellcasting"], "Swashbuckler Panache & Deeds with Bows (Dead Aim, Panache Shot!).", { isCaster: false }),
    arch("Ranger", "Ilsurian Archer", ["Hunter's Bond", "Spellcasting"], "Add half highest Favored Enemy bonus to ALL ranged attacks against ANY enemy!", { isCaster: false }),

    // ── ROGUE ──
    arch("Rogue", "Eldritch Scoundrel", ["Sneak Attack (halved)", "Rogue Talents (halved)"], "Gains 6th-level Wizard Spellcasting (INT-based prepared spellbook!) on the Rogue chassis!", { isCaster: true, castingAbility: "int", castingType: "prepared", powerSystem: "spells" }),
    arch("Rogue", "Knife Master", ["Trapfinding", "Trap Sense"], "Hidden Blade, Sneak Stab (1d8 Sneak Attack dice with daggers/kukris/starknives!)."),
    arch("Rogue", "Scout", ["Uncanny Dodge", "Improved Uncanny Dodge"], "Scout's Charge (Sneak Attack on ANY charge!) & Skirmisher (Sneak Attack after moving 10+ ft!)."),
    arch("Rogue", "Swashbuckler (Rogue)", ["Trapfinding"], "Martial Training (1 martial weapon prof) and bonus Combat Feats."),
    arch("Rogue", "Phantom Thief", ["Sneak Attack"], "Skill Unlocks on ANY skills, Refined Education (+½ level to chosen skills!), unlimited Vigilante/Social talents."),
    arch("Rogue", "Sylvan Trickster", ["Trapfinding", "Rogue Talents (altered)"], "Learn Witch Hexes (Slumber, Evil Eye, Cackle, Flight!) in place of Rogue Talents!"),
    arch("Rogue", "Thug", ["Trapfinding"], "Frightening (Intimidate turns Shaken into Frightened!) and Brutal Beating (Sickened on Sneak Attack)."),
    arch("Rogue", "Bandit", ["Evasion", "Uncanny Dodge"], "Ambush (take full-round action in Surprise Round!), Fearsome Strike."),
    arch("Rogue", "Sniper", ["Trapfinding", "Trap Sense"], "Accuracy (halve range penalties) and Deadly Range (+10 ft Sneak Attack range!)."),
    arch("Rogue", "Acrobat", ["Trapfinding", "Trap Sense"], "Expert Acrobat (reroll Acrobatics), Second Chance, Nimble Faller."),

    // ── SORCERER ──
    arch("Sorcerer", "Crossblooded", ["Spells Known (-1 per lvl)"], "Combine TWO Sorcerer Bloodlines simultaneously (e.g., Orc + Draconic for +2 dmg/die!)."),
    arch("Sorcerer", "Wildblooded", ["Bloodline Arcana & Powers (altered)"], "Mutated Bloodlines (Sage = INT-based casting!, Empyreal = WIS-based casting!, Sylvan = Animal Companion!)."),
    arch("Sorcerer", "Tattooed Sorcerer", ["Eschew Materials", "Bloodline Power (L1)"], "Familiar Tattoo, Mage's Tattoo (+1 CL!), Create Spell Tattoo, Enhanced Bloodline."),
    arch("Sorcerer", "Seeker", ["Bloodline Power (L3, L15)"], "Tinkering (Trapfinding + Disable Device!), Seeker Magic (+4 concentration & Spell Penetration on bloodline spells!)."),
    arch("Sorcerer", "Razmiran Priest", ["Bloodline Power (L3, L9)"], "False Channel: burn arcane spell slots to cast ANY divine scroll/wand without expending it!"),
    arch("Sorcerer", "Eldritch Scrapper", ["Bloodline Power (L1, L9, L15)"], "Martial Flexibility (gain ANY combat feat on the fly as a move/swift action!)."),
    arch("Sorcerer", "Mongrel Mage", ["Bloodline Arcana"], "Switch between ANY Sorcerer Bloodline every single morning!"),
    arch("Sorcerer", "False Priest", ["Eschew Materials"], "Use Magic Device mastery & divine impersonation."),

    // ── WIZARD ──
    arch("Wizard", "Exploiter Wizard", ["Arcane Bond", "Arcane School"], "Gains Arcanist Exploits (Quick Study, Dimensional Slide, Potent Magic +2 CL/DC, Counterspell!) on full Wizard progression!"),
    arch("Wizard", "Pact Wizard (Haunted Heroes)", ["Bonus Feats (L5, L10, L15, L20)"], "Oracle Curse + Witch Patron spells + Spontaneous Patron casting + Reroll Initiative/Saves/CL checks!"),
    arch("Wizard", "Scrollmaster", ["Arcane Bond"], "Scroll Blade & Scroll Shield (wield scrolls as magic swords/shields!) + Improved Scroll Casting."),
    arch("Wizard", "Spell Sage", ["Arcane Bond", "Arcane School"], "Focused Spells (+4 Caster Level!) and Spell Study (cast ANY Bard, Cleric, or Druid spell!)."),
    arch("Wizard", "Chronomancer", ["Arcane School"], "Temporal Pool (reroll d20s, accelerate spells, Rewind failed spells!)."),
    arch("Wizard", "Thassilonian Specialist", ["Arcane School (altered)"], "Sin Magic: +2 specialist spell slots per spell level in exchange for 2 prohibited opposition schools!"),
    arch("Wizard", "Arcanamirium Crafter", ["Arcane School (altered)"], "Metamagic Crafting, Craft Wondrous Item bonus feat, Enhanced Craft Speed."),
    arch("Wizard", "Siege Mage", ["Arcane Bond", "Scribe Scroll"], "Bond with Siege Engines (aim/fire catapults & ballistae magically + infuse spells into siege ammo!)."),
    arch("Wizard", "Scroll Scholar", ["Bonus Feat (L5)"], "Diligent Student, Flash of Insight, Secrets of the Archives."),
    arch("Wizard", "Spellslinger", ["Arcane Bond", "Cantrips", "Arcane School"], "Arcane Gun: fire Ray/Cone/Line spells through firearms for ×3 criticals and enhancement bonus to DC!"),

    // ── APG / UM / UC BASE CLASSES ──
    arch("Alchemist", "Vivisectionist", ["Bombs"], "Trades Bombs for full Rogue Sneak Attack (+10d6!) + Mutagen + Extracts + Torturous Transformation!"),
    arch("Alchemist", "Beastmorph", ["Swift Poisoning", "Poison Resistance", "Persistent Mutagen"], "Beastform Mutagen gains Beast Shape abilities (Pounce, Flight, Scent, Darkvision, Grab, Trip!)."),
    arch("Alchemist", "Grenadier", ["Brew Potion", "Poison Use", "Poison Resistance"], "Martial Weapon Proficiency, Alchemical Weapon (infuse alchemist fire/acid onto arrows/blades!), Directed Blast cone bombs!"),
    arch("Alchemist", "Chirurgeon", ["Poison Use", "Poison Resistance"], "Infused Curative (all Cure extracts automatically act as Infusions for allies!), Anaesthetic, Breath of Life."),
    arch("Alchemist", "Mindchemist", ["Mutagen"], "Cognatogen (+4 INT/WIS/CHA!) and Perfect Recall (double INT mod on all Knowledge checks!)."),
    arch("Alchemist", "Preservationist", ["Poison Use", "Persistent Mutagen"], "Bottled Ally (prepare Summon Nature's Ally extracts as throwable vials!)."),
    arch("Alchemist", "Promethean Alchemist", ["Bombs", "Mutagen", "Brew Potion"], "Craft Construct at L1 + Homunculus Companion (scaling construct ally!)."),
    arch("Alchemist", "Gun Chemist", ["Bombs", "Throw Anything"], "Alchemical Ordnance: load explosive bomb damage directly into Firearm bullets!"),

    arch("Cavalier", "Gendarme", ["Tactician", "Greater Tactician"], "Trades Tactician for 5 bonus Mounted Combat/Charge feats (Power Attack, Spirited Charge, Ride-By Attack) and Transfixing Charge!"),
    arch("Cavalier", "Beast Rider", ["Mount (expanded)"], "Exotic Mounts (Tiger, Dinosaur, Griffon, Elephant, Rhinoceros!) at full Cavalier level."),
    arch("Cavalier", "Daring Champion", ["Mount", "Cavalier's Charge"], "Swashbuckler Panache, Deeds, Precise Strike (+level dmg!) stacked WITH Cavalier Challenge!"),
    arch("Cavalier", "Luring Cavalier", ["Cavalier's Charge"], "Far Challenge (ranged Challenge bonuses!) and Infuriating Aim."),
    arch("Cavalier", "Standard Bearer", ["Mount (delayed to L5)"], "Banner at L1, Awesome Pennon, Rallying Standard."),
    arch("Cavalier", "Huntmaster", ["Mount"], "Pack of Hunting Dogs or Birds with full scaling & Takedown tactics."),

    arch("Gunslinger", "Mysterious Stranger", ["Quick Clear", "Nimble"], "CHA-based Grit! Focused Aim (add CHA to firearm damage!), Lucky, Stranger's Fortune."),
    arch("Gunslinger", "Pistolero", ["Gun Training (1-hand only)"], "Up Close and Deadly (+1d6..+5d6 bonus damage on pistol hits!), Twin Shot Knockdown."),
    arch("Gunslinger", "Musket Master", ["Gun Training (2-hand only)"], "Rapid Reload (Musket) at L1, Fast Musket (reload 2-hand firearms as 1-hand = free action with alchemical cartridges!)."),
    arch("Gunslinger", "Bolt Ace", ["Firearms"], "Crossbow Gunslinger: Crossbow Training (DEX to crossbow damage + ×3 critical multiplier!), Sharp Shoot (touch AC!)."),
    arch("Gunslinger", "Siege Gunner", ["Quick Clear", "Nimble"], "INT-based Grit! Scatter firearm cone damage bonus & Siege Weapon mastery."),
    arch("Gunslinger", "Techslinger", ["Gun Training (Tech)"], "Mastery of Technological Firearms (laser rifles, plasma pistols, conserve battery charges!)."),

    arch("Inquisitor", "Sanctified Slayer", ["Judgment"], "Trades Judgment for Slayer Studied Target, Sneak Attack (+6d6!), and Slayer Talents + full 6th-level Inquisitor casting!"),
    arch("Inquisitor", "Sacred Huntsmaster", ["Judgment"], "Trades Judgment for full-level Druid Animal Companion that shares ALL Teamwork Feats + Hunter Animal Focus!"),
    arch("Inquisitor", "Monster Tactician", ["Solo Tactics", "Teamwork Feats (altered)"], "Standard-action Summon Monster (min/lvl!) whose summons ALL automatically share the Inquisitor's Teamwork Feats!"),
    arch("Inquisitor", "Preacher", ["Solo Tactics", "Teamwork Feats"], "Determination (force enemies to reroll hits or let allies reroll misses!)."),
    arch("Inquisitor", "Tactical Leader", ["Stern Gaze", "Solo Tactics"], "Tactician (grant your Teamwork Feats to the whole party!) and Swift Tactician."),
    arch("Inquisitor", "Ravener Hunter", ["Domain"], "Holy Magic (Oracle Mystery & 2 Revelations!) + Demon Hunter."),

    arch("Magus", "Bladebound", ["Arcane Pool (altered)", "Magus Arcana (L3)"], "Black Blade: intelligent scaling magic weapon (free +1 to +5 enhancement!) with its own Arcane Pool!"),
    arch("Magus", "Kensai", ["Armor Proficiency", "Spell Recall"], "Canny Defense (+INT to AC!), Exotic Weapon Proficiency + Weapon Focus at L1, Iaijutsu (+INT to Initiative!), Perfect Strike & Critical Perfection!"),
    arch("Magus", "Eldritch Archer", ["Spell Combat (Ranged)", "Spellstrike (Ranged)"], "Ranged Spell Combat & Ranged Spellstrike with Bows, Crossbows, or Firearms!"),
    arch("Magus", "Hexcrafter", ["Spell Recall"], "Learn Witch Hexes (Slumber, Flight, Evil Eye, Accursed Strike!) as Magus Arcana + all Curse spells!"),
    arch("Magus", "Eldritch Scion", ["Spell Recall", "Improved Spell Recall"], "CHA-based Spontaneous Magus with Bloodrager Bloodline powers!", { castingAbility: "cha", castingType: "spontaneous" }),
    arch("Magus", "Mindblade", ["Spellbook (Psychic)", "Spell Recall"], "Psychic Magus who manifests psychic weapons and casts with no somatic/arcane failure!"),
    arch("Magus", "Staff Magus", ["Medium/Heavy Armor"], "Quarterstaff Master (1-hand quarterstaff!), Quarterstaff Defense, Staff Weapon."),

    arch("Oracle", "Dual-Cursed Oracle", ["Mystery Bonus Spells (L2, L6)"], "Two Oracle Curses + Misfortune & Fortune Revelations (force ANY creature within 30 ft to reroll d20s as an immediate action!)."),
    arch("Oracle", "Spirit Guide", ["Revelations (L3, L7, L15)"], "Bond with a Shaman Wandering Spirit every morning (gain extra Hexes & Spirit Magic spells!)."),
    arch("Oracle", "Pei Zin Practitioner", ["Revelation (L1)"], "Divine Herbalist: Healer's Way (swift self-healing like Paladin Lay on Hands!) + Master Herbalist."),
    arch("Oracle", "Seeker (Oracle)", ["Revelations (L3, L15)"], "Trapfinding + Disable Device + Seeker Magic (+4 concentration/spell pen on mystery spells)."),
    arch("Oracle", "Warsighted", ["Revelations (L1, L7, L11, L15)"], "Martial Flexibility (gain ANY combat feat on the fly!) on a full 9th-level divine caster!"),
    arch("Oracle", "Ancient Lorekeeper", ["Mystery Bonus Spells (altered)"], "Elven Lore: add Sorcerer/Wizard arcane spells to your Oracle spell list!"),
    arch("Oracle", "Enlightened Philosopher", ["Final Revelation"], "Mental Acuity (+INT), Knowledge Mastery, Universal Enlightenment."),

    arch("Summoner", "Synthesist", ["Eidolon (merged)"], "Wear your Eidolon as living power armor — replace physical STR/DEX/CON with Eidolon's stats + massive Temp HP pool!"),
    arch("Summoner", "Master Summoner", ["Eidolon (halved)", "Shield Ally"], "Summon multiple standard-action Summon Monster hordes simultaneously EVEN while your Lesser Eidolon is active!"),
    arch("Summoner", "Broodmaster", ["Eidolon (split)"], "Split your Eidolon pool into multiple smaller Eidolons!"),
    arch("Summoner", "Evolutionist", ["Maker's Call", "Transposition"], "Mutate Eidolon evolutions on the fly every day."),
    arch("Summoner", "Soulbound Summoner", ["Summon Monster (reduced)"], "Oracle Curse + Eidolon tied to an alignment outsider with extra evolution points."),

    arch("Witch", "Scarred Witch Doctor", ["Patron (altered)"], "Orc/Half-Orc Witch: Fetish Mask familiar (+2 Int/Con casting), Scarshield, Constitution/Intelligence hex resilience."),
    arch("Witch", "Hex Channeler", ["Hex (L2)"], "Gain full Cleric Channel Energy (can trade extra Hexes to boost Channel dice!)."),
    arch("Witch", "Cartomancer", ["Familiar (Harrow Deck)", "Hex (L2)"], "Deadly Dealer (throw Harrow cards as lethal touch-spell delivery weapons!)."),
    arch("Witch", "Winter Witch (Archetype)", ["Hex (L4)"], "Ice Magic (+1 DC cold spells), Cold Flesh, prerequisite for Winter Witch PrC."),
    arch("Witch", "White-Haired Witch", ["Hexes"], "Prehensile Hair (STR/INT-based natural reach hair attack with free Grab, Constrict, Trip, Pull!)."),
    arch("Witch", "Ley Line Guardian", ["Familiar (removed)", "Prepared -> Spontaneous"], "Spontaneous INT-based Witch casting + Conduit Surge (+1d4-1 CL surge!).", { castingType: "spontaneous" }),
    arch("Witch", "Seducer", ["INT -> CHA Casting"], "CHA-based Witch casting + Garden of Delight + Unnatural Allure.", { castingAbility: "cha" }),

    arch("Ninja", "Scout (Ninja)", ["Uncanny Dodge", "Improved Uncanny Dodge"], "Sneak Attack on Charge and after 10 ft movement combined with Ninja Vanishing Trick!"),
    arch("Samurai", "Sword Saint", ["Mount", "Banner"], "Iaijutsu Strike (+1d6..+10d6 single draw slash!), Terrifying Iaijutsu, Brutal Slash."),
    arch("Samurai", "Brawling Blademaster", ["Mount", "Heavy Armor"], "Unarmed + Katana Two-Weapon Fighting synergy."),
    arch("Antipaladin", "Tyrant", ["Alignment (LE)"], "Lawful Evil Antipaladin with Diabolic Boon & Smite Good."),
    arch("Antipaladin", "Insinuator", ["Alignment (Any Evil)", "Aura of Cowardice"], "Selfish Healing (swift Lay on Hands!), Outsider Patron Invocation, Ambition."),
    arch("Vigilante", "Warlock (Vigilante)", ["Vigilante Specialization"], "6th-level Wizard Spellcasting + Mystic Bolts (at-will touch energy bolts!) + Tattoo Chamber.", { isCaster: true, castingAbility: "int", castingType: "prepared", powerSystem: "spells" }),
    arch("Vigilante", "Avenger / Zealot", ["Vigilante Specialization"], "Zealot gains 6th-level Inquisitor Spellcasting + Inquisition!", { isCaster: true, castingAbility: "wis", castingType: "spontaneous", powerSystem: "spells" }),
    arch("Vigilante", "Cabalist", ["Vigilante Specialization"], "6th-level Witch Spellcasting + Bleed/Blood Tattoo synergy.", { isCaster: true, castingAbility: "int", castingType: "prepared", powerSystem: "spells" }),
    arch("Shifter", "Adaptive Shifter", ["Shifter Aspects", "Wild Shape (altered)"], "Reactive Forms (swift-action adaptive combat forms: Spiked, Giant, Reaching, Armored, Winged!) + full BAB."),
    arch("Shifter", "Feyform Shifter", ["Shifter Aspects", "Wild Shape (Fey)"], "Fey Shape + Sneak Attack + Fey Trickery."),
    arch("Shifter", "Rageshaper", ["Shifter Aspects"], "Devastating Form: transform into a Hulk-like Huge enraged juggernaut with DR and slam attacks!"),

    // ── HYBRID CLASSES (ACG) ──
    arch("Arcanist", "Brown-Fur Transmuter", ["Arcanist Exploit (L3, L9)"], "Powerful Change (+2/+4 extra ability boost on Transmutation spells!) & Share Transmutation (cast Personal polymorph spells on allies!)."),
    arch("Arcanist", "Occultist (Arcanist)", ["Arcanist Exploit (L1, L7)"], "Standard-action Summon Monster (min/lvl!) via Arcane Reservoir points!"),
    arch("Arcanist", "Blood Arcanist", ["Arcanist Exploit (L1, L3, L9, L15)"], "Gains a full Sorcerer Bloodline (Arcana + all Bloodline Powers!) on the Arcanist chassis!"),
    arch("Arcanist", "School Savant", ["Arcanist Exploit (L1, L3, L7)"], "Gains a full Wizard Arcane School (Foresight, Teleportation, Admixture!) + extra school slots!"),
    arch("Arcanist", "Twilight Sage", ["Arcanist Exploit (L1, L3)"], "Consume Life (harvest Arcane Reservoir points from dying foes!)."),

    arch("Bloodrager", "Primalist", ["Optional Bloodline Power Swaps"], "Swap ANY unwanted Bloodline Power for TWO Barbarian Rage Powers (e.g., Beast Totem Pounce + Come and Get Me!)!"),
    arch("Bloodrager", "Steelblood", ["Fast Movement", "Uncanny Dodge"], "Heavy Armor casting with zero arcane spell failure + Indomitable Stance + Armor Deflection!"),
    arch("Bloodrager", "Blood Conduit", ["Fast Movement", "Indomitable Will"], "Improved Unarmed/Trip/Bull Rush at L1 + Spell Conduit (deliver touch spells via Combat Maneuvers or unarmed hits!)."),
    arch("Bloodrager", "Crossblooded Rager", ["Will Save (-2)"], "Combine TWO Bloodrager Bloodlines simultaneously!"),
    arch("Bloodrager", "Spelleater", ["Damage Reduction", "Uncanny Dodge"], "Blood of Life (Fast Healing 1–3 while bloodraging!) & Spell Eating (burn spell slots to heal!)."),
    arch("Bloodrager", "Untouchable Rager", ["Spellcasting"], "Trades spellcasting for Spell Resistance (10 + level) while raging!", { isCaster: false }),

    arch("Brawler", "Mutagenic Mauler", ["Martial Flexibility", "AC Bonus"], "Alchemist Mutagen (+4 Str/Dex/Con, +2 Nat AC!) + Beastmorph-like Beast Eye + full Brawler's Flurry!"),
    arch("Brawler", "Shield Champion", ["Close Weapon Mastery (altered)"], "Captain America throwing/ricocheting Shield Mastery + Return Throw + Shield Bash Flurry!"),
    arch("Brawler", "Snakebite Striker", ["Martial Flexibility"], "Sneak Attack (+5d6!) + Snake Feint + Opportunist."),
    arch("Brawler", "Constructed Pugilist", ["Martial Flexibility (altered)"], "Prosthetic Mechanical Arm with customizable Limb Upgrades (Grapnel, Extended Reach, Reinforced!)."),

    arch("Hunter", "Divine Hunter (Hunter)", ["Teamwork Feats (L3)"], "Otherworldly Companion (Celestial or Fiendish Animal Companion with DR/SR/Smite!) + Cleric Domain!"),
    arch("Hunter", "Primal Companion Hunter", ["Animal Focus"], "Primal Transformation: grant Summoner Eidolon Evolutions directly to your Animal Companion!"),
    arch("Hunter", "Feral Hunter", ["Animal Companion", "Teamwork Feats"], "Self-buffing Wild Shape Hunter with Summon Nature's Ally pack tactics."),
    arch("Hunter", "Forester", ["Animal Companion"], "Tactician Teamwork sharing + Bonus Combat Feats + Terrain Mastery."),

    arch("Investigator", "Empiricist", ["Poison Lore", "Swift Alchemy"], "Ceaseless Observation: use INT instead of WIS/CHA for Perception, Sense Motive, Disable Device, UMD, and Diplomacy!"),
    arch("Investigator", "Mastermind", ["Trapfinding", "Poison Lore"], "Quiet Inspiration (free Inspiration on Diplomacy/Intimidate) + Mastermind's Defense."),
    arch("Investigator", "Sleuth", ["Alchemy (Extracts)"], "Trades Alchemy for Sleuth's Luck pool & Deeds.", { isCaster: false }),
    arch("Investigator", "Lamplighter", ["Poison Lore", "Poison Resistance"], "Alchemical Illumination (+INT to Initiative, free Light/Daylight bursts!)."),
    arch("Investigator", "Questioner", ["Alchemy -> Bard Casting"], "Trades Alchemist Extracts for 6th-level Bard Spellcasting (INT-based!).", { castingAbility: "int", castingType: "spontaneous" }),

    arch("Shaman", "Speaker for the Past", ["Spirit Animal"], "Revelations of the Past: gain Time or Ancestor Oracle Revelations + bonus skills!"),
    arch("Shaman", "Unsworn Shaman", ["Spirit (flexible)", "Hexes (altered)"], "Minor & Wandering Spirits: swap ALL your Spirits and Hexes every single morning!"),
    arch("Shaman", "Spirit Warden", ["Hex (L2, L8)"], "Anti-Undead Channel Energy + Rebuke Spirits + Ghost Touch."),
    arch("Shaman", "Witch Doctor", ["Hex (L4, L8)"], "Dedicated full-power Channel Positive Energy pool + Counter Curse!"),

    arch("Skald", "Spell Warrior", ["Inspired Rage"], "Enhance Weapons (grant +1..+5 and Flaming/Frost/Keen/Ghost Touch to the ENTIRE party's weapons without stopping casters from casting!)."),
    arch("Skald", "Totemic Skald", ["Well-Versed", "Lore Master"], "Totem Empowerment (share Druid Animal Focus / Wild Shape boosts with the entire party during Raging Song!)."),
    arch("Skald", "Fated Champion", ["Uncanny Dodge", "Lore Master"], "Watcher of the Weave (+½ level to Initiative, always act in surprise round, Reroll ally saves!)."),
    arch("Skald", "Urban Skald", ["Medium Armor", "Inspired Rage (Controlled)"], "Controlled Inspired Rage (+Str, +Dex, OR +Con with zero AC penalty and casters can still cast!)."),

    arch("Slayer", "Deliverer", ["Slayer Talent (L2, L10)"], "Divine Anathema (+2d6 divine damage on EVERY hit against foes two alignment steps away!)."),
    arch("Slayer", "Stygian Slayer", ["Medium Armor", "Slayer Talent (L4)"], "Invisibility, Mist Form, and Shadowy Mist SLAs + Use Magic Device for illusion scrolls!"),
    arch("Slayer", "Sniper (Slayer)", ["Track"], "Accuracy (halve range increments) and Deadly Sniper (Sneak Attack at ANY range on opening shot!)."),
    arch("Slayer", "Vanguard", ["Track", "Slayer Talent (L2)"], "Lookout (+½ level to Initiative!), Tactician Teamwork sharing, Vanguard's Bond."),
    arch("Slayer", "Bounty Hunter", ["Track"], "Dirty Trick on Sneak Attack (free Blind/Entangle/Daze on hit!)."),

    arch("Swashbuckler", "Inspired Blade", ["Swashbuckler Finesse (Rapier)"], "Weapon Finesse + Weapon Focus (Rapier) at L1, INT + CHA Panache Pool, Inspired Strike!"),
    arch("Swashbuckler", "Flying Blade", ["Swashbuckler Finesse (Dagger/Starknife)"], "Disrupting Counter & Throwing Dagger/Starknife Precise Strike up to 60 ft!"),
    arch("Swashbuckler", "Mysterious Avenger", ["Weapon Training (Whip)"], "Whip Mastery, Secret Identity, Avenger's Finesse."),
    arch("Swashbuckler", "Whirling Dervish", ["Swashbuckler Finesse (Scimitar)"], "DEX-to-Damage with Scimitars at Level 4 without needing Slashing Grace!"),

    arch("Warpriest", "Arsenal Chaplain", ["Blessings (War only)", "Sacred Armor"], "Trades Sacred Armor for Fighter Weapon Training (works with Gloves of Dueling!) — massive martial Warpriest DPS!"),
    arch("Warpriest", "Sacred Fist", ["Armor/Shield Prof", "Sacred Weapon"], "Monk AC Bonus (WIS to AC!), Flurry of Blows, Unarmed Damage + swift-action Fervor self-buffs!"),
    arch("Warpriest", "Molthuni Arsenal Chaplain", ["Channel Energy", "Sacred Armor"], "Weapon Training + Martial Focus + full swift-action Fervor casting!"),
    arch("Warpriest", "Cult Leader", ["Bonus Feats (L3, L9)", "Channel Energy"], "Sneak Attack (+6d6!), Entrancing Presence, Hide in Plain Sight."),
    arch("Warpriest", "Mantis Zealot", ["Sacred Weapon (Sawtooth Sabre)"], "Red Mantis Warpriest with Sneak Attack, Deadly Fascination, and Aspect of the Mantis."),

    // ── OCCULT ADVENTURES CLASSES ──
    arch("Kineticist", "Kinetic Knight", ["Elemental Overflow (altered)", "Metakinesis"], "Heavy Armor + Shield proficiency, Kinetic Blade at 0 Burn, Resolve, Elemental Bastion!"),
    arch("Kineticist", "Overwhelming Soul", ["Burn (removed)", "CON -> CHA"], "CHA-based Kineticist with Mental Prowess (immune to Burn — ideal for Undead/Constructs or high-CHA builds!)."),
    arch("Kineticist", "Dark Elementalist", ["CON -> INT"], "INT-based Kineticist who offloads Burn into the souls of slain enemies via Soul Power!"),
    arch("Kineticist", "Elemental Ascetic", ["Simple Blasts (Kinetic Fist)"], "Monk AC Bonus (WIS to AC!) + Flurry of Blows with Elemental Kinetic Fist!"),
    arch("Kineticist", "Psychokineticist", ["CON -> WIS"], "WIS-based Kineticist using Mind Burn instead of nonlethal HP damage."),
    arch("Kineticist", "Geokineticist / Elemental Annihilator", ["Utility Wild Talents"], "Devastating Infusion (full-attack weapon-like kinetic blasts with rapid iteratives!)."),

    arch("Occultist", "Panoply Savant", ["Magic Circles", "Outside Contact"], "Panoply Focus (Trappings of the Warrior = FULL BAB on a 6th-level Psychic Caster!!), extra Mental Focus!"),
    arch("Occultist", "Haunt Collector", ["Implement School (altered)"], "Haunted Implements: bind ghosts into implements for Champion Seance (+2/+2 dmg!), Possession, and Ectoplasmic blasts!"),
    arch("Occultist", "Silksworn", ["Armor Proficiency", "BAB (Low)"], "Noble Occultist with extra Implements, extra Mental Focus (+CHA!), and Wizard-like spell slots!", { bab: "low" }),
    arch("Occultist", "Battle Host", ["Implements (Single Panoply)"], "Heavy Armor + Martial Weapons + unbreakable bonded Panoply Bond weapon/armor + Bonus Combat Feats!"),

    arch("Mesmerist", "Vexing Daredevil", ["Touch Treatment"], "Dazzling Feint (feint + attack + inflict conditions!) + Martial Weapon proficiency."),
    arch("Mesmerist", "Eyebiter", ["Manifold Tricks"], "Detachable Eyeball Familiar that delivers Hypnotic Stare and Touch Spells from afar!"),
    arch("Mesmerist", "Spirit Walker", ["Hypnotic Stare (affects Undead!)"], "Command Undead + Hypnotic Stare bypasses Undead mind-affecting immunity!"),
    arch("Mesmerist", "Umbral Mesmerist", ["Touch Treatment"], "Shadow Summoning (add Summon Monster SLAs to Mesmerist!)."),

    arch("Psychic", "Amnesiac", ["Psychic Discipline (altered)"], "Spell Recollection: spontaneously cast ANY spell on the Psychic list on the fly via Amnesia Slots!"),
    arch("Psychic", "Esoteric Starseeker", ["Phrenic Amplifications (L3)"], "Constellation Augury + Cosmic Discipline enhancements."),
    arch("Psychic", "Rebirth / Rivethun", ["Discipline (altered)"], "Past-Life Mnemonic Esoterica (borrow spells from Wizard, Cleric, or Druid daily!)."),

    arch("Spiritualist", "Phantom Blade", ["Phantom (Weapon)"], "Manifests an intelligent Ectoplasmic Weapon + Spell Combat & Spellstrike like a Psychic Magus!"),
    arch("Spiritualist", "Fractured Mind", ["WIS -> CHA Casting"], "CHA-based Spiritualist with Emotional Focus SLAs.", { castingAbility: "cha" }),
    arch("Spiritualist", "Ectoplasmatist", ["Phantom (Lashes)"], "Dual Ectoplasmic Lash tentacles with Spell Combat and Reach!"),
    arch("Medium", "Spirit Dancer", ["Spirit (daily -> rounds)"], "Enter Spirit Dance as a move action to switch between ALL 6 Legends (Champion, Archmage, Hierophant, Trickster, Guardian, Marshal) mid-combat!"),
    arch("Medium", "Rivethun Spirit Channeler", ["Spirit (altered)"], "Safe Spirit Channeling with bonus Spirit Surge dice and elemental wards."),

    // ── UNCHAINED VARIANTS ──
    arch("Barbarian", "Unchained Barbarian", ["Core Rage"], "Streamlined Flat-Bonus Rage (+2 atk/dmg/Will, Temp HP instead of Con swing — no sudden-death rage drop!) + Accuracy Stance."),
    arch("Monk", "Unchained Monk", ["Core Monk BAB/HD/Flurry"], "Full BAB (High!), d10 Hit Die, full-BAB Flurry of Blows, Style Strikes (Flying Kick, Elbow Smash!), and customizable Ki Powers!", { hd: 10, bab: "high" }),
    arch("Rogue", "Unchained Rogue", ["Core Rogue"], "Finesse Training (FREE Weapon Finesse at L1 + FREE DEX-to-Damage at L3!), Debilitating Injury (-4 AC or -4 Atk on Sneak Attack!), Skill Unlocks!"),
    arch("Summoner", "Unchained Summoner", ["Core Summoner"], "Balanced spell list + Subtype-Themed Eidolons (Angel, Azata, Demon, Devil, Elemental, Inevitable, Protean, Psychopomp)!"),
    ...D20PFSRD_1PP_ARCHETYPES
  ],

  // ── COMPLETE PAIZO CLASS OPTIONS (210+ DOMAINS, BLOODLINES, MYSTERIES, SCHOOLS, ETC.) ──
  classOptions: [
    // Cleric Domains (All 33 Core + APG/UM/UC)
    ...["Air", "Animal", "Artifice", "Chaos", "Charm", "Community", "Darkness", "Death", "Destruction", "Earth", "Evil", "Fire", "Glory", "Good", "Healing", "Knowledge", "Law", "Liberation", "Luck", "Madness", "Magic", "Nobility", "Plant", "Protection", "Repose", "Rune", "Scalykind", "Strength", "Sun", "Travel", "Trickery", "Void", "War", "Water", "Weather"].map(d =>
      opt("Cleric", "Domain", `${d} Domain`, `Grants ${d} Domain granted powers and bonus domain spells (Levels 1–9).`)
    ),
    // Sorcerer Bloodlines (All 30+ Core/APG/UM/UC/OA)
    ...["Aberrant", "Abyssal", "Accursed", "Aquatic", "Arcane", "Astral", "Boreal", "Celestial", "Daemon", "Deep Earth", "Destined", "Div", "Draconic", "Dreamspun", "Djinni", "Efreeti", "Elemental", "Fey", "Ghoul", "Harrow", "Imperious", "Infernal", "Maestro", "Marid", "Nanter/Naga", "Oni", "Orc", "Pestilence", "Phoenix", "Protean", "Psychic", "Rakshasa", "Scorpion", "Serpentine", "Shadow", "Shaitan", "Shapechanger", "Solar", "Starsoul", "Stormborn", "Undead", "Verdant"].map(b =>
      opt("Sorcerer", "Bloodline", `${b} Bloodline`, `Grants ${b} Bloodline Arcana, bonus spells, bonus feats, and bloodline powers (L1/L3/L9/L15/L20).`)
    ),
    // Oracle Mysteries (All 25+)
    ...["Ancestor", "Apocalypse", "Ascetic", "Battle", "Bones", "Dark Tapestry", "Flame", "Heavens", "Intrigue", "Juju", "Life", "Lore", "Lunar", "Metal", "Nature", "Occult", "Outer Rifts", "Shadow", "Solar", "Spellscar", "Stone", "Succor", "Time", "Waves", "Wind", "Winter", "Wood"].map(m =>
      opt("Oracle", "Mystery", `${m} Mystery`, `Grants ${m} Mystery class skills, bonus spells, and Revelations.`)
    ),
    // Oracle Curses
    ...["Blackened", "Clouded Vision", "Coveting", "Deaf", "Haunted", "Lame", "Legalistic", "Lich", "Plagued", "Powerless Prophecy", "Pranked", "Tongues", "Vampirism", "Wasting", "Wolfscarred Face"].map(c =>
      opt("Oracle", "Oracle's Curse", `${c} Curse`, `Signature Oracle Curse granting escalating supernatural perks at L1, L5, L10, and L15.`)
    ),
    // Wizard Arcane Schools & Focused Subschools
    ...["Abjuration", "Conjuration (Teleportation)", "Conjuration (Creation)", "Divination (Foresight)", "Divination (Scrying)", "Enchantment", "Evocation (Admixture)", "Illusion (Shadow)", "Illusion (Phantasm)", "Necromancy", "Transmutation (Enhancement)", "Universalist", "Air Elemental", "Earth Elemental", "Fire Elemental", "Water Elemental", "Metal Elemental", "Wood Elemental", "Void Elemental", "Aether Elemental"].map(s =>
      opt("Wizard", "Arcane School", `${s} School`, `Wizard specialization granting ${s} school powers and +1 specialist spell slot per spell level.`)
    ),
    // Witch Patrons
    ...["Agility", "Ancestors", "Animals", "Boundaries", "Deception", "Devotion", "Elements", "Enchantment", "Endurance", "Healing", "Insanity", "Light", "Moon", "Occult", "Plague", "Portents", "Shadow", "Spirits", "Stars", "Strength", "Time", "Transformation", "Trickery", "Vengeance", "Water", "Winter", "Wisdom"].map(p =>
      opt("Witch", "Patron", `${p} Patron`, `Grants thematic Patron bonus spells every even level (L2–L18).`)
    ),
    // Bloodrager Bloodlines
    ...["Aberrant", "Abyssal", "Arcane", "Celestial", "Destined", "Draconic", "Elemental", "Fey", "Infernal", "Kyton", "Naga", "Phoenix", "Protean", "Rakshasa", "Scorpion", "Shadow", "Shapechanger", "Undead", "Verdant"].map(b =>
      opt("Bloodrager", "Bloodline", `${b} Bloodline`, `Bloodrage powers, bonus feats, and bloodline spells (L1–L20).`)
    ),
    // Cavalier / Samurai Orders
    ...["Order of the Cockatrice", "Order of the Dragon", "Order of the Flame", "Order of the Lion", "Order of the Shield", "Order of the Star", "Order of the Sword", "Order of the Tome", "Order of the Beast", "Order of the Blue Rose", "Order of the Eastern Star", "Order of the Hammer", "Order of the Penitent", "Order of the Seal", "Order of the Warrior", "Order of the Ronin"].map(o =>
      opt("Cavalier", "Order", o, `Grants Order Edict, Challenge bonus, class skills, and Order abilities (L2/L8/L15).`)
    ),
    // Shaman Spirits
    ...["Ancestors", "Battle", "Bones", "Flame", "Frost", "Heavens", "Life", "Lore", "Mammoth", "Nature", "Slums", "Speaker", "Stone", "Tribe", "Waves", "Wind", "Wood"].map(s =>
      opt("Shaman", "Spirit", `${s} Spirit`, `Grants Spirit Magic spells, Spirit Hexes, and Greater/True Spirit abilities.`)
    ),
    // Kineticist Elements
    ...["Aether (Telekinetic)", "Air (Electric/Wind)", "Earth (Geokinetic)", "Fire (Pyrokinetic)", "Void (Gravity/Negative)", "Water (Hydro/Cryokinetic)", "Wood (Phytokinetic)"].map(e =>
      opt("Kineticist", "Element", `${e} Element`, `Primary elemental focus granting Simple Blast, Elemental Defense, and Wild Talents.`)
    ),
    // Psychic Disciplines
    ...["Abomination", "Dream", "Faith", "Lore", "Pain", "Psychedelia", "Rapport", "Rebirth", "Self-Perfection", "Sorrow", "Tranquility", "Warp"].map(d =>
      opt("Psychic", "Psychic Discipline", `${d} Discipline`, `Grants Discipline Spells, Phrenic Pool ability mod, and Discipline Powers (L1/L5/L13).`)
    ),
    // Ranger Combat Styles
    ...["Archery", "Two-Weapon Combat", "Two-Handed Weapon", "Natural Weapon", "Weapon and Shield", "Crossbow", "Mounted Combat", "Menacing", "Faithful", "Thrown Weapon", "Underhanded"].map(s =>
      opt("Ranger", "Combat Style", `${s} Style`, `Bypass prerequisites to select bonus ${s} Combat Style feats at L2, L6, L10, L14, and L18.`)
    ),
    // Iconic Discoveries / Rage Powers / Rogue Talents / Magus Arcana / Hexes
    ...["Infusion", "Feral Mutagen", "Wings", "Precise Bombs", "Frost Bomb", "Force Bomb", "Fast Bombs", "Preserve Organs", "Tumor Familiar", "Cursed Bomb"].map(d =>
      opt("Alchemist", "Discovery", d, `Iconic Alchemist Discovery expanding bombs, mutagen, or extracts.`)
    ),
    ...["Lesser Beast Totem", "Beast Totem (Pounce)", "Superstition", "Witch Hunter", "Spell Sunder", "Come and Get Me", "Reckless Abandon", "Lesser Spirit Totem", "Guarded Life", "Scent"].map(r =>
      opt("Barbarian", "Rage Power", r, `Iconic Barbarian Rage Power active during Rage.`)
    ),
    ...["Slumber Hex", "Evil Eye Hex", "Cackle Hex", "Misfortune Hex", "Fortune Hex", "Flight Hex", "Healing Hex", "Protective Luck", "Ice Tomb", "Agony"].map(h =>
      opt("Witch", "Hex", h, `Signature Witch Hex usable at will (or 1/target/day).`)
    ),
    ...["Arcane Accuracy", "Spell Blending", "Empowered Magic", "Maximized Magic", "Hasted Assault", "Dimension Strike", "Bane Blade", "Familiar", "Wand Wielder", "Flamboyant Arcana"].map(a =>
      opt("Magus", "Magus Arcana", a, `Signature Magus Arcana enhancing Arcane Pool, Spell Combat, or Spellstrike.`)
    )
  ],
  feats: [
    { id: "pf_dervish_dance", packId: "paizo-archetypes", name: "Dervish Dance", category: "combat", prereqs: "Dex 13, Weapon Finesse, Perform (dance) 2", summary: "Use DEX instead of STR for attack and damage rolls with a one-handed scimitar!" },
    { id: "pf_slashing_grace", packId: "paizo-archetypes", name: "Slashing Grace", category: "combat", prereqs: "Dex 13, Weapon Finesse, Weapon Focus (one-handed slashing)", summary: "Use DEX instead of STR for damage rolls with your chosen light or one-handed slashing weapon." },
    { id: "pf_fencing_grace", packId: "paizo-archetypes", name: "Fencing Grace", category: "combat", prereqs: "Dex 13, Weapon Finesse, Weapon Focus (rapier)", summary: "Use DEX instead of STR for damage rolls with a rapier." },
    { id: "pf_piranha_strike", packId: "paizo-archetypes", name: "Piranha Strike", category: "combat", prereqs: "Weapon Finesse, BAB +1", summary: "Light-weapon equivalent of Power Attack: trade -1 atk for +2 damage (-10/+20 in D200)." },
    { id: "pf_advanced_weapon_training", packId: "paizo-archetypes", name: "Advanced Weapon Training", category: "combat", prereqs: "Fighter 5, Weapon Training", summary: "Unlock Warrior Spirit (enchant weapon on the fly!), Armed Bravery, Focused Weapon, or Versatile Training!" },
    { id: "pf_advanced_armor_training", packId: "paizo-archetypes", name: "Advanced Armor Training", category: "combat", prereqs: "Fighter 3, Armor Training", summary: "Unlock Armored Juggernaut (DR/—!), Steel Headbutt, or Armor Specialization!" },
    { id: "pf_boon_companion", packId: "paizo-archetypes", name: "Boon Companion", category: "general", prereqs: "Animal Companion or Familiar", summary: "+4 effective Druid/Master level for your Animal Companion or Familiar (up to your character level)." },
    { id: "pf_extra_arcanist_exploit", packId: "paizo-archetypes", name: "Extra Arcanist Exploit", category: "general", prereqs: "Arcanist Exploit class feature", summary: "Gain one additional Arcanist Exploit." },
    { id: "pf_extra_hex", packId: "paizo-archetypes", name: "Extra Hex", category: "general", prereqs: "Hex class feature", summary: "Gain one additional Witch or Shaman Hex." },
    { id: "pf_extra_revelation", packId: "paizo-archetypes", name: "Extra Revelation", category: "general", prereqs: "Revelation class feature", summary: "Gain one additional Oracle Revelation." },
    { id: "pf_extra_discovery", packId: "paizo-archetypes", name: "Extra Discovery", category: "general", prereqs: "Discovery class feature", summary: "Gain one additional Alchemist Discovery." },
    { id: "pf_extra_rage_power", packId: "paizo-archetypes", name: "Extra Rage Power", category: "general", prereqs: "Rage Power class feature", summary: "Gain one additional Barbarian Rage Power." },
    { id: "pf_extra_magus_arcana", packId: "paizo-archetypes", name: "Extra Arcana", category: "general", prereqs: "Magus Arcana class feature", summary: "Gain one additional Magus Arcana." },
    { id: "pf_extra_evolution", packId: "paizo-archetypes", name: "Extra Evolution", category: "general", prereqs: "Eidolon class feature", summary: "Your Eidolon gains +1 Evolution Point." },
    { id: "pf_divine_protection", packId: "paizo-archetypes", name: "Steadfast Personality", category: "general", prereqs: "Cha 13", summary: "Add CHA modifier instead of WIS modifier to Will saves against mind-affecting effects." },
    { id: "pf_outflank", packId: "paizo-archetypes", name: "Outflank", category: "teamwork", prereqs: "BAB +4", summary: "+4 flanking bonus (+40 in D200) and crits provoke Attacks of Opportunity for flanking allies!" },
    { id: "pf_paired_opportunists", packId: "paizo-archetypes", name: "Paired Opportunists", category: "teamwork", prereqs: "None", summary: "When an adjacent ally takes an AoO, you also get an AoO at +4 (+40 in D200)!" },
    { id: "pf_sacred_summons", packId: "paizo-archetypes", name: "Sacred Summons", category: "general", prereqs: "Aura class feature, Summon Monster", summary: "Cast Summon Monster as a Standard Action for creatures matching your deity's alignment subtype!" },
    { id: "pf_superior_summoning", packId: "paizo-archetypes", name: "Superior Summoning", category: "general", prereqs: "Augment Summoning, CL 3", summary: "Whenever you summon 2+ creatures, summon 1 extra creature!" },
    { id: "pf_dragon_style", packId: "paizo-archetypes", name: "Dragon Style", category: "combat", prereqs: "Str 15, Improved Unarmed Strike, Acrobatics 3", summary: "Charge through difficult terrain/allies and add 1.5× STR to your first unarmed strike!" },
    { id: "pf_pummeling_style", packId: "paizo-archetypes", name: "Pummeling Style", category: "combat", prereqs: "Improved Unarmed Strike, BAB +6", summary: "Pool all unarmed strikes into one combined total before applying DR!" },
    { id: "pf_pummeling_charge", packId: "paizo-archetypes", name: "Pummeling Charge", category: "combat", prereqs: "Pummeling Style, Monk 8 or BAB +12", summary: "Full-attack Flurry of Blows at the end of a Charge (Monk Pounce)!" },
    { id: "pf_jabbing_style", packId: "paizo-archetypes", name: "Jabbing Style", category: "combat", prereqs: "Improved Unarmed Strike, BAB +6", summary: "Deal +1d6 (up to +4d6 with Jabbing Master!) bonus damage on consecutive unarmed hits!" },
    { id: "pf_divine_fighting_technique", packId: "paizo-archetypes", name: "Divine Fighting Technique", category: "combat", prereqs: "Same alignment as chosen deity", summary: "Unlock iconic deity styles (Desna's Shooting Star = CHA to atk/dmg with Starknives; Gorum's Swordsmanship = Vital Strike on Charge!)." },
    { id: "pf_healers_hands", packId: "paizo-archetypes", name: "Healer's Hands", category: "general", prereqs: "Heal 1, Knowledge (planes) 1", summary: "Treat Deadly Wounds as a Full-Round Action without a kit, adding Knowledge (planes) ranks to healing!" },
    { id: "pf_signature_skill", packId: "paizo-archetypes", name: "Signature Skill", category: "general", prereqs: "5 ranks in chosen skill", summary: "Unlock Unchained Skill Unlocks (e.g., Heal for massive non-magical restoration, Intimidate for panicked fear!)." },
    { id: "pf_planar_wild_shape", packId: "paizo-archetypes", name: "Planar Wild Shape", category: "general", prereqs: "Wild Shape, Knowledge (planes) 5", summary: "Add Celestial or Fiendish template (DR, SR, Energy Res, Smite!) to your Wild Shape forms!" },
    { id: "pf_mutated_shape", packId: "paizo-archetypes", name: "Mutated Shape", category: "general", prereqs: "Wis 19, Wild Shape, BAB +6", summary: "Grow an extra primary natural attack (e.g. slam, claw, or gore) whenever using Wild Shape!" }
  ],
  spellsAndPowers: [
    { id: "sp_snowball", packId: "paizo-archetypes", name: "Snowball", level: 1, system: "spells", classes: ["Wizard", "Sorcerer", "Magus", "Witch", "Bloodrager", "Druid", "Summoner"], school: "Conjuration", summary: "Ranged touch (no SR!) dealing 1d6/CL cold damage (max 5d6) + Fort vs Staggered." },
    { id: "sp_frostbite", packId: "paizo-archetypes", name: "Frostbite", level: 1, system: "spells", classes: ["Magus", "Druid", "Witch", "Bloodrager", "Shaman"], school: "Transmutation", summary: "1 touch/CL dealing 1d6+CL nonlethal cold + Fatigued (staple Magus Spellstrike spell!)." },
    { id: "sp_mirror_strike", packId: "paizo-archetypes", name: "Mirror Strike", level: 1, system: "spells", classes: ["Wizard", "Sorcerer", "Magus", "Bloodrager"], school: "Illusion", summary: "Split a single melee attack to strike two adjacent enemies simultaneously." },
    { id: "sp_bladed_dash", packId: "paizo-archetypes", name: "Bladed Dash", level: 2, system: "spells", classes: ["Bard", "Magus", "Skald"], school: "Transmutation", summary: "Dash 30 ft in a straight line without provoking AoOs and make a free melee attack at +INT/CHA!" },
    { id: "sp_monstrous_physique", packId: "paizo-archetypes", name: "Monstrous Physique I", level: 3, system: "spells", classes: ["Wizard", "Sorcerer", "Magus", "Alchemist", "Bloodrager"], school: "Transmutation", summary: "Polymorph into Small/Medium monstrous humanoid (Gargoyle, Deathsnatcher, Popobala) while keeping gear!" },
    { id: "sp_dazing_fireball", packId: "paizo-archetypes", name: "Battering Blast", level: 3, system: "spells", classes: ["Wizard", "Sorcerer", "Arcanist"], school: "Evocation", summary: "Hurl spheres of force (1d6/2 CL per sphere, 1 sphere per 5 CL!) with free Bull Rush!" },
    { id: "sp_greater_bladed_dash", packId: "paizo-archetypes", name: "Greater Bladed Dash", level: 5, system: "spells", classes: ["Bard", "Magus", "Skald"], school: "Transmutation", summary: "Dash 30 ft and make a free melee attack against EVERY foe you pass along the line!" },
    { id: "sp_blood_crow_strike", packId: "paizo-archetypes", name: "Blood Crow Strike", level: 4, system: "spells", classes: ["Cleric", "Oracle", "Monk"], school: "Evocation", summary: "Unleash your full unarmed flurry at Medium range as fiery/negative energy crows!" }
  ]
};
