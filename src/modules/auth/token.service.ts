import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { Env } from '../../config/env.schema';
import {
  AccessTokenPayload,
  RefreshTokenPayload,
} from '../../common/auth/jwt-payload';
import { RedisService } from '../../redis/redis.service';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  refreshTtlSeconds: number;
}

/**
 * Emite y verifica tokens JWT. Access (15 min, secreto propio) + refresh (30 d,
 * secreto propio) con `jti` registrado en Redis para rotación/revocación
 * (plan/07-seguridad.md §3).
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly redis: RedisService,
  ) {}

  async issuePair(claims: AccessTokenPayload): Promise<TokenPair> {
    const accessToken = await this.jwt.signAsync(claims, {
      secret: this.config.get('JWT_SECRET', { infer: true }),
      expiresIn: this.config.get('JWT_ACCESS_TTL', { infer: true }),
    });

    const jti = randomUUID();
    const refreshToken = await this.jwt.signAsync(
      { sub: claims.sub, jti } satisfies RefreshTokenPayload,
      {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
        expiresIn: this.config.get('JWT_REFRESH_TTL', { infer: true }),
      },
    );

    const decoded = this.jwt.decode(refreshToken) as { exp: number };
    const refreshTtlSeconds = Math.max(decoded.exp - Math.floor(Date.now() / 1000), 0);
    await this.redis.storeRefresh(jti, claims.sub, refreshTtlSeconds);

    return { accessToken, refreshToken, refreshTtlSeconds };
  }

  /** Verifica la firma del refresh token y devuelve su payload. */
  async verifyRefresh(token: string): Promise<RefreshTokenPayload> {
    return this.jwt.verifyAsync<RefreshTokenPayload>(token, {
      secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
    });
  }

  /** ¿El jti sigue vigente en Redis? (no revocado). */
  isRefreshActive(jti: string): Promise<string | null> {
    return this.redis.getRefresh(jti);
  }

  revoke(jti: string): Promise<void> {
    return this.redis.revokeRefresh(jti);
  }
}
