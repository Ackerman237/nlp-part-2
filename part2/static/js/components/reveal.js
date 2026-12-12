import { prefersReducedMotion } from "../format.js";

function splitWords(el) {
  const text = el.textContent.trim().replace(/\s+/g, " ");
  if (!text) return;

  const words = text.split(" ");
  el.setAttribute("aria-label", text);
  el.textContent = "";

  words.forEach((word, idx) => {
    const span = document.createElement("span");
    span.className = "word";
    span.style.setProperty("--wi", idx);
    span.setAttribute("aria-hidden", "true");
    span.textContent = word;
    el.appendChild(span);
    if (idx < words.length - 1) {
      el.appendChild(document.createTextNode(" "));
    }
  });

  el.classList.add("words-reveal");
}

export function initRevealObserver() {
  document.querySelectorAll("[data-words]").forEach(splitWords);

  const items = document.querySelectorAll(".reveal, .words-reveal");
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  items.forEach((el) => obs.observe(el));
}

export function initScrollProgress() {
  const bar = document.getElementById("scroll-progress");
  if (!bar) return;

  let ticking = false;

  function update() {
    ticking = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(Math.max(window.scrollY / max, 0), 1) : 0;
    bar.style.transform = `scaleX(${progress})`;
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();
}

export function initMarquee() {
  const marquee = document.querySelector("[data-marquee]");
  if (!marquee || prefersReducedMotion()) return;

  const track = marquee.querySelector(".marquee-track");
  const group = track?.querySelector(".marquee-group");
  if (!track || !group) return;

  const clone = group.cloneNode(true);
  clone.setAttribute("aria-hidden", "true");
  track.appendChild(clone);
  track.classList.add("is-animated");
}

export function initConsoleOffscreenPause() {
  const consoleRoot = document.getElementById("console-root");
  if (!consoleRoot || !("IntersectionObserver" in window)) return;

  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        consoleRoot.classList.toggle("is-offscreen", !entry.isIntersecting);
      });
    },
    { threshold: 0 }
  );

  obs.observe(consoleRoot);
}
