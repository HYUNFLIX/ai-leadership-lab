import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const A = createRequire(import.meta.url)('../lecture-analytics.js');

// 2025년: 가나전자 2건, 다라중공업 1건 / 2026년: 가나전자(표기 다름) 1건, 마바식품 2건, 예정 1건
const L = [
  { id: 'a', date: '2025-03-03', client: '가나전자', duration: 4, fee: 2000000, taxDeduction: '3.3', paymentStatus: 'paid' },
  { id: 'b', date: '2025-06-13', client: '가나전자', duration: 2, fee: 1000000, taxDeduction: '3.3', paymentStatus: 'paid' },
  { id: 'c', date: '2025-11-20', client: '다라중공업', duration: 8, fee: 3000000, taxDeduction: '8.8', paymentStatus: 'paid' },
  { id: 'd', date: '2026-02-02', client: '(주)가나 전자', duration: 4, fee: 4000000, taxDeduction: '3.3', paymentStatus: 'paid' },
  { id: 'e', date: '2026-05-08', client: '마바식품', duration: 2, fee: 2000000, taxDeduction: 'none', paymentStatus: 'pending' },
  { id: 'f', date: '2026-05-09', client: '마바식품', duration: 0, fee: 1000000, taxDeduction: 'none', paymentStatus: 'paid' },
  { id: 'g', date: '2026-12-20', client: '사아은행', duration: 3, fee: 3000000, taxDeduction: '3.3', paymentStatus: 'pending' },
  { id: 'h', client: '날짜없음', fee: 500000 },
];
const TODAY = '2026-06-30';

