// BootCompass 규칙 엔진 — 순수 함수(브라우저·Node 공용). 데이터는 인자로 주입한다.
// 판정·점수·날짜는 모두 rules.json의 공식 자료 값만 사용한다.

export const CAT_ORDER = ['intro_course', 'mid_course', 'adv_course', 'mid_immersion', 'adv_immersion'];
export const CAT_LABEL = {
  intro_course: '초급 교과형',
  mid_course: '중급 교과형',
  adv_course: '고급 교과형',
  mid_immersion: '중급 몰입형',
  adv_immersion: '고급 몰입형',
};
export const CAT_TYPE = {
  intro_course: '교과형', mid_course: '교과형', adv_course: '교과형',
  mid_immersion: '몰입형', adv_immersion: '몰입형',
};
export const LEVEL_WEIGHT = { intro: 1, mid: 2, adv: 3 };

export function norm(s) {
  return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
}
export function compact(s) {
  return String(s || '').toLowerCase().replace(/[\s·\-_/()]/g, '');
}

export function courseIndex(rules) {
  const m = new Map();
  for (const c of rules.courses) m.set(c.id, c);
  return m;
}

export function getTrack(rules, trackId) {
  return rules.tracks.find((t) => t.id === trackId) || null;
}
export function getDept(rules, deptId) {
  return rules.departments.find((d) => d.id === deptId) || null;
}
export function getModel(rules, modelId) {
  return rules.models.find((m) => m.id === modelId) || null;
}

// 트랙 교육과정 행에 과목 정보(이름·별칭)를 붙여 반환
export function curriculumRows(rules, track) {
  const idx = courseIndex(rules);
  return track.curriculum.map((r) => {
    const c = idx.get(r.courseId) || { id: r.courseId, name: r.courseId, aliases: [] };
    return { ...r, id: r.courseId, name: c.name, aliases: c.aliases || [] };
  });
}

// 학과별 선택 가능 트랙
export function eligibleTracks(rules, deptId) {
  return rules.tracks.filter((t) => t.eligibleDepts.includes(deptId));
}

// 트랙에 포함되지 않는(반영되지 않는) 과목 판별
export function unreflectedSelections(rules, track, selection) {
  const inTrack = new Set(track.curriculum.map((r) => r.courseId));
  const idx = courseIndex(rules);
  return Object.keys(selection)
    .filter((id) => selection[id] && !inTrack.has(id))
    .map((id) => ({ courseId: id, name: idx.get(id)?.name || id, old: !!selection[id].old }));
}

// 선택 과목(선택/해제, 2026년 이전 여부)
export function toggleCourse(selection, courseId) {
  const next = { ...selection };
  if (next[courseId]) delete next[courseId];
  else next[courseId] = { old: false };
  return next;
}
export function setOld(selection, courseId, old) {
  if (!selection[courseId]) return selection;
  return { ...selection, [courseId]: { ...selection[courseId], old: !!old } };
}

/**
 * 이수 모델 1개 평가
 * applyOldRule: 2026년 이전 수강 50% 규칙 적용 여부
 */
