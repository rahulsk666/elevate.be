import { HttpService } from '@nestjs/axios';
import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import geminiConfig from 'src/config/gemini.config';
import type { LlmProvider } from './llm-provider';

type GeminiResponse = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
};

type GeminiEmbedResponse = {
  embedding?: { values?: number[] };
};

export const EMBEDDING_DIMENSIONS = 768;

function normalize(values: number[]): number[] {
  const magnitude = Math.sqrt(
    values.reduce((sum, value) => sum + value * value, 0),
  );
  if (magnitude === 0) {
    return values;
  }
  return values.map((value) => value / magnitude);
}

@Injectable()
export class GeminiAdapter implements LlmProvider {
  constructor(
    private readonly http: HttpService,
    @Inject(geminiConfig.KEY)
    private readonly config: ConfigType<typeof geminiConfig>,
  ) {}

  async generateJson(prompt: string): Promise<string> {
    if (!this.config.apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.config.model}:generateContent`;
    try {
      const response = await firstValueFrom(
        this.http.post<GeminiResponse>(
          url,
          {
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': this.config.apiKey,
            },
          },
        ),
      );

      const text = response.data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new ServiceUnavailableException(
          'Gemini returned an empty response',
        );
      }
      return text;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      throw new ServiceUnavailableException('Gemini request failed');
    }
  }

  async embed(text: string): Promise<number[]> {
    if (!this.config.apiKey) {
      throw new ServiceUnavailableException('GEMINI_API_KEY is not configured');
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.config.embeddingModel}:embedContent`;
    try {
      const response = await firstValueFrom(
        this.http.post<GeminiEmbedResponse>(
          url,
          {
            content: { parts: [{ text }] },
            outputDimensionality: EMBEDDING_DIMENSIONS,
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': this.config.apiKey,
            },
          },
        ),
      );

      const values = response.data.embedding?.values;
      if (!values || values.length !== EMBEDDING_DIMENSIONS) {
        throw new ServiceUnavailableException(
          'Gemini returned an invalid embedding',
        );
      }
      return normalize(values);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      throw new ServiceUnavailableException('Gemini request failed');
    }
  }
}
