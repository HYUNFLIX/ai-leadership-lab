# 관리자 화면 공통 틀·밝은 테마(2단계) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 관리자 화면 세 개(강의 이력·고객사·방문자)가 로그인·상단 메뉴·알림·색상을 한 벌로 함께 쓰고 모두 밝은 테마로 보이게 하며, 고객사 화면에 삭제 되돌리기·목록 내보내기·한국시간 D-day를 넣는다.

**Architecture:** `js/admin-shell.js` 한 파일이 두 층으로 나뉜다. 안쪽 `createSession`은 토큰·인증 서버·API 호출만 다루고 DOM을 몰라서 `node:test`로 시험한다. 바깥쪽은 상단 메뉴·로그인 화면·알림을 그리고 `window.AilabAdmin`을 내놓는다. 색·버튼·입력칸은 `css/admin.css`로 모으고, 각 화면은 자기 배치와 데이터 코드만 남긴다. 고객사 화면의 날짜·CSV 계산은 `js/crm-utils.js`로 빼서 단위 테스트한다.

**Tech Stack:** 정적 HTML/CSS/JS(빌드 없음), `node:test`, 화면 검증은 `puppeteer-core` + 가짜 API·가짜 인증 서버.

설계 문서: `docs/superpowers/specs/2026-11-12-admin-screens-design.md` (2단계 절)

## Global Constraints

- 프레임워크·빌드 단계·새 외부 라이브러리를 넣지 않는다. 백엔드(`aws/`)는 건드리지 않는다.
- 토큰 저장 위치는 `localStorage['ailab_tokens']`, 형식은 `{ idToken, refreshToken, exp }` 그대로다. 홈페이지 방문 집계(`js/track.js`)가 이 값으로 관리자를 구분한다.
- 인증은 지금과 같은 Cognito `USER_PASSWORD_AUTH`이고 주소·클라이언트 id를 바꾸지 않는다: `https://cognito-idp.ap-northeast-2.amazonaws.com/`, `7dpeoqp3n1870th6u6qbsj09mu`, API `https://tnibst6km5.execute-api.ap-northeast-2.amazonaws.com/prod`.
- 세 화면 모두 밝은 테마 하나다. `prefers-color-scheme` 블록을 두지 않는다. AI 비서 패널의 어두운 색은 그대로 둔다.
- 화면에 넣는 값은 모두 이스케이프하거나 `textContent`로 넣는다. 동적으로 만드는 요소는 `data-*` 속성과 이벤트 위임으로 동작한다(인라인 `onclick`에 값을 넣지 않는다).
- 기존 기능을 유지한다. 강의 이력: 등록·수정·복제·삭제 되돌리기·필터·정렬·요약 줄·월별 추이·Excel·JSON 내보내기와 가져오기·모바일 카드 목록. 고객사: 추가·수정·상태 필터·검색·강의 이력에서 가져오기. 방문자: 기간 전환·막대·순위. AI 비서 패널과 `ailab:data-changed` 수신.
- 실제 관리자 계정의 비밀번호는 어디에도 입력하지 않는다. 화면 검증은 가짜 토큰·가짜 데이터·가짜 인증 서버로만 한다. 실제 강의·고객 데이터를 조회하지 않는다.
- 테스트 명령(저장소 루트): `node --test "js/test/*.test.mjs"` 와 `node --test "aws/lambda/test/*.test.mjs"`.
- 작업 브랜치는 `feat/admin-shell`. 커밋 메시지는 한국어 conventional commits이고 마지막 줄에 `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- `git push`는 사용자가 지시할 때만 한다. 이번 단계는 정적 파일만 바뀌므로 AWS 배포가 없다.
- 작업 트리의 `.claude/`와 `프로필_김현_*.pptx`는 커밋하지 않는다.

## 설계와 달라지는 점

설계 문서를 코드와 맞춰 보며 정한 것이다. Task 7에서 설계 문서에도 적는다.

| 항목 | 설계 | 이 계획 | 이유 |
|---|---|---|---|
| 공통 CSS의 "표" | `css/admin.css`에 포함 | 옮기지 않음 | 강의 표(고정 열·카드 변환)와 방문자 순위 표는 구조가 달라 함께 쓸 규칙이 없다 |
| 강의 화면의 "AWS 연결됨" 표시 | 언급 없음 | 없앤다 | 공통 상단 메뉴에 자리가 없고, 불러오기 실패는 이미 알림으로 알린다 |
| 로그아웃 | 언급 없음 | 토큰을 지우고 페이지를 새로 연다 | 메모리와 화면에 남은 데이터를 한 번에 비운다. 세션 만료 때는 새로 열지 않고 로그인 화면만 덮어 입력하던 내용을 살린다 |
| `ready(callback)` | 로그인된 뒤 호출 | 로그인될 때마다 호출 | 세션 만료 뒤 다시 로그인하면 데이터를 다시 불러와야 한다 |
| 고객사 계산 코드 | 화면 안 | `js/crm-utils.js` | 한국시간 D-day와 CSV를 단위 테스트하려고 |
| CSV 값 | 언급 없음 | `=`·`+`·`-`·`@`로 시작하거나 0으로 시작하는 숫자는 앞에 탭을 붙인다 | Excel이 수식으로 읽거나 전화번호 앞자리 0을 지우는 것을 막는다 |

## File Structure

| 파일 | 상태 | 책임 |
|---|---|---|
| `js/crm-utils.js` | 새로 만듦 | 순수 계산: 한국시간 오늘, 남은 날 수, 고객 목록 CSV |
| `js/test/crm-utils.test.mjs` | 새로 만듦 | 위 계산의 단위 테스트 |
| `js/admin-shell.js` | 새로 만듦 | `createSession`(토큰·인증·API) + 화면 부분(상단 메뉴·로그인·알림) → `window.AilabAdmin` |
| `js/test/admin-shell.test.mjs` | 새로 만듦 | `createSession`의 단위 테스트 |
| `css/admin.css` | 새로 만듦 | 색·글꼴 변수, 기본 스타일, 버튼, 카드, 입력칸, 상단 메뉴, 로그인 화면, 알림 |
| `crm/visitors.html` | 다시 씀 | 방문자 화면의 배치와 그리기. 인증 코드 없음 |
| `lectures.html` | 수정 | 자체 헤더·로그인·토큰·알림 코드와 공통 CSS를 지우고 공통 틀을 쓴다 |
| `crm/index.html` | 다시 씀 | 고객사 화면. 밝은 테마, 삭제 되돌리기, CSV 내보내기, 한국시간 D-day |
| `js/assistant-panel.js` | 수정 | 자체 토큰 코드를 지우고 `AilabAdmin.api`를 쓴다 |
| `docs/superpowers/specs/2026-11-12-admin-screens-design.md` | 수정 | 달라진 점 기록 |

`<!-- file: 경로 -->` 표시 바로 아래 코드 블록은 그 파일의 **전체 내용**이다.
`<!-- scratch: 이름 -->` 표시 아래 코드 블록은 저장소 밖 임시 폴더에 두는 검증 스크립트다.

화면이 공통 틀을 쓰는 방법(Task 3~6이 모두 따른다):

```html
<link rel="stylesheet" href="/css/admin.css">
<script src="/js/admin-shell.js" data-page="lectures | clients | visitors" defer></script>
...
<div class="admin-main"> 화면 본문 </div>
<script>
  // 공통 틀은 defer라 이 스크립트보다 늦게 실행된다. AilabAdmin은 DOMContentLoaded 뒤에만 쓴다.
  document.addEventListener('DOMContentLoaded', function () { AilabAdmin.ready(loadData); });
</script>
```

---

### Task 1: 고객사 계산 모듈

**Files:**
- Create: `js/crm-utils.js`
- Test: `js/test/crm-utils.test.mjs`

**Interfaces:**
- Consumes: 없음
- Produces: 브라우저에서는 `window.CrmUtils`, Node에서는 `require('../crm-utils.js')`
  - `kstToday(now?: number): string` — 한국시간 기준 `'YYYY-MM-DD'`. `now`는 밀리초(생략하면 현재)
  - `daysUntil(dateStr: string, today: string): number | null` — `today`에서 `dateStr`까지 남은 날 수(지났으면 음수). 둘 중 하나라도 `YYYY-MM-DD`가 아니면 `null`
  - `clientsCsv(clients: object[], options?: { statusLabel(status): string, lectureCount(companyName): number }): string` — 머리글 한 줄 + 고객당 한 줄, 줄 끝은 `\r\n`, BOM 없음

- [ ] **Step 1: 실패하는 테스트 작성**

<!-- file: js/test/crm-utils.test.mjs -->
```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { kstToday, daysUntil, clientsCsv } = createRequire(import.meta.url)('../crm-utils.js');

test('kstToday: 한국시간 자정에 날짜가 바뀐다', () => {
  assert.equal(kstToday(Date.UTC(2026, 10, 24, 14, 59)), '2026-11-24'); // 한국시간 23:59
  assert.equal(kstToday(Date.UTC(2026, 10, 24, 15, 0)), '2026-11-25');  // 한국시간 00:00
  assert.match(kstToday(), /^\d{4}-\d{2}-\d{2}$/);
});

test('daysUntil: 남은 날 수, 지났으면 음수, 형식이 아니면 null', () => {
  assert.equal(daysUntil('2026-11-25', '2026-11-25'), 0);
  assert.equal(daysUntil('2026-12-01', '2026-11-25'), 6);
  assert.equal(daysUntil('2026-11-20', '2026-11-25'), -5);
  assert.equal(daysUntil('2027-01-01', '2026-12-31'), 1);
  assert.equal(daysUntil('2028-03-01', '2028-02-28'), 2); // 윤년
  assert.equal(daysUntil('', '2026-11-25'), null);
  assert.equal(daysUntil(undefined, '2026-11-25'), null);
  assert.equal(daysUntil('11/25', '2026-11-25'), null);
  assert.equal(daysUntil('2026-11-25', ''), null);
});

test('clientsCsv: 머리글, 따옴표·쉼표·줄바꿈, 수식과 앞자리 0 보호', () => {
  const clients = [
    { companyName: '가나전자', status: 'contract', contactName: '김담당', contactTitle: '팀장', contactPhone: '010-1234-5678',
      contactEmail: 'kim@example.com', followUpDate: '2026-12-01', interests: ['AI 리더십', '코칭'], memo: '메모, "따옴표"\n둘째 줄' },
    { companyName: '=SUM(A1)', status: 'lead', contactPhone: '01012345678', memo: '- 항목' },
  ];
  const csv = clientsCsv(clients, {
    statusLabel: (s) => ({ contract: '계약완료', lead: '잠재고객' }[s]),
    lectureCount: (name) => (name === '가나전자' ? 3 : 0),
  });
  assert.equal(csv, [
    '회사명,상태,담당자,직책,전화번호,이메일,다음 연락일,관심 주제,강의 건수,메모',
    '가나전자,계약완료,김담당,팀장,010-1234-5678,kim@example.com,2026-12-01,"AI 리더십, 코칭",3,"메모, ""따옴표""\n둘째 줄"',
    '"\t=SUM(A1)",잠재고객,,,"\t01012345678",,,,0,"\t- 항목"',
    '',
  ].join('\r\n'));
});

test('clientsCsv: 옵션 없이도 동작하고 빈 목록은 머리글만 낸다', () => {
  assert.equal(clientsCsv([]), '회사명,상태,담당자,직책,전화번호,이메일,다음 연락일,관심 주제,강의 건수,메모\r\n');
  assert.equal(clientsCsv([{ companyName: '가', status: 'lead' }]).split('\r\n')[1], '가,lead,,,,,,,0,');
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test "js/test/crm-utils.test.mjs"`
Expected: FAIL — `Cannot find module '../crm-utils.js'`

- [ ] **Step 3: 구현**

<!-- file: js/crm-utils.js -->
```js
/* 고객사 화면의 순수 계산 — 한국시간 날짜, 팔로업까지 남은 날, 목록 CSV. DOM을 건드리지 않는다.
 * 브라우저: window.CrmUtils / Node 테스트: require(...)
 */
(function (root) {
  var DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var CSV_HEADER = ['회사명', '상태', '담당자', '직책', '전화번호', '이메일', '다음 연락일', '관심 주제', '강의 건수', '메모'];

  // 한국시간(UTC+9) 기준 오늘 'YYYY-MM-DD'
  function kstToday(now) {
    var ms = now === undefined ? Date.now() : now;
    return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }

  // today에서 dateStr까지 남은 날 수(지났으면 음수). 날짜 형식이 아니면 null
  function daysUntil(dateStr, today) {
    var a = DATE_RE.exec(dateStr || '');
    var b = DATE_RE.exec(today || '');
    if (!a || !b) return null;
    return Math.round((Date.UTC(+a[1], a[2] - 1, +a[3]) - Date.UTC(+b[1], b[2] - 1, +b[3])) / 86400000);
  }

  // Excel이 수식으로 읽는 값(= + - @ 로 시작)과 앞자리 0을 지우는 값(0으로 시작하는 숫자)은
  // 앞에 탭을 붙여 글자로 읽히게 한다
  function csvCell(value) {
    var s = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@]/.test(s) || /^0\d+$/.test(s)) s = '\t' + s;
    return /[",\r\n\t]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  // 고객 목록 → CSV 글자(BOM 없음). 상태 이름과 강의 건수는 화면이 함수로 넘겨준다
  function clientsCsv(clients, options) {
    var opts = options || {};
    var statusLabel = opts.statusLabel || function (status) { return status || ''; };
    var lectureCount = opts.lectureCount || function () { return 0; };
    var rows = [CSV_HEADER].concat(clients.map(function (c) {
      return [c.companyName, statusLabel(c.status), c.contactName, c.contactTitle, c.contactPhone, c.contactEmail,
        c.followUpDate, (c.interests || []).join(', '), lectureCount(c.companyName), c.memo];
    }));
    return rows.map(function (row) { return row.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }

  var api = { kstToday: kstToday, daysUntil: daysUntil, clientsCsv: clientsCsv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CrmUtils = api;
})(typeof window !== 'undefined' ? window : this);
```

- [ ] **Step 4: 통과 확인**

Run: `node --test "js/test/*.test.mjs"`
Expected: `# pass 17`, `# fail 0` (기존 13 + 새 4)

- [ ] **Step 5: 커밋**

```bash
git add js/crm-utils.js js/test/crm-utils.test.mjs
git commit -m "feat(crm): 한국시간 날짜·남은 날 수·목록 CSV 계산 모듈

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 2: 공통 틀의 세션 부분(토큰·인증·API)

**Files:**
- Create: `js/admin-shell.js` (이 태스크에서는 `createSession`까지. 화면 부분은 Task 3)
- Test: `js/test/admin-shell.test.mjs`

**Interfaces:**
- Consumes: 없음
- Produces: Node에서 `require('../admin-shell.js')` → `{ createSession }`
  - `createSession({ fetch, storage, now?, onSignedOut? })` → `{ getToken, user, signIn, signOut, api }`
    - `fetch(url, init)` — 브라우저 `fetch`와 같은 모양. `storage` — `getItem`·`setItem`·`removeItem`. `now()` — 밀리초. `onSignedOut(reason)` — `reason`은 `'user'`(직접 로그아웃) 또는 `'expired'`(토큰 없음·갱신 실패·401 반복)
    - `getToken(): Promise<string | null>` — 만료 60초 전이면 먼저 갱신한다. 갱신 실패면 토큰을 지우고 `null`
    - `user(): { email: string } | null`
    - `signIn(email, password, newPassword?): Promise<{ signedIn: true } | { needsNewPassword: true }>` — 실패하면 한국어 메시지의 `Error`
    - `signOut(reason = 'user'): void` — 토큰을 지우고 `onSignedOut(reason)`
    - `api(path, options?): Promise<object>` — 토큰과 `Content-Type: application/json`을 붙인다. 401이면 한 번 갱신하고 한 번만 다시 보낸다. 그래도 401이면 `signOut('expired')` 후 `status: 401`인 `Error`. 그 밖의 실패는 `message`가 서버의 `error`·`message` 또는 `'API 오류 <상태>'`, `status`가 상태 코드인 `Error`

- [ ] **Step 1: 실패하는 테스트 작성**

<!-- file: js/test/admin-shell.test.mjs -->
```js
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
```

- [ ] **Step 2: 실패 확인**

Run: `node --test "js/test/admin-shell.test.mjs"`
Expected: FAIL — `Cannot find module '../admin-shell.js'`

- [ ] **Step 3: 구현**

<!-- file: js/admin-shell.js -->
```js
/* 관리자 화면 공통 틀 — 로그인 화면, 토큰 관리, API 호출, 상단 메뉴, 알림.
 * 사용: <script src="/js/admin-shell.js" data-page="lectures | clients | visitors" defer></script>
 * 브라우저: window.AilabAdmin { ready, api, toast, signOut, user }
 * Node 테스트: require('../admin-shell.js') → { createSession }
 * 토큰은 localStorage 'ailab_tokens'에 { idToken, refreshToken, exp }로 둔다.
 * 홈페이지 방문 집계(js/track.js)가 이 값으로 관리자를 구분하므로 위치와 형식을 바꾸지 않는다.
 */
(function (root) {
  var API_URL = 'https://tnibst6km5.execute-api.ap-northeast-2.amazonaws.com/prod';
  var COGNITO_URL = 'https://cognito-idp.ap-northeast-2.amazonaws.com/';
  var CLIENT_ID = '7dpeoqp3n1870th6u6qbsj09mu';
  var TOKEN_KEY = 'ailab_tokens';
  var REFRESH_MARGIN_MS = 60000;

  function parseJwt(token) {
    try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); }
    catch (e) { return {}; }
  }

  function httpError(message, status) {
    var err = new Error(message);
    err.status = status;
    return err;
  }

  function signInError(err) {
    var type = (err && err.__type) || '';
    if (type.indexOf('NotAuthorized') !== -1) return new Error('이메일 또는 비밀번호가 올바르지 않습니다.');
    if (type.indexOf('InvalidPassword') !== -1) return new Error('비밀번호 정책에 맞지 않습니다. (10자 이상, 소문자·숫자 포함)');
    return new Error('로그인 실패: ' + ((err && err.message) || type || '알 수 없는 오류'));
  }

  // ================ 세션: 토큰·인증 서버·API 호출 (DOM을 모른다) ================
  // deps: { fetch, storage, now?, onSignedOut?(reason) } — reason은 'user' 또는 'expired'
  function createSession(deps) {
    var fetchFn = deps.fetch;
    var storage = deps.storage;
    var now = deps.now || Date.now;
    var onSignedOut = deps.onSignedOut || function () {};
    var refreshing = null;

    function loadTokens() { try { return JSON.parse(storage.getItem(TOKEN_KEY)); } catch (e) { return null; } }
    function saveTokens(tokens) { storage.setItem(TOKEN_KEY, JSON.stringify(tokens)); }
    function clearTokens() { storage.removeItem(TOKEN_KEY); }

    async function cognito(target, body) {
      var res = await fetchFn(COGNITO_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-amz-json-1.1', 'X-Amz-Target': 'AWSCognitoIdentityProviderService.' + target },
        body: JSON.stringify(body),
      });
      var data = await res.json();
      if (!res.ok) throw data;
      return data;
    }

    async function doRefresh() {
      var tokens = loadTokens();
      if (!tokens || !tokens.refreshToken) return false;
      try {
        var out = await cognito('InitiateAuth', { AuthFlow: 'REFRESH_TOKEN_AUTH', ClientId: CLIENT_ID, AuthParameters: { REFRESH_TOKEN: tokens.refreshToken } });
        var idToken = out.AuthenticationResult.IdToken;
        saveTokens({ idToken: idToken, refreshToken: tokens.refreshToken, exp: parseJwt(idToken).exp });
        return true;
      } catch (e) {
        clearTokens();
        return false;
      }
    }

    // 동시에 여러 호출이 갱신을 원해도 인증 서버에는 한 번만 묻는다
    function refresh() {
      if (!refreshing) refreshing = doRefresh().then(function (ok) { refreshing = null; return ok; });
      return refreshing;
    }

    async function getToken() {
      var tokens = loadTokens();
      if (!tokens || !tokens.idToken) return null;
      if (tokens.exp && tokens.exp * 1000 < now() + REFRESH_MARGIN_MS) {
        if (!await refresh()) return null;
        tokens = loadTokens();
      }
      return tokens.idToken;
    }

    function user() {
      var tokens = loadTokens();
      if (!tokens || !tokens.idToken) return null;
      return { email: parseJwt(tokens.idToken).email || '' };
    }

    // 첫 로그인(NEW_PASSWORD_REQUIRED)이면 newPassword 없이는 { needsNewPassword: true }를 돌려준다
    async function signIn(email, password, newPassword) {
      var out;
      try {
        out = await cognito('InitiateAuth', { AuthFlow: 'USER_PASSWORD_AUTH', ClientId: CLIENT_ID, AuthParameters: { USERNAME: email, PASSWORD: password } });
        if (out.ChallengeName === 'NEW_PASSWORD_REQUIRED') {
          if (!newPassword) return { needsNewPassword: true };
          out = await cognito('RespondToAuthChallenge', {
            ClientId: CLIENT_ID, ChallengeName: 'NEW_PASSWORD_REQUIRED', Session: out.Session,
            ChallengeResponses: { USERNAME: email, NEW_PASSWORD: newPassword },
          });
        }
      } catch (err) {
        throw signInError(err);
      }
      if (!out.AuthenticationResult) throw new Error('로그인 실패: 지원하지 않는 인증 단계입니다.');
      var idToken = out.AuthenticationResult.IdToken;
      saveTokens({ idToken: idToken, refreshToken: out.AuthenticationResult.RefreshToken, exp: parseJwt(idToken).exp });
      return { signedIn: true };
    }

    function signOut(reason) {
      clearTokens();
      onSignedOut(reason || 'user');
    }

    function send(path, options, token) {
      return fetchFn(API_URL + path, Object.assign({}, options, {
        headers: Object.assign({ 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token }, options.headers || {}),
      }));
    }

    // 401이면 한 번 갱신하고 한 번만 다시 보낸다. 그래도 401이면 로그아웃 처리한다
    async function api(path, options) {
      options = options || {};
      var token = await getToken();
      if (!token) { signOut('expired'); throw httpError('로그인이 필요합니다', 401); }
      var res = await send(path, options, token);
      if (res.status === 401) {
        if (await refresh()) res = await send(path, options, loadTokens().idToken);
        if (res.status === 401) { signOut('expired'); throw httpError('세션이 만료되었습니다', 401); }
      }
      var data = {};
      try { data = await res.json(); } catch (e) { /* 본문 없음 */ }
      if (!res.ok) throw httpError(data.error || data.message || ('API 오류 ' + res.status), res.status);
      return data;
    }

    return { getToken: getToken, user: user, signIn: signIn, signOut: signOut, api: api };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { createSession: createSession };
  else root.AilabAdminCore = { createSession: createSession };
})(typeof window !== 'undefined' ? window : this);
```

- [ ] **Step 4: 통과 확인**

Run: `node --test "js/test/*.test.mjs"`
Expected: `# pass 32`, `# fail 0` (17 + 새 15)

- [ ] **Step 5: 커밋**

```bash
git add js/admin-shell.js js/test/admin-shell.test.mjs
git commit -m "feat(admin): 공통 틀의 세션 부분(토큰 갱신·로그인·API 호출)

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 3: 공통 스타일, 공통 틀의 화면 부분, 방문자 화면 이전

방문자 화면이 가장 작아서 공통 틀을 처음 붙이는 화면으로 쓴다. 로그인 흐름 검증도 이 화면에서 한다.

**Files:**
- Create: `css/admin.css`
- Modify: `js/admin-shell.js` (마지막 세 줄을 화면 부분으로 바꾼다)
- Modify: `crm/visitors.html` (전체 교체)

**Interfaces:**
- Consumes: Task 2의 `createSession`
- Produces:
  - `window.AilabAdmin`
    - `ready(callback)` — 로그인될 때마다(이미 로그인돼 있으면 즉시) `callback()`을 부른다
    - `api(path, options?)` — Task 2의 `api`
    - `toast(message, { type = 'success' | 'error', actionLabel?, onAction?, duration = 3000 }?)` — 닫는 함수를 돌려준다
    - `signOut()` — 토큰을 지우고 페이지를 새로 연다
    - `user` — `{ email }` 또는 `null`
  - 공통 틀이 그리는 요소: `header.admin-header`(`body`의 첫 자식) 안에 `.admin-nav a`(현재 화면에 `aria-current="page"`), `.admin-email`, `.admin-logout`, `.admin-menu-toggle`, `#adminMenu`. `#loginScreen.admin-login` 안에 `#loginEmail`, `#loginPassword`, `#loginNewPassword`, `#loginBtn`, `#loginError`, `.admin-login-sub`. `.admin-toasts` 안에 `.admin-toast`, `.admin-toast-action`
  - 로그인돼 있으면 `body`에 `admin-in` 클래스가 붙고, 그때만 `.admin-header`와 `.admin-main`이 보인다
  - CSS 변수: `--primary`, `--primary-dark`, `--secondary`, `--success`, `--warning`, `--danger`, `--info`, `--text-primary`, `--text-secondary`, `--text-muted`, `--bg-primary`, `--bg-secondary`, `--bg-tertiary`, `--border-color`, `--shadow`, `--shadow-lg`, `--font-primary`, `--radius`, `--radius-lg`, 그리고 공통 틀이 넣는 `--admin-header-height`
  - CSS 클래스: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.btn-sm`, `.card`, `.form-grid`, `.form-group`(`.full-width`), `.form-label`, `.form-control`
  - 검증 도구 `lib.mjs`: `ROOT`, `ORIGIN`, `wait`, `makeTokens`, `launch`, `reporter`, `openPage`

- [ ] **Step 1: 공통 스타일 작성**

버튼과 입력칸 규칙은 `lectures.html`에 있던 것을 그대로 옮긴 것이다(Task 4에서 `lectures.html` 쪽을 지운다).

<!-- file: css/admin.css -->
```css
/* 관리자 화면 공통 스타일 — 강의 이력 · 고객사 · 방문자
 * 밝은 테마 하나로 고정한다. 기기의 다크 모드 설정을 따라가지 않는다.
 * 상단 메뉴·로그인 화면·알림의 마크업은 /js/admin-shell.js가 그린다.
 */

/* ================ 변수 ================ */
:root {
    color-scheme: light;

    --primary: #6366f1;
    --primary-dark: #4f46e5;
    --secondary: #a855f7;
    --success: #10b981;
    --warning: #f59e0b;
    --danger: #ef4444;
    --info: #3b82f6;

    --text-primary: #1e293b;
    --text-secondary: #64748b;
    --text-muted: #94a3b8;

    --bg-primary: #ffffff;
    --bg-secondary: #f8fafc;
    --bg-tertiary: #f1f5f9;

    --border-color: #e2e8f0;
    --shadow: 0 1px 3px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06);
    --shadow-lg: 0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05);

    --font-primary: 'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif;
    --radius: 0.5rem;
    --radius-lg: 0.75rem;
}

/* ================ 기본 ================ */
*, *::before, *::after {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
}

body {
    font-family: var(--font-primary);
    background: var(--bg-secondary);
    color: var(--text-primary);
    line-height: 1.6;
    min-height: 100vh;
    word-break: keep-all;
    overflow-wrap: anywhere;
}

button {
    font-family: inherit;
}

[hidden] {
    display: none !important;
}

/* 본문은 로그인된 뒤에만 보인다(공통 틀이 body에 admin-in을 붙인다) */
.admin-main {
    display: none;
}

.admin-in .admin-main {
    display: block;
}

/* ================ 상단 메뉴 ================ */
.admin-header {
    display: none;
    position: sticky;
    top: 0;
    z-index: 100;
    padding: 0.75rem 2rem;
    background: var(--bg-primary);
    border-bottom: 1px solid var(--border-color);
}

.admin-in .admin-header {
    display: block;
}

.admin-header-inner {
    max-width: 1400px;
    margin: 0 auto;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
}

.admin-brand {
    font-size: 1.125rem;
    font-weight: 700;
    color: var(--text-primary);
    text-decoration: none;
    white-space: nowrap;
}

.admin-brand span {
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
}

.admin-menu {
    display: flex;
    align-items: center;
    gap: 1.5rem;
    min-width: 0;
}

.admin-nav {
    display: flex;
    gap: 0.25rem;
}

.admin-nav a {
    padding: 0.5rem 0.875rem;
    border-radius: var(--radius);
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-secondary);
    text-decoration: none;
    white-space: nowrap;
}

