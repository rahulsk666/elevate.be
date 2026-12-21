import { buildGapReport, mapExtractedSkills } from './career.mapper';

const catalog = [
  { id: 'skill-ts', slug: 'typescript', name: 'TypeScript' },
  { id: 'skill-nest', slug: 'nestjs', name: 'NestJS' },
];

describe('career mapper', () => {
  it('maps extracted skills onto the canonical catalog', () => {
    expect(
      mapExtractedSkills(
        [
          { slug: 'nestjs', requirement: 'must' },
          { name: 'TypeScript', requirement: 'nice' },
          { name: 'Unknown Skill', requirement: 'must' },
        ],
        catalog,
      ),
    ).toEqual([
      {
        skillId: 'skill-nest',
        slug: 'nestjs',
        name: 'NestJS',
        requirement: 'must',
      },
      {
        skillId: 'skill-ts',
        slug: 'typescript',
        name: 'TypeScript',
        requirement: 'nice',
      },
    ]);
  });

  it('marks must-have skills as have, partial, or missing', () => {
    const report = buildGapReport(
      [
        {
          skillId: 'skill-nest',
          slug: 'nestjs',
          name: 'NestJS',
          requirement: 'must',
        },
        {
          skillId: 'skill-ts',
          slug: 'typescript',
          name: 'TypeScript',
          requirement: 'must',
        },
        {
          skillId: 'skill-pg',
          slug: 'postgresql',
          name: 'PostgreSQL',
          requirement: 'must',
        },
      ],
      [
        { skillId: 'skill-nest', proficiency: 'have' },
        { skillId: 'skill-ts', proficiency: 'partial' },
      ],
    );

    expect(report.map((skill) => skill.proficiency)).toEqual([
      'have',
      'partial',
      'missing',
    ]);
  });
});