export function evaluateModel(rules, track, model, selection, applyOldRule = true) {
  const rows = curriculumRows(rules, track);
  const byCat = {};
  for (const cat of CAT_ORDER) byCat[cat] = rows.filter((r) => r.cat === cat);

  const total = model.slots.reduce((s, x) => s + x.count, 0);
  const maxOld = Math.floor(total / 2);

  // 이 트랙에서 달성 자체가 불가능한지(과목 부족)
  let unavailable = false;
  let unavailableReason = '';
  for (const slot of model.slots) {
    const have = byCat[slot.cat]?.length || 0;
    if (have < slot.count) {
      unavailable = true;
      unavailableReason = `트랙 교육과정에 ${CAT_LABEL[slot.cat]} 과목이 ${have}개뿐이라 ${slot.count}과목 요건을 채울 수 없습니다`;
      break;
    }
  }

  const counted = [];
  const countedByCat = {};
  const oldExcluded = [];
  let oldUsed = 0;

  for (const slot of model.slots) {
    const pool = (byCat[slot.cat] || []).filter((r) => selection[r.courseId]);
    const nonOld = pool.filter((r) => !selection[r.courseId].old);
    const old = pool.filter((r) => selection[r.courseId].old);
    const chosen = [];
    for (const r of nonOld) if (chosen.length < slot.count) chosen.push(r);
    for (const r of old) {
      if (chosen.length < slot.count && (!applyOldRule || oldUsed < maxOld)) {
        chosen.push(r);
        oldUsed += 1;
      } else if (applyOldRule && oldUsed >= maxOld) {
        oldExcluded.push(r);
      }
    }
    countedByCat[slot.cat] = chosen;
    counted.push(...chosen);
  }

  const countedIds = new Set(counted.map((r) => r.courseId));
  const pct = total ? Math.round((counted.length / total) * 100) : 0;

  // 규칙 미적용(참고) 달성률
  const rawCount = Math.min(100, applyOldRule ? Math.round((Math.min(total, (() => {
    let n = 0;
    for (const slot of model.slots) n += Math.min(slot.count, (byCat[slot.cat] || []).filter((r) => selection[r.courseId]).length);
    return n;
  })()) / total) * 100) : pct);
  const rawPct = applyOldRule ? rawCount : pct;

  // PPT·브로슈어 기준 필수 과목(must)
  const must = model.must || [];
  const unmetMust = must.filter((id) => !countedIds.has(id));
  const idx = courseIndex(rules);

  // 접수 사이트 기준 추가 필수
  const siteExtraMust = (model.siteMustByTrack && model.siteMustByTrack[track.id]) || [];
  const siteUnmetMust = siteExtraMust.filter((id) => !countedIds.has(id));

  // 사이트 기준 초급형 필수 과목(XR: AI프로그래밍)
  const introMust = (model.introMustByTrack && model.introMustByTrack[track.id]) || null;
  const introMustUnmet = introMust ? !countedIds.has(introMust.courseId) : false;

  // 교과형 PBL 요건(고급형 이수조건5)
  let pbl = null;
  if (model.pblRule) {
    const midAdv = counted.filter((r) => r.cat === 'mid_course' || r.cat === 'adv_course').map((r) => r.courseId);
    const printHit = midAdv.filter((id) => model.pblRule.print.includes(id));
    const siteList = (model.pblRule.site && model.pblRule.site[track.id]) || [];
    const siteHit = midAdv.filter((id) => siteList.includes(id));
    pbl = {
      required: true,
      printList: model.pblRule.print,
      siteList,
      printSatisfied: printHit.length > 0,
      siteSatisfied: siteHit.length > 0,
      printHit, siteHit,
    };
  }

  const countsOk = counted.length >= total;
  // 접수 사이트(이수 가이드) 기준: 사이트 교육과정에 표시된 과목만 반영
  const siteCounted = counted.filter((r) => r.inSite !== false);
  const siteCountsOk = siteCounted.length >= total;
  const primaryMet = countsOk && unmetMust.length === 0 && (!pbl || pbl.printSatisfied);
  const siteMet = siteCountsOk && unmetMust.length === 0 && siteUnmetMust.length === 0 && !introMustUnmet && (!pbl || pbl.siteSatisfied);

  // 남은 과목(부족한 자리 + 필수 요건)
  const missing = [];
  for (const slot of model.slots) {
    const chosen = countedByCat[slot.cat] || [];
    const shortfall = slot.count - chosen.length;
    if (shortfall > 0) {
      const options = (byCat[slot.cat] || []).filter((r) => !countedIds.has(r.courseId));
      missing.push({ cat: slot.cat, catLabel: CAT_LABEL[slot.cat], type: CAT_TYPE[slot.cat], need: shortfall, options });
    }
  }
  const mustMissing = [];
  for (const id of unmetMust) {
    mustMissing.push({ courseId: id, name: idx.get(id)?.name || id, kind: 'must', text: `${idx.get(id)?.name || id} 필수 (PPT 14쪽·브로슈어 11쪽)` });
  }
  if (introMust && introMustUnmet) {
    mustMissing.push({ courseId: introMust.courseId, name: idx.get(introMust.courseId)?.name, kind: 'site', text: `${introMust.text}` });
  }
  if (pbl && countsOk && !pbl.printSatisfied) {
    mustMissing.push({ kind: 'pbl', text: '교과형 PBL 1과목 (PPT 14쪽·브로슈어 11쪽: AI 스프린트 PBL, 지능형IoT플랫폼, 캡스톤디자인 등)' });
  }

  // 경고
  const warnings = [];
  if (applyOldRule && oldExcluded.length > 0) {
    warnings.push({
      type: 'old-rule',
      text: `2026년 이전 수강 과목 ${oldExcluded.map((r) => r.name).join(', ')}은(는) 50% 한도(최대 ${maxOld}과목)를 넘어 우선 제외했습니다. 내림으로 계산한 결과이며, 실제 인정 여부는 사업단 확인이 필요합니다.`,
      courseIds: oldExcluded.map((r) => r.courseId),
    });
  }
  if (applyOldRule && oldUsed > 0) {
    warnings.push({ type: 'old-used', text: `2026년 이전 수강 과목 ${oldUsed}과목을 반영했습니다(최대 ${maxOld}과목).` });
  }

  // 자료 차이(상충) 배지
  const disc = (rules.discrepancies || []).filter((d) => {
    const trackMatch = d.tracks === 'all' || (Array.isArray(d.tracks) && d.tracks.includes(track.id));
    const modelMatch = d.models === 'all' || (Array.isArray(d.models) && d.models.includes(model.id));
    return trackMatch && modelMatch;
  });

  let status = 'not-started';
  if (unavailable) status = 'unavailable';
  else if (primaryMet) status = 'met';
  else if (counted.length > 0 || unmetMust.length > 0) status = 'progress';

  return {
    modelId: model.id, level: model.level, levelKey: model.levelKey, modelNo: model.modelNo,
    title: model.title, short: model.short, recommended: !!model.recommended,
    total, maxOld, counted: counted.map((r) => ({ courseId: r.courseId, name: r.name, cat: r.cat, old: !!selection[r.courseId]?.old })),
    countedCount: counted.length, pct, rawPct,
    met: primaryMet, siteMet, conflict: primaryMet !== siteMet,
    unavailable, unavailableReason,
    missing, mustMissing, pbl,
    oldExcluded: oldExcluded.map((r) => ({ courseId: r.courseId, name: r.name })),
    oldUsed, warnings, discrepancies: disc,
    refs: model.refs,
    status,
  };
}

