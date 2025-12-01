-- AlterTable
ALTER TABLE "Shipment" ADD COLUMN     "packageType" TEXT,
ADD COLUMN     "paymentMethod" TEXT DEFAULT 'Prepaid',
ADD COLUMN     "pickupAddress" TEXT,
ADD COLUMN     "senderName" TEXT,
ADD COLUMN     "senderPhone" TEXT,
ADD COLUMN     "specialInstructions" TEXT,
ADD COLUMN     "weight" TEXT;
