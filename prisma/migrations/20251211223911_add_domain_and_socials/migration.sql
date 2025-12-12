/*
  Warnings:

  - You are about to drop the column `test` on the `Lead` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Lead" DROP COLUMN "test",
ADD COLUMN     "domain" TEXT;
