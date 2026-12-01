# DB Visual Lab (`ui/src/db_visual/`)

Step-through, animated lessons for Hussein Nasser's *Fundamentals of Database Engineering*.
Part of the Learning Helper UI at `#/db-visual`. It runs entirely in the browser: no service, no gateway route, no API
calls.
It was the standalone `D:\Project\db-visual-lab` app; the engine and lesson files moved here unchanged.

## Stack — keep it this small

- The shell (sidebar, page, stepper, matrix, quiz) is React, like the other projects. It receives `theme` from `App.tsx`
  and
  uses the shared `lt`/`dk` tokens. The sidebar ends with the "All projects" link.
- The diagram **engine is framework-free TypeScript** (`scene/`). `components/SceneFigure.tsx` mounts a `Stage` into a
  div
  and cancels its `Player` on unmount, so React never touches the SVG.
- Diagrams are **hand-written isometric SVG** computed in TS. No chart, diagram or animation libraries.
- Animation is a small **pausable timeline** (`ui/src/shared/visual/player.ts`, shared with `arch_visual`). Every tween
  runs on
  requestAnimationFrame through one `Player`, so pause, replay and abort apply to everything at once.
  CSS keyframes are only for ambient effects (dash flow, value flash).
- Routing: `#/db-visual/<lesson-id>/<step>` (1-based), in `router.ts`. The app-level router sends `#/db-visual...` here.
- Progress is the highest step seen per lesson, in `localStorage` under `db-visual:seen` (`progress.ts`).
- All styles in `db_visual.css`, nested under `.f-db-visual`. Keyframes are global, so they're prefixed `dbv-`.
- Tests: `db_visual.test.ts` (state model, playFrom, router) plus the `#/db-visual` cases in `App.test.tsx`. Run
  `npm test` in `ui/`.

## Layout

```
ui/src/db_visual/
  DbVisualApp.tsx        page: sidebar, narrative, figure, stepper, arrow keys
  router.ts            #/db-visual/<lesson>/<step>
  progress.ts          steps seen per lesson (localStorage)
  types.ts             Lesson / Step / Scene / Op / Row types
  lessons/index.ts     sidebar sections + lesson registry
  lessons/<id>.ts      lesson content (data only, no rendering)
  scene/state.ts       PURE model: applyOp(state, op), stateAt(scene, k), playFrom(lesson, i)
  scene/stage.ts       the animated stage (uses ../../shared/visual/player.ts and iso.ts): static frame, render(state), effects, play(from, to)
  components/          Sidebar, SceneFigure (hosts Stage, R / Space keys), Panels (matrix, quiz)
  db_visual.css           everything under .f-db-visual
```

## Adding a lesson

1. Create `src/lessons/<id>.ts` exporting a `Lesson`. Content is **data**: steps with
   `part`, `title`, `body` (trusted HTML), optional `callout`, and a `diagram`.
2. Register it in `src/lessons/index.ts`. Fill in the matching "soon" entry, or add a new section.
3. Reuse an existing diagram kind if you can. If it needs a new picture (B-tree, WAL,
   page layout…), follow the same three-part pattern as `scene/`:
    - **state**: a pure `apply(state, event)`. Lesson data lists events, never pixel positions.
    - **render(state)**: draws the static picture for any state, so jumping to any step is correct.
    - **play(from, to)**: for each event, run effects with `Player` tweens (packet along a path,
      pop, slide, count-up, burst), then `render()` the new state. After each `await`,
      `return` if it resolved `false` (aborted).
      Add the kind to the `Diagram` union and a host component like `SceneFigure`, rendered from `DbVisualApp.tsx`.
4. Extend `db_visual.test.ts` with layout checks for the new kind (fits the viewBox,
   referenced ids exist).
5. Run `npm test && npm run build` in `ui/`, then look at every step in a browser, light **and** dark.

## Content rules

- One idea per step. Each step changes the diagram from the previous one.
- Scenario steps reuse **one `ops` array** and raise `show`. Each step plays the ops from the
  previous step's `show` to its own (`playFrom`). The table state is derived from the ops:
  `set`, `insert`, `reads: 'all'`, `result`, `flag: 'bad'`, `note`.
- Short narrative: 2–4 short paragraphs. Fixes and engine-specific caveats go in a `callout`.
- Be accurate about engine differences (PostgreSQL vs MySQL/InnoDB). Say when something is
  what the SQL standard *allows* vs what an engine *does*.
- Keep SQL short (≤ 30 chars). It rides on a packet pill and sits in the statement log.

## Animation rules (the "designed-to-scale" feel)

- One thing moves at a time, and cause comes before effect: the request packet arrives, the DB pulses,
  the beam goes up, *then* the table changes, *then* the response comes back.
- Durations 300–850ms, `ease.inOut` for travel, `ease.back` for pops, `ease.out` for counters.
- Spotlight (`spot()`) the block that's acting. Turn it off when it's done.
- The anomaly always gets a `burst` plus a red state somewhere persistent (bubble, note, log row).
- Respect `prefers-reduced-motion`: `Player` jumps straight to end states.

## Design rules

- Base colours (`--bg`, `--card`, `--ink`, `--line`…) are the app's shared tokens. Lesson colours are defined per theme
  in
  `db_visual.css` (`&.lt` / `&.dk`): `--t1` teal, `--t2` terracotta, `--db` blue,
  `--pending` amber, `--bad`, `--good`, `--info`, plus iso face shades (`--t1-top`, `--t1-face`…).
  SVG elements get classes, never inline colours. Gradients reference vars via `stop-color:var(..)`.
- Headings use the app font (Inter); SQL and values use JetBrains Mono.
- Respect `prefers-reduced-motion` (handled in `db_visual.css`, and `Player` skips tweens).
