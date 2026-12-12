/* 강의 통계 화면의 순수 계산 — 기간, 핵심 지표, 월별·요일·일별 묶음, 달력 칸, 금액 표기. DOM을 건드리지 않는다.
 * 숫자는 모두 여기서 계산하고, 화면은 받은 값과 근거 강의 id(lectureIds)를 그리기만 한다.
 * 브라우저: window.LectureAnalytics (먼저 js/lecture-stats.js를 불러야 한다) / Node 테스트: require(...)
 * 날짜는 모두 'YYYY-MM-DD' 글자로 다룬다. 같은 형식이라 글자 비교가 곧 날짜 비교다.
 */
(function (root) {
  const Stats = (typeof module !== 'undefined' && module.exports) ? require('./lecture-stats.js') : root.LectureStats;
  const Keywords = (typeof module !== 'undefined' && module.exports) ? require('./lecture-keywords.js') : root.LectureKeywords;

  // ================ 날짜 ================
  function toDate(s) { return new Date(s + 'T00:00:00Z'); }
  function fmtDate(d) { return d.toISOString().slice(0, 10); }
  function addDays(s, n) { const d = toDate(s); d.setUTCDate(d.getUTCDate() + n); return fmtDate(d); }
  function daysBetween(a, b) { return Math.round((toDate(b) - toDate(a)) / 86400000); }
  // 월요일 0 … 일요일 6
  function weekdayOf(s) { return (toDate(s).getUTCDay() + 6) % 7; }
  function shiftYear(s, n) { return String(Number(s.slice(0, 4)) + n) + s.slice(4); }
  function isDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }

  // 한국시간 오늘
  function todayKST(now) {
    return new Date((now === undefined ? Date.now() : now) + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }

  function monthKeys(from, to) {
    const keys = [];
    let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7));
    const endY = Number(to.slice(0, 4)), endM = Number(to.slice(5, 7));
    while (y < endY || (y === endY && m <= endM)) {
      keys.push(y + '-' + (m < 10 ? '0' : '') + m);
      m += 1;
      if (m > 12) { m = 1; y += 1; }
    }
    return keys;
  }

  // 고객사 이름 정리는 키워드 사전(lecture-keywords.js)에 있다
  const normalizeClient = Keywords.normalizeClient;

  // 달 글자 'YYYY-MM' 다루기
  function addMonthKey(key, n) {
    const t = Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1 + n;
    const y = Math.floor(t / 12), m = t - y * 12 + 1;
    return y + '-' + (m < 10 ? '0' : '') + m;
  }
  function monthEnd(key) {
    const d = new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0)).getUTCDate();
    return key + '-' + (d < 10 ? '0' : '') + d;
  }
  function monthCount(a, b) { return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)) + 1; }
  // "2026년", "2026년 3~8월", "2025년 11월 ~ 2026년 2월"
  function monthSpanLabel(a, b) {
    const ya = a.slice(0, 4), yb = b.slice(0, 4), ma = Number(a.slice(5, 7)), mb = Number(b.slice(5, 7));
    if (a === b) return ya + '년 ' + ma + '월';
    if (ya === yb) return ma === 1 && mb === 12 ? ya + '년' : ya + '년 ' + ma + '~' + mb + '월';
    return ya + '년 ' + ma + '월 ~ ' + yb + '년 ' + mb + '월';
  }
  const CUSTOM_MODE = /^(\d{4}-\d{2})~(\d{4}-\d{2})$/;

  // 시간 막대로 고른 달 구간 'YYYY-MM~YYYY-MM'. 끝 달 마지막 날까지 그리고, 오늘이 안에 있으면 지표는 오늘까지 센다.
  // 비교는 바로 앞의 같은 길이(달 수) 구간, 오늘까지면 그 구간의 같은 날까지
  function customRange(mode, today) {
    const m = CUSTOM_MODE.exec(mode);
    let a = m[1], b = m[2];
    if (a > b) { const t = a; a = b; b = t; }
    const n = monthCount(a, b);
    const from = a + '-01', spanTo = monthEnd(b);
    const to = today >= from && today < spanTo ? today : spanTo;
    const partial = to !== spanTo;
    const shiftTo = (k) => {
      const key = addMonthKey(b, k), end = monthEnd(key);
      if (!partial) return end;
      const cand = key + to.slice(7);
      return cand > end ? end : cand;
    };
    const pa = addMonthKey(a, -n), pb = addMonthKey(b, -n);
    return {
      mode: a + '~' + b, from, to, spanFrom: from, spanTo, months: n,
      prev: { from: pa + '-01', to: shiftTo(-n) },
      prev2: { from: addMonthKey(a, -2 * n) + '-01', to: shiftTo(-2 * n) },
      prevSpan: { from: pa + '-01', to: monthEnd(pb) },
      label: monthSpanLabel(a, b) + (partial ? ' (오늘까지)' : ''),
      prevLabel: monthSpanLabel(pa, pb) + (partial ? ' 같은 기간' : ''),
    };
  }

  // ================ 기간 ================
  // mode: 'YYYY'(그 해) | 'recent'(최근 12개월) | 'all'(전체) | 'YYYY-MM~YYYY-MM'(시간 막대로 고른 달 구간)
  // 돌려주는 값
  //   from~to         지표를 세는 구간. 올해는 오늘까지만 센다(작년 같은 기간과 맞추려고)
  //   spanFrom~spanTo 차트·달력이 그리는 구간. 올해도 12월 31일까지(예정 강의 포함)
  //   prev, prev2     비교 구간과 그 앞 구간(재의뢰율의 작년 값 계산용). 전체 보기는 null
  function periodRange(mode, lectures, today) {
    if (CUSTOM_MODE.test(mode || '')) return customRange(mode, today);
    if (mode === 'recent') {
      const from = addDays(today, -364);
      const prev = { from: addDays(from, -365), to: addDays(from, -1) };
      const prev2 = { from: addDays(prev.from, -365), to: addDays(prev.from, -1) };
      return { mode, from, to: today, spanFrom: from, spanTo: today, prev, prev2, label: '최근 12개월', prevLabel: '그 전 12개월' };
    }
    if (/^\d{4}$/.test(mode)) {
      const from = mode + '-01-01';
      const yearEnd = mode + '-12-31';
      const to = today.slice(0, 4) === mode ? today : yearEnd;
      const partial = to !== yearEnd;
      const prev = { from: shiftYear(from, -1), to: shiftYear(to, -1) };
      const prev2 = { from: shiftYear(from, -2), to: shiftYear(to, -2) };
      return {
        mode, from, to, spanFrom: from, spanTo: yearEnd, prev, prev2,
        label: mode + '년' + (partial ? ' (오늘까지)' : ''),
        prevLabel: (Number(mode) - 1) + '년' + (partial ? ' 같은 기간' : ''),
      };
    }
    const dates = lectures.map((l) => l.date).filter(isDate).sort();
    const from = dates[0] || today, to = dates[dates.length - 1] || today;
    return { mode: 'all', from, to, spanFrom: from, spanTo: to, prev: null, prev2: null, label: '전체', prevLabel: '' };
  }

  function within(lectures, from, to) {
    return lectures.filter((l) => isDate(l.date) && l.date >= from && l.date <= to);
  }

  // ================ 금액 ================
  function moneyOf(lecture, money) {
    return money === 'net' ? Stats.netPaymentOf(lecture) : (Number(lecture.fee) || 0);
  }

  // 받을 돈(미수). 실지급액 기준이면 그대로, 강의료 기준이면 받을 돈의 비율만큼 강의료를 센다(일부입금)
  function owedMoney(lecture, money) {
    const owed = Stats.owedOf(lecture);
    if (money === 'net') return owed;
    const net = Stats.netPaymentOf(lecture);
    return net ? Math.round((Number(lecture.fee) || 0) * owed / net) : 0;
  }

  // 시간당 단가: 강의료와 교육시간이 둘 다 있는 강의만 센다
  function rateParts(lectures, money) {
    let sum = 0, hours = 0, excluded = 0;
    lectures.forEach((l) => {
      const m = moneyOf(l, money), h = Number(l.duration) || 0;
      if (m > 0 && h > 0) { sum += m; hours += h; } else excluded += 1;
    });
    return { sum, hours, excluded, rate: hours ? sum / hours : 0 };
  }

  function median(values) {
    if (!values.length) return 0;
    const s = values.slice().sort((a, b) => a - b);
    const mid = s.length >> 1;
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function ids(lectures) { return lectures.map((l) => l.id); }

  // 한 구간의 기본 수치. before는 재의뢰율을 셀 바로 앞 구간
  function windowMetrics(all, win, before, money, today) {
    const list = within(all, win.from, win.to);
    const total = list.reduce((s, l) => s + moneyOf(l, money), 0);
    const hours = list.reduce((s, l) => s + (Number(l.duration) || 0), 0);
    const paid = list.map((l) => moneyOf(l, money)).filter((v) => v > 0);

    const byClient = {};
    list.forEach((l) => {
      const key = normalizeClient(l.client);
      if (!key) return;
      if (!byClient[key]) byClient[key] = { name: String(l.client).trim(), sum: 0, lectures: [] };
      byClient[key].sum += moneyOf(l, money);
      byClient[key].lectures.push(l);
    });
    const ranked = Object.keys(byClient).map((k) => Object.assign({ key: k }, byClient[k])).sort((a, b) => b.sum - a.sum);
    const top5 = ranked.slice(0, 5);
    const top5Sum = top5.reduce((s, c) => s + c.sum, 0);

    let repeat = null;
    if (before) {
      const beforeClients = new Set(within(all, before.from, before.to).map((l) => normalizeClient(l.client)).filter(Boolean));
      const back = ranked.filter((c) => beforeClients.has(c.key));
      repeat = {
        base: beforeClients.size,
        returned: back.length,
        rate: beforeClients.size ? back.length / beforeClients.size : null,
        lectureIds: back.reduce((acc, c) => acc.concat(ids(c.lectures)), []),
      };
    }

    const owing = list.filter((l) => Stats.isOutstanding(l) && l.date <= today);
    const owingAge = owing.length ? owing.reduce((s, l) => s + daysBetween(l.date, today), 0) / owing.length : 0;

    return {
      list,
      count: list.length,
      hours,
      total,
      rate: rateParts(list, money),
      avg: list.length ? total / list.length : 0,
      median: median(paid),
      clients: ranked.length,
      newClients: null,
      ranked,
      top5Share: total ? top5Sum / total : null,
      top5Ids: top5.reduce((acc, c) => acc.concat(ids(c.lectures)), []),
      repeat,
      outstanding: {
        sum: owing.reduce((s, l) => s + Stats.owedOf(l), 0),
        count: owing.length,
        avgAge: Math.round(owingAge),
        lectureIds: ids(owing),
      },
    };
  }

  // 처음 강의한 날이 구간 안에 있는 고객사 = 새 고객
  function newClientsIn(all, win) {
    const first = {};
    all.forEach((l) => {
      const key = normalizeClient(l.client);
      if (!key || !isDate(l.date)) return;
      if (!first[key] || l.date < first[key]) first[key] = l.date;
    });
    return Object.keys(first).filter((k) => first[k] >= win.from && first[k] <= win.to).length;
  }

  // ================ 월별 ================
  function monthBuckets(all, from, to, money, today) {
    const keys = monthKeys(from, to);
    const map = {};
    keys.forEach((k) => { map[k] = { key: k, count: 0, money: 0, hours: 0, scheduled: 0, lectureIds: [] }; });
    within(all, from, to).forEach((l) => {
      const b = map[l.date.slice(0, 7)];
      if (!b) return;
      b.count += 1;
      b.money += moneyOf(l, money);
      b.hours += Number(l.duration) || 0;
      if (today && l.date > today) b.scheduled += 1;
      b.lectureIds.push(l.id);
    });
    return keys.map((k) => map[k]);
  }

  // 지표 카드의 작은 추세선: 끝 달을 포함한 12개월 값
  function trend12(all, endDate, money, metric) {
    const y = Number(endDate.slice(0, 4)), m = Number(endDate.slice(5, 7));
    const startY = m === 12 ? y : y - 1, startM = m === 12 ? 1 : m + 1;
    const keys = monthKeys(startY + '-' + (startM < 10 ? '0' : '') + startM + '-01', endDate);
    return keys.map((k) => {
      const list = within(all, k + '-01', k + '-31');
      if (metric === 'count') return list.length;
      if (metric === 'rate') return rateParts(list, money).rate;
      if (metric === 'avg') return list.length ? list.reduce((s, l) => s + moneyOf(l, money), 0) / list.length : 0;
      if (metric === 'clients') return new Set(list.map((l) => normalizeClient(l.client)).filter(Boolean)).size;
      return list.reduce((s, l) => s + moneyOf(l, money), 0);
    });
  }

  // ================ 핵심 지표 8개 ================
  // 지표마다 { id, label, value, display, sub, delta, deltaKind, good, trend, lectureIds }
  //   deltaKind: 'pct'(증감률) | 'pp'(%포인트) | null
  //   good: 'up'(오르면 좋음) | 'down'(내리면 좋음) | null(좋고 나쁨 없음)
  function kpis(all, range, money, today) {
    const cur = windowMetrics(all, range, range.prev, money, today);
    const prev = range.prev ? windowMetrics(all, range.prev, range.prev2, money, today) : null;
    const pct = (a, b) => (b ? (a - b) / b : null);
    const pp = (a, b) => (a === null || b === null || b === undefined ? null : a - b);
    const end = range.to;

    const out = [
      {
        id: 'revenue', label: money === 'net' ? '실지급액' : '매출(강의료)',
        value: cur.total, display: formatMoney(cur.total),
        sub: '',
        delta: prev ? pct(cur.total, prev.total) : null, deltaKind: 'pct', good: 'up',
        trend: trend12(all, end, money, 'money'), lectureIds: ids(cur.list),
      },
      {
        id: 'count', label: '강의 건수',
        value: cur.count, display: cur.count.toLocaleString('ko-KR') + '건',
        sub: '교육시간 ' + formatHours(cur.hours),
        delta: prev ? pct(cur.count, prev.count) : null, deltaKind: 'pct', good: 'up',
        trend: trend12(all, end, money, 'count'), lectureIds: ids(cur.list),
      },
      {
        id: 'hourly', label: '시간당 단가',
        value: cur.rate.rate, display: cur.rate.hours ? formatMoney(cur.rate.rate) : '-',
        sub: cur.rate.excluded ? '시간·금액 없는 ' + cur.rate.excluded + '건 제외' : '강의료 ÷ 교육시간',
        delta: prev ? pct(cur.rate.rate, prev.rate.rate) : null, deltaKind: 'pct', good: 'up',
        trend: trend12(all, end, money, 'rate'), lectureIds: ids(cur.list),
      },
      {
        id: 'average', label: '건당 평균',
        value: cur.avg, display: cur.count ? formatMoney(cur.avg) : '-',
        sub: cur.median ? '중앙값 ' + formatMoney(cur.median) : '',
        delta: prev ? pct(cur.avg, prev.avg) : null, deltaKind: 'pct', good: 'up',
        trend: trend12(all, end, money, 'avg'), lectureIds: ids(cur.list),
      },
      {
        id: 'clients', label: '고객사 수',
        value: cur.clients, display: cur.clients.toLocaleString('ko-KR') + '곳',
        sub: '처음 강의한 곳 ' + newClientsIn(all, range) + '곳',
        delta: prev ? pct(cur.clients, prev.clients) : null, deltaKind: 'pct', good: 'up',
        trend: trend12(all, end, money, 'clients'), lectureIds: ids(cur.list),
      },
      {
        id: 'repeat', label: '재의뢰율',
        value: cur.repeat ? cur.repeat.rate : null,
        display: cur.repeat && cur.repeat.rate !== null ? formatPct(cur.repeat.rate) : '-',
        sub: cur.repeat && cur.repeat.base ? range.prevLabel + ' 고객 ' + cur.repeat.base + '곳 중 ' + cur.repeat.returned + '곳' : '비교할 앞 기간이 없습니다',
        delta: cur.repeat && prev && prev.repeat ? pp(cur.repeat.rate, prev.repeat.rate) : null, deltaKind: 'pp', good: 'up',
        trend: null, lectureIds: cur.repeat ? cur.repeat.lectureIds : [],
      },
      {
        id: 'top5', label: '상위 5개 고객 비중',
        value: cur.top5Share, display: cur.top5Share === null ? '-' : formatPct(cur.top5Share),
        sub: cur.ranked[0] ? '1위 ' + formatPct(cur.ranked[0].sum / (cur.total || 1)) : '',
        delta: prev ? pp(cur.top5Share, prev.top5Share) : null, deltaKind: 'pp', good: 'down',
        trend: null, lectureIds: cur.top5Ids,
      },
      {
        id: 'outstanding', label: '미수금',
        value: cur.outstanding.sum, display: formatMoney(cur.outstanding.sum),
        sub: cur.outstanding.count ? cur.outstanding.count + '건 · 강의 후 평균 ' + cur.outstanding.avgAge + '일' : '미수 없음',
        delta: null, deltaKind: null, good: null,
        trend: null, lectureIds: cur.outstanding.lectureIds,
      },
    ];
    return { items: out, cur, prev };
  }

  // ================ 요일 ================
  const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];
  function weekdayStats(list, money) {
    const days = WEEKDAYS.map((name, i) => ({ index: i, name, count: 0, money: 0, hours: 0, lectures: [] }));
    list.filter((l) => isDate(l.date)).forEach((l) => {
      const d = days[weekdayOf(l.date)];
      d.count += 1;
      d.money += moneyOf(l, money);
      d.hours += Number(l.duration) || 0;
      d.lectures.push(l);
    });
    return days.map((d) => ({
      index: d.index, name: d.name, count: d.count, money: d.money, hours: d.hours,
      rate: rateParts(d.lectures, money).rate, lectureIds: ids(d.lectures),
    }));
  }

  // ================ 일별 · 달력 ================
  function dailyMap(list, money) {
    const map = {};
    list.filter((l) => isDate(l.date)).forEach((l) => {
      if (!map[l.date]) map[l.date] = { date: l.date, count: 0, money: 0, hours: 0, lectureIds: [] };
      const d = map[l.date];
      d.count += 1;
      d.money += moneyOf(l, money);
      d.hours += Number(l.duration) || 0;
      d.lectureIds.push(l.id);
    });
    return map;
  }

  // 월요일에서 시작하는 주 단위 칸. 구간 밖 날짜는 null
  function calendarWeeks(from, to) {
    const weeks = [];
    let day = addDays(from, -weekdayOf(from));
    while (day <= to) {
      const week = [];
      for (let i = 0; i < 7; i++) {
        week.push(day >= from && day <= to ? day : null);
        day = addDays(day, 1);
      }
      weeks.push(week);
    }
    return weeks;
  }

  // 값을 0~4 다섯 단계로 나눈다(0은 강의 없음). 경계는 강의 있는 날 값의 사분위
  function levelScale(values) {
    const v = values.filter((x) => x > 0).sort((a, b) => a - b);
    if (!v.length) return () => 0;
    const q = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
    const cuts = [q(0.25), q(0.5), q(0.75)];
    return (x) => (x <= 0 ? 0 : x <= cuts[0] ? 1 : x <= cuts[1] ? 2 : x <= cuts[2] ? 3 : 4);
  }

  // 드래그로 고른 날짜 사이의 요약
  function rangeSummary(all, a, b, money) {
    const from = a < b ? a : b, to = a < b ? b : a;
    const list = within(all, from, to);
    const r = rateParts(list, money);
    return {
      from, to, days: daysBetween(from, to) + 1,
      count: list.length,
      money: list.reduce((s, l) => s + moneyOf(l, money), 0),
      hours: list.reduce((s, l) => s + (Number(l.duration) || 0), 0),
      rate: r.rate,
      lectureIds: ids(list),
    };
  }

  // ================ 고객 분석 (2단계) ================
  // 고객사별 묶음. list는 지금 보는 구간의 강의, all은 첫·마지막 강의일을 볼 전체 강의
  function clientStats(all, list, money) {
    const span = {};
    all.forEach((l) => {
      const key = normalizeClient(l.client);
      if (!key || !isDate(l.date)) return;
      const s = span[key] || (span[key] = { first: l.date, last: l.date, total: 0 });
      if (l.date < s.first) s.first = l.date;
      if (l.date > s.last) s.last = l.date;
      s.total += 1;
    });
    const map = {};
    list.forEach((l) => {
      const key = normalizeClient(l.client);
      if (!key) return;
      const c = map[key] || (map[key] = { key, name: '', nameDate: '', count: 0, money: 0, hours: 0, lectures: [] });
      // 이름은 가장 최근 강의에 적힌 표기를 쓴다
      if (!c.name || (l.date || '') > c.nameDate) { c.name = String(l.client).trim(); c.nameDate = l.date || ''; }
      c.count += 1;
      c.money += moneyOf(l, money);
      c.hours += Number(l.duration) || 0;
      c.lectures.push(l);
    });
    const total = Object.values(map).reduce((s, c) => s + c.money, 0);
    return Object.values(map).map((c) => ({
      key: c.key, name: c.name, count: c.count, money: c.money, hours: c.hours,
      share: total ? c.money / total : 0,
      rate: rateParts(c.lectures, money).rate,
      first: span[c.key] ? span[c.key].first : null,
      last: span[c.key] ? span[c.key].last : null,
      totalCount: span[c.key] ? span[c.key].total : c.count,
      lectureIds: ids(c.lectures),
    })).sort((a, b) => b.money - a.money || b.count - a.count || a.name.localeCompare(b.name, 'ko'));
  }

  // 순위별 누적 비중과 "상위 몇 곳이 80%"
  function pareto(ranked, threshold) {
    const t = threshold || 0.8;
    const total = ranked.reduce((s, c) => s + c.money, 0);
    let acc = 0, reach = null;
    const points = ranked.map((c, i) => {
      acc += c.money;
      const share = total ? acc / total : 0;
      if (reach === null && share >= t - 1e-9) reach = i + 1;
      return share;
    });
    return { points, reach, total: ranked.length, threshold: t };
  }

  // 연도별 고객 흐름: 신규(그해 처음), 다시 온 고객(앞선 해에도 강의), 끊긴 고객(작년엔 있었는데 올해 없음)
  function clientFlow(all) {
    const byYear = {};
    const first = {};
    all.forEach((l) => {
      const key = normalizeClient(l.client);
      if (!key || !isDate(l.date)) return;
      const y = l.date.slice(0, 4);
      (byYear[y] || (byYear[y] = new Set())).add(key);
      if (!first[key] || y < first[key]) first[key] = y;
    });
    const years = Object.keys(byYear).sort();
    return years.map((y, i) => {
      const set = byYear[y];
      const prev = i > 0 && String(Number(y) - 1) === years[i - 1] ? byYear[years[i - 1]] : null;
      let fresh = 0, back = 0;
      set.forEach((k) => { if (first[k] === y) fresh += 1; else back += 1; });
      const lost = prev ? [...prev].filter((k) => !set.has(k)).length : 0;
      return { year: y, total: set.size, fresh, back, lost };
    });
  }

  // 코호트: 첫 강의 연도로 고객을 묶고, 그 묶음이 해마다 낸 금액
  function cohorts(all, money) {
    const first = {};
    all.forEach((l) => {
      const key = normalizeClient(l.client);
      if (!key || !isDate(l.date)) return;
      const y = l.date.slice(0, 4);
      if (!first[key] || y < first[key]) first[key] = y;
    });
    const years = [...new Set(Object.values(first))].sort();
    const allYears = [...new Set(all.filter((l) => isDate(l.date)).map((l) => l.date.slice(0, 4)))].sort();
    return {
      years: allYears,
      rows: years.map((cy) => {
        const members = Object.keys(first).filter((k) => first[k] === cy);
        const cells = {};
        allYears.forEach((y) => { cells[y] = { money: 0, count: 0, clients: new Set(), lectureIds: [] }; });
        all.forEach((l) => {
          const key = normalizeClient(l.client);
          if (first[key] !== cy || !isDate(l.date)) return;
          const c = cells[l.date.slice(0, 4)];
          c.money += moneyOf(l, money);
          c.count += 1;
          c.clients.add(key);
          c.lectureIds.push(l.id);
        });
        Object.keys(cells).forEach((y) => { cells[y].clients = cells[y].clients.size; });
        return { cohort: cy, size: members.length, cells };
      }),
    };
  }

  // 다시 연락할 고객: minCount번 이상 강의했고, 마지막 강의 후 minDays일이 지났고, 잡힌 강의가 없는 곳
  function followUps(all, today, money, opts) {
    const o = Object.assign({ minCount: 2, minDays: 182 }, opts || {});
    return clientStats(all, all.filter((l) => isDate(l.date)), money)
      .filter((c) => c.count >= o.minCount && c.last && c.last <= today && daysBetween(c.last, today) >= o.minDays)
      .map((c) => Object.assign(c, { daysSince: daysBetween(c.last, today) }))
      .sort((a, b) => b.money - a.money);
  }

  // ================ 계약주체 (2단계) ================
  // 계약주체가 비었거나 고객사와 같으면 직접 계약
  function isDirect(lecture) {
    const c = normalizeClient(lecture.contractor);
    return !c || c === normalizeClient(lecture.client);
  }
  const DIRECT = '직접 계약';

  function contractorStats(list, money) {
    const map = {};
    list.forEach((l) => {
      const direct = isDirect(l);
      const key = direct ? '#direct' : normalizeClient(l.contractor);
      const c = map[key] || (map[key] = { key, name: direct ? DIRECT : String(l.contractor).trim(), direct, count: 0, money: 0, hours: 0, clients: new Set(), lectures: [] });
      c.count += 1;
      c.money += moneyOf(l, money);
      c.hours += Number(l.duration) || 0;
      c.clients.add(normalizeClient(l.client));
      c.lectures.push(l);
    });
    const total = Object.values(map).reduce((s, c) => s + c.money, 0);
    const rows = Object.values(map).map((c) => ({
      key: c.key, name: c.name, direct: c.direct, count: c.count, money: c.money, hours: c.hours,
      clients: c.clients.size, share: total ? c.money / total : 0,
      rate: rateParts(c.lectures, money).rate, lectureIds: ids(c.lectures),
    })).sort((a, b) => b.money - a.money);
    const direct = rows.filter((r) => r.direct);
    const agency = rows.filter((r) => !r.direct);
    const sumOf = (rs) => rs.reduce((s, r) => s + r.money, 0);
    const topAgency = agency[0] || null;
    return {
      rows,
      total,
      directShare: total ? sumOf(direct) / total : 0,
      agencyShare: total ? sumOf(agency) / total : 0,
      directRate: rateParts(list.filter(isDirect), money).rate,
      agencyRate: rateParts(list.filter((l) => !isDirect(l)), money).rate,
      // 중개처 한 곳이 전체 매출의 절반을 넘으면 경고
      dependency: topAgency && topAgency.share > 0.5 ? topAgency : null,
    };
  }

  // 흐름도: 계약주체 → 고객사. 작은 곳은 "기타"로 묶는다
  function contractorFlows(list, money, opts) {
    const o = Object.assign({ topContractors: 6, topClients: 8 }, opts || {});
    const cs = contractorStats(list, money).rows;
    const keepC = new Set(cs.slice(0, o.topContractors).map((r) => r.key));
    const clients = clientStats(list, list, money);
    const keepK = new Set(clients.slice(0, o.topClients).map((c) => c.key));
    const left = {}, right = {}, links = {};
    list.forEach((l) => {
      const v = moneyOf(l, money);
      if (v <= 0) return;
      const ck = isDirect(l) ? '#direct' : normalizeClient(l.contractor);
      const lk = keepC.has(ck) ? ck : '#other';
      const lname = lk === '#other' ? '기타 계약주체' : (cs.find((r) => r.key === ck) || {}).name;
      const kk = normalizeClient(l.client);
      const rk = keepK.has(kk) ? kk : '#other';
      const rname = rk === '#other' ? '기타 고객사' : (clients.find((c) => c.key === kk) || {}).name;
      (left[lk] || (left[lk] = { key: lk, name: lname, value: 0, lectureIds: [] })).value += v;
      left[lk].lectureIds.push(l.id);
      (right[rk] || (right[rk] = { key: rk, name: rname, value: 0, lectureIds: [] })).value += v;
      right[rk].lectureIds.push(l.id);
      const id = lk + '>' + rk;
      (links[id] || (links[id] = { source: lk, target: rk, value: 0, lectureIds: [] })).value += v;
      links[id].lectureIds.push(l.id);
    });
    const order = (o2) => Object.values(o2).sort((a, b) => (a.key === '#other') - (b.key === '#other') || b.value - a.value);
    const isOther = (l) => (l.source === '#other') + (l.target === '#other');
    return { left: order(left), right: order(right), links: Object.values(links).sort((a, b) => b.value - a.value || isOther(a) - isOther(b)) };
  }

  // ================ 단가 분석 (2단계) ================
  // 강의별 시간당 단가. 시간·금액이 둘 다 있는 강의만
  function rateList(list, money) {
    return list
      .filter((l) => moneyOf(l, money) > 0 && Number(l.duration) > 0)
      .map((l) => ({ id: l.id, date: l.date, hours: Number(l.duration), money: moneyOf(l, money), rate: moneyOf(l, money) / Number(l.duration) }));
  }

  function quantile(sorted, p) {
    if (!sorted.length) return 0;
    const i = (sorted.length - 1) * p;
    const lo = Math.floor(i), hi = Math.ceil(i);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
  }

  // 상자그림: 사분위와 수염(1.5×IQR 안의 가장 먼 값), 그 밖은 튀는 값
  function boxStats(values) {
    const s = values.slice().sort((a, b) => a - b);
    if (!s.length) return null;
    const q1 = quantile(s, 0.25), q3 = quantile(s, 0.75), iqr = q3 - q1;
    const lo = q1 - 1.5 * iqr, hi = q3 + 1.5 * iqr;
    const inside = s.filter((v) => v >= lo && v <= hi);
    return {
      n: s.length, min: s[0], max: s[s.length - 1], q1, median: quantile(s, 0.5), q3,
      whiskerLo: inside[0], whiskerHi: inside[inside.length - 1],
      outliers: s.filter((v) => v < lo || v > hi),
    };
  }

  // 일정 폭으로 나눈 칸별 개수. 마지막 칸은 max를 덮는다
  function histogram(values, binSize) {
    if (!values.length) return [];
    const max = Math.max(...values);
    const n = Math.max(1, Math.floor(max / binSize) + 1);
    const bins = Array.from({ length: n }, (_, i) => ({ from: i * binSize, to: (i + 1) * binSize, count: 0 }));
    values.forEach((v) => { bins[Math.min(n - 1, Math.floor(v / binSize))].count += 1; });
    return bins;
  }

  const LENGTH_BUCKETS = [
    { key: 'short', label: '2시간 이하', test: (h) => h <= 2 },
    { key: 'half', label: '3~4시간', test: (h) => h > 2 && h <= 4 },
    { key: 'long', label: '5~6시간', test: (h) => h > 4 && h <= 6 },
    { key: 'day', label: '7시간 이상', test: (h) => h > 6 },
  ];
  function lengthBuckets(list, money) {
    const rates = rateList(list, money);
    return LENGTH_BUCKETS.map((b) => {
      const inB = rates.filter((r) => b.test(r.hours));
      const sum = inB.reduce((s, r) => s + r.money, 0), hours = inB.reduce((s, r) => s + r.hours, 0);
      return {
        key: b.key, label: b.label, count: inB.length, money: sum, hours,
        rate: hours ? sum / hours : 0,
        median: median(inB.map((r) => r.rate)),
        lectureIds: inB.map((r) => r.id),
      };
    });
  }

  // 달마다 강의별 단가의 중앙값. 강의가 없는 달은 null
  function monthlyMedianRate(all, from, to, money) {
    const rates = rateList(within(all, from, to), money);
    return monthKeys(from, to).map((k) => {
      const inM = rates.filter((r) => r.date.slice(0, 7) === k);
      return { key: k, count: inM.length, median: inM.length ? median(inM.map((r) => r.rate)) : null, lectureIds: inM.map((r) => r.id) };
    });
  }

  // 단가 높은 순·낮은 순 n건
  function rateExtremes(list, money, n) {
    const r = rateList(list, money).sort((a, b) => b.rate - a.rate || (b.date || '').localeCompare(a.date || ''));
    const k = n || 5;
    return { top: r.slice(0, k), bottom: r.slice(-k).reverse() };
  }

  // ================ 대상 · 지역 · 주제 묶음 ================
  // keyOf(l)로 묶어 금액 순으로. 시간당 단가는 시간·금액이 다 있는 강의만
  function groupStats(list, keyOf, money) {
    const map = new Map();
    let total = 0;
    list.forEach((l) => {
      const k = keyOf(l);
      if (!map.has(k)) map.set(k, { name: k, count: 0, money: 0, hours: 0, lectures: [] });
      const g = map.get(k);
      const m = moneyOf(l, money);
      g.count += 1;
      g.money += m;
      g.hours += Number(l.duration) || 0;
      g.lectures.push(l);
      total += m;
    });
    return [...map.values()].map((g) => ({
      name: g.name, count: g.count, money: g.money, hours: g.hours,
      share: total ? g.money / total : 0, rate: rateParts(g.lectures, money).rate, lectureIds: ids(g.lectures),
    })).sort((a, b) => b.money - a.money || b.count - a.count);
  }

  function audienceStats(list, money) { return groupStats(list, Keywords.audienceOf, money); }
  function topicStats(list, money) { return groupStats(list, Keywords.topicOf, money); }
  function regionStats(list, money) {
    const rows = groupStats(list, Keywords.regionOf, money);
    const areas = {};
    let known = 0;
    rows.forEach((r) => {
      const a = Keywords.areaOf(r.name);
      if (!a) return;
      known += r.count;
      areas[a] = (areas[a] || 0) + r.count;
    });
    const areaShare = {};
    Object.keys(areas).forEach((a) => { areaShare[a] = known ? areas[a] / known : 0; });
    return { rows, areaShare, known };
  }
  function topWords(list, money, n) {
    return Keywords.topWords(list, (l) => moneyOf(l, money), n || 18, 2);
  }

  // ================ 돈 흐름 · 세금 ================
  // 미수 경과: 강의일이 지난 미수만 센다. 강의 전(오늘 뒤)인 미입금은 따로 둔다
  const AGING = [
    { key: 'd30', label: '30일 이내', min: 0, max: 30 },
    { key: 'd60', label: '31~60일', min: 31, max: 60 },
    { key: 'd90', label: '61~90일', min: 61, max: 90 },
    { key: 'over', label: '90일 넘음', min: 91, max: Infinity },
  ];
  function aging(all, today, money) {
    const buckets = AGING.map((b) => ({ key: b.key, label: b.label, count: 0, money: 0, lectureIds: [] }));
    const upcoming = { count: 0, money: 0, lectureIds: [] };
    all.forEach((l) => {
      if (!Stats.isOutstanding(l) || !isDate(l.date)) return;
      const m = owedMoney(l, money);
      if (l.date > today) { upcoming.count += 1; upcoming.money += m; upcoming.lectureIds.push(l.id); return; }
      const age = daysBetween(l.date, today);
      const i = AGING.findIndex((b) => age >= b.min && age <= b.max);
      const b = buckets[i];
      b.count += 1; b.money += m; b.lectureIds.push(l.id);
    });
    return { buckets, upcoming, total: buckets.reduce((s, b) => s + b.money, 0), count: buckets.reduce((s, b) => s + b.count, 0) };
  }

  // 원천징수 유형별 강의료·세액·실지급액. 세액은 강의료 − 실지급액(부가세는 더 받은 금액)
  const TAX_TYPES = [
    { key: '3.3', label: '사업소득 3.3%' },
    { key: '8.8', label: '기타소득 8.8%' },
    { key: 'vat', label: '부가세 별도(세금계산서)' },
    { key: 'none', label: '원천징수 없음' },
  ];
  function taxSummary(list) {
    const rows = TAX_TYPES.map((t) => ({ key: t.key, label: t.label, count: 0, fee: 0, net: 0, tax: 0, lectureIds: [] }));
    list.forEach((l) => {
      const fee = Number(l.fee) || 0;
      if (!fee) return;
      const key = ['3.3', '8.8', 'vat'].indexOf(l.taxDeduction) >= 0 ? l.taxDeduction : 'none';
      const r = rows.find((x) => x.key === key);
      const net = Stats.netPaymentOf(l);
      r.count += 1; r.fee += fee; r.net += net; r.tax += Math.abs(fee - net); r.lectureIds.push(l.id);
    });
    const used = rows.filter((r) => r.count);
    const withheld = rows.filter((r) => r.key === '3.3' || r.key === '8.8').reduce((s, r) => s + r.tax, 0);
    return { rows: used, withheld, fee: used.reduce((s, r) => s + r.fee, 0), net: used.reduce((s, r) => s + r.net, 0) };
  }

  // 월별 실지급액: 입금 완료(일부입금의 받은 금액 포함) / 미수(강의 지남) / 예정(강의 전)
  function netFlow(all, from, to, today) {
    const keys = monthKeys(from, to);
    const rows = keys.map((key) => ({ key, paid: 0, due: 0, upcoming: 0, lectureIds: [] }));
    const at = new Map(rows.map((r) => [r.key, r]));
    within(all, from, to).forEach((l) => {
      const r = at.get(l.date.slice(0, 7));
      if (!r) return;
      const owed = Stats.owedOf(l);
      r.paid += Stats.netPaymentOf(l) - owed;
      if (l.date > today) r.upcoming += owed;
      else r.due += owed;
      r.lectureIds.push(l.id);
    });
    return rows;
  }

  // ================ 표기 ================
  // 1,234,567,890 → "12.35억 원", 83,350,000 → "8,335만 원", 5,000 → "5,000원"
  function formatMoney(n) {
    const v = Math.round(Number(n) || 0);
    if (Math.abs(v) >= 1e8) return (Math.round(v / 1e6) / 100).toLocaleString('ko-KR') + '억 원';
    if (Math.abs(v) >= 1e5) return Math.round(v / 1e4).toLocaleString('ko-KR') + '만 원';
    if (Math.abs(v) >= 1e4) return (Math.round(v / 1e3) / 10).toLocaleString('ko-KR') + '만 원';
    return v.toLocaleString('ko-KR') + '원';
  }

  // 축 눈금용 짧은 표기: 0, 500만, 1억, 1.5억
  function formatMoneyShort(n) {
    const v = Number(n) || 0;
    if (v === 0) return '0';
    if (Math.abs(v) >= 1e8) return (Math.round(v / 1e7) / 10) + '억';
    return Math.round(v / 1e4).toLocaleString('ko-KR') + '만';
  }

  function formatHours(h) {
    const v = Math.round((Number(h) || 0) * 10) / 10;
    return v.toLocaleString('ko-KR') + '시간';
  }

  function formatPct(r) {
    return Math.round((Number(r) || 0) * 100) + '%';
  }

  // 증감: pct는 "+25%", pp는 "+5%p". 값이 없으면 빈 글자
  function formatDelta(delta, kind) {
    if (delta === null || delta === undefined || !isFinite(delta)) return '';
    const n = Math.round(delta * 100);
    const sign = n > 0 ? '+' : n < 0 ? '−' : '±';
    return sign + Math.abs(n) + (kind === 'pp' ? '%p' : '%');
  }

  // 눈금: 0부터 max를 덮는 깔끔한 값 4~5개
  function niceTicks(max, count) {
    const target = count || 4;
    if (!(max > 0)) return [0, 1];
    const raw = max / target;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw);
    const ticks = [];
    for (let t = 0; t < max + step * 0.999; t += step) ticks.push(Math.round(t * 1e6) / 1e6);
    return ticks;
  }

  const api = {
    todayKST, addDays, daysBetween, weekdayOf, monthKeys, normalizeClient, periodRange, within, moneyOf,
    rateParts, median, kpis, monthBuckets, trend12, weekdayStats, WEEKDAYS, dailyMap, calendarWeeks, levelScale,
    rangeSummary, newClientsIn, formatMoney, formatMoneyShort, formatHours, formatPct, formatDelta, niceTicks,
    clientStats, pareto, clientFlow, cohorts, followUps, isDirect, contractorStats, contractorFlows,
    rateList, quantile, boxStats, histogram, lengthBuckets, monthlyMedianRate, rateExtremes,
    groupStats, audienceStats, topicStats, regionStats, topWords, AGING, aging, TAX_TYPES, taxSummary, netFlow,
    isDate, shiftYear, addMonthKey, monthEnd, monthCount, monthSpanLabel, CUSTOM_MODE,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LectureAnalytics = api;
})(typeof window !== 'undefined' ? window : this);