export function evaluateAll(rules, track, selection, applyOldRule = true) {
  return rules.models.map((m) => evaluateModel(rules, track, m, selection, applyOldRule));
}

// 요약: 가장 가까운 모델(충족 포함), 달성 수 등
export function summarize(evals) {
  const available = evals.filter((e) => !e.unavailable);
  const met = evals.filter((e) => e.met);
  const sorted = [...available].sort((a, b) => {
    const ra = a.total - a.countedCount + (a.mustMissing.length ? 1 : 0);
    const rb = b.total - b.countedCount + (b.mustMissing.length ? 1 : 0);
    return ra - rb || LEVEL_WEIGHT[b.levelKey] - LEVEL_WEIGHT[a.levelKey] || a.modelNo - b.modelNo;
  });
  const closest = met.length
    ? met.sort((a, b) => LEVEL_WEIGHT[b.levelKey] - LEVEL_WEIGHT[a.levelKey] || a.modelNo - b.modelNo)[0]
    : sorted[0] || null;
  const byLevel = {};
  for (const lv of ['intro', 'mid', 'adv']) {
    const m = evals.filter((e) => e.levelKey === lv && e.met);
    byLevel[lv] = m.length > 0;
  }
  return {
    metIds: met.map((e) => e.id || e.modelId),
    metCount: met.length,
    closestId: closest ? closest.modelId : null,
    byLevel,
    availableCount: available.length,
  };
}

