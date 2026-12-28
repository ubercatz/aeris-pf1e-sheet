/**
 * @file scripts/character-quirks.mjs
 * 48 Grounded, Non-Roguelike Granular D200 Character Quirks & Natural Aptitudes.
 *
 * Uses true D200 micro-granularity (+2 to +8 bonuses, impossible in d20!) so two characters
 * of the same race/class feel organically distinct without breaking PF1e balance.
 * Strictly GM-toggleable inside Character Creator GM Rules (`enableCharacterQuirks`,
 * `quirkMode`: "pick" | "draft3" | "random", `maxQuirks`: 1..3).
 */

export const MODULE_ID = "pf1-altsheet-reworked";

export const QUIRK_CATEGORIES = [
  { id: "martial",   label: "⚔️ Martial & Physical" },
  { id: "senses",    label: "👁️ Senses & Reflexes" },
  { id: "grit",      label: "🛡️ Resilience & Grit" },
  { id: "arcane",    label: "✨ Arcane & Esoteric" },
  { id: "artisan",   label: "⚒️ Artisan & Trade" },
  { id: "fieldcraft",label: "🧭 Social & Fieldcraft" }
];

/**
 * Every quirk uses real PF1e v12 `changes` targets where mechanical,
 * scaled natively for D200 (10x) — automatically divided/skipped in Classic 1x mode.
 */
