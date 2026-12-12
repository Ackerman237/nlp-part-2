import { fetchModels, predictComment } from "../api.js";
import { formatPercent, prefersReducedMotion } from "../format.js";
import { renderTeamSection } from "../team.js";

const INTRO_SESSION_KEY = "nlp_part2_intro_seen";

const STOPWORDS_SIMPLE = new Set([
  "saya", "aku", "kami", "kita", "sudah", "telah", "ketika", "saat", "yang",
  "dan", "di", "ke", "dari", "untuk", "itu", "ini", "hal", "menjadi", "secara",
  "mohon", "terima", "kasih", "ada", "bisa", "pada", "dengan", "agar", "jadi",
  "buat", "kalo", "pas", "nanti", "lebih", "apalagi",
]);

function previewBiLSTMTokens(text) {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned ? cleaned.split(" ") : [];
  const stemRules = {
    aplikasinya: "aplikasi",
    menggunakan: "guna",
    diperbaiki: "baik",
    berubah: "ubah",
    terjadi: "jadi",
    terkadang: "kadang",
    laporan: "lapor",
    bepergian: "pergi",
  };
  return words
    .filter((w) => w.length > 1 && !STOPWORDS_SIMPLE.has(w))
    .map((w) => stemRules[w] || w)
    .slice(0, 14);
}

function typeIntoElement(el, fullText, activeTimers) {
  if (prefersReducedMotion()) {
    el.textContent = fullText;
    return;
  }
  el.textContent = "";
  const textNode = document.createTextNode("");
  const caret = document.createElement("span");
  caret.className = "intro-caret";
  caret.setAttribute("aria-hidden", "true");
  el.append(textNode, caret);

  let i = 0;
  const chars = Array.from(fullText);
  const stepMs = chars.length > 70 ? 14 : 20;

  function tick() {
    if (i < chars.length) {
      i += 1;
      textNode.textContent = chars.slice(0, i).join("");
      activeTimers.push(window.setTimeout(tick, stepMs));
    }
  }
  activeTimers.push(window.setTimeout(tick, 60));
}

