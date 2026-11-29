/**
 * Seconds since each chapter either side of the stage arrived. A chapter arrives when it becomes
 * the nearest one, so a scene starts its own animation as the particles land on it, and starts
 * over when the visitor comes back to it.
 */
export class ChapterClock {
  private arrivals = new Map<number, number>();

  advance(stage: number, now: number) {
    const from = Math.floor(stage),
      to = Math.ceil(stage);
    for (const index of this.arrivals.keys()) if (index !== from && index !== to) this.arrivals.delete(index);
    const nearest = Math.round(stage);
    if (!this.arrivals.has(nearest)) this.arrivals.set(nearest, now);
    const since = (index: number) => {
      const at = this.arrivals.get(index);
      return at === undefined ? 0 : now - at;
    };
    return { from: since(from), to: since(to) };
  }
}
