/*
  Warnings:

  - A unique constraint covering the columns `[userId,subQueueCode]` on the table `Subscription` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "Subscription_userId_label_key";

-- AlterTable
ALTER TABLE "Subscription" ALTER COLUMN "city" DROP NOT NULL,
ALTER COLUMN "street" DROP NOT NULL,
ALTER COLUMN "house" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_userId_subQueueCode_key" ON "Subscription"("userId", "subQueueCode");
