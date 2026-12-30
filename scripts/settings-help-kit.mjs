/**
 * @file scripts/settings-help-kit.mjs
 * Shared Self-Documenting Settings UI Kit for the entire PF1e D200 Suite.
 *
 * Provides:
 * - Bespoke monochrome SVG `?` help glyph (`getHelpQuestionIcon`)
 * - Hover summary tooltip + click-to-open plain-English Setting Guide popup (`openSettingGuideDialog`)
 * - Standardized plain-English builders for Toggles, Live-Readout Sliders, Exact Number Inputs, and Selectors
 * - One-call event binder (`bindSettingsHelpKit`) that wires live slider value labels & click `?` popups
 *
 * Exposed on `globalThis.D200Core.SettingsHelpKit` so D200 Core, D200 Skills, D200 Player Tools,
 * D200 GM Tools, and Vitals can all share identical, theme-matched self-documenting controls.
 */

const { DialogV2 } = foundry.applications.api;

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Bespoke monochrome inline SVG `?` glyph (no generic emoji, inherits `currentColor`).
 */
export function getHelpQuestionIcon(size = 13) {
  return `<svg class="d200-svg-icon d200-help-svg" viewBox="0 0 16 16" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.4"/><path d="M6.2 6.1a1.9 1.9 0 0 1 3.6.7c0 1.3-1.8 1.6-1.8 2.8"/><path d="M8 12h.01"/></svg>`;
}

/**
 * Renders the small clickable `?` button placed beside a setting label.
 * Hovering shows `doc.shortHint`; clicking opens the full plain-English guide popup.
 */
export function renderHelpButton(docKey, doc) {
  if (!doc) return "";
  const tip = doc.shortHint
    ? `${doc.shortHint} (Click ? for full explanation & example)`
    : "Click for full explanation & example";
  return `<button type="button" class="d200-help-btn" data-help-key="${escHtml(docKey)}" title="${escHtml(tip)}" aria-label="Explain ${escHtml(doc.label || docKey)}">${getHelpQuestionIcon(13)}</button>`;
}

/**
 * Renders a standardized checkbox toggle row with hover tooltip + clickable `?` guide button.
 */
export function renderSettingToggle({ id, docKey, doc, checked = false, strong = false, extraClass = "" }) {
  const label = doc?.label || docKey || id;
  const tip = doc?.shortHint || "";
  return `
    <div class="d200-set-toggle-row ${extraClass}">
      <label class="d200-set-toggle-label" title="${escHtml(tip)}">
        <input type="checkbox" id="${escHtml(id)}" ${checked ? "checked" : ""}>
        <span>${strong ? `<strong>${escHtml(label)}</strong>` : escHtml(label)}</span>
      </label>
      ${renderHelpButton(docKey, doc)}
    </div>
  `;
}

/**
 * Renders a standardized live-readout range slider with hover tooltip + clickable `?` guide button.
 * Supports custom value formatters (e.g. `1.5x`, `33%`, `Lv 3`, `-20`) and optional live sub-hint text.
 */
export function renderSettingSlider({
  id,
  docKey,
  doc,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = "",
  prefix = "",
  decimals = 0,
  formatDisplay = null,
  subText = ""
}) {
  const label = doc?.label || docKey || id;
  const tip = doc?.shortHint || "";
  const numVal = Number.isFinite(Number(value)) ? Number(value) : Number(min);
  const display = typeof formatDisplay === "function"
    ? formatDisplay(numVal)
    : `${prefix}${decimals > 0 ? numVal.toFixed(decimals) : Math.round(numVal)}${unit}`;

  return `
    <div class="d200-set-field d200-set-slider-field" data-slider-id="${escHtml(id)}" data-unit="${escHtml(unit)}" data-prefix="${escHtml(prefix)}" data-decimals="${decimals}">
      <div class="d200-set-head">
        <label class="d200-set-label" for="${escHtml(id)}" title="${escHtml(tip)}">${escHtml(label)}</label>
        <span class="d200-set-head-right">
          <output class="d200-slider-readout" data-for="${escHtml(id)}">${escHtml(display)}</output>
          ${renderHelpButton(docKey, doc)}
        </span>
      </div>
      <input type="range" class="d200-range-input" id="${escHtml(id)}" value="${numVal}" min="${min}" max="${max}" step="${step}">
      ${subText ? `<div class="d200-set-sub" data-sub-for="${escHtml(id)}">${subText}</div>` : ""}
    </div>
  `;
}

/**
 * Renders a standardized exact numeric input with hover tooltip + clickable `?` guide button.
 */
export function renderSettingNumber({
  id,
  docKey,
  doc,
  value,
  min = undefined,
  max = undefined,
  step = 1,
  subText = ""
}) {
  const label = doc?.label || docKey || id;
  const tip = doc?.shortHint || "";
  const minAttr = min !== undefined ? ` min="${min}"` : "";
  const maxAttr = max !== undefined ? ` max="${max}"` : "";
  const stepAttr = step !== undefined ? ` step="${step}"` : "";
  return `
    <div class="d200-set-field">
      <div class="d200-set-head">
        <label class="d200-set-label" for="${escHtml(id)}" title="${escHtml(tip)}">${escHtml(label)}</label>
        ${renderHelpButton(docKey, doc)}
      </div>
      <input type="number" id="${escHtml(id)}" value="${value}"${minAttr}${maxAttr}${stepAttr}>
      ${subText ? `<div class="d200-set-sub">${subText}</div>` : ""}
    </div>
  `;
}

/**
 * Renders a standardized select dropdown with hover tooltip + clickable `?` guide button.
 */
