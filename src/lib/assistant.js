// 상황 이해 → 규칙 판정 — 순수 함수(브라우저·서버·Node 공용).
// 역할 분담: AI(또는 아래의 기본 해석기)는 문장에서 학과·학년·과목만 뽑고, 이수 판정은 항상 engine.js가 한다.
import {
  buildRoadmap, compact, courseIndex, curriculumRows, eligibleTracks, evaluateAll, getDept, getTrack,
  LEVEL_WEIGHT, unreflectedSelections,
} from './engine.js';

export const LEVEL_NAME = { intro: '초급형', mid: '중급형', adv: '고급형' };
const PROGRAM_START_YEAR = 2026; // '2026년 이전' 수강 50% 규칙의 기준 연도

export function kstYear(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).getUTCFullYear();
}

// 학생들이 쓰는 표기 → 자료에 쓰인 표기
export function normalizeQuestion(text) {
  return String(text || '')
    .replace(/피비엘/g, ' PBL')
    .replace(/코테/g, '코딩테스트')
    .replace(/\s+/g, ' ')
    .trim();
}

// 외부 전송·저장 전에 연락처·학번으로 보이는 값을 가린다
export function maskPersonal(text) {
  return String(text || '')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[이메일]')
    .replace(/01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/g, '[전화번호]')
    .replace(/\d{7,}/g, '[번호]');
}

// ─────────── 문의처 ───────────
const CONTACT_RULES = [
  { re: /산업\s*ai|산업공학|제조|공모전/i, phone: '051-510-1526', tracks: ['industrial'] },
  { re: /융합\s*ai|생성형|xr|공간컴퓨팅|온디바이스|딥러닝\s*pbl|데이터분석\s*pbl/i, phone: '051-510-3529', tracks: ['convergence', 'genai', 'xr'], exclude: /보안/ },
  { re: /코어\s*ai|클라우드|피지컬|보안/i, phone: '051-510-3526', tracks: ['cloud', 'physical', 'security'] },
];
export function contactFor(rules, { text = '', trackId = null } = {}) {
  const byText = CONTACT_RULES.find((r) => r.re.test(text) && !(r.exclude && r.exclude.test(text)));
  const rule = byText || CONTACT_RULES.find((r) => trackId && r.tracks.includes(trackId));
  const c = rules.contacts.find((x) => x.phone === (rule ? rule.phone : rules.meta.primaryContact.phone));
  return { team: c.team, phone: c.phone, email: c.email };
}

// ─────────── 기본 해석기(AI를 쓸 수 없을 때) ───────────
const DEPT_PATTERNS = [
  { id: 'cse', re: /정보컴퓨터(공학부|공학과|공학전공)?|정컴|컴퓨터공학(부|과|전공)?|컴공(과)?/ },
  { id: 'ai', re: /인공지능\s*(전공|학과|학부)|ai\s*전공/i },
  { id: 'ie', re: /산업공학(과|부|전공)?|산공(과)?/ },
  { id: 'ee', re: /전자공학(과|부|전공)?|전자(전기)?(과|공)/ },
];
const NOT_DEPT = /^(비|타|복수|부|다|주|무슨|어떤|다른|우리|같은|모든|제|내|이|각)?(전공|학과|학부)$/;

function parseDept(text) {
  for (const p of DEPT_PATTERNS) {
    const m = text.match(p.re);
    if (m) return { deptId: p.id, deptRaw: null };
  }
  for (const m of text.matchAll(/([가-힣]{1,14}?(?:공학과|공학부|교육과|학과|학부|전공))(?![가-힣]*자)/g)) {
    if (!NOT_DEPT.test(m[1]) && !/복수전공|부전공|비전공/.test(m[1])) return { deptId: 'other', deptRaw: m[1] };
  }
  return { deptId: null, deptRaw: null };
}

const TRACK_PATTERNS = [
  ['cloud', /클라우드/], ['physical', /피지컬/], ['genai', /생성형/], ['xr', /xr|공간컴퓨팅/i],
  ['security', /보안/], ['industrial', /산업\s*ai/i], ['convergence', /융합\s*(ai|트랙)/i],
];

