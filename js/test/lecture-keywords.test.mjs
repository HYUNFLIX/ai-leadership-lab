import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const K = createRequire(import.meta.url)('../lecture-keywords.js');

test('대상: 위에 있는 묶음이 먼저 맞고, 비었으면 적지 않음', () => {
  assert.equal(K.audienceOf({ audience: '임원 및 리더 36명' }), '임원·대표');
  assert.equal(K.audienceOf({ audience: '부서장/팀장' }), '팀장·리더');
  assert.equal(K.audienceOf({ audience: 'Future Leader' }), '팀장·리더');
  assert.equal(K.audienceOf({ audience: '3직급 승진자' }), '신입·승진자');
  assert.equal(K.audienceOf({ audience: '그룹사 HRD 담당자 20명' }), 'HR·사업 담당자');
  assert.equal(K.audienceOf({ audience: '무안지역 시니어' }), '시니어·구직자·소상공인');
  assert.equal(K.audienceOf({ audience: '모든 임직원' }), '직원·실무자');
  assert.equal(K.audienceOf({ audience: '시흥' }), '기타 대상');
  assert.equal(K.audienceOf({ audience: '  ' }), '적지 않음');
});

test('지역: 온라인 먼저, 도시 이름으로 지역, 모르면 알 수 없음', () => {
  assert.equal(K.regionOf({ location: '비대면_Zoom 온라인' }), '온라인');
  assert.equal(K.regionOf({ location: '파크원 유진기업 대회의실_여의도' }), '서울');
  assert.equal(K.regionOf({ location: '한국산업인력공단 경기서부지사' }), '경기·인천');
  assert.equal(K.regionOf({ location: 'HD현대중공업 인재교육원(울산과학대학교 內)' }), '경상·부산·울산');
  assert.equal(K.regionOf({ location: '근로복지공단 인재개발원' }), '충청·대전');
  assert.equal(K.regionOf({ location: '메종 글래드 제주' }), '제주');
  assert.equal(K.regionOf({ location: '아름다운컨벤션웨딩홀' }), '알 수 없음');
  assert.equal(K.areaOf('서울'), '수도권');
  assert.equal(K.areaOf('제주'), '지방');
  assert.equal(K.areaOf('알 수 없음'), null);
});

test('주제: 리더십이 먼저, AI만 있으면 AI 실무 활용', () => {
  assert.equal(K.topicOf({ name: '부서장/팀장 AI 교육' }), '리더십');
  assert.equal(K.topicOf({ name: '업무자동화 빌더 바이브코딩' }), '바이브코딩·자동화');
  assert.equal(K.topicOf({ name: 'AI시대 업무 효율화를 위한 데이터 리터러시' }), '데이터·분석');
  assert.equal(K.topicOf({ name: 'AI 트렌드 및 실무활용법' }), 'AI 트렌드');
  assert.equal(K.topicOf({ name: '생성형 AI 업무 활용' }), 'AI 실무 활용');
  assert.equal(K.topicOf({ name: '2026년 하계 1정 자격연수 과정' }), '기타 주제');
  assert.equal(K.topicOf({ name: '\u3000' }), '기타 주제');
});

test('강의명 단어: 영문·한글을 떼고, 조사·연도·AI는 빼고, 한 강의에 한 번만', () => {
  assert.deepEqual(K.wordsOf('AI활용 블로그 만들기와 수익화 실천'), ['활용', '블로그', '만들기', '수익화', '실천']);
  assert.deepEqual(K.wordsOf('2026 AI 트렌드 및 이해와 활용'), ['트렌드', '이해', '활용']);
  const w = K.topWords([
    { id: '1', name: '블로그 블로그 수익화' },
    { id: '2', name: '블로그 만들기' },
    { id: '3', name: '수익화 실천' },
  ], () => 1, 10, 2);
  assert.deepEqual(w.map((x) => [x.word, x.count]), [['블로그', 2], ['수익화', 2]]);
  assert.deepEqual(w[0].lectureIds, ['1', '2']);
});

test('normalizeClient는 analytics에서도 같은 함수', () => {
  const A = createRequire(import.meta.url)('../lecture-analytics.js');
  assert.equal(A.normalizeClient, K.normalizeClient);
});

test('지역: "연수원"의 "수원"은 수원으로 보지 않는다', () => {
  assert.equal(K.regionOf({ location: 'KB증권 연수원' }), '알 수 없음');
  assert.equal(K.regionOf({ location: '수원시 평생학습관' }), '경기·인천');
});