test('날짜 도우미: 요일은 월요일 0, 한국시간 오늘', () => {
  assert.equal(A.weekdayOf('2026-12-07'), 0); // 월
  assert.equal(A.weekdayOf('2026-12-13'), 6); // 일
  assert.equal(A.addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(A.daysBetween('2026-01-01', '2026-01-31'), 30);
  assert.equal(A.todayKST(Date.UTC(2026, 11, 10, 16, 0)), '2026-12-11');
  assert.deepEqual(A.monthKeys('2025-11-15', '2026-02-01'), ['2025-11', '2025-12', '2026-01', '2026-02']);
});

test('normalizeClient: (주)·주식회사·공백을 무시한다', () => {
  assert.equal(A.normalizeClient('(주)가나 전자'), A.normalizeClient('가나전자'));
  assert.equal(A.normalizeClient('가나전자 주식회사'), '가나전자');
  assert.equal(A.normalizeClient('㈜ABC'), 'abc');
  assert.equal(A.normalizeClient(undefined), '');
});

test('periodRange: 올해는 오늘까지 세고, 작년 같은 기간과 비교한다', () => {
  const r = A.periodRange('2026', L, TODAY);
  assert.equal(r.from, '2026-01-01');
  assert.equal(r.to, TODAY);
  assert.equal(r.spanTo, '2026-12-31');
  assert.deepEqual(r.prev, { from: '2025-01-01', to: '2025-06-30' });
  assert.deepEqual(r.prev2, { from: '2024-01-01', to: '2024-06-30' });

  const past = A.periodRange('2025', L, TODAY);
  assert.equal(past.to, '2025-12-31');
  assert.equal(past.prevLabel, '2024년');

  const recent = A.periodRange('recent', L, TODAY);
  assert.equal(recent.from, '2025-07-01');
  assert.equal(recent.prev.to, '2025-06-30');
  assert.equal(A.daysBetween(recent.prev.from, recent.prev.to), 364);

  const all = A.periodRange('all', L, TODAY);
  assert.equal(all.from, '2025-03-03');
  assert.equal(all.to, '2026-12-20');
  assert.equal(all.prev, null);
});

test('rateParts: 시간이나 금액이 없는 강의는 단가에서 뺀다', () => {
  const r = A.rateParts(L.filter((l) => ['d', 'e', 'f'].includes(l.id)), 'fee');
  assert.equal(r.sum, 6000000);
  assert.equal(r.hours, 6);
  assert.equal(r.rate, 1000000);
  assert.equal(r.excluded, 1);
});

test('kpis: 올해(오늘까지)와 작년 같은 기간', () => {
  const r = A.periodRange('2026', L, TODAY);
  const { items } = A.kpis(L, r, 'fee', TODAY);
  const k = Object.fromEntries(items.map((i) => [i.id, i]));
  assert.equal(items.length, 8);

  // 올해 오늘까지: d, e, f (예정 g는 빠진다) / 작년 같은 기간: a, b
  assert.equal(k.revenue.value, 7000000);
  assert.equal(k.revenue.delta, (7000000 - 3000000) / 3000000);
  assert.deepEqual(k.revenue.lectureIds, ['d', 'e', 'f']);
  assert.equal(k.count.value, 3);
  assert.equal(k.hourly.value, 1000000);           // 600만 ÷ 6시간 (f는 시간 0이라 제외)
  assert.equal(k.average.value, 7000000 / 3);
  assert.equal(k.clients.value, 2);                 // 가나전자(표기 달라도 같은 곳), 마바식품
  assert.match(k.clients.sub, /처음 강의한 곳 1곳/);

  // 재의뢰: 작년 같은 기간 고객(가나전자) 1곳 중 1곳
  assert.equal(k.repeat.value, 1);
  assert.deepEqual(k.repeat.lectureIds, ['d']);
  assert.equal(k.repeat.delta, null);               // 재작년 고객이 없어 비교 불가

  assert.equal(k.top5.value, 1);
  assert.equal(k.top5.good, 'down');
  assert.equal(k.outstanding.value, 2000000);       // e: 미수, 오늘 이전
  assert.deepEqual(k.outstanding.lectureIds, ['e']);
  assert.match(k.outstanding.sub, /1건 · 강의 후 평균 53일/);
  assert.equal(k.revenue.trend.length, 12);
});

test('kpis: 실지급액 기준이면 세금을 뺀 금액으로 센다', () => {
  const r = A.periodRange('2026', L, TODAY);
  const { items } = A.kpis(L, r, 'net', TODAY);
  assert.equal(items[0].value, 3868000 + 2000000 + 1000000);
  assert.equal(items[0].label, '실지급액');
});

test('kpis: 전체 보기는 비교 값이 없다', () => {
  const r = A.periodRange('all', L, TODAY);
  const { items } = A.kpis(L, r, 'fee', TODAY);
  assert.equal(items[0].value, 16000000);
  assert.ok(items.every((i) => i.delta === null));
});

test('monthBuckets: 구간의 모든 달을 만들고 예정 강의를 따로 센다', () => {
  const months = A.monthBuckets(L, '2026-01-01', '2026-12-31', 'fee', TODAY);
  assert.equal(months.length, 12);
  assert.equal(months[4].key, '2026-05');
  assert.equal(months[4].count, 2);
  assert.equal(months[4].money, 3000000);
  assert.equal(months[11].scheduled, 1);
  assert.deepEqual(months[11].lectureIds, ['g']);
});

test('trend12: 끝 달을 포함한 12개월', () => {
  const t = A.trend12(L, '2026-06-30', 'fee', 'count');
  assert.equal(t.length, 12);
  assert.deepEqual(t, [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 2, 0]); // 2025-07 … 2026-06
});

test('weekdayStats: 요일별 건수와 단가', () => {
  const days = A.weekdayStats(L, 'fee');
  assert.equal(days.length, 7);
  assert.equal(days[0].count, 2); // 월: a, d
  assert.equal(days[4].count, 2); // 금: b, e
  assert.equal(days[5].count, 1); // 토: f
  assert.equal(days[0].rate, 6000000 / 8);
  assert.equal(days[5].rate, 0);  // 시간 0
});

test('calendarWeeks: 월요일부터 7칸씩, 구간 밖은 null', () => {
  const weeks = A.calendarWeeks('2026-01-01', '2026-12-31');
  assert.equal(weeks.length, 53);
  assert.deepEqual(weeks[0], [null, null, null, '2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04']);
  assert.ok(weeks.every((w) => w.length === 7));
  assert.equal(weeks[52][3], '2026-12-31');
  assert.equal(weeks[52][4], null);
});

test('dailyMap · levelScale: 강의 없는 날은 0단계', () => {
  const map = A.dailyMap(L, 'fee');
  assert.equal(map['2026-05-08'].money, 2000000);
  const level = A.levelScale(Object.values(map).map((d) => d.money));
  assert.equal(level(0), 0);
  assert.equal(level(4000000), 4);
  assert.ok(level(1000000) >= 1);
});

test('rangeSummary: 거꾸로 드래그해도 같은 결과', () => {
  const s = A.rangeSummary(L, '2026-05-31', '2026-05-01', 'fee');
  assert.equal(s.from, '2026-05-01');
  assert.equal(s.days, 31);
  assert.equal(s.count, 2);
  assert.equal(s.money, 3000000);
  assert.equal(s.rate, 1000000);
  assert.deepEqual(s.lectureIds, ['e', 'f']);
});

test('표기: 금액·시간·비율·증감', () => {
  assert.equal(A.formatMoney(83350000), '8,335만 원');
  assert.equal(A.formatMoney(123456789), '1.23억 원');
  assert.equal(A.formatMoney(260000), '26만 원');
  assert.equal(A.formatMoney(55000), '5.5만 원');
  assert.equal(A.formatMoney(5000), '5,000원');
  assert.equal(A.formatMoneyShort(150000000), '1.5억');
  assert.equal(A.formatMoneyShort(5000000), '500만');
  assert.equal(A.formatHours(153.5), '153.5시간');
  assert.equal(A.formatPct(0.4321), '43%');
  assert.equal(A.formatDelta(0.25, 'pct'), '+25%');
  assert.equal(A.formatDelta(-0.05, 'pp'), '−5%p');
  assert.equal(A.formatDelta(null, 'pct'), '');
  assert.deepEqual(A.niceTicks(9000000), [0, 2500000, 5000000, 7500000, 10000000]);
});
