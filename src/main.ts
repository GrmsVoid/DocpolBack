import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { Env } from './config/env.schema';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: false });
  const config = app.get(ConfigService) as ConfigService<Env, true>;
  const isProd = config.get('NODE_ENV', { infer: true }) === 'production';

  const apiPrefix = config.get('API_PREFIX', { infer: true });
  app.setGlobalPrefix(apiPrefix);

  // API versionada: /api/v1/...
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  // ── Hardening (plan/07 §seguridad) ──────────────────────────────────────────
  // Detrás de un reverse proxy (prod), la IP real llega en X-Forwarded-For; sin esto
  // el rate limiting contaría a todos los usuarios como una sola IP.
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cookieParser());
  // Límite de payload: los formularios de documentos son texto; 300kb sobra y
  // corta ataques de cuerpo gigante. Los archivos van por multer (límite propio).
  app.use(json({ limit: '300kb' }));
  app.use(urlencoded({ extended: true, limit: '300kb' }));
  app.enableCors({ origin: config.get('APP_URL', { infer: true }), credentials: true });
  // Cierre limpio: Prisma/Redis liberan conexiones al recibir SIGTERM.
  app.enableShutdownHooks();

  // Validación global: whitelist estricta (regla OWASP del plan §7 de seguridad).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // OpenAPI: fuente de verdad del contrato (ADR-005). El frontend genera su
  // cliente tipado desde /api/docs-json con `npm run generate:api`.
  // Solo fuera de producción: la doc pública de la API es reconocimiento gratis
  // para un atacante.
  if (!isProd) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('DOCPOL API')
      .setDescription('API de redacción asistida de documentación policial PNP')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(`${apiPrefix}/docs`, app, document, {
      jsonDocumentUrl: `${apiPrefix}/docs-json`,
    });
  }

  const port = config.get('PORT', { infer: true });
  await app.listen(port);

  console.log(`DOCPOL API escuchando en http://localhost:${port}/${apiPrefix}/v1`);
}

void bootstrap();
