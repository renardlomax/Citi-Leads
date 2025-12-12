-- CreateTable
CREATE TABLE "Lead" (
    "id" SERIAL NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "businessName" TEXT NOT NULL,
    "filingDate" TIMESTAMP(3) NOT NULL,
    "entityType" TEXT,
    "status" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "zip" TEXT,
    "website" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "aiScore" INTEGER,
    "source" TEXT,
    "test" TEXT,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Lead_city_filingDate_idx" ON "Lead"("city", "filingDate");
