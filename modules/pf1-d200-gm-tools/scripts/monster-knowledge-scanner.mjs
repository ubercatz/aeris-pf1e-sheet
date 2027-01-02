/**
 * @file modules/pf1-d200-gm-tools/scripts/monster-knowledge-scanner.mjs
 * Pure PF1e v12 + D200 Monster Taxonomy, Deep Trait Scanner, Description Snippet
 * Extractor, Rarity DC Calculator, and CR-Aware Misinformation Engine.
 */

export const CREATURE_TYPE_META = {
  aberration:        { key: "aberration",        label: "Aberration",         defaultSkill: "kdu" },
  animal:            { key: "animal",            label: "Animal",             defaultSkill: "kna" },
  construct:         { key: "construct",         label: "Construct",          defaultSkill: "kar" },
  dragon:            { key: "dragon",            label: "Dragon",             defaultSkill: "kar" },
  fey:               { key: "fey",               label: "Fey",                defaultSkill: "kna" },
  humanoid:          { key: "humanoid",          label: "Humanoid",           defaultSkill: "klo" },
  magicalbeast:      { key: "magicalbeast",      label: "Magical Beast",      defaultSkill: "kar" },
  monstroushumanoid: { key: "monstroushumanoid", label: "Monstrous Humanoid", defaultSkill: "kna" },
  ooze:              { key: "ooze",              label: "Ooze",               defaultSkill: "kdu" },
  outsider:          { key: "outsider",          label: "Outsider",           defaultSkill: "kpl" },
  plant:             { key: "plant",             label: "Plant",              defaultSkill: "kna" },
  undead:            { key: "undead",            label: "Undead",             defaultSkill: "kre" },
  vermin:            { key: "vermin",            label: "Vermin",             defaultSkill: "kna" }
};

export const CREATURE_TYPE_SKILLS = Object.fromEntries(
  Object.entries(CREATURE_TYPE_META).map(([k, v]) => [k, v.defaultSkill])
);

export const KNOWLEDGE_SKILL_LABELS = {
  kar: "Knowledge (Arcana)",
  kdu: "Knowledge (Dungeoneering)",
  ken: "Knowledge (Engineering)",
  kge: "Knowledge (Geography)",
  khi: "Knowledge (History)",
  klo: "Knowledge (Local)",
  kna: "Knowledge (Nature)",
  kno: "Knowledge (Nobility)",
  kpl: "Knowledge (Planes)",
  kre: "Knowledge (Religion)",
  spl: "Spellcraft",
  sur: "Survival",
  hea: "Heal"
};

export const INTEL_CATEGORIES = [
  { id: "weaknesses", label: "Weaknesses & Vulnerabilities", shortDesc: "Vulnerabilities, weakest save, DR/regeneration bypasses, light sensitivity." },
  { id: "defenses",   label: "Defenses & Immunities",        shortDesc: "DR, Energy Resistance, Damage/Condition Immunities, SR, Fast Healing, D200 % DR." },
  { id: "specials",   label: "Special Attacks & Abilities",  shortDesc: "Breath weapons, drain, paralysis, poison, gaze, grab, auras & mechanical snippets." },
  { id: "spells",     label: "Spells & Spell-Like Abilities",shortDesc: "Caster level, signature spells, and Spell-Like Abilities." },
  { id: "combat",     label: "Combat Profile & Senses",      shortDesc: "Estimated AC/HP brackets, touch vulnerability, weapons, reach, speeds & senses." },
  { id: "ecology",    label: "Ecology, Templates & Lore",    shortDesc: "Creature description snippet, templates, habitat & behavioral lore." }
];

export const ELEMENT_POOL = ["acid", "cold", "electricity", "fire", "sonic"];

export const DR_BYPASS_POOL = [
  "adamantine", "cold iron", "silver",
  "bludgeoning", "piercing", "slashing",
  "good", "evil", "lawful", "chaotic", "magic"
];

export const CONDITION_LABEL_MAP = {
  mindAffecting: "Mind-Affecting",
  mindaffecting: "Mind-Affecting",
  deathEffects: "Death Effects",
  deatheffects: "Death Effects",
  energyDrain: "Energy Drain",
  energydrain: "Energy Drain",
  abilityDrain: "Ability Drain",
  abilitydrain: "Ability Drain",
  abilityDamage: "Ability Damage",
  abilitydamage: "Ability Damage",
  nonlethal: "Nonlethal Damage",
  bleed: "Bleed",
  blind: "Blinded",
  blinded: "Blinded",
  charmed: "Charmed",
  confused: "Confused",
  dazed: "Dazed",
  dazzled: "Dazzled",
  deaf: "Deafened",
  deafened: "Deafened",
  disease: "Disease",
  exhausted: "Exhausted",
  fatigued: "Fatigued",
  fear: "Fear",
  frightened: "Frightened",
  nauseated: "Nauseated",
  panicked: "Panicked",
  paralyzed: "Paralysis",
  paralysis: "Paralysis",
  petrified: "Petrification",
  poison: "Poison",
  prone: "Prone",
  shaken: "Shaken",
  sickened: "Sickened",
  sleep: "Sleep",
  staggered: "Staggered",
  stunned: "Stunned",
  critical: "Critical Hits",
  precision: "Precision Damage"
};

export const DAMAGE_TYPE_LABELS = {
  acid: "Acid",
  cold: "Cold",
  electric: "Electricity",
  electricity: "Electricity",
  fire: "Fire",
  sonic: "Sonic",
  force: "Force",
  negative: "Negative Energy",
  positive: "Positive Energy",
  bludgeoning: "Bludgeoning",
  piercing: "Piercing",
  slashing: "Slashing",
  adamantine: "Adamantine",
  coldIron: "Cold Iron",
  coldiron: "Cold Iron",
  silver: "Alchemical Silver",
  magic: "Magic",
  good: "Good",
  evil: "Evil",
  lawful: "Lawful",
  chaotic: "Chaotic",
  epic: "Epic",
  untyped: "Untyped"
};

export const STANDARD_TEMPLATES = {
  advanced: "An exceptionally formidable alpha specimen displaying unnatural speed, tougher hide, and heightened lethal instinct.",
  giant: "An abnormally overgrown specimen possessing enormous reach, elevated mass, and crushing physical power.",
  celestial: "A sanctified planar specimen resistant to acid, cold, and electricity, warding mortal magic with divine spell resistance.",
  fiendish: "Carries an abyssal taint; possesses cold and fire resistance, darkvision, and spell resistance.",
  skeleton: "Stripped of mortal organs; immune to cold and turning aside weapons that do not deal bludgeoning impact.",
  zombie: "A lumbering undead chassis; deadened to pain, staggered in motion, and bypassed only by clean slashing blows.",
  lich: "An undead arcanist bound to a hidden phylactery; immune to cold and electricity, guarded by spell resistance and paralyzing touch.",
  vampire: "An aristocratic blood-drinker with fast healing, dominating gaze, gaseous retreat, and fatal vulnerability to sunlight.",
  ghost: "An incorporeal remnant anchored by unfinished business; immune to mundane steel and rejuvenating unless laid to rest.",
  shadow: "Infused with Plane of Shadow gloom; blends effortlessly into darkness and resists cold and electricity.",
  halfdragon: "Bears draconic blood; thickened scales, elemental immunity, and a once-per-day breath weapon.",
  halffiend: "Tainted by lower-planar lineage; darkvision, multi-elemental resistance, poison immunity, and innate dark magic.",
  halfcelestial: "Touched by upper-planar radiance; feathered wings, elemental resistances, spell resistance, and holy smite."
};

export const LORE_REPOSITORY = {
  aberration: "Possesses an alien anatomy and bizarre sensory faculties that defy mortal biology; typically darkvision-equipped and unpredictable in combat.",
  animal: "Driven by natural instincts—hunger, territory, and survival; lacks true malice and can often be deterred by fire, intimidation, or sharp pain.",
  construct: "An artificially animated vessel immune to mind-affecting magic, fatigue, poison, disease, and most Fortitude effects unless they also affect objects.",
  dragon: "Apex magical predators possessing immense pride, sharp territorial instincts, keen senses, and innate immunity to magical sleep and paralysis.",
  fey: "Capricious, ancient spirits bound to primordial nature pacts; frequently vulnerable to cold iron and prone to trickery, charm, or illusion.",
  humanoid: "Mortal tool-users relying on weapons, tactics, morale, and group coordination rather than innate supernatural immunities.",
  magicalbeast: "Supernaturally enhanced beasts combining predatory instincts with arcane organs, breath weapons, or uncanny defenses.",
  monstroushumanoid: "Predatory bipedal beings blending human cunning with bestial physiology, natural weaponry, and darkvision.",
  ooze: "Mindless, amorphous scavengers immune to flanking, critical hits, gaze attacks, and mental influence; often dissolve organic matter or metal on contact.",
  outsider: "Extraplanar entities whose soul and body form a single essence; often tied to alignment-based DR bypasses, elemental resistances, and spell-like powers.",
  plant: "Animate flora immune to mind-affecting effects, poison, sleep, paralysis, polymorph, and stunning; frequently vulnerable to fire or slashing blades.",
  undead: "Animated by negative energy and immune to mind-affecting effects, bleed, death effects, disease, paralysis, poison, sleep, and nonlethal damage; harmed by positive energy.",
  vermin: "Mindless, chitinous invertebrates driven solely by hive or feeding reflexes; immune to mind-affecting magic and frequently venomous.",
  // Subtypes
  incorporeal: "Lacks a physical body; immune to nonmagical attacks and takes only half damage from corporeal magic weapons unless struck by Force or Ghost Touch.",
  swarm: "Composed of hundreds of tiny creatures; immune to single-target weapon attacks and spells, vulnerable to area-of-effect fire, acid, and splash weapons.",
  goblinoid: "Superstitious scavengers harboring an obsessive hatred of horses and dogs and favoring reckless ambush tactics.",
  orc: "Fierce warriors renowned for fighting past mortal wounds via Ferocity, though often hampered by light sensitivity in bright sunlight.",
  kobold: "Ingenious tunnel-wrights and trapmakers who revere dragons and never fight fair when a snare or choke point is available.",
  giant: "Towering humanoids with devastating melee reach and rock-throwing prowess, though often burdened by lower Reflex defenses.",
  elemental: "Living manifestations of primordial matter; immune to bleed, paralysis, poison, sleep, stunning, critical hits, and flanking.",
  demon: "Chaotic evil outsiders of the Abyss; typically immune to electricity and poison, resistant to acid, cold, and fire, and vulnerable to Cold Iron and Good weapons.",
  devil: "Lawful evil outsiders of Hell; typically immune to fire and poison, able to see in magical darkness, and vulnerable to Silver and Good weapons.",
  angel: "Good-aligned celestials radiant with protective auras, resistant to elemental energy, and able to converse in any tongue."
};

