CREATE TABLE "Brand" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Brand_normalizedName_key" ON "Brand"("normalizedName");

INSERT INTO "Brand" ("id", "name", "normalizedName")
SELECT
    gen_random_uuid()::text,
    "name",
    lower("name")
FROM (
    SELECT DISTINCT ON (lower(trim("brand")))
        trim("brand") AS "name"
    FROM "Product"
    WHERE trim("brand") <> ''
    ORDER BY lower(trim("brand")), trim("brand")
) AS existing_brands;
