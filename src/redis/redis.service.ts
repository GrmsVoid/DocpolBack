import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { Env } from '../config/env.schema';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

export function createRedisClient(config: ConfigService<Env, true>): Redis {
  return new Redis(config.get('REDIS_URL', { infer: true }), {
    maxRetriesPerRequest: null,
    lazyConnect: false,
  });
}

/**
 * Acceso a Redis: cache, rate-limit (futuro) y store de refresh tokens.
 * Los refresh tokens se guardan por `jti` con TTL; la rotación revoca el anterior
 * y la lista de revocación vive aquí (plan/07-seguridad.md §3).
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);

  constructor(@Inject(REDIS_CLIENT) private readonly client: Redis) {}

  get raw(): Redis {
    return this.client;
  }

  private refreshKey(jti: string): string {
    return `refresh:${jti}`;
  }

  /** Registra un refresh token válido (jti → userId) con TTL en segundos. */
  async storeRefresh(jti: string, userId: string, ttlSeconds: number): Promise<void> {
    await this.client.set(this.refreshKey(jti), userId, 'EX', ttlSeconds);
  }

  /** Devuelve el userId si el refresh token sigue vigente, o null si fue revocado/expiró. */
  async getRefresh(jti: string): Promise<string | null> {
    return this.client.get(this.refreshKey(jti));
  }

  /** Revoca (elimina) un refresh token. */
  async revokeRefresh(jti: string): Promise<void> {
    await this.client.del(this.refreshKey(jti));
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit();
    this.logger.log('Conexión a Redis cerrada');
  }
}
