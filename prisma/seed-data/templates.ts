// Catálogo de los 69 formatos del Manual de Documentación Policial (R.D. N°776-2016).
// Fuente: plan/05-motor-plantillas.md §2. Categorías y clasificación (Ley 27806).

import type { Classification, TemplateCategory } from '@prisma/client';

export interface TemplateSeed {
  code: string;
  name: string;
  category: TemplateCategory;
  classification?: Classification; // default 'comun'
  aiAllowed?: boolean; // default true
  minPlan: 'free' | 'suboficial' | 'oficial' | 'unidad';
}

// Free tier (5 básicos) y resto de los 14 MVP → gating por plan (plan/08-monetizacion.md §1).
const FREE = new Set(['F30', 'F54', 'F56', 'F61', 'F68']);
const MVP_SUBOFICIAL = new Set(['F05', 'F14', 'F19', 'F24', 'F41', 'F46', 'F48', 'F49', 'F55']);
const minPlanFor = (code: string): TemplateSeed['minPlan'] =>
  FREE.has(code) ? 'free' : MVP_SUBOFICIAL.has(code) ? 'suboficial' : 'oficial';

interface Raw {
  code: string;
  name: string;
  category: TemplateCategory;
  classification?: Classification;
  aiAllowed?: boolean;
}

