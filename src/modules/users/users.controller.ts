import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BadRequestException } from '@nestjs/common';
import { Audit } from '../../common/audit/audit.decorator';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { AuthenticatedUser } from '../../common/auth/jwt-payload';
import { UnitsService } from '../units/units.service';
import { AddAssetDto } from './dto/add-asset.dto';
import { SetUnitDto } from './dto/set-unit.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { AssetView, UserProfile, UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly units: UnitsService,
  ) {}

  @Get('me')
  @ApiOperation({ summary: 'Perfil del usuario autenticado (PII descifrada, plan y créditos)' })
  me(@CurrentUser() user: AuthenticatedUser): Promise<UserProfile> {
    return this.users.getProfile(user.id);
  }

  @Patch('me')
  @Audit('user.update', 'user')
  @ApiOperation({ summary: 'Actualizar perfil (nombres, grado, DNI, CIP, teléfono)' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserProfile> {
    return this.users.updateProfile(user.id, dto);
  }

  @Put('me/unit')
  @Audit('user.setUnit', 'user')
  @ApiOperation({ summary: 'Asignar unidad (existente o nueva)' })
  async setUnit(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SetUnitDto,
  ): Promise<UserProfile> {
    let unitId = dto.unitId;
    if (!unitId && dto.newUnit) {
      const created = await this.units.create(dto.newUnit);
      unitId = created.id;
    }
    if (!unitId) throw new BadRequestException('Indica unitId o newUnit');
    await this.users.setUnit(user.id, unitId);
    return this.users.getProfile(user.id);
  }

  @Post('me/assets')
  @Audit('user.addAsset', 'user_asset')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Subir asset (logo/sello/firma) — PNG o SVG, máx 2 MB' })
  @UseInterceptors(FileInterceptor('file'))
  addAsset(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AddAssetDto,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<AssetView> {
    return this.users.addAsset(user.id, dto, file);
  }

  @Get('me/assets')
  @ApiOperation({ summary: 'Listar assets del usuario' })
  listAssets(@CurrentUser() user: AuthenticatedUser): Promise<AssetView[]> {
    return this.users.listAssets(user.id);
  }

  @Delete('me/assets/:id')
  @Audit('user.deleteAsset', 'user_asset')
  @ApiOperation({ summary: 'Eliminar un asset' })
  async deleteAsset(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    await this.users.deleteAsset(user.id, id);
    return { ok: true };
  }

  @Post('me/onboarding/complete')
  @Audit('user.onboardingComplete', 'user')
  @ApiOperation({ summary: 'Marcar el onboarding como completado' })
  async completeOnboarding(@CurrentUser() user: AuthenticatedUser): Promise<{ ok: true }> {
    await this.users.completeOnboarding(user.id);
    return { ok: true };
  }
}
