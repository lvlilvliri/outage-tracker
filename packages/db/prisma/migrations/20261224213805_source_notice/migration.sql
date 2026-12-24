-- CreateTable
CREATE TABLE "SourceNotice" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "text" TEXT,
    "isEmergency" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SourceNotice_pkey" PRIMARY KEY ("id")
);
