import React, { useEffect, useRef, useState } from 'react';
import { qaData, rules } from '../lib/data.js';
import PlanCard from './PlanCard.jsx';
import PrivacyNote from './PrivacyNote.jsx';
import { Card, Icon, SectionHeading, SourceLink, SourceRefs, shortRef } from './ui.jsx';

export default function AskPanel({ turns, asking, onAsk, status, onTrack, onEdit, onPrep }) {
  const [text, setText] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    if (turns.length > 0) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns.length, asking]);

  const submit = (e) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || asking) return;
    setText('');
    onAsk(q);
  };

  return (
    <div>
      <SectionHeading
        title="질문하기"
        desc="공식 자료에 있는 내용만 답합니다. 학과와 들은 과목을 함께 말하면 이수 현황까지 계산합니다. 출처를 누르면 원문을 볼 수 있습니다."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {/* 질문 입력 */}
          <Card className="p-3.5">
            <form onSubmit={submit} className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Icon name="search" size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={text} onChange={(e) => setText(e.target.value)} placeholder="학과와 들은 과목, 또는 궁금한 점을 적어 주세요"
                  aria-label="질문 입력" className="w-full rounded-md border border-slate-300 bg-white py-2 pl-8 pr-3 text-[13px] outline-none focus:border-pnu-400 focus:ring-2 focus:ring-pnu-100" />
              </div>
              <button type="submit" disabled={asking || !text.trim()}
                className="shrink-0 rounded-md bg-pnu-700 px-3.5 py-2 text-[12.5px] font-semibold text-white transition hover:bg-pnu-800 disabled:cursor-not-allowed disabled:opacity-50">
                {asking ? '찾는 중…' : '질문'}
              </button>
            </form>
            <PrivacyNote status={status} className="mt-1.5" />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {qaData.suggested.map((s) => (
                <button key={s} type="button" onClick={() => !asking && onAsk(s)} className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11.5px] text-slate-600 transition hover:border-pnu-300 hover:text-pnu-800">{s}</button>
              ))}
            </div>
          </Card>

          {turns.length === 0 ? (
            <Card className="px-4 py-4">
              <div className="mb-2 text-[12.5px] font-semibold text-slate-800">이렇게 답합니다</div>
              <ul className="space-y-1.5 text-[12px] leading-relaxed text-slate-600">
                <li><span className="mr-1.5 text-slate-400">·</span>공식 자료(사업설명 PPT·브로슈어·접수 사이트·공고문)에서 근거 문장을 찾아 답합니다.</li>
                <li><span className="mr-1.5 text-slate-400">·</span>답변 문장 옆에 붙은 출처를 누르면 원문을 그대로 보여 드립니다.</li>
                <li><span className="mr-1.5 text-slate-400">·</span>자료마다 내용이 다르면 두 문장을 함께 보여 드립니다.</li>
                <li><span className="mr-1.5 text-slate-400">·</span>자료에 없는 내용(일정 변경, 장학금 입금일 등)은 추측하지 않고 AI융합교육원 문의처를 안내합니다.</li>
              </ul>
            </Card>
          ) : null}

          <div className="space-y-5">
            {turns.map((t, i) => (
              <div key={i} data-turn-done={t.a ? "" : undefined} className="space-y-2">
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-lg bg-slate-100 px-3 py-2 text-[12.5px] font-medium leading-relaxed text-slate-800">{t.q}</div>
                </div>
                {t.a?.kind === 'plan' ? (
                  <PlanCard a={t.a} onEdit={onEdit} onPrep={onPrep} onTrack={(plan, id) => onTrack(i, plan, id)} onDept={(d) => onAsk(d.name, { pending: true })} />
                ) : t.a ? <AnswerCard a={t.a} /> : (
                  <Card className="flex items-center gap-2 p-3.5 text-[12px] text-slate-500">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pnu-500" /> 공식 자료에서 근거를 찾고 있습니다…
                  </Card>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>
        </div>

        {/* 사이드 안내 */}
        <aside className="space-y-4 lg:col-span-4">
          <Card className="px-4 py-4">
            <div className="mb-1.5 text-[12.5px] font-semibold text-slate-800">자료에 없는 질문은?</div>
            <p className="text-[12px] leading-relaxed text-slate-600">답을 지어내지 않고 “공식 자료에 확인되지 않는 내용”이라고 안내한 뒤, AI융합교육원 문의처로 연결합니다.</p>
            <div className="mt-2.5 space-y-1 text-[12px]">
              <a href={`tel:${rules.meta.primaryContact.phone}`} className="flex items-center gap-2 font-medium text-pnu-800 hover:underline"><Icon name="phone" size={13} /> {rules.meta.primaryContact.phone}</a>
              <a href={`mailto:${rules.meta.primaryContact.email}`} className="flex items-center gap-2 font-medium text-pnu-800 hover:underline"><Icon name="mail" size={13} /> {rules.meta.primaryContact.email}</a>
            </div>
            <SourceRefs ids={['ppt-20-1', 'broc-14-2']} className="mt-1.5" />
          </Card>

          <Card className="px-4 py-4">
            <div className="mb-1.5 text-[12.5px] font-semibold text-slate-800">답변 기준 문서</div>
            <ul className="space-y-0.5 text-[11.5px] leading-relaxed text-slate-600">
              <li>사업설명 PPT 21장 (2026-12-21)</li>
              <li>브로슈어 16쪽 (261221 브로슈어 4.2)</li>
              <li>접수 사이트 상세·FAQ·이수 가이드·모집 카드</li>
              <li>공고문 (2026-12-21)</li>
            </ul>
            <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-0.5">
              <SourceLink id="ppt-14-1" label="PPT 14p" />
              <SourceLink id="broc-11-1" label="브로슈어 11p" />
              <SourceLink id="site-planner-4" label="이수 가이드" />
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function AnswerCard({ a }) {
  const isRefused = a.status === 'refused';
  const contact = a.contact || { phone: '051-510-1526', email: 'gahyun929@pusan.ac.kr' };
  const seen = new Set();
  const citeIds = a.citations.map((c) => c.id).filter((id) => (seen.has(id) ? false : (seen.add(id), true)));
  const relatedIds = (a.relatedChunks || []).map((c) => c.id);

  return (
    <Card className={`overflow-hidden ${isRefused ? 'border-amber-300' : ''}`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-3.5 py-2">
        {isRefused ? (
          <span className="text-[11.5px] font-semibold text-amber-800">공식 자료에 없는 내용 — 답변 보류</span>
        ) : (
          <span className="text-[11.5px] font-semibold text-pnu-700">공식 자료 근거 답변</span>
        )}
        {a.mode === 'ai' ? <span className="text-[11px] text-slate-500">· AI가 작성하고 출처를 대조했습니다</span> : null}
        {a.mode === 'retrieval' ? <span className="text-[11px] text-slate-500">· 질문과 가장 가까운 원문 발췌</span> : null}
        {a.notice ? <span className="text-[11px] text-amber-800">· {a.notice}</span> : null}
      </div>

      <div className="space-y-2.5 px-3.5 py-3">
        {a.answerParts.map((p, i) => (
          <div key={i} className="text-[13px] leading-[1.75] text-slate-800">
            <span>{p.text}</span>
            {(p.sources || []).length > 0 ? (
              <span className="ml-1 inline-flex flex-wrap gap-1.5 align-baseline">
                {(p.sources || []).map((c) => <SourceLink key={c.id} id={c.id} label={shortRef(c)} className="text-pnu-600" />)}
              </span>
            ) : null}
          </div>
        ))}

        {isRefused ? (
          <div className="border-l-2 border-amber-400 pl-3">
            <div className="text-[12px] font-semibold text-amber-900">{a.topic ? `질문 주제: ${a.topic}` : '공식 자료 범위 밖의 질문'}</div>
            <div className="mt-1.5 space-y-1 text-[12.5px]">
              {contact.team ? <div className="text-slate-700">{contact.team}</div> : null}
              <a href={`tel:${contact.phone}`} className="flex items-center gap-2 font-medium text-slate-800 hover:underline"><Icon name="phone" size={13} className="text-amber-700" /> {contact.phone}</a>
              <a href={`mailto:${contact.email}`} className="flex items-center gap-2 font-medium text-slate-800 hover:underline"><Icon name="mail" size={13} className="text-amber-700" /> {contact.email}</a>
            </div>
          </div>
        ) : null}

        {relatedIds.length > 0 ? (
          <div className="rounded-md bg-slate-50 px-3 py-2.5">
            <div className="text-[11.5px] font-medium text-slate-600">{isRefused ? '공식 자료에서 확인된 관련 사실' : '함께 보면 좋은 근거'}</div>
            {a.relatedNote ? <p className="mt-1 text-[12.5px] leading-relaxed text-slate-700">{a.relatedNote}</p> : null}
            <SourceRefs ids={relatedIds} className="mt-1.5" />
          </div>
        ) : null}

        {!isRefused && citeIds.length > 0 ? (
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t border-slate-100 pt-2.5">
            <span className="text-[11px] text-slate-400">출처</span>
            {citeIds.map((id) => <SourceLink key={id} id={id} />)}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
