// template_versions v1 de los 14 formatos MVP.
// Cada `fieldsSchema` es el contrato formulario ⇄ plantilla .docx ⇄ validador
// (plan/05-motor-plantillas.md §3.2). Las CLAVES de campo coinciden con los
// placeholders reales de las plantillas de /plantillas (ver plantillas/README.md).
//
// NOTA: F30 es el esquema canónico ya validado contra el ejemplo real. El resto
// se irá refinando contra sus fixtures en el pipeline editorial (Fase 1, sem. 5–6).

export interface FieldDef {
  key: string;
  type: string;
  label?: string;
  source?: string; // autollenado: profile.* | unit.* | case.*
  required?: boolean;
  pii?: boolean; // se cifra y participa del mapa de tokens
  ai_assist?: boolean; // botón de redacción IA en el campo
  auto?: boolean; // correlativo
  format?: string; // 'DDMMMAA' | 'largo' | 'HH:mm'
  roles?: string[]; // para type 'party'
  expands?: string[];
  hint?: string;
  min?: number;
  max?: number;
  fields?: FieldDef[]; // repeaters
  options?: string[];
}

export interface SectionDef {
  id: string;
  title: string;
  fields: FieldDef[];
}

export interface FieldsSchema {
  code: string;
  version: number;
  sections: SectionDef[];
  conformity_rules: string[];
}

export interface MvpVersionSeed {
  code: string;
  docxFile: string; // archivo en backend/templates/ (publicado a R2)
  changelog: string;
  fieldsSchema: FieldsSchema;
}

// Campos de encabezado comunes (unidad + perfil + correlativo).
const unitHeader = (): FieldDef[] => [
  { key: 'unidad_gran_unidad', type: 'text', source: 'unit.granUnidad' },
  { key: 'unidad_nombre', type: 'text', source: 'unit.name', required: true },
  { key: 'unidad_sigla', type: 'text', source: 'unit.sigla', required: true },
  { key: 'numero', type: 'correlative', auto: true },
  { key: 'anio', type: 'correlative', auto: true },
];

const placeDate = (): FieldDef[] => [
  { key: 'lugar', type: 'text', source: 'unit.district', required: true },
  { key: 'fecha_larga', type: 'place_date', format: 'largo', required: true },
];

const siglas = (): FieldDef => ({ key: 'siglas_identificacion', type: 'text' });

// Bloque de 8 campos del intervenido (F05/F14/F24 lo comparten).
const personaBloque = (prefix: string, roles: string[]): FieldDef => ({
  key: prefix,
  type: 'party',
  roles,
  required: true,
  pii: true,
  expands: [
    'nombre',
    'edad',
    'natural',
    'estado_civil',
    'ocupacion',
    'instruccion',
    'documento',
    'domicilio',
  ],
});

