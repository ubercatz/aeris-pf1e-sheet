/**
 * @file modules/pf1-d200-skills/scripts/workshop-dialogs.mjs
 * Self-Documenting GM Workshop Control Center & Crafting Reference Dialogs
 * for D200 Skills (Foundry v14.371 + PF1e v12.1 — uses D200 Core SettingsHelpKit).
 */

import { CompendiumCache, openGmHomebrewImporter, SettingsHelpKit } from "./core-bridge.mjs";
import {
  MODULE_ID,
  DEFAULT_WORKSHOP_GM_CONFIG,
  PF1E_CRAFTING_ABILITY_RULES,
  WORKBENCH_STATION_RULES,
  getWorkshopGmConfig,
  tagSelectedPlaceableAsStation,
  ensureArtisanToolsCompendium
} from "./artisan-tools-registry.mjs";
import { REWORK_TRADE_META } from "./workshop-rework.mjs";
import {
  DEFAULT_TRADE_SKILL_RULES,
  DEFAULT_SALVAGE_SKILL_RULES,
  PF1E_STANDARD_SKILL_CHOICES,
  getEffectiveSkillRule,
  parseSkillKeyList
} from "./skill-routing.mjs";

const { DialogV2 } = foundry.applications.api;

function getSafeSetting(key, fallback) {
  try {
    const val = game.settings.get(MODULE_ID, key);
    return val !== undefined ? val : fallback;
  } catch (err) {
    return fallback;
  }
}

async function setSafeSetting(key, value) {
  try {
    if (game.settings.settings.has(`${MODULE_ID}.${key}`)) {
      await game.settings.set(MODULE_ID, key, value);
    }
  } catch (err) {
    console.warn(`[${MODULE_ID}] Could not save setting ${key}:`, err);
  }
}

/**
 * Plain-English documentation registry for EVERY option in the GM Workshop Control Center.
 * Powers both hover tooltips and click-to-open `?` Setting Guide popups via `SettingsHelpKit`.
 */
