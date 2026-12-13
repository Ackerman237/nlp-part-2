import { formatDecimalId, formatMetric, formatPercent, prefersReducedMotion } from "../format.js";
import { createSlidingNumber, updateSlidingNumber } from "./sliding-number.js";
import { createStampSlam, resolveStampTone } from "./stamp-slam.js";

const SHORT_LABELS = {
  Infrastruktur: "Infras.",
  Kesehatan: "Keseh.",
  "Pelayanan Administrasi": "Admin.",
  Pendidikan: "Pend.",
  "Transportasi Publik": "Transp.",
};

const HW_STOPWORDS = new Set([
  "yang", "dan", "di", "ke", "dari", "untuk", "ini", "itu", "bisa", "juga",
  "sudah", "belum", "tidak", "gak", "aja", "kok", "nya", "yg", "pas", "kalo",
  "mau", "ada", "hal", "atau", "apa", "dengan", "pada", "dalam", "saya", "aku",
  "kami", "kita", "kak", "mohon", "terima", "kasih", "buat", "jadi", "akan",
]);

function extractSimpleTokens(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !HW_STOPWORDS.has(w));
}

function buildHighlightedQuote(text, keywords) {
  const frag = document.createDocumentFragment();
  frag.append("“");
  const safeKeys = (keywords || []).filter(Boolean).slice(0, 2);
  if (!safeKeys.length) {
    frag.append(text);
  } else {
    const escaped = safeKeys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const rx = new RegExp(`(${escaped.join("|")})`, "gi");
    const parts = String(text).split(rx);
    parts.forEach((part) => {
      if (safeKeys.some((k) => k.toLowerCase() === part.toLowerCase())) {
        const mark = document.createElement("mark");
        mark.className = "hw-mark";
        mark.textContent = part;
        frag.appendChild(mark);
      } else if (part) {
        frag.append(part);
      }
    });
  }
  frag.append("”");
  return frag;
}

function buildHowItWorksPool(examples) {
  const hw = examples.how_it_works;
  const allLabels = Object.keys(examples.per_label || {});
  const pool = [
    {
      text: hw.text,
      tokens: hw.tokens || [],
      keywords: ["jalan", "rusak"],
      probs: hw.probs || [],
      label: hw.label,
    },
  ];
  allLabels.forEach((lbl) => {
    const others = allLabels.filter((x) => x !== lbl);
    (examples.per_label[lbl] || []).forEach((txt, idx) => {
      if (txt === hw.text && idx === 0) return;
      const toks = extractSimpleTokens(txt);
      const kw = toks.slice(0, 2);
      pool.push({
        text: txt,
        tokens: toks,
        keywords: kw,
        probs: [
          { label: lbl, prob: 0.964 },
          { label: others[0] || "Pendidikan", prob: 0.021 },
          { label: others[1] || "Kesehatan", prob: 0.015 },
        ],
        label: lbl,
      });
    });
  });
  return pool;
}

