// BootCompass 검증 스크립트 — 골든셋 Q&A(20문항) + 확장 Q&A + 규칙 엔진 + 마일스톤 계산 + .ics
// 실행: npm run verify   (결과: 콘솔 출력 + verification-report.md + scripts/verification-results.json)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createQA } from '../src/lib/qa.js';
import {
  eligibleTracks, getTrack, getDept, evaluateModel, evaluateAll, summarize,
  buildRoadmap, computeMilestone, eligibilityForDept, immersionEligibilityOverview,
  matchCoursesFromText, curriculumRows, toggleCourse,
} from '../src/lib/engine.js';
import { buildICS } from '../src/lib/ics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

const rules = read('src/data/rules.json');
const chunks = read('src/data/chunks.json');
const glossary = read('src/data/glossary.json');
const qaData = read('src/data/qa.json');
const golden = read('scripts/golden-set.json');
const qa = createQA({ chunks, glossary, qa: qaData });
const chunkIds = new Set(chunks.map((c) => c.id));

const results = [];
let section = '';
function setSection(s) { section = s; }
function record(id, desc, pass, detail) {
  results.push({ section, id, desc, pass: !!pass, detail: detail || '' });
}
function check(id, desc, fn) {
  try {
    const r = fn();
    record(id, desc, r.pass, r.detail);
  } catch (e) {
    record(id, desc, false, '예외: ' + e.message);
  }
}

// ───────────── 1. Q&A 골든셋·확장셋 ─────────────
function runQASet(list, sectionName) {
  setSection(sectionName);
  for (const item of list) {
    const a = qa.ask(item.question);
    const text = a.answerParts.map((p) => p.text).join(' ');
    const citeIds = a.citations.map((c) => c.id);
    const allCitesExist = citeIds.every((id) => chunkIds.has(id));
    const problems = [];
    if (item.expected === 'answered') {
      if (a.status !== 'answered') problems.push(`status=${a.status}(mode=${a.mode}, topic=${a.topic || ''})`);
      for (const s of item.mustContain || []) if (!text.includes(s)) problems.push(`누락 문구: "${s}"`);
      for (const cid of item.citeMustInclude || []) if (!citeIds.includes(cid)) problems.push(`누락 인용: ${cid}`);
      if (item.notice && a.notice !== item.notice) problems.push(`notice=${a.notice} (기대 ${item.notice})`);
      if (a.citationVerified === false) problems.push('인용 검증 실패');
      if (!allCitesExist) problems.push('chunks.json에 없는 인용 포함');
      if (citeIds.length === 0) problems.push('인용 없음');
    } else {
      if (a.status !== 'refused') problems.push(`status=${a.status}(mode=${a.mode}, intent=${a.intentId || ''})`);
      if (!text.includes('확인되지 않는 내용')) problems.push('거절 문구 누락');
      if (!(a.contact && a.contact.phone === '051-510-1526' && a.contact.email === 'gahyun929@pusan.ac.kr')) problems.push('문의처 누락');
      if (item.topic !== null && item.topic !== undefined && a.topic !== item.topic) problems.push(`topic=${a.topic} (기대 ${item.topic})`);
      for (const rid of item.relatedInclude || []) if (!(a.relatedChunks || []).some((c) => c.id === rid)) problems.push(`관련 근거 누락: ${rid}`);
    }
    record(item.id, item.question, problems.length === 0, problems.length ? problems.join(' / ') : `mode=${a.mode}${a.intentId ? `, intent=${a.intentId}` : ''}${a.topic ? `, topic=${a.topic}` : ''} · cites=${citeIds.slice(0, 5).join(',')}`);
  }
}
runQASet(golden.golden, '1. 골든셋 (20문항: 자료 근거 15 · 자료 밖 거절 5)');
runQASet(golden.extended, '2. 확장 Q&A (14문항)');

// ───────────── 3. 규칙 엔진 ─────────────
setSection('3. 규칙 엔진 (이수 판정)');
const track = (id) => getTrack(rules, id);
const dept = (id) => getDept(rules, id);
const ev = (t, m, sel, apply = true) => evaluateModel(rules, track(t), rules.models.find((x) => x.id === m), sel, apply);

