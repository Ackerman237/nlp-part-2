import { prefersReducedMotion } from "../format.js";

function createDotsSvg() {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("width", "24");
  svg.setAttribute("height", "24");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "currentColor");
  svg.setAttribute("aria-hidden", "true");

  const coords = [
    { cx: "4", begin: "0s" },
    { cx: "12", begin: "0.1s" },
    { cx: "20", begin: "0.2s" },
  ];

  for (const item of coords) {
    const circle = document.createElementNS(svgNS, "circle");
    circle.setAttribute("cx", item.cx);
    circle.setAttribute("cy", "12");
    circle.setAttribute("r", "2.5");

    if (!prefersReducedMotion()) {
      const anim = document.createElementNS(svgNS, "animate");
      anim.setAttribute("attributeName", "cy");
      anim.setAttribute("values", "12;7;12");
      anim.setAttribute("dur", "0.6s");
      anim.setAttribute("begin", item.begin);
      anim.setAttribute("repeatCount", "indefinite");
      circle.appendChild(anim);
    }

    svg.appendChild(circle);
  }
  return svg;
}

export function createLoadingIndicator(messages, { delayDotsMs = 0, delayRowMs = 0 } = {}) {
  const row = document.createElement("div");
  row.className = "loading-row";
  if (delayRowMs > 0) row.hidden = true;

  const dotsWrap = document.createElement("span");
  dotsWrap.hidden = delayDotsMs > 0;
  dotsWrap.appendChild(createDotsSvg());

  const textEl = document.createElement("span");
  textEl.className = "shimmer-text";
  textEl.textContent = messages[0] || "";

  row.append(dotsWrap, textEl);

  let rowTimer = null;
  if (delayRowMs > 0) {
    rowTimer = setTimeout(() => {
      row.hidden = false;
    }, delayRowMs);
  }

  let dotsTimer = null;
  if (delayDotsMs > 0) {
    dotsTimer = setTimeout(() => {
      dotsWrap.hidden = false;
    }, delayDotsMs);
  }

  let idx = 0;
  let rotateTimer = null;
  if (messages.length > 1 && !prefersReducedMotion()) {
    rotateTimer = setInterval(() => {
      idx = (idx + 1) % messages.length;
      textEl.classList.add("is-switching");
      setTimeout(() => {
        textEl.textContent = messages[idx];
        textEl.classList.remove("is-switching");
      }, 300);
    }, 1500);
  }

  return {
    el: row,
    destroy() {
      if (rowTimer) clearTimeout(rowTimer);
      if (dotsTimer) clearTimeout(dotsTimer);
      if (rotateTimer) clearInterval(rotateTimer);
    },
  };
}
