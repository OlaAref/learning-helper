# Architecture Visual Lab (`ui/src/arch_visual/`)

Step-through, animated lessons for Michael Pogrebinsky's *Software Architecture & Design of Modern Large Scale
Systems*. Part of the Learning Helper UI at `#/arch-visual`. It runs entirely in the browser: no service, no gateway
route, no API calls. Sibling of `db_visual` (same shell, same rules); the two share `ui/src/shared/visual/`.

Built so far: **section 2** (lectures 3–6) and **section 3** (lectures 8–13). Lecture 7 is a resource list, so it
has no lesson. Every lesson links to the same lecture in Architecture Lab (`#/arch/lecture/<section>/<lecture>`),
where its quiz and practical tasks live.

## Stack — keep it this small

- The shell (sidebar, page, stepper, table, quiz) is React, like the other projects. It receives `theme` from
  `App.tsx`, uses the shared `lt`/`dk` tokens and ends the sidebar with "All projects".
- The diagrams are **framework-free TypeScript** drawing **hand-written SVG**. No chart, diagram or animation
  libraries. `components/StageFigure.tsx` mounts a stage into a div and cancels its `Player` on unmount, so React
  never touches the SVG.
- Animation runs through the shared pausable clock (`../shared/visual/player.ts`), so pause, replay and abort apply
  to everything at once. Isometric blocks come from `../shared/visual/iso.ts`.
- Routing: `#/arch-visual/<lecture-id>/<step>` (1-based), in `router.ts`. Lecture ids match `content-architecture/`.
- Progress is the highest step seen per lesson, in `localStorage` under `arch-visual:seen` (`progress.ts`).
- All styles in `arch_visual.css`, nested under `.f-arch-visual`. Keyframes are global, so they're prefixed `av-`.
- Tests: `arch_visual.test.ts`, plus the `#/arch-visual` cases in `App.test.tsx`. Run `npm test` in `ui/`.

## Layout

```
ui/src/arch_visual/
  ArchVisualApp.tsx    page: sidebar, narrative, figure, stepper, arrow keys, "Practise in Architecture Lab"
  router.ts            #/arch-visual/<lecture>/<step>
  progress.ts          steps seen per lesson (localStorage)
  types.ts             Lesson / Step / Diagram and the four story types
  model.ts             PURE models: topoApply, seqApply, sortApply, chartApply, *At(story, k), playFrom
  numbers.ts           every figure a lesson shows (availability, percentiles, downtime…), computed, never typed
  lessons/build.ts     topo(), seq(), sort(), chart(), table(), quiz(), card(), chapters()
  lessons/s02.ts       section 2: lectures 3–6
  lessons/s03.ts       section 3: lectures 8–13
  lessons/index.ts     sections registry
  stages/common.ts     SVG helpers: pill, packet, burst, pop, wrap, defs
  stages/topology.ts   isometric system diagram: blocks, links, packets, meters, badges, notes, HUD chips
  stages/sequence.ts   sequence diagram with a running clock and optional goal
  stages/sort.ts       sorting board: cards dealt, rewritten, flagged and dropped into bins
  stages/chart.ts      bars (linear/log), lines, uptime strip, error budget
  stages/index.ts      createStage(kind)
  components/          Sidebar, StageFigure (hosts a stage, R / Space keys), Panels (table, quiz)
```

## The four diagram kinds

Every animated diagram is a **story**: a fixed setup plus an ordered list of events. The picture at any step is
derived from the events (`model.ts`), so lessons never contain pixel states, only what happens.

| Kind       | Use it for                                                                      | Events                                                                                                                                                           |
|------------|---------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `topology` | Systems: clients, load balancers, servers, databases, monitors, vendors, queues | `request` (with `fanout`, `slow`, `fail`, `back`), `add`, `remove`, `link`, `unlink`, `set` (status, size, meter, badge, label), `hud`, `note`, `unnote`, `beat` |
| `sequence` | User flows, round trips, anything ordered in time                               | `msg` (`reply`, `ms`, `api`), `self`, `note`, `apis`                                                                                                             |
| `sort`     | Classifying requirements, constraints, SLA/SLO/SLI                              | `deal`, `drop`, `rewrite`, `flag`                                                                                                                                |
| `chart`    | Percentiles, curves, nines, uptime, error budgets                               | `show` (ids of series, markers, segments, budgets, burns; optional `say` readout)                                                                                |

Plus two static panels: `table` (a leading ✓/✗ colours a cell) and `quiz` (exactly one correct option).

## Adding a lesson

1. Read the lecture's notes first (Notion: *Software Architecture & Design of Modern Large Scale Systems*), and use
   the instructor's examples and the notes' ✅ verified numbers. Mark anything illustrative as illustrative.
2. Write it in `lessons/s<NN>.ts`: build each story once with `chapters(...)` and give steps `show: ends[i]`.
   Keep every number in `numbers.ts` and compute it there (`pct`, `downtime`, `series`, `parallel`, `fromMtbf`…).
3. Add the lesson to its section in `lessons/index.ts`. Its `id` and `section` must match `content-architecture/`.
4. End with a `quiz(...)` step. Narrative: 1–3 short paragraphs per step; sources and caveats go in a `callout`.
5. Run `npm test && npm run build`, then look at every step in a browser, light **and** dark, and at phone width.
   The tests enforce: events reference existing nodes, lifelines, bins and chart ids; nodes, labels and notes fit
   on the 860×430 stage; bins don't overflow; stories never go backwards; quizzes have one right answer.

## Adding a diagram kind

Follow the same three parts as the existing stages:

- **model** — a pure `apply(state, event)` in `model.ts`, plus `at(story, k)`.
- **render(state)** — draws the static picture for any state, so jumping to any step is correct.
- **play(from, to)** — for each event, run effects with `Player` tweens, then `render()` the new state. After every
  `await`, `return` if it resolved `false` (aborted). Register it in `stages/index.ts` and the `Diagram` union.

## Animation rules (the "designed-to-scale" feel)

- One thing moves at a time, and cause comes before effect: the request reaches the server, then the server changes,
  then the response returns.
- Durations 300–900 ms, `ease.inOut` for travel, `ease.back` for pops, `ease.out` for growth and counters.
- The bad outcome always gets a `burst` plus a persistent red state (down block, red chip, note or readout).
- The animated end state must equal the static render of the same step (checked in the browser tests).
- Respect `prefers-reduced-motion`: `Player` jumps straight to end states.

## Design rules

- Base colours (`--bg`, `--card`, `--ink`, `--line`…) are the app's shared tokens. Lab colours are defined per theme
  in `arch_visual.css` (`&.lt` / `&.dk`): `--c1` teal (requests), `--c2` terracotta (responses), `--c3` violet,
  block faces `--c1-top/left/right`… and `--good`, `--bad`, `--warn`, `--info`. SVG elements get classes, never
  inline colours.
- Labels, notes, badges and meters are drawn in an overlay layer above all blocks, so a nearer block never hides a
  label. Keep node labels short; use `label: ''` when many identical nodes would crowd the picture.
- Headings use the app font (Inter); SQL, values and readouts use JetBrains Mono.
