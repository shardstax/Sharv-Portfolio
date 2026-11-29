import { useEffect, useRef } from 'react';
import { gateParticles } from './gate-particles';

const digits = '01234567890'.split('');

export function GateInstrument({
  initials,
  progress,
  ready,
  leaving,
  onFull,
}: {
  initials: string;
  progress: number;
  ready: boolean;
  leaving: boolean;
  onFull: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dial = useRef<HTMLDivElement>(null);
  const reading = useRef({ progress, ready, leaving });
  const wake = useRef<() => void>(() => {});
  useEffect(() => {
    reading.current = { progress, ready, leaving };
    wake.current();
  }, [progress, ready, leaving]);

  useEffect(() => {
    const face = dial.current;
    const surface = canvas.current;
    if (!surface || !face) return;
    const rollers = Array.from(face.querySelectorAll<HTMLElement>('.lab-gate-roll'));
    const arc = face.querySelector<SVGCircleElement>('.lab-gate-arc');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let field: ReturnType<typeof gateParticles> = null;
    let frame = 0,
      previous = 0,
      time = 0,
      percent = 0,
      assembly = 0,
      blast = 0;
    let full = false;
    function draw(now: number) {
      frame = 0;
      const dt = previous ? Math.min(0.064, (now - previous) / 1000) : 0;
      previous = now;
      const { progress, ready, leaving } = reading.current;
      const target = 100 * progress;
      const difference = target - percent;
      percent +=
        Math.sign(difference) * Math.min(Math.abs(difference), (64 + Math.abs(difference) * 0.7) * dt);
      // Digits roll only through the last stretch before they change, so a value the progress
      // rests on (such as 33.3) always reads crisply instead of freezing mid-roll.
      const roll = Math.min(1, Math.max(0, ((percent % 1) - 0.65) / 0.35));
      rollers.forEach((roller, index) => {
        const unit = 10 ** (2 - index);
        const digit = Math.floor(percent / unit) % 10;
        const carry = percent % unit >= unit - 1 ? roll : 0;
        roller.style.transform = `translateY(-${digit + carry}em)`;
      });
      arc?.setAttribute('stroke-dashoffset', String(1 - percent / 100));
      if (ready && percent === 100 && !full) {
        full = true;
        onFull();
      }
      if (ready && !leaving) assembly = Math.min(1, assembly + dt / 0.85);
      if (leaving) blast = Math.min(1, blast + dt / 0.9);
      time += dt;
      field?.draw(time, percent / 100, assembly, blast);
      if (percent !== target || (field && (leaving ? blast < 1 : assembly < 1))) schedule();
    }
    function schedule() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }
    function preferences() {
      field = motion.matches ? null : gateParticles(surface!, initials);
      if (face) face.dataset.particles = String(!!field);
      previous = 0;
      schedule();
    }
    function visibility() {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
      schedule();
    }
    wake.current = schedule;
    preferences();
    const resize = new ResizeObserver(() => {
      field?.resize();
      schedule();
    });
    resize.observe(surface);
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', preferences);
    return () => {
      wake.current = () => {};
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', preferences);
    };
  }, [initials, onFull]);

  return (
    <>
      <canvas className="lab-gate-sky" ref={canvas} aria-hidden="true" />
      <div
        className="lab-gate-dial"
        ref={dial}
        role="progressbar"
        aria-label="Loading the Lab"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
      >
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle
            className="lab-gate-ticks"
            cx="100"
            cy="100"
            r="96"
            pathLength="60"
            strokeDasharray="0.085 0.915"
          />
          <circle className="lab-gate-track" cx="100" cy="100" r="88" />
          <circle
            className="lab-gate-arc"
            cx="100"
            cy="100"
            r="88"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset="1"
          />
        </svg>
        <span className="lab-gate-mark" aria-hidden="true">
          {initials}
        </span>
        <span className="lab-gate-counter" aria-hidden="true">
          {['hundreds', 'tens', 'ones'].map((place) => (
            <span className="lab-gate-window" key={place}>
              <span className="lab-gate-roll">
                {digits.map((digit, i) => (
                  <span key={i}>{digit}</span>
                ))}
              </span>
            </span>
          ))}
        </span>
      </div>
    </>
  );
}
