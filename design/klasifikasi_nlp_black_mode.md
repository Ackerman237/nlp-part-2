---
name: "Klasifikasi NLP Editorial (Black Mode)"
description: "Minimal, confident black-mode editorial design system for an Indonesian government service NLP text-classification demo."
---

## Overview

An editorial, high-craft black-mode design system built for clarity, speed, and zero visual noise. Designed for a single-page NLP text-classification demo where Indonesian citizens test how a machine learning model categorizes public service feedback. The aesthetic pairs heavy, tight uppercase display typography with generous deep-black negative space, crisp 1px hairline borders, and a single cobalt blue accent reserved strictly for primary actions and top prediction signals.

## Colors

Black mode only. Deep ink-black ground (`#0F1114`) paired with warm off-white typography (`#F6F4EF`), muted grey secondary text (`#9CA3AF`), and subtle dark hairline borders (`#2A2F37`). Cobalt blue (`#455AFF` for fills and large display accents; `#7C8BFF` for small-text stamp legibility on dark cards) is the sole accent hue.

```yaml
colors:
  primary: "#455AFF"
  on-primary: "#FFFFFF"
  accent-light: "#7C8BFF"
  surface: "#0F1114"
  on-surface: "#F6F4EF"
  surface-card: "#16191E"
  on-surface-card: "#F6F4EF"
  surface-muted: "#252930"
  on-surface-muted: "#F6F4EF"
  on-surface-variant: "#9CA3AF"
  outline: "#2A2F37"
  ink: "#090A0C"
  on-ink: "#F6F4EF"
```

## Typography

Two open-license Google Fonts only: **Bricolage Grotesque** (weight 800, uppercase, tight leading) for display headlines, category labels, and step numerals; **Inter** for all body copy, form controls, metrics, and micro-labels. All icons are rendered as clean inline `<svg>` line icons (1.5px stroke, Lucide/Phosphor style) without icon fonts or emojis.

Icons: Inline SVG (Lucide-style)

```yaml
typography:
  display-xl:
    fontFamily: "Bricolage Grotesque"
    fontSize: 72px
    fontWeight: 800
    lineHeight: 72px
    letterSpacing: -2px
  display-xl-mobile:
    fontFamily: "Bricolage Grotesque"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 36px
    letterSpacing: -0.8px
  display-lg:
    fontFamily: "Bricolage Grotesque"
    fontSize: 56px
    fontWeight: 800
    lineHeight: 58px
    letterSpacing: -1.5px
  display-lg-mobile:
    fontFamily: "Bricolage Grotesque"
    fontSize: 32px
    fontWeight: 800
    lineHeight: 36px
    letterSpacing: -0.8px
  headline-lg:
    fontFamily: "Bricolage Grotesque"
    fontSize: 36px
    fontWeight: 800
    lineHeight: 40px
    letterSpacing: -0.8px
  headline-lg-mobile:
    fontFamily: "Bricolage Grotesque"
    fontSize: 28px
    fontWeight: 800
    lineHeight: 32px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Bricolage Grotesque"
    fontSize: 24px
    fontWeight: 800
    lineHeight: 28px
    letterSpacing: -0.4px
  title-md:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.2px
  body-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.8px
```

## Layout & Spacing

Desktop-first editorial layout targeting 1440px viewports with a centered 1100px max-width 12-column grid and a focused 720px central column for the interactive classifier card and prediction results. All spacing adheres strictly to an 8px scale.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  3xl: 64px
  4xl: 96px
```

## Elevation & Depth

Completely flat surfaces. Visual hierarchy is achieved strictly through typography scale, generous negative space, and crisp 1px hairline borders (`#2A2F37`). Drop shadows, gradients, backdrop blurs, glassmorphism, photos, illustrations, and background patterns are strictly forbidden.

## Shapes

Consistent 6px corner radius across interactive cards, buttons, inputs, and chips. No heavy rounding or pill exaggeration except for compact status badges.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 6px
  lg: 6px
  full: 9999px
```

## Motion & Micro-interaction

Motion is restrained to fast opacity fades and crisp color transitions on hover and prediction updates. No looping animations, no background motion, and no layout-shifting transitions.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: ease-out
```

## Voice & Content Strategy

All interface copy is written in clear, direct Indonesian. Headings use uppercase display type for editorial authority; micro-labels use uppercase tracking; body copy and descriptions use concise sentence case. Numbers and percentages use tabular numerals with Indonesian comma decimal formatting (e.g., `93,4%`).
