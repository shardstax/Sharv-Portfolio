import { Color, MathUtils, Vector2, Vector3 } from 'three';
import type { LabStore } from '../lab-store';
import type { PlanetOrbit } from './use-planet-orbit';

export function journeyUniforms(accent: string, secondary: string, nameCount: number, orbit: PlanetOrbit) {
  return {
    ...orbit,
    uNameLayout: { value: new Vector3() },
    uFaceLayout: { value: new Vector3() },
    uViewport: { value: new Vector2() },
    uBelt: { value: new Vector3() },
    uPointer: { value: new Vector2() },
    uRotation: { value: new Vector2() },
    uAccent: { value: new Color(accent) },
    uSecondary: { value: new Color(secondary) },
    uFrom: { value: 0 },
    uTo: { value: 0 },
    uTravel: { value: 0 },
    uBeltYaw: { value: 0 },
    uWorkSpin: { value: 0 },
    uWorkVisible: { value: 1 },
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
    uPhotoAspect: { value: 0 },
    uPush: { value: 0 },
  };
}

type Size = { width: number; height: number };
export function layoutJourney(
  u: ReturnType<typeof journeyUniforms>,
  store: LabStore,
  viewport: Size,
  size: Size,
  aspect: number,
  cloud: { aspect: number; photo: boolean } | undefined,
  portraitCount: number,
) {
  const { width: w, height: h } = viewport;
  const mobile = size.width <= 720;
  const gutter = mobile ? 16 / size.width : Math.max(0.084, (size.width - 1320) / (2 * size.width));
  const nameWidth = Math.min(w * (1 - 2 * gutter), h * 0.21 * aspect);
  u.uNameLayout.value.set((-0.5 + gutter) * w + nameWidth / 2, h * 0.11, nameWidth);
  u.uNameDensity.value = MathUtils.clamp(
    (((nameWidth / w) * size.width) / 1150) * Math.sqrt(24000 / u.uNameCount.value),
    0.52,
    1.8,
  );
  const faceWidth = mobile ? w * 0.78 : w * (cloud?.photo ? 0.44 : 0.6);
  const zoom = store.reduced
    ? 1
    : 0.9 + 0.16 * Math.sin(Math.PI * (store.sections.portrait?.progress ?? 0.5));
  const faceHeight = Math.min(h * (mobile ? 0.38 : 0.68), faceWidth / (cloud?.aspect ?? 1)) * zoom;
  u.uFaceLayout.value.set(mobile || !cloud?.photo ? 0 : -w * 0.22, mobile ? h * 0.18 : 0, faceHeight);
  u.uFaceDensity.value = MathUtils.clamp(
    (((faceHeight / h) * size.height) / 580) * Math.sqrt(90000 / portraitCount),
    0.52,
    1.8,
  );
  u.uPhotoAspect.value = cloud?.photo ? cloud.aspect : 0;
  u.uFaceOpacity.value = cloud ? (cloud.photo ? 1 : 0.32) : 0;
  u.uViewport.value.set(w, h);
  const rect = store.constellation.bounds;
  if (rect?.width && rect.height) {
    u.uBelt.value.set(
      ((rect.left + rect.width / 2) / size.width - 0.5) * w,
      (0.5 - (rect.top + rect.height / 2) / size.height) * h,
      (Math.min(rect.width * 0.405, rect.height * 0.397) / size.width) * w,
    );
  } else u.uBelt.value.set(0, mobile ? 0.27 * h : 0, Math.min(0.2 * w, 0.25 * h));
}
