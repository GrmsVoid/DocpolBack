import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class CreateDocumentDto {
  @ApiPropertyOptional({ description: 'Caso al que pertenece' })
  @IsOptional()
  @IsUUID()
  caseId?: string;

  @ApiProperty({ example: 'F30', description: 'Código del formato' })
  @Matches(/^F\d{2}$/, { message: 'templateCode debe ser F## (ej. F30)' })
  templateCode!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiProperty({ description: 'Valores de los campos (según fields_schema)', default: {} })
  @IsObject()
  data!: Record<string, unknown>;
}
