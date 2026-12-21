export const LLM_PROVIDER = 'LLM_PROVIDER';

export interface LlmProvider {
  generateJson(prompt: string): Promise<string>;
  embed(text: string): Promise<number[]>;
}
