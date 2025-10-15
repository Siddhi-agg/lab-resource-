# Slot Generation Update - Fixed 2-Hour Slots

## Change Summary

The slot generation logic has been updated to **always generate 2-hour (120 minute) slots** for all resources, regardless of the `slotDuration` configuration stored in the resource.

## What Changed

### Before

- Slots were generated based on the `slotDuration` parameter passed to `generateSlotsForWeek()`
- Each resource could have different slot durations (configurable from 15-480 minutes)
- Example: If `slotDuration = 180`, slots would be 3 hours long

### After

- All slots are now **fixed at 2 hours (120 minutes)**
- The `FIXED_SLOT_DURATION` constant is hardcoded in the slot generator
- This ensures consistency across all resources for booking purposes

## Updated Code

**File:** `src/utils/slotGenerator.ts`

```typescript
export function generateSlotsForWeek(
  startDate: Date,
  endDate: Date,
  recurringRules: RecurringRule[],
  slotDuration: number, // This parameter is now ignored
  startHour: number,
  endHour: number
): TimeSlot[] {
  // Fixed 2-hour slot duration for all bookings
  const FIXED_SLOT_DURATION = 120; // 2 hours in minutes

  // All slots generated with 120-minute duration
  for (
    let minutes = startMinutes;
    minutes < endMinutes;
    minutes += FIXED_SLOT_DURATION // Always increment by 2 hours
  ) {
    // ... slot generation logic
  }
}
```

## Impact

### API Behavior

- **GET /api/resources/:id/availability?week=YYYY-WW**
  - Now always returns 2-hour slots
  - Example slots: 08:00-10:00, 10:00-12:00, 12:00-14:00, etc.

### Resource Configuration

- The `slotDuration` field in the Resource model is still stored in the database
- However, it's **not used** for slot generation anymore
- You may want to remove this field in a future migration if it's no longer needed

### Example Output

For a resource with `startHour: 8` and `endHour: 22` (8 AM - 10 PM):

**Generated Slots:**

```
08:00 - 10:00  (2 hours)
10:00 - 12:00  (2 hours)
12:00 - 14:00  (2 hours)
14:00 - 16:00  (2 hours)
16:00 - 18:00  (2 hours)
18:00 - 20:00  (2 hours)
20:00 - 22:00  (2 hours)
```

Total: **7 slots per day**

### Recurring Rules

Recurring rules still work the same way:

- Define when resources are available
- Only slots that fall within rule time ranges are marked as `available: true`

**Example:**
If a rule is set for Monday 09:00-17:00, then:

- ❌ 08:00-10:00 - available: false (starts before rule)
- ✅ 10:00-12:00 - available: true (within rule)
- ✅ 12:00-14:00 - available: true (within rule)
- ✅ 14:00-16:00 - available: true (within rule)
- ❌ 16:00-18:00 - available: false (ends after rule)
- ❌ 18:00-20:00 - available: false
- ❌ 20:00-22:00 - available: false

## Testing

The change has been compiled successfully with no TypeScript errors.

To test:

1. Create a resource with any slot duration
2. Add recurring rules
3. Query availability: `GET /api/resources/:id/availability?week=2025-W42`
4. Verify all returned slots have exactly 2-hour duration

## Future Considerations

If 2-hour slots are the permanent standard, you might want to:

1. **Remove `slotDuration` from Resource model** (optional)

   - Update Prisma schema
   - Remove from API requests/responses
   - Run migration

2. **Update Documentation**

   - Update `RESOURCES_API.md` to reflect fixed 2-hour slots
   - Update `test-resources.http` examples

3. **Simplify Function Signature** (optional)
   - Remove unused `slotDuration` parameter from `generateSlotsForWeek()`

## Build Status

✅ TypeScript compilation: **Success**
✅ No errors found
✅ Ready for deployment
