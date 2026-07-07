import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotImplementedException,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { Audit } from '../../common/audit/audit.decorator';
import { Public } from '../../common/auth/public.decorator';
import { Env } from '../../config/env.schema';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { TokenPair } from './token.service';

const REFRESH_COOKIE = 'refresh_token';

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Public()
  @Post('register')
  // Anti-abuso: 5 registros/min por IP (evita creación masiva de cuentas).
  @Throttle({ global: { limit: 5, ttl: 60_000 } })
  @Audit('auth.register', 'user')
  @ApiOperation({ summary: 'Registro con email y contraseña (crea plan free)' })
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.register(dto);
    this.setRefreshCookie(res, result.tokens);
    return {
      accessToken: result.tokens.accessToken,
      onboardingDone: result.onboardingDone,
      user: result.user,
    };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  // Anti fuerza-bruta: 5 intentos/min por IP (Argon2 ya encarece cada intento).
  @Throttle({ global: { limit: 5, ttl: 60_000 } })
  @Audit('auth.login', 'user')
  @ApiOperation({ summary: 'Login con email y contraseña' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(dto);
    this.setRefreshCookie(res, result.tokens);
    return {
      accessToken: result.tokens.accessToken,
      onboardingDone: result.onboardingDone,
      user: result.user,
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  // La rotación legítima es poco frecuente; 20/min corta el abuso de tokens robados.
  @Throttle({ global: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Rotar el access token usando el refresh cookie' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (!token) throw new NotImplementedException('No hay refresh token');
    const tokens = await this.auth.refresh(token);
    this.setRefreshCookie(res, tokens);
    return { accessToken: tokens.accessToken };
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cerrar sesión (revoca el refresh token)' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    await this.auth.logout(token);
    res.clearCookie(REFRESH_COOKIE, { path: '/api' });
    return { ok: true };
  }

  // ── Google OAuth (env-gated) ────────────────────────────────────────────────
  // Cableado: cuando GOOGLE_CLIENT_ID/SECRET estén en .env se implementa el flujo
  // real (redirect + intercambio de code, crea usuario con plan free). Sin config,
  // responde 501 para no fingir una capacidad ausente.
  @Public()
  @Get('google')
  @ApiOperation({ summary: 'Iniciar OAuth con Google (requiere configuración)' })
  google() {
    this.assertGoogleConfigured();
    throw new NotImplementedException('Flujo Google OAuth pendiente de implementación');
  }

  @Public()
  @Get('google/callback')
  @ApiOperation({ summary: 'Callback de Google OAuth (requiere configuración)' })
  googleCallback() {
    this.assertGoogleConfigured();
    throw new NotImplementedException('Callback Google OAuth pendiente de implementación');
  }

  private assertGoogleConfigured(): void {
    const clientId = this.config.get('GOOGLE_CLIENT_ID', { infer: true });
    if (!clientId) {
      throw new NotImplementedException('Google OAuth no está configurado en este entorno');
    }
  }

  private setRefreshCookie(res: Response, tokens: TokenPair): void {
    const isProd = this.config.get('NODE_ENV', { infer: true }) === 'production';
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      httpOnly: true,
      // En prod el front y la API viven en subdominios distintos de Railway → la
      // cookie de refresh es cross-site: requiere SameSite=None + Secure (HTTPS).
      // En dev (localhost) SameSite=Lax basta y evita exigir HTTPS.
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      path: '/api',
      maxAge: tokens.refreshTtlSeconds * 1000,
    });
  }
}
