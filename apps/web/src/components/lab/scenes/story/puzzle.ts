import type { StoryScenePlugin } from './plugin';

const SIDE = 4;
const PITCH = 0.26;
const TILE = 0.22;

/** A 4 x 4 grid of tiles that slide from a shuffle into place, then ripple gently. */
export const puzzle: StoryScenePlugin = {
  scene: 'puzzle',
  build(count, random) {
    const targets = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const tile = Math.floor(random() * SIDE * SIDE);
      const cx = ((tile % SIDE) - 1.5) * PITCH,
        cy = (1.5 - Math.floor(tile / SIDE)) * PITCH;
      const outline = random() < 0.72;
      let x = (random() - 0.5) * TILE,
        y = (random() - 0.5) * TILE;
      if (outline) {
        const edge = Math.floor(random() * 4),
          side = edge % 2 ? 0.5 : -0.5;
        if (edge < 2) x = side * TILE;
        else y = side * TILE;
      }
      targets.set([cx + x, cy + y, (random() - 0.5) * 0.02, tile + (outline ? 0 : 0.5)], i * 4);
    }
    return targets;
  },
  glsl: /* glsl */ `
vec2 puzzleCell(float tile) {
  return (vec2(mod(tile,4.),-floor(tile/4.))+vec2(-1.5,1.5))*${PITCH};
}
Sample puzzleScene(vec4 d, vec3 seed) {
  float tile = floor(d.w);
  float shuffled = mod(tile*7.+3.,16.);
  float solved = smoothstep(0.,1.,clamp((uSceneTime-0.2-tile*0.06)/0.9,0.,1.));
  vec3 p = d.xyz;
  p.xy += (puzzleCell(shuffled)-puzzleCell(tile))*(1.-solved);
  vec2 cell = vec2(mod(tile,4.),floor(tile/4.));
  float ripple = sin(uTime*1.1-(cell.x+cell.y)*0.7);
  p.z += 0.03*ripple*uMotion;
  float lit = 0.5+0.5*ripple;
  vec3 color = mix(uAccent,vec3(0.92,0.97,1.12),0.35+0.4*lit);
  float alpha = fract(d.w) > 0.25 ? 0.025 : 0.1+0.05*lit;
  return Sample(p,color,alpha,1.1+0.6*seed.x);
}
`,
};
