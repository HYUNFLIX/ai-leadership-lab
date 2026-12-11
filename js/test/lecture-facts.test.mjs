import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const X = require('../lecture-facts.js');
const A = require('../lecture-analytics.js');

test('문장 틀에는 숫자를 직접 쓰지 않는다(숫자는 모두 팩트에서)', () => {
  X.TEMPLATES.forEach((t) => {
    const bare = t.text.replace(/\{fact:[a-z0-9_]+\}/g, '');
    assert.ok(!/[0-9０-９]/.test(bare), t.id + ': ' + t.text);
    const used = [...t.text.matchAll(/\{fact:([a-z0-9_]+)\}/g)].map((m) => m[1]);
    used.forEach((id) => assert.ok(t.needs.includes(id), t.id + ' needs ' + id));
  });
});

test('parts · fill: 팩트 자리를 표시값으로, 없는 팩트면 null', () => {
  const facts = { a: { id: 'a', display: '23만 원' }, b: { id: 'b', display: '14%' } };
  assert.equal(X.fill('단가 {fact:a}, {fact:b} 상승', facts), '단가 23만 원, 14% 상승');
  assert.deepEqual(X.parts('{fact:a}!', facts).map((p) => (p.fact ? p.fact.id : p.text)), ['a', '!']);
  assert.equal(X.fill('{fact:zz}', facts), null);
});

const L = [
  { id: 'a', date: '2025-03-03', client: '가나전자', duration: 4, fee: 2000000, paymentStatus: 'paid' },
  { id: 'b', date: '2025-06-13', client: '가나전자', duration: 2, fee: 1000000, paymentStatus: 'paid' },
  { id: 'c', date: '2025-11-20', client: '다라중공업', duration: 8, fee: 3000000, paymentStatus: 'paid' },
  { id: 'd', date: '2026-02-02', client: '가나전자', duration: 4, fee: 4000000, paymentStatus: 'paid' },
  { id: 'e', date: '2026-05-08', client: '마바식품', contractor: '중개사', duration: 2, fee: 5000000, paymentStatus: 'pending' },
  { id: 'f', date: '2026-05-09', client: '마바식품', contractor: '중개사', duration: 4, fee: 3000000, paymentStatus: 'paid' },
];

test('buildFacts · insights: 조건에 맞는 문장만, 점수 순으로, 근거 강의와 함께', () => {
  const today = '2026-12-11';
  const range = A.periodRange('2026', L, today);
  const facts = X.buildFacts(L, range, 'fee', today);
  assert.equal(facts.rev_cur.display, '1,200만 원');
  assert.equal(facts.rev_dir.display, '늘었');
  assert.equal(facts.dep_name.display, '중개사');
  assert.equal(facts.aging_over_count.display, '1건');
  const list = X.insights(facts, 10);
  const ids = list.map((i) => i.id);
  assert.equal(ids[0], 'rev_change');
  assert.ok(ids.includes('aging_over'));
  assert.ok(ids.includes('dependency'));
  assert.ok(!ids.includes('forecast'));
  assert.ok(list.every((i, n) => n === 0 || list[n - 1].score >= i.score));
  const rev = list.find((i) => i.id === 'rev_change');
  assert.equal(rev.text, '2026년 매출은 1,200만 원으로 2025년 같은 기간보다 100% 늘었습니다.');
  assert.deepEqual(rev.lectureIds.sort(), ['d', 'e', 'f']);
  assert.ok(X.insights(facts, 2).length === 2);
});
