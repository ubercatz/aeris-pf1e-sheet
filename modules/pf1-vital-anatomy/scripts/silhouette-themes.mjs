/**
 * @file modules/pf1-vital-anatomy/scripts/silhouette-themes.mjs
 * 4 Interactive Body Region Visual Themes for PF1e Vital Anatomy & Paper Doll:
 * - `basic`: Clean compact vector tactical silhouette
 * - `anatomical`: High-detail vintage medical textbook plate (`assets/themes/anatomical.jpg`) + anatomical region overlay
 * - `cyberpunk`: AAA Cyberpunk holographic biometric glass scan (`assets/themes/cyberpunk.jpg`) + neon trauma overlay
 * - `apothecary`: Leonardo da Vinci Renaissance vellum codex (`assets/themes/apothecary.jpg`) + sepia/crimson overlay
 *
 * All illustrated plates share a symmetrical 2:3 full-body anatomical pose so interactive SVG hitboxes and
 * dynamic trauma glow/fracture overlays hug each limb accurately and color-code live as HP drops!
 */

import { MODULE_ID } from "./anatomy-config.mjs";

export const ILLUSTRATED_THEME_PATHS = {
  anatomical: `modules/${MODULE_ID}/assets/themes/anatomical.jpg`,
  cyberpunk:  `modules/${MODULE_ID}/assets/themes/cyberpunk.jpg`,
  apothecary: `modules/${MODULE_ID}/assets/themes/apothecary.jpg`
};

