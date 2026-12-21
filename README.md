# PF1e D200 Master (`pf1-altsheet-reworked`)

A 10x granularity ruleset, procedural Gear Forge, Monster Knowledge & Misinformation engine, and Artisan's Workbench suite for **Foundry VTT v14** and **Pathfinder 1e v12+**.

---

## Core Systems

### 1. 10x Granularity Engine
- Scales d20 checks to `1d200` with 10x BAB, saves, AC, CMD, size modifiers, conditions, and fumble/crit ranges (`1–10` fumble, `191–200` default threat) directly on native PF1e v12 sheets.
- Per-item override flags on Item sheets (`Disable 10x Global`, `Sheet Only`, `Card Only`, custom `10x Fumble Range`).

### 2. Artisan's Workbench (Player Workshop)
- **Inline Sheet Launch Buttons:** Adds a single `⚒️` launch button next to every Craft & Profession skill (`rank >= 1`) on the native PF1e character sheet.
- **Smart Craft & Profession Categories:** Automatically detects PF1e v12 embedded skills (`Craft`, `Profession`, `Spellcraft`) and maps all official PF1e trades and synonyms (Blacksmith, Weaponsmith, Armorsmith, Bowyer, Gunsmith, Alchemy, Poison, Leather/Cobbler, Tailor/Clothing, Carpentry, Jewelry/Glass, Traps/Siege, Scribe/Pottery, Cooking/Provisioner).
- **Have Materials Only Filter:** Instant in-place filter on both the Recipe Bench and Wondrous & Arcane tab showing only blueprints your inventory can currently craft.
- **3-Band Roll Outcomes:**
  - **Clean Success (`MoS ≥ 0` or Nat Boon):** `100%` progress (`150%` Eureka Surge on Nat Boon) and positive quality tiers (`+1` to `+4/+5`).
  - **Marginal / Rough Work (`-50 < MoS < 0`, not Nat Flaw):** `40%` progress, **0 Strikes**, and negative quality tiers (`-1`/`-2`) so low-skill crafters can finish items as genuinely worse `Worn`/`Flawed` gear.
  - **Major Failure (`MoS ≤ -50` or Nat Flaw):** `+1 Strike`, `-15%` progress setback, severe negative tier, and 10x Arcane Backlash on magic enchanting.
- **Per-Stat Independent Roll Variance:** Every individual stat facet (`Hardness`, `HP`, `Weight`, `Crit Threat`, `Crit Mult`, `Armor AC`, `ACP`, `Aetheric Resonance`) rolls independently at completion (blended with shift work) and displays in a single compact completion chat card.

### 3. Self-Craftable Tiered Artisan Tools & Workbench Proximity
- Auto-seeds a persistent **`PF1e D200 Master: Artisan Tools`** world compendium (45 Standard, Masterwork, and Runeforged tools).
- Every Craft & Profession can craft its own tools directly on the Recipe Bench with zero catch-22:
  - **Standard Tool (`DC 130`):** Requires **no tool** to craft. Unlocks standard trade crafting.
  - **Masterwork Tool (`DC 185`, 10+ ranks):** Requires only a **Standard Tool** + refined stock. Grants `+20` check bonus and unlocks **Masterwork** crafting.
  - **Runeforged Tool (`DC 245`, 50+ ranks):** Requires a **Masterwork Tool** + Arcane Residue. Grants `+50` check bonus and `1.25×` speed.
- **Optional Workbench / Region Proximity (OFF by default):** GMs can require characters to stand within range of a tagged Token, Tile, or Foundry v14 Scene Region (Forge, Alchemy Lab, Loom, Arcane Sanctum, etc.).

