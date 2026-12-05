import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import * as content from '../dist/content.js';
import * as editorial from '../dist/editorial-data.js';
import * as news from '../dist/news-data.js';
import * as engine from '../dist/quiz-engine.js';
import * as progression from '../dist/progression.js';
import * as rewards from '../dist/quiz-rewards.js';
import {handleMemberApi} from '../worker/member-api.js';
import {createDatabase} from './helpers/sqlite-d1.mjs';

const storageKey = 'light-rail-friends-v1';
const source = (await readFile(new URL('../dist/app.js', import.meta.url), 'utf8'))
  .replace(/^import .*;\r?$/gm, '');

// Run the actual app handlers and rendering functions with minimal DOM sinks.
// This checks state, persistence and rendered text, not browser layout or CSS.
function boot(storage = new Map(), initialHash = '#today', api = null) {
  const documentEvents = new Map(), windowEvents = new Map();
  const listen = events => (type, handler) => {
    events.set(type, [...(events.get(type) || []), handler]);
  };
  const element = () => ({
    innerHTML: '', textContent: '', open: false,
    classList: {add() {}, remove() {}}, focus() {}, scrollIntoView() {},
    close() { this.open = false; }, showModal() { this.open = true; }
  });
  const elements = new Map(['#desktop-nav', '#mobile-nav', '#main', '#today-date',
    '#toast', '#dialog-body', '#app-dialog'].map(selector => [selector, element()]));
  const document = {
    title: '', addEventListener: listen(documentEvents),
    querySelector(selector) {
      if (elements.has(selector)) return elements.get(selector);
      if (selector === '.answer-feedback' || /^\[data-action="answer"\]\[data-id="[a-d]"\]$/.test(selector)) return element();
      throw new Error(`Unexpected DOM query in quiz flow: ${selector}`);
    }
  };
  let hash = initialHash;
  const location = {
    get hash() { return hash; },
    set hash(value) {
      const next = value.startsWith('#') ? value : `#${value}`;
      if (next === hash) return;
      hash = next;
      for (const handler of windowEvents.get('hashchange') || []) handler({});
    }
  };
  const context = vm.createContext({
    ...content, ...editorial, ...news, ...engine, ...progression, ...rewards,
    ...(api?{fetch:()=>{},memberApi:api}:{}),
    document, location,
    window: {addEventListener: listen(windowEvents), scrollTo() {}},
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value))
    },
    // Keep parsed saved records in the imported modules' realm, matching the
    // browser's single realm and its plain-record validation requirements.
    JSON, structuredClone, console,
    setTimeout: () => 1, clearTimeout() {}
  });
  vm.runInContext(source, context, {filename: 'dist/app.js'});
  return {
    storage,
    ready: vm.runInContext('memberReady',context),
    state: () => JSON.parse(vm.runInContext('JSON.stringify(state)', context)),
    html: () => elements.get('#main').innerHTML,
    async click(action, data = {}) {
      const target = {dataset: {action, ...data}, disabled: false};
      for (const handler of documentEvents.get('click') || []) {
        await handler({target: {closest: () => target}, preventDefault() {}});
      }
    }
  };
}

const membership = app => progression.getMembership(app.state().progress);

