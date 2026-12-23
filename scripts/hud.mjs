/**
 * @file scripts/hud.mjs
 * Modular PF1e D200 Master Floating Action HUD with Viewport Clamping & Role Permissions
 * Module: pf1-altsheet-reworked
 */

export const MODULE_ID = "pf1-altsheet-reworked";

export class AerisFloatingHud {
  static buttons = new Map();

  static registerSettings() {
    game.settings.register(MODULE_ID, "hudPosition", {
      name: "D200 Master HUD Position",
      scope: "client",
      config: false,
      type: Object,
      default: { left: null, top: null }
    });

    game.settings.register(MODULE_ID, "hudVisibility_identify", {
      name: "HUD: Monster Identify Button",
      hint: "Controls who can see the Monster Identification button on the HUD.",
      scope: "world",
      config: true,
      type: String,
      default: "all",
      choices: {
        all: "Everyone (GM & Players)",
        gm: "GM Only",
        player: "Players Only",
        disabled: "Disabled"
      },
      onChange: () => AerisFloatingHud.render()
    });

    game.settings.register(MODULE_ID, "hudVisibility_harvest", {
      name: "HUD: Monster Harvest Button",
      hint: "Controls who can see the Monster Harvesting button (extract crafting reagents & trophies from defeated creatures) on the HUD.",
      scope: "world",
      config: true,
      type: String,
      default: "all",
      choices: {
        all: "Everyone (GM & Players)",
        gm: "GM Only",
        player: "Players Only",
        disabled: "Disabled"
      },
      onChange: () => AerisFloatingHud.render()
    });

    game.settings.register(MODULE_ID, "hudVisibility_forgeStandalone", {
      name: "HUD: Standalone Gear Forge Button (Legacy)",
      hint: "Gear Forge is now folded into the GM Suite drawer and Merchant Shops. Enable here only if you want a separate HUD button.",
      scope: "world",
      config: true,
      type: String,
      default: "disabled",
      choices: {
        disabled: "Folded into GM Suite (Recommended)",
        gm: "GM Only (Standalone)",
        all: "Everyone (Standalone)"
      },
      onChange: () => AerisFloatingHud.render()
    });

    game.settings.register(MODULE_ID, "hudVisibility_shops", {
      name: "HUD: Town Merchant Shops Button",
      hint: "Controls who can see the Town Merchant & Supply Shops button on the HUD.",
      scope: "world",
      config: true,
      type: String,
      default: "all",
      choices: {
        all: "Everyone (GM & Players)",
        gm: "GM Only",
        disabled: "Disabled"
      },
      onChange: () => AerisFloatingHud.render()
    });

    game.settings.register(MODULE_ID, "hudVisibility_workshop", {
      name: "HUD: Player Workshop Button",
      hint: "Controls who can see the Workshop button on the HUD.",
      scope: "world",
      config: true,
      type: String,
      default: "all",
      choices: {
        all: "Everyone (GM & Players)",
        gm: "GM Only",
        player: "Players Only",
        disabled: "Disabled"
      },
      onChange: () => AerisFloatingHud.render()
    });

    game.settings.register(MODULE_ID, "hudVisibility_audit", {
      name: "HUD: Knowledge Audit Button",
      hint: "Controls who can see the Knowledge Audit reopen button on the HUD.",
      scope: "world",
      config: true,
      type: String,
      default: "gm",
      choices: {
        gm: "GM Only",
        all: "Everyone (GM & Players)",
        disabled: "Disabled"
      },
      onChange: () => AerisFloatingHud.render()
    });

    game.settings.register(MODULE_ID, "hudVisibility_creator", {
      name: "HUD: Character Creator Button",
      hint: "Controls who can see the Character Creator button on the HUD.",
      scope: "world",
      config: true,
      type: String,
      default: "all",
      choices: {
        all: "Everyone (GM & Players)",
        gm: "GM Only",
        player: "Players Only",
        disabled: "Disabled"
      },
      onChange: () => AerisFloatingHud.render()
    });

    game.settings.register(MODULE_ID, "hudVisibility_monsterCreator", {
      name: "HUD: GM Monster Creator Button",
      hint: "Strictly GM-only button to open the Monster Creator & Bestiary CR Calculator.",
      scope: "world",
      config: true,
      type: String,
      default: "gm",
      choices: {
        gm: "GM Only",
        disabled: "Disabled"
      },
      onChange: () => AerisFloatingHud.render()
    });

    game.settings.register(MODULE_ID, "hudVisibility_encounterEstimator", {
      name: "HUD: GM Encounter & Fight Estimator Button",
      hint: "Strictly GM-only button to compare any group of monsters/tokens against your party.",
      scope: "world",
      config: true,
      type: String,
      default: "gm",
      choices: {
        gm: "GM Only",
        disabled: "Disabled"
      },
      onChange: () => AerisFloatingHud.render()
    });
  }

