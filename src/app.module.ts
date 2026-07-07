import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule } from './config/config.module';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { StorageModule } from './storage/storage.module';
import { CryptoModule } from './common/crypto/crypto.module';
import { AuditModule } from './common/audit/audit.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { UnitsModule } from './modules/units/units.module';
import { CasesModule } from './modules/cases/cases.module';
import { TemplatesModule } from './modules/templates/templates.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { GenerationModule } from './modules/generation/generation.module';
import { AiModule } from './modules/ai/ai.module';
import { ManualModule } from './modules/manual/manual.module';
import { BillingModule } from './modules/billing/billing.module';

/**
 * Módulo raíz. Módulos de dominio pendientes (cases, documents, generation, ai,
 * knowledge, agenda, notifications) se añaden en fases posteriores.
 * Ver plan/03-backend.md §1 y plan/09-roadmap.md.
 */
@Module({
  imports: [
    // Infra global
    ConfigModule, // valida env con zod al arrancar
    // Rate limiting global (plan/07 §hardening): 120 req/min por IP. Los endpoints
    // sensibles (auth) endurecen con @Throttle propio. En prod multi-instancia,
    // migrar el storage a Redis.
    ThrottlerModule.forRoot({ throttlers: [{ name: 'global', ttl: 60_000, limit: 120 }] }),
    PrismaModule, // PrismaService
    RedisModule, // Redis (refresh tokens, cache)
    StorageModule, // objetos (FS local en dev / R2 en prod)
    CryptoModule, // CryptoService (único punto de cifrado)
    AuditModule, // AuditService + AuditInterceptor

    // Dominio (Fase 1)
    AuthModule, // registra el JwtAuthGuard global
    UsersModule,
    UnitsModule,
    CasesModule,
    TemplatesModule,
    DocumentsModule,
    GenerationModule,
    AiModule,
    ManualModule,
    BillingModule,

    HealthModule,
  ],
  providers: [
    // Aplica el rate limit a TODA la API (los @Public también).
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
