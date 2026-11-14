/**
 * Free registration needs a brake: without one a script can create accounts as fast as
 * it can post. This counts sign-ups per source address in a fixed window, in memory.
 * It is a brake, not a wall — a restart clears it and several servers would each count
 * on their own — which is enough to make bulk account creation slow and noticeable.
 */
export class SignupLimiter {
  private readonly buckets = new Map<string, { count: number; until: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly maxKeys = 10_000,
    private readonly now: () => number = Date.now,
  ) {}

  /** Records one attempt for `key` and says whether it may go ahead. */
  allow(key: string): boolean {
    const now = this.now();
    for (const [existing, bucket] of this.buckets) if (bucket.until <= now) this.buckets.delete(existing);
    const bucket = this.buckets.get(key);
    if (!bucket) {
      // Refusing new sources when the table is full keeps memory bounded under a flood.
      if (this.buckets.size >= this.maxKeys) return false;
      this.buckets.set(key, { count: 1, until: now + this.windowMs });
      return true;
    }
    bucket.count += 1;
    return bucket.count <= this.max;
  }
}

/** Five new accounts per address per hour: generous for a household or an office, slow for a script. */
export const signupLimiter = new SignupLimiter(5, 60 * 60_000);
