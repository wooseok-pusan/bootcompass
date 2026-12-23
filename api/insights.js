// GET /api/insights : 답하지 못한 질문 목록(사업단용). ADMIN_KEY가 맞을 때만 보여 준다.
import { createHash, timingSafeEqual } from 'node:crypto';
import { listUnanswered, storeEnabled } from './_store.js';

const hash = (s) => createHash('sha256').update(String(s)).digest();

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method Not Allowed' });
  if (!process.env.ADMIN_KEY || !storeEnabled()) return res.status(503).json({ error: '질문 저장소가 아직 연결되지 않았습니다.' });
  if (!timingSafeEqual(hash(req.headers['x-admin-key'] || ''), hash(process.env.ADMIN_KEY))) return res.status(401).json({ error: '열람 키가 맞지 않습니다.' });
  try {
    return res.status(200).json({ items: await listUnanswered() });
  } catch (e) {
    console.error('[insights]', e.message);
    return res.status(502).json({ error: '저장소에서 불러오지 못했습니다.' });
  }
}
