/**
 * @file scripts/hud.mjs
 * Modular D200 Core Floating Action HUD Dock.
 * Companion modules (D200 Player Tools, D200 Skills, D200 GM Tools) register their own
 * HUD buttons and GM Suite menu entries via `AerisFloatingHud.registerButton()` and
 * `AerisFloatingHud.registerGmItem()`. Only buttons for enabled modules are rendered.
 */

export const MODULE_ID = "pf1-altsheet-reworked";

export class AerisFloatingHud {
  static buttons = new Map();
  static gmItems = new Map();
  static _initialized = false;

  static registerSettings() {
    game.settings.register(MODULE_ID, "hudPosition", {
      name: "D200 HUD Position",
      scope: "client",
      config: false,
      type: Object,
      default: { left: null, top: null }
    });
  }

  /**
   * Registers a HUD visibility setting (idempotent) for a companion module button.
   */
  static ensureVisibilitySetting(key, { name, hint = "", defaultMode = "all", choices = null } = {}) {
    if (!key) return;
    try {
      if (game.settings?.settings?.has(`${MODULE_ID}.${key}`)) return;
      game.settings.register(MODULE_ID, key, {
        name: name || `HUD: ${key}`,
        hint,
        scope: "world",
        config: true,
        type: String,
        default: defaultMode,
        choices: choices || {
          all: "Everyone (GM & Players)",
          gm: "GM Only",
          player: "Players Only",
          disabled: "Disabled"
        },
        onChange: () => AerisFloatingHud.render()
      });
    } catch (e) {}
  }

  static registerButton(buttonConfig) {
    if (!buttonConfig?.id) return;
    this.buttons.set(buttonConfig.id, {
      order: 50,
      defaultVisibility: "all",
      ...buttonConfig
    });
    if (this._initialized) this.render();
  }

  static registerGmItem(itemConfig) {
    if (!itemConfig?.id) return;
    this.gmItems.set(itemConfig.id, {
      order: 50,
      ...itemConfig
    });
    if (this._initialized) this.render();
  }

  static shouldShowButton(btn) {
    if (!btn) return false;
    if (btn.gmOnly && !game.user?.isGM) return false;
    let mode = btn.defaultVisibility || "all";
    const settingKey = btn.visibilitySettingKey || `hudVisibility_${btn.id}`;
    try {
      if (game.settings?.settings?.has(`${MODULE_ID}.${settingKey}`)) {
        mode = game.settings.get(MODULE_ID, settingKey) || mode;
      }
    } catch (e) {}

    if (mode === "disabled") return false;
    if (mode === "gm" && !game.user?.isGM) return false;
    if (mode === "player" && game.user?.isGM) return false;
    return true;
  }

  static init() {
    this._initialized = true;
    this.render();
  }

  static render() {
    document.getElementById("aeris-floating-hud")?.remove();
    if (!globalThis.game?.user) return;

    const visibleButtons = Array.from(this.buttons.values())
      .filter(b => this.shouldShowButton(b))
      .sort((a, b) => (a.order ?? 50) - (b.order ?? 50));

    const sortedGmItems = game.user.isGM
      ? Array.from(this.gmItems.values()).sort((a, b) => (a.order ?? 50) - (b.order ?? 50))
      : [];

    if (visibleButtons.length === 0 && sortedGmItems.length === 0) return;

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
      <button type="button" class="aeris-btn btn-${b.id}" data-action="${b.id}" title="${b.tooltip || b.label || b.id}">
        ${b.label ? `<span>${b.label}</span>` : (b.icon ? `<i class="${b.icon}"></i>` : b.id)}
      </button>
    `).join("");

    const gmMenuHtml = sortedGmItems.length > 0 ? `
      <div class="aeris-gm-drawer-wrap" style="position:relative;">
        <button type="button" class="aeris-btn aeris-gm-toggle-btn" title="Open GM Tools Menu" style="border-color:#c89d47; color:#f2cf84;">
          <span>GM Suite</span>
        </button>
        <div class="aeris-gm-popover" style="display:none;">
          ${sortedGmItems.map(it => `
            <button type="button" class="aeris-gm-item" data-gm-action="${it.id}">${it.label}</button>
          `).join("")}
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
        item.addEventListener("click", async (e) => {
          e.preventDefault();
          gmPop.style.display = "none";
          const act = e.currentTarget.dataset.gmAction;
          const def = this.gmItems.get(act);
          if (def?.onClick) await def.onClick();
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
      ui.notifications.info("D200 HUD position reset to default.");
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
    #aeris-floating-hud .aeris-hud-handle:hover { color: #cbd5e1; }
    #aeris-floating-hud .aeris-hud-handle:active { cursor: grabbing; }
    #aeris-floating-hud .aeris-hud-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    #aeris-floating-hud .aeris-gm-popover {
      position: absolute;
      bottom: calc(100% + 8px);
      right: 0;
      min-width: 220px;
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
