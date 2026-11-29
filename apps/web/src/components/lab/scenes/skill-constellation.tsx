import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, Vector3, Vector4, type Group } from 'three';
import type { Constellation } from '../constellation';
import type { LabStore } from '../lab-store';
import { quality } from '../quality';
import { gridFragment, gridVertex, starFragment, starVertex } from '../shaders/constellation';
import { vertexIndex } from './vertex-index';

function greatCircles(segments: number) {
  const points: number[] = [];
  for (let circle = 0; circle < 7; circle++) {
    const axis = (circle * Math.PI) / 6;
    for (let i = 0; i < segments; i++) {
      for (const end of [i, i + 1]) {
        const a = (2 * Math.PI * end) / segments;
        if (circle === 6) points.push(Math.cos(a), 0, Math.sin(a));
        else points.push(Math.cos(a) * Math.cos(axis), Math.sin(a), Math.cos(a) * Math.sin(axis));
      }
    }
  }
  return new Float32Array(points);
}

export function SkillConstellation({
  store,
  model,
  primary,
  secondary,
}: {
  store: LabStore;
  model: Constellation;
  primary: string;
  secondary: string;
}) {
  const group = useRef<Group>(null);
  const grid = useMemo(() => greatCircles(quality[store.tier].gridSegments), [store.tier]);
  const positions = useMemo(() => new Float32Array(model.stars.flatMap((s) => s.point)), [model]);
  const indices = useMemo(() => vertexIndex(model.stars.length), [model]);
  const signatures = useMemo(
    () => new Float32Array(model.stars.flatMap((s) => [model.clusters[s.group].tint, Number(s.primary)])),
    [model],
  );
  const uniforms = useMemo(
    () => ({
      uBounds: { value: new Vector4() },
      uDisplay: { value: new Vector3() },
      uPrimary: { value: new Color(primary) },
      uSecondary: { value: new Color(secondary) },
    }),
    [primary, secondary],
  );
  const scratch = useMemo(() => new Vector3(), []);
  useFrame(({ size, gl, clock, invalidate }, delta) => {
    const globe = group.current;
    const view = store.constellation;
    if (!globe) return;
    globe.visible = false;
    const rect = view.bounds;
    if (
      !store.sections.skills?.coverage ||
      !rect?.width ||
      !rect.height ||
      rect.bottom <= 0 ||
      rect.top >= size.height
    )
      return;
    globe.visible = true;
    const dt = Math.min(delta, 0.05);
    if (!store.reduced) {
      view.advance(dt);
      invalidate();
    }
    globe.rotation.set(0.16 + view.pitch, store.skillsYaw(), -0.1, 'XYZ');
    const radius = Math.min(rect.width * 0.405, rect.height * 0.397);
    const cx = rect.width / 2,
      cy = rect.height / 2;
    uniforms.uBounds.value.set(
      (2 * (rect.left + cx)) / size.width - 1,
      1 - (2 * (rect.top + cy)) / size.height,
      (2 * radius) / size.width,
      (2 * radius) / size.height,
    );
    uniforms.uDisplay.value.set(gl.getPixelRatio(), view.selected, store.reduced ? 0 : clock.elapsedTime);
    view.paint?.(
      (point) => {
        scratch.fromArray(point).applyQuaternion(globe.quaternion);
        return { x: cx + scratch.x * radius, y: cy - scratch.y * radius, z: scratch.z };
      },
      rect.width,
      rect.height,
    );
  });
  return (
    <group ref={group} visible={false}>
      <lineSegments frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[grid, 3]} />
        </bufferGeometry>
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={gridVertex}
          fragmentShader={gridFragment}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </lineSegments>
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-signature" args={[signatures, 2]} />
          <bufferAttribute attach="attributes-aIndex" args={[indices, 1]} />
        </bufferGeometry>
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={starVertex}
          fragmentShader={starFragment}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </points>
    </group>
  );
}
