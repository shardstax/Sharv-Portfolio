import type { LabSettings } from '@/server/validation';
import type { Tier } from './quality';
import type { ProjectPoint } from './constellation';

export type SectionKey = Exclude<LabSettings['sections'][number]['key'], 'boot'>;
export type LabSection = { key: SectionKey; title: string };
export type SectionFrame = { progress: number; coverage: number; nearby: boolean };
export const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));

export function contentSections(lab: LabSettings): LabSection[] {
  return lab.sections
    .filter((section) => section.enabled)
    .sort((a, b) => a.order - b.order)
    .flatMap(({ key }) => {
      if (key === 'boot') return [];
      const label = key[0].toUpperCase() + key.slice(1);
      return [
        { key, title: key === 'hero' || key === 'portrait' ? label : lab.copy[`${key}Title`] || label },
      ];
    });
}

export function sectionFrame(top: number, height: number, viewport: number): SectionFrame {
  return {
    progress: clamp((viewport - top) / (height + viewport)),
    coverage: clamp((Math.min(top + height, viewport) - Math.max(0, top)) / viewport),
    nearby: top < viewport * 2 && top + height > -viewport,
  };
}

type PaintConstellation = (project: ProjectPoint, width: number, height: number) => void;

class ConstellationView {
  private surface: HTMLDivElement | null = null;
  bounds: DOMRect | null = null;
  paint: PaintConstellation | null = null;
  selected = -1;
  yaw = 0;
  pitch = 0;
  private spinX = 0;
  private spinY = 0;
  private dragging = false;

  bind(surface: HTMLDivElement | null, selected: number, paint: PaintConstellation | null) {
    this.surface = surface;
    this.selected = selected;
    this.paint = paint;
    this.measure();
  }

  measure() {
    this.bounds = this.surface?.getBoundingClientRect() ?? null;
  }

  beginDrag() {
    this.dragging = true;
    this.spinX = this.spinY = 0;
  }

  dragBy(dx: number, dy: number, seconds: number) {
    this.yaw += dx * 0.009;
    this.pitch = clamp(this.pitch + dy * 0.007, -1.15, 1.15);
    this.spinX = clamp((dx * 0.009) / seconds, -4, 4);
    this.spinY = clamp((dy * 0.007) / seconds, -3, 3);
  }

  endDrag(keepMomentum: boolean) {
    this.dragging = false;
    if (!keepMomentum) this.spinX = this.spinY = 0;
  }

  advance(seconds: number) {
    if (this.dragging) return false;
    const idle = this.selected < 0 ? 0.067 : 0;
    if (!idle && Math.abs(this.spinX) + Math.abs(this.spinY) < 0.01) return false;
    this.yaw += (idle + this.spinX) * seconds;
    this.pitch = clamp(this.pitch + this.spinY * seconds, -1.15, 1.15);
    const decay = Math.exp(-4 * seconds);
    this.spinX *= decay;
    this.spinY *= decay;
    return true;
  }
}

export class LabStore {
  progress = 0;
  velocity = 0;
  measuredAt = 0;
  sections: Partial<Record<SectionKey, SectionFrame>> = {};
  pointer = { x: 0, y: 0, inside: false, pressed: false };
  roleOffsets: number[] = [];
  constellation = new ConstellationView();
  tier: Tier = 'low';
  reduced = true;
  booting = false;
  invalidate: (() => void) | null = null;
  navigate: ((key: SectionKey) => void) | null = null;

  update(
    fields: Partial<
      Pick<
        LabStore,
        'progress' | 'velocity' | 'measuredAt' | 'tier' | 'reduced' | 'booting' | 'invalidate' | 'navigate'
      >
    >,
  ) {
    Object.assign(this, fields);
  }

  measureSection(key: SectionKey, top: number, height: number, viewport: number) {
    const frame = sectionFrame(top, height, viewport);
    this.sections[key] = frame;
    return frame;
  }

  scatter(pressed: boolean) {
    this.pointer.pressed = pressed;
    this.invalidate?.();
  }

  clearSections() {
    this.sections = {};
  }
}
