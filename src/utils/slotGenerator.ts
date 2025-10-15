import { RecurringRule, TimeSlot } from '../types/resources';

/**
 * Parse a week string in format "YYYY-WW" and return start and end dates
 */
export function parseWeekString(weekString: string): {
  startDate: Date;
  endDate: Date;
} {
  const [year, week] = weekString.split('-W').map(Number);

  if (!year || !week || week < 1 || week > 53) {
    throw new Error('Invalid week format. Use YYYY-WW (e.g., 2025-W42)');
  }

  // ISO week date algorithm:
  // Week 1 is the week with the year's first Thursday (ISO 8601).
  // Find Monday of ISO week 1, then add (week-1)*7 days.
  const jan4 = new Date(year, 0, 4); // Jan 4th always in ISO week 1
  const jan4Dow = jan4.getDay() === 0 ? 7 : jan4.getDay(); // 1 (Mon) .. 7 (Sun)
  const mondayWeek1 = new Date(year, 0, 4 - (jan4Dow - 1));
  mondayWeek1.setHours(0, 0, 0, 0);

  const startDate = new Date(mondayWeek1);
  startDate.setDate(mondayWeek1.getDate() + (week - 1) * 7);
  startDate.setHours(0, 0, 0, 0);

  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + 6);
  endDate.setHours(23, 59, 59, 999);

  return { startDate, endDate };
}

/**
 * Convert time string "HH:MM" to minutes since midnight
 */
export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Convert minutes since midnight to time string "HH:MM"
 */
export function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins
    .toString()
    .padStart(2, '0')}`;
}

/**
 * Format date as YYYY-MM-DD
 */
export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Check if a rule is active for a given date
 */
export function isRuleActiveForDate(rule: RecurringRule, date: Date): boolean {
  const ruleStartDate = new Date(rule.startDate);
  ruleStartDate.setHours(0, 0, 0, 0);

  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);

  // Check if date is after rule start date
  if (checkDate < ruleStartDate) {
    return false;
  }

  // Check if date is before rule end date (if end date exists)
  if (rule.endDate) {
    const ruleEndDate = new Date(rule.endDate);
    ruleEndDate.setHours(23, 59, 59, 999);

    if (checkDate > ruleEndDate) {
      return false;
    }
  }

  return true;
}

/**
 * Generate virtual time slots for a resource for a given week
 * NOTE: All slots are fixed at 2-hour duration (120 minutes) for booking
 */
export function generateSlotsForWeek(
  startDate: Date,
  endDate: Date,
  recurringRules: RecurringRule[],
  slotDuration: number,
  startHour: number,
  endHour: number
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const currentDate = new Date(startDate);

  // Fixed 2-hour slot duration for all bookings
  const FIXED_SLOT_DURATION = 120; // 2 hours in minutes

  // Iterate through each day of the week
  while (currentDate <= endDate) {
    const dayOfWeek = currentDate.getDay();
    const dateString = formatDate(currentDate);

    // Find rules that apply to this day
    const applicableRules = recurringRules.filter(
      (rule) =>
        rule.dayOfWeek === dayOfWeek && isRuleActiveForDate(rule, currentDate)
    );

    // Generate 2-hour slots for the entire day range (startHour to endHour)
    const startMinutes = startHour * 60;
    const endMinutes = endHour * 60;

    for (
      let minutes = startMinutes;
      minutes < endMinutes;
      minutes += FIXED_SLOT_DURATION
    ) {
      const slotStart = minutesToTime(minutes);
      const slotEnd = minutesToTime(
        Math.min(minutes + FIXED_SLOT_DURATION, endMinutes)
      );

      // Check if this slot overlaps with any applicable rule
      const slotStartMinutes = timeToMinutes(slotStart);
      const slotEndMinutes = timeToMinutes(slotEnd);

      let isAvailable = false;

      for (const rule of applicableRules) {
        const ruleStartMinutes = timeToMinutes(rule.startTime);
        const ruleEndMinutes = timeToMinutes(rule.endTime);

        // Check if slot is within rule time range
        if (
          slotStartMinutes >= ruleStartMinutes &&
          slotEndMinutes <= ruleEndMinutes
        ) {
          isAvailable = true;
          break;
        }
      }

      slots.push({
        date: dateString,
        startTime: slotStart,
        endTime: slotEnd,
        dayOfWeek,
        available: isAvailable,
      });
    }

    // Move to next day
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return slots;
}

/**
 * Validate time format (HH:MM)
 */
export function isValidTimeFormat(time: string): boolean {
  const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
  return timeRegex.test(time);
}

/**
 * Validate that start time is before end time
 */
export function isValidTimeRange(startTime: string, endTime: string): boolean {
  return timeToMinutes(startTime) < timeToMinutes(endTime);
}
