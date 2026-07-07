// Seed idempotente: plans, templates (69) y template_versions v1 (14 MVP).
// Ejecutar con: npm run prisma:seed  (o `prisma db seed`).

import { Prisma, PrismaClient } from '@prisma/client';
import { MVP_VERSIONS } from './seed-data/mvp-versions';
import { TEMPLATES } from './seed-data/templates';
import { MANUAL_CHUNKS } from './seed-data/manual-chunks';
import { embedText, toVectorLiteral } from '../src/modules/manual/embeddings/hash-embedding';

const MANUAL_VERSION = 'RD-776-2016';

const prisma = new PrismaClient();

// ── Planes (plan/08-monetizacion.md §1–2) ──────────────────────────────────────
const PLANS = [
  {
    code: 'free',
    name: 'Free',
    pricePen: '0.00',
    monthlyCredits: 10,
    maxActiveCases: 1,
    watermark: true,
    allowedFormats: ['F30', 'F54', 'F56', 'F61', 'F68'],
    features: {
      exportFormats: ['pdf'],
      aiMessagesPerMonth: 10,
      manualChat: true,
      agendaReminders: false,
    },
  },
  {
    code: 'suboficial',
    name: 'Suboficial',
    pricePen: '24.90',
    monthlyCredits: 60,
    maxActiveCases: 10,
    watermark: false,
    allowedFormats: null, // se resuelve por templates.min_plan
    features: { exportFormats: ['docx', 'pdf'], agendaReminders: true },
  },
  {
    code: 'oficial',
    name: 'Oficial',
    pricePen: '49.90',
    monthlyCredits: 200,
    maxActiveCases: null, // ilimitado
    watermark: false,
    allowedFormats: null,
    features: {
      exportFormats: ['docx', 'pdf'],
      agendaReminders: true,
      naturalSearch: true,
      diligenceBundles: true,
      interviewGuide: true,
      sharedCases: 2,
      priority: true,
    },
  },
  {
    code: 'unidad',
    name: 'Unidad',
    pricePen: '39.90',
    monthlyCredits: 250,
    maxActiveCases: null,
    watermark: false,
    allowedFormats: null,
    features: {
      exportFormats: ['docx', 'pdf'],
      multiuser: true,
      unitAdmin: true,
      unitAudit: true,
      unitStatsDashboard: true,
      sharedUnitAssets: true,
      sharedCases: null, // ilimitado
      minSeats: 10,
    },
  },
] as const;

async function seedPlans(): Promise<void> {
  for (const p of PLANS) {
    await prisma.plan.upsert({
      where: { code: p.code },
      update: {
        name: p.name,
        pricePen: p.pricePen,
        monthlyCredits: p.monthlyCredits,
        maxActiveCases: p.maxActiveCases,
        watermark: p.watermark,
        allowedFormats: p.allowedFormats ? [...p.allowedFormats] : [],
        features: p.features as Prisma.InputJsonValue,
      },
      create: {
        code: p.code,
        name: p.name,
        pricePen: p.pricePen,
        monthlyCredits: p.monthlyCredits,
        maxActiveCases: p.maxActiveCases,
        watermark: p.watermark,
        allowedFormats: p.allowedFormats ? [...p.allowedFormats] : [],
        features: p.features as Prisma.InputJsonValue,
      },
    });
  }
  console.log(`✓ ${PLANS.length} planes`);
}

async function seedTemplates(): Promise<void> {
  for (const t of TEMPLATES) {
    await prisma.template.upsert({
      where: { code: t.code },
      update: {
        name: t.name,
        category: t.category,
        classification: t.classification,
        aiAllowed: t.aiAllowed,
        minPlan: t.minPlan,
      },
      create: {
        code: t.code,
        name: t.name,
        category: t.category,
        classification: t.classification,
        aiAllowed: t.aiAllowed,
        minPlan: t.minPlan,
      },
    });
  }
  console.log(`✓ ${TEMPLATES.length} templates (catálogo completo F01–F69)`);
}

async function seedMvpVersions(): Promise<void> {
  for (const v of MVP_VERSIONS) {
    const template = await prisma.template.findUnique({ where: { code: v.code } });
    if (!template) {
      console.warn(`  ⚠ template ${v.code} no encontrado, salto su versión`);
      continue;
    }
    const docxR2Key = `templates/${v.code}/v1/${v.docxFile}`;
    const existing = await prisma.templateVersion.findUnique({
      where: { templateId_version: { templateId: template.id, version: 1 } },
    });
    if (existing) {
      await prisma.templateVersion.update({
        where: { id: existing.id },
        data: {
          docxR2Key,
          fieldsSchema: v.fieldsSchema as unknown as Prisma.InputJsonValue,
          changelog: v.changelog,
        },
      });
    } else {
      await prisma.templateVersion.create({
        data: {
          templateId: template.id,
          version: 1,
          docxR2Key,
          fieldsSchema: v.fieldsSchema as unknown as Prisma.InputJsonValue,
          changelog: v.changelog,
        },
      });
    }
  }
  console.log(`✓ ${MVP_VERSIONS.length} template_versions v1 (MVP)`);
}

async function seedManualChunks(): Promise<void> {
  // Idempotente: se re-siembra el corpus completo de la versión vigente del manual.
  // Los vectores usan el embedding léxico offline (mismo espacio que las consultas por
  // defecto). Si se configura un modelo de embeddings real, reindexar con /manual/reindex.
  await prisma.$executeRawUnsafe(`DELETE FROM manual_chunks WHERE manual_version = $1`, MANUAL_VERSION);
  for (const c of MANUAL_CHUNKS) {
    const embeddable = `${c.section}. ${c.content}`;
    const literal = toVectorLiteral(embedText(embeddable));
    await prisma.$executeRawUnsafe(
      `INSERT INTO manual_chunks (chapter, section, page, content, embedding, manual_version)
       VALUES ($1, $2, $3, $4, $5::vector, $6)`,
      c.chapter,
      c.section,
      c.page,
      c.content,
      literal,
      MANUAL_VERSION,
    );
  }
  console.log(`✓ ${MANUAL_CHUNKS.length} fragmentos del manual (${MANUAL_VERSION})`);
}

async function main(): Promise<void> {
  console.log('Sembrando datos DOCPOL...');
  await seedPlans();
  await seedTemplates();
  await seedMvpVersions();
  await seedManualChunks();
  console.log('Seed completado.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
