import {questionBank} from './quiz-data.js';

export const QUIZ_LENGTH = 10;
export const ENGINE_VERSION = 2;
const DIFFICULTY_QUOTAS = [[1, 4], [2, 4], [3, 2]];
const BANK_VERSION = 'lr-bank-v2';
const questionsById = new Map(questionBank.map(question => [question.id, question]));

export function getHongKongDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Hong_Kong', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const get = type => parts.find(part => part.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function isCalendarDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

function isRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function seeded(seed) {
  let hash = 2166136261;
  for (const character of seed) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return () => {
    hash += 0x6d2b79f5;
    let value = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const array = [...items];
  for (let index = array.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [array[index], array[other]] = [array[other], array[index]];
  }
  return array;
}

export function createRound({mode = 'random', day = getHongKongDate(), previousIds = []} = {}) {
  if (!['daily', 'random'].includes(mode)) throw new Error('Unsupported mode');
  if (!isCalendarDay(day)) throw new Error('Invalid round date');
  if (!Array.isArray(previousIds)) throw new Error('Invalid recent question history');

  const id = mode === 'daily'
    ? `daily-${day}`
    : globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  const random = seeded(mode === 'daily' ? `${BANK_VERSION}-${day}` : id);
  const recent = new Set(mode === 'random' ? previousIds : []);
  const chosen = [];

  for (const [difficulty, count] of DIFFICULTY_QUOTAS) {
    const pool = questionBank.filter(question => question.difficulty === difficulty);
    if (pool.length < count) throw new Error(`Insufficient questions for difficulty ${difficulty}`);
    const fresh = shuffle(pool.filter(question => !recent.has(question.id)), random);
    const seen = shuffle(pool.filter(question => recent.has(question.id)), random);
    chosen.push(...fresh.concat(seen).slice(0, count));
  }
  if (chosen.length !== QUIZ_LENGTH || new Set(chosen.map(question => question.id)).size !== QUIZ_LENGTH) {
    throw new Error('Insufficient unique questions');
  }

  const questions = shuffle(chosen, random).map(question => ({
    ...question,
    options: shuffle(question.options, random).map(option => ({...option}))
  }));
  return {id, engineVersion: ENGINE_VERSION, mode, day, questions, answers: {}, confirmed: {}, index: 0, completed: false};
}

function isCanonicalQuestion(question) {
  if (!isRecord(question)) return false;
  const canonical = questionsById.get(question.id);
  if (!canonical) return false;

  // Discard stale or changed saved questions instead of rendering an unchecked answer or URL.
  const fields = Object.keys(canonical).filter(key => key !== 'options');
  if (!fields.every(key => question[key] === canonical[key])) return false;
  if (Object.keys(question).length !== Object.keys(canonical).length) return false;
  if (!Array.isArray(question.options) || question.options.length !== 4) return false;
  if (new Set(question.options.map(option => option?.id)).size !== 4) return false;
  return question.options.every(option => isRecord(option)
    && Object.keys(option).length === 2
    && canonical.options.some(original => original.id === option.id && original.text === option.text));
}

export function isValidRound(round) {
  try {
    if (!isRecord(round)
      || round.engineVersion !== ENGINE_VERSION
      || typeof round.id !== 'string' || !round.id.trim() || round.id.length > 128
      || !['daily', 'random'].includes(round.mode)
      || !isCalendarDay(round.day)
      || typeof round.completed !== 'boolean'
      || !Number.isInteger(round.index) || round.index < 0 || round.index >= QUIZ_LENGTH
      || !Array.isArray(round.questions) || round.questions.length !== QUIZ_LENGTH
      || !round.questions.every(isCanonicalQuestion)
      || new Set(round.questions.map(question => question.id)).size !== QUIZ_LENGTH
      || !isRecord(round.answers) || !isRecord(round.confirmed)) return false;

    const roundQuestions = new Map(round.questions.map(question => [question.id, question]));
    if (!Object.entries(round.answers).every(([questionId, selected]) => {
      const question = roundQuestions.get(questionId);
      return question && typeof selected === 'string' && question.options.some(option => option.id === selected);
    })) return false;
    if (!Object.entries(round.confirmed).every(([questionId, confirmed]) =>
      confirmed === true && roundQuestions.has(questionId) && Object.hasOwn(round.answers, questionId))) return false;
    if (round.completed && Object.keys(round.confirmed).length !== QUIZ_LENGTH) return false;

    if (!DIFFICULTY_QUOTAS.every(([difficulty, count]) =>
      round.questions.filter(question => question.difficulty === difficulty).length === count)) return false;

    if (round.mode === 'daily') {
      if (round.id !== `daily-${round.day}`) return false;
      const expected = createRound({mode: 'daily', day: round.day});
      if (!round.questions.every((question, index) => question.id === expected.questions[index].id
        && question.options.every((option, optionIndex) => option.id === expected.questions[index].options[optionIndex].id))) return false;
    }
    return true;
  } catch {
    // Malformed browser storage must never break application startup.
    return false;
  }
}

export function confirmAnswer(round, questionId, optionId) {
  if (!isValidRound(round)) throw new Error('Invalid round');
  const question = round.questions.find(item => item.id === questionId);
  if (!question) throw new Error('Question is not in this round');

  // Replay returns the original result without changing the answer or issuing a new reward.
  if (round.confirmed[questionId] === true) {
    return {isCorrect: round.answers[questionId] === question.answer, isNew: false};
  }
  if (!question.options.some(option => option.id === optionId)) throw new Error('Invalid answer option');

  round.answers[questionId] = optionId;
  round.confirmed[questionId] = true;
  return {isCorrect: optionId === question.answer, isNew: true};
}

export function scoreRound(round) {
  if (!isValidRound(round)) throw new Error('Invalid round');
  const results = round.questions.map(question => ({
    question,
    selected: round.answers[question.id] ?? null,
    confirmed: round.confirmed[question.id] === true,
    correct: round.confirmed[question.id] === true && round.answers[question.id] === questionsById.get(question.id).answer
  }));
  const correct = results.filter(result => result.correct).length;
  return {correct, total: QUIZ_LENGTH, score: correct * 10, results};
}
