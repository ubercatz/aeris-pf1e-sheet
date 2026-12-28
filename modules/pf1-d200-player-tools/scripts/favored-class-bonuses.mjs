/**
 * @file scripts/favored-class-bonuses.mjs
 * Comprehensive Pathfinder 1e Racial Alternate Favored Class Bonus Registry (d20pfsrd / Core / ARG / ACG / OA).
 * Supports Core, Featured, and Uncommon races across Core, Base, Hybrid, and Occult classes,
 * including Half-Elf (Human/Elf) and Half-Orc (Human/Orc) heritage inheritance.
 */

export const FAVORED_CLASS_BONUSES = {
  human: {
    alchemist: "Add +1/2 to the number of bombs per day the alchemist can create.",
    arcanist: "Add one spell from the arcanist spell list to the arcanist's spellbook (at least 1 level below max).",
    barbarian: "Add +1/3 to the bonus from the superstition rage power (or +1/2 to trap sense bonus).",
    bard: "Add one spell known from the bard spell list (at least 1 level below the highest spell level you can cast).",
    bloodrager: "Add +1 to the bloodrager's total number of bloodrage rounds per day (or +1/4 to bloodline power uses).",
    brawler: "Add +1 to the brawler's CMD when resisting a grapple or trip attempt.",
    cavalier: "Add +1/4 to the cavalier's banner bonus.",
    cleric: "Add +1/3 to the amount of damage dealt or healed when using channel energy (or +1 on caster level checks to overcome spell resistance of outsiders).",
    druid: "Add +1/2 to the druid's wild empathy checks (or add +1 skill rank to the druid's animal companion).",
    fighter: "Add +1 to the fighter's CMD when resisting two combat maneuvers of the character's choice.",
    gunslinger: "Add +1/4 point to the gunslinger's grit pool.",
    hunter: "Add +1 skill rank or +1 hit point to the hunter's animal companion.",
    inquisitor: "Add one spell known from the inquisitor spell list (at least 1 level below max).",
    investigator: "Add one extract formula from the investigator's list to the formula book (at least 1 level below max).",
    kineticist: "Gain +1/6 of an extra wild talent (utility or infusion).",
    magus: "Add +1/4 point to the magus's arcane pool.",
    medium: "Gain +1/6 of a bonus combat or teamwork feat (or +1/3 to spirit bonus on one skill).",
    mesmerist: "Add +1/3 to the mesmerist's hypnotic stare penalty on one saving throw or skill.",
    monk: "Add +1/4 point to the monk's ki pool (or +1 to CMD vs two chosen combat maneuvers).",
    occultist: "Add +1/2 point to the occultist's mental focus pool.",
    oracle: "Add one spell known from the oracle spell list (at least 1 level below the highest spell level you can cast).",
    paladin: "Add +1 to the paladin's energy resistance to one kind of energy (max +10).",
    psychic: "Add one spell known from the psychic spell list (at least 1 level below max).",
    ranger: "Add +1 hit point or +1 skill rank to the ranger's animal companion.",
    rogue: "Gain +1/6 of a new rogue talent.",
    shaman: "Add one spell from the cleric spell list (not on shaman list, at least 1 level below max) to spells known.",
    skald: "Add one spell known from the skald spell list (at least 1 level below max).",
    slayer: "Gain +1/6 of a new slayer talent.",
    sorcerer: "Add one spell known from the sorcerer spell list (at least 1 level below the highest spell level you can cast).",
    spiritualist: "Add +1 hit point or +1 skill rank to the spiritualist's phantom.",
    summoner: "Add +1 hit point or +1 skill rank to the summoner's eidolon.",
    swashbuckler: "Add +1/4 point to the swashbuckler's panache pool.",
    vigilante: "Gain +1/6 of a new social talent.",
    warpriest: "Gain +1/6 of a new bonus combat feat.",
    witch: "Add one spell from the witch spell list to the witch's familiar (at least 1 level below max).",
    wizard: "Add one spell from the wizard spell list to the wizard's spellbook (at least 1 level below max)."
  },

  dwarf: {
    alchemist: "Add +1/2 to the number of bombs per day the alchemist can create.",
    arcanist: "Add +1/4 to effective arcanist level for determining the effects of one arcanist exploit.",
    barbarian: "Add +1 to the barbarian's total number of rage rounds per day.",
    bard: "Reduce arcane spell failure chance for casting bard spells in medium armor by +1%.",
    bloodrager: "Add +1 to the bloodrager's total number of bloodrage rounds per day.",
    brawler: "Add +1/2 to damage rolls made to bypass object hardness with unarmed strikes.",
    cavalier: "Add +1/2 to the cavalier's bonus to damage against targets of their challenge.",
    cleric: "Add +1/2 to damage dealt or healed by channel energy (or +1/3 to weapon damage vs giants/goblins/orcs).",
    druid: "Add +1/3 to the druid's natural armor bonus when using wild shape.",
    fighter: "Add +1 to the fighter's CMD when resisting a bull rush or trip attempt.",
    gunslinger: "Reduce the misfire chance for one type of firearm by 1/4 (minimum 0).",
    hunter: "Add +1/2 to wild empathy checks (or +1/2 to animal companion natural armor in underground terrain).",
    inquisitor: "Add +1/2 to the inquisitor's level for determining the effects of one domain power.",
    investigator: "Add +1/2 to Perception checks made to notice unusual stonework and traps.",
    kineticist: "Add +1/3 to damage dealt by earth blasts while elemental overflow is active.",
    magus: "Add +1/4 point to the magus's arcane pool.",
    medium: "Add +1/3 to the medium's spirit bonus on Fortitude saves.",
    mesmerist: "Add +1/2 to the number of daily uses of mesmerizing stare tricks.",
    monk: "Add +1 to the monk's CMD when resisting a grapple or trip attempt (or +1/4 point to ki pool).",
    occultist: "Add +1/2 point to the occultist's mental focus pool when invested in abjuration or transmutation.",
    oracle: "Add +1/2 to the oracle's level for determining the effects of one revelation.",
    paladin: "Add +1/2 to the amount of hit points healed when using lay on hands on yourself.",
    psychic: "Add +1/3 to concentration checks made due to taking damage while casting psychic spells.",
    ranger: "Add +1/2 to the ranger's favored enemy bonus against giants, goblinoids, or orcs.",
    rogue: "Add +1/2 bonus on Disable Device checks regarding stone traps and +1/2 to trap sense.",
    shaman: "Add +1/4 to the natural armor bonus of the shaman's spirit animal.",
    skald: "Reduce arcane spell failure chance when casting skald spells in heavy armor by +1%.",
    slayer: "Add +1/2 to Knowledge (dungeoneering) and Survival checks made underground.",
    sorcerer: "Add +1/2 point of acid damage to spells that deal acid or earth damage.",
    spiritualist: "Add +1 to the phantom's CMD when resisting bull rush or trip.",
    summoner: "Add +1/4 to the eidolon's natural armor bonus.",
    swashbuckler: "Add +1/4 to precise strike damage with dwarven weapons or axes/hammers.",
    warpriest: "Add +1/2 to the number of daily uses of blessings (or +1/2 to fervor healing on self).",
    witch: "Add +1/4 to the natural armor bonus of the witch's familiar.",
    wizard: "Select one item creation feat known; add +200 GP/day (+10% crafting speed in D200) when crafting items of that type."
  },

  elf: {
    alchemist: "Add +1/2 to the alchemist's Craft (alchemy) checks and +1/3 to bomb splash damage.",
    arcanist: "Add +1/6 point to the arcanist's arcane reservoir maximum and daily refill.",
    barbarian: "Add +1 foot to the barbarian's base speed (in 5-foot increments).",
    bard: "Add +1 to the bard's total number of bardic performance rounds per day.",
    bloodrager: "Add +1 foot to the bloodrager's base speed (in 5-foot increments).",
    brawler: "Add +1/4 to the brawler's AC bonus when unarmored.",
    cavalier: "Add +1 foot to the base speed of the cavalier's mount (in 5-foot increments).",
    cleric: "Add +1/3 to the number of times per day the cleric can use a domain power.",
    druid: "Add +1/3 to the druid's natural armor bonus when using wild shape (or +1/2 to wild empathy).",
    fighter: "Add +1 to the fighter's CMD when resisting a disarm or sunder attempt.",
    gunslinger: "Add +1/3 to the critical confirmation roll bonus with firearms.",
    hunter: "Add +1 foot to the base speed of the hunter's animal companion (in 5-foot increments).",
    inquisitor: "Add +1/2 to the inquisitor's Spellcraft checks to identify magic items and spells.",
    investigator: "Add +1/4 to the investigator's inspiration pool.",
    kineticist: "Add +1/3 to damage dealt by kinetic blasts while elemental overflow is active.",
    magus: "Add +1/6 of a new magus arcana.",
    medium: "Add +1/2 to Knowledge checks made with occult skill unlocks.",
    mesmerist: "Add +1/3 to the mesmerist's caster level for enchantment spells.",
    monk: "Add +1 foot to the monk's base speed (in 5-foot increments).",
    occultist: "Add +1/2 point to the occultist's mental focus pool.",
    oracle: "Add +1/6 to the oracle's level for determining the effects of one revelation.",
    paladin: "Add +1/2 foot to the paladin's base speed when wearing light or no armor (in 5-foot increments).",
    psychic: "Add +1/3 to the psychic's phrenic pool.",
    ranger: "Add +1/2 to the ranger's favored terrain bonus in forests.",
    rogue: "Add +1/2 to the number of times per day the rogue can use a rogue talent with daily uses (or +1/2 to Perception).",
    shaman: "Add +5 feet to the range of one chosen shaman hex (in 5-foot increments).",
    skald: "Add +1 to the skald's total number of raging song rounds per day.",
    slayer: "Add +1/2 to Perception checks to spot hidden creatures or traps.",
    sorcerer: "Add +1/2 to the number of uses per day of a 1st-level bloodline power.",
    spiritualist: "Add +1 foot to the phantom's base speed (in 5-foot increments).",
    summoner: "Reduce the casting time of the summoner's summon monster ability by 1 round every 4 levels (min 1 standard action).",
    swashbuckler: "Add +1/4 point to the swashbuckler's panache pool.",
    warpriest: "Add +1/2 to the warpriest's Spellcraft checks and concentration checks.",
    witch: "Add one spell from the witch spell list to the witch's familiar (at least 1 level below max).",
    wizard: "Select one arcane school power with daily uses; add +1/2 to the number of uses per day."
  },

  gnome: {
    alchemist: "Add +1/2 to the number of bombs per day the alchemist can create.",
    arcanist: "Add +1/4 to effective level when determining the effects of one arcanist exploit.",
    barbarian: "Add +1 to the barbarian's total number of rage rounds per day.",
    bard: "Add +1 to the bard's total number of bardic performance rounds per day.",
    bloodrager: "Add +1 to the bloodrager's total number of bloodrage rounds per day.",
    brawler: "Add +1 to the brawler's CMD when resisting a bull rush or overrun attempt.",
    cavalier: "Add +1/2 hit point to the cavalier's mount.",
    cleric: "Add +1/2 to the cleric's caster level checks to overcome spell resistance with illusion or enchantment spells.",
    druid: "Add +1/2 to the druid's wild empathy checks with burrowing mammals and animals.",
    fighter: "Add +1 to the fighter's CMD when resisting a bull rush or grapple attempt.",
    gunslinger: "Add +1/2 to Craft (alchemy) checks to make black powder and alchemical cartridges.",
    hunter: "Add +1/2 to the hunter's animal companion's saving throws against illusions and enchantments.",
    inquisitor: "Add +1/2 to the inquisitor's monster lore checks.",
    investigator: "Add +1/4 to the investigator's inspiration pool when used on Knowledge or Craft checks.",
    kineticist: "Add +1/4 to the gnome kineticist's defensive wild talent bonus.",
    magus: "Add +1/4 point to the magus's arcane pool.",
    mesmerist: "Add +1/2 to the number of daily uses of mesmerist tricks.",
    monk: "Add +1/2 to Escape Artist checks and +1 to CMD vs grapple.",
    occultist: "Add +1/2 point to the occultist's mental focus pool for illusion implements.",
    oracle: "Add +1/2 to the oracle's level for determining the effects of the oracle's curse.",
    paladin: "Add +1/2 hit point to the paladin's lay on hands healing against allies.",
    psychic: "Add +1/3 to the psychic's phrenic pool.",
    ranger: "Add +1/2 to the ranger's favored enemy bonus against reptiles or goblinoids.",
    rogue: "Add +1/2 to Use Magic Device checks and +1/2 to Disable Device checks.",
    shaman: "Add +1/4 to the shaman's spirit animal's natural armor bonus.",
    skald: "Add +1 to the skald's total number of raging song rounds per day.",
    slayer: "Add +1/2 to Bluff checks to feint and Stealth checks.",
    sorcerer: "Add +1/2 to the number of uses per day of a 1st-level bloodline power (or +1/4 to illusion spell DCs).",
    summoner: "Add +1 hit point to the summoner's eidolon.",
    swashbuckler: "Add +1/4 to the swashbuckler's dodge bonus from nimble.",
    warpriest: "Add +1/2 to the warpriest's sacred weapon damage against reptilian or goblinoid foes.",
    witch: "Add one spell from the witch spell list to the witch's familiar (at least 1 level below max).",
    wizard: "Add +1/2 to the number of uses per day of an arcane school power (or +1/3 to illusion spell duration)."
  },

  "half-elf": {
    _inherits: ["human", "elf"],
    alchemist: "Add +1/2 to the alchemist's Craft (alchemy) checks and bomb damage vs one creature type.",
    arcanist: "Extend the duration of enchantment spells cast by the arcanist by +1 round every 4 levels.",
    barbarian: "Add +1 to the barbarian's total number of rage rounds per day.",
    bard: "Add +1 to the bard's total number of bardic performance rounds per day.",
    bloodrager: "Add +1/4 to the saving throw bonus granted by blood sanctuary.",
    brawler: "Add +1 to the brawler's CMD when resisting a disarm or grapple.",
    cleric: "Add +1/3 to the amount of damage dealt or healed by channel energy.",
    druid: "Add +1/3 to the druid's natural armor bonus in wild shape.",
    fighter: "Add +1 to the fighter's CMD when resisting a disarm or overrun.",
    inquisitor: "Add +1/2 to Intimidate and Sense Motive checks.",
    magus: "Add +1/4 point to the magus's arcane pool.",
    monk: "Add +1/4 point to the monk's ki pool.",
    oracle: "Add +1/6 to the oracle's level for determining the effects of one revelation.",
    paladin: "Add +5 feet to the radius of one paladin aura (in 5-foot increments).",
    ranger: "Add +1/2 to the ranger's wild empathy and Survival tracking checks.",
    rogue: "Add +1/2 bonus on Bluff checks to feint and Diplomacy checks to gather information.",
    sorcerer: "Add +1/2 to the number of uses per day of a bloodline power (or use Human FCO for +1 spell known).",
    summoner: "Add +1/4 point to the eidolon's evolution pool!",
    witch: "Add one spell from the witch spell list to the witch's familiar (at least 1 level below max).",
    wizard: "Add +1/2 to the number of daily uses of an arcane school power."
  },

  "half-orc": {
    _inherits: ["human", "orc"],
    alchemist: "Add +1/2 to the alchemist's bomb damage.",
    arcanist: "Add +1/2 to concentration checks made to cast arcanist spells defensively.",
    barbarian: "Add +1 to the barbarian's total number of rage rounds per day.",
    bard: "Add +1 to the bard's total number of bardic performance rounds per day.",
    bloodrager: "Add +1 to the bloodrager's total number of bloodrage rounds per day.",
    brawler: "Add +1/2 to unarmed strike damage against objects or +1 to CMD vs grapple.",
    cavalier: "Add +1/2 to the cavalier's mount's hit points.",
    cleric: "Add +1/3 to the amount of damage dealt or healed by channel energy (or +1/2 to fire spell damage).",
    druid: "Add +1 hit point to the druid's animal companion.",
    fighter: "Add +1 to the fighter's CMD when resisting a bull rush or overrun (or +2 to stabilize when dying).",
    gunslinger: "Add +1/3 to critical confirmation rolls with firearms.",
    hunter: "Add +1 hit point to the hunter's animal companion.",
    inquisitor: "Add +1/2 to Intimidate checks and Knowledge checks to identify creatures.",
    kineticist: "Add +1/3 to damage dealt by kinetic blasts while elemental overflow is active.",
    magus: "Add +1/2 point of fire damage to spells that deal fire damage.",
    monk: "Add +1/2 to the monk's Intimidate checks and +1/4 to ki pool.",
    oracle: "Add +1/2 to the oracle's level for determining the effects of one revelation.",
    paladin: "Add +1/2 to the amount of hit points healed when using lay on hands on yourself.",
    ranger: "Add +1 hit point to the ranger's animal companion.",
    rogue: "Add +1/3 to the rogue's critical confirmation rolls made while using sneak attack.",
    shaman: "Add +1/2 to fire damage dealt by shaman spells and hexes.",
    skald: "Add +1 to the skald's total number of raging song rounds per day.",
    slayer: "Add +1/2 to Intimidate checks and +1/3 to studied target damage.",
    sorcerer: "Add +1/2 point of fire damage to spells that deal fire damage.",
    summoner: "Add +1 hit point to the summoner's eidolon.",
    warpriest: "Add +1/3 to the warpriest's sacred weapon damage bonus.",
    witch: "Add +1 hit point to the witch's familiar.",
    wizard: "Add +1/2 to concentration checks made to cast wizard spells."
  },

  halfling: {
    alchemist: "Add +1/2 to the alchemist's bomb damage when thrown at targets larger than the halfling.",
    arcanist: "Add +1/4 to the arcanist's AC against attacks of opportunity provoked by casting.",
    barbarian: "Add +1/2 to the barbarian's trap sense bonus (or +1 to rage rounds per day).",
    bard: "Add +1/2 to the bard's bardic knowledge checks (or +1 round of bardic performance).",
    bloodrager: "Add +1/4 to the bloodrager's dodge bonus to AC during bloodrage.",
    brawler: "Add +1/2 to Acrobatics checks to move through threatened squares.",
    cavalier: "Add +1/2 to the cavalier's Ride checks and mount's Reflex saves.",
    cleric: "Add +1/2 to the cleric's saving throws against fear and +1/3 to channel energy healing.",
    druid: "Add +1/2 to the druid's wild empathy checks and +1/3 to animal companion's Reflex saves.",
    fighter: "Add +1 to the fighter's CMD when resisting a grapple or trip attempt.",
    gunslinger: "Add +1/4 point to the gunslinger's grit pool.",
    hunter: "Add +1/2 to Stealth checks for both the hunter and their animal companion.",
    inquisitor: "Add +1/2 to Stealth and Perception checks.",
    investigator: "Add +1/4 to the investigator's inspiration pool.",
    magus: "Add +1/4 point to the magus's arcane pool.",
    monk: "Add +1/2 to Acrobatics checks and +1/4 to ki pool.",
    oracle: "Add +1/2 to the oracle's level for determining the effects of the oracle's curse.",
    paladin: "Add +1/4 to the bonus granted by the paladin's aura of courage and divine grace vs fear.",
    ranger: "Add +1/2 to Stealth checks in favored terrain and +1/2 to sling/thrown weapon range.",
    rogue: "Add +1/2 bonus on Bluff checks to feint and Stealth checks (or +1/2 to sling sneak attack damage).",
    shaman: "Add +1/2 to the shaman's saving throws against curses and hexes.",
    skald: "Add +1 to the skald's total number of raging song rounds per day.",
    slayer: "Add +1/2 to Bluff and Stealth checks against studied targets.",
    sorcerer: "Add +1/2 to the number of daily uses of a 1st-level bloodline power.",
    summoner: "Add +1/4 to the eidolon's Reflex saves.",
    swashbuckler: "Add +1/4 to the swashbuckler's dodge bonus from nimble.",
    warpriest: "Add +1/2 to the warpriest's fervor healing on allies.",
    witch: "Add +1/2 to the witch's familiar's Stealth and Perception checks.",
    wizard: "Add +1/2 to the wizard's Spellcraft checks and +1/4 to illusion/enchantment save DCs."
  },

  aasimar: {
    bard: "Choose one bardic performance; treat the bard as +1/2 level higher when determining its effects.",
    cleric: "Add +1/3 to the amount of damage healed or dealt by channel energy (or +1/2 to damage when using positive energy against undead).",
    inquisitor: "Add +1/2 on Knowledge checks to identify creatures and on Intimidate checks.",
    oracle: "Add +1/2 to the oracle's level for determining the effects of one revelation.",
    paladin: "Add +1/6 to the bonus on saving throws provided by the paladin's aura of courage / resolve (or +1/2 to lay on hands vs evil).",
    sorcerer: "Add +1/4 to the caster level of spells with the good descriptor (or +1/2 to celestial bloodline power uses).",
    summoner: "Add +1/4 to the eidolon's damage reduction (DR/evil).",
    warpriest: "Add +1/2 to the warpriest's fervor healing.",
    wizard: "Add +1/4 to the caster level of spells with the light or good descriptor."
  },

  tiefling: {
    alchemist: "Add +1/2 to the alchemist's bomb damage.",
    cleric: "Add +1/2 to damage dealt when channeling negative energy (or +1/3 to fiendish summon duration).",
    inquisitor: "Add +1/2 to Intimidate and Bluff checks.",
    magus: "Add +1/4 point to the magus's arcane pool.",
    paladin: "Add +1 to the amount of damage the paladin heals with lay on hands, but ONLY when using it on themselves!",
    rogue: "Add +1/2 to Bluff checks to feint and Stealth checks in dim light/darkness.",
    sorcerer: "Add +1/4 to the caster level of spells with the evil or darkness descriptor.",
    summoner: "Add +1 hit point to the summoner's eidolon.",
    witch: "Add +1/4 to the natural armor bonus of the witch's familiar.",
    wizard: "Add +1/4 to the caster level of conjuration (summoning) spells."
  },

  catfolk: {
    bard: "Add +1/2 to Bluff and Diplomacy checks.",
    monk: "Add +1/2 to Acrobatics checks to jump and +1/4 to ki pool.",
    ranger: "Add +1/2 to the ranger's favored enemy bonus against one type of creature.",
    rogue: "Add +1/2 to the rogue's claw sneak attack damage (or +1/2 to trap sense).",
    swashbuckler: "Add +1/4 point to the swashbuckler's panache pool."
  },

  dhampir: {
    cleric: "Add +1/2 to negative energy channel damage.",
    inquisitor: "Add +1/2 to Knowledge checks to identify undead and +1/2 to Intimidate.",
    necromancer: "Add +1/4 to caster level of necromancy spells.",
    rogue: "Add +1/2 to Bluff and Stealth checks.",
    sorcerer: "Add +1/4 to caster level of necromancy spells.",
    wizard: "Add +1/4 to caster level of necromancy spells."
  },

  drow: {
    cleric: "Add +1/3 to the number of daily uses of a domain power.",
    fighter: "Add +1/2 to damage rolls made with rapiers, hand crossbows, or short swords against flat-footed foes.",
    magus: "Add +1/4 point to the magus's arcane pool.",
    rogue: "Add +1/2 to Stealth and Perception checks in dim light or darkness.",
    sorcerer: "Add +1/4 to the caster level of spells with the darkness or shadow descriptor.",
    wizard: "Add +1/4 to the caster level of spells with the darkness or enchantment descriptor."
  },

  fetchling: {
    bard: "Add +1 to the bard's total number of bardic performance rounds per day.",
    rogue: "Add +1/2 to Stealth and Sleight of Hand checks in dim light or darkness.",
    sorcerer: "Add +1/4 to the caster level of shadow or illusion spells.",
    summoner: "Add +1/4 to the eidolon's concealment / shadow stealth checks.",
    wizard: "Add +1/4 to the caster level of illusion (shadow) spells."
  },

  goblin: {
    alchemist: "Add +1 to the alchemist's fire bomb damage (or +1/2 to Craft (alchemy) checks to make fire items).",
    cavalier: "Add +1/2 hit point to the goblin's mount.",
    oracle: "Add +1/2 to the oracle's level for determining the effects of one revelation.",
    ranger: "Add +1/2 to Ride and Stealth checks.",
    rogue: "Add +1/2 bonus on Stealth checks and +1/2 to Disable Device checks.",
    sorcerer: "Add +1/2 point of fire damage to spells that deal fire damage."
  },

  hobgoblin: {
    alchemist: "Add +1/2 to the alchemist's bomb damage.",
    cavalier: "Add +1/2 to Intimidate and Ride checks.",
    fighter: "Add +1/2 to Intimidate checks and +1 to CMD vs disarm.",
    gunslinger: "Add +1/4 point to the gunslinger's grit pool.",
    monk: "Add +1/4 point to the monk's ki pool.",
    ranger: "Add +1/2 to Stealth and Survival checks."
  },

  ifrit: {
    bard: "Add +1 to the bard's total number of bardic performance rounds per day.",
    oracle: "Add +1/2 to the oracle's level for determining the effects of one flame revelation.",
    paladin: "Add +1/2 point of fire damage to smite evil attacks.",
    rogue: "Add +1/2 bonus on Acrobatics checks and +1/2 to Initiative checks.",
    sorcerer: "Add +1/2 point of fire damage to spells that deal fire damage.",
    wizard: "Add +1/4 to the caster level of spells with the fire descriptor."
  },

  kobold: {
    alchemist: "Add +1/2 to Craft (trapmaking) and +1/2 to bomb damage.",
    bard: "Add +1/2 to Perform and Bluff checks.",
    fighter: "Add +1/2 to damage rolls against foes denied their Dexterity bonus to AC.",
    oracle: "Add +1/2 to the oracle's level for determining the effects of one revelation.",
    ranger: "Add +1/2 to the DC of ranger traps created by the kobold.",
    rogue: "Add +1/2 bonus on Disable Device and Craft (trapmaking) checks.",
    sorcerer: "Add +1/2 point of energy damage to spells matching your draconic bloodline."
  },

  orc: {
    barbarian: "Add +1 to the barbarian's total number of rage rounds per day.",
    fighter: "Add +2 to rolls to stabilize when dying (or +1 to CMD vs bull rush/overrun).",
    sorcerer: "Add +1/2 point of fire damage to spells that deal fire damage.",
    witch: "Add +1 hit point to the witch's familiar."
  },

  oread: {
    cleric: "Add +1/2 to the cleric's caster level checks with earth spells.",
    druid: "Add +1/2 to the druid's natural armor bonus when wild shaped into an earth creature.",
    fighter: "Add +1 to the fighter's CMD when resisting a bull rush or trip attempt.",
    monk: "Add +1/2 to damage dealt to objects and +1 to CMD vs bull rush/trip.",
    sorcerer: "Add +1/2 point of acid damage to spells with the acid or earth descriptor."
  },

  ratfolk: {
    alchemist: "Add +1/2 to the number of bombs per day (or +1/3 to Craft (alchemy) checks).",
    investigator: "Add +1/4 to the investigator's inspiration pool.",
    rogue: "Add +1/2 bonus on Stealth and Use Magic Device checks.",
    wizard: "Add one spell from the wizard spell list to the wizard's spellbook (at least 1 level below max)."
  },

  sylph: {
    alchemist: "Add +1/2 to Craft (alchemy) checks and +5 ft to bomb range increment every 4 levels.",
    rogue: "Add +1/2 bonus on Stealth and Fly checks.",
    sorcerer: "Add +1/2 point of electricity damage to spells with the air or electricity descriptor.",
    wizard: "Add +1/4 to the caster level of spells with the air or electricity descriptor."
  },

  tengu: {
    cleric: "Add +1/2 to Knowledge (religion) and Linguistics checks.",
    fighter: "Add +1/2 to critical confirmation rolls made with sword-like weapons.",
    inquisitor: "Add +1/2 to Perception and Sense Motive checks.",
    rogue: "Add +1/2 bonus on critical confirmation rolls with sword-like weapons (or +1/2 to Sleight of Hand).",
    sword: "Add +1/2 to critical confirmation rolls with blades."
  },

  undine: {
    cleric: "Add +1/2 to caster level checks with water spells.",
    druid: "Add +1/2 to wild empathy checks with aquatic creatures.",
    monk: "Add +1/2 to Swim checks and +1/4 to ki pool.",
    sorcerer: "Add +1/2 point of cold damage to spells with the cold or water descriptor.",
    wizard: "Add +1/4 to the caster level of spells with the water or cold descriptor."
  },

  kitsune: {
    _universal: "Gain +1/6 of a bonus Magical Tail feat (bypassing normal feat prerequisites)!",
    bard: "Add +1/2 to Bluff and Diplomacy checks.",
    oracle: "Add +1/2 to the oracle's level for determining the effects of one revelation.",
    rogue: "Add +1/2 to Bluff checks to feint and Disguise checks.",
    sorcerer: "Add +1/4 to the DC of enchantment spells cast by the kitsune!"
  },

  nagaji: {
    alchemist: "Add +1 to Craft (alchemy) checks to craft poison and +1/3 to the DCs of poisons created.",
    fighter: "Add +1 to the fighter's CMD when resisting a bull rush or trip attempt.",
    monk: "Add +1/4 point to the monk's ki pool.",
    sorcerer: "Add +1/4 to the DC of charm and compulsion spells."
  },

  samsaran: {
    monk: "Add +1/2 bonus on saving throws to resist death attacks and negative energy.",
    oracle: "Add one spell known from the oracle spell list (at least 1 level below max).",
    wizard: "Add one spell from the wizard spell list to the wizard's spellbook (at least 1 level below max)."
  },

  strix: {
    barbarian: "Add +1 to the barbarian's total number of rage rounds per day.",
    fighter: "Add +1/4 to the attack roll bonus from the strix's hatred racial trait.",
    monk: "Add +1/4 point to the monk's ki pool.",
    ranger: "Add +1/2 bonus on Perception and Survival checks in mountainous or aerial terrain."
  },

  suli: {
    magus: "Add +1/4 point to the magus's arcane pool.",
    monk: "Add +1/2 point of damage to the suli's elemental assault racial trait.",
    ranger: "Add +1 to acid, cold, electricity, or fire resistance (choose one per selection)."
  },

  svirfneblin: {
    alchemist: "Add one extract formula from the alchemist's list to the formula book (at least 1 level below max).",
    barbarian: "Add +1/2 bonus to trap sense.",
    rogue: "Add +1/2 to Stealth and trapfinding checks underground."
  },

  vanara: {
    alchemist: "Add +1/2 to the alchemist's bomb damage.",
    arcanist: "Add +1/4 to effective class level for determining the effects of two chosen arcanist exploits.",
    kineticist: "Add +1/3 to total burn capacity before suffering burn penalties.",
    monk: "Add +1/2 to Acrobatics and Climb checks."
  },

  vishkanya: {
    alchemist: "Add +1/3 to the DC of poisons created by the alchemist.",
    rogue: "Add +1/2 to sneak attack damage against poisoned targets."
  },

  wayang: {
    bard: "Add one illusion spell from the wizard spell list to bard spells known (1 level below max).",
    oracle: "Add one shadow/illusion spell from the wizard list to oracle spells known (1 level below max).",
    sorcerer: "Add +1/2 point of damage to spells with the shadow descriptor."
  },

  changeling: {
    oracle: "Add +1/2 to the oracle's level for determining the effects of the oracle's curse.",
    rogue: "Gain +1/6 of a new rogue talent.",
    witch: "Add one spell from the witch spell list to the witch's familiar (at least 1 level below max)."
  },

  grippli: {
    ranger: "Add +1/2 bonus to damage against favored enemies in swamp/marsh terrain.",
    rogue: "Add +1/2 to Acrobatics checks to jump and Climb checks."
  },

  merfolk: {
    druid: "Add +1/2 to effective druid level when using wild shape into aquatic creatures.",
    sorcerer: "Add +1/4 to the caster level of spells with the water descriptor."
  }
};

