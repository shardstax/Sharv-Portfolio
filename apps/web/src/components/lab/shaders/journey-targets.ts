export const orbitalTargets = /* glsl */ `
Sample satelliteTarget(vec3 seed) {
  float kind = satellite.w, angle = uAngle;
  vec3 p, color;
  float alpha, size;
  if (kind < 0.5) {
    vec3 forward = orbitUnit(angle+1.5707963);
    vec3 normal = normalize(cross(minorAxis,majorAxis));
    vec3 wing = normalize(mix(normal,orbitUnit(angle),0.27+0.10*sin(angle)));
    p = orbitPoint(angle) + (forward*satellite.x + wing*satellite.y + cross(forward,wing)*satellite.z)*uPlanet.z*0.22;
    color = mix(vec3(1.12,1.23,1.36),uSecondary,0.4*step(0.35,abs(satellite.y)));
    alpha = 0.64;
    size = 1.5;
  } else {
    bool trail = kind < 1.5;
    float lag = satellite.x;
    float drift = trail ? 0.025*sin(uTime*0.6+seed.z*6.28)*sin(lag) : uTime*0.024;
    p = orbitPoint(angle-lag+drift);
    float spread = trail ? 0.015 + 0.08*lag : 0.015;
    p += (orbitUnit(angle-lag)*satellite.y + cross(majorAxis,minorAxis)*satellite.z)*spread*uPlanet.z;
    color = mix(uSecondary,vec3(1.2),trail ? exp(-lag*1.8) : 0.35);
    alpha = trail ? 0.26*exp(-lag*1.85) : 0.018;
    size = trail ? 2.+seed.x*0.8 : 1.1;
  }
  return Sample(p,color,alpha,size);
}
Sample beltTarget(vec3 seed) {
  float a = belt.x+uBeltYaw;
  vec2 plane = vec2(cos(a)*belt.y,0.26*sin(a)*belt.y + belt.z);
  vec2 screen = mat2(0.977,0.213,-0.213,0.977)*plane;
  float behind = step(sin(a),0.)*(1.-smoothstep(0.96,1.02,length(screen)));
  float core = 1.-smoothstep(0.,0.17,abs(belt.y-1.425));
  return Sample(vec3(uBelt.xy+screen*uBelt.z,0.),
    mix(uAccent,vec3(0.82,0.91,1.),0.35+0.5*core),
    (0.09+0.22*core)*(1.-0.89*behind),1.12+0.66*seed.x);
}
Sample workTarget(vec3 seed) {
  float a = ring.x + uWorkSpin + uTime*0.11;
  vec2 orbit = vec2(0.46*cos(a)*(1.+ring.y),-0.2-0.09*sin(a)*(1.+ring.y)+ring.z);
  float front = smoothstep(0.72,1.,sin(a+0.09*sin(uTime*0.45)));
  float core = 1.-smoothstep(0.002,0.022,abs(ring.y));
  return Sample(vec3(orbit*uViewport,0.),mix(uAccent,vec3(0.91,1.06,1.2),0.28+0.69*front),
    (0.065+0.22*core)*(0.48+0.52*front)*uWorkVisible,1.2+seed.z*0.8+front*0.35);
}
Sample waveTarget(vec3 seed) {
  float x = wave.x, strand = wave.y*1.0472;
  float envelope = 1.-smoothstep(0.20,1.,abs(x));
  float phase = x*8.6-uTime*1.15;
  float signal = 0.68*sin(phase+strand)+0.32*sin(phase*1.81+strand*0.63);
  float amplitude = 0.05*(1.+uSurge*1.45)*(0.45+0.55*envelope);
  vec2 p = vec2(x*0.51,-0.36+amplitude*(signal+wave.z));
  return Sample(vec3(p*uViewport,0.),mix(uSecondary,vec3(1.13),0.34+0.5*uSurge),
    (0.035+0.32*envelope)*(0.8+0.2*sin(phase+strand)),1.22+seed.x*0.72);
}
`;
