import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { AssetKind } from '@prisma/client';
import { CryptoService } from '../../common/crypto/crypto.service';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from '../../storage/storage.service';
import { BillingService } from '../billing/billing.service';
import { AddAssetDto } from './dto/add-asset.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

const MAX_ASSET_BYTES = 2 * 1024 * 1024; // 2 MB (plan/03 §2)

export interface UserProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  grade: string | null;
  dni: string | null; // descifrado
  cip: string | null; // descifrado
  phone: string | null; // descifrado
  role: string;
  onboardingDone: boolean;
  emailVerified: boolean;
  unit: { id: string; name: string; sigla: string } | null;
  planCode: string | null;
  credits: number;
}

export interface AssetView {
  id: string;
  kind: AssetKind;
  url: string;
  widthMm: number | null;
  heightMm: number | null;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly storage: StorageService,
    private readonly billing: BillingService,
  ) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** Perfil completo del usuario (PII descifrada) + plan y saldo de créditos. */
  async getProfile(userId: string): Promise<UserProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { unit: { select: { id: true, name: true, sigla: true } } },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    const subscription = await this.prisma.subscription.findFirst({
      where: { userId, status: { in: ['active', 'trialing', 'past_due'] } },
      include: { plan: { select: { code: true } } },
    });
    const credits = await this.billing.getBalance(userId);

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      grade: user.grade,
      dni: this.crypto.decryptNullable(user.dniEnc),
      cip: this.crypto.decryptNullable(user.cipEnc),
      phone: this.crypto.decryptNullable(user.phoneEnc),
      role: user.role,
      onboardingDone: user.onboardingDone,
      emailVerified: user.emailVerifiedAt != null,
      unit: user.unit,
      planCode: subscription?.plan.code ?? null,
      credits,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<UserProfile> {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        grade: dto.grade,
        // PII cifrada por campo (regla innegociable #2).
        dniEnc: dto.dni !== undefined ? this.crypto.encrypt(dto.dni) : undefined,
        cipEnc: dto.cip !== undefined ? this.crypto.encrypt(dto.cip) : undefined,
        phoneEnc: dto.phone !== undefined ? this.crypto.encrypt(dto.phone) : undefined,
      },
    });
    return this.getProfile(userId);
  }

  async setUnit(userId: string, unitId: string): Promise<void> {
    await this.prisma.user.update({ where: { id: userId }, data: { unitId } });
  }

  async completeOnboarding(userId: string): Promise<void> {
    await this.prisma.user.update({ where: { id: userId }, data: { onboardingDone: true } });
  }

  // ── Assets (logos, sellos, firma) ──────────────────────────────────────────
  async addAsset(userId: string, dto: AddAssetDto, file: Express.Multer.File): Promise<AssetView> {
    if (!file) throw new BadRequestException('Archivo requerido');
    if (file.size > MAX_ASSET_BYTES) {
      throw new PayloadTooLargeException('El archivo supera 2 MB');
    }
    const ext = this.validateImage(file);
    const key = this.storage.buildKey(`assets/${userId}`, ext);
    await this.storage.put(key, file.buffer);

    const asset = await this.prisma.userAsset.create({
      data: {
        userId,
        kind: dto.kind,
        r2Key: key,
        widthMm: dto.widthMm,
        heightMm: dto.heightMm,
      },
    });
    return this.toView(asset);
  }

  async listAssets(userId: string): Promise<AssetView[]> {
    const assets = await this.prisma.userAsset.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    return assets.map((a) => this.toView(a));
  }

  async deleteAsset(userId: string, assetId: string): Promise<void> {
    const asset = await this.prisma.userAsset.findUnique({ where: { id: assetId } });
    if (!asset || asset.userId !== userId) throw new NotFoundException('Asset no encontrado');
    await this.storage.delete(asset.r2Key);
    await this.prisma.userAsset.delete({ where: { id: assetId } });
  }

  private toView(a: {
    id: string;
    kind: AssetKind;
    r2Key: string;
    widthMm: unknown;
    heightMm: unknown;
  }): AssetView {
    return {
      id: a.id,
      kind: a.kind,
      url: this.storage.getUrl(a.r2Key),
      widthMm: a.widthMm != null ? Number(a.widthMm) : null,
      heightMm: a.heightMm != null ? Number(a.heightMm) : null,
    };
  }

  /** Valida por magic bytes que sea PNG o SVG; devuelve la extensión. */
  private validateImage(file: Express.Multer.File): string {
    const buf = file.buffer;
    const isPng =
      buf.length > 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47;
    if (isPng) return 'png';

    const head = buf.subarray(0, 512).toString('utf8').trimStart().toLowerCase();
    if (head.startsWith('<?xml') || head.startsWith('<svg')) return 'svg';

    throw new BadRequestException('Formato no soportado: solo PNG o SVG');
  }
}
