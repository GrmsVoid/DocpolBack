import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AiPurpose } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateSessionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  caseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  documentId?: string;

  @ApiProperty({ enum: AiPurpose, default: 'redaccion' })
  @IsEnum(AiPurpose)
  purpose!: AiPurpose;
}

export class SendMessageDto {
  @ApiProperty({ description: 'Mensaje del usuario (se seudonimiza antes de la IA)' })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  content!: string;
}
