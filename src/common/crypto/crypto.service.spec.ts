import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import { CryptoService } from './crypto.service';

/** ConfigService falso que devuelve una clave maestra fija de 32 bytes en base64. */
function makeConfig(keyB64: string): ConfigService {
  return {
    get: (name: string) => (name === 'FIELD_ENCRYPTION_KEY' ? keyB64 : undefined),
  } as unknown as ConfigService;
}

describe('CryptoService', () => {
  const KEY_B64 = randomBytes(32).toString('base64');
  let crypto: CryptoService;

  beforeEach(() => {
    crypto = new CryptoService(makeConfig(KEY_B64) as never);
  });

  describe('inicialización', () => {
    it('rechaza una clave que no sea de 32 bytes', () => {
      const shortKey = randomBytes(16).toString('base64');
      expect(() => new CryptoService(makeConfig(shortKey) as never)).toThrow(/32 bytes/);
    });
  });

  describe('encrypt / decrypt', () => {
    it('hace round-trip de un valor simple', () => {
      const plain = 'José Rodríguez Pérez';
      const enc = crypto.encrypt(plain);
      expect(crypto.decrypt(enc)).toBe(plain);
    });

    it('preserva unicode, emojis y saltos de línea', () => {
      const plain = 'DNI 41392818 — Jr. Los Ñandúes 123\nPacasmayo 🇵🇪';
      expect(crypto.decrypt(crypto.encrypt(plain))).toBe(plain);
    });

    it('preserva la cadena vacía', () => {
      expect(crypto.decrypt(crypto.encrypt(''))).toBe('');
    });

    it('produce el formato v1:iv:tag:ciphertext', () => {
      const enc = crypto.encrypt('x');
      const parts = enc.split(':');
      expect(parts).toHaveLength(4);
      expect(parts[0]).toBe('v1');
    });

    it('es no determinista: mismo texto → distinto ciphertext (IV aleatorio)', () => {
      const a = crypto.encrypt('mismo valor');
      const b = crypto.encrypt('mismo valor');
      expect(a).not.toBe(b);
      expect(crypto.decrypt(a)).toBe(crypto.decrypt(b));
    });

    it('detecta manipulación del ciphertext (autenticación GCM)', () => {
      const enc = crypto.encrypt('dato sensible');
      const parts = enc.split(':');
      const ctBuf = Buffer.from(parts[3], 'base64');
      ctBuf[0] ^= 0x01; // corrompe un byte
      parts[3] = ctBuf.toString('base64');
      expect(() => crypto.decrypt(parts.join(':'))).toThrow();
    });

    it('detecta manipulación del tag de autenticación', () => {
      const enc = crypto.encrypt('dato sensible');
      const parts = enc.split(':');
      const tagBuf = Buffer.from(parts[2], 'base64');
      tagBuf[0] ^= 0x01;
      parts[2] = tagBuf.toString('base64');
      expect(() => crypto.decrypt(parts.join(':'))).toThrow();
    });

    it('rechaza un payload con formato inválido', () => {
      expect(() => crypto.decrypt('no-es-valido')).toThrow(/formato inválido/);
    });

    it('rechaza una versión de clave desconocida', () => {
      const enc = crypto.encrypt('x');
      const parts = enc.split(':');
      parts[0] = 'v99';
      expect(() => crypto.decrypt(parts.join(':'))).toThrow(/Versión de clave desconocida/);
    });

    it('no puede descifrarse con otra clave maestra', () => {
      const enc = crypto.encrypt('secreto');
      const otro = new CryptoService(makeConfig(randomBytes(32).toString('base64')) as never);
      expect(() => otro.decrypt(enc)).toThrow();
    });
  });

  describe('helpers nullable', () => {
    it('encryptNullable devuelve null para null/undefined', () => {
      expect(crypto.encryptNullable(null)).toBeNull();
      expect(crypto.encryptNullable(undefined)).toBeNull();
    });

    it('decryptNullable devuelve null para null/undefined', () => {
      expect(crypto.decryptNullable(null)).toBeNull();
      expect(crypto.decryptNullable(undefined)).toBeNull();
    });

    it('round-trip nullable de un valor presente', () => {
      const enc = crypto.encryptNullable('987654321');
      expect(enc).not.toBeNull();
      expect(crypto.decryptNullable(enc)).toBe('987654321');
    });
  });

  describe('hash (HMAC-SHA256 para lookup determinista)', () => {
    it('es determinista y de 64 chars hex', () => {
      const h = crypto.hash('41392818');
      expect(h).toMatch(/^[0-9a-f]{64}$/);
      expect(crypto.hash('41392818')).toBe(h);
    });

    it('normaliza espacios y mayúsculas', () => {
      expect(crypto.hash('  41392818 ')).toBe(crypto.hash('41392818'));
      expect(crypto.hash('ABC-123')).toBe(crypto.hash('abc-123'));
    });

    it('valores distintos → hashes distintos', () => {
      expect(crypto.hash('41392818')).not.toBe(crypto.hash('41392819'));
    });

    it('depende de la clave maestra (no es un SHA público)', () => {
      const otro = new CryptoService(makeConfig(randomBytes(32).toString('base64')) as never);
      expect(otro.hash('41392818')).not.toBe(crypto.hash('41392818'));
    });

    it('hashEquals compara en tiempo constante', () => {
      const h = crypto.hash('valor');
      expect(crypto.hashEquals(h, crypto.hash('valor'))).toBe(true);
      expect(crypto.hashEquals(h, crypto.hash('otro'))).toBe(false);
    });
  });
});