export const WORKSHOP_SETTING_DOCS = {
  // ── Tab 1: Modes & Economy ──
  economyMode: {
    label: "Crafting Economy Mode",
    category: "Modes & Economy",
    defaultLabel: "Materials Only",
    shortHint: "Choose whether crafting spends physical inventory materials, raw GP, or both.",
    description: "Controls what players must spend to begin a crafting project. In Materials Only mode, players gather or buy ingots, hides, herbs, and arcane catalysts. In Materials + Gold Cost mode, they must supply both materials and raw GP. In Gold-Only Mode, all physical material checks are bypassed and classic Pathfinder crafting GP is deducted directly from the character's coin pouch.",
    example: "In Gold-Only Mode at default percentages, crafting a 300 GP masterwork blade skips ingots and deducts 100 GP (33%). Enchanting a 2,000 GP upgrade deducts 1,000 GP (50%).",
    impact: "Switch to Gold-Only Mode if your group prefers classic Pathfinder crafting without tracking ingots, herbs, and residue.",
    related: ["Mundane Gold Cost %", "Magic Gold Cost %"]
  },
  mundaneGoldCostPct: {
    label: "Mundane Gold Cost %",
    category: "Modes & Economy",
    defaultLabel: "33% (Classic 1/3)",
    shortHint: "Percentage of market value paid in GP for mundane items when GP deduction or Gold-Only Mode is active.",
    description: "Determines how much raw GP a character pays upfront when crafting non-magical weapons, armor, gear, and alchemical items whenever Gold-Only Mode or Materials + Gold Cost is enabled. At 33%, the engine preserves exact classic Pathfinder 1/3 market price math.",
    example: "At 33%, a 300 GP item costs 100 GP. Raising to 50% makes it cost 150 GP; lowering to 20% makes it cost 60 GP.",
    impact: "Raise for a tighter, resource-scarce economy; lower to encourage frequent player crafting.",
    related: ["Crafting Economy Mode", "Magic Gold Cost %", "Max Ability GP Discount Cap"]
  },
  magicGoldCostPct: {
    label: "Magic Gold Cost %",
    category: "Modes & Economy",
    defaultLabel: "50% (Classic 1/2)",
    shortHint: "Percentage of market value paid in GP for magic weapons, armor, potions, scrolls, wands, and wondrous items.",
    description: "Determines how much raw GP a character pays upfront when creating magical items (Enchant Gear, Potions, Scrolls, Wands/Staves, Wondrous Items) whenever Gold-Only Mode or Materials + Gold Cost is enabled.",
    example: "At 50%, crafting a 4,000 GP wondrous item costs 2,000 GP before any feat or trait discounts.",
    impact: "Classic PF1e uses 50%. Raising to 60–75% reins in magic item wealth bloat; lowering to 35–40% makes self-crafted magic much more rewarding.",
    related: ["Crafting Economy Mode", "Mundane Gold Cost %", "Max Ability GP Discount Cap"]
  },
  requireTradeForMagicCrafting: {
    label: "Require Backing Craft/Profession + Scaling Spellcraft",
    category: "Modes & Economy",
    defaultLabel: "On",
    shortHint: "Spellcraft cannot craft magic alone; requires a matching Craft/Profession trade plus scaling Spellcraft ranks.",
    description: "When enabled, a character must possess ranks in the matching physical Craft or Profession trade (Weaponsmith/Armorsmith for Magic Arms & Armor, Alchemy for Potions, Calligraphy for Scrolls, Woodcraft for Wands/Staves, or a matching craft for Wondrous Items) AND meet a scaling Spellcraft rank threshold. The trade skill drives the check roll.",
    example: "A wizard with 100 Spellcraft and 0 Craft (Weapons) cannot enchant a sword. A smith with 60 Craft (Weapons) and 30 Spellcraft can enchant up to +2.",
    impact: "Turn OFF only if you want classic standalone Spellcraft to craft every magic item without any Craft/Profession investment.",
    related: ["Spellcraft Base Ranks", "Spellcraft +Ranks per Enhancement", "Spellcraft +Ranks per Caster Level"]
  },
  requireMagicCraftingFeats: {
    label: "Strict PF1e Crafting Feat Mode",
    category: "Modes & Economy",
    defaultLabel: "Off",
    shortHint: "Require the exact PF1e Item Creation Feat (Craft Magic Arms & Armor, Brew Potion, etc.) to craft magic.",
    description: "When enabled, characters cannot begin magical crafting projects unless they own the corresponding PF1e Item Creation Feat on their sheet (Craft Magic Arms and Armor, Brew Potion, Scribe Scroll, Craft Wand, Craft Staff, Forge Ring, Craft Rod, or Craft Wondrous Item). Master Craftsman is honored for Arms & Armor and Wondrous Items.",
    example: "With this ON, an alchemist without Brew Potion cannot brew spell potions even if they have high Alchemy and Spellcraft ranks.",
    impact: "Turn ON for strict PF1e feat-tax progression; keep OFF to let skill ranks alone unlock magic crafting.",
    related: ["Require Backing Craft/Profession + Scaling Spellcraft"]
  },
  spellcraftMinRankBase: {
    label: "Spellcraft Base Ranks (10x)",
    category: "Modes & Economy",
    defaultLabel: "10 (1 in 1x)",
    shortHint: "Minimum Spellcraft ranks required for entry-level (+1 / CL 1) magic crafting.",
    description: "Sets the starting Spellcraft rank floor needed alongside a backing Craft/Profession skill to create the lowest tier of magic items (+1 enhancement, CL 1 potions/scrolls/wands/wondrous items). Automatically divides by 10 in classic 1x mode.",
    example: "At 10 (default), a character needs 10 Spellcraft ranks (1 classic PF1e rank) to begin magic crafting.",
    impact: "Raise to 30 or 50 to delay magic crafting until mid-levels.",
    related: ["Spellcraft +Ranks per Enhancement", "Spellcraft +Ranks per Caster Level"]
  },
  spellcraftRankPerEnh: {
    label: "Spellcraft +Ranks per Enhancement Tier",
    category: "Modes & Economy",
    defaultLabel: "20 (+2 in 1x)",
    shortHint: "Additional Spellcraft ranks required for each enhancement bonus step above +1.",
    description: "Increases the Spellcraft rank gate as players enchant higher equivalent bonus tiers on weapons and armor.",
    example: "With Base 10 and +20/Tier: +1 requires 10 ranks, +2 requires 30, +3 requires 50, +4 requires 70, +5 requires 90.",
    impact: "Raise for slower high-tier enchantment access; set to 0 for a flat Spellcraft gate.",
    related: ["Spellcraft Base Ranks (10x)"]
  },
  spellcraftRankPerCl: {
    label: "Spellcraft +Ranks per Caster Level",
    category: "Modes & Economy",
    defaultLabel: "10 (+1 in 1x)",
    shortHint: "Additional Spellcraft ranks required per Caster Level above CL 1 for potions, scrolls, wands, and wondrous items.",
    description: "Scales the Spellcraft requirement smoothly with the Caster Level (or spell circle) of potions, scrolls, wands, staves, and wondrous items.",
    example: "With Base 10 and +10/CL: CL 1 requires 10 ranks, CL 5 requires 50 ranks, CL 9 requires 90 ranks.",
    impact: "Matches standard PF1e level-gated caster level progression at 10 per CL.",
    related: ["Spellcraft Base Ranks (10x)"]
  },
  requireTradeTools: {
    label: "Require Trade Tools",
    category: "Modes & Economy",
    defaultLabel: "On",
    shortHint: "Characters must carry matching artisan tools in inventory before crafting.",
    description: "Checks the actor's inventory for the trade's tool kit (for example, Weaponsmith's Tools, Alchemist's Lab, Calligrapher's Quill) before allowing them to start a craft. Every trade can craft its own bootstrap tools on the Craft Bench.",
    example: "A blacksmith without Weaponsmith's Tools cannot forge a longsword until they buy or bootstrap basic tools.",
    impact: "Turn OFF for a lighter tabletop experience that assumes characters always have basic tools.",
    related: ["Tiered Tools (Masterwork Needs MW Tool)"]
  },
  enforceTieredTools: {
    label: "Tiered Tools (Masterwork Needs MW Tool)",
    category: "Modes & Economy",
    defaultLabel: "On",
    shortHint: "Masterwork gear and higher tiers require Masterwork or Runeforged tools.",
    description: "Requires a Masterwork tool (+20 bonus) to craft Masterwork gear or higher alchemy/scroll tiers, and a Runeforged tool (+50 bonus) for top-tier enchanting and staves. Bootstrapping a Masterwork tool only requires a Standard tool.",
    example: "Standard Weaponsmith's Tools craft standard weapons and Masterwork Tools, while Masterwork Tools unlock Masterwork weapons.",
    impact: "Turn OFF to allow any matching trade tool to craft all quality tiers.",
    related: ["Require Trade Tools"]
  },
  requireCraftingStation: {
    label: "Require Nearby Workbench Station",
    category: "Modes & Economy",
    defaultLabel: "Off",
    shortHint: "Restrict crafting unless the character's token is standing near a tagged forge, lab, or Scene Region.",
    description: "When enabled, opening or starting a craft checks whether the character's token on the active scene is within the configured distance of a matching tagged token, tile, or Scene Region (or a Universal Workshop).",
    example: "Tag a blacksmith anvil tile as a Forge; players can only smith weapons while standing within 15 ft of it.",
    impact: "Great for immersive town/camp downtime; keep OFF if you resolve crafting off-map.",
    related: ["Station Proximity Range (ft)"]
  },
  craftingStationRange: {
    label: "Station Proximity Range (ft)",
    category: "Modes & Economy",
    defaultLabel: "15 ft",
    shortHint: "Maximum distance in feet a token can stand from a tagged workbench station.",
    description: "Sets how close a player's token must be to a tagged workbench token or tile to count as in range when Workbench Proximity is enabled.",
    example: "At 15 ft (3 grid squares), a character standing anywhere inside a small smithy counts as at the forge.",
    impact: "Increase to 30–50 ft for whole-room workshops; decrease to 5–10 ft for strict adjacency.",
    related: ["Require Nearby Workbench Station"]
  },

  // ── Tab 2: Variance & Quality ──
  enableIndependentFacets: {
    label: "Per-Stat Independent Variance Rolls",
    category: "Variance & Quality",
    defaultLabel: "On",
    shortHint: "Roll each item stat (Crit, Hardness, HP, Weight, AC, Elemental Dice) separately on completion.",
    description: "The core D200 crafting signature: instead of one roll making an item uniformly great or awful, each stat facet rolls independently on completion so a sword can roll exceptional Crit Threat while rolling average Hardness or heavier Weight.",
    example: "A forged longsword can finish with Tier +3 Crit Threat (179–200), Tier +1 Hardness, and Tier -1 Weight in one completion card.",
    impact: "Turning OFF ties every stat on the item to the same average shift quality tier.",
    related: ["Per-Stat Roll Independence %", "Wondrous Stat & Text Variance"]
  },
  facetOwnRollWeight: {
    label: "Per-Stat Roll Independence",
    category: "Variance & Quality",
    defaultLabel: "65%",
    shortHint: "How much each stat depends on its own completion roll vs. your logged work-shift average.",
    description: "Blends each stat's independent completion roll with the average quality of the work shifts logged during the project. Higher percentages create wider stat-to-stat variety; lower percentages make shift rolls dominate the final outcome.",
    example: "At 65%, each stat is 65% its own fresh d200 roll and 35% your work-shift average. At 100%, every stat is purely its own roll.",
    impact: "Raise toward 80–100% for wilder high/low stat spreads; lower toward 30–40% for steadier, shift-driven consistency.",
    related: ["Per-Stat Independent Variance Rolls"]
  },
  enableWondrousNumericVariance: {
    label: "Wondrous Stat & Text Variance",
    category: "Variance & Quality",
    defaultLabel: "On",
    shortHint: "Automatically vary structured bonuses, 1/day uses, durations, ranges, and {=value} description markers on Wondrous Items.",
    description: "Scans crafted Wondrous Items and Custom Recipes for structured PF1e changes, uses/charges (including 1/day upgrades to 2/day), container capacity, save DCs, and mechanical prose values — or explicit GM {=value | Label} markers — rolling independent facets and displaying hover tooltips inline.",
    example: "Boots of Speed can finish with 12 rounds of Haste (Tier +3) and 2/day activation, with hover tooltips showing original base values.",
    impact: "Turn OFF if you want Wondrous Items to keep exact textbook stats (only rolling HP, Weight, and appraised value).",
    related: ["Per-Stat Independent Variance Rolls"]
  },
  enableRoughWork: {
    label: "3-Band Rough Work (Near-Miss Flawed Progress)",
    category: "Variance & Quality",
    defaultLabel: "On",
    shortHint: "Near-misses below DC still advance the project slowly at lower quality instead of causing an instant strike.",
    description: "Creates a middle band between full success and hard failure. If a crafter misses the DC by less than the Rough Work Miss Buffer, the shift still logs reduced progress and pushes the item toward a flawed tier rather than immediately adding a failure strike.",
    example: "Against DC 150 with a 50-point buffer, rolling 115 logs 40% progress as Rough Work instead of wasting the shift.",
    impact: "Turn OFF for binary pass/fail shifts where every roll under DC adds a strike.",
    related: ["Rough Work Miss Buffer", "Rough Work Progress Kept"]
  },
  roughWorkThreshold: {
    label: "Rough Work Miss Buffer",
    category: "Variance & Quality",
    defaultLabel: "50 (on d200)",
    shortHint: "Maximum amount you can miss the DC by and still count as Rough Work instead of a hard failure.",
    description: "Defines how far below the DC a roll can fall while still salvaging partial Rough Work progress. Missing by this amount or more triggers a full Failure Strike (or Arcane Backlash on magic items).",
    example: "At 50 against DC 150: rolls 101–149 are Rough Work; rolls 100 or lower are a Failure Strike.",
    impact: "Raise to make low-skill crafting more forgiving; lower to make misses punish faster.",
    related: ["3-Band Rough Work", "Rough Work Progress Kept"]
  },
  roughWorkProgressPct: {
    label: "Rough Work Progress Kept",
    category: "Variance & Quality",
    defaultLabel: "40%",
    shortHint: "Percentage of normal GP progress earned during a Rough Work near-miss shift.",
    description: "Controls how quickly near-miss shifts push a project toward completion while degrading item quality.",
    example: "At 40%, a shift that would normally log 100 GP logs 40 GP of rough progress.",
    impact: "Raise to keep projects moving even on shaky rolls; lower to make near-misses slow projects down.",
    related: ["3-Band Rough Work", "Rough Work Miss Buffer"]
  },
  flawBoonEnabled: {
    label: "Nat 1–10 Flaws & Nat 191–200 Eureka Boons",
    category: "Variance & Quality",
    defaultLabel: "On",
    shortHint: "Natural 1–10 rolls inflict a flaw step; natural 191–200 rolls trigger a Eureka speed surge and +1 quality tier.",
    description: "Adds dramatic natural-roll moments to d200 crafting checks. Rolling 191–200 grants a Eureka Boon (+1 tier and Eureka speed surge); rolling 1–10 inflicts a Natural Flaw (-1 tier).",
    example: "Rolling a natural 196 on a forging shift multiplies that hour's GP progress by the Eureka Speed Multiplier and bumps the facet tier up by +1.",
    impact: "Turn OFF if you prefer purely deterministic skill-vs-DC margins without crit/fumble swings.",
    related: ["Eureka Surge Speed Multiplier", "High-Power D200 Combat Mods on Eureka / Tier +4"]
  },
  allowHighPowerEurekaMods: {
    label: "High-Power D200 Combat Mods on Eureka / Tier +4",
    category: "Variance & Quality",
    defaultLabel: "On",
    shortHint: "Exceptional Eureka or Tier +4 crafts can awaken a rare D200 Combat Modifier (% DR, Conversion, Penetration, Fortification, Leech).",
    description: "Rewards masterwork breakthroughs by rolling a rare D200 Core Combat Modifier onto items completed with a Natural Boon or overall Tier +4 quality.",
    example: "A Tier +4 greatsword might awaken +10% Physical-to-Fire Conversion or 15% DR Penetration directly on its D200 Combat Modifiers panel.",
    impact: "Turn OFF if you want high-power D200 Combat Modifiers reserved exclusively for GM-placed loot or custom Gear Forge items.",
    related: ["Nat 1–10 Flaws & Nat 191–200 Eureka Boons"]
  },
  eurekaSpeedMult: {
    label: "Eureka Surge Speed Multiplier",
    category: "Variance & Quality",
    defaultLabel: "1.5x",
    shortHint: "Progress multiplier applied to a crafting shift when a Natural 191–200 Eureka Boon is rolled.",
    description: "Multiplies the GP progress gained on any shift that hits the character's Eureka Boon threshold.",
    example: "At 1.5x, a shift worth 200 GP jumps to 300 GP on a natural 191–200.",
    impact: "Raise to 2.0x+ for huge breakthrough moments; lower to 1.0x to keep Eureka strictly a quality bonus.",
    related: ["Nat 1–10 Flaws & Nat 191–200 Eureka Boons"]
  },
  successStepMos: {
    label: "Quality Tier Step (Beat DC By)",
    category: "Variance & Quality",
    defaultLabel: "50 (on d200)",
    shortHint: "How much above the DC you must roll to climb each +1 Quality Tier (up to Tier +4).",
    description: "Determines how wide each quality tier band is above the DC on a 1d200 roll. Beating the DC is Tier +1, beating by this step is Tier +2, twice this step is Tier +3, and three times is Tier +4.",
    example: "At 50 against DC 150: 150–199 = Tier +1, 200–249 = Tier +2, 250–299 = Tier +3, 300+ = Tier +4.",
    impact: "Lower to 35–40 to make Tier +3/+4 masterworks more reachable; raise to 60–75 to make top tiers rare.",
    related: ["Flaw Tier Step (Miss DC By)"]
  },
  failureStepMof: {
    label: "Flaw Tier Step (Miss DC By)",
    category: "Variance & Quality",
    defaultLabel: "40 (on d200)",
    shortHint: "How much below the DC you must roll for each -1 Flaw Tier (down to Tier -4).",
    description: "Determines how quickly missed rolls drop an item's stat facets into deeper negative flaw tiers.",
    example: "At 40 against DC 150: 110–149 = Tier -1, 70–109 = Tier -2, 30–69 = Tier -3, below 30 = Tier -4.",
    impact: "Raise to make failed rolls less severe; lower for harsher penalties on unskilled crafting.",
    related: ["Quality Tier Step (Beat DC By)"]
  },
  failMode: {
    label: "Project Failure Mode",
    category: "Variance & Quality",
    defaultLabel: "Strikes Tolerance",
    shortHint: "Choose whether repeated hard failures ruin a project after X strikes or only when progress drops to 0 GP.",
    description: "Controls when a mundane crafting project gets ruined. Strikes Tolerance ruins the project once Failed Checks hit the strike limit (returning 50% scrap). Zero-Progress Ruin lets a project keep going unless setbacks push its progress all the way back to 0 GP.",
    example: "With Strikes Tolerance and Fixed Strikes = 3, three hard failures ruin the project and recover half materials as scrap.",
    impact: "Use Zero-Progress Ruin if you want projects to be harder to lose permanently once underway.",
    related: ["Strike Limit Mode", "Fixed Strike Limit"]
  },
  strikeThresholdType: {
    label: "Strike Limit Mode",
    category: "Variance & Quality",
    defaultLabel: "Fixed Strikes",
    shortHint: "Use a fixed strike limit for all projects or scale strikes automatically with project length.",
    description: "Fixed Strikes gives every project the same strike allowance. Dynamic scales the strike allowance to 1/3 of the estimated shifts (minimum 2), giving long multi-day projects extra breathing room.",
    example: "A 12-shift plate armor project gets 4 strikes under Dynamic mode vs. 3 strikes under Fixed mode.",
    impact: "Switch to Dynamic if long, expensive builds feel too fragile with 3 strikes.",
    related: ["Project Failure Mode", "Fixed Strike Limit"]
  },
  fixedStrikes: {
    label: "Fixed Strike Limit",
    category: "Variance & Quality",
    defaultLabel: "3 Strikes",
    shortHint: "Number of hard failure strikes allowed before a project is ruined (when Fixed Strikes is selected).",
    description: "Sets the base number of hard failures a project survives before ruining materials. Class abilities and feats can still add extra strikes up to the GM cap.",
    example: "At 3 strikes, the 3rd hard failure ruins the item and returns 50% scrap.",
    impact: "Raise to 4–5 for forgiving downtime; lower to 2 for high-stakes forging.",
    related: ["Project Failure Mode", "Strike Limit Mode", "Max Extra Strikes Cap"]
  },
  limitBreakMinRank: {
    label: "Limit-Break Min Craft Ranks",
    category: "Variance & Quality",
    defaultLabel: "100 Ranks (10 in 1x)",
    shortHint: "Minimum skill ranks needed to unlock the daily Artisan Limit-Break checkbox (Tier ±5 / ±35% variance).",
    description: "Master artisans who reach this rank threshold can toggle Artisan Limit-Break when starting a project, expanding the stat variance ceiling from Tier ±4 (±25%) to Tier ±5 (±35%).",
    example: "At 100 ranks, a level-10 master weaponsmith can Limit-Break one craft per day to chase legendary Tier +5 stats.",
    impact: "Lower to 50 to let mid-level characters push limits; raise to 150 for endgame-only crafting.",
    related: ["Limit-Break Daily Uses"]
  },
  limitBreakMaxDaily: {
    label: "Limit-Break Daily Uses",
    category: "Variance & Quality",
    defaultLabel: "1 / Day",
    shortHint: "How many times per real-world day a character can invoke Artisan Limit-Break.",
    description: "Caps how often an eligible master crafter can activate Tier ±5 Limit-Break projects.",
    example: "At 1, the character gets one Limit-Break project attempt per day.",
    impact: "Raise to 2–3 for high-powered crafting campaigns.",
    related: ["Limit-Break Min Craft Ranks"]
  },
  backlashSeverityMult: {
    label: "Arcane Backlash Severity",
    category: "Variance & Quality",
    defaultLabel: "1.0x",
    shortHint: "Scales the structural HP damage inflicted on a magic item during a failed enchanting shift.",
    description: "When a hard failure occurs while enchanting gear, arcane backlash damages the item's HP instead of instantly destroying it. Setting this slider to 0.0x disables backlash damage completely.",
    example: "At 1.0x, a severe rupture deals normal backlash damage; at 0.5x it deals half; at 0.0x backlash deals 0 HP damage.",
    impact: "Lower or disable if you don't want failed enchantments damaging expensive masterwork items.",
    related: ["Hardness Absorbs Arcane Backlash"]
  },
  hardnessSoakEnabled: {
    label: "Hardness Absorbs Arcane Backlash",
    category: "Variance & Quality",
    defaultLabel: "On",
    shortHint: "Item hardness reduces arcane backlash damage on failed enchanting shifts.",
    description: "Allows tough materials (like Adamantine or Mithral) to absorb part of the structural damage caused by arcane backlash during failed enchanting rolls.",
    example: "An Adamantine sword resists minor backlash fractures far better than a fragile wooden staff.",
    impact: "Turn OFF if you want magical backlash to bypass physical material hardness.",
    related: ["Arcane Backlash Severity"]
  },
  enableRework: {
    label: "Enable Universal Item Rework / Reforge",
    category: "Variance & Quality",
    defaultLabel: "On",
    shortHint: "Unlocks the Rework / Reforge sub-tab so players can re-roll specific variance facets on existing gear at higher DC and risk.",
    description: "Lets artisans across every trade (Reforge weapons, Re-Temper armor, Re-Attune wondrous gear, Re-Distill potions, Re-Illuminate scrolls, Re-Core wands, Refine toxins) risk GP and downtime to re-roll specific variance facets on existing items up to a hard rework cap.",
    example: "A blacksmith whose greatsword rolled 85% Damage but 20% Crit can spend 30% GP and roll a hard Reforge check to chase a better Crit roll.",
    impact: "Turn OFF if you want initial crafting variance rolls to be 100% permanent with no second chances.",
    related: ["Rework Max Attempts Per Item", "Rework Base DC Bonus", "Rework Min Facets Per Trade"]
  },
  reworkBaseDcBonus: {
    label: "Rework Base DC Bonus (D200)",
    category: "Variance & Quality",
    defaultLabel: "+60 DC",
    shortHint: "Hard difficulty jump added on top of the item's base craft DC when reworking existing gear.",
    description: "Calibrated for mid/high-level PF1e D200 skill totals (+200 to +300 at Level 10). Ensures reworking finished items is genuinely demanding and never an automatic stat reroll.",
    example: "Reworking a DC 150 steel longsword starts at DC 210 before adding enhancement tier, prior rework escalation, and coupled facet premiums.",
    impact: "Raise to +80 or +100 for elite-only master smiths; lower to +30 for forgiving tables.",
    related: ["Rework Escalation per Prior Attempt", "Rework Extra Facet DC Step"]
  },
  reworkDcEscalation: {
    label: "Rework Escalation per Prior Attempt",
    category: "Variance & Quality",
    defaultLabel: "+35 DC / rework",
    shortHint: "Extra DC added for every previous rework already performed on the same item.",
    description: "Models metal fatigue and arcane strain: each time an item is reworked, the next attempt gets significantly harder to pull off cleanly.",
    example: "With +35 escalation, a 2nd rework on the same weapon is +35 DC harder than the 1st.",
    impact: "Raise to +50 to make second reworks a genuine gamble.",
    related: ["Rework Base DC Bonus (D200)", "Rework Max Attempts Per Item"]
  },
  reworkExtraFacetDcStep: {
    label: "Rework +DC per Extra Exposed Facet",
    category: "Variance & Quality",
    defaultLabel: "+25 DC / extra",
    shortHint: "Additional DC added for each extra facet exposed simultaneously beyond the first.",
    description: "When a GM requires 2+ coupled facets on a trade (or a player willingly selects multiple facets at once), each additional exposed facet raises the Rework DC by this amount.",
    example: "Exposing 2 facets adds +25 DC; exposing 3 facets adds +50 DC.",
    impact: "Raise to +40 to make multi-facet reworks high-stakes.",
    related: ["Rework Min Facets Per Trade", "Coupled Facet Selection Mode"]
  },
  reworkMaxPerItem: {
    label: "Rework Max Attempts Per Item",
    category: "Variance & Quality",
    defaultLabel: "2 Reworks",
    shortHint: "Hard cap on how many times a single item can ever be reworked (counts both successes and failures).",
    description: "Prevents infinite stat-rerolling loops by permanently locking an item's variance once its rework counter reaches this limit.",
    example: "At 2, an item can only be reworked twice in its lifetime before the metal or weave stabilizes permanently.",
    impact: "Set to 1 for one-shot redemption attempts; raise to 3–5 for generous tinkering.",
    related: ["Enable Universal Item Rework / Reforge"]
  },
  reworkCostPct: {
    label: "Rework GP Cost (% of Item Value)",
    category: "Variance & Quality",
    defaultLabel: "30%",
    shortHint: "Percentage of the item's market price paid in GP / reagents per rework attempt.",
    description: "Creates a steady mid/high-level gold sink whenever players attempt to optimize crafted or looted gear.",
    example: "At 30%, reworking a 2,315 GP +1 longsword costs 695 GP per attempt.",
    impact: "Raise to 40–50% to make reworking expensive; lower to 15–20% for frequent tinkering.",
    related: ["Enable Universal Item Rework / Reforge"]
  },
  reworkExtraFacetMode: {
    label: "Coupled Facet Selection Mode",
    category: "Variance & Quality",
    defaultLabel: "Player Picks Extra Facets",
    shortHint: "Choose whether players pick which extra facets to expose alongside their target, or the system picks random coupled facets.",
    description: "Works together with Per-Trade Min Facets: in Player Picks mode, the player chooses which additional facets to put on the chopping block; in Random Coupled mode, the player picks 1 primary target and the workshop automatically exposes N-1 random other facets on the item!",
    example: "If Weapons require 2 facets in Random Coupled mode, trying to re-roll Crit automatically exposes either Damage or Durability too!",
    impact: "Random Coupled creates dramatic risk-reward tension; Player Picks gives tactical control.",
    related: ["Rework Min Facets Per Trade"]
  },
  reworkMinFacetsByTrade: {
    label: "Rework Min Facets Per Trade",
    category: "Variance & Quality",
    defaultLabel: "1–2 Facets (Trade-Specific)",
    shortHint: "Minimum number of variance facets that must be exposed & re-rolled simultaneously for each crafting trade.",
    description: "Lets the GM prevent risk-free cherry-picking of single powerhouse stats (like Weapon Crit or Armor AC) by requiring players to risk multiple facets at once per trade. Setting a trade to 2 means re-rolling Crit always forces a second facet to re-roll too (and adds the extra facet DC step).",
    example: "Set Weaponsmithing to 2 so players cannot isolate Crit Threat without also exposing Damage or Durability.",
    impact: "Leave at 1 for targeted single-stat tweaking; raise to 2–3 on combat gear trades for authentic forge risk.",
    related: ["Coupled Facet Selection Mode", "Rework +DC per Extra Exposed Facet"]
  },

  // ── Tab 3: Pacing & DCs ──
  enableQuickCraft: {
    label: "Enable 1-Shift Quick Craft (All Trades)",
    category: "Pacing & DCs",
    defaultLabel: "On",
    shortHint: "Adds a one-click Quick Craft button on every station whenever an item's estimated craft time fits within the Quick Craft Hour Cap.",
    description: "Streamlines routine crafts (potions, scrolls, ammo, standard gear, fast masterworks) equally across all trades: deducts resources, rolls the shift check, and immediately executes 100% full independent facet variance rolls in one seamless click. Never bypasses variance!",
    example: "If a Cure Light Wounds potion or Steel Dagger estimates 1–2 hours (<= 4h cap), Quick Craft completes and rolls all variance facets immediately.",
    impact: "Turn OFF if you want every single item—even tiny consumables—to go through the Active Projects tab manually.",
    related: ["Quick Craft Max Estimated Hours"]
  },
  quickCraftMaxHours: {
    label: "Quick Craft Max Estimated Hours",
    category: "Pacing & DCs",
    defaultLabel: "4 Hours",
    shortHint: "Maximum estimated craft duration (in hours) eligible for the one-click Quick Craft button.",
    description: "Provides a clean, objective rule shared across every crafting discipline: any project that finishes in this many hours or less based on your character's current skill & speed qualifies for 1-Shift Quick Craft; larger builds automatically use the full multi-shift Projects tracker.",
    example: "At 4 hours, low-tier potions, scrolls, and fast mundane gear qualify for Quick Craft, while +3 armor stays a multi-day Project.",
    impact: "Raise to 8 hours for faster session pacing; lower to 1–2 hours for stricter downtime tracking.",
    related: ["Enable 1-Shift Quick Craft (All Trades)"]
  },
  shiftIncrements: {
    label: "Allowed Shift Buttons",
    category: "Pacing & DCs",
    defaultLabel: "All Enabled (1h / 4h / 8h / 1 Wk)",
    shortHint: "Toggle which downtime shift length buttons players can click on active crafting projects.",
    description: "Controls whether players can roll crafting progress in 1-hour, 4-hour, 8-hour, or 1-week (56-hour) batches.",
    example: "Disable Weekly (56h) during dungeon crawls so players only roll short camp shifts.",
    impact: "Disabling longer shifts encourages tighter downtime pacing without changing hourly rates."
  },
  mundaneSpeedMult: {
    label: "Mundane Crafting Speed",
    category: "Pacing & DCs",
    defaultLabel: "1.0x (Divisor 1500)",
    shortHint: "Overall crafting speed multiplier for mundane weapons, armor, tools, alchemy, and gear.",
    description: "Higher values make mundane crafting finish faster in fewer hours (internally adjusts the GP-per-hour speed divisor while keeping full backwards compatibility with saved worlds).",
    example: "At 1.0x, a competent smith finishes a 315 GP masterwork longsword in roughly 2–3 hours. At 2.0x, it takes ~1–2 hours; at 0.5x, ~5–6 hours.",
    impact: "Slide right for quick camp crafting; slide left for multi-day downtime projects.",
    related: ["Magic & Wondrous Crafting Speed", "Max Rank Mastery Speed Cap"]
  },
  magicSpeedMult: {
    label: "Magic & Wondrous Crafting Speed",
    category: "Pacing & DCs",
    defaultLabel: "1.0x (Divisor 300)",
    shortHint: "Overall crafting speed multiplier for Enchanting, Wondrous Items, Potions, Scrolls, and Wands/Staves.",
    description: "Controls how fast magical projects accumulate GP progress per hour of downtime. Higher values complete expensive magic items in fewer shifts.",
    example: "At 1.0x, a 2,000 GP +1 enchantment takes roughly 6–8 hours of focused work. At 2.0x, it completes in 3–4 hours.",
    impact: "Slide right if your campaign has minimal downtime between adventures; slide left for slower magic crafting.",
    related: ["Mundane Crafting Speed", "Max Rank Mastery Speed Cap"]
  },
  maxRankMasteryMult: {
    label: "Max Rank Mastery Speed Cap",
    category: "Pacing & DCs",
    defaultLabel: "3.0x",
    shortHint: "Upper cap on the passive speed multiplier earned from having high skill ranks.",
    description: "Higher skill ranks grant a passive crafting speed bonus (`1.0 + ranks / 60`). This slider caps how fast high-level masters can go from ranks alone.",
    example: "At 3.0x cap, a character with 120 ranks crafts at 3x base speed, and further ranks don't push speed past 3x.",
    impact: "Lower to 1.5–2.0x to keep high-level crafting taking meaningful downtime.",
    related: ["Mundane Crafting Speed", "Magic & Wondrous Crafting Speed"]
  },
  salvageMinutesLight: {
    label: "Salvage Time — Standard Gear (min)",
    category: "Pacing & DCs",
    defaultLabel: "15 min",
    shortHint: "Downtime minutes spent breaking down standard weapons, shields, or light armor.",
    description: "Displayed on the Salvage confirmation dialog and completion chat card for light/standard equipment (under 15 lbs).",
    example: "Breaking down a dagger or shortbow takes 15 minutes.",
    impact: "Adjust to match how tightly your table tracks short rests and dungeon turns.",
    related: ["Salvage Time — Heavy Gear (min)", "Disenchant Time (min)"]
  },
  salvageMinutesHeavy: {
    label: "Salvage Time — Heavy Gear (min)",
    category: "Pacing & DCs",
    defaultLabel: "30 min",
    shortHint: "Downtime minutes spent breaking down heavy armor or equipment weighing 15+ lbs.",
    description: "Displayed on the Salvage confirmation dialog and chat card for bulky metal armor and heavy gear.",
    example: "Stripping down a suit of full plate takes 30 minutes.",
    impact: "Raise to 60 min if you want heavy salvage limited to camp rests.",
    related: ["Salvage Time — Standard Gear (min)", "Disenchant Time (min)"]
  },
  disenchantMinutes: {
    label: "Arcane Disenchant Time (min)",
    category: "Pacing & DCs",
    defaultLabel: "30 min",
    shortHint: "Downtime minutes spent unraveling a magic item into Arcane Residue and Catalyst Gems.",
    description: "Displayed on the Arcane Disenchant confirmation dialog and completion chat card.",
    example: "Unraveling a +1 flaming sword into Arcane Residue and a Ruby Catalyst takes 30 minutes.",
    impact: "Adjust to match your table's arcane downtime pacing.",
    related: ["Salvage Time — Standard Gear (min)", "Salvage Time — Heavy Gear (min)"]
  },
  salvageBaseDc: {
    label: "Physical Salvage Base DC (D200)",
    category: "Pacing & DCs",
    defaultLabel: "140",
    shortHint: "Starting DC for breaking down gear before adding +20 per Enhancement Tier and +25 for Exotic Materials.",
    description: "Calibrated for Pathfinder D200 skill totals so breaking down high-tier Mithral/Adamantine or +3/+5 gear stays a real craft check.",
    example: "At 140 base, a steel sword is DC 140 and a +2 Mithral blade is DC 205 (140 + 40 + 25).",
    impact: "Raise for tougher material recovery; lower if low-level smiths struggle to salvage.",
    related: ["Arcane Disenchant Base DC (D200)", "Salvage / Disenchant Ruin Miss Margin"]
  },
  disenchantBaseDc: {
    label: "Arcane Disenchant Base DC (D200)",
    category: "Pacing & DCs",
    defaultLabel: "170",
    shortHint: "Starting DC for Arcane Disenchanting before adding +25 per Enhancement Tier / half Caster Level.",
    description: "Calibrated for mid/high-level casters so unraveling powerful enchanted items into Arcane Residue and Catalyst Gems carries genuine skill stakes.",
    example: "At 170 base, a +1 item is DC 195, a +3/CL 9 item is DC 295, and a +5/CL 15 item is DC 370.",
    impact: "Raise for stricter arcane unraveling; lower to make Catalyst Gem extraction easier.",
    related: ["Physical Salvage Base DC (D200)", "Salvage / Disenchant Ruin Miss Margin"]
  },
  salvageRuinMargin: {
    label: "Salvage / Disenchant Ruin Miss Margin (D200)",
    category: "Pacing & DCs",
    defaultLabel: "50 (on d200)",
    shortHint: "Missing the Salvage or Disenchant DC by this margin or more (or rolling a Fumble 1–10) destroys the item into worthless slag.",
    description: "Prevents zero-risk dismantling of high-tier loot: a mild miss recovers 50% basic stock, while missing by this margin or rolling a Natural Fumble shatters the item with 0 materials recovered.",
    example: "At 50 against DC 245, rolling 195 or lower (or Nat 1–10) destroys the item completely with zero residue.",
    impact: "Raise to 80 for forgiving dismantling; lower to 35 for high-risk salvage.",
    related: ["Require Trained Salvage / Disenchant Proficiency"]
  },
  requireSalvageProficiency: {
    label: "Require Trained Salvage / Disenchant Proficiency",
    category: "Pacing & DCs",
    defaultLabel: "On",
    shortHint: "Untrained characters (0 ranks in the governing Salvage/Disenchant skill) take -40, halved yield, and cannot recover Catalyst Gems or Refined stock.",
    description: "Mirrors the Monster Harvesting proficiency gate so parties rely on trained crafters and arcanists to dismantle valuable gear cleanly.",
    example: "A character with 0 ranks in Spellcraft/Arcana/UMD takes -40 on Disenchanting and cannot extract elemental Catalyst Gems.",
    impact: "Turn OFF to allow any character to salvage or disenchant at full yield.",
    related: ["Governing Skills — Salvage & Disenchant"]
  },
  tradeSkillOverrides: {
    label: "Governing Skills — Workshop Trades & Professions",
    category: "Stations & Trades",
    defaultLabel: "PF1e Trade Defaults",
    shortHint: "Customize which PF1e standard skills (e.g., Heal, Knowledge Engineering) and custom Craft/Profession keywords route to each of the 14 Workshop trades.",
    description: "Lets the GM map any standard PF1e skill key (like hea, ken, sur, app) directly into a crafting trade OR customize which Profession/Craft names belong to each station.",
    example: "Add 'hea' to Alchemy or Cooking to let trained Healers brew tonics, or add 'taxidermy' to Leatherworking.",
    impact: "Takes effect immediately the next time any player opens the Artisan Workshop.",
    related: ["Governing Skills — Salvage & Disenchant"]
  },
  salvageSkillOverrides: {
    label: "Governing Skills — Salvage & Disenchant",
    category: "Stations & Trades",
    defaultLabel: "Craft/Eng/Appraise & Spellcraft/Arcana/UMD",
    shortHint: "Choose which standard PF1e skills and custom Craft/Profession keywords govern Physical Salvage and Arcane Disenchant.",
    description: "Determines which skills on a character sheet count as trained and are rolled for Physical Salvage vs. Arcane Disenchanting inside the Workshop.",
    example: "Add 'ddv' (Disable Device) to Physical Salvage or 'kre' (Knowledge Religion) to Arcane Disenchant for divine campaigns.",
    impact: "Immediately updates both the Salvage/Disenchant UI and trained proficiency checks.",
    related: ["Governing Skills — Workshop Trades & Professions", "Require Trained Salvage / Disenchant Proficiency"]
  },
  simpleMundaneDc: {
    label: "Simple Item Base DC",
    category: "Pacing & DCs",
    defaultLabel: "120 (12 in 1x)",
    shortHint: "Base craft DC for simple weapons, basic gear, and common goods.",
    description: "Starting DC before material modifiers, Masterwork (+30), or pacing acceleration are applied.",
    example: "A simple dagger or club starts at DC 120.",
    impact: "Lower if level-1 characters struggle to finish basic items; raise for grittier difficulty.",
    related: ["Martial Item Base DC", "Exotic Item Base DC"]
  },
  martialMundaneDc: {
    label: "Martial Item Base DC",
    category: "Pacing & DCs",
    defaultLabel: "150 (15 in 1x)",
    shortHint: "Base craft DC for martial weapons, shields, and standard armor.",
    description: "Starting DC for standard combat weapons and armor before Masterwork or special material adjustments.",
    example: "A steel longsword starts at DC 150.",
    impact: "Matches classic PF1e DC 15 scaled 10x.",
    related: ["Simple Item Base DC", "Exotic Item Base DC"]
  },
  exoticMundaneDc: {
    label: "Exotic Item Base DC",
    category: "Pacing & DCs",
    defaultLabel: "180 (18 in 1x)",
    shortHint: "Base craft DC for exotic weapons, firearms, and intricate mechanisms.",
    description: "Starting DC for complex exotic weaponry and precision gear.",
    example: "A katana or repeating crossbow starts at DC 180.",
    impact: "Matches classic PF1e DC 18 scaled 10x.",
    related: ["Simple Item Base DC", "Martial Item Base DC"]
  },
  standardToolDc: {
    label: "Standard Tool Craft DC",
    category: "Pacing & DCs",
    defaultLabel: "130",
    shortHint: "Craft DC for bootstrapping a basic artisan tool kit.",
    description: "DC used when a character crafts their own standard trade tools on the Craft Bench (no existing tool required).",
    example: "Forging basic Weaponsmith's Tools uses DC 130.",
    impact: "Keep accessible so level-1 crafters can bootstrap tools.",
    related: ["Masterwork Tool Craft DC", "Runeforged Tool Craft DC"]
  },
  masterworkToolDc: {
    label: "Masterwork Tool Craft DC",
    category: "Pacing & DCs",
    defaultLabel: "185",
    shortHint: "Craft DC for crafting a Masterwork (+20 check) artisan tool kit.",
    description: "DC used when upgrading to Masterwork tools, which unlock Masterwork gear crafting.",
    example: "Crafting Masterwork Armorer's Tools uses DC 185 and requires a Standard tool.",
    impact: "Higher than standard gear so Masterwork tools feel like a real progression milestone.",
    related: ["Standard Tool Craft DC", "Runeforged Tool Craft DC"]
  },
  magicToolDc: {
    label: "Runeforged Tool Craft DC",
    category: "Pacing & DCs",
    defaultLabel: "245",
    shortHint: "Craft DC for forging a magical Runeforged (+50 check, 1.25x speed) tool kit.",
    description: "DC for top-tier enchanted artisan tools that boost check rolls and crafting speed.",
    example: "Forging a Runeforged Arcane Etcher uses DC 245.",
    impact: "Raise or lower to gate top-tier artisan tools to your preferred character level.",
    related: ["Standard Tool Craft DC", "Masterwork Tool Craft DC"]
  },
  magicBaseDc: {
    label: "Enchant Gear Base DC",
    category: "Pacing & DCs",
    defaultLabel: "220",
    shortHint: "Starting DC for weapon/armor enchanting before adding the Linear and Quadratic tier curve.",
    description: "Base difficulty of the Enchant Gear formula: `Base + (Linear × Tier) + (Quad × Tier²)`. Check the live DC curve preview directly below the inputs.",
    example: "With defaults (220 / 15 / 5), a +1 weapon is DC 240 and a +3 weapon is DC 310.",
    impact: "Lower Base DC (e.g., 180) for easier early enchanting; raise for stricter high-magic difficulty.",
    related: ["Enchant DC Linear Step", "Enchant DC Curve Factor", "Rush Enchantment (+DC)"]
  },
  magicLinear: {
    label: "Enchant DC Linear Step",
    category: "Pacing & DCs",
    defaultLabel: "15",
    shortHint: "Steady DC increase added per equivalent bonus tier (+1 to +10).",
    description: "Multiplied by the item's total equivalent bonus tier (enhancement + special properties) in the enchanting DC curve.",
    example: "At 15, each +1 equivalent tier adds +15 DC before the curve factor.",
    impact: "Raise for steeper mid-tier DCs.",
    related: ["Enchant Gear Base DC", "Enchant DC Curve Factor"]
  },
  magicQuad: {
    label: "Enchant DC Curve Factor",
    category: "Pacing & DCs",
    defaultLabel: "5",
    shortHint: "Accelerating DC curve (`Factor × Tier²`) that makes +4 to +10 legendaries dramatically harder.",
    description: "Adds a quadratic curve to enchanting DCs so low-tier +1/+2 enchantments stay approachable while +5 to +10 artifact-grade weapons require master artisans.",
    example: "At 5: +1 adds +5 DC, +3 adds +45 DC, +5 adds +125 DC. Set to 0 for a purely flat linear DC scale.",
    impact: "Set to 0 if you prefer predictable linear DCs across all tiers.",
    related: ["Enchant Gear Base DC", "Enchant DC Linear Step"]
  },
  magicRushedDc: {
    label: "Rush Enchantment (+DC)",
    category: "Pacing & DCs",
    defaultLabel: "+50 DC",
    shortHint: "Extra DC penalty added when a player checks 'Rushed' for 2.0x crafting speed.",
    description: "Mirrors Pathfinder's +5 DC (+50 in D200) accelerated magic crafting option to double crafting speed at higher risk.",
    example: "Rushing a DC 240 enchantment raises it to DC 290 in exchange for 2.0x hourly progress.",
    impact: "Raise to +75 to discourage rushing; lower to +30 to make rushing more common.",
    related: ["Enchant Gear Base DC"]
  },
  wondrousBaseDc: {
    label: "Wondrous / Potion / Wand Base DC",
    category: "Pacing & DCs",
    defaultLabel: "150",
    shortHint: "Starting DC for Wondrous Items, Potions, Scrolls, and Wands/Staves before adding Caster Level.",
    description: "Base DC for non-arms magic crafting: `Base + (CL × CL Step) + Missing Prereqs`.",
    example: "At Base 150 and CL Step 10, a CL 5 Wondrous Item has DC 200.",
    impact: "Matches classic PF1e (DC 5 + CL) adjusted for D200 workshop skill totals.",
    related: ["Wondrous +DC per Caster Level", "Missing Spell Prereq (+DC)"]
  },
  wondrousClStep: {
    label: "Wondrous +DC per Caster Level",
    category: "Pacing & DCs",
    defaultLabel: "10 (+1 in 1x)",
    shortHint: "DC increase added for each Caster Level of a Wondrous Item.",
    description: "Scales wondrous item crafting difficulty with item Caster Level.",
    example: "At 10, a CL 3 item adds +30 DC and a CL 10 item adds +100 DC.",
    impact: "Keep at 10 for exact 10x Pathfinder scaling.",
    related: ["Wondrous / Potion / Wand Base DC"]
  },
  wondrousMissingPrereqDc: {
    label: "Missing Spell Prereq (+DC)",
    category: "Pacing & DCs",
    defaultLabel: "+50 DC each",
    shortHint: "Extra DC penalty for each spell prerequisite the crafter chooses to skip.",
    description: "Mirrors Pathfinder's +5 DC per bypassed spell prerequisite when crafting Wondrous Items.",
    example: "Skipping 2 unknown spell prerequisites adds +100 DC to the project.",
    impact: "Lower to +25 for looser spell access; raise to +75 to encourage party spellcaster cooperation.",
    related: ["Wondrous / Potion / Wand Base DC"]
  },
  wondrousCrossoverMinRank: {
    label: "Craft Crossover Min Ranks",
    category: "Pacing & DCs",
    defaultLabel: "50 Ranks",
    shortHint: "Minimum ranks in a Craft discipline before fitting Wondrous Items appear directly on its Craft Bench.",
    description: "Once a specialist (e.g., Leatherworker, Tailor, Jeweler, Armorsmith) reaches this rank threshold, thematically fitting Wondrous Items unlock right inside their main Craft Bench list.",
    example: "At 50 ranks in Craft (Leather), Boots of Elvenkind and Belts of Giant Strength appear directly on the Craft Bench.",
    impact: "Raise to 80–100 to keep Wondrous Items exclusively inside the Arcane Studio until high level.",
    related: ["Wondrous Items Tab & Craft Crossover"]
  },

  // ── Tab 4: Stations & Trades ──
  gateWorkshopTabsBySkill: {
    label: "Skill-Gated Workshop Tabs",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Hide crafting tabs and stations a player character isn't trained for (GMs always see everything with a lock badge).",
    description: "Keeps the player UI clean by only showing stations matching their trained skills (for example, a pure Weaponsmith won't see Brew Potions or Scribe Scrolls). GMs still see every tab with a small lock icon indicating GM override.",
    example: "A Fighter with Craft (Weapons) sees Craft Bench, Repair & Salvage, and Projects — not Alchemy or Calligraphy.",
    impact: "Turn OFF if you want players to browse all Workshop stations freely even before investing ranks.",
    related: ["Strict Craft Exclusivity"]
  },
  strictCraftExclusivity: {
    label: "Strict Craft Exclusivity",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Keep specialized trades distinct (e.g., leather armor belongs to Leatherworker, wood shields to Carpenter).",
    description: "Prevents overlap between specialized PF1e trades so each craft skill has a clear identity — Armorsmith makes metal armor/shields, Weaponsmith makes metal weapons, Leatherworker makes hides/boots/gloves, Carpenter makes woodcraft/wands/staves, and Calligraphy owns scrolls.",
    example: "With Exclusivity ON, Armorsmiths craft Breastplates and Chainmail, while Leatherworkers craft Studded Leather and Boots.",
    impact: "Turn OFF for looser, more overlapping recipe lists.",
    related: ["Skill-Gated Workshop Tabs"]
  },
  enableWondrousCrafting: {
    label: "Wondrous Items Tab & Craft Crossover",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Enable the Wondrous Items station in Arcane Studio and high-rank Craft Bench crossovers.",
    description: "Unlocks crafting of Wondrous Items, Rings, Amulets, Cloaks, Belts, and Rods using the unified D200 speed and variance engine.",
    example: "Players with Jewelry + Spellcraft can craft Rings of Protection and Amulets of Natural Armor.",
    impact: "Turn OFF in low-magic campaigns where wondrous relics can only be found, not crafted."
  },
  enableEnhancedAlchemy: {
    label: "Enhanced / Leveled-Up Alchemy Tiers",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Allow high-rank alchemists to brew stronger tiers of alchemical gear and potions (Concentrated, Grandmaster, etc.).",
    description: "Unlocks higher potency tiers on alchemical flasks and potions as Craft (Alchemy) ranks grow, scaling damage/healing dice, save DCs, and durations.",
    example: "A rank-80 alchemist can brew Alchemist's Fire with extra damage dice and higher splash potency.",
    impact: "Turn OFF to keep alchemy strictly at baseline PF1e stats.",
    related: ["Arcane-Infused Alchemy", "High-Roll Bonus Dose Yield (+1)"]
  },
  enableAlchemyInfusions: {
    label: "Arcane-Infused Alchemy",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Allow attaching special alchemical/arcane infusions (Lingering, Seeking, Stabilized, etc.) for extra DC.",
    description: "Lets advanced alchemists add modular rider effects onto potions and alchemical items in exchange for higher crafting DCs.",
    example: "Adding a Lingering infusion to Acid Flask raises DC and extends burn duration.",
    impact: "Turn OFF for simpler potion/alchemy crafting without extra modifiers.",
    related: ["Enhanced / Leveled-Up Alchemy Tiers"]
  },
  enableAlchemyBatchYield: {
    label: "High-Roll Bonus Flask / Dose Yield (+1)",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Rolling Tier +3 or +4 on Batch Yield produces an extra bonus flask, potion, or poison dose for free.",
    description: "Rewards skilled alchemists and poisoners on high Batch Yield completion rolls by producing +1 extra dose from the same ingredients.",
    example: "Brewing a Potion of Cure Light Wounds with a Tier +3 Batch Yield roll yields 2 potions instead of 1.",
    impact: "Turn OFF if you want 1 craft project to strictly equal 1 consumable.",
    related: ["Enhanced / Leveled-Up Alchemy Tiers"]
  },
  alchemyMaxPotionSpellLevel: {
    label: "Max Brewable Potion Spell Level",
    category: "Stations & Trades",
    defaultLabel: "Level 3 (Classic PF1e)",
    shortHint: "Highest spell level allowed in the Brew Potions station (PF1e default is Level 3).",
    description: "Filters which spells appear in the Brew Potions catalog. Standard Pathfinder caps potions at 3rd-level spells.",
    example: "Raising to Level 4 allows brewing Potions of Restoration, Freedom of Movement, or Stoneskin.",
    impact: "Keep at Lv 3 for PF1e balance; raise to Lv 4–6 for high-magic alchemy campaigns."
  },
  calligraphyControlsScrolls: {
    label: "Calligraphy Governs Scrolls (Legacy Fallback)",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Applies when Backing Trade Mode is OFF — keeps Craft (Calligraphy) required for scrolls instead of Spellcraft alone.",
    description: "When Backing Trade Mode is ON, Calligraphy already backs Scroll Scribing automatically. If you ever turn Backing Trade Mode OFF, this toggle decides whether scrolls still require Craft (Calligraphy).",
    example: "With Backing Trade OFF and this ON, wizards still need Craft (Calligraphy) to scribe scrolls.",
    impact: "Only matters when 'Require Backing Craft/Profession + Scaling Spellcraft' is turned OFF.",
    related: ["Require Backing Craft/Profession + Scaling Spellcraft", "Illuminated Scrolls & Flourishes"]
  },
  enableIlluminatedScrolls: {
    label: "Illuminated Scrolls & Metamagic Flourishes",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Unlock higher Calligraphy script tiers and optional flourishes (Twin-Scribe, Empowered Ink, etc.) on scrolls.",
    description: "Lets skilled calligraphers inscribe higher-grade scrolls with enhanced Save DCs, Effective Caster Level, or multi-use charges for higher crafting DCs.",
    example: "Adding Twin-Scribe creates a 2-charge scroll at increased crafting DC and value.",
    impact: "Turn OFF to restrict scrolls to classic single-use PF1e scrolls.",
    related: ["Calligraphy Governs Scrolls (Legacy Fallback)"]
  },
  enableWandStaffBuilder: {
    label: "Wands, Rods & Staves Tab",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Enable the Wand & Staffwright Forge (10/25/50-charge Wands and Rechargeable Staves with Core Woods & Focus Crystals).",
    description: "Unlocks custom wand and staff creation backed by Craft (Carpentry / Woodcraft) and Spellcraft, including custom wood cores and focus crystals.",
    example: "Carving an Elderwood Wand of Magic Missile with a Quartz Focus Crystal.",
    impact: "Turn OFF if you prefer using only pre-made compendium wands."
  },
  enableMasterVenomcraft: {
    label: "Broadened Master Venomcraft (Poisons & Blights)",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Unlock Venomcraft potency tiers and delivery vector conversions (Blade-Coated, Contact, Vapor, Odorless) for poisons.",
    description: "Expands Craft (Poison) to cover poisons, toxins, venoms, antidotes, and blights with upgradable virulence tiers and delivery vector modifiers.",
    example: "Converting an injury poison into a Stabilized Blade Coating that lasts for 2 hits.",
    impact: "Turn OFF to keep poisons strictly at baseline PF1e stats."
  },
  enablePf1eAbilities: {
    label: "PF1e Class / Feat / Trait Crafting Bonuses",
    category: "Stations & Trades",
    defaultLabel: "On",
    shortHint: "Automatically detect PF1e crafting feats, traits, and class features on actor sheets and apply their Workshop bonuses.",
    description: "Reads the character's sheet for official PF1e crafting abilities (like Dwarf Craftsman, Hedge Magician, Valet Familiar, Cooperative Crafting, Arcane Builder, Soulforger) and applies their speed, check, GP discount, or strike bonuses within the GM caps below.",
    example: "A character with Hedge Magician automatically receives -5% GP cost and sees it annotated on both the feat sheet and Workshop banner.",
    impact: "Turn OFF to ignore PF1e ability bonuses completely, or uncheck individual abilities in the checklist below.",
    related: ["Max Ability Speed Bonus Cap", "Max Ability GP Discount Cap", "Max Extra Strikes Cap", "Max Eureka Range Expansion"]
  },
  abilityMaxSpeedBonus: {
    label: "Max Ability Speed Bonus Cap",
    category: "Stations & Trades",
    defaultLabel: "+1.5x",
    shortHint: "Maximum combined crafting speed bonus a character can stack from PF1e feats, traits, and class features.",
    description: "Prevents extreme PF1e feat/familiar stacking from reducing multi-week crafts to 5 minutes.",
    example: "At +1.5x cap, stacking Valet Familiar (+1.0x) and Cooperative Crafting (+1.0x) caps at +1.5x bonus (2.5x total speed).",
    impact: "Lower to +0.5x for tight control; raise to +3.0x to let dedicated crafter builds fly.",
    related: ["PF1e Class / Feat / Trait Crafting Bonuses"]
  },
  abilityMaxGoldDiscountPct: {
    label: "Max Ability GP Discount Cap",
    category: "Stations & Trades",
    defaultLabel: "15%",
    shortHint: "Maximum combined crafting gold cost reduction from feats/traits (like Hedge Magician & Spark of Creation).",
    description: "Prevents infinite money exploits where stacked PF1e crafting discounts drop creation cost below merchant sell price (50%).",
    example: "At 15% cap, stacking three -5% traits stops cleanly at -15% total GP discount.",
    impact: "Never raise above 25–30% unless you want crafters profiting by selling crafted magic items back to shops.",
    related: ["Mundane Gold Cost %", "Magic Gold Cost %"]
  },
  abilityMaxExtraStrikes: {
    label: "Max Extra Strikes Cap",
    category: "Stations & Trades",
    defaultLabel: "+2 Strikes",
    shortHint: "Maximum extra failure strikes a character can gain from crafting feats or class features.",
    description: "Caps how much extra failure buffer abilities can add on top of the base project strike limit.",
    example: "With 3 base strikes and +2 cap, a master artisan can hold at most 5 strikes.",
    impact: "Set to 0 to keep strike limits identical for all characters.",
    related: ["Fixed Strike Limit"]
  },
  abilityMaxBoonBonus: {
    label: "Max Eureka Range Expansion",
    category: "Stations & Trades",
    defaultLabel: "+10 (181–200 max)",
    shortHint: "Maximum points abilities can widen the Natural 191–200 Eureka Boon range (e.g., +10 allows 181–200).",
    description: "Caps how far traits, feats, or custom GM crafting items can lower the natural d200 threshold needed to trigger a Eureka Boon.",
    example: "Default Eureka triggers on 191–200. With +10 cap, abilities can widen it at most to 181–200 (10% chance).",
    impact: "Raise toward +20 for frequent crits on master crafters; set to 0 to lock Eureka strictly at 191–200.",
    related: ["Nat 1–10 Flaws & Nat 191–200 Eureka Boons"]
  }
};

