import { ApiPropertyOptional } from '@nestjs/swagger';
import { UnitType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';

export class QueryUnitsDto {
  @ApiPropertyOptional({ description: 'Búsqueda por nombre o sigla' })
  @IsOptional()
  @IsString()
  query?: string;

  @ApiPropertyOptional({ enum: UnitType })
  @IsOptional()
  @IsEnum(UnitType)
  type?: UnitType;

  @ApiPropertyOptional({ description: 'Filtra por unidad padre' })
  @IsOptional()
  @IsUUID()
  parentId?: string;
}
