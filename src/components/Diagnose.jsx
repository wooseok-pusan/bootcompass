import React, { useMemo, useState } from 'react';
import { rules } from '../lib/data.js';
import {
  CAT_ORDER, CAT_LABEL, curriculumRows, eligibleTracks, getDept, getTrack,
  evaluateAll, summarize, toggleCourse, setOld, unreflectedSelections, matchCoursesFromText, compact,
} from '../lib/engine.js';
import { Card, DiscrepancyBox, Icon, Notice, Pill, ProgressBar, SourceRefs } from './ui.jsx';

const PRESETS = [
  {
    id: 'ee4', label: '전자공학과 4학년',
    deptId: 'ee', trackId: 'convergence',
    selection: { c_dm: { old: true }, c_ml: { old: true }, c_dl_pbl: { old: false } },
  },
  {
    id: 'cse3', label: '컴퓨터공학전공 3학년',
    deptId: 'cse', trackId: 'cloud',
    selection: { c_intro_prog: { old: true }, c_intro_ai: { old: false }, c_algo: { old: true }, c_dm: { old: false }, c_sprint: { old: false }, c_dl_pbl: { old: false } },
  },
  {
    id: 'ie4', label: '산업공학과 4학년',
    deptId: 'ie', trackId: 'industrial',
    selection: { c_ind_intro: { old: true }, c_intro_ai: { old: true }, c_mfg: { old: false }, c_dm: { old: false }, c_sprint: { old: false } },
  },
];

const STATUS = {
  met: '충족',
  progress: '진행 중',
  'not-started': '시작 전',
  unavailable: '달성 불가',
};

