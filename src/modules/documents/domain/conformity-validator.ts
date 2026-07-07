import { Injectable } from '@nestjs/common';

export interface ConformityIssue {
  field: string;
  message: string;
}
export interface ConformityResult {
  valid: boolean;
  errors: ConformityIssue[];
  warnings: ConformityIssue[];
}

interface FieldSchema {
  key: string;
  type?: string;
  required?: boolean;
  auto?: boolean;
  source?: string;
  format?: string;
  fields?: FieldSchema[];
}
interface SectionSchema {
  fields: FieldSchema[];
}
export interface FieldsSchema {
  sections: SectionSchema[];
  conformity_rules?: string[];
}

const DDMMMAA = /^\d{2}[A-ZÑ]{3}\d{2}$/; // 08ENE25
const DNI = /^\d{8}$/;
const PHONE = /^\d{9}$/;

/**
 * Validador de conformidad PURO (plan/03 §3.3). Recorre el fields_schema y aplica
 * reglas del manual: campos obligatorios, DNI 8 dígitos, teléfono 9, fechas cortas
 * DDMMMAA. Devuelve errores (bloqueantes) y advertencias (no bloqueantes).
 */
@Injectable()
export class ConformityValidator {
  validate(schema: FieldsSchema, data: Record<string, unknown>): ConformityResult {
    const errors: ConformityIssue[] = [];
    const warnings: ConformityIssue[] = [];

    for (const section of schema.sections ?? []) {
      for (const field of section.fields ?? []) {
        this.checkField(field, data?.[field.key], errors, warnings);
      }
    }

    return { valid: errors.length === 0, errors, warnings };
  }

  // Tipos que el servidor resuelve o que expanden a subcampos (no se exigen como escalar).
  private static readonly SERVER_OR_STRUCTURAL = new Set([
    'party',
    'place_date',
    'static',
    'correlative',
    'crime_type',
  ]);

  private checkField(
    field: FieldSchema,
    value: unknown,
    errors: ConformityIssue[],
    warnings: ConformityIssue[],
  ): void {
    const userInput = !field.auto && !field.source;
    const structural = ConformityValidator.SERVER_OR_STRUCTURAL.has(field.type ?? '');
    const empty = this.isEmpty(value);

    if (field.required && userInput && !structural && empty) {
      errors.push({ field: field.key, message: `El campo "${field.key}" es obligatorio` });
      return;
    }
    if (empty) return;

    // Repeaters: valida cada elemento contra los subcampos.
    if (field.type === 'repeater' && Array.isArray(field.fields)) {
      if (!Array.isArray(value)) return;
      for (const item of value as Record<string, unknown>[]) {
        for (const sub of field.fields) {
          this.checkField(sub, item?.[sub.key], errors, warnings);
        }
      }
      return;
    }

    const str = String(value);

    if (field.format === 'DDMMMAA' && !DDMMMAA.test(str.toUpperCase())) {
      errors.push({ field: field.key, message: `"${field.key}" debe tener formato de fecha 08ENE25` });
    }
    if (this.isDniField(field) && !DNI.test(str)) {
      errors.push({ field: field.key, message: `"${field.key}" debe ser un DNI de 8 dígitos` });
    }
    if (field.type === 'phone' && !PHONE.test(str)) {
      warnings.push({ field: field.key, message: `"${field.key}" no parece un celular de 9 dígitos` });
    }
  }

  private isDniField(field: FieldSchema): boolean {
    return field.type === 'dni' || field.key === 'dni' || field.key.endsWith('_dni');
  }

  private isEmpty(v: unknown): boolean {
    return v == null || v === '' || (Array.isArray(v) && v.length === 0);
  }
}