export function renderHowItWorks(examples) {
  const grid = document.getElementById("how-it-works-grid");
  const section = document.getElementById("cara-kerja");
  if (!grid || !examples?.how_it_works) return;

  const pool = buildHowItWorksPool(examples);
  let lastIndex = -1;
  let timers = [];
  let hasStarted = false;

  function clearTimers() {
    while (timers.length) window.clearTimeout(timers.pop());
  }

  function pickNextItem() {
    if (pool.length <= 1) return pool[0];
    let idx = Math.floor(Math.random() * pool.length);
    if (idx === lastIndex) idx = (idx + 1) % pool.length;
    lastIndex = idx;
    return pool[idx];
  }

  function renderCycle(hwItem, { instant = false } = {}) {
    grid.replaceChildren();
    grid.style.setProperty("--pipe-step", "0");

    const track = document.createElement("div");
    track.className = "pipeline-track";
    track.setAttribute("aria-hidden", "true");
    const trackFill = document.createElement("div");
    trackFill.className = "pipeline-track-fill";
    const dot = document.createElement("div");
    dot.className = "pipeline-dot";
    track.append(trackFill, dot);
    grid.appendChild(track);

    const rawTokens = hwItem.tokens || [];
    const shownTokens = rawTokens.slice(0, 8);
    const hasMoreTokens = rawTokens.length > shownTokens.length;
    let stampSlot = null;

    const steps = [
      {
        num: "01",
        title: "Teks masuk",
        desc: "Komentar warga diterima apa adanya tanpa mengubah makna.",
        renderSample() {
          const box = document.createElement("div");
          box.className = "step-sample step-quote-sample";
          box.appendChild(buildHighlightedQuote(hwItem.text, hwItem.keywords));
          return box;
        },
      },
      {
        num: "02",
        title: "Praproses Bi-LSTM",
        desc: "Teks dibersihkan dan dipecah menjadi token kata. IndoBERT memakai teks hampir utuh.",
        renderSample() {
          const box = document.createElement("div");
          box.className = "step-sample token-list";
          shownTokens.forEach((tok, idx) => {
            const chip = document.createElement("span");
            chip.className = "token-chip pipeline-tok";
            chip.style.setProperty("--tok-delay", `${idx * 80}ms`);
            chip.textContent = tok;
            box.appendChild(chip);
          });
          if (hasMoreTokens) {
            const ell = document.createElement("span");
            ell.className = "token-chip token-ellipsis pipeline-tok";
            ell.style.setProperty("--tok-delay", `${shownTokens.length * 80}ms`);
            ell.textContent = "…";
            box.appendChild(ell);
          }
          return box;
        },
      },
      {
        num: "03",
        title: "Model",
        desc: "Model menghitung probabilitas untuk kelima bidang.",
        renderSample() {
          const box = document.createElement("div");
          box.className = "step-sample mini-scores";
          (hwItem.probs || []).slice(0, 3).forEach((p, idx) => {
            const row = document.createElement("div");
            row.className = "mini-score-item";
            const top = document.createElement("div");
            top.className = "mini-score-row";
            const l = document.createElement("span");
            l.textContent = p.label;
            const v = document.createElement("strong");
            v.textContent = formatPercent(p.prob, 1);
            top.append(l, v);

            const barTrack = document.createElement("div");
            barTrack.className = "mini-score-bar-track";
            const barFill = document.createElement("div");
            barFill.className = `mini-score-bar-fill ${idx === 0 ? "is-top" : ""}`;
            const widthPct = Math.max(2, p.prob * 100);
            barFill.style.width = `${widthPct.toFixed(1)}%`;
            barFill.style.setProperty("--bar-delay", `${idx * 140}ms`);
            barTrack.appendChild(barFill);

            row.append(top, barTrack);
            box.appendChild(row);
          });
          return box;
        },
      },
      {
        num: "04",
        title: "Label",
        desc: "Kelas dengan skor tertinggi dipilih dan diperiksa ambang 60%.",
        renderSample() {
          const box = document.createElement("div");
          box.className = "step-sample step-final-box";
          stampSlot = box;
          return box;
        },
      },
    ];

    const cards = [];
    const numBtns = [];
    steps.forEach((s, idx) => {
      const card = document.createElement("div");
      card.className = "step-card pipeline-card";
      card.dataset.stage = String(idx);

      const numBtn = document.createElement("button");
      numBtn.type = "button";
      numBtn.className = "step-num step-num-btn";
      numBtn.textContent = s.num;
      numBtn.setAttribute("aria-label", `Lompat ke tahap ${s.num}: ${s.title}`);

      const title = document.createElement("h3");
      title.className = "step-title";
      title.textContent = s.title;
      const desc = document.createElement("p");
      desc.className = "step-desc";
      desc.textContent = s.desc;
      card.append(numBtn, title, desc, s.renderSample());
      grid.appendChild(card);
      cards.push(card);
      numBtns.push(numBtn);
    });

    function mountStageStamp(animateStamp) {
      if (!stampSlot || stampSlot.childElementCount > 0) return;
      stampSlot.appendChild(
        createStampSlam({
          title: hwItem.label.toUpperCase(),
          sub: "TERKLASIFIKASI",
          tone: resolveStampTone(hwItem.label),
          animate: animateStamp,
        })
      );
    }

    function applyStage(stageIdx, { isInstant = false } = {}) {
      grid.style.setProperty("--pipe-step", String(stageIdx));
      grid.classList.toggle("is-instant", isInstant);
      grid.classList.toggle("is-complete", stageIdx >= 3);
      cards.forEach((c, i) => {
        c.classList.toggle("is-reached", i <= stageIdx);
        c.classList.toggle("is-current", i === stageIdx);
      });
      numBtns.forEach((b, i) => {
        b.setAttribute("aria-current", i === stageIdx ? "step" : "false");
      });
      if (stageIdx >= 3) {
        mountStageStamp(!isInstant);
      }
    }

    numBtns.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        clearTimers();
        applyStage(idx, { isInstant: prefersReducedMotion() });
      });
    });

    if (instant || prefersReducedMotion()) {
      applyStage(3, { isInstant: true });
      return;
    }

    grid.classList.remove("is-complete", "is-instant");
    void grid.offsetWidth;
    applyStage(0);
    timers.push(window.setTimeout(() => applyStage(1), 1500));
    timers.push(window.setTimeout(() => applyStage(2), 3000));
    timers.push(window.setTimeout(() => applyStage(3), 5000));
    // Pause 2.5s at Stage 4 (5000ms + 2500ms = 7500ms) then loop with a new random comment
    timers.push(
      window.setTimeout(() => {
        renderCycle(pickNextItem());
      }, 7500)
    );
  }

  if (prefersReducedMotion()) {
    hasStarted = true;
    renderCycle(pool[0], { instant: true });
  } else if ("IntersectionObserver" in window && section) {
    renderCycle(pool[0], { instant: false });
    clearTimers();
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !hasStarted) {
          hasStarted = true;
          obs.disconnect();
          renderCycle(pickNextItem());
        }
      },
      { threshold: 0.4 }
    );
    obs.observe(section);
  } else {
    hasStarted = true;
    renderCycle(pool[0], { instant: true });
  }
}

