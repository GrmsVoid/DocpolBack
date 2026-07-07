-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateEnum
CREATE TYPE "UnitType" AS ENUM ('REGPOL', 'DIVINCRI', 'DEPINCRI', 'COMISARIA', 'OTRA');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('member', 'unit_admin', 'superadmin');

-- CreateEnum
CREATE TYPE "AssetKind" AS ENUM ('logo', 'sello_redondo', 'sello_membrete', 'firma', 'escudo');

-- CreateEnum
CREATE TYPE "CaseStatus" AS ENUM ('open', 'archived');

-- CreateEnum
CREATE TYPE "PartyRole" AS ENUM ('denunciante', 'denunciado', 'testigo', 'agraviado', 'imputado', 'interviniente', 'otro');

-- CreateEnum
CREATE TYPE "TemplateCategory" AS ENUM ('actas', 'investigacion', 'administrativos', 'inteligencia', 'planes_ordenes', 'otros');

-- CreateEnum
CREATE TYPE "Classification" AS ENUM ('comun', 'reservado', 'confidencial');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('draft', 'final');

-- CreateEnum
CREATE TYPE "ExportFormat" AS ENUM ('docx', 'pdf');

-- CreateEnum
CREATE TYPE "PiiType" AS ENUM ('persona', 'dni', 'telefono', 'direccion', 'placa', 'email', 'otro');

-- CreateEnum
CREATE TYPE "TokenSource" AS ENUM ('party', 'ner', 'regex', 'manual');

-- CreateEnum
CREATE TYPE "AiPurpose" AS ENUM ('redaccion', 'sugerencia', 'busqueda', 'revision');

-- CreateEnum
CREATE TYPE "AiRole" AS ENUM ('user', 'assistant', 'system');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('active', 'past_due', 'canceled', 'trialing');

-- CreateEnum
CREATE TYPE "CreditReason" AS ENUM ('monthly_grant', 'topup', 'doc_generation', 'ai_message', 'bundle', 'refund', 'adjust', 'expiry');

-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('subscription', 'topup');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('paid', 'failed', 'refunded', 'pending');

-- CreateEnum
CREATE TYPE "CaseMemberRole" AS ENUM ('editor', 'viewer');

-- CreateEnum
CREATE TYPE "CaseEventKind" AS ENUM ('citacion', 'plazo', 'diligencia', 'otro');

-- CreateEnum
CREATE TYPE "CaseEventStatus" AS ENUM ('pending', 'done', 'missed');

