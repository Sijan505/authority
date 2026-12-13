-- CreateTable
CREATE TABLE "concierge_photos" (
    "id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "data_small" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,

    CONSTRAINT "concierge_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "concierge_photos_message_id_key" ON "concierge_photos"("message_id");

-- AddForeignKey
ALTER TABLE "concierge_photos" ADD CONSTRAINT "concierge_photos_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "concierge_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
