import { prefersReducedMotion } from "../format.js";

/**
 * Konfigurasi efek kedalaman saat scroll.
 * Ubah angka di sini untuk menyetel rasa gerak.
 */
export const SCROLL_DEPTH_CONFIG = {
  enter: { opacity: 0, scale: 0.92, y: 48 },
  rest: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0.15, scale: 0.95, y: -24 },
  mobile: { maxWidth: 768, scale: 1, enterY: 20, exitY: -12 },
  staggerStep: 0.03,
  readZoneStart: 0.14,
  readZoneEnd: 0.86,
  lerpTauMs: 110,
  settleEpsilon: 0.0005,
};

const DEFAULT_SECTIONS = ["hero", "cara-kerja", "coba", "performa", "keliru", "dataset"];

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

/**
 * Hitung progres elemen [0..1] dari posisi scroll.
 * Untuk elemen yang lebih tinggi dari layar, fase masuk dihitung dari tepi atas
 * dan fase keluar dihitung dari tepi bawah agar tidak memudar saat masih dibaca.
 */
function computeElementProgress(rectTop, rectHeight, vh, cfg) {
  if (rectHeight > vh * 0.72) {
    // Masuk: tepi atas dari vh (0) ke 0.85 * vh (readZoneStart)
    const enterEnd = vh * 0.85;
    if (rectTop > enterEnd) {
      const span = Math.max(vh - enterEnd, 1);
      return clamp01((vh - rectTop) / span) * cfg.readZoneStart;
    }
    // Keluar: tepi bawah dari 0.15 * vh (readZoneEnd) ke 0 (1)
    const rectBottom = rectTop + rectHeight;
    const exitStart = vh * 0.15;
    if (rectBottom < exitStart) {
      const span = Math.max(exitStart, 1);
      const t = clamp01((exitStart - rectBottom) / span);
      return cfg.readZoneEnd + t * (1 - cfg.readZoneEnd);
    }
    return 0.5;
  }

  const travel = vh + rectHeight;
  if (travel <= 0) return 0.5;
  return clamp01((vh - rectTop) / travel);
}

function evalLayerState(progress, isMobile, cfg) {
  const enterY = isMobile ? cfg.mobile.enterY : cfg.enter.y;
  const exitY = isMobile ? cfg.mobile.exitY : cfg.exit.y;
  const enterScale = isMobile ? cfg.mobile.scale : cfg.enter.scale;
  const exitScale = isMobile ? cfg.mobile.scale : cfg.exit.scale;

  if (progress <= cfg.readZoneStart) {
    const t = easeOutCubic(progress / cfg.readZoneStart);
    return {
      opacity: lerp(cfg.enter.opacity, cfg.rest.opacity, t),
      scale: lerp(enterScale, cfg.rest.scale, t),
      y: lerp(enterY, cfg.rest.y, t),
    };
  }

  if (progress >= cfg.readZoneEnd) {
    const t = easeOutCubic((progress - cfg.readZoneEnd) / (1 - cfg.readZoneEnd));
    return {
      opacity: lerp(cfg.rest.opacity, cfg.exit.opacity, t),
      scale: lerp(cfg.rest.scale, exitScale, t),
      y: lerp(cfg.rest.y, exitY, t),
    };
  }

  return { ...cfg.rest };
}

function collectSectionLayers(wrapper, id) {
  if (id === "hero") {
    return [wrapper.querySelector(".hero-top"), wrapper.querySelector(".hero-bottom")].filter(Boolean);
  }
  if (id === "cara-kerja") {
    return [
      wrapper.querySelector(".section-title"),
      wrapper.querySelector(".section-sub"),
      ...wrapper.querySelectorAll(".pipeline-stage"),
    ].filter(Boolean);
  }
  if (id === "coba") {
    return [
      wrapper.querySelector(".bolt-badge-wrap"),
      wrapper.querySelector(".bolt-header"),
      wrapper.querySelector(".bolt-composer-shell"),
      wrapper.querySelector(".bolt-import-row"),
      wrapper.querySelector("#results-stage"),
    ].filter(Boolean);
  }
  if (id === "performa") {
    return [
      wrapper.querySelector(".section-title"),
      wrapper.querySelector("#split-summary"),
      wrapper.querySelector(".perf-tabs"),
      ...wrapper.querySelectorAll(".perf-metric-card"),
      ...wrapper.querySelectorAll(".perf-box"),
      wrapper.querySelector("#perf-narrative"),
    ].filter(Boolean);
  }
  if (id === "keliru") {
    return [
      wrapper.querySelector(".section-title"),
      wrapper.querySelector(".section-sub"),
      ...wrapper.querySelectorAll(".error-card"),
      wrapper.querySelector(".limitations-heading"),
      ...wrapper.querySelectorAll(".limitation-card"),
    ].filter(Boolean);
  }
  if (id === "dataset") {
    return [
      wrapper.querySelector(".section-title"),
      wrapper.querySelector(".section-sub"),
      ...wrapper.querySelectorAll(".ds-stat-card"),
      wrapper.querySelector(".intro-ds-left"),
      wrapper.querySelector(".intro-dataset-chart"),
    ].filter(Boolean);
  }
  return Array.from(wrapper.querySelectorAll(".section-title, .section-sub, .reveal")).filter(Boolean);
}

