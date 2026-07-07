import { InternalServerErrorException, Logger } from '@nestjs/common';
import { EmbeddingsProvider } from './embeddings.provider';
import { EMBEDDING_DIM, coerceDim } from './hash-embedding';

const ENDPOINT = 'https://openrouter.ai/api/v1/embeddings';

/**
 * Embeddings reales vía OpenRouter. Se activa solo si hay OPENROUTER_API_KEY **y**
 * OPENROUTER_EMBEDDING_MODEL. Los vectores se ajustan a `EMBEDDING_DIM` (columna
 * vector(1024)). Al cambiar de proveedor hay que reindexar el corpus (`/manual/reindex`),
 * pues consulta y corpus deben compartir el mismo espacio.
 */
export class OpenRouterEmbeddingsProvider implements EmbeddingsProvider {
  readonly name = 'openrouter';
  readonly online = true;
  readonly dimensions = EMBEDDING_DIM;
  private readonly logger = new Logger(OpenRouterEmbeddingsProvider.name);

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly appUrl: string,
  ) {}

  async embed(texts: string[]): Promise<number[][]> {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': this.appUrl,
        'X-Title': 'DOCPOL',
      },
      body: JSON.stringify({ model: this.model, input: texts }),
    });

    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      this.logger.error(`OpenRouter embeddings ${res.status}: ${detail}`);
      throw new InternalServerErrorException('El servicio de embeddings no está disponible');
    }

    const json = (await res.json()) as { data?: { embedding: number[] }[] };
    const vectors = (json.data ?? []).map((d) => coerceDim(d.embedding));
    if (vectors.length !== texts.length) {
      throw new InternalServerErrorException('Respuesta de embeddings incompleta');
    }
    return vectors;
  }
}
