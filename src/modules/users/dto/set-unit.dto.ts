import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { CreateUnitDto } from '../../units/dto/create-unit.dto';

/** Asignar unidad al usuario: por id existente, o creando una nueva. */
export class SetUnitDto {
  @ApiPropertyOptional({ description: 'Id de unidad existente' })
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiPropertyOptional({ type: CreateUnitDto, description: 'Datos para crear una unidad nueva' })
  @IsOptional()
  @ValidateNested()
  @Type(() => CreateUnitDto)
  newUnit?: CreateUnitDto;
}
