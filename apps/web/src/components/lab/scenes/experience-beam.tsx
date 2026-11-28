import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, Vector3, Vector4, type BufferAttribute, type Group } from 'three';
import type { LabStore } from '../lab-store';
import { quality } from '../quality';
import { beamFragment, beamVertex, emberFragment, emberVertex } from '../shaders/journey';
import { vertexIndex } from './vertex-index';

/** One unit quad, drawn once per ember. */
const quad = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
const corners = new Uint16Array([0, 1, 2, 0, 2, 3]);

export function ExperienceBeam({
  store,
  count,
  primary,
  secondary,
}: {
  store: LabStore;
  count: number;
  primary: string;
  secondary: string;
}) {
  const group = useRef<Group>(null);
  const offsets = useRef<BufferAttribute>(null);
  const positions = useMemo(
    () => new Float32Array((count + quality[store.tier].beamDust) * 3),
    [count, store.tier],
  );
  const indices = useMemo(() => vertexIndex(positions.length / 3), [positions]);
  const uniforms = useMemo(
    () => ({
      uFrame: { value: new Vector4() },
      uScreen: { value: new Vector3() },
      uPrimary: { value: new Color(primary) },
      uSecondary: { value: new Color(secondary) },
      uRoleCount: { value: count },
    }),
    [primary, secondary, count],
  );
  useFrame(({ size, gl, invalidate }, delta) => {
    const section = store.sections.experience;
    if (!group.current || !offsets.current) return;
    group.current.visible = !!section?.coverage;
    if (!group.current.visible || !section) return;
    const frame = uniforms.uFrame.value;
    frame.set(
      size.width <= 720 ? -0.9 : -0.13,
      2 * (store.roleOffsets[0] ?? 0),
      store.reduced ? 0 : frame.z + Math.min(delta, 0.1),
      section.coverage,
    );
    uniforms.uScreen.value.set(size.width, size.height, gl.getPixelRatio());
    let changed = false;
    for (let i = 0; i < count; i++) {
      const y = Math.fround(-2 * (store.roleOffsets[i] ?? 2));
      if (offsets.current.getY(i) !== y) {
        offsets.current.setY(i, y);
        changed = true;
      }
    }
    if (changed) offsets.current.needsUpdate = true;
    if (!store.reduced) invalidate();
  });
  return (
    <group ref={group} visible={false}>
      <mesh frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={beamVertex}
          fragmentShader={beamFragment}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
      <mesh frustumCulled={false}>
        <instancedBufferGeometry instanceCount={positions.length / 3}>
          <bufferAttribute attach="attributes-position" args={[quad, 3]} />
          <bufferAttribute attach="index" args={[corners, 1]} />
          <instancedBufferAttribute ref={offsets} attach="attributes-aOffset" args={[positions, 3]} />
          <instancedBufferAttribute attach="attributes-aIndex" args={[indices, 1]} />
        </instancedBufferGeometry>
        <shaderMaterial
          uniforms={uniforms}
          vertexShader={emberVertex}
          fragmentShader={emberFragment}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
