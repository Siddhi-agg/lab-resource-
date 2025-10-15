import { getSocketIO } from '../socket/socketServer';
import {
  SocketEvents,
  SocketRooms,
  BookingCreatedPayload,
  BookingCancelledPayload,
  WaitlistPromotedPayload,
  SlotUpdatedPayload,
  getSlotKey,
} from '../types/socket';
import { BookingWithDetails } from '../types/bookings';

export class SocketService {
  /**
   * Emit a booking created event
   */
  static emitBookingCreated(booking: BookingWithDetails): void {
    try {
      const io = getSocketIO();
      const slotKey = getSlotKey(
        booking.resourceId,
        booking.startTime,
        booking.endTime
      );

      const payload: BookingCreatedPayload = {
        booking,
        resourceId: booking.resourceId.toString(),
        userId: booking.userId.toString(),
        slotKey,
      };

      // Emit to specific rooms
      io.to(SocketRooms.user(booking.userId)).emit(
        SocketEvents.BOOKING_CREATED,
        payload
      );
      io.to(SocketRooms.resource(booking.resourceId)).emit(
        SocketEvents.BOOKING_CREATED,
        payload
      );
      io.to(
        SocketRooms.slot(booking.resourceId, booking.startTime, booking.endTime)
      ).emit(SocketEvents.BOOKING_CREATED, payload);

      console.log(`Emitted booking created event for booking ${booking.id}`);
    } catch (error) {
      console.error('Error emitting booking created event:', error);
    }
  }

  /**
   * Emit a booking cancelled event
   */
  static emitBookingCancelled(
    bookingId: string,
    resourceId: string,
    userId: string,
    startTime: Date,
    endTime: Date
  ): void {
    try {
      const io = getSocketIO();
      const slotKey = getSlotKey(resourceId, startTime, endTime);

      const payload: BookingCancelledPayload = {
        bookingId: bookingId.toString(),
        resourceId: resourceId.toString(),
        userId: userId.toString(),
        slotKey,
      };

      // Emit to specific rooms
      io.to(SocketRooms.user(userId)).emit(
        SocketEvents.BOOKING_CANCELLED,
        payload
      );
      io.to(SocketRooms.resource(resourceId)).emit(
        SocketEvents.BOOKING_CANCELLED,
        payload
      );
      io.to(SocketRooms.slot(resourceId, startTime, endTime)).emit(
        SocketEvents.BOOKING_CANCELLED,
        payload
      );

      console.log(`Emitted booking cancelled event for booking ${bookingId}`);
    } catch (error) {
      console.error('Error emitting booking cancelled event:', error);
    }
  }

  /**
   * Emit a waitlist promoted event
   */
  static emitWaitlistPromoted(
    booking: BookingWithDetails,
    previousPosition: number
  ): void {
    try {
      const io = getSocketIO();
      const slotKey = getSlotKey(
        booking.resourceId,
        booking.startTime,
        booking.endTime
      );

      const payload: WaitlistPromotedPayload = {
        booking,
        resourceId: booking.resourceId.toString(),
        userId: booking.userId.toString(),
        slotKey,
        previousPosition,
      };

      // Emit to specific rooms
      io.to(SocketRooms.user(booking.userId)).emit(
        SocketEvents.WAITLIST_PROMOTED,
        payload
      );
      io.to(SocketRooms.resource(booking.resourceId)).emit(
        SocketEvents.WAITLIST_PROMOTED,
        payload
      );
      io.to(
        SocketRooms.slot(booking.resourceId, booking.startTime, booking.endTime)
      ).emit(SocketEvents.WAITLIST_PROMOTED, payload);

      console.log(
        `Emitted waitlist promoted event for booking ${booking.id} (user ${booking.userId})`
      );
    } catch (error) {
      console.error('Error emitting waitlist promoted event:', error);
    }
  }

  /**
   * Emit a slot updated event with current stats
   */
  static emitSlotUpdated(
    resourceId: string,
    startTime: Date,
    endTime: Date,
    confirmedCount: number,
    waitlistCount: number,
    capacity: number
  ): void {
    try {
      const io = getSocketIO();
      const slotKey = getSlotKey(resourceId, startTime, endTime);

      const payload: SlotUpdatedPayload = {
        resourceId: resourceId.toString(),
        slotKey,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        confirmedCount,
        waitlistCount,
        availableCapacity: capacity - confirmedCount,
      };

      // Emit to resource and slot rooms
      io.to(SocketRooms.resource(resourceId)).emit(
        SocketEvents.SLOT_UPDATED,
        payload
      );
      io.to(SocketRooms.slot(resourceId, startTime, endTime)).emit(
        SocketEvents.SLOT_UPDATED,
        payload
      );

      console.log(`Emitted slot updated event for slot ${slotKey}`);
    } catch (error) {
      console.error('Error emitting slot updated event:', error);
    }
  }
}
