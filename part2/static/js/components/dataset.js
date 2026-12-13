import { prefersReducedMotion } from "../format.js";

const DATASET_CATS = [
  {
    id: "Infrastruktur",
    short: "Infrastruktur",
    cx: 28,
    cy: 74,
    keywords: ["jalan rusak", "jembatan", "lampu jalan", "drainase"],
    fallback: "Aplikasinya keren banget, bisa bantu aku buat bikin laporan jalan rusak nasional ataupun provinsi.",
  },
  {
    id: "Kesehatan",
    short: "Kesehatan",
    cx: 152,
    cy: 40,
    keywords: ["puskesmas", "antrean", "dokter", "bpjs"],
    fallback: "Mohon perbaikan layanan antrean puskesmas karena pasien harus menunggu terlalu lama sejak pagi.",
  },
  {
    id: "Pelayanan Administrasi",
    short: "Administrasi",
    cx: 280,
    cy: 54,
    keywords: ["ktp", "kk", "kelurahan", "antrean online"],
    fallback: "Proses pengurusan KTP di kelurahan masih lambat dan sistem antrean online sering error.",
  },
  {
    id: "Pendidikan",
    short: "Pendidikan",
    cx: 408,
    cy: 39,
    keywords: ["beasiswa", "sekolah", "kip", "fasilitas"],
    fallback: "Kami menanyakan bagaimana kejelasan pencairan dana beasiswa siswa sekolah yang sudah diajukan.",
  },
  {
    id: "Transportasi Publik",
    short: "Transportasi",
    cx: 532,
    cy: 42,
    keywords: ["bus", "halte", "jadwal", "armada"],
    fallback: "Jadwal kedatangan bus trans kota di halte sering terlambat dan armadanya kurang saat jam berangkat kerja.",
  },
];

const SPLIT_INFO = [
  {
    id: "train",
    label: "70% Latih",
    count: 4161,
    note: "Melatih bobot & representasi kata Bi-LSTM serta fine-tuning IndoBERT.",
  },
  {
    id: "test",
    label: "15% Uji",
    count: 900,
    note: "180 komentar per bidang untuk evaluasi akhir yang adil tanpa kebocoran data.",
  },
  {
    id: "val",
    label: "15% Validasi",
    count: 884,
    note: "Memilih hyperparameter terbaik dan menghentikan pelatihan (early stopping).",
  },
];

const QUICK_STOP = new Set([
  "yang", "dan", "di", "ke", "dari", "untuk", "itu", "ini", "ada", "bisa",
  "pada", "dengan", "agar", "jadi", "buat", "kalo", "pas", "lebih", "saya",
  "aku", "kami", "mohon", "tolong", "ya", "nya", "banget", "sekali",
]);

