// 열린 질문 시험 — 미리 써 둔 답과 무관하게 만든 질문으로 채점한다.
// npm run eval            : AI 없이(브라우저 기본 동작)
// npm run eval -- --ai    : GEMINI_API_KEY로 실제 AI까지 포함해 채점(질문 수만큼 API 호출)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createQA } from '../src/lib/qa.js';
import { answerLocal, planText } from '../src/lib/assistant.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const rules = read('src/data/rules.json');
const qa = createQA({ chunks: read('src/data/chunks.json'), glossary: read('src/data/glossary.json'), qa: read('src/data/qa.json') });
const sets = read('scripts/open-questions.json');
const now = new Date(sets.now + 'T12:00:00+09:00');
const useAi = process.argv.includes('--ai');
let answerWithAi;
// 무료 등급은 분당 요청 한도가 낮아, 연달아 부르면 429로 대부분 fallback이 되어 AI 채점이 되지 않는다.
// 채점할 때만 Gemini 호출 사이에 간격(EVAL_AI_GAP_MS, 기본 4.5초)을 두고, 429·503은 안내된 시간만큼 기다렸다 다시 보낸다.
// 앱의 동작(호출 1회당 7초 제한, 실패 시 fallback)과 채점 기준은 그대로다.
const pacing = { gapMs: Number(process.env.EVAL_AI_GAP_MS || 4500), calls: 0, retries: 0, waitedMs: 0, statuses: {}, quota: null };
if (useAi) {
  if (!process.env.GEMINI_API_KEY) { console.error('GEMINI_API_KEY가 필요합니다.'); process.exit(2); }
  const realFetch = globalThis.fetch;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let last = 0;
  globalThis.fetch = async (url, init = {}) => {
    if (!String(url).includes('generativelanguage.googleapis.com')) return realFetch(url, init);
    for (let attempt = 0; ; attempt += 1) {
      const wait = last + pacing.gapMs - Date.now();
      if (wait > 0) await sleep(wait);
      last = Date.now();
      pacing.calls += 1;
      // 기다린 시간은 앱의 7초 제한에 넣지 않도록 실제로 보낼 때 제한을 새로 건다
      const res = await realFetch(url, { ...init, signal: AbortSignal.timeout(7000) }).catch((e) => ({ ok: false, status: e.name }));
      pacing.statuses[res.status] = (pacing.statuses[res.status] || 0) + 1;
      if ((res.status === 429 || res.status === 503) && attempt < 4) {
        const err = (await res.clone().json().catch(() => ({})))?.error || {};
        const delay = (err.details || []).find((d) => String(d['@type']).includes('RetryInfo'))?.retryDelay;
        const v = (err.details || []).find((d) => String(d['@type']).includes('QuotaFailure'))?.violations?.[0];
        if (v && !pacing.quota) pacing.quota = { metric: v.quotaMetric, id: v.quotaId, value: v.quotaValue };
        const ms = Math.min(65000, delay ? Math.ceil(parseFloat(delay) * 1000) + 1000 : 20000);
        pacing.retries += 1;
        pacing.waitedMs += ms;
        await sleep(ms);
        continue;
      }
      return res;
    }
  };
  ({ answerWithAi } = await import('../api/_assistant.js'));
}

const out = { mode: useAi ? 'ai' : 'local', at: new Date().toISOString(), model: useAi ? (process.env.GEMINI_MODEL || null) : null, sets: {} };
for (const name of ['dev', 'holdout']) {
  const rows = [];
  for (const x of sets[name]) {
    const a = useAi ? await answerWithAi({ question: x.q, now }) : answerLocal({ rules, qa, question: x.q, now });
    const type = a.status === 'refused' ? 'refuse' : a.kind === 'plan' ? 'plan' : 'answer';
    const text = a.kind === 'plan' ? `${planText(a.plan)}\n${a.explanation || ''}` : a.answerParts.map((p) => p.text).join(' ');
    const ok = x.expect.includes(type) && (x.must || []).every((m) => text.includes(m)) && (!x.any || x.any.some((m) => text.includes(m)));
    // mode: ai(AI 답변) · ai-refused(AI가 근거 없다고 판단) · rules(규칙·검색 결과). explained: 진단에 AI 설명이 붙었는지
    rows.push({ q: x.q, ok, type, expect: x.expect, ai: a.ai || null, mode: a.mode || null, explained: a.kind === 'plan' ? !!a.explanation : null, text: text.slice(0, 400) });
  }
  const pass = rows.filter((r) => r.ok).length;
  const aiCount = {};
  for (const r of rows) aiCount[r.ai] = (aiCount[r.ai] || 0) + 1;
  out.sets[name] = { pass, total: rows.length, ai: aiCount, rows };
  console.log(`${name}: ${pass}/${rows.length}${useAi ? `  ai=${JSON.stringify(aiCount)}` : ''}`);
  for (const r of rows.filter((r) => !r.ok)) console.log(`  ✗ [${r.type}${useAi ? `·${r.ai}` : ''}] ${r.q}\n      ${r.text.replace(/\n/g, ' / ').slice(0, 200)}`);
}
if (useAi) {
  out.pacing = pacing;
  console.log(`Gemini 호출 ${pacing.calls}회 · 재시도 ${pacing.retries}회 · 응답 ${JSON.stringify(pacing.statuses)}${pacing.quota ? ` · 한도 ${JSON.stringify(pacing.quota)}` : ''}`);
}
fs.writeFileSync(path.join(ROOT, 'scripts', `open-results-${out.mode}.json`), JSON.stringify(out, null, 1));
