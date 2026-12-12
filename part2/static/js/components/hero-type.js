import { prefersReducedMotion } from "../format.js";

const TYPE_MS = 34;
const LINE_GAP_MS = 140;
const CARET_HOLD_MS = 1300;

/**
 * Reveals the hero title character by character. Characters are rendered up
 * front (opacity 0), so typing never reflows the headline. The caret is an
 * absolutely positioned overlay that follows the last revealed glyph.
 */
export function initHeroTyping() {
  const hero = document.getElementById("hero");
  const title = document.getElementById("hero-title");
  if (!hero || !title) return;

  const lines = Array.from(title.querySelectorAll(".hero-line"));
  if (!lines.length) return;

  const timeline = [];
  let at = 0;

  lines.forEach((line, lineIdx) => {
    const text = line.dataset.text || line.textContent || "";
    line.textContent = "";
    if (lineIdx > 0) at += LINE_GAP_MS;

    Array.from(text).forEach((ch) => {
      const span = document.createElement("span");
      span.className = "type-char";
      span.textContent = ch;
      line.appendChild(span);
      at += TYPE_MS;
      timeline.push({ el: span, at, line });
    });
  });

  const caret = document.createElement("span");
  caret.className = "type-caret";
  caret.setAttribute("aria-hidden", "true");
  lines[0].appendChild(caret);

  let done = false;
  let started = false;
  let hideTimer = 0;
  const timers = [];

  function placeCaret(entry) {
    const charRect = entry.el.getBoundingClientRect();
    const lineRect = entry.line.getBoundingClientRect();
    caret.style.height = `${charRect.height * 0.76}px`;
    caret.style.transform =
      `translate(${charRect.right - lineRect.left + charRect.width * 0.08}px, ` +
      `${charRect.top - lineRect.top + charRect.height * 0.14}px)`;
  }

  function clearTimers() {
    while (timers.length) window.clearTimeout(timers.pop());
  }

  function finish(instant = false) {
    if (done) return;
    done = true;
    clearTimers();
    timeline.forEach((entry) => entry.el.classList.add("is-on"));
    title.classList.add("is-done");
    hero.classList.add("is-ready");

    if (instant) {
      caret.classList.add("is-gone");
      return;
    }

    caret.classList.add("is-blinking");
    hideTimer = window.setTimeout(() => {
      caret.classList.remove("is-blinking");
      caret.classList.add("is-gone");
    }, CARET_HOLD_MS);
  }

  function start() {
    if (done || started) return;
    started = true;
    caret.classList.add("is-visible");

    const last = timeline[timeline.length - 1];
    timeline.forEach((entry) => {
      timers.push(
        window.setTimeout(() => {
          if (done) return;
          entry.el.classList.add("is-on");
          if (entry.line !== caret.parentNode) entry.line.appendChild(caret);
          placeCaret(entry);
          if (entry === last) finish();
        }, entry.at)
      );
    });
  }

  const skip = () => finish(true);

  if (prefersReducedMotion() || (window.location.hash && window.location.hash !== "#top")) {
    skip();
  } else {
    const begin = () => window.setTimeout(start, 0);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(begin).catch(begin);
      timers.push(window.setTimeout(start, 1200));
    } else {
      begin();
    }
    ["pointerdown", "keydown", "wheel"].forEach((type) => {
      window.addEventListener(type, skip, { once: true, passive: true });
    });
    window.addEventListener("scroll", skip, { once: true, passive: true });
  }

  return {
    skip,
    destroy() {
      clearTimers();
      window.clearTimeout(hideTimer);
    },
  };
}
