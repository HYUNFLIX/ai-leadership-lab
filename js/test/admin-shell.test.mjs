import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { createSession } = createRequire(import.meta.url)('../admin-shell.js');

const NOW = 1_800_000_000_000;                       // 고정 시각(ms)
const sec = (offset) => Math.floor(NOW / 1000) + offset;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (payload) => `${b64({ alg: 'none' })}.${b64(payload)}.sig`;
const tokensFor = (expiresIn) => ({ idToken: jwt({ email: 'admin@example.com', exp: sec(expiresIn) }), refreshToken: 'r1', exp: sec(expiresIn) });
const NEW_ID = jwt({ email: 'admin@example.com', exp: sec(7200) });
const refreshOk = () => ({ body: { AuthenticationResult: { IdToken: NEW_ID } } });
const rejected = () => ({ status: 400, body: { __type: 'NotAuthorizedException', message: 'Refresh Token has expired' } });

// 가짜 저장소·가짜 fetch. routes.api(call)·routes.cognito(call)은 { status = 200, body }를 돌려준다(body가 null이면 본문 없음)
function setup({ tokens, api, cognito } = {}) {
  const store = new Map();
  if (tokens) store.set('ailab_tokens', JSON.stringify(tokens));
  const storage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };
  const calls = [];
  const signedOut = [];
  const fetch = async (url, init = {}) => {
    const isCognito = url.startsWith('https://cognito-idp.');
    const call = isCognito
      ? { kind: 'cognito', target: init.headers['X-Amz-Target'].split('.')[1], body: JSON.parse(init.body) }
      : { kind: 'api', path: url.split('/prod')[1], method: init.method || 'GET', headers: init.headers, body: init.body };
    calls.push(call);
    const { status = 200, body = {} } = await (isCognito ? cognito : api)(call);
    return { ok: status >= 200 && status < 300, status, json: async () => { if (body === null) throw new SyntaxError('본문 없음'); return body; } };
  };
  const session = createSession({ fetch, storage, now: () => NOW, onSignedOut: (reason) => signedOut.push(reason) });
  return { session, calls, signedOut, saved: () => JSON.parse(storage.getItem('ailab_tokens')) };
}

test('getToken: 유효한 토큰은 그대로 쓴다', async () => {
  const tokens = tokensFor(3600);
  const { session, calls } = setup({ tokens });
  assert.equal(await session.getToken(), tokens.idToken);
  assert.equal(calls.length, 0);
  assert.deepEqual(session.user(), { email: 'admin@example.com' });
});

test('getToken: 토큰이 없으면 null', async () => {
  const { session, calls } = setup();
  assert.equal(await session.getToken(), null);
  assert.equal(session.user(), null);
  assert.equal(calls.length, 0);
});

test('getToken: 만료가 60초 안이면 갱신하고 refreshToken은 그대로 둔다', async () => {
  const { session, calls, saved } = setup({ tokens: tokensFor(30), cognito: refreshOk });
  assert.equal(await session.getToken(), NEW_ID);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].target, 'InitiateAuth');
  assert.deepEqual(calls[0].body, { AuthFlow: 'REFRESH_TOKEN_AUTH', ClientId: '7dpeoqp3n1870th6u6qbsj09mu', AuthParameters: { REFRESH_TOKEN: 'r1' } });
  assert.deepEqual(saved(), { idToken: NEW_ID, refreshToken: 'r1', exp: sec(7200) });
});

test('getToken: 갱신에 실패하면 토큰을 지우고 null', async () => {
  const { session, saved, signedOut } = setup({ tokens: tokensFor(-10), cognito: rejected });
  assert.equal(await session.getToken(), null);
  assert.equal(saved(), null);
  assert.deepEqual(signedOut, []);                   // 화면에 알리는 것은 api와 signOut만 한다
});

test('api: 토큰과 Content-Type을 붙이고 JSON을 돌려준다', async () => {
  const tokens = tokensFor(3600);
  const { session, calls } = setup({ tokens, api: () => ({ status: 201, body: { item: { id: 'a' } } }) });
  const out = await session.api('/lectures', { method: 'POST', body: '{"name":"x"}' });
  assert.deepEqual(out, { item: { id: 'a' } });
  assert.equal(calls[0].path, '/lectures');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].body, '{"name":"x"}');
  assert.equal(calls[0].headers.Authorization, 'Bearer ' + tokens.idToken);
  assert.equal(calls[0].headers['Content-Type'], 'application/json');
});

test('api: 401이면 한 번 갱신하고 한 번만 다시 보낸다', async () => {
  let n = 0;
  const { session, calls } = setup({ tokens: tokensFor(3600), cognito: refreshOk, api: () => (++n === 1 ? { status: 401, body: { message: 'Unauthorized' } } : { body: { ok: true } }) });
  assert.deepEqual(await session.api('/clients'), { ok: true });
  assert.deepEqual(calls.map((c) => c.kind), ['api', 'cognito', 'api']);
  assert.equal(calls[2].headers.Authorization, 'Bearer ' + NEW_ID);
});

test('api: 다시 보내도 401이면 로그아웃 처리하고 더 시도하지 않는다', async () => {
  const { session, calls, signedOut, saved } = setup({ tokens: tokensFor(3600), cognito: refreshOk, api: () => ({ status: 401, body: { message: 'Unauthorized' } }) });
  await assert.rejects(session.api('/clients'), (e) => e.status === 401 && e.message === '세션이 만료되었습니다');
  assert.deepEqual(calls.map((c) => c.kind), ['api', 'cognito', 'api']);
  assert.deepEqual(signedOut, ['expired']);
  assert.equal(saved(), null);
});

