export class PortraitStatic {
  private elapsed = 0;
  private interval = 0;
  private duration = 0;
  seed = 0;

  advance(seconds: number, visible: boolean, random = Math.random) {
    if (!visible) {
      this.elapsed = this.interval = 0;
      return 0;
    }
    if (!this.interval) {
      this.interval = 4 + random() * 4;
      this.duration = 0.25 + random() * 0.25;
      this.seed = random() * 800;
    }
    this.elapsed += seconds;
    const phase = (this.elapsed - this.interval) / this.duration;
    if (phase < 0) return 0;
    if (phase >= 1) {
      this.elapsed = this.interval = 0;
      return 0;
    }
    return Math.sin(Math.PI * phase) * (0.79 + 0.21 * Math.cos(phase * 12.5));
  }
}
