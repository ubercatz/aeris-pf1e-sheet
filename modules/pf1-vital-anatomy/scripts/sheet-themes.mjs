/**
 * @file modules/pf1-vital-anatomy/scripts/sheet-themes.mjs
 * Unified Full-Sheet & Global Theme Skinning Engine for PF1e Vitals.
 *
 * Styles native PF1e v12 Actor Sheets, Item Sheets, Vitals panels, and (optionally)
 * D200 Suite windows to match the active Vitals theme:
 *   - `basic`: Native Pathfinder 1e (Dark Crimson/Gold & Core Rulebook Parchment Light)
 *   - `anatomical`: Clinical Medical Plate (Diagnostic Grid, Teal/Arterial Crimson)
 *   - `cyberpunk`: Sci-Fi Holo-Tech (Chamfered Corners, Neon Cyan/Magenta, Scanlines)
 *   - `gothic`: Old Stone Chapel (Ornate Cathedral Double Borders, Wrought Iron, Tarnished Gold)
 */

import { MODULE_ID, BODY_VISUAL_THEMES, normalizeThemeId, getAnatomyGmConfig } from "./anatomy-config.mjs";

export const SHEET_THEME_SCOPES = {
  panel_only: "Vitals Panel Only",
  full_sheet: "Full Character & NPC Sheets",
  global_all: "Full Sheets + Item Sheets & D200 Windows"
};