function timeTokens(text, year) {
  const out = [];
  const add = (re, fn) => { for (const m of text.matchAll(re)) out.push({ at: m.index, end: m.index + m[0].length, year: fn(m) }); };
  add(/(20\d{2})\s*년?(\s*(이전|전)(에|부터)?)?/g, (m) => Number(m[1]) - (m[3] ? 1 : 0));
  add(/재작년/g, () => year - 2);
  add(/(?<!재)작년|지난해/g, () => year - 1);
  add(/올해|금년|이번\s*(학기|여름|겨울|방학)/g, () => year);
  add(/예전에|옛날에|오래\s*전/g, () => PROGRAM_START_YEAR - 1);
  return out.sort((a, b) => a.at - b.at);
}

const EXTRA_ALIASES = { c_sprint: ['스프린트PBL', '스프린트'], c_conv_ai: ['지역사회문제해결'], c_algo: ['알고리즘'] };

// 문장 속 과목명을 긴 이름부터 찾아 위치와 함께 돌려준다(공백 무시)
function findCourses(rules, text) {
  const chars = [];
  const map = [];
  [...text.toLowerCase()].forEach((ch, i) => { if (!/[\s·\-_/()]/.test(ch)) { chars.push(ch); map.push(i); } });
  let hay = chars.join('');
  const names = rules.courses.flatMap((c) => [c.name, ...(c.aliases || []), ...(EXTRA_ALIASES[c.id] || [])].map((n) => ({ id: c.id, key: compact(n) })))
    .sort((a, b) => b.key.length - a.key.length);
  const found = [];
  for (const n of names) {
    let i = hay.indexOf(n.key);
    while (i >= 0) {
      found.push({ id: n.id, at: map[i], end: map[i + n.key.length - 1] + 1 });
      hay = hay.slice(0, i) + '\u0000'.repeat(n.key.length) + hay.slice(i + n.key.length);
      i = hay.indexOf(n.key);
    }
  }
  return found.sort((a, b) => a.at - b.at);
}

const TAKEN = /들었|들은|들어서|수강했|수강한|이수했|이수한|수료했|수료한|마쳤|마친|끝냈|했(어|고|는데|습니다|어요|음)|통과/;
const NOT_TAKEN = /(안|못|아직)\s*(들었|들은|했)|듣지\s*(않|못)|예정|들으려|들을|듣고\s*싶|들어야|신청하|들어도/;
const ADVICE = /뭐부터|뭘|뭐\s*(를\s*)?(들|해|부터)|무엇을|추천|이제|다음|남(은|았)|가능|어떤\s*트랙|무슨\s*트랙|찍고|목표|하고\s*싶|받을\s*수|될까|되나|돼|된\s*거|계획|어떻게\s*해|인정/;
const TOPIC = /마일스톤|마일리지|장학|서류|점수|몇\s*점|연락처|문의|전화|이메일|신청|모집|일정|언제|자격(?!.*트랙)|수업료|등록금|공모전|수료증|학점/;

