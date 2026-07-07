import { Injectable } from '@nestjs/common';
import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';

/**
 * Render de plantillas .docx con docxtemplater (sintaxis {campo}, {#bucle}, {#cond}).
 *
 * NOTA (deuda técnica): los tags de imagen {%escudo} {%sello_redondo} {%firma} se
 * eliminan antes del render (imágenes en blanco) porque el image-module libre no es
 * compatible con docxtemplater v3. Los assets del usuario ya se almacenan; su
 * inserción real requiere un módulo compatible v3 o inyección de XML de drawing.
 */
@Injectable()
export class DocxRendererService {
  private static readonly IMAGE_TAG = /\{%[a-z_]+\}/g;
  private static readonly XML_PARTS = /word\/(document|header\d*|footer\d*)\.xml$/;

  render(templateBuffer: Buffer, data: Record<string, unknown>): Buffer {
    const zip = new PizZip(templateBuffer);

    // Quita los placeholders de imagen para que docxtemplater no exija el módulo.
    Object.keys(zip.files).forEach((name) => {
      if (DocxRendererService.XML_PARTS.test(name)) {
        const txt = zip.file(name)!.asText().replace(DocxRendererService.IMAGE_TAG, '');
        zip.file(name, txt);
      }
    });

    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
      // Claves ausentes → cadena vacía (evita romper si el contexto no trae un campo).
      nullGetter: () => '',
    });
    doc.render(data);
    return doc.getZip().generate({ type: 'nodebuffer', compression: 'DEFLATE' });
  }
}
