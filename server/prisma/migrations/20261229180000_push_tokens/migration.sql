-- Phones that receive job alerts. Adds one table and changes nothing else.

-- CreateTable
CREATE TABLE "PushToken" (
    "token" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PushToken_pkey" PRIMARY KEY ("token")
);

-- CreateIndex
CREATE INDEX "PushToken_driverId_idx" ON "PushToken"("driverId");

-- AddForeignKey
ALTER TABLE "PushToken" ADD CONSTRAINT "PushToken_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE CASCADE ON UPDATE CASCADE;
