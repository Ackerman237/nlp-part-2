import { prefersReducedMotion } from "../format.js";

/**
 * Konfigurasi latar langit (jam, lintasan, kecepatan, dan kehalusan).
 */
export const SKY_CONFIG = {
  arc: {
    xStartPct: 6,
    xSpanPct: 88,
    basePct: 60,
    heightPct: 46,
    fadeBand: 0.08,
  },
  hours: {
    dayStart: 6,
    dayEnd: 18,
  },
  stars: {
    countDesktop: 36,
    countMobile: 20,
  },
  lerpTauMs: 180,
  settleEpsilon: 0.0005,
  demoCycleMs: 20000,
  fastHoursPerSec: 24 / 60, // 24 jam dalam 60 detik
};

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function getDecimalHour(date = new Date()) {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}

function formatHourDisplay(h) {
  const wrapped = ((h % 24) + 24) % 24;
  const totalMins = Math.floor(wrapped * 60 + 0.001) % 1440;
  const hh = String(Math.floor(totalMins / 60)).padStart(2, "0");
  const mm = String(totalMins % 60).padStart(2, "0");
  return `${hh}.${mm}`;
}

const MOON_PHASES = [
  { name: "Sabit", cutType: "circle", cx: 30, cy: 18, r: 14 },
  { name: "Separuh", cutType: "rect", x: 24 },
  { name: "Cembung", cutType: "circle", cx: 38, cy: 19, r: 14 },
  { name: "Purnama", cutType: "none" },
];

function getPeriodLabel(h, nightCycle = 0) {
  const hr = ((h % 24) + 24) % 24;
  if (hr >= 5 && hr < 11) return "Pagi";
  if (hr >= 11 && hr < 15) return "Siang";
  if (hr >= 15 && hr < 18.5) return "Sore";
  const phase = MOON_PHASES[nightCycle % MOON_PHASES.length];
  return `Malam · ${phase.name}`;
}

function computeBodyMetrics(u, containerW, containerH, cfg) {
  const xPct = cfg.arc.xStartPct + cfg.arc.xSpanPct * u;
  const yPct = cfg.arc.basePct - cfg.arc.heightPct * Math.sin(Math.PI * u);
  const fadeIn = smoothstep(0, cfg.arc.fadeBand, u);
  const fadeOut = 1 - smoothstep(1 - cfg.arc.fadeBand, 1, u);
  return {
    x: (xPct / 100) * containerW,
    y: (yPct / 100) * containerH,
    opacity: clamp01(fadeIn * fadeOut),
  };
}

function computeAtmosphereWeights(h) {
  const hr = ((h % 24) + 24) % 24;
  let dawn = 0;
  let day = 0;
  let dusk = 0;

  if (hr >= 4.5 && hr < 7.5) {
    dawn = smoothstep(4.5, 5.1, hr) * (1 - smoothstep(6.8, 7.5, hr));
  }
  if (hr >= 6.5 && hr < 15.8) {
    day = smoothstep(6.5, 7.3, hr) * (1 - smoothstep(15.0, 15.8, hr));
  }
  if (hr >= 15.0 && hr < 19.0) {
    dusk = smoothstep(15.0, 15.8, hr) * (1 - smoothstep(18.2, 19.0, hr));
  }
  const night = clamp01(1 - (dawn + day + dusk));
  return { dawn, day, dusk, night };
}

function createSunElement() {
  const wrap = document.createElement("div");
  wrap.className = "sky-body sky-sun-wrap";
  const halo = document.createElement("div");
  halo.className = "sky-halo sky-halo-sun";
  const rays = Array.from({ length: 8 }, (_, i) => {
    const angle = i * 45;
    return `<line x1="28" y1="3" x2="28" y2="9" transform="rotate(${angle} 28 28)"/>`;
  }).join("");
  wrap.innerHTML = "";
  wrap.appendChild(halo);
  const svgWrap = document.createElement("div");
  svgWrap.innerHTML = `
    <svg class="sky-sun-svg" viewBox="0 0 56 56" aria-hidden="true">
      <g class="sky-sun-rays" stroke="#FFB020" stroke-width="2.4" stroke-linecap="round">
        ${rays}
      </g>
      <circle cx="28" cy="28" r="15" fill="#FFB020"/>
    </svg>
  `;
  wrap.appendChild(svgWrap.firstElementChild);
  return wrap;
}