export function initIntro({ examples, onModelsUpdate, onClose } = {}) {
  const root = document.getElementById("muat");
  if (!root) return null;

  const params = new URLSearchParams(window.location.search);
  const forceShow = params.get("intro") === "1";
  const forceHide = params.get("intro") === "0";

  let alreadySeen = false;
  try {
    alreadySeen = sessionStorage.getItem(INTRO_SESSION_KEY) === "1";
  } catch {
    // Ignore storage errors
  }

  if (forceHide || (alreadySeen && !forceShow)) {
    root.hidden = true;
    if (onClose) onClose();
    return null;
  }

  let sampleText =
    examples?.per_label?.Infrastruktur?.[0] ||
    "Aplikasinya keren banget, bisa bantu aku buat bikin laporan jalan rusak nasional ataupun provinsi.";

  let step = 0;
  const totalSteps = 5;
  let modelReady = false;
  let modelsError = null;
  let predictResult = null;
  let predictError = null;
  let predictStarted = false;
  const typingTimers = [];

  function clearTypingTimers() {
    while (typingTimers.length) window.clearTimeout(typingTimers.pop());
  }

  root.replaceChildren();
  root.className = "intro-overlay";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", "Pengantar Demo Klasifikasi Komentar");
  root.hidden = false;
  document.body.classList.add("intro-active");
  document.querySelectorAll("header, main, footer, #ep-panel, #ep-fab").forEach((el) => {
    el.inert = true;
  });

  // Top progress line
  const progressTrack = document.createElement("div");
  progressTrack.className = "intro-progress-track";
  const progressFill = document.createElement("div");
  progressFill.className = "intro-progress-fill";
  progressTrack.appendChild(progressFill);

  // Top bar
  const topbar = document.createElement("div");
  topbar.className = "intro-topbar";
  const stepsNav = document.createElement("div");
  stepsNav.className = "intro-steps-nav";
  const indicator = document.createElement("span");
  indicator.className = "intro-indicator";
  const dotsWrap = document.createElement("div");
  dotsWrap.className = "intro-step-dots";
  const dotEls = [];
  for (let i = 0; i < totalSteps; i++) {
    const d = document.createElement("span");
    d.className = "intro-step-dot";
    dotsWrap.appendChild(d);
    dotEls.push(d);
  }
  stepsNav.append(indicator, dotsWrap);

  const skipBtn = document.createElement("button");
  skipBtn.type = "button";
  skipBtn.className = "intro-skip";
  skipBtn.textContent = "Lewati";
  topbar.append(stepsNav, skipBtn);

  // Stage
  const stage = document.createElement("div");
  stage.className = "intro-stage";

  // Bottom bar
  const bottom = document.createElement("div");
  bottom.className = "intro-bottom";
  const hint = document.createElement("span");
  hint.className = "intro-hint";
  hint.textContent = "Klik, Spasi, atau → untuk lanjut · ← untuk kembali · Esc untuk lewati";

  const btns = document.createElement("div");
  btns.className = "intro-nav-btns";
  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "intro-skip";
  prevBtn.textContent = "← Kembali";
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "intro-btn-primary";
  btns.append(prevBtn, nextBtn);
  bottom.append(hint, btns);

  root.append(progressTrack, topbar, stage, bottom);

  function closeIntro() {
    clearTypingTimers();
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    } catch {
      // Ignore
    }
    root.classList.add("is-closing");
    document.body.classList.remove("intro-active");
    document.querySelectorAll("header, main, footer").forEach((el) => {
      el.inert = false;
    });
    document.removeEventListener("keydown", onKeyDown);
    setTimeout(() => {
      root.hidden = true;
      if (onClose) onClose();
      const heroTitle = document.getElementById("hero-title");
      if (heroTitle) {
        heroTitle.setAttribute("tabindex", "-1");
        heroTitle.focus();
      }
    }, 250);
  }

  async function ensureDecisionLoaded() {
    if (predictStarted) return;
    predictStarted = true;
    try {
      const mRes = await fetchModels();
      if (onModelsUpdate) onModelsUpdate(mRes);
      const bert = (mRes.models || []).find((m) => m.id === "indobert");
      modelReady = Boolean(bert && bert.ready);
      if (!modelReady) {
        modelsError = "Model IndoBERT belum siap. Anda tetap dapat melanjutkan.";
        if (step === 2) renderStep();
        return;
      }
      predictResult = await predictComment(sampleText, "indobert");
    } catch (err) {
      predictError = err?.message || "Gagal memprediksi. Anda tetap dapat melanjutkan.";
    }
    if (step === 2) renderStep();
  }

  function renderStep() {
    clearTypingTimers();
    indicator.textContent = `${step + 1} dari ${totalSteps}`;
    progressFill.style.transform = `scaleX(${(step + 1) / totalSteps})`;
    dotEls.forEach((d, idx) => {
      d.classList.toggle("is-active", idx === step);
      d.classList.toggle("is-done", idx < step);
    });

    prevBtn.hidden = step === 0;
    nextBtn.textContent = step === totalSteps - 1 ? "Mulai demo →" : "Lanjut →";
    stage.replaceChildren();

    const act = document.createElement("div");
    act.className = "intro-act";

    if (step === 0) {
      const kicker = document.createElement("span");
      kicker.className = "intro-kicker";
      kicker.textContent = "01 · Masalah";
      const box = document.createElement("div");
      box.className = "intro-quote-box";
      const quote = document.createElement("blockquote");
      quote.className = "intro-quote";
      typeIntoElement(quote, `“${sampleText}”`, typingTimers);
      box.appendChild(quote);

      const q = document.createElement("p");
      q.className = "intro-question";
      q.textContent = "Komentar ini harus diteruskan ke bidang mana?";
      act.append(kicker, box, q);
    } else if (step === 1) {
      const kicker = document.createElement("span");
      kicker.className = "intro-kicker";
      kicker.textContent = "02 · Proses";
      const title = document.createElement("p");
      title.className = "intro-quote";
      typeIntoElement(title, "Teks dibersihkan menjadi token kata.", typingTimers);

      const compareBox = document.createElement("div");
      compareBox.className = "intro-compare-box";
      const lbl = document.createElement("span");
      lbl.className = "intro-compare-label";
      lbl.textContent = "Praproses Bi-LSTM (huruf kecil · bersih · tanpa stopword · stemming)";
      const tokWrap = document.createElement("div");
      tokWrap.className = "intro-tokens";
      previewBiLSTMTokens(sampleText).forEach((tok, idx) => {
        const span = document.createElement("span");
        span.className = "intro-token";
        span.style.setProperty("--tok-delay", `${idx * 35}ms`);
        span.textContent = tok;
        tokWrap.appendChild(span);
      });
      compareBox.append(lbl, tokWrap);

      const note = document.createElement("p");
      note.className = "intro-note";
      note.textContent = "Sementara IndoBERT membaca teks asli secara utuh untuk menangkap konteks kalimat.";
      act.append(kicker, title, compareBox, note);
    } else if (step === 2) {
      const kicker = document.createElement("span");
      kicker.className = "intro-kicker";
      kicker.textContent = "03 · Keputusan (IndoBERT · Data Asli)";

      if (modelsError || predictError) {
        const err = document.createElement("p");
        err.className = "intro-note";
        err.textContent = modelsError || predictError;
        act.append(kicker, err);
      } else if (!predictResult) {
        const wait = document.createElement("p");
        wait.className = "intro-quote";
        typeIntoElement(wait, "Menghitung skor dari model IndoBERT...", typingTimers);
        act.append(kicker, wait);
        ensureDecisionLoaded();
      } else {
        const card = document.createElement("div");
        card.className = "intro-decision-card";

        const top = document.createElement("div");
        top.className = "intro-decision-top";
        const left = document.createElement("div");
        const lbl = document.createElement("div");
        lbl.className = "intro-quote";
        typeIntoElement(lbl, `${predictResult.label} · ${formatPercent(predictResult.prob, 1)}`, typingTimers);
        left.appendChild(lbl);

        const stamp = document.createElement("div");
        stamp.className = "intro-stamp";
        const stampInner = document.createElement("div");
        stampInner.className = "intro-stamp-inner";
        stampInner.textContent = "TERKLASIFIKASI";
        stamp.appendChild(stampInner);
        top.append(left, stamp);

        const bars = document.createElement("div");
        bars.className = "intro-bars";
        predictResult.probs.forEach((p, idx) => {
          const row = document.createElement("div");
          row.className = "intro-bar-row";
          const name = document.createElement("span");
          name.textContent = p.label;
          const track = document.createElement("div");
          track.className = "intro-bar-track";
          const fill = document.createElement("div");
          fill.className = `intro-bar-fill ${idx === 0 ? "is-top" : ""}`;
          fill.style.width = `${(p.prob * 100).toFixed(1)}%`;
          track.appendChild(fill);
          const pct = document.createElement("strong");
          pct.textContent = formatPercent(p.prob, 1);
          row.append(name, track, pct);
          bars.appendChild(row);
        });

        card.append(top, bars);
        act.append(kicker, card);
      }
    } else if (step === 3) {
      const kicker = document.createElement("span");
      kicker.className = "intro-kicker";
      kicker.textContent = "04 · Proyek";
      const title = document.createElement("h2");
      title.className = "intro-quote";
      typeIntoElement(title, "Klasifikasi Komentar Layanan Pemerintah", typingTimers);

      const desc = document.createElement("p");
      desc.className = "intro-note";
      desc.textContent =
        "Aplikasi lokal untuk mengklasifikasikan komentar warga ke lima bidang layanan pemerintah menggunakan Bi-LSTM dan IndoBERT. Setiap prediksi disertai confidence chart dan analisis kata paling berpengaruh.";
      const stats = document.createElement("div");
      stats.className = "intro-stats";
      [
        ["5.945", "komentar warga"],
        ["5", "kategori layanan"],
        ["2", "model (Bi-LSTM & IndoBERT)"],
      ].forEach(([val, lbl]) => {
        const box = document.createElement("div");
        box.className = "intro-stat-card";
        const v = document.createElement("div");
        v.className = "intro-stat-val";
        v.textContent = val;
        const l = document.createElement("div");
        l.className = "intro-stat-lbl";
        l.textContent = lbl;
        box.append(v, l);
        stats.appendChild(box);
      });
      act.append(kicker, title, desc, stats);
    } else {
      const kicker = document.createElement("span");
      kicker.className = "intro-kicker";
      kicker.textContent = "05 · Tim";
      const heading = document.createElement("h2");
      heading.className = "intro-quote";
      typeIntoElement(heading, "Disusun oleh Kelompok 6", typingTimers);
      const grid = document.createElement("div");
      grid.className = "intro-team-grid";
      renderTeamSection(grid);
      act.append(kicker, heading, grid);
    }

    stage.appendChild(act);
  }

  function goNext() {
    if (step < totalSteps - 1) {
      step += 1;
      renderStep();
    } else {
      closeIntro();
    }
  }

  function goPrev() {
    if (step > 0) {
      step -= 1;
      renderStep();
    }
  }

  function onKeyDown(e) {
    if (root.hidden) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeIntro();
    } else if (e.key === "ArrowRight" || e.key === " ") {
      if (document.activeElement?.tagName === "BUTTON" && e.key === " ") return;
      e.preventDefault();
      goNext();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev();
    }
  }

  stage.addEventListener("click", (e) => {
    if (e.target.closest("button, a")) return;
    goNext();
  });
  nextBtn.addEventListener("click", goNext);
  prevBtn.addEventListener("click", goPrev);
  skipBtn.addEventListener("click", closeIntro);
  document.addEventListener("keydown", onKeyDown);

  renderStep();
  ensureDecisionLoaded();
  skipBtn.focus();

  return {
    updateExamples(nextExamples) {
      if (nextExamples?.per_label?.Infrastruktur?.[0]) {
        sampleText = nextExamples.per_label.Infrastruktur[0];
        if (step === 0 || step === 1) renderStep();
      }
    },
  };
}
