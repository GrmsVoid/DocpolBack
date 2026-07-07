import { ApiPropertyOptional } from '@nestjs/swagger';
import { AssetKind } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional } from 'class-validator';

export class AddAssetDto {
  @ApiPropertyOptional({ enum: AssetKind })
  @IsEnum(AssetKind)
  kind!: AssetKind;

  @ApiPropertyOptional({ description: 'Ancho en mm (ej. sello redondo = 30)' })
  @IsOptional()
  @IsNumber()
  widthMm?: number;

  @ApiPropertyOptional({ description: 'Alto en mm' })
  @IsOptional()
  @IsNumber()
  heightMm?: number;
}
