import { ApiError, explainComment, fetchModels, predictComment } from "./api.js";
import { initHeroTyping } from "./components/hero-type.js";
import { initModelChip } from "./components/model-chip.js";
import { initPerformanceSection, renderHowItWorks } from "./components/performance.js";
import { initPromptInput } from "./components/prompt-input.js";
import {
  initConsoleOffscreenPause,
  initMarquee,
  initRevealObserver,
  initScrollProgress,
} from "./components/reveal.js";
import { renderTurnsList } from "./components/turn.js";
import { initThemeToggle } from "./components/theme.js";
import { store } from "./state.js";
import { STRINGS } from "./strings.js";

const emptyState = document.getElementById("empty-state");
const exampleChipsWrap = document.getElementById("example-chips");
const turnsList = document.getElementById("turns-list");
const clearBtn = document.getElementById("clear-btn");
const menuToggle = document.getElementById("menu-toggle");
const mobileDrawer = document.getElementById("mobile-drawer");
const splash = document.getElementById("muat");
const scrollProgress = document.getElementById("scroll-progress");
const navStatusText = document.getElementById("nav-status-text");
const themeToggle = document.getElementById("theme-toggle");
const epFab = document.getElementById("ep-fab");
const epFabDot = document.getElementById("ep-fab-dot");
const epPanel = document.getElementById("ep-panel");
const epMinBtn = document.getElementById("ep-min-btn");
const epHistoryWrap = document.getElementById("ep-history-wrap");
const epHistoryList = document.getElementById("ep-history-list");

const PANEL_STORAGE_KEY = "nlp_part2_panel_open";
const THEME_STORAGE_KEY = "nlp_part2_theme";

let activeController = null;
let modelChip = null;
let promptInput = null;

function loadPanelState() {
  try {
    const saved = localStorage.getItem(PANEL_STORAGE_KEY);
    if (saved === "1") return true;
    if (saved === "0") return false;
  } catch {
    // Ignore storage errors
  }
  return window.innerWidth >= 768;
}

function setPanelExpanded(expanded, { save = true } = {}) {
  if (!epPanel || !epFab) return;
  epPanel.classList.toggle("is-minimized", !expanded);
  epFab.hidden = expanded;
  epFab.setAttribute("aria-expanded", String(expanded));
  document.body.classList.toggle("panel-expanded", expanded);
  if (save) {
    try {
      localStorage.setItem(PANEL_STORAGE_KEY, expanded ? "1" : "0");
    } catch {
      // Ignore storage errors
    }
  }
}

function initTheme() {
  let theme = null;
  try {
    theme = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    // Ignore
  }
  if (!theme) {
    theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  document.documentElement.dataset.theme = theme;
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore
      }
    });
  }
}

function renderPanelHistory() {
  if (!epHistoryWrap || !epHistoryList) return;
  if (epFabDot) epFabDot.hidden = store.turns.length === 0;
  if (store.turns.length === 0) {
    epHistoryWrap.hidden = true;
    epHistoryList.replaceChildren();
    return;
  }
  epHistoryWrap.hidden = false;
  epHistoryList.replaceChildren();
  [...store.turns].reverse().forEach((turn) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ep-history-item";
    const top = document.createElement("div");
    top.className = "ep-history-top";
    const lbl = document.createElement("span");
    lbl.textContent = turn.predict ? turn.predict.label : "Memproses...";
    const prob = document.createElement("span");
    prob.textContent = turn.predict ? `${(turn.predict.prob * 100).toFixed(1).replace(".", ",")}%` : "";
    top.append(lbl, prob);

    const txt = document.createElement("div");
    txt.className = "ep-history-text";
    txt.textContent = turn.text;

    btn.append(top, txt);
    btn.addEventListener("click", () => {
      store.turns.forEach((t) => {
        if (t.predict) t.collapsed = t.id !== turn.id;
      });
      renderConsole();
      document.getElementById("coba")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    epHistoryList.appendChild(btn);
  });
}

function initPanelVisibilityObserver() {
  const hiddenTargets = [document.getElementById("tim"), document.querySelector(".footer")].filter(Boolean);
  if (!("IntersectionObserver" in window) || hiddenTargets.length === 0) return;

  const visibleSet = new Set();
  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visibleSet.add(entry.target);
        else visibleSet.delete(entry.target);
      });
      document.body.classList.toggle("panel-out-of-scope", visibleSet.size > 0);
    },
    { threshold: 0.05 }
  );
  hiddenTargets.forEach((el) => obs.observe(el));
}

