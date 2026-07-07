import { Injectable, NotFoundException } from '@nestjs/common';
import { Unit } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUnitDto } from './dto/create-unit.dto';
import { QueryUnitsDto } from './dto/query-units.dto';

@Injectable()
export class UnitsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Búsqueda para el picker jerárquico (nombre/sigla, filtros por tipo y padre). */
  async search(q: QueryUnitsDto): Promise<Unit[]> {
    return this.prisma.unit.findMany({
      where: {
        type: q.type,
        parentId: q.parentId,
        ...(q.query
          ? {
              OR: [
                { name: { contains: q.query, mode: 'insensitive' } },
                { sigla: { contains: q.query, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { name: 'asc' },
      take: 50,
    });
  }

  async findById(id: string): Promise<Unit> {
    const unit = await this.prisma.unit.findUnique({ where: { id } });
    if (!unit) throw new NotFoundException('Unidad no encontrada');
    return unit;
  }

  async create(dto: CreateUnitDto): Promise<Unit> {
    return this.prisma.unit.create({ data: dto });
  }
}
