export type SkillRequirement = 'must' | 'nice';
export type SkillProficiency = 'have' | 'partial' | 'missing';

export type CanonicalSkill = {
  id: string;
  slug: string;
  name: string;
};

export type ExtractedSkill = {
  slug?: string;
  name?: string;
  requirement: SkillRequirement;
};

export type MappedJobSkill = {
  skillId: string;
  slug: string;
  name: string;
  requirement: SkillRequirement;
};

export type GapSkill = MappedJobSkill & {
  proficiency: SkillProficiency;
};

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function mapExtractedSkills(
  extracted: ExtractedSkill[],
  catalog: CanonicalSkill[],
): MappedJobSkill[] {
  const bySlug = new Map(
    catalog.map((skill) => [normalize(skill.slug), skill]),
  );
  const byName = new Map(
    catalog.map((skill) => [normalize(skill.name), skill]),
  );
  const mapped = new Map<string, MappedJobSkill>();

  for (const item of extracted) {
    const match =
      (item.slug ? bySlug.get(normalize(item.slug)) : undefined) ??
      (item.name ? byName.get(normalize(item.name)) : undefined);
    if (!match) {
      continue;
    }
    const requirement = item.requirement === 'nice' ? 'nice' : 'must';
    const existing = mapped.get(match.id);
    if (
      !existing ||
      (existing.requirement === 'nice' && requirement === 'must')
    ) {
      mapped.set(match.id, {
        skillId: match.id,
        slug: match.slug,
        name: match.name,
        requirement,
      });
    }
  }

  return [...mapped.values()];
}

export function buildGapReport(
  jobSkills: MappedJobSkill[],
  learnerSkills: Array<{ skillId: string; proficiency: SkillProficiency }>,
): GapSkill[] {
  const proficiencyBySkill = new Map(
    learnerSkills.map((skill) => [skill.skillId, skill.proficiency]),
  );
  return jobSkills.map((skill) => ({
    ...skill,
    proficiency: proficiencyBySkill.get(skill.skillId) ?? 'missing',
  }));
}
