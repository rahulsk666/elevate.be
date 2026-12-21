export const QUIZ_PROMPT_VERSION = 'quiz.v1';

export function buildQuizPrompt(input: {
  title: string;
  content: string;
}): string {
  return [
    'Generate a short multiple-choice quiz from this lesson content.',
    'Return only JSON with this shape:',
    '{ "questions": [ { "prompt": string, "choices": string[], "correctIndex": number, "explanation": string } ] }',
    'Include 3 to 5 questions. Each question must have exactly 4 choices.',
    'correctIndex is 0-based.',
    `Title: ${input.title}`,
    `Content: ${input.content}`,
  ].join('\n');
}
