import React, { useMemo } from 'react';
import { rules } from '../lib/data.js';
import { buildRoadmap, getDept, getTrack, immersionEligibilityOverview } from '../lib/engine.js';
import { Card, DiscrepancyBox, EligibilityChip, Icon, Notice, Pill, SectionHeading, SourceRefs } from './ui.jsx';

export default function Roadmap({ state, onGoDiagnose }) {
  const { deptId, trackId, selection, applyOldRule } = state;
  const dept = getDept(rules, deptId);
  const track = getTrack(rules, trackId);

  const data = useMemo(() => {
    if (!track || !dept) return null;
    return {
      roadmap: buildRoadmap({ rules, track, dept, selection, applyOldRule }),
      overview: immersionEligibilityOverview(rules, dept),
    };
  }, [track, dept, selection, applyOldRule]);

  if (!track || !dept || !data) {
    return (
      <div>
        <SectionHeading title="다음 학기" desc="이수 확인에서 학과와 들은 과목을 먼저 고르면 남은 과목이 적은 순서대로 보여 드립니다." />
        <Card className="p-8 text-center">
          <p className="text-[13px] text-slate-600">아직 고른 학과와 과목이 없습니다.</p>
          <button type="button" onClick={onGoDiagnose} className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-pnu-700 px-3.5 py-2 text-[12.5px] font-semibold text-white hover:bg-pnu-800">
            이수 확인하러 가기 <Icon name="arrow" size={13} />
          </button>
        </Card>
      </div>
    );
  }

  const { roadmap, overview } = data;

  return (
    <div className="space-y-5">
      <SectionHeading
        title="다음 학기, 남은 과목이 가장 적은 경로부터"
        desc="지금 고른 과목을 기준으로 남은 과목이 적은 이수 모델부터 보여 드리고, 이미 충족한 모델은 뒤에 둡니다. 몰입형 지원 자격이 현재 학과와 맞지 않으면 '대상 아님'으로 표시합니다."
        right={<span className="text-[12px] text-slate-500">{dept.name} · {track.name} 트랙</span>}
      />

      <Notice tone="blue" title="개설 시기 기준">
        다음 학기(2027학년도 1학기) 개설 계획은 공식 자료에 아직 공고 전입니다. <b>교과형</b>은 이수체계도에 표기된 편성 학기, <b>몰입형</b>은 최근 모집 공고(2026학년도 여름·겨울계절학기) 기준으로 안내합니다.
        <SourceRefs ids={['ppt-7-1', 'site-list-1', 'site-planner-4']} className="ml-2" withLabel={false} />
      </Notice>

      {/* TOP 3 */}
      <div className="grid gap-4 lg:grid-cols-3">
        {roadmap.cards.map((card) => <PathCard key={`${card.rank}-${card.modelIds.join('-')}`} card={card} selection={selection} />)}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 달성 불가 모델 */}
        <Card className="px-4 py-4">
          <div className="mb-2 text-[12.5px] font-semibold text-slate-800">이 트랙에서 달성할 수 없는 모델</div>
          {roadmap.unavailableModels.length === 0 ? (
            <p className="text-[12px] text-slate-500">없음 — 8개 모델 모두 이 트랙 교육과정 안에서 계산할 수 있습니다.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {roadmap.unavailableModels.map((u) => (
                <li key={u.modelId} className="py-1.5 text-[12px] leading-relaxed text-slate-600">
                  <span className="font-medium text-slate-800">{u.level} 모델 {u.modelId.split('-')[1]}</span> — {u.title}
                  <div className="text-[11px] text-slate-500">{u.reason}</div>
                </li>
              ))}
            </ul>
          )}
          {track.id === 'convergence' ? (
          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            접수 사이트 이수 가이드(2026-12-22)에도 융합 AI는 초급형 이수모델1·중급형 이수모델2만 표시되어 있습니다.{' '}
            <SourceRefs ids={['site-planner-3-convergence']} withLabel={false} />
          </p>
          ) : null}
        </Card>

        {/* 장학금 구조 */}
        <Card className="px-4 py-4">
          <div className="mb-2 text-[12.5px] font-semibold text-slate-800">예상 장학금 구조</div>
          <ul className="divide-y divide-slate-100">
            {rules.scholarships.items.map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-2 py-1.5 text-[12px]">
                <span className="text-slate-700">{s.label}</span>
                <span className="shrink-0 font-semibold text-pnu-800">{s.amount}</span>
              </li>
            ))}
          </ul>
          <ul className="mt-2 space-y-0.5 text-[11px] leading-relaxed text-slate-500">
            {rules.scholarships.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
          <SourceRefs ids={rules.scholarships.refs} className="mt-1.5" />
        </Card>
      </div>

      {/* 트랙 밖 몰입형 자격 점검 */}
      <Card className="px-4 py-4">
        <div className="mb-1 text-[12.5px] font-semibold text-slate-800">몰입형·계절학기 프로그램 — 현재 학과({dept.name}) 자격 점검</div>
        <p className="mb-2.5 text-[11.5px] leading-relaxed text-slate-500">지원 자격은 최근 모집 공고 기준입니다. 다음 모집 공고가 나오기 전까지는 “공고 전”으로 표시합니다.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="text-[11px] text-slate-500">
                <th className="border-b border-slate-300 pb-2 pr-3 font-medium">프로그램</th>
                <th className="border-b border-slate-300 pb-2 pr-3 font-medium">최근 모집·개설 (공식 자료)</th>
                <th className="border-b border-slate-300 pb-2 font-medium">자격 판정</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overview.map((o) => (
                <tr key={o.courseId} className="align-top">
                  <td className="py-2.5 pr-3 font-medium text-slate-800">
                    {o.name}
                    <div className="text-[11px] font-normal text-slate-400">{o.offering.mode}</div>
                  </td>
                  <td className="py-2.5 pr-3 leading-relaxed text-slate-600">
                    {o.offering.recent || '모집 공고 자료 없음(공고 전)'}
                    <div className="mt-0.5 text-[11px] text-slate-400">{o.offering.nextTerm}</div>
                  </td>
                  <td className="py-2.5">
                    <EligibilityChip status={o.eligibility.status} label={o.eligibility.label} />
                    {o.eligibility.text ? <div className="mt-1 text-[11px] leading-relaxed text-slate-500">{o.eligibility.text}</div> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function PathCard({ card, selection }) {
  const openMust = card.mustItems.filter((m) => !m.coveredByOption);
  const courseCount = card.items.filter((it) => it.type === '교과형').reduce((s, it) => s + it.need, 0) + openMust.filter((m) => m.course.type === '교과형').length;
  const immCount = card.items.filter((it) => it.type === '몰입형').reduce((s, it) => s + it.need, 0) + openMust.filter((m) => m.course.type === '몰입형').length;
  return (
    <Card className={`flex flex-col p-4 ${card.rank === 1 ? 'border-pnu-300' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={`text-[15px] font-bold tnum ${card.rank === 1 ? 'text-pnu-700' : 'text-slate-400'}`}>{card.rank}</span>
          <span className="text-[11.5px] font-medium text-slate-500">{card.combined ? card.levelLabel : card.level}</span>
          {card.met ? <Pill tone="solid">이미 충족</Pill> : null}
        </div>
        <span className="text-[11.5px] text-slate-500">남은 과목 <span className="tnum text-[14px] font-bold text-slate-900">{card.remainingCount}</span>개</span>
      </div>

      <h3 className="mt-1.5 text-[13.5px] font-semibold leading-snug text-slate-900">{card.combined ? card.title : card.short}</h3>
      <div className="mt-0.5 text-[11px] text-slate-500">교과형 {courseCount} · 몰입형 {immCount}과목 필요</div>

      {card.remainingCount === 0 && !card.combined ? (
        <div className="mt-2.5 border-l-2 border-pnu-300 pl-2 text-[12px] leading-relaxed text-slate-700">
          지금 고른 과목만으로 이 모델의 요건을 충족합니다. 최종 이수 인정은 사업단 학사 시스템의 공식 기록을 기준으로 합니다.
        </div>
      ) : null}

      <div className="mt-3 space-y-2.5">
        {card.items.map((it) => (
          <div key={`${it.cat}-${it.need}`} className="border-t border-slate-100 pt-2.5">
            <div className="mb-1 flex items-baseline gap-1.5">
              <span className="text-[12px] font-semibold text-slate-800">{it.catLabel}</span>
              <span className="text-[11px] text-slate-500">{it.need}과목 필요</span>
              {it.options.length > it.need ? <span className="text-[11px] text-slate-500">아래 {it.options.length}과목 중 {it.need}과목</span> : null}
            </div>
            <ul className="divide-y divide-slate-100">
              {it.options.map((op) => {
                const oldExcluded = selection[op.courseId] && selection[op.courseId].old;
                return (
                  <li key={op.courseId} className="py-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-[12px] font-medium text-slate-800">{op.name}</span>
                      <EligibilityChip status={op.eligibility.status} label={op.eligibility.label} />
                    </div>
                    <div className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{op.offeringLine}</div>
                    <div className="text-[11px] leading-relaxed text-slate-400">{op.nextTerm}</div>
                    {op.eligibility.status === 'ineligible' && op.eligibility.text ? <div className="mt-0.5 text-[11px] text-rose-700">조건: {op.eligibility.text}</div> : null}
                    {op.eligibility.status === 'eligible' && op.eligibility.text ? <div className="mt-0.5 text-[11px] text-slate-500">조건: {op.eligibility.text}</div> : null}
                    {oldExcluded ? <div className="mt-0.5 text-[11px] text-amber-700">이미 선택함(2026년 이전 수강) — 50% 한도로 미반영 상태라면 다시 들어야 합니다.</div> : null}
                    {op.note ? <div className="mt-0.5 text-[11px] text-slate-400">{op.note}</div> : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {card.mustItems.map((mm, i) => (
          <div key={i} className="border-l-2 border-amber-300 pl-2.5">
            <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
              <span className="text-[11.5px] font-semibold text-amber-900">{mm.kindLabel}</span>
              {mm.replace ? <span className="text-[11px] text-amber-800">과목 수 자리는 채워져 있어 1과목 교체가 필요합니다</span> : null}
            </div>
            <div className="text-[11.5px] leading-relaxed text-amber-900">{mm.text}</div>
            {mm.course ? (
              <div className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                {mm.course.offeringLine}
                {mm.course.eligibility.status !== 'na' ? <span className="ml-1 text-slate-500">· {mm.course.eligibility.text || mm.course.eligibility.label}</span> : null}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {card.warnings && card.warnings.length > 0 ? (
        <div className="mt-2 space-y-1">
          {card.warnings.map((w, i) => <div key={i} className={`border-l-2 pl-2 text-[11.5px] leading-relaxed ${w.type === 'old-rule' ? 'border-rose-300 text-rose-800' : 'border-slate-200 text-slate-600'}`}>{w.text}</div>)}
        </div>
      ) : null}

      <div className="mt-3 border-t border-slate-100 pt-2.5">
        <div className="text-[11px] text-slate-400">예상 최대 장학금</div>
        <div className="text-[14px] font-bold text-pnu-800">{card.scholarship.label}</div>
        <div className="text-[11px] leading-relaxed text-slate-500">트랙 이수 기준 충족 시 차등 지급 · 동일 레벨 중복 수혜 불가</div>
      </div>

      {card.conflict && card.discrepancies.some((d) => d.id !== 'd-50pct') ? (
        <div className="mt-2.5 space-y-1.5">{card.discrepancies.filter((d) => d.id !== 'd-50pct').map((d) => <DiscrepancyBox key={d.id} d={d} />)}</div>
      ) : null}

      <div className="mt-auto pt-3">
        <SourceRefs ids={card.refs} />
      </div>
    </Card>
  );
}
