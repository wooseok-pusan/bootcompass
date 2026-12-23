import React, { createContext, useContext } from 'react';
import { chunkMap } from '../lib/data.js';

export const SourceContext = createContext({ openSource: () => {} });

const PATHS = {
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <polygon points="15.5,8.5 13.2,13.2 8.5,15.5 10.8,10.8" />
    </>
  ),
  check: <polyline points="20 6 9 17 4 12" />,
  alert: (
    <>
      <path d="M10.3 3.7 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.7a2 2 0 0 0-3.4 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </>
  ),
  doc: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="17" x2="13" y2="17" />
    </>
  ),
  download: (
    <>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </>
  ),
  right: <polyline points="9 18 15 12 9 6" />,
  down: <polyline points="6 9 12 15 18 9" />,
  close: (
    <>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </>
  ),
  arrow: (
    <>
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </>
  ),
  route: (
    <>
      <circle cx="6" cy="19" r="2.5" />
      <circle cx="18" cy="5" r="2.5" />
      <path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5" />
    </>
  ),
  chat: (
    <>
      <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      <line x1="8" y1="9" x2="16" y2="9" />
      <line x1="8" y1="13" x2="13" y2="13" />
    </>
  ),
  award: (
    <>
      <circle cx="12" cy="8" r="5.5" />
      <path d="M8.5 13 7 22l5-3 5 3-1.5-9" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="16" y1="2" x2="16" y2="6" />
    </>
  ),
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.5 2.1L8 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2z" />,
  mail: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <polyline points="22 6 12 13 2 6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15.5 14" />
    </>
  ),
};

export function Icon({ name, size = 16, className = '', strokeWidth = 1.8 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {PATHS[name] || null}
    </svg>
  );
}

// 사업설명 PPT는 PDF 쪽수와 슬라이드에 인쇄된 번호가 다르다(2~11쪽 +1, 12~20쪽 +2)
export function printedSlide(c) {
  if (!c || c.source !== 'ppt') return null;
  const n = parseInt(c.locator, 10);
  if (!n || n < 2 || n > 20) return null;
  return n <= 11 ? n + 1 : n + 2;
}

// 원문 출처 링크에 쓰는 짧은 이름 — 예: "PPT 14p", "브로슈어 11p", "이수 가이드"
const SOURCE_SHORT = {
  ppt: (c) => `PPT ${(c.locator || '').replace('쪽', 'p')}`.trim(),
  brochure: (c) => `브로슈어 ${(c.locator || '').replace('쪽', 'p')}`.trim(),
  site_planner: () => '이수 가이드',
  site_contest: () => '공모전 안내',
  site_faq: () => '사이트 FAQ',
  site_list: () => '모집 카드',
  notice: () => '공고문',
};

export function shortRef(c) {
  if (!c) return '';
  const fn = SOURCE_SHORT[c.source];
  return fn ? fn(c) : c.sourceLabel;
}

// 조용한 인라인 출처 링크 — 클릭하면 원문 패널이 열린다
export function SourceLink({ id, label, className = '' }) {
  const { openSource } = useContext(SourceContext);
  const c = chunkMap.get(id);
  if (!c) return null;
  return (
    <button type="button" onClick={() => openSource([id])} title={`${c.ref}${printedSlide(c) ? ` (슬라이드 인쇄 번호 ${printedSlide(c)})` : ''} — 원문 보기`}
      className={`align-baseline text-[11.5px] text-slate-500 underline-offset-2 transition hover:text-pnu-700 hover:underline ${className}`}>
      {label || shortRef(c)}
    </button>
  );
}

