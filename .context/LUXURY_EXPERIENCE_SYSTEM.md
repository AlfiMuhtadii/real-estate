# LUXURY_EXPERIENCE_SYSTEM.md

## Luxury Definition

Luxury is:

```txt
personalized
smooth
quiet
exclusive
fast
trustworthy
brand-controlled
high-touch
```

Luxury is not:

```txt
too many animations
random gold color
heavy slow WebGL
aggressive popup
generic chatbot
cheap template copywriting
```

## Required Luxury Features

```txt
AI Concierge
Private Digital Sales Room
Guided Tour Mode
Personalized Brochure
Premium Gallery Experience
Brand Control System
Low-noise CTA
Smooth camera choreography
```

## Copywriting Tone

Use:

```txt
calm
exclusive
precise
confidence-building
non-aggressive
```

Avoid:

```txt
BUY NOW
LIMITED PROMO!!!
cheap urgency
generic property text
```

## UX Rule

A premium buyer should feel served, not harvested for data.

## Accessibility Standard (TASK-CLAUDE-0206)

Luxury and accessibility are not in conflict. Requirements:

```txt
Overlays (OverlayShell): WAI-ARIA dialog pattern — role="dialog", aria-modal,
  aria-labelledby. Tab focus trap inside the dialog. Escape-to-close.
Animations: all decorative animations gated behind motion-safe: Tailwind prefix.
  OverlayShell reads matchMedia("prefers-reduced-motion: reduce") on mount;
  transitions/willChange are omitted entirely under reduced motion.
Keyboard: all interactive elements (hotspots, close buttons, CTA) reachable by Tab.
  Backdrop scrim is click-only (tabIndex={-1}, aria-hidden="true").
Canvas: R3F Canvas has no aria-hidden — do NOT add aria-hidden to <Canvas> because
  R3F spreads extra props onto the outer wrapper div, hiding drei Html portal
  hotspot buttons from the accessibility tree.
```
