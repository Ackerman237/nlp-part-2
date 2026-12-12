import { formatDecimalId, formatMetric, formatPercent } from "../format.js";
import { createSlidingNumber, updateSlidingNumber } from "./sliding-number.js";

const SHORT_LABELS = {
  Infrastruktur: "Infras.",
  Kesehatan: "Keseh.",
  "Pelayanan Administrasi": "Admin.",
  Pendidikan: "Pend.",
  "Transportasi Publik": "Transp.",
};

export function renderHowItWorks(examples) {
  const grid = document.getElementById("how-it-works-grid");
  if (!grid || !examples?.how_it_works) return;
  const hw = examples.how_it_works;
  grid.replaceChildren();

  const steps = [
    {
      num: "01",
      title: "Teks masuk",
      desc: "Komentar warga diterima apa adanya tanpa mengubah makna.",
      renderSample() {
        const box = document.createElement("div");
        box.className = "step-sample";
        box.textContent = `“${hw.text}”`;
        return box;
      },
    },
    {
      num: "02",
      title: "Praproses",
      desc: "Teks dibersihkan dan dipecah menjadi token kata.",
      renderSample() {
        const box = document.createElement("div");
        box.className = "step-sample token-list";
        (hw.tokens || []).slice(0, 8).forEach((tok) => {
          const chip = document.createElement("span");
          chip.className = "token-chip";
          chip.textContent = tok;
          box.appendChild(chip);
        });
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
        (hw.probs || []).slice(0, 3).forEach((p) => {
          const row = document.createElement("div");
          row.className = "mini-score-row";
          const l = document.createElement("span");
          l.textContent = p.label;
          const v = document.createElement("strong");
          v.textContent = formatPercent(p.prob, 1);
          row.append(l, v);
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
        box.className = "step-sample";
        const lbl = document.createElement("div");
        lbl.className = "step-final-label";
        lbl.textContent = hw.label;
        box.appendChild(lbl);
        return box;
      },
    },
  ];

  steps.forEach((s) => {
    const card = document.createElement("div");
    card.className = "step-card reveal";
    const num = document.createElement("span");
    num.className = "step-num";
    num.textContent = s.num;
    const title = document.createElement("h3");
    title.className = "step-title";
    title.textContent = s.title;
    const desc = document.createElement("p");
    desc.className = "step-desc";
    desc.textContent = s.desc;
    card.append(num, title, desc, s.renderSample());
    grid.appendChild(card);
  });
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
  metricDefs.forEach((def) => {
    const card = document.createElement("div");
    card.className = "perf-metric-card reveal";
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
    metricEls[def.key] = { wrap: valWrap, sn, value: "0,0%" };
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

  // Metric numbers animate only the first time the section is visible
  let metricsVisible = false;
  if (metricsGrid && "IntersectionObserver" in window) {
    const metricObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          metricsVisible = true;
          metricDefs.forEach((def) => {
            const item = metricEls[def.key];
            const fresh = createSlidingNumber(item.value, { animate: true });
            item.wrap.replaceChildren(fresh);
            item.sn = fresh;
          });
          metricObs.disconnect();
        });
      },
      { threshold: 0.35 }
    );
    metricObs.observe(metricsGrid);
  } else {
    metricsVisible = true;
  }

  function renderConfusionMatrix(modelKey) {
    const model = metrics.models[modelKey];
    const labels = metrics.labels || [];
    const matrix = model?.confusion || [];

    cmGrid.style.opacity = "0";
    setTimeout(() => {
      cmGrid.replaceChildren();

      const corner = document.createElement("div");
      corner.className = "cm-corner";
      corner.textContent = "Asli \\ Pred";
      cmGrid.appendChild(corner);

      const colHeads = [];
      labels.forEach((l) => {
        const ch = document.createElement("div");
        ch.className = "cm-col-head";
        ch.textContent = SHORT_LABELS[l] || l;
        ch.title = l;
        cmGrid.appendChild(ch);
        colHeads.push(ch);
      });

      const rowHeads = [];
      const cells = [];

      labels.forEach((rowLabel, rIdx) => {
        const rh = document.createElement("div");
        rh.className = "cm-row-head";
        rh.textContent = SHORT_LABELS[rowLabel] || rowLabel;
        rh.title = rowLabel;
        cmGrid.appendChild(rh);
        rowHeads.push(rh);

        const rowVals = matrix[rIdx] || labels.map(() => 0);
        const rowSum = rowVals.reduce((a, b) => a + b, 0);

        labels.forEach((colLabel, cIdx) => {
          const val = rowVals[cIdx] ?? 0;
          const ratio = rowSum > 0 ? val / rowSum : 0;
          const cell = document.createElement("div");
          cell.className = "cm-cell";
          cell.textContent = String(val);
          cell.title = `Asli: ${rowLabel} → Prediksi: ${colLabel} (${val})`;
          if (ratio > 0) {
            const alpha = 0.08 + ratio * 0.78;
            cell.style.backgroundColor = `rgba(43, 68, 255, ${alpha.toFixed(2)})`;
            cell.style.color = ratio >= 0.45 ? "#FFFFFF" : "var(--ink)";
          } else {
            cell.style.color = "var(--grey)";
          }

          cell.addEventListener("mouseenter", () => {
            rowHeads[rIdx]?.classList.add("is-highlighted");
            colHeads[cIdx]?.classList.add("is-highlighted");
            cell.classList.add("is-highlighted");
          });
          cell.addEventListener("mouseleave", () => {
            rowHeads[rIdx]?.classList.remove("is-highlighted");
            colHeads[cIdx]?.classList.remove("is-highlighted");
            cell.classList.remove("is-highlighted");
          });

          cmGrid.appendChild(cell);
          cells.push(cell);
        });
      });

      cmGrid.style.opacity = "1";
    }, 100);
  }

  function selectTab(modelKey) {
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
    renderConfusionMatrix(modelKey);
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

  selectTab("bilstm");

  requestAnimationFrame(() => {
    movePill(document.querySelector(".perf-tab.is-active"), false);
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      movePill(document.querySelector(".perf-tab.is-active"), false);
    });
  }
}
