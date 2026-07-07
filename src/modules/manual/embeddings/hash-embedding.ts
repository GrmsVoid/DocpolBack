/**
 * Embedding léxico determinista (feature hashing) a 1024 dimensiones — sin red.
 *
 * Es el motor del `FakeEmbeddingsProvider` y también lo usa el seed para vectorizar
 * los fragmentos del manual, de modo que consulta y corpus viven en el MISMO espacio
 * (indispensable para que la búsqueda por coseno funcione offline y en tests).
 *
 * Puro: sin dependencias de Nest ni de red. Si se configura un modelo de embeddings
 * real (OpenRouter), hay que reindexar el corpus con ese proveedor (`/manual/reindex`).
 */
export const EMBEDDING_DIM = 1024;

// Palabras vacías del español (y algunas en inglés) que no aportan a la recuperación.
const STOP = new Set([
  'de', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas', 'y', 'o', 'a', 'en', 'del',
  'al', 'que', 'se', 'por', 'con', 'para', 'su', 'sus', 'lo', 'le', 'les', 'es', 'son',
  'como', 'mas', 'pero', 'sin', 'sobre', 'entre', 'ser', 'este', 'esta', 'estos', 'estas',
  'the', 'of', 'and', 'to', 'in',
]);

function stripAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Tokeniza: minúsculas, sin acentos, unigramas + bigramas (para captar frases). */
export function tokens(text: string): string[] {
  const raw = stripAccents(text)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !STOP.has(t));
  const grams = [...raw];
  for (let i = 0; i < raw.length - 1; i++) grams.push(`${raw[i]}_${raw[i + 1]}`);
  return grams;
}

/** FNV-1a de 32 bits (determinista, rápido). */
function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Vector L2-normalizado de `EMBEDDING_DIM` dimensiones (bolsa de tokens hasheados). */
export function embedText(text: string): number[] {
  const v = new Array<number>(EMBEDDING_DIM).fill(0);
  for (const t of tokens(text)) {
    v[fnv1a(t) % EMBEDDING_DIM] += 1;
  }
  let norm = 0;
  for (const x of v) norm += x * x;
  norm = Math.sqrt(norm) || 1;
  return v.map((x) => x / norm);
}

/** Serializa un vector al literal que entiende pgvector: `[0.1,0.2,...]`. */
export function toVectorLiteral(v: number[]): string {
  return `[${v.map((x) => (Math.abs(x) < 1e-7 ? '0' : x.toFixed(6))).join(',')}]`;
}

/** Ajusta un vector externo a `EMBEDDING_DIM` (trunca o rellena) y renormaliza. */
export function coerceDim(v: number[], dim = EMBEDDING_DIM): number[] {
  const out = new Array<number>(dim).fill(0);
  for (let i = 0; i < Math.min(dim, v.length); i++) out[i] = v[i];
  let norm = 0;
  for (const x of out) norm += x * x;
  norm = Math.sqrt(norm) || 1;
  return out.map((x) => x / norm);
}
