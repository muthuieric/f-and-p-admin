-- Only adds columns, tables and indexes, so the running API keeps working.

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN "accountEnabled" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "accountLimit" INTEGER;

-- AlterTable
ALTER TABLE "Shipment"
  ADD COLUMN "pickupFrom" TIMESTAMP(3), ADD COLUMN "pickupTo" TIMESTAMP(3),
  ADD COLUMN "deliverFrom" TIMESTAMP(3), ADD COLUMN "deliverTo" TIMESTAMP(3),
  ADD COLUMN "failedFrom" TEXT, ADD COLUMN "retries" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "returnOfId" TEXT,
  ADD COLUMN "pinnedByReceiver" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "goodsAmount" INTEGER, ADD COLUMN "goodsStatus" TEXT NOT NULL DEFAULT 'None',
  ADD COLUMN "goodsReceipt" TEXT, ADD COLUMN "goodsPaidAt" TIMESTAMP(3), ADD COLUMN "payoutId" TEXT,
  ADD COLUMN "declaredValue" INTEGER, ADD COLUMN "reference" TEXT, ADD COLUMN "invoiceId" TEXT,
  ADD COLUMN "riderPay" INTEGER, ADD COLUMN "rating" INTEGER, ADD COLUMN "ratingComment" TEXT, ADD COLUMN "ratedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "purpose" TEXT NOT NULL DEFAULT 'fee', ADD COLUMN "goodsPart" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "SavedAddress" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedAddress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payout" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "fees" INTEGER NOT NULL,
    "count" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "count" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Unpaid',
    "reference" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Claim" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Open',
    "approvedAmount" INTEGER,
    "reply" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "Claim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApiKey" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hint" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApiKey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Customer_createdAt_id_idx" ON "Customer"("createdAt", "id");
CREATE UNIQUE INDEX "Shipment_returnOfId_key" ON "Shipment"("returnOfId");
CREATE INDEX "Shipment_payoutId_idx" ON "Shipment"("payoutId");
CREATE INDEX "Shipment_invoiceId_idx" ON "Shipment"("invoiceId");
CREATE INDEX "Shipment_driverId_deliveredAt_idx" ON "Shipment"("driverId", "deliveredAt");
CREATE INDEX "SavedAddress_customerId_createdAt_id_idx" ON "SavedAddress"("customerId", "createdAt", "id");
CREATE INDEX "Payout_createdAt_id_idx" ON "Payout"("createdAt", "id");
CREATE INDEX "Payout_customerId_createdAt_id_idx" ON "Payout"("customerId", "createdAt", "id");
CREATE UNIQUE INDEX "Invoice_number_key" ON "Invoice"("number");
CREATE UNIQUE INDEX "Invoice_customerId_month_key" ON "Invoice"("customerId", "month");
CREATE INDEX "Invoice_createdAt_id_idx" ON "Invoice"("createdAt", "id");
CREATE UNIQUE INDEX "Claim_shipmentId_key" ON "Claim"("shipmentId");
CREATE INDEX "Claim_createdAt_id_idx" ON "Claim"("createdAt", "id");
CREATE UNIQUE INDEX "ApiKey_hash_key" ON "ApiKey"("hash");
CREATE INDEX "ApiKey_customerId_idx" ON "ApiKey"("customerId");

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_returnOfId_fkey" FOREIGN KEY ("returnOfId") REFERENCES "Shipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SavedAddress" ADD CONSTRAINT "SavedAddress_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