### 4. Wondrous Items, Rings, Potions, Scrolls, Wands, Rods & Staffs
- **Unified Crafting Speed:** Wondrous, Magic Enchanting, and Mundane crafting all use the same unified formula `((Roll × DC) / Divisor) × RankMastery × Rush × BuffSpeed` (default `1500` Mundane divisor, `300` Magic/Wondrous divisor — both tunable in the GM Control Center!).
- **Smart Numeric Variance Scanner:** Automatically scans crafted Wondrous & Arcane items for numeric `system.changes[]` (e.g. Cloak saves, Belt STR, Boots Stealth, Ring AC), `uses.maxFormula` (charges), container `maxWeight` (Bag of Holding / Haversack capacity), action save DCs, HP, and Weight — rolling independent variance checks inside the completion card!
- **Base PF1e Method (`🔮 Wondrous & Arcane` Tab):** Uses **Spellcraft** (or Craft with *Master Craftsman*) plus matching Item Creation Feats (`Craft Wondrous Item`, `Forge Ring`, `Brew Potion`, `Scribe Scroll`, `Craft Wand/Rod/Staff`) or fallback Spellcraft ranks. DC scales as `150 + (CL × 10)` (`+50` per missing spell prerequisite, `+50` if Rushed for `2×` speed).
- **High-Rank Craft Crossover (`📐 Recipe Bench`):** Once a Craft/Profession discipline reaches **`50+` ranks** (tunable in the GM Control Center), wondrous items that strongly fit that trade (e.g., Boots/Bags for Leather/Cobbler, Cloaks/Robes for Tailor, Rings/Amulets for Jeweler, Potions/Elixirs for Alchemy, Scrolls/Tomes for Scribe, Staffs/Brooms/Instruments for Carpentry) automatically unlock inside that Craft's Recipe Bench!