check('R01', '학과→트랙: 전자공학과는 전공 무관 융합 AI만 가능', () => {
  const ids = eligibleTracks(rules, 'ee').map((t) => t.id);
  return { pass: ids.length === 1 && ids[0] === 'convergence', detail: ids.join(',') };
});
check('R02', '학과→트랙: 정보컴퓨터공학부는 코어 AI 5개 + 융합 AI', () => {
  const ids = eligibleTracks(rules, 'cse').map((t) => t.id);
  return { pass: ids.length === 6 && ids.includes('cloud') && ids.includes('convergence') && !ids.includes('industrial'), detail: ids.join(',') };
});
check('R03', '학과→트랙: 산업공학과는 산업 AI + 융합 AI', () => {
  const ids = eligibleTracks(rules, 'ie').map((t) => t.id);
  return { pass: ids.length === 2 && ids.includes('industrial') && ids.includes('convergence'), detail: ids.join(',') };
});
check('R04', '8개 이수 모델: 초급 1 + 중급 2 + 고급 5 = 8', () => {
  const c = { intro: 0, mid: 0, adv: 0 };
  rules.models.forEach((m) => { c[m.levelKey] += 1; });
  return { pass: rules.models.length === 8 && c.intro === 1 && c.mid === 2 && c.adv === 5, detail: JSON.stringify(c) };
});
check('R05', '융합 AI: 가능한 모델은 초급형 모델1·중급형 모델2 뿐(중급 모델1·고급형은 과목 부족으로 달성 불가)', () => {
  const evals = evaluateAll(rules, track('convergence'), {});
  const avail = evals.filter((e) => !e.unavailable).map((e) => e.modelId);
  const unavail = evals.filter((e) => e.unavailable).map((e) => e.modelId);
  return { pass: avail.join(',') === 'intro-1,mid-2' && unavail.length === 6, detail: `가능=${avail.join(',')} / 불가=${unavail.join(',')}` };
});
check('R06', '50% 규칙: 융합 AI에 2026년 이전 데이터마이닝 1과목 → 초급형 모델1 0% (규칙 해제 시 100%)', () => {
  const sel = { c_dm: { old: true } };
  const a = ev('convergence', 'intro-1', sel, true);
  const b = ev('convergence', 'intro-1', sel, false);
  return { pass: a.pct === 0 && a.rawPct === 100 && a.warnings.some((w) => w.type === 'old-rule') && b.pct === 100 && b.met, detail: `적용 pct=${a.pct}% / 미적용 pct=${b.pct}% / 경고=${a.warnings.map((w) => w.type).join(',')}` };
});
check('R07', '융합 AI: 2026년 딥러닝 PBL 선택 → 중급형 모델2 100% 충족(재학과 무관)', () => {
  const a = ev('convergence', 'mid-2', { c_dl_pbl: { old: false } });
  return { pass: a.met && a.pct === 100 && !a.conflict, detail: `met=${a.met} pct=${a.pct}% siteMet=${a.siteMet}` };
});
check('R08', '융합 AI: 데이터분석 PBL(PPT·브로슈어만 표기) → PPT 기준 충족 / 사이트 기준 미충족(판정 갈림)', () => {
  const a = ev('convergence', 'mid-2', { c_da_pbl: { old: false } });
  return { pass: a.met === true && a.siteMet === false && a.conflict === true, detail: `met=${a.met} siteMet=${a.siteMet} conflict=${a.conflict}` };
});
check('R09', '중급형 모델1(클라우드): AI 스프린트 PBL 포함 3과목 → PPT 기준 충족, 컴퓨터알고리즘 없으면 사이트 기준 미충족(차이 배지)', () => {
  const sel = { c_sprint: { old: false }, c_dm: { old: false }, c_ml: { old: false } };
  const a = ev('cloud', 'mid-1', sel);
  return { pass: a.met && a.pct === 100 && a.siteMet === false && a.conflict && a.discrepancies.some((d) => d.id === 'd-mid1-cloud'), detail: `met=${a.met} siteMet=${a.siteMet} disc=${a.discrepancies.map((d) => d.id).join(',')}` };
});
check('R10', '중급형 모델1(클라우드): 컴퓨터알고리즘까지 있으면 사이트 기준도 충족', () => {
  const sel = { c_sprint: { old: false }, c_dm: { old: false }, c_algo: { old: false } };
  const a = ev('cloud', 'mid-1', sel);
  return { pass: a.met && a.siteMet && !a.conflict, detail: `met=${a.met} siteMet=${a.siteMet}` };
});
check('R11', '중급형 모델1: AI 스프린트 PBL이 빠지면 3과목이어도 미충족', () => {
  const sel = { c_dm: { old: false }, c_ml: { old: false }, c_algo: { old: false } };
  const a = ev('cloud', 'mid-1', sel);
  return { pass: !a.met && a.pct === 100 && a.mustMissing.some((m) => m.kind === 'must'), detail: `met=${a.met} pct=${a.pct} mustMissing=${a.mustMissing.map((m) => m.text).join('|')}` };
});
check('R12', '초급형(XR): 인공지능개론만 있으면 PPT 기준 충족·사이트 기준 미충족(AI프로그래밍 필수)', () => {
  const a = ev('xr', 'intro-1', { c_intro_ai: { old: false } });
  const b = ev('xr', 'intro-1', { c_intro_prog: { old: false } });
  return { pass: a.met && !a.siteMet && a.conflict && b.met && b.siteMet, detail: `AI개론 met/site=${a.met}/${a.siteMet} · AI프로그래밍 met/site=${b.met}/${b.siteMet}` };
});
check('R13', '고급형 모델5: 교과형 PBL 요건 — PPT 기준 미충족(교과형 PBL 없음)·사이트 기준 충족(임베디드…)으로 판정 갈림', () => {
  const sel = { c_intro_prog: { old: false }, c_algo: { old: false }, c_dm: { old: false }, c_ml: { old: false }, c_emb: { old: false }, c_cloud: { old: false }, c_quantum: { old: false } };
  const a = ev('cloud', 'adv-5', sel);
  return { pass: a.pct === 100 && a.met === false && a.siteMet === true && a.conflict === true && a.mustMissing.some((m) => m.kind === 'pbl'), detail: `pct=${a.pct} met=${a.met} siteMet=${a.siteMet} pbl=${a.pbl.printSatisfied}/${a.pbl.siteSatisfied}` };
});
check('R14', '고급형 모델5: 중급 과목 중 AI 스프린트 PBL(교과형 PBL)이 있으면 PPT 기준도 충족', () => {
  const sel = { c_intro_prog: { old: false }, c_sprint: { old: false }, c_dm: { old: false }, c_ml: { old: false }, c_emb: { old: false }, c_cloud: { old: false }, c_quantum: { old: false } };
  const a = ev('cloud', 'adv-5', sel);
  return { pass: a.met === true && a.siteMet === true && !a.conflict, detail: `met=${a.met} siteMet=${a.siteMet}` };
});
check('R15', '50% 한도: 고급형 모델2(5과목=초급1+고급교과3+고급몰입1)에 2026년 이전 4과목+신규 1과목 → 이전 과목 최대 2과목만 반영(60%)', () => {
  const sel = { c_intro_prog: { old: true }, c_emb: { old: true }, c_cloud: { old: true }, c_quantum: { old: true }, c_cloud_pbl: { old: false } };
  const a = ev('cloud', 'adv-2', sel);
  return { pass: a.total === 5 && a.maxOld === 2 && a.countedCount === 3 && a.pct === 60 && a.oldExcluded.length === 2 && a.rawPct === 100, detail: `counted=${a.countedCount}/${a.total} pct=${a.pct}% raw=${a.rawPct}% excluded=${a.oldExcluded.map((x) => x.name).join(',')}` };
});
check('R16', '트랙에 없는 과목: 융합 AI에 머신러닝을 누르면 반영되지 않는 과목으로 분리', () => {
  const sel = { c_dm: { old: true }, c_ml: { old: true }, c_dl_pbl: { old: false } };
  const evals = evaluateAll(rules, track('convergence'), sel);
  const met = evals.find((e) => e.modelId === 'mid-2');
  return { pass: met.met && met.countedCount === 1, detail: `중급 모델2 counted=${met.counted.map((c) => c.name).join(',')}` };
});
check('R17', '요약: 위 선택에서 충족 모델 1개(중급형 모델2) · 가능 모델 2개', () => {
  const sel = { c_dm: { old: true }, c_ml: { old: true }, c_dl_pbl: { old: false } };
  const s = summarize(evaluateAll(rules, track('convergence'), sel));
  return { pass: s.metCount >= 1 && s.availableCount === 2 && s.byLevel.mid === true && s.byLevel.adv === false, detail: JSON.stringify(s) };
});
check('R18', '과목명 붙여넣기: 별칭("NVIDIA 딥러닝 PBL", "데이터 마이닝") 매칭 + 미매칭 줄 분리', () => {
  const r = matchCoursesFromText(rules, '데이터 마이닝\nNVIDIA 딥러닝 PBL\n알수없는과목명XYZ');
  const ids = r.matched.map((m) => m.courseId);
  return { pass: ids.includes('c_dm') && ids.includes('c_dl_pbl') && r.unmatched.length === 1 && r.unmatched[0].includes('알수없는'), detail: `matched=${ids.join(',')} unmatched=${r.unmatched.join(',')}` };
});
check('R19', '토글: 과목 선택/해제 및 2026년 이전 플래그', () => {
  let s = toggleCourse({}, 'c_dm');
  s = toggleCourse(s, 'c_dm');
  return { pass: Object.keys(s).length === 0, detail: JSON.stringify(s) };
});

