import { UserRole } from '@prisma/client';

/** Claims mínimos del access token (plan/07-seguridad.md §3). */
export interface AccessTokenPayload {
  sub: string; // userId
  plan: string | null; // código de plan activo
  unit: string | null; // unitId
  role: UserRole;
}

/** Claims del refresh token: solo sujeto + jti (para revocación/rotación). */
export interface RefreshTokenPayload {
  sub: string;
  jti: string;
}

/** Forma de `req.user` tras validar el access token. */
export interface AuthenticatedUser {
  id: string;
  plan: string | null;
  unitId: string | null;
  role: UserRole;
}
