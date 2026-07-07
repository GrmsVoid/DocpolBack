import { InternalServerErrorException, Logger } from '@nestjs/common';
import { LlmProvider, LlmRequest, LlmResult } from './llm.provider';

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

/**
 * Proveedor real vía OpenRouter (plan/06 §4). Recibe únicamente texto seudonimizado.
 * Se activa automáticamente cuando OPENROUTER_API_KEY está presente.
 */
export class OpenRouterProvider implements LlmProvider {
  readonly name = 'openrouter';
  private readonly logger = new Logger(OpenRouterProvider.name);

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly appUrl: string,
  ) {}

  async complete(req: LlmRequest): Promise<LlmResult> {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        // Recomendado por OpenRouter para atribución.
        'HTTP-Referer': this.appUrl,
        'X-Title': 'DOCPOL',
      },
      body: JSON.stringify({
        model: this.model,
        messages: req.messages,
        max_tokens: req.maxTokens ?? 1024,
        temperature: req.temperature ?? 0.3,
        stream: false,
      }),
    });

    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      this.logger.error(`OpenRouter ${res.status}: ${detail}`);
      throw new InternalServerErrorException('El asistente no está disponible en este momento');
    }

    const json = (await res.json()) as {
      model?: string;
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };

    return {
      content: json.choices?.[0]?.message?.content ?? '',
      model: json.model ?? this.model,
      tokensIn: json.usage?.prompt_tokens,
      tokensOut: json.usage?.completion_tokens,
    };
  }
}