  static registerButton(buttonConfig) {
    this.buttons.set(buttonConfig.id, buttonConfig);
    if (document.getElementById("aeris-floating-hud")) this.render();
  }

  static registerDefaultButtons() {
    this.registerButton({
      id: "identify",
      label: "Identify",
      icon: "fas fa-eye",
      tooltip: "Identify Target Creature",
      onClick: async () => {
        const engine = game.aeris?.MonsterKnowledgeEngine || globalThis.MonsterKnowledgeEngine;
        if (engine) {
          await engine.identifyTarget();
        } else {
          ui.notifications.error("Monster Knowledge Engine is not loaded.");
        }
      }
    });

    this.registerButton({
      id: "harvest",
      label: "Harvest",
      icon: "fas fa-bone",
      tooltip: "Harvest Crafting Reagents & Trophies from Target Creature",
      onClick: () => {
        if (game.aeris?.openMonsterHarvestDialog) {
          game.aeris.openMonsterHarvestDialog();
        } else {
          ui.notifications.warn("Monster Harvest engine is not loaded.");
        }
      }
    });

    this.registerButton({
      id: "forge",
      label: "Forge",
      icon: "fas fa-hammer",
      tooltip: "Open Gear Forge",
      onClick: () => {
        if (game.aeris?.openForge) {
          game.aeris.openForge();
        } else if (game.aeris?.GranularForgeApp) {
          new game.aeris.GranularForgeApp().render({ force: true });
        }
      }
    });

    this.registerButton({
      id: "workshop",
      label: "Workshop",
      icon: "fas fa-tools",
      tooltip: "Open Player Workshop",
      onClick: async () => {
        const actor = canvas.tokens.controlled.find(t => t.actor?.isOwner)?.actor
          || game.user.character
          || game.actors.find(a => a.isOwner && a.type === "character");

        if (!actor) {
          ui.notifications.warn("Please select or assign a character token first.");
          return;
        }

        const mod = game.modules.get(MODULE_ID);
        if (mod?.api?.openPlayerWorkshop) {
          await mod.api.openPlayerWorkshop(actor);
        } else {
          ui.notifications.warn("Player workshop API is not available.");
        }
      }
    });

    this.registerButton({
      id: "shops",
      label: "Shops",
      icon: "fas fa-store",
      tooltip: "Open Town Merchants & Supply Shops",
      onClick: () => {
        if (game.aeris?.openMerchantShops) {
          game.aeris.openMerchantShops();
        } else {
          ui.notifications.warn("Merchant Shops module is not loaded.");
        }
      }
    });

    this.registerButton({
      id: "creator",
      label: "Creator",
      icon: "fas fa-hat-wizard",
      tooltip: "Open D200 / PF1e Character Creator",
      onClick: () => {
        if (game.aeris?.openCharacterCreator) {
          game.aeris.openCharacterCreator();
        } else {
          ui.notifications.warn("Character Creator is not loaded.");
        }
      }
    });

    this.registerButton({
      id: "monsterCreator",
      label: "Monsters",
      icon: "fas fa-dragon",
      tooltip: "GM Monster Creator & Bestiary CR Calculator",
      onClick: () => {
        if (!game.user.isGM) return ui.notifications.warn("The Monster Creator is a GM-only tool.");
        if (game.aeris?.openMonsterCreator) {
          game.aeris.openMonsterCreator();
        } else {
          ui.notifications.warn("Monster Creator is not loaded.");
        }
      }
    });

    this.registerButton({
      id: "encounterEstimator",
      label: "Fight Sim",
      icon: "fas fa-balance-scale",
      tooltip: "GM Encounter & Fight Difficulty Estimator",
      onClick: () => {
        if (!game.user.isGM) return ui.notifications.warn("The Encounter Estimator is a GM-only tool.");
        if (game.aeris?.openEncounterEstimator) {
          game.aeris.openEncounterEstimator();
        } else {
          ui.notifications.warn("Encounter Estimator is not loaded.");
        }
      }
    });

    this.registerButton({
      id: "audit",
      label: "",
      icon: "fas fa-book-skull",
      tooltip: "Re-open Last Knowledge Audit",
      onClick: () => {
        const engine = game.aeris?.MonsterKnowledgeEngine || globalThis.MonsterKnowledgeEngine;
        if (engine?.lastAuditPayload) {
          const dialogClass = engine.MonsterKnowledgeAuditDialog;
          if (dialogClass) {
            new dialogClass(engine.lastAuditPayload).render({ force: true });
          }
        } else {
          ui.notifications.info("No knowledge checks audited yet this session.");
        }
      }
    });
  }

