import rules from '../data/rules.json';
import chunks from '../data/chunks.json';
import glossary from '../data/glossary.json';
import qaData from '../data/qa.json';
import { createQA } from './qa.js';

export { rules, chunks, glossary, qaData };
export const qa = createQA({ chunks, glossary, qa: qaData });
export const chunkMap = qa.chunkMap;

export function getChunks(ids) {
  return (ids || []).map((id) => chunkMap.get(id)).filter(Boolean);
}