export function interpretLocal(rules, rawText, { now = new Date(), pending = false } = {}) {
  const text = normalizeQuestion(rawText);
  const year = kstYear(now);
  const hits = findCourses(rules, text);
  let masked = text;
  for (const h of hits) masked = masked.slice(0, h.at) + ' '.repeat(h.end - h.at) + masked.slice(h.end);

  const { deptId, deptRaw } = parseDept(masked);
  const gm = masked.match(/([1-4])\s*학년/);
  const times = timeTokens(masked, year);
  const courses = [];
  hits.forEach((h, i) => {
    const nextAt = hits[i + 1] ? hits[i + 1].at : masked.length;
    const own = masked.slice(h.end, nextAt);                 // 이 과목 바로 뒤 문맥
    const after = masked.slice(h.end);
    const before = masked.slice(Math.max(0, h.at - 12), h.at);
    const cue = after.match(TAKEN);
    const neg = after.match(NOT_TAKEN);
    const taken = (cue && !(neg && neg.index <= cue.index)) || /(들은|수강한|이수한)\s*$/.test(before);
    if (!taken || (own.match(NOT_TAKEN) && !own.match(TAKEN))) return;
    const prev = times.filter((t) => t.end <= h.at).pop();
    // "AI프로그래밍은 작년에 들었어"처럼 과목과 '들었어' 사이의 시기가 우선, 없으면 바로 앞의 시기
    const next = times.find((t) => t.at >= h.end && t.at < nextAt && !TAKEN.test(masked.slice(h.end, t.at)));
    const t = next || prev;
    if (!courses.some((c) => c.id === h.id)) courses.push({ id: h.id, year: t ? t.year : null });
  });

  const trackHit = TRACK_PATTERNS.find(([, re]) => re.test(masked));
  // "초급은 들었고"처럼 이미 끝낸 단계를 말한 것은 목표로 보지 않는다
  const wants = (lv) => new RegExp(`${lv}(?!형?\\s*(은|으로|과목))`).test(masked);
  const goal = wants('고급') ? 'adv' : wants('중급') ? 'mid' : wants('초급') ? 'intro' : null;
  const situation = { deptId, deptRaw, grade: gm ? Number(gm[1]) : null, trackId: trackHit ? trackHit[0] : null, goal, courses };

  const multiMajor = /복수\s*전공|부\s*전공|다전공|복전/.test(masked);
  const topical = TOPIC.test(masked);
  const isPlan = !multiMajor && (
    (courses.length > 0 && !topical)
    || (!!deptId && !topical && (ADVICE.test(masked) || !!gm))
    || (pending && !!deptId)
  );
  // "그럼 이제 뭐 들어?" — 앞에서 말한 상황이 있을 때만 이어서 진단한다
  const followUp = !isPlan && !topical && !multiMajor && /뭐\s*(를\s*)?(들|해)|뭘\s*(들|해)|다음엔|남은\s*과목/.test(masked);
  return { kind: isPlan ? 'plan' : 'question', followUp, situation, searchQuery: text };
}

// ─────────── AI 추출값 검증: 허용 목록에 없는 값은 버린다 ───────────
export function sanitizeSituation(rules, raw, now = new Date()) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const ids = new Set(rules.courses.map((c) => c.id));
  const year = kstYear(now);
  const seen = new Set();
  const courses = (Array.isArray(o.courses) ? o.courses : [])
    .filter((c) => c && ids.has(c.id) && !seen.has(c.id) && seen.add(c.id))
    .map((c) => ({ id: c.id, year: Number.isInteger(c.year) && c.year >= 2000 && c.year <= year ? c.year : null }));
  return {
    deptId: getDept(rules, o.deptId) ? o.deptId : null,
    deptRaw: o.deptId === 'other' && typeof o.deptRaw === 'string' ? o.deptRaw.replace(/[^가-힣A-Za-z·\s]/g, '').slice(0, 20) || null : null,
    grade: [1, 2, 3, 4].includes(o.grade) ? o.grade : null,
    trackId: getTrack(rules, o.trackId) ? o.trackId : null,
    goal: ['intro', 'mid', 'adv'].includes(o.goal) ? o.goal : null,
    courses,
  };
}

// 앞에서 말한 상황 + 이번 문장. 학과가 바뀌면 트랙은 다시 고른다.
export function mergeSituation(prev, next) {
  if (!prev) return next;
  const deptChanged = next.deptId && next.deptId !== prev.deptId;
  const byId = new Map((prev.courses || []).map((c) => [c.id, c]));
  for (const c of next.courses) byId.set(c.id, c.year === null && byId.has(c.id) ? byId.get(c.id) : c);
  return {
    deptId: next.deptId || prev.deptId,
    deptRaw: next.deptId ? next.deptRaw : prev.deptRaw,
    grade: next.grade || prev.grade,
    trackId: next.trackId || (deptChanged ? null : prev.trackId),
    goal: next.goal || null,
    courses: [...byId.values()],
  };
}

export function toSelection(situation) {
  const sel = {};
  for (const c of situation.courses) sel[c.id] = { old: c.year !== null && c.year < PROGRAM_START_YEAR };
  return sel;
}

export function deptLabel(rules, s) {
  if (!s.deptId) return null;
  if (s.deptId === 'other') return s.deptRaw || '기타 학과';
  return getDept(rules, s.deptId).name;
}

// 받침에 맞는 '은/는' (영문 약어 PBL은 '은')
const eun = (w) => {
  const c = String(w).replace(/[^가-힣A-Za-z]/g, '').slice(-1);
  if (/[가-힣]/.test(c)) return `${w}${(c.charCodeAt(0) - 0xac00) % 28 ? '은' : '는'}`;
  return `${w}${/[LMNR]/i.test(c) ? '은' : '는'}`;
};
const uniq = (a) => [...new Set(a.filter(Boolean))];

