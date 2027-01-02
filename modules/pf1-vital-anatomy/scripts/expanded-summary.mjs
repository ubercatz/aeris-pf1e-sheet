/**
 * @file modules/pf1-vital-anatomy/scripts/expanded-summary.mjs
 * Full-Screen Expanded Vital Summary Dashboard that cleanly takes over PF1e v12's Summary tab
 * when Expanded Mode is toggled on — combining Character Portrait, Summary Stats (AC, Saves,
 * BAB, CMB, CMD, Initiative, Speeds, XP, Classes, Quick Actions), Large Illustrated Anatomical Plate,
 * Detailed Body Region Telemetry, and Full Worn Gear Paper-Doll in one cohesive 3-column screen
 * fully styled to match the active Visual Theme (Basic, Anatomical, Cyberpunk, Apothecary)!
 */

import {
  MODULE_ID,
  D200_MODULE_ID,
  BODY_VISUAL_THEMES,
  normalizeThemeId,
  getAnatomyGmConfig
} from "./anatomy-config.mjs";
import {
  applyTargetedLimbDamage,
  applyTargetedLimbHealing,
  applyFastHealingOrRestToAnatomy,
  stabilizeLimb,
  rollLimbTraumaSave,
  setLimbHpDirect,
  setActorGeneralHpDirect,
  repairArmorSections
} from "./anatomy-engine.mjs";
import { renderBodySilhouetteByTheme, ILLUSTRATED_THEME_PATHS } from "./silhouette-themes.mjs";

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function fmtSigned(n) {
  const num = Number(n ?? 0);
  if (!Number.isFinite(num)) return "+0";
  return `${num >= 0 ? "+" : ""}${Math.round(num)}`;
}

function getThemeVars(themeId, colorMode = "dark") {
  const dark = colorMode === "dark";
  switch (normalizeThemeId(themeId)) {
    case "anatomical":
      if (dark) {
        return {
          bg: "linear-gradient(180deg, #151920 0%, #101319 100%)",
          cardBg: "rgba(26, 30, 38, 0.92)",
          cardBgAlt: "rgba(18, 22, 29, 0.88)",
          border: "#6d5b3e",
          borderStrong: "#c5a468",
          text: "#efe5d3",
          textMuted: "#a8987d",
          accent: "#e06c6c",
          accent2: "#4db6ac",
          headingFont: "Georgia, 'Palatino Linotype', 'Book Antiqua', serif",
          bodyFont: "'Segoe UI', Georgia, serif",
          monoFont: "'Consolas', monospace",
          chipBg: "rgba(22, 26, 34, 0.94)",
          tileBg: "rgba(28, 33, 43, 0.92)",
          tileEmptyBg: "rgba(18, 21, 28, 0.6)",
          shadow: "0 2px 10px rgba(0, 0, 0, 0.45)",
          plateFrame: "border:2px solid #9e7f4a; box-shadow: 0 4px 16px rgba(0,0,0,0.6); background:#181c22;",
          isLight: false
        };
      }
      return {
        bg: "linear-gradient(180deg, #f5ecd6 0%, #eadbbf 100%)",
        cardBg: "rgba(255, 250, 238, 0.86)",
        cardBgAlt: "rgba(240, 226, 196, 0.72)",
        border: "#b39664",
        borderStrong: "#8a6d3b",
        text: "#2c2013",
        textMuted: "#6c563b",
        accent: "#8f2424",
        accent2: "#1f6f68",
        headingFont: "Georgia, 'Palatino Linotype', 'Book Antiqua', serif",
        bodyFont: "'Segoe UI', Georgia, serif",
        monoFont: "'Consolas', monospace",
        chipBg: "rgba(255, 249, 235, 0.92)",
        tileBg: "rgba(246, 236, 212, 0.85)",
        tileEmptyBg: "rgba(232, 217, 184, 0.45)",
        shadow: "0 2px 8px rgba(74, 52, 20, 0.14)",
        plateFrame: "border:2px solid #9e7f4a; box-shadow: 0 4px 16px rgba(68,46,16,0.22); background:#efe5cc;",
        isLight: true
      };
    case "gothic":
      if (dark) {
        return {
          bg: "radial-gradient(circle at 50% 15%, #1d1522 0%, #120d15 68%, #0a070c 100%)",
          cardBg: "rgba(25, 19, 29, 0.94)",
          cardBgAlt: "rgba(16, 12, 19, 0.9)",
          border: "#5c4a52",
          borderStrong: "#b59150",
          text: "#e8dfd2",
          textMuted: "#a4949c",
          accent: "#c49c52",
          accent2: "#a6293c",
          headingFont: "'Palatino Linotype', 'Book Antiqua', Georgia, serif",
          bodyFont: "Georgia, serif",
          monoFont: "'Consolas', monospace",
          chipBg: "rgba(22, 16, 26, 0.94)",
          tileBg: "rgba(30, 22, 34, 0.92)",
          tileEmptyBg: "rgba(18, 13, 21, 0.65)",
          shadow: "0 4px 16px rgba(0, 0, 0, 0.7), inset 0 0 0 1px rgba(181,145,80,0.22)",
          plateFrame: "border:2px solid #7d623b; box-shadow: 0 0 0 2px #2a202b, 0 6px 20px rgba(0,0,0,0.85); background:#110d14;",
          isLight: false
        };
      }
      return {
        bg: "radial-gradient(circle at 50% 15%, #f0eae0 0%, #e4dbcc 68%, #d4c7b4 100%)",
        cardBg: "rgba(249, 245, 238, 0.9)",
        cardBgAlt: "rgba(227, 218, 204, 0.78)",
        border: "#7a685b",
        borderStrong: "#594338",
        text: "#1f181a",
        textMuted: "#594a4f",
        accent: "#781a28",
        accent2: "#8a6830",
        headingFont: "'Palatino Linotype', 'Book Antiqua', Georgia, serif",
        bodyFont: "Georgia, serif",
        monoFont: "'Consolas', monospace",
        chipBg: "rgba(250, 246, 239, 0.94)",
        tileBg: "rgba(238, 231, 218, 0.9)",
        tileEmptyBg: "rgba(214, 204, 188, 0.48)",
        shadow: "0 3px 12px rgba(32, 20, 24, 0.24), inset 0 0 0 1px rgba(120,26,40,0.14)",
        plateFrame: "border:2px solid #5e4b3e; box-shadow: 0 0 0 2px #cfc4b4, 0 4px 16px rgba(32,20,24,0.34); background:#1a141d;",
        isLight: true
      };
    case "cyberpunk":
      if (!dark) {
        return {
          bg: "linear-gradient(180deg, #eaf4f9 0%, #d4e6f0 100%)",
          cardBg: "rgba(250, 253, 255, 0.92)",
          cardBgAlt: "rgba(224, 239, 248, 0.82)",
          border: "#5ba9c2",
          borderStrong: "#007f9e",
          text: "#0c1d2e",
          textMuted: "#42647d",
          accent: "#c90047",
          accent2: "#007f9e",
          headingFont: "'Consolas', 'Segoe UI', monospace",
          bodyFont: "'Segoe UI', sans-serif",
          monoFont: "'Consolas', monospace",
          chipBg: "rgba(245, 251, 255, 0.95)",
          tileBg: "rgba(233, 245, 252, 0.92)",
          tileEmptyBg: "rgba(212, 230, 242, 0.5)",
          shadow: "0 2px 10px rgba(0, 90, 120, 0.14)",
          plateFrame: "border:2px solid #008ca8; box-shadow: 0 3px 14px rgba(0,110,140,0.22); background:#060a14;",
          isLight: true
        };
      }
      return {
        bg: "radial-gradient(circle at 50% 30%, #0d162c 0%, #070b16 65%, #04060d 100%)",
        cardBg: "rgba(10, 17, 34, 0.88)",
        cardBgAlt: "rgba(16, 28, 52, 0.78)",
        border: "rgba(0, 245, 212, 0.38)",
        borderStrong: "#00f5d4",
        text: "#e2f8ff",
        textMuted: "#7fa8c4",
        accent: "#ff0054",
        accent2: "#00f5d4",
        headingFont: "'Consolas', 'Segoe UI', monospace",
        bodyFont: "'Segoe UI', sans-serif",
        monoFont: "'Consolas', monospace",
        chipBg: "rgba(8, 16, 30, 0.92)",
        tileBg: "rgba(14, 26, 48, 0.9)",
        tileEmptyBg: "rgba(9, 16, 30, 0.55)",
        shadow: "0 0 12px rgba(0, 245, 212, 0.12), inset 0 0 0 1px rgba(0,245,212,0.08)",
        plateFrame: "border:1.5px solid rgba(0,245,212,0.8); box-shadow: 0 0 18px rgba(0,245,212,0.28), 0 4px 16px rgba(0,0,0,0.75); background:#060a14;",
        isLight: false
      };
    case "basic":
    default:
      if (!dark) {
        return {
          bg: "linear-gradient(180deg, #f6efe0 0%, #e7dbc1 100%)",
          cardBg: "rgba(252, 248, 238, 0.92)",
          cardBgAlt: "rgba(234, 222, 198, 0.85)",
          border: "#b39666",
          borderStrong: "#751c20",
          text: "#241b13",
          textMuted: "#61503c",
          accent: "#7a1d20",
          accent2: "#996f24",
          headingFont: "'Modesto Condensed', 'Palatino Linotype', Georgia, serif",
          bodyFont: "'Signika', 'Segoe UI', sans-serif",
          monoFont: "'Consolas', monospace",
          chipBg: "#fffdf7",
          tileBg: "#efe5cf",
          tileEmptyBg: "rgba(226, 214, 188, 0.55)",
          shadow: "0 2px 8px rgba(45, 30, 12, 0.14)",
          plateFrame: "border:1.5px solid #8a682e; box-shadow: 0 0 0 1px #6e1a1e, 0 4px 14px rgba(45,30,12,0.28); background:#1d1619;",
          isLight: true
        };
      }
      return {
        bg: "linear-gradient(180deg, #1d181c 0%, #131016 100%)",
        cardBg: "rgba(28, 23, 29, 0.94)",
        cardBgAlt: "rgba(20, 16, 22, 0.88)",
        border: "#6e5534",
        borderStrong: "#c89d47",
        text: "#efe7d6",
        textMuted: "#b6a892",
        accent: "#d4af37",
        accent2: "#b5353a",
        headingFont: "'Modesto Condensed', 'Palatino Linotype', Georgia, serif",
        bodyFont: "'Signika', 'Segoe UI', sans-serif",
        monoFont: "'Consolas', monospace",
        chipBg: "rgba(24, 19, 25, 0.94)",
        tileBg: "rgba(33, 26, 32, 0.92)",
        tileEmptyBg: "rgba(20, 16, 22, 0.58)",
        shadow: "0 2px 12px rgba(0, 0, 0, 0.55)",
        plateFrame: "border:1.5px solid #c89d47; box-shadow: 0 0 0 1px #5c161b, 0 4px 16px rgba(0,0,0,0.72); background:#171215;",
        isLight: false
      };
  }
}