test('api: 401인데 갱신도 실패하면 로그아웃 처리한다', async () => {
  const { session, calls, signedOut, saved } = setup({ tokens: tokensFor(3600), cognito: rejected, api: () => ({ status: 401, body: {} }) });
  await assert.rejects(session.api('/clients'), (e) => e.status === 401);
  assert.deepEqual(calls.map((c) => c.kind), ['api', 'cognito']);
  assert.deepEqual(signedOut, ['expired']);
  assert.equal(saved(), null);
});

test('api: 토큰이 없으면 서버에 묻지 않고 로그아웃 처리한다', async () => {
  const { session, calls, signedOut } = setup();
  await assert.rejects(session.api('/clients'), (e) => e.status === 401 && e.message === '로그인이 필요합니다');
  assert.equal(calls.length, 0);
  assert.deepEqual(signedOut, ['expired']);
});

test('api: 그 밖의 실패는 서버 메시지와 상태 코드를 담아 던진다', async () => {
  const a = setup({ tokens: tokensFor(3600), api: () => ({ status: 500, body: { error: '서버 오류' } }) });
  await assert.rejects(a.session.api('/x'), (e) => e.status === 500 && e.message === '서버 오류');
  const b = setup({ tokens: tokensFor(3600), api: () => ({ status: 404, body: null }) });
  await assert.rejects(b.session.api('/x'), (e) => e.status === 404 && e.message === 'API 오류 404');
  assert.deepEqual(a.signedOut.concat(b.signedOut), []);
});

test('api: 동시에 여러 호출이 와도 갱신은 한 번만 한다', async () => {
  const { session, calls } = setup({
    tokens: tokensFor(30),
    cognito: async () => { await new Promise((r) => setImmediate(r)); return refreshOk(); },
    api: (call) => ({ body: { path: call.path } }),
  });
  const out = await Promise.all([session.api('/clients'), session.api('/lectures')]);
  assert.deepEqual(out, [{ path: '/clients' }, { path: '/lectures' }]);
  assert.equal(calls.filter((c) => c.kind === 'cognito').length, 1);
  assert.ok(calls.filter((c) => c.kind === 'api').every((c) => c.headers.Authorization === 'Bearer ' + NEW_ID));
});

test('signIn: 성공하면 토큰을 기존 형식으로 저장한다', async () => {
  const { session, calls, saved } = setup({ cognito: () => ({ body: { AuthenticationResult: { IdToken: NEW_ID, RefreshToken: 'r9' } } }) });
  assert.deepEqual(await session.signIn('admin@example.com', 'test-pass-1'), { signedIn: true });
  assert.deepEqual(calls[0].body, { AuthFlow: 'USER_PASSWORD_AUTH', ClientId: '7dpeoqp3n1870th6u6qbsj09mu', AuthParameters: { USERNAME: 'admin@example.com', PASSWORD: 'test-pass-1' } });
  assert.deepEqual(saved(), { idToken: NEW_ID, refreshToken: 'r9', exp: sec(7200) });
  assert.deepEqual(session.user(), { email: 'admin@example.com' });
});

test('signIn: 실패하면 한국어 안내를 던지고 저장하지 않는다', async () => {
  const wrong = setup({ cognito: () => ({ status: 400, body: { __type: 'NotAuthorizedException', message: 'Incorrect username or password.' } }) });
  await assert.rejects(wrong.session.signIn('a@example.com', 'x'), { message: '이메일 또는 비밀번호가 올바르지 않습니다.' });
  assert.equal(wrong.saved(), null);
  const weak = setup({ cognito: () => ({ status: 400, body: { __type: 'InvalidPasswordException', message: 'Password does not conform to policy' } }) });
  await assert.rejects(weak.session.signIn('a@example.com', 'x', 'y'), { message: '비밀번호 정책에 맞지 않습니다. (10자 이상, 소문자·숫자 포함)' });
  const other = setup({ cognito: () => ({ status: 400, body: { __type: 'TooManyRequestsException', message: 'Rate exceeded' } }) });
  await assert.rejects(other.session.signIn('a@example.com', 'x'), { message: '로그인 실패: Rate exceeded' });
});

test('signIn: 첫 로그인은 새 비밀번호를 요구하고, 주면 설정한다', async () => {
  const { session, calls, saved } = setup({
    cognito: (call) => (call.target === 'RespondToAuthChallenge'
      ? { body: { AuthenticationResult: { IdToken: NEW_ID, RefreshToken: 'r9' } } }
      : { body: { ChallengeName: 'NEW_PASSWORD_REQUIRED', Session: 'sess-1' } }),
  });
  assert.deepEqual(await session.signIn('admin@example.com', 'temp-pass-1'), { needsNewPassword: true });
  assert.equal(saved(), null);
  assert.deepEqual(await session.signIn('admin@example.com', 'temp-pass-1', 'new-pass-12345'), { signedIn: true });
  assert.deepEqual(calls.at(-1), { kind: 'cognito', target: 'RespondToAuthChallenge', body: {
    ClientId: '7dpeoqp3n1870th6u6qbsj09mu', ChallengeName: 'NEW_PASSWORD_REQUIRED', Session: 'sess-1',
    ChallengeResponses: { USERNAME: 'admin@example.com', NEW_PASSWORD: 'new-pass-12345' } } });
  assert.equal(saved().refreshToken, 'r9');
});

test('signOut: 토큰을 지우고 이유를 알린다', () => {
  const { session, signedOut, saved } = setup({ tokens: tokensFor(3600) });
  session.signOut();
  assert.equal(saved(), null);
  assert.deepEqual(signedOut, ['user']);
});
