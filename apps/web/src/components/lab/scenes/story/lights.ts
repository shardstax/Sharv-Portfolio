import type { StoryScenePlugin } from './plugin';

const COLUMNS = 24;
const ROWS = 13;
/** Half the field's width and height; the shader works in the same ellipse. */
const HALF = { x: 0.5, y: 0.3 };
const RAYS = 11;
/** Loose dust keeps -1 in w; a ray's particles keep -10 minus its number; lights keep their own number. */
const DUST = -1;
const RAY = -10;

/** A wide, gently curved field of lights that rays of light wake from the centre outward. */
export const lights: StoryScenePlugin = {
  scene: 'lights',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const pick = random();
      if (pick < 0.1) {
        const z = (random() - 0.5) * 0.3;
        targets.set([random() - 0.5, (random() - 0.5) * 0.8, z, DUST], i * 4);
        continue;
      }
      if (pick < 0.22) {
        targets.set([random() - 0.5, 0, 0, RAY - Math.floor(random() * RAYS)], i * 4);
        continue;
      }
      const light = Math.floor(random() * COLUMNS * ROWS);
      const column = light % COLUMNS,
        row = Math.floor(light / COLUMNS);
      // Lights sit on a jittered grid, so the field reads as scattered, not ruled.
      const jitter = ((light * 2654435761) >>> 0) / 4294967296;
      const x = ((column + 0.5 + (jitter - 0.5) * 0.6) / COLUMNS - 0.5) * 2 * HALF.x;
      const y = ((row + 0.5 + (((jitter * 7) % 1) - 0.5) * 0.6) / ROWS - 0.5) * 2 * HALF.y;
      const angle = random() * Math.PI * 2,
        radius = 0.005 * Math.sqrt(random());
      targets.set(
        [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, (random() - 0.5) * 0.04, light],
        i * 4,
      );
    }
    return targets;
  },
  glsl: /* glsl */ `
float lightsCurve(float x) { return 0.1-0.35*x*x; }
Sample lightsScene(vec4 d, vec3 seed) {
  // Progress runs from the arrival and the scroll together; a still scene shows the finished field.
  float progress = mix(1.4,min(1.4,uSceneTime*0.07+uThrough*1.05),uMotion);
  vec3 warm = mix(uSecondary,uAccent,0.5);
  if (d.w > ${DUST}.-0.5 && d.w < ${DUST}.+0.5) return Sample(d.xyz,vec3(0.75,0.82,1.),0.012,1.+0.5*seed.x);
  if (d.w <= ${RAY}.+0.5) {
    float ray = ${RAY}.-d.w;
    float a = (ray+0.37)/${RAYS}.*6.28318;
    float reach = (d.x+0.5)*1.1;
    vec2 p = vec2(cos(a),sin(a))*reach*vec2(${HALF.x},${HALF.y});
    float head = smoothstep(0.,0.12,progress*1.1-reach);
    float tip = exp(-pow((progress*1.1-reach)*9.,2.));
    float settle = 1.-0.65*smoothstep(0.9,1.4,progress);
    return Sample(vec3(p,lightsCurve(p.x)),mix(warm,vec3(1.2),0.3+0.5*tip),(0.03+0.1*tip)*head*settle,0.9);
  }
  vec2 e = d.xy/vec2(${HALF.x},${HALF.y});
  float r = length(e);
  float sector = atan(e.y,e.x)/6.28318*${RAYS}.-0.37;
  float off = abs(fract(sector+0.5)-0.5);
  float onRay = 1.-smoothstep(0.04,0.2+0.1*r,off);
  float lit = max(onRay*smoothstep(0.,0.12,progress*1.1-r),0.7*smoothstep(0.,0.3,progress*1.25-0.35-r));
  float twinkle = mix(0.8,0.5+0.5*sin(uTime*(0.7+1.3*hash(d.w))+6.28*hash(d.w*3.1)),uMotion);
  vec2 toPointer = d.xy-uPointerScene;
  float near = exp(-dot(toPointer,toPointer)*40.)*uMotion;
  float glow = clamp(lit+0.3*near,0.,1.3);
  vec3 color = mix(vec3(0.7,0.78,1.),mix(warm,vec3(1.2,1.1,0.95),0.35+0.4*twinkle),glow);
  vec3 p = vec3(d.xy,d.z+lightsCurve(d.x));
  return Sample(p,color,(0.025+0.14*glow)*(0.6+0.4*twinkle),1.+0.5*seed.x+0.4*glow);
}
`,
};
