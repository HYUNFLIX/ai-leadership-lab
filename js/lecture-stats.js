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

  // 일부입금은 받은 금액을 따로 기록하지 않으므로 전액을 미수로 본다
  function isOutstanding(lecture) {
    return lecture.paymentStatus === 'pending' || lecture.paymentStatus === 'partial';
  }

  function summarize(lectures) {
    var out = { count: lectures.length, sumFee: 0, sumNet: 0, sumHours: 0, outstandingCount: 0, outstandingNet: 0 };
    lectures.forEach(function (l) {
      var net = netPaymentOf(l);
      out.sumFee += l.fee || 0;
      out.sumNet += net;
      out.sumHours += Number(l.duration) || 0;
      if (isOutstanding(l)) {
        out.outstandingCount += 1;
        out.outstandingNet += net;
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

  var api = { netPaymentOf: netPaymentOf, isOutstanding: isOutstanding, summarize: summarize, monthlyTotals: monthlyTotals, suggestions: suggestions,
    parseAmount: parseAmount, formatAmount: formatAmount, koreanAmount: koreanAmount };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LectureStats = api;
})(typeof window !== 'undefined' ? window : this);
