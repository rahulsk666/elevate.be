import { fuseHybridResults } from './hybrid-rank';

describe('fuseHybridResults', () => {
  it('returns the current user lesson hits from fts and vectors', () => {
    const results = fuseHybridResults(
      [
        {
          lessonId: 'lesson-fts',
          title: 'Providers',
          description: 'Study providers',
          snippet: 'Providers Study providers',
        },
      ],
      [
        {
          lessonId: 'lesson-vector',
          title: 'Modules',
          description: 'Study modules',
          snippet: 'Modules Study modules',
        },
      ],
      10,
    );

    expect(results.map((hit) => hit.lessonId)).toEqual(
      expect.arrayContaining(['lesson-fts', 'lesson-vector']),
    );
  });
});
