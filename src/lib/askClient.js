// 질문 처리 클라이언트 — 서버(/api/ask)가 있으면 AI 답변을, 없으면 브라우저의 규칙·검색 엔진을 쓴다.
import { qa, chunkMap, rules } from './data.js';
import { answerLocal, maskPersonal } from './assistant.js';

const OFF = import.meta.env.VITE_ASK_API === '0'; // 정적 호스팅에서 서버 호출 자체를 끄고 싶을 때
const URL_ASK = import.meta.env.VITE_ASK_URL || 'api/ask';
const LOG_KEY = 'bootcompass.unanswered';

/** AI·저장소 연결 상태. 화면의 개인정보 안내 문구가 이 값에 따라 바뀐다. */
export async function fetchStatus() {
  if (OFF) return { server: false, ai: false, store: false };
  try {
    const r = await fetch(URL_ASK, { signal: AbortSignal.timeout(6000) });
    const d = await r.json();
    return { server: d.ok === true, ai: d.ai === true, store: d.store === true };
  } catch { return { server: false, ai: false, store: false }; }
}

function hydrate(d) {
  const resolve = (ids) => (ids || []).map((id) => chunkMap.get(id)).filter(Boolean);
  const parts = d.answerParts.map((p) => ({ text: p.text, cites: p.cites || [], sources: resolve(p.cites) }));
  const ids = [...new Set(parts.flatMap((p) => p.cites))];
  return { ...d, answerParts: parts, citations: resolve(ids), relatedChunks: resolve(d.relatedIds).filter((c) => !ids.includes(c.id)) };
}

export async function askQuestion(question, { profile = null, pending = false, server = false } = {}) {
  let answer = null;
  if (server) {
    try {
      const res = await fetch(URL_ASK, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: maskPersonal(question), profile, pending }),
        signal: AbortSignal.timeout(22000),
      });
      const d = res.ok ? await res.json() : null;
      if (d && Array.isArray(d.answerParts)) answer = hydrate(d);
    } catch { /* 아래에서 브라우저 엔진으로 처리 */ }
  }
  if (!answer) answer = { ...answerLocal({ rules, qa, question, profile, pending }), ai: server ? 'fallback' : 'off' };
  if (answer.status === 'refused' && !answer.logged) logLocal(question, answer.topic);
  return answer;
}

// 서버 저장소가 없을 때는 이 브라우저에만 남긴다
function logLocal(question, topic) {
  try {
    const list = readLocalLog();
    list.unshift({ q: maskPersonal(question).slice(0, 200), topic: topic || null, at: new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10) });
    localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(0, 200)));
  } catch { /* 저장이 막힌 브라우저 */ }
}
export function readLocalLog() {
  try { const v = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
export function clearLocalLog() { try { localStorage.removeItem(LOG_KEY); } catch { /* 무시 */ } }