.admin-nav a:hover {
    background: var(--bg-tertiary);
    color: var(--text-primary);
}

.admin-nav a[aria-current="page"] {
    background: rgba(99, 102, 241, 0.1);
    color: var(--primary-dark);
    font-weight: 600;
}

.admin-user {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
}

.admin-email {
    font-size: 0.8125rem;
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.admin-logout {
    padding: 0.5rem 1rem;
    font-size: 0.75rem;
    background: transparent;
    border: 1px solid var(--border-color);
    border-radius: var(--radius);
    color: var(--text-secondary);
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.2s;
}

.admin-logout:hover {
    background: var(--bg-tertiary);
    color: var(--danger);
    border-color: var(--danger);
}

/* 768px 이하에서만 보이는 메뉴 버튼 */
.admin-menu-toggle {
    display: none;
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--border-color);
    border-radius: var(--radius);
    background: var(--bg-primary);
    color: var(--text-primary);
    cursor: pointer;
}

/* ================ 버튼 ================ */
.btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.625rem 1.25rem;
    border-radius: var(--radius);
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    border: none;
    transition: all 0.2s;
    text-decoration: none;
    white-space: nowrap;
}

.btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

.btn-primary {
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    color: white;
}

.btn-primary:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);
}

.btn-secondary {
    background: var(--bg-tertiary);
    color: var(--text-primary);
    border: 1px solid var(--border-color);
}

.btn-secondary:hover:not(:disabled) {
    background: var(--border-color);
}

.btn-danger {
    background: var(--danger);
    color: white;
}

.btn-sm {
    padding: 0.375rem 0.75rem;
    font-size: 0.75rem;
}

/* ================ 카드 ================ */
.card {
    padding: 1.25rem;
    background: var(--bg-primary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow);
}

/* ================ 입력칸 ================ */
.form-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
}

.form-group {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
}

.form-group.full-width {
    grid-column: 1 / -1;
}

.form-label {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-secondary);
}

.form-control {
    padding: 0.625rem 0.875rem;
    border: 1px solid var(--border-color);
    border-radius: var(--radius);
    font-size: 0.875rem;
    font-family: inherit;
    background: var(--bg-primary);
    color: var(--text-primary);
    transition: border-color 0.2s, box-shadow 0.2s;
}

.form-control:focus {
    outline: none;
    border-color: var(--primary);
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

.form-control::placeholder {
    color: var(--text-muted);
}

select.form-control {
    cursor: pointer;
}

textarea.form-control {
    resize: vertical;
    min-height: 80px;
}

/* ================ 로그인 화면 ================ */
.admin-login {
    position: fixed;
    inset: 0;
    z-index: 10000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
    background: var(--bg-secondary);
}

.admin-login-box {
    width: 100%;
    max-width: 400px;
    padding: 2.5rem;
    text-align: center;
    background: var(--bg-primary);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
}

.admin-login-box .admin-brand {
    display: block;
    font-size: 1.5rem;
    margin-bottom: 0.375rem;
}

.admin-login-sub {
    margin-bottom: 1.75rem;
    font-size: 0.875rem;
    color: var(--text-secondary);
}

.admin-login-form {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
}

.admin-login-form .form-control {
    width: 100%;
    padding: 0.8rem 1rem;
    font-size: 1rem;
}

.admin-login-form .btn {
    justify-content: center;
    padding: 0.875rem;
    font-size: 0.9375rem;
    font-weight: 600;
}

.admin-login-error {
    margin-top: 1rem;
    padding: 0.75rem;
    border-radius: var(--radius);
    background: rgba(239, 68, 68, 0.1);
    color: #b91c1c;
    font-size: 0.875rem;
}

.admin-login-note {
    margin-top: 1.5rem;
    font-size: 0.75rem;
    color: var(--text-secondary);
}

/* ================ 알림 ================ */
.admin-toasts {
    position: fixed;
    /* 오른쪽 아래의 AI 비서 버튼(56px) 위에 띄워 알림의 버튼이 가려지지 않게 한다 */
    bottom: 5.75rem;
    right: 1.5rem;
    z-index: 9500;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    max-width: calc(100vw - 2rem);
}

.admin-toast {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.875rem 1.25rem;
    border: 1px solid var(--border-color);
    border-left: 4px solid var(--success);
    border-radius: var(--radius);
    background: var(--bg-primary);
    color: var(--text-primary);
    font-size: 0.875rem;
    box-shadow: var(--shadow-lg);
    animation: admin-toast-in 0.3s ease;
    transition: opacity 0.3s;
}

.admin-toast.error {
    border-left-color: var(--danger);
}

.admin-toast.leaving {
    opacity: 0;
}

.admin-toast-action {
    margin-left: 0.5rem;
    padding: 0.25rem 0.625rem;
    border: 1px solid var(--border-color);
    border-radius: var(--radius);
    background: var(--bg-secondary);
    color: var(--primary-dark);
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
}

.admin-toast-action:hover {
    background: var(--bg-tertiary);
}

@keyframes admin-toast-in {
    from { transform: translateX(100%); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
}

/* ================ 좁은 화면 ================ */
@media (max-width: 768px) {
    .admin-header {
        padding: 0.625rem 1rem;
    }

    .admin-menu-toggle {
        display: flex;
    }

    /* 메뉴 버튼으로 펼치는 패널 */
    .admin-menu {
        display: none;
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        flex-direction: column;
        align-items: stretch;
        gap: 0.5rem;
        padding: 0.75rem 1rem 1rem;
        background: var(--bg-primary);
        border-bottom: 1px solid var(--border-color);
        box-shadow: var(--shadow-lg);
    }

    .admin-menu.open {
        display: flex;
    }

    .admin-nav {
        flex-direction: column;
    }

    .admin-nav a {
        display: flex;
        align-items: center;
        min-height: 44px;
    }

    .admin-user {
        justify-content: space-between;
        padding-top: 0.75rem;
        border-top: 1px solid var(--border-color);
    }

    .admin-logout {
        min-height: 40px;
    }

    .admin-login-box {
        padding: 2rem 1.5rem;
    }

    .admin-toasts {
        left: 1rem;
        right: 1rem;
    }
}

/* ================ 인쇄 ================ */
@media print {
    .admin-header, .admin-login, .admin-toasts {
        display: none !important;
    }
}
```

- [ ] **Step 2: 공통 틀의 화면 부분 추가**

`js/admin-shell.js`의 마지막 세 줄

```js
  if (typeof module !== 'undefined' && module.exports) module.exports = { createSession: createSession };
  else root.AilabAdminCore = { createSession: createSession };
})(typeof window !== 'undefined' ? window : this);
```

을 아래로 바꾼다.

```js
  if (typeof module !== 'undefined' && module.exports) { module.exports = { createSession: createSession }; return; }

  // ================ 화면: 상단 메뉴·로그인 화면·알림 ================
  var PAGES = [
    { key: 'lectures', label: '강의 이력', href: '/lectures.html', title: '강의 이력 관리' },
    { key: 'clients', label: '고객사', href: '/crm/', title: '고객사 관리' },
    { key: 'visitors', label: '방문자', href: '/crm/visitors.html', title: '방문자 통계' },
  ];
  var pageKey = (document.currentScript && document.currentScript.getAttribute('data-page')) || '';
  var currentPage = PAGES.filter(function (p) { return p.key === pageKey; })[0];
  var callbacks = [];
  var signedIn = false;

  var session = createSession({
    fetch: function (url, init) { return window.fetch(url, init); },
    storage: window.localStorage,
    onSignedOut: handleSignedOut,
  });

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function brand(tag) {
    var node = el(tag, 'admin-brand');
    node.appendChild(el('span', '', 'AI'));
    node.appendChild(document.createTextNode(' Leadership Lab'));
    return node;
  }

  // ── 상단 메뉴 ──
  var header = el('header', 'admin-header');
  var headerInner = el('div', 'admin-header-inner');
  var home = brand('a');
  home.href = '/';
  var menuToggle = el('button', 'admin-menu-toggle');
  menuToggle.type = 'button';
  menuToggle.setAttribute('aria-controls', 'adminMenu');
  menuToggle.innerHTML = '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14"/></svg>';
  var menu = el('div', 'admin-menu');
  menu.id = 'adminMenu';
  var nav = el('nav', 'admin-nav');
  nav.setAttribute('aria-label', '관리자 메뉴');
  PAGES.forEach(function (p) {
    var link = el('a', '', p.label);
    link.href = p.href;
    if (p.key === pageKey) link.setAttribute('aria-current', 'page');
    nav.appendChild(link);
  });
  var userBox = el('div', 'admin-user');
  var emailEl = el('span', 'admin-email');
  var logoutBtn = el('button', 'admin-logout', '로그아웃');
  logoutBtn.type = 'button';
  userBox.appendChild(emailEl);
  userBox.appendChild(logoutBtn);
  menu.appendChild(nav);
  menu.appendChild(userBox);
  headerInner.appendChild(home);
  headerInner.appendChild(menuToggle);
  headerInner.appendChild(menu);
  header.appendChild(headerInner);

  function setMenuOpen(open) {
    menu.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  }
  setMenuOpen(false);
  menuToggle.addEventListener('click', function (e) {
    e.stopPropagation();
    setMenuOpen(!menu.classList.contains('open'));
  });
  // 메뉴 항목을 누르거나 바깥을 누르면 닫는다
  menu.addEventListener('click', function (e) { if (e.target.closest('a, button')) setMenuOpen(false); });
  document.addEventListener('click', function (e) { if (!menu.contains(e.target)) setMenuOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenuOpen(false); });
  logoutBtn.addEventListener('click', function () { session.signOut('user'); });

  // 표 머리글 고정 같은 화면별 배치가 상단 메뉴 높이를 쓸 수 있게 한다
  function syncHeaderHeight() {
    document.documentElement.style.setProperty('--admin-header-height', header.offsetHeight + 'px');
  }
  window.addEventListener('resize', syncHeaderHeight);

  // ── 로그인 화면 ──
  function loginInput(id, type, placeholder, autocomplete) {
    var node = el('input', 'form-control');
    node.id = id;
    node.type = type;
    node.placeholder = placeholder;
    node.setAttribute('aria-label', placeholder);
    node.setAttribute('autocomplete', autocomplete);
    return node;
  }
  var login = el('div', 'admin-login');
  login.id = 'loginScreen';
  login.hidden = true;
  var loginBox = el('div', 'admin-login-box');
  var loginForm = el('form', 'admin-login-form');
  var emailInput = loginInput('loginEmail', 'email', '이메일', 'username');
  emailInput.required = true;
  var passwordInput = loginInput('loginPassword', 'password', '비밀번호', 'current-password');
  passwordInput.required = true;
  var newPasswordInput = loginInput('loginNewPassword', 'password', '새 비밀번호 (10자 이상, 소문자·숫자 포함)', 'new-password');
  newPasswordInput.hidden = true;
  var loginBtn = el('button', 'btn btn-primary', '로그인');
  loginBtn.id = 'loginBtn';
  loginBtn.type = 'submit';
  var loginError = el('div', 'admin-login-error');
  loginError.id = 'loginError';
  loginError.setAttribute('role', 'alert');
  loginError.hidden = true;
  loginForm.appendChild(emailInput);
  loginForm.appendChild(passwordInput);
  loginForm.appendChild(newPasswordInput);
  loginForm.appendChild(loginBtn);
  loginBox.appendChild(brand('div'));
  loginBox.appendChild(el('p', 'admin-login-sub', currentPage ? currentPage.title : '관리자'));
  loginBox.appendChild(loginForm);
  loginBox.appendChild(loginError);
  loginBox.appendChild(el('p', 'admin-login-note', '허가된 관리자만 접근할 수 있습니다.'));
  login.appendChild(loginBox);

  function setLoginError(message) {
    loginError.textContent = message || '';
    loginError.hidden = !message;
  }

  function showLogin(message) {
    signedIn = false;
    document.body.classList.remove('admin-in');
    setMenuOpen(false);
    passwordInput.value = '';
    login.hidden = false;
    setLoginError(message);
    (emailInput.value ? passwordInput : emailInput).focus();
  }

  function run(callback) {
    try {
      var result = callback();
      if (result && typeof result.catch === 'function') result.catch(function (e) { console.error(e); });
    } catch (e) {
      console.error(e);
    }
  }

  // 로그인된 상태로 들어간다: 본문을 보이고 화면들이 데이터를 불러오게 한다
  function enter() {
    signedIn = true;
    login.hidden = true;
    setLoginError('');
    var user = session.user();
    emailEl.textContent = user ? user.email : '';
    document.body.classList.add('admin-in');
    syncHeaderHeight();
    callbacks.forEach(run);
  }

  // 직접 로그아웃하면 페이지를 새로 열어 화면과 메모리의 데이터를 비운다.
  // 세션 만료면 로그인 화면만 덮어서, 다시 로그인하면 하던 일을 이어 가게 한다.
  function handleSignedOut(reason) {
    if (reason === 'user') { window.location.reload(); return; }
    showLogin('세션이 만료되었습니다. 다시 로그인해 주세요.');
  }

  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    setLoginError('');
    loginBtn.disabled = true;
    try {
      var result = await session.signIn(emailInput.value.trim(), passwordInput.value, newPasswordInput.hidden ? '' : newPasswordInput.value);
      if (result.needsNewPassword) {
        newPasswordInput.hidden = false;
        newPasswordInput.required = true;
        setLoginError('첫 로그인입니다. 새 비밀번호를 입력하고 다시 로그인을 누르세요.');
        newPasswordInput.focus();
        return;
      }
      newPasswordInput.hidden = true;
      newPasswordInput.required = false;
      newPasswordInput.value = '';
      passwordInput.value = '';
      enter();
    } catch (err) {
      setLoginError(err.message);
    } finally {
      loginBtn.disabled = false;
    }
  });

  // ── 알림 ──
  var toasts = el('div', 'admin-toasts');

  // options.actionLabel을 주면 버튼이 붙고, 누르면 onAction을 부른다. 닫는 함수를 돌려준다
  function toast(message, options) {
    options = options || {};
    var isError = options.type === 'error';
    var node = el('div', 'admin-toast' + (isError ? ' error' : ''));
    node.setAttribute('role', isError ? 'alert' : 'status');
    node.appendChild(el('span', '', message));
    var timer = null;
    function close() {
      clearTimeout(timer);
      node.classList.add('leaving');
      setTimeout(function () { node.remove(); }, 300);
    }
    if (options.actionLabel) {
      var button = el('button', 'admin-toast-action', options.actionLabel);
      button.type = 'button';
      button.addEventListener('click', function () { close(); if (options.onAction) options.onAction(); });
      node.appendChild(button);
    }
    toasts.appendChild(node);
    timer = setTimeout(close, options.duration || 3000);
    return close;
  }

  // ── 붙이기와 시작 ──
  document.body.insertBefore(header, document.body.firstChild);
  document.body.appendChild(login);
  document.body.appendChild(toasts);

  root.AilabAdmin = {
    // 로그인될 때마다(이미 로그인돼 있으면 즉시) 부른다. 각 화면은 여기서 데이터를 불러온다
    ready: function (callback) { callbacks.push(callback); if (signedIn) run(callback); },
    api: session.api,
    toast: toast,
    signOut: function () { session.signOut('user'); },
    get user() { return signedIn ? session.user() : null; },
  };

  session.getToken().then(function (token) {
    if (token) enter();
    else showLogin('');
  });
})(typeof window !== 'undefined' ? window : this);
```

- [ ] **Step 3: 단위 테스트가 그대로 통과하는지 확인**

Run: `node --test "js/test/*.test.mjs"`
Expected: `# pass 32`, `# fail 0` (Node에서는 `return`으로 화면 부분에 들어가지 않는다)

