import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TemplateCategory } from '@prisma/client';
import { TemplatesService } from './templates.service';

@ApiTags('templates')
@ApiBearerAuth()
@Controller({ path: 'templates', version: '1' })
export class TemplatesController {
  constructor(private readonly templates: TemplatesService) {}

  @Get()
  @ApiOperation({ summary: 'Catálogo de formatos (69)' })
  list(
    @Query('category') category?: TemplateCategory,
    @Query('search') search?: string,
    @Query('onlyReady') onlyReady?: string,
  ) {
    return this.templates.list({ category, search, onlyReady: onlyReady === 'true' });
  }

  @Get(':code')
  @ApiOperation({ summary: 'Detalle del formato + fields_schema de la versión vigente' })
  getOne(@Param('code') code: string) {
    return this.templates.getByCode(code);
  }
}
