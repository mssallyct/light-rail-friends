import test from 'node:test';
import assert from 'node:assert/strict';
import {QUIZ_LENGTH, createRound, confirmAnswer, isValidRound} from '../dist/quiz-engine.js';
import {normalizeProgress, getMembership} from '../dist/progression.js';
import {grantPerfectRound} from '../dist/quiz-rewards.js';

function answeredRound(correctCount = QUIZ_LENGTH, completed = true) {
  const round = createRound({mode: 'random'});
  for (const [index, question] of round.questions.entries()) {
    const optionId = index < correctCount
      ? question.answer
      : question.options.find(option => option.id !== question.answer).id;
    confirmAnswer(round, question.id, optionId);
  }
  round.index = QUIZ_LENGTH - 1;
  round.completed = completed;
  return round;
}

test('one completed 10/10 round awards exactly one puzzle piece', () => {
  const progress = normalizeProgress();
  const round = answeredRound();
  const result = grantPerfectRound(round, progress);
  assert.equal(result.awarded, true);
  assert.equal(result.levelUp, false);
  assert.equal(result.totalPieces, 1);
  assert.equal(result.pieces, 1);
  assert.equal(result.level, 1);
  assert.deepEqual(progress.earnedKeys, [`v${round.engineVersion}-${round.id}:perfect`]);
});

test('a completed 9/10 round receives no piece and preserves existing membership', () => {
  const progress = normalizeProgress();
  grantPerfectRound(answeredRound(), progress);
  const before = JSON.stringify(progress);
  const result = grantPerfectRound(answeredRound(9), progress);
  assert.deepEqual(result, {awarded: false, levelUp: false, ...getMembership(progress)});
  assert.equal(result.totalPieces, 1);
  assert.equal(JSON.stringify(progress), before);
});

test('ten correct confirmations earn no reward before the round is completed', () => {
  const progress = normalizeProgress();
  const round = answeredRound(10, false);
  assert.ok(isValidRound(round));
  assert.equal(Object.keys(round.confirmed).length, 10);
  assert.equal(grantPerfectRound(round, progress).awarded, false);
  assert.equal(getMembership(progress).totalPieces, 0);
  round.completed = true;
  assert.equal(grantPerfectRound(round, progress).awarded, true);
  assert.equal(getMembership(progress).totalPieces, 1);
});

test('an unfinished round and unconfirmed provisional answers cannot earn a piece', () => {
  const progress = normalizeProgress();
  const round = createRound();
  const first = round.questions[0];
  confirmAnswer(round, first.id, first.answer);
  assert.equal(grantPerfectRound(round, progress).awarded, false);
  for (const question of round.questions) round.answers[question.id] = question.answer;
  round.completed = true;
  assert.equal(isValidRound(round), false);
  assert.equal(grantPerfectRound(round, progress).awarded, false);
  assert.equal(getMembership(progress).totalPieces, 0);
});

test('replaying a perfect round remains idempotent after JSON persistence', () => {
  const progress = normalizeProgress();
  const round = answeredRound();
  assert.equal(grantPerfectRound(round, progress).awarded, true);
  assert.equal(grantPerfectRound(round, progress).awarded, false);
  const restoredRound = JSON.parse(JSON.stringify(round));
  const restoredProgress = normalizeProgress(JSON.parse(JSON.stringify(progress)));
  const replay = grantPerfectRound(restoredRound, restoredProgress);
  assert.equal(replay.awarded, false);
  assert.equal(replay.levelUp, false);
  assert.equal(replay.totalPieces, 1);
  assert.equal(replay.pieces, 1);
});

test('16 distinct perfect random rounds complete a 4x4 puzzle and reach level 2', () => {
  const progress = normalizeProgress();
  const roundIds = new Set();
  for (let index = 0; index < 16; index++) {
    const round = answeredRound();
    roundIds.add(round.id);
    assert.equal(round.mode, 'random');
    assert.equal(round.questions.length, 10);
    assert.equal(new Set(round.questions.map(question => question.id)).size, 10);
    const result = grantPerfectRound(round, progress);
    assert.equal(result.awarded, true);
    assert.equal(result.totalPieces, index + 1);
    assert.equal(result.levelUp, index === 15);
  }
  assert.equal(roundIds.size, 16);
  assert.deepEqual(getMembership(progress), {
    level: 2, completedPuzzles: 1, pieces: 0, totalPieces: 16, title: '沿線探索員'
  });
  const next = grantPerfectRound(answeredRound(), progress);
  assert.equal(next.level, 2);
  assert.equal(next.pieces, 1);
  assert.equal(next.levelUp, false);
});

test('invalid rounds and invalid progress records return no award without throwing', () => {
  const progress = normalizeProgress();
  grantPerfectRound(answeredRound(), progress);
  const before = JSON.stringify(progress);
  const invalid = [null, undefined, {}, [], 'round'];
  const changed = answeredRound();
  changed.questions[0].answer = 'invalid';
  invalid.push(changed);
  for (const round of invalid) {
    assert.doesNotThrow(() => grantPerfectRound(round, progress));
    const result = grantPerfectRound(round, progress);
    assert.equal(result.awarded, false);
    assert.equal(result.totalPieces, 1);
  }
  assert.equal(JSON.stringify(progress), before);
  for (const value of [null, undefined, [], false, Object.freeze({earnedKeys: []})]) {
    assert.doesNotThrow(() => grantPerfectRound(answeredRound(), value));
    assert.equal(grantPerfectRound(answeredRound(), value).awarded, false);
  }
});
