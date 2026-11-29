import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, type Group, type ShaderMaterial } from 'three';
import type { LabStore } from '../lab-store';
import { quality } from '../quality';
import {
  atmosphereFragment,
  atmosphereVertex,
  planetFragment,
  planetVertex,
  trackFragment,
  trackVertex,
} from '../shaders/planet';
import { orbitPosition, stationAngle } from './planet-orbit';
import { planetSamples } from './planet-samples';
import type { PlanetOrbit } from './use-planet-orbit';

function trackPositions(count: number) {
  return new Float32Array(
    Array.from({ length: count }, (_, i) => orbitPosition(stationAngle(i, count))).flat(),
  );
}
const track = trackPositions(192);
const station = { STATION: 1 };
const light = { transparent: true, depthWrite: false, blending: AdditiveBlending } as const;

export function ExperiencePlanet({
  store,
  orbit,
  roleCount,
  primary,
  secondary,
}: {
  store: LabStore;
  orbit: PlanetOrbit;
  roleCount: number;
  primary: string;
  secondary: string;
}) {
  const group = useRef<Group>(null);
  const globe = useMemo(() => planetSamples(quality[store.tier].planet), [store.tier]);
  const stations = useMemo(() => trackPositions(roleCount), [roleCount]);
  const uniforms = useMemo(
    () => ({
      ...orbit,
      uTime: { value: 0 },
      uDpr: { value: 1 },
      uPrimary: { value: new Color(primary) },
      uSecondary: { value: new Color(secondary) },
    }),
    [orbit, primary, secondary],
  );
  const parameters = useMemo(() => ({ uniforms }), [uniforms]);
  const surface = useRef<ShaderMaterial & { uniforms: typeof uniforms }>(null);
  useFrame(({ gl }, delta) => {
    if (!group.current) return;
    group.current.visible = orbit.uPlanetPresence.value > 0;
    if (!group.current.visible || !surface.current) return;
    const u = surface.current.uniforms;
    u.uDpr.value = gl.getPixelRatio();
    u.uTime.value = store.reduced ? 0 : u.uTime.value + Math.min(delta, 0.1);
  });
  return (
    <group ref={group} visible={false}>
      <mesh frustumCulled={false}>
        <sphereGeometry args={[1, 48, 32]} />
        <shaderMaterial
          {...light}
          args={[parameters]}
          vertexShader={atmosphereVertex}
          fragmentShader={atmosphereFragment}
        />
      </mesh>
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[globe.positions, 3]} />
          <bufferAttribute attach="attributes-terrain" args={[globe.land, 1]} />
        </bufferGeometry>
        <shaderMaterial
          {...light}
          args={[parameters]}
          vertexShader={planetVertex}
          ref={surface}
          fragmentShader={planetFragment}
        />
      </points>
      <lineLoop frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[track, 3]} />
        </bufferGeometry>
        <shaderMaterial
          {...light}
          args={[parameters]}
          vertexShader={trackVertex}
          fragmentShader={trackFragment}
        />
      </lineLoop>
      {roleCount > 0 && (
        <points frustumCulled={false}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[stations, 3]} />
          </bufferGeometry>
          <shaderMaterial
            {...light}
            args={[parameters]}
            defines={station}
            vertexShader={trackVertex}
            fragmentShader={trackFragment}
          />
        </points>
      )}
    </group>
  );
}
