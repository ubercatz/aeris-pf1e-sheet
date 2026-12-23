/**
 * @file scripts/data-storage.mjs
 * Unified Data Storage Vault & Auto-Seeded World Archetype Abilities Compendium
 * for PF1e D200 Master (Foundry v14.371 + PF1e v12.1).
 *
 * Responsibilities:
 * 1. Persistent World Compendium (`world.pf1-d200-archetype-abilities`) storing real,
 *    GM-editable PF1e `feat` (`subType: "classFeat"`) items for archetype features.
 * 2. Smart Base Class Feature Stripping (`stripReplacedClassAssociations` & `removeReplacedActorFeatures`)
 *    so archetypes ACTUALLY replace Bravery, Armor Training, Weapon Training, Trap Sense, etc.
 * 3. Level-Indexed Archetype Feature Resolution (`resolveArchetypeFeaturesForLevel`) pulling from:
 *    (a) World Archetype Abilities Compendium -> (b) `pf1.class-abilities` & 3PP Compendiums ->
 *    (c) Curated Archetype Progression Library -> (d) Structured Feature Generator.
 * 4. `AerisDataVault`: Centralized storage/backup/import/export for all big module info piles.
 */

export const MODULE_ID = "pf1-altsheet-reworked";
export const ARCHETYPE_ABILITIES_COMPENDIUM_NAME = "pf1-d200-archetype-abilities";
export const ARCHETYPE_ABILITIES_COLLECTION = `world.${ARCHETYPE_ABILITIES_COMPENDIUM_NAME}`;

/**
 * Curated mechanical progression table for iconic Paizo archetypes (exact unlock levels,
 * real PF1e ability names that cross-link with `pf1.class-abilities` where available,
 * and rich mechanical descriptions + PF1e active changes).
 */