export function initPerformanceSection(metrics) {
  const splitSummary = document.getElementById("split-summary");
  const metricsGrid = document.getElementById("perf-metrics-grid");
  const cmGrid = document.getElementById("confusion-matrix");
  const compareBody = document.getElementById("compare-tbody");
  const tabs = document.querySelectorAll(".perf-tab");
  const tabsWrap = document.querySelector(".perf-tabs");

  if (!metrics) return;

  if (splitSummary && metrics.split) {
    const s = metrics.split;
    splitSummary.textContent = `Split stratified: train ${s.train}, val ${s.val}, test ${s.test} (seed ${s.seed}, duplikat dibuang: ${s.duplicates_removed}).`;
  }

  const metricDefs = [
    { key: "accuracy", label: "Accuracy" },
    { key: "precision_macro", label: "Precision Macro" },
    { key: "recall_macro", label: "Recall Macro" },
    { key: "f1_macro", label: "F1 Macro" },
  ];

  const metricEls = {};
  metricsGrid.replaceChildren();
  metricDefs.forEach((def, idx) => {
    const card = document.createElement("div");
    card.className = "perf-metric-card";
    card.style.setProperty("--card-delay", `${idx * 120}ms`);
    const lbl = document.createElement("div");
    lbl.className = "label-caps";
    lbl.style.color = "var(--grey)";
    lbl.textContent = def.label;
    const valWrap = document.createElement("div");
    valWrap.className = "perf-metric-val";
    const sn = createSlidingNumber("0,0%", { animate: false });
    valWrap.appendChild(sn);
    card.append(lbl, valWrap);
    metricsGrid.appendChild(card);
    metricEls[def.key] = { card, wrap: valWrap, sn, value: "0,0%" };
  });

  // Tab indicator pill (FLIP-style movement)
  let tabPill = null;
  let pillReady = false;
  if (tabsWrap) {
    tabPill = document.createElement("span");
    tabPill.className = "perf-tab-pill";
    tabPill.setAttribute("aria-hidden", "true");
    tabsWrap.prepend(tabPill);
    tabsWrap.classList.add("has-pill");
  }

  function movePill(tab, animate = true) {
    if (!tabPill || !tab) return;
    const wrapRect = tabsWrap.getBoundingClientRect();
    const rect = tab.getBoundingClientRect();
    const shouldAnimate = animate && pillReady;
    if (!shouldAnimate) tabPill.style.transition = "none";
    tabPill.style.width = `${rect.width}px`;
    tabPill.style.height = `${rect.height}px`;
    tabPill.style.transform = `translate(${rect.left - wrapRect.left}px, ${rect.top - wrapRect.top}px)`;
    pillReady = true;
    if (!shouldAnimate) {
      requestAnimationFrame(() => {
        tabPill.style.transition = "";
      });
    }
  }

  const perfSection = document.getElementById("performa");
  const accBarsWrap = document.getElementById("perf-accuracy-bars");
  const maxErrorNote = document.getElementById("cm-max-error-note");
  const cellReadout = document.getElementById("cm-cell-readout");

  // Render 0%-based accuracy bars (IndoBERT, Part 1 SVM, Bi-LSTM)
  if (accBarsWrap) {
    accBarsWrap.replaceChildren();
    const barModels = ["indobert", "part1_retrained", "bilstm"];
    barModels.forEach((key, idx) => {
      const m = metrics.models?.[key];
      if (!m) return;
      const row = document.createElement("div");
      row.className = "perf-acc-row";
      const name = document.createElement("span");
      name.className = "perf-acc-name";
      name.textContent = key === "part1_retrained" ? "Part 1 SVM" : (m.name || key);
      const track = document.createElement("div");
      track.className = "perf-acc-track";
      const fill = document.createElement("div");
      fill.className = `perf-acc-fill ${key === "indobert" ? "is-top" : ""}`;
      fill.style.width = `${((m.accuracy || 0) * 100).toFixed(2)}%`;
      fill.style.setProperty("--bar-delay", `${800 + idx * 200}ms`);
      track.appendChild(fill);
      const val = document.createElement("span");
      val.className = "perf-acc-val";
      val.textContent = formatMetric(m.accuracy || 0, 2);
      row.append(name, track, val);
      accBarsWrap.appendChild(row);
    });
  }

  // Metric numbers, cards, matrix wave, and bars animate only the first time #performa is visible
  let metricsVisible = false;
  let initialMatrixAnimPending = true;
  const triggerInitialPerfEntrance = () => {
    if (metricsVisible) return;
    metricsVisible = true;
    perfSection?.classList.add("is-perf-visible");
    metricDefs.forEach((def) => {
      const item = metricEls[def.key];
      item.card?.classList.add("is-in");
      const fresh = createSlidingNumber(item.value, { animate: true });
      item.wrap.replaceChildren(fresh);
      item.sn = fresh;
    });
  };

  if (perfSection && "IntersectionObserver" in window && !prefersReducedMotion()) {
    const metricObs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          triggerInitialPerfEntrance();
          metricObs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    metricObs.observe(perfSection);
  } else {
    triggerInitialPerfEntrance();
    initialMatrixAnimPending = false;
  }

  // Persistent matrix cells so tab switch transitions colors 300ms without replaying entrance
  const matrixCells = [];
  const matrixRowHeads = [];
  const matrixColHeads = [];
  let matrixBuilt = false;

  function buildMatrixSkeleton(labels) {
    cmGrid.replaceChildren();
    const corner = document.createElement("div");
    corner.className = "cm-corner";
    corner.textContent = "Asli \\ Pred";
    cmGrid.appendChild(corner);

    labels.forEach((l) => {
      const ch = document.createElement("div");
      ch.className = "cm-col-head";
      ch.textContent = SHORT_LABELS[l] || l;
      ch.title = l;
      cmGrid.appendChild(ch);
      matrixColHeads.push(ch);
    });

    labels.forEach((rowLabel, rIdx) => {
      const rh = document.createElement("div");
      rh.className = "cm-row-head";
      rh.textContent = SHORT_LABELS[rowLabel] || rowLabel;
      rh.title = rowLabel;
      cmGrid.appendChild(rh);
      matrixRowHeads.push(rh);

      const rowCells = [];
      labels.forEach((colLabel, cIdx) => {
        const cell = document.createElement("div");
        cell.className = "cm-cell";
        cell.tabIndex = 0;
        cell.style.setProperty("--cm-delay", `${(rIdx + cIdx) * 70 + 350}ms`);

        const onFocusOrEnter = () => {
          matrixRowHeads[rIdx]?.classList.add("is-highlighted");
          matrixColHeads[cIdx]?.classList.add("is-highlighted");
          cell.classList.add("is-highlighted");
          if (cellReadout) {
            cellReadout.textContent = cell.dataset.readout || "";
          }
        };
        const onBlurOrLeave = () => {
          matrixRowHeads[rIdx]?.classList.remove("is-highlighted");
          matrixColHeads[cIdx]?.classList.remove("is-highlighted");
          cell.classList.remove("is-highlighted");
        };

        cell.addEventListener("mouseenter", onFocusOrEnter);
        cell.addEventListener("focus", onFocusOrEnter);
        cell.addEventListener("mouseleave", onBlurOrLeave);
        cell.addEventListener("blur", onBlurOrLeave);

        cmGrid.appendChild(cell);
        rowCells.push(cell);
      });
      matrixCells.push(rowCells);
    });
    matrixBuilt = true;
  }

  function renderConfusionMatrix(modelKey, { isTabSwitch = false } = {}) {
    const model = metrics.models[modelKey];
    const labels = metrics.labels || [];
    const matrix = model?.confusion || [];
    if (!matrixBuilt) buildMatrixSkeleton(labels);

    let maxDiag = 1;
    let maxErr = 0;
    let maxErrInfo = null;
    labels.forEach((rowLabel, rIdx) => {
      const rowVals = matrix[rIdx] || [];
      labels.forEach((colLabel, cIdx) => {
        const val = rowVals[cIdx] ?? 0;
        if (rIdx === cIdx) {
          if (val > maxDiag) maxDiag = val;
        } else if (val > maxErr) {
          maxErr = val;
          maxErrInfo = { from: rowLabel, to: colLabel, val, rIdx, cIdx };
        }
      });
    });

    labels.forEach((rowLabel, rIdx) => {
      const rowVals = matrix[rIdx] || [];
      labels.forEach((colLabel, cIdx) => {
        const val = rowVals[cIdx] ?? 0;
        const cell = matrixCells[rIdx]?.[cIdx];
        if (!cell) return;

        cell.textContent = String(val);
        const readout = `Asli ${rowLabel}, diprediksi ${colLabel}: ${val} komentar`;
        cell.dataset.readout = readout;
        cell.setAttribute("aria-label", readout);
        cell.title = readout;

        const isDiag = rIdx === cIdx;
        const isMaxErr = Boolean(maxErrInfo && maxErr > 0 && maxErrInfo.rIdx === rIdx && maxErrInfo.cIdx === cIdx);
        cell.classList.toggle("is-diag", isDiag);
        cell.classList.toggle("is-error", !isDiag && val > 0);
        cell.classList.toggle("is-max-error", isMaxErr);
        cell.classList.toggle("is-wave-in", !isTabSwitch && initialMatrixAnimPending);

        if (isDiag) {
          const intensity = 0.25 + (val / maxDiag) * 0.72;
          cell.style.backgroundColor = `rgba(69, 90, 255, ${intensity.toFixed(2)})`;
          cell.style.color = intensity >= 0.45 ? "#FFFFFF" : "var(--ink)";
        } else if (val > 0 && maxErr > 0) {
          const intensity = 0.14 + (val / maxErr) * 0.62;
          cell.style.backgroundColor = `rgba(255, 159, 90, ${intensity.toFixed(2)})`;
          cell.style.color = intensity >= 0.56 ? "#101216" : "var(--ink)";
        } else {
          cell.style.backgroundColor = "transparent";
          cell.style.color = "var(--grey)";
        }
      });
    });

    if (maxErrorNote) {
      maxErrorNote.textContent =
        maxErrInfo && maxErrInfo.val > 0
          ? `Kesalahan terbesar: ${SHORT_LABELS[maxErrInfo.from] || maxErrInfo.from} terbaca ${SHORT_LABELS[maxErrInfo.to] || maxErrInfo.to}, ${maxErrInfo.val} komentar`
          : "Tidak ada kesalahan klasifikasi.";
    }
    if (isTabSwitch) initialMatrixAnimPending = false;
  }

  function selectTab(modelKey, { isTabSwitch = true } = {}) {
    const model = metrics.models[modelKey];
    if (!model) return;
    let activeTab = null;
    tabs.forEach((t) => {
      const active = t.dataset.model === modelKey;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", String(active));
      if (active) activeTab = t;
    });
    metricDefs.forEach((def) => {
      const item = metricEls[def.key];
      item.value = formatMetric(model[def.key] ?? 0);
      if (metricsVisible) updateSlidingNumber(item.sn, item.value);
    });
    movePill(activeTab);
    renderConfusionMatrix(modelKey, { isTabSwitch });
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener("click", () => selectTab(tab.dataset.model));
    tab.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const nextIdx = (idx + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        tabs[nextIdx].focus();
        selectTab(tabs[nextIdx].dataset.model);
      }
    });
  });

  window.addEventListener("resize", () => {
    const active = document.querySelector(".perf-tab.is-active");
    movePill(active, false);
  });

  // Dynamic Latency Header based on actual measured device in metrics.json
  const latencyHeader = document.getElementById("latency-col-header");
  if (latencyHeader) {
    const models = Object.values(metrics.models || {});
    const hasGpu = models.some((m) => typeof m.latency_ms_gpu === "number");
    const hasCpu = models.some((m) => typeof m.latency_ms_cpu === "number");
    const gpuName = models.find((m) => m.gpu)?.gpu || "";
    const shortGpu = gpuName.includes("RTX 3050") ? "RTX 3050" : gpuName ? "GPU" : "GPU";
    if (hasGpu) {
      latencyHeader.textContent = `Latensi (${shortGpu})`;
    } else if (hasCpu) {
      latencyHeader.textContent = "Latensi (CPU)";
    } else {
      latencyHeader.textContent = "Latensi";
    }
  }

  // Comparison Table (2 decimals for percentages, id-ID comma format for all numbers)
  compareBody.replaceChildren();
  const order = ["part1_reported", "part1_retrained", "bilstm", "indobert"];
  order.forEach((key) => {
    const m = metrics.models[key];
    if (!m) return;
    const tr = document.createElement("tr");
    const lat = m.latency_ms_gpu ?? m.latency_ms_cpu;
    const cells = [
      m.name || key,
      formatMetric(m.accuracy, 2),
      typeof m.f1_macro === "number" ? formatMetric(m.f1_macro, 2) : "-",
      typeof m.train_seconds === "number" && m.train_seconds > 0 ? `${formatDecimalId(m.train_seconds, 2)} dtk` : "-",
      typeof m.size_mb === "number" && m.size_mb > 0 ? `${formatDecimalId(m.size_mb, 2)} MB` : "-",
      typeof lat === "number" ? `${formatDecimalId(lat, 1)} ms` : "-",
    ];
    cells.forEach((text) => {
      const td = document.createElement("td");
      td.textContent = text;
      tr.appendChild(td);
    });
    compareBody.appendChild(tr);
  });

  selectTab("bilstm", { isTabSwitch: false });

  requestAnimationFrame(() => {
    movePill(document.querySelector(".perf-tab.is-active"), false);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      movePill(document.querySelector(".perf-tab.is-active"), false);
    });
  }
}

