export class Skill {
  id: string;
  slug: string;
  name: string;
  category: string | null;
}

export class LearnerSkill {
  skillId: string;
  slug: string;
  name: string;
  category: string | null;
  proficiency: 'have' | 'partial' | 'missing';
}
