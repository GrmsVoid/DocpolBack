import { Injectable, NotFoundException } from '@nestjs/common';
import { TemplateCategory } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Catálogo de formatos. `onlyReady=true` limita a los que tienen versión (MVP). */
  async list(params: { category?: TemplateCategory; search?: string; onlyReady?: boolean }) {
    const templates = await this.prisma.template.findMany({
      where: {
        active: true,
        category: params.category,
        ...(params.search
          ? {
              OR: [
                { name: { contains: params.search, mode: 'insensitive' } },
                { code: { contains: params.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { _count: { select: { versions: true } } },
      orderBy: { code: 'asc' },
    });

    return templates
      .filter((t) => (params.onlyReady ? t._count.versions > 0 : true))
      .map((t) => ({
        code: t.code,
        name: t.name,
        category: t.category,
        classification: t.classification,
        aiAllowed: t.aiAllowed,
        minPlan: t.minPlan,
        ready: t._count.versions > 0,
      }));
  }

  async getByCode(code: string) {
    const template = await this.prisma.template.findUnique({ where: { code } });
    if (!template) throw new NotFoundException(`Formato ${code} no encontrado`);
    const version = await this.prisma.templateVersion.findFirst({
      where: { templateId: template.id },
      orderBy: { version: 'desc' },
    });
    return {
      code: template.code,
      name: template.name,
      category: template.category,
      classification: template.classification,
      aiAllowed: template.aiAllowed,
      minPlan: template.minPlan,
      version: version?.version ?? null,
      fieldsSchema: version?.fieldsSchema ?? null,
    };
  }
}