-- CreateTable
CREATE TABLE "units" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(160) NOT NULL,
    "sigla" VARCHAR(80) NOT NULL,
    "parent_id" UUID,
    "type" "UnitType" NOT NULL,
    "address" TEXT,
    "reference" TEXT,
    "district" VARCHAR(80),
    "province" VARCHAR(80),
    "department" VARCHAR(80),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255),
    "google_id" VARCHAR(64),
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(120) NOT NULL,
    "dni_enc" TEXT,
    "cip_enc" TEXT,
    "grade" VARCHAR(40),
    "phone_enc" TEXT,
    "unit_id" UUID,
    "role" "UserRole" NOT NULL DEFAULT 'member',
    "onboarding_done" BOOLEAN NOT NULL DEFAULT false,
    "email_verified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_assets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "kind" "AssetKind" NOT NULL,
    "r2_key" VARCHAR(255) NOT NULL,
    "width_mm" DECIMAL(5,1),
    "height_mm" DECIMAL(5,1),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cases" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "unit_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "crime_type" VARCHAR(160),
    "fiscal_name_enc" TEXT,
    "fiscalia" VARCHAR(200),
    "occurred_at" TIMESTAMPTZ(6),
    "reported_at" TIMESTAMPTZ(6),
    "status" "CaseStatus" NOT NULL DEFAULT 'open',
    "search_vector" tsvector,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_parties" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID NOT NULL,
    "party_role" "PartyRole" NOT NULL,
    "ordinal" SMALLINT NOT NULL DEFAULT 1,
    "full_name_enc" TEXT NOT NULL,
    "dni_enc" TEXT,
    "age" SMALLINT,
    "phone_enc" TEXT,
    "address_enc" TEXT,
    "extra" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "case_parties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "category" "TemplateCategory" NOT NULL,
    "classification" "Classification" NOT NULL DEFAULT 'comun',
    "ai_allowed" BOOLEAN NOT NULL DEFAULT true,
    "min_plan" VARCHAR(20) NOT NULL DEFAULT 'free',
    "manual_page" SMALLINT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "template_id" UUID NOT NULL,
    "version" SMALLINT NOT NULL,
    "docx_r2_key" VARCHAR(255) NOT NULL,
    "fields_schema" JSONB NOT NULL,
    "changelog" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "template_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_counters" (
    "unit_id" UUID NOT NULL,
    "template_code" VARCHAR(10) NOT NULL,
    "year" SMALLINT NOT NULL,
    "last_number" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "document_counters_pkey" PRIMARY KEY ("unit_id","template_code","year")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID,
    "owner_id" UUID NOT NULL,
    "template_version_id" UUID NOT NULL,
    "correlative" VARCHAR(120),
    "number" INTEGER,
    "year" SMALLINT,
    "title" VARCHAR(200) NOT NULL,
    "data_enc" TEXT NOT NULL,
    "body_richtext_enc" TEXT,
    "status" "DocumentStatus" NOT NULL DEFAULT 'draft',
    "finalized_at" TIMESTAMPTZ(6),
    "search_vector" tsvector,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_exports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_id" UUID NOT NULL,
    "format" "ExportFormat" NOT NULL,
    "watermarked" BOOLEAN NOT NULL DEFAULT false,
    "r2_key" VARCHAR(255) NOT NULL,
    "size_bytes" INTEGER,
    "checksum_sha256" CHAR(64),
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_exports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pii_token_maps" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID NOT NULL,
    "token" VARCHAR(40) NOT NULL,
    "pii_type" "PiiType" NOT NULL,
    "value_enc" TEXT NOT NULL,
    "value_hash" CHAR(64) NOT NULL,
    "source" "TokenSource" NOT NULL DEFAULT 'party',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pii_token_maps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "case_id" UUID,
    "document_id" UUID,
    "purpose" "AiPurpose" NOT NULL,
    "model" VARCHAR(80) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "session_id" UUID NOT NULL,
    "role" "AiRole" NOT NULL,
    "content_enc" TEXT NOT NULL,
    "content_tokenized" TEXT,
    "tokens_in" INTEGER,
    "tokens_out" INTEGER,
    "cost_usd" DECIMAL(10,6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "price_pen" DECIMAL(8,2) NOT NULL,
    "monthly_credits" INTEGER NOT NULL,
    "max_active_cases" INTEGER,
    "watermark" BOOLEAN NOT NULL DEFAULT false,
    "allowed_formats" VARCHAR(10)[],
    "features" JSONB NOT NULL DEFAULT '{}',
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "status" "SubscriptionStatus" NOT NULL,
    "culqi_customer_id" VARCHAR(64),
    "culqi_subscription_id" VARCHAR(64),
    "culqi_card_id" VARCHAR(64),
    "current_period_start" TIMESTAMPTZ(6) NOT NULL,
    "current_period_end" TIMESTAMPTZ(6) NOT NULL,
    "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_ledger" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" "CreditReason" NOT NULL,
    "ref_type" VARCHAR(20),
    "ref_id" UUID,
    "balance_after" INTEGER NOT NULL,
    "expires_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "culqi_charge_id" VARCHAR(64),
    "amount_pen" DECIMAL(8,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'PEN',
    "kind" "PaymentKind" NOT NULL,
    "status" "PaymentStatus" NOT NULL,
    "raw_webhook" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "user_id" UUID,
    "unit_id" UUID,
    "action" VARCHAR(50) NOT NULL,
    "resource_type" VARCHAR(30),
    "resource_id" UUID,
    "ip" INET,
    "user_agent" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_members" (
    "case_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "member_role" "CaseMemberRole" NOT NULL DEFAULT 'viewer',
    "invited_by" UUID NOT NULL,
    "accepted_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_members_pkey" PRIMARY KEY ("case_id","user_id")
);

-- CreateTable
CREATE TABLE "case_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID NOT NULL,
    "document_id" UUID,
    "user_id" UUID NOT NULL,
    "kind" "CaseEventKind" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "due_at" TIMESTAMPTZ(6) NOT NULL,
    "remind_minutes_before" INTEGER[] DEFAULT ARRAY[1440, 60]::INTEGER[],
    "status" "CaseEventStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "case_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interview_guides" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "crime_type" VARCHAR(160) NOT NULL,
    "version" SMALLINT NOT NULL DEFAULT 1,
    "questions" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "interview_guides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "manual_chunks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "chapter" VARCHAR(120),
    "section" VARCHAR(160),
    "page" SMALLINT NOT NULL,
    "content" TEXT NOT NULL,
    "embedding" vector(1024) NOT NULL,
    "manual_version" VARCHAR(40) NOT NULL DEFAULT 'RD-776-2016',

    CONSTRAINT "manual_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_google_id_key" ON "users"("google_id");

-- CreateIndex
CREATE INDEX "cases_owner_id_idx" ON "cases"("owner_id");

-- CreateIndex
CREATE INDEX "cases_search_vector_idx" ON "cases" USING GIN ("search_vector");

-- CreateIndex
CREATE UNIQUE INDEX "case_parties_case_id_party_role_ordinal_key" ON "case_parties"("case_id", "party_role", "ordinal");

-- CreateIndex
CREATE UNIQUE INDEX "templates_code_key" ON "templates"("code");

-- CreateIndex
CREATE UNIQUE INDEX "template_versions_template_id_version_key" ON "template_versions"("template_id", "version");

-- CreateIndex
CREATE INDEX "documents_case_id_idx" ON "documents"("case_id");

-- CreateIndex
CREATE INDEX "documents_owner_id_created_at_idx" ON "documents"("owner_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "documents_search_vector_idx" ON "documents" USING GIN ("search_vector");

-- CreateIndex
CREATE UNIQUE INDEX "pii_token_maps_case_id_token_key" ON "pii_token_maps"("case_id", "token");

-- CreateIndex
CREATE UNIQUE INDEX "pii_token_maps_case_id_value_hash_key" ON "pii_token_maps"("case_id", "value_hash");

-- CreateIndex
CREATE UNIQUE INDEX "plans_code_key" ON "plans"("code");

-- CreateIndex
CREATE INDEX "credit_ledger_user_id_created_at_idx" ON "credit_ledger"("user_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "payments_culqi_charge_id_key" ON "payments"("culqi_charge_id");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_created_at_idx" ON "audit_logs"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "case_events_user_id_due_at_idx" ON "case_events"("user_id", "due_at");

-- CreateIndex
CREATE UNIQUE INDEX "interview_guides_crime_type_version_key" ON "interview_guides"("crime_type", "version");

-- AddForeignKey
ALTER TABLE "units" ADD CONSTRAINT "units_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_assets" ADD CONSTRAINT "user_assets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_parties" ADD CONSTRAINT "case_parties_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_versions" ADD CONSTRAINT "template_versions_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_counters" ADD CONSTRAINT "document_counters_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_template_version_id_fkey" FOREIGN KEY ("template_version_id") REFERENCES "template_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_exports" ADD CONSTRAINT "document_exports_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pii_token_maps" ADD CONSTRAINT "pii_token_maps_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_sessions" ADD CONSTRAINT "ai_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_sessions" ADD CONSTRAINT "ai_sessions_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_sessions" ADD CONSTRAINT "ai_sessions_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "ai_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_members" ADD CONSTRAINT "case_members_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_members" ADD CONSTRAINT "case_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_members" ADD CONSTRAINT "case_members_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_events" ADD CONSTRAINT "case_events_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_events" ADD CONSTRAINT "case_events_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_events" ADD CONSTRAINT "case_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
