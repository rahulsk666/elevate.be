import { readFileSync } from 'fs';
import { resolve } from 'path';
import { parsePlannerDraft } from '../src/app/ai/planner-draft.validator';

type EvalInput = {
  weeklyHours?: number;
  requiredSkills?: string[];
  draft: unknown;
};

function draftText(draft: ReturnType<typeof parsePlannerDraft>): string {
  return JSON.stringify(draft).toLowerCase();
}

function totalMinutes(draft: ReturnType<typeof parsePlannerDraft>): number {
  return draft.roadmaps
    .flatMap((roadmap) => roadmap.lessons)
    .reduce((sum, lesson) => sum + (lesson.estimatedMinutes ?? 0), 0);
}

function evaluate(input: EvalInput) {
  let draft: ReturnType<typeof parsePlannerDraft>;
  try {
    draft = parsePlannerDraft(input.draft);
  } catch {
    return {
      jsonValid: false,
      hourBudgetOk: false,
      totalMinutes: 0,
      budgetMinutes:
        input.weeklyHours === undefined ? null : input.weeklyHours * 60,
      skillCoverage: 0,
      missingSkills: input.requiredSkills ?? [],
    };
  }

  const minutes = totalMinutes(draft);
  const budgetMinutes =
    input.weeklyHours === undefined ? null : input.weeklyHours * 60;
  const text = draftText(draft);
  const requiredSkills = input.requiredSkills ?? [];
  const covered = requiredSkills.filter((skill) =>
    text.includes(skill.toLowerCase()),
  );

  return {
    jsonValid: true,
    hourBudgetOk: budgetMinutes === null ? true : minutes <= budgetMinutes,
    totalMinutes: minutes,
    budgetMinutes,
    skillCoverage:
      requiredSkills.length === 0 ? 1 : covered.length / requiredSkills.length,
    missingSkills: requiredSkills.filter(
      (skill) => !text.includes(skill.toLowerCase()),
    ),
  };
}

const fixturePath = resolve(
  process.cwd(),
  process.argv[2] ?? 'scripts/eval/planner-fixture.json',
);
const input = JSON.parse(readFileSync(fixturePath, 'utf8')) as EvalInput;
const result = evaluate(input);
console.log(JSON.stringify(result, null, 2));
if (!result.jsonValid || !result.hourBudgetOk || result.skillCoverage < 1) {
  process.exitCode = 1;
}
