# Design

## Context

Kodama pairs its glass interface with a deep navy launcher background. Moji and Mirx draw product-specific glyphs with rounded strokes and the same cyan, azure and cobalt gradient. The report in automation-hub embeds its publisher wordmark from `internal/services/depreport/assets/logo.svg`, with two theme-dependent lettering colors in `assets/input.css`.

## Goals / Non-Goals

Use a single silhouette that reads at tab size and feels at home beside the three products. This change covers identity and home-screen metadata. Offline operation and changes to chart semantics are out of scope.

## Decisions

- The revised gauge study closes the bottom of the dial with a horizontal rim. Inside, a separate trace bends upward into a needle, linking an instantaneous reading to the history the application keeps. The gap below the trace keeps the two strokes distinct at tab size. Use the family gradient on the strokes and pair the symbol with the existing product name and typography.
- Give the product first position in the header and sign-in card. Set the smaller devidence.dev credit below the sign-in controls and at the bottom of signed-in pages. Keeping the two marks apart leaves room for account controls on mobile.
- Preserve the publisher's SVG paths and gradients. Give its two lettering colors the values from the report for each application theme. Loading a remote logo would make sign-in branding depend on another service.
- Derive the favicon and launcher exports from the same vector. Use a 16/32/48 ICO fallback, 180 px Apple touch icon, 192 and 512 px regular PNGs and a 512 px maskable PNG. The maskable version has an opaque navy field and the complete glyph inside the central safe circle. Serve these files with the existing public assets.
- The root template links the icons and manifest. The manifest identifies Speedtest Monitor, opens at the dashboard and requests standalone display. Static assets ship in the existing container.

## Risks / Trade-offs

- Fine detail can disappear at 16 px. Judge the silhouette at actual size in both themes.
- The report wordmark uses CSS variables. Render with access to the selected app theme and check manual Light on a dark device and manual Dark on a light device.

## Artwork

[Approved dial with a closed base and a separate measurement trace](identity-preview.svg).