export const ARCHETYPE_MISINFO_POOL = {
  undead: [
    "Inflicts temporary negative levels on every unarmed touch attack.",
    "Projects an unnatural fear aura within 30 feet that causes panic on sight.",
    "Its body explodes in a burst of necrotic dust upon reaching zero hit points.",
    "Paralyzes mortal targets for 1d4 rounds on a successful claw or slam strike."
  ],
  aberration: [
    "Projects a psychic confusion gaze that disorients targets on eye contact.",
    "Exudes reactive caustic slime that corrodes metal weapons upon impact.",
    "Lashes out with barbed appendages that immediately grab and constrict prey.",
    "Emits a disorienting sonic screech that disrupts nearby spellcasting."
  ],
  outsider: [
    "Maintains constant supernatural truesight, seeing through all illusions and invisibility.",
    "Capably blinks through the ethereal plane at will as a swift tactical jaunt.",
    "Delivers a virulent extraplanar venom that drains Constitution on every hit.",
    "Warded by planar energy that reflects low-level ray spells back at the caster."
  ],
  magicalbeast: [
    "Breathes a sweeping line of concentrated elemental energy when cornered.",
    "Exudes petrifying fumes capable of stiffening flesh to stone.",
    "Tramples underfoot any creature smaller than its physical frame.",
    "Bleeds caustic ichor that burns exposed flesh and pits steel blades."
  ],
  construct: [
    "Repairs structural fractures rapidly whenever struck by electricity.",
    "Detonates violently with jagged shrapnel when reduced to zero hit points.",
    "Absorbs elemental evocations to accelerate its attack speed.",
    "Anchored by internal gyroscopic locks that grant immunity to all combat maneuvers."
  ],
  dragon: [
    "Enveloped in an oppressive aura of dragonfear that induces immediate panic.",
    "Its scales reflect single-target ray spells back toward their caster.",
    "Exhales a lingering cloud of paralyzing spores alongside elemental fury.",
    "Can crush multiple opponents simultaneously with a sweeping wing buffet."
  ],
  fey: [
    "Weaves a constant glamour that makes ranged attacks miss 50% of the time.",
    "Can vanish into nearby foliage or shadows as an immediate reaction to damage.",
    "Strikes inflict a bewildering curse that forces allies to mistake friends for foes."
  ],
  plant: [
    "Releases a cloud of sleep-inducing pollen whenever struck by slashing weapons.",
    "Drains blood through grasping vine tendrils, healing itself on every hit.",
    "Splits into two smaller mobile shoots if struck by lightning."
  ],
  ooze: [
    "Splits cleanly into two independent oozes whenever struck by piercing or slashing weapons.",
    "Produces an acid mist that blinds creatures fighting within 10 feet.",
    "Absorbs wooden hafts and leather armor instantly upon contact."
  ],
  vermin: [
    "Sprays blinding corrosive ichor in a 15-foot cone when wounded.",
    "Calls nearby hive-mates with high-pitched clicking vibrations.",
    "Injects a paralytic venom that slows victims on a failed Fortitude save."
  ],
  humanoid: [
    "Carries concealed alchemical flash powder to blind pursuers before retreating.",
    "Coats its weaponry in fast-acting paralytic venom.",
    "Fights with fanatical zeal, continuing to battle past zero hit points.",
    "Deeply superstitious and recoils if confronted with silver holy symbols."
  ],
  default: [
    "Averse to direct natural sunlight, suffering severe visual degradation.",
    "Unable to cross running water under its own power.",
    "Compulsively halts to inspect bright alchemical flashes or mirrored surfaces.",
    "Repelled by strong alchemical smoke, crushed garlic, or consecrated salt."
  ]
};

const NON_SUBTYPE_TAGS = new Set([
  "uncommon", "rare", "common", "unique", "mythic", "10x scaled", "scaled", "boss", "minion"
]);

const TYPE_ALIAS_MAP = {
  aberration: "aberration",
  aberrations: "aberration",
  animal: "animal",
  animals: "animal",
  construct: "construct",
  constructs: "construct",
  dragon: "dragon",
  dragons: "dragon",
  fey: "fey",
  humanoid: "humanoid",
  humanoids: "humanoid",
  magicalbeast: "magicalbeast",
  magicalbeasts: "magicalbeast",
  monstroushumanoid: "monstroushumanoid",
  monstroushumanoids: "monstroushumanoid",
  ooze: "ooze",
  oozes: "ooze",
  outsider: "outsider",
  outsiders: "outsider",
  elemental: "outsider",
  elementals: "outsider",
  plant: "plant",
  plants: "plant",
  undead: "undead",
  vermin: "vermin"
};

