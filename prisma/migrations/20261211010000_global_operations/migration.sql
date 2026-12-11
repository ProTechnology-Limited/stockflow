CREATE TABLE "SalePayment" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "saleId" TEXT NOT NULL,
  "amount" DECIMAL(14,2) NOT NULL,
  "receivedAmount" DECIMAL(14,2) NOT NULL,
  "currency" TEXT NOT NULL,
  "exchangeRate" DECIMAL(18,8) NOT NULL DEFAULT 1,
  "paymentMethod" TEXT NOT NULL,
  "reference" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SalePayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Purchase" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "supplierId" TEXT,
  "reference" TEXT NOT NULL,
  "total" DECIMAL(14,2) NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Purchase_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PurchaseItem" (
  "id" TEXT NOT NULL,
  "purchaseId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "unitCost" DECIMAL(14,2) NOT NULL,
  "lineTotal" DECIMAL(14,2) NOT NULL,
  CONSTRAINT "PurchaseItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OfflineOperation" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "operationType" TEXT NOT NULL,
  "resultId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OfflineOperation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Expense" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "description" TEXT,
  "amount" DECIMAL(14,2) NOT NULL,
  "incurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Business" ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'UTC';
UPDATE "Business" SET "timezone" = CASE
  WHEN "currency" = 'NGN' THEN 'Africa/Lagos'
  WHEN "currency" = 'GHS' THEN 'Africa/Accra'
  WHEN "currency" = 'GBP' THEN 'Europe/London'
  WHEN "currency" = 'EUR' THEN 'Europe/Paris'
  WHEN "currency" = 'USD' THEN 'America/New_York'
  ELSE 'UTC'
END;

CREATE UNIQUE INDEX "Purchase_businessId_reference_key" ON "Purchase"("businessId", "reference");
CREATE INDEX "Purchase_businessId_createdAt_idx" ON "Purchase"("businessId", "createdAt");
CREATE INDEX "SalePayment_businessId_createdAt_idx" ON "SalePayment"("businessId", "createdAt");
CREATE INDEX "SalePayment_saleId_createdAt_idx" ON "SalePayment"("saleId", "createdAt");
CREATE UNIQUE INDEX "SalePayment_businessId_reference_key" ON "SalePayment"("businessId", "reference");
CREATE UNIQUE INDEX "OfflineOperation_businessId_clientId_key" ON "OfflineOperation"("businessId", "clientId");
CREATE INDEX "Expense_businessId_incurredAt_idx" ON "Expense"("businessId", "incurredAt");
CREATE INDEX "Expense_businessId_category_incurredAt_idx" ON "Expense"("businessId", "category", "incurredAt");

ALTER TABLE "SalePayment" ADD CONSTRAINT "SalePayment_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SalePayment" ADD CONSTRAINT "SalePayment_saleId_fkey"
  FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_supplierId_fkey"
  FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_purchaseId_fkey"
  FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PurchaseItem" ADD CONSTRAINT "PurchaseItem_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OfflineOperation" ADD CONSTRAINT "OfflineOperation_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "SalePayment" (
  "id", "businessId", "saleId", "amount", "receivedAmount", "currency", "exchangeRate", "paymentMethod", "createdAt"
)
SELECT
  'legacy-' || s."id", s."businessId", s."id", s."total", s."total", b."currency", 1, s."paymentMethod", s."createdAt"
FROM "Sale" s
JOIN "Business" b ON b."id" = s."businessId"
WHERE s."paymentMethod" <> 'CREDIT';
