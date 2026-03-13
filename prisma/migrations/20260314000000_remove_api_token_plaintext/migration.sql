-- Remove persistent plaintext API token storage.
ALTER TABLE "ApiToken" DROP COLUMN "tokenPlaintext";
