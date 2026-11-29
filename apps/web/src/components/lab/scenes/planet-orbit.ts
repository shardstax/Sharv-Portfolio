const roll = Math.PI / 10;
const elevation = 0.34;
export const orbitRadius = 1.55;
export const orbitMajor = [Math.cos(roll), Math.sin(roll), 0] as const;
export const orbitMinor = [
  -Math.sin(roll) * Math.sin(elevation),
  Math.cos(roll) * Math.sin(elevation),
  Math.cos(elevation),
] as const;

export function stationAngle(index: number, roles: number) {
  return 0.45 + (index * Math.PI * 2) / Math.max(roles, 1);
}

export function satelliteAngle(progress: number, roles: number) {
  return stationAngle(progress * Math.max(roles - 1, 0), roles);
}

export function orbitPosition(angle: number) {
  return orbitMajor.map(
    (axis, i) => orbitRadius * (axis * Math.cos(angle) + orbitMinor[i] * Math.sin(angle)),
  );
}

export function planetLayout(width: number, height: number, mobile: boolean) {
  return {
    x: mobile ? 0 : -0.24 * width,
    y: (mobile ? 0.27 : -0.03) * height,
    radius: mobile ? 0.2 * width : Math.min(0.17 * width, 0.29 * height),
  };
}
