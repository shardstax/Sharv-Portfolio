import type { StoryScenePlugin } from './plugin';

const SIDE = 3;
const PITCH = 0.33;
const ROOM = 0.29;
const DOOR = 0.08;

/**
 * A 3 x 3 floor plan of rooms, each with a door in its lower wall. Walls keep 4 x room in w, door
 * leaves 4 x room + 1; one room at a time lets someone in.
 */
export const doors: StoryScenePlugin = {
  scene: 'doors',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const room = Math.floor(random() * SIDE * SIDE);
      const cx = ((room % SIDE) - 1) * PITCH,
        cy = (1 - Math.floor(room / SIDE)) * PITCH;
      const z = (random() - 0.5) * 0.01;
      if (random() < 0.12) {
        // The closed leaf fills the gap; the shader swings it open around its left end.
        targets.set([cx - DOOR / 2 + random() * DOOR, cy - ROOM / 2, z, room * 4 + 1], i * 4);
        continue;
      }
      const wall = Math.floor(random() * 4),
        side = wall % 2 ? 0.5 : -0.5;
      let along = (random() - 0.5) * ROOM;
      if (wall === 0)
        // The lower wall leaves a gap for the door.
        along = (random() < 0.5 ? -1 : 1) * (DOOR / 2 + random() * (ROOM / 2 - DOOR / 2));
      const [x, y] = wall < 2 ? [along, side * ROOM] : [side * ROOM, along];
      targets.set([cx + x, cy + y, z, room * 4], i * 4);
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample doorsScene(vec4 d, vec3 seed) {
  float room = floor(d.w/4.);
  float turn = uTime*0.45;
  float open = (1.-step(0.5,abs(mod(floor(turn),9.)-room)))*sin(3.14159*fract(turn))*uMotion;
  vec3 p = d.xyz;
  vec3 color = mix(uAccent,vec3(0.9,0.96,1.1),0.4+0.4*open);
  if (fract(d.w/4.) > 0.1) {
    vec2 hinge = vec2((mod(room,3.)-1.)*${PITCH}-${DOOR / 2},p.y);
    float reach = p.x-hinge.x, angle = 1.25*open;
    p.xy = hinge+reach*vec2(cos(angle),-sin(angle));
    return Sample(p,mix(uSecondary,vec3(1.2),0.5),0.1+0.05*open,1.2+0.5*seed.x);
  }
  return Sample(p,color,0.07+0.05*open,1.05+0.5*seed.x);
}
`,
};
