const projection = /* glsl */ `
uniform vec4 uBounds;
vec4 projectStar(vec3 point) {
  return vec4(uBounds.xy + point.xy*uBounds.zw, -point.z*0.08, 1.);
}
`;
export const starVertex = /* glsl */ `
${projection}
attribute vec2 signature;
attribute float aIndex;
uniform vec2 uDisplay;
uniform vec3 uPrimary, uSecondary;
varying vec3 vColor;
varying float vDepth;
void main() {
  vec3 p = mat3(modelMatrix)*position;
  float selected = 1.-step(0.5,abs(aIndex-uDisplay.y));
  vDepth = 0.54 + p.z*0.28 + selected*0.3;
  vColor = mix(uPrimary,uSecondary,signature.x);
  gl_PointSize = (12.+signature.y*6.+selected*13.) * (0.78+0.22*p.z) * uDisplay.x;
  gl_Position = projectStar(p);
}
`;
export const starFragment = /* glsl */ `
varying vec3 vColor;
varying float vDepth;
void main() {
  float r = length(gl_PointCoord-0.5)*2.;
  if (r>1.) discard;
  float core = exp(-r*r*56.);
  gl_FragColor = vec4(mix(vColor,vec3(1.9),core),vDepth*(core+exp(-4.*r)*(1.-r)));
}
`;
export const gridVertex = /* glsl */ `
${projection}
varying float vDepth;
void main() {
  vec3 p = mat3(modelMatrix)*position;
  vDepth = 0.09 + 0.055*p.z;
  gl_Position = projectStar(p);
}
`;
export const gridFragment = /* glsl */ `
uniform vec3 uSecondary;
varying float vDepth;
void main() { gl_FragColor = vec4(mix(uSecondary,vec3(0.55),0.55), vDepth); }
`;
