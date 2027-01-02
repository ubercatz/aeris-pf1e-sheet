/**
 * @file modules/pf1-d200-player-tools/scripts/creator-setting-docs.mjs
 * Plain-English documentation registry for D200 Player Tools (Character Creator & Level-Up Wizard).
 * Rendered via D200 Core's shared SettingsHelpKit (`?` buttons, hover tips, Setting Guide popups).
 */

export const CREATOR_SETTING_DOCS = {
  // ── General, Access, Ruleset & Leveling ──
  enabled: {
    label: "Enable Character Creator",
    shortHint: "Allows players to open the Character Creator and submit finished heroes through the GM socket relay.",
    description: "Master switch for player access to the guided Character Creator. When enabled, players can build full heroes even if they do not have Foundry's native 'Create New Actors' permission; finished sheets are created via the GM socket or queued offline for GM approval.",
    example: "Turn OFF mid-campaign if you want to lock new character creation while keeping existing sheets intact.",
    impact: "GMs can always open the Character Creator regardless of this setting.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  autoOpenForNewPlayers: {
    label: "Auto-Open for Players Without a Character",
    shortHint: "Automatically opens the Character Creator on login when a player has no assigned actor.",
    description: "When a non-GM player joins the world without an assigned character (or owned PC actor), the Creator opens automatically so they can start building right away.",
    example: "Great for Session 0 onboarding: new players log in and land directly inside the guided builder.",
    impact: "Players who already own an assigned character are never interrupted.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  defaultD200Mode: {
    label: "Default to D200 10x Values",
    shortHint: "Starts new character drafts in D200 10x scale (100-base abilities, d80 Hit Dice, 10x skills).",
    description: "Sets the default ruleset scale inside the Character Creator. In D200 mode, abilities center on 100, Hit Dice roll true granular dice (1d80, 1d100, etc.), and skills/modifiers use 10x values.",
    example: "Turn OFF if this world runs Classic 1x Pathfinder 1e instead of the D200 engine.",
    impact: "Matches D200 Core's 10x Granularity Engine by default.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  allowPlayerModeToggle: {
    label: "Allow Players to Switch D200 / Classic 1x",
    shortHint: "Lets players toggle between D200 10x and Classic 1x inside the Character Creator header.",
    description: "When enabled, players see a toggle to switch their draft between D200 10x and Classic 1x rules. Turn OFF to lock every player to your chosen default scale.",
    example: "Turn OFF in a strictly D200 campaign so nobody accidentally creates a 1x-scaled character.",
    impact: "Recommended OFF once your table has settled on a single scale.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  allowMulticlassing: {
    label: "Allow Per-Level Multiclassing",
    shortHint: "Permits choosing different classes across levels during creation and level-up.",
    description: "When enabled, characters starting above Level 1 (or leveling up in the Level-Up Wizard) can take levels in additional classes or prestige classes.",
    example: "Turn OFF for single-class-only campaigns or beginner tables.",
    impact: "Controls both multi-level starting builds and the Level-Up Wizard.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  allow3ppFavoredClass: {
    label: "Allow 3rd-Party (3PP) Favored Class Bonuses",
    shortHint: "Includes 3rd-party race/class Favored Class Bonus options alongside Paizo 1PP entries.",
    description: "Controls whether 3rd-party alternate Favored Class Bonuses appear in the class progression step alongside official Paizo options and standard +HP/+Skill bonuses.",
    example: "Turn OFF for a strictly Paizo 1PP campaign.",
    impact: "Standard +10 HP / +10 Skill Rank (or +1 in 1x) FCBs are always available.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  allowCustomRace: {
    label: "Allow Custom Races",
    shortHint: "Lets players create a bespoke race entry instead of picking strictly from compendiums.",
    description: "Enables the custom race form inside the Race step so players can enter homebrew traits, size, speed, and ability adjustments.",
    example: "Turn OFF if all characters must come from your enabled compendium races.",
    impact: "GMs can still review submitted custom races on the created actor.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  allowCustomClass: {
    label: "Allow Custom Classes",
    shortHint: "Lets players define a custom class with custom HD, BAB, saves, and skill ranks.",
    description: "Enables the custom class builder tab in the Class step for homebrew classes not present in any compendium or expansion pack.",
    example: "Turn OFF to restrict builds strictly to compendium and enabled pack classes.",
    impact: "Custom classes still respect D200 10x or Classic 1x scaling.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  allowCustomFeats: {
    label: "Allow Custom Feats & Traits",
    shortHint: "Lets players type in custom homebrew feats or character traits.",
    description: "Adds a custom entry form in the Feats & Traits step so players can add table-approved homebrew feats or traits that are not in the compendiums.",
    example: "Turn OFF to limit players strictly to compendium and enabled pack feats/traits.",
    impact: "Banned feat names still apply to matching custom entries.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  enableBackgroundSkills: {
    label: "Enable Background Skills (Auto-Synced with PF1e)",
    shortHint: "Automatically activates when PF1e's 'Allow Background Skills' setting is ON (or force ON here), granting +20 dedicated Background ranks/level (+2 in 1x) in a separate enforced pool.",
    description: "Enforces Pathfinder Unchained's true two-bucket Background Skills rule across the Character Creator and Level-Up Wizard. Background ranks (+20/level in D200, +2 in 1x) can ONLY be spent on BG-tagged skills (Appraise, Artistry, Craft, Handle Animal, Knowledge [Engineering/Geography/History/Nobility], Linguistics, Lore, Perform, Profession, and Sleight of Hand). BG skills draw from the Background pool first and overflow to Adventure ranks if needed, while Adventure skills can never dip into Background ranks. Automatically activates whenever PF1e's own System Setting 'Allow Background Skills' is enabled.",
    example: "Ideal for D200 Skills crafting/harvesting campaigns so 2+INT classes can invest in Craft, Profession, Appraise, and Knowledge (Engineering) without sacrificing Perception or Spellcraft.",
    impact: "Applies in both initial Character Creation and the Level-Up Wizard, and unlocks Artistry & Lore specialty creation.",
    defaultLabel: "Auto (Follows PF1e)",
    category: "General & Gold"
  },
  requireXpToLevelUp: {
    label: "Require Enough XP to Level Up",
    shortHint: "Blocks players from leveling up or rolling level-up HP until their actor reaches the next XP threshold.",
    description: "When enabled, the Level-Up Wizard checks the character's current XP against the PF1e advancement table before allowing a level gain. Turn OFF for milestone leveling.",
    example: "Turn OFF if your group levels up at story milestones instead of tracking XP numbers.",
    impact: "GMs can always bypass the XP gate when opening the Level-Up Wizard for an actor.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  enforceArchetypeConflicts: {
    label: "Hard-Block Conflicting Archetypes",
    shortHint: "Prevents stacking two archetypes that replace or alter the same class feature (with an 'Ask GM' override button).",
    description: "Checks every selected archetype's replaced class features (e.g., Bravery, Armor Training). If two archetypes touch the same feature, the conflicting option is blocked unless the player clicks 'Ask GM' for a one-time exception.",
    example: "Two Fighter archetypes that both replace Weapon Training cannot be selected together.",
    impact: "Turn OFF if you want to allow free archetype mixing without prompts.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  enforceFeatPrereqs: {
    label: "Enforce Feat Prerequisites",
    shortHint: "Checks BAB, ability scores, and required feats before allowing a feat (with an 'Ask GM' override button).",
    description: "Validates common PF1e feat prerequisites against the character's current draft stats and selected feats. Unmet feats are locked with a clear reason and an 'Ask GM' request button.",
    example: "Power Attack requires STR 13 (130 in D200) and BAB +1 (+10 in D200).",
    impact: "Turn OFF to let players pick feats freely without automated prerequisite checks.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  allowGranularPointBuy: {
    label: "Granular Single-Point (+/-1) Point Buy",
    shortHint: "Lets D200 players spend point-buy points one single point at a time instead of jumping by 10s.",
    description: "In D200 mode, unlocks fine +/-1 ability score adjustments and fractional level-up ability splits (e.g., putting +7 into DEX and +3 into INT at level 4) rather than locking stats to multiples of 10.",
    example: "A player can buy STR 154 and DEX 146 instead of only 150 and 140.",
    impact: "Only affects D200 10x mode; Classic 1x always steps by 1.",
    defaultLabel: "On",
    category: "General & Gold"
  },
  minStartingLevel: {
    label: "Minimum Starting Level",
    shortHint: "Lowest character level a player may choose when starting a new character.",
    description: "Sets the lower bound of the starting level selector in the Character Creator. Set Min and Max to the same value to lock all new characters to a single starting level.",
    example: "Set Min = 3 and Max = 3 for a campaign starting at Level 3.",
    impact: "Automatically clamped to stay less than or equal to Max Starting Level on save.",
    defaultLabel: "Level 1",
    category: "General & Gold"
  },
  maxStartingLevel: {
    label: "Maximum Starting Level",
    shortHint: "Highest character level a player may choose when starting a new character.",
    description: "Sets the upper bound of the starting level selector. Characters above Level 1 step through per-level class, HP, skill, feat, and ability-increase choices.",
    example: "Set Min = 1 and Max = 5 to let replacement characters start anywhere from Level 1 to 5.",
    impact: "Also determines automatic starting Wealth by Level (WBL) unless overridden.",
    defaultLabel: "Level 1",
    category: "General & Gold"
  },
  maxLevelUpHpRerolls: {
    label: "Max Level-Up HP Rerolls",
    shortHint: "Caps how many times a player may reroll their Hit Die when rolling HP on level-up (0 = no rerolls).",
    description: "Applies when HP Progression is set to 'Rolled per Level'. Setting this to 0 locks the first roll; setting it to 1 gives players one chance to reroll a poor Hit Die.",
    example: "At 0, a Fighter rolling 1d100 for Level 2 HP keeps the first roll immediately.",
    impact: "Prevents unlimited HP roll-scumming in both Character Creator and Level-Up Wizard.",
    defaultLabel: "0 (No Rerolls)",
    category: "General & Gold"
  },
  hpRule: {
    label: "HP Progression After Level 1",
    shortHint: "Determines how characters gain Hit Points for Level 2 and beyond.",
    description: "Level 1 always grants maximum Hit Die HP. This setting governs every level after 1st: Max HD, Pathfinder Society Half+1, Average rounded up, or True Granular Rolled Hit Dice (e.g. 1d80 in D200).",
    example: "For a d80 class in D200: Max = 80, Half+1 = 50, Average = 45, Rolled = 1d80.",
    impact: "Used by both multi-level starting characters and the Level-Up Wizard.",
    defaultLabel: "Max HD Every Level",
    category: "General & Gold"
  },
  startingGoldOverride: {
    label: "Starting Gold Override (GP)",
    shortHint: "Replaces Pathfinder's automatic Wealth by Level table when set above 0.",
    description: "Leave at 0 to automatically grant standard Pathfinder 1e Wealth by Level for the character's starting level (e.g. 150 GP at Level 1, 1,000 GP at Level 2, 3,000 GP at Level 3). Enter any positive number to grant that exact base gold instead.",
    example: "Set to 250 to give every new hero a flat 250 GP starting budget regardless of class.",
    impact: "Combined with Additional Bonus Starting Gold below.",
    defaultLabel: "0 (Auto PF1e WBL)",
    category: "General & Gold"
  },
  additionalStartingGold: {
    label: "Additional Bonus Starting Gold (+GP)",
    shortHint: "Extra gold added on top of either automatic WBL or your Starting Gold Override.",
    description: "Grants a flat bonus gold stipend to every newly created character without replacing the normal level-based starting wealth.",
    example: "Set to 100 to give all new characters +100 GP extra for crafting supplies or travel gear.",
    impact: "Added cleanly into the character's purse when the actor is finalized.",
    defaultLabel: "0 gp",
    category: "General & Gold"
  },

  // ── Races Tab ──
  allowCoreRaces: {
    label: "Allow Core Races",
    shortHint: "Permits standard Core Rulebook races (Human, Elf, Dwarf, Gnome, Half-Elf, Half-Orc, Halfling).",
    description: "Master category switch for the 7 core Pathfinder races. Individual races can still be toggled off in the grid below.",
    example: "Turn OFF for a monstrous-races-only campaign.",
    impact: "Hides Core races immediately from the Character Creator Race step.",
    defaultLabel: "On",
    category: "Races"
  },
  allowFeaturedRaces: {
    label: "Allow Featured Races",
    shortHint: "Permits Advanced Race Guide Featured races (Aasimar, Tiefling, Goblin, Kobold, Tengu, etc.).",
    description: "Master category switch for Pathfinder's Featured Races tier. Individual races can still be disabled below.",
    example: "Turn OFF for a classic Core-only humanoids campaign.",
    impact: "Hides Featured races from the Character Creator Race step.",
    defaultLabel: "On",
    category: "Races"
  },
  allowUncommonRaces: {
    label: "Allow Uncommon / Exotic / 3PP Races",
    shortHint: "Permits uncommon, monstrous, exotic, and 3rd-party compendium races.",
    description: "Master category switch for all races outside the Core and Featured tiers, including exotic ARG races and 3rd-party races.",
    example: "Turn OFF to keep party race options grounded and familiar.",
    impact: "Individual races can still be selectively allowed or blocked when ON.",
    defaultLabel: "On",
    category: "Races"
  },

  // ── Classes Tab ──
  allowCoreClasses: {
    label: "Core Classes",
    shortHint: "Allows the 11 Core Rulebook classes (Fighter, Wizard, Cleric, Rogue, etc.).",
    description: "Controls availability of the standard PF1e Core Rulebook classes.",
    example: "Almost always ON unless running a specialized class-restricted theme.",
    impact: "Can be combined with caster-type switches and per-class checkboxes below.",
    defaultLabel: "On",
    category: "Classes"
  },
  allowBaseClasses: {
    label: "Base / APG Classes",
    shortHint: "Allows Advanced Player's Guide and Ultimate-line Base classes (Alchemist, Cavalier, Inquisitor, Magus, Oracle, Summoner, Witch, Gunslinger, etc.).",
    description: "Master toggle for Paizo's Base classes introduced after the Core Rulebook.",
    example: "Turn OFF for a Core Rulebook-only game.",
    impact: "Hides all Base classes in the Character Creator.",
    defaultLabel: "On",
    category: "Classes"
  },
  allowHybridClasses: {
    label: "Hybrid / ACG Classes",
    shortHint: "Allows Advanced Class Guide Hybrid classes (Arcanist, Bloodrager, Brawler, Hunter, Investigator, Shaman, Skald, Slayer, Swashbuckler, Warpriest).",
    description: "Master toggle for the 10 Pathfinder Hybrid classes.",
    example: "Turn OFF if you want to omit Advanced Class Guide classes.",
    impact: "Hides all Hybrid classes in the Character Creator.",
    defaultLabel: "On",
    category: "Classes"
  },
  allowOccultClasses: {
    label: "Occult / Psychic Classes",
    shortHint: "Allows Occult Adventures classes (Kineticist, Medium, Mesmerist, Occultist, Psychic, Spiritualist).",
    description: "Master toggle for Paizo's Occult Adventures class suite.",
    example: "Turn OFF in traditional sword-and-sorcery worlds without psychic magic.",
    impact: "Also works alongside the Psychic / Psionic Casters switch below.",
    defaultLabel: "On",
    category: "Classes"
  },
  allowUnchainedClasses: {
    label: "Unchained Classes",
    shortHint: "Allows Pathfinder Unchained revisions (Barbarian, Monk, Rogue, Summoner).",
    description: "Controls whether the Pathfinder Unchained class variants appear alongside standard classes.",
    example: "Keep ON (and disable standard Rogue/Monk/Summoner below) if you prefer Unchained versions.",
    impact: "Hides Unchained classes when turned OFF.",
    defaultLabel: "On",
    category: "Classes"
  },
  allowPrestigeClasses: {
    label: "Prestige Classes",
    shortHint: "Allows Prestige Classes in multi-level builds and the Level-Up Wizard.",
    description: "Controls whether Prestige Classes (Arcane Archer, Dragon Disciple, Eldritch Knight, etc.) can be selected once prerequisites are met.",
    example: "Turn OFF if you want characters to progress strictly in base classes.",
    impact: "Prerequisite validation applies automatically when selecting Prestige Classes.",
    defaultLabel: "On",
    category: "Classes"
  },
  allowNpcClasses: {
    label: "NPC Classes",
    shortHint: "Allows NPC classes (Adept, Aristocrat, Commoner, Expert, Warrior).",
    description: "Controls whether Pathfinder's 5 NPC classes appear as selectable classes in the Character Creator.",
    example: "Turn OFF for standard heroic PC campaigns; keep ON for gritty low-power starts.",
    impact: "Does not affect GM Monster Creator NPC class levels.",
    defaultLabel: "On",
    category: "Classes"
  },
  allow3ppClasses: {
    label: "3rd-Party / Expansion Pack Classes",
    shortHint: "Allows 3rd-party classes from enabled Metzofitz packs or external Foundry compendiums.",
    description: "Master switch for non-Paizo classes such as Path of War, Psionics, Spheres of Power/Might, and Akashic Mysteries.",
    example: "Turn OFF to keep only Paizo classes even if 3PP packs are installed.",
    impact: "Requires the relevant 3PP Content Packs to also be enabled on the Content Packs tab.",
    defaultLabel: "On",
    category: "Classes"
  },
  allowSpellcasters: {
    label: "Allow ALL Spellcasters",
    shortHint: "Master switch for all spellcasting classes. Turn OFF for a strictly no-magic martial campaign.",
    description: "When turned OFF, every arcane, divine, and psychic spellcasting class is hidden from players, leaving only martial and non-casting classes.",
    example: "Turn OFF for a gritty low-magic or martial-only campaign.",
    impact: "Overrides the individual Arcane, Divine, and Psychic caster toggles below.",
    defaultLabel: "On",
    category: "Classes"
  },
  allowArcaneCasters: {
    label: "Arcane Casters",
    shortHint: "Allows Arcane spellcasting classes (Wizard, Sorcerer, Bard, Magus, Witch, Arcanist, etc.).",
    description: "Controls availability of classes that cast Arcane spells.",
    example: "Turn OFF in a setting where arcane magic is forbidden or vanished.",
    impact: "Requires 'Allow ALL Spellcasters' to be ON.",
    defaultLabel: "On",
    category: "Classes"
  },
  allowDivineCasters: {
    label: "Divine Casters",
    shortHint: "Allows Divine spellcasting classes (Cleric, Druid, Oracle, Paladin, Ranger, Inquisitor, Warpriest, etc.).",
    description: "Controls availability of classes that draw spells from divine or nature sources.",
    example: "Turn OFF in a godless setting without divine magic.",
    impact: "Requires 'Allow ALL Spellcasters' to be ON.",
    defaultLabel: "On",
    category: "Classes"
  },
  allowPsychicCasters: {
    label: "Psychic / Psionic Casters",
    shortHint: "Allows Psychic and Psionic spellcasting classes (Psychic, Mesmerist, Psion, Wilder, etc.).",
    description: "Controls availability of classes that cast psychic spells or manifest psionic powers.",
    example: "Turn OFF if you allow Arcane and Divine magic but not mind-magic.",
    impact: "Requires 'Allow ALL Spellcasters' to be ON.",
    defaultLabel: "On",
    category: "Classes"
  },

  // ── Feats, Traits & Quirks Tab ──
  extraStartingFeats: {
    label: "Bonus Starting Feats",
    shortHint: "Extra feats granted to every new Level 1 character as a table house rule (0-5).",
    description: "Adds free bonus feat slots on top of standard Level 1, Human, and class bonus feats.",
    example: "Set to 1 to give every race a free Level 1 bonus feat (reducing 'Human feat tax').",
    impact: "Increases the selectable feat budget in Step 6 immediately.",
    defaultLabel: "0",
    category: "Feats & Quirks"
  },
  startingTraitsCount: {
    label: "Starting Character Traits",
    shortHint: "Number of Pathfinder Character Traits each new character chooses (standard PF1e is 2).",
    description: "Sets how many Character Traits (Combat, Faith, Magic, Social, Regional, etc.) a player picks during character creation.",
    example: "Standard Adventure Path default is 2 traits; set to 0 if your table does not use traits.",
    impact: "Controls the trait slot counter in the Feats & Traits step.",
    defaultLabel: "2",
    category: "Feats & Quirks"
  },
  allowCombatFeats: {
    label: "Allow Combat Feats",
    shortHint: "Includes Combat-tagged feats in the Feat browser.",
    description: "Controls whether feats categorized as Combat feats are shown to players.",
    example: "Keep ON for virtually all standard Pathfinder campaigns.",
    impact: "Hides Combat feats when turned OFF.",
    defaultLabel: "On",
    category: "Feats & Quirks"
  },
  allowMetamagicFeats: {
    label: "Allow Metamagic Feats",
    shortHint: "Includes Metamagic feats (Empower, Quicken, Maximize, etc.) in the Feat browser.",
    description: "Controls whether spellcasters can select Metamagic feats during creation and level-up.",
    example: "Turn OFF to simplify spellcasting for newer tables.",
    impact: "Hides Metamagic feats when turned OFF.",
    defaultLabel: "On",
    category: "Feats & Quirks"
  },
  allowItemCreationFeats: {
    label: "Allow Item Creation Feats",
    shortHint: "Includes Craft Wondrous Item, Craft Magic Arms and Armor, Brew Potion, Scribe Scroll, etc.",
    description: "Controls whether Pathfinder's Item Creation feats are selectable in the Creator. Important if you enable Strict Crafting Feat Mode in D200 Skills!",
    example: "Keep ON if players need feats to craft magic gear; turn OFF if your campaign forbids player magic crafting.",
    impact: "Directly interacts with D200 Skills' Strict Crafting Feat Mode.",
    defaultLabel: "On",
    category: "Feats & Quirks"
  },
  allowTeamworkFeats: {
    label: "Allow Teamwork Feats",
    shortHint: "Includes Teamwork feats (Outflank, Precise Strike, Shake It Off, etc.).",
    description: "Controls whether Teamwork-tagged feats appear in the Character Creator.",
    example: "Keep ON for Inquisitors, Cavaliers, Hunters, and tactical parties.",
    impact: "Hides Teamwork feats when turned OFF.",
    defaultLabel: "On",
    category: "Feats & Quirks"
  },
  enableCharacterQuirks: {
    label: "Enable Granular D200 Character Quirks",
    shortHint: "Adds optional micro-granular character aptitudes (+2 to +8) to Step 6.",
    description: "Enables 48 grounded, non-roguelike natural aptitudes designed specifically for the D200 scale (e.g., +4 to a specific save, +5 to a niche skill, or +3 initiative).",
    example: "Turn OFF if you want strictly classic characters with zero starting quirks.",
    impact: "Quirks are added cleanly as embedded feature items on the finished actor.",
    defaultLabel: "On",
    category: "Feats & Quirks"
  },
  quirkMode: {
    label: "Quirk Selection Mode",
    shortHint: "Controls whether players pick any quirk freely, draft from 3 random choices, or roll randomly.",
    description: "Choose how players acquire their starting D200 Character Quirk(s): Pick Any lets them browse all 48; Draft 3 deals 3 options to choose from; Random assigns automatically.",
    example: "'Draft 3' gives fun organic variety without sticking anyone with an unusable aptitude.",
    impact: "Only active when Granular D200 Character Quirks is enabled.",
    defaultLabel: "Player Picks Any",
    category: "Feats & Quirks"
  },
  maxCharacterQuirks: {
    label: "Max Quirks Per Character",
    shortHint: "How many starting quirks each character may take (1 to 3).",
    description: "Sets the cap on starting D200 Character Quirks per hero.",
    example: "1 gives each hero a subtle signature trait; 2-3 creates more idiosyncratic characters.",
    impact: "Only active when Granular D200 Character Quirks is enabled.",
    defaultLabel: "1",
    category: "Feats & Quirks"
  },
  bannedFeatsCsv: {
    label: "Banned Individual Feats",
    shortHint: "Comma- or newline-separated list of specific feat names blocked from player selection.",
    description: "Any feat name listed here (case-insensitive) is removed from the Character Creator and Level-Up Wizard feat pickers.",
    example: "Leadership, Sacred Geometry, Craft Construct",
    impact: "Use the quick-ban buttons below to append common house-rule bans in one click.",
    defaultLabel: "Empty (None Banned)",
    category: "Feats & Quirks"
  },

  // ── Stat Rolls & Rerolls Tab ──
  allowPointBuy: {
    label: "Point Buy",
    shortHint: "Allows standard Pathfinder Point Buy (with optional +/-1 D200 granularity).",
    description: "Players allocate points from your configured Point Buy Budget within your Min/Max ability limits.",
    example: "20-point buy is standard PF1e High Fantasy.",
    impact: "Controlled by Point Buy Budget, Min, and Max sliders below.",
    defaultLabel: "On",
    category: "Stat Rolls & Rerolls"
  },
  allow4d6Drop: {
    label: "4d6 Drop Lowest",
    shortHint: "Classic heroic dice roll method (4d6 keep highest 3, or 4d60kh3 in D200).",
    description: "Rolls 6 ability scores using 4d6 drop lowest (scaled natively to granular 4d60kh3 in D200 mode). Shares its own independent reroll pool so switching methods does not leak rolls.",
    example: "Produces an average around 12.2 (122 in D200) per stat.",
    impact: "Subject to Max Rerolls per Method and Low-Roll Threshold below.",
    defaultLabel: "On",
    category: "Stat Rolls & Rerolls"
  },
  allow2d6Plus6: {
    label: "2d6 + 6 (Heroic)",
    shortHint: "High-floor heroic rolling (2d6+6, or 2d60+60 in D200) guaranteeing at least 8 (80).",
    description: "Rolls 6 ability scores with a guaranteed floor of 8 (80 in D200) and average around 13 (130), reducing extreme swinginess.",
    example: "Great for heroic games where players enjoy rolling without risking crippled 40s.",
    impact: "Maintains its own separate roll/reroll history from 4d6 Drop Lowest.",
    defaultLabel: "On",
    category: "Stat Rolls & Rerolls"
  },
  allow3d6: {
    label: "3d6 (Classic)",
    shortHint: "Old-school gritty 3d6 (or 3d60 in D200) ability rolling.",
    description: "Rolls straight 3d6 (or 3d60 in D200) for all 6 stats with no dropped dice.",
    example: "Produces an average of 10.5 (105 in D200) with wide variance.",
    impact: "Off by default; enable for old-school or funnel-style games.",
    defaultLabel: "Off",
    category: "Stat Rolls & Rerolls"
  },
  allowStandardArray: {
    label: "Standard Array",
    shortHint: "Lets players assign your fixed 6-number array (default 15, 14, 13, 12, 10, 8).",
    description: "Gives players a balanced, pre-set spread of 6 scores to assign to whichever abilities they want. Automatically scales x10 in D200 mode.",
    example: "Fastest method for quick character builds with zero randomness.",
    impact: "Customize the 6 numbers in the Standard Array field below.",
    defaultLabel: "On",
    category: "Stat Rolls & Rerolls"
  },
  allowCustomRollFormula: {
    label: "GM Custom Roll Formula",
    shortHint: "Unlocks your custom Foundry dice formula rolled 6 times for ability scores.",
    description: "Lets players roll using whatever house-rule dice expression you specify below (e.g. 4d6r1kh3 or 5d6kh3).",
    example: "4d6r1kh3 rerolls 1s before keeping the highest 3 dice.",
    impact: "Requires a valid Foundry dice formula in the GM Custom Roll Formula box.",
    defaultLabel: "Off",
    category: "Stat Rolls & Rerolls"
  },
  allowManualStats: {
    label: "Manual Free Entry",
    shortHint: "Lets players type any ability scores directly (for IRL dice rolls or imported sheets).",
    description: "Unlocks unrestricted manual number entry for all 6 ability scores.",
    example: "Enable if your players rolled physical dice at the table and are transcribing them into Foundry.",
    impact: "Off by default to prevent accidental budget/roll bypasses.",
    defaultLabel: "Off",
    category: "Stat Rolls & Rerolls"
  },
  defaultStatMethod: {
    label: "Default Stat Generation Method",
    shortHint: "Which enabled ability score method is pre-selected when a player opens the Creator.",
    description: "Sets the initial tab in Step 2 (Ability Scores) for new drafts. Make sure the chosen method is also checked ON above.",
    example: "Set to '4d6 Drop Lowest' if your table prefers rolling first.",
    impact: "Players can still switch to any other enabled method.",
    defaultLabel: "Point Buy",
    category: "Stat Rolls & Rerolls"
  },
  customRollFormula: {
    label: "GM Custom Roll Formula",
    shortHint: "Foundry dice expression rolled 6 times when GM Custom Roll Formula is enabled.",
    description: "Enter any valid Foundry dice syntax (1x base; auto-scaled in D200 when appropriate). Rolled 6 times to form a stat array.",
    example: "4d6r1kh3 (roll 4d6, reroll 1s, keep highest 3) or 3d6+2.",
    impact: "Only visible to players if 'GM Custom Roll Formula' is checked ON.",
    defaultLabel: "4d6r1kh3",
    category: "Stat Rolls & Rerolls"
  },
  pointBuyBudget: {
    label: "Point Buy Budget",
    shortHint: "Total PF1e point-buy points players can spend (10 Low, 15 Standard, 20 High, 25 Epic).",
    description: "Uses the official Pathfinder 1e Point Buy cost curve (10 costs 0, 14 costs 5, 18 costs 17, 7 refunds -4). In D200 granular mode, intermediate single points interpolate smoothly along this exact curve.",
    example: "15 = Standard Fantasy, 20 = High Fantasy (default), 25 = Epic Fantasy.",
    impact: "Drag higher for stronger starting parties, lower for grittier survival games.",
    defaultLabel: "20 pts",
    category: "Stat Rolls & Rerolls"
  },
  pointBuyMin: {
    label: "Point Buy Minimum (1x Scale)",
    shortHint: "Lowest base ability score allowed before racial modifiers (7 to 10; x10 in D200).",
    description: "Prevents players from dumping stats below your chosen floor to farm extra point-buy points.",
    example: "Default 7 (70 in D200) is official PF1e; raise to 8 (80) or 10 (100) to ban extreme dump stats.",
    impact: "Applies before racial ability modifiers are added.",
    defaultLabel: "7 (70 in D200)",
    category: "Stat Rolls & Rerolls"
  },
  pointBuyMax: {
    label: "Point Buy Maximum (1x Scale)",
    shortHint: "Highest base ability score allowed before racial modifiers (14 to 18; x10 in D200).",
    description: "Caps how high a player can buy a single stat before racial bonuses.",
    example: "Default 18 (180 in D200); lower to 16 (160) to encourage well-rounded characters.",
    impact: "Applies before racial ability modifiers are added.",
    defaultLabel: "18 (180 in D200)",
    category: "Stat Rolls & Rerolls"
  },
  maxStatRerolls: {
    label: "Max Rerolls per Roll Method",
    shortHint: "How many times a player may reroll their stat array per roll method (0 = keep first roll).",
    description: "Limits full-array rerolls independently for each dice method (4d6 Drop, 2d6+6, 3d6, Custom). Setting to 0 locks the very first rolled set.",
    example: "At 2, a player can roll once and reroll up to 2 times if unsatisfied.",
    impact: "Tracked per-draft so players cannot reset rerolls by flipping tabs.",
    defaultLabel: "2 rerolls",
    category: "Stat Rolls & Rerolls"
  },
  standardArrayCsv: {
    label: "Standard Array Values",
    shortHint: "Six comma-separated ability scores on 1x scale (auto-scales x10 in D200).",
    description: "Defines the fixed 6-stat spread offered under the Standard Array option.",
    example: "Default: 15, 14, 13, 12, 10, 8 (becomes 150, 140, 130, 120, 100, 80 in D200).",
    impact: "Must contain 6 numbers separated by commas.",
    defaultLabel: "15, 14, 13, 12, 10, 8",
    category: "Stat Rolls & Rerolls"
  },
  rerollOnlyIfLow: {
    label: "Only Allow Reroll If Array Is Weak",
    shortHint: "Blocks rerolls unless the player's highest rolled stat is at or below your threshold (or total modifiers <= 0).",
    description: "Enforces PF1e's 'hopeless character' reroll rule: players only get to spend a reroll when their rolled set is genuinely below your threshold.",
    example: "With Threshold = 14, a player who rolled a 16 cannot reroll, while someone whose highest stat is 13 can.",
    impact: "Prevents fishing for multiple 18s while still protecting unlucky players.",
    defaultLabel: "Off",
    category: "Stat Rolls & Rerolls"
  },
  rerollMinHighestStat: {
    label: "Weak-Array Threshold (1x Scale)",
    shortHint: "Highest stat at or below which a reroll is permitted when 'Only Allow Reroll If Array Is Weak' is ON.",
    description: "If a player's best rolled ability score is less than or equal to this value (x10 in D200), the reroll button unlocks.",
    example: "Default 14 (140 in D200): any array with no score of 15+ (150+) qualifies for a reroll.",
    impact: "Only active when 'Only Allow Reroll If Array Is Weak' is checked ON.",
    defaultLabel: "<= 14 (140 in D200)",
    category: "Stat Rolls & Rerolls"
  },

  // ── Welcome Screen Tab ──
  enableWelcomeScreen: {
    label: "Show Welcome Screen After Creation",
    shortHint: "Displays your custom multi-slide campaign welcome presentation once a player finishes building their hero.",
    description: "Launches a full-featured Welcome to the World slideshow immediately after a player finalizes their character—great for setting tone, house rules, starting town lore, or table links.",
    example: "Use Slide 1 for Campaign Hook, Slide 2 for House Rules, and Slide 3 for Starting Town.",
    impact: "Click 'Preview Welcome Screen' anytime to test how players will see it.",
    defaultLabel: "On",
    category: "Welcome Screen"
  }
};
