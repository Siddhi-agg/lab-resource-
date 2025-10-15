import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { AppError, asyncHandler } from '../utils/errorHandler';
import { authenticateJWT } from '../middleware/auth';
import { AuthRequest } from '../types';
import {
  getBookingStats,
  hasUserBookedSlot,
  isValid2HourSlot,
  isBookingInFuture,
} from '../utils/bookingHelpers';
import { SocketService } from '../services/socketService';
import { EmailService } from '../services/emailService';
import { v4 as uuidv4 } from 'uuid';

const router = Router();
const prisma = new PrismaClient();

interface CreateRecurringBookingRequest {
  resourceId: string;
  startTime: string; // First occurrence date/time
  endTime: string;
  numberOfWeeks: number; // How many weeks to repeat (1-12)
}

// POST /api/bookings/recurring - Create recurring weekly bookings
router.post(
  '/recurring',
  authenticateJWT,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const {
      resourceId,
      startTime,
      endTime,
      numberOfWeeks,
    }: CreateRecurringBookingRequest = req.body;
    
    const userId = req.user?.userId;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Validation
    if (!resourceId || !startTime || !endTime || !numberOfWeeks) {
      throw new AppError(
        'resourceId, startTime, endTime, and numberOfWeeks are required',
        400
      );
    }

    if (numberOfWeeks < 1 || numberOfWeeks > 12) {
      throw new AppError(
        'numberOfWeeks must be between 1 and 12',
        400
      );
    }

    // Parse first occurrence dates
    const firstStart = new Date(startTime);
    const firstEnd = new Date(endTime);

    if (isNaN(firstStart.getTime()) || isNaN(firstEnd.getTime())) {
      throw new AppError('Invalid date format', 400);
    }

    // Validate 2-hour slot
    if (!isValid2HourSlot(firstStart, firstEnd)) {
      throw new AppError('Booking must be exactly 2 hours', 400);
    }

    // Validate future booking
    if (!isBookingInFuture(firstStart)) {
      throw new AppError('First booking must be in the future', 400);
    }

    // Get resource
    const resource = await prisma.resource.findUnique({
      where: { id: resourceId },
    });

    if (!resource) {
      throw new AppError('Resource not found', 404);
    }

    // Generate unique ID for this recurring booking series
    const recurringBookingId = uuidv4();
    
    const createdBookings = [];
    const failedWeeks = [];
    let confirmedCount = 0;
    let waitlistedCount = 0;

    // Create bookings for each week
    for (let week = 0; week < numberOfWeeks; week++) {
      const weekStart = new Date(firstStart);
      weekStart.setDate(firstStart.getDate() + week * 7);
      
      const weekEnd = new Date(firstEnd);
      weekEnd.setDate(firstEnd.getDate() + week * 7);

      try {
        // Check if user already booked this slot
        const alreadyBooked = await hasUserBookedSlot(
          userId,
          resourceId,
          weekStart,
          weekEnd
        );

        if (alreadyBooked) {
          failedWeeks.push({
            week: week + 1,
            date: weekStart.toISOString(),
            reason: 'Already booked by you',
          });
          continue;
        }

        // Get booking stats for this specific slot
        const stats = await getBookingStats(resourceId, weekStart, weekEnd);

        let status: 'CONFIRMED' | 'WAITLISTED' = 'CONFIRMED';
        let waitlistPosition: number | null = null;

        if (stats.confirmedCount >= resource.capacity) {
          // Slot is full - add to waitlist
          status = 'WAITLISTED';
          waitlistPosition = stats.waitlistCount + 1;
          waitlistedCount++;
        } else {
          confirmedCount++;
        }

        // Create booking
        const booking = await prisma.booking.create({
          data: {
            userId,
            resourceId,
            startTime: weekStart,
            endTime: weekEnd,
            status,
            waitlistPosition,
            recurringBookingId,
            occurrenceNumber: week + 1,
          },
          include: {
            resource: true,
            user: true,
          },
        });

        createdBookings.push(booking);

        // Emit Socket.IO events
        if (status === 'CONFIRMED') {
          SocketService.emitBookingCreated(booking as any);
          
          const newStats = await getBookingStats(resourceId, weekStart, weekEnd);
          SocketService.emitSlotUpdated(
            resourceId,
            weekStart,
            weekEnd,
            newStats.confirmedCount,
            newStats.waitlistCount,
            resource.capacity
          );
        }

      } catch (error) {
        console.error(`Failed to create booking for week ${week + 1}:`, error);
        failedWeeks.push({
          week: week + 1,
          date: weekStart.toISOString(),
          reason: 'Booking creation failed',
        });
      }
    }

    // Send email notification for the series
    if (createdBookings.length > 0) {
      try {
        await EmailService.bookingConfirmed({
          to: createdBookings[0].user.email,
          resourceName: resource.name,
          startTime: createdBookings[0].startTime,
          endTime: createdBookings[createdBookings.length - 1].endTime,
        });
      } catch (emailError) {
        console.error('Failed to send confirmation email:', emailError);
      }
    }

    const response = {
      success: true,
      message: `Created ${createdBookings.length} out of ${numberOfWeeks} requested bookings`,
      recurringBookingId,
      summary: {
        requested: numberOfWeeks,
        confirmed: confirmedCount,
        waitlisted: waitlistedCount,
        failed: failedWeeks.length,
      },
      bookings: createdBookings.map((b) => ({
        id: b.id,
        week: b.occurrenceNumber,
        startTime: b.startTime,
        endTime: b.endTime,
        status: b.status,
        waitlistPosition: b.waitlistPosition,
      })),
      failedWeeks,
    };

    res.status(201).json(response);
  })
);

