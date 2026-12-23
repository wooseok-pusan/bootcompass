import React, { useMemo } from 'react';
import { rules } from '../lib/data.js';
import { computeMilestone } from '../lib/engine.js';
import { Card, DiscrepancyBox, Icon, Notice, Pill, ProgressBar, SectionHeading, SourceRefs } from './ui.jsx';

export default function MilestonePanel({ msState, setMsState }) {
  const result = useMemo(() => computeMilestone(rules, msState), [msState]);
  const ms = rules.milestone;
  const dateDisc = rules.discrepancies.find((d) => d.id === 'd-milestone-date');
  const indById = Object.fromEntries(result.indicators.map((i) => [i.id, i]));

  const setVal = (id, v) => setMsState({ ...msState, [id]: v });
  const step = (g, partKey, delta) => {
    if (g.ui === 'counter') {
      const max = g.parts[0].max;
      const cur = Number(msState[g.id]) || 0;
      setVal(g.id, Math.max(0, Math.min(max, cur + delta)));
    } else {
      const obj = { ...(msState[g.id] || {}) };
      const part = g.parts.find((p) => p.key === partKey);
      obj[partKey] = Math.max(0, Math.min(part.max, (Number(obj[partKey]) || 0) + delta));
      setVal(g.id, obj);
    }
  };
  const countOf = (g, partKey) => {
    if (g.ui === 'counter') return Number(msState[g.id]) || 0;
    return Number((msState[g.id] || {})[partKey]) || 0;
  };

  return (
    <div className="space-y-5">
      <SectionHeading
        title="마일스톤 1000점 계산"
        desc="배점표 원문 항목을 체크하면 지표별 점수와 필요한 증빙서류가 나옵니다. 브라우저에서만 계산합니다."
        right={
          <button type="button" onClick={() => setMsState({})} className="text-[11.5px] text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline">입력 초기화</button>
        }
      />

      <div className="space-y-2">
        <Notice tone="amber" title="신청 절차·실적 인정 기간 — 추후 공지">
          “신청 절차 및 실적 인정 기간은 추후 공지 예정입니다.” 공지 전까지는 이 도구에서도 공지 전으로 표시합니다.
          <SourceRefs ids={['ppt-18-1', 'broc-13-1']} className="ml-2" withLabel={false} />
        </Notice>
        {dateDisc ? <DiscrepancyBox d={dateDisc} /> : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* 점수 요약·증빙·일정 */}
        <aside className="space-y-4 lg:order-2 lg:col-span-4">
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5">
              <div className="text-[11.5px] text-slate-500">예상 마일스톤 점수</div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-[32px] font-bold leading-none text-slate-900 tnum">{result.base}</span>
                <span className="text-[13px] font-medium text-slate-500">/ 1000점</span>
              </div>
              <div className="mt-1 text-[11.5px] text-slate-500">
                가산점 <b className="font-semibold text-pnu-700 tnum">+{result.extra}</b>점 · 합산 <b className="font-semibold text-slate-800 tnum">{result.total}</b>점
              </div>
            </div>
            <div className="space-y-3 px-4 py-3.5">
              {result.indicators.map((ind) => (
                <div key={ind.id}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="font-medium text-slate-700"><span className="mr-1 text-slate-400">{ind.no}</span>{ind.name}</span>
                    <span className="tnum font-semibold text-slate-900">{ind.id === 'i4' ? `+${ind.points}` : `${ind.points} / ${ind.subtotal}`}</span>
                  </div>
                  {ind.id === 'i4' ? (
                    <div className="text-[11px] text-slate-400">기본 1000점에 더해지는 가산점 항목입니다.</div>
                  ) : (
                    <>
                      <ProgressBar value={(ind.points / ind.subtotal) * 100} tone={ind.points > 0 ? 'blue' : 'slate'} />
                      <div className="mt-0.5 text-[11px] text-slate-400">지표 비중 {ind.percent}% · 소계 {ind.subtotal}점{ind.capped ? ' (소계 한도 도달)' : ''}</div>
                    </>
                  )}
                </div>
              ))}
              <div className="text-[11px] leading-relaxed text-slate-500">대상: {ms.audience}</div>
              <SourceRefs ids={['ppt-18-1', 'ppt-19-5']} />
            </div>
          </Card>

          <Card className="px-4 py-4">
            <div className="mb-2 text-[12.5px] font-semibold text-slate-800">필요 증빙서류 <span className="font-normal text-slate-400">{result.evidence.length}건</span></div>
            {result.evidence.length === 0 ? (
              <p className="text-[12px] leading-relaxed text-slate-500">체크한 항목이 없습니다. 활동을 체크하면 제출해야 할 증빙서류가 여기에 정리됩니다.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {result.evidence.map((e) => (
                  <li key={e.id} className="py-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[12px] font-medium text-slate-800">{e.name}</span>
                      {e.designated ? <Pill tone="blue">증빙 면제</Pill> : <span className="text-[11px] text-slate-400">증빙 필요</span>}
                    </div>
                    <div className="mt-0.5 text-[11.5px] leading-relaxed text-slate-600">{e.evidence}</div>
                    {e.note ? <div className="mt-0.5 text-[11px] text-pnu-700">{e.note}</div> : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>

        </aside>

        {/* 배점표 항목 */}
        <div className="space-y-4 lg:order-1 lg:col-span-8">
          {ms.indicators.map((ind) => {
            const cur = indById[ind.id];
            const groups = ms.groups.filter((g) => g.indicator === ind.id);
            return (
              <Card key={ind.id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-pnu-700">{ind.no}</span>
                    <h3 className="text-[13.5px] font-bold text-slate-900">{ind.name}</h3>
                    {ind.percent > 0 ? <span className="text-[11px] text-slate-400">{ind.percent}%</span> : <span className="text-[11px] text-amber-700">가산점</span>}
                  </div>
                  <div className="text-[12px] font-semibold text-slate-700 tnum">
                    {ind.id === 'i4' ? `+${cur.points}점 (가산)` : `${cur.points} / ${ind.subtotal}점`}
                    {cur.capped ? <span className="ml-1 text-[11px] font-normal text-amber-700">소계 한도 도달</span> : null}
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {groups.map((g) => {
                    const gp = result.groups.find((x) => x.id === g.id);
                    return (
                      <div key={g.id} className="px-4 py-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[12.5px] font-medium text-slate-800">{g.name}</span>
                              {g.designated ? <Pill tone="blue">부트캠프 지정 · 증빙 면제</Pill> : null}
                            </div>
                            <div className="mt-0.5 text-[11.5px] leading-relaxed text-slate-500">{g.limitNote}</div>
                          </div>
                          <div className="shrink-0 text-right">
                            <div className="tnum text-[13.5px] font-bold text-slate-900">{gp.points}<span className="text-[11px] font-medium text-slate-400"> / {g.cap}</span></div>
                            {gp.capped ? <div className="text-[10.5px] font-medium text-amber-700">최대한도 적용</div> : null}
                          </div>
                        </div>

                        <div className="mt-2">
                          {g.ui === 'choice' ? (
                            <div className="flex flex-wrap gap-1">
                              {g.options.map((o) => {
                                const on = (msState[g.id] || 'none') === o.value;
                                return (
                                  <button key={o.value} type="button" onClick={() => setVal(g.id, o.value)} aria-pressed={on} data-g={g.id} data-value={o.value}
                                    className={`rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition ${on ? 'border-pnu-700 bg-pnu-700 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-pnu-300'}`}>
                                    {o.label}
                                  </button>
                                );
                              })}
                            </div>
                          ) : null}

                          {g.ui === 'counter' ? (
                            <Stepper gid={g.id} pkey={g.parts[0].key} label={g.parts[0].label} unit={g.parts[0].unit} n={countOf(g, g.parts[0].key)} max={g.parts[0].max} points={g.parts[0].points}
                              onMinus={() => step(g, g.parts[0].key, -1)} onPlus={() => step(g, g.parts[0].key, 1)} />
                          ) : null}

                          {g.ui === 'counters' ? (
                            <div className="space-y-1">
                              {g.parts.map((p) => (
                                <Stepper key={p.key} gid={g.id} pkey={p.key} label={p.label} unit={p.unit} n={countOf(g, p.key)} max={p.max} points={p.points}
                                  onMinus={() => step(g, p.key, -1)} onPlus={() => step(g, p.key, 1)} />
                              ))}
                            </div>
                          ) : null}
                        </div>

                        <div className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                          <span className="font-medium text-slate-600">증빙</span> {g.evidence}
                        </div>
                        <SourceRefs ids={g.refs} className="mt-0.5" withLabel={false} />
                      </div>
                    );
                  })}
                </div>
                <div className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400">
                  <SourceRefs ids={ind.refs} label="지표 근거" />
                </div>
              </Card>
            );
          })}

          <Card className="px-4 py-4">
            <div className="mb-2 text-[12.5px] font-semibold text-slate-800">배점표 안내 사항 (원문)</div>
            <ul className="space-y-1.5">
              {ms.notes.map((n, i) => (
                <li key={i} className="text-[12px] leading-relaxed text-slate-600">
                  {n.text}
                  <SourceRefs ids={n.refs} className="ml-2" withLabel={false} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Stepper({ gid, pkey, label, unit, n, max, points, onMinus, onPlus }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-[12px] text-slate-600">{label} <span className="text-slate-400">· {points}점/{unit} · 최대 {max}{unit}</span></span>
      <span className="inline-flex items-center gap-1.5">
        <button type="button" onClick={onMinus} disabled={n <= 0} aria-label={`${label} 감소`} data-g={gid} data-part={pkey} data-act="dec" className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-[14px] font-semibold text-slate-600 hover:border-pnu-300 hover:text-pnu-800 disabled:opacity-40">−</button>
        <span className="w-11 text-center text-[12px] font-semibold text-slate-800 tnum">{n}{unit}</span>
        <button type="button" onClick={onPlus} disabled={n >= max} aria-label={`${label} 증가`} data-g={gid} data-part={pkey} data-act="inc" className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-[14px] font-semibold text-slate-600 hover:border-pnu-300 hover:text-pnu-800 disabled:opacity-40">+</button>
        <span className="w-14 text-right text-[12px] font-semibold text-pnu-700 tnum">= {n * points}점</span>
      </span>
    </div>
  );
}
