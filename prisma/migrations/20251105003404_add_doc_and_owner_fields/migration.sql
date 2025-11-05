-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "documentNumber" TEXT,
ADD COLUMN     "ownerName" TEXT,
ADD COLUMN     "ownerRole" TEXT;

-- CreateIndex
CREATE INDEX "Lead_documentNumber_idx" ON "Lead"("documentNumber");
