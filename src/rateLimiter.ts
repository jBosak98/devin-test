/**
 * Simple in-memory sliding-window rate limiter.
 *
 * Tracks timestamps of "events" (e.g. failed login attempts) per key
 * (e.g. email address). A key is considered blocked once it has
 * `maxAttempts` events within the trailing `windowMs` milliseconds.
 *
 * The clock is read via `Date.now()` on every call rather than cached,
 * so it plays nicely with `vi.useFakeTimers()` / `vi.setSystemTime()` in
 * tests: advancing the fake clock naturally expires old entries without
 * needing a separate injected clock abstraction.
 */
export interface RateLimiterOptions {
  windowMs?: number;
  maxAttempts?: number;
}

export class RateLimiter {
  private readonly windowMs: number;
  private readonly maxAttempts: number;
  private readonly hits = new Map<string, number[]>();

  constructor(options: RateLimiterOptions = {}) {
    this.windowMs = options.windowMs ?? 15 * 60 * 1000;
    this.maxAttempts = options.maxAttempts ?? 5;
  }

  /** Removes expired timestamps for `key` and returns the remaining ones. */
  private prune(key: string, now: number): number[] {
    const timestamps = this.hits.get(key);
    if (!timestamps) return [];
    const cutoff = now - this.windowMs;
    const fresh = timestamps.filter((t) => t > cutoff);
    if (fresh.length > 0) {
      this.hits.set(key, fresh);
    } else {
      this.hits.delete(key);
    }
    return fresh;
  }

  /** Returns true if `key` has reached the attempt limit within the window. */
  isBlocked(key: string, now: number = Date.now()): boolean {
    return this.prune(key, now).length >= this.maxAttempts;
  }

  /** Records a new event (e.g. a failed login attempt) for `key`. */
  recordFailure(key: string, now: number = Date.now()): void {
    const fresh = this.prune(key, now);
    fresh.push(now);
    this.hits.set(key, fresh);
  }
}
