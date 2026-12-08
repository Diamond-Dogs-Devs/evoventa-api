BEGIN;

-- Preserve legacy inventories without assigning unverified ownership.
ALTER TABLE "Inventory" ADD COLUMN "businessId" TEXT;

DROP INDEX "Inventory_code_key";
DROP INDEX "Inventory_isActive_idx";

CREATE UNIQUE INDEX "Inventory_businessId_code_key" ON "Inventory"("businessId", "code");
CREATE INDEX "Inventory_businessId_isActive_idx" ON "Inventory"("businessId", "isActive");

ALTER TABLE "Inventory" ADD CONSTRAINT "Inventory_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
