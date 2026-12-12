export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function countWords(text) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function formatPercent(prob, decimals = 1) {
  const val = prob * 100;
  return `${val.toFixed(decimals).replace(".", ",")}%`;
}

export function formatMs(ms) {
  return `${Math.round(ms)} ms`;
}

export function formatMetric(val) {
  if (typeof val !== "number" || Number.isNaN(val)) return "-";
  return (val * 100).toFixed(1).replace(".", ",") + "%";
}

export function snippet(text, maxLen = 60) {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen).trimEnd() + "...";
}
