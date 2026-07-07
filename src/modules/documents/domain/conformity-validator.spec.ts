import { ConformityValidator, FieldsSchema } from './conformity-validator';

const schema: FieldsSchema = {
  sections: [
    {
      fields: [
        { key: 'numero', type: 'correlative', auto: true },
        { key: 'encargado_nombre', type: 'text', source: 'profile.fullName', required: true },
        { key: 'finalidad', type: 'richtext', required: true },
        { key: 'citado_dni', type: 'text' },
        { key: 'encargado_celular', type: 'phone' },
        {
          key: 'citas',
          type: 'repeater',
          fields: [{ key: 'fecha_corta', type: 'date', format: 'DDMMMAA', required: true }],
        },
      ],
    },
  ],
  conformity_rules: ['fecha_corta_DDMMMAA:citas.fecha_corta', 'dni_8_digitos'],
};

describe('ConformityValidator', () => {
  const v = new ConformityValidator();

  it('acepta datos válidos', () => {
    const r = v.validate(schema, {
      finalidad: 'informarle sobre…',
      citado_dni: '41392818',
      encargado_celular: '987654321',
      citas: [{ fecha_corta: '08ENE25' }],
    });
    expect(r.valid).toBe(true);
    expect(r.errors).toHaveLength(0);
  });

  it('exige campos obligatorios de usuario (no los auto/source)', () => {
    const r = v.validate(schema, { citas: [{ fecha_corta: '08ENE25' }] });
    // finalidad falta -> error; numero(auto) y encargado_nombre(source) no.
    expect(r.valid).toBe(false);
    expect(r.errors.map((e) => e.field)).toContain('finalidad');
    expect(r.errors.map((e) => e.field)).not.toContain('numero');
    expect(r.errors.map((e) => e.field)).not.toContain('encargado_nombre');
  });

  it('rechaza DNI que no tenga 8 dígitos', () => {
    const r = v.validate(schema, { finalidad: 'x', citado_dni: '123' });
    expect(r.errors.map((e) => e.field)).toContain('citado_dni');
  });

  it('rechaza fecha corta con formato inválido dentro del repeater', () => {
    const r = v.validate(schema, { finalidad: 'x', citas: [{ fecha_corta: '2025-01-08' }] });
    expect(r.errors.map((e) => e.field)).toContain('fecha_corta');
  });

  it('acepta fecha corta 08ENE25', () => {
    const r = v.validate(schema, { finalidad: 'x', citas: [{ fecha_corta: '08ENE25' }] });
    expect(r.errors.map((e) => e.field)).not.toContain('fecha_corta');
  });

  it('advierte (no bloquea) si el teléfono no tiene 9 dígitos', () => {
    const r = v.validate(schema, { finalidad: 'x', encargado_celular: '123' });
    expect(r.valid).toBe(true);
    expect(r.warnings.map((w) => w.field)).toContain('encargado_celular');
  });
});