function gradeNote(rules, courseId, grade) {
  const g = rules.offerings[courseId]?.eligibility?.grades;
  if (!grade || !g || g.includes(grade)) return null;
  return `최근 모집은 ${g[0]}~${g[g.length - 1]}학년 대상`;
}

/** 상황 → 진단 결과(판정은 전부 규칙 엔진). 학과를 모르면 need_dept를 돌려준다. */
export function buildPlan(rules, situation) {
  const idx = courseIndex(rules);
  const selection = toSelection(situation);
  const named = situation.courses.map((c) => ({ ...c, name: idx.get(c.id).name, old: selection[c.id].old }));
  const oldNames = named.filter((c) => c.old).map((c) => c.name);

  if (!situation.deptId) {
    const steps = named.map((c) => {
      const tracks = rules.tracks.filter((t) => t.curriculum.some((r) => r.courseId === c.id)).map((t) => t.name);
      return { title: c.name, detail: tracks.length ? `반영되는 트랙: ${tracks.join(', ')}` : '이수체계도에 있는 과목이 아닙니다', options: [] };
    });
    return {
      type: 'need_dept', situation, named, selection,
      headline: '학과를 알려 주시면 이수 가능한 트랙과 남은 과목을 계산해 드립니다.',
      steps,
      cautions: oldNames.length ? [{ kind: 'old', text: `${eun(oldNames.join(', '))} 2026년 이전 수강이라 '이수조건의 50% 이내로만 인정' 규칙이 적용됩니다.`, refs: ['ppt-14-3', 'broc-11-1'] }] : [],
      refs: uniq(['ppt-13-1', named.length ? 'ppt-13-3' : null]),
      contact: contactFor(rules, {}),
    };
  }

  const dept = { ...getDept(rules, situation.deptId), name: deptLabel(rules, situation) };
  const eligible = eligibleTracks(rules, dept.id);
  const asked = situation.trackId ? getTrack(rules, situation.trackId) : null;
  const askedOk = asked && eligible.some((t) => t.id === asked.id);
  const reflected = (t) => t.curriculum.filter((r) => selection[r.courseId]).length;
  const track = askedOk ? asked : [...eligible].sort((a, b) => reflected(b) - reflected(a))[0];
  const goal = situation.goal;

  const evals = evaluateAll(rules, track, selection, true);
  const lenient = evaluateAll(rules, track, selection, false);
  const cards = buildRoadmap({ rules, track, dept, selection, applyOldRule: true, limit: 8 }).cards.filter((c) => !c.combined);
  const met = evals.filter((e) => e.met).sort((a, b) => LEVEL_WEIGHT[b.levelKey] - LEVEL_WEIGHT[a.levelKey]);
  const metLevels = uniq(['intro', 'mid', 'adv'].map((k) => (met.some((e) => e.levelKey === k) ? LEVEL_NAME[k] : null)));
  const topMet = met[0] || null;

  let target = null;
  let headline;
  const goalAvailable = goal ? evals.some((e) => e.levelKey === goal && !e.unavailable) : true;
  const goalMet = goal ? met.find((e) => e.levelKey === goal) : null;
  if (goal && !goalAvailable) {
    headline = `${dept.name}에서 선택할 수 있는 ${track.name} 트랙에는 필요한 과목이 부족해 ${LEVEL_NAME[goal]}은 이수할 수 없습니다.`;
    if (eligible.length > 1) headline = `${track.name} 트랙에서는 필요한 과목이 부족해 ${LEVEL_NAME[goal]}은 이수할 수 없습니다.`;
    target = cards.find((c) => !c.met) || null;
  } else if (goalMet) {
    headline = `말씀하신 과목으로 ${track.name} 트랙 ${LEVEL_NAME[goal]} 조건을 충족한 것으로 계산됩니다.`;
    target = cards.find((c) => !c.met && LEVEL_WEIGHT[c.levelKey] > LEVEL_WEIGHT[goal]) || null;
  } else {
    const above = topMet && !goal ? LEVEL_WEIGHT[topMet.levelKey] : 0;
    target = cards.find((c) => !c.met && (goal ? c.levelKey === goal : LEVEL_WEIGHT[c.levelKey] > above)) || null;
    if (topMet && !goal) {
      headline = `${track.name} 트랙 ${metLevels.join('·')} 조건을 충족한 것으로 계산됩니다.${target ? ` 다음 단계인 ${target.level}까지 ${target.remainingCount}과목 남았습니다.` : ' 이 트랙에서 더 높은 단계는 없습니다.'}`;
    } else if (target) {
      headline = `${track.name} 트랙에서 ${goal ? '' : '가장 빨리 이룰 수 있는 목표는 '}${target.level}${goal ? '까지' : '이고,'} ${target.remainingCount}과목 남았습니다.`;
    } else {
      headline = `${track.name} 트랙에서 계산할 수 있는 다음 단계가 없습니다.`;
    }
  }

  const steps = [];
  if (target) {
    const pinned = new Set();
    for (const it of target.items) {
      // 한 자리만 남았고 필수 과목이 빠져 있으면 그 과목만 보여 준다
      const must = it.need === 1 ? target.mustItems.find((m) => m.coveredByOption && it.options.some((o) => o.courseId === m.courseId)) : null;
      if (must) pinned.add(must.courseId);
      const options = must ? it.options.filter((o) => o.courseId === must.courseId) : it.options;
      steps.push({
        title: `${it.catLabel} ${it.need}과목`,
        detail: must ? '필수 과목이라 이 과목이어야 합니다' : options.length > it.need ? `아래 ${options.length}과목 중 ${it.need}과목` : '',
        options: options.map((o) => ({
          id: o.courseId, name: o.name,
          status: gradeNote(rules, o.courseId, situation.grade) ? 'ineligible' : o.eligibility.status,
          label: gradeNote(rules, o.courseId, situation.grade) || (o.kind === 'course' ? o.semester : o.eligibility.label),
          when: o.kind === 'course' ? '' : (o.offeringLine || '').match(/신청\s*[\d.~-]+|모집\s*20[\d.~-]+/)?.[0] || '',
        })),
      });
    }
    for (const m of target.mustItems) {
      if (pinned.has(m.courseId)) continue;
      if (m.coveredByOption) steps.push({ title: `${m.name || '필수 과목'}은 꼭 포함`, detail: m.text, options: [] });
      else steps.push({ title: m.text, detail: m.replace ? '과목 수는 채웠지만 이 요건이 빠져 있어 1과목을 바꿔야 합니다.' : '', options: [] });
    }
  }

  const cautions = [];
  if (situation.grade === 1) cautions.push({ kind: 'grade', important: true, text: '이수체계도에서 가장 낮은 초급 교과형이 2~4학년 편성이고, 최근 모집도 2학년부터였습니다. 1학년은 지금 신청보다 미리 계획하는 용도로 보세요.', refs: ['broc-10-1', 'site-list-1'] });
  if (oldNames.length) {
    // 50% 규칙의 적용 방식이 확정되지 않아, 인정/불인정 두 경우를 모두 계산해 비교한다
    const gained = lenient.filter((e) => e.met && !evals.find((x) => x.modelId === e.modelId).met).map((e) => e.level);
    const tgtL = target && lenient.find((e) => e.modelId === target.modelId);
    const fewer = tgtL && tgtL.countedCount > target.countedCount ? tgtL.countedCount - target.countedCount : 0;
    const base = `${eun(oldNames.join(', '))} 2026년 이전 수강이라 '이수조건의 50% 이내로만 인정' 규칙이 적용됩니다.`;
    if (gained.length || fewer) {
      const effect = gained.length ? `모두 인정되면 ${uniq(gained).join('·')} 조건도 충족합니다.` : `모두 인정되면 남은 과목이 ${fewer}개 줄어듭니다.`;
      cautions.push({ kind: 'old', important: true, text: `${base} 공식 자료에 계산 예시가 없어 위 결과는 인정 과목 수를 내림한 경우로 계산했습니다. ${effect} 신청 전에 사업단 확인이 필요합니다.`, refs: ['ppt-14-3', 'broc-11-1'] });
    } else cautions.push({ kind: 'old', text: base, refs: ['ppt-14-3', 'broc-11-1'] });
  }
  if (asked && !askedOk) cautions.push({ kind: 'track', important: true, text: `${asked.name} 트랙은 ${asked.audience}이라 ${dept.name}에서는 이수할 수 없습니다. ${track.name} 트랙으로 계산했습니다.`, refs: ['ppt-13-1', 'site-planner-1'] });
  const out = unreflectedSelections(rules, track, selection).map((u) => u.name);
  if (out.length) cautions.push({ kind: 'unreflected', important: true, text: `${eun(out.join(', '))} ${track.name} 트랙 교육과정에 없어 이수 조건에 반영되지 않습니다.`, refs: ['ppt-13-3', 'site-planner-4'] });
  const focus = goalMet || (goal ? null : topMet);
  if (focus && focus.conflict) {
    const d = focus.discrepancies.find((x) => x.id !== 'd-50pct');
    cautions.push({ kind: 'conflict', important: true, text: `${focus.level} 판정은 자료마다 다릅니다. PPT·브로슈어 기준으로는 충족이지만 접수 사이트 이수 가이드 기준으로는 미충족입니다.`, refs: d ? uniq([...d.a.refs, ...d.b.refs]) : focus.refs });
  }
  if (target && target.items.some((it) => it.cat === 'mid_immersion') && track.group !== 'convergence' && ['cloud', 'physical', 'genai', 'xr', 'security'].includes(track.id)) {
    cautions.push({ kind: 'conflict', text: '접수 사이트에는 코어 AI 트랙의 중급 몰입형이 "미개설"이라는 안내와 "딥러닝 PBL" 표기가 함께 있습니다. 신청 전에 확인하세요.', refs: ['site-planner-2'] });
  }
  const unknownYear = named.filter((c) => c.year === null).map((c) => c.name);
  if (unknownYear.length) cautions.push({ kind: 'year', text: `${eun(unknownYear.join(', '))} 수강 연도를 말씀하지 않아 2026년에 들은 것으로 계산했습니다.`, refs: [] });

  return {
    type: 'plan', situation: { ...situation, trackId: track.id }, named, selection,
    deptName: dept.name, trackId: track.id, trackName: track.name,
    trackAssumed: !askedOk && eligible.length > 1,
    tracks: eligible.map((t) => ({ id: t.id, name: t.name })),
    headline, metLevels, target: target ? { level: target.level, levelKey: target.levelKey, short: target.short, remaining: target.remainingCount, scholarship: target.scholarship.label } : null,
    steps, cautions,
    refs: uniq(['ppt-13-1', ...(target ? target.refs : []), ...(topMet ? topMet.refs : []), track.id === 'convergence' ? 'site-planner-3-convergence' : `site-planner-3-${track.id}`]),
    contact: contactFor(rules, { trackId: track.id }),
  };
}

