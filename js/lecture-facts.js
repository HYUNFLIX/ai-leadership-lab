/* 강의 통계의 "팩트"와 자동 문장. DOM을 건드리지 않는다.
 * 숫자는 팩트({ id, value, display, lectureIds })로만 만들고, 문장 틀에는 {fact:id} 자리만 둔다.
 * 틀에 숫자를 직접 쓰면 테스트(js/test/lecture-facts.test.mjs)가 실패한다.
 * 브라우저: window.LectureFacts / Node: require(...)
 */
(function (root) {
  const A = (typeof module !== 'undefined' && module.exports) ? require('./lecture-analytics.js') : root.LectureAnalytics;

  // ================ 팩트 만들기 ================
  // extras.forecast: lecture-forecast.js의 forecast() 결과(없으면 예상 문장은 빠진다)
  function buildFacts(all, range, money, today, extras) {
    const facts = {};
    const put = (id, value, display, lectureIds) => { facts[id] = { id, value, display: String(display), lectureIds: lectureIds || [] }; };
    const list = A.within(all, range.from, range.to);
    const word = money === 'net' ? '실지급액' : '매출';
    put('money_word', word, word);
    put('period', range.mode, /^\d{4}$/.test(range.mode) ? range.mode + '년' : range.label);
    if (range.prevLabel) put('prev_label', null, range.prevLabel);

    const k = A.kpis(all, range, money, today);
    const item = (id) => k.items.find((x) => x.id === id);
    const change = (id, name) => {
      const it = item(id);
      if (!it) return;
      put(name + '_cur', it.value, it.display, it.lectureIds);
      if (it.delta !== null && it.delta !== undefined && isFinite(it.delta)) {
        put(name + '_yoy', it.delta, A.formatDelta(it.delta, it.deltaKind), it.lectureIds);
        put(name + '_yoy_abs', Math.abs(it.delta), Math.round(Math.abs(it.delta) * 100) + (it.deltaKind === 'pp' ? '%p' : '%'), it.lectureIds);
        put(name + '_dir', it.delta >= 0 ? 1 : -1, it.delta >= 0 ? '늘었' : '줄었', it.lectureIds);
      }
    };
    change('revenue', 'rev');
    change('hourly', 'hourly');
    change('count', 'count');
    if (k.cur.repeat && k.cur.repeat.base) {
      put('repeat_base', k.cur.repeat.base, k.cur.repeat.base + '곳', k.cur.repeat.lectureIds);
      put('repeat_returned', k.cur.repeat.returned, k.cur.repeat.returned + '곳', k.cur.repeat.lectureIds);
      put('repeat_rate', k.cur.repeat.rate, A.formatPct(k.cur.repeat.rate), k.cur.repeat.lectureIds);
    }

    if (list.length) {
      const ranked = A.clientStats(all, list, money);
      const p = A.pareto(ranked);
      if (ranked.length) {
        put('top_client', ranked[0].name, ranked[0].name, ranked[0].lectureIds);
        put('top_client_share', ranked[0].share, A.formatPct(ranked[0].share), ranked[0].lectureIds);
      }
      if (p.reach) {
        const top = ranked.slice(0, p.reach).reduce((a, c) => a.concat(c.lectureIds), []);
        put('pareto_reach', p.reach, p.reach + '곳', top);
        put('pareto_total', ranked.length, ranked.length + '곳', A.within(all, range.from, range.to).map((l) => l.id));
        put('pareto_threshold', p.threshold, A.formatPct(p.threshold), top);
      }
      const ct = A.contractorStats(list, money);
      if (ct.dependency) {
        put('dep_name', ct.dependency.name, ct.dependency.name, ct.dependency.lectureIds);
        put('dep_share', ct.dependency.share, A.formatPct(ct.dependency.share), ct.dependency.lectureIds);
      }
      const wd = A.weekdayStats(list, money);
      const busy = wd.slice().sort((a, b) => b.count - a.count)[0];
      if (busy && busy.count) {
        const ids = busy.lectures ? busy.lectures.map((l) => l.id) : (busy.lectureIds || []);
        put('busy_weekday', busy.name, busy.name, ids);
        put('busy_weekday_share', busy.count / list.length, A.formatPct(busy.count / list.length), ids);
      }
      const months = A.monthBuckets(all, range.from, range.to, money, today);
      const bm = months.slice().sort((a, b) => b.count - a.count)[0];
      if (bm && bm.count) {
        put('busy_month', bm.key, Number(bm.key.slice(0, 4)) + '년 ' + Number(bm.key.slice(5, 7)) + '월', bm.lectureIds);
        put('busy_month_count', bm.count, bm.count + '건', bm.lectureIds);
      }
      const lb = A.lengthBuckets(list, money).filter((b) => b.count >= 3 && b.rate > 0);
      if (lb.length >= 2) {
        const best = lb.slice().sort((a, b) => b.rate - a.rate)[0];
        put('best_length', best.label, best.label, best.lectureIds);
        put('best_length_rate', best.rate, A.formatMoney(best.rate), best.lectureIds);
      }
      const topics = A.topicStats(list, money).filter((t) => t.name !== '기타 주제');
      if (topics.length) {
        put('top_topic', topics[0].name, topics[0].name, topics[0].lectureIds);
        put('top_topic_share', topics[0].share, A.formatPct(topics[0].share), topics[0].lectureIds);
      }
    }

    // 미수와 연락할 고객은 기간과 관계없이 오늘 기준
    const ag = A.aging(all, today, money);
    const over = ag.buckets[ag.buckets.length - 1];
    if (over.count) {
      put('aging_over_days', A.AGING[A.AGING.length - 1].min - 1, (A.AGING[A.AGING.length - 1].min - 1) + '일', over.lectureIds);
      put('aging_over_count', over.count, over.count + '건', over.lectureIds);
      put('aging_over_money', over.money, A.formatMoney(over.money), over.lectureIds);
    }
    const fu = A.followUps(all, today, money);
    if (fu.length) put('follow_count', fu.length, fu.length + '곳', fu.reduce((a, c) => a.concat(c.lectureIds), []));

    const f = extras && extras.forecast;
    if (f) {
      put('next_year', f.target, f.target);
      put('fc_p10', f.mc.total.p10, A.formatMoney(f.mc.total.p10));
      put('fc_p50', f.mc.total.p50, A.formatMoney(f.mc.total.p50));
      put('fc_p90', f.mc.total.p90, A.formatMoney(f.mc.total.p90));
      if (f.booked.count) {
        put('booked_count', f.booked.count, f.booked.count + '건', f.booked.lectureIds);
        put('booked_money', f.booked.total, A.formatMoney(f.booked.total), f.booked.lectureIds);
      }
    }
    return facts;
  }

  // ================ 문장 틀 ================
  // needs: 있어야 하는 팩트 / when: 쓸 조건 / score: 높을수록 먼저 / evidence: 누르면 열 근거 팩트
  const v = (f, id) => (f[id] ? f[id].value : null);
  const TEMPLATES = [
    {
      id: 'aging_over', needs: ['aging_over_days', 'aging_over_count', 'aging_over_money'], evidence: 'aging_over_count',
      text: '강의일로부터 {fact:aging_over_days}이 넘도록 입금되지 않은 강의가 {fact:aging_over_count}({fact:aging_over_money}) 있습니다.',
      when: () => true, score: () => 95,
    },
    {
      id: 'rev_change', needs: ['period', 'money_word', 'rev_cur', 'prev_label', 'rev_yoy_abs', 'rev_dir'], evidence: 'rev_cur',
      text: '{fact:period} {fact:money_word}은 {fact:rev_cur}으로 {fact:prev_label}보다 {fact:rev_yoy_abs} {fact:rev_dir}습니다.',
      when: (f) => Math.abs(v(f, 'rev_yoy')) >= 0.1, score: (f) => 60 + Math.min(40, Math.abs(v(f, 'rev_yoy')) * 40),
    },
    {
      id: 'dependency', needs: ['dep_name', 'dep_share', 'money_word'], evidence: 'dep_name',
      text: '계약주체 한 곳({fact:dep_name})이 {fact:money_word}의 {fact:dep_share}를 차지합니다.',
      when: () => true, score: () => 90,
    },
    {
      id: 'hourly_change', needs: ['hourly_cur', 'prev_label', 'hourly_yoy_abs', 'hourly_dir'], evidence: 'hourly_cur',
      text: '시간당 단가는 {fact:hourly_cur}으로 {fact:prev_label}보다 {fact:hourly_yoy_abs} {fact:hourly_dir}습니다.',
      when: (f) => Math.abs(v(f, 'hourly_yoy')) >= 0.05, score: (f) => 50 + Math.min(40, Math.abs(v(f, 'hourly_yoy')) * 80),
    },
    {
      id: 'repeat_low', needs: ['prev_label', 'repeat_base', 'repeat_returned'], evidence: 'repeat_returned',
      text: '{fact:prev_label} 고객 {fact:repeat_base} 중 {fact:repeat_returned}만 다시 강의를 맡겼습니다.',
      when: (f) => v(f, 'repeat_base') >= 3 && v(f, 'repeat_rate') < 0.5, score: (f) => 55 + (0.5 - v(f, 'repeat_rate')) * 60,
    },
    {
      id: 'repeat_high', needs: ['prev_label', 'repeat_base', 'repeat_returned'], evidence: 'repeat_returned',
      text: '{fact:prev_label} 고객 {fact:repeat_base} 중 {fact:repeat_returned}이 다시 강의를 맡겼습니다.',
      when: (f) => v(f, 'repeat_base') >= 3 && v(f, 'repeat_rate') >= 0.5, score: () => 45,
    },
    {
      id: 'booked_next', needs: ['next_year', 'booked_count', 'booked_money'], evidence: 'booked_count',
      text: '{fact:next_year}년 날짜로 이미 잡힌 강의가 {fact:booked_count}({fact:booked_money}) 있습니다.',
      when: () => true, score: () => 58,
    },
    {
      id: 'forecast', needs: ['next_year', 'money_word', 'fc_p10', 'fc_p90', 'fc_p50'], evidence: null,
      text: '지금 속도라면 {fact:next_year}년 {fact:money_word}은 {fact:fc_p10}에서 {fact:fc_p90} 사이로 보입니다(가운데값 {fact:fc_p50}).',
      when: () => true, score: () => 52,
    },
    {
      id: 'concentration', needs: ['pareto_total', 'pareto_reach', 'money_word', 'pareto_threshold'], evidence: 'pareto_reach',
      text: '고객사 {fact:pareto_total} 중 상위 {fact:pareto_reach}이 {fact:money_word}의 {fact:pareto_threshold}를 냈습니다.',
      when: (f) => v(f, 'pareto_total') >= 5, score: (f) => (v(f, 'pareto_reach') / v(f, 'pareto_total') < 0.3 ? 65 : 30),
    },
    {
      id: 'top_client', needs: ['top_client', 'money_word', 'top_client_share'], evidence: 'top_client',
      text: '{fact:top_client} 한 곳이 {fact:money_word}의 {fact:top_client_share}를 차지했습니다.',
      when: (f) => v(f, 'top_client_share') >= 0.15, score: (f) => v(f, 'top_client_share') * 150,
    },
    {
      id: 'follow', needs: ['follow_count'], evidence: 'follow_count',
      text: '두 번 이상 강의했지만 반년 넘게 소식이 없는 고객사가 {fact:follow_count} 있습니다.',
      when: () => true, score: () => 48,
    },
    {
      id: 'weekday', needs: ['busy_weekday', 'busy_weekday_share'], evidence: 'busy_weekday',
      text: '강의가 가장 많은 요일은 {fact:busy_weekday}요일로 전체의 {fact:busy_weekday_share}입니다.',
      when: (f) => v(f, 'busy_weekday_share') >= 0.25, score: (f) => v(f, 'busy_weekday_share') * 100,
    },
    {
      id: 'best_length', needs: ['best_length', 'best_length_rate'], evidence: 'best_length',
      text: '{fact:best_length} 강의의 시간당 단가가 {fact:best_length_rate}으로 가장 높습니다.',
      when: () => true, score: () => 40,
    },
    {
      id: 'topic', needs: ['top_topic', 'money_word', 'top_topic_share'], evidence: 'top_topic',
      text: '주제로 보면 「{fact:top_topic}」 강의가 {fact:money_word}의 {fact:top_topic_share}로 가장 큽니다.',
      when: () => true, score: () => 30,
    },
    {
      id: 'busy_month', needs: ['busy_month', 'busy_month_count'], evidence: 'busy_month',
      text: '가장 바빴던 달은 {fact:busy_month}로 {fact:busy_month_count} 강의했습니다.',
      when: () => true, score: () => 25,
    },
  ];

  const TOKEN = /\{fact:([a-z0-9_]+)\}/g;

  // 틀을 글 조각과 팩트 조각으로 나눈다: [{ text } | { fact }]. 없는 팩트가 있으면 null
  function parts(text, facts) {
    const out = [];
    let last = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(text))) {
      if (!facts[m[1]]) return null;
      if (m.index > last) out.push({ text: text.slice(last, m.index) });
      out.push({ fact: facts[m[1]] });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ text: text.slice(last) });
    return out;
  }

  function fill(text, facts) {
    const p = parts(text, facts);
    return p ? p.map((x) => (x.fact ? x.fact.display : x.text)).join('') : null;
  }

  function insights(facts, n) {
    return TEMPLATES
      .filter((t) => t.needs.every((id) => facts[id]) && t.when(facts))
      .map((t) => ({ id: t.id, score: t.score(facts), parts: parts(t.text, facts), text: fill(t.text, facts), lectureIds: t.evidence && facts[t.evidence] ? facts[t.evidence].lectureIds : [] }))
      .filter((x) => x.parts)
      .sort((a, b) => b.score - a.score)
      .slice(0, n || 5);
  }

  const api = { buildFacts, TEMPLATES, parts, fill, insights };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LectureFacts = api;
})(typeof window !== 'undefined' ? window : this);