export function SourceRefs({ ids, label = '근거', className = '', withLabel = true }) {
  if (!ids || ids.length === 0) return null;
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${className}`}>
      {withLabel && label ? <span className="text-[11.5px] text-slate-500">{label}</span> : null}
      {ids.map((id) => <SourceLink key={id} id={id} />)}
    </span>
  );
}

// 상태 표시용 — 꼭 필요한 곳에만 쓴다
export function Pill({ children, tone = 'slate', className = '' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-600',
    blue: 'bg-pnu-50 text-pnu-800',
    solid: 'bg-pnu-700 text-white',
    green: 'bg-pnu-50 text-pnu-800',
    amber: 'bg-amber-50 text-amber-800',
    red: 'bg-rose-50 text-rose-700',
  };
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold leading-4 ${tones[tone] || tones.slate} ${className}`}>{children}</span>;
}

export function ProgressBar({ value, tone = 'blue', className = '' }) {
  const colors = { blue: 'bg-pnu-700', green: 'bg-pnu-700', amber: 'bg-amber-500', slate: 'bg-slate-300' };
  return (
    <div className={`h-1 w-full overflow-hidden rounded-full bg-slate-100 ${className}`}>
      <div className={`h-full rounded-full ${colors[tone] || colors.blue} transition-all`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function EligibilityChip({ status, label }) {
  const map = {
    eligible: 'bg-pnu-50 text-pnu-800',
    ineligible: 'bg-rose-50 text-rose-700',
    unknown: 'bg-slate-100 text-slate-600',
    na: 'bg-slate-100 text-slate-500',
  };
  return <span className={`inline-flex items-center whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold leading-4 ${map[status] || map.unknown}`}>{label}</span>;
}

export function Card({ children, className = '' }) {
  return <div className={`rounded-lg border border-slate-200 bg-white ${className}`}>{children}</div>;
}

// 담백한 한 줄 각주/주의 문구
export function Notice({ tone = 'slate', title, children, className = '' }) {
  const tones = {
    slate: 'border-slate-300',
    blue: 'border-pnu-300',
    amber: 'border-amber-400',
    red: 'border-rose-400',
    green: 'border-pnu-300',
  };
  return (
    <div className={`border-l-2 pl-3 text-[12px] leading-relaxed text-slate-700 ${tones[tone] || tones.slate} ${className}`}>
      {title ? <div className="mb-0.5 text-[12px] font-semibold text-slate-800">{title}</div> : null}
      {children}
    </div>
  );
}

// 자료 간 차이/상충 — 두 문장 병기 + 근거 (접힘)
export function DiscrepancyBox({ d, defaultOpen = false }) {
  return (
    <details className="group rounded-md border border-slate-200 bg-white" open={defaultOpen}>
      <summary className="flex items-center gap-2 px-3 py-2 text-[12px] font-medium text-slate-700">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
        <span className="flex-1">자료 간 차이 · {d.topic}</span>
        <Icon name="down" size={12} className="shrink-0 text-slate-400 transition group-open:rotate-180" />
      </summary>
      <div className="space-y-2 border-t border-slate-100 px-3 py-2.5 text-[12px] leading-relaxed text-slate-700">
        <div>
          <div className="text-[11px] font-medium text-slate-400">{d.a.label}</div>
          <div>{d.a.text}</div>
          <SourceRefs ids={d.a.refs} withLabel={false} className="mt-0.5" />
        </div>
        <div className="border-t border-slate-100 pt-2">
          <div className="text-[11px] font-medium text-slate-400">{d.b.label}</div>
          <div>{d.b.text}</div>
          <SourceRefs ids={d.b.refs} withLabel={false} className="mt-0.5" />
        </div>
        {d.note ? <div className="text-slate-600"><span className="font-medium">정리</span> · {d.note}</div> : null}
        <div className="text-[11px] text-slate-400">확정은 사업단 문의로 확인하세요.</div>
      </div>
    </details>
  );
}

export function SectionHeading({ title, desc, right, className = '' }) {
  return (
    <div className={`mb-5 flex flex-wrap items-end justify-between gap-3 ${className}`}>
      <div>
        <h1 className="text-[19px] font-bold tracking-tight text-slate-900">{title}</h1>
        {desc ? <p className="mt-1 max-w-3xl text-[12.5px] leading-relaxed text-slate-500">{desc}</p> : null}
      </div>
      {right}
    </div>
  );
}