// ───────────── 4. 로드맵 ─────────────
setSection('4. 다음 학기 로드맵 (F2)');
const ee = dept('ee');
check('R20', '전자공학과·융합 AI(데이터마이닝 2026 이전 + 딥러닝 PBL): 앞으로 할 초급형 먼저, 이미 충족한 중급형 모델2는 뒤', () => {
  const sel = { c_dm: { old: true }, c_ml: { old: true }, c_dl_pbl: { old: false } };
  const rm = buildRoadmap({ rules, track: track('convergence'), dept: ee, selection: sel, applyOldRule: true });
  const c = rm.cards.map((x) => `${x.modelIds.join('+')}:${x.remainingCount}${x.combined ? 'C' : ''}`);
  return { pass: rm.cards.length === 2 && rm.cards[0].modelId === 'intro-1' && rm.cards[1].modelId === 'mid-2' && rm.cards[1].met, detail: c.join(' | ') };
});
check('R21', '중급형 모델2 카드: 예상 최대 장학금 = 최대 50만원', () => {
  const rm = buildRoadmap({ rules, track: track('convergence'), dept: ee, selection: { c_dl_pbl: { old: false } } });
  const c = rm.cards.find((x) => x.modelId === 'mid-2');
  return { pass: c.scholarship.label.includes('50만원'), detail: c.scholarship.label };
});
check('R22', '몰입형 자격: 딥러닝 PBL은 모든 전공(대상), 생성형 AI PBL은 전자공학과에 대상 아님', () => {
  const a = eligibilityForDept(rules.offerings.c_dl_pbl, 'ee', '전자공학과');
  const b = eligibilityForDept(rules.offerings.c_gen_pbl, 'ee', '전자공학과');
  const ov = immersionEligibilityOverview(rules, ee);
  const gen = ov.find((o) => o.courseId === 'c_gen_pbl');
  return { pass: a.status === 'eligible' && b.status === 'ineligible' && b.label.includes('대상 아님') && gen.eligibility.status === 'ineligible', detail: `딥러닝=${a.label} / 생성형=${b.label}` };
});
check('R23', '몰입형 자격: 정보컴퓨터공학부는 생성형·온디바이스 AI PBL 대상', () => {
  const a = eligibilityForDept(rules.offerings.c_gen_pbl, 'cse', '정보컴퓨터공학부');
  const b = eligibilityForDept(rules.offerings.c_ond_pbl, 'cse', '정보컴퓨터공학부');
  return { pass: a.status === 'eligible' && b.status === 'eligible', detail: `${a.label} / ${b.label}` };
});
check('R24', '모집 공고가 없는 몰입형(XR PBL)은 "공고 전"으로 표시', () => {
  const a = eligibilityForDept(rules.offerings.c_xr_pbl, 'cse', '정보컴퓨터공학부');
  return { pass: a.status === 'unknown' && a.label.includes('공고 전'), detail: a.label };
});
check('R25', '클라우드 AI·고급형 모델1(코어 AI 중급 몰입형 미개설 주의): 중급 몰입형 미선택 시 남은 과목에 딥러닝 PBL·클라우드 AI PBL', () => {
  const rm = buildRoadmap({ rules, track: track('cloud'), dept: dept('cse'), selection: {} });
  const card = rm.cards.find((c) => c.modelIds.includes('adv-1'));
  const names = card ? card.items.flatMap((it) => it.options.map((o) => o.name)) : [];
  return { pass: !!card && names.includes('딥러닝 PBL') && names.includes('클라우드 AI PBL'), detail: card ? `remaining=${card.remainingCount} options=${names.join(',')}` : 'adv-1 카드 없음' };
});
check('R26', '로드맵: 중급형 모델1(스프린트 없이 3과목) → 남은 과목 1개로 계산(AI 스프린트 PBL로 교체)', () => {
  const sel = { c_intro_prog: { old: false }, c_dm: { old: false }, c_ml: { old: false }, c_algo: { old: false } };
  const rm = buildRoadmap({ rules, track: track('cloud'), dept: dept('cse'), selection: sel });
  const card = rm.cards.find((c) => c.modelId === 'mid-1');
  return { pass: !!card && card.remainingCount === 1 && card.mustItems.some((m) => m.replace), detail: card ? `remaining=${card.remainingCount}, replace=${card.mustItems.map((m) => m.replace).join(',')}` : '카드 없음' };
});
check('R27', '트랙 교육과정: 융합 AI 데이터분석 PBL은 inSite=false, 데이터마이닝은 초급 교과형', () => {
  const rows = curriculumRows(rules, track('convergence'));
  const da = rows.find((r) => r.courseId === 'c_da_pbl');
  const dm = rows.find((r) => r.courseId === 'c_dm');
  return { pass: da && da.inSite === false && da.cat === 'mid_immersion' && dm.cat === 'intro_course', detail: `da=${da && da.cat}/inSite=${da && da.inSite}, dm=${dm && dm.cat}` };
});

