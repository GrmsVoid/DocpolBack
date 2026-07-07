import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Observable, tap } from 'rxjs';
import { AUDIT_METADATA_KEY, AuditMeta } from './audit.decorator';
import { AuditService } from './audit.service';

interface AuthenticatedRequest extends Request {
  user?: { id?: string; unitId?: string };
}

/**
 * Interceptor global de auditoría: si el handler está anotado con `@Audit(...)`,
 * registra la acción tras una ejecución exitosa (append-only, sin PII).
 * Los handlers sin `@Audit` no generan ruido.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.getAllAndOverride<AuditMeta | undefined>(AUDIT_METADATA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!meta) return next.handle();

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = req.user;

    return next.handle().pipe(
      tap(() => {
        void this.audit.log({
          userId: user?.id ?? null,
          unitId: user?.unitId ?? null,
          action: meta.action,
          resourceType: meta.resourceType ?? null,
          resourceId: (req.params?.id as string) ?? null,
          ip: req.ip ?? null,
          userAgent: req.headers['user-agent'] ?? null,
        });
      }),
    );
  }
}
