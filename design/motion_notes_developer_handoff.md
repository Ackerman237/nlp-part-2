# Motion Notes — Developer Handoff

Lightweight interaction and transition spec for the plain HTML/CSS/JS build. One deliberate loop is allowed: the category marquee (§11). Everything else plays once, on load or on first appearance.

## Global Rules
- **Duration range:** `150ms` to `650ms` for all transitions.
- **Easing:** `cubic-bezier(0.16, 1, 0.3, 1)` (ease-out) for entrances and growth; `ease-out` for fades.
- **Triggering:** Result animations play **once** on first appearance of a prediction (not on scroll or idle).
- **Reduced motion:** Respect `@media (prefers-reduced-motion: reduce)` and `window.matchMedia('(prefers-reduced-motion: reduce)').matches` by snapping all values and states to their final frame immediately.

---

## 1. Example Chips → Textarea Fill
- **Trigger:** Click any example chip (`Infrastruktur`, `Kesehatan`, etc.).
- **Behavior:** Populate `textarea.value` immediately (no typing simulation).
- **Motion:** Fade the textarea text opacity `0 → 1` over **`150ms` ease-out**.
- **Word counter:** Updates synchronously (`0 kata` → `N kata`).

## 2. Predicted Numbers Count-Up
- **Targets:** Headline probability (`93,4%` / `48,2%`) and the 5 bar percentage labels.
- **Motion:** Count up from `0,0%` to the target percentage in **`650ms` ease-out** via `requestAnimationFrame`.
- **Formatting:** Keep `font-variant-numeric: tabular-nums` and Indonesian comma decimal formatting (`toFixed(1).replace('.', ',') + '%'`) so digits do not shift horizontally.
- **Reduced motion:** Render the final percentage immediately.

## 3. Confidence Bars (Sequential Growth)
- **Targets:** 5 horizontal bars, sorted high to low.
- **Motion:** Each bar grows left-to-right (`transform: scaleX(0) → scaleX(1)` with `transform-origin: left center`, or `width: 0% → target%`) over **`500ms` ease-out**.
- **Stagger:** **`60ms`** between consecutive bars (`0ms`, `60ms`, `120ms`, `180ms`, `240ms`).
- **60% marker:** Static hairline dashed marker remains fixed in place.

## 4. Classification Stamp (`TERKLASIFIKASI`)
- **Target:** Rotated double-outline cobalt stamp pinned to the predicted label.
- **Motion:** Lands **once** with a subtle scale-in and fade:
  - From: `opacity: 0; transform: rotate(-5deg) scale(1.12);`
  - To: `opacity: 1; transform: rotate(-5deg) scale(1);`
  - Duration: **`240ms` ease-out** (starts ~`150ms` after label appears, or simultaneously with the result row).

## 5. Word Cloud Reveal (Strongest First)
- **Targets:** Word items in the cloud.
- **Order:** Sorted by attribution strength (highest cobalt word first, down to lowest grey word).
- **Motion:** Opacity `0 → 1` over **`200ms` ease-out** with a **`40ms`** stagger per word.

## 6. Word Cloud Hover → Tooltip & Sentence Sync
- **Trigger:** `mouseenter` / `focus` on any word in the cloud; clear on `mouseleave` / `blur`.
- **Tooltip:** Small flat surface (`1px` hairline border, `6px` radius, no shadow) anchored above the hovered word showing its signed attribution score (e.g., `-0,31`), fading in over **`150ms` ease-out**.
- **Sentence sync:** Simultaneously highlight the matching word(s) in the commented sentence above (cobalt text + stronger underline / subtle tint) and soften non-matching highlights over **`150ms` ease-out**.

## 7. Hero Title Typing (once on load)
- **Markup:** Each headline line keeps its full text in `data-text`; JS splits it into per-character spans rendered at `opacity: 0` so the layout is final before typing starts (no reflow, no CLS).
- **Cadence:** **`34ms`** per character, **`140ms`** pause between lines (~1,5s total).
- **Caret:** Cobalt block `0.055em × 0.76em`, absolutely positioned after the last revealed glyph. Solid while typing, blinks **`900ms`** after the last character, fades out after **`1300ms`**.
- **Handoff:** When typing ends, add `.is-ready` to `.hero`: the stamp lands (`120ms` delay), `.hero-bottom` fades up (`240ms` delay), and the hairline rule draws left-to-right (`500ms`).
- **Skip:** Reduced motion, a deep link (`#coba`), or the first `pointerdown` / `keydown` / `wheel` / `scroll` snaps everything to the final frame.

## 8. Section Heading Word Reveal
- **Trigger:** IntersectionObserver adds `.is-visible` once.
- **Motion:** Per-word `opacity 0 → 1`, `translateY(0.32em) → 0`, `blur(5px) → 0`, **`400ms`** with **`45ms`** stagger via `--wi`.
- **Scope:** Section `<h2>` only; body copy stays unanimated.

## 9. Performance Tabs & Numbers
- **Tab pill:** A single ink pill is positioned behind the tabs and moves with `transform` + `width` over **`250ms`**; `height` follows over **`200ms`** when tabs wrap. Reposition without animation on resize and after fonts load.
- **Metric ticker:** Sliding digits start from `0,0%` and animate only the first time the metrics grid is **35%** visible (stagger **`40ms`** per digit, **`650ms`**). Later tab switches roll digits normally.

## 10. Scroll Progress
- **Target:** `2px` cobalt hairline pinned to the top of the viewport.
- **Motion:** `scaleX` follows scroll position (rAF, passive listener). Not an animation loop.

## 11. Category Marquee (only loop on the page)
- **Behavior:** The category row is duplicated (clone is `aria-hidden`) and translated `-50%` over **`70s` linear**, pausing on hover/focus.
- **Guard:** No duplication and no animation under `prefers-reduced-motion`.

---

## Reference Implementation Snippets

### CSS Reduced-Motion Guard
```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

### JS Count-Up Helper (`650ms` ease-out)
```js
function animatePercent(el, target, duration = 650) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = target.toFixed(1).replace('.', ',') + '%';
    return;
  }
  const start = performance.now();
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function frame(now) {
    const progress = Math.min((now - start) / duration, 1);
    const current = target * easeOut(progress);
    el.textContent = current.toFixed(1).replace('.', ',') + '%';
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
```
