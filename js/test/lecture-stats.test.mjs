import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { netPaymentOf, receivedOf, owedOf, isOutstanding, hasFee, isUpcoming, daysSince, koreaToday, summarize, monthlyTotals, suggestions } = createRequire(import.meta.url)('../lecture-stats.js');

const L = [
  { id: 'a', date: '2026-10-05', name: 'AI 리더십 워크숍', client: '가나전자', location: '서울', duration: 4, fee: 2000000, taxDeduction: '3.3', paymentStatus: 'paid' },
  { id: 'b', date: '2026-10-20', name: '바이브코딩 실습', client: '다라중공업', location: '울산', duration: 8, fee: 3000000, taxDeduction: 'vat', netPayment: 3300000, paymentStatus: 'pending' },
  { id: 'c', date: '2026-11-03', name: 'AI 리터러시', client: '가나전자', location: '서울', duration: 2, fee: 1000000, taxDeduction: 'none', paymentStatus: 'partial' },
  { id: 'd', date: '2025-12-10', name: '임원 특강', client: ' 마바식품 ', duration: 1.5, fee: 1500000, taxDeduction: '8.8', paymentStatus: 'paid' },
  { id: 'e', name: '날짜 없는 강의', client: '가나전자', fee: 0 },
];

test('netPaymentOf: 저장된 값이 우선, 없으면 세금공제로 계산', () => {
  assert.equal(netPaymentOf(L[0]), 1934000);
  assert.equal(netPaymentOf(L[1]), 3300000);
  assert.equal(netPaymentOf(L[3]), 1368000);
  assert.equal(netPaymentOf({ fee: 1000000, taxDeduction: 'vat' }), 1100000);
  assert.equal(netPaymentOf({}), 0);
});

test('isOutstanding: 받을 돈이 남은 대기·일부입금만 미수', () => {
  assert.equal(isOutstanding({ fee: 1000000, paymentStatus: 'pending' }), true);
  assert.equal(isOutstanding({ fee: 1000000, paymentStatus: 'partial' }), true);
  assert.equal(isOutstanding({ fee: 1000000, paymentStatus: 'partial', receivedAmount: 1000000 }), false);  // 다 받음
  assert.equal(isOutstanding({ fee: 1000000, paymentStatus: 'paid' }), false);
  assert.equal(isOutstanding({ paymentStatus: 'pending' }), false);   // 강의료 미입력은 미수가 아님
  assert.equal(isOutstanding({}), false);
});

test('receivedOf·owedOf: 일부입금은 받은 금액을 뺀 나머지가 미수', () => {
  const part = { fee: 1000000, taxDeduction: '3.3', paymentStatus: 'partial', receivedAmount: 400000 };
  assert.equal(receivedOf(part), 400000);
  assert.equal(owedOf(part), 967000 - 400000);
  assert.equal(owedOf({ ...part, receivedAmount: undefined }), 967000);       // 받은 금액을 안 적으면 전액 미수
  assert.equal(receivedOf({ ...part, receivedAmount: 5000000 }), 967000);     // 실지급액을 넘지 않음
  assert.equal(receivedOf({ ...part, receivedAmount: -3 }), 0);
  assert.equal(receivedOf({ fee: 1000000, paymentStatus: 'paid' }), 1000000);
  assert.equal(owedOf({ fee: 1000000, paymentStatus: 'paid', receivedAmount: 10 }), 0);
  assert.equal(receivedOf({ fee: 1000000, paymentStatus: 'pending', receivedAmount: 10 }), 0);  // 대기면 무시
});

test('hasFee·isUpcoming·daysSince·koreaToday', () => {
  assert.equal(hasFee({ fee: 1 }), true);
  assert.equal(hasFee({ netPayment: 5 }), true);
  assert.equal(hasFee({ fee: 0 }), false);
  assert.equal(isUpcoming({ date: '2026-12-20' }, '2026-12-12'), true);
  assert.equal(isUpcoming({ date: '2026-12-12' }, '2026-12-12'), false);
  assert.equal(isUpcoming({ date: '2026-12-20' }), false);
  assert.equal(daysSince('2026-10-13', '2026-12-12'), 60);
  assert.equal(daysSince('2026-03-01', '2026-02-28'), -1);
  assert.equal(koreaToday(Date.parse('2026-12-11T15:30:00Z')), '2026-12-12');   // 한국은 이미 다음 날
});

test('summarize: 건수·합계·미수금', () => {
  assert.deepEqual(summarize(L), {
    count: 5, sumFee: 7500000, sumNet: 7602000, sumHours: 15.5, outstandingCount: 2, outstandingNet: 4300000,
    overdueCount: 0, overdueNet: 0, upcomingCount: 0, upcomingNet: 0, missingFeeCount: 1,
  });
  assert.deepEqual(summarize([]), { count: 0, sumFee: 0, sumNet: 0, sumHours: 0, outstandingCount: 0, outstandingNet: 0,
    overdueCount: 0, overdueNet: 0, upcomingCount: 0, upcomingNet: 0, missingFeeCount: 0 });
});

