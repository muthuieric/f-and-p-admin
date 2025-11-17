/*
  Warnings:

  - Made the column `clerkId` on table `Driver` required. This step will fail if there are existing NULL values in that column.

*/
-- DropIndex
DROP INDEX "Driver_phone_key";

-- AlterTable
ALTER TABLE "Driver" ALTER COLUMN "clerkId" SET NOT NULL;
