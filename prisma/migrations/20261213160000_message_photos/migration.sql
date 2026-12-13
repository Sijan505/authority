-- CreateTable
CREATE TABLE "message_photos" (
    "id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "data_small" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,

    CONSTRAINT "message_photos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group_message_photos" (
    "id" TEXT NOT NULL,
    "group_message_id" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "data_small" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,

    CONSTRAINT "group_message_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "message_photos_message_id_key" ON "message_photos"("message_id");

-- CreateIndex
CREATE UNIQUE INDEX "group_message_photos_group_message_id_key" ON "group_message_photos"("group_message_id");

-- AddForeignKey
ALTER TABLE "message_photos" ADD CONSTRAINT "message_photos_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_message_photos" ADD CONSTRAINT "group_message_photos_group_message_id_fkey" FOREIGN KEY ("group_message_id") REFERENCES "group_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
