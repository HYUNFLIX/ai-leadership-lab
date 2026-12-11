import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const St = createRequire(import.meta.url)('../lecture-story.js');

// 2025: 가나전자 1건 / 2026: 가나전자 3건(연속 3일), 마바식품 1건(새 고객), 다라 1건(주말·예정)
const L = [
  { id: 'p', date: '2025-05-01', client: '가나전자', name: 'AI 교육', fee: 1000000, duration: 2, audience: '팀장', location: '서울' },
  { id: 'a', date: '2026-03-02', client: '가나전자', name: '리더십 Re:Frame', fee: 2000000, duration: 4, audience: '팀장', location: '여의도' },
  { id: 'b', date: '2026-03-03', client: '(주)가나전자', name: '리더십 Re:Frame', fee: 2000000, duration: 4, audience: '파트장', location: '여의도' },
  { id: 'c', date: '2026-03-04', client: '가나전자', name: 'AI 실무 활용', fee: 3000000, duration: 8, audience: '신입사원', location: '수원' },
  { id: 'd', date: '2026-07-10', client: '마바식품', name: 'AI 트렌드', fee: 1500000, duration: 3, audience: '임원', location: '부산' },
  { id: 'e', date: '2026-12-19', client: '다라', name: '바이브코딩', fee: 500000, duration: 2, audience: '', location: '' },
];
const TODAY = '2026-12-11';

test('storyData: 건수·시간·고객사·새 고객·연속 강의일·바쁜 주와 달', () => {
  const d = St.storyData(L, '2026', TODAY, 'fee');
  assert.equal(d.count, 5);
  assert.equal(d.hours, 21);
  assert.equal(d.scheduled, 1);
  assert.equal(d.clientCount, 3);
  assert.equal(d.clients[0].name, '가나전자');
  assert.equal(d.clients[0].count, 3);
  assert.equal(d.newClients, 2);
  assert.deepEqual(d.newClientIds, ['d', 'e']);
  assert.equal(d.biggest.id, 'c');
  assert.deepEqual([d.streak.length, d.streak.from, d.streak.to], [3, '2026-03-02', '2026-03-04']);
  assert.deepEqual(d.streak.lectureIds, ['a', 'b', 'c']);
  assert.equal(d.busyWeek.from, '2026-03-02');
  assert.equal(d.busyWeek.count, 3);
  assert.equal(d.busyMonth.month, 3);
  assert.equal(d.daily['2026-03-03'], 1);
  assert.equal(d.weekendShare, 1 / 5);
  assert.equal(d.repeatShare, 3 / 5);
  assert.equal(d.firstYear, false);
  assert.equal(St.storyData(L, '2025', TODAY, 'fee').firstYear, true);
});

test('persona: 규칙대로 꾸밈말·주제·역할, 이유와 함께', () => {
  const d = St.storyData(L, '2026', TODAY, 'fee');
  const p = St.persona(d);
  assert.equal(p.title, '다시 찾는 리더십 리더 교육가');
  assert.deepEqual(p.reasons, ['다시 부른 고객사 강의 60%', '가장 많은 주제 「리더십」', '가장 많이 만난 대상 팀장·리더']);
  const far = Object.assign({}, d, { regions: [1, 2, 3, 4, 5].map((n) => ({ name: 'r' + n, count: 1 })) });
  assert.ok(St.persona(far).title.startsWith('전국을 누비는'));
  const plain = Object.assign({}, d, { regions: [], weekendShare: 0, repeatShare: 0, avgHours: 4, topics: [], audiences: [] });
  assert.equal(St.persona(plain).title, '꾸준한 AI 기업교육 전문가');
});

test('pickScenes: 조건이 맞는 장면만, 처음과 끝은 요약과 공유 카드', () => {
  const d = St.storyData(L, '2026', TODAY, 'fee');
  const ids = St.pickScenes(d, 'fee').map((s) => s.id);
  assert.deepEqual(ids, ['summary', 'calendar', 'biggest', 'busiest', 'top_client', 'rhythm', 'new_clients', 'persona', 'one_line', 'share']);
  const sc = St.pickScenes(d, 'fee');
  assert.equal(sc[0].line.text, '2026년, 5번 강의하고 21시간 동안 고객사 3곳과 함께했습니다.');
  assert.equal(sc[2].line.text, '가장 큰 강의는 가나전자 「AI 실무 활용」, 300만 원이었습니다.');
  assert.equal(sc[3].lines[0].text, '3월 2일부터 3일 내리 강의했습니다.');
  // 첫해에는 새 고객 장면이 없고, 한 번씩만 강의한 해에는 단골·바쁜 때가 빠진다
  const first = St.pickScenes(St.storyData(L, '2025', TODAY, 'fee'), 'fee').map((s) => s.id);
  assert.deepEqual(first, ['summary', 'calendar', 'biggest', 'persona', 'one_line', 'share']);
  assert.deepEqual(St.pickScenes(St.storyData(L, '2024', TODAY, 'fee'), 'fee'), []);
});

test('문장 틀에는 숫자를 직접 쓰지 않는다', () => {
  Object.entries(St.LINES).forEach(([k, t]) => assert.ok(!/[0-9]/.test(t.replace(/\{fact:[a-z0-9_]+\}/g, '')), k));
});

test('공유 카드 내용에는 금액이 없고, 고객사 이름은 고를 때만', () => {
  const d = St.storyData(L, '2026', TODAY, 'fee');
  const plain = St.cardContent(d, {});
  assert.deepEqual(plain.clients, []);
  assert.ok(!/원|만\s|억/.test(JSON.stringify(plain)), JSON.stringify(plain));
  assert.deepEqual(plain.stats.map((s) => s.value), ['5번', '21시간', '3곳', '2곳']);
  assert.deepEqual(St.cardContent(d, { clientNames: true }).clients, ['가나전자', '다라', '마바식품']);
});
