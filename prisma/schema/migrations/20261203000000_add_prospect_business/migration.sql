CREATE TYPE "AuthProvider" AS ENUM ('LOCAL', 'GOOGLE');
CREATE TYPE "RegistrationStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED');
CREATE TYPE "RegistrationStep" AS ENUM ('ACCOUNT', 'BUSINESS', 'REVIEW', 'COMPLETED');

CREATE TABLE "Prospect" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT,
    "password" TEXT,
    "firebaseUid" TEXT,
    "authProvider" "AuthProvider" NOT NULL DEFAULT 'LOCAL',
    "imageUrl" TEXT,
    "imagePublicId" TEXT,
    "registrationStatus" "RegistrationStatus" NOT NULL DEFAULT 'PENDING',
    "currentStep" "RegistrationStep" NOT NULL DEFAULT 'ACCOUNT',
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Prospect_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Business" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "address" TEXT,
    "employeeCount" INTEGER NOT NULL DEFAULT 1,
    "prospectId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Business_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Prospect_email_key" ON "Prospect"("email");
CREATE UNIQUE INDEX "Prospect_firebaseUid_key" ON "Prospect"("firebaseUid");
CREATE INDEX "Prospect_email_idx" ON "Prospect"("email");
CREATE INDEX "Prospect_firebaseUid_idx" ON "Prospect"("firebaseUid");
CREATE INDEX "Business_prospectId_idx" ON "Business"("prospectId");

ALTER TABLE "Business" ADD CONSTRAINT "Business_prospectId_fkey"
  FOREIGN KEY ("prospectId") REFERENCES "Prospect"("id") ON DELETE CASCADE ON UPDATE CASCADE;
