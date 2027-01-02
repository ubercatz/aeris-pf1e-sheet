# D200 Player Tools

Character creation, guided leveling, favored class bonuses, quirks, and 1PP/3PP content packs for **D200 Core** (Foundry VTT `v14.371` + PF1e `v12.1`).

## Install Manifest URL
```
https://raw.githubusercontent.com/ubercatz/aeris-pf1e-sheet/main/modules/pf1-d200-player-tools/module.json
```

## Requirements
- System: `pf1` (`>= 11.11`, verified `12.1`)
- Module: **D200 Core** (`pf1-altsheet-reworked >= 4.0.0`)

## Included Features
- **Character Creator:** Multi-step full-screen wizard covering starting level, stat generation (point buy, 4d6, heroic, arrays, manual), race, class/multiclass progression, archetypes, feats, traits, spells/powers, skills, starting gear, bio, and portrait.
- **Level-Up Wizard:** Guided level 2-20 progression button injected on owned character sheets. Supports advancing current classes, multiclassing, prestige prerequisites, archetype feature replacement, split ability score increases, HP roll limits, and skill/feat/spell picks.
- **Favored Class Bonuses:** 1PP and 3PP race/class favored class bonus library.
- **Character Quirks:** Optional granular quirks library (toggleable by GM).
- **Content Packs:** Toggleable packs for Paizo Archetypes, Paizo Prestige Classes, Paizo Traits, 3PP Archetypes, Dreamscarred Press Psionics, Path of War, Drop Dead Studios Spheres, and Akashic/3PP classes.
- **Permission-Bypass Submission Relay:** Players without actor-creation permission can still build characters and submit them over socket or offline queue for GM approval.

## Basic Rules
- **Granular Point Allocation & Auto-Synced Background Skills:** Ability score increases and skill ranks can be split into any integer amounts in D200 mode (for example, splitting `+10` ASI across multiple stats). Enabling PF1e's native **Allow Background Skills** setting (or the Creator Rules toggle) automatically activates true two-bucket **Adventure** and **Background** skill pools (`+20`/level in D200, `+2` in 1x), tagging BG skills (`Craft`, `Profession`, `Perform`, `Artistry`, `Lore`, `Appraise`, `Handle Animal`, `Knowledge [Eng/Geo/His/Nob]`, `Linguistics`, `Sleight of Hand`), spending Background points first (with Adventure overflow allowed, and Background points strictly blocked from Adventure skills), and supporting existing custom trade subskills during Level Up.
- **Conflict & Prerequisite Enforcement:** Conflicting archetypes (replacing the same class feature) and unmet feat prerequisites are blocked by default. Players can click the permission request button for one-time GM bypasses, or GMs can relax rules globally.
- **HP Roll Limits:** Level-up HP rolls follow the GM's chosen rule (rolled, average, half+1, max, manual) and restrict rerolls per level. XP requirement checks are toggleable by the GM.

## Operation
1. **Players:**
   - Click **Creator** on the floating HUD (opens automatically on login if a player has no assigned character and the GM left auto-open enabled).
   - Hover over races, classes, archetypes, feats, or traits to preview details.
   - Save drafts at any step and finalize when ready.
   - Open an existing character sheet and click **Level Up** to advance a level.
2. **GMs:**
   - Open **GM Suite -> Creator Rules & Content Packs** (or **Configure Settings -> Character Creator: GM Rules & Welcome Screen**).
   - Every toggle, dropdown, and slider includes hover hints and a clickable `?` plain-English Setting Guide covering starting levels, D200 vs. classic 1x defaults, stat roll methods, point-buy/reroll sliders, starting gold, enabled content packs, banned races/classes/feats, and custom welcome slides.
   - Review and approve pending player submissions from the GM Rules panel.
