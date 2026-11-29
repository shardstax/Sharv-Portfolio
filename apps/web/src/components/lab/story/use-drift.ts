import { useCallback, useEffect, useRef, useState } from 'react';
import type { LabStore } from '../lab-store';
import type { StoryScene } from '../story';

/** How long Drift stays with a chapter, travel included, before gliding on. */
const STEP_MS = 6000;
/** The finale gets longer: the face assembles and turns before anything moves on. */
const FACE_STEP_MS = 10000;
/** Pressing play should feel answered, so the first glide starts almost at once. */
const FIRST_STEP_MS = 900;

/**
 * Drift plays the story by itself: the page glides to the next chapter every few seconds and stops
 * after the last one. The first wheel, touch, click or key press hands control back to the visitor.
 */
export function useDrift(
  chapters: readonly { key: string; scene: StoryScene }[],
  active: string | undefined,
  store: LabStore,
) {
  const [playing, setPlaying] = useState(false);
  const activeKey = useRef(active);

  useEffect(() => {
    activeKey.current = active;
  }, [active]);

  useEffect(() => {
    store.update({ drift: playing });
  }, [store, playing]);

  useEffect(() => {
    if (!playing) return;
    const stop = (event: Event) => {
      // Presses on the play button itself toggle it; anything else means the visitor took over.
      if (event.target instanceof Element && event.target.closest('[data-lab-drift]')) return;
      setPlaying(false);
    };
    // Scrolling always takes over, even with the pointer resting on the play button.
    const scrolled = () => setPlaying(false);
    window.addEventListener('wheel', scrolled, { passive: true });
    window.addEventListener('pointerdown', stop, { passive: true });
    window.addEventListener('keydown', stop);
    return () => {
      window.removeEventListener('wheel', scrolled);
      window.removeEventListener('pointerdown', stop);
      window.removeEventListener('keydown', stop);
    };
  }, [playing]);

  useEffect(() => {
    if (!playing) return;
    let timer = 0;
    const glide = (index: number, delay: number) => {
      timer = window.setTimeout(() => {
        const chapter = chapters[index];
        if (!chapter || !store.navigate) {
          setPlaying(false);
          return;
        }
        store.navigate(chapter.key);
        glide(index + 1, chapter.scene === 'face' ? FACE_STEP_MS : STEP_MS);
      }, delay);
    };
    const current = chapters.findIndex(({ key }) => key === activeKey.current);
    // From the last chapter, playing starts the story over.
    glide(current >= chapters.length - 1 ? 0 : current + 1, FIRST_STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, chapters, store]);

  const stop = useCallback(() => setPlaying(false), []);
  const toggle = useCallback(() => setPlaying((on) => !on), []);
  return { playing, toggle, stop };
}

export type Drift = ReturnType<typeof useDrift>;
