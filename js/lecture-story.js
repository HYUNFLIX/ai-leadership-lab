/* 연말 결산 스토리 — 한 해 자료 모으기, 장면 고르기, 강사 별명, 공유 카드(PNG) 그리기.
 * storyData·pickScenes·persona는 DOM 없이 계산만 한다(Node 테스트). drawCard만 브라우저 캔버스를 쓴다.
 * 문장은 lecture-facts.js처럼 {fact:id} 자리만 둔 틀로 쓴다(틀에 숫자를 직접 쓰지 않는다).
 * 브라우저: window.LectureStory (먼저 lecture-stats · keywords · analytics · facts) / Node: require(...)
 */
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const A = node ? require('./lecture-analytics.js') : root.LectureAnalytics;
  const K = node ? require('./lecture-keywords.js') : root.LectureKeywords;
  const X = node ? require('./lecture-facts.js') : root.LectureFacts;

  // ================ 한 해 자료 ================
  // 그 해 1~12월 강의 전부(예정 포함). 예정이 있으면 scheduled로 따로 센다
  function storyData(all, year, today, money) {
    const from = year + '-01-01', to = year + '-12-31';
    const list = A.within(all, from, to).slice().sort((a, b) => a.date.localeCompare(b.date));
    const count = list.length;
    const hours = list.reduce((s, l) => s + (Number(l.duration) || 0), 0);
    const scheduled = list.filter((l) => l.date > today).length;

    // 고객사: 이름 정리 후. 이번 해에 처음 강의한 곳 = 새로 만난 고객
    const byClient = new Map();
    list.forEach((l) => {
      const key = A.normalizeClient(l.client);
      if (!key) return;
      if (!byClient.has(key)) byClient.set(key, { name: l.client.trim(), count: 0, lectureIds: [] });
      const c = byClient.get(key);
      c.count += 1;
      c.name = l.client.trim();
      c.lectureIds.push(l.id);
    });
    const firstSeen = {};
    all.forEach((l) => {
      const key = A.normalizeClient(l.client);
      if (key && A.isDate(l.date) && (!firstSeen[key] || l.date < firstSeen[key])) firstSeen[key] = l.date;
    });
    const newClients = [...byClient.keys()].filter((k) => firstSeen[k] >= from);
    const clients = [...byClient.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'));

    // 가장 큰 강의(금액)
    let biggest = null;
    list.forEach((l) => { if (A.moneyOf(l, money) > 0 && (!biggest || A.moneyOf(l, money) > A.moneyOf(biggest, money))) biggest = l; });

    // 날짜: 강의한 날 수, 가장 긴 연속 강의일, 가장 바쁜 주(월요일 시작)·달
    const days = [...new Set(list.map((l) => l.date))];
    let streak = { length: 0, from: null, to: null };
    let run = 0, runFrom = null;
    days.forEach((d, i) => {
      if (i && A.daysBetween(days[i - 1], d) === 1) run += 1; else { run = 1; runFrom = d; }
      if (run > streak.length) streak = { length: run, from: runFrom, to: d };
    });
    streak.lectureIds = streak.from ? list.filter((l) => l.date >= streak.from && l.date <= streak.to).map((l) => l.id) : [];
    const weeks = new Map();
    list.forEach((l) => {
      const mon = A.addDays(l.date, -A.weekdayOf(l.date));
      if (!weeks.has(mon)) weeks.set(mon, []);
      weeks.get(mon).push(l.id);
    });
    let busyWeek = null;
    weeks.forEach((ids, mon) => { if (!busyWeek || ids.length > busyWeek.count) busyWeek = { from: mon, to: A.addDays(mon, 6), count: ids.length, lectureIds: ids }; });
    const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, count: 0, hours: 0, lectureIds: [] }));
    list.forEach((l) => {
      const m = months[Number(l.date.slice(5, 7)) - 1];
      m.count += 1; m.hours += Number(l.duration) || 0; m.lectureIds.push(l.id);
    });
    const busyMonth = months.slice().sort((a, b) => b.count - a.count || a.month - b.month)[0];

    // 하루하루 건수(달력용)
    const daily = {};
    list.forEach((l) => { daily[l.date] = (daily[l.date] || 0) + 1; });

    // 주제·대상·지역·요일
    const tally = (fn) => {
      const m = new Map();
      list.forEach((l) => { const k = fn(l); m.set(k, (m.get(k) || 0) + 1); });
      return [...m.entries()].map(([name, c]) => ({ name, count: c })).sort((a, b) => b.count - a.count);
    };
    const topics = tally(K.topicOf).filter((t) => t.name !== K.OTHER.topic);
    const audiences = tally(K.audienceOf).filter((t) => t.name !== K.UNKNOWN.audience && t.name !== K.OTHER.audience);
    const regions = tally(K.regionOf).filter((t) => t.name !== K.UNKNOWN.region && t.name !== '온라인');
    const weekend = list.filter((l) => A.weekdayOf(l.date) >= 5).length;
    const repeatLectures = clients.filter((c) => c.count >= 2).reduce((s, c) => s + c.count, 0);

    return {
      year: String(year), from, to, count, hours, scheduled, lectureIds: list.map((l) => l.id),
      clients, clientCount: clients.length, newClients: newClients.length,
      newClientIds: list.filter((l) => newClients.indexOf(A.normalizeClient(l.client)) >= 0).map((l) => l.id),
      biggest, lectureDays: days.length, streak, busyWeek, busyMonth, months, daily,
      topics, audiences, regions,
      weekendShare: count ? weekend / count : 0,
      repeatShare: count ? repeatLectures / count : 0,
      avgHours: count ? hours / count : 0,
      firstYear: !all.some((l) => A.isDate(l.date) && l.date < from),
    };
  }

  // ================ 강사 별명 ================
  // 규칙으로 "꾸밈말 + 주제 + 역할"을 고른다. 이유(reasons)도 함께 돌려 화면에 보여준다
  const TOPIC_WORD = {
    'AI 실무 활용': 'AI 실무', '리더십': '리더십', 'AI 트렌드': 'AI 트렌드', 'AX·전략': 'AX 전략',
    '바이브코딩·자동화': '업무 자동화', '블로그·수익화': '블로그 수익화', '데이터·분석': '데이터',
  };
  const ROLE_WORD = {
    '팀장·리더': '리더 교육가', '임원·대표': '경영진 강연가', 'HR·사업 담당자': 'HRD 파트너',
    '직원·실무자': '기업교육 전문가', '시니어·구직자·소상공인': '현장 밀착 강사', '신입·승진자': '성장 코치',
  };
  function persona(d) {
    const reasons = [];
    let adj;
    if (d.regions.length >= 5) { adj = '전국을 누비는'; reasons.push({ text: '강의한 지역 {fact:region_count}', facts: { region_count: d.regions.length + '곳' } }); }
    else if (d.weekendShare >= 0.3) { adj = '주말에도 달리는'; reasons.push({ text: '주말 강의 {fact:weekend_share}', facts: { weekend_share: A.formatPct(d.weekendShare) } }); }
    else if (d.repeatShare >= 0.6) { adj = '다시 찾는'; reasons.push({ text: '다시 부른 고객사 강의 {fact:repeat_share}', facts: { repeat_share: A.formatPct(d.repeatShare) } }); }
    else if (d.avgHours >= 6) { adj = '하루 과정에 강한'; reasons.push({ text: '강의당 평균 {fact:avg_hours}', facts: { avg_hours: A.formatHours(d.avgHours) } }); }
    else if (d.avgHours > 0 && d.avgHours <= 2.5) { adj = '짧고 굵은'; reasons.push({ text: '강의당 평균 {fact:avg_hours}', facts: { avg_hours: A.formatHours(d.avgHours) } }); }
    else { adj = '꾸준한'; reasons.push({ text: '강의한 날 {fact:lecture_days}', facts: { lecture_days: d.lectureDays + '일' } }); }
    const topic = d.topics[0];
    const aud = d.audiences[0];
    if (topic) reasons.push({ text: '가장 많은 주제 「{fact:topic}」', facts: { topic: topic.name } });
    if (aud) reasons.push({ text: '가장 많이 만난 대상 {fact:audience}', facts: { audience: aud.name } });
    const title = [adj, topic ? TOPIC_WORD[topic.name] || 'AI' : 'AI', aud ? ROLE_WORD[aud.name] || '기업교육 전문가' : '기업교육 전문가'].join(' ');
    return {
      title,
      reasons: reasons.map((r) => X.fill(r.text, Object.fromEntries(Object.entries(r.facts).map(([k, v]) => [k, { id: k, display: v }])))),
    };
  }

  // ================ 문장 틀 ================
  const LINES = {
    summary: '{fact:year}년, {fact:count} 강의하고 {fact:hours} 동안 {fact:clients}과 함께했습니다.',
    calendar: '강의한 날은 모두 {fact:days}입니다.',
    biggest: '가장 큰 강의는 {fact:client} 「{fact:name}」, {fact:money}이었습니다.',
    streak: '{fact:streak_from}부터 {fact:streak_len} 내리 강의했습니다.',
    week: '가장 바쁜 주는 {fact:week_from} 주, {fact:week_count}이었습니다.',
    month: '가장 바쁜 달은 {fact:month}, {fact:month_count}이었습니다.',
    top_client: '{fact:client}에서 {fact:client_count} 불러 주었습니다.',
    new_clients: '올해 처음 만난 고객사는 {fact:new_count}입니다.',
    one_line: '{fact:year}년은 {fact:busy_month}이 가장 바빴고, {fact:top_topic} 강의를 가장 많이 한 해였습니다.',
    one_line_plain: '{fact:year}년은 {fact:busy_month}이 가장 바빴던 한 해였습니다.',
  };
  function say(key, values) {
    const facts = {};
    Object.keys(values).forEach((k) => { facts[k] = { id: k, display: String(values[k]) }; });
    return { parts: X.parts(LINES[key], facts), text: X.fill(LINES[key], facts) };
  }
  function mdLabel(d) { return Number(d.slice(5, 7)) + '월 ' + Number(d.slice(8, 10)) + '일'; }

  // ================ 장면 고르기 ================
  // 조건이 맞는 장면만 차례대로. 강의가 없으면 빈 배열
  function pickScenes(d, money) {
    if (!d.count) return [];
    const scenes = [];
    scenes.push({
      id: 'summary', title: d.year + ' 강의 결산',
      line: say('summary', { year: d.year, count: d.count + '번', hours: A.formatHours(d.hours), clients: '고객사 ' + d.clientCount + '곳' }),
      numbers: [{ label: '강의', value: d.count, unit: '번' }, { label: '교육시간', value: Math.round(d.hours), unit: '시간' }, { label: '고객사', value: d.clientCount, unit: '곳' }],
      lectureIds: d.lectureIds,
    });
    scenes.push({ id: 'calendar', title: '1년 달력', line: say('calendar', { days: d.lectureDays + '일' }), lectureIds: d.lectureIds });
    if (d.biggest) {
      const b = d.biggest;
      scenes.push({
        id: 'biggest', title: '가장 큰 강의', adminOnly: true,
        line: say('biggest', { client: (b.client || '').trim() || '고객사', name: (b.name || '').trim() || '강의', money: A.formatMoney(A.moneyOf(b, money)) }),
        detail: mdLabel(b.date) + (b.duration ? ' · ' + A.formatHours(b.duration) : ''), lectureIds: [b.id],
      });
    }
    if (d.streak.length >= 2 || (d.busyWeek && d.busyWeek.count >= 2)) {
      const lines = [];
      if (d.streak.length >= 2) lines.push(say('streak', { streak_from: mdLabel(d.streak.from), streak_len: d.streak.length + '일' }));
      if (d.busyWeek && d.busyWeek.count >= 2) lines.push(say('week', { week_from: mdLabel(d.busyWeek.from), week_count: d.busyWeek.count + '건' }));
      lines.push(say('month', { month: d.busyMonth.month + '월', month_count: d.busyMonth.count + '건' }));
      scenes.push({ id: 'busiest', title: '가장 바빴던 때', lines, lectureIds: d.streak.length >= 2 ? d.streak.lectureIds : d.busyWeek.lectureIds });
    }
    const top = d.clients[0];
    if (top && top.count >= 2) {
      scenes.push({
        id: 'top_client', title: '단골 고객사', line: say('top_client', { client: top.name, client_count: top.count + '번' }),
        others: d.clients.slice(1, 4).filter((c) => c.count >= 2).map((c) => ({ name: c.name, count: c.count })), lectureIds: top.lectureIds,
      });
    }
    if (d.months.filter((m) => m.count).length >= 3) {
      scenes.push({ id: 'rhythm', title: '월별 리듬', months: d.months.map((m) => ({ month: m.month, count: m.count, lectureIds: m.lectureIds })), lectureIds: d.lectureIds });
    }
    if (d.newClients > 0 && !d.firstYear) {
      scenes.push({ id: 'new_clients', title: '새로 만난 고객', line: say('new_clients', { new_count: d.newClients + '곳' }), value: d.newClients, lectureIds: d.newClientIds });
    }
    const p = persona(d);
    scenes.push({ id: 'persona', title: '올해의 강사 유형', persona: p, lectureIds: d.lectureIds });
    const topic = d.topics[0];
    scenes.push({
      id: 'one_line', title: '한 줄 요약',
      line: topic ? say('one_line', { year: d.year, busy_month: d.busyMonth.month + '월', top_topic: '「' + topic.name + '」' }) : say('one_line_plain', { year: d.year, busy_month: d.busyMonth.month + '월' }),
      lectureIds: d.lectureIds,
    });
    scenes.push({ id: 'share', title: '공유 카드', lectureIds: [] });
    return scenes;
  }

  // ================ 공유 카드 ================
  // 공개용이라 금액은 넣지 않는다. 고객사 이름은 opts.clientNames가 참일 때만 상위 5곳
  const CARD_SIZES = { portrait: { w: 1080, h: 1350 }, landscape: { w: 1200, h: 630 } };
  function cardContent(d, opts) {
    const o = opts || {};
    return {
      title: d.year + ' 강의 결산',
      stats: [
        { label: '강의', value: d.count.toLocaleString('ko-KR') + '번' },
        { label: '교육시간', value: Math.round(d.hours).toLocaleString('ko-KR') + '시간' },
        { label: '고객사', value: d.clientCount + '곳' },
        { label: d.firstYear ? '강의한 날' : '새 고객사', value: d.firstYear ? d.lectureDays + '일' : d.newClients + '곳' },
      ],
      persona: persona(d).title,
      topics: d.topics.slice(0, 3).map((t) => t.name),
      clients: o.clientNames ? d.clients.slice(0, 5).map((c) => c.name) : [],
      footer: o.footer || '',
    };
  }

  function drawCard(canvas, d, opts) {
    const o = opts || {};
    const size = CARD_SIZES[o.size] || CARD_SIZES.portrait;
    const W = size.w, H = size.h;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const font = o.font || 'Pretendard, sans-serif';
    const c = cardContent(d, o);
    const portrait = H > W;
    // 배경
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#1e1b4b'); g.addColorStop(1, '#312e81');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const pad = portrait ? 80 : 64;
    const text = (s, x, y, px, weight, color, align) => {
      ctx.font = (weight || 400) + ' ' + px + 'px ' + font;
      ctx.fillStyle = color || '#fff';
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(s, x, y);
    };
    const fit = (s, px, weight, maxW) => {
      let size2 = px;
      ctx.font = weight + ' ' + size2 + 'px ' + font;
      while (ctx.measureText(s).width > maxW && size2 > 16) { size2 -= 2; ctx.font = weight + ' ' + size2 + 'px ' + font; }
      return size2;
    };
    text(c.title, pad, pad + (portrait ? 56 : 44), portrait ? 64 : 48, 800, '#fff');
    const pSize = fit(c.persona, portrait ? 40 : 30, 600, W - pad * 2);
    text(c.persona, pad, pad + (portrait ? 130 : 96), pSize, 600, '#c7d2fe');

    // 숫자 4개
    const statsTop = pad + (portrait ? 200 : 140);
    const cols = portrait ? 2 : 4;
    const cellW = (W - pad * 2 - (cols - 1) * 24) / cols, cellH = portrait ? 150 : 120;
    c.stats.forEach((s, i) => {
      const x = pad + (i % cols) * (cellW + 24), y = statsTop + Math.floor(i / cols) * (cellH + 24);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, x, y, cellW, cellH, 20); ctx.fill();
      text(s.label, x + 28, y + (portrait ? 48 : 40), portrait ? 28 : 22, 500, '#a5b4fc');
      text(s.value, x + 28, y + (portrait ? 116 : 92), fit(s.value, portrait ? 60 : 44, 800, cellW - 56), 800, '#fff');
    });

    // 달력(53주 × 7일, 건수로 진하기)
    const weeks = A.calendarWeeks(d.from, d.to);
    const calTop = statsTop + (portrait ? 2 * (cellH + 24) + 20 : cellH + 40);
    const calW = W - pad * 2;
    const gap = portrait ? 4 : 3;
    const cell = Math.min((calW - gap * (weeks.length - 1)) / weeks.length, portrait ? 14 : 10);
    const shades = ['rgba(255,255,255,0.08)', '#6366f1', '#818cf8', '#a5b4fc', '#e0e7ff'];
    const gridW = cell * weeks.length + gap * (weeks.length - 1);
    // 세로는 가운데, 가로는 왼쪽(오른쪽에 주제를 둔다)
    const startX = portrait ? pad + (calW - gridW) / 2 : pad;
    weeks.forEach((w, wi) => w.forEach((day, di) => {
      if (!day) return;
      const n = d.daily[day] || 0;
      ctx.fillStyle = shades[Math.min(4, n)];
      roundRect(ctx, startX + wi * (cell + gap), calTop + di * (cell + gap), cell, cell, 2); ctx.fill();
    }));
    let y = calTop + 7 * (cell + gap) + (portrait ? 70 : 44);

    // 가로 카드: 주제는 달력 오른쪽에 한 줄씩
    if (!portrait && c.topics.length) {
      const x0 = startX + gridW + 40, colW = W - pad - x0;
      text('많이 한 주제', x0, calTop + 14, 18, 500, '#a5b4fc');
      c.topics.forEach((t, i) => text(t, x0, calTop + 46 + i * 30, fit(t, 22, 600, colW), 600, '#fff'));
    }
    // 주제(세로)와 고객사(선택)
    if (portrait && c.topics.length) {
      text('많이 한 주제', pad, y, portrait ? 26 : 20, 500, '#a5b4fc');
      text(c.topics.join(' · '), pad, y + (portrait ? 44 : 32), fit(c.topics.join(' · '), portrait ? 34 : 24, 600, W - pad * 2), 600, '#fff');
      y += portrait ? 110 : 76;
    }
    if (c.clients.length) {
      text('함께한 고객사', pad, y, portrait ? 26 : 20, 500, '#a5b4fc');
      const line = c.clients.join(' · ');
      text(line, pad, y + (portrait ? 44 : 32), fit(line, portrait ? 30 : 22, 500, W - pad * 2), 500, '#e0e7ff');
      y += portrait ? 110 : 76;
    }
    // 세로 카드: 남은 자리에 달마다 강의 횟수 막대(건수만)
    if (portrait) {
      const bottom = H - pad - 40, top = y + 10;
      const h = bottom - top - 40;
      if (h >= 80) {
        text('달마다 강의한 횟수', pad, y, 26, 500, '#a5b4fc');
        const max = Math.max(1, ...d.months.map((m) => m.count));
        const slot = (W - pad * 2) / 12, bw = Math.min(40, slot * 0.55);
        d.months.forEach((m, i) => {
          const x = pad + slot * i + (slot - bw) / 2;
          const bh = (m.count / max) * (h - 30);
          if (m.count) {
            ctx.fillStyle = '#818cf8';
            roundRect(ctx, x, top + 30 + (h - 30) - bh, bw, Math.max(4, bh), 4); ctx.fill();
            text(String(m.count), x + bw / 2, top + 30 + (h - 30) - bh - 10, 22, 700, '#fff', 'center');
          }
          text(m.month + '월', x + bw / 2, top + h + 34, 20, 500, '#a5b4fc', 'center');
        });
      }
    }
    if (c.footer) text(c.footer, W - pad, H - pad / 2 - 6, portrait ? 26 : 20, 500, 'rgba(255,255,255,0.6)', 'right');
    return c;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  const api = { storyData, persona, pickScenes, LINES, CARD_SIZES, cardContent, drawCard };
  if (node) module.exports = api;
  else root.LectureStory = api;
})(typeof window !== 'undefined' ? window : this);
