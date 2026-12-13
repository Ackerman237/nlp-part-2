import { prefersReducedMotion } from "../format.js";
import { createPhotoShuffler, loadTeamPhotoPool, TEAM_DATA } from "../team.js";
import { mountIntroSky } from "./sky.js";
import { releaseCardOpacity, runCardFlip, runCardFlipBack } from "./card-transition.js";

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

export function initIntro({ examples, onClose, onShortcut } = {}) {
  const root = document.getElementById("muat");
  if (!root) return null;

  const params = new URLSearchParams(window.location.search);
  if (params.get("intro") === "0") {
    root.hidden = true;
    if (onClose) onClose();
    return null;
  }

  let currentExamples = examples;
  let view = "home";
  let composerInterval = 0;
  let activeFanCards = [];
  let activeModalRef = { getEl: () => null, getIdx: () => null };

  function clearComposerTimer() {
    if (composerInterval) {
      window.clearInterval(composerInterval);
      composerInterval = 0;
    }
  }

  function applyPhotoToNode(container, imgClass, emptyClass, altText, nextSrc) {
    if (!container) return;
    const existingImg = container.querySelector(`.${imgClass}`);
    if (existingImg) {
      existingImg.src = nextSrc;
      return;
    }
    const empty = container.querySelector(`.${emptyClass}`);
    const img = document.createElement("img");
    img.src = nextSrc;
    img.alt = altText;
    img.className = imgClass;
    img.draggable = false;
    if (empty) {
      empty.replaceWith(img);
    } else {
      container.prepend(img);
    }
  }

  loadTeamPhotoPool().then((pool) => {
    const shuffler = createPhotoShuffler(pool);
    let lastRotateAt = Date.now();

    function rotateStep() {
      const used = [];
      [1, 2].forEach((idx) => {
        const member = TEAM_DATA.members[idx];
        if (!member || member.lockedPhoto) return;
        const nextSrc = shuffler.draw(used[0] || member.photo);
        if (!nextSrc) return;
        used.push(nextSrc);
        member.photo = nextSrc;

        const preload = new Image();
        preload.src = nextSrc;

        if (view === "info") {
          applyPhotoToNode(activeFanCards[idx], "folder-fan-img", "folder-fan-empty", member.name, nextSrc);
          const mEl = activeModalRef.getEl();
          if (mEl && activeModalRef.getIdx() === idx) {
            applyPhotoToNode(
              mEl.querySelector(".folder-modal-portrait"),
              "folder-modal-img",
              "folder-modal-empty",
              `Foto ${member.name}`,
              nextSrc
            );
          }
        }
      });
    }

    function syncPhotoRotation() {
      const now = Date.now();
      const elapsed = now - lastRotateAt;
      if (elapsed < 30000) return;
      const steps = Math.floor(elapsed / 30000);
      lastRotateAt += steps * 30000;
      const runSteps = Math.min(steps, pool.length || 1);
      for (let s = 0; s < runSteps; s++) {
        rotateStep();
      }
    }

    window.setInterval(syncPhotoRotation, 5000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) syncPhotoRotation();
    });
  });

  root.replaceChildren();
  root.className = "intro-overlay";
  root.hidden = false;

  const glowOrb = document.createElement("div");
  glowOrb.className = "intro-glow-orb";
  glowOrb.setAttribute("aria-hidden", "true");

  const crowdLayer = document.createElement("div");
  crowdLayer.className = "intro-crowd";
  crowdLayer.setAttribute("aria-hidden", "true");
  mountIntroCrowd(crowdLayer);

  const stage = document.createElement("div");
  stage.className = "intro-stage";

  const bottom = document.createElement("div");
  bottom.className = "intro-bottom";
  const hint = document.createElement("span");
  hint.className = "intro-hint";
  hint.textContent = "Gulir halaman ke bawah untuk melihat demo";
  bottom.append(hint);

  root.append(glowOrb, crowdLayer, stage, bottom);
  mountIntroSky(root);

  function closeIntro({ scrollToId = "hero", afterClose } = {}) {
    const target = scrollToId ? document.getElementById(scrollToId) : null;
    if (target) {
      target.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
    }
    if (afterClose) {
      window.setTimeout(afterClose, prefersReducedMotion() ? 0 : 280);
    }
  }

  function renderView() {
    clearComposerTimer();
    stage.replaceChildren();

    const act = document.createElement("div");
    act.className = "intro-act";

    if (view === "home") {
      act.classList.add("intro-hero");
      const kicker = document.createElement("span");
      kicker.className = "intro-kicker";
      kicker.textContent = "Klasifikasi Layanan Publik";

      const h1 = document.createElement("h1");
      h1.className = "intro-hero-title";
      h1.innerHTML = `Komentar warga,<br>masuk ke <span class="intro-underline-wrap">bidang mana?<svg viewBox="0 0 520 22" preserveAspectRatio="none" class="intro-underline-svg" aria-hidden="true"><defs><linearGradient id="intro-ul-grad" x1="0" x2="1"><stop stop-color="#78B8F9"/><stop offset=".55" stop-color="#5667FF"/><stop offset="1" stop-color="#4D2FF9"/></linearGradient></defs><path pathLength="1" d="M6 14C120 4 300 3 514 12" class="intro-underline-path" stroke="url(#intro-ul-grad)"/></svg></span>`;

      const sub = document.createElement("p");
      sub.className = "intro-hero-sub";
      sub.textContent =
        "Setiap hari ribuan keluhan publik masuk tanpa label. Sistem ini memilah komentar warga secara otomatis ke 5 bidang layanan pemerintah menggunakan Bi-LSTM & IndoBERT.";

      const ctas = document.createElement("div");
      ctas.className = "intro-hero-ctas";

      const infoBtn = document.createElement("button");
      infoBtn.type = "button";
      infoBtn.className = "intro-cta-glow";
      infoBtn.innerHTML = `<span class="intro-cta-sweep" aria-hidden="true"></span><span>About</span>`;
      infoBtn.addEventListener("click", () => {
        view = "info";
        renderView();
      });

      const directBtn = document.createElement("button");
      directBtn.type = "button";
      directBtn.className = "intro-cta-ghost";
      directBtn.textContent = "Langsung ke Demo";
      directBtn.addEventListener("click", () => {
        closeIntro({ scrollToId: "coba" });
      });
      ctas.append(infoBtn, directBtn);

      const compWrap = document.createElement("div");
      compWrap.className = "intro-composer-wrap";
      const compCap = document.createElement("p");
      compCap.className = "intro-composer-caption";
      compCap.textContent = "Tulis komentar langsung di sini atau klik Proses untuk uji contoh";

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

      const runShortcut = () => {
        const typed = compInput.value.trim();
        const item = phrases[ti];
        const chosen = typed || currentExamples?.per_label?.[item.cat]?.[0] || item.fallback;
        closeIntro({
          scrollToId: "coba",
          afterClose: () => {
            if (onShortcut) onShortcut(chosen);
          },
        });
      };

      compInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          runShortcut();
        }
      });

      compBox.addEventListener("click", (e) => {
        if (!e.target.closest("button")) {
          compInput.focus();
        }
      });

      const compGo = document.createElement("button");
      compGo.type = "button";
      compGo.className = "intro-composer-go";
      compGo.textContent = "Proses";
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
    } else {
      act.classList.add("intro-info-view", "intro-folder-view");

      const topRow = document.createElement("div");
      topRow.className = "intro-info-top";

      const kicker = document.createElement("span");
      kicker.className = "intro-kicker";
      kicker.textContent = "Tentang Kelompok 6";

      const closeX = document.createElement("button");
      closeX.type = "button";
      closeX.className = "intro-close-x";
      closeX.setAttribute("aria-label", "Tutup dan kembali");
      closeX.title = "Kembali";
      closeX.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>`;
      closeX.addEventListener("click", () => {
        view = "home";
        renderView();
      });
      topRow.append(kicker, closeX);

      let activeModalIdx = null;
      let modalEl = null;
      let currentTransition = null;
      let closing = false;
      let lastFocused = null;
      let openRevealTimer = 0;
      const fanCards = [];
      activeFanCards = fanCards;
      activeModalRef = { getEl: () => modalEl, getIdx: () => activeModalIdx };

      function resetIntroForClose() {
        fanCards.forEach((c) => {
          if (c) releaseCardOpacity(c);
        });
        folderCard.style.opacity = "";
      }

      function returnFocusTo(idx) {
        const target = (idx !== null && fanCards[idx]) || lastFocused;
        lastFocused = null;
        if (!target || typeof target.focus !== "function") return;
        try {
          target.focus({ preventScroll: true });
        } catch (_) {
          target.focus();
        }
      }

      function finishClose() {
        if (openRevealTimer) {
          window.clearTimeout(openRevealTimer);
          openRevealTimer = 0;
        }
        if (currentTransition) {
          currentTransition.cancel();
          currentTransition = null;
        }
        const idx = activeModalIdx;
        if (modalEl) {
          modalEl.remove();
          modalEl = null;
        }
        activeModalIdx = null;
        closing = false;
        document.body.style.overflow = "";
        window.removeEventListener("keydown", onModalKey);
        resetIntroForClose();
        returnFocusTo(idx);
      }

      function focusFirstControl() {
        if (!modalEl) return;
        const el =
          modalEl.querySelector('[data-nav="close"]') || modalEl.querySelector('[data-nav="next"]');
        if (!el) return;
        try {
          el.focus({ preventScroll: true });
        } catch (_) {
          el.focus();
        }
      }

      function revealContent() {
        if (!modalEl) return;
        const bodyEl = modalEl.querySelector(".folder-modal-body");
        if (!bodyEl) return;
        bodyEl.animate(
          [
            { opacity: 0.2, transform: "translateY(10px)" },
            { opacity: 1, transform: "translateY(0px)" },
          ],
          { duration: 360, delay: 45, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" }
        );
      }

      function closeModal() {
        if (!modalEl || closing) return;
        closing = true;

        const idx = activeModalIdx;
        const cardEl = idx !== null ? fanCards[idx] : null;
        const panelEl = modalEl.querySelector(".folder-modal-portrait");
        const reduced = prefersReducedMotion();

        // Masih animasi membuka: balik arah dari posisi sekarang, tanpa lompatan.
        if (currentTransition) {
          const opening = currentTransition;
          currentTransition = null;
          if (openRevealTimer) {
            window.clearTimeout(openRevealTimer);
            openRevealTimer = 0;
          }
          modalEl.classList.add("is-flying");
          if (typeof opening.reverse === "function") {
            opening.reverse(() => finishClose());
          } else {
            opening.cancel();
            finishClose();
          }
          return;
        }

        const modalBox = modalEl.querySelector(".folder-modal");
        if (modalBox && !reduced) {
          // Panel kiri langsung diambil alih flyer; sisi kanan (teks) memudar.
          if (panelEl) panelEl.style.visibility = "hidden";
          modalBox.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 120,
            easing: "ease-out",
            fill: "both",
          });
        }

        if (cardEl && panelEl && !reduced) {
          currentTransition = runCardFlipBack({
            cardEl,
            panelEl,
            backdropEl: modalEl,
            onDone: () => {
              currentTransition = null;
              finishClose();
            },
          });
        } else {
          modalEl.classList.remove("is-flying");
          const anim = modalEl.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: reduced ? 150 : 200,
            easing: "ease-out",
            fill: "both",
          });
          anim.onfinish = () => finishClose();
        }
      }

      function onModalKey(e) {
        if (activeModalIdx === null || closing || currentTransition) return;
        if (e.key === "Escape") {
          closeModal();
          return;
        }
        if (e.key === "ArrowLeft") {
          openModal((activeModalIdx - 1 + TEAM_DATA.members.length) % TEAM_DATA.members.length, null, -1);
        }
        if (e.key === "ArrowRight") {
          openModal((activeModalIdx + 1) % TEAM_DATA.members.length, null, 1);
        }
      }

      function buildModalHtml(m, idx) {
        const toolsHtml = (m.tools || []).map((t) => `<span class="rmc-spot-tag">${t}</span>`).join("");
        const photoMarkup = m.photo
          ? `<img src="${m.photo}" alt="Foto ${m.name}" class="folder-modal-img">`
          : `<div class="folder-modal-empty" aria-label="Placeholder foto ${m.name}"><svg viewBox="0 0 24 24" width="60" height="60" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M5 20.5a7 7 0 0 1 14 0"/></svg></div>`;
        return `
          <div class="folder-modal" role="dialog" aria-modal="true" aria-label="Detail ${m.name}">
            <div class="folder-modal-portrait">
              ${photoMarkup}
              <span class="rmc-spot-num">${m.num}</span>
            </div>
            <div class="folder-modal-body">
              <div class="folder-modal-top">
                <span class="folder-modal-counter">${idx + 1} / ${TEAM_DATA.members.length}</span>
                <div class="folder-modal-nav">
                  <button type="button" class="rmc-arrow-btn" data-nav="prev" aria-label="Anggota sebelumnya">
                    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5"/></svg>
                  </button>
                  <button type="button" class="rmc-arrow-btn" data-nav="next" aria-label="Anggota berikutnya">
                    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5"/></svg>
                  </button>
                  <button type="button" class="intro-close-x" data-nav="close" aria-label="Tutup detail">
                    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>
                  </button>
                </div>
              </div>
              <div class="rmc-spot-head">
                <div>
                  <h2 class="rmc-spot-name">${m.name}</h2>
                  <p class="rmc-spot-role">${m.role}</p>
                </div>
                <span class="rmc-spot-nim">${m.nim}</span>
              </div>
              <div class="rmc-spot-facts">
                <div><span>Program Studi</span><strong>${m.program || "Teknik Informatika"}</strong></div>
                <div><span>Institusi</span><strong>${m.campus || "UIN Alauddin Makassar"}</strong></div>
                <div><span>Fokus Utama</span><strong>${m.focus || "-"}</strong></div>
                <div><span>Nama Lengkap</span><strong>${m.fullName || `${m.name} (lengkapi di team.js)`}</strong></div>
              </div>
              <p class="rmc-spot-bio">${m.bio || ""}</p>
              <div class="rmc-spot-tags">${toolsHtml}</div>
            </div>
          </div>
        `;
      }

      function wireModalControls(idx) {
        modalEl.querySelector(".folder-modal-img")?.addEventListener("error", (e) => {
          const imgEl = e.currentTarget;
          const empty = document.createElement("div");
          empty.className = "folder-modal-empty";
          empty.setAttribute("aria-label", `Placeholder foto ${m.name}`);
          empty.innerHTML = `<svg viewBox="0 0 24 24" width="60" height="60" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M5 20.5a7 7 0 0 1 14 0"/></svg>`;
          imgEl.replaceWith(empty);
        });

        modalEl.querySelector('[data-nav="prev"]')?.addEventListener("click", () => {
          openModal((idx - 1 + TEAM_DATA.members.length) % TEAM_DATA.members.length, null, -1);
        });
        modalEl.querySelector('[data-nav="next"]')?.addEventListener("click", () => {
          openModal((idx + 1) % TEAM_DATA.members.length, null, 1);
        });
        modalEl.querySelector('[data-nav="close"]')?.addEventListener("click", closeModal);
      }

      function transitionContent(direction, reduced) {
        const panelEl = modalEl.querySelector(".folder-modal-portrait");
        const parts = modalEl.querySelectorAll(
          ".rmc-spot-head, .rmc-spot-facts, .rmc-spot-bio, .rmc-spot-tags"
        );
        const counterEl = modalEl.querySelector(".folder-modal-counter");
        const dx = reduced ? 0 : direction * 16;

        // Panel kiri (foto) + teks bergeser; bar navigasi tetap diam.
        [panelEl, ...parts, counterEl].forEach((el) => {
          if (!el) return;
          el.animate(
            [
              { opacity: reduced ? 0.4 : 0.2, transform: `translateX(${dx}px)` },
              { opacity: 1, transform: "translateX(0px)" },
            ],
            {
              duration: reduced ? 150 : 260,
              easing: "cubic-bezier(0.16, 1, 0.3, 1)",
              fill: "both",
            }
          );
        });
      }

      function openModal(idx, cardEl = null, dir = 0) {
        const m = TEAM_DATA.members[idx] || TEAM_DATA.members[0];
        const isFirst = !modalEl;
        const reduced = prefersReducedMotion();

        // Jangan menumpuk transisi: abaikan navigasi saat animasi masih jalan.
        if (!isFirst && (closing || currentTransition)) return;

        const prevIdx = activeModalIdx;
        activeModalIdx = idx;
        if (!lastFocused) lastFocused = cardEl || document.activeElement;

        if (isFirst) {
          modalEl = document.createElement("div");
          modalEl.className = "folder-modal-backdrop is-flip";
          modalEl.addEventListener("click", (e) => {
            if (e.target === modalEl) closeModal();
          });
          document.body.appendChild(modalEl);
          document.body.style.overflow = "hidden";
          window.addEventListener("keydown", onModalKey);
        }

        modalEl.innerHTML = buildModalHtml(m, idx);
        wireModalControls(idx);

        if (isFirst) {
          const panelEl = modalEl.querySelector(".folder-modal-portrait");

          // Kunci kipas dalam keadaan terbuka supaya posisi kartu asal stabil
          // (dipakai sebagai tujuan animasi saat modal ditutup).
          folderCard.classList.add("is-open");

          if (cardEl && panelEl && !reduced) {
            const thisModal = modalEl;
            thisModal.classList.add("is-flying");
            thisModal.style.opacity = "0";

            // Fase 2: panel kanan masuk pada 280ms, panel kiri menunggu flyer.
            openRevealTimer = window.setTimeout(() => {
              openRevealTimer = 0;
              if (modalEl !== thisModal) return;
              thisModal.classList.remove("is-flying");
              thisModal.classList.add("is-portrait-hidden");

              const box = thisModal.querySelector(".folder-modal");
              if (box) {
                box.animate([{ opacity: 0 }, { opacity: 1 }], {
                  duration: 460,
                  easing: "cubic-bezier(0.16, 1, 0.3, 1)",
                  fill: "both",
                });
              }

              const bodyEl = thisModal.querySelector(".folder-modal-body");
              if (!bodyEl) return;
              const stacked = window.matchMedia("(max-width: 760px)").matches;
              bodyEl.animate(
                [
                  { opacity: 0.2, transform: stacked ? "translateY(24px)" : "translateX(32px)" },
                  { opacity: 1, transform: "translate(0px, 0px)" },
                ],
                { duration: 460, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" }
              );
              thisModal
                .querySelectorAll(".rmc-spot-head, .rmc-spot-facts, .rmc-spot-bio, .rmc-spot-tags")
                .forEach((el) => {
                  el.animate(
                    [
                      { opacity: 0, transform: "translateY(10px)" },
                      { opacity: 1, transform: "translateY(0px)" },
                    ],
                    {
                      duration: 360,
                      delay: 145,
                      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
                      fill: "both",
                    }
                  );
                });
            }, 280);

            const controller = runCardFlip({
              cardEl,
              panelEl,
              backdropEl: modalEl,
              onReveal: () => {
                if (openRevealTimer) {
                  window.clearTimeout(openRevealTimer);
                  openRevealTimer = 0;
                }
                modalEl.classList.remove("is-flying");
                modalEl.classList.remove("is-portrait-hidden");
                modalEl.style.opacity = "1";
                if (currentTransition === controller) currentTransition = null;
                focusFirstControl();
              },
            });
            currentTransition = controller;
          } else {
            modalEl.style.opacity = "0";
            modalEl
              .animate([{ opacity: 0 }, { opacity: 1 }], {
                duration: reduced ? 150 : 220,
                easing: "ease-out",
                fill: "both",
              })
              .addEventListener("finish", () => {
                if (!modalEl) return;
                modalEl.style.opacity = "1";
                focusFirstControl();
              });
            if (!reduced) revealContent();
          }
        } else if (prevIdx !== idx) {
          if (prevIdx !== null && fanCards[prevIdx]) {
            releaseCardOpacity(fanCards[prevIdx]);
          }
          transitionContent(dir || (idx >= prevIdx ? 1 : -1), reduced);
        }
      }

      const folderCard = document.createElement("div");
      folderCard.className = "folder-card";

      const folderGlow = document.createElement("div");
      folderGlow.className = "folder-glow";
      folderGlow.setAttribute("aria-hidden", "true");

      const folderStage = document.createElement("div");
      folderStage.className = "folder-stage";

      const folderBack = document.createElement("div");
      folderBack.className = "folder-back";
      const folderTab = document.createElement("div");
      folderTab.className = "folder-tab";
      const folderFront = document.createElement("div");
      folderFront.className = "folder-front";
      const folderGloss = document.createElement("div");
      folderGloss.className = "folder-gloss";
      folderGloss.setAttribute("aria-hidden", "true");

      folderStage.append(folderBack, folderTab);

      TEAM_DATA.members.slice(0, 3).forEach((m, idx) => {
        const fan = document.createElement("button");
        fan.type = "button";
        fan.className = `folder-fan-card is-pos-${idx}`;
        fan.style.setProperty("--fan-delay", `${idx * 50}ms`);
        fan.setAttribute("aria-label", `Buka detail ${m.name}`);

        if (m.photo) {
          const img = document.createElement("img");
          img.src = m.photo;
          img.alt = m.name;
          img.className = "folder-fan-img";
          img.draggable = false;
          img.addEventListener("error", () => {
            const empty = document.createElement("div");
            empty.className = "folder-fan-empty";
            empty.innerHTML = `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M5 20.5a7 7 0 0 1 14 0"/></svg>`;
            img.replaceWith(empty);
          });
          fan.appendChild(img);
        } else {
          const empty = document.createElement("div");
          empty.className = "folder-fan-empty";
          empty.innerHTML = `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.5" r="4"/><path d="M5 20.5a7 7 0 0 1 14 0"/></svg>`;
          fan.appendChild(empty);
        }

        const scrim = document.createElement("span");
        scrim.className = "folder-fan-scrim";
        const label = document.createElement("span");
        label.className = "folder-fan-title";
        label.textContent = m.name;

        fan.append(scrim, label);
        fan.addEventListener("click", (e) => {
          e.stopPropagation();
          openModal(idx, fan);
        });
        fanCards[idx] = fan;
        folderStage.appendChild(fan);
      });

      folderStage.append(folderFront, folderGloss);

      const folderTitle = document.createElement("h2");
      folderTitle.className = "folder-title";
      folderTitle.textContent = TEAM_DATA.groupName;

      const folderSub = document.createElement("p");
      folderSub.className = "folder-sub";
      folderSub.textContent = `${TEAM_DATA.members.length} anggota · Teknik Informatika`;

      const folderHint = document.createElement("p");
      folderHint.className = "folder-hover-hint";
      folderHint.textContent = "Arahkan kursor atau klik untuk membuka";

      folderCard.addEventListener("click", () => {
        folderCard.classList.toggle("is-open");
      });

      folderCard.append(folderGlow, folderStage, folderTitle, folderSub, folderHint);

      const supNote = document.createElement("p");
      supNote.className = "intro-sup-note";
      supNote.innerHTML = `Asisten Dosen: <strong>${TEAM_DATA.supervisors.join(" · ")}</strong>`;

      act.append(topRow, folderCard, supNote);
    }

    stage.appendChild(act);
  }

  renderView();
  if (onClose) onClose();

  return {
    updateExamples(nextExamples) {
      currentExamples = nextExamples;
    },
  };
}