/**
 * 3rd-Party (3PP) Favored Class Bonuses from d20pfsrd:
 * Dreamscarred Press (Ultimate Psionics, Path of War, Bloodforge),
 * Drop Dead Studios (Spheres of Power, Spheres of Might),
 * Kobold Press, Rogue Genius Games, & Rite Publishing.
 * Tagged `is3pp: true` so GMs can toggle 3rd-party FCBs on/off cleanly.
 */
export const FAVORED_CLASS_BONUSES_3PP = {
  human: {
    aegis: "Add +1/4 point to the aegis's astral suit customization pool. [DSP]",
    cryptic: "Add +1/2 to the cryptic's disrupt pattern damage. [DSP]",
    dread: "Add +1/2 to the dread's Intimidate checks and +1/4 to fear effect DCs. [DSP]",
    marksman: "Add +1/4 to the marksman's wind reader bonus or +1/2 to ranged attack confirmation rolls. [DSP]",
    psion: "Add one power known from the psion power list (at least 1 level below max). [DSP]",
    "psychic warrior": "Add one power known from the psychic warrior list (at least 1 level below max). [DSP]",
    soulknife: "Add +1/2 to the soulknife's mind blade damage against one creature type (or +1/6 of a blade skill). [DSP]",
    tactician: "Add +1/4 to the maximum number of creatures in the tactician's collective. [DSP]",
    vitalist: "Add +1/2 to hit points healed when using transfer wounds. [DSP]",
    wilder: "Add one power known from the psion/wilder list (at least 1 level below max). [DSP]",
    harbinger: "Add +1/4 to dark claim maximum targets (or +1/6 of a new maneuver known). [DSP PoW]",
    mystic: "Add +1/4 to the mystic's animus pool per encounter. [DSP PoW]",
    stalker: "Gain +1/6 of a new stalker art. [DSP PoW]",
    warder: "Add +1/4 to the warder's daily uses of armiger's mark. [DSP PoW]",
    warlord: "Add +1/4 to the warlord's gambit bonus (or +1/6 of a Golden Lion/Scarlet Throne maneuver). [DSP PoW]",
    zealot: "Add +1/2 to temporary hit points granted by zealot aid maneuvers. [DSP PoW]",
    armorist: "Add +1/6 of a new arsenal trick. [DDS SoP]",
    elementalist: "Add +1/6 of a new Destruction or Nature sphere magic talent. [DDS SoP]",
    eliciter: "Add +1/6 of a new Mind sphere talent or emotion power. [DDS SoP]",
    "fey adept": "Add +1/6 of a new Illusion sphere magic talent. [DDS SoP]",
    hedgewitch: "Add +1/6 of a new hedgewitch secret. [DDS SoP]",
    incanter: "Add +1/6 of a new magic talent (any sphere). [DDS SoP]",
    mageknight: "Add +1/6 of a new mystic combat ability. [DDS SoP]",
    shifter: "Add +1/6 of a new bestial trait or Alteration talent. [DDS SoP]",
    "soul weaver": "Add +1/2 to channel energy / Life sphere healing. [DDS SoP]",
    symbiat: "Add +1/6 of a new Mind or Telekinesis sphere talent. [DDS SoP]",
    thaumaturge: "Add +1/4 to forbidden lore bonus (or +1/6 of a magic talent). [DDS SoP]",
    conscript: "Gain +1/6 of a bonus combat talent. [DDS SoM]",
    striker: "Add +1/4 to maximum tension pool. [DDS SoM]",
    dragonrider: "Add +1 hit point or +1 skill rank to the dragonrider's dragon steed. [RGG]",
    "time thief": "Add +1/4 to the time thief's daily motes of time. [RGG]"
  },

  dwarf: {
    aegis: "Add +1/3 to the aegis's astral suit damage reduction (DR/-). [DSP]",
    psion: "Add +1/2 power point to the psion's power point reserve. [DSP]",
    "psychic warrior": "Add +1 to CMD vs bull rush/trip while psionically focused. [DSP]",
    soulknife: "Add +1/2 to damage dealt to objects and constructs with the mind blade. [DSP]",
    vitalist: "Treat vitalist level as +1/2 higher for transfer wounds healing. [DSP]",
    warder: "Add +1/3 to the warder's aegis AC bonus to adjacent allies. [DSP PoW]",
    warlord: "Add +1 to CMD vs bull rush/trip while in a martial stance. [DSP PoW]",
    armorist: "Add +1/4 to the enhancement bonus or hardness of bound equipment. [DDS SoP]",
    incanter: "Add +1/2 spell point to the incanter's spell pool. [DDS SoP]",
    mageknight: "Add +1/4 to spell resistance or stalwart bonus. [DDS SoP]"
  },

  elf: {
    psion: "Add +1/2 power point to the psion's power point reserve. [DSP]",
    soulknife: "Add +1/4 to critical confirmation rolls with the mind blade. [DSP]",
    marksman: "Add +5 feet to the range increment of bows/crossbows (in 5-foot increments). [DSP]",
    stalker: "Add +1/4 to initiative and critical confirmation rolls while in a stance. [DSP PoW]",
    harbinger: "Add +1 foot to base speed while dark claim is active (in 5-foot increments). [DSP PoW]",
    elementalist: "Add +1/2 spell point to the elementalist's spell pool. [DDS SoP]",
    "fey adept": "Add +1/2 spell point to the fey adept's spell pool. [DDS SoP]",
    incanter: "Add +1/2 spell point to the incanter's spell pool. [DDS SoP]"
  },

  gnome: {
    psion: "Add +1/4 to the save DC of telepathy powers. [DSP]",
    cryptic: "Add +1/2 to Disable Device and Perception checks vs traps. [DSP]",
    "fey adept": "Add +1/4 to the DC of Illusion sphere effects. [DDS SoP]",
    hedgewitch: "Add +1/2 spell point to the hedgewitch's spell pool. [DDS SoP]",
    incanter: "Add +1/4 to the DC of Illusion sphere talents. [DDS SoP]"
  },

  halfling: {
    marksman: "Add +1/2 to thrown weapon and sling damage rolls. [DSP]",
    soulknife: "Add +1/4 to dodge bonus to AC while wielding a mind blade. [DSP]",
    stalker: "Add +1/2 to Acrobatics and Stealth checks. [DSP PoW]",
    "fey adept": "Add +1/2 to Stealth checks while using Illusion sphere effects. [DDS SoP]",
    conscript: "Add +1/2 to Acrobatics checks to move through threatened squares. [DDS SoM]"
  },

  "half-elf": {
    psion: "Add +1/2 power point to the psion's power point reserve. [DSP]",
    tactician: "Add +1/4 to collective range (in 10-foot increments). [DSP]",
    warlord: "Add +1/2 to Diplomacy and Intimidate checks for gambits. [DSP PoW]",
    hedgewitch: "Add +1/6 of a new hedgewitch secret. [DDS SoP]",
    incanter: "Add +1/2 spell point to the incanter's spell pool. [DDS SoP]"
  },

  "half-orc": {
    aegis: "Add +1/2 hit point to the astral suit's temporary HP / vigor. [DSP]",
    "psychic warrior": "Add +1/2 to damage rolls while psionically focused. [DSP]",
    wilder: "Add +1/2 power point to the wilder's power point reserve. [DSP]",
    warlord: "Add +1/2 to Intimidate checks and melee damage during gambits. [DSP PoW]",
    mageknight: "Add +1/2 to melee damage while channeling Destruction sphere blasts. [DDS SoP]",
    striker: "Add +1/2 to unarmed strike damage while spending tension. [DDS SoM]"
  },

  // ── 3rd-Party Races (Dreamscarred Press, Kobold Press, Rite Publishing, Paizo Exotic) ──
  elan: {
    psion: "Add +1/2 power point to the psion's power point reserve. [DSP]",
    "psychic warrior": "Add +1/2 power point to the psychic warrior's power point reserve. [DSP]",
    wilder: "Add +1/2 power point to the wilder's power point reserve. [DSP]",
    vitalist: "Add +1/2 to the amount of damage prevented by elan resilience. [DSP]",
    aegis: "Add +1/4 point to the astral suit customization pool. [DSP]",
    incanter: "Add +1/2 spell point to the incanter's spell pool. [DDS SoP]"
  },
  maenad: {
    wilder: "Add +1/2 point of sonic damage to powers with the sonic descriptor. [DSP]",
    "psychic warrior": "Add +1/2 to sonic damage with outburst. [DSP]",
    soulknife: "Add +1/2 point of sonic damage to mind blade attacks while psionically focused. [DSP]",
    barbarian: "Add +1 to total rage rounds per day. [DSP]"
  },
  xeph: {
    soulknife: "Add +1/6 of a new blade skill. [DSP]",
    marksman: "Add +1/2 to Acrobatics checks and +1 foot to burst speed. [DSP]",
    rogue: "Add +1/2 to Acrobatics and Stealth checks. [DSP]",
    stalker: "Add +1/6 of a new stalker art. [DSP PoW]"
  },
  ophiduan: {
    psion: "Add +1/4 on manifester level checks to overcome power resistance. [DSP]",
    "psychic warrior": "Add +1/4 to natural armor bonus when using serpentine scale ability. [DSP]",
    vitalist: "Add +1/2 to Heal checks and transfer wounds healing. [DSP]"
  },
  dromite: {
    psion: "Add +1/2 point of energy damage matching your caste's energy type. [DSP]",
    aegis: "Add +1/4 to energy resistance granted by astral suit. [DSP]",
    wilder: "Add +1/2 power point to power point reserve. [DSP]"
  },
  "half-giant": {
    "psychic warrior": "Add +1/2 to damage rolls with oversized weapons. [DSP]",
    aegis: "Add +1/4 point to the astral suit customization pool. [DSP]",
    soulknife: "Add +1/2 to mind blade damage when formed as a two-handed weapon. [DSP]",
    barbarian: "Add +1 to total rage rounds per day. [DSP]",
    warder: "Add +1 to CMD vs bull rush and overrun. [DSP PoW]"
  },
  blue: {
    psion: "Add +1/2 power point to the psion's power point reserve. [DSP]",
    cryptic: "Add +1/2 to Stealth and Disable Device checks. [DSP]",
    rogue: "Add +1/2 to Stealth checks and +1/4 to psionic SLA DC. [DSP]"
  },
  duergar: {
    vitalist: "Treat vitalist level as +1/2 higher when using transfer wounds. [DSP]",
    "psychic warrior": "Add +1 to CMD vs bull rush or trip. [DSP]",
    fighter: "Add +1 to CMD vs bull rush or trip. [3PP]",
    cleric: "Add +1/2 to negative energy channel damage. [3PP]"
  },
  forgeborn: {
    aegis: "Add +1/4 point to the astral suit customization pool. [DSP]",
    "psychic warrior": "Add +1/2 hit point when repairing/healing yourself. [DSP]",
    fighter: "Add +1/2 to armor hardness and +1 to CMD vs sunder. [DSP]"
  },
  wyrwood: {
    "psychic warrior": "Add +1/4 to effective psychic warrior level for path maneuvers. [DSP]",
    wizard: "Add one spell to the spellbook (at least 1 level below max). [3PP]",
    alchemist: "Add +1/2 to Craft (construct / alchemy) checks. [3PP]"
  },
  android: {
    alchemist: "Add +1/2 to Craft (alchemy) and Knowledge (engineering) checks. [PF/3PP]",
    wizard: "Add +1/2 to Spellcraft checks and concentration checks. [PF/3PP]",
    fighter: "Add +1 to CMD vs disarm or trip. [PF/3PP]",
    rogue: "Add +1/2 to Disable Device and Perception checks. [PF/3PP]"
  },
  kasatha: {
    fighter: "Add +1/4 to dodge bonus to AC against melee attacks. [PF/3PP]",
    monk: "Add +1/4 point to the monk's ki pool. [PF/3PP]",
    gunslinger: "Add +1/4 point to the gunslinger's grit pool. [PF/3PP]",
    ranger: "Add +1/2 to Survival and Stealth checks in desert terrain. [PF/3PP]"
  },
  skinwalker: {
    barbarian: "Add +1 to total rage rounds per day. [PF/3PP]",
    druid: "Add +1/3 to natural armor bonus while in wild shape or change shape. [PF/3PP]",
    ranger: "Add +1/2 to Survival tracking checks and wild empathy. [PF/3PP]",
    shifter: "Add +1/3 to natural attack damage while shifted. [PF/3PP]"
  },
  ghoran: {
    druid: "Add +1/2 to wild empathy checks and Knowledge (nature). [PF/3PP]",
    bard: "Add +1 to bardic performance rounds per day. [PF/3PP]",
    paladin: "Add +1/2 to lay on hands healing on self. [PF/3PP]"
  },
  wyvaran: {
    barbarian: "Add +1 to total rage rounds per day. [PF/3PP]",
    sorcerer: "Add +1/2 point of energy damage matching draconic bloodline. [PF/3PP]",
    fighter: "Add +1/2 to Fly checks and +1 to CMD vs trip. [PF/3PP]"
  },
  duskwalker: {
    inquisitor: "Add +1/2 to Knowledge (religion) and checks to identify undead. [PF/3PP]",
    paladin: "Add +1/2 to smite evil damage against undead. [PF/3PP]",
    cleric: "Add +1/2 to channel energy damage against undead. [PF/3PP]"
  },
  ganzi: {
    bard: "Add +1 to bardic performance rounds per day. [PF/3PP]",
    sorcerer: "Add +1/2 to the number of daily uses of a bloodline power. [PF/3PP]",
    rogue: "Add +1/2 to Bluff and Sleight of Hand checks. [PF/3PP]"
  },
  aphorite: {
    monk: "Add +1/4 point to the monk's ki pool. [PF/3PP]",
    wizard: "Add +1/2 to Spellcraft and Craft checks. [PF/3PP]",
    paladin: "Add +1/2 to lay on hands healing. [PF/3PP]"
  },
  gearforged: {
    fighter: "Add +1 to CMD vs bull rush or sunder. [Kobold Press]",
    cleric: "Add +1/2 to Craft checks to repair constructs and gear. [Kobold Press]",
    wizard: "Add +1/2 to Spellcraft checks to craft magic items. [Kobold Press]"
  },
  minotaur: {
    barbarian: "Add +1 to total rage rounds per day. [3PP]",
    fighter: "Add +1/2 to gore attack damage on a charge. [3PP]",
    warder: "Add +1 to CMD vs bull rush and overrun. [3PP]"
  },
  lizardfolk: {
    druid: "Add +1/2 to Swim checks and wild empathy with reptiles. [3PP]",
    barbarian: "Add +1 to total rage rounds per day. [3PP]",
    ranger: "Add +1/2 to Stealth and Survival in swamps. [3PP]"
  },
  gnoll: {
    barbarian: "Add +1 to total rage rounds per day. [3PP]",
    ranger: "Add +1/2 to Survival checks to track and Intimidate checks. [3PP]",
    fighter: "Add +1/2 to flanking attack damage. [3PP]"
  }
};

