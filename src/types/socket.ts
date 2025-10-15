import { BookingWithDetails } from './bookings';

// Socket.IO event names
export enum SocketEvents {
  // Client -> Server
  CONNECT = 'connect',
  DISCONNECT = 'disconnect',
  JOIN_RESOURCE = 'join_resource',
  LEAVE_RESOURCE = 'leave_resource',
  JOIN_USER_ROOM = 'join_user_room',

  // Server -> Client
  BOOKING_CREATED = 'booking_created',
  BOOKING_CANCELLED = 'booking_cancelled',
  WAITLIST_PROMOTED = 'waitlist_promoted',
  SLOT_UPDATED = 'slot_updated',
  ERROR = 'error',
}

// Event payloads
export interface BookingCreatedPayload {
  booking: BookingWithDetails;
  resourceId: string;
  userId: string;
  slotKey: string; // Format: "resourceId:startTime:endTime"
}

export interface BookingCancelledPayload {
  bookingId: string;
  resourceId: string;
  userId: string;
  slotKey: string;
}

export interface WaitlistPromotedPayload {
  booking: BookingWithDetails;
  resourceId: string;
  userId: string;
  slotKey: string;
  previousPosition: number;
}

export interface SlotUpdatedPayload {
  resourceId: string;
  slotKey: string;
  startTime: string;
  endTime: string;
  confirmedCount: number;
  waitlistCount: number;
  availableCapacity: number;
}

// Socket.IO room naming conventions
export class SocketRooms {
  static resource(resourceId: number | string): string {
    return `resource:${resourceId}`;
  }

  static slot(
    resourceId: number | string,
    startTime: string | Date,
    endTime: string | Date
  ): string {
    const start =
      typeof startTime === 'string' ? startTime : startTime.toISOString();
    const end = typeof endTime === 'string' ? endTime : endTime.toISOString();
    return `slot:${resourceId}:${start}:${end}`;
  }

  static user(userId: number | string): string {
    return `user:${userId}`;
  }
}

// Helper to generate slot key
export function getSlotKey(
  resourceId: number | string,
  startTime: string | Date,
  endTime: string | Date
): string {
  const start =
    typeof startTime === 'string' ? startTime : startTime.toISOString();
  const end = typeof endTime === 'string' ? endTime : endTime.toISOString();
  return `${resourceId}:${start}:${end}`;
}
