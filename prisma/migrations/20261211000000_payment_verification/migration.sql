ALTER TABLE "SubscriptionPayment"
  ADD COLUMN "paymentMethod" TEXT NOT NULL DEFAULT 'MANUAL_BANK_TRANSFER',
  ADD COLUMN "customerConfirmedAt" TIMESTAMP(3),
  ADD COLUMN "providerReference" TEXT;
CREATE UNIQUE INDEX "SubscriptionPayment_providerReference_key"
  ON "SubscriptionPayment"("providerReference");