function _normalizeKey(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9-]+/g, " ")
    .trim();
}

const MODULE_ID = "pf1-altsheet-reworked";

export function getCustomGmFavoredClassBonuses() {
  try {
    const arr = globalThis.game?.settings?.get(MODULE_ID, "customFavoredClassBonuses");
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

/**
 * Resolves all available PF1e (and optional 3rd-Party + GM Custom/Imported) Racial Alternate Favored Class Options
 * for a given Race name and Class name, including Half-Elf / Half-Orc heritage inheritance
 * and universal racial options like Kitsune's Magical Tail.
 */
export function getAlternateFavoredClassOptions(raceName, className, { allow3pp = true } = {}) {
  const rNorm = _normalizeKey(raceName);
  const cNorm = _normalizeKey(className);
  if (!rNorm || !cNorm) return [];

  const allRaceKeys = Array.from(new Set([
    ...Object.keys(FAVORED_CLASS_BONUSES),
    ...(allow3pp ? Object.keys(FAVORED_CLASS_BONUSES_3PP) : [])
  ]));

  let raceKey = allRaceKeys.find(k => rNorm === k || rNorm.startsWith(k) || rNorm.includes(k));
  if (!raceKey && /deep\s*gnome/i.test(rNorm)) raceKey = "svirfneblin";

  const raceKeysToCheck = raceKey ? [raceKey] : [];
  const inherits = raceKey ? (FAVORED_CLASS_BONUSES[raceKey]?._inherits || []) : [];
  for (const inh of inherits) {
    if (!raceKeysToCheck.includes(inh)) raceKeysToCheck.push(inh);
  }

  const cWords = cNorm.split(/\s+/);
  const results = [];
  const seenText = new Set();

  // 0. GM Custom & Imported Favored Class Bonuses (highest priority, works for any custom race/class too!)
  for (const custom of getCustomGmFavoredClassBonuses()) {
    if (!custom || custom.disabled || !custom.description) continue;
    if (custom.is3pp && !allow3pp) continue;
    const crNorm = _normalizeKey(custom.race || "any");
    const ccNorm = _normalizeKey(custom.className || "any");
    const raceMatch = crNorm === "any" || crNorm === "all" || crNorm === rNorm || rNorm.includes(crNorm) || raceKeysToCheck.includes(crNorm);
    const classMatch = ccNorm === "any" || ccNorm === "all" || ccNorm === cNorm || cWords.includes(ccNorm) || cNorm.includes(ccNorm);
    if (!raceMatch || !classMatch) continue;
    if (seenText.has(custom.description)) continue;
    seenText.add(custom.description);
    const srcTag = custom.source ? ` [${custom.source}]` : " [GM Custom]";
    results.push({
      id: `alt:gm:${custom.id || _normalizeKey(`${crNorm}_${ccNorm}`)}`,
      label: `⭐ ${custom.label || `${custom.race || "Any"} ${custom.className || "Any"}`}${srcTag}`,
      raceLabel: custom.race || "Any",
      is3pp: Boolean(custom.is3pp),
      isCustomGm: true,
      description: custom.description
    });
  }

  if (!raceKey) return results;

  const scanTable = (sourceTable, is3pp) => {
    for (const rk of raceKeysToCheck) {
      const table = sourceTable[rk];
      if (!table) continue;
      const prettyRace = rk.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join("-");
      const tag = is3pp ? " [3PP]" : "";

      if (table._universal && !seenText.has(table._universal)) {
        seenText.add(table._universal);
        results.push({
          id: `alt:${is3pp ? "3pp:" : ""}${rk}:universal`,
          label: `⭐ ${prettyRace} (Universal)${tag}`,
          raceLabel: prettyRace,
          is3pp,
          description: table._universal
        });
      }

      const matchedClassKey = Object.keys(table).find(ck => {
        if (ck.startsWith("_")) return false;
        return cNorm === ck || cWords.includes(ck) || cNorm.includes(ck);
      });

      if (matchedClassKey && table[matchedClassKey]) {
        const desc = table[matchedClassKey];
        if (!seenText.has(desc)) {
          seenText.add(desc);
          const prettyClass = matchedClassKey.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
          results.push({
            id: `alt:${is3pp ? "3pp:" : ""}${rk}:${matchedClassKey}`,
            label: `⭐ ${prettyRace} ${prettyClass}${tag}`,
            raceLabel: prettyRace,
            is3pp,
            description: desc
          });
        }
      }
    }
  };

  scanTable(FAVORED_CLASS_BONUSES, false);
  if (allow3pp) scanTable(FAVORED_CLASS_BONUSES_3PP, true);

  return results;
}
