/**
 * card-transition.js
 * FLIP transition: folder-fan-card (kartu anggota) <-> folder-modal (panel detail).
 *
 * Prinsip:
 *  - Kartu terbang dalam ukuran aslinya (scale 1) lalu membesar SERAGAM
 *    sampai menutup panel modal, jadi teks/gambar tidak pernah gepeng.
 *  - clip-path inset(...) dipakai untuk memotong sisa kartu supaya
 *    bentuk akhirnya persis sama dengan panel modal.
 *  - Hanya transform, clip-path, dan opacity yang dianimasikan.
 *  - Posisi akhir = kotak panel modal asli (pixel-identik).
 */

function getRotation(el) {
  const cs = window.getComputedStyle(el);
  const transform = cs.transform || cs.webkitTransform || "";
  if (!transform || transform === "none") return 0;

  const rot = transform.match(/rotate\(([\d.-]+)deg\)/);
  if (rot) return parseFloat(rot[1]);

  const m = transform.match(/matrix\(([^)]+)\)/);
  if (m) {
    const v = m[1].split(",").map(parseFloat);
    return (Math.atan2(v[1], v[0]) * 180) / Math.PI;
  }
  return 0;
}

/** Spring ringan: overshoot ~1.5%, memakai linear() bila didukung. */
function buildSpring() {
  const supported =
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("animation-timing-function", "linear(0, 1)");
  if (!supported) return "cubic-bezier(0.22, 1, 0.36, 1)";

  const steps = 48;
  const damping = 5.5;
  const freq = 4.2;
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const value = 1 - Math.exp(-damping * t) * (Math.cos(freq * t) + (damping / freq) * Math.sin(freq * t));
    pts.push(value.toFixed(4));
  }
  pts[0] = "0";
  pts[pts.length - 1] = "1";
  return `linear(${pts.join(", ")})`;
}

const SPRING = buildSpring();
const EASE_STOP = "cubic-bezier(0.22, 1, 0.36, 1)";

function createStage(w, h) {
  const stage = document.createElement("div");
  stage.className = "card-flyer-stage";
  stage.setAttribute("aria-hidden", "true");
  stage.style.width = `${w}px`;
  stage.style.height = `${h}px`;
  return stage;
}

function cloneCard(cardEl, w, h) {
  const copy = cardEl.cloneNode(true);
  copy.classList.add("card-flyer-thumb");
  copy.removeAttribute("id");
  copy.setAttribute("aria-hidden", "true");
  copy.tabIndex = -1;
  Object.assign(copy.style, {
    position: "absolute",
    inset: "auto",
    left: "0px",
    top: "0px",
    width: `${w}px`,
    height: `${h}px`,
    margin: "0px",
    padding: copy.tagName === "BUTTON" ? "0px" : "",
    transform: "none",
    transformOrigin: "center center",
    transition: "none",
    opacity: "1",
    pointerEvents: "none",
    boxShadow: "none",
    zIndex: "1",
  });
  return copy;
}

function clonePanel(panelEl, w, h, left, top) {
  const copy = panelEl.cloneNode(true);
  copy.classList.add("card-flyer-panel");
  copy.setAttribute("aria-hidden", "true");
  Object.assign(copy.style, {
    position: "absolute",
    left: `${left}px`,
    top: `${top}px`,
    width: `${w}px`,
    height: `${h}px`,
    minHeight: "0px",
    maxHeight: "none",
    margin: "0px",
    aspectRatio: "auto",
    transform: "none",
    transition: "none",
    opacity: "0",
    visibility: "visible",
    backgroundColor: "var(--card)",
    pointerEvents: "none",
    zIndex: "2",
  });
  return copy;
}