export const CURATED_ARCHETYPE_FEATURES = {
  "fighter::crossbowman": [
    { level: 1, name: "Deadeye (Crossbowman)", replaces: "Bravery", summary: "+1 bonus on Perception checks (+10 in D200) and +1/2 DEX mod to damage on readied crossbow attacks (scales +1 every 4 levels)." },
    { level: 3, name: "Crossbow Expert", replaces: "Armor Training", summary: "May ready an attack with a crossbow as a readied action denying DEX bonus to AC; +1 attack & damage with crossbows (scales at L7/11/15)." },
    { level: 5, name: "Crossbow Mastery (Weapon Training)", replaces: "Weapon Training", summary: "Gain Weapon Training bonus specifically with Crossbows (+1/+1 per 4 levels; +10/+10 in D200) and faster reload mastery." },
    { level: 7, name: "Improved Deadshot", replaces: "Armor Training 2", summary: "Add full DEX modifier to damage on readied crossbow attacks; target is denied DEX to AC." },
    { level: 9, name: "Safe Shot (Crossbow)", replaces: "Weapon Training 2", summary: "Firing a crossbow in melee no longer provokes Attacks of Opportunity." },
    { level: 11, name: "Greater Deadshot", replaces: "Armor Training 3", summary: "Target hit by a readied crossbow attack must save or be staggered/pushed; +1 crit multiplier on readied shots." },
    { level: 15, name: "Pinpoint Targeting (Crossbowman)", replaces: "Armor Training 4", summary: "Resolve readied crossbow shots against Touch AC as a standard action." }
  ],
  "fighter::weapon master": [
    { level: 2, name: "Weapon Guard", replaces: "Bravery", summary: "+1 (+10 D200) CMD against disarm and sunder attempts targeting your chosen weapon (+1 per 4 levels)." },
    { level: 3, name: "Weapon Training (Chosen Weapon)", replaces: "Armor Training", summary: "Gain Weapon Training early at Level 3 with your chosen weapon (+1 atk/dmg, +10 D200, scaling every 4 levels)." },
    { level: 5, name: "Reliable Strike", replaces: "Weapon Training", summary: "1/day (scales) reroll an attack roll, crit confirmation, miss chance, or damage roll with your chosen weapon." },
    { level: 9, name: "Mirror Move", replaces: "Weapon Training 2", summary: "Gain Weapon Training bonus as an insight bonus to AC against attacks made with your chosen weapon type." },
    { level: 13, name: "Deadly Critical", replaces: "Weapon Training 3", summary: "Increase the critical multiplier of your chosen weapon by +1 (×2 → ×3, etc.)!" },
    { level: 17, name: "Critical Specialist", replaces: "Weapon Training 4", summary: "+1 to critical save DCs and gain Critical Mastery effects with your chosen weapon." }
  ],
  "fighter::mutation warrior": [
    { level: 3, name: "Mutagen", compendiumMatch: "Mutagen", replaces: "Armor Training", summary: "Brew an Alchemist Mutagen granting +4 (+40 D200) alchemical bonus to one physical ability score and +2 (+20 D200) Natural Armor for 10 min/level!" },
    { level: 7, name: "Mutagen Discovery (L7)", replaces: "Armor Training 2", summary: "Select an Alchemist Mutagen Discovery (Feral Mutagen, Wings, Preserve Organs, Spontaneous Healing, etc.)." },
    { level: 11, name: "Mutagen Discovery (L11)", replaces: "Armor Training 3", summary: "Select an additional Alchemist Mutagen Discovery (or Greater Mutagen)." },
    { level: 15, name: "Mutagen Discovery (L15)", replaces: "Armor Training 4", summary: "Select an additional Alchemist Mutagen Discovery." },
    { level: 19, name: "Mutagen Mastery", replaces: "Armor Mastery", summary: "Mutagen becomes permanent/extended and grants Grand Mutagen benefits." }
  ],
  "fighter::two-handed fighter": [
    { level: 2, name: "Shattering Strike", replaces: "Bravery", summary: "+1 (+10 D200) to CMB/CMD on sunder attempts and +1 damage vs objects (+1 every 4 levels)." },
    { level: 3, name: "Overhand Chop", replaces: "Armor Training", summary: "On a single melee attack with a two-handed weapon, add DOUBLE your Strength bonus to damage!" },
    { level: 5, name: "Weapon Training (Two-Handed)", replaces: "Weapon Training", summary: "Gain Weapon Training with all two-handed melee weapons (+1 atk/dmg per 4 levels)." },
    { level: 7, name: "Backswing", replaces: "Armor Training 2", summary: "On a full-attack with a two-handed weapon, add DOUBLE Strength bonus to damage on all attacks after the first!" },
    { level: 11, name: "Piledriver", replaces: "Armor Training 3", summary: "Standard action single attack grants a free Bull Rush or Trip maneuver without provoking AoOs." },
    { level: 15, name: "Greater Power Attack", replaces: "Armor Training 4", summary: "Power Attack damage bonus doubles (+100% STR scaling) with two-handed weapons!" }
  ],
  "fighter::archer": [
    { level: 2, name: "Hawkeye", replaces: "Bravery", summary: "+1 (+10 D200) Perception and +5 ft range increment with bows (scales every 4 levels)." },
    { level: 3, name: "Trick Shot", replaces: "Armor Training", summary: "Perform Disarm, Feint, or Sunder combat maneuvers at range (30 ft) with a bow!" },
    { level: 5, name: "Expert Archer", replaces: "Weapon Training", summary: "+1 (+10 D200) attack and damage with bows (+1 every 4 levels)." },
    { level: 9, name: "Safe Shot", replaces: "Weapon Training 2", summary: "Making ranged attacks with a bow never provokes Attacks of Opportunity." },
    { level: 13, name: "Evasive Archer", replaces: "Weapon Training 3", summary: "+2 (+20 D200) dodge AC against ranged attacks." },
    { level: 17, name: "Volley", replaces: "Weapon Training 4", summary: "Full-round action to fire arrows at every target within a 15-foot burst." }
  ],
  "fighter::two-weapon warrior": [
    { level: 3, name: "Defensive Flurry", replaces: "Armor Training", summary: "+1 (+10 D200) dodge AC when making a full attack with two weapons (scales at L7/11/15)." },
    { level: 5, name: "Twin Blades", replaces: "Weapon Training", summary: "+1 (+10 D200) attack and damage when attacking with two weapons (+1 every 4 levels)." },
    { level: 9, name: "Doublestrike", replaces: "Weapon Training 2", summary: "As a Standard Action, make one attack with BOTH your primary and off-hand weapons!" },
    { level: 11, name: "Improved Balance", replaces: "Armor Training 3", summary: "Treat one-handed weapons in your off-hand as light weapons for two-weapon fighting penalties." },
    { level: 13, name: "Equal Opportunity", replaces: "Weapon Training 3", summary: "Attack with BOTH weapons on every Attack of Opportunity!" }
  ],
  "fighter::lore warden": [
    { level: 1, name: "Scholastic", replaces: "Medium/Heavy Armor & Shields", summary: "Gain +2 skill ranks per level (+20 D200) and ALL Intelligence-based skills (including all Knowledges) as class skills." },
    { level: 2, name: "Expertise (Lore Warden)", replaces: "Bravery", summary: "Gain Combat Expertise as a bonus feat (ignoring INT 13 prerequisite)." },
    { level: 3, name: "Maneuver Mastery", replaces: "Armor Training", summary: "+2 (+20 D200) to all CMB and CMD checks (scales to +4/+6/+8 at L7/11/15!)." },
    { level: 7, name: "Know Thy Enemy", replaces: "Armor Training 2", summary: "Standard/Move Knowledge check grants +2 (+20 D200) attack & damage against that creature type!" }
  ],
  "barbarian::invulnerable rager": [
    { level: 2, name: "Invulnerability (DR/—)", replaces: "Uncanny Dodge", summary: "Gain DR equal to half your Barbarian level/— (doubled vs nonlethal damage!)." },
    { level: 3, name: "Extreme Endurance", replaces: "Trap Sense", summary: "Immune to hot or cold environmental effects and gain Fire or Cold Resistance (1 per 3 levels, ×10 in D200)." }
  ],
  "barbarian::urban barbarian": [
    { level: 1, name: "Crowd Control", replaces: "Fast Movement", summary: "+1 (+10 D200) attack & dodge AC when adjacent to 2+ foes; move smoothly through crowds." },
    { level: 1, name: "Controlled Rage", replaces: "Rage", summary: "Apply +4 (+40 D200) morale bonus split among STR, DEX, or CON with NO AC penalty and full use of DEX/INT/CHA skills!" }
  ],
  "barbarian::titan mauler": [
    { level: 1, name: "Big Game Hunter", replaces: "Fast Movement", summary: "+1 (+10 D200) attack and dodge AC against creatures larger than yourself." },
    { level: 2, name: "Jotungrip", replaces: "Uncanny Dodge", summary: "Wield a two-handed melee weapon in ONE hand at a -2 (-20 D200) penalty!" },
    { level: 3, name: "Massive Weapons", replaces: "Trap Sense", summary: "Wield oversized weapons with reduced penalties (-1 penalty reduction every 3 levels)." }
  ],
  "barbarian::mad dog": [
    { level: 1, name: "War Beast (Animal Companion)", compendiumMatch: "Animal Companion", replaces: "Rage (L1-3)", summary: "Gain a full-level Druid Animal Companion (War Beast) at Level 1!" },
    { level: 2, name: "Pack Tactics", replaces: "Uncanny Dodge", summary: "You and your War Beast gain +4 (+40 D200) flanking bonus instead of +2 (+20)." },
    { level: 4, name: "Rage (Mad Dog)", compendiumMatch: "Rage", replaces: "Delayed Rage", summary: "Unlock Barbarian Rage at Level 4 alongside your War Beast." }
  ],
  "bard::archaeologist": [
    { level: 1, name: "Archaeologist's Luck", replaces: "Bardic Performance", summary: "Swift action personal +1 (+10 D200) luck bonus to attacks, saves, skills, and weapon damage (scales to +4 at L17)." },
    { level: 2, name: "Clever Explorer", replaces: "Versatile Performance", summary: "Add half Bard level to Disable Device & Perception; disarm magical traps like a Rogue!" },
    { level: 2, name: "Uncanny Dodge", compendiumMatch: "Uncanny Dodge", replaces: "Well-Versed", summary: "Retain DEX bonus to AC even when flat-footed or struck by an invisible attacker." },
    { level: 4, name: "Rogue Talent (Archaeologist)", replaces: "Bardic Performance", summary: "Select a Rogue Talent at L4 and every 4 levels thereafter." },
    { level: 6, name: "Evasion", compendiumMatch: "Evasion", replaces: "Suggestion", summary: "Take zero damage on successful Reflex saves against half-damage effects." }
  ],
  "bard::arcane duelist": [
    { level: 1, name: "Arcane Strike (Bonus Feat)", replaces: "Bardic Knowledge", summary: "Gain Arcane Strike as a bonus feat at Level 1." },
    { level: 1, name: "Rallying Cry & Bladethirst", replaces: "Countersong", summary: "Use Intimidate to counter fear effects and infuse ally weapons with enhancement bonuses." },
    { level: 2, name: "Combat Casting (Bonus Feat)", replaces: "Versatile Performance", summary: "Gain Combat Casting at L2, Disruptive at L6, Spellbreaker at L10." },
    { level: 5, name: "Arcane Bond (Weapon)", replaces: "Lore Master", summary: "Form an Arcane Bond with a weapon; cast spells without somatic interference while wielding it." },
    { level: 10, name: "Arcane Armor (Medium / Heavy)", replaces: "Jack of All Trades", summary: "Cast Bard spells in Medium Armor (L10) and Heavy Armor (L16) with zero arcane spell failure!" }
  ],
  "cleric::evangelist": [
    { level: 1, name: "Single-Minded (1 Domain)", replaces: "Domain (1)", summary: "Select one Domain from your deity's portfolio." },
    { level: 1, name: "Sermonic Performance", compendiumMatch: "Bardic Performance", replaces: "Spontaneous Casting", summary: "Gain full Bardic Performance (Inspire Courage, Inspire Greatness, Fascinate) using Perform (Oratory) alongside 9th-level Cleric casting!" }
  ],
  "druid::nature fang": [
    { level: 1, name: "Studied Target", compendiumMatch: "Studied Target", replaces: "Nature Sense", summary: "Gain the Slayer's Studied Target (+1/+2/+3/+4/+5 attack, damage, Bluff, Knowledge, Perception, Sense Motive, Survival, and Save DCs!)." },
    { level: 4, name: "Sneak Attack (+1d6)", compendiumMatch: "Sneak Attack", replaces: "Wild Shape", summary: "Gain +1d6 (+1d60 D200) Sneak Attack and Slayer Talents every 2 levels starting at Level 4!" },
    { level: 4, name: "Slayer Talent (Nature Fang)", replaces: "Resist Nature's Lure", summary: "Gain Slayer Talents at L4, L6, L8, L10, L12, L14, L16, L18, and L20!" }
  ],
  "wizard::exploiter wizard": [
    { level: 1, name: "Arcane Reservoir", compendiumMatch: "Arcane Reservoir", replaces: "Arcane Bond", summary: "Gain an Arcanist's Arcane Reservoir (3 + half level points/day) to boost spell CL by +1 or Save DC by +1 (+10 D200)!" },
    { level: 1, name: "Arcanist Exploit (Exploiter)", replaces: "Arcane School", summary: "Gain Arcanist Exploits (Dimensional Slide, Potent Magic, Quick Study, Counterspell) at L1, L5, L9, L13, and L17!" }
  ],
  "magus::kensai": [
    { level: 1, name: "Canny Defense", compendiumMatch: "Canny Defense", replaces: "Armor Proficiency", summary: "Add up to +1 per Magus level of your INT modifier as a Dodge bonus to AC while unarmored!" },
    { level: 1, name: "Weapon Focus (Chosen Weapon)", replaces: "Spell Recall", summary: "Gain Weapon Focus & Exotic/Martial proficiency with one chosen signature weapon." },
    { level: 4, name: "Perfect Strike (Kensai)", replaces: "Spell Recall", summary: "Spend 1 Arcane Pool to maximize weapon damage dice or 2 points to increase crit multiplier by +1!" },
    { level: 7, name: "Iaijutsu", replaces: "Knowledge Pool", summary: "Add INT modifier to Initiative rolls and draw your weapon during surprise rounds!" }
  ],
  "rogue::knife master": [
    { level: 1, name: "Hidden Blade", replaces: "Trapfinding", summary: "Add half Rogue level to Sleight of Hand checks to conceal light blades." },
    { level: 1, name: "Sneak Stab (d8 Knives!)", replaces: "Sneak Attack", summary: "Roll d8s (d80 in D200!) instead of d6s for Sneak Attack damage with daggers, kukris, starknives, and punching daggers (d4s with other weapons)!" },
    { level: 3, name: "Blade Sense", replaces: "Trap Sense", summary: "+1 (+10 D200) dodge AC against light blades (+1 every 3 levels)." }
  ],
  "paladin::hospitaler": [
    { level: 4, name: "Channel Positive Energy (Dedicated Pool)", compendiumMatch: "Channel Energy", replaces: "Smite Evil (reduced)", summary: "Channel Positive Energy 3 + CHA mod times per day WITHOUT spending Lay on Hands uses!" },
    { level: 11, name: "Aura of Healing", replaces: "Aura of Justice", summary: "Emit a 30-ft aura granting allies Fast Healing or bonus healing reception." }
  ],
  "investigator::empiricist": [
    { level: 2, name: "Ceaseless Observation", replaces: "Poison Resistance", summary: "Use your INTELLIGENCE modifier instead of WIS or CHA for Disable Device, Perception, Sense Motive, Use Magic Device, and Diplomacy (gather info)!" },
    { level: 4, name: "Unfailing Logic", replaces: "Swift Alchemy", summary: "+2 (+20 D200) insight bonus on saves vs illusions and free disbelief attempts." }
  ],
  "brawler::mutagenic mauler": [
    { level: 1, name: "Mutagen", compendiumMatch: "Mutagen", replaces: "Martial Flexibility", summary: "Gain the Alchemist's Mutagen (+4 STR/DEX/CON, +2 Nat AC!) at Level 1!" },
    { level: 4, name: "Beast Eye & Mutagenic Scaling", replaces: "AC Bonus", summary: "Gain Darkvision and scaling Mutagenic damage bonuses (+1/+2/+3/+4) while under Mutagen." }
  ],
  "bloodrager::primalist": [
    { level: 4, name: "Primal Choices (Rage Power Swaps)", replaces: "Optional Bloodline Power Swaps", summary: "At L4, L8, L12, L16, and L20, you may trade any Bloodline Power for TWO Barbarian Rage Powers!" }
  ]
};

