-- Keep legacy customers and their order history. Link existing identities only after review.
ALTER TABLE "User"
    ALTER COLUMN "password" DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS "clerkUserId" TEXT,
    ADD COLUMN IF NOT EXISTS "firstName" TEXT,
    ADD COLUMN IF NOT EXISTS "lastName" TEXT,
    ADD COLUMN IF NOT EXISTS "gender" TEXT,
    ADD COLUMN IF NOT EXISTS "addressLine1" TEXT,
    ADD COLUMN IF NOT EXISTS "addressLine2" TEXT,
    ADD COLUMN IF NOT EXISTS "city" TEXT,
    ADD COLUMN IF NOT EXISTS "state" TEXT,
    ADD COLUMN IF NOT EXISTS "country" TEXT,
    ADD COLUMN IF NOT EXISTS "pincode" TEXT,
    ADD COLUMN IF NOT EXISTS "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS "lastSignInAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "disabledAt" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "User_clerkUserId_key" ON "User"("clerkUserId");