/**
 * Helper converting stored speed divisors (`1500` mundane / `300` magic) to intuitive speed multipliers (`1.0x`) and back.
 */
export function divisorToSpeedMult(divisor, baseDivisor) {
  const d = Math.max(25, Number(divisor || baseDivisor));
  const raw = baseDivisor / d;
  return Math.max(0.25, Math.min(4.0, Math.round(raw * 20) / 20));
}

export function speedMultToDivisor(mult, baseDivisor, minDiv = 50) {
  const m = Math.max(0.25, Math.min(4.0, Number(mult || 1.0)));
  return Math.max(minDiv, Math.round(baseDivisor / m));
}

/**
 * Opens the Crafting Rules & PF1e Abilities Reference dialog for the active actor.
 */
export function openWorkshopReferenceDialog(workshopApp) {
  const gmCfg = getWorkshopGmConfig();
  const disabledMap = gmCfg.disabledAbilities || {};
  const actor = workshopApp?.actor;
  const actorHasRule = (rule) => (actor?.items?.contents || []).some(it => {
    if (rule.itemTypes && !rule.itemTypes.includes(it.type)) return false;
    return rule.pattern.test(String(it.name || ""));
  });

  const rowsHtml = PF1E_CRAFTING_ABILITY_RULES.map(r => {
    const enabled = gmCfg.enablePf1eAbilities !== false && disabledMap[r.id] !== true;
    const owned = actorHasRule(r);
    return `
      <div class="aeris-card" style="padding:7px 9px; border-left:3px solid ${!enabled ? "#636e72" : owned ? "var(--aeris-success)" : "var(--aeris-accent)"}; opacity:${enabled ? "1" : "0.6"};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:2px;">
          <strong>${r.label} <span style="color:var(--aeris-text-muted); font-weight:400;">(${r.source})</span></strong>
          <span style="font-size:0.78em; font-weight:700; color:${!enabled ? "var(--aeris-danger)" : owned ? "var(--aeris-success)" : "var(--aeris-text-muted)"};">
            ${!enabled ? "Disabled by GM" : owned ? "Active on Character" : r.scopeLabel}
          </span>
        </div>
        <div style="font-size:0.86em; color:var(--aeris-text);">${r.summary}</div>
      </div>
    `;
  }).join("");

  const econLabel = gmCfg.goldOnlyMode
    ? `Gold-Only Mode (${gmCfg.mundaneGoldCostPct ?? 33}% mundane / ${gmCfg.magicGoldCostPct ?? 50}% magic GP; no physical materials)`
    : gmCfg.deductCraftingGold
      ? `Materials + Gold (${gmCfg.mundaneGoldCostPct ?? 33}% mundane / ${gmCfg.magicGoldCostPct ?? 50}% magic GP)`
      : "Materials Only";

  new DialogV2({
    window: { title: "D200 Skills — Workshop & Class Abilities Reference", resizable: true },
    position: { width: 720, height: 700 },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"],
    content: `
      <div class="aeris-dialog-form">
        <div class="aeris-callout">
          <div><strong>Economy:</strong> ${econLabel} | <strong>Magic Backing:</strong> ${gmCfg.requireTradeForMagicCrafting !== false ? `Trade Skill + Scaling Spellcraft (Base ${gmCfg.spellcraftMinRankBase ?? 10}, +${gmCfg.spellcraftRankPerEnh ?? 20}/Enh, +${gmCfg.spellcraftRankPerCl ?? 10}/CL)` : "Standalone Spellcraft Allowed"} | <strong>Strict Crafting Feats:</strong> ${gmCfg.requireMagicCraftingFeats ? "Required" : "Optional Bonus"}.</div>
          <div style="margin-top:4px;"><strong>Stacking Caps:</strong> Max Speed <strong>+${Number(gmCfg.abilityMaxSpeedBonus ?? 1.5).toFixed(2)}x</strong> | Max GP Discount <strong>-${gmCfg.abilityMaxGoldDiscountPct ?? 15}%</strong> | Max Extra Strikes <strong>+${gmCfg.abilityMaxExtraStrikes ?? 2}</strong> | Max Eureka Range <strong>+${gmCfg.abilityMaxBoonBonus ?? 10}</strong>.</div>
        </div>

        <div class="aeris-card">
          <div class="aeris-section-title" style="margin-bottom:6px;">Magic &amp; Wondrous Crafting Rules</div>
          <div style="font-size:0.86em; line-height:1.45;">
            - <strong>Backing Profession + Spellcraft Gate:</strong> When enabled, Spellcraft acts as a scaling co-requirement alongside a matching Craft/Profession trade skill rather than a standalone crafting skill.<br/>
            - <strong>Strict Feat Gate Mode:</strong> When enabled by the GM, each magic craft requires the matching PF1e Item Creation Feat (Craft Magic Arms and Armor, Brew Potion, Scribe Scroll, Craft Wand, Craft Staff, Forge Ring, Craft Rod, or Craft Wondrous Item).<br/>
            - <strong>Wondrous Variance &amp; <code>{=value}</code> Markers:</strong> Wondrous items automatically vary structured bonuses, uses/day, durations, ranges, and explicit <code>{=value | Label}</code> markers in descriptions.<br/>
            - <strong>High-Rank Craft Crossover:</strong> At <strong>${gmCfg.wondrousCrossoverMinRank ?? 50}+ ranks</strong> in a matching trade, fitting Wondrous Items unlock directly in the Craft Bench.
          </div>
        </div>

        <div class="aeris-section-title">Pathfinder 1e Crafting Feats, Class Features &amp; Traits (${PF1E_CRAFTING_ABILITY_RULES.length})</div>
        ${rowsHtml}
      </div>
    `,
    buttons: [{ action: "close", label: "Close Reference", default: true }]
  }).render({ force: true });
}