- [ ] **Step 4: 방문자 화면을 공통 틀로 교체**

그리기 코드(`renderTiles`·`renderChart`·`renderRank`)는 색상 값 말고는 그대로다. 로그인 화면·상단 메뉴 마크업과 토큰·인증 코드가 빠진다.

<!-- file: crm/visitors.html -->
```html
<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>방문자 통계 - AI Leadership Lab</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/pretendard.min.css">
<link rel="stylesheet" href="/css/admin.css">
<script src="/js/admin-shell.js" data-page="visitors" defer></script>
<style>
  /* 색·카드·상단 메뉴·로그인은 /css/admin.css. 여기는 이 화면만의 배치 */
  .wrap{max-width:1200px;margin:0 auto;padding:1.6rem 1.5rem 5rem;}
  @media(max-width:600px){.wrap{padding:1.2rem 1rem 4rem;}}

  .head{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:1.2rem;flex-wrap:wrap;}
  .head h1{font-size:1.25rem;font-weight:800;}
  .range{display:flex;gap:.3rem;padding:.25rem;border-radius:10px;background:var(--bg-tertiary);border:1px solid var(--border-color);}
  .range button{padding:.4rem .85rem;border-radius:7px;border:none;background:none;color:var(--text-secondary);font-size:.82rem;font-weight:600;cursor:pointer;}
  .range button.on{background:var(--bg-primary);color:var(--primary-dark);box-shadow:var(--shadow);}

  /* ── 요약 타일 ── */
  .tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:.8rem;margin-bottom:1.2rem;}
  @media(max-width:760px){.tiles{grid-template-columns:repeat(2,1fr);}}
  .tile{padding:1rem 1.1rem;border-radius:var(--radius-lg);background:var(--bg-primary);border:1px solid var(--border-color);box-shadow:var(--shadow);}
  .tile .l{font-size:.78rem;color:var(--text-secondary);}
  .tile .n{font-size:1.7rem;font-weight:800;line-height:1.25;font-variant-numeric:tabular-nums;}
  .tile .s{font-size:.74rem;color:var(--text-secondary);}

  /* ── 카드 ── */
  .card{margin-bottom:1.2rem;}
  .card h2{font-size:.95rem;font-weight:700;margin-bottom:.2rem;}
  .card .sub{font-size:.76rem;color:var(--text-secondary);margin-bottom:.9rem;}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:1.2rem;}
  @media(max-width:860px){.grid2{grid-template-columns:1fr;}}
  .grid2 .card{margin-bottom:0;min-width:0;}

  /* ── 막대 차트 ── */
  .chart{position:relative;}
  .chart svg{display:block;width:100%;height:220px;overflow:visible;}
  .chart .grid line{stroke:var(--border-color);}
  .chart .axis text{fill:var(--text-secondary);font-size:11px;}
  .chart .bar{fill:var(--primary);pointer-events:none;}
  .chart .hit:hover + .bar{fill:var(--primary-dark);}
  .tip{position:absolute;pointer-events:none;transform:translate(-50%,-100%);background:var(--text-primary);color:#fff;
    border-radius:8px;padding:.45rem .7rem;font-size:.78rem;white-space:nowrap;opacity:0;transition:opacity .1s;}
  .tip.show{opacity:1;}
  .tip b{display:block;font-size:.74rem;color:#cbd5e1;font-weight:600;}

  /* ── 순위 표 ── */
  .rank{width:100%;border-collapse:collapse;font-size:.85rem;}
  .rank td{padding:.45rem 0;border-bottom:1px dashed var(--border-color);vertical-align:middle;}
  .rank td.name{max-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-right:.8rem;}
  .rank td.num{width:4.5rem;text-align:right;font-variant-numeric:tabular-nums;font-weight:600;}
  .rank .bg{height:4px;border-radius:2px;background:rgba(99,102,241,.45);margin-top:.25rem;}
  .empty{padding:1.5rem 0;text-align:center;color:var(--text-secondary);font-size:.85rem;}

  details.table{margin-top:.8rem;font-size:.8rem;color:var(--text-secondary);}
  details.table summary{cursor:pointer;}
  details.table table{width:100%;border-collapse:collapse;margin-top:.5rem;}
  details.table th,details.table td{padding:.3rem .4rem;text-align:right;border-bottom:1px solid var(--border-color);font-variant-numeric:tabular-nums;}
  details.table th:first-child,details.table td:first-child{text-align:left;}
  .note{font-size:.76rem;color:var(--text-secondary);line-height:1.7;}
</style>
</head>
<body>

<!-- 상단 메뉴와 로그인 화면은 /js/admin-shell.js가 그린다 -->
<div class="admin-main">
  <div class="wrap">
    <div class="head">
      <h1>홈페이지 방문자</h1>
      <div class="range" id="range">
        <button data-days="7">7일</button>
        <button data-days="30" class="on">30일</button>
        <button data-days="90">90일</button>
      </div>
    </div>

    <div class="tiles" id="tiles"></div>

    <div class="card">
      <h2>일별 방문자</h2>
      <p class="sub">하루에 처음 들어온 사람 수 · 막대에 마우스를 올리면 자세히 보여요</p>
      <div class="chart" id="chart"></div>
      <details class="table"><summary>표로 보기</summary><div id="dailyTable"></div></details>
    </div>

    <div class="grid2">
      <div class="card">
        <h2>어디서 왔나</h2>
        <p class="sub">방문 세션 기준 · 검색·SNS·직접 방문</p>
        <div id="refs"></div>
      </div>
      <div class="card">
        <h2>많이 본 페이지</h2>
        <p class="sub">페이지뷰 기준</p>
        <div id="pages"></div>
      </div>
    </div>

    <p class="note" style="margin-top:1.2rem;">
      * 쿠키나 개인을 알아볼 수 있는 정보는 저장하지 않고 날짜별 숫자만 셉니다. 검색엔진 로봇과 이 관리자 계정으로 로그인한 브라우저의 방문은 빠집니다.<br>
      * 집계는 2026년 10월부터 시작되었습니다.
    </p>
  </div>
</div>

<script>
  // 유입처 도메인 → 읽기 쉬운 이름
  const SOURCE_NAMES = [
    [/naver\.com$/, '네이버'], [/google\./, '구글'], [/daum\.net$|kakao\.com$/, '다음·카카오'],
    [/bing\.com$/, '빙'], [/facebook\.com$|fb\.com$/, '페이스북'], [/instagram\.com$/, '인스타그램'],
    [/linkedin\.com$|lnkd\.in$/, '링크드인'], [/youtube\.com$/, '유튜브'], [/t\.co$|x\.com$|twitter\.com$/, 'X(트위터)'],
    [/chatgpt\.com$|openai\.com$/, 'ChatGPT'], [/claude\.ai$/, 'Claude'], [/perplexity\.ai$/, 'Perplexity'],
  ];

  let days = 30;
  let lastDaily = null;

  // ================ 렌더 ================
  function esc(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
  const fmt = n => (n || 0).toLocaleString('ko-KR');
  const sum = (arr, k) => arr.reduce((a, r) => a + (r[k] || 0), 0);
  function sourceName(s) {
    if (!s || s === '(직접 방문)') return '직접 방문 · 북마크';
    const hit = SOURCE_NAMES.find(([re]) => re.test(s));
    return hit ? hit[1] : s;
  }
  function shortDate(d) { const [, m, dd] = d.split('-'); return `${+m}/${+dd}`; }
  function weekday(d) { return '일월화수목금토'[new Date(d + 'T00:00:00+09:00').getDay()]; }

  function renderTiles(daily) {
    const today = daily[daily.length - 1] || {};
    const uv = sum(daily, 'uv'), pv = sum(daily, 'pv'), ss = sum(daily, 'ss');
    document.getElementById('tiles').innerHTML = [
      ['오늘 방문자', fmt(today.uv), `페이지뷰 ${fmt(today.pv)}`],
      [`${days}일 방문자`, fmt(uv), `하루 평균 ${fmt(Math.round(uv / days))}명`],
      [`${days}일 페이지뷰`, fmt(pv), `방문당 ${ss ? (pv / ss).toFixed(1) : '0'}쪽`],
      [`${days}일 방문 횟수`, fmt(ss), '같은 사람의 재방문 포함'],
    ].map(([l, n, s]) => `<div class="tile"><div class="l">${l}</div><div class="n">${n}</div><div class="s">${s}</div></div>`).join('');
  }

  function renderChart(daily) {
    const el = document.getElementById('chart');
    const W = el.clientWidth || 1000, H = 220, padL = 34, padB = 24, padT = 8;
    const max = Math.max(4, ...daily.map(r => r.uv));
    const step = Math.pow(10, Math.floor(Math.log10(max)));
    const tick = [1, 2, 5, 10].map(m => m * step).find(t => max / t <= 4);
    const top = Math.ceil(max / tick) * tick;
    const y = v => padT + (H - padT - padB) * (1 - v / top);
    const slot = (W - padL) / daily.length;
    const bw = Math.max(2, Math.min(28, slot - 2));
    const r = Math.min(4, bw / 2);
    // 날짜 눈금은 최대 10개, 좁은 화면에서는 겹치지 않을 만큼만(눈금당 약 48px)
    const maxLabels = Math.max(2, Math.min(10, Math.floor((W - padL) / 48)));
    const labelEvery = Math.ceil(daily.length / maxLabels);

    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="일별 방문자 막대 차트">`;
    s += '<g class="grid axis">';
    for (let v = 0; v <= top; v += tick) {
      s += `<line x1="${padL}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${padL - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    }
    s += '</g><g class="axis">';
    daily.forEach((d, i) => {
      if ((daily.length - 1 - i) % labelEvery === 0) s += `<text x="${padL + slot * i + slot / 2}" y="${H - 6}" text-anchor="middle">${shortDate(d.date)}</text>`;
    });
    s += '</g>';
    daily.forEach((d, i) => {
      const x = padL + slot * i + (slot - bw) / 2, yt = y(d.uv), base = y(0), h = base - yt;
      // 위쪽 모서리만 둥근 막대 (바닥선에 붙음)
      const path = h <= 0 ? '' : h < r
        ? `M${x},${base}V${yt}H${x + bw}V${base}Z`
        : `M${x},${base}V${yt + r}Q${x},${yt} ${x + r},${yt}H${x + bw - r}Q${x + bw},${yt} ${x + bw},${yt + r}V${base}Z`;
      s += `<rect class="hit" data-i="${i}" x="${padL + slot * i}" y="${padT}" width="${slot}" height="${H - padT - padB}" fill="transparent"/>`;
      s += `<path class="bar" d="${path}"/>`;
    });
    s += '</svg><div class="tip" id="tip"></div>';
    el.innerHTML = s;

    const tip = document.getElementById('tip');
    el.querySelectorAll('.hit').forEach(h => {
      h.addEventListener('mouseenter', () => {
        const d = daily[+h.dataset.i];
        const box = el.getBoundingClientRect(), hb = h.getBoundingClientRect();
        tip.innerHTML = `<b>${shortDate(d.date)} (${weekday(d.date)})</b>방문자 ${fmt(d.uv)}명 · 페이지뷰 ${fmt(d.pv)}`;
        tip.style.left = Math.min(Math.max(hb.left - box.left + hb.width / 2, 70), box.width - 70) + 'px';
        tip.style.top = (y(d.uv) - 6) + 'px';
        tip.classList.add('show');
      });
      h.addEventListener('mouseleave', () => tip.classList.remove('show'));
    });

    document.getElementById('dailyTable').innerHTML =
      '<table><tr><th>날짜</th><th>방문자</th><th>방문 횟수</th><th>페이지뷰</th></tr>' +
      daily.slice().reverse().map(d => `<tr><td>${d.date} (${weekday(d.date)})</td><td>${fmt(d.uv)}</td><td>${fmt(d.ss)}</td><td>${fmt(d.pv)}</td></tr>`).join('') +
      '</table>';
  }

  function renderRank(elId, obj, nameFn) {
    // 같은 이름(예: m.search.naver.com·search.naver.com → 네이버)은 합친다
    const merged = {};
    Object.entries(obj).forEach(([k, n]) => { const name = nameFn(k); merged[name] = (merged[name] || 0) + n; });
    const rows = Object.entries(merged).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const el = document.getElementById(elId);
    if (!rows.length) { el.innerHTML = '<div class="empty">아직 기록이 없습니다.</div>'; return; }
    const max = rows[0][1];
    el.innerHTML = '<table class="rank">' + rows.map(([k, n]) =>
      `<tr><td class="name" title="${esc(k)}">${esc(k)}<div class="bg" style="width:${(n / max * 100).toFixed(1)}%"></div></td><td class="num">${fmt(n)}</td></tr>`
    ).join('') + '</table>';
  }

  function pageName(p) {
    if (p === '/' || p === '/index.html') return '메인 홈페이지';
    return p;
  }

  async function load() {
    try {
      const data = await AilabAdmin.api('/analytics?days=' + days);
      renderTiles(data.daily);
      lastDaily = data.daily;
      renderChart(data.daily);
      renderRank('refs', data.refs, sourceName);
      renderRank('pages', data.pages, pageName);
    } catch (e) {
      document.getElementById('tiles').innerHTML = `<div class="empty" style="grid-column:1/-1">불러오기 실패: ${esc(e.message)}</div>`;
    }
  }

  document.getElementById('range').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    days = +b.dataset.days;
    document.querySelectorAll('#range button').forEach(x => x.classList.toggle('on', x === b));
    load();
  });

  let resizeTimer;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => lastDaily && renderChart(lastDaily), 150); });

  // 로그인된 뒤(다시 로그인한 뒤에도) 통계를 불러온다
  document.addEventListener('DOMContentLoaded', () => { AilabAdmin.ready(load); });
</script>
</body>
</html>
```

- [ ] **Step 5: 검증 도구 준비(저장소 밖 임시 폴더)**

임시 폴더는 OneDrive 밖에 둔다(세션의 scratchpad). 이후 태스크의 검증 스크립트도 같은 폴더에 둔다.

```bash
cd "<임시 폴더>" && npm init -y && npm install puppeteer-core
```

Expected: `added ... packages`

`lib.mjs`는 저장소 파일을 가짜 주소 `http://admin.test`로 내보내고(그래서 `/css/admin.css` 같은 절대 경로가 그대로 동작한다), API와 인증 서버로 가는 요청을 가로채 스크립트가 준 응답을 돌려준다. 실제 서버에는 아무것도 보내지 않는다.

<!-- scratch: lib.mjs -->
```js
// 화면 검증 공통 도구. 사용: node <스크립트>.mjs "<저장소 루트 절대 경로>"
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const ROOT = process.argv[2];
if (!ROOT) { console.error('사용법: node <스크립트>.mjs "<저장소 루트 절대 경로>"'); process.exit(2); }
export const ORIGIN = 'http://admin.test';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const XLSX_STUB = 'window.XLSX={utils:{book_new:()=>({}),json_to_sheet:(rows)=>{window.__xlsRows=rows;return {}},book_append_sheet(){}},writeFile(wb,name){window.__xlsName=name}};';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
// 가짜 토큰(서명 없음). expiresIn이 음수면 이미 만료된 토큰
export function makeTokens({ expiresIn = 3600, email = 'admin@example.com', refreshToken = 'fake-refresh' } = {}) {
  const exp = Math.floor(Date.now() / 1000) + expiresIn;
  return { idToken: `${b64({ alg: 'none' })}.${b64({ email, exp })}.x`, refreshToken, exp };
}

export function launch() {
  return puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--hide-scrollbars'] });
}

export function reporter() {
  let failures = 0, count = 0;
  const check = (name, ok, extra) => { count++; if (!ok) failures++; console.log(ok ? 'OK  ' : 'FAIL', name, ok || extra === undefined ? '' : JSON.stringify(extra)); };
  const done = () => { console.log(failures ? `\n실패 ${failures}건 / ${count}항목` : `\n모두 통과 (${count}항목)`); process.exitCode = failures ? 1 : 0; };
  return { check, done };
}

// api(call)과 cognito(call)은 { status = 200, body = {} }를 돌려준다.
// 아무것도 돌려주지 않으면 api는 404, cognito는 연결 실패로 처리한다.
//   api call: { method, path('/prod' 뒤), query('?days=7' 꼴), body, auth(Authorization 값) }
//   cognito call: { target('InitiateAuth' 등), body }
// tokens를 주면 첫 방문 때만 localStorage에 넣는다(로그아웃 뒤 새로 열릴 때 다시 넣지 않는다).
export async function openPage(browser, { url, viewport = { width: 1440, height: 900 }, tokens = null, api = () => null, cognito = () => null, darkMode = false, init = null }) {
  // 페이지마다 저장소(localStorage)를 따로 쓴다. 앞 시나리오의 토큰이 다음 시나리오로 새지 않게 한다
  const page = await (await browser.createBrowserContext()).newPage();
  const ctx = { page, errors: [], dialogs: [], acceptDialogs: false, apiCalls: [], cognitoCalls: [] };
  await page.setViewport(viewport);
  if (darkMode) await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  page.on('pageerror', (e) => ctx.errors.push(String(e)));
  page.on('dialog', async (d) => { ctx.dialogs.push(d.message()); if (ctx.acceptDialogs) await d.accept(); else await d.dismiss(); });
  await page.setRequestInterception(true);
  page.on('request', async (r) => {
    try {
      const u = new URL(r.url());
      const method = r.method();
      const json = ({ status = 200, body = {} }) => r.respond({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) });
      const remote = u.hostname.includes('execute-api') ? 'api' : u.hostname.includes('cognito-idp') ? 'cognito' : null;
      if (remote && method === 'OPTIONS') return await r.respond({ status: 204, headers: CORS });
      if (remote === 'api') {
        const call = { method, path: u.pathname.replace(/^\/prod/, ''), query: u.search, body: r.postData() ? JSON.parse(r.postData()) : undefined, auth: r.headers().authorization || '' };
        ctx.apiCalls.push(call);
        return await json((await api(call)) || { status: 404, body: { error: '가짜 API에 없는 경로: ' + method + ' ' + call.path } });
      }
      if (remote === 'cognito') {
        const call = { target: (r.headers()['x-amz-target'] || '').split('.')[1], body: JSON.parse(r.postData() || '{}') };
        ctx.cognitoCalls.push(call);
        const out = await cognito(call);
        return out ? await json(out) : await r.abort();
      }
      if (u.origin === ORIGIN) {
        let rel = decodeURIComponent(u.pathname);
        if (rel.endsWith('/')) rel += 'index.html';
        const file = path.join(ROOT, rel);
        try { return await r.respond({ status: 200, contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: await readFile(file) }); }
        catch (e) { return await r.respond({ status: 404, contentType: 'text/plain', body: 'not found' }); }
      }
      if (u.hostname === 'cdn.sheetjs.com') return await r.respond({ status: 200, contentType: 'application/javascript', body: XLSX_STUB });
      return await r.continue();
    } catch (e) {
      ctx.errors.push('검증 도구: ' + e.message);
      try { await r.abort(); } catch (ignored) { /* 이미 응답함 */ }
    }
  });
  await page.evaluateOnNewDocument((t) => {
    if (!t || sessionStorage.getItem('__seeded')) return;
    localStorage.setItem('ailab_tokens', JSON.stringify(t));
    sessionStorage.setItem('__seeded', '1');
  }, tokens);
  if (init) await page.evaluateOnNewDocument(init);
  await page.goto(ORIGIN + url, { waitUntil: 'load' });
  await wait(1200);
  return ctx;
}

export const shown = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; }, sel);
export const text = (page, sel) => page.evaluate((s) => (document.querySelector(s) || {}).textContent || '', sel);
export const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
export const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
```

- [ ] **Step 6: 공통 틀 검증 스크립트 작성**

로그인 흐름 여섯 가지(성공, 비밀번호 오류, 첫 비밀번호 설정, 만료된 토큰 갱신, 갱신 실패, 401 한 번 재시도)와 방문자 화면의 기능을 본다. 셋째 인자로 화면 목록을 준다. 이 태스크에서는 `visitors`만 준다(강의 이력·고객사는 아직 공통 틀을 쓰지 않는다).

비밀번호 칸에 넣는 값은 가짜 인증 서버용 시험 값이다.

<!-- scratch: shell-check.mjs -->
```js
import { wait, makeTokens, launch, reporter, openPage, shown, text, noOverflow, MOBILE } from './lib.mjs';

const PAGES = {
  visitors: { url: '/crm/visitors.html', label: '방문자', title: '방문자 통계' },
  lectures: { url: '/lectures.html', label: '강의 이력', title: '강의 이력 관리' },
  clients: { url: '/crm/', label: '고객사', title: '고객사 관리' },
};
const pageKeys = (process.argv[3] || 'visitors,lectures,clients').split(',');
const { check, done } = reporter();
const browser = await launch();

// 전부 가상 데이터
const day = (i) => new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10);
const analytics = (days) => ({
  days,
  daily: Array.from({ length: days }, (_, i) => ({ date: day(i), uv: 3 + (i % 5), pv: 9 + (i % 7), ss: 4 + (i % 5) })),
  pages: { '/': 120 },
  refs: { 'search.naver.com': 30, 'm.search.naver.com': 12, '(직접 방문)': 50, 'google.com': 9 },
  devices: {},
});
const apiOk = ({ method, path, query }) => {
  if (method !== 'GET') return null;
  if (path === '/analytics') return { body: analytics(Number(new URLSearchParams(query).get('days')) || 30) };
  if (path === '/lectures' || path === '/clients') return { body: { items: [] } };
  return null;
};
const fresh = makeTokens({ expiresIn: 7200 });
const authOk = { body: { AuthenticationResult: { IdToken: fresh.idToken, RefreshToken: 'new-refresh' } } };
const refreshOk = { body: { AuthenticationResult: { IdToken: fresh.idToken } } };
const wrong = { status: 400, body: { __type: 'NotAuthorizedException', message: 'Incorrect username or password.' } };
const unauthorized = { status: 401, body: { message: 'Unauthorized' } };

const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ailab_tokens')));
const tiles = (page) => page.evaluate(() => document.querySelectorAll('#tiles .tile').length);
async function submitLogin(page, email, password, newPassword) {
  await page.$eval('#loginEmail', (e, v) => { e.value = v; }, email);
  await page.$eval('#loginPassword', (e, v) => { e.value = v; }, password);
  if (newPassword) await page.$eval('#loginNewPassword', (e, v) => { e.value = v; }, newPassword);
  await page.click('#loginBtn');
  await wait(900);
}

// ───────── 로그인 흐름 (방문자 화면에서) ─────────
{
  let mode = 'wrong';
  const s = await openPage(browser, { url: PAGES.visitors.url, api: apiOk, cognito: ({ target }) => {
    if (mode === 'wrong') return wrong;
    if (mode === 'challenge') return target === 'RespondToAuthChallenge' ? authOk : { body: { ChallengeName: 'NEW_PASSWORD_REQUIRED', Session: 'sess-1' } };
    return authOk;
  } });
  const { page } = s;
  check('토큰이 없으면 로그인 화면만 보이고 API를 부르지 않는다', await shown(page, '#loginScreen') && !(await shown(page, '.admin-header')) && !(await shown(page, '.admin-main')) && s.apiCalls.length === 0);
  check('로그인 화면에 화면 이름이 보인다', await text(page, '.admin-login-sub') === '방문자 통계');

  await submitLogin(page, 'admin@example.com', 'wrong-pass-1');
  check('비밀번호 오류: 안내가 보이고 토큰을 저장하지 않는다', await text(page, '#loginError') === '이메일 또는 비밀번호가 올바르지 않습니다.' && await shown(page, '#loginError') && await shown(page, '#loginScreen') && await stored(page) === null, await text(page, '#loginError'));

  mode = 'challenge';
  await submitLogin(page, 'admin@example.com', 'temp-pass-1');
  check('첫 로그인: 새 비밀번호 칸이 나타난다', await shown(page, '#loginNewPassword') && (await text(page, '#loginError')).includes('새 비밀번호') && await shown(page, '#loginScreen'));
  await submitLogin(page, 'admin@example.com', 'temp-pass-1', 'new-pass-12345');
  const last = s.cognitoCalls.at(-1);
  check('첫 로그인: 새 비밀번호로 응답한다', last.target === 'RespondToAuthChallenge' && last.body.Session === 'sess-1' && last.body.ChallengeResponses.NEW_PASSWORD === 'new-pass-12345' && last.body.ChallengeResponses.USERNAME === 'admin@example.com', last);
  const saved = await stored(page);
  check('로그인되면 토큰을 기존 형식으로 저장한다', !!saved && saved.idToken === fresh.idToken && saved.refreshToken === 'new-refresh' && saved.exp === fresh.exp && Object.keys(saved).sort().join() === 'exp,idToken,refreshToken', saved);
  check('로그인되면 본문이 열리고 데이터를 불러온다', !(await shown(page, '#loginScreen')) && await shown(page, '.admin-header') && await shown(page, '.admin-main') && await tiles(page) === 4);
  check('API 호출에 토큰이 붙는다', s.apiCalls.at(-1).auth === 'Bearer ' + fresh.idToken, s.apiCalls.at(-1));
  check('상단 메뉴: 세 화면 링크와 현재 화면 표시', await page.evaluate(() => [...document.querySelectorAll('.admin-nav a')].map((a) => a.getAttribute('href')).join()) === '/lectures.html,/crm/,/crm/visitors.html' && await text(page, '.admin-nav a[aria-current="page"]') === '방문자');
  check('상단 메뉴: 이메일이 보인다', await text(page, '.admin-email') === 'admin@example.com' && await page.evaluate(() => window.AilabAdmin.user.email) === 'admin@example.com');

  await page.evaluate(() => {
    window.__undone = 0;
    window.AilabAdmin.toast('삭제했습니다.', { actionLabel: '되돌리기', duration: 8000, onAction: () => { window.__undone++; } });
    window.AilabAdmin.toast('<b>실패</b>', { type: 'error' });
  });
  check('알림: 글자 그대로 보이고 버튼이 붙는다', await page.evaluate(() => { const t = [...document.querySelectorAll('.admin-toast')]; return t.length === 2 && t[0].querySelector('.admin-toast-action').textContent === '되돌리기' && t[1].querySelector('span').textContent === '<b>실패</b>' && t[1].getAttribute('role') === 'alert' && !t[1].querySelector('b'); }));
  await wait(400);                                  // 등장 애니메이션(0.3초)이 끝난 뒤 누른다
  await page.click('.admin-toast-action');
  await wait(500);
  check('알림: 버튼을 누르면 동작하고 닫힌다', await page.evaluate(() => window.__undone === 1 && document.querySelectorAll('.admin-toast-action').length === 0));

  check('방문자: 막대 30개, 유입처를 이름으로 합친다', await page.evaluate(() => document.querySelectorAll('#chart .bar').length === 30 && [...document.querySelectorAll('#refs tr')].some((tr) => tr.textContent.includes('네이버') && tr.querySelector('.num').textContent === '42')));
  await page.click('#range button[data-days="7"]');
  await wait(700);
  check('방문자: 기간을 바꾸면 다시 불러온다', s.apiCalls.at(-1).query === '?days=7' && await page.evaluate(() => document.querySelectorAll('#chart .bar').length) === 7, s.apiCalls.at(-1));

  mode = 'ok';
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('.admin-logout')]);
  await wait(900);
  check('로그아웃: 토큰을 지우고 로그인 화면으로 돌아간다', await stored(page) === null && await shown(page, '#loginScreen') && !(await shown(page, '.admin-main')) && await tiles(page) === 0);
  await submitLogin(page, 'admin@example.com', 'test-pass-1');
  check('로그인 성공', !(await shown(page, '#loginScreen')) && s.cognitoCalls.at(-1).body.AuthFlow === 'USER_PASSWORD_AUTH' && await tiles(page) === 4);
  check('오류·확인 창 없음(로그인 흐름)', s.errors.length === 0 && s.dialogs.length === 0, s.errors.concat(s.dialogs));
  await page.close();
}

// ───────── 토큰 갱신과 401 ─────────
{
  const s = await openPage(browser, { url: PAGES.visitors.url, tokens: makeTokens({ expiresIn: -10 }), api: apiOk, cognito: () => refreshOk });
  const saved = await stored(s.page);
  check('만료된 토큰: 갱신해서 그대로 들어간다', s.cognitoCalls.length === 1 && s.cognitoCalls[0].body.AuthFlow === 'REFRESH_TOKEN_AUTH' && s.cognitoCalls[0].body.AuthParameters.REFRESH_TOKEN === 'fake-refresh' && !(await shown(s.page, '#loginScreen')) && saved.idToken === fresh.idToken && saved.refreshToken === 'fake-refresh' && s.apiCalls.at(-1).auth === 'Bearer ' + fresh.idToken, s.cognitoCalls);
  await s.page.close();
}
{
  const s = await openPage(browser, { url: PAGES.visitors.url, tokens: makeTokens({ expiresIn: -10 }), api: apiOk, cognito: () => wrong });
  check('갱신 실패: 로그인 화면이 뜨고 토큰을 지운다', await shown(s.page, '#loginScreen') && !(await shown(s.page, '.admin-main')) && await stored(s.page) === null && s.apiCalls.length === 0);
  await s.page.close();
}
{
  let n = 0;
  const s = await openPage(browser, { url: PAGES.visitors.url, tokens: makeTokens(), api: (c) => (c.path === '/analytics' && ++n === 1 ? unauthorized : apiOk(c)), cognito: () => refreshOk });
  check('401 한 번: 갱신 후 한 번만 다시 시도해 성공한다', n === 2 && s.cognitoCalls.length === 1 && !(await shown(s.page, '#loginScreen')) && await tiles(s.page) === 4, [n, s.cognitoCalls.length]);
  await s.page.close();
}
{
  let n = 0;
  const s = await openPage(browser, { url: PAGES.visitors.url, tokens: makeTokens(), api: () => { n++; return unauthorized; }, cognito: () => refreshOk });
  check('401이 계속되면: 두 번만 묻고 로그인 화면으로 보낸다', n === 2 && s.cognitoCalls.length === 1 && await shown(s.page, '#loginScreen') && await text(s.page, '#loginError') === '세션이 만료되었습니다. 다시 로그인해 주세요.' && await stored(s.page) === null, [n, await text(s.page, '#loginError')]);
  await s.page.close();
}

// ───────── 화면마다: 공통 메뉴, 밝은 테마, 모바일 ─────────
for (const key of pageKeys) {
  const p = PAGES[key];
  {
    const s = await openPage(browser, { url: p.url, tokens: makeTokens(), api: apiOk, darkMode: true });
    check(`${p.label}: 공통 상단 메뉴 하나와 현재 화면 표시`, await shown(s.page, '.admin-header') && await text(s.page, '.admin-nav a[aria-current="page"]') === p.label && await s.page.evaluate(() => document.querySelectorAll('.admin-header').length === 1 && !document.querySelector('.topbar, .header, .login-screen')));
    check(`${p.label}: PC가 다크 모드여도 밝은 테마`, await s.page.evaluate(() => { const c = getComputedStyle(document.body); return c.backgroundColor === 'rgb(248, 250, 252)' && c.color === 'rgb(30, 41, 59)'; }));
    check(`${p.label}: 가로 넘침·오류 없음(1440)`, await noOverflow(s.page) && s.errors.length === 0, s.errors);
    await s.page.screenshot({ path: `shell-${key}-desktop.jpg`, type: 'jpeg', quality: 70 });
    await s.page.close();
  }
  {
    const s = await openPage(browser, { url: p.url, viewport: MOBILE, tokens: makeTokens(), api: apiOk });
    check(`${p.label}: 모바일에서는 메뉴 버튼만 보인다`, await shown(s.page, '.admin-menu-toggle') && !(await shown(s.page, '#adminMenu')));
    await s.page.tap('.admin-menu-toggle');
    check(`${p.label}: 메뉴를 열면 화면 안에 링크와 로그아웃이 보인다`, await shown(s.page, '.admin-logout') && await s.page.evaluate(() => { const m = document.getElementById('adminMenu'); const r = m.getBoundingClientRect(); return m.classList.contains('open') && r.left >= 0 && r.right <= innerWidth + 0.5 && document.querySelector('.admin-menu-toggle').getAttribute('aria-expanded') === 'true'; }));
    await s.page.screenshot({ path: `shell-${key}-mobile.jpg`, type: 'jpeg', quality: 70 });
    await s.page.keyboard.press('Escape');
    check(`${p.label}: 모바일 가로 넘침·오류 없음`, await noOverflow(s.page) && s.errors.length === 0 && !(await shown(s.page, '#adminMenu')), s.errors);
    await s.page.close();
  }
  {
    const s = await openPage(browser, { url: p.url, api: apiOk });
    check(`${p.label}: 로그인 화면에 화면 이름과 새 비밀번호 칸이 준비돼 있다`, await shown(s.page, '#loginScreen') && await text(s.page, '.admin-login-sub') === p.title && await s.page.evaluate(() => !!document.getElementById('loginNewPassword') && document.getElementById('loginNewPassword').hidden) && s.apiCalls.length === 0);
    await s.page.close();
  }
}

await browser.close();
done();
```

- [ ] **Step 7: 실행**

Run: `node shell-check.mjs "<저장소 루트 절대 경로>" visitors`
Expected: 모든 줄이 `OK`, 마지막 줄 `모두 통과 (28항목)`

`shell-visitors-desktop.jpg`와 `shell-visitors-mobile.jpg`를 열어 밝은 테마의 배치가 깨지지 않았는지 눈으로 확인한다(상단 메뉴, 타일 4개, 막대, 순위 두 칸).

- [ ] **Step 8: 커밋**

```bash
git add css/admin.css js/admin-shell.js crm/visitors.html
git commit -m "feat(admin): 공통 스타일과 공통 틀(상단 메뉴·로그인·알림), 방문자 화면 이전

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 4: 강의 이력 화면을 공통 틀로

**Files:**
- Modify: `lectures.html`

**Interfaces:**
- Consumes: Task 3의 `/css/admin.css`(변수와 `.btn*`·`.form-*`), `window.AilabAdmin`(`ready`·`api`·`toast`), `--admin-header-height`, 검증 도구 `lib.mjs`
- Produces: `lectures.html` 안의 전역 함수 `api(path, opts)`와 `showToast(message, type, options)`는 이름과 인자를 그대로 두고 속만 공통 틀을 부른다. 그래서 이 파일의 나머지 코드(등록·수정·삭제·필터·내보내기)는 고치지 않는다

아래에서 "A 줄부터 B 줄 직전까지"는 A 줄을 포함하고 B 줄은 남긴다는 뜻이다. 기준이 되는 줄은 모두 파일 안에 한 번만 나온다. 줄 번호는 `main`(b07e7d7) 기준 참고용이다.

- [ ] **Step 1: `<head>`에 공통 파일 연결**

`    <style>` 줄(15행) 바로 앞에 넣는다.

```html
    <!-- 공통 스타일과 공통 틀(상단 메뉴·로그인·알림) -->
    <link rel="stylesheet" href="/css/admin.css">
    <script src="/js/admin-shell.js" data-page="lectures" defer></script>

```

- [ ] **Step 2: 공통으로 옮겨진 CSS 지우기**

| # | 지울 범위 | 내용 |
|---|---|---|
| 1 | `        /* ================ Variables ================ */`(16행)부터 `        /* 모바일 전용 정렬 선택 (표 머리글이 숨겨지므로 대체) — .filter-group보다 우선하도록 클래스 2개 */`(153행) 직전까지 | 변수, 다크 모드 블록, 기본 스타일, 헤더(`.header`·`.logo`·`.sync-status`·`.header-actions`·`.menu-toggle`) |
| 2 | `        /* ================ Buttons ================ */`(364행)부터 `        /* ================ Filters ================ */`(467행) 직전까지 | 버튼, 입력칸 |
| 3 | `        /* ================ Toast ================ */`(803행)부터 `        /* ================ Utilities ================ */`(1008행) 직전까지 | 알림, 로그인 화면, `.user-info`, `.btn-logout` |
| 4 | `            /* ---- 헤더: 메뉴 버튼으로 펼치는 패널 ---- */`(1097행)부터 `            /* ---- 강의 목록: 표 → 카드 ---- */`(1151행) 직전까지 | 모바일 헤더 |
| 5 | `        /* 아주 좁은 화면: 연결 상태는 점만 남긴다 */`(1279행)부터 `        /* ================ Print ================ */`(1290행) 직전까지 | 380px 연결 상태 |

1번을 지운 자리에(즉 `<style>` 바로 아래, `/* 모바일 전용 정렬 선택 …` 주석 앞에) 한 줄을 넣는다.

```css
        /* 색·기본 스타일·버튼·입력칸·상단 메뉴·로그인·알림은 /css/admin.css. 여기는 이 화면만의 배치 */

```

- [ ] **Step 3: 남은 CSS 두 군데 고치기**

표 머리글 고정 위치(575행). 공통 상단 메뉴 높이를 쓴다.

```css
                top: var(--header-height, 77px);
```

→

```css
                top: var(--admin-header-height, 65px);
```

인쇄 규칙(1292행).

```css
            .header, .section-header button, .actions, .modal-overlay, .toast-container {
```

→

```css
            .section-header button, .actions, .modal-overlay {
```

(`.admin-header`와 `.admin-toasts`는 `css/admin.css`의 인쇄 규칙이 숨긴다.)

- [ ] **Step 4: 로그인 화면·헤더 마크업 지우기**

`    <!-- Login Screen -->`(1309행)부터 `    <div class="container">`(1373행) 직전까지를 지우고 그 자리에 아래를 넣는다. 로딩 표시(`#loadingOverlay`)는 그대로 둔다.

```html
    <!-- 본문: 로그인된 뒤에만 보인다. 상단 메뉴와 로그인 화면은 /js/admin-shell.js가 그린다 -->
    <div id="mainContent" class="admin-main">

```

알림 영역 두 줄과 그 뒤의 빈 줄(1619~1621행)을 지운다.

```html
    <!-- Toast Container -->
    <div class="toast-container" id="toastContainer"></div>

```

- [ ] **Step 5: 첫 번째 스크립트 블록 교체**

`    <!-- AWS 인증·데이터 계층 (Cognito + API Gateway) -->`(1626행)부터 그 뒤 첫 `    </script>`(1911행)까지를 통째로 아래로 바꾼다. 토큰·인증·로그인 화면 코드와 `updateSyncStatus`가 빠지고, 데이터 불러오기와 CRUD는 그대로다.

```html
    <!-- 데이터 계층. 로그인·토큰·API 호출은 공통 틀(/js/admin-shell.js)이 맡는다 -->
    <script>
        // Global state
        let lectures = [];

        function api(path, opts) {
            return AilabAdmin.api(path, opts);
        }

        // ================ Data Load ================
        async function loadLectures() {
            try {
                const out = await api('/lectures');
                lectures = (out.items || []).sort(function(a, b) { return (b.date || '').localeCompare(a.date || ''); });
                hideLoading();
                updateYearFilter();
                selectDefaultYear();
                updateSuggestions();
                applyFilters();
            } catch (error) {
                console.error('Load error:', error);
                hideLoading();
                showToast('데이터 로드 오류: ' + error.message, 'error');
            }
        }

        // ================ CRUD Operations ================
        window.addLecture = async function(lectureData) {
            try {
                document.getElementById('saveEditBtn').disabled = true;
                await api('/lectures', { method: 'POST', body: JSON.stringify(lectureData) });
                showToast('강의가 등록되었습니다.', 'success');
                await loadLectures();
                return true;
            } catch (error) {
                console.error('Add error:', error);
                showToast('강의 등록 실패: ' + error.message, 'error');
                return false;
            } finally {
                document.getElementById('saveEditBtn').disabled = false;
            }
        };

        window.updateLecture = async function(id, lectureData) {
            try {
                document.getElementById('saveEditBtn').disabled = true;
                await api('/lectures/' + encodeURIComponent(id), { method: 'PUT', body: JSON.stringify(lectureData) });
                showToast('강의가 수정되었습니다.', 'success');
                await loadLectures();
                return true;
            } catch (error) {
                console.error('Update error:', error);
                showToast('강의 수정에 실패했습니다.', 'error');
                return false;
            } finally {
                document.getElementById('saveEditBtn').disabled = false;
            }
        };

        window.deleteLectureFromDB = async function(id) {
            try {
                await api('/lectures/' + encodeURIComponent(id), { method: 'DELETE' });
                await loadLectures();
                return true;
            } catch (error) {
                console.error('Delete error:', error);
                showToast('강의 삭제에 실패했습니다.', 'error');
                return false;
            }
        };

        window.importLecturesToDB = async function(lecturesData) {
            try {
                let added = 0;
                const existing = new Set(lectures.map(function(l) { return l.date + l.name + l.client; }));
                for (const lecture of lecturesData) {
                    const key = lecture.date + lecture.name + lecture.client;
                    if (!existing.has(key)) {
                        await api('/lectures', { method: 'POST', body: JSON.stringify(lecture) });
                        added++;
                    }
                }
                showToast(added + '개의 강의가 추가되었습니다.', 'success');
                await loadLectures();
                return added;
            } catch (error) {
                console.error('Import error:', error);
                showToast('가져오기에 실패했습니다.', 'error');
                return 0;
            }
        };

        // ================ Expose to global ================
        window.getLectures = function() { return lectures; };

        // 공통 틀은 defer라 이 스크립트보다 늦게 실행된다. 로그인된 뒤(다시 로그인한 뒤에도) 목록을 불러온다
        document.addEventListener('DOMContentLoaded', function() {
            AilabAdmin.ready(loadLectures);
        });
    </script>
```

- [ ] **Step 6: 두 번째 스크립트 블록에서 알림·헤더 코드 정리**

`showToast`. `        // 알림. options.actionLabel을 주면 버튼이 붙고, 누르면 onAction을 호출한다. 닫는 함수를 돌려준다.`(1952행)부터 `        // ================ Sorting & Filtering ================`(1987행) 직전까지를 아래로 바꾼다.

```js
        // 알림은 공통 틀이 그린다. options: { actionLabel, onAction, duration }. 닫는 함수를 돌려준다.
        function showToast(message, type = 'success', options = {}) {
            return AilabAdmin.toast(message, Object.assign({ type: type }, options));
        }

```

상단 메뉴 높이 맞추기. `        // 표 머리글 고정 위치 = 상단 메뉴 높이`(2643행)부터 `        // "더보기" 메뉴: 항목을 누르거나 바깥을 누르면 닫는다`(2652행) 직전까지를 지운다(공통 틀이 `--admin-header-height`를 넣는다).

모바일 헤더 메뉴. `        // ================ 모바일 헤더 메뉴 ================`(2658행)부터 그 즉시실행 함수의 끝 `        })();`(2684행)까지를 지운다. 바로 앞의 빈 줄도 함께 지워서 `"더보기"` 블록의 `});` 다음 줄이 `    </script>`가 되게 한다.

- [ ] **Step 7: 지운 것이 남아 있지 않은지 확인**

Run: `grep -c 'cognito-idp\|TOKEN_KEY\|signInCognito\|signOutUser\|syncStatus\|toastContainer\|prefers-color-scheme\|menuToggle\|header-actions\|headerActions\|(--header-height\|btn-google\|loginScreen' lectures.html`
Expected: `0`

Run: `grep -c 'href="/css/admin.css"\|src="/js/admin-shell.js"\|AilabAdmin.ready(loadLectures)\|class="admin-main"' lectures.html`
Expected: `4`

- [ ] **Step 8: 화면 검증 스크립트 작성**

1단계의 `lectures-check.mjs`(41항목)를 검증 도구 `lib.mjs`에 맞게 옮긴 것이다. 달라진 점: 가짜 주소로 띄운다, 상단 메뉴 선택자가 `.admin-header`, 되돌리기 버튼이 `.admin-toast-action`, 그리고 네 항목이 늘었다(45항목): 공통 틀 확인 둘, 설계가 그대로 동작해야 한다고 꼽은 정렬과 JSON 가져오기.

<!-- scratch: lectures-check.mjs -->
```js
import { writeFile } from 'node:fs/promises';
import { wait, makeTokens, launch, reporter, openPage, text, noOverflow, MOBILE } from './lib.mjs';

const THIS_YEAR = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 4);
const LAST_YEAR = String(Number(THIS_YEAR) - 1);

// 전부 가상 데이터
const co = ['가나전자', '다라중공업', '마바식품', '사아은행', '자차제약'];
const nm = ['AI 리더십 워크숍', '생성형 AI 리터러시', '바이브코딩 실습'];
function seed() {
  const list = Array.from({ length: 70 }, (_, i) => ({
    id: 'L' + i, createdAt: '2026-01-01T00:00:00.000Z',
    date: `${i < 50 ? THIS_YEAR : LAST_YEAR}-${String(i % 12 + 1).padStart(2, '0')}-${String(i % 27 + 1).padStart(2, '0')}`,
    duration: 2 + (i % 4), name: nm[i % 3], client: co[i % 5], audience: '팀장 30명', contractor: i % 2 ? '직접' : '교육기관A',
    location: i % 3 ? '서울 본사' : '온라인(Zoom)', fee: 1000000 + (i % 7) * 500000, taxDeduction: ['3.3', '8.8', 'vat', 'none'][i % 4],
    paymentStatus: ['paid', 'paid', 'pending', 'partial'][i % 4], notes: '',
  }));
  list.push({ id: 'X1', date: `${THIS_YEAR}-06-15`, name: '"><img src=x onerror=alert(1)>', client: `O'Reilly "Media"`, fee: 500000, taxDeduction: 'none', paymentStatus: '<b>이상값</b>', duration: 1 });
  return list;
}
const net = (l) => l.netPayment || (!l.fee ? 0 : l.taxDeduction === '3.3' ? Math.round(l.fee * 0.967) : l.taxDeduction === '8.8' ? Math.round(l.fee * 0.912) : l.taxDeduction === 'vat' ? Math.round(l.fee * 1.1) : l.fee);
const won = (n) => new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW' }).format(n);

const { check, done } = reporter();
const browser = await launch();

// 가짜 API: 메모리 안의 강의 목록. calls에는 바꾸는 요청만 담는다
async function open(viewport) {
  const db = seed();
  const calls = [];
  const s = await openPage(browser, { url: '/lectures.html', viewport, tokens: makeTokens(), api: ({ method: m, path, body }) => {
    if (path === '/lectures' && m === 'GET') return { body: { items: db } };
    if (path === '/lectures' && m === 'POST') { calls.push({ m, body }); const item = { ...body, id: body.id || 'N' + calls.length }; db.push(item); return { status: 201, body: { item } }; }
    if (path.startsWith('/lectures/') && m === 'PUT') { const id = decodeURIComponent(path.slice(10)); calls.push({ m, id, body }); Object.assign(db.find((l) => l.id === id), body); return { body: { ok: true } }; }
    if (path.startsWith('/lectures/') && m === 'DELETE') { const id = decodeURIComponent(path.slice(10)); calls.push({ m, id }); db.splice(db.findIndex((l) => l.id === id), 1); return { body: { ok: true } }; }
    return null;
  } });
  return { ...s, db, calls };
}

const rowsOf = (page) => page.evaluate(() => document.querySelectorAll('#lectureTableBody tr:not(.load-more-row)').length);
const setFilter = (page, id, value) => page.evaluate((i, v) => { const el = document.getElementById(i); el.value = v; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); }, id, value);

// ───────── 데스크톱 ─────────
{
  const { page, db, calls, errors, dialogs } = await open({ width: 1440, height: 900 });
  const thisYear = db.filter((l) => l.date.startsWith(THIS_YEAR));
  const outstanding = thisYear.filter((l) => l.paymentStatus === 'pending' || l.paymentStatus === 'partial');

  check('공통 상단 메뉴: 강의 이력이 현재 화면이고 이메일이 보인다', await text(page, '.admin-nav a[aria-current="page"]') === '강의 이력' && await text(page, '.admin-email') === 'admin@example.com');
  check('옛 헤더·로그인 화면·연결 상태 표시가 없다', await page.evaluate(() => !document.querySelector('.header, .login-screen, #syncStatus, #toastContainer')));
  check('등록 폼과 대시보드 섹션이 없다', await page.evaluate(() => !document.getElementById('lectureForm') && !document.querySelector('.dashboard-section')));
  check('기본 연도가 올해다', await page.evaluate(() => document.getElementById('yearFilter').value) === THIS_YEAR);
  check('목록이 올해 건수와 같다', await rowsOf(page) === thisYear.length, await rowsOf(page));
  check('요약: 건수', await text(page, '#sumCount') === thisYear.length + '건', await text(page, '#sumCount'));
  check('요약: 강의료 합', await text(page, '#sumFee') === won(thisYear.reduce((s, l) => s + l.fee, 0)), await text(page, '#sumFee'));
  check('요약: 실지급액 합', await text(page, '#sumNet') === won(thisYear.reduce((s, l) => s + net(l), 0)), await text(page, '#sumNet'));
  check('요약: 미수금과 건수', await text(page, '#sumOutstanding') === won(outstanding.reduce((s, l) => s + net(l), 0)) && await text(page, '#sumOutstandingCount') === `(${outstanding.length}건)`, [await text(page, '#sumOutstanding'), await text(page, '#sumOutstandingCount')]);
  check('목록이 첫 화면 안에서 시작한다', await page.evaluate(() => document.getElementById('lectureTable').getBoundingClientRect().top < innerHeight));

  check('월별 추이: 막대 12개', await page.evaluate(() => !document.getElementById('chartCard').hidden && document.querySelectorAll('#monthlyChart .bar').length === 12));
  await page.hover('#monthlyChart .bar:not(.empty)');
  check('월별 추이: 막대에 올리면 내용이 보인다', /월: \d+건, 강의료/.test(await text(page, '#chartDetail')), await text(page, '#chartDetail'));
  await page.click('#chartToggle');
  check('월별 추이: 접힘 상태를 기억한다', await page.evaluate(() => document.getElementById('chartBody').hidden && localStorage.getItem('ailab_lectures_chart') === 'closed'));
  await page.click('#chartToggle');
  await setFilter(page, 'yearFilter', 'all');
  check('연도가 전체면 월별 추이를 숨긴다', await page.evaluate(() => document.getElementById('chartCard').hidden));
  check('전체 연도의 건수', await rowsOf(page) === db.length, await rowsOf(page));
  await setFilter(page, 'yearFilter', THIS_YEAR);

  await page.click('#outstandingBtn');
  check('미수금을 누르면 미수만 보인다', await page.evaluate(() => document.getElementById('paymentFilter').value) === 'outstanding' && await rowsOf(page) === outstanding.length && await page.evaluate(() => document.getElementById('outstandingBtn').getAttribute('aria-pressed')) === 'true', await rowsOf(page));
  await page.click('#outstandingBtn');
  check('다시 누르면 전체로 돌아간다', await page.evaluate(() => document.getElementById('paymentFilter').value) === 'all' && await rowsOf(page) === thisYear.length);

  // XSS
  check('따옴표·태그가 든 값이 화면을 깨지 않는다', await page.evaluate(() => !document.querySelector('#lectureTableBody img') && !document.querySelector('#lectureTableBody b')) && dialogs.length === 0);
  check('title 속성에 원문이 그대로 들어 있다', await page.evaluate(() => [...document.querySelectorAll('#lectureTableBody td.col-client')].some((td) => td.getAttribute('title') === `O'Reilly "Media"`)));

  // 등록
  await page.click('#createBtn');
  check('등록 창: 제목·버튼·빈 값', await text(page, '#modalTitle') === '강의 등록' && await text(page, '#saveEditBtn') === '등록' && await page.evaluate(() => document.getElementById('editLectureName').value === '' && document.getElementById('editId').value === ''));
  await page.click('#saveEditBtn');
  await wait(300);
  check('필수 값 없이는 저장하지 않는다', calls.length === 0 && await page.evaluate(() => document.getElementById('editModal').classList.contains('active')));
  await page.evaluate((y) => { document.getElementById('editLectureDate').value = y + '-11-20'; }, THIS_YEAR);
  await page.type('#editLectureName', '팀장 과정');
  await page.type('#editClient', '새회사');
  await page.type('#editFee', '2000000');
  await page.select('#editTaxDeduction', '3.3');
  check('실지급액 자동 계산', await page.evaluate(() => document.getElementById('editNetPayment').value) === '1,934,000');
  await page.click('#saveEditBtn');
  await wait(800);
  check('등록: POST 본문', calls.length === 1 && calls[0].m === 'POST' && calls[0].body.name === '팀장 과정' && calls[0].body.client === '새회사' && calls[0].body.netPayment === 1934000 && calls[0].body.paymentStatus === 'pending' && !('id' in calls[0].body), calls[0]);
  check('등록 후 창이 닫히고 목록이 늘었다', await page.evaluate(() => !document.getElementById('editModal').classList.contains('active')) && await rowsOf(page) === thisYear.length + 1);
  check('자동완성 후보에 기존 값이 있다', await page.evaluate(() => [...document.querySelectorAll('#dlClient option')].some((o) => o.value === '가나전자') && document.getElementById('editClient').getAttribute('list') === 'dlClient'));

  // 복제
  await page.click('#lectureTableBody button[data-action="clone"][data-id="L2"]');
  check('복제: 내용은 채우고 날짜는 비운다', await page.evaluate(() => document.getElementById('editLectureName').value === '바이브코딩 실습' && document.getElementById('editClient').value === '마바식품' && document.getElementById('editLectureDate').value === '' && document.getElementById('editPaymentStatus').value === 'pending' && document.getElementById('editId').value === '') && await text(page, '#modalTitle') === '강의 등록');
  await page.keyboard.press('Escape');

  // 수정
  await page.click('#lectureTableBody button[data-action="edit"][data-id="L2"]');
  check('수정 창: 제목·버튼', await text(page, '#modalTitle') === '강의 수정' && await text(page, '#saveEditBtn') === '저장');
  await page.select('#editPaymentStatus', 'paid');
  await page.click('#saveEditBtn');
  await wait(800);
  check('수정: PUT', calls.at(-1).m === 'PUT' && calls.at(-1).id === 'L2' && calls.at(-1).body.paymentStatus === 'paid', calls.at(-1));

  // 삭제와 되돌리기
  const before = await rowsOf(page);
  await page.click('#lectureTableBody button[data-action="delete"][data-id="L6"]');
  await wait(800);
  check('삭제: 확인 창 없이 DELETE', calls.at(-1).m === 'DELETE' && calls.at(-1).id === 'L6' && await rowsOf(page) === before - 1 && dialogs.length === 0);
  check('되돌리기 알림이 보인다', await text(page, '.admin-toast-action') === '되돌리기');
  await page.click('.admin-toast-action');
  await wait(800);
  check('되돌리기: 같은 id로 다시 만든다', calls.at(-1).m === 'POST' && calls.at(-1).body.id === 'L6' && calls.at(-1).body.createdAt === '2026-01-01T00:00:00.000Z' && await rowsOf(page) === before, calls.at(-1));

  // Excel
  await setFilter(page, 'searchInput', '가나');
  const visible = await rowsOf(page);
  await page.click('#moreMenu summary');
  await page.evaluate(() => document.querySelector('#moreMenu .more-menu-list button').click());
  await wait(300);
  check('Excel: 검색어가 반영된 보이는 목록 + 합계 행', await page.evaluate(() => (window.__xlsRows || []).length) === visible + 1 && visible > 0 && visible < thisYear.length, [visible, await page.evaluate(() => (window.__xlsRows || []).length)]);
  check('더보기 메뉴가 닫힌다', await page.evaluate(() => !document.getElementById('moreMenu').open));
  await setFilter(page, 'searchInput', '');

  // 정렬(확인 뒤 기본인 날짜 내림차순으로 되돌린다)
  await page.click('#lectureTable th[data-sort="fee"]');
  const fees = await page.evaluate(() => [...document.querySelectorAll('#lectureTableBody tr:not(.load-more-row) td.col-fee')].map((td) => Number(td.textContent.replace(/[^0-9]/g, ''))));
  check('정렬: 강의료 머리글을 누르면 오름차순', fees.length > 1 && fees.every((v, i) => i === 0 || fees[i - 1] <= v) && await page.evaluate(() => document.querySelector('#lectureTable th[data-sort="fee"]').classList.contains('asc')), fees.slice(0, 5));
  await page.click('#lectureTable th[data-sort="date"]');
  await page.click('#lectureTable th[data-sort="date"]');

  // JSON 가져오기
  await writeFile('import-sample.json', JSON.stringify([{ date: `${THIS_YEAR}-12-01`, name: '가져온 강의', client: '가져온회사', fee: 700000, taxDeduction: 'none', paymentStatus: 'pending' }]));
  const rowsBeforeImport = await rowsOf(page);
  await (await page.$('#importFile')).uploadFile('import-sample.json');
  await wait(900);
  check('JSON 가져오기: 없는 강의를 등록한다', calls.at(-1).m === 'POST' && calls.at(-1).body.name === '가져온 강의' && await rowsOf(page) === rowsBeforeImport + 1, calls.at(-1));

  // 머리글 고정
  await page.evaluate(() => scrollTo(0, document.getElementById('lectureTable').getBoundingClientRect().top + scrollY + 1500));
  await wait(300);
  check('스크롤해도 표 머리글이 상단 메뉴 아래에 보인다', await page.evaluate(() => { const th = document.querySelector('#lectureTable thead th').getBoundingClientRect(); const h = document.querySelector('.admin-header').getBoundingClientRect(); return Math.abs(th.top - h.bottom) < 3; }), await page.evaluate(() => [document.querySelector('#lectureTable thead th').getBoundingClientRect().top, document.querySelector('.admin-header').getBoundingClientRect().bottom]));
  check('가로 넘침 없음(1440)', await noOverflow(page));
  check('콘솔 오류 없음(데스크톱)', errors.length === 0, errors);
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: 'lectures-desktop.jpg', type: 'jpeg', quality: 70 });
  await page.close();
}