export function renderSettingSelect({ id, docKey, doc, value, options = [], subText = "" }) {
  const label = doc?.label || docKey || id;
  const tip = doc?.shortHint || "";
  const optsHtml = options.map(opt => `
    <option value="${escHtml(opt.value)}" ${String(opt.value) === String(value) ? "selected" : ""}>${escHtml(opt.label)}</option>
  `).join("");
  return `
    <div class="d200-set-field">
      <div class="d200-set-head">
        <label class="d200-set-label" for="${escHtml(id)}" title="${escHtml(tip)}">${escHtml(label)}</label>
        ${renderHelpButton(docKey, doc)}
      </div>
      <select id="${escHtml(id)}">${optsHtml}</select>
      ${subText ? `<div class="d200-set-sub">${subText}</div>` : ""}
    </div>
  `;
}

/**
 * Opens a compact, plain-English "Setting Guide" dialog explaining a single option.
 */
export function openSettingGuideDialog(doc, { moduleTitle = "D200 Settings Guide" } = {}) {
  if (!doc) return;
  const related = Array.isArray(doc.related) && doc.related.length > 0
    ? `<div class="d200-guide-meta"><strong>Related Options:</strong> ${doc.related.map(escHtml).join(" · ")}</div>`
    : "";
  const impact = doc.impact
    ? `<div class="d200-guide-box"><strong>Tuning Guide:</strong> ${escHtml(doc.impact)}</div>`
    : "";
  const example = doc.example
    ? `<div class="d200-guide-box d200-guide-example"><strong>Example:</strong> ${escHtml(doc.example)}</div>`
    : "";

  new DialogV2({
    window: { title: `${moduleTitle} — ${doc.label}`, resizable: true },
    position: { width: 470, height: "auto" },
    classes: ["aeris-workshop-app", "aeris-settings-dialog", "d200-guide-dialog"],
    content: `
      <div class="d200-guide-body">
        <div class="d200-guide-summary">${escHtml(doc.shortHint || "")}</div>
        ${doc.description ? `<p class="d200-guide-desc">${escHtml(doc.description)}</p>` : ""}
        ${example}
        ${impact}
        <div class="d200-guide-meta">
          <strong>Default:</strong> <code>${escHtml(doc.defaultLabel ?? "On")}</code>
          ${doc.category ? ` · <strong>Section:</strong> ${escHtml(doc.category)}` : ""}
        </div>
        ${related}
      </div>
    `,
    buttons: [{ action: "close", label: "Got It", default: true }]
  }).render({ force: true });
}

/**
 * Wires ALL `.d200-help-btn` click popups, `.d200-range-input` live value readouts,
 * and optional `.d200-settings-tab-btn` tab switching inside any dialog root element.
 *
 * `customFormatters`: optional map `{ [inputId]: (val) => ({ display, subHtml? }) }`
 */
export function bindSettingsHelpKit(rootEl, docsRegistry = {}, {
  moduleTitle = "D200 Settings Guide",
  customFormatters = {}
} = {}) {
  if (!rootEl) return;

  // 1. Click `?` buttons to open plain-English Setting Guide popup
  rootEl.querySelectorAll(".d200-help-btn").forEach(btn => {
    btn.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const key = btn.dataset.helpKey;
      const doc = docsRegistry?.[key];
      if (doc) openSettingGuideDialog(doc, { moduleTitle });
    });
  });

  // 2. Live slider readout updates
  rootEl.querySelectorAll(".d200-range-input").forEach(inp => {
    const field = inp.closest(".d200-set-slider-field");
    const outEl = rootEl.querySelector(`.d200-slider-readout[data-for="${CSS.escape(inp.id)}"]`);
    const subEl = rootEl.querySelector(`.d200-set-sub[data-sub-for="${CSS.escape(inp.id)}"]`);
    const unit = field?.dataset.unit || "";
    const prefix = field?.dataset.prefix || "";
    const decimals = parseInt(field?.dataset.decimals || "0", 10) || 0;

    const updateReadout = () => {
      const val = parseFloat(inp.value);
      const custom = customFormatters[inp.id];
      if (typeof custom === "function") {
        const res = custom(val);
        if (typeof res === "string") {
          if (outEl) outEl.textContent = res;
        } else if (res && typeof res === "object") {
          if (outEl && res.display !== undefined) outEl.textContent = res.display;
          if (subEl && res.subHtml !== undefined) subEl.innerHTML = res.subHtml;
        }
        return;
      }
      if (outEl) {
        outEl.textContent = `${prefix}${decimals > 0 ? val.toFixed(decimals) : Math.round(val)}${unit}`;
      }
    };

    inp.addEventListener("input", updateReadout);
    updateReadout();
  });

  // 3. Optional tabbed settings panes (keeps all form fields in the DOM so Save reads every tab cleanly!)
  const tabBtns = Array.from(rootEl.querySelectorAll(".d200-settings-tab-btn"));
  const tabPanes = Array.from(rootEl.querySelectorAll(".d200-settings-pane"));
  if (tabBtns.length > 0 && tabPanes.length > 0) {
    const activateTab = (tabId) => {
      tabBtns.forEach(b => b.classList.toggle("active", b.dataset.pane === tabId));
      tabPanes.forEach(p => {
        p.style.display = p.dataset.pane === tabId ? "" : "none";
      });
    };
    tabBtns.forEach(btn => {
      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        activateTab(btn.dataset.pane);
      });
    });
    const firstActive = tabBtns.find(b => b.classList.contains("active"))?.dataset.pane || tabBtns[0].dataset.pane;
    activateTab(firstActive);
  }
}

export const SettingsHelpKit = {
  getHelpQuestionIcon,
  renderHelpButton,
  renderSettingToggle,
  renderSettingSlider,
  renderSettingNumber,
  renderSettingSelect,
  openSettingGuideDialog,
  bindSettingsHelpKit
};
