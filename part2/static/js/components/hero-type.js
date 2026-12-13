import { prefersReducedMotion } from "../format.js";

const TYPE_MS = 22;
const LINE_GAP_MS = 90;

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

  function measureEntry(entry) {
    const h = entry.el.offsetHeight || 56;
    return {
      h: h * 0.76,
      x: entry.el.offsetLeft + entry.el.offsetWidth + Math.max(4, h * 0.06),
      y: entry.el.offsetTop + h * 0.14,
    };
  }

  function measurePositions() {
    return timeline.map(measureEntry);
  }

  function placeCaret(pos) {
    if (!pos) return;
    caret.style.height = `${pos.h}px`;
    caret.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
  }

  function syncFinalCaret() {
    if (!done || !timeline.length) return;
    const last = timeline[timeline.length - 1];
    if (last.line !== caret.parentNode) last.line.appendChild(caret);
    placeCaret(measureEntry(last));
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
    document.fonts.ready
      .then(() => {
        begin();
        syncFinalCaret();
      })
      .catch(begin);
    timers.push(window.setTimeout(start, 800));
  } else {
    begin();
  }
  window.addEventListener("resize", syncFinalCaret, { passive: true });

  return {
    skip: () => finish(true),
    destroy: clearTimers,
  };
}
