/**
 * @file modules/pf1-vital-anatomy/scripts/silhouette-themes.mjs
 * 4 Interactive Body Region Visual Themes + Custom Art Plate & Full Color/Lighting Engine for PF1e Vitals.
 * - `basic`: Clean compact vector tactical silhouette
 * - `anatomical`: High-detail vintage medical textbook plate (`assets/themes/anatomical.jpg`)
 * - `cyberpunk`: Cyberpunk holographic biometric glass scan (`assets/themes/cyberpunk.jpg`)
 * - `apothecary`: Modest Leonardo da Vinci Renaissance vellum codex (`assets/themes/apothecary.jpg`)
 * - Plus custom full-body 2:3 plate URL support (aligned to our downloadable 600x900 template!)
 */

import { MODULE_ID, normalizeThemeId } from "./anatomy-config.mjs";

export const ILLUSTRATED_THEME_PATHS = {
  basic:      `modules/${MODULE_ID}/assets/themes/basic.jpg`,
  anatomical: `modules/${MODULE_ID}/assets/themes/anatomical.jpg`,
  cyberpunk:  `modules/${MODULE_ID}/assets/themes/cyberpunk.jpg`,
  gothic:     `modules/${MODULE_ID}/assets/themes/gothic.jpg`
};

function escAttr(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function hexToRgba(hex, alpha) {
  const clean = String(hex || "").trim().replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(2)})`;
}

/**
 * Precision anatomical contour paths aligned to our symmetrical 2:3 illustrated plates (`viewBox="0 0 200 300"`).
 * Also exported for the downloadable 600x900 Custom Art Alignment Template!
 */
export const PLATE_REGION_PATHS = {
  head:      "M100,17 C87,17 82,27 83,39 C84,48 89,56 93,60 L93,67 L107,67 L107,60 C111,56 116,48 117,39 C118,27 113,17 100,17 Z",
  torso:     "M91,66 L109,66 L130,72 C133,82 130,104 125,122 L128,148 L100,166 L72,148 L75,122 C70,104 67,82 70,72 Z",
  rightArm:  "M69,71 C61,74 56,82 54,94 L46,122 L37,150 L29,165 C29,174 42,180 49,175 L54,154 L63,124 L71,94 Z",
  leftArm:   "M131,71 C139,74 144,82 146,94 L154,122 L163,150 L171,165 C171,174 158,180 151,175 L146,154 L137,124 L129,94 Z",
  rightLeg:  "M72,148 L99,165 L96,208 L93,242 L91,272 L95,286 C86,290 73,289 70,283 L78,269 L75,238 L76,208 C71,188 70,166 72,148 Z",
  leftLeg:   "M128,148 L101,165 L104,208 L107,242 L109,272 L105,286 C114,290 127,289 130,283 L122,269 L125,238 L124,208 C129,188 130,166 128,148 Z",
  rightWing: "M66,76 Q14,44 10,114 Q28,132 66,126 Z",
  leftWing:  "M134,76 Q186,44 190,114 Q172,132 134,126 Z",
  extraArm1: "M132,126 L168,160 L175,196 L160,200 L150,166 L128,144 Z",
  extraArm2: "M68,126 L32,160 L25,196 L40,200 L50,166 L72,144 Z",
  tail:      "M98,166 Q112,218 168,248 Q148,264 122,238 Q94,206 90,168 Z"
};

function getOverlayStyleForRegion(reg, themeId, isSelected, { customPalette = null, overlayOpacity = 1 } = {}) {
  const st = reg?.state || "healthy";
  const sev = Number(reg?.severity || 0);
  const isCyber = themeId === "cyberpunk";
  const isLightParchment = themeId === "anatomical";
  const useCustom = Boolean(customPalette?.enabled);
  const opMult = Math.max(0.2, Math.min(1.6, Number(overlayOpacity || 1)));

  if (st === "healthy") {
    const hHex = useCustom && customPalette.healthy ? customPalette.healthy : (isCyber ? "#00f5d4" : "#27ae60");
    return {
      fill: isSelected ? (hexToRgba(hHex, 0.24 * opMult) || "rgba(46, 204, 113, 0.22)") : "rgba(0,0,0,0)",
      stroke: isSelected ? hHex : "transparent",
      strokeW: isSelected ? "2.4" : "1.5",
      fracture: false
    };
  }
  if (st === "injured") {
    const iHex = useCustom && customPalette.injured ? customPalette.injured : (isCyber ? "#fee440" : "#f1c40f");
    const alpha = Math.min(0.75, (0.18 + sev * 0.30) * opMult);
    return {
      fill: hexToRgba(iHex, alpha) || `rgba(241, 196, 15, ${alpha.toFixed(2)})`,
      stroke: isSelected ? "#ffffff" : iHex,
      strokeW: isSelected ? "2.8" : "1.8",
      fracture: false
    };
  }
  if (st === "crippled") {
    const cHex = useCustom && customPalette.crippled ? customPalette.crippled : (isCyber ? "#ff5400" : (isLightParchment ? "#d34018" : "#e67e22"));
    const alpha = Math.min(0.82, 0.48 * opMult);
    return {
      fill: hexToRgba(cHex, alpha) || `rgba(230, 126, 34, ${alpha.toFixed(2)})`,
      stroke: isSelected ? "#ffffff" : cHex,
      strokeW: isSelected ? "3.0" : "2.2",
      fracture: false
    };
  }
  // debilitated
  const dHex = useCustom && customPalette.debilitated ? customPalette.debilitated : (isCyber ? "#ff0044" : "#8e1414");
  const alpha = Math.min(0.9, 0.65 * opMult);
  return {
    fill: hexToRgba(dHex, alpha) || `rgba(142, 20, 20, ${alpha.toFixed(2)})`,
    stroke: isSelected ? "#ffffff" : dHex,
    strokeW: isSelected ? "3.2" : "2.5",
    fracture: true
  };
}

function renderBasicTheme(state, selectedRegionId, customPalette = null) {
  const useCustom = Boolean(customPalette?.enabled);
  const palette = {
    healthy:     { fill: (useCustom && customPalette.healthy) || "#2ecc71", stroke: "#183324" },
    injured:     { fill: (useCustom && customPalette.injured) || "#f1c40f", stroke: "#403200" },
    crippled:    { fill: (useCustom && customPalette.crippled) || "#e67e22", stroke: "#472300" },
    debilitated: { fill: (useCustom && customPalette.debilitated) || "#c0392b", stroke: "#380a06" }
  };

  const makeProps = (rId) => {
    const reg = state.regionMap[rId];
    const pal = palette[reg?.state || "healthy"] || palette.healthy;
    const isSel = selectedRegionId === rId;
    const title = reg ? `${reg.label}: ${reg.hp}/${reg.effectiveMax} HP (Base ${reg.baseMax} · Floor ${reg.negFloor} · ${reg.statusLabel})` : rId;
    return {
      cls: `va-svg-part${isSel ? " is-selected" : ""}${reg?.needsTraumaSave ? " is-bleeding" : ""}`,
      fill: pal.fill,
      stroke: isSel ? "#ffffff" : pal.stroke,
      strokeW: isSel ? "2.4" : "1.3",
      title: escAttr(title)
    };
  };

  const rectPart = (rId, x, y, w, h, rx) => {
    if (!state.regionMap[rId]) return "";
    const p = makeProps(rId);
    return `<rect class="${p.cls}" data-region="${rId}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${p.fill}" stroke="${p.stroke}" stroke-width="${p.strokeW}"><title>${p.title}</title></rect>`;
  };

  const head = state.regionMap.head ? (() => {
    const p = makeProps("head");
    return `<circle class="${p.cls}" data-region="head" cx="60" cy="22" r="13" fill="${p.fill}" stroke="${p.stroke}" stroke-width="${p.strokeW}"><title>${p.title}</title></circle>`;
  })() : "";

  return `
    <svg class="va-body-svg va-theme-basic" viewBox="0 0 120 176" aria-label="Basic Body Silhouette">
      ${head}
      ${rectPart("torso", 40, 40, 40, 62, 10)}
      ${rectPart("rightArm", 19, 43, 17, 54, 7)}
      ${rectPart("leftArm", 84, 43, 17, 54, 7)}
      ${rectPart("rightLeg", 41, 106, 17, 60, 7)}
      ${rectPart("leftLeg", 62, 106, 17, 60, 7)}
    </svg>
  `;
}

function renderIllustratedPlateTheme(themeId, state, selectedRegionId, customRegionImages = {}, colorMode = "dark", opts = {}) {
  const customFullPlateUrl = String(opts.customFullPlateUrl || "").trim();
  const imgSrc = customFullPlateUrl || ILLUSTRATED_THEME_PATHS[themeId] || ILLUSTRATED_THEME_PATHS.anatomical;
  const isDark = colorMode === "dark";
  const lighting = opts.plateLighting?.enabled ? opts.plateLighting : null;
  const customPalette = opts.customPalette?.enabled ? opts.customPalette : null;
  const overlayOpacity = lighting ? (Number(lighting.overlayOpacity ?? 100) / 100) : 1;

  const regionLayers = [];
  for (const reg of state.regions) {
    const pathD = PLATE_REGION_PATHS[reg.id];
    if (!pathD) continue;
    const isSel = selectedRegionId === reg.id;
    const sty = getOverlayStyleForRegion(reg, themeId, isSel, { customPalette, overlayOpacity });
    const tip = escAttr(
      `${reg.label}: ${reg.hp}/${reg.effectiveMax} HP (Base ${reg.baseMax} · -Max ${reg.negFloor} · ${reg.statusLabel})${reg.needsTraumaSave ? ` · Trauma Save DC ${reg.traumaSaveDc}` : ""}`
    );
    const cls = `va-svg-part va-plate-hitbox${isSel ? " is-selected" : ""}${reg.needsTraumaSave ? " is-bleeding" : ""}${reg.state !== "healthy" ? ` is-${reg.state}` : ""}`;
    regionLayers.push(`
      <g class="${cls}" data-region="${reg.id}">
        <path d="${pathD}" fill="${sty.fill}" stroke="${sty.stroke}" stroke-width="${sty.strokeW}" stroke-linejoin="round" />
        ${sty.fracture ? `<path d="${pathD}" fill="none" stroke="#ff6b6b" stroke-width="1.4" stroke-dasharray="4 3" />` : ""}
        <title>${tip}</title>
      </g>
    `);
  }

  const customImgUrl = selectedRegionId && customRegionImages?.[selectedRegionId]
    ? String(customRegionImages[selectedRegionId]).trim()
    : "";

  let themeFrameStyle = themeId === "cyberpunk"
    ? (isDark
        ? "border:1.5px solid rgba(0,245,212,0.7); box-shadow:0 0 12px rgba(0,245,212,0.22), 0 4px 14px rgba(0,0,0,0.7); background:#060a14;"
        : "border:2px solid #008ca8; box-shadow:0 3px 12px rgba(0,110,140,0.22); background:#060a14;")
    : themeId === "gothic"
      ? (isDark
          ? "border:2px solid #7d623b; box-shadow:0 0 0 2px #2a202b, 0 6px 20px rgba(0,0,0,0.85); background:#110d14;"
          : "border:2px solid #5e4b3e; box-shadow:0 0 0 2px #cfc4b4, 0 4px 14px rgba(32,20,24,0.35); background:#1a141d;")
      : themeId === "basic"
        ? (isDark
            ? "border:1.5px solid #c89d47; box-shadow:0 0 0 1px #5c161b, 0 4px 16px rgba(0,0,0,0.72); background:#171215;"
            : "border:1.5px solid #8a682e; box-shadow:0 0 0 1px #6e1a1e, 0 4px 14px rgba(45,30,12,0.32); background:#1d1619;")
        : (isDark
            ? "border:1.5px solid #4eb8ad; box-shadow:0 4px 16px rgba(0,0,0,0.7); background:#131b23;"
            : "border:1.5px solid #bfa473; box-shadow:0 4px 14px rgba(0,0,0,0.45); background:#efe5cc;");

  if (lighting) {
    const glowStr = Math.max(0, Math.min(32, Number(lighting.glowStrength ?? 10)));
    const glowCol = lighting.glowColor || "#00f5d4";
    const glowRgba = hexToRgba(glowCol, 0.42) || glowCol;
    const borderCol = customPalette?.border || glowCol;
    themeFrameStyle = `border:1.5px solid ${borderCol}; box-shadow:0 0 ${glowStr}px ${glowRgba}, 0 4px 14px rgba(0,0,0,0.65); background:${customPalette?.bg || "#0e121a"};`;
  }

  let imgFilter = "";
  if (lighting) {
    const br = Math.max(40, Math.min(180, Number(lighting.brightness ?? 100))) / 100;
    const ct = Math.max(50, Math.min(180, Number(lighting.contrast ?? 100))) / 100;
    const sat = Math.max(0, Math.min(220, Number(lighting.saturate ?? 100))) / 100;
    const sep = Math.max(0, Math.min(100, Number(lighting.sepia ?? 0))) / 100;
    imgFilter = `filter:brightness(${br.toFixed(2)}) contrast(${ct.toFixed(2)}) saturate(${sat.toFixed(2)}) sepia(${sep.toFixed(2)});`;
  } else if (isDark && !customFullPlateUrl && themeId === "anatomical") {
    imgFilter = "filter:brightness(0.80) contrast(1.12) saturate(0.92);";
  } else if (!isDark && !customFullPlateUrl && (themeId === "basic" || themeId === "gothic")) {
    imgFilter = "filter:brightness(1.08) contrast(1.03);";
  }

  return `
    <div class="va-illustrated-plate va-theme-${themeId} va-mode-${colorMode}" data-theme="${themeId}" style="position:relative; width:196px; height:294px; aspect-ratio:2/3; border-radius:7px; overflow:hidden; user-select:none; margin:0 auto; ${themeFrameStyle}">
      <img class="va-plate-img" src="${escAttr(imgSrc)}" alt="${escAttr(themeId)} body plate" draggable="false" style="display:block; width:100%; height:100%; object-fit:cover; pointer-events:none; margin:0; padding:0; border:0; ${imgFilter}" />
      <svg class="va-plate-overlay-svg va-theme-${themeId}" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid meet" aria-label="${escAttr(themeId)} interactive regions" style="position:absolute; top:0; left:0; right:0; bottom:0; width:100%; height:100%; z-index:2; pointer-events:auto;">
        ${regionLayers.join("")}
      </svg>
      ${customImgUrl ? `<img class="va-custom-region-img" src="${escAttr(customImgUrl)}" alt="${escAttr(selectedRegionId)}" style="position:absolute; bottom:4px; right:4px; width:48px; height:48px; object-fit:cover; border-radius:4px; border:1px solid #f2cf84; z-index:3;" />` : ""}
    </div>
  `;
}

/**
 * Renders the chosen Visual Body Theme (all 4 built-in themes now use high-craft 2:3 full-body plates
 * with aligned interactive SVG overlays, plus custom 600x900 full-body plate URL support).
 */
export function renderBodySilhouetteByTheme(themeId, state, selectedRegionId, customRegionImages = {}, colorMode = "dark", opts = {}) {
  const safeTheme = normalizeThemeId(themeId);
  return renderIllustratedPlateTheme(safeTheme, state, selectedRegionId, customRegionImages, colorMode, opts);
}
