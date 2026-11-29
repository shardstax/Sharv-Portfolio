import { useEffect } from 'react';
import { clamp, type LabStore } from '../lab-store';

/** Degrees of tilt that swing the scene all the way to one side. */
const FULL_TILT = 22;
/** How quickly the resting position follows the way the phone is held, per reading. */
const SETTLE = 0.004;

type OrientationPermission = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** iOS only reports motion after asking, and only from a tap; call this from the entrance. */
export async function askForTilt() {
  const orientation =
    typeof DeviceOrientationEvent === 'undefined'
      ? undefined
      : (DeviceOrientationEvent as unknown as OrientationPermission);
  try {
    await orientation?.requestPermission?.();
  } catch {
    /* without permission the scene simply stays still */
  }
}

/**
 * On phones, tilting the device swings the 3D scene the way the pointer does on desktop. Whatever
 * angle the phone is held at slowly becomes the resting position, so only movement counts.
 */
export function useDeviceTilt(store: LabStore, enabled: boolean) {
  useEffect(() => {
    // Only devices with a gyroscope report readings; elsewhere this listener simply never fires.
    if (!enabled) return;
    const tilt = store.tilt;
    let rest: { beta: number; gamma: number } | null = null;
    const orient = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      rest ??= { beta: event.beta, gamma: event.gamma };
      rest.beta += (event.beta - rest.beta) * SETTLE;
      rest.gamma += (event.gamma - rest.gamma) * SETTLE;
      tilt.x = clamp((event.gamma - rest.gamma) / FULL_TILT, -1, 1);
      tilt.y = clamp((rest.beta - event.beta) / FULL_TILT, -1, 1);
      tilt.active = true;
      store.invalidate?.();
    };
    window.addEventListener('deviceorientation', orient);
    return () => {
      window.removeEventListener('deviceorientation', orient);
      tilt.active = false;
    };
  }, [store, enabled]);
}
