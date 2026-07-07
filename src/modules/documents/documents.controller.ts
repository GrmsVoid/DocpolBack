import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Audit } from '../../common/audit/audit.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { DocumentsService } from './documents.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { ExportDocumentDto } from './dto/export-document.dto';
import { QueryDocumentsDto } from './dto/query-documents.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';

@ApiTags('documents')
@ApiBearerAuth()
@Controller({ path: 'documents', version: '1' })
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Post()
  @Audit('document.create', 'document')
  @ApiOperation({ summary: 'Crear documento (borrador, 0 créditos)' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDocumentDto) {
    return this.documents.create(user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar documentos con filtros' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: QueryDocumentsDto) {
    return this.documents.list(user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalle de documento' })
  detail(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.documents.getDetail(user.id, id);
  }

  @Patch(':id')
  @Audit('document.update', 'document')
  @ApiOperation({ summary: 'Actualizar borrador' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateDocumentDto,
  ) {
    return this.documents.update(user.id, id, dto);
  }

  @Delete(':id')
  @Audit('document.delete', 'document')
  @ApiOperation({ summary: 'Eliminar documento (soft)' })
  async remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    await this.documents.softDelete(user.id, id);
    return { ok: true };
  }

  @Post(':id/validate')
  @ApiOperation({ summary: 'Validador de conformidad (no debita)' })
  validate(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.documents.validate(user.id, id);
  }

  @Post(':id/finalize')
  @Audit('document.finalize', 'document')
  @ApiOperation({ summary: 'Finalizar: asigna correlativo y debita 2 créditos' })
  finalize(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.documents.finalize(user.id, id);
  }

  @Post(':id/export')
  @Audit('document.export', 'document')
  @ApiOperation({ summary: 'Exportar docx/pdf (0 créditos; free = solo PDF con marca)' })
  export(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ExportDocumentDto,
  ) {
    return this.documents.export(user.id, id, dto.format);
  }
}
