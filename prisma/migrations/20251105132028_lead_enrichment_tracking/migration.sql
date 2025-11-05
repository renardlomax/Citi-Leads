-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "enrichmentAttempts" INTEGER DEFAULT 0,
ADD COLUMN     "enrichmentConfidence" INTEGER,
ADD COLUMN     "enrichmentProvider" TEXT,
ADD COLUMN     "enrichmentStatus" TEXT,
ADD COLUMN     "lastEnrichedAt" TIMESTAMP(3);
