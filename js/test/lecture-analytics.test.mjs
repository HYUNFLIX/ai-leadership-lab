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

// ================ 2단계: 고객 · 계약주체 · 단가 ================

test('clientStats: 고객사별 묶음, 이름은 최근 표기, 첫·마지막 강의일은 전체 기준', () => {
  const rows = A.clientStats(L, L, 'fee');
  assert.deepEqual(rows.map((r) => r.key), ['가나전자', '마바식품', '다라중공업', '사아은행', '날짜없음']);
  assert.equal(rows[0].name, '(주)가나 전자');
  assert.equal(rows[0].money, 7000000);
  assert.equal(rows[0].count, 3);
  assert.equal(rows[0].first, '2025-03-03');
  assert.equal(rows[0].last, '2026-02-02');
  assert.equal(rows[0].share, 7000000 / 16500000);
  assert.deepEqual(rows[0].lectureIds, ['a', 'b', 'd']);
  // 구간을 좁혀도 첫 강의일은 전체에서 찾는다
  const only2026 = A.clientStats(L, L.filter((l) => (l.date || '').startsWith('2026')), 'fee');
  assert.equal(only2026[0].key, '가나전자');
  assert.equal(only2026[0].first, '2025-03-03');
  assert.equal(only2026[0].totalCount, 3);
});

test('pareto: 상위 몇 곳이 80%를 넘는지', () => {
  const p = A.pareto(A.clientStats(L, L, 'fee'));
  assert.equal(p.points.length, 5);
  assert.equal(p.reach, 4);
  assert.equal(p.points[4], 1);
  assert.equal(A.pareto([]).reach, null);
});

test('clientFlow: 연도별 신규 · 다시 온 고객 · 끊긴 고객', () => {
  assert.deepEqual(A.clientFlow(L), [
    { year: '2025', total: 2, fresh: 2, back: 0, lost: 0 },
    { year: '2026', total: 3, fresh: 2, back: 1, lost: 1 },
  ]);
});

test('cohorts: 첫 강의 연도로 묶은 고객의 해마다 금액', () => {
  const c = A.cohorts(L, 'fee');
  assert.deepEqual(c.years, ['2025', '2026']);
  assert.equal(c.rows.length, 2);
  assert.equal(c.rows[0].cohort, '2025');
  assert.equal(c.rows[0].size, 2);
  assert.equal(c.rows[0].cells['2025'].money, 6000000);
  assert.equal(c.rows[0].cells['2026'].money, 4000000);
  assert.equal(c.rows[0].cells['2026'].clients, 1);
  assert.equal(c.rows[1].cells['2025'].money, 0);
  assert.equal(c.rows[1].cells['2026'].count, 3);
});

test('followUps: 2번 이상, 마지막 강의 후 6개월, 예정 강의 없음', () => {
  const late = A.followUps(L, '2026-12-11', 'fee');
  assert.deepEqual(late.map((c) => c.key), ['가나전자', '마바식품']);
  assert.equal(late[0].daysSince, 312);
  assert.deepEqual(A.followUps(L, '2026-06-30', 'fee'), []);
  // 예정 강의가 있으면 마지막 강의일이 오늘 뒤라 빠진다
  const withFuture = L.concat([{ id: 'z', date: '2027-01-10', client: '가나전자', fee: 1 }]);
  assert.deepEqual(A.followUps(withFuture, '2026-12-11', 'fee').map((c) => c.key), ['마바식품']);
});

const C = [
  { id: '1', date: '2026-01-05', client: 'A사', contractor: '', fee: 1000000, duration: 2 },
  { id: '2', date: '2026-01-06', client: 'B사', contractor: '엑스퍼트', fee: 3000000, duration: 6 },
  { id: '3', date: '2026-01-07', client: 'C사', contractor: '엑스퍼트 ', fee: 2000000, duration: 4 },
  { id: '4', date: '2026-01-08', client: 'D사', contractor: 'D사', fee: 500000, duration: 1 },
  { id: '5', date: '2026-01-09', client: 'E사', contractor: '러닝크루', fee: 1500000, duration: 3 },
];

test('contractorStats: 비었거나 고객사와 같으면 직접 계약, 한 곳이 절반 넘으면 경고', () => {
  const s = A.contractorStats(C, 'fee');
  assert.equal(s.total, 8000000);
  assert.equal(s.rows[0].name, '엑스퍼트');
  assert.equal(s.rows[0].count, 2);
  assert.equal(s.rows[0].clients, 2);
  assert.equal(s.rows[0].share, 0.625);
  const direct = s.rows.find((r) => r.direct);
  assert.equal(direct.name, '직접 계약');
  assert.deepEqual(direct.lectureIds, ['1', '4']);
  assert.equal(s.directShare, 1500000 / 8000000);
  assert.equal(s.directRate, 500000);
  assert.equal(s.agencyRate, 500000);
  assert.equal(s.dependency.name, '엑스퍼트');
  assert.equal(A.contractorStats(C.slice(0, 1), 'fee').dependency, null);
});

