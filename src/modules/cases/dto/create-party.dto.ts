import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartyRole } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class CreatePartyDto {
  @ApiProperty({ enum: PartyRole })
  @IsEnum(PartyRole)
  partyRole!: PartyRole;

  @ApiPropertyOptional({ description: 'Ordinal (testigo 1, 2…); autoasignado si se omite' })
  @IsOptional()
  @IsInt()
  @Min(1)
  ordinal?: number;

  @ApiProperty({ description: 'Nombre completo (se cifra)' })
  @IsString()
  fullName!: string;

  @ApiPropertyOptional({ description: 'DNI de 8 dígitos (se cifra)' })
  @IsOptional()
  @Matches(/^\d{8}$/, { message: 'El DNI debe tener 8 dígitos' })
  dni?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(130)
  age?: number;

  @ApiPropertyOptional({ description: 'Teléfono (se cifra)' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'Dirección (se cifra)' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ description: 'Datos extra no sensibles (ocupación, empresa…)' })
  @IsOptional()
  @IsObject()
  extra?: Record<string, unknown>;
}
