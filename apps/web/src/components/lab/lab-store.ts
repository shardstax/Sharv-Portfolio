import type { LabSettings } from '@/server/validation';
import type { Tier } from './quality';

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

export class LabStore {
  progress = 0;
  velocity = 0;
  measuredAt = 0;
  sections: Partial<Record<SectionKey, SectionFrame>> = {};
  pointer = { x: 0, y: 0, inside: false, pressed: false };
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
