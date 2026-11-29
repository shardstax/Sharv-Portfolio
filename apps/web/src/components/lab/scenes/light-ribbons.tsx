import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, Vector2, type LineSegments, type ShaderMaterial } from 'three';
import type { LabStore } from '../lab-store';
import { ribbonVertex, ribbonFragment } from '../shaders/ribbons';

export function LightRibbons({
  store,
  primary,
  secondary,
}: {
  store: LabStore;
  primary: string;
  secondary: string;
}) {
  const lines = useRef<LineSegments>(null);
  const [positions, strands] = useMemo(() => {
    const points: number[] = [],
      ids: number[] = [];
    for (let lane = 0; lane < 36; lane++) {
      const segments = lane < 8 ? 120 : 1;
      for (let i = 0; i < segments; i++) {
        points.push(i / segments, 0, 0, (i + 1) / segments, 0, 0);
        ids.push(lane, lane);
      }
    }
    return [new Float32Array(points), new Float32Array(ids)];
  }, []);
  const uniforms = useMemo(
    () => ({
      uViewport: { value: new Vector2() },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPrimary: { value: new Color(primary) },
      uSecondary: { value: new Color(secondary) },
    }),
    [primary, secondary],
  );
  const material = useRef<ShaderMaterial & { uniforms: typeof uniforms }>(null);
  useFrame(({ viewport }, delta) => {
    if (!lines.current || !material.current) return;
    // The ribbons only ever sit under the name.
    const key = store.stageKeys[store.stageScenes.indexOf('name')];
    const name = key ? store.sections[key] : undefined;
    const coverage = name?.coverage ?? 0;
    lines.current.visible = !!name?.nearby && coverage > 0;
    if (!lines.current.visible) return;
    const u = material.current.uniforms;
    u.uViewport.value.set(viewport.width, viewport.height);
    u.uOpacity.value = coverage * 0.65;
    u.uTime.value = store.reduced ? 0 : u.uTime.value + Math.min(delta, 0.1);
  });
  return (
    <lineSegments ref={lines} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-strand" args={[strands, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={ribbonVertex}
        fragmentShader={ribbonFragment}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </lineSegments>
  );
}