/**
 * Opens the Self-Documenting Tabbed GM Workshop Control Center dialog.
 * Every control uses `SettingsHelpKit` for hover summaries + click-to-open `?` Setting Guide popups.
 */
export function openGmWorkshopSettingsDialog(workshopApp) {
  const gmSettings = getWorkshopGmConfig();
  const disabledMap = gmSettings.disabledAbilities || {};
  const savedPacksMap = getSafeSetting("craftCompendiums", {});
  const disciplines = workshopApp._getAvailableCraftDisciplines();
  const currentDisc = disciplines.find(d => d.key === workshopApp.selectedDiscipline) || disciplines[0];
  const activePacks = new Set(savedPacksMap[currentDisc.type] || []);
  const activeWondrousPacks = new Set(savedPacksMap.wondrous || []);
  const allItemPacks = game.packs.filter(p => p.documentName === "Item");

  const nonEquipRegex = /(class|spell|feat|buff|race|racial|template|skill|monster-abil|companion|mythic)/i;
  const primaryPacks = allItemPacks.filter(p => !nonEquipRegex.test(`${p.collection} ${p.metadata.label}`));
  const otherPacks = allItemPacks.filter(p => nonEquipRegex.test(`${p.collection} ${p.metadata.label}`));

  const renderPackCb = (p, cls = "gm-pack-cb", setRef = activePacks) => `
    <label class="aeris-pack-item" title="${p.metadata.label} (${p.collection})">
      <input type="checkbox" class="${cls}" value="${p.collection}" ${setRef.has(p.collection) ? "checked" : ""}>
      <span>${p.metadata.label} <code>(${p.collection})</code></span>
    </label>
  `;

  const abilityTogglesHtml = PF1E_CRAFTING_ABILITY_RULES.map(r => `
    <label class="aeris-pack-item" title="${r.summary}">
      <input type="checkbox" class="gm-ability-cb" value="${r.id}" ${disabledMap[r.id] !== true ? "checked" : ""}>
      <span><strong>${r.label}</strong> <code>(${r.source})</code></span>
    </label>
  `).join("");

  const D = WORKSHOP_SETTING_DOCS;
  const toggle = (id, key, checked, strong = false) =>
    SettingsHelpKit.renderSettingToggle({ id, docKey: key, doc: D[key], checked, strong });
  const slider = (id, key, value, opts = {}) =>
    SettingsHelpKit.renderSettingSlider({ id, docKey: key, doc: D[key], value, ...opts });
  const num = (id, key, value, opts = {}) =>
    SettingsHelpKit.renderSettingNumber({ id, docKey: key, doc: D[key], value, ...opts });
  const sel = (id, key, value, options, subText = "") =>
    SettingsHelpKit.renderSettingSelect({ id, docKey: key, doc: D[key], value, options, subText });

  const currentEconomyMode = gmSettings.goldOnlyMode
    ? "gold_only"
    : gmSettings.deductCraftingGold
      ? "materials_and_gold"
      : "materials_only";

  const mundaneSpeedMult = divisorToSpeedMult(gmSettings.mundaneSpeedDivisor ?? 1500, 1500);
  const magicSpeedMult = divisorToSpeedMult(gmSettings.magicSpeedDivisor ?? 300, 300);

  const gmDialog = new DialogV2({
    window: { title: `GM Workshop Control Center — ${currentDisc.label}`, resizable: true },
    position: { width: 820, height: 760 },
    classes: ["aeris-workshop-app", "aeris-settings-dialog"],
    content: `
      <form class="aeris-dialog-form">
        <div class="d200-settings-tabs" role="tablist">
          <button type="button" class="d200-settings-tab-btn active" data-pane="modes">Modes &amp; Economy</button>
          <button type="button" class="d200-settings-tab-btn" data-pane="variance">Variance &amp; Quality</button>
          <button type="button" class="d200-settings-tab-btn" data-pane="pacing">Pacing &amp; DCs</button>
          <button type="button" class="d200-settings-tab-btn" data-pane="stations">Stations &amp; Trades</button>
          <button type="button" class="d200-settings-tab-btn" data-pane="compendiums">Compendiums</button>
        </div>

        <!-- ════════ TAB 1: MODES & ECONOMY ════════ -->
        <div class="d200-settings-pane" data-pane="modes">
          <div class="aeris-card" style="margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:8px;">Crafting Economy &amp; Gold Cost Sliders</div>
            <div style="margin-bottom:10px;">
              ${sel("gm-economy-mode", "economyMode", currentEconomyMode, [
                { value: "materials_only", label: "Materials Only (Gather / Buy Physical Stock; No Upfront GP)" },
                { value: "materials_and_gold", label: "Materials + Gold Cost (Requires Stock AND Upfront GP)" },
                { value: "gold_only", label: "Gold-Only Mode (Skip All Physical Materials; Classic PF1e GP Cost)" }
              ], "Hover or click ? next to any setting for a plain-English explanation and gameplay example.")}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
              ${slider("gm-mundane-gp-pct", "mundaneGoldCostPct", gmSettings.mundaneGoldCostPct ?? 33, {
                min: 0, max: 100, step: 1, unit: "%",
                subText: "Default 33% (exact 1/3 market price)."
              })}
              ${slider("gm-magic-gp-pct", "magicGoldCostPct", gmSettings.magicGoldCostPct ?? 50, {
                min: 0, max: 100, step: 1, unit: "%",
                subText: "Default 50% (classic 1/2 market price)."
              })}
            </div>
          </div>

          <div class="aeris-card" style="margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:8px;">Magic Crafting Requirements &amp; Spellcraft Scaling</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:10px;">
              ${toggle("gm-req-trade-magic", "requireTradeForMagicCrafting", gmSettings.requireTradeForMagicCrafting !== false, true)}
              ${toggle("gm-req-magic-feats", "requireMagicCraftingFeats", Boolean(gmSettings.requireMagicCraftingFeats), true)}
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px;">
              ${num("gm-spl-base", "spellcraftMinRankBase", gmSettings.spellcraftMinRankBase ?? 10, { min: 0, max: 200 })}
              ${num("gm-spl-enh", "spellcraftRankPerEnh", gmSettings.spellcraftRankPerEnh ?? 20, { min: 0, max: 100 })}
              ${num("gm-spl-cl", "spellcraftRankPerCl", gmSettings.spellcraftRankPerCl ?? 10, { min: 0, max: 100 })}
            </div>
            <div id="gm-spl-gate-preview" class="d200-dc-preview-strip" style="margin-top:8px;"></div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:8px;">Artisan Tools &amp; Workbench Proximity</div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:10px;">
              ${toggle("gm-require-tools", "requireTradeTools", getSafeSetting("requireTradeTools", true) !== false)}
              ${toggle("gm-tiered-tools", "enforceTieredTools", gmSettings.enforceTieredTools !== false)}
              ${toggle("gm-require-station", "requireCraftingStation", getSafeSetting("requireCraftingStation", false) === true)}
            </div>
            <div style="display:grid; grid-template-columns: 0.75fr 1.25fr; gap:10px; align-items:end; margin-bottom:8px;">
              ${num("gm-station-range", "craftingStationRange", getSafeSetting("craftingStationRange", 15), { min: 5, max: 200 })}
              <div style="display:flex; gap:6px; align-items:end;">
                <div style="flex:1;">
                  <label class="aeris-field-label">Tag Selected Token / Tile as Station</label>
                  <select id="gm-tag-station-type">
                    <option value="universal">Universal Workshop</option>
                    ${Object.entries(WORKBENCH_STATION_RULES).filter(([k]) => k !== "general").map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}
                  </select>
                </div>
                <button type="button" id="gm-tag-station-btn" class="aeris-btn-mini" style="height:28px;">Tag</button>
              </div>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:6px; border-top:1px solid var(--aeris-border);">
              <span style="font-size:0.8em; color:var(--aeris-text-muted);">World compendium holds Standard, Masterwork (+20), and Runeforged (+50) tools for all trades:</span>
              <button type="button" id="gm-open-tools-compendium-btn" class="aeris-btn-mini" style="white-space:nowrap;">Open / Seed Tools Compendium</button>
            </div>
          </div>
        </div>

        <!-- ════════ TAB 2: VARIANCE & QUALITY ════════ -->
        <div class="d200-settings-pane" data-pane="variance" style="display:none;">
          <div class="aeris-card" style="margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:8px;">D200 Roll Variance &amp; Eureka Boons</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:10px;">
              ${toggle("gm-en-facets", "enableIndependentFacets", gmSettings.enableIndependentFacets !== false, true)}
              ${toggle("gm-en-wond-var", "enableWondrousNumericVariance", gmSettings.enableWondrousNumericVariance !== false, true)}
              ${toggle("gm-flaw-boon-cb", "flawBoonEnabled", gmSettings.flawBoonEnabled !== false)}
              ${toggle("gm-en-hp-eureka", "allowHighPowerEurekaMods", gmSettings.allowHighPowerEurekaMods !== false)}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
              ${slider("gm-facet-weight", "facetOwnRollWeight", gmSettings.facetOwnRollWeight ?? 65, {
                min: 10, max: 100, step: 5, unit: "%",
                subText: "Balance between fresh stat roll and logged shift average."
              })}
              ${slider("gm-eureka-mult", "eurekaSpeedMult", gmSettings.eurekaSpeedMult ?? 1.5, {
                min: 1.0, max: 3.0, step: 0.1, unit: "x", decimals: 1,
                subText: "Progress multiplier on Nat 191–200 Eureka rolls."
              })}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
              ${num("gm-step-mos", "successStepMos", gmSettings.successStepMos ?? 50, { min: 10, max: 150, subText: "Beat DC by this much per +1 Quality Tier." })}
              ${num("gm-step-mof", "failureStepMof", gmSettings.failureStepMof ?? 40, { min: 10, max: 150, subText: "Miss DC by this much per -1 Flaw Tier." })}
            </div>
          </div>

          <div class="aeris-card" style="margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:8px;">Rough Work, Failure Tolerance &amp; Limit-Breaks</div>
            <div style="margin-bottom:8px;">
              ${toggle("gm-en-rough", "enableRoughWork", gmSettings.enableRoughWork !== false)}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
              ${num("gm-rough-thresh", "roughWorkThreshold", gmSettings.roughWorkThreshold ?? 50, { min: 5, max: 150, subText: "Misses smaller than this log Rough Work." })}
              ${slider("gm-rough-pct", "roughWorkProgressPct", gmSettings.roughWorkProgressPct ?? 40, {
                min: 5, max: 95, step: 5, unit: "%",
                subText: "Share of normal shift progress kept on Rough Work."
              })}
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:10px;">
              ${sel("gm-fail-mode", "failMode", gmSettings.failMode || "strikes", [
                { value: "strikes", label: "Strikes Tolerance" },
                { value: "zero", label: "Zero-Progress Ruin (0 GP)" }
              ])}
              ${sel("gm-strike-type", "strikeThresholdType", gmSettings.strikeThresholdType === "dynamic" ? "dynamic" : "fixed", [
                { value: "fixed", label: "Fixed Strikes" },
                { value: "dynamic", label: "Dynamic (Shifts / 3)" }
              ])}
              ${num("gm-fixed-strikes", "fixedStrikes", gmSettings.fixedStrikes || 3, { min: 1, max: 15 })}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
              ${num("gm-lb-rank", "limitBreakMinRank", gmSettings.limitBreakMinRank || 100, { min: 10, max: 200 })}
              ${num("gm-lb-daily", "limitBreakMaxDaily", gmSettings.limitBreakMaxDaily || 1, { min: 1, max: 10 })}
            </div>
          </div>

          <div class="aeris-card" style="margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:8px;">Arcane Backlash (Enchanting Failures)</div>
            <div style="display:grid; grid-template-columns: 1.2fr 0.8fr; gap:10px; align-items:center;">
              ${slider("gm-backlash-mult", "backlashSeverityMult", gmSettings.backlashSeverityMult ?? 1.0, {
                min: 0.0, max: 3.0, step: 0.1, unit: "x", decimals: 1,
                subText: "Set to 0.0x to disable structural item damage on failed enchants."
              })}
              ${toggle("gm-hardness-soak", "hardnessSoakEnabled", gmSettings.hardnessSoakEnabled !== false)}
            </div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:8px;">Universal Item Rework / Reforge &amp; Mandatory Coupled Facets</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:10px; align-items:center;">
              ${toggle("gm-en-rework", "enableRework", gmSettings.enableRework !== false, true)}
              ${sel("gm-rw-mode", "reworkExtraFacetMode", gmSettings.reworkExtraFacetMode === "random_coupled" ? "random_coupled" : "player_picks", [
                { value: "player_picks", label: "Player Picks Extra Exposed Facets" },
                { value: "random_coupled", label: "Random Coupled Facet Risk" }
              ])}
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; margin-bottom:10px;">
              ${slider("gm-rw-dc-base", "reworkBaseDcBonus", gmSettings.reworkBaseDcBonus ?? 60, { min: 10, max: 140, step: 5, prefix: "+" })}
              ${slider("gm-rw-dc-esc", "reworkDcEscalation", gmSettings.reworkDcEscalation ?? 35, { min: 0, max: 80, step: 5, prefix: "+" })}
              ${slider("gm-rw-dc-facet", "reworkExtraFacetDcStep", gmSettings.reworkExtraFacetDcStep ?? 25, { min: 0, max: 60, step: 5, prefix: "+" })}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
              ${num("gm-rw-max", "reworkMaxPerItem", gmSettings.reworkMaxPerItem ?? 2, { min: 1, max: 10 })}
              ${slider("gm-rw-cost", "reworkCostPct", gmSettings.reworkCostPct ?? 30, { min: 5, max: 100, step: 5, unit: "%" })}
            </div>
            <div style="padding-top:6px; border-top:1px solid var(--aeris-border);">
              <div class="d200-set-head" style="margin-bottom:6px;">
                <span class="d200-set-label">${D.reworkMinFacetsByTrade.label} (1–4 Facets Exposed Simultaneously)</span>
                ${SettingsHelpKit.renderHelpButton("reworkMinFacetsByTrade", D.reworkMinFacetsByTrade)}
              </div>
              <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:6px; font-size:0.8em;">
                ${Object.entries(REWORK_TRADE_META).map(([tk, meta]) => {
                  const curVal = Number((gmSettings.reworkMinFacetsByTrade || DEFAULT_WORKSHOP_GM_CONFIG.reworkMinFacetsByTrade || {})[tk] ?? 1);
                  return `
                    <label style="display:flex; flex-direction:column; gap:2px; padding:4px 6px; background:#11141c; border:1px solid var(--aeris-border); border-radius:4px;">
                      <span style="color:var(--aeris-text-muted); font-size:0.92em;">${meta.label}</span>
                      <input type="number" class="gm-rw-trade-min" data-trade="${tk}" value="${curVal}" min="1" max="4" style="width:100%;">
                    </label>
                  `;
                }).join("")}
              </div>
            </div>
          </div>
        </div>

        <!-- ════════ TAB 3: PACING & DCS ════════ -->
        <div class="d200-settings-pane" data-pane="pacing" style="display:none;">
          <div class="aeris-card" style="margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:8px;">Crafting Speed Sliders &amp; Allowed Shifts</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
              ${slider("gm-mundane-speed", "mundaneSpeedMult", mundaneSpeedMult, {
                min: 0.25, max: 4.0, step: 0.05, unit: "x", decimals: 2,
                subText: "Adjusts hourly GP progress for mundane crafting."
              })}
              ${slider("gm-magic-speed", "magicSpeedMult", magicSpeedMult, {
                min: 0.25, max: 4.0, step: 0.05, unit: "x", decimals: 2,
                subText: "Adjusts hourly GP progress for magic & wondrous crafting."
              })}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px; align-items:start;">
              ${slider("gm-max-mastery", "maxRankMasteryMult", gmSettings.maxRankMasteryMult ?? 3.0, {
                min: 1.0, max: 5.0, step: 0.1, unit: "x", decimals: 1,
                subText: "Passive speed ceiling earned from skill ranks."
              })}
              <div class="d200-set-slider-field">
                <div class="d200-set-head" style="margin-bottom:5px;">
                  <span class="d200-set-label">${D.shiftIncrements.label}</span>
                  ${SettingsHelpKit.renderHelpButton("shiftIncrements", D.shiftIncrements)}
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:5px; font-size:0.84em;">
                  <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-1h" ${gmSettings.enable1HourShift !== false ? "checked" : ""}> 1 Hour</label>
                  <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-4h" ${gmSettings.enable4HourShift !== false ? "checked" : ""}> 4 Hours</label>
                  <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-8h" ${gmSettings.enable8HourShift !== false ? "checked" : ""}> 8 Hours</label>
                  <label style="display:flex; align-items:center; gap:5px; cursor:pointer;"><input type="checkbox" id="gm-shift-56h" ${gmSettings.enableWeeklyShift !== false ? "checked" : ""}> Weekly (56h)</label>
                </div>
              </div>
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:10px;">
              ${num("gm-salv-light", "salvageMinutesLight", gmSettings.salvageMinutesLight ?? 15, { min: 1, max: 120 })}
              ${num("gm-salv-heavy", "salvageMinutesHeavy", gmSettings.salvageMinutesHeavy ?? 30, { min: 1, max: 240 })}
              ${num("gm-disench-min", "disenchantMinutes", gmSettings.disenchantMinutes ?? 30, { min: 1, max: 240 })}
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:8px;">
              ${num("gm-salv-dc", "salvageBaseDc", gmSettings.salvageBaseDc ?? 140, { min: 80, max: 300 })}
              ${num("gm-disench-dc", "disenchantBaseDc", gmSettings.disenchantBaseDc ?? 170, { min: 100, max: 350 })}
              ${slider("gm-salv-ruin", "salvageRuinMargin", gmSettings.salvageRuinMargin ?? 50, { min: 20, max: 100, step: 5 })}
            </div>
            <div style="margin-bottom:10px;">
              ${toggle("gm-salv-req-prof", "requireSalvageProficiency", gmSettings.requireSalvageProficiency !== false, true)}
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; padding-top:8px; border-top:1px solid var(--aeris-border); align-items:center;">
              ${toggle("gm-en-quickcraft", "enableQuickCraft", gmSettings.enableQuickCraft !== false, true)}
              ${slider("gm-quickcraft-hrs", "quickCraftMaxHours", gmSettings.quickCraftMaxHours ?? 4, {
                min: 1, max: 16, step: 1, unit: "h",
                subText: "Crafts estimating at or under this cap unlock 1-Shift Quick Craft."
              })}
            </div>
          </div>

          <div class="aeris-card" style="margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:8px;">Mundane Gear &amp; Artisan Tool DCs</div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px; margin-bottom:8px;">
              ${num("gm-dc-simple", "simpleMundaneDc", gmSettings.simpleMundaneDc ?? 120, { min: 50, max: 400 })}
              ${num("gm-dc-martial", "martialMundaneDc", gmSettings.martialMundaneDc ?? 150, { min: 50, max: 400 })}
              ${num("gm-dc-exotic", "exoticMundaneDc", gmSettings.exoticMundaneDc ?? 180, { min: 50, max: 400 })}
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:8px;">
              ${num("gm-dc-tool-std", "standardToolDc", gmSettings.standardToolDc ?? 130, { min: 50, max: 400 })}
              ${num("gm-dc-tool-mw", "masterworkToolDc", gmSettings.masterworkToolDc ?? 185, { min: 50, max: 400 })}
              ${num("gm-dc-tool-mag", "magicToolDc", gmSettings.magicToolDc ?? 245, { min: 50, max: 500 })}
            </div>
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:8px;">Enchanting &amp; Wondrous DC Curves</div>
            <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px; margin-bottom:8px;">
              ${num("gm-dc-magbase", "magicBaseDc", gmSettings.magicBaseDc ?? 220, { min: 50, max: 500 })}
              ${num("gm-dc-maglin", "magicLinear", gmSettings.magicLinear ?? 15, { min: 0, max: 100 })}
              ${num("gm-dc-magquad", "magicQuad", gmSettings.magicQuad ?? 5, { min: 0, max: 50 })}
              ${num("gm-dc-magrush", "magicRushedDc", gmSettings.magicRushedDc ?? 50, { min: 0, max: 200 })}
            </div>
            <div id="gm-enchant-dc-preview" class="d200-dc-preview-strip" style="margin-bottom:10px;"></div>
            <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:8px;">
              ${num("gm-dc-wondbase", "wondrousBaseDc", gmSettings.wondrousBaseDc ?? 150, { min: 50, max: 400 })}
              ${num("gm-dc-wondcl", "wondrousClStep", gmSettings.wondrousClStep ?? 10, { min: 0, max: 50 })}
              ${num("gm-dc-wondpre", "wondrousMissingPrereqDc", gmSettings.wondrousMissingPrereqDc ?? 50, { min: 0, max: 150 })}
              ${num("gm-wond-cross-rank", "wondrousCrossoverMinRank", gmSettings.wondrousCrossoverMinRank ?? 50, { min: 1, max: 200 })}
            </div>
          </div>
        </div>

        <!-- ════════ TAB 4: STATIONS & TRADES ════════ -->
        <div class="d200-settings-pane" data-pane="stations" style="display:none;">
          <div class="aeris-card" style="margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:8px;">Trade Visibility &amp; Specialty Stations</div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:10px;">
              ${toggle("gm-gate-tabs", "gateWorkshopTabsBySkill", gmSettings.gateWorkshopTabsBySkill !== false)}
              ${toggle("gm-strict-excl", "strictCraftExclusivity", gmSettings.strictCraftExclusivity !== false)}
              ${toggle("gm-en-wondrous", "enableWondrousCrafting", gmSettings.enableWondrousCrafting !== false)}
              ${toggle("gm-en-wands", "enableWandStaffBuilder", gmSettings.enableWandStaffBuilder !== false)}
              ${toggle("gm-en-enh-alch", "enableEnhancedAlchemy", gmSettings.enableEnhancedAlchemy !== false)}
              ${toggle("gm-en-alch-inf", "enableAlchemyInfusions", gmSettings.enableAlchemyInfusions !== false)}
              ${toggle("gm-en-alch-yield", "enableAlchemyBatchYield", gmSettings.enableAlchemyBatchYield !== false)}
              ${toggle("gm-en-venom", "enableMasterVenomcraft", gmSettings.enableMasterVenomcraft !== false)}
              ${toggle("gm-cal-scrolls", "calligraphyControlsScrolls", gmSettings.calligraphyControlsScrolls !== false)}
              ${toggle("gm-en-illum-scrolls", "enableIlluminatedScrolls", gmSettings.enableIlluminatedScrolls !== false)}
            </div>
            ${slider("gm-alch-max-sl", "alchemyMaxPotionSpellLevel", gmSettings.alchemyMaxPotionSpellLevel ?? 3, {
              min: 1, max: 6, step: 1, prefix: "Level ",
              subText: "Highest spell circle allowed in Brew Potions (PF1e standard: Level 3)."
            })}
          </div>

          <div class="aeris-card" style="margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:8px;">PF1e Class / Feat / Trait Stacking Caps</div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
              <div style="flex:1; min-width:260px;">
                ${toggle("gm-en-abilities", "enablePf1eAbilities", gmSettings.enablePf1eAbilities !== false, true)}
              </div>
              <button type="button" id="gm-open-craft-effects-btn" class="aeris-btn-mini" style="border-color:var(--aeris-magic); color:#e6d4ff;">Custom Craft Rules &amp; Items (${(gmSettings.customAbilityRules || []).length})</button>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-bottom:10px;">
              ${slider("gm-cap-speed", "abilityMaxSpeedBonus", gmSettings.abilityMaxSpeedBonus ?? 1.5, {
                min: 0.0, max: 3.0, step: 0.1, prefix: "+", unit: "x", decimals: 1
              })}
              ${slider("gm-cap-disc", "abilityMaxGoldDiscountPct", gmSettings.abilityMaxGoldDiscountPct ?? 15, {
                min: 0, max: 50, step: 1, prefix: "-", unit: "%"
              })}
              ${slider("gm-cap-boon", "abilityMaxBoonBonus", gmSettings.abilityMaxBoonBonus ?? 10, {
                min: 0, max: 30, step: 1, prefix: "+",
                subText: "Max expansion of the Nat 191–200 Eureka window."
              })}
              ${num("gm-cap-strikes", "abilityMaxExtraStrikes", gmSettings.abilityMaxExtraStrikes ?? 2, { min: 0, max: 5 })}
            </div>
            <details class="aeris-details">
              <summary>Individual PF1e Ability Rules (${PF1E_CRAFTING_ABILITY_RULES.length} — Uncheck any to disable)</summary>
              <div class="aeris-pack-grid" style="margin-top:6px;">
                ${abilityTogglesHtml}
              </div>
            </details>
          </div>

          <div class="aeris-card">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <div class="aeris-section-title" style="margin:0;">Governing Skills — Workshop Trades (14) &amp; Salvage / Disenchant (2)</div>
              <div style="display:flex; align-items:center; gap:6px;">
                ${SettingsHelpKit.renderHelpButton("tradeSkillOverrides", D.tradeSkillOverrides)}
                ${SettingsHelpKit.renderHelpButton("salvageSkillOverrides", D.salvageSkillOverrides)}
                <button type="button" id="gm-reset-trade-skills-btn" class="aeris-btn-mini">Reset Skill Mappings</button>
              </div>
            </div>
            <div style="font-size:0.75em; color:var(--aeris-text-muted); margin-bottom:8px;">
              PF1e Standard Skill Keys: <code>${PF1E_STANDARD_SKILL_CHOICES.map(s => `${s.key}=${s.label}`).join(" · ")}</code>
            </div>
            <details class="aeris-details" style="margin-bottom:8px;">
              <summary><strong>Physical Salvage &amp; Arcane Disenchant Governing Skills (2 Modes)</strong></summary>
              <div style="display:flex; flex-direction:column; gap:5px; margin-top:6px;">
                ${Object.entries(DEFAULT_SALVAGE_SKILL_RULES).map(([mKey, baseRule]) => {
                  const eff = getEffectiveSkillRule(DEFAULT_SALVAGE_SKILL_RULES, mKey, gmSettings.salvageSkillOverrides);
                  return `
                    <div style="display:grid; grid-template-columns: 145px 150px 1fr; gap:6px; align-items:center; font-size:0.8em;">
                      <strong>${baseRule.label}</strong>
                      <input type="text" class="gm-salv-sk-keys" data-mode="${mKey}" value="${eff.keys.join(", ")}" placeholder="spl, kar, umd" title="Comma-separated PF1e standard skill keys" />
                      <input type="text" class="gm-salv-sk-kw" data-mode="${mKey}" value="${eff.keywords.replace(/"/g, "&quot;")}" placeholder="Craft/Prof keywords..." title="Comma-separated Craft/Profession keywords" />
                    </div>
                  `;
                }).join("")}
              </div>
            </details>
            <details class="aeris-details">
              <summary><strong>Workshop Craft / Profession Trade Routing (14 Disciplines)</strong></summary>
              <div style="display:flex; flex-direction:column; gap:5px; margin-top:6px;">
                ${Object.entries(DEFAULT_TRADE_SKILL_RULES).map(([tKey, baseRule]) => {
                  const eff = getEffectiveSkillRule(DEFAULT_TRADE_SKILL_RULES, tKey, gmSettings.tradeSkillOverrides);
                  return `
                    <div style="display:grid; grid-template-columns: 170px 120px 1fr; gap:6px; align-items:center; font-size:0.8em;">
                      <strong>${baseRule.label}</strong>
                      <input type="text" class="gm-trade-sk-keys" data-trade="${tKey}" value="${eff.keys.join(", ")}" placeholder="Optional keys (hea, ken)" title="Optional standard PF1e skill keys that can govern this trade" />
                      <input type="text" class="gm-trade-sk-kw" data-trade="${tKey}" value="${eff.keywords.replace(/"/g, "&quot;")}" placeholder="Craft/Prof keywords..." title="Comma-separated Craft/Profession name keywords" />
                    </div>
                  `;
                }).join("")}
              </div>
            </details>
          </div>
        </div>

        <!-- ════════ TAB 5: COMPENDIUMS ════════ -->
        <div class="d200-settings-pane" data-pane="compendiums" style="display:none;">
          <div class="aeris-card" style="margin-bottom:10px;">
            <div class="aeris-section-title" style="margin-bottom:6px;">Source Compendiums — ${currentDisc.label} (${currentDisc.categoryLabel})</div>
            <p style="font-size:0.8em; color:var(--aeris-text-muted); margin:0 0 8px 0;">Select equipment packs searched for <strong>${currentDisc.type}</strong> (leave unchecked to use smart defaults):</p>
            <div class="aeris-pack-grid">
              ${primaryPacks.map(p => renderPackCb(p, "gm-pack-cb", activePacks)).join("")}
            </div>
            ${otherPacks.length > 0 ? `
              <details class="aeris-details" style="margin-top:8px;">
                <summary>Other / Non-Equipment Packs (${otherPacks.length})</summary>
                <div class="aeris-pack-grid" style="margin-top:6px;">
                  ${otherPacks.map(p => renderPackCb(p, "gm-pack-cb", activePacks)).join("")}
                </div>
              </details>
            ` : ""}
          </div>

          <div class="aeris-card">
            <div class="aeris-section-title" style="margin-bottom:6px; color:var(--aeris-magic);">Source Compendiums — Wondrous &amp; Arcane Creation</div>
            <p style="font-size:0.8em; color:var(--aeris-text-muted); margin:0 0 8px 0;">Select packs searched by the <strong>Wondrous Items</strong> tab (leave unchecked to use smart defaults):</p>
            <div class="aeris-pack-grid">
              ${primaryPacks.map(p => renderPackCb(p, "gm-wondrous-pack-cb", activeWondrousPacks)).join("")}
            </div>
          </div>
        </div>
      </form>
    `,
    buttons: [
      {
        action: "reset",
        label: "Reset Defaults",
        callback: async () => {
          await setSafeSetting("workshopGmConfig", foundry.utils.deepClone(DEFAULT_WORKSHOP_GM_CONFIG));
          CompendiumCache.invalidate();
          ui.notifications.info("Workshop settings reset to defaults.");
          workshopApp.render();
        }
      },
      {
        action: "save",
        label: "Save Workshop Settings",
        default: true,
        callback: async (_event, _button, dialog) => {
          const el = dialog.element;
          const checked = (s) => Boolean(el.querySelector(s)?.checked);
          const numInt = (s, def) => {
            const v = parseInt(el.querySelector(s)?.value, 10);
            return Number.isFinite(v) ? v : def;
          };
          const numFloat = (s, def) => {
            const v = parseFloat(el.querySelector(s)?.value);
            return Number.isFinite(v) ? v : def;
          };

          const econMode = el.querySelector("#gm-economy-mode")?.value || "materials_only";
          const goldOnlyMode = econMode === "gold_only";
          const deductCraftingGold = econMode === "materials_and_gold" || econMode === "gold_only";

          const nextDisabledAbilities = {};
          el.querySelectorAll(".gm-ability-cb").forEach(cb => {
            if (!cb.checked) nextDisabledAbilities[cb.value] = true;
          });

          const nextReworkMinFacets = { ...(DEFAULT_WORKSHOP_GM_CONFIG.reworkMinFacetsByTrade || {}) };
          el.querySelectorAll(".gm-rw-trade-min").forEach(inp => {
            const tk = inp.dataset.trade;
            if (tk) nextReworkMinFacets[tk] = Math.max(1, Math.min(4, parseInt(inp.value, 10) || 1));
          });

          const nextTradeSkillOverrides = {};
          for (const tKey of Object.keys(DEFAULT_TRADE_SKILL_RULES)) {
            const kVal = parseSkillKeyList(el.querySelector(`.gm-trade-sk-keys[data-trade="${tKey}"]`)?.value || "");
            const kwVal = String(el.querySelector(`.gm-trade-sk-kw[data-trade="${tKey}"]`)?.value || "").trim();
            const def = DEFAULT_TRADE_SKILL_RULES[tKey];
            if (kVal.join(",") !== def.keys.join(",") || kwVal !== def.keywords) {
              nextTradeSkillOverrides[tKey] = { keys: kVal, keywords: kwVal };
            }
          }
          const nextSalvageSkillOverrides = {};
          for (const mKey of Object.keys(DEFAULT_SALVAGE_SKILL_RULES)) {
            const kVal = parseSkillKeyList(el.querySelector(`.gm-salv-sk-keys[data-mode="${mKey}"]`)?.value || "");
            const kwVal = String(el.querySelector(`.gm-salv-sk-kw[data-mode="${mKey}"]`)?.value || "").trim();
            const def = DEFAULT_SALVAGE_SKILL_RULES[mKey];
            if (kVal.join(",") !== def.keys.join(",") || kwVal !== def.keywords) {
              nextSalvageSkillOverrides[mKey] = { keys: kVal, keywords: kwVal };
            }
          }

          const nextMundaneMult = numFloat("#gm-mundane-speed", 1.0);
          const nextMagicMult = numFloat("#gm-magic-speed", 1.0);

          await setSafeSetting("workshopGmConfig", {
            ...gmSettings,
            goldOnlyMode,
            deductCraftingGold,
            mundaneGoldCostPct: Math.max(0, Math.min(100, numInt("#gm-mundane-gp-pct", 33))),
            magicGoldCostPct: Math.max(0, Math.min(100, numInt("#gm-magic-gp-pct", 50))),
            requireTradeForMagicCrafting: checked("#gm-req-trade-magic"),
            requireMagicCraftingFeats: checked("#gm-req-magic-feats"),
            spellcraftMinRankBase: Math.max(0, numInt("#gm-spl-base", 10)),
            spellcraftRankPerEnh: Math.max(0, numInt("#gm-spl-enh", 20)),
            spellcraftRankPerCl: Math.max(0, numInt("#gm-spl-cl", 10)),
            enableIndependentFacets: checked("#gm-en-facets"),
            enableWondrousNumericVariance: checked("#gm-en-wond-var"),
            enableRoughWork: checked("#gm-en-rough"),
            roughWorkThreshold: numInt("#gm-rough-thresh", 50),
            roughWorkProgressPct: numInt("#gm-rough-pct", 40),
            flawBoonEnabled: checked("#gm-flaw-boon-cb"),
            allowHighPowerEurekaMods: checked("#gm-en-hp-eureka"),
            eurekaSpeedMult: numFloat("#gm-eureka-mult", 1.5),
            enablePf1eAbilities: checked("#gm-en-abilities"),
            enableWondrousCrafting: checked("#gm-en-wondrous"),
            wondrousCrossoverMinRank: numInt("#gm-wond-cross-rank", 50),
            enableEnhancedAlchemy: checked("#gm-en-enh-alch"),
            enableAlchemyInfusions: checked("#gm-en-alch-inf"),
            enableAlchemyBatchYield: checked("#gm-en-alch-yield"),
            alchemyMaxPotionSpellLevel: Math.max(1, Math.min(6, numInt("#gm-alch-max-sl", 3))),
            calligraphyControlsScrolls: checked("#gm-cal-scrolls"),
            enableIlluminatedScrolls: checked("#gm-en-illum-scrolls"),
            strictCraftExclusivity: checked("#gm-strict-excl"),
            gateWorkshopTabsBySkill: checked("#gm-gate-tabs"),
            enableWandStaffBuilder: checked("#gm-en-wands"),
            enableMasterVenomcraft: checked("#gm-en-venom"),
            enforceTieredTools: checked("#gm-tiered-tools"),
            enable1HourShift: checked("#gm-shift-1h"),
            enable4HourShift: checked("#gm-shift-4h"),
            enable8HourShift: checked("#gm-shift-8h"),
            enableWeeklyShift: checked("#gm-shift-56h"),
            salvageMinutesLight: Math.max(1, numInt("#gm-salv-light", 15)),
            salvageMinutesHeavy: Math.max(1, numInt("#gm-salv-heavy", 30)),
            disenchantMinutes: Math.max(1, numInt("#gm-disench-min", 30)),
            salvageBaseDc: Math.max(80, numInt("#gm-salv-dc", 140)),
            disenchantBaseDc: Math.max(100, numInt("#gm-disench-dc", 170)),
            salvageRuinMargin: Math.max(20, numInt("#gm-salv-ruin", 50)),
            requireSalvageProficiency: checked("#gm-salv-req-prof"),
            mundaneSpeedDivisor: speedMultToDivisor(nextMundaneMult, 1500, 200),
            magicSpeedDivisor: speedMultToDivisor(nextMagicMult, 300, 50),
            maxRankMasteryMult: numFloat("#gm-max-mastery", 3.0),
            facetOwnRollWeight: numInt("#gm-facet-weight", 65),
            abilityMaxSpeedBonus: numFloat("#gm-cap-speed", 1.5),
            abilityMaxGoldDiscountPct: numInt("#gm-cap-disc", 15),
            abilityMaxExtraStrikes: numInt("#gm-cap-strikes", 2),
            abilityMaxBoonBonus: numInt("#gm-cap-boon", 10),
            disabledAbilities: nextDisabledAbilities,
            successStepMos: numInt("#gm-step-mos", 50),
            failureStepMof: numInt("#gm-step-mof", 40),
            simpleMundaneDc: numInt("#gm-dc-simple", 120),
            martialMundaneDc: numInt("#gm-dc-martial", 150),
            exoticMundaneDc: numInt("#gm-dc-exotic", 180),
            standardToolDc: numInt("#gm-dc-tool-std", 130),
            masterworkToolDc: numInt("#gm-dc-tool-mw", 185),
            magicToolDc: numInt("#gm-dc-tool-mag", 245),
            magicBaseDc: numInt("#gm-dc-magbase", 220),
            magicLinear: numInt("#gm-dc-maglin", 15),
            magicQuad: numInt("#gm-dc-magquad", 5),
            magicRushedDc: numInt("#gm-dc-magrush", 50),
            wondrousBaseDc: numInt("#gm-dc-wondbase", 150),
            wondrousClStep: numInt("#gm-dc-wondcl", 10),
            wondrousMissingPrereqDc: numInt("#gm-dc-wondpre", 50),
            backlashSeverityMult: numFloat("#gm-backlash-mult", 1.0),
            hardnessSoakEnabled: checked("#gm-hardness-soak"),
            failMode: el.querySelector("#gm-fail-mode")?.value || "strikes",
            strikeThresholdType: el.querySelector("#gm-strike-type")?.value || "fixed",
            fixedStrikes: numInt("#gm-fixed-strikes", 3),
            limitBreakMinRank: numInt("#gm-lb-rank", 100),
            limitBreakMaxDaily: numInt("#gm-lb-daily", 1),
            enableQuickCraft: checked("#gm-en-quickcraft"),
            quickCraftMaxHours: Math.max(1, Math.min(24, numInt("#gm-quickcraft-hrs", 4))),
            enableRework: checked("#gm-en-rework"),
            reworkBaseDcBonus: Math.max(0, numInt("#gm-rw-dc-base", 60)),
            reworkDcEscalation: Math.max(0, numInt("#gm-rw-dc-esc", 35)),
            reworkExtraFacetDcStep: Math.max(0, numInt("#gm-rw-dc-facet", 25)),
            reworkMaxPerItem: Math.max(1, Math.min(10, numInt("#gm-rw-max", 2))),
            reworkCostPct: Math.max(5, Math.min(100, numInt("#gm-rw-cost", 30))),
            reworkExtraFacetMode: el.querySelector("#gm-rw-mode")?.value === "random_coupled" ? "random_coupled" : "player_picks",
            reworkMinFacetsByTrade: nextReworkMinFacets,
            tradeSkillOverrides: nextTradeSkillOverrides,
            salvageSkillOverrides: nextSalvageSkillOverrides
          });

          await setSafeSetting("requireTradeTools", checked("#gm-require-tools"));
          await setSafeSetting("requireCraftingStation", checked("#gm-require-station"));
          await setSafeSetting("craftingStationRange", Math.max(5, numInt("#gm-station-range", 15)));

          savedPacksMap[currentDisc.type] = Array.from(el.querySelectorAll(".gm-pack-cb:checked")).map(cb => cb.value);
          savedPacksMap.wondrous = Array.from(el.querySelectorAll(".gm-wondrous-pack-cb:checked")).map(cb => cb.value);
          await setSafeSetting("craftCompendiums", savedPacksMap);
          CompendiumCache.invalidate();

          ui.notifications.info("Updated GM Workshop Control Center settings.");
          workshopApp.render();
        }
      }
    ]
  });

  gmDialog.addEventListener("render", () => {
    const el = gmDialog.element;
    if (!el) return;

    // Bind universal `?` help popups, live sliders, and clean 5-tab navigation
    SettingsHelpKit.bindSettingsHelpKit(el, WORKSHOP_SETTING_DOCS, {
      moduleTitle: "Workshop Setting Guide",
      customFormatters: {
        "gm-mundane-gp-pct": (v) => ({
          display: v === 33 ? "33% (1/3)" : `${Math.round(v)}%`,
          subHtml: `300 GP sword costs <strong>${Math.round(300 * (v === 33 ? 1 / 3 : v / 100))} GP</strong> upfront.`
        }),
        "gm-magic-gp-pct": (v) => ({
          display: `${Math.round(v)}%`,
          subHtml: `2,000 GP magic craft costs <strong>${Math.round(2000 * (v / 100)).toLocaleString()} GP</strong> upfront.`
        }),
        "gm-facet-weight": (v) => ({
          display: `${Math.round(v)}%`,
          subHtml: `Fresh stat roll <strong>${Math.round(v)}%</strong> / Logged shifts <strong>${Math.round(100 - v)}%</strong>.`
        }),
        "gm-mundane-speed": (v) => {
          const hrs = Math.max(1, Math.round((300 / (150 * v)) * 10) / 10);
          return {
            display: `${v.toFixed(2)}x`,
            subHtml: `Est. 300 GP masterwork weapon: ~<strong>${hrs} hr${hrs === 1 ? "" : "s"}</strong> (Divisor ${speedMultToDivisor(v, 1500, 200)}).`
          };
        },
        "gm-magic-speed": (v) => {
          const hrs = Math.max(1, Math.round((2000 / (250 * v)) * 10) / 10);
          return {
            display: `${v.toFixed(2)}x`,
            subHtml: `Est. 2,000 GP magic upgrade: ~<strong>${hrs} hr${hrs === 1 ? "" : "s"}</strong> (Divisor ${speedMultToDivisor(v, 300, 50)}).`
          };
        },
        "gm-cap-boon": (v) => ({
          display: `+${Math.round(v)}`,
          subHtml: `Allows traits to widen Nat 191–200 down to <strong>${Math.max(150, 191 - Math.round(v))}–200</strong>.`
        })
      }
    });

    // Live Spellcraft Gate preview
    const updateSplPreview = () => {
      const box = el.querySelector("#gm-spl-gate-preview");
      if (!box) return;
      const base = Math.max(0, parseInt(el.querySelector("#gm-spl-base")?.value, 10) || 0);
      const perEnh = Math.max(0, parseInt(el.querySelector("#gm-spl-enh")?.value, 10) || 0);
      const perCl = Math.max(0, parseInt(el.querySelector("#gm-spl-cl")?.value, 10) || 0);
      box.innerHTML = `<strong>Spellcraft Gate Preview (10x):</strong> +1 Enh = <strong>${base}</strong> · +2 Enh = <strong>${base + perEnh}</strong> · +3 Enh = <strong>${base + perEnh * 2}</strong> · +5 Enh = <strong>${base + perEnh * 4}</strong> &nbsp;|&nbsp; CL 1 = <strong>${base}</strong> · CL 5 = <strong>${base + perCl * 4}</strong> · CL 10 = <strong>${base + perCl * 9}</strong>`;
    };
    ["#gm-spl-base", "#gm-spl-enh", "#gm-spl-cl"].forEach(s => el.querySelector(s)?.addEventListener("input", updateSplPreview));
    updateSplPreview();

    // Live Enchanting DC Curve preview
    const updateDcPreview = () => {
      const box = el.querySelector("#gm-enchant-dc-preview");
      if (!box) return;
      const b = parseInt(el.querySelector("#gm-dc-magbase")?.value, 10) || 220;
      const l = parseInt(el.querySelector("#gm-dc-maglin")?.value, 10) || 0;
      const q = parseInt(el.querySelector("#gm-dc-magquad")?.value, 10) || 0;
      const dcAt = (t) => b + (l * t) + (q * t * t);
      box.innerHTML = `<strong>Enchanting DC Curve Preview:</strong> +1: <strong>DC ${dcAt(1)}</strong> · +2: <strong>DC ${dcAt(2)}</strong> · +3: <strong>DC ${dcAt(3)}</strong> · +4: <strong>DC ${dcAt(4)}</strong> · +5: <strong>DC ${dcAt(5)}</strong> · +8: <strong>DC ${dcAt(8)}</strong>`;
    };
    ["#gm-dc-magbase", "#gm-dc-maglin", "#gm-dc-magquad"].forEach(s => el.querySelector(s)?.addEventListener("input", updateDcPreview));
    updateDcPreview();

    el.querySelector("#gm-tag-station-btn")?.addEventListener("click", async () => {
      const stType = el.querySelector("#gm-tag-station-type")?.value || "universal";
      await tagSelectedPlaceableAsStation(stType);
    });
    el.querySelector("#gm-open-tools-compendium-btn")?.addEventListener("click", async () => {
      await ensureArtisanToolsCompendium({ openAfter: true, notify: true });
    });
    el.querySelector("#gm-open-craft-effects-btn")?.addEventListener("click", () => {
      openGmHomebrewImporter({ tab: "craftRules", onChanged: () => workshopApp.render() });
    });
    el.querySelector("#gm-reset-trade-skills-btn")?.addEventListener("click", () => {
      for (const [mKey, def] of Object.entries(DEFAULT_SALVAGE_SKILL_RULES)) {
        const kEl = el.querySelector(`.gm-salv-sk-keys[data-mode="${mKey}"]`);
        const kwEl = el.querySelector(`.gm-salv-sk-kw[data-mode="${mKey}"]`);
        if (kEl) kEl.value = def.keys.join(", ");
        if (kwEl) kwEl.value = def.keywords;
      }
      for (const [tKey, def] of Object.entries(DEFAULT_TRADE_SKILL_RULES)) {
        const kEl = el.querySelector(`.gm-trade-sk-keys[data-trade="${tKey}"]`);
        const kwEl = el.querySelector(`.gm-trade-sk-kw[data-trade="${tKey}"]`);
        if (kEl) kEl.value = def.keys.join(", ");
        if (kwEl) kwEl.value = def.keywords;
      }
      ui.notifications.info("Reset Workshop Trade & Salvage/Disenchant skill mappings to defaults (click Save to apply).");
    });
  });

  gmDialog.render({ force: true });
}
