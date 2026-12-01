/**
 * Every figure a lesson shows is computed here, so the text can't drift from the maths.
 * The same formulas are in the course notes (✅ Verified rows) and are checked in arch_visual.test.ts.
 */
export const MIN_PER_YEAR = 365 * 24 * 60 // 525,600
export const MIN_PER_MONTH = 30 * 24 * 60 // 43,200

/** 99.9 → "99.9%"; keeps up to `digits` decimals without trailing zeros. */
export function pct(fraction: number, digits = 4): string {
    let v = (fraction * 100).toFixed(digits)
    if (v.includes('.')) v = v.replace(/\.?0+$/, '')
    return `${v}%`
}

/** Thousands separators: 525600 → "525,600". */
export const num = (n: number, digits = 2) =>
    n.toLocaleString('en-US', {maximumFractionDigits: digits})

/** Nearest-rank percentile of samples (the method used in the notes). */
export function percentile(samples: number[], p: number): number {
    const sorted = [...samples].sort((a, b) => a - b)
    const rank = Math.ceil((p / 100) * sorted.length)
    return sorted[Math.max(0, rank - 1)]
}

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

/** All of `n` independent calls needed: probability at least one is slow. */
export const atLeastOneSlow = (pSlow: number, n: number) => 1 - (1 - pSlow) ** n

export const availability = (uptime: number, downtime: number) => uptime / (uptime + downtime)
export const fromMtbf = (mtbf: number, mttr: number) => mtbf / (mtbf + mttr)

/** Components all needed, one after another: availabilities multiply. */
export const series = (...a: number[]) => a.reduce((x, y) => x * y, 1)
/** Redundant copies: the group fails only when every copy fails. */
export const parallel = (...a: number[]) => 1 - a.reduce((x, y) => x * (1 - y), 1)

/** Allowed downtime in minutes for an availability target over a period in minutes. */
export const downtime = (target: number, periodMinutes: number) => (1 - target) * periodMinutes

/** Human duration from minutes: "8.76 h", "43.2 min", "86.4 s". */
export function dur(minutes: number): string {
    if (minutes >= 24 * 60 * 2) return `${num(minutes / (24 * 60))} days`
    if (minutes >= 120) return `${num(minutes / 60)} h`
    if (minutes >= 2) return `${num(minutes)} min`
    return `${num(minutes * 60)} s`
}

// The 20 response-time samples from the course notes (ms).
export const SAMPLES = [10, 10, 10, 12, 12, 14, 15, 15, 18, 20, 20, 22, 25, 28, 30, 35, 40, 52, 120, 400]
