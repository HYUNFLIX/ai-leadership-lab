/* 강의 이력 화면의 순수 계산 — 요약, 월별 합계, 자동완성 후보. DOM을 건드리지 않는다.
 * 브라우저: window.LectureStats / Node 테스트: require(...)
 */
(function (root) {
  // lectures.html의 calculateNetPayment와 같은 식
  function calculateNetPayment(fee, taxDeduction) {
    if (!fee || fee <= 0) return 0;
    switch (taxDeduction) {
      case '3.3': return Math.round(fee * 0.967);
      case '8.8': return Math.round(fee * 0.912);
      case 'vat': return Math.round(fee * 1.1);
      default: return fee;
    }
  }

  function netPaymentOf(lecture) {
    return lecture.netPayment || calculateNetPayment(lecture.fee || 0, lecture.taxDeduction);
  }

  // ── 입금: 받은 돈과 받을 돈 ──
  // 완료는 실지급액 전부, 일부입금은 기록한 받은 금액(receivedAmount, 실지급액을 넘지 않게), 대기는 0
  function receivedOf(lecture) {
    if (lecture.paymentStatus === 'paid') return netPaymentOf(lecture);
    if (lecture.paymentStatus === 'partial') {
      return Math.min(Math.max(Math.floor(Number(lecture.receivedAmount) || 0), 0), netPaymentOf(lecture));
    }
    return 0;
  }

  // 받을 돈 = 실지급액 − 받은 돈 (대기·일부입금만)
  function owedOf(lecture) {
    if (lecture.paymentStatus !== 'pending' && lecture.paymentStatus !== 'partial') return 0;
    return netPaymentOf(lecture) - receivedOf(lecture);
  }

  // 미수: 받을 돈이 남은 강의. 강의료가 비어 있으면 받을 돈을 알 수 없으므로 미수가 아니라 "강의료 미입력"으로 본다
  function isOutstanding(lecture) {
    return owedOf(lecture) > 0;
  }

  function hasFee(lecture) {
    return Number(lecture.fee) > 0 || Number(lecture.netPayment) > 0;
  }

  // 강의일이 오늘보다 뒤면 아직 받을 때가 아니다(예정)
  function isUpcoming(lecture, today) {
    return !!(today && lecture.date && lecture.date > today);
  }

  // 'YYYY-MM-DD' 두 날짜 사이의 날 수
  function daysSince(date, today) {
    var a = Date.parse(date + 'T00:00:00Z'), b = Date.parse(today + 'T00:00:00Z');
    return isNaN(a) || isNaN(b) ? 0 : Math.round((b - a) / 86400000);
  }

  // 한국시간 오늘 'YYYY-MM-DD'
  function koreaToday(now) {
    return new Date((now === undefined ? Date.now() : now) + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }

  // 강의 후 이 날 수가 지나도록 못 받으면 "오래된 미수"
  var OVERDUE_DAYS = 60;

  // today를 주면 미수는 강의일이 지난 것만, 강의 전인 받을 돈은 예정으로 따로 센다
  function summarize(lectures, today) {
    var out = { count: lectures.length, sumFee: 0, sumNet: 0, sumHours: 0, outstandingCount: 0, outstandingNet: 0,
      overdueCount: 0, overdueNet: 0, upcomingCount: 0, upcomingNet: 0, missingFeeCount: 0 };
    lectures.forEach(function (l) {
      out.sumFee += l.fee || 0;
      out.sumNet += netPaymentOf(l);
      out.sumHours += Number(l.duration) || 0;
      if (!hasFee(l)) out.missingFeeCount += 1;
      var owed = owedOf(l);
      if (owed <= 0) return;
      if (isUpcoming(l, today)) {
        out.upcomingCount += 1;
        out.upcomingNet += owed;
        return;
      }
      out.outstandingCount += 1;
      out.outstandingNet += owed;
      if (today && l.date && daysSince(l.date, today) > OVERDUE_DAYS) {
        out.overdueCount += 1;
        out.overdueNet += owed;
      }
    });
    return out;
  }

  function monthlyTotals(lectures, year) {
    var months = [];
    for (var m = 1; m <= 12; m++) months.push({ month: (m < 10 ? '0' : '') + m, count: 0, sumFee: 0, sumNet: 0 });
    lectures.forEach(function (l) {
      var date = l.date || '';
      if (date.slice(0, 4) !== String(year)) return;
      var index = parseInt(date.slice(5, 7), 10) - 1;
      if (!(index >= 0 && index < 12)) return;
      months[index].count += 1;
      months[index].sumFee += l.fee || 0;
      months[index].sumNet += netPaymentOf(l);
    });
    return months;
  }

  function suggestions(lectures, field, limit) {
    var counts = {};
    lectures.forEach(function (l) {
      var value = typeof l[field] === 'string' ? l[field].trim() : '';
      if (value) counts[value] = (counts[value] || 0) + 1;
    });
    return Object.keys(counts)
      .sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b, 'ko'); })
      .slice(0, limit || 50);
  }

  // ── 금액 입력칸: 자릿점과 한글 표기 ──

  // 입력칸의 글자("1,654,602", "200만원" 등)에서 숫자만 남겨 정수로 읽는다. 숫자가 없으면 0
  function parseAmount(text) {
    var digits = String(text === null || text === undefined ? '' : text).replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  // 세 자리마다 쉼표. 0이나 빈 값은 빈 글자(입력칸을 비워 둔다)
  function formatAmount(amount) {
    var n = Math.floor(Number(amount) || 0);
    return n > 0 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '';
  }

  var KO_DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  var KO_SMALL = ['천', '백', '십', ''];
  var KO_LARGE = ['', '만', '억', '조', '경'];

  // 금액을 한글로 읽는다: 1654602 → "백육십오만 사천육백이 원". 0이나 빈 값은 빈 글자.
  // 읽는 방식대로 십·백·천 앞의 "일"은 뺀다(만 원 → "만 원", 1억은 "일억").
  function koreanAmount(amount) {
    var n = Math.floor(Number(amount) || 0);
    if (n <= 0) return '';
    var parts = [];
    for (var unit = 0; n > 0 && unit < KO_LARGE.length; unit++) {
      var group = n % 10000;
      n = Math.floor(n / 10000);
      if (!group) continue;
      var padded = ('000' + group).slice(-4);
      var text = '';
      for (var i = 0; i < 4; i++) {
        var d = Number(padded[i]);
        if (!d) continue;
        text += (d === 1 && i < 3 ? '' : KO_DIGITS[d]) + KO_SMALL[i];
      }
      parts.unshift(group === 1 && unit === 1 ? '만' : text + KO_LARGE[unit]);
    }
    return parts.join(' ') + ' 원';
  }

  var api = { netPaymentOf: netPaymentOf, receivedOf: receivedOf, owedOf: owedOf, isOutstanding: isOutstanding, hasFee: hasFee,
    isUpcoming: isUpcoming, daysSince: daysSince, koreaToday: koreaToday, OVERDUE_DAYS: OVERDUE_DAYS, summarize: summarize, monthlyTotals: monthlyTotals, suggestions: suggestions,
    parseAmount: parseAmount, formatAmount: formatAmount, koreanAmount: koreanAmount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LectureStats = api;
})(typeof window !== 'undefined' ? window : this);
