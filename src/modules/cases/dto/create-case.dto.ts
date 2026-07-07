import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCaseDto {
  @ApiProperty({ example: 'Extorsión — Urb. Los Rosales' })
  @IsString()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ example: 'contra el patrimonio - extorsión' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  crimeType?: string;

  @ApiPropertyOptional({ description: 'Nombre del fiscal (se cifra)' })
  @IsOptional()
  @IsString()
  fiscalName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  fiscalia?: string;

  @ApiPropertyOptional({ description: 'Fecha de los hechos (ISO 8601)' })
  @IsOptional()
  @IsISO8601()
  occurredAt?: string;

  @ApiPropertyOptional({ description: 'Fecha de denuncia (ISO 8601)' })
  @IsOptional()
  @IsISO8601()
  reportedAt?: string;
}
