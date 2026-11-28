const beamFrame = /* glsl */ `
uniform vec4 uFrame;
uniform vec3 uScreen;
float beamX(float y) { return uFrame.x + y * 0.48 * uScreen.y / uScreen.x; }
`;

export const beamVertex = /* glsl */ `
${beamFrame}
varying float vAcross, vAlong;
void main() {
  vAcross = position.x;
  vAlong = position.y + uFrame.y;
  gl_Position = vec4(beamX(position.y) + position.x * 38. / uScreen.x, position.y, 0.2, 1.);
}
`;
export const beamFragment = /* glsl */ `
uniform vec4 uFrame;
uniform vec3 uPrimary, uSecondary;
varying float vAcross, vAlong;
void main() {
  float d = abs(vAcross);
  float pulse = pow(0.5 + 0.5*cos(vAlong*4.-uFrame.z*1.8),18.);
  float core = exp(-d*d*1100.);
  float glow = exp(-d*5.)*(0.16+0.42*pulse);
  vec3 color = mix(uPrimary,uSecondary,0.35+0.5*pulse) + core*(0.52+pulse);
  gl_FragColor = vec4(color, (core+glow)*uFrame.w);
}
`;
// Embers are instanced quads rather than GL points: large point sprites are emulated slowly on
// some backends (ANGLE on Direct3D stalled for seconds per frame).
export const emberVertex = /* glsl */ `
${beamFrame}
attribute vec3 aOffset;
attribute float aIndex;
uniform float uRoleCount;
varying float vGlow, vNode;
varying vec2 vCorner;
float hash(float n) { return fract(sin(n*91.31+0.3)*4375.17); }
void main() {
  float id = aIndex;
  vNode = 1.-step(uRoleCount,id);
  float seed = hash(id);
  float y = vNode > 0.5 ? aOffset.y : fract(seed + uFrame.y*0.43 + uFrame.z*(0.016+0.012*seed))*2.4-1.2;
  float spread = (hash(id+4.)-0.5)*(18.+150.*pow(hash(id+7.),2.));
  float x = beamX(y) + (1.-vNode)*spread/uScreen.x;
  float flare = exp(-y*y*34.);
  vGlow = mix(0.12+0.4*seed,0.55+flare, vNode)*uFrame.w;
  float size = mix(1.6+3.*seed,17.+32.*flare,vNode);
  vCorner = position.xy;
  gl_Position = vec4(x + position.x*size/uScreen.x, y + position.y*size/uScreen.y, 0.12, 1.);
}
`;
export const emberFragment = /* glsl */ `
uniform vec3 uPrimary, uSecondary;
varying float vGlow, vNode;
varying vec2 vCorner;
void main() {
  float r = length(vCorner);
  if (r >= 1.) discard;
  float core = exp(-r*r*45.);
  vec3 color = mix(uPrimary,uSecondary,0.55) + core*(1.+vNode);
  gl_FragColor = vec4(color,vGlow*(core+exp(-r*4.)*(1.-r)));
}
`;