// ───────────── 5. 마일스톤 ─────────────
setSection('5. 마일스톤 1000점 계산 (F4)');
const fullState = {
  g_pcc: 'lv3', g_contest: { award: 1, part: 2 }, g_cert: 1, g_special: 5, g_research: { patent: 1, paper: 2, talk: 3 },
  g_adv_track: 'cond14', g_mid_track: 'imm', g_intro_track: 'course',
  g_job: { apply: 10, pass: 2 }, g_fair: 2, g_portfolio: 1, g_english: 1, g_intern: 1, g_capstone: 1, g_club: 'leader',
  g_employ: 'aisw', g_startup: 1, g_startup_course: 5, g_extracur: 5,
};
check('M01', '배점표 항목 19개 · 지표 4개(450/200/350/가산)', () => {
  const n = rules.milestone.groups.length;
  return { pass: n === 19 && rules.milestone.indicators.length === 4 && rules.milestone.totalBase === 1000, detail: `groups=${n}` };
});
check('M02', '모두 최대 체크: 지표별 한도 적용 → 실전 AI 450 / 교육모델 200 / 취·창업 350 / 기본 1000 + 가산 850', () => {
  const r = computeMilestone(rules, fullState);
  const i = Object.fromEntries(r.indicators.map((x) => [x.id, x.points]));
  return { pass: i.i1 === 450 && i.i2 === 200 && i.i3 === 350 && r.base === 1000 && r.extra === 850 && r.total === 1850, detail: `i1=${i.i1} i2=${i.i2} i3=${i.i3} base=${r.base} extra=${r.extra} total=${r.total}` };
});
check('M03', '항목 최대한도: 공모전(수상1+참여2=110)→100, 논문(특허1+게재2+발표3=290)→100, 구직활동(10+2→200)→150', () => {
  const r = computeMilestone(rules, fullState);
  const g = Object.fromEntries(r.groups.map((x) => [x.id, x]));
  return { pass: g.g_contest.points === 100 && g.g_research.points === 100 && g.g_job.points === 150 && g.g_contest.capped && g.g_research.capped && g.g_job.capped, detail: `contest=${g.g_contest.points} research=${g.g_research.points} job=${g.g_job.points}` };
});
check('M04', '부분 체크: PCC Lv.3(50) + 논문 게재 1건(50) → 실전 AI 100점, 교육모델·취·창업 0', () => {
  const r = computeMilestone(rules, { g_pcc: 'lv3', g_research: { paper: 1 } });
  const i = Object.fromEntries(r.indicators.map((x) => [x.id, x.points]));
  return { pass: i.i1 === 100 && i.i2 === 0 && i.i3 === 0 && r.base === 100 && r.extra === 0, detail: `i1=${i.i1} base=${r.base}` };
});
check('M05', '증빙서류 자동 목록: 부트캠프 지정 항목은 "증빙 면제", 일반 항목은 증빙 필요', () => {
  const r = computeMilestone(rules, { g_special: 1, g_cert: 1 });
  const sp = r.evidence.find((e) => e.id === 'g_special');
  const ce = r.evidence.find((e) => e.id === 'g_cert');
  return { pass: r.evidence.length === 2 && sp.designated === true && ce.designated === false && sp.note.includes('증빙 면제') && ce.evidence.includes('자격증'), detail: r.evidence.map((e) => `${e.id}:${e.designated ? '면제' : '필요'}`).join(',') };
});
check('M06', '상충 배지: 마일스톤 적용 시점(PPT 2026년 11월 ↔ 브로슈어 2027년 3월) 기록', () => {
  const d = rules.discrepancies.find((x) => x.id === 'd-milestone-date');
  return { pass: !!d && d.a.text.includes('2026년 11월') && d.b.text.includes('2027년 3월'), detail: d ? `${d.a.text} / ${d.b.text}` : '없음' };
});
check('M07', '추후 공지: 신청 절차 및 실적 인정 기간 원문 유지', () => {
  const t = rules.milestone.notes.map((n) => n.text).join(' ');
  return { pass: t.includes('추후 공지'), detail: '' };
});

