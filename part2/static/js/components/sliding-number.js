import { prefersReducedMotion } from "../format.js";

function buildColumns(el, formatted, animateFromZero) {
  el.replaceChildren();
  el.className = "sn";
  el.setAttribute("aria-label", formatted);
  el.dataset.snLen = String(formatted.length);

  let digitIdx = 0;
  for (const ch of formatted) {
    if (ch >= "0" && ch <= "9") {
      const col = document.createElement("span");
      col.className = "sn-col";
      col.setAttribute("aria-hidden", "true");

      const strip = document.createElement("span");
      strip.className = "sn-strip";
      for (let d = 0; d <= 9; d++) {
        const cell = document.createElement("span");
        cell.textContent = String(d);
        strip.appendChild(cell);
      }

      const targetDigit = Number(ch);
      if (prefersReducedMotion() || !animateFromZero) {
        strip.style.transform = `translateY(-${targetDigit}em)`;
      } else {
        strip.style.transform = "translateY(0em)";
        const delay = digitIdx * 40;
        strip.style.transitionDelay = `${delay}ms`;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            strip.style.transform = `translateY(-${targetDigit}em)`;
          });
        });
      }
      digitIdx += 1;
      col.appendChild(strip);
      el.appendChild(col);
    } else {
      const stat = document.createElement("span");
      stat.className = "sn-static";
      stat.setAttribute("aria-hidden", "true");
      stat.textContent = ch;
      el.appendChild(stat);
    }
  }
}

export function createSlidingNumber(formatted, { animate = true } = {}) {
  const el = document.createElement("span");
  buildColumns(el, formatted, animate);
  return el;
}

export function updateSlidingNumber(el, formatted) {
  if (prefersReducedMotion() || el.dataset.snLen !== String(formatted.length)) {
    el.style.opacity = "0";
    buildColumns(el, formatted, false);
    requestAnimationFrame(() => {
      el.style.transition = "opacity 150ms ease-out";
      el.style.opacity = "1";
    });
    return;
  }

  el.setAttribute("aria-label", formatted);
  const strips = el.querySelectorAll(".sn-strip");
  let digitIdx = 0;
  for (const ch of formatted) {
    if (ch >= "0" && ch <= "9" && strips[digitIdx]) {
      strips[digitIdx].style.transitionDelay = `${digitIdx * 40}ms`;
      strips[digitIdx].style.transform = `translateY(-${Number(ch)}em)`;
      digitIdx += 1;
    }
  }
}