test('connection loss cannot award local pieces or cache member records; expired login clears member history',async()=>{
 const DB=createDatabase();let failure=0;
 const api=async(path='/api/member',body,method='POST')=>{
  if(failure)throw Object.assign(new Error('連線中斷'),{status:failure});
  const response=await handleMemberApi(new Request('https://rail.test'+path,{method:body===undefined?'GET':method,headers:{'oai-authenticated-user-id':'reconnect-member','oai-authenticated-user-email':'reconnect@example.test','origin':'https://rail.test','content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}),{DB});
  const data=await response.json();if(!response.ok)throw Object.assign(new Error(data.error.message),{status:response.status});return data;
 };
 try{
  const app=boot(new Map(),'#me',api);await app.ready;await app.click('start-quiz');
  const question=app.state().round.questions[0];await app.click('answer',{id:question.answer});
  failure=503;await app.click('refresh-member');await app.click('confirm-answer');await app.click('next-question');await app.click('finish-quiz');
  assert.equal(Object.keys(app.state().round.confirmed).length,0);assert.equal(app.state().round.index,0);assert.equal(membership(app).totalPieces,0);
  await app.click('bookmark',{id:'photography-start'});
  const saved=JSON.parse(app.storage.get(storageKey));assert.equal(saved.round,null);assert.equal(saved.history.length,0);assert.equal(saved.progress.earnedKeys.length,0);
  failure=0;await app.click('refresh-member');await completeRound(app);assert.equal(membership(app).totalPieces,1);
  failure=401;await app.click('refresh-member');assert.equal(app.state().history.length,0);assert.equal(membership(app).totalPieces,0);assert.equal(app.state().round,null);
 }finally{DB.close();}
});

test('actual browser handlers save a perfect round to the member API and restore it on another client',async()=>{
 const DB=createDatabase();
 const api=async(path='/api/member',body,method='POST')=>{
  const headers={'oai-authenticated-user-id':'flow-member','oai-authenticated-user-email':'member@example.test','origin':'https://rail.test','content-type':'application/json'};
  const response=await handleMemberApi(new Request('https://rail.test'+path,{method:body===undefined?'GET':method,headers,body:body===undefined?undefined:JSON.stringify(body)}),{DB});
  const data=await response.json();
  if(!response.ok)throw Object.assign(new Error(data.error.message),{status:response.status});
  return data;
 };
 try{
  let app=boot(new Map(),'#me',api);await app.ready;
  assert.match(app.html(),/會員記錄已連線/);
  await app.click('start-quiz',{mode:'random'});
  await completeRound(app);
  assert.equal(membership(app).totalPieces,1);
  app=boot(new Map(),'#me',api);await app.ready;
  assert.equal(membership(app).totalPieces,1);
  assert.equal(app.state().history.length,1);
  await app.click('go',{page:'news'});assert.match(app.html(),/18 篇精選紀錄/);
  await app.click('go',{page:'puzzles'});assert.match(app.html(),/元朗街角/);
  await app.click('go',{page:'community'});assert.match(app.html(),/輕鐵友編輯部/);
 }finally{DB.close();}
});

async function completeRound(app, wrongIndex = -1) {
  const before = membership(app).totalPieces;
  for (let index = app.state().round.index; index < engine.QUIZ_LENGTH; index++) {
    const round = app.state().round;
    assert.equal(round.index, index);
    const question = round.questions[index];
    if (!round.confirmed[question.id]) {
      const option = index === wrongIndex
        ? question.options.find(option => option.id !== question.answer).id
        : question.answer;
      await app.click('answer', {id: option});
      await app.click('confirm-answer');
      assert.equal(membership(app).totalPieces, before, 'confirming one answer must not award a piece');
    }
    if (index < engine.QUIZ_LENGTH - 1) await app.click('next-question');
  }
  await app.click('finish-quiz');
  assert.equal(app.state().round.completed, true);
}

test('actual app locks answers after reload and awards only one piece for a completed perfect round', async () => {
  let app = boot();
  await app.click('start-quiz', {mode: 'random'});
  const first = app.state().round.questions[0];
  await app.click('answer', {id: first.answer});
  await app.click('confirm-answer');
  assert.equal(membership(app).totalPieces, 0);
  await app.click('finish-quiz');
  assert.equal(app.state().round.completed, false, 'an unfinished round cannot be submitted');

  app = boot(app.storage, '#quiz');
  assert.equal(app.state().round.confirmed[first.id], true);
  assert.match(app.html(), /data-action="answer"[^>]*disabled/);
  await app.click('answer', {id: first.options.find(option => option.id !== first.answer).id});
  await app.click('confirm-answer');
  assert.equal(app.state().round.answers[first.id], first.answer);
  await completeRound(app);
  assert.equal(engine.scoreRound(app.state().round).correct, 10);
  assert.equal(membership(app).totalPieces, 1);
  assert.equal(app.state().history.length, 1);
  assert.match(app.html(), /今局已獲得 1 塊拼圖碎片/);

  const ledger = app.state().progress.earnedKeys;
  await app.click('finish-quiz');
  app = boot(app.storage, '#result');
  await app.click('finish-quiz');
  assert.deepEqual(app.state().progress.earnedKeys, ledger);
  assert.equal(app.state().history.length, 1);

  await app.click('start-quiz', {mode: 'random'});
  await completeRound(app, 0);
  assert.equal(engine.scoreRound(app.state().round).correct, 9);
  assert.equal(membership(app).totalPieces, 1);
  assert.match(app.html(), /今局未獲得碎片/);
});

test('16 distinct random perfect rounds unlock level 2 and the completed puzzle gallery', async () => {
  const app = boot(), ids = new Set();
  for (let count = 1; count <= 16; count++) {
    await app.click('start-quiz', {mode: 'random'});
    const round = app.state().round;
    assert.equal(round.mode, 'random');
    assert.equal(round.questions.length, 10);
    assert.equal(new Set(round.questions.map(question => question.id)).size, 10);
    assert.equal(ids.has(round.id), false);
    ids.add(round.id);
    await completeRound(app);
    assert.equal(membership(app).totalPieces, count);
  }
  assert.equal(membership(app).level, 2);
  assert.equal(membership(app).completedPuzzles, 1);
  assert.equal(membership(app).pieces, 0);
  assert.match(app.html(), /拼圖完成！升到 Lv\.2/);
  await app.click('go', {page: 'me'});
  assert.match(app.html(), /已完成嘅拼圖/);
  assert.match(app.html(), /class="puzzle-gallery"/);
  assert.match(app.html(), /已獲 Lv\.2/);
  assert.match(app.html(), /4乘4拼圖，已收集16塊，共16塊/);
});

test('old or malformed saved rounds are discarded while local community posts survive', async () => {
  const old = engine.createRound();
  old.engineVersion = 1;
  old.questions = [...old.questions, ...old.questions];
  const post = {id: 'local-kept', author: '你', area: '屯門', title: '保存嘅沿線見聞', body: '保留本機貼文內容', tags: []};
  const storage = new Map([[storageKey, JSON.stringify({
    round: old, history: [old, null, {questions: null}],
    progress: {earnedKeys: ['old-round:question-1']}, rewardRule: 'per-answer-v1',
    posts: [post], bookmarks: ['post:local-kept'], favouriteStops: ['兆康']
  })]]);
  const app = boot(storage, '#quiz');
  assert.equal(app.state().round, null);
  assert.deepEqual(app.state().history, []);
  assert.equal(membership(app).totalPieces, 0);
  assert.equal(app.state().rewardRule, 'perfect-round-v1');
  assert.deepEqual(app.state().posts, [post]);
  assert.deepEqual(app.state().bookmarks, ['post:local-kept']);
  await app.click('go', {page: 'community'});
  assert.match(app.html(), /保存嘅沿線見聞/);
  await app.click('start-quiz', {mode: 'random'});
  assert.equal(engine.isValidRound(app.state().round), true);
  assert.deepEqual(JSON.parse(storage.get(storageKey)).posts, [post]);
});