// 과목 붙여넣기 매칭
export function matchCoursesFromText(rules, text) {
  const all = [];
  for (const c of rules.courses) {
    all.push({ id: c.id, key: compact(c.name), name: c.name });
    for (const a of c.aliases || []) all.push({ id: c.id, key: compact(a), name: c.name });
  }
  all.sort((a, b) => b.key.length - a.key.length);
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const matched = [];
  const unmatched = [];
  for (const line of lines) {
    const cl = compact(line);
    if (!cl) continue;
    // 1) 완전 일치
    let hit = all.find((x) => x.key === cl);
    // 2) 포함 일치 (가장 긴 공식 명칭)
    if (!hit) hit = all.find((x) => x.key.length >= 4 && cl.includes(x.key));
    if (hit) matched.push({ line, courseId: hit.id, name: hit.name });
    else unmatched.push(line);
  }
  // 같은 과목 중복 제거
  const seen = new Set();
  const uniq = matched.filter((m) => (seen.has(m.courseId) ? false : (seen.add(m.courseId), true)));
  return { matched: uniq, unmatched };
}

// ─────────── 다음 학기 로드맵(F2) ───────────

export function eligibilityForDept(offering, deptId, deptName) {
  const e = offering?.eligibility;
  if (!e || e.type === 'unknown' || !e.type) {
    return { status: 'unknown', label: '공고 전 (지원 자격 자료 없음)', text: e?.text || '', refs: e?.refs || [] };
  }
  if (e.type === 'allDepts') {
    return { status: 'eligible', label: '대상', text: e.text, refs: e.refs || [] };
  }
  if (e.type === 'depts') {
    const ok = e.depts.includes(deptId);
    return {
      status: ok ? 'eligible' : 'ineligible',
      label: ok ? '대상' : `대상 아님 (${deptName} 미포함)`,
      text: e.text,
      refs: e.refs || [],
    };
  }
  return { status: 'unknown', label: '공고 전', text: e.text || '', refs: e.refs || [] };
}

// 과목 1개에 대한 개설 유형·시기·자격 정보
export function describeCourse(rules, track, row, deptId, deptName) {
  const off = rules.offerings[row.courseId];
  const idx = courseIndex(rules);
  const name = idx.get(row.courseId)?.name || row.courseId;
  if (row.type === '몰입형' && off) {
    const elig = eligibilityForDept(off, deptId, deptName);
    return {
      courseId: row.courseId, name, cat: row.cat, catLabel: row.catLabel, type: row.type,
      kind: 'immersion',
      offeringLine: off.recent || '최근 모집 공고 없음',
      semester: off.semester,
      nextTerm: off.nextTerm,
      eligibility: elig,
      note: row.note || '',
      refs: [...(off.refs || []), ...(elig.refs || [])],
    };
  }
  if (off) {
    // AI 스프린트 PBL: 교과형 분류이면서 계절학기 개설 이력이 있는 과목
    const elig = eligibilityForDept(off, deptId, deptName);
    return {
      courseId: row.courseId, name, cat: row.cat, catLabel: row.catLabel, type: row.type,
      kind: 'special',
      offeringLine: off.recent || '',
      semester: off.semester,
      nextTerm: off.nextTerm,
      eligibility: elig,
      note: row.note || '',
      refs: [...(off.refs || [])],
    };
  }
  return {
    courseId: row.courseId, name, cat: row.cat, catLabel: row.catLabel, type: row.type,
    kind: 'course',
    offeringLine: `정규학기 교과형 · ${row.semester} 편성`,
    semester: row.semester,
    nextTerm: '2027학년도 개설 여부는 공식 자료에 공고 전',
    eligibility: { status: 'na', label: '정규 수강', text: '', refs: [] },
    note: row.note || '',
    refs: ['site-planner-4'],
  };
}

