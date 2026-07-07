import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { CreditReason, Plan, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

type Tx = Prisma.TransactionClient;

/**
 * Billing (parcial — Fase 1). De momento cubre el alta gratuita: al registrarse,
 * el usuario recibe suscripción al plan `free` + grant inicial de créditos en el
 * ledger. El débito transaccional con advisory lock y Culqi llegan en su fase
 * (plan/08-monetizacion.md, plan/03-backend.md §3.1).
 */
@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Saldo actual = balance_after del último asiento del ledger (0 si no hay). */
  async getBalance(userId: string): Promise<number> {
    const last = await this.prisma.creditLedger.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { balanceAfter: true },
    });
    return last?.balanceAfter ?? 0;
  }

  /** Plan activo del usuario (o null). */
  async getActivePlan(userId: string): Promise<Plan | null> {
    const sub = await this.prisma.subscription.findFirst({
      where: { userId, status: { in: ['active', 'trialing', 'past_due'] } },
      include: { plan: true },
    });
    return sub?.plan ?? null;
  }

  /**
   * Débito transaccional de créditos (plan/03 §3.1). Advisory lock por usuario para
   * evitar carreras; verifica saldo e inserta el asiento. DEBE correr dentro de una
   * transacción (se le pasa el `tx`). Lanza 402 si el saldo es insuficiente.
   */
  async debitCredits(
    tx: Tx,
    userId: string,
    cost: number,
    reason: CreditReason,
    ref?: { type: string; id: string },
  ): Promise<number> {
    // Lock por usuario que se libera al cerrar la transacción.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;

    const last = await tx.creditLedger.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { balanceAfter: true },
    });
    const balance = last?.balanceAfter ?? 0;
    if (balance < cost) {
      throw new HttpException(
        { code: 'PAYMENT_REQUIRED', message: 'Créditos insuficientes', needed: cost, balance },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const balanceAfter = balance - cost;
    await tx.creditLedger.create({
      data: {
        userId,
        delta: -cost,
        reason,
        refType: ref?.type,
        refId: ref?.id,
        balanceAfter,
      },
    });
    return balanceAfter;
  }

  /**
   * Alta del plan free: crea la suscripción activa y el grant mensual inicial.
   * Debe correr dentro de la transacción del registro (se le pasa el `tx`).
   * Idempotente-ish: si ya existe suscripción activa, no duplica.
   */
  async grantSignupFreePlan(tx: Tx, userId: string): Promise<void> {
    const freePlan = await tx.plan.findUnique({ where: { code: 'free' } });
    if (!freePlan) {
      this.logger.error('Plan "free" no existe — ¿corriste el seed?');
      throw new Error('Plan free no encontrado');
    }

    const existing = await tx.subscription.findFirst({
      where: { userId, status: { in: ['active', 'trialing', 'past_due'] } },
    });
    if (existing) return;

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setMonth(periodEnd.getMonth() + 1);

    await tx.subscription.create({
      data: {
        userId,
        planId: freePlan.id,
        status: 'active',
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
    });

    // Primer asiento del ledger: saldo inicial = créditos del plan.
    await tx.creditLedger.create({
      data: {
        userId,
        delta: freePlan.monthlyCredits,
        reason: 'monthly_grant',
        balanceAfter: freePlan.monthlyCredits,
        expiresAt: periodEnd,
      },
    });
  }
}
