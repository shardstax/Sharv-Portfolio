export const identityTargets = /* glsl */ `
Sample nameTarget(vec3 seed) {
  vec3 name = position * uNameLayout.z;
  name.xy += uNameLayout.xy;
  vec2 away = name.xy - uPointer;
  float dist = length(away);
  name.xy += away/max(dist,0.001) * exp(-dist*dist*7.) * 0.35*uPush;
  name += flow(name*2. + vec3(uTime*0.21,seed.y,uTime*0.13)) * 0.009*uMotion;
  float nameAlpha = smoothstep(0., 0.6, uIntroSeconds);
  float arrival = 0., sweep = 0., rim = 0.;
  if (uMotion > 0. && uIntroSeconds < 4.2) {
    float across = clamp(position.x + 0.5, 0., 1.);
    float age = uIntroSeconds - (0.3 + 1.2*across + 0.12*seed.z);
    float t = clamp(age / 1.78, 0., 1.);
    float remaining = pow(1. - t*smoothstep(0., 0.2, t), 5.);
    float angle = seed.x*6.28318 + 0.14*uIntroSeconds + 2.6*(1.-remaining);
    vec2 orbit = vec2(cos(angle), 0.66*sin(angle)) * (3. + 11.*seed.y);
    name += vec3(orbit, -8. - 14.*seed.z) * remaining;

    float dust = 0.014 + 0.09*pow(seed.y, 6.);
    nameAlpha = mix(dust, 1., smoothstep(0.25, 0.96, t));
    arrival = smoothstep(1.1, 1.65, age) * (1.-smoothstep(1.65, 2.57, age));

    float sweepX = mix(-0.2, 1.2, clamp(uIntroSeconds - 2.9, 0., 1.));
    float offset = across - sweepX;
    sweep = 1. - smoothstep(0., 0.15, abs(offset));
    rim = 1. - smoothstep(0., 0.065, abs(offset - 0.075));
  }

  vec3 ice = mix(vec3(0.86,0.93,1.),uAccent,0.2*smoothstep(0.2,0.5,abs(position.x)));
  return Sample(name,ice*(1.35+0.28*arrival+0.6*sweep)+uAccent*0.34*rim,
    step(aIndex+0.5,uNameCount)*nameAlpha,(1.05+seed.x*0.82)*uNameDensity);
}
Sample faceTarget(vec3 seed) {
  vec3 ray = normalize(seed-0.5+vec3(0.0001));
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
  // Holding scatters the face further and further, spiralling out until it fills the screen;
  // letting go draws every particle home on its own slightly delayed, swirling path.
  if (uScatter > 0.) {
    float spread = smoothstep(0.,1.,clamp(uScatter*1.35-seed.x*0.35,0.,1.));
    vec2 offset = face.xy-uFaceLayout.xy;
    float turn = spread*(1.2+2.6*seed.y)*(seed.z > 0.5 ? 1. : -1.);
    vec2 swirl = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*offset;
    face.xy = uFaceLayout.xy + mix(offset,swirl,spread) + ray.xy*(0.25+seed.z)*uViewport*0.6*spread;
    face.z += ray.z*2.5*spread;
  }

  float defocus = min(1.,abs(face.z/max(uFaceLayout.z,0.001))*3.)*0.6;
  vec3 photo = mix(portraitColor,turnColor,uTurn);
  float light = dot(photo,vec3(0.21,0.72,0.07));
  vec3 color = (photo + uAccent*0.08*(1.-smoothstep(0.,0.4,light)))*1.45;
  if (uGlitch > 0.) {
    float row = floor((mix(portraitPosition.y,turnPosition.y,uTurn)+0.5)*32.);
    float band = hash(row+uGlitchSeed);
    float shear = smoothstep(0.82,0.94,band)*uGlitch;
    face.x += (hash(row*5.+uGlitchSeed)-0.5)*0.13*uFaceLayout.z*shear;
    face.xy += (seed.xy-0.5)*uFaceLayout.z*0.009*uGlitch;
    vec3 spark = mix(vec3(0.43,0.91,1.),vec3(1.4),seed.x);
    color += spark * shear * 0.55;
    if (seed.z < 0.016) {
      float arcs = 2.+floor(3.*hash(uGlitchSeed));
      float arc = floor(seed.y*arcs)+uGlitchSeed;
      float t = seed.x, cell = t*18., j = floor(cell);
      float jag = mix(hash(j+arc*11.),hash(j+1.+arc*11.),fract(cell))-0.5;
      vec2 path = vec2((t-0.5)*(0.42+0.26*hash(arc)),
        (hash(arc*3.)-0.5)*0.65 + (t-0.5)*(hash(arc*4.)-0.5)*0.46 + jag*0.047);
      face = mix(face,vec3(uFaceLayout.xy+path*uFaceLayout.z,0.09*uFaceLayout.z),smoothstep(0.,0.22,uGlitch));
      color += spark*1.8*uGlitch;
    }
  }
  return Sample(face,color,edge*(1.-defocus*0.48)*uFaceOpacity,
    (1.05+seed.x*0.82+defocus*1.6)*uFaceDensity*(0.58+0.42*edge));
}
`;
