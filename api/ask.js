// GET  /api/ask : AI·저장소 연결 상태
// POST /api/ask : { question, profile?, pending? } → 답변
import { aiEnabled, answerWithAi } from './_assistant.js';
import { saveUnanswered, storeEnabled } from './_store.js';
import { maskPersonal } from '../src/lib/assistant.js';

// 간단한 호출 제한(인스턴스별 메모리). 비용 상한은 Google AI Studio의 할당량 설정으로 함께 건다.
const WINDOW = 60_000;
const LIMIT = 20;
const calls = new Map();
function limited(ip) {
  const now = Date.now();
  if (calls.size > 5000) calls.clear();
  const list = (calls.get(ip) || []).filter((t) => now - t < WINDOW);
  list.push(now);
  calls.set(ip, list);
  return list.length > LIMIT;
}

function toPayload(a) {
  return {
    ...a,
    answerParts: a.answerParts.map((p) => ({ text: p.text, cites: p.cites || [] })),
    citations: undefined,
    relatedChunks: undefined,
    relatedIds: (a.relatedChunks || []).map((c) => c.id),
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ok: true, ai: aiEnabled(), store: storeEnabled() });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch { return res.status(400).json({ error: '잘못된 요청 형식' }); }
  const question = typeof body.question === 'string' ? body.question.trim().slice(0, 300) : '';
  if (!question) return res.status(400).json({ error: '질문이 비어 있습니다' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'local';
  if (limited(ip)) return res.status(429).json({ error: '요청이 많습니다. 잠시 후 다시 시도해 주세요.' });

  const a = await answerWithAi({ question, profile: body.profile || null, pending: body.pending === true });
  let logged = false;
  if (a.status === 'refused' && storeEnabled()) {
    try {
      await saveUnanswered({ q: maskPersonal(question).slice(0, 200), topic: a.topic || null, at: new Date().toISOString().slice(0, 10) });
      logged = true;
    } catch (e) { console.error('[ask] 질문 저장 실패:', e.message); }
  }
  return res.status(200).json({ ...toPayload(a), logged });
}
