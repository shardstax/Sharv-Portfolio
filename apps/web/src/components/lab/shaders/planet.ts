import { orbitMajor, orbitMinor, orbitRadius } from '../scenes/planet-orbit';

export const orbitGeometry = /* glsl */ `
uniform vec3 uPlanet;
uniform float uAngle, uPlanetPresence;
const vec3 majorAxis = vec3(${orbitMajor.join(', ')});
const vec3 minorAxis = vec3(${orbitMinor.join(', ')});
vec3 orbitUnit(float angle) {
  return majorAxis*cos(angle) + minorAxis*sin(angle);
}
vec3 orbitPoint(float angle) {
  return vec3(uPlanet.xy,0.) + ${orbitRadius}*uPlanet.z*orbitUnit(angle);
}
// Test the segment from the camera to the point against the opaque globe.
bool behindPlanet(vec3 p) {
  vec3 eye = cameraPosition - vec3(uPlanet.xy,0.);
  vec3 segment = p-cameraPosition;
  float t = clamp(-dot(eye,segment)/max(dot(segment,segment),0.0001),0.,1.);
  vec3 nearest = eye + t*segment;
  return dot(nearest,nearest) < uPlanet.z*uPlanet.z;
}
`;

const surface = /* glsl */ `
uniform vec3 uPlanet;
varying float vLimb, vDay;
void illuminate(vec3 n, vec3 p) {
  vLimb = dot(n,normalize(cameraPosition-p));
  vDay = smoothstep(-0.42,0.45,dot(n,vec3(-0.68,0.45,0.57)));
}
`;
export const planetVertex = /* glsl */ `
${surface}
attribute float terrain;
uniform float uTime, uDpr;
varying float vLand;
void main() {
  float a = uTime*0.055, c = cos(a), s = sin(a);
  vec3 n = vec3(c*position.x+s*position.z,position.y,-s*position.x+c*position.z);
  vec3 p = vec3(uPlanet.xy,0.)+n*uPlanet.z;
  illuminate(n,p);
  vLand = smoothstep(0.48,0.56,terrain);
  gl_PointSize = (1.45 + vLand*1.15)*uDpr;
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
export const planetFragment = /* glsl */ `
uniform vec3 uPrimary,uSecondary;
uniform float uPlanetPresence;
varying float vLimb,vDay,vLand;
void main() {
  float r = length(gl_PointCoord-0.5)*2.;
  if (vLimb <= 0. || r>=1.) discard;
  vec3 tint = mix(mix(uPrimary,uSecondary,vDay),vec3(0.87,0.95,1.),0.52*vLand);
  float light = (0.065+0.91*vLand)*(0.26+0.74*vDay);
  gl_FragColor = vec4(tint*1.3,(1.-smoothstep(0.12,1.,r))*light*uPlanetPresence);
}
`;
export const atmosphereVertex = /* glsl */ `
${surface}
void main() {
  vec3 p = vec3(uPlanet.xy,0.) + position*uPlanet.z;
  illuminate(normal,p);
  gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
export const atmosphereFragment = /* glsl */ `
uniform vec3 uPrimary,uSecondary;
uniform float uPlanetPresence;
varying float vLimb,vDay;
void main() {
  float rim = pow(1.-clamp(vLimb,0.,1.),3.6);
  gl_FragColor = vec4(mix(uPrimary,uSecondary,vDay),uPlanetPresence*(0.014+rim*0.46)*(0.32+vDay*0.68));
}
`;
export const trackVertex = /* glsl */ `
${orbitGeometry}
uniform float uDpr;
varying float vNear;
varying vec3 vWorld;
void main() {
  vWorld = vec3(uPlanet.xy,0.)+position*uPlanet.z;
  vNear = smoothstep(0.92,1.,dot(normalize(position),orbitUnit(uAngle)));
  gl_PointSize = (5.+6.*vNear)*uDpr;
  gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.);
}
`;
export const trackFragment = /* glsl */ `
${orbitGeometry}
uniform vec3 uSecondary;
varying float vNear;
varying vec3 vWorld;
void main() {
  if (behindPlanet(vWorld)) discard;
  float opacity = 0.16;
  #ifdef STATION
    float r = length(gl_PointCoord-0.5)*2.;
    opacity = (0.33+0.67*vNear)*(exp(-8.*r*r)+0.18*exp(-2.*r*r))*(1.-smoothstep(0.75,1.,r));
  #endif
  gl_FragColor = vec4(mix(uSecondary,vec3(1.5),vNear*0.78),opacity*uPlanetPresence);
}
`;