// 화면용 답변 객체. AI 설명이 없으면 규칙 엔진의 결론 문장만 쓴다.
export function planAnswer(plan, { mode = 'rules', explanation = null } = {}) {
  return {
    status: 'answered', kind: 'plan', mode, plan, explanation,
    answerParts: [{ text: plan.headline, cites: plan.refs }],
    contact: plan.contact, notice: null, citationVerified: true, droppedCites: [],
  };
}

export function planText(plan) {
  return [plan.headline, ...plan.steps.flatMap((s) => [s.title, s.detail, ...s.options.map((o) => `${o.name} ${o.label}`)]), ...plan.cautions.map((c) => c.text)].filter(Boolean).join('\n');
}

// ─────────── AI 문장 검증: 근거에 없는 숫자가 있으면 그 문장을 버린다 ───────────
const numbers = (s) => (String(s).match(/\d+/g) || []).map((n) => n.replace(/^0+(?=\d)/, ''));
export function numbersSupported(sentence, evidence) {
  const have = new Set(numbers(evidence));
  return numbers(sentence).every((n) => have.has(n));
}

// 한 번의 질문을 AI 없이 처리하는 전체 흐름(브라우저 기본 동작이자 서버 장애 시 대체 동작)
export function answerLocal({ rules, qa, question, profile = null, pending = false, now = new Date() }) {
  const it = interpretLocal(rules, question, { now, pending });
  if (it.kind === 'plan' || (it.followUp && profile && profile.deptId)) {
    return planAnswer(buildPlan(rules, mergeSituation(profile, it.situation)));
  }
  const a = qa.ask(it.searchQuery);
  return { ...a, kind: 'qa', contact: contactFor(rules, { text: it.searchQuery, trackId: profile?.trackId }) };
}
