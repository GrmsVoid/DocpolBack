export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmRequest {
  messages: LlmMessage[];
  maxTokens?: number;
  temperature?: number;
}

export interface LlmResult {
  content: string;
  model: string;
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
}

/** Abstracción del proveedor LLM (ADR-004). Solo recibe texto SEUDONIMIZADO. */
export interface LlmProvider {
  readonly name: string;
  complete(req: LlmRequest): Promise<LlmResult>;
}

export const LLM_PROVIDER = Symbol('LLM_PROVIDER');
