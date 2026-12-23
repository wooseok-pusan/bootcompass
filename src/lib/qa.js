// BootCompass 근거 추적 Q&A 엔진 — 순수 함수(브라우저·Node 공용).
// ① 자료 밖 질문 거절 → ② 공식 자료 기반 의도 템플릿 → ③ BM25 검색 + 발췌 답변 → ④ 점수 미달 시 거절.
// 모든 답변은 chunks.json의 chunk id만 인용하며, 존재하지 않는 인용은 버린다.

const STOP_SUFFIX = [
  '에서는', '에서도', '에서', '에게', '으로', '이라면', '이면', '인가요', '인가', '일까요', '일까', '입니다', '이에요', '예요',
  '하는', '되는', '하나요', '되나요', '있나요', '있어요', '있어', '없나요', '않아', '해요', '한지', '인지', '뭐야', '뭐', '어떻게', '무엇', '인가요',
  '됩니다', '됩니다만', '된다', '되고', '되어', '돼요', '돼', '해요', '해', '하며', '하고', '하면', '할', '한', '된', '될', '하는지', '되는지', '할까요', '될까요', '할까', '될까', '인지', '인가요', '입니다', '이에요', '예요', '이다', '요',
  '은', '는', '이', '가', '을', '를', '의', '에', '로', '와', '과', '도', '만', '나', '요',
];

