import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Audit } from '../../common/audit/audit.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { AiService } from './ai.service';
import { CreateSessionDto, SendMessageDto } from './dto/ai.dto';

@ApiTags('ai')
@ApiBearerAuth()
@Controller({ path: 'ai', version: '1' })
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('provider')
  @ApiOperation({ summary: 'Estado del proveedor de IA (online = OpenRouter configurado)' })
  provider() {
    return { provider: this.ai.providerName, online: this.ai.providerName !== 'fake' };
  }

  @Post('sessions')
  @Audit('ai.session.create', 'ai_session')
  @ApiOperation({ summary: 'Crear una sesión de IA (contexto de caso/documento)' })
  createSession(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSessionDto) {
    return this.ai.createSession(user.id, dto);
  }

  @Get('sessions/:id/messages')
  @ApiOperation({ summary: 'Historial de la sesión (re-identificado para el usuario)' })
  messages(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.ai.listMessages(user.id, id);
  }

  @Post('sessions/:id/messages')
  @Audit('ai.message', 'ai_session')
  @ApiOperation({ summary: 'Enviar mensaje (seudonimiza→IA→re-identifica; 1 crédito)' })
  send(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.ai.sendMessage(user.id, id, dto.content);
  }
}
