import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class AskManualDto {
  @ApiProperty({ example: '¿Qué márgenes debe tener un oficio?' })
  @IsString()
  @MinLength(3, { message: 'La pregunta es demasiado corta' })
  @MaxLength(500, { message: 'La pregunta es demasiado larga' })
  question!: string;
}

export class CitationDto {
  @ApiProperty() n!: number;
  @ApiProperty() page!: number;
  @ApiProperty({ nullable: true }) chapter!: string | null;
  @ApiProperty({ nullable: true }) section!: string | null;
  @ApiProperty() score!: number;
  @ApiProperty() snippet!: string;
}

export class AskManualResponseDto {
  @ApiProperty() answer!: string;
  @ApiProperty({ type: [CitationDto] }) citations!: CitationDto[];
  @ApiProperty() cost!: number;
  @ApiProperty({ description: 'true si no hubo fragmentos relevantes' }) grounded!: boolean;
}

export class ManualStatusDto {
  @ApiProperty() provider!: string;
  @ApiProperty() online!: boolean;
  @ApiProperty() chunks!: number;
  @ApiProperty() manualVersion!: string;
  @ApiProperty() llmOnline!: boolean;
}
