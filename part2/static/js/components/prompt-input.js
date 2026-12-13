import { countWords, prefersReducedMotion } from "../format.js";
import { saveExplainMode, store } from "../state.js";
import { STRINGS } from "../strings.js";

const EXPLAIN_CYCLE = ["mati", "cepat", "lengkap"];

export function initPromptInput({ modelChip, onSubmit, onEscape }) {
  const form = document.getElementById("predict-form");
  const textarea = document.getElementById("comment-input");
  const explainBtn = document.getElementById("explain-chip-btn");
  const explainLabel = document.getElementById("explain-chip-label");
  const explainBars = document.getElementById("explain-bars-icon");
  const exampleBtn = document.getElementById("example-popover-btn");
  const examplePopover = document.getElementById("example-popover");
  const wordCounter = document.getElementById("word-counter");
  const submitBtn = document.getElementById("submit-btn");
  const submitBtnText = document.getElementById("submit-btn-text");
  const shortHint = document.getElementById("short-hint");
  const inlineError = document.getElementById("inline-error");
  const inlineErrorMsg = document.getElementById("inline-error-msg");
  const retryBtn = document.getElementById("retry-btn");

  let lastSubmitted = null;

  function syncHeight() {
    textarea.style.height = "auto";
    const next = Math.min(180, Math.max(88, textarea.scrollHeight));
    textarea.style.height = `${next}px`;
  }

  function expand() {
    form.classList.add("is-expanded");
  }

  function collapseIfEmpty() {
    // Kept expanded cleanly in the left sidebar column
  }

  function updateCounterAndButton() {
    const raw = textarea.value;
    const trimmed = raw.trim();
    const words = countWords(raw);
    wordCounter.textContent = raw.length > 900 ? `${raw.length}/1000 karakter` : `${words} kata`;
    shortHint.hidden = !(words > 0 && words < 3);
    submitBtn.disabled = !trimmed || Boolean(store.pending);
    submitBtnText.textContent = store.pending ? STRINGS.btnProcessing : STRINGS.btnSubmit;
  }

  function renderExplainChip() {
    explainLabel.textContent = STRINGS.explainLabels[store.explainMode];
    const lines = explainBars.querySelectorAll("line");
    const activeCount = store.explainMode === "mati" ? 0 : store.explainMode === "cepat" ? 2 : 3;
    lines.forEach((line, idx) => {
      line.style.opacity = idx < activeCount ? "1" : "0.28";
    });
  }

  function fillExample(text) {
    expand();
    if (!prefersReducedMotion()) {
      textarea.style.opacity = "0";
      textarea.value = text;
      syncHeight();
      updateCounterAndButton();
      requestAnimationFrame(() => {
        textarea.style.opacity = "1";
      });
    } else {
      textarea.value = text;
      syncHeight();
      updateCounterAndButton();
    }
    textarea.focus();
    const card = form.closest(".bolt-composer-card");
    if (card && !prefersReducedMotion()) {
      card.classList.remove("is-filled-pulse");
      void card.offsetWidth;
      card.classList.add("is-filled-pulse");
    }
  }

  function openExamplePopover() {
    if (!store.examples) return;
    examplePopover.replaceChildren();
    for (const label of Object.keys(store.examples.per_label)) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "popover-example-btn";
      b.textContent = label;
      b.addEventListener("click", () => {
        const list = store.examples.per_label[label];
        const sample = list[Math.floor(Math.random() * list.length)];
        closeExamplePopover();
        fillExample(sample);
      });
      examplePopover.appendChild(b);
    }
    if (store.examples.low_confidence_example) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "popover-example-btn";
      b.textContent = "Contoh ragu";
      b.addEventListener("click", () => {
        closeExamplePopover();
        fillExample(store.examples.low_confidence_example);
      });
      examplePopover.appendChild(b);
    }
    examplePopover.hidden = false;
    exampleBtn.setAttribute("aria-expanded", "true");
  }

  function closeExamplePopover() {
    if (examplePopover.hidden) return;
    examplePopover.hidden = true;
    exampleBtn.setAttribute("aria-expanded", "false");
  }

  textarea.addEventListener("focus", expand);
  form.addEventListener("click", (e) => {
    if (e.target === form) {
      expand();
      textarea.focus();
    const card = form.closest(".bolt-composer-card");
    if (card && !prefersReducedMotion()) {
      card.classList.remove("is-filled-pulse");
      void card.offsetWidth;
      card.classList.add("is-filled-pulse");
    }
    }
  });

  form.addEventListener("focusout", () => {
    setTimeout(() => {
      if (!form.contains(document.activeElement)) {
        collapseIfEmpty();
      }
    }, 0);
  });

  textarea.addEventListener("input", () => {
    expand();
    syncHeight();
    updateCounterAndButton();
  });

  textarea.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" && (e.ctrlKey || e.metaKey)) || (e.key === "Enter" && !e.shiftKey)) {
      e.preventDefault();
      if (!submitBtn.disabled) form.requestSubmit();
    } else if (e.key === "Escape") {
      if (modelChip.isOpen()) {
        e.preventDefault();
        modelChip.close();
      } else if (!examplePopover.hidden) {
        e.preventDefault();
        closeExamplePopover();
      } else if (onEscape) {
        e.preventDefault();
        onEscape();
      }
    }
  });

  explainBtn.addEventListener("click", () => {
    const idx = EXPLAIN_CYCLE.indexOf(store.explainMode);
    store.explainMode = EXPLAIN_CYCLE[(idx + 1) % EXPLAIN_CYCLE.length];
    saveExplainMode(store.explainMode);
    renderExplainChip();
  });

  exampleBtn.addEventListener("click", () => {
    if (examplePopover.hidden) openExamplePopover();
    else closeExamplePopover();
  });

  document.addEventListener("click", (e) => {
    if (!examplePopover.hidden && !exampleBtn.contains(e.target) && !examplePopover.contains(e.target)) {
      closeExamplePopover();
    }
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = textarea.value.trim();
    if (!text || store.pending) return;
    lastSubmitted = { text, model: store.model, explainMode: store.explainMode };
    textarea.value = "";
    syncHeight();
    updateCounterAndButton();
    onSubmit(lastSubmitted);
  });

  retryBtn.addEventListener("click", () => {
    if (lastSubmitted && !store.pending) {
      onSubmit(lastSubmitted);
    }
  });

  renderExplainChip();
  updateCounterAndButton();

  return {
    fillExample,
    syncPending: updateCounterAndButton,
    syncExplainChip: renderExplainChip,
    showError(msg) {
      inlineErrorMsg.textContent = msg;
      inlineError.hidden = false;
    },
    clearError() {
      inlineError.hidden = true;
    },
  };
}