test('contractorFlows: 작은 곳은 기타로 묶는다', () => {
  const f = A.contractorFlows(C, 'fee', { topContractors: 1, topClients: 2 });
  assert.deepEqual(f.left.map((n) => [n.name, n.value]), [['엑스퍼트', 5000000], ['기타 계약주체', 3000000]]);
  assert.deepEqual(f.right.map((n) => [n.name, n.value]), [['B사', 3000000], ['C사', 2000000], ['기타 고객사', 3000000]]);
  assert.deepEqual(f.links.map((l) => [l.source, l.target, l.value]), [
    ['엑스퍼트', 'b사', 3000000], ['#other', '#other', 3000000], ['엑스퍼트', 'c사', 2000000],
  ]);
});

test('rateList · boxStats · histogram', () => {
  assert.deepEqual(A.rateList(L, 'fee').map((r) => r.id), ['a', 'b', 'c', 'd', 'e', 'g']);
  const b = A.boxStats([1, 2, 3, 4, 100]);
  assert.equal(b.q1, 2);
  assert.equal(b.median, 3);
  assert.equal(b.q3, 4);
  assert.equal(b.whiskerHi, 4);
  assert.deepEqual(b.outliers, [100]);
  assert.equal(A.boxStats([]), null);
  assert.deepEqual(A.histogram([1, 2, 7], 5).map((x) => x.count), [2, 1]);
  assert.deepEqual(A.histogram([], 5), []);
});

test('lengthBuckets: 강의 길이별 시간당 단가', () => {
  const b = A.lengthBuckets(L, 'fee');
  assert.deepEqual(b.map((x) => x.count), [2, 3, 0, 1]);
  assert.equal(b[0].rate, 750000);
  assert.equal(b[1].rate, 9000000 / 11);
  assert.equal(b[2].rate, 0);
  assert.equal(b[3].rate, 375000);
});

test('monthlyMedianRate · rateExtremes', () => {
  const m = A.monthlyMedianRate(L, '2026-01-01', '2026-06-30', 'fee');
  assert.equal(m.length, 6);
  assert.equal(m[0].median, null);
  assert.equal(m[1].median, 1000000);
  assert.equal(m[4].count, 1);  // f는 시간 0이라 빠진다
  const x = A.rateExtremes(L, 'fee', 2);
  assert.deepEqual(x.top.map((r) => r.id), ['g', 'e']);
  assert.deepEqual(x.bottom.map((r) => r.id), ['c', 'a']);
});

// ================ 3단계: 대상 · 지역 · 주제 · 돈 흐름 · 세금 ================

test('groupStats · regionStats: 키워드 사전으로 묶고 수도권·지방·온라인 비율', () => {
  const list = [
    { id: '1', date: '2026-01-05', audience: '신임팀장', location: '여의도 본사', name: '리더십 Re:Frame', fee: 2000000, duration: 4 },
    { id: '2', date: '2026-01-06', audience: '전 임직원', location: '비대면_Zoom', name: 'AI 실무 활용', fee: 1000000, duration: 2 },
    { id: '3', date: '2026-01-07', audience: '', location: '부산 연수원', name: '바이브코딩 워크숍', fee: 3000000, duration: 6 },
    { id: '4', date: '2026-01-08', audience: '임원 20명', location: '', name: '', fee: 500000, duration: 1 },
  ];
  assert.deepEqual(A.audienceStats(list, 'fee').map((r) => [r.name, r.count]), [['적지 않음', 1], ['팀장·리더', 1], ['직원·실무자', 1], ['임원·대표', 1]]);
  const reg = A.regionStats(list, 'fee');
  assert.deepEqual(reg.rows.map((r) => r.name), ['경상·부산·울산', '서울', '온라인', '알 수 없음']);
  assert.equal(reg.known, 3);
  assert.equal(reg.areaShare['수도권'], 1 / 3);
  assert.equal(reg.areaShare['지방'], 1 / 3);
  assert.deepEqual(A.topicStats(list, 'fee').map((r) => r.name), ['바이브코딩·자동화', '리더십', 'AI 실무 활용', '기타 주제']);
  assert.equal(A.topicStats(list, 'fee')[0].rate, 500000);
});

test('aging: 강의일이 지난 미수만 경과일로 나누고, 강의 전은 따로', () => {
  const ag = A.aging(L, '2026-12-11', 'fee');
  assert.deepEqual(ag.buckets.map((b) => b.count), [0, 0, 0, 1]);
  assert.deepEqual(ag.buckets[3].lectureIds, ['e']);
  assert.equal(ag.upcoming.count, 1);
  assert.equal(ag.total, 2000000);
  const early = A.aging(L, '2026-06-30', 'fee');
  assert.deepEqual(early.buckets.map((b) => b.count), [0, 1, 0, 0]);
});