/**
 * Normalizes feature names for accurate matching between PF1e `classAssociations`
 * and d20PFSRD/AoN `replaces[]` lists.
 */
export function normalizeFeatureName(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/^class features (?:changed or )?replaced\s*\/\s*/i, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(?:1st|2nd|3rd|\d+th|\d+|i|ii|iii|iv|v)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Checks whether a base class feature name (e.g., "Bravery", "Armor Training 1", "Weapon Training")
 * is replaced by any entry in `replacedList` (e.g., ["Bravery", "Armor Training", "Weapon Training"]).
 */
export function isFeatureReplacedByArchetypes(featureName, archetypeObjs = []) {
  const fNorm = normalizeFeatureName(featureName);
  if (!fNorm || fNorm.length < 3) return false;

  for (const arch of (archetypeObjs || [])) {
    for (const rawRep of (arch?.replaces || [])) {
      // Do NOT strip features that are explicitly marked "(Altered)" or "Optional" — only replaced or direct matches
      const rawStr = String(rawRep || "");
      if (/\boptional\b/i.test(rawStr)) continue;
      // If specifically marked "(Altered)" on a core feature like Spellcasting or Class Skills, keep base feature!
      if (/\(altered\)/i.test(rawStr) && /\b(spell|class skill|weapon|armor prof|hit die|bab)\b/i.test(rawStr)) continue;

      const rNorm = normalizeFeatureName(rawStr);
      if (!rNorm || rNorm.length < 3) continue;

      if (fNorm === rNorm) return true;
      // Handle e.g. "Armor Training" matching "Armor Training 1" or "Armor Training (Heavy Armor)"
      if (fNorm.startsWith(`${rNorm} `) || rNorm.startsWith(`${fNorm} `)) return true;
      // Handle plural/singular ("Hexes" vs "Hex", "Domains" vs "Domain", "Talents" vs "Talent")
      if (fNorm.replace(/e?s$/, "") === rNorm.replace(/e?s$/, "")) return true;
    }
  }
  return false;
}

/**
 * Strips replaced base class features from a cloned PF1e `class` Item's `system.links.classAssociations`
 * BEFORE creating the class on an actor, so PF1e v12 never auto-grants Bravery/Armor Training/etc.
 * that the archetype replaces!
 */
export function stripReplacedClassAssociations(classObj, archetypeObjs = []) {
  if (!classObj || !Array.isArray(archetypeObjs) || archetypeObjs.length === 0) return { removed: [] };
  const links = classObj.system?.links;
  if (!links || !Array.isArray(links.classAssociations)) return { removed: [] };

  const removed = [];
  const kept = [];
  for (const assoc of links.classAssociations) {
    const nm = assoc?.name || "";
    if (nm && isFeatureReplacedByArchetypes(nm, archetypeObjs)) {
      removed.push({ name: nm, level: assoc.level || 1, uuid: assoc.uuid || "" });
    } else {
      kept.push(assoc);
    }
  }
  links.classAssociations = kept;
  return { removed };
}

/**
 * Post-creation cleanup: removes any embedded `classFeat` items on an actor that match
 * features replaced by the actor's archetypes (e.g. during Level-Up or if PF1e auto-created them).
 */
export async function removeReplacedActorFeatures(actor, archetypeObjs = [], baseClassName = "") {
  if (!actor || !Array.isArray(archetypeObjs) || archetypeObjs.length === 0) return [];
  const toDelete = [];
  const deletedNames = [];

  for (const it of (actor.items?.contents || [])) {
    if (it.type !== "feat") continue;
    if (it.flags?.[MODULE_ID]?.isArchetypeFeature || it.flags?.[MODULE_ID]?.isArchetypeMarker) continue;
    const subType = String(it.system?.subType || "").toLowerCase();
    if (subType !== "classfeat") continue;
    if (isFeatureReplacedByArchetypes(it.name, archetypeObjs)) {
      toDelete.push(it.id);
      deletedNames.push(it.name);
    }
  }

  if (toDelete.length > 0) {
    await actor.deleteEmbeddedDocuments("Item", toDelete);
  }
  return deletedNames;
}

/**
 * Ensures the persistent, GM-editable World Compendium (`world.pf1-d200-archetype-abilities`) exists
 * and seeds it with our curated archetype replacement class features so GMs can customize them!
 */
export async function ensureArchetypeAbilitiesCompendium({ openAfter = false, notify = false } = {}) {
  if (typeof CompendiumCollection === "undefined" || !game?.packs) return null;

  let pack = game.packs.get(ARCHETYPE_ABILITIES_COLLECTION);
  if (!pack && game.user?.isGM) {
    try {
      pack = await CompendiumCollection.createCompendium({
        name: ARCHETYPE_ABILITIES_COMPENDIUM_NAME,
        label: "PF1e D200 — Archetype Class Abilities",
        type: "Item",
        system: "pf1"
      });
    } catch (err) {
      console.warn(`[${MODULE_ID}] Could not create Archetype Abilities Compendium:`, err);
      return null;
    }
  }
  if (!pack) return null;

  if (game.user?.isGM) {
    try {
      const idx = await pack.getIndex();
      const existingNames = new Set(idx.map(e => String(e.name || "").toLowerCase()));
      const toCreate = [];

      for (const [key, feats] of Object.entries(CURATED_ARCHETYPE_FEATURES)) {
        const [clsRaw, archRaw] = key.split("::");
        const clsPretty = clsRaw.replace(/\b\w/g, c => c.toUpperCase());
        const archPretty = archRaw.replace(/\b\w/g, c => c.toUpperCase());
        for (const f of feats) {
          if (existingNames.has(f.name.toLowerCase())) continue;
          existingNames.add(f.name.toLowerCase());
          toCreate.push({
            name: f.name,
            type: "feat",
            img: "icons/svg/upgrade.svg",
            system: {
              subType: "classFeat",
              abilityType: f.abilityType || "ex",
              tags: [clsPretty, archPretty, `Level ${f.level}`],
              description: {
                value: `<p><strong>Archetype:</strong> ${archPretty} (${clsPretty}) · <strong>Unlocks at Level:</strong> ${f.level}${f.replaces ? ` · <strong>Replaces:</strong> ${f.replaces}` : ""}</p><p>${f.summary}</p>`
              }
            },
            flags: {
              [MODULE_ID]: {
                isArchetypeFeature: true,
                archetypeKey: key,
                baseClass: clsPretty,
                archetypeName: archPretty,
                unlockLevel: f.level,
                replaces: f.replaces || ""
              }
            }
          });
        }
      }

      if (toCreate.length > 0) {
        await Item.createDocuments(toCreate, { pack: ARCHETYPE_ABILITIES_COLLECTION });
        if (notify) ui.notifications.info(`📚 Seeded ${toCreate.length} Archetype Class Abilities into "${pack.metadata.label}"!`);
      }
    } catch (err) {
      console.warn(`[${MODULE_ID}] Could not seed Archetype Abilities Compendium:`, err);
    }
  }

  if (openAfter && pack?.render) pack.render(true);
  return pack;
}

/**
 * Resolves the exact archetype replacement class features unlocked up to `maxLevel` (or at a specific `exactLevel`)
 * for a given `(baseClass, archetypeObj)`.
 * Lookup priority:
 *   1. World Archetype Abilities Compendium (`world.pf1-d200-archetype-abilities`) — GM-editable real PF1e items!
 *   2. Native `pf1.class-abilities` & external installed compendiums (for matched canonical features like Mutagen, Studied Target, Evasion, etc.)
 *   3. `CURATED_ARCHETYPE_FEATURES` built-in progression table
 *   4. Structured parsed fallback derived from `archetypeObj.replaces` + `archetypeObj.summary`
 */
export async function resolveArchetypeFeaturesForLevel(baseClassName, archetypeObj, { maxLevel = 1, exactLevel = null, includeDocs = false } = {}) {
  if (!archetypeObj) return [];
  const clsNorm = String(baseClassName || archetypeObj.baseClass || "").toLowerCase().replace(/\([^)]*\)/g, "").trim();
  const archNorm = String(archetypeObj.name || "").toLowerCase().replace(/\([^)]*\)/g, "").trim();
  const lookupKey = `${clsNorm}::${archNorm}`;

  const results = [];
  const seenNames = new Set();

  const matchesLvl = (lv) => exactLevel !== null ? Number(lv) === Number(exactLevel) : Number(lv) <= Number(maxLevel);

  // 1. Check World Archetype Abilities Compendium first (so GM edits always win!)
  const worldPack = globalThis.game?.packs?.get(ARCHETYPE_ABILITIES_COLLECTION);
  if (worldPack) {
    try {
      const idx = await worldPack.getIndex({ fields: [`flags.${MODULE_ID}`] });
      for (const e of idx) {
        const fl = e.flags?.[MODULE_ID];
        if (!fl) continue;
        const kMatch = String(fl.archetypeKey || "").toLowerCase() === lookupKey
          || (String(fl.archetypeName || "").toLowerCase() === archNorm && String(fl.baseClass || "").toLowerCase().includes(clsNorm));
        if (!kMatch) continue;
        const lv = Number(fl.unlockLevel || 1);
        if (!matchesLvl(lv)) continue;
        seenNames.add(e.name.toLowerCase());
        let docObj = null;
        if (includeDocs) {
          const doc = await worldPack.getDocument(e._id);
          if (doc) {
            docObj = doc.toObject();
            delete docObj._id;
          }
        }
        results.push({
          level: lv,
          name: e.name,
          replaces: fl.replaces || "",
          summary: docObj?.system?.description?.value?.replace(/<[^>]+>/g, " ").trim() || `${archetypeObj.name} feature (World Compendium).`,
          source: "World Archetype Compendium",
          itemData: docObj
        });
      }
    } catch (e) {}
  }

  // 2. Curated Progression Table (cross-referenced with `pf1.class-abilities` compendium when `includeDocs: true`!)
  const curated = CURATED_ARCHETYPE_FEATURES[lookupKey] || [];
  const pf1AbilPack = includeDocs ? globalThis.game?.packs?.get("pf1.class-abilities") : null;
  let pf1AbilIdx = null;
  if (pf1AbilPack) {
    try { pf1AbilIdx = await pf1AbilPack.getIndex(); } catch (e) {}
  }

  for (const cf of curated) {
    if (!matchesLvl(cf.level)) continue;
    if (seenNames.has(cf.name.toLowerCase())) continue;
    seenNames.add(cf.name.toLowerCase());

    let itemData = null;
    if (includeDocs) {
      if (cf.compendiumMatch && pf1AbilIdx) {
        const hit = pf1AbilIdx.find(e => e.name.toLowerCase() === cf.compendiumMatch.toLowerCase());
        if (hit) {
          try {
            const doc = await pf1AbilPack.getDocument(hit._id);
            if (doc) {
              itemData = doc.toObject();
              delete itemData._id;
              itemData.flags = {
                ...(itemData.flags || {}),
                [MODULE_ID]: { ...(itemData.flags?.[MODULE_ID] || {}), isArchetypeFeature: true, archetypeName: archetypeObj.name, unlockLevel: cf.level, replaces: cf.replaces || "" }
              };
            }
          } catch (e) {}
        }
      }
      if (!itemData) {
        itemData = {
          name: cf.name,
          type: "feat",
          img: "icons/svg/upgrade.svg",
          system: {
            subType: "classFeat",
            abilityType: cf.abilityType || "ex",
            tags: [baseClassName || archetypeObj.baseClass, archetypeObj.name, `Level ${cf.level}`],
            description: {
              value: `<p><strong>Archetype Feature — ${archetypeObj.name} (${baseClassName || archetypeObj.baseClass})</strong> · <strong>Level ${cf.level}</strong>${cf.replaces ? ` · <strong>Replaces:</strong> ${cf.replaces}` : ""}</p><p>${cf.summary}</p>`
            }
          },
          flags: {
            [MODULE_ID]: { isArchetypeFeature: true, archetypeName: archetypeObj.name, baseClass: baseClassName || archetypeObj.baseClass, unlockLevel: cf.level, replaces: cf.replaces || "" }
          }
        };
      }
    }

    results.push({
      level: cf.level,
      name: cf.name,
      replaces: cf.replaces || "",
      summary: cf.summary,
      source: cf.compendiumMatch ? "PF1e Compendium" : "Curated Archetype Table",
      itemData
    });
  }

  // 3. Structured fallback for any of the 2,750+ d20PFSRD archetypes not yet hand-curated in `CURATED_ARCHETYPE_FEATURES`
  if (curated.length === 0 && results.length === 0) {
    // Parse level-tagged replacements like "Armor Training / 2" or "Bonus Feat / 5th" or default to L1
    const reps = Array.isArray(archetypeObj.replaces) ? archetypeObj.replaces : [];
    const mapped = [];
    if (reps.length > 0) {
      const seenSlots = new Set();
      for (const rep of reps.slice(0, 6)) {
        const lvlMatch = String(rep).match(/\b(\d+)(?:st|nd|rd|th)?\b/);
        const estLvl = lvlMatch ? Math.max(1, Math.min(20, parseInt(lvlMatch[1], 10))) : 1;
        const cleanRep = String(rep).replace(/\s*\/\s*\d+(?:st|nd|rd|th)?/gi, "").trim();
        const slotKey = `${estLvl}:${cleanRep.toLowerCase()}`;
        if (seenSlots.has(slotKey)) continue;
        seenSlots.add(slotKey);
        if (!matchesLvl(estLvl)) continue;
        const featName = `${archetypeObj.name}: ${cleanRep} Replacement`;
        const descHtml = `<p><strong>Archetype Replacement Feature (${archetypeObj.name} — ${baseClassName || archetypeObj.baseClass})</strong></p><p><strong>Replaces / Alters:</strong> ${cleanRep} (Level ${estLvl})</p><p>${archetypeObj.summary || "See d20PFSRD / GM Archetype Compendium for full text."}</p>`;
        mapped.push({
          level: estLvl,
          name: featName,
          replaces: cleanRep,
          summary: archetypeObj.summary || `Replaces ${cleanRep}.`,
          source: "Archetype Matrix",
          itemData: includeDocs ? {
            name: featName,
            type: "feat",
            img: "icons/svg/upgrade.svg",
            system: { subType: "classFeat", abilityType: "ex", description: { value: descHtml } },
            flags: { [MODULE_ID]: { isArchetypeFeature: true, archetypeName: archetypeObj.name, baseClass: baseClassName || archetypeObj.baseClass, unlockLevel: estLvl, replaces: cleanRep } }
          } : null
        });
      }
    }
    results.push(...mapped);
  }

  return results.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

