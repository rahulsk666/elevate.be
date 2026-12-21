export const CAREER_PROMPT_VERSION = 'career.v1';

export function buildCareerPrompt(input: {
  title: string;
  jdText?: string;
  catalog: Array<{ slug: string; name: string }>;
}): string {
  return [
    'Extract canonical skills from this job description.',
    'Return only JSON with this shape:',
    '{ "skills": [ { "slug": string, "name": string, "requirement": "must" | "nice" } ] }',
    'Use only skills from this catalog:',
    input.catalog.map((skill) => `${skill.slug} (${skill.name})`).join(', '),
    `Job title: ${input.title}`,
    `Job description: ${input.jdText ?? input.title}`,
  ].join('\n');
}

export const RESUME_PROMPT_VERSION = 'resume.v3';

export function buildResumePrompt(input: {
  resumeText: string;
  catalog: Array<{ slug: string; name: string }>;
}): string {
  return [
    'Extract a professional bio, the current role, and canonical skills from this resume.',
    'Return only JSON with this shape:',
    '{ "bio": string, "currentRole": string, "skills": [ { "slug": string, "name": string, "requirement": "must" | "nice" } ] }',
    'Write bio as 2 to 4 first-person sentences based only on the resume.',
    'currentRole is the job title the person holds now. Do not invent a future or target role.',
    'If the resume has no usable summary, set bio to an empty string.',
    'If the resume has no current job title, set currentRole to an empty string.',
    'Use only skills from this catalog:',
    input.catalog.map((skill) => `${skill.slug} (${skill.name})`).join(', '),
    `Resume text: ${input.resumeText}`,
  ].join('\n');
}
