CREATE TABLE "IssuedTin" (
    "code" TEXT NOT NULL PRIMARY KEY,
    "serial" TEXT NOT NULL UNIQUE,
    "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "seedType" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "claimedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    CONSTRAINT "IssuedTin_claim_or_revoke" CHECK ("claimedAt" IS NULL OR "revokedAt" IS NULL)
);
CREATE INDEX "IssuedTin_issuedAt_idx" ON "IssuedTin"("issuedAt");
