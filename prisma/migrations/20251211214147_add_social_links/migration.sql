-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "facebookConfidence" INTEGER,
ADD COLUMN     "facebookUrl" TEXT,
ADD COLUMN     "instagramConfidence" INTEGER,
ADD COLUMN     "instagramUrl" TEXT,
ADD COLUMN     "socialCheckedAt" TIMESTAMP(3),
ADD COLUMN     "tiktokConfidence" INTEGER,
ADD COLUMN     "tiktokUrl" TEXT;
