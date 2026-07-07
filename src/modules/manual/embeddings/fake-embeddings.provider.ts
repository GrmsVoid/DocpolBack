import { EmbeddingsProvider } from './embeddings.provider';
import { EMBEDDING_DIM, embedText } from './hash-embedding';

/**
 * Embeddings offline deterministas (feature hashing léxico). Es el proveedor por
 * defecto: no requiere clave ni red y comparte espacio vectorial con el corpus del
 * seed, así la búsqueda del Manual funciona de inmediato. Ver `hash-embedding.ts`.
 */
export class FakeEmbeddingsProvider implements EmbeddingsProvider {
  readonly name = 'fake';
  readonly online = false;
  readonly dimensions = EMBEDDING_DIM;

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((t) => embedText(t));
  }
}
