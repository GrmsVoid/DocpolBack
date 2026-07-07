import { Injectable } from '@nestjs/common';
import { ExportFormat } from '@prisma/client';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../../storage/storage.service';
import { DocxRendererService } from './docx-renderer.service';
import { GotenbergService } from './gotenberg.service';
import { WatermarkService } from './watermark.service';

export interface GenerateOptions {
  documentId: string;
  format: ExportFormat;
  watermark: boolean;
  /** Ruta/clave del docx maestro (docxR2Key). En dev se lee de backend/templates/. */
  templateKey: string;
}

export interface ExportResult {
  format: ExportFormat;
  url: string;
  watermarked: boolean;
  sizeBytes: number;
}

const EXPORT_TTL_DAYS = 30;

/**
 * Orquesta la producción de un export: render docx (docxtemplater) → si pdf, Gotenberg
 * → marca de agua si free → sube a storage → registra document_exports. Ver plan/03 §3.4.
 * (Síncrono en el MVP; el plan lo mueve a un worker BullMQ para escalar.)
 */
@Injectable()
export class GenerationService {
  private readonly templatesDir = join(process.cwd(), 'templates');

  constructor(
    private readonly prisma: PrismaService,
    private readonly renderer: DocxRendererService,
    private readonly gotenberg: GotenbergService,
    private readonly watermark: WatermarkService,
    private readonly storage: StorageService,
  ) {}

  async generate(context: Record<string, unknown>, opts: GenerateOptions): Promise<ExportResult> {
    const tplBuffer = await readFile(join(this.templatesDir, basename(opts.templateKey)));
    const docx = this.renderer.render(tplBuffer, context);

    let buffer = docx;
    let watermarked = false;
    if (opts.format === 'pdf') {
      let pdf = await this.gotenberg.convertToPdf(docx, basename(opts.templateKey));
      if (opts.watermark) {
        pdf = await this.watermark.apply(pdf);
        watermarked = true;
      }
      buffer = pdf;
    }

    const key = this.storage.buildKey(`exports/${opts.documentId}`, opts.format);
    await this.storage.put(key, buffer);

    await this.prisma.documentExport.create({
      data: {
        documentId: opts.documentId,
        format: opts.format,
        watermarked,
        r2Key: key,
        sizeBytes: buffer.length,
        checksumSha256: createHash('sha256').update(buffer).digest('hex'),
        expiresAt: new Date(Date.now() + EXPORT_TTL_DAYS * 86_400_000),
      },
    });

    return { format: opts.format, url: this.storage.getUrl(key), watermarked, sizeBytes: buffer.length };
  }
}