export default function Diagnose({ state, update, onGoRoadmap }) {
  const { deptId, trackId, selection, applyOldRule } = state;
  const dept = getDept(rules, deptId);
  const eligible = dept ? eligibleTracks(rules, dept.id) : [];
  const track = getTrack(rules, trackId) || eligible[0] || null;

  const [query, setQuery] = useState('');
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteResult, setPasteResult] = useState(null);

  const rows = useMemo(() => (track ? curriculumRows(rules, track) : []), [track]);
  const grouped = useMemo(() => {
    const g = {};
    for (const c of CAT_ORDER) g[c] = rows.filter((r) => r.cat === c);
    return g;
  }, [rows]);

  const inTrack = useMemo(() => new Set(rows.map((r) => r.courseId)), [rows]);
  const otherCourses = useMemo(() => {
    const q = compact(query);
    return rules.courses.filter((c) => !inTrack.has(c.id)).filter((c) => {
      if (!q) return true;
      const hay = compact([c.name, ...(c.aliases || [])].join(' '));
      return hay.includes(q);
    });
  }, [inTrack, query]);

  const filtered = (list) => {
    const q = compact(query);
    if (!q) return list;
    return list.filter((r) => compact([r.name, ...(r.aliases || [])].join(' ')).includes(q));
  };

  const evals = useMemo(
    () => (track ? evaluateAll(rules, track, selection, applyOldRule) : []),
    [track, selection, applyOldRule],
  );
  const sum = useMemo(() => summarize(evals), [evals]);
  const unreflected = useMemo(() => (track ? unreflectedSelections(rules, track, selection) : []), [track, selection]);

  const selectedRows = useMemo(() => {
    const idx = new Map(rules.courses.map((c) => [c.id, c]));
    return Object.keys(selection).map((id) => {
      const row = rows.find((r) => r.courseId === id);
      return {
        courseId: id, name: idx.get(id)?.name || id,
        row: row || null, old: !!selection[id]?.old,
      };
    });
  }, [selection, rows]);

  const selectedOldCount = selectedRows.filter((r) => r.old && r.row).length;

  const chooseDept = (id) => {
    const d = getDept(rules, id);
    const elig = d ? eligibleTracks(rules, id) : [];
    const nextTrack = elig.some((t) => t.id === trackId) ? trackId : (elig[0]?.id || null);
    update({ deptId: id, trackId: nextTrack });
  };

  const loadPreset = (p) => {
    setPasteResult(null);
    setPasteOpen(false);
    update({ deptId: p.deptId, trackId: p.trackId, selection: { ...p.selection }, applyOldRule: true });
  };

  const resetAll = () => {
    setPasteResult(null);
    setPasteText('');
    update({ selection: {} });
  };

  const runPaste = () => {
    const res = matchCoursesFromText(rules, pasteText);
    if (res.matched.length > 0) {
      const next = { ...selection };
      for (const m of res.matched) if (!next[m.courseId]) next[m.courseId] = { old: false };
      update({ selection: next });
    }
    setPasteResult(res);
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-bold tracking-tight text-slate-900">이수 확인</h1>
          <p className="mt-1 text-[12.5px] leading-relaxed text-slate-500">
            학과와 들은 과목을 고르면 이수 모델별 달성률과 남은 과목을 계산합니다. 과목명은 브라우저에서만 계산하고 저장하지 않습니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]">
          <span className="text-slate-400">예시 불러오기</span>
          {PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => loadPreset(p)} className="text-slate-600 underline-offset-2 transition hover:text-pnu-700 hover:underline">{p.label}</button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* ───── 입력 ───── */}
        <div className="lg:col-span-5">
          <Card className="divide-y divide-slate-100">
            {/* 학과 */}
            <section className="px-4 py-4">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h2 className="text-[12.5px] font-bold text-slate-800">학과</h2>
                <span className="text-[11px] text-slate-400">학과마다 이수 대상 트랙이 다릅니다</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {rules.departments.map((d) => (
                  <button key={d.id} type="button" onClick={() => chooseDept(d.id)} aria-pressed={deptId === d.id}
                    className={`rounded-md border px-2.5 py-1.5 text-[12px] font-medium transition ${deptId === d.id ? 'border-pnu-700 bg-pnu-700 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-pnu-300 hover:text-pnu-800'}`}>
                    {d.name}
                    {d.detail ? <span className={`ml-1 text-[11px] font-normal ${deptId === d.id ? 'text-pnu-100' : 'text-slate-400'}`}>{d.detail}</span> : null}
                  </button>
                ))}
              </div>
              {dept ? (
                <div className="mt-2.5">
                  <p className="text-[12px] leading-relaxed text-slate-600">{dept.note}</p>
                  <SourceRefs ids={dept.refs} className="mt-0.5" />
                </div>
              ) : null}
            </section>

            {/* 트랙 */}
            {dept ? (
              <section className="px-4 py-4">
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h2 className="text-[12.5px] font-bold text-slate-800">트랙</h2>
                  <span className="text-[11px] text-slate-400">{dept.name}에서 고를 수 있는 트랙 {eligible.length}개</span>
                </div>
                <div className="space-y-1">
                  {eligible.map((t) => (
                    <button key={t.id} type="button" onClick={() => update({ trackId: t.id })} aria-pressed={track?.id === t.id}
                      className={`flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-left transition ${track?.id === t.id ? 'border-pnu-600 bg-pnu-50' : 'border-slate-200 bg-white hover:border-pnu-300'}`}>
                      <span className="min-w-0">
                        <span className={`block text-[12.5px] font-semibold ${track?.id === t.id ? 'text-pnu-900' : 'text-slate-800'}`}>{t.name}</span>
                        <span className="block text-[11px] text-slate-500">{t.groupName} · {t.audience}</span>
                      </span>
                      {track?.id === t.id ? <Icon name="check" size={15} className="shrink-0 text-pnu-700" /> : null}
                    </button>
                  ))}
                </div>
                {track ? (
                  <div className="mt-2 text-[11px] text-slate-500">
                    <SourceRefs ids={track.audienceRefs} label="이수 대상 근거" />
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* 들은 과목 */}
            {track ? (
              <section className="px-4 py-4">
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <h2 className="text-[12.5px] font-bold text-slate-800">들은 과목</h2>
                  <span className="text-[11px] text-slate-400">교육과정에 있는 과목만 이 트랙에 반영됩니다</span>
                </div>
                <div className="relative">
                  <Icon name="search" size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="과목명 검색 — 예: 데이터마이닝, 딥러닝 PBL"
                    aria-label="과목명 검색" className="w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-[12px] outline-none focus:border-pnu-400 focus:ring-2 focus:ring-pnu-100" />
                </div>

                <div className="mt-3 space-y-2.5">
                  {CAT_ORDER.map((cat) => {
                    const list = filtered(grouped[cat]);
                    if (grouped[cat].length === 0) return null;
                    return (
                      <div key={cat}>
                        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                          {CAT_LABEL[cat]}
                          <span className="font-normal text-slate-400">{grouped[cat].length}개</span>
                        </div>
                        {list.length === 0 ? <div className="text-[11.5px] text-slate-400">검색 결과 없음</div> : (
                          <div className="flex flex-wrap gap-1">
                            {list.map((r) => {
                              const on = !!selection[r.courseId];
                              return (
                                <button key={r.courseId} type="button" onClick={() => update({ selection: toggleCourse(selection, r.courseId) })} aria-pressed={on}
                                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11.5px] font-medium transition ${on ? 'border-pnu-700 bg-pnu-700 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-pnu-300 hover:text-pnu-800'}`}>
                                  {on ? <Icon name="check" size={11} /> : null}
                                  {r.name}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {otherCourses.length > 0 ? (
                    <details className="rounded-md border border-slate-200 bg-slate-50/60 px-3 py-2">
                      <summary className="flex items-center gap-1.5 text-[11.5px] font-medium text-slate-600">
                        <Icon name="down" size={11} /> 다른 트랙 과목도 선택해 보기 <span className="font-normal text-slate-400">(이 트랙에는 반영되지 않음)</span>
                      </summary>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {otherCourses.map((c) => {
                          const on = !!selection[c.id];
                          return (
                            <button key={c.id} type="button" onClick={() => update({ selection: toggleCourse(selection, c.id) })} aria-pressed={on}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition ${on ? 'border-amber-500 bg-amber-500 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-amber-300'}`}>
                              {on ? <Icon name="check" size={10} /> : null}
                              {c.name}
                            </button>
                          );
                        })}
                      </div>
                    </details>
                  ) : null}
                </div>

                {/* 과목명 붙여넣기 */}
                <div className="mt-3 border-t border-slate-100 pt-2.5">
                  <button type="button" onClick={() => setPasteOpen((v) => !v)} className="flex items-center gap-1 text-[11.5px] font-medium text-pnu-700 hover:text-pnu-900">
                    <Icon name={pasteOpen ? 'down' : 'right'} size={11} /> 성적표 과목명 붙여넣기
                  </button>
                  {pasteOpen ? (
                    <div className="mt-2 space-y-2">
                      <textarea value={pasteText} onChange={(e) => setPasteText(e.target.value)} rows={4}
                        placeholder={'한 줄에 한 과목씩 붙여넣으세요.\n예) 데이터마이닝\nAI프로그래밍\n딥러닝 PBL'}
                        className="w-full rounded-md border border-slate-300 bg-white p-2 text-[12px] leading-relaxed outline-none focus:border-pnu-400 focus:ring-2 focus:ring-pnu-100" />
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={runPaste} className="rounded bg-slate-900 px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:bg-slate-700">과목명 불러오기</button>
                        <span className="text-[11px] text-slate-500">과목명만 매칭합니다. 성적·학점 정보는 받지 않습니다.</span>
                      </div>
                      {pasteResult ? (
                        <div className="rounded-md bg-slate-50 p-2 text-[11.5px] leading-relaxed text-slate-600">
                          <div>불러온 과목: {pasteResult.matched.length > 0 ? pasteResult.matched.map((m) => m.name).join(', ') : '없음'}</div>
                          {pasteResult.unmatched.length > 0 ? <div className="mt-0.5 text-amber-800">매칭되지 않은 줄: {pasteResult.unmatched.join(' / ')}</div> : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {/* 선택 요약 */}
                <div className="mt-3 border-t border-slate-100 pt-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <div className="text-[11.5px] font-semibold text-slate-700">선택한 과목 <span className="tnum text-pnu-700">{selectedRows.length}</span>개</div>
                    {selectedRows.length > 0 ? (
                      <button type="button" onClick={resetAll} className="text-[11px] text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline">선택 초기화</button>
                    ) : null}
                  </div>
                  {selectedRows.length === 0 ? (
                    <p className="text-[11.5px] text-slate-400">아직 선택한 과목이 없습니다. 위에서 과목을 고르거나 예시를 불러와 보세요.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {selectedRows.map((r) => (
                        <li key={r.courseId} className="flex items-center gap-2 py-1.5">
                          <div className="min-w-0 flex-1">
                            <span className="text-[12px] font-medium text-slate-800">{r.name}</span>
                            {r.row ? <span className="ml-1.5 text-[11px] text-slate-400">{r.row.catLabel}</span> : <span className="ml-1.5 text-[11px] font-medium text-amber-700">이 트랙 미반영</span>}
                          </div>
                          {r.row ? (
                            <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-[11px] text-slate-600">
                              <input type="checkbox" className="bc-check h-3.5 w-3.5" checked={r.old} onChange={(e) => update({ selection: setOld(selection, r.courseId, e.target.checked) })} />
                              2026년 이전 수강
                            </label>
                          ) : null}
                          <button type="button" aria-label={`${r.name} 선택 해제`} onClick={() => update({ selection: toggleCourse(selection, r.courseId) })} className="shrink-0 rounded p-0.5 text-slate-400 hover:text-slate-700">
                            <Icon name="close" size={12} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            ) : null}

            {/* 50% 규칙 */}
            <section className="px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[12.5px] font-bold text-slate-800">2026년 이전 수강 50% 규칙</div>
                  <div className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">“사업 운영 전인 2026년 이전 수강 교과목은 이수조건의 50% 이내로만 인정”</div>
                </div>
                <button type="button" role="switch" aria-checked={applyOldRule} onClick={() => update({ applyOldRule: !applyOldRule })}
                  className={`relative h-5 w-9 shrink-0 rounded-full transition ${applyOldRule ? 'bg-pnu-700' : 'bg-slate-300'}`}>
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${applyOldRule ? 'left-[18px]' : 'left-0.5'}`} />
                </button>
              </div>
              <div className="mt-1.5 text-[11px] text-slate-500">
                <span>{applyOldRule ? '규칙 적용 중' : '규칙 해제(참고용)'} · 이 트랙에서 표시한 과목 중 2026년 이전 {selectedOldCount}개</span>
                {' · '}
                <SourceRefs ids={['ppt-14-3', 'broc-11-1']} withLabel={false} />
              </div>
              {applyOldRule && selectedOldCount > 0 ? (
                <p className="mt-2 rounded-md bg-amber-50/70 px-2.5 py-2 text-[11.5px] leading-relaxed text-amber-900">
                  요구 과목 수 N의 50%(내림)만 인정합니다. 4과목 모델은 최대 2과목, 1과목 모델은 최대 0과목입니다. 공식 자료에 적용 예시가 없어 정확한 적용은 사업단 문의로 확인하세요.
                </p>
              ) : null}
            </section>
          </Card>
        </div>

        {/* ───── 결과 ───── */}
        <div className="space-y-4 lg:col-span-7">
          {!track ? (
            <Card className="p-8 text-center text-[13px] text-slate-500">학과를 먼저 선택해 주세요.</Card>
          ) : (
            <>
              {/* 진단 요약 */}
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
                  <span className="text-[12.5px] font-semibold text-slate-800">진단 요약</span>
                  <span className="text-[11.5px] text-slate-500">{dept?.name}{dept?.detail ? ` · ${dept.detail}` : ''} · {track.name} 트랙</span>
                </div>
                <div className="grid gap-4 px-4 py-4 sm:grid-cols-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-400">가능한 트랙</div>
                    <div className="mt-0.5 text-[14px] font-bold text-pnu-800">{track.name}</div>
                    <div className="text-[11px] text-slate-500">{track.audience}</div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-400">이수 모델 충족</div>
                    <div className="mt-0.5 text-[14px] font-bold text-slate-900 tnum">{sum.metCount}개 <span className="text-[11.5px] font-normal text-slate-500">/ 가능 {sum.availableCount}개</span></div>
                    <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px]">
                      <span className={sum.byLevel.intro ? 'font-semibold text-pnu-700' : 'text-slate-400'}>초급형 {sum.byLevel.intro ? '가능' : '미충족'}</span>
                      <span className={sum.byLevel.mid ? 'font-semibold text-pnu-700' : 'text-slate-400'}>중급형 {sum.byLevel.mid ? '가능' : '미충족'}</span>
                      <span className={sum.byLevel.adv ? 'font-semibold text-pnu-700' : 'text-slate-400'}>고급형 {sum.byLevel.adv ? '가능' : '미충족'}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-slate-400">가장 가까운 모델</div>
                    {sum.closestId ? (
                      <div className="mt-0.5 text-[12px] font-semibold leading-snug text-slate-800">{evals.find((e) => e.modelId === sum.closestId)?.short}</div>
                    ) : <div className="mt-0.5 text-[12px] text-slate-400">계산 가능한 모델 없음</div>}
                  </div>
                </div>
                <div className="border-t border-slate-100 px-4 py-2.5 text-right">
                  <button type="button" onClick={onGoRoadmap} className="inline-flex items-center gap-1 text-[12px] font-medium text-pnu-700 underline-offset-2 hover:underline">
                    다음 학기 로드맵 보기 <Icon name="arrow" size={12} />
                  </button>
                </div>
              </Card>

              {/* 반영되지 않는 과목 */}
              {unreflected.length > 0 ? (
                <Notice tone="amber" title="이 트랙 이수에 반영되지 않는 과목">
                  <span className="font-medium">{unreflected.map((u) => u.name).join(', ')}</span>
                  <p className="mt-0.5">이수할 트랙에 해당하는 교과목만 인정되며, 다른 트랙에만 포함된 과목은 이수 조건과 장학금 사정에 반영되지 않습니다.</p>
                  <SourceRefs ids={['ppt-13-3', 'site-planner-4']} className="mt-0.5" />
                </Notice>
              ) : null}

              {/* 이수 모델: 이 트랙에서 계산 가능한 모델 먼저 */}
              <div className="grid gap-3 sm:grid-cols-2">
                {evals.filter((ev) => !ev.unavailable).map((ev) => <ModelCard key={ev.modelId} ev={ev} applyOldRule={applyOldRule} />)}
              </div>
              {evals.some((ev) => ev.unavailable) ? (
                <Card className="px-4 py-3">
                  <details className="group">
                    <summary className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-slate-800">
                      <span>이 트랙에서 달성할 수 없는 모델 {evals.filter((ev) => ev.unavailable).length}개 보기</span>
                      <Icon name="down" size={13} className="text-slate-400 transition group-open:rotate-180" />
                    </summary>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">접수 사이트 이수 가이드의 이수모델 목록에도 이 트랙에서 달성할 수 있는 모델만 표시됩니다.</p>
                    <ul className="mt-1.5 divide-y divide-slate-100">
                      {evals.filter((ev) => ev.unavailable).map((ev) => (
                        <li key={ev.modelId} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-1.5">
                          <span className="shrink-0 text-[11.5px] text-slate-500">{ev.level} 모델 {ev.modelNo}</span>
                          <span className="min-w-0 flex-1 text-[12px] text-slate-600">{ev.short} — {ev.unavailableReason}.</span>
                          <SourceRefs ids={ev.refs} withLabel={false} />
                        </li>
                      ))}
                    </ul>
                  </details>
                </Card>
              ) : null}

            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ModelCard({ ev, applyOldRule }) {
  const missingNames = ev.missing.map((m) => ({
    ...m,
    names: m.options.slice(0, 4).map((o) => o.name).join(' · ') + (m.options.length > 4 ? ` 외 ${m.options.length - 4}개` : ''),
  }));
  return (
    <Card className={`flex flex-col p-4 ${ev.met ? 'border-pnu-300' : ''} ${ev.unavailable ? 'bg-slate-50/70' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-[11.5px] font-medium text-slate-500">
          {ev.level} 모델 {ev.modelNo}
          {ev.recommended && !ev.unavailable ? <span className="ml-1.5 text-pnu-700">추천</span> : null}
        </div>
        {ev.status === 'met' ? <Pill tone="solid">충족</Pill> : <span className="text-[11px] text-slate-400">{STATUS[ev.status]}</span>}
      </div>
      <h3 className="mt-1 text-[13px] font-semibold leading-snug text-slate-900">{ev.short}</h3>

      {ev.unavailable ? (
        <div className="mt-2 text-[12px] leading-relaxed text-slate-500">
          <p>{ev.unavailableReason}.</p>
          <p className="mt-1">접수 사이트 이수 가이드의 이수모델 목록에도 이 트랙에서 달성할 수 있는 모델만 표시됩니다.</p>
          <SourceRefs ids={ev.refs} className="mt-1.5" />
        </div>
      ) : (
        <>
          <div className="mt-2.5 flex items-end justify-between gap-2">
            <div className="text-[22px] font-bold leading-none text-slate-900 tnum">{ev.pct}<span className="ml-0.5 text-[12px] font-medium text-slate-400">%</span></div>
            <div className="text-right text-[11px] text-slate-500">
              <div className="tnum">반영 {ev.countedCount}/{ev.total}과목</div>
              {applyOldRule && ev.rawPct > ev.pct ? <div className="text-amber-700">규칙 미적용 참고 {ev.rawPct}%</div> : null}
            </div>
          </div>
          <ProgressBar value={ev.pct} tone={ev.pct > 0 ? 'blue' : 'slate'} className="mt-2" />

          {/* 반영된 과목 */}
          {ev.counted.length > 0 ? (
            <div className="mt-2 text-[11.5px] leading-relaxed text-slate-600">
              <span className="text-slate-400">반영 · </span>
              {ev.counted.map((c, i) => (
                <span key={c.courseId} className={c.old ? 'text-amber-800' : ''}>
                  {c.name}{c.old ? ' (2026년 이전)' : ''}{i < ev.counted.length - 1 ? ', ' : ''}
                </span>
              ))}
            </div>
          ) : null}

          {/* 남은 과목 */}
          {missingNames.length > 0 ? (
            <ul className="mt-1.5 space-y-0.5 text-[11.5px] leading-relaxed text-slate-500">
              {missingNames.map((m) => (
                <li key={m.cat}>
                  <span className="font-medium text-slate-700">{m.catLabel} {m.need}과목</span> 남음 — 가능: {m.names}
                </li>
              ))}
            </ul>
          ) : null}

          {ev.mustMissing.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {ev.mustMissing.map((mm, i) => (
                <li key={i} className="border-l-2 border-amber-300 pl-2 text-[11.5px] leading-relaxed text-amber-900">{mm.text}</li>
              ))}
            </ul>
          ) : null}

          {/* 자료에 따라 판정이 갈리는 경우 */}
          {ev.conflict ? (
            <div className="mt-2 border-l-2 border-amber-300 pl-2 text-[11.5px] leading-relaxed text-amber-900">
              <span className="font-semibold">자료에 따라 판정이 갈립니다.</span> 사업설명 PPT·브로슈어 기준 <b>{ev.met ? '충족' : '미충족'}</b> · 접수 사이트 이수 가이드 기준 <b>{ev.siteMet ? '충족' : '미충족'}</b>
            </div>
          ) : null}

          {/* 경고 */}
          {ev.warnings.map((w, i) => (
            <div key={i} className={`mt-2 border-l-2 pl-2 text-[11.5px] leading-relaxed ${w.type === 'old-rule' ? 'border-rose-300 text-rose-800' : 'border-slate-200 text-slate-600'}`}>
              {w.text}
            </div>
          ))}

          {/* 자료 차이 */}
          {ev.conflict && ev.discrepancies.some((d) => d.id !== 'd-50pct') ? (
            <div className="mt-2.5 space-y-1.5">
              {ev.discrepancies.filter((d) => d.id !== 'd-50pct').map((d) => <DiscrepancyBox key={d.id} d={d} />)}
            </div>
          ) : null}

          <div className="mt-auto pt-3">
            <SourceRefs ids={ev.refs} />
          </div>
        </>
      )}
    </Card>
  );
}
