import { STRINGS } from "../strings.js";

function tierForRank(rank, total, norm) {
  if (rank === 0) return 5;
  if (rank <= 2 || norm >= 0.65) return 4;
  if (rank <= 5 || norm >= 0.38) return 3;
  if (rank <= 11 || norm >= 0.15) return 2;
  return 1;
}

function packWordCloud(cloud, buttons) {
  const width = cloud.clientWidth || 560;
  const height = cloud.clientHeight || 240;
  const cx = width / 2;
  const cy = height / 2;
  const placed = [];
  const pad = 5;

  const overlaps = (r) =>
    r.left < 4 ||
    r.right > width - 4 ||
    r.top < 4 ||
    r.bottom > height - 4 ||
    placed.some(
      (p) =>
        !(
          r.right + pad <= p.left ||
          r.left >= p.right + pad ||
          r.bottom + pad <= p.top ||
          r.top >= p.bottom + pad
        )
    );

  buttons.forEach((btn, idx) => {
    const bw = btn.offsetWidth || 60;
    const bh = btn.offsetHeight || 24;

    if (idx === 0) {
      const rect = { left: cx - bw / 2, top: cy - bh / 2, right: cx + bw / 2, bottom: cy + bh / 2 };
      placed.push(rect);
      btn.style.left = `${Math.round(rect.left)}px`;
      btn.style.top = `${Math.round(rect.top)}px`;
      return;
    }

    let angle = idx * 2.1;
    let placedRect = null;
    for (let step = 0; step < 320; step++) {
      const radius = 10 + step * 1.45;
      const x = cx + Math.cos(angle) * radius * 1.35 - bw / 2;
      const y = cy + Math.sin(angle) * radius * 0.68 - bh / 2;
      const rect = { left: x, top: y, right: x + bw, bottom: y + bh };
      if (!overlaps(rect)) {
        placedRect = rect;
        break;
      }
      angle += 0.42;
    }

    if (placedRect) {
      placed.push(placedRect);
      btn.style.left = `${Math.round(placedRect.left)}px`;
      btn.style.top = `${Math.round(placedRect.top)}px`;
    } else {
      btn.hidden = true;
    }
  });
}

