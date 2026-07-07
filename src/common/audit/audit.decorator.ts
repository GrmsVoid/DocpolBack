import { SetMetadata } from '@nestjs/common';

export const AUDIT_METADATA_KEY = 'docpol:audit';

export interface AuditMeta {
  action: string;
  resourceType?: string;
}

/**
 * Marca un handler para que `AuditInterceptor` registre la acción tras ejecutarse.
 * Ej: `@Audit('document.create', 'document')`
 */
export const Audit = (action: string, resourceType?: string) =>
  SetMetadata<string, AuditMeta>(AUDIT_METADATA_KEY, { action, resourceType });
