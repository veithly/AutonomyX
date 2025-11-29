-- Add request payload for replay and debugging
ALTER TABLE "Invocation" ADD COLUMN "requestPayload" JSONB;

-- Store on-chain receipt transaction hash for tracing
ALTER TABLE "UsageRecord" ADD COLUMN "onchainReceiptTxHash" TEXT;
