export const flowVertex = /* glsl */ `
attribute float aGlow;
varying float vGlow;
void main() {
  vGlow = aGlow;
  gl_Position = vec4(position.xy, 0.1, 1.);
}
`;

export const flowFragment = /* glsl */ `
uniform vec3 uPrimary, uSecondary;
varying float vGlow;
void main() {
  vec3 color = mix(uSecondary, uPrimary, 0.35 + 0.4 * vGlow) + vGlow * vGlow * 0.9;
  gl_FragColor = vec4(color, vGlow * 0.85);
}
`;