function updateStatusModel(modelId) {
  const el = document.getElementById("status-model");
  if (el) el.textContent = STRINGS.modelNames[modelId] || modelId;
}

function updateStatusFromModels(modelsRes) {
  const deviceEl = document.getElementById("status-device");
  const thresholdEl = document.getElementById("status-threshold");
  const labelsEl = document.getElementById("status-labels");

  if (deviceEl) {
    deviceEl.textContent = (modelsRes.device || "cpu").toUpperCase();
  }
  if (thresholdEl) {
    const threshold = typeof modelsRes.threshold === "number" ? modelsRes.threshold : store.threshold;
    thresholdEl.textContent = `${Math.round(threshold * 100)}%`;
  }
  if (labelsEl) {
    const count = Array.isArray(modelsRes.labels) ? modelsRes.labels.length : 5;
    labelsEl.textContent = String(count);
  }
}

function renderConsole() {
  emptyState.hidden = store.turns.length > 0;
  renderTurnsList(turnsList, store.turns, {
    onRetryExplain: (turn) => runExplainForTurn(turn),
    onToggleCollapse: (turnId) => {
      const target = store.turns.find((t) => t.id === turnId);
      if (target) {
        target.collapsed = !target.collapsed;
        target._justExpanded = !target.collapsed;
        renderConsole();
      }
    },
  });
  renderPanelHistory();
}

async function runExplainForTurn(turn) {
  if (!turn.predict || store.explainMode === "mati") {
    turn.status = "done";
    renderConsole();
    return;
  }
  const controller = new AbortController();
  activeController = controller;
  turn.status = "explaining";
  turn.explainError = false;
  renderConsole();

  const maxWords = store.explainLimits[store.explainMode] || 40;
  try {
    turn.explain = await explainComment(turn.text, turn.model, maxWords, controller.signal);
    turn.status = "done";
  } catch (err) {
    if (err.name === "AbortError") return;
    turn.explainError = true;
    turn.status = "done";
  } finally {
    if (activeController === controller) activeController = null;
    renderConsole();
  }
}

async function handleSubmit({ text, model, explainMode }) {
  promptInput.clearError();
  if (activeController) activeController.abort();

  if (window.innerWidth < 768) {
    setPanelExpanded(false, { save: false });
  }

  const controller = new AbortController();
  activeController = controller;

  const turnId = Date.now() + Math.random();
  store.pending = turnId;
  promptInput.syncPending();

  // Collapse older turns when a new turn begins
  store.turns.forEach((t) => {
    if (t.predict) t.collapsed = true;
  });

  const turn = {
    id: turnId,
    text,
    model,
    status: "predicting",
    loadingModel: false,
    predict: null,
    explain: null,
    explainError: false,
    collapsed: false,
  };
  store.turns.push(turn);
  if (store.turns.length > 20) store.turns.shift();
  renderConsole();

  try {
    const pred = await predictComment(text, model, controller.signal);
    if (store.pending !== turnId) return;
    turn.predict = pred;
    turn.loadingModel = false;

    if (explainMode === "mati") {
      turn.status = "done";
      store.pending = null;
      promptInput.syncPending();
      renderConsole();
      return;
    }

    turn.status = "explaining";
    store.pending = null;
    promptInput.syncPending();
    renderConsole();

    const maxWords = store.explainLimits[explainMode] || 40;
    try {
      const exp = await explainComment(text, model, maxWords, controller.signal);
      if (turn.id === turnId) turn.explain = exp;
    } catch (expErr) {
      if (expErr.name !== "AbortError") turn.explainError = true;
    }
    turn.status = "done";
    renderConsole();
  } catch (err) {
    if (err.name === "AbortError") return;
    if (err instanceof ApiError && err.code === "MODEL_LOADING") {
      turn.loadingModel = true;
      renderConsole();
      setTimeout(() => {
        if (store.pending === turnId) {
          store.turns = store.turns.filter((t) => t.id !== turnId);
          store.pending = null;
          handleSubmit({ text, model, explainMode });
        }
      }, err.retryAfterMs);
      return;
    }
    store.turns = store.turns.filter((t) => t.id !== turnId);
    store.pending = null;
    promptInput.syncPending();
    renderConsole();
    promptInput.showError(err.message || STRINGS.genericError);
  } finally {
    if (activeController === controller) {
      activeController = null;
    }
  }
}

