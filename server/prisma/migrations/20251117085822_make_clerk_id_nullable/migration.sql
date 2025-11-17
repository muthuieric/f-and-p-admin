/*
  Warnings:

  - A unique constraint covering the columns `[clerkId]` on the table `Driver` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Driver" ADD COLUMN     "clerkId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Driver_clerkId_key" ON "Driver"("clerkId");
