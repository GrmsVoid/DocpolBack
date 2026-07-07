import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Unit } from '@prisma/client';
import { Audit } from '../../common/audit/audit.decorator';
import { CreateUnitDto } from './dto/create-unit.dto';
import { QueryUnitsDto } from './dto/query-units.dto';
import { UnitsService } from './units.service';

@ApiTags('units')
@Controller({ path: 'units', version: '1' })
export class UnitsController {
  constructor(private readonly units: UnitsService) {}

  @Get()
  @ApiOperation({ summary: 'Buscar unidades (picker jerárquico REGPOL/DIVINCRI/DEPINCRI)' })
  search(@Query() query: QueryUnitsDto): Promise<Unit[]> {
    return this.units.search(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de una unidad' })
  findOne(@Param('id') id: string): Promise<Unit> {
    return this.units.findById(id);
  }

  @Post()
  @Audit('unit.create', 'unit')
  @ApiOperation({ summary: 'Crear una unidad (cuando no existe en el catálogo)' })
  create(@Body() dto: CreateUnitDto): Promise<Unit> {
    return this.units.create(dto);
  }
}
