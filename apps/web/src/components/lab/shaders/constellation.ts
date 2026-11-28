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
uniform vec3 uDisplay; // Pixel ratio, highlighted index, twinkle time.
uniform vec3 uPrimary, uSecondary;
varying vec3 vColor;
varying float vIntensity;
void main() {
  vec3 p = mat3(modelMatrix)*position;
  float selected = 1.-step(0.5,abs(aIndex-uDisplay.y));
  float twinkle = 1. + 0.065*sin(uDisplay.z*1.6 + aIndex*2.4);
  vIntensity = mix(0.78 + 0.2*p.z, 1.55, selected)*twinkle;
  vColor = mix(uPrimary,uSecondary,signature.x);
  gl_PointSize = ((19.+signature.y*6.) * (0.86+0.14*p.z) + selected*14.) * uDisplay.x;
  gl_Position = projectStar(p);
}
`;
export const starFragment = /* glsl */ `
varying vec3 vColor;
varying float vIntensity;
void main() {
  vec2 point = gl_PointCoord*2.-1.;
  float r2 = dot(point,point);
  if (r2 >= 1.) discard;
  float core = exp(-22.*r2);
  float halo = 0.24*exp(-3.8*r2)*(1.-r2);
  vec3 light = mix(vColor, vec3(1.85), core*0.86);
  gl_FragColor = vec4(light*vIntensity, min(1., core+halo));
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
