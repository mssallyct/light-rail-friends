import {createRound, confirmAnswer, isValidRound, QUIZ_LENGTH} from '../dist/quiz-engine.js';
import {getMembership} from '../dist/progression.js';
import {grantPerfectRound} from '../dist/quiz-rewards.js';

const MAX_BODY_BYTES = 2048;
const MAX_ATTEMPTS = 4;
class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
const fail = (status, code, message) => { throw new ApiError(status, code, message); };
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'}
});
const statement = (db, sql, ...values) => db.prepare(sql).bind(...values);

// These headers are supplied by Sites dispatch. Do not expose this Worker
// directly through a host which accepts untrusted copies of identity headers.
function requestUser(request) {
  const id = request.headers.get('oai-authenticated-user-id');
  const email = request.headers.get('oai-authenticated-user-email');
  if (!id || !email || id.length > 512 || email.length > 512) return null;
  let name = email;
  const encoded = request.headers.get('oai-authenticated-user-full-name');
  if (encoded && request.headers.get('oai-authenticated-user-full-name-encoding') === 'percent-encoded-utf-8') {
    try { name = decodeURIComponent(encoded).trim() || email; } catch { /* Use the platform email as the display fallback. */ }
  }
  return {id, name: name.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 128)};
}

async function readBody(request, url) {
  if (request.headers.get('origin') !== url.origin || request.headers.get('sec-fetch-site') === 'cross-site') {
    fail(403, 'origin_rejected', '請喺本網站內操作。');
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    fail(415, 'json_required', '請使用 JSON 格式提交。');
  }
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) fail(413, 'body_too_large', '提交內容過長。');
  const reader = request.body?.getReader();
  const chunks = [];
  let size = 0;
  if (reader) {
    try {
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BODY_BYTES) { await reader.cancel(); fail(413, 'body_too_large', '提交內容過長。'); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
  }
  try {
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const value = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch { fail(400, 'invalid_json', '提交內容格式不正確。'); }
}

function keysOnly(body, allowed) {
  if (Object.keys(body).some(key => !allowed.includes(key))) fail(400, 'invalid_fields', '提交內容包含不支援的欄位。');
}

function parsedRound(row) {
  if (!row) return null;
  try {
    const round = JSON.parse(row.round_json);
    if (!isValidRound(round) || round.id !== row.id || round.completed !== (row.status === 'completed')) return null;
    return round;
  } catch { return null; }
}

async function ensureMember(db, user) {
  await statement(db, `INSERT INTO members (id, display_name, created_at) VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET display_name = excluded.display_name
    WHERE members.display_name <> excluded.display_name`, user.id, user.name, Date.now()).run();
}

async function snapshot(db, user) {
  // One read transaction gives a coherent current round, history and reward ledger.
  const [ledger, active, completed] = await db.batch([
    statement(db, 'SELECT reward_key FROM quiz_rewards WHERE user_id = ? ORDER BY created_at, rowid', user.id),
    statement(db, "SELECT id, status, round_json FROM quiz_rounds WHERE user_id = ? AND status = 'active' LIMIT 1", user.id),
    statement(db, "SELECT id, status, round_json FROM quiz_rounds WHERE user_id = ? AND status = 'completed' ORDER BY finished_at DESC, rowid DESC LIMIT 20", user.id)
  ]);
  const progress = {earnedKeys: ledger.results.map(row => row.reward_key)};
  const history = completed.results.map(parsedRound).filter(Boolean);
  return {user, progress, membership: getMembership(progress), round: parsedRound(active.results[0]) || history[0] || null, history};
}

async function ownedRound(db, user, id) {
  const row = await statement(db, 'SELECT id, status, revision, round_json FROM quiz_rounds WHERE user_id = ? AND id = ?', user.id, id).first();
  if (!row) fail(404, 'round_not_found', '搵唔到呢局挑戰。');
  const round = parsedRound(row);
  if (!round || row.status === 'abandoned') fail(409, 'round_expired', '呢局已結束或題庫已更新，請重新開局。');
  return {row, round};
}

async function startRound(db, user, replace) {
  const active = await statement(db, "SELECT id, status, revision, round_json FROM quiz_rounds WHERE user_id = ? AND status = 'active' LIMIT 1", user.id).first();
  if (parsedRound(active) && !replace) return snapshot(db, user);
  const recent = active || await statement(db, 'SELECT id, status, round_json FROM quiz_rounds WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1', user.id).first();
  const previousIds = parsedRound(recent)?.questions.map(question => question.id) || [];
  const round = createRound({mode: 'random', previousIds});
  const now = Date.now();
  await db.batch([
    // Retire only the version we observed. A concurrent answer must not be lost.
    statement(db, "UPDATE quiz_rounds SET status = 'abandoned', revision = revision + 1, updated_at = ? WHERE user_id = ? AND id = ? AND revision = ? AND status = 'active'", now, user.id, active?.id || '', active?.revision ?? -1),
    statement(db, `INSERT INTO quiz_rounds (user_id, id, status, revision, round_json, perfect, created_at, updated_at)
      SELECT ?, ?, 'active', 0, ?, 0, ?, ? WHERE NOT EXISTS
      (SELECT 1 FROM quiz_rounds WHERE user_id = ? AND status = 'active')`, user.id, round.id, JSON.stringify(round), now, now, user.id)
  ]);
  const result = await snapshot(db, user);
  if (!result.round || result.round.completed) fail(409, 'state_changed', '進度剛剛更新，請重新開局。');
  return result;
}

async function changeRound(db, user, id, change) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const {row, round} = await ownedRound(db, user, id);
    if (round.completed) fail(409, 'round_completed', '呢局已完成，答案已鎖定。');
    const {changed, extra = {}} = change(round);
    if (!changed) return {...await snapshot(db, user), ...extra};
    const result = await statement(db, `UPDATE quiz_rounds SET round_json = ?, revision = revision + 1, updated_at = ?
      WHERE user_id = ? AND id = ? AND revision = ? AND status = 'active'`, JSON.stringify(round), Date.now(), user.id, id, row.revision).run();
    if (result.meta.changes === 1) return {...await snapshot(db, user), ...extra};
  }
  fail(409, 'state_changed', '另一個裝置更新咗進度，請重新載入。');
}

