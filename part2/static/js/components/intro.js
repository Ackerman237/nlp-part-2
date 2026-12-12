import { fetchModels, predictComment } from "../api.js";
import { formatPercent, prefersReducedMotion } from "../format.js";
import { renderTeamSection } from "../team.js";
import { createStampSlam, resolveStampTone } from "./stamp-slam.js";

const INTRO_SESSION_KEY = "nlp_part2_intro_seen";

const CITIZEN_SVGS = [
  "M30 10a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm-8 18h16l5 22h-6l-2 28h-6l-2-18-2 18h-6l-2-28h-6l5-22Z",
  "M30 9a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm-10 19h20l3 18-5 2v30h-6l-2-20-2 20h-6V48l-5-2 3-18Z",
  "M31 10a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Zm-9 17h18l6 20-5 3-3 28h-6l-1-19-2 19h-6l-2-28-5-3 6-20Z",
  "M29 10a7 7 0 1 1 0 14 7 7 0 0 1 0-14Zm-7 18h14l7 21h-5l-3 29h-5l-2-19-2 19h-5l-3-29h-5l7-21Z",
].map((path, idx) => {
  const fills = ["#6b7ef9", "#78b8f9", "#5667ff", "#8e96aa"];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 84"><path fill="${fills[idx]}" d="${path}"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
});

function mountIntroCrowd(crowd) {
  const reduced = prefersReducedMotion();
  const people = [];
  let mx = 0;
  let tx = 0;
  let last = performance.now();
  let frame = 0;

  const place = (person, anywhere = false) => {
    person.t = 31 + Math.random() * 54;
    const width = 96 + (person.t - 31) * 1.9;
    person.dir = Math.random() < 0.5 ? 1 : -1;
    person.speed = 10 + Math.random() * 12;
    person.x = anywhere ? -5 + Math.random() * 110 : person.dir > 0 ? -6 : 105;
    person.depth = (person.t - 31) / 54;

    person.wrapper.style.top = `${person.t.toFixed(2)}%`;
    person.wrapper.style.width = `${width.toFixed(1)}px`;
    person.wrapper.style.height = `${(width * 1.35).toFixed(1)}px`;
    person.wrapper.style.zIndex = String(Math.floor(person.t));

    person.image.src = CITIZEN_SVGS[Math.floor(Math.random() * CITIZEN_SVGS.length)];
    person.image.style.filter = `blur(${Math.max(0.2, (78 - person.t) * 0.04).toFixed(2)}px)`;
    person.image.style.transform = `scaleX(${person.dir})`;
  };

  for (let i = 0; i < 40; i++) {
    const wrapper = document.createElement("div");
    wrapper.className = "intro-crowd-person";
    const inner = document.createElement("div");
    inner.className = "intro-crowd-inner";
    const img = document.createElement("img");
    img.alt = "";
    img.draggable = false;
    img.decoding = "async";
    img.className = "intro-crowd-img";

    inner.appendChild(img);
    wrapper.appendChild(inner);
    crowd.appendChild(wrapper);

    const person = { wrapper, inner, image: img };
    place(person, true);
    inner.style.transform = `translate3d(calc(-50% + ${person.x.toFixed(2)}vw), -50%, 0)`;
    people.push(person);
  }

  const onPointerMove = (e) => {
    tx = e.clientX / window.innerWidth - 0.5;
  };
  window.addEventListener("pointermove", onPointerMove);

  const animate = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    mx += (tx - mx) * 0.06;

    for (let i = 0; i < people.length; i++) {
      const person = people[i];
      if (!reduced) {
        person.x += person.dir * person.speed * dt;
        if (person.x > 105 || person.x < -6) place(person, false);
      }
      person.inner.style.transform = `translate3d(calc(-50% + ${person.x.toFixed(2)}vw), -50%, 0)`;
      person.wrapper.style.transform = `translate3d(${(-mx * person.depth * 3).toFixed(2)}vw, 0, 0)`;
    }

    if (!reduced) {
      frame = window.requestAnimationFrame(animate);
    }
  };

  if (!reduced) {
    frame = window.requestAnimationFrame(animate);
  }

  return () => {
    window.cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", onPointerMove);
    crowd.replaceChildren();
  };
}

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

