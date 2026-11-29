import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CanvasTexture,
  MathUtils,
  SRGBColorSpace,
  type Mesh,
  type MeshBasicMaterial,
  type Vector3,
} from 'three';

type Still = { image: HTMLCanvasElement; x: number; y: number; width: number; height: number };
type Shared = {
  uFaceLayout: { value: Vector3 };
  uFacePresence: { value: number };
  uGlitch: { value: number };
  uTurn: { value: number };
  uScatter: { value: number };
};

/**
 * The real front photo, faint and exactly under the particles, so the portrait always reads as
 * the person. It fades away when the cloud scatters or turns to the three-quarter view.
 */
export function PortraitStill({ still, shared }: { still: Still; shared: Shared }) {
  const mesh = useRef<Mesh>(null);
  const material = useRef<MeshBasicMaterial>(null);
  const texture = useMemo(() => {
    const map = new CanvasTexture(still.image);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, [still]);
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame(() => {
    if (!mesh.current || !material.current) return;
    // The photo only settles in once the travelling particles have nearly landed on the face.
    const landed = MathUtils.smoothstep(shared.uFacePresence.value, 0.82, 1);
    const presence = landed * (1 - shared.uTurn.value) * (1 - shared.uScatter.value);
    mesh.current.visible = presence > 0.01;
    if (!mesh.current.visible) return;
    const layout = shared.uFaceLayout.value;
    const scale = layout.z;
    mesh.current.position.set(layout.x + still.x * scale, layout.y + still.y * scale, -0.02 * scale);
    mesh.current.scale.set(still.width * scale, still.height * scale, 1);
    material.current.opacity = 0.26 * presence * (1 - 0.62 * shared.uGlitch.value);
  });

  return (
    <mesh ref={mesh} visible={false} renderOrder={-1}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial ref={material} map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