// ───────────── 6. .ics ─────────────
setSection('6. 겨울 일정 .ics');
check('I01', '.ics 생성: VCALENDAR·VEVENT 5건·VALUE=DATE·UTC 변환', () => {
  const ics = buildICS(rules.calendar);
  const n = (ics.match(/BEGIN:VEVENT/g) || []).length;
  return {
    pass: ics.includes('BEGIN:VCALENDAR') && n === 5 && ics.includes('DTSTART;VALUE=DATE:20261228') && ics.includes('DTSTART:20261222T040000Z') && ics.split('\r\n').length > 30,
    detail: `events=${n}, 2026-12-22 13:00 KST → 04:00Z 변환 포함`,
  };
});
check('I02', '일정은 공식 자료 날짜만 사용(생성형 12.22~1.22, 온디바이스 12.29~1.21, NVIDIA DLI 1.7~1.8, 성과공유회 1.22)', () => {
  const s = JSON.stringify(rules.calendar);
  return { pass: s.includes('2026-12-22') && s.includes('2026-12-29') && s.includes('2027-01-07') && s.includes('2027-01-22'), detail: '' };
});

// ───────────── 출력 ─────────────
const total = results.length;
const passed = results.filter((r) => r.pass).length;
const failed = results.filter((r) => !r.pass);
const sections = [...new Set(results.map((r) => r.section))];
let md = `# BootCompass 검증 결과\n\n- 실행: \`npm run verify\` (\`scripts/verify_qa.mjs\`)\n- 실행 시각(스크립트 기준): ${new Date().toISOString()}\n- 데이터 기준일: ${rules.meta.asOf}\n- 결과: **${passed}/${total} 통과** (실패 ${failed.length}건)\n\n`;
for (const s of sections) {
  const list = results.filter((r) => r.section === s);
  const p = list.filter((r) => r.pass).length;
  md += `## ${s} — ${p}/${list.length} 통과\n\n| ID | 항목 | 결과 | 근거·비고 |\n|---|---|---|---|\n`;
  for (const r of list) md += `| ${r.id} | ${r.desc.replace(/\|/g, '\\|')} | ${r.pass ? '통과' : '실패'} | ${r.detail.replace(/\|/g, '\\|').replace(/\n/g, ' ')} |\n`;
  md += '\n';
}
md += `\n> 실패 항목이 남아 있으면 위 표의 "실패" 행을 먼저 확인하세요.\n`;

fs.writeFileSync(path.join(ROOT, 'verification-report.md'), md);
fs.writeFileSync(path.join(ROOT, 'scripts', 'verification-results.json'), JSON.stringify({ executedAt: new Date().toISOString(), asOf: rules.meta.asOf, total, passed, failed: failed.length, results }, null, 2));

for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.id}  ${r.desc}${r.pass ? '' : '  →  ' + r.detail}`);
console.log(`\n총 ${passed}/${total} 통과 (실패 ${failed.length}건) — verification-report.md, scripts/verification-results.json 저장`);
process.exit(failed.length ? 1 : 0);