export function initIntro({ examples, onModelsUpdate, onClose, onShortcut } = {}) {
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

  let currentExamples = examples;
  let sampleText =
    currentExamples?.per_label?.Infrastruktur?.[0] ||
    "Aplikasinya keren banget, bisa bantu aku buat bikin laporan jalan rusak nasional ataupun provinsi.";

  let step = 0;
  const totalSteps = 5;
  let modelReady = false;
  let modelsError = null;
  let predictResult = null;
  let predictError = null;
  let predictStarted = false;
  const typingTimers = [];
  let composerInterval = 0;

  function clearTypingTimers() {
    while (typingTimers.length) window.clearTimeout(typingTimers.pop());
    if (composerInterval) {
      window.clearInterval(composerInterval);
      composerInterval = 0;
    }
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

  // Background glow orb + walking citizens crowd
  const glowOrb = document.createElement("div");
  glowOrb.className = "intro-glow-orb";
  glowOrb.setAttribute("aria-hidden", "true");

  const crowdLayer = document.createElement("div");
  crowdLayer.className = "intro-crowd";
  crowdLayer.setAttribute("aria-hidden", "true");
  const destroyCrowd = mountIntroCrowd(crowdLayer);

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

  const SUN_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>`;
  const MOON_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;

  const themeBtn = document.createElement("button");
  themeBtn.type = "button";
  themeBtn.className = "intro-theme-btn";
  const syncIntroThemeBtn = () => {
    const isLight = document.documentElement.dataset.theme === "light";
    themeBtn.innerHTML = isLight ? MOON_SVG : SUN_SVG;
    const label = isLight ? "Ganti ke mode gelap" : "Ganti ke mode terang";
    themeBtn.setAttribute("aria-label", label);
    themeBtn.title = label;
    themeBtn.setAttribute("aria-pressed", String(isLight));
  };
  syncIntroThemeBtn();
  themeBtn.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("nlp_part2_theme", next);
    } catch {
      // Ignore storage errors
    }
    const navToggle = document.getElementById("theme-toggle");
    if (navToggle) navToggle.setAttribute("aria-pressed", String(next === "dark"));
    syncIntroThemeBtn();
  });

  const topActions = document.createElement("div");
  topActions.className = "intro-top-actions";
  topActions.append(themeBtn, skipBtn);
  topbar.append(stepsNav, topActions);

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

  root.append(glowOrb, crowdLayer, progressTrack, topbar, stage, bottom);

  function closeIntro({ skipHeroFocus = false, afterClose } = {}) {
    clearTypingTimers();
    destroyCrowd();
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
      if (afterClose) {
        afterClose();
      } else if (!skipHeroFocus) {
        const heroTitle = document.getElementById("hero-title");
        if (heroTitle) {
          heroTitle.setAttribute("tabindex", "-1");
          heroTitle.focus();
        }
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

    btns.hidden = step === 0;
    prevBtn.hidden = step === 0;
    nextBtn.textContent = step === totalSteps - 1 ? "Mulai demo →" : "Lanjut →";
    stage.replaceChildren();

    const act = document.createElement("div");
    act.className = "intro-act";

    if (step === 0) {
      act.classList.add("intro-hero");
      const kicker = document.createElement("span");
      kicker.className = "intro-kicker";
      kicker.textContent = "01 · Pembukaan & Masalah";

      const h1 = document.createElement("h1");
      h1.className = "intro-hero-title";
      h1.innerHTML = `Komentar warga,<br>masuk ke <span class="intro-underline-wrap">bidang mana?<svg viewBox="0 0 520 22" preserveAspectRatio="none" class="intro-underline-svg" aria-hidden="true"><defs><linearGradient id="intro-ul-grad" x1="0" x2="1"><stop stop-color="#78B8F9"/><stop offset=".55" stop-color="#5667FF"/><stop offset="1" stop-color="#4D2FF9"/></linearGradient></defs><path pathLength="1" d="M6 14C120 4 300 3 514 12" class="intro-underline-path" stroke="url(#intro-ul-grad)"/></svg></span>`;

      const sub = document.createElement("p");
      sub.className = "intro-hero-sub";
      sub.textContent =
        "Setiap hari ribuan keluhan publik masuk tanpa label. Sistem ini memilah komentar warga secara otomatis ke 5 bidang layanan pemerintah menggunakan Bi-LSTM & IndoBERT.";

      const ctas = document.createElement("div");
      ctas.className = "intro-hero-ctas";

      const startBtn = document.createElement("button");
      startBtn.type = "button";
      startBtn.className = "intro-cta-glow";
      startBtn.innerHTML = `<span class="intro-cta-sweep" aria-hidden="true"></span><span>Lihat Cara Kerja →</span>`;
      startBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        goNext();
      });

      const directBtn = document.createElement("button");
      directBtn.type = "button";
      directBtn.className = "intro-cta-ghost";
      directBtn.textContent = "Langsung ke Demo";
      directBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeIntro();
      });
      ctas.append(startBtn, directBtn);

      const compWrap = document.createElement("div");
      compWrap.className = "intro-composer-wrap";
      const compCap = document.createElement("p");
      compCap.className = "intro-composer-caption";
      compCap.textContent = "Tulis komentar langsung di sini atau klik Proses → untuk uji contoh";

      const compBox = document.createElement("div");
      compBox.className = "intro-composer-box";
      const compBorder = document.createElement("div");
      compBorder.className = "intro-composer-border";
      compBorder.setAttribute("aria-hidden", "true");

      const compRow = document.createElement("div");
      compRow.className = "intro-composer-row";
      const compPrompt = document.createElement("div");
      compPrompt.className = "intro-composer-prompt";

      const compPrefix = document.createElement("span");
      compPrefix.className = "intro-composer-prefix";
      compPrefix.textContent = "Klasifikasikan:";

      const inputWrap = document.createElement("div");
      inputWrap.className = "intro-composer-input-wrap";

      const compInput = document.createElement("input");
      compInput.type = "text";
      compInput.className = "intro-composer-input";
      compInput.setAttribute("aria-label", "Tulis komentar warga untuk langsung diklasifikasikan");
      compInput.autocomplete = "off";

      const ghostWrap = document.createElement("span");
      ghostWrap.className = "intro-composer-ghost";
      ghostWrap.setAttribute("aria-hidden", "true");
      const thingEl = document.createElement("b");
      const caretEl = document.createElement("span");
      caretEl.className = "intro-caret";
      ghostWrap.append(thingEl, caretEl);

      inputWrap.append(compInput, ghostWrap);
      compPrompt.append(compPrefix, inputWrap);

      const phrases = [
        {
          short: "jalan berlubang di depan sekolah",
          cat: "Infrastruktur",
          fallback: "Aplikasinya keren banget, bisa bantu aku buat bikin laporan jalan rusak nasional ataupun provinsi.",
        },
        {
          short: "antrean puskesmas terlalu lama",
          cat: "Kesehatan",
          fallback: "Mohon perbaikan layanan antrean puskesmas karena pasien harus menunggu terlalu lama sejak pagi.",
        },
        {
          short: "pengurusan KTP masih lambat",
          cat: "Pelayanan Administrasi",
          fallback: "Proses pengurusan KTP di kelurahan masih lambat dan sistem antrean online sering error.",
        },
        {
          short: "beasiswa siswa belum cair",
          cat: "Pendidikan",
          fallback: "Kami menanyakan bagaimana kejelasan pencairan dana beasiswa siswa sekolah yang sudah diajukan.",
        },
        {
          short: "bus trans kota sering telat",
          cat: "Transportasi Publik",
          fallback: "Jadwal kedatangan bus trans kota di halte sering terlambat dan armadanya kurang saat jam berangkat kerja.",
        },
      ];
      let ti = 0;
      let ci = phrases[0].short.length;
      let deleting = false;
      thingEl.textContent = phrases[0].short;

      const syncGhostVisibility = () => {
        const hasVal = compInput.value.length > 0;
        const isFocused = document.activeElement === compInput;
        ghostWrap.hidden = hasVal || isFocused;
      };

      compInput.addEventListener("focus", syncGhostVisibility);
      compInput.addEventListener("blur", syncGhostVisibility);
      compInput.addEventListener("input", syncGhostVisibility);

      const runShortcut = (e) => {
        e.stopPropagation();
        const typed = compInput.value.trim();
        const item = phrases[ti];
        const chosen = typed || currentExamples?.per_label?.[item.cat]?.[0] || item.fallback;
        closeIntro({
          skipHeroFocus: true,
          afterClose: () => {
            if (onShortcut) onShortcut(chosen);
          },
        });
      };

      compInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          runShortcut(e);
        }
      });

      compBox.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!e.target.closest("button")) {
          compInput.focus();
        }
      });

      const compGo = document.createElement("button");
      compGo.type = "button";
      compGo.className = "intro-composer-go";
      compGo.textContent = "Proses →";
      compGo.addEventListener("click", runShortcut);

      compRow.append(compPrompt, compGo);
      compBox.append(compBorder, compRow);
      compWrap.append(compCap, compBox);

      if (!prefersReducedMotion()) {
        composerInterval = window.setInterval(() => {
          if (compInput.value.length > 0 || document.activeElement === compInput) return;
          const word = phrases[ti].short;
          if (!deleting) {
            ci += 1;
            if (ci > word.length) {
              deleting = true;
              ci = word.length + 10;
            }
          } else {
            ci -= 1;
            if (ci < 0) {
              deleting = false;
              ti = (ti + 1) % phrases.length;
              ci = 0;
            }
          }
          thingEl.textContent = word.slice(0, Math.max(0, Math.min(ci, word.length)));
        }, 65);
      }

      act.append(kicker, h1, sub, ctas, compWrap);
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
        card.className = "intro-decision-card anim-stamp-shake";

        const top = document.createElement("div");
        top.className = "intro-decision-top";
        const left = document.createElement("div");
        const lbl = document.createElement("div");
        lbl.className = "intro-quote";
        typeIntoElement(lbl, `${predictResult.label} · ${formatPercent(predictResult.prob, 1)}`, typingTimers);
        left.appendChild(lbl);

        const stamp = createStampSlam({
          title: "TERKLASIFIKASI",
          sub: predictResult.label,
          tone: resolveStampTone(predictResult.label, { lowConfidence: predictResult.low_confidence }),
          animate: true,
        });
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
      return;
    }
    if (e.target.closest("input, textarea")) return;
    if (e.key === "ArrowRight" || e.key === " ") {
      if (document.activeElement?.tagName === "BUTTON" && e.key === " ") return;
      e.preventDefault();
      goNext();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev();
    }
  }

  stage.addEventListener("click", (e) => {
    if (e.target.closest("button, a, input, textarea, .intro-composer-box")) return;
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
      currentExamples = nextExamples;
      if (nextExamples?.per_label?.Infrastruktur?.[0]) {
        sampleText = nextExamples.per_label.Infrastruktur[0];
        if (step === 0 || step === 1) renderStep();
      }
    },
  };
}
