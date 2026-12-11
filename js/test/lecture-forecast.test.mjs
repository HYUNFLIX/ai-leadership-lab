import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const F = createRequire(import.meta.url)('../lecture-forecast.js');

// 2024년 매달 1건(100만), 2025년 매달 2건(100만) → 성장률 +100%
const lec = [];
['2024', '2025'].forEach((y, yi) => {
  for (let m = 1; m <= 12; m++) {
    for (let k = 0; k <= yi; k++) lec.push({ id: y + m + '-' + k, date: y + '-' + String(m).padStart(2, '0') + '-1' + k, fee: 1000000, duration: 2 });
  }
});
lec.push({ id: 'booked', date: '2026-03-05', fee: 5000000, duration: 4 });

test('난수와 포아송: 같은 시드면 같은 값, 평균은 lambda 근처', () => {
  const a = F.rng(7), b = F.rng(7);
  assert.equal(a(), b());
  const r = F.rng(1);
  let s = 0;
  for (let i = 0; i < 20000; i++) s += F.poisson(3, r);
  assert.ok(Math.abs(s / 20000 - 3) < 0.05);
  assert.equal(F.poisson(0, r), 0);
});

test('targetYear: 9월까지는 올해, 10월부터 다음 해', () => {
  assert.equal(F.targetYear('2026-09-30'), '2026');
  assert.equal(F.targetYear('2026-10-01'), '2027');
});

test('forecast: 시나리오 3개, 잡힌 강의, 몬테카를로 범위', () => {
  const f = F.forecast(lec, '2025-12-11', 'fee', { sims: 4000, goal: 30000000 });
  assert.equal(f.target, '2026');
  assert.equal(f.base, '2025');
  assert.equal(f.growth, 1);
  assert.deepEqual(f.scenarios.map((s) => [s.label, s.total]), [['보수', 24000000], ['기준', 36000000], ['공격', 48000000]]);
  assert.equal(Math.round(f.scenarios[0].months.reduce((a, b) => a + b, 0)), 24000000);
  assert.equal(f.booked.count, 1);
  assert.equal(f.booked.total, 5000000);
  // 한 달 평균 2건 × 100만 + 3월에 잡힌 500만(바닥) → 가운데값은 2,400만 근처
  assert.ok(f.mc.total.p50 > 24000000 && f.mc.total.p50 < 30000000, String(f.mc.total.p50));
  assert.ok(f.mc.total.p10 <= f.mc.total.p50 && f.mc.total.p50 <= f.mc.total.p90);
  assert.ok(f.mc.months[2].p10 >= 5000000);
  assert.ok(f.mc.goalProb > 0 && f.mc.goalProb < 0.5);
  // 같은 시드면 같은 답
  assert.deepEqual(F.forecast(lec, '2025-12-11', 'fee', { sims: 500 }).mc.total, F.forecast(lec, '2025-12-11', 'fee', { sims: 500 }).mc.total);
});

test('forecast: 성장률은 +100%로 막고, 기준 연도가 하나면 그대로 시나리오만', () => {
  const big = lec.concat([{ id: 'x', date: '2025-06-01', fee: 100000000, duration: 1 }]);
  const f = F.forecast(big, '2025-12-11', 'fee', { sims: 200 });
  assert.equal(f.growth, 1);
  assert.equal(f.capped, true);
  const one = F.forecast(lec.filter((l) => l.date < '2025'), '2024-12-01', 'fee', { sims: 200 });
  assert.deepEqual(one.scenarios.map((s) => s.label), ['그대로']);
  assert.equal(F.forecast([], '2025-12-11', 'fee'), null);
});

test('backtest · goalPlan', () => {
  const b = F.backtest(lec, '2026', 'fee', { sims: 2000 });
  assert.equal(b.year, '2025');
  assert.deepEqual(b.from, ['2024']);
  assert.equal(b.actual, 24000000);
  assert.ok(b.p50 < b.actual);
  assert.equal(b.inside, false);
  assert.ok(b.error < 0);
  assert.equal(F.backtest(lec, '2025', 'fee'), null);

  const f = F.forecast(lec, '2025-12-11', 'fee', { sims: 500, goal: 36000000 });
  const g = F.goalPlan(f, 36000000);
  assert.equal(g.neededCount, 36);
  assert.equal(g.neededPerMonth, 3);
  assert.equal(g.basePerMonth, 2);
  assert.equal(g.neededRate, 36000000 / 48);
  assert.equal(g.baseRate, 500000);
  assert.equal(F.goalPlan(f, 0), null);
});