export function buildRoadmap({ rules, track, dept, selection, applyOldRule = true, limit = 3 }) {
  const rows = curriculumRows(rules, track);
  const rowByKey = new Map(rows.map((r) => [`${r.cat}|${r.courseId}`, r]));
  const idx = courseIndex(rules);
  const evals = evaluateAll(rules, track, selection, applyOldRule);
  const deptName = dept.name;

  const candidates = [];
  for (const ev of evals) {
    if (ev.unavailable) continue;
    const items = [];
    for (const m of ev.missing) {
      for (const opt of m.options) {
        // 같은 cat에서 옵션은 '택1' 묶음으로 표시
      }
      if (m.options.length > 0) {
        items.push({
          cat: m.cat, catLabel: m.catLabel, type: m.type, need: m.need,
          options: m.options.map((r) => describeCourse(rules, track, r, dept.id, deptName)),
        });
      }
    }
    const optionCourseIds = new Set(items.flatMap((it) => it.options.map((o) => o.courseId)));
    const mustItems = ev.mustMissing.map((mm) => {
      const row = rows.find((r) => r.courseId === mm.courseId) || { courseId: mm.courseId, name: mm.name || idx.get(mm.courseId)?.name, cat: mm.kind === 'pbl' ? 'adv_course' : 'mid_course', catLabel: mm.kind === 'pbl' ? '교과형 PBL' : CAT_LABEL.mid_course, type: '교과형', semester: '' };
      const base = describeCourse(rules, track, row, dept.id, deptName);
      const covered = !!mm.courseId && optionCourseIds.has(mm.courseId);
      return { ...mm, kindLabel: mm.kind === 'must' ? '필수' : mm.kind === 'pbl' ? '필수 요건' : '사이트 기준 필수', course: base, coveredByOption: covered, replace: !covered && ev.missing.length === 0 };
    });
    const remainingCount = items.reduce((s, x) => s + x.need, 0) + mustItems.filter((m) => !m.coveredByOption).length;
    candidates.push({ ev, items, mustItems, remainingCount });
  }

  candidates.sort((a, b) => {
    // 이미 충족한 모델은 뒤로 보내고, 앞으로 할 경로를 먼저 보여 준다
    return (a.remainingCount === 0) - (b.remainingCount === 0)
      || a.remainingCount - b.remainingCount
      || LEVEL_WEIGHT[b.ev.levelKey] - LEVEL_WEIGHT[a.ev.levelKey]
      || a.ev.modelNo - b.ev.modelNo;
  });

  const cards = candidates.slice(0, limit).map((c) => toCard(rules, track, c, dept, false));

  // 후보가 3개 미만(예: 융합 AI)이면 단계 결합 경로 카드 추가
  if (cards.length < 3 && candidates.length >= 2) {
    const base = candidates[0];
    const others = candidates.filter((c) => c !== base && base.remainingCount > 0 && c.remainingCount > 0); // 이미 충족한 모델과의 결합은 같은 내용의 반복이라 제외
    for (const o of others) {
      if (cards.length >= 3) break;
      const extra = o.items.map((it) => ({ ...it, options: it.options.filter((op) => !base.items.some((b) => b.cat === it.cat && b.options.some((bo) => bo.courseId === op.courseId))) })).filter((it) => it.options.length > 0);
      const baseOptionIds = new Set([...base.items.flatMap((it) => it.options.map((op) => op.courseId)), ...extra.flatMap((it) => it.options.map((op) => op.courseId))]);
      const extraMust = o.mustItems.filter((mm) => !base.mustItems.some((bm) => bm.courseId === mm.courseId && bm.kind === mm.kind)).map((mm) => ({ ...mm, coveredByOption: !!mm.courseId && baseOptionIds.has(mm.courseId) }));
      const items = [...base.items, ...extra];
      const mustItems = [...base.mustItems, ...extraMust];
      const remainingCount = items.reduce((s, x) => s + x.need, 0) + mustItems.filter((m) => !m.coveredByOption).length;
      const a = base.ev; const b = o.ev;
      const [low, high] = LEVEL_WEIGHT[a.levelKey] <= LEVEL_WEIGHT[b.levelKey] ? [a, b] : [b, a];
      cards.push({
        rank: cards.length + 1,
        combined: true,
        modelIds: [base.ev.modelId, o.ev.modelId],
        level: high.level, levelKey: high.levelKey, levelLabel: `${low.level} + ${high.level}`,
        title: `${low.level} + ${high.level} 모델 ${high.modelNo} 함께 충족`,
        short: `${low.level}(${low.title}) + ${high.level}(${high.title})`,
        remainingCount, items, mustItems,
        met: false,
        scholarship: rules.scholarships.levelMax[high.levelKey],
        warnings: o.ev.warnings,
        refs: [...new Set([...(base.ev.refs || []), ...(o.ev.refs || [])])],
        discrepancies: [...base.ev.discrepancies, ...o.ev.discrepancies.filter((d) => !base.ev.discrepancies.includes(d))],
      });
    }
  }

  return {
    cards: cards.map((c, i) => ({ ...c, rank: i + 1 })),
    unavailableModels: evals.filter((e) => e.unavailable).map((e) => ({ modelId: e.modelId, level: e.level, title: e.title, reason: e.unavailableReason })),
    evals,
  };
}

