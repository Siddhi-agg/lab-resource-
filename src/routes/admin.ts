import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticateJWT, authorizeRole } from '../middleware/auth';
import { Role } from '../types';
import { AnalyticsService } from '../services/analyticsService';
import { asyncHandler, AppError } from '../utils/errorHandler';
import { promoteFromWaitlist } from '../utils/bookingHelpers';
import { SocketService } from '../services/socketService';
import { EmailService } from '../services/emailService';

const router = Router();
const prisma = new PrismaClient();

router.get(
  '/analytics',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { start, end } = req.query;
    const startDate = start ? new Date(String(start)) : new Date();
    const endDate = end ? new Date(String(end)) : new Date();
    if (!start) startDate.setDate(startDate.getDate() - 7); // default: past week

    const [utilization, popularSlots, averageWaitlist] = await Promise.all([
      AnalyticsService.utilization(startDate, endDate),
      AnalyticsService.popularSlots(startDate, endDate),
      AnalyticsService.averageWaitlist(startDate, endDate),
    ]);

    res.json({
      success: true,
      data: { utilization, popularSlots, averageWaitlist },
      range: { start: startDate, end: endDate },
    });
  })
);

// GET /api/admin/bookings - View all bookings with filters
router.get(
  '/bookings',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { resourceId, status, userId, startDate, endDate } = req.query;

    const where: any = {};

    if (resourceId) {
      where.resourceId = String(resourceId);
    }

    if (status) {
      where.status = String(status);
    }

    if (userId) {
      where.userId = String(userId);
    }

    if (startDate || endDate) {
      where.startTime = {};
      if (startDate) {
        where.startTime.gte = new Date(String(startDate));
      }
      if (endDate) {
        where.startTime.lte = new Date(String(endDate));
      }
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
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
      orderBy: {
        startTime: 'desc',
      },
    });

    res.json({
      success: true,
      message: 'Bookings retrieved successfully',
      bookings,
      count: bookings.length,
    });
  })
);

// DELETE /api/admin/bookings/:id - Admin cancels any booking
router.delete(
  '/bookings/:id',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { reason } = req.body;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        resource: true,
        user: true,
      },
    });

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (booking.status === 'CANCELLED') {
      throw new AppError('Booking is already cancelled', 400);
    }

    // Cancel the booking
    const cancelledBooking = await prisma.booking.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });

    // Emit socket event
    SocketService.emitBookingCancelled(
      id,
      booking.resourceId,
      booking.userId,
      booking.startTime,
      booking.endTime
    );

    // Send email notification
    try {
      await EmailService.bookingCancelled({
        to: booking.user.email,
        resourceName: booking.resource.name,
        startTime: booking.startTime,
        endTime: booking.endTime,
      });
    } catch (emailError) {
      console.error('Failed to send cancellation email:', emailError);
    }

    // If it was CONFIRMED, try to promote from waitlist
    if (booking.status === 'CONFIRMED') {
      try {
        const promoted = await promoteFromWaitlist(
          booking.resourceId,
          booking.startTime,
          booking.endTime
        );

        if (promoted) {
          SocketService.emitWaitlistPromoted(promoted, promoted.waitlistPosition || 1);

          const confirmedCount = await prisma.booking.count({
            where: {
              resourceId: booking.resourceId,
              startTime: booking.startTime,
              endTime: booking.endTime,
              status: 'CONFIRMED',
            },
          });

          const waitlistCount = await prisma.booking.count({
            where: {
              resourceId: booking.resourceId,
              startTime: booking.startTime,
              endTime: booking.endTime,
              status: 'WAITLISTED',
            },
          });

          SocketService.emitSlotUpdated(
            booking.resourceId,
            booking.startTime,
            booking.endTime,
            confirmedCount,
            waitlistCount,
            booking.resource.capacity
          );
        }
      } catch (promoteError) {
        console.error('Error promoting from waitlist:', promoteError);
      }
    }

    res.json({
      success: true,
      message: 'Booking cancelled successfully by admin',
      booking: cancelledBooking,
    });
  })
);

// POST /api/admin/bookings/:id/promote - Manually promote waitlisted booking
router.post(
  '/bookings/:id/promote',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        resource: true,
        user: true,
      },
    });

    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (booking.status !== 'WAITLISTED') {
      throw new AppError('Only waitlisted bookings can be promoted', 400);
    }

    // Check current capacity
    const confirmedCount = await prisma.booking.count({
      where: {
        resourceId: booking.resourceId,
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: 'CONFIRMED',
      },
    });

    if (confirmedCount >= booking.resource.capacity) {
      throw new AppError(
        'Cannot promote: slot is at full capacity',
        400
      );
    }

    // Promote booking
    const promotedBooking = await prisma.booking.update({
      where: { id },
      data: {
        status: 'CONFIRMED',
        waitlistPosition: null,
      },
    });

    // Update waitlist positions for remaining users
    const remainingWaitlist = await prisma.booking.findMany({
      where: {
        resourceId: booking.resourceId,
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: 'WAITLISTED',
        waitlistPosition: {
          gt: booking.waitlistPosition || 0,
        },
      },
      orderBy: {
        waitlistPosition: 'asc',
      },
    });

    for (const waitlistedBooking of remainingWaitlist) {
      await prisma.booking.update({
        where: { id: waitlistedBooking.id },
        data: {
          waitlistPosition: (waitlistedBooking.waitlistPosition || 1) - 1,
        },
      });
    }

    // Get updated counts
    const newConfirmedCount = await prisma.booking.count({
      where: {
        resourceId: booking.resourceId,
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: 'CONFIRMED',
      },
    });

    const newWaitlistCount = await prisma.booking.count({
      where: {
        resourceId: booking.resourceId,
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: 'WAITLISTED',
      },
    });

    // Emit events
    SocketService.emitWaitlistPromoted(promotedBooking as any, booking.waitlistPosition || 1);

    SocketService.emitSlotUpdated(
      booking.resourceId,
      booking.startTime,
      booking.endTime,
      newConfirmedCount,
      newWaitlistCount,
      booking.resource.capacity
    );

    // Send email
    try {
      await EmailService.waitlistPromoted({
        to: booking.user.email,
        resourceName: booking.resource.name,
        startTime: booking.startTime,
        endTime: booking.endTime,
        previousPosition: booking.waitlistPosition || 1,
      });
    } catch (emailError) {
      console.error('Failed to send promotion email:', emailError);
    }

    res.json({
      success: true,
      message: 'Booking promoted successfully',
      booking: promotedBooking,
    });
  })
);