  static shouldShowButton(id) {
    // GM-only tools are grouped cleanly inside the collapsible "GM Suite ▾" drawer
    if (["monsterCreator", "encounterEstimator", "audit"].includes(id)) return false;
    let mode = "all";
    const settingKey = id === "forge" ? "hudVisibility_forgeStandalone" : `hudVisibility_${id}`;
    try {
      mode = game.settings.get(MODULE_ID, settingKey) || (id === "forge" ? "disabled" : "all");
    } catch (e) {
      mode = id === "forge" ? "disabled" : "all";
    }

    if (mode === "disabled") return false;
    if (mode === "gm" && !game.user.isGM) return false;
    if (mode === "player" && game.user.isGM) return false;
    return true;
  }

  static init() {
    this.registerDefaultButtons();
    this.render();
  }

  static render() {
    document.getElementById("aeris-floating-hud")?.remove();

    const visibleButtons = Array.from(this.buttons.values()).filter(b => this.shouldShowButton(b.id));
    if (visibleButtons.length === 0 && !game.user.isGM) return;

    const pos = game.settings.get(MODULE_ID, "hudPosition") || { left: null, top: null };

    let positionStyle = `bottom: 72px; left: calc(50% - 175px);`;
    if (typeof pos.left === "number" && typeof pos.top === "number" && !isNaN(pos.left) && !isNaN(pos.top)) {
      const maxLeft = Math.max(10, window.innerWidth - 280);
      const maxTop = Math.max(10, window.innerHeight - 50);
      const clampLeft = Math.min(Math.max(10, pos.left), maxLeft);
      const clampTop = Math.min(Math.max(10, pos.top), maxTop);
      positionStyle = `left: ${clampLeft}px; top: ${clampTop}px;`;
    }

    const buttonsHtml = visibleButtons.map(b => `
      <button type="button" class="aeris-btn btn-${b.id}" data-action="${b.id}" title="${b.tooltip}">
        <i class="${b.icon}"></i> ${b.label ? `<span>${b.label}</span>` : ""}
      </button>
    `).join("");

    const gmMenuHtml = game.user.isGM ? `
      <div class="aeris-gm-drawer-wrap" style="position:relative;">
        <button type="button" class="aeris-btn aeris-gm-toggle-btn" title="Open GM Suite Tools (Monsters, Fight Sim, Loot Forge, Creator Rules, Audit)" style="border-color:#c89d47; color:#f2cf84;">
          <i class="fas fa-crown"></i> <span>GM Suite ▾</span>
        </button>
        <div class="aeris-gm-popover" style="display:none;">
          <button type="button" class="aeris-gm-item" data-gm-action="monsters"><i class="fas fa-dragon"></i> Monster Creator</button>
          <button type="button" class="aeris-gm-item" data-gm-action="fightSim"><i class="fas fa-balance-scale"></i> Fight Sim (Encounter Estimator)</button>
          <button type="button" class="aeris-gm-item" data-gm-action="lootForge"><i class="fas fa-hammer"></i> Procedural Loot Forge</button>
          <button type="button" class="aeris-gm-item" data-gm-action="creatorRules"><i class="fas fa-sliders-h"></i> Creator Rules &amp; Content Packs</button>
          <button type="button" class="aeris-gm-item" data-gm-action="harvestRules"><i class="fas fa-bone"></i> Harvest &amp; Quick-Carve Tuning</button>
          <button type="button" class="aeris-gm-item" data-gm-action="homebrew"><i class="fas fa-book-medical"></i> Homebrew &amp; Bulk Importer</button>
          <button type="button" class="aeris-gm-item" data-gm-action="dataVault"><i class="fas fa-database"></i> Data Vault &amp; Compendiums</button>
          <button type="button" class="aeris-gm-item" data-gm-action="audit"><i class="fas fa-book-skull"></i> Last Knowledge Audit</button>
        </div>
      </div>
    ` : "";

    const hudHtml = `
      <div id="aeris-floating-hud" style="${positionStyle}">
        <div class="aeris-hud-handle" title="Drag to reposition (Double-click to reset)"><i class="fas fa-grip-vertical"></i></div>
        <div class="aeris-hud-actions">
          ${buttonsHtml}
          ${gmMenuHtml}
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML("beforeend", hudHtml);
    const hudEl = document.getElementById("aeris-floating-hud");
    if (hudEl) this.bindEvents(hudEl);
  }

  static bindEvents(hudEl) {
    hudEl.querySelectorAll(".aeris-btn[data-action]").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        e.preventDefault();
        const actionId = e.currentTarget.dataset.action;
        const buttonDef = this.buttons.get(actionId);
        if (buttonDef?.onClick) await buttonDef.onClick();
      });
    });

    const gmToggle = hudEl.querySelector(".aeris-gm-toggle-btn");
    const gmPop = hudEl.querySelector(".aeris-gm-popover");
    if (gmToggle && gmPop) {
      gmToggle.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        gmPop.style.display = gmPop.style.display === "none" ? "flex" : "none";
      });
      document.addEventListener("click", (e) => {
        if (!hudEl.contains(e.target)) gmPop.style.display = "none";
      });
      gmPop.querySelectorAll(".aeris-gm-item").forEach(item => {
        item.addEventListener("click", (e) => {
          e.preventDefault();
          gmPop.style.display = "none";
          const act = e.currentTarget.dataset.gmAction;
          if (act === "monsters") game.aeris?.openMonsterCreator?.();
          else if (act === "fightSim") game.aeris?.openEncounterEstimator?.();
          else if (act === "lootForge") game.aeris?.openForge?.();
          else if (act === "creatorRules") game.aeris?.openCharacterCreatorSettings?.();
          else if (act === "harvestRules") game.aeris?.openHarvestGmConfigDialog?.();
          else if (act === "homebrew") game.aeris?.openGmHomebrewImporter?.();
          else if (act === "dataVault") game.aeris?.openGmHomebrewImporter?.({ tab: "vault" });
          else if (act === "audit") {
            const engine = game.aeris?.MonsterKnowledgeEngine || globalThis.MonsterKnowledgeEngine;
            if (engine?.lastAuditPayload && engine.MonsterKnowledgeAuditDialog) {
              new engine.MonsterKnowledgeAuditDialog(engine.lastAuditPayload).render({ force: true });
            } else {
              ui.notifications.info("No knowledge checks audited yet this session.");
            }
          }
        });
      });
    }

    const handle = hudEl.querySelector(".aeris-hud-handle");
    if (!handle) return;

    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let initLeft = 0;
    let initTop = 0;

    handle.addEventListener("dblclick", async (e) => {
      e.preventDefault();
      await game.settings.set(MODULE_ID, "hudPosition", { left: null, top: null });
      AerisFloatingHud.render();
      ui.notifications.info("D200 Master HUD position reset to default.");
    });

    const onMouseMove = (ev) => {
      if (!isDragging) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      const maxLeft = Math.max(10, window.innerWidth - hudEl.offsetWidth - 10);
      const maxTop = Math.max(10, window.innerHeight - hudEl.offsetHeight - 10);
      const nextLeft = Math.min(Math.max(10, initLeft + dx), maxLeft);
      const nextTop = Math.min(Math.max(10, initTop + dy), maxTop);

      hudEl.style.left = `${nextLeft}px`;
      hudEl.style.top = `${nextTop}px`;
      hudEl.style.bottom = "auto";
    };

    const onMouseUp = () => {
      if (!isDragging) return;
      isDragging = false;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);

      const finalRect = hudEl.getBoundingClientRect();
      game.settings.set(MODULE_ID, "hudPosition", {
        left: Math.round(finalRect.left),
        top: Math.round(finalRect.top)
      });
    };

    handle.addEventListener("mousedown", (e) => {
      e.preventDefault();
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      const rect = hudEl.getBoundingClientRect();
      initLeft = rect.left;
      initTop = rect.top;

      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    });
  }
}

Hooks.once("init", () => {
  AerisFloatingHud.registerSettings();

  const hudStyle = document.createElement("style");
  hudStyle.innerHTML = `
    #aeris-floating-hud {
      position: fixed;
      background: rgba(18, 20, 24, 0.94);
      border: 1px solid #4a5568;
      border-radius: 6px;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.65);
      z-index: 500;
      display: flex;
      align-items: center;
      padding: 3px 6px;
      gap: 5px;
      user-select: none;
      font-family: var(--font-primary, sans-serif);
      backdrop-filter: blur(4px);
    }
    #aeris-floating-hud .aeris-hud-handle {
      cursor: grab;
      color: #718096;
      padding: 4px 4px;
      font-size: 0.95em;
      display: flex;
      align-items: center;
      transition: color 0.15s ease;
    }
    #aeris-floating-hud .aeris-hud-handle:hover {
      color: #cbd5e1;
    }
    #aeris-floating-hud .aeris-hud-handle:active {
      cursor: grabbing;
    }
    #aeris-floating-hud .aeris-hud-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    #aeris-floating-hud .aeris-gm-popover {
      position: absolute;
      bottom: calc(100% + 8px);
      right: 0;
      min-width: 230px;
      background: rgba(18, 21, 28, 0.98);
      border: 1px solid #c89d47;
      border-radius: 6px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.78);
      padding: 5px;
      flex-direction: column;
      gap: 4px;
      z-index: 510;
    }
    #aeris-floating-hud .aeris-gm-item {
      background: #1b202b;
      border: 1px solid #333c4d;
      color: #e6ecf7;
      border-radius: 4px;
      padding: 6px 10px;
      font-size: 0.84em;
      text-align: left;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      white-space: nowrap;
    }
    #aeris-floating-hud .aeris-gm-item:hover {
      background: #273044;
      border-color: #c89d47;
      color: #f7d996;
    }
    #aeris-floating-hud .aeris-btn {
      background: #232936;
      color: #e2e8f0;
      border: 1px solid #4a5568;
      border-radius: 4px;
      padding: 4px 8px;
      font-size: 0.85em;
      font-weight: 500;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 5px;
      line-height: normal;
      transition: all 0.15s ease;
    }
    #aeris-floating-hud .aeris-btn:hover {
      background: #333d4f;
      border-color: #cbd5e1;
      color: #ffffff;
      box-shadow: 0 0 6px rgba(255, 255, 255, 0.25);
    }
  `;
  document.head.appendChild(hudStyle);
});