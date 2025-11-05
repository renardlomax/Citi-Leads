/*
  Warnings:

  - A unique constraint covering the columns `[documentNumber]` on the table `Lead` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "public"."Lead_city_filingDate_idx";

-- DropIndex
DROP INDEX "public"."Lead_documentNumber_idx";

-- CreateIndex
CREATE UNIQUE INDEX "Lead_documentNumber_key" ON "Lead"("documentNumber");

-- CreateIndex
CREATE INDEX "Lead_city_state_filingDate_idx" ON "Lead"("city", "state", "filingDate");
