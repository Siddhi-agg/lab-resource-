# Lab Resources Management API - Documentation

## Overview

This API extension adds lab resource management with recurring availability rules and dynamic slot generation.

## Database Schema

### Resources Table

```prisma
model Resource {
  id              String          @id @default(uuid())
  name            String
  description     String?
  capacity        Int
  slotDuration    Int             @default(120) // in minutes
  startHour       Int             @default(8)   // 8 AM
  endHour         Int             @default(22)  // 10 PM
  createdAt       DateTime        @default(now())
  updatedAt       DateTime        @updatedAt
  recurringRules  RecurringRule[]
}
```

**Fields:**

- `id`: Unique identifier (UUID)
- `name`: Resource name (e.g., "Computer Lab A")
- `description`: Optional description
- `capacity`: Maximum number of users/seats
- `slotDuration`: Duration of each time slot in minutes (default: 120 = 2 hours)
- `startHour`: Daily operation start hour (default: 8 = 8 AM)
- `endHour`: Daily operation end hour (default: 22 = 10 PM)

### Recurring Rules Table

```prisma
model RecurringRule {
  id           String    @id @default(uuid())
  resourceId   String
  resource     Resource  @relation(...)
  dayOfWeek    Int       // 0=Sunday, 1=Monday, ..., 6=Saturday
  startTime    String    // Format: "HH:MM"
  endTime      String    // Format: "HH:MM"
  startDate    DateTime  // When rule becomes active
  endDate      DateTime? // When rule expires (null = indefinite)
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
}
```

**Fields:**

- `id`: Unique identifier (UUID)
- `resourceId`: Foreign key to Resource
- `dayOfWeek`: Day of week (0 = Sunday, 1 = Monday, ..., 6 = Saturday)
- `startTime`: Rule start time in 24-hour format (e.g., "09:00")
- `endTime`: Rule end time in 24-hour format (e.g., "17:00")
- `startDate`: Date when this rule becomes active
- `endDate`: Optional expiration date (null means indefinite)

## API Endpoints

### 1. Create Resource

**POST** `/api/resources`

**Authorization:** Admin only

**Request Body:**

```json
{
  "name": "Computer Lab A",
  "description": "Main computer lab with 30 workstations",
  "capacity": 30,
  "slotDuration": 120, // Optional, default: 120 minutes
  "startHour": 8, // Optional, default: 8 AM
  "endHour": 22 // Optional, default: 10 PM
}
```

**Validations:**

- `name` and `capacity` are required
- `capacity` must be ≥ 1
- `slotDuration` must be between 15 and 480 minutes
- `startHour` and `endHour` must be between 0 and 24
- `startHour` must be < `endHour`

**Response (201):**

```json
{
  "success": true,
  "message": "Resource created successfully",
  "resource": {
    "id": "uuid",
    "name": "Computer Lab A",
    "description": "Main computer lab with 30 workstations",
    "capacity": 30,
    "slotDuration": 120,
    "startHour": 8,
    "endHour": 22,
    "createdAt": "2025-10-15T10:00:00.000Z",
    "updatedAt": "2025-10-15T10:00:00.000Z"
  }
}
```

### 2. Get All Resources

**GET** `/api/resources`

**Authorization:** None (public)

**Response (200):**

```json
{
  "success": true,
  "message": "Resources retrieved successfully",
  "resources": [
    {
      "id": "uuid",
      "name": "Computer Lab A",
      "capacity": 30,
      "recurringRules": [...]
    }
  ]
}
```

### 3. Get Single Resource

**GET** `/api/resources/:id`

**Authorization:** None (public)

**Response (200):**

```json
{
  "success": true,
  "message": "Resource retrieved successfully",
  "resource": {
    "id": "uuid",
    "name": "Computer Lab A",
    "description": "Main lab",
    "capacity": 30,
    "slotDuration": 120,
    "startHour": 8,
    "endHour": 22,
    "recurringRules": [...]
  }
}
```

### 4. Add Recurring Availability Rule

**POST** `/api/resources/:id/rules`

**Authorization:** Admin only

**Request Body:**

```json
{
  "dayOfWeek": 1, // Monday
  "startTime": "09:00",
  "endTime": "17:00",
  "startDate": "2025-01-01",
  "endDate": "2025-12-31" // Optional
}
```

**Validations:**

- `dayOfWeek`, `startTime`, `endTime`, `startDate` are required
- `dayOfWeek` must be 0-6 (0=Sunday, 6=Saturday)
- Times must be in "HH:MM" format
- `startTime` must be before `endTime`
- `endDate` must be after `startDate` (if provided)

**Response (201):**