function getRegionStatusColor(reg, isLight, customPalette = null) {
  const useCustom = Boolean(customPalette?.enabled);
  if (!reg) return isLight ? "#6b5a42" : "#64748b";
  if (reg.state === "debilitated") return (useCustom && customPalette.debilitated) || (isLight ? "#8f1414" : "#ff3b5c");
  if (reg.state === "crippled") return (useCustom && customPalette.crippled) || (isLight ? "#c0391c" : "#ff6b35");
  if (reg.state === "injured") return (useCustom && customPalette.injured) || (isLight ? "#a66c00" : "#f5c542");
  return (useCustom && customPalette.healthy) || (isLight ? "#226b40" : "#2ecc71");
}

function extractActorSummaryStats(actor) {
  const sys = actor?.system || {};
  const attr = sys.attributes || {};
  const det = sys.details || {};
  const ac = attr.ac || {};
  const saves = attr.savingThrows || {};
  const spd = attr.speed || {};
  const items = Array.isArray(actor?.items?.contents) ? actor.items.contents : (Array.isArray(actor?.items) ? actor.items : []);

  const classes = items.filter(i => i.type === "class").map(c => ({
    id: c.id,
    name: c.name,
    level: Number(c.system?.level ?? 1),
    subType: c.system?.subType || "base",
    img: c.img || "icons/svg/book.svg"
  }));
  const raceItem = items.find(i => i.type === "race");
  const totalLevel = Number(det.level?.value ?? classes.reduce((acc, c) => acc + c.level, 0));

  const alignmentMap = {
    lg: "Lawful Good", ng: "Neutral Good", cg: "Chaotic Good",
    ln: "Lawful Neutral", tn: "True Neutral", n: "Neutral", cn: "Chaotic Neutral",
    le: "Lawful Evil", ne: "Neutral Evil", ce: "Chaotic Evil"
  };
  const alignRaw = String(det.alignment || "").toLowerCase();
  const alignment = alignmentMap[alignRaw] || (det.alignment ? String(det.alignment).toUpperCase() : "—");

  const speeds = [];
  for (const [k, lbl] of [["land", "Land"], ["climb", "Climb"], ["swim", "Swim"], ["burrow", "Burrow"], ["fly", "Fly"]]) {
    const val = Number(spd[k]?.total ?? spd[k]?.base ?? 0);
    if (k === "land" || val > 0) speeds.push({ key: k, label: lbl, value: val });
  }

  const quickActions = items
    .filter(i =>
      (i.type === "weapon" && i.system?.equipped === true) ||
      (i.type === "attack") ||
      (i.type === "spell" && i.system?.preparation?.preparedAmount > 0)
    )
    .slice(0, 8);

  return {
    name: actor?.name || "Character",
    img: actor?.img || "icons/svg/mystery-man.svg",
    totalLevel,
    raceName: raceItem?.name || det.race || "",
    alignment,
    gender: det.gender || "",
    deity: det.deity || "",
    xpValue: Number(det.xp?.value ?? 0),
    xpMax: Number(det.xp?.max ?? 0),
    hpTemp: Number(attr.hp?.temp ?? 0),
    hpNonlethal: Number(attr.hp?.nonlethal ?? 0),
    acNormal: Number(ac.normal?.total ?? ac.normal?.value ?? 10),
    acTouch: Number(ac.touch?.total ?? ac.touch?.value ?? 10),
    acFlatFooted: Number(ac.flatFooted?.total ?? ac.flatFooted?.value ?? 10),
    cmd: Number(attr.cmd?.total ?? 10),
    ffCmd: Number(attr.cmd?.flatFootedTotal ?? attr.cmd?.total ?? 10),
    sr: Number(attr.sr?.total ?? 0),
    fort: Number(saves.fort?.total ?? 0),
    ref: Number(saves.ref?.total ?? 0),
    will: Number(saves.will?.total ?? 0),
    bab: Number(attr.bab?.total ?? 0),
    cmb: Number(attr.cmb?.total ?? 0),
    init: Number(attr.init?.total ?? 0),
    speeds,
    classes,
    quickActions
  };
}

