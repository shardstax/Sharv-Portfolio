import { useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, Vector3 } from 'three';
import type { LabStore } from '../lab-store';
import { planetLayout, satelliteAngle } from './planet-orbit';

/** One full lap of the planet while the visitor simply watches. */
const CRUISE_SECONDS = 24;

class PlanetMotion {
  uniforms = {
    uPlanet: { value: new Vector3() },
    uAngle: { value: satelliteAngle(0, 0) },
    uPlanetPresence: { value: 0 },
  };
  private speed = 0;
  /** The satellite's own steady revolution, added on top of where scrolling puts it. */
  private cruise = 0;

  advance(coverage: number, scrolled: number, reduced: boolean, delta: number) {
    const { uAngle: angle, uPlanetPresence: presence } = this.uniforms;
    if (coverage && !reduced) this.cruise += (Math.min(delta, 0.1) * 2 * Math.PI) / CRUISE_SECONDS;
    const target = scrolled + this.cruise;
    const snap = !coverage || !presence.value || reduced;
    presence.value = MathUtils.smoothstep(coverage, 0, 0.94);
    if (snap) {
      angle.value = target;
      this.speed = 0;
      return;
    }
    // Exact critically damped spring for a fixed target over this frame.
    const dt = Math.min(delta, 0.1),
      frequency = 13;
    const offset = angle.value - target;
    const impulse = this.speed + frequency * offset;
    const decay = Math.exp(-frequency * dt);
    angle.value = target + (offset + impulse * dt) * decay;
    this.speed = (this.speed - frequency * impulse * dt) * decay;
  }
}

export function usePlanetOrbit(store: LabStore, roles: number, enabled: boolean) {
  const [motion] = useState(() => new PlanetMotion());
  useFrame(({ viewport, size }, delta) => {
    const coverage = enabled ? (store.sections.experience?.coverage ?? 0) : 0;
    // Scrolling through the chapter carries the satellite half way round on top of its cruise.
    const scrolled = (store.sections.experience?.through ?? 0) * Math.PI;
    motion.advance(coverage, satelliteAngle(store.orbit, roles) + scrolled, store.reduced, delta);
    const { x, y, radius } = planetLayout(viewport.width, viewport.height, size.width <= 720);
    motion.uniforms.uPlanet.value.set(x, y, radius * (0.83 + 0.17 * motion.uniforms.uPlanetPresence.value));
  }, -2);
  return motion.uniforms;
}
export type PlanetOrbit = PlanetMotion['uniforms'];
