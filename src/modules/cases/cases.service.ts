import { Injectable, NotFoundException } from '@nestjs/common';
import { CaseStatus, PartyRole, Prisma } from '@prisma/client';
import { AuditService } from '../../common/audit/audit.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateCaseDto } from './dto/create-case.dto';
import { CreatePartyDto } from './dto/create-party.dto';
import { QueryCasesDto } from './dto/query-cases.dto';
import { UpdateCaseDto } from './dto/update-case.dto';
import { UpdatePartyDto } from './dto/update-party.dto';

export interface CaseListItem {
  id: string;
  title: string;
  crimeType: string | null;
  status: CaseStatus;
  partyCount: number;
  createdAt: Date;
}

export interface PartyView {
  id: string;
  partyRole: PartyRole;
  ordinal: number;
  fullName: string;
  dni: string | null;
  age: number | null;
  phone: string | null;
  address: string | null;
  extra: Record<string, unknown>;
}

export interface CaseDetail {
  id: string;
  title: string;
  crimeType: string | null;
  fiscalName: string | null;
  fiscalia: string | null;
  occurredAt: Date | null;
  reportedAt: Date | null;
  status: CaseStatus;
  createdAt: Date;
  updatedAt: Date;
  parties: PartyView[];
}

@Injectable()
export class CasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  // ── Casos ────────────────────────────────────────────────────────────────
  async list(
    userId: string,
    q: QueryCasesDto,
  ): Promise<{ items: CaseListItem[]; total: number; page: number; pageSize: number }> {
    const page = q.page ?? 1;
    const pageSize = q.pageSize ?? 20;
    const offset = (page - 1) * pageSize;

    const statusCond = q.status ? Prisma.sql`AND status::text = ${q.status}` : Prisma.empty;
    // unaccent() en la consulta para casar con el search_vector (también unaccent).
    const searchCond = q.query
      ? Prisma.sql`AND search_vector @@ plainto_tsquery('spanish', unaccent(${q.query}))`
      : Prisma.empty;
    const orderCond = q.query
      ? Prisma.sql`ORDER BY ts_rank(search_vector, plainto_tsquery('spanish', unaccent(${q.query}))) DESC`
      : Prisma.sql`ORDER BY updated_at DESC`;

    const items = await this.prisma.$queryRaw<CaseListItem[]>`
      SELECT c.id, c.title, c.crime_type AS "crimeType", c.status,
             c.created_at AS "createdAt",
             (SELECT count(*)::int FROM case_parties p WHERE p.case_id = c.id) AS "partyCount"
      FROM cases c
      WHERE c.owner_id = ${userId}::uuid AND c.deleted_at IS NULL ${statusCond} ${searchCond}
      ${orderCond}
      LIMIT ${pageSize} OFFSET ${offset}`;

    const totalRows = await this.prisma.$queryRaw<{ count: number }[]>`
      SELECT count(*)::int AS count FROM cases
      WHERE owner_id = ${userId}::uuid AND deleted_at IS NULL ${statusCond} ${searchCond}`;

    return { items, total: totalRows[0]?.count ?? 0, page, pageSize };
  }

  async create(userId: string, dto: CreateCaseDto): Promise<CaseDetail> {
    const created = await this.prisma.case.create({
      data: {
        ownerId: userId,
        title: dto.title,
        crimeType: dto.crimeType,
        fiscalNameEnc: this.crypto.encryptNullable(dto.fiscalName),
        fiscalia: dto.fiscalia,
        occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : undefined,
        reportedAt: dto.reportedAt ? new Date(dto.reportedAt) : undefined,
      },
    });
    return this.getDetail(userId, created.id, false);
  }

  /** Carga el caso verificando propiedad; lanza 404 si no existe o no es del usuario. */
  private async ensureOwned(userId: string, caseId: string) {
    const found = await this.prisma.case.findFirst({
      where: { id: caseId, ownerId: userId, deletedAt: null },
    });
    if (!found) throw new NotFoundException('Caso no encontrado');
    return found;
  }

  async getDetail(userId: string, caseId: string, audit = true): Promise<CaseDetail> {
    const c = await this.ensureOwned(userId, caseId);
    const parties = await this.prisma.caseParty.findMany({
      where: { caseId },
      orderBy: [{ partyRole: 'asc' }, { ordinal: 'asc' }],
    });

    // Cada descifrado de PII de partes queda auditado (plan/07-seguridad.md §5).
    if (audit && parties.length > 0) {
      await this.audit.log({
        userId,
        action: 'party.decrypt',
        resourceType: 'case',
        resourceId: caseId,
        metadata: { partyCount: parties.length },
      });
    }

    return {
      id: c.id,
      title: c.title,
      crimeType: c.crimeType,
      fiscalName: this.crypto.decryptNullable(c.fiscalNameEnc),
      fiscalia: c.fiscalia,
      occurredAt: c.occurredAt,
      reportedAt: c.reportedAt,
      status: c.status,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      parties: parties.map((p) => this.toPartyView(p)),
    };
  }

  async update(userId: string, caseId: string, dto: UpdateCaseDto): Promise<CaseDetail> {
    await this.ensureOwned(userId, caseId);
    await this.prisma.case.update({
      where: { id: caseId },
      data: {
        title: dto.title,
        crimeType: dto.crimeType,
        fiscalNameEnc:
          dto.fiscalName !== undefined ? this.crypto.encrypt(dto.fiscalName) : undefined,
        fiscalia: dto.fiscalia,
        occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : undefined,
        reportedAt: dto.reportedAt ? new Date(dto.reportedAt) : undefined,
        status: dto.status,
      },
    });
    return this.getDetail(userId, caseId, false);
  }

  async softDelete(userId: string, caseId: string): Promise<void> {
    await this.ensureOwned(userId, caseId);
    await this.prisma.case.update({
      where: { id: caseId },
      data: { deletedAt: new Date() },
    });
  }

  // ── Partes ──────────────────────────────────────────────────────────────
  async addParty(userId: string, caseId: string, dto: CreatePartyDto): Promise<PartyView> {
    await this.ensureOwned(userId, caseId);
    const ordinal = dto.ordinal ?? (await this.nextOrdinal(caseId, dto.partyRole));
    const party = await this.prisma.caseParty.create({
      data: {
        caseId,
        partyRole: dto.partyRole,
        ordinal,
        fullNameEnc: this.crypto.encrypt(dto.fullName),
        dniEnc: this.crypto.encryptNullable(dto.dni),
        age: dto.age,
        phoneEnc: this.crypto.encryptNullable(dto.phone),
        addressEnc: this.crypto.encryptNullable(dto.address),
        extra: (dto.extra ?? {}) as Prisma.InputJsonValue,
      },
    });
    return this.toPartyView(party);
  }

  async updateParty(
    userId: string,
    caseId: string,
    partyId: string,
    dto: UpdatePartyDto,
  ): Promise<PartyView> {
    await this.ensureOwned(userId, caseId);
    const existing = await this.prisma.caseParty.findFirst({ where: { id: partyId, caseId } });
    if (!existing) throw new NotFoundException('Parte no encontrada');

    const updated = await this.prisma.caseParty.update({
      where: { id: partyId },
      data: {
        partyRole: dto.partyRole,
        ordinal: dto.ordinal,
        fullNameEnc: dto.fullName !== undefined ? this.crypto.encrypt(dto.fullName) : undefined,
        dniEnc: dto.dni !== undefined ? this.crypto.encrypt(dto.dni) : undefined,
        age: dto.age,
        phoneEnc: dto.phone !== undefined ? this.crypto.encrypt(dto.phone) : undefined,
        addressEnc: dto.address !== undefined ? this.crypto.encrypt(dto.address) : undefined,
        extra: dto.extra !== undefined ? (dto.extra as Prisma.InputJsonValue) : undefined,
      },
    });
    return this.toPartyView(updated);
  }

  async deleteParty(userId: string, caseId: string, partyId: string): Promise<void> {
    await this.ensureOwned(userId, caseId);
    const existing = await this.prisma.caseParty.findFirst({ where: { id: partyId, caseId } });
    if (!existing) throw new NotFoundException('Parte no encontrada');
    await this.prisma.caseParty.delete({ where: { id: partyId } });
  }

  private async nextOrdinal(caseId: string, role: PartyRole): Promise<number> {
    const agg = await this.prisma.caseParty.aggregate({
      where: { caseId, partyRole: role },
      _max: { ordinal: true },
    });
    return (agg._max.ordinal ?? 0) + 1;
  }

  private toPartyView(p: {
    id: string;
    partyRole: PartyRole;
    ordinal: number;
    fullNameEnc: string;
    dniEnc: string | null;
    age: number | null;
    phoneEnc: string | null;
    addressEnc: string | null;
    extra: unknown;
  }): PartyView {
    return {
      id: p.id,
      partyRole: p.partyRole,
      ordinal: p.ordinal,
      fullName: this.crypto.decrypt(p.fullNameEnc),
      dni: this.crypto.decryptNullable(p.dniEnc),
      age: p.age,
      phone: this.crypto.decryptNullable(p.phoneEnc),
      address: this.crypto.decryptNullable(p.addressEnc),
      extra: (p.extra as Record<string, unknown>) ?? {},
    };
  }
}
