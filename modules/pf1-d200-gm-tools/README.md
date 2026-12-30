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
- **Monster Knowledge (Identify & Audit):** Automates player Knowledge checks on targeted tokens, generates misinformation on failed rolls, and logs a GM Audit breakdown.
- **Homebrew & Bulk Importer + Data Vault:** Adds custom archetypes, favored class bonuses, and crafting rules via form, JSON, table paste, or compendium import, plus world data vault tools.

## Basic Rules
- **Non-Rounding Granular Monster Stats:** Typing any value (for example `DR 17`, `STR 143`, `Fast Healing 14`) keeps the exact value without rounding to multiples of 10.
- **Bottom-Up CR Calculation:** Hit Dice, creature type, abilities, templates, and equipped magical gear each contribute transparently to the final CR estimate rather than forcing a preset CR first.
- **Knowledge Identify:** Checks the targeted creature's type to pick the matching Knowledge skill. Passing thresholds reveal real traits; failures produce plausible fake traits recorded only in the GM Audit dialog.

## Operation
1. **GM Tools & Forge Settings:** Open **GM Suite -> GM Tools & Forge Settings** (or **Configure Settings -> D200 GM Tools: Forge & Identify Settings**) to tune Gear Forge defaults, High-Power D200 mod roll chances, flaw/boon/material sliders, and Monster Identify misinformation thresholds — each with hover hints and clickable `?` Setting Guides.
2. **Identify:** Target a creature token and click **Identify** on the floating HUD. Open **GM Suite -> Last Knowledge Audit** to review what was shown to the player.
3. **Monster Creator:** Open **GM Suite -> Monster Creator** (or click **Edit in Monster Creator** on an existing NPC sheet). Step through basics, stats, abilities, gear, party benchmark, and export directly to the world or a custom bestiary compendium.
4. **Fight Estimator:** Open **GM Suite -> Fight Estimator**, drag actors into the enemy/party lists (or pick from existing actors/tokens), and review combined CR, XP, action economy, and win/KO estimates.
5. **Gear Forge & Hoard:** Open **GM Suite -> Gear Forge & Hoard** (or enable the standalone **Forge** HUD button in D200 Core settings) to roll single items or level-scaled hoards.
6. **Homebrew Importer & Data Vault:** Open **GM Suite -> Homebrew & Bulk Importer** or **Data Vault & Compendiums** to import archetypes, FCBs, or crafting rules and manage persistent world compendiums.