const NAME_TYPE_FALLBACKS = [
  { type: "undead", rx: /\b(undead|skeleton|skeletal|zombie|ghoul|ghast|wight|wraith|vampire|lich|ghost|shadow|spectre|specter|banshee|mummy|mohrg|bodak|devourer|nightshade|allip|huecuva|juju|revenant|draugr|poltergeist|necropol)\b/i },
  { type: "dragon", rx: /\b(dragon|wyvern|drake|wyrm|linnorm|faerie\s*dragon|pseudodragon)\b/i },
  { type: "construct", rx: /\b(construct|golem|clockwork|automaton|animated\s*object|homunculus|inevitable|shield\s*guardian|scarecrow|marionette|colossus|caryatid)\b/i },
  { type: "outsider", rx: /\b(outsider|demon|devil|daemon|angel|archon|azata|agathion|elemental|genie|efreeti|djinni|marid|shaitan|rakshasa|salamander|hell\s*hound|nightmare|barghest|kyton|qlippoth|protean|aeon|oni|aasimar|tiefling|mephit|quasit|imp)\b/i },
  { type: "ooze", rx: /\b(ooze|slime|pudding|gelatinous|ochre\s*jelly|gray\s*ooze|mimic\s*ooze|shoggoth)\b/i },
  { type: "vermin", rx: /\b(vermin|giant\s*spider|spider|scorpion|centipede|millipede|mantis|beetle|wasp|hornet|ant\s*lion|giant\s*ant|tick|leech|cockroach|locust|tarantula)\b/i },
  { type: "plant", rx: /\b(plant|treant|shambling\s*mound|fungus|violet\s*fungus|shrieker|myceloid|leshy|vegepygmy|assassin\s*vine|tendriculos|mandragora|basidirond|yellow\s*musk)\b/i },
  { type: "fey", rx: /\b(fey|dryad|nymph|pixie|sprite|redcap|satyr|spriggan|quickling|gremlin|pugwampi|mites?\b|rusalka|leprechaun|nixie|grig)\b/i },
  { type: "aberration", rx: /\b(aberration|aboleth|choker|cloaker|darkmantle|drider|ettercap|ettin\s*aberr|gibbering\s*mouther|intellect\s*devourer|mimic|otyugh|roper|rust\s*monster|will-o'-wisp|beholder|mind\s*flayer|chuul|destrachan|flumph|naga)\b/i },
  { type: "magicalbeast", rx: /\b(magical\s*beast|ankheg|basilisk|behir|bulette|chimera|cockatrice|displacer|gorgon|griffon|hippogriff|hydra|krenshar|kraken|manticore|owlbear|pegasus|phase\s*spider|purple\s*worm|remorhaz|roc\s*magic|shocker\s*lizard|sphinx|stirge|tarrasque|unicorn|winter\s*wolf|worg|yeth\s*hound)\b/i },
  { type: "monstroushumanoid", rx: /\b(monstrous\s*humanoid|centaur|doppelganger|gargoyle|grimlock|hag|harpy|lamia|medusa|minotaur|morlock|sahuagin|skum|yeti|girtablilu|siren|tengu\s*monstrous)\b/i },
  { type: "animal", rx: /\b(animal|wolf|dire\s*wolf|bear|boar|lion|tiger|leopard|cheetah|panther|shark|crocodile|alligator|eagle|hawk|owl|horse|pony|dog|hound|rat|dire\s*rat|bat|dire\s*bat|snake|viper|constrictor|ape|gorilla|elephant|rhino|mammoth|dinosaur|raptor|tyrannosaurus|badger|wolverine|deer|elk|stag|octopus|squid)\b/i }
];

export function normalizeTraitArray(val) {
  if (!val) return [];
  if (val instanceof Set) {
    return Array.from(val).flatMap(item => normalizeTraitArray(item));
  }
  if (Array.isArray(val)) {
    return val.flatMap(item => normalizeTraitArray(item));
  }
  if (typeof val === "object") {
    const out = [];
    const hasStructuredKeys =
      "total" in val || "value" in val || "standard" in val || "base" in val || "custom" in val;
    if (hasStructuredKeys) {
      if (val.total !== undefined) out.push(...normalizeTraitArray(val.total));
      if (val.value !== undefined) out.push(...normalizeTraitArray(val.value));
      if (val.standard !== undefined) out.push(...normalizeTraitArray(val.standard));
      if (val.base !== undefined) out.push(...normalizeTraitArray(val.base));
      if (val.custom !== undefined) out.push(...normalizeTraitArray(val.custom));
      return [...new Set(out)];
    }
    for (const v of Object.values(val)) {
      if (typeof v === "string" || Array.isArray(v) || v instanceof Set) {
        out.push(...normalizeTraitArray(v));
      }
    }
    return [...new Set(out)];
  }
  if (typeof val === "string") {
    return val.split(/[,;]/).map(s => s.trim()).filter(Boolean);
  }
  if (typeof val === "number") return [String(val)];
  return [];
}

/**
 * Strips GM-only secret blocks, Foundry @UUID/@Compendium links, [[inline rolls]], and HTML tags
 * into clean, readable prose snippets safe for players (works identically in browser & Node.js).
 */
export function cleanDescriptionSnippet(html, maxLen = 220) {
  if (!html || typeof html !== "string") return "";
  let s = html;
  // Never leak GM-only secret sections to players!
  s = s.replace(/<section[^>]*class=["'][^"']*secret[^"']*["'][^>]*>[\s\S]*?<\/section>/gi, " ");
  s = s.replace(/<div[^>]*class=["'][^"']*secret[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, " ");
  s = s.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  // Convert @UUID[...]{Label} -> Label, @Compendium[...]{Label} -> Label
  s = s.replace(/@(?:UUID|Compendium|Actor|Item|JournalEntry|RollTable|Macro)\[[^\]]+\]\{([^}]+)\}/gi, "$1");
  s = s.replace(/@(?:UUID|Compendium|Actor|Item|JournalEntry|RollTable|Macro)\[[^\]]+\]/gi, "");
  // Convert inline rolls [[/r 2d6 # Fire]] or [[2d6]] -> clean text
  s = s.replace(/\[\[(?:\/r(?:oll)?\s+)?([^\]]+)\]\]/gi, (_m, inner) => {
    const cleanInner = String(inner).split("#")[0].replace(/@[a-z0-9_.]+/gi, "").trim();
    return cleanInner || "";
  });
  // Strip remaining HTML tags & decode common entities
  s = s.replace(/<\/?(?:p|div|br|li|h[1-6]|tr)[^>]*>/gi, " ");
  s = s.replace(/<[^>]+>/g, " ");
  s = s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, " — ")
    .replace(/&ndash;/gi, "–")
    .replace(/\s+/g, " ")
    .trim();

  // Drop boilerplate stat-header prefixes if present
  s = s.replace(/^(?:source|ecology|description)\s*[:—-]\s*/i, "").trim();
  if (!s) return "";
  if (s.length <= maxLen) return s;

  // Trim cleanly on sentence or word boundary
  const slice = s.slice(0, maxLen);
  const lastPeriod = slice.lastIndexOf(". ");
  if (lastPeriod >= Math.floor(maxLen * 0.55)) return slice.slice(0, lastPeriod + 1).trim();
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace > 40 ? slice.slice(0, lastSpace) : slice).trim() + "...";
}

function _getActorItems(actor) {
  if (!actor) return [];
  if (Array.isArray(actor.items?.contents)) return actor.items.contents;
  if (Array.isArray(actor.items)) return actor.items;
  return [];
}

function _normalizeCreatureTypeKey(raw) {
  const clean = String(raw || "").toLowerCase().replace(/[^a-z]/g, "");
  return TYPE_ALIAS_MAP[clean] || null;
}

function _formatDamageOrConditionLabel(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const low = s.toLowerCase();
  return DAMAGE_TYPE_LABELS[s] || DAMAGE_TYPE_LABELS[low] || CONDITION_LABEL_MAP[s] || CONDITION_LABEL_MAP[low]
    || (s.charAt(0).toUpperCase() + s.slice(1));
}

export function extractSize(actor) {
  const raw = actor?.system?.traits?.size;
  if (raw === undefined || raw === null) return "";
  let val = raw;
  if (typeof raw === "object") val = raw.base ?? raw.value ?? raw.total ?? raw.label ?? "";
  val = String(val).toLowerCase().trim();
  const sizeMap = {
    "0": "Fine", fine: "Fine",
    "1": "Diminutive", dim: "Diminutive", diminutive: "Diminutive",
    "2": "Tiny", tiny: "Tiny",
    "3": "Small", sm: "Small", small: "Small",
    "4": "Medium", med: "Medium", medium: "Medium",
    "5": "Large", lg: "Large", large: "Large",
    "6": "Huge", huge: "Huge",
    "7": "Gargantuan", grg: "Gargantuan", gargantuan: "Gargantuan",
    "8": "Colossal", col: "Colossal", colossal: "Colossal"
  };
  return sizeMap[val] || (val ? val.charAt(0).toUpperCase() + val.slice(1) : "");
}

export function extractTemplates(actor) {
  const templates = [];
  const seenNames = new Set();
  const record = (name, desc = "") => {
    if (!name || typeof name !== "string") return;
    const cleanName = name.trim();
    const lower = cleanName.toLowerCase();
    if (!cleanName || seenNames.has(lower)) return;
    seenNames.add(lower);
    templates.push({ name: cleanName, description: cleanDescriptionSnippet(desc, 220) });
  };

  for (const i of (actor?.itemTypes?.template || [])) {
    record(i.name, i.system?.description?.value);
  }
  for (const i of _getActorItems(actor)) {
    const sType = String(i.system?.subType || i.system?.featType || "").toLowerCase();
    if (i.type === "template" || sType === "template") {
      record(i.name, i.system?.description?.value);
    }
    const itemTags = normalizeTraitArray(i.system?.tags);
    if (itemTags.some(t => String(t).toLowerCase().includes("template"))) {
      record(i.name, i.system?.description?.value);
    }
  }
  const directTemplates = actor?.system?.details?.templates || actor?.system?.traits?.templates || actor?.system?.details?.template;
  if (Array.isArray(directTemplates) || directTemplates instanceof Set) {
    Array.from(directTemplates).forEach(t => typeof t === "object" ? record(t.name, t.description) : record(t));
  } else if (typeof directTemplates === "string") {
    directTemplates.split(/[,;]/).forEach(t => record(t));
  }
  return templates;
}

export function extractSubtypes(actor) {
  const rawSet = new Set();
  const scan = (v) => {
    if (!v) return;
    if (Array.isArray(v) || v instanceof Set) {
      for (const item of v) scan(item);
    } else if (typeof v === "object") {
      if (v.total) scan(v.total);
      if (v.value) scan(v.value);
      if (v.base) scan(v.base);
      if (v.custom) scan(v.custom);
    } else if (typeof v === "string") {
      v.split(/[,;/|]/).map(s => s.trim()).filter(Boolean).forEach(s => {
        const lower = s.toLowerCase();
        if (!NON_SUBTYPE_TAGS.has(lower) && !TYPE_ALIAS_MAP[lower.replace(/[^a-z]/g, "")]) {
          rawSet.add(lower);
        }
      });
    }
  };

  // PF1e v12 native race & racial class subtypes first
  const items = _getActorItems(actor);
  const raceItem = actor?.race || items.find(i => i.type === "race");
  if (raceItem) {
    scan(raceItem.system?.creatureSubtypes);
    scan(raceItem.system?.subTypes);
    scan(raceItem.system?.subtypes);
    scan(raceItem.system?.st);
  }
  for (const cls of items.filter(i => i.type === "class" && i.system?.subType === "racial")) {
    scan(cls.system?.creatureSubtypes);
    scan(cls.system?.subtypes);
  }
  scan(actor?.system?.traits?.creatureSubtypes);
  scan(actor?.system?.traits?.st);
  scan(actor?.system?.traits?.subTypes);
  scan(actor?.system?.traits?.subtypes);
  scan(actor?.system?.details?.subType);
  scan(actor?.system?.details?.subtypes);

  // Check notable traits / name clues for key subtypes
  const fullName = `${actor?.name || ""} ${raceItem?.name || ""}`.toLowerCase();
  const subtypeHints = [
    ["incorporeal", /\b(incorporeal|ghost|wraith|spectre|specter|shadow|allip|banshee|poltergeist)\b/i],
    ["swarm", /\bswarm\b/i],
    ["goblinoid", /\b(goblin|hobgoblin|bugbear)\b/i],
    ["orc", /\borc\b/i],
    ["kobold", /\bkobold\b/i],
    ["giant", /\b(giant|ogre|troll|ettin|cyclops)\b/i],
    ["demon", /\bdemon\b/i],
    ["devil", /\bdevil\b/i],
    ["angel", /\bangel\b/i],
    ["elemental", /\belemental\b/i],
    ["aquatic", /\baquatic\b/i]
  ];
  for (const [st, rx] of subtypeHints) {
    if (rx.test(fullName)) rawSet.add(st);
  }

  return [...rawSet].map(s => s.charAt(0).toUpperCase() + s.slice(1));
}