function escAttr(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Precision anatomical contour paths aligned to our symmetrical 2:3 illustrated plates (`viewBox="0 0 200 300"`).
 * Follows standard anatomical facing-forward convention (viewer-left = character Right, viewer-right = character Left).
 */
const PLATE_REGION_PATHS = {
  head:     "M100,17 C87,17 82,27 83,39 C84,48 89,56 93,60 L93,67 L107,67 L107,60 C111,56 116,48 117,39 C118,27 113,17 100,17 Z",
  torso:    "M91,66 L109,66 L130,72 C133,82 130,104 125,122 L128,148 L100,166 L72,148 L75,122 C70,104 67,82 70,72 Z",
  rightArm: "M69,71 C61,74 56,82 54,94 L46,122 L37,150 L29,165 C29,174 42,180 49,175 L54,154 L63,124 L71,94 Z",
  leftArm:  "M131,71 C139,74 144,82 146,94 L154,122 L163,150 L171,165 C171,174 158,180 151,175 L146,154 L137,124 L129,94 Z",
  rightLeg: "M72,148 L99,165 L96,208 L93,242 L91,272 L95,286 C86,290 73,289 70,283 L78,269 L75,238 L76,208 C71,188 70,166 72,148 Z",
  leftLeg:  "M128,148 L101,165 L104,208 L107,242 L109,272 L105,286 C114,290 127,289 130,283 L122,269 L125,238 L124,208 C129,188 130,166 128,148 Z",
  // Optional non-standard regions flanking the figure when enabled on creature presets
  rightWing: "M66,76 Q14,44 10,114 Q28,132 66,126 Z",
  leftWing:  "M134,76 Q186,44 190,114 Q172,132 134,126 Z",
  extraArm1: "M132,126 L168,160 L175,196 L160,200 L150,166 L128,144 Z",
  extraArm2: "M68,126 L32,160 L25,196 L40,200 L50,166 L72,144 Z",
  tail:      "M98,166 Q112,218 168,248 Q148,264 122,238 Q94,206 90,168 Z"
};

function getOverlayStyleForRegion(reg, themeId, isSelected) {
  const st = reg?.state || "healthy";
  const sev = Number(reg?.severity || 0);
  const isCyber = themeId === "cyberpunk";
  const isLightParchment = themeId === "anatomical" || themeId === "apothecary";

  if (st === "healthy") {
    return {
      fill: isSelected
        ? (isCyber ? "rgba(0, 245, 212, 0.22)" : "rgba(46, 204, 113, 0.22)")
        : "rgba(46, 204, 113, 0.0)",
      stroke: isSelected
        ? (isCyber ? "#00f5d4" : "#27ae60")
        : "transparent",
      strokeW: isSelected ? "2.4" : "1.5",
      fracture: false
    };
  }
  if (st === "injured") {
    const alpha = Math.min(0.48, 0.16 + sev * 0.30);
    return {
      fill: isCyber ? `rgba(254, 228, 64, ${alpha.toFixed(2)})` : `rgba(241, 196, 15, ${alpha.toFixed(2)})`,
      stroke: isSelected ? "#ffffff" : (isCyber ? "#fee440" : "#d49b00"),
      strokeW: isSelected ? "2.8" : "1.8",
      fracture: false
    };
  }
  if (st === "crippled") {
    return {
      fill: isCyber ? "rgba(255, 84, 0, 0.46)" : (isLightParchment ? "rgba(211, 64, 24, 0.48)" : "rgba(230, 126, 34, 0.52)"),
      stroke: isSelected ? "#ffffff" : (isCyber ? "#ff5400" : "#e74c3c"),
      strokeW: isSelected ? "3.0" : "2.2",
      fracture: false
    };
  }
  // debilitated
  return {
    fill: isCyber ? "rgba(255, 0, 68, 0.62)" : "rgba(142, 20, 20, 0.68)",
    stroke: isSelected ? "#ffffff" : "#ff2e4c",
    strokeW: isSelected ? "3.2" : "2.5",
    fracture: true
  };
}

function renderBasicTheme(state, selectedRegionId) {
  const palette = {
    healthy:     { fill: "#2ecc71", stroke: "#183324" },
    injured:     { fill: "#f1c40f", stroke: "#403200" },
    crippled:    { fill: "#e67e22", stroke: "#472300" },
    debilitated: { fill: "#c0392b", stroke: "#380a06" }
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

function renderIllustratedPlateTheme(themeId, state, selectedRegionId, customRegionImages = {}, colorMode = "dark") {
  const imgSrc = ILLUSTRATED_THEME_PATHS[themeId] || ILLUSTRATED_THEME_PATHS.anatomical;
  const isDark = colorMode === "dark";

  const regionLayers = [];
  for (const reg of state.regions) {
    const pathD = PLATE_REGION_PATHS[reg.id];
    if (!pathD) continue;
    const isSel = selectedRegionId === reg.id;
    const sty = getOverlayStyleForRegion(reg, themeId, isSel);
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

  const themeFrameStyle = themeId === "cyberpunk"
    ? (isDark
        ? "border:1.5px solid rgba(0,245,212,0.7); box-shadow:0 0 12px rgba(0,245,212,0.22), 0 4px 14px rgba(0,0,0,0.7); background:#060a14;"
        : "border:2px solid #008ca8; box-shadow:0 3px 12px rgba(0,110,140,0.22); background:#060a14;")
    : themeId === "apothecary"
      ? (isDark
          ? "border:1.5px solid #9a743b; box-shadow:0 4px 16px rgba(0,0,0,0.7); background:#211911;"
          : "border:1.5px solid #8a6d3b; box-shadow:0 4px 14px rgba(0,0,0,0.45); background:#e5d2a7;")
      : (isDark
          ? "border:1.5px solid #a88d5b; box-shadow:0 4px 16px rgba(0,0,0,0.7); background:#181c22;"
          : "border:1.5px solid #bfa473; box-shadow:0 4px 14px rgba(0,0,0,0.45); background:#efe5cc;");

  const imgDarkFilter = (isDark && (themeId === "anatomical" || themeId === "apothecary"))
    ? "filter:brightness(0.80) contrast(1.12) saturate(0.92);"
    : "";

  return `
    <div class="va-illustrated-plate va-theme-${themeId} va-mode-${colorMode}" data-theme="${themeId}" style="position:relative; width:196px; height:294px; aspect-ratio:2/3; border-radius:7px; overflow:hidden; user-select:none; margin:0 auto; ${themeFrameStyle}">
      <img class="va-plate-img" src="${escAttr(imgSrc)}" alt="${escAttr(themeId)} anatomical plate" draggable="false" style="display:block; width:100%; height:100%; object-fit:cover; pointer-events:none; margin:0; padding:0; border:0; ${imgDarkFilter}" />
      <svg class="va-plate-overlay-svg va-theme-${themeId}" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid meet" aria-label="${escAttr(themeId)} interactive regions" style="position:absolute; top:0; left:0; right:0; bottom:0; width:100%; height:100%; z-index:2; pointer-events:auto;">
        ${regionLayers.join("")}
      </svg>
      ${customImgUrl ? `<img class="va-custom-region-img" src="${escAttr(customImgUrl)}" alt="${escAttr(selectedRegionId)}" style="position:absolute; bottom:4px; right:4px; width:48px; height:48px; object-fit:cover; border-radius:4px; border:1px solid #f2cf84; z-index:3;" />` : ""}
    </div>
  `;
}

/**
 * Renders the chosen Visual Body Theme (`basic` vector OR `anatomical` / `cyberpunk` / `apothecary` illustrated plate).
 */
export function renderBodySilhouetteByTheme(themeId, state, selectedRegionId, customRegionImages = {}, colorMode = "dark") {
  const safeTheme = ["basic", "anatomical", "cyberpunk", "apothecary"].includes(themeId) ? themeId : "basic";
  if (safeTheme === "basic") {
    return renderBasicTheme(state, selectedRegionId);
  }
  return renderIllustratedPlateTheme(safeTheme, state, selectedRegionId, customRegionImages, colorMode);
}
