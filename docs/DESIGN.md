# PF1e D200 Suite — Master Design & Architecture Document

**Target Platform:** Foundry VTT `v14.371` + Pathfinder 1e (`pf1`) `v12.1`
**Repository:** `ubercatz/aeris-pf1e-sheet`
**Suite Versions:** `D200 Core 4.7.0` · `D200 Player Tools 1.2.1` · `D200 Skills 1.7.0` · `D200 GM Tools 1.3.1` · `Vitals 1.10.0`

This document is the **single source of truth** for the PF1e D200 Suite. It defines the design pillars, locked mechanical keywords, exact formulas and defaults, module ownership boundaries, data schemas, and engineering standards across all five modules.

For the spoiler-free, table-ready player handbook, see [PLAYER_GUIDE.md](./PLAYER_GUIDE.md).

---

## 1. Vision, Design Pillars & Explicit Non-Goals

### Why D200 Exists
Standard Pathfinder 1e runs on a `1d20` scale where every `+1` is a massive `5%` swing. That coarse scale makes small situational bonuses, gradual injuries, partial damage conversion, and meaningful gear variance nearly impossible without rounding everything to `0` or `+1`.

The **PF1e D200 Suite** multiplies the numerical resolution by `10x` (`1d20 -> 1d200`, `1d8 -> 1d80`) so Pathfinder's familiar rules gain **granular space** for independent item variance, smooth combat scaling, gradual limb trauma, and expressive character customization — without abandoning native PF1e sheets or compendiums.

### Five Core Design Pillars
1. **True Granularity — Never Round to Multiples of 10:** Scaling by `10x` is pointless if the system snaps numbers back to `10, 20, 30`. Abilities (`143`), DR (`17`), item bonuses (`+12`), monster stats, skill ranks, and HP dice (`1d80`, not `1d8 * 10`) must always preserve exact integer granularity.
2. **Independent Roll Variance Is the Hook:** Gear crafted by players, stocked by curio merchants, or dropped by monsters rolls **each stat independently** (damage, crit, AC, hardness, HP, enchantment dice, and wondrous parameters). A mastercrafted sword can roll razor-sharp damage alongside mediocre durability — never a single flat "good/medium/bad" bucket.
3. **Native PF1e First:** Never replace the PF1e Actor or Item sheet with an unmaintainable custom sheet. Hook cleanly into native PF1e v12 data models, `buffTargets`, Changes, Actions, and sheets so official compendiums and third-party modules keep working.
4. **Strict Module Boundaries:** One lightweight core dependency (`D200 Core`) owns the rules engine and shared UI primitives. Companion modules (`Player Tools`, `Skills`, `GM Tools`) plug into `Core` without tangling into each other. `Vitals` stays **100% standalone** and auto-bridges `10x` only if `D200 Core` is present.
5. **Self-Documenting & Clean UI:** Every GM setting across all five modules carries a hover summary, a clickable `?` plain-English Setting Guide (with examples and tuning notes), and live-readout sliders where continuous values fit. No generic Unicode emojis; bespoke inline monochrome SVGs only, obeying **Icon OR Text** (never both in the same button/pill).

### Explicit Non-Goals (What We Intentionally Do NOT Build)
- **No Custom AppV1 / `.hbs` Character Sheet Replacement:** Excised permanently. All UI builds on native PF1e sheets + Foundry v14 `ApplicationV2` / `DialogV2`.
- **No Roguelike Meta-Progression:** Character Quirks and Gear Variance add grounded RPG texture, not disposable roguelike runs.
- **No Standalone Spellcraft Crafting:** Spellcraft alone never crafts an item; magic crafting always requires a matching Backing Trade unless the GM explicitly toggles the gate off.
- **No Multi-Pass Conversion Loops:** Damage conversion is strictly single-pass so `Physical -> Fire -> Cold -> Force` double-dipping exploits can never happen.
- **No Forced Coupling of Vitals to D200 Core:** `Vitals` must boot, style sheets, track regions, and open its `?` Setting Guides cleanly in a vanilla 1x PF1e world with zero other modules installed.

---

## 2. Canonical Keyword Dictionary (Locked Terminology)

To avoid rule ambiguity at the table (following Pathfinder 1e & Path of Exile 2 keyword discipline), the following terms have **fixed mechanical meanings** across all UI labels, chat cards, setting guides, and code.

### 2.1 Scale & Roll Keywords
| Keyword | Locked Definition |
| :--- | :--- |
| **10x Granular Scale (D200)** | Base die faces (`1d20 -> 1d200`, `1d8 -> 1d80`) and standard 1x PF1e modifiers multiply by `10`, while granular bonuses/penalties can take any integer value (`+1` to `+200+`). |
| **Classic Scale (1x)** | Standard Pathfinder 1e (`1d20`). Every module supports 1x cleanly when D200 Core's 10x toggle is OFF (or when Vitals runs standalone). |
| **Natural Threat** | A natural roll on `1d200` within an item's scaled threat band: `20 -> 191-200`, `19-20 -> 181-200`, `18-20 -> 171-200`. |
| **Natural Fumble** | A natural roll on `1d200` within the fumble band (default `1-10`, editable per item). Never triggers a hit or Glancing Blow. |
| **Glancing Blow** | An attack that misses AC within the GM's **Glancing Margin** (default `15` below AC on `1d200`) and is not a Natural Fumble. Deals partial base damage (default `50%`) with no critical multiplier or rider effects. |
| **Unscaled (`[nomulti]`)** | Inline formula tag or item flag that opts a roll or field out of 10x scaling (`[nm]` all, `[nms]` sheet only, `[nmc]` chat card only). |

### 2.2 Combat Modifier Pipeline Keywords
| Keyword | Locked Definition |
| :--- | :--- |
| **Increased Damage (`%`)** | Additive percentage increase to outgoing damage of a matching type, applied **before** Damage Conversion. Multiple sources of matching Increased Damage add together (`+15% + +10% = +25%`). |
| **Converted to (`%`)** | Single-pass, lossless replacement of a percentage of outgoing damage from one source type into a target type. Conversions never chain into a second conversion. If total outgoing conversion on one type exceeds `100%`, conversions scale down proportionally to sum to `100%`. |
| **Gain `%` as Extra** | Adds bonus outgoing damage of a target type equal to a percentage of a source type without reducing the original damage. GM selects whether it calculates from **Pre-Conversion** (default, PoE style) or **Post-Conversion** damage. |
| **Damage Taken as (`%`)** | Incoming conversion on the defender. Converts a percentage of incoming damage into another type **before** Flat DR, Energy Resistance, and `% DR` are evaluated. Single-pass only. |
| **Flat DR / Energy Resistance** | Standard PF1e flat damage reduction / energy resistance. Always applied **before** `% DR`. |
| **Percentage DR (`% DR`)** | Percentage reduction applied **after** Flat DR/ER, per damage type, with optional **Bypass** traits (`magic`, `adamantine`, `silver`, `coldiron`, alignments, damage types, or `none`/unbypassable). Stacks additively (or multiplicatively if GM configures) up to the GM cap (default `50%`). Minimum damage is `1` unless `% DR` reaches `100%`. |
| **Penetration (`Flat` / `%`)** | Attacker modifier that ignores a flat or percentage share of the target's Flat DR/ER and `% DR` for matching damage types. |
| **Smooth Fortification (`%`)** | Defender modifier that reduces **only the bonus critical hit damage** by a smooth percentage (default cap `100%`), replacing binary crit-negation coin flips. Base hit damage is never reduced by Fortification. When **Vitals** is active, Smooth Fortification also acts as critical effect resistance: `100%` grants full immunity to Critical Aim / Critical Afflictions / Critical Wounds, while partial Fortification grants a GM-tunable Fortitude save bonus (`50%` of Fortification by default: e.g., `50%` Fort -> `+25` Fort save in D200) against Critical Afflictions. |
| **Life Leech (`%`) / Temp HP on Hit (`%`)** | Attacker modifier restoring HP or granting Temporary HP equal to a percentage of matching typed damage dealt (1-click chat card button or optional GM auto-apply). |
| **Nonlethal (Coexisting Flag)** | A damage modifier flag that lives alongside any damage type (e.g. `Bludgeoning [Nonlethal]`, `Fire [Nonlethal]`). Can be converted to/from Lethal independently of the underlying type. |

