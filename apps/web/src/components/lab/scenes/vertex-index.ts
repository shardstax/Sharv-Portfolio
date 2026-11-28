/**
 * 0, 1, 2… as a vertex attribute. Point shaders read it instead of gl_VertexID, which pushes
 * point sprites onto a very slow path in ANGLE's Direct3D backend (seconds per frame).
 */
export function vertexIndex(count: number) {
  return Float32Array.from({ length: count }, (_, i) => i);
}