export const THEME_PALETTES = {
  basic: {
    dark: {
      bg: "#16141a",
      bgGrad: "linear-gradient(180deg, #1d181c 0%, #141217 100%)",
      surface: "rgba(28, 24, 30, 0.94)",
      surfaceAlt: "rgba(20, 17, 22, 0.9)",
      headerBg: "linear-gradient(180deg, #541418 0%, #370d10 100%)",
      headerText: "#f6e7c8",
      tabBg: "rgba(38, 28, 32, 0.92)",
      tabActiveBg: "linear-gradient(180deg, #6e1a20 0%, #4b1014 100%)",
      tabActiveText: "#fff3d6",
      border: "#6e5534",
      borderStrong: "#c89d47",
      text: "#efe7d6",
      textMuted: "#b6a892",
      accent: "#d4af37",
      accent2: "#b5353a",
      inputBg: "#121015",
      inputBorder: "#664f33",
      inputText: "#f4ecdc",
      btnBg: "linear-gradient(180deg, #3b2629 0%, #26171a 100%)",
      btnBorder: "#a8823c",
      btnText: "#f5e3ba",
      footerBg: "linear-gradient(180deg, #251a1d 0%, #171114 100%)",
      headingFont: "'Modesto Condensed', 'Palatino Linotype', Georgia, serif",
      bodyFont: "'Signika', 'Segoe UI', sans-serif",
      monoFont: "'Consolas', monospace",
      radius: "5px",
      frameShadow: "0 10px 28px rgba(0,0,0,0.72), inset 0 0 0 1px rgba(212,175,55,0.22)",
      isLight: false
    },
    light: {
      bg: "#f2ead9",
      bgGrad: "linear-gradient(180deg, #f6efe0 0%, #e9dec6 100%)",
      surface: "rgba(252, 248, 238, 0.92)",
      surfaceAlt: "rgba(235, 224, 200, 0.85)",
      headerBg: "linear-gradient(180deg, #6e1a1e 0%, #4d1114 100%)",
      headerText: "#fcf3de",
      tabBg: "#e3d6bc",
      tabActiveBg: "linear-gradient(180deg, #751c20 0%, #561317 100%)",
      tabActiveText: "#fff8e8",
      border: "#b39666",
      borderStrong: "#8a682e",
      text: "#241b13",
      textMuted: "#61503c",
      accent: "#7a1d20",
      accent2: "#996f24",
      inputBg: "#fffdf7",
      inputBorder: "#b59b6d",
      inputText: "#211912",
      btnBg: "linear-gradient(180deg, #efe4cc 0%, #dfd0b0 100%)",
      btnBorder: "#9c7c42",
      btnText: "#2d1f12",
      footerBg: "linear-gradient(180deg, #e5d8bd 0%, #d8c7a5 100%)",
      headingFont: "'Modesto Condensed', 'Palatino Linotype', Georgia, serif",
      bodyFont: "'Signika', 'Segoe UI', sans-serif",
      monoFont: "'Consolas', monospace",
      radius: "5px",
      frameShadow: "0 10px 26px rgba(45,30,12,0.34), inset 0 0 0 1px rgba(138,104,46,0.3)",
      isLight: true
    }
  },

  anatomical: {
    dark: {
      bg: "#0f151b",
      bgGrad: "linear-gradient(180deg, #131b23 0%, #0d1318 100%)",
      surface: "rgba(20, 29, 37, 0.94)",
      surfaceAlt: "rgba(15, 22, 29, 0.9)",
      headerBg: "linear-gradient(180deg, #1b2f3a 0%, #112028 100%)",
      headerText: "#e8f2f5",
      tabBg: "rgba(21, 32, 41, 0.92)",
      tabActiveBg: "linear-gradient(180deg, #1f5c5b 0%, #154040 100%)",
      tabActiveText: "#ecfffe",
      border: "#32515f",
      borderStrong: "#4eb8ad",
      text: "#e3eef2",
      textMuted: "#8ea8b5",
      accent: "#4eb8ad",
      accent2: "#e06262",
      inputBg: "#0c1218",
      inputBorder: "#345664",
      inputText: "#e8f4f8",
      btnBg: "linear-gradient(180deg, #1b2e39 0%, #13212a 100%)",
      btnBorder: "#448a89",
      btnText: "#dff5f3",
      footerBg: "linear-gradient(180deg, #14222c 0%, #0e1820 100%)",
      headingFont: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
      bodyFont: "'Segoe UI', system-ui, sans-serif",
      monoFont: "'Consolas', 'Courier New', monospace",
      radius: "3px",
      frameShadow: "0 10px 28px rgba(0,0,0,0.72), inset 0 0 0 1px rgba(78,184,173,0.22)",
      isLight: false
    },
    light: {
      bg: "#f4edd9",
      bgGrad: "linear-gradient(180deg, #f7f1e1 0%, #eae0c7 100%)",
      surface: "rgba(255, 252, 244, 0.92)",
      surfaceAlt: "rgba(239, 229, 206, 0.85)",
      headerBg: "linear-gradient(180deg, #27484f 0%, #1b3339 100%)",
      headerText: "#f2f8f7",
      tabBg: "#e6dec8",
      tabActiveBg: "linear-gradient(180deg, #246662 0%, #194b48 100%)",
      tabActiveText: "#f5fffe",
      border: "#a59676",
      borderStrong: "#256a66",
      text: "#241f18",
      textMuted: "#5e5344",
      accent: "#962424",
      accent2: "#1f6f68",
      inputBg: "#fffdf8",
      inputBorder: "#a89878",
      inputText: "#1f1b15",
      btnBg: "linear-gradient(180deg, #efe8d6 0%, #dfd5be 100%)",
      btnBorder: "#7a8579",
      btnText: "#1f2b2a",
      footerBg: "linear-gradient(180deg, #e7dec8 0%, #d9ceb3 100%)",
      headingFont: "Georgia, 'Segoe UI', serif",
      bodyFont: "'Segoe UI', Georgia, sans-serif",
      monoFont: "'Consolas', monospace",
      radius: "3px",
      frameShadow: "0 10px 24px rgba(48,38,20,0.28), inset 0 0 0 1px rgba(37,106,102,0.25)",
      isLight: true
    }
  },

  cyberpunk: {
    dark: {
      bg: "#070b14",
      bgGrad: "linear-gradient(180deg, #0b1121 0%, #050810 100%)",
      surface: "rgba(11, 18, 34, 0.94)",
      surfaceAlt: "rgba(7, 12, 24, 0.92)",
      headerBg: "linear-gradient(90deg, #0d1f36 0%, #1c1030 65%, #111c33 100%)",
      headerText: "#8cfbf0",
      tabBg: "rgba(11, 20, 38, 0.94)",
      tabActiveBg: "linear-gradient(180deg, rgba(0,245,212,0.26) 0%, rgba(16,44,68,0.95) 100%)",
      tabActiveText: "#00f5d4",
      border: "rgba(0, 210, 230, 0.38)",
      borderStrong: "#00f5d4",
      text: "#dff6ff",
      textMuted: "#7fa7c4",
      accent: "#00f5d4",
      accent2: "#ff2e88",
      inputBg: "#050a14",
      inputBorder: "rgba(0, 245, 212, 0.45)",
      inputText: "#e6fbff",
      btnBg: "linear-gradient(180deg, #10243d 0%, #091526 100%)",
      btnBorder: "#00d4c8",
      btnText: "#9ffcf0",
      footerBg: "linear-gradient(180deg, #0b1529 0%, #060b16 100%)",
      headingFont: "'Consolas', 'Segoe UI', 'Orbitron', monospace",
      bodyFont: "'Segoe UI', 'Consolas', sans-serif",
      monoFont: "'Consolas', 'Courier New', monospace",
      radius: "2px",
      frameShadow: "0 0 24px rgba(0,245,212,0.18), 0 12px 30px rgba(0,0,0,0.85), inset 0 0 0 1px rgba(0,245,212,0.35)",
      isLight: false
    },
    light: {
      bg: "#eaf4fa",
      bgGrad: "linear-gradient(180deg, #f2f9fd 0%, #dcecf6 100%)",
      surface: "rgba(250, 253, 255, 0.94)",
      surfaceAlt: "rgba(222, 238, 248, 0.88)",
      headerBg: "linear-gradient(90deg, #0e2e47 0%, #2a1845 70%, #10324c 100%)",
      headerText: "#8cfbf0",
      tabBg: "#d9ebf5",
      tabActiveBg: "linear-gradient(180deg, #007d99 0%, #005b73 100%)",
      tabActiveText: "#f2feff",
      border: "#79b2cc",
      borderStrong: "#0087a3",
      text: "#0e2233",
      textMuted: "#3f627a",
      accent: "#00839e",
      accent2: "#c9186b",
      inputBg: "#ffffff",
      inputBorder: "#65a9c4",
      inputText: "#0d1f2e",
      btnBg: "linear-gradient(180deg, #e1f1f9 0%, #cbe4f2 100%)",
      btnBorder: "#0085a1",
      btnText: "#0c2b3d",
      footerBg: "linear-gradient(180deg, #d6e8f4 0%, #c4dced 100%)",
      headingFont: "'Consolas', 'Segoe UI', monospace",
      bodyFont: "'Segoe UI', sans-serif",
      monoFont: "'Consolas', monospace",
      radius: "2px",
      frameShadow: "0 10px 26px rgba(10,55,82,0.22), inset 0 0 0 1px rgba(0,135,163,0.35)",
      isLight: true
    }
  },

  gothic: {
    dark: {
      bg: "#100c13",
      bgGrad: "radial-gradient(circle at 50% 10%, #1c1521 0%, #120d15 62%, #0a070c 100%)",
      surface: "rgba(24, 18, 27, 0.95)",
      surfaceAlt: "rgba(16, 12, 19, 0.92)",
      headerBg: "linear-gradient(180deg, #2e1520 0%, #190c14 100%)",
      headerText: "#e8d7b8",
      tabBg: "rgba(26, 19, 29, 0.94)",
      tabActiveBg: "linear-gradient(180deg, #5e1826 0%, #370d16 100%)",
      tabActiveText: "#f6e7c8",
      border: "#5c4a52",
      borderStrong: "#b59150",
      text: "#e8dfd2",
      textMuted: "#a4949c",
      accent: "#c49c52",
      accent2: "#a6293c",
      inputBg: "#0d0910",
      inputBorder: "#5b4852",
      inputText: "#ede4d6",
      btnBg: "linear-gradient(180deg, #2b1d26 0%, #1a1117 100%)",
      btnBorder: "#8c6e42",
      btnText: "#ead9bc",
      footerBg: "linear-gradient(180deg, #1b131e 0%, #100b13 100%)",
      headingFont: "'Palatino Linotype', 'Book Antiqua', Georgia, serif",
      bodyFont: "Georgia, 'Palatino Linotype', serif",
      monoFont: "'Consolas', monospace",
      radius: "2px",
      frameShadow: "0 14px 36px rgba(0,0,0,0.85), inset 0 0 0 2px #3c303a, inset 0 0 0 4px rgba(181,145,80,0.28)",
      isLight: false
    },
    light: {
      bg: "#e9e2d6",
      bgGrad: "radial-gradient(circle at 50% 10%, #f1ece2 0%, #e4dbcc 65%, #d6cab7 100%)",
      surface: "rgba(248, 244, 236, 0.93)",
      surfaceAlt: "rgba(227, 218, 204, 0.86)",
      headerBg: "linear-gradient(180deg, #3c1b24 0%, #241016 100%)",
      headerText: "#f3e7cf",
      tabBg: "#dcd2c2",
      tabActiveBg: "linear-gradient(180deg, #6b1d2b 0%, #45121b 100%)",
      tabActiveText: "#faf0dc",
      border: "#8d7c6d",
      borderStrong: "#634b3b",
      text: "#1e171a",
      textMuted: "#594a4f",
      accent: "#781a28",
      accent2: "#8a6830",
      inputBg: "#faf7f0",
      inputBorder: "#8c7a6b",
      inputText: "#1c1518",
      btnBg: "linear-gradient(180deg, #e7ded0 0%, #d5c9b6 100%)",
      btnBorder: "#7a6656",
      btnText: "#24191c",
      footerBg: "linear-gradient(180deg, #ddd3c3 0%, #cfc2ae 100%)",
      headingFont: "'Palatino Linotype', 'Book Antiqua', Georgia, serif",
      bodyFont: "Georgia, 'Palatino Linotype', serif",
      monoFont: "'Consolas', monospace",
      radius: "2px",
      frameShadow: "0 12px 30px rgba(32,20,24,0.34), inset 0 0 0 2px #7a685b, inset 0 0 0 4px rgba(120,26,40,0.18)",
      isLight: true
    }
  }
};