// ───────── 모바일 ─────────
{
  const { page, errors } = await open(MOBILE);
  check('모바일: 가로 넘침 없음', await noOverflow(page));
  check('모바일: 요약 줄이 2열로 넘치지 않는다', await page.evaluate(() => [...document.querySelectorAll('.summary-item')].every((el) => el.getBoundingClientRect().right <= innerWidth + 0.5)));
  check('모바일: 카드에 버튼 3개, 30건씩', await page.evaluate(() => document.querySelectorAll('#lectureTableBody tr:first-child button[data-action]').length === 3 && document.querySelectorAll('#lectureTableBody tr:not(.load-more-row)').length === 30 && !!document.querySelector('.load-more-row')));
  check('모바일: 카드가 화면 밖으로 나가지 않는다', await page.evaluate(() => [...document.querySelectorAll('#lectureTableBody tr')].every((tr) => [...tr.children].every((td) => !td.offsetParent || td.getBoundingClientRect().right <= innerWidth + 0.5))));
  await page.tap('#createBtn');
  check('모바일: 등록 창이 열린다', await page.evaluate(() => document.getElementById('editModal').classList.contains('active')));
  await page.keyboard.press('Escape');
  await page.tap('#moreMenu summary');
  check('모바일: 더보기 메뉴가 화면 안에 열린다', await page.evaluate(() => { const r = document.querySelector('.more-menu-list').getBoundingClientRect(); return document.getElementById('moreMenu').open && r.left >= 0 && r.right <= innerWidth + 0.5; }));
  check('콘솔 오류 없음(모바일)', errors.length === 0, errors);
  await page.evaluate(() => { document.getElementById('moreMenu').open = false; scrollTo(0, 0); });
  await page.screenshot({ path: 'lectures-mobile.jpg', type: 'jpeg', quality: 70 });
  await page.close();
}