export function initScrollDepth({ sectionIds = DEFAULT_SECTIONS } = {}) {
  if (prefersReducedMotion()) return null;

  const sections = [];

  function collectSections() {
    const prevMap = new Map();
    sections.forEach((sec) => {
      sec.items.forEach((it) => prevMap.set(it.el, it.current));
    });

    sections.length = 0;

    sectionIds.forEach((id) => {
      const wrapper = document.getElementById(id);
      if (!wrapper) return;

      const layers = collectSectionLayers(wrapper, id);
      if (!layers.length) return;

      const items = layers.map((el, idx) => {
        el.classList.add("sd-item");
        const prev = prevMap.get(el);
        return {
          el,
          top: 0,
          height: 0,
          stagger: Math.min((idx % 4) * SCROLL_DEPTH_CONFIG.staggerStep, 0.18),
          current: typeof prev === "number" ? prev : 0.5,
          target: 0.5,
        };
      });

      sections.push({ id, wrapper, items });
    });
  }

  function measure() {
    const sy = window.scrollY;
    // Ukur dari posisi asli tanpa transform agar tidak bergeser saat resize
    sections.forEach((sec) => {
      sec.items.forEach((item) => {
        item.el.dataset.prevTransform = item.el.style.transform || "";
        item.el.style.transform = "none";
      });
    });

    sections.forEach((sec) => {
      sec.items.forEach((item) => {
        const rect = item.el.getBoundingClientRect();
        item.top = rect.top + sy;
        item.height = rect.height;
      });
    });

    sections.forEach((sec) => {
      sec.items.forEach((item) => {
        item.el.style.transform = item.el.dataset.prevTransform || "";
        delete item.el.dataset.prevTransform;
      });
    });
  }

  function updateTargets() {
    const sy = window.scrollY;
    const vh = window.innerHeight || 800;

    sections.forEach((sec) => {
      sec.items.forEach((item) => {
        const rectTop = item.top - sy;
        const baseProgress = computeElementProgress(rectTop, item.height, vh, SCROLL_DEPTH_CONFIG);
        const shifted = clamp01(baseProgress - item.stagger * (1 - baseProgress));
        item.target = shifted;
      });
    });
  }

  let rafId = 0;
  let lastTime = 0;

  function renderFrame(now) {
    const dt = lastTime ? Math.min(50, now - lastTime) : 16.7;
    lastTime = now;
    const alpha = 1 - Math.exp(-dt / SCROLL_DEPTH_CONFIG.lerpTauMs);
    const isMobile = window.innerWidth <= SCROLL_DEPTH_CONFIG.mobile.maxWidth;

    let anyMoving = false;

    sections.forEach((sec) => {
      sec.items.forEach((item) => {
        const diff = item.target - item.current;
        if (Math.abs(diff) > SCROLL_DEPTH_CONFIG.settleEpsilon) {
          item.current += diff * alpha;
          anyMoving = true;
        } else {
          item.current = item.target;
        }

        const st = evalLayerState(item.current, isMobile, SCROLL_DEPTH_CONFIG);
        const hasFocus = item.el.contains(document.activeElement);
        const opacity = hasFocus ? 1 : st.opacity;

        item.el.style.opacity = opacity.toFixed(3);
        if (isMobile) {
          item.el.style.transform = `translate3d(0, ${st.y.toFixed(1)}px, 0)`;
        } else {
          item.el.style.transform = `translate3d(0, ${st.y.toFixed(1)}px, 0) scale(${st.scale.toFixed(4)})`;
        }
      });
    });

    if (anyMoving) {
      rafId = window.requestAnimationFrame(renderFrame);
    } else {
      rafId = 0;
      lastTime = 0;
    }
  }

  function kick() {
    updateTargets();
    if (!rafId) {
      lastTime = 0;
      rafId = window.requestAnimationFrame(renderFrame);
    }
  }

  collectSections();
  measure();
  updateTargets();

  sections.forEach((sec) => {
    sec.items.forEach((item) => {
      item.current = item.target;
    });
  });
  renderFrame(performance.now());

  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener(
    "resize",
    () => {
      measure();
      kick();
    },
    { passive: true }
  );

  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(() => {
      collectSections();
      measure();
      kick();
    });
    sections.forEach((sec) => ro.observe(sec.wrapper));
  }

  return {
    refresh() {
      collectSections();
      measure();
      kick();
    },
  };
}
