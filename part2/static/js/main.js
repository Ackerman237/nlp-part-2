import { ApiError, explainComment, fetchModels, predictComment } from "./api.js";
import { prefersReducedMotion } from "./format.js";
import { initHeroTyping } from "./components/hero-type.js";
import { initModelChip } from "./components/model-chip.js";
import { initPerformanceSection, renderHowItWorks, renderModelErrors } from "./components/performance.js";
import { initPromptInput } from "./components/prompt-input.js";
import {
  initConsoleOffscreenPause,
  initMarquee,
  initRevealObserver,
  initScrollProgress,
} from "./components/reveal.js";
import { initIntro } from "./components/intro.js";
import { initDatasetSection } from "./components/dataset.js";
import { initScrollDepth } from "./components/scroll-depth.js";
import { renderTurnsList } from "./components/turn.js";
import { createExplainBlock } from "./components/wordcloud.js";
import { store } from "./state.js";
import { STRINGS } from "./strings.js";

const emptyState = document.getElementById("empty-state");
const exampleChipsWrap = document.getElementById("example-chips");
const turnsList = document.getElementById("turns-list");
const clearBtn = document.getElementById("clear-btn");
const menuToggle = document.getElementById("menu-toggle");
const mobileDrawer = document.getElementById("mobile-drawer");
const scrollProgress = document.getElementById("scroll-progress");
const navStatusText = document.getElementById("nav-status-text");
const themeToggle = document.getElementById("theme-toggle");
const epFab = document.getElementById("ep-fab");
const epFabDot = document.getElementById("ep-fab-dot");
const epPanel = document.getElementById("ep-panel");
const epMinBtn = document.getElementById("ep-min-btn");
const epHistoryWrap = document.getElementById("ep-history-wrap");
const epHistoryList = document.getElementById("ep-history-list");
const emptyExampleChipsWrap = document.getElementById("empty-example-chips");
const emptyWriteBtn = document.getElementById("empty-write-btn");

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
  return window.innerWidth >= 1280;
}

function setPanelExpanded(expanded, { save = true } = {}) {
  if (!epPanel || !epFab) return;
  const outOfScope = document.body.classList.contains("panel-out-of-scope");
  epPanel.classList.toggle("is-minimized", !expanded);
  epPanel.inert = outOfScope || !expanded;
  epFab.hidden = expanded;
  epFab.inert = outOfScope || expanded;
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

function openPanelAndFocus() {
  setPanelExpanded(true);
  document.getElementById("coba")?.scrollIntoView({
    behavior: prefersReducedMotion() ? "auto" : "smooth",
    block: "start",
  });
  setTimeout(() => {
    document.getElementById("comment-input")?.focus();
  }, 60);
}

function initTheme() {
  try {
    localStorage.removeItem(THEME_STORAGE_KEY);
    sessionStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // Ignore
  }
  const params = new URLSearchParams(window.location.search);
  const paramTheme = params.get("theme");
  let theme = paramTheme === "dark" || paramTheme === "light" ? paramTheme : null;
  if (!theme) {
    const jamRaw = params.get("jam");
    const h =
      jamRaw !== null && jamRaw !== "" && !Number.isNaN(Number(jamRaw))
        ? ((Number(jamRaw) % 24) + 24) % 24
        : new Date().getHours() + new Date().getMinutes() / 60;
    theme = h >= 6 && h < 18 ? "light" : "dark";
  }
  document.documentElement.dataset.theme = theme;
  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("sky:toggle-theme"));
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
    lbl.textContent = turn.predict
      ? turn.predict.label
      : turn.status === "out_of_domain"
        ? "Di Luar Topik"
        : "Memproses...";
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
      const outOfScope = visibleSet.size > 0;
      document.body.classList.toggle("panel-out-of-scope", outOfScope);
      const isExpanded = document.body.classList.contains("panel-expanded");
      if (epPanel) epPanel.inert = outOfScope || !isExpanded;
      if (epFab) epFab.inert = outOfScope || isExpanded;
    },
    { threshold: 0.05 }
  );
  hiddenTargets.forEach((el) => obs.observe(el));
}

