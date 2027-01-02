# PF1e D200 — Player's Handbook & Keyword Guide

Welcome to **Pathfinder 1e D200**! If you already know how to play Pathfinder 1e, you already know 90% of this system. This guide explains everything that works differently at our table — using **strict, locked keywords** (similar to Pathfinder 1e traits or Path of Exile 2 mechanics) so you always know exactly how abilities, gear, crafting, and injuries interact.

---

## 1. The D200 Scale in 60 Seconds

Everything from Pathfinder 1e is multiplied by **10** so small, meaningful differences actually matter:

- **Skill checks, attacks, and saves** roll **`1d200`** instead of `1d20`.
- **Damage & Hit Dice** roll true granular dice (`1d8` becomes **`1d80`**, `1d10` becomes **`1d100`**, `2d6` becomes **`2d60`**).
- **Classic bonuses scale by 10:** A `+1` sword is **`+10`**, a `DC 15` save is **`DC 150`**, and `STR 14` is **`STR 140`**.
- **Granularity (No Rounding!):** Crafted items, character quirks, partial injuries, and special loot can grant *any* integer number — like **`+13` attack**, **`DR 17`**, or **`STR 154`**. Nothing gets rounded back to multiples of 10.
- **Natural Threats (Crits):**
  - Classic `20` -> **`191–200`**
  - Classic `19–20` -> **`181–200`**
  - Classic `18–20` -> **`171–200`**
- **Natural Fumble:** Rolling **`1–10`** on `1d200` is a natural fumble (always misses, never triggers a Glancing Blow).
- **Glancing Blow (Optional GM Rule):** Missing a target's AC by a narrow margin (default: within **`15`** below AC on `1d200`, and not a fumble) scores a **Glancing Blow** — dealing reduced base damage (default **`50%`**) with no critical bonus or extra rider effects.

---

## 2. Master Keyword Glossary

Whenever you see these bolded terms on an item, buff, sheet section, or chat card, they **always** mean the exact rule below:

### Combat & Damage Keywords
- **Increased Damage (`%`)**
  Adds a percentage bonus to your outgoing damage of a matching type **before** any Conversion happens. Multiple matching sources **add together** (`+15%` Fire + `+10%` Fire = `+25%` Fire).
- **Converted to (`%`)**
  Changes a percentage of your outgoing damage from one type into another (for example, *Convert 25% of Physical to Fire*).
  - **Lossless:** Total damage never drops from conversion.
  - **Single-Pass Only:** Converted damage **never** converts a second time (Physical -> Fire will *not* then convert Fire -> Cold).
  - **Over 100% Rule:** If your conversions on one type add up to more than `100%` (e.g., `60%` Fire + `60%` Cold = `120%`), they scale down proportionally to `50%` Fire + `50%` Cold.
- **Gain `%` as Extra**
  Adds *bonus* damage of a new type without taking away from the original hit (for example, *Gain 10% of Physical damage as Extra Cold*).
  - By default (**Pre-Conversion**), this calculates off your original Physical damage *before* conversion reduces it. *(Check with your GM if the table uses Post-Conversion instead.)*
- **Damage Taken as (`%`)**
  A defensive conversion on the defender (for example, *25% of Fire damage taken is converted to Cold*). Always happens **before** your Flat DR, Energy Resistance, or `% DR` are checked. Single-pass only.
- **Flat DR / Energy Resistance**
  Standard Pathfinder flat damage reduction (like `DR 50/adamantine` or `Fire Resistance 100`). Always applies **before** `% DR`.
- **Percentage DR (`% DR`)**
  Reduces remaining incoming damage by a percentage **after** Flat DR and Energy Resistance are subtracted.
  - Can protect against `All`, `Physical`, `Elemental`, or a specific type (like `Fire`), and may list a **Bypass** (like `10% Physical DR / Magic` — bypassed by magic attacks).
  - Stacks up to the table cap (default **`50%`** per damage type).
  - Always leaves at least **`1` damage** unless `% DR` reaches `100%`.
