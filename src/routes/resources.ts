import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import {
  CreateResourceRequest,
  CreateRecurringRuleRequest,
  ResourceResponse,
  RecurringRuleResponse,
  AvailabilityResponse,
} from '../types/resources';
import { AppError, asyncHandler } from '../utils/errorHandler';
import { authenticateJWT, authorizeRole } from '../middleware/auth';
import { Role } from '../types';
import {
  parseWeekString,
  generateSlotsForWeek,
  isValidTimeFormat,
  isValidTimeRange,
} from '../utils/slotGenerator';

const router = Router();
const prisma = new PrismaClient();

// POST /api/resources - Admin adds new resource
router.post(
  '/',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const {
      name,
      description,
      capacity,
      slotDuration = 120,
      startHour = 8,
      endHour = 22,
    }: CreateResourceRequest = req.body;

    // Validation
    if (!name || !capacity) {
      throw new AppError('Name and capacity are required', 400);
    }

    if (capacity < 1) {
      throw new AppError('Capacity must be at least 1', 400);
    }

    if (slotDuration < 15 || slotDuration > 480) {
      throw new AppError(
        'Slot duration must be between 15 and 480 minutes',
        400
      );
    }

    if (startHour < 0 || startHour > 23 || endHour < 0 || endHour > 24) {
      throw new AppError('Hours must be between 0 and 24', 400);
    }

    if (startHour >= endHour) {
      throw new AppError('Start hour must be before end hour', 400);
    }

    // Create resource
    const resource = await prisma.resource.create({
      data: {
        name,
        description: description || null,
        capacity,
        slotDuration,
        startHour,
        endHour,
      },
    });

    // Automatically create recurring rules for all 7 days (Mon-Sun)
    // This ensures the resource is immediately available for booking
    const today = new Date();
    const startDate = new Date(today);
    startDate.setHours(0, 0, 0, 0);

    const recurringRules = [];
    
    // Create rules for all 7 days of the week
    for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek++) {
      const rule = await prisma.recurringRule.create({
        data: {
          resourceId: resource.id,
          dayOfWeek, // 0=Sunday, 1=Monday, ..., 6=Saturday
          startTime: `${String(startHour).padStart(2, '0')}:00`,
          endTime: `${String(endHour).padStart(2, '0')}:00`,
          startDate,
          endDate: null, // Ongoing availability
        },
      });
      recurringRules.push(rule);
    }

    const response = {
      success: true,
      message: `Resource created successfully with availability rules for all 7 days`,
      resource,
      recurringRules,
    };

    res.status(201).json(response);
  })
);

// GET /api/resources - List all resources
router.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const resources = await prisma.resource.findMany({
      include: {
        recurringRules: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    const response: ResourceResponse = {
      success: true,
      message: 'Resources retrieved successfully',
      resources,
    };

    res.status(200).json(response);
  })
);

// GET /api/resources/:id - Get single resource
router.get(
  '/:id',
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    const resource = await prisma.resource.findUnique({
      where: { id },
      include: {
        recurringRules: true,
      },
    });

    if (!resource) {
      throw new AppError('Resource not found', 404);
    }

    const response: ResourceResponse = {
      success: true,
      message: 'Resource retrieved successfully',
      resource,
    };

    res.status(200).json(response);
  })
);

// POST /api/resources/:id/rules - Admin adds recurring availability rule
router.post(
  '/:id/rules',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const {
      dayOfWeek,
      startTime,
      endTime,
      startDate,
      endDate,
    }: CreateRecurringRuleRequest = req.body;

    // Validation
    if (dayOfWeek === undefined || !startTime || !endTime || !startDate) {
      throw new AppError(
        'dayOfWeek, startTime, endTime, and startDate are required',
        400
      );
    }

    if (dayOfWeek < 0 || dayOfWeek > 6) {
      throw new AppError(
        'dayOfWeek must be between 0 (Sunday) and 6 (Saturday)',
        400
      );
    }

    if (!isValidTimeFormat(startTime)) {
      throw new AppError('startTime must be in HH:MM format', 400);
    }

    if (!isValidTimeFormat(endTime)) {
      throw new AppError('endTime must be in HH:MM format', 400);
    }

    if (!isValidTimeRange(startTime, endTime)) {
      throw new AppError('startTime must be before endTime', 400);
    }

    // Check if resource exists
    const resource = await prisma.resource.findUnique({
      where: { id },
    });

    if (!resource) {
      throw new AppError('Resource not found', 404);
    }

    // Validate dates
    const startDateObj = new Date(startDate);
    if (isNaN(startDateObj.getTime())) {
      throw new AppError('Invalid startDate format', 400);
    }

    let endDateObj = null;
    if (endDate) {
      endDateObj = new Date(endDate);
      if (isNaN(endDateObj.getTime())) {
        throw new AppError('Invalid endDate format', 400);
      }
      if (endDateObj <= startDateObj) {
        throw new AppError('endDate must be after startDate', 400);
      }
    }

    // Create recurring rule
    const rule = await prisma.recurringRule.create({
      data: {
        resourceId: id,
        dayOfWeek,
        startTime,
        endTime,
        startDate: startDateObj,
        endDate: endDateObj,
      },
    });

    const response: RecurringRuleResponse = {
      success: true,
      message: 'Recurring rule created successfully',
      rule,
    };

    res.status(201).json(response);
  })
);

