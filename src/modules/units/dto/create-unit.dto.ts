import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UnitType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateUnitDto {
  @ApiProperty({ example: 'DEPINCRI PACASMAYO' })
  @IsString()
  @MaxLength(160)
  name!: string;

  @ApiProperty({ example: 'REGPOL.LL/DIVINCRI.T/DEPINCRI.PMYO' })
  @IsString()
  @MaxLength(80)
  sigla!: string;

  @ApiProperty({ enum: UnitType })
  @IsEnum(UnitType)
  type!: UnitType;

  @ApiPropertyOptional({ description: 'Unidad padre (jerarquía)' })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'Prolong. Leoncio Prado S/N (frente al Grifo Primax)' })
  @IsOptional()
  @IsString()
  reference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  district?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  province?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  department?: string;
}
