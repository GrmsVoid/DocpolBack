import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../../config/env.schema';

/**
 * Conversión docx → pdf vía Gotenberg (LibreOffice headless). ADR-003.
 * Producción: el contenedor debe tener Impact/Arial/Arial Narrow instaladas o el
 * PDF sustituye fuentes y rompe la fidelidad del manual.
 */
@Injectable()
export class GotenbergService {
  private readonly baseUrl: string;

  constructor(config: ConfigService<Env, true>) {
    this.baseUrl = config.get('GOTENBERG_URL', { infer: true });
  }

  async convertToPdf(docx: Buffer, filename = 'document.docx'): Promise<Buffer> {
    const form = new FormData();
    form.append('files', new Blob([new Uint8Array(docx)]), filename);

    const res = await fetch(`${this.baseUrl}/forms/libreoffice/convert`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      throw new InternalServerErrorException(`Gotenberg falló (${res.status}): ${detail}`);
    }
    return Buffer.from(await res.arrayBuffer());
  }
}
