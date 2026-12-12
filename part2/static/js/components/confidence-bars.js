import { formatPercent } from "../format.js";
import { STRINGS } from "../strings.js";
import { createSlidingNumber } from "./sliding-number.js";

export function createConfidenceBars(probs, { showMarkerLabel = false, animate = true } = {}) {
  const block = document.createElement("div");
  block.className = "chart-block lb-block";

  const header = document.createElement("div");
  header.className = "chart-header lb-header";
  const title = document.createElement("span");
  title.className = "label-caps";
  title.textContent = "Peringkat Bidang Layanan";
  const sub = document.createElement("span");
  sub.className = "lb-sub";
  sub.textContent = "Top 3 Podium & Skor 5 Kategori";
  header.append(title, sub);
  block.appendChild(header);

  // Top 3 Podium (rendered in visual order: #2, #1, #3)
  if (probs.length >= 3) {
    const podium = document.createElement("div");
    podium.className = "lb-podium";
    const order = [1, 0, 2]; // 2nd left, 1st center, 3rd right
    order.forEach((rankIdx) => {
      const item = probs[rankIdx];
      const rankNum = rankIdx + 1;
      const col = document.createElement("div");
      col.className = `lb-podium-slot is-rank-${rankNum}`;

      const card = document.createElement("div");
      card.className = "lb-podium-card";

      const badge = document.createElement("span");
      badge.className = `lb-rank-badge is-rank-${rankNum}`;
      badge.textContent = `#${rankNum}`;

      const name = document.createElement("div");
      name.className = "lb-podium-name";
      name.textContent = item.label;

      const score = document.createElement("div");
      score.className = "lb-podium-score";
      score.appendChild(createSlidingNumber(formatPercent(item.prob, 1), { animate }));

      const step = document.createElement("div");
      step.className = `lb-podium-step is-rank-${rankNum}`;

      card.append(badge, name, score);
      col.append(card, step);
      podium.appendChild(col);
    });
    block.appendChild(podium);
  }

  // Full 1-5 Rankings
  const rowsWrap = document.createElement("div");
  rowsWrap.className = "chart-rows lb-rankings";

  const total = probs.length;
  probs.forEach((item, idx) => {
    const isTop = idx === 0;
    const row = document.createElement("div");
    row.className = `chart-row lb-rank-row ${isTop ? "is-top" : ""}`;
    row.title = `${item.label}: ${formatPercent(item.prob, 2)}`;

    const labelWrap = document.createElement("div");
    labelWrap.className = "lb-row-left";
    const rankNum = document.createElement("span");
    rankNum.className = `lb-row-num ${isTop ? "is-top" : ""}`;
    rankNum.textContent = String(idx + 1);
    const label = document.createElement("span");
    label.className = "chart-label";
    label.textContent = item.label;
    labelWrap.append(rankNum, label);

    const track = document.createElement("div");
    track.className = "chart-track";

    const fill = document.createElement("div");
    fill.className = `chart-fill ${isTop ? "is-top" : ""} ${animate ? "anim-bar" : ""}`;
    fill.style.width = `${(item.prob * 100).toFixed(2)}%`;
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

    row.append(labelWrap, track, pctWrap);
    rowsWrap.appendChild(row);
  });

  block.appendChild(rowsWrap);
  return block;
}