const RAW: Raw[] = [
  // ── ACTAS (F01–F25) ─────────────────────────────────────────────────────────
  { code: 'F01', name: 'Acta de Audiencia', category: 'actas' },
  { code: 'F02', name: 'Acta de Aislamiento de Persona', category: 'actas' },
  { code: 'F03', name: 'Acta de Allanamiento y Registro', category: 'actas' },
  { code: 'F04', name: 'Acta de Cadena de Custodia', category: 'actas' },
  { code: 'F05', name: 'Acta de Detención', category: 'actas' },
  { code: 'F06', name: 'Acta de Entrega y Recepción', category: 'actas' },
  { code: 'F07', name: 'Acta de Hallazgo y Recojo', category: 'actas' },
  { code: 'F08', name: 'Acta de Incautación', category: 'actas' },
  {
    code: 'F09',
    name: 'Acta de Información de Derechos y Deberes de la Víctima/Agraviado/Testigo',
    category: 'actas',
  },
  {
    code: 'F10',
    name: 'Acta de Ingreso, Aislamiento, Protección y Traslado del Reconocedor',
    category: 'actas',
  },
  { code: 'F11', name: 'Acta de Inmovilización', category: 'actas' },
  { code: 'F12', name: 'Acta de Intervención Policial', category: 'actas' },
  { code: 'F13', name: 'Acta de Lacrado', category: 'actas' },
  { code: 'F14', name: 'Acta de Lectura de Derechos del Imputado', category: 'actas' },
  { code: 'F15', name: 'Acta de Lectura de Obligaciones del Testigo', category: 'actas' },
  { code: 'F16', name: 'Acta de Levantamiento de Cadáver', category: 'actas' },
  { code: 'F17', name: 'Acta de Llegada a la Escena del Delito', category: 'actas' },
  { code: 'F18', name: 'Acta de Recepción de Persona por Arresto Ciudadano', category: 'actas' },
  { code: 'F19', name: 'Acta de Recepción de Denuncia Verbal', category: 'actas' },
  { code: 'F20', name: 'Acta de Reconocimiento Físico/Fotográfico', category: 'actas' },
  { code: 'F21', name: 'Acta de Registro de Inmuebles', category: 'actas' },
  { code: 'F22', name: 'Acta de Registro de Equipaje', category: 'actas' },
  { code: 'F23', name: 'Acta de Registro Domiciliaria', category: 'actas' },
  { code: 'F24', name: 'Acta de Registro Personal e Incautación', category: 'actas' },
  { code: 'F25', name: 'Acta de Registro de Vehículo e Incautación', category: 'actas' },

  // ── INTELIGENCIA (F26, F51–F53) — sin IA, reservado ─────────────────────────
  {
    code: 'F26',
    name: 'Apreciación de Situación de Inteligencia',
    category: 'inteligencia',
    classification: 'reservado',
    aiAllowed: false,
  },

  // ── INVESTIGACIÓN ────────────────────────────────────────────────────────────
  { code: 'F27', name: 'Atestado Policial', category: 'investigacion' },

  // ── ADMINISTRATIVOS ──────────────────────────────────────────────────────────
  { code: 'F28', name: 'Carta Funcional', category: 'administrativos' },
  { code: 'F29', name: 'Certificación', category: 'administrativos' },

  // ── INVESTIGACIÓN ────────────────────────────────────────────────────────────
  { code: 'F30', name: 'Citación Policial', category: 'investigacion' },

  // ── ADMINISTRATIVOS ──────────────────────────────────────────────────────────
  { code: 'F31', name: 'Constancia', category: 'administrativos' },
  { code: 'F32', name: 'Copia Certificada', category: 'administrativos' },
  { code: 'F33', name: 'Decreto', category: 'administrativos' },
  { code: 'F34', name: 'Devolución', category: 'administrativos' },
  { code: 'F35', name: 'Disposición de Comando', category: 'administrativos' },
  { code: 'F36', name: 'Elevación', category: 'administrativos' },
  { code: 'F37', name: 'Hoja Básica de Requisitoria', category: 'administrativos' },
  { code: 'F38', name: 'Hoja de Datos de Identificación', category: 'administrativos' },
  { code: 'F39', name: 'Hoja de Estudio y Opinión', category: 'administrativos' },
  { code: 'F40', name: 'Hoja de Recomendación', category: 'administrativos' },
  { code: 'F41', name: 'Informe', category: 'administrativos' },
  { code: 'F42', name: 'Informe Administrativo', category: 'administrativos' },
  { code: 'F43', name: 'Informe de Estudio de Estado Mayor', category: 'administrativos' },

  // ── INVESTIGACIÓN ────────────────────────────────────────────────────────────
  { code: 'F44', name: 'Informe de Acto Antisocial', category: 'investigacion' },
  { code: 'F45', name: 'Informe por Situación Irregular de Menor', category: 'investigacion' },
  { code: 'F46', name: 'Informe Policial', category: 'investigacion' },

  // ── ADMINISTRATIVOS ──────────────────────────────────────────────────────────
  { code: 'F47', name: 'Inventario de Relevo', category: 'administrativos' },

  // ── INVESTIGACIÓN ────────────────────────────────────────────────────────────
  { code: 'F48', name: 'Manifestación (marco NCPP)', category: 'investigacion' },

  // ── ADMINISTRATIVOS ──────────────────────────────────────────────────────────
  { code: 'F49', name: 'Memorándum', category: 'administrativos' },
  { code: 'F50', name: 'Memorándum Múltiple', category: 'administrativos' },

  // ── INTELIGENCIA ─────────────────────────────────────────────────────────────
  {
    code: 'F51',
    name: 'Nota de Agente',
    category: 'inteligencia',
    classification: 'reservado',
    aiAllowed: false,
  },
  {
    code: 'F52',
    name: 'Nota de Información',
    category: 'inteligencia',
    classification: 'reservado',
    aiAllowed: false,
  },
  {
    code: 'F53',
    name: 'Nota Informativa',
    category: 'inteligencia',
    classification: 'reservado',
    aiAllowed: false,
  },

  // ── INVESTIGACIÓN ────────────────────────────────────────────────────────────
  { code: 'F54', name: 'Notificación Policial', category: 'investigacion' },
  { code: 'F55', name: 'Notificación de Detención', category: 'investigacion' },

  // ── ADMINISTRATIVOS ──────────────────────────────────────────────────────────
  { code: 'F56', name: 'Oficio', category: 'administrativos' },
  { code: 'F57', name: 'Orden de Incorporación', category: 'administrativos' },

  // ── PLANES Y ÓRDENES ─────────────────────────────────────────────────────────
  { code: 'F58', name: 'Orden de Operaciones', category: 'planes_ordenes' },
  { code: 'F59', name: 'Orden Telefónica', category: 'planes_ordenes' },
  { code: 'F60', name: 'Orden de Sanción', category: 'planes_ordenes' },

  // ── INVESTIGACIÓN ────────────────────────────────────────────────────────────
  { code: 'F61', name: 'Parte', category: 'investigacion' },

  // ── PLANES Y ÓRDENES ─────────────────────────────────────────────────────────
  { code: 'F62', name: 'Plan Ceremonial', category: 'planes_ordenes' },
  { code: 'F63', name: 'Plan de Trabajo', category: 'planes_ordenes' },
  { code: 'F64', name: 'Plan de Operaciones', category: 'planes_ordenes' },

  // ── ADMINISTRATIVOS ──────────────────────────────────────────────────────────
  { code: 'F65', name: 'Pase', category: 'administrativos' },
  { code: 'F66', name: 'Planilla de Rendición de Cuenta', category: 'administrativos' },
  { code: 'F67', name: 'Resolución', category: 'administrativos' },
  { code: 'F68', name: 'Solicitud', category: 'administrativos' },
  { code: 'F69', name: 'Solicitud de Acceso a la Información', category: 'administrativos' },
];

export const TEMPLATES: TemplateSeed[] = RAW.map((t) => ({
  ...t,
  classification: t.classification ?? 'comun',
  aiAllowed: t.aiAllowed ?? true,
  minPlan: minPlanFor(t.code),
}));

// Los 14 formatos del MVP (Fase 1) con plantilla .docx ya construida.
export const MVP_CODES = [
  'F05',
  'F14',
  'F19',
  'F24',
  'F30',
  'F41',
  'F46',
  'F48',
  'F49',
  'F54',
  'F55',
  'F56',
  'F61',
  'F68',
] as const;
