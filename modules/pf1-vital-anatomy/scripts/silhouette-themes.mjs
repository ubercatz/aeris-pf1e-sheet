/**
 * @file modules/pf1-vital-anatomy/scripts/silhouette-themes.mjs
 * 4 Interactive SVG Body Region Visual Themes for PF1e Vital Anatomy & Paper Doll:
 * - `basic`: Clean tactical silhouette
 * - `anatomical`: Medical / Doctor's anatomical plate (cranium, ribcage, sternum, musculature & clinical grid)
 * - `cyberpunk`: Sci-Fi / Cyberpunk Holo-Biometric chassis (visor, core reactor, servo joints, neon HUD grid)
 * - `apothecary`: Apothecary / Medieval Vitruvian woodcut (vellum parchment, proportion circle, engraved inkwork)
 * All 4 themes dynamically color-code each individual body region (`head`, `torso`, `leftArm`, `rightArm`,
 * `leftLeg`, `rightLeg`, plus optional Wings / Extra Limbs / Extra Heads / Tail) and support custom GM image overrides.
 */

function escAttr(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function getThemePalette(themeId) {
  switch (themeId) {
    case "anatomical":
      return {
        healthy:     { fill: "rgba(38, 166, 154, 0.34)", stroke: "#4db6ac", detail: "#d9f2ef" },
        injured:     { fill: "rgba(245, 197, 66, 0.42)", stroke: "#f5c542", detail: "#fff5d1" },
        crippled:    { fill: "rgba(230, 126, 34, 0.52)", stroke: "#ff8c42", detail: "#ffe0c2" },
        debilitated: { fill: "rgba(192, 57, 43, 0.65)",  stroke: "#ff5252", detail: "#ffd0d0" }
      };
    case "cyberpunk":
      return {
        healthy:     { fill: "rgba(0, 245, 212, 0.24)",  stroke: "#00f5d4", detail: "#80ffea" },
        injured:     { fill: "rgba(254, 228, 64, 0.34)", stroke: "#fee440", detail: "#fff6a8" },
        crippled:    { fill: "rgba(255, 109, 0, 0.44)",  stroke: "#ff6d00", detail: "#ffc499" },
        debilitated: { fill: "rgba(255, 0, 84, 0.56)",   stroke: "#ff0054", detail: "#ff99bb" }
      };
    case "apothecary":
      return {
        healthy:     { fill: "rgba(74, 124, 89, 0.38)",  stroke: "#5c4a32", detail: "#2b2013" },
        injured:     { fill: "rgba(204, 142, 53, 0.48)", stroke: "#7a4e16", detail: "#3b2408" },
        crippled:    { fill: "rgba(181, 78, 34, 0.58)",  stroke: "#6e260c", detail: "#2e0d02" },
        debilitated: { fill: "rgba(138, 28, 28, 0.72)",  stroke: "#4a0808", detail: "#1f0202" }
      };
    case "basic":
    default:
      return {
        healthy:     { fill: "#2ecc71", stroke: "#183324", detail: "#e8fff0" },
        injured:     { fill: "#f1c40f", stroke: "#403200", detail: "#fff8d6" },
        crippled:    { fill: "#e67e22", stroke: "#472300", detail: "#ffe7cf" },
        debilitated: { fill: "#c0392b", stroke: "#380a06", detail: "#ffd5d0" }
      };
  }
}

function regionAttrs(rId, state, palette, selectedRegionId) {
  const reg = state.regionMap[rId];
  const st = reg?.state || "healthy";
  const pal = palette[st] || palette.healthy;
  const isSel = selectedRegionId === rId;
  const title = reg
    ? `${reg.label}: ${reg.hp}/${reg.effectiveMax} HP (Base ${reg.baseMax} · Floor ${reg.negFloor} · ${reg.statusLabel})`
    : rId;
  return {
    reg,
    pal,
    isSel,
    cls: `va-svg-part${isSel ? " is-selected" : ""}`,
    stroke: isSel ? "#ffffff" : pal.stroke,
    strokeW: isSel ? "2.4" : "1.4",
    title: escAttr(title)
  };
}

function renderOptionalLimbsSvg(state, palette, selectedRegionId, themeId) {
  const parts = [];
  const strokeDash = themeId === "cyberpunk" ? 'stroke-dasharray="3 1.5"' : "";

  if (state.regionMap.leftWing) {
    const a = regionAttrs("leftWing", state, palette, selectedRegionId);
    parts.push(`
      <g class="${a.cls}" data-region="leftWing">
        <path d="M33,44 Q6,26 4,58 Q14,67 33,66 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}" ${strokeDash}/>
        <path d="M31,49 L10,44 M31,55 L9,56 M31,61 L16,64" stroke="${a.pal.detail}" stroke-width="0.7" opacity="0.7" fill="none"/>
        <title>${a.title}</title>
      </g>`);
  }
  if (state.regionMap.rightWing) {
    const a = regionAttrs("rightWing", state, palette, selectedRegionId);
    parts.push(`
      <g class="${a.cls}" data-region="rightWing">
        <path d="M87,44 Q114,26 116,58 Q106,67 87,66 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}" ${strokeDash}/>
        <path d="M89,49 L110,44 M89,55 L111,56 M89,61 L104,64" stroke="${a.pal.detail}" stroke-width="0.7" opacity="0.7" fill="none"/>
        <title>${a.title}</title>
      </g>`);
  }
  if (state.regionMap.extraArm1) {
    const a = regionAttrs("extraArm1", state, palette, selectedRegionId);
    parts.push(`
      <g class="${a.cls}" data-region="extraArm1">
        <rect x="11" y="72" width="14" height="34" rx="5" transform="rotate(14 18 89)" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <title>${a.title}</title>
      </g>`);
  }
  if (state.regionMap.extraArm2) {
    const a = regionAttrs("extraArm2", state, palette, selectedRegionId);
    parts.push(`
      <g class="${a.cls}" data-region="extraArm2">
        <rect x="95" y="72" width="14" height="34" rx="5" transform="rotate(-14 102 89)" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <title>${a.title}</title>
      </g>`);
  }
  if (state.regionMap.tail) {
    const a = regionAttrs("tail", state, palette, selectedRegionId);
    parts.push(`
      <g class="${a.cls}" data-region="tail">
        <path d="M58,108 Q64,132 98,144 Q86,154 72,140 Q56,128 53,110 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <title>${a.title}</title>
      </g>`);
  }
  return parts.join("");
}

function renderBasicTheme(state, palette, selectedRegionId) {
  const partRect = (rId, x, y, w, h, rx) => {
    if (!state.regionMap[rId]) return "";
    const a = regionAttrs(rId, state, palette, selectedRegionId);
    return `<rect class="${a.cls}" data-region="${rId}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"><title>${a.title}</title></rect>`;
  };
  const head = state.regionMap.head ? (() => {
    const a = regionAttrs("head", state, palette, selectedRegionId);
    return `<circle class="${a.cls}" data-region="head" cx="60" cy="22" r="13" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"><title>${a.title}</title></circle>`;
  })() : "";

  return `
    <svg class="va-body-svg va-theme-basic" viewBox="0 0 120 176" aria-label="Body Region Silhouette">
      ${renderOptionalLimbsSvg(state, palette, selectedRegionId, "basic")}
      ${head}
      ${partRect("torso", 40, 40, 40, 62, 10)}
      ${partRect("leftArm", 19, 43, 17, 54, 7)}
      ${partRect("rightArm", 84, 43, 17, 54, 7)}
      ${partRect("leftLeg", 41, 106, 17, 60, 7)}
      ${partRect("rightLeg", 62, 106, 17, 60, 7)}
    </svg>
  `;
}

function renderAnatomicalTheme(state, palette, selectedRegionId) {
  const head = state.regionMap.head ? (() => {
    const a = regionAttrs("head", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="head">
        <path d="M60,8 C50,8 45,15 46,24 C47,30 51,34 54,36 L66,36 C69,34 73,30 74,24 C75,15 70,8 60,8 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <!-- Cranium & orbital anatomy -->
        <ellipse cx="55.5" cy="22" rx="2.8" ry="2.2" fill="none" stroke="${a.pal.detail}" stroke-width="0.9" opacity="0.85"/>
        <ellipse cx="64.5" cy="22" rx="2.8" ry="2.2" fill="none" stroke="${a.pal.detail}" stroke-width="0.9" opacity="0.85"/>
        <path d="M60,24 L58.8,28 L61.2,28 Z M55,31 Q60,33.5 65,31" fill="none" stroke="${a.pal.detail}" stroke-width="0.8" opacity="0.85"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const torso = state.regionMap.torso ? (() => {
    const a = regionAttrs("torso", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="torso">
        <path d="M54,37 L66,37 L79,43 C82,47 81,62 77,74 L75,92 L78,103 L42,103 L45,92 L43,74 C39,62 38,47 41,43 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <!-- Clavicle, sternum, ribcage & spine -->
        <path d="M44,44 Q60,41 76,44 M60,42 L60,72 M47,50 Q60,48 73,50 M46,56 Q60,54 74,56 M47,62 Q60,60 73,62 M49,68 Q60,66 71,68" fill="none" stroke="${a.pal.detail}" stroke-width="0.9" opacity="0.82"/>
        <!-- Heart & pelvic outline -->
        <path d="M61,51 C63,48 67,50 66,54 C65,57 61,59 61,59 C61,59 57,57 56,54 C55,50 59,48 61,51 Z" fill="${a.stroke}" opacity="0.55"/>
        <path d="M46,93 Q60,86 74,93 Q68,101 60,99 Q52,101 46,93 Z" fill="none" stroke="${a.pal.detail}" stroke-width="0.85" opacity="0.75"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const leftArm = state.regionMap.leftArm ? (() => {
    const a = regionAttrs("leftArm", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="leftArm">
        <path d="M40,44 C32,44 26,48 24,58 L20,76 C18,86 17,95 20,101 C23,103 27,100 28,93 L32,74 L37,57 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <path d="M34,49 L29,70 L23,95" fill="none" stroke="${a.pal.detail}" stroke-width="1" stroke-dasharray="2 1" opacity="0.8"/>
        <circle cx="29" cy="70" r="2" fill="${a.pal.detail}" opacity="0.7"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const rightArm = state.regionMap.rightArm ? (() => {
    const a = regionAttrs("rightArm", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="rightArm">
        <path d="M80,44 C88,44 94,48 96,58 L100,76 C102,86 103,95 100,101 C97,103 93,100 92,93 L88,74 L83,57 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <path d="M86,49 L91,70 L97,95" fill="none" stroke="${a.pal.detail}" stroke-width="1" stroke-dasharray="2 1" opacity="0.8"/>
        <circle cx="91" cy="70" r="2" fill="${a.pal.detail}" opacity="0.7"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const leftLeg = state.regionMap.leftLeg ? (() => {
    const a = regionAttrs("leftLeg", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="leftLeg">
        <path d="M43,104 L58,104 L56,134 L54,162 C54,167 43,168 42,163 L43,134 C40,122 40,111 43,104 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <path d="M51,108 L49,134 L48,162" fill="none" stroke="${a.pal.detail}" stroke-width="1.1" opacity="0.8"/>
        <ellipse cx="49" cy="134" rx="3.2" ry="2.2" fill="none" stroke="${a.pal.detail}" stroke-width="0.9" opacity="0.85"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const rightLeg = state.regionMap.rightLeg ? (() => {
    const a = regionAttrs("rightLeg", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="rightLeg">
        <path d="M62,104 L77,104 C80,111 80,122 77,134 L78,163 C77,168 66,167 66,162 L64,134 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <path d="M69,108 L71,134 L72,162" fill="none" stroke="${a.pal.detail}" stroke-width="1.1" opacity="0.8"/>
        <ellipse cx="71" cy="134" rx="3.2" ry="2.2" fill="none" stroke="${a.pal.detail}" stroke-width="0.9" opacity="0.85"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  return `
    <svg class="va-body-svg va-theme-anatomical" viewBox="0 0 120 176" aria-label="Anatomical Medical Plate">
      <defs>
        <pattern id="va-med-grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M 12 0 L 0 0 0 12" fill="none" stroke="rgba(128,203,196,0.14)" stroke-width="0.6"/>
        </pattern>
      </defs>
      <rect x="1" y="1" width="118" height="174" rx="6" fill="#0d171c" stroke="rgba(77,182,172,0.35)" stroke-width="1"/>
      <rect x="2" y="2" width="116" height="172" rx="5" fill="url(#va-med-grid)"/>
      <line x1="60" y1="6" x2="60" y2="170" stroke="rgba(128,203,196,0.18)" stroke-width="0.7" stroke-dasharray="2 3"/>
      ${renderOptionalLimbsSvg(state, palette, selectedRegionId, "anatomical")}
      ${head}${torso}${leftArm}${rightArm}${leftLeg}${rightLeg}
    </svg>
  `;
}

function renderCyberpunkTheme(state, palette, selectedRegionId) {
  const head = state.regionMap.head ? (() => {
    const a = regionAttrs("head", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="head">
        <polygon points="51,9 69,9 74,17 72,30 65,36 55,36 48,30 46,17" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <!-- Cyber visor & neural link -->
        <polygon points="49,19 71,19 69,24 51,24" fill="${a.stroke}" opacity="0.75"/>
        <line x1="60" y1="9" x2="60" y2="18" stroke="${a.pal.detail}" stroke-width="0.9"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const torso = state.regionMap.torso ? (() => {
    const a = regionAttrs("torso", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="torso">
        <polygon points="42,40 78,40 82,52 75,88 78,103 42,103 45,88 38,52" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <!-- Reactor core & armor plating lines -->
        <polygon points="60,48 68,56 60,64 52,56" fill="none" stroke="${a.pal.detail}" stroke-width="1.2"/>
        <circle cx="60" cy="56" r="2.6" fill="${a.stroke}"/>
        <path d="M44,48 L52,56 L47,74 M76,48 L68,56 L73,74 M50,86 L70,86" fill="none" stroke="${a.pal.detail}" stroke-width="0.8" opacity="0.8"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const leftArm = state.regionMap.leftArm ? (() => {
    const a = regionAttrs("leftArm", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="leftArm">
        <polygon points="36,43 24,47 17,74 17,100 26,100 30,74 36,56" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <circle cx="24" cy="72" r="2.8" fill="#090d16" stroke="${a.pal.detail}" stroke-width="1"/>
        <line x1="28" y1="50" x2="24" y2="69" stroke="${a.pal.detail}" stroke-width="0.8"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const rightArm = state.regionMap.rightArm ? (() => {
    const a = regionAttrs("rightArm", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="rightArm">
        <polygon points="84,43 96,47 103,74 103,100 94,100 90,74 84,56" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <circle cx="96" cy="72" r="2.8" fill="#090d16" stroke="${a.pal.detail}" stroke-width="1"/>
        <line x1="92" y1="50" x2="96" y2="69" stroke="${a.pal.detail}" stroke-width="0.8"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const leftLeg = state.regionMap.leftLeg ? (() => {
    const a = regionAttrs("leftLeg", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="leftLeg">
        <polygon points="43,106 58,106 56,136 54,166 41,166 43,136" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <polygon points="44,132 55,132 53,139 46,139" fill="#090d16" stroke="${a.pal.detail}" stroke-width="0.9"/>
        <line x1="50" y1="110" x2="50" y2="131" stroke="${a.pal.detail}" stroke-width="0.8"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const rightLeg = state.regionMap.rightLeg ? (() => {
    const a = regionAttrs("rightLeg", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="rightLeg">
        <polygon points="62,106 77,106 77,136 79,166 66,166 64,136" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <polygon points="65,132 76,132 74,139 67,139" fill="#090d16" stroke="${a.pal.detail}" stroke-width="0.9"/>
        <line x1="70" y1="110" x2="70" y2="131" stroke="${a.pal.detail}" stroke-width="0.8"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  return `
    <svg class="va-body-svg va-theme-cyberpunk" viewBox="0 0 120 176" aria-label="Cyberpunk Biometric HUD">
      <defs>
        <pattern id="va-cyber-scan" width="120" height="4" patternUnits="userSpaceOnUse">
          <line x1="0" y1="2" x2="120" y2="2" stroke="rgba(0,245,212,0.08)" stroke-width="1"/>
        </pattern>
      </defs>
      <rect x="1" y="1" width="118" height="174" rx="5" fill="#070a14" stroke="rgba(0,245,212,0.45)" stroke-width="1"/>
      <rect x="2" y="2" width="116" height="172" rx="4" fill="url(#va-cyber-scan)"/>
      <!-- Corner HUD brackets -->
      <path d="M7,14 L7,7 L15,7 M105,7 L113,7 L113,14 M7,162 L7,169 L15,169 M105,169 L113,169 L113,162" fill="none" stroke="#ff0054" stroke-width="1.2" opacity="0.75"/>
      <text x="10" y="165" font-size="5" fill="#00f5d4" opacity="0.75" font-family="monospace">BIO.SYS</text>
      <text x="86" y="165" font-size="5" fill="#ff0054" opacity="0.8" font-family="monospace">SYNC:OK</text>
      ${renderOptionalLimbsSvg(state, palette, selectedRegionId, "cyberpunk")}
      ${head}${torso}${leftArm}${rightArm}${leftLeg}${rightLeg}
    </svg>
  `;
}

function renderApothecaryTheme(state, palette, selectedRegionId) {
  const head = state.regionMap.head ? (() => {
    const a = regionAttrs("head", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="head">
        <ellipse cx="60" cy="23" rx="11.5" ry="13.5" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <path d="M52,20 Q60,17 68,20 M55,26 Q60,29 65,26" fill="none" stroke="${a.pal.detail}" stroke-width="0.75" opacity="0.7"/>
        <circle cx="60" cy="23" r="16" fill="none" stroke="rgba(92,74,50,0.35)" stroke-width="0.6" stroke-dasharray="1.5 2"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const torso = state.regionMap.torso ? (() => {
    const a = regionAttrs("torso", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="torso">
        <path d="M54,37 L66,37 C74,39 81,43 81,51 L77,77 L78,103 L42,103 L43,77 L39,51 C39,43 46,39 54,37 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <!-- Alchemical Vitruvian solar plexus & humoral hatching -->
        <circle cx="60" cy="64" r="9" fill="none" stroke="${a.pal.detail}" stroke-width="0.8" opacity="0.7"/>
        <path d="M60,55 L60,73 M51,64 L69,64 M47,48 L55,54 M73,48 L65,54 M48,84 L72,84" fill="none" stroke="${a.pal.detail}" stroke-width="0.7" opacity="0.65"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const leftArm = state.regionMap.leftArm ? (() => {
    const a = regionAttrs("leftArm", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="leftArm">
        <path d="M39,45 C30,45 21,50 15,64 L11,88 C11,93 17,95 20,90 L26,69 L36,56 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <path d="M22,60 L26,62 M18,72 L23,74 M15,82 L20,84" stroke="${a.pal.detail}" stroke-width="0.6" opacity="0.6"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const rightArm = state.regionMap.rightArm ? (() => {
    const a = regionAttrs("rightArm", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="rightArm">
        <path d="M81,45 C90,45 99,50 105,64 L109,88 C109,93 103,95 100,90 L94,69 L84,56 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <path d="M98,60 L94,62 M102,72 L97,74 M105,82 L100,84" stroke="${a.pal.detail}" stroke-width="0.6" opacity="0.6"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const leftLeg = state.regionMap.leftLeg ? (() => {
    const a = regionAttrs("leftLeg", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="leftLeg">
        <path d="M43,104 L57,104 L54,135 L50,164 C47,168 39,167 39,162 L41,134 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <path d="M44,120 L53,120 M43,134 L52,134 M42,148 L50,148" stroke="${a.pal.detail}" stroke-width="0.6" opacity="0.55"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  const rightLeg = state.regionMap.rightLeg ? (() => {
    const a = regionAttrs("rightLeg", state, palette, selectedRegionId);
    return `
      <g class="${a.cls}" data-region="rightLeg">
        <path d="M63,104 L77,104 L79,134 L81,162 C81,167 73,168 70,164 L66,135 Z" fill="${a.pal.fill}" stroke="${a.stroke}" stroke-width="${a.strokeW}"/>
        <path d="M67,120 L76,120 M68,134 L77,134 M70,148 L78,148" stroke="${a.pal.detail}" stroke-width="0.6" opacity="0.55"/>
        <title>${a.title}</title>
      </g>`;
  })() : "";

  return `
    <svg class="va-body-svg va-theme-apothecary" viewBox="0 0 120 176" aria-label="Apothecary Vitruvian Plate">
      <defs>
        <radialGradient id="va-vellum-grad" cx="50%" cy="45%" r="68%">
          <stop offset="0%" stop-color="#f2e4c4"/>
          <stop offset="75%" stop-color="#dfca9c"/>
          <stop offset="100%" stop-color="#c4a672"/>
        </radialGradient>
      </defs>
      <rect x="1" y="1" width="118" height="174" rx="5" fill="url(#va-vellum-grad)" stroke="#6e532b" stroke-width="1.5"/>
      <rect x="4" y="4" width="112" height="168" rx="3" fill="none" stroke="rgba(92,65,31,0.45)" stroke-width="0.7"/>
      <!-- Vitruvian proportion circle & compass lines -->
      <circle cx="60" cy="86" r="53" fill="none" stroke="rgba(92,65,31,0.35)" stroke-width="0.8"/>
      <rect x="11" y="28" width="98" height="118" fill="none" stroke="rgba(92,65,31,0.24)" stroke-width="0.6" stroke-dasharray="2 2"/>
      <line x1="60" y1="6" x2="60" y2="170" stroke="rgba(92,65,31,0.22)" stroke-width="0.6"/>
      <line x1="8" y1="86" x2="112" y2="86" stroke="rgba(92,65,31,0.22)" stroke-width="0.6"/>
      ${renderOptionalLimbsSvg(state, palette, selectedRegionId, "apothecary")}
      ${head}${torso}${leftArm}${rightArm}${leftLeg}${rightLeg}
    </svg>
  `;
}

/**
 * Renders the chosen Visual Body Theme SVG (or custom region image badge if configured by GM).
 */
export function renderBodySilhouetteByTheme(themeId, state, selectedRegionId, customRegionImages = {}) {
  const safeTheme = ["basic", "anatomical", "cyberpunk", "apothecary"].includes(themeId) ? themeId : "basic";
  const palette = getThemePalette(safeTheme);

  let svgHtml = "";
  if (safeTheme === "anatomical") svgHtml = renderAnatomicalTheme(state, palette, selectedRegionId);
  else if (safeTheme === "cyberpunk") svgHtml = renderCyberpunkTheme(state, palette, selectedRegionId);
  else if (safeTheme === "apothecary") svgHtml = renderApothecaryTheme(state, palette, selectedRegionId);
  else svgHtml = renderBasicTheme(state, palette, selectedRegionId);

  // If the selected region has a custom GM-configured image URL, render a sleek preview badge below/overlay
  const customImgUrl = selectedRegionId && customRegionImages?.[selectedRegionId]
    ? String(customRegionImages[selectedRegionId]).trim()
    : "";
  if (customImgUrl) {
    return `${svgHtml}<img class="va-custom-region-img" src="${escAttr(customImgUrl)}" alt="${escAttr(selectedRegionId)}" />`;
  }
  return svgHtml;
}