function renderConsole() {
  const isBolt = Boolean(document.querySelector(".bolt-process-section"));
  const resultsStage = document.getElementById("results-stage");
  if (emptyState) emptyState.hidden = isBolt || store.turns.length > 0;
  if (resultsStage && isBolt) resultsStage.hidden = store.turns.length === 0;
  if (clearBtn) clearBtn.hidden = store.turns.length === 0;
  renderTurnsList(turnsList, store.turns, {
    onRetryExplain: (turn) => runExplainForTurn(turn),
    onRetryTurn: (turn) => {
      store.turns = store.turns.filter((t) => t.id !== turn.id);
      handleSubmit({ text: turn.text, model: turn.model, explainMode: store.explainMode });
    },
    onToggleCollapse: (turnId) => {
      const target = store.turns.find((t) => t.id === turnId);
      if (target) {
        target.collapsed = !target.collapsed;
        target._justExpanded = !target.collapsed;
        renderConsole();
        turnsList.querySelector(`[data-turn="${turnId}"] .turn-collapsed-bar`)?.focus();
      }
    },
  });
  renderPanelHistory();
}

async function runExplainForTurn(turn) {
  if (!turn.predict || store.explainMode === "mati") {
    turn.status = "done";
    const turnEl = turnsList?.querySelector(`[data-turn="${turnId}"]`);
    const skel = turnEl?.querySelector(".explain-block[data-has-loader]");
    if (skel && turn.explain) {
      if (typeof skel._destroyLoader === "function") skel._destroyLoader();
      turn._explainAnimated = true;
      skel.replaceWith(createExplainBlock(turn.explain, { animate: true }));
      renderPanelHistory();
    } else {
      renderConsole();
    }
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

async function handleSubmit({ text, model, explainMode, retryCount = 0 }) {
  promptInput.clearError();
  if (activeController) activeController.abort();

  if (window.innerWidth < 1280) {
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
  turnsList.lastElementChild?.scrollIntoView({
    behavior: prefersReducedMotion() ? "auto" : "smooth",
    block: "start",
  });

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
    const turnEl = turnsList?.querySelector(`[data-turn="${turnId}"]`);
    const skel = turnEl?.querySelector(".explain-block[data-has-loader]");
    if (skel && turn.explain) {
      if (typeof skel._destroyLoader === "function") skel._destroyLoader();
      turn._explainAnimated = true;
      skel.replaceWith(createExplainBlock(turn.explain, { animate: true }));
      renderPanelHistory();
    } else {
      renderConsole();
    }
  } catch (err) {
    if (err.name === "AbortError") return;
    if (err instanceof ApiError && err.code === "MODEL_LOADING" && retryCount < 10) {
      turn.loadingModel = true;
      renderConsole();
      setTimeout(() => {
        if (store.pending === turnId) {
          store.turns = store.turns.filter((t) => t.id !== turnId);
          store.pending = null;
          handleSubmit({ text, model, explainMode, retryCount: retryCount + 1 });
        }
      }, err.retryAfterMs);
      return;
    }
    if (err instanceof ApiError && err.code === "OUT_OF_DOMAIN") {
      turn.status = "out_of_domain";
      turn.errorMessage = err.message;
      store.pending = null;
      promptInput.syncPending();
      renderConsole();
      turnsList.lastElementChild?.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
      return;
    }
    turn.status = "error";
    turn.errorMessage = err.message || STRINGS.genericError;
    store.pending = null;
    promptInput.syncPending();
    renderConsole();
    promptInput.showError(err.message || STRINGS.genericError);
    turnsList.lastElementChild?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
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
  const sections = ["muat", "cara-kerja", "coba", "performa", "keliru", "dataset"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  const syncActiveNav = (y) => {
    if (!sections.length || !navLinks.length) return;
    let activeId = sections[0].id;
    if (y > 80) {
      for (let i = 0; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top <= 180) {
          activeId = sections[i].id;
        }
      }
    }
    const targetHref = activeId === "muat" ? "#top" : `#${activeId}`;
    navLinks.forEach((a) => {
      a.classList.toggle("is-active", a.getAttribute("href") === targetHref);
    });
  };

  const topbar = document.querySelector(".topbar");
  const introSection = document.getElementById("muat");
  const reduceMotion = prefersReducedMotion();

  let targetY = window.scrollY;
  let currentY = targetY;
  let rafId = 0;

  const applyScrollEffects = (y) => {
    syncActiveNav(y);
    if (topbar) {
      const navRatio = Math.min(Math.max(y / 180, 0), 1);
      topbar.style.setProperty("--nav-bg-alpha", (navRatio * 0.92).toFixed(3));
      topbar.style.setProperty("--nav-blur", `${(navRatio * 12).toFixed(1)}px`);
      topbar.style.setProperty("--nav-border-alpha", navRatio.toFixed(3));
      topbar.classList.toggle("is-solid", navRatio > 0.05);
    }
    if (scrollProgress) {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 0;
      scrollProgress.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
    if (!reduceMotion && introSection) {
      const introH = introSection.offsetHeight || window.innerHeight;
      const p = Math.min(Math.max(y / (introH * 0.85), 0), 1);
      const introStage = introSection.querySelector(".intro-stage");
      const introCrowd = introSection.querySelector(".intro-crowd");
      const introOrb = introSection.querySelector(".intro-glow-orb");
      const introHint = introSection.querySelector(".intro-footer-hint");

      if (introStage) {
        const stageOpacity = Math.max(0, 1 - p * 1.25);
        introStage.style.opacity = stageOpacity.toFixed(3);
        introStage.style.transform = `translate3d(0, ${(-p * 36).toFixed(1)}px, 0) scale(${(1 - p * 0.12).toFixed(4)})`;
      }
      if (introCrowd) {
        const crowdOpacity = Math.max(0, 1 - p * 1.1);
        introCrowd.style.opacity = crowdOpacity.toFixed(3);
        introCrowd.style.transform = `translate3d(0, ${(p * 24).toFixed(1)}px, 0) scale(${(1 - p * 0.16).toFixed(4)})`;
      }
      if (introOrb) {
        introOrb.style.opacity = String((Math.max(0, 1 - p) * 0.16).toFixed(3));
      }
      if (introHint) {
        introHint.style.opacity = String(Math.max(0, 1 - p * 2.4).toFixed(3));
      }
    }
  };

  const tickScroll = () => {
    currentY += (targetY - currentY) * 0.16;
    if (Math.abs(targetY - currentY) < 0.35) {
      currentY = targetY;
      applyScrollEffects(currentY);
      rafId = 0;
      return;
    }
    applyScrollEffects(currentY);
    rafId = window.requestAnimationFrame(tickScroll);
  };

  const onScroll = () => {
    targetY = window.scrollY;
    if (reduceMotion) {
      applyScrollEffects(targetY);
      return;
    }
    if (!rafId) {
      rafId = window.requestAnimationFrame(tickScroll);
    }
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  applyScrollEffects(window.scrollY);
}

async function init() {
  initTheme();
  initScrollProgress();
  initMarquee();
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
    epFab.addEventListener("click", () => openPanelAndFocus());
  }
  if (epMinBtn) {
    epMinBtn.addEventListener("click", () => setPanelExpanded(false));
  }
  if (emptyWriteBtn) {
    emptyWriteBtn.addEventListener("click", () => openPanelAndFocus());
  }
  document.querySelectorAll(".nav-cta, .hero-cta").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      openPanelAndFocus();
    });
  });
  document.addEventListener("keydown", (e) => {
    const introOpen = document.getElementById("muat")?.hidden === false;
    if (!introOpen && !e.defaultPrevented && e.key === "Escape" && epPanel && !epPanel.classList.contains("is-minimized")) {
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

  function mountHeroVisuals() {
    initHeroTyping();
  }

  const introCtrl = initIntro({
    examples: store.examples,
    onClose: mountHeroVisuals,
    onShortcut: (text) => {
      if (!text) return;
      promptInput.fillExample(text);
      handleSubmit({ text, model: store.model, explainMode: store.explainMode });
    },
  });

  try {
    const [modelsRes, examplesRes, metricsRes, errorsRes] = await Promise.all([
      fetchModels(),
      fetch("/static/data/examples.json").then((r) => r.json()),
      fetch("/static/data/metrics.json").then((r) => r.json()),
      fetch("/static/data/errors.json").then((r) => r.json()).catch(() => null),
    ]);

    introCtrl?.updateExamples(examplesRes);
    initDatasetSection(examplesRes, (text) => {
      if (!text) return;
      promptInput.fillExample(text);
      document.getElementById("coba")?.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
      handleSubmit({ text, model: store.model, explainMode: store.explainMode });
    });

    store.device = modelsRes.device || "cpu";
    store.threshold = modelsRes.threshold ?? 0.60;
    if (modelsRes.explain_limits) store.explainLimits = modelsRes.explain_limits;
    (modelsRes.models || []).forEach((m) => {
      store.models[m.id] = m;
    });

    if (navStatusText) {
      const devLabel = store.device === "cuda" ? "GPU" : "CPU";
      const allReady = (modelsRes.models || []).every((m) => m.ready);
      navStatusText.textContent = modelsRes.fake_mode
        ? "Mode Uji"
        : allReady
          ? `${devLabel} · Siap`
          : "Memuat model...";
    }

    if (!store.hasSavedExplainMode) {
      store.explainMode = store.device === "cuda" ? "lengkap" : "cepat";
      promptInput.syncExplainChip();
    }
    modelChip.refreshStatus();

    store.examples = examplesRes;
    store.metrics = metricsRes;

    if (exampleChipsWrap) {
      exampleChipsWrap.replaceChildren();
    }
    if (emptyExampleChipsWrap) emptyExampleChipsWrap.replaceChildren();
    const labelKeys = Object.keys(examplesRes.per_label || {});
    labelKeys.forEach((label, idx) => {
      const makeChip = () => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "example-chip";
        chip.style.setProperty("--chip-delay", `${idx * 45}ms`);
        chip.textContent = label;
        chip.addEventListener("click", () => {
          const list = examplesRes.per_label[label];
          const sample = list[Math.floor(Math.random() * list.length)];
          setPanelExpanded(true);
          promptInput.fillExample(sample);
        });
        return chip;
      };
      if (exampleChipsWrap) exampleChipsWrap.appendChild(makeChip());
      if (emptyExampleChipsWrap) emptyExampleChipsWrap.appendChild(makeChip());
    });

    if (examplesRes.low_confidence_example) {
      const makeRaguChip = () => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "example-chip";
        chip.style.setProperty("--chip-delay", `${labelKeys.length * 45}ms`);
        chip.textContent = "Contoh ragu";
        chip.addEventListener("click", () => {
          setPanelExpanded(true);
          promptInput.fillExample(examplesRes.low_confidence_example);
        });
        return chip;
      };
      if (exampleChipsWrap) exampleChipsWrap.appendChild(makeRaguChip());
      if (emptyExampleChipsWrap) emptyExampleChipsWrap.appendChild(makeRaguChip());
    }

    renderHowItWorks(examplesRes);
    initPerformanceSection(metricsRes);
    if (errorsRes) {
      renderModelErrors(errorsRes, (sampleText) => {
        promptInput.fillExample(sampleText);
        document.getElementById("coba")?.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "start",
        });
      });
    }
  } catch {
    // Keep UI usable even if static/data fetch fails
  }

  initScrollDepth();
  initRevealObserver();
  renderConsole();
}

init();
