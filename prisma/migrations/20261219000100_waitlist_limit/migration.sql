CREATE TABLE "WaitlistLimit" (
    "key" TEXT PRIMARY KEY,
    "attempts" INTEGER NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "WaitlistLimit_expiresAt_idx" ON "WaitlistLimit"("expiresAt");
