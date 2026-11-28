-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN IF NOT EXISTS "preferencias_audio_json" JSONB;
