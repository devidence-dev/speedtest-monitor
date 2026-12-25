# Tasks

## 1. Product and publisher artwork

- [x] 1.1 Add a focused regression check for root document icon links, anonymous asset access, manifest entries and icon dimensions.
- [x] 1.2 Add the product vector and derive the ICO, regular launcher, maskable and touch icons.
- [x] 1.3 Bring in the automation-hub wordmark and its two lettering tokens for both themes.

## 2. Interface and launchers

- [x] 2.1 Place the symbol in the shared header and sign-in card, and the publisher credit on sign-in and in the signed-in footer. Check narrow widths and accessible naming.
- [x] 2.2 Link the favicon, touch icon and standalone manifest from the root template. Verify deployed paths and circular mask cropping.
- [x] 2.3 Document asset sources, identity rules and export sizes in the design system and record the decision in an ADR.

## 3. Verification

- [x] 3.1 Inspect the marks in both themes, at tab size and on a compact viewport.
- [x] 3.2 Run `scripts/validate.sh` and `openspec validate add-product-identity --strict`.
