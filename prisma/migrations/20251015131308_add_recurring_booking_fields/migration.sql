-- AlterTable
ALTER TABLE "bookings" ADD COLUMN     "occurrenceNumber" INTEGER,
ADD COLUMN     "recurringBookingId" TEXT;

-- CreateIndex
CREATE INDEX "bookings_recurringBookingId_idx" ON "bookings"("recurringBookingId");
