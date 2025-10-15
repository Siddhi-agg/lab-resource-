import { Router, Request, Response } from 'express';
import { PrismaClient, Prisma } from '@prisma/client';
import {
  CreateBookingRequest,
  BookingResponse,
  BookingStatus,
} from '../types/bookings';
import { AppError, asyncHandler } from '../utils/errorHandler';
import { authenticateJWT } from '../middleware/auth';
import { AuthRequest } from '../types';
import {
  getBookingStats,
  getNextWaitlistPosition,
  hasUserBookedSlot,
  promoteFromWaitlist,
  isValid2HourSlot,
  isBookingInFuture,
} from '../utils/bookingHelpers';
import { SocketService } from '../services/socketService';
import { EmailService } from '../services/emailService';

const router = Router();
const prisma = new PrismaClient();

// POST /api/bookings - Create a new booking
router.post(
  '/',
  authenticateJWT,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { resourceId, startTime, endTime }: CreateBookingRequest = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Validation
    if (!resourceId || !startTime || !endTime) {
      throw new AppError(
        'resourceId, startTime, and endTime are required',
        400
      );
    }

    // Parse dates
    const startDate = new Date(startTime);
    const endDate = new Date(endTime);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new AppError('Invalid date format', 400);
    }

    // Validate 2-hour slot
    if (!isValid2HourSlot(startDate, endDate)) {
      throw new AppError('Booking must be exactly 2 hours', 400);
    }

    // Validate future booking
    if (!isBookingInFuture(startDate)) {
      throw new AppError('Booking must be in the future', 400);
    }

    // Check if start is before end
    if (startDate >= endDate) {
      throw new AppError('Start time must be before end time', 400);
    }

    // Use transaction to prevent race conditions
    const result = await prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        // Check if resource exists
        const resource = await tx.resource.findUnique({
          where: { id: resourceId },
        });

        if (!resource) {
          throw new AppError('Resource not found', 404);
        }

        // Check if user already has a booking for this slot
        const alreadyBooked = await hasUserBookedSlot(
          userId,
          resourceId,
          startDate,
          endDate
        );

        if (alreadyBooked) {
          throw new AppError(
            'You already have a booking for this time slot',
            409
          );
        }

        // Get booking statistics
        const stats = await getBookingStats(resourceId, startDate, endDate);

        let booking;

        if (stats.availableCapacity > 0) {
          // Capacity available - create CONFIRMED booking
          booking = await tx.booking.create({
            data: {
              userId,
              resourceId,
              startTime: startDate,
              endTime: endDate,
              status: BookingStatus.CONFIRMED,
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
        } else {
          // No capacity - add to WAITLIST
          const waitlistPosition = await getNextWaitlistPosition(
            resourceId,
            startDate,
            endDate
          );

          booking = await tx.booking.create({
            data: {
              userId,
              resourceId,
              startTime: startDate,
              endTime: endDate,
              status: BookingStatus.WAITLISTED,
              waitlistPosition,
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
        }

        return booking;
      }
    );

    const response: BookingResponse = {
      success: true,
      message:
        result.status === BookingStatus.CONFIRMED
          ? 'Booking confirmed successfully'
          : `Added to waitlist at position ${result.waitlistPosition}`,
      booking: result,
    };

    // Emit Socket.IO event for booking created
    SocketService.emitBookingCreated(result);

    // Emit slot updated event with current stats
    const updatedStats = await getBookingStats(resourceId, startDate, endDate);
    SocketService.emitSlotUpdated(
      resourceId,
      startDate,
      endDate,
      updatedStats.confirmedCount,
      updatedStats.waitlistCount,
      result.resource.capacity
    );

    // Send email (best-effort; ignore if SMTP not configured)
    try {
      await EmailService.bookingConfirmed({
        to: result.user.email,
        resourceName: result.resource.name,
        startTime: startDate,
        endTime: endDate,
      });
    } catch {}

    res.status(201).json(response);
  })
);

// DELETE /api/bookings/:id - Cancel a booking
router.delete(
  '/:id',
  authenticateJWT,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Store booking info for events
    interface CancelledBookingInfo {
      resourceId: string;
      userId: string;
      startTime: Date;
      endTime: Date;
      status: string;
      capacity: number;
    }

    type PromotedBookingInfo = {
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
    };

    let cancelledBooking: CancelledBookingInfo | null = null;
    let promotedBooking: PromotedBookingInfo | null = null;

    // Use transaction for automatic waitlist promotion
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Find the booking
      const booking = await tx.booking.findUnique({
        where: { id },
        include: {
          resource: {
            select: {
              capacity: true,
            },
          },
        },
      });

      if (!booking) {
        throw new AppError('Booking not found', 404);
      }

      // Check ownership (or admin)
      if (booking.userId !== userId && req.user?.role !== 'ADMIN') {
        throw new AppError('You can only cancel your own bookings', 403);
      }

      // Check if booking is already cancelled
      if (booking.status === BookingStatus.CANCELLED) {
        throw new AppError('Booking is already cancelled', 400);
      }

      // Store info for event emission
      cancelledBooking = {
        resourceId: booking.resourceId,
        userId: booking.userId,
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: booking.status,
        capacity: booking.resource.capacity,
      };

      // Update booking status to CANCELLED
      await tx.booking.update({
        where: { id },
        data: {
          status: BookingStatus.CANCELLED,
          waitlistPosition: null,
        },
      });

      // If the cancelled booking was CONFIRMED, promote from waitlist
      if (booking.status === BookingStatus.CONFIRMED) {
        promotedBooking = await promoteFromWaitlist(
          booking.resourceId,
          booking.startTime,
          booking.endTime
        );
      } else if (booking.status === BookingStatus.WAITLISTED) {
        // If waitlisted, reorder remaining waitlist
        const remainingWaitlist = await tx.booking.findMany({
          where: {
            resourceId: booking.resourceId,
            status: BookingStatus.WAITLISTED,
            startTime: booking.startTime,
            endTime: booking.endTime,
            waitlistPosition: {
              gt: booking.waitlistPosition!,
            },
          },
          orderBy: {
            waitlistPosition: 'asc',
          },
        });

        // Update positions for remaining waitlisted users
        for (let i = 0; i < remainingWaitlist.length; i++) {
          await tx.booking.update({
            where: { id: remainingWaitlist[i].id },
            data: { waitlistPosition: i + 1 },
          });
        }
      }
    });

    // Emit Socket.IO events after successful transaction
    // At this point, cancelledBooking will always be defined because the transaction succeeded
    const booking = cancelledBooking!;

    // Emit booking cancelled event
    SocketService.emitBookingCancelled(
      id,
      booking.resourceId,
      booking.userId,
      booking.startTime,
      booking.endTime
    );

    // If someone was promoted from waitlist, emit promotion event
    if (promotedBooking !== null) {
      const p = promotedBooking as PromotedBookingInfo;
      SocketService.emitWaitlistPromoted(p, p.previousWaitlistPosition);
      // Email notify promoted user
      try {
        await EmailService.waitlistPromoted({
          to: p.user.email,
          resourceName: p.resource.name,
          startTime: p.startTime,
          endTime: p.endTime,
          previousPosition: p.previousWaitlistPosition,
        });
      } catch {}
    }

    // Emit slot updated event with current stats
    const updatedStats = await getBookingStats(
      booking.resourceId,
      booking.startTime,
      booking.endTime
    );
    SocketService.emitSlotUpdated(
      booking.resourceId,
      booking.startTime,
      booking.endTime,
      updatedStats.confirmedCount,
      updatedStats.waitlistCount,
      booking.capacity
    );

    // Email notify the user who cancelled (or was cancelled)
    try {
      const b = await prisma.booking.findUnique({
        where: { id },
        include: { user: true, resource: true },
      });
      if (b?.user?.email && b?.resource?.name) {
        await EmailService.bookingCancelled({
          to: b.user.email,
          resourceName: b.resource.name,
          startTime: booking.startTime,
          endTime: booking.endTime,
        });
      }
    } catch {}

    const response: BookingResponse = {
      success: true,
      message: 'Booking cancelled successfully',
    };

    res.status(200).json(response);
  })
); // GET /api/bookings - List bookings with optional filters
router.get(
  '/',
  authenticateJWT,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { user_id, resource_id, status } = req.query;
    const currentUserId = req.user?.userId;
    const isAdmin = req.user?.role === 'ADMIN';

    // Build where clause
    const where: any = {};

    // If user_id is provided and user is admin, filter by that user
    // Otherwise, show only current user's bookings
    if (user_id && typeof user_id === 'string') {
      if (!isAdmin && user_id !== currentUserId) {
        throw new AppError('You can only view your own bookings', 403);
      }
      where.userId = user_id;
    } else {
      // Default to current user's bookings
      where.userId = currentUserId;
    }

    if (resource_id && typeof resource_id === 'string') {
      where.resourceId = resource_id;
    }

    if (status && typeof status === 'string') {
      if (!['CONFIRMED', 'WAITLISTED', 'CANCELLED'].includes(status)) {
        throw new AppError('Invalid status value', 400);
      }
      where.status = status;
    }

    const bookings = await prisma.booking.findMany({
      where,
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
      orderBy: [{ startTime: 'asc' }, { createdAt: 'asc' }],
    });

    const response: BookingResponse = {
      success: true,
      message: 'Bookings retrieved successfully',
      bookings,
    };

    res.status(200).json(response);
  })
);

// GET /api/bookings/:id - Get single booking
router.get(
  '/:id',
  authenticateJWT,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const userId = req.user?.userId;
    const isAdmin = req.user?.role === 'ADMIN';

    const booking = await prisma.booking.findUnique({
      where: { id },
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

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    // Check ownership (or admin)
    if (booking.userId !== userId && !isAdmin) {
      throw new AppError('You can only view your own bookings', 403);
    }

    const response: BookingResponse = {
      success: true,
      message: 'Booking retrieved successfully',
      booking,
    };

    res.status(200).json(response);
  })
);

export default router;