function measureFlight(cardEl, panelEl) {
  const cardRect = cardEl.getBoundingClientRect();
  const panelRect = panelEl.getBoundingClientRect();

  const cardW = cardEl.offsetWidth || cardRect.width || 1;
  const cardH = cardEl.offsetHeight || cardRect.height || 1;
  const panelW = panelEl.offsetWidth || panelRect.width || 1;
  const panelH = panelEl.offsetHeight || panelRect.height || 1;

  const cardCx = cardRect.left + cardRect.width / 2;
  const cardCy = cardRect.top + cardRect.height / 2;
  const panelCx = panelRect.left + panelW / 2;
  const panelCy = panelRect.top + panelH / 2;

  // Skala seragam: cukup besar untuk menutupi panel di kedua sisi.
  const scale = Math.max(panelW / cardW, panelH / cardH);

  // Ukuran panel di koordinat lokal stage (sebelum diskalakan).
  const panelLocalW = panelW / scale;
  const panelLocalH = panelH / scale;
  const cropX = Math.max(0, (cardW - panelLocalW) / 2);
  const cropY = Math.max(0, (cardH - panelLocalH) / 2);

  const dialog = panelEl.closest(".folder-modal");
  const radius = dialog ? parseFloat(window.getComputedStyle(dialog).borderTopLeftRadius) || 0 : 0;
  const localRadius = radius / scale;

  const cardTransform = `translate(${cardCx - cardW / 2}px, ${cardCy - cardH / 2}px) rotate(${getRotation(cardEl)}deg) scale(1)`;
  const panelTransform = `translate(${panelCx - cardW / 2}px, ${panelCy - cardH / 2}px) rotate(0deg) scale(${scale})`;

  const cardClip = "inset(0px 0px 0px 0px round 0px 0px 0px 0px)";
  const panelClip = `inset(${cropY}px ${cropX}px ${cropY}px ${cropX}px round ${localRadius}px 0px 0px ${localRadius}px)`;

  return {
    cardW,
    cardH,
    cardTransform,
    panelTransform,
    cardClip,
    panelClip,
    panelLocalW,
    panelLocalH,
    cropX,
    cropY,
  };
}

function buildFlyer(cardEl, panelEl, geom) {
  const stage = createStage(geom.cardW, geom.cardH);
  const thumb = cloneCard(cardEl, geom.cardW, geom.cardH);
  const panel = clonePanel(panelEl, geom.panelLocalW, geom.panelLocalH, geom.cropX, geom.cropY);
  stage.append(thumb, panel);
  document.body.appendChild(stage);
  return { stage, thumb, panel };
}

function stop(anim) {
  if (!anim) return;
  try {
    anim.cancel();
  } catch (_) {
    /* noop */
  }
}

/**
 * Kembalikan opacity elemen ke nilai CSS-nya tanpa memicu transition
 * (kartu punya `transition: opacity 260ms` yang bikin kartu "kedip").
 */
export function releaseCardOpacity(el, prevTransition) {
  if (!el) return;
  el.style.transition = "none";
  el.style.opacity = "";
  void el.offsetWidth;
  el.style.transition = prevTransition || "";
}

/**
 * Buka: kartu -> panel kiri modal.
 * onReveal dipanggil tepat sebelum flyer dibuang (satu frame dengan modal asli).
 */
