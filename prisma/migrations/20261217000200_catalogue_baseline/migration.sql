-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "ProductAvailabilityStatus" AS ENUM ('COMING_SOON', 'IN_STOCK', 'OUT_OF_STOCK');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'INTERESTED', 'NOT_INTERESTED', 'WAITLISTED', 'CONVERTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "LeadLikedConcept" AS ENUM ('YES', 'MAYBE', 'NO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "LeadWouldRecommend" AS ENUM ('YES', 'MAYBE', 'NO');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "LeadWillingToPayRange" AS ENUM ('PRICE_999_1299', 'PRICE_1299_1599', 'PRICE_1599_1999', 'PRICE_1999_PLUS');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "availabilityStatus" "ProductAvailabilityStatus" NOT NULL DEFAULT 'IN_STOCK';

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProductInterestLead" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "city" TEXT,
    "likedConcept" "LeadLikedConcept" NOT NULL,
    "willingToPayRange" "LeadWillingToPayRange" NOT NULL,
    "wouldRecommend" "LeadWouldRecommend" NOT NULL,
    "comment" TEXT,
    "status" "LeadStatus" NOT NULL DEFAULT 'NEW',
    "adminNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductInterestLead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProductInterestLead_productId_status_idx" ON "ProductInterestLead"("productId", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProductInterestLead_createdAt_idx" ON "ProductInterestLead"("createdAt");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "ProductInterestLead" ADD CONSTRAINT "ProductInterestLead_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
