import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Audit } from '../../common/audit/audit.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { CasesService } from './cases.service';
import { CreateCaseDto } from './dto/create-case.dto';
import { CreatePartyDto } from './dto/create-party.dto';
import { QueryCasesDto } from './dto/query-cases.dto';
import { UpdateCaseDto } from './dto/update-case.dto';
import { UpdatePartyDto } from './dto/update-party.dto';

@ApiTags('cases')
@ApiBearerAuth()
@Controller({ path: 'cases', version: '1' })
export class CasesController {
  constructor(private readonly cases: CasesService) {}

  @Get()
  @ApiOperation({ summary: 'Listar/buscar casos (tsvector) con filtros y paginación' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: QueryCasesDto) {
    return this.cases.list(user.id, query);
  }

  @Post()
  @Audit('case.create', 'case')
  @ApiOperation({ summary: 'Crear un caso' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCaseDto) {
    return this.cases.create(user.id, dto);
  }

  @Get(':id')
  @Audit('case.view', 'case')
  @ApiOperation({ summary: 'Detalle del caso con partes (PII descifrada)' })
  detail(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.cases.getDetail(user.id, id);
  }

  @Patch(':id')
  @Audit('case.update', 'case')
  @ApiOperation({ summary: 'Actualizar un caso' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateCaseDto,
  ) {
    return this.cases.update(user.id, id, dto);
  }

  @Delete(':id')
  @Audit('case.delete', 'case')
  @ApiOperation({ summary: 'Eliminar un caso (soft delete)' })
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    await this.cases.softDelete(user.id, id);
    return { ok: true };
  }

  // ── Partes ──────────────────────────────────────────────────────────────
  @Post(':id/parties')
  @Audit('party.create', 'case_party')
  @ApiOperation({ summary: 'Agregar una parte al caso' })
  addParty(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreatePartyDto,
  ) {
    return this.cases.addParty(user.id, id, dto);
  }

  @Patch(':id/parties/:pid')
  @Audit('party.update', 'case_party')
  @ApiOperation({ summary: 'Actualizar una parte' })
  updateParty(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('pid') pid: string,
    @Body() dto: UpdatePartyDto,
  ) {
    return this.cases.updateParty(user.id, id, pid, dto);
  }

  @Delete(':id/parties/:pid')
  @Audit('party.delete', 'case_party')
  @ApiOperation({ summary: 'Eliminar una parte' })
  async removeParty(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('pid') pid: string,
  ) {
    await this.cases.deleteParty(user.id, id, pid);
    return { ok: true };
  }
}
