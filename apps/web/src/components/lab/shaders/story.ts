import { STORY_SCENES, type StoryScene } from '../story';
import { STORY_PLUGINS } from '../scenes/story/registry';
import { TARGET_WIDTH } from '../scenes/story/scene-targets';
import { identityTargets } from './journey-identity';

/** The number each scene goes by in the shader: its place in the scene library. */
export const sceneId = (scene: StoryScene) => STORY_SCENES.findIndex(({ key }) => key === scene);

const plugins = Object.values(STORY_PLUGINS);

/**
 * The particle program for just the scenes it draws: a chapter at rest, or a chapter and the one
 * it hands over to. Keeping each program to two scenes keeps it small enough for every graphics
 * driver to compile quickly; one program holding the whole story overwhelms some (notably
 * Direct3D on integrated GPUs, which then resets the context).
 */
export function storyVertex(scenes: readonly StoryScene[]) {
  const used = new Set(scenes);
  const chosen = plugins.filter(({ scene }) => used.has(scene));
  const dispatch = chosen
    .map(({ scene }) => `  if (scene == ${sceneId(scene)}) return ${scene}Scene(d, seed);`)
    .join('\n');
  const identity = [
    used.has('name') && `  if (scene == ${sceneId('name')}) return nameTarget(seed);`,
    used.has('face') && `  if (scene == ${sceneId('face')}) return faceTarget(seed);`,
  ]
    .filter(Boolean)
    .join('\n');
  return /* glsl */ `
attribute float aIndex;
attribute vec3 portraitPosition, portraitColor, turnPosition, turnColor;
uniform vec3 uNameLayout,uFaceLayout,uBox,uAccent,uSecondary;
uniform vec2 uPointer,uPointerScene,uRotation,uViewport,uSceneTimes,uThroughs;
uniform float uPhotoAspect,uTurn,uIntroSeconds,uScatter,uTime,uMotion,uDpr,uNameCount,uPush;
uniform float uNameDensity,uFaceDensity,uBoxDensity,uFaceOpacity,uGlitch,uGlitchSeed,uSurge;
uniform int uFromScene,uToScene,uFromBlock,uToBlock,uBlockRows;
uniform float uTravel;
uniform sampler2D uTargets;
varying vec3 vLight;
varying float vAlpha;
varying vec2 vStretch;
struct Sample { vec3 p; vec3 light; float alpha; float size; };
// Scenes read these as if they were uniforms; they hold the values of the chapter being drawn,
// which differ between the chapter the particles leave and the one they fly to.
float uSceneTime, uThrough;
float hash(float n) { return fract(sin(n) * 43758.5453); }
vec3 flow(vec3 p) {
  return vec3(cos(p.y)-sin(p.z),cos(p.z)-sin(p.x),cos(p.x)-sin(p.y));
}
${identity ? identityTargets : ''}
${chosen.map(({ glsl }) => glsl).join('\n')}

Sample pluginTarget(int scene, vec4 d, vec3 seed) {
${dispatch}
  return Sample(vec3(0.),vec3(0.),0.,1.);
}

Sample target(int scene, int block, bool leaving, vec3 seed) {
${identity}
  uSceneTime = leaving ? uSceneTimes.x : uSceneTimes.y;
  uThrough = leaving ? uThroughs.x : uThroughs.y;
  int i = int(aIndex+0.5);
  vec4 d = texelFetch(uTargets,ivec2(i%${TARGET_WIDTH},block*uBlockRows+i/${TARGET_WIDTH}),0);
  Sample s = pluginTarget(scene,d,seed);
  vec2 away = s.p.xy-uPointerScene;
  float dist = length(away);
  s.p.xy += away/max(dist,0.001)*exp(-dist*dist*60.)*0.05*uPush;
  s.p += flow(s.p*6.+vec3(uTime*0.21,seed.y,uTime*0.13))*0.002*uMotion;
  s.p = vec3(uBox.xy+s.p.xy*uBox.z,s.p.z*uBox.z);
  s.size *= uBoxDensity;
  return s;
}

void main() {
  vec3 seed = vec3(hash(aIndex*0.17+9.),hash(aIndex*0.31+2.),hash(aIndex*0.53+1.));
  Sample s = target(uFromScene,uFromBlock,true,seed);
  vStretch = vec2(0.);
  if (uTravel > 0.) {
    if (uMotion < 0.5) {
      // A distributed dissolve keeps both silhouettes stationary in the same draw.
      float fade = smoothstep(0.,0.07, uTravel*1.07-seed.y);
      if (fade > 0.5) s = target(uToScene,uToBlock,false,seed);
      s.alpha *= abs(1.-2.*fade);
    } else {
      Sample dest = target(uToScene,uToBlock,false,seed);
      float side = clamp(s.p.x/uViewport.x+0.5,0.,1.);
      float delay = 0.28*seed.y+0.12*(1.-side);
      float t = clamp((uTravel-delay)/0.60,0.,1.);
      float k = smoothstep(0.,1.,t), q = 1.-k;
      vec3 c1 = vec3(uViewport*vec2(0.54,0.33),0.75);
      vec3 c2 = vec3(uViewport*vec2(-0.43,-0.30),0.48);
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
  vec4 mv = modelViewMatrix*vec4(s.p,1.);
  gl_Position = projectionMatrix*mv;
  gl_PointSize = clamp(s.size*uDpr*8./max(1.,-mv.z),1.,9.*uDpr);
  vLight = s.light;
  vAlpha = s.alpha;
}
`;
}

export const storyFragment = /* glsl */ `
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
