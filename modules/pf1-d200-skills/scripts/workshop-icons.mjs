/**
 * @file modules/pf1-d200-skills/scripts/workshop-icons.mjs
 * Custom geometric monochrome SVG symbols for D200 Skills (Workshop, Harvest, Shops, Recipe Editor).
 * Replaces generic Unicode emojis with crisp, theme-tinted tabletop vector glyphs (`currentColor`).
 */

const SVG_ATTRS = 'class="d200-svg-icon" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

export const WORKSHOP_SVG_PATHS = {
  // Craft Bench: square rule & anvil cross
  bench: `<path d="M2.5 13.5V2.5h3v8h8v3h-11Z"/><path d="M5.5 5.5h1.5M5.5 8h1.5M8.5 10.5v1.5M11 10.5v1.5"/>`,
  // Anvil / Hammer: forging projects
  anvil: `<path d="M2 6h9.5l2.5-1.5v3L11.5 9H9l1.2 4H3.8L5 9H2.5L2 6Z"/><path d="M3 13h8"/>`,
  // Arcane Star: enchanting & magic weave
  arcane: `<path d="M8 1.5 9.7 6.3 14.5 8 9.7 9.7 8 14.5 6.3 9.7 1.5 8 6.3 6.3 8 1.5Z"/>`,
  // Alembic / Flask: alchemy & potions
  flask: `<path d="M6 2h4M6.8 2v3.6L3.2 12a1.5 1.5 0 0 0 1.3 2.2h7a1.5 1.5 0 0 0 1.3-2.2L9.2 5.6V2"/><path d="M4.8 10h6.4"/>`,
  // Quill / Scroll: calligraphy & scrolls
  scroll: `<path d="M4 2.5h7a1.5 1.5 0 0 1 1.5 1.5v9.5H5.5A1.5 1.5 0 0 1 4 12V2.5Z"/><path d="M4 12a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5"/><path d="M6.5 6h3.5M6.5 8.5h3.5"/>`,
  // Wand / Staff: woodcraft & focus crystal
  wand: `<path d="M2.5 13.5 10.2 5.8"/><path d="M11.8 2.2 12.6 4 14.4 4.8 12.6 5.6 11.8 7.4 11 5.6 9.2 4.8 11 4 11.8 2.2Z"/>`,
  // Wondrous Relic: faceted arcane orb in ring
  wondrous: `<circle cx="8" cy="8" r="3.4"/><path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1"/>`,
  // Repair Wrench / Tongs
  repair: `<path d="M10.8 2.4a3.2 3.2 0 0 0-3.9 4.3L2.8 10.8a1.4 1.4 0 0 0 2 2l4.1-4.1a3.2 3.2 0 0 0 4.3-3.9l-1.8 1.8-1.8-1.8 1.2-2.4Z"/>`,
  // Salvage Crucible / Recycle Diamond
  salvage: `<path d="M3 7.5 6 3h4l3 4.5-5 6.5-5-6.5Z"/><path d="M3 7.5h10M6 3l2 4.5L10 3"/>`,
  // Monster Harvest Cleaver / Fang
  harvest: `<path d="M12.8 2.5C9 3.2 5.6 6.2 4.5 10.2l2.3 1.3 6-9Z"/><path d="M4.5 10.2 2.5 13.5l1.6.9 2.7-2.9"/>`,
  // Merchant Shop Scales / Coin
  shop: `<path d="M8 2.5v11M4.5 13.5h7M3 5.5h10"/><path d="M3 5.5 1.8 9.2h2.4L3 5.5ZM13 5.5l-1.2 3.7h2.4L13 5.5Z"/>`,
  // Gold Coin
  coin: `<circle cx="8" cy="8" r="5.8"/><path d="M8 4.8v6.4M9.6 6.2c0-.7-.7-1.1-1.6-1.1s-1.6.4-1.6 1.1c0 1.4 3.2 1 3.2 2.5 0 .7-.7 1.2-1.6 1.2s-1.6-.4-1.6-1.2"/>`,
  // Lock / Gated Seal
  lock: `<rect x="3.5" y="7" width="9" height="6.8" rx="1.2"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"/>`,
  // Gear / GM Tuning
  gear: `<circle cx="8" cy="8" r="2.3"/><path d="M8 2v1.6M8 12.4V14M2 8h1.6M12.4 8H14M3.8 3.8l1.1 1.1M11.1 11.1l1.1 1.1M12.2 3.8l-1.1 1.1M4.9 11.1l-1.1 1.1"/>`,
  // Reference Book / Tome
  book: `<path d="M2.5 3.2A2.5 2.5 0 0 1 5 2.5h3v11H5a2.5 2.5 0 0 0-2.5.7V3.2Z"/><path d="M13.5 3.2A2.5 2.5 0 0 0 11 2.5H8v11h3a2.5 2.5 0 0 1 2.5.7V3.2Z"/>`,
  // Eureka / High-Power Boon Starburst
  boon: `<path d="M8 1.5v13M1.5 8h13M3.5 3.5l9 9M12.5 3.5l-9 9"/>`,
  // Flaw / Fracture
  flaw: `<path d="M8.8 1.8 4.2 8.2h3.4l-.8 6 5-6.6H8.2l.6-5.8Z"/>`,
  // Check / Pass
  check: `<path d="M3 8.5 6.4 12 13 4.5"/>`,
  // Warning Triangle
  warn: `<path d="M8 2.2 14 13H2L8 2.2Z"/><path d="M8 6.5v3M8 11.4h.01"/>`,
  // Dice / Roll
  dice: `<path d="M8 1.8 13.6 5v6L8 14.2 2.4 11V5L8 1.8Z"/><path d="M8 1.8v12.4M2.4 5l5.6 3.2L13.6 5"/>`,
  // Refresh
  refresh: `<path d="M13 6.5A5.2 5.2 0 1 0 12.2 11"/><path d="M13 2.8v3.7H9.3"/>`,
  // Search
  search: `<circle cx="7" cy="7" r="4.3"/><path d="M10.4 10.4 13.8 13.8"/>`,
  // Plus / Add
  plus: `<path d="M8 3v10M3 8h10"/>`,
  // Trash / Delete
  trash: `<path d="M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/>`,
  // Poison Vial
  poison: `<path d="M6 2h4M6.8 2v3l-3 5.8a2 2 0 0 0 1.8 3h4.8a2 2 0 0 0 1.8-3L9.2 5V2"/><path d="M6.2 10.2h3.6M8 8.4v3.6"/>`,
  // Hearth / Cooking Flame
  hearth: `<path d="M8 2c2.8 2.6 4.2 5 4.2 7.2a4.2 4.2 0 1 1-8.4 0C3.8 7 5.2 4.6 8 2Z"/><path d="M8 8.2c1 1 1.5 1.9 1.5 2.8a1.5 1.5 0 1 1-3 0c0-.9.5-1.8 1.5-2.8Z"/>`,
  // Time / Hourglass
  clock: `<circle cx="8" cy="8" r="5.8"/><path d="M8 4.8V8l2.4 1.6"/>`,
  // Folder / File Picker
  folder: `<path d="M2 4.2a1.2 1.2 0 0 1 1.2-1.2h3.4l1.4 1.5h4.8A1.2 1.2 0 0 1 14 5.7v6.6a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 12.3V4.2Z"/>`,
  // Close / Remove Cross
  close: `<path d="M4 4l8 8M12 4l-8 8"/>`
};

/**
 * Returns an inline custom SVG symbol string (`currentColor`, crisp at any theme/scale).
 */
export function getWorkshopIcon(name, { size = 14, title = "", cls = "" } = {}) {
  const inner = WORKSHOP_SVG_PATHS[name] || WORKSHOP_SVG_PATHS.anvil;
  const extraCls = cls ? ` ${cls}` : "";
  const titleAttr = title ? ` title="${String(title).replace(/"/g, "&quot;")}"` : "";
  return `<svg ${SVG_ATTRS.replace('width="14" height="14"', `width="${size}" height="${size}"`).replace('class="d200-svg-icon"', `class="d200-svg-icon${extraCls}"`)}${titleAttr}>${inner}</svg>`;
}
