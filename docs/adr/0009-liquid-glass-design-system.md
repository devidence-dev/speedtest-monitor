# 0009. Liquid glass design system in four layers

- Status: Accepted
- Date: 2026-12-23

## Context

The interface takes the look of Apple's liquid glass, as Kodama does. An audit of Kodama's stylesheet showed a glass recipe worth reusing, and what happens to a design without enforced limits: 13 font sizes, 14 corner radii, 18 shadows, 12 stacking values, 44 raw colors outside the tokens, and 44 dark values written twice.

## Decision

- Build the interface in four layers: tokens, primitives, components, and pages. A layer uses only the layers below it.
- `resources/css/tokens.css` is the only file with raw colors, text sizes, shadows, and radii. Limits: 5 text sizes, 3 radii, and 3 elevation shadows, plus the glow of the primary button, that of the danger button, and that of the contrast button ("Sign out"), each at rest and pressed. Those glows are the approved look of those buttons, so they stay. A new value replaces one or has a reason in the change that adds it.
- Each color defines both themes in one declaration with `light-dark()`.
- One glass recipe serves every surface. Variants only set variables.
- What floats over the page is an element with the popover recipe, also over a chart: a canvas cannot blur what is under it.
- Primitives know nothing about speed tests. Components receive only the data they show.
- A primitive or component is added when a page needs it, not before.
- Validation fails on raw values outside the token file, and Tailwind offers no color, size, radius, or shadow that is not a token.

## Consequences

- The look changes in one file.
- `light-dark()` and `@property` need browsers from 2024 or later.
- Translucent surfaces need care: text contrast is checked against the worst background, and the device's settings for less transparency, more contrast, and less motion are respected.
- Kodama keeps its own stylesheet. Sharing one between both projects is a separate decision.
