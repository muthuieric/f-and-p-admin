-- Only adds columns, so the running API keeps working.
-- AlterTable: the address a receiver's pin is measured from
ALTER TABLE "Shipment" ADD COLUMN "anchorLat" DOUBLE PRECISION, ADD COLUMN "anchorLng" DOUBLE PRECISION;
