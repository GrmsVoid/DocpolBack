import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';

/**
 * Hashing de contraseñas con Argon2id (plan/07-seguridad.md §3: memoria 64 MB, t=3).
 */
@Injectable()
export class PasswordService {
  private readonly opts = {
    memoryCost: 65536, // 64 MB
    timeCost: 3,
    parallelism: 1,
  };

  hash(plain: string): Promise<string> {
    return hash(plain, this.opts);
  }

  verify(hashed: string, plain: string): Promise<boolean> {
    return verify(hashed, plain, this.opts);
  }
}