function toCard(rules, track, c, dept, combined) {
  const ev = c.ev;
  return {
    rank: 0, combined: false, modelIds: [ev.modelId],
    modelId: ev.modelId,
    level: ev.level, levelKey: ev.levelKey, levelLabel: ev.level, modelNo: ev.modelNo,
    title: ev.title, short: ev.short, recommended: ev.recommended,
    remainingCount: c.remainingCount, items: c.items, mustItems: c.mustItems,
    met: ev.met, pct: ev.pct, rawPct: ev.rawPct, countedCount: ev.countedCount, total: ev.total,
    warnings: ev.warnings,
    scholarship: rules.scholarships.levelMax[ev.levelKey],
    refs: ev.refs,
    discrepancies: ev.discrepancies,
    conflict: ev.conflict, siteMet: ev.siteMet,
  };
}

// 트랙 밖 몰입형 프로그램의 현재 학과 자격 점검(로드맵 하단 안내)
export function immersionEligibilityOverview(rules, dept) {
  const ids = ['c_dl_pbl', 'c_sprint', 'c_cloud_pbl', 'c_gen_pbl', 'c_ond_pbl', 'c_robot_pbl', 'c_xr_pbl', 'c_sec_pbl', 'c_ind_pbl'];
  const idx = courseIndex(rules);
  return ids.map((id) => {
    const off = rules.offerings[id];
    const elig = eligibilityForDept(off, dept.id, dept.name);
    return { courseId: id, name: idx.get(id)?.name || id, offering: off, eligibility: elig };
  });
}

// ─────────── 마일스톤 1000점(F4) ───────────
export function computeMilestone(rules, state) {
  const ms = rules.milestone;
  const groups = ms.groups.map((g) => {
    let raw = 0;
    const v = state[g.id];
    if (g.ui === 'choice') {
      const opt = g.options.find((o) => o.value === v);
      raw = opt ? opt.points : 0;
    } else if (g.ui === 'counter') {
      const n = Math.max(0, Math.min(Number(v) || 0, g.parts[0].max));
      raw = n * g.parts[0].points;
    } else if (g.ui === 'counters') {
      for (const p of g.parts) {
        const n = Math.max(0, Math.min(Number(v?.[p.key]) || 0, p.max));
        raw += n * p.points;
      }
    }
    const points = Math.min(raw, g.cap);
    return { id: g.id, indicator: g.indicator, name: g.name, points, raw, cap: g.cap, capped: raw > g.cap, designated: !!g.designated, evidence: g.evidence, limitNote: g.limitNote || '', refs: g.refs || [] };
  });

  const indicators = ms.indicators.map((ind) => {
    const sum = groups.filter((g) => g.indicator === ind.id).reduce((s, g) => s + g.points, 0);
    const points = ind.id === 'i4' ? sum : Math.min(sum, ind.subtotal);
    return { ...ind, points, rawSum: sum, capped: ind.id !== 'i4' && sum > ind.subtotal };
  });

  const base = indicators.filter((i) => i.id !== 'i4').reduce((s, i) => s + i.points, 0);
  const extra = indicators.find((i) => i.id === 'i4')?.points || 0;
  const evidence = groups.filter((g) => g.points > 0).map((g) => ({
    id: g.id, name: g.name, evidence: g.evidence, designated: g.designated,
    note: g.designated ? '증빙 면제 대상 — AI융합교육원 운영 프로그램 (PPT 19쪽·브로슈어 13쪽)' : '',
  }));
  return { groups, indicators, base, extra, total: base + extra, evidence };
}
