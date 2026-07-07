import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuditEntry {
  userId?: string | null;
  unitId?: string | null;
  action: string; // 'document.create', 'party.decrypt', 'login.success'...
  resourceType?: string | null;
  resourceId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  /** NUNCA PII en claro (regla innegociable #5). */
  metadata?: Record<string, unknown>;
}

/**
 * Registro de auditoría append-only (`audit_logs`).
 * Nunca lanza hacia el llamador: un fallo de auditoría no debe tumbar la petición,
 * pero sí se registra en el logger de aplicación.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: entry.userId ?? null,
          unitId: entry.unitId ?? null,
          action: entry.action,
          resourceType: entry.resourceType ?? null,
          resourceId: entry.resourceId ?? null,
          ip: entry.ip ?? null,
          userAgent: entry.userAgent ?? null,
          metadata: (entry.metadata ?? {}) as object,
        },
      });
    } catch (err) {
      this.logger.error(`No se pudo registrar auditoría [${entry.action}]`, err as Error);
    }
  }
}
