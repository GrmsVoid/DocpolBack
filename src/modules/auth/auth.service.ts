import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AccessTokenPayload } from '../../common/auth/jwt-payload';
import { PrismaService } from '../../prisma/prisma.service';
import { BillingService } from '../billing/billing.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { PasswordService } from './password.service';
import { TokenPair, TokenService } from './token.service';

export interface AuthResult {
  tokens: TokenPair;
  onboardingDone: boolean;
  user: { id: string; email: string; firstName: string; lastName: string };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly billing: BillingService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const email = dto.email.toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Ya existe una cuenta con ese correo');

    const passwordHash = await this.passwords.hash(dto.password);

    // Transacción: crear usuario + alta del plan free (suscripción + grant de créditos).
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          passwordHash,
          firstName: dto.firstName,
          lastName: dto.lastName,
        },
      });
      await this.billing.grantSignupFreePlan(tx, created.id);
      return created;
    });

    const tokens = await this.tokens.issuePair({
      sub: user.id,
      plan: 'free',
      unit: user.unitId,
      role: user.role,
    });

    return {
      tokens,
      onboardingDone: user.onboardingDone,
      user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName },
    };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const email = dto.email.toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    const ok = await this.passwords.verify(user.passwordHash, dto.password);
    if (!ok) throw new UnauthorizedException('Credenciales inválidas');

    const claims = await this.buildClaims(user.id);
    const tokens = await this.tokens.issuePair(claims);
    return {
      tokens,
      onboardingDone: user.onboardingDone,
      user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName },
    };
  }

  /** Rotación: valida el refresh, revoca el jti usado y emite un par nuevo. */
  async refresh(refreshToken: string): Promise<TokenPair> {
    let payload;
    try {
      payload = await this.tokens.verifyRefresh(refreshToken);
    } catch {
      throw new UnauthorizedException('Refresh token inválido');
    }
    const activeUserId = await this.tokens.isRefreshActive(payload.jti);
    if (!activeUserId || activeUserId !== payload.sub) {
      throw new UnauthorizedException('Sesión expirada o revocada');
    }
    await this.tokens.revoke(payload.jti); // rotación: el anterior deja de valer
    const claims = await this.buildClaims(payload.sub);
    return this.tokens.issuePair(claims);
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    try {
      const payload = await this.tokens.verifyRefresh(refreshToken);
      await this.tokens.revoke(payload.jti);
    } catch {
      // token ya inválido: nada que revocar
    }
  }

  private async buildClaims(userId: string): Promise<AccessTokenPayload> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const subscription = await this.prisma.subscription.findFirst({
      where: { userId, status: { in: ['active', 'trialing', 'past_due'] } },
      include: { plan: { select: { code: true } } },
    });
    return {
      sub: user.id,
      plan: subscription?.plan.code ?? null,
      unit: user.unitId,
      role: user.role,
    };
  }
}
