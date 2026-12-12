import { prefersReducedMotion } from "../format.js";
import { store } from "../state.js";
import { STRINGS } from "../strings.js";

export function initModelChip({ onChange } = {}) {
  const btn = document.getElementById("model-chip-btn");
  const dot = document.getElementById("model-status-dot");
  const morphWrap = document.getElementById("model-morph-wrap");
  const morphLabel = document.getElementById("model-morph-label");
  const morphMeasure = document.getElementById("model-morph-measure");
  const menu = document.getElementById("model-menu");
  const menuList = document.getElementById("model-menu-list");
  const menuHighlight = document.getElementById("model-menu-highlight");

  const options = ["indobert", "bilstm"];
  let optionBtns = [];
  let activeIdx = 0;

  function measureWidth(text) {
    morphMeasure.textContent = text;
    return morphMeasure.offsetWidth;
  }

  function setMorphText(text, animate = true) {
    const newWidth = measureWidth(text);
    if (!animate || prefersReducedMotion()) {
      morphWrap.style.width = `${newWidth}px`;
      morphLabel.textContent = text;
      return;
    }
    const oldWidth = morphWrap.offsetWidth || measureWidth(morphLabel.textContent);
    morphWrap.style.width = `${oldWidth}px`;
    morphLabel.style.transition = "opacity 150ms ease-out, transform 150ms ease-out";
    morphLabel.style.opacity = "0";
    morphLabel.style.transform = "scale(0.95)";

    requestAnimationFrame(() => {
      morphWrap.style.width = `${newWidth}px`;
    });

    setTimeout(() => {
      morphLabel.textContent = text;
      morphLabel.style.opacity = "1";
      morphLabel.style.transform = "scale(1)";
    }, 150);
  }

  function updateDot() {
    const info = store.models[store.model];
    dot.classList.toggle("is-loading", Boolean(info && !info.ready));
  }

  function moveHighlight(targetBtn) {
    if (!targetBtn) {
      menuHighlight.style.opacity = "0";
      return;
    }
    menuHighlight.style.opacity = "1";
    menuHighlight.style.height = `${targetBtn.offsetHeight}px`;
    menuHighlight.style.transform = `translateY(${targetBtn.offsetTop}px)`;
  }

  function buildOptions() {
    optionBtns = [];
    menuList.querySelectorAll(".menu-option").forEach((n) => n.remove());

    options.forEach((id, idx) => {
      const info = store.models[id] || { ready: true, kind: STRINGS.modelKinds[id] };
      const opt = document.createElement("button");
      opt.type = "button";
      opt.className = "menu-option";
      opt.setAttribute("role", "option");
      opt.setAttribute("aria-selected", String(store.model === id));
      opt.dataset.modelId = id;

      const name = document.createElement("span");
      name.className = "menu-option-name";
      name.textContent = STRINGS.modelNames[id];

      const meta = document.createElement("span");
      meta.className = "menu-option-meta";
      meta.textContent = `${info.kind} · ${info.ready ? STRINGS.statusReady : STRINGS.statusLoading}`;

      opt.append(name, meta);
      opt.addEventListener("mouseenter", () => {
        activeIdx = idx;
        moveHighlight(opt);
      });
      opt.addEventListener("click", () => {
        selectModel(id);
        closeMenu();
        btn.focus();
      });

      menuList.appendChild(opt);
      optionBtns.push(opt);
    });
  }

  function openMenu() {
    buildOptions();
    menu.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    activeIdx = Math.max(0, options.indexOf(store.model));
    requestAnimationFrame(() => {
      moveHighlight(optionBtns[activeIdx]);
    });
  }

  function closeMenu() {
    if (menu.hidden) return;
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  }

  function selectModel(id) {
    if (store.model === id) return;
    store.model = id;
    setMorphText(STRINGS.modelNames[id], true);
    updateDot();
    if (onChange) onChange(id);
  }

  btn.addEventListener("click", () => {
    if (menu.hidden) openMenu();
    else closeMenu();
  });

  btn.addEventListener("keydown", (e) => {
    if (menu.hidden && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      openMenu();
      return;
    }
    if (!menu.hidden) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % optionBtns.length;
        moveHighlight(optionBtns[activeIdx]);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + optionBtns.length) % optionBtns.length;
        moveHighlight(optionBtns[activeIdx]);
      } else if (e.key === "Enter") {
        e.preventDefault();
        selectModel(options[activeIdx]);
        closeMenu();
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeMenu();
      }
    }
  });

  document.addEventListener("click", (e) => {
    if (!menu.hidden && !btn.contains(e.target) && !menu.contains(e.target)) {
      closeMenu();
    }
  });

  setMorphText(STRINGS.modelNames[store.model], false);
  updateDot();

  return {
    refreshStatus() {
      updateDot();
      if (!menu.hidden) buildOptions();
    },
    isOpen: () => !menu.hidden,
    close: closeMenu,
  };
}
