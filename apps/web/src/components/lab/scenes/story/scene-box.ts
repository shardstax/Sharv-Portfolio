/**
 * Where scenes are drawn, in world units, so they never collide with the chapter text: on wide
 * screens the text keeps the left of the page and the scene sits to the right; on phones the scene
 * sits above the text.
 */
export function sceneBox(width: number, height: number, mobile: boolean) {
  if (mobile) return { x: 0, y: 0.22 * height, size: 0.7 * width };
  return { x: 0.2 * width, y: 0, size: Math.min(0.62 * height, 0.5 * width) };
}