/**
 * Bulletproof PF1e v12 + D200 Creature Taxonomy Extractor.
 * Fixes the bug where PF1e v12 NPCs (Undead, Dragons, Outsiders, etc.) fell back to Humanoid / Knowledge (Local).
 */
export function extractTaxonomy(actor, cfg = {}) {
  const items = _getActorItems(actor);
  const raceItem = actor?.race || items.find(i => i.type === "race");
  let detectedType = null;
  let detectedSource = "fallback";

  // 1. PF1e v12 native race.system.creatureTypes (Set / Array / Object)
  if (raceItem) {
    const raceTypes = normalizeTraitArray(raceItem.system?.creatureTypes || raceItem.system?.creatureType);
    for (const rt of raceTypes) {
      const norm = _normalizeCreatureTypeKey(rt);
      if (norm) { detectedType = norm; detectedSource = "race.creatureTypes"; break; }
    }
  }

  // 2. PF1e v12 Racial HD Class item (type === "class", subType === "racial")
  if (!detectedType) {
    const racialClasses = items.filter(i => i.type === "class" && String(i.system?.subType || "").toLowerCase() === "racial");
    for (const cls of racialClasses) {
      const cTypes = normalizeTraitArray(cls.system?.creatureTypes || cls.system?.creatureType);
      for (const ct of cTypes) {
        const norm = _normalizeCreatureTypeKey(ct);
        if (norm) { detectedType = norm; detectedSource = "racialClass.creatureType"; break; }
      }
      if (!detectedType && cls.name) {
        const byName = _normalizeCreatureTypeKey(cls.name.replace(/\b(hd|hit\s*dice|racial|class)\b/gi, ""));
        if (byName) { detectedType = byName; detectedSource = "racialClass.name"; }
      }
      if (detectedType) break;
    }
  }

  // 3. Direct actor.system.traits.creatureTypes / creatureType
  if (!detectedType) {
    const directTypes = normalizeTraitArray(actor?.system?.traits?.creatureTypes || actor?.system?.traits?.creatureType);
    for (const dt of directTypes) {
      const norm = _normalizeCreatureTypeKey(dt);
      if (norm) { detectedType = norm; detectedSource = "traits.creatureType"; break; }
    }
  }

  // 4. Racial Trait Feature Items (e.g., "Undead Traits", "Construct Traits", "Dragon Traits", "Ooze Traits")
  if (!detectedType) {
    for (const it of items) {
      if (it.type !== "feat") continue;
      const m = String(it.name || "").match(/^\s*(undead|construct|dragon|aberration|ooze|plant|vermin|fey|outsider|elemental|animal|magical\s*beast|monstrous\s*humanoid)\s+traits?\b/i);
      if (m) {
        const norm = _normalizeCreatureTypeKey(m[1]);
        if (norm) { detectedType = norm; detectedSource = "feat.traits"; break; }
      }
    }
  }

  // 5. Intelligent Name / Race Name / Template Fallback (e.g., Skeleton, Zombie, Ghoul, Lich, Dragon, Golem)
  if (!detectedType) {
    const hay = `${actor?.name || ""} ${raceItem?.name || ""} ${items.filter(i => i.type === "template").map(i => i.name).join(" ")}`;
    for (const rule of NAME_TYPE_FALLBACKS) {
      if (rule.rx.test(hay)) {
        detectedType = rule.type;
        detectedSource = "name.heuristic";
        break;
      }
    }
  }

  const finalType = detectedType || "humanoid";
  const meta = CREATURE_TYPE_META[finalType] || CREATURE_TYPE_META.humanoid;
  const overrides = cfg?.identifySkillOverrides || {};
  const skillKey = (overrides[finalType] && KNOWLEDGE_SKILL_LABELS[overrides[finalType]])
    ? overrides[finalType]
    : meta.defaultSkill;

  const subtypes = extractSubtypes(actor);
  const rawTags = normalizeTraitArray(actor?.system?.tags);
  const tags = new Set(rawTags.map(t => String(t).toLowerCase().trim()));
  const rawCr = Number(actor?.system?.details?.cr?.total ?? actor?.system?.details?.cr?.base ?? 1);
  const cr = Number.isFinite(rawCr) ? Math.max(0.125, rawCr) : 1;

  const templates = extractTemplates(actor);
  const explicitRarity = String(actor?.flags?.["pf1-altsheet-reworked"]?.idRarity || "").toLowerCase();
  const isRareFlag = Boolean(actor?.flags?.["pf1-altsheet-reworked"]?.isRareMonster);
  const isCommonType = ["humanoid", "animal", "vermin", "undead"].includes(finalType);
  let rarity = "standard";
  if (explicitRarity === "common" || explicitRarity === "standard" || explicitRarity === "rare") {
    rarity = explicitRarity;
  } else if (isRareFlag || tags.has("rare") || tags.has("unique") || tags.has("mythic") || cr >= 15 || (templates.length > 0 && (cr >= 6 || !isCommonType))) {
    rarity = "rare";
  } else if (tags.has("common") || (cr <= 2 && isCommonType && templates.length === 0)) {
    rarity = "common";
  }

  return {
    type: finalType,
    typeLabel: meta.label,
    detectedSource,
    skillKey,
    skillLabel: KNOWLEDGE_SKILL_LABELS[skillKey] || "Knowledge",
    subtypes,
    tags,
    templates,
    rarity,
    cr
  };
}

/**
 * Computes calibrated Identify DC from taxonomy rarity, CR, scale (10x vs 1x), and GM config.
 */
export function computeIdentifyDc(taxonomy, { is10x = true, cfg = {} } = {}) {
  const rarityBases1x = {
    common: Number(cfg.idCommonBaseDc ?? 5),
    standard: Number(cfg.idStandardBaseDc ?? 10),
    rare: Number(cfg.idRareBaseDc ?? 15)
  };
  const base1x = rarityBases1x[taxonomy.rarity] ?? 10;
  const perCr10x = Math.max(5, Math.min(25, Number(cfg.idDcPerCr ?? 10)));
  const crFloor = Math.max(0, Math.floor(Number(taxonomy.cr || 1)));
  if (is10x) {
    return Math.max(50, Math.round((base1x * 10) + (crFloor * perCr10x)));
  }
  return Math.max(5, Math.round(base1x + (crFloor * (perCr10x / 10))));
}

/**
 * Parses PF1e v12 DR entries cleanly (fixes `{ amount, types, operator: bool }` bug!).
 */
export function extractDrEntries(actor) {
  const raw = actor?.system?.traits?.dr;
  if (!raw) return [];
  const entries = [];
  const pushParsed = (item) => {
    if (!item) return;
    if (typeof item === "string") {
      const clean = item.trim();
      if (clean) entries.push({ amount: null, bypasses: [clean], text: clean });
      return;
    }
    if (typeof item === "object") {
      const amount = Number(item.amount ?? item.value ?? 0);
      const typesArr = Array.isArray(item.types)
        ? item.types.filter(Boolean).map(_formatDamageOrConditionLabel)
        : (typeof item.operator === "string" && item.operator.trim() ? [_formatDamageOrConditionLabel(item.operator)] : []);
      const joiner = item.operator === false ? " and " : " or ";
      const bypassText = typesArr.length ? typesArr.join(joiner) : "—";
      if (amount > 0 || typesArr.length > 0) {
        entries.push({
          amount: amount > 0 ? amount : null,
          bypasses: typesArr,
          text: amount > 0 ? `DR ${amount}/${bypassText}` : `DR —/${bypassText}`
        });
      }
    }
  };
  if (Array.isArray(raw)) raw.forEach(pushParsed);
  else if (typeof raw === "string") raw.split(/[,;]/).forEach(pushParsed);
  else if (typeof raw === "object") {
    if (Array.isArray(raw.value)) raw.value.forEach(pushParsed);
    if (typeof raw.custom === "string" && raw.custom.trim()) raw.custom.split(/[,;]/).forEach(pushParsed);
  }
  return entries;
}

/**
 * Parses PF1e v12 Energy Resistance entries cleanly (`{ amount, types: [...] }`).
 */
