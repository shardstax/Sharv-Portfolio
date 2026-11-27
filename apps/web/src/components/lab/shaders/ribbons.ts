export const ribbonVertex = /* glsl */ `
attribute float strand;
uniform vec2 uViewport;
uniform float uTime;
varying float vGlow, vMix;
void main() {
  float lane = strand;
  float t = position.x;
  bool streak = lane >= 8.;
  float seed = fract(sin(lane * 123.3) * 4375.1);
  float x = streak ? fract(seed+uTime*(0.012+seed*0.02))*2.6-1.3+t*(0.015+seed*0.09) : t*2.8-1.4;
  float y = streak ? seed*0.94-0.47 : -0.22+lane*0.012+sin(t*6.+uTime*0.13+lane*0.22)*0.075
    +sin(t*10.-uTime*0.08+lane*0.1)*0.018;
  vec3 p = vec3(x*uViewport.x*0.5,y*uViewport.y,-0.4-seed*1.8);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
  vMix = fract(seed+t*0.5);
  vGlow = streak ? t*0.32 : (0.12+0.65*pow(sin(t*3.14159),2.))*(0.5+0.5*seed);
}
`;
export const ribbonFragment = /* glsl */ `
uniform vec3 uPrimary, uSecondary;
uniform float uOpacity;
varying float vGlow, vMix;
void main() {
  gl_FragColor = vec4(mix(uPrimary,uSecondary,vMix),uOpacity*vGlow);
}
`;
