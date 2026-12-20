import test from 'node:test';
import assert from 'node:assert/strict';
import { generateDungeonFloor, isDungeonConnected } from './dungeonGen';

test('generateDungeonFloor produces connected walkable floors across seeds and depths 1-4', () => {
  const seeds = [1, 42, 101, 777, 12345];
  for (const seed of seeds) {
    for (let floor = 1; floor <= 4; floor++) {
      const layout = generateDungeonFloor(seed, floor);
      assert.equal(layout.floor, floor);
      assert.ok(layout.rooms.length >= 5, `expected >= 5 rooms for seed=${seed} floor=${floor}`);
      assert.ok(layout.wallRects.length > 0);
      assert.equal(
        isDungeonConnected(layout),
        true,
        `spawn must reach stairs for seed=${seed} floor=${floor}`,
      );
      assert.ok(layout.chests.length >= 1, `expected at least one chest on floor=${floor}`);
      assert.ok(layout.enemies.length >= 3, `expected at least 3 enemies on floor=${floor}`);
    }
  }
});

test('even dungeon floors spawn a once-per-challenge healing shrine and odd floors do not', () => {
  assert.equal(generateDungeonFloor(2025, 1).shrine, null);
  assert.ok(generateDungeonFloor(2025, 2).shrine !== null);
  assert.equal(generateDungeonFloor(2025, 3).shrine, null);
  assert.ok(generateDungeonFloor(2025, 4).shrine !== null);
});

test('enemy count scales upward with dungeon depth', () => {
  const b1 = generateDungeonFloor(314, 1);
  const b4 = generateDungeonFloor(314, 4);
  assert.ok(b4.enemies.length > b1.enemies.length);
});

test('different seeds produce distinct floor layouts', () => {
  const a = generateDungeonFloor(100, 1);
  const b = generateDungeonFloor(9999, 1);
  const sameSpawn = a.spawn.x === b.spawn.x && a.spawn.z === b.spawn.z;
  const sameStairs = a.stairs.x === b.stairs.x && a.stairs.z === b.stairs.z;
  assert.equal(sameSpawn && sameStairs, false);
});
