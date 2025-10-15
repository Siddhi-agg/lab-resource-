// Use Prisma-generated BookingStatus enum
export type BookingStatus = 'CONFIRMED' | 'WAITLISTED' | 'CANCELLED';

export const BookingStatus = {
  CONFIRMED: 'CONFIRMED' as const,
  WAITLISTED: 'WAITLISTED' as const,
  CANCELLED: 'CANCELLED' as const,
};

export interface Booking {
  id: string;
  userId: string;
  resourceId: string;
  startTime: Date;
  endTime: Date;
  status: BookingStatus;
  waitlistPosition: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingWithDetails extends Booking {
  user?: {
    id: string;
    name: string;
    email: string;
  };
  resource?: {
    id: string;
    name: string;
    capacity: number;
  };
}

export interface CreateBookingRequest {
  resourceId: string;
  startTime: string; // ISO date string
  endTime: string; // ISO date string
}

export interface BookingResponse {
  success: boolean;
  message: string;
  booking?: BookingWithDetails;
  bookings?: BookingWithDetails[];
}

export interface BookingStats {
  confirmedCount: number;
  waitlistCount: number;
  availableCapacity: number;
}