await browser.close();
done();
```

- [ ] **Step 9: 실행**

Run: `node lectures-check.mjs "<저장소 루트 절대 경로>"`
Expected: 모든 줄이 `OK`, 마지막 줄 `모두 통과 (45항목)`

Run: `node shell-check.mjs "<저장소 루트 절대 경로>" visitors,lectures`
Expected: `모두 통과 (35항목)`

`lectures-desktop.jpg`·`lectures-mobile.jpg`를 열어 1단계 화면(요약 줄, 월별 막대, 표, 모바일 카드)과 견줘 배치가 같고 상단만 공통 메뉴로 바뀌었는지 눈으로 확인한다. `shell-lectures-desktop.jpg`로 다크 모드 PC에서도 밝게 보이는지 확인한다.

- [ ] **Step 10: 단위 테스트와 커밋**

Run: `node --test "js/test/*.test.mjs"`
Expected: `# pass 32`, `# fail 0`

```bash
git add lectures.html
git commit -m "refactor(lectures): 자체 헤더·로그인·토큰·알림 코드를 공통 틀로 교체

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 5: 고객사 화면 — 밝은 테마, 공통 틀, 삭제 되돌리기, 내보내기, 한국시간 D-day

**Files:**
- Modify: `crm/index.html` (전체 교체)

**Interfaces:**
- Consumes: Task 1의 `window.CrmUtils`(`kstToday`·`daysUntil`·`clientsCsv`), Task 3의 `/css/admin.css`와 `window.AilabAdmin`, 검증 도구 `lib.mjs`
- Produces: 요소 id — `pipeline`(안에 `.pipe-card[data-status]`), `searchInput`, `importBtn`, `exportBtn`, `addBtn`, `clientList`(안에 `.client-card[data-id]`), `modalBg`, `modalTitle`, `clientForm`, `fCompany`, `fStatus`, `fContactName`, `fContactTitle`, `fContactPhone`, `fContactEmail`, `fFollowUp`, `fInterests`, `fMemo`, `detailLectures`, `detailLectureList`, `deleteBtn`, `cancelBtn`, `saveBtn`

지금 화면과 달라지는 것:

| 항목 | 지금 | 바뀐 뒤 |
|---|---|---|
| 테마 | 어두운 색 | `css/admin.css`의 밝은 색. 상태 색은 흰 바탕에서 읽히는 진한 색 |
| 로그인·상단 메뉴·알림 | 화면 안에 복사본 | 공통 틀 |
| 삭제 | 확인 창 | 바로 삭제 + 8초 "되돌리기"(같은 `id`·`createdAt`으로 `POST /clients`) |
| 내보내기 | 없음 | [내보내기] → 화면에 보이는 목록(상태 필터·검색·정렬 그대로)을 CSV로. UTF-8 BOM |
| 팔로업 D-day | UTC 날짜 기준(한국시간 0~9시에 하루 어긋남) | 한국시간 기준 |
| 카드·상태 버튼 | 인라인 `onclick`에 id | `data-id`·`data-status`와 이벤트 위임 |
| 이스케이프 | 본문용(따옴표 제외) | 따옴표 포함(속성 값에도 안전) |

"강의 이력에서 가져오기"의 확인 창은 그대로 둔다(여러 건을 한꺼번에 만드는 동작이고 삭제가 아니다).

- [ ] **Step 1: 화면 교체**

<!-- file: crm/index.html -->
```html
<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>고객사 관리 - AI Leadership Lab</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/pretendard.min.css">
<link rel="stylesheet" href="/css/admin.css">
<script src="/js/admin-shell.js" data-page="clients" defer></script>
<style>
  /* 색·버튼·입력칸·상단 메뉴·로그인·알림은 /css/admin.css. 여기는 이 화면만의 배치 */
  .hidden{display:none!important;}
  .wrap{max-width:1200px;margin:0 auto;padding:1.6rem 1.5rem 5rem;}
  @media(max-width:600px){.wrap{padding:1.2rem 1rem 5rem;}}

  /* ── 파이프라인 요약 ── */
  .pipeline{display:grid;grid-template-columns:repeat(5,1fr);gap:.7rem;margin-bottom:1.4rem;}
  .pipe-card{padding:.9rem 1rem;border-radius:var(--radius-lg);background:var(--bg-primary);
    border:1px solid var(--border-color);box-shadow:var(--shadow);cursor:pointer;transition:.15s;text-align:center;}
  .pipe-card:hover,.pipe-card.on{border-color:var(--st,var(--primary));}
  .pipe-card.on{background:color-mix(in srgb,var(--st,var(--primary)) 8%,var(--bg-primary));}
  .pipe-card .n{font-size:1.5rem;font-weight:800;color:var(--st,var(--text-primary));}
  .pipe-card .l{font-size:.78rem;color:var(--text-secondary);}
  @media(max-width:720px){.pipeline{gap:.4rem;}
    .pipe-card{padding:.6rem .3rem;}.pipe-card .n{font-size:1.15rem;}.pipe-card .l{font-size:.66rem;}}

  /* ── 툴바 ── */
  .toolbar{display:flex;gap:.7rem;margin-bottom:1.1rem;flex-wrap:wrap;}
  .toolbar .form-control{flex:1;min-width:220px;}
  .toolbar .btn{justify-content:center;}
  @media(max-width:600px){.toolbar .form-control{flex-basis:100%;}.toolbar .btn{flex:1;padding-left:.6rem;padding-right:.6rem;}}
  .fu-badge{font-size:.7rem;font-weight:700;padding:.15rem .5rem;border-radius:99px;white-space:nowrap;
    background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;}
  .fu-badge.overdue{background:#fee2e2;color:#b91c1c;border-color:#fecaca;}
  .fu-badge.today{background:#fef3c7;color:#92400e;border-color:#fde68a;}

  /* ── 고객 카드 그리드 ── */
  .clients{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:.9rem;}
  .client-card{padding:1.1rem 1.2rem;border-radius:var(--radius-lg);background:var(--bg-primary);
    border:1px solid var(--border-color);box-shadow:var(--shadow);cursor:pointer;transition:.15s;min-width:0;}
  .client-card:hover{border-color:var(--primary);transform:translateY(-2px);box-shadow:var(--shadow-lg);}
  .client-card .top{display:flex;justify-content:space-between;align-items:flex-start;gap:.6rem;margin-bottom:.45rem;}
  .client-card h3{font-size:1rem;font-weight:700;min-width:0;}
  .client-card .contact{font-size:.82rem;color:var(--text-secondary);}
  .client-card .meta{display:flex;gap:.5rem;margin-top:.55rem;font-size:.75rem;color:var(--text-secondary);flex-wrap:wrap;}
  .badge{font-size:.7rem;font-weight:700;padding:.2rem .6rem;border-radius:99px;white-space:nowrap;
    background:color-mix(in srgb,var(--st) 10%,var(--bg-primary));color:var(--st);border:1px solid color-mix(in srgb,var(--st) 30%,var(--bg-primary));}
  .tagchip{background:var(--bg-tertiary);border:1px solid var(--border-color);border-radius:99px;padding:.1rem .55rem;}
  .empty{padding:3rem 1rem;text-align:center;color:var(--text-secondary);font-size:.9rem;grid-column:1/-1;}

  /* ── 모달 ── */
  .modal-bg{position:fixed;inset:0;background:rgba(15,23,42,.5);z-index:500;
    display:none;align-items:flex-start;justify-content:center;padding:4vh 1rem;overflow-y:auto;}
  .modal-bg.open{display:flex;}
  .modal{width:min(560px,100%);border-radius:var(--radius-lg);background:var(--bg-primary);border:1px solid var(--border-color);
    padding:1.6rem;box-shadow:var(--shadow-lg);}
  .modal h2{font-size:1.1rem;margin-bottom:1.2rem;}
  .f-row{display:grid;grid-template-columns:1fr 1fr;gap:.8rem;}
  @media(max-width:520px){.f-row{grid-template-columns:1fr;}}
  .f{margin-bottom:.9rem;min-width:0;}
  .f label{display:block;font-size:.8rem;font-weight:600;color:var(--text-secondary);margin-bottom:.35rem;}
  .f .form-control{width:100%;}
  .interests{display:flex;flex-wrap:wrap;gap:.45rem;}
  .interests label{display:inline-flex;cursor:pointer;font-size:.8rem;padding:.35rem .8rem;border-radius:99px;
    background:var(--bg-tertiary);border:1px solid var(--border-color);color:var(--text-secondary);margin:0;font-weight:500;}
  .interests input{display:none;}
  .interests label:has(input:checked){background:rgba(99,102,241,.12);border-color:var(--primary);color:var(--primary-dark);}
  .modal-actions{display:flex;justify-content:space-between;gap:.7rem;margin-top:1.3rem;}
  .modal-actions .right{display:flex;gap:.7rem;margin-left:auto;}

  /* ── 상세 강의 이력 ── */
  .detail-lectures{margin-top:1rem;border-top:1px solid var(--border-color);padding-top:1rem;}
  .detail-lectures h4{font-size:.85rem;color:var(--text-secondary);margin-bottom:.5rem;}
  .dl-item{display:flex;justify-content:space-between;gap:.8rem;font-size:.83rem;padding:.35rem 0;
    border-bottom:1px dashed var(--border-color);}
  .dl-item .d{color:var(--text-secondary);white-space:nowrap;}
</style>
</head>
<body>

<!-- 상단 메뉴와 로그인 화면은 /js/admin-shell.js가 그린다 -->
<div class="admin-main">
  <div class="wrap">
    <div class="pipeline" id="pipeline"></div>

    <div class="toolbar">
      <input type="search" class="form-control" id="searchInput" placeholder="회사명·담당자 검색…" aria-label="회사명·담당자 검색">
      <button type="button" class="btn btn-secondary" id="importBtn">강의 이력에서 가져오기</button>
      <button type="button" class="btn btn-secondary" id="exportBtn">내보내기</button>
      <button type="button" class="btn btn-primary" id="addBtn">+ 고객사 추가</button>
    </div>

    <div class="clients" id="clientList"></div>
  </div>
</div>

<!-- 추가/수정 모달 -->
<div class="modal-bg" id="modalBg">
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
    <h2 id="modalTitle">고객사 추가</h2>
    <form id="clientForm">
      <div class="f-row">
        <div class="f"><label for="fCompany">회사명 *</label><input type="text" class="form-control" id="fCompany" required></div>
        <div class="f"><label for="fStatus">상태</label>
          <select class="form-control" id="fStatus">
            <option value="lead">잠재고객</option>
            <option value="proposal">제안중</option>
            <option value="negotiation">협상중</option>
            <option value="contract">계약완료</option>
            <option value="lost">실패</option>
          </select>
        </div>
      </div>
      <div class="f-row">
        <div class="f"><label for="fContactName">담당자명</label><input type="text" class="form-control" id="fContactName"></div>
        <div class="f"><label for="fContactTitle">직책</label><input type="text" class="form-control" id="fContactTitle"></div>
      </div>
      <div class="f-row">
        <div class="f"><label for="fContactPhone">전화번호</label><input type="tel" class="form-control" id="fContactPhone"></div>
        <div class="f"><label for="fContactEmail">이메일</label><input type="email" class="form-control" id="fContactEmail"></div>
      </div>
      <div class="f-row">
        <div class="f"><label for="fFollowUp">다음 연락일 (팔로업)</label><input type="date" class="form-control" id="fFollowUp"></div>
        <div class="f"></div>
      </div>
      <div class="f"><label>관심 주제</label>
        <div class="interests" id="fInterests">
          <label><input type="checkbox" value="AI 리터러시"><span>AI 리터러시</span></label>
          <label><input type="checkbox" value="AI 리더십"><span>AI 리더십</span></label>
          <label><input type="checkbox" value="바이브코딩"><span>바이브코딩</span></label>
          <label><input type="checkbox" value="디지털 전환"><span>디지털 전환</span></label>
          <label><input type="checkbox" value="조직문화"><span>조직문화</span></label>
          <label><input type="checkbox" value="코칭"><span>코칭</span></label>
        </div>
      </div>
      <div class="f"><label for="fMemo">메모</label><textarea class="form-control" id="fMemo"></textarea></div>

      <div class="detail-lectures hidden" id="detailLectures">
        <h4>이 고객사 강의 이력</h4>
        <div id="detailLectureList"></div>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn btn-danger hidden" id="deleteBtn">삭제</button>
        <div class="right">
          <button type="button" class="btn btn-secondary" id="cancelBtn">취소</button>
          <button type="submit" class="btn btn-primary" id="saveBtn">저장</button>
        </div>
      </div>
    </form>
  </div>
</div>

<script src="/js/crm-utils.js"></script>
<script>
  // 상태 색은 흰 바탕에서 글자로 읽히는 진한 색
  const STATUS = {
    lead:        { label: '잠재고객', color: '#64748b' },
    proposal:    { label: '제안중',   color: '#0369a1' },
    negotiation: { label: '협상중',   color: '#b45309' },
    contract:    { label: '계약완료', color: '#047857' },
    lost:        { label: '실패',     color: '#b91c1c' },
  };

  let clients = [];
  let lectures = [];      // 고객사별 이력 표시용 (읽기 전용)
  let editingId = null;
  let statusFilter = null;

  // 로그인·토큰·API 호출·알림은 공통 틀(/js/admin-shell.js)이 맡는다
  function api(path, opts) { return AilabAdmin.api(path, opts); }
  function toast(message, isError, options) {
    return AilabAdmin.toast(message, Object.assign({ type: isError ? 'error' : 'success' }, options));
  }

  // ================ 데이터 ================
  async function boot() {
    try {
      const [c, l] = await Promise.all([api('/clients'), api('/lectures')]);
      clients = c.items || [];
      lectures = l.items || [];
      render();
    } catch (e) {
      toast('데이터 로드 실패: ' + e.message, true);
    }
  }

  // AI 비서가 강의·고객 데이터를 바꾸면 다시 불러온다
  window.addEventListener('ailab:data-changed', () => { boot(); });

  function lectureCountFor(name) {
    if (!name) return 0;
    return lectures.filter(l => (l.client || '').trim() === name.trim()).length;
  }

  // ================ 렌더 ================
  // 본문과 속성 값 모두에 쓸 수 있게 따옴표까지 바꾼다
  function esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // 화면에 보이는 목록: 팔로업 임박(지난 것 포함) 우선, 그다음 최근 수정순. 상태 필터와 검색어를 적용한다
  function visibleClients() {
    const q = document.getElementById('searchInput').value.trim().toLowerCase();
    let list = clients.slice().sort((a, b) => {
      const fa = a.followUpDate || '9999-99-99';
      const fb = b.followUpDate || '9999-99-99';
      if (fa !== fb) return fa.localeCompare(fb);
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
    if (statusFilter) list = list.filter(c => c.status === statusFilter);
    if (q) list = list.filter(c =>
      (c.companyName || '').toLowerCase().includes(q) ||
      (c.contactName || '').toLowerCase().includes(q));
    return list;
  }

  function followUpBadge(dateStr, today) {
    const days = CrmUtils.daysUntil(dateStr, today);
    if (days === null) return '';
    if (days < 0) return `<span class="fu-badge overdue">팔로업 ${-days}일 지남</span>`;
    if (days === 0) return '<span class="fu-badge today">오늘 연락</span>';
    return `<span class="fu-badge">D-${days}</span>`;
  }

  function render() {
    // 파이프라인 요약
    document.getElementById('pipeline').innerHTML = Object.entries(STATUS).map(([key, s]) => {
      const n = clients.filter(c => c.status === key).length;
      return `<div class="pipe-card ${statusFilter === key ? 'on' : ''}" style="--st:${s.color}" data-status="${key}">
        <div class="n">${n}</div><div class="l">${s.label}</div></div>`;
    }).join('');

    const list = visibleClients();
    const el = document.getElementById('clientList');
    if (!list.length) {
      el.innerHTML = `<div class="empty">${clients.length ? '조건에 맞는 고객사가 없습니다.' : '아직 등록된 고객사가 없습니다.<br>+ 고객사 추가로 시작하세요.'}</div>`;
      return;
    }
    const today = CrmUtils.kstToday();   // 팔로업 D-day는 한국시간 기준
    el.innerHTML = list.map(c => {
      const s = STATUS[c.status] || STATUS.lead;
      const cnt = lectureCountFor(c.companyName);
      return `<div class="client-card" data-id="${esc(c.id)}">
        <div class="top">
          <h3>${esc(c.companyName)}</h3>
          <span class="badge" style="--st:${s.color}">${s.label}</span>
        </div>
        <div class="contact">${esc(c.contactName || '담당자 미등록')}${c.contactTitle ? ' · ' + esc(c.contactTitle) : ''}</div>
        <div class="meta">
          ${followUpBadge(c.followUpDate, today)}
          ${cnt ? `<span class="tagchip">강의 ${cnt}건</span>` : ''}
          ${(c.interests || []).slice(0, 3).map(i => `<span class="tagchip">${esc(i)}</span>`).join('')}
        </div>
      </div>`;
    }).join('');
  }

  document.getElementById('pipeline').addEventListener('click', (e) => {
    const card = e.target.closest('.pipe-card');
    if (!card) return;
    statusFilter = statusFilter === card.dataset.status ? null : card.dataset.status;
    render();
  });
  document.getElementById('clientList').addEventListener('click', (e) => {
    const card = e.target.closest('.client-card');
    if (card) openModal(card.dataset.id);
  });
  document.getElementById('searchInput').addEventListener('input', render);

  // ================ 모달 ================
  function openModal(id) {
    editingId = id || null;
    const c = id ? (clients.find(x => x.id === id) || {}) : {};
    document.getElementById('modalTitle').textContent = id ? '고객사 정보' : '고객사 추가';
    document.getElementById('fCompany').value = c.companyName || '';
    document.getElementById('fStatus').value = c.status || 'lead';
    document.getElementById('fContactName').value = c.contactName || '';
    document.getElementById('fContactTitle').value = c.contactTitle || '';
    document.getElementById('fContactPhone').value = c.contactPhone || '';
    document.getElementById('fContactEmail').value = c.contactEmail || '';
    document.getElementById('fMemo').value = c.memo || '';
    document.getElementById('fFollowUp').value = c.followUpDate || '';
    document.querySelectorAll('#fInterests input').forEach(cb => {
      cb.checked = (c.interests || []).includes(cb.value);
    });
    document.getElementById('deleteBtn').classList.toggle('hidden', !id);

    // 강의 이력
    const dl = document.getElementById('detailLectures');
    const rows = id && c.companyName
      ? lectures.filter(l => (l.client || '').trim() === c.companyName.trim()).sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      : [];
    dl.classList.toggle('hidden', !rows.length);
    document.getElementById('detailLectureList').innerHTML = rows.slice(0, 8).map(l =>
      `<div class="dl-item"><span>${esc(l.name)}</span><span class="d">${esc(l.date)}</span></div>`
    ).join('') + (rows.length > 8 ? `<div class="dl-item"><span class="d">외 ${rows.length - 8}건</span></div>` : '');

    document.getElementById('modalBg').classList.add('open');
  }
  function closeModal() {
    document.getElementById('modalBg').classList.remove('open');
  }
  document.getElementById('modalBg').addEventListener('click', (e) => {
    if (e.target.id === 'modalBg') closeModal();
  });
  document.getElementById('addBtn').addEventListener('click', () => openModal());
  document.getElementById('cancelBtn').addEventListener('click', closeModal);

  document.getElementById('clientForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('saveBtn');
    btn.disabled = true;
    const payload = {
      companyName: document.getElementById('fCompany').value.trim(),
      status: document.getElementById('fStatus').value,
      contactName: document.getElementById('fContactName').value.trim(),
      contactTitle: document.getElementById('fContactTitle').value.trim(),
      contactPhone: document.getElementById('fContactPhone').value.trim(),
      contactEmail: document.getElementById('fContactEmail').value.trim(),
      memo: document.getElementById('fMemo').value.trim(),
      followUpDate: document.getElementById('fFollowUp').value || '',
      interests: [...document.querySelectorAll('#fInterests input:checked')].map(cb => cb.value),
    };
    try {
      if (editingId) await api('/clients/' + encodeURIComponent(editingId), { method: 'PUT', body: JSON.stringify(payload) });
      else await api('/clients', { method: 'POST', body: JSON.stringify(payload) });
      toast(editingId ? '수정되었습니다.' : '등록되었습니다.');
      closeModal();
      await boot();
    } catch (err) {
      toast('저장 실패: ' + err.message, true);
    } finally {
      btn.disabled = false;
    }
  });

  // ================ 삭제와 되돌리기 ================
  // 확인 창 대신 되돌리기: 바로 삭제하고 8초 동안 되돌릴 수 있게 한다
  document.getElementById('deleteBtn').addEventListener('click', async () => {
    const client = clients.find(x => x.id === editingId);
    if (!client) return;
    try {
      await api('/clients/' + encodeURIComponent(client.id), { method: 'DELETE' });
      closeModal();
      await boot();
      toast('고객사를 삭제했습니다.', false, { actionLabel: '되돌리기', duration: 8000, onAction: () => restoreClient(client) });
    } catch (err) {
      toast('삭제 실패: ' + err.message, true);
    }
  });

  // 같은 id와 등록 시각으로 다시 만든다(POST /clients가 id·createdAt을 그대로 받는다)
  async function restoreClient(client) {
    try {
      await api('/clients', { method: 'POST', body: JSON.stringify(client) });
      toast('삭제를 되돌렸습니다.');
      await boot();
    } catch (err) {
      toast('되돌리기 실패: ' + err.message, true);
    }
  }

  // ================ 내보내기 ================
  // 화면에 보이는 목록 그대로(상태 필터·검색·정렬 포함). Excel이 한글을 읽도록 UTF-8 BOM을 붙인다
  document.getElementById('exportBtn').addEventListener('click', () => {
    const list = visibleClients();
    if (!list.length) { toast('내보낼 고객사가 없습니다.', true); return; }
    const csv = CrmUtils.clientsCsv(list, {
      statusLabel: (status) => (STATUS[status] || STATUS.lead).label,
      lectureCount: lectureCountFor,
    });
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `고객사_${CrmUtils.kstToday()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast(`${list.length}곳을 내보냈습니다.`);
  });

  // ================ 강의 이력에서 고객사 가져오기 ================
  document.getElementById('importBtn').addEventListener('click', async () => {
    const btn = document.getElementById('importBtn');
    const existing = new Set(clients.map(c => (c.companyName || '').trim()));
    const candidates = [...new Set(
      lectures.map(l => (l.client || '').trim()).filter(Boolean)
    )].filter(name => !existing.has(name)).sort((a, b) => a.localeCompare(b, 'ko'));

    if (!candidates.length) {
      toast('가져올 새 고객사가 없습니다. (이미 모두 등록됨)');
      return;
    }
    if (!confirm(`강의 이력에 등장하는 고객사 ${candidates.length}곳을 '계약완료' 상태로 가져올까요?\n(이미 등록된 곳은 제외됩니다)`)) return;

    btn.disabled = true;
    btn.textContent = '가져오는 중…';
    let done = 0;
    try {
      for (const name of candidates) {
        await api('/clients', {
          method: 'POST',
          body: JSON.stringify({
            companyName: name,
            status: 'contract',
            interests: [],
            memo: '강의 이력에서 자동 생성',
          }),
        });
        done++;
        if (done % 10 === 0) btn.textContent = `가져오는 중… ${done}/${candidates.length}`;
      }
      toast(`${done}곳을 가져왔습니다.`);
      await boot();
    } catch (err) {
      toast(`가져오기 중단 (${done}곳 완료): ` + err.message, true);
      await boot();
    } finally {
      btn.disabled = false;
      btn.textContent = '강의 이력에서 가져오기';
    }
  });

  // 공통 틀은 defer라 이 스크립트보다 늦게 실행된다. 로그인된 뒤(다시 로그인한 뒤에도) 데이터를 불러온다
  document.addEventListener('DOMContentLoaded', () => { AilabAdmin.ready(boot); });
</script>

<!-- AI 비서 패널 -->
<script src="/js/assistant-markdown.js" defer></script>
<script src="/js/assistant-panel.js" defer></script>
</body>
</html>
```

- [ ] **Step 2: 화면 검증 스크립트 작성**

<!-- scratch: crm-check.mjs -->
```js
import { wait, makeTokens, launch, reporter, openPage, text, noOverflow, MOBILE } from './lib.mjs';

// 한국시간 오늘과 그 앞뒤 날짜
const TODAY = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
const plus = (n) => new Date(Date.parse(TODAY + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const XSS = '"><img src=x onerror=alert(1)>';

// 전부 가상 데이터
function seed() {
  const at = '2026-01-01T00:00:00.000Z';
  const clients = [
    { id: 'C1', createdAt: at, updatedAt: '2026-06-05T00:00:00.000Z', companyName: '가나전자', status: 'contract', contactName: '김담당', contactTitle: '팀장', contactPhone: '01012345678', contactEmail: 'kim@example.com', followUpDate: TODAY, interests: ['AI 리더십', '코칭'], memo: '메모, "따옴표"' },
    { id: 'C2', createdAt: at, updatedAt: '2026-06-04T00:00:00.000Z', companyName: '다라중공업', status: 'proposal', contactName: '이담당', followUpDate: plus(3), interests: [], memo: '- 견적 대기' },
    { id: 'C3', createdAt: at, updatedAt: '2026-06-03T00:00:00.000Z', companyName: '마바식품', status: 'lead', followUpDate: plus(-2), interests: [] },
    { id: 'C4', createdAt: at, updatedAt: '2026-06-02T00:00:00.000Z', companyName: '사아은행', status: 'lead', interests: ['디지털 전환'] },
    { id: 'X1', createdAt: at, updatedAt: '2026-06-01T00:00:00.000Z', companyName: XSS, status: 'lost', contactName: `O'Brien "Bob"`, interests: [] },
  ];
  const lectures = [
    { id: 'L1', date: '2026-10-05', name: 'AI 리더십 워크숍', client: '가나전자' },
    { id: 'L2', date: '2026-11-03', name: '생성형 AI 리터러시', client: '가나전자' },
    { id: 'L3', date: '2026-09-01', name: '바이브코딩 실습', client: '자차제약' },
    { id: 'L4', date: '2026-08-01', name: '임원 특강', client: '타파물산' },
  ];
  return { clients, lectures };
}

// 내려받기를 가로채 내용과 파일 이름을 창에 남긴다
const hookDownloads = () => {
  const create = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (blob) => { window.__blob = blob; return create(blob); };
  HTMLAnchorElement.prototype.click = function () { if (this.download) window.__downloadName = this.download; };
};

const { check, done } = reporter();
const browser = await launch();

async function open(viewport) {
  const db = seed();
  const calls = [];
  let loads = 0;
  const s = await openPage(browser, { url: '/crm/', viewport, tokens: makeTokens(), init: hookDownloads, api: ({ method: m, path, body }) => {
    if (path === '/lectures' && m === 'GET') return { body: { items: db.lectures } };
    if (path === '/clients' && m === 'GET') { loads++; return { body: { items: db.clients } }; }
    if (path === '/clients' && m === 'POST') { calls.push({ m, body }); const item = { ...body, id: body.id || 'N' + calls.length, updatedAt: '2026-11-25T00:00:00.000Z' }; db.clients.push(item); return { status: 201, body: { item } }; }
    if (path.startsWith('/clients/') && m === 'PUT') { const id = decodeURIComponent(path.slice(9)); calls.push({ m, id, body }); Object.assign(db.clients.find((c) => c.id === id), body); return { body: { ok: true } }; }
    if (path.startsWith('/clients/') && m === 'DELETE') { const id = decodeURIComponent(path.slice(9)); calls.push({ m, id }); db.clients.splice(db.clients.findIndex((c) => c.id === id), 1); return { body: { ok: true } }; }
    return null;
  } });
  return { ...s, ctx: s, db, calls, loads: () => loads };
}

const cards = (page) => page.evaluate(() => document.querySelectorAll('#clientList .client-card').length);
const names = (page) => page.evaluate(() => [...document.querySelectorAll('#clientList .client-card h3')].map((h) => h.textContent));
const modalOpen = (page) => page.evaluate(() => document.getElementById('modalBg').classList.contains('open'));

// ───────── 데스크톱 ─────────
{
  const { page, ctx, calls, errors, dialogs, loads } = await open({ width: 1440, height: 900 });

  check('공통 상단 메뉴: 고객사가 현재 화면', await text(page, '.admin-nav a[aria-current="page"]') === '고객사');
  check('카드 5개, 팔로업이 급한 순서', JSON.stringify(await names(page)) === JSON.stringify(['마바식품', '가나전자', '다라중공업', '사아은행', XSS]), await names(page));
  check('상태별 숫자', await page.evaluate(() => [...document.querySelectorAll('#pipeline .n')].map((n) => n.textContent).join()) === '2,1,0,1,1');
  check('팔로업 배지(한국시간 기준)', await page.evaluate(() => [...document.querySelectorAll('#clientList .client-card')].slice(0, 4).map((c) => (c.querySelector('.fu-badge') || {}).textContent || '').join('|')) === '팔로업 2일 지남|오늘 연락|D-3|');
  check('강의 건수가 보인다', await page.evaluate(() => document.querySelector('.client-card[data-id="C1"]').textContent.includes('강의 2건')));
  check('따옴표·태그가 든 값이 화면을 깨지 않는다', await page.evaluate(() => !document.querySelector('#clientList img') && document.querySelectorAll('#clientList .client-card').length === 5) && dialogs.length === 0);
  check('밝은 테마: 카드가 흰 바탕', await page.evaluate(() => getComputedStyle(document.querySelector('.client-card')).backgroundColor) === 'rgb(255, 255, 255)');

  await page.click('.pipe-card[data-status="lead"]');
  check('상태를 누르면 그 상태만 보인다', await cards(page) === 2 && await page.evaluate(() => document.querySelector('.pipe-card[data-status="lead"]').classList.contains('on')));

  // 내보내기: 보이는 목록(잠재고객 2곳)
  await page.click('#exportBtn');
  await wait(300);
  const file = await page.evaluate(async () => ({ name: window.__downloadName, head: [...new Uint8Array(await window.__blob.arrayBuffer())].slice(0, 3), lines: (await window.__blob.text()).split('\r\n') }));
  check('내보내기: 파일 이름과 UTF-8 BOM', file.name === `고객사_${TODAY}.csv` && file.head.join() === '239,187,191', file);
  check('내보내기: 머리글 + 보이는 목록 그대로', file.lines.length === 4 && file.lines[0].replace(/^﻿/, '').startsWith('회사명,상태,담당자') && file.lines[1].startsWith('마바식품,잠재고객') && file.lines[2].startsWith('사아은행,잠재고객') && file.lines[3] === '', file.lines);

  await page.click('.pipe-card[data-status="lead"]');
  check('다시 누르면 전체로 돌아간다', await cards(page) === 5);
  await page.type('#searchInput', '가나');
  check('검색', await cards(page) === 1 && (await names(page))[0] === '가나전자');
  await page.$eval('#searchInput', (e) => { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); });

  // 추가
  await page.click('#addBtn');
  check('추가 창: 제목, 삭제 버튼 없음', await modalOpen(page) && await text(page, '#modalTitle') === '고객사 추가' && await page.evaluate(() => document.getElementById('deleteBtn').classList.contains('hidden')));
  await page.type('#fCompany', '새회사');
  await page.select('#fStatus', 'proposal');
  await page.click('#fInterests label:nth-child(2)');
  await page.$eval('#fFollowUp', (e, v) => { e.value = v; }, plus(5));
  await page.click('#saveBtn');
  await wait(800);
  check('추가: POST 본문', calls.length === 1 && calls[0].m === 'POST' && calls[0].body.companyName === '새회사' && calls[0].body.status === 'proposal' && calls[0].body.followUpDate === plus(5) && JSON.stringify(calls[0].body.interests) === '["AI 리더십"]' && !('id' in calls[0].body), calls[0]);
  check('추가 후 창이 닫히고 목록이 늘었다', !(await modalOpen(page)) && await cards(page) === 6);

  // 수정
  await page.click('.client-card[data-id="C1"]');
  check('정보 창: 값이 채워지고 강의 이력 2건이 보인다', await text(page, '#modalTitle') === '고객사 정보' && await page.evaluate(() => document.getElementById('fCompany').value === '가나전자' && document.getElementById('fContactPhone').value === '01012345678' && document.querySelectorAll('#detailLectureList .dl-item').length === 2 && !document.getElementById('detailLectures').classList.contains('hidden') && !document.getElementById('deleteBtn').classList.contains('hidden')));
  await page.select('#fStatus', 'negotiation');
  await page.click('#saveBtn');
  await wait(800);
  check('수정: PUT', calls.at(-1).m === 'PUT' && calls.at(-1).id === 'C1' && calls.at(-1).body.status === 'negotiation', calls.at(-1));

  // 삭제와 되돌리기
  await page.click('.client-card[data-id="C2"]');
  await page.click('#deleteBtn');
  await wait(800);
  check('삭제: 확인 창 없이 DELETE', calls.at(-1).m === 'DELETE' && calls.at(-1).id === 'C2' && await cards(page) === 5 && !(await modalOpen(page)) && dialogs.length === 0, calls.at(-1));
  check('되돌리기 알림이 보인다', await text(page, '.admin-toast-action') === '되돌리기');
  await page.click('.admin-toast-action');
  await wait(800);
  check('되돌리기: 같은 id와 등록 시각으로 다시 만든다', calls.at(-1).m === 'POST' && calls.at(-1).body.id === 'C2' && calls.at(-1).body.createdAt === '2026-01-01T00:00:00.000Z' && calls.at(-1).body.companyName === '다라중공업' && await cards(page) === 6, calls.at(-1));

  // 강의 이력에서 가져오기(확인 창은 그대로)
  ctx.acceptDialogs = true;
  await page.click('#importBtn');
  await wait(1200);
  const imported = calls.slice(-2);
  check('강의 이력에서 가져오기: 없는 고객사만 계약완료로', dialogs.length === 1 && imported.every((c) => c.m === 'POST' && c.body.status === 'contract') && imported.map((c) => c.body.companyName).join() === '자차제약,타파물산' && await cards(page) === 8, imported);
  ctx.acceptDialogs = false;

  // AI 비서 연동
  const before = loads();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('ailab:data-changed', { detail: { table: 'clients' } })));
  await wait(600);
  check('AI 비서가 데이터를 바꾸면 다시 불러온다', loads() === before + 1 && await page.evaluate(() => !!document.querySelector('.aip-fab')));

  check('가로 넘침·오류 없음(1440)', await noOverflow(page) && errors.length === 0, errors);
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: 'crm-desktop.jpg', type: 'jpeg', quality: 70 });
  await page.close();
}