test('taxSummary · netFlow: 원천징수 유형별 세액, 월별 입금·미수·예정', () => {
  const t = A.taxSummary(L.filter((l) => l.date));
  assert.deepEqual(t.rows.map((r) => [r.key, r.count]), [['3.3', 4], ['8.8', 1], ['none', 2]]);
  assert.equal(t.rows[0].tax, Math.round(10000000 * 0.033));
  assert.equal(t.withheld, Math.round(10000000 * 0.033) + Math.round(3000000 * 0.088));
  const flow = A.netFlow(L, '2026-01-01', '2026-12-31', '2026-06-30');
  assert.equal(flow.length, 12);
  assert.equal(flow[1].paid, Math.round(4000000 * 0.967));
  assert.equal(flow[4].due, 2000000);
  assert.equal(flow[4].paid, 1000000);
  assert.equal(flow[11].upcoming, Math.round(3000000 * 0.967));
});

test('일부입금: 받은 금액은 입금으로, 나머지만 미수·경과로 센다', () => {
  const list = [
    { id: 'p', date: '2026-05-10', client: '가나전자', duration: 2, fee: 2000000, taxDeduction: 'none', paymentStatus: 'partial', receivedAmount: 500000 },
    { id: 'q', date: '2026-05-20', client: '가나전자', duration: 2, fee: 1000000, taxDeduction: 'none', paymentStatus: 'partial', receivedAmount: 1000000 },
    { id: 'r', date: '2026-05-25', client: '가나전자', duration: 2, paymentStatus: 'pending' },
  ];
  const flow = A.netFlow(list, '2026-05-01', '2026-05-31', '2026-06-30');
  assert.equal(flow[0].paid, 500000 + 1000000);
  assert.equal(flow[0].due, 1500000);
  const ag = A.aging(list, '2026-06-30', 'fee');
  assert.equal(ag.count, 1);                     // q는 다 받았고, r은 강의료 미입력
  assert.equal(ag.total, 1500000);
  assert.equal(A.aging(list, '2026-06-30', 'net').total, 1500000);
  const { items } = A.kpis(list, A.periodRange('2026', list, '2026-06-30'), 'fee', '2026-06-30');
  const out = items.find((x) => x.id === 'outstanding');
  assert.equal(out.value, 1500000);
  assert.deepEqual(out.lectureIds, ['p']);
});

test('periodRange: 시간 막대로 고른 달 구간은 바로 앞 같은 길이와 비교한다', () => {
  // TODAY(2026-06-30)가 끝 달 안에 있으면 지표는 오늘까지, 비교도 앞 구간의 같은 날까지
  const r = A.periodRange('2026-03~2026-08', L, TODAY);
  assert.equal(r.from, '2026-03-01');
  assert.equal(r.to, TODAY);
  assert.equal(r.spanTo, '2026-08-31');
  assert.equal(r.months, 6);
  assert.deepEqual(r.prev, { from: '2025-09-01', to: '2026-02-28' });
  assert.deepEqual(r.prevSpan, { from: '2025-09-01', to: '2026-02-28' });
  assert.equal(r.label, '2026년 3~8월 (오늘까지)');
  assert.equal(r.prevLabel, '2025년 9월 ~ 2026년 2월 같은 기간');

  // 다 지난 구간: 끝 달 마지막 날까지, 비교 구간도 달 끝까지
  const past = A.periodRange('2025-11~2026-02', L, TODAY);
  assert.equal(past.to, '2026-02-28');
  assert.deepEqual(past.prev, { from: '2025-07-01', to: '2025-10-31' });
  assert.deepEqual(past.prev2, { from: '2025-03-01', to: '2025-06-30' });
  assert.equal(past.label, '2025년 11월 ~ 2026년 2월');

  // 순서가 뒤집혀 와도 바로잡는다, 한 달짜리
  assert.equal(A.periodRange('2026-02~2025-11', L, TODAY).mode, '2025-11~2026-02');
  assert.equal(A.periodRange('2026-04~2026-04', L, TODAY).label, '2026년 4월');
  assert.equal(A.periodRange('2025-01~2025-12', L, TODAY).label, '2025년');
});

test('달 글자 도우미', () => {
  assert.equal(A.addMonthKey('2026-01', -1), '2025-12');
  assert.equal(A.addMonthKey('2025-12', 1), '2026-01');
  assert.equal(A.addMonthKey('2026-03', -27), '2023-12');
  assert.equal(A.monthEnd('2024-02'), '2024-02-29');
  assert.equal(A.monthCount('2025-11', '2026-02'), 4);
});