function createMoonElement() {
  const wrap = document.createElement("div");
  wrap.className = "sky-body sky-moon-wrap";
  const halo = document.createElement("div");
  halo.className = "sky-halo sky-halo-moon";
  wrap.appendChild(halo);
  const svgWrap = document.createElement("div");
  svgWrap.innerHTML = `
    <svg class="sky-moon-svg" viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <mask id="sky-moon-crescent">
          <rect width="48" height="48" fill="#fff"/>
          <circle id="sky-moon-cut-circle" cx="30" cy="18" r="14" fill="#000"/>
          <rect id="sky-moon-cut-rect" x="24" y="0" width="24" height="48" fill="#000" style="display:none"/>
        </mask>
      </defs>
      <circle cx="24" cy="24" r="16" fill="#E9ECFF" mask="url(#sky-moon-crescent)"/>
    </svg>
  `;
  wrap.appendChild(svgWrap.firstElementChild);
  return wrap;
}

function applyMoonPhase(moonEl, phaseIdx) {
  const phase = MOON_PHASES[phaseIdx % MOON_PHASES.length];
  const cutCircle = moonEl.querySelector("#sky-moon-cut-circle");
  const cutRect = moonEl.querySelector("#sky-moon-cut-rect");
  if (!cutCircle || !cutRect) return;

  if (phase.cutType === "circle") {
    cutCircle.style.display = "";
    cutCircle.setAttribute("cx", String(phase.cx));
    cutCircle.setAttribute("cy", String(phase.cy));
    cutCircle.setAttribute("r", String(phase.r));
    cutRect.style.display = "none";
  } else if (phase.cutType === "rect") {
    cutCircle.style.display = "none";
    cutRect.style.display = "";
    cutRect.setAttribute("x", String(phase.x));
  } else {
    cutCircle.style.display = "none";
    cutRect.style.display = "none";
  }
}

