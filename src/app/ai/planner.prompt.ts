export const PLANNER_PROMPT_VERSION = 'planner.v1';

type PlannerPromptInput = {
  goal: string;
  weeklyHours?: number | null;
  profile: {
    headline?: string | null;
    targetRole?: string | null;
    weeklyHours?: number | null;
  } | null;
  skills: Array<{ name: string; proficiency: string }>;
  jobTarget?: {
    title: string;
    jdText?: string | null;
    skills: Array<{ name: string; requirement: string }>;
  } | null;
};

export function buildPlannerPrompt(input: PlannerPromptInput): string {
  return [
    'You are Elevate, a learning-plan copilot.',
    'Return only JSON for a course draft. Do not write to a database.',
    'Use this shape:',
    '{',
    '  "course": { "title": string, "subtitle"?: string, "description"?: string },',
    '  "roadmaps": [',
    '    {',
    '      "title": string,',
    '      "description"?: string,',
    '      "lessons": [',
    '        {',
    '          "title": string,',
    '          "lessonType": "link" | "pdf" | "repo" | "note" | "video",',
    '          "url"?: string,',
    '          "description"?: string,',
    '          "estimatedMinutes"?: number',
    '        }',
    '      ]',
    '    }',
    '  ]',
    '}',
    'Rules:',
    '- Include at least one roadmap and one lesson per roadmap.',
    '- Note lessons may omit url. link, pdf, and repo lessons must include a real URL.',
    '- video lessons must include a YouTube URL (youtube.com or youtu.be). Do not search YouTube.',
    '- Prefer practical weekly sequencing that fits the available hours.',
    `Goal: ${input.goal}`,
    `Weekly hours: ${input.weeklyHours ?? input.profile?.weeklyHours ?? 'unspecified'}`,
    `Learner headline: ${input.profile?.headline ?? 'none'}`,
    `Target role: ${input.profile?.targetRole ?? 'none'}`,
    `Skills: ${
      input.skills.length
        ? input.skills
            .map((skill) => `${skill.name} (${skill.proficiency})`)
            .join(', ')
        : 'none recorded'
    }`,
    `Job target: ${input.jobTarget?.title ?? 'none'}`,
    `Job description: ${input.jobTarget?.jdText ?? 'none'}`,
    `Job skills: ${
      input.jobTarget?.skills.length
        ? input.jobTarget.skills
            .map((skill) => `${skill.name} (${skill.requirement})`)
            .join(', ')
        : 'none'
    }`,
  ].join('\n');
}
