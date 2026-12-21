import type { LessonSearchHit } from './search.repository';

export type HybridHit = LessonSearchHit & {
  score: number;
  sources: Array<'fts' | 'vector'>;
};

const RRF_K = 60;

export function fuseHybridResults(
  ftsHits: LessonSearchHit[],
  vectorHits: LessonSearchHit[],
  limit: number,
): HybridHit[] {
  const byLesson = new Map<string, HybridHit>();

  const add = (
    hit: LessonSearchHit,
    rank: number,
    source: 'fts' | 'vector',
  ) => {
    const existing = byLesson.get(hit.lessonId);
    const score = 1 / (RRF_K + rank);
    if (!existing) {
      byLesson.set(hit.lessonId, {
        ...hit,
        score,
        sources: [source],
      });
      return;
    }
    existing.score += score;
    if (!existing.sources.includes(source)) {
      existing.sources.push(source);
    }
  };

  ftsHits.forEach((hit, index) => add(hit, index + 1, 'fts'));
  vectorHits.forEach((hit, index) => add(hit, index + 1, 'vector'));

  return [...byLesson.values()]
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);
}
