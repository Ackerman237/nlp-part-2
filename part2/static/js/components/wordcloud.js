import { STRINGS } from "../strings.js";

function tierForNorm(norm) {
  if (norm >= 0.8) return 5;
  if (norm >= 0.6) return 4;
  if (norm >= 0.4) return 3;
  if (norm >= 0.2) return 2;
  return 1;
}

export function createExplainBlock(explain, { animate = true } = {}) {
  const block = document.createElement("div");
  block.className = "explain-block";

  const maxPosWeight = Math.max(0, ...explain.words.map((w) => w.weight));
  const noDominant = maxPosWeight < 0.01;

  const formatDrop = (w) => {
    const pts = w.weight * 100;
    const dec = pts < 1 ? 2 : 1;
    return `Dihapus: selisih -${pts.toFixed(dec).replace(".", ",")} poin persen`;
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

  const cloudWords = [...explain.words]
    .filter((w) => w.weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 8);

  const cloud = document.createElement("div");
  cloud.className = "wordcloud";

  if (cloudWords.length === 0) {
    const empty = document.createElement("p");
    empty.className = "soft-hint";
    empty.textContent = STRINGS.wcNone;
    cloud.appendChild(empty);
  } else {
    const buttonsByIndex = new Map();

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
      btn.className = `wc-word tier-${tierForNorm(w.norm)} ${order === 0 ? "is-strongest" : ""} ${animate ? "anim-word" : ""}`;
      btn.style.setProperty("--word-delay", `${order * 50}ms`);
      btn.textContent = w.word;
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
      cloud.appendChild(btn);
    });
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
