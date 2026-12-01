/**
 * Lesson data for the Architecture Visual Lab. Every animated diagram is a *story*: a fixed setup plus an
 * ordered list of events. A step shows the story up to `show` events, and plays the events added since the
 * previous step of the same story (see `playFrom`). The picture at any step is derived from the events, so
 * lessons never contain pixel states, only what happens.
 */
export type Tone = 'good' | 'bad' | 'warn' | 'info'

// ── Topology: isometric system diagram ─────────────────────────────────
export type NodeKind = 'client' | 'lb' | 'server' | 'db' | 'monitor' | 'service' | 'vendor' | 'adapter' | 'queue'
export type NodeStatus = 'up' | 'down' | 'standby'

export interface TNode {
    id: string
    kind: NodeKind
    label: string
    /** Screen position (SVG units) of the block's floor centre. Stage is 860 × 430. */
    x: number
    y: number
    /** 1 = normal; vertical scaling grows the block. */
    size?: number
    status?: NodeStatus
    /** 0..1 load bar above the block (CPU, queue fill). */
    meter?: number
    /** Short pill on the block, e.g. an availability figure or a version. */
    badge?: string
    /** Colour family for `service` blocks. */
    hue?: 'a' | 'b' | 'c'
}

export interface TLink {
    from: string
    to: string
    dashed?: boolean
}

export type TopoEvent =
/** Packets travel hop by hop along `path`; with `back`, a response returns the same way. */
    | {
    do: 'request'
    path: string[]
    label?: string
    back?: string
    fail?: boolean
    tone?: Tone
    count?: number
    slow?: boolean
    /** From the last node of `path`, call every one of these at once and wait for all replies. */
    fanout?: string[]
    /** The fan-out call that is slow; everyone waits for it. */
    slowOne?: string
}
    | { do: 'add'; node: TNode; links?: TLink[] }
    | { do: 'remove'; id: string }
    | { do: 'link'; link: TLink }
    | { do: 'unlink'; from: string; to: string }
    | { do: 'set'; id: string; patch: Partial<Omit<TNode, 'id' | 'kind'>> }
    /** A chip in the stage's heads-up row; same key updates in place. */
    | { do: 'hud'; key: string; label: string; value: string; tone?: Tone }
    /** A note pinned under a node; same node replaces it. */
    | { do: 'note'; id: string; text: string; tone?: Tone }
    | { do: 'unnote'; id: string }
    /** Monitoring: a small heartbeat from one node to another. */
    | { do: 'beat'; from: string; to: string; lost?: boolean }

export interface Topology {
    id: string
    nodes: TNode[]
    links: TLink[]
    events: TopoEvent[]
}

// ── Sequence diagram ───────────────────────────────────────────────────
export interface Lifeline {
    id: string
    label: string
    kind?: 'actor' | 'system' | 'client' | 'server'
}

export type SeqEvent =
/** A call (solid) or a reply (dashed). `ms` adds to the clock. `api` is revealed by a later `apis` event. */
    | { do: 'msg'; from: string; to: string; label: string; reply?: boolean; ms?: number; tone?: Tone; api?: string }
    /** Work inside one lifeline. */
    | { do: 'self'; on: string; label: string; ms?: number; tone?: Tone }
    | { do: 'note'; text: string; tone?: Tone }
    /** Show the API call each message becomes. */
    | { do: 'apis' }

export interface Sequence {
    id: string
    lifelines: Lifeline[]
    events: SeqEvent[]
    /** A running clock in the corner, with an optional goal it must stay under. */
    clock?: { label: string; goal?: number }
}

// ── Sorting board ──────────────────────────────────────────────────────
export interface Bin {
    id: string
    label: string
    hint?: string
}

export type SortEvent =
    | { do: 'deal'; id: string; text: string }
    | { do: 'drop'; id: string; bin: string }
    | { do: 'rewrite'; id: string; text: string; tone?: Tone }
    | { do: 'flag'; id: string; tone: Tone }

export interface Board {
    id: string
    /** Caption over the incoming slot. */
    inbox: string
    bins: Bin[]
    events: SortEvent[]
}

// ── Charts ─────────────────────────────────────────────────────────────
export interface Series {
    id: string
    label: string
    values: number[]
    tone?: Tone | 'c1' | 'c2' | 'c3'
    /** Optional text above each bar. */
    labels?: string[]
}

export interface Marker {
    id: string
    /** 'x': a vertical line at category index `at`; 'y': a horizontal line at value `at`. */
    axis: 'x' | 'y'
    at: number
    label: string
    tone?: Tone
    /** Label row for vertical markers (0 = just above the plot, 1, 2 higher), so nearby labels don't collide. */
    row?: number
}

export interface Segment {
    id: string
    from: number
    to: number
    kind: 'down' | 'maint'
    label?: string
}

export interface Budget {
    id: string
    label: string
    amount: number
    tone?: Tone
}

export type ChartSpec =
    | {
    type: 'bars';
    categories: string[];
    series: Series[];
    markers?: Marker[];
    yLabel: string;
    log?: boolean;
    max?: number
}
    | { type: 'lines'; x: number[]; xLabel: string; yLabel: string; series: Series[]; markers?: Marker[] }
    | { type: 'strip'; total: number; unit: string; ticks: { at: number; label: string }[]; segments: Segment[] }
    | { type: 'budget'; unit: string; budgets: Budget[]; burns: Budget[] }

/** Reveal chart parts (series, markers, segments, budgets, burns) by id; `say` sets the readout text. */
export type ChartEvent = { do: 'show'; ids: string[]; say?: string; tone?: Tone }

export interface Chart {
    id: string
    spec: ChartSpec
    events: ChartEvent[]
}

// ── Steps ──────────────────────────────────────────────────────────────
export type Diagram =
    | { kind: 'topology'; story: Topology; show: number; caption: string }
    | { kind: 'sequence'; story: Sequence; show: number; caption: string }
    | { kind: 'sort'; story: Board; show: number; caption: string }
    | { kind: 'chart'; story: Chart; show: number; caption: string }
    | { kind: 'table'; head: string[]; rows: string[][]; note?: string }
    | { kind: 'quiz'; question: string; options: { text: string; correct?: boolean; why: string }[] }

export type AnimatedDiagram = Extract<Diagram, { story: unknown }>

export interface Step {
    /** Sub-chapter shown in the sidebar; the first step of each part is its link target. */
    part: string
    title: string
    /** Trusted HTML authored in the lesson file. */
    body: string
    callout?: { tone: 'bad' | 'good' | 'info'; html: string }
    diagram: Diagram
}

export interface Lesson {
    /** Lecture id, as in content-architecture/, e.g. "l08-performance". */
    id: string
    section: string
    number: number
    title: string
    steps: Step[]
}