```json
{
  "success": true,
  "message": "Recurring rule created successfully",
  "rule": {
    "id": "uuid",
    "resourceId": "resource-uuid",
    "dayOfWeek": 1,
    "startTime": "09:00",
    "endTime": "17:00",
    "startDate": "2025-01-01T00:00:00.000Z",
    "endDate": "2025-12-31T00:00:00.000Z",
    "createdAt": "2025-10-15T10:00:00.000Z",
    "updatedAt": "2025-10-15T10:00:00.000Z"
  }
}
```

### 5. Get Availability for a Week

**GET** `/api/resources/:id/availability?week=YYYY-WW`

**Authorization:** None (public)

**Query Parameters:**

- `week`: Week in ISO format (e.g., "2025-W42")

**Response (200):**

```json
{
  "success": true,
  "message": "Availability retrieved successfully",
  "resource": {
    "id": "uuid",
    "name": "Computer Lab A",
    "capacity": 30
  },
  "week": "2025-W42",
  "slots": [
    {
      "date": "2025-10-13",
      "startTime": "08:00",
      "endTime": "10:00",
      "dayOfWeek": 1,
      "available": true
    },
    {
      "date": "2025-10-13",
      "startTime": "10:00",
      "endTime": "12:00",
      "dayOfWeek": 1,
      "available": true
    }
  ]
}
```

### 6. Get All Rules for a Resource

**GET** `/api/resources/:id/rules`

**Authorization:** None (public)

**Response (200):**

```json
{
  "success": true,
  "message": "Recurring rules retrieved successfully",
  "rules": [
    {
      "id": "uuid",
      "resourceId": "resource-uuid",
      "dayOfWeek": 1,
      "startTime": "09:00",
      "endTime": "17:00",
      "startDate": "2025-01-01T00:00:00.000Z",
      "endDate": null
    }
  ]
}
```

## Slot Generation Logic

The system dynamically generates virtual time slots based on:

1. **Resource Configuration:**

   - `slotDuration`: How long each slot is (e.g., 120 minutes)
   - `startHour` and `endHour`: Daily operating hours (e.g., 8 AM - 10 PM)

2. **Recurring Rules:**

   - Define when the resource is available
   - Multiple rules can apply to the same day
   - Rules have start/end dates for validity periods

3. **Slot Availability:**
   - A slot is marked `"available": true` if it falls within an active recurring rule
   - A slot is marked `"available": false` if no rule covers that time period

### Example Scenario

**Resource:**

- Name: "Computer Lab A"
- Slot Duration: 120 minutes (2 hours)
- Hours: 8 AM - 10 PM

**Recurring Rule:**

- Day: Monday (1)
- Time: 09:00 - 17:00
- Active: 2025-01-01 onwards

**Generated Slots for Monday, Oct 13, 2025:**

```
08:00-10:00 → available: false (before rule start time)
10:00-12:00 → available: true  (within rule)
12:00-14:00 → available: true  (within rule)
14:00-16:00 → available: true  (within rule)
16:00-18:00 → available: false (after rule end time)
18:00-20:00 → available: false
20:00-22:00 → available: false
```

## TypeScript Types

All types are defined in:

- `src/types/resources.ts` - Resource-specific types
- `src/types/index.ts` - Authentication types

## Utility Functions

Located in `src/utils/slotGenerator.ts`:

- `parseWeekString(week)` - Parse "YYYY-WW" format
- `timeToMinutes(time)` - Convert "HH:MM" to minutes
- `minutesToTime(minutes)` - Convert minutes to "HH:MM"
- `formatDate(date)` - Format as "YYYY-MM-DD"
- `isRuleActiveForDate(rule, date)` - Check if rule applies
- `generateSlotsForWeek(...)` - Main slot generation function
- `isValidTimeFormat(time)` - Validate "HH:MM" format
- `isValidTimeRange(start, end)` - Validate time range

## Testing

Use the `test-resources.http` file with REST Client extension or similar tools.

### Quick Test Flow:

1. Register an admin user
2. Login to get JWT token
3. Create a resource
4. Add recurring rules
5. Query availability for a specific week

## Error Handling

All endpoints include validation and return appropriate error responses:

**400 Bad Request** - Invalid input data

```json
{
  "success": false,
  "message": "Validation error message"
}
```

**401 Unauthorized** - Missing or invalid JWT token

```json
{
  "success": false,
  "message": "Authentication token is required"
}
```

**403 Forbidden** - Insufficient permissions

```json
{
  "success": false,
  "message": "You do not have permission to access this resource"
}
```

**404 Not Found** - Resource not found

```json
{
  "success": false,
  "message": "Resource not found"
}
```

## Notes

- Day of week: 0 = Sunday, 1 = Monday, ..., 6 = Saturday
- All times use 24-hour format (HH:MM)
- Week format follows ISO 8601 (YYYY-WW)
- Dates are stored in ISO 8601 format
- All endpoints support CORS
- Resources can have multiple overlapping rules for the same day
- Rules without an end date are considered indefinite
