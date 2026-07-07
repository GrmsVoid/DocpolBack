# Plantillas DOCPOL — 14 formatos MVP (Manual PNP R.D. N°776-2016)

Plantillas .docx con sintaxis **docxtemplater**: `{campo}`, `{#bucle}…{/bucle}`, `{#condicion}…{/condicion}`, `{%imagen}`. Generadas con `_generador.mjs` (docx-js). `_EJEMPLO-F30-RENDERIZADA.docx` es la Citación rellenada con los datos del caso real de Pacasmayo para comparar contra `CITACION (1).docx`.

## Conformidad con el manual (verificada)

A4 · márgenes sup 3.5 / inf 2.0 / izq 3.5 / der 2.0 cm · pie a 1.7 cm · denominación **Impact 16 subrayada** · cuerpo **Arial 12 justificado, interlineado simple** · membrete en encabezado de **todas** las páginas (escudo + PNP Arial 10 + unidad Arial 8.5) · numeración de página desde la 2ª, inferior derecha · pie de unidad **Arial Narrow 8** con línea superior (solo documentos de atención: F41, F46, F56, F61) · siglas de identificación Arial 9.

**Tipografía verificada**: las fuentes van declaradas run por run en el XML (`w:rFonts`) — denominación Impact 16 subrayada, cuerpo Arial 12, año oficial Calibri 10 cursiva, distribución Arial 8/7, siglas Arial 9, pie Arial Narrow 8 — y el estilo **Normal** está definido como Arial 12 interlineado simple, de modo que el texto que se escriba a mano en Word también hereda la fuente correcta. Render de QA validado con las fuentes reales instaladas.

⚠️ En producción, el contenedor Gotenberg/LibreOffice debe tener instaladas **Impact**, **Arial** y **Arial Narrow**; sin ellas el PDF sustituye fuentes y rompe la fidelidad (en Word/Windows siempre se ven bien porque el sistema las trae).

## Configuración de render (backend)

```js
new Docxtemplater(zip, { modules: [imageModule], paragraphLoop: true, linebreaks: true })
```

Tags de imagen (módulo image; tamaños según manual):

| Tag | Contenido (asset del usuario) | Tamaño |
|-----|-------------------------------|--------|
| `{%escudo}` | Escudo Nacional / sello del Estado | 1.4 × 1.3 cm |
| `{%sello_redondo}` | Sello redondo de la dependencia | ⌀ 3.0 cm |
| `{%firma}` | Firma escaneada (opcional; imagen vacía 1×1 px si no se usa) | ~3.5 × 1.8 cm |

## Campos comunes (todas o casi todas)

`{unidad_gran_unidad}` `{unidad_nombre}` `{unidad_sigla}` `{unidad_direccion}` `{unidad_referencia}` `{unidad_telefono}` `{unidad_email}` — de la unidad del usuario.
`{instructor_grado}` `{instructor_nombre}` `{instructor_cip}` `{instructor_cargo}` — del perfil.
`{numero}` `{anio}` — correlativo. `{lugar}` `{fecha_larga}` — lugar y fecha ("Pacasmayo", "02 de enero del 2025"). `{siglas_identificacion}` — ej. `ABC/xyz`.

## Campos por plantilla

**F05 Acta de Detención** — `{ciudad}` `{distrito}` `{hora_inicio}` `{lugar_hechos}` `{detenido_nombre|edad|natural|estado_civil|ocupacion|instruccion|documento|domicilio}` `{motivo_detencion}` `{hora_fin}` `{fecha_fin}`. Derechos 1–7 = texto fijo del manual.

**F14 Acta de Lectura de Derechos del Imputado** — `{ciudad}` `{hora_inicio}` `{fecha_larga}` `{lugar}` `{imputado_*}` (8 campos como F05) `{comunicar_a|parentesco|telefono|direccion}` `{interprete_idioma}` `{abogado_nombre|telefono|direccion}` `{abogado_oficio_marca}` `{examen_medico_marca}` (enviar "SI (X) NO ( )") `{hora_lectura}` `{hora_fin}`. Art. 71 = texto fijo.

**F19 Acta de Recepción de Denuncia Verbal** — `{ciudad}` `{oficina}` `{hora_inicio}` `{fecha_larga}` `{denunciante_nombre|edad|natural|estado_civil|dni|ocupacion|domicilio|localidad|distrito|provincia|departamento}` `{hecho_fecha}` `{hecho_hora}` `{relato_hechos}` `{autor_descripcion}` `{autor_domicilio}` `{testigos_detalle}` `{hora_fin}`.

