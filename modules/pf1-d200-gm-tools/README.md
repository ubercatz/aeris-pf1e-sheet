# D200 GM Tools

GM prep, monster building, encounter estimation, loot generation, monster identification, and homebrew importing for **D200 Core** (Foundry VTT `v14.371` + PF1e `v12.1`).

## Install Manifest URL
```
https://raw.githubusercontent.com/ubercatz/aeris-pf1e-sheet/main/modules/pf1-d200-gm-tools/module.json
```

## Requirements
- System: `pf1` (`>= 11.11`, verified `12.1`)
- Module: **D200 Core** (`pf1-altsheet-reworked >= 4.0.0`)

## Included Features
- **Monster Creator:** 7-step GM wizard for creating D200 or classic 1x monsters with non-rounding granular stats, class levels, templates, special abilities, humanoid/monster gear outfitting, live CR breakdown, live party benchmarking, token updates, and export to an unlocked compendium.
- **Fight Estimator:** Encounter difficulty simulator comparing any group of enemies (drag-and-drop actors, tokens, or manual picks) against live PC actors or a simulated party.
- **Procedural Gear Forge & Hoard Builder:** Generates single enchanted/material/variance items or full level-appropriate treasure hoards, with an optional GM toggle and % chance to roll rare **High-Power D200 Combat Modifiers** (Conversion, `% DR`, Penetration, Smooth Fortification, or Leech).
- **Monster Knowledge (Identify, Category Recall, Party Dossiers & GM Audit):**
  - **PF1e v12 Deep Taxonomy & Trait Scanner:** Reads `actor.race.system.creatureTypes`, racial Hit Dice classes, traits feats, and name fallbacks across all 13 official PF1e creature types (with GM per-type Knowledge skill overrides). Parses PF1e v12 structured DR (`amount`, `types`, `operator`), Energy Resistances (`eres`), Damage/Condition Immunities (`di`/`ci`), Vulnerabilities (`dv`), SR, Fast Healing/Regeneration + bypasses, Special Attacks/Qualities, Spells & SLAs, D200 Core Combat Modifiers (`% DR`, Conversions, Fortification, Penetration, Leech), and clean HTML-stripped description snippets (automatically redacting GM `<section class="secret">` blocks).
  - **Interactive Player Category Recall:** Passing checks unlock `1 + floor((Roll - DC) / 50)` (`5` in 1x) category picks across **Weaknesses**, **Defenses & Immunities**, **Special Attacks**, **Spells & SLAs**, **Combat Profile**, and **Ecology & Lore** (or auto-prioritize if disabled).
  - **PF1e Untrained Cap, Monster Lore & Retry Lock:** Enforces the PF1e untrained Knowledge cap (`<= DC 100` / `10` in 1x, automatically bypassed by Bardic Knowledge / Lore Master / Loremaster), automatically detects Inquisitor **Monster Lore** (`+WIS`), and optionally enforces **1 Attempt per Creature** per character (resettable from the GM Audit window).
  - **CR-Aware Misinformation:** Failures by `>= idMisinfoStep` synthesize CR-calibrated fake AC, HP, DR, elements, and saves — indistinguishable from real cards under Blind GM Rolls.
  - **Persistent Shared Party Dossiers & Dark GM Audit:** Every successful identification automatically appends unlocked intel to the party's shared **Creature Dossier** (`GM Suite -> Party Monster Dossiers` or the **Dossier** button on Identify cards). GMs can inspect truth-vs-claim in the dark-themed **Knowledge Audit** window, push extra categories to the dossier in 1 click, attach custom GM lore notes, or reset a character's retry lock.
- **Homebrew & Bulk Importer + Data Vault:** Adds custom archetypes, favored class bonuses, and crafting rules via form, JSON, table paste, or compendium import, plus world data vault tools.

## Basic Rules
- **Non-Rounding Granular Monster Stats:** Typing any value (for example `DR 17`, `STR 143`, `Fast Healing 14`) keeps the exact value without rounding to multiples of 10.
- **Bottom-Up CR Calculation:** Hit Dice, creature type, abilities, templates, and equipped magical gear each contribute transparently to the final CR estimate rather than forcing a preset CR first.
- **Knowledge Identify:** Resolves exact PF1e v12 creature type (`Undead -> Religion`, `Dragon -> Arcana`, `Outsider -> Planes`, etc. — with GM overrides) and calculates rarity-scaled DC (`Common 50` / `Standard 100` / `Rare 150` + `CR * idDcPerCr`). Passing thresholds grant interactive category reveals saved to the Party Dossier; severe failures produce CR-calibrated plausible fake traits recorded only in the GM Audit dialog.

## Operation
1. **GM Tools & Forge Settings:** Open **GM Suite -> GM Tools & Forge Settings** (or **Configure Settings -> D200 GM Tools: Forge & Identify Settings**) to tune Gear Forge defaults, High-Power D200 mod roll chances, flaw/boon/material sliders, Identify rarity/CR DCs, Untrained Cap, Retry Lock, Interactive Category Picker, and per-creature-type Knowledge Skill Overrides — each with hover hints and clickable `?` Setting Guides.
2. **Identify & Party Dossiers:** Target a creature token and click **Identify** on the floating HUD. On a pass, choose which tactical categories to recall; unlocked intel saves automatically into the shared **Party Monster Dossier** (clickable on every card or under **GM Suite -> Party Monster Dossiers**). Open **GM Suite -> Last Knowledge Audit** to review truth-vs-claim, push extra categories/custom GM lore to the dossier, or reset a player's retry lock.
3. **Monster Creator:** Open **GM Suite -> Monster Creator** (or click **Edit in Monster Creator** on an existing NPC sheet). Step through basics, stats, abilities, gear, party benchmark, and export directly to the world or a custom bestiary compendium.
4. **Fight Estimator:** Open **GM Suite -> Fight Estimator**, drag actors into the enemy/party lists (or pick from existing actors/tokens), and review combined CR, XP, action economy, and win/KO estimates.
5. **Gear Forge & Hoard:** Open **GM Suite -> Gear Forge & Hoard** (or enable the standalone **Forge** HUD button in D200 Core settings) to roll single items or level-scaled hoards.
6. **Homebrew Importer & Data Vault:** Open **GM Suite -> Homebrew & Bulk Importer** or **Data Vault & Compendiums** to import archetypes, FCBs, or crafting rules and manage persistent world compendiums.
