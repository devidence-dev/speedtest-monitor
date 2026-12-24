# 0012. Motion library for the interface

- Status: Accepted
- Date: 2026-12-23

## Context

The refreshed interface moves: page sections rise in turn, the navigation and range thumbs slide, headline values count to their new value, charts reveal from left to right, and popovers, rows and chips enter and leave. Plain CSS handles most of this, but not exit animations, and not a number that counts smoothly from one value to another with the same timing rules everywhere.

## Decision

- Use the npm library `motion` (motion.dev), pinned exactly to `15.0.3`. It is MIT licensed.
- Import it only from `motion/react` and `motion/react-m`. Load its features with `LazyMotion` and `domAnimation` in strict mode, so the bundle stays small and only the `m` components are used.
- Wrap the application root once in `MotionConfig reducedMotion="user"`. When the device asks for less motion, nothing is animated.
- Keep every Motion duration and easing in one TypeScript file, `resources/js/lib/motion.ts`. CSS transitions keep their tokens in `resources/css/tokens.css`.
- Chart.js keeps `animation: false`. Neither it nor Motion draws the lines of a chart: a small Chart.js plugin of our own traces them, because only it can go on from the middle when the chart is rebuilt with new data.

## Alternatives

- **CSS and the View Transitions API only:** needs no dependency, but has no exit animations and no simple way to count a number from one value to another. It was rejected because the interface needs both.

## Consequences

- One runtime dependency is added. Its version is pinned, so an upgrade is a change with its own review.
- Motion durations exist in two places: `motion.ts` for Motion and `tokens.css` for CSS. Each file says which one it owns.
- Strict mode makes a `motion` import from `motion/react` a mistake that the build must catch in review.
