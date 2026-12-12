---
name: "Klasifikasi NLP Editorial"
description: "Minimal, confident editorial design system for an Indonesian government service NLP text-classification demo."
---

## Overview

An editorial, high-craft light-mode design system built for clarity, speed, and zero visual noise. Designed for a single-page NLP text-classification demo where Indonesian citizens test how a machine learning model categorizes public service feedback. The aesthetic pairs heavy, tight uppercase display typography with generous warm off-white whitespace, crisp 1px hairline borders, and a single cobalt blue accent reserved strictly for primary actions and top prediction signals.

## Colors

Light mode only. Warm paper off-white ground paired with deep ink-black typography, muted slate secondary text, and subtle warm hairline borders. Cobalt blue (`#2B44FF`) is the sole accent color—used exclusively for the primary submit button, the top bar in the confidence chart, the highest-influence word in the word cloud, and the rotated classification stamp.

```yaml
colors:
  primary: "#2B44FF"
  on-primary: "#FFFFFF"
  surface: "#F6F4EF"
  on-surface: "#14171A"
  surface-card: "#FFFFFF"
  on-surface-card: "#14171A"
  surface-muted: "#E8E5DC"
  on-surface-muted: "#14171A"
  on-surface-variant: "#6B6F76"
  outline: "#DAD7CF"
  ink: "#14171A"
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

Completely flat surfaces. Visual hierarchy is achieved strictly through typography scale, generous whitespace, and crisp 1px hairline borders (`#DAD7CF`). Drop shadows, gradients, backdrop blurs, glassmorphism, photos, illustrations, and background patterns are strictly forbidden.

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

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
