export const identityVertex = /* glsl */ `
attribute float aIndex;
attribute vec3 portraitPosition;
attribute vec3 portraitColor;
attribute vec3 turnPosition;
attribute vec3 turnColor;
uniform vec3 uNameLayout, uFaceLayout, uAccent;
uniform vec2 uPointer, uRotation;
uniform float uPhotoAspect;
uniform float uTurn, uMorph, uIntro, uScatter, uTime, uMotion, uDpr, uNameCount, uOpacity, uDensity, uPush;
varying vec3 vLight;
varying float vAlpha;

float hash(float n) { return fract(sin(n) * 43758.5453); }
vec3 flow(vec3 p) {
  // Curl of a trigonometric vector field.
  return vec3(cos(p.y)-sin(p.z), cos(p.z)-sin(p.x), cos(p.x)-sin(p.y));
}
void main() {
  float id = aIndex;
  vec3 seed = vec3(hash(id*0.17+9.), hash(id*0.31+2.), hash(id*0.53+1.));
  vec3 ray = normalize(seed-0.5+vec3(0.0001));
  vec3 name = position * uNameLayout.z;
  name.xy += uNameLayout.xy;
  vec2 away = name.xy - uPointer;
  float dist = length(away);
  name.xy += away/max(dist,0.001) * exp(-dist*dist*7.) * 0.35*uPush;
  name += flow(name*2. + vec3(uTime*0.21,seed.y,uTime*0.13)) * 0.009*uMotion;
  name += ray*(1.-uIntro)*(2.+seed.x*5.);
  vec3 face = mix(portraitPosition, turnPosition, uTurn);
  float edge = 1.;
  if (uPhotoAspect > 0.) {
    float bottom = smoothstep(-0.5,-0.25,face.y);
    float side = smoothstep(0.,0.16,0.5-abs(face.x)/uPhotoAspect);
    edge = bottom * mix(side,1.,smoothstep(-0.18,0.12,face.y));
    face.y -= (1.-edge)*(0.018+0.065*seed.y+0.008*sin(uTime+seed.z*6.)*uMotion);
  }
  float sy=sin(uRotation.x), cy=cos(uRotation.x), sx=sin(uRotation.y), cx=cos(uRotation.y);
  face.xz = mat2(cy,-sy,sy,cy) * face.xz;
  face.yz = mat2(cx,sx,-sx,cx) * face.yz;
  face *= uFaceLayout.z;
  face.xy += uFaceLayout.xy;
  face += ray * uScatter*(0.4+seed.z*1.8);
  vec3 p = mix(name,face,uMorph) + sin(uMorph*3.14159)*ray*0.34;
  vec4 mv = modelViewMatrix*vec4(p,1.);
  gl_Position = projectionMatrix*mv;
  float defocus = min(1.,abs(face.z/max(uFaceLayout.z,0.001))*3.)*uMorph*0.6;
  gl_PointSize = clamp((1.05+seed.x*0.82+defocus*1.6)*uDpr*uDensity*8./max(1.,-mv.z),1.,9.*uDpr);
  gl_PointSize *= mix(1.,0.58+0.42*edge,uMorph);
  vec3 ice = mix(vec3(0.86,0.93,1.),uAccent,0.2*smoothstep(0.2,0.5,abs(position.x)));
  vec3 photo = mix(portraitColor, turnColor, uTurn);
  float light = dot(photo,vec3(0.21,0.72,0.07));
  vec3 faceLight = photo + uAccent*0.08*(1.-smoothstep(0.,0.4,light));
  vLight = mix(ice*1.35,faceLight*1.45,uMorph);
  vAlpha = uOpacity * mix(step(id+0.5,uNameCount)*uIntro,edge,uMorph) * (1.-defocus*0.48);
}
`;

export const identityFragment = /* glsl */ `
varying vec3 vLight;
varying float vAlpha;
void main() {
  float r = length(gl_PointCoord-0.5)*2.;
  if (r >= 1. || vAlpha < 0.002) discard;
  gl_FragColor = vec4(vLight, vAlpha*(1.-smoothstep(0.12,1.,r)));
}
`;