**F24 Acta de Registro Personal e Incautación** — `{ciudad}` `{hora_inicio}` `{fecha_larga}` `{lugar_registro}` `{imputado_*}` `{resultado_registro}` `{observaciones}` `{hora_fin}`. Art. 210 = texto fijo.

**F30 Citación Policial** — `{encargado_grado|nombre|celular}` `{citado_nombre|edad|dni|domicilio|distrito}` `{finalidad}` condicional `{#tiene_fiscal}…{/tiene_fiscal}` con `{fiscal_nombre}` `{fiscalia}`; bucle `{#citas}` → `{orden}` `{fecha_corta}` (08ENE25) `{hora}` `{/citas}` (fila de tabla se repite). Bloque ENTERADO fijo.

**F41 Informe** — `{asunto}` `{referencia}`; bucle `{#parrafos}` → `{num}` `{texto}` `{/parrafos}`. Cierre fijo "Lo que se cumple en informar…". ES CONFORME.

**F46 Informe Policial** — `{asunto}` `{referencia}` `{antecedente}`; bucle `{#diligencias}` → `{letra}` `{texto}` `{/diligencias}`; `{analisis}` `{anexos}`. ES CONFORME / EL INSTRUCTOR.

**F48 Manifestación NCPP** — `{declarante_rol}` ("DEL TESTIGO", "DEL IMPUTADO", "DE LA AGRAVIADA") `{declarante_nombre|edad|nacimiento|estado_civil|ocupacion|dni|domicilio}` `{local}` `{distrito}` `{provincia}` `{departamento}` `{hora_inicio}` `{fecha_larga}` `{ambientes}` `{fiscal_nombre}` `{fiscal_tipo}` `{fiscalia}` `{fiscalia_sede}`; bucle `{#preguntas}` → `{num}` `{pregunta}` `{respuesta}` `{/preguntas}`; `{hora_fin}`. Arts. 163/165 = texto fijo.

**F49 Memorándum** — `{destinatario_grado|nombre|cargo}` `{referencia}` `{cuerpo}`.

**F54 Notificación Policial** — `{destinatario_grado_nombre}` `{dependencia_lugar}` `{motivo}` `{ordenante_grado_cargo}` `{hora}`. Doble bloque firma (ordenante / interesado).

**F55 Notificación de Detención** — `{detenido_nombre|edad|domicilio}` `{delito}` `{agraviado_nombre|edad}` `{hecho_fecha}` `{hecho_hora}` `{lugar_hechos}`. Derechos = texto fijo. Bloque ENTERADO con huella.

**F56 Oficio** — `{anio_oficial}` (denominación oficial del año, Calibri 10 cursiva) `{destinatario_grado|nombre|cargo}` `{asunto}` `{referencia}` `{saludo_protocolar}` ("Tengo el honor de dirigirme a Ud." / "Es grato dirigirme a Ud." / "Me dirijo a Ud.") `{cuerpo}`; condicional `{#tiene_distribucion}` + bucle `{#distribucion}` → `{destino}` `{/distribucion}` `{/tiene_distribucion}`. Despedida y "Dios guarde a Ud." fijos. Pie de unidad.

**F61 Parte** — `{asunto}` `{referencia}` `{antecedentes}` `{ampliacion}` `{acciones_adoptadas}` `{recomendacion}` (secciones I–IV).

**F68 Solicitud** — `{sumilla}` (sup. derecha) `{destinatario_cargo}` `{destinatario_grado}` `{solicitante_nombre|grado|cargo|dependencia|cip|dni}` `{fundamentos}` `{pedido}`; condicional `{#tiene_anexos}` + bucle `{#anexos}` → `{item}`. Sin membrete (formato del manual).

## Notas de QA

Validado con render real: F30 contra el ejemplo `CITACION (1).docx` (bucle de citas, fiscal condicional, sello/post-firma) y F48 con bucle de preguntas. Los formatos sin membrete en el manual (actas F05/F14/F19/F24, F48, F68) no lo llevan; el resto lo lleva en el header de todas las páginas. La denominación larga puede ocupar 2 líneas con fuentes sustitutas; con Impact real queda en 1–2 líneas según sigla — es aceptable (el ejemplo real usa siglas con espacios).
