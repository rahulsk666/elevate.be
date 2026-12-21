export const SUGGESTION_PROMPT_VERSION = 'suggestion.v1';

export function buildSuggestionPrompt(input: {
  goal: string;
  weeklyHours?: number;
  libraryTitles: string[];
}): string {
  return [
    'Suggest course drafts for gaps in the learner library.',
    'Return only JSON with this shape:',
    '{ "drafts": [ { "title": string, "description": string } ] }',
    'Do not repeat courses the learner already has.',
    `Goal: ${input.goal}`,
    `Weekly hours: ${input.weeklyHours ?? 'unspecified'}`,
    `Existing library: ${
      input.libraryTitles.length ? input.libraryTitles.join(', ') : 'none'
    }`,
  ].join('\n');
}
