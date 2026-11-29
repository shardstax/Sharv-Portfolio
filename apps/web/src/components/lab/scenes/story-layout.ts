import { Color, MathUtils, Texture, Vector2, Vector3 } from 'three';
import { sceneBox } from './story/scene-box';

export function storyUniforms(accent: string, secondary: string, nameCount: number) {
  return {
    uNameLayout: { value: new Vector3() },
    uFaceLayout: { value: new Vector3() },
    uBox: { value: new Vector3() },
    uViewport: { value: new Vector2() },
    uPointer: { value: new Vector2() },
    uPointerScene: { value: new Vector2() },
    uRotation: { value: new Vector2() },
    uSceneTimes: { value: new Vector2() },
    uThroughs: { value: new Vector2() },
    uAccent: { value: new Color(accent) },
    uSecondary: { value: new Color(secondary) },
    uTargets: { value: new Texture() },
    uBlockRows: { value: 1 },
    uFromScene: { value: 0 },
    uToScene: { value: 0 },
    uFromBlock: { value: 0 },
    uToBlock: { value: 0 },
    uTravel: { value: 0 },
    uSurge: { value: 0 },
    uGlitch: { value: 0 },
    uGlitchSeed: { value: 0 },
    uFacePresence: { value: 0 },
    uTurn: { value: 0 },
    uIntroSeconds: { value: 0 },
    uScatter: { value: 0 },
    uMotion: { value: 0 },
    uTime: { value: 0 },
    uDpr: { value: 1 },
    uNameCount: { value: nameCount },
    uFaceOpacity: { value: 0 },
    uNameDensity: { value: 1 },
    uFaceDensity: { value: 1 },
    uBoxDensity: { value: 1 },
    uPhotoAspect: { value: 0 },
    uPush: { value: 0 },
  };
}

type Size = { width: number; height: number };
type Cloud = { aspect: number; photo: boolean };

/**
 * Places the name, the face and the scene box for the current screen. `faceProgress` is how far
 * the face chapter has scrolled, which brings the face slightly closer and back; null keeps it still.
 */
export function layoutStory(
  u: ReturnType<typeof storyUniforms>,
  viewport: Size,
  size: Size,
  nameAspect: number,
  cloud: Cloud | undefined,
  count: number,
  faceProgress: number | null,
) {
  const { width: w, height: h } = viewport;
  const mobile = size.width <= 720;
  const gutter = mobile ? 16 / size.width : Math.max(0.084, (size.width - 1320) / (2 * size.width));
  const nameWidth = Math.min(w * (1 - 2 * gutter), h * 0.21 * nameAspect);
  u.uNameLayout.value.set((-0.5 + gutter) * w + nameWidth / 2, h * 0.11, nameWidth);
  u.uNameDensity.value = MathUtils.clamp(
    (((nameWidth / w) * size.width) / 1150) * Math.sqrt(24000 / u.uNameCount.value),
    0.52,
    1.8,
  );
  const faceWidth = mobile ? w * 0.78 : w * (cloud?.photo ? 0.44 : 0.6);
  const zoom = faceProgress === null ? 1 : 0.9 + 0.16 * Math.sin(Math.PI * faceProgress);
  const faceHeight = Math.min(h * (mobile ? 0.38 : 0.68), faceWidth / (cloud?.aspect ?? 1)) * zoom;
  u.uFaceLayout.value.set(mobile || !cloud?.photo ? 0 : -w * 0.22, mobile ? h * 0.18 : 0, faceHeight);
  u.uFaceDensity.value = MathUtils.clamp(
    (((faceHeight / h) * size.height) / 580) * Math.sqrt(90000 / count),
    0.52,
    1.8,
  );
  u.uPhotoAspect.value = cloud?.photo ? cloud.aspect : 0;
  u.uFaceOpacity.value = cloud ? (cloud.photo ? 1 : 0.32) : 0;
  u.uViewport.value.set(w, h);
  const box = sceneBox(w, h, mobile);
  u.uBox.value.set(box.x, box.y, box.size);
  u.uBoxDensity.value = MathUtils.clamp(
    (((box.size / w) * size.width) / 560) * Math.sqrt(62000 / count),
    0.52,
    1.8,
  );
}
