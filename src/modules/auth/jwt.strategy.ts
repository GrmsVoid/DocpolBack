import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AccessTokenPayload, AuthenticatedUser } from '../../common/auth/jwt-payload';
import { Env } from '../../config/env.schema';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService<Env, true>) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get('JWT_SECRET', { infer: true }),
    });
  }

  /** El valor devuelto queda en `req.user`. */
  validate(payload: AccessTokenPayload): AuthenticatedUser {
    return {
      id: payload.sub,
      plan: payload.plan,
      unitId: payload.unit,
      role: payload.role,
    };
  }
}
