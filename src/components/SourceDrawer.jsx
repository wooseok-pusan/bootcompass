import React, { useEffect } from 'react';
import { chunkMap } from '../lib/data.js';
import { Icon, printedSlide } from './ui.jsx';

const SOURCE_DOC = {
  ppt: '(참조) 부트캠프 사업설명 PPT · 21장 (2026-12-21 배포)',
  brochure: '(참조) 부트캠프 브로슈어 · 16쪽 (261221 브로슈어 4.2)',
  site_planner: 'swcss.pusan.ac.kr/my-page/completion-planner · 부트캠프 트랙 이수 가이드 (2026-12-22 확인)',
  site_contest: 'swcss.pusan.ac.kr/bootcamp/15 · 2026 부트캠프 참여학생 AI 아이디어 공모전 상세 (2026-12-22 확인)',
  site_faq: 'swcss.pusan.ac.kr/bootcamp/faq · FAQ 1건 (2026-12-22 확인)',
  site_list: 'swcss.pusan.ac.kr/bootcamp · 모집 카드 (2026-12-22 확인)',
  notice: 'swedu.pusan.ac.kr 공고문 · 부트캠프 참여학생 AI 아이디어 공모전 (2026-12-21)',
};

export default function SourceDrawer({ ids, onClose }) {
  useEffect(() => {
    if (!ids || ids.length === 0) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ids, onClose]);

  if (!ids || ids.length === 0) return null;
  const items = ids.map((id) => chunkMap.get(id)).filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="근거 원문">
      <button type="button" aria-label="닫기" onClick={onClose} className="absolute inset-0 bg-slate-900/25" />
      <aside className="relative flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <div className="text-[11px] font-medium text-pnu-700">공식 자료 원문</div>
            <div className="text-[14px] font-bold text-slate-900">원문에서 발췌한 문장</div>
          </div>
          <button type="button" onClick={onClose} aria-label="근거 패널 닫기" className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            <Icon name="close" size={17} />
          </button>
        </div>
        <div className="thin-scroll flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {items.map((c) => (
            <article key={c.id} className="rounded-md border border-slate-200 p-3.5">
              <div className="mb-1 flex flex-wrap items-baseline gap-2">
                <span className="text-[11.5px] font-semibold text-pnu-700">{c.ref}</span>
                {printedSlide(c) ? <span className="text-[11.5px] text-slate-600">PDF 쪽수 기준 · 슬라이드 인쇄 번호 {printedSlide(c)}</span> : null}
                <span className="text-[11px] text-slate-400">{c.asOf} 기준</span>
              </div>
              <div className="mb-1 text-[12.5px] font-semibold text-slate-800">{c.title}</div>
              <p className="text-[13px] leading-relaxed text-slate-700">{c.text}</p>
              <div className="mt-2.5 border-t border-slate-100 pt-2 text-[11px] leading-relaxed text-slate-500">
                <div className="font-medium text-slate-600">출처</div>
                <div>{SOURCE_DOC[c.source] || c.sourceLabel}</div>
              </div>
            </article>
          ))}
          <p className="text-[11px] leading-relaxed text-slate-500">
            발췌문은 공식 자료의 내용을 옮긴 것입니다. 표와 이미지는 문장으로 풀어 적었습니다.
          </p>
        </div>
      </aside>
    </div>
  );
}
