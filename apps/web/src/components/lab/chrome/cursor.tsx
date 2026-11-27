import { useEffect, useRef } from 'react';

export function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ring.current,
      tail = trail.current;
    const root = el?.closest<HTMLElement>('.lab');
    if (!el || !tail || !root) return;
    let x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      frame = 0;
    const follow = () => {
      tx += (x - tx) * 0.24;
      ty += (y - ty) * 0.24;
      tail.style.transform = `translate3d(${tx}px,${ty}px,0)`;
      frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.4 ? requestAnimationFrame(follow) : 0;
    };
    const hide = () => {
      delete root.dataset.cursor;
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const move = (event: PointerEvent) => {
      if (
        event.pointerType !== 'mouse' ||
        !(event.target instanceof Element) ||
        event.target.closest('input,textarea,[contenteditable=true]')
      ) {
        hide();
        return;
      }
      x = event.clientX;
      y = event.clientY;
      if (!root.dataset.cursor) {
        tx = x;
        ty = y;
      }
      root.dataset.cursor = event.target.closest('a,button') ? 'control' : 'point';
      el.style.transform = `translate3d(${x}px,${y}px,0)`;
      if (!frame) follow();
    };
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerleave', hide);
    window.addEventListener('blur', hide);
    return () => {
      hide();
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerleave', hide);
      window.removeEventListener('blur', hide);
    };
  }, []);
  return (
    <>
      <div className="lab-cursor" ref={ring} aria-hidden="true" />
      <div className="lab-trail" ref={trail} aria-hidden="true" />
    </>
  );
}
