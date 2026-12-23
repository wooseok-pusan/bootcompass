// 답하지 못한 질문 보관함 — Upstash Redis REST(선택). 환경변수가 없으면 저장하지 않는다.
// 저장 항목은 질문 문장(번호·이메일 가림), 주제, 날짜뿐이다. IP·학과·과목은 저장하지 않는다.
const KEY = 'bootcompass:unanswered';
const MAX = 1000;
const url = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const storeEnabled = () => !!(url() && token());

async function pipeline(commands) {
  const r = await fetch(`${url().replace(/\/$/, '')}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(3000),
  });
  if (!r.ok) throw new Error(`Redis HTTP ${r.status}`);
  return r.json();
}
export async function saveUnanswered(item) {
  await pipeline([['LPUSH', KEY, JSON.stringify(item)], ['LTRIM', KEY, '0', String(MAX - 1)]]);
}
export async function listUnanswered() {
  const [r] = await pipeline([['LRANGE', KEY, '0', String(MAX - 1)]]);
  return (r.result || []).map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean);
}
