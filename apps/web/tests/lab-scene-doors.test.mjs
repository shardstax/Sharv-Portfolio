import assert from 'node:assert/strict';
import test from 'node:test';
import { seededRandom } from '../src/components/lab/scenes/story/scene-targets.ts';
import {
  ALLOWED,
  BLOCKED,
  DOOR_WIDTH,
  KINDS,
  ROOM_HALF,
  WALL,
  doors,
  roomCenter,
} from '../src/components/lab/scenes/story/doors.ts';

const context = { projects: [], skills: [], tags: [] };
const targets = doors.build(8000, seededRandom(5), context);
const particles = Array.from({ length: 8000 }, (_, i) => {
  const [x, y, z, w] = targets.subarray(i * 4, i * 4 + 4);
  return { x, y, z, room: Math.floor(w / KINDS), kind: w % KINDS };
});

test('every door particle sits inside the unit box', () => {
  for (const { x, y, z } of particles) assert.ok(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) <= 0.5);
});

test('walls leave the door gap open', () => {
  for (const { x, y, room, kind } of particles.filter((p) => p.kind === WALL && p.room < 9)) {
    const centre = roomCenter(room);
    const onLowerWall = Math.abs(y - (centre.y - ROOM_HALF)) < 1e-6;
    assert.ok(!onLowerWall || Math.abs(x - centre.x) >= DOOR_WIDTH / 2 - 1e-6, `${room} ${kind}`);
  }
});

test('let-in visitors rest inside their room and held-back ones outside its door', () => {
  const allowed = particles.filter((p) => p.kind === ALLOWED);
  const blocked = particles.filter((p) => p.kind === BLOCKED);
  assert.ok(allowed.length > 500 && blocked.length > 500);
  for (const { x, y, room } of allowed) {
    const centre = roomCenter(room);
    assert.ok(Math.abs(x - centre.x) < ROOM_HALF && Math.abs(y - centre.y) < ROOM_HALF);
  }
  for (const { y, room } of blocked) assert.ok(y < roomCenter(room).y - ROOM_HALF);
});
