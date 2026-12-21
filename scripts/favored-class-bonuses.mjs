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

function _normalizeKey(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9-]+/g, " ")
    .trim();
}

/**
 * Resolves all available PF1e Alternate Racial Favored Class Options for a given
 * Race name and Class name (including Half-Elf / Half-Orc heritage inheritance
 * and universal racial options like Kitsune's Magical Tail).
 */
export function getAlternateFavoredClassOptions(raceName, className) {
  const rNorm = _normalizeKey(raceName);
  const cNorm = _normalizeKey(className);
  if (!rNorm || !cNorm) return [];

  // Match race key (handles variants like "Half-Elf (Drow-Blooded)", "Aasimar (Angelkin)", "Deep Gnome / Svirfneblin")
  let raceKey = Object.keys(FAVORED_CLASS_BONUSES).find(k => rNorm === k || rNorm.startsWith(k) || rNorm.includes(k));
  if (!raceKey && /deep\s*gnome/i.test(rNorm)) raceKey = "svirfneblin";
  if (!raceKey) return [];

  const raceKeysToCheck = [raceKey];
  const inherits = FAVORED_CLASS_BONUSES[raceKey]?._inherits || [];
  for (const inh of inherits) {
    if (!raceKeysToCheck.includes(inh)) raceKeysToCheck.push(inh);
  }

  // Match class key (handles unchained variants e.g. "Rogue (Unchained)" -> "rogue")
  const cWords = cNorm.split(/\s+/);
  const results = [];
  const seenText = new Set();

  for (const rk of raceKeysToCheck) {
    const table = FAVORED_CLASS_BONUSES[rk];
    if (!table) continue;

    if (table._universal && !seenText.has(table._universal)) {
      seenText.add(table._universal);
      results.push({
        id: `alt:${rk}:universal`,
        label: `⭐ ${rk.charAt(0).toUpperCase() + rk.slice(1)} (Universal)`,
        raceLabel: rk.charAt(0).toUpperCase() + rk.slice(1),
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
        const prettyRace = rk.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join("-");
        const prettyClass = matchedClassKey.charAt(0).toUpperCase() + matchedClassKey.slice(1);
        results.push({
          id: `alt:${rk}:${matchedClassKey}`,
          label: `⭐ ${prettyRace} ${prettyClass}`,
          raceLabel: prettyRace,
          description: desc
        });
      }
    }
  }

  return results;
}