export function runCardFlip({ cardEl, panelEl, backdropEl, onReveal }) {
  const reveal = typeof onReveal === "function" ? onReveal : () => {};
  const geom = measureFlight(cardEl, panelEl);
  const { stage, thumb, panel } = buildFlyer(cardEl, panelEl, geom);

  // Kartu asli hilang seketika (slot tetap), transisi CSS dimatikan sementara.
  const prevCardTransition = cardEl.style.transition;
  cardEl.style.transition = "none";
  cardEl.style.opacity = "0";

  stage.style.transform = geom.cardTransform;
  stage.style.clipPath = geom.cardClip;

  const stageAnim = stage.animate(
    [
      { transform: geom.cardTransform, clipPath: geom.cardClip },
      { transform: geom.panelTransform, clipPath: geom.panelClip },
    ],
    { duration: 620, easing: SPRING, fill: "both" }
  );

  // Crossfade kartu -> panel (30%..62%).
  const fadeOut = thumb.animate(
    [
      { opacity: 1, offset: 0 },
      { opacity: 1, offset: 0.3 },
      { opacity: 0, offset: 0.62 },
      { opacity: 0, offset: 1 },
    ],
    { duration: 620, easing: "linear", fill: "both" }
  );

  const fadeIn = panel.animate(
    [
      { opacity: 0, offset: 0 },
      { opacity: 0, offset: 0.3 },
      { opacity: 1, offset: 0.62 },
      { opacity: 1, offset: 1 },
    ],
    { duration: 620, easing: "linear", fill: "both" }
  );

  const backdropAnim = backdropEl.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 400,
    delay: 60,
    easing: "ease-out",
    fill: "both",
  });

  let settled = false;
  let reversed = false;

  function detachStage() {
    stage.remove();
    stop(fadeOut);
    stop(fadeIn);
  }

  stageAnim.onfinish = () => {
    if (settled || reversed) return;
    settled = true;
    reveal();
    backdropAnim.cancel();
    backdropEl.style.opacity = "1";
    detachStage();
  };

  return {
    cancel() {
      if (settled) return;
      settled = true;
      stop(stageAnim);
      stop(backdropAnim);
      detachStage();
      releaseCardOpacity(cardEl, prevCardTransition);
    },

    /** Balik arah dari posisi animasi saat ini (klik saat animasi berjalan). */
    reverse(onDone) {
      if (settled) return;
      reversed = true;

      const cs = window.getComputedStyle(stage);
      const curTransform = cs.transform;
      const curClip = cs.clipPath;
      const thumbOpacity = parseFloat(window.getComputedStyle(thumb).opacity);
      const panelOpacity = parseFloat(window.getComputedStyle(panel).opacity);
      const backdropOpacity = parseFloat(window.getComputedStyle(backdropEl).opacity);

      const backAnim = stage.animate(
        [
          { transform: curTransform, clipPath: curClip },
          { transform: geom.cardTransform, clipPath: geom.cardClip },
        ],
        { duration: 420, easing: EASE_STOP, fill: "both" }
      );

      thumb.animate([{ opacity: thumbOpacity }, { opacity: 1 }], {
        duration: 220,
        easing: "ease-out",
        fill: "both",
      });

      panel.animate([{ opacity: panelOpacity }, { opacity: 0 }], {
        duration: 180,
        easing: "ease-out",
        fill: "both",
      });

      backdropAnim.cancel();
      backdropEl.style.opacity = "";
      const backBackdrop = backdropEl.animate(
        [{ opacity: backdropOpacity }, { opacity: 0 }],
        { duration: 300, easing: "ease-out", fill: "both" }
      );

      backAnim.onfinish = () => {
        if (settled) return;
        settled = true;
        stop(backBackdrop);
        stage.remove();
        releaseCardOpacity(cardEl, prevCardTransition);
        if (typeof onDone === "function") onDone();
      };
    },
  };
}

/**
 * Tutup: panel kiri modal -> kartu asal.
 */
export function runCardFlipBack({ cardEl, panelEl, backdropEl, onDone }) {
  const done = typeof onDone === "function" ? onDone : () => {};
  const geom = measureFlight(cardEl, panelEl);
  const { stage, thumb, panel } = buildFlyer(cardEl, panelEl, geom);

  const prevCardTransition = cardEl.style.transition;
  cardEl.style.transition = "none";
  cardEl.style.opacity = "0";

  stage.style.transform = geom.panelTransform;
  stage.style.clipPath = geom.panelClip;
  panel.style.opacity = "1";
  thumb.style.opacity = "1";

  const stageAnim = stage.animate(
    [
      { transform: geom.panelTransform, clipPath: geom.panelClip },
      { transform: geom.cardTransform, clipPath: geom.cardClip },
    ],
    { duration: 480, easing: EASE_STOP, fill: "both" }
  );

  panel.animate(
    [
      { opacity: 1, offset: 0 },
      { opacity: 0, offset: 0.45 },
      { opacity: 0, offset: 1 },
    ],
    { duration: 480, easing: "linear", fill: "both" }
  );

  const backdropAnim = backdropEl.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 380,
    easing: "ease-out",
    fill: "both",
  });

  let settled = false;

  stageAnim.onfinish = () => {
    if (settled) return;
    settled = true;
    stage.remove();
    releaseCardOpacity(cardEl, prevCardTransition);
    done();
  };

  return {
    cancel() {
      if (settled) return;
      settled = true;
      stop(stageAnim);
      stop(backdropAnim);
      stage.remove();
      releaseCardOpacity(cardEl, prevCardTransition);
    },
  };
}