async function finishRound(db, user, id) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const {row, round} = await ownedRound(db, user, id);
    if (round.completed) {
      const current = await snapshot(db, user);
      return {...current, round, reward: {awarded: false, levelUp: false, ...current.membership}};
    }
    if (Object.keys(round.confirmed).length !== QUIZ_LENGTH) fail(409, 'round_unfinished', '請先確認全部 10 題。');
    round.completed = true;
    const perfect = grantPerfectRound(round, {earnedKeys: []}).awarded ? 1 : 0;
    const now = Date.now();
    const [updated, awarded, count] = await db.batch([
      statement(db, `UPDATE quiz_rounds SET round_json = ?, status = 'completed', perfect = ?, revision = revision + 1, updated_at = ?, finished_at = ?
        WHERE user_id = ? AND id = ? AND revision = ? AND status = 'active'`, JSON.stringify(round), perfect, now, now, user.id, id, row.revision),
      // The ledger is authorized by the persisted completion, never client fields.
      // The unique (user_id, round_id) key makes retries safe across requests/devices.
      statement(db, `INSERT INTO quiz_rewards (user_id, round_id, reward_key, created_at)
        SELECT user_id, id, ?, ? FROM quiz_rounds WHERE user_id = ? AND id = ?
        AND revision = ? AND status = 'completed' AND perfect = 1
        ON CONFLICT(user_id, round_id) DO NOTHING`, `v${round.engineVersion}-${round.id}:perfect`, now, user.id, id, row.revision + 1),
      statement(db, 'SELECT COUNT(*) AS total FROM quiz_rewards WHERE user_id = ?', user.id)
    ]);
    if (updated.meta.changes !== 1) continue;
    const current = await snapshot(db, user);
    const didAward = awarded.meta.changes === 1;
    return {...current, round, reward: {awarded: didAward, levelUp: didAward && Number(count.results[0].total) % 16 === 0, ...current.membership}};
  }
  fail(409, 'state_changed', '另一個裝置更新咗進度，請重新載入。');
}

/** Sites-authenticated member API. Return null for non-API asset/page requests. */
export async function handleMemberApi(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return null;
  try {
    const user = requestUser(request);
    if (!user) fail(401, 'sign_in_required', '請先使用 ChatGPT 登入會員。');
    if (!env?.DB) fail(503, 'member_unavailable', '會員服務暫時未能使用，請稍後再試。');
    const db = env.DB;
    const method = request.method.toUpperCase();
    const match = /^\/api\/rounds\/([A-Za-z0-9][A-Za-z0-9._-]{0,127})(?:\/(answer|finish))?$/.exec(url.pathname);
    const route = url.pathname === '/api/member' ? 'member' : url.pathname === '/api/rounds' ? 'start' : match ? match[2] || 'navigate' : null;
    if (!route) fail(404, 'not_found', '搵唔到呢個功能。');
    const expected = {member: 'GET', start: 'POST', answer: 'POST', navigate: 'PATCH', finish: 'POST'}[route];
    if (method !== expected) fail(405, 'method_not_allowed', '不支援呢個操作。');
    const body = method === 'GET' ? null : await readBody(request, url);
    if (route === 'start') {
      keysOnly(body, ['replace']);
      if (body.replace !== undefined && typeof body.replace !== 'boolean') fail(400, 'invalid_replace', '重新開局設定不正確。');
    } else if (route === 'answer') {
      keysOnly(body, ['questionId', 'optionId']);
      if (typeof body.questionId !== 'string' || body.questionId.length > 128 || typeof body.optionId !== 'string' || !/^[a-d]$/.test(body.optionId)) fail(400, 'invalid_answer', '答案格式不正確。');
    } else if (route === 'navigate') {
      keysOnly(body, ['index']);
      if (!Number.isInteger(body.index) || body.index < 0 || body.index >= QUIZ_LENGTH) fail(400, 'invalid_index', '題目位置不正確。');
    } else if (route === 'finish') keysOnly(body, []);
    await ensureMember(db, user);
    if (route === 'member') return json(await snapshot(db, user));
    if (route === 'start') return json(await startRound(db, user, body.replace === true));
    if (route === 'finish') return json(await finishRound(db, user, match[1]));
    return json(await changeRound(db, user, match[1], round => {
      if (route === 'answer') {
        const question = round.questions[round.index];
        if (question.id !== body.questionId) fail(409, 'question_changed', '目前題目已改變，請重新載入。');
        const confirmation = confirmAnswer(round, body.questionId, body.optionId);
        return {changed: confirmation.isNew, extra: {confirmation}};
      }
      const firstUnconfirmed = round.questions.findIndex(question => !round.confirmed[question.id]);
      if (firstUnconfirmed !== -1 && body.index > firstUnconfirmed) fail(409, 'answer_required', '請先確認目前題目。');
      const changed = round.index !== body.index;
      round.index = body.index;
      return {changed};
    }));
  } catch (error) {
    if (error instanceof ApiError) return json({error: {code: error.code, message: error.message}}, error.status);
    // Database/query details and identity fields must not escape in public errors.
    return json({error: {code: 'member_unavailable', message: '會員服務暫時未能使用，請稍後再試。'}}, 503);
  }
}