/**
 * Centralized Data Vault for backing up, inspecting, and restoring all big module info piles
 * (Custom Archetypes, Custom FCBs, Custom Workshop Recipes, Workshop GM Rules, Creator Rules,
 * Merchant Shops, and Harvest/Combat Harvest Tuning).
 */
export const AerisDataVault = {
  MANAGED_SETTINGS: [
    "workshopGmConfig",
    "workshopCustomRecipes",
    "customArchetypes",
    "customFavoredClassBonuses",
    "characterCreatorConfig",
    "customProperties",
    "craftCompendiums",
    "forgeCompendiums",
    "merchantShopRegistry",
    "harvestGmConfig"
  ],

  exportAllToJson() {
    const bundle = {
      module: MODULE_ID,
      exportedAt: new Date().toISOString(),
      version: globalThis.game?.modules?.get(MODULE_ID)?.version || "3.0.0",
      settings: {}
    };
    for (const key of this.MANAGED_SETTINGS) {
      try {
        bundle.settings[key] = globalThis.game?.settings?.get(MODULE_ID, key);
      } catch (e) {}
    }
    return JSON.stringify(bundle, null, 2);
  },

  async importAllFromJson(rawJson, { merge = false } = {}) {
    if (!globalThis.game?.user?.isGM) throw new Error("Only the GM can restore the Data Vault.");
    const parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
    if (!parsed || typeof parsed.settings !== "object") throw new Error("Invalid PF1e D200 Master Vault JSON format.");
    const restoredKeys = [];
    for (const key of this.MANAGED_SETTINGS) {
      if (parsed.settings[key] !== undefined) {
        try {
          let nextVal = parsed.settings[key];
          if (merge && Array.isArray(nextVal)) {
            const existing = globalThis.game.settings.get(MODULE_ID, key) || [];
            if (Array.isArray(existing)) {
              const seenIds = new Set(existing.map(x => x?.id).filter(Boolean));
              nextVal = [...existing, ...nextVal.filter(x => !x?.id || !seenIds.has(x.id))];
            }
          }
          await globalThis.game.settings.set(MODULE_ID, key, nextVal);
          restoredKeys.push(key);
        } catch (e) {}
      }
    }
    return { restored: restoredKeys.length, restoredKeys };
  },

  getStorageStats() {
    const settings = {};
    let totalBytes = 0;
    for (const key of this.MANAGED_SETTINGS) {
      try {
        const val = globalThis.game?.settings?.get(MODULE_ID, key);
        const bytes = JSON.stringify(val ?? null).length;
        const count = Array.isArray(val) ? val.length : (val && typeof val === "object" ? Object.keys(val).length : null);
        settings[key] = { count, bytes };
        totalBytes += bytes;
      } catch (e) {
        settings[key] = { count: 0, bytes: 0 };
      }
    }
    return { settings, totalBytes };
  }
};
