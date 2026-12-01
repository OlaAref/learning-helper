# Shared visual engine

Framework-free helpers used by every visual lab (`db_visual`, `arch_visual`).

- `player.ts`: a pausable animation clock. Every tween runs on `requestAnimationFrame` through one `Player`,
  so pause, replay and abort apply to everything at once. `cancel()` makes running tweens resolve `false`.
  Under `prefers-reduced-motion` tweens jump straight to their end.
- `iso.ts`: isometric SVG primitives: `iso()`, `box()`, `cylinder()`, `floor()`, `shadow()`.

Keep this folder free of lesson content, React and per-lab styles. A lab owns its own state model, stage and CSS.
