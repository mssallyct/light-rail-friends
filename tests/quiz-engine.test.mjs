import test from 'node:test';
import assert from 'node:assert/strict';
import {QUIZ_LENGTH, ENGINE_VERSION, createRound, confirmAnswer, scoreRound, getHongKongDate, isValidRound} from '../dist/quiz-engine.js';
import {questionBank} from '../dist/quiz-data.js';

test('bank contains enough unique sourced questions for a 4 / 4 / 2 round', () => {
  assert.ok(questionBank.length >= QUIZ_LENGTH);
  assert.equal(new Set(questionBank.map(question => question.id)).size, questionBank.length);
  for (const [difficulty, minimum] of [[1, 4], [2, 4], [3, 2]]) {
    assert.ok(questionBank.filter(question => question.difficulty === difficulty).length >= minimum);
  }
  for (const question of questionBank) {
    assert.equal(question.options.length, 4);
    assert.equal(new Set(question.options.map(option => option.id)).size, 4);
    assert.ok(question.options.some(option => option.id === question.answer));
    assert.match(question.sourceUrl, /^https:\/\//);
  }
});

test('v2 rounds contain exactly 10 unique questions with 4 / 4 / 2 difficulty balance', () => {
  assert.equal(QUIZ_LENGTH, 10);
  assert.equal(ENGINE_VERSION, 2);
  for (let index = 0; index < 20; index++) {
    const round = createRound();
    assert.ok(isValidRound(round));
    assert.equal(round.engineVersion, ENGINE_VERSION);
    assert.equal(round.questions.length, 10);
    assert.equal(new Set(round.questions.map(question => question.id)).size, 10);
    assert.deepEqual([1, 2, 3].map(difficulty => round.questions.filter(question => question.difficulty === difficulty).length), [4, 4, 2]);
    assert.deepEqual(round.answers, {});
    assert.deepEqual(round.confirmed, {});
  }
});

test('daily questions and option order are independent of participant history', () => {
  const options = {mode: 'daily', day: '2026-12-03'};
  assert.deepEqual(createRound(options), createRound({...options, previousIds: questionBank.map(question => question.id)}));
  assert.notDeepEqual(createRound(options).questions, createRound({...options, day: '2026-12-04'}).questions);
});

test('random rounds prefer unseen questions while allowing a depleted pool', () => {
  const previous = createRound();
  const previousIds = previous.questions.map(question => question.id);
  const next = createRound({previousIds});
  assert.notEqual(previous.id, next.id);
  for (const [difficulty, target] of [[1, 4], [2, 4], [3, 2]]) {
    const available = questionBank.filter(question => question.difficulty === difficulty && !previousIds.includes(question.id)).length;
    const fresh = next.questions.filter(question => question.difficulty === difficulty && !previousIds.includes(question.id)).length;
    assert.equal(fresh, Math.min(available, target));
  }
  assert.ok(isValidRound(createRound({previousIds: questionBank.map(question => question.id)})));
});

test('confirming a correct answer reports a new confirmation result only once', () => {
  const round = createRound();
  const question = round.questions[0];
  const wrong = question.options.find(option => option.id !== question.answer).id;
  assert.deepEqual(confirmAnswer(round, question.id, question.answer), {isCorrect: true, isNew: true});
  assert.deepEqual(confirmAnswer(round, question.id, question.answer), {isCorrect: true, isNew: false});
  assert.deepEqual(confirmAnswer(round, question.id, wrong), {isCorrect: true, isNew: false});
  assert.equal(round.answers[question.id], question.answer);
  assert.equal(round.confirmed[question.id], true);
  assert.equal(scoreRound(round).score, 10);
});

test('a confirmed wrong answer cannot be changed into a correct confirmation result', () => {
  const round = createRound();
  const question = round.questions[0];
  const wrong = question.options.find(option => option.id !== question.answer).id;
  assert.deepEqual(confirmAnswer(round, question.id, wrong), {isCorrect: false, isNew: true});
  assert.deepEqual(confirmAnswer(round, question.id, question.answer), {isCorrect: false, isNew: false});
  assert.equal(round.answers[question.id], wrong);
  assert.equal(scoreRound(round).score, 0);
});

test('unconfirmed choices do not earn score and complete games require 10 confirmations', () => {
  const round = createRound();
  for (const question of round.questions) round.answers[question.id] = question.answer;
  assert.equal(scoreRound(round).score, 0);
  round.completed = true;
  assert.equal(isValidRound(round), false);
  round.completed = false;
  for (const question of round.questions) confirmAnswer(round, question.id, question.answer);
  round.completed = true;
  round.index = 9;
  const result = scoreRound(round);
  assert.equal(result.total, 10);
  assert.equal(result.correct, 10);
  assert.equal(result.score, 100);
  assert.equal(result.results.every(item => item.confirmed && item.correct), true);
  assert.ok(isValidRound(JSON.parse(JSON.stringify(round))));
});

test('mixed confirmed answers score 10 per correct question and preserve option identity', () => {
  const before = JSON.stringify(questionBank);
  const round = createRound();
  for (const [index, question] of round.questions.entries()) {
    const original = questionBank.find(item => item.id === question.id);
    assert.equal(question.options.find(option => option.id === question.answer).text,
      original.options.find(option => option.id === original.answer).text);
    confirmAnswer(round, question.id, index < 7 ? question.answer : question.options.find(option => option.id !== question.answer).id);
  }
  round.completed = true;
  assert.equal(scoreRound(round).score, 70);
  assert.equal(scoreRound(round).correct, 7);
  assert.equal(JSON.stringify(questionBank), before);
});

test('Hong Kong date changes at 16:00 UTC including the year boundary', () => {
  assert.equal(getHongKongDate(new Date('2026-12-02T15:59:59Z')), '2026-12-02');
  assert.equal(getHongKongDate(new Date('2026-12-02T16:00:00Z')), '2026-12-03');
  assert.equal(getHongKongDate(new Date('2026-12-31T16:00:00Z')), '2027-01-01');
});

test('round creation and confirmation reject invalid inputs without mutating answers', () => {
  for (const day of ['', '2026-2-01', '2026-02-30', 'not-a-date', null, 123]) {
    assert.throws(() => createRound({day}), /Invalid round date/);
  }
  assert.throws(() => createRound({mode: 'unknown'}), /Unsupported mode/);
  assert.throws(() => createRound({previousIds: 'e01'}), /Invalid recent question history/);
  const round = createRound();
  assert.throws(() => confirmAnswer(round, 'unknown', 'a'), /Question is not in this round/);
  assert.throws(() => confirmAnswer(round, round.questions[0].id, 'unknown'), /Invalid answer option/);
  assert.deepEqual(round.answers, {});
  assert.deepEqual(round.confirmed, {});
});

test('old 20-question and missing-version rounds are discarded without throwing', () => {
  const old = createRound();
  delete old.engineVersion;
  old.questions = old.questions.concat(old.questions);
  assert.equal(isValidRound(old), false);
  assert.throws(() => scoreRound(old), /Invalid round/);
  const wrongVersion = createRound();
  wrongVersion.engineVersion = 1;
  assert.equal(isValidRound(wrongVersion), false);
});

test('malformed persisted records never break validation', () => {
  for (const value of [null, undefined, false, 0, 'round', [], {}]) assert.equal(isValidRound(value), false);
  const mutations = [
    round => { round.questions[0] = null; },
    round => { round.questions[0].options = null; },
    round => { round.questions[0].options[0] = null; },
    round => { round.questions[0] = round.questions[1]; },
    round => { round.index = 10; },
    round => { round.index = -1; },
    round => { round.day = '2026-02-30'; },
    round => { round.answers = []; },
    round => { round.confirmed = []; },
    round => { round.confirmed[round.questions[0].id] = true; },
    round => { round.confirmed[round.questions[0].id] = false; },
    round => { round.confirmed.unknown = true; },
    round => { round.completed = 'false'; },
    round => { round.id = ''; }
  ];
  for (const mutate of mutations) {
    const round = createRound(); mutate(round);
    assert.doesNotThrow(() => isValidRound(round));
    assert.equal(isValidRound(round), false);
    assert.throws(() => scoreRound(round), /Invalid round/);
  }
});

test('saved questions must match the reviewed source, answer and options', () => {
  const mutations = [
    round => { round.questions[0].answer = round.questions[0].options.find(option => option.id !== round.questions[0].answer).id; },
    round => { round.questions[0].prompt = 'Changed question'; },
    round => { round.questions[0].sourceUrl = 'javascript:alert(1)'; },
    round => { round.questions[0].options[0].text = 'Changed option'; },
    round => { round.questions[0].options[0] = {...round.questions[0].options[1]}; },
    round => { round.answers[round.questions[0].id] = 'invalid'; },
    round => { round.answers.unknown = 'a'; }
  ];
  for (const mutate of mutations) {
    const round = createRound(); mutate(round); assert.equal(isValidRound(round), false);
  }
});

test('daily saved state rejects substituted day, questions and option ordering', () => {
  const options = {mode: 'daily', day: '2026-12-03'};
  const round = createRound(options);
  assert.ok(isValidRound(JSON.parse(JSON.stringify(round))));
  [round.questions[0], round.questions[1]] = [round.questions[1], round.questions[0]];
  assert.equal(isValidRound(round), false);
  const changedId = createRound(options); changedId.id = 'daily-2026-12-04';
  assert.equal(isValidRound(changedId), false);
  const changedOptions = createRound(options);
  changedOptions.questions[0].options.reverse();
  assert.equal(isValidRound(changedOptions), false);
});