test('summarize(today): 강의 전은 예정, 60일 넘은 미수는 따로', () => {
  const list = [
    ...L,
    { id: 'f', date: '2026-12-20', fee: 500000, paymentStatus: 'pending' },                           // 예정
    { id: 'g', date: '2026-08-01', fee: 800000, paymentStatus: 'partial', receivedAmount: 300000 },   // 일부, 오래됨
    { id: 'h', date: '2026-07-01', paymentStatus: 'pending' },                                         // 강의료 미입력
  ];
  const s = summarize(list, '2026-11-10');
  assert.equal(s.outstandingCount, 3);                 // b(10/20), c(11/03), g(08/01)
  assert.equal(s.outstandingNet, 3300000 + 1000000 + 500000);
  assert.equal(s.overdueCount, 1);                     // g: 101일
  assert.equal(s.overdueNet, 500000);
  assert.equal(s.upcomingCount, 1);
  assert.equal(s.upcomingNet, 500000);
  assert.equal(s.missingFeeCount, 2);                  // e, h
});

test('monthlyTotals: 항상 12개, 해당 연도만 센다', () => {
  const months = monthlyTotals(L, '2026');
  assert.equal(months.length, 12);
  assert.deepEqual(months.map((m) => m.month), ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']);
  assert.deepEqual(months[9], { month: '10', count: 2, sumFee: 5000000, sumNet: 5234000 });
  assert.deepEqual(months[10], { month: '11', count: 1, sumFee: 1000000, sumNet: 1000000 });
  assert.deepEqual(months[0], { month: '01', count: 0, sumFee: 0, sumNet: 0 });
  assert.equal(monthlyTotals(L, '2025')[11].count, 1);
  assert.equal(monthlyTotals(L, '2024').every((m) => m.count === 0), true);
});

test('suggestions: 많이 쓴 순, 같으면 가나다순, 빈 값 제외, 앞뒤 공백 제거', () => {
  assert.deepEqual(suggestions(L, 'client'), ['가나전자', '다라중공업', '마바식품']);
  assert.deepEqual(suggestions(L, 'location'), ['서울', '울산']);
  assert.deepEqual(suggestions(L, 'client', 1), ['가나전자']);
  assert.deepEqual(suggestions(L, 'contractor'), []);
});

// ───────── 금액 입력: 자릿점과 한글 표기 ─────────
const { parseAmount, formatAmount, koreanAmount } = createRequire(import.meta.url)('../lecture-stats.js');

test('parseAmount: 숫자만 남겨 정수로 읽는다', () => {
  assert.equal(parseAmount('1,654,602'), 1654602);
  assert.equal(parseAmount('1654602'), 1654602);
  assert.equal(parseAmount(' 2,000,000원 '), 2000000);
  assert.equal(parseAmount('007'), 7);
  assert.equal(parseAmount(''), 0);
  assert.equal(parseAmount('abc'), 0);
  assert.equal(parseAmount(undefined), 0);
  assert.equal(parseAmount(1500000), 1500000);
});

test('formatAmount: 세 자리마다 쉼표, 0과 빈 값은 빈 글자', () => {
  assert.equal(formatAmount(1654602), '1,654,602');
  assert.equal(formatAmount(1000), '1,000');
  assert.equal(formatAmount(999), '999');
  assert.equal(formatAmount(1234567890), '1,234,567,890');
  assert.equal(formatAmount(0), '');
  assert.equal(formatAmount(undefined), '');
  assert.equal(formatAmount(''), '');
});

test('koreanAmount: 금액을 한글로 읽는다', () => {
  assert.equal(koreanAmount(1654602), '백육십오만 사천육백이 원');
  assert.equal(koreanAmount(1600000), '백육십만 원');
  assert.equal(koreanAmount(2000000), '이백만 원');
  assert.equal(koreanAmount(15000000), '천오백만 원');
  assert.equal(koreanAmount(10000), '만 원');
  assert.equal(koreanAmount(110000), '십일만 원');
  assert.equal(koreanAmount(100000000), '일억 원');
  assert.equal(koreanAmount(123456789), '일억 이천삼백사십오만 육천칠백팔십구 원');
  assert.equal(koreanAmount(100000001), '일억 일 원');
  assert.equal(koreanAmount(1000), '천 원');
  assert.equal(koreanAmount(11), '십일 원');
  assert.equal(koreanAmount(5), '오 원');
  assert.equal(koreanAmount(0), '');
  assert.equal(koreanAmount(undefined), '');
});
