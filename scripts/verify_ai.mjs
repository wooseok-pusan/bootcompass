// AI 서버 흐름 검증 — 실제 AI 대신 가짜 응답을 넣어, 틀린 AI 출력이 걸러지는지 확인한다.
// 실제 모델의 답변 품질은 npm run eval:ai로 따로 잰다.
process.env.GEMINI_API_KEY = 'test-key';
process.env.UPSTASH_REDIS_REST_URL = 'https://redis.test';
process.env.UPSTASH_REDIS_REST_TOKEN = 't';
process.env.ADMIN_KEY = 'secret-key';
console.error = () => {};
let queue = [];
let sent = [];
let redis = [];
globalThis.fetch = async (url, opt) => {
  const body = JSON.parse(opt.body);
  if (String(url).startsWith('https://redis.test')) {
    const out = body.map(([cmd, , v]) => { if (cmd === 'LPUSH') { redis.unshift(v); return { result: 1 }; } return { result: cmd === 'LRANGE' ? redis : 'OK' }; });
    return new Response(JSON.stringify(out));
  }
  sent.push({ url: String(url), body: opt.body });
  const next = queue.shift();
  if (next === undefined || next instanceof Error) return new Response('x', { status: 500 });
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof next === 'string' ? next : JSON.stringify(next) }] } }] }));
};
const { answerWithAi } = await import('../api/_assistant.js');
const { default: ask } = await import('../api/ask.js');
const { default: insights } = await import('../api/insights.js');
const now = new Date('2026-12-22T12:00:00+09:00');
const run = (question, replies, extra = {}) => { queue = replies; sent = []; return answerWithAi({ question, now, ...extra }); };
const call = async (fn, req) => { const r = { h: {}, setHeader() {}, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; } }; await fn({ headers: {}, ...req }, r); return r; };
const Q = (searchQuery) => ({ kind: 'question', courses: [], searchQuery });
let bad = 0; let n = 0;
const ok = (name, pass, detail = '') => { n += 1; if (!pass) bad += 1; console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${pass ? '' : `  → ${detail}`}`); };

let a = await run('전자과 3학년이고 작년에 데마 들었어. 뭐 들어?', [{ kind: 'plan', deptId: 'ee', grade: 3, courses: [{ id: 'c_dm', year: 2025 }], searchQuery: '' }, { text: '중급형부터 노려 보세요. 딥러닝 PBL 모집 공고를 확인하시면 됩니다.' }]);
ok('줄임말도 AI 추출값으로 규칙 엔진이 판정', a.kind === 'plan' && a.plan.trackId === 'convergence' && a.plan.named[0].old && !!a.explanation, JSON.stringify(a).slice(0, 300));
a = await run('전자과 뭐 들어?', [{ kind: 'plan', deptId: 'ee', courses: [{ id: 'c_fake', year: 2025 }], trackId: 'hack', searchQuery: '' }, { text: '장학금 300만원을 받을 수 있습니다.' }]);
ok('없는 과목·트랙은 버리고, 근거 없는 숫자가 든 설명은 숨김', a.plan.named.length === 0 && a.explanation === null, a.explanation);
a = await run('전자과 뭐 들어?', [{ kind: 'plan', deptId: 'ee', courses: [], searchQuery: '' }, { text: '블록체인부터 들으세요. 컴퓨터그래픽스도 좋습니다.' }]);
ok('진단 결과에 없는 과목을 권하는 설명은 숨김', a.explanation === null, a.explanation);
a = await run('인턴 하면 몇 점이야', [Q('현장실습 인턴십 배점'), { answerable: true, sentences: [{ text: '기업 현장실습(인턴십)은 50점입니다.', cites: ['ppt-19-4'] }] }]);
ok('근거가 맞는 AI 답변은 사용', a.mode === 'ai' && a.citations[0].id === 'ppt-19-4', a.mode);
a = await run('인턴 하면 몇 점이야', [Q('인턴십 배점'), { answerable: true, sentences: [{ text: '인턴십은 777점입니다.', cites: ['ppt-19-4'] }] }]);
ok('근거에 없는 숫자를 쓴 AI 답변은 폐기하고 검색 결과 사용', a.ai === 'fallback' && !JSON.stringify(a.answerParts).includes('777'), a.mode);
a = await run('인턴 하면 몇 점이야', [Q('인턴십 배점'), { answerable: true, sentences: [{ text: '좋은 제도입니다.', cites: ['made-up'] }] }]);
ok('없는 출처를 단 AI 답변은 폐기', a.ai === 'fallback', a.mode);
a = await run('나 경력직인데 이거 의미 있어?', [Q('부트캠프 대상 재학생'), { answerable: true, sentences: [{ text: '부트캠프 대상은 재학생입니다.', cites: ['ppt-3-1'] }] }]);
ok('검색 엔진이 거절한 질문도 AI가 다시 검토', sent.length === 2 && a.status === 'answered', `${sent.length} ${a.status}`);
a = await run('국가장학금이랑 같이 받아도 돼?', [Q('국가장학금 중복'), { answerable: false, sentences: [] }]);
ok('AI가 근거 없다고 하면 거절하고 문의처 안내', a.status === 'refused' && !!a.contact.phone, a.status);
a = await run('융합 AI 트랙 주차 지원돼?', [Q('주차'), { answerable: false, sentences: [] }]);
ok('융합 AI 질문은 융합AI팀으로 연결', a.contact.phone === '051-510-3529', a.contact.phone);
a = await run('컴공인데 뭐부터 들어?', [new Error('down')]);
ok('AI 장애 시 규칙 엔진 결과로 계속 동작', a.ai === 'fallback' && a.kind === 'plan', a.ai);
a = await run('내 학번 202412345 번호 010-1234-5678 메일 a@b.com 인턴 점수', [Q('인턴 점수'), { answerable: false, sentences: [] }]);
ok('학번·전화·이메일은 가린 뒤 AI로 전송', !/202412345|1234-5678|a@b\.com/.test(sent.map((s) => s.body).join('')), '');
ok('API 키는 주소에 넣지 않음', sent.every((s) => !s.url.includes('test-key')));

queue = [Q('주차'), { answerable: false, sentences: [] }];
let r = await call(ask, { method: 'POST', body: JSON.stringify({ question: '주차 지원돼? 학번 202412345' }) });
ok('답하지 못한 질문은 번호를 가려 저장', r.code === 200 && r.body.logged && redis.length === 1 && !redis[0].includes('202412345'), JSON.stringify(redis));
r = await call(insights, { method: 'GET', headers: { 'x-admin-key': 'wrong' } });
ok('열람 키가 틀리면 질문 목록 차단', r.code === 401, r.code);
r = await call(insights, { method: 'GET', headers: { 'x-admin-key': 'secret-key' } });
ok('열람 키가 맞으면 목록 표시', r.code === 200 && r.body.items.length === 1, r.code);
r = await call(ask, { method: 'POST', body: '{bad' });
ok('잘못된 요청은 400', r.code === 400, r.code);
for (let i = 0; i < 25; i += 1) { queue = []; r = await call(ask, { method: 'POST', headers: { 'x-forwarded-for': '9.9.9.9' }, body: '{"question":"x"}' }); }
ok('같은 곳에서 1분 20회를 넘으면 429', r.code === 429, r.code);
console.log(`\nAI 흐름 ${n - bad}/${n} 통과`);
process.exit(bad ? 1 : 0);
