import React, { useState } from 'react';
import { rules } from '../lib/data.js';
import { courseIndex, eligibilityForDept, getDept } from '../lib/engine.js';
import { contactFor } from '../lib/assistant.js';
import { buildICS } from '../lib/ics.js';
import { downloadText } from '../lib/download.js';
import { Card, EligibilityChip, Icon, SectionHeading, SourceRefs } from './ui.jsx';

const nameOf = (id) => courseIndex(rules).get(id).name;
const nextDay = (ymd) => new Date(Date.parse(`${ymd}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);

export default function PrepPanel({ deptId, grade, programId, setProgramId }) {
  const [done, setDone] = useState({});
  const p = rules.prep.find((x) => x.courseId === programId) || rules.prep[0];
  const off = rules.offerings[p.courseId];
  const dept = getDept(rules, deptId);
  const elig = dept ? eligibilityForDept(off, dept.id, dept.name) : null;
  const gradeOut = grade && off.eligibility.grades && !off.eligibility.grades.includes(grade);
  const contact = contactFor(rules, { text: `${nameOf(p.courseId)} ${p.courseId === 'c_sprint' ? '융합 AI' : ''}` });

  const tasks = [
    { id: 'elig', text: '지원 자격 확인', sub: off.eligibility.text },
    ...(p.selection ? [{ id: 'pcc', text: 'PCC(코딩테스트) 성적 준비', sub: p.selection.text, refs: p.selection.refs }] : []),
    ...(p.docs || []).map((d) => ({ id: d, text: d })),
  ];
  const key = (id) => `${p.courseId}:${id}`;
  const count = tasks.filter((t) => done[key(t.id)]).length;

  const saveReminder = () => {
    const ics = buildICS([{
      id: `remind_${p.courseId}`, summary: `${nameOf(p.courseId)} 모집 공고 확인`, start: p.remind, end: nextDay(p.remind), allDay: true,
      description: `공식 모집 일정이 아닙니다. 지난 모집(${p.last})을 기준으로 공고를 미리 확인하기 위한 알림입니다. 공고: swedu.pusan.ac.kr`,
    }], { calendarName: 'BootCompass 모집 공고 확인 알림' });
    downloadText(`bootcompass-${p.courseId}.ics`, ics, 'text/calendar;charset=utf-8');
  };

  return (
    <div>
      <SectionHeading title="신청 준비" desc="과정별 자격, 준비할 서류, 지난 모집 시기를 한곳에서 확인합니다. 최근 모집 공고 기준이며 다음 모집에서 바뀔 수 있습니다." />
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="과정 선택">
        {rules.prep.map((x) => (
          <button key={x.courseId} type="button" onClick={() => setProgramId(x.courseId)} aria-pressed={x.courseId === p.courseId}
            className={`rounded-md border px-3 py-1.5 text-[12.5px] font-medium ${x.courseId === p.courseId ? 'border-pnu-700 bg-pnu-700 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-pnu-400'}`}>{nameOf(x.courseId)}</button>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <div className="flex items-baseline justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-[14px] font-bold text-slate-900">준비할 것</h2>
            <span className="tnum text-[12px] text-slate-500">{count}/{tasks.length} 완료</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {tasks.map((t) => (
              <li key={t.id}>
                <label className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-slate-50">
                  <input type="checkbox" className="bc-check mt-0.5 h-4 w-4 shrink-0" checked={!!done[key(t.id)]} onChange={(e) => setDone({ ...done, [key(t.id)]: e.target.checked })} />
                  <span>
                    <span className={`block text-[13.5px] font-medium ${done[key(t.id)] ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{t.text}</span>
                    {t.sub ? <span className="mt-0.5 block text-[12px] leading-relaxed text-slate-600">{t.sub}</span> : null}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {!p.docs ? <p className="border-t border-slate-100 px-4 py-3 text-[12px] leading-relaxed text-slate-600">이 과정의 제출 서류는 공식 자료에 적혀 있지 않습니다. 모집 공고가 나오면 확인하세요.</p> : null}
        </Card>

        <Card className="space-y-4 px-4 py-4 lg:col-span-5">
          <div>
            <div className="text-[12px] text-slate-500">내 자격</div>
            <div className="mt-1 text-[13px] text-slate-800">
              {elig ? <><EligibilityChip status={gradeOut ? 'ineligible' : elig.status} label={gradeOut ? `${grade}학년은 최근 모집 대상 아님` : elig.label} /> <span className="ml-1">{dept.name}{grade ? ` ${grade}학년` : ''} 기준</span></> : '홈에서 학과를 말하거나 이수 확인에서 학과를 고르면 표시됩니다.'}
            </div>
          </div>
          <div>
            <div className="text-[12px] text-slate-500">지난 모집</div>
            <div className="tnum mt-0.5 text-[15px] font-bold text-slate-900">{p.last}</div>
            <div className="text-[12px] text-slate-600">다음 모집 일정은 아직 공고되지 않았습니다.</div>
          </div>
          <div>
            <button type="button" onClick={saveReminder} className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-pnu-300 bg-pnu-50 px-3 py-2 text-[12.5px] font-semibold text-pnu-800 hover:bg-pnu-100">
              <Icon name="calendar" size={14} /> {p.remind.replace(/-/g, '.')} 공고 확인 알림 저장
            </button>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">공식 일정이 아니라, 지난 모집 시작 1주 전에 맞춘 캘린더 알림(.ics)입니다.</p>
          </div>
          <div className="border-t border-slate-100 pt-3 text-[12.5px] text-slate-700">
            문의 {contact.team} <a href={`tel:${contact.phone}`} className="font-semibold text-pnu-800 hover:underline">{contact.phone}</a>
          </div>
          <SourceRefs ids={p.refs} />
        </Card>
      </div>
    </div>
  );
}
