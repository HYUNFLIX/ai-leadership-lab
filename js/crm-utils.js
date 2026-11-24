/* 고객사 화면의 순수 계산 — 한국시간 날짜, 팔로업까지 남은 날, 목록 CSV. DOM을 건드리지 않는다.
 * 브라우저: window.CrmUtils / Node 테스트: require(...)
 */
(function (root) {
  var DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var CSV_HEADER = ['회사명', '상태', '담당자', '직책', '전화번호', '이메일', '다음 연락일', '관심 주제', '강의 건수', '메모'];

  // 한국시간(UTC+9) 기준 오늘 'YYYY-MM-DD'
  function kstToday(now) {
    var ms = now === undefined ? Date.now() : now;
    return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }

  // today에서 dateStr까지 남은 날 수(지났으면 음수). 날짜 형식이 아니면 null
  function daysUntil(dateStr, today) {
    var a = DATE_RE.exec(dateStr || '');
    var b = DATE_RE.exec(today || '');
    if (!a || !b) return null;
    return Math.round((Date.UTC(+a[1], a[2] - 1, +a[3]) - Date.UTC(+b[1], b[2] - 1, +b[3])) / 86400000);
  }

  // Excel이 수식으로 읽는 값(= + - @ 로 시작)과 앞자리 0을 지우는 값(0으로 시작하는 숫자)은
  // 앞에 탭을 붙여 글자로 읽히게 한다
  function csvCell(value) {
    var s = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@]/.test(s) || /^0\d+$/.test(s)) s = '\t' + s;
    return /[",\r\n\t]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  // 고객 목록 → CSV 글자(BOM 없음). 상태 이름과 강의 건수는 화면이 함수로 넘겨준다
  function clientsCsv(clients, options) {
    var opts = options || {};
    var statusLabel = opts.statusLabel || function (status) { return status || ''; };
    var lectureCount = opts.lectureCount || function () { return 0; };
    var rows = [CSV_HEADER].concat(clients.map(function (c) {
      return [c.companyName, statusLabel(c.status), c.contactName, c.contactTitle, c.contactPhone, c.contactEmail,
        c.followUpDate, (c.interests || []).join(', '), lectureCount(c.companyName), c.memo];
    }));
    return rows.map(function (row) { return row.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }

  var api = { kstToday: kstToday, daysUntil: daysUntil, clientsCsv: clientsCsv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CrmUtils = api;
})(typeof window !== 'undefined' ? window : this);
