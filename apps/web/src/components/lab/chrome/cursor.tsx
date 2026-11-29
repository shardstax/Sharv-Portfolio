import { useEffect, useRef } from 'react';

/** How quickly the ring catches up with the pointer; lower trails further behind. */
const FOLLOW = 0.2;

/**
 * A dot that sits exactly on the pointer and a ring that trails it on a spring. The ring grows
 * over controls and names the action where the Lab offers one (an element's
 * `data-cursor-label`, such as "Drag" or "Open").
 */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The cursor lives in the browser's top layer so it stays above modal dialogs such as the
    // project panel; each time a dialog opens, the cursor is lifted above it again.
    const top = layer.current;
    const root = top?.closest<HTMLElement>('.lab');
    if (!top || !root || typeof top.showPopover !== 'function') return;
    const raise = () => {
      if (top.matches(':popover-open')) top.hidePopover();
      top.showPopover();
    };
    raise();
    const dialogs = new MutationObserver(raise);
    dialogs.observe(root, { subtree: true, attributeFilter: ['open'] });
    return () => {
      dialogs.disconnect();
      if (top.matches(':popover-open')) top.hidePopover();
    };
  }, []);
  useEffect(() => {
    const point = dot.current,
      halo = ring.current,
      text = label.current;
    const root = point?.closest<HTMLElement>('.lab');
    if (!point || !halo || !text || !root) return;
    let x = 0,
      y = 0,
      rx = 0,
      ry = 0,
      frame = 0;
    const follow = () => {
      rx += (x - rx) * FOLLOW;
      ry += (y - ry) * FOLLOW;
      halo.style.transform = `translate3d(${rx}px,${ry}px,0)`;
      frame = Math.abs(rx - x) + Math.abs(ry - y) > 0.3 ? requestAnimationFrame(follow) : 0;
    };
    const hide = () => {
      delete root.dataset.cursor;
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const move = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (event.pointerType !== 'mouse' || !target || target.closest('input,textarea,select')) {
        hide();
        return;
      }
      x = event.clientX;
      y = event.clientY;
      if (!root.dataset.cursor) {
        rx = x;
        ry = y;
      }
      const action = target.closest<HTMLElement>('[data-cursor-label]')?.dataset.cursorLabel;
      root.dataset.cursor = action ? 'label' : target.closest('a,button,[role=button]') ? 'control' : 'point';
      if (action && text.textContent !== action) text.textContent = action;
      point.style.transform = `translate3d(${x}px,${y}px,0)`;
      if (!frame) follow();
    };
    const press = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') root.dataset.cursorPressed = String(event.type === 'pointerdown');
    };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerdown', press, { passive: true });
    document.addEventListener('pointerup', press, { passive: true });
    document.documentElement.addEventListener('pointerleave', hide);
    window.addEventListener('blur', hide);
    return () => {
      hide();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('pointerup', press);
      document.documentElement.removeEventListener('pointerleave', hide);
      window.removeEventListener('blur', hide);
    };
  }, []);
  return (
    <div className="lab-cursor-layer" ref={layer} popover="manual" aria-hidden="true">
      <div className="lab-cursor-ring" ref={ring}>
        <span ref={label} />
      </div>
      <div className="lab-cursor-dot" ref={dot} />
    </div>
  );
}
