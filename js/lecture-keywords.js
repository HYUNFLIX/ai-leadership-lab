/* 강의 통계용 키워드 사전 — 고객사 이름 정리, 대상·지역·주제 묶기, 강의명 단어 세기. DOM을 건드리지 않는다.
 * 사전은 이 파일 하나에만 있다. 묶음이 어색하면 아래 표의 낱말만 고치면 된다(위에 있는 묶음이 먼저 맞는다).
 * 브라우저: window.LectureKeywords / Node 테스트: require(...)
 */
(function (root) {
  // ================ 고객사 이름 정리 ================
  // "(주)가나전자", "가나전자 주식회사", "㈜ 가나 전자"를 같은 곳으로 센다
  function normalizeClient(name) {
    return String(name || '')
      .replace(/\(\s*주\s*\)|㈜|주식회사|\(\s*유\s*\)|유한회사/g, '')
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  // ================ 사전 ================
  // [묶음 이름, 낱말 목록]. 위에서부터 처음 맞는 묶음 하나에 넣는다. 영문은 대소문자를 가리지 않는다
  const AUDIENCE = [
    ['임원·대표', ['임원', '대표', 'CEO', '경영간부', '경영진', '기업인']],
    ['팀장·리더', ['팀장', '부서장', '파트장', '리더', 'leader', '피플매니저', '중간관리자', '관리자']],
    ['신입·승진자', ['신입', '경력사원', '승진']],
    ['HR·사업 담당자', ['HR', 'HRD', '담당자', '관계자', '전담', '주치의', '파트너기관', '협의회', '참여기관']],
    ['시니어·구직자·소상공인', ['시니어', '미취업', '취업준비', '구직', '소상공인', '희망자', '조합원', '학생', '전공']],
    ['직원·실무자', ['임직원', '전직원', '직원', '재직자', '계열사', '교사', '건축사', '공학인', '쥬니어', '주니어', '선발']],
  ];

  // 장소 → 지역. 온라인을 가장 먼저 본다
  const REGION = [
    ['온라인', ['비대면', 'zoom', '줌', '온라인', 'webex', 'teams', '콘텐츠']],
    ['서울', ['서울', '여의도', '코엑스', '서초', '종로', '수서', '신대방', '서대문', 'FKI', '고려대', '배화여자', '한경협', '국제경영원', '이룸센터', '강남', '마포', '용산', '구로', '영등포']],
    ['경기·인천', ['경기', '하남', '수원', '용인', '김포', '부천', '시흥', '광명', '안양', '화성', '곤지암', '영종도', '인천', '한국공학', '한국공과', '성남', '분당', '판교', '마북', '평택', '아주대', '블룸비스타', '고양', '일산', '파주', '안산', '의정부', '양평']],
    ['충청·대전', ['대전', '진천', '근로복지공단', '제천', '청주', '오송', '탕정', '아산', '천안', '세종', '충북', '충남']],
    ['경상·부산·울산', ['부산', '해운대', '울산', '경주', '안동', '하동', '삼천포', '사천', '대구', '경북', '경남', '창원', '포항', '구미', '거제']],
    ['전라·광주', ['광주', '나주', '목포', '무안', '여수', '군산', '전주', '전남', '전북', '신안', '순천']],
    ['강원', ['강원', '원주', '강릉', '춘천', '속초', '평창']],
    ['제주', ['제주']],
  ];
  // 지역을 다시 크게 묶은 것(수도권·지방·온라인)
  const AREA = { '서울': '수도권', '경기·인천': '수도권', '온라인': '온라인' };

  // 강의명 → 주제
  const TOPIC = [
    ['리더십', ['리더', '팀장', '부서장', '경영간부', '승진', 'Re:Frame', 'leadership']],
    ['바이브코딩·자동화', ['바이브', '코딩', '자동화', '빌더']],
    ['블로그·수익화', ['블로그', '수익화']],
    ['데이터·분석', ['데이터', '분석', '리터러시']],
    ['AX·전략', ['AX', '전환', '전략', 'TF', '혁신', 'DT', '컨설팅']],
    ['AI 트렌드', ['트렌드', '동향', '포럼', '세미나']],
    ['AI 실무 활용', ['AI', 'ChatGPT', 'GPT', '생성형', '일잘러', '스마트']],
  ];

  const UNKNOWN = { audience: '적지 않음', region: '알 수 없음', topic: '기타 주제' };
  const OTHER = { audience: '기타 대상', region: '알 수 없음', topic: '기타 주제' };

  function matchGroup(text, table) {
    const s = String(text || '').toLowerCase();
    for (let i = 0; i < table.length; i++) {
      if (table[i][1].some((w) => s.indexOf(w.toLowerCase()) >= 0)) return table[i][0];
    }
    return null;
  }

  function blank(text) { return !String(text || '').replace(/[\s　]/g, ''); }

  function audienceOf(lecture) {
    if (blank(lecture.audience)) return UNKNOWN.audience;
    return matchGroup(lecture.audience, AUDIENCE) || OTHER.audience;
  }
  // 지역 이름이 우연히 들어 있는 낱말은 먼저 지운다("연수원"의 "수원")
  const REGION_NOISE = /연수원/g;
  function regionOf(lecture) {
    if (blank(lecture.location)) return UNKNOWN.region;
    return matchGroup(String(lecture.location).replace(REGION_NOISE, ' '), REGION) || OTHER.region;
  }
  function areaOf(region) {
    if (region === UNKNOWN.region) return null;
    return AREA[region] || '지방';
  }
  function topicOf(lecture) {
    if (blank(lecture.name)) return UNKNOWN.topic;
    return matchGroup(lecture.name, TOPIC) || OTHER.topic;
  }

  // ================ 강의명 단어 ================
  // 뜻이 약한 말은 세지 않는다. AI는 거의 모든 강의명에 있어 순위를 가리므로 뺀다
  const STOPWORDS = ['AI', '및', '위한', '을', '를', '의', '과', '와', '에', '에서', '과정', '교육', '프로그램', '대상', '그리고', '나의', '더', '를위한', '들'];

  // "AI활용 블로그 만들기와 수익화 실천" → ["AI", "활용", "블로그", "만들기와", ...]. 영문과 한글이 붙어 있으면 떼고,
  // 숫자로만 된 말(2026년 같은 연도 등)은 뺀다
  function wordsOf(name) {
    return String(name || '')
      .replace(/([A-Za-z])([가-힣])/g, '$1 $2')
      .replace(/([가-힣])([A-Za-z])/g, '$1 $2')
      .split(/[^0-9A-Za-z가-힣:]+/)
      .map((w) => w.replace(/^:+|:+$/g, ''))
      .map((w) => w.replace(/(을|를|와|과|의|에)$/, (m) => (w.length > 2 ? '' : m)))
      .filter((w) => w.length >= 2 && !/^\d+(년|기|차)?$/.test(w) && STOPWORDS.indexOf(w) < 0);
  }

  // 강의명에 자주 나온 말. 한 강의에서 같은 말은 한 번만 센다. money(l)는 금액 함수
  function topWords(lectures, money, n, minCount) {
    const map = new Map();
    lectures.forEach((l) => {
      const seen = new Set();
      wordsOf(l.name).forEach((w) => {
        const key = w.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        if (!map.has(key)) map.set(key, { word: w, count: 0, money: 0, lectureIds: [] });
        const e = map.get(key);
        e.count += 1;
        e.money += money ? money(l) : 0;
        e.lectureIds.push(l.id);
      });
    });
    return [...map.values()]
      .filter((e) => e.count >= (minCount || 2))
      .sort((a, b) => b.count - a.count || b.money - a.money || a.word.localeCompare(b.word, 'ko'))
      .slice(0, n || 20);
  }

  const api = {
    normalizeClient, AUDIENCE, REGION, TOPIC, UNKNOWN, OTHER,
    audienceOf, regionOf, areaOf, topicOf, wordsOf, topWords,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LectureKeywords = api;
})(typeof window !== 'undefined' ? window : this);
