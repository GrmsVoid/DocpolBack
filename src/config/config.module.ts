import { Global, Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule, ConfigService } from '@nestjs/config';
import { Env, validateEnv } from './env.schema';

/**
 * ConfigService tipado sobre el esquema zod.
 * Inyectar `AppConfigService` en lugar del ConfigService genérico para
 * obtener `get('DATABASE_URL')` con autocompletado y tipos.
 */
export type AppConfigService = ConfigService<Env, true>;

@Global()
@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
  ],
})
export class ConfigModule {}
