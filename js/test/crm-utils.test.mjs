import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { kstToday, daysUntil, clientsCsv } = createRequire(import.meta.url)('../crm-utils.js');

test('kstToday: 한국시간 자정에 날짜가 바뀐다', () => {
  assert.equal(kstToday(Date.UTC(2026, 10, 24, 14, 59)), '2026-11-24'); // 한국시간 23:59
  assert.equal(kstToday(Date.UTC(2026, 10, 24, 15, 0)), '2026-11-25');  // 한국시간 00:00
  assert.match(kstToday(), /^\d{4}-\d{2}-\d{2}$/);
});

test('daysUntil: 남은 날 수, 지났으면 음수, 형식이 아니면 null', () => {
  assert.equal(daysUntil('2026-11-25', '2026-11-25'), 0);
  assert.equal(daysUntil('2026-12-01', '2026-11-25'), 6);
  assert.equal(daysUntil('2026-11-20', '2026-11-25'), -5);
  assert.equal(daysUntil('2027-01-01', '2026-12-31'), 1);
  assert.equal(daysUntil('2028-03-01', '2028-02-28'), 2); // 윤년
  assert.equal(daysUntil('', '2026-11-25'), null);
  assert.equal(daysUntil(undefined, '2026-11-25'), null);
  assert.equal(daysUntil('11/25', '2026-11-25'), null);
  assert.equal(daysUntil('2026-11-25', ''), null);
});

test('clientsCsv: 머리글, 따옴표·쉼표·줄바꿈, 수식과 앞자리 0 보호', () => {
  const clients = [
    { companyName: '가나전자', status: 'contract', contactName: '김담당', contactTitle: '팀장', contactPhone: '010-1234-5678',
      contactEmail: 'kim@example.com', followUpDate: '2026-12-01', interests: ['AI 리더십', '코칭'], memo: '메모, "따옴표"\n둘째 줄' },
    { companyName: '=SUM(A1)', status: 'lead', contactPhone: '01012345678', memo: '- 항목' },
  ];
  const csv = clientsCsv(clients, {
    statusLabel: (s) => ({ contract: '계약완료', lead: '잠재고객' }[s]),
    lectureCount: (name) => (name === '가나전자' ? 3 : 0),
  });
  assert.equal(csv, [
    '회사명,상태,담당자,직책,전화번호,이메일,다음 연락일,관심 주제,강의 건수,메모',
    '가나전자,계약완료,김담당,팀장,010-1234-5678,kim@example.com,2026-12-01,"AI 리더십, 코칭",3,"메모, ""따옴표""\n둘째 줄"',
    '"\t=SUM(A1)",잠재고객,,,"\t01012345678",,,,0,"\t- 항목"',
    '',
  ].join('\r\n'));
});

test('clientsCsv: 옵션 없이도 동작하고 빈 목록은 머리글만 낸다', () => {
  assert.equal(clientsCsv([]), '회사명,상태,담당자,직책,전화번호,이메일,다음 연락일,관심 주제,강의 건수,메모\r\n');
  assert.equal(clientsCsv([{ companyName: '가', status: 'lead' }]).split('\r\n')[1], '가,lead,,,,,,,0,');
});
