# PF1e Vital Anatomy & Paper Doll

A standalone companion Foundry VTT (`v14+`) + Pathfinder 1e (`v12+`) module that adds:

1. **Docked Left-Hand Paper-Doll Container:** Visually moves equipped weapons, armor, shields, and PF1e magic item slots out of the standard Inventory list into an interactive anatomical Paper-Doll panel (preserving 100% native PF1e AC, weight, actions, and drag-and-drop).
2. **Overlapping Localized Body Region HP Pools:** Torso (`60%`), Legs (`35%` each), Arms (`30%` each), Head (`25%`), plus optional Wings (`30%`), extra Arms (`30%`), extra Legs (`35%`), extra Heads (`25%`), and Tail (`25%`).
3. **Continuous Granular Debuff Scaling (`100% → 25%`) & GM-Editable Debuff Table:** Minor penalties scale smoothly from `100%` down to `25%` of each region's current proportional max HP, escalating at `0 HP` (Crippled) and the anchored Negative Floor (Debilitated / Ruined).
4. **Death-Save-Style Limb Trauma Saving Throws:** Dropping below `0 HP` triggers per-round trauma saves using CON + PF1e death-save bonuses. Failing deals GM-tunable damage (default `1d20` in D200 / `1d2` in 1x) toward the limb's anchored negative floor; passing avoids extra damage; healing or stabilization auto-passes for the round.
5. **Native PF1e Item / Ability Change Targets:** Registers the **Vital Anatomy** target category directly in PF1e's Item/Feat/Buff `Changes` tab so any item or ability can modify limb negative floors, region max HP, trauma saves, called-shot accuracy, or extra called shots per round.
6. **Auto-D200 10x Synergy:** Automatically detects `PF1e D200 Master` (`pf1-altsheet-reworked`) to scale penalties, DCs, and display Mini Durability Bars & Roll Variance badges on worn slots.

## Manifest URL
`https://raw.githubusercontent.com/ubercatz/aeris-pf1e-sheet/main/modules/pf1-vital-anatomy/module.json`