function extractDisplayTokens(text) {
  const words = String(text || "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !QUICK_STOP.has(w));
  return words.slice(0, 8);
}

function animateCount(el, target, { duration = 850, prefix = "", suffix = "" } = {}) {
  if (!el) return;
  const formatNum = (n) => Math.round(n).toLocaleString("id-ID");
  if (prefersReducedMotion()) {
    el.textContent = `${prefix}${formatNum(target)}${suffix}`;
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = `${prefix}${formatNum(target * eased)}${suffix}`;
    if (t < 1) {
      window.requestAnimationFrame(step);
    } else {
      el.textContent = `${prefix}${formatNum(target)}${suffix}`;
    }
  };
  window.requestAnimationFrame(step);
}

export function initDatasetSection(examples, onTryExample) {
  const root = document.getElementById("dataset-explorer");
  if (!root) return null;

  let currentExamples = examples;
  let activeCatIdx = 0;
  let activeSplitIdx = 0;
  let sampleIdx = 0;
  let preprocessMode = "bilstm";
  let isHovered = false;
  let hasAnimatedStats = false;

  root.replaceChildren();

  const statsStrip = document.createElement("div");
  statsStrip.className = "ds-stats-strip";
  const statDefs = [
    { target: 5945, suffix: "", lbl: "Total komentar warga" },
    { target: 5, suffix: " Bidang", lbl: "180 data uji per bidang" },
    { target: 70, suffix: " / 15 / 15", lbl: "Split latih, uji, validasi" },
    { target: 2, suffix: " Skema Teks", lbl: "Token stem vs kalimat utuh" },
  ];
  const statValEls = statDefs.map((d) => {
    const card = document.createElement("div");
    card.className = "ds-stat-card";
    const valEl = document.createElement("div");
    valEl.className = "ds-stat-val";
    valEl.textContent = `${d.target.toLocaleString("id-ID")}${d.suffix}`;
    const lblEl = document.createElement("div");
    lblEl.className = "ds-stat-lbl";
    lblEl.textContent = d.lbl;
    card.append(valEl, lblEl);
    statsStrip.appendChild(card);
    return { el: valEl, def: d };
  });

  const grid = document.createElement("div");
  grid.className = "intro-dataset-panel";

  const leftCol = document.createElement("div");
  leftCol.className = "intro-ds-left";

  const catPills = document.createElement("div");
  catPills.className = "intro-cat-pills";

  const catDetail = document.createElement("div");
  catDetail.className = "intro-cat-detail";

  leftCol.append(catPills, catDetail);

  const chartBox = document.createElement("div");
  chartBox.className = "intro-dataset-chart";

  const chartHead = document.createElement("div");
  chartHead.className = "intro-chart-head";
  chartHead.innerHTML = `<span class="intro-chart-title">Eksplorasi 5 Bidang &amp; Split 70/15/15</span><span class="intro-chart-legend ds-live-badge"><span class="ds-live-dot" aria-hidden="true"></span><span>Aktif · Bergerak Otomatis</span></span>`;

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 560 128");
  svg.setAttribute("class", "intro-curve-svg");
  svg.setAttribute("aria-label", "Kurva interaktif 5 bidang layanan");
  svg.innerHTML = `
    <defs>
      <linearGradient id="ds-sec-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.38"/>
        <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.02"/>
      </linearGradient>
      <filter id="ds-glow-filter" x="-20%" y="-40%" width="140%" height="180%">
        <feGaussianBlur stdDeviation="3.5" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>
    <g stroke="var(--hairline)" stroke-width="1" opacity="0.55">
      <line x1="20" y1="30" x2="540" y2="30" stroke-dasharray="3 4"/>
      <line x1="20" y1="62" x2="540" y2="62" stroke-dasharray="3 4"/>
      <line x1="20" y1="94" x2="540" y2="94"/>
    </g>
    <path d="M28 74 C96 34, 152 34, 212 52 C272 68, 324 26, 388 38 C452 50, 496 34, 532 42 L532 94 L28 94 Z" fill="url(#ds-sec-grad)" class="ds-curve-area"/>
    <path d="M28 74 C96 34, 152 34, 212 52 C272 68, 324 26, 388 38 C452 50, 496 34, 532 42" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" class="intro-curve-line"/>
    <path d="M28 74 C96 34, 152 34, 212 52 C272 68, 324 26, 388 38 C452 50, 496 34, 532 42" fill="none" stroke="#a6b3ff" stroke-width="3.2" stroke-linecap="round" filter="url(#ds-glow-filter)" class="ds-curve-tracer"/>
  `;

  const guideLine = document.createElementNS(svgNS, "line");
  guideLine.setAttribute("x1", "28");
  guideLine.setAttribute("x2", "28");
  guideLine.setAttribute("y1", "16");
  guideLine.setAttribute("y2", "94");
  guideLine.setAttribute("class", "ds-curve-guide");
  svg.appendChild(guideLine);

  const nodeGroups = DATASET_CATS.map((cat, idx) => {
    const g = document.createElementNS(svgNS, "g");
    g.setAttribute("class", "intro-curve-node");
    g.style.cursor = "pointer";

    const ring = document.createElementNS(svgNS, "circle");
    ring.setAttribute("cx", String(cat.cx));
    ring.setAttribute("cy", String(cat.cy));
    ring.setAttribute("r", "12");
    ring.setAttribute("class", "intro-node-ring");

    const dot = document.createElementNS(svgNS, "circle");
    dot.setAttribute("cx", String(cat.cx));
    dot.setAttribute("cy", String(cat.cy));
    dot.setAttribute("r", "4.5");
    dot.setAttribute("class", "intro-node-dot");

    const lbl = document.createElementNS(svgNS, "text");
    lbl.setAttribute("x", String(cat.cx));
    lbl.setAttribute("y", "116");
    lbl.setAttribute("text-anchor", idx === 0 ? "start" : idx === 4 ? "end" : "middle");
    lbl.setAttribute("class", "intro-node-label");
    lbl.textContent = cat.short;

    g.append(ring, dot, lbl);
    g.addEventListener("click", () => {
      activeCatIdx = idx;
      sampleIdx = 0;
      sync();
    });
    svg.appendChild(g);
    return g;
  });

  const splitSection = document.createElement("div");
  splitSection.className = "intro-split-section";

  const splitBar = document.createElement("div");
  splitBar.className = "intro-split-bar";
  splitBar.setAttribute("aria-label", "Proporsi split dataset");

  const splitSegs = [
    { cls: "is-train", w: "70%" },
    { cls: "is-test", w: "15%" },
    { cls: "is-val", w: "15%" },
  ].map((s, idx) => {
    const seg = document.createElement("button");
    seg.type = "button";
    seg.className = `intro-split-seg ${s.cls}`;
    seg.style.width = s.w;
    seg.setAttribute("aria-label", `${SPLIT_INFO[idx].label} (${SPLIT_INFO[idx].count})`);
    seg.addEventListener("click", () => {
      activeSplitIdx = idx;
      syncSplitOnly();
    });
    splitBar.appendChild(seg);
    return seg;
  });

  const splitPills = document.createElement("div");
  splitPills.className = "intro-split-pills";
  const splitBtns = SPLIT_INFO.map((sp, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "intro-split-pill";
    b.textContent = `${sp.label} (${sp.count.toLocaleString("id-ID")})`;
    b.addEventListener("click", () => {
      activeSplitIdx = idx;
      syncSplitOnly();
    });
    splitPills.appendChild(b);
    return b;
  });

  const splitNote = document.createElement("p");
  splitNote.className = "intro-split-note";
  const splitNumSpan = document.createElement("strong");
  const splitTextSpan = document.createElement("span");
  splitNote.append(splitNumSpan, splitTextSpan);

  splitSection.append(splitBar, splitPills, splitNote);
  chartBox.append(chartHead, svg, splitSection);
  grid.append(leftCol, chartBox);
  root.append(statsStrip, grid);

  const catBtns = DATASET_CATS.map((cat, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "intro-cat-pill";
    b.textContent = cat.short;
    b.addEventListener("click", () => {
      activeCatIdx = idx;
      sampleIdx = 0;
      sync();
    });
    catPills.appendChild(b);
    return b;
  });

  function syncSplitOnly() {
    splitBtns.forEach((b, i) => b.classList.toggle("is-active", i === activeSplitIdx));
    splitSegs.forEach((s, i) => s.classList.toggle("is-active", i === activeSplitIdx));
    const sp = SPLIT_INFO[activeSplitIdx];
    animateCount(splitNumSpan, sp.count, { duration: 480 });
    splitTextSpan.textContent = ` komentar — ${sp.note}`;
  }

  function sync() {
    const cat = DATASET_CATS[activeCatIdx];
    const pool = currentExamples?.per_label?.[cat.id];
    const sample = pool && pool.length ? pool[sampleIdx % pool.length] : cat.fallback;
    const tokens = extractDisplayTokens(sample);
    const kwHtml = cat.keywords.map((k) => `<span class="intro-kw-tag">${k}</span>`).join("");
    const tokenHtml = tokens.map((t) => `<span class="ds-token-chip">${t}</span>`).join("");

    catBtns.forEach((b, i) => b.classList.toggle("is-active", i === activeCatIdx));
    nodeGroups.forEach((g, i) => g.classList.toggle("is-active", i === activeCatIdx));
    guideLine.setAttribute("x1", String(cat.cx));
    guideLine.setAttribute("x2", String(cat.cx));

    catDetail.innerHTML = `
      <div class="intro-cat-head">
        <strong>${cat.id}</strong>
        <span class="ds-cat-count">180 data uji · 20%</span>
      </div>
      <p class="intro-cat-quote is-entering">“${sample}”</p>
      <div class="ds-prep-box">
        <div class="ds-prep-head">
          <span>Praproses Teks</span>
          <div class="ds-prep-tabs">
            <button type="button" class="ds-prep-tab ${preprocessMode === "bilstm" ? "is-active" : ""}" data-prep="bilstm">Token Bi-LSTM</button>
            <button type="button" class="ds-prep-tab ${preprocessMode === "indobert" ? "is-active" : ""}" data-prep="indobert">Teks IndoBERT</button>
          </div>
        </div>
        <div class="ds-prep-body">
          ${preprocessMode === "bilstm" ? `<div class="ds-token-row">${tokenHtml}</div>` : `<p class="ds-raw-line">${sample}</p>`}
        </div>
      </div>
      <div class="intro-cat-foot">
        <div class="intro-cat-kws">${kwHtml}</div>
        <button type="button" class="intro-cat-try">Uji di Demo</button>
      </div>
    `;

    catDetail.querySelectorAll(".ds-prep-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        preprocessMode = btn.dataset.prep;
        sync();
      });
    });

    catDetail.querySelector(".intro-cat-try")?.addEventListener("click", () => {
      if (onTryExample) onTryExample(sample);
    });

    syncSplitOnly();
  }

  root.addEventListener("pointerenter", () => { isHovered = true; });
  root.addEventListener("pointerleave", () => { isHovered = false; });

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !hasAnimatedStats) {
          hasAnimatedStats = true;
          statValEls.forEach(({ el, def }) => {
            animateCount(el, def.target, { suffix: def.suffix, duration: 950 });
          });
          io.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    io.observe(root);
  }

  if (!prefersReducedMotion()) {
    window.setInterval(() => {
      if (isHovered) return;
      sampleIdx += 1;
      if (sampleIdx % 2 === 0) {
        activeCatIdx = (activeCatIdx + 1) % DATASET_CATS.length;
      }
      sync();
    }, 4200);
  }

  sync();

  return {
    updateExamples(nextExamples) {
      currentExamples = nextExamples;
      sync();
    },
  };
}