// GET /api/admin/users - View all users
router.get(
  '/users',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { role } = req.query;

    const where: any = {};
    if (role) {
      where.role = String(role);
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        _count: {
          select: {
            bookings: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    res.json({
      success: true,
      message: 'Users retrieved successfully',
      users,
      count: users.length,
    });
  })
);

// PUT /api/admin/users/:id/role - Change user role
router.put(
  '/users/:id/role',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { role } = req.body;

    if (!role || !['STUDENT', 'TA', 'ADMIN'].includes(role)) {
      throw new AppError(
        'Invalid role. Must be STUDENT, TA, or ADMIN',
        400
      );
    }

    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: { role },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    // Emit event to user (using socket.io directly)
    try {
      const { getSocketIO } = require('../socket/socketServer');
      const io = getSocketIO();
      io.to(`user:${id}`).emit('roleUpdated', {
        userId: id,
        newRole: role,
      });
    } catch (error) {
      console.error('Failed to emit role update event:', error);
    }

    res.json({
      success: true,
      message: 'User role updated successfully',
      user: updatedUser,
    });
  })
);

// GET /api/admin/recurring-bookings - View all recurring booking series
router.get(
  '/recurring-bookings',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    // Get all bookings that are part of a recurring series
    const recurringBookings = await prisma.booking.findMany({
      where: {
        recurringBookingId: {
          not: null,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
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
      orderBy: [
        { recurringBookingId: 'asc' },
        { occurrenceNumber: 'asc' },
      ],
    });

    // Group by recurringBookingId and create summaries
    const seriesMap = new Map();

    for (const booking of recurringBookings) {
      const seriesId = booking.recurringBookingId!;

      if (!seriesMap.has(seriesId)) {
        seriesMap.set(seriesId, {
          recurringBookingId: seriesId,
          userId: booking.userId,
          userName: booking.user.name,
          userEmail: booking.user.email,
          resourceId: booking.resourceId,
          resourceName: booking.resource.name,
          firstBooking: booking.startTime,
          totalCount: 0,
          confirmedCount: 0,
          waitlistedCount: 0,
          cancelledCount: 0,
          bookings: [],
        });
      }

      const series = seriesMap.get(seriesId);
      series.totalCount++;
      series.bookings.push(booking);

      if (booking.status === 'CONFIRMED') series.confirmedCount++;
      else if (booking.status === 'WAITLISTED') series.waitlistedCount++;
      else if (booking.status === 'CANCELLED') series.cancelledCount++;
    }

    const seriesArray = Array.from(seriesMap.values());

    res.json({
      success: true,
      message: 'Recurring booking series retrieved successfully',
      series: seriesArray,
      count: seriesArray.length,
    });
  })
);

// DELETE /api/admin/recurring-bookings/:recurringBookingId - Admin cancels recurring series
router.delete(
  '/recurring-bookings/:recurringBookingId',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { recurringBookingId } = req.params;
    const { cancelFuture } = req.query;

    // Get all bookings in the series
    const bookings = await prisma.booking.findMany({
      where: {
        recurringBookingId,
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
          const promoted = await promoteFromWaitlist(
            booking.resourceId,
            booking.startTime,
            booking.endTime
          );

          if (promoted) {
            SocketService.emitWaitlistPromoted(promoted, promoted.waitlistPosition || 1);

            const confirmedCount = await prisma.booking.count({
              where: {
                resourceId: booking.resourceId,
                startTime: booking.startTime,
                endTime: booking.endTime,
                status: 'CONFIRMED',
              },
            });

            const waitlistCount = await prisma.booking.count({
              where: {
                resourceId: booking.resourceId,
                startTime: booking.startTime,
                endTime: booking.endTime,
                status: 'WAITLISTED',
              },
            });

            SocketService.emitSlotUpdated(
              booking.resourceId,
              booking.startTime,
              booking.endTime,
              confirmedCount,
              waitlistCount,
              booking.resource.capacity
            );
          }
        } catch (error) {
          console.error('Error promoting from waitlist:', error);
        }
      }

      cancelledCount++;
    }

    // Send email to user
    try {
      await EmailService.bookingCancelled({
        to: bookings[0].user.email,
        resourceName: bookings[0].resource.name,
        startTime: bookings[0].startTime,
        endTime: bookings[bookings.length - 1].endTime,
      });
    } catch (emailError) {
      console.error('Failed to send cancellation email:', emailError);
    }

    res.json({
      success: true,
      message: `Cancelled ${cancelledCount} booking(s) from the recurring series`,
      cancelled: cancelledCount,
      total: bookings.length,
    });
  })
);

export default router;