export function createExplainBlock(explain, { animate = true } = {}) {
  const block = document.createElement("div");
  block.className = "explain-block";

  const maxPosWeight = Math.max(0, ...explain.words.map((w) => w.weight));
  const noDominant = maxPosWeight < 0.01;

  const formatDrop = (w) => {
    const pts = w.weight * 100;
    const dec = Math.abs(pts) < 1 ? 2 : 1;
    const sign = pts >= 0 ? "-" : "+";
    return `Dihapus: selisih ${sign}${Math.abs(pts).toFixed(dec).replace(".", ",")} poin persen`;
  };

  const sentence = document.createElement("div");
  sentence.className = `highlighted-sentence ${noDominant ? "is-muted" : ""}`;

  const marksByIndex = new Map();
  explain.words.forEach((w, idx) => {
    if (idx > 0) sentence.appendChild(document.createTextNode(" "));
    if (w.norm > 0.05 && w.weight > 0) {
      const mark = document.createElement("mark");
      mark.textContent = w.word;
      const alpha = noDominant ? 0.06 : 0.12 + 0.36 * w.norm;
      mark.style.backgroundColor = `rgba(var(--console-mark-rgb), ${alpha.toFixed(2)})`;
      mark.title = formatDrop(w);
      marksByIndex.set(w.i, mark);
      sentence.appendChild(mark);
    } else {
      sentence.appendChild(document.createTextNode(w.word));
    }
  });
  block.appendChild(sentence);

  if (noDominant) {
    const note = document.createElement("p");
    note.className = "soft-hint";
    note.textContent = STRINGS.wcNone;
    block.appendChild(note);
  }

  // Deduplicate words (keep highest impact) and include up to 24 words for a dense cloud
  const seen = new Map();
  explain.words.forEach((w) => {
    const clean = w.word.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
    if (!clean || clean.length < 2) return;
    const prev = seen.get(clean);
    if (!prev || Math.abs(w.weight) > Math.abs(prev.weight)) {
      seen.set(clean, { ...w, displayWord: clean });
    }
  });

  const cloudWords = [...seen.values()]
    .sort((a, b) => {
      if ((a.weight > 0) !== (b.weight > 0)) return a.weight > 0 ? -1 : 1;
      return Math.abs(b.weight) - Math.abs(a.weight);
    })
    .slice(0, 24);

  const cloud = document.createElement("div");
  cloud.className = "wordcloud";

  if (cloudWords.length === 0) {
    const empty = document.createElement("p");
    empty.className = "soft-hint";
    empty.textContent = STRINGS.wcNone;
    cloud.appendChild(empty);
  } else {
    const buttonsByIndex = new Map();
    const allButtons = [];

    const highlightWord = (idx, active) => {
      marksByIndex.forEach((m, key) => {
        m.classList.toggle("is-hovered", active && key === idx);
        m.classList.toggle("is-dimmed", active && key !== idx);
      });
      buttonsByIndex.forEach((b, key) => {
        b.classList.toggle("is-hovered", active && key === idx);
      });
    };

    cloudWords.forEach((w, order) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const tier = tierForRank(order, cloudWords.length, w.norm);
      btn.className = `wc-word tier-${tier} ${order === 0 ? "is-strongest" : ""} ${animate ? "anim-word" : ""}`;
      btn.style.setProperty("--word-delay", `${Math.min(order, 12) * 35}ms`);
      btn.textContent = w.displayWord;
      const dropText = formatDrop(w);
      btn.title = dropText;

      const tooltip = document.createElement("span");
      tooltip.className = "wc-tooltip";
      tooltip.textContent = dropText;
      tooltip.hidden = true;
      btn.appendChild(tooltip);

      const enter = () => {
        tooltip.hidden = false;
        highlightWord(w.i, true);
      };
      const leave = () => {
        tooltip.hidden = true;
        highlightWord(w.i, false);
      };

      btn.addEventListener("mouseenter", enter);
      btn.addEventListener("mouseleave", leave);
      btn.addEventListener("focus", enter);
      btn.addEventListener("blur", leave);

      const linkedMark = marksByIndex.get(w.i);
      if (linkedMark) {
        linkedMark.addEventListener("mouseenter", enter);
        linkedMark.addEventListener("mouseleave", leave);
      }

      buttonsByIndex.set(w.i, btn);
      allButtons.push(btn);
      cloud.appendChild(btn);
    });

    requestAnimationFrame(() => packWordCloud(cloud, allButtons));
  }

  block.appendChild(cloud);

  if (explain.truncated) {
    const trunc = document.createElement("p");
    trunc.className = "soft-hint";
    trunc.textContent = STRINGS.wcTruncated(explain.analyzed);
    block.appendChild(trunc);
  }

  const captionRow = document.createElement("div");
  captionRow.className = "explain-caption-row";
  const capText = document.createElement("span");
  capText.textContent = STRINGS.wcCaption;

  const infoBtn = document.createElement("button");
  infoBtn.type = "button";
  infoBtn.className = "info-btn";
  infoBtn.setAttribute("aria-expanded", "false");
  infoBtn.setAttribute("aria-label", "Keterangan cara kerja pengaruh kata");
  infoBtn.textContent = "i";

  const infoNote = document.createElement("div");
  infoNote.className = "explain-info-note";
  infoNote.textContent = STRINGS.wcInfo;
  infoNote.hidden = true;

  infoBtn.addEventListener("click", () => {
    const next = infoNote.hidden;
    infoNote.hidden = !next;
    infoBtn.setAttribute("aria-expanded", String(next));
  });

  captionRow.append(capText, infoBtn);
  block.append(captionRow, infoNote);
  return block;
}

export function createExplainSkeleton(loadingEl) {
  const block = document.createElement("div");
  block.className = "explain-block";
  block.appendChild(loadingEl);

  const stack = document.createElement("div");
  stack.className = "skeleton-stack";
  for (const width of ["90%", "70%", "50%"]) {
    const line = document.createElement("div");
    line.className = "skeleton-line";
    line.style.width = width;
    stack.appendChild(line);
  }
  block.appendChild(stack);
  return block;
}