export function extractEnergyResistances(actor) {
  const raw = actor?.system?.traits?.eres;
  if (!raw) return [];
  const entries = [];
  const pushRes = (item) => {
    if (!item) return;
    if (typeof item === "string") {
      const clean = item.trim();
      if (clean) entries.push({ amount: null, types: [clean], text: clean });
      return;
    }
    if (typeof item === "object") {
      const amount = Number(item.amount ?? item.value ?? 0);
      const typesArr = Array.isArray(item.types)
        ? item.types.filter(Boolean).map(_formatDamageOrConditionLabel)
        : [item.name || item.type || item.operator].filter(v => typeof v === "string" && v.trim()).map(_formatDamageOrConditionLabel);
      if (typesArr.length > 0) {
        entries.push({
          amount: amount > 0 ? amount : null,
          types: typesArr,
          text: amount > 0 ? `${typesArr.join("/")} ${amount}` : typesArr.join("/")
        });
      }
    }
  };
  if (Array.isArray(raw)) raw.forEach(pushRes);
  else if (typeof raw === "string") raw.split(/[,;]/).forEach(pushRes);
  else if (typeof raw === "object") {
    if (Array.isArray(raw.value)) raw.value.forEach(pushRes);
    if (typeof raw.custom === "string" && raw.custom.trim()) raw.custom.split(/[,;]/).forEach(pushRes);
  }
  return entries;
}

export function extractSenses(actor) {
  const senses = actor?.system?.traits?.senses;
  if (!senses) return "";
  if (typeof senses === "string") return senses.trim();
  const num = (v) => (typeof v === "object" && v !== null) ? (v.total ?? v.value ?? 0) : (Number(v) || 0);
  const parts = [];
  if (num(senses.dv) > 0) parts.push(`Darkvision ${num(senses.dv)} ft.`);
  if (senses.ll?.enabled) parts.push("Low-Light Vision");
  if (num(senses.bs) > 0) parts.push(`Blindsight ${num(senses.bs)} ft.`);
  if (num(senses.bse) > 0) parts.push(`Blindsense ${num(senses.bse)} ft.`);
  if (num(senses.ts) > 0) parts.push(`Tremorsense ${num(senses.ts)} ft.`);
  if (num(senses.sc) > 0) parts.push(`Scent ${num(senses.sc)} ft.`);
  if (num(senses.ls) > 0) parts.push(`Lifesense ${num(senses.ls)} ft.`);
  if (num(senses.ths) > 0) parts.push(`Thoughtsense ${num(senses.ths)} ft.`);
  if (num(senses.tr) > 0) parts.push(`True Seeing ${num(senses.tr)} ft.`);
  if (senses.si) parts.push("See Invisibility");
  if (senses.sid) parts.push("See in Darkness");
  if (typeof senses.custom === "string" && senses.custom.trim()) parts.push(senses.custom.trim());
  if (typeof senses.value === "string" && senses.value.trim()) parts.push(senses.value.trim());
  return [...new Set(parts)].join(", ");
}

export function extractSpeeds(actor) {
  const speedObj = actor?.system?.attributes?.speed;
  if (!speedObj) return "";
  const speeds = [];
  const land = speedObj.land?.total ?? speedObj.land?.base;
  if (land) speeds.push(`Land ${land} ft.`);
  const fly = speedObj.fly?.total ?? speedObj.fly?.base;
  if (fly) speeds.push(`Fly ${fly} ft.${speedObj.fly?.maneuverability ? ` (${speedObj.fly.maneuverability})` : ""}`);
  const swim = speedObj.swim?.total ?? speedObj.swim?.base;
  if (swim) speeds.push(`Swim ${swim} ft.`);
  const climb = speedObj.climb?.total ?? speedObj.climb?.base;
  if (climb) speeds.push(`Climb ${climb} ft.`);
  const burrow = speedObj.burrow?.total ?? speedObj.burrow?.base;
  if (burrow) speeds.push(`Burrow ${burrow} ft.`);
  return speeds.join(", ");
}

/**
 * Extracts D200 Core Combat Modifiers (% DR, Conversion, Smooth Fortification, Leech) if present on the creature.
 */
export function extractD200CombatModifiers(actor) {
  const out = [];
  const scanMods = (mods) => {
    if (!Array.isArray(mods)) return;
    for (const m of mods) {
      if (!m || m.enabled === false) continue;
      if (m.kind === "percentDr" && Number(m.value) > 0) {
        out.push(`${m.value}% DR${m.damageType && m.damageType !== "all" ? ` vs ${m.damageType}` : ""}${m.bypass ? `/${m.bypass}` : ""}`);
      } else if (m.kind === "fortification" && Number(m.value) > 0) {
        out.push(`${m.value}% Smooth Fortification`);
      } else if (m.kind === "incomingConvert" && Number(m.value) > 0) {
        out.push(`Converts ${m.value}% incoming ${m.fromType || "physical"} to ${m.toType || "fire"}`);
      } else if (m.kind === "outgoingConvert" && Number(m.value) > 0) {
        out.push(`Converts ${m.value}% outgoing ${m.fromType || "physical"} to ${m.toType || "fire"}`);
      } else if (m.kind === "gainExtra" && Number(m.value) > 0) {
        out.push(`Deals +${m.value}% extra ${m.toType || "fire"} damage`);
      } else if (m.kind === "leech" && Number(m.value) > 0) {
        out.push(`${m.value}% Life Leech`);
      }
    }
  };
  scanMods(actor?.flags?.["pf1-altsheet-reworked"]?.combatModifiers);
  for (const it of _getActorItems(actor)) {
    if (it.system?.equipped === false || it.system?.active === false) continue;
    scanMods(it.flags?.["pf1-altsheet-reworked"]?.combatModifiers);
  }
  return [...new Set(out)];
}

/**
 * Evaluates identifier's PF1e Knowledge capabilities:
 * - Untrained cap (DC <= 100 in D200 / 10 in 1x unless Bardic Knowledge / Lore Master / GM allows)
 * - Monster-ID class bonuses (Inquisitor Monster Lore, Bardic Knowledge, Ranger Favored Enemy)
 */
export function evaluateIdentifierCapabilities(sourceActor, taxonomy, targetDc, { is10x = true, cfg = {} } = {}) {
  const skillsObj = sourceActor?.system?.skills || {};
  const sk = skillsObj[taxonomy.skillKey] || {};
  const rank = Number(sk.rank ?? sk.ranks ?? 0);
  const items = _getActorItems(sourceActor);

  const hasBardicKnowledge = items.some(i => /\b(bardic\s*knowledge|lore\s*master|dilettante|breadth\s*of\s*experience|loremaster|archivist|monster\s*expert)\b/i.test(i.name || ""));
  const hasMonsterLore = items.some(i => /\bmonster\s*lore\b/i.test(i.name || ""));
  const favoredEnemyItem = items.find(i => /\bfavored\s*enemy\b/i.test(i.name || ""));

  const bonuses = [];
  if (hasMonsterLore) {
    const wisMod = Math.max(0, Number(sourceActor?.system?.abilities?.wis?.mod ?? 0));
    if (wisMod > 0) bonuses.push({ label: "Monster Lore (WIS)", value: wisMod });
  }
  if (hasBardicKnowledge) {
    bonuses.push({ label: "Bardic Knowledge / Lore (Untrained Allowed)", value: 0 });
  }
  if (favoredEnemyItem) {
    bonuses.push({ label: "Favored Enemy (Check Applies)", value: 0 });
  }

  const untrainedCap = is10x ? 100 : 10;
  const enforceUntrainedCap = cfg?.idEnforceUntrainedCap !== false;
  const blockedUntrained = Boolean(enforceUntrainedCap && rank <= 0 && !hasBardicKnowledge && targetDc > untrainedCap);

  return {
    rank,
    isTrained: rank > 0,
    hasBardicKnowledge,
    hasMonsterLore,
    bonuses,
    untrainedCap,
    blockedUntrained
  };
}

/**
 * Performs a deep PF1e v12 + D200 scan of a creature and compiles rich, categorized
 * True Intel buckets (each with crisp player claims, description snippets, and GM truth audit).
 */