// GET /api/resources/:id/availability?week=YYYY-WW - Get virtual slots for a week
router.get(
  '/:id/availability',
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { week } = req.query;

    if (!week || typeof week !== 'string') {
      throw new AppError('Week parameter is required (format: YYYY-WW)', 400);
    }

    // Get resource with rules
    const resource = await prisma.resource.findUnique({
      where: { id },
      include: {
        recurringRules: true,
      },
    });

    if (!resource) {
      throw new AppError('Resource not found', 404);
    }

    // Parse week string and get date range
    let startDate: Date, endDate: Date;
    try {
      ({ startDate, endDate } = parseWeekString(week));
    } catch (error) {
      throw new AppError((error as Error).message, 400);
    }

    // Generate virtual slots
    const slots = generateSlotsForWeek(
      startDate,
      endDate,
      resource.recurringRules,
      resource.slotDuration,
      resource.startHour,
      resource.endHour
    );

    // Enrich each slot with actual booking counts
    const enrichedSlots = await Promise.all(
      slots.map(async (slot) => {
        const slotStart = new Date(`${slot.date}T${slot.startTime}:00`);
        const slotEnd = new Date(`${slot.date}T${slot.endTime}:00`);

        const confirmedCount = await prisma.booking.count({
          where: {
            resourceId: id,
            status: 'CONFIRMED',
            startTime: slotStart,
            endTime: slotEnd,
          },
        });

        const waitlistCount = await prisma.booking.count({
          where: {
            resourceId: id,
            status: 'WAITLISTED',
            startTime: slotStart,
            endTime: slotEnd,
          },
        });

        return {
          ...slot,
          confirmedCount,
          waitlistCount,
        };
      })
    );

    const response: AvailabilityResponse = {
      success: true,
      message: 'Availability retrieved successfully',
      resource: {
        id: resource.id,
        name: resource.name,
        capacity: resource.capacity,
      },
      week,
      slots: enrichedSlots,
    };

    res.status(200).json(response);
  })
);

// GET /api/resources/:id/rules - Get all rules for a resource
router.get(
  '/:id/rules',
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    // Check if resource exists
    const resource = await prisma.resource.findUnique({
      where: { id },
    });

    if (!resource) {
      throw new AppError('Resource not found', 404);
    }

    const rules = await prisma.recurringRule.findMany({
      where: { resourceId: id },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });

    const response: RecurringRuleResponse = {
      success: true,
      message: 'Recurring rules retrieved successfully',
      rules,
    };

    res.status(200).json(response);
  })
);

// PUT /api/resources/:id - Admin updates resource
router.put(
  '/:id',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const {
      name,
      description,
      capacity,
      slotDuration,
      startHour,
      endHour,
      imageUrl,
    } = req.body;

    // Check if resource exists
    const existingResource = await prisma.resource.findUnique({
      where: { id },
    });

    if (!existingResource) {
      throw new AppError('Resource not found', 404);
    }

    // Validation
    if (capacity && capacity < 1) {
      throw new AppError('Capacity must be at least 1', 400);
    }

    if (slotDuration && (slotDuration < 15 || slotDuration > 480)) {
      throw new AppError(
        'Slot duration must be between 15 and 480 minutes',
        400
      );
    }

    if (
      (startHour !== undefined && (startHour < 0 || startHour > 23)) ||
      (endHour !== undefined && (endHour < 0 || endHour > 24))
    ) {
      throw new AppError('Hours must be between 0 and 24', 400);
    }

    if (
      startHour !== undefined &&
      endHour !== undefined &&
      startHour >= endHour
    ) {
      throw new AppError('Start hour must be before end hour', 400);
    }

    // Update resource
    const resource = await prisma.resource.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(capacity && { capacity }),
        ...(slotDuration && { slotDuration }),
        ...(startHour !== undefined && { startHour }),
        ...(endHour !== undefined && { endHour }),
        ...(imageUrl !== undefined && { imageUrl }),
      },
    });

    const response: ResourceResponse = {
      success: true,
      message: 'Resource updated successfully',
      resource,
    };

    res.status(200).json(response);
  })
);

