/** Abstracción del proveedor de embeddings (paralela a LlmProvider, ADR-004). */
export interface EmbeddingsProvider {
  readonly name: string;
  readonly online: boolean;
  readonly dimensions: number;
  /** Devuelve un vector por cada texto de entrada (mismo orden). */
  embed(texts: string[]): Promise<number[][]>;
}

export const EMBEDDINGS_PROVIDER = Symbol('EMBEDDINGS_PROVIDER');
