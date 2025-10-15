import { PrismaClient } from '@prisma/client';
import { BookingStats, BookingStatus } from '../types/bookings';

const prisma = new PrismaClient();

/**
 * Check if two time ranges overlap
 */
export function doTimeRangesOverlap(
  start1: Date,
  end1: Date,
  start2: Date,
  end2: Date
): boolean {
  return start1 < end2 && start2 < end1;
}

/**
 * Get booking statistics for a specific time slot
 */
export async function getBookingStats(
  resourceId: string,
  startTime: Date,
  endTime: Date
): Promise<BookingStats> {
  // Get resource capacity
  const resource = await prisma.resource.findUnique({
    where: { id: resourceId },
    select: { capacity: true },
  });

  if (!resource) {
    throw new Error('Resource not found');
  }

  // Count confirmed bookings that overlap with the requested time slot
  const confirmedBookings = await prisma.booking.findMany({
    where: {
      resourceId,
      status: 'CONFIRMED',
      OR: [
        {
          AND: [
            { startTime: { lte: startTime } },
            { endTime: { gt: startTime } },
          ],
        },
        {
          AND: [{ startTime: { lt: endTime } }, { endTime: { gte: endTime } }],
        },
        {
          AND: [
            { startTime: { gte: startTime } },
            { endTime: { lte: endTime } },
          ],
        },
      ],
    },
  });

  // Count waitlisted bookings for the exact time slot
  const waitlistedBookings = await prisma.booking.findMany({
    where: {
      resourceId,
      status: 'WAITLISTED',
      startTime,
      endTime,
    },
    orderBy: {
      waitlistPosition: 'asc',
    },
  });

  const confirmedCount = confirmedBookings.length;
  const waitlistCount = waitlistedBookings.length;
  const availableCapacity = Math.max(0, resource.capacity - confirmedCount);

  return {
    confirmedCount,
    waitlistCount,
    availableCapacity,
  };
}

/**
 * Get the next waitlist position for a time slot
 */
export async function getNextWaitlistPosition(
  resourceId: string,
  startTime: Date,
  endTime: Date
): Promise<number> {
  const maxPosition = await prisma.booking.findFirst({
    where: {
      resourceId,
      status: 'WAITLISTED',
      startTime,
      endTime,
    },
    orderBy: {
      waitlistPosition: 'desc',
    },
    select: {
      waitlistPosition: true,
    },
  });

  return maxPosition?.waitlistPosition ? maxPosition.waitlistPosition + 1 : 1;
}

/**
 * Check if a user already has a booking for the same time slot
 */
export async function hasUserBookedSlot(
  userId: string,
  resourceId: string,
  startTime: Date,
  endTime: Date
): Promise<boolean> {
  const existingBooking = await prisma.booking.findFirst({
    where: {
      userId,
      resourceId,
      startTime,
      endTime,
      status: {
        in: ['CONFIRMED', 'WAITLISTED'],
      },
    },
  });

  return !!existingBooking;
}

/**
 * Promote the first waitlisted user to confirmed for a specific time slot
 */
export async function promoteFromWaitlist(
  resourceId: string,
  startTime: Date,
  endTime: Date
): Promise<{
  id: string;
  userId: string;
  resourceId: string;
  startTime: Date;
  endTime: Date;
  status: BookingStatus;
  waitlistPosition: number | null;
  createdAt: Date;
  updatedAt: Date;
  user: { id: string; name: string; email: string };
  resource: { id: string; name: string; capacity: number };
  previousWaitlistPosition: number;
} | null> {
  // Find the first person in the waitlist
  const waitlistedBooking = await prisma.booking.findFirst({
    where: {
      resourceId,
      status: 'WAITLISTED',
      startTime,
      endTime,
    },
    orderBy: {
      waitlistPosition: 'asc',
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      resource: {
        select: {
          id: true,
          name: true,
          capacity: true,
        },
      },
    },
  });

  if (!waitlistedBooking) {
    return null; // No one in waitlist
  }

  const previousPosition = waitlistedBooking.waitlistPosition!;

  // Update their status to CONFIRMED
  const promoted = await prisma.booking.update({
    where: { id: waitlistedBooking.id },
    data: {
      status: 'CONFIRMED',
      waitlistPosition: null,
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      resource: {
        select: {
          id: true,
          name: true,
          capacity: true,
        },
      },
    },
  });

  // Reorder remaining waitlist positions
  const remainingWaitlist = await prisma.booking.findMany({
    where: {
      resourceId,
      status: 'WAITLISTED',
      startTime,
      endTime,
      waitlistPosition: {
        gt: previousPosition,
      },
    },
    orderBy: {
      waitlistPosition: 'asc',
    },
  });

  // Update positions for remaining waitlisted users
  for (let i = 0; i < remainingWaitlist.length; i++) {
    await prisma.booking.update({
      where: { id: remainingWaitlist[i].id },
      data: { waitlistPosition: i + 1 },
    });
  }

  return {
    ...promoted,
    previousWaitlistPosition: previousPosition,
  };
}

/**
 * Validate that booking time is a valid 2-hour slot
 */
export function isValid2HourSlot(startTime: Date, endTime: Date): boolean {
  const durationMs = endTime.getTime() - startTime.getTime();
  const durationMinutes = durationMs / (1000 * 60);
  return durationMinutes === 120; // Exactly 2 hours
}

/**
 * Validate that booking time is in the future
 */
export function isBookingInFuture(startTime: Date): boolean {
  return startTime > new Date();
}