// ───────── 모바일 ─────────
{
  const { page, errors } = await open(MOBILE);
  check('모바일: 가로 넘침 없음', await noOverflow(page));
  check('모바일: 상태 5칸과 도구줄 버튼이 화면 안에 있다', await page.evaluate(() => [...document.querySelectorAll('.pipe-card, .toolbar .btn, .toolbar .form-control')].every((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; })));
  await page.screenshot({ path: 'crm-mobile.jpg', type: 'jpeg', quality: 70 });
  await page.tap('.client-card[data-id="C1"]');
  check('모바일: 정보 창이 화면 안에 열린다', await modalOpen(page) && await page.evaluate(() => { const r = document.querySelector('#modalBg .modal').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; }));
  check('콘솔 오류 없음(모바일)', errors.length === 0, errors);
  await page.close();
}

await browser.close();
done();
```

- [ ] **Step 3: 실행**

Run: `node crm-check.mjs "<저장소 루트 절대 경로>"`
Expected: 모든 줄이 `OK`, 마지막 줄 `모두 통과 (27항목)`

Run: `node shell-check.mjs "<저장소 루트 절대 경로>"`
Expected: `모두 통과 (42항목)` (세 화면 모두)

`crm-desktop.jpg`·`crm-mobile.jpg`를 열어 밝은 테마에서 상태 색·배지·카드가 읽히는지, 배치가 깨지지 않았는지 눈으로 확인한다.

- [ ] **Step 4: 단위 테스트와 커밋**

Run: `node --test "js/test/*.test.mjs"`
Expected: `# pass 32`, `# fail 0`

