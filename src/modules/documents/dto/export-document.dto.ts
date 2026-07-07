import { ApiProperty } from '@nestjs/swagger';
import { ExportFormat } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class ExportDocumentDto {
  @ApiProperty({ enum: ExportFormat })
  @IsEnum(ExportFormat)
  format!: ExportFormat;
}
