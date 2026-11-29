import assert from 'node:assert/strict';
import test from 'node:test';
import { quality } from '../src/components/lab/quality.ts';
import { journeyShapes } from '../src/components/lab/scenes/journey-shapes.ts';
import {
  orbitPosition,
  orbitRadius,
  planetLayout,
  satelliteAngle,
  stationAngle,
} from '../src/components/lab/scenes/planet-orbit.ts';
import { planetSamples } from '../src/components/lab/scenes/planet-samples.ts';
import { PortraitStatic } from '../src/components/lab/scenes/portrait-static.ts';

test('each tier has bounded, finite targets for every particle and the satellite has three populations', () => {
  for (const { portrait: count } of Object.values(quality)) {
    const shapes = journeyShapes(count);
    assert.equal(journeyShapes(count), shapes);
    const { satellite, belt, ring, wave } = shapes;
    assert.equal(satellite.length, count * 4);
    for (const target of [belt, ring, wave]) assert.equal(target.length, count * 3);
    for (const target of Object.values(shapes)) assert.ok(target.every(Number.isFinite));
    const populations = [0, 0, 0],
      strands = new Set();
    for (let i = 0; i < count; i++) {
      const j = i * 3,
        k = i * 4,
        kind = satellite[k + 3];
      populations[kind]++;
      assert.ok(
        Math.abs(satellite[k]) <= (kind === 0 ? 0.65 : kind === 1 ? (140 * Math.PI) / 180 : 2 * Math.PI),
      );
      assert.ok(Math.abs(satellite[k + 1]) <= 1.2 && Math.abs(satellite[k + 2]) <= 0.51);
      assert.ok(belt[j] >= 0 && belt[j] <= 2 * Math.PI && belt[j + 1] >= 1.25 && belt[j + 1] <= 1.6);
      assert.ok(Math.abs(belt[j + 2]) < 0.012);
      assert.ok(
        ring[j] >= 0 &&
          ring[j] <= 2 * Math.PI &&
          Math.abs(ring[j + 1]) < 0.04 &&
          Math.abs(ring[j + 2]) < 0.018,
      );
      strands.add(wave[j + 1]);
      assert.ok(Math.abs(wave[j]) <= 1 && Math.abs(wave[j + 2]) < 0.086);
    }
    assert.deepEqual(populations, [count * 0.1, count * 0.35, count * 0.55].map(Math.round));
    assert.deepEqual([...strands], [0, 1, 2, 3, 4, 5]);
  }
});

test('the planet has a unit lattice, varied terrain and a circular orbit through every station', () => {
  const { positions, land } = planetSamples(quality.medium.planet);
  assert.equal(positions.length, quality.medium.planet * 3);
  assert.equal(land.length, quality.medium.planet);
  assert.ok(land.every((value) => value >= 0 && value <= 1));
  assert.ok(land.some((value) => value > 0.56) && land.some((value) => value < 0.48));
  for (let i = 0; i < land.length; i++)
    assert.ok(Math.abs(Math.hypot(...positions.subarray(i * 3, i * 3 + 3)) - 1) < 1e-6);
  for (const roles of [0, 1, 2, 9]) {
    assert.equal(satelliteAngle(0, roles), stationAngle(0, roles));
    for (let i = 0; i < roles; i++) {
      const a = satelliteAngle(i / Math.max(roles - 1, 1), roles);
      assert.equal(a, stationAngle(i, roles));
      assert.ok(Math.abs(Math.hypot(...orbitPosition(a)) - orbitRadius) < 1e-9);
    }
  }
  // On wide screens the whole orbit stays on screen and clear of the role cards on the right.
  for (const [width, height] of [
    [16, 9],
    [16, 10],
    [21, 9],
  ]) {
    const planet = planetLayout(width, height, false);
    const reach = planet.radius * orbitRadius;
    assert.ok(planet.x - reach > -0.47 * width, `${width}x${height} stays inside the left edge`);
    assert.ok(planet.x + reach < 0, `${width}x${height} stays in the left half`);
  }
  assert.equal(planetLayout(40, 80, true).x, 0);
});

test('portrait electricity rests, pulses briefly, and restarts its wait when hidden', () => {
  const timer = new PortraitStatic(),
    midpoint = () => 0.5;
  assert.equal(timer.advance(5.99, true, midpoint), 0);
  assert.ok(timer.advance(0.18, true, midpoint) > 0.5);
  assert.equal(timer.advance(0.22, true, midpoint), 0);
  assert.equal(timer.advance(4, true, midpoint), 0);
  assert.equal(timer.advance(0, false, midpoint), 0);
  assert.equal(timer.advance(4, true, midpoint), 0);
});
