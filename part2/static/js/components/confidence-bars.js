import { formatPercent } from "../format.js";
import { STRINGS } from "../strings.js";
import { createSlidingNumber } from "./sliding-number.js";

export function createConfidenceBars(probs, { showMarkerLabel = false, animate = true } = {}) {
  const block = document.createElement("div");
  block.className = "chart-block";

  const header = document.createElement("div");
  header.className = "chart-header";
  const title = document.createElement("span");
  title.className = "label-caps";
  title.textContent = STRINGS.chartTitle;
  header.appendChild(title);
  block.appendChild(header);

  const rowsWrap = document.createElement("div");
  rowsWrap.className = "chart-rows";

  const total = probs.length;
  probs.forEach((item, idx) => {
    const isTop = idx === 0;
    const row = document.createElement("div");
    row.className = `chart-row ${isTop ? "is-top" : ""}`;
    row.title = `${item.label}: ${formatPercent(item.prob, 2)}`;

    const label = document.createElement("span");
    label.className = "chart-label";
    label.textContent = item.label;

    const track = document.createElement("div");
    track.className = "chart-track";

    const fill = document.createElement("div");
    fill.className = `chart-fill ${isTop ? "is-top" : ""} ${animate ? "anim-bar" : ""}`;
    fill.style.width = `${(item.prob * 100).toFixed(2)}%`;
    // Top bar lands last: 4th..1st get 0..180ms, top bar gets 240ms
    const delayMs = isTop ? (total - 1) * 60 : (total - 1 - idx) * 60;
    fill.style.setProperty("--bar-delay", `${delayMs}ms`);
    track.appendChild(fill);

    if (idx === 0) {
      const marker = document.createElement("div");
      marker.className = "chart-marker";
      marker.style.height = `calc(${total * 100}% + ${(total - 1) * 10}px + 8px)`;
      if (showMarkerLabel) {
        const markerText = document.createElement("span");
        markerText.className = "chart-marker-label";
        markerText.textContent = STRINGS.chartThreshold;
        marker.appendChild(markerText);
      }
      track.appendChild(marker);
    }

    const pctWrap = document.createElement("span");
    pctWrap.className = "chart-pct";
    pctWrap.appendChild(createSlidingNumber(formatPercent(item.prob, 1), { animate }));

    row.append(label, track, pctWrap);
    rowsWrap.appendChild(row);
  });

  block.appendChild(rowsWrap);
  return block;
}