```bash
git add crm/index.html
git commit -m "feat(crm): 밝은 테마와 공통 틀, 삭제 되돌리기, CSV 내보내기, 한국시간 D-day

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 6: AI 비서 패널이 공통 틀의 API 호출을 쓰게

**Files:**
- Modify: `js/assistant-panel.js`

**Interfaces:**
- Consumes: `window.AilabAdmin.api(path, options)` — 실패하면 `status`가 붙은 `Error`(패널이 404를 보관 기간 만료로 다루는 데 쓴다)
- Produces: 패널의 동작과 화면은 그대로. 패널 안의 `api(path, body)`는 `body`가 있으면 POST, 없으면 GET

패널은 강의 이력과 고객사 화면에만 실린다. 두 화면 모두 Task 4·5에서 공통 틀을 쓰게 됐으므로 이제 패널의 토큰 복사본을 지울 수 있다. 색은 건드리지 않는다.

- [ ] **Step 1: 머리말 주석 고치기**

파일 맨 위 주석(1~6행)을 아래로 바꾼다.

```js
/* AI 비서 패널 — lectures.html / crm 공용
 * 사용: <script src="/js/assistant-markdown.js" defer></script>
 *       <script src="/js/assistant-panel.js" defer></script>
 * 전제: 페이지가 공통 틀(/js/admin-shell.js)을 먼저 싣는다. 토큰과 401 처리는 AilabAdmin.api가 맡는다.
 * 서버가 대화를 보관하고(7일), 패널은 대화 id만 sessionStorage에 둔다.
 */
