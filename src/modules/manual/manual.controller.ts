import { Body, Controller, ForbiddenException, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Audit } from '../../common/audit/audit.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { AskManualDto, AskManualResponseDto, ManualStatusDto } from './dto/manual.dto';
import { ManualService } from './manual.service';

@ApiTags('manual')
@ApiBearerAuth()
@Controller({ path: 'manual', version: '1' })
export class ManualController {
  constructor(private readonly manual: ManualService) {}

  @Get('status')
  @ApiOperation({ summary: 'Estado del Chat del Manual (proveedor de embeddings, corpus indexado)' })
  status(): Promise<ManualStatusDto> {
    return this.manual.status();
  }

  @Post('ask')
  @Audit('manual.ask', 'manual')
  @ApiOperation({ summary: 'Pregunta al Manual (RAG con citas por página; 1 crédito)' })
  ask(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AskManualDto,
  ): Promise<AskManualResponseDto> {
    return this.manual.ask(user.id, dto.question);
  }

  @Post('reindex')
  @Audit('manual.reindex', 'manual')
  @ApiOperation({ summary: 'Reindexa el corpus con el proveedor de embeddings actual (superadmin)' })
  reindex(@CurrentUser() user: AuthenticatedUser): Promise<{ reindexed: number }> {
    if (user.role !== 'superadmin') {
      throw new ForbiddenException('Solo un superadministrador puede reindexar el manual');
    }
    return this.manual.reindex();
  }
}
