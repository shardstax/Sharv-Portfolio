import type { StoryScenePlugin } from './plugin';

const SIDE = 3;
const ROOMS = SIDE * SIDE;
const PITCH_X = 0.32;
const PITCH_Y = 0.3;
/** Half the side of a square room. */
export const ROOM_HALF = 0.105;
export const DOOR_WIDTH = 0.07;
/** How far below a room's lower wall the middle of its corridor runs. */
const CORRIDOR = 0.045;
const CYCLE = 11;

/** Particle roles, kept in the low bits of w; the room number sits above them. */
export const WALL = 0;
export const BARRIER = 1;
export const ALLOWED = 2;
export const BLOCKED = 3;
export const FLOOR = 4;
export const KINDS = 8;
/** Corridor edge lines belong to no room: they count rooms upward from here, one per row. */
const GUIDE_BASE = ROOMS;

export const roomCenter = (room: number) => ({
  x: ((room % SIDE) - 1) * PITCH_X,
  y: (1 - Math.floor(room / SIDE)) * PITCH_Y,
});

const pack = (room: number, kind: number) => room * KINDS + kind;

/**
 * A 3 x 3 floor plan with a corridor under each row. Visitors stream along the corridors toward a
 * room: the tinted ones are let in through the door, the others stop at its barrier, which now and
 * then flickers. Scrolling brings more traffic.
 */
export const doors: StoryScenePlugin = {
  scene: 'doors',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const room = Math.floor(random() * ROOMS);
      const { x: cx, y: cy } = roomCenter(room);
      const z = (random() - 0.5) * 0.01;
      const role = random();
      let x: number, y: number, w: number;
      if (role < 0.05) {
        const row = Math.floor(random() * SIDE);
        x = random() - 0.5;
        y = roomCenter(row * SIDE).y - ROOM_HALF - 2 * CORRIDOR;
        w = pack(GUIDE_BASE + row, WALL);
      } else if (role < 0.31) {
        const wall = Math.floor(random() * 4);
        const side = wall % 2 ? ROOM_HALF : -ROOM_HALF;
        let along = (random() - 0.5) * 2 * ROOM_HALF;
        // The lower wall leaves a gap for the door.
        if (wall === 0)
          along = (random() < 0.5 ? -1 : 1) * (DOOR_WIDTH / 2 + random() * (ROOM_HALF - DOOR_WIDTH / 2));
        [x, y] = wall < 2 ? [cx + along, cy + side] : [cx + side, cy + along];
        w = pack(room, WALL);
      } else if (role < 0.36) {
        x = cx + (random() - 0.5) * DOOR_WIDTH;
        y = cy - ROOM_HALF;
        w = pack(room, BARRIER);
      } else if (role < 0.46) {
        x = cx + (random() - 0.5) * 1.7 * ROOM_HALF;
        y = cy + (random() - 0.5) * 1.7 * ROOM_HALF;
        w = pack(room, FLOOR);
      } else if (random() < 0.45) {
        // Let in: settles somewhere inside the room.
        x = cx + (random() - 0.5) * 1.6 * ROOM_HALF;
        y = cy + (random() - 0.5) * 1.6 * ROOM_HALF;
        w = pack(room, ALLOWED);
      } else {
        // Held back: queues just outside the barrier.
        x = cx + (random() - 0.5) * DOOR_WIDTH;
        y = cy - ROOM_HALF - 0.008 - random() * 0.03;
        w = pack(room, BLOCKED);
      }
      targets.set([x, y, z, w], i * 4);
    }
    return targets;
  },
  glsl: /* glsl */ `
Sample doorsScene(vec4 d, vec3 seed) {
  float kind = mod(d.w,${KINDS}.);
  float room = floor(d.w/${KINDS}.);
  vec3 cool = vec3(0.82,0.92,1.08);
  float drawn = uMotion > 0.5 ? smoothstep(0.,1.4,uSceneTime-0.15*mod(room,${ROOMS}.)) : 1.;
  if (room >= ${GUIDE_BASE}.) {
    float dash = step(0.5,fract(d.x*36.));
    float edge = 1.-smoothstep(0.42,0.5,abs(d.x));
    return Sample(d.xyz,cool*0.8,0.035*dash*edge*drawn,0.9+0.3*seed.x);
  }
  vec2 center = vec2((mod(room,${SIDE}.)-1.)*${PITCH_X},(1.-floor(room/${SIDE}.))*${PITCH_Y});
  vec2 toPointer = uPointerScene-center;
  float near = exp(-dot(toPointer,toPointer)*40.);
  if (kind < 0.5) {
    return Sample(d.xyz,mix(cool,uAccent,0.5*near),(0.075+0.1*near)*drawn,1.05+0.4*seed.x);
  }
  float flicker = step(0.85,hash(room*7.3+floor(uTime*2.5)))*uMotion;
  if (kind < 1.5) {
    return Sample(d.xyz,mix(cool,uAccent*1.3,flicker),(0.05+0.28*flicker)*drawn,1.1+0.3*seed.x);
  }
  if (kind > 3.5) {
    return Sample(d.xyz,cool,0.022*drawn,0.9+0.3*seed.x);
  }
  // Walkers run their own loops, set off by a random delay so each corridor holds a stream.
  bool allowed = kind < 2.5;
  float raw = (uSceneTime-1.)/${CYCLE}.-seed.x;
  float u = uMotion > 0.5 ? fract(raw) : 0.8;
  float live = uMotion > 0.5 ? step(0.,raw) : 1.;
  float share = uMotion > 0.5 ? 0.3+0.7*smoothstep(0.,0.7,uThrough) : 1.;
  live *= 1.-smoothstep(share-0.05,share,seed.z);
  float laneY = center.y-${ROOM_HALF}-${CORRIDOR}+(seed.y-0.5)*0.014;
  float walk = 1.-pow(1.-clamp(u/0.5,0.,1.),2.2);
  float turn = smoothstep(0.5,0.64,u);
  float sideways = allowed ? smoothstep(0.6,0.78,u) : turn;
  vec3 p = d.xyz;
  p.x = mix(mix(-0.5,center.x,walk),d.x,sideways);
  p.y = mix(laneY,d.y,turn);
  p.xy += vec2(sin(uTime*0.7+seed.y*20.),cos(uTime*0.6+seed.x*20.))*0.004*uMotion*smoothstep(0.7,0.8,u);
  float fade = smoothstep(0.,0.06,u)*(1.-smoothstep(0.88,1.,u));
  vec3 light = allowed ? mix(uSecondary,vec3(1.2),0.35) : mix(cool,uAccent,flicker*smoothstep(0.55,0.7,u));
  return Sample(p,light,0.17*fade*live*drawn,1.15+0.5*seed.x);
}
`,
};
