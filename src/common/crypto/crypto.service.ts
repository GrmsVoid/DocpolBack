import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { Env } from '../../config/env.schema';

/**
 * CryptoService — ÚNICO punto de cifrado/descifrado de PII (regla innegociable #2).
 *
 * - Cifrado por campo: AES-256-GCM. Formato almacenado: `v1:iv:tag:ciphertext` (base64).
 * - Lookup determinista: HMAC-SHA256 hex de 64 chars (columnas `*_hash`, ej. value_hash).
 *
 * La clave maestra (`FIELD_ENCRYPTION_KEY`, 32 bytes base64) nunca se usa directamente:
 * se derivan subclaves independientes por HKDF-SHA256 (una para cifrar, otra para HMAC)
 * para no reutilizar material de clave entre primitivas.
 *
 * Rotación: el prefijo de versión (`v1`) permite lectura doble; al rotar, se añade `v2`
 * a `keyVersions` y se re-cifra en background. Descifrar respeta la versión del ciphertext.
 */
@Injectable()
export class CryptoService {
  private static readonly CURRENT_VERSION = 'v1';
  private static readonly IV_BYTES = 12; // recomendado para GCM
  private static readonly ALGO = 'aes-256-gcm';

  /** subclaves por versión */
  private readonly encKeys: Record<string, Buffer>;
  private readonly macKeys: Record<string, Buffer>;

  constructor(config: ConfigService<Env, true>) {
    const masterB64 = config.get('FIELD_ENCRYPTION_KEY', { infer: true });
    const master = Buffer.from(masterB64, 'base64');
    if (master.length !== 32) {
      throw new Error('FIELD_ENCRYPTION_KEY debe ser base64 de exactamente 32 bytes');
    }
    // Deriva subclaves deterministas por versión.
    this.encKeys = { v1: CryptoService.derive(master, 'docpol-field-enc-v1') };
    this.macKeys = { v1: CryptoService.derive(master, 'docpol-field-hmac-v1') };
  }

  private static derive(master: Buffer, info: string): Buffer {
    // salt vacío deliberadamente: la master ya es aleatoria de alta entropía.
    return Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), Buffer.from(info), 32));
  }

  /** Cifra texto plano → `v1:iv:tag:ciphertext` (partes en base64). */
  encrypt(plaintext: string): string {
    const version = CryptoService.CURRENT_VERSION;
    const key = this.encKeys[version];
    const iv = randomBytes(CryptoService.IV_BYTES);
    const cipher = createCipheriv(CryptoService.ALGO, key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [
      version,
      iv.toString('base64'),
      tag.toString('base64'),
      ciphertext.toString('base64'),
    ].join(':');
  }

  /** Descifra un payload `v1:iv:tag:ciphertext`. Lanza si es inválido o fue manipulado. */
  decrypt(payload: string): string {
    const parts = payload.split(':');
    if (parts.length !== 4) {
      throw new Error('Ciphertext con formato inválido (se esperaba v:iv:tag:ct)');
    }
    const [version, ivB64, tagB64, ctB64] = parts;
    const key = this.encKeys[version];
    if (!key) {
      throw new Error(`Versión de clave desconocida: ${version}`);
    }
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const ciphertext = Buffer.from(ctB64, 'base64');
    const decipher = createDecipheriv(CryptoService.ALGO, key, iv);
    decipher.setAuthTag(tag);
    const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return plaintext.toString('utf8');
  }

  /** Cifra si el valor no es null/undefined; devuelve null en caso contrario. */
  encryptNullable(plaintext: string | null | undefined): string | null {
    return plaintext == null ? null : this.encrypt(plaintext);
  }

  /** Descifra si el payload no es null/undefined; devuelve null en caso contrario. */
  decryptNullable(payload: string | null | undefined): string | null {
    return payload == null ? null : this.decrypt(payload);
  }

  /**
   * HMAC-SHA256 determinista para lookups por igualdad exacta (columnas `*_hash`).
   * Normaliza (trim + minúsculas) para que "41392818 " y "41392818" colisionen.
   * Devuelve hex de 64 chars (encaja en `CHAR(64)`).
   */
  hash(value: string): string {
    const normalized = value.trim().toLowerCase();
    return createHmac('sha256', this.macKeys[CryptoService.CURRENT_VERSION])
      .update(normalized, 'utf8')
      .digest('hex');
  }

  /** Compara dos HMAC hex en tiempo constante. */
  hashEquals(a: string, b: string): boolean {
    const ba = Buffer.from(a, 'hex');
    const bb = Buffer.from(b, 'hex');
    if (ba.length !== bb.length) return false;
    return timingSafeEqual(ba, bb);
  }
}
