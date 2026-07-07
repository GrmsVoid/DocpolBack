import { Injectable } from '@nestjs/common';
import { PDFDocument, degrees, rgb, StandardFonts } from 'pdf-lib';

/**
 * Marca de agua del free tier sobre el PDF (plan/05 §5). Texto diagonal gris
 * semitransparente en cada página + línea al pie. El free exporta solo PDF, así
 * que la marca vive aquí y no en el docx.
 */
@Injectable()
export class WatermarkService {
  private static readonly TEXT = 'GENERADO CON DOCPOL.PE — VERSIÓN GRATUITA';

  async apply(pdf: Buffer): Promise<Buffer> {
    const doc = await PDFDocument.load(pdf);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const gray = rgb(0.55, 0.55, 0.55);

    for (const page of doc.getPages()) {
      const { width, height } = page.getSize();
      // Diagonal centrada.
      page.drawText(WatermarkService.TEXT, {
        x: width * 0.1,
        y: height * 0.35,
        size: 20,
        font,
        color: gray,
        rotate: degrees(35),
        opacity: 0.25,
      });
      // Línea al pie.
      page.drawText(WatermarkService.TEXT, {
        x: 40,
        y: 24,
        size: 8,
        font,
        color: gray,
        opacity: 0.5,
      });
    }

    const out = await doc.save();
    return Buffer.from(out);
  }
}