export const GRANULAR_CHARACTER_QUIRKS = [
  // ── MARTIAL & PHYSICAL (8) ──
  { id: "q_heavy_grip", cat: "martial", name: "Iron-Knuckled Grip", summary: "+5 CMB on Disarm/Grapple defense & +4 CMD.", changes: [{ formula: "4", target: "cmd", type: "untyped" }] },
  { id: "q_quick_draw_wrist", cat: "martial", name: "Snap-Wrist Reflex", summary: "+5 Initiative & +2 Sleight of Hand.", changes: [{ formula: "5", target: "init", type: "untyped" }, { formula: "2", target: "skill.slt", type: "untyped" }] },
  { id: "q_steady_aim", cat: "martial", name: "Dead-Eye Breath", summary: "+3 Ranged Attack rolls (micro-precision).", changes: [{ formula: "3", target: "rattack", type: "untyped" }] },
  { id: "q_heavy_swing", cat: "martial", name: "Broad-Shouldered Follow-Through", summary: "+3 Melee Damage rolls.", changes: [{ formula: "3", target: "mwdamage", type: "untyped" }] },
  { id: "q_sure_footed", cat: "martial", name: "Low Center of Gravity", summary: "+5 CMD vs Trip/Bull Rush & +4 Acrobatics.", changes: [{ formula: "5", target: "cmd", type: "untyped" }, { formula: "4", target: "skill.acr", type: "untyped" }] },
  { id: "q_blade_poise", cat: "martial", name: "Dueling Poise", summary: "+3 Melee Attack rolls, -2 Stealth.", changes: [{ formula: "3", target: "mattack", type: "untyped" }, { formula: "-2", target: "skill.ste", type: "untyped" }] },
  { id: "q_long_stride", cat: "martial", name: "Pack-Mule Endurance", summary: "+6 Climb & +6 Swim checks.", changes: [{ formula: "6", target: "skill.clm", type: "untyped" }, { formula: "6", target: "skill.swm", type: "untyped" }] },
  { id: "q_brawler_chin", cat: "martial", name: "Granite Jaw", summary: "+8 Starting Max HP & +3 Intimidate.", changes: [{ formula: "8", target: "mhp", type: "untyped" }, { formula: "3", target: "skill.int", type: "untyped" }] },

  // ── SENSES & REFLEXES (8) ──
  { id: "q_hawk_eyed", cat: "senses", name: "Hawk-Eyed", summary: "+6 Perception, -2 Sense Motive.", changes: [{ formula: "6", target: "skill.per", type: "untyped" }, { formula: "-2", target: "skill.sen", type: "untyped" }] },
  { id: "q_hair_trigger", cat: "senses", name: "Hair-Trigger Nerves", summary: "+7 Initiative, -2 Will saves.", changes: [{ formula: "7", target: "init", type: "untyped" }, { formula: "-2", target: "will", type: "untyped" }] },
  { id: "q_cat_balance", cat: "senses", name: "Cat-Footed Balance", summary: "+4 Reflex & +4 Acrobatics.", changes: [{ formula: "4", target: "ref", type: "untyped" }, { formula: "4", target: "skill.acr", type: "untyped" }] },
  { id: "q_soft_step", cat: "senses", name: "Whisper-Step Gait", summary: "+6 Stealth checks.", changes: [{ formula: "6", target: "skill.ste", type: "untyped" }] },
  { id: "q_nimble_fingers", cat: "senses", name: "Watchmaker's Fingers", summary: "+6 Disable Device & +4 Sleight of Hand.", changes: [{ formula: "6", target: "skill.dev", type: "untyped" }, { formula: "4", target: "skill.slt", type: "untyped" }] },
  { id: "q_danger_sense", cat: "senses", name: "Prickling Neck-Hairs", summary: "+4 Initiative & +4 Perception.", changes: [{ formula: "4", target: "init", type: "untyped" }, { formula: "4", target: "skill.per", type: "untyped" }] },
  { id: "q_slippery", cat: "senses", name: "Double-Jointed", summary: "+7 Escape Artist & +3 CMD.", changes: [{ formula: "7", target: "skill.esc", type: "untyped" }, { formula: "3", target: "cmd", type: "untyped" }] },
  { id: "q_dodge_lean", cat: "senses", name: "Evasive Lean", summary: "+3 Dodge AC, -2 CMB.", changes: [{ formula: "3", target: "ac", type: "dodge" }, { formula: "-2", target: "cmb", type: "untyped" }] },

  // ── RESILIENCE & GRIT (8) ──
  { id: "q_iron_stomach", cat: "grit", name: "Iron-Lined Stomach", summary: "+5 Fortitude saves (hardened against toxins & sickness).", changes: [{ formula: "5", target: "fort", type: "untyped" }] },
  { id: "q_stubborn_mind", cat: "grit", name: "Mule-Headed Resolve", summary: "+5 Will saves, -2 Diplomacy.", changes: [{ formula: "5", target: "will", type: "untyped" }, { formula: "-2", target: "skill.dip", type: "untyped" }] },
  { id: "q_thick_skinned", cat: "grit", name: "Calloused & Scarred", summary: "+3 Natural Armor AC & +4 Max HP.", changes: [{ formula: "3", target: "nac", type: "untyped" }, { formula: "4", target: "mhp", type: "untyped" }] },
  { id: "q_steady_pulse", cat: "grit", name: "Calm Under Fire", summary: "+3 to all Saving Throws.", changes: [{ formula: "3", target: "allSavingThrows", type: "untyped" }] },
  { id: "q_deep_lungs", cat: "grit", name: "Diver's Lungs", summary: "+4 Fortitude & +6 Swim.", changes: [{ formula: "4", target: "fort", type: "untyped" }, { formula: "6", target: "skill.swm", type: "untyped" }] },
  { id: "q_hardy_blood", cat: "grit", name: "Vigorous Constitution", summary: "+10 Starting Max HP.", changes: [{ formula: "10", target: "mhp", type: "untyped" }] },
  { id: "q_cold_nerve", cat: "grit", name: "Ice in the Veins", summary: "+4 Will saves & +4 Sense Motive.", changes: [{ formula: "4", target: "will", type: "untyped" }, { formula: "4", target: "skill.sen", type: "untyped" }] },
  { id: "q_weathered", cat: "grit", name: "Frontier-Weathered", summary: "+4 Fortitude & +5 Survival.", changes: [{ formula: "4", target: "fort", type: "untyped" }, { formula: "5", target: "skill.sur", type: "untyped" }] },

  // ── ARCANE & ESOTERIC (8) ──
  { id: "q_ley_sensitive", cat: "arcane", name: "Ley-Line Sensitive", summary: "+6 Spellcraft & +4 Knowledge (Arcana).", changes: [{ formula: "6", target: "skill.spl", type: "untyped" }, { formula: "4", target: "skill.kar", type: "untyped" }] },
  { id: "q_focused_chant", cat: "arcane", name: "Unshakable Cadence", summary: "+6 Concentration checks.", changes: [{ formula: "6", target: "concentration", type: "untyped" }] },
  { id: "q_curio_knack", cat: "arcane", name: "Relic-Handler's Knack", summary: "+7 Use Magic Device checks.", changes: [{ formula: "7", target: "skill.umd", type: "untyped" }] },
  { id: "q_planar_echo", cat: "arcane", name: "Planar-Touched Ear", summary: "+6 Knowledge (Planes) & +3 Will saves.", changes: [{ formula: "6", target: "skill.kpl", type: "untyped" }, { formula: "3", target: "will", type: "untyped" }] },
  { id: "q_devout_focus", cat: "arcane", name: "Quiet Devotion", summary: "+6 Knowledge (Religion) & +4 Heal.", changes: [{ formula: "6", target: "skill.kre", type: "untyped" }, { formula: "4", target: "skill.hea", type: "untyped" }] },
  { id: "q_runic_memory", cat: "arcane", name: "Eidetic Script-Memory", summary: "+6 Linguistics & +4 Spellcraft.", changes: [{ formula: "6", target: "skill.lin", type: "untyped" }, { formula: "4", target: "skill.spl", type: "untyped" }] },
  { id: "q_wild_attuned", cat: "arcane", name: "Grove-Whispered", summary: "+6 Knowledge (Nature) & +4 Handle Animal.", changes: [{ formula: "6", target: "skill.kna", type: "untyped" }, { formula: "4", target: "skill.han", type: "untyped" }] },
  { id: "q_ward_skin", cat: "arcane", name: "Faint Arcane Ward", summary: "+2 Deflection AC & +3 Spellcraft.", changes: [{ formula: "2", target: "ac", type: "deflection" }, { formula: "3", target: "skill.spl", type: "untyped" }] },

  // ── ARTISAN & TRADE (8) ──
  { id: "q_keen_appraiser", cat: "artisan", name: "Merchant's Eye", summary: "+8 Appraise checks (spots hidden variance!).", changes: [{ formula: "8", target: "skill.apr", type: "untyped" }] },
  { id: "q_forge_hands", cat: "artisan", name: "Heat-Hardened Hands", summary: "+6 to all Craft checks (steady at the anvil).", changes: [{ formula: "6", target: "skill.crf", type: "untyped" }] },
  { id: "q_alchemist_nose", cat: "artisan", name: "Distiller's Nose", summary: "+5 Craft checks & +4 Perception (scent/reagents).", changes: [{ formula: "5", target: "skill.crf", type: "untyped" }, { formula: "4", target: "skill.per", type: "untyped" }] },
  { id: "q_steady_quill", cat: "artisan", name: "Calligrapher's Wrist", summary: "+5 Craft checks & +5 Linguistics.", changes: [{ formula: "5", target: "skill.crf", type: "untyped" }, { formula: "5", target: "skill.lin", type: "untyped" }] },
  { id: "q_guild_trained", cat: "artisan", name: "Guild-Trained Apprentice", summary: "+7 to Profession checks & +3 Appraise.", changes: [{ formula: "7", target: "skill.pro", type: "untyped" }, { formula: "3", target: "skill.apr", type: "untyped" }] },
  { id: "q_tinker_mind", cat: "artisan", name: "Clockwork Intuition", summary: "+6 Knowledge (Engineering) & +4 Disable Device.", changes: [{ formula: "6", target: "skill.ken", type: "untyped" }, { formula: "4", target: "skill.dev", type: "untyped" }] },
  { id: "q_harvester_eye", cat: "artisan", name: "Butcher's Precision", summary: "+6 Survival & +4 Heal (excels at monster harvesting).", changes: [{ formula: "6", target: "skill.sur", type: "untyped" }, { formula: "4", target: "skill.hea", type: "untyped" }] },
  { id: "q_eye_for_flaws", cat: "artisan", name: "Inspector's Eye", summary: "+5 Appraise & +5 Perception.", changes: [{ formula: "5", target: "skill.apr", type: "untyped" }, { formula: "5", target: "skill.per", type: "untyped" }] },

  // ── SOCIAL & FIELDCRAFT (8) ──
  { id: "q_silver_tongue", cat: "fieldcraft", name: "Warm Cadence", summary: "+6 Diplomacy checks.", changes: [{ formula: "6", target: "skill.dip", type: "untyped" }] },
  { id: "q_poker_face", cat: "fieldcraft", name: "Stone Poker Face", summary: "+6 Bluff & +3 Sense Motive.", changes: [{ formula: "6", target: "skill.blf", type: "untyped" }, { formula: "3", target: "skill.sen", type: "untyped" }] },
  { id: "q_grim_gaze", cat: "fieldcraft", name: "Unblinking Glare", summary: "+7 Intimidate, -2 Diplomacy.", changes: [{ formula: "7", target: "skill.int", type: "untyped" }, { formula: "-2", target: "skill.dip", type: "untyped" }] },
  { id: "q_streetwise", cat: "fieldcraft", name: "Alley-Born Instinct", summary: "+6 Knowledge (Local) & +4 Sleight of Hand.", changes: [{ formula: "6", target: "skill.klo", type: "untyped" }, { formula: "4", target: "skill.slt", type: "untyped" }] },
  { id: "q_saddle_born", cat: "fieldcraft", name: "Saddle-Born", summary: "+7 Ride & +4 Handle Animal.", changes: [{ formula: "7", target: "skill.rid", type: "untyped" }, { formula: "4", target: "skill.han", type: "untyped" }] },
  { id: "q_camp_medic", cat: "fieldcraft", name: "Steady Bandager", summary: "+7 Heal checks.", changes: [{ formula: "7", target: "skill.hea", type: "untyped" }] },
  { id: "q_born_mimic", cat: "fieldcraft", name: "Natural Mimic", summary: "+6 Disguise & +5 Perform.", changes: [{ formula: "6", target: "skill.dis", type: "untyped" }, { formula: "5", target: "skill.prf", type: "untyped" }] },
  { id: "q_trailblazer", cat: "fieldcraft", name: "Horizon Sense", summary: "+6 Knowledge (Geography) & +5 Survival.", changes: [{ formula: "6", target: "skill.kge", type: "untyped" }, { formula: "5", target: "skill.sur", type: "untyped" }] }
];

