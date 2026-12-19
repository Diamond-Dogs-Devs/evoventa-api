-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "priceListId" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "priceListId" TEXT;

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "employeeNumber" DROP NOT NULL;

-- CreateTable
CREATE TABLE "PriceList" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PriceList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductPrice" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "priceListId" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductPrice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PriceList_businessId_isActive_idx" ON "PriceList"("businessId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PriceList_businessId_name_key" ON "PriceList"("businessId", "name");

-- CreateIndex
CREATE INDEX "ProductPrice_priceListId_idx" ON "ProductPrice"("priceListId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductPrice_productId_priceListId_key" ON "ProductPrice"("productId", "priceListId");

-- AddForeignKey
ALTER TABLE "PriceList" ADD CONSTRAINT "PriceList_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductPrice" ADD CONSTRAINT "ProductPrice_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductPrice" ADD CONSTRAINT "ProductPrice_priceListId_fkey" FOREIGN KEY ("priceListId") REFERENCES "PriceList"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_priceListId_fkey" FOREIGN KEY ("priceListId") REFERENCES "PriceList"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_priceListId_fkey" FOREIGN KEY ("priceListId") REFERENCES "PriceList"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill: every existing business gets a default list ("Lista 1")
-- and every product keeps its current salePrice as that list's price.
INSERT INTO "PriceList" ("id", "businessId", "name", "isDefault", "isActive", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, "id", 'Lista 1', true, true, NOW(), NOW()
FROM "Business";

INSERT INTO "ProductPrice" ("id", "productId", "priceListId", "price", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, p."id", pl."id", p."salePrice", NOW(), NOW()
FROM "Product" p
JOIN "PriceList" pl ON pl."businessId" = p."businessId" AND pl."isDefault" = true;