### 2.3 Crafting, Variance & Economy Keywords
| Keyword | Locked Definition |
| :--- | :--- |
| **Independent Facet Variance** | Rolling separate quality outcomes for each mechanical facet of an item (e.g., Attack/Damage, Crit/Precision, Durability/HP, AC, Enhancement, Property Dice, Wondrous Values) rather than one shared scalar. |
| **Variance Tier (Percentile)** | Normalized `0-99%` quality rating displayed on inventory pills: **Masterpiece** (`★ 90%+`), **Superior** (`◆ 75-89%`), **Fine** (`▲ 55-74%`), **Standard** (`• 35-54%`), **Flawed** (`▼ <35%`). |
| **Boon / Flaw / Eureka** | Special roll events on `1d200` crafting checks: Natural `191-200` triggers a **Boon / Eureka** (`1.5x` progress + bonus quality / optional High-Power D200 Mod); Natural `1-10` triggers a **Flaw** or Arcane Backlash. |
| **Rough Work** | Partial salvageable progress on a mild crafting failure (default within `50` below DC -> `40%` progress at a quality penalty instead of a total strike). |
| **Backing Trade** | A ranked PF1e Craft or Profession discipline physically tied to the item being made (e.g., `Craft (Weapons)` for blades, `Craft (Calligraphy)` for scrolls, `Craft (Carpentry/Woodcraft)` for wands & staves). Required for magic crafting by default. |
| **Spellcraft Gate** | Minimum Spellcraft ranks required *alongside* a Backing Trade to enchant or craft magic items. Scales upward with enhancement tier, caster level, or spell level (`Base 10 + 20/Enh` or `+ 10/CL` in D200). |
| **Strict Crafting Feat Mode** | Optional GM toggle requiring the exact PF1e Item Creation Feat (`Craft Magic Arms and Armor`, `Craft Wondrous Item`, `Brew Potion`, `Scribe Scroll`, `Craft Wand`, `Craft Staff`, `Forge Ring`, `Craft Rod`; honors `Master Craftsman` where applicable). |
| **Gold-Only Mode** | Optional GM crafting mode that bypasses physical reagent/material inventory requirements and deducts crafting GP directly from the actor's coin pouch using separate **Mundane Gold %** (`33%` default) and **Magic Gold %** (`50%` default) sliders. |
| **Variable Tag (`{=value \| Label}`)** | Collision-free inline markup inside Wondrous Item descriptions declaring a roll-variable mechanical value (uses/day, duration, bonus, distance, DC, DR/ER, dice). Never collides with Foundry `[[rolls]]` or `@UUID`. |
| **Quick Harvest** | Optional in-combat conditional attack modifier (`-20` attack in D200) granting a small chance (`20%`, `+15%` on crit, max `2` per target) to carve a creature-typed reagent mid-fight. |

