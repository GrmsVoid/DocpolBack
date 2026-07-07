import { PasswordService } from './password.service';

describe('PasswordService (Argon2id)', () => {
  const svc = new PasswordService();

  it('hashea y verifica correctamente', async () => {
    const hash = await svc.hash('unaClaveSegura123');
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await svc.verify(hash, 'unaClaveSegura123')).toBe(true);
  });

  it('rechaza una contraseña incorrecta', async () => {
    const hash = await svc.hash('correcta');
    expect(await svc.verify(hash, 'incorrecta')).toBe(false);
  });

  it('produce hashes distintos para la misma contraseña (salt aleatorio)', async () => {
    const a = await svc.hash('misma');
    const b = await svc.hash('misma');
    expect(a).not.toBe(b);
    expect(await svc.verify(a, 'misma')).toBe(true);
    expect(await svc.verify(b, 'misma')).toBe(true);
  });
});