// GET /api/bookings/recurring/:recurringBookingId - Get all bookings in a series
router.get(
  '/recurring/:recurringBookingId',
  authenticateJWT,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { recurringBookingId } = req.params;
    const userId = req.user?.userId;

    const bookings = await prisma.booking.findMany({
      where: {
        recurringBookingId,
        userId, // Only show user's own bookings
      },
      include: {
        resource: true,
      },
      orderBy: {
        occurrenceNumber: 'asc',
      },
    });

    if (bookings.length === 0) {
      throw new AppError('Recurring booking series not found', 404);
    }

    res.json({
      success: true,
      recurringBookingId,
      count: bookings.length,
      bookings,
    });
  })
);

// DELETE /api/bookings/recurring/:recurringBookingId - Cancel entire series
router.delete(
  '/recurring/:recurringBookingId',
  authenticateJWT,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { recurringBookingId } = req.params;
    const userId = req.user?.userId;
    const { cancelFuture } = req.query; // If true, only cancel future occurrences

    // Get all bookings in the series
    const bookings = await prisma.booking.findMany({
      where: {
        recurringBookingId,
        userId, // Only allow users to cancel their own bookings
      },
      include: {
        resource: true,
        user: true,
      },
      orderBy: {
        startTime: 'asc',
      },
    });

    if (bookings.length === 0) {
      throw new AppError('Recurring booking series not found', 404);
    }

    const now = new Date();
    const bookingsToCancel = cancelFuture === 'true'
      ? bookings.filter(b => b.startTime > now && b.status !== 'CANCELLED')
      : bookings.filter(b => b.status !== 'CANCELLED');

    let cancelledCount = 0;

    for (const booking of bookingsToCancel) {
      // Cancel the booking
      await prisma.booking.update({
        where: { id: booking.id },
        data: { status: 'CANCELLED' },
      });

      // Emit cancellation event
      SocketService.emitBookingCancelled(
        booking.id,
        booking.resourceId,
        booking.userId,
        booking.startTime,
        booking.endTime
      );

      // If it was confirmed, try to promote from waitlist
      if (booking.status === 'CONFIRMED') {
        try {
          const promoted = await require('../utils/bookingHelpers').promoteFromWaitlist(
            booking.resourceId,
            booking.startTime,
            booking.endTime
          );

          if (promoted) {
            SocketService.emitWaitlistPromoted(promoted, promoted.waitlistPosition || 1);
            
            const stats = await getBookingStats(
              booking.resourceId,
              booking.startTime,
              booking.endTime
            );
            
            SocketService.emitSlotUpdated(
              booking.resourceId,
              booking.startTime,
              booking.endTime,
              stats.confirmedCount,
              stats.waitlistCount,
              booking.resource.capacity
            );
          }
        } catch (error) {
          console.error('Error promoting from waitlist:', error);
        }
      }

      cancelledCount++;
    }

    res.json({
      success: true,
      message: `Cancelled ${cancelledCount} booking(s) from the series`,
      cancelled: cancelledCount,
      total: bookings.length,
    });
  })
);

export default router;