export function getActiveVisualTheme(gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  try {
    const clientPref = globalThis.game?.settings?.get(MODULE_ID, "paperDollTheme");
    if (clientPref && clientPref !== "world") {
      const norm = normalizeThemeId(clientPref);
      if (BODY_VISUAL_THEMES[norm]) return norm;
    }
  } catch (e) {}
  return normalizeThemeId(cfg?.visualTheme || "basic");
}

export function getActiveColorMode(activeTheme = null, gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  const theme = normalizeThemeId(activeTheme || getActiveVisualTheme(cfg));
  try {
    const clientPref = globalThis.game?.settings?.get(MODULE_ID, "paperDollColorMode");
    if (clientPref === "dark" || clientPref === "light") return clientPref;
  } catch (e) {}
  const worldMode = cfg?.defaultColorMode || "theme";
  if (worldMode === "dark" || worldMode === "light") return worldMode;
  return theme === "anatomical" ? "light" : "dark";
}

export function getActiveSheetThemeScope(gmCfg = null) {
  const cfg = gmCfg || getAnatomyGmConfig();
  try {
    const clientPref = globalThis.game?.settings?.get(MODULE_ID, "paperDollThemeScope");
    if (clientPref && clientPref !== "world" && SHEET_THEME_SCOPES[clientPref]) return clientPref;
  } catch (e) {}
  const worldScope = cfg?.sheetThemeScope;
  return (worldScope && SHEET_THEME_SCOPES[worldScope]) ? worldScope : "full_sheet";
}