### 5. Full-Screen D200 & Classic PF1e Character Creator (`🧙 Creator` HUD Button)
- **Auto-Launch for New Players:** Automatically opens on login if a player has no assigned character (GM-toggleable).
- **Permission-Bypass GM Socket Relay:** Enables `"socket": true` so players **without** `ACTOR_CREATE` permission can build and finalize a full PF1e v12 character via the active GM (with an offline pending-approval queue if no GM is online!).
- **9 Guided Steps + Save-Anytime Drafts:**
  1. Identity, Portrait (`FilePicker`), Ruleset Mode (`D200 10x` vs `Classic PF1e`), Starting Level, Alignment, Religion, Appearance & Bio.
  2. Ability Scores (6 GM-restricted methods: Point Buy, 4d6 Drop Lowest, 2d6+6 Heroic, 3d6, Standard Array, Manual).
  3. Compendium Race Browser + Custom Race Builder.
  4. Per-Level Class Progression (advance a class or multiclass at each level, Custom Class Builder, HP rules, Favored Class bonuses, L4/8/12/16/20 ASIs).
  5. Interactive Skill Rank Allocator + Custom Craft/Profession/Perform subskills (directly linked to Artisan's Workbench!).
  6. Feats & Traits Browser + Custom Feat/Trait Builder.
  7. Spells Browser (for caster classes).
  8. Starting Wealth (WBL or GM override) & Starter Kits.
  9. Review, Finalize & **Custom GM Multi-Slide "Welcome to the World" Presentation**.

---

## Pathfinder 1e Crafting Feats, Class Features & Traits Integration

To reward crafter builds without allowing multiplicative infinite-gold exploits, PF1e abilities are automatically detected on the actor and **annotated directly on each ability's Item Sheet** as well as inside the Workshop's **`📖` Reference Guide**.

| PF1e Ability / Feat / Trait | Source | Scope | 10x D200 Workshop Effect |
|---|---|---|---|
| **Instant Alchemy** | Alchemist 18 | Alchemy & Poison | `+0.65×` speed, `+5` Nat Boon range (supersedes Swift Alchemy) |
| **Swift Alchemy** | Alchemist 3 | Alchemy & Poison | `+0.35×` speed |
| **Master Alchemist** | Feat | Alchemy & Poison | `+20` check, `+0.50×` speed, `+5` Nat Boon range |
| **Alchemist Class** | Class | Alchemy & Poison | `+0.15×` speed specialization |
| **Arcane Builder** | Wizard Discovery | Magic & Wondrous | `+0.25×` speed |
| **Master Craftsman** | Feat | All Trades, Magic & Wondrous | `+15` check, `+1` Strike tolerance, unlocks Magic & Wondrous crafting via Craft/Profession |
| **Forgemaster / Runeforger** | Cleric Archetype | Metalwork & Magic | `+20` check, `+0.35×` speed, `+1` Strike tolerance, `-10` Arcane Backlash |
| **Soul Forger / Master Armorer** | Magus / Fighter | Metalwork & Magic | `+0.25×` speed, `+1` Strike tolerance, `+5` Nat Boon range |
| **Cooperative Crafting / Valet Familiar** | Feat / Familiar | All Trades & Magic | `+20` Aid Another check bonus, `+0.35×` speed |
| **Signature Skill (Craft) / Prodigy** | Feat | All Trades | `+0.25×` speed, `+5` Nat Boon range |
| **Dwarven Craftsman / Master Tinker** | Racial Trait | Metalwork, Jewelry, Traps, Firearms | `+0.15×` speed |
| **Hedge Magician / Spark of Creation / Eldritch Smith** | Trait | All Trades & Magic | `-5%` GP Sink cost (when GM Gold Sink is enabled) |
| **Craft Wondrous / Forge Ring / Rod / Staff / Wand** | Item Creation Feat | Wondrous & Arcane | Unlocks base Spellcraft creation & grants `+0.15×` speed |
| **Brew Potion / Scribe Scroll** | Item Creation Feat | Potions & Scrolls | Unlocks consumable creation & grants `+0.20×` speed |

### Default Anti-Abuse Stacking Caps (All Tunable by GM)
- **Additive Ability Speed Bonus:** Capped at **`+1.50×`** (`2.50×` total from abilities).
- **GP Sink Cost Discount:** Capped at **`-15%`** max.
- **Extra Strike Cushion:** Capped at **`+2`** strikes max.
- **Expanded Nat Boon Range:** Capped at **`+10`** (widens `191–200` down to `181–200` max).

---

## GM Workshop Control Center (`⚙️` Button)
Every subsystem can be toggled, tuned, or reset from the scrollable **GM Workshop Control Center**:
1. **Master Feature Toggles:** Independent Variance Rolls, 3-Band Rough Work, Flaws/Boons, PF1e Class/Feat Integration, Wondrous Crafting & Crossover, Raw Crafting Gold Sink.
2. **Shift Increments & Speed Tuning:** 1h / 4h / 8h / 56h toggles, Mundane Divisor, Rank Mastery Cap, Magic & Wondrous GP/hr, Rough Work Margin & Progress %, Eureka Speed Multiplier, Independent Roll Weight %.
3. **DCs & Degrees of Success:** MoS/MoF tier steps, Simple/Martial/Exotic DCs, Standard/Masterwork/Runeforged Tool DCs.
4. **Magic, Wondrous & Backlash:** Enchanting compounding DC parameters, Wondrous Base DC / CL Step / Missing Prereq Penalty / Craft Crossover Min Rank, Backlash Severity & Hardness Soak.
5. **Failure Tolerance & Limit-Breaks:** Strikes vs. Zero-Progress Ruin, Fixed vs. Dynamic strikes, Limit-Break min rank & daily uses.
6. **PF1e Ability Stacking Caps & Individual Toggles:** Cap sliders plus per-ability enable/disable checkboxes.
7. **Artisan Tools & Station Proximity:** Require tools, enforce tiered tools, require nearby station, station range, canvas station tagger, and Artisan Tools compendium seeder.
8. **Source Compendiums:** Per-discipline equipment packs and Wondrous & Arcane packs.