export function mountIntroSky(container) {
  if (!container) return null;

  const params = new URLSearchParams(window.location.search);
  const demoMode = params.get("demo") === "langit";
  const paramTheme = params.get("theme");
  const jamRaw = params.get("jam");
  const initialLocked =
    jamRaw !== null && jamRaw !== "" && !Number.isNaN(Number(jamRaw))
      ? ((Number(jamRaw) % 24) + 24) % 24
      : null;

  const layer = document.createElement("div");
  layer.className = "sky-layer";
  layer.setAttribute("aria-hidden", "true");

  const washDawn = document.createElement("div");
  washDawn.className = "sky-wash is-dawn";
  const washDay = document.createElement("div");
  washDay.className = "sky-wash is-day";
  const washDusk = document.createElement("div");
  washDusk.className = "sky-wash is-dusk";
  const washNight = document.createElement("div");
  washNight.className = "sky-wash is-night";

  const starsWrap = document.createElement("div");
  starsWrap.className = "sky-stars";
  const starCount = window.innerWidth <= 768 ? SKY_CONFIG.stars.countMobile : SKY_CONFIG.stars.countDesktop;
  for (let i = 0; i < starCount; i++) {
    const star = document.createElement("span");
    star.className = "sky-star";
    const size = i % 5 === 0 ? 3 : 2;
    star.style.width = `${size}px`;
    star.style.height = `${size}px`;
    star.style.left = `${(4 + ((i * 37) % 92)).toFixed(1)}%`;
    star.style.top = `${(6 + ((i * 53) % 82)).toFixed(1)}%`;
    star.style.setProperty("--twinkle-dur", `${(3.2 + (i % 6) * 0.65).toFixed(2)}s`);
    star.style.setProperty("--twinkle-delay", `${((i % 7) * 0.45).toFixed(2)}s`);
    starsWrap.appendChild(star);
  }

  const sunEl = createSunElement();
  const moonEl = createMoonElement();
  layer.append(washNight, washDawn, washDay, washDusk, starsWrap, moonEl, sunEl);
  container.prepend(layer);

  // Panel waktu controls
  const timeBtn = document.getElementById("sky-time-btn");
  const timePanel = document.getElementById("sky-time-panel");
  const timeReadout = document.getElementById("sky-time-readout");
  const timePeriod = document.getElementById("sky-time-period");
  const timeSlider = document.getElementById("sky-time-slider");
  const timeNowBtn = document.getElementById("sky-time-now");
  const speedBtns = Array.from(document.querySelectorAll(".sky-speed-btn"));

  const reduced = prefersReducedMotion();

  // Satu sumber kebenaran: waktu (jam desimal [0..24))
  let waktu = initialLocked !== null ? initialLocked : getDecimalHour();
  let speedMode = demoMode ? "cepat" : initialLocked !== null ? "jeda" : "nyata";
  let userChoseSpeed = false;
  let isDraggingSlider = false;
  let isVisible = true;
  let rafId = 0;
  let lastFrameTime = 0;
  let nightCycle = 0;
  let wasDay = waktu >= SKY_CONFIG.hours.dayStart && waktu < SKY_CONFIG.hours.dayEnd;

  const state = {
    sunX: 0, sunY: 0, sunOp: 0,
    moonX: 0, moonY: 0, moonOp: 0,
    dawn: 0, day: 0, dusk: 0, night: 0,
  };
  const target = { ...state };

  function syncThemeFromWaktu(h) {
    if (paramTheme === "dark" || paramTheme === "light") return;
    const isDay = h >= SKY_CONFIG.hours.dayStart && h < SKY_CONFIG.hours.dayEnd;
    const nextTheme = isDay ? "light" : "dark";
    if (document.documentElement.dataset.theme !== nextTheme) {
      document.documentElement.dataset.theme = nextTheme;
    }
  }

  function syncTargetsFromWaktu(h) {
    const w = container.clientWidth || window.innerWidth;
    const ch = container.clientHeight || window.innerHeight;
    const isDay = h >= SKY_CONFIG.hours.dayStart && h < SKY_CONFIG.hours.dayEnd;

    syncThemeFromWaktu(h);

    if (isDay) {
      const uSun = clamp01((h - 6) / 12);
      const sm = computeBodyMetrics(uSun, w, ch, SKY_CONFIG);
      target.sunX = sm.x;
      target.sunY = sm.y;
      target.sunOp = sm.opacity;
      target.moonOp = 0;
    } else {
      const uMoon = clamp01(((h + 6) % 24) / 12);
      const mm = computeBodyMetrics(uMoon, w, ch, SKY_CONFIG);
      target.moonX = mm.x;
      target.moonY = mm.y;
      target.moonOp = mm.opacity;
      target.sunOp = 0;
    }

    const atm = computeAtmosphereWeights(h);
    target.dawn = atm.dawn;
    target.day = atm.day;
    target.dusk = atm.dusk;
    target.night = atm.night;
  }

  function syncPanelUI() {
    if (timeReadout) timeReadout.textContent = formatHourDisplay(waktu);
    if (timePeriod) timePeriod.textContent = getPeriodLabel(waktu, nightCycle);
    if (timeSlider && !isDraggingSlider) {
      const mins = Math.floor((((waktu % 24) + 24) % 24) * 60) % 1440;
      timeSlider.value = String(Math.round(mins / 5) * 5);
    }
    speedBtns.forEach((b) => {
      b.classList.toggle("is-active", b.dataset.speed === speedMode);
    });
  }

  function applyDom() {
    sunEl.style.transform = `translate3d(${state.sunX.toFixed(1)}px, ${state.sunY.toFixed(1)}px, 0)`;
    sunEl.style.opacity = state.sunOp.toFixed(3);
    moonEl.style.transform = `translate3d(${state.moonX.toFixed(1)}px, ${state.moonY.toFixed(1)}px, 0)`;
    moonEl.style.opacity = state.moonOp.toFixed(3);

    washDawn.style.opacity = state.dawn.toFixed(3);
    washDay.style.opacity = state.day.toFixed(3);
    washDusk.style.opacity = state.dusk.toFixed(3);
    washNight.style.opacity = state.night.toFixed(3);

    const isNight = waktu < SKY_CONFIG.hours.dayStart || waktu >= SKY_CONFIG.hours.dayEnd;
    starsWrap.style.opacity = (isNight ? clamp01(state.night * 1.15) : 0).toFixed(3);
  }

  function tick(now) {
    if (!isVisible || document.hidden) {
      rafId = 0;
      lastFrameTime = 0;
      return;
    }

    const dt = lastFrameTime ? Math.min(50, now - lastFrameTime) : 16.7;
    lastFrameTime = now;

    if (!isDraggingSlider) {
      if (speedMode === "cepat") {
        const rate = demoMode ? 24 / (SKY_CONFIG.demoCycleMs / 1000) : SKY_CONFIG.fastHoursPerSec;
        waktu = (waktu + (dt / 1000) * rate) % 24;
      } else if (speedMode === "nyata") {
        waktu = (waktu + dt / 3600000) % 24;
      }
    }

    const nowIsDay = waktu >= SKY_CONFIG.hours.dayStart && waktu < SKY_CONFIG.hours.dayEnd;
    if (wasDay && !nowIsDay) {
      nightCycle = (nightCycle + 1) % MOON_PHASES.length;
      applyMoonPhase(moonEl, nightCycle);
    }
    wasDay = nowIsDay;

    syncTargetsFromWaktu(waktu);
    syncPanelUI();

    const alpha = reduced ? 1 : 1 - Math.exp(-dt / SKY_CONFIG.lerpTauMs);
    let moving = speedMode !== "jeda" && !isDraggingSlider;

    for (const key of Object.keys(state)) {
      const diff = target[key] - state[key];
      if (Math.abs(diff) > SKY_CONFIG.settleEpsilon) {
        state[key] += diff * alpha;
        moving = true;
      } else {
        state[key] = target[key];
      }
    }

    applyDom();

    if (moving) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = 0;
      lastFrameTime = 0;
    }
  }

  function kick() {
    if (!isVisible || document.hidden) return;
    if (!rafId) {
      lastFrameTime = 0;
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function jumpToWaktu(nextHour, { crossfadePlace = true } = {}) {
    const w = container.clientWidth || window.innerWidth;
    const ch = container.clientHeight || window.innerHeight;
    const willBeDay = nextHour >= SKY_CONFIG.hours.dayStart && nextHour < SKY_CONFIG.hours.dayEnd;

    waktu = ((nextHour % 24) + 24) % 24;
    if (wasDay && !willBeDay) {
      nightCycle = (nightCycle + 1) % MOON_PHASES.length;
      applyMoonPhase(moonEl, nightCycle);
    }
    wasDay = willBeDay;

    if (crossfadePlace) {
      // Benda yang baru muncul langsung ditempatkan di posisinya dan naik opacity-nya dengan mulus,
      // sementara benda lama tetap di posisinya dan turun opacity-nya.
      if (willBeDay && state.sunOp < 0.05) {
        const uSun = clamp01((waktu - 6) / 12);
        const sm = computeBodyMetrics(uSun, w, ch, SKY_CONFIG);
        state.sunX = sm.x;
        state.sunY = sm.y;
      } else if (!willBeDay && state.moonOp < 0.05) {
        const uMoon = clamp01(((waktu + 6) % 24) / 12);
        const mm = computeBodyMetrics(uMoon, w, ch, SKY_CONFIG);
        state.moonX = mm.x;
        state.moonY = mm.y;
      }
    }

    syncTargetsFromWaktu(waktu);
    syncPanelUI();
    kick();
  }

  // Initial snap
  applyMoonPhase(moonEl, nightCycle);
  syncTargetsFromWaktu(waktu);
  Object.assign(state, target);
  applyDom();
  syncPanelUI();
  if (speedMode !== "jeda") kick();

  // Panel open/close
  function setPanelOpen(open) {
    if (!timePanel || !timeBtn) return;
    timePanel.hidden = !open;
    timeBtn.setAttribute("aria-expanded", String(open));
  }

  if (timeBtn && timePanel) {
    timeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      setPanelOpen(timePanel.hidden);
    });
    timePanel.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("click", () => setPanelOpen(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !timePanel.hidden) setPanelOpen(false);
    });
  }

  if (timeSlider) {
    timeSlider.addEventListener("pointerdown", () => {
      isDraggingSlider = true;
    });
    timeSlider.addEventListener("input", () => {
      const nextH = Number(timeSlider.value) / 60;
      jumpToWaktu(nextH);
    });
    const finishSlide = () => {
      if (!isDraggingSlider) return;
      isDraggingSlider = false;
      if (speedMode === "jeda" || (!userChoseSpeed && speedMode === "nyata")) {
        speedMode = "cepat";
      }
      syncPanelUI();
      kick();
    };
    window.addEventListener("pointerup", finishSlide);
    timeSlider.addEventListener("change", () => {
      isDraggingSlider = false;
      if (speedMode === "jeda" || (!userChoseSpeed && speedMode === "nyata")) {
        speedMode = "cepat";
      }
      syncPanelUI();
      kick();
    });
  }

  speedBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextSpeed = btn.dataset.speed;
      if (!nextSpeed) return;
      speedMode = nextSpeed;
      userChoseSpeed = nextSpeed === "nyata";
      syncPanelUI();
      kick();
    });
  });

  if (timeNowBtn) {
    timeNowBtn.addEventListener("click", () => {
      speedMode = "nyata";
      userChoseSpeed = false;
      jumpToWaktu(getDecimalHour());
    });
  }

  window.addEventListener("sky:toggle-theme", () => {
    const currentlyDark = document.documentElement.dataset.theme === "dark";
    jumpToWaktu(currentlyDark ? 9 : 21);
  });

  document.addEventListener("visibilitychange", () => {
    const paused = document.hidden || !isVisible;
    layer.classList.toggle("is-paused", paused);
    if (!paused) {
      if (speedMode === "nyata" && initialLocked === null && !userChoseSpeed) {
        waktu = getDecimalHour();
      }
      syncTargetsFromWaktu(waktu);
      syncPanelUI();
      kick();
    }
  });

  window.addEventListener(
    "resize",
    () => {
      syncTargetsFromWaktu(waktu);
      Object.assign(state, target);
      applyDom();
    },
    { passive: true }
  );

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((e) => e.isIntersecting);
        layer.classList.toggle("is-paused", !isVisible || document.hidden);
        if (isVisible && !document.hidden) {
          syncTargetsFromWaktu(waktu);
          kick();
        }
      },
      { threshold: 0.02 }
    );
    io.observe(container);
  }

  return {
    jumpToWaktu,
    destroy() {
      window.cancelAnimationFrame(rafId);
      layer.remove();
    },
  };
}