// DELETE /api/resources/:id - Admin deletes/deactivates resource
router.delete(
  '/:id',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    // Check if resource exists
    const resource = await prisma.resource.findUnique({
      where: { id },
    });

    if (!resource) {
      throw new AppError('Resource not found', 404);
    }

    // Check for future bookings
    const futureBookings = await prisma.booking.findMany({
      where: {
        resourceId: id,
        startTime: {
          gte: new Date(),
        },
        status: {
          in: ['CONFIRMED', 'WAITLISTED'],
        },
      },
    });

    if (futureBookings.length > 0) {
      throw new AppError(
        `Cannot delete resource with ${futureBookings.length} future booking(s). Cancel them first.`,
        400
      );
    }

    // Delete resource (will cascade to recurring rules)
    await prisma.resource.delete({
      where: { id },
    });

    const response: ResourceResponse = {
      success: true,
      message: 'Resource deleted successfully',
    };

    res.status(200).json(response);
  })
);

// PUT /api/resources/:id/rules/:ruleId - Admin updates recurring rule
router.put(
  '/:id/rules/:ruleId',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { id, ruleId } = req.params;
    const { dayOfWeek, startTime, endTime, startDate, endDate } = req.body;

    // Check if rule exists and belongs to resource
    const existingRule = await prisma.recurringRule.findUnique({
      where: { id: ruleId },
    });

    if (!existingRule || existingRule.resourceId !== id) {
      throw new AppError('Recurring rule not found', 404);
    }

    // Validation
    if (dayOfWeek !== undefined && (dayOfWeek < 0 || dayOfWeek > 6)) {
      throw new AppError(
        'dayOfWeek must be between 0 (Sunday) and 6 (Saturday)',
        400
      );
    }

    if (startTime && !isValidTimeFormat(startTime)) {
      throw new AppError('startTime must be in HH:MM format', 400);
    }

    if (endTime && !isValidTimeFormat(endTime)) {
      throw new AppError('endTime must be in HH:MM format', 400);
    }

    const finalStartTime = startTime || existingRule.startTime;
    const finalEndTime = endTime || existingRule.endTime;

    if (!isValidTimeRange(finalStartTime, finalEndTime)) {
      throw new AppError('startTime must be before endTime', 400);
    }

    let startDateObj = undefined;
    if (startDate) {
      startDateObj = new Date(startDate);
      if (isNaN(startDateObj.getTime())) {
        throw new AppError('Invalid startDate format', 400);
      }
    }

    let endDateObj = undefined;
    if (endDate !== undefined) {
      if (endDate === null) {
        endDateObj = null;
      } else {
        endDateObj = new Date(endDate);
        if (isNaN(endDateObj.getTime())) {
          throw new AppError('Invalid endDate format', 400);
        }
      }
    }

    // Update rule
    const rule = await prisma.recurringRule.update({
      where: { id: ruleId },
      data: {
        ...(dayOfWeek !== undefined && { dayOfWeek }),
        ...(startTime && { startTime }),
        ...(endTime && { endTime }),
        ...(startDateObj && { startDate: startDateObj }),
        ...(endDateObj !== undefined && { endDate: endDateObj }),
      },
    });

    const response: RecurringRuleResponse = {
      success: true,
      message: 'Recurring rule updated successfully',
      rule,
    };

    res.status(200).json(response);
  })
);

// DELETE /api/resources/:id/rules/:ruleId - Admin deletes recurring rule
router.delete(
  '/:id/rules/:ruleId',
  authenticateJWT,
  authorizeRole(Role.ADMIN),
  asyncHandler(async (req: Request, res: Response) => {
    const { id, ruleId } = req.params;

    // Check if rule exists and belongs to resource
    const existingRule = await prisma.recurringRule.findUnique({
      where: { id: ruleId },
    });

    if (!existingRule || existingRule.resourceId !== id) {
      throw new AppError('Recurring rule not found', 404);
    }

    // Delete rule
    await prisma.recurringRule.delete({
      where: { id: ruleId },
    });

    const response: RecurringRuleResponse = {
      success: true,
      message: 'Recurring rule deleted successfully',
    };

    res.status(200).json(response);
  })
);

export default router;
