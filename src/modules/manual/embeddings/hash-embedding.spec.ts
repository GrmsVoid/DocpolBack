import { EMBEDDING_DIM, coerceDim, embedText, toVectorLiteral } from './hash-embedding';

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot; // vectores ya L2-normalizados
}

describe('hash-embedding', () => {
  it('es determinista y de la dimensión correcta', () => {
    const a = embedText('márgenes del oficio policial');
    const b = embedText('márgenes del oficio policial');
    expect(a).toHaveLength(EMBEDDING_DIM);
    expect(a).toEqual(b);
  });

  it('produce vectores L2-normalizados', () => {
    const v = embedText('acta de detención del imputado');
    const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    expect(norm).toBeCloseTo(1, 5);
  });

  it('es insensible a acentos y mayúsculas', () => {
    expect(embedText('CITACIÓN Policial')).toEqual(embedText('citacion policial'));
  });

  it('rankea el fragmento relevante por encima de uno no relacionado (coseno)', () => {
    const query = embedText('¿qué márgenes y tamaño de página tiene el documento?');
    const relevante = embedText(
      'El documento se elabora en papel A4 con márgenes superior 3.5, inferior 2.0, izquierdo 3.5 y derecho 2.0 cm.',
    );
    const irrelevante = embedText(
      'La manifestación recoge la declaración del testigo con preguntas y respuestas numeradas.',
    );
    expect(cosine(query, relevante)).toBeGreaterThan(cosine(query, irrelevante));
  });

  it('serializa al literal de pgvector', () => {
    const lit = toVectorLiteral([0.5, 0, -0.25]);
    expect(lit).toBe('[0.500000,0,-0.250000]');
  });

  it('coerceDim ajusta longitud y renormaliza', () => {
    const v = coerceDim([3, 4], 4); // padding a 4 dims + normaliza
    expect(v).toHaveLength(4);
    expect(Math.sqrt(v.reduce((s, x) => s + x * x, 0))).toBeCloseTo(1, 5);
  });
});
