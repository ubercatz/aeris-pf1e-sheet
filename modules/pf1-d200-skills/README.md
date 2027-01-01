# D200 Skills

Artisan crafting, trade disciplines, alchemy, calligraphy, wands/staves, venomcraft, monster harvesting, item salvage, and merchant shops for **D200 Core** (Foundry VTT `v14.371` + PF1e `v12.1`).

## Install Manifest URL
```
https://raw.githubusercontent.com/ubercatz/aeris-pf1e-sheet/main/modules/pf1-d200-skills/module.json
```

## Requirements
- System: `pf1` (`>= 11.11`, verified `12.1`)
- Module: **D200 Core** (`pf1-altsheet-reworked >= 4.0.0`)

## Included Features
- **Artisan Workshop:** Downtime crafting, enchanting, repair, **Rework / Reforge**, **1-Shift Quick Craft**, and salvage workbench with smart discipline routing (Armorsmith, Weaponsmith, Alchemy, Calligraphy, Woodcraft/Wands/Staves, Venomcraft, Leatherworking, Jewelcraft, Clothing, etc.).
- **Universal Item Rework / Reforge:** Re-roll specific variance facets on existing gear across every trade (Reforge, Re-Temper, Re-Attune, Re-Core, Re-Distill, Re-Illuminate, Refine Toxin) with escalating calibrated DCs, hard rework caps, GP cost, structural/consumable failure risk, and GM per-trade mandatory coupled facets (`player_picks` or `random_coupled`).
- **Objective 1-Shift Quick Craft:** Any craft across any trade whose estimated time fits within the GM hour cap (`4h` default) can be completed in one click while still running **100% full independent facet variance rolls**.
- **Sheet Craft Buttons:** Adds a quick-open hammer button next to ranked Craft and Profession skills on actor sheets.
- **Artisan Tools Compendium:** Auto-seeds a world compendium (`world.aeris-artisan-tools`) with standard and masterwork trade tools.
- **Custom Recipe Editor:** GM editor for overriding DCs, ingredients, materials, and blueprints.
- **Item-Sheet Crafting Effects:** Annotates PF1e feats/class abilities with their workshop effects and adds a GM editor on any item sheet to attach custom crafting modifiers.
- **Monster Harvesting & Quick Harvest:** Post-combat creature harvesting by creature type with **CR-scaled DCs** (`140 + CR x 12`), **Trained Skill Proficiency Gate**, **Size-Based Harvest Capacity** (`1–18` portions), and **Ruining the Harvest** on severe fails/fumbles, plus an optional conditional modifier on attack dialogs for mid-combat material carving.
- **World Resource Nodes:** GM-spawnable scene tokens (`Ore Vein`, `Herb Patch`, `Ancient Timber`, `Arcane Ley-Crystal`, `Venomous Nest`, `Ruin Salvage Cache`) with 5 calibrated DC tiers (`160–410`), richness charge pools (`2–10`), gathering tool & proficiency checks, and collapse on severe failure or fumble.
- **Item Salvage & Disenchant:** Breaks unwanted gear into crafting materials, Arcane Residue, and elemental Catalyst Gems with calibrated DCs (`140 + Enh x 20 + 25 Exotic`, `170 + Tier x 25`), trained proficiency checks, GM-configurable governing skills, and ruin risk on severe fails/fumbles.
- **GM Governing Skill Routing:** GMs can customize which standard PF1e skills (`sur`, `hea`, `spl`, `kar`, `kna`, `kre`, `kdu`, `ken`, `kpl`, `umd`, `app`, `ddv`, etc.) and custom Craft/Profession keywords govern all 14 Workshop trades, all 11 Monster Harvesting creature types, all 6 Resource Node archetypes, and both Salvage & Disenchant modes.
- **Merchant Shops:** GM-managed town vendors selling limited variance-rolled stock.

