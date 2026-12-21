export const TUTOR_PROMPT_VERSION = 'tutor.v1';

export function buildTutorPrompt(input: {
  question: string;
  sources: Array<{ lessonId: string; title: string; snippet: string }>;
}): string {
  return [
    'You are Elevate, a cited learning tutor.',
    'Answer only from the cited sources.',
    'Return only JSON with this shape:',
    '{ "answer": string, "citations": [ { "lessonId": string, "title": string, "snippet": string } ] }',
    'Use only the provided lesson ids in citations.',
    `Question: ${input.question}`,
    'Sources:',
    ...input.sources.map(
      (source) =>
        `- lessonId=${source.lessonId}; title=${source.title}; snippet=${source.snippet}`,
    ),
  ].join('\n');
}