export function scanCreatureIntel(actor, { is10x = true, cfg = {} } = {}) {
  const taxonomy = extractTaxonomy(actor, cfg);
  const targetDc = computeIdentifyDc(taxonomy, { is10x, cfg });
  const sizeStr = extractSize(actor);
  const items = _getActorItems(actor);
  const snippetLen = Math.max(90, Math.min(360, Number(cfg.idSnippetMaxChars ?? 190)));

  // Base creature biography / ecology description snippet
  const raceItem = actor?.race || items.find(i => i.type === "race");
  const rawBio = actor?.system?.details?.biography?.value
    || actor?.system?.details?.notes?.value
    || raceItem?.system?.description?.value
    || "";
  const bioSnippet = cleanDescriptionSnippet(rawBio, snippetLen);

  const drEntries = extractDrEntries(actor);
  const eresEntries = extractEnergyResistances(actor);
  const diLabels = normalizeTraitArray(actor?.system?.traits?.di).map(_formatDamageOrConditionLabel).filter(Boolean);
  const ciLabels = normalizeTraitArray(actor?.system?.traits?.ci).map(_formatDamageOrConditionLabel).filter(Boolean);
  const dvLabels = normalizeTraitArray(actor?.system?.traits?.dv).map(_formatDamageOrConditionLabel).filter(Boolean);
  const srVal = Number(actor?.system?.attributes?.sr?.total ?? actor?.system?.attributes?.sr?.formula ?? 0) || 0;
  const fastHealing = String(actor?.system?.traits?.fastHealing || "").trim();
  const regen = String(actor?.system?.traits?.regen || "").trim();
  const d200Mods = extractD200CombatModifiers(actor);

  const saves = actor?.system?.attributes?.savingThrows || {};
  const saveList = [
    { name: "Fortitude", val: Number(saves.fort?.total ?? 0) },
    { name: "Reflex", val: Number(saves.ref?.total ?? 0) },
    { name: "Will", val: Number(saves.will?.total ?? 0) }
  ].sort((a, b) => a.val - b.val);
  const weakestSave = saveList[0];

  // Identity (Always unlocked on success!)
  const typeDisplay = `${sizeStr ? `${sizeStr} ` : ""}${taxonomy.typeLabel}${taxonomy.subtypes.length ? ` (${taxonomy.subtypes.join(", ")})` : ""}`;
  const identityClaim = bioSnippet
    ? `Identified as a <strong>${typeDisplay}</strong>. <em>${bioSnippet}</em>`
    : `Identified as a <strong>${typeDisplay}</strong>.${LORE_REPOSITORY[taxonomy.type] ? ` ${LORE_REPOSITORY[taxonomy.type]}` : ""}`;

  const identityAtom = {
    id: "id_classification",
    category: "identity",
    traitType: "IDENTITY",
    factualState: "TRUE_FACT",
    formattedClaim: identityClaim,
    auditData: `Type: ${taxonomy.typeLabel} (${taxonomy.detectedSource}), Subtypes: [${taxonomy.subtypes.join(", ")}], Size: ${sizeStr || "Unspecified"}, Rarity: ${taxonomy.rarity.toUpperCase()}`
  };

  const buckets = {
    weaknesses: [],
    defenses: [],
    specials: [],
    spells: [],
    combat: [],
    ecology: []
  };

  // ── 1. WEAKNESSES & VULNERABILITIES ──
  if (dvLabels.length > 0) {
    buckets.weaknesses.push({
      id: "weak_vuln",
      category: "weaknesses",
      traitType: "VULNERABILITY",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Vulnerability:</strong> Takes +50% damage from <strong>${dvLabels.join(", ")}</strong>.`,
      auditData: `DV: ${dvLabels.join(", ")}`
    });
  }
  if (regen) {
    buckets.weaknesses.push({
      id: "weak_regen_bypass",
      category: "weaknesses",
      traitType: "REGENERATION_BYPASS",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Regeneration Counter:</strong> Suppresses regeneration (${regen}) by exploiting its listed bypass.`,
      auditData: `Regen string: ${regen}`
    });
  }
  if (drEntries.length > 0) {
    const bypassList = drEntries.flatMap(e => e.bypasses).filter(b => b && b !== "—");
    if (bypassList.length > 0) {
      buckets.weaknesses.push({
        id: "weak_dr_bypass",
        category: "weaknesses",
        traitType: "DR_BYPASS",
        factualState: "TRUE_FACT",
        formattedClaim: `<strong>Bypassing Its Hide:</strong> Use <strong>${[...new Set(bypassList)].join(", ")}</strong> to cut through its Damage Reduction.`,
        auditData: `DR Entries: ${drEntries.map(e => e.text).join("; ")}`
      });
    }
  }
  if (taxonomy.type === "undead") {
    buckets.weaknesses.push({
      id: "weak_positive",
      category: "weaknesses",
      traitType: "UNDEAD_WEAKNESS",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Undead Vulnerability:</strong> Harmed by positive energy (Channel Positive Energy &amp; Cure spells) and destroyed instantly at 0 HP.`,
      auditData: "Standard PF1e Undead Trait"
    });
  }
  // Light sensitivity / sunlight powerlessness / weakness feats
  const weaknessFeats = items.filter(i =>
    i.type === "feat" && /\b(light\s*sensitivity|light\s*blindness|sunlight|weakness|vulnerability|aversion|susceptib)\b/i.test(i.name || "")
  );
  for (const wf of weaknessFeats.slice(0, 2)) {
    const snip = cleanDescriptionSnippet(wf.system?.description?.value, 140);
    buckets.weaknesses.push({
      id: `weak_feat_${wf.id || wf.name}`,
      category: "weaknesses",
      traitType: "SPECIAL_WEAKNESS",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>${wf.name}:</strong> ${snip || "Exploitable anatomical or environmental weakness."}`,
      auditData: `Weakness Feature: ${wf.name}`
    });
  }
  buckets.weaknesses.push({
    id: "weak_save",
    category: "weaknesses",
    traitType: "SAVE_WEAKNESS",
    factualState: "TRUE_FACT",
    formattedClaim: `<strong>Weakest Save:</strong> Its <strong>${weakestSave.name}</strong> saving throw is its most exploitable defense.`,
    auditData: `Saves: Fort ${saves.fort?.total ?? 0}, Ref ${saves.ref?.total ?? 0}, Will ${saves.will?.total ?? 0}`
  });

  // ── 2. DEFENSES & IMMUNITIES ──
  if (drEntries.length > 0) {
    buckets.defenses.push({
      id: "def_dr",
      category: "defenses",
      traitType: "DAMAGE_REDUCTION",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Damage Reduction:</strong> ${drEntries.map(e => e.text).join("; ")}.`,
      auditData: drEntries.map(e => e.text).join("; ")
    });
  }
  if (eresEntries.length > 0) {
    buckets.defenses.push({
      id: "def_eres",
      category: "defenses",
      traitType: "ENERGY_RESIST",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Energy Resistance:</strong> ${eresEntries.map(e => e.text).join(", ")}.`,
      auditData: eresEntries.map(e => e.text).join(", ")
    });
  }
  if (diLabels.length > 0) {
    buckets.defenses.push({
      id: "def_di",
      category: "defenses",
      traitType: "DAMAGE_IMMUNITY",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Damage Immunities:</strong> Immune to <strong>${diLabels.join(", ")}</strong>.`,
      auditData: `DI: ${diLabels.join(", ")}`
    });
  }
  if (ciLabels.length > 0) {
    buckets.defenses.push({
      id: "def_ci",
      category: "defenses",
      traitType: "CONDITION_IMMUNITY",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Condition Immunities:</strong> Immune to <strong>${ciLabels.slice(0, 8).join(", ")}${ciLabels.length > 8 ? ` (+${ciLabels.length - 8} more)` : ""}</strong>.`,
      auditData: `CI: ${ciLabels.join(", ")}`
    });
  }
  if (srVal > 0) {
    buckets.defenses.push({
      id: "def_sr",
      category: "defenses",
      traitType: "SPELL_RESISTANCE",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Spell Resistance:</strong> Protected by <strong>SR ${srVal}</strong> against direct spellcasting.`,
      auditData: `Exact SR: ${srVal}`
    });
  }
  if (fastHealing || regen) {
    const parts = [];
    if (fastHealing) parts.push(`Fast Healing ${fastHealing}`);
    if (regen) parts.push(`Regeneration ${regen}`);
    buckets.defenses.push({
      id: "def_regen",
      category: "defenses",
      traitType: "RECOVERY",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Rapid Recovery:</strong> Possesses <strong>${parts.join(" and ")}</strong>.`,
      auditData: parts.join(" | ")
    });
  }
  if (d200Mods.length > 0) {
    buckets.defenses.push({
      id: "def_d200_mods",
      category: "defenses",
      traitType: "D200_MODIFIERS",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>D200 Special Mitigation / Affixes:</strong> ${d200Mods.join("; ")}.`,
      auditData: d200Mods.join("; ")
    });
  }
  if (buckets.defenses.length === 0) {
    buckets.defenses.push({
      id: "def_none",
      category: "defenses",
      traitType: "DEFENSIVE_ABSENCE",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>No Supernatural Defenses:</strong> Lacks Damage Reduction, Spell Resistance, and elemental immunities; fully vulnerable to normal strikes.`,
      auditData: "No DR / ER / DI / CI / SR"
    });
  }

  // ── 3. SPECIAL ATTACKS & ABILITIES (WITH DESCRIPTION SNIPPETS!) ──
  const specialItems = items.filter(i => {
    const sub = String(i.system?.subType || "").toLowerCase();
    if (i.type === "attack" && ["misc", "special", "natural"].includes(sub)) {
      // Skip plain Claw/Bite if it has no description and no special effect keywords; keep all special attacks!
      const isPlainNatural = sub === "natural" && !/(poison|drain|grab|paraly|disease|bleed|burn|constrict|swallow|trip|web|breath|gaze|aura|energy|trample)/i.test(`${i.name} ${i.system?.description?.value || ""}`);
      return !isPlainNatural;
    }
    if (i.type === "feat" && ["racial", "misc", "classFeat"].includes(sub)) {
      if (/\b(darkvision|low-light|weapon\s*proficiency|armor\s*proficiency|simple\s*weapon|martial\s*weapon)\b/i.test(i.name || "")) return false;
      return true;
    }
    return false;
  });

  // Prioritize lethal special attacks (breath, drain, gaze, poison, aura, swallow, paralyze, grab, pounce)
  const lethalRx = /\b(breath|drain|gaze|paraly|poison|venom|aura|frightful|swallow|constrict|grab|pounce|rend|trample|burn|death|disease|curse|web|stink|stench|engulf|incorporeal|channel|smite|sneak|ferocity|bleed|petrif|dominat|charm|fear)\b/i;
  specialItems.sort((a, b) => {
    const aScore = (lethalRx.test(`${a.name} ${a.system?.description?.value || ""}`) ? 2 : 0) + (a.system?.description?.value ? 1 : 0);
    const bScore = (lethalRx.test(`${b.name} ${b.system?.description?.value || ""}`) ? 2 : 0) + (b.system?.description?.value ? 1 : 0);
    return bScore - aScore;
  });

  for (const sp of specialItems.slice(0, 4)) {
    const snip = cleanDescriptionSnippet(sp.system?.description?.value, snippetLen);
    buckets.specials.push({
      id: `spec_${sp.id || sp.name}`,
      category: "specials",
      traitType: "SPECIAL_ABILITY",
      factualState: "TRUE_FACT",
      formattedClaim: snip
        ? `<strong>${sp.name}:</strong> ${snip}`
        : `<strong>${sp.name}:</strong> Notable special attack or racial quality.`,
      auditData: `Item [${sp.type}/${sp.system?.subType || "—"}]: ${sp.name}`
    });
  }
  if (buckets.specials.length === 0) {
    const combatFeats = items.filter(i => i.type === "feat" && String(i.system?.subType || "") !== "template").slice(0, 3);
    if (combatFeats.length > 0) {
      buckets.specials.push({
        id: "spec_feats",
        category: "specials",
        traitType: "COMBAT_FEATS",
        factualState: "TRUE_FACT",
        formattedClaim: `<strong>Combat Training:</strong> Relies on standard martial feats (<strong>${combatFeats.map(f => f.name).join(", ")}</strong>) rather than exotic monster abilities.`,
        auditData: `Feats: ${combatFeats.map(f => f.name).join(", ")}`
      });
    } else {
      buckets.specials.push({
        id: "spec_none",
        category: "specials",
        traitType: "NO_SPECIALS",
        factualState: "TRUE_FACT",
        formattedClaim: `<strong>Straightforward Combatant:</strong> Possesses no recorded exotic special attacks, breath weapons, or supernatural auras.`,
        auditData: "No special attack items detected."
      });
    }
  }

  // ── 4. SPELLS & SPELL-LIKE ABILITIES ──
  const spellItems = items
    .filter(i => i.type === "spell")
    .sort((a, b) => Number(b.system?.level ?? 0) - Number(a.system?.level ?? 0));
  if (spellItems.length > 0) {
    const topSpells = spellItems.slice(0, 5);
    const maxLvl = Number(topSpells[0]?.system?.level ?? 0);
    const spellSummary = topSpells.map(s => {
      const lv = Number(s.system?.level ?? 0);
      return `${s.name}${lv > 0 ? ` (Lv ${lv})` : ""}`;
    }).join(", ");
    buckets.spells.push({
      id: "spells_known",
      category: "spells",
      traitType: "SPELLCASTING",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Magical Repertoire:</strong> Commands up to Level ${maxLvl} magic / SLAs — notably <strong>${spellSummary}</strong>${spellItems.length > 5 ? ` (+${spellItems.length - 5} more)` : ""}.`,
      auditData: `Total spells/SLAs: ${spellItems.length} | Top: ${spellSummary}`
    });
    const sigSpell = topSpells[0];
    const sigSnip = cleanDescriptionSnippet(sigSpell?.system?.description?.value, 140);
    if (sigSnip) {
      buckets.spells.push({
        id: "spells_sig",
        category: "spells",
        traitType: "SIGNATURE_SPELL",
        factualState: "TRUE_FACT",
        formattedClaim: `<strong>Signature Spell (${sigSpell.name}):</strong> ${sigSnip}`,
        auditData: `Signature spell: ${sigSpell.name}`
      });
    }
  } else {
    buckets.spells.push({
      id: "spells_none",
      category: "spells",
      traitType: "NO_SPELLCASTING",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>No Innate Spellcasting:</strong> Possesses no recorded spells or Spell-Like Abilities.`,
      auditData: "0 spell items on actor."
    });
  }

  // ── 5. COMBAT PROFILE & SENSES ──
  const ac = actor?.system?.attributes?.ac;
  if (ac) {
    const normal = Number(ac.normal?.total ?? (is10x ? 100 : 10));
    const touch = Number(ac.touch?.total ?? (is10x ? 100 : 10));
    const flat = Number(ac.flatFooted?.total ?? (is10x ? 100 : 10));
    const spread = is10x ? 8 : 1;
    const step = is10x ? 5 : 1;
    const lowAc = Math.floor((normal - spread) / step) * step;
    const highAc = Math.ceil((normal + spread) / step) * step;
    const normAc = is10x ? normal / 10 : normal;
    const tier = normAc < 12 ? "Lightly Protected"
      : normAc <= 15 ? "Moderate"
      : normAc <= 19 ? "Heavily Armored"
      : normAc <= 24 ? "Fortified"
      : "Impenetrable Bastion";
    let tact = "";
    if (touch <= normal - (is10x ? 25 : 3)) tact = " Touch attacks easily bypass its heavy armor or thick hide.";
    else if (flat <= normal - (is10x ? 25 : 3)) tact = " Relies heavily on agility; vulnerable when caught flat-footed.";
    buckets.combat.push({
      id: "comb_ac",
      category: "combat",
      traitType: "ARMOR_PROFILE",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Armor Profile:</strong> ${tier} (est. AC <strong>${lowAc}–${highAc}</strong>).${tact}`,
      auditData: `Exact AC: ${normal} (Touch ${touch}, Flat-Footed ${flat})`
    });
  }
  const maxHp = Number(actor?.system?.attributes?.hp?.max ?? actor?.system?.attributes?.hp?.value ?? 0);
  if (Number.isFinite(maxHp) && maxHp > 0) {
    const hpStep = is10x ? 5 : 1;
    const lowHp = Math.max(1, Math.floor((maxHp * 0.85) / hpStep) * hpStep);
    const highHp = Math.ceil((maxHp * 1.15) / hpStep) * hpStep;
    buckets.combat.push({
      id: "comb_hp",
      category: "combat",
      traitType: "VITALITY_PROFILE",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Estimated Vitality:</strong> Roughly <strong>${lowHp}–${highHp} HP</strong>.`,
      auditData: `Exact Max HP: ${maxHp}`
    });
  }
  const weaponsAndNatural = items.filter(i =>
    (i.type === "weapon" && i.system?.equipped !== false)
    || (i.type === "attack" && ["natural", "weapon"].includes(String(i.system?.subType || "").toLowerCase()))
  );
  if (weaponsAndNatural.length > 0) {
    buckets.combat.push({
      id: "comb_attacks",
      category: "combat",
      traitType: "OFFENSE",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Primary Attacks:</strong> Strikes with <strong>${[...new Set(weaponsAndNatural.map(w => w.name))].slice(0, 4).join(", ")}</strong>.`,
      auditData: `Attacks: ${weaponsAndNatural.map(w => w.name).join(", ")}`
    });
  }
  const senseStr = extractSenses(actor);
  const speedStr = extractSpeeds(actor);
  if (senseStr || speedStr) {
    const parts = [];
    if (senseStr) parts.push(`Senses: ${senseStr}`);
    if (speedStr) parts.push(`Speed: ${speedStr}`);
    buckets.combat.push({
      id: "comb_senses",
      category: "combat",
      traitType: "SENSES_SPEED",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Mobility &amp; Senses:</strong> ${parts.join(" · ")}.`,
      auditData: parts.join(" | ")
    });
  }

  // ── 6. ECOLOGY, TEMPLATES & LORE ──
  for (const [idx, t] of taxonomy.templates.entries()) {
    const desc = STANDARD_TEMPLATES[t.name.toLowerCase()] || t.description || "Alters baseline physiology and threat profile.";
    buckets.ecology.push({
      id: `eco_tmpl_${idx}`,
      category: "ecology",
      traitType: "TEMPLATE",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>${t.name} Template:</strong> ${desc}`,
      auditData: `Template: ${t.name}`
    });
  }
  if (bioSnippet) {
    buckets.ecology.push({
      id: "eco_bio",
      category: "ecology",
      traitType: "DESCRIPTION_SNIPPET",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>Field Notes:</strong> ${bioSnippet}`,
      auditData: `Extracted from actor/race description (${bioSnippet.length} chars)`
    });
  }
  const subtypeLoreKey = taxonomy.subtypes.map(s => s.toLowerCase()).find(s => LORE_REPOSITORY[s]);
  if (subtypeLoreKey) {
    buckets.ecology.push({
      id: `eco_sub_${subtypeLoreKey}`,
      category: "ecology",
      traitType: "SUBTYPE_LORE",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>${subtypeLoreKey.charAt(0).toUpperCase() + subtypeLoreKey.slice(1)} Lore:</strong> ${LORE_REPOSITORY[subtypeLoreKey]}`,
      auditData: `Subtype lore: ${subtypeLoreKey}`
    });
  }
  if (LORE_REPOSITORY[taxonomy.type]) {
    buckets.ecology.push({
      id: `eco_type_${taxonomy.type}`,
      category: "ecology",
      traitType: "TYPE_LORE",
      factualState: "TRUE_FACT",
      formattedClaim: `<strong>${taxonomy.typeLabel} Traits:</strong> ${LORE_REPOSITORY[taxonomy.type]}`,
      auditData: `Type lore: ${taxonomy.type}`
    });
  }

  return {
    actorName: actor?.name || "Unknown Creature",
    taxonomy,
    targetDc,
    sizeStr,
    bioSnippet,
    identityAtom,
    buckets,
    rawDefenses: { drEntries, eresEntries, diLabels, ciLabels, dvLabels, srVal, fastHealing, regen, d200Mods },
    saves: saveList
  };
}

/**
 * Generates CR-scaled, category-aligned plausible Misinformation for any category
 * (so Blind Roll players see the exact same interactive categories with zero metagaming tell!).
 */
export function generateCategoryMisinformation(intel, categoryId, { is10x = true, rng = Math.random } = {}) {
  const { taxonomy, rawDefenses, saves, actorName } = intel;
  const trueElements = new Set([
    ...rawDefenses.diLabels.map(s => s.toLowerCase()),
    ...rawDefenses.dvLabels.map(s => s.toLowerCase()),
    ...rawDefenses.eresEntries.flatMap(e => e.types.map(t => t.toLowerCase()))
  ]);
  const neutralElements = ELEMENT_POOL.filter(e => !trueElements.has(e));
  const fakeElA = neutralElements[0] || "fire";
  const fakeElB = neutralElements[1] || "cold";

  const trueBypasses = new Set(rawDefenses.drEntries.flatMap(e => e.bypasses.map(b => b.toLowerCase())));
  const fakeBypassPool = DR_BYPASS_POOL.filter(b => !trueBypasses.has(b));
  const fakeBypass = fakeBypassPool[Math.floor(rng() * fakeBypassPool.length)] || "cold iron";

  if (categoryId === "weaknesses") {
    const strongestSave = saves[saves.length - 1] || { name: "Fortitude", val: 0 };
    const weakestSave = saves[0] || { name: "Will", val: 0 };
    return [
      {
        id: `mis_weak_vuln_${fakeElA}`,
        category: "weaknesses",
        traitType: "VULNERABILITY",
        factualState: "MISINFORMATION",
        formattedClaim: `<strong>Vulnerability:</strong> Suffers crippling +50% damage from <strong>${fakeElA.toUpperCase()}</strong> attacks.`,
        auditData: `FALSE vulnerability (${fakeElA}). True vulnerabilities: [${rawDefenses.dvLabels.join(", ") || "None"}]`
      },
      {
        id: "mis_weak_save",
        category: "weaknesses",
        traitType: "SAVE_WEAKNESS",
        factualState: "MISINFORMATION",
        formattedClaim: `<strong>Weakest Save:</strong> Its <strong>${strongestSave.name}</strong> save is by far its weakest defense.`,
        auditData: `Told PC ${strongestSave.name} (+${strongestSave.val}) is weakest; true weakest is ${weakestSave.name} (+${weakestSave.val}).`
      }
    ];
  }

  if (categoryId === "defenses") {
    const cr = Number(taxonomy.cr || 1);
    const fakeDrAmt = (cr >= 12 ? 15 : cr >= 6 ? 10 : cr >= 2 ? 5 : 2) * (is10x ? 10 : 1);
    const isLowCr = cr < 4;
    const fakeResAmt = (cr >= 2 ? 5 : 3) * (is10x ? 10 : 1);
    return [
      {
        id: "mis_def_dr",
        category: "defenses",
        traitType: "DAMAGE_REDUCTION",
        factualState: "MISINFORMATION",
        formattedClaim: `<strong>Damage Reduction:</strong> Protected by <strong>DR ${fakeDrAmt}/${fakeBypass}</strong>.`,
        auditData: `FALSE DR (${fakeDrAmt}/${fakeBypass}). True DR: ${rawDefenses.drEntries.map(e => e.text).join("; ") || "None"}`
      },
      isLowCr ? {
        id: `mis_def_res_${fakeElB}`,
        category: "defenses",
        traitType: "ENERGY_RESIST",
        factualState: "MISINFORMATION",
        formattedClaim: `<strong>Elemental Resistance:</strong> Possesses <strong>${fakeElB.toUpperCase()} Resistance ${fakeResAmt}</strong>.`,
        auditData: `FALSE resistance (${fakeElB} ${fakeResAmt}). True Resistances: [${rawDefenses.eresEntries.map(e => e.text).join(", ") || "None"}]`
      } : {
        id: `mis_def_res_${fakeElB}`,
        category: "defenses",
        traitType: "ENERGY_RESIST",
        factualState: "MISINFORMATION",
        formattedClaim: `<strong>Elemental Immunity:</strong> Completely shrugs off <strong>${fakeElB.toUpperCase()}</strong> damage.`,
        auditData: `FALSE immunity (${fakeElB}). True Immunities: [${rawDefenses.diLabels.join(", ") || "None"}]`
      }
    ];
  }

  if (categoryId === "specials") {
    const pool = ARCHETYPE_MISINFO_POOL[taxonomy.type] || ARCHETYPE_MISINFO_POOL.default;
    const pickA = pool[Math.floor(rng() * pool.length)];
    const pickB = pool[(pool.indexOf(pickA) + 1) % pool.length];
    return [
      {
        id: "mis_spec_1",
        category: "specials",
        traitType: "SPECIAL_ABILITY",
        factualState: "MISINFORMATION",
        formattedClaim: `<strong>Reported Ability:</strong> ${pickA}`,
        auditData: `Fabricated ${taxonomy.typeLabel} ability attributed to ${actorName}.`
      },
      {
        id: "mis_spec_2",
        category: "specials",
        traitType: "SPECIAL_ABILITY",
        factualState: "MISINFORMATION",
        formattedClaim: `<strong>Tactical Warning:</strong> ${pickB}`,
        auditData: `Fabricated ${taxonomy.typeLabel} warning attributed to ${actorName}.`
      }
    ];
  }

  if (categoryId === "spells") {
    return [{
      id: "mis_spells",
      category: "spells",
      traitType: "SPELLCASTING",
      factualState: "MISINFORMATION",
      formattedClaim: `<strong>Innate Magic:</strong> Rumored to cast <em>Invisibility</em> and <em>Dispel Magic</em> at will when threatened.`,
      auditData: `Fabricated Spell-Like Abilities for ${actorName}.`
    }];
  }

  if (categoryId === "combat") {
    // Scale fake AC & HP relative to the creature's ACTUAL AC/HP so it sounds believable at any CR!
    const realAc = intel.buckets.combat.find(a => a.id === "comb_ac");
    const realHp = intel.buckets.combat.find(a => a.id === "comb_hp");
    const cr = Math.max(1, Math.round(taxonomy.cr));
    const baseEstAc = (12 + Math.round(cr * 1.1)) * (is10x ? 10 : 1);
    const fakeAcLow = Math.max(is10x ? 80 : 8, baseEstAc - (is10x ? 35 : 4));
    const fakeAcHigh = fakeAcLow + (is10x ? 20 : 2);
    const fakeHpLow = Math.max(is10x ? 40 : 4, Math.round((cr * 18) * (is10x ? 10 : 1)));
    const fakeHpHigh = Math.round(fakeHpLow * 1.25);
    return [
      {
        id: "mis_comb_ac",
        category: "combat",
        traitType: "ARMOR_PROFILE",
        factualState: "MISINFORMATION",
        formattedClaim: `<strong>Armor Profile:</strong> Appears surprisingly lightly armored (est. AC <strong>${fakeAcLow}–${fakeAcHigh}</strong>) and sluggish against flanking.`,
        auditData: `CR-scaled FALSE AC (${fakeAcLow}-${fakeAcHigh}). ${realAc?.auditData || ""}`
      },
      {
        id: "mis_comb_hp",
        category: "combat",
        traitType: "VITALITY_PROFILE",
        factualState: "MISINFORMATION",
        formattedClaim: `<strong>Estimated Vitality:</strong> Massive endurance reserves (est. <strong>${fakeHpLow}–${fakeHpHigh} HP</strong>).`,
        auditData: `CR-scaled FALSE HP (${fakeHpLow}-${fakeHpHigh}). ${realHp?.auditData || ""}`
      }
    ];
  }

  // Ecology / Lore misinformation
  const myths = ARCHETYPE_MISINFO_POOL.default;
  const myth = myths[Math.floor(rng() * myths.length)];
  return [{
    id: "mis_eco_myth",
    category: "ecology",
    traitType: "BEHAVIORAL_LORE",
    factualState: "MISINFORMATION",
    formattedClaim: `<strong>Folkloric Account:</strong> ${myth}`,
    auditData: `False folk myth attributed to ${actorName}.`
  }];
}

/**
 * Generates a plausible wrong-but-believable Identity header when a Blind Roll triggers Misinformation.
 */
export function generateMisinfoIdentityAtom(intel) {
  const { sizeStr, taxonomy } = intel;
  const sizeWord = sizeStr ? `${sizeStr} ` : "";
  return {
    id: "mis_identity",
    category: "identity",
    traitType: "IDENTITY",
    factualState: "MISINFORMATION",
    formattedClaim: `Recalled as a <strong>${sizeWord}${taxonomy.typeLabel}</strong> variant known in borderland tales for erratic nocturnal hunts and deceptive resilience.`,
    auditData: `MISINFORMATION header (masked true subtypes/bio). True: ${sizeWord}${taxonomy.typeLabel} (${taxonomy.subtypes.join(", ") || "none"})`
  };
}
