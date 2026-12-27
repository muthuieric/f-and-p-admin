-- Additive only: no table or column is dropped.
-- The payment columns on "Shipment" were previously applied with `prisma db push`
-- and never written to a migration. IF NOT EXISTS makes this file safe on both a
-- fresh database and one that already has them.
-- The two dropped indexes are replaced by wider ones that start with the same column.

-- DropIndex
DROP INDEX IF EXISTS "Shipment_customerId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Shipment_driverId_idx";

-- AlterTable
ALTER TABLE "Driver" ADD COLUMN IF NOT EXISTS "lastHeading" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "lastLat" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "lastLng" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "lastLocationAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Location" ADD COLUMN IF NOT EXISTS "accuracy" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "heading" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "recordedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "speed" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Shipment" ADD COLUMN IF NOT EXISTS "acceptedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "amountDue" DECIMAL(65,30),
ADD COLUMN IF NOT EXISTS "amountPaid" DECIMAL(65,30),
ADD COLUMN IF NOT EXISTS "arrivedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "checkoutRequestId" TEXT,
ADD COLUMN IF NOT EXISTS "deliveredAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "destLat" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "destLng" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "failureReason" TEXT,
ADD COLUMN IF NOT EXISTS "mpesaPhoneNumber" TEXT,
ADD COLUMN IF NOT EXISTS "mpesaReceipt" TEXT,
ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "paymentPromptAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "paymentStatus" TEXT NOT NULL DEFAULT 'Pending',
ADD COLUMN IF NOT EXISTS "pickupLat" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "pickupLng" DOUBLE PRECISION,
ADD COLUMN IF NOT EXISTS "podMethod" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "Payment" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT,
    "trackingNumber" TEXT NOT NULL,
    "checkoutRequestId" TEXT NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "phoneNumber" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "mpesaReceipt" TEXT,
    "amountPaid" DECIMAL(65,30),
    "resultCode" INTEGER,
    "resultDesc" TEXT,
    "initiatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "actorRole" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "metadata" JSONB,
    "correlationId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "IdempotencyKey" (
    "id" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "statusCode" INTEGER,
    "responseBody" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdempotencyKey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_checkoutRequestId_key" ON "Payment"("checkoutRequestId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Payment_createdAt_id_idx" ON "Payment"("createdAt", "id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Payment_status_createdAt_id_idx" ON "Payment"("status", "createdAt", "id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Payment_shipmentId_idx" ON "Payment"("shipmentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_id_idx" ON "AuditLog"("createdAt", "id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuditLog_entityType_entityId_createdAt_id_idx" ON "AuditLog"("entityType", "entityId", "createdAt", "id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "IdempotencyKey_createdAt_idx" ON "IdempotencyKey"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "IdempotencyKey_scope_key_key" ON "IdempotencyKey"("scope", "key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Driver_createdAt_id_idx" ON "Driver"("createdAt", "id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Route_createdAt_id_idx" ON "Route"("createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Shipment_checkoutRequestId_key" ON "Shipment"("checkoutRequestId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Shipment_createdAt_id_idx" ON "Shipment"("createdAt", "id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Shipment_status_createdAt_id_idx" ON "Shipment"("status", "createdAt", "id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Shipment_driverId_createdAt_id_idx" ON "Shipment"("driverId", "createdAt", "id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Shipment_customerId_createdAt_id_idx" ON "Shipment"("customerId", "createdAt", "id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Vehicle_createdAt_id_idx" ON "Vehicle"("createdAt", "id");

-- AddForeignKey
ALTER TABLE "Payment" DROP CONSTRAINT IF EXISTS "Payment_shipmentId_fkey";
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill: give every existing M-Pesa attempt a Payment row
INSERT INTO "Payment" ("id", "shipmentId", "trackingNumber", "checkoutRequestId", "amount", "phoneNumber", "status", "mpesaReceipt", "amountPaid", "createdAt", "completedAt")
SELECT 'mig_' || s."id", s."id", s."trackingNumber", s."checkoutRequestId", COALESCE(s."amountPaid", 1),
       s."mpesaPhoneNumber",
       CASE WHEN s."paymentStatus" IN ('Paid', 'Failed') THEN s."paymentStatus" ELSE 'Pending' END,
       s."mpesaReceipt", s."amountPaid", s."createdAt", s."paidAt"
FROM "Shipment" s
WHERE s."checkoutRequestId" IS NOT NULL
ON CONFLICT ("checkoutRequestId") DO NOTHING;

-- Best available delivery time for shipments delivered before this column existed
UPDATE "Shipment" SET "deliveredAt" = "updatedAt" WHERE "status" = 'Delivered' AND "deliveredAt" IS NULL;