export function renderModelErrors(errorsData, onTryDemo) {
  const section = document.getElementById("keliru");
  const cardsGrid = document.getElementById("errors-cards-grid");
  const limGrid = document.getElementById("limitations-grid");
  if (!cardsGrid || !limGrid || !errorsData) return;

  cardsGrid.replaceChildren();
  (errorsData.examples || []).forEach((item, idx) => {
    const card = document.createElement("article");
    card.className = "error-card";
    card.style.setProperty("--err-delay", `${idx * 150}ms`);

    const meta = document.createElement("div");
    meta.className = "error-card-kind";
    meta.textContent = `${item.kind} · ${errorsData.model || "IndoBERT"}`;

    const quote = document.createElement("blockquote");
    quote.className = "error-card-quote";
    quote.textContent = `“${item.text}”`;

    const rows = document.createElement("div");
    rows.className = "error-card-rows";

    const r1 = document.createElement("div");
    r1.className = "error-card-row";
    const l1 = document.createElement("span");
    l1.textContent = "Label asli";
    const v1 = document.createElement("strong");
    v1.textContent = item.true_label;
    r1.append(l1, v1);

    const r2 = document.createElement("div");
    r2.className = "error-card-row";
    const l2 = document.createElement("span");
    l2.textContent = "Tebakan model";
    const v2 = document.createElement("strong");
    v2.className = "is-wrong";
    v2.textContent = `${item.pred_label} · ${formatPercent(item.prob, 1)}`;
    r2.append(l2, v2);
    rows.append(r1, r2);

    const guess = document.createElement("p");
    guess.className = "error-card-guess";
    guess.textContent = item.guess;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "error-try-btn";
    btn.textContent = "Coba di demo";
    btn.addEventListener("click", () => {
      if (typeof onTryDemo === "function") onTryDemo(item.text);
    });

    card.append(meta, quote, rows, guess, btn);
    cardsGrid.appendChild(card);
  });

  limGrid.replaceChildren();
  (errorsData.limitations || []).forEach((lim, idx) => {
    const box = document.createElement("div");
    box.className = "limitation-item";
    box.style.setProperty("--err-delay", `${500 + idx * 120}ms`);

    const title = document.createElement("h4");
    title.className = "limitation-title";
    title.textContent = lim.title;

    const desc = document.createElement("p");
    desc.className = "limitation-desc";
    desc.textContent = lim.desc;

    box.append(title, desc);
    limGrid.appendChild(box);
  });

  if (prefersReducedMotion() || !("IntersectionObserver" in window) || !section) {
    section?.classList.add("is-errors-visible");
  } else {
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          section.classList.add("is-errors-visible");
          obs.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(section);
  }
}
