-- Two-step sign-in for admins
CREATE TABLE "TwoStep" (
    "userId" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "confirmedAt" TIMESTAMP(3),
    "lastCounter" INTEGER NOT NULL DEFAULT 0,
    "recoveryCodes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TwoStep_pkey" PRIMARY KEY ("userId")
);
CREATE TABLE "TwoStepSession" (
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TwoStepSession_pkey" PRIMARY KEY ("sessionId"),
    CONSTRAINT "TwoStepSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "TwoStep"("userId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "TwoStepSession_userId_idx" ON "TwoStepSession"("userId");
CREATE INDEX "TwoStepSession_expiresAt_idx" ON "TwoStepSession"("expiresAt");

-- Pins that don't match the typed address, and deliveries far from the pin
ALTER TABLE "Shipment" ADD COLUMN "pinIssue" TEXT,
ADD COLUMN "pinIssueKm" DOUBLE PRECISION,
ADD COLUMN "deliveredOffKm" DOUBLE PRECISION;
