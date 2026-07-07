import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  lastName?: string;

  @ApiPropertyOptional({ example: 'S2 PNP' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  grade?: string;

  @ApiPropertyOptional({ description: 'DNI de 8 dígitos (se cifra)', example: '41392818' })
  @IsOptional()
  @Matches(/^\d{8}$/, { message: 'El DNI debe tener 8 dígitos' })
  dni?: string;

  @ApiPropertyOptional({ description: 'Carné de identidad policial (se cifra)' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  cip?: string;

  @ApiPropertyOptional({ description: 'Celular de 9 dígitos (se cifra)', example: '987654321' })
  @IsOptional()
  @Matches(/^\d{9}$/, { message: 'El teléfono debe tener 9 dígitos' })
  phone?: string;
}
