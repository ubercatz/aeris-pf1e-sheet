# PF1e D200 Suite

Foundry VTT (`v14.371`) + Pathfinder 1e (`pf1 v12.1`) modular ruleset and campaign tools built around a 10x granular scale (`1d200` instead of `1d20`).

Install **D200 Core** first, then add any combination of the D200 companion modules you want. **Vitals** is standalone and works with or without D200 Core.

### Documentation
- **[Master Design & Architecture Document](docs/DESIGN.md)** — Full rules specification, locked keyword dictionary, combat order of operations, module boundaries, data schemas, and engineering standards.
- **[Player's Handbook & Keyword Guide](docs/PLAYER_GUIDE.md)** — Spoiler-free, table-ready player rulebook covering D200 math, strict keywords, worked combat examples, crafting, and Vitals.

---

## Modules & Manifest URLs

| Module | Internal ID | Requires | Manifest URL |
| :--- | :--- | :--- | :--- |
| **D200 Core** | `pf1-altsheet-reworked` | `pf1`, `lib-wrapper` | `https://raw.githubusercontent.com/ubercatz/aeris-pf1e-sheet/main/module.json` |
| **D200 Player Tools** | `pf1-d200-player-tools` | `pf1`, `pf1-altsheet-reworked` | `https://raw.githubusercontent.com/ubercatz/aeris-pf1e-sheet/main/modules/pf1-d200-player-tools/module.json` |
| **D200 Skills** | `pf1-d200-skills` | `pf1`, `pf1-altsheet-reworked` | `https://raw.githubusercontent.com/ubercatz/aeris-pf1e-sheet/main/modules/pf1-d200-skills/module.json` |
| **D200 GM Tools** | `pf1-d200-gm-tools` | `pf1`, `pf1-altsheet-reworked` | `https://raw.githubusercontent.com/ubercatz/aeris-pf1e-sheet/main/modules/pf1-d200-gm-tools/module.json` |
| **Vitals** | `pf1-vital-anatomy` | `pf1` (standalone) | `https://raw.githubusercontent.com/ubercatz/aeris-pf1e-sheet/main/modules/pf1-vital-anatomy/module.json` |

---

## 1. D200 Core

**What it does:** Converts Pathfinder 1e to a 10x granular number scale while keeping native PF1e actor and item sheets intact. Also provides the shared compendium cache, data vault, item variance inspector, and the floating HUD dock that companion modules plug into.

### Basic Rules
- **10x Dice & Modifiers:** Standard `1d20` rolls scale to `1d200`, and standard damage/HP dice scale by 10x (for example, `1d8` becomes `1d80`, `1d10` becomes `1d100`).
- **Granular Values:** Ability scores, bonuses, penalties, saves, BAB, AC, DR, and DCs can take any integer value instead of multiples of 10 (for example, `+13` attack, `DR 17`, `DC 145`).
- **Crit & Fumble Thresholds:** A natural `20` threat range (`20`) becomes `191-200`, `19-20` becomes `181-200`, and `18-20` becomes `171-200`. Default fumble range is `1-10` (editable per item).
- **Item Variance:** Crafted, rolled, or vendor-generated items can roll independent stat variance on individual attributes (damage, crit, AC, hardness, HP). Variance indicators appear on inventory rows and inside item sheets.
- **D200 Combat Modifiers (% Damage Increase, Damage Conversion, % DR, Penetration, Fortification, Leech & Glancing Blows):**
  - **`% Damage Increase`, Conversion & Gain Extra `%`:** Supports Outgoing `% Damage Increase` (additive by type, applied before conversion), Outgoing Convert `%`, Outgoing Gain Extra `%` (Pre- or Post-Conversion configurable by GM), and Incoming Damage Taken Convert `%` (applied before Flat DR/ER). Single-pass only; conversions over 100% scale proportionally; Nonlethal coexists alongside any damage type.
  - **Sheet Displays (Theme-Matched):** Active defensive `%` conversions, `% DR`, and Fortification appear on the **Attributes** tab (and bottom Defenses strip); active outgoing `%` damage increases, conversions, gain extra `%`, penetration, and leech appear in dedicated sections on the **Combat** and **Spells** tabs plus inline item tags.
  - **Percentage Damage Reduction (`% DR`):** Applied **after** Flat DR and Energy Resistance. Supports individual damage types and bypass traits (`magic`, `adamantine`, `silver`, `cold iron`, alignments, damage types, or unbypassable). Stacks additively up to a GM-configurable cap (default `50%`, optional multiplicative stacking), with a minimum damage of `1` unless `% DR` reaches `100%`.
  - **Resistance & DR Penetration (`Flat` and `%`):** Ignores flat or percentage portions of target Flat DR/ER and `% DR`.
  - **Smooth Fortification (`% Crit Damage Reduction`):** Reduces bonus critical damage smoothly by a percentage (default cap `100%`) instead of binary coin flips.
  - **`% Life Leech` & `% Temp HP on Hit`:** Heals or grants Temp HP based on typed damage dealt (1-click button on chat card or optional GM auto-apply).
  - **Glancing Blows:** Optional attack-margin rule (default within `15` below AC on d200, not on fumbles) offering reduced partial damage (`50%` default, no crits/riders) on chat cards.
- **Combat Gear Wear Marks & 5-Minute Field Patch (Optional, OFF by Default):** Equipped armor, shields, and weapons accumulate simple **Wear Marks** on qualifying untargeted hits (`> Hardness`, `+1` Mark), Critical Hits taken (`+2` Marks), and Natural Fumbles (`+2` Weapon Marks). Each unpatched Mark locks `3%` of Base Max HP off the top of the item's Current HP ceiling (tunable `%` or Flat HP slider, enforced against *Mending*/sheet edits, shown as a red-hatched zone on Inventory durability bars). Players can use a 1-click **5-Minute Field Patch** to temporarily suppress up to `5` Marks mid-dungeon (snapping back on a Crit/Fumble), while full **Workshop Repair** in **D200 Skills** permanently clears all Marks.
- **Conditions:** Standard PF1e condition modifiers are scaled to 10x automatically.

### How to Operate
1. Install and enable **libWrapper** and **D200 Core** (`pf1-altsheet-reworked`).
2. Open **GM Suite -> D200 Core Rules & Combat** (or **Configure Settings -> D200 Core -> Open Core Control Center**) for the unified tabbed settings panel with live sliders and `?` plain-English Setting Guides covering:
   - **10x Granularity Engine:** Toggle 10x scaling, fractional progression, and small buff scaling (`<10`).
   - **Combat Modifiers & % DR:** Gain Extra % base (Pre vs. Post), `% DR` cap slider (`50%` default) & stacking mode, Smooth Fortification cap slider, Glancing Blows margin & damage % sliders, Leech auto-apply, and incoming mitigation chat notices.
   - **Gear Wear & Patch:** Enable Combat Wear Marks, choose `%` (`3%` default) vs. Flat HP cap reduction per Mark, Hardness gate, Hit/Crit/Fumble Mark sliders, Shield routing priority, Broken threshold, 5-Minute Field Patch suppression cap, Snap-on-Crit, and optional Patch Kit requirement.
   - **Floating HUD:** Per-button visibility controls (`Everyone`, `GM Only`, `Disabled`).
3. **Adding Combat Modifiers to Items/Abilities:** Open any weapon, armor, equipment, buff, feat, class feature, or spell -> **Changes** tab -> **D200 Combat Modifiers** -> click **Add Modifier** or choose a **Quick Preset**. Supports flat numbers or PF1e `@formulas`, bypasses, Nonlethal coexistence, and **Global** vs. **This Item** scope. Outgoing modifiers appear on matching attacks and chat cards; defensive modifiers appear near the actor's Defenses area.
4. **Per-Item Overrides:** Open any item sheet -> **Advanced** tab to set a custom `10x Fumble Range` or disable 10x scaling globally, on sheet only, or on chat rolls only. You can also use inline formula tags: `[nomulti]` / `[nm]`, `[nosheet]` / `[nms]`, or `[nocard]` / `[nmc]`.
5. **Floating HUD:** Appears automatically once at least one companion module registers buttons. Drag the left grip handle to move it; double-click the handle to reset its position.

---

## 2. D200 Player Tools

See [modules/pf1-d200-player-tools/README.md](modules/pf1-d200-player-tools/README.md) for full details.

**What it does:** Full-screen Character Creator, guided Level-Up Wizard (levels 2-20), 1PP/3PP Favored Class Bonuses, optional granular Character Quirks, and toggleable 1PP/3PP Content Packs (Paizo Archetypes, Prestige Classes, Traits, Psionics, Path of War, Spheres, Akashic, and 3PP Archetypes).

### Basic Rules
- **Granular Stat & Skill Allocation:** Supports point buy, rolled arrays, and split ASI points (for example, splitting a `+10` level-4 ASI as `+7 DEX` and `+3 INT`) plus granular skill ranks.
- **Archetype & Feat Validation:** Blocks conflicting archetypes that replace the same class feature and checks feat prerequisites unless the GM allows bypasses or approves a one-time request.
- **HP Roll Limits:** Level-up HP rolls follow the GM's rule (max, average, rolled, or manual) and cap rerolls per level.

### How to Operate
- **Players:** Click **Creator** on the HUD (or let it auto-open on first login without an assigned character). On an existing actor sheet, click **Level Up** to advance or multiclass.
- **GMs:** Open **GM Suite -> Creator Rules & Content Packs** (or Module Settings) to set starting level, allowed stat methods, reroll caps, XP checks, enabled content packs, race/class/feat bans, pending player submissions, and custom welcome slides.

---

## 3. D200 Skills

See [modules/pf1-d200-skills/README.md](modules/pf1-d200-skills/README.md) for full details.

**What it does:** Artisan Workshop, discipline-specific Craft and Profession tools, Alchemy/Calligraphy/Wand/Venom registries, custom recipe editor, sheet craft buttons, item-sheet crafting effect modifiers, Monster Harvesting and combat Quick Harvest, Item Salvage/Disenchant, and Town Merchant Shops.

### Basic Rules
- **Fast Downtime Crafting with Independent Variance:** Items progress in short downtime intervals rather than weeks. Every crafting stage rolls independently against the crafter's skill, so an item can roll high on one stat and average or flawed on another — including independent variance on weapon property dice (`Flaming`, `Frost`, `Holy`, etc.) and Wondrous Item descriptions (via auto-parsing or collision-free `{=value | Label}` markers).
- **Gold-Only Mode & Gold Cost Sliders:** Choose **Materials Only**, **Materials + Gold Cost**, or **Gold-Only Mode** with individual **Mundane Gold Cost %** (`33%` default) and **Magic Gold Cost %** (`50%` default) sliders, plus hover/click `?` Setting Guides on every Workshop and Harvest option.
- **Backing Trade + Scaling Spellcraft (Default On):** Spellcraft is not a standalone crafting skill. All magic item crafting requires a matching Craft/Profession trade skill backed by a scaling Spellcraft rank threshold that increases with enhancement tier, caster level, or spell level.
- **Strict PF1e Crafting Feat Mode (Optional GM Toggle):** Checks the actor's sheet for the exact PF1e Item Creation Feat (`Craft Magic Arms and Armor`, `Brew Potion`, `Scribe Scroll`, `Craft Wand`, `Craft Staff`, `Forge Ring`, `Craft Rod`, or `Craft Wondrous Item`; honors `Master Craftsman` where applicable).
- **Trade Tools & Workbenches:** Trades require matching artisan tools (masterwork tools for masterwork items). Every discipline can craft its own basic and masterwork tools. GMs can optionally enforce proximity to a workbench token, tile, or Scene Region.
- **Harvesting & Salvage:** Standard harvesting works on defeated creatures using creature-type material tables; careful extraction takes extra time for better odds. Combat **Quick Harvest** adds a conditional attack modifier for a small chance to carve a reagent mid-fight. Salvage breaks gear down into crafting materials over time.
- **Merchant Shops:** Vendors stock limited, variance-rolled items players can inspect and purchase.

### How to Operate
- **Players:** Click **Workshop**, **Harvest**, or **Shops** on the HUD, or click the hammer button next to any ranked Craft/Profession skill on your character sheet.
- **GMs:**
  - Open **Workshop -> Settings** to tune crafting speeds, ability stacking caps, compendiums, and custom recipes.
  - Open **GM Suite -> Harvest & Quick-Carve Tuning** to configure harvest DCs, durations, and Quick Harvest chances.
  - Open any item sheet -> **Advanced -> GM: Custom D200 Crafting Effects** to attach workshop bonuses to custom feats, traits, buffs, or tools.
  - Configure tool and station proximity rules under **Configure Settings -> D200 Core**.

---

## 4. D200 GM Tools

See [modules/pf1-d200-gm-tools/README.md](modules/pf1-d200-gm-tools/README.md) for full details.

**What it does:** GM-side creation, prep, identification, and import tools: Monster Creator, Fight Estimator, Procedural Gear Forge & Hoard Builder, Monster Knowledge Identify & Audit, and Homebrew & Bulk Importer.

### Basic Rules
- **Bottom-Up Monster CR:** Stats, HD, special abilities, templates, and equipped gear assemble into a live CR breakdown with zero forced rounding to multiples of 10.
- **Party Benchmarking & Fight Estimator:** Compares any monster or encounter group against live PC actors or a simulated party to estimate combined CR, XP, action economy, hit/save odds, and KO risk.
- **Monster Knowledge (Identify):** Automates Knowledge checks against targeted tokens. Success reveals accurate traits; failure generates plausible misinformation; the GM gets a private Audit record of what was told.
- **Homebrew Importer & Data Vault:** Imports custom archetypes, favored class bonuses, and crafting rules via JSON, table paste, or compendium scan, and manages world compendium backups.

### How to Operate
- **Identify:** Target a token on the canvas and click **Identify** on the HUD. GMs can review the last result via **GM Suite -> Last Knowledge Audit**.
- **GM Suite Menu:** Click **GM Suite** on the HUD to open:
  - **GM Tools & Forge Settings** (live sliders and `?` guides for Gear Forge defaults, High-Power D200 loot chances, and Monster Identify misinformation rules).
  - **Monster Creator** (also accessible from any NPC sheet's **Edit in Monster Creator** button).
  - **Fight Estimator** (drag-and-drop actors or add enemies/party members directly).
  - **Gear Forge & Hoard** (single items or full level-scaled treasure hoards).
  - **Homebrew & Bulk Importer** and **Data Vault & Compendiums**.

---

## 5. Vitals (Standalone)

See [modules/pf1-vital-anatomy/README.md](modules/pf1-vital-anatomy/README.md) for full details.

**What it does:** Localized overlapping body-region HP, an integrated Worn Gear panel (with optional Full-Screen Summary takeover), Called Shots, Armor/Magic Item trauma rules, and threshold/combat event triggers. Works in both classic 1x PF1e and D200 10x mode.

### Basic Rules
- **Overlapping Region Pools:** Each region has a percentage of base max HP (default: Torso 60%, Legs 35%, Arms 30%, Head 25%; optional Wings/extra limbs supported).
- **Untargeted vs. Targeted Damage:** Untargeted damage lowers general HP and proportionally lowers each region's current max HP cap without directly crippling limbs. Targeted called shots damage both general HP and the struck region.
- **Thresholds & Trauma Saves:** Regions scale minor penalties as HP drops, become crippled at `0 HP`, and require a Trauma Saving Throw each round below `0 HP` (failed save deals limb trauma damage toward the region's negative floor, default `-100%` of base region max HP).
- **Healing:** Standard healing restores general HP. Targeted limb healing restores the limb first and overflows into general HP. Fast healing, regeneration, and rest apply normally to general HP and to each damaged limb up to its current max HP.
- **Optional Equipment Trauma:** GM-selectable modes for magic item damage chance, sectioned armor HP/hardness absorption, or hardness-only damage reduction.

### How to Operate
1. Install and enable **Vitals** (`pf1-vital-anatomy`).
2. Open any actor sheet to use the left-hand Vitals & Worn Gear panel, or switch to **Expanded Summary** mode from the panel header.
3. Click any region's current HP value to edit directly, use the Quick Equip buttons in Inventory, or select a target region during an attack roll to make a Called Shot.
4. Use the panel settings button to pick a theme (`Basic` native PF1e mannequin, `Anatomical`, `Cyberpunk`, or `Gothic` old stone chapel), toggle Dark/Light mode, choose Full-Sheet or Global Theme Scope, customize colors, download the custom art overlay template, or configure Triggers (buffs, items, macros, healing, or damage fired on limb thresholds or combat events).
