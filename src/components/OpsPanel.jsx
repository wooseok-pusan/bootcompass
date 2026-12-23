import React, { useMemo, useState } from 'react';
import { rules } from '../lib/data.js';
import { contentWords } from '../lib/qa.js';
import { clearLocalLog, readLocalLog } from '../lib/askClient.js';
import { downloadText } from '../lib/download.js';
import { Card, DiscrepancyBox, SectionHeading } from './ui.jsx';

// 주제가 같거나 핵심어가 절반 이상 겹치는 질문을 묶는다
function groupQuestions(items) {
  const groups = [];
  for (const it of items) {
    const words = new Set(contentWords(it.q));
    const g = groups.find((x) => {
      if (it.topic || x.topic) return it.topic === x.topic;
      const inter = [...words].filter((w) => x.words.has(w)).length;
      return x.items[0].q === it.q || (inter > 0 && inter / new Set([...words, ...x.words]).size >= 0.5);
    });
    if (g) g.items.push(it);
    else groups.push({ topic: it.topic, words, items: [it] });
  }
  return groups.sort((a, b) => b.items.length - a.items.length);
}
// 스프레드시트에서 수식으로 실행되지 않도록 첫 글자를 막는다
const cell = (v) => `"${String(v ?? '').replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;

export default function OpsPanel({ status }) {
  const [items, setItems] = useState(() => readLocalLog());
  const [source, setSource] = useState('local');
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(-1);
  const groups = useMemo(() => groupQuestions(items), [items]);

  const load = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const r = await fetch('api/insights', { headers: { 'x-admin-key': key } });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setItems(d.items); setSource('server');
    } catch (err) { setError(err.message || '불러오지 못했습니다.'); }
  };
  const copy = async (g, i) => {
    const text = `Q. ${g.items[0].q}\nA. (답변을 작성해 주세요)\n\n비슷한 질문 ${g.items.length}건\n${[...new Set(g.items.map((x) => x.q))].map((q) => `- ${q}`).join('\n')}`;
    try { await navigator.clipboard.writeText(text); setCopied(i); setTimeout(() => setCopied(-1), 1500); } catch { setError('복사하지 못했습니다. 브라우저의 클립보드 권한을 확인하세요.'); }
  };
  const csv = () => downloadText('unanswered-questions.csv', `\ufeff날짜,주제,질문\r\n${items.map((x) => [x.at, x.topic, x.q].map(cell).join(',')).join('\r\n')}`, 'text/csv;charset=utf-8');

  return (
    <div>
      <SectionHeading title="사업단용 화면" desc="학생이 물었지만 공식 자료에 답이 없던 질문과, 자료마다 다르게 적힌 부분을 모았습니다. FAQ와 안내 자료를 고칠 때 쓰세요." />
      <div className="grid items-start gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[14px] font-bold text-slate-900">답하지 못한 질문 <span className="tnum font-normal text-slate-500">{items.length}건</span></h2>
            {items.length ? (
              <span className="flex gap-3 text-[12px]">
                <button type="button" onClick={csv} className="font-medium text-pnu-700 hover:underline">CSV 내려받기</button>
                {source === 'local' ? <button type="button" onClick={() => { clearLocalLog(); setItems([]); }} className="text-slate-500 hover:underline">기록 지우기</button> : null}
              </span>
            ) : null}
          </div>
          <p className="mb-2.5 text-[12px] leading-relaxed text-slate-600">
            {source === 'server' ? '모든 학생의 질문을 모은 목록입니다. 학번·전화번호로 보이는 숫자와 이메일은 가려져 있습니다.' : '지금은 이 브라우저에서 나온 질문만 보입니다.'}
          </p>
          {status.store && source === 'local' ? (
            <form onSubmit={load} className="mb-3 flex gap-2">
              <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="열람 키" aria-label="열람 키" className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-[13px] outline-none focus:border-pnu-400" />
              <button type="submit" disabled={!key} className="rounded-md bg-pnu-700 px-3 text-[12.5px] font-semibold text-white disabled:opacity-50">전체 불러오기</button>
            </form>
          ) : null}
          {error ? <p role="alert" className="mb-2 text-[12.5px] text-rose-700">{error}</p> : null}
          <Card>
            {groups.length === 0 ? <p className="px-4 py-8 text-center text-[13px] text-slate-500">아직 답하지 못한 질문이 없습니다.</p> : (
              <ul className="divide-y divide-slate-100">
                {groups.map((g, i) => (
                  <li key={i} className="flex items-start gap-3 px-4 py-3">
                    <span className="tnum w-9 shrink-0 text-[15px] font-bold text-pnu-800">{g.items.length}건</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-slate-900">{g.topic || g.items[0].q}</div>
                      <div className="text-[12px] leading-relaxed text-slate-500">{[...new Set(g.items.map((x) => x.q))].filter((q) => g.topic || q !== g.items[0].q).slice(0, 4).join(' / ')}</div>
                    </div>
                    <button type="button" onClick={() => copy(g, i)} className="shrink-0 text-[12px] font-medium text-pnu-700 hover:underline">{copied === i ? '복사했습니다' : 'FAQ 초안 복사'}</button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        <section className="lg:col-span-5">
          <h2 className="mb-2 text-[14px] font-bold text-slate-900">확인이 필요한 안내 <span className="tnum font-normal text-slate-500">{rules.discrepancies.length}건</span></h2>
          <p className="mb-2.5 text-[12px] leading-relaxed text-slate-600">같은 내용이 자료마다 다르게 적혀 있거나 해석이 필요한 항목입니다.</p>
          <div className="space-y-1.5">{rules.discrepancies.map((d) => <DiscrepancyBox key={d.id} d={d} />)}</div>
        </section>
      </div>
    </div>
  );
}
