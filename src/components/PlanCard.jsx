import React from 'react';
import { rules } from '../lib/data.js';
import { deptLabel } from '../lib/assistant.js';
import { Card, EligibilityChip, Icon, SourceRefs } from './ui.jsx';

// 상황 진단 답변: 이해한 내용 → 결론 → 할 일 → 확인할 점
export default function PlanCard({ a, onTrack, onDept, onEdit, onPrep }) {
  const p = a.plan;
  const s = p.situation;
  const dept = deptLabel(rules, s);
  const facts = [
    dept, s.grade ? `${s.grade}학년` : null,
    ...p.named.map((c) => (c.year ? `${c.name} (${c.year}년)` : c.name)),
  ].filter(Boolean);
  const immersion = p.steps.flatMap((st) => st.options).find((o) => rules.prep.some((x) => x.courseId === o.id) && o.status === 'eligible');

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-[12px]">
        <span className="text-slate-500">이렇게 이해했어요</span>
        {facts.map((f) => <span key={f} className="rounded bg-white px-1.5 py-0.5 font-medium text-slate-800 ring-1 ring-slate-200">{f}</span>)}
        {p.type === 'plan' ? <button type="button" onClick={() => onEdit(p)} className="ml-auto font-medium text-pnu-700 underline-offset-2 hover:underline">고치기</button> : null}
      </div>

      <div className="space-y-4 px-4 py-4">
        <div>
          <p className="text-[16px] font-bold leading-snug text-slate-900">{p.headline}</p>
          {a.explanation ? <p className="mt-2 text-[13.5px] leading-[1.75] text-slate-700">{a.explanation}</p> : null}
        </div>

        {p.type === 'need_dept' ? (
          <div className="flex flex-wrap gap-1.5">
            {rules.departments.map((d) => (
              <button key={d.id} type="button" onClick={() => onDept(d)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[12.5px] font-medium text-slate-700 hover:border-pnu-400 hover:text-pnu-800">{d.name}</button>
            ))}
          </div>
        ) : null}

        {p.trackAssumed ? (
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="mr-1 text-slate-500">관심 트랙을 고르면 다시 계산합니다</span>
            {p.tracks.map((t) => (
              <button key={t.id} type="button" onClick={() => onTrack(p, t.id)} aria-pressed={t.id === p.trackId}
                className={`rounded-md border px-2 py-1 font-medium ${t.id === p.trackId ? 'border-pnu-700 bg-pnu-50 text-pnu-800' : 'border-slate-200 text-slate-600 hover:border-pnu-300'}`}>{t.name}</button>
            ))}
          </div>
        ) : null}

        {p.steps.length > 0 ? (
          <div>
            {p.type === 'plan' && p.target ? <div className="mb-1.5 text-[12.5px] font-semibold text-slate-800">{s.goal && !p.metLevels.length && p.target.levelKey !== s.goal ? `대신 이룰 수 있는 목표: ${p.target.level}` : `${p.target.level}까지 남은 것`}</div> : null}
            <ul className="divide-y divide-slate-100 border-y border-slate-100">
              {p.steps.map((st, i) => (
                <li key={i} className="py-2.5">
                  <div className="text-[13px] font-semibold text-slate-900">{st.title}</div>
                  {st.detail ? <div className="text-[12px] text-slate-500">{st.detail}</div> : null}
                  {st.options.length > 0 ? (
                    <ul className="mt-1.5 space-y-1">
                      {st.options.map((o) => (
                        <li key={o.id} className="flex flex-wrap items-center gap-x-2 text-[13px] text-slate-800">
                          <span>{o.name}</span>
                          <EligibilityChip status={o.status} label={o.label} />
                          {o.when ? <span className="tnum text-[11.5px] text-slate-500">지난 모집 {o.when.replace(/^(신청|모집)\s*/, '')}</span> : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
            {p.type === 'plan' ? <p className="mt-1.5 text-[11.5px] text-slate-500">2027학년도 개설·모집 일정은 아직 공식 자료에 없습니다.</p> : null}
          </div>
        ) : null}

        {p.cautions.map((c, i) => (
          <div key={i} className={`border-l-2 pl-3 text-[12.5px] leading-relaxed ${c.important ? 'border-amber-400 text-slate-800' : 'border-slate-200 text-slate-600'}`}>
            {c.text} <SourceRefs ids={c.refs} withLabel={false} className="ml-1" />
          </div>
        ))}

        {p.type === 'plan' ? (
          <div className="flex flex-wrap items-center gap-2">
            {immersion ? (
              <button type="button" onClick={() => onPrep(p, immersion.id)} className="inline-flex items-center gap-1.5 rounded-md bg-pnu-700 px-3 py-2 text-[12.5px] font-semibold text-white hover:bg-pnu-800">
                {immersion.name} 신청 준비 <Icon name="arrow" size={13} />
              </button>
            ) : null}
            <a href={`tel:${p.contact.phone}`} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-[12.5px] font-medium text-slate-700 hover:border-pnu-300">
              <Icon name="phone" size={13} /> {p.contact.team} {p.contact.phone}
            </a>
          </div>
        ) : null}

        <div className="border-t border-slate-100 pt-2.5"><SourceRefs ids={p.refs} /></div>
      </div>
    </Card>
  );
}
