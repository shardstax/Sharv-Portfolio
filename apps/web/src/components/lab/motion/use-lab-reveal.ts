import { useLayoutEffect, type RefObject } from 'react';

export function useLabReveal(root: RefObject<HTMLElement | null>, enabled: boolean) {
  useLayoutEffect(() => {
    const container = root.current;
    if (!container || !enabled || typeof IntersectionObserver === 'undefined') return;
    const items = container.querySelectorAll<HTMLElement>('[data-reveal]');
    const observer = new IntersectionObserver(
      (entries) => {
        const stagger = new Map<Element, number>();
        for (const { target, isIntersecting } of entries) {
          if (!(target instanceof HTMLElement) || !isIntersecting || target.dataset.labReveal !== 'pending')
            continue;
          const group = target.closest('[data-reveal-group]');
          if (group) {
            const index = stagger.get(group) ?? 0;
            const interval = group.classList.contains('lab-portrait-copy') ? 135 : 55;
            target.style.setProperty('--lab-reveal-delay', `${Math.min(index, 5) * interval}ms`);
            stagger.set(group, index + 1);
          }
          target.dataset.labReveal = 'animated';
          observer.unobserve(target);
        }
      },
      { rootMargin: '0px 0px -18px' },
    );
    const show = (item: HTMLElement) => {
      delete item.dataset.labReveal;
      item.dataset.revealed = 'true';
      item.style.removeProperty('--lab-reveal-delay');
      observer.unobserve(item);
    };
    const focus = (event: FocusEvent) => {
      if (!(event.target instanceof Element)) return;
      const item = event.target.closest<HTMLElement>('[data-lab-reveal]');
      if (item) show(item);
    };
    const finish = (event: AnimationEvent) => {
      if (!(event.target instanceof HTMLElement)) return;
      if (event.animationName === 'lab-copy-reveal') show(event.target);
      if (event.animationName === 'lab-line-reveal' && event.target.parentElement) {
        show(event.target.parentElement);
      }
    };
    for (const item of items) {
      if (item.dataset.revealed === 'true') continue;
      if (item.matches(':focus-within')) show(item);
      else {
        item.dataset.labReveal = 'pending';
        observer.observe(item);
      }
    }
    container.addEventListener('focusin', focus);
    container.addEventListener('animationend', finish);
    return () => {
      container.removeEventListener('focusin', focus);
      container.removeEventListener('animationend', finish);
      for (const item of items) {
        if (item.dataset.labReveal === 'animated') show(item);
        if (item.dataset.labReveal === 'pending') delete item.dataset.labReveal;
      }
      observer.disconnect();
    };
  }, [enabled, root]);
}
