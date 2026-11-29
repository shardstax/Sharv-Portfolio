import assert from 'node:assert/strict';
import test from 'node:test';
import {
  puzzle,
  puzzleMoves,
  SCRAMBLE_MOVES,
  shuffledBoard,
  unpackPuzzle,
} from '../src/components/lab/scenes/story/puzzle.ts';
import { seededRandom } from '../src/components/lab/scenes/story/scene-targets.ts';

const context = { projects: [], skills: [], tags: [] };

test('the puzzle shuffles with legal slides and solves them back', () => {
  const moves = puzzleMoves();
  assert.equal(moves.length, SCRAMBLE_MOVES * 2);
  const cells = Array.from({ length: 16 }, (_, cell) => cell);
  for (const { tile, from, to } of moves) {
    assert.equal(cells[from], tile);
    assert.equal(cells[to], 15);
    assert.equal(
      Math.abs(from - to) === 1 ? Math.floor(from / 4) === Math.floor(to / 4) : Math.abs(from - to) === 4,
      true,
    );
    cells[to] = tile;
    cells[from] = 15;
  }
  assert.deepEqual(
    cells,
    Array.from({ length: 16 }, (_, cell) => cell),
  );
});

test('every tile carries outline, fill and number particles', () => {
  const targets = puzzle.build(8000, seededRandom(5), context);
  const parts = new Map();
  for (let i = 0; i < targets.length; i += 4) {
    const { part, tile } = unpackPuzzle(targets[i + 3]);
    if (part < 4) {
      const key = `${part}:${tile}`;
      parts.set(key, (parts.get(key) ?? 0) + 1);
    }
  }
  for (let tile = 0; tile < 15; tile++)
    for (const part of [0, 1, 2]) assert.ok(parts.get(`${part}:${tile}`) > 20, `tile ${tile} part ${part}`);
});

test('the shuffled board is a real arrangement and every displaced tile has its own turn', () => {
  const { cellOf, turnOf, turns } = shuffledBoard();
  assert.deepEqual(
    [...cellOf].sort((a, b) => a - b),
    Array.from({ length: 16 }, (_, cell) => cell),
  );
  const displaced = cellOf.map((cell, tile) => cell !== tile);
  assert.ok(displaced.filter(Boolean).length >= 4, 'the shuffle moves several tiles');
  const used = turnOf.filter((_, tile) => displaced[tile] && tile < 15);
  assert.equal(new Set(used).size, used.length);
  assert.ok(Math.max(...used) < turns);
});
