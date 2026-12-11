/* 강의 통계의 다음 해 예상 — 시나리오 3개, 몬테카를로(P10/P50/P90), 백테스트, 목표 역산. DOM을 건드리지 않는다.
 * 자료가 2년 남짓이라 복잡한 모델은 쓰지 않고 범위로 말한다. 난수는 시드를 고정해 같은 자료면 같은 답이 나온다.
 * 브라우저: window.LectureForecast (먼저 lecture-stats.js · lecture-keywords.js · lecture-analytics.js) / Node: require(...)
 */
(function (root) {
  const A = (typeof module !== 'undefined' && module.exports) ? require('./lecture-analytics.js') : root.LectureAnalytics;

  // ================ 난수 ================
  // mulberry32: 시드 하나로 0~1 난수를 낸다
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 평균 lambda인 포아송 난수(한 달 강의 수 정도의 작은 값에 쓴다)
  function poisson(lambda, rand) {
    if (!(lambda > 0)) return 0;
    const L = Math.exp(-lambda);
    let k = 0, p = 1;
    do { k += 1; p *= rand(); } while (p > L);
    return k - 1;
  }

  function quantileOf(sorted, p) { return A.quantile(sorted, p); }

  const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

  // 예상할 해: 1~9월에는 올해, 10월부터는 다음 해
  function targetYear(today) {
    const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
    return String(m >= 10 ? y + 1 : y);
  }

  // 한 해의 월별 건수·금액
  function yearProfile(all, year, money) {
    const list = A.within(all, year + '-01-01', year + '-12-31');
    const count = MONTHS.map(() => 0), sum = MONTHS.map(() => 0);
    list.forEach((l) => {
      const i = Number(l.date.slice(5, 7)) - 1;
      count[i] += 1;
      sum[i] += A.moneyOf(l, money);
    });
    return { year, list, count, sum, totalCount: list.length, total: sum.reduce((s, v) => s + v, 0) };
  }

  // 달마다 한 해에서 차지하는 비중(계절성). 기준 연도들의 비중을 평균한다
  function seasonShares(profiles, field, totalField) {
    const used = profiles.filter((p) => p[totalField] > 0);
    if (!used.length) return MONTHS.map(() => 1 / 12);
    return MONTHS.map((_, i) => used.reduce((s, p) => s + p[field][i] / p[totalField], 0) / used.length);
  }

  // ================ 예상 ================
  // opts: { target, sims, seed, goal, growthCap }
  function forecast(all, today, money, opts) {
    const o = opts || {};
    const T = String(o.target || targetYear(today));
    const sims = o.sims || 10000;
    const cap = o.growthCap === undefined ? 1 : o.growthCap;
    const years = [...new Set(all.map((l) => (l.date || '').slice(0, 4)).filter((y) => /^\d{4}$/.test(y) && y < T))].sort();
    if (!years.length) return null;
    const profiles = years.map((y) => yearProfile(all, y, money));
    const last = profiles[profiles.length - 1];
    const prev = profiles.length > 1 ? profiles[profiles.length - 2] : null;
    if (!last.totalCount) return null;

    const shareMoney = seasonShares(profiles, 'sum', 'total');
    const shareCount = seasonShares(profiles, 'count', 'totalCount');

    // 시나리오: 마지막 해 그대로 / 성장률 절반 / 성장률 그대로. 성장률은 위아래로 제한한다
    let growth = null, capped = false;
    if (prev && prev.total > 0) {
      growth = (last.total - prev.total) / prev.total;
      if (growth > cap) { growth = cap; capped = true; }
      if (growth < -0.5) { growth = -0.5; capped = true; }
    }
    const raw = growth === null
      ? [{ key: 'keep', total: last.total }]
      : [
        { key: 'keep', total: last.total },
        { key: 'half', total: last.total * (1 + growth / 2) },
        { key: 'full', total: last.total * (1 + growth) },
      ];
    const labels = raw.length === 1 ? ['그대로'] : ['보수', '기준', '공격'];
    const scenarios = raw.slice().sort((a, b) => a.total - b.total).map((s, i) => ({
      key: s.key, label: labels[i], total: s.total,
      growth: s.key === 'keep' ? 0 : s.key === 'half' ? growth / 2 : growth,
      months: shareMoney.map((sh) => s.total * sh),
    }));

    // 이미 잡힌 강의(예상할 해에 날짜가 있는 강의)
    const bookedProfile = yearProfile(all, T, money);
    const booked = {
      total: bookedProfile.total, count: bookedProfile.totalCount, lectureIds: bookedProfile.list.map((l) => l.id),
      months: MONTHS.map((_, i) => ({ count: bookedProfile.count[i], money: bookedProfile.sum[i] })),
    };

    // 몬테카를로: 달마다 건수는 포아송(마지막 해 건수 × 그 달 비중), 건당 금액은 마지막 해 강의에서 복원추출.
    // 이미 잡힌 강의는 그 달의 바닥으로 두고 모자란 만큼만 더 뽑는다. 지난 달(올해를 예상할 때)은 실제 값으로 고정
    const pool = last.list.map((l) => A.moneyOf(l, money)).filter((v) => v > 0);
    const todayKey = today.slice(0, 7);
    const rand = rng(o.seed || 20270101);
    const lambda = shareCount.map((sh) => last.totalCount * sh);
    const cum = MONTHS.map(() => new Float64Array(sims));
    const totals = new Float64Array(sims), counts = new Float64Array(sims);
    for (let s = 0; s < sims; s++) {
      let run = 0, n = 0;
      for (let i = 0; i < 12; i++) {
        const key = T + '-' + MONTHS[i];
        const b = booked.months[i];
        let add = b.money, cnt = b.count;
        if (key >= todayKey && pool.length) {
          const draw = poisson(lambda[i], rand);
          for (let k = b.count; k < draw; k++) add += pool[Math.floor(rand() * pool.length)];
          cnt = Math.max(b.count, draw);
        }
        run += add; n += cnt;
        cum[i][s] = run;
      }
      totals[s] = run; counts[s] = n;
    }
    const q = (arr) => {
      const sorted = Array.from(arr).sort((a, b) => a - b);
      return { p10: quantileOf(sorted, 0.1), p50: quantileOf(sorted, 0.5), p90: quantileOf(sorted, 0.9) };
    };
    const months = MONTHS.map((mm, i) => Object.assign({ key: T + '-' + mm }, q(cum[i])));
    const goal = o.goal || 0;
    let hit = 0;
    if (goal) for (let s = 0; s < sims; s++) if (totals[s] >= goal) hit += 1;

    return {
      target: T, base: last.year, prevBase: prev ? prev.year : null, years,
      baseTotal: last.total, baseCount: last.totalCount, baseHours: last.list.reduce((s, l) => s + (Number(l.duration) || 0), 0),
      baseRate: A.rateParts(last.list, money).rate,
      growth, capped, scenarios, booked,
      mc: { sims, months, total: q(totals), count: q(counts), goal, goalProb: goal ? hit / sims : null },
      shareMoney, shareCount,
    };
  }

  // ================ 백테스트 ================
  // 예상할 해 바로 앞 해를, 그 해 이전 자료만으로 예상했다면 실제와 얼마나 달랐는지
  function backtest(all, target, money, opts) {
    const Y = String(Number(target) - 1);
    const before = all.filter((l) => A.isDate(l.date) && l.date < Y + '-01-01');
    if (!before.length) return null;
    const actual = yearProfile(all, Y, money);
    if (!actual.totalCount) return null;
    const f = forecast(before, (Number(Y) - 1) + '-12-31', money, Object.assign({}, opts, { target: Y, goal: 0 }));
    if (!f) return null;
    const p = f.mc.total;
    return {
      year: Y, from: f.years, actual: actual.total, actualCount: actual.totalCount, lectureIds: actual.list.map((l) => l.id),
      p10: p.p10, p50: p.p50, p90: p.p90,
      error: actual.total ? (p.p50 - actual.total) / actual.total : null,
      inside: actual.total >= p.p10 && actual.total <= p.p90,
      scenarios: f.scenarios.map((s) => ({ label: s.label, total: s.total, error: actual.total ? (s.total - actual.total) / actual.total : null })),
    };
  }

  // ================ 목표 역산 ================
  // 목표 금액을 채우려면: 마지막 해의 건당 평균으로 몇 건, 또는 마지막 해 교육시간으로 시간당 얼마
  function goalPlan(f, goal) {
    if (!f || !(goal > 0)) return null;
    const avg = f.baseCount ? f.baseTotal / f.baseCount : 0;
    const count = avg ? Math.ceil(goal / avg) : null;
    return {
      goal,
      avgFee: avg,
      neededCount: count,
      neededPerMonth: count ? count / 12 : null,
      basePerMonth: f.baseCount / 12,
      neededRate: f.baseHours ? goal / f.baseHours : null,
      baseRate: f.baseRate,
      prob: f.mc.goal === goal ? f.mc.goalProb : null,
      bookedShare: f.booked.total / goal,
    };
  }

  const api = { rng, poisson, targetYear, yearProfile, seasonShares, forecast, backtest, goalPlan };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LectureForecast = api;
})(typeof window !== 'undefined' ? window : this);
