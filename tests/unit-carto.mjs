import assert from 'node:assert/strict';
import { artistSize, completedRows, rowProfile, titleSize } from '../apps/web/brand/carto.js';

assert.deepEqual([0, 1, 2, 3, 4].map((c) => rowProfile(c, 5)), [0.62, 0.88, 1, 0.78, 0.56]);
assert.deepEqual([0, 1, 2].map((c) => rowProfile(c, 3)), [0.62, 1, 0.56]);
assert.equal(rowProfile(0, 1), 1);
assert.deepEqual(completedRows(new Set([0, 1, 3, 4, 5]), 6, 3), [1]);
assert.deepEqual(completedRows(new Set(), 6, 3), []);
for (const text of ['Boig per tu', 'Supercalifragilistic', '']) {
  const longest = Math.max(...text.split(' ').map((word) => word.length));
  assert.ok(longest * 0.5 * titleSize(text) <= 100, 'the longest word fits the cell');
  assert.ok(longest * 0.6 * artistSize(text) <= 100, 'the longest word fits the cell');
}

console.log('unit-carto passed');