function buildExpandedSlotTile(slotKey, slotLabel, item, canEdit, tv) {
  if (!item) {
    return `
      <div class="va-exp-slot is-empty" data-slot="${slotKey}" title="${escHtml(slotLabel)} — Drag an item here to equip"
           style="background:${tv.tileEmptyBg}; border:1px dashed ${tv.border}; color:${tv.textMuted};">
        <span style="font-size:0.74em; font-weight:600; opacity:0.8;">${escHtml(slotLabel)}</span>
      </div>
    `;
  }
  const vp = item.flags?.[D200_MODULE_ID]?.varianceProfile;
  const hpMax = Number(item.system?.hp?.max ?? item.system?.hp?.base ?? 0);
  const hpVal = Number(item.system?.hp?.value ?? hpMax);
  const durPct = hpMax > 0 ? Math.max(0, Math.min(100, Math.round((hpVal / hpMax) * 100))) : null;
  const durColor = durPct === null ? "" : durPct <= 25 ? "#e74c3c" : durPct <= 60 ? "#f39c12" : "#2ecc71";

  return `
    <div class="va-exp-slot is-filled" data-slot="${slotKey}" data-item-id="${item.id}"
         title="${escHtml(item.name)} — Click to Use/Attack · Right-click to Open Sheet"
         style="background:${tv.tileBg}; border:1px solid ${tv.border}; color:${tv.text};">
      <img src="${escHtml(item.img || "icons/svg/item-bag.svg")}" width="24" height="24" style="border-radius:3px; border:1px solid ${tv.border}; flex:0 0 24px; object-fit:cover;" />
      <div style="min-width:0; flex:1; display:flex; flex-direction:column; gap:1px;">
        <div style="font-size:0.66em; text-transform:uppercase; letter-spacing:0.04em; color:${tv.textMuted}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
          ${escHtml(slotLabel)}${vp ? ` · <b style="color:${tv.accent};">${vp.overallPct}%</b>` : ""}
        </div>
        <div style="font-size:0.78em; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(item.name)}</div>
        ${durPct !== null ? `<div style="height:2.5px; border-radius:2px; background:rgba(0,0,0,0.28); overflow:hidden;"><div style="width:${durPct}%; height:100%; background:${durColor};"></div></div>` : ""}
      </div>
      ${canEdit ? `<button type="button" class="va-exp-unequip-btn" data-item-id="${item.id}" title="Unequip" style="background:none; border:none; color:${tv.textMuted}; cursor:pointer; font-size:13px; padding:0 2px; line-height:1;">×</button>` : ""}
    </div>
  `;
}

/**
 * Builds the complete themed HTML for the Full-Screen Expanded Vital Summary dashboard.
 */
