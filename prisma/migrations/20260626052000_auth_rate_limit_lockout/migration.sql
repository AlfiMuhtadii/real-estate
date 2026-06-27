-- CreateEnum
CREATE TYPE "login_attempt_outcome" AS ENUM ('success', 'failed', 'rate_limited', 'locked');

-- CreateTable
CREATE TABLE "login_rate_limit_buckets" (
    "id" UUID NOT NULL,
    "scope" VARCHAR(80) NOT NULL,
    "identifier_hash" VARCHAR(64) NOT NULL,
    "route" VARCHAR(160) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "reset_at" TIMESTAMP(3) NOT NULL,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "login_rate_limit_buckets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_lockouts" (
    "email_hash" VARCHAR(64) NOT NULL,
    "failure_count" INTEGER NOT NULL DEFAULT 0,
    "window_started_at" TIMESTAMP(3) NOT NULL,
    "locked_until" TIMESTAMP(3),
    "last_failed_at" TIMESTAMP(3),
    "last_success_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_lockouts_pkey" PRIMARY KEY ("email_hash")
);

-- CreateTable
CREATE TABLE "login_attempts" (
    "id" UUID NOT NULL,
    "email_hash" VARCHAR(64),
    "tenant_slug" VARCHAR(120),
    "user_id" UUID,
    "tenant_id" UUID,
    "identifier_hash" VARCHAR(64) NOT NULL,
    "route" VARCHAR(160) NOT NULL,
    "outcome" "login_attempt_outcome" NOT NULL,
    "failure_reason" VARCHAR(80),
    "request_id" VARCHAR(128),
    "user_agent_hash" VARCHAR(64),
    "locked_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "login_rate_limit_buckets_scope_identifier_hash_route_key" ON "login_rate_limit_buckets"("scope", "identifier_hash", "route");

-- CreateIndex
CREATE INDEX "login_rate_limit_buckets_reset_at_idx" ON "login_rate_limit_buckets"("reset_at");

-- CreateIndex
CREATE INDEX "account_lockouts_locked_until_idx" ON "account_lockouts"("locked_until");

-- CreateIndex
CREATE INDEX "login_attempts_email_hash_created_at_idx" ON "login_attempts"("email_hash", "created_at");

-- CreateIndex
CREATE INDEX "login_attempts_identifier_hash_route_created_at_idx" ON "login_attempts"("identifier_hash", "route", "created_at");

-- CreateIndex
CREATE INDEX "login_attempts_tenant_id_created_at_idx" ON "login_attempts"("tenant_id", "created_at");

-- CreateIndex
CREATE INDEX "login_attempts_outcome_created_at_idx" ON "login_attempts"("outcome", "created_at");

-- AddForeignKey
ALTER TABLE "login_attempts" ADD CONSTRAINT "login_attempts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "login_attempts" ADD CONSTRAINT "login_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
