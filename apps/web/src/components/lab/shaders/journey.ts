import { orbitGeometry } from './planet';
import { identityTargets } from './journey-identity';
import { orbitalTargets } from './journey-targets';

export const journeyVertex = /* glsl */ `
attribute float aIndex;
attribute vec3 portraitPosition, portraitColor, turnPosition, turnColor;
attribute vec4 satellite;
attribute vec3 belt, ring, wave;
uniform vec3 uNameLayout,uFaceLayout,uBelt,uAccent,uSecondary;
uniform vec2 uPointer,uRotation,uViewport;
uniform float uPhotoAspect,uTurn,uIntroSeconds,uScatter,uTime,uMotion,uDpr,uNameCount,uPush;
uniform float uNameDensity,uFaceDensity,uFaceOpacity,uGlitch,uGlitchSeed,uBeltYaw,uWorkSpin,uSurge,uWorkVisible;
uniform int uFrom,uTo;
uniform float uTravel;
varying vec3 vLight;
varying float vAlpha;
varying vec2 vStretch;
struct Sample { vec3 p; vec3 light; float alpha; float size; };
float hash(float n) { return fract(sin(n) * 43758.5453); }
vec3 flow(vec3 p) {
  return vec3(cos(p.y)-sin(p.z),cos(p.z)-sin(p.x),cos(p.x)-sin(p.y));
}
${orbitGeometry}
${identityTargets}
${orbitalTargets}

Sample target(int stage, vec3 seed) {
  if (stage == 0) return nameTarget(seed);
  if (stage == 1) return satelliteTarget(seed);
  if (stage == 2) return beltTarget(seed);
  if (stage == 3) return workTarget(seed);
  if (stage == 4) return waveTarget(seed);
  return faceTarget(seed);
}

void main() {
  vec3 seed = vec3(hash(aIndex*0.17+9.),hash(aIndex*0.31+2.),hash(aIndex*0.53+1.));
  Sample s = target(uFrom,seed);
  vStretch = vec2(0.);
  if (uFrom != uTo && uTravel > 0.) {
    if (uMotion < 0.5) {
      // A distributed dissolve keeps both silhouettes stationary in the same draw.
      float fade = smoothstep(0.,0.07, uTravel*1.07-seed.y);
      if (fade > 0.5) s = target(uTo,seed);
      s.alpha *= abs(1.-2.*fade);
    } else {
      Sample dest = target(uTo,seed);
      float side = clamp(s.p.x/uViewport.x+0.5,0.,1.);
      float delay = 0.28*seed.y+0.12*(1.-side);
      float t = clamp((uTravel-delay)/0.60,0.,1.);
      float k = smoothstep(0.,1.,t), q = 1.-k;
      float sweep = mod(float(uFrom+uTo),2.)<0.5 ? -1. : 1.;
      vec3 c1 = vec3(uViewport*vec2(0.54*sweep,0.33),0.75);
      vec3 c2 = vec3(uViewport*vec2(-0.43*sweep,-0.30),0.48);
      vec3 tangent = q*q*(c1-s.p)+2.*q*k*(c2-c1)+k*k*(dest.p-c2);
      float gather = sin(3.14159*k);
      vec3 path = q*q*q*s.p+3.*q*q*k*c1+3.*q*k*k*c2+k*k*k*dest.p;
      path += gather*(flow(path*1.18+seed*0.94+uTime*0.13)*0.11+(seed-0.5)*0.12);
      vec3 landing = dest.p-c2;
      path += landing*0.036*sin(3.14159*clamp((t-0.73)/0.27,0.,1.))*smoothstep(0.73,0.94,t);
      float head = gather*(1.-smoothstep(0.02,0.62,delay*2.1));
      float body = 0.13+0.17*head;
      s.light = mix(mix(s.light,dest.light,k),mix(uSecondary,vec3(1.48),0.68),gather*0.87);
      s.alpha = mix(mix(s.alpha,dest.alpha,k),body,gather);
      s.size = mix(s.size,dest.size,k)*(1.+0.62*gather);
      s.p = path;
      vStretch = normalize(tangent.xy+vec2(0.0001))*gather*0.95;
    }
  }
  if (uPlanetPresence>0. && behindPlanet(s.p)) s.alpha *= 1.-smoothstep(0.,0.18,uPlanetPresence);
  vec4 mv = modelViewMatrix*vec4(s.p,1.);
  gl_Position = projectionMatrix*mv;
  gl_PointSize = clamp(s.size*uDpr*8./max(1.,-mv.z),1.,9.*uDpr);
  vLight = s.light;
  vAlpha = s.alpha;
}
`;
export const journeyFragment = /* glsl */ `
varying vec3 vLight;
varying float vAlpha;
varying vec2 vStretch;
void main() {
  vec2 uv = (gl_PointCoord-0.5)*vec2(2.,-2.);
  float transverse = dot(uv,vec2(-vStretch.y,vStretch.x));
  float radius = sqrt(dot(uv,uv)+2.6*transverse*transverse);
  if (radius>=1. || vAlpha<0.002) discard;
  gl_FragColor = vec4(vLight,vAlpha*(1.-smoothstep(0.12,1.,radius)));
}
`;
