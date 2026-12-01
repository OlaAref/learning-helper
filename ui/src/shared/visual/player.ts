/**
 * A tiny pausable animation clock. Every tween runs on requestAnimationFrame and
 * only advances while not paused, so pause/replay/speed apply to everything at once.
 * `cancel()` aborts all running tweens: they resolve `false` and callers stop.
 */
export const ease = {
    linear: (t: number) => t,
    inOut: (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
    out: (t: number) => 1 - (1 - t) ** 3,
    back: (t: number) => {
        const c1 = 1.70158;
        const c3 = c1 + 1;
        return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
    },
};

export class Player {
    private token = 0;
    paused = false;
    speed = 1;
    readonly reduced: boolean;
    onChange?: () => void;

    constructor() {
        this.reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    /** Abort everything in flight. */
    cancel(): void {
        this.token++;
        this.paused = false;
        this.onChange?.();
    }

    get run(): number {
        return this.token;
    }

    alive(run: number): boolean {
        return run === this.token;
    }

    togglePause(): void {
        this.paused = !this.paused;
        this.onChange?.();
    }

    /** Calls `fn(eased t)` every frame for `ms` (scaled by speed). Resolves true if it finished. */
    tween(ms: number, fn: (t: number) => void, e: (t: number) => number = ease.inOut): Promise<boolean> {
        const run = this.token;
        if (this.reduced || ms <= 0) {
            fn(1);
            return Promise.resolve(this.alive(run));
        }
        return new Promise((resolve) => {
            let elapsed = 0;
            let last = performance.now();
            const frame = (now: number) => {
                if (!this.alive(run)) return resolve(false);
                if (!this.paused) elapsed += (now - last) * this.speed;
                last = now;
                const t = Math.min(1, elapsed / ms);
                fn(e(t));
                if (t < 1) requestAnimationFrame(frame);
                else resolve(true);
            };
            requestAnimationFrame(frame);
        });
    }

    wait(ms: number): Promise<boolean> {
        return this.tween(ms, () => {
        }, ease.linear);
    }
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