### 2.4 Vitals (Localized Anatomy) Keywords
| Keyword | Locked Definition |
| :--- | :--- |
| **General HP** | Standard PF1e actor Hit Points (`system.attributes.hp`). |
| **Vital Region** | An anatomical zone with its own **overlapping** HP pool derived from a fixed percentage of General Max HP (`Torso 60%`, `Legs 35%`, `Arms/Wings 30%`, `Head 25%`). |
| **Base Max HP (Region)** | Full-health structural capacity of a Vital Region (`Total General Max HP * Region % + bonuses`). Anchors the region's **Negative Floor** permanently so unrelated general damage never makes an already-broken limb easier to sever/ruin. |
| **Current Max HP (Region)** | Effective current HP ceiling of a Vital Region, lowered proportionally as **Untargeted Damage** reduces General HP (`Base Max * (Current General HP / Total General Max HP)`). |
| **Untargeted Damage** | Standard hits and AoEs (e.g., *Fireball*). Reduces General HP and lowers each intact region's **Current Max HP** proportionally, softening limbs without directly crippling them. |
| **Targeted Strike (Called Shot)** | An attack aimed at a specific Vital Region (taking that region's Called Shot Penalty). On hit, deals damage to **both** General HP and the targeted region's current HP. |
| **Limb States** | **Intact** (`100%` of Current Max) -> **Injured** (below `100%` down to `1 HP`; gradual Minor penalty ramps smoothly from `100% -> 25%` of Current Max) -> **Crippled** (`0 HP` to `Negative Floor + 1`; severe penalty) -> **Debilitated / Ruined** (at or below **Negative Floor**). |
| **Negative Floor** | Structural ruin threshold of a region: default `-100%` of **Base Max HP** plus any dying / negative-HP bonuses and PF1e `vitalAnatomyNegFloor*` Changes. |
| **Trauma Save** | Constitution + death-save check rolled each round a limb sits below `0 HP` (`DC = Base DC 100 + |Negative Limb HP|` in D200). Passing prevents extra damage that round (optionally stabilizes); failing deals limb trauma damage (`1d20` D200 / `1d2` 1x) toward the Negative Floor. Healing or stabilizing auto-passes for the round. |
| **Critical Aim (`-1x`)** | Available **only** when a **Declared Called Shot** confirms a Critical Hit (`x2+`). The attacker chooses either full crit damage OR trades **`-1x` Crit Multiplier** (`x2 -> x1`, `x3 -> x2`, `x4 -> x3`) to strike a precision sub-target on that limb (**Head:** Eye/Ear/Neck · **Arm:** Hand · **Torso:** Abdomen/Heart · **Leg:** Tendon · **Wing:** Pinion). Untargeted crits never trigger Critical Aim. |
| **Critical Affliction** | The temporary PF1e debuff (`1d4` rounds on failed Fortitude save; `1` round on pass — rolled directly from a 1-click chat card button and optionally applied as a timed PF1e Buff) inflicted by a **Critical Aim** strike (*Dazzled*, *Deafened*, *Struck Windpipe*, *Stung Grip*, *Sickened*, *Fatigued*, *Hamstrung*, or *Clipped Pinion*). Respects `100%` Fortification (immunity) and partial Smooth Fortification (default `0.5x` Fortification as a Fortitude save bonus). |
| **Critical Wound** | A lingering mark stamped onto a region by **Critical Aim** (default cap `3` per region). Each Critical Wound increases incoming damage taken on that region by **`+5%`** (GM slider `0-25%`) and applies **`-10` in D200 (`-1` in 1x)** to that region's Vitals Trauma & Affliction saves. Clears per GM rule (default: healing the limb to Current Max HP, or Rest / manual cure). |
| **Critical Shock / Critical Overload** | Body-wide cumulative thresholds on **Total Critical Wounds** across all regions (GM toggleable): default **`3+` wounds -> Critical Shock** (*Fatigued* + `-10` D200 to all Vitals saves); **`5+` wounds -> Critical Overload** (*Exhausted* + `-20` D200 to all Vitals saves). |
| **Overflow Healing** | Targeted limb healing restores the limb up to its **Current Max HP**; any leftover healing spills directly into General HP (never stored above Current Max). |
| **Passive Recovery** | Fast Healing, Regeneration, and Rest apply their normal amount to General HP **and** to every damaged Vital Region (capped at each region's Current Max HP), preventing total-HP inflation. |
| **Equipment Trauma Styles** | Optional GM modes: **Style A** (chance-based collateral damage to worn slotted items), **Style B** (Sectional Armor HP pools per region using a Dented Helm–style split — default `50%` Limb / `50%` Armor with `100%` Hardness applied to the armor's share, tunable via independent sliders — plus sectional AC loss when broken), **Style C** (Armor Hardness applied as Limb DR without damaging armor unless sundered). |

---

## 3. Module-by-Module Game Design Specification

### 3.1 D200 Core (`pf1-altsheet-reworked`)
**Role:** Foundation rules engine, combat math pipeline, shared caches/storage, shared `SettingsHelpKit`, Wondrous Variance library, Item Variance Inspector, and Floating HUD Dock.

#### 10x Granularity Engine (`scripts/main.mjs`, `scripts/conditions.mjs`)
- **Dice Scaling:** Intercepts `Roll.prototype._evaluate` via `libWrapper` so `1d20 -> 1d200` and damage/HD dice scale `10x` unless suppressed via `[nomulti]`/`[nm]`, `[nocard]`/`[nmc]`, or item flag.
- **Actor & Item Derivation:** Scales BAB (`bab.value` & `bab.total`), Saves, Ability Modifiers (`pf1.utils.getAbilityModifier`), Action DCs (`pf1.models.components.Action.prototype.getDC`), Skill Ranks, Size Modifiers, and Conditions (`apply10xConditionRegistry()`).
- **Fractional Progression:** Optional PF1e Unchained fractional BAB/Save stacking (default ON) so multiclass fractions convert cleanly into granular D200 integers.
- **Small Buff Protection (`scaleSmallBuffs`):** Automatically scales classic compendium buffs/conditions under `10` by `10x` while leaving granular values `>= 10` untouched.

#### D200 Combat Modifiers Pipeline (`scripts/damage-conversion.mjs`)
Every weapon, armor, equipment, buff, feat, class feature, or spell exposes a **D200 Combat Modifiers** editor on its native **Changes** tab (supports flat values, PF1e `@formulas`, `Global` vs. `This Item` scope, bypass traits, and Nonlethal coexistence).

```mermaid
flowchart TD
    A["1. Base Typed Damage Roll"] --> B["2. Outgoing % Damage Increase (Additive by Type)"]
    B --> C["3. Outgoing Convert % (Single-Pass, Lossless, >100% Scaled)"]
    B -.->|"Pre-Conversion (Default)"| D["4. Outgoing Gain % as Extra"]
    C -.->|"Post-Conversion (Optional)"| D
    C --> E["5. Outgoing Totals + Smooth Fortification (Cuts Bonus Crit Only)"]
    D --> E
    E --> F["6. Incoming Damage Taken Convert % (Single-Pass, Pre-Resistance)"]
    F --> G["7. Target Flat DR / Energy Resistance (Minus Attacker Flat & % Pen)"]
    G --> H["8. Target % DR (Additive to Cap 50%, Respects Bypass & Pen, Min 1 Dmg)"]
    H --> I["9. Final Damage Applied -> Attacker % Life Leech / % Temp HP"]
```

**Default GM Tuning (`D200 Core Rules & Combat` Control Center):**
- `enableDamageConversion`: `true`
- `damageConversionExtraBase`: `"pre"` (`"pre"` | `"post"`)
- `pctDrMaxCap`: `50%` (slider `10-100%`)
- `pctDrStackingMode`: `"additive"` (`"additive"` | `"multiplicative"`)
- `fortificationMaxCap`: `100%` (slider `10-100%`)
- `enableGlancingBlows`: `true`, `glancingBlowMargin`: `15` (d200), `glancingBlowDamagePct`: `50%`
- `autoApplyLeech`: `false` (1-click chat card button by default)

#### Combat Gear Wear Marks & 5-Minute Field Patch (`scripts/gear-wear.mjs`)
- **Opt-In General Degradation (`gearWearConfig.enabled: false` default):** Untargeted combat events apply integer **Wear Marks** onto equipped Armor, Shields, and Weapons:
  - Untargeted Hit exceeding item Hardness (`requireExceedHardness: true`) -> `+1` Armor/Shield Mark (`hitMarks`).
  - Critical Hit taken -> `+2` Armor/Shield Marks (`critMarks`, `critIgnoresHardness: true`).
  - Natural Fumble (`1-10` in D200 / `1` in 1x) -> `+2` Weapon Marks (`fumbleWeaponMarks`).
  - Shield Routing (`shieldPriority`): `armor_first` (default), `shield_first`, `random`, or `both`.
- **Hard Locked Current HP Ceiling:** Each unpatched Mark locks `3%` of Base Max HP (`pctPerMark`, slider `1-15%`) or Flat HP (`flatHpPerMark`, slider `1-50`) off the item's Current HP ceiling (`preUpdateItem` strictly blocks *Mending* or manual HP edits from lifting Current HP above `effectiveCapHp` without patching or clearing Marks). At `3%`/Mark, `17` Marks = `49%` HP (**Broken**, tunable `brokenThresholdPct: 50%`) and `34` Marks = `0%`. Displayed as a red-hatched locked zone on Inventory mini durability bars and Item Sheets.
- **Two-Tier Maintenance Loop:**
  - **5-Minute Field Patch (`patchSuppressMarks: 5`):** 1-click button on Inventory durability bars & Item Sheets that temporarily suppresses up to `5` Marks (`+15%` cap relief) and lifts Current HP to the patched cap (optionally consuming 1 craftable **Field Patch Kit / Whetstone** when `patchRequireKit: true`). Underlying Marks remain intact and snap open on a Critical Hit / Fumble (`patchSnapOnCrit: true`).
  - **Full Workshop Repair (`D200 Skills`):** Permanently clears all Wear Marks (`-> 0`) alongside restoring direct Current HP.

#### Item Variance & Wondrous Variance (`scripts/item-variance-inspector.mjs`, `scripts/wondrous-variance.mjs`)
- Every variance-rolled item writes a structured profile to `flags["pf1-altsheet-reworked"].varianceProfile`.
- Inventory rows display a compact color-coded pill (`★ 92%`, `◆ 78%`, `▲ 61%`, `• 48%`, `▼ 24%`) with a hover breakdown; Item Sheets show a collapsible Roll Variance Strip.
- Wondrous items parse explicit `{=value | Label}` tags first, or fall back to an HTML-safe auto-scanner (skipping `[[...]]`, `@UUID`, HTML attributes, and PF1e Aura/CL/Price headers). Special rules:
  - `1/day` uses upgrade to `2/day` at Tier `+3/+4` and degrade at Tier `-3/-4`.
  - Small durations (`1 minute`, `1 hour`) convert down to finer units (`7 rounds`, `48 minutes`) instead of clamping back to `1`.
  - Distances snap to `5-ft` PF1e grid increments.

---

### 3.2 D200 Player Tools (`pf1-d200-player-tools`)
**Role:** Player onboarding, full-screen Character Creator, guided Level-Up Wizard, 1PP/3PP Content Packs, Favored Class Bonuses, and optional Character Quirks.

- **Permission-Bypass Submission Relay:** Players without Foundry's actor-creation permission can build full characters. Finalization creates the actor via live GM socket or queues it in `user.flags["pf1-altsheet-reworked"].pendingCharacterSubmission` for one-click GM approval.
- **Auto-Open Onboarding:** Optionally launches automatically when a player logs in with no assigned PC, and concludes with a customizable multi-slide **Welcome to the World** presentation.
- **Granular Creation & Level-Up:**
  - True granular Hit Dice (`1d80`, `1d100`, etc.) with GM-capped rerolls (`maxLevelUpHpRerolls`, default `0`) and toggleable XP checks (`requireXpToLevelUp`, default `true`).
  - Independent stat roll/reroll pools per method (4d6 Drop, 2d6+6 Heroic, 3d6, Custom Formula, Standard Array, Point Buy, Manual) with GM-configurable Point Buy Budget (`20` default), Min/Max (`7-18`), reroll cap (`2`), and weak-array threshold (`<= 14`).
  - Granular `+/-1` Point Buy, split Level 4/8/12/16/20 ability score increases (e.g., `+7 DEX / +3 INT`), and granular single-point skill rank allocation.
  - **Auto-Synced Pathfinder Unchained Background Skills (`background-skills.mjs`):** Automatically activates whenever PF1e's native `pf1.allowBackgroundSkills` system setting is ON (or forced via Creator Rules). Enforces strict two-bucket **Adventure** vs. **Background** pools (`+20`/level D200, `+2`/level 1x): BG-tagged skills (`Appraise`, `Artistry`, `Craft`, `Handle Animal`, `Knowledge [Eng/Geo/His/Nob]`, `Linguistics`, `Lore`, `Perform`, `Profession`, `Sleight of Hand`) draw from Background points first and overflow cleanly into Adventure points, while Adventure skills can never dip into Background points. Includes `All / Adventure / Background` filters, `Artistry`/`Lore` creation, and existing trade subskill advancement in the Level-Up Wizard.
  - **Archetype Conflict & Feat Prerequisite Guards:** Blocks stacking archetypes that replace the same feature and validates feat prerequisites, with one-click **"Ask GM"** override requests.
  - **Real Feature Replacement:** Finalizing or leveling strips replaced base class features and attaches archetype abilities cleanly (backed by `world.aeris-archetype-abilities` compendium).
- **10 Modular Expansion Content Packs:** Individually toggleable Paizo 1PP (Archetypes, Prestige Classes, Traits, d20PFSRD 1PP Archetypes) and 3PP / Library of Metzofitz packs (Psionics, Path of War, Spheres of Power/Might, Akashic, 3PP Archetypes), plus automatic detection of installed external Foundry compendiums.
- **Character Quirks (Optional):** 48 grounded micro-granular aptitudes (`+2` to `+8` in D200) across 6 categories; Pick / Draft-3 / Random modes (`1-3` quirks, toggleable OFF).

---

### 3.3 D200 Skills (`pf1-d200-skills`)
**Role:** Artisan Workshop, Discipline Exclusivity, Tiered Tools & Stations, Wondrous/Alchemy/Calligraphy/Wand/Venomcraft crafting, Monster Harvesting, Salvage/Disenchant, and Variance Merchant Shops.

#### Crafting Modes & Economy
1. **Materials Only** (`goldOnlyMode: false`, `deductCraftingGold: false`): Craft strictly from harvested/salvaged/bought physical reagents.
2. **Materials + Gold Cost** (`goldOnlyMode: false`, `deductCraftingGold: true`): Requires physical materials AND deducts crafting GP.
3. **Gold-Only Mode** (`goldOnlyMode: true`): Bypasses physical materials entirely and deducts GP from the actor's pouch using independent sliders:
   - `mundaneGoldCostPct`: default `33%` (exact `1/3` PF1e mundane crafting cost)
   - `magicGoldCostPct`: default `50%` (exact `1/2` PF1e magic crafting cost)

#### Magic Crafting Gates
- **Backing Trade + Scaling Spellcraft (`requireTradeForMagicCrafting: true`):**
  - Spellcraft cannot craft alone. The crafter must hold ranks in a matching trade discipline (`Craft (Weapons/Bows/Firearms)` for weapons, `Craft (Armor/Leather/Clothing)` for armor, `Craft (Alchemy)` for potions, `Craft (Calligraphy/Scribe)` for scrolls, `Craft (Carpentry/Woodcraft)` for wands & staves, or matching slot trade for wondrous items).
  - Required Spellcraft Rank formula (D200 10x; auto-scales `/10` in 1x):
    - Arms & Armor: `Base (10) + (EnhancementTier - 1) * 20` (e.g., `+1 -> 10`, `+2 -> 30`, `+3 -> 50`, `+5 -> 90`).
    - Potions / Scrolls / Wands / Wondrous: `Base (10) + (EffectiveCL - 1) * 10`.
- **Strict Crafting Feat Mode (`requireMagicCraftingFeats: false` default):** When ON, checks the actor's sheet for the exact PF1e Item Creation Feat (honoring `Master Craftsman` for Arms/Armor and Wondrous).

#### Discipline Exclusivity & Trade Map
No catch-all "Blacksmith" skill overrides specialists:
- **Weaponsmith** (`Craft (Weapons)`): Metal/melee weapons + general metalwares (horseshoes, tools).
- **Armorsmith** (`Craft (Armor)`): Metal armor & shields + general metalwares (horseshoes, tools).
- **Bowyer / Fletcher** (`Craft (Bows)`): Bows, crossbows, arrows, bolts.
- **Gunsmith** (`Craft (Firearms)`): Firearms & black-powder ammunition.
- **Alchemy** (`Craft (Alchemy)`): Alchemical items, Potions, Alchemical Infusions, batch yield.
- **Calligraphy / Scribe** (`Craft (Calligraphy)`): Scrolls & Illuminated Scrolls.
- **Woodcraft / Carpentry** (`Craft (Carpentry)`): Wooden gear, Wands, and Staves.
- **Venomcraft** (`Craft (Poison)`): All poisons, venoms, and toxin-adjacent crafting.
- **Leatherworker / Cobbler, Tailor / Clothier, Jeweler, Traps/Engineering, Cooking:** Specialized gear and matching wondrous item slots.
- **Self-Made Tools:** Every trade can craft its own Standard (`DC 130`), Masterwork (`DC 185`, required for masterwork crafts), and Magical (`DC 245`) artisan tools (seeded in `world.pf1-d200-artisan-tools`).

#### Downtime Pacing, Quick Craft, Rework & Independent Facet Variance
- **Shifts & Objective 1-Shift Quick Craft (`enableQuickCraft: true`, `quickCraftMaxHours: 4`):** `1 hr`, `4 hr`, `8 hr`, and `Weekly` shifts (each individually GM-toggleable). Any craft across any trade whose estimated craft time fits within `quickCraftMaxHours` unlocks a one-click **Quick Craft** button that deducts resources, rolls the shift, and executes **100% full independent facet variance rolls** seamlessly in one flow.
- **Independent Stage Rolls:** Even if an item finishes in a single fast shift, pseudo-rolls execute independently for every stat facet (`65%` own roll weight / `35%` project average) so high-skill crafters still produce authentic, varied items — including independent dice variance on weapon properties (`Flaming`, `Frost`, `Holy`) and Wondrous `{=value}` parameters.
- **Universal Item Rework / Reforge (`workshop-rework.mjs`):** Available across every trade (`Reforge`, `Re-Temper`, `Re-Attune`, `Re-Core`, `Re-Distill`, `Re-Illuminate`, `Refine Toxin`) under **Repair, Rework & Salvage -> Rework / Reforge**:
  - **Calibrated Hard DC:** `ItemBaseDc + reworkBaseDcBonus (60) + (Enh/CL Tier * 20) + (priorReworks * 35) + ((exposedFacets - 1) * 25)`.
  - **GM Per-Trade Mandatory Coupled Facets (`reworkMinFacetsByTrade`):** GMs configure a minimum number of facets (`1–4`) exposed simultaneously per trade (in either `player_picks` or `random_coupled` mode) so players cannot risk-free cherry-pick single powerhouse stats like Weapon Crit without risking another facet at higher DC.
  - **Hard Cap & Real Failure Risk:** Capped at `reworkMaxPerItem` (`2` default), costs `reworkCostPct` (`30%` GP), mild failure deals `15%` HP damage, severe failure (`>= 40` below DC) or fumble (`1–10`) degrades exposed facets `-1` tier + `30%` HP damage (and ruins fragile consumables like potions/scrolls/poisons on a fumble).
- **Class Ability Integration:** Official PF1e crafting bonuses (Dwarf, Valet Familiar, Spark of Creation, Forgepriest, etc.) are detected, annotated visibly in the Workshop, and bounded by GM stacking caps (`abilityMaxSpeedBonus: 1.5x`, `abilityMaxGoldDiscountPct: 15%`, `abilityMaxExtraStrikes: 2`, `abilityMaxBoonBonus: 10`). GMs can also attach custom crafting effects directly on any Item Sheet's **Advanced** tab.

#### Harvesting, World Resource Nodes, Salvage & Shops
- **Out-of-Combat Monster Harvesting** (`requireDeadCreature: true`): Creature-type drop tables (`dragon`, `vermin`, `elemental`, `undead`, `fey`, `construct`, `outsider`, `plant`, etc.) with calibrated mid/high-level mechanics:
  - **Calibrated CR-Scaled DC:** `harvestDcBase (140) + CR * harvestDcPerCr (12)` plus `+35` Rare / `+75` Apex premiums.
  - **Harvest Proficiency Gate (`requireHarvestProficiency: true`):** Requires trained ranks (`rank > 0`) in the creature's matching discipline (e.g., `Knowledge (Arcana)/Survival` for Dragons, `Knowledge (Religion)/Heal` for Undead). Untrained characters (`0` ranks) are locked out of Careful Extraction, Full Field Dress, and Rare drops, and take a `-40` penalty with halved drop odds on Rushed Grab. Careful Extraction requires `carefulMinRank` (`30` ranks default).
  - **Size-Based Harvest Capacity:** Persisted portion pool per corpse (`Fine/Dim 1`, `Tiny/Small 2`, `Medium 3`, `Large 5`, `Huge 8`, `Gargantuan 12`, `Colossal 18`). Careful/Rushed consume `1` portion; Full Field Dress consumes `2`.
  - **Ruining the Harvest:** Mild fail spoils `1` portion; severe fail (`>= harvestRuinMargin`, `50` default) spoils half of remaining portions; Natural Fumble (`1–10`) or catastrophic miss (`>= 90`) ruins the entire corpse to `0`.
- **World Resource Nodes (`resource-nodes.mjs`):** 6 node archetypes (`Ore Vein`, `Herb & Botanical Patch`, `Ancient Timber Grove`, `Arcane Ley-Crystal`, `Venomous Nest`, `Ruin Salvage Cache`) spawned via **GM Suite -> Spawn Resource Node** and gathered through the same **Harvest** HUD button:
  - **5 Calibrated Difficulty Tiers:** Tier 1 (`DC 160`) · Tier 2 (`DC 220`) · Tier 3 (`DC 280`) · Tier 4 (`DC 340`) · Tier 5 (`DC 410`) + global `nodeDcOffset`.
  - **Richness Charge Pools:** `Scant (2)` · `Standard (4)` · `Rich (6)` · `Motherlode (10)`.
  - **Tool, Proficiency & Collapse Rules:** Missing gathering tool `-20`, untrained `-40` & rare drops blocked, severe fail ruins half charges, fumble (`1–10`) collapses the entire node.
- **Combat Quick Harvest:** Conditional attack modifier (`-20` attack in D200) for authorized actors (`20%` base chance, `+15%` on crit, max `2` per target).
- **Physical Salvage & Arcane Disenchant (`harvest-salvage.mjs`):**
  - **Downtime:** `15 min` light gear, `30 min` heavy gear, `30 min` arcane disenchanting.
  - **Calibrated DCs (GM-Tunable):** Physical Salvage = `salvageBaseDc (140) + EnhTier * 20` (`+25` for Mithral, Adamantine, or Dragonhide); Arcane Disenchant = `disenchantBaseDc (170) + max(EnhTier, ceil(CL / 2)) * 25`.
  - **Trained Proficiency Gate (`requireSalvageProficiency: true`):** Untrained characters (`0` ranks in the governing Salvage/Disenchant skill) suffer `-40` penalty (`-4` in 1x), halved yield, and cannot recover **Elemental Catalyst Gems**, **Arcane Spillover**, or **Refined** material upgrades.
  - **Ruin Risk (`salvageRuinMargin: 50`):** Mild failure recovers `50%` basic stock; severe failure (`>= 50` below DC) or Natural Fumble (`1–10`) shatters/destabilizes the item into **worthless slag (`0` materials recovered)** while still consuming the item.

#### GM-Configurable Governing Skill Routing (`skill-routing.mjs`)
Every skill-governed subsystem in `D200 Skills` reads from a unified `{ keys, keywords }` rule table so GMs can adapt the suite to any homebrew campaign or custom Profession/Craft list without editing code:
1. **Monster Harvesting (`harvestSkillOverrides` — 11 Creature Types):** Edited under **GM Suite -> Harvest & Quick-Carve Tuning -> Governing Skills**. Each creature type accepts comma-separated PF1e standard skill keys (`sur`, `hea`, `kar`, `kna`, `kre`, `kpl`, `kdu`, `ken`, `spl`, `umd`, etc.) plus custom Craft/Profession sub-skill keywords (e.g., adding `taxiderm, hunter` lets `Profession (Taxidermist)` count as trained for Dragons).
2. **World Resource Nodes (`nodeSkillOverrides` — 6 Node Types):** Edited in the same **Harvest & Quick-Carve Tuning** panel (e.g., add `prospector` to Ore Veins or `forager` to Herb Patches).
3. **Physical Salvage & Arcane Disenchant (`salvageSkillOverrides` — 2 Modes):** Edited under **Workshop Settings -> Stations & Trades -> Governing Skills**. Defaults to `ken, app` + crafting keywords for Physical Salvage and `spl, kar, umd` + arcane keywords for Arcane Disenchant (e.g., add `ddv` to Salvage or `kre` to Disenchant for divine campaigns).
4. **Workshop Craft / Profession Trades (`tradeSkillOverrides` — 14 Disciplines):** Edited in the same **Workshop Settings -> Stations & Trades** panel. Mapping a standard PF1e skill key (e.g., `hea` into Alchemy or `ken` into Traps) automatically surfaces that ranked skill as a selectable discipline inside the Workshop; custom keywords override default `Craft (...)` / `Profession (...)` routing.
- Both dialogs include a **Reset Skill Mappings** button and `?` plain-English Setting Guides.
- **Merchant Shops:** Stock limited variance-rolled curios (`Common`, `Masterwork`, `+1`, etc.) so players can intentionally hunt standout variance rolls.

---

### 3.4 D200 GM Tools (`pf1-d200-gm-tools`)
**Role:** GM prep, bestiary authoring, encounter simulation, procedural treasure, monster identification, and homebrew bulk importing.

- **Monster Creator:** 7-step GM wizard with **zero forced rounding to 10s**, bottom-up transparent CR breakdown (HD, creature type, abilities, templates, class levels, and equipped magic gear), live token editing, live benchmarking against real PC actors, and export to world or custom bestiary compendiums.
- **Fight Estimator:** Drag-and-drop enemy/party builder comparing combined CR, XP, action economy, hit/save probabilities, and KO risk against live PCs or a simulated party.
- **Procedural Gear Forge & Hoard Builder:** Single-item forging and level-scaled treasure hoards with GM-tunable sliders for High-Power D200 Modifiers (`20%` default, OFF by default), Special Materials (`25%`), Flaws (`15%`), Boons (`15%`), Curses, Mythic, and Artifacts.
- **Monster Knowledge (Identify, Category Recall, Party Dossiers & GM Audit):**
  - **PF1e v12 Deep Taxonomy & Trait Scanner (`monster-knowledge-scanner.mjs`):** 5-layer taxonomy resolution (`actor.race.system.creatureTypes` -> racial HD `class` -> traits feats -> legacy field -> name keywords) mapping all 13 official PF1e creature types cleanly (`Undead -> Religion`, `Construct/Dragon/Magical Beast -> Arcana`, `Aberration/Ooze -> Dungeoneering`, `Animal/Fey/Monstrous Humanoid/Plant/Vermin -> Nature`, `Humanoid -> Local`, `Outsider -> Planes`) with full GM per-type Skill Overrides. Deeply parses PF1e v12 structured DR (`{ amount, types, operator }`), Energy Resistances (`eres`), Immunities (`di`/`ci`), Vulnerabilities (`dv`), SR, Fast Healing/Regeneration + bypasses, Special Attacks/Qualities, Spells & SLAs, D200 Core Combat Modifiers (`% DR`, Conversions, Fortification, Penetration, Leech), and clean stripped description snippets with automatic `<section class="secret">` redaction.
  - **Calibrated Rarity DCs, Untrained Cap & Monster Lore:** Base DC scales by rarity (`Common 50` / `Standard 100` / `Rare 150` + `CR * idDcPerCr`, default `10` in D200 / `1` in 1x). Enforces the PF1e Untrained Knowledge Cap (`<= DC 100` unless Bardic Knowledge / Lore Master / Loremaster), auto-detects Inquisitor **Monster Lore** (`+WIS`), and optionally enforces **1 Attempt per Creature** per character.
  - **Interactive Player Category Recall & CR-Aware Misinformation:** Passing checks award `1 + floor((Roll - DC) / step)` interactive category picks across **Weaknesses**, **Defenses & Immunities**, **Special Attacks**, **Spells & SLAs**, **Combat Profile**, and **Ecology & Lore** (or auto-prioritized reveal if toggled off). Failing by `>= idMisinfoStep` synthesizes CR-calibrated fake stats seamlessly under Blind GM Rolls.
  - **Persistent Shared Party Creature Dossiers (`MonsterDossierApp`) & Dark GM Audit (`MonsterKnowledgeAuditDialog`):** Automatically records unlocked intel into the shared world `identifiedDossiers` registry via the GM client hook on Identify cards (safe for non-GM permissions). Players browse known species from any Identify card or **Party Monster Dossiers**; GMs audit truth-vs-claim, 1-click reveal additional categories, append custom GM lore, or reset retry locks.
- **Homebrew Importer & Data Vault:** Form, JSON, table-paste, and compendium importer for custom archetypes, FCBs, and crafting rules, plus persistent world compendium vault management.

---

### 3.5 Vitals (`pf1-vital-anatomy`, Standalone)
**Role:** Localized overlapping body-region HP, Worn Gear container, Expanded Summary sheet takeover, 4 full-sheet visual themes, Called Shots, Armor/Item Trauma, and Universal Triggers.

#### Overlapping Region Pools & Default Debuffs (1x Base; Auto-Scales `x10` in D200)
| Region | Pool % | Called Shot | Minor Peak (Ramps 100% -> 25%) | Crippled (0 HP) | Debilitated (Neg Floor) |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **Torso** | `60%` | `-1` (`-10`) | Fort `-1`, Atk `-1` | Fort `-2`, Atk `-2`, AC `-1` | Fort `-4`, Atk `-4`, AC `-2`, Spd `-50%` |
| **Each Leg** | `35%` | `-3` (`-30`) | Ref `-1`, Acr `-2`, Spd `-15%` | Ref `-3`, Acr `-4`, Spd `-50%` | Ref `-5`, Acr `-8`, Spd `-75%` |
| **Right Arm** | `30%` | `-3` (`-30`) | Atk `-2`, CMD `-1` | Atk `-4`, CMD `-3` | Atk `-6`, CMD `-5` |
| **Left Arm** | `30%` | `-3` (`-30`) | Atk `-1`, CMD `-1` | Atk `-2`, CMD `-2`, AC `-1` | Atk `-4`, CMD `-4`, AC `-2` |
| **Head** | `25%` | `-5` (`-50`) | Will `-1`, Per `-2`, Conc `-2` | Will `-3`, Per `-4`, Atk `-2`, Conc `-4` | Will `-5`, Per `-8`, Atk `-4`, AC `-2`, Conc `-8` |
| **Wings (Opt.)** | `30%` | `-3` (`-30`) | Fly `-3`, Ref `-1` | Fly `-10`, Ref `-2` (Cannot Fly) | Fly `-20`, Ref `-3` |
| **Extra Arm/Leg/Head** | `30/35/25%` | `-3/-3/-5` | Follows matching limb table | Follows matching limb table | Follows matching limb table |

- **Called Shot Action Economy:** Default `Once Per Round` (usable inside a Full Attack; extra shots via feats/items), or GM-selectable `Stacking` (`-2` / `-20` cumulative per extra shot) or `Unlimited`.
- **Critical Aim (`-1x`) & Critical Wounds:** Strictly gated to **Declared Called Shot Critical Hits** (untargeted crits deal normal multiplied General HP damage only). Trading `-1x` Crit Multiplier lets the attacker strike a precision sub-target on that limb (**Eye, Ear, Neck, Hand, Abdomen, Heart, Tendon, Pinion**, plus any GM-added custom afflictions; GMs can enable, disable, edit, add, or remove afflictions from **Vitals GM Control Center -> Afflictions**), applying its temporary **Critical Affliction** (`1d4` rds; 1-click Fort save -> `1` rd + optional auto timed Buff) and stamping **`+1 Critical Wound`** (default `+5%` incoming damage taken on that region, `-10` D200 / `-1` 1x Vitals saves, max `3`/region). Cumulative body-wide totals trigger **Critical Shock** (`3` wounds) and **Critical Overload** (`5` wounds).
- **Trauma Saves:** Triggered below `0 HP`. `DC = Base 10 (100 D200) + |Negative Limb HP|`. Roll uses CON + death-save bonuses + `vitalAnatomyTraumaSave` + any active Critical Wound save penalties. Fail deals `1d20` (D200) / `1d2` (1x) limb damage toward Negative Floor (`-100%` of Base Max HP). Healing or stabilization auto-passes for the round.
- **Equipment Trauma (All Optional, OFF by Default):**
  - **Style A:** Chance-based (`25%`) collateral damage (`50%` of hit before hardness) to worn slotted items in that region (optionally gated to `<= 50%` region HP or attacker feat).
  - **Style B (Dented Helm Sectional Armor Split):** Splits equipped armor into per-region HP pools with three independent GM sliders: **Damage to Limb (%)** (`50%` default), **Damage to Armor (%)** (`50%` default), and **Armor Hardness Applied (%)** (`100%` default — unlike RAW Dented Helm, steel/adamantine Hardness still reduces the armor's share before durability drops; slide to `0%` for RAW ignored hardness or `0%` Limb / `100%` Armor for full ablative plate). If an armor section breaks (`0 HP`), unabsorbed overflow spills into the limb (capped at `100%` of the hit) and that region loses the armor's AC until repaired.
  - **Style C:** Armor Hardness (`100%` default) reduces targeted limb damage without harming armor HP unless sundered.
- **13 Native PF1e `buffTargets`:** Items, Feats, and Buffs natively target `vitalAnatomyNegFloor*`, `vitalAnatomyMaxPct`, `vitalAnatomyMaxFlat`, `vitalAnatomyTraumaSave`, `vitalAnatomyCalledShot`, `vitalAnatomyExtraCalls`, `vitalAnatomyArmorHardnessPct`, and `vitalAnatomyItemWardPct`.
- **4 Full-Sheet Visual Themes (Each with Light & Dark Mode):** `Basic` (native PF1e dark oak & bronze mannequin), `Anatomical` (clinical medical plate), `Cyberpunk` (holo-biometric telemetry), and `Gothic` (old stone chapel & wrought-iron borders), plus a downloadable `600x900` PNG/SVG overlay alignment template and custom color/lighting controls.

---

## 4. Technical Architecture & Engineering Rules

### 4.1 Module Dependency & Bridge Graph
```mermaid
flowchart LR
    PF1["PF1e System v12.1"] --> CORE["D200 Core (pf1-altsheet-reworked)"]
    LIBW["libWrapper >= 1.13.5.1"] --> CORE
    CORE -->|"globalThis.D200Core"| PT["D200 Player Tools (pf1-d200-player-tools)"]
    CORE -->|"globalThis.D200Core"| SK["D200 Skills (pf1-d200-skills)"]
    CORE -->|"globalThis.D200Core"| GM["D200 GM Tools (pf1-d200-gm-tools)"]
    PF1 --> VIT["Vitals (pf1-vital-anatomy) [STANDALONE]"]
    CORE -.->|"Optional Auto-Bridge (10x + SettingsHelpKit)"| VIT
```

### 4.2 Shared Runtime Surfaces
- **`globalThis.D200Core` (exposed by `scripts/main.mjs`):**
  - `CompendiumCache`, `AerisDataVault`, `SettingsHelpKit`, `WondrousVariance`
  - `ItemVariance` (`applyGranularRollVarianceToItem`, `buildVarianceProfile`, `getVarianceVisualMeta`)
  - `DamageConversion` (`evaluateOutgoingDamage`, `evaluateIncomingDamage`, `rollHighPowerD200Modifier`)
  - `registerHudButton`, `registerGmSuiteItem`, `ensureHudVisibilitySetting`, `registerService`, `getService`
  - Static registries (`SPECIAL_MATERIALS`, `WEAPON_ENCHANTMENTS`, `ARMOR_ENCHANTMENTS`, `COMPOUND_FUSIONS`, `LEVEL_LOOT_TIERS`, `MAGIC_GEAR_PRESETS`, etc.)
- **Cross-Module Bridges (`core-bridge.mjs`):** Companion modules use `Proxy` wrappers over `globalThis.D200Core` so ESM load order in Foundry or headless Node tests never throws `undefined` errors.
- **Standalone Vitals Fallback (`vitals-help-kit.mjs`):** Delegates to `globalThis.D200Core?.SettingsHelpKit` if present, and falls back seamlessly to its own identical implementation + CSS when standalone.

### 4.3 Persistent Storage Map (Settings & Flags)
To preserve existing world data across module splits, all D200 suite settings and flags remain namespaced under **`pf1-altsheet-reworked`**, while `Vitals` keeps its own namespace **`pf1-vital-anatomy`**:

| Namespace | Key / Flag | Scope | Owner | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `pf1-altsheet-reworked` | `enable10xGranularity`, `enableFractionalProgression`, `scaleSmallBuffs` | World Setting | D200 Core | Core 10x engine toggles |
| `pf1-altsheet-reworked` | `enableDamageConversion`, `damageConversionExtraBase`, `pctDrMaxCap`, `pctDrStackingMode`, `fortificationMaxCap`, `enableGlancingBlows`, `glancingBlowMargin`, `glancingBlowDamagePct`, `autoApplyLeech`, `showIncomingMitigationCard` | World Setting | D200 Core | Combat Modifiers pipeline |
| `pf1-altsheet-reworked` | `hudVisibility_*` | World Setting | Core + Companions | Per-button HUD visibility (`all`/`gm`/`disabled`) |
| `pf1-altsheet-reworked` | `characterCreatorConfig` | World Setting | Player Tools | Creator rules, packs, bans, roll limits, welcome slides |
| `pf1-altsheet-reworked` | `workshopGmConfig`, `harvestGmConfig`, `customRecipes`, `merchantShops`, `workshopStationConfig` | World Setting | D200 Skills | Workshop, harvest, recipes, stations, shops |
| `pf1-altsheet-reworked` | `forgeSettings`, `forgeCompendiums`, `gmToolsConfig`, `idEnforceBlind`, `idAutomateMisinfo`, `idMisinfoStep`, `idPlayerCategoryChoice`, `idEnforceUntrainedCap`, `idLimitOneAttemptPerCreature`, `idDcPerCr`, `idSnippetMaxChars`, `identifySkillOverrides`, `identifiedDossiers` | World Setting | GM Tools | Forge defaults, Identify/Misinfo/Overrides, Party Dossiers, Monster Creator scale |
| `pf1-altsheet-reworked` | `customArchetypes`, `customFavoredClassBonuses`, `customProperties` | World Setting | Core / GM Tools | Shared homebrew registries |
| `pf1-altsheet-reworked` | `item.flags.*.damageConversions`, `varianceProfile`, `disable10x*`, `fumbleRange`, `customCraftEffects` | Item Flag | Core / Skills | Per-item D200 combat mods, variance, overrides, craft bonuses |
| `pf1-vital-anatomy` | `vitalAnatomyConfig` | World Setting | Vitals | All Vitals rules, themes, colors, lighting, armor/item trauma, global triggers |
| `pf1-vital-anatomy` | `paperDollCollapsed`, `paperDollTheme`, `paperDollLayoutMode`, `paperDollColorMode`, `paperDollThemeScope` | Client Setting | Vitals | Per-user sheet appearance & layout preferences |
| `pf1-vital-anatomy` | `actor.flags["pf1-vital-anatomy"].*` | Actor Flag | Vitals | Region HP states, custom anatomy preset, sectional armor HP, actor triggers |

### 4.4 Mandatory Engineering & UI Rules
1. **Foundry v14.371 + PF1e v12.1 Only:** Vanilla ES modules (`.mjs`), native DOM (`querySelector`, `addEventListener`), `ApplicationV2`, and `DialogV2`. **Zero jQuery, zero AppV1, zero `.hbs` templates.**
2. **Object-Keyed `system.actions`:** In PF1e v12, `item.system.actions` and `_source.system.actions` are Objects keyed by action ID, not Arrays. Always normalize with `Array.isArray(x) ? x : Object.values(x || {})`.
3. **Read-Only DataModel Getters:** `action.critRange` and `action.critMult` are read-only getters on `#<Action>`. Write to `action.ability.critRange` / `action.ability.critMult` via `safeSet()`.
4. **Modern Hooks & APIs:** Use `pf1.models.components.Action` (not `pf1.components.ItemAction`), `renderChatMessageHTML` (not `renderChatMessage`), and `await roll.evaluate()` (never `{ async: true }`). Normalize traits (`Set` / Object / Array / String) before iterating.
5. **Icon OR Text + Zero Generic Emojis:** Never combine an icon and text in the same button/pill. Never use generic Unicode emojis (`⚙️`, `🔥`, `💾`, etc.) in UI chrome or setting documentation — use bespoke inline monochrome SVGs (e.g., `workshop-icons.mjs`, `settings-help-kit.mjs`).
6. **Self-Documenting Settings Standard:** Any new GM setting added to ANY module MUST include an entry in its module's `*_SETTING_DOCS` registry (`label`, `shortHint`, `description`, `example`, `impact`, `defaultLabel`, `category`) and render via `SettingsHelpKit` (or `VitalsHelpKit` in Vitals).
7. **Automated Verification:** Before every release push, run `node --check` on all `.mjs` files and execute all headless verification suites (`test-unified-settings.mjs`, `test-workshop-rules.mjs`, `test-wondrous-variance.mjs`, `test-damage-conversion.mjs`, `test-vital-anatomy.mjs`, `verify-suite-split.mjs`).

---

## 5. Balance Tuning Watchlist & Roadmap

### Active Playtest Watchlist (Things to Observe Live)
1. **Combat Modifier Stacking Ceiling:** Watch high-level combinations of `Increased Damage %` + `Pre-Conversion Gain % as Extra` + `Penetration`. If burst damage spikes too high at Level 10+, switching `damageConversionExtraBase` to `Post-Conversion` or capping `% DR` at `40-50%` is the primary valve.
2. **Crafting Speed vs. Downtime Economy:** Watch whether `mundaneSpeedDivisor: 1500` and `magicSpeedDivisor: 300` let crafters churn items too fast in Gold-Only Mode vs. Materials Mode. Tune via the live sliders in **Workshop -> Settings -> Pacing & DCs**.
3. **Vitals Limb Lethality at Low Levels:** At Level 1-2, a `25%` Head pool has very few HP (`15-25` in D200), meaning a single called shot crit can push directly to negative HP. Observe whether `negativeFloorMultiplier: 100%` and `1d20` failed Trauma Save damage feel tense or too punishing at Level 1-3.
4. **Glancing Blows vs. High-AC Tanks:** Watch whether a `15`-point Glancing Margin (`1.5` AC on 1x) feels rewarding without undermining AC-focused frontline builds.

### Planned Next Milestones
- **Live Suite Audit (v4.6.0 / v1.x):** Full end-to-end live Foundry browser check of all 5 updated GM Control Centers, `?` Setting Guide popups, live sliders, and theme inheritance.
- **Keyword Consistency Audit in UI Strings:** Verify every tooltip, chat card label, and workshop button matches the locked Section 2 Keyword Dictionary verbatim.
- **Wondrous Recipe Library Polish:** Expand GM pre-tagged `{=value | Label}` examples for popular PF1e wondrous items and add quick-filter pills in the Recipe Editor.
- **Automated Release Packaging Check:** Verify GitHub Actions `.github/workflows/release.yml` bundles all new files cleanly across all 5 zip artifacts on every release tag.