export function norm(s) {
  return String(s || '').toLowerCase().replace(/[\u2018\u2019\u201c\u201d"'`]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function compact(s) {
  return String(s || '').toLowerCase().replace(/[\s·\-_/()\[\],.?~!]/g, '');
}

function stripSuffix(w) {
  let cur = w;
  for (let i = 0; i < 2; i++) {
    let changed = false;
    for (const suf of STOP_SUFFIX) {
      if (cur.length > suf.length + 1 && cur.endsWith(suf)) {
        cur = cur.slice(0, -suf.length);
        changed = true;
        break;
      }
    }
    if (!changed) break;
  }
  return cur;
}

// 질문에 흔히 붙는 의문사·요청어는 검색에서 제외한다(오답 방지: 주제와 무관한 과목명·제목 매칭 방지).
const STOPWORDS = new Set([
  '어떻게', '어떡해', '무엇', '뭐', '뭐야', '뭔가요', '뭔지', '뭐가', '무슨', '인가요', '인가', '있나요', '있어요', '있어', '없나요', '알려줘', '알려', '주세요', '해줘', '해주세요',
  '궁금해요', '궁금', '어떤', '어디', '어디서', '언제', '왜', '좀', '대해', '대한', '대해서', '관련', '관련된', '하는', '되는', '한다면', '하면', '되나요', '가능', '가능한가요', '가능한지', '방법',
  '설명', '설명해', '나요', '까요', '은요', '는요', '그리고', '또는', '혹시', '저기', '제가', '내가', '저', '제', '그', '것', '수', '거', '게', '때', '경우', '이거', '그거', '저거', '이런', '그런', '저런',
  '그냥', '조금', '더', '자세히', '자세한', '은', '는', '이', '가', '을', '를', '의', '에', '에서', '로', '으로', '와', '과', '도', '만', '나', '요', '및', '등', '좀더', '한번', '다시', '지금', '저는', '나는',
]);

// 형태소 분석기 없이: 공백 분리 → 불용어 제거 → 어미 축약 → 단어 + 글자 bigram
export function tokenize(text) {
  const out = [];
  const words = norm(text).replace(/[^\w가-힣\s]/g, ' ').split(/\s+/).filter(Boolean);
  for (const raw of words) {
    if (/^[0-9a-z]+$/.test(raw)) {
      if (raw.length >= 2 && !STOPWORDS.has(raw)) out.push(raw);
      continue;
    }
    const stem = stripSuffix(raw);
    if (STOPWORDS.has(raw) || STOPWORDS.has(stem)) continue;
    if (stem.length < 2) continue;
    out.push(stem);
    if (stem !== raw) out.push(raw);
    for (let i = 0; i < stem.length - 1; i++) out.push(stem.slice(i, i + 2));
  }
  return out;
}

export function contentWords(text) {
  const out = [];
  const words = norm(text).replace(/[^\w가-힣\s]/g, ' ').split(/\s+/).filter(Boolean);
  for (const raw of words) {
    if (/^[0-9a-z]+$/.test(raw)) {
      if (raw.length >= 2 && !STOPWORDS.has(raw)) out.push(raw);
      continue;
    }
    const stem = stripSuffix(raw);
    if (STOPWORDS.has(raw) || STOPWORDS.has(stem)) continue;
    if (stem.length < 2) continue;
    out.push(stem);
  }
  return out;
}

function expandGlossary(question, glossary) {
  const cq = compact(question);
  const extra = [];
  for (const group of glossary?.groups || []) {
    const hit = group.some((term) => {
      const ct = compact(term);
      return ct.length >= 2 && cq.includes(ct);
    });
    if (hit) {
      for (const term of group) extra.push(...tokenize(term));
    }
  }
  return extra;
}

export function buildIndex(chunks) {
  const docs = chunks.map((c) => {
    const text = `${c.title} ${c.text} ${(c.keywords || []).join(' ')}`;
    const toks = tokenize(text);
    const tf = new Map();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    return { id: c.id, tf, len: toks.length };
  });
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const avgdl = docs.reduce((s, d) => s + d.len, 0) / Math.max(1, docs.length);
  return { docs, df, avgdl, N: docs.length };
}

const K1 = 1.2;
const B = 0.75;

export function bm25(index, chunks, question, glossary) {
  const terms = [...new Set(tokenize(question))];
  const exp = [...new Set(expandGlossary(question, glossary))].filter((t) => !terms.includes(t));
  const weights = new Map();
  for (const t of terms) weights.set(t, 1);
  for (const t of exp) weights.set(t, 0.45); // 동의어 확장은 낮은 가중치
  const scores = new Array(index.N).fill(0);
  for (const [term, w] of weights) {
    const df = index.df.get(term) || 0;
    if (!df) continue;
    const idf = Math.log(1 + (index.N - df + 0.5) / (df + 0.5));
    index.docs.forEach((d, i) => {
      const tf = d.tf.get(term) || 0;
      if (!tf) return;
      const denom = tf + K1 * (1 - B + (B * d.len) / index.avgdl);
      scores[i] += w * idf * ((tf * (K1 + 1)) / denom);
    });
  }
  // 핵심 키워드가 질문 안에 통째로 들어 있으면 보강
  const cq = compact(question);
  chunks.forEach((c, i) => {
    let boost = 0;
    for (const kw of c.keywords || []) {
      const ck = compact(kw);
      if (ck.length >= 2 && cq.includes(ck)) boost += 1.0;
    }
    scores[i] += Math.min(boost, 4);
  });
  return scores;
}

export function retrieve({ question, chunks, index, glossary, topK = 5 }) {
  const scores = bm25(index, chunks, question, glossary);
  const order = scores.map((s, i) => ({ i, score: s })).sort((a, b) => b.score - a.score);
  return order.slice(0, topK).map(({ i, score }) => ({ chunk: chunks[i], score }));
}

function excerpt(text, max = 210) {
  const t = String(text || '').trim();
  if (t.length <= max) return t;
  const slice = t.slice(0, max);
  const cut = Math.max(slice.lastIndexOf('다.'), slice.lastIndexOf(').'), slice.lastIndexOf('.'), slice.lastIndexOf('·'));
  return (cut > max * 0.5 ? slice.slice(0, cut + 1) : slice) + ' …';
}

// 검색 결과가 질문의 '내용어'와 실제로 겹치는지 확인하는 게이트(오답 방지 2차 검증)
export function matchGate(question, chunk, index, minSumIdf = 2.2) {
  if (!chunk) return { ok: false, sumIdf: 0, matched: [] };
  const doc = index.docs.find((d) => d.id === chunk.id);
  const cw = contentWords(question);
  let sum = 0;
  const matched = [];
  for (const w of cw) {
    const df = index.df.get(w) || 0;
    if (df === 0 || !doc.tf.has(w)) continue;
    const idf = Math.log(1 + (index.N - df + 0.5) / (df + 0.5));
    sum += idf;
    matched.push({ word: w, idf: Math.round(idf * 100) / 100 });
  }
  return { ok: sum >= minSumIdf, sumIdf: Math.round(sum * 100) / 100, matched };
}

export function createQA({ chunks, glossary, qa }) {
  const index = buildIndex(chunks);
  const chunkMap = new Map(chunks.map((c) => [c.id, c]));
  const intents = [...(qa.intents || [])].sort((a, b) => (b.priority || 0) - (a.priority || 0));
  const unsupported = (qa.unsupported || []).map((u) => ({ ...u, re: new RegExp(u.pattern, 'i') }));
  const compiled = intents.map((it) => ({ ...it, res: (it.patterns || []).map((p) => new RegExp(p, 'i')) }));

  const resolve = (ids) => (ids || []).map((id) => chunkMap.get(id)).filter(Boolean);

  function verifyCites(citeIds) {
    const ok = [];
    const dropped = [];
    for (const id of citeIds || []) {
      if (chunkMap.has(id)) ok.push(id);
      else dropped.push(id);
    }
    return { ok, dropped };
  }

  function answerFromIntent(it) {
    const dropped = [];
    const parts = it.answer.map((p) => {
      const v = verifyCites(p.cites);
      dropped.push(...v.dropped);
      return { text: p.text, cites: v.ok, sources: resolve(v.ok) };
    });
    const allIds = [...new Set(parts.flatMap((p) => p.cites))];
    return {
      status: 'answered', mode: 'template', intentId: it.id,
      answerParts: parts,
      citations: resolve(allIds),
      relatedChunks: resolve((it.related || []).filter((id) => !allIds.includes(id))),
      notice: it.notice || null,
      citationVerified: dropped.length === 0, droppedCites: dropped,
      confidence: 0.92,
    };
  }

  function refusal(reason, unsupportedItem) {
    const related = unsupportedItem ? resolve(unsupportedItem.related) : [];
    return {
      status: 'refused', mode: unsupportedItem ? 'rule' : 'retrieval-guard', reason,
      topic: unsupportedItem ? unsupportedItem.topic : null,
      answerParts: [{ text: qa.refusalMessage, cites: [], sources: [] }],
      citations: [],
      relatedChunks: related,
      relatedNote: unsupportedItem ? unsupportedItem.relatedNote : '',
      notice: null,
      contact: { phone: '051-510-1526', email: 'gahyun929@pusan.ac.kr' },
      confidence: 0.98,
    };
  }

  function ask(question) {
    const qn = norm(question);
    if (!qn) return refusal('empty', null);

    // ① 자료 밖 질문(주제 자체가 공식 자료에 없는 경우)
    for (const u of unsupported) {
      if (u.re.test(qn)) return refusal('unsupported', u);
    }

    // ② 공식 자료 의도 템플릿
    for (const it of compiled) {
      if (it.res.some((re) => re.test(qn))) {
        return { ...answerFromIntent(it), question };
      }
    }

    // ③ BM25 검색 + 발췌
    const hits = retrieve({ question: qn, chunks, index, glossary, topK: 5 });
    const top = hits[0];
    const minScore = qa.minScore ?? 7;
    const gate = matchGate(qn, top ? top.chunk : null, index);
    if (!top || top.score < minScore || !gate.ok) {
      return {
        ...refusal('no_match', null),
        retrievalTop: top ? { id: top.chunk.id, score: Math.round(top.score * 100) / 100 } : null,
      };
    }

    const parts = [{
      text: excerpt(top.chunk.text, 230),
      cites: [top.chunk.id],
      sources: resolve([top.chunk.id]),
    }];
    const second = hits[1];
    if (second && second.chunk.source !== top.chunk.source && second.score >= top.score * 0.72) {
      parts.push({ text: excerpt(second.chunk.text, 170), cites: [second.chunk.id], sources: resolve([second.chunk.id]) });
    }
    const citeIds = parts.flatMap((p) => p.cites);
    return {
      status: 'answered', mode: 'retrieval', intentId: null, question,
      answerParts: parts,
      citations: resolve([...new Set(citeIds)]),
      relatedChunks: hits.slice(1, 4).map((h) => h.chunk).filter((c) => !citeIds.includes(c.id)),
      notice: null,
      citationVerified: true, droppedCites: [],
      confidence: Math.min(0.85, 0.4 + (top.score - minScore) / Math.max(minScore * 2, 1)),
      retrievalTop: { id: top.chunk.id, score: Math.round(top.score * 100) / 100 },
    };
  }

  return { ask, refuse: () => refusal('no_match', null), retrieve: (q, k = 5) => retrieve({ question: q, chunks, index, glossary, topK: k }), chunkMap, index };
}

export function getChunk(chunks, id) {
  return chunks.find((c) => c.id === id) || null;
}
