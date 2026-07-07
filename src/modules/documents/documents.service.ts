import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DocumentStatus, ExportFormat, Prisma } from '@prisma/client';
import { CryptoService } from '../../common/crypto/crypto.service';
import { PrismaService } from '../../prisma/prisma.service';
import { BillingService } from '../billing/billing.service';
import { ExportResult, GenerationService } from '../generation/generation.service';
import { ConformityResult, ConformityValidator, FieldsSchema } from './domain/conformity-validator';
import { CorrelativeService } from './domain/correlative.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';
import { QueryDocumentsDto } from './dto/query-documents.dto';

const DOC_COST = 2; // créditos por documento (draft→final)
const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export interface DocumentDetail {
  id: string;
  caseId: string | null;
  templateCode: string;
  templateName: string;
  title: string;
  correlative: string | null;
  number: number | null;
  year: number | null;
  status: DocumentStatus;
  data: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly correlative: CorrelativeService,
    private readonly validator: ConformityValidator,
    private readonly billing: BillingService,
    private readonly generation: GenerationService,
  ) {}

  private async resolveTemplate(code: string) {
    const template = await this.prisma.template.findUnique({ where: { code } });
    if (!template || !template.active) throw new NotFoundException(`Formato ${code} no encontrado`);
    const version = await this.prisma.templateVersion.findFirst({
      where: { templateId: template.id },
      orderBy: { version: 'desc' },
    });
    if (!version) throw new NotFoundException(`El formato ${code} no tiene versión publicada`);
    return { template, version, schema: version.fieldsSchema as unknown as FieldsSchema };
  }

  async create(userId: string, dto: CreateDocumentDto): Promise<DocumentDetail> {
    const { template, version } = await this.resolveTemplate(dto.templateCode);
    const doc = await this.prisma.document.create({
      data: {
        ownerId: userId,
        caseId: dto.caseId,
        templateVersionId: version.id,
        title: dto.title ?? template.name,
        dataEnc: this.crypto.encrypt(JSON.stringify(dto.data ?? {})),
        status: 'draft',
      },
    });
    return this.getDetail(userId, doc.id);
  }

  private async ensureOwned(userId: string, id: string) {
    const doc = await this.prisma.document.findFirst({
      where: { id, ownerId: userId, deletedAt: null },
      include: { templateVersion: { include: { template: true } } },
    });
    if (!doc) throw new NotFoundException('Documento no encontrado');
    return doc;
  }

  async getDetail(userId: string, id: string): Promise<DocumentDetail> {
    const doc = await this.ensureOwned(userId, id);
    return {
      id: doc.id,
      caseId: doc.caseId,
      templateCode: doc.templateVersion.template.code,
      templateName: doc.templateVersion.template.name,
      title: doc.title,
      correlative: doc.correlative,
      number: doc.number,
      year: doc.year,
      status: doc.status,
      data: JSON.parse(this.crypto.decrypt(doc.dataEnc)) as Record<string, unknown>,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  async list(userId: string, q: QueryDocumentsDto) {
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 20;
    const where: Prisma.DocumentWhereInput = {
      ownerId: userId,
      deletedAt: null,
      caseId: q.caseId,
      templateVersion: q.templateCode ? { template: { code: q.templateCode } } : undefined,
      createdAt:
        q.from || q.to
          ? { gte: q.from ? new Date(q.from) : undefined, lte: q.to ? new Date(q.to) : undefined }
          : undefined,
      OR: q.query
        ? [
            { title: { contains: q.query, mode: 'insensitive' } },
            { correlative: { contains: q.query, mode: 'insensitive' } },
          ]
        : undefined,
    };

    const [rows, total] = await Promise.all([
      this.prisma.document.findMany({
        where,
        include: { templateVersion: { include: { template: { select: { code: true, name: true } } } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.document.count({ where }),
    ]);

    return {
      items: rows.map((d) => ({
        id: d.id,
        caseId: d.caseId,
        templateCode: d.templateVersion.template.code,
        templateName: d.templateVersion.template.name,
        title: d.title,
        correlative: d.correlative,
        status: d.status,
        createdAt: d.createdAt,
      })),
      total,
      page,
      pageSize,
    };
  }

  async update(userId: string, id: string, dto: UpdateDocumentDto): Promise<DocumentDetail> {
    const doc = await this.ensureOwned(userId, id);
    if (doc.status === 'final') throw new BadRequestException('Un documento final no se edita');
    await this.prisma.document.update({
      where: { id },
      data: {
        title: dto.title,
        dataEnc: dto.data !== undefined ? this.crypto.encrypt(JSON.stringify(dto.data)) : undefined,
      },
    });
    return this.getDetail(userId, id);
  }

  async softDelete(userId: string, id: string): Promise<void> {
    await this.ensureOwned(userId, id);
    await this.prisma.document.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /** Validador de conformidad (no debita). */
  async validate(userId: string, id: string): Promise<ConformityResult> {
    const doc = await this.ensureOwned(userId, id);
    const schema = doc.templateVersion.fieldsSchema as unknown as FieldsSchema;
    const data = JSON.parse(this.crypto.decrypt(doc.dataEnc)) as Record<string, unknown>;
    return this.validator.validate(schema, data);
  }

  /** draft → final: valida, debita 2 créditos y asigna correlativo (transaccional). */
  async finalize(userId: string, id: string): Promise<DocumentDetail> {
    const doc = await this.ensureOwned(userId, id);
    if (doc.status === 'final') throw new BadRequestException('El documento ya está finalizado');

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.unitId) {
      throw new BadRequestException('Asigna tu unidad antes de finalizar (para el correlativo)');
    }
    const unit = await this.prisma.unit.findUniqueOrThrow({ where: { id: user.unitId } });

    const schema = doc.templateVersion.fieldsSchema as unknown as FieldsSchema;
    const data = JSON.parse(this.crypto.decrypt(doc.dataEnc)) as Record<string, unknown>;
    const conformity = this.validator.validate(schema, data);
    if (!conformity.valid) {
      throw new HttpException(
        { code: 'CONFORMITY_ERRORS', errors: conformity.errors },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const code = doc.templateVersion.template.code;
    const year = new Date().getFullYear();

    await this.prisma.$transaction(async (tx) => {
      await this.billing.debitCredits(tx, userId, DOC_COST, 'doc_generation', {
        type: 'document',
        id,
      });

      // Contador bloqueante por (unidad, tipo, año) — atómico vía ON CONFLICT.
      const rows = await tx.$queryRaw<{ last_number: number }[]>`
        INSERT INTO document_counters (unit_id, template_code, year, last_number)
        VALUES (${user.unitId}::uuid, ${code}, ${year}, 1)
        ON CONFLICT (unit_id, template_code, year)
        DO UPDATE SET last_number = document_counters.last_number + 1
        RETURNING last_number`;
      const number = rows[0].last_number;
      const denomination = this.correlative.denominationFromName(doc.templateVersion.template.name);
      const correlative = this.correlative.format(denomination, number, year, unit.sigla);

      await tx.document.update({
        where: { id },
        data: { status: 'final', correlative, number, year, finalizedAt: new Date() },
      });
    });

    return this.getDetail(userId, id);
  }

  async export(userId: string, id: string, format: ExportFormat): Promise<ExportResult> {
    const doc = await this.ensureOwned(userId, id);
    const code = doc.templateVersion.template.code;

    const plan = await this.billing.getActivePlan(userId);
    if (plan?.allowedFormats?.length && !plan.allowedFormats.includes(code)) {
      throw new ForbiddenException(`Tu plan no incluye el formato ${code}`);
    }
    const watermark = plan?.watermark ?? true;
    if (format === 'docx' && watermark) {
      throw new ForbiddenException('El plan gratuito solo exporta PDF (con marca de agua)');
    }

    const context = await this.buildContext(userId, doc);
    return this.generation.generate(context, {
      documentId: id,
      format,
      watermark,
      templateKey: doc.templateVersion.docxR2Key,
    });
  }

  /** Construye el contexto de render: unidad + perfil + fecha + correlativo + data. */
  private async buildContext(
    userId: string,
    doc: Awaited<ReturnType<DocumentsService['ensureOwned']>>,
  ): Promise<Record<string, unknown>> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { unit: true },
    });
    const data = JSON.parse(this.crypto.decrypt(doc.dataEnc)) as Record<string, unknown>;
    const nombre = `${user.firstName} ${user.lastName}`;
    const now = new Date();

    return {
      unidad_gran_unidad: user.unit?.department ?? '',
      unidad_nombre: user.unit?.name ?? '',
      unidad_sigla: user.unit?.sigla ?? '',
      unidad_direccion: user.unit?.address ?? '',
      unidad_referencia: user.unit?.reference ?? '',
      unidad_telefono: '',
      unidad_email: '',
      instructor_grado: user.grade ?? '',
      instructor_nombre: nombre,
      instructor_cip: this.crypto.decryptNullable(user.cipEnc) ?? '',
      instructor_cargo: '',
      encargado_grado: user.grade ?? '',
      encargado_nombre: nombre,
      encargado_celular: this.crypto.decryptNullable(user.phoneEnc) ?? '',
      numero: doc.number ? String(doc.number).padStart(2, '0') : '',
      anio: String(doc.year ?? now.getFullYear()),
      lugar: user.unit?.district ?? '',
      fecha_larga: `${String(now.getDate()).padStart(2, '0')} de ${MESES[now.getMonth()]} del ${now.getFullYear()}`,
      siglas_identificacion: '',
      // Los valores del usuario tienen prioridad sobre los autocompletados.
      ...data,
    };
  }
}