function buildExpandedSummaryHtml(actor, state, equipData, { activeTheme, colorMode = "dark", selectedRegionId, gmCfg }) {
  const baseTv = getThemeVars(activeTheme, colorMode);
  const customPalette = gmCfg?.customPalette?.enabled ? gmCfg.customPalette : null;
  const tv = customPalette ? {
    ...baseTv,
    bg: customPalette.bg || baseTv.bg,
    cardBg: customPalette.cardBg || baseTv.cardBg,
    cardBgAlt: customPalette.bg || baseTv.cardBgAlt,
    border: customPalette.border || baseTv.border,
    borderStrong: customPalette.accent || baseTv.borderStrong,
    text: customPalette.text || baseTv.text,
    accent: customPalette.accent || baseTv.accent,
    chipBg: customPalette.cardBg || baseTv.chipBg,
    tileBg: customPalette.cardBg || baseTv.tileBg
  } : baseTv;

  const themeMeta = BODY_VISUAL_THEMES[activeTheme] || BODY_VISUAL_THEMES.basic;
  const canEdit = Boolean(actor.isOwner || game.user?.isGM);
  const isGM = Boolean(game.user?.isGM);
  const stats = extractActorSummaryStats(actor);
  const selectedReg = (selectedRegionId && state.regionMap[selectedRegionId]) || state.regions[0] || null;
  const customFullPlateUrl = String(actor.flags?.[MODULE_ID]?.customFullPlateUrl || gmCfg?.customFullPlateUrl || "").trim();

  const genPct = Math.max(0, Math.min(100, Math.round((state.genHp.value / Math.max(1, state.genHp.max)) * 100)));
  const genColor = state.genHp.value <= 0 ? ((customPalette && customPalette.debilitated) || (tv.isLight ? "#a61c1c" : "#ff4757"))
    : genPct <= 35 ? ((customPalette && customPalette.crippled) || (tv.isLight ? "#b84a14" : "#e67e22"))
    : genPct <= 70 ? ((customPalette && customPalette.injured) || (tv.isLight ? "#a67000" : "#f1c40f"))
    : ((customPalette && customPalette.healthy) || (tv.isLight ? "#226b40" : "#2ecc71"));

  const xpPct = stats.xpMax > 0 ? Math.max(0, Math.min(100, Math.round((stats.xpValue / stats.xpMax) * 100))) : 0;
  const ts = state.traumaSave || { conMod: 0, deathSaveBonus: 0, traumaSaveBonus: 0, totalBonus: 0, baseDc: 100, failDamageFormula: "1d20" };
  const tsSign = ts.totalBonus >= 0 ? "+" : "";
  const bleedingRegions = state.regions.filter(r => r.needsTraumaSave);

  const slot = (k, lbl) => buildExpandedSlotTile(k, lbl, equipData.slots[k], canEdit, tv);

  // Render hero-sized illustrated/custom plate (`216×324px`) for all 4 themes
  const heroPlateHtml = (() => {
    const raw = renderBodySilhouetteByTheme(activeTheme, state, selectedReg?.id || null, gmCfg.customRegionImages, colorMode, {
      customFullPlateUrl,
      customPalette,
      plateLighting: gmCfg.plateLighting
    });
    return raw.replace(/width:196px;\s*height:294px;/, "width:216px; height:324px;");
  })();

  // Optional D200 Core Defenses summary (Incoming Conversions, % DR, Smooth Fortification)
  const d200DefSummaryHtml = (() => {
    try {
      const dcApi = globalThis.D200Core?.DamageConversion;
      if (!dcApi?.collectActorDamageConversions || !dcApi.isDamageConversionEnabled?.()) return "";
      const mods = dcApi.collectActorDamageConversions(actor, null);
      const defs = [
        ...(mods.incomingConvert || []),
        ...(mods.incomingPctDr || []),
        ...(mods.incomingFortification || [])
      ];
      if (defs.length === 0) return "";
      const chips = defs.map(r =>
        `<span style="padding:1px 6px; border-radius:4px; font-size:0.74em; font-weight:600; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; color:${tv.text};" title="${escHtml(r.sourceItemName)}">${escHtml(dcApi.formatRuleSummary(r, { short: true }))}</span>`
      ).join("");
      return `
        <div style="margin-top:6px; padding-top:5px; border-top:1px solid ${tv.border};">
          <div style="font-size:0.68em; text-transform:uppercase; letter-spacing:0.05em; color:${tv.textMuted}; margin-bottom:3px;">% Conversions &amp; Resistances</div>
          <div style="display:flex; flex-wrap:wrap; gap:4px;">${chips}</div>
        </div>
      `;
    } catch (e) {
      return "";
    }
  })();

  const regionCardsHtml = state.regions.map(r => {
    const col = getRegionStatusColor(r, tv.isLight, customPalette);
    const barPct = r.hp <= 0
      ? Math.min(100, Math.round((Math.abs(r.hp) / Math.max(1, Math.abs(r.negFloor))) * 100))
      : Math.min(100, Math.round((r.hp / Math.max(1, r.effectiveMax)) * 100));
    const isSel = selectedReg?.id === r.id;
    const arm = r.armorSection;
    return `
      <div class="va-exp-reg-card ${isSel ? "is-selected" : ""} ${r.needsTraumaSave ? "is-bleeding" : ""}" data-region="${r.id}"
           style="background:${tv.chipBg}; border:1.5px solid ${isSel ? tv.borderStrong : r.needsTraumaSave ? "#e74c3c" : tv.border}; color:${tv.text}; border-radius:6px; padding:5px 7px; cursor:pointer; box-shadow:${isSel ? tv.shadow : "none"};">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-size:0.82em;">
          <strong style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(r.label)}</strong>
          <span style="font-family:${tv.monoFont}; font-weight:800; color:${col}; white-space:nowrap;">
            ${canEdit ? `<span class="va-editable-val va-exp-edit-limb-hp" data-region="${r.id}" title="Click to set ${escHtml(r.label)} HP directly (${r.negFloor} to ${r.effectiveMax})">${r.hp}</span>` : `${r.hp}`}<span style="opacity:0.7; font-weight:600;">/${r.effectiveMax}</span>
          </span>
        </div>
        <div style="height:4px; border-radius:2px; background:rgba(0,0,0,0.22); overflow:hidden; margin:3px 0;">
          <div style="width:${barPct}%; height:100%; background:${col};"></div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.71em; color:${tv.textMuted};">
          <span>Base ${r.baseMax} · -Max ${r.negFloor}</span>
          <span style="font-weight:700; color:${r.needsTraumaSave ? "#e74c3c" : col};">
            ${r.needsTraumaSave ? `Save DC ${r.traumaSaveDc}` : escHtml(r.statusLabel)}
          </span>
        </div>
        ${arm ? `<div style="font-size:0.69em; margin-top:2px; color:${arm.broken ? "#e74c3c" : tv.accent2}; font-weight:700;">Armor: ${arm.hp}/${arm.max} (Hard ${arm.hardness})${arm.broken ? " · BROKEN" : ""}</div>` : ""}
      </div>
    `;
  }).join("");

  const activeDebuffPills = Object.entries(state.totalPenalties || {})
    .map(([k, v]) => `<span style="padding:2px 6px; border-radius:4px; font-size:0.75em; font-weight:800; background:rgba(192,57,43,0.2); border:1px solid #e74c3c; color:${tv.isLight ? "#7a1414" : "#ffb0b0"};">${k.toUpperCase()} ${v > 0 ? "+" : ""}${v}${k === "speedPct" ? "%" : ""}</span>`)
    .join("");

  const statBox = (label, val, rollAction = "", title = "") => `
    <div ${rollAction ? `class="va-exp-stat-box is-rollable" data-roll-action="${rollAction}"` : `class="va-exp-stat-box"`}
         title="${escHtml(title || label)}"
         style="background:${tv.cardBgAlt}; border:1px solid ${rollAction ? tv.borderStrong : tv.border}; border-radius:5px; padding:4px 5px; text-align:center; ${rollAction ? "cursor:pointer;" : ""}">
      <div style="font-size:0.67em; text-transform:uppercase; letter-spacing:0.05em; color:${rollAction ? tv.accent : tv.textMuted};">${escHtml(label)}</div>
      <div style="font-size:1.05em; font-weight:800; font-family:${tv.monoFont}; color:${tv.text};">${escHtml(val)}</div>
    </div>
  `;

  return `
    <div class="va-exp-shell va-exp-theme-${activeTheme}"
         style="background:${tv.bg}; color:${tv.text}; font-family:${tv.bodyFont}; padding:10px; min-height:100%; box-sizing:border-box; display:flex; flex-direction:column; gap:9px;">

      <!-- TOP IDENTITY, PORTRAIT & GENERAL HP BANNER -->
      <header class="va-exp-banner" style="background:${tv.cardBg}; border:1.5px solid ${tv.border}; border-radius:8px; padding:8px 10px; box-shadow:${tv.shadow}; display:grid; grid-template-columns: 74px minmax(0, 1.15fr) minmax(0, 1fr); gap:10px; align-items:center;">
        <div class="va-exp-portrait-wrap" title="Click to inspect Actor artwork" style="width:74px; height:74px; border-radius:8px; overflow:hidden; border:2px solid ${tv.borderStrong}; background:rgba(0,0,0,0.25); cursor:pointer;">
          <img src="${escHtml(stats.img)}" alt="${escHtml(stats.name)}" style="width:100%; height:100%; object-fit:cover; display:block;" />
        </div>

        <div style="min-width:0; display:flex; flex-direction:column; gap:3px;">
          <div style="display:flex; align-items:baseline; gap:8px; flex-wrap:wrap;">
            <h2 style="margin:0; font-family:${tv.headingFont}; font-size:1.35em; font-weight:800; color:${tv.text}; border:none; line-height:1.1;">${escHtml(stats.name)}</h2>
            <span style="font-size:0.75em; font-weight:800; padding:1px 6px; border-radius:999px; background:${tv.cardBgAlt}; border:1px solid ${tv.borderStrong}; color:${tv.accent};">
              Lv ${stats.totalLevel} · ${state.isD200 ? "D200" : "PF1e"}
            </span>
          </div>
          <div style="font-size:0.8em; color:${tv.textMuted}; display:flex; flex-wrap:wrap; gap:6px;">
            ${stats.raceName ? `<span><strong>${escHtml(stats.raceName)}</strong></span>` : ""}
            <span>${escHtml(stats.alignment)}</span>
            ${stats.gender ? `<span>· ${escHtml(stats.gender)}</span>` : ""}
            ${stats.deity ? `<span>· ${escHtml(stats.deity)}</span>` : ""}
            ${stats.classes.length ? `<span>· ${stats.classes.map(c => `${escHtml(c.name)} ${c.level}`).join(" / ")}</span>` : ""}
          </div>
          ${stats.xpMax > 0 ? `
            <div style="display:flex; align-items:center; gap:6px; margin-top:2px;">
              <span style="font-size:0.7em; color:${tv.textMuted}; white-space:nowrap;">XP ${stats.xpValue.toLocaleString()} / ${stats.xpMax.toLocaleString()}</span>
              <div style="flex:1; height:4px; border-radius:2px; background:rgba(0,0,0,0.25); overflow:hidden;">
                <div style="width:${xpPct}%; height:100%; background:${tv.accent2};"></div>
              </div>
            </div>
          ` : ""}
        </div>

        <div style="display:flex; flex-direction:column; gap:5px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
            <span style="font-size:0.74em; font-weight:800; color:${tv.textMuted};">${escHtml(themeMeta.shortLabel)} · ${colorMode === "dark" ? "Dark" : "Light"}</span>
            <div style="display:flex; gap:3px; flex-wrap:nowrap; justify-content:flex-end;">
              <button type="button" class="va-exp-icon-btn va-exp-theme-btn" title="Switch Visual Style (${escHtml(themeMeta.label)})" style="width:26px; height:24px; padding:0; border-radius:4px; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; color:${tv.text}; cursor:pointer; font-size:12px;"><i class="fas fa-palette"></i></button>
              <button type="button" class="va-exp-icon-btn va-exp-color-mode-btn" title="Toggle Dark / Light Mode" style="width:26px; height:24px; padding:0; border-radius:4px; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; color:${tv.text}; cursor:pointer; font-size:13px;">${colorMode === "dark" ? "☀️" : "🌙"}</button>
              ${canEdit ? `<button type="button" class="va-exp-icon-btn va-exp-triggers-btn" title="Vitals Event Triggers" style="width:26px; height:24px; padding:0; border-radius:4px; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; color:${tv.text}; cursor:pointer; font-size:13px;">⚡</button>` : ""}
              ${canEdit && !state.immune ? `<button type="button" class="va-exp-icon-btn va-exp-fast-heal-btn" title="Fast Healing / Regeneration / Rest" style="width:26px; height:24px; padding:0; border-radius:4px; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; color:${tv.text}; cursor:pointer; font-size:13px;">💤</button>` : ""}
              ${(isGM || canEdit) ? `<button type="button" class="va-exp-icon-btn va-exp-preset-btn" title="Anatomy Preset & Custom Art" style="width:26px; height:24px; padding:0; border-radius:4px; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; color:${tv.text}; cursor:pointer; font-size:13px;">🧬</button>` : ""}
              ${isGM ? `<button type="button" class="va-exp-icon-btn va-exp-gm-btn" title="Vitals GM Control Center" style="width:26px; height:24px; padding:0; border-radius:4px; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; color:${tv.text}; cursor:pointer; font-size:13px;">⚙️</button>` : ""}
              <button type="button" class="va-exp-icon-btn va-exp-dock-toggle-btn" title="Switch to Docked Sidebar Mode" style="width:26px; height:24px; padding:0; border-radius:4px; background:${tv.cardBgAlt}; border:1px solid ${tv.borderStrong}; color:${tv.text}; cursor:pointer; font-size:13px; font-weight:700;">◧</button>
            </div>
          </div>

          <div style="background:${tv.cardBgAlt}; border:1px solid ${tv.border}; border-radius:6px; padding:5px 8px;">
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.88em;">
              <strong style="color:${tv.accent};">General HP</strong>
              <span style="font-family:${tv.monoFont}; font-weight:800;">
                ${canEdit ? `<span class="va-editable-val va-exp-edit-gen-hp" title="Click to set current General HP directly (Max HP is stat-determined)" style="color:${genColor};">${state.genHp.value}</span>` : `<span style="color:${genColor};">${state.genHp.value}</span>`}
                <span style="color:${tv.textMuted};">/ ${state.genHp.max}</span>
                ${stats.hpTemp > 0 ? `<span style="color:${tv.accent2}; font-size:0.82em;"> (+${stats.hpTemp} Tmp)</span>` : ""}
                ${stats.hpNonlethal > 0 ? `<span style="color:#e67e22; font-size:0.82em;"> (${stats.hpNonlethal} NL)</span>` : ""}
              </span>
            </div>
            <div style="height:6px; border-radius:3px; background:rgba(0,0,0,0.28); overflow:hidden; margin-top:3px;">
              <div style="width:${genPct}%; height:100%; background:${genColor}; transition:width 0.15s ease;"></div>
            </div>
          </div>
        </div>
      </header>

      ${bleedingRegions.length > 0 ? `
        <div style="background:rgba(192,57,43,0.22); border:1.5px solid #e74c3c; border-radius:7px; padding:6px 10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <div style="font-size:0.84em; color:${tv.isLight ? "#6e1111" : "#ffd5d5"};">
            <strong>Trauma Saving Throw Required</strong> · Bonus: <strong>${tsSign}${ts.totalBonus}</strong> (CON ${ts.conMod >= 0 ? "+" : ""}${ts.conMod}${ts.deathSaveBonus ? `, Death +${ts.deathSaveBonus}` : ""}${ts.traumaSaveBonus ? `, Vitals +${ts.traumaSaveBonus}` : ""}) · Fail: <strong>${escHtml(ts.failDamageFormula)}</strong> limb dmg
          </div>
          <div style="display:flex; gap:5px; flex-wrap:wrap;">
            ${bleedingRegions.map(br => `
              <button type="button" class="va-exp-trauma-btn" data-region="${br.id}" style="padding:3px 9px; border-radius:4px; background:#8b1e16; color:#fff; border:1px solid #ff7675; font-weight:700; cursor:pointer; font-size:0.8em;">
                Roll ${escHtml(br.label)} (DC ${br.traumaSaveDc})
              </button>
            `).join("")}
          </div>
        </div>
      ` : ""}

      <!-- 3-COLUMN MAIN DASHBOARD -->
      <div class="va-exp-main-grid" style="display:grid; grid-template-columns: minmax(190px, 0.96fr) minmax(224px, 246px) minmax(210px, 1.08fr); gap:9px; align-items:start; min-width:0;">

        <!-- LEFT COLUMN: DEFENSES, SAVES, OFFENSE, SPEED & UPPER WORN GEAR -->
        <div style="display:flex; flex-direction:column; gap:8px; min-width:0;">
          <section style="background:${tv.cardBg}; border:1px solid ${tv.border}; border-radius:7px; padding:8px; box-shadow:${tv.shadow};">
            <div style="font-family:${tv.headingFont}; font-size:0.8em; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:${tv.accent}; margin-bottom:6px;">Defenses &amp; Combat</div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:5px;">
              ${statBox("AC", stats.acNormal)}
              ${statBox("Touch", stats.acTouch)}
              ${statBox("Flat-Foot", stats.acFlatFooted)}
              ${statBox("CMD", stats.cmd)}
              ${statBox("FF CMD", stats.ffCmd)}
              ${statBox("SR", stats.sr)}
            </div>
            <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:5px; margin-top:5px;">
              ${statBox("BAB", fmtSigned(stats.bab))}
              ${statBox("CMB", fmtSigned(stats.cmb), "cmb", "Click to roll CMB")}
              ${statBox("Init", fmtSigned(stats.init), "init", "Click to roll Initiative")}
            </div>
            ${d200DefSummaryHtml}
          </section>

          <section style="background:${tv.cardBg}; border:1px solid ${tv.border}; border-radius:7px; padding:8px; box-shadow:${tv.shadow};">
            <div style="font-family:${tv.headingFont}; font-size:0.8em; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:${tv.accent}; margin-bottom:6px;">Saving Throws &amp; Speed</div>
            <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:5px;">
              ${statBox("Fort", fmtSigned(stats.fort), "fort", "Click to roll Fortitude Save")}
              ${statBox("Ref", fmtSigned(stats.ref), "ref", "Click to roll Reflex Save")}
              ${statBox("Will", fmtSigned(stats.will), "will", "Click to roll Will Save")}
              ${statBox("Trauma", `${tsSign}${ts.totalBonus}`, "", `Limb Trauma Save Bonus (Base DC ${ts.baseDc} + |Neg HP|)`)}
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:6px; font-size:0.78em;">
              ${stats.speeds.map(sp => `
                <span style="padding:2px 6px; border-radius:4px; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; color:${tv.text};">
                  <strong>${sp.label}:</strong> ${sp.value} ft
                </span>
              `).join("")}
            </div>
          </section>

          <section style="background:${tv.cardBg}; border:1px solid ${tv.border}; border-radius:7px; padding:8px; box-shadow:${tv.shadow};">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span style="font-family:${tv.headingFont}; font-size:0.8em; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:${tv.accent};">Worn Gear</span>
              <span style="font-size:0.7em; color:${tv.textMuted};">Drop to equip</span>
            </div>
            <div style="display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap:4px;">
              ${slot("head", "Head")}
              ${slot("headband", "Headband")}
              ${slot("eyes", "Eyes")}
              ${slot("neck", "Neck")}
              ${slot("shoulders", "Shoulders")}
              ${slot("armor", "Armor")}
              ${slot("chest", "Chest")}
              ${slot("body", "Body")}
            </div>
          </section>
        </div>

        <!-- CENTER COLUMN: HERO ILLUSTRATED PLATE & SELECTED REGION INSPECTOR -->
        <div style="display:flex; flex-direction:column; gap:8px; min-width:0; align-items:center;">
          ${state.immune ? `
            <div style="width:100%; background:${tv.cardBg}; border:1.5px solid ${tv.borderStrong}; border-radius:8px; padding:18px 12px; text-align:center;">
              <strong style="font-family:${tv.headingFont}; font-size:1.05em;">Vitals Immune</strong>
              <div style="font-size:0.82em; color:${tv.textMuted}; margin-top:4px;">No targetable vital regions (${escHtml(state.presetId)}).</div>
            </div>
          ` : `
            <div class="va-exp-plate-stage" style="width:100%; background:${tv.cardBg}; border:1.5px solid ${tv.border}; border-radius:8px; padding:9px 8px; box-shadow:${tv.shadow}; display:flex; flex-direction:column; align-items:center; gap:7px;">
              ${heroPlateHtml}
              ${state.armorSummary?.mode !== "off" && state.armorSummary?.itemName ? `
                <div style="width:100%; display:flex; justify-content:space-between; align-items:center; gap:4px; padding:4px 7px; border-radius:5px; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; font-size:0.74em;">
                  <span><strong>${escHtml(state.armorSummary.itemName)}</strong> ${state.armorSummary.mode === "hardness_dr" ? `(Limb DR -${state.armorSummary.hardnessDrFlat})` : `(Split ${state.armorSummary.sectionLimbDmgPct}/${state.armorSummary.sectionArmorDmgPct} · Hard ${state.armorSummary.effectiveSectionHardness})`}</span>
                  ${canEdit && state.armorSummary.mode === "sectional_hp" ? `<button type="button" class="va-exp-repair-armor-btn" style="padding:1px 6px; border-radius:4px; background:${tv.cardBg}; border:1px solid ${tv.borderStrong}; color:${tv.text}; cursor:pointer; font-size:0.9em; font-weight:700;">Repair</button>` : ""}
                </div>
              ` : ""}
              ${activeDebuffPills ? `
                <div style="width:100%; display:flex; flex-wrap:wrap; gap:4px; justify-content:center;">
                  ${activeDebuffPills}
                </div>
              ` : ""}
            </div>

            ${selectedReg ? `
              <div style="width:100%; background:${tv.cardBg}; border:1.5px solid ${tv.borderStrong}; border-radius:8px; padding:8px 9px; box-shadow:${tv.shadow}; display:flex; flex-direction:column; gap:5px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="font-family:${tv.headingFont}; font-size:0.98em;">${escHtml(selectedReg.label)}</strong>
                  <span style="font-family:${tv.monoFont}; font-weight:800; color:${getRegionStatusColor(selectedReg, tv.isLight, customPalette)};">
                    ${canEdit ? `<span class="va-editable-val va-exp-edit-limb-hp" data-region="${selectedReg.id}" title="Click to set ${escHtml(selectedReg.label)} HP directly">${selectedReg.hp}</span>` : `${selectedReg.hp}`} / ${selectedReg.effectiveMax} HP
                  </span>
                </div>
                <div style="font-size:0.76em; color:${tv.textMuted};">
                  <strong>${escHtml(selectedReg.statusLabel)}</strong> · Base: <strong>${selectedReg.baseMax}</strong> · -Max: <strong>${selectedReg.negFloor}</strong> · CS: <strong>${selectedReg.calledShotPenalty}</strong>
                </div>
                <div style="font-size:0.75em; padding:4px 6px; border-radius:4px; background:${selectedReg.needsTraumaSave ? "rgba(192,57,43,0.2)" : tv.cardBgAlt}; border:1px solid ${selectedReg.needsTraumaSave ? "#e74c3c" : tv.border};">
                  ${selectedReg.needsTraumaSave
                    ? `<strong>Save DC ${selectedReg.traumaSaveDc}</strong> vs <strong>${tsSign}${ts.totalBonus}</strong> · Fail: <strong>${escHtml(ts.failDamageFormula)}</strong>`
                    : `Trauma Save Bonus <strong>${tsSign}${ts.totalBonus}</strong> · Base DC ${ts.baseDc} + |Neg HP|`
                  }
                </div>
                ${Object.keys(selectedReg.activePenalties).length ? `
                  <div style="font-size:0.75em; color:${tv.isLight ? "#8f1414" : "#ff9d9d"}; font-weight:700;">
                    Penalties: ${Object.entries(selectedReg.activePenalties).map(([k, v]) => `${k.toUpperCase()} ${v}${k === "speedPct" ? "%" : ""}`).join(" · ")}
                  </div>
                ` : ""}
                ${canEdit ? `
                  <div style="display:flex; gap:4px; flex-wrap:wrap; margin-top:2px;">
                    <button type="button" class="va-exp-dmg-btn" data-region="${selectedReg.id}" style="flex:1; padding:4px 6px; border-radius:4px; background:rgba(192,57,43,0.2); border:1px solid #c0392b; color:${tv.text}; font-weight:700; font-size:0.78em; cursor:pointer;">Damage</button>
                    <button type="button" class="va-exp-heal-btn" data-region="${selectedReg.id}" style="flex:1; padding:4px 6px; border-radius:4px; background:rgba(39,174,96,0.2); border:1px solid #27ae60; color:${tv.text}; font-weight:700; font-size:0.78em; cursor:pointer;">Heal</button>
                    ${selectedReg.hp < 0 && selectedReg.hp > selectedReg.negFloor ? `
                      <button type="button" class="va-exp-stab-btn" data-region="${selectedReg.id}" style="flex:1; padding:4px 6px; border-radius:4px; background:rgba(26,188,156,0.2); border:1px solid #1abc9c; color:${tv.text}; font-weight:700; font-size:0.78em; cursor:pointer;">Stabilize</button>
                      <button type="button" class="va-exp-trauma-btn" data-region="${selectedReg.id}" style="flex:1; padding:4px 6px; border-radius:4px; background:#8b1e16; border:1px solid #ff7675; color:#fff; font-weight:700; font-size:0.78em; cursor:pointer;">Save</button>
                    ` : ""}
                  </div>
                ` : ""}
              </div>
            ` : ""}
          `}
        </div>

        <!-- RIGHT COLUMN: ALL VITAL REGIONS, WEAPONS / LIMB GEAR & QUICK ACTIONS -->
        <div style="display:flex; flex-direction:column; gap:8px; min-width:0;">
          ${!state.immune ? `
            <section style="background:${tv.cardBg}; border:1px solid ${tv.border}; border-radius:7px; padding:8px; box-shadow:${tv.shadow};">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <span style="font-family:${tv.headingFont}; font-size:0.8em; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:${tv.accent};">Vital Regions (${state.regions.length})</span>
                <span style="font-size:0.69em; color:${tv.textMuted};">Click HP to edit</span>
              </div>
              <div style="display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap:5px;">
                ${regionCardsHtml}
              </div>
            </section>
          ` : ""}

          <section style="background:${tv.cardBg}; border:1px solid ${tv.border}; border-radius:7px; padding:8px; box-shadow:${tv.shadow};">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <span style="font-family:${tv.headingFont}; font-size:0.8em; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:${tv.accent};">Weapons &amp; Limbs (${equipData.allEquippedIds.size})</span>
            </div>
            <div style="display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap:4px;">
              ${slot("wrists", "Wrists")}
              ${slot("hands", "Hands")}
              ${slot("belt", "Belt")}
              ${slot("feet", "Feet")}
              ${slot("ring1", "Ring (L)")}
              ${slot("ring2", "Ring (R)")}
              ${slot("mainHand", "Main Hand")}
              ${slot("offHand", "Off-Hand")}
            </div>
            ${equipData.slots.ranged ? `<div style="margin-top:4px;">${slot("ranged", "Ranged / Backup")}</div>` : ""}
            ${equipData.slotless.length > 0 ? `
              <div style="margin-top:5px;">
                <div style="font-size:0.7em; color:${tv.textMuted}; margin-bottom:3px;">Slotless / Additional Worn (${equipData.slotless.length})</div>
                <div style="display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap:4px;">
                  ${equipData.slotless.map(it => buildExpandedSlotTile("slotless", "Worn", it, canEdit, tv)).join("")}
                </div>
              </div>
            ` : ""}
          </section>

          <section style="background:${tv.cardBg}; border:1px solid ${tv.border}; border-radius:7px; padding:8px; box-shadow:${tv.shadow};">
            <div style="font-family:${tv.headingFont}; font-size:0.8em; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; color:${tv.accent}; margin-bottom:6px;">Quick Actions &amp; Classes</div>
            ${stats.quickActions.length ? `
              <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:6px;">
                ${stats.quickActions.map(qa => `
                  <button type="button" class="va-exp-qa-btn" data-item-id="${qa.id}" title="Use ${escHtml(qa.name)}"
                          style="padding:3px 8px; border-radius:4px; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; color:${tv.text}; cursor:pointer; font-size:0.78em; font-weight:700;">
                    ${escHtml(qa.name)}
                  </button>
                `).join("")}
              </div>
            ` : `<div style="font-size:0.76em; color:${tv.textMuted}; margin-bottom:5px;">Equip a weapon or attack to display quick actions here.</div>`}
            ${stats.classes.length ? `
              <div style="display:flex; flex-direction:column; gap:3px;">
                ${stats.classes.map(cls => `
                  <div class="va-exp-class-row" data-item-id="${cls.id}" title="Click to open class sheet"
                       style="display:flex; justify-content:space-between; align-items:center; padding:3px 6px; border-radius:4px; background:${tv.cardBgAlt}; border:1px solid ${tv.border}; font-size:0.78em; cursor:pointer;">
                    <strong>${escHtml(cls.name)}</strong>
                    <span style="font-family:${tv.monoFont}; font-weight:800; color:${tv.accent};">Lv ${cls.level}</span>
                  </div>
                `).join("")}
              </div>
            ` : ""}
          </section>
        </div>

      </div>
    </div>
  `;
}

/**
 * Mounts or removes the Full-Screen Expanded Vital Summary takeover inside PF1e's `.tab.summary`.
 */
export function renderExpandedSummaryTakeover(app, root, actor, state, equipData, {
  expandedActive,
  activeTheme,
  colorMode = "dark",
  selectedRegionId,
  gmCfg,
  onSelectRegion,
  onCycleTheme,
  onToggleColorMode,
  onToggleExpanded,
  onOpenTriggers,
  onOpenPreset,
  onPromptNumber,
  onStartInlineEdit,
  onRefresh
}) {
  const summaryTab = root.querySelector('.tab.summary, .tab[data-tab="summary"], section[data-tab="summary"]');
  if (!summaryTab) return false;

  if (!expandedActive) {
    summaryTab.classList.remove("va-summary-replaced");
    for (const ch of Array.from(summaryTab.children)) {
      if (ch.dataset.vaHiddenSummary === "1") {
        ch.style.display = ch.dataset.vaPrevDisplay || "";
        delete ch.dataset.vaHiddenSummary;
        delete ch.dataset.vaPrevDisplay;
      }
    }
    summaryTab.querySelector(":scope > .va-expanded-summary-root")?.remove();
    return false;
  }

  summaryTab.classList.add("va-summary-replaced");
  // Hide native summary children inline as well (100% Cloudflare CSS cache-proof!)
  for (const ch of Array.from(summaryTab.children)) {
    if (ch.classList.contains("va-expanded-summary-root")) continue;
    if (ch.dataset.vaHiddenSummary !== "1") {
      ch.dataset.vaPrevDisplay = ch.style.display || "";
      ch.dataset.vaHiddenSummary = "1";
    }
    ch.style.display = "none";
  }
  let container = summaryTab.querySelector(":scope > .va-expanded-summary-root");
  if (!container) {
    container = document.createElement("div");
    container.className = "va-expanded-summary-root";
    summaryTab.prepend(container);
  }
  container.innerHTML = buildExpandedSummaryHtml(actor, state, equipData, { activeTheme, colorMode, selectedRegionId, gmCfg });

  // ── Bind All Interactive Controls ──
  container.querySelector(".va-exp-theme-btn")?.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    onCycleTheme();
  });

  container.querySelector(".va-exp-color-mode-btn")?.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    onToggleColorMode?.();
  });

  container.querySelector(".va-exp-triggers-btn")?.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    onOpenTriggers?.();
  });

  container.querySelector(".va-exp-dock-toggle-btn")?.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    onToggleExpanded();
  });

  container.querySelector(".va-exp-gm-btn")?.addEventListener("click", () => {
    game.vitalAnatomy?.openSettings?.();
  });

  container.querySelector(".va-exp-preset-btn")?.addEventListener("click", () => {
    onOpenPreset();
  });

  container.querySelector(".va-exp-fast-heal-btn")?.addEventListener("click", async () => {
    const amt = await onPromptNumber(
      `💤 Fast Healing / Rest — ${actor.name}`,
      "HP restored to General HP AND every damaged body region (capped cleanly at current max):",
      state.isD200 ? 50 : 5
    );
    if (amt) await applyFastHealingOrRestToAnatomy(actor, amt, { mode: "Fast Healing / Rest" });
  });

  container.querySelector(".va-exp-repair-armor-btn")?.addEventListener("click", async (ev) => {
    ev.stopPropagation();
    await repairArmorSections(actor, null);
    onRefresh();
  });

  // Portrait click -> show actor image popout (Foundry v14 ImagePopout)
  container.querySelector(".va-exp-portrait-wrap")?.addEventListener("click", () => {
    try {
      const Pop = foundry?.applications?.apps?.ImagePopout || globalThis.ImagePopout;
      if (Pop) new Pop({ src: actor.img, window: { title: actor.name } }).render(true);
    } catch (e) {}
  });

  // Inline click-to-edit General HP
  container.querySelector(".va-exp-edit-gen-hp")?.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    onStartInlineEdit(ev.currentTarget, state.genHp.value, {
      min: -9999,
      max: state.genHp.max,
      onCommit: async (val) => { await setActorGeneralHpDirect(actor, val); }
    });
  });

  // Inline click-to-edit Limb HP
  container.querySelectorAll(".va-exp-edit-limb-hp").forEach(el => {
    el.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const rId = el.dataset.region;
      const reg = state.regionMap[rId];
      if (!reg) return;
      onStartInlineEdit(el, reg.hp, {
        min: reg.negFloor,
        max: reg.effectiveMax,
        onCommit: async (val) => { await setLimbHpDirect(actor, rId, val); }
      });
    });
  });

  // Select region from either Hero Plate SVG or Region Cards
  container.querySelectorAll("[data-region]").forEach(el => {
    if (el.tagName === "BUTTON" || el.classList.contains("va-exp-edit-limb-hp")) return;
    el.addEventListener("click", (ev) => {
      if (ev.target.closest(".va-exp-edit-limb-hp, .va-inline-hp-input")) return;
      ev.stopPropagation();
      const rId = el.dataset.region;
      if (!rId || !state.regionMap[rId]) return;
      onSelectRegion(rId);
    });
  });

  // Region action buttons
  container.querySelector(".va-exp-dmg-btn")?.addEventListener("click", async (ev) => {
    const rId = ev.currentTarget.dataset.region;
    const reg = state.regionMap[rId];
    if (!reg) return;
    const amt = await onPromptNumber(
      `🩸 Damage ${reg.label} — ${actor.name}`,
      `Targeted damage to ${reg.label} (applies to both General HP & ${reg.label}):`,
      state.isD200 ? 40 : 4
    );
    if (amt) await applyTargetedLimbDamage(actor, rId, amt, { sourceLabel: "Manual Targeted Damage" });
  });

  container.querySelector(".va-exp-heal-btn")?.addEventListener("click", async (ev) => {
    const rId = ev.currentTarget.dataset.region;
    const reg = state.regionMap[rId];
    if (!reg) return;
    const amt = await onPromptNumber(
      `💚 Heal ${reg.label} — ${actor.name}`,
      `Targeted healing for ${reg.label} (overflow past ${reg.effectiveMax} HP rolls into General HP):`,
      state.isD200 ? 40 : 4
    );
    if (amt) await applyTargetedLimbHealing(actor, rId, amt, { sourceLabel: "Targeted Healing" });
  });

  container.querySelector(".va-exp-stab-btn")?.addEventListener("click", async (ev) => {
    const rId = ev.currentTarget.dataset.region;
    await stabilizeLimb(actor, rId, { sourceLabel: "Stabilized / Bandaged" });
  });

  container.querySelectorAll(".va-exp-trauma-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const rId = ev.currentTarget.dataset.region;
      await rollLimbTraumaSave(actor, rId);
    });
  });

  // Native PF1e rolls (Saves, CMB, Initiative)
  container.querySelectorAll(".va-exp-stat-box.is-rollable").forEach(box => {
    box.addEventListener("click", async () => {
      const act = box.dataset.rollAction;
      try {
        if (["fort", "ref", "will"].includes(act) && typeof actor.rollSavingThrow === "function") {
          await actor.rollSavingThrow(act);
        } else if (act === "cmb" && typeof actor.rollCMB === "function") {
          await actor.rollCMB();
        } else if (act === "init" && typeof actor.rollInitiative === "function") {
          await actor.rollInitiative({ createCombatants: true });
        }
      } catch (e) {}
    });
  });

  // Worn Gear Slots & Quick Actions & Classes
  container.querySelectorAll(".va-exp-slot.is-filled").forEach(tile => {
    const item = actor.items.get(tile.dataset.itemId);
    if (!item) return;
    tile.addEventListener("click", (ev) => {
      if (ev.target.closest(".va-exp-unequip-btn")) return;
      if (item.type === "weapon" || item.hasAction) {
        if (typeof item.use === "function") item.use();
        else item.sheet?.render(true);
      } else {
        item.sheet?.render(true);
      }
    });
    tile.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      item.sheet?.render(true);
    });
  });

  container.querySelectorAll(".va-exp-unequip-btn").forEach(btn => {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const item = actor.items.get(btn.dataset.itemId);
      if (item) await item.update({ "system.equipped": false });
    });
  });

  container.querySelectorAll(".va-exp-qa-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const item = actor.items.get(btn.dataset.itemId);
      if (!item) return;
      if (typeof item.use === "function") item.use();
      else item.sheet?.render(true);
    });
  });

  container.querySelectorAll(".va-exp-class-row").forEach(row => {
    row.addEventListener("click", () => {
      const item = actor.items.get(row.dataset.itemId);
      item?.sheet?.render(true);
    });
  });

  // Drag-and-drop to equip directly onto the Expanded Summary panel
  container.addEventListener("dragover", (ev) => { ev.preventDefault(); });
  container.addEventListener("drop", async (ev) => {
    try {
      const raw = ev.dataTransfer?.getData("text/plain");
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.type !== "Item") return;
      let item = null;
      if (data.uuid) item = await fromUuid(data.uuid);
      else if (data.itemId) item = actor.items.get(data.itemId);
      if (item && item.actor?.id === actor.id && ["weapon", "equipment", "armor", "shield"].includes(item.type)) {
        ev.preventDefault();
        ev.stopPropagation();
        await item.update({ "system.equipped": true });
      }
    } catch (e) {}
  });

  return true;
}