export function resolveThemePalette(themeId, colorMode = "dark", customPalette = null) {
  const safeTheme = normalizeThemeId(themeId);
  const safeMode = colorMode === "light" ? "light" : "dark";
  const base = { ...(THEME_PALETTES[safeTheme]?.[safeMode] || THEME_PALETTES.basic.dark) };

  if (customPalette?.enabled) {
    if (customPalette.bg) {
      base.bg = customPalette.bg;
      base.bgGrad = customPalette.bg;
    }
    if (customPalette.card) {
      base.surface = customPalette.card;
      base.surfaceAlt = customPalette.card;
    }
    if (customPalette.border) {
      base.border = customPalette.border;
      base.borderStrong = customPalette.border;
      base.inputBorder = customPalette.border;
      base.btnBorder = customPalette.border;
    }
    if (customPalette.text) {
      base.text = customPalette.text;
      base.inputText = customPalette.text;
    }
    if (customPalette.accent) {
      base.accent = customPalette.accent;
    }
  }
  return base;
}

function _applyCssVarsToElement(el, pal) {
  if (!el?.style) return;
  el.style.setProperty("--va-st-bg", pal.bg);
  el.style.setProperty("--va-st-bg-grad", pal.bgGrad);
  el.style.setProperty("--va-st-surface", pal.surface);
  el.style.setProperty("--va-st-surface-alt", pal.surfaceAlt);
  el.style.setProperty("--va-st-header-bg", pal.headerBg);
  el.style.setProperty("--va-st-header-text", pal.headerText);
  el.style.setProperty("--va-st-tab-bg", pal.tabBg);
  el.style.setProperty("--va-st-tab-active-bg", pal.tabActiveBg);
  el.style.setProperty("--va-st-tab-active-text", pal.tabActiveText);
  el.style.setProperty("--va-st-border", pal.border);
  el.style.setProperty("--va-st-border-strong", pal.borderStrong);
  el.style.setProperty("--va-st-text", pal.text);
  el.style.setProperty("--va-st-text-muted", pal.textMuted);
  el.style.setProperty("--va-st-accent", pal.accent);
  el.style.setProperty("--va-st-accent-2", pal.accent2);
  el.style.setProperty("--va-st-input-bg", pal.inputBg);
  el.style.setProperty("--va-st-input-border", pal.inputBorder);
  el.style.setProperty("--va-st-input-text", pal.inputText);
  el.style.setProperty("--va-st-btn-bg", pal.btnBg);
  el.style.setProperty("--va-st-btn-border", pal.btnBorder);
  el.style.setProperty("--va-st-btn-text", pal.btnText);
  el.style.setProperty("--va-st-footer-bg", pal.footerBg);
  el.style.setProperty("--va-st-heading-font", pal.headingFont);
  el.style.setProperty("--va-st-body-font", pal.bodyFont);
  el.style.setProperty("--va-st-mono-font", pal.monoFont);
  el.style.setProperty("--va-st-radius", pal.radius);
  el.style.setProperty("--va-st-frame-shadow", pal.frameShadow);
}