function initTopbarNavigation() {
  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener("click", () => {
      const open = mobileDrawer.hidden;
      mobileDrawer.hidden = !open;
      menuToggle.setAttribute("aria-expanded", String(open));
    });
    mobileDrawer.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        mobileDrawer.hidden = true;
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  const navLinks = document.querySelectorAll(".topbar-nav a");
  const sections = ["coba", "cara-kerja", "performa", "tim"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            navLinks.forEach((a) => {
              a.classList.toggle("is-active", a.getAttribute("href") === `#${id}`);
            });
          }
        });
      },
      { rootMargin: "-40% 0px -50% 0px" }
    );
    sections.forEach((sec) => obs.observe(sec));
  }

  if (scrollProgress) {
    const updateProgress = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      scrollProgress.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    window.addEventListener("scroll", updateProgress, { passive: true });
    updateProgress();
  }
}

function openSplashDoors(startTime) {
  if (!splash) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const minShowMs = reduced ? 150 : 1850;
  const waitMs = Math.max(0, minShowMs - (performance.now() - startTime));
  setTimeout(() => {
    splash.dataset.tahap = "buka";
    splash.setAttribute("aria-hidden", "true");
    setTimeout(() => {
      splash.hidden = true;
    }, 1250);
  }, waitMs);
}

async function init() {
  const startTime = performance.now();
  initTheme();
  modelChip = initModelChip();
  promptInput = initPromptInput({
    modelChip,
    onSubmit: handleSubmit,
    onEscape: () => setPanelExpanded(false),
  });
  setPanelExpanded(loadPanelState(), { save: false });
  initTopbarNavigation();
  initConsoleOffscreenPause();
  initPanelVisibilityObserver();

  if (epFab) {
    epFab.addEventListener("click", () => {
      setPanelExpanded(true);
      document.getElementById("comment-input")?.focus();
    });
  }
  if (epMinBtn) {
    epMinBtn.addEventListener("click", () => setPanelExpanded(false));
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && epPanel && !epPanel.classList.contains("is-minimized")) {
      setPanelExpanded(false);
    }
  });

  clearBtn.addEventListener("click", () => {
    if (activeController) activeController.abort();
    store.turns = [];
    store.pending = null;
    promptInput.clearError();
    promptInput.syncPending();
    renderConsole();
  });

  try {
    const [modelsRes, examplesRes, metricsRes] = await Promise.all([
      fetchModels(),
      fetch("/static/data/examples.json").then((r) => r.json()),
      fetch("/static/data/metrics.json").then((r) => r.json()),
    ]);

    store.device = modelsRes.device || "cpu";
    store.threshold = modelsRes.threshold ?? 0.60;
    if (modelsRes.explain_limits) store.explainLimits = modelsRes.explain_limits;
    (modelsRes.models || []).forEach((m) => {
      store.models[m.id] = m;
    });

    if (navStatusText) {
      const devLabel = store.device === "cuda" ? "GPU" : "CPU";
      navStatusText.textContent = modelsRes.fake_mode
        ? "Mode Uji"
        : `${devLabel} · Siap`;
    }

    updateStatusFromModels(modelsRes);
    updateStatusModel(store.model);

    if (!store.hasSavedExplainMode) {
      store.explainMode = store.device === "cuda" ? "lengkap" : "cepat";
      promptInput.syncExplainChip();
    }
    modelChip.refreshStatus();

    store.examples = examplesRes;
    store.metrics = metricsRes;

    exampleChipsWrap.replaceChildren();
    Object.keys(examplesRes.per_label || {}).forEach((label, idx) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "example-chip";
      chip.style.setProperty("--chip-delay", `${idx * 45}ms`);
      chip.textContent = label;
      chip.addEventListener("click", () => {
        const list = examplesRes.per_label[label];
        const sample = list[Math.floor(Math.random() * list.length)];
        promptInput.fillExample(sample);
      });
      exampleChipsWrap.appendChild(chip);
    });

    renderHowItWorks(examplesRes);
    initPerformanceSection(metricsRes);
  } catch {
    // Keep UI usable even if static/data fetch fails
  }

  initRevealObserver();
  renderConsole();
  openSplashDoors(startTime);
}

init();
