# 0013. Product and publisher identity

- Status: Accepted
- Date: 2026-12-24

## Context

The product needs a recognizable symbol at tab size and on a home screen. The devidence.dev wordmark in the automation-hub dependency report identifies the publisher and needs enough room for its lettering.

## Decision

Use the approved closed dial with a separate rising trace in the header, on sign-in, in browser tabs and on launchers. Its rounded strokes and cyan-to-blue gradient follow Moji and Mirx. Use the navy background from Kodama for launcher artwork.

Place the publisher wordmark below the sign-in panel and in the application footer. Inline the publisher wordmark SVG in the page, not through an external `<use>` (WebKit does not resolve gradients there), so its lettering inherits the selected theme, including manual overrides.

## Consequences

Both marks load from the application before sign-in. The product vector is the source for the raster exports. Changes to the vector require regenerating the sizes listed in the [design system](../design-system.md#product-identity).
