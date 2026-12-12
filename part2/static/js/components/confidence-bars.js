import { formatPercent } from "../format.js";
import { STRINGS } from "../strings.js";
import { createSlidingNumber } from "./sliding-number.js";

const CATEGORY_ICONS = {
  Infrastruktur: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19h16"/><path d="M6 19 9 5h6l3 14"/><path d="M12 9v2"/><path d="M12 14v2"/></svg>`,
  Kesehatan: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M12 5v6"/><path d="M9 8h6"/></svg>`,
  "Pelayanan Administrasi": `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  Pendidikan: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`,
  "Transportasi Publik": `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>`,
};

const CROWN_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm0 2h14v2H5v-2z"/></svg>`;
const MEDAL_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="14" r="6"/><path d="M9 3h6l-1 5h-4z"/></svg>`;

function makeCategoryIcon(label, className = "lb-cat-icon") {
  const span = document.createElement("span");
  span.className = className;
  span.innerHTML = CATEGORY_ICONS[label] || CATEGORY_ICONS["Pelayanan Administrasi"];
  return span;
}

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
      badge.innerHTML = `${rankNum === 1 ? CROWN_SVG : MEDAL_SVG}<span>#${rankNum}</span>`;

      const iconCircle = makeCategoryIcon(item.label, `lb-podium-icon is-rank-${rankNum}`);

      const name = document.createElement("div");
      name.className = "lb-podium-name";
      name.textContent = item.label;

      const score = document.createElement("div");
      score.className = "lb-podium-score";
      score.appendChild(createSlidingNumber(formatPercent(item.prob, 1), { animate }));

      const step = document.createElement("div");
      step.className = `lb-podium-step is-rank-${rankNum}`;
      step.textContent = rankNum === 1 ? "TERTINGGI" : `POSISI ${rankNum}`;

      card.append(badge, iconCircle, name, score);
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
    const catIcon = makeCategoryIcon(item.label, `lb-row-icon ${isTop ? "is-top" : ""}`);
    const label = document.createElement("span");
    label.className = "chart-label";
    label.textContent = item.label;
    labelWrap.append(rankNum, catIcon, label);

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
