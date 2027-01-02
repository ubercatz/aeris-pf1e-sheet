# Vitals

Standalone Foundry VTT (`v14.371` + PF1e `v12.1`) module for localized body-region health, an integrated worn gear panel, called shots, optional armor/item trauma rules, and threshold event triggers. Works in classic 1x PF1e and automatically bridges 10x scaling when **D200 Core** is active.

## Install Manifest URL
```
https://raw.githubusercontent.com/ubercatz/aeris-pf1e-sheet/main/modules/pf1-vital-anatomy/module.json
```

## Requirements
- System: `pf1` (`>= 11.11`, verified `12.1`)
- Standalone — no required module dependencies. *(Internal ID: `pf1-vital-anatomy`.)*

## Basic Rules
- **Overlapping Region Health Pools:** Each region gets a fixed percentage of base max HP instead of splitting total HP into slices:
  - Torso: `60%`
  - Each Leg: `35%`
  - Each Arm: `30%`
  - Head: `25%`
  - Optional anatomy regions (Wings, extra Arms/Legs/Heads) follow the same percentages.
- **Untargeted Damage:** Reduces general HP and proportionally lowers each intact region's current max HP cap without directly crippling limbs.
- **Targeted Called Shots & Critical Aim (`-1x`):** Selected during an attack roll. A hit applies damage to both general HP and the targeted region. On a confirmed **Called Shot Critical Hit** (`x2+`), the attacker may take full crit damage OR trade **`-1x` Critical Multiplier** (`x3 -> x2`, `x2 -> x1`) to strike a precision sub-target on that limb (**Head:** Eye/Ear/Neck · **Arm:** Hand · **Torso:** Abdomen/Heart · **Leg:** Tendon · **Wing:** Pinion — all customizable, toggleable, and expandable by the GM in the **Afflictions** tab), inflicting a temporary **Critical Affliction** (1-click Fortitude save with Smooth Fortification scaling and optional auto-applied timed Buff) and stamping **`+1 Critical Wound`** (`+5%` incoming damage taken on that region & `-10` D200 / `-1` 1x to that limb's Vitals saves). Accumulating `3` total Critical Wounds triggers **Critical Shock**; `5` triggers **Critical Overload**. Untargeted crits deal normal multiplied damage only.
- **Scaled Debuffs & Trauma Saves:**
  - Minor penalties scale down as a region drops from `100%` toward `25%` of its current max HP.
  - At `0 HP`, the region is crippled (severe penalty).
  - Below `0 HP`, the character rolls a Trauma Saving Throw each round (using death-save/Fortitude bonuses). Passing avoids extra damage that round; failing deals limb trauma damage (default `1d20`, tunable by GM) toward the region's negative floor (default `-100%` of base region max HP, anchored to base max HP so unrelated general damage does not worsen an already broken limb). Reaching the negative floor triggers the final debilitating injury.
- **Healing & Recovery:**
  - Standard healing restores general HP only.
  - Targeted limb healing restores the limb first, with overflow rolling into general HP.
  - Fast healing, regeneration, and rest apply their normal amount to general HP and to each damaged limb (capped at each limb's current max HP).
- **Optional Equipment Trauma (GM Toggleable):**
  - Magic item slot damage chance on limb hits.
  - Sectioned armor HP + hardness per region using a **Dented Helm–style split** (default `50%` damage to limb / `50%` damage to armor, still applying `100%` of armor Hardness to the armor's share — all three independently tunable with GM sliders; broken armor sections lose their AC to that region until repaired and spill overflow damage onto the limb).
  - Hardness-only limb damage reduction.

## Operation
1. **Sheet Panel & Expanded Mode:** Open any actor sheet to use the left-hand Vitals and Worn Gear panel. Click the expand button in the panel header to switch to the full-screen Summary takeover layout.
2. **Equipping Gear:** Drag items onto worn gear slots or click the quick **Equip** button on inventory rows. Equipped items move from the inventory list into the Vitals gear slots while keeping all PF1e bonuses active.
3. **Editing HP & Damage:** Click any region's current HP value (or General HP) to edit directly without forcing a damage/heal card, or use the region Damage / Heal buttons.
4. **Called Shots:** Select a target body region in the attack dialog before rolling; use the resulting chat card button to apply damage to that region on hit.
5. **Themes, Full-Sheet Skinning, Custom Art & Triggers:** Open the settings button in the Vitals panel (or **Configure Settings -> Vitals -> Open GM Control Center** — every setting includes live sliders and a clickable `?` plain-English Setting Guide, working identically with or without D200 Core) to:
   - Choose **`Basic`** (Native PF1e articulated oak & bronze mannequin), **`Anatomical`** (clinical medical plate with diagnostic grid), **`Cyberpunk`** (holo-biometric with scanlines and neon framing), or **`Gothic`** (old stone chapel carved effigy with ornate gothic borders), toggle Dark/Light mode, and customize colors/lighting.
   - Set **Full-Sheet Theme Scope** to `Vitals Panel Only`, `Full Character & NPC Sheets`, or `Full Sheets + Item Sheets & D200 Windows`.
   - Download the overlay alignment template to plug in custom body art.
   - Add Triggers that activate buffs, items, macros, healing, or damage whenever a region crosses a threshold or a combat event fires.
   - Toggle limb immunity or custom anatomy regions per creature.
