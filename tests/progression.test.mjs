import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeProgress, awardPiece, getMembership} from '../dist/progression.js';

const progressWith = total => ({earnedKeys: Array.from({length: total}, (_, index) => `round-1:q${index}`)});

test('membership starts at level 1 and every 16 pieces completes a puzzle', () => {
  for (const [totalPieces, level, completedPuzzles, pieces, title] of [
    [0, 1, 0, 0, '輕鐵新星'],
    [15, 1, 0, 15, '輕鐵新星'],
    [16, 2, 1, 0, '沿線探索員'],
    [20, 2, 1, 4, '沿線探索員'],
    [32, 3, 2, 0, '車型鑑賞家']
  ]) {
    assert.deepEqual(getMembership(progressWith(totalPieces)), {level, completedPuzzles, pieces, totalPieces, title});
  }
});

test('one new answer key awards exactly one piece and reports the level boundary', () => {
  const progress = progressWith(15);
  const result = awardPiece(progress, 'daily-2026-12-03:e01');
  assert.deepEqual(result, {
    awarded: true, levelUp: true, level: 2, completedPuzzles: 1,
    pieces: 0, totalPieces: 16, title: '沿線探索員'
  });
  assert.equal(progress.earnedKeys.length, 16);
  const next = awardPiece(progress, 'daily-2026-12-03:e02');
  assert.equal(next.awarded, true);
  assert.equal(next.levelUp, false);
  assert.equal(next.pieces, 1);
  assert.equal(next.totalPieces, 17);
});

test('replaying the same answer never awards another piece', () => {
  const progress = normalizeProgress();
  const key = '49a1a169-e949-4c42-b492-0053742a9c36:e01';
  assert.equal(awardPiece(progress, key).awarded, true);
  const duplicate = awardPiece(progress, key);
  assert.equal(duplicate.awarded, false);
  assert.equal(duplicate.levelUp, false);
  assert.equal(duplicate.totalPieces, 1);
  assert.deepEqual(progress.earnedKeys, [key]);
  assert.equal(awardPiece(progress, '1733155200000-0.123:e01').awarded, true);
});

test('JSON round trips retain rewards, rollover pieces and replay protection', () => {
  const original = progressWith(20);
  const restored = normalizeProgress(JSON.parse(JSON.stringify(original)));
  assert.deepEqual(getMembership(restored), getMembership(original));
  assert.equal(awardPiece(restored, 'round-1:q0').awarded, false);
  assert.equal(awardPiece(restored, 'round-2:q0').awarded, true);
  assert.equal(getMembership(restored).pieces, 5);
  assert.equal(original.earnedKeys.length, 20);
});

test('versioned round keys distinguish new quiz versions while preventing replay', () => {
  const progress = normalizeProgress();
  const key = 'v2-daily-2026-12-03:history-01';
  assert.equal(awardPiece(progress, key).awarded, true);
  assert.equal(awardPiece(progress, key).awarded, false);
  assert.equal(awardPiece(progress, 'v3-daily-2026-12-03:history-01').awarded, true);
  assert.equal(awardPiece(progress, 'v2-49a1a169-e949-4c42-b492-0053742a9c36:history-01').awarded, true);
  assert.equal(getMembership(progress).totalPieces, 3);
});

test('normalization derives membership only from unique valid ledger keys', () => {
  const original = {
    earnedKeys: ['round-1:e01', 'round-1:e01', 'round-1:e02'],
    totalPieces: 9999, pieces: 15, completedPuzzles: 500, level: 501, title: 'tampered'
  };
  const normalized = normalizeProgress(original);
  assert.deepEqual(normalized, {earnedKeys: ['round-1:e01', 'round-1:e02']});
  assert.notEqual(normalized.earnedKeys, original.earnedKeys);
  assert.deepEqual(getMembership(original), {
    level: 1, completedPuzzles: 0, pieces: 2, totalPieces: 2, title: '輕鐵新星'
  });
  assert.equal(original.earnedKeys.length, 3);
});

test('malformed persisted records and prototype names are sanitized', () => {
  for (const value of [null, undefined, false, 0, 'progress', [], {},
    {earnedKeys: 'round-1:e01'}, {earnedKeys: {}}, {totalPieces: 32},
    Object.create({earnedKeys: ['round-1:e01']})]) {
    assert.deepEqual(normalizeProgress(value), {earnedKeys: []});
    assert.equal(getMembership(value).level, 1);
  }
  const invalid = [null, 1, {}, [], '', ' ', 'round', 'round:', ':e01', 'round:e01:extra',
    ' round:e01', 'round:e01 ', 'round:\ne01', '__proto__', 'constructor', 'prototype',
    '__proto__:e01', 'round:__proto__', 'constructor:e01', 'round:constructor',
    'prototype:e01', 'round:prototype', 'toString:e01', 'round:toString', '<b>:e01'];
  const progress = JSON.parse('{"__proto__":{"polluted":true},"earnedKeys":[]}');
  progress.earnedKeys.push(...invalid, 'daily-2026-12-03:e01');
  assert.deepEqual(normalizeProgress(progress), {earnedKeys: ['daily-2026-12-03:e01']});
  for (const key of invalid) {
    assert.equal(awardPiece(progress, key).awarded, false);
    assert.equal(getMembership(progress).totalPieces, 1);
  }
  assert.equal({}.polluted, undefined);
  assert.throws(() => awardPiece(null, 'round:e01'), /Invalid progress record/);
});

test('normalization ignores inherited array entries, named properties and accessors', () => {
  const ledger = [, 'round:e02'];
  const prototype = Object.create(Array.prototype);
  prototype[0] = 'round:e01';
  Object.setPrototypeOf(ledger, prototype);
  ledger.extra = 'round:e03';
  Object.defineProperty(ledger, '2', {enumerable: true, get() { throw new Error('Must not call getter'); }});
  assert.deepEqual(normalizeProgress({earnedKeys: ledger}), {earnedKeys: ['round:e02']});
  const accessorRecord = {};
  Object.defineProperty(accessorRecord, 'earnedKeys', {get() { throw new Error('Must not call getter'); }});
  assert.deepEqual(normalizeProgress(accessorRecord), {earnedKeys: []});
  const nullPrototypeRecord = Object.assign(Object.create(null), {earnedKeys: ['round:e01']});
  assert.deepEqual(normalizeProgress(nullPrototypeRecord), {earnedKeys: ['round:e01']});
});

test('titles progress through level 6 while higher levels continue increasing', () => {
  for (const [level, title] of [[4, '輕鐵收藏家'], [5, '輕鐵達人'], [6, '輕鐵傳奇'], [10, '輕鐵傳奇']]) {
    const membership = getMembership(progressWith((level - 1) * 16));
    assert.equal(membership.level, level);
    assert.equal(membership.title, title);
  }
});

test('large ledgers keep their oldest reward keys so old answers cannot be replayed', () => {
  const progress = normalizeProgress(progressWith(12000));
  assert.equal(progress.earnedKeys.length, 12000);
  assert.equal(progress.earnedKeys[0], 'round-1:q0');
  assert.equal(awardPiece(progress, 'round-1:q0').awarded, false);
  assert.equal(getMembership(progress).totalPieces, 12000);
});
