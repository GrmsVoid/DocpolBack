import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AiPurpose } from '@prisma/client';
import { CryptoService } from '../../common/crypto/crypto.service';
import { PrismaService } from '../../prisma/prisma.service';
import { BillingService } from '../billing/billing.service';
import { TYPE_PREFIX, tokenize } from './domain/pii-tokenizer';
import { LLM_PROVIDER, LlmMessage, LlmProvider } from './llm/llm.provider';
import { SYSTEM_PROMPT } from './prompts';
import { TokenizerService } from './tokenizer.service';

const AI_MESSAGE_COST = 1;

export interface AiMessageView {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string; // re-identificado (para el usuario)
  createdAt: Date;
}

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly tokenizer: TokenizerService,
    private readonly billing: BillingService,
    @Inject(LLM_PROVIDER) private readonly llm: LlmProvider,
  ) {}

  get providerName(): string {
    return this.llm.name;
  }

  async createSession(
    userId: string,
    dto: { caseId?: string; documentId?: string; purpose: AiPurpose },
  ): Promise<{ id: string; model: string }> {
    // Gating: los formatos de inteligencia (ai_allowed=false) no usan IA.
    if (dto.documentId) await this.assertAiAllowed(userId, dto.documentId);

    const session = await this.prisma.aiSession.create({
      data: {
        userId,
        caseId: dto.caseId,
        documentId: dto.documentId,
        purpose: dto.purpose,
        model: this.llm.name,
      },
    });
    return { id: session.id, model: session.model };
  }

  async listMessages(userId: string, sessionId: string): Promise<AiMessageView[]> {
    await this.ensureSession(userId, sessionId);
    const rows = await this.prisma.aiMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((m) => ({
      id: m.id,
      role: m.role,
      content: this.crypto.decrypt(m.contentEnc),
      createdAt: m.createdAt,
    }));
  }

  /** Envía un mensaje: seudonimiza → LLM → re-identifica → persiste, y debita 1 crédito. */
  async sendMessage(
    userId: string,
    sessionId: string,
    content: string,
  ): Promise<{ content: string; cost: number }> {
    const session = await this.ensureSession(userId, sessionId);
    if (session.documentId) await this.assertAiAllowed(userId, session.documentId);

    // Pre-check suave de saldo (el débito real es transaccional).
    if ((await this.billing.getBalance(userId)) < AI_MESSAGE_COST) {
      throw new HttpException(
        { code: 'PAYMENT_REQUIRED', message: 'Créditos insuficientes', needed: AI_MESSAGE_COST },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    // Seudonimización (con caso → diccionario del caso; sin caso → solo regex).
    const { text: tokenizedUser, map } = session.caseId
      ? await this.tokenizer.pseudonymize(session.caseId, userId, content)
      : this.tokenizeStateless(content);

    // Historial previo (versiones tokenizadas, sin PII).
    const prior = await this.prisma.aiMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    });
    const history: LlmMessage[] = prior.map((m) => ({
      role: m.role,
      content: m.contentTokenized ?? '',
    }));

    const llmMessages: LlmMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...history,
      { role: 'user', content: tokenizedUser },
    ];

    const result = await this.llm.complete({ messages: llmMessages, maxTokens: 1024 });
    const reidentified = this.tokenizer.reidentify(result.content, map);

    // Débito + persistencia en una transacción.
    await this.prisma.$transaction(async (tx) => {
      await this.billing.debitCredits(tx, userId, AI_MESSAGE_COST, 'ai_message', {
        type: 'ai_session',
        id: sessionId,
      });
      await tx.aiMessage.create({
        data: {
          sessionId,
          role: 'user',
          contentEnc: this.crypto.encrypt(content), // con PII (para el usuario)
          contentTokenized: tokenizedUser, // sin PII (auditable)
        },
      });
      await tx.aiMessage.create({
        data: {
          sessionId,
          role: 'assistant',
          contentEnc: this.crypto.encrypt(reidentified),
          contentTokenized: result.content,
          tokensIn: result.tokensIn,
          tokensOut: result.tokensOut,
          costUsd: result.costUsd,
        },
      });
    });

    return { content: reidentified, cost: AI_MESSAGE_COST };
  }

  private async ensureSession(userId: string, sessionId: string) {
    const session = await this.prisma.aiSession.findFirst({ where: { id: sessionId, userId } });
    if (!session) throw new NotFoundException('Sesión de IA no encontrada');
    return session;
  }

  private async assertAiAllowed(userId: string, documentId: string): Promise<void> {
    const doc = await this.prisma.document.findFirst({
      where: { id: documentId, ownerId: userId },
      include: { templateVersion: { include: { template: true } } },
    });
    if (doc && !doc.templateVersion.template.aiAllowed) {
      throw new ForbiddenException('Este formato (inteligencia) no admite asistencia de IA');
    }
  }

  /** Tokenización sin caso: solo regex (protege PII pegada), sin persistir el mapa. */
  private tokenizeStateless(content: string): { text: string; map: Record<string, string> } {
    const map: Record<string, string> = {};
    const counters: Record<string, number> = {};
    const byValue = new Map<string, string>();
    const { text } = tokenize(content, [], (value, type) => {
      const key = `${type}:${value.toLowerCase()}`;
      const existing = byValue.get(key);
      if (existing) return existing;
      const token = `${TYPE_PREFIX[type]}_${(counters[type] = (counters[type] ?? 0) + 1)}`;
      byValue.set(key, token);
      map[token] = value;
      return token;
    });
    return { text, map };
  }
}