```

- [ ] **Step 2: 주소·토큰 상수 지우기**

아래 네 줄(8~11행)을 지운다. `CONV_KEY`·`WIDE_KEY`·`POLL_MS`는 남긴다.

```js
  const API_URL = 'https://tnibst6km5.execute-api.ap-northeast-2.amazonaws.com/prod';
  const COGNITO_URL = 'https://cognito-idp.ap-northeast-2.amazonaws.com/';
  const CLIENT_ID = '7dpeoqp3n1870th6u6qbsj09mu';
  const TOKEN_KEY = 'ailab_tokens';
```

- [ ] **Step 3: 토큰 코드와 API 함수 교체**

`  /* ── 토큰 (lectures.html과 동일 로직) ── */`(25행)부터 `  /* ── 스타일 ── */`(78행) 직전까지를 아래로 바꾼다.

```js
  /* ── API: 토큰을 붙이고 401을 다루는 일은 공통 틀이 한다 ── */
  function api(path, body) {
    // 새 패널 파일과 캐시된 옛 페이지가 잠깐 섞일 수 있다(공통 틀이 없는 페이지)
    if (!window.AilabAdmin) return Promise.reject(new Error('화면을 새로고침한 뒤 다시 시도해 주세요.'));
    return window.AilabAdmin.api(path, body ? { method: 'POST', body: JSON.stringify(body) } : undefined);
  }

```

- [ ] **Step 4: 지운 것이 남아 있지 않은지 확인**

Run: `grep -c 'cognito-idp\|ailab_tokens\|refreshTokens\|parseJwt\|API_URL' js/assistant-panel.js`
Expected: `0`

- [ ] **Step 5: 패널 검증 스크립트 작성**

AI 비서 재설계 때의 `panel-check.mjs`(12항목)를 검증 도구 `lib.mjs`에 맞게 옮기고 세 항목을 더했다(15항목).

<!-- scratch: panel-check.mjs -->
```js
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, wait, makeTokens, launch, reporter, openPage } from './lib.mjs';

const tokens = makeTokens();
// 전부 가상 데이터
const lectures = [{ id: 'L1', date: '2026-11-03', name: 'AI 리터러시', client: '가나전자', fee: 1000000, taxDeduction: 'none', paymentStatus: 'pending' }];

// 가짜 서버: 질문 → 진행 1회 → 확인 대기 → 승인 → 완료
const TABLE = '| 월 | 건수 |\n|---|---:|\n| 2026-10 | 2 |\n| 2026-11 | 1 |';
let step = 0, lectureLoads = 0;
const posts = [];
const user = { role: 'user', text: '11월 3일 강의 입금 완료로 바꾸고 월별 건수 알려줘' };
const card = { toolUseId: 'w1', name: 'update_lecture', title: '강의 수정 · 2026-11-03 가나전자 · AI 리터러시', rows: [{ label: '입금 여부', before: '대기', after: '완료' }] };
const snaps = [
  { status: 'running', view: [user], events: ['강의 조회 중'], pending: [] },
  { status: 'needs_confirmation', view: [user, { role: 'assistant', text: '입금 완료로 바꾸겠습니다.' }], events: ['강의 조회 중', '강의 수정 준비 중'], pending: [card] },
  { status: 'running', view: [user, { role: 'assistant', text: '입금 완료로 바꾸겠습니다.' }], events: [], pending: [] },
  { status: 'idle', view: [user, { role: 'assistant', text: '입금 완료로 바꾸겠습니다.' }, { role: 'action', toolUseId: 'w1', title: card.title, table: 'lectures', outcome: 'done' }, { role: 'assistant', text: '## 결과\n**입금 완료**로 바꿨습니다.\n\n' + TABLE + '\n\n<img src=x onerror=alert(1)>' }], events: [], pending: [] },
];
const api = ({ method, path: p, body, auth }) => {
  if (p === '/lectures' && method === 'GET') { lectureLoads++; return { body: { items: lectures } }; }
  if (p === '/clients' && method === 'GET') return { body: { items: [] } };
  if (p === '/assistant' && method === 'POST') { posts.push({ body, auth }); if (body.decisions) step = 2; return { status: 202, body: { conversationId: 'conv-1' } }; }
  if (p.startsWith('/assistant/') && method === 'GET') { const snap = snaps[step]; if (step === 0 || step === 2) step++; return { body: snap }; }
  return null;
};

const { check, done } = reporter();
const browser = await launch();

// ───────── 강의 이력 화면에서 전체 흐름 ─────────
{
  const { page, errors, dialogs } = await openPage(browser, { url: '/lectures.html', viewport: { width: 1280, height: 860 }, tokens, api });
  const loadsBefore = lectureLoads;

  await page.click('.aip-fab');
  check('열면 인사말과 추천 질문이 보인다', await page.evaluate(() => !!document.querySelector('.aip-msg.ai') && getComputedStyle(document.querySelector('.aip-suggest')).display !== 'none'));
  await page.type('.aip-input textarea', user.text);
  await page.keyboard.press('Enter');
  await wait(600);
  check('진행 단계가 보인다', await page.evaluate(() => (document.querySelector('.aip-progress') || {}).textContent === '강의 조회 중'));
  check('요청에 공통 틀의 토큰이 붙는다', posts.length === 1 && posts[0].auth === 'Bearer ' + tokens.idToken && posts[0].body.text === user.text, posts[0]);
  await wait(2000);
  check('확인 카드에 이전 → 이후가 보인다', await page.evaluate(() => { const c = document.querySelector('.aip-card'); return !!c && c.textContent.includes('입금 여부') && c.querySelector('.before').textContent === '대기' && c.textContent.includes('완료'); }));
  check('승인 전에는 목록을 다시 불러오지 않는다', lectureLoads === loadsBefore);
  await page.click('.aip-confirm .go');
  await wait(2500);
  check('승인 요청이 전송됐다', JSON.stringify(posts.at(-1).body) === JSON.stringify({ conversationId: 'conv-1', decisions: [{ toolUseId: 'w1', approved: true }] }), posts.at(-1));
  check('완료 표시가 보인다', await page.evaluate(() => (document.querySelector('.aip-act.done') || {}).textContent.includes('완료')));
  check('표·제목·굵게가 서식으로 보인다', await page.evaluate(() => { const a = [...document.querySelectorAll('.aip-msg.ai')].at(-1); return !!a.querySelector('table td') && !!a.querySelector('h4') && !!a.querySelector('strong') && !!a.querySelector('.aip-tablewrap'); }));
  check('답변 속 HTML은 실행되지 않는다', await page.evaluate(() => !document.querySelector('.aip-msg img')) && dialogs.length === 0);
  check('변경 후 강의 목록을 다시 불러왔다', lectureLoads === loadsBefore + 1, [loadsBefore, lectureLoads]);
  check('대화 id를 sessionStorage에 저장했다', await page.evaluate(() => sessionStorage.getItem('ailab_assistant_conversation') === 'conv-1'));
  check('패널은 어두운 색 그대로다', await page.evaluate(() => getComputedStyle(document.querySelector('.aip-panel')).backgroundColor) === 'rgba(17, 20, 38, 0.97)');
  await page.screenshot({ path: 'panel-check.jpg', type: 'jpeg', quality: 70 });
  await page.click('.aip-new');
  check('새 대화는 화면과 저장된 id를 비운다', await page.evaluate(() => sessionStorage.getItem('ailab_assistant_conversation') === null && document.querySelectorAll('.aip-msg.user').length === 0));
  check('콘솔 오류 없음', errors.length === 0, errors);
  await page.close();
}

// ───────── 고객사 화면에서도 열린다 ─────────
{
  const { page, errors } = await openPage(browser, { url: '/crm/', viewport: { width: 1280, height: 860 }, tokens, api });
  await page.click('.aip-fab');
  const source = await readFile(path.join(ROOT, 'js/assistant-panel.js'), 'utf8');
  check('고객사 화면에서도 패널이 열리고, 패널 파일에 토큰 코드가 없다', await page.evaluate(() => document.querySelector('.aip-panel').classList.contains('open') && !!document.querySelector('.aip-msg.ai')) && !/cognito-idp|ailab_tokens/.test(source) && errors.length === 0, errors);
  await page.close();
}

await browser.close();
done();
```

- [ ] **Step 6: 실행**

Run: `node panel-check.mjs "<저장소 루트 절대 경로>"`
Expected: 모든 줄이 `OK`, 마지막 줄 `모두 통과 (15항목)`

`panel-check.jpg`를 열어 밝은 화면 위에서 어두운 패널이 깨지지 않았는지 눈으로 확인한다.

- [ ] **Step 7: 커밋**

```bash
git add js/assistant-panel.js
git commit -m "refactor(assistant): 패널의 토큰 복사본을 지우고 공통 틀의 API 호출 사용

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

### Task 7: 전체 검증과 설계 문서 갱신

**Files:**
- Modify: `docs/superpowers/specs/2026-11-12-admin-screens-design.md`

**Interfaces:**
- Consumes: Task 1~6의 결과 전체

- [ ] **Step 1: 단위 테스트 전체**

Run: `node --test "js/test/*.test.mjs"`
Expected: `# pass 32`, `# fail 0`

Run: `node --test "aws/lambda/test/*.test.mjs"`
Expected: `# pass 44`, `# fail 0` (백엔드는 건드리지 않았다)

- [ ] **Step 2: 화면 검증 전체**

임시 폴더에서 차례로 실행한다.

Run: `node shell-check.mjs "<저장소 루트 절대 경로>"`
Expected: `모두 통과 (42항목)`

Run: `node lectures-check.mjs "<저장소 루트 절대 경로>"`
Expected: `모두 통과 (45항목)`

Run: `node crm-check.mjs "<저장소 루트 절대 경로>"`
Expected: `모두 통과 (27항목)`

Run: `node panel-check.mjs "<저장소 루트 절대 경로>"`
Expected: `모두 통과 (15항목)`

- [ ] **Step 3: 세 화면에 복사본이 남지 않았는지 확인**

Run: `grep -l 'cognito-idp\|USER_PASSWORD_AUTH\|REFRESH_TOKEN_AUTH' lectures.html crm/index.html crm/visitors.html js/assistant-panel.js js/admin-shell.js`
Expected: `js/admin-shell.js` 한 줄만

Run: `grep -c 'prefers-color-scheme' lectures.html crm/index.html crm/visitors.html css/admin.css`
Expected: 네 파일 모두 `:0`

Run: `grep -n 'ailab_tokens' js/admin-shell.js js/track.js`
Expected: 두 파일에 각각 나온다(저장 위치가 그대로다)

- [ ] **Step 4: 눈으로 확인**

임시 폴더의 캡처를 연다: `shell-*-desktop.jpg`·`shell-*-mobile.jpg`(세 화면), `lectures-desktop.jpg`, `lectures-mobile.jpg`, `crm-desktop.jpg`, `crm-mobile.jpg`, `panel-check.jpg`.
세 화면의 상단 메뉴가 같은 모양인지, 현재 화면 표시가 맞는지, 밝은 테마에서 읽기 어려운 글자가 없는지 본다. 문제가 있으면 해당 태스크의 파일을 고치고 그 태스크의 검증을 다시 통과시킨 뒤 커밋한다.

```bash
git add -A css js lectures.html crm
git commit -m "fix(admin): 화면 검증에서 드러난 문제 수정

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

(고친 것이 없으면 이 커밋은 건너뛴다.)

- [ ] **Step 5: 설계 문서에 달라진 점 적기**

`docs/superpowers/specs/2026-11-12-admin-screens-design.md`의 `### 검증`(2단계 절) 바로 앞에 아래를 넣는다.

```markdown
### 구현하며 정한 것 (2026-11-25)

- `css/admin.css`에 표는 넣지 않았다. 강의 표와 방문자 순위 표는 구조가 달라 함께 쓸 규칙이 없다.
- 강의 화면 로고 옆의 "AWS 연결됨" 표시를 없앴다. 불러오기 실패는 알림으로 알린다.
- 직접 로그아웃하면 토큰을 지우고 페이지를 새로 연다. 세션 만료(토큰 갱신 실패, 401 반복)는 새로 열지 않고
  로그인 화면만 덮으며, 다시 로그인하면 `ready` 콜백이 다시 불려 데이터를 불러온다.
- `ready(callback)`은 로그인될 때마다 호출된다.
- 고객사 화면의 한국시간 날짜·남은 날 수·CSV 계산은 `js/crm-utils.js`(`window.CrmUtils`)로 뺐다.
- CSV는 화면에 보이는 목록(상태 필터·검색·정렬 그대로)을 내보낸다. `=`·`+`·`-`·`@`로 시작하는 값과
  0으로 시작하는 숫자는 앞에 탭을 붙여 Excel이 글자로 읽게 한다.
- 공통 틀은 `defer`로 실리므로 각 화면은 `DOMContentLoaded` 뒤에 `AilabAdmin.ready(...)`를 부른다.
```

- [ ] **Step 6: 커밋**

```bash
git add docs/superpowers/specs/2026-11-12-admin-screens-design.md
git commit -m "docs: 관리자 화면 2단계에서 정한 것을 설계 문서에 반영

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
```

---

## 배포할 때

- 정적 파일만 바뀐다. `main`에 병합한 뒤 사용자가 "배포해줘"라고 하면 push한다. AWS 배포는 없다.
- 배포 뒤 확인: `https://leadership.ai.kr/css/admin.css`와 `/js/admin-shell.js`가 200인지, 세 화면의 HTML이 저장소와 같은지.
- 실제 계정 로그인은 사용자가 확인한다(설계 문서의 검증 절). 확인할 것: 세 화면에서 로그인이 유지되는지, 로그아웃, 고객사 삭제 되돌리기 한 건, 내보낸 CSV를 Excel로 열었을 때 한글과 전화번호 앞자리 0.
- 브라우저가 옛 페이지와 새 스크립트를 잠깐 섞어 쓸 수 있다(GitHub Pages 캐시 약 10분). 화면이 이상하면 새로고침(Ctrl+F5)을 안내한다.

## Self-Review 결과

- **설계 대비(2단계 절):** 공통 파일 `css/admin.css`·`js/admin-shell.js`(Task 2·3), `window.AilabAdmin`의 `ready`·`api`·`toast`·`signOut`·`user`(Task 3), 401 한 번 갱신·한 번 재시도·그래도 401이면 로그인 화면(Task 2의 단위 테스트, Task 3의 화면 검증), 상단 메뉴와 768px 이하 메뉴 버튼(Task 3), `NEW_PASSWORD_REQUIRED`를 세 화면 모두에서(공통 틀 하나가 그리므로. Task 3의 화면별 검증이 칸의 존재를 확인), 토큰 저장 위치·형식 유지(Task 2·3·7), 강의 이력의 자체 코드 제거와 다크 모드 블록 삭제(Task 4), 고객사의 밝은 테마·삭제 되돌리기·CSV(UTF-8 BOM)·한국시간 D-day(Task 1·5), 방문자의 밝은 테마(Task 3), 패널이 `AilabAdmin.api`를 쓰고 색은 그대로(Task 6), 검증의 로그인 흐름 여섯 가지와 세 화면 1440px·390px(Task 3~7). 실제 계정 로그인은 배포 뒤 사용자 확인으로 남긴다.
- **설계와 달라진 점:** 위 "설계와 달라지는 점" 표의 여섯 가지. Task 7에서 설계 문서에 적는다.
- **이름 일치:** `createSession`의 반환(`getToken`·`user`·`signIn`·`signOut`·`api`)과 `onSignedOut`의 이유 값(`'user'`·`'expired'`), `signIn`의 결과(`signedIn`·`needsNewPassword`), `AilabAdmin`의 다섯 멤버, 공통 틀이 그리는 요소(`.admin-header`·`.admin-nav`·`.admin-email`·`.admin-logout`·`.admin-menu-toggle`·`#adminMenu`·`#loginScreen`·`#loginEmail`·`#loginPassword`·`#loginNewPassword`·`#loginBtn`·`#loginError`·`.admin-login-sub`·`.admin-toasts`·`.admin-toast`·`.admin-toast-action`), `body.admin-in`·`.admin-main`, `--admin-header-height`, `CrmUtils`의 세 함수, 고객사 화면의 요소 id, 검증 도구의 내보내기(`ROOT`·`ORIGIN`·`wait`·`makeTokens`·`launch`·`reporter`·`openPage`·`shown`·`text`·`noOverflow`·`MOBILE`)가 만드는 태스크와 쓰는 태스크·검증 스크립트에서 같다.
- **검증 항목 수:** 단위 테스트 13 → 17(Task 1) → 32(Task 2). 화면 검증은 공통 틀 42(방문자만 28, 방문자+강의 35), 강의 이력 45, 고객사 27, 패널 15.

## 실행 중 달라진 점 (2026-11-25)

화면과 공통 틀의 코드는 계획 그대로 들어갔다. 고친 것은 검증 도구 두 군데다.

- **검증 도구의 저장소 분리**: `lib.mjs`의 `openPage`가 페이지마다 브라우저 컨텍스트를 따로 만든다. 처음에는 한 브라우저의 `localStorage`를 함께 써서, 앞 시나리오의 가짜 토큰이 "로그인 안 된 상태" 시나리오로 넘어가 한 항목이 실패했다.
- **알림 버튼 클릭 전 대기**: `shell-check.mjs`가 알림을 띄운 직후 버튼을 눌러, 등장 애니메이션(0.3초) 도중이라 클릭이 실패했다. 0.4초 기다린 뒤 누른다.

계획에 없던 확인을 두 가지 더 했다(가짜 인증 서버, 가짜 데이터).

- 로그인 화면을 1440px·390px에서 캡처해 배치를 확인했다.
- 강의 등록 창에 값을 쓰던 중 세션이 만료되면 로그인 화면이 덮이고, 다시 로그인하면 창과 입력 값이 그대로 남아 있음을 확인했다.
