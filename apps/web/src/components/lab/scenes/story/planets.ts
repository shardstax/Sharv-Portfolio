import type { StoryScenePlugin } from './plugin';

const MAX_PLANETS = 8;
const TAU = Math.PI * 2;
/** The orbit is an ellipse in x/y with some depth in z, so the planet in front reads as nearer. */
const ORBIT = { x: 0.37, y: 0.2, z: 0.2 };
/** Radians per second; one lap takes about a minute. */
const SPEED = 0.1;
const RADIUS = { min: 0.035, max: 0.07 };
/** Commit stars circle their planet between these multiples of its radius, tilted up to this far. */
const STAR_ORBIT = { min: 1.5, span: 1.2, tilt: 2.2 };

/**
 * Particle kinds live in w. Planets and their stars carry their place in the system:
 * planet `i` of `n` is `n * 10 + i`, and its stars add STARS. The rest are negative.
 */
const STARS = 100;
const DUST = -1;
const SUN = -2;
const RING = -3;

/** Planet size by place, so the sizes are uneven but never change between visits. */
export function planetRadius(index: number) {
  const unit = (index * 0.618 + 0.2) % 1;
  return RADIUS.min + (RADIUS.max - RADIUS.min) * unit;
}

/** Where planet `index` of `count` sits at `time` seconds, in scene-box space; +z faces the viewer. */
export function planetPosition(index: number, count: number, time: number): [number, number, number] {
  const angle = (index / Math.max(1, count)) * TAU + time * SPEED;
  return [Math.cos(angle) * ORBIT.x, Math.sin(angle) * ORBIT.y, Math.sin(angle) * ORBIT.z];
}

const sphereDirection = (random: () => number) => {
  const z = random() * 2 - 1,
    angle = random() * TAU,
    flat = Math.sqrt(1 - z * z);
  // Halved, so every target stays inside the unit box; the shader doubles it again.
  return [Math.cos(angle) * flat * 0.5, Math.sin(angle) * flat * 0.5, z * 0.5];
};

/** One planet per project on a slow tilted orbit, each with a loose cloud of commit stars. */
export const planets: StoryScenePlugin = {
  scene: 'planets',
  build(count, random, context) {
    const planetCount = Math.min(MAX_PLANETS, context.projects.length);
    const areas = Array.from({ length: planetCount }, (_, i) => planetRadius(i) ** 2);
    const totalArea = areas.reduce((sum, area) => sum + area, 0);
    // Without planets the scene is a faint sun on an empty orbit, so no particle is left without a place.
    const share =
      planetCount === 0
        ? { dust: 0.5, sun: 0.7, ring: 1, stars: 1 }
        : { dust: 0.06, sun: 0.09, ring: 0.17, stars: 0.37 };
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const pick = random();
      if (pick < share.dust) {
        targets.set([random() - 0.5, (random() - 0.5) * 0.9, (random() - 0.5) * 0.6, DUST], i * 4);
      } else if (pick < share.sun) {
        targets.set([...sphereDirection(random), SUN], i * 4);
      } else if (pick < share.ring) {
        targets.set([random() - 0.5, 0, 0, RING], i * 4);
      } else {
        let area = random() * totalArea,
          planet = 0;
        while (planet < planetCount - 1 && area > areas[planet]) area -= areas[planet++];
        const kind = planetCount * 10 + planet;
        if (pick < share.stars) {
          targets.set([random() - 0.5, random() - 0.5, random() - 0.5, STARS + kind], i * 4);
        } else {
          targets.set([...sphereDirection(random), kind], i * 4);
        }
      }
    }
    return targets;
  },
  glsl: /* glsl */ `
vec3 planetsCentre(float index, float n, float t) {
  float angle = index/max(1.,n)*6.28318+t*${SPEED};
  return vec3(cos(angle)*${ORBIT.x},sin(angle)*${ORBIT.y},sin(angle)*${ORBIT.z});
}
Sample planetsScene(vec4 d, vec3 seed) {
  // A still scene shows the settled state; a moving one lets the system grow in when it arrives.
  float t = uMotion*uTime;
  float grow = mix(1.,smoothstep(0.,1.8,uSceneTime),uMotion);
  vec3 cool = vec3(0.78,0.86,1.);
  if (d.w < ${RING}.+0.5 && d.w > ${RING}.-0.5) {
    float angle = (d.x+0.5)*6.28318;
    vec3 p = vec3(cos(angle)*${ORBIT.x},sin(angle)*${ORBIT.y},sin(angle)*${ORBIT.z});
    return Sample(p*grow,cool,0.03*grow,1.);
  }
  if (d.w < ${SUN}.+0.5 && d.w > ${SUN}.-0.5) {
    float pulse = 0.85+0.15*sin(uTime*uMotion*0.8+seed.x*6.);
    return Sample(d.xyz*0.044*grow,mix(uAccent,vec3(1.2),0.5),0.09*pulse*grow,1.2);
  }
  if (d.w < 0.) return Sample(d.xyz,cool,0.014,1.+0.5*seed.x);
  bool star = d.w >= ${STARS}.;
  float code = star ? d.w-${STARS}. : d.w;
  float n = floor(code/10.+0.01);
  float index = code-n*10.;
  vec3 centre = planetsCentre(index,n,t)*grow;
  float radius = (${RADIUS.min}+${RADIUS.max - RADIUS.min}*fract(index*0.618+0.2))*grow;
  // The planet nearest the viewer glows a little brighter.
  float front = smoothstep(0.55,1.,centre.z/${ORBIT.z}/max(grow,0.001));
  if (star) {
    // Stars appear gradually as the visitor scrolls through the chapter.
    float shown = smoothstep(0.,0.15,mix(1.,0.35+0.65*uThrough,uMotion)-seed.x);
    float reach = ${STAR_ORBIT.min}+${STAR_ORBIT.span}*(d.x+0.5);
    float tilt = d.z*${STAR_ORBIT.tilt};
    float a = (d.y+0.5)*6.28318+t*0.8/reach;
    vec3 offset = reach*radius*vec3(cos(a),sin(a)*cos(tilt),sin(a)*sin(tilt));
    vec3 color = mix(vec3(1.1),uSecondary,0.35);
    return Sample(centre+offset,color,0.16*shown*(0.8+0.5*front),0.9);
  }
  float spin = t*0.2+index;
  vec3 dir = d.xyz*2.;
  dir.xz = mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*dir.xz;
  float light = 0.4+0.6*max(0.,dot(normalize(d.xyz+vec3(0.0001)),normalize(vec3(-0.5,0.6,0.6))));
  vec3 base = mix(mix(uSecondary,vec3(1.1),0.4),mix(uAccent,vec3(1.2),0.35),front);
  float mark = 0.5+0.5*sin(dir.x*7.+dir.y*5.+index*3.);
  vec3 color = base*light*(0.85+0.3*mark);
  return Sample(centre+dir*radius,color,(0.11+0.07*front)*grow,1.2+0.5*seed.x);
}
`,
};
