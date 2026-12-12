import { prefersReducedMotion } from "../format.js";

const TYPE_MS = 22;
const LINE_GAP_MS = 90;
const CARET_HOLD_MS = 1600;

/**
 * Reveals the hero title character by character. Characters are rendered up
 * front (opacity 0), so typing never reflows the headline. Replays cleanly
 * whenever #hero re-enters the viewport on scroll.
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
  let running = false;
  let hideTimer = 0;
  let hasLeftViewport = false;
  const timers = [];

  function clearTimers() {
    while (timers.length) window.clearTimeout(timers.pop());
    window.clearTimeout(hideTimer);
  }

  function measurePositions() {
    const lineRects = new Map();
    lines.forEach((l) => lineRects.set(l, l.getBoundingClientRect()));
    return timeline.map((entry) => {
      const charRect = entry.el.getBoundingClientRect();
      const lineRect = lineRects.get(entry.line);
      return {
        h: charRect.height * 0.76,
        x: charRect.right - lineRect.left + charRect.width * 0.08,
        y: charRect.top - lineRect.top + charRect.height * 0.14,
      };
    });
  }

  function placeCaret(pos) {
    if (!pos) return;
    caret.style.height = `${pos.h}px`;
    caret.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
  }

  function finish(instant = false) {
    done = true;
    running = false;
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

  function resetForReplay() {
    clearTimers();
    done = false;
    running = false;
    timeline.forEach((entry) => entry.el.classList.remove("is-on"));
    title.classList.remove("is-done");
    caret.classList.remove("is-blinking", "is-gone", "is-visible");
    lines[0].appendChild(caret);
  }

  function start() {
    if (running) return;
    if (done) resetForReplay();
    running = true;

    const positions = measurePositions();
    caret.classList.add("is-visible");

    const lastIdx = timeline.length - 1;
    timeline.forEach((entry, idx) => {
      timers.push(
        window.setTimeout(() => {
          entry.el.classList.add("is-on");
          if (entry.line !== caret.parentNode) entry.line.appendChild(caret);
          placeCaret(positions[idx]);
          if (idx === lastIdx) finish(false);
        }, entry.at)
      );
    });
  }

  if (prefersReducedMotion()) {
    finish(true);
    return { skip: () => finish(true), destroy: clearTimers };
  }

  const begin = () => window.setTimeout(start, 0);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(begin).catch(begin);
    timers.push(window.setTimeout(start, 800));
  } else {
    begin();
  }

  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) {
            hasLeftViewport = true;
          } else if (hasLeftViewport) {
            hasLeftViewport = false;
            start();
          }
        });
      },
      { threshold: 0.35 }
    );
    obs.observe(hero);
  }

  return {
    skip: () => finish(true),
    destroy: clearTimers,
  };
}
