import { PiiType, TokenEntry, TYPE_PREFIX, reidentify, tokenize } from './pii-tokenizer';

/** Allocator en memoria determinista para las pruebas (estable por valor). */
function makeAllocator() {
  const byValue = new Map<string, string>();
  const counters: Record<string, number> = {};
  const allocate = (value: string, type: PiiType): string => {
    const key = `${type}:${value.trim().toLowerCase()}`;
    const found = byValue.get(key);
    if (found) return found;
    counters[type] = (counters[type] ?? 0) + 1;
    const token = `${TYPE_PREFIX[type]}_${counters[type]}`;
    byValue.set(key, token);
    return token;
  };
  return { allocate };
}

const dict: TokenEntry[] = [
  { value: 'José Rodríguez Pérez', token: 'DENUNCIANTE_1', type: 'persona' },
  { value: '41392818', token: 'DNI_1', type: 'dni' },
  { value: 'Jr. Los Olivos 123', token: 'DIR_1', type: 'direccion' },
];

describe('pii-tokenizer', () => {
  it('reemplaza valores del diccionario por tokens', () => {
    const { allocate } = makeAllocator();
    const { text } = tokenize(
      'El denunciante José Rodríguez Pérez con DNI 41392818 domicilia en Jr. Los Olivos 123.',
      dict,
      allocate,
    );
    expect(text).toContain('[DENUNCIANTE_1]');
    expect(text).toContain('[DNI_1]');
    expect(text).toContain('[DIR_1]');
    expect(text).not.toContain('José Rodríguez');
    expect(text).not.toContain('41392818');
  });

  it('usa el valor más largo primero (no tokeniza parcialmente)', () => {
    const { allocate } = makeAllocator();
    const d: TokenEntry[] = [
      { value: 'José', token: 'PERSONA_9', type: 'persona' },
      { value: 'José Rodríguez Pérez', token: 'DENUNCIANTE_1', type: 'persona' },
    ];
    const { text } = tokenize('Declara José Rodríguez Pérez.', d, allocate);
    expect(text).toBe('Declara [DENUNCIANTE_1].');
  });

  it('detecta PII residual por regex (DNI, teléfono, email, placa)', () => {
    const { allocate } = makeAllocator();
    const { text } = tokenize(
      'Contacto 987654321, correo juan@example.com, DNI 20304050, placa ABC-123.',
      [],
      allocate,
    );
    expect(text).toContain('[TEL_1]');
    expect(text).toContain('[EMAIL_1]');
    expect(text).toContain('[DNI_1]');
    expect(text).toContain('[PLACA_1]');
    expect(text).not.toMatch(/987654321|juan@example|20304050|ABC-123/);
  });

  it('no confunde un teléfono de 9 dígitos con un DNI de 8', () => {
    const { allocate } = makeAllocator();
    const { text } = tokenize('Cel 987654321.', [], allocate);
    expect(text).toBe('Cel [TEL_1].');
  });

  it('es estable: el mismo valor produce el mismo token', () => {
    const { allocate } = makeAllocator();
    const { text } = tokenize('DNI 20304050 y otra vez 20304050.', [], allocate);
    expect(text).toBe('DNI [DNI_1] y otra vez [DNI_1].');
  });

  it('re-identifica exactamente (round-trip)', () => {
    const { allocate } = makeAllocator();
    const original = 'José Rodríguez Pérez (DNI 41392818) y el testigo con cel 987654321.';
    const { text, entries } = tokenize(original, dict, allocate);
    const map = Object.fromEntries(entries.map((e) => [e.token, e.value]));
    expect(reidentify(text, map)).toBe(original);
  });

  it('NUNCA inventa PII: tokens desconocidos se dejan visibles', () => {
    const out = reidentify('Cite a [TESTIGO_5] el día indicado.', { DENUNCIANTE_1: 'x' });
    expect(out).toBe('Cite a [TESTIGO_5] el día indicado.');
  });

  it('preserva los tokens del texto del LLM al re-identificar', () => {
    const map = { DENUNCIANTE_1: 'José Rodríguez', DNI_1: '41392818' };
    const llm = 'Se cita a [DENUNCIANTE_1], identificado con DNI [DNI_1], para la diligencia.';
    expect(reidentify(llm, map)).toBe(
      'Se cita a José Rodríguez, identificado con DNI 41392818, para la diligencia.',
    );
  });
});
