import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BillingService } from '../billing/billing.service';
import { TYPE_PREFIX, tokenize } from '../ai/domain/pii-tokenizer';
import { LLM_PROVIDER, LlmProvider } from '../ai/llm/llm.provider';
import { EMBEDDINGS_PROVIDER, EmbeddingsProvider } from './embeddings/embeddings.provider';
import { toVectorLiteral } from './embeddings/hash-embedding';
import { MANUAL_SYSTEM_PROMPT, RetrievedChunk, buildContextBlock } from './manual.prompts';
import { AskManualResponseDto, CitationDto, ManualStatusDto } from './dto/manual.dto';

const MANUAL_ASK_COST = 1;
const TOP_K = 5;
// Umbral de similitud coseno por debajo del cual se considera que el manual no cubre
// la consulta (con embeddings léxicos deterministas ~0.06 separa bien on/off-topic).
const MIN_SCORE = 0.06;
const MANUAL_VERSION = 'RD-776-2016';

interface ChunkRow {
  id: string;
  chapter: string | null;
  section: string | null;
  page: number;
  content: string;
  score: number;
}

@Injectable()
export class ManualService {
  private readonly logger = new Logger(ManualService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
    @Inject(EMBEDDINGS_PROVIDER) private readonly embeddings: EmbeddingsProvider,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
  ) {}

  async status(): Promise<ManualStatusDto> {
    const chunks = await this.prisma.manualChunk.count({ where: { manualVersion: MANUAL_VERSION } });
    return {
      provider: this.embeddings.name,
      online: this.embeddings.online,
      chunks,
      manualVersion: MANUAL_VERSION,
      llmOnline: this.llm.name !== 'fake',
    };
  }

  /** Pregunta al manual: recupera fragmentos por coseno, responde con citas y debita 1 crédito. */
  async ask(userId: string, question: string): Promise<AskManualResponseDto> {
    // Regla #1: nada llega al LLM sin pasar por el tokenizer. Aquí basta con depurar
    // la PII que el efectivo pudiera pegar (no se re-identifica: la respuesta es normativa).
    const cleanQuestion = this.scrub(question);

    const [queryVec] = await this.embeddings.embed([cleanQuestion]);
    const rows = await this.retrieve(queryVec);

    // Corpus vacío: no cobramos, invitamos a indexar.
    if (rows.length === 0) {
      return {
        answer:
          'El manual todavía no está indexado en este entorno. Pídele al administrador que ejecute la indexación.',
        citations: [],
        cost: 0,
        grounded: false,
      };
    }

    // Sin fragmentos suficientemente relevantes: respondemos sin gastar crédito.
    if (rows[0].score < MIN_SCORE) {
      return {
        answer:
          'El manual no detalla eso en los fragmentos disponibles. Prueba a reformular con los términos oficiales (p. ej. "márgenes del oficio", "estructura del informe policial").',
        citations: [],
        cost: 0,
        grounded: false,
      };
    }

    // Pre-check suave de saldo (el débito real es transaccional).
    if ((await this.billing.getBalance(userId)) < MANUAL_ASK_COST) {
      throw new HttpException(
        { code: 'PAYMENT_REQUIRED', message: 'Créditos insuficientes', needed: MANUAL_ASK_COST },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const retrieved: RetrievedChunk[] = rows.map((r, i) => ({
      n: i + 1,
      page: r.page,
      chapter: r.chapter,
      section: r.section,
      content: r.content,
    }));

    const result = await this.llm.complete({
      messages: [
        { role: 'system', content: MANUAL_SYSTEM_PROMPT },
        {
          role: 'user',
          content: `${buildContextBlock(retrieved)}\n\nPREGUNTA: ${cleanQuestion}`,
        },
      ],
      maxTokens: 700,
      temperature: 0.2,
    });

    await this.prisma.$transaction(async (tx) => {
      await this.billing.debitCredits(tx, userId, MANUAL_ASK_COST, 'ai_message', {
        type: 'manual_ask',
        id: userId,
      });
    });

    const citations: CitationDto[] = rows.map((r, i) => ({
      n: i + 1,
      page: r.page,
      chapter: r.chapter,
      section: r.section,
      score: Math.round(r.score * 1000) / 1000,
      snippet: r.content.length > 180 ? `${r.content.slice(0, 180)}…` : r.content,
    }));

    return { answer: result.content, citations, cost: MANUAL_ASK_COST, grounded: true };
  }

  /** Re-embebe TODOS los fragmentos con el proveedor actual (tras cambiar de embeddings). */
  async reindex(): Promise<{ reindexed: number }> {
    const chunks = await this.prisma.manualChunk.findMany({
      where: { manualVersion: MANUAL_VERSION },
      select: { id: true, content: true },
    });
    if (chunks.length === 0) return { reindexed: 0 };

    const vectors = await this.embeddings.embed(chunks.map((c) => c.content));
    for (let i = 0; i < chunks.length; i++) {
      const lit = toVectorLiteral(vectors[i]);
      await this.prisma.$executeRawUnsafe(
        `UPDATE manual_chunks SET embedding = $1::vector WHERE id = $2::uuid`,
        lit,
        chunks[i].id,
      );
    }
    this.logger.log(`Reindexados ${chunks.length} fragmentos con proveedor "${this.embeddings.name}"`);
    return { reindexed: chunks.length };
  }

  private async retrieve(queryVec: number[]): Promise<ChunkRow[]> {
    const lit = toVectorLiteral(queryVec);
    return this.prisma.$queryRaw<ChunkRow[]>`
      SELECT id, chapter, section, page, content,
             1 - (embedding <=> ${lit}::vector) AS score
      FROM manual_chunks
      WHERE manual_version = ${MANUAL_VERSION}
      ORDER BY embedding <=> ${lit}::vector
      LIMIT ${TOP_K}
    `;
  }

  /** Depura PII pegada por accidente (DNI, teléfono, email, placa) antes de salir al LLM. */
  private scrub(text: string): string {
    const counters: Record<string, number> = {};
    const seen = new Map<string, string>();
    const { text: clean } = tokenize(text, [], (value, type) => {
      const key = `${type}:${value.toLowerCase()}`;
      const existing = seen.get(key);
      if (existing) return existing;
      const token = `${TYPE_PREFIX[type]}_${(counters[type] = (counters[type] ?? 0) + 1)}`;
      seen.set(key, token);
      return token;
    });
    return clean;
  }
}