export const MVP_VERSIONS: MvpVersionSeed[] = [
  // ── F30 Citación Policial (esquema canónico, validado) ──────────────────────
  {
    code: 'F30',
    docxFile: 'F30-citacion-policial-v2.docx',
    changelog: 'v1 inicial — validada contra CITACION (1).docx (ejemplo real Pacasmayo)',
    fieldsSchema: {
      code: 'F30',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            { key: 'encargado_grado', type: 'text', source: 'profile.grade', required: true },
            { key: 'encargado_nombre', type: 'text', source: 'profile.fullName', required: true },
            { key: 'encargado_celular', type: 'phone', source: 'profile.phone', required: true },
            ...unitHeader(),
          ],
        },
        {
          id: 'citado',
          title: 'Persona citada',
          fields: [
            {
              key: 'citado',
              type: 'party',
              roles: ['denunciado', 'testigo', 'agraviado'],
              required: true,
              pii: true,
              expands: ['nombre', 'edad', 'dni', 'domicilio', 'distrito'],
            },
          ],
        },
        {
          id: 'cuerpo',
          title: 'Diligencia',
          fields: [
            {
              key: 'finalidad',
              type: 'richtext',
              ai_assist: true,
              required: true,
              hint: 'informarle acerca de los actos preparatorios relacionados al delito de...',
            },
            { key: 'delito', type: 'crime_type', source: 'case.crimeType' },
            { key: 'tiene_fiscal', type: 'checkbox' },
            { key: 'fiscal_nombre', type: 'text', source: 'case.fiscal', pii: true },
            { key: 'fiscalia', type: 'text', source: 'case.fiscalia' },
            {
              key: 'citas',
              type: 'repeater',
              min: 1,
              max: 3,
              fields: [
                { key: 'orden', type: 'text' },
                { key: 'fecha_corta', type: 'date', format: 'DDMMMAA' },
                { key: 'hora', type: 'time', format: 'HH:mm' },
              ],
            },
          ],
        },
        {
          id: 'termino',
          title: 'Término',
          fields: [...placeDate(), siglas()],
        },
      ],
      conformity_rules: [
        'fecha_corta_DDMMMAA:citas.fecha_corta',
        'denominacion_mayusculas',
        'dni_8_digitos',
      ],
    },
  },

  // ── F05 Acta de Detención ────────────────────────────────────────────────────
  {
    code: 'F05',
    docxFile: 'F05-acta-de-detencion.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F05',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            { key: 'ciudad', type: 'text', source: 'unit.district', required: true },
            { key: 'distrito', type: 'text', source: 'unit.district' },
            { key: 'hora_inicio', type: 'time', format: 'HH:mm', required: true },
            { key: 'fecha_larga', type: 'place_date', format: 'largo', required: true },
          ],
        },
        {
          id: 'detenido',
          title: 'Persona detenida',
          fields: [personaBloque('detenido', ['imputado', 'denunciado'])],
        },
        {
          id: 'cuerpo',
          title: 'Detención',
          fields: [
            { key: 'lugar_hechos', type: 'text', pii: true, required: true },
            { key: 'motivo_detencion', type: 'richtext', ai_assist: true, required: true },
            { key: 'hora_fin', type: 'time', format: 'HH:mm' },
            { key: 'fecha_fin', type: 'date', format: 'largo' },
          ],
        },
        { id: 'termino', title: 'Término', fields: [siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas', 'dni_8_digitos'],
    },
  },

  // ── F14 Acta de Lectura de Derechos del Imputado ──────────────────────────────
  {
    code: 'F14',
    docxFile: 'F14-acta-lectura-derechos-imputado.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F14',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            { key: 'ciudad', type: 'text', source: 'unit.district', required: true },
            { key: 'hora_inicio', type: 'time', format: 'HH:mm', required: true },
            { key: 'fecha_larga', type: 'place_date', format: 'largo', required: true },
            { key: 'lugar', type: 'text', source: 'unit.district' },
          ],
        },
        {
          id: 'imputado',
          title: 'Imputado',
          fields: [personaBloque('imputado', ['imputado', 'denunciado'])],
        },
        {
          id: 'comunicacion',
          title: 'Comunicación y defensa',
          fields: [
            { key: 'comunicar_a', type: 'text', pii: true },
            { key: 'comunicar_parentesco', type: 'text' },
            { key: 'comunicar_telefono', type: 'phone', pii: true },
            { key: 'comunicar_direccion', type: 'text', pii: true },
            { key: 'interprete_idioma', type: 'text' },
            { key: 'abogado_nombre', type: 'text', pii: true },
            { key: 'abogado_telefono', type: 'phone', pii: true },
            { key: 'abogado_direccion', type: 'text', pii: true },
            { key: 'abogado_oficio_marca', type: 'select', options: ['SI (X) NO ( )', 'SI ( ) NO (X)'] },
            { key: 'examen_medico_marca', type: 'select', options: ['SI (X) NO ( )', 'SI ( ) NO (X)'] },
            { key: 'hora_lectura', type: 'time', format: 'HH:mm' },
            { key: 'hora_fin', type: 'time', format: 'HH:mm' },
          ],
        },
        { id: 'termino', title: 'Término', fields: [siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas', 'dni_8_digitos'],
    },
  },

  // ── F19 Acta de Recepción de Denuncia Verbal ──────────────────────────────────
  {
    code: 'F19',
    docxFile: 'F19-acta-recepcion-denuncia-verbal.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F19',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            { key: 'ciudad', type: 'text', source: 'unit.district', required: true },
            { key: 'oficina', type: 'text', source: 'unit.name' },
            { key: 'hora_inicio', type: 'time', format: 'HH:mm', required: true },
            { key: 'fecha_larga', type: 'place_date', format: 'largo', required: true },
          ],
        },
        {
          id: 'denunciante',
          title: 'Denunciante',
          fields: [
            {
              key: 'denunciante',
              type: 'party',
              roles: ['denunciante', 'agraviado'],
              required: true,
              pii: true,
              expands: [
                'nombre',
                'edad',
                'natural',
                'estado_civil',
                'dni',
                'ocupacion',
                'domicilio',
                'localidad',
                'distrito',
                'provincia',
                'departamento',
              ],
            },
          ],
        },
        {
          id: 'cuerpo',
          title: 'Denuncia',
          fields: [
            { key: 'hecho_fecha', type: 'date', format: 'largo' },
            { key: 'hecho_hora', type: 'time', format: 'HH:mm' },
            { key: 'relato_hechos', type: 'richtext', ai_assist: true, required: true },
            { key: 'autor_descripcion', type: 'textarea', pii: true },
            { key: 'autor_domicilio', type: 'text', pii: true },
            { key: 'testigos_detalle', type: 'textarea', pii: true },
            { key: 'hora_fin', type: 'time', format: 'HH:mm' },
          ],
        },
        { id: 'termino', title: 'Término', fields: [siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas', 'dni_8_digitos'],
    },
  },

  // ── F24 Acta de Registro Personal e Incautación ───────────────────────────────
  {
    code: 'F24',
    docxFile: 'F24-acta-registro-personal-incautacion.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F24',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            { key: 'ciudad', type: 'text', source: 'unit.district', required: true },
            { key: 'hora_inicio', type: 'time', format: 'HH:mm', required: true },
            { key: 'fecha_larga', type: 'place_date', format: 'largo', required: true },
            { key: 'lugar_registro', type: 'text', pii: true, required: true },
          ],
        },
        {
          id: 'imputado',
          title: 'Persona registrada',
          fields: [personaBloque('imputado', ['imputado', 'denunciado', 'interviniente'])],
        },
        {
          id: 'cuerpo',
          title: 'Resultado del registro',
          fields: [
            { key: 'resultado_registro', type: 'richtext', ai_assist: true, required: true },
            { key: 'observaciones', type: 'textarea' },
            { key: 'hora_fin', type: 'time', format: 'HH:mm' },
          ],
        },
        { id: 'termino', title: 'Término', fields: [siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas', 'dni_8_digitos'],
    },
  },

  // ── F41 Informe ────────────────────────────────────────────────────────────────
  {
    code: 'F41',
    docxFile: 'F41-informe.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F41',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            ...unitHeader(),
            { key: 'instructor_grado', type: 'text', source: 'profile.grade' },
            { key: 'instructor_nombre', type: 'text', source: 'profile.fullName' },
            { key: 'instructor_cip', type: 'text', source: 'profile.cip' },
            { key: 'instructor_cargo', type: 'text', source: 'profile.cargo' },
          ],
        },
        {
          id: 'cuerpo',
          title: 'Contenido',
          fields: [
            { key: 'asunto', type: 'text', required: true },
            { key: 'referencia', type: 'text' },
            {
              key: 'parrafos',
              type: 'repeater',
              min: 1,
              fields: [
                { key: 'num', type: 'text' },
                { key: 'texto', type: 'richtext', ai_assist: true, required: true },
              ],
            },
          ],
        },
        { id: 'termino', title: 'Término', fields: [...placeDate(), siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas'],
    },
  },

  // ── F46 Informe Policial ────────────────────────────────────────────────────────
  {
    code: 'F46',
    docxFile: 'F46-informe-policial.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F46',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            ...unitHeader(),
            { key: 'instructor_grado', type: 'text', source: 'profile.grade' },
            { key: 'instructor_nombre', type: 'text', source: 'profile.fullName' },
            { key: 'instructor_cip', type: 'text', source: 'profile.cip' },
            { key: 'instructor_cargo', type: 'text', source: 'profile.cargo' },
          ],
        },
        {
          id: 'cuerpo',
          title: 'Contenido',
          fields: [
            { key: 'asunto', type: 'text', required: true },
            { key: 'referencia', type: 'text' },
            { key: 'antecedente', type: 'richtext', ai_assist: true },
            {
              key: 'diligencias',
              type: 'repeater',
              min: 1,
              fields: [
                { key: 'letra', type: 'text' },
                { key: 'texto', type: 'richtext', ai_assist: true, required: true },
              ],
            },
            { key: 'analisis', type: 'richtext', ai_assist: true },
            { key: 'anexos', type: 'textarea' },
          ],
        },
        { id: 'termino', title: 'Término', fields: [...placeDate(), siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas'],
    },
  },

  // ── F48 Manifestación (NCPP) ──────────────────────────────────────────────────
  {
    code: 'F48',
    docxFile: 'F48-manifestacion-ncpp.docx',
    changelog: 'v1 inicial MVP — bucle de preguntas validado',
    fieldsSchema: {
      code: 'F48',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            {
              key: 'declarante_rol',
              type: 'select',
              options: ['DEL TESTIGO', 'DEL IMPUTADO', 'DE LA AGRAVIADA', 'DEL AGRAVIADO'],
              required: true,
            },
            { key: 'local', type: 'text', source: 'unit.name' },
            { key: 'distrito', type: 'text', source: 'unit.district' },
            { key: 'provincia', type: 'text', source: 'unit.province' },
            { key: 'departamento', type: 'text', source: 'unit.department' },
            { key: 'hora_inicio', type: 'time', format: 'HH:mm', required: true },
            { key: 'fecha_larga', type: 'place_date', format: 'largo', required: true },
            { key: 'ambientes', type: 'text' },
          ],
        },
        {
          id: 'declarante',
          title: 'Declarante',
          fields: [
            {
              key: 'declarante',
              type: 'party',
              roles: ['testigo', 'imputado', 'agraviado', 'denunciante'],
              required: true,
              pii: true,
              expands: [
                'nombre',
                'edad',
                'nacimiento',
                'estado_civil',
                'ocupacion',
                'dni',
                'domicilio',
              ],
            },
          ],
        },
        {
          id: 'fiscal',
          title: 'Representante del Ministerio Público',
          fields: [
            { key: 'fiscal_nombre', type: 'text', source: 'case.fiscal', pii: true },
            { key: 'fiscal_tipo', type: 'text' },
            { key: 'fiscalia', type: 'text', source: 'case.fiscalia' },
            { key: 'fiscalia_sede', type: 'text' },
          ],
        },
        {
          id: 'preguntas',
          title: 'Interrogatorio',
          fields: [
            {
              key: 'preguntas',
              type: 'repeater',
              min: 1,
              fields: [
                { key: 'num', type: 'text' },
                { key: 'pregunta', type: 'richtext', ai_assist: true, required: true },
                { key: 'respuesta', type: 'richtext', ai_assist: true, pii: true, required: true },
              ],
            },
            { key: 'hora_fin', type: 'time', format: 'HH:mm' },
          ],
        },
        { id: 'termino', title: 'Término', fields: [siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas', 'dni_8_digitos'],
    },
  },

  // ── F49 Memorándum ────────────────────────────────────────────────────────────
  {
    code: 'F49',
    docxFile: 'F49-memorandum.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F49',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            ...unitHeader(),
            { key: 'instructor_grado', type: 'text', source: 'profile.grade' },
            { key: 'instructor_nombre', type: 'text', source: 'profile.fullName' },
            { key: 'instructor_cip', type: 'text', source: 'profile.cip' },
            { key: 'instructor_cargo', type: 'text', source: 'profile.cargo' },
          ],
        },
        {
          id: 'destinatario',
          title: 'Destinatario',
          fields: [
            { key: 'destinatario_grado', type: 'text', required: true },
            { key: 'destinatario_nombre', type: 'text', pii: true, required: true },
            { key: 'destinatario_cargo', type: 'text' },
          ],
        },
        {
          id: 'cuerpo',
          title: 'Contenido',
          fields: [
            { key: 'referencia', type: 'text' },
            { key: 'cuerpo', type: 'richtext', ai_assist: true, required: true },
          ],
        },
        { id: 'termino', title: 'Término', fields: [...placeDate(), siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas'],
    },
  },

  // ── F54 Notificación Policial ─────────────────────────────────────────────────
  {
    code: 'F54',
    docxFile: 'F54-notificacion-policial.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F54',
      version: 1,
      sections: [
        { id: 'encabezado', title: 'Encabezamiento', fields: [...unitHeader()] },
        {
          id: 'cuerpo',
          title: 'Notificación',
          fields: [
            { key: 'destinatario_grado_nombre', type: 'text', pii: true, required: true },
            { key: 'dependencia_lugar', type: 'text', required: true },
            { key: 'motivo', type: 'richtext', ai_assist: true, required: true },
            { key: 'ordenante_grado_cargo', type: 'text', source: 'profile.grade' },
            { key: 'hora', type: 'time', format: 'HH:mm' },
          ],
        },
        { id: 'termino', title: 'Término', fields: [...placeDate(), siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas'],
    },
  },

  // ── F55 Notificación de Detención ─────────────────────────────────────────────
  {
    code: 'F55',
    docxFile: 'F55-notificacion-detencion.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F55',
      version: 1,
      sections: [
        { id: 'encabezado', title: 'Encabezamiento', fields: [...unitHeader()] },
        {
          id: 'detenido',
          title: 'Detenido',
          fields: [
            {
              key: 'detenido',
              type: 'party',
              roles: ['imputado', 'denunciado'],
              required: true,
              pii: true,
              expands: ['nombre', 'edad', 'domicilio'],
            },
          ],
        },
        {
          id: 'cuerpo',
          title: 'Hechos',
          fields: [
            { key: 'delito', type: 'crime_type', source: 'case.crimeType', required: true },
            { key: 'agraviado_nombre', type: 'text', pii: true },
            { key: 'agraviado_edad', type: 'number' },
            { key: 'hecho_fecha', type: 'date', format: 'largo' },
            { key: 'hecho_hora', type: 'time', format: 'HH:mm' },
            { key: 'lugar_hechos', type: 'text', pii: true },
          ],
        },
        { id: 'termino', title: 'Término', fields: [...placeDate(), siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas', 'dni_8_digitos'],
    },
  },

  // ── F56 Oficio ──────────────────────────────────────────────────────────────────
  {
    code: 'F56',
    docxFile: 'F56-oficio.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F56',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            ...unitHeader(),
            { key: 'anio_oficial', type: 'text', required: true, hint: 'Denominación oficial del año' },
          ],
        },
        {
          id: 'destinatario',
          title: 'Destinatario',
          fields: [
            { key: 'destinatario_grado', type: 'text', required: true },
            { key: 'destinatario_nombre', type: 'text', pii: true, required: true },
            { key: 'destinatario_cargo', type: 'text', required: true },
          ],
        },
        {
          id: 'cuerpo',
          title: 'Contenido',
          fields: [
            { key: 'asunto', type: 'text', required: true },
            { key: 'referencia', type: 'text' },
            {
              key: 'saludo_protocolar',
              type: 'select',
              options: [
                'Tengo el honor de dirigirme a Ud.',
                'Es grato dirigirme a Ud.',
                'Me dirijo a Ud.',
              ],
              required: true,
            },
            { key: 'cuerpo', type: 'richtext', ai_assist: true, required: true },
            { key: 'tiene_distribucion', type: 'checkbox' },
            {
              key: 'distribucion',
              type: 'repeater',
              fields: [{ key: 'destino', type: 'text' }],
            },
          ],
        },
        { id: 'termino', title: 'Término', fields: [...placeDate(), siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas'],
    },
  },

  // ── F61 Parte ────────────────────────────────────────────────────────────────
  {
    code: 'F61',
    docxFile: 'F61-parte.docx',
    changelog: 'v1 inicial MVP',
    fieldsSchema: {
      code: 'F61',
      version: 1,
      sections: [
        { id: 'encabezado', title: 'Encabezamiento', fields: [...unitHeader()] },
        {
          id: 'cuerpo',
          title: 'Contenido (secciones I–IV)',
          fields: [
            { key: 'asunto', type: 'text', required: true },
            { key: 'referencia', type: 'text' },
            { key: 'antecedentes', type: 'richtext', ai_assist: true, required: true },
            { key: 'ampliacion', type: 'richtext', ai_assist: true },
            { key: 'acciones_adoptadas', type: 'richtext', ai_assist: true },
            { key: 'recomendacion', type: 'richtext', ai_assist: true },
          ],
        },
        { id: 'termino', title: 'Término', fields: [...placeDate(), siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas'],
    },
  },

  // ── F68 Solicitud ──────────────────────────────────────────────────────────────
  {
    code: 'F68',
    docxFile: 'F68-solicitud.docx',
    changelog: 'v1 inicial MVP — formato sin membrete (según manual)',
    fieldsSchema: {
      code: 'F68',
      version: 1,
      sections: [
        {
          id: 'encabezado',
          title: 'Encabezamiento',
          fields: [
            { key: 'sumilla', type: 'text', required: true },
            { key: 'destinatario_cargo', type: 'text', required: true },
            { key: 'destinatario_grado', type: 'text' },
          ],
        },
        {
          id: 'solicitante',
          title: 'Solicitante',
          fields: [
            { key: 'solicitante_nombre', type: 'text', source: 'profile.fullName', required: true },
            { key: 'solicitante_grado', type: 'text', source: 'profile.grade' },
            { key: 'solicitante_cargo', type: 'text', source: 'profile.cargo' },
            { key: 'solicitante_dependencia', type: 'text', source: 'unit.name' },
            { key: 'solicitante_cip', type: 'text', source: 'profile.cip', pii: true },
            { key: 'solicitante_dni', type: 'text', source: 'profile.dni', pii: true },
          ],
        },
        {
          id: 'cuerpo',
          title: 'Contenido',
          fields: [
            { key: 'fundamentos', type: 'richtext', ai_assist: true, required: true },
            { key: 'pedido', type: 'richtext', ai_assist: true, required: true },
            { key: 'tiene_anexos', type: 'checkbox' },
            {
              key: 'anexos',
              type: 'repeater',
              fields: [{ key: 'item', type: 'text' }],
            },
          ],
        },
        { id: 'termino', title: 'Término', fields: [...placeDate(), siglas()] },
      ],
      conformity_rules: ['denominacion_mayusculas', 'dni_8_digitos'],
    },
  },
];