const ALL_THEME_CLASSES = [
  "va-theme-basic",
  "va-theme-anatomical",
  "va-theme-cyberpunk",
  "va-theme-gothic",
  "va-mode-dark",
  "va-mode-light"
];

/**
 * Applies or clears the full-sheet Vitals theme classes & CSS variables on an Actor or Item sheet window.
 */
export function applyVitalsSheetTheme(sheetEl, { themeId = null, colorMode = null, scope = null, gmCfg = null, isItemSheet = false } = {}) {
  if (!(sheetEl instanceof HTMLElement)) return;
  const cfg = gmCfg || getAnatomyGmConfig();
  const activeScope = scope || getActiveSheetThemeScope(cfg);
  const activeTheme = normalizeThemeId(themeId || getActiveVisualTheme(cfg));
  const activeMode = colorMode || getActiveColorMode(activeTheme, cfg);

  const shouldSkin = isItemSheet
    ? activeScope === "global_all"
    : (activeScope === "full_sheet" || activeScope === "global_all");

  sheetEl.classList.remove("va-sheet-themed", ...ALL_THEME_CLASSES);
  if (!shouldSkin) {
    delete sheetEl.dataset.vaTheme;
    delete sheetEl.dataset.vaMode;
    return;
  }

  const pal = resolveThemePalette(activeTheme, activeMode, cfg?.customPalette);
  sheetEl.classList.add("va-sheet-themed", `va-theme-${activeTheme}`, `va-mode-${activeMode}`);
  sheetEl.dataset.vaTheme = activeTheme;
  sheetEl.dataset.vaMode = activeMode;
  _applyCssVarsToElement(sheetEl, pal);
}

/**
 * Synchronizes the global body theme (for D200 HUD, companion windows, and Item sheets when `global_all` is active)
 * AND refreshes all currently open Actor/Item sheet windows live!
 */
export function syncGlobalAndOpenSheetThemes(gmCfg = null) {
  if (typeof document === "undefined" || !document.body) return;
  const cfg = gmCfg || getAnatomyGmConfig();
  const scope = getActiveSheetThemeScope(cfg);
  const activeTheme = getActiveVisualTheme(cfg);
  const activeMode = getActiveColorMode(activeTheme, cfg);
  const pal = resolveThemePalette(activeTheme, activeMode, cfg?.customPalette);

  document.body.classList.remove("va-global-themed", ...ALL_THEME_CLASSES);
  if (scope === "global_all") {
    document.body.classList.add("va-global-themed", `va-theme-${activeTheme}`, `va-mode-${activeMode}`);
    _applyCssVarsToElement(document.body, pal);
  }

  // Refresh any open PF1e Actor or Item sheet windows in the DOM immediately
  document.querySelectorAll(".pf1.sheet.actor, .application.pf1.actor, .va-sheet-themed").forEach(el => {
    const isItem = el.classList.contains("item");
    applyVitalsSheetTheme(el, { themeId: activeTheme, colorMode: activeMode, scope, gmCfg: cfg, isItemSheet: isItem });
  });
}
