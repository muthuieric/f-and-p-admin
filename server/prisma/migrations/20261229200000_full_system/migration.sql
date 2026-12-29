-- Only adds columns, one table and one index, so the running API keeps working.

-- AlterTable: photo proof
ALTER TABLE "Shipment" ADD COLUMN "photoUrl" TEXT, ADD COLUMN "receivedBy" TEXT;

-- AlterTable: asking M-Pesa about prompts it never answered
ALTER TABLE "Payment" ADD COLUMN "checks" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "checkedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex: lets old positions be deleted quickly
CREATE INDEX "Location_createdAt_idx" ON "Location"("createdAt");