- **Penetration (`Flat` or `%`)**
  Ignores a flat amount or percentage of the target's Flat DR/Energy Resistance **and** `% DR` for matching damage types.
- **Smooth Fortification (`%`)**
  Reduces **only the bonus critical hit damage** by a flat percentage instead of Pathfinder's all-or-nothing coin flip (base weapon damage always lands normally). Against **Critical Aim**, `100%` Fortification grants full immunity to Critical Afflictions and Critical Wounds, while partial Fortification also adds a bonus to your Fortitude save against **Critical Afflictions** (default **`0.5x` Fortification** — e.g., `50%` Fortification gives **`+25`** Fort save in D200).
- **Life Leech (`%`) / Temp HP on Hit (`%`)**
  Restores HP or grants Temporary HP equal to a percentage of matching typed damage you deal (click the button on your attack's damage card).
- **Nonlethal**
  Lives **alongside** any damage type (you can deal *Slashing [Nonlethal]* or *Fire [Nonlethal]*). Nonlethal conversion can add or strip the Nonlethal flag without erasing the base damage type.

### Gear & Crafting Keywords
- **Independent Facet Variance**
  Every stat on a crafted or curio item (damage, crit, AC, hardness, HP, enchantment dice, wondrous values) rolls **independently**. A single sword can roll **Masterpiece** damage with **Flawed** durability — inspect every item!
- **Variance Tier Pill**
  Color-coded badge shown on your Inventory tab indicating overall roll percentile:
  - `★` **Masterpiece** (`90–99%`)
  - `◆` **Superior** (`75–89%`)
  - `▲` **Fine** (`55–74%`)
  - `•` **Standard** (`35–54%`)
  - `▼` **Flawed** (`< 35%`)
- **Boon / Eureka (`191–200`) & Flaw (`1–10`)**
  Rolling `191–200` during a crafting shift triggers a **Eureka** surge (`1.5x` progress + bonus quality, and a chance for rare High-Power D200 modifiers if enabled). Rolling `1–10` risks a **Flaw** or **Arcane Backlash**.
- **Backing Trade**
  The physical Craft or Profession skill required to make or enchant an item (e.g., `Craft (Weapons)` for blades, `Craft (Calligraphy)` for scrolls, `Craft (Carpentry)` for wands & staves).
- **Spellcraft Gate**
  Minimum **Spellcraft** ranks required *alongside* your Backing Trade to craft magic gear. Spellcraft alone cannot craft items.
- **Quick Harvest**
  If your GM has enabled or granted you Quick Harvest, you can check a conditional modifier on an attack roll (default `-20` attack) for a small chance to carve a monster reagent mid-combat.
- **Combat Wear Marks & 5-Minute Field Patch** *(Optional GM Rule)*
  When enabled, heavy untargeted hits exceeding Armor Hardness (`+1` Mark), Critical Hits taken (`+2` Marks), and Natural Fumbles (`+2` Weapon Marks) add **Wear Marks** that lock **`3%` of Base Max HP per Mark** off the top of the item's durability bar (red-hatched zone). You cannot heal or edit HP past that locked ceiling until you either click **Patch** (a **5-Minute Field Patch** that temporarily suppresses up to `5` Marks mid-dungeon, snapping back open on a Crit/Fumble) or run a **Full Workshop Repair** in town to permanently clear all Marks (`-> 0`).

### Vitals (Body Region) Keywords
- **General HP**
  Your normal Pathfinder Hit Points. Dropping General HP to `0` / negative follows normal Pathfinder dying rules.
- **Vital Region**
  An individual body part with its own **overlapping** HP pool (`Torso 60%`, `Each Leg 35%`, `Each Arm 30%`, `Head 25%`, plus `Wings 30%` if your character has them).
- **Base Max HP (Region)**
  A region's full-health capacity (`General Max HP × Region %`). This number **anchors your Negative Floor** so taking AoE damage never silently pushes an already-broken limb into amputation.
- **Current Max HP (Region)**
  A region's effective current maximum HP. Drops proportionally as General HP drops.
- **Untargeted Damage**
  Normal attacks and area spells (like *Fireball*). Lowers General HP and lowers every intact region's **Current Max HP** proportionally — softening your limbs without directly crippling them.
- **Targeted Strike (Called Shot)**
  An attack deliberately aimed at a specific Vital Region (taking that region's Called Shot attack penalty). Deals damage to **both** General HP and that specific region.
- **Limb States**
  1. **Intact:** At full Current Max HP (`0` penalties).
  2. **Injured:** Below `100%` of Current Max down to `1 HP`. Minor penalties **ramp up smoothly** as the limb drops from `100%` toward `25%` of Current Max.
  3. **Crippled (`0 HP`):** Severe penalty for that region kicks in immediately.
  4. **Debilitated / Ruined (Negative Floor):** Permanent/severe loss penalty when the limb hits its **Negative Floor** (default `-100%` of **Base Max HP**).
- **Trauma Save**
  Rolled each round a region is below `0 HP` (`DC = 100 + |Negative Limb HP|`). Uses your CON + death-save bonuses (reduced by any active **Critical Wounds**). Passing prevents extra limb damage this round; failing deals limb trauma damage (default `1d20`) closer to the Negative Floor. Receiving healing or stabilization on that limb **auto-passes** the save for the round.
- **Critical Aim (`-1x`)**
  Available **only** when a **Targeted Strike (Called Shot)** confirms a Critical Hit (`x2+`). Right on the chat card, you choose either full critical damage *or* trade **`-1x` Critical Multiplier** (`x2 -> x1`, `x3 -> x2`, `x4 -> x3`) to strike a precision sub-target on that limb (**Head:** Eye, Ear, Neck · **Arm:** Hand · **Torso:** Abdomen, Heart · **Leg:** Tendon · **Wing:** Pinion). Untargeted crits never trigger Critical Aim.
- **Critical Affliction**
  The short-term debuff applied by **Critical Aim**. Click the **Roll Critical Affliction Save** button right on the chat card (`1d200 + Fortitude + Fortification Bonus - Critical Wound Penalties`): passing reduces the duration to **`1` round**; failing rolls full duration (default **`1d4` rounds**) and can automatically apply a timed Buff on your sheet:
  - **Eye:** *Dazzled* (`-10` Atk & Perception)
  - **Ear:** *Deafened* (`-40` Init & Perception, `20%` spell failure)
  - **Neck:** *Struck Windpipe* (`20%` verbal spell failure + `1d20` bleed)
  - **Hand:** *Stung Grip* (`-20` CMD vs. Disarm, `-10` attack with that hand)
  - **Abdomen:** *Sickened* (`-20` Atk/Dmg/Saves/Skills, cannot run or charge)
  - **Heart:** *Winded / Fatigued* (`-20` STR/DEX, cannot run or charge)
  - **Tendon:** *Hamstrung* (half speed, `-20` Acrobatics)
  - **Wing Pinion:** *Clipped Pinion* (`-40` Fly, cannot hover or ascend)
- **Critical Wound**
  A lingering mark stamped onto a region by **Critical Aim** (max `3` per region by default). Each **Critical Wound** makes that wounded region take **`+5%` extra damage** and imposes **`-10`** (`-1` in 1x) on that region's Vitals Trauma & Affliction saves until healed.
- **Critical Shock (`3+` Wounds) & Critical Overload (`5+` Wounds)**
  If your **Total Critical Wounds** across the entire body reach **`3`**, you enter **Critical Shock** (*Fatigued* + `-10` to all Vitals saves). Reaching **`5`** escalates to **Critical Overload** (*Exhausted* + `-20` to all Vitals saves). Healing a wounded limb back to its Current Max HP clears its Critical Wounds (unless your GM uses gritty Rest-only recovery).
- **Overflow Healing**
  Healing aimed at a specific limb restores the limb up to its **Current Max HP**, and any leftover healing rolls straight into your **General HP**.

---

## 3. Combat Order of Operations (Worked Examples)

When you land a hit, damage resolves in this exact sequence:

1. **Roll Base Damage** (with type, e.g., `100 Slashing`).
2. **Apply Outgoing `Increased Damage %`** (additive by type).
3. **Apply Outgoing `Convert %`** (single-pass, lossless).
4. **Apply Outgoing `Gain % as Extra`** (calculated from Pre-Conversion damage by default).
5. **Apply Defender `Smooth Fortification`** (reduces *only* bonus crit damage).
6. **Apply Defender `Damage Taken as %`** (single-pass incoming conversion).
7. **Apply Defender `Flat DR / Energy Resistance`** (reduced by Attacker `Flat` & `% Penetration`).
8. **Apply Defender `% DR`** (after Flat DR/ER, respecting Bypass & Penetration, up to cap, min `1` damage).
9. **Apply Final Damage** -> trigger Attacker **`% Life Leech` / `% Temp HP on Hit`**.

### Example A — Outgoing Conversion & Extra Damage
> You swing a flaming runeblade dealing **`100 Slashing`** base damage. You have **`+20% Increased Slashing`**, **`Convert 25% Physical -> Fire`**, and **`Gain 10% Physical as Extra Cold`**.
> 1. `+20% Increased Slashing` -> **`120 Slashing`**.
> 2. `Convert 25% Physical -> Fire` -> **`90 Slashing` + `30 Fire`**.
> 3. `Gain 10% Physical as Extra Cold` (Pre-Conversion on `120`) -> **`+12 Cold`**.
> - **Result on Chat Card:** **`90 Slashing` + `30 Fire` + `12 Cold`** (`132` total).

### Example B — Incoming Mitigation (Flat DR -> `% DR` -> Fortification)
> An enemy crits you for **`100 Base + 100 Bonus Crit`** (`200 Slashing`). You have **`40% Smooth Fortification`**, **`DR 50/adamantine`** (weapon is steel), and **`20% Physical DR`** (unbypassable).
> 1. `40% Smooth Fortification` cuts *only* the `100` bonus crit by `40%` (`-40`) -> **`160 Slashing`**.
> 2. `DR 50/adamantine` subtracts `50` -> **`110 Slashing`**.
> 3. `20% Physical DR` reduces `110` by `20%` (`-22`) -> **`88 Slashing`** taken.

Where to see your active modifiers on your sheet:
- **Defensive (`Damage Taken as`, `% DR`, `Smooth Fortification`):** Listed on your **Attributes** tab (and bottom Defenses strip).
- **Offensive (`Increased %`, `Convert %`, `Gain Extra %`, `Penetration`, `Leech`):** Listed in dedicated sections on your **Combat** and **Spells** tabs, plus inline tags next to individual weapons and spells.

---

## 4. Character Creation & Leveling Up

- **First Login:** If you don't have an assigned character yet, the **Character Creator** opens automatically (or click **Creator** on the bottom floating HUD).
- **Tooltips Everywhere:** Hover over any race, class, archetype, feat, or trait to preview its full details before picking it.
- **Granular Point Buy & Split ASIs:** In D200 mode, you can fine-tune Point Buy one point at a time (`154` instead of only `150`), split Level 4/8/12/16/20 `+10` ability score increases across multiple stats (e.g., `+7 DEX` and `+3 INT`), and allocate granular skill ranks.
- **Background Skills (If Enabled in PF1e):** Whenever your world enables Pathfinder's **Allow Background Skills** setting, both the Character Creator and Level-Up Wizard automatically show separate **Adventure** and **Background** (`+20`/level in D200) rank pools with `BG` badges and filters. `BG` skills (`Craft`, `Profession`, `Perform`, `Artistry`, `Lore`, `Appraise`, `Handle Animal`, `Knowledge [Eng/Geo/His/Nob]`, `Linguistics`, `Sleight of Hand`) spend your Background pool first and overflow cleanly into Adventure ranks, while Adventure skills only draw from Adventure ranks.
- **Archetype & Feat Rules:** Conflicting archetypes (replacing the same class feature) and unmet feat prerequisites are automatically flagged. If you have a table exception, click **"Ask GM"** right on the locked option.
- **Character Quirks (If Enabled):** Pick or draft a grounded micro-granular natural aptitude (`+2` to `+8`) in Step 6.
- **Leveling Up:** Open your character sheet and click **Level Up** to advance your current class, see exactly what your archetype modifies at that level, or multiclass. *(Hit Die rerolls and XP gates follow your GM's campaign rules.)*

---

## 5. Crafting, Enchanting, Harvesting & Shops

### Opening the Workshop
- Click **Workshop** on the bottom HUD, or click the small tool icon right next to any ranked **Craft** or **Profession** skill on your character sheet's **Skills** tab.
- Only crafting tabs matching your trained skills appear so your screen stays uncluttered.

### Trade Specialization & Magic Crafting
- **Every trade has a clear niche:**
  - `Craft (Weapons)` = weapons & general metalwares
  - `Craft (Armor)` = armor, shields & general metalwares
  - `Craft (Bows)` / `Craft (Firearms)` = ranged weapons & ammo
  - `Craft (Alchemy)` = alchemical gear & **Potions**
  - `Craft (Calligraphy)` = **Scrolls** & Illuminated Scrolls
  - `Craft (Carpentry / Woodcraft)` = wooden gear, **Wands**, and **Staves**
  - `Craft (Poison)` = all poisons & venoms
  - `Craft (Leather / Clothing / Jewelry / Traps / Cooking)` = matching gear & wondrous slots
- **Tools Matter:** Standard crafts require basic artisan tools; masterwork crafts require masterwork tools. **Every trade can craft its own basic and masterwork tools.**
- **Magic Items:** Require both a matching **Backing Trade** AND enough **Spellcraft** ranks for the item's enhancement tier or Caster Level (plus the matching Item Creation Feat if your GM enables **Strict Feat Mode**).
- **Costs:** Depending on your GM's setting, crafting uses physical **Materials**, **Materials + Gold**, or **Gold-Only Mode** (default `33%` GP for mundane, `50%` GP for magic).
- **Wondrous & Enchantment Variance:** Both weapon enchantments (`Flaming`, `Frost`, etc.) and Wondrous Item effects (uses/day, durations, bonuses, save DCs, ranges) roll independent variance!
- **1-Shift Quick Craft:** Whenever an item's estimated craft time fits within your GM's Quick Craft cap (`4 hours` by default), a **Quick Craft** button appears beside Start Project on any craft station — deducting materials, rolling the shift, and running **100% full independent facet variance** in one click!
- **Universal Item Rework / Reforge:** Open **Repair, Rework & Salvage -> Rework / Reforge** to re-roll specific variance facets on unequipped gear across any trade (`Reforge`, `Re-Temper`, `Re-Attune`, `Re-Distill`, etc.). Reworks carry a hard cap (`2` per item default), GP cost (`30%`), escalating DCs, and **GM Mandatory Coupled Facets** (so you may have to risk 2+ facets together rather than cherry-picking Crit alone!).

### Harvesting, Resource Nodes, Salvage & Curio Shops
- **Monster Harvesting:** Target a defeated creature and click **Harvest** on the HUD.
  - **Harvest Proficiency:** Trained ranks in the creature's matching skill unlock **Full Field Dress** and **Careful Extraction** (`30+` ranks) plus Rare catalysts; untrained harvesters are limited to **Rushed Grab** (`-40` penalty, halved odds, common drops only).
  - **Size Harvest Capacity & Ruin:** Larger monsters hold more harvestable portions (`Fine 1` up to `Colossal 18`). Missing the DC spoils `1` portion; missing badly (`>= 50`) spoils half remaining portions; a Natural Fumble (`1–10`) ruins the entire corpse!
- **World Resource Nodes:** When your GM drops an **Ore Vein**, **Herb Patch**, **Ancient Timber Grove**, **Arcane Ley-Crystal**, **Venomous Nest**, or **Ruin Salvage Cache** onto the map, target it and click the exact same **Harvest** HUD button! Bring the matching gathering tool (Pick, Sickle, Axe, etc.) and trained skill to avoid penalties and node collapse.
- **Physical Salvage & Arcane Disenchant:** Break unwanted mundane or magic gear down into crafting stock, **Arcane Residue**, and **Elemental Catalyst Gems** right inside the Workshop (`15–30` minutes of downtime).
  - **Proficiency & Ruin Risk:** Salvaging and Disenchanting check your trained governing skill (default Craft/Engineering/Appraise for Salvage, Spellcraft/Arcana/UMD for Disenchant — your GM may customize which skills apply!). Being untrained imposes `-40`, halves yield, and blocks Catalyst Gems & Refined upgrades; missing the DC by `50+` or rolling a Natural Fumble (`1–10`) shatters the item into **worthless slag (`0` recovered)**.
- **Custom Campaign Skills:** Your GM can remap which PF1e skills or custom `Profession (...)` / `Craft (...)` names govern any Workshop trade, creature type, resource node, or salvage/disenchant check — the exact allowed skills are always shown live inside each Workshop, Harvest, and Resource Node window.
- **Merchant Shops:** Click **Shops** on the HUD to browse local vendors. Curio stock is limited and pre-rolled with independent variance — inspect items to hunt for hidden **Superior** or **Masterpiece** rolls!

### Identifying Monsters & Party Creature Dossiers
- **How to Identify:** Target a creature token on the canvas and click **Identify** on the bottom HUD. The system automatically selects the matching Pathfinder Knowledge skill for that creature type (`Religion` for Undead, `Arcana` for Dragons/Constructs/Magical Beasts, `Dungeoneering` for Aberrations/Oozes, `Nature` for Animals/Fey/Plants/Vermin, `Planes` for Outsiders, `Local` for Humanoids — or your GM's campaign override).
- **DCs & Bonus Picks:** Base DC is **`100 + (CR × 10)`** for standard creatures (`50 + CR×10` for common, `150 + CR×10` for rare/unique). Meeting the DC unlocks **`1` Tactical Category**, plus **`+1` additional category for every `50` points** (`5` in 1x) you beat the DC by!
- **Interactive Category Recall:** When you succeed, pick exactly what your character remembers from **Weaknesses & Vulnerabilities**, **Defenses & Immunities** (including D200 `% DR`, conversions, and resistances), **Special Attacks**, **Spells & SLAs**, **Combat Profile**, or **Ecology & Lore** (including clean description snippets).
- **Untrained Knowledge Cap & Class Features:** Following Pathfinder rules, untrained Knowledge checks cannot beat a DC higher than **`100`** (`10` in 1x) unless your character has **Bardic Knowledge** or **Lore Master**. Inquisitors automatically gain their **Monster Lore** (`+WIS`) bonus.
- **Retry Lock & Misinformation:** By default, each character gets **1 identification attempt per creature species** (until the GM resets it or new lore is found). Under Blind GM Rolls, failing badly may feed your character plausible but wrong battle assumptions — trust your scholar carefully!
- **Shared Party Creature Dossier:** Every fact your party successfully uncovers is saved permanently into the shared **Party Creature Dossier**. Click the **Dossier** button on any Identify chat card at any time to review previously discovered monster weaknesses, defenses, lore snippets, and GM notes.

---

## 6. Vitals (Body Regions, Called Shots & Worn Gear)

- **Worn Gear Panel:** Equipping armor, weapons, rings, cloaks, or slotted magic items moves them out of your standard Inventory list into your **Vitals** slots while keeping every PF1e bonus active. Use the **Quick Equip** button on any inventory row to equip in one click.
- **Docked vs. Expanded View:** Toggle between the left-hand sidebar and the full-screen **Expanded Summary** dashboard using the header button — switching between Summary, Combat, and Inventory stays smooth with zero tab jumping.
- **Visual Styles & Dark/Light Mode:** Click the palette/settings controls on your Vitals header to pick your preferred style (**Basic** PF1e mannequin, **Anatomical**, **Cyberpunk**, or **Gothic** chapel), toggle **Light/Dark Mode**, and set personal **Triggers** (e.g., automatically activate a Buff or Macro when an arm drops below 50% or is crippled).
- **Making a Called Shot:** Select a target body region in the attack roll dialog before rolling. On a hit, click the **Apply to Region** button on the chat card to apply damage to both General HP and that region. *(By default, you can make **1 Called Shot per round**, even inside a Full Attack, unless a feat or item grants extra.)*
- **Healing Your Limbs:**
  - Normal healing (like a generic potion or Channel Energy) heals **General HP**, which restores your intact limbs' Current Max HP caps.
  - **Targeted Limb Healing** (click Heal on a region) mends that limb first, and any extra spills into **General HP**.
  - **Fast Healing, Regeneration, and Rest** heal General HP *and* steadily mend every damaged limb at the same rate (capped at each limb's Current Max HP).
- **Direct HP Edits:** Click any region's current HP number (or General HP) on your Vitals panel to adjust it directly without posting a chat card.
- **Optional Sectional Armor (Style B — Dented Helm Split):** If your GM enables Style B Sectional Armor, each body region tracks its own armor section HP. By default, targeted hits split **`50%` directly to your limb** and **`50%` into your armor section** — with your armor's **Hardness** (`100%` by default) reducing the armor's share before durability is lost. If a section breaks (`0 HP`), leftover damage spills onto the limb and that region loses the armor's AC until repaired. *(Your GM can tune the Limb %, Armor %, and Hardness % sliders independently.)*

---

## 7. At-a-Glance Table Cheat Sheet

| Topic | Default Rule (D200 10x) |
| :--- | :--- |
| **Core Roll / Fumble / Threat** | `1d200` · Fumble `1–10` · Threat `191–200` (`20`), `181–200` (`19–20`), `171–200` (`18–20`) |
| **Glancing Blow** | Miss within `15` below AC (not a fumble) -> `50%` base damage, no crit/riders |
| **Damage Pipeline Order** | Base -> `Increased %` -> `Convert %` (1-pass) -> `Gain Extra %` -> `Fortification` -> `Taken as %` -> `Flat DR/ER` -> `% DR` (cap `50%`, min `1`) -> `Leech` |
| **Variance Pills** | `★ 90%+` Masterpiece · `◆ 75%+` Superior · `▲ 55%+` Fine · `• 35%+` Standard · `▼ <35%` Flawed |
| **Vital Region Pools** | Torso `60%` · Legs `35%` · Arms/Wings `30%` · Head `25%` (overlapping pools) |
| **Called Shot Penalties** | Torso `-10` · Arms/Legs/Wings `-30` · Head `-50` (`1/round` default) |
| **Limb Trauma Thresholds** | Minor ramps `100% -> 25%` Current Max · Crippled `0 HP` · Ruined `-100%` Base Max |
| **Critical Aim (`-1x` on Called Shot Crit)** | Trade `-1x` Crit Mult on a confirmed Called Shot crit -> temporary **Critical Affliction** (`1d4` rds) + **+1 Critical Wound** (`+5%` dmg taken & `-10` Vitals saves on that region; `3` total = **Critical Shock**, `5` = **Critical Overload**) |
| **Limb Trauma Save** | `DC 100 + |Negative Limb HP|` · Fail deals `1d20` limb damage · Healing auto-passes round |
| **Monster Identify** | `DC = Rarity (50/100/150) + CR×10` · `+1` category pick per `50` over DC · Untrained cap `DC 100` |
| **Combat Gear Wear (Opt.)** | Hit `> Hard` `+1M` · Crit `+2M` · Fumble `+2M` · `-3%` HP cap/Mark (`17M` = Broken) · 5-Min Patch suppresses `5M` |
