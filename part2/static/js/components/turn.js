import { countWords, formatMs, formatPercent, snippet } from "../format.js";
import { STRINGS } from "../strings.js";
import { createConfidenceBars } from "./confidence-bars.js";
import { createLoadingIndicator } from "./loading.js";
import { createSlidingNumber } from "./sliding-number.js";
import { createExplainBlock, createExplainSkeleton } from "./wordcloud.js";
import { createStampSlam, resolveStampTone } from "./stamp-slam.js";

function createChevronSvg() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "turn-collapsed-chevron");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.5");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const poly = document.createElementNS(ns, "polyline");
  poly.setAttribute("points", "6 9 12 15 18 9");
  svg.appendChild(poly);
  return svg;
}

export function renderTurnsList(container, turns, { onRetryExplain, onRetryTurn, onToggleCollapse }) {
  // Clean up any active loading timers attached to previous DOM nodes
  container.querySelectorAll("[data-has-loader]").forEach((node) => {
    if (typeof node._destroyLoader === "function") node._destroyLoader();
  });
  container.replaceChildren();

  turns.forEach((turn, idx) => {
    const isFirstTurn = idx === 0;
    const article = document.createElement("article");
    article.className = "turn";
    article.dataset.turn = String(turn.id);

    if (turn.collapsed && turn.predict) {
      const bar = document.createElement("button");
      bar.type = "button";
      bar.className = "turn-collapsed-bar";
      bar.setAttribute("aria-expanded", "false");

      const left = document.createElement("span");
      left.className = "turn-collapsed-left";

      const lbl = document.createElement("span");
      lbl.className = "turn-collapsed-label";
      lbl.textContent = turn.predict.label;

      const prob = document.createElement("span");
      prob.className = "turn-collapsed-prob";
      prob.textContent = formatPercent(turn.predict.prob, 1);

      const snip = document.createElement("span");
      snip.className = "turn-collapsed-snippet";
      snip.textContent = snippet(turn.text, 60);

      left.append(lbl, prob, snip);
      bar.append(left, createChevronSvg());
      bar.addEventListener("click", () => onToggleCollapse(turn.id));
      article.appendChild(bar);
      container.appendChild(article);
      return;
    }

    if (turn.predict && turns.length > 1 && idx < turns.length - 1) {
      const bar = document.createElement("button");
      bar.type = "button";
      bar.className = "turn-collapsed-bar";
      bar.setAttribute("aria-expanded", "true");
      const left = document.createElement("span");
      left.className = "turn-collapsed-left";
      const lbl = document.createElement("span");
      lbl.className = "turn-collapsed-label";
      lbl.textContent = turn.predict.label;
      const snip = document.createElement("span");
      snip.className = "turn-collapsed-snippet";
      snip.textContent = snippet(turn.text, 60);
      left.append(lbl, snip);
      bar.append(left, createChevronSvg());
      bar.addEventListener("click", () => onToggleCollapse(turn.id));
      article.appendChild(bar);
    }

    const body = document.createElement("div");
    body.className = `turn-body ${turn._justExpanded ? "is-expanding" : ""}`;
    turn._justExpanded = false;

    // User bubble
    const bubble = document.createElement("div");
    bubble.className = `user-bubble ${!turn._bubbleAnimated ? "anim-bubble" : ""}`;
    turn._bubbleAnimated = true;

    const meta = document.createElement("div");
    meta.className = "user-meta";
    meta.textContent = `ANDA · ${countWords(turn.text)} kata · ${STRINGS.modelNames[turn.model]}`;

    const textEl = document.createElement("div");
    textEl.className = "user-text";
    textEl.textContent = turn.text;

    bubble.append(meta, textEl);
    body.appendChild(bubble);

    if (turn.status === "out_of_domain" || turn.status === "error") {
      const oodBox = document.createElement("div");
      oodBox.className = "ood-error-card anim-stamp-shake";
      oodBox.setAttribute("role", "alert");

      const topRow = document.createElement("div");
      topRow.style.display = "flex";
      topRow.style.justifyContent = "space-between";
      topRow.style.alignItems = "flex-start";
      topRow.style.gap = "16px";

      const leftInfo = document.createElement("div");
      const badge = document.createElement("span");
      badge.className = "ood-badge";
      badge.textContent = turn.status === "out_of_domain" ? "Di Luar Topik Layanan" : "Gagal Memproses";

      const title = document.createElement("h2");
      title.className = "ood-title";
      title.textContent = turn.status === "out_of_domain" ? "Komentar tidak dapat diklasifikasikan" : "Permintaan gagal";

      const msg = document.createElement("p");
      msg.className = "ood-msg";
      msg.textContent = turn.errorMessage || STRINGS.genericError;
      leftInfo.append(badge, title, msg);

      const errStamp = createStampSlam({
        title: turn.status === "out_of_domain" ? "TIDAK SESUAI" : "GAGAL PROSES",
        sub: turn.status === "out_of_domain" ? "DI LUAR TOPIK" : "COBA LAGI",
        tone: resolveStampTone(turn.status),
        animate: true,
      });

      topRow.append(leftInfo, errStamp);
      oodBox.appendChild(topRow);
      if (turn.status === "error" && typeof onRetryTurn === "function") {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "retry-link";
        retry.textContent = STRINGS.retry;
        retry.addEventListener("click", () => onRetryTurn(turn));
        oodBox.appendChild(retry);
      }
      body.appendChild(oodBox);
    } else if (turn.status === "predicting") {
      const resultBlock = document.createElement("div");
      resultBlock.className = `result-block ${animatePredict ? "anim-stamp-shake" : ""}`;
      const msgs = turn.loadingModel ? STRINGS.loadingModel : STRINGS.loadingPredict;
      const loader = createLoadingIndicator(msgs, { delayDotsMs: 200, delayRowMs: 120 });
      resultBlock.dataset.hasLoader = "1";
      resultBlock._destroyLoader = loader.destroy;
      resultBlock.appendChild(loader.el);
      body.appendChild(resultBlock);
    } else if (turn.predict) {
      const pred = turn.predict;
      const animatePredict = !turn._predictAnimated;
      turn._predictAnimated = true;

      const resultBlock = document.createElement("div");
      resultBlock.className = `result-block ${animatePredict ? "anim-stamp-shake" : ""}`;

      const metaRow = document.createElement("div");
      metaRow.className = "result-meta-row";
      const leftCap = document.createElement("span");
      leftCap.className = "label-caps";
      leftCap.textContent = "Label prediksi";

      const rightMeta = document.createElement("span");
      rightMeta.className = "label-caps";
      rightMeta.textContent = `${STRINGS.modelNames[pred.model]} · `;
      rightMeta.appendChild(createSlidingNumber(formatMs(pred.ms), { animate: animatePredict }));
      metaRow.append(leftCap, rightMeta);
      resultBlock.appendChild(metaRow);

      const headlineRow = document.createElement("div");
      headlineRow.className = "result-headline-row";

      const labelWrap = document.createElement("div");
      labelWrap.className = "result-label-wrap";

      const labelEl = document.createElement("h2");
      labelEl.className = `result-label ${animatePredict ? "anim-label" : ""}`;
      labelEl.textContent = pred.label;

      const stamp = createStampSlam({
        title: pred.low_confidence ? "PERLU DICEK" : STRINGS.stampTitle,
        sub: `${pred.label} · ${STRINGS.modelNames[pred.model]}`,
        tone: resolveStampTone(pred.label, { lowConfidence: pred.low_confidence }),
        animate: animatePredict,
      });

      labelWrap.append(labelEl, stamp);

      const probWrap = document.createElement("div");
      probWrap.className = "result-prob-wrap";

      const probNum = document.createElement("span");
      probNum.className = "result-prob";
      probNum.appendChild(createSlidingNumber(formatPercent(pred.prob, 1), { animate: animatePredict }));

      const pill = document.createElement("span");
      pill.className = `confidence-pill ${pred.low_confidence ? "is-ragu" : ""}`;
      pill.textContent = pred.low_confidence ? STRINGS.ragu : STRINGS.yakin;

      probWrap.append(probNum, pill);
      headlineRow.append(labelWrap, probWrap);
      resultBlock.appendChild(headlineRow);

      if (pred.low_confidence && pred.probs.length > 1) {
        const notes = document.createElement("div");
        notes.className = "ragu-notes";
        const n1 = document.createElement("span");
        n1.textContent = STRINGS.raguNote;
        const n2 = document.createElement("span");
        n2.textContent = `${STRINGS.secondChoice} ${pred.probs[1].label} ${formatPercent(pred.probs[1].prob, 1)}`;
        notes.append(n1, n2);
        resultBlock.appendChild(notes);
      }

      resultBlock.appendChild(
        createConfidenceBars(pred.probs, {
          showMarkerLabel: isFirstTurn,
          animate: animatePredict,
        })
      );

      if (turn.status === "explaining") {
        const loader = createLoadingIndicator(STRINGS.loadingExplain, { delayDotsMs: 0 });
        const skel = createExplainSkeleton(loader.el);
        skel.dataset.hasLoader = "1";
        skel._destroyLoader = loader.destroy;
        resultBlock.appendChild(skel);
      } else if (turn.explainError) {
        const errBox = document.createElement("div");
        errBox.className = "explain-block";
        const errRow = document.createElement("div");
        errRow.className = "inline-error";
        const msg = document.createElement("span");
        msg.textContent = STRINGS.explainFailed;
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "retry-link";
        retry.textContent = STRINGS.retry;
        retry.addEventListener("click", () => onRetryExplain(turn));
        errRow.append(msg, retry);
        errBox.appendChild(errRow);
        resultBlock.appendChild(errBox);
      } else if (turn.explain) {
        const animateExplain = !turn._explainAnimated;
        turn._explainAnimated = true;
        resultBlock.appendChild(createExplainBlock(turn.explain, { animate: animateExplain }));
      } else if (turn.status === "done") {
        const offBox = document.createElement("div");
        offBox.className = "explain-block";
        const msg = document.createElement("span");
        msg.className = "soft-hint";
        msg.textContent = "Wordcloud & highlight kata sedang dimatikan (Penjelasan: Mati). ";
        const enableBtn = document.createElement("button");
        enableBtn.type = "button";
        enableBtn.className = "retry-link";
        enableBtn.textContent = "Aktifkan & tampilkan";
        enableBtn.addEventListener("click", () => {
          document.getElementById("explain-chip-btn")?.click();
          onRetryExplain?.(turn);
        });
        offBox.append(msg, enableBtn);
        resultBlock.appendChild(offBox);
      }

      const domainNote = document.createElement("p");
      domainNote.className = "soft-hint";
      domainNote.textContent = STRINGS.domainNote;
      resultBlock.appendChild(domainNote);

      body.appendChild(resultBlock);
    }

    article.appendChild(body);
    container.appendChild(article);
  });
}
