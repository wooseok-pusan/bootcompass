import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { rules } from './lib/data.js';
import { eligibleTracks } from './lib/engine.js';
import { askQuestion, fetchStatus } from './lib/askClient.js';
import { buildPlan, contactFor, planAnswer } from './lib/assistant.js';
import { SourceContext } from './components/ui.jsx';
import StartScreen from './components/StartScreen.jsx';
import Diagnose from './components/Diagnose.jsx';
import Roadmap from './components/Roadmap.jsx';
import AskPanel from './components/AskPanel.jsx';
import MilestonePanel from './components/MilestonePanel.jsx';
import PrepPanel from './components/PrepPanel.jsx';
import PrivacyNote from './components/PrivacyNote.jsx';
import OpsPanel from './components/OpsPanel.jsx';
import SourceDrawer from './components/SourceDrawer.jsx';

const TABS = [
  { id: 'ask', label: '질문하기' },
  { id: 'diagnose', label: '이수 확인' },
  { id: 'roadmap', label: '다음 학기' },
  { id: 'prep', label: '신청 준비' },
  { id: 'milestone', label: '마일스톤' },
];

export default function App() {
  const [tab, setTab] = useState('home');
  const [diag, setDiag] = useState({ deptId: null, trackId: null, selection: {}, applyOldRule: true });
  const [msState, setMsState] = useState({});
  const [turns, setTurns] = useState([]);
  const [asking, setAsking] = useState(false);
  const [sourceIds, setSourceIds] = useState([]);
  const [status, setStatus] = useState({ server: false, ai: false, store: false });
  const [profile, setProfile] = useState(null); // 대화에서 말한 학과·학년·과목(새로고침하면 사라짐)
  const [programId, setProgramId] = useState('c_dl_pbl');
  const statusRef = useRef(null);
  if (!statusRef.current) statusRef.current = fetchStatus();
  useEffect(() => { statusRef.current.then(setStatus); }, []);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' }); }, [tab]);

  const updateDiag = useCallback((patch) => setDiag((prev) => ({ ...prev, ...patch })), []);

  const startWithDept = useCallback((deptId) => {
    const elig = eligibleTracks(rules, deptId);
    setDiag((prev) => ({
      ...prev,
      deptId,
      trackId: elig.some((t) => t.id === prev.trackId) ? prev.trackId : (elig[0]?.id || null),
    }));
    setTab('diagnose');
  }, []);

  const askNow = useCallback(async (question, opts = {}) => {
    const q = String(question || '').trim();
    if (!q || asking) return;
    setAsking(true);
    setTurns((prev) => [...prev, { q, a: null }]);
    const last = turns[turns.length - 1];
    let answer;
    try {
      const st = await statusRef.current;
      answer = await askQuestion(q, { profile, pending: opts.pending || last?.a?.plan?.type === 'need_dept', server: st.server });
      if (answer.kind === 'plan') setProfile(answer.plan.situation);
    } catch (e) {
      console.error(e);
      answer = {
        status: 'refused', kind: 'qa', mode: 'error', topic: null,
        answerParts: [{ text: '답변을 만드는 중 문제가 생겼습니다. 잠시 후 다시 시도하거나 아래로 문의해 주세요.', cites: [], sources: [] }],
        citations: [], relatedChunks: [], notice: null, contact: contactFor(rules, {}),
      };
    }
    setTurns((prev) => prev.map((t, i) => (i === prev.length - 1 && t.a === null ? { ...t, a: answer } : t)));
    setAsking(false);
  }, [asking, profile, turns]);

  // 트랙만 바꿔 다시 계산(규칙 엔진만 사용)
  const changeTrack = useCallback((index, plan, trackId) => {
    const next = buildPlan(rules, { ...plan.situation, trackId });
    setProfile(next.situation);
    setTurns((prev) => prev.map((t, i) => (i === index ? { ...t, a: planAnswer({ ...next, trackAssumed: true }) } : t)));
  }, []);
  const applyPlan = useCallback((plan) => {
    setDiag({ deptId: plan.situation.deptId, trackId: plan.trackId, selection: plan.selection, applyOldRule: true });
  }, []);

  const ctxValue = useMemo(() => ({ openSource: (ids) => setSourceIds(ids || []) }), []);

  const askFrom = useCallback((q) => { setTab('ask'); askNow(q); }, [askNow]);

  return (
    <SourceContext.Provider value={ctxValue}>
      <div className="flex min-h-screen flex-col">
        <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white">
          <div className="mx-auto flex h-14 max-w-5xl items-center px-4 sm:px-6">
            <button type="button" onClick={() => setTab('home')} className="flex items-baseline gap-1.5 text-left">
              <span className="text-[11px] font-bold tracking-wider text-pnu-700">PNU</span>
              <span className="text-[14.5px] font-bold tracking-tight text-slate-900">부트캠프 이수 나침반</span>
            </button>

            <nav className="ml-8 hidden h-14 items-stretch gap-6 md:flex" aria-label="주요 메뉴">
              {TABS.map((t) => (
                <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}
                  className={`relative flex items-center text-[13px] transition ${tab === t.id ? 'font-semibold text-slate-900' : 'text-slate-500 hover:text-slate-800'}`}>
                  {t.label}
                  {tab === t.id ? <span className="absolute inset-x-0 bottom-0 h-[2px] bg-pnu-700" /> : null}
                </button>
              ))}
            </nav>

            <span className="ml-auto hidden text-[11.5px] text-slate-400 sm:inline">기준일 {rules.meta.asOf}</span>
          </div>
          {/* 모바일 탭 */}
          <nav className="thin-scroll flex gap-5 overflow-x-auto border-t border-slate-100 px-4 md:hidden" aria-label="주요 메뉴(모바일)">
            <button type="button" onClick={() => setTab('home')} className={`shrink-0 py-2.5 text-[12.5px] ${tab === 'home' ? 'border-b-2 border-pnu-700 font-semibold text-slate-900' : 'text-slate-500'}`}>홈</button>
            {TABS.map((t) => (
              <button key={t.id} type="button" onClick={() => setTab(t.id)}
                className={`shrink-0 py-2.5 text-[12.5px] ${tab === t.id ? 'border-b-2 border-pnu-700 font-semibold text-slate-900' : 'text-slate-500'}`}>
                {t.label}
              </button>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
          {tab === 'home' ? <StartScreen onAsk={askFrom} onPickDept={startWithDept} status={status} /> : null}
          {tab === 'diagnose' ? <Diagnose state={diag} update={updateDiag} onGoRoadmap={() => setTab('roadmap')} /> : null}
          {tab === 'roadmap' ? <Roadmap state={diag} onGoDiagnose={() => setTab('diagnose')} /> : null}
          {tab === 'ask' ? <AskPanel turns={turns} asking={asking} onAsk={askNow} status={status} onTrack={changeTrack}
            onEdit={(plan) => { applyPlan(plan); setTab('diagnose'); }}
            onPrep={(plan, id) => { applyPlan(plan); setProgramId(id); setTab('prep'); }} /> : null}
          {tab === 'prep' ? <PrepPanel deptId={diag.deptId || profile?.deptId} grade={profile?.grade} programId={programId} setProgramId={setProgramId} /> : null}
          {tab === 'ops' ? <OpsPanel status={status} /> : null}
          {tab === 'milestone' ? <MilestonePanel msState={msState} setMsState={setMsState} /> : null}
        </main>

        <footer className="mt-8 border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-5xl px-4 py-5 text-[11.5px] leading-relaxed text-slate-500 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                기준일 {rules.meta.asOf} · 문의 {rules.meta.primaryContact.team} ·{' '}
                <a href={`tel:${rules.meta.primaryContact.phone}`} className="font-medium text-pnu-800 hover:underline">{rules.meta.primaryContact.phone}</a> ·{' '}
                <a href={`mailto:${rules.meta.primaryContact.email}`} className="font-medium text-pnu-800 hover:underline">{rules.meta.primaryContact.email}</a>
              </span>
              <button type="button" onClick={() => setTab('ops')} className="font-medium text-slate-600 underline-offset-2 hover:text-pnu-700 hover:underline">사업단용 화면</button>
            </div>
            <details className="group mt-2">
              <summary className="inline-flex items-center gap-1 text-[11.5px] text-slate-500 hover:text-slate-700">
                안내 및 출처 <span className="transition group-open:rotate-180">▾</span>
              </summary>
              <div className="mt-2 space-y-1 text-[11px] leading-relaxed text-slate-500">
                <p>{rules.meta.asOfNote}</p>
                <p>{rules.meta.officialNotice}</p>
                <p>{rules.meta.disclaimer}</p>
                <p>
                  자료: (참조) 부트캠프 사업설명 PPT 21장, (참조) 부트캠프 브로슈어 16쪽, 접수 사이트 swcss.pusan.ac.kr(부트캠프 상세·FAQ·트랙 이수 가이드·모집 카드), 공고문 · 홈페이지 {rules.meta.homepage}
                </p>
                <p>로그인이 없고 학번·성명을 묻지 않습니다. 이수 계산과 마일스톤 계산은 브라우저 안에서만 합니다.</p>
                <PrivacyNote status={status} className="text-[11px]" />
              </div>
            </details>
          </div>
        </footer>

        <SourceDrawer ids={sourceIds} onClose={() => setSourceIds([])} />
      </div>
    </SourceContext.Provider>
  );
}
