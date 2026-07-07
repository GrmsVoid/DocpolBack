// Corpus normativo del Chat del Manual (M11). Fragmentos SIN PII extraídos/derivados
// del Manual de Documentación Policial (R.D. N°776-2016-DIRGEN/EMG-PNP) y de las reglas
// de conformidad ya verificadas en `plantillas/README.md`.
//
// NOTA EDITORIAL: los números de página son aproximados (referencia por sección) y se
// afinarán contra el PDF oficial durante la beta. El contenido es la fuente de verdad;
// la cita de página orienta la búsqueda del efectivo en el documento impreso.

export interface ManualChunkSeed {
  chapter: string;
  section: string;
  page: number;
  content: string;
}

export const MANUAL_CHUNKS: ManualChunkSeed[] = [
  // ── Formato general y tipografía ────────────────────────────────────────────
  {
    chapter: 'Disposiciones Generales',
    section: 'Formato de página y márgenes',
    page: 18,
    content:
      'Todo documento policial se elabora en papel tamaño A4. Los márgenes son: superior 3.5 cm, inferior 2.0 cm, izquierdo 3.5 cm y derecho 2.0 cm. El pie de página se ubica a 1.7 cm del borde inferior. El texto del cuerpo se escribe justificado, con interlineado simple.',
  },
  {
    chapter: 'Disposiciones Generales',
    section: 'Tipografía',
    page: 19,
    content:
      'La denominación del documento se escribe en fuente Impact tamaño 16, en mayúsculas y subrayada. El cuerpo del documento usa Arial 12. Las siglas de identificación van en Arial 9. El pie de unidad (en documentos de atención) usa Arial Narrow 8. La denominación oficial del año se escribe en Calibri 10 cursiva.',
  },
  {
    chapter: 'Disposiciones Generales',
    section: 'Membrete y numeración de páginas',
    page: 20,
    content:
      'El membrete se coloca en el encabezado de todas las páginas e incluye el escudo, la denominación "POLICÍA NACIONAL DEL PERÚ" en Arial 10 y la unidad en Arial 8.5. La numeración de páginas aparece desde la segunda página, en el ángulo inferior derecho. No se numera la primera página.',
  },
  {
    chapter: 'Disposiciones Generales',
    section: 'Siglas de identificación',
    page: 22,
    content:
      'Las siglas de identificación se colocan al pie del documento, en Arial 9. Identifican a quien redacta y a quien digita, con el formato de iniciales del instructor sobre las del digitador (por ejemplo ABC/xyz). Permiten trazar la responsabilidad del documento.',
  },

  // ── Estructura y numeración ─────────────────────────────────────────────────
  {
    chapter: 'Estructura de los Documentos',
    section: 'Partes del documento',
    page: 24,
    content:
      'Los documentos policiales constan de tres partes: el encabezamiento (membrete, denominación, número correlativo y destinatario cuando corresponde), el texto o cuerpo (desarrollo del asunto) y el término (lugar, fecha, firma, posfirma y siglas de identificación).',
  },
  {
    chapter: 'Estructura de los Documentos',
    section: 'Numeración correlativa',
    page: 25,
    content:
      'Cada documento lleva un número correlativo por tipo de documento, unidad y año. El correlativo se asigna al momento de oficializar el documento y sigue el formato "DENOMINACIÓN N° 01-2025-SIGLA". El número reinicia cada año calendario.',
  },
  {
    chapter: 'Estructura de los Documentos',
    section: 'Formato de fechas',
    page: 26,
    content:
      'Las fechas se escriben en forma larga dentro de la prosa, por ejemplo "02 de enero del 2025". En listados, tablas y actas se admite la forma corta de seis caracteres tipo 08ENE25 (día, mes abreviado en tres letras y año en dos dígitos).',
  },
  {
    chapter: 'Estructura de los Documentos',
    section: 'Documentos de atención y pie de unidad',
    page: 27,
    content:
      'Los documentos de atención (como el Informe, el Informe Policial, el Oficio y el Parte) llevan al pie un bloque de unidad en Arial Narrow 8 con una línea superior que contiene la dirección, teléfono y correo de la dependencia. Las actas, la manifestación y la solicitud no llevan membrete ni pie de unidad.',
  },

  // ── Actas ───────────────────────────────────────────────────────────────────
  {
    chapter: 'Actas',
    section: 'F05 — Acta de Detención',
    page: 64,
    content:
      'El Acta de Detención (Formato F05) documenta la privación de la libertad de una persona. Registra la ciudad, distrito, hora de inicio, el lugar de los hechos, los datos del detenido (nombre, edad, natural de, estado civil, ocupación, grado de instrucción, documento y domicilio) y el motivo de la detención. Incluye los derechos del detenido (numerales 1 al 7) como texto fijo del manual, y consigna la hora y fecha de finalización.',
  },
  {
    chapter: 'Actas',
    section: 'F14 — Acta de Lectura de Derechos del Imputado',
    page: 71,
    content:
      'El Acta de Lectura de Derechos del Imputado (F14) deja constancia de que se comunicaron al imputado sus derechos conforme al artículo 71 del NCPP. Registra los datos del imputado, la persona a quien se comunica la detención (parentesco, teléfono y dirección), el intérprete si aplica, los datos del abogado, y si se solicitó abogado de oficio y examen médico. Incluye la hora de lectura y de término.',
  },
  {
    chapter: 'Actas',
    section: 'F19 — Acta de Recepción de Denuncia Verbal',
    page: 76,
    content:
      'El Acta de Recepción de Denuncia Verbal (F19) recoge la denuncia formulada de viva voz. Registra la oficina, hora y fecha, los datos completos del denunciante (incluida su localidad, distrito, provincia y departamento), la fecha y hora del hecho, el relato de los hechos, la descripción y domicilio del presunto autor, y el detalle de testigos.',
  },
  {
    chapter: 'Actas',
    section: 'F24 — Acta de Registro Personal e Incautación',
    page: 82,
    content:
      'El Acta de Registro Personal e Incautación (F24) documenta el registro del cuerpo y prendas de una persona y la incautación de bienes. Se realiza conforme al artículo 210 del NCPP (texto fijo). Registra el lugar del registro, los datos del intervenido, el resultado del registro y las observaciones, con hora de inicio y término.',
  },

  // ── Citación y notificaciones ───────────────────────────────────────────────
  {
    chapter: 'Documentos de Enlace',
    section: 'F30 — Citación Policial',
    page: 96,
    content:
      'La Citación Policial (F30) convoca a una persona a la dependencia. Consigna al efectivo encargado (grado, nombre y celular), los datos del citado (nombre, edad, DNI, domicilio y distrito), la finalidad de la citación y, si hay fiscal a cargo, su nombre y fiscalía. Admite hasta tres fechas de cita con su hora, en formato corto tipo 08ENE25, y cierra con el bloque "ENTERADO".',
  },
  {
    chapter: 'Documentos de Enlace',
    section: 'F54 — Notificación Policial',
    page: 101,
    content:
      'La Notificación Policial (F54) comunica formalmente una disposición o requerimiento a una persona. Registra al destinatario (grado y nombre), la dependencia y lugar, el motivo, el grado y cargo del ordenante y la hora. Lleva doble bloque de firma: el del ordenante y el del interesado notificado.',
  },
  {
    chapter: 'Documentos de Enlace',
    section: 'F55 — Notificación de Detención',
    page: 103,
    content:
      'La Notificación de Detención (F55) comunica a un familiar o allegado la detención de una persona. Registra los datos del detenido (nombre, edad, domicilio), el delito imputado, los datos del agraviado, y la fecha, hora y lugar de los hechos. Los derechos van como texto fijo y cierra con el bloque "ENTERADO" con huella digital.',
  },

  // ── Informes, memorándum, oficio, parte, solicitud ──────────────────────────
  {
    chapter: 'Documentos de Atención',
    section: 'F41 — Informe',
    page: 120,
    content:
      'El Informe (F41) da cuenta de un asunto de manera ordenada en párrafos numerados. Consigna el asunto y la referencia, desarrolla el contenido en párrafos correlativos y cierra con la fórmula "Lo que se cumple en informar…". Es un documento de atención: lleva membrete y pie de unidad.',
  },
  {
    chapter: 'Documentos de Atención',
    section: 'F46 — Informe Policial',
    page: 124,
    content:
      'El Informe Policial (F46) es el documento con el que se da cuenta del resultado de una investigación. Se estructura en asunto, referencia, antecedente, diligencias practicadas (en literales a, b, c…), análisis de los hechos, anexos y la conclusión. Cierra con "ES CONFORME" y la firma de EL INSTRUCTOR.',
  },
  {
    chapter: 'Documentos de Atención',
    section: 'F48 — Manifestación (NCPP)',
    page: 130,
    content:
      'La Manifestación (F48) recoge la declaración de un testigo, imputado o agraviado ante la policía con participación del Ministerio Público. Indica el rol del declarante, sus datos, el local y ambientes, la hora y fecha, y los datos del fiscal. El interrogatorio se registra como preguntas y respuestas numeradas. Se rige por los artículos 163 y 165 del NCPP.',
  },
  {
    chapter: 'Documentos de Atención',
    section: 'F49 — Memorándum',
    page: 134,
    content:
      'El Memorándum (F49) es un documento breve de uso interno entre miembros de la institución. Consigna el destinatario (grado, nombre y cargo), la referencia y el cuerpo del mensaje. Se firma por el instructor. Se emplea para disposiciones internas y comunicaciones de trámite.',
  },
  {
    chapter: 'Documentos de Atención',
    section: 'F56 — Oficio',
    page: 138,
    content:
      'El Oficio (F56) es el documento oficial para comunicarse con autoridades y entidades externas. Lleva la denominación oficial del año (Calibri 10 cursiva), el destinatario (grado, nombre y cargo), asunto, referencia, un saludo protocolar ("Tengo el honor de dirigirme a Ud.", "Es grato dirigirme a Ud." o "Me dirijo a Ud.") y el cuerpo. Cierra con la despedida y "Dios guarde a Ud.". Puede incluir bloque de distribución.',
  },
  {
    chapter: 'Documentos de Atención',
    section: 'F61 — Parte',
    page: 142,
    content:
      'El Parte (F61) informa a un superior sobre un hecho o novedad del servicio. Se organiza en secciones I a IV: asunto y referencia, antecedentes, ampliación, acciones adoptadas y recomendación. Es un documento de atención con membrete y pie de unidad.',
  },
  {
    chapter: 'Documentos de Atención',
    section: 'F68 — Solicitud',
    page: 150,
    content:
      'La Solicitud (F68) es el documento con que un efectivo pide algo a una autoridad. Lleva la sumilla en la parte superior derecha, el destinatario (cargo y grado), los datos del solicitante (nombre, grado, cargo, dependencia, CIP y DNI), los fundamentos y el pedido. Puede incluir anexos. No lleva membrete, según el formato del manual.',
  },
];
