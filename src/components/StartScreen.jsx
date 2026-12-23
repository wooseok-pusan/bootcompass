import React, { useState } from 'react';
import { rules } from '../lib/data.js';
import { Icon, SourceRefs } from './ui.jsx';
import PrivacyNote from './PrivacyNote.jsx';

const EXAMPLES = [
  '전자공학과 3학년이고 2025년에 데이터마이닝 들었어. 이제 뭐 들어야 돼?',
  '컴공 4학년인데 남은 학기에 고급형 가능해?',
  '코딩을 못해도 지원할 수 있어?',
];
const FACTS = [
  { label: '이수 단계', value: '초급 · 중급 · 고급', sub: '이수 모델 8개', refs: ['ppt-14-2'] },
  { label: '장학금', value: '1인당 최대 200만원', sub: '고급형 100 · 중급형 50 · 마일스톤 50만원 이내', refs: ['ppt-8-1'] },
  { label: '2026년 이전 수강', value: '50% 이내 인정', sub: '이수조건 기준', refs: ['ppt-14-3'] },
];

export default function StartScreen({ onAsk, onPickDept, status }) {
  const [q, setQ] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (q.trim()) onAsk(q.trim());
  };
  return (
    <div className="mx-auto max-w-3xl space-y-10 pb-4 pt-6 sm:pt-12">
      <section>
        <h1 className="text-[26px] font-bold leading-tight tracking-tight text-slate-900 sm:text-[32px]">학과와 들은 과목을 말해 주세요</h1>
        <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600">부트캠프에서 어디까지 이수했고 다음에 무엇을 하면 되는지, 공식 자료의 근거와 함께 알려 드립니다.</p>

        <form onSubmit={submit} className="mt-5 rounded-lg border border-slate-300 bg-white p-2 focus-within:border-pnu-500 focus-within:ring-2 focus-within:ring-pnu-100">
          <textarea value={q} onChange={(e) => setQ(e.target.value)} rows={2} maxLength={300} aria-label="내 상황이나 질문"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e); }}
            placeholder="예: 전자공학과 3학년이고 2025년에 데이터마이닝 들었어. 이제 뭐 들어야 돼?"
            className="block w-full resize-none bg-transparent px-2 py-1.5 text-[15px] leading-relaxed text-slate-900 outline-none placeholder:text-slate-500" />
          <div className="flex justify-end">
            <button type="submit" disabled={!q.trim()} className="inline-flex items-center gap-1.5 rounded-md bg-pnu-700 px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-pnu-800 disabled:opacity-50">확인하기 <Icon name="arrow" size={14} /></button>
          </div>
        </form>
        <PrivacyNote status={status} className="mt-2" />

        <ul className="mt-4 space-y-1.5">
          {EXAMPLES.map((s) => (
            <li key={s}><button type="button" onClick={() => onAsk(s)} className="text-left text-[13px] text-pnu-800 underline-offset-2 hover:underline">{s}</button></li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-[13.5px] font-semibold text-slate-800">직접 골라서 확인하기</h2>
        <div className="flex flex-wrap gap-1.5">
          {rules.departments.map((d) => (
            <button key={d.id} type="button" onClick={() => onPickDept(d.id)} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-[13px] font-medium text-slate-700 hover:border-pnu-400 hover:text-pnu-800">{d.name}</button>
          ))}
        </div>
      </section>

      <dl className="grid gap-5 border-t border-slate-200 pt-6 sm:grid-cols-3">
        {FACTS.map((f) => (
          <div key={f.label}>
            <dt className="text-[12px] text-slate-500">{f.label}</dt>
            <dd className="mt-0.5 text-[15px] font-bold text-slate-900">{f.value}</dd>
            <dd className="text-[12px] text-slate-600">{f.sub}</dd>
            <dd><SourceRefs ids={f.refs} withLabel={false} /></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
