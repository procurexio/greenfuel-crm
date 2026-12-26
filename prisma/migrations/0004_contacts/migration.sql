BEGIN;
-- AlterTable
ALTER TABLE "audit_event" ADD COLUMN     "customer_id" UUID,
ADD COLUMN     "dealer_id" UUID;

-- CreateTable
CREATE TABLE "customer" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "city" TEXT,
    "postal_code" TEXT,
    "state_id" UUID,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "kind" TEXT NOT NULL,

    CONSTRAINT "customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dealer" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "city" TEXT,
    "postal_code" TEXT,
    "state_id" UUID,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "contact" TEXT,
    "plant_id" UUID NOT NULL,

    CONSTRAINT "dealer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_plant" (
    "customer_id" UUID NOT NULL,
    "plant_id" UUID NOT NULL,
    "active" BOOLEAN NOT NULL,

    CONSTRAINT "customer_plant_pkey" PRIMARY KEY ("customer_id","plant_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "customer_code_key" ON "customer"("code");

-- CreateIndex
CREATE INDEX "customer_phone_idx" ON "customer"("phone");

-- CreateIndex
CREATE INDEX "customer_email_idx" ON "customer"("email");

-- CreateIndex
CREATE INDEX "customer_name_id_idx" ON "customer"("name", "id");

-- CreateIndex
CREATE INDEX "customer_state_id_active_idx" ON "customer"("state_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "dealer_code_key" ON "dealer"("code");

-- CreateIndex
CREATE INDEX "dealer_plant_id_active_idx" ON "dealer"("plant_id", "active");

-- CreateIndex
CREATE INDEX "dealer_name_id_idx" ON "dealer"("name", "id");

-- CreateIndex
CREATE INDEX "dealer_state_id_active_idx" ON "dealer"("state_id", "active");

-- CreateIndex
CREATE INDEX "customer_plant_plant_id_active_idx" ON "customer_plant"("plant_id", "active");

-- CreateIndex
CREATE INDEX "audit_event_customer_id_occurred_at_idx" ON "audit_event"("customer_id", "occurred_at");

-- CreateIndex
CREATE INDEX "audit_event_dealer_id_occurred_at_idx" ON "audit_event"("dealer_id", "occurred_at");

-- AddForeignKey
ALTER TABLE "audit_event" ADD CONSTRAINT "audit_event_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "audit_event" ADD CONSTRAINT "audit_event_dealer_id_fkey" FOREIGN KEY ("dealer_id") REFERENCES "dealer"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "customer" ADD CONSTRAINT "customer_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "state"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dealer" ADD CONSTRAINT "dealer_state_id_fkey" FOREIGN KEY ("state_id") REFERENCES "state"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "dealer" ADD CONSTRAINT "dealer_plant_id_fkey" FOREIGN KEY ("plant_id") REFERENCES "plant"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "customer_plant" ADD CONSTRAINT "customer_plant_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "customer_plant" ADD CONSTRAINT "customer_plant_plant_id_fkey" FOREIGN KEY ("plant_id") REFERENCES "plant"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE customer ADD CONSTRAINT customer_valid CHECK (kind IN ('INDIVIDUAL','COMPANY') AND btrim(name) <> '' AND code ~ '^[A-Z0-9][A-Z0-9_-]{0,63}$');
ALTER TABLE dealer ADD CONSTRAINT dealer_valid CHECK (btrim(name) <> '' AND code ~ '^[A-Z0-9][A-Z0-9_-]{0,63}$');
ALTER TABLE audit_event ADD CONSTRAINT contact_subject CHECK (num_nonnulls(customer_id,dealer_id) <= 1);
COMMIT;