/**
 * Draws `count` unique random quirks (for "Draft 3 Keep 1" or "Random" GM modes).
 */
export function drawRandomQuirks(count = 3, excludeIds = []) {
  const excluded = new Set(excludeIds || []);
  const pool = GRANULAR_CHARACTER_QUIRKS.filter(q => !excluded.has(q.id));
  const out = [];
  while (out.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

/**
 * Converts a chosen Quirk into a real embedded PF1e v12 `feat` (subType: "trait") Item
 * with exact D200 micro-granular changes (marked `is10xScaled: true` so `main.mjs` does NOT multiply +5 into +50!).
 */
export function buildQuirkEmbeddedItem(quirk, isD200 = true) {
  const changes = (quirk.changes || []).map(ch => {
    const rawNum = Number(ch.formula);
    const val = isD200 ? rawNum : (rawNum >= 5 ? 1 : rawNum <= -5 ? -1 : 0);
    return {
      _id: (typeof foundry !== "undefined" && foundry?.utils?.randomID) ? foundry.utils.randomID(8) : Math.random().toString(36).slice(2, 10),
      formula: String(val),
      target: ch.target,
      type: ch.type || "untyped",
      priority: null
    };
  }).filter(c => Number(c.formula) !== 0);

  return {
    name: `Quirk: ${quirk.name}`,
    type: "feat",
    img: "icons/svg/d20-highlight.svg",
    system: {
      subType: "trait",
      tags: ["D200 Quirk", quirk.cat],
      description: {
        value: `<p><strong>D200 Natural Aptitude / Quirk (${quirk.cat}):</strong> ${quirk.summary}</p>`
      },
      changes
    },
    flags: {
      [MODULE_ID]: {
        isCharacterQuirk: true,
        quirkId: quirk.id,
        is10xScaled: true
      }
    }
  };
}