## Basic Rules
- **Fast Crafting with Roll Variance:** Crafting resolves in short downtime intervals instead of Pathfinder's multi-week pace. Even when completed quickly, each item stage rolls independently against the crafter's skill so stats vary independently (a strong blade can still roll a weak crit or average hardness). Weapon enchantment dice (`Flaming`, `Frost`, `Shock`, `Holy`, etc.) also roll independently from the base `+Enhancement` bonus. Eureka / Tier +4 crafts can optionally roll a rare **High-Power D200 Combat Modifier** (Conversion, `% DR`, Penetration, Smooth Fortification, or Leech — toggleable in GM Workshop Settings).
- **Wondrous Item Variance & `{=value | Label}` Markers:** In addition to structured PF1e `changes`, `uses` (including `1/day` upgrades/downgrades), container capacity, and save DCs, the Wondrous Variance Engine automatically parses item descriptions for uses/day, durations, named bonuses, resistances, DR, SR, distances/speeds, and dice while ignoring Foundry `[[inline rolls]]`, `@UUID` links, and stat-block headers. GMs and recipe authors can also insert collision-free `{=value}` or `{=value | Label}` markers (or click **Auto-Tag `{=Variables}`** in the Recipe Editor) to explicitly control which values roll variance.
- **Gold-Only Mode & Gold Cost Sliders (GM Tunable):** Choose **Materials Only**, **Materials + Gold Cost**, or **Gold-Only Mode** (skips physical material tracking), with separate **Mundane Gold Cost %** (default `33%` / exact `1/3`) and **Magic Gold Cost %** (default `50%` / classic `1/2`) sliders.
- **Self-Documenting GM Settings (`?` Guides & Live Sliders):** Every option in the tabbed GM Workshop Control Center and Harvest/Quick-Carve Rules dialog includes hover hints, click-to-open `?` plain-English explanation popups with examples, and live speed/DC curve previews.
- **Backing Trade + Scaling Spellcraft (Default On):** Spellcraft is not a standalone crafting skill. Crafting any magical item requires both a matching Craft/Profession trade skill (Weaponsmith/Armorsmith for Magic Arms & Armor, Alchemy for Potions, Calligraphy for Scrolls, Woodcraft for Wands/Staves, or matching specialty for Wondrous Items) AND a scaling **Spellcraft rank co-requirement** that rises with enhancement bonus, caster level, or spell level (base & per-tier steps are GM-configurable).
- **Strict PF1e Crafting Feat Mode (Optional GM Toggle):** When enabled, magic item creation checks the actor's feats for the exact PF1e Item Creation Feat (`Craft Magic Arms and Armor`, `Brew Potion`, `Scribe Scroll`, `Craft Wand`, `Craft Staff`, `Forge Ring`, `Craft Rod`, or `Craft Wondrous Item`; honors `Master Craftsman` where applicable).
- **Tools & Workbenches:** Crafting requires the matching trade tools in inventory (masterwork tools for masterwork items). Every discipline can craft its own tools. GMs can optionally require standing within range of a tagged workbench token, tile, or Scene Region.
- **Harvesting & Resource Nodes:** Standard harvesting requires a defeated creature and matching trained proficiency (`-40` untrained, Rare/Careful/Full locked). Harvestable portions scale by creature size (`Fine 1` .. `Colossal 18`), DCs scale with CR (`140 + CR x 12`), and severe failures or fumbles (`1–10`) spoil remaining portions or ruin the corpse/collapse the resource node. Combat Quick Harvest applies a tunable attack penalty for a small chance to carve a reagent on hit.
- **Universal Rework & Coupled Facets:** Reworking an item costs GP (`30%` default), increments its permanent rework cap (`2` default), and escalates DC (`+60` base, `+35` per prior rework, `+25` per extra exposed facet). GMs can set per-trade minimum coupled facets so players cannot risk-free cherry-pick single stats like Crit without exposing another facet simultaneously.
- **Salvage & Disenchant Calibration:** Physical Salvage (`DC 140 + Enh x 20 + 25 Exotic`) and Arcane Disenchant (`DC 170 + max(Enh, ceil(CL/2)) x 25`) enforce trained skill proficiency (`-40` untrained, halved yield, Catalyst Gems & Refined stock blocked) and ruin the item into worthless slag (`0` recovered) on a severe failure (`>= 50` below DC) or Natural Fumble (`1–10`).

## Operation
1. **Players:**
   - Click **Workshop**, **Harvest**, or **Shops** on the floating HUD, or click the hammer icon beside a ranked Craft/Profession skill on your character sheet.
   - Filter recipes by discipline or **Have Materials**, select tools/materials, and roll crafting progress (or click **Quick Craft** on fast crafts <= 4h to roll & claim with full independent variance in one click).
   - Open **Repair, Rework & Salvage -> Rework / Reforge** to re-roll variance facets on unequipped gear.
   - Target a defeated creature OR a spawned **Resource Node** token and click **Harvest** on the HUD (or check Quick Harvest on an attack roll if enabled by the GM).
2. **GMs:**
   - Open **Workshop -> Settings** to tune craft speed, Quick Craft max hours, Rework DCs/caps/per-trade coupled facet counts, Salvage/Disenchant DCs & ruin margin, **Governing Skills for all 14 Workshop Trades & Salvage/Disenchant**, compendiums, PF1e ability caps, and custom recipes.
   - Open **GM Suite -> Harvest & Quick-Carve Tuning** to adjust CR harvest DCs, trained proficiency gates, ruin margins, gathering tools, node DC offset, **Governing Skills for all 11 Creature Types & 6 Resource Nodes**, and Quick Harvest rates.
   - Open **GM Suite -> Spawn Resource Node** to drop interactive Tier 1–5 Resource Node tokens onto the active scene.
   - Open any item sheet -> **Advanced -> GM: Custom D200 Crafting Effects** to grant custom check bonuses, speed multipliers, GP discounts, extra strikes, or boon range.
   - Toggle tool and workbench proximity rules under **Configure Settings -> D200 Core**.
